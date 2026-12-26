// 차트 그리기: 발표 프로그램에서 보던 모양 그대로. 자료 = { kind, title, labels, series:[{name,values}], values(값 표시), o:{ 구성 요소 } }
import { col } from "./color.js";
export const KINDS = [["column", "묶은 세로 막대형", "세로 막대형"], ["stack", "누적 세로 막대형", "세로 막대형"], ["pstack", "100% 기준 누적 세로 막대형", "세로 막대형"], ["bar", "묶은 가로 막대형", "가로 막대형"], ["barstack", "누적 가로 막대형", "가로 막대형"], ["barpstack", "100% 기준 누적 가로 막대형", "가로 막대형"], ["linep", "꺾은선형", "꺾은선형"], ["line", "표식이 있는 꺾은선형", "꺾은선형"], ["area", "영역형", "영역형"], ["areastack", "누적 영역형", "영역형"], ["pie", "원형", "원형"], ["doughnut", "도넛형", "원형"], ["scatter", "분산형", "분산형"], ["radar", "방사형", "방사형"], ["combo", "묶은 세로 막대형 - 꺾은선형", "혼합"]];
export const PALS = [["c0", "색상형 1"], ["c1", "색상형 2"], ["c2", "색상형 3"], ...[0, 1, 2, 3, 4, 5].map((i) => ["m" + i, `단색형 ${i + 1}`])];
export const isBar = (k) => /^bar/.test(k), isRound = (k) => k === "pie" || k === "doughnut";
// 계열 i 의 색 (디자인 색 이름으로)
export function tone(pal = "c0", i = 0) { if (pal[0] === "m") { const l = [0, -25, 40, -50, 60, 20, -10, 80], d = l[i % l.length]; return `t:a${pal[1]}` + (d ? "~" + d : ""); } const seq = { c0: [0, 1, 2, 3, 4, 5], c1: [0, 2, 4], c2: [1, 3, 5] }[pal] || [0, 1, 2, 3, 4, 5], r = Math.floor(i / seq.length), d = [0, -40, 40, -50, 60][r % 5]; return `t:a${seq[i % seq.length]}` + (d ? "~" + d : ""); }
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export const NF = [["", "일반 (1234.5)"], ["#,##0", "쉼표 (1,235)"], ["0%", "백분율 (12%)"], ["0.0%", "백분율 (12.3%)"], ['#,##0"원"', "원 (1,235원)"], ["#,##0.0", "소수 한 자리 (1,234.5)"]];
export const fmt = (v, nf) => { if (v == null || !Number.isFinite(+v)) return ""; const c = (n, d = 0) => (+n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }); return nf === "#,##0" ? c(v) : nf === "0%" ? Math.round(v * 100) + "%" : nf === "0.0%" ? (v * 100).toFixed(1) + "%" : nf === '#,##0"원"' ? c(v) + "원" : nf === "#,##0.0" ? c(v, 1) : String(+(+v).toPrecision(12)); };
export function ticks(lo, hi, n = 6) { if (lo === hi) { if (!lo) hi = 1; else if (lo > 0) lo = 0; else hi = 0; } const raw = (hi - lo) / n, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].map((x) => x * p).find((x) => x >= raw - 1e-12), out = [], pad = (hi - lo) * 0.05; for (let i = Math.floor((lo < 0 ? lo - pad : lo) / step + 1e-9); i <= Math.ceil((hi > 0 ? hi + pad * 0.5 : hi) / step - 1e-9); i++) out.push(+(i * step).toPrecision(12)); return out; }
const wide = (s, f) => [...String(s ?? "")].reduce((w, c) => w + (c.charCodeAt(0) > 0x2e80 ? 1 : 0.55) * f, 0), cut = (s, max, f) => { s = String(s ?? ""); if (wide(s, f) <= max) return s; while (s && wide(s + "…", f) > max) s = s.slice(0, -1); return s + "…"; };

export function chartSvg(it, th, font) {
  const o = it.o || {}, k = it.kind, w = Math.max(60, it.w), h = Math.max(50, it.h), F = (o.fs || 12) * 4 / 3, out = [], C = (c) => col(c, th), ink = C(o.tc || "t:ink~35"), line = C("t:ink~85"), round = isRound(k), hor = isBar(k);
  const T = (x, y, s, a = "middle", z = F, c = ink, b = 400, extra = "") => out.push(`<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${a}" font-size="${z.toFixed(1)}" font-weight="${b}" fill="${c}"${extra}>${esc(s)}</text>`);
  const num = (v) => (v === "" || v == null || !Number.isFinite(+v) ? null : +v), S = it.series.map((s) => ({ name: s.name, c: s.c, v: s.values.map(num) })), n = Math.max(it.labels.length, ...S.map((s) => s.v.length), 0), color = (i) => C(S[i]?.c || tone(o.pal, i)), pcol = (i) => C(it.series[0]?.pc?.[i] || tone(o.pal, i));
  if (o.bg) out.push(`<rect width="${w}" height="${h}" fill="${C(o.bg)}"/>`);
  let x0 = 10, x1 = w - 12, y0 = 10, y1 = h - 10; if (it.title) { T(w / 2, y0 + F * 1.45, it.title, "middle", F * 1.55); y0 += F * 2.3; }
  const sh = k === "scatter" && S.length > 1 ? 1 : 0, names = round ? Array.from({ length: n }, (_, i) => it.labels[i] ?? i + 1) : S.slice(sh).map((s, i) => s.name || `계열 ${i + 1}`), lg = o.lg || (names.length > 1 || round ? "b" : "n");
  const sw = (x, y, i) => { const c = round ? pcol(i) : color(i + sh); if (/^line|radar/.test(k) || (k === "combo" && i === S.length - 1)) out.push(`<path d="M${x} ${y - F * 0.33}h${F * 1.5}" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`); else out.push(`<rect x="${x + F * 0.8}" y="${y - F * 0.62}" width="${F * 0.56}" height="${F * 0.56}" fill="${c}"/>`); };
  if (lg !== "n" && names.length) {
    const U = F * 1.75;
    if (lg === "b" || lg === "t") {
      const rows = [[]]; let x = 0; for (const [i, s] of names.entries()) { const q = cut(s, w * 0.4, F), z = wide(q, F) + U + F; if (x + z > w - 20 && rows.at(-1).length) { rows.push([]); x = 0; } rows.at(-1).push([i, q, z]); x += z; }
      const show = rows.slice(0, 3), H = show.length * F * 1.5 + F * 0.4; let y = lg === "b" ? y1 - H + F * 1.3 : y0 + F; for (const r of show) { let q = (w - r.reduce((a, b) => a + b[2], 0)) / 2; for (const [i, s, z] of r) { sw(q, y, i); T(q + U, y, s, "start"); q += z; } y += F * 1.5; } if (lg === "b") y1 -= H; else y0 += H;
    } else { const W = Math.min(w * 0.35, Math.max(...names.map((s) => wide(s, F))) + U + 8), y = (y0 + y1) / 2 - (names.length - 1) * F * 0.8; names.forEach((s, i) => { const yy = y + i * F * 1.6; if (yy > y1) return; const x = lg === "r" ? w - W - 4 : 6; sw(x, yy, i); T(x + U, yy, cut(s, W - U, F), "start"); }); if (lg === "r") x1 -= W + 4; else x0 += W; }
  }
  const wrap = () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="none" font-family="${esc(font)}">${out.join("")}</svg>`;
  if (!n || !S.length) { T(w / 2, h / 2, "표시할 값이 없어요"); return wrap(); }
  const lab = it.values, lp = o.lb || "";
  if (round || k === "radar") {
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, r = Math.max(10, Math.min(x1 - x0 - 16, y1 - y0 - (k === "radar" ? F * 3 : 16)) / 2), P = (q, z) => `${(cx + Math.cos(z) * q).toFixed(2)} ${(cy + Math.sin(z) * q).toFixed(2)}`;
    if (round) {
      const v = Array.from({ length: n }, (_, i) => Math.max(0, S[0].v[i] || 0)), sum = v.reduce((a, b) => a + b, 0), r0 = k === "doughnut" ? r * (o.hole || 75) / 100 : 0; let a = -Math.PI / 2; if (!sum) { T(cx, cy, "표시할 값이 없어요"); return wrap(); }
      v.forEach((x, i) => {
        if (!x) return; const d = (x / sum) * Math.PI * 2, e = a + Math.min(d, Math.PI * 2 - 1e-4), big = d > Math.PI ? 1 : 0; out.push(`<path d="M${P(r, a)}A${r} ${r} 0 ${big} 1 ${P(r, e)}${r0 ? `L${P(r0, e)}A${r0} ${r0} 0 ${big} 0 ${P(r0, a)}` : `L${cx} ${cy}`}Z" fill="${pcol(i)}" stroke="${C(o.bg || "t:bg")}" stroke-width="2"/>`);
        if (lab) { const m = (a + e) / 2, q = lp === "out" ? r + F : r0 ? (r + r0) / 2 : r * 0.68, tt = o.pct === 0 ? fmt(x, o.nf) : Math.round((x / sum) * 100) + "%"; T(cx + Math.cos(m) * q, cy + Math.sin(m) * q + F * 0.35, tt, "middle", F, lp === "out" ? ink : "#FFFFFF"); } a += d;
      });
    } else {
      const fl = S.flatMap((s) => s.v).map((x) => x || 0), TK = ticks(Math.min(0, ...fl), Math.max(0, ...fl), 5), hi = TK.at(-1), lo = TK[0], A = (i) => -Math.PI / 2 + (i / n) * Math.PI * 2, Q = (v) => r * (v - lo) / (hi - lo);
      if (o.gy !== 0) for (const t of TK.slice(1)) out.push(`<path d="M${Array.from({ length: n }, (_, i) => P(Q(t), A(i))).join("L")}Z" fill="none" stroke="${line}"/>`); if (o.ay !== 0) for (const t of TK) T(cx - 5, cy - Q(t) + F * 0.35, fmt(t, o.nf), "end", F * 0.85);
      for (let i = 0; i < n; i++) { const [x, y] = P(r + F * 0.9, A(i)).split(" "); T(+x, +y + F * 0.35, it.labels[i] ?? i + 1, Math.abs(Math.cos(A(i))) < 0.2 ? "middle" : Math.cos(A(i)) > 0 ? "start" : "end"); } S.forEach((s, j) => out.push(`<path d="M${s.v.map((v, i) => P(Q(v || 0), A(i))).join("L")}Z" fill="none" stroke="${color(j)}" stroke-width="3" stroke-linejoin="round"/>`));
    }
    return wrap();
  }
  const stack = /stack$/.test(k), pct = /pstack$/.test(k), scat = k === "scatter", tot = Array.from({ length: n }, (_, i) => S.reduce((a, s) => a + Math.abs(s.v[i] || 0), 0) || 1), val = (s, i) => (s.v[i] == null ? null : pct ? s.v[i] / tot[i] : s.v[i]);
  const sums = (g) => Array.from({ length: n }, (_, i) => S.reduce((a, s) => { const v = val(s, i) || 0; return a + (Math.sign(v) === g ? v : 0); }, 0)), all = (stack ? [...sums(1), ...sums(-1)] : S.slice(sh).flatMap((s) => s.v)).filter((v) => v != null), nf = pct ? "0%" : o.nf;
  const TK = pct ? ((hor ? x1 - x0 : y1 - y0) < (hor ? 520 : F * 20) ? ((hor ? x1 - x0 : 999) < 300 ? [0, 0.5, 1] : [0, 0.2, 0.4, 0.6, 0.8, 1]) : [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]) : ticks(Math.min(0, ...all), Math.max(0, ...all), Math.max(3, Math.min(9, Math.floor((hor ? x1 - x0 : y1 - y0) / (hor ? 90 : F * 2.6))))), lo = o.min ?? TK[0], hi = o.max ?? TK.at(-1), names2 = Array.from({ length: n }, (_, i) => String(it.labels[i] ?? i + 1));
  if (o.ty) { T(0, 0, o.ty, "middle", F, ink, 400, ` transform="translate(${(x0 + F).toFixed(1)} ${((y0 + y1) / 2).toFixed(1)}) rotate(-90)"`); x0 += F * 1.7; } if (o.tx) { T((x0 + x1) / 2, y1 - F * 0.4, o.tx); y1 -= F * 1.7; }
  const left = hor ? (o.ax === 0 ? 0 : Math.min(w * 0.35, Math.max(...names2.map((s) => wide(s, F))) + 10)) : o.ay === 0 ? 0 : Math.max(...TK.map((v) => wide(fmt(v, nf), F))) + 10, L = x0 + left, R = x1 - (hor ? 6 : 0), B = y1 - ((hor ? o.ay : o.ax) === 0 ? 2 : F * 1.7), y = y0 + 4, pw = Math.max(10, R - L), ph = Math.max(10, B - y);
  const V = (v) => (hor ? L + ((v - lo) / (hi - lo)) * pw : B - ((v - lo) / (hi - lo)) * ph), axis = `stroke="${line}" stroke-width="1"`;
  if (o.gy !== 0) for (const v of TK) out.push(`<path d="${hor ? `M${V(v).toFixed(1)} ${y}V${B}` : `M${L} ${V(v).toFixed(1)}H${R}`}" ${axis}/>`); if (o.gx && !scat) for (let i = 0; i <= n; i++) out.push(`<path d="${hor ? `M${L} ${(y + (ph * i) / n).toFixed(1)}H${R}` : `M${(L + (pw * i) / n).toFixed(1)} ${y}V${B}`}" ${axis}/>`);
  if (o.ay !== 0) for (const v of TK) hor ? T(V(v), B + F * 1.35, fmt(v, nf)) : T(L - 8, V(v) + F * 0.35, fmt(v, nf), "end");
  if (scat) {
    const xs = S.length > 1 ? S[0].v : Array.from({ length: n }, (_, i) => i + 1), XT = ticks(Math.min(0, ...xs.map((v) => v || 0)), Math.max(...xs.map((v) => v || 0)), 6), X = (v) => L + ((v - XT[0]) / (XT.at(-1) - XT[0])) * pw; if (o.gx !== 0) for (const v of XT) out.push(`<path d="M${X(v).toFixed(1)} ${y}V${B}" ${axis}/>`); if (o.ax !== 0) for (const v of XT) T(X(v), B + F * 1.35, fmt(v));
    S.slice(sh).forEach((s, j) => s.v.forEach((v, i) => { if (v == null) return; out.push(`<circle cx="${X(xs[i] || 0).toFixed(1)}" cy="${V(v).toFixed(1)}" r="${(F * 0.3).toFixed(1)}" fill="${color(j + sh)}"/>`); if (lab) T(X(xs[i] || 0), V(v) - F * 0.6, fmt(v, nf)); })); return wrap();
  }
  const b = (hor ? ph : pw) / n, base = V(Math.max(lo, Math.min(hi, 0))); out.push(`<path d="${hor ? `M${base.toFixed(1)} ${y}V${B}` : `M${L} ${base.toFixed(1)}H${R}`}" ${axis}/>`);
  if (o.ax !== 0) { if (hor) names2.forEach((s, i) => T(L - 8, B - b * (i + 0.5) + F * 0.35, cut(s, left - 6, F), "end")); else { const every = Math.max(1, Math.ceil((Math.max(...names2.map((s) => Math.min(wide(s, F), 120))) + 6) / b)); names2.forEach((s, i) => { if (i % every === 0) T(L + b * (i + 0.5), B + F * 1.35, cut(s, b * every - 4, F)); }); } }
  const bars = k === "combo" ? S.slice(0, -1) : /^(column|bar|stack|pstack)/.test(k) ? S : [], gap = (o.gap ?? (stack ? 150 : hor ? 182 : 219)) / 100, step = stack ? 0 : 1.27, m = bars.length || 1, bw = b / (gap + 1 + (m - 1) * step), up = Array(n).fill(0), dn = Array(n).fill(0);
  bars.forEach((s, j) => s.v.forEach((_, i) => {
    const v = val(s, i); if (v == null) return; let a = 0; if (stack) { const z = v >= 0 ? up : dn; a = z[i]; z[i] += v; }
    const at = hor ? B - b * i - bw * (gap / 2 + 1 + j * step) : L + b * i + bw * (gap / 2 + j * step), p = V(a), q = V(a + v), z0 = Math.min(p, q), z = Math.abs(p - q), fill = o.vary && S.length === 1 ? pcol(i) : color(j);
    out.push(hor ? `<rect x="${z0.toFixed(1)}" y="${at.toFixed(1)}" width="${z.toFixed(1)}" height="${bw.toFixed(1)}" fill="${fill}"/>` : `<rect x="${at.toFixed(1)}" y="${z0.toFixed(1)}" width="${bw.toFixed(1)}" height="${z.toFixed(1)}" fill="${fill}"/>`);
    if (lab) { const inn = stack || lp === "in" || lp === "ctr", c = inn ? "#FFFFFF" : ink, t = fmt(s.v[i], o.nf); if (hor) T(inn ? (p + q) / 2 : q + (v < 0 ? -5 : 5), at + bw / 2 + F * 0.35, t, inn ? "middle" : v < 0 ? "end" : "start", F, c); else T(at + bw / 2, inn ? (p + q) / 2 + F * 0.35 : v < 0 ? q + F * 1.1 : q - 5, t, "middle", F, c); }
  }));
  if (/^(line|area|combo)/.test(k)) {
    const acc = Array(n).fill(0); S.forEach((s, j) => {
      if (k === "combo" && j < S.length - 1) return; const pts = [], low = []; s.v.forEach((v, i) => { if (v == null && k !== "areastack") return; const a = k === "areastack" ? acc[i] : 0; if (k === "areastack") acc[i] += v || 0; const x = k.startsWith("area") && n > 1 ? L + (pw * i) / (n - 1) : L + b * (i + 0.5); pts.push([x, V(a + (v || 0)), v]); low.push([x, V(a)]); }); if (!pts.length) return; const J = (l) => l.map(([x, z]) => `${x.toFixed(1)} ${z.toFixed(1)}`).join("L");
      if (k.startsWith("area")) out.push(`<path d="M${J(pts)}L${J(low.reverse())}Z" fill="${color(j)}"/>`); else { out.push(`<path d="M${J(pts)}" fill="none" stroke="${color(j)}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`); if (k === "line") for (const [x, z] of pts) out.push(`<circle cx="${x.toFixed(1)}" cy="${z.toFixed(1)}" r="4" fill="${color(j)}"/>`); } if (lab) for (const [x, z, v] of pts) T(x, z - F * 0.6, fmt(v, nf));
    });
  }
  return wrap();
}
export const blankChart = (kind = "column") => (isRound(kind) ? { kind, title: "판매", labels: ["1분기", "2분기", "3분기", "4분기"], series: [{ name: "판매", values: [8.2, 3.2, 1.4, 1.2] }], o: {} } : kind === "scatter" ? { kind, title: "Y 값", labels: ["1", "2", "3"], series: [{ name: "X 값", values: [0.7, 1.8, 2.6] }, { name: "Y 값", values: [2.7, 3.2, 0.8] }], o: {} } : { kind, title: "차트 제목", labels: ["항목 1", "항목 2", "항목 3", "항목 4"], series: [{ name: "계열 1", values: [4.3, 2.5, 3.5, 4.5] }, { name: "계열 2", values: [2.4, 4.4, 1.8, 2.8] }, { name: "계열 3", values: [2, 2, 3, 5] }], o: {} });
