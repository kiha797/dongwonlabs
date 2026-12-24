// 문서 묶음(zip) 읽기 · 쓰기. 브라우저에 들어 있는 압축 기능만 쓴다 (추가 부품 없음).

const td = new TextDecoder();
const te = new TextEncoder();
const MAX_ENTRY = 256 * 1024 * 1024;
const MAX_TOTAL = 512 * 1024 * 1024;
const MAX_FILES = 20000;

async function pump(data: Uint8Array, stream: GenericTransformStream, limit: number): Promise<Uint8Array> {
  const writer = stream.writable.getWriter();
  const written = writer.write(data).then(() => writer.close());
  written.catch(() => undefined);
  const reader = stream.readable.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel().catch(() => undefined);
      throw new Error('문서 안의 자료가 너무 커서 열 수 없습니다.');
    }
    parts.push(value);
  }
  await written;
  if (parts.length === 1) return parts[0];
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

export function isZip(data: Uint8Array): boolean {
  return data.length > 22 && data[0] === 0x50 && data[1] === 0x4b && data[2] === 3 && data[3] === 4;
}

/** 옛 바이너리 문서(.doc)나 암호가 걸린 문서가 쓰는 겉모양 */
export function isCompoundFile(data: Uint8Array): boolean {
  const m = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
  return data.length > 8 && m.every((v, i) => data[i] === v);
}

export type Files = Map<string, Uint8Array>;

export async function unzip(data: Uint8Array): Promise<Files> {
  const v = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let end = -1;
  for (let i = data.length - 22; i >= Math.max(0, data.length - 65557); i--) {
    if (v.getUint32(i, true) === 0x06054b50) { end = i; break; }
  }
  if (end < 0) throw new Error('파일이 손상되었습니다 (묶음 끝을 찾지 못했습니다).');
  const count = v.getUint16(end + 10, true);
  if (count > MAX_FILES) throw new Error('문서 안의 파일 수가 너무 많습니다.');
  let at = v.getUint32(end + 16, true);
  const out: Files = new Map();
  let total = 0;
  for (let i = 0; i < count; i++) {
    if (at + 46 > data.length || v.getUint32(at, true) !== 0x02014b50) throw new Error('파일이 손상되었습니다 (목록 오류).');
    const flags = v.getUint16(at + 8, true);
    const method = v.getUint16(at + 10, true);
    const packed = v.getUint32(at + 20, true);
    const nameLen = v.getUint16(at + 28, true);
    const skip = v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
    const local = v.getUint32(at + 42, true);
    const name = td.decode(data.subarray(at + 46, at + 46 + nameLen)).replace(/\\/g, '/').replace(/^\/+/, '');
    at += 46 + nameLen + skip;
    if (name.endsWith('/')) continue;
    if (flags & 1) throw new Error('암호가 걸린 문서는 열 수 없습니다.');
    if (local + 30 > data.length) throw new Error('파일이 손상되었습니다 (자료 위치 오류).');
    const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    const raw = data.subarray(start, start + packed);
    let body: Uint8Array;
    if (method === 0) body = raw;
    else if (method === 8) body = await pump(raw, new DecompressionStream('deflate-raw'), MAX_ENTRY);
    else throw new Error('지원하지 않는 압축 방식입니다.');
    total += body.length;
    if (total > MAX_TOTAL) throw new Error('문서 안의 자료가 너무 커서 열 수 없습니다.');
    out.set(name, body);
  }
  return out;
}

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(b: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** 순서를 지켜 묶는다. store 에 든 이름은 압축하지 않는다 (hwpx 의 mimetype 규칙). */
export async function zip(files: Array<[string, Uint8Array | string]>, store: string[] = []): Promise<Uint8Array> {
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let at = 0;
  for (const [name, content] of files) {
    const body = typeof content === 'string' ? te.encode(content) : content;
    const nm = te.encode(name);
    let packed = body;
    let method = 0;
    if (body.length && !store.includes(name) && !/\.(png|jpe?g|gif)$/i.test(name)) {
      const p = await pump(body, new CompressionStream('deflate-raw'), Infinity);
      if (p.length < body.length) { packed = p; method = 8; }
    }
    const crc = crc32(body);
    const head = new Uint8Array(30 + nm.length);
    const h = new DataView(head.buffer);
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(8, method, true);
    h.setUint16(12, 0x21, true); h.setUint32(14, crc, true); h.setUint32(18, packed.length, true);
    h.setUint32(22, body.length, true); h.setUint16(26, nm.length, true); head.set(nm, 30);
    const dir = new Uint8Array(46 + nm.length);
    const d = new DataView(dir.buffer);
    d.setUint32(0, 0x02014b50, true); d.setUint16(4, 20, true); d.setUint16(6, 20, true); d.setUint16(8, 0x800, true);
    d.setUint16(10, method, true); d.setUint16(14, 0x21, true); d.setUint32(16, crc, true); d.setUint32(20, packed.length, true);
    d.setUint32(24, body.length, true); d.setUint16(28, nm.length, true); d.setUint32(42, at, true); dir.set(nm, 46);
    chunks.push(head, packed);
    central.push(dir);
    at += head.length + packed.length;
  }
  const size = central.reduce((a, b) => a + b.length, 0);
  const tail = new Uint8Array(22);
  const t = new DataView(tail.buffer);
  t.setUint32(0, 0x06054b50, true); t.setUint16(8, central.length, true); t.setUint16(10, central.length, true);
  t.setUint32(12, size, true); t.setUint32(16, at, true);
  const out = new Uint8Array(at + size + 22);
  let p = 0;
  for (const c of [...chunks, ...central, tail]) { out.set(c, p); p += c.length; }
  return out;
}
