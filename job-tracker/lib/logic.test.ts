import { describe, expect, it } from "vitest";
import { collectDeadlines, daysLabel, dayNumber, localToday, nextOpenDeadline, statusOf } from "./deadlines";
import { ALL_GROUPS, filterByGroup, groupsOf, NO_GROUP } from "./groups";
import { aiScoreOf, cellOf, rankCompanies, scoreOf, shownScoreOf } from "./scoring";
import { BROKEN_KEY_PREFIX, createLocalStore, parseAiScore, parseData, STORAGE_KEY } from "./storage";
import type { Company } from "./types";

function company(over: Partial<Company>): Company {
  return {
    id: over.name ?? "x",
    name: "会社",
    role: "",
    group: "",
    stage: "entry",
    memo: "",
    ratings: {},
    aiScore: null,
    research: { corporateNumber: "", linkedName: "", facts: {} },
    deadlines: [],
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    ...over,
  };
}

describe("評価点", () => {
  it("全部 5 なら 100 点、全部 1 なら 20 点", () => {
    const all = (n: number) => ({ worklife: n, pay: n, tech: n, product: n, brand: n, future: n });
    expect(scoreOf(all(5))).toEqual({ total: 100, rated: 6 });
    expect(scoreOf(all(1))).toEqual({ total: 20, rated: 6 });
  });

  it("配点の重みが効く（働きやすさ20点と将来10点）", () => {
    // 働きやすさ 5、将来 1 → (20*1 + 10*0.2) / 30 = 73.3 → 73
    expect(scoreOf({ worklife: 5, future: 1 }).total).toBe(73);
  });

  it("付けていない項目は 0 点扱いにせず、付けた項目だけで 100 点に直す", () => {
    expect(scoreOf({ tech: 4 })).toEqual({ total: 80, rated: 1 });
  });

  it("何も付けていなければ点なし", () => {
    expect(scoreOf({})).toEqual({ total: null, rated: 0 });
  });

  it("並べ替え：点の高い順、点なしは最後", () => {
    const ranked = rankCompanies([
      company({ name: "C", ratings: {} }),
      company({ name: "A", ratings: { tech: 3 } }),
      company({ name: "B", ratings: { tech: 5 } }),
    ]).map((r) => r.company.name);
    expect(ranked).toEqual(["B", "A", "C"]);
  });
});

describe("AI の評価", () => {
  // メルカリ（合う企業ティア表 2026-11-24）：12+17+17+14+14+9 = 83
  const mercari = {
    points: { worklife: 12, pay: 17, tech: 17, product: 14, brand: 14, future: 9 },
    source: "合う企業ティア表",
    asOf: "2026-11-24",
  };

  it("配点そのままの点で持つので、元の合計点とずれない（1〜5 に丸めると 84 になる）", () => {
    expect(aiScoreOf(mercari)).toEqual({ total: 83, rated: 6 });
  });

  it("自分の評価が1つでもあれば、そちらを出す。なければ AI の評価を出す", () => {
    expect(shownScoreOf({ ratings: {}, aiScore: mercari })).toEqual({ total: 83, rated: 6, by: "ai" });
    expect(shownScoreOf({ ratings: { tech: 5 }, aiScore: mercari })).toEqual({ total: 100, rated: 1, by: "self" });
    expect(shownScoreOf({ ratings: {}, aiScore: null })).toEqual({ total: null, rated: 0, by: null });
  });

  it("比較の表の1マス：AI の点は 1〜5 に直して小数1桁", () => {
    expect(cellOf({ ratings: {}, aiScore: mercari }, "worklife", "ai")).toBe("3.0");
    expect(cellOf({ ratings: {}, aiScore: mercari }, "future", "ai")).toBe("4.5");
    expect(cellOf({ ratings: { tech: 4 }, aiScore: mercari }, "tech", "self")).toBe("4");
  });

  it("並べ替えでは、自分の評価と AI の評価を同じ物差し（100点）で比べる", () => {
    const ranked = rankCompanies([
      company({ name: "自分70", ratings: { tech: 3, pay: 4 } }),
      company({ name: "AI83", aiScore: mercari }),
      company({ name: "なし" }),
    ]).map((r) => r.company.name);
    expect(ranked).toEqual(["AI83", "自分70", "なし"]);
  });

  it("読み込み：配点を超える点・数でない点は捨て、1項目も読めなければ null", () => {
    expect(parseAiScore({ points: { worklife: 25, pay: "17", tech: 17.5 }, source: "x", asOf: "2026-11-24" })).toEqual({
      points: { tech: 17.5 },
      source: "x",
      asOf: "2026-11-24",
    });
    expect(parseAiScore({ points: { worklife: 99 } })).toBeNull();
    expect(parseAiScore(undefined)).toBeNull();
  });

  it("AI の評価の欄がない前のデータも読める", () => {
    const data = parseData(JSON.stringify({ version: 1, companies: [{ id: "a", name: "A", stage: "entry" }] }));
    expect(data.companies[0].aiScore).toBeNull();
  });
});

describe("締切", () => {
  const today = "2026-12-09";
  const dl = (date: string, done = false) => ({ id: date, title: "ES", date, done });

  it("日付だけで日数を数える（月またぎ・年またぎ）", () => {
    expect(dayNumber("2027-01-01") - dayNumber("2026-12-31")).toBe(1);
    expect(dayNumber("2027-03-01") - dayNumber("2027-02-28")).toBe(1);
  });

  it("状態の分け方：過ぎた・今日・3日以内・それより先・完了", () => {
    expect(statusOf(dl("2026-12-08"), today).status).toBe("overdue");
    expect(statusOf(dl("2026-12-09"), today).status).toBe("today");
    expect(statusOf(dl("2026-12-12"), today).status).toBe("soon");
    expect(statusOf(dl("2026-12-13"), today).status).toBe("later");
    expect(statusOf(dl("2026-12-01", true), today).status).toBe("done");
  });

  it("近い順に並べ、完了は最後、終了した会社の締切は出さない", () => {
    const items = collectDeadlines(
      [
        company({ name: "A", deadlines: [dl("2026-12-20"), dl("2026-12-05", true)] }),
        company({ name: "B", deadlines: [dl("2026-12-07")] }),
        company({ name: "Z", stage: "closed", deadlines: [dl("2026-12-10")] }),
      ],
      today,
    );
    expect(items.map((i) => `${i.company.name}:${i.deadline.date}`)).toEqual([
      "B:2026-12-07",
      "A:2026-12-20",
      "A:2026-12-05",
    ]);
  });

  it("1社の次の締切：完了を除いて、いちばん近いもの", () => {
    const c = company({ deadlines: [dl("2026-12-20"), dl("2026-12-10", true), dl("2026-12-15")] });
    expect(nextOpenDeadline(c, today)?.deadline.date).toBe("2026-12-15");
    expect(nextOpenDeadline(company({}), today)).toBeUndefined();
  });

  it("表示の言葉", () => {
    expect(daysLabel({ daysLeft: 0, status: "today" })).toBe("今日");
    expect(daysLabel({ daysLeft: 3, status: "soon" })).toBe("あと3日");
    expect(daysLabel({ daysLeft: -2, status: "overdue" })).toBe("2日過ぎた");
  });

  it("今日の日付は端末の時刻で決める", () => {
    expect(localToday(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });

  it("形の違う日付はエラー", () => {
    expect(() => dayNumber("2026/12/09")).toThrow();
  });
});

describe("分類", () => {
  const list = [
    company({ name: "A", group: "主要" }),
    company({ name: "B", group: "注目" }),
    company({ name: "C", group: "主要" }),
    company({ name: "D", group: "" }),
  ];

  it("分類の一覧は、最初に出てきた順（候補の順）で重ならない", () => {
    expect(groupsOf(list)).toEqual(["主要", "注目"]);
  });

  it("絞り込み：すべて・分類ごと・分類なし", () => {
    const names = (f: string) => filterByGroup(list, f).map((c) => c.name);
    expect(names(ALL_GROUPS)).toEqual(["A", "B", "C", "D"]);
    expect(names("主要")).toEqual(["A", "C"]);
    expect(names(NO_GROUP)).toEqual(["D"]);
  });

  it("分類の欄がない古いデータは「分類なし」として読める", () => {
    const data = parseData(JSON.stringify({ version: 1, companies: [{ id: "1", name: "A社" }, { id: "2", name: "B社", group: " 主要 " }] }));
    expect(data.companies.map((c) => c.group)).toEqual(["", "主要"]);
  });
});

describe("保存データの読み込み", () => {
  it("壊れた会社・締切・評価は捨てて、読めるものだけ残す", () => {
    const data = parseData(
      JSON.stringify({
        version: 1,
        companies: [
          { id: "1", name: "A社", stage: "nope", ratings: { tech: 9, pay: 4 }, deadlines: [{ id: "d", date: "12/1" }] },
          { id: "2", name: "  " },
          "壊れた行",
        ],
      }),
    );
    expect(data.companies).toHaveLength(1);
    const a = data.companies[0];
    expect(a.stage).toBe("interested");
    expect(a.ratings).toEqual({ pay: 4 });
    expect(a.deadlines).toEqual([]);
  });

  it("このアプリのデータでなければエラー", () => {
    expect(() => parseData(JSON.stringify({ version: 2, companies: [] }))).toThrow();
    expect(() => parseData("[]")).toThrow();
  });

  function memoryStorage() {
    const map = new Map<string, string>();
    return {
      map,
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, v),
    };
  }

  it("保存して読み直すと同じ中身", () => {
    const mem = memoryStorage();
    const store = createLocalStore(mem);
    const data = { version: 1 as const, companies: [company({ name: "A社", ratings: { tech: 4 } })] };
    store.save(data);
    expect(store.load()).toEqual(data);
  });

  it("読めないデータは控えを残してから空で始める（上書きで消えない）", () => {
    const mem = memoryStorage();
    mem.setItem(STORAGE_KEY, "{壊れたJSON");
    const store = createLocalStore(mem);
    expect(store.load().companies).toEqual([]);
    const backups = [...mem.map.keys()].filter((k) => k.startsWith(BROKEN_KEY_PREFIX));
    expect(backups).toHaveLength(1);
    expect(mem.map.get(backups[0])).toBe("{壊れたJSON");
  });
});
