"use client";

import { useState, useEffect } from "react";
// 接続先の API。手元で動かすときは何も設定しなければ localhost:8000 につなぐ
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

// API が失敗の理由（detail）を返したときは、それを見せる。無いときは決まった文を出す
async function errorText(res: Response, fallback: string): Promise<string> {
  try {
    const data = await res.json();
    if (typeof data?.detail === "string") return `${fallback}
${data.detail}`;
  } catch {
    // 本文が JSON でないときは決まった文だけ
  }
  return fallback;
}
type Note = {
  id: number;
  title: string;
  content: string;
  created_at?: string; 
};

type ChatMsg = {
    role: "user" | "model"; // 発言者（"user"=自分, "model"=AI秘書）
    content: string;
  };

// AI の答えに含まれる Markdown のうち、よく出る「**太字**」と行頭の「* 」「- 」（箇条書き）を
// 画面用に変換して表示する。HTML として埋め込まず、React の要素として組み立てる（安全のため）。
function RichText({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <>
      {lines.map((line, i) => {
        // 区切り線「---」は表示しない
        if (/^\s*-{3,}\s*$/.test(line)) return <span key={i}>{i < lines.length - 1 && "\n"}</span>;
        // 見出し「### 見出し」は太字にする
        const heading = line.match(/^\s*#{1,6}\s+(.*)$/);
        const bullet = line.match(/^(\s*)[*-]\s+(.*)$/);
        const body = heading ? `**${heading[1].replace(/\*\*/g, "")}**` : bullet ? `${bullet[1]}・${bullet[2]}` : line;
        const parts = body.split(/(\*\*[^*]+\*\*)/g);
        return (
          <span key={i}>
            {parts.map((p, j) =>
              p.startsWith("**") && p.endsWith("**") && p.length > 4 ? (
                <strong key={j}>{p.slice(2, -2)}</strong>
              ) : (
                <span key={j}>{p}</span>
              )
            )}
            {i < lines.length - 1 && "\n"}
          </span>
        );
      })}
    </>
  );
}


export default function Home() {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [notes, setNotes] = useState<Note[]>([]);
  
  const [search, setSearch] = useState("");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  
  const [token, setToken] = useState<string | null>(() => {
  // ブラウザ環境（windowが存在する時）だけ localStorage を読みに行く
    if (typeof window !== "undefined") {
      return localStorage.getItem("token");
    }
    return null;
  });

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isMounted, setIsMounted] = useState(false);

  // 15. 全資料を対象としたAI質問用 State
  const [globalQuestion, setGlobalQuestion] = useState<string>("");

  // 👇 追加：AIが処理中かどうかを管理する State
  const [isAiLoading, setIsAiLoading] = useState<boolean>(false);
  // 要約中のノートのID（「思考中...」をそのノートのカードだけに出すため）
  const [summarizingId, setSummarizingId] = useState<number | null>(null);
  // 👇 追加：AIからの最新の回答テキストを画面に表示するための State
  const [aiResponse, setAiResponse] = useState<string | null>(null);

  const [askingNoteId, setAskingNoteId] = useState<number | null>(null); // 質問中のノートID
  const [modalQuestion, setModalQuestion] = useState<string>("");         // 入力中の質問テキスト
  const [fullAiResponse, setFullAiResponse] = useState<string | null>(null); // AIから届いた生の全文
  const [displayedAiResponse, setDisplayedAiResponse] = useState<string>("");  // 1文字ずつ増える表示用文字
  const [agentPrompt, setAgentPrompt] = useState<string>("");
  const [chatMessages, setChatMessages] = useState<ChatMsg[]>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("ai_chat_history");
      if (saved) {
        try { return JSON.parse(saved); } catch (e) { return []; }
      }
    }
    return [];
  });
  
  const [inputChatMessage, setInputChatMessage] = useState<string>("");
  const [isChatOpen, setIsChatOpen] = useState<boolean>(false);
  const [viewingNote, setViewingNote] = useState<Note | null>(null)
  // 🟢 修正後：すべての setState を非同期にして React 19 の監視を100%回避する！
  useEffect(() => {
    // 1. fullAiResponse が空（null）のときのリセット処理
    if (!fullAiResponse) {
      requestAnimationFrame(() => {
        setDisplayedAiResponse(""); // 👈 非同期の中で実行させる！
      });
      return;
    }

    // 2. タイピングアニメーション処理
    let index = 0;
    const timer = setInterval(() => {
      index++;
      setDisplayedAiResponse(fullAiResponse.slice(0, index));

      if (index >= fullAiResponse.length) {
        clearInterval(timer); // 打ち終わったら停止
      }
    }, 20);

    return () => clearInterval(timer);
  }, [fullAiResponse]);

  useEffect(() => {
    requestAnimationFrame(() => {
    setIsMounted(true);
    });
  }, []);




  // 2. トークンがある時だけ自分専用ノートを取得
  useEffect(() => {
    if (!token) return;

    fetch(`${API_BASE_URL}/notes/`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
      .then((res) => {
        if (!res.ok) throw new Error("認証エラー");
        return res.json();
      })
      .then((data) => setNotes(data))
      .catch((err) => console.error(err));
  }, [token]);

  // 3. サインアップ処理
  const handleSignup = async () => {
    const res = await fetch(`${API_BASE_URL}/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    if (res.ok) {
      alert("ユーザー登録が完了しました！ログインしてください。");
    } else {
      const errorData = await res.json();
      alert(`登録失敗: ${errorData.detail}`);
    }
  };

  // 4. ログイン処理
  const handleLogin = async () => {
    const formData = new URLSearchParams();
    formData.append("username", email);
    formData.append("password", password);

    const res = await fetch(`${API_BASE_URL}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: formData,
    });

    if (res.ok) {
      const data = await res.json();
      const accessToken = data.access_token;

      setToken(accessToken);
      localStorage.setItem("token", accessToken);
      alert("ログインに成功しました！");
    } else {
      alert("ログイン失敗：メールアドレスかパスワードが違います");
    }
  };

  // 5. ログアウト処理
  const handleLogout = () => {

    setToken(null);
    localStorage.removeItem("token");
    setNotes([]);
  };

  // 👇 追加1：ファイルをFastAPIへ送信する処理
  const handleFileUpload = async () => {
    if (!selectedFile || !token) return;

    // フォームデータ（箱）を作り、選んだファイルを詰める
    const formData = new FormData();
    formData.append("file", selectedFile); // 👈 ここで selectedFile を使うので警告が消えます！

    try {
      const res = await fetch(`${API_BASE_URL}/upload`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`, // 👇 1. チケット（認証）を送信！
          },
        body: formData, // JSONではなく FormData を送る
      });

      if (res.ok) {
        const newNote = await res.json();  // 👇 2. 自動作成された新ノートを受け取る
        setNotes([...notes, newNote]);
        alert("ファイルのアップロードに成功しました！");
        setSelectedFile(null); // 送信完了したら選択をクリアする
      } else {
        alert("アップロード失敗");
      }
      } catch (error) {
        console.error(error);
        alert("❌ 通信エラーが発生しました");
      }
    };










  // 6. ノート追加
  const addNote = async () => {
    if (!token || title.trim() === "" || content.trim() === "") return;

    const res = await fetch(`${API_BASE_URL}/notes/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ title, content }),
    });

    if (res.ok) {
      const newNote = await res.json();
      setNotes([...notes, newNote]);
      setTitle("");
      setContent("");
    }
  };

  // 7. ノート削除
  const deleteNote = async (id: number) => {
    if (!token) return;

    const res = await fetch(`${API_BASE_URL}/notes/${id}`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`, // チケット追加
      },
    });

    if (res.ok) {
      setNotes(notes.filter((note) => note.id !== id));
    }
  };



  const handleUpdateFromModal = async () => {
    if (!viewingNote || !token) return;

    const res = await fetch(`${API_BASE_URL}/notes/${viewingNote.id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`, // チケット送信
      },
      body: JSON.stringify({
        title: viewingNote.title,
        content: viewingNote.content,
      }),
    });

    if (res.ok) {
      const updated = await res.json();
      // 画面のノート一覧を最新データに置き換える
      setNotes(notes.map((n) => (n.id === viewingNote.id ? updated : n)));
      setViewingNote(null); // モーダルを閉じる
    } else {
      alert("更新に失敗しました");
    }
  };







  // 13. AI要約処理
  const handleSummarize = async (id: number) => {
    if (!token|| isAiLoading) return;

    setIsAiLoading(true);
    setSummarizingId(id);
    try{
      const res = await fetch(`${API_BASE_URL}/notes/${id}/summarize`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`, // チケット（認証）を送信
        },
      });

      if (res.ok) {
        const data = await res.json();
        setFullAiResponse(data.summary);
      } else {
        alert(await errorText(res, "AI要約に失敗しました"));
      }
    } catch(error){
      alert("通信エラーが発生しました");
    } finally {
      setIsAiLoading(false);
      setSummarizingId(null);
    }
  };



  // 14. AI質問処理
  const handleAskAI = async (id: number) => {
    if (!token) return;

    // ブラウザの入力ダイアログを表示してユーザーから質問を受け取る
    const question = prompt("💬 このノートについてAI秘書に質問してください:");
    if (!question || question.trim() === "") return;

    const res = await fetch(`${API_BASE_URL}/notes/${id}/ask`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`, // チケット（認証）を送信
      },
      body: JSON.stringify({ question }), // 質問文をJSONで送信
    });

    if (res.ok) {
      const data = await res.json();
      alert(`💬 質問: ${question}\n\n👨‍💼 AI秘書の回答:\n${data.answer}`);
    } else {
      alert(await errorText(res, "AIへの質問に失敗しました"));
    }
  };

  // 14. モーダル画面からのAI質問送信処理
  const handleAskAIFromModal = async () => {
    if (!token || askingNoteId === null || !modalQuestion.trim()) return;

    const id = askingNoteId;
    const question = modalQuestion;
    
    setAskingNoteId(null);  // モーダルを閉じる
    setModalQuestion("");   // 入力欄をクリア
    setIsAiLoading(true);   // 思考中スタート

    try {
      const res = await fetch(`${API_BASE_URL}/notes/${id}/ask`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ question }),
      });

      if (res.ok) {
        const data = await res.json();
        setFullAiResponse(data.answer); // 画面上のAI回答カードに返事をセット！
      } else {
        alert(await errorText(res, "AIへの質問に失敗しました"));
      }
    } catch (error) {
      alert("通信エラーが発生しました");
    } finally {
      setIsAiLoading(false); // 思考中解除
    }
  };


    // 16. 本格RAG：全ノートからChromaDB経由でAI検索・回答させる処理
  const handleAskAllAI = async () => {
    if (!token || !globalQuestion || globalQuestion.trim() === "" || isAiLoading) return;

    setIsAiLoading(true); // 思考中スタート
    try {
      const res = await fetch(`${API_BASE_URL}/ask`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`, // チケット送信
        },
        body: JSON.stringify({ question: globalQuestion }), // 全体質問文を送信
      });

      if (res.ok) {
        const data = await res.json();
        // 答えはポップアップではなく、画面上の「AI秘書からの回答」カードに出す
        setFullAiResponse(`🔍 質問: ${globalQuestion}\n\n${data.answer}`);
        setGlobalQuestion(""); // 送信後に質問欄をクリア
      } else {
        alert(await errorText(res, "AI全体検索に失敗しました"));
      }
    } catch (error) {
      alert("通信エラーが発生しました");
    } finally {
      setIsAiLoading(false); // 思考中解除
    }
  };

   const handleRunAgent = async () => {
    if (!token || !agentPrompt || agentPrompt.trim() === "" || isAiLoading) return;

    setIsAiLoading(true); // 思考中スタート

    try {
      const res = await fetch(`${API_BASE_URL}/ai/agent`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`, // チケット送信
        },
        body: JSON.stringify({ prompt: agentPrompt }), // 指示文を送信
      });

      if (res.ok) {
        const data = await res.json();
        setFullAiResponse(data.message); // 画面の紫カードに報告を表示！

        // 👇 ★超重要：もしAIが自律判断でノートを自動生成してくれた場合、画面一覧にも即座に追加！
        if (data.note) {
          setNotes((prevNotes) => [...prevNotes, data.note]);
        }
        setAgentPrompt(""); // 指示欄をクリア
      } else {
        alert(await errorText(res, "AIエージェントの実行に失敗しました"));
      }
    } catch (error) {
      alert("通信エラーが発生しました");
    } finally {
      setIsAiLoading(false); // 思考中解除
    }
  };

 const handleSendChatMessage = async () => {
    if (!token || !inputChatMessage || inputChatMessage.trim() === "" || isAiLoading) return;

    // 1. ユーザーの新しい発言オブジェクトを作成
    const userMsg: ChatMsg = { role: "user", content: inputChatMessage };
    const updatedHistory = [...chatMessages, userMsg]; // 過去の全会話 ＋ 今回の発言

    setChatMessages(updatedHistory); // 画面上に自分の発言を即座に反映！
    setInputChatMessage("");          // 入力欄をスッキリ消去
    setIsAiLoading(true);             // AI思考中スタート

    try {
      // 2. 過去の全会話履歴(updatedHistory)を FastAPI へ送信！
      const res = await fetch(`${API_BASE_URL}/ai/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ messages: updatedHistory }),
      });

      if (res.ok) {
        const data = await res.json();
        const aiMsg: ChatMsg = { role: "model", content: data.reply };
        const finalHistory = [...updatedHistory, aiMsg];
        // 3. 返ってきた AI秘書の返事を会話履歴の末尾に追加！
        setChatMessages([...updatedHistory, aiMsg]);
        setFullAiResponse(data.reply);
        localStorage.setItem("ai_chat_history", JSON.stringify(finalHistory));
      } else {
        alert(await errorText(res, "チャット送信に失敗しました"));
      }
    } catch (error) {
      alert("通信エラーが発生しました");
    } finally {
      setIsAiLoading(false);
    }
  };


// 👇 追加：過去の会話をすべて消去して新しいチャットを開始する処理
  const handleClearChat = () => {
    setChatMessages([]);                       // 画面の会話表示を消去
    localStorage.removeItem("ai_chat_history"); // ブラウザのメモリも消去
  };


  // 10. 検索フィルター
  const filteredNotes = notes.filter((note) =>
    note.title?.toLowerCase().includes(search.toLowerCase())
  );

  if (!isMounted) return null;

 
 
 
 
 
 
 
 
 
  return (
    <main className="min-h-screen bg-gray-100 text-gray-800">
      {!token ? (
        /* 未ログイン画面：中央寄せカードデザイン */
        <div className="flex items-center justify-center min-h-screen p-4">
          <div className="border p-8 rounded-xl shadow-lg bg-white w-full max-w-md">
            <h1 className="text-2xl font-bold text-center mb-6">📒 AIノートアプリ</h1>
            <h2 className="text-lg font-bold mb-4 text-gray-700">ログイン / アカウント作成</h2>
            <input
              key="email-input"
              className="border p-2.5 mb-3 w-full rounded-lg text-sm"
              type="email"
              placeholder="メールアドレス"
              value={email ?? ""}
              onChange={(e) => setEmail(e.target.value)}
            />
            <input
              key="password-input"
              className="border p-2.5 mb-4 w-full rounded-lg text-sm"
              type="password"
              placeholder="パスワード"
              value={password ?? ""}
              onChange={(e) => setPassword(e.target.value)}
            />
            <div className="flex gap-2">
              <button onClick={handleLogin} className="bg-blue-600 hover:bg-blue-700 text-white p-2.5 rounded-lg w-1/2 font-bold transition">
                ログイン
              </button>
              <button onClick={handleSignup} className="bg-gray-600 hover:bg-gray-700 text-white p-2.5 rounded-lg w-1/2 font-bold transition">
                新規登録
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* ログイン済み画面：アプローチ1 (サイドバー ＋ 2列カード ＋ 詳細モーダル) */
        <div className="flex flex-col md:flex-row min-h-screen">
          {/* 1. 左側：サイドバーエリア */}
          <aside className="w-full md:w-64 bg-slate-900 text-white p-6 flex flex-col justify-between shrink-0">
            <div>
              <h1 className="text-xl font-bold mb-6 flex items-center gap-2">📒 AI秘書ノート</h1>
              
              <div className="mb-6 pb-4 border-b border-slate-700 flex justify-between items-center">
                <span className="text-green-400 text-xs font-bold flex items-center gap-1">🟢 ログイン中</span>
                <button onClick={handleLogout} className="bg-red-500/80 hover:bg-red-600 text-white px-2 py-1 rounded text-xs transition">
                  ログアウト
                </button>
              </div>

              {/* ファイルアップロード欄 */}
              <div className="mb-6 bg-slate-800 p-4 rounded-xl border border-slate-700">
                <h3 className="font-bold text-xs mb-2 text-purple-300">📁 ファイル読み込み</h3>
                <input
                  key="file-input"
                  type="file"
                  className="mb-2 block w-full text-xs text-slate-300 file:mr-2 file:py-1 file:px-2 file:rounded file:border-0 file:text-xs file:bg-purple-600 file:text-white"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      setSelectedFile(e.target.files[0]);
                    }
                  }}
                />
                <button
                  onClick={handleFileUpload}
                  className="bg-purple-600 hover:bg-purple-700 text-white p-2 rounded-lg text-xs w-full block font-bold transition"
                >
                  アップロード
                </button>
              </div>

              {/* 全資料AI相談カード */}
              <div className="bg-slate-800 p-4 rounded-xl border border-slate-700">
                <h3 className="font-bold text-xs mb-2 text-purple-300">🔍 AI秘書に全体相談</h3>
                <input
                  key="global-question-input"
                  type="text"
                  className="border border-slate-600 bg-slate-900 p-2 mb-2 block w-full rounded-lg text-xs text-white placeholder-slate-500"
                  placeholder="例: 最近の課題は何だっけ？"
                  value={globalQuestion ?? ""}
                  onChange={(e) => setGlobalQuestion(e.target.value)}
                />
                <button
                  onClick={handleAskAllAI}
                  disabled={isAiLoading}
                  className="bg-purple-600 hover:bg-purple-700 text-white p-2 rounded-lg text-xs w-full block font-bold transition disabled:opacity-50"
                >
                  {isAiLoading ? "検索中..." : "全資料からAI検索"}
                </button>
              </div>
            </div>
          </aside>

          {/* 2. 右側：メインコンテンツエリア */}
          <div className="flex-1 p-8 max-w-4xl mx-auto w-full">
            {/* AI回答カード */}
            {fullAiResponse && (
              <div className="border-2 border-purple-500 p-5 mb-6 rounded-xl bg-purple-50 shadow-md relative">
                <button
                  onClick={() => setFullAiResponse(null)}
                  className="absolute top-3 right-3 text-gray-400 hover:text-red-500 font-bold text-sm"
                >
                  ✕ 閉じる
                </button>
                <h3 className="font-bold text-purple-900 mb-2 flex items-center gap-1">👨‍💼 AI秘書からの回答</h3>
                <p className="whitespace-pre-wrap text-gray-800 leading-relaxed text-sm"><RichText text={displayedAiResponse} /></p>
              </div>
            )}

             <div className="bg-white p-6 rounded-xl shadow-sm border mb-8">
              <h2 className="text-base font-bold mb-4 text-gray-700">📝 新しいノートを作成</h2>
              
              <input
                key="search-input"
                className="border p-2 mb-4 w-full rounded-lg text-sm bg-gray-50"
                type="text"
                placeholder="🔍 ノートを検索..."
                value={search ?? ""}
                onChange={(e) => setSearch(e.target.value)}
              />
              <input
                key="title-input"
                className="border p-2.5 mb-3 block w-full rounded-lg text-sm"
                type="text"
                placeholder="タイトル"
                value={title ?? ""}
                onChange={(e) => setTitle(e.target.value)}
              />
              <textarea
                key="content-input"
                className="border p-2.5 mb-3 block w-full rounded-lg text-sm h-28"
                placeholder="ノートの本文を入力..."
                value={content ?? ""}
                onChange={(e) => setContent(e.target.value)}
              />
              {/* 👇 addNote だけのシンプルなボタンに一本化！ */}
              <button
                onClick={addNote}
                className="bg-green-600 hover:bg-green-700 text-white p-2.5 rounded-lg w-full font-bold text-sm transition"
              >
                ノートを追加
              </button>
            </div>

            {/* ノート一覧（3行省略スッキリ2列カード） */}
            <h2 className="text-base font-bold mb-4 text-gray-700">📚 ノート一覧</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredNotes.map((note) => (
                <div
                  key={note.id}
                  onClick={() => setViewingNote(note)} // 👈 カード全体をクリックで詳細表示！
                  className="border p-5 rounded-xl bg-white shadow-sm flex flex-col justify-between hover:shadow-md transition cursor-pointer group"
                >
                  <div>
                    <h3 className="font-bold text-base text-gray-900 mb-1 group-hover:text-purple-600 transition">{note.title}</h3>
                    {note.created_at && (
                      <p className="text-xs text-gray-400 mb-2 flex items-center gap-1">
                        🕒 {new Date(note.created_at).toLocaleString()}
                      </p>
                    )}
                    {/* 本文は3行省略でキレイに整列！ */}
                    <p className="text-gray-600 text-sm whitespace-pre-wrap mb-4 line-clamp-3">{note.content}</p>
                  </div>
                  <div className="flex justify-end gap-1.5 border-t pt-3 mt-auto text-xs" onClick={(e) => e.stopPropagation()}>
                  
                    {/* ボタン押し時はカード開くのを防止 */}
                    <button
                      onClick={() => handleSummarize(note.id)}
                      disabled={isAiLoading}
                      className="text-purple-600 hover:bg-purple-50 px-2 py-1 rounded font-bold disabled:opacity-50"
                    >
                      {summarizingId === note.id ? "思考中..." : "👨‍💼 要約"}
                    </button>
                    <button onClick={() => setAskingNoteId(note.id)} className="text-blue-600 hover:bg-blue-50 px-2 py-1 rounded font-bold">
                      💬 質問
                    </button>
                    <button onClick={() => deleteNote(note.id)} className="text-red-500 hover:bg-red-50 px-2 py-1 rounded">
                      削除
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 🟢 リニューアル：モーダル内で直接編集＆保存できる神UI */}
      {viewingNote && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white p-8 rounded-3xl max-w-5xl w-full md:w-[90vw] h-[85vh] shadow-2xl relative flex flex-col animate-in fade-in zoom-in duration-200">
            <button
              onClick={() => setViewingNote(null)}
              className="absolute top-4 right-4 text-gray-400 hover:text-red-500 font-bold text-lg"
            >
              ✕
            </button>

            {/* 👇 タイトルを直接編集できる入力欄に変更！ */}
            <input
              type="text"
              className="text-xl font-bold text-gray-900 mb-1 border-b border-transparent hover:border-gray-300 focus:border-blue-500 focus:outline-none w-full pr-8"
              value={viewingNote.title ?? ""}
              onChange={(e) => setViewingNote({ ...viewingNote, title: e.target.value })}
            />

            {viewingNote.created_at && (
              <p className="text-xs text-gray-400 mb-3 border-b pb-2">
                🕒 {new Date(viewingNote.created_at).toLocaleString()}
              </p>
            )}

            {/* 👇 本文を直接編集できる textarea に変更！ */}
            <textarea
              className="flex-1 w-full text-base text-gray-800 leading-relaxed whitespace-pre-wrap p-4 border border-gray-100 rounded-2xl focus:border-blue-500 focus:outline-none resize-none bg-gray-50/50 mb-4 overflow-y-auto"
              value={viewingNote.content ?? ""}
              onChange={(e) => setViewingNote({ ...viewingNote, content: e.target.value })}
            />

            {/* モーダル下部のアクションボタン群 */}
            <div className="flex justify-between items-center border-t pt-3 text-xs shrink-0">
              {/* AI機能ボタン */}
              <div className="flex gap-2">
                <button
                  onClick={() => { const id = viewingNote.id; setViewingNote(null); handleSummarize(id); }}
                  className="bg-purple-50 text-purple-700 hover:bg-purple-100 px-3 py-1.5 rounded-lg font-bold transition"
                >
                  👨‍💼 要約
                </button>
                <button
                  onClick={() => { const id = viewingNote.id; setViewingNote(null); setAskingNoteId(id); }}
                  className="bg-blue-50 text-blue-700 hover:bg-blue-100 px-3 py-1.5 rounded-lg font-bold transition"
                >
                  💬 質問
                </button>
              </div>

              {/* 保存＆削除ボタン */}
              <div className="flex gap-2">
                <button
                  onClick={() => { const id = viewingNote.id; setViewingNote(null); deleteNote(id); }}
                  className="text-red-500 hover:bg-red-50 px-3 py-1.5 rounded-lg font-bold transition"
                >
                  削除
                </button>
                {/* 👇 その場で一発保存できる更新ボタン！ */}
                <button
                  onClick={handleUpdateFromModal}
                  className="bg-green-600 hover:bg-green-700 text-white px-4 py-1.5 rounded-lg font-bold shadow transition"
                >
                  💾 更新を保存
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      <div className="fixed bottom-6 left-6 z-40 flex flex-col items-end">
        {/* チャット窓本体（isChatOpen が true の時だけフワッと大きく表示） */}
        {isChatOpen && (
           <div className="w-96 md:w-[460px] h-[580px] bg-slate-900 border border-slate-700 rounded-3xl shadow-2xl flex flex-col p-5 mb-3 text-white animate-in fade-in slide-in-from-bottom-4 duration-200">
            {/* ヘッダー */}
            <div className="flex justify-between items-center pb-3 border-b border-slate-700 mb-3">
              <h3 className="font-bold text-sm text-purple-300 flex items-center gap-1.5">
                💬 AI秘書チャット (リアルタイム対話)
              </h3>

              <div className="flex items-center gap-2">
                {/* 👇 追加：新規チャット開始ボタン */}
                <button
                  onClick={handleClearChat}
                  className="text-slate-400 hover:text-red-400 text-xs transition flex items-center gap-1"
                >
                  🗑️ 新規
                </button>
                <button
                  onClick={() => setIsChatOpen(false)}
                  className="text-slate-400 hover:text-white font-bold text-sm px-1"
                >
                  ✕
                </button>
              </div>
            </div>
            
            {/* 会話履歴表示エリア (広々スクロール) */}
            <div className="flex-1 overflow-y-auto mb-3 space-y-2.5 pr-1 text-xs">
              {chatMessages.length === 0 ? (
                <div className="text-center text-slate-500 my-auto pt-16">
                  <p className="text-2xl mb-2">👨‍💼</p>
                  <p className="text-xs">AI秘書になんでも相談してください...</p>
                </div>
              ) : (
                chatMessages.map((msg, index) => (
                  <div
                    key={index}
                    className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[85%] p-3 rounded-xl text-xs leading-relaxed ${
                        msg.role === "user"
                          ? "bg-blue-600 text-white rounded-br-none shadow"
                          : "bg-slate-700 text-slate-100 rounded-bl-none shadow"
                      }`}
                    >
                      <p className="whitespace-pre-wrap">
                        {msg.role === "user" ? msg.content : <RichText text={msg.content} />}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* 入力欄と送信ボタン */}
            <div className="flex gap-1.5 pt-2 border-t border-slate-700">
              <input
                key="floating-chat-input"
                type="text"
                className="border border-slate-600 bg-slate-900 p-2.5 block w-full rounded-xl text-xs text-white placeholder-slate-500 focus:outline-purple-500"
                placeholder="メッセージを入力..."
                value={inputChatMessage ?? ""}
                onChange={(e) => setInputChatMessage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSendChatMessage();
                  }
                }}
              />
              <button
                onClick={handleSendChatMessage}
                disabled={isAiLoading}
                className="bg-purple-600 hover:bg-purple-700 text-white px-3.5 py-2.5 rounded-xl text-xs font-bold transition shrink-0 disabled:opacity-50"
              >
                {isAiLoading ? "..." : "送信"}
              </button>
            </div>
          </div>
        )}

        <button
          onClick={() => setIsChatOpen(!isChatOpen)}
          className="bg-purple-600 hover:bg-purple-700 text-white px-5 py-3.5 rounded-full shadow-2xl flex items-center justify-center font-bold text-sm transition hover:scale-105 active:scale-95 gap-2 border border-purple-400/30"
        >
          💬 AI秘書
        </button>
      </div>
    </main>
  );
}