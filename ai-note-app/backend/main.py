import os
import uuid
from fastapi import FastAPI, Depends, HTTPException, UploadFile, File, BackgroundTasks
from sqlalchemy.orm import Session
from fastapi.middleware.cors import CORSMiddleware
from database import SessionLocal, engine
import models
from pydantic import BaseModel, EmailStr
from passlib.context import CryptContext
import jwt  # 👇 追加：JWTチケットを発行するためのライブラリ
from datetime import (
    datetime,
    timedelta,
    timezone,
)  # 👇 追加：チケットに有効期限を書き込むための時間ツール

from fastapi.security import (
    OAuth2PasswordBearer,
    OAuth2PasswordRequestForm,
)  # 👇 追加：ヘッダーからチケットを取り出すツール
import io  # 👇 追加1：メモリ上のデータを扱うPython標準ツール
from pypdf import PdfReader  # 👇 追加2：PDF解析用のライブラリ
from dotenv import load_dotenv  # 👇 追加：.envファイルを読み込むツール
import chromadb
from google import genai
from google.genai import errors as genai_errors
from google.genai import types as genai_types

load_dotenv()

GEMINI_MODEL = "gemini-3.5-flash"
GEMINI_TIMEOUT_SECONDS = 20

# 長く待たせないための設定（2026-12 に見直し）
# - 1回の待ち時間は20秒まで
# - やり直しは、Gemini 側の一時的な不調（5xx）とタイムアウトのときに1回だけ。
#   利用上限（429）ではやり直さない（何度送っても上限のままで、待ち時間だけが延びるため）
gemini_client = genai.Client(
    api_key=os.getenv("GEMINI_API_KEY"),
    http_options=genai_types.HttpOptions(
        timeout=GEMINI_TIMEOUT_SECONDS * 1000,
        retry_options=genai_types.HttpRetryOptions(
            attempts=2, http_status_codes=[500, 502, 503, 504]
        ),
    ),
)
# 「考える量」を最小にする。要約や短い回答では、考える時間が返事の遅さの大半を占めていた
GEMINI_CONFIG = genai_types.GenerateContentConfig(
    thinking_config=genai_types.ThinkingConfig(thinking_level="minimal")
)


def ask_gemini(prompt: str) -> str:
    """Gemini に聞いて答えの文を返す。失敗したときは、理由が分かる HTTP エラーにする"""
    try:
        response = gemini_client.models.generate_content(
            model=GEMINI_MODEL, contents=prompt, config=GEMINI_CONFIG
        )
    except genai_errors.APIError as e:
        print(f"★Gemini API Error: {e.code} {e}")
        if e.code == 429:
            # 無料枠には「1分あたり」と「1日あたり」の上限がある。どちらかで案内を変える
            if "PerDay" in str(e):
                detail = "今日のAIの利用上限（無料枠）に達しました。上限は1日ごとに戻るので、明日もう一度試してください。"
            else:
                detail = "AIの利用上限に達しました。1分ほど待ってから、もう一度試してください。"
            raise HTTPException(status_code=429, detail=detail)
        raise HTTPException(
            status_code=502,
            detail="AIから返事を受け取れませんでした。少し待ってから、もう一度試してください。",
        )
    except Exception as e:
        print(f"★Gemini Error: {type(e).__name__}: {e}")
        if "Timeout" in type(e).__name__:
            raise HTTPException(
                status_code=504,
                detail=f"AIの返事が{GEMINI_TIMEOUT_SECONDS}秒以内に来なかったため、打ち切りました。もう一度試してください。",
            )
        raise HTTPException(status_code=502, detail="AIの呼び出しに失敗しました。")

    if not response.text:
        raise HTTPException(status_code=502, detail="AIが答えを返しませんでした。")
    return response.text

# データベースのテーブルを自動作成
models.Base.metadata.create_all(bind=engine)


app = FastAPI()

# 保存先は環境変数で変えられる（テストでは一時フォルダを使う）
chroma_client = chromadb.PersistentClient(path=os.getenv("CHROMA_PATH", "./chroma_db"))
chroma_collection = chroma_client.get_or_create_collection(name="note_vectors")

UPLOAD_DIR = os.getenv("UPLOAD_DIR", "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)
# CORS：この API を呼んでよい画面のアドレスだけを許可する（以前は "*" でどこからでも許可していた）
# 公開するときは、環境変数 ALLOWED_ORIGINS に画面の URL をカンマ区切りで書く
# 例：ALLOWED_ORIGINS=https://ai-note.pages.dev
origins = [
    o.strip().rstrip("/")
    for o in (
        os.getenv("ALLOWED_ORIGINS") or "http://localhost:3000,http://127.0.0.1:3000"
    ).split(",")
    if o.strip()
]
if "*" in origins:
    raise RuntimeError("ALLOWED_ORIGINS に * は使えません。画面の URL を書いてください")

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    # ログインのしるしは Authorization ヘッダーで送り、クッキーは使わないので、クッキーの送信は許可しない
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)


class NoteCreate(BaseModel):
    title: str
    content: str


# データベースの「窓口（セッション）」を自動で開閉する便利関数
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# 1. パスワードを暗号化するための設定（コンテキスト）を作成
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


# 2. ユーザー登録のとき、Reactから届くデータの形（設計図）を定義
class UserCreate(BaseModel):
    email: EmailStr
    password: str


# 3. 新規ユーザー登録API (POST /signup)
@app.post("/signup")
def signup(user: UserCreate, db: Session = Depends(get_db)):
    # ① メールアドレスが既に登録されていないかチェックする
    db_user = db.query(models.User).filter(models.User.email == user.email).first()
    if db_user:
        raise HTTPException(status_code=400, detail="Email already registered")

    # ② パスワードを暗号化（ハッシュ化）する
    hashed_password = pwd_context.hash(user.password)

    # ③ 新しいユーザーデータをデータベースに登録する
    new_user = models.User(email=user.email, hashed_password=hashed_password)
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    return {"message": "User created successfully", "user_id": new_user.id}


# 1. チケットに押すハンコ（署名）のための「秘密の鍵」と「暗号化ルール」を設定
# 鍵はコードに書かず、環境変数 SECRET_KEY から読む（.env またはサーバーの設定に置く）
SECRET_KEY = os.getenv("SECRET_KEY")
if not SECRET_KEY:
    raise RuntimeError(
        "環境変数 SECRET_KEY が設定されていません。.env かサーバーの環境変数に設定してください。"
    )
ALGORITHM = "HS256"  # ハンコを押すときの計算ルール（HS256という超定番の暗号方式）

# Swagger UIで「ログインボタン（Authorize）」を使えるようにするための設定
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="login")


# 3. ログインAPI (POST /login)
@app.post("/login")
def login(
    form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)
):
    # ① メールアドレスを使って、データベースからユーザーを検索する
    db_user = (
        db.query(models.User).filter(models.User.email == form_data.username).first()
    )

    # ② ユーザーが存在しない、またはパスワードが間違っていたらエラーにする
    # （※セキュリティ上、どちらが間違っているかはハッカーに教えないために、同じエラー文にします）
    if not db_user or not pwd_context.verify(
        form_data.password, db_user.hashed_password
    ):
        raise HTTPException(status_code=400, detail="Incorrect email or password")

    # ③ チケット（JWT）に書き込む「中身」を作成する
    # 有効期限を「今から30分間」に設定
    expire = datetime.now(timezone.utc) + timedelta(minutes=30)

    # チケットに書き込むデータ（クレーム）の用意
    token_data = {
        "sub": str(db_user.id),  # sub（Subject）：誰のチケットか（ユーザーID）
        "exp": expire,  # exp（Expiration）：有効期限
    }

    # ④ 秘密の鍵を使って、署名（ハンコ）付きのJWTチケットを発行する
    access_token = jwt.encode(token_data, SECRET_KEY, algorithm=ALGORITHM)

    # ⑤ Reactに対して、チケット（トークン）を返してあげる
    return {"access_token": access_token, "token_type": "bearer"}


# --- login関数のすぐ下に追加：チケット（JWT）を検証してログインユーザーを特定する関数 ---
def get_current_user(
    token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)
):
    # 資格情報エラー（チケットが無効なときのエラー）を用意
    credentials_exception = HTTPException(
        status_code=401,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        # 1. 秘密の鍵を使って、チケット（JWT）の解読とハンコチェック（検証）を行う
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")  # チケットに書いてあるユーザーIDを取り出す
        if user_id is None:
            raise credentials_exception
    except jwt.PyJWTError:
        # チケットが改ざんされている、または有効期限切れの場合
        raise credentials_exception

    # 2. データベースからそのユーザーが存在するか検索する
    user = db.query(models.User).filter(models.User.id == int(user_id)).first()
    if user is None:
        raise credentials_exception

    # 3. ログイン中のユーザー情報を返す
    return user


# ノートの削除 (DELETE)
# ログイン中のユーザー本人のノートだけを消せる（他人のノートは「見つからない」扱い）
@app.delete("/notes/{id}")
def delete_note(
    id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # ① 自分のノートの中から、消したいノートを探す
    db_note = (
        db.query(models.Note)
        .filter(models.Note.id == id, models.Note.owner_id == current_user.id)
        .first()
    )

    # ② 見つからなければ404（他人のノートがあるかどうかも教えない）
    if db_note is None:
        raise HTTPException(status_code=404, detail="Note not found")

    # ③ 見つかったノートを削除する
    db.delete(db_note)
    db.commit()  # 変更を確定保存

    # ④ AI 検索の中身（ChromaDB）からも消す。消さないと、消したノートの内容が AI の答えに使われる
    try:
        chroma_collection.delete(ids=[str(id)])
    except Exception as e:
        print(f"★ChromaDB Delete Error: {e}")

    return {"message": "Deleted successfully"}


# ノートの更新 (PUT)
# ログイン中のユーザー本人のノートだけを書き換えられる
@app.put("/notes/{id}")
def update_note(
    id: int,
    note: NoteCreate,
    background_tasks: BackgroundTasks,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # ① 自分のノートの中から、更新したいノートを探す
    db_note = (
        db.query(models.Note)
        .filter(models.Note.id == id, models.Note.owner_id == current_user.id)
        .first()
    )

    # ② 見つからなければ404
    if db_note is None:
        raise HTTPException(status_code=404, detail="Note not found")

    # ③ 見つかったノートのデータを、画面から届いた新しいデータに書き換える
    db_note.title = note.title
    db_note.content = note.content

    # ④ データベースに保存（コミット）して、最新の状態にする
    db.commit()
    db.refresh(db_note)

    # ⑤ AI 検索の中身（ChromaDB）も新しい本文に置き換える（作成のときと同じく、保存の後に裏で行う）
    background_tasks.add_task(
        save_to_chroma_bg, db_note.id, db_note.content, current_user.id, db_note.title
    )

    return db_note


# 1. ノートの一覧取得 (GET)
@app.get("/notes")
def get_notes(
    current_user: models.User = Depends(get_current_user), db: Session = Depends(get_db)
):
    notes = db.query(models.Note).filter(models.Note.owner_id == current_user.id).all()
    return notes


# ファイルアップロード用のAPI (POST /upload)
@app.post("/upload")
async def upload_file(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):

    # 1. 保存先のパス（住所）を組み立てる
    # 送られてきたファイル名はそのまま使わない。「../main.py」のような名前だと、
    # 保存先のフォルダの外にあるサーバーのファイルを上書きできてしまうため（2026-12 に直した）。
    # - ノートの題には、フォルダの部分を除いた名前だけを使う
    # - 保存するファイル名は、サーバーで決めた重ならない名前にする（同じ名前のファイルも上書きしない）
    original_name = os.path.basename((file.filename or "").replace("\\", "/")) or "untitled"
    extension = os.path.splitext(original_name)[1].lower()
    file_location = os.path.join(UPLOAD_DIR, f"{uuid.uuid4().hex}{extension}")
    file_bytes = await file.read()

    if extension == ".pdf":
        # PDFファイルの場合：pypdf を使って全ページの文章を抜き出す
        pdf_file = io.BytesIO(file_bytes)
        reader = PdfReader(pdf_file)
        text_content = ""
        for page in reader.pages:
            text_content += page.extract_text() or ""
    else:
        # テキストファイルの場合：これまで通り UTF-8 で解読する
        text_content = file_bytes.decode("utf-8")

    # 2. パソコンの中に新しい空ファイルを開き、届いた中身を書き込んで保存する
    with open(file_location, "wb") as buffer:
        buffer.write(file_bytes)

    new_note = models.Note(
        title=original_name, content=text_content, owner_id=current_user.id
    )
    db.add(new_note)
    db.commit()  # DBに保存確定
    db.refresh(new_note)

    # 手で書いたノートと同じく、AI 検索の中身（ChromaDB）にも登録する
    background_tasks.add_task(
        save_to_chroma_bg, new_note.id, new_note.content, current_user.id, new_note.title
    )

    return new_note


# ノートのAI要約API (POST /notes/{id}/summarize)


@app.post("/notes/{id}/summarize")
def summarize_note(
    id: int,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db_note = (
        db.query(models.Note)
        .filter(models.Note.id == id, models.Note.owner_id == current_user.id)
        .first()
    )
    if not db_note:
        raise HTTPException(status_code=404, detail="Note not found")

    prompt = f"あなたは優秀なAI秘書です。以下の【ノート本文】を分かりやすく3～6行以内で要約してください。\n\n【ノート本文】\n{db_note.content}"
    return {"summary": ask_gemini(prompt)}


# 1. AIへの質問用の受け皿（Pydanticモデル）
class AIQuestion(BaseModel):
    question: str


# 2. ノートについてのAI質問API (POST /notes/{id}/ask)
# ノートについてのAI質問API (本物 Gemini AI 移植版)
@app.post("/notes/{id}/ask")
def ask_note_ai(
    id: int,
    data: AIQuestion,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db_note = (
        db.query(models.Note)
        .filter(models.Note.id == id, models.Note.owner_id == current_user.id)
        .first()
    )
    if not db_note:
        raise HTTPException(status_code=404, detail="Note not found")

    prompt = f"あなたは優秀なAI秘書です。以下の【ノート本文】を参考にして、ユーザーからの質問に正確に答えてください。\n\n【ノート本文】\n{db_note.content}\n\n【質問】\n{data.question}"
    return {"answer": ask_gemini(prompt)}


def save_to_chroma_bg(note_id: int, content: str, owner_id: int, title: str):
    """ノートを AI 検索の中身（ChromaDB）に登録する。すでにあれば置き換える"""
    try:
        if not content:
            # 本文が空のノートは検索に使えないので登録しない（更新で空になったときは、古い本文を消す）
            chroma_collection.delete(ids=[str(note_id)])
            return
        chroma_collection.upsert(
            documents=[content],
            ids=[str(note_id)],
            metadatas=[{"owner_id": owner_id, "title": title}],
        )
    except Exception as e:
        print(f"★ChromaDB Background Error: {e}")


# 2. ノートの新規作成 (POST)
@app.post("/notes")
def create_note(
    note: NoteCreate,
    background_tasks: BackgroundTasks,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    new_note = models.Note(
        title=note.title, content=note.content, owner_id=current_user.id
    )
    db.add(new_note)
    db.commit()  # データベースに確定保存
    db.refresh(new_note)  # 最新のデータ（自動生成されたIDなど）を反映

    background_tasks.add_task(
        save_to_chroma_bg, new_note.id, new_note.content, current_user.id, new_note.title
    )

    return new_note


# 本格RAG：全ノートからベクター検索してAIが答えるAPI (POST /ask)
@app.post("/ask")
def ask_ai_with_rag(
    data: AIQuestion, current_user: models.User = Depends(get_current_user)
):
    try:
        results = chroma_collection.query(
            query_texts=[data.question],
            n_results=2,
            where={"owner_id": current_user.id},
        )

        retrieved_documents = results["documents"][0] if results["documents"] else []
        context_text = "\n\n".join(retrieved_documents)

        if not context_text:
            return {"answer": "関連するノートが見つかりませんでした。"}

        # 🟢 ChromaDBが探し出してきた参考資料(context_text)を本物 Gemini AI に渡して答えさせる！
        prompt = f"あなたは優秀なAI秘書です。以下の【検索された参考資料】だけに基づいて、質問に正確に答えてください。\n\n【検索された参考資料】\n{context_text}\n\n【質問】\n{data.question}"

        return {"answer": ask_gemini(prompt)}

    except HTTPException:
        raise
    except Exception as e:
        # 以前は失敗しても「デモの答え」を返していた。失敗は失敗として返す
        print(f"★RAG API Error: {e}")
        raise HTTPException(status_code=500, detail="ノートの検索に失敗しました。")


class AIAgentRequest(BaseModel):
    prompt: str


# 2. 自律型AIエージェントAPI (POST /ai/agent)
# 自律型AIエージェントAPI (本物 Gemini AI 移植版)
# 自律型AIエージェントAPI (RAG記憶＋本物AI対応版)
@app.post("/ai/agent")
def run_ai_agent(
    data: AIAgentRequest,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        user_notes = (
            db.query(models.Note).filter(models.Note.owner_id == current_user.id).all()
        )
        if user_notes:
            # 既存の全ノートをChromaDBに一括記憶させる（上書き安全保存）
            chroma_collection.upsert(
                documents=[n.content for n in user_notes if n.content],
                ids=[str(n.id) for n in user_notes if n.content],
                metadatas=[
                    {"owner_id": n.owner_id, "title": n.title}
                    for n in user_notes
                    if n.content
                ],
            )
        # 👇 1. 【RAG機能】ユーザーの指示に関連する過去のノートを ChromaDB から爆速検索！
        results = chroma_collection.query(
            query_texts=[data.prompt], n_results=2, where={"owner_id": current_user.id}
        )
        retrieved_docs = results["documents"][0] if results["documents"] else []
        context_text = "\n\n".join(retrieved_docs)

        # 👇 2. 過去のノートの記憶（context_text）をプロンプトに注入！
        prompt = f"""あなたは優秀なAIエージェント秘書です。
ユーザーからの指示を受けたら、必ず以下の【記憶（過去のノート資料）】の具体的な内容を深く読み取り、それを元にしてタスクを実行してください。

もし『ノート新規作成の指示』であれば、過去のノート情報を活用・集約して新しいノートの本文（content）を作成し、以下のJSONフォーマットだけを使って返答してください。

【記憶（過去のノート資料）】
{context_text if context_text else "（関連する過去ノートはありません）"}

【ノート作成時の返答フォーマット】
{{"action": "create_note", "title": "抽出したタイトル", "content": "過去ノートの内容を反映・集約した本文"}}

【ユーザーの指示】
{data.prompt}"""

        # 3. 本物 Gemini AI で思考・回答生成！
        ai_reply = ask_gemini(prompt).strip()

        # 4. AIがノート自動作成の判断をした場合
        import json

        if "action" in ai_reply and "create_note" in ai_reply:
            try:
                json_start = ai_reply.find("{")
                json_end = ai_reply.rfind("}") + 1
                json_str = ai_reply[json_start:json_end]
                args = json.loads(json_str)

                new_note = models.Note(
                    title=args.get("title", "AI自動生成ノート"),
                    content=args.get("content", data.prompt),
                    owner_id=current_user.id,
                )
                db.add(new_note)
                db.commit()
                db.refresh(new_note)

                chroma_collection.add(
                    documents=[new_note.content],
                    ids=[str(new_note.id)],
                    metadatas=[{"owner_id": current_user.id, "title": new_note.title}],
                )

                return {
                    "agent_action": "created_note",
                    "message": f"👨‍💼 AIエージェント報告: ご指示通りにノート『{new_note.title}』を自動作成してデータベースに保存しました！",
                    "note": new_note,
                }
            except Exception:
                pass

        # 5. 過去のノートを踏まえた普通の会話・回答の場合
        return {"agent_action": "chat", "message": ai_reply}

    except HTTPException:
        raise
    except Exception as e:
        print(f"★Agent API Error: {e}")
        raise HTTPException(status_code=500, detail="AIエージェントの実行に失敗しました。")

    # 1. チャットメッセージと履歴の受け皿（Pydanticモデル）


class ChatMessage(BaseModel):
    role: str  # "user"（ユーザー）または "model"（AI秘書）
    content: str  # 発言テキスト内容


class ChatRequest(BaseModel):
    messages: list[ChatMessage]  # 過去の会話履歴のリスト配列


# 2. 会話履歴対応のAIチャットAPI (POST /ai/chat)
# 会話履歴対応のAIチャットAPI (新Gemini 100%完全対応版)
@app.post("/ai/chat")
def chat_with_ai(
    data: ChatRequest,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        # 最後のユーザーの発言に関係する「自分のノート」を探して、AIに渡す（RAG）
        last_user_text = next(
            (m.content for m in reversed(data.messages) if m.role == "user"), ""
        )
        notes_text = ""
        try:
            user_notes = (
                db.query(models.Note)
                .filter(models.Note.owner_id == current_user.id)
                .all()
            )
            notes_with_text = [n for n in user_notes if n.content]
            if notes_with_text and last_user_text:
                # まだ登録されていないノートもあるので、先に上書き登録しておく
                chroma_collection.upsert(
                    documents=[n.content for n in notes_with_text],
                    ids=[str(n.id) for n in notes_with_text],
                    metadatas=[
                        {"owner_id": n.owner_id, "title": n.title}
                        for n in notes_with_text
                    ],
                )
                results = chroma_collection.query(
                    query_texts=[last_user_text],
                    n_results=min(3, len(notes_with_text)),
                    where={"owner_id": current_user.id},
                )
                docs = results["documents"][0] if results["documents"] else []
                metas = results["metadatas"][0] if results.get("metadatas") else []
                notes_text = "\n\n".join(
                    f"■ {meta.get('title', '')}\n{doc}" for doc, meta in zip(docs, metas)
                )
        except Exception as e:
            # ノート検索に失敗しても、会話だけは続けられるようにする
            print(f"★Chat RAG Error: {e}")

        formatted_history = "あなたは優秀で親切なAI秘書兼メンターです。これまでの会話の文脈（流れ）を理解して、最後のユーザーの会話に親身に答えてください。\n"
        if notes_text:
            formatted_history += (
                "ユーザーのノートのうち、関係がありそうなものを下に付けます。"
                "ノートの内容に触れるときは、この内容に基づいて答えてください。\n\n"
                f"【ユーザーのノート】\n{notes_text}\n"
            )
        formatted_history += "\n【これまでの会話】\n"

        for msg in data.messages:
            speaker = "ユーザー" if msg.role == "user" else "AI秘書"
            formatted_history += f"【{speaker}】: {msg.content}\n"

        return {"reply": ask_gemini(formatted_history)}

    except HTTPException:
        raise
    except Exception as e:
        print(f"★Chat API Error: {e}")
        raise HTTPException(status_code=500, detail="AIチャットに失敗しました。")
