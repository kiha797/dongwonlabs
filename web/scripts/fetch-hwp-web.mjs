// 배포.py 가 실행: node fetch-hwp-web.mjs <MochiHwp_Web.zip> → web/.hwp 에 푼다 (배포.py 가 필요한 것만 골라 쓴다)
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { inflateRawSync } from "node:zlib";

const WEB = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(WEB, ".hwp");

if (process.env.MOZZI_SKIP_HWP === "1") {
  console.log("모찌Docs 웹: 건너뜀 (MOZZI_SKIP_HWP=1)");
  process.exit(0);
}
// 배포.py 가 보관함(R2)에서 받아 둔 ZIP 의 경로를 넘겨준다
const zip = readFileSync(process.argv[2]);

// ZIP 풀기 (압축 안 함 · deflate 두 가지만 쓰임)
let eocd = zip.length - 22;
while (eocd >= 0 && zip.readUInt32LE(eocd) !== 0x06054b50) eocd--;
if (eocd < 0) { console.error("ZIP 파일이 올바르지 않아요."); process.exit(1); }
const count = zip.readUInt16LE(eocd + 10);
let p = zip.readUInt32LE(eocd + 16);
rmSync(OUT, { recursive: true, force: true });
let files = 0;
for (let n = 0; n < count; n++) {
  const method = zip.readUInt16LE(p + 10);
  const csize = zip.readUInt32LE(p + 20);
  const nlen = zip.readUInt16LE(p + 28), xlen = zip.readUInt16LE(p + 30), clen = zip.readUInt16LE(p + 32);
  const local = zip.readUInt32LE(p + 42);
  const name = zip.toString("utf8", p + 46, p + 46 + nlen);
  p += 46 + nlen + xlen + clen;
  if (name.endsWith("/")) continue;
  const target = normalize(join(OUT, name));
  if (!target.startsWith(OUT)) continue; // 폴더 밖으로 나가는 이름은 무시
  const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
  const raw = zip.subarray(start, start + csize);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, method === 8 ? inflateRawSync(raw) : raw);
  files++;
}
if (!existsSync(join(OUT, "index.html"))) { console.error("웹 버전에 index.html 이 없어요."); process.exit(1); }
console.log(`모찌Docs 웹 준비 완료: 파일 ${files}개 → web/.hwp`);
