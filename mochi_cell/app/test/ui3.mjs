// 새 문서에서 입력 · 단추 · 저장까지
import { start } from "./cdp.mjs"; const S = process.argv[2], t = await start(S);
const btn = (tab, title) => t.js(`document.querySelectorAll('.tabs button')[${tab}].click();const b=[...document.querySelectorAll('.pane:not([hidden]) button')].find(b=>b.title===${JSON.stringify(title)}||b.getAttribute('aria-label')===${JSON.stringify(title)});if(!b)throw new Error('단추 없음 '+${JSON.stringify(title)});b.click()`).then(() => t.sleep(350));
const item = (n) => t.js(`const b=[...document.querySelectorAll('.pop button')].find(b=>b.textContent.startsWith(${JSON.stringify(n)}));if(!b)throw new Error('메뉴 없음 '+${JSON.stringify(n)});b.click()`).then(() => t.sleep(400));
const sel = (a) => t.js(`const s=__cell.api.getActiveWorkbook().getActiveSheet();s.setActiveRange(s.getRange('${a}'))`).then(() => t.sleep(150));
const val = (a) => t.js(`return JSON.stringify(__cell.api.getActiveWorkbook().getActiveSheet().getRange('${a}').getDisplayValues())`);
const ok = (n, a, b) => console.log(a === b ? "통과" : "실패", n, a === b ? "" : `${a} ≠ ${b}`);
await sel("A1"); await t.sleep(300); const cellAt = (a) => t.js(`const r=__cell.api.getActiveWorkbook().getActiveSheet().getRange("${a}").getCellRect();const c=[...document.querySelectorAll("#app canvas")].map(c=>c.getBoundingClientRect()).sort((a,b)=>b.width*b.height-a.width*a.height)[0];return [r.x+r.width/2+(r.x<c.x?c.x:0),r.y+r.height/2+(r.y<c.y?c.y:0),r.x,r.y,c.x,c.y]`), hit = async (a) => { const z = await cellAt(a), [x, y] = z; console.log(a, z.join()); await t.click(x, y); await t.sleep(200); }; await hit("A1");
for (const x of ["100", "250", "1234.5"]) { await t.type(x); await t.key("Enter", "Enter", 13); await t.sleep(200); }
await t.shot("k1.png"); ok("숫자 입력", await val("A1:A3"), '[["100"],["250"],["1234.5"]]');
await btn(2 - 1, "자동 합계"); await t.sleep(400); await t.shot("k2.png"); await t.key("Enter", "Enter", 13); await t.sleep(600); ok("자동 합계", await val("A4"), '[["1584.5"]]');
await hit("B1"); await t.type("=IF(A4>1000,"); await t.type('"big","small")'); await t.key("Enter", "Enter", 13); await t.sleep(500); ok("IF 입력", await val("B1"), '[["big"]]');
await sel("A1:A4"); await btn(1, "쉼표 스타일"); await btn(1, "자릿수 늘림"); ok("쉼표+자릿수", await val("A3:A4"), '[["1,234.5"],["1,584.5"]]');
await btn(1, "굵게 (Ctrl+B)"); await btn(1, "채우기 색"); await btn(1, "테두리"); await btn(1, "가운데 맞춤");
await sel("D1:F2"); await btn(1, "병합하고 가운데 맞춤"); await t.js("__cell.api.getActiveWorkbook().getActiveSheet().getRange('D1').setValue('제목')"); await sel("C5"); await btn(2, "행"); await btn(2, "열"); await t.sleep(300);
ok("행·열 넣은 뒤 수식", await t.js("return __cell.api.getActiveWorkbook().getActiveSheet().getRange('B4').getFormula()"), "=SUM(B1:B3)");
await sel("B2"); await btn(5, "틀 고정"); await item("틀 고정"); await btn(5, "눈금선");
await btn(2, "시트"); await t.js("__cell.api.getActiveWorkbook().getActiveSheet().getRange('A1').setValues([['이름','수'],['나',2],['가',3],['나',2],['다',1]].slice(0,1))").catch(()=>{});
await t.js("__cell.api.getActiveWorkbook().getActiveSheet().getRange('A1:B5').setValues([['이름','수'],['나',2],['가',3],['나',2],['다',1]])"); await sel("A1:B5");
await btn(4, "중복된 항목 제거"); await t.js("[...document.querySelectorAll('#dlg .b button')].at(-1).click()"); await t.sleep(400); await t.js("[...document.querySelectorAll('#dlg .b button')].at(-1).click()"); await t.sleep(200); ok("중복 제거", await val("A1:B5"), '[["이름","수"],["나","2"],["가","3"],["다","1"],["",""]]');
await sel("A2:B4"); await btn(4, "오름차순"); await t.sleep(500); ok("정렬", await val("A2:B4"), '[["가","3"],["나","2"],["다","1"]]');
await sel("A1:B4"); await btn(4, "필터"); await t.sleep(300);
await t.js("const s=__cell.api.getActiveWorkbook().getActiveSheet();s.getRange('D1').setFormula('=SORT(B2:B4)');s.getRange('E1').setFormula('=XLOOKUP(\"나\",A2:A4,B2:B4)');s.getRange('F1').setFormula('=SUMIFS(B2:B4,A2:A4,\"<>나\")')"); await t.sleep(800); ok("동적 배열", await val("D1:F3"), '[["1","2","4"],["2","",""],["3","",""]]');
await t.shot("k3.png"); await btn(3, "논리 ▾").catch(() => btn(3, "논리")); await t.shot("k4.png"); await t.js("document.querySelector('.pop')?.remove()");
console.log("상태", await t.js("return JSON.stringify([__cell.dirty(),[...__cell.now().ops],document.getElementById('state').textContent])"));
await t.saveTo(S + "/ui/ui3.xlsx"); await btn(1, "글꼴 색").catch((e) => console.log(e.message)); await t.stop(); process.exit(0);
