import { readFileSync, writeFileSync } from "node:fs";
import { open, read } from "../src/read.ts";
import { write } from "../src/write.ts";
const [a, b] = process.argv.slice(2), t = performance.now(), x = read(open(new Uint8Array(readFileSync(a))), "x"), r = write(JSON.parse(JSON.stringify(x.data)), x.src, { ops: new Map() });
writeFileSync(b, r.bytes); console.log(x.notes, r.notes, Math.round(performance.now() - t) + "ms");
