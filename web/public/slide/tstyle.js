// 표 스타일: 이름은 「종류-색」(m2-a0 = 보통 스타일 2, 강조 1). 칸에 따로 준 색 · 테두리가 있으면 그것이 먼저다
import { col, hexOf, lum, rgb } from "./color.js";
export const FAMILIES = [["none", "스타일 없음, 눈금 없음"], ["grid", "스타일 없음, 표 눈금"], ["t1", "테마 스타일 1"], ["l1", "밝은 스타일 1"], ["l2", "밝은 스타일 2"], ["l3", "밝은 스타일 3"], ["m1", "보통 스타일 1"], ["m2", "보통 스타일 2"], ["m3", "보통 스타일 3"], ["m4", "보통 스타일 4"], ["d1", "어두운 스타일 1"]];
// 발표 파일이 쓰는 스타일 번호
export const GUID = {
  none: "2D5ABB26-0587-4C30-8999-92F81FD0307C", grid: "5940675A-B579-460E-94D1-54222C63F5DA",
  "t1-a0": "3C2FFA5D-87B4-456A-9821-1D502468CF0F", "t1-a1": "284E427A-3D55-4303-BF80-6455036E1DE7", "t1-a2": "69C7853C-536D-4A76-A0AE-DD22124D55A5", "t1-a3": "775DCB02-9BB8-47FD-8907-85C794F793BA", "t1-a4": "35758FB7-9AC5-4552-8A53-C91805E547FA", "t1-a5": "08FB837D-C827-4EFA-A057-4D05807E0F7C",
  "l1-a0": "3B4B98B0-60AC-42C2-AFA5-B58CD77FA1E5", "l1-a1": "0E3FDE45-AF77-4B5C-9715-49D594BDF05E", "l1-a2": "C083E6E3-FA7D-4D7B-A595-EF9225AFEA82", "l1-a3": "D27102A9-8310-4765-A935-A1911B00CA55", "l1-a4": "5FD0F851-EC5A-4D38-B0AD-8093EC10F338", "l1-a5": "68D230F3-CF80-4859-8CE7-A43EE81993B5",
  "l2-k": "7E9639D4-E3E2-4D34-9284-5A2195B3D0D7", "l2-a0": "69012ECD-51FC-41F1-AA8D-1B2483CD663E", "l2-a1": "72833802-FEF1-4C79-8D5D-14CF1EAF98D9", "l2-a2": "F2DE63D5-997A-4646-A377-4702673A728D", "l2-a3": "17292A2E-F333-43FB-9621-5CBBE7FDCDCB", "l2-a4": "5A111915-BE36-4E01-A7E5-04B1672EAD32", "l2-a5": "912C8C85-51F0-491E-9774-3900AFEF0FD7",
  "l3-k": "616DA210-FB5B-4158-B5E0-FEB733F419BA", "l3-a0": "BC89EF96-8CEA-46FF-86C4-4CE0E7609802", "l3-a1": "5DA37D80-6434-44D0-A028-1B22A696006F", "l3-a2": "8799B23B-EC83-4686-B30A-512413B5E67A", "l3-a3": "ED083AE6-46FA-4A59-8FB0-9F97EB10719F", "l3-a4": "BDBED569-4797-4DF1-A0F4-6AAB3CD982D8", "l3-a5": "E8B1032C-EA38-4F05-BA0D-38AFFFC7BED3",
  "m1-k": "793D81CF-94F2-401A-BA57-92F5A7B2D0C5", "m1-a0": "B301B821-A1FF-4177-AEE7-76D212191A09", "m1-a1": "9DCAF9ED-07DC-4A11-8D7F-57B35C25682E", "m1-a2": "1FECB4D8-DB02-4DC6-A0A2-4F2EBAE1DC90", "m1-a3": "1E171933-4619-4E11-9A3F-F7608DF75F80", "m1-a4": "FABFCF23-3B69-468F-B69F-88F6DE6A72F2", "m1-a5": "10A1B5D5-9B99-4C35-A422-299274C87663",
  "m2-k": "073A0DAA-6AF3-43AB-8588-CEC1D06C72B9", "m2-a0": "5C22544A-7EE6-4342-B048-85BDC9FD1C3A", "m2-a1": "21E4AEA4-8DFA-4A89-87EB-49C32662AFE0", "m2-a2": "F5AB1C69-6EDB-4FF4-983F-18BD219EF322", "m2-a3": "00A15C55-8517-42AA-B614-E9B94910E393", "m2-a4": "7DF18680-E054-41AD-8BC1-D1AEF772440D", "m2-a5": "93296810-A885-4BE3-A3E7-6D5BEEA58F35",
  "m3-k": "8EC20E35-A176-4012-BC5E-935CFFF8708E", "m3-a0": "6E25E649-3F16-4E02-A733-19D2CDBF48F0", "m3-a1": "85BE263C-DBD7-4A20-BB59-AAB30ACAA65A", "m3-a2": "EB344D84-9AFB-497E-A393-DC336BA19D2E", "m3-a3": "EB9631B5-78F2-41C9-869B-9F39066F8104", "m3-a4": "74C1A8A3-306A-4EB7-A6B1-4F7E0EB9C5D6", "m3-a5": "2A488322-F2BA-4B5B-9748-0D474271808F",
  "m4-k": "D7AC3CCA-C797-4891-BE02-D94E43425B78", "m4-a0": "69CF1AB2-1976-4502-BF36-3FF5EA218861", "m4-a1": "8A107856-5554-42FB-B03E-39F5DBC370BA", "m4-a2": "0505E3EF-67EA-436B-97B2-0124C06EBD24", "m4-a3": "C4B1156A-380E-4F78-BDF5-A606A8083BF9", "m4-a4": "22838BEF-8BB2-4498-84A7-C5851F593DF1", "m4-a5": "16D9F66E-5EB9-4882-86FB-DCBF35E3C3E4",
  "d1-k": "E8034E78-7F5D-4C2E-B375-FC64B27BC917", "d1-a0": "125E5076-3810-47DD-B79F-674D7AD40C01",
};
export const styleOfGuid = (g) => Object.keys(GUID).find((k) => GUID[k] === String(g || "").replace(/[{}]/g, "").toUpperCase());
export const styleName = (id) => { const [f, a] = id.split("-"), n = FAMILIES.find((x) => x[0] === f)?.[1] || ""; return a && a !== "k" ? `${n} - 강조 ${+a[1] + 1}` : n; };
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }, gam = (v) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
export const tint = (hex, k) => hexOf(rgb(hex).map((v) => gam(lin(v) * k + 1 - k)));            // 발표 파일의 tint: 빛의 양으로 섞는다
export const dark = (hex, k) => hexOf(rgb(hex).map((v) => gam(lin(v) * k)));
/** 칸 하나의 모습 → { fill, c(글자색), b(굵게), bd: {l,r,t,b: {c,w,d} | null} } */
export function cellLook(it, r, k, th) {
  const cell = it.cells[r][k], R = it.rows.length, C = it.cols.length, o = it.to || {}, out = { fill: "none", bd: {} }, r2 = r + (cell.rs || 1) - 1, k2 = k + (cell.cs || 1) - 1;
  if (it.ts) {
    const [f, ak] = it.ts.split("-"), ac = !ak || ak === "k" ? (lum(th.bg) < lum(th.ink) ? th.bg : th.ink) : col("t:" + ak, th), inv = lum(th.bg) < lum(th.ink), bg = inv ? th.ink : th.bg, ink = inv ? th.bg : th.ink, L = (c, w = 1.33) => ({ c, w }), head = o.hr && r === 0, foot = o.lr && r2 === R - 1 && !head, fc = o.fc && k === 0, lc = o.lc && k2 === C - 1, br = o.br && !head && !foot && (r - (o.hr ? 1 : 0)) % 2 === 0, bc = o.bc && !fc && !lc && (k - (o.fc ? 1 : 0)) % 2 === 0, band = br || bc;
    const all = (x) => { out.bd = { l: x, r: x, t: x, b: x }; }, rim = (x) => { if (!k) out.bd.l = x; if (k2 === C - 1) out.bd.r = x; if (!r) out.bd.t = x; if (r2 === R - 1) out.bd.b = x; }, hor = (x) => { out.bd.t = x; out.bd.b = x; }, bold = (c) => { out.b = 1; if (c) out.c = c; }, full = () => { out.fill = ac; bold(bg); };
    if (inv && /^(m|t)/.test(f)) out.c = ink;                                                        // 어두운 디자인: 표는 밝은 칸에 어두운 글자
    if (f === "grid") all(L(th.ink));
    if (f === "t1") { all(L(ac)); if (band) out.fill = tint(ac, 0.4); if (head || foot || fc || lc) bold(); if (head) full(); }
    if (f === "l1") { if (!r) out.bd.t = L(ac); if (r2 === R - 1) out.bd.b = L(ac); if (band) out.fill = tint(ac, 0.2); if (head || foot || fc || lc) bold(); if (head) out.bd.b = L(ac); if (foot) out.bd.t = L(ac); }
    if (f === "l2") { rim(L(ac)); if (br) hor(L(ac)); if (bc) { out.bd.l = L(ac); out.bd.r = L(ac); } if (foot || fc || lc) bold(); if (head) full(); if (foot) out.bd.t = L(ac, 4); }
    if (f === "l3") { all(L(ac)); if (band) out.fill = tint(ac, 0.2); if (foot || fc || lc) bold(); if (head) { bold(ac); out.bd.b = L(ac, 2.67); } if (foot) out.bd.t = L(ac, 4); }
    if (f === "m1") { out.fill = bg; rim(L(ac)); hor(L(ac)); if (band) out.fill = tint(ac, 0.2); if (foot || fc || lc) bold(); if (head) full(); if (foot) out.bd.t = L(ac, 4); }
    if (f === "m2") { out.fill = tint(ac, band ? 0.4 : 0.2); all(L(bg)); if (head || foot || fc || lc) full(); if (head) out.bd.b = L(bg, 4); if (foot) out.bd.t = L(bg, 4); }
    if (f === "m3") { out.fill = band ? tint(ink, 0.2) : bg; if (!r) out.bd.t = L(ink, 2.67); if (r2 === R - 1) out.bd.b = L(ink, 2.67); if (fc || lc) full(); if (head) { full(); out.bd.b = L(ink, 2.67); } if (foot) { bold(); out.fill = bg; out.c = undefined; out.bd.t = L(ink, 4); } }
    if (f === "m4") { out.fill = tint(ac, band ? 0.4 : 0.2); all(L(ac)); if (head) { bold(ac); out.fill = tint(ac, 0.2); } if (foot) { bold(ac); out.fill = tint(ac, 0.2); out.bd.t = L(ac, 2.67); } if (fc || lc) bold(); }
    if (f === "d1") { const base = ak && ak !== "k" ? ac : tint(ink, 0.6); out.fill = band ? dark(base, 0.4) : base; out.c = bg; if (fc || lc) { out.b = 1; out.fill = dark(base, 0.6); } if (head) { bold(bg); out.fill = ink; out.bd.b = L(bg, 2.67); } if (foot) { bold(bg); out.fill = dark(base, 0.4); out.bd.t = L(bg, 2.67); } }
  }
  if (cell.line && !it.ts) { const x = cell.line === "none" ? null : { c: cell.line, w: 1 }; out.bd = { l: x, r: x, t: x, b: x }; }
  if (cell.fill !== undefined) out.fill = cell.fill; for (const e of "lrtb") if (cell.bd && cell.bd[e] !== undefined) out.bd[e] = cell.bd[e] === "none" ? null : cell.bd[e]; return out;
}
