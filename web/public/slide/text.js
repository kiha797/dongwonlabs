// 글 편집: 커서 · 입력 · 글자와 단락 모양. 고른 글, 고른 도형, 고른 표 칸에 똑같이 듣는다
import { E, el, M, S, find, picked, cellOf, stage, view, commit, draw, overlay, tc, nodeOf, ui, on, emit, toast, r1, inField } from "./core.js";
import { renderItem, renderText, readText, renumber, getSel, setSel } from "./render.js";
import { menuOpen, refocus } from "./ui.js";
import { insertLine } from "./table.js";

export const curTx = () => { const e = E.edit, it = e && find(e.id); return it && (e.rc ? cellOf(it, e.rc).tx : it.tx); };
export function startEdit(it, rc, e) {
  finish(); E.sel = new Set([it.id]); E.cells = rc ? [rc] : null; E.edit = { id: it.id, rc, range: null }; draw(); const t = tc(); if (!t) { E.edit = null; return; } t.closest(".empty")?.classList.remove("empty"); t.closest(".it")?.querySelector(".phi")?.remove(); t.focus({ preventScroll: true });
  const r = e && document.caretRangeFromPoint?.(e.clientX, e.clientY); if (r && t.contains(r.startContainer)) { const s = getSelection(); s.removeAllRanges(); s.addRange(r); } else { const n = t.children.length - 1, p = [n, M.plen(curTx().p[n])]; setSel(t, [p, p]); } E.edit.range = getSel(t); ui();
}
export function sync() { const t = tc(), x = curTx(); if (t && x) { readText(t, x); E.edit.range = getSel(t) || E.edit.range; } }
on("sync", sync); on("finish", () => finish());
on("caret", () => { const t = tc(); if (!t) return; t.focus({ preventScroll: true }); if (E.edit.range && !getSel(t)) setSel(t, E.edit.range); });

/* ───────── 글 양에 맞추기: grow = 상자가 늘어남, shrink = 글자가 줄어듦 ───────── */
const ruler = el("div", { class: "sl", style: "position:fixed;left:-9999px;top:0;visibility:hidden;overflow:visible", "aria-hidden": "true" }); document.body.append(ruler);
export function fitText(it) {
  if (it.type === "table" || !it.tx?.fit) return; const x = it.tx, m = x.in; ruler.replaceChildren(renderItem(it, E.doc, E.assets)); const over = () => { const t = ruler.querySelector(".tx"), c = ruler.querySelector(".tc"); if (x.cols > 1) return [c.scrollWidth, c.clientWidth + 2]; return x.vert ? [c.offsetWidth + m[0] + m[2], t.offsetWidth] : [c.offsetHeight + m[1] + m[3], t.offsetHeight]; };
  if (x.fit === "grow") { if (x.cols > 1) { ruler.replaceChildren(); return; } const [n] = over(); if (x.nowrap && !x.vert) { const w = ruler.querySelector(".tc"); w.style.width = "max-content"; const W = Math.max(12, Math.ceil(w.offsetWidth + m[0] + m[2])), al = x.d.al || "l"; it.x += al === "c" ? (it.w - W) / 2 : al === "r" ? it.w - W : 0; it.w = W; } if (x.vert) it.w = Math.max(20, Math.ceil(n)); else { const h = Math.max(20, Math.ceil(n)); if (x.va === "m") it.y += (it.h - h) / 2; else if (x.va === "b") it.y += it.h - h; it.h = h; } }
  else { delete x.fs; let k = 1; for (;;) { ruler.replaceChildren(renderItem(it, E.doc, E.assets)); const [n, h] = over(); if (n <= h + 2 || k <= 0.26) break; k = Math.max(0.25, Math.round((k - (n / h > 1.6 ? 0.15 : 0.05)) * 100) / 100); x.fs = k; } }
  ruler.replaceChildren();
}
export function finish() {
  if (!E.edit) return; const it = find(E.edit.id); sync(); const { rc } = E.edit; E.edit = null; getSelection().removeAllRanges(); clearTimeout(typing);
  if (it) { fitText(it); if (it.type === "table") { const e = nodeOf(it.id)?.querySelector(".tb-grid"); if (e) it.h = e.offsetHeight; } if (it.type === "text" && !it.ph && !rc && M.isEmpty(it.tx) && !it.fill && !it.stroke) { S().items = S().items.filter((x) => x !== it); E.sel.delete(it.id); } } draw(); commit("type");
}
let typing = 0;
stage.addEventListener("input", () => { if (!E.edit) return; const t = tc(); if (!t) return; renumber(t); sync(); const it = find(E.edit.id); if (it.tx?.fit === "grow" && !E.edit.rc) { if (!it.tx.vert && !(it.tx.cols > 1)) { const [, a, , b] = it.tx.in, h = Math.ceil(t.offsetHeight + a + b); if (it.tx.va === "m") it.y += (it.h - h) / 2; else if (it.tx.va === "b") it.y += it.h - h; it.h = h; const n = t.closest(".it"); n.style.height = h + "px"; n.style.top = it.y + "px"; } overlay(); } else if (E.edit.rc) overlay(); clearTimeout(typing); typing = setTimeout(() => commit("type"), 400); });
document.addEventListener("selectionchange", () => { if (!E.edit) return; const t = tc(), r = t && getSel(t); if (r && JSON.stringify(r) !== JSON.stringify(E.edit.range)) { E.edit.range = r; emit("bar"); } });
export function retype(range) { draw(); const t = tc(); t.closest(".empty")?.classList.remove("empty"); t.closest(".it")?.querySelector(".phi")?.remove(); t.focus({ preventScroll: true }); setSel(t, range); E.edit.range = range; }     // 고친 자료를 다시 그리고 커서를 되돌린다
export function insertRuns(lines) {                    // lines = 문단마다의 글 조각들. 커서 자리에 넣는다
  sync(); const x = curTx(), [a, b] = E.edit.range || [[0, 0], [0, 0]], f = x.p[a[0]], i = M.splitAt(f, a[1]), head = f.r.slice(0, i), l = x.p[b[0]], j = M.splitAt(l, b[1]), tail = l.r.slice(j), { t: _, f: _f, df: _d, ...style } = head.at(-1) || f.r[0]; void _; void _f; void _d;
  const ps = lines.map((L) => ({ ...f, ...(L.p || {}), r: L.r.map((r) => ({ ...style, ...r })) })), len = (L) => L.r.reduce((n, r) => n + r.t.length, 0); ps[0].r.unshift(...head.map((r) => ({ ...r }))); const at = [a[0] + lines.length - 1, (lines.length === 1 ? a[1] : 0) + len(lines.at(-1))]; ps.at(-1).r.push(...tail.map((r) => ({ ...r }))); ps.forEach(M.tidy); x.p.splice(a[0], b[0] - a[0] + 1, ...ps); retype([at, at]); const it = find(E.edit.id); if (it.tx?.fit === "grow") { fitText(it); retype([at, at]); } commit(); ui();
}
export const insertText = (s) => insertRuns(s.replace(/\r/g, "").split("\n").map((t) => ({ r: [{ t }] })));
stage.addEventListener("keydown", (e) => {
  if (!E.edit || e.isComposing || e.keyCode === 229) return; const k = e.key, mod = e.ctrlKey || e.metaKey, it = find(E.edit.id);
  if (k === "Escape") { if (menuOpen()) return; e.preventDefault(); e.stopPropagation(); finish(); ui(); view.focus({ preventScroll: true }); return; }
  if (k === "Tab") { e.preventDefault(); e.stopPropagation(); if (E.edit.rc) return nextCell(it, e.shiftKey ? -1 : 1); sync(); const x = curTx(), r = E.edit.range, p = x.p[r[0][0]]; if (r[0][0] !== r[1][0] || M.effP(x, p).bu || r[0][1] === 0) return indent(e.shiftKey ? -1 : 1); if (!e.shiftKey) insertText("\t"); return; }
  if (k === "Enter" && mod) { e.preventDefault(); e.stopPropagation(); const l = S().items.filter((i) => i.ph && i.tx && !M.HF.has(i.ph)), n = l[l.findIndex((i) => i.id === E.edit.id) + 1]; return n ? startEdit(n) : emit("newslide"); }
  if (k === "Enter" && !e.shiftKey) { sync(); const p = curTx().p[E.edit.range[0][0]]; if (p.bu && !M.plen(p)) { e.preventDefault(); delete p.bu; delete p.ml; delete p.nd; delete p.nt; delete p.bc; retype(E.edit.range); commit(); } return; }
  if (k === "Backspace" && !mod) { const [a, b] = E.edit.range || []; if (a && a[1] === 0 && a[0] === b[0] && b[1] === 0) { sync(); const x = curTx(), p = x.p[a[0]]; if (M.effP(x, p).bu) { e.preventDefault(); M.formatParas(x, { bu: x.ls?.[p.lv || 0]?.bu ? 0 : undefined, bc: undefined, nt: undefined, ml: undefined, nd: undefined }, [a, a]); retype(E.edit.range); commit(); ui(); } } return; }
  if (/^Arrow/.test(k) && E.edit.rc && !mod && !e.shiftKey && !e.altKey) { const [a, b] = E.edit.range || []; if (!a || a[0] !== b[0] || a[1] !== b[1]) return; const x = curTx(), d = k === "ArrowLeft" && !a[0] && !a[1] ? -1 : k === "ArrowRight" && a[0] === x.p.length - 1 && a[1] >= M.plen(x.p[a[0]]) ? 1 : 0; if (d) { e.preventDefault(); return nextCell(it, d); } if ((k === "ArrowUp" && a[0] === 0) || (k === "ArrowDown" && a[0] === x.p.length - 1)) { const q = getSelection().getRangeAt(0).getBoundingClientRect(), c = tc().getBoundingClientRect(); if (q.height && (k === "ArrowUp" ? q.top - c.top > q.height * 0.8 : c.bottom - q.bottom > q.height * 0.8)) return; const rc = [E.edit.rc[0] + (k === "ArrowUp" ? -1 : 1), E.edit.rc[1]]; if (it.cells[rc[0]]?.[rc[1]] && !it.cells[rc[0]][rc[1]].hid) { e.preventDefault(); startEdit(it, rc); } } }
});
export function nextCell(it, d) { let [r, c] = E.edit.rc; do { c += d; if (c >= it.cols.length) { c = 0; r++; } if (c < 0) { c = it.cols.length - 1; r--; } } while (it.cells[r]?.[c]?.hid); if (r < 0) return; if (r >= it.rows.length) { finish(); insertLine(it, "row", it.rows.length); } startEdit(it, [r, c]); const x = curTx(), n = x.p.length - 1; if (!M.isEmpty(x)) { setSel(tc(), [[0, 0], [n, M.plen(x.p[n])]]); E.edit.range = getSel(tc()); } }

/* 고르기만 한 상태에서 바로 입력해도 한글 첫 글자부터 제대로 들어가게, 고른 칸에 보이지 않는 커서를 미리 넣어 둔다 */
let pre = null, held = false, soon = 0; const fine = matchMedia("(pointer:fine)"), elTc = (id, rc) => nodeOf(id)?.querySelector(`${rc ? `[data-rc="${rc.join(",")}"] ` : ""}.tc`);
on("ready", () => {
  clearTimeout(soon); soon = setTimeout(() => {
    const it = !E.edit && !E.tool && !E.crop && !held && fine.matches && E.sel.size === 1 && !E.focusList && picked()[0], a = document.activeElement, rc = it?.type === "table" && E.cells?.length === 1 ? E.cells[0] : null, free = !menuOpen() && !document.querySelector("dialog[open],#show") && !inField(a) && !a?.closest?.("#thumbs,#pane,#outline,#sorter,.float");
    const t = (it && free && (it.type === "table" ? rc && elTc(it.id, rc) : it.tx && elTc(it.id))) || null;
    if (pre && pre.t !== t) { pre.t.classList.remove("pre"); if (!E.edit) pre.t.removeAttribute("contenteditable"); pre = null; }
    if (t && !pre) { pre = { t, id: it.id, rc }; t.contentEditable = "true"; t.spellcheck = false; t.classList.add("pre"); t.focus({ preventScroll: true }); const x = rc ? cellOf(it, rc).tx : it.tx, n = x.p.length - 1; setSel(t, [[0, 0], [n, M.plen(x.p[n])]]); }
  });
});
addEventListener("pointerdown", () => { held = true; }, true); for (const t of ["pointerup", "pointercancel"]) addEventListener(t, () => { held = false; emit("ready"); }, true);
const adopt = () => { if (E.edit || !pre?.t.isConnected) return; const p = pre; pre = null; p.t.classList.remove("pre"); p.t.closest(".empty")?.classList.remove("empty"); p.t.closest(".it")?.querySelector(".phi")?.remove(); E.cells = p.rc ? [p.rc] : null; E.edit = { id: p.id, rc: p.rc, range: getSel(p.t) }; overlay(); ui(); };
stage.addEventListener("compositionstart", adopt); stage.addEventListener("beforeinput", adopt); stage.addEventListener("dragstart", (e) => { if (!E.edit) e.preventDefault(); });

/* ───────── 모양 바꾸기 ───────── */
const flat = (r) => !r || (r[0][0] === r[1][0] && r[0][1] === r[1][1]);
export function bodies() { if (E.edit) { sync(); return [{ tx: curTx(), range: flat(E.edit.range) ? null : E.edit.range, it: find(E.edit.id), caret: E.edit.range }]; } return picked().flatMap((it) => (it.type === "table" ? (E.cells || it.cells.flatMap((r, i) => r.map((_, k) => [i, k]))).map((rc) => ({ tx: cellOf(it, rc).tx, it })) : it.tx && !it.ink ? [{ tx: it.tx, it }] : [])); }
export const canText = () => !!E.edit || picked().some((i) => (i.tx && !i.ink) || i.type === "table");
export function applyText(fn, key) { const l = bodies(); if (!l.length) return toast("먼저 글상자나 도형을 골라 주세요."); const r = E.edit?.range; for (const b of l) fn(b); if (E.edit) { const it = l[0].it; if (it.tx?.fit) fitText(it); retype(r); } else { new Set(l.map((b) => b.it)).forEach(fitText); draw(); for (const it of new Set(l.map((b) => b.it))) if (it.type === "table") { const g = nodeOf(it.id)?.querySelector(".tb-grid"); if (g) it.h = g.offsetHeight; } overlay(); } commit(key); ui(); }
const word = (tx, [i, o]) => { const t = tx.p[i].r.map((r) => r.t).join(""); let a = o, b = o; while (a > 0 && !/\s/.test(t[a - 1])) a--; while (b < t.length && !/\s/.test(t[b])) b++; return a < o && b > o ? [[i, a], [i, b]] : null; };
// 커서만 있을 때: 낱말 가운데면 그 낱말에, 아니면 다음에 쓰는 글자부터
function pend(props) {
  const t = tc(), x = curTx(), s = getSelection(); if (!s.rangeCount || !t.contains(s.anchorNode)) return; const r = s.getRangeAt(0), h = (r.startContainer.nodeType === 3 ? r.startContainer.parentElement : r.startContainer).closest("[data-m]") || t.children[E.edit.range[0][0]]?.querySelector("[data-m]"); if (!h) return; const m = { ...JSON.parse(h.dataset.m), t: "\u200b" }; delete m.f; delete m.df; for (const [k, v] of Object.entries(props)) v === undefined ? delete m[k] : (m[k] = v);
  const n = renderText({ ...x, p: [{ ...x.p[E.edit.range[0][0]], r: [m] }] }, E.doc).querySelector("p>span"); if (!h.textContent) h.replaceWith(n); else { const q = document.createRange(); q.setStart(r.startContainer, r.startOffset); q.setEndAfter(h); const tail = q.extractContents(); h.after(n); if (tail.textContent) n.after(tail); if (!h.textContent) h.remove(); } const c = document.createRange(); c.setStart(n.firstChild, 1); s.removeAllRanges(); s.addRange(c); E.edit.range = getSel(t); ui();
}
export function fmt(props, key) { if (E.edit && flat(E.edit.range)) { sync(); const w = word(curTx(), E.edit.range[0]), empty = M.isEmpty(curTx()); if (!w && !empty) return pend(props); if (!w) { const x = curTx(); M.formatRuns(x, props); retype(E.edit.range); commit(key); return ui(); } return applyText(({ tx }) => M.formatRuns(tx, props, w), key); } applyText(({ tx, range }) => M.formatRuns(tx, props, range), key); }
export function now() {
  let b; if (E.edit) { const x = curTx(); if (!x) return null; b = { tx: x, range: E.edit.range }; } else { const it = picked().find((i) => i.type === "table" || (i.tx && !i.ink)); b = it && { tx: it.type === "table" ? cellOf(it, E.cells?.[0] || [0, 0]).tx : it.tx }; }
  if (!b?.tx) return null; const o = { ...M.styleAt(b.tx, b.range), va0: b.tx.va || "t", tx: b.tx }; if (E.edit && flat(E.edit.range)) { const h = getSelection().anchorNode?.parentElement?.closest?.("[data-m]"); if (h && tc()?.contains(h)) try { Object.assign(o, JSON.parse(h.dataset.m)); } catch { /* 새 글 */ } } return o;
}
export const toggle = (k) => { const n = now(); if (n) fmt({ [k]: n[k] ? 0 : 1 }); else toast("먼저 글상자나 도형을 골라 주세요."); };
export const par = (props, key) => applyText(({ tx, caret, range }) => { if (props.al && !E.edit) { tx.d.al = props.al; M.formatParas(tx, { al: undefined }); if (tx.ls) for (const l of tx.ls) delete l.al; } else M.formatParas(tx, props, range || caret); }, key);
export const body = (props, key) => applyText(({ tx }) => { for (const [k, v] of Object.entries(props)) v === undefined ? delete tx[k] : (tx[k] = v); }, key);      // 글 상자 전체 (세로 맞춤 · 방향 · 여백 …)
// 목록. k = "dot" | "num" | 0
export function bullets(k, o = {}, force) {
  const n = now(); if (!n) return toast("먼저 글상자나 도형을 골라 주세요."); const off = !k || (!force && n.bu === k && (o.bc || o.nt ? (o.bc || "•") === (n.bc || "•") && (o.nt || "") === (n.nt || "") : true));
  applyText(({ tx, caret, range }) => M.formatParas(tx, (p) => { const L = tx.ls?.[p.lv || 0], inh = L?.bu, sz = M.inhR(tx, p).sz || 18, w = sz <= 20 ? 22.5 : sz <= 24 ? 27 : sz <= 36 ? 36 : 45; if (off) return { bu: inh ? 0 : undefined, bc: undefined, nt: undefined, ml: undefined, nd: undefined }; return { bu: k === inh ? undefined : k, bc: k === "dot" && o.bc && o.bc !== "•" ? o.bc : undefined, nt: k === "num" ? o.nt : undefined, ml: inh ? (k === "num" ? (L.ml || 0) + (w + (L.nd || 0)) : undefined) : w + 36 * (p.lv || 0), nd: inh ? (k === "num" ? -w : undefined) : -w }; }, range || caret));
}
export const indent = (d) => applyText(({ tx, caret, range }) => M.formatParas(tx, (p) => { const v = Math.max(0, Math.min(8, (p.lv || 0) + d)), k = v - (p.lv || 0); return { lv: v || undefined, ...(p.ml != null && k ? { ml: Math.max(0, p.ml + 36 * k) } : {}) }; }, range || caret));
export const SIZES = [8, 9, 10, 10.5, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 44, 48, 54, 60, 66, 72, 80, 88, 96];
export const bump = (d) => applyText(({ tx, range, caret }) => { const step = (z) => (d > 0 ? SIZES.find((s) => s > z + 0.01) || Math.min(400, Math.floor(z / 10) * 10 + 10) : z > 96 ? Math.max(96, Math.ceil(z / 10) * 10 - 10) : [...SIZES].reverse().find((s) => s < z - 0.01) || Math.max(1, z - 1)); if (!range && !E.edit) { tx.d.sz = step(tx.d.sz); for (const l of tx.ls || []) if (l.sz) l.sz = step(l.sz); for (const p of tx.p) for (const r of p.r) if (r.sz) r.sz = step(r.sz); return; } const g = range || word(tx, caret[0]) || [[caret[0][0], 0], [caret[0][0], M.plen(tx.p[caret[0][0]])]]; eachRun(tx, g, (r, p) => { r.sz = step(r.sz || M.inhR(tx, p).sz); }); });
export function eachRun(tx, [a, b], fn) { for (let i = a[0]; i <= b[0]; i++) { const p = tx.p[i], s = i === a[0] ? a[1] : 0, e = i === b[0] ? b[1] : M.plen(p); M.splitAt(p, e); M.splitAt(p, s); let n = 0; for (const r of p.r) { if (n >= s && n + r.t.length <= e && (r.t || !M.plen(p))) fn(r, p); n += r.t.length; } M.tidy(p); } }
export const clearFmt = () => { const o = {}; for (const k of [...M.RKEYS, "hl", "va"]) o[k] = undefined; applyText(({ tx, range, it }) => { if (range) return M.formatRuns(tx, o, range); for (const p of tx.p) { for (const r of p.r) for (const k in o) delete r[k]; M.tidy(p); } if (!it.ph && !E.edit) for (const k of ["b", "i", "u", "s", "gf", "ol", "tsh", "tgl", "sp"]) delete tx.d[k]; }); };
export const changeCase = (k) => applyText(({ tx, range }) => { if (JSON.stringify(tx).includes(`"cap":`)) M.formatRuns(tx, { cap: 0 }, range); M.mapText(tx, { lower: (t) => t.toLowerCase(), upper: (t) => t.toUpperCase(), word: (t) => t.toLowerCase().replace(/(^|[^\p{L}'])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()), sent: (t) => t.toLowerCase().replace(/(^|[.!?]\s+)(\p{L})/gu, (_, a, b) => a + b.toUpperCase()), flip: (t) => [...t].map((c) => (c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase())).join("") }[k], range); });
void r1; void refocus;
