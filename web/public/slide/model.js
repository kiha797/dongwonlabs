// 발표 자료의 바탕: 디자인(테마 · 슬라이드 마스터 · 레이아웃), 새 슬라이드, 글 다루기. 좌표는 1280×720 기준 화소, 글자 크기는 포인트(pt)
import { col, lum, rgb } from "./color.js";
export { col };
export const uid = () => Math.random().toString(36).slice(2, 9);
export const PT = 4 / 3, VER = 2;
export const FONTS = ["맑은 고딕", "굴림", "돋움", "바탕", "궁서", "나눔고딕", "나눔명조", "Pretendard", "Arial", "Calibri", "Tahoma", "Verdana", "Georgia", "Times New Roman", "Courier New"];
const A = ["#4472C4", "#ED7D31", "#A5A5A5", "#FFC000", "#5B9BD5", "#70AD47"];
export const THEMES = [
  { id: "basic", name: "기본", bg: "#FFFFFF", bg2: "#E7E6E6", ink: "#000000", sub: "#44546A", a: A, font: "맑은 고딕", deco: "plain" },
  { id: "indigo", name: "인디고", bg: "#FFFFFF", bg2: "#EEF0FF", ink: "#0F172A", sub: "#475569", a: ["#4F5BFF", "#14B8A6", "#F59E0B", "#EF4444", "#8B5CF6", "#0EA5E9"], font: "맑은 고딕", deco: "bar" },
  { id: "night", name: "밤하늘", bg: "#0F172A", bg2: "#1E293B", ink: "#F8FAFC", sub: "#B6C2D4", a: ["#818CF8", "#2DD4BF", "#FBBF24", "#F87171", "#C084FC", "#38BDF8"], font: "맑은 고딕", deco: "rule" },
  { id: "forest", name: "숲", bg: "#FBFDF9", bg2: "#E7F2E4", ink: "#1C2B1F", sub: "#4F6354", a: ["#2F7D4F", "#A3B72C", "#D98324", "#B5473C", "#3B7F8C", "#7A5C99"], font: "맑은 고딕", deco: "band" },
  { id: "sunset", name: "노을", bg: "#FFFBF7", bg2: "#FFE9DB", ink: "#3A2420", sub: "#7B5B52", a: ["#E2572B", "#F2A33A", "#B8336A", "#5B7DB1", "#6A994E", "#8D6A9F"], font: "맑은 고딕", deco: "corner" },
  { id: "ocean", name: "바다", bg: "#F7FBFF", bg2: "#DCEBFA", ink: "#0B2545", sub: "#47617F", a: ["#1366B8", "#13A3B5", "#F4B942", "#E4572E", "#5E60CE", "#48BFE3"], font: "맑은 고딕", deco: "head" },
  { id: "mono", name: "흑백", bg: "#FFFFFF", bg2: "#F1F1F1", ink: "#111111", sub: "#555555", a: ["#111111", "#666666", "#999999", "#C62828", "#1565C0", "#2E7D32"], font: "맑은 고딕", deco: "frame" },
];
// 색만 바꾸는 묶음 (디자인 → 색)
export const COLORSETS = [["기본", "#000000", "#44546A", "#E7E6E6", A], ["회색조", "#000000", "#404040", "#F2F2F2", ["#262626", "#595959", "#7F7F7F", "#A6A6A6", "#BFBFBF", "#D9D9D9"]], ["따뜻한 파랑", "#1B2A41", "#324A5F", "#E8EEF4", ["#3A6EA5", "#C0504D", "#8CA84B", "#7A6199", "#3FA0B5", "#E58A3C"]], ["파랑", "#0B2545", "#134074", "#E3EEF9", ["#0F6FC6", "#009DD9", "#0BD0D9", "#10CF9B", "#7CCA62", "#A5C249"]], ["초록", "#1F2A1F", "#3B5341", "#E8F1E4", ["#549E39", "#8AB833", "#C0CF3A", "#029676", "#4AB5C4", "#0989B1"]], ["주황", "#33221A", "#6B4A3A", "#FBEBDD", ["#E48312", "#BD582C", "#865640", "#9B8357", "#C2BC80", "#94A088"]], ["빨강", "#2B1717", "#5A3131", "#F8E7E5", ["#A5300F", "#D55816", "#E19825", "#B19C7D", "#7F5F52", "#B27D49"]], ["보라", "#241B35", "#4E3B6E", "#EFE9F6", ["#7A5AA6", "#9B7FC4", "#C65FA5", "#5877C7", "#45A5C4", "#8AA84F"]], ["분홍", "#33172A", "#6A3A58", "#FBE6F1", ["#C9437D", "#E8769C", "#8F5AA8", "#5B79C2", "#4DAA9C", "#E0A33C"]], ["민트", "#12302D", "#33605B", "#E0F3F0", ["#0F9D8A", "#54C6B4", "#F2A65A", "#E5625E", "#5B8DEF", "#9AA64B"]]];
export const FONTSETS = [["맑은 고딕", "맑은 고딕"], ["나눔고딕", "나눔고딕"], ["나눔명조", "나눔고딕"], ["Pretendard", "Pretendard"], ["돋움", "돋움"], ["굴림", "굴림"], ["바탕", "바탕"], ["궁서", "바탕"], ["맑은 고딕", "바탕"], ["Arial", "맑은 고딕"], ["Georgia", "맑은 고딕"], ["Times New Roman", "바탕"]];
export const fontOf = (ff, th) => (!ff ? th.font : ff === "+h" ? th.fontH || th.font : ff);
export const run = (t, o = {}) => ({ t, ...o });
export const para = (t, o = {}, r = {}) => ({ ...o, r: [run(t, r)] });
// 글 상자 만들기: d = 바탕 글 모양, ls = 목록 수준마다의 모양
export const text = (t, d = {}, o = {}) => ({ d: { sz: 18, c: "t:ink", ...d }, va: "t", in: [9.6, 4.8, 9.6, 4.8], p: (Array.isArray(t) ? t : [t]).map((x) => (typeof x === "string" ? para(x) : x)), ...o });
export const item = (type, x, y, w, h, o = {}) => ({ id: uid(), type, x, y, w, h, ...o });
const clone = (v) => structuredClone(v), J = JSON.stringify;

/* ───────── 슬라이드 마스터 · 레이아웃 ───────── */
export const HF = new Set(["dt", "ftr", "num"]);
const levels = (sz, o = {}) => sz.map((s, i) => ({ sz: s, bu: "dot", ml: 18 + 36 * i, nd: -18, sb: i ? 5 : 10, lh: 0.9, ...o }));
const HINT = { title: "제목을 입력하십시오", sub: "부제목을 입력하십시오", text: "텍스트를 입력하십시오", pic: "그림을 추가하려면 가운데 아이콘을 클릭하십시오" };
const LV = ["마스터 텍스트 스타일을 편집하려면 클릭", "둘째 수준", "셋째 수준", "넷째 수준", "다섯째 수준"];
const phTitle = (x, y, w, h, d = {}, o = {}) => item("text", x, y, w, h, { ph: "title", px: { t: "title" }, tx: text([para(HINT.title)], { sz: 44, ff: "+h", ...d }, { va: "m", fit: "shrink", ls: [{ lh: 0.9 }], ...o }) });
const phText = (ph, x, y, w, h, sz, d = {}, o = {}, i = 1, hint = HINT.text) => item("text", x, y, w, h, { ph, px: { t: "body", i }, tx: text([para(hint)], { sz, ...d }, { fit: "shrink", ls: [{ sb: 10, lh: 0.9 }], ...o }) });
const phBody = (ph, x, y, w, h, i = 1, sz = [28, 24, 20, 18, 18], o = {}) => item("text", x, y, w, h, { ph, px: { t: "", i }, tx: text(LV.map((t, k) => ({ ...(k ? { lv: k } : {}), r: [run(k ? t : HINT.text)] })), { sz: sz[0] }, { fit: "shrink", ls: levels(sz), ...o }) });
const phFoot = (W, H) => { const y = H - 52.67, m = W * 0.06875, w = W * 0.225; return [["dt", "dt", m, w, "l", 10], ["ftr", "ftr", W * 0.33125, W * 0.3375, "c", 11], ["num", "sldNum", W - m - w, w, "r", 12]].map(([ph, t, x, ww, al, i]) => item("text", x, y, ww, 38.33, { ph, px: { t, i }, tx: text([{ r: [ph === "num" ? { t: "‹#›", f: "num" } : ph === "dt" ? { t: "", f: "date", df: "ymd" } : { t: "바닥글" }] }], { sz: 12, c: "t:ink~35", al }, { va: "m" }) })); };
const rect = (x, y, w, h, c, o = {}) => item("shape", x, y, w, h, { shape: "rect", fill: c, tx: text("", { al: "c", c: "#FFFFFF" }, { va: "m" }), ...o });
// 디자인마다의 꾸밈. m = 모든 슬라이드, t = 제목 슬라이드, s = 구역 머리글. pad = 제목 자리 옮김, title = 제목 글 모양
const DECO = {
  plain: () => ({}),
  bar: (W, H) => ({ m: [rect(80, 128, 60, 4, "t:a0")], t: [rect(0, 0, 24, H, "t:a0"), rect(120, 356, 90, 5, "t:a0")], s: [rect(0, 0, W, H, "t:a0")], left: 1, dark: 1, title: { sz: 32, b: 1 }, big: 48, top: 1 }),
  rule: (W, H) => ({ m: [rect(88, H - 62, W - 176, 1.5, "t:sub")], t: [rect(0, 0, W, 10, "t:a0"), rect(W / 2 - 60, 374, 120, 4, "t:a1")], s: [rect(88, 486, 200, 5, "t:a1")], title: { sz: 38, b: 1 }, big: 54 }),
  band: (W, H) => ({ m: [rect(0, 0, 18, H, "t:a0"), rect(18, 0, 6, H, "t:a1")], t: [rect(0, H - 120, W, 120, "t:a0"), rect(0, H - 128, W, 8, "t:a1")], s: [rect(0, 0, W * 0.32, H, "t:a0")], left: 1, title: { sz: 38, b: 1 }, big: 54, secX: W * 0.36 }),
  corner: (W, H) => ({ m: [item("shape", W - 150, 0, 150, 150, { shape: "rtTriangle", fill: "t:bg2", rot: 180, tx: text("") })], t: [item("shape", 0, H - 300, 420, 300, { shape: "rtTriangle", fill: "t:a0", tx: text("") }), item("shape", W - 360, 0, 360, 240, { shape: "rtTriangle", fill: "t:a1", rot: 180, tx: text("") })], s: [rect(0, 0, W, 14, "t:a0")], title: { sz: 38, b: 1 }, big: 54 }),
  head: (W, H) => ({ m: [rect(0, 0, W, 16, "t:a0"), rect(0, 16, W, 4, "t:a1")], t: [rect(0, 0, W, H * 0.56, "t:a0"), rect(0, H * 0.56, W, 8, "t:a1")], s: [rect(0, 0, W, H, "t:a0")], dark: 1, tdark: 1, title: { sz: 38, b: 1 }, big: 54 }),
  frame: (W, H) => ({ m: [rect(88, 172, W - 176, 1.5, "t:ink")], t: [item("shape", 40, 40, W - 80, H - 80, { shape: "rect", stroke: "t:ink", sw: 2, tx: text("") })], s: [rect(0, 0, 90, H, "t:ink")], title: { sz: 38, b: 1 }, big: 54 }),
};
export const LAYOUTS = [["title", "제목 슬라이드"], ["body", "제목 및 내용"], ["section", "구역 머리글"], ["two", "콘텐츠 2개"], ["compare", "비교"], ["only", "제목만"], ["blank", "빈 화면"], ["capbody", "캡션 있는 콘텐츠"], ["cappic", "캡션 있는 그림"], ["vtext", "제목 및 세로 텍스트"], ["vtitle", "세로 제목 및 텍스트"], ["big", "강조 문구"]];
export function buildDesign(th, W = 1280, H = 720) {
  const X = (n) => Math.round(n * W / 12.8) / 100, Y = (n) => Math.round(n * H / 7.2) / 100, D = (DECO[th.deco] || DECO.plain)(W, H), al = D.left ? "l" : "c", T = D.title || {}, tY = D.top ? 32 : 38.33, tH = D.top ? 92 : 139.17, bY = D.top ? 160 : 191.67, bH = D.top ? 490 : 456.83;
  const title = () => phTitle(X(D.top ? 70 : 88), Y(tY), X(D.top ? 1140 : 1104), Y(tH), T), w = "#FFFFFF", foot = () => phFoot(W, H), pic = (x, y, ww, h) => item("text", x, y, ww, h, { ph: "pic", px: { t: "pic", i: 1 }, tx: text([para(HINT.pic)], { sz: 24 }, {}) });
  const master = { id: "master", name: th.name + " 슬라이드 마스터", bg: { c: "t:bg" }, items: [...(D.m || []), title(), phBody("body", X(D.top ? 70 : 88), Y(bY), X(D.top ? 1140 : 1104), Y(bH)), ...foot()] }; master.items.find((i) => i.ph === "title").tx.p = [para("마스터 제목 스타일 편집")]; master.items.find((i) => i.ph === "body").tx.p[0].r[0].t = LV[0];
  const L = {
    title: () => [...(D.t || []), phTitle(X(D.left ? 120 : 160), Y(D.top ? 200 : 117.84), X(D.left ? 1040 : 960), Y(D.top ? 144 : 250.67), { sz: D.big || 60, al, ...(T.b ? { b: 1 } : {}), ...(D.tdark ? { c: w } : {}) }, { va: "b" }), phText("sub", X(D.left ? 120 : 160), Y(D.tdark ? 430 : 378.17), X(D.left ? 1040 : 960), Y(D.t?.length ? 120 : 173.83), 24, { al, ...(D.top ? { c: "t:sub" } : {}) }, {}, 1, HINT.sub)],
    body: () => [title(), phBody("body", X(D.top ? 70 : 88), Y(bY), X(D.top ? 1140 : 1104), Y(bH))],
    section: () => { const x = D.secX || X(87.33), ww = W - x - X(88); return [...(D.s || []), phTitle(x, Y(179.5), ww, Y(299.5), { sz: D.big || 60, ...(T.b ? { b: 1 } : {}), ...(D.dark ? { c: w } : {}) }, { va: "b" }), phText("body", x, Y(490), ww, Y(140), 24, { c: D.dark ? "#E8EAFF" : "t:ink~35" })]; },
    two: () => [title(), phBody("body", X(D.top ? 70 : 88), Y(bY), X(544), Y(bH)), phBody("body2", X(648), Y(bY), X(D.top ? 562 : 544), Y(bH), 2)],
    compare: () => [title(), phText("body", X(89.7), Y(176.5), X(541.5), Y(86.5), 24, { b: 1 }, { va: "b" }), phBody("body2", X(89.7), Y(263), X(541.5), Y(386.8), 2), phText("body3", X(648), Y(176.5), X(544.2), Y(86.5), 24, { b: 1 }, { va: "b" }, 3), phBody("body4", X(648), Y(263), X(544.2), Y(386.8), 4)],
    only: () => [title()], blank: () => [],
    capbody: () => [phTitle(X(89.7), Y(48), X(412.8), Y(168), { sz: 32, ...(T.b ? { b: 1 } : {}) }, { va: "b" }), phBody("body", X(544.2), Y(103.7), X(648), Y(511.8), 1, [32, 28, 24, 20, 20]), phText("body2", X(89.7), Y(216), X(412.8), Y(400.3), 16, {}, {}, 2)],
    cappic: () => [phTitle(X(89.7), Y(48), X(412.8), Y(168), { sz: 32, ...(T.b ? { b: 1 } : {}) }, { va: "b" }), pic(X(544.2), Y(103.7), X(648), Y(511.8)), phText("body", X(89.7), Y(216), X(412.8), Y(400.3), 16, {}, {}, 2)],
    vtext: () => [title(), phBody("body", X(88), Y(bY), X(1104), Y(bH), 1, undefined, { vert: "ltr" })],
    vtitle: () => [phTitle(X(916), Y(38.33), X(276), Y(610.17), { sz: T.sz || 44 }, { vert: "ltr" }), phBody("body", X(88), Y(38.33), X(812), Y(610.17), 1, undefined, { vert: "ltr" })],
    big: () => [phTitle(X(130), Y(210), X(1020), Y(210), { sz: 48, b: 1, al: "c", c: "t:a0" }, { va: "m" }), phText("sub", X(230), Y(440), X(820), Y(80), 22, { al: "c", c: "t:sub" }, {}, 1, "덧붙이는 설명을 입력하십시오")],
  };
  const full = new Set(D.dark ? ["section"] : []);
  return { master, layouts: LAYOUTS.map(([k, name]) => { const o = { id: k, name, items: [...L[k](), ...foot()] }; if ((k === "title" && D.t?.length) || full.has(k) || (k === "section" && D.s?.length) || k === "big") o.nom = 1; if (th.deco === "bar" && /^(vtitle|capbody|cappic|blank)$/.test(k)) o.nom = 1; if (th.deco === "frame" && /^(vtitle|capbody|cappic|blank)$/.test(k)) o.nom = 1; return o; }) };
}
export const layOf = (doc, s) => doc.layouts.find((l) => l.id === s.lay) || null;
export const isPage = (doc, s) => s === doc.master || doc.layouts.includes(s);
// 슬라이드 뒤에 깔리는 그림 (마스터 · 레이아웃의 도형 · 로고)
export const decoOf = (doc, s) => { if (s === doc.master || s.nod) return []; const L = isPage(doc, s) ? null : layOf(doc, s), top = isPage(doc, s) ? s : L; return [...(!top?.nom ? doc.master.items.filter((i) => !i.ph) : []), ...(L ? L.items.filter((i) => !i.ph) : [])]; };
export const bgOf = (doc, s) => s.bg || (s === doc.master ? null : layOf(doc, s)?.bg) || doc.master.bg || { c: "t:bg" };
// 레이아웃의 자리 → 슬라이드에 놓을 빈 자리
export const spawn = (q) => ({ ...clone({ ...q, px: undefined }), id: uid(), hint: q.tx.p[0].r[0].t, tx: { ...clone(q.tx), p: [{ r: [run("")] }] } });
export const spawnHf = (q, hf) => { const n = clone({ ...q, px: undefined }); n.id = uid(); if (q.ph === "ftr") n.tx.p = [para(hf.ftr || "")]; if (q.ph === "dt") n.tx.p = [{ r: [hf.dtText != null ? run(hf.dtText) : { t: "", f: "date", df: hf.df || "ymd" }] }]; return n; };
export const newSlide = (doc, k = "body") => { const L = doc.layouts.find((l) => l.id === k) || doc.layouts[Math.min(1, doc.layouts.length - 1)], s = { id: uid(), lay: L.id, items: L.items.filter((i) => i.ph && !HF.has(i.ph)).map(spawn), notes: "", tr: { k: "none" } }; for (const it of s.items) for (const n of Object.keys(it)) if (it[n] === undefined) delete it[n]; if (doc.hf) for (const q of L.items) if (HF.has(q.ph) && doc.hf[q.ph] && !(doc.hf.notTitle && L.id === "title")) s.items.push(spawnHf(q, doc.hf)); return s; };
export const newDoc = (id = "basic", w = 1280, h = 720) => { const th = clone(typeof id === "object" ? id : THEMES.find((t) => t.id === id) || THEMES[0]), d = { v: VER, w, h, theme: th, ...buildDesign(th, w, h), slides: [] }; d.slides.push(newSlide(d, "title")); return d; };

// 물려받기: 마스터 · 레이아웃을 고치면, 따로 고치지 않은 값만 새 값으로 따라간다
const KEYS = ["x", "y", "w", "h", "rot", "fill", "stroke", "sw", "dash", "fx"], TKEYS = ["va", "in", "fit", "vert", "cols"];
export function follow(c, a, b) {
  const put = (o, k, v) => { if (v === undefined) delete o[k]; else o[k] = clone(v); }; let n = 0;
  for (const k of KEYS) if (J(c[k]) === J(a[k]) && J(a[k]) !== J(b[k])) { put(c, k, b[k]); n++; }
  if (c.tx && a.tx && b.tx) {
    for (const k of TKEYS) if (J(c.tx[k]) === J(a.tx[k]) && J(a.tx[k]) !== J(b.tx[k])) { put(c.tx, k, b.tx[k]); n++; }
    const sub = (o, p, q) => { for (const k of new Set([...Object.keys(p), ...Object.keys(q)])) if (J(o[k]) === J(p[k]) && J(p[k]) !== J(q[k])) { put(o, k, q[k]); n++; } };
    sub(c.tx.d, a.tx.d, b.tx.d); if (b.tx.ls) { c.tx.ls ||= clone(a.tx.ls || []); b.tx.ls.forEach((q, i) => { c.tx.ls[i] ||= {}; sub(c.tx.ls[i], a.tx.ls?.[i] || {}, q); }); }
  } return n;
}
// 마스터의 본문 자리는 문단마다 한 수준씩 보여 준다 → 문단에 준 모양을 수준 모양으로 옮긴다
export const RKEYS = ["sz", "c", "b", "i", "u", "s", "cap", "ff", "gf", "ol", "tsh", "tgl", "sp"], PKEYS = ["bu", "bc", "bk", "bz", "ml", "nd", "lh", "lp", "sb", "sa", "al", "nt"];
export function liftLevels(tx) {
  if (!tx.ls || tx.p.length < 2) { const p = tx.p[0]; if (p && p.r.length === 1) { for (const k of RKEYS) if (p.r[0][k] !== undefined) { tx.d[k] = p.r[0][k]; delete p.r[0][k]; if (tx.ls?.[0]) delete tx.ls[0][k]; } } if (p) for (const k of PKEYS) if (p[k] !== undefined) { if (k === "al") tx.d.al = p.al; else { tx.ls ||= [{}]; tx.ls[0][k] = p[k]; } delete p[k]; } return; }
  for (const p of tx.p) { const i = p.lv || 0, L = (tx.ls[i] ||= {}); for (const k of PKEYS) if (p[k] !== undefined) { L[k] = p[k]; delete p[k]; } const r = p.r.find((x) => x.t) || p.r[0]; for (const k of RKEYS) if (r[k] !== undefined) { L[k] = r[k]; for (const x of p.r) delete x[k]; if (!i && k in tx.d) tx.d[k] = L[k]; } }
}
export function propagate(doc, old) {                 // old = 고치기 전 { master, layouts }
  for (const i of [...doc.master.items, ...doc.layouts.flatMap((l) => l.items)]) if (i.ph && i.tx && !HF.has(i.ph)) liftLevels(i.tx);
  const by = (l, ph) => l?.items.find((i) => i.ph === ph), base = (ph) => (/^body|^sub|^pic/.test(ph) ? "body" : ph);
  for (const L of doc.layouts) for (const i of L.items) if (i.ph) { const a = by(old.master, base(i.ph)), b = by(doc.master, base(i.ph)); if (a && b) follow(i, a, b); }
  for (const s of doc.slides) { const L = layOf(doc, s), O = old.layouts.find((l) => l.id === s.lay); if (!L || !O) continue; for (const i of s.items) if (i.ph) { const a = by(O, i.ph), b = by(L, i.ph); if (a && b) { follow(i, a, b); if (i.hint && !HF.has(i.ph)) i.hint = b.tx.p[0].r[0].t; if (i.ph === "ftr" && J(i.tx.p) === J(a.tx.p)) i.tx.p = clone(b.tx.p); } } }
}
// 디자인 바꾸기: 마스터와 레이아웃을 새로 만들고, 슬라이드는 고친 것을 지키며 따라간다
export function applyTheme(doc, th) {
  const old = { master: doc.master, layouts: doc.layouts }, n = buildDesign(th, doc.w, doc.h); doc.theme = clone(th); doc.master = n.master;
  doc.layouts = [...n.layouts, ...old.layouts.filter((l) => !n.layouts.some((x) => x.id === l.id) && doc.slides.some((s) => s.lay === l.id))];
  const by = (l, ph) => l?.items.find((i) => i.ph === ph); for (const s of doc.slides) { const L = layOf(doc, s), O = old.layouts.find((l) => l.id === s.lay); if (!L || !O || L === O) continue; for (const i of s.items) if (i.ph) { const a = by(O, i.ph), b = by(L, i.ph); if (a && b) follow(i, a, b); } }
}
export function variants(th) {                         // 같은 디자인의 색 4가지
  const base = THEMES.find((t) => t.id === th.id) || th, a = base.a, dark = lum(base.bg) < 0.2, flip = { bg: dark ? "#FFFFFF" : "#1F1F1F", bg2: dark ? "#EDF0F5" : "#3A3A3A", ink: dark ? "#1F2937" : "#FFFFFF", sub: dark ? "#4B5563" : "#D0D0D0" };
  return [{ ...base }, { ...base, ...flip }, { ...base, bg: base.bg2, bg2: base.bg, a: [a[1], a[2], a[0], ...a.slice(3)] }, { ...base, a: [a[4], a[5], a[0], a[1], a[2], a[3]] }].map((t) => ({ ...clone(t), id: th.id, name: th.name, font: th.font, ...(th.fontH ? { fontH: th.fontH } : {}) }));
}
// 다른 레이아웃 입히기 · 원래대로
export function relayout(doc, s, id, reset) {
  const L = doc.layouts.find((l) => l.id === id); if (!L) return; const left = s.items.filter((i) => i.ph), used = new Set(), out = [], kin = (a, b) => a === b || (/^(body|sub|pic)/.test(a) && /^(body|sub|pic)/.test(b)), has = (i) => i.type !== "text" || !isEmpty(i.tx);
  const slots = L.items.filter((q) => q.ph && !HF.has(q.ph)), take = (f) => { const o = left.find((x) => !used.has(x) && f(x)); if (o) used.add(o); return o; }, pick = new Map();
  for (const q of slots) { const o = take((x) => x.ph === q.ph && has(x)); if (o) pick.set(q, o); } for (const q of slots) if (!pick.has(q)) { const o = take((x) => kin(x.ph, q.ph) && !HF.has(x.ph) && has(x)); if (o) pick.set(q, o); }
  for (const q of slots) { const o = pick.get(q); if (!o) { out.push(spawn(q)); continue; } if (o.type !== "text") { const k = Math.min(q.w / o.w, q.h / o.h), g = o.type === "table" ? {} : { w: o.w * k, h: o.h * k }; Object.assign(o, { ph: q.ph, x: q.x + (q.w - (g.w ?? o.w)) / 2, y: q.y + (q.h - (g.h ?? o.h)) / 2, ...g }); out.push(o); continue; }
    const n = spawn(q); n.id = o.id; n.tx.p = o.tx.p; if (reset) for (const p of n.tx.p) { for (const k of PKEYS) delete p[k]; for (const r of p.r) for (const k of [...RKEYS, "hl", "va"]) delete r[k]; tidy(p); } if (!reset) for (const k of ["fill", "stroke", "sw", "fx", "anim"]) if (o[k] !== undefined) n[k] = o[k]; out.push(n); }
  for (const q of L.items) if (HF.has(q.ph)) { const o = take((x) => x.ph === q.ph); if (o) out.push({ ...spawnHf(q, {}), id: o.id, tx: { ...clone(q.tx), p: o.tx.p } }); }
  const rest = s.items.filter((i) => !used.has(i) && !(i.ph && !has(i))); for (const i of rest) { delete i.ph; delete i.hint; } s.lay = id; s.items = [...out, ...rest]; for (const it of s.items) for (const n of Object.keys(it)) if (it[n] === undefined) delete it[n];
}
// 예전에 저장한 자료를 지금 형식으로
export function upgrade(d) {
  if (d.v === VER) return d; const th = d.theme; th.deco ||= "plain"; if (!d.master) { const n = buildDesign({ ...th, deco: "plain" }, d.w, d.h); d.master = n.master; d.layouts = n.layouts; }
  for (const s of d.slides) {
    if (!s.lay) s.lay = "blank"; if (typeof s.tr !== "object") s.tr = { k: { fade: "fade", push: "push", wipe: "wipe", zoom: "zoom" }[s.tr] || "none" }; const an = []; for (const i of s.items) { if (i.shadow) { i.fx = { sh: { ...SH0 } }; delete i.shadow; } if (i.pn) { i.ph = "num"; delete i.pn; } if (i.an) { const key = i.g ? "g:" + i.g : i.id; if (!an.some((a) => a.it === key)) an.push({ id: uid(), it: key, cls: "entr", fx: i.an, ...(i.an === "fly" ? { o: "b" } : {}), st: "click", d: 0.5 }); delete i.an; } if (i.slot) { i.ph = "pic"; i.type = "text"; i.hint = HINT.pic; delete i.slot; delete i.shape; } } if (an.length) s.an = an; delete s.num;
  } d.v = VER; return d;
}
export const SH0 = { c: "#000000", op: 0.4, blur: 5.3, dist: 4, ang: 45 };

/* ───────── 글 고치기: 자리는 [문단, 글자 위치] ───────── */
export const plen = (p) => p.r.reduce((n, r) => n + r.t.length, 0);
export const plainText = (tx) => tx.p.map((p) => p.r.map((r) => r.t).join("")).join("\n");
export const isEmpty = (tx) => !tx || tx.p.every((p) => plen(p) === 0 && !p.r.some((r) => r.f));
const eq = (a, b) => a === b || (typeof a === "object" && typeof b === "object" && J(a) === J(b));
const same = (a, b) => { const k = new Set([...Object.keys(a), ...Object.keys(b)]); k.delete("t"); for (const x of k) if (!eq(a[x], b[x])) return false; return !a.f && !b.f; };
export const tidy = (p) => { const o = []; for (const r of p.r) { if (o.length && same(o.at(-1), r)) o.at(-1).t += r.t; else if (r.t || r.f || !o.length) { if (o.length === 1 && !o[0].t && !o[0].f) o.pop(); o.push({ ...r }); } } p.r = o.length ? o : [run("")]; return p; };
export function splitAt(p, off) { let n = 0; for (let i = 0; i < p.r.length; i++) { const r = p.r[i]; if (off <= n) return i; if (off < n + r.t.length) { p.r.splice(i, 1, { ...r, t: r.t.slice(0, off - n) }, { ...r, t: r.t.slice(off - n) }); return i + 1; } n += r.t.length; } return p.r.length; }
// 물려받은 모양까지 합친 문단 · 글자 모양
const pickR = (l) => { const o = {}; if (l) for (const k of RKEYS) if (l[k] !== undefined) o[k] = l[k]; return o; }, pickP = (l) => { const o = {}; if (l) for (const k of PKEYS) if (l[k] !== undefined) o[k] = l[k]; return o; };
export const inhR = (tx, p) => ({ ...tx.d, ...pickR(tx.ls?.[p.lv || 0]) });
export const effP = (tx, p) => { const o = { ...pickP(tx.ls?.[Math.min(p.lv || 0, (tx.ls?.length || 1) - 1)]) }; for (const k of Object.keys(p)) if (k !== "r" && p[k] !== undefined) o[k] = p[k]; if (p.bu !== undefined && p.bu !== (tx.ls?.[p.lv || 0]?.bu)) delete o.bcInh; o.al = p.al || tx.ls?.[p.lv || 0]?.al || tx.d.al || "l"; o.ml = p.ml ?? (tx.ls?.[p.lv || 0]?.bu && !o.bu ? 36 * (p.lv || 0) : tx.ls?.[p.lv || 0]?.ml) ?? (o.bu ? 18 : 0) + (p.lv || 0) * 36; o.nd = p.nd ?? (o.bu ? (tx.ls?.[p.lv || 0]?.nd ?? -18) : tx.ls?.[p.lv || 0]?.bu ? 0 : (tx.ls?.[p.lv || 0]?.nd ?? 0)); return o; };
// 고른 범위(없으면 전체)의 글자 모양 바꾸기. v 가 undefined 면 그 모양을 지운다
export function formatRuns(tx, props, range) {
  const put = (r, p) => { const h = inhR(tx, p); for (const [k, v] of Object.entries(props)) v === undefined || eq(v, h[k]) || (!v && !h[k]) ? delete r[k] : (r[k] = v); };
  if (!range) { if (tx.ls && !isEmpty(tx)) { for (const p of tx.p) { p.r.forEach((r) => put(r, p)); tidy(p); } return; } for (const [k, v] of Object.entries(props)) { v === undefined ? delete tx.d[k] : (tx.d[k] = v); if (tx.ls) for (const l of tx.ls) delete l[k]; } for (const p of tx.p) { for (const r of p.r) for (const k of Object.keys(props)) delete r[k]; tidy(p); } return; }
  const [a, b] = range; for (let i = a[0]; i <= b[0]; i++) { const p = tx.p[i], s = i === a[0] ? a[1] : 0, e = i === b[0] ? b[1] : plen(p); if (!plen(p)) { p.r.forEach((r) => put(r, p)); continue; } if (s === e) continue; splitAt(p, e); splitAt(p, s); let n = 0; for (const r of p.r) { if (n >= s && n + r.t.length <= e && r.t) put(r, p); n += r.t.length; } tidy(p); }
}
export const formatParas = (tx, props, range) => tx.p.forEach((p, i) => { if (range && (i < range[0][0] || i > range[1][0])) return; for (const [k, v] of Object.entries(typeof props === "function" ? props(p) : props)) v === undefined ? delete p[k] : (p[k] = v); });
// 고른 범위의 글자를 바꾼다 (대 · 소문자)
export function mapText(tx, fn, range) { const [a, b] = range || [[0, 0], [tx.p.length - 1, 1e9]]; for (let i = a[0]; i <= b[0]; i++) { const p = tx.p[i], s = i === a[0] ? a[1] : 0, e = i === b[0] ? b[1] : plen(p); splitAt(p, e); splitAt(p, s); let n = 0; for (const r of p.r) { const L = r.t.length; if (n >= s && n + L <= e && !r.f) r.t = fn(r.t); n += L; } tidy(p); } }
// 지금 고른 글의 모양 (막대에 표시)
export function styleAt(tx, range) { const p = tx.p[range ? range[0][0] : 0] || tx.p[0]; let n = 0, r = p.r[0]; const at = range ? range[0][1] + (range[0][0] === range[1][0] && range[0][1] === range[1][1] ? 0 : 0.5) : 0; for (const x of p.r) { r = x; n += x.t.length; if (at <= n && x.t) break; } const e = effP(tx, p); return { ...inhR(tx, p), ...r, ...e, lv: p.lv || 0, lh: e.lh || 1 }; }

/* ───────── 표 ───────── */
export const cell = (t = "") => { const tx = text(t, { sz: 18 }, { va: "t", in: [9.6, 4.8, 9.6, 4.8] }); delete tx.d.c; return { tx }; };      // 색 · 굵기는 표 스타일을 따른다
export const newTable = (rows, cols, x, y, w) => { const h = 38.93; return item("table", x, y, w, rows * h, { ts: "m2-a0", to: { hr: 1, br: 1 }, cols: Array(cols).fill(w / cols), rows: Array(rows).fill(h), cells: Array.from({ length: rows }, () => Array.from({ length: cols }, () => cell())) }); };
export const luma = (c, th) => lum(col(c, th).slice(0, 7)); void rgb;
export const dateText = (df = "ymd", d = new Date()) => { const p = (n) => String(n).padStart(2, "0"), y = d.getFullYear(), m = d.getMonth() + 1, k = d.getDate(), w = "일월화수목금토"[d.getDay()], h = d.getHours(), t = `${h < 12 ? "오전" : "오후"} ${h % 12 || 12}:${p(d.getMinutes())}`; return { ymd: `${y}-${p(m)}-${p(k)}`, long: `${y}년 ${m}월 ${k}일`, week: `${y}년 ${m}월 ${k}일 ${w}요일`, ym: `${y}년 ${m}월`, md: `${m}월 ${k}일`, slash: `${y}/${p(m)}/${p(k)}`, dt: `${y}-${p(m)}-${p(k)} ${t}`, time: t }[df] || `${y}-${p(m)}-${p(k)}`; };
export const DATES = ["ymd", "long", "week", "ym", "md", "slash", "dt", "time"];
