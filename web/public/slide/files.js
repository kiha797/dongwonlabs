// 파일: 새 발표 · 열기 · 저장 · 그림으로 저장 · 인쇄
import { ask, busy, pickFile, onDrop, offerDraft, fileSafe, stem, save, printHtml } from "/app/js/office.js";
import * as F from "/app/js/fonts.js";
import { E, el, M, S, $, wrap, fit, all, draft, resetHist, usedAssets, emit, toast, fail, chosen, on } from "./core.js";
import { renderSlide } from "./render.js";
import { finish } from "./text.js";
import { addImage } from "./ops.js";
import { forget, setView } from "./thumbs.js";
import { pos } from "./mouse.js";
import { win, field, check, choose, text } from "./ui.js";
import { DECKS } from "./decks.js";

const KEY = "slide", PP = "application/vnd.openxmlformats-officedocument.presentationml.presentation";
export const setName = (n) => { E.name = fileSafe(n, "새 발표"); const i = $("fname"); if (i) i.value = E.name; };
export function load(d, n, a = {}, first) {
  finish(); E.doc = M.upgrade(d); E.assets = a; E.cur = 0; E.sel.clear(); E.marks.clear(); E.cells = E.crop = E.inG = E.edit = E.tool = null; E.an.clear(); if (E.mode === "master") { E.mode = "normal"; document.body.classList.remove("master"); } forget(); resetHist(); setName(n); emit("status", ""); if (!first) draft.clean(); E.zoom = 0; document.querySelector(".note")?.remove(); setView("normal"); $("view").focus({ preventScroll: true });
}
const okToLeave = async () => !draft.dirty || (await ask("저장하지 않은 내용이 있어요", "지금 문서를 닫고 계속할까요? 저장하지 않은 내용은 사라져요."));
export const fresh = async (d) => { finish(); if (await okToLeave()) load(d ? d.make() : M.newDoc(), d ? d.name : "새 발표"); };
export const decks = () => [["빈 발표", null], ...DECKS.map((d) => [d.name, d])];
export async function newDialog() {
  let k = 0; const L = [{ name: "빈 발표", make: M.newDoc }, ...M.THEMES.slice(1).map((t) => ({ name: t.name, make: () => M.newDoc(t.id) })), ...DECKS], { thumb } = await import("./render.js"), g = el("div", { class: "kinds decks" }), box = L.map((d, i) => { const doc = d.make(), b = el("button", { type: "button", onclick: () => { k = i; mark(); }, ondblclick: () => b.closest("dialog").querySelector(".end .main").click() }, thumb(doc.slides[0], doc, {}, 142), d.name); return b; }), mark = () => box.forEach((b, i) => b.classList.toggle("on", i === k)); mark(); g.append(...box);
  if (await win("새 발표", g, [["만들기", true, "main"], ["취소", null]], { wide: 700 })) await fresh(k ? L[k] : null);
}
export async function choose1() { finish(); const f = await pickFile(".pptx,.ppsx,.potx,.pptm"); if (f) openFile(f); }
export async function openFile(f) {
  try {
    if (/^image\//.test(f.type)) return addImage(f); if (!(await okToLeave())) return;
    await busy("파일을 여는 중이에요…", async () => { const { readPptx } = await import("./pptx-in.js"), r = await readPptx(new Uint8Array(await f.arrayBuffer())); load(r.doc, stem(f.name), r.assets); if (r.lost.length) { const n = el("div", { class: "note", role: "status" }, el("span", {}, `여기서 보이지 않고, 새로 저장한 파일에도 들어가지 않는 것이 있어요: ${r.lost.join(", ")}. 원본 파일은 지우지 말고 그대로 두세요.`), el("button", { type: "button", class: "tb ln", onclick: () => n.remove() }, "확인")); $("rib").after(n); } });
  } catch (e) { fail(e, "파일을 열지 못했어요. 파일이 손상됐거나 지원하지 않는 형식이에요."); }
}
export const pptxBytes = async () => { const { writePptx } = await import("./pptx-out.js"); return writePptx(E.doc, usedAssets(), E.name); };
export async function savePptx() { finish(); try { await busy("저장하는 중이에요…", async () => save(new Blob([await pptxBytes()], { type: PP }), E.name + ".pptx")); draft.clean(); emit("status", "저장됨"); toast(`${E.name}.pptx 로 저장했어요. 내려받은 파일에서 확인하세요.`); } catch (e) { fail(e, "저장하지 못했어요. 다시 시도해 주세요."); } }
export async function saveAs() { let n = E.name; if (await win("다른 이름으로 저장", field("파일 이름", text(n, (v) => (n = v))), [["저장", true, "main"], ["취소", null]])) { setName(n); await savePptx(); } }

/* ───────── 그림으로 ───────── */
const faces = (l) => F.css(JSON.stringify(l) + E.doc.theme.font + (E.doc.theme.fontH || ""));
let cssT = null; const cssText = async () => (cssT ||= (await (await fetch("slide.css")).text()).split("/* 편집 화면 */")[0]);
export async function slidePng(s, k = 1.5) {
  const d = E.doc, n = renderSlide(s, d, E.assets); await Promise.all([...n.querySelectorAll("img")].map((i) => i.decode().catch(() => {}))); const x = new XMLSerializer().serializeToString(n), css = (await faces([s, d.master, M.layOf(d, s)])) + (await cssText()).replace(/</g, ""), img = new Image(); img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${d.w * k}" height="${d.h * k}" viewBox="0 0 ${d.w} ${d.h}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml"><style>${css}</style>${x}</div></foreignObject></svg>`); await img.decode(); await new Promise((r) => setTimeout(r, 60)); const c = el("canvas"); c.width = Math.round(d.w * k); c.height = Math.round(d.h * k); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); return c.toDataURL("image/png");
}
export async function savePng(every) {
  finish(); try { await busy("그림으로 바꾸는 중이에요…", async () => { const bin = (u) => Uint8Array.from(atob(u.split(",")[1]), (c) => c.charCodeAt(0)); if (!every) return save(new Blob([bin(await slidePng(S()))], { type: "image/png" }), `${E.name}_${E.cur + 1}.png`); const { pack } = await import("/app/js/pkg.js"), m = new Map(); for (const [i, s] of E.doc.slides.entries()) m.set(`${E.name}_${String(i + 1).padStart(2, "0")}.png`, bin(await slidePng(s))); save(new Blob([await pack(m)], { type: "application/zip" }), E.name + "_그림.zip"); }); } catch (e) { fail(e, "그림으로 저장하지 못했어요."); }
}

/* ───────── 인쇄 ─────────
   what: slides(전체 화면) · h1~h9(유인물) · notes(슬라이드 노트) · outline(개요) */
export const PO = { what: "slides", range: "all", from: "", hidden: true, color: "color", paper: "slide", land: false, frame: true };
export function printPages(o = PO) {
  const d = E.doc, nums = () => { const n = new Set(); for (const p of o.from.split(",")) { const m = /^\s*(\d+)\s*(?:-\s*(\d+))?\s*$/.exec(p); if (m) for (let i = +m[1]; i <= Math.min(+(m[2] || m[1]), 9999); i++) n.add(i); } return n; }, list = d.slides.filter((s, i) => (o.range === "cur" ? s === S() : o.range === "sel" ? chosen().includes(s) : o.range === "some" ? nums().has(i + 1) : true) && (o.hidden || !s.hide || o.range === "cur"));
  const a4 = o.what !== "slides" || o.paper === "a4", land = o.what === "slides" ? d.w >= d.h : /^h/.test(o.what) && o.land, W = a4 ? (land ? 1123 : 794) : d.w, H = a4 ? (land ? 794 : 1123) : d.h, day = M.dateText("ymd"), pages = [];
  const pic = (s, w, h) => { const k = Math.min(w / d.w, h / d.h), b = el("div", { class: "pp", style: `width:${(d.w * k).toFixed(2)}px;height:${(d.h * k).toFixed(2)}px` + (o.frame && a4 ? ";outline:1px solid #333" : "") }), e = renderSlide(s, d, E.assets); e.style.transform = `scale(${k})`; e.style.transformOrigin = "0 0"; b.append(e); return b; }, page = (cls, ...k) => { const p = el("div", { class: "page " + cls, style: `width:${W}px;${cls === "np" ? "min-height" : "height"}:${H}px` }, k); pages.push(p); return p; };
  if (o.what === "slides") for (const s of list) page("sp", pic(s, a4 ? W - 60 : W, a4 ? H - 60 : H));
  else if (o.what === "notes") for (const s of list) page("np", el("div", { class: "ph" }, el("span", {}, ""), el("span", {}, day)), pic(s, W - 200, 470), el("div", { class: "nt" }, s.notes || ""), el("div", { class: "pf" }, String(d.slides.indexOf(s) + (d.first ?? 1))));
  else if (o.what === "outline") { const box = el("div", { class: "ot" }); for (const s of list) { const t = s.items.find((i) => i.ph === "title" && i.tx), b = s.items.filter((i) => i.ph && i.ph !== "title" && !M.HF.has(i.ph) && i.tx && !M.isEmpty(i.tx)); box.append(el("div", { class: "os" }, el("b", {}, String(d.slides.indexOf(s) + (d.first ?? 1))), el("div", {}, el("h3", {}, t ? M.plainText(t.tx).replace(/[\n\v]/g, " ") : ""), b.flatMap((i) => i.tx.p.map((p) => el("p", { style: `padding-left:${(p.lv || 0) * 18}px` }, "• " + p.r.map((r) => r.t).join(""))))))); } page("np", box); }
  else { const n = +o.what.slice(1), [c, r] = { 1: [1, 1], 2: [1, 2], 3: [1, 3], 4: [2, 2], 6: [2, 3], 9: [3, 3] }[n], [C, R] = land && n > 1 && n !== 3 ? [r, c] : [c, r]; for (let i = 0; i < list.length; i += n) { const g = el("div", { class: "hg", style: `grid-template:repeat(${R},1fr)/repeat(${n === 3 ? 2 : C},1fr)` }); for (const s of list.slice(i, i + n)) { g.append(el("div", {}, pic(s, n === 3 ? (W - 130) / 2 : (W - 80) / C - 20, (H - 130) / R - 24))); if (n === 3) g.append(el("div", { class: "ln" }, Array.from({ length: 7 }, () => el("i")))); } page("hp", el("div", { class: "ph" }, el("span"), el("span", {}, day)), g, el("div", { class: "pf" }, String(i / n + 1))); } }
  return { pages, W, H, a4, n: list.length };
}
const PCSS = (o, W, H) => `@page{size:${W}px ${H}px;margin:0}body{margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact;font-family:Pretendard,"맑은 고딕",sans-serif;color:#000;background:#fff}.page{box-sizing:border-box;position:relative;overflow:hidden;break-after:page;background:#fff}.page:last-child{break-after:auto}.sp{display:flex;align-items:center;justify-content:center}.pp{position:relative;overflow:hidden;flex:none}.hp,.np{padding:28px 40px;display:flex;flex-direction:column}.ph,.pf{display:flex;justify-content:space-between;font-size:12px;height:22px;flex:none}.pf{justify-content:flex-end;align-items:flex-end;margin-top:auto}.hg{flex:1;display:grid;min-height:0}.hg>div{display:flex;align-items:center;justify-content:center}.hg .ln{flex-direction:column;align-items:stretch;justify-content:center;gap:0;padding:0 0 0 24px}.ln i{border-bottom:1px solid #555;height:30px}.np .pp{margin:14px auto 0}.nt{margin:26px 60px 20px;font-size:16px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}.os{display:flex;gap:14px;margin-bottom:16px;break-inside:avoid}.os b{width:26px;text-align:right}.os h3{margin:0 0 6px;font-size:17px}.os p{margin:0 0 3px;font-size:14px;line-height:1.45}${o.color === "gray" ? ".page{filter:grayscale(1)}" : o.color === "bw" ? ".page{filter:grayscale(1) contrast(8)}" : ""}`;
export async function printNow(o = PO) { const r = printPages(o); if (!r.pages.length) return toast("인쇄할 슬라이드가 없어요. 범위를 확인해 주세요."), false; const box = el("div"); box.append(...r.pages); await printHtml((await faces([E.doc.slides, E.doc.master, E.doc.layouts])) + (await cssText()) + PCSS(o, r.W, r.H), box.innerHTML, E.name); }
export async function printDialog() {
  finish(); let at = 0; const pv = el("div", { class: "pv" }), css = (await cssText()) + "", o = PO, show = () => {
    const r = printPages(o); at = Math.max(0, Math.min(at, r.pages.length - 1)); const p = r.pages[at], k = Math.min(400 / r.W, 380 / r.H), host = el("div", { style: `width:${r.W * k}px;height:${r.H * k}px;overflow:hidden;box-shadow:0 2px 14px rgba(42,33,30,.2);background:#fff` }), sh = host.attachShadow({ mode: "open" }); if (p) { const st = document.createElement("style"); st.textContent = css + PCSS(o, r.W, r.H).replace(/@page\{[^}]*\}/, "").replace("body{", ".page{"); p.style.transform = `scale(${k})`; p.style.transformOrigin = "0 0"; sh.append(st, p); }
    const b = (t, d, off) => el("button", { type: "button", class: "tb ln", disabled: off, "aria-label": t, onclick: () => { at += d; show(); } }, d < 0 ? "‹" : "›"); pv.replaceChildren(p ? host : el("p", {}, "인쇄할 슬라이드가 없어요."), el("div", { style: "display:flex;align-items:center;gap:10px" }, b("이전 쪽", -1, at < 1), el("span", { class: "pc" }, `${r.pages.length ? at + 1 : 0} / ${r.pages.length}`), b("다음 쪽", 1, at >= r.pages.length - 1))); some.hidden = o.range !== "some"; paper.hidden = o.what !== "slides"; side.hidden = !/^h/.test(o.what); frame.hidden = o.what === "slides" && o.paper !== "a4";
  }, set = (k) => (v) => { o[k] = v; at = 0; show(); }, some = field("슬라이드 번호", text(o.from, set("from"), { placeholder: "예: 1,3,5-8" })), paper = field("용지", choose([["slide", "슬라이드 크기 그대로 (PDF 로 저장할 때)"], ["a4", "A4"]], o.paper, set("paper"))), side = field("방향", choose([["0", "세로"], ["1", "가로"]], o.land ? "1" : "0", (v) => set("land")(v === "1"))), frame = check("슬라이드 테두리", o.frame, set("frame"));
  some.querySelector("input").addEventListener("input", (e) => set("from")(e.target.value)); if (chosen().length < 2 && o.range === "sel") o.range = "all";
  const body = el("div", { class: "prt" }, el("div", {}, field("인쇄할 슬라이드", choose([["all", "모든 슬라이드"], ["sel", "선택한 슬라이드"], ["cur", "현재 슬라이드"], ["some", "사용자 지정 범위"]], o.range, set("range"))), some, field("인쇄 모양", choose([["slides", "전체 페이지 슬라이드"], ["notes", "슬라이드 노트"], ["outline", "개요"], ["h1", "유인물 · 한 쪽에 1장"], ["h2", "유인물 · 2장"], ["h3", "유인물 · 3장 (메모 줄)"], ["h4", "유인물 · 4장"], ["h6", "유인물 · 6장"], ["h9", "유인물 · 9장"]], o.what, set("what"))), paper, side, field("색", choose([["color", "컬러"], ["gray", "회색조"], ["bw", "흑백"]], o.color, set("color"))), frame, check("숨긴 슬라이드 인쇄", o.hidden, set("hidden"))), pv); show();
  await win("인쇄", body, [["인쇄 · PDF 로 저장", () => printNow(o), "main"], ["취소", null]], { wide: 760 });
}

/* ───────── 처음 켤 때 ───────── */
export function boot() {
  onDrop(document.body, (l, e) => { const im = l.filter((f) => /^image\//.test(f.type)); if (im.length) im.forEach((f) => addImage(f, wrap.contains(e.target) ? pos(e) : null)); else if (l[0]) openFile(l[0]); });
  load(M.newDoc(), "새 발표", {}, true); offerDraft(KEY, $("rib"), (d) => { load(d.doc, d.name, d.assets, true); draft.touch(); });
}
void fit; void all; void on;
