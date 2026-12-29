import { parseHit, readStats, record } from "@/lib/counter";

// POST /api/count  { event: "view" | "fortune" | "omikuji" | "tarot" | "share", method?: "native" | "x" | "line" | "copy" | "image" }
// 数を1つ増やすだけ。中身は決まった値しか受け付けない。
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false }, { status: 400 });
  }
  const hit = parseHit(body);
  if (!hit) return Response.json({ ok: false }, { status: 400 });
  try {
    await record(hit);
  } catch {
    // 数え損ねても、占いは使えるようにしておく
    return Response.json({ ok: false }, { status: 503 });
  }
  return Response.json({ ok: true });
}

// GET /api/count?key=...  合計と直近14日の数。STATS_KEY を設定したら、その鍵がないと見られない。
export async function GET(request: Request) {
  const need = process.env.STATS_KEY;
  const key = new URL(request.url).searchParams.get("key");
  if (need && key !== need) return Response.json({ ok: false }, { status: 401 });
  return Response.json(await readStats(), { headers: { "Cache-Control": "no-store" } });
}
