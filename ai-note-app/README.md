# AI秘書ノート（ai-note-app）

メモ・授業ノート・PDF をためておき、AI が要約したり、自分のノートの中から探して答えたりするノートアプリ。
画面（Next.js）と API（FastAPI）を分けて作った。2026年7月〜8月に作り、2026年12月に直した。

![ノートの一覧](docs/images/02_notes.png)

## なぜ作ったか

自分の考えを整理したくて、メモ・授業ノート・PDF をためる、要約する、自分のノートから探して答える、までをこのアプリ1つで完結できるようにしたかった。
あわせて、画面（Next.js）と API（FastAPI）を分けて作り、フロントエンドとバックエンドの仕組みをひととおり自分で作って理解したかった。

## できること

| 機能 | 中身 |
| --- | --- |
| ログイン | メールアドレスとパスワードで登録・ログイン。パスワードは bcrypt でハッシュにして保存し、ログイン後は JWT で本人を確かめる |
| ノート | 作成・一覧・検索・編集・削除。他人のノートは見る・直す・消すことができない |
| ファイル読み込み | PDF・テキストを上げると、本文を取り出してノートにする（pypdf） |
| AI 要約 | ノートを Gemini で短くまとめる |
| 全資料からの AI 検索（RAG） | 質問に近いノートを ChromaDB で探し、その内容だけを根拠に Gemini が答える |
| AI チャット | 会話の流れをふまえて答える。質問に関係する自分のノートを探して、AI に渡す |
| AI エージェント | 「〜のノートを作って」と頼むと、AI が JSON で返した内容を読み取ってノートを作る |

| 要約 | 全資料からの AI 検索 | ノートを読んで答えるチャット |
| --- | --- | --- |
| ![要約](docs/images/05_ai_summary.png) | ![AI 検索](docs/images/06_ai_search.png) | ![チャット](docs/images/07_ai_chat.png) |

## 仕組み

```mermaid
flowchart LR
    Browser["ブラウザ"] --> Front["画面<br/>Next.js 16 / React 19 / TypeScript / Tailwind CSS"]
    Front -->|"REST API（JWT）"| API["API<br/>FastAPI（Python）"]
    API --> DB[("PostgreSQL<br/>ユーザー・ノート")]
    API --> Vec[("ChromaDB<br/>ノートの意味のベクトル")]
    API --> LLM["Gemini API<br/>要約・回答・チャット"]
```

- 画面：`frontend/`（Next.js 16、React 19、TypeScript、Tailwind CSS）
- API：`backend/`（FastAPI、SQLAlchemy、PyJWT、passlib[bcrypt]、pypdf、ChromaDB、google-genai）
- 公開していたとき：画面は Cloudflare Pages、API とデータベースは Render（無料プラン）。今はデモを止めている

## 設計で決めたこと

- **AI に渡すのは、自分のノートのうち質問に近いものだけ**：全部のノートを毎回渡すのではなく、ChromaDB で近いものを数件だけ探して渡す。探すときは持ち主（`owner_id`）で絞り、他人のノートが混ざらないようにした
- **ノートの保存とベクトルの登録を分けた**：ノートをデータベースに保存したらすぐ画面に返し、時間のかかるベクトルの登録は FastAPI の BackgroundTasks で後から行う
- **画面と API を分けた**：画面だけ・API だけを別々に直したり、別のサービスで公開したりできる

## 直したこと（2026年12月）

作ってから4か月後に読み直し、次のところを直した。

1. **ログインの鍵がコードに直接書かれていた** → 環境変数 `SECRET_KEY` から読み、無ければ起動しないようにした
2. **ノートの削除・更新で本人を確かめていなかった**（番号が分かれば他人のノートを消せた）→ ログインと持ち主の確認を足し、テストで確かめた
3. **アップロードしたファイルやデータベースのファイルが Git に入っていた** → 管理から外し、履歴からも消した
4. **ライブラリの版が上がって、公開中の API が起動しなくなった**：SQLAlchemy 2.1 から `postgresql://` の既定の部品が psycopg2 から psycopg（v3）に変わり、`requirements.txt` で版を決めていなかったため、入れ直したときに止まった → 使う部品を psycopg2 に固定した
5. **ライブラリの版を決めていなかった**（4. の原因）→ backend は `requirements.in`（直接使うもの）から `requirements.txt`（全部の版を固定した一覧）を作る形にし、Python は 3.13 に決めた（`.python-version`）。frontend も `package.json` の版を固定した。あわせて、当時 4.0.1 に固定していた `bcrypt` を最新の 5.1.0 にし、ログインのテストが通ることを確かめた
6. **画面の使いにくいところ**：要約を押すと全部のカードが「思考中」になる、AI の答えの `**` がそのまま出る、全体検索の答えがポップアップでしか出ない、チャットがノートを読まない → 4つとも直した
7. **AI の答えが1分以上返ってこないことがあった** → 測ると、ChromaDB の追加・検索は1回0.5秒未満で、待ち時間のほとんどは Gemini だった。原因は2つあった
   - Gemini の無料枠の上限（429。2026-12-06 の時点では、このモデルは1日20回まで）に当たると、SDK が裏で何度もやり直し、そのあいだ画面が止まっていた → 上限ではやり直さず、すぐ「今日の上限に達しました」と返すようにした（1分の上限と1日の上限で案内を分けた）。1回の待ち時間も20秒までにした
   - 毎回「考える」処理が走っていた → 考える量を最小（`thinking_level="minimal"`）にした。同じ要約で 11.1秒 → 7.9秒（2026-12-06 に手元で1回ずつ測定）
   - あわせて、失敗したときに「デモの答え」を返していたところをやめ、失敗の理由を画面に出すようにした。Gemini を呼ぶ5か所は `ask_gemini()` 1つにまとめた
8. **CORS が「どこからでも許可」（`allow_origins=["*"]`）のままだった** → 環境変数 `ALLOWED_ORIGINS` に書いた画面の URL だけを許可するようにした（未設定なら `http://localhost:3000` だけ。`*` を書くと起動しない）。ログインのしるしはヘッダーで送り、クッキーは使わないので、クッキーの送信も許可しないようにした。知らないサイトからの通信が断られることをテストで確かめた
9. **アップロードしたファイルの名前を、そのまま保存先のファイル名に使っていた**（`../main.py` のような名前を送ると、保存先のフォルダの外にあるサーバーのファイルを上書きできた）→ 保存するファイル名はサーバーで決めた重ならない名前にし、送られてきた名前はノートの題にだけ使う（フォルダの部分は除く）ようにした
10. **ノートを削除・更新しても、AI 検索の中身（ChromaDB）が古いままだった**（消したノートの内容が、全資料からの AI 検索の答えに使われた）→ 削除したら ChromaDB からも消し、更新したら新しい本文に置き換えるようにした。アップロードしたファイルのノートも、作ったときに ChromaDB に入れるようにした
11. **テストのファイルがリポジトリに残っていなかった**（いつでも同じ確認をやり直せる形になっていなかった）→ `backend/tests/` に 42 個のテストを置き、GitHub Actions で push のたびに走らせるようにした（下の「テストと自動チェック」）。9. と 10. は、先に不具合を示すテストを書いて落ちることを確かめてから直した

## テストと自動チェック

- **API のテスト**（`backend/tests/`、pytest、42 個）：ログイン（期限切れ・別の鍵のしるしを断る）、ノートの持ち主の確認、アップロード（保存先の外に書き込めない）、AI 検索の中身とノートがずれないこと、Gemini の失敗（1日の上限・1分の上限・不調・時間切れ）の扱い、CORS
  - DB は SQLite、Gemini と ChromaDB は偽物に差し替えて動かす。API キーもネットも要らず、30 秒ほどで終わる
  - そのため、Gemini の答えの中身や、ChromaDB の「意味の近さ」での検索は確かめていない
- **自動チェック**（`.github/workflows/ai-note-app.yml`）：`ai-note-app/` を変えて push すると、API のテストと、画面の lint・ビルドが GitHub Actions で走る

## 作っていたとき（2026年7〜8月）につまずいたこと

| つまずいたこと | 原因 | どうしたか |
| --- | --- | --- |
| ログインを入れたら、画面が「サーバーの HTML と合わない」とエラーを出した（Hydration エラー） | ログイン状態をブラウザの `localStorage` から読むため、サーバーで描いた画面（未ログイン）とブラウザでの画面（ログイン済み）が食い違った | 画面がブラウザに出そろってから描くように、`isMounted` で待つ形にした |
| パスワードのハッシュ化が突然失敗した | `passlib` と新しい版の `bcrypt` がうまく合わなかった | `bcrypt` を 4.0.1 に固定した。ライブラリの版の組み合わせで壊れることを、ここで初めて意識した |
| サーバーを再起動するたびに、AI が過去のノートを忘れた | ChromaDB をメモリだけに置く作り（`chromadb.Client()`）にしていた | ディスクに保存する `PersistentClient` に変え、検索の前にデータベースのノートと同期するようにした |
| ノートの保存が遅かった | 自分でコードを読み直して、ChromaDB への登録が二重に走っていたことに気づいた | 登録を1回にまとめ、時間のかかる登録は保存の後に裏で行う（BackgroundTasks）ようにした。当時の記録では、保存の待ち時間が約8秒から約0.5秒になった |
| Render にデプロイすると、ライブラリの入れ直しで失敗した | Windows で `pip freeze` した一覧に、Windows 専用の部品が入っていた | 必要なライブラリだけを書いた `requirements.txt` を作り直した |
| 公開した画面から、削除・更新だけが通らなかった | ブラウザが先に送る確認の通信（CORS のプリフライト）を API が受け付けていなかった | API の CORS の設定で、使う通信の種類を許可した |

<!-- 開発中の記録には、ほかに Docker の起動、422 エラー（Pydantic）、URL の書き間違い、Cloudflare Pages の静的書き出しなど、全部で18個の記録がある -->

**今の目で見直すと**：CORS は、つまずいたときに「どこからでも許可」（`allow_origins=["*"]`）にしたまま残っている。動かすことを優先して設定を広げ、あとで絞るのを忘れていた。2026年12月に、画面の URL だけを許可するように絞った（直したことの 8.）。

## まだ直していないこと

- Gemini の無料枠は1日の回数が少なく、何人も使うとすぐ上限に当たる。人に使ってもらうなら、有料枠にするか、同じ質問の答えを保存して使い回す
- **AI エージェント（`/ai/agent`）と、ノートごとの質問（`/notes/{id}/ask`）は、API はあるが今の画面から呼ぶボタンが無い**（呼ぶ処理は `frontend/app/page.tsx` に残っているが使われていない。2026-12-08 に lint の警告から気づいた）。画面に戻すか、API ごと消すかを決める

## 手元で動かす

必要なもの：Python 3.13、Node.js、Gemini の API キー（[Google AI Studio](https://aistudio.google.com/apikey) で作れる）

```bash
# 1. データベース（Docker がある場合。無い場合は DATABASE_URL に sqlite:///./local.db を指定しても動く）
cd frontend
docker compose up -d

# 2. API
cd ../backend
cp .env.example .env   # SECRET_KEY と GEMINI_API_KEY を書く
pip install -r requirements.txt
uvicorn main:app --reload        # http://localhost:8000

# 3. 画面
cd ../frontend
npm install
npm run dev                      # http://localhost:3000
```

画面の接続先は環境変数 `NEXT_PUBLIC_API_URL` で変えられる（未設定なら `http://localhost:8000`）。API を公開するときは、API 側の `ALLOWED_ORIGINS` に画面の URL を書く（書かないと、公開した画面からの通信が断られる）。

テストを走らせる（`backend/` で）：

```bash
pip install -r requirements-dev.txt   # テスト用のライブラリも入る
python -m pytest -q
```

ライブラリの版を上げるとき：backend は `requirements.in` を直してから `uv pip compile requirements.in --universal --python-version 3.13 -o requirements.txt` を実行し、続けて同じように `requirements-dev.in` から `requirements-dev.txt` も作り直す。frontend は `package.json` の版を書き換えて `npm install`。上げたら、API のテスト（`python -m pytest -q`）と画面のビルド（`npm run build`）を通してからコミットする。

`backend/README.md` と `frontend/README.md` は、作ったとき（2026年8月）に書いたもの。
