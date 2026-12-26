// 전환 탭 · 애니메이션 탭: 무엇을 고를 수 있는지와 미리 보기
import { E, el, S, $, ico, picked, units, chosen, commit, overlay, ui, on, emit, toast, wrap, copyOf, clamp } from "./core.js";
import { L, S as SM, C, FD, CK, G, GAL, N, tile } from "./ribbon.js";
import { CLS, FX, PATHS, pathOf, TR, trOf, fxOf, optsOf, numbers, steps } from "./fx.js";
import { transit, scaleD } from "./play.js";
import { stagePage } from "./present.js";
import { renderSlide } from "./render.js";
import { finish } from "./text.js";
import { closeMenus, colors } from "./ui.js";
import * as M from "./model.js";

/* ───────── 편집 화면 위에서 미리 보기 ───────── */
let demo = null; const stop = () => { demo?.end(); demo = null; };
function screen() { stop(); const pg = el("div", { style: `position:absolute;left:0;top:0;width:${E.doc.w}px;height:${E.doc.h}px;transform-origin:0 0;transform:scale(${E.scale});overflow:hidden` }), v = el("div", { class: "pvw", onpointerdown: (e) => { e.stopPropagation(); stop(); } }, pg); wrap.append(v); let dead = 0; const me = { pg, get dead() { return dead; }, end: () => { dead = 1; v.remove(); } }; demo = me; return me; }
const put = (n) => { n.style.position = "absolute"; n.style.left = n.style.top = "0"; return n; };
export function previewTr() {
  finish(); const t = trOf(S()); if (t.k === "none") return; const m = screen(), i = E.cur, a = i > 0 ? put(renderSlide(E.doc.slides[i - 1], E.doc, E.assets)) : put(el("div", { style: `width:${E.doc.w}px;height:${E.doc.h}px;background:#000` })), z = put(renderSlide(S(), E.doc, E.assets)); m.pg.append(a, z);
  transit(a, z, { ...t, d: t.d ?? TR[t.k][2] }, m.pg, E.doc.w, E.doc.h).done.then(() => { if (demo === m) stop(); });
}
export async function preview(only) {
  finish(); const s = S(), one = Array.isArray(only) ? only : null, src = one ? { ...s, an: s.an.filter((a) => one.includes(a.id)).map((a) => ({ ...a, st: "with", delay: 0 })) } : s; if (!src.an?.length) return toast("이 슬라이드에는 애니메이션이 없어요."); const m = screen(), p = stagePage(src, E.doc, E.assets); m.pg.append(put(p.n));
  for (let i = 0; i < p.L.length && !m.dead; i++) { await new Promise((r) => setTimeout(r, i ? 250 : 120)); if (m.dead) return; await Promise.allSettled(p.play(i).map((x) => x.finished)); } await new Promise((r) => setTimeout(r, 350)); if (demo === m) stop();
}
for (const k of ["slides", "mode", "view", "tool"]) on(k, stop);

/* ───────── 전환 ───────── */
const has = (x) => x && x !== true, setTr = (o, key) => { for (const s of chosen()) { const t = { ...(s.tr || { k: "none" }), ...o }; for (const k of Object.keys(t)) if (t[k] === undefined) delete t[k]; s.tr = t; } commit(key); emit("slides"); ui(); };
const pickTr = (k) => { const t = TR[k]; setTr({ k, o: t[4] || undefined, d: k === "none" ? undefined : t[2] }); previewTr(); }, trTile = ([k, t]) => ({ t: t[0], k, html: ico(t[1]), on: () => pickTr(k) });
const SETS = [["은은한 효과", ["none", "morph", "fade", "push", "wipe", "split", "reveal", "bars", "shape", "uncover", "cover", "flash"]], ["화려한 효과", ["dissolve", "checker", "blinds", "clock", "flip", "gallery", "cube", "doors", "zoom"]], ["움직이는 효과", ["pan", "window"]]], cur = () => trOf(S());
export const transTab = () => [
  G("prev", "미리 보기", "preview", [L("preview", "미리\n보기", previewTr, null, { kt: "P", off: () => cur().k === "none" })]),
  G("trs", "이 슬라이드에 적용할 화면 전환", "tr-fade", [GAL(() => Object.entries(TR).map(trTile), () => cur().k, () => SETS.flatMap(([t, l]) => [t, el("div", { class: "pgal", style: "width:min(560px,92vw)" }, l.filter((k) => TR[k]).map((k) => tile(trTile([k, TR[k]]))))]), 560, { t: "화면 전환" }), L("effect-opt", "효과\n옵션", null, () => { const c = cur(); return (TR[c.k][3] || []).map(([o, t]) => ({ t, check: (c.o || "") === o, on: () => { setTr({ o: o || undefined }); previewTr(); } })); }, { kt: "O", off: () => !TR[cur().k][3] })]),
  G("trt", "타이밍", "timing", [C(N("기간", (v) => setTr({ d: v }, "trd"), () => (cur().k === "none" ? null : cur().d ?? TR[cur().k][2]), { unit: "초", step: 0.25, min: 0.01, max: 59, kt: "E" }), SM("copy", "모두 적용", () => { const t = copyOf(S().tr || { k: "none" }); for (const s of E.doc.slides) s.tr = copyOf(t); commit(); emit("slides"); toast("모든 슬라이드에 같은 전환을 적용했어요."); }, null, { kt: "L" })), C(CK("마우스를 클릭할 때", (v) => setTr({ click: v ? undefined : 0 }), () => S().tr?.click !== 0, { kt: "M" }), CK("다음 시간 후", (v) => setTr({ after: v ? 5 : undefined }), () => S().tr?.after != null, { kt: "F" })), C(N("시간", (v) => setTr({ after: v }, "tra"), () => S().tr?.after ?? null, { unit: "초", step: 1, min: 0, max: 3600, dv: 0 }))]),
];

/* ───────── 애니메이션 ───────── */
const IDS = () => new Set(units().map((u) => u.k)), mine = () => { const k = IDS(), l = S().an || []; return E.an.size ? l.filter((a) => E.an.has(a.id)) : l.filter((a) => k.has(a.it)); }, one = () => mine()[0];
const save = (key) => { const s = S(); if (!s.an?.length) delete s.an; commit(key); overlay(); emit("slides"); ui(); };
export function add(cls, fx, more) {
  finish(); const U = units(); if (!U.length) return toast("먼저 움직일 개체를 골라 주세요."); if (/^(fill|line)color$/.test(fx) && !picked().some((i) => /^(shape|text|line)$/.test(i.type))) return toast("색 효과는 도형과 선에만 넣을 수 있어요."); const s = S(), d = FX[cls][fx], ids = []; s.an ||= [];
  U.forEach((u, i) => { const a = { id: M.uid(), it: u.k, cls, fx, ...(d[4] ? { o: d[4] } : {}), st: i ? "with" : "click", d: d[2] }; ids.push(a.id); const at = s.an.findIndex((x) => x.it === u.k); if (more || at < 0) s.an.push(a); else { a.st = s.an[at].st; if (s.an[at].delay) a.delay = s.an[at].delay; s.an = s.an.filter((x, k) => k === at || x.it !== u.k); s.an[s.an.findIndex((x) => x.it === u.k)] = a; } });
  E.an = new Set(ids); save(); preview(ids);
}
export const drop = (ids) => { const s = S(); s.an = (s.an || []).filter((a) => !ids.includes(a.id)); E.an.clear(); save(); }, dropMine = () => drop(mine().map((a) => a.id));
const edit = (o, key) => { for (const a of mine()) for (const [k, v] of Object.entries(o)) v === undefined ? delete a[k] : (a[k] = v); save(key); };
export const move = (d) => { const l = S().an, a = one(); if (!a) return; const i = l.indexOf(a), j = clamp(i + d, 0, l.length - 1); if (i === j) return; l.splice(i, 1); l.splice(j, 0, a); E.an = new Set([a.id]); save(); };
export const pick = (id, plus) => { if (!plus) E.an.clear(); E.an.has(id) ? E.an.delete(id) : E.an.add(id); const s = S(), keys = new Set((s.an || []).filter((a) => E.an.has(a.id)).map((a) => a.it)); E.sel = new Set(s.items.filter((i) => keys.has(i.id) || (i.g && keys.has("g:" + i.g))).map((i) => i.id)); E.cells = null; overlay(); ui(); };
const NONE = { t: "없음", k: "none", html: ico("an-none"), on: dropMine }, KINDS = CLS, fxTile = (cls, more) => ([k, d]) => ({ t: d[0], k: cls + k, cls: cls, html: ico(d[1]), on: () => add(cls, k, more) });
const fxMenu = (more) => () => [...(more ? [] : [el("div", { class: "pgal" }, tile(NONE))]), ...KINDS.flatMap(([c, t]) => [t, el("div", { class: "pgal", style: "width:min(500px,92vw)" }, Object.entries(FX[c]).map((x) => tile(fxTile(c, more)(x))))])];
const optMenu = () => { const a = one(), l = optsOf(a), it = S().items.find((i) => i.id === a.it), many = it?.tx && it.tx.p.filter((p) => p.r.some((r) => r.t)).length > 1; return [...(l === "color" ? ["효과 색", ...colors((c) => { if (!c) return; edit({ o: c }); preview(mine().map((x) => x.id)); }, { now: a.o })] : []), ...(Array.isArray(l) ? ["방향 · 모양", ...l.map(([o, t]) => ({ t, check: a.o === o && !a.path, on: () => { edit({ o, path: undefined }); preview(mine().map((x) => x.id)); } }))] : []), ...(many && !/color$/.test(a.fx) ? ["시퀀스", { t: "하나의 개체로", check: a.by !== "p", on: () => edit({ by: undefined }) }, { t: "단락별로", check: a.by === "p", on: () => edit({ by: "p" }) }] : [])]; };
const noA = () => !mine().length, noP = () => !picked().length;
export const animTab = () => [
  G("prev", "미리 보기", "preview", [L("preview", "미리\n보기", () => preview(), null, { kt: "P", off: () => !S().an?.length })]),
  G("ans", "애니메이션", "an-fade", [GAL(() => [NONE, ...KINDS.flatMap(([c]) => Object.entries(FX[c]).map(fxTile(c)))], () => { const a = one(); return a ? a.cls + a.fx : "none"; }, fxMenu(false), 520, { t: "애니메이션" }), L("effect-opt", "효과\n옵션", null, optMenu, { kt: "O", off: () => { const a = one(); return !a || !optMenu().length; } })]),
  G("adv", "고급 애니메이션", "anim-pane", [L("element", "애니메이션\n추가", null, fxMenu(true), { kt: "AA", mcls: "fxp", off: noP }), C(SM("anim-pane", "애니메이션 창", () => emit("pane", "anim", true), null, { kt: "C", st: () => E.pane === "anim" }))]),
  G("ant", "타이밍", "timing", [C(FD("시작", [["click", "클릭할 때"], ["with", "이전 효과와 함께"], ["after", "이전 효과 다음에"]], (v) => edit({ st: v }), () => one()?.st || "click", { kt: "S" }), N("기간", (v) => edit({ d: v }, "and"), () => (one() ? one().d ?? 0.5 : null), { unit: "초", step: 0.25, min: 0, max: 59, kt: "D" }), N("지연", (v) => edit({ delay: v || undefined }, "anl"), () => (one() ? one().delay || 0 : null), { unit: "초", step: 0.25, min: 0, max: 59, kt: "Y" })), C(SM("up", "앞으로 이동", () => move(-1), null, { kt: "E", off: noA }), SM("down", "뒤로 이동", () => move(1), null, { kt: "L", off: noA }), SM("delete", "효과 제거", dropMine, null, { kt: "R", off: noA }))]),
];
// 애니메이션 탭이나 창이 열려 있으면 개체 옆에 순서 번호를 보여 준다
on("marks", (o, frame) => { void frame; if ((E.tab !== "anim" && E.pane !== "anim") || E.mode === "master") return; const s = S(), n = numbers(s), used = {}; for (const a of s.an || []) { const l = s.items.filter((i) => i.id === a.it || "g:" + i.g === a.it); if (!l.length) continue; const x = Math.min(...l.map((i) => i.x)), y = Math.min(...l.map((i) => i.y)), k = (used[a.it] = (used[a.it] || 0) + 1) - 1, b = el("button", { type: "button", class: "ann " + a.cls + (E.an.has(a.id) ? " on" : ""), "aria-label": `애니메이션 ${n.get(a.id)}: ${fxOf(a)[0]}`, onpointerdown: (e) => { e.stopPropagation(); e.preventDefault(); E.focusList = false; pick(a.id, e.ctrlKey || e.shiftKey); $("view").focus({ preventScroll: true }); } }, String(n.get(a.id))); b.style.left = Math.max(0, x * E.scale) - 22 + "px"; b.style.top = Math.max(0, y * E.scale) + k * 19 + "px"; o.push(b); } });
/* 이동 경로: 개체 가운데에서 시작하는 선을 보여 주고, 곧은 경로는 끝점을 끌어 고친다 */
const NS = "http://www.w3.org/2000/svg", node = (t, o) => { const n = document.createElementNS(NS, t); for (const [k, v] of Object.entries(o)) n.setAttribute(k, v); return n; };
on("marks", (o) => {
  if ((E.tab !== "anim" && E.pane !== "anim") || E.mode === "master") return; const s = S(), k = E.scale, W = E.doc.w, H = E.doc.h;
  for (const a of (s.an || []).filter((x) => x.cls === "path")) {
    const l = s.items.filter((i) => i.id === a.it || "g:" + i.g === a.it); if (!l.length) continue; const x = Math.min(...l.map((i) => i.x)), y = Math.min(...l.map((i) => i.y)), cx = ((x + Math.max(...l.map((i) => i.x + i.w))) / 2) * k, cy = ((y + Math.max(...l.map((i) => i.y + i.h))) / 2) * k, on = E.an.has(a.id);
    const sv = node("svg", { class: "mpath" + (on ? " on" : "") }), g = node("g", { transform: `translate(${cx} ${cy})` }), p = node("path", { d: scaleD(pathOf(a), W * k, H * k) }); sv.append(g); g.append(p); const n = p.getTotalLength(), z = p.getPointAtLength(n), shut = /[Zz]\s*$/.test(pathOf(a)); g.append(node("circle", { cx: 0, cy: 0, r: 4.5, class: "a" }));
    if (!shut) { const q = p.getPointAtLength(Math.max(0, n - 6)), r = (Math.atan2(z.y - q.y, z.x - q.x) * 180) / Math.PI; g.append(node("path", { d: "M0 0L-10 -5V5z", class: "z", transform: `translate(${z.x} ${z.y}) rotate(${r})` })); } o.push(sv);
    if (on && a.fx === "line" && E.an.size === 1) { const h = el("div", { class: "h mpe", title: "끌어서 도착할 자리를 정하세요" }); h.style.left = cx + z.x + "px"; h.style.top = cy + z.y + "px"; h.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); const X = e.clientX, Y = e.clientY, r = (v) => +v.toFixed(5), mv = (m) => { let dx = z.x + m.clientX - X, dy = z.y + m.clientY - Y; if (m.shiftKey) Math.abs(dx) > Math.abs(dy) ? (dy = 0) : (dx = 0); a.path = `M 0 0 L ${r(dx / k / W)} ${r(dy / k / H)}`; overlay(); }, up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); if (a.path) save(); }; addEventListener("pointermove", mv); addEventListener("pointerup", up); }); o.push(h); }
  }
});
void PATHS;
on("ui", () => { if (E.an.size) { const k = new Set((S().an || []).filter((a) => IDS().has(a.it)).map((a) => a.id)); for (const i of E.an) if (!k.has(i)) E.an.delete(i); } });
void has; void steps; void closeMenus;
