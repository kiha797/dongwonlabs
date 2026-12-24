import { start } from "./cdp.mjs"; const S = process.argv[2], t = await start(S);
await t.openFile(S + "/cf/cf.xlsx"); await t.shot("c1.png"); await t.saveTo(S + "/cf/o_same.xlsx"); console.log("수정됨?", await t.js("return __cell.dirty()"), await t.js("return JSON.stringify(__cell.api.getActiveWorkbook().getActiveSheet().getConditionalFormattingRules().map(r=>[r.rule.type,r.rule.subType]))"));
// 행 넣기 + 규칙 하나 새로 + 하나 지우기 + 유효성 하나 새로
await t.js(`const w=__cell.api.getActiveWorkbook(),s=w.getActiveSheet();s.insertRowsBefore(4,2);await new Promise(r=>setTimeout(r,300));
const r=s.newConditionalFormattingRule().whenNumberBetween(1,3).setBackground('#00FF00').setRanges([s.getRange('F2:F14').getRange()]).build();s.addConditionalFormattingRule(r);
const old=s.getConditionalFormattingRules().find(r=>r.rule.type==='colorScale');s.deleteConditionalFormattingRule(old.cfId);
s.getRange('L2:L5').setDataValidation(__cell.api.newDataValidation().requireValueInList(['예','아니오']).build());await new Promise(r=>setTimeout(r,500))`);
await t.shot("c2.png"); await t.saveTo(S + "/cf/o_edit.xlsx");
await t.js("document.querySelectorAll('.tabs button')[1].click();[...document.querySelectorAll('.pane:not([hidden]) button')].find(b=>b.title==='조건부 서식').click();[...document.querySelectorAll('.pop button')][0].click()"); await t.sleep(900); await t.shot("c3.png");
await t.stop(); process.exit(0);
