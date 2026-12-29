import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** スマホからつなぐときの、この PC の名前（〇〇.ts.net）と、自分の Tailscale のアカウント */
export type Phone = { host: string; login: string };

/** データと同じ場所の phone.json を読む。なければ、この PC の画面からしか使えない */
export function readPhone(dir: string): Phone | null {
  const file = join(dir, "phone.json");
  if (!existsSync(file)) return null;
  try {
    const { host, login } = JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, "")) as Partial<Phone>;
    return typeof host === "string" && /^[a-z0-9-]+\.[a-z0-9-]+\.ts\.net$/.test(host) && typeof login === "string" && login ? { host, login } : null;
  } catch {
    return null;
  }
}

/** この PC の画面か、自分の Tailscale からの、このアプリの画面だけを通す（ほかのサイトから読まれたり書かれたりしないように） */
export function isOwnPage(headers: Headers, phone: Phone | null): boolean {
  const host = headers.get("host") ?? "";
  const origin = headers.get("origin");
  if (/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)) return origin === null || origin === `http://${host}`;
  // tailscale-user-login は Tailscale が付ける。一般公開（Funnel）で届いたものには付かないので、ここで止まる
  return phone !== null && host === phone.host && headers.get("tailscale-user-login") === phone.login && (origin === null || origin === `https://${host}`);
}
