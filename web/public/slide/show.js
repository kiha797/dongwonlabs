// 슬라이드 쇼 탭: 쇼 설정 · 쇼 재구성(골라서 보여 주기) · 예행 연습
import { E, el, copyOf, commit, toast, ui, emit, M } from "./core.js";
import { win, field, check, radio, choose, text, colBtn } from "./ui.js";
import { finish } from "./text.js";
import { play, present } from "./present.js";

const titleOf = (s) => { const t = s.items.find((i) => i.ph === "title" && i.tx) || s.items.find((i) => i.tx && !M.isEmpty(i.tx)); return (t && !M.isEmpty(t.tx) ? M.plainText(t.tx).replace(/\s+/g, " ").trim() : "") || "제목 없음"; };
const say = (s, i) => `${i + (E.doc.first ?? 1)}. ${titleOf(s)}${s.hide ? " (숨김)" : ""}`, shows = () => E.doc.shows || [], row = (...k) => el("div", { class: "sw2" }, k), h3 = (t) => el("h3", {}, t);

/* ───────── 쇼 설정 ───────── */
export async function setup() {
  finish(); const o = copyOf(E.doc.show || {}), n = E.doc.slides.length, live = shows().filter((x) => x.ids.length), kind = (k, t) => radio("sk", t, (o.kind || "") === k, () => { o.kind = k; tune(); });
  const A = el("input", { class: "in", type: "number", min: 1, max: n, value: o.range?.[0] ?? 1, "aria-label": "시작 슬라이드" }), B = el("input", { class: "in", type: "number", min: 1, max: n, value: o.range?.[1] ?? n, "aria-label": "끝 슬라이드" }), sel = choose(live.map((x) => [x.id, x.name]), o.cust, null); sel.setAttribute("aria-label", "재구성한 쇼");
  let from = o.cust && live.some((x) => x.id === o.cust) ? "cust" : o.range ? "range" : "all"; const src = (k, t) => { const r = radio("sf", t, from === k, () => (from = k)); return r; }, rR = src("range", "시작"), rC = src("cust", "재구성한 쇼"), pick = (r) => () => { r.box.checked = true; from = r === rR ? "range" : "cust"; };
  for (const e of ["focus", "input"]) { A.addEventListener(e, pick(rR)); B.addEventListener(e, pick(rR)); sel.addEventListener(e, pick(rC)); } if (!live.length) { rC.box.disabled = sel.disabled = true; rC.style.opacity = 0.5; }
  const loop = check("<Esc> 키를 누를 때까지 계속 실행", o.loop, (v) => (o.loop = v)), noA = check("애니메이션 없이 보기", o.noAnim, (v) => (o.noAnim = v)), tune = () => { loop.box.disabled = o.kind === "kiosk"; if (o.kind === "kiosk") loop.box.checked = true; else loop.box.checked = !!o.loop; };
  const pen = el("span"), penB = () => pen.replaceChildren(colBtn(o.pen || "#FF0000", (v) => { o.pen = v || undefined; penB(); }, { title: "펜 색" })); penB(); tune();
  const ok = await win("쇼 설정", el("div", { class: "g2x setup" },
    el("div", {}, h3("보기 형식"), kind("", "발표자가 진행 (전체 화면)"), kind("browse", "개인이 보기 (창)"), kind("kiosk", "자동으로 진행 (전체 화면)"), h3("보기 옵션"), loop, noA, row(el("span", {}, "펜 색"), pen)),
    el("div", {}, h3("표시할 슬라이드"), src("all", "모두"), row(rR, A, el("span", {}, "끝"), B), row(rC, sel), h3("화면 전환"), radio("st", "수동", o.timings === 0, () => (o.timings = 0)), radio("st", "저장된 시간 사용", o.timings !== 0, () => delete o.timings))), undefined, { wide: 620 });
  if (!ok) return; delete o.range; delete o.cust; if (from === "range") { const f = (i) => Math.max(1, Math.min(n, Math.round(+i.value) || 1)), a = f(A), b = f(B); o.range = [Math.min(a, b), Math.max(a, b)]; } if (from === "cust" && sel.value) o.cust = sel.value; for (const k of Object.keys(o)) if (o[k] === undefined || o[k] === false || o[k] === "") delete o[k];
  if (Object.keys(o).length) E.doc.show = o; else delete E.doc.show; commit(); ui();
}

/* ───────── 쇼 재구성 ───────── */
async function edit(old) {
  const L = E.doc.slides, ids = [...(old?.ids || [])].filter((i) => L.some((s) => s.id === i)), nm = text(old?.name ?? `재구성한 쇼 ${shows().length + 1}`, null, { maxlength: 60, "aria-label": "쇼 이름" }); let at = -1; const left = el("div", { class: "lst" }), right = el("div", { class: "lst", role: "listbox", "aria-label": "재구성한 쇼에 있는 슬라이드" }), bt = (t, f) => el("button", { type: "button", class: "tb ln", onclick: () => { f(); draw(); } }, t);
  const boxes = L.map((s, i) => check(say(s, i), false)); left.append(...boxes); const draw = () => { right.replaceChildren(...ids.map((id, k) => { const i = L.findIndex((s) => s.id === id); return el("button", { type: "button", role: "option", "aria-selected": String(k === at), class: k === at ? "on" : "", onclick: () => { at = k; draw(); } }, `${k + 1}. ${titleOf(L[i])}`); })); right.children[at]?.focus({ preventScroll: true }); };
  const mv = (d) => () => { const j = at + d; if (at < 0 || j < 0 || j >= ids.length) return; [ids[at], ids[j]] = [ids[j], ids[at]]; at = j; }; draw();
  const r = await win("쇼 재구성하기", el("div", {}, field("슬라이드 쇼 이름", nm), el("div", { class: "pickl" }, el("div", {}, h3("프레젠테이션에 있는 슬라이드"), left), el("div", { class: "pkb" }, bt("추가 ›", () => { boxes.forEach((b, i) => { if (b.box.checked) { ids.push(L[i].id); b.box.checked = false; } }); at = -1; })), el("div", {}, h3("재구성한 쇼에 있는 슬라이드"), right), el("div", { class: "pkb" }, bt("위로", mv(-1)), bt("아래로", mv(1)), bt("제거", () => { if (at >= 0) ids.splice(at, 1); at = Math.min(at, ids.length - 1); })))),
    [["확인", () => { if (!ids.length) { toast("쇼에 넣을 슬라이드를 하나 이상 추가해 주세요."); return false; } return { id: old?.id || M.uid(), name: nm.value.trim() || "재구성한 쇼", ids }; }, "main"], ["취소", null]], { wide: 760 }); return r && r.ids ? r : null;
}
export async function manage() {
  finish(); let at = 0; const list = el("div", { class: "lst", role: "listbox", "aria-label": "재구성한 쇼" }), put = (l) => { if (l.length) E.doc.shows = l; else delete E.doc.shows; if (E.doc.show?.cust && !l.some((x) => x.id === E.doc.show.cust)) { delete E.doc.show.cust; if (!Object.keys(E.doc.show).length) delete E.doc.show; } commit(); ui(); draw(); };
  const need = [], bt = (t, f, any) => { const b = el("button", { type: "button", class: "tb ln", onclick: f }, t); if (!any) need.push(b); return b; }, draw = () => { const l = shows(); at = Math.max(0, Math.min(at, l.length - 1)); list.replaceChildren(...(l.length ? l.map((x, i) => el("button", { type: "button", role: "option", "aria-selected": String(i === at), class: i === at ? "on" : "", onclick: () => { at = i; draw(); } }, `${x.name} · ${x.ids.length}장`)) : [el("p", { class: "none" }, "아직 만든 쇼가 없어요. 「새로 만들기」를 눌러 보여 줄 슬라이드를 고르세요.")])); need.forEach((b) => (b.disabled = !l.length)); };
  const body = el("div", { class: "pickl one" }, list, el("div", { class: "pkb" }, bt("새로 만들기…", async () => { const r = await edit(); if (r) { put([...shows(), r]); at = shows().length - 1; draw(); } }, 1), bt("편집…", async () => { const x = shows()[at], r = x && (await edit(x)); if (r) put(shows().map((y) => (y.id === x.id ? r : y))); }), bt("제거", () => put(shows().filter((_, i) => i !== at))), bt("복사", () => { const x = shows()[at]; if (x) put([...shows(), { ...copyOf(x), id: M.uid(), name: x.name + " 복사본" }]); }))); draw();
  const r = await win("쇼 재구성", body, [["쇼 보기", () => shows()[at]?.id || false, "main"], ["닫기", null]], { wide: 560 }); if (typeof r === "string") play(0, { custom: r });
}
export const customMenu = () => [...shows().map((x) => ({ t: x.name, ic: "play-s", on: () => play(0, { custom: x.id }) })), ...(shows().length ? [null] : []), { t: "쇼 재구성…", ic: "custom-show", on: manage }];

/* ───────── 예행 연습 ───────── */
const mmss = (s) => { const n = Math.round(s); return `${n >= 60 ? Math.floor(n / 60) + "분 " : ""}${n % 60}초`; };
export function rehearse() {
  if (E.mode === "master") return toast("먼저 마스터 보기를 닫아 주세요.");
  present(0, { rehearse: async (times) => {
    const total = [...times.values()].reduce((a, b) => a + b, 0); if (!times.size || total < 0.2) return;
    if (!(await win("예행 연습", el("p", {}, `슬라이드 쇼에 걸린 시간은 ${mmss(total)}입니다. 새 슬라이드 시간을 저장할까요?`), [["예", true, "main"], ["아니요", null]]))) return;
    for (const s of E.doc.slides) if (times.has(s.id)) s.tr = { ...(s.tr || { k: "none" }), after: Math.max(0.1, Math.round(times.get(s.id) * 10) / 10) }; if (E.doc.show?.timings === 0) { delete E.doc.show.timings; if (!Object.keys(E.doc.show).length) delete E.doc.show; } commit(); emit("slides"); ui(); toast("슬라이드마다 걸린 시간을 저장했어요. 쇼를 시작하면 자동으로 넘어갑니다.");
  } });
}
