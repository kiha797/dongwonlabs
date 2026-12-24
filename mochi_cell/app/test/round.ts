// 왕복 시험: 그대로 저장 · 새 문서 · 행 넣기+시트 이름 변경+시트 삭제+시트 추가
import { readFileSync, writeFileSync } from "node:fs";
import { blank, open, read } from "../src/read.ts";
import { write } from "../src/write.ts";
import { follow, shiftR, type Op } from "../src/refs.ts";
const [src, dir] = process.argv.slice(2), bytes = new Uint8Array(readFileSync(src));
const save = (n: string, r: any) => { writeFileSync(`${dir}/${n}.xlsx`, r.bytes); console.log(n, r.bytes.length, r.notes); };
const a = read(open(bytes), "src"); console.log(a.notes);
const s0 = a.data.sheets[a.data.sheetOrder[0]];
console.log(JSON.stringify(s0.cellData[1]), JSON.stringify(s0.freeze), JSON.stringify(s0.mergeData), a.data.resources.map((r: any) => r.data));
save("1_same", write(JSON.parse(JSON.stringify(a.data)), a.src, { ops: new Map() }));
const b = read(blank(), "새 문서"), d = b.data.sheets.s1;
d.cellData = { 0: { 0: { v: "가나다 & <라>", t: 1, s: { bl: 1, ff: "맑은 고딕", fs: 14, cl: { rgb: "#ff0000" }, bg: { rgb: "#ffff00" }, bd: { b: { s: 1, cl: { rgb: "#000000" } } } } }, 1: { v: 1234.5, t: 2, s: { n: { pattern: "#,##0.00" } } } }, 1: { 0: { f: "=B1*2", v: 2469, t: 2 }, 1: { f: '=IFS(B1>0,"A",TRUE,"B")', v: "A", t: 1 }, 2: { f: "=SORT({3;1;2})", v: 1, t: 2 }, 3: { v: "007", t: 4 }, 4: { v: 1, t: 3 }, 5: { f: "=LET(x,2,y,3,x*y)", v: 6, t: 2 } } };
save("2_new", write(b.data, b.src, { ops: new Map(), spill: { s1: { 1: { 2: { startRow: 1, endRow: 3, startColumn: 2, endColumn: 2 } } } }, spillData: { s1: { 2: { 2: { v: 2, t: 2 } }, 3: { 2: { v: 3, t: 2 } } } } }));
// 6행 앞에 2줄 넣기, 이름 「매출 2026」, 「지울시트」 삭제, 새 시트
const c = read(open(bytes), "src"), id = c.data.sheetOrder[0], ops: Op[] = [{ k: "row", at: 5, n: 2 }], map = new Map([["매출", ops]]), nm = new Map([["매출", "매출 2026"]]);
for (const k of c.data.sheetOrder) { const s = c.data.sheets[k], home = s.name; for (const r of Object.values<any>(s.cellData)) for (const x of Object.values<any>(r)) if (x.f) x.f = "=" + follow(x.f.slice(1), home, map, nm); }
const mv = (o: any) => Object.fromEntries(Object.entries(o).map(([k, v]) => [+k >= 5 ? +k + 2 : +k, v])), s = c.data.sheets[id];
s.cellData = mv(s.cellData); s.rowData = mv(s.rowData); s.name = "매출 2026";
const R = (n: number) => { const r = c.data.resources[n]; return [r, JSON.parse(r.data)]; };
{ const [r, v] = R(1); for (const f of Object.values<any>(v)) f.ref.endRow += 2; r.data = JSON.stringify(v); const [q, w] = R(0); for (const f of Object.values<any>(w)) f.formulaOrRefString = follow(f.formulaOrRefString, "", map, nm); q.data = JSON.stringify(w); }
const del = c.data.sheetOrder.pop(); delete c.data.sheets[del];
c.data.sheets.nn = { id: "nn", name: "새 시트", cellData: { 0: { 0: { v: "추가", t: 1 } } }, rowData: {}, columnData: {}, mergeData: [], defaultColumnWidth: 72, defaultRowHeight: 22 }; c.data.sheetOrder.push("nn");
save("3_edit", write(c.data, c.src, { ops: new Map([[id, ops]]) }));
