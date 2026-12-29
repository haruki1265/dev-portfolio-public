import { dataDir, readData, writeData } from "@/lib/fileData";
import { parseData } from "@/lib/storage";

export const dynamic = "force-dynamic";

/** この PC の、このアプリの画面からだけ受け付ける（ほかのサイトから読まれたり書かれたりしないように） */
function isOwnPage(request: Request): boolean {
  const host = request.headers.get("host") ?? "";
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)) return false;
  const origin = request.headers.get("origin");
  return origin === null || origin === `http://${host}`;
}

const refuse = () => Response.json({ error: "この PC の画面からだけ使えます" }, { status: 403 });

export function GET(request: Request) {
  if (!isOwnPage(request)) return refuse();
  return Response.json(readData(dataDir()));
}

export async function PUT(request: Request) {
  if (!isOwnPage(request) || !request.headers.get("content-type")?.startsWith("application/json")) return refuse();
  let body: { data: unknown; rev: unknown };
  let parsed;
  try {
    body = await request.json();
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
