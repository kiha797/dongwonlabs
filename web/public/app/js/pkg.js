// 문서 파일(압축 묶음) 안을 읽고 쓰는 작은 부품. 브라우저에 들어 있는 압축 기능만 쓴다.
const pipe = async (u8, S) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(S)).arrayBuffer());
const LIMIT = 600e6;                                  // 풀었을 때 이보다 크면 열지 않는다 (브라우저가 멈추는 것 막기)
export async function unpack(u8) {
  const v = new DataView(u8.buffer, u8.byteOffset, u8.length), out = new Map(); let e = u8.length - 22, total = 0;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error("not a zip");
  let p = v.getUint32(e + 16, true);
  for (let n = v.getUint16(e + 10, true); n-- > 0;) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error("bad zip");
    const m = v.getUint16(p + 10, true), cs = v.getUint32(p + 20, true), us = v.getUint32(p + 24, true), a = v.getUint16(p + 28, true), name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + a)).replace(/\\/g, "/").replace(/^\//, ""), at = v.getUint32(p + 42, true);
    p += 46 + a + v.getUint16(p + 30, true) + v.getUint16(p + 32, true); if (name.endsWith("/")) continue; if ((total += us) > LIMIT) throw new Error("too big");
    const s = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), raw = u8.subarray(s, s + cs); if (m !== 0 && m !== 8) throw new Error("zip method " + m);
    out.set(name, { raw, m, get: async () => (m ? pipe(raw, new DecompressionStream("deflate-raw")) : raw), text: async () => new TextDecoder().decode(m ? await pipe(raw, new DecompressionStream("deflate-raw")) : raw) });
  }
  return out;
}
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
const crc = (u) => { let c = -1; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
// files = Map(이름 → 글 또는 Uint8Array)
export async function pack(files, compress = true) {
  const parts = [], dir = []; let at = 0;
  for (const [name, x] of files) {
    const n = new TextEncoder().encode(name), d = typeof x === "string" ? new TextEncoder().encode(x) : x, z = compress && d.length > 60 && !/\.(png|jpe?g|gif|webp|mp4)$/i.test(name) ? await pipe(d, new CompressionStream("deflate-raw")) : d, m = z === d ? 0 : 8;
    const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(8, m, true); h.setUint16(12, 0x5a21, true); h.setUint32(14, crc(d), true); h.setUint32(18, z.length, true); h.setUint32(22, d.length, true); h.setUint16(26, n.length, true);
    const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); for (let i = 0; i < 26; i += 2) c.setUint16(6 + i, h.getUint16(4 + i, true), true); c.setUint32(42, at, true);
    parts.push(new Uint8Array(h.buffer), n, z); dir.push(new Uint8Array(c.buffer), n); at += 30 + n.length + z.length;
  }
  const size = dir.reduce((a, b) => a + b.length, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.size, true); e.setUint16(10, files.size, true); e.setUint32(12, size, true); e.setUint32(16, at, true);
  return new Uint8Array(await new Blob([...parts, ...dir, new Uint8Array(e.buffer)]).arrayBuffer());
}
export const resolve = (base, t) => { if (t[0] === "/") return t.slice(1); const a = base.split("/").slice(0, -1); for (const s of t.split("/")) s === ".." ? a.pop() : s !== "." && a.push(s); return a.join("/"); };
export const relsOf = (p) => p.replace(/([^/]+)$/, "_rels/$1.rels");
