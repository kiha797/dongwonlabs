// 모찌Docs 보기: 동원 WORKS 첨부파일 미리보기 창 안에서만 쓴다 (고칠 수 없음).
// 바깥 화면이 건네준 파일 내용만 보여 주고, 이 화면은 파일을 어디로도 보내지 않는다.
import init, { HwpDocument } from "./rhwp.js";

const $ = (id) => document.getElementById(id), box = $("pages");
const tell = (m) => parent.postMessage(m, "*");
const c2d = document.createElement("canvas").getContext("2d");
let font = "";
globalThis.measureTextWidth = (f, t) => { if (f !== font) { c2d.font = f; font = f; } return c2d.measureText(t).width; };   // 편집 엔진이 글자 너비를 물어볼 때

let doc = null, pages = [], zoom = 1, fit = true;
const widest = () => Math.max(...pages.map((p) => p.w), 1);
const room = () => box.clientWidth - 2 * parseFloat(getComputedStyle(box).paddingLeft);

function layout() {
  const at = current(), off = at ? (box.scrollTop - at.el.offsetTop) / at.el.offsetHeight : 0;
  if (fit) zoom = Math.min(room() / (widest()), 1.5);
  for (const p of pages) { p.el.style.width = p.w * zoom + "px"; p.el.style.height = p.h * zoom + "px"; }
  if (at) box.scrollTop = at.el.offsetTop + off * at.el.offsetHeight;
  $("pct").textContent = Math.round(zoom * 100) + "%";
}
const current = () => pages.find((p) => p.el.offsetTop + p.el.offsetHeight > box.scrollTop + box.clientHeight / 3);
const count = () => { const p = current() ?? pages.at(-1); $("no").textContent = p ? `${p.i + 1} / ${pages.length}쪽` : ""; };
const step = (k) => { fit = false; zoom = Math.min(4, Math.max(0.25, zoom * k)); layout(); count(); };

// 화면 가까이 온 쪽만 그린다 (쪽이 많은 문서도 바로 열리게)
const watch = new IntersectionObserver((list) => {
  for (const e of list) {
    const p = pages[e.target.dataset.i];
    if (!p) continue;
    if (e.isIntersecting && !p.on) { p.on = true; try { p.el.innerHTML = doc.renderPageSvg(p.i); const s = p.el.querySelector("svg"); if (s && !s.hasAttribute("viewBox")) s.setAttribute("viewBox", `0 0 ${parseFloat(s.getAttribute("width"))} ${parseFloat(s.getAttribute("height"))}`); } catch (x) { console.error(x); p.el.textContent = "이 쪽은 그리지 못했습니다."; } }
    else if (!e.isIntersecting && p.on) { p.on = false; p.el.replaceChildren(); }
  }
}, { root: box, rootMargin: "150% 0px" });

async function open(data) {
  await engine;
  doc = new HwpDocument(new Uint8Array(data));
  const n = doc.pageCount();
  if (!n) throw new Error("문서에 보여 줄 쪽이 없습니다.");
  for (let i = 0; i < n; i++) {
    const g = JSON.parse(doc.getPageInfo(i)), el = document.createElement("section");
    el.className = "page"; el.dataset.i = i; el.setAttribute("aria-label", `${i + 1}쪽`);
    pages.push({ i, w: g.width, h: g.height, el, on: false }); box.append(el);
  }
  $("bar").hidden = false; layout(); count();
  for (const p of pages) watch.observe(p.el);
  $("busy").hidden = true; box.focus({ preventScroll: true });
}

const engine = init({ module_or_path: new URL("./rhwp_bg.wasm", import.meta.url) });
engine.catch(() => {});
let started = false;
addEventListener("message", async (e) => {
  if (e.source !== parent || e.data?.type !== "mochi-view:open" || started) return;
  started = true;
  try { await open(e.data.data); tell({ type: "mochi-view:done", pages: pages.length }); }
  catch (x) { console.error(x); $("busy").hidden = true; tell({ type: "mochi-view:error", message: String(x?.message ?? x) }); }
});
box.addEventListener("scroll", count, { passive: true });
addEventListener("resize", () => { if (pages.length) { layout(); count(); } });
box.addEventListener("wheel", (e) => { if (e.ctrlKey) { e.preventDefault(); step(e.deltaY < 0 ? 1.1 : 1 / 1.1); } }, { passive: false });
addEventListener("keydown", (e) => {
  if (e.key === "Escape") return tell({ type: "mochi-view:close" });
  if (!e.ctrlKey) return;
  if (e.key === "=" || e.key === "+") { e.preventDefault(); step(1.2); } else if (e.key === "-") { e.preventDefault(); step(1 / 1.2); } else if (e.key === "0") { e.preventDefault(); fit = true; layout(); }
});
$("in").onclick = () => step(1.2); $("out").onclick = () => step(1 / 1.2); $("pct").onclick = () => { fit = true; layout(); count(); };
tell({ type: "mochi-view:ready" });
