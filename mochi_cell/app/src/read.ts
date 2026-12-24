// 엑셀 파일(.xlsx · .xlsm) → 화면 자료
import { strFromU8, strToU8, unzipSync } from "fflate";
import { attrs, kid, plain, split, textOf, top, un, type Doc } from "./xml.ts";
import { colNum, offset, parseRef, type R } from "./refs.ts";
import { Styles, themeColors } from "./style.ts";
import { readRules, type Rules } from "./rules.ts";

export interface SrcSheet { id: string; name: string; path: string; rid: string; doc: Doc; rels: Rel[]; rules: Rules; rows: number }
export interface Rel { id: string; type: string; target: string; mode?: string }
export interface Source { files: Record<string, Uint8Array>; book: string; bookDoc: Doc; bookRels: Rel[]; sheets: SrcSheet[]; styles: Styles; sst: string[]; sstPath: string; stylePath: string; digit: number }
export interface Loaded { data: any; src: Source; notes: string[] }
/** 화면 엔진이 계산하지 못하는 수식을 가리는 데 쓴다 */
export interface ReadOpt { functions?: Set<string>; digit?: (font: string, size: number) => number }

export const T = (f: Record<string, Uint8Array>, p: string) => f[p] ? plain(strFromU8(f[p]).replace(/^\ufeff/, "")) : "";
export const full = (base: string, t: string) => { if (t[0] === "/") return t.slice(1); const a = base.split("/").slice(0, -1); for (const x of t.split("/")) if (x === "..") a.pop(); else if (x !== ".") a.push(x); return a.join("/"); };
export const relPath = (p: string) => p.replace(/([^/]*)$/, "_rels/$1.rels");
export const rels = (f: Record<string, Uint8Array>, p: string): Rel[] => [...T(f, relPath(p)).matchAll(/<Relationship\b([^>]*)/g)].map((m) => { const a = attrs(m[1]); return { id: a.Id, type: a.Type.split("/").pop()!, target: a.TargetMode === "External" ? a.Target : full(p, a.Target), mode: a.TargetMode }; });
const ERR = /^#(N\/A|REF!|VALUE!|NAME\?|DIV\/0!|NUM!|NULL!|SPILL!|CALC!|GETTING_DATA)$/;
const VOL = /\b(TODAY|NOW|RAND|RANDBETWEEN|RANDARRAY|OFFSET|INDIRECT)\(/i;
export const isErr = (v: unknown) => typeof v === "string" && ERR.test(v);
export const bare = (f: string) => f.replace(/_xlfn\.(_xlws\.)?|_xlpm\.|_xludf\./g, "");

export function blank(): Record<string, Uint8Array> {
  const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', M = "http://schemas.openxmlformats.org/spreadsheetml/2006/main", O = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", P = "http://schemas.openxmlformats.org/package/2006", C = "application/vnd.openxmlformats-officedocument.spreadsheetml";
  const f: Record<string, string> = {
    "[Content_Types].xml": `<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${C}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${C}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${C}.styles+xml"/></Types>`,
    "_rels/.rels": `<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${O}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `<workbook xmlns="${M}" xmlns:r="${O}"><bookViews><workbookView/></bookViews><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets><calcPr calcId="191029"/></workbook>`,
    "xl/_rels/workbook.xml.rels": `<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${O}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${O}/styles" Target="styles.xml"/></Relationships>`,
    "xl/worksheets/sheet1.xml": `<worksheet xmlns="${M}" xmlns:r="${O}"><sheetViews><sheetView workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="16.5"/><sheetData/><pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/></worksheet>`,
    "xl/styles.xml": `<styleSheet xmlns="${M}"><fonts count="1"><font><sz val="11"/><color theme="1"/><name val="맑은 고딕"/><family val="2"/><charset val="129"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"><alignment vertical="center"/></xf></cellStyleXfs><cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center"/></xf></cellXfs><cellStyles count="1"><cellStyle name="표준" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
  };
  return Object.fromEntries(Object.entries(f).map(([k, v]) => [k, strToU8(X + v)]));
}

export function open(bytes: Uint8Array): Record<string, Uint8Array> {
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf) throw new Error("암호가 걸린 파일이거나 옛 형식(.xls)입니다. 원래 만든 프로그램에서 암호를 풀고 .xlsx로 저장한 뒤 열어 주세요.");
  let total = 0;
  try {
    return unzipSync(bytes, { filter: (x) => { total += x.originalSize; if (total > 1.5e9) throw new Error("big"); return !x.name.endsWith("/"); } });
  } catch (e) { throw new Error((e as Error).message === "big" ? "파일이 너무 커서 열 수 없습니다." : "통합 문서가 아니거나 손상된 파일입니다."); }
}

export function read(files: Record<string, Uint8Array>, name: string, opt: ReadOpt = {}): Loaded {
  const book = rels(files, "").find((r) => r.type === "officeDocument")?.target ?? "xl/workbook.xml";
  if (!files[book] || !/<workbook\b/.test(T(files, book))) throw new Error("통합 문서(.xlsx)가 아닙니다.");
  const bookDoc = split(T(files, book)), bookRels = rels(files, book), by = (t: string) => bookRels.find((r) => r.type === t)?.target ?? "";
  const stylePath = by("styles") || full(book, "styles.xml"), sstPath = by("sharedStrings") || full(book, "sharedStrings.xml");
  const styles = new Styles(T(files, stylePath) || strFromU8(blank()["xl/styles.xml"]), themeColors(T(files, by("theme"))));
  const sst = files[sstPath] ? split(T(files, sstPath)).kids.filter((k) => k.name === "si").map((k) => k.xml) : [], sstText = sst.map(textOf);
  const digit = opt.digit?.(styles.font.name, styles.font.size) || 8, notes = new Set<string>();
  const data: any = { id: "wb" + Date.now().toString(36), name, appVersion: "1", locale: "koKR", sheetOrder: [], sheets: {}, resources: [],
    styles: Object.fromEntries(styles.xfs.map((s, i) => ["x" + i, s])), defaultStyle: { ff: styles.font.name, fs: styles.font.size, vt: 3 } };
  if (/date1904="(1|true)"/.test(kid(bookDoc, "workbookPr")?.xml ?? "")) data.dateSystem = "1904";
  const sheets: SrcSheet[] = [], filters: Record<string, any> = {}, cfs: Record<string, any> = {}, dvs: Record<string, any> = {};
  let nChart = 0, nPic = 0, frozen = 0;

  for (const k of split(kid(bookDoc, "sheets")?.xml ?? "<sheets/>").kids) {
    const a = top(k.xml), rid = a["r:id"] ?? Object.entries(a).find(([n]) => n.endsWith(":id"))?.[1] ?? "", rel = bookRels.find((r) => r.id === rid);
    if (!rel || rel.type !== "worksheet" || !files[rel.target]) { notes.add("차트 전용 시트는 화면에 보이지 않지만 저장할 때 그대로 남습니다."); continue; }
    const id = "s" + a.sheetId, doc = split(T(files, rel.target)), sr = rels(files, rel.target);
    const me: SrcSheet = { id, name: a.name, path: rel.target, rid, doc, rels: sr, rules: { raw: new Map(), left: [] }, rows: 0 }; sheets.push(me);
    for (const d of sr.filter((r) => r.type === "drawing")) { const x = rels(files, d.target); nChart += x.filter((r) => /chart/.test(r.type)).length; nPic += x.filter((r) => r.type === "image").length; }
    const fmt = top(kid(doc, "sheetFormatPr")?.xml ?? "<a/>"), px = (w: number) => Math.round(w * digit);
    const defW = fmt.defaultColWidth ? px(+fmt.defaultColWidth) : Math.ceil((+(fmt.baseColWidth ?? 8) * digit + 5) / 8) * 8, defH = Math.round(+(fmt.defaultRowHeight ?? 16.5) * 4 / 3);
    const sh: any = { id, name: a.name, tabColor: "", hidden: a.state === "hidden" ? 1 : a.state === "veryHidden" ? 2 : 0, defaultColumnWidth: defW, defaultRowHeight: defH, cellData: {}, rowData: {}, columnData: {}, mergeData: [], showGridlines: 1, defaultStyle: { ff: styles.font.name, fs: styles.font.size, vt: 3, ...styles.xfs[0] } };
    const tab = /<tabColor\b([^>]*)/.exec(kid(doc, "sheetPr")?.xml ?? "")?.[1]; if (tab) sh.tabColor = (styles as any).color(tab) ?? "";
    const sv = kid(doc, "sheetViews")?.xml ?? "", v = attrs(/<sheetView\b([^>]*)/.exec(sv)?.[1] ?? ""), pane = attrs(/<pane\b([^>]*)/.exec(sv)?.[1] ?? "");
    if (v.showGridLines === "0") sh.showGridlines = 0; if (v.zoomScale) sh.zoomRatio = Math.max(.1, Math.min(4, +v.zoomScale / 100)); if (v.rightToLeft === "1") sh.rightToLeft = 1;
    if (/frozen/i.test(pane.state ?? "")) { const xs = +(pane.xSplit ?? 0), ys = +(pane.ySplit ?? 0); sh.freeze = { xSplit: xs, ySplit: ys, startRow: ys || -1, startColumn: xs || -1 }; }
    let maxC = 0, maxR = 0;
    for (const m of (kid(doc, "cols")?.xml ?? "").matchAll(/<col\b([^>]*)/g)) {
      const c = attrs(m[1]), to = Math.min(+c.max, 16384);
      // 맨 끝까지 이어지는 열 설정은 화면에 쓸 만큼만 편다 (저장할 때 원래 범위로 되돌린다)
      for (let i = +c.min - 1; i < Math.min(to, 400); i++) sh.columnData[i] = { ...(c.width ? { w: px(+c.width) } : {}), ...(c.hidden === "1" ? { hd: 1 } : {}), ...(c.style && c.style !== "0" ? { s: "x" + c.style } : {}), ...(c.outlineLevel ? { custom: { o: c.outlineLevel, z: c.collapsed } } : {}) };
      if (to < 1000) maxC = Math.max(maxC, to);
    }
    const body = kid(doc, "sheetData")?.xml ?? "", shared: Record<string, { f: string; r: number; c: number }> = {};
    let r = -1, c = -1, cells: any = null;
    for (const m of body.matchAll(/<row\b((?:"[^"]*"|[^">])*?)\/?>|<c\b((?:"[^"]*"|[^">])*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      if (m[1] !== undefined) {
        const w = attrs(m[1]); r = w.r ? +w.r - 1 : r + 1; c = -1; cells = null;
        const row: any = {};
        if (w.ht) { row.h = Math.round(+w.ht * 4 / 3); row.ia = w.customHeight === "1" || w.customHeight === "true" ? 0 : 1; }
        if (w.hidden === "1" || w.hidden === "true") row.hd = 1;
        if (w.s && w.customFormat === "1") row.s = "x" + w.s;
        if (w.outlineLevel || w.collapsed) row.custom = { o: w.outlineLevel, z: w.collapsed };
        if (Object.keys(row).length) sh.rowData[r] = row;
        maxR = Math.max(maxR, r); continue;
      }
      const w = attrs(m[2]), inner = m[3] ?? "";
      c = w.r ? colNum(/^[A-Z]+/i.exec(w.r)![0]) : c + 1; if (w.r) r = +/\d+$/.exec(w.r)![0] - 1;
      maxC = Math.max(maxC, c);
      const cell: any = {}, raw = /<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/.exec(inner)?.[1], t = w.t;
      if (w.s && w.s !== "0") cell.s = "x" + w.s;
      if (t === "s" && raw !== undefined) { cell.v = sstText[+raw] ?? ""; cell.t = 1; if (/<r\b/.test(sst[+raw] ?? "")) { cell.custom = { k: +raw }; } }
      else if (t === "inlineStr") { cell.v = textOf(inner); cell.t = 1; }
      else if (raw !== undefined) {
        if (t === "b") { cell.v = +raw; cell.t = 3; } else if (t === "str" || t === "e") { cell.v = un(raw); cell.t = 1; } else if (t === "d") { cell.v = Date.parse(raw) / 864e5 + 25569; cell.t = 2; } else if (raw !== "") { cell.v = +raw; cell.t = 2; }
      }
      const fm = /<f\b((?:"[^"]*"|[^">])*?)(?:\/>|>([\s\S]*?)<\/f>)/.exec(inner);
      if (fm) {
        const fa = attrs(fm[1]); let f = un(fm[2] ?? "");
        if (fa.t === "shared") { if (f) shared[fa.si] = { f, r, c }; else if (shared[fa.si]) { const s = shared[fa.si]; f = offset(s.f, r - s.r, c - s.c); } }
        if (f) {
          const g = bare(f), need = [...g.replace(/"(?:[^"]|"")*"/g, '""').matchAll(/([\p{L}_][\p{L}\p{N}_.]*)\s*\(/gu)].map((x) => x[1].toUpperCase());
          const cant = fa.t === "dataTable" || /(^|[^\p{L}\p{N}\]])'?\[\d+\]|\[\[?[#@]|[\p{L}\p{N}_]\[/u.test(g.replace(/"(?:[^"]|"")*"/g, "")) || (opt.functions && need.some((n) => !opt.functions!.has(n)));
          if (cant) { cell.custom = { ...cell.custom, x: fm[0], v: cell.v ?? null }; frozen++; }
          else { cell.f = "=" + g; if (fa.t === "array") cell.custom = { ...cell.custom, a: fa.ref, f: cell.f, ...(w.cm ? { m: w.cm } : {}) }; else if (fa.cm) cell.custom = { f: cell.f }; }
        }
      }
      if (Object.keys(cell).length) { if (!cells) cells = sh.cellData[r] ??= {}; cells[c] = cell; }
    }
    // 여러 칸에 펼쳐지는 수식은 첫 칸만 두고 비운다 (남기면 화면 엔진이 #SPILL! 로 본다). 오늘 날짜처럼 열 때마다 바뀌는 수식도 다시 계산시킨다
    for (const [rr, line] of Object.entries<any>(sh.cellData)) for (const [cc, x] of Object.entries<any>(line)) {
      if (x.f && VOL.test(x.f)) { delete x.v; delete x.t; }
      if (!x.custom?.a) continue; const g = parseRef(x.custom.a); if (g.r1 === g.r2 && g.c1 === g.c2) continue; delete x.v; delete x.t;
      for (let i = g.r1; i <= g.r2; i++) for (let j = g.c1; j <= g.c2; j++) if ((i !== +rr || j !== +cc) && sh.cellData[i]?.[j]) { const y = sh.cellData[i][j]; delete y.v; delete y.t; }
    }
    for (const m of (kid(doc, "mergeCells")?.xml ?? "").matchAll(/ref="([^"]+)"/g)) { const x = parseRef(m[1]); sh.mergeData.push(range(x)); maxR = Math.max(maxR, x.r2); maxC = Math.max(maxC, x.c2); }
    const af = kid(doc, "autoFilter")?.xml;
    if (af) {
      const x = parseRef(top(af).ref ?? "A1"), cols: any[] = []; let odd = false;
      for (const m of split(af).kids) {
        if (m.name !== "filterColumn") continue;
        const q = split(m.xml), z = q.kids[0], colId = +top(m.xml).colId; if (!z) continue;
        if (z.name === "filters" && !/dateGroupItem/.test(z.xml)) cols.push({ colId, filters: { ...(top(z.xml).blank === "1" ? { blank: true } : {}), filters: [...z.xml.matchAll(/<filter\b[^>]*val="([^"]*)"/g)].map((y) => un(y[1])) } });
        else if (z.name === "customFilters") cols.push({ colId, customFilters: { ...(top(z.xml).and === "1" ? { and: 1 } : {}), customFilters: [...z.xml.matchAll(/<customFilter\b([^>]*)/g)].map((y) => { const b = attrs(y[1]); return { val: b.val ?? "", ...(b.operator ? { operator: b.operator } : {}) }; }) } });
        else odd = true;
      }
      const out: number[] = [];
      if (cols.length && !odd) for (let i = x.r1 + 1; i <= Math.min(x.r2, maxR); i++) if (sh.rowData[i]?.hd) { out.push(i); delete sh.rowData[i].hd; }
      if (!odd) filters[id] = { ref: range({ ...x, r2: Math.min(x.r2, Math.max(maxR, x.r1)) }), filterColumns: cols, cachedFilteredOut: out };
      else { sh.custom = { oddFilter: true }; notes.add("날짜·색·상위 10개로 건 필터는 화면에서 바꿀 수 없고 저장할 때 그대로 남습니다."); }
    }
    sh.rowCount = Math.min(1048576, Math.max(1000, maxR + 200)); sh.columnCount = Math.min(16384, Math.max(52, maxC + 12));
    const ru = readRules(doc, styles, id, sh.rowCount, sh.columnCount); me.rules = ru.rules; me.rows = sh.rowCount; if (ru.cf.length) cfs[id] = ru.cf; if (ru.dv.length) dvs[id] = ru.dv;
    if (ru.odd || /<x14:cfRule\b(?![^>]*type="dataBar")/.test(kid(doc, "extLst")?.xml ?? "")) notes.add("일부 조건부 서식은 화면에 보이지 않지만 저장할 때 그대로 남습니다.");
    if (kid(doc, "sheetProtection")) notes.add("보호된 시트가 있습니다. 모찌셀에서는 고칠 수 있으니 주의해 주세요.");
    data.sheetOrder.push(id); data.sheets[id] = sh;
  }
  if (!data.sheetOrder.length) throw new Error("열 수 있는 시트가 없습니다.");
  if (nChart) notes.add(`차트 ${nChart}개는 화면에 보이지 않지만 저장할 때 그대로 남습니다.`);
  if (nPic) notes.add(`그림 ${nPic}개는 화면에 보이지 않지만 저장할 때 그대로 남습니다.`);
  if (bookRels.some((r) => r.type === "pivotCacheDefinition")) notes.add("피벗 테이블은 마지막 결과만 보이고, 새로 고침은 원래 만든 프로그램에서 해야 합니다.");
  if (Object.keys(files).some((f) => /vbaProject\.bin$/.test(f))) notes.add("매크로는 실행되지 않지만 저장할 때 그대로 남습니다.");
  if (frozen) notes.add(`다른 파일을 참조하거나 지원하지 않는 수식 ${frozen}개는 마지막 결과값으로 보이고 다시 계산되지 않습니다. 수식은 저장할 때 남습니다.`);
  const names: Record<string, any> = {}, order = split(kid(bookDoc, "sheets")!.xml).kids.map((k) => "s" + top(k.xml).sheetId);
  split(kid(bookDoc, "definedNames")?.xml ?? "<a/>").kids.forEach((k, i) => {
    const a = top(k.xml); if (a.name.startsWith("_xlnm.") || a.hidden === "1" || a.function === "1" || a.vbProcedure === "1") return;
    names["n" + i] = { id: "n" + i, name: a.name, formulaOrRefString: bare(un(k.xml.replace(/^<[^>]*>|<\/[^>]*>$/g, ""))), comment: a.comment ?? "", localSheetId: a.localSheetId ? order[+a.localSheetId] : "AllDefaultWorkbook" };
  });
  data.resources = [{ name: "SHEET_DEFINED_NAME_PLUGIN", data: JSON.stringify(names) }, { name: "SHEET_FILTER_PLUGIN", data: JSON.stringify(filters) }, { name: "SHEET_CONDITIONAL_FORMATTING_PLUGIN", data: JSON.stringify(cfs) }, { name: "SHEET_DATA_VALIDATION_PLUGIN", data: JSON.stringify(dvs) }];
  return { data, notes: [...notes], src: { files, book, bookDoc, bookRels, sheets, styles, sst, sstPath, stylePath, digit } };
}
const range = (x: R) => ({ startRow: x.r1, endRow: x.r2, startColumn: x.c1, endColumn: x.c2 });
