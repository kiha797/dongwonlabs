// 화면 부품: 펼침 메뉴 · 색 판 · 물음 창 · 숫자 칸 · 도형 판
import { E, el, fail, ico, safe, view, emit } from "./core.js";
import { palette, STD, col } from "./color.js";
import { gradCss } from "./render.js";
import { SHAPES, SHAPE_SETS, LINES } from "./shapes.js";

export const refocus = () => { if (document.querySelector("dialog[open],#show")) return; const a = document.activeElement; if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.closest("#pane,.float,#title,#npage")) return; if (E.edit) return emit("caret"); if (!E.focusList) view.focus({ preventScroll: true }); emit("ready"); };

/* ───────── 펼침 메뉴 ───────── */
// items: { t, on, key, ic, sub, check, off } · null(줄) · "글"(작은 제목) · DOM
let layers = [];
const away = (e) => { if (!layers.some((l) => l.m.contains(e.target) || l.from?.contains?.(e.target))) closeMenus(); };
const keys = (e) => {
  const top = layers.at(-1); if (!top) return;
  if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); layers.length > 1 ? closeMenus(layers.length - 1) : (closeMenus(), refocus()); return; }
  if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName) && top.m.contains(e.target) && !/^Arrow(Up|Down)$/.test(e.key)) return; const l = [...top.m.querySelectorAll("button:not(:disabled),input,select")], i = l.indexOf(document.activeElement);
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); e.stopPropagation(); l.at((i + (e.key === "ArrowDown" ? 1 : -1) + l.length) % l.length)?.focus(); }
  else if (e.key === "ArrowRight" && document.activeElement?.dataset?.sub) { e.preventDefault(); e.stopPropagation(); document.activeElement.click(); }
  else if (e.key === "ArrowLeft" && layers.length > 1) { e.preventDefault(); e.stopPropagation(); closeMenus(layers.length - 1); } else if (/^(Enter| )$/.test(e.key) && i >= 0) e.stopPropagation(); else if (e.key.length === 1) e.stopPropagation();
};
export const menuOpen = () => layers.length > 0;
export function closeMenus(from = 0) { for (const l of layers.splice(from)) { l.m.remove(); l.from?.removeAttribute?.("data-open"); } if (!layers.length) { removeEventListener("pointerdown", away, true); removeEventListener("keydown", keys, true); } }
export function pop(anchor, items, { cls = "", side = false, host } = {}) {
  const at = side ? layers.findIndex((l) => l.m.contains(anchor)) + 1 : 0, was = !side && layers[0]?.from === anchor && anchor.nodeType; closeMenus(at); if (was) return null;
  const m = el("div", { class: "cmenu " + cls, role: "menu" });
  for (const i of typeof items === "function" ? items() : items) {
    if (i === null) m.append(el("hr")); else if (i === undefined || i === false) continue; else if (typeof i === "string") m.append(el("small", { class: "mh" }, i)); else if (i.nodeType) m.append(i);
    else {
      const b = el("button", { type: "button", role: i.check == null ? "menuitem" : "menuitemcheckbox", "aria-checked": i.check == null ? null : String(!!i.check), disabled: i.off, title: i.tip }); const g = el("i", { class: "mi" }); g.innerHTML = i.check ? ico("check") : i.ic ? ico(i.ic) : i.html || ""; b.append(g, el("span", {}, i.t)); if (i.key) b.append(el("kbd", {}, i.key));
      if (i.sub) { b.dataset.sub = 1; b.append(el("em", {}, "›")); const open = () => pop(b, i.sub, { side: true, cls: i.cls, host }); b.addEventListener("click", open); let t; b.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") t = setTimeout(open, 180); }); b.addEventListener("pointerleave", () => clearTimeout(t)); }
      else { b.addEventListener("click", () => { closeMenus(); safe(async () => { await i.on?.(); refocus(); })(); }); b.addEventListener("pointerenter", () => closeMenus(at + 1)); }
      m.append(b);
    }
  }
  m.addEventListener("pointerdown", (e) => { if (!/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) e.preventDefault(); }); m.addEventListener("contextmenu", (e) => e.preventDefault());
  (host || anchor.closest?.("dialog") || document.body).append(m); const r = anchor.getBoundingClientRect?.() || { left: anchor.x, right: anchor.x, top: anchor.y, bottom: anchor.y }, w = m.offsetWidth, h = m.offsetHeight;
  if (side) { m.style.left = (r.right + w + 4 > innerWidth ? Math.max(4, r.left - w + 4) : r.right - 2) + "px"; m.style.top = Math.max(4, Math.min(r.top - 6, innerHeight - h - 6)) + "px"; }
  else { m.style.left = Math.max(4, Math.min(r.left, innerWidth - w - 6)) + "px"; m.style.top = (r.bottom + h + 6 > innerHeight ? (r.top - h - 3 > 4 ? r.top - h - 3 : Math.max(4, innerHeight - h - 6)) : r.bottom + 2) + "px"; }
  if (!layers.length) { addEventListener("pointerdown", away, true); addEventListener("keydown", keys, true); }
  anchor.setAttribute?.("data-open", ""); layers.push({ m, from: anchor }); return m;
}

/* ───────── 색 ───────── */
const recent = [], NAME = { "t:bg": 1 }; void NAME;
export function colors(done, { none, now, more } = {}) {
  const go = (v) => { closeMenus(); if (v && !/^t:/.test(v) && !STD.some((s) => s[0] === v)) { recent.unshift(v); recent.splice(0, recent.length, ...new Set(recent.slice(0, 10))); } safe(async () => { await done(v); refocus(); })(); };
  const sw = ([v, c, t]) => el("button", { type: "button", class: "csw" + (v === now ? " on" : ""), style: `background:${c}`, title: t || c, "aria-label": t || c, onclick: () => go(v) }), box = (l) => el("div", { class: "csws" }, l.map(sw));
  const cur = typeof now === "string" ? col(now, E.doc.theme) : "", inp = el("input", { type: "color", value: /^#[0-9a-f]{6}/i.test(cur) ? cur.slice(0, 7).toLowerCase() : "#4472c4", onchange: () => go(inp.value.toUpperCase()) });
  return [none && { t: none, on: () => done(null) }, "테마 색", box(palette(E.doc.theme).flat()), "표준 색", box(STD.map(([c, t]) => [c, c, t])), recent.length ? "최근에 사용한 색" : false, recent.length ? box(recent.map((c) => [c, c])) : false, el("label", { class: "cmore" }, el("i", { class: "mi" }), el("span", {}, "다른 색…"), inp), ...(more ? [null, ...more] : [])].filter((x) => x !== false && x !== undefined);
}
export const swatch = (v) => (!v || v === "none" ? "repeating-linear-gradient(45deg,#fff 0 4px,#e9a5a5 4px 5px)" : typeof v === "object" ? (v.s ? gradCss(v, E.doc.theme) : col(v.c, E.doc.theme)) : col(v, E.doc.theme));
export const colBtn = (v, fn, o = {}) => { const i = el("i"), b = el("button", { type: "button", class: "cbt", title: o.title || "색", "aria-label": o.title || "색", onclick: () => pop(b, () => colors(fn, { none: o.none, now: v })) }, i); i.style.background = swatch(v); b.insertAdjacentHTML("beforeend", ico("drop")); return b; };

/* ───────── 창 ───────── */
// buttons = [[글, 값|함수, 모양]]. 함수가 false 를 돌려주면 창을 닫지 않는다
export function win(title, body, buttons = [["확인", true, "main"], ["취소", null]], { wide, cls = "" } = {}) {
  return new Promise((ok) => {
    const d = el("dialog", { class: "dlg cdlg " + cls, style: wide ? `width:min(${wide}px,96vw)` : null }), done = (v) => { d.close(); d.remove(); ok(v); setTimeout(refocus); };
    const act = async (v) => { if (typeof v !== "function") return done(v); try { const r = await v(); if (r !== false) done(r ?? true); } catch (e) { fail(e); } };
    d.append(el("div", { class: "dh" }, el("h2", {}, title), el("button", { type: "button", class: "dx", "aria-label": "닫기", onclick: () => done(null) }, "×")), el("div", { class: "db" }, body), el("div", { class: "end" }, buttons.map(([t, v, c]) => el("button", { class: "tb " + (c || "ln"), type: "button", onclick: () => act(v) }, t))));
    d.addEventListener("cancel", (e) => { e.preventDefault(); done(null); }); d.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter" && !e.isComposing && /^(INPUT|SELECT)$/.test(e.target.tagName) && e.target.type !== "button") { const m = d.querySelector(".end .main"); if (m) { e.preventDefault(); e.target.dispatchEvent(new Event("change", { bubbles: true })); m.click(); } } });
    d.done = done; document.body.append(d); closeMenus(); d.showModal(); (d.querySelector("[autofocus]") || d.querySelector(".db input:not([type=checkbox]):not([type=radio]),.db select,.db textarea"))?.focus();
  });
}
// 열어 둔 채 편집할 수 있는 작은 창 (찾기 · 바꾸기)
export function floating(id, title, body, onClose) {
  document.getElementById(id)?.close(); const f = el("div", { class: "float", id, role: "dialog", "aria-label": title }), h = el("div", { class: "dh" }, title, el("button", { type: "button", class: "dx", "aria-label": "닫기", onclick: () => f.close() }, "×")); f.append(h, el("div", { class: "db" }, body)); f.close = () => { f.remove(); onClose?.(); view.focus({ preventScroll: true }); emit("ready"); };
  h.addEventListener("pointerdown", (e) => { if (e.target !== h) return; e.preventDefault(); const r = f.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, mv = (m) => { f.style.left = m.clientX - x + "px"; f.style.top = Math.max(0, m.clientY - y) + "px"; f.style.right = "auto"; }; addEventListener("pointermove", mv); addEventListener("pointerup", () => removeEventListener("pointermove", mv), { once: true }); });
  f.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape") { e.preventDefault(); f.close(); } }); document.body.append(f); return f;
}
export const field = (t, ...k) => el("label", { class: "fd" }, el("span", {}, t), ...k);
export const check = (t, on, fn) => { const i = el("input", { type: "checkbox", onchange: () => fn?.(i.checked) }); i.checked = !!on; const l = el("label", { class: "ck" }, i, t); l.box = i; return l; };
export const radio = (name, t, on, fn) => { const i = el("input", { type: "radio", name, onchange: () => fn?.() }); i.checked = !!on; const l = el("label", { class: "ck" }, i, t); l.box = i; return l; };
export const choose = (list, now, fn, cls = "in") => { const s = el("select", { class: cls, onchange: () => fn?.(s.value) }, list.map((x) => { const [v, t] = Array.isArray(x) ? x : [x, x]; return el("option", { value: v }, t); })); if (now != null) s.value = now; return s; };
export const text = (v, fn, o = {}) => { const i = el("input", { class: "in", value: v ?? "", ...o, onchange: () => fn?.(i.value) }); return i; };
// 숫자 칸 (▲▼). o = { min, max, step, unit, dp }
export function num(v, fn, o = {}) {
  const { min = -1e5, max = 1e5, step = 1, unit = "", dp = 2 } = o, say = (n) => (n == null || Number.isNaN(n) ? "" : +(+n).toFixed(dp) + (unit ? " " + unit : "")), i = el("input", { inputmode: "decimal", "aria-label": o.t || "값", title: o.t, disabled: o.off }); let now = v;
  const put = (n) => { if (!Number.isFinite(n)) { i.value = say(now); return; } n = Math.max(min, Math.min(max, n)); if (say(n) === say(now)) { i.value = say(now); return; } now = n; i.value = say(n); fn(n); }, read = () => parseFloat(i.value.replace(/[^\d.+-]/g, "")), bump = (d) => put(Math.round(((document.activeElement === i && Number.isFinite(read()) ? read() : now ?? 0) + d * step) * 1e4) / 1e4);
  i.addEventListener("change", () => put(read())); i.addEventListener("keydown", (e) => { if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); e.stopPropagation(); bump(e.key === "ArrowUp" ? 1 : -1); } else if (e.key === "Enter") { e.stopPropagation(); put(read()); if (!i.closest("dialog")) { i.blur(); refocus(); } } else if (e.key === "Escape") { e.stopPropagation(); i.value = say(now); i.blur(); refocus(); } }); i.addEventListener("focus", () => i.select());
  const b = (d, ic) => { const x = el("button", { type: "button", tabindex: "-1", "aria-label": d > 0 ? "늘리기" : "줄이기", disabled: o.off, onclick: () => bump(d) }); x.addEventListener("pointerdown", (e) => e.preventDefault()); x.innerHTML = ico(ic); return x; }; const n = el("span", { class: "num" + (o.off ? " off" : "") }, i, el("i", {}, b(1, "collapse"), b(-1, "chevron")));
  i.value = say(v); n.set = (x) => { if (document.activeElement === i) return; now = x; i.value = say(x); }; n.off = (x) => { n.classList.toggle("off", x); for (const q of n.querySelectorAll("input,button")) q.disabled = x; }; return n;
}
/* ───────── 도형 판 ───────── */
export const shapeSvg = (k) => { const [, f] = SHAPES[k]; return `<svg viewBox="-1.500 -1.500 23 21"><path d="${f(20, 18, [])}" fill="none" stroke="currentColor" stroke-width="1.300" stroke-linejoin="round" fill-rule="evenodd"/></svg>`; };
export const LINESET = [["line", { line: "line" }, "선", "M3 17L17 3"], ["arrow", { line: "line", h2: "triangle" }, "선 화살표", "M3 17L17 3M10 3h7v7"], ["arrow2", { line: "line", h1: "triangle", h2: "triangle" }, "선 화살표: 양방향", "M3 17L17 3M11 3h6v6M3 11v6h6"], ["bent", { line: "bent" }, "연결선: 꺾임", "M3 3h7v14h7"], ["bentA", { line: "bent", h2: "triangle" }, "연결선: 꺾인 화살표", "M3 4h6v11h7M13 12l3.500 3-3.500 3"], ["curve", { line: "curve" }, "연결선: 구부러짐", "M3 3c10 0 4 14 14 14"], ["curveA", { line: "curve", h2: "triangle" }, "연결선: 구부러진 화살표", "M3 3c10 0 4 13 13 13M13 12.500l3.500 3.500-3.500 3"]];
export const lineSvg = (d) => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.300" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`; void LINES;
const pBtn = (t, html, fn) => { const b = el("button", { type: "button", title: t, "aria-label": t, onclick: () => { closeMenus(); safe(fn)(); } }); b.innerHTML = html; return b; };
const used = ["rect", "ellipse", "roundRect", "triangle", "rightArrow", "star5"];
export function shapePal(fn, { lines, onlyShapes } = {}) {
  const go = (k) => () => { const i = used.indexOf(k); if (i >= 0) used.splice(i, 1); used.unshift(k); used.length = Math.min(used.length, 12); return fn(k); };
  return [!onlyShapes && "최근에 사용한 도형", !onlyShapes && el("div", { class: "shp" }, used.map((k) => pBtn(SHAPES[k][0], shapeSvg(k), go(k)))), lines && "선", lines && el("div", { class: "shp" }, LINESET.map(([, o, t, d]) => pBtn(t, lineSvg(d), () => lines(o)))), ...SHAPE_SETS.flatMap(([t, l]) => [t, el("div", { class: "shp" }, l.map((k) => pBtn(SHAPES[k][0], shapeSvg(k), go(k))))])].filter(Boolean);
}
