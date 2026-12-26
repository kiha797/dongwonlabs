// 내 PC 글꼴: 이용자 PC 에 설치된 글꼴을 웹 프로그램에서 쓰게 한다. 글꼴은 이 브라우저 안에서만 쓰고 서버로 보내지 않는다.
//  - 어느 브라우저든: 널리 쓰는 글꼴은 허락 없이 저절로 찾아 메뉴에 넣는다(font-names.js 의 이름을 하나씩 그려 보고 알아낸다. localStorage mz_fonts_seen).
//  - PC 크롬 · 엣지: 글꼴 메뉴를 처음 열 때 브라우저가 한 번 묻고(wake), 허락하면 이름 목록을 읽어 이 브라우저에 적어 둔다(localStorage mz_fonts). 글꼴 파일은 필요할 때만 읽는다.
//  - 그 밖의 브라우저: 글꼴 파일(.ttf · .otf)을 직접 더한다(IndexedDB mozzi-fonts). 이름을 직접 적어도 설치된 글꼴이면 보인다.
import { el, pop } from "./ui.js";
import { KNOWN } from "./font-names.js";

export const BASE = ["맑은 고딕", "굴림", "돋움", "바탕", "궁서", "나눔고딕", "나눔명조", "Pretendard", "Arial", "Calibri", "Tahoma", "Verdana", "Georgia", "Times New Roman", "Courier New", "Consolas"];
const KEY = "mz_fonts", FILES = "mz_font_files", SEEN = "mz_fonts_seen", ASKED = "mz_fonts_asked", DOCS = "rhwp-local-fonts";     // DOCS: 모찌Docs 가 켜질 때 읽는 자리
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const saved = () => { const c = read(KEY); return c?.v === 2 && Array.isArray(c.f) ? c : null; };      // v: 적어 두는 모양이 바뀌면 올린다 (옛 목록은 버리고 다시 불러오게)
const chan = "BroadcastChannel" in window ? new BroadcastChannel("mz-fonts") : null, subs = new Set();
const tell = (far = true) => { memo = null; links(); for (const f of subs) f(); document.querySelectorAll(".fpick").forEach((b) => b.again?.()); if (far) chan?.postMessage(1); };
if (chan) chan.onmessage = () => { useFiles(); tell(false); };
export const onChange = (fn) => subs.add(fn);
export const supported = () => typeof window.queryLocalFonts === "function";
export const loaded = () => !!saved()?.f.length;
export const permission = async () => { if (!supported()) return "none"; try { return (await navigator.permissions.query({ name: "local-fonts" })).state; } catch { return "prompt"; } };

let memo = null;
/** 글꼴 목록: { family: 브라우저가 묶은 이름, name: 문서에 적을 이름, label: 화면 이름, faces: [[모양, 고유 이름, 온전한 이름, 0 보통 · 1 굵게 · 2 기울임 · 3 둘 다]], link: 브라우저가 name 을 몰라 이어 준 글꼴, css: 화면에 그릴 때 쓰는 이름, file: 직접 더한 글꼴 번호 } */
export function list() {
  if (memo) return memo;
  const pc = (saved()?.f || []).map(([family, name, label, faces, link]) => ({ family, name, label, faces, link, css: link ? name : family }));
  const add = read(FILES, []).map(([id, family]) => ({ family, name: family, label: family, css: family, faces: [["Regular", ""]], file: id }));
  return (memo = [...add, ...pc.filter((p) => !add.some((a) => a.name === p.name))]);
}
/** 허락 없이 찾아낸 글꼴 이름 (전체 목록을 받은 뒤에는 쓰지 않는다) */
const spots = () => (loaded() ? [] : read(SEEN)?.f || []);                   // 이름, 또는 브라우저가 그 이름을 몰라 이어 줄 때는 [이름, 온전한 이름]
export const seen = () => spots().map((x) => (Array.isArray(x) ? x[0] : x));
/** 메뉴에 쓸 이름들: 기본 글꼴 + 내 PC 글꼴 */
export const names = (base = BASE) => { const have = new Set(base); return [...base, ...[...seen(), ...list().map((f) => f.name)].filter((n) => !have.has(n) && have.add(n))]; };
export const find = (name) => { const l = list(); return l.find((f) => f.name === name) || l.find((f) => f.family === name || f.label === name); };

/* ───────── 글꼴 파일 속 이름 읽기 ───────── */
const TTCF = 0x74746366, NAME = 0x6e616d65;
async function table(b, off) {                       // 글꼴 하나의 이름표 → { 번호: { ko, en } }
  const n = new DataView(await b.slice(off, off + 12).arrayBuffer()).getUint16(4), d = new DataView(await b.slice(off + 12, off + 12 + 16 * n).arrayBuffer()), out = {};
  for (let i = 0; i < n; i++) {
    if (d.getUint32(i * 16) !== NAME) continue;
    const at = d.getUint32(i * 16 + 8), v = new DataView(await b.slice(at, at + d.getUint32(i * 16 + 12)).arrayBuffer()), base = v.getUint16(4), dec = new TextDecoder("utf-16be");
    for (let k = 0, c = v.getUint16(2); k < c; k++) {
      const p = 6 + k * 12, lang = v.getUint16(p + 4), id = v.getUint16(p + 6), len = v.getUint16(p + 8), pos = base + v.getUint16(p + 10);
      if (v.getUint16(p) !== 3 || ![1, 2, 4, 6, 16, 17].includes(id) || pos + len > v.byteLength) continue;
      const s = dec.decode(new Uint8Array(v.buffer, pos, len)).replace(/\0/g, "").trim(), o = (out[id] ||= {});
      if (!s) continue; if (lang === 0x412) o.ko = s; else if (lang === 0x409) o.en = s; else o.x ||= s;
    }
  }
  return out;
}
async function namesOf(b, ps) {                      // 여러 글꼴이 든 파일(.ttc)은 고유 이름이 맞는 것을 고른다
  const h = new DataView(await b.slice(0, 12).arrayBuffer()); if (h.getUint32(0) !== TTCF) return table(b, 0);
  const n = Math.min(h.getUint32(8), 64), o = new DataView(await b.slice(12, 12 + 4 * n).arrayBuffer()); let first;
  for (let i = 0; i < n; i++) { const t = await table(b, o.getUint32(i * 4)); first ||= t; if (t[6] && Object.values(t[6]).includes(ps)) return t; }
  return first || {};
}
// 화면 이름: 한글 이름이 있으면 한글로
function labelOf(family, t) {
  for (const i of [16, 1]) if (t[i]?.ko && t[i].en === family) return t[i].ko;
  const ko = t[16]?.ko || t[1]?.ko, en = t[16]?.ko ? t[16].en : t[1]?.en; if (!ko) return family;
  return en && family.startsWith(en + " ") ? ko + family.slice(en.length) : ko;
}
// 문서에 적을 이름: 윈도우 프로그램이 쓰는 이름(이름표 1번, 예: HY헤드라인M · 맑은 고딕 Semilight). 브라우저는 굵기가 다른 것까지 한 이름으로 묶거나 이 이름을 모르기도 해서, 그런 글꼴은 links() 로 이어 준다
const pen = document.createElement("canvas").getContext("2d"), q = (n) => `"${n.replace(/["\\]/g, "")}"`, wide = (n, d) => { pen.font = `72px ${q(n)}, ${d}`; return pen.measureText("Agw15 가나다라").width; };
const same = (a, b) => ["monospace", "serif"].every((d) => Math.abs(wide(a, d) - wide(b, d)) < 0.01);
const src = (x) => `local(${q(x[2])}), local(${q(x[1])})`, look = (x) => ({ weight: x[3] & 1 ? "700" : "400", style: x[3] & 2 ? "italic" : "normal" });
const linked = new Map();
function links() { for (const x of spots()) if (Array.isArray(x) && !linked.has(x[0])) { const f = new FontFace(x[0], `local(${q(x[1])})`); linked.set(x[0], [f]); document.fonts.add(f); }
  for (const f of list()) if (f.link && !linked.has(f.name)) { const l = f.faces.map((x) => new FontFace(f.name, src(x), look(x))); linked.set(f.name, l); for (const x of l) document.fonts.add(x); } }
function unlink() { for (const l of linked.values()) for (const x of l) document.fonts.delete(x); linked.clear(); }      // 다시 잴 때: 이어 준 이름을 브라우저가 원래 아는 것으로 착각하지 않게

/** 내 PC 글꼴 목록 읽기 (처음에는 단추를 눌렀을 때만 부를 수 있다). 글꼴 종류 수를 돌려준다 */
export async function load() {
  const all = await window.queryLocalFonts(), rows = new Map(), docs = [], out = []; if (!all.length) return 0;
  const jobs = all.map((f, i) => [f, i]), tabs = [];
  await Promise.all(Array.from({ length: 12 }, async () => { for (let j; (j = jobs.shift()); ) try { tabs[j[1]] = await namesOf(await j[0].blob(), j[0].postscriptName); } catch { /* 이름표를 못 읽으면 브라우저가 아는 이름 그대로 */ } }));
  all.forEach((f, i) => { const t = tabs[i] || {}, n = t[1]?.ko || t[1]?.en || f.family, st = (t[2]?.en || f.style).toLowerCase(), g = (/bold/.test(st) ? 1 : 0) + (/italic|oblique/.test(st) ? 2 : 0), r = rows.get(f.family) || rows.set(f.family, new Map()).get(f.family); if (!r.has(n)) r.set(n, []); r.get(n).push({ f, t, g }); });
  unlink(); await 0;
  for (const [family, groups] of rows) {
    const l = [...groups], plain = (x) => x[1].some((y) => /^(regular|normal|roman|book)$/i.test(y.f.style)), main = l.find(plain) || l[0];     // main: 브라우저가 이 이름으로 바로 그려 주는 묶음
    for (const g of l) {
      const faces = g[1].sort((a, b) => a.g - b.g), { t } = faces[0], n = g[0], link = !(g === main && (n === family || same(n, family)));
      out.push([family, n, g === main && !link ? labelOf(family, t) : n, faces.map(({ f, g }) => [f.style, f.postscriptName, f.fullName, g]), ...(link ? [1] : [])]);
      for (const { f, t } of faces) docs.push({ family, fullName: f.fullName, postscriptName: f.postscriptName, style: f.style, displayName: n, aliases: [...new Set([1, 4, 16].flatMap((i) => Object.values(t[i] || {})))], detectionSource: "local-font-access" });
    }
  }
  const seen = new Set(), list = out.filter((o) => !seen.has(o[1]) && seen.add(o[1])), n = new Map(); for (const o of list) n.set(o[2], (n.get(o[2]) || 0) + 1); for (const o of list) if (n.get(o[2]) > 1) o[2] = o[1];      // 화면 이름이 겹치면 문서에 적는 이름으로 가른다
  list.sort((a, b) => a[2].localeCompare(b[2], "ko"));
  localStorage.setItem(KEY, JSON.stringify({ v: 2, t: Date.now(), n: all.length, f: list }));
  try { localStorage.setItem(DOCS, JSON.stringify({ version: 3, detectedAt: new Date().toISOString(), source: "local-font-access", families: [...rows.keys()], fontRecords: docs })); } catch { /* 자리가 모자라면 모찌Docs 는 문서마다 확인한다 */ }
  tell(); return list.length;
}
/** 이미 허락했다면 조용히 읽는다: 목록이 없으면 바로, 있으면 하루에 한 번 새로 설치한 글꼴이 있는지 */
export async function refresh() { const c = saved(); if (!(c && Date.now() - c.t < 864e5) && (await permission()) === "granted") try { await load(); } catch { /* 다음에 다시 */ } }
/** 글꼴 메뉴를 열 때(누른 동작 안에서) 부른다. 처음이면 브라우저가 한 번 묻고, 허락하면 설치된 글꼴이 모두 들어온다. 거절하거나 닫으면 다시 묻지 않는다(단추로는 언제든 가능). asking: 물음이 뜰 때 부르는 함수 */
let waking = null;
export function wake(asking) {
  if (waking) return waking; if (loaded() || !supported()) return Promise.resolve(false);
  return (waking = (async () => {
    try { const p = await permission(); if (p === "denied" || (p !== "granted" && localStorage.getItem(ASKED))) return false; if (p !== "granted") { localStorage.setItem(ASKED, "1"); asking?.(); } return (await load()) > 0; }
    catch { return false; } finally { waking = null; }
  })());
}
/** 널리 쓰는 글꼴이 이 PC 에 있는지: 그 이름으로 그린 글자 너비가 기본 글꼴과 다르면 있는 것으로 본다. 일주일에 한 번, 쉬는 틈에 나눠서 */
async function spot() {
  const c = read(SEEN); if (loaded() || (c?.v === 1 && Date.now() - c.t < 6048e5)) return;
  const bases = ["monospace", "serif", "sans-serif"], bare = bases.map((d) => { pen.font = `72px ${d}`; return pen.measureText("Agw15 가나다라").width; }), here = (n) => bases.some((d, i) => Math.abs(wide(n, d) - bare[i]) > 0.01), out = [];
  const rest = () => new Promise((ok) => ("requestIdleCallback" in window ? requestIdleCallback(ok, { timeout: 400 }) : setTimeout(ok, 16)));
  for (let i = 0; i < KNOWN.length; i++) { if (i % 8 === 0) await rest(); const k = KNOWN[i], n = k.find(here); if (n) out.push(n); else try { const full = k[1] || k[0]; await new FontFace("mz-try", `local(${q(full)})`).load(); out.push([k[0], full]); } catch { /* 설치되지 않음 */ } }
  if (loaded()) return; try { localStorage.setItem(SEEN, JSON.stringify({ v: 1, t: Date.now(), f: out })); } catch { return; } if (JSON.stringify(out) !== JSON.stringify(c?.f || [])) tell();
}
export function forget() { localStorage.removeItem(KEY); localStorage.removeItem(DOCS); tell(); }

/** 한 묶음(family)의 글꼴 파일 내용 (포토 · 벡터). 같은 파일은 한 번만 준다 */
export async function bytes(family) {
  const all = list(), own = all.filter((f) => f.family === family), l = own.length ? own : all.filter((f) => f.name === family), f = l[0]; if (!f) return [];
  if (f.file != null) { const r = await db("readonly", (s) => s.get(f.file)); return r ? [{ style: "Regular", bytes: new Uint8Array(await r.blob.arrayBuffer()) }] : []; }
  if (!supported()) return []; const ps = l.flatMap((f) => f.faces.map((x) => x[1])), got = await window.queryLocalFonts({ postscriptNames: ps }), out = [], seen = new Set();
  for (const x of got.filter((x) => ps.includes(x.postscriptName))) { const b = await x.blob(), key = b.size + ":" + new Uint32Array(await b.slice(0, 256).arrayBuffer(), 0, Math.min(64, b.size >> 2)).join(); if (!seen.has(key)) { seen.add(key); out.push({ style: x.style, bytes: new Uint8Array(await b.arrayBuffer()) }); } }
  return out;
}

/* ───────── 글꼴 파일 더하기 (이 브라우저에만 보관) ───────── */
let opened; const db = (mode, fn) => (opened ||= new Promise((ok, no) => { const r = indexedDB.open("mozzi-fonts", 1); r.onupgradeneeded = () => r.result.createObjectStore("files", { autoIncrement: true }); r.onsuccess = () => ok(r.result); r.onerror = () => { opened = null; no(r.error); }; })).then((d) => new Promise((ok, no) => { const t = d.transaction("files", mode), q = fn(t.objectStore("files")); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }));
const on = new Map();                                // 화면에 올린 글꼴
async function useFiles() {
  const l = read(FILES, []); for (const [id, f] of on) if (!l.some((x) => x[0] === id)) { document.fonts.delete(f); on.delete(id); }
  for (const [id, family, weight, italic] of l) if (!on.has(id)) try { const r = await db("readonly", (s) => s.get(id)); if (!r || on.has(id)) continue; const f = new FontFace(family, `url(${URL.createObjectURL(r.blob)})`, { weight: String(weight || 400), style: italic ? "italic" : "normal" }); on.set(id, f); document.fonts.add(f); } catch { /* 보관함을 쓸 수 없는 창 */ }
}
links(); if (read(FILES, []).length) useFiles(); spot();
export async function addFiles(files) {
  const l = read(FILES, []), bad = []; let n = 0;
  for (const f of files) try {
    const b = await f.arrayBuffer(), sig = new DataView(b).getUint32(0); if (![0x00010000, 0x4f54544f, 0x74727565].includes(sig) || f.size > 60e6) throw 0;
    await new FontFace("mz-check", b.slice(0)).load(); const t = await table(new Blob([b]), 0), pick = (i) => t[i]?.ko || t[i]?.en || t[i]?.x, family = (pick(1) || f.name.replace(/\.\w+$/, "")).slice(0, 80), style = t[2]?.en || "";
    if (l.some((x) => x[1] === family && !!x[2] === /bold/i.test(style))) { n++; continue; }
    const id = await db("readwrite", (s) => s.add({ blob: new Blob([b]), name: f.name })); l.push([id, family, /bold/i.test(style) ? 700 : 0, /italic|oblique/i.test(style) ? 1 : 0]); localStorage.setItem(FILES, JSON.stringify(l)); n++;
  } catch { bad.push(f.name); }
  await useFiles(); tell(); return { n, bad };
}
export async function removeFile(id) { await db("readwrite", (s) => s.delete(id)).catch(() => {}); localStorage.setItem(FILES, JSON.stringify(read(FILES, []).filter((x) => x[0] !== id))); await useFiles(); tell(); }
export const files = () => read(FILES, []);
/** 직접 더한 글꼴 · 이름을 이어 준 글꼴은 인쇄 화면과 그림 저장에 저절로 따라가지 않으므로 함께 적어 준다. text: 문서 내용(이 안에 이름이 나오는 글꼴만) */
export async function css(text) {
  const used = files().map((f) => f[1]).filter((n) => text.includes(n));
  let out = spots().filter((x) => Array.isArray(x) && text.includes(x[0])).map((x) => `@font-face{font-family:${q(x[0])};src:local(${q(x[1])})}`).join("") + list().filter((f) => f.link && text.includes(f.name)).flatMap((f) => f.faces.map((x) => `@font-face{font-family:${q(f.name)};src:${src(x)};font-weight:${look(x).weight};font-style:${look(x).style}}`)).join("").replace(/[<&]/g, ""); for (const [id, family, w, i] of read(FILES, [])) { if (!used.includes(family)) continue; const r = await db("readonly", (s) => s.get(id)).catch(() => null); if (!r) continue; const u = await new Promise((ok) => { const x = new FileReader(); x.onload = () => ok(x.result); x.readAsDataURL(new Blob([r.blob], { type: "font/ttf" })); }); out += `@font-face{font-family:"${family.replace(/["\\]/g, "")}";src:url(${u});font-weight:${w || 400};font-style:${i ? "italic" : "normal"}}`; }
  return out;
}

/* ───────── 화면 부품 ───────── */
const chooseFiles = () => new Promise((ok) => { const i = el("input", { type: "file", accept: ".ttf,.otf", multiple: true, hidden: true, onchange: () => { ok([...i.files]); i.remove(); } }); i.addEventListener("cancel", () => { ok([]); i.remove(); }); document.body.append(i); i.click(); });
const why = (e) => (e?.name === "NotAllowedError" || e?.name === "SecurityError" ? "글꼴을 읽어도 된다는 허락이 필요해요. 주소창 왼쪽 단추를 누르고 「글꼴」을 허용으로 바꾼 뒤 다시 눌러 주세요." : "글꼴을 불러오지 못했어요. 잠시 뒤 다시 해 주세요.");
/** 「내 PC 글꼴 불러오기」 + 「글꼴 파일 더하기」. say(글, 문제인가) 로 결과를 알린다 */
export function controls(say, small) {
  const c = "fbtn" + (small ? " sm" : ""), pc = el("button", { type: "button", class: c + (loaded() ? "" : " main"), onclick: async () => {
    pc.disabled = true; const t = pc.textContent; pc.textContent = "불러오는 중… (몇 초 걸려요)";
    try { const n = await load(); say(n ? `내 PC 글꼴 ${n}종을 불러왔어요.` : "글꼴을 읽어도 된다는 허락이 필요해요.", !n); } catch (e) { say(why(e), true); }
    pc.disabled = false; pc.textContent = loaded() ? "다시 불러오기" : t; pc.classList.toggle("main", !loaded());
  } }, loaded() ? "다시 불러오기" : "내 PC 글꼴 불러오기");
  const add = el("button", { type: "button", class: c, onclick: async () => { const f = await chooseFiles(); if (!f.length) return; const r = await addFiles(f); say(r.bad.length ? `읽지 못한 파일이 있어요: ${r.bad.join(", ")}\n.ttf 나 .otf 글꼴 파일을 골라 주세요.` : `글꼴 ${r.n}개를 더했어요.`, !!r.bad.length); } }, "글꼴 파일 더하기");
  pc.again = () => { if (!pc.disabled && loaded()) { pc.textContent = "다시 불러오기"; pc.classList.remove("main"); } };
  return supported() ? [pc, add] : [add];
}

/** 글꼴 고르기 단추. on(이름), 돌려주는 단추의 .set(이름) 으로 지금 글꼴을 바꿔 보여 준다 */
export function picker({ value = "맑은 고딕", base = BASE, on, cls = "", keep = true, block = false }) {
  let now = value, box = null;
  const name = el("span"), b = el("button", { type: "button", class: "fpick " + cls + (block ? " block" : ""), "aria-label": "글꼴", "aria-haspopup": "listbox", "aria-expanded": "false", onclick: () => (box ? shut() : open()) }, name);
  if (keep) b.addEventListener("pointerdown", (e) => e.preventDefault());        // 글을 고치던 자리를 잃지 않게
  b.set = (v) => { now = v || ""; name.textContent = find(now)?.label || now || "글꼴"; name.style.fontFamily = q(find(now)?.css || now) + ",Pretendard,sans-serif"; };
  const out = (e) => { if (!box?.contains(e.target) && !b.contains(e.target)) shut(); }, shut = () => { box?.remove(); box = null; b.setAttribute("aria-expanded", "false"); removeEventListener("pointerdown", out, true); subs.delete(draw); };
  const pick = (v) => { shut(); b.set(v); on(v); };
  let ask, rows, msg, act = -1;
  function draw() {
    if (!box) return; const s = ask.value.trim().toLowerCase(), hit = (x) => !s || x.some((t) => t.toLowerCase().includes(s)), L = list(), mine = new Set(L.map((f) => f.name)), kids = [];
    const row = (n, label, family) => el("button", { type: "button", role: "option", "aria-selected": String(n === now), "data-f": family, onclick: () => pick(n) }, label), group = (t, l) => { if (l.length) kids.push(el("small", {}, t), ...l); };
    group("기본 글꼴", base.filter((n) => hit([n])).map((n) => row(n, n, n)));
    group("더한 글꼴", L.filter((f) => f.file != null && hit([f.label])).map((f) => row(f.name, f.label, f.css)));
    const spotted = seen().filter((n) => !base.includes(n) && !mine.has(n)); group(`내 PC 글꼴 ${spotted.length || L.filter((f) => f.file == null).length || ""}`, [...spotted.filter((n) => hit([n])).map((n) => row(n, n, n)), ...L.filter((f) => f.file == null && !base.includes(f.name) && hit([f.label, f.name, f.family])).map((f) => row(f.name, f.label, f.css))]);
    if (now && !base.includes(now) && !mine.has(now) && !spotted.includes(now) && hit([now])) kids.unshift(el("small", {}, "문서에 쓰인 글꼴"), row(now, now, now));
    if (s && !kids.some((k) => k.textContent.toLowerCase() === s)) kids.push(el("small", {}, "이름으로 쓰기"), row(ask.value.trim(), `「${ask.value.trim()}」 글꼴 쓰기`, ask.value.trim()));
    rows.replaceChildren(...kids); act = -1; const io = (rows.io?.disconnect(), (rows.io = new IntersectionObserver((l) => { for (const e of l) if (e.isIntersecting) { io.unobserve(e.target); e.target.style.fontFamily = q(e.target.dataset.f) + ",Pretendard,sans-serif"; } }, { root: rows, rootMargin: "120px" })));   // 보이는 줄만 그 글꼴로 그린다
    for (const r of rows.querySelectorAll("button")) io.observe(r); rows.querySelector("[aria-selected=true]")?.scrollIntoView({ block: "center" });
    msg.replaceChildren(...(loaded() && !s ? [] : supported() && !loaded() ? [el("p", {}, seen().length ? "널리 쓰는 글꼴은 저절로 찾아 두었어요. 빠진 글꼴이 있으면 맨 아래 단추를 눌러 주세요." : "내 PC 에 설치된 글꼴을 모두 쓸 수 있어요. 글꼴은 이 브라우저 안에서만 써요.")] : []));
  }
  function open() {
    ask = el("input", { type: "search", placeholder: "글꼴 이름 찾기", "aria-label": "글꼴 이름 찾기", oninput: draw, onkeydown: (e) => {
      const l = [...rows.querySelectorAll("button")]; if (e.key === "Escape") { e.stopPropagation(); shut(); b.focus(); } else if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); l[act]?.classList.remove("act"); act = Math.max(0, Math.min(l.length - 1, act + (e.key === "ArrowDown" ? 1 : -1))); l[act]?.classList.add("act"); l[act]?.scrollIntoView({ block: "nearest" }); } else if (e.key === "Enter") { e.preventDefault(); (l[act] || l[0])?.click(); }
    } });
    const tip = el("p", { hidden: true }); msg = el("div"); rows = el("div", { class: "frows", role: "listbox", "aria-label": "글꼴" });
    box = el("div", { class: "fbox" }, ask, msg, rows, el("div", { class: "fend" }, controls((t, bad) => { tip.textContent = t; tip.hidden = false; tip.className = bad ? "bad" : ""; draw(); }, true)), tip);
    if (keep) box.addEventListener("pointerdown", (e) => { if (e.target !== ask) e.preventDefault(); });
    document.body.append(box); const r = b.getBoundingClientRect(), w = Math.min(300, innerWidth - 16); box.style.cssText = `width:${w}px;left:${Math.max(8, Math.min(r.left, innerWidth - w - 8))}px;` + (r.bottom + 420 < innerHeight || r.top < 260 ? `top:${r.bottom + 4}px;max-height:${Math.max(240, Math.min(460, innerHeight - r.bottom - 12))}px` : `bottom:${innerHeight - r.top + 4}px;max-height:${Math.min(460, r.top - 12)}px`);
    b.setAttribute("aria-expanded", "true"); subs.add(draw); addEventListener("pointerdown", out, true); draw(); const line = (t) => { tip.textContent = t; tip.hidden = !t; tip.className = ""; };
    wake(() => line("브라우저가 묻는 창에서 「허용」을 누르면 설치된 글꼴이 모두 나와요.")).then((ok) => { if (box) { line(ok ? `설치된 글꼴 ${list().filter((f) => f.file == null).length}종을 모두 넣었어요.` : ""); box.querySelector(".fbtn")?.again?.(); draw(); } });
    if (matchMedia("(pointer:fine)").matches) ask.focus({ preventScroll: true });
  }
  b.again = () => b.set(now); b.set(now); return b;
}

/* ───────── MozziPhoto · MozziVector 연결 (web/craft/mozzi_fonts.rs 와 짝) ─────────
   프로그램이 켜지면 window.mozziSetFonts 를 만들어 둔다 → 목록을 넘기고, 고른 글꼴만 window.mozziFontBytes 로 읽어 간다. */
export function bridge() {
  window.mozziFontBytes = (family) => bytes(family).catch(() => []);
  // 두 프로그램은 굵기를 따로 고르므로, 이름을 나눈 글꼴도 한 가족으로 묶어 넘긴다
  const head = (l) => { let s = l[0]; for (const x of l) while (!x.startsWith(s)) s = s.slice(0, -1); return s.trim(); };
  const groups = () => { const m = new Map(); for (const f of list()) { const g = m.get(f.family) || m.set(f.family, []).get(f.family); g.push(f); }
    const kin = [...m].flatMap(([k, l]) => { const st = l.flatMap((f) => f.faces.map((x) => x[0])); return l.length > 1 && new Set(st).size < st.length ? l.map((f) => [f.link ? f.name : k, [f]]) : [[k, l]]; });      // 모양 이름까지 같으면(HY엽서L · M) 구별할 수 없으니 나눠서
    return kin.map(([family, l]) => { const own = l.find((f) => !f.link) || (l.length === 1 && l[0]), h = head(l.map((f) => f.label)); return { family, label: own ? own.label : h.length > 1 ? h : family, styles: l.flatMap((f) => f.faces.map((x) => [x[0], x[1], f.name])) }; }); };
  const send = () => window.mozziSetFonts?.(groups());
  onChange(send); let n = 0; const t = setInterval(() => { if (window.mozziSetFonts || ++n > 3000) { clearInterval(t); send(); } }, 200);
}

/** 「내 PC 글꼴 쓰기」 창 */
export function panel(docsOpen = () => false) {
  const say = el("p", { class: "say", role: "status", hidden: true }), body = el("div"), row = el("div", { class: "row", style: "margin:14px 0 0" });
  const draw = () => {
    const pc = list().filter((f) => f.file == null), mine = files();
    body.replaceChildren(
      el("p", {}, supported() ? (pc.length ? `내 PC 글꼴 ${pc.length}종을 쓰고 있어요. 새 글꼴을 설치했다면 다시 불러오세요.` : (seen().length ? `널리 쓰는 글꼴 ${seen().length}종은 저절로 찾아 두었어요. ` : "") + "한 번만 허락하면 이 PC 에 설치된 글꼴이 하나도 빠짐없이 모든 프로그램에 나타나요.") : "이 브라우저는 설치된 글꼴의 목록을 읽을 수 없어요. PC 의 크롬이나 엣지에서 열거나, 쓰고 싶은 글꼴 파일(.ttf · .otf)을 더해 주세요."),
      ...(mine.length ? [el("ul", { class: "ffiles" }, mine.map(([id, n, w]) => el("li", {}, el("span", { style: `font-family:${q(n)};font-weight:${w || 400}` }, n + (w ? " (굵게)" : "")), el("button", { type: "button", class: "ic", "aria-label": n + " 빼기", onclick: async () => { await removeFile(id); draw(); } }, "✕"))))] : []));
    row.replaceChildren(...controls((t, bad) => { say.textContent = t + (!bad && docsOpen() ? "\n열려 있는 모찌Docs 에는 다시 열 때 나타나요." : ""); say.className = "say" + (bad ? " bad" : ""); say.hidden = false; draw(); }), ...(pc.length ? [el("button", { type: "button", class: "fbtn", onclick: () => { forget(); say.textContent = "글꼴 목록을 지웠어요."; say.className = "say"; say.hidden = false; draw(); } }, "목록 지우기")] : []));
  };
  draw();
  pop("내 PC 글꼴 쓰기", body, row, say, el("p", { class: "sm" }, "글꼴은 이 브라우저 안에서만 쓰고 어디로도 보내지 않아요. 글꼴마다 쓸 수 있는 범위(개인 · 상업 · 인쇄)가 다르니, 판매하거나 배포할 작업물은 그 글꼴의 사용 조건을 확인해 주세요."));
}
