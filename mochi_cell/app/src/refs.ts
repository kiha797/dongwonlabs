// 셀 주소와 수식 안의 주소 다루기
export const colName = (c: number) => { let s = ""; for (c++; c > 0; c = Math.floor((c - 1) / 26)) s = String.fromCharCode(65 + (c - 1) % 26) + s; return s; };
export const colNum = (s: string) => { let n = 0; for (const x of s.toUpperCase()) n = n * 26 + x.charCodeAt(0) - 64; return n - 1; };
export const addr = (r: number, c: number) => colName(c) + (r + 1);
export interface R { r1: number; c1: number; r2: number; c2: number }
export function parseRef(s: string): R {
  const [a, b = a] = s.replace(/\$/g, "").split(":");
  const f = (x: string) => /^([A-Z]*)(\d*)$/i.exec(x)!, p = f(a), q = f(b);
  return { r1: p[2] ? +p[2] - 1 : 0, c1: p[1] ? colNum(p[1]) : 0, r2: q[2] ? +q[2] - 1 : 1048575, c2: q[1] ? colNum(q[1]) : 16383 };
}
export const refText = (x: R) => x.r1 === x.r2 && x.c1 === x.c2 ? addr(x.r1, x.c1) : `${addr(x.r1, x.c1)}:${addr(x.r2, x.c2)}`;

const PRE = String.raw`(?:'(?:[^']|'')+'|[\p{L}_\\][\p{L}\p{N}_.\\]*(?::[\p{L}_][\p{L}\p{N}_.]*)?)!`;
// 글자("...") · 구조적 참조[...] · 시트!주소 · 주소 · 이름/함수
const TOK = new RegExp(String.raw`"(?:[^"]|"")*"|(\[[^\[\]]*(?:\[[^\[\]]*\][^\[\]]*)*\])|(${PRE})?(?:(\$?)([A-Za-z]{1,3})(\$?)(\d{1,7})(?::(\$?)([A-Za-z]{1,3})(\$?)(\d{1,7}))?(?![\p{L}\p{N}_.(!])|(\$?)([A-Za-z]{1,3}):(\$?)([A-Za-z]{1,3})(?![\p{L}\p{N}_.(!])|(\$?)(\d{1,7}):(\$?)(\d{1,7})(?![\p{L}\p{N}_.(!]))|(${PRE})|[\p{L}_\\][\p{L}\p{N}_.\\]*`, "gu");
type Pt = { abs: boolean; n: number };
export interface Ref { sheet: string; kind: "cell" | "col" | "row"; c1?: Pt; r1?: Pt; c2?: Pt; r2?: Pt }
const show = (x: Ref) => {
  const C = (p?: Pt) => p ? (p.abs ? "$" : "") + colName(p.n) : "", W = (p?: Pt) => p ? (p.abs ? "$" : "") + (p.n + 1) : "";
  return x.sheet + C(x.c1) + W(x.r1) + (x.c2 || x.r2 ? ":" + C(x.c2) + W(x.r2) : "");
};
/** 수식 안의 주소를 하나씩 바꾼다. null 을 돌려주면 #REF! */
export function mapRefs(f: string, fn: (r: Ref) => Ref | null): string {
  return f.replace(TOK, (m, br, sh, a1, c1, a2, r1, b1, c2, b2, r2, d1, e1, d2, e2, g1, h1, g2, h2, only) => {
    if (m[0] === '"' || br || only) return m;
    const s = sh || "", P = (a: string, n: number): Pt => ({ abs: !!a, n });
    let x: Ref | null = null;
    if (c1) x = { sheet: s, kind: "cell", c1: P(a1, colNum(c1)), r1: P(a2, +r1 - 1), ...(c2 ? { c2: P(b1, colNum(c2)), r2: P(b2, +r2 - 1) } : {}) };
    else if (e1) x = { sheet: s, kind: "col", c1: P(d1, colNum(e1)), c2: P(d2, colNum(e2)) };
    else if (h1) x = { sheet: s, kind: "row", r1: P(g1, +h1 - 1), r2: P(g2, +h2 - 1) };
    if (!x || (x.c1 && x.c1.n > 16383) || (x.r1 && x.r1.n > 1048575)) return m;
    const y = fn(x);
    return !y ? s + "#REF!" : y === x ? m : show(y);
  });
}
/** 공유 수식: 첫 셀 수식을 dr, dc 만큼 옮긴 수식 */
export const offset = (f: string, dr: number, dc: number) => mapRefs(f, (x) => {
  let bad = false;
  const mv = (p: Pt | undefined, d: number, max: number) => { if (!p || p.abs) return p; const n = p.n + d; if (n < 0 || n > max) bad = true; return { ...p, n }; };
  const y = { ...x, c1: mv(x.c1, dc, 16383), c2: mv(x.c2, dc, 16383), r1: mv(x.r1, dr, 1048575), r2: mv(x.r2, dr, 1048575) };
  return bad ? null : y;
});
/** 행·열을 넣거나 뺀 기록 */
export interface Op { k: "row" | "col"; at: number; n: number }        // n > 0 넣기, n < 0 빼기
export function shift(a: number, b: number, o: Op): [number, number] | null {
  if (o.n > 0) return [a >= o.at ? a + o.n : a, b >= o.at ? b + o.n : b];
  const end = o.at - o.n, f = (v: number) => v >= end ? v + o.n : v >= o.at ? o.at : v;
  if (a >= o.at && b < end) return null;
  return [f(a), b >= end ? b + o.n : b >= o.at ? o.at - 1 : b];
}
export function shiftR(x: R, ops: Op[]): R | null {
  for (const o of ops) {
    if (o.k === "row" ? x.r1 === 0 && x.r2 === 1048575 : x.c1 === 0 && x.c2 === 16383) continue;
    const s = o.k === "row" ? shift(x.r1, x.r2, o) : shift(x.c1, x.c2, o);
    if (!s) return null;
    x = o.k === "row" ? { ...x, r1: s[0], r2: Math.min(s[1], 1048575) } : { ...x, c1: s[0], c2: Math.min(s[1], 16383) };
  }
  return x;
}
export const sheetOf = (p: string) => p.endsWith("!") ? p.slice(0, -1).replace(/^'|'$/g, "").replace(/''/g, "'") : "";
export const quote = (n: string) => /^[\p{L}_][\p{L}\p{N}_]*$/u.test(n) && !/^[A-Za-z]{1,3}\d+$/.test(n) && !/^(R|C|RC)\d*$/i.test(n) ? n : `'${n.replace(/'/g, "''")}'`;
/** 다른 곳(차트·조건부 서식·이름)에 남아 있는 수식을 행·열 변경과 시트 이름 변경에 맞춘다 */
export const follow = (f: string, home: string, ops: Map<string, Op[]>, names: Map<string, string>) => mapRefs(f, (x) => {
  const s = sheetOf(x.sheet) || home, o = ops.get(s);
  let y = x;
  if (o?.length) {
    const g = shiftR({ r1: x.r1?.n ?? 0, r2: (x.r2 ?? x.r1)?.n ?? 1048575, c1: x.c1?.n ?? 0, c2: (x.c2 ?? x.c1)?.n ?? 16383 }, o);
    if (!g) return null;
    const P = (p: Pt | undefined, n: number) => p && { ...p, n };
    y = { ...x, r1: P(x.r1, g.r1), r2: P(x.r2, g.r2), c1: P(x.c1, g.c1), c2: P(x.c2, g.c2) };
  }
  const to = x.sheet && names.get(s);
  return to ? { ...y, sheet: quote(to) + "!" } : y;
});
