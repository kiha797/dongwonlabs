// 아주 작은 XML 읽기 도구. 이름공간 주소를 보고 접두어를 늘 같은 이름(w:, r:, hp: …)으로 맞춘다.

export interface El { n: string; a: Record<string, string>; c: Array<El | string> }

const OX = 'http://schemas.openxmlformats.org/';
const ST = 'http://purl.oclc.org/ooxml/';
const MS = 'http://schemas.microsoft.com/office/';
const HC = 'http://www.hancom.co.kr/hwpml/2011/';
const NS: Record<string, string> = {
  [OX + 'wordprocessingml/2006/main']: 'w', [ST + 'wordprocessingml/main']: 'w',
  [OX + 'officeDocument/2006/relationships']: 'r', [ST + 'officeDocument/relationships']: 'r',
  [OX + 'package/2006/relationships']: 'rel',
  [OX + 'drawingml/2006/wordprocessingDrawing']: 'wp', [ST + 'drawingml/wordprocessingDrawing']: 'wp',
  [OX + 'drawingml/2006/main']: 'a', [ST + 'drawingml/main']: 'a',
  [OX + 'drawingml/2006/picture']: 'pic', [ST + 'drawingml/picture']: 'pic',
  [OX + 'officeDocument/2006/math']: 'm', [ST + 'officeDocument/math']: 'm',
  [OX + 'markup-compatibility/2006']: 'mc',
  [MS + 'word/2010/wordprocessingShape']: 'wps', [MS + 'word/2010/wordprocessingGroup']: 'wpg',
  [MS + 'word/2010/wordprocessingDrawing']: 'wp14', [MS + 'word/2010/wordml']: 'w14',
  'urn:schemas-microsoft-com:vml': 'v', 'urn:schemas-microsoft-com:office:office': 'o',
  'urn:schemas-microsoft-com:office:word': 'w10',
  [HC + 'paragraph']: 'hp', [HC + 'section']: 'hs', [HC + 'core']: 'hc', [HC + 'head']: 'hh', [HC + 'master-page']: 'hm',
  'http://www.idpf.org/2007/opf/': 'opf',
};

const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function decode(s: string): string {
  if (!s.includes('&')) return s;
  return s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (all, k: string) => {
    if (k[0] !== '#') return ENT[k] ?? '';
    const code = k[1] === 'x' || k[1] === 'X' ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all;
  });
}

export function parseXml(bytes: Uint8Array): El {
  const enc = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : 'utf-8';
  const src = new TextDecoder(enc).decode(bytes);
  const root: El = { n: '#', a: {}, c: [] };
  const stack: El[] = [root];
  const scopes: Array<Record<string, string>> = [{}];
  const raws: string[] = ['#'];
  const re = /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<\?[\s\S]*?\?>|<!DOCTYPE[^>[]*(?:\[[\s\S]*?\])?[^>]*>|<(\/?)([^\s\/>]+)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g;
  let last = 0;
  const name = (raw: string, scope: Record<string, string>, attr: boolean): string => {
    const i = raw.indexOf(':');
    if (i < 0) return attr || !scope[''] ? raw : `${scope['']}:${raw}`;
    return `${scope[raw.slice(0, i)] ?? raw.slice(0, i)}:${raw.slice(i + 1)}`;
  };
  for (let m = re.exec(src); m; m = re.exec(src)) {
    const top = stack[stack.length - 1];
    if (m.index > last) top.c.push(decode(src.slice(last, m.index)));
    last = re.lastIndex;
    if (m[1] !== undefined) { top.c.push(m[1]); continue; }
    if (m[3] === undefined) continue;
    if (m[2]) {
      if (raws[raws.length - 1] !== m[3]) throw new Error('문서 내용이 손상되었습니다.');
      stack.pop(); raws.pop(); scopes.pop();
      continue;
    }
    let scope = scopes[scopes.length - 1];
    const pairs: Array<[string, string]> = [];
    const ar = /([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    for (let q = ar.exec(m[4]); q; q = ar.exec(m[4])) {
      const val = decode(q[2] ?? q[3]);
      if (q[1] === 'xmlns' || q[1].startsWith('xmlns:')) {
        const p = q[1].slice(6);
        scope = { ...scope, [p]: NS[val] ?? (p || '?') };
      } else pairs.push([q[1], val]);
    }
    const el: El = { n: name(m[3], scope, false), a: {}, c: [] };
    for (const [k, val] of pairs) el.a[name(k, scope, true)] = val;
    top.c.push(el);
    if (!m[5]) {
      if (stack.length > 400) throw new Error('문서 구조가 너무 깊어 열 수 없습니다.');
      stack.push(el); raws.push(m[3]); scopes.push(scope);
    }
  }
  const first = root.c.find((x): x is El => typeof x !== 'string');
  if (!first || stack.length > 1) throw new Error('문서 내용이 손상되었습니다.');
  return first;
}

export const els = (e: El | undefined, n?: string): El[] =>
  e ? (e.c.filter((x) => typeof x !== 'string' && (!n || x.n === n)) as El[]) : [];
export const el = (e: El | undefined, n: string): El | undefined => {
  if (e) for (const x of e.c) if (typeof x !== 'string' && x.n === n) return x;
  return undefined;
};
export const path = (e: El | undefined, ...names: string[]): El | undefined => names.reduce<El | undefined>(el, e);
export const find = (e: El | undefined, n: string): El | undefined => {
  if (!e) return undefined;
  for (const x of e.c) {
    if (typeof x === 'string') continue;
    if (x.n === n) return x;
    const y = find(x, n);
    if (y) return y;
  }
  return undefined;
};
export const text = (e: El | undefined): string => (e ? e.c.map((x) => (typeof x === 'string' ? x : text(x))).join('') : '');
export const num = (s: string | undefined, d = 0): number => {
  const v = parseFloat(s ?? '');
  return Number.isFinite(v) ? v : d;
};

/** 글자를 XML 안에 안전하게 넣는다 (XML 에 못 넣는 제어 문자는 뺀다) */
export const esc = (s: string): string =>
  // eslint-disable-next-line no-control-regex
  s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
    .replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function readRels(files: Map<string, Uint8Array>, part: string): Map<string, { type: string; target: string; external: boolean }> {
  const out = new Map<string, { type: string; target: string; external: boolean }>();
  const i = part.lastIndexOf('/');
  const dir = part.slice(0, i + 1);
  const data = files.get(`${dir}_rels/${part.slice(i + 1)}.rels`);
  if (!data) return out;
  for (const r of els(parseXml(data))) {
    const external = r.a.TargetMode === 'External';
    let target = r.a.Target ?? '';
    if (!external) {
      const segs = (target.startsWith('/') ? target.slice(1) : dir + target).split('/');
      const res: string[] = [];
      for (const s of segs) { if (s === '..') res.pop(); else if (s && s !== '.') res.push(s); }
      target = res.join('/');
    }
    out.set(r.a.Id, { type: (r.a.Type ?? '').split('/').pop() ?? '', target, external });
  }
  return out;
}
