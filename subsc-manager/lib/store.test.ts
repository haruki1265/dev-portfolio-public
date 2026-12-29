import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, PUT } from "@/app/api/data/route";
import { localToday } from "./dates";
import { readData, writeData } from "./fileData";
import { ConflictError, createStore } from "./store";
import type { AppData } from "./types";

const app = (...names: string[]): AppData => ({
  version: 1,
  subscriptions: names.map((name) => ({
    id: name, name, price: 100, currency: "JPY", cycle: "monthly", startsOn: "2027-01-10",
    trial: false, canceled: false, expense: false, considering: false, category: "", memo: "", cancelUrl: "",
    // 支払日が来ても支出に入らないようにして、いつ走らせても同じ結果にする
    postedUntil: "2099-12-31",
  })),
  spendings: [],
});

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "subsc-test-"));
  vi.stubEnv("SUBSC_DATA_DIR", dir);
});
afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

describe("データのファイル", () => {
  it("書いたものがそのまま読め、読んだあとに変わっていれば上書きしない", () => {
    expect(readData(dir)).toMatchObject({ rev: "", exists: false });
    const first = writeData(dir, app("a"), "");
    expect(first.ok && readData(dir)).toMatchObject({ data: app("a"), exists: true });
    expect(writeData(dir, app("b"), "")).toMatchObject({ ok: false, current: { data: app("a") } });
    expect(readData(dir).data).toEqual(app("a"));
  });
  it("その日の最初の内容を1つだけ控える", () => {
    for (const name of ["a", "b", "c"]) writeData(dir, app(name), readData(dir).rev);
    const backups = readdirSync(dir).filter((f) => f.startsWith("backup-"));
    expect(backups).toHaveLength(1);
    expect(JSON.parse(readFileSync(join(dir, backups[0]), "utf8"))).toEqual(app("a"));
  });
  it("壊れたファイルは、別の名前で残してから空で始める", () => {
    writeFileSync(join(dir, "data.json"), "{こわれた");
    const { data, rev } = readData(dir);
    expect(data.subscriptions).toEqual([]);
    expect(readFileSync(join(dir, `unreadable-${rev}.json`), "utf8")).toBe("{こわれた");
  });
});

/** サーバーを立てずに、画面からの呼び出しを API の関数に渡す */
const request = ((path: string, init?: RequestInit) => {
  const req = new Request(`http://localhost:3103${path}`, { ...init, headers: { ...init?.headers, host: "localhost:3103" } });
  return Promise.resolve(init?.method === "PUT" ? PUT(req) : GET(req));
}) as typeof fetch;

describe("画面からの読み書き", () => {
  it("続けて保存しても、最後の内容になる", async () => {
    const s = createStore(request);
    await s.load();
    await Promise.all([s.save(app("a")), s.save(app("a", "b"))]);
    expect((await s.load())?.data).toEqual(app("a", "b"));
  });
  it("別の窓で変わっていたら上書きせず、古い内容の保存は続きも止める", async () => {
    const [one, two] = [createStore(request), createStore(request)];
    await Promise.all([one.load(), two.load()]);
    await one.save(app("one"));
    const results = await Promise.allSettled([two.save(app("two")), two.save(app("two", "three"))]);
    const reasons = results.map((r) => (r.status === "rejected" ? (r.reason as ConflictError) : null));
    expect(reasons[0]?.current).toEqual(app("one"));
    expect(reasons[1]).toBeInstanceOf(ConflictError);
    expect(readData(dir).data).toEqual(app("one"));
    await two.save(app("one", "two"));
    expect(readData(dir).data).toEqual(app("one", "two"));
  });
  it("読んでいる間に保存を頼まれたら、読んだ内容を使わない", async () => {
    const s = createStore(request);
    await s.load();
    const loading = s.load();
    await Promise.resolve();
    const saving = s.save(app("new"));
    expect(await loading).toBeNull();
    await saving;
    expect(readData(dir).data).toEqual(app("new"));
  });
  it("ほかのサイトや、別の名前での呼び出しは断る", async () => {
    const call = (headers: Record<string, string>) => GET(new Request("http://localhost:3103/api/data", { headers })).status;
    expect(call({ host: "localhost:3103" })).toBe(200);
    expect(call({ host: "evil.example" })).toBe(403);
    expect(call({ host: "localhost:3103", origin: "https://evil.example" })).toBe(403);
    const put = (body: string, type: string) =>
      PUT(new Request("http://localhost:3103/api/data", { method: "PUT", body, headers: { host: "localhost:3103", "content-type": type } }));
    const ok = JSON.stringify({ data: app("a"), rev: "" });
    expect((await put(ok, "text/plain")).status).toBe(403);
    expect((await put('{"data":{},"rev":""}', "application/json")).status).toBe(400);
    expect(readData(dir).exists).toBe(false);
    const beforeSpendings = JSON.stringify({ data: { version: 1, subscriptions: [] }, rev: "" });
    expect((await put(beforeSpendings, "application/json")).status).toBe(400);
    expect((await put(ok, "application/json")).status).toBe(200);
  });
  it("スマホからは、設定した名前と自分のアカウントのときだけ通す", () => {
    const host = "my-pc.example-net.ts.net";
    const call = (headers: Record<string, string>) => GET(new Request("http://localhost:3103/api/data", { headers })).status;
    const mine = { host, "tailscale-user-login": "me@example.com" };
    expect(call(mine)).toBe(403);
    writeFileSync(join(dir, "phone.json"), JSON.stringify({ host, login: "me@example.com" }));
    expect(call(mine)).toBe(200);
    expect(call({ ...mine, origin: `https://${host}` })).toBe(200);
    expect(call({ host })).toBe(403);
    expect(call({ ...mine, "tailscale-user-login": "other@example.com" })).toBe(403);
    expect(call({ ...mine, host: "other.example-net.ts.net" })).toBe(403);
    expect(call({ ...mine, origin: "https://evil.example" })).toBe(403);
  });
  it("開いたときに、支払日が来たものを支出に入れてファイルに残す", async () => {
    const due = app("a");
    due.subscriptions[0] = { ...due.subscriptions[0], startsOn: localToday(), postedUntil: "" };
    writeData(dir, due, "");
    const s = createStore(request);
    const loaded = await s.load();
    expect(loaded?.data.spendings).toHaveLength(1);
    expect(readData(dir).data).toEqual(loaded?.data);
    await s.save({ ...loaded!.data, spendings: [] });
    expect((await s.load())?.data.spendings).toEqual([]);
  });
});
