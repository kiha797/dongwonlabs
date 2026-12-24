import "@univerjs/preset-sheets-core/lib/index.css";
import "@univerjs/preset-sheets-filter/lib/index.css";
import "@univerjs/preset-sheets-sort/lib/index.css";
import "@univerjs/preset-sheets-find-replace/lib/index.css";
import "@univerjs/preset-sheets-conditional-formatting/lib/index.css";
import "@univerjs/preset-sheets-data-validation/lib/index.css";
import "./app.css";
import * as P from "@univerjs/presets";
import * as C from "@univerjs/preset-sheets-core";
import { UniverSheetsFilterPreset } from "@univerjs/preset-sheets-filter";
import { UniverSheetsSortPreset } from "@univerjs/preset-sheets-sort";
import { UniverSheetsFindReplacePreset } from "@univerjs/preset-sheets-find-replace";
import { UniverSheetsConditionalFormattingPreset } from "@univerjs/preset-sheets-conditional-formatting";
import { UniverSheetsDataValidationPreset } from "@univerjs/preset-sheets-data-validation";
import koCf from "@univerjs/preset-sheets-conditional-formatting/locales/ko-KR";
import koDv from "@univerjs/preset-sheets-data-validation/locales/ko-KR";
import koCore from "@univerjs/preset-sheets-core/locales/ko-KR";
import koFilter from "@univerjs/preset-sheets-filter/locales/ko-KR";
import koSort from "@univerjs/preset-sheets-sort/locales/ko-KR";
import koFind from "@univerjs/preset-sheets-find-replace/locales/ko-KR";
import { blank, open, read, type Loaded } from "./read.ts";
import { write } from "./write.ts";
import { parseCsv, toCsv } from "./csv.ts";
import { sheetHtml } from "./print.ts";
import type { Op } from "./refs.ts";
import { ribbon } from "./ribbon.ts";

// 여는 방법 두 가지: 설치 프로그램(Tauri 창)과, 동원 WORKS 첨부파일 미리보기(?view=1, 고칠 수 없음)
const W = window as any, desk: { invoke(cmd: string, args?: any): Promise<any> } | undefined = W.__TAURI__?.core;
const VIEW = !desk && new URLSearchParams(location.search).has("view");
document.body.classList.toggle("view", VIEW); document.body.classList.toggle("desk", !!desk);
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const FONTS = ["맑은 고딕", "굴림", "돋움", "바탕", "궁서", "Arial", "Calibri", "Times New Roman", "Tahoma", "Verdana", "Consolas"];
const ko: any = P.mergeLocales(koCore, koFilter, koSort, koFind, koCf, koDv);
const { univer, univerAPI: api } = P.createUniver({
  theme: P.greenTheme, locale: P.LocaleType.KO_KR, locales: { [P.LocaleType.KO_KR]: ko },
  presets: [
    C.UniverSheetsCorePreset({ container: "app", toolbar: false, header: true, formulaBar: true, contextMenu: !VIEW, customFontFamily: { override: true, list: FONTS.map((f) => ({ value: f, label: f })) }, formula: { initialFormulaComputing: 1 as any } }),
    UniverSheetsFilterPreset(), UniverSheetsSortPreset(), UniverSheetsFindReplacePreset(), UniverSheetsConditionalFormattingPreset(), UniverSheetsDataValidationPreset(),
  ],
});
const model = () => (univer as any).__getInjector().get(C.FormulaDataModel);
const byKind: Record<string, string[]> = Object.fromEntries(Object.entries(C).filter(([k]) => k.startsWith("FUNCTION_NAMES_")).map(([k, v]) => [k.slice(15, 16) + k.slice(16).toLowerCase(), Object.values(v as any).map(String).sort()]));
const hints: any = (() => { const f = (o: any, d = 0): any => { if (!o || typeof o !== "object" || d > 5) return; if (o.VLOOKUP?.abstract) return o; for (const v of Object.values(o)) { const r = f(v, d + 1); if (r) return r; } }; return f(ko) ?? {}; })();
const functions = new Set<string>(Object.entries(C).filter(([k]) => k.startsWith("FUNCTION_NAMES_")).flatMap(([, v]) => Object.values(v as any).map(String)));
const ctx = document.createElement("canvas").getContext("2d")!;
const digit = (f: string, size: number) => { ctx.font = `${size * 4 / 3}px "${f}"`; return Math.max(...[..."0123456789"].map((d) => Math.round(ctx.measureText(d).width))); };

// ---- 문서 상태 ----
interface Now { loaded: Loaded; name: string; handle?: any; ops: Map<string, Op[]>; csv?: boolean }
let now!: Now, dirty = false, ready = false, bookId = "";
const show = () => {
  $("title").textContent = now.name; $("state").textContent = dirty ? "저장 안 됨" : now.handle ? "저장됨" : "";
  document.title = (dirty ? "● " : "") + now.name + " - 모찌셀";
  (window as any).__documentState = { isDirty: () => dirty };
};
const setDirty = (d: boolean) => { if (dirty !== d) { dirty = d; show(); desk?.invoke("cell_dirty", { dirty: d }); } };
api.addEvent(api.Event.CommandExecuted, (e: any) => {
  if (!ready || e.type !== 2 || e.params?.unitId !== bookId) return;
  const o = e.options ?? {}, id: string = e.id;
  if (!/^sheet\.mutation\./.test(id) && !/defined-name|filter|conditional|validation/.test(id)) return;
  if (o.applyFormulaCalculationResult || o.fromFormula || /formula|calculat|auto-height|row-auto|skeleton|numfmt-cache/.test(id)) return;
  const m = /^sheet\.mutation\.(insert-row|insert-col|remove-rows|remove-col)$/.exec(id);
  if (m) {
    const g = e.params.range, row = /row/.test(m[1]), at = row ? g.startRow : g.startColumn, n = (row ? g.endRow : g.endColumn) - at + 1, s = e.params.subUnitId;
    const list = now.ops.get(s) ?? [], last = list.at(-1), op: Op = { k: row ? "row" : "col", at, n: m[1].startsWith("insert") ? n : -n };
    if (last && last.k === op.k && last.at === at && last.n === -op.n) list.pop(); else list.push(op);     // 되돌리기
    now.ops.set(s, list);
  }
  setDirty(true);
});

function load(l: Loaded, name: string, handle?: any, csv = false) {
  ready = false;
  if (bookId) api.disposeUnit(bookId);
  now = { loaded: l, name, handle, ops: new Map(), csv }; bookId = l.data.id;
  const wb = api.createWorkbook(l.data), first = wb.getSheets().find((s: any) => !s.isSheetHidden()); if (first) wb.setActiveSheet(first);
  if (VIEW) wb.setEditable(false);
  dirty = false; show(); note(l.notes); desk?.invoke("cell_dirty", { dirty: false });
  setTimeout(() => { ready = true; }, 300);
}
const opts = { functions, digit };
const fresh = () => load(read(blank(), "새 통합 문서", opts), "새 통합 문서.xlsx");
function openBytes(b: Uint8Array, name: string, handle?: any) {
  if (/\.(csv|txt)$/i.test(name)) {
    const l = read(blank(), name, opts), s = l.data.sheets.s1, c = parseCsv(b); s.cellData = c.cells; s.rowCount = Math.max(1000, c.rows + 200); s.columnCount = Math.max(52, c.cols + 12);
    l.notes.push("CSV 파일입니다. 저장하면 서식과 수식을 담을 수 있는 엑셀 파일(.xlsx)로 저장됩니다."); load(l, name.replace(/\.\w+$/, "") + ".xlsx", undefined, true); return;
  }
  load(read(open(b), name, opts), name, handle);
}

// ---- 화면 도구 ----
const later = () => new Promise((r) => setTimeout(r, 30));
async function busy<T>(text: string, f: () => Promise<T> | T): Promise<T | undefined> {
  $("busy").querySelector("span")!.textContent = text; $("busy").hidden = false; await later();
  try { return await f(); } catch (e) { if ((e as Error).name !== "AbortError") { console.error(e); await ask("작업을 마치지 못했습니다", (e as Error).message || "알 수 없는 오류입니다.", [["확인", "ok"]]); } } finally { $("busy").hidden = true; }
}
function ask(title: string, body: string | Node, buttons: [string, string][]): Promise<string> {
  const d = $<HTMLDialogElement>("dlg"); d.textContent = "";
  const h = document.createElement("h2"); h.textContent = title; d.append(h);
  if (typeof body === "string") { const p = document.createElement("p"); p.textContent = body; d.append(p); } else d.append(body);
  const b = document.createElement("div"); b.className = "b"; d.append(b);
  return new Promise((res) => {
    d.returnValue = ""; d.onclose = () => res(d.returnValue);
    buttons.forEach(([t, v], i) => { const x = document.createElement("button"); x.textContent = t; if (i === buttons.length - 1) { x.className = "p"; x.autofocus = true; } x.onclick = () => d.close(v); b.append(x); });
    d.showModal();
  });
}
function note(list: string[]) {
  const n = $("note"); n.textContent = ""; n.hidden = !list.length; if (!list.length) return;
  const u = document.createElement("ul"); for (const t of list) { const l = document.createElement("li"); l.textContent = t; u.append(l); }
  const b = document.createElement("button"); b.textContent = "닫기"; b.onclick = () => { n.hidden = true; dispatchEvent(new Event("resize")); }; n.append(u, b);
}
async function leave(): Promise<boolean> {
  if (!dirty) return true;
  const a = await ask("저장하지 않은 내용이 있습니다", `「${now.name}」의 바뀐 내용을 저장할까요?`, [["취소", ""], ["저장 안 함", "no"], ["저장", "yes"]]);
  return a === "no" || (a === "yes" && await save());
}

// ---- 파일 ----
const XL = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", types = (n: string) => /\.xlsm$/i.test(n) ? [{ description: "엑셀 매크로 파일", accept: { "application/vnd.ms-excel.sheet.macroEnabled.12": [".xlsm"] } }] : [{ description: "엑셀 파일", accept: { [XL]: [".xlsx"] } }];
async function pick() {
  if (!await leave()) return;
  if (W.showOpenFilePicker) {
    const [h] = await W.showOpenFilePicker({ types: [{ description: "엑셀 · CSV 파일", accept: { [XL]: [".xlsx", ".xlsm", ".xls"], "text/csv": [".csv", ".txt"] } }] }).catch((e: Error) => { if (e.name === "AbortError") return []; throw e; });
    if (h) await openFile(await h.getFile(), h);
  } else $("pick").click();
}
const openFile = (f: File, h?: any) => busy("파일을 여는 중입니다…", async () => openBytes(new Uint8Array(await f.arrayBuffer()), f.name, h));
async function bytes() {
  const wb = api.getActiveWorkbook()!; await wb.endEditingAsync(true); await later();
  const m = model(), snap = JSON.parse(JSON.stringify(wb.save()));
  return write(snap, now.loaded.src, { ops: now.ops, spill: m.getArrayFormulaRange()?.[bookId], spillData: m.getArrayFormulaCellData()?.[bookId] });
}
const down = (b: BlobPart, name: string, type: string) => { const a = document.createElement("a"), u = URL.createObjectURL(new Blob([b], { type })); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); };
async function save(as = false): Promise<boolean> {
  let h = as ? undefined : now.handle, name = now.name;
  if (W.showSaveFilePicker) {
    if (!h) { try { h = await W.showSaveFilePicker({ suggestedName: name, types: types(name) }); } catch (e) { if ((e as Error).name === "AbortError") return false; throw e; } }
    else if (await h.requestPermission?.({ mode: "readwrite" }) === "denied") return save(true);
  }
  return !!await busy("저장하는 중입니다…", async () => {
    const r = await bytes();
    if (h) { const w = await h.createWritable(); await w.write(r.bytes); await w.close(); name = h.name; } else down(r.bytes as any, name, XL);
    // 지금 저장한 파일을 새 기준으로 삼는다. 화면(되돌리기 기록)은 그대로 둔다
    now.name = name; now.handle = h; setDirty(false); show(); if (r.notes.length) note(r.notes); return true;
  });
}
async function saveCsv() {
  const wb = api.getActiveWorkbook()!; await wb.endEditingAsync(true); const s = wb.getActiveSheet();
  const text = toCsv(s.getDataRange().getDisplayValues()), name = `${now.name.replace(/\.\w+$/, "")}_${s.getSheetName()}.csv`;
  if (!W.showSaveFilePicker) return down(text, name, "text/csv;charset=utf-8");
  const h = await W.showSaveFilePicker({ suggestedName: name, types: [{ description: "CSV 파일", accept: { "text/csv": [".csv"] } }] }).catch((e: Error) => { if (e.name === "AbortError") return; throw e; });
  if (h) { const w = await h.createWritable(); await w.write(text); await w.close(); }
}
async function print() {
  const wb = api.getActiveWorkbook()!; await wb.endEditingAsync(true); const ws = wb.getActiveSheet(), src = now.loaded.src, f = document.createElement("form");
  const setup = /<pageSetup\b[^>]*orientation="landscape"/.test(src.sheets.find((s) => s.id === ws.getSheetId())?.doc.kids.find((k) => k.name === "pageSetup")?.xml ?? "");
  f.innerHTML = `<fieldset><label><input type="radio" name="o" value="p" ${setup ? "" : "checked"}> 세로로 인쇄</label><label><input type="radio" name="o" value="l" ${setup ? "checked" : ""}> 가로로 인쇄</label></fieldset><label><input type="checkbox" name="fit" checked> 종이 너비에 맞춰 줄이기</label><label><input type="checkbox" name="grid"> 눈금선도 인쇄</label><label><input type="checkbox" name="sel"> 선택한 부분만 인쇄</label>`;
  if (await ask(`「${ws.getSheetName()}」 시트 인쇄`, f, [["취소", ""], ["인쇄", "ok"]]) !== "ok") return;
  const d = new FormData(f), sel = d.get("sel") ? ws.getSelection()?.getActiveRange()?.getA1Notation() : undefined;
  await busy("인쇄할 내용을 만드는 중입니다…", async () => {
    const r = sheetHtml(ws, { land: d.get("o") === "l", fit: !!d.get("fit"), grid: !!d.get("grid"), area: sel });
    if (r.empty) throw new Error("이 시트에는 인쇄할 내용이 없습니다.");
    document.getElementById("pf")?.remove();
    const i = document.createElement("iframe"); i.id = "pf"; i.style.cssText = "position:fixed;width:0;height:0;border:0;right:0;bottom:0"; i.srcdoc = r.html; const done = new Promise((k) => { i.onload = k; }); document.body.append(i); await done;
    i.contentWindow!.focus(); i.contentWindow!.print();
  });
}

// ---- 메뉴 · 단축키 ----
const run = (f: () => unknown) => Promise.resolve().then(f).catch((e) => { console.error(e); ask("작업을 마치지 못했습니다", (e as Error).message, [["확인", "ok"]]); });
const newDoc = async () => { if (await leave()) fresh(); };
const menu = (on: boolean) => { $("menu").hidden = !on; $("file").setAttribute("aria-expanded", String(on)); if (on) $("menu").querySelector("button")!.focus(); };
const rib = ribbon($("ribbon"), { api, functions: byKind, hint: (n) => hints[n]?.description ?? hints[n]?.abstract ?? "", digit: () => now.loaded.src.digit, fonts: FONTS, ask, file: () => menu($("menu").hidden === true), print: () => print(), fail: (e) => { console.error(e); ask("작업을 마치지 못했습니다", (e as Error).message, [["확인", "ok"]]); } });
const about = () => ask("모찌셀 정보", `모찌셀 ${__VERSION__} · 동원LABS\n파일은 이 PC 안에서만 열리고 서버로 올라가지 않습니다.\n사용한 오픈소스(Univer 등)의 라이선스는 설치 폴더의 licenses 폴더에 있습니다.`, [["확인", "ok"]]);
const M: ([string, string, () => unknown] | null)[] = [["새로 만들기", "Ctrl+Alt+N", newDoc], ["열기", "Ctrl+O", pick], null, ["저장", "Ctrl+S", () => save()], ["다른 이름으로 저장", "Ctrl+Shift+S", () => save(true)], ["현재 시트를 CSV로 저장", "", saveCsv], null, ["인쇄", "Ctrl+P", print], null, ["모찌셀 정보", "", about]];
for (const m of M) { if (!m) { $("menu").append(document.createElement("hr")); continue; } const b = document.createElement("button"); b.setAttribute("role", "menuitem"); b.append(m[0]); const k = document.createElement("span"); k.textContent = m[1]; b.append(k); b.onclick = () => { menu(false); run(m[2]); }; $("menu").append(b); }
$("qsave").onclick = () => run(() => save()); $("undo").onclick = () => api.undo(); $("redo").onclick = () => api.redo();
addEventListener("pointerdown", (e) => { if (!$("menu").contains(e.target as Node) && e.target !== $("file")) menu(false); }, true);
$("menu").onkeydown = (e) => { const b = [...$("menu").querySelectorAll("button")], i = b.indexOf(document.activeElement as any); if (e.key === "ArrowDown") b[(i + 1) % b.length].focus(); else if (e.key === "ArrowUp") b[(i - 1 + b.length) % b.length].focus(); else if (e.key === "Escape") { menu(false); $("file").focus(); } };
addEventListener("keydown", (e) => {
  if (!e.ctrlKey && !e.metaKey) return; const k = e.code;
  if (VIEW) { if (/^Key[SOPN]$/.test(k)) { e.preventDefault(); e.stopImmediatePropagation(); } return; }
  const f = k === "KeyS" ? () => save(e.shiftKey) : k === "KeyO" && !e.shiftKey ? pick : k === "KeyP" && !e.shiftKey ? print : k === "KeyN" && e.altKey ? newDoc : null;
  if (!f) return; e.preventDefault(); e.stopImmediatePropagation(); if (!$<HTMLDialogElement>("dlg").open && $("busy").hidden) run(f);
}, true);
$<HTMLInputElement>("pick").onchange = (e) => { const t = e.target as HTMLInputElement, f = t.files?.[0]; t.value = ""; if (f) openFile(f); };
addEventListener("beforeunload", (e) => { if (dirty) e.preventDefault(); });
let depth = 0; const hasFile = (e: DragEvent) => e.dataTransfer?.types.includes("Files");
addEventListener("dragenter", (e) => { if (hasFile(e) && !VIEW) { depth++; $("drop").hidden = false; } }, true);
addEventListener("dragleave", (e) => { if (hasFile(e) && --depth <= 0) { depth = 0; $("drop").hidden = true; } }, true);
addEventListener("dragover", (e) => { if (hasFile(e)) { e.preventDefault(); e.stopPropagation(); } }, true);
addEventListener("drop", (e) => { if (!hasFile(e)) return; e.preventDefault(); e.stopPropagation(); if (VIEW) return; depth = 0; $("drop").hidden = true; const f = e.dataTransfer!.files[0], h = (e.dataTransfer!.items[0] as any)?.getAsFileSystemHandle?.(); if (f) run(async () => { const hd = await h?.catch(() => undefined); if (await leave()) await openFile(f, hd); }); }, true);

fresh(); rib.sync();
if (desk) startDesk(desk); else if (VIEW) startView();

/** 설치 프로그램: 탐색기에서 연 파일을 받아 열고, 저장하면 그 파일에 다시 쓴다 */
async function startDesk(d: NonNullable<typeof desk>) {
  // 창을 닫을 때 저장하지 않은 내용이 있으면 프로그램이 이 함수를 부른다
  W.__closeAsk = async () => { if (!$<HTMLDialogElement>("dlg").open && $("busy").hidden && await leave()) d.invoke("cell_close"); };
  const name: string | null = await d.invoke("cell_opened");
  if (!name) return;
  const handle = { name, createWritable: async () => { let b: Uint8Array; return { write: async (x: Uint8Array) => { b = x; }, close: () => d.invoke("cell_write", b) }; } };
  const ok = await busy("파일을 여는 중입니다…", async () => { openBytes(new Uint8Array(await d.invoke("cell_read")), name, handle); return true; });
  if (W.__selftest) {     // 빌드할 때 실제 창에서 열기 → 고치기 → 저장을 확인한다
    try { if (!ok) throw new Error("열기 실패"); await new Promise((r) => setTimeout(r, 1500)); api.getActiveWorkbook()!.getActiveSheet().getRange("A1").setValue(12345); await later(); if (!dirty) throw new Error("바뀐 것을 알지 못함"); if (!await save() || dirty) throw new Error("저장 실패"); await d.invoke("cell_selftest", { error: null }); }
    catch (e) { await d.invoke("cell_selftest", { error: String((e as Error).message ?? e) }); }
  }
}
/** 미리보기: 바깥 화면(동원 WORKS)이 건네준 파일 내용만 보여 준다. 이 화면은 파일을 어디로도 보내지 않는다 */
function startView() {
  const tell = (m: object) => parent.postMessage(m, "*");
  addEventListener("message", (e) => {
    if (e.source !== parent || e.data?.type !== "mochi-view:open") return;
    try { openBytes(new Uint8Array(e.data.data), String(e.data.name)); note([]); tell({ type: "mochi-view:done" }); } catch (x) { console.error(x); tell({ type: "mochi-view:error", message: (x as Error).message }); }
  });
  addEventListener("keydown", (e) => { if (e.key === "Escape") tell({ type: "mochi-view:close" }); });
  tell({ type: "mochi-view:ready" });
}
if (import.meta.env.DEV) W.__cell = { api, openBytes, bytes, sheetHtml, now: () => now, dirty: () => dirty, functions };
