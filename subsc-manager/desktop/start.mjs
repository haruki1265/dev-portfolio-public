// デスクトップのアイコンから開くための起動役。
// サーバーが止まっていれば裏で動かし、使えるようになったら専用の窓で開く。
import { spawn } from "node:child_process";
import { closeSync, existsSync, openSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const PORT = "3103";
const URL_ = `http://localhost:${PORT}`;
const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const LOG = join(tmpdir(), "subsc-manager.log");
const WAIT_MS = 90_000;

/** up：このアプリが動いている、other：別のものが使っている、down：何も動いていない */
async function check() {
  try {
    const res = await fetch(URL_, { signal: AbortSignal.timeout(30_000) });
    return (await res.text()).includes('content="subsc-manager"') ? "up" : "other";
  } catch {
    return "down";
  }
}

function run(command, args, options = {}) {
  spawn(command, args, { detached: true, stdio: "ignore", ...options }).unref();
}

/** 窓がないので、うまくいかないときは理由をメモ帳で見せる */
function fail(reason) {
  const log = existsSync(LOG) ? readFileSync(LOG, "utf8") : "";
  writeFileSync(LOG, `サブスク管理を開けませんでした。\r\n${reason}\r\n\r\n${log}`);
  run("notepad.exe", [LOG]);
  process.exit(1);
}

function openWindow() {
  const edge = [process.env["ProgramFiles(x86)"], process.env.ProgramFiles]
    .filter(Boolean)
    .map((dir) => join(dir, "Microsoft", "Edge", "Application", "msedge.exe"))
    .find((path) => existsSync(path));
  if (edge) run(edge, [`--app=${URL_}`]);
  else run("explorer.exe", [URL_]);
}

let state = await check();
if (state === "down") {
  const next = join(ROOT, "node_modules", "next", "dist", "bin", "next");
  if (!existsSync(next)) fail("部品が入っていません。subsc-manager フォルダで npm install を実行してください。");
  const log = openSync(LOG, "w");
  // localhost だけで受け、同じネットワークのほかの端末からは見えないようにする
  run(process.execPath, [next, "dev", "--port", PORT, "--hostname", "localhost"], {
    cwd: ROOT,
    windowsHide: true,
    stdio: ["ignore", log, log],
  });
  closeSync(log);
  const until = Date.now() + WAIT_MS;
  while (state === "down" && Date.now() < until) {
    await new Promise((r) => setTimeout(r, 500));
    state = await check();
  }
}
if (state === "other") fail(`ほかのアプリが ${PORT} 番を使っています。そのアプリを止めてから、もう一度開いてください。`);
if (state === "down") fail("サーバーが動きませんでした。下の記録を見てください。");
openWindow();
