// 조건부 서식 · 데이터 유효성 검사: 엑셀 파일 <-> 화면. 고치지 않은 규칙은 파일에 있던 글을 그대로 다시 쓴다
import { attrs, attrText, esc, kid, split, top, un, type Doc, type Node } from "./xml.ts";
import { offset, parseRef, refText, shiftR, type Op, type R } from "./refs.ts";
import type { Styles } from "./style.ts";

interface Raw { kind: "cf" | "dv"; same: string; xml: string; refs: R[]; clip: R[] }
export interface Rules { raw: Map<string, Raw>; left: string[] }
const G = (x: R) => ({ startRow: x.r1, endRow: x.r2, startColumn: x.c1, endColumn: x.c2 }), U = (x: any): R => ({ r1: x.startRow, r2: x.endRow, c1: x.startColumn, c2: x.endColumn });
const refs = (s: string) => s.trim().split(/\s+/).filter(Boolean).map(parseRef), tag = (x: string, n: string) => [...x.matchAll(new RegExp(`<(?:x14:)?${n}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:x14:)?${n}>`, "g"))].map((m) => un(m[1].replace(/<\/?xm:f>/g, "")));
const NUMOP = ["greaterThan", "greaterThanOrEqual", "lessThan", "lessThanOrEqual", "between", "notBetween", "equal", "notEqual"];
const TIME = ["today", "yesterday", "tomorrow", "last7Days", "thisMonth", "lastMonth", "nextMonth", "thisWeek", "lastWeek", "nextWeek"];
const core = (r: any) => JSON.stringify([r.rule ?? { t: r.type, a: r.formula1 ?? "", b: r.formula2 ?? "", o: r.operator, l: r.allowBlank, d: r.showDropDown, e: r.showErrorMessage, m: r.error ?? "", s: r.errorStyle }, r.stopIfTrue ?? null]);
const num = (f: string | undefined) => f !== undefined && f.trim() !== "" && Number.isFinite(+f) ? +f : undefined;

export function readRules(doc: Doc, st: Styles, id: string, rows: number, cols: number): { cf: any[]; dv: any[]; rules: Rules; odd: number } {
  const raw = new Map<string, Raw>(), left: string[] = [], cf: any[] = [], dv: any[] = []; let odd = 0;
  const clip = (a: R[]) => a.map((x) => ({ ...x, r2: Math.min(x.r2, rows - 1), c2: Math.min(x.c2, cols - 1) })).filter((x) => x.r1 <= x.r2 && x.c1 <= x.c2);
  const cfv = (x: string, d: string) => { const a = attrs(x), t = a.type === "autoMin" ? "min" : a.type === "autoMax" ? "max" : a.type ?? d; return { type: t, ...(t === "min" || t === "max" ? {} : { value: t === "formula" ? "=" + a.val : num(a.val) ?? "=" + a.val }), ...(t !== "min" && t !== "max" && t !== "formula" && num(a.val) === undefined ? { type: "formula" } : {}) }; };
  for (const k of doc.kids) {
    if (k.name !== "conditionalFormatting") continue; const g = refs(top(k.xml).sqref ?? "");
    for (const z of split(k.xml).kids) {
      if (z.name !== "cfRule") continue; const a = top(z.xml), f = tag(z.xml, "formula"), style = st.dxf(a.dxfId), hl = { type: "highlightCell", style }; let rule: any;
      const vo = [...z.xml.matchAll(/<cfvo\b([^>]*)/g)].map((m) => m[1]), col = [...z.xml.matchAll(/<color\b([^>]*)/g)].map((m) => st.color(m[1]) ?? "#000000");
      switch (a.type) {
        case "cellIs": { const v = f.map(num); rule = v.every((x) => x !== undefined) ? { ...hl, subType: "number", operator: a.operator, value: /etween/.test(a.operator) ? v : v[0] } : /^".*"$/.test(f[0] ?? "") && /^(equal|notEqual)$/.test(a.operator) ? { ...hl, subType: "text", operator: a.operator, value: f[0].slice(1, -1).replace(/""/g, '"') } : undefined;
          if (!rule && g[0]) { const c = refText({ ...g[0], r2: g[0].r1, c2: g[0].c1 }), o = ({ greaterThan: ">", greaterThanOrEqual: ">=", lessThan: "<", lessThanOrEqual: "<=", equal: "=", notEqual: "<>" } as any)[a.operator]; rule = { ...hl, subType: "formula", value: o ? `=${c}${o}${f[0]}` : a.operator === "between" ? `=AND(${c}>=${f[0]},${c}<=${f[1]})` : `=OR(${c}<${f[0]},${c}>${f[1]})` }; } break; }
        case "expression": rule = { ...hl, subType: "formula", value: "=" + (f[0] ?? "") }; break;
        case "duplicateValues": case "uniqueValues": rule = { ...hl, subType: a.type }; break;
        case "top10": rule = { ...hl, subType: "rank", isBottom: a.bottom === "1", isPercent: a.percent === "1", value: +(a.rank ?? 10) }; break;
        case "aboveAverage": if (!a.stdDev) rule = { ...hl, subType: "average", operator: (a.aboveAverage === "0" ? "lessThan" : "greaterThan") + (a.equalAverage === "1" ? "OrEqual" : "") }; break;
        case "containsText": case "notContainsText": case "beginsWith": case "endsWith": if (a.text !== undefined) rule = { ...hl, subType: "text", operator: a.type, value: a.text }; break;
        case "containsBlanks": case "notContainsBlanks": case "containsErrors": case "notContainsErrors": rule = { ...hl, subType: "text", operator: a.type }; break;
        case "timePeriod": if (TIME.includes(a.timePeriod)) rule = { ...hl, subType: "timePeriod", operator: a.timePeriod }; break;
        case "colorScale": if (vo.length === col.length && vo.length > 1) rule = { type: "colorScale", config: vo.map((x, index) => ({ index, color: col[index], value: cfv(x, "num") })) }; break;
        case "dataBar": if (vo.length === 2 && col[0]) rule = { type: "dataBar", isShowValue: !/showValue="0"/.test(z.xml), config: { min: cfv(vo[0], "min"), max: cfv(vo[1], "max"), isGradient: true, positiveColor: col[0], nativeColor: "#ff0000" } }; break;
        case "iconSet": { const i = top(/<iconSet\b[^>]*>/.exec(z.xml)?.[0] ?? ""), n = vo.length, t = i.iconSet ?? "3TrafficLights1", rev = i.reverse === "1"; if (n > 2 && n <= 5) rule = { type: "iconSet", isShowValue: i.showValue !== "0", config: vo.map((x, p) => ({ operator: /gte="0"/.test(x) ? "greaterThan" : "greaterThanOrEqual", value: cfv(x, "percent"), iconType: t, iconId: String(rev ? p : n - 1 - p) })).reverse() }; break; }
      }
      const c = clip(g); if (!rule || !c.length || g.some((x) => x.r1 >= rows)) { left.push(`<conditionalFormatting sqref="${top(k.xml).sqref}">${z.xml}</conditionalFormatting>`); odd++; continue; }
      const cfId = `${id}c${raw.size}`, r = { cfId, ranges: c.map(G), stopIfTrue: a.stopIfTrue === "1", rule, p: +(a.priority ?? 999) }; cf.push(r); raw.set(cfId, { kind: "cf", same: core(r), xml: z.xml, refs: g, clip: c });
    }
  }
  cf.sort((a, b) => a.p - b.p).forEach((r) => delete r.p);
  // 다른 시트의 목록을 쓰는 유효성 검사는 확장 영역(x14)에 들어 있다. 읽은 뒤에는 보통 자리로 옮겨 쓴다
  const dvs: { xml: string; sq: string }[] = (kid(doc, "dataValidations")?.xml ? split(kid(doc, "dataValidations")!.xml).kids.map((k) => ({ xml: k.xml, sq: top(k.xml).sqref })) : []);
  const ext = kid(doc, "extLst"); for (const m of (ext?.xml ?? "").matchAll(/<x14:dataValidation\b[\s\S]*?<\/x14:dataValidation>/g)) { const sq = /<xm:sqref>([^<]*)/.exec(m[0])?.[1] ?? ""; dvs.push({ sq, xml: `<dataValidation${attrText({ ...top(m[0]), sqref: sq, "xr:uid": undefined })}>${["formula1", "formula2"].map((n) => { const v = tag(m[0], n)[0]; return v === undefined ? "" : `<${n}>${esc(v)}</${n}>`; }).join("")}</dataValidation>` }); }
  for (const d of dvs) {
    const a = top(d.xml), g = refs(d.sq ?? ""), c = clip(g), f1 = tag(d.xml, "formula1")[0], f2 = tag(d.xml, "formula2")[0], type = a.type ?? "none";
    if (!c.length || type === "none" || g.some((x) => x.r1 >= rows)) { left.push(d.xml); continue; }
    const F = (f?: string) => f === undefined ? undefined : type === "list" && /^"[\s\S]*"$/.test(f) ? f.slice(1, -1).replace(/""/g, '"') : num(f) !== undefined && type !== "list" && type !== "custom" ? f : "=" + f;
    const uid = `${id}v${raw.size}`, r = { uid, type, ranges: c.map(G), allowBlank: a.allowBlank === "1", formula1: F(f1), formula2: F(f2), operator: type === "list" || type === "custom" ? undefined : a.operator ?? "between", showDropDown: a.showDropDown !== "1", showErrorMessage: a.showErrorMessage === "1", error: a.error, errorStyle: a.errorStyle === "warning" ? 2 : a.errorStyle === "information" ? 0 : 1, ...(type === "list" ? { renderMode: 1 } : {}) };
    dv.push(r); raw.set(uid, { kind: "dv", same: core(r), xml: d.xml, refs: g, clip: c });
  }
  return { cf, dv, rules: { raw, left }, odd };
}

/** 시트에 규칙을 다시 쓴다 */
export function writeRules(doc: Doc, st: Styles, cf: any[], dv: any[], old: Rules | undefined, ops: Op[], fx: (f: string) => string, rows: number, order: string[]) {
  const raw = old?.raw ?? new Map<string, Raw>(), txt = JSON.stringify;
  const where = (r: any): { sq: string; base?: R; keep?: Raw } => {
    const now: R[] = (r.ranges ?? []).map(U), k = raw.get(r.cfId ?? r.uid); if (!now.length) return { sq: "" };
    if (k && !ops.length && txt(now) === txt(k.clip)) return { sq: k.refs.map(refText).join(" "), base: k.refs[0], keep: k };
    const full = k?.refs.some((x) => x.r2 === 1048575); return { sq: now.map((x) => refText(full && x.r2 >= rows - 1 ? { ...x, r2: 1048575 } : x)).join(" "), base: now[0], keep: k };
  };
  // 파일에 있던 글: 수식만 행·열 변경과 범위의 새 첫 칸에 맞춘다
  const again = (w: ReturnType<typeof where>) => { const f0 = shiftR(w.keep!.refs[0], ops) ?? w.keep!.refs[0], dr = w.base!.r1 - f0.r1, dc = w.base!.c1 - f0.c1; return w.keep!.xml.replace(/(<(?:formula|formula1|formula2)>)([^<]*)(<\/)/g, (_m, a, f, b) => { let v = fx(un(f)); if (dr || dc) v = offset(v, dr, dc); return a + esc(v) + b; }); };
  const val = (v: any) => { const s = String(v ?? "").replace(/^=/, ""); return s; };
  const cfvo = (v: any, extra = "") => `<cfvo type="${v.type}"${v.type === "min" || v.type === "max" ? "" : ` val="${esc(val(v.value))}"`}${extra}/>`;
  let out = "", p = 1; const col = (c: string) => `<color rgb="FF${st.rgb(c)}"/>`;
  for (const r of cf) {
    const w = where(r); if (!w.sq) continue; let x = "";
    if (w.keep && w.keep.same === core(r)) x = again(w).replace(/\spriority="\d+"/, "").replace(/^<cfRule/, `<cfRule priority="${p}"`);
    else {
      const u = r.rule, h = u.type === "highlightCell" ? ` dxfId="${st.addDxf(u.style)}"` : "", at = refText({ ...w.base!, r2: w.base!.r1, c2: w.base!.c1 }), q = `"${String(u.value ?? "").replace(/"/g, '""')}"`, L = String(u.value ?? "").length;
      const mk = (t: string, f: string[] = [], a = "", inner = "") => `<cfRule priority="${p}" type="${t}"${h}${r.stopIfTrue ? ' stopIfTrue="1"' : ""}${a}>${f.map((z) => `<formula>${esc(z)}</formula>`).join("")}${inner}</cfRule>`;
      if (u.type === "colorScale") { const c = [...u.config].sort((a: any, b: any) => a.index - b.index); x = mk("colorScale", [], "", `<colorScale>${c.map((z: any) => cfvo(z.value)).join("")}${c.map((z: any) => col(z.color)).join("")}</colorScale>`); }
      else if (u.type === "dataBar") x = mk("dataBar", [], "", `<dataBar${u.isShowValue ? "" : ' showValue="0"'}>${cfvo(u.config.min)}${cfvo(u.config.max)}${col(u.config.positiveColor)}</dataBar>`);
      else if (u.type === "iconSet") {
        const c = [...u.config].reverse(), n = c.length, t = c[0].iconType, one = c.every((z: any) => z.iconType === t), rev = one && c.every((z: any, i: number) => +z.iconId === i), name = /^[345]/.test(t) && +t[0] === n ? t : n === 5 ? "5Arrows" : n === 4 ? "4Arrows" : "3TrafficLights1";
        x = mk("iconSet", [], "", `<iconSet iconSet="${name}"${u.isShowValue ? "" : ' showValue="0"'}${rev ? ' reverse="1"' : ""}>${c.map((z: any, i: number) => i ? cfvo(z.value, z.operator === "greaterThan" ? ' gte="0"' : "") : '<cfvo type="percent" val="0"/>').join("")}</iconSet>`);
      } else switch (u.subType) {
        case "number": x = mk("cellIs", [].concat(u.value ?? 0).map(String), ` operator="${u.operator}"`); break;
        case "formula": x = mk("expression", [val(u.value)]); break;
        case "duplicateValues": case "uniqueValues": x = mk(u.subType); break;
        case "rank": x = mk("top10", [], `${u.isPercent ? ' percent="1"' : ""}${u.isBottom ? ' bottom="1"' : ""} rank="${u.value ?? 10}"`); break;
        case "average": x = /^(equal|notEqual)$/.test(u.operator) ? mk("expression", [`${at}${u.operator === "equal" ? "=" : "<>"}AVERAGE(${w.sq.split(" ").map((z) => z.replace(/([A-Z]+)(\d+)/g, "$$$1$$$2")).join(",")})`]) : mk("aboveAverage", [], `${/^less/.test(u.operator) ? ' aboveAverage="0"' : ""}${/OrEqual$/.test(u.operator) ? ' equalAverage="1"' : ""}`); break;
        case "timePeriod": x = mk("timePeriod", [({ today: `FLOOR(${at},1)=TODAY()`, yesterday: `FLOOR(${at},1)=TODAY()-1`, tomorrow: `FLOOR(${at},1)=TODAY()+1`, last7Days: `AND(TODAY()-FLOOR(${at},1)<=6,FLOOR(${at},1)<=TODAY())`, thisMonth: `AND(MONTH(${at})=MONTH(TODAY()),YEAR(${at})=YEAR(TODAY()))`, lastMonth: `AND(MONTH(${at})=MONTH(EDATE(TODAY(),-1)),YEAR(${at})=YEAR(EDATE(TODAY(),-1)))`, nextMonth: `AND(MONTH(${at})=MONTH(EDATE(TODAY(),1)),YEAR(${at})=YEAR(EDATE(TODAY(),1)))`, thisWeek: `AND(TODAY()-ROUNDDOWN(${at},0)<=WEEKDAY(TODAY())-1,ROUNDDOWN(${at},0)-TODAY()<=7-WEEKDAY(TODAY()))`, lastWeek: `AND(TODAY()-ROUNDDOWN(${at},0)>=WEEKDAY(TODAY()),TODAY()-ROUNDDOWN(${at},0)<WEEKDAY(TODAY())+7)`, nextWeek: `AND(ROUNDDOWN(${at},0)-TODAY()>7-WEEKDAY(TODAY()),ROUNDDOWN(${at},0)-TODAY()<=14-WEEKDAY(TODAY()))` } as any)[u.operator]], ` timePeriod="${u.operator}"`); break;
        case "text": { const tx = ` text="${esc(u.value ?? "")}"`; x = ({ containsText: () => mk("containsText", [`NOT(ISERROR(SEARCH(${q},${at})))`], ` operator="containsText"${tx}`), notContainsText: () => mk("notContainsText", [`ISERROR(SEARCH(${q},${at}))`], ` operator="notContains"${tx}`), beginsWith: () => mk("beginsWith", [`LEFT(${at},${L})=${q}`], ` operator="beginsWith"${tx}`), endsWith: () => mk("endsWith", [`RIGHT(${at},${L})=${q}`], ` operator="endsWith"${tx}`), equal: () => mk("cellIs", [q], ' operator="equal"'), notEqual: () => mk("cellIs", [q], ' operator="notEqual"'), containsBlanks: () => mk("containsBlanks", [`LEN(TRIM(${at}))=0`]), notContainsBlanks: () => mk("notContainsBlanks", [`LEN(TRIM(${at}))>0`]), containsErrors: () => mk("containsErrors", [`ISERROR(${at})`]), notContainsErrors: () => mk("notContainsErrors", [`NOT(ISERROR(${at}))`]) } as Record<string, () => string>)[u.operator]?.() ?? ""; }
      }
    }
    if (x) { out += `<conditionalFormatting sqref="${w.sq}">${x}</conditionalFormatting>`; p++; }
  }
  const leftCf = (old?.left ?? []).filter((x) => x.startsWith("<cond")).map((x) => x.replace(/\spriority="\d+"/, ` priority="${p++}"`)), sh = (x: string) => { if (ops.length) { const s = refs(top(x).sqref).map((r) => shiftR(r, ops)).filter(Boolean).map((r) => refText(r!)).join(" "); if (!s) return ""; x = x.replace(/sqref="[^"]*"/, `sqref="${s}"`); } return x.replace(/(<(?:formula|formula1|formula2)>)([^<]*)(<\/)/g, (_m, a, f, b) => a + esc(fx(un(f))) + b); };
  out += leftCf.map(sh).join("");
  const dvo: string[] = [];
  for (const r of dv) {
    const w = where(r); if (!w.sq) continue;
    if (w.keep && w.keep.same === core(r)) { dvo.push(again(w).replace(/\ssqref="[^"]*"/, ` sqref="${w.sq}"`)); continue; }
    const was = w.keep ? top(w.keep.xml) : {}, box = r.type === "checkbox", list = /^list/.test(r.type) || box, type = list ? "list" : r.type === "any" || r.type === "none" ? "" : r.type;
    const F = (v: any) => { if (v === undefined || v === null || v === "") return ""; const s = String(v); if (s[0] === "=") return s.slice(1); if (list) return `"${s.replace(/"/g, '""')}"`; if (r.type === "date" && !Number.isFinite(+s)) { const t = Date.parse(s.replace(/[./]/g, "-") + (s.length < 11 ? "T00:00:00Z" : "Z")); return Number.isFinite(t) ? String(t / 864e5 + 25569) : s; } return s; };
    const a = box ? F(`${r.formula1 || "TRUE"},${r.formula2 || "FALSE"}`) : F(r.formula1), b = box || list ? "" : F(r.formula2); if (type && !a) continue;
    dvo.push(`<dataValidation${attrText({ type, errorStyle: r.errorStyle === 2 ? "warning" : r.errorStyle === 0 ? "information" : "", operator: !list && type !== "custom" && r.operator !== "between" ? r.operator : "", allowBlank: r.allowBlank === false ? "" : 1, showDropDown: list && r.showDropDown === false ? 1 : "", showInputMessage: was.showInputMessage, showErrorMessage: r.showErrorMessage === false ? "" : 1, errorTitle: was.errorTitle, error: r.error, promptTitle: was.promptTitle, prompt: was.prompt, sqref: w.sq })}>${a ? `<formula1>${esc(a)}</formula1>` : ""}${b && /etween/.test(r.operator ?? "between") ? `<formula2>${esc(b)}</formula2>` : ""}</dataValidation>`);
  }
  dvo.push(...(old?.left ?? []).filter((x) => x.startsWith("<dataV")).map(sh).filter(Boolean));
  // 화면에서 지운 규칙의 확장 부분(데이터 막대 세부 설정)과, 보통 자리로 옮긴 유효성 검사를 확장 영역에서 뺀다
  const live = new Set(cf.map((r) => r.cfId)), gone = [...raw].filter(([k, v]) => v.kind === "cf" && (!live.has(k) || v.same !== core(cf.find((r) => r.cfId === k)))).map(([, v]) => /<x14:id>([^<]*)/.exec(v.xml)?.[1]).filter(Boolean);
  const e = doc.kids.findIndex((k) => k.name === "extLst");
  if (e >= 0) {
    let x = doc.kids[e].xml.replace(/<ext\b[^>]*>\s*<x14:dataValidations\b[\s\S]*?<\/x14:dataValidations>\s*<\/ext>/g, "");
    for (const g of gone) x = x.replace(/<x14:conditionalFormatting\b[\s\S]*?<\/x14:conditionalFormatting>/g, (m) => m.includes(`id="${g}"`) ? "" : m);
    x = x.replace(/<ext\b[^>]*>\s*<x14:conditionalFormattings>\s*<\/x14:conditionalFormattings>\s*<\/ext>/g, ""); if (/<ext\b/.test(x)) doc.kids[e] = { name: "extLst", xml: x }; else doc.kids.splice(e, 1);
  }
  doc.kids = doc.kids.filter((k) => k.name !== "conditionalFormatting" && k.name !== "dataValidations");
  const ins = (n: string, xml: string) => { if (!xml) return; const at = order.indexOf(n); let i = 0; doc.kids.forEach((k: Node, j) => { const o = order.indexOf(k.name); if (o >= 0 && o < at) i = j + 1; }); doc.kids.splice(i, 0, { name: n, xml }); };
  ins("conditionalFormatting", out); ins("dataValidations", dvo.length ? `<dataValidations count="${dvo.length}">${dvo.join("")}</dataValidations>` : "");
}
export { NUMOP };
