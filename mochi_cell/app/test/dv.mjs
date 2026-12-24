import { start } from "./cdp.mjs"; const S = process.argv[2], t = await start(S, 8797, 9395);
await t.openFile(S + "/demo.xlsx"); await t.sleep(500);
console.log(await t.js("const s=__cell.api.getActiveWorkbook().getActiveSheet();const e=await s.getRange('G3:G4').getDataValidationErrorAsync();return JSON.stringify([e,s.getRange('G3').getValidatorStatus?await s.getRange('G3:G4').getValidatorStatus():0,s.getRange('G3').getDataValidation().rule])"));
await t.stop(); process.exit(0);
