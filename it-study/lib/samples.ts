import type { Card } from "./types";

// 見本のカード。内容は reference の資料をもとにした（2026-12-24 に確認）。
// 「自分の言葉での説明」は、使う人が書くので空けておく。
type Sample = Omit<Card, "myExplanation" | "createdAt" | "updatedAt">;

const CREATED = "2026-12-24T00:00:00.000Z";

const SAMPLES: Sample[] = [
  // 情報系の基礎科目
  {
    id: "sample-binary-search",
    term: "二分探索",
    field: "アルゴリズム",
    problem: "たくさんのデータを先頭から順に調べると、件数 n に比例して時間がかかる（O(n)）。",
    solution: "データを並べ替えておき、真ん中と比べて、調べる範囲を毎回半分にする。",
    mechanism: "探す値が真ん中より小さければ前半分、大きければ後ろ半分だけを次に調べる。見つかるか、範囲が空になるまで続ける。比べる回数は O(log n)。並んでいないデータには使えない。",
    usage: "並べ替え済みの配列からの検索。「条件を満たす最小の値」を探す問題にも使う。",
    reference: "https://xlinux.nist.gov/dads/HTML/binarySearch.html",
  },
  {
    id: "sample-paging",
    term: "仮想記憶（ページング）",
    field: "OS",
    problem: "複数のプログラムが物理メモリを直接使うと、互いの領域を壊すおそれがあり、メモリの容量を超える量も扱えない。",
    solution: "プログラムには仮想アドレスを見せ、OS とハードウェアが物理アドレスに変換する。",
    mechanism: "メモリをページという固定の大きさに分け、ページテーブルで仮想と物理の対応を管理する。最近使った対応は TLB に置いて速くする。必要なページが物理メモリになければページフォールトが起き、OS がディスクなどから読み込む。",
    usage: "Windows や Linux など、多くの OS のメモリ管理。プロセスごとのメモリの保護にも使う。",
    reference: "https://en.wikipedia.org/wiki/Page_table",
  },
  {
    id: "sample-tcp-handshake",
    term: "TCP の3ウェイハンドシェイク",
    field: "ネットワーク",
    problem: "相手が通信できる状態か分からず、遅れて届いた古い接続要求を新しいものと取り違えるおそれもある。",
    solution: "データを送る前に3回やりとりし、互いのシーケンス番号の初期値を確かめ合ってから接続する。",
    mechanism: "①クライアントが SYN を送る ②サーバーが SYN と ACK をまとめて返す ③クライアントが ACK を返す。これで両方の番号がそろい、順番の管理や再送ができるようになる。",
    usage: "TCP を使う通信の始まり（HTTP/1.1・HTTP/2、SSH、メールなど）。UDP にはこの手順がない。",
    reference: "https://www.rfc-editor.org/rfc/rfc9293.html",
  },
  {
    id: "sample-normalization",
    term: "データベースの正規化",
    field: "データベース",
    problem: "同じ情報が何か所にもあると、直し忘れで食い違いが起き、追加や削除もしにくくなる。",
    solution: "1つの事実を1か所だけに持つように、表を分ける。",
    mechanism: "第1正規形：1つの欄に1つの値だけを入れ、繰り返しをなくす。第2正規形：主キーの一部だけで決まる列を別の表に分ける。第3正規形：主キー以外の列を通して決まる列を別の表に分ける。",
    usage: "業務システムなどの表の設計。読み出しを速くするために、あえて崩すこともある。",
    reference: "https://learn.microsoft.com/en-us/troubleshoot/microsoft-365-apps/access/database-normalization-description",
  },
  {
    id: "sample-cpu-cache",
    term: "キャッシュメモリ",
    field: "コンピュータの仕組み",
    problem: "CPU に比べて主記憶（メインメモリ）が遅く、データを待つ時間が長くなる。",
    solution: "CPU の近くに小さくて速いメモリを置き、よく使うデータの写しを入れておく。",
    mechanism: "まずキャッシュを調べ、あれば（ヒット）すぐ使い、なければ（ミス）主記憶から読み込む。最近使ったデータや、その近くのデータはまた使われやすい（局所性）ので効果が出る。",
    usage: "CPU の L1・L2・L3 キャッシュ。「近くに写しを置く」考え方は、ブラウザや CDN のキャッシュにも共通する。",
    reference: "https://en.wikipedia.org/wiki/CPU_cache",
  },
  // 就活で話す用語
  {
    id: "sample-rest-api",
    term: "REST API",
    field: "Web開発",
    problem: "機能ごとに呼び出し方がばらばらだと、画面・スマホ・他社のシステムから使いにくい。",
    solution: "データを URL で表し、HTTP の決まった操作（メソッド）でやりとりする形にそろえる。",
    mechanism: "例：GET /notes で一覧、POST /notes で追加、DELETE /notes/1 で削除。結果は状態コード（200、404 など）と JSON などで返す。サーバーは前のリクエストの状態を覚えず、必要な情報は毎回送る。",
    usage: "Web やスマホの画面とサーバーの間、外部サービスとの連携。",
    reference: "https://developer.mozilla.org/en-US/docs/Glossary/REST",
  },
  {
    id: "sample-ci-cd",
    term: "CI/CD",
    field: "開発の進め方",
    problem: "変更をためてから手作業で合わせて公開すると、不具合の発見が遅れ、原因も探しにくい。",
    solution: "変更を小さくこまめに合わせ、テストから公開までを自動で行う。",
    mechanism: "CI（継続的インテグレーション）：コードを共有の場所に入れるたびに、ビルドとテストを自動で走らせる。CD：テストを通った変更を、公開できる状態にする（継続的デリバリー）、または公開まで自動で行う（継続的デプロイ）。",
    usage: "GitHub Actions などで、push や pull request のたびにテストを走らせる。",
    reference: "https://docs.github.com/en/actions/get-started/continuous-integration",
  },
  {
    id: "sample-container",
    term: "コンテナ（Docker）",
    field: "インフラ",
    problem: "「自分の PC では動くのに、ほかの環境では動かない」という、環境の違いによる問題が起きる。",
    solution: "アプリと、動かすのに必要なファイルをイメージにまとめ、どこでも同じ形で動かす。",
    mechanism: "イメージから、ほかと切り離されたプロセス（コンテナ）を起動する。ホストの OS のカーネルを共有するので、OS ごと動かす仮想マシンより小さく、起動も速い。その分、切り離しの強さは仮想マシンのほうが上。",
    usage: "開発環境をそろえる、サーバーへの公開、CI でのテスト。",
    reference: "https://docs.docker.com/get-started/docker-overview/",
  },
  {
    id: "sample-rag",
    term: "RAG（検索拡張生成）",
    field: "AI",
    problem: "LLM は、学習していない新しい情報や社内の資料を知らず、答えの根拠も示しにくい。",
    solution: "質問に関係する資料を先に探し、それを LLM に渡して答えさせる。",
    mechanism: "よくある形：資料を短く分けてベクトル（意味を表す数の並び）に変えておく。質問に近いものを検索し、質問と一緒に LLM に渡す。検索が外れると答えも悪くなり、誤った答えが完全になくなるわけではない。",
    usage: "社内文書への質問応答、問い合わせ対応、自分のノートの検索。",
    reference: "https://arxiv.org/abs/2005.11401",
  },
  {
    id: "sample-context-window",
    term: "コンテキストウィンドウ",
    field: "AI",
    problem: "LLM が一度に扱える文章の量には上限があり、長い会話や資料を全部は渡せないことがある。",
    solution: "上限（トークン数）を意識して、必要な情報だけを選んで渡す。",
    mechanism: "LLM は文章をトークンという単位に分けて扱う。指示・会話の履歴・資料に加え、これから出す答えも同じ枠に入る。枠は学習したデータの量とは別で、作業中の記憶にあたる。多く渡せば必ず良くなるわけではない。",
    usage: "長い会話の要約、RAG で渡す資料の量の調整、モデル選び。",
    reference: "https://platform.claude.com/docs/en/build-with-claude/context-windows",
  },
];

export const SAMPLE_CARDS: Card[] = SAMPLES.map((s) => ({ ...s, myExplanation: "", createdAt: CREATED, updatedAt: CREATED }));
