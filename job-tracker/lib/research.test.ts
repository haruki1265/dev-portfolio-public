import { describe, expect, it } from "vitest";
import {
  applyResearchPatch,
  isResearchPatch,
  mergeFacts,
  newPatchFiles,
  parseResearchPatch,
  patchFileKey,
} from "./patch";
import { leadingNumber, parseResearch, type Fact } from "./research";
import {
  exactMatch,
  factsFromShokuba,
  lookupShokuba,
  newGradAttrition,
  normalizeName,
  searchShokuba,
  SHOKUBA_COLUMNS,
  SHOKUBA_SOURCE,
  toRow,
} from "./shokuba";
import { parseData } from "./storage";
import type { AppData, Company } from "./types";

/** 索引の1行を、列の名前で作る */
function row(over: Partial<Record<(typeof SHOKUBA_COLUMNS)[number], string>>): string[] {
  return SHOKUBA_COLUMNS.map((k) => over[k] ?? "");
}

const ROWS = [
  row({ corporateNumber: "1000000000001", name: "株式会社リクルートオフィスサポート", employees: "592人" }),
  row({ corporateNumber: "1000000000002", name: "株式会社リクルート", employees: "20000人", leaveRate: "70.0%" }),
  row({ corporateNumber: "1000000000003", name: "株式会社ＤｅＮＡ　Ｇａｍｅｓ", employees: "137人" }),
  row({ corporateNumber: "1000000000004", name: "株式会社オービック", employees: "33人" }),
  row({ corporateNumber: "1000000000005", name: "株式会社オービック", employees: "2125人" }),
];

const fact = (value: string, source = "自分で入力"): Fact => ({ value, source, url: "", asOf: "", confidence: "⚠️" });

function company(over: Partial<Company>): Company {
  return {
    id: over.name ?? "x",
    name: "会社",
    role: "",
    group: "",
    stage: "interested",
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

describe("会社名の整え方と検索", () => {
  it("全角・法人の種類・空白をならす", () => {
    expect(normalizeName("株式会社ＤｅＮＡ　Ｇａｍｅｓ")).toBe("denagames");
    expect(normalizeName("Turing（スタートアップ）")).toBe("turing");
  });

  it("名前が同じ会社を前に、同じ順位なら従業員の多い順に並べる", () => {
    const hits = searchShokuba(ROWS, "リクルート");
    expect(hits.map((h) => h.corporateNumber)).toEqual(["1000000000002", "1000000000001"]);
    expect(searchShokuba(ROWS, "オービック").map((h) => h.employees)).toEqual(["2125人", "33人"]);
  });

  it("1文字では探さない", () => {
    expect(searchShokuba(ROWS, "リ")).toEqual([]);
  });

  it("自動で決めるのは、名前がぴったり同じ会社が1つだけのとき", () => {
    expect(exactMatch(searchShokuba(ROWS, "リクルート"), "リクルート")?.corporateNumber).toBe("1000000000002");
    expect(exactMatch(searchShokuba(ROWS, "オービック"), "オービック")).toBeNull(); // 同じ名前が2社
    expect(exactMatch(searchShokuba(ROWS, "DeNA"), "DeNA")).toBeNull(); // 子会社しかない
  });

  it("法人番号で引ける", () => {
    expect(lookupShokuba(ROWS, "1000000000003")?.name).toBe("株式会社ＤｅＮＡ　Ｇａｍｅｓ");
    expect(lookupShokuba(ROWS, "9999999999999")).toBeNull();
  });
});

describe("しょくばらぼの数字をアプリの項目に直す", () => {
  it("新卒の離職率は3年度分を足して計算する", () => {
    expect(newGradAttrition("10/12/8人", "0/1/2人")).toEqual({ rate: 10, hired: 30, left: 3 });
    expect(newGradAttrition("0/0/0人", "0/0/0人")).toBeNull();
    expect(newGradAttrition("10/12人", "0/1/2人")).toBeNull();
  });

  it("値のある項目だけを、出典・日付・確かさつきで入れる", () => {
    const facts = factsFromShokuba(
      toRow(
        row({
          employees: "2101人",
          newGradHired: "10/12/8人",
          newGradLeft: "0/1/2人",
          overtimeYouth: "20.5時間",
          leaveRate: "75.1%",
          leaveDays: "15.2日",
          parentalLeaveMale: "86.4%",
          updatedAt: "2026-04-23 13:27:03",
        }),
      ),
    );
    expect(Object.keys(facts).sort()).toEqual(["employees", "newGradAttrition", "overtime", "paidLeave", "parentalLeave"]);
    expect(facts.newGradAttrition?.value).toBe("10%（直近3年度の新卒 30人中 3人が離職）");
    expect(facts.paidLeave?.value).toBe("75.1%（正社員 年15.2日）");
    expect(facts.parentalLeave?.value).toBe("男性86.4%");
    expect(facts.employees).toMatchObject({ asOf: "2026-04-23", confidence: "✅" });
    expect(facts.employees?.source.startsWith(SHOKUBA_SOURCE)).toBe(true);
  });
});

describe("企業研究の値", () => {
  it("並べ替え用に最初の数字を取る", () => {
    expect(leadingNumber("1,232万円")).toBe(1232);
    expect(leadingNumber("男性69.5%／女性69.4%")).toBe(69.5);
    expect(leadingNumber("月３０万円")).toBe(30);
    expect(leadingNumber("家賃補助あり")).toBeNull();
  });

  it("壊れた値は捨てて読む。法人番号は13桁だけ", () => {
    const r = parseResearch({
      corporateNumber: "6010-7010-27558",
      facts: { avgSalary: { value: " 900万円 ", url: "javascript:alert(1)", confidence: "?" }, nope: { value: "x" }, avgAge: { value: "" } },
    });
    expect(r.corporateNumber).toBe("6010701027558");
    expect(r.facts).toEqual({ avgSalary: { value: "900万円", source: "", url: "", asOf: "", confidence: "" } });
    expect(parseResearch({ corporateNumber: "123" }).corporateNumber).toBe("");
  });

  it("企業研究の欄がない前のデータも読める", () => {
    const data = parseData(JSON.stringify({ version: 1, companies: [{ id: "1", name: "A社" }] }));
    expect(data.companies[0].research).toEqual({ corporateNumber: "", linkedName: "", facts: {} });
  });
});

describe("数字の重ね方", () => {
  it("しょくばらぼから取り直すときは、自分や AI が入れた値を上書きしない", () => {
    const now = { overtime: fact("30時間"), avgAge: fact("40歳", `${SHOKUBA_SOURCE}・企業の自己申告`) };
    const incoming = { overtime: fact("10時間", SHOKUBA_SOURCE), avgAge: fact("41歳", SHOKUBA_SOURCE) };
    const out = mergeFacts(now, incoming, "shokuba");
    expect(out.overtime?.value).toBe("30時間");
    expect(out.avgAge?.value).toBe("41歳");
  });

  it("企業研究の追加ファイルは、法人番号か名前で会社を見つけて、選考の状況は変えない", () => {
    const data: AppData = {
      version: 1,
      companies: [
        company({ name: "株式会社メルカリ", stage: "es", research: { corporateNumber: "6010701027558", linkedName: "株式会社メルカリ", facts: {} } }),
        company({ name: "ＳｍａｒｔＨＲ" }),
      ],
    };
    const raw = {
      version: 1,
      kind: "research-patch",
      items: [
        { name: "メルカリ（違う表記）", corporateNumber: "6010701027558", facts: { startingSalary: fact("月30万円") } },
        { name: "SmartHR", facts: { benefits: fact("リモート可") } },
        { name: "知らない会社", facts: { benefits: fact("x") } },
        { name: "空の会社", facts: {} },
      ],
    };
    expect(isResearchPatch(raw)).toBe(true);
    const patch = parseResearchPatch(raw);
    expect(patch.items).toHaveLength(3);
    const result = applyResearchPatch(data, patch, "2026-12-09T00:00:00.000Z");
    expect(result.updated).toEqual(["株式会社メルカリ", "ＳｍａｒｔＨＲ"]);
    expect(result.notFound).toEqual(["知らない会社"]);
    expect(result.data.companies[0].stage).toBe("es");
    expect(result.data.companies[0].research.facts.startingSalary?.value).toBe("月30万円");
    expect(result.data.companies[1].research.facts.benefits?.value).toBe("リモート可");
    expect(data.companies[0].research.facts).toEqual({}); // 元のデータは変えない
  });

  it("形の違うファイルは追加ファイルとして読まない", () => {
    expect(isResearchPatch({ version: 1, companies: [] })).toBe(false);
    expect(() => parseResearchPatch({ kind: "research-patch", version: 2, items: [] })).toThrow();
  });
});

describe("AI の調べ結果の取り込み", () => {
  const files = [
    { file: "b.json", modifiedAt: "2026-12-09T02:00:00.000Z" },
    { file: "a.json", modifiedAt: "2026-12-09T01:00:00.000Z" },
  ];
  it("まだ取り込んでいないファイルだけを、古い順に返す", () => {
    expect(newPatchFiles(files, []).map((f) => f.file)).toEqual(["a.json", "b.json"]);
    expect(newPatchFiles(files, [patchFileKey(files[1])]).map((f) => f.file)).toEqual(["b.json"]);
  });
  it("同じ名前でも書き直されたファイルは、もう一度取り込む", () => {
    const old = patchFileKey({ file: "a.json", modifiedAt: "2026-12-01T00:00:00.000Z" });
    expect(newPatchFiles(files, [old, patchFileKey(files[0])]).map((f) => f.file)).toEqual(["a.json"]);
  });
});
