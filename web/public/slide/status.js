// 제목 줄과 상태 줄
import { E, el, $, ico, on, pages, undo, redoIt, canUndo, canRedo, setZoom, phone, ui, draft, r1 } from "./core.js";
import { savePptx, setName } from "./files.js";
import { setView, toggleNotes, sorterZoom } from "./thumbs.js";
import { zoomDialog } from "./dialogs.js";

const B = (cls, ic, t, fn) => { const b = el("button", { type: "button", class: cls, title: t, "aria-label": t.replace(/ \(.*/, ""), onclick: fn }); b.innerHTML = ico(ic); b.addEventListener("pointerdown", (e) => e.preventDefault()); return b; };
export function bars({ play, reading }) {
  /* 제목 줄 */
  const st = el("span", { class: "st" }), nm = el("input", { class: "nm", id: "fname", value: E.name, "aria-label": "파일 이름", spellcheck: "false", onchange: () => { setName(nm.value); draft.touch(); }, onkeydown: (e) => { e.stopPropagation(); if (e.key === "Enter" || e.key === "Escape") { if (e.key === "Escape") nm.value = E.name; nm.blur(); $("view").focus(); } } }), un = B("q", "undo", "실행 취소 (Ctrl+Z)", undo), re = B("q", "redo", "다시 실행 (Ctrl+Y)", redoIt);
  $("title").append(B("q", "save", "저장 (Ctrl+S)", savePptx), un, re, B("q", "play-s", "처음부터 발표 (F5)", () => play(0)), el("div", { class: "fname" }, nm, el("b", {}, ".pptx"), st), el("span", { class: "prog" }, el("img", { src: "/img/apps/slide.svg", alt: "" }), "모찌슬라이드"));
  on("status", (t) => { st.textContent = t; }); const uno = () => { un.disabled = !canUndo(); re.disabled = !canRedo(); }; on("change", uno); on("ui", uno); on("slides", uno); uno();
  /* 상태 줄 */
  const cnt = el("span", { class: "cnt" }), V = [["normal", "view-normal", "기본"], ["sorter", "view-sorter", "여러 슬라이드"], ["read", "view-reading", "읽기용 보기"], ["show", "view-show", "슬라이드 쇼 (Shift+F5)"]], nb = B("nb", "notes", "슬라이드 노트", () => { if (!["normal", "outline"].includes(E.view)) setView("normal"); toggleNotes(); }), vb = V.map(([k, ic, t]) => { const b = B(k === "read" ? "hm" : "", ic, t, () => (k === "show" ? play(E.cur) : k === "read" ? reading() : setView(k))); b.dataset.v = k; return b; });
  nb.append(el("span", {}, "노트")); const pct = el("button", { type: "button", class: "pct", title: "확대/축소", onclick: () => (E.view === "sorter" ? null : zoomDialog()) }), rng = el("input", { type: "range", min: 0, max: 100, step: 1, "aria-label": "확대/축소", oninput: () => { const z = fromR(+rng.value); E.view === "sorter" ? (sorterZoom(z * 100), say()) : setZoom(z); } });
  // 막대 가운데 = 100%, 왼쪽 끝 10%, 오른쪽 끝 400%
  const fromR = (v) => (v <= 50 ? 0.1 + (0.9 * v) / 50 : 1 + (3 * (v - 50)) / 50), toR = (z) => (z <= 1 ? ((z - 0.1) / 0.9) * 50 : 50 + ((z - 1) / 3) * 50), z = () => (E.view === "sorter" ? sorterZoom() / 100 : E.scale), step = (d) => () => { const n = Math.round((z() + d * 0.1) * 10) / 10; E.view === "sorter" ? (sorterZoom(n * 100), say()) : setZoom(Math.max(0.1, n)); };
  $("stat").append(cnt, el("span", { class: "r" }, nb, ...vb, el("i", { class: "vl" }), B("hm", "minus", "축소", step(-1)), rng, B("hm", "plus", "확대", step(1)), pct, B("", "fit", "슬라이드를 창에 맞춤", () => setZoom(0))));
  const say = () => { pct.textContent = Math.round(z() * 100) + "%"; rng.value = toR(z()); }, count = () => { cnt.textContent = E.mode === "master" ? (E.cur ? "레이아웃 " + E.cur + "/" + E.doc.layouts.length : "슬라이드 마스터") : `슬라이드 ${E.cur + 1}/${pages().length}`; }, view = () => { for (const b of vb) b.setAttribute("aria-pressed", String(b.dataset.v === E.view || (b.dataset.v === "normal" && E.view === "outline"))); nb.setAttribute("aria-pressed", String(phone() ? $("mid").classList.contains("shownotes") : !$("notes").hidden)); };
  on("zoom", say); on("count", () => { count(); view(); }); on("ui", view); count(); say(); view(); void ui; void r1;
}
