import { start } from "./cdp.mjs"; const S = process.argv[2], t = await start(S);
await t.openFile(S + "/src.xlsx"); await t.js("document.querySelector('#note button').click()"); await t.sleep(400); await t.shot("g1.png");
for (const i of [2, 3, 4, 5]) { await t.js(`document.querySelectorAll('.tabs button')[${i}].click()`); await t.sleep(150); const c = await t.s("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: 1500, height: 180, scale: 1 } }); (await import("node:fs")).writeFileSync(`${S}/g_${i}.png`, Buffer.from(c.data, "base64")); }
await t.stop(); process.exit(0);
