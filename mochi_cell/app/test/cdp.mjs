// 화면 시험 도구: vite 개발 서버와 화면 없는 Edge를 띄운다
import { spawn } from "node:child_process"; import fs from "node:fs"; import { createServer } from "vite";
const sleep = (m) => new Promise((r) => setTimeout(r, m));
export async function start(S, port = 8796, dbg = 9391) {
  const v = await createServer({ server: { host: "127.0.0.1", port, strictPort: true }, logLevel: "error" }); await v.listen();
  const ed = spawn("C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", ["--headless=new", "--no-first-run", `--remote-debugging-port=${dbg}`, `--user-data-dir=${S}/edge${dbg}`, "--window-size=1500,900", "about:blank"], { stdio: "ignore" });
  let t; for (let i = 0; i < 40 && !t; i++) { await sleep(250); try { t = (await (await fetch(`http://127.0.0.1:${dbg}/json`)).json()).find((x) => x.type === "page"); } catch {} }
  const w = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => w.onopen = r); let n = 0; const P = new Map();
  w.onmessage = (e) => { const m = JSON.parse(e.data); P.get(m.id)?.(m.result ?? m); if (m.method === "Runtime.exceptionThrown") console.log("JS오류", m.params.exceptionDetails.exception?.description?.slice(0, 600)); if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") console.log("콘솔", JSON.stringify(m.params.args.map((a) => a.description ?? a.value)).slice(0, 500)); };
  const s = (method, params = {}) => new Promise((r) => { P.set(++n, r); w.send(JSON.stringify({ id: n, method, params })); });
  await s("Runtime.enable"); await s("Page.enable"); await s("Emulation.setDeviceMetricsOverride", { width: 1500, height: 860, deviceScaleFactor: 1, mobile: false });
  await s("Page.navigate", { url: `http://127.0.0.1:${port}/` });
  const js = async (x) => { const r = await s("Runtime.evaluate", { expression: `(async()=>{${x}})()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result?.value; };
  for (let i = 0; i < 100; i++) { await sleep(300); if (await js("return !!(window.__cell&&document.querySelector('#app canvas'))").catch(() => 0)) break; }
  await sleep(1200);
  const shot = async (f) => fs.writeFileSync(`${S}/${f}`, Buffer.from((await s("Page.captureScreenshot", { format: "png" })).data, "base64"));
  const click = async (x, y, c = 1) => { for (const type of ["mousePressed", "mouseReleased"]) await s("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: c }); };
  const type = async (text) => { for (const ch of text) { const vk = /[a-z0-9]/i.test(ch) ? ch.toUpperCase().charCodeAt(0) : 229; await s("Input.dispatchKeyEvent", { type: "keyDown", key: ch, text: ch, unmodifiedText: ch, windowsVirtualKeyCode: vk }); await s("Input.dispatchKeyEvent", { type: "keyUp", key: ch, windowsVirtualKeyCode: vk }); } };
  const key = async (k, code, vk, modifiers = 0) => { await s("Input.dispatchKeyEvent", { type: "rawKeyDown", key: k, code, windowsVirtualKeyCode: vk, modifiers, ...(k === "Enter" ? { type: "keyDown", text: "\r" } : {}) }); await s("Input.dispatchKeyEvent", { type: "keyUp", key: k, code, windowsVirtualKeyCode: vk, modifiers }); };
  const openFile = async (f, name = f.split("/").pop()) => { await js(`const b=Uint8Array.from(atob("${fs.readFileSync(f).toString("base64")}"),c=>c.charCodeAt(0));__cell.openBytes(b,${JSON.stringify(name)});`); await sleep(1800); };
  const saveTo = async (f) => { const b = await js("const r=await __cell.bytes();let s='';for(let i=0;i<r.bytes.length;i+=30000)s+=String.fromCharCode(...r.bytes.subarray(i,i+30000));return btoa(s)"); fs.writeFileSync(f, Buffer.from(b, "base64")); };
  const stop = async () => { await s("Browser.close"); w.close(); ed.kill(); await v.close(); };
  return { s, js, shot, click, type, key, openFile, saveTo, sleep, stop };
}
