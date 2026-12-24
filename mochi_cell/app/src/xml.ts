// XML 글자 다루기: 모르는 부분을 버리지 않으려고 원문 그대로 잘라 쓰고 붙인다
const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
export const un = (s: string) => s.includes("&") ? s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e: string) => e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m) : s;
// eslint-disable-next-line no-control-regex
export const esc = (s: unknown) => String(s ?? "").replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export function attrs(s: string): Record<string, string> {
  const o: Record<string, string> = {};
  for (const m of s.matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) o[m[1]] = un(m[2] ?? m[3]);
  return o;
}
export const attrText = (o: Record<string, unknown>) => Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== "").map(([k, v]) => ` ${k}="${esc(v)}"`).join("");
export interface Node { name: string; xml: string }
export interface Doc { head: string; open: string; kids: Node[]; close: string }
const TAG = /<(?:!--[\s\S]*?--|!\[CDATA\[[\s\S]*?\]\]|\?[\s\S]*?\?|(\/?)([\w:.-]+)((?:"[^"]*"|'[^']*'|[^"'>])*?)(\/?))>/g;
/** 맨 바깥 요소의 자식들을 원문 그대로 나눈다 */
export function split(xml: string): Doc {
  const re = new RegExp(TAG.source, "g");
  let m: RegExpExecArray | null, depth = 0, start = 0, name = "", head = "", open = "", close = "";
  const kids: Node[] = [];
  while ((m = re.exec(xml))) {
    if (!m[2]) continue;
    if (m[1]) {
      depth--;
      if (depth === 1) kids.push({ name, xml: xml.slice(start, re.lastIndex) });
      else if (depth === 0) { close = m[0]; break; }
    } else {
      if (depth === 0) { head = xml.slice(0, m.index); open = m[0]; if (m[4]) { open = open.replace(/\/>$/, ">"); close = `</${m[2]}>`; break; } depth = 1; continue; }
      if (depth === 1) { start = m.index; name = m[2]; }
      if (m[4]) { if (depth === 1) kids.push({ name, xml: m[0] }); } else depth++;
    }
  }
  return { head, open, kids, close };
}
export const join = (d: Doc) => d.head + d.open + d.kids.map((k) => k.xml).join("") + d.close;
export const kid = (d: Doc, n: string) => d.kids.find((k) => k.name === n);
export const top = (xml: string) => attrs(/^<[\w:.-]+((?:"[^"]*"|'[^']*'|[^"'>])*)/.exec(xml)?.[1] ?? "");
/** 순서가 정해진 곳에 끼워 넣거나 바꾼다. xml 이 빈 값이면 지운다 */
export function put(d: Doc, n: string, xml: string, order: string[]) {
  const i = d.kids.findIndex((k) => k.name === n);
  if (i >= 0) { if (xml) d.kids[i] = { name: n, xml }; else d.kids.splice(i, 1); return; }
  if (!xml) return;
  const at = order.indexOf(n);
  let p = 0;
  d.kids.forEach((k, j) => { const o = order.indexOf(k.name); if (o >= 0 && o < at) p = j + 1; });
  d.kids.splice(p, 0, { name: n, xml });
}
/** 접두어(x:)를 쓰는 파일은 접두어를 떼어 같은 방식으로 다룬다 */
export function plain(xml: string): string {
  const m = /<(\w+):(worksheet|workbook|styleSheet|sst)\b/.exec(xml);
  if (!m) return xml;
  return xml.replace(new RegExp(`(</?)${m[1]}:`, "g"), "$1").replace(`xmlns:${m[1]}=`, "xmlns=");
}
export const textOf = (xml: string) => [...xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, "").matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => un(m[1])).join("").replace(/_x([0-9A-Fa-f]{4})_/g, (_, h) => h === "005F" ? "_" : String.fromCharCode(parseInt(h, 16)));
