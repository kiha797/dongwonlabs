// 메모: 슬라이드 위의 표시 · 메모 창 · 검토 탭
import { E, el, S, $, M, ico, picked, bounds, commit, overlay, draw, ui, on, emit, toast, clamp } from "./core.js";
import { L, C, CK, G } from "./ribbon.js";
import { go } from "./ops.js";
import { finish } from "./text.js";
import { pane, addPane, render } from "./pane.js";

let at = null, w = null;                              // at = 고른 메모, w = 지금 쓰는 글 { k: "new" | "re" | "edit", id, t, x, y }
const mine = () => { try { return localStorage.getItem("mz_slide_me_" + document.documentElement.dataset.u) || "나"; } catch { return "나"; } }, setMine = (v) => { try { localStorage.setItem("mz_slide_me_" + document.documentElement.dataset.u, v.trim().slice(0, 40) || "나"); } catch { /* 저장소 막힘 */ } };
const list = () => (E.mode === "master" ? [] : S().cm || []), now = () => new Date().toISOString(), when = (t) => { const d = new Date(t); return Number.isNaN(+d) ? "" : d.toLocaleString("ko-KR", { month: "long", day: "numeric", hour: "numeric", minute: "2-digit" }); };
const show = () => { if (E.pane !== "cm") pane("cm"); else render(); }, put = () => { commit(); overlay(); ui(); show(); };
const type = () => requestAnimationFrame(() => { const t = $("pane").querySelector(".cm textarea"); t?.focus(); t?.setSelectionRange(t.value.length, t.value.length); });
const start = (o) => { w = o; E.show.cms = 1; show(); overlay(); type(); };

export function add() {
  if (E.mode === "master") return toast("먼저 마스터 보기를 닫아 주세요."); finish(); if (!["normal", "outline"].includes(E.view)) emit("needview", "normal"); const p = picked(), b = p.length ? bounds(p) : null, n = list().length; at = null;
  start({ k: "new", t: "", x: Math.round(b ? clamp(b.x + b.w, 0, E.doc.w - 26) : 12 + (n % 8) * 30), y: Math.round(b ? clamp(b.y - 10, 0, E.doc.h - 26) : 12) });
}
function post() {
  const t = w.t.trim(); if (!t) { toast("메모에 쓸 글을 입력해 주세요."); return type(); } const s = S(), m = { id: M.uid(), by: mine(), at: now(), t };
  if (w.k === "new") { (s.cm ||= []).push({ ...m, x: w.x, y: w.y }); at = m.id; } else if (w.k === "re") { const c = list().find((x) => x.id === w.id); if (c) (c.re ||= []).push(m); } else for (const c of list()) for (const x of [c, ...(c.re || [])]) if (x.id === w.id) x.t = t; w = null; put();
}
const cancel = () => { w = null; overlay(); render(); }, clean = (s) => { if (!s.cm?.length) delete s.cm; };
function drop(id) { const s = S(); s.cm = (s.cm || []).filter((c) => c.id !== id); for (const c of s.cm) if (c.re) { c.re = c.re.filter((r) => r.id !== id); if (!c.re.length) delete c.re; } clean(s); if (at === id) at = null; if (w?.id === id) w = null; put(); }
const dropAll = (l) => { for (const s of l) delete s.cm; at = w = null; put(); };
// 다음 · 이전 메모: 다른 슬라이드까지 이어서 찾는다
function step(d) { const a = E.doc.slides.flatMap((s, i) => (s.cm || []).map((c) => [i, c.id])); if (!a.length) return toast("메모가 없어요."); let k = a.findIndex(([i, c]) => i === E.cur && c === at); if (k < 0) { k = d > 0 ? a.findIndex(([i]) => i >= E.cur) : a.findLastIndex(([i]) => i <= E.cur); if (k < 0) k = d > 0 ? 0 : a.length - 1; } else k = (k + d + a.length) % a.length; const [i, id] = a[k]; w = null; if (i !== E.cur) go(i); at = id; E.show.cms = 1; overlay(); show(); }

const lk = (t, f) => el("button", { type: "button", class: "lk", onclick: (e) => { e.stopPropagation(); f(); } }, t);
const box = (t) => { const a = el("textarea", { "aria-label": t, placeholder: t, oninput: () => (w.t = a.value), onkeydown: (e) => { if (e.isComposing) return; if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); cancel(); } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); post(); } } }); a.value = w.t; return [a, el("div", {}, lk("게시", post), lk("취소", cancel))]; };
const one = (m, c) => { const mineNow = w?.k === "edit" && w.id === m.id; return [el("header", {}, el("b", {}, m.by || "이름 없음"), el("span", {}, when(m.at))), ...(mineNow ? box("메모 고치기") : [el("div", { class: "t" }, m.t), el("div", {}, m === c ? lk("답글", () => { at = c.id; start({ k: "re", id: c.id, t: "" }); }) : "", lk("편집", () => { at = c.id; start({ k: "edit", id: m.id, t: m.t }); }), lk("삭제", () => drop(m.id)))])]; };
addPane("cm", () => {
  const l = list(), me = el("input", { class: "in", value: mine(), maxlength: 40, "aria-label": "메모에 남길 내 이름", onchange: () => setMine(me.value) }), nw = el("button", { type: "button", class: "tb ln", onclick: add }, "＋ 새 메모");
  return ["메모", el("div", { class: "row" }, nw), w?.k === "new" ? el("div", { class: "cm on" }, el("header", {}, el("b", {}, mine()), el("span", {}, "새 메모")), ...box("메모를 입력하세요")) : "",
    ...l.map((c) => el("div", { class: "cm" + (c.id === at ? " on" : ""), "data-cm": c.id, onclick: (e) => { if (e.target.closest("textarea,button") || at === c.id) return; at = c.id; overlay(); render(); } }, ...one(c, c), ...(c.re || []).map((r) => el("div", { class: "rep" }, ...one(r, c))), ...(w?.k === "re" && w.id === c.id ? [el("div", { class: "rep" }, ...box("답글을 입력하세요"))] : []))),
    !l.length && w?.k !== "new" ? el("p", {}, "이 슬라이드에는 메모가 없어요. 발표할 때는 메모가 보이지 않습니다.") : "", el("label", { class: "fd" }, el("span", {}, "메모에 남길 내 이름"), me)];
});

// 슬라이드 위의 표시: 누르면 창이 열리고 끌면 옮겨진다
const pin = (c, on, tmp) => { const b = el("button", { type: "button", class: "pin" + (on ? " on" : ""), title: tmp ? "새 메모" : `${c.by}: ${c.t.slice(0, 80)}`, "aria-label": tmp ? "새 메모 자리" : "메모: " + c.t.slice(0, 40) }); b.innerHTML = ico("comment"); b.style.left = c.x * E.scale + "px"; b.style.top = c.y * E.scale + "px";
  b.addEventListener("pointerdown", (e) => { e.stopPropagation(); e.preventDefault(); if (e.button) return; const x = e.clientX, y = e.clientY, X = c.x, Y = c.y; let mv = 0; try { b.setPointerCapture(e.pointerId); } catch { /* 이미 뗌 */ } const m = (q) => { if (!mv && Math.hypot(q.clientX - x, q.clientY - y) < 4) return; mv = 1; c.x = Math.round(clamp(X + (q.clientX - x) / E.scale, 0, E.doc.w - 10)); c.y = Math.round(clamp(Y + (q.clientY - y) / E.scale, 0, E.doc.h - 10)); b.style.left = c.x * E.scale + "px"; b.style.top = c.y * E.scale + "px"; }; b.addEventListener("pointermove", m); b.addEventListener("pointerup", () => { b.removeEventListener("pointermove", m); if (mv && !tmp) commit(); if (tmp) return; at = c.id; if (w && w.k !== "new") w = null; overlay(); show(); $("pane").querySelector(`[data-cm="${c.id}"]`)?.scrollIntoView({ block: "nearest" }); }, { once: true }); }); return b; };
on("marks", (o) => { if (E.mode === "master" || !E.show.cms) return; for (const c of list()) o.push(pin(c, c.id === at)); if (w?.k === "new") o.push(pin(w, true, true)); });
let page = ""; on("slides", () => { const id = S().id; if (id === page) return; page = id; if (w) w = null; if (at && !list().some((c) => c.id === at)) at = null; });

const any = () => E.doc.slides.some((s) => s.cm?.length);
export const reviewTab = () => [
  G("cm", "메모", "comment", [L("comment", "새\n메모", add, null, { kt: "C", key: "Ctrl+Alt+M" }), L("delete", "삭제", () => at && drop(at), () => [{ t: "삭제", ic: "delete", off: !at, on: () => drop(at) }, { t: "이 슬라이드의 메모 모두 삭제", off: !list().length, on: () => dropAll([S()]) }, { t: "이 프레젠테이션의 메모 모두 삭제", off: !any(), on: () => dropAll(E.doc.slides) }], { kt: "D", off: () => !any() }), L("prev", "이전", () => step(-1), null, { kt: "V", off: () => !any() }), L("next", "다음", () => step(1), null, { kt: "N", off: () => !any() })]),
  G("cs", "표시", "comment", [C(CK("슬라이드에 메모 표시", (v) => { E.show.cms = v ? 1 : 0; overlay(); ui(); }, () => !!E.show.cms, { kt: "M" }), CK("메모 창", (v) => pane(v ? "cm" : null), () => E.pane === "cm", { kt: "P" }))]),
];
void draw;
