// 표: 줄 · 칸 넣기와 지우기, 합치기 · 나누기, 스타일, 테두리, 크기
import { E, M, S, el, picked, cellOf, nodeOf, realH, commit, draw, overlay, ui, toast, copyOf, emit } from "./core.js";
import { pop, closeMenus, win, field, num } from "./ui.js";
import { finish } from "./text.js";

export const theTable = () => { const p = picked(); return p.length === 1 && p[0].type === "table" ? p[0] : null; };
const at0 = (it) => E.edit?.rc ? [E.edit.rc] : E.cells || [];
// 고른 칸의 네모 범위 (합친 칸은 모두 품는다)
export function area(it = theTable()) { const l = at0(it); if (!l.length) return null; let r0 = Math.min(...l.map((c) => c[0])), r1 = Math.max(...l.map((c) => c[0] + (it.cells[c[0]]?.[c[1]]?.rs || 1) - 1)), c0 = Math.min(...l.map((c) => c[1])), c1 = Math.max(...l.map((c) => c[1] + (it.cells[c[0]]?.[c[1]]?.cs || 1) - 1)); for (let go = 1; go; ) { go = 0; it.cells.forEach((row, r) => row.forEach((c, k) => { if (c.hid || !(c.rs > 1 || c.cs > 1)) return; const R = r + (c.rs || 1) - 1, K = k + (c.cs || 1) - 1; if (r > r1 || R < r0 || k > c1 || K < c0) return; for (const [n, f] of [[Math.min(r0, r), () => (r0 = r)], [Math.max(r1, R), () => (r1 = R)], [Math.min(c0, k), () => (c0 = k)], [Math.max(c1, K), () => (c1 = K)]]) if (![r0, r1, c0, c1].includes(n)) { f(); go = 1; } })); } return { r0, r1, c0, c1 }; }
export const cellsIn = (it, a) => { const o = []; for (let r = a.r0; r <= a.r1; r++) for (let c = a.c0; c <= a.c1; c++) if (!it.cells[r][c].hid) o.push([r, c]); return o; };
export const target = (it = theTable()) => { const a = area(it) || { r0: 0, r1: it.rows.length - 1, c0: 0, c1: it.cols.length - 1 }; return cellsIn(it, a).map((rc) => cellOf(it, rc)); };
const done = (it, cells) => { E.cells = cells || null; it.w = it.cols.reduce((a, b) => a + b, 0); draw(); it.h = realH(it); overlay(); commit(); ui(); };
// at 앞에 줄(row) · 칸(col) n개 넣기
export function insertLine(it, k, at, n = 1) {
  finish(); const R = it.rows.length, C = it.cols.length, like = (r, c) => { const s = it.cells[Math.max(0, Math.min(r, R - 1))]?.[Math.max(0, Math.min(c, C - 1))], q = M.cell(""); if (s) { const tx = copyOf(s.tx); tx.p = [{ ...tx.p[0], r: [{ ...tx.p[0].r[0], t: "" }] }]; delete tx.p[0].r[0].f; q.tx = tx; for (const p of ["fill", "fo", "bd", "line"]) if (s[p] !== undefined) q[p] = copyOf(s[p]); } return q; };
  for (let i = 0; i < n; i++) {
    if (k === "row") { const row = Array.from({ length: C }, (_, c) => like(at - 1, c)); for (let r = 0; r < at; r++) it.cells[r].forEach((c, j) => { if (c.rs > 1 && r + c.rs > at) { c.rs++; for (let q = 0; q < (c.cs || 1); q++) row[j + q].hid = 1; } }); it.cells.splice(at, 0, row); it.rows.splice(at, 0, it.rows[Math.max(0, at - 1)] || 39); }
    else { const add = it.cells.map((_, r) => like(r, at - 1)); it.cells.forEach((row, r) => row.forEach((c, j) => { if (c.cs > 1 && j < at && j + c.cs > at) { c.cs++; for (let q = 0; q < (c.rs || 1); q++) add[r + q].hid = 1; } })); it.cells.forEach((row, r) => row.splice(at, 0, add[r])); it.cols.splice(at, 0, it.cols[Math.max(0, at - 1)] || 120); }
  } if (k === "col") { const W = it.cols.reduce((a, b) => a + b, 0), f = Math.min(1, Math.max(it.w, Math.min(W, E.doc.w - it.x - 10)) / W); it.cols = it.cols.map((w) => w * f); }
  const sel = []; if (k === "row") for (let i = 0; i < n; i++) for (let c = 0; c < it.cols.length; c++) sel.push([at + i, c]); else for (let i = 0; i < n; i++) for (let r = 0; r < it.rows.length; r++) sel.push([r, at + i]); done(it, sel.filter(([r, c]) => !it.cells[r][c].hid));
}
export function deleteLine(it, k) {
  finish(); const a = area(it); if (!a) return toast("지울 칸을 먼저 골라 주세요."); const [i, j] = k === "row" ? [a.r0, a.r1] : [a.c0, a.c1], len = k === "row" ? it.rows.length : it.cols.length; if (j - i + 1 >= len) { S().items = S().items.filter((x) => x !== it); E.sel.clear(); E.cells = null; draw(); commit(); return ui(); }
  for (let x = j; x >= i; x--) {
    if (k === "row") { it.cells.forEach((row, r) => row.forEach((c, q) => { if (c.rs > 1 && r <= x && r + c.rs > x) { if (r === x) { const n = it.cells[r + 1][q]; Object.assign(n, { tx: c.tx, fill: c.fill, rs: c.rs - 1, cs: c.cs }); delete n.hid; if (n.rs < 2) delete n.rs; } else if (--c.rs < 2) delete c.rs; } })); it.cells.splice(x, 1); it.rows.splice(x, 1); }
    else { it.cells.forEach((row) => row.forEach((c, q) => { if (c.cs > 1 && q <= x && q + c.cs > x) { if (q === x) { const n = row[q + 1]; Object.assign(n, { tx: c.tx, fill: c.fill, cs: c.cs - 1, rs: c.rs }); delete n.hid; if (n.cs < 2) delete n.cs; } else if (--c.cs < 2) delete c.cs; } })); it.cells.forEach((row) => row.splice(x, 1)); it.cols.splice(x, 1); }
  } done(it);
}
export function merge(it = theTable()) { finish(); const a = area(it), l = a && cellsIn(it, a); if (!l || l.length < 2) return toast("합칠 칸을 두 개 이상 골라 주세요. 칸 위에서 끌면 여러 칸이 골라져요."); const m = it.cells[a.r0][a.c0], ps = l.map((rc) => cellOf(it, rc)).filter((c) => !M.isEmpty(c.tx)).flatMap((c) => c.tx.p); if (ps.length) m.tx.p = ps; for (let r = a.r0; r <= a.r1; r++) for (let c = a.c0; c <= a.c1; c++) { const q = it.cells[r][c]; delete q.rs; delete q.cs; if (q !== m) { q.hid = 1; q.tx.p = [{ r: [{ t: "" }] }]; } } if (a.r1 > a.r0) m.rs = a.r1 - a.r0 + 1; if (a.c1 > a.c0) m.cs = a.c1 - a.c0 + 1; done(it, [[a.r0, a.c0]]); }
export async function split(it = theTable()) {
  finish(); const rc = E.cells?.[0]; if (!rc) return toast("나눌 칸을 먼저 골라 주세요."); const c = cellOf(it, rc), merged = c.rs > 1 || c.cs > 1; let cols = merged ? c.cs || 1 : 2, rows = merged ? c.rs || 1 : 1; if (!(await win("셀 분할", el("div", {}, field("열 개수", num(cols, (v) => (cols = v), { min: 1, max: 20, dp: 0 })), field("행 개수", num(rows, (v) => (rows = v), { min: 1, max: 20, dp: 0 })))))) return;
  const [r, k] = rc; if (merged) { for (let i = r; i < r + (c.rs || 1); i++) for (let j = k; j < k + (c.cs || 1); j++) delete it.cells[i][j].hid; delete c.rs; delete c.cs; if (cols * rows === 1) return done(it, [[r, k]]); if (rows <= (rc && 99) && it.cells[r + rows - 1]?.[k + cols - 1] && merged) return done(it, [[r, k]]); }
  if (cols > 1) { const w = it.cols[k]; for (let i = 1; i < cols; i++) { it.cells.forEach((row, x) => { const s = row[k], n = copyOf(s); n.tx.p = [{ r: [{ t: "" }] }]; delete n.rs; delete n.cs; if (x === r) row.splice(k + 1, 0, n); else { n.hid = 1; row.splice(k + 1, 0, n); let q = k; while (row[q].hid && q > 0 && q > k) q--; if (!s.hid) s.cs = (s.cs || 1) + 1; } }); it.cols.splice(k + 1, 0, w / cols); } it.cols[k] = w / cols; }
  if (rows > 1) { const h = it.rows[r]; for (let i = 1; i < rows; i++) { const row = it.cells[r].map((s, x) => { const n = copyOf(s); n.tx.p = [{ r: [{ t: "" }] }]; delete n.rs; delete n.cs; if (x < k || x >= k + cols) { n.hid = 1; if (!s.hid) s.rs = (s.rs || 1) + 1; } return n; }); it.cells.splice(r + 1, 0, row); it.rows.splice(r + 1, 0, h / rows); } it.rows[r] = h / rows; } done(it, [[r, k]]);
}
export const even = (it, k) => { finish(); const a = area(it) || { r0: 0, r1: it.rows.length - 1, c0: 0, c1: it.cols.length - 1 }; if (k === "col") { const n = a.c1 - a.c0 + 1, w = it.cols.slice(a.c0, a.c1 + 1).reduce((x, y) => x + y, 0) / n; for (let i = a.c0; i <= a.c1; i++) it.cols[i] = w; } else { const H = heights(it), n = a.r1 - a.r0 + 1, h = H.slice(a.r0, a.r1 + 1).reduce((x, y) => x + y, 0) / n; for (let i = a.r0; i <= a.r1; i++) it.rows[i] = h; } done(it, E.cells); };
export const heights = (it) => { const g = nodeOf(it.id)?.querySelector(".tb-grid"); return g ? getComputedStyle(g).gridTemplateRows.split(" ").map(parseFloat) : it.rows; };
export const setSize = (it, k, v) => { finish(); const a = area(it) || { r0: 0, r1: it.rows.length - 1, c0: 0, c1: it.cols.length - 1 }; if (k === "col") for (let i = a.c0; i <= a.c1; i++) it.cols[i] = v; else for (let i = a.r0; i <= a.r1; i++) it.rows[i] = v; done(it, E.cells); };
export const setOpt = (k, v) => { const it = theTable(); it.to = { ...(it.to || {}) }; v ? (it.to[k] = 1) : delete it.to[k]; draw(); it.h = realH(it); overlay(); commit(); ui(); };
export const setStyle = (id) => { const it = theTable(); it.ts = id; for (const c of it.cells.flat()) { delete c.fill; delete c.fo; delete c.bd; delete c.line; delete c.tx.d.c; delete c.tx.d.b; for (const p of c.tx.p) for (const r of p.r) delete r.c; } done(it, E.cells); };
export const shade = (v) => { const it = theTable(); for (const c of target(it)) c.fill = v || "none"; draw(); commit(); ui(); };
// 테두리. pen = 지금 고른 펜 (색 · 굵기 · 모양)
export const pen = { c: "t:ink", w: 1.33, d: "solid" };
export function border(k) {
  const it = theTable(); if (!it) return; const a = area(it) || { r0: 0, r1: it.rows.length - 1, c0: 0, c1: it.cols.length - 1 }, line = k === "none" ? "none" : { c: pen.c, w: pen.w, ...(pen.d !== "solid" ? { d: pen.d } : {}) };
  const set = (r, c, e) => { const q = it.cells[r]?.[c]; if (!q || q.hid) return; (q.bd ||= {})[e] = line; const o = { l: [r, c - 1, "r"], r: [r, c + (q.cs || 1), "l"], t: [r - 1, c, "b"], b: [r + (q.rs || 1), c, "t"] }[e], n = it.cells[o[0]]?.[o[1]]; if (n && !n.hid) (n.bd ||= {})[o[2]] = line; };
  for (const [r, c] of cellsIn(it, a)) { const q = it.cells[r][c], R = r + (q.rs || 1) - 1, C = c + (q.cs || 1) - 1, on = { l: c === a.c0, r: C === a.c1, t: r === a.r0, b: R === a.r1 }; for (const e of "lrtb") { const out = on[e]; if (k === "all" || k === "none" || (k === "out" && out) || (k === "in" && !out) || (k === "inh" && !out && (e === "t" || e === "b")) || (k === "inv" && !out && (e === "l" || e === "r")) || (k === "top" && e === "t" && out) || (k === "bottom" && e === "b" && out) || (k === "left" && e === "l" && out) || (k === "right" && e === "r" && out)) set(r, c, e); } } draw(); commit(); ui();
}
export const selectPart = (k) => { const it = theTable(); if (!it) return; const a = area(it) || { r0: 0, r1: 0, c0: 0, c1: 0 }; finish(); if (k === "all") { E.cells = null; E.sel = new Set([it.id]); overlay(); return ui(); } E.cells = cellsIn(it, k === "row" ? { ...a, c0: 0, c1: it.cols.length - 1 } : { ...a, r0: 0, r1: it.rows.length - 1 }); overlay(); ui(); };
// 표 넣기: 칸 수를 끌어서 고른다
export function tableMenu(put) {
  const g = el("div", { class: "tpick" }), t = el("small", { class: "mh" }, "표 삽입"); for (let r = 1; r <= 8; r++) for (let c = 1; c <= 10; c++) g.append(el("button", { type: "button", "aria-label": `${c}x${r} 표`, "data-r": r, "data-c": c, onpointerenter: () => { t.textContent = `${c}x${r} 표`; for (const b of g.children) b.classList.toggle("on", +b.dataset.r <= r && +b.dataset.c <= c); }, onclick: () => { closeMenus(); put(r, c); } }));
  return [t, g, null, { t: "표 삽입…", ic: "table", on: async () => { const v = await askSize(); if (v) put(...v); } }];
}
export async function askSize() { let c = 5, r = 2; return (await win("표 삽입", el("div", {}, field("열 개수", num(c, (v) => (c = v), { min: 1, max: 30, dp: 0 })), field("행 개수", num(r, (v) => (r = v), { min: 1, max: 60, dp: 0 }))))) ? [r, c] : null; }
void pop; void emit;
