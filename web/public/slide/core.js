// 편집 화면의 상태: 지금 문서 · 고른 것 · 되돌리기 · 화면 그리기 · 확대
import { el, Oops, toast, fail, autosave } from "/app/js/office.js";
import * as M from "./model.js";
import { renderItem, renderSlide } from "./render.js";
import { HANDLES } from "./shapes.js";
import { ico } from "./icons.js";
export { el, Oops, toast, fail, M, ico };

export const $ = (i) => document.getElementById(i), r1 = (n) => Math.round(n * 10) / 10, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), copyOf = (v) => structuredClone(v);
export const stage = $("stage"), ov = $("ov"), wrap = $("wrap"), view = $("view");
export const E = { doc: M.newDoc(), assets: {}, name: "새 발표", cur: 0, sel: new Set(), marks: new Set(), edit: null, cells: null, inG: null, zoom: 0, scale: 1, tool: null, mode: "normal", view: "normal", focusList: false, pane: null, an: new Set(), crop: null, brush: null, tab: "home", show: { ruler: 0, grid: 0, guides: 0, notes: 1, cms: 1, tone: "" } };
export const pages = () => (E.mode === "master" ? [E.doc.master, ...E.doc.layouts] : E.doc.slides), S = () => pages()[E.cur] || pages()[0];
export const find = (id) => S().items.find((i) => i.id === id), picked = () => S().items.filter((i) => E.sel.has(i.id)), cellOf = (it, rc) => it.cells[rc[0]][rc[1]];
export const chosen = () => { const l = pages().filter((s) => E.marks.has(s.id)); return l.length ? l : [S()]; };                       // 왼쪽에서 고른 슬라이드들
export const phone = () => innerWidth <= 760, inField = (a = document.activeElement) => /^(INPUT|TEXTAREA|SELECT)$/.test(a?.tagName);
export const safe = (f) => async (...a) => { try { return await f(...a); } catch (e) { fail(e); } };
const subs = {}; export const on = (k, f) => (subs[k] ||= []).push(f), emit = (k, ...a) => { for (const f of subs[k] || []) try { f(...a); } catch (e) { console.error(k, e); } };

/* ───────── 되돌리기 ───────── */
let last = null, hist = [], redo = [], lastKey = "", lastAt = 0;
const REST = ["w", "h", "theme", "hf", "secs", "shows", "first", "guides", "show", "gridStep"];
const snap = () => { const m = new Map(), l = [E.doc.master, ...E.doc.layouts, ...E.doc.slides]; for (const s of l) { const j = JSON.stringify(s), p = last?.m.get(s.id); m.set(s.id, p === j ? p : j); } return { m, n: E.doc.layouts.length, rest: JSON.stringify(REST.map((k) => E.doc[k] ?? null)), cur: E.cur, mode: E.mode, sel: [...E.sel] }; };
const same = (a, b) => a.rest === b.rest && a.n === b.n && a.m.size === b.m.size && [...a.m].every(([k, v], i) => b.m.get(k) === v && [...b.m.keys()][i] === k);
export function commit(key = "") {
  if (E.mode === "master" && last) { const a = [...last.m.values()], J = JSON.stringify([E.doc.master, ...E.doc.layouts]); if (J !== "[" + a.slice(0, last.n + 1).join(",") + "]") { const l = a.slice(0, last.n + 1).map((x) => JSON.parse(x)); M.propagate(E.doc, { master: l[0], layouts: l.slice(1) }); } }
  const n = snap(); if (last && same(n, last)) return false; const join = key && key === lastKey && Date.now() - lastAt < 900; lastKey = key; lastAt = Date.now();
  if (last && !join) { hist.push(last); if (hist.length > 200) hist.shift(); } redo.length = 0; last = n; draft.touch(); emit("change"); return true;
}
function restore(s) { E.edit = null; const v = [...s.m.values()].map((j) => JSON.parse(j)); E.doc.master = v[0]; E.doc.layouts = v.slice(1, s.n + 1); E.doc.slides = v.slice(s.n + 1); JSON.parse(s.rest).forEach((x, i) => { if (x === null) delete E.doc[REST[i]]; else E.doc[REST[i]] = x; }); if (s.mode !== E.mode) setMode(s.mode); E.cur = clamp(s.cur, 0, pages().length - 1); last = s; const ids = new Set(S().items.map((i) => i.id)); E.sel = new Set(s.sel.filter((i) => ids.has(i))); E.cells = E.crop = null; E.an.clear(); E.marks.clear(); fit(); all(); draft.touch(); }
export const undo = () => { if (E.edit) emit("finish"); if (hist.length) { const c = last; redo.push(c); const p = hist.pop(); restore(p); } }, redoIt = () => { if (E.edit) emit("finish"); if (redo.length) { hist.push(last); restore(redo.pop()); } };
export const canUndo = () => hist.length > 0, canRedo = () => redo.length > 0, jsonOf = (id) => last?.m.get(id);
export const resetHist = () => { hist = []; redo = []; last = null; last = snap(); };
export const draft = autosave("slide", () => { emit("sync"); return { name: E.name, doc: E.doc, assets: usedAssets() }; }, (t) => emit("status", t));
export const usedAssets = (o = [E.doc.master, E.doc.layouts, E.doc.slides]) => { const u = {}; JSON.stringify(o, (k, v) => { if (typeof v === "string" && v.length < 40 && v in E.assets) u[v] = E.assets[v]; return v; }); return u; };
export function setMode(m) { E.mode = m; E.sel.clear(); E.marks.clear(); E.cells = E.crop = E.inG = null; E.an.clear(); document.body.classList.toggle("master", m === "master"); emit("mode"); }

/* ───────── 그리기 ───────── */
export function draw() {
  const s = renderSlide(S(), E.doc, E.assets, { edit: true }); stage.replaceChildren(s); stage.style.setProperty("--k", E.scale); size();
  if (E.edit) { const t = tc(); if (t) { t.contentEditable = "true"; t.spellcheck = false; } } overlay();
}
export const size = () => { wrap.style.cssText = `width:${E.doc.w * E.scale}px;height:${E.doc.h * E.scale}px`; stage.style.transform = `scale(${E.scale})`; };
export const redraw = (it) => stage.querySelector(`[data-id="${it.id}"]`)?.replaceWith((() => { const s = S(), L = M.isPage(E.doc, s) ? s : M.layOf(E.doc, s), n = renderItem(it, E.doc, E.assets, { edit: true, num: M.isPage(E.doc, s) ? 0 : E.cur + (E.doc.first ?? 1), kind: (x) => L?.items.find((i) => i.ph === x.ph)?.px?.t }); if (M.isPage(E.doc, s) && it.ph) n.classList.add("phd"); return n; })());
export const nodeOf = (id) => stage.querySelector(`[data-id="${id}"]`), tc = () => { const e = E.edit && nodeOf(E.edit.id); return e && (E.edit.rc ? e.querySelector(`[data-rc="${E.edit.rc.join(",")}"] .tc`) : e.querySelector(".tc")); };
export function ui() { emit("ui"); }                                     // 고른 것이 바뀜 → 리본 · 서식 창
export function all() { draw(); emit("slides"); ui(); }
export function pickOne(l) { E.sel = new Set(l.map((i) => (typeof i === "string" ? i : i.id))); E.cells = null; E.crop = null; }

/* ───────── 고른 표시 ───────── */
export const rotP = (x, y, cx, cy, a) => { const t = (a * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t); return [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]; };
export const realH = (it) => (it.type === "table" ? nodeOf(it.id)?.querySelector(".tb-grid")?.offsetHeight || it.h : it.h);
export const boxOf = (i) => { const h = realH(i), a = (((i.rot || 0) % 180) + 180) % 180, t = (a * Math.PI) / 180, w = Math.abs(i.w * Math.cos(t)) + Math.abs(h * Math.sin(t)), H = Math.abs(i.w * Math.sin(t)) + Math.abs(h * Math.cos(t)); return { x: i.x + i.w / 2 - w / 2, y: i.y + h / 2 - H / 2, w, h: H }; };
export const bounds = (p) => { const b = p.map(boxOf), x = Math.min(...b.map((i) => i.x)), y = Math.min(...b.map((i) => i.y)); return { x, y, w: Math.max(...b.map((i) => i.x + i.w)) - x, h: Math.max(...b.map((i) => i.y + i.h)) - y }; };
export const groupOf = (it) => (it.g && it.g !== E.inG ? S().items.filter((x) => x.g === it.g) : [it]);
// 고른 것을 낱개 · 묶음 단위로
export function units(p = picked()) { const o = [], seen = new Set(); for (const i of p) { if (i.g && i.g !== E.inG) { if (seen.has(i.g)) continue; seen.add(i.g); const l = S().items.filter((x) => x.g === i.g); o.push({ k: "g:" + i.g, l, ...bounds(l), rot: 0 }); } else o.push({ k: i.id, l: [i], x: i.x, y: i.y, w: i.w, h: realH(i), rot: i.rot || 0, it: i }); } return o; }
export const ends = (it) => { const l = it.x, r = it.x + it.w, t = it.y, b = it.y + it.h; return [["a", it.fh ? r : l, it.fv ? b : t], ["b", it.fh ? l : r, it.fv ? t : b]].map(([k, x, y]) => [k, ...rotP(x, y, it.x + it.w / 2, it.y + it.h / 2, it.rot || 0)]); };
const HS = [["nw", 0, 0], ["n", 0.5, 0], ["ne", 1, 0], ["e", 1, 0.5], ["se", 1, 1], ["s", 0.5, 1], ["sw", 0, 1], ["w", 0, 0.5]], DEG = { n: 0, ne: 1, e: 2, se: 3, s: 4, sw: 5, w: 6, nw: 7 }, CUR = ["ns", "nesw", "ew", "nwse"];
const handle = (k, x, y, cur, u, cls = "") => { const h = el("div", { class: "h " + (cls || k), "data-h": k, "data-u": u }); h.style.cssText = `left:${x * E.scale}px;top:${y * E.scale}px;cursor:${cur || "grab"}`; return h; };
const frame = (c, b) => { const e = el("div", { class: c }), k = E.scale; e.style.cssText = `left:${b.x * k}px;top:${b.y * k}px;width:${b.w * k}px;height:${b.h * k}px;transform:rotate(${b.rot || 0}deg)`; return e; };
// 노란 점(도형 모양 조절)의 화면 자리
export const adjAt = (it) => (it.path ? [] : HANDLES[it.shape] || []).map(([at], i) => { let [x, y] = at(it.w, it.h, it.adj || []); if (it.fh) x = it.w - x; if (it.fv) y = it.h - y; return [i, ...rotP(it.x + x, it.y + y, it.x + it.w / 2, it.y + it.h / 2, it.rot || 0)]; });
export function overlay(extra = []) {
  const o = [], k = E.scale, U = units();
  if (E.show.grid) { const g = el("div", { class: "grid" }), st = (E.doc.gridStep || 37.8) * k; g.style.backgroundSize = `${st}px ${st}px`; g.style.backgroundPosition = `${-st / 2}px ${-st / 2}px`; o.push(g); }
  if (E.show.guides) (E.doc.guides ||= [{ x: E.doc.w / 2 }, { y: E.doc.h / 2 }]).forEach((g, i) => { const e = el("div", { class: "gd " + (g.x != null ? "x" : "y"), "data-gd": i }); e.style[g.x != null ? "left" : "top"] = (g.x ?? g.y) * k + "px"; o.push(e); });
  if (E.crop) { const it = find(E.crop); if (it) { emit("crop", it, o, handle, frame); ov.replaceChildren(...o, ...extra); emit("ready"); return; } E.crop = null; }
  if (E.inG) { const l = S().items.filter((i) => i.g === E.inG); if (l.length) o.push(frame("box gb", bounds(l))); }
  for (const u of U) {
    const it = u.it, cx = u.x + u.w / 2, cy = u.y + u.h / 2, small = E.edit?.id === it?.id && phone(); if (it?.type === "line") { for (const [e, x, y] of ends(it)) o.push(handle(e, x, y, "move", u.k)); if (it.line === "bent") { let x = it.w * (it.bend ?? 0.5); if (it.fh) x = it.w - x; o.push(handle("adj0", ...rotP(it.x + x, it.y + it.h / 2, cx, cy, u.rot), "pointer", u.k, "adj")); } continue; }
    const fr = frame("box" + (E.edit?.id === it?.id && it ? " ed" : ""), u); if (it && (it.type === "table" || E.edit)) for (const g of "nesw") fr.append(el("i", { class: "eg " + g })); o.push(fr); if (small) continue;
    for (const [h, fx, fy] of HS) { if ((u.w * k < 26 && /^[ns]$/.test(h)) || (u.h * k < 26 && /^[ew]$/.test(h))) continue; const [x, y] = rotP(u.x + u.w * fx, u.y + u.h * fy, cx, cy, u.rot); o.push(handle(h, x, y, CUR[(DEG[h] + Math.round(u.rot / 45)) & 3] + "-resize", u.k)); }
    if (it?.type !== "table") { const [x, y] = rotP(cx, u.y - 24 / k, cx, cy, u.rot), h = handle("rot", x, y, "", u.k); h.innerHTML = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="10" r="9" fill="#fff" stroke="none"/><path d="M15 7.500A5.800 5.800 0 1 0 15.800 11M15.500 3.500v4h-4"/></svg>'; o.push(h); }
    if (it?.type === "shape" && U.length === 1 && !E.edit) for (const [i, x, y] of adjAt(it)) o.push(handle("adj" + i, x, y, "pointer", u.k, "adj"));
    if (it?.type === "table") { const g = nodeOf(it.id)?.querySelector(".tb-grid"); let x = it.x; it.cols.forEach((w, i) => { x += w; const c = el("div", { class: "ch", "data-col": i }); c.style.cssText = `left:${x * k}px;top:${it.y * k}px;height:${u.h * k}px`; o.push(c); }); const H = g ? getComputedStyle(g).gridTemplateRows.split(" ").map(parseFloat) : it.rows; let y = it.y; H.forEach((h, i) => { y += h; const c = el("div", { class: "rh", "data-row": i }); c.style.cssText = `left:${it.x * k}px;top:${y * k}px;width:${it.w * k}px`; o.push(c); });
      for (const rc of E.cells || []) { const e = nodeOf(it.id)?.querySelector(`[data-rc="${rc.join(",")}"]`); if (e && !(E.edit && E.cells.length === 1)) o.push(frame("cs", { x: it.x + e.offsetLeft, y: it.y + e.offsetTop, w: e.offsetWidth, h: e.offsetHeight })); } }
  }
  emit("marks", o, frame); ov.replaceChildren(...o, ...extra); emit("ready"); if (E.show.ruler) rulers();
}
// 끌 때 나타나는 맞춤 선 (스마트 가이드)
export const guide = (list) => list.filter(Boolean).map((g) => { const e = el("div", { class: "sg" + (g.eq ? " eq" : "") }), k = E.scale; if (g.eq) { e.style.cssText = g.h ? `left:${g.a * k}px;top:${g.at * k - 4}px;width:${(g.b - g.a) * k}px;height:9px;border-width:0 1px;background:linear-gradient(#d9534f,#d9534f) 0 50%/100% 1px no-repeat` : `top:${g.a * k}px;left:${g.at * k - 4}px;height:${(g.b - g.a) * k}px;width:9px;border-width:1px 0;background:linear-gradient(#d9534f,#d9534f) 50% 0/1px 100% no-repeat`; return e; } const a = (g.a ?? 0) * k, b = (g.b ?? (g.x != null ? E.doc.h : E.doc.w)) * k; e.style.cssText = g.x != null ? `left:${g.x * k}px;top:${a}px;width:1px;height:${b - a}px` : `top:${g.y * k}px;left:${a}px;height:1px;width:${b - a}px`; return e; });
export const tipAt = (x, y, t) => { const e = el("div", { class: "tipb" }, t); e.style.cssText = `left:${x * E.scale + 14}px;top:${y * E.scale + 14}px`; return e; };

/* ───────── 확대 · 눈금자 ───────── */
export const CMPX = 37.795;
export function fit() { const m = phone() ? 20 : 40, w = view.clientWidth - m, h = view.clientHeight - m; if (view.clientWidth) E.scale = E.zoom || Math.max(0.05, Math.min(w / E.doc.w, h / E.doc.h)); emit("zoom"); }
export const setZoom = (z) => { const c = [(view.scrollLeft + view.clientWidth / 2) / (E.scale || 1), (view.scrollTop + view.clientHeight / 2) / (E.scale || 1)], live = !!E.edit; E.zoom = z && clamp(z, 0.1, 4); fit(); if (live) { size(); overlay(); } else draw(); if (E.zoom) { view.scrollLeft = c[0] * E.scale - view.clientWidth / 2; view.scrollTop = c[1] * E.scale - view.clientHeight / 2; } };
new ResizeObserver(() => { const o = E.scale; if (!E.zoom) fit(); if (Math.abs(o - E.scale) > 0.001) { size(); stage.style.setProperty("--k", E.scale); overlay(); } else if (E.show.ruler) rulers(); }).observe(view);
view.addEventListener("wheel", (e) => { if (e.ctrlKey) { e.preventDefault(); setZoom(E.scale * (e.deltaY < 0 ? 1.1 : 1 / 1.1)); } else if (!E.zoom && Math.abs(e.deltaY) > 20 && !E.edit) emit("wheel", Math.sign(e.deltaY)); }, { passive: false });
view.addEventListener("scroll", () => E.show.ruler && rulers());
export function rulers() {
  const W = wrap.getBoundingClientRect(), V = view.getBoundingClientRect(), k = E.scale, d = devicePixelRatio || 1, p = picked(), B = p.length ? bounds(p) : null;
  for (const [id, h] of [["rulh", 1], ["rulv", 0]]) { const c = $(id), len = h ? V.width : V.height; c.width = (h ? len : 20) * d; c.height = (h ? 20 : len) * d; c.style.width = (h ? len : 20) + "px"; c.style.height = (h ? 20 : len) + "px"; const g = c.getContext("2d"); g.scale(d, d); const at = h ? W.left - V.left : W.top - V.top, L = (h ? E.doc.w : E.doc.h) * k, u = CMPX * k, mid = at + L / 2, rect = (a, b, col) => { g.fillStyle = col; h ? g.fillRect(a, 0, b, 20) : g.fillRect(0, a, 20, b); };
    rect(0, len, "#ece9e7"); rect(at, L, "#fff"); if (B) rect(at + (h ? B.x : B.y) * k, (h ? B.w : B.h) * k, "#ecd8d0"); g.strokeStyle = "#a89c97"; g.fillStyle = "#766864"; g.font = "9px Pretendard,sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.beginPath(); const every = u < 18 ? 5 : u < 34 ? 2 : 1;
    for (let i = -60; i <= 60; i++) { const x = Math.round(mid + i * u) + 0.5; if (x < at - 1 || x > at + L + 1) continue; if (i % every === 0) { if (h) g.fillText(Math.abs(i), x, 8); else { g.save(); g.translate(8, x); g.rotate(-Math.PI / 2); g.fillText(Math.abs(i), 0, 0); g.restore(); } } h ? (g.moveTo(x, 15), g.lineTo(x, 20)) : (g.moveTo(15, x), g.lineTo(20, x)); if (u > 12) { const y = Math.round(mid + (i + 0.5) * u) + 0.5; if (y < at + L) h ? (g.moveTo(y, 17), g.lineTo(y, 20)) : (g.moveTo(17, y), g.lineTo(20, y)); } } g.stroke(); }
}
