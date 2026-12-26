// 슬라이드를 화면에 그리기 (편집 · 미리 보기 · 발표 · 인쇄가 모두 같은 그림을 쓴다)
import { bgOf, dateText, decoOf, effP, fontOf, inhR, isEmpty, isPage, layOf, PT } from "./model.js";
import { alpha, col } from "./color.js";
import { chartSvg } from "./chart.js";
import { cellLook } from "./tstyle.js";
import { HOLLOW, linePath, shapeOf, shapePath } from "./shapes.js";
const NS = "http://www.w3.org/2000/svg";
export const svg = (t, a = {}, ...k) => { const e = document.createElementNS(NS, t); for (const [n, v] of Object.entries(a)) if (v != null) e.setAttribute(n, v); e.append(...k); return e; };
const div = (c) => { const e = document.createElement("div"); if (c) e.className = c; return e; };
export const face = (f) => `"${String(f || "").replace(/["\\;{}<>]/g, "")}","맑은 고딕","Malgun Gothic","Apple SD Gothic Neo",sans-serif`;
export const DASH = { solid: null, dash: [4, 3], dot: [1, 1], sysDash: [3, 1], dashDot: [4, 3, 1, 3], longDash: [8, 3], longDashDot: [8, 3, 1, 3], sysDot: [1, 1], sysDashDot: [3, 1, 1, 1], lgDash: [8, 3], lgDashDot: [8, 3, 1, 3], lgDashDotDot: [8, 3, 1, 3, 1, 3] };
let gid = 0;

export function gradCss(g, th) { return g.r ? `radial-gradient(circle at 50% 50%,${g.s.map(([p, c, a]) => `${alpha(col(c, th), a ?? 1)} ${Math.round(p * 100)}%`).join(",")})` : `linear-gradient(${90 + (g.a || 0)}deg,${g.s.map(([p, c, a]) => `${alpha(col(c, th), a ?? 1)} ${Math.round(p * 100)}%`).join(",")})`; }
export const PATTERNS = { pct25: "M0 0h2v2H0zM4 4h2v2H4z", ltUpDiag: "M0 8L8 0M-2 2L2-2M6 10L10 6", ltDnDiag: "M0 0L8 8M-2 6L2 10M6-2L10 2", wdUpDiag: "M0 8L8 0M-2 2L2-2M6 10L10 6", horz: "M0 4H8", vert: "M4 0V8", smGrid: "M0 4H8M4 0V8", diagCross: "M0 0L8 8M8 0L0 8", dotGrid: "M4 4h1v1H4z", weave: "M0 0L4 4M8 0L4 4L8 8M0 8L4 4" };
function paint(box, f, th, w, h) {                     // 채우기 → 색 이름. 그라데이션 · 무늬는 defs 에 넣는다
  if (!f || f === "none") return "none"; if (typeof f === "string") return col(f, th); const id = "g" + ++gid;
  if (f.p) { const s = /pct|dot/.test(f.p), pt = svg("pattern", { id, width: 8, height: 8, patternUnits: "userSpaceOnUse" }, svg("rect", { width: 8, height: 8, fill: col(f.b, th) }), svg("path", { d: PATTERNS[f.p] || PATTERNS.ltUpDiag, stroke: s ? "none" : col(f.c, th), fill: s ? col(f.c, th) : "none", "stroke-width": /^wd/.test(f.p) ? 2.6 : 1 })); box.append(svg("defs", {}, pt)); return `url(#${id})`; }
  const st = f.s.map(([p, q, a]) => svg("stop", { offset: p, "stop-color": col(q, th), "stop-opacity": a })); if (f.r) { box.append(svg("defs", {}, svg("radialGradient", { id, gradientUnits: "userSpaceOnUse", cx: w / 2, cy: h / 2, r: Math.hypot(w, h) / 2 }, ...st))); return `url(#${id})`; }
  const t = ((f.a || 0) * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t), k = (Math.abs(c) * w + Math.abs(s) * h) / 2;
  box.append(svg("defs", {}, svg("linearGradient", { id, gradientUnits: "userSpaceOnUse", x1: w / 2 - c * k, y1: h / 2 - s * k, x2: w / 2 + c * k, y2: h / 2 + s * k }, ...st))); return `url(#${id})`;
}

/* ───────── 글 ───────── */
const roman = (n) => { let s = ""; for (const [v, t] of [[1000, "m"], [900, "cm"], [500, "d"], [400, "cd"], [100, "c"], [90, "xc"], [50, "l"], [40, "xl"], [10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"]]) while (n >= v) { s += t; n -= v; } return s; }, abc = (n) => { let s = ""; for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(97 + ((n - 1) % 26)) + s; return s; };
export const NUMS = [["arabicPeriod", "1."], ["arabicParenR", "1)"], ["circleNumDbPlain", "①"], ["romanUcPeriod", "I."], ["alphaUcPeriod", "A."], ["alphaLcParenR", "a)"], ["alphaLcPeriod", "a."], ["romanLcPeriod", "i."]];
const mark = (nt, n) => ({ arabicPeriod: n + ".", arabicParenR: n + ")", circleNumDbPlain: n <= 20 ? String.fromCharCode(0x245f + n) : `(${n})`, romanUcPeriod: roman(n).toUpperCase() + ".", alphaUcPeriod: abc(n).toUpperCase() + ".", alphaLcParenR: abc(n) + ")", alphaLcPeriod: abc(n) + ".", romanLcPeriod: roman(n) + "." }[nt] || n + ".");
export function renumber(tc) { const c = []; for (const e of tc.children) { const b = e.dataset.eb, lv = +e.dataset.lv || 0; if (b === "num") { c.length = lv + 1; const k = e.dataset.ent || "arabicPeriod"; if (c[lv]?.k !== k) c[lv] = { k, n: 0 }; e.dataset.mk = mark(k, ++c[lv].n); } else { c.length = lv; if (b) e.dataset.mk = e.dataset.ebc || "•"; } } }
const PATTR = ["al", "bu", "lv", "lh", "lp", "sb", "sa", "ml", "nd", "bc", "nt", "bk", "bz"], shadowCss = (s, th) => { const t = ((s.ang ?? 45) * Math.PI) / 180, d = s.dist ?? 3; return `${(Math.cos(t) * d).toFixed(1)}px ${(Math.sin(t) * d).toFixed(1)}px ${(s.blur ?? 4).toFixed(1)}px ${alpha(col(s.c || "#000000", th), s.op ?? 0.4)}`; };
export const TSH = { c: "#000000", op: 0.43, blur: 4, dist: 3, ang: 45 };
export function renderText(tx, doc, o = {}) {
  const th = doc.theme, d = tx.d, k = tx.fs || 1, box = div("tx"), tc = div("tc"), [l, t, r, b] = tx.in || [9.6, 4.8, 9.6, 4.8], base = o.base || {}, dc = d.c || base.c || "t:ink", bold = d.b ?? base.b; box.append(tc);
  box.style.cssText = `padding:${t}px ${r}px ${b}px ${l}px;justify-content:${{ t: "flex-start", m: "center", b: "flex-end" }[tx.va || "t"]}`;
  if (tx.vert) { box.style.writingMode = "vertical-rl"; if (tx.vert === "270") box.style.transform = "rotate(180deg)"; if (tx.vert === "90" || tx.vert === "270") box.style.textOrientation = "sideways"; else if (tx.vert === "stack") box.style.textOrientation = "upright"; }
  tc.style.cssText = `font-size:${d.sz * PT * k}px;color:${col(dc, th)};font-family:${face(fontOf(d.ff, th))};font-weight:${bold ? 700 : 400};font-style:${d.i ? "italic" : "normal"};${tx.nowrap ? "white-space:pre;" : ""}${tx.cols > 1 ? `column-count:${tx.cols};column-gap:${tx.cg ?? 24}px;column-fill:auto;height:100%;` : ""}`;
  tx.p.forEach((p, i) => {
    const e = document.createElement("p"), z = e.style, q = effP(tx, p), ih = inhR(tx, p), size = (x) => (x.sz || ih.sz || d.sz) * k; z.textAlign = { l: "left", c: "center", r: "right", j: "justify", d: "justify" }[q.al]; if (q.al === "d") z.textAlignLast = "justify";
    z.fontSize = Math.min(...p.r.map((x) => size(x))) * PT + "px"; if (q.lp) z.lineHeight = q.lp * PT * k + "px"; else if (q.lh && q.lh !== 1) z.lineHeight = (q.lh * 1.2).toFixed(3); if (q.sb && i) z.marginTop = q.sb * PT * k + "px"; if (q.sa) z.marginBottom = q.sa * PT * k + "px";
    for (const a of PATTR) if (p[a] != null) e.dataset[a] = p[a];
    if (q.ml || q.nd) { z.paddingLeft = q.ml * PT + "px"; z.setProperty("--nd", -Math.min(0, q.nd) * PT + "px"); z.textIndent = q.nd * PT + "px"; } if (q.bu) { e.dataset.eb = q.bu; if (q.bu === "dot") e.dataset.ebc = q.bc || "•"; else e.dataset.ent = q.nt || (["arabicPeriod", "alphaLcPeriod", "romanLcPeriod"][(p.lv || 0) % 3]); }
    if (q.bu) { const f = p.r.find((x) => x.t || x.f) || p.r[0], c = q.bk || (f?.link && !f.c ? "t:a0" : f?.c || ih.c); if (c && c !== dc) z.setProperty("--bk", col(c, th)); const n = size(f || {}) * (q.bz || 1) * PT + "px"; if (n !== z.fontSize) z.setProperty("--bs", n); }
    for (const x of p.r) {
      const s = document.createElement("span"), y = s.style, m = { ...ih, ...x }; if (m.cap) y[m.cap === 2 ? "fontVariantCaps" : "textTransform"] = m.cap === 2 ? "small-caps" : "uppercase"; if (x.sz || (ih.sz && ih.sz !== d.sz)) y.fontSize = size(x) * PT + "px"; if (m.c && m.c !== d.c) y.color = col(m.c, th); if (m.ff && m.ff !== d.ff) y.fontFamily = face(fontOf(m.ff, th)); if (m.b != null && m.b !== d.b) y.fontWeight = m.b ? 700 : 400; if (m.i != null && m.i !== d.i) y.fontStyle = m.i ? "italic" : "normal"; if (m.sp) y.letterSpacing = m.sp * PT + "px";
      if (m.u || m.s) y.textDecoration = [m.u && "underline", m.s && "line-through"].filter(Boolean).join(" "); if (x.hl) y.backgroundColor = col(x.hl, th); if (x.va) { y.verticalAlign = x.va; y.fontSize = size(x) * PT * 0.66 + "px"; } if (x.link) { s.dataset.link = x.link; if (!m.u) y.textDecoration = "underline"; if (!x.c) y.color = col("t:a0", th); }
      if (m.gf) { y.backgroundImage = gradCss(m.gf, th); y.backgroundClip = "text"; y.webkitBackgroundClip = "text"; y.color = "transparent"; } if (m.ol) { y.webkitTextStroke = `${m.ol.w * 2}px ${col(m.ol.c, th)}`; y.paintOrder = "stroke fill"; if (m.gf || m.nf) y.webkitTextStrokeWidth = m.ol.w + "px"; if (m.nf) y.color = "transparent"; }
      const ts = [m.tsh && shadowCss(m.tsh === 1 ? TSH : m.tsh, th), ...(m.tgl ? [0.5, 1].map((f) => `0 0 ${m.tgl.r * f}px ${alpha(col(m.tgl.c, th), m.tgl.op ?? 0.6)}`) : [])].filter(Boolean).join(","); if (ts) (m.gf ? (y.filter = m.tsh ? `drop-shadow(${shadowCss(m.tsh === 1 ? TSH : m.tsh, th)})` : "") : (y.textShadow = ts));
      s.dataset.m = JSON.stringify({ ...x, t: undefined }); if (x.f) s.dataset.v = x.f === "num" ? (o.num ? String(o.num) : "‹#›") : dateText(x.df); s.textContent = x.f ? s.dataset.v : x.t.replace(/\v/g, "\n"); if (!x.t && !x.f) s.append(document.createElement("br")); e.append(s);
    }
    z.minHeight = "1em"; tc.append(e);
  });
  renumber(tc); if (!o.edit) tx.p.forEach((p, i) => { if (!p.r.some((r) => r.t || r.f)) tc.children[i].dataset.mk = ""; }); if (o.hint && isEmpty(tx)) { box.classList.add("empty"); tc.style.textAlign = tc.firstChild.style.textAlign; tc.dataset.hint = o.hint; const q = effP(tx, tx.p[0]); if (q.bu && q.bu !== "num") tc.dataset.hint = (q.bc || "•") + " " + o.hint; tc.firstChild.dataset.mk = ""; } return box;
}
const HEAD = { triangle: (w) => [[0, 0], [-3 * w, 1.5 * w], [-3 * w, -1.5 * w]], stealth: (w) => [[0, 0], [-3.4 * w, 1.6 * w], [-2.2 * w, 0], [-3.4 * w, -1.6 * w]], diamond: (w) => [[1.5 * w, 0], [0, 1.5 * w], [-1.5 * w, 0], [0, -1.5 * w]] };
function heads(it, c, sw) {                           // 선 끝 화살표
  const out = [], pts = it.line === "bent" ? [[0, 0], [it.w * (it.bend ?? 0.5), 0], [it.w * (it.bend ?? 0.5), it.h], [it.w, it.h]] : it.line === "curve" ? [[0, 0], [Math.max(1, it.w * 0.2), 0], [it.w - Math.max(1, it.w * 0.2), it.h], [it.w, it.h]] : [[0, 0], [it.w, it.h]];
  for (const [k, a, b] of [[it.h1, pts[1], pts[0]], [it.h2, pts.at(-2), pts.at(-1)]]) { if (!k || k === "none") continue; const w = Math.max(1.6, sw); if (k === "oval") { out.push(svg("circle", { cx: b[0], cy: b[1], r: 1.6 * w, fill: c })); continue; } const t = Math.atan2(b[1] - a[1], b[0] - a[0]), C = Math.cos(t), S = Math.sin(t); out.push(svg("path", { d: "M" + (HEAD[k] || HEAD.triangle)(w).map(([x, y]) => `${(b[0] + (x + w * 0.6) * C - y * S).toFixed(1)} ${(b[1] + (x + w * 0.6) * S + y * C).toFixed(1)}`).join("L") + "Z", fill: c })); }
  return out;
}

/* ───────── 효과 (그림자 · 네온 · 부드러운 가장자리 · 반사) ───────── */
function effects(e, fx, th) {
  if (!fx) return; const f = []; if (fx.soft) { const id = "s" + ++gid, r = fx.soft, s = svg("svg", { width: 0, height: 0 }); s.style.position = "absolute"; s.append(svg("filter", { id, x: "-5%", y: "-5%", width: "110%", height: "110%", "color-interpolation-filters": "sRGB" }, svg("feGaussianBlur", { in: "SourceAlpha", stdDeviation: r / 2, result: "b" }), svg("feComponentTransfer", { in: "b", result: "m" }, svg("feFuncA", { type: "linear", slope: 2, intercept: -1 })), svg("feComposite", { in: "SourceGraphic", in2: "m", operator: "in" }))); e.append(s); f.push(`url(#${id})`); }
  if (fx.glow) { const c = alpha(col(fx.glow.c, th), fx.glow.op ?? 0.6), r = fx.glow.r; f.push(`drop-shadow(0 0 ${(r * 0.45).toFixed(1)}px ${c})`, `drop-shadow(0 0 ${(r * 0.45).toFixed(1)}px ${c})`); } if (fx.sh) f.push(`drop-shadow(${shadowCss(fx.sh, th)})`); if (f.length) e.style.filter = f.join(" ");
  if (fx.refl) e.style.webkitBoxReflect = `below ${fx.refl.dist || 0}px linear-gradient(transparent ${100 - fx.refl.size}%, rgba(0,0,0,${fx.refl.op}))`;
}
// 그림 밝기 · 대비 · 색. ci = { br, ct(-100~100), m: "gray"|"bw"|"sepia"|{c 색} }
export function picFilter(e, ci, th) {
  if (!ci || !(ci.br || ci.ct || ci.m)) return ""; const id = "p" + ++gid, k = [], c = (ci.ct || 0) / 100, s = c >= 0 ? 1 / Math.max(0.02, 1 - c) : 1 + c, b = (ci.br || 0) / 100;
  if (ci.br || ci.ct) k.push(svg("feComponentTransfer", {}, ...["R", "G", "B"].map((x) => svg("feFunc" + x, { type: "linear", slope: s, intercept: 0.5 - 0.5 * s + b })))); if (ci.m) { k.push(svg("feColorMatrix", { type: "matrix", values: ".299 .587 .114 0 0 .299 .587 .114 0 0 .299 .587 .114 0 0 0 0 0 1 0" })); const T = ci.m === "bw" ? [[0, 0, 0], [1, 1, 1]] : ci.m === "sepia" ? [[0.17, 0.1, 0.05], [1, 0.95, 0.82]] : ci.m.c ? [[0, 1, 2].map((i) => parseInt(col(ci.m.c, th).slice(1 + i * 2, 3 + i * 2), 16) / 255 * 0.5), [1, 1, 1]] : null; if (T) k.push(svg("feComponentTransfer", {}, ...["R", "G", "B"].map((x, i) => svg("feFunc" + x, ci.m === "bw" ? { type: "discrete", tableValues: "0 1" } : { type: "table", tableValues: `${T[0][i]} ${T[1][i]}` })))); }
  const q = svg("svg", { width: 0, height: 0 }); q.style.position = "absolute"; q.append(svg("filter", { id, x: 0, y: 0, width: "100%", height: "100%", "color-interpolation-filters": "sRGB" }, ...k)); e.append(q); return `url(#${id})`;
}
const PHICON = { table: "M3 6h22v17H3zM3 11h22M3 17h22M10 6v17M18 6v17", chart: "M3 24h23M6 24V14h4v10M12.5 24V6h4v18M19 24V10h4v14", image: "M3 5h22v18H3zM3 19l7-7 6 6 4-4 5 5M19 10h.02" };
const phIcons = (pic) => { const b = div("phi"); for (const [k, t] of pic ? [["image", "그림 넣기"]] : [["table", "표 삽입"], ["chart", "차트 삽입"], ["image", "그림 넣기"]]) { const x = document.createElement("button"); x.type = "button"; x.dataset.ins = k; x.title = t; x.setAttribute("aria-label", t); x.innerHTML = `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="${PHICON[k]}"/></svg>`; b.append(x); } return b; };
export function renderItem(it, doc, assets, o = {}) {
  const th = doc.theme, e = div("it it-" + it.type), z = e.style; e.dataset.id = it.id; z.cssText = `left:${it.x}px;top:${it.y}px;width:${it.w}px;height:${it.h}px`;
  if (it.rot) z.transform = `rotate(${it.rot}deg)`; if (it.op != null && it.op < 1) z.opacity = it.op; effects(e, it.fx, th);
  const flip = it.fh || it.fv ? `scale(${it.fh ? -1 : 1},${it.fv ? -1 : 1})` : "", sw = it.sw ?? (it.stroke ? 1 : 0), dash = DASH[it.dash]?.map((n) => n * Math.max(1, sw)).join(" "), so = it.lo;
  if (it.type === "text" || it.type === "shape") {
    if ((it.fill && it.fill !== "none") || (it.stroke && it.stroke !== "none") || it.img) {
      const s = svg("svg", { width: it.w, height: it.h }); s.style.cssText = "position:absolute;left:0;top:0;overflow:visible;" + (flip ? `transform:${flip}` : ""); const d = shapePath(it), hollow = HOLLOW.has(it.shape) && !it.path;
      if (it.img) { const id = "c" + ++gid, im = svg("image", { width: it.w, height: it.h, preserveAspectRatio: "xMidYMid slice", href: assets[it.img] || "", "clip-path": `url(#${id})`, opacity: it.fo }); s.append(svg("defs", {}, svg("clipPath", { id }, svg("path", { d })))); s.append(im); }
      const open = it.ink || it.open; s.append(svg("path", { d, fill: it.img || hollow || (open && !it.fill) ? "none" : paint(s, it.fill, th, it.w, it.h), "fill-opacity": it.fo, stroke: it.stroke ? col(it.stroke, th) : "none", "stroke-opacity": so, "stroke-width": sw, "stroke-dasharray": dash, "stroke-linejoin": "round", "stroke-linecap": it.ink ? (it.hi ? "butt" : "round") : null, "fill-rule": it.shape === "can" ? "nonzero" : "evenodd", "data-f": it.fill && it.fill !== "none" && !hollow ? 1 : null, "data-s": it.stroke && it.stroke !== "none" ? 1 : null, class: it.ink ? "inkp" : null })); if (it.ink && o.edit) s.append(svg("path", { d, fill: "none", stroke: "transparent", "stroke-width": Math.max(14, sw), class: "hit" })); if (it.hi) e.style.mixBlendMode = "multiply"; e.append(s);
    }
    if (it.tx) { const empty = isEmpty(it.tx), ph = o.edit && it.ph && it.hint && empty, t = renderText(it.tx, doc, { ...o, hint: o.edit && it.hint }); const q = it.type === "shape" && !it.path && shapeOf(it.shape)[2]; if (q) { t.style.left = q[0] * 100 + "%"; t.style.top = q[1] * 100 + "%"; t.style.width = (1 - q[0] - q[2]) * 100 + "%"; t.style.height = (1 - q[1] - q[3]) * 100 + "%"; } e.append(t); if (ph) { e.classList.add("phd"); const kind = o.kind?.(it); if ((kind === "" || kind === "pic") && it.w > 150 && it.h > 110) e.append(phIcons(kind === "pic")); } }
  } else if (it.type === "line") {
    const s = svg("svg", { width: Math.max(1, it.w), height: Math.max(1, it.h) }), c = col(it.stroke || "t:ink", th), w = sw || 2, d = linePath(it); s.style.cssText = `position:absolute;left:0;top:0;overflow:visible;${flip ? `transform:${flip};transform-origin:${it.w / 2}px ${it.h / 2}px` : ""}`;
    s.append(svg("path", { d, fill: "none", stroke: "transparent", "stroke-width": 16, class: "hit" }), svg("path", { d, fill: "none", stroke: c, "stroke-width": w, "stroke-opacity": so, "stroke-dasharray": DASH[it.dash]?.map((n) => n * w).join(" ") }), ...heads(it, c, w)); e.append(s);
  } else if (it.type === "image") {
    const f = div("pic"), i = document.createElement("img"), [l, t, r, b] = it.crop || [0, 0, 0, 0], shp = it.shape || (it.radius ? (it.radius >= 0.5 ? "ellipse" : "roundRect") : null), P = shp ? shapePath({ ...it, shape: shp, adj: it.adj || (it.radius ? [it.radius] : []) }) : ""; i.draggable = false; i.alt = it.alt || ""; i.src = assets[it.src] || ""; i.style.cssText = `position:absolute;max-width:none;width:${100 / (1 - l - r)}%;height:${100 / (1 - t - b)}%;left:${(-l / (1 - l - r)) * 100}%;top:${(-t / (1 - t - b)) * 100}%`; f.style.cssText = `position:absolute;inset:0;overflow:hidden;${P ? `clip-path:path("${P}");` : ""}${flip ? `transform:${flip}` : ""}`; const pf = picFilter(e, it.ci, th); if (pf) i.style.filter = pf; f.append(i); e.append(f);
    if (it.stroke && it.stroke !== "none" && sw) { const s = svg("svg", { width: it.w, height: it.h }, svg("path", { d: P || `M0 0H${it.w}V${it.h}H0Z`, fill: "none", stroke: col(it.stroke, th), "stroke-width": sw, "stroke-dasharray": dash, "stroke-opacity": so, "stroke-linejoin": "miter" })); s.style.cssText = "position:absolute;left:0;top:0;overflow:visible"; e.append(s); }
  } else if (it.type === "table") {
    const g = div("tb-grid"); g.style.gridTemplateColumns = it.cols.map((w) => w + "px").join(" "); g.style.gridTemplateRows = it.rows.map((h) => `minmax(${h}px,auto)`).join(" ");
    it.cells.forEach((row, r) => row.forEach((c, k) => {
      if (c.hid) return; const q = div("cel"), L = cellLook(it, r, k, th), f = L.fill; q.dataset.rc = r + "," + k; q.style.cssText = `grid-area:${r + 1}/${k + 1}/span ${c.rs || 1}/span ${c.cs || 1};background:${typeof f === "object" && f ? gradCss(f, th) : alpha(col(f, th), f && f !== "none" ? c.fo ?? 1 : 1)}`; q.append(renderText(c.tx, doc, { ...o, base: { c: L.c, b: L.b } }));
      const b = L.bd, W = (x) => (x ? x.w ?? 1.33 : 0); if (b.l || b.r || b.t || b.b) { const s = div("bdr"); s.style.cssText = `inset:${-W(b.t) / 2}px ${-W(b.r) / 2}px ${-W(b.b) / 2}px ${-W(b.l) / 2}px;` + [["left", b.l], ["right", b.r], ["top", b.t], ["bottom", b.b]].map(([n, x]) => (x ? `border-${n}:${W(x)}px ${x.d === "dash" ? "dashed" : x.d === "dot" ? "dotted" : "solid"} ${col(x.c, th)};` : "")).join(""); q.append(s); } g.append(q);
    })); e.append(g);
  } else if (it.type === "chart") { const b = div("cht"); b.innerHTML = chartSvg(it, th, face(fontOf(it.ff, th))); e.append(b); }
  return e;
}
export function bgStyle(bg, doc, assets) { if (bg?.img && assets[bg.img]) { const u = `url("${assets[bg.img]}") center/cover no-repeat`; return bg.fo != null && bg.fo < 1 ? `linear-gradient(rgba(255,255,255,${1 - bg.fo}),rgba(255,255,255,${1 - bg.fo})),${u}` : `#fff ${u}`; } if (bg?.g) return gradCss(bg.g, doc.theme); if (bg?.p) return patCss(bg.p, doc.theme); return col(bg?.c || "t:bg", doc.theme); }
export const patCss = (p, th) => { const s = /pct|dot/.test(p.p); return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="${NS}" width="8" height="8"><rect width="8" height="8" fill="${col(p.b, th)}"/><path d="${PATTERNS[p.p] || ""}" stroke="${s ? "none" : col(p.c, th)}" fill="${s ? col(p.c, th) : "none"}" stroke-width="${/^wd/.test(p.p) ? 2.6 : 1}"/></svg>`)}")`; };
export function renderSlide(s, doc, assets, o = {}) {
  const e = div("sl"), page = isPage(doc, s), num = page ? 0 : doc.slides.indexOf(s) + (doc.first ?? 1), L = page ? s : layOf(doc, s), kind = (it) => L?.items.find((i) => i.ph === it.ph)?.px?.t; e.style.cssText = `width:${doc.w}px;height:${doc.h}px`; e.style.background = bgStyle(bgOf(doc, s), doc, assets);
  for (const it of decoOf(doc, s)) { const n = renderItem(it, doc, assets, { num }); n.classList.add("deco"); delete n.dataset.id; e.append(n); }
  for (const it of s.items) { if (page && !o.edit && !o.page && it.ph) continue; const n = renderItem(it, doc, assets, { ...o, num, kind }); if (page && it.ph) n.classList.add("phd"); if (it.lock && o.edit) n.classList.add("lock"); if (it.hid) n.classList.add(o.edit ? "ghost" : "gone"); e.append(n); } return e;
}
// 미리 보기 상자: 너비 w 에 맞춰 줄인다
export function thumb(s, doc, assets, w, o) { const b = div("thumb"), k = w / doc.w; b.style.cssText = `width:${w}px;height:${doc.h * k}px`; const e = renderSlide(s, doc, assets, o); e.style.transform = `scale(${k})`; b.append(e); return b; }

/* ───────── 화면에서 고친 글 → 자료 ───────── */
export function readText(tc, tx) {
  const out = [], key = (x) => JSON.stringify({ ...x, t: 0 }, (k, v) => v), blocks = [...tc.childNodes].filter((n) => n.nodeType === 1 || n.textContent);
  for (const b of blocks) {
    const p = { r: [] }, el = b.nodeType === 1 ? b : null; if (el) { for (const a of ["al", "bu", "bc", "nt", "bk"]) if (el.dataset[a]) p[a] = el.dataset[a] === "0" ? 0 : el.dataset[a]; for (const a of ["lv", "lh", "lp", "sb", "sa", "ml", "nd", "bz"]) if (el.dataset[a] != null && el.dataset[a] !== "") p[a] = +el.dataset[a]; }
    let last = {}; const walk = (n) => {
      if (n.nodeType === 3) { const h = n.parentElement.closest("[data-m]"); let m = {}; try { m = h && b.contains(h) ? JSON.parse(h.dataset.m) : {}; } catch { /* 새로 붙은 글 */ } last = m; if (m.f) { const { f, df, ...q } = m, v = h.dataset.v, i = n.data.indexOf(v); void f; void df; if (i < 0) { if (n.data) p.r.push({ ...q, t: n.data }); return; } if (i) p.r.push({ ...q, t: n.data.slice(0, i) }); p.r.push({ ...m, t: v }); if (n.data.length > i + v.length) p.r.push({ ...q, t: n.data.slice(i + v.length) }); return; } n.data.replace(/\u200b/g, "").replace(/\u00a0/g, " ").split("\n").forEach((t, i) => { if (i) p.r.push({ ...m, t: "\v" }); if (t) p.r.push({ ...m, t }); }); }
      else if (n.nodeName === "BR") { if (n.nextSibling || (n.parentElement !== b && n.parentElement.nextSibling)) p.r.push({ ...last, t: "\v" }); else { const h = n.parentElement.closest("[data-m]"); if (h && b.contains(h) && !p.r.length) try { p.r.push({ ...JSON.parse(h.dataset.m), t: "" }); } catch { /* 빈 줄 */ } } } else n.childNodes.forEach(walk);
    };
    walk(b); if (!p.r.length) p.r.push({ t: "" }); const o = []; for (const r of p.r) { const q = o.at(-1); if (q && !q.f && !r.f && key(q) === key(r)) q.t += r.t; else o.push(r); } p.r = o.filter((r, i) => r.t || r.f || o.length === 1 || (i === 0 && o.every((x) => !x.t && !x.f))); if (!p.r.length) p.r = [o[0]]; out.push(p);
  }
  tx.p = out.length ? out : [{ r: [{ t: "" }] }]; return tx;
}
// 화면의 글 선택 ↔ [문단, 글자 위치]
export function getSel(tc) {
  const s = getSelection(); if (!s.rangeCount || !tc.contains(s.anchorNode) || !tc.contains(s.focusNode)) return null; const g = s.getRangeAt(0);
  const pos = (n, o) => { let b = n; if (n === tc) return [Math.min(o, tc.children.length - 1), o >= tc.children.length ? 1e9 : 0]; while (b.parentNode !== tc) b = b.parentNode; const r = document.createRange(); r.setStart(b, 0); r.setEnd(n, o); return [[...tc.children].indexOf(b), r.toString().replace(/\u200b/g, "").length]; };
  const a = pos(g.startContainer, g.startOffset), b = pos(g.endContainer, g.endOffset); for (const x of [a, b]) x[1] = Math.min(x[1], (tc.children[x[0]]?.textContent || "").length); return [a, b];
}
export function setSel(tc, range) {
  const find = ([p, o]) => { const b = tc.children[Math.min(p, tc.children.length - 1)]; const w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT); let n, last = null; while ((n = w.nextNode())) { if (o <= n.length) return [n, o]; o -= n.length; last = n; } return last ? [last, last.length] : [b.firstChild || b, 0]; };
  const s = getSelection(), r = document.createRange(); r.setStart(...find(range[0])); r.setEnd(...find(range[1])); s.removeAllRanges(); s.addRange(r);
}
