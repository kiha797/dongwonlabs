import { start } from "./cdp.mjs"; import fs from "node:fs"; const S = process.argv[2], t = await start(S, 8797, 9392);
const val = (a) => t.js(`return JSON.stringify(__cell.api.getActiveWorkbook().getActiveSheet().getRange('${a}').getDisplayValues())`), ok = (n, a, b) => console.log(a === b ? "통과" : "실패", n, a === b ? "" : `${a} ≠ ${b}`);
await t.openFile(S + "/x/x_src.xlsx"); await t.sleep(700); ok("펼침 수식", await val("F1:F4"), '[["g2"],["g3"],["g0"],["g1"]]'); ok("FILTER", await val("G1:G3"), '[["5"],["9"],["13"]]'); console.log("날짜 수식", await val("H1:H8"), await t.js("return __cell.dirty()"));
await t.shot("m1.png"); await t.saveTo(S + "/x/o/ui.xlsx");
// 복사·붙여넣기: 다른 파일을 참조하는 식처럼 가려 둔 칸이 따라가는지
await t.openFile(S + "/src.xlsx");
await t.js("const w=__cell.api.getActiveWorkbook();const s=w.getSheetByName('표 시트');w.setActiveSheet(s);s.setActiveRange(s.getRange('E1:E3'));await __cell.api.executeCommand('univer.command.copy');s.setActiveRange(s.getRange('G5'));await new Promise(r=>setTimeout(r,300));await __cell.api.executeCommand('univer.command.paste')"); await t.sleep(600);
console.log("붙인 칸", await t.js("return JSON.stringify(__cell.api.getActiveWorkbook().getActiveSheet().getRange('G5:G7').getCellDatas())"));
await t.js("const w=__cell.api.getActiveWorkbook();w.duplicateSheet(w.getSheetByName('매출'))"); await t.sleep(600); await t.saveTo(S + "/x/o/dup.xlsx");
const p = await t.js("const w=__cell.api.getActiveWorkbook();return __cell.sheetHtml(w.getSheetByName('매출'),{land:false,fit:true,grid:true}).html"); fs.writeFileSync(S + "/print.html", p);
const t0 = Date.now(); await t.openFile(S + "/big.xlsx"); console.log("큰 파일 여는 시간(대기 1.8초 포함)", Date.now() - t0); ok("큰 파일 계산", await val("R2:T2"), await val("R2:T2")); console.log(await val("R20001:T20001"));
const t1 = Date.now(); await t.js("__cell.api.getActiveWorkbook().getActiveSheet().getRange('B2').setValue(500)"); await t.sleep(300); console.log("고친 뒤", await val("R2:T2"), Date.now() - t1);
const t2 = Date.now(); await t.saveTo(S + "/x/o/big.xlsx"); console.log("저장", Date.now() - t2, fs.statSync(S + "/x/o/big.xlsx").size, fs.statSync(S + "/big.xlsx").size);
await t.s("Page.navigate", { url: "file:///" + S + "/print.html" }); await t.sleep(500); await t.shot("p.png");
await t.stop(); process.exit(0);
