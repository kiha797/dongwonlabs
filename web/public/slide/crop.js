// 그림 자르기: 검은 손잡이를 끌어 보이는 부분을 정하고, 안쪽을 끌어 그림을 옮긴다
import { E, el, on, picked, find, draw, overlay, commit, ui, view, nodeOf, clamp } from "./core.js";
import { drag } from "./mouse.js";
import { finish } from "./text.js";
const r2 = (n) => Math.round(n * 100) / 100, C = (it) => it.crop || [0, 0, 0, 0], isPic = (i) => i.type === "image", fullOf = (it) => { const [l, t, r, b] = C(it), w = it.w / (1 - l - r), h = it.h / (1 - t - b); return { x: it.x - l * w, y: it.y - t * h, w, h }; };
let old = "";
const place = (it, F, x, y, w, h) => { it.x = r2(x); it.y = r2(y); it.w = r2(w); it.h = r2(h); const c = [(x - F.x) / F.w, (y - F.y) / F.h, (F.x + F.w - x - w) / F.w, (F.y + F.h - y - h) / F.h].map((v) => (Math.abs(v) < 0.0005 ? 0 : Math.round(v * 1e5) / 1e5)); if (c.some(Boolean)) it.crop = c; else delete it.crop; };
export function crop() { finish(); if (E.crop) return end(); const it = picked().find(isPic); if (!it) return; old = JSON.stringify(it); E.sel = new Set([it.id]); E.crop = it.id; overlay(); ui(); view.focus({ preventScroll: true }); }
export function end() { const it = E.crop && find(E.crop); E.crop = null; draw(); if (it && JSON.stringify(it) !== old) commit(); ui(); }
on("cropend", end); on("ui", () => { if (E.crop && !E.sel.has(E.crop)) end(); });
on("crop", (it, o, handle, frame) => {
  const F = fullOf(it), k = E.scale, rot = `rotate(${it.rot || 0}deg)`, g = el("div", { class: "crop" }), im = el("img", { src: E.assets[it.src], alt: "", draggable: "false" }); g.style.cssText = `left:${F.x * k}px;top:${F.y * k}px;width:${F.w * k}px;height:${F.h * k}px;transform-origin:${(it.x + it.w / 2 - F.x) * k}px ${(it.y + it.h / 2 - F.y) * k}px;transform:${rot}`; if (it.fh || it.fv) im.style.transform = `scale(${it.fh ? -1 : 1},${it.fv ? -1 : 1})`; g.append(im); o.push(g); const f = frame("box cbx", { ...it }); o.push(f);
  for (const [h, x, y] of [["nw", 0, 0], ["n", 0.5, 0], ["ne", 1, 0], ["e", 1, 0.5], ["se", 1, 1], ["s", 0.5, 1], ["sw", 0, 1], ["w", 0, 0.5]]) { const b = el("div", { class: "h cr " + (h.length > 1 ? "c" : /[ns]/.test(h) ? "hz" : "vt"), "data-h": "cr-" + h }); b.style.cursor = { n: "ns", s: "ns", e: "ew", w: "ew", nw: "nwse", se: "nwse", ne: "nesw", sw: "nesw" }[h] + "-resize"; b.style.left = x * 100 + "%"; b.style.top = y * 100 + "%"; f.append(b); }
  void nodeOf;
});
on("cropdrag", (e, part) => {
  const it = find(E.crop); if (!it) return; e.preventDefault(); const F = fullOf(it), s = { x: it.x, y: it.y, w: it.w, h: it.h }, sx = e.clientX, sy = e.clientY, t = (-(it.rot || 0) * Math.PI) / 180, m = 8;
  drag(e, (v) => { const a = (v.clientX - sx) / E.scale, b = (v.clientY - sy) / E.scale, dx = a * Math.cos(t) - b * Math.sin(t), dy = a * Math.sin(t) + b * Math.cos(t);
    if (part === "in") { const G = { ...F, x: clamp(F.x + dx, s.x + s.w - F.w, s.x), y: clamp(F.y + dy, s.y + s.h - F.h, s.y) }; place(it, G, s.x, s.y, s.w, s.h); }
    else { let l = s.x, r = s.x + s.w, q = s.y, z = s.y + s.h; if (/w/.test(part)) l = clamp(l + dx, F.x, r - m); if (/e/.test(part)) r = clamp(r + dx, l + m, F.x + F.w); if (/n/.test(part)) q = clamp(q + dy, F.y, z - m); if (/s/.test(part)) z = clamp(z + dy, q + m, F.y + F.h); place(it, F, l, q, r - l, z - q); } draw(); }, () => ui());
});
// 비율로 자르기 · 채우기(틀을 꽉 채움) · 맞춤(그림이 모두 보임)
export const cropTo = (a) => { const it = picked().find(isPic); if (!it) return; const F = fullOf(it), k = Math.min(F.w / a, F.h), h = k, w = k * a, cx = clamp(it.x + it.w / 2, F.x + w / 2, F.x + F.w - w / 2), cy = clamp(it.y + it.h / 2, F.y + h / 2, F.y + F.h - h / 2); place(it, F, cx - w / 2, cy - h / 2, w, h); draw(); commit(); ui(); };
export const cropFit = (m) => { const it = picked().find(isPic); if (!it) return; const F = fullOf(it), a = F.w / F.h, wide = it.w / it.h > a; if (m === "fill") { const w = wide ? it.w : it.h * a, h = w / a; place(it, { x: it.x + (it.w - w) / 2, y: it.y + (it.h - h) / 2, w, h }, it.x, it.y, it.w, it.h); } else { const w = wide ? it.h * a : it.w, h = w / a; it.x = r2(it.x + (it.w - w) / 2); it.y = r2(it.y + (it.h - h) / 2); it.w = r2(w); it.h = r2(h); delete it.crop; } draw(); commit(); ui(); };
