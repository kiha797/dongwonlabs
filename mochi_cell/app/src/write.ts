// 화면 자료 → 엑셀 파일. 바꾼 부분만 새로 쓰고 나머지(차트·그림·매크로·인쇄 설정 등)는 원본을 그대로 둔다
import { strToU8, zipSync } from "fflate";
import { attrs, attrText, esc, join, kid, put, split, textOf, top, type Doc } from "./xml.ts";
import { addr, follow, mapRefs, offset, parseRef, quote, refText, shiftR, type Op, type R } from "./refs.ts";
import { writeRules } from "./rules.ts";
import { blank, isErr, relPath, rels, T, type Source, type SrcSheet } from "./read.ts";

export interface Extra { ops: Map<string, Op[]>; spill?: any; spillData?: any }   // 행·열 변경 기록(시트 id 기준), 펼쳐진 배열 수식
const SHEET = "sheetPr dimension sheetViews sheetFormatPr cols sheetData sheetCalcPr sheetProtection protectedRanges scenarios autoFilter sortState dataConsolidate customSheetViews mergeCells phoneticPr conditionalFormatting dataValidations hyperlinks printOptions pageMargins pageSetup headerFooter rowBreaks colBreaks customProperties cellWatches ignoredErrors smartTags drawing legacyDrawing legacyDrawingHF picture oleObjects controls webPublishItems tableParts extLst".split(" ");
const BOOK = "fileVersion fileSharing workbookPr workbookProtection bookViews sheets functionGroups externalReferences definedNames calcPr".split(" ");
// 엑셀 2010 이후 함수는 파일 안에서 앞에 _xlfn. 을 붙여 적는다
const NEW = new Set("ACOT ACOTH AGGREGATE ARABIC ARRAYTOTEXT BASE BETA.DIST BETA.INV BINOM.DIST BINOM.DIST.RANGE BINOM.INV BITAND BITLSHIFT BITOR BITRSHIFT BITXOR BYCOL BYROW CEILING.MATH CEILING.PRECISE CHISQ.DIST CHISQ.DIST.RT CHISQ.INV CHISQ.INV.RT CHISQ.TEST CHOOSECOLS CHOOSEROWS COMBINA CONCAT CONFIDENCE.NORM CONFIDENCE.T COT COTH COVARIANCE.P COVARIANCE.S CSC CSCH DAYS DECIMAL DROP ENCODEURL ERF.PRECISE ERFC.PRECISE EXPAND EXPON.DIST F.DIST F.DIST.RT F.INV F.INV.RT F.TEST FIELDVALUE FILTERXML FLOOR.MATH FLOOR.PRECISE FORECAST.ETS FORECAST.LINEAR FORMULATEXT GAMMA GAMMA.DIST GAMMA.INV GAMMALN.PRECISE GAUSS HSTACK HYPGEOM.DIST IFNA IFS IMCOSH IMCOT IMCSC IMCSCH IMSEC IMSECH IMSINH IMTAN ISFORMULA ISO.CEILING ISOMITTED ISOWEEKNUM LAMBDA LET LOGNORM.DIST LOGNORM.INV MAKEARRAY MAP MAXIFS MINIFS MODE.MULT MODE.SNGL MUNIT NEGBINOM.DIST NETWORKDAYS.INTL NORM.DIST NORM.INV NORM.S.DIST NORM.S.INV NUMBERVALUE PDURATION PERCENTILE.EXC PERCENTILE.INC PERCENTRANK.EXC PERCENTRANK.INC PERMUTATIONA PHI POISSON.DIST QUARTILE.EXC QUARTILE.INC RANDARRAY RANK.AVG RANK.EQ REDUCE RRI SCAN SEC SECH SEQUENCE SHEET SHEETS SKEW.P SORTBY STDEV.P STDEV.S SWITCH T.DIST T.DIST.2T T.DIST.RT T.INV T.INV.2T T.TEST TAKE TEXTAFTER TEXTBEFORE TEXTJOIN TEXTSPLIT TOCOL TOROW UNICHAR UNICODE UNIQUE VALUETOTEXT VAR.P VAR.S VSTACK WEBSERVICE WEIBULL.DIST WRAPCOLS WRAPROWS XLOOKUP XMATCH XOR Z.TEST GROUPBY PIVOTBY PERCENTOF TRIMRANGE REGEXTEST REGEXEXTRACT REGEXREPLACE IMAGE TRANSLATE DETECTLANGUAGE STOCKHISTORY".split(" "));
for (const x of ["NETWORKDAYS.INTL", "ISO.CEILING", "AGGREGATE"]) NEW.delete(x);
const DYN = /\b(FILTER|SORT|SORTBY|UNIQUE|SEQUENCE|RANDARRAY|VSTACK|HSTACK|TOCOL|TOROW|TAKE|DROP|EXPAND|CHOOSECOLS|CHOOSEROWS|WRAPROWS|WRAPCOLS|TEXTSPLIT|BYROW|BYCOL|MAP|SCAN|REDUCE|MAKEARRAY|LET|LAMBDA|GROUPBY|PIVOTBY)\(/i;
const strs = (f: string, fn: (s: string) => string) => f.split(/("(?:[^"]|"")*"|'(?:[^']|'')*')/).map((x, i) => i % 2 ? x : fn(x)).join("");
export function toFile(f: string): string {
  f = f.replace(/^=/, "");
  const vars = new Set<string>();       // LET · LAMBDA 의 변수 이름은 _xlpm. 을 붙인다
  strs(f, (s) => { for (const m of s.matchAll(/\bLET\(\s*([\p{L}_][\p{L}\p{N}_]*)\s*,/giu)) vars.add(m[1].toLowerCase()); for (const m of s.matchAll(/\bLAMBDA\(((?:\s*[\p{L}_][\p{L}\p{N}_]*\s*,)+)/giu)) m[1].split(",").forEach((x) => x.trim() && vars.add(x.trim().toLowerCase())); return s; });
  if (/\bLET\(/i.test(f)) letVars(f).forEach((v) => vars.add(v));
  return strs(f, (s) => s.replace(/([\p{L}_][\p{L}\p{N}_.]*)(\s*\()?/gu, (m, n: string, p = "") => { const u = n.toUpperCase(); return p ? (u === "FILTER" || u === "SORT" ? "_xlfn._xlws." + u : NEW.has(u) ? "_xlfn." + u : n) + p : vars.has(n.toLowerCase()) ? "_xlpm." + n : m; }));
}
/** LET(이름,값,이름,값,…,식) 의 이름들 */
function letVars(f: string): string[] {
  const out: string[] = [];
  for (const m of f.matchAll(/\bLET\(/gi)) {
    let d = 0, q = "", s = m.index! + m[0].length, a: string[] = [], cur = "";
    for (let i = s; i < f.length; i++) { const x = f[i]; if (q) { if (x === q) q = ""; cur += x; continue; } if (x === '"' || x === "'") q = x; if ("({".includes(x)) d++; if (")}".includes(x)) { if (!d) break; d--; } if (x === "," && !d) { a.push(cur); cur = ""; } else cur += x; }
    a.forEach((x, i) => { if (i % 2 === 0) out.push(x.trim().toLowerCase()); });
  }
  return out;
}
const toR = (x: any): R => ({ r1: x.startRow, r2: x.endRow, c1: x.startColumn, c2: x.endColumn });
const keys = (o: any) => Object.keys(o ?? {}).map(Number).filter((x) => x >= 0).sort((a, b) => a - b);

export function write(snap: any, src: Source, ex: Extra): { bytes: Uint8Array; notes: string[] } {
  const files = { ...src.files }, notes = new Set<string>(), sst = [...src.sst], at = new Map<string, number>(), res = (n: string) => { const x = (snap.resources ?? []).find((r: any) => r.name === n)?.data; return x ? JSON.parse(x) : {}; };
  const sstText = sst.map(textOf); sst.forEach((x, i) => { if (!/<r\b|<rPh/.test(x) && !at.has(sstText[i])) at.set(sstText[i], i); });
  const str = (v: string) => { let i = at.get(v); if (i === undefined) { i = sst.push(`<si><t xml:space="preserve">${esc(v.replace(/_x([0-9A-F]{4})_/gi, "_x005F_x$1_")).replace(/\r\n?/g, "\n")}</t></si>`) - 1; at.set(v, i); } return i; };
  const sid = (s: any) => typeof s === "string" ? (/^x\d+$/.test(s) ? +s.slice(1) : src.styles.id(snap.styles?.[s])) : s ? src.styles.id(s) : 0;
  const list = snap.sheetOrder.map((i: string) => snap.sheets[i]), old = new Map(src.sheets.map((s) => [s.id, s]));
  const names = new Map<string, string>(), ops = new Map<string, Op[]>();
  for (const s of src.sheets) { const now = snap.sheets[s.id]; if (now && now.name !== s.name) names.set(s.name, now.name); const o = ex.ops.get(s.id); if (o?.length) ops.set(s.name, o); }
  const moved = names.size > 0 || ops.size > 0, fx = (f: string, home: string) => moved ? follow(f, home, ops, names) : f;
  const filters = res("SHEET_FILTER_PLUGIN"), cfs = res("SHEET_CONDITIONAL_FORMATTING_PLUGIN"), dvs = res("SHEET_DATA_VALIDATION_PLUGIN"), M = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  let ct = T(files, "[Content_Types].xml"), rel = T(files, relPath(src.book)), next = Math.max(0, ...src.bookRels.map((r) => +(/\d+$/.exec(r.id)?.[0] ?? 0))), sheetNo = Math.max(0, ...src.sheets.map((s) => +s.id.slice(1)), ...split(kid(src.bookDoc, "sheets")!.xml).kids.map((k) => +top(k.xml).sheetId));
  const dir = src.book.replace(/[^/]*$/, ""), entries: string[] = [], ids: string[] = [];

  for (const s of list) {
    const o = old.get(s.id), doc: Doc = o ? { ...o.doc, kids: [...o.doc.kids] } : split(T(blank(), "xl/worksheets/sheet1.xml"));
    if (o) keepUp(doc, o, s);
    writeRules(doc, src.styles, cfs[s.id] ?? [], dvs[s.id] ?? [], o?.rules, ex.ops.get(s.id) ?? [], (f) => fx(f, o?.name ?? s.name), s.rowCount ?? 1000, SHEET);
    body(doc, s, o);
    let path = o?.path, rid = o?.rid, no = o ? +o.id.slice(1) : ++sheetNo;
    if (!path) {
      let n = 1; while (files[`${dir}worksheets/sheet${n}.xml`]) n++;
      path = `${dir}worksheets/sheet${n}.xml`; rid = `rId${++next}`;
      ct = ct.replace("</Types>", `<Override PartName="/${path}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`);
      rel = rel.replace("</Relationships>", `<Relationship Id="${rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${n}.xml"/></Relationships>`);
    }
    files[path] = strToU8(join(doc));
    entries.push(`<sheet name="${esc(s.name)}" sheetId="${no}"${s.hidden ? ` state="${s.hidden === 2 ? "veryHidden" : "hidden"}"` : ""} r:id="${rid}"/>`); ids.push(s.id);
  }
  const drop = (p: string) => { delete files[p]; delete files[relPath(p)]; ct = ct.replace(new RegExp(`<Override\\b[^>]*PartName="/${p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"[^>]*?(?:/>|></Override>)`), ""); };
  const unrel = (id: string) => { rel = rel.replace(new RegExp(`<Relationship\\b[^>]*\\bId="${id}"[^>]*?(?:/>|></Relationship>)`), ""); };
  for (const s of src.sheets) if (!snap.sheets[s.id]) {
    // 지운 시트에만 달려 있던 표·메모는 함께 지운다 (남으면 엑셀이 복구를 묻는다)
    for (const r of s.rels) if (r.mode !== "External" && /^(table|comments|vmlDrawing|drawing|printerSettings|pivotTable|threadedComment)$/.test(r.type)) drop(r.target);
    drop(s.path); unrel(s.rid);
  }
  const chain = src.bookRels.find((r) => r.type === "calcChain"); if (chain) { drop(chain.target); unrel(chain.id); }

  // ---- 통합 문서 ----
  const book: Doc = { ...src.bookDoc, kids: [...src.bookDoc.kids] }, was = split(kid(book, "sheets")!.xml).kids.map((k) => ({ id: "s" + top(k.xml).sheetId, xml: k.xml }));
  was.forEach((w, i) => { if (!old.has(w.id)) { entries.splice(Math.min(i, entries.length), 0, w.xml); ids.splice(Math.min(i, ids.length), 0, w.id); } });   // 차트 전용 시트
  put(book, "sheets", `<sheets>${entries.join("")}</sheets>`, BOOK);
  const dn: { key: string; xml: string }[] = [], add = (n: string, a: Record<string, unknown>, f: string) => dn.push({ key: (n + (a.localSheetId ?? "")).toLowerCase(), xml: `<definedName${attrText({ name: n, ...a })}>${esc(f)}</definedName>` });
  split(kid(book, "definedNames")?.xml ?? "<a/>").kids.forEach((k) => {
    const { name, localSheetId: l, ...a } = top(k.xml), keep = name.startsWith("_xlnm.") || a.hidden === "1" || a.function === "1" || a.vbProcedure === "1"; if (!keep || name === "_xlnm._FilterDatabase") return;
    const i = l === undefined ? -2 : ids.indexOf(was[+l]?.id); if (i === -1) return;
    const f = fx(k.xml.replace(/^<[^>]*>|<\/[^>]*>$/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'"), "");
    if (!(name.startsWith("_xlnm.") && f.includes("#REF!"))) add(name, { ...a, localSheetId: i === -2 ? undefined : i }, f);
  });
  for (const n of Object.values<any>(res("SHEET_DEFINED_NAME_PLUGIN"))) { const i = n.localSheetId && n.localSheetId !== "AllDefaultWorkbook" ? ids.indexOf(n.localSheetId) : -2; if (i !== -1) add(n.name, { localSheetId: i === -2 ? undefined : i, comment: n.comment || undefined }, toFile(n.formulaOrRefString ?? "")); }
  for (const s of list) { const f = filters[s.id]?.ref ?? (s.custom?.oddFilter ? undefined : null); if (f) { const x = toR(f); add("_xlnm._FilterDatabase", { localSheetId: ids.indexOf(s.id), hidden: 1 }, `${quote(s.name)}!$${addr(x.r1, x.c1).replace(/(\d+)/, "$$$1")}:$${addr(x.r2, x.c2).replace(/(\d+)/, "$$$1")}`); } }
  const uniq = [...new Map(dn.map((d) => [d.key, d.xml])).entries()].sort((a, b) => a[0] < b[0] ? -1 : 1).map((x) => x[1]);
  put(book, "definedNames", uniq.length ? `<definedNames>${uniq.join("")}</definedNames>` : "", BOOK);
  const { fullCalcOnLoad: _, ...calc } = top(kid(book, "calcPr")?.xml ?? "<a/>"); put(book, "calcPr", `<calcPr${attrText({ calcId: "191029", ...calc, fullCalcOnLoad: 1 })}/>`, BOOK);
  const views = kid(book, "bookViews"); if (views) put(book, "bookViews", views.xml.replace(/\s(activeTab|firstSheet)="\d+"/g, "").replace(/<workbookView\b/, `<workbookView activeTab="${Math.max(0, list.findIndex((s: any) => !s.hidden) >= 0 ? ids.indexOf(list.find((s: any) => !s.hidden).id) : 0)}"`), BOOK);
  files[src.book] = strToU8(join(book));
  files[src.stylePath] = strToU8(src.styles.text());
  if (sst.length) {
    files[src.sstPath] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<sst ${M.split(" ")[0]} uniqueCount="${sst.length}">${sst.join("")}</sst>`);
    if (!ct.includes(`/${src.sstPath}"`)) ct = ct.replace("</Types>", `<Override PartName="/${src.sstPath}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/></Types>`);
    if (!src.bookRels.some((r) => r.type === "sharedStrings")) rel = rel.replace("</Relationships>", `<Relationship Id="rId${++next}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="${src.sstPath.replace(dir, "")}"/></Relationships>`);
  }
  if (moved) for (const p of Object.keys(files)) if (/\/charts\/chart[^/]*\.xml$/.test(p)) files[p] = strToU8(T(files, p).replace(/(<(?:\w+:)?f(?:\s[^>]*)?>)([^<]*)(<\/)/g, (_m, a, f, b) => a + esc(fx(unesc(f), "")) + b));
  files["[Content_Types].xml"] = strToU8(ct); files[relPath(src.book)] = strToU8(rel);
  return { bytes: zipSync(files, { level: 6 }), notes: [...notes] };

  // ---- 시트 본문 ----
  function body(doc: Doc, s: any, o?: SrcSheet) {
    const spill = ex.spill?.[s.id] ?? {}, spillData = ex.spillData?.[s.id] ?? {}, cd = s.cellData ?? {}, rd = s.rowData ?? {}, flt = filters[s.id], hiddenRows = new Set<number>(flt?.cachedFilteredOut ?? []), out: string[] = [];
    const masters: Record<string, { f: string; r: number; c: number }> = {};
    for (const r of keys(cd)) for (const c of keys(cd[r])) { const x = cd[r][c]; if (x?.si && x.f) masters[x.si] = { f: x.f, r, c }; }
    let r2 = 0, c2 = 0, r1 = Infinity, c1 = Infinity;
    for (const r of [...new Set([...keys(cd), ...keys(rd), ...keys(spillData), ...hiddenRows])].sort((a, b) => a - b)) {
      const row = rd[r] ?? {}, line: string[] = [], cells = cd[r] ?? {}, extra = spillData[r] ?? {};
      for (const c of [...new Set([...keys(cells), ...keys(extra)])].sort((a, b) => a - b)) {
        const x = cells[c] ?? {}, st = sid(x.s), k = x.custom ?? {};
        let f: string | undefined = x.f || (x.si && masters[x.si] ? "=" + offset(masters[x.si].f.replace(/^=/, ""), r - masters[x.si].r, c - masters[x.si].c) : undefined);
        let v = x.p ? String(x.p.body?.dataStream ?? "").replace(/\r\n$/, "").replace(/\r/g, "\n") : x.v, t = x.t, ftag = "";
        if (!f && (v === undefined || v === null || v === "") && extra[c]) { v = extra[c].v; t = extra[c].t; }
        if (!f && k.x && (v ?? null) === (k.v ?? null)) ftag = moved && o ? k.x.replace(/(>)([\s\S]*)(<\/f>)/, (_m: string, a: string, b: string, z: string) => a + esc(fx(unesc(b), "")) + z).replace(/\st="shared"|\ssi="\d+"|\sref="[^"]*"/g, (q: string) => /t="shared"/.test(k.x) ? "" : q) : k.x.replace(/\st="shared"|\ssi="\d+"|\sref="[^"]*"/g, (q: string) => /t="shared"/.test(k.x) ? "" : q);
        else if (f && f !== "=") {
          const g = spill[r]?.[c], area = g ? refText(toR(g)) : addr(r, c), same = k.f === f, body = esc(toFile(f)), noStr = f.replace(/"(?:[^"]|"")*"/g, "");
          const ranged = /[A-Z]\$?\d+:\$?[A-Z]+\$?\d+\)?\s*[*+\-/&=<>^]|[*+\-/&=<>^]\s*\(?(?:'[^']+'!|[\p{L}\p{N}_]+!)?\$?[A-Z]+\$?\d+:/iu.test(noStr) && !/SUMPRODUCT/i.test(noStr);
          const arr = same && k.a ? k.a : area.includes(":") || DYN.test(noStr) || (ranged && !(o && same)) ? area : "";
          ftag = `<f${arr ? ` t="array" ref="${same && k.a && !ops.size ? k.a : area}"` : ""}>${body}</f>`;
        }
        let vt = "", val = "";
        if (v !== undefined && v !== null && v !== "") {
          if (t === 3 || typeof v === "boolean") { vt = "b"; val = v === true || +v === 1 || /^true$/i.test(String(v)) ? "1" : "0"; }
          else if (ftag && isErr(v)) { vt = "e"; val = esc(v); }
          else if (typeof v === "number" && t !== 1 && t !== 4) { if (Number.isFinite(v)) val = String(v); }
          else if (t === 2 && String(v).trim() !== "" && Number.isFinite(+v)) val = String(+v);
          else if (ftag) { vt = "str"; val = esc(v); }
          else if (isErr(v) && t !== 4 && t !== 1) { vt = "e"; val = esc(v); }
          else { vt = "s"; val = String(k.k !== undefined && sstText[k.k] === String(v) ? k.k : str(String(v))); }
        }
        if (!ftag && !val && !st) continue;
        r2 = Math.max(r2, r); c2 = Math.max(c2, c); r1 = Math.min(r1, r); c1 = Math.min(c1, c);
        line.push(`<c r="${addr(r, c)}"${k.m && k.f === f && f ? ` cm="${k.m}"` : ""}${st ? ` s="${st}"` : ""}${vt ? ` t="${vt}"` : ""}${ftag || val ? `>${ftag}${val ? `<v>${val}</v>` : ""}</c>` : "/>"}`);
      }
      const ht = row.ia && row.ah ? row.ah : row.h, rs = sid(row.s);
      const a = attrText({ s: rs || "", customFormat: rs ? 1 : "", ht: ht ? +(ht * .75).toFixed(2) : "", customHeight: ht && !row.ia ? 1 : "", hidden: row.hd || hiddenRows.has(r) ? 1 : "", outlineLevel: row.custom?.o, collapsed: row.custom?.z });
      if (line.length || a) out.push(`<row r="${r + 1}"${a}${line.length ? `>${line.join("")}</row>` : "/>"}`);
    }
    put(doc, "sheetData", out.length ? `<sheetData>${out.join("")}</sheetData>` : "<sheetData/>", SHEET);
    put(doc, "dimension", `<dimension ref="${r1 === Infinity ? "A1" : refText({ r1, c1, r2, c2 })}"/>`, SHEET);
    // 열
    const cols: { a: number; b: number; k: string }[] = [], tail = o && !ex.ops.get(o.id)?.some((z) => z.k === "col") ? [...(kid(o.doc, "cols")?.xml ?? "").matchAll(/<col\b([^>]*)/g)].map((m) => attrs(m[1])).filter((z) => +z.max > 400) : [];
    for (const c of keys(s.columnData)) {
      const x = s.columnData[c], st = sid(x.s); if (x.w === undefined && !x.hd && !st) continue;
      const k = attrText({ width: +((x.w ?? s.defaultColumnWidth) / src.digit).toFixed(6), style: st || "", hidden: x.hd ? 1 : "", customWidth: 1, outlineLevel: x.custom?.o, collapsed: x.custom?.z }), p = cols.at(-1);
      if (p && p.k === k && p.b === c - 1) p.b = c; else cols.push({ a: c, b: c, k });
    }
    for (const z of tail) { const { min, max, ...rest } = z, p = cols.at(-1), a = Math.max(+min - 1, 400); if (p && p.b === a - 1) p.b = +max - 1; else cols.push({ a, b: +max - 1, k: attrText(rest) }); }
    put(doc, "cols", cols.length ? `<cols>${cols.map((c) => `<col min="${c.a + 1}" max="${c.b + 1}"${c.k}/>`).join("")}</cols>` : "", SHEET);
    if (!o) put(doc, "sheetFormatPr", `<sheetFormatPr defaultColWidth="${+(s.defaultColumnWidth / src.digit).toFixed(4)}" defaultRowHeight="${s.defaultRowHeight * .75}"/>`, SHEET);
    const mg = (s.mergeData ?? []).map(toR).filter((x: R) => x.r1 !== x.r2 || x.c1 !== x.c2);
    put(doc, "mergeCells", mg.length ? `<mergeCells count="${mg.length}">${mg.map((x: R) => `<mergeCell ref="${refText(x)}"/>`).join("")}</mergeCells>` : "", SHEET);
    // 필터
    if (flt?.ref) {
      const fc = (flt.filterColumns ?? []).map((x: any) => { const z = x.filters, u = x.customFilters; return z ? `<filterColumn colId="${x.colId}"><filters${z.blank ? ' blank="1"' : ""}>${(z.filters ?? []).map((y: string) => `<filter val="${esc(y)}"/>`).join("")}</filters></filterColumn>` : u ? `<filterColumn colId="${x.colId}"><customFilters${u.and ? ' and="1"' : ""}>${u.customFilters.map((y: any) => `<customFilter${attrText({ operator: y.operator, val: y.val })}/>`).join("")}</customFilters></filterColumn>` : ""; }).join("");
      put(doc, "autoFilter", `<autoFilter ref="${refText(toR(flt.ref))}">${fc}</autoFilter>`, SHEET);
    } else if (!s.custom?.oddFilter) { put(doc, "autoFilter", "", SHEET); }
    // 보기: 틀 고정 · 눈금선 · 배율
    const z = s.freeze ?? {}, xs = Math.max(0, z.xSplit ?? 0), ys = Math.max(0, z.ySplit ?? 0), sv = kid(doc, "sheetViews")?.xml ?? '<sheetViews><sheetView workbookViewId="0"/></sheetViews>';
    const { showGridLines: _g, zoomScale: _z, tabSelected: _t, topLeftCell: _c, rightToLeft: _r, ...va } = attrs(/<sheetView\b([^>]*)/.exec(sv)?.[1] ?? "");
    const pane = xs || ys ? `<pane${attrText({ xSplit: xs || "", ySplit: ys || "", topLeftCell: addr(ys, xs), activePane: xs && ys ? "bottomRight" : ys ? "bottomLeft" : "topRight", state: "frozen" })}/>` : "", zoom = Math.round((s.zoomRatio ?? 1) * 100);
    put(doc, "sheetViews", `<sheetViews><sheetView${attrText({ ...va, showGridLines: s.showGridlines === 0 ? 0 : "", rightToLeft: s.rightToLeft ? 1 : "", zoomScale: zoom !== 100 ? zoom : "", workbookViewId: va.workbookViewId ?? 0 })}${pane ? `>${pane}</sheetView>` : "/>"}</sheetViews>`, SHEET);
    const pr = kid(doc, "sheetPr")?.xml ?? "<sheetPr/>", d = split(pr), col = /^#?([0-9a-f]{6})$/i.exec(s.tabColor ?? "")?.[1];
    const orig = o ? /<tabColor\b[^>]*>/.exec(kid(o.doc, "sheetPr")?.xml ?? "")?.[0] : undefined;
    d.kids = d.kids.filter((x) => x.name !== "tabColor"); if (col) d.kids.unshift({ name: "tabColor", xml: orig && (src.styles as any).color(orig)?.slice(1) === col.toLowerCase() ? orig.replace(/\/?>$/, "/>") : `<tabColor rgb="FF${col.toUpperCase()}"/>` });
    if (col || kid(doc, "sheetPr")) put(doc, "sheetPr", d.kids.length ? join(d) : d.open.replace(/>$/, "/>"), SHEET);
  }

  // ---- 화면에 없는 부분을 행·열 변경에 맞추기 ----
  function keepUp(doc: Doc, o: SrcSheet, s: any) {
    const list = ex.ops.get(o.id) ?? [], sq = (v: string) => v.split(/\s+/).map((x) => shiftR(parseRef(x), list)).filter(Boolean).map((x) => refText(x!)).join(" ");
    if (moved) doc.kids = doc.kids.flatMap((k) => {
      if (k.name === "extLst" || k.name === "ignoredErrors") {
        let x = k.xml.replace(/(<(?:x14:|xm:)?(?:formula1|formula2|formula|f)>)([^<]*)(<\/)/g, (_m, a, f, b) => a + esc(fx(unesc(f), o.name)) + b);
        if (list.length) x = x.replace(/<xm:sqref>([^<]*)</g, (_m, v) => `<xm:sqref>${sq(v)}<`).replace(/\ssqref="([^"]*)"/g, (_m, v) => ` sqref="${sq(v)}"`);
        return [{ ...k, xml: x }];
      }
      if (k.name === "hyperlinks") { const x = k.xml.replace(/<hyperlink\b[^>]*\/>/g, (h) => { const a = top(h), g = sq(a.ref); return g ? h.replace(/\sref="[^"]*"/, ` ref="${g}"`).replace(/\slocation="([^"]*)"/, (_m, v) => ` location="${esc(fx(unesc(v), o.name))}"`) : ""; }); return /<hyperlink\b/.test(x) ? [{ ...k, xml: x }] : []; }
      return [k];
    });
    if (list.length) { put(doc, "sortState", "", SHEET); if (s.custom?.oddFilter) { const a = kid(doc, "autoFilter"); if (a) put(doc, "autoFilter", a.xml.replace(/ref="([^"]*)"/, (_m, v) => `ref="${sq(v)}"`), SHEET); } }
    for (const r of o.rels) {
      if (r.type === "drawing" && list.length && files[r.target]) {
        const mv = (n: number, kind: "row" | "col") => { for (const z of list) if (z.k === kind) n = z.n > 0 ? (n >= z.at ? n + z.n : n) : n >= z.at - z.n ? n + z.n : Math.min(n, z.at); return n; };
        files[r.target] = strToU8(T(files, r.target).replace(/<(\w+:)?(row|col)>(\d+)</g, (_m, p = "", k: "row" | "col", n) => `<${p}${k}>${mv(+n, k)}<`));
      }
      if (r.type === "comments" && list.length && files[r.target]) files[r.target] = strToU8(T(files, r.target).replace(/<comment\b[^>]*>[\s\S]*?<\/comment>/g, (m) => { const g = sq(top(m).ref); return g ? m.replace(/ref="[^"]*"/, `ref="${g}"`) : ""; }));
      if (r.type === "vmlDrawing" && list.length && files[r.target]) files[r.target] = strToU8(T(files, r.target).replace(/<x:Row>(\d+)<\/x:Row>\s*<x:Column>(\d+)<\/x:Column>/g, (_m, a, b) => { const g = shiftR({ r1: +a, r2: +a, c1: +b, c2: +b }, list); return g ? `<x:Row>${g.r1}</x:Row><x:Column>${g.c1}</x:Column>` : _m; }));
      if (r.type === "pivotTable" && list.length && files[r.target]) files[r.target] = strToU8(T(files, r.target).replace(/(<location\b[^>]*ref=")([^"]*)/, (_m, a, v) => a + (sq(v) || v)));
      if (r.type === "table" && files[r.target]) {
        const d = split(T(files, r.target)), a = top(d.open), was = parseRef(a.ref), x = shiftR(was, list), tc = kid(d, "tableColumns");
        const cut = !x || x.c2 - x.c1 !== was.c2 - was.c1 || !tc;
        if (cut) {   // 표 안에서 열을 넣거나 빼면 표 정의가 맞지 않으므로 일반 범위로 바꾼다
          drop(r.target); const tp = kid(doc, "tableParts"), left = (tp?.xml ?? "").replace(new RegExp(`<tablePart\\b[^>]*"${r.id}"[^>]*/>`), ""), n = left.match(/<tablePart\b/g)?.length ?? 0;
          put(doc, "tableParts", n ? left.replace(/count="\d+"/, `count="${n}"`) : "", SHEET);
          const rp = relPath(o.path); files[rp] = strToU8(T(files, rp).replace(new RegExp(`<Relationship\\b[^>]*\\bId="${r.id}"[^>]*?/>`), ""));
          notes.add(`「${s.name}」 시트의 표는 열을 넣거나 빼서 일반 범위로 저장했습니다.`); continue;
        }
        d.open = d.open.replace(/\sref="[^"]*"/, ` ref="${refText(x!)}"`);
        const f = kid(d, "autoFilter"); if (f && list.length) { const g = shiftR(parseRef(top(f.xml).ref), list); f.xml = g ? f.xml.replace(/ref="[^"]*"/, `ref="${refText(g)}"`) : f.xml; }
        if (a.headerRowCount !== "0") {
          // 머리글 글자와 표의 열 이름이 다르면 엑셀이 파일을 복구하려 한다
          const q = split(tc!.xml), used = new Set<string>();
          q.kids.forEach((k, i) => { let n = String(s.cellData?.[x!.r1]?.[x!.c1 + i]?.v ?? "") || `열${i + 1}`; const b = n; for (let j = 2; used.has(n.toLowerCase()); j++) n = b + j; used.add(n.toLowerCase()); const cell = (s.cellData[x!.r1] ??= {})[x!.c1 + i] ??= {}; if (String(cell.v ?? "") !== n) { cell.v = n; cell.t = 1; delete cell.custom; } else if (typeof cell.v !== "string") { cell.v = n; cell.t = 1; } k.xml = k.xml.replace(/\sname="[^"]*"/, () => ` name="${esc(n).replace(/\n/g, "_x000a_")}"`); });
          tc!.xml = join(q);
        }
        files[r.target] = strToU8(join(d));
      }
    }
  }
}
const unesc = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
export { mapRefs };
