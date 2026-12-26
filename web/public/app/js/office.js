// 문서 프로그램(셀 · 슬라이드 · CAD) 공통 부품: 메뉴, 물음 창, 알림, 임시 저장, 파일 받기
import { el, Oops, save, stem } from "./ui.js";
export { el, Oops, save, stem };

export const btn = (label, on, cls = "", tip) => { const b = el("button", { class: "tb " + cls, type: "button", title: tip, "aria-label": tip || (typeof label === "string" ? label : null), onclick: on }); if (typeof label === "string" && label.startsWith("<svg")) b.innerHTML = label; else b.append(label); return b; };
export function toast(text, bad) { document.querySelector(".toast")?.remove(); const t = el("div", { class: "toast" + (bad ? " bad" : ""), role: bad ? "alert" : "status" }, text); document.body.append(t); setTimeout(() => t.remove(), bad ? 7000 : 3200); }
export const fail = (e, fallback = "처리하지 못했어요.") => { if (e?.name === "AbortError") return; if (!(e instanceof Oops)) console.error(e); toast(e instanceof Oops ? e.message : fallback, true); };

// 단추 아래 펼침 메뉴. items = [[글, 함수, 오른쪽 작은 글]] · null 은 줄
export function menu(anchor, items) {
  document.querySelector(".menu")?.remove();
  const m = el("div", { class: "menu", role: "menu" }, items.map((i) => (i ? el("button", { type: "button", role: "menuitem", onclick: () => { close(); i[1](); } }, i[0], i[2] && el("small", {}, i[2])) : el("hr"))));
  document.body.append(m);
  const r = anchor.getBoundingClientRect?.() || { left: anchor.x, bottom: anchor.y, top: anchor.y };
  m.style.left = Math.max(6, Math.min(r.left, innerWidth - m.offsetWidth - 6)) + "px"; m.style.top = (r.bottom + m.offsetHeight + 8 > innerHeight ? Math.max(6, r.top - m.offsetHeight - 4) : r.bottom + 4) + "px";
  const away = (e) => { if (!m.contains(e.target)) close(); }, key = (e) => { if (e.key === "Escape") { e.stopPropagation(); close(); } if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); const l = [...m.querySelectorAll("button")], k = l.indexOf(document.activeElement); l.at((k + (e.key === "ArrowDown" ? 1 : -1) + l.length) % l.length).focus(); } };
  const close = () => { m.remove(); removeEventListener("pointerdown", away, true); removeEventListener("keydown", key, true); };
  setTimeout(() => { addEventListener("pointerdown", away, true); addEventListener("keydown", key, true); });
  return m;
}
// 물음 창: body 를 보여 주고 고른 값을 돌려준다. buttons = [[글, 값, 모양]]
export function dialog(title, body, buttons = [["확인", true, "main"]]) {
  return new Promise((ok) => {
    const d = el("dialog", { class: "dlg" }, el("h2", {}, title), typeof body === "string" ? el("p", {}, body) : body, el("div", { class: "end" }, buttons.map(([t, v, c]) => el("button", { class: "tb " + (c || "ln"), type: "button", onclick: () => { d.returnValue = ""; done(v); } }, t))));
    const done = (v) => { d.close(); d.remove(); ok(typeof v === "function" ? v() : v); };
    d.addEventListener("cancel", (e) => { e.preventDefault(); done(null); });
    d.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter" && e.target.tagName === "INPUT") { const m = d.querySelector(".end .main"); if (m) { e.preventDefault(); m.click(); } } });
    document.body.append(d); d.showModal();
  });
}
export const ask = (title, text, yes = "계속") => dialog(title, text, [["취소", null], [yes, true, "main"]]);
export async function busy(text, fn) { const b = el("div", { class: "busy", role: "status" }, text); document.body.append(b); await new Promise((r) => setTimeout(r, 30)); try { return await fn(); } finally { b.remove(); } }
export function pickFile(accept, multiple) { return new Promise((ok) => { const i = el("input", { type: "file", accept, multiple, hidden: true, onchange: () => { ok(multiple ? [...i.files] : i.files[0]); i.remove(); } }); i.addEventListener("cancel", () => { ok(null); i.remove(); }); document.body.append(i); i.click(); }); }
export function onDrop(target, fn) {
  let n = 0; const has = (e) => [...(e.dataTransfer?.types || [])].includes("Files"), end = () => { n = 0; target.classList.remove("over"); };
  target.addEventListener("dragenter", (e) => { if (has(e)) { e.preventDefault(); n++; target.classList.add("over"); } }, true); target.addEventListener("dragleave", (e) => { if (has(e) && --n <= 0) end(); }, true);
  target.addEventListener("dragover", (e) => { if (has(e)) { e.preventDefault(); e.stopPropagation(); } }, true); target.addEventListener("drop", (e) => { if (has(e)) { e.preventDefault(); e.stopPropagation(); end(); fn([...e.dataTransfer.files], e); } }, true);
}

/* 임시 저장: 창이 갑자기 닫혀도 이어서 할 수 있게 이 브라우저 안(IndexedDB)에만 둔다 */
const db = () => new Promise((ok, no) => { const r = indexedDB.open("mozzi-office-" + document.documentElement.dataset.u, 1); r.onupgradeneeded = () => r.result.createObjectStore("draft"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (mode, fn) => { const d = await db(); try { return await new Promise((ok, no) => { const t = d.transaction("draft", mode), q = fn(t.objectStore("draft")); t.oncomplete = () => ok(q?.result); t.onerror = () => no(t.error); t.onabort = () => no(t.error); }); } finally { d.close(); } };
export const loadDraft = (k) => tx("readonly", (s) => s.get(k)).catch(() => null);
export const clearDraft = (k) => tx("readwrite", (s) => s.delete(k)).catch(() => {});
// 바뀐 것이 있으면 잠시 뒤 저장. get() 이 자료를 돌려준다
export function autosave(key, get, status, wait = 2500) {
  let timer = 0; const st = { dirty: false };
  const run = async () => { timer = 0; try { await tx("readwrite", (s) => s.put({ at: Date.now(), data: get() }, key)); if (st.dirty) status("임시 저장됨"); } catch (e) { console.warn("임시 저장 실패", e); status("임시 저장 못 함"); } };
  st.touch = () => { st.dirty = true; status("저장 안 됨"); clearTimeout(timer); timer = setTimeout(run, wait); };
  st.clean = () => { st.dirty = false; clearTimeout(timer); timer = 0; clearDraft(key); };
  addEventListener("beforeunload", (e) => { if (st.dirty) { e.preventDefault(); e.returnValue = ""; } });
  return st;
}
export async function offerDraft(key, bar, open) {
  const d = await loadDraft(key); if (!d?.data) return;
  const n = el("div", { class: "note", role: "status" }, el("span", {}, `지난번에 저장하지 않은 작업이 있어요. (${new Date(d.at).toLocaleString("ko-KR", { month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" })})`), btn("이어서 하기", () => { n.remove(); open(d.data); }, "main"), btn("지우기", () => { n.remove(); clearDraft(key); }, "ln"));
  bar.after(n); return n;
}
export const fileSafe = (s, d = "새 문서") => (s || "").replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_").replace(/[. ]+$/, "").trim() || d;
export async function printHtml(css, html, title) {
  const f = el("iframe", { style: "position:fixed;right:0;bottom:0;width:0;height:0;border:0", "aria-hidden": "true" }); document.body.append(f);
  const d = f.contentDocument; d.open(); d.write(`<!doctype html><html lang="ko"><meta charset="utf-8"><style>${css}</style><body>${html}</body></html>`); d.close(); d.title = title;
  await Promise.all([...d.images].map((i) => i.decode().catch(() => {}))); await d.fonts?.ready;
  const old = document.title; document.title = title; f.contentWindow.focus(); f.contentWindow.print(); document.title = old; setTimeout(() => f.remove(), 60000);
}

/* 선 아이콘 (24×24) */
const ICONS = { undo: "M9 5 4 10l5 5M4 10h10.5a5 5 0 0 1 0 10H11", redo: "m15 5 5 5-5 5M20 10H9.5a5 5 0 0 0 0 10H13", bold: "M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z", italic: "M11 5h7M6 19h7M14.5 5l-5 14", underline: "M7 4v7a5 5 0 0 0 10 0V4M5 20h14", strike: "M4 12h16M16.5 7.5C16 5.6 14.300 5 12 5 9 5 7.500 6.500 7.500 8.500c0 1.500 1 2.500 2.500 3.500M7.500 16c.5 2 2.500 3 4.500 3 3 0 5-1.500 5-3.800", left: "M4 6h16M4 12h10M4 18h13", center: "M4 6h16M7 12h10M5.500 18h13", right: "M4 6h16M10 12h10M7 18h13", dot: "M9 6h11M9 12h11M9 18h11M4.500 6h.01M4.500 12h.01M4.500 18h.01", num: "M10 6h10M10 12h10M10 18h10M4 4.500 5.500 4v4M4 11h2.500L4 14h2.500M4 16.500h2l-1 1.500 1 .5c.8.8-.5 2-2 1.300", text: "M5 6V4h14v2M12 4v16M9 20h6", shape: "M4 4h9v9H4zM21 15.500a5.500 5.500 0 1 1-11 0 5.500 5.500 0 0 1 11 0", line: "M5 19 19 5", image: "M4 5h16v14H4zM4 16l5-5 4 4 2.500-2.500L20 17M15.500 9h.01", table: "M4 5h16v14H4zM4 10h16M4 14.500h16M10 5v14", chart: "M4 20h16M7 20v-7M12 20V6M17 20v-10", play: "M7 4.500v15l12-7.500z", select: "m5 4 6.500 16 2.300-6.700L20.500 11z", hand: "M8 12V6a1.500 1.500 0 0 1 3 0v5V4.500a1.500 1.500 0 0 1 3 0V11V6a1.500 1.500 0 0 1 3 0v8a6 6 0 0 1-6 6c-3 0-4-1.500-6-5l-1-2c-.7-1.500 1-2.500 2-1.300z", panel: "M4 5h16v14H4zM14.500 5v14", rect: "M4 6h16v12H4z", circle: "M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0M12 12h.01", arc: "M4 18A14 14 0 0 1 18 4", poly: "M4 18 9 7l6 8 5-11", polygon: "m12 3.500 8.500 6.200-3.200 10H6.700l-3.200-10z", ellipse: "M21 12c0 3-4 5.500-9 5.500S3 15 3 12s4-5.500 9-5.500S21 9 21 12", move: "M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3", copy: "M9 9h11v11H9zM5 15H4V4h11v1", rotate: "M20 12a8 8 0 1 1-3-6.200M20 3v5h-5", mirror: "M12 3v18M9 7 3 18h6zM15 7l6 11h-6z", offset: "M4 20V9a5 5 0 0 1 5-5h11M9 20v-7a4 4 0 0 1 4-4h7", trim: "M12 3v6M12 15v6M4 12h16M9.500 9.500l5 5M14.500 9.500l-5 5", extend: "M4 12h11M12 8.500l3.500 3.500-3.500 3.500M19 4v16", fillet: "M4 20V12a8 8 0 0 1 8-8h8", dim: "M4 7v10M20 7v10M4 12h16M7 9.500 4 12l3 2.500M17 9.500l3 2.500-3 2.500", measure: "m3 15 12-12 6 6L9 21zM7 11l2 2M10 8l2 2M13 5l2 2", erase: "M6 6l1 14h10l1-14M4 6h16M9 6V4h6v2", layer: "m12 4 9 5-9 5-9-5zM3 14l9 5 9-5", hatch: "M4 4h16v16H4zM4 12l8-8M4 20 20 4M12 20l8-8", scale: "M4 20h7v-7H4zM11 4h9v9M20 4l-7 7", zoomfit: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" };
export const icon = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[n] || ""}"/></svg>`;

// 색 고르기 창. list = [[값, 보이는 색, 이름]], done(값 | null)
export function colorMenu(anchor, list, done, { none, now } = {}) {
  document.querySelector(".menu")?.remove(); const base = ["#FFFFFF", "#F1F5F9", "#CBD5E1", "#64748B", "#334155", "#000000", "#DC2626", "#EA580C", "#F59E0B", "#FACC15", "#16A34A", "#0D9488", "#0EA5E9", "#2563EB", "#7C3AED", "#DB2777", "#FECACA", "#FED7AA", "#FEF08A", "#BBF7D0", "#A5F3FC", "#BFDBFE", "#DDD6FE", "#FBCFE8"];
  const close = () => { m.remove(); removeEventListener("pointerdown", away, true); removeEventListener("keydown", esc, true); }, away = (e) => { if (!m.contains(e.target)) close(); }, esc = (e) => { if (e.key === "Escape") { e.stopPropagation(); close(); } }, pick = (v) => { close(); done(v); };
  const sw = ([v, c, t]) => el("button", { type: "button", class: "sw" + (v === now ? " on" : ""), style: `background:${c}`, title: t || c, "aria-label": t || c, onclick: () => pick(v) });
  const inp = el("input", { type: "color", value: /^#[0-9a-f]{6}$/i.test(now || "") ? now : "#4f5bff", onchange: () => pick(inp.value.toUpperCase()) });
  const m = el("div", { class: "menu colors" }, list?.length && el("small", {}, "디자인 색"), list?.length && el("div", { class: "sws" }, list.map(sw)), el("small", {}, "기본 색"), el("div", { class: "sws" }, base.map((c) => sw([c, c]))), el("div", { class: "cend" }, none && el("button", { type: "button", onclick: () => pick(null) }, none), el("label", { class: "tb ln" }, "다른 색", inp)));
  m.addEventListener("pointerdown", (e) => { if (e.target !== inp) e.preventDefault(); }); document.body.append(m); const r = anchor.getBoundingClientRect(); m.style.left = Math.max(6, Math.min(r.left, innerWidth - m.offsetWidth - 6)) + "px"; m.style.top = (r.bottom + m.offsetHeight + 8 > innerHeight ? Math.max(6, r.top - m.offsetHeight - 4) : r.bottom + 4) + "px";
  setTimeout(() => { addEventListener("pointerdown", away, true); addEventListener("keydown", esc, true); });
}
