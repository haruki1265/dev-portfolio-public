# 📒 AI秘書ノートSaaS (AI Knowledge Assistant)

> **これは 2026年8月に書いた説明を、当時の記録として残したものです。** 今の説明・動かし方は [ai-note-app/README.md](../README.md) を見てください。
>
> 当時と今とで違うところ（2026年12月に確認）：
>
> - **公開デモ**：今は止めている。下のデモのリンクは開けない
> - **版**：画面は Next.js 16（当時の表記は 15）、API は Python 3.13（当時は 3.12）
> - **AI エージェント**：Gemini の Function Calling は使っていない。プロンプトで JSON を出させ、それを読み取ってノートを作る作り
> - **「数ミリ秒で抽出」「8s ➜ 0.5s」**：当時の記録の数字。測り方の記録は残っていない
> - **ログイン・削除・CORS など**：2026年12月に直したところがある（[直したこと](../README.md#直したこと2026年12月)）
> - **セットアップ**：下の手順のフォルダ名・リポジトリは当時のもの。今の手順は [手元で動かす](../README.md#手元で動かす)

![Next.js](https://img.shields.io/badge/Next.js-15-black?style=flat&logo=next.js)
![FastAPI](https://img.shields.io/badge/FastAPI-0.110+-009688?style=flat&logo=fastapi)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-336791?style=flat&logo=postgresql)
![Google Gemini](https://img.shields.io/badge/Google%20Gemini-3.5%20Flash-4285F4?style=flat&logo=google)
![ChromaDB](https://img.shields.io/badge/Vector%20DB-ChromaDB-orange?style=flat)
![Cloudflare Pages](https://img.shields.io/badge/Deploy-Cloudflare%20Pages-F38020?style=flat&logo=cloudflare)

> **「個人の思考・メモ・PDF資料を、最新AIがすべて把握・分析し、要約・知識検索・自律アクションを行うフルスタックAI秘書SaaS」**

🌐 **本番ライブデモ**：（2026年8月時点では Cloudflare Pages で公開していた。今は止めている）

---

## 🏗️ システムアーキテクチャ図 (Architecture)

本システムは、モダンな3層アーキテクチャに「ベクターデータベース（ChromaDB）」と「LLM（Google Gemini 3.5 Flash）」を統合した、本格的なRAG＆エージェント構成を採用しています。

```mermaid
flowchart TD
    subgraph Client["🖥️ クライアント層 (ユーザー)"]
        Browser["Webブラウザ (PC / スマホ)"]
    end

    subgraph Frontend["⚡ フロントエンド (Cloudflare Pages)"]
        NextJS["Next.js 15 (App Router / TypeScript)\n- Tailwind CSS (2画面サイドバーUI)\n- リアルタイム対話チャット\n- タイピング演出 & 詳細モーダル"]
    end

    subgraph Backend["🚀 バックエンド (Render)"]
        FastAPI["FastAPI (Python 3.12)\n- JWT認証 & 権限管理\n- BackgroundTasks (0.5s非同期爆速化)\n- pypdf (PDF自動テキスト抽出)"]
    end

    subgraph Storage["💾 データベース & ストレージ"]
        Postgres[("PostgreSQL\n- ユーザー情報 (暗号化)\n- ノート本文 & タイムスタンプ")]
        ChromaDB[("ChromaDB (ベクターDB)\n- ノート意味ベクトルの永続保存\n- 爆速類似度検索 (RAG)")]
    end

    subgraph AI_Engine["🧠 AI & LLM エンジン"]
        Gemini["Google Gemini 3.5 Flash\n- 3行要約\n- RAG知識検索対話\n- 自律型エージェント (Function Calling)"]
    end

    %% データフロー接続
    Browser <-->|HTTPS / JWT認証| NextJS
    NextJS <-->|REST API: JSON / FormData| FastAPI
    FastAPI <-->|SQLAlchemy ORM| Postgres
    FastAPI <-->|Vector Embedding / Search| ChromaDB
    FastAPI <-->|google-genai SDK| Gemini
```

---

## ✨ 主な機能一覧 (Features)

| カテゴリ | 機能 | 概要 |
| --- | --- | --- |
| 認証 & セキュリティ | JWT認証 / ユーザー管理 | パスワードをBcryptで不可逆暗号化保存。ユーザーごとの完全なデータ隔離。 |
| ノートCRUD | フルCRUD & 検索 | ノート作成・編集・削除・部分一致検索。日本時間のタイムスタンプ自動記録。 |
| ファイル処理 | PDF / TXT 自動読込 | 講義資料やマニュアルをアップロードすると、pypdf が自動でテキスト抽出してノート化。 |
| 本格RAG | 全資料ベクター検索 | ChromaDBによる意味検索。大量のノートから関連部分を数ミリ秒で抽出してAIが回答。 |
| AI秘書機能 | ワンクリック3行要約 | 本文をGeminiが瞬時に要約。 |
| AI秘書機能 | リアルタイム対話チャット | 会話履歴を保持し、文脈を理解した連続対話が可能。 |
| AI秘書機能 | 自律型AIエージェント | 「〜のノート作っといて」と頼むと、AIが自律判断してDBにノートを自動生成。 |
| 洗練されたUI/UX | プロ向け2画面UI | Notion/ChatGPT風サイドバー、タイピング演出、3行省略カード、詳細モーダル。 |

## 🛠️ 技術スタック一覧 (Tech Stack)

- **フロントエンド**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS
- **バックエンド**: FastAPI (Python 3.12), Pydantic, Uvicorn
- **データベース**: PostgreSQL (SQLAlchemy ORM), ChromaDB (Vector Search)
- **AI / LLM**: Google Gemini 3.5 Flash (google-genai SDK), pypdf
- **インフラ / デプロイ**: Cloudflare Pages (Frontend), Render (Backend & PostgreSQL), UptimeRobot (常時稼働監視)
- **バージョン管理 / 設計**: Git, GitHub (Issue / PR 運用), Docker / Docker Compose

## 💡 設計・開発でのこだわり (PdM & Engineering Highlights)

### AIの応答性とコストを最適化した「本格RAG」設計

全データをAIに丸ごと渡すのではなく、ChromaDBで関連する上位N件だけをベクトル類似度で抽出してプロンプトに注入することで、APIコストの削減と高速・高精度な回答を両立。

### BackgroundTasks によるノート作成処理の爆速化 (8s ➜ 0.5s)

PostgreSQLへの保存直後にユーザーへレスポンスを返し、重いChromaDBのベクトル計算は裏側で非同期実行させることで、ユーザーの待ち時間を劇的に短縮。

### ユーザー体験（UX）の徹底追求

- 大量のノートでも画面が圧迫されない「3行省略カード ＋ クリックでの詳細モーダル展開」の採用。
- ChatGPT風の1文字ずつ文字が打たれるタイピング演出（Typing Effect）や、AI思考中スピナーによるストレスのない操作感。

---

## 🚀 セットアップ (Getting Started)

当時の手順（フォルダ名は当時のもの。今の手順は [ai-note-app/README.md](../README.md#手元で動かす)）：

```bash
# 1. リポジトリのクローン（当時は別のリポジトリにあった）

# 2. データベース(Docker)の起動
docker compose up -d

# 3. バックエンド(FastAPI)の起動
cd fastapi-practice
pip install -r requirements.txt
uvicorn main:app --reload

# 4. フロントエンド(Next.js)の起動
cd ../note-app
npm install
npm run dev
```
