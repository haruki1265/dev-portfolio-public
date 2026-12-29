import { isOwnPage, readPhone } from "@/lib/access";
import { localToday } from "@/lib/dates";
import { dataDir, readData, writeData } from "@/lib/fileData";
import { postDue } from "@/lib/spending";
import { parseData } from "@/lib/storage";

export const dynamic = "force-dynamic";

const allowed = (request: Request) => isOwnPage(request.headers, readPhone(dataDir()));
const refuse = () => Response.json({ error: "この PC か、登録したスマホの画面からだけ使えます" }, { status: 403 });

export function GET(request: Request) {
  if (!allowed(request)) return refuse();
  const loaded = readData(dataDir());
  // 前に開いてから支払日が来たものを、支出に入れてから返す
  const data = postDue(loaded.data, localToday());
  if (data === loaded.data) return Response.json(loaded);
  const result = writeData(dataDir(), data, loaded.rev);
  return Response.json(result.ok ? { data, rev: result.rev, exists: true } : result.current);
}

export async function PUT(request: Request) {
  if (!allowed(request) || !request.headers.get("content-type")?.startsWith("application/json")) return refuse();
  let body: { data: unknown; rev: unknown };
  let parsed;
  try {
    body = await request.json();
    // 支出を知らない前の版の画面が開いたままだと、保存で支出が消えてしまうので断る
    if (!Array.isArray((body.data as { spendings?: unknown }).spendings)) throw new Error("前の版の画面です");
    parsed = parseData(JSON.stringify(body.data));
  } catch {
    return Response.json({ error: "データの形が違います" }, { status: 400 });
  }
  if (parsed.dropped > 0 || typeof body.rev !== "string") {
    return Response.json({ error: "データの形が違います" }, { status: 400 });
  }
  const result = writeData(dataDir(), parsed.data, body.rev);
  return result.ok ? Response.json({ rev: result.rev }) : Response.json(result.current, { status: 409 });
}
