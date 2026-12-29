// 占いの意味を読み比べたサイトと動画（2026-12-24 に確認）。文章は写さず、共通していた意味だけを使った。

export type Source = { title: string; url: string };

export const METHODS: { name: string; use: string; note: string; sources: Source[] }[] = [
  {
    name: "九星気学",
    use: "総合運、前の言葉、月ごとの運勢、吉方位",
    note: "盤の位置は4つのサイトで一致。順位は3つの記事・動画の平均です。四緑木星のように、見方が2位と8位に割れた星もあります。",
    sources: [
      { title: "KAUCIM「2027年の九星気学」", url: "https://www.kaucim.ai/ja/kippou/2027" },
      { title: "fukucalendar「九星気学 2027年の年間運勢」", url: "https://fukucalendar.com/knowledge/kyusei/kyusei-2027-nenkan-unsei" },
      { title: "VEIL「九星気学 2027年の運勢」", url: "https://masanosuke.net/kusei/kusei-2027/" },
      { title: "sumai-kigaku「九星気学の運勢」", url: "https://sumai-kigaku.com/kyusei-kigaku-unsei/" },
      { title: "動画：和尚の開運宝典「2027九星ランキング」（2026-12-22）", url: "https://www.youtube.com/watch?v=oawt9iLoaBs" },
      { title: "動画：気学9ガールズ「2027年総合年間運勢ランキング」（2026-12-22）", url: "https://www.youtube.com/watch?v=pCljdhu_BGM" },
      { title: "動画：うらバラ!「2027年運勢を占い師親子で徹底解説」（2026-12-07）", url: "https://www.youtube.com/watch?v=sP2RgRKLpNA" },
    ],
  },
  {
    name: "数秘術",
    use: "仕事・勉強運、後ろの言葉、月ごとのひとこと、性格",
    note: "1〜9の意味はどのサイトもほぼ同じ。11・22の扱いは流派で分かれるので、性格では残し、年と月では1桁にしました。",
    sources: [
      { title: "Almanac「Personal Year Number」（英語）", url: "https://www.almanac.com/whats-your-personal-year-number-numerology-guide" },
      { title: "シエナ「パーソナルマンスナンバーとは？」（note）", url: "https://note.com/siena_stellaris/n/nbe517a3afa2f" },
      { title: "Stellica「カバラ パーソナルマンスの意味」", url: "https://www.stellica.jp/blog/kabbalah-personal-month" },
      { title: "Relacion「数秘術の個人月数」", url: "https://relacion-jp.com/column/394/" },
      { title: "Numerology.com「Life Path Number」（英語）", url: "https://www.numerology.com/articles/your-numerology-chart/life-path-number/" },
    ],
  },
  {
    name: "西洋占星術",
    use: "恋愛運",
    note: "木星が7月26日にしし座からおとめ座へ移ることは、3つのサイトで一致。インド占星術では日付が違います。",
    sources: [
      { title: "UpAstrology「Major Transits 2027」（英語）", url: "https://upastrology.com/2027/major-transits" },
      { title: "Natal Junction「2027 Horoscope」（英語）", url: "https://www.nataljunction.com/blog/2027-horoscope-every-sign" },
      { title: "Astrology News「Astrology 2027」（英語）", url: "https://www.astrologynews.net/blog/astrology-2027-year-ahead-key-dates/" },
      { title: "12星座wiki「木星が各ハウスに入ったとき」", url: "https://chicochelsy.com/12wiki/index.php/2024/07/21/t_jupiter/" },
    ],
  },
  {
    name: "四柱推命（日干）",
    use: "金運、健康運",
    note: "使うのは生まれた日の十干と2027年の「丁」の関係だけ。本来は年・月・日・時刻のすべてを見る占いなので、入り口の部分です。",
    sources: [
      { title: "優しい四柱推命「2027年 日干別まとめ」", url: "https://sup.andyou.jp/shicyusuimei/2027_fortune/nikkan_2027/" },
      { title: "VEIL「四柱推命 2027年の運勢」", url: "https://masanosuke.net/shichusuimei/2027/" },
      { title: "姓名判断大全「2027年の運勢 四柱推命」", url: "https://shindan.kosazukari.com/shichu/2027" },
    ],
  },
  {
    name: "干支",
    use: "人間関係運、総合運の★",
    note: "上位3つ（午・卯・亥）と下位3つ（子・戌・丑）は、2つのサイトで同じ順位でした。真ん中の順位は割れています。",
    sources: [
      { title: "i6i6「2027年の干支占い」", url: "https://i6i6.co.jp/uranai/eto-2027/" },
      { title: "omajinai「2027年の干支運勢ランキング」", url: "https://omajinai.co.jp/etoranking/" },
    ],
  },
  {
    name: "マヤ暦",
    use: "マヤ暦でみるあなた（性格とひとこと。★には使わない）",
    note: "20の紋章は、1987年に作られた「ドリームスペル」という方式で、古代マヤの記録そのものではありません。KIN の計算は、2つのサイトの例と合うことを確かめました。うるう年の扱いは流派で違い、このサイトは2月29日を数えない方式です（うるう年の3月生まれは、ほかのサイトと1つずれることがあります）。",
    sources: [
      { title: "VEIL「マヤ暦とは」", url: "https://masanosuke.net/mayareki/guide/" },
      { title: "日本マヤ暦セラピスト協会「マヤ暦の調べ方」", url: "https://mayan-astrology.org/contents/how-to-calculate-mayan-calendar-kin/" },
      { title: "ゆるぴよ占い研究室「20の紋章」", url: "https://www.yurupiyori.com/maya_kamon.html" },
      { title: "nora「20の紋章の説明」（note）", url: "https://note.com/noramikozou/n/n3cecd5044bd6" },
      { title: "YOKAI.JP「The 20 Solar Seals」（英語）", url: "https://yokai.jp/en/maya-calendar/seal" },
      { title: "動画：マヤ暦コーチ あゆ「太陽の紋章 全20種類」（2024-03-03）", url: "https://www.youtube.com/watch?v=rRPXCT1ggj4" },
    ],
  },
  {
    name: "タロット",
    use: "ひつじのタロット（大アルカナ22枚の1枚引き）",
    note: "正位置の意味はどの資料もほぼ同じ。逆位置は、悪い意味ではなく「弱まり・行きすぎ・遅れ」として書きました。番号は、力が8・正義が11の並びです。",
    sources: [
      { title: "まさる「大アルカナ22枚の意味」（ココナラブログ）", url: "https://coconala.com/blogs/6229865/788921" },
      { title: "Labyrinthos「Tarot Card Meanings List」（英語）", url: "https://labyrinthos.co/blogs/tarot-card-meanings-list/tagged/major-arcana" },
      { title: "JobCannon「タロットカードの意味」", url: "https://jobcannon.io/ja/tarot" },
      { title: "動画：ほしひろ先生「タロット1枚引き完全ガイド」（2025-05-08）", url: "https://www.youtube.com/watch?v=xYQP7mcDdWU" },
    ],
  },
  {
    name: "おみくじ",
    use: "運勢の並びと、項目の選び方",
    note: "並びに全国共通の決まりはありません。神社本庁が例に挙げる6段階に、大凶を足しました。20本のうち凶が3本、大凶が1本です。凶が3割のお寺もあります。",
    sources: [
      { title: "アソビュー！「おみくじの順番は？」", url: "https://www.asoview.com/note/8185/" },
      { title: "ニッポン旅マガジン「浅草寺のおみくじに凶が多いのは本当!?」", url: "https://tabi-mag.jp/unknown-japan78/" },
      { title: "動画：竹森みこ「おみくじの本当の意味」（2026-01-10）", url: "https://www.youtube.com/watch?v=Ls1Vo3mGyhM" },
    ],
  },
  {
    name: "暦",
    use: "九星の年の区切り（立春）",
    note: "2027年の立春は2月4日10時46分。ほかの年の日付は天文計算で出しました。",
    sources: [{ title: "国立天文台「令和9年 暦要項」", url: "https://eco.mtk.nao.ac.jp/koyomi/yoko/2027/rekiyou272.html" }],
  },
];

/** ほかのサイトに根拠がない、このアプリの創作 */
export const ORIGINAL = [
  "★の数の付け方（順位の平均や、意味に合わせた足し引きの点）",
  "「スタート×成果」のような言葉の組み合わせと、ひつじの絵",
  "ラッキーカラーとラッキーアイテム",
  "おみくじ20本の題・句・文と、出る割合",
  "タロットの絵と「今日の一歩」",
  "マヤ暦の「2027年のひとこと」",
];
