// 인쇄: 화면의 시트를 표로 다시 그려 인쇄 창으로 보낸다
import { parseRef } from "./refs.ts";
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
export interface PrintOpt { land: boolean; fit: boolean; grid: boolean; area?: string; titleRows?: [number, number] }
const LINE: Record<number, string> = { 1: "1px solid", 2: "1px solid", 3: "1px dotted", 4: "1px dashed", 5: "1px dashed", 6: "1px dashed", 7: "3px double", 8: "2px solid", 9: "2px dashed", 10: "2px dashed", 11: "2px dashed", 12: "2px dashed", 13: "3px solid" };
export function sheetHtml(ws: any, o: PrintOpt): { html: string; empty: boolean } {
  const g = ws.getDataRange().getRange(), snap = ws.getSheet().getSnapshot();
  let a = o.area ? parseRef(o.area.split("!").pop()!) : { r1: 0, c1: 0, r2: g.endRow, c2: g.endColumn };
  a = { ...a, r2: Math.min(a.r2, ws.getMaxRows() - 1), c2: Math.min(a.c2, ws.getMaxColumns() - 1) };
  const nr = a.r2 - a.r1 + 1, nc = a.c2 - a.c1 + 1, rng = ws.getRange(a.r1, a.c1, nr, nc), text: string[][] = rng.getDisplayValues(), sh = ws.getSheet();
  if (!text.some((r) => r.some(Boolean)) && !snap.mergeData?.length) return { html: "", empty: true };
  const span = new Map<string, [number, number]>(), skip = new Set<string>(), hidC = (c: number) => !sh.getColVisible(c), hidR = (r: number) => !sh.getRowVisible(r) || sh.isRowFiltered?.(r);
  for (const m of snap.mergeData ?? []) {
    let rs = 0, cs = 0; for (let r = m.startRow; r <= Math.min(m.endRow, a.r2); r++) if (!hidR(r)) rs++; for (let c = m.startColumn; c <= Math.min(m.endColumn, a.c2); c++) if (!hidC(c)) cs++;
    for (let r = m.startRow; r <= m.endRow; r++) for (let c = m.startColumn; c <= m.endColumn; c++) if (r !== m.startRow || c !== m.startColumn) skip.add(r + "," + c);
    span.set(m.startRow + "," + m.startColumn, [rs, cs]);
  }
  const pen = document.createElement("canvas").getContext("2d")!, wbs = ws.getWorkbook().getStyles(), own = (c: any) => (typeof c?.s === "string" ? wbs.get(c.s) : c?.s) ?? {};
  const isNum = (_r: number, _c: number, x: any) => typeof x?.v === "number" && x.t !== 1 && x.t !== 4 && x.t !== 3;
  const cols: number[] = []; for (let c = a.c1; c <= a.c2; c++) if (!hidC(c)) cols.push(c);
  const total = cols.reduce((n, c) => n + sh.getColumnWidth(c), 0), head: string[] = [], body: string[] = [];
  for (let r = a.r1; r <= a.r2; r++) {
    if (hidR(r)) continue;
    const tds = cols.map((c) => {
      const k = r + "," + c; if (skip.has(k)) return "";
      const s = sh.getComposedCellStyle(r, c) ?? {}, cell = sh.getCellRaw(r, c), sp = span.get(k), css0 = own(cell), n = isNum(r, c, cell); let t = text[r - a.r1]?.[c - a.c1] ?? "", css: string[] = [];
      if (s.ff) css.push(`font-family:'${s.ff}','Malgun Gothic',sans-serif`); if (s.fs) css.push(`font-size:${s.fs}pt`); if (s.bl) css.push("font-weight:700"); if (s.it) css.push("font-style:italic");
      if (s.ul?.s || s.st?.s) css.push(`text-decoration:${s.ul?.s ? "underline " : ""}${s.st?.s ? "line-through" : ""}`);
      if (s.cl?.rgb) css.push(`color:${s.cl.rgb}`); if (s.bg?.rgb) css.push(`background:${s.bg.rgb}`);
      css.push(`text-align:${["", "left", "center", "right", "justify", "justify", "justify"][s.ht ?? 0] || (n ? "right" : "left")}`, `vertical-align:${["", "top", "middle", "bottom"][s.vt ?? 0] || "middle"}`);
      if (n && !sp && t && css0.tb !== 3) { pen.font = `${s.bl ? "700 " : ""}${(s.fs ?? 11) * 4 / 3}px "${s.ff ?? "맑은 고딕"}"`; if (pen.measureText(t).width > sh.getColumnWidth(c) + 1) t = "#".repeat(Math.max(1, Math.floor(sh.getColumnWidth(c) / 9))); }   // 엑셀처럼 칸보다 긴 숫자는 잘라 보이지 않는다
      css.push(css0.tb === 3 ? "white-space:pre-wrap;word-break:break-all" : "white-space:pre;overflow:hidden");
      const [er, ec] = sp ? [r + sp[0] - 1, c + sp[1] - 1] : [r, c], far = sp ? sh.getComposedCellStyle(er, ec)?.bd : s.bd;
      for (const [n, b] of [["top", s.bd?.t], ["left", s.bd?.l], ["bottom", far?.b ?? s.bd?.b], ["right", far?.r ?? s.bd?.r]] as const) if (b?.s) css.push(`border-${n}:${LINE[b.s] ?? "1px solid"} ${b.cl?.rgb ?? "#000"}`);
      return `<td${sp ? ` rowspan="${sp[0]}" colspan="${sp[1]}"` : ""} style="${esc(css.join(";"))}">${esc(t)}</td>`;
    }).join("");
    const row = `<tr style="height:${sh.getRowHeight(r)}px">${tds}</tr>`;
    (o.titleRows && r >= o.titleRows[0] && r <= o.titleRows[1] ? head : body).push(row);
  }
  const page = (o.land ? 277 : 190) / 25.4 * 96, z = o.fit && total > page ? page / total : 1;
  return { empty: false, html: `<!doctype html><html lang="ko"><meta charset="utf-8"><title>${esc(ws.getSheetName())}</title><style>@page{size:A4 ${o.land ? "landscape" : "portrait"};margin:10mm}body{margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}table{border-collapse:collapse;table-layout:fixed;width:${total}px;zoom:${z.toFixed(4)}}td{padding:0 3px;${o.grid ? "border:1px solid #bbb;" : ""}line-height:1.25}tr{break-inside:avoid}</style><table><colgroup>${cols.map((c) => `<col style="width:${sh.getColumnWidth(c)}px">`).join("")}</colgroup>${head.length ? `<thead>${head.join("")}</thead>` : ""}<tbody>${body.join("")}</tbody></table></html>` };
}
