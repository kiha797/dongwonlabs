// 첨부파일 보기 화면 시험: 동원 WORKS 처럼 격리된 창(sandbox)에 넣고 파일을 건네 본다
// 사용: node web/test/viewer.mjs <결과 폴더> <시험 번호> <cell|hwp> <파일...>
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { spawn } from "node:child_process";
const [S, N, KIND, ...files] = process.argv.slice(2), P0 = 8810 + 10 * Number(N), PUB = path.resolve(import.meta.dirname, "../public"), sleep = (m) => new Promise((r) => setTimeout(r, m));
const T = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html; charset=utf-8", ".svg": "image/svg+xml", ".wasm": "application/wasm", ".woff2": "font/woff2" };
const rules = Object.fromEntries(fs.readFileSync(PUB + "/_headers", "utf8").split("\n").filter((l) => /^  \S/.test(l)).map((l) => { const i = l.indexOf(":"); return [l.slice(2, i), l.slice(i + 1).trim().replace("https://works.ipharmkorea.com", `http://127.0.0.1:${P0}`)]; }));
http.createServer((q, r) => { let p = decodeURIComponent(q.url.split("?")[0]); if (p.endsWith("/")) p += "index.html"; const f = path.join(PUB, p); if (!f.startsWith(PUB) || !fs.existsSync(f)) { console.log("404", p); r.statusCode = 404; return r.end(); } for (const [k, v] of Object.entries(rules)) r.setHeader(k, v); r.setHeader("content-type", T[path.extname(f)] ?? "application/octet-stream"); r.end(fs.readFileSync(f)); }).listen(P0 + 1, "127.0.0.1");
http.createServer((q, r) => { const m = /^\/f(\d+)$/.exec(q.url); if (m) return r.end(fs.readFileSync(files[m[1]])); r.setHeader("content-type", "text/html; charset=utf-8"); r.end("<!doctype html><style>body{margin:0}iframe{border:0;width:100vw;height:100vh}</style>"); }).listen(P0, "127.0.0.1");
const ed = spawn("C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", ["--headless=new", "--no-first-run", "--site-per-process", `--remote-debugging-port=${P0 + 2}`, `--user-data-dir=${S}/edgev${N}`, "about:blank"], { stdio: "ignore" });
let t; for (let i = 0; i < 40 && !t; i++) { await sleep(250); try { t = (await (await fetch(`http://127.0.0.1:${P0 + 2}/json`)).json()).find((x) => x.type === "page"); } catch {} }
const w = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => w.onopen = r); let n = 0; const P = new Map();
const s = (method, params = {}, sessionId) => new Promise((r) => { P.set(++n, r); w.send(JSON.stringify({ id: n, method, params, sessionId })); });
w.onmessage = (e) => { const m = JSON.parse(e.data); P.get(m.id)?.(m.result ?? m); const q = m.params;
  if (m.method === "Target.attachedToTarget") { for (const x of ["Runtime.enable", "Log.enable", "Network.enable", "Runtime.runIfWaitingForDebugger"]) s(x, {}, q.sessionId); }
  if (m.method === "Runtime.exceptionThrown") console.log("JS오류", q.exceptionDetails.exception?.description?.slice(0, 500) ?? q.exceptionDetails.text);
  if (m.method === "Runtime.consoleAPICalled" && q.type === "error") console.log("콘솔", JSON.stringify(q.args.map((a) => a.description ?? a.value)).slice(0, 400));
  if (m.method === "Log.entryAdded" && q.entry.level === "error") console.log("기록", q.entry.text.slice(0, 300));
  if (m.method === "Network.requestWillBeSent" && !/^(http:\/\/127\.0\.0\.1|data:|blob:)/.test(q.request.url)) console.log("바깥 요청", q.request.url); };
await s("Page.enable"); await s("Target.setAutoAttach", { autoAttach: true, waitForDebuggerOnStart: true, flatten: true });
await s("Emulation.setDeviceMetricsOverride", { width: 1200, height: 860, deviceScaleFactor: 1, mobile: false });
for (let i = 0; i < files.length; i++) {
  await s("Page.navigate", { url: `http://127.0.0.1:${P0}/` }); await sleep(300); const t0 = Date.now();
  const r = await s("Runtime.evaluate", { awaitPromise: true, returnByValue: true, expression: `new Promise((ok) => { const f = document.createElement("iframe"); f.sandbox = "allow-scripts"; f.src = "http://127.0.0.1:${P0 + 1}/viewer/${KIND}/${KIND === "cell" ? "?view=1" : ""}"; setTimeout(() => ok("시간 초과"), 15000);
    addEventListener("message", async (e) => { if (e.source !== f.contentWindow) return; if (e.data.type === "mochi-view:ready") { const data = await (await fetch("/f${i}")).arrayBuffer(); f.contentWindow.postMessage({ type: "mochi-view:open", name: ${JSON.stringify(path.basename(files[i]))}, data }, "*", [data]); } else ok(JSON.stringify(e.data)); }); document.body.append(f); })` });
  console.log(path.basename(files[i]), r.result?.value ?? JSON.stringify(r).slice(0, 300), Date.now() - t0 + "ms"); await sleep(1500);
  fs.writeFileSync(`${S}/v_${KIND}_${N}_${i}.png`, Buffer.from((await s("Page.captureScreenshot", { format: "png" })).data, "base64"));
}
await s("Browser.close"); process.exit(0);
