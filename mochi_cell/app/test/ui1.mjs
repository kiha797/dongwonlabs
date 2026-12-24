import { start } from "./cdp.mjs"; const S = process.argv[2], t = await start(S);
await t.shot("u1.png");
console.log("함수 수", await t.js("return __cell.functions.size"), "수정됨?", await t.js("return __cell.dirty()"));
await t.openFile(S + "/src.xlsx"); await t.shot("u2.png");
console.log("열자마자 수정됨?", await t.js("return __cell.dirty()"));
console.log(await t.js("const s=__cell.api.getActiveWorkbook().getActiveSheet();return JSON.stringify(s.getRange('D21:D29').getDisplayValues())"));
await t.js("document.getElementById('file').click()"); await t.shot("u3.png");
await t.stop(); process.exit(0);
