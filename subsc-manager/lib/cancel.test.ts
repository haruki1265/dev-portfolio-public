import { describe, expect, it } from "vitest";
import { cancelPageOf, toCancelUrl } from "./cancel";
import { parseData } from "./storage";

const page = (name: string, memo = "", cancelUrl = "") => cancelPageOf({ name, memo, cancelUrl });

describe("解約ページ", () => {
  it("名前から公式のページを選ぶ（全角や大文字でも）", () => {
    expect(page("Netflix")?.url).toBe("https://www.netflix.com/cancelplan");
    expect(page("ＮＥＴＦＬＩＸ")?.url).toBe("https://www.netflix.com/cancelplan");
    expect(page("Google AI Pro（学割）")?.url).toContain("play.google.com");
    expect(page("YouTube Premium")?.url).toContain("youtube.com");
    expect(page("U-NEXT")?.steps).toBeTruthy();
    expect(page("Amazon プライム")?.steps).toBeTruthy();
  });
  it("Apple 経由の支払いは、サービスの名前より Apple を優先する", () => {
    expect(page("Google の保存容量", "Apple 経由の支払い")?.url).toContain("account.apple.com");
    expect(page("Apple Music（学生）")?.url).toContain("account.apple.com");
  });
  it("自分で入れた URL をいちばん優先する", () => {
    expect(page("Netflix", "Apple 経由", "https://example.com/cancel")?.url).toBe("https://example.com/cancel");
  });
  it("知らないサービスには、推測のリンクを出さない", () => {
    expect(page("見本の動画サービス")).toBeNull();
    expect(page("Amazon Music")).toBeNull();
  });
  it("http と https 以外は開かせない", () => {
    expect(toCancelUrl(" https://example.com/a ")).toBe("https://example.com/a");
    for (const bad of ["javascript:alert(1)", "data:text/html,x", "example.com", ""]) expect(toCancelUrl(bad)).toBeNull();
  });
  it("前の版のデータも読め、危ない URL は空にして契約は残す", () => {
    const old = { id: "a", name: "見本", price: 100, currency: "JPY", cycle: "monthly", startsOn: "2027-01-10" };
    const text = (extra: object) => JSON.stringify({ version: 1, subscriptions: [{ ...old, ...extra }] });
    for (const extra of [{}, { cancelUrl: "javascript:alert(1)" }]) {
      const { data, dropped } = parseData(text(extra));
      expect(dropped).toBe(0);
      expect(data.subscriptions[0].cancelUrl).toBe("");
    }
  });
});
