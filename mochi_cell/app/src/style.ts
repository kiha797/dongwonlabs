// 엑셀 서식(styles.xml) <-> 화면 서식
import { attrs, attrText, esc, join, kid, put, split, top, type Doc } from "./xml.ts";
export type Style = Record<string, any>;
const IDX = "000000 FFFFFF FF0000 00FF00 0000FF FFFF00 FF00FF 00FFFF 000000 FFFFFF FF0000 00FF00 0000FF FFFF00 FF00FF 00FFFF 800000 008000 000080 808000 800080 008080 C0C0C0 808080 9999FF 993366 FFFFCC CCFFFF 660066 FF8080 0066CC CCCCFF 000080 FF00FF FFFF00 00FFFF 800080 800000 008080 0000FF 00CCFF CCFFFF CCFFCC FFFF99 99CCFF FF99CC CC99FF FFCC99 3366FF 33CCCC 99CC00 FFCC00 FF9900 FF6600 666699 969696 003366 339966 003300 333300 993300 993366 333399 333333".split(" ");
const BORDER = ["", "thin", "hair", "dotted", "dashed", "dashDot", "dashDotDot", "double", "medium", "mediumDashed", "mediumDashDot", "mediumDashDotDot", "slantDashDot", "thick"];
const FMT: Record<number, string> = { 1: "0", 2: "0.00", 3: "#,##0", 4: "#,##0.00", 5: "\"₩\"#,##0;\\-\"₩\"#,##0", 6: "\"₩\"#,##0;[Red]\\-\"₩\"#,##0", 7: "\"₩\"#,##0.00;\\-\"₩\"#,##0.00", 8: "\"₩\"#,##0.00;[Red]\\-\"₩\"#,##0.00", 9: "0%", 10: "0.00%", 11: "0.00E+00", 12: "# ?/?", 13: "# ??/??", 14: "yyyy-mm-dd", 15: "d-mmm-yy", 16: "d-mmm", 17: "mmm-yy", 18: "h:mm AM/PM", 19: "h:mm:ss AM/PM", 20: "h:mm", 21: "h:mm:ss", 22: "yyyy-mm-dd h:mm", 27: "yyyy\"年\" mm\"月\" dd\"日\"", 30: "mm-dd-yy", 31: "yyyy\"년\" mm\"월\" dd\"일\"", 32: "h\"시\" mm\"분\"", 33: "h\"시\" mm\"분\" ss\"초\"", 37: "#,##0;\\-#,##0", 38: "#,##0;[Red]\\-#,##0", 39: "#,##0.00;\\-#,##0.00", 40: "#,##0.00;[Red]\\-#,##0.00", 41: "_-* #,##0_-;\\-* #,##0_-;_-* \"-\"_-;_-@_-", 42: "_-\"₩\"* #,##0_-;\\-\"₩\"* #,##0_-;_-\"₩\"* \"-\"_-;_-@_-", 43: "_-* #,##0.00_-;\\-* #,##0.00_-;_-* \"-\"??_-;_-@_-", 44: "_-\"₩\"* #,##0.00_-;\\-\"₩\"* #,##0.00_-;_-\"₩\"* \"-\"??_-;_-@_-", 45: "mm:ss", 46: "[h]:mm:ss", 47: "mm:ss.0", 48: "##0.0E+0", 49: "@", 57: "mm\"월\" dd\"일\"", 58: "mm\"월\" dd\"일\"" };
const ORDER = ["numFmts", "fonts", "fills", "borders", "cellStyleXfs", "cellXfs", "cellStyles", "dxfs", "tableStyles", "colors", "extLst"];
const kids = (d: Doc, n: string) => { const k = kid(d, n); return k ? split(k.xml).kids : []; };

export function themeColors(xml: string): string[] {
  const g = (n: string) => { const m = new RegExp(`<a:${n}>([\\s\\S]*?)</a:${n}>`).exec(xml)?.[1] ?? ""; return (/lastClr="(\w{6})"/.exec(m) ?? /val="(\w{6})"/.exec(m))?.[1] ?? "000000"; };
  return xml ? ["lt1", "dk1", "lt2", "dk2", "accent1", "accent2", "accent3", "accent4", "accent5", "accent6", "hlink", "folHlink"].map(g) : "FFFFFF 000000 E7E6E6 44546A 4472C4 ED7D31 A5A5A5 FFC000 5B9BD5 70AD47 0563C1 954F72".split(" ");
}
function tint(hex: string, t: number) {
  let [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let l = (mx + mn) / 2, h = 0;
  const s = !d ? 0 : l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
  if (d) h = (mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) / 6;
  l = t < 0 ? l * (1 + t) : l * (1 - t) + t;
  const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = (x: number) => { x = (x + 1) % 1; return x < 1 / 6 ? p + (q - p) * 6 * x : x < .5 ? q : x < 2 / 3 ? p + (q - p) * (2 / 3 - x) * 6 : p; };
  [r, g, b] = s ? [f(h + 1 / 3), f(h), f(h - 1 / 3)] : [l, l, l];
  return [r, g, b].map((x) => Math.round(Math.max(0, Math.min(1, x)) * 255).toString(16).padStart(2, "0")).join("");
}

export class Styles {
  doc: Doc; theme: string[]; palette = IDX; xfs: Style[] = []; font: { name: string; size: number };
  private added = new Map<string, number>(); private fmts = new Map<string, number>(); private pools: Record<string, string[]>; private mine = new Set<string>(); private dxfs: string[];
  constructor(xml: string, theme: string[]) {
    this.doc = split(xml); this.theme = theme;
    const pal = /<indexedColors>([\s\S]*?)<\/indexedColors>/.exec(kid(this.doc, "colors")?.xml ?? "")?.[1];
    if (pal) { const p = [...pal.matchAll(/rgb="\w{2}(\w{6})"/g)].map((m) => m[1]); this.palette = [...p, ...IDX.slice(p.length)]; }
    this.pools = Object.fromEntries(["fonts", "fills", "borders", "cellXfs"].map((n) => [n, kids(this.doc, n).map((k) => k.xml)]));
    this.dxfs = kids(this.doc, "dxfs").map((k) => k.xml);
    const nf: Record<number, string> = { ...FMT };
    for (const k of kids(this.doc, "numFmts")) { const a = top(k.xml); nf[+a.numFmtId] = a.formatCode; this.mine.add(a.formatCode); this.fmts.set(a.formatCode, +a.numFmtId); }
    for (const [i, f] of Object.entries(FMT)) if (!this.fmts.has(f)) this.fmts.set(f, +i);
    const fonts = this.pools.fonts.map((x) => this.fontIn(x)), fills = this.pools.fills.map((x) => this.fillIn(x)), bds = this.pools.borders.map((x) => this.borderIn(x));
    this.font = { name: fonts[0]?.ff ?? "맑은 고딕", size: fonts[0]?.fs ?? 11 };
    this.xfs = this.pools.cellXfs.map((x) => {
      const a = top(x), s: Style = { ...fonts[+a.fontId] }, bg = fills[+a.fillId], bd = bds[+a.borderId], f = nf[+a.numFmtId];
      if (bg) s.bg = { rgb: bg }; if (bd) s.bd = bd; if (f) s.n = { pattern: f };
      const al = attrs(/<alignment\b([^>]*)/.exec(x)?.[1] ?? "");
      const ht = { left: 1, center: 2, centerContinuous: 2, right: 3, justify: 4, distributed: 6 }[al.horizontal]; if (ht) s.ht = ht;
      s.vt = ({ top: 1, center: 2, justify: 2, distributed: 2 } as Record<string, number>)[al.vertical] ?? 3;
      s.tb = al.wrapText === "1" || al.wrapText === "true" ? 3 : 1;
      if (al.textRotation) { const r = +al.textRotation; s.tr = r === 255 ? { a: 0, v: 1 } : { a: r > 90 ? r - 90 : -r }; }
      if (al.indent) s.pd = { [al.horizontal === "right" ? "r" : "l"]: +al.indent * 9 };
      return s;
    });
  }
  color(x: string | undefined): string | undefined {
    if (!x) return; const a = attrs(x);
    let c = a.rgb ? a.rgb.slice(-6) : a.theme ? this.theme[+a.theme] : a.indexed && +a.indexed < 64 ? this.palette[+a.indexed] : undefined;
    if (c && a.tint && +a.tint) c = tint(c, +a.tint);
    return c ? "#" + c.toLowerCase() : undefined;
  }
  private fontIn(x: string): Style {
    const g = (n: string) => new RegExp(`<${n}\\b([^>]*?)/?>`).exec(x), on = (n: string) => { const m = g(n); return m && !/val="(0|false)"/.test(m[1]) ? 1 : 0; };
    const s: Style = { ff: top(g("name")?.[0] ?? "").val ?? "맑은 고딕", fs: +(top(g("sz")?.[0] ?? "").val ?? 11) }, c = this.color(g("color")?.[1]);
    if (on("b")) s.bl = 1; if (on("i")) s.it = 1; if (on("strike")) s.st = { s: 1 };
    const u = g("u"); if (u && !/val="none"/.test(u[1])) s.ul = { s: 1, t: /double/.test(u[1]) ? 10 : 12 };
    if (c && c !== "#000000") s.cl = { rgb: c };
    const v = top(g("vertAlign")?.[0] ?? "").val; if (v === "subscript") s.va = 2; if (v === "superscript") s.va = 3;
    return s;
  }
  private fillIn(x: string) {
    const t = /patternType="(\w+)"/.exec(x)?.[1];
    if (t === "solid") return this.color(/<fgColor\b([^>]*)/.exec(x)?.[1]) ?? "#ffffff";
    if (/<gradientFill/.test(x)) return this.color(/<color\b([^>]*)/.exec(x)?.[1]);
    return t && !/none|gray125/.test(t) ? this.color(/<bgColor\b([^>]*)/.exec(x)?.[1]) : undefined;
  }
  private borderIn(x: string) {
    const o: Style = {}, d = split(x), a = top(x);
    for (const k of d.kids) {
      const s = BORDER.indexOf(top(k.xml).style ?? "?"); if (s < 1) continue;
      const v = { s, cl: { rgb: this.color(/<color\b([^>]*)/.exec(k.xml)?.[1]) ?? "#000000" } };
      if (k.name === "diagonal") { if (a.diagonalDown === "1") o.tl_br = v; if (a.diagonalUp === "1") o.bl_tr = v; }
      else { const key = ({ left: "l", start: "l", right: "r", end: "r", top: "t", bottom: "b" } as Record<string, string>)[k.name]; if (key) o[key] = v; }
    }
    return Object.keys(o).length ? o : undefined;
  }
  private pool(n: string, xml: string) { const p = this.pools[n]; let i = p.indexOf(xml); if (i < 0) i = p.push(xml) - 1; return i; }
  /** 조건부 서식이 칠하는 서식 */
  dxf(i?: string): Style {
    const x = i ? this.dxfs[+i] ?? "" : "", s: Style = {}, g = (n: string) => new RegExp(`<${n}\\b([^>]*?)/?>`).exec(x)?.[1], on = (n: string) => { const m = g(n); return m !== undefined && !/val="(0|false|none)"/.test(m); }, f = /<font>[\s\S]*?<\/font>/.exec(x)?.[0] ?? "";
    if (on("b")) s.bl = 1; if (on("i")) s.it = 1; if (on("strike")) s.st = { s: 1 }; if (on("u")) s.ul = { s: 1 };
    const c = this.color(/<color\b([^>]*)/.exec(f)?.[1]), fl = /<fill>[\s\S]*?<\/fill>/.exec(x)?.[0] ?? "", b = this.color(/<bgColor\b([^>]*)/.exec(fl)?.[1] ?? /<fgColor\b([^>]*)/.exec(fl)?.[1]);
    if (c) s.cl = { rgb: c }; if (b) s.bg = { rgb: b }; return s;
  }
  rgb(c: string) { return (/^#?([0-9a-f]{6})/i.exec(hex(c))?.[1] ?? "000000").toUpperCase(); }
  addDxf(s: Style = {}): number {
    const f = `${s.bl ? "<b/>" : ""}${s.it ? "<i/>" : ""}${s.st?.s ? "<strike/>" : ""}${s.ul?.s ? "<u/>" : ""}${s.cl?.rgb ? `<color rgb="FF${this.rgb(s.cl.rgb)}"/>` : ""}`;
    const x = `<dxf>${f ? `<font>${f}</font>` : ""}${s.bg?.rgb ? `<fill><patternFill patternType="solid"><fgColor rgb="FF${this.rgb(s.bg.rgb)}"/><bgColor rgb="FF${this.rgb(s.bg.rgb)}"/></patternFill></fill>` : ""}</dxf>`, i = this.dxfs.indexOf(x); return i >= 0 ? i : this.dxfs.push(x) - 1;
  }
  /** 화면에서 새로 만든 서식을 파일 서식 번호로 바꾼다 */
  id(s: Style | null | undefined): number {
    if (!s) return 0;
    const key = JSON.stringify(s), old = this.added.get(key); if (old !== undefined) return old;
    const col = (c: any, n = "color") => { const m = /^#?([0-9a-f]{6})/i.exec(hex(c?.rgb)); return m ? `<${n} rgb="FF${m[1].toUpperCase()}"/>` : c?.th !== undefined && c?.th !== null ? `<${n} theme="${c.th}"/>` : ""; };
    const u = s.ul?.s ? `<u${s.ul.t === 10 ? ' val="double"' : ""}/>` : "";
    const font = this.pool("fonts", `<font>${s.bl ? "<b/>" : ""}${s.it ? "<i/>" : ""}${s.st?.s ? "<strike/>" : ""}${u}${s.va === 2 || s.va === 3 ? `<vertAlign val="${s.va === 2 ? "subscript" : "superscript"}"/>` : ""}<sz val="${s.fs ?? this.font.size}"/>${col(s.cl) || '<color theme="1"/>'}<name val="${esc(s.ff ?? this.font.name)}"/><family val="2"/></font>`);
    const bg = col(s.bg, "fgColor"), fill = bg ? this.pool("fills", `<fill><patternFill patternType="solid">${bg}<bgColor indexed="64"/></patternFill></fill>`) : 0;
    const side = (n: string, b: any) => b?.s ? `<${n} style="${BORDER[b.s]}">${col(b.cl) || '<color auto="1"/>'}</${n}>` : `<${n}/>`, b = s.bd ?? {};
    const border = Object.values(b).some((v: any) => v?.s) ? this.pool("borders", `<border${b.bl_tr?.s ? ' diagonalUp="1"' : ""}${b.tl_br?.s ? ' diagonalDown="1"' : ""}>${side("left", b.l)}${side("right", b.r)}${side("top", b.t)}${side("bottom", b.b)}${side("diagonal", b.tl_br?.s ? b.tl_br : b.bl_tr)}</border>`) : 0;
    let nf = 0; const p = s.n?.pattern;
    if (p && p !== "General") { nf = this.fmts.get(p) ?? 0; if (!nf) { nf = Math.max(175, ...this.fmts.values()) + 1; this.fmts.set(p, nf); } }
    const rot = s.tr ? (s.tr.v ? 255 : s.tr.a > 0 ? 90 + s.tr.a : -s.tr.a) : 0, ind = Math.round(((s.ht === 3 ? s.pd?.r : s.pd?.l) ?? 0) / 9);
    const al = attrText({ horizontal: ["", "left", "center", "right", "justify", "justify", "distributed"][s.ht ?? 0] || (ind ? "left" : ""), vertical: ["", "top", "center", ""][s.vt ?? 0], textRotation: rot || "", wrapText: s.tb === 3 ? 1 : "", indent: ind || "" });
    const xf = `<xf numFmtId="${nf}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0"${nf ? ' applyNumberFormat="1"' : ""} applyFont="1"${fill ? ' applyFill="1"' : ""}${border ? ' applyBorder="1"' : ""}${al ? ` applyAlignment="1"><alignment${al}/></xf>` : "/>"}`;
    const id = this.pool("cellXfs", xf);
    this.added.set(key, id); return id;
  }
  text(): string {
    for (const [n, p] of Object.entries(this.pools)) put(this.doc, n, `<${n} count="${p.length}">${p.join("")}</${n}>`, ORDER);
    if (this.dxfs.length) put(this.doc, "dxfs", `<dxfs count="${this.dxfs.length}">${this.dxfs.join("")}</dxfs>`, ORDER);
    const own = [...this.fmts].filter(([f, i]) => i >= 164 || this.mine.has(f));
    put(this.doc, "numFmts", own.length ? `<numFmts count="${own.length}">${own.map(([f, i]) => `<numFmt numFmtId="${i}" formatCode="${esc(f)}"/>`).join("")}</numFmts>` : "", ORDER);
    return join(this.doc);
  }
}
/** rgb(1,2,3) 도 #010203 으로 */
export function hex(c: string | null | undefined): string {
  const m = /^rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)/.exec(c ?? "");
  return m ? "#" + m.slice(1, 4).map((x) => (+x).toString(16).padStart(2, "0")).join("") : (/^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.test(c ?? "") ? "#" + [...c!.slice(1)].map((x) => x + x).join("") : c ?? "");
}
