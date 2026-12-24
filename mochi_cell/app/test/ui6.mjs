import { start } from "./cdp.mjs"; const S = process.argv[2], t = await start(S, 8798, 9393);
const v = (a) => t.js(`return JSON.stringify(__cell.api.getActiveWorkbook().getActiveSheet().getRange('${a}').getDisplayValues())`);
const wait = async (a, bad) => { const t0 = Date.now(); let x; while ((x = await v(a)) === bad && Date.now() - t0 < 25000) await t.sleep(50); return [x, Date.now() - t0]; };
await t.openFile(S + "/big.xlsx"); console.log("첫 계산", await wait("T20001", '[[""]]'), await v("R2:T2"));
const b = await v("R2:T2"); await t.js("__cell.api.getActiveWorkbook().getActiveSheet().getRange('B2').setValue(500)"); console.log("한 칸 고친 뒤", await wait("R2:T2", b));
await t.saveTo(S + "/x/o/big.xlsx"); await t.openFile(S + "/x/o/big.xlsx"); console.log("다시 열기", await wait("T20001", '[[""]]'));
await t.stop(); process.exit(0);
