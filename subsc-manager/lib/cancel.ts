import type { Subscription } from "./types";

export type CancelPage = {
  url: string;
  /** リンクの文字 */
  label: string;
  /** 開いたあとの進み方（直接の解約ページではないときだけ） */
  steps?: string;
};

type Known = CancelPage & { match: RegExp };

const APPLE: CancelPage = {
  url: "https://account.apple.com/account/manage/section/subscriptions",
  label: "解約ページを開く（Apple）",
};

/**
 * 名前から分かる解約ページ。上から順に見る。
 * 各社の公式ヘルプに載っているものだけを直接開く（2026-12-24 確認）。
 * 確かめられなかったものは推測の URL にせず、公式サイトのトップと進み方を出す。
 */
const KNOWN: Known[] = [
  { match: /netflix|ネットフリックス|ネトフリ/, url: "https://www.netflix.com/cancelplan", label: "解約ページを開く" },
  { match: /spotify|スポティファイ/, url: "https://www.spotify.com/account/subscription/manage/", label: "解約ページを開く" },
  { match: /youtube|ユーチューブ/, url: "https://www.youtube.com/paid_memberships", label: "解約ページを開く" },
  { match: /google|gemini|グーグル/, url: "https://play.google.com/store/account/subscriptions", label: "解約ページを開く（Google Play）" },
  { match: /disney|ディズニー/, url: "https://help.disneyplus.com/ja/article/disneyplus-cancel", label: "解約のしかたを開く" },
  {
    match: /(amazon|アマゾン).*(prime|プライム)|アマプラ/,
    url: "https://www.amazon.co.jp/",
    label: "公式サイトを開く",
    steps: "アカウントサービス → プライム会員情報",
  },
  {
    match: /u-?next|ユーネクスト/,
    url: "https://video.unext.jp/",
    label: "公式サイトを開く",
    steps: "アカウント・契約 → 契約内容の確認・解約",
  },
];

/** リンクとして開いてよい URL だけを返す（javascript: などを開かせない）。だめなら null */
export function toCancelUrl(text: string): string | null {
  try {
    const url = new URL(text.trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

/** 解約のときに開くページ。自分で入れた URL を優先し、なければ名前とメモから探す。 */
export function cancelPageOf(s: Pick<Subscription, "name" | "memo" | "cancelUrl">): CancelPage | null {
  const own = toCancelUrl(s.cancelUrl);
  if (own) return { url: own, label: "解約ページを開く" };
  const name = s.name.normalize("NFKC").toLowerCase();
  // Apple 経由の支払いは、サービスのサイトでは解約できない。名前より先に見る
  if (/apple|app store/.test(`${name}\n${s.memo.normalize("NFKC").toLowerCase()}`)) return APPLE;
  const known = KNOWN.find((k) => k.match.test(name));
  return known ? { url: known.url, label: known.label, steps: known.steps } : null;
}
