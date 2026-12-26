// 그리기 탭: 편집 화면에서 펜 · 형광펜으로 그리고 지우개로 획을 지운다
import { E, el, S, M, $, wrap, view, commit, draw, overlay, ui, on, emit, clamp } from "./core.js";
import { L, S as SM, C, G, GAL, tile } from "./ribbon.js";
import { arm, disarm } from "./ops.js";
import { colors, closeMenus, pop } from "./ui.js";
import { inkItem, dOf, ptsOf, near } from "./ink.js";
import { col } from "./color.js";

const set = { pen: { c: "#000000", w: 3 }, hi: { c: "#FFFF00", w: 18 } }, kind = () => (/^(pen|hi|erase)$/.test(E.tool?.k) ? E.tool.k : ""), NAME = { pen: "펜", hi: "형광펜" }, WID = { pen: [[1, "0.75pt"], [2, "1.5pt"], [3, "2.25pt"], [4, "3pt"], [6, "4.5pt"], [8, "6pt"], [12, "9pt"]], hi: [[10, "가늘게"], [18, "보통"], [28, "굵게"], [40, "아주 굵게"]] };
let last = "pen"; export const pick = (k) => { if (kind() === k) return disarm(); if (k !== "erase") last = k; arm({ k, stay: 1 }); document.body.classList.add("penning"); }, inks = () => S().items.filter((i) => i.ink), wipe = () => { const s = S(); s.items = s.items.filter((i) => !i.ink); if (s.an) { const ids = new Set(s.items.map((i) => i.id)); s.an = s.an.filter((a) => a.it.startsWith("g:") || ids.has(a.it)); if (!s.an.length) delete s.an; } E.sel.clear(); draw(); commit(); ui(); emit("slides"); };
const which = () => (kind() === "hi" || (!kind() && last === "hi") ? "hi" : "pen");

on("ink", (e, sx, sy) => {
  const k = kind(); if (!k) return; e.preventDefault(); const at = (m) => { const r = wrap.getBoundingClientRect(); return [clamp((m.clientX - r.left) / E.scale, -200, E.doc.w + 200), clamp((m.clientY - r.top) / E.scale, -200, E.doc.h + 200)]; }, s = S(), t = set[k], pts = [[sx, sy]]; let gone = false; try { view.setPointerCapture(e.pointerId); } catch { /* 이미 뗌 */ }
  const NS = "http://www.w3.org/2000/svg", sv = document.createElementNS(NS, "svg"), p = document.createElementNS(NS, "path"); if (t) { sv.setAttribute("viewBox", `0 0 ${E.doc.w} ${E.doc.h}`); sv.setAttribute("class", "inkd"); for (const [a, v] of Object.entries({ fill: "none", stroke: col(t.c, E.doc.theme), "stroke-width": t.w, "stroke-linejoin": "round", "stroke-linecap": k === "hi" ? "butt" : "round", "stroke-opacity": k === "hi" ? 0.5 : 1 })) p.setAttribute(a, v); sv.append(p); wrap.append(sv); }
  const rub = ([x, y]) => { const n = s.items.length; s.items = s.items.filter((i) => !(i.ink && i.path && near(ptsOf(i), x, y, 9 / E.scale + (i.sw || 1) / 2))); if (s.items.length !== n) { gone = true; draw(); } };
  const mv = (m) => { if (m.pointerId !== e.pointerId) return; const l = m.getCoalescedEvents?.() || []; for (const c of l.length ? l : [m]) { const q = at(c); if (t) { if (m.shiftKey) pts.length = 1; pts.push(q); } else { const o = pts[0], n = Math.max(1, Math.ceil(Math.hypot(q[0] - o[0], q[1] - o[1]) / 5)); for (let i = 1; i <= n; i++) rub([o[0] + ((q[0] - o[0]) * i) / n, o[1] + ((q[1] - o[1]) * i) / n]); pts[0] = q; } } if (t) p.setAttribute("d", dOf(pts)); };
  const end = (m) => { if (m.pointerId !== e.pointerId) return; view.removeEventListener("pointermove", mv); view.removeEventListener("pointerup", end); view.removeEventListener("pointercancel", end); sv.remove(); if (t && m.type === "pointerup") { s.items.push(inkItem(pts, { c: t.c, w: t.w, hi: k === "hi" })); draw(); } if (gone && s.an) { const ids = new Set(s.items.map((i) => i.id)); s.an = s.an.filter((a) => a.it.startsWith("g:") || ids.has(a.it)); if (!s.an.length) delete s.an; } if (t || gone) { commit(); emit("slides"); ui(); } };
  if (t) p.setAttribute("d", dOf(pts)); else rub(pts[0]); view.addEventListener("pointermove", mv); view.addEventListener("pointerup", end); view.addEventListener("pointercancel", end);
});
on("mode", () => kind() && disarm());

const PENS = [["pen", "#000000", 3, "검정 펜"], ["pen", "#E03131", 3, "빨강 펜"], ["pen", "#1C7ED6", 3, "파랑 펜"], ["pen", "#2F9E44", 3, "초록 펜"], ["hi", "#FFFF00", 18, "노랑 형광펜"], ["hi", "#8CE99A", 18, "연두 형광펜"], ["hi", "#FFA8C5", 18, "분홍 형광펜"]], key = (k, c) => k + c;
const penSvg = (k, c) => `<svg viewBox="0 0 40 40" fill="none">${k === "pen" ? `<path d="M14 5h12v17l-6 9-6-9z" fill="#fff" stroke="#7d706b" stroke-width="1.500"/><path d="M14 5h12v7H14z" fill="${c}"/><path d="M17 27l3 4.500 3-4.500z" fill="${c}"/>` : `<path d="M11 5h18v15l-4 4v5H15v-5l-4-4z" fill="#fff" stroke="#7d706b" stroke-width="1.500"/><path d="M11 5h18v8H11z" fill="${c}"/><path d="M15 26h10v3l-10 3z" fill="${c}"/>`}<path d="M8 36h24" stroke="${c}" stroke-width="${k === "pen" ? 2 : 5}" ${k === "hi" ? 'stroke-opacity=".7"' : ""}/></svg>`;
const use = (k, o) => { Object.assign(set[k], o); if (kind() !== k) pick(k); else ui(); };
export const penTab = () => [
  G("tl", "도구", "pen", [L("cursor", "선택", () => kind() && disarm(), null, { kt: "S", key: "Esc", st: () => !kind() }), L("pen", "펜", () => pick("pen"), null, { kt: "P", st: () => kind() === "pen" }), L("marker", "형광펜", () => pick("hi"), null, { kt: "H", st: () => kind() === "hi" }), L("eraser", "지우개", () => pick("erase"), () => [{ t: "획 지우개", ic: "eraser", check: kind() === "erase", on: () => kind() !== "erase" && pick("erase") }, { t: "이 슬라이드의 잉크 모두 지우기", ic: "clear-all", off: !inks().length, on: wipe }], { kt: "E", mk: "E2", st: () => kind() === "erase" })]),
  G("pens", "펜", "pen-color", [GAL(() => PENS.map(([k, c, w, t]) => ({ t, k: key(k, c), label: 0, cls: "pn", html: penSvg(k, c), on: () => use(k, { c, w }) })), () => (/pen|hi/.test(kind()) ? key(kind(), set[kind()].c) : null), null, 7 * 50, { t: "펜" })]),
  G("ps", "펜 설정", "pen-width", [C(SM("pen-color", "색", null, () => colors((c) => c && use(which(), { c }), { now: set[which()].c }), { kt: "C", bar: () => col(set[which()].c, E.doc.theme) }), SM("pen-width", "두께", null, () => [NAME[which()] + " 두께", ...WID[which()].map(([w, t]) => ({ t, check: set[which()].w === w, on: () => use(which(), { w }) }))], { kt: "W" }))]),
];
void el; void M; void $; void overlay; void tile; void closeMenus; void pop;
