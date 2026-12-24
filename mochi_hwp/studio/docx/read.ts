// .docx 문서를 편집기가 읽을 수 있는 .hwpx 묶음으로 옮긴다.
import { isCompoundFile, isZip, unzip, zip, type Files } from './zip.ts';
import { el, els, esc, find, num, parseXml, path, readRels, text, type El } from './xml.ts';
import { imageSize, isEast, lineFactor, NUMFMT, symbolChar } from './common.ts';
import { ommlToScript } from './equation.ts';

export interface ReadResult { bytes: Uint8Array; notes: string[] }

interface R {
  fa?: string; fh?: string; fe?: string; sz?: number; b?: boolean; i?: boolean; u?: string; uc?: string; st?: string; co?: string; hl?: string; shd?: string;
  va?: string; sp?: number; ww?: number; caps?: boolean; hide?: boolean; emb?: boolean; eng?: boolean; out?: boolean; sha?: boolean; pos?: number;
}
interface Bd { type: string; w: number; color: string }
interface Tab { pos: number; type: string; leader: string }
interface P {
  jc?: string; l?: number; lc?: number; r?: number; fi?: number; be?: number; af?: number; beA?: boolean; afA?: boolean; line?: number; rule?: string; keepN?: boolean; keepL?: boolean; pbb?: boolean;
  widow?: boolean; tabs?: Tab[]; numId?: string; lvl?: number; shd?: string; bd?: Record<string, Bd | null>; ctx?: boolean; grid?: boolean; wrapK?: boolean; outline?: number;
}
interface Style { id: string; name: string; type: string; based?: string; next?: string; r: R; p: P; e: El; dflt: boolean }
interface Lvl { start: number; fmt: string; text: string; p: P; r: R; suff: string }
interface Ctx { rels: ReturnType<typeof readRels>; tr?: R; tp?: P; note?: 'FOOTNOTE' | 'ENDNOTE'; width: number; depth: number }
interface Put { text(r: R, s: string): void; obj(r: R, s: string): void; size(r: R, s: string): void; brk(kind: string): void }
interface Field { instr: string; phase: number; kind: string; box?: string }

const EMU = 127; // 1 HWPUNIT = 1/7200 인치
const tw = (s: string | undefined, d = 0): number => {
  // 값이 "12pt", "1in" 처럼 단위를 가질 수도 있다
  const m = /^(-?[\d.]+)(pt|in|cm|mm|pc)?$/.exec((s ?? '').trim());
  if (!m) return d;
  const v = parseFloat(m[1]);
  return Math.round(m[2] ? v * ({ pt: 20, in: 1440, cm: 566.93, mm: 56.693, pc: 240 } as Record<string, number>)[m[2]] : v);
};
const off = (v: string | undefined): boolean => v === '0' || v === 'false' || v === 'off';
const onoff = (e: El | undefined, n: string): boolean | undefined => {
  const x = el(e, n);
  return x ? !off(x.a['w:val']) : undefined;
};
const color = (s: string | undefined): string | undefined => (s && /^[0-9a-f]{6}$/i.test(s) ? `#${s.toUpperCase()}` : undefined);
const HL: Record<string, string> = {
  yellow: '#FFFF00', green: '#00FF00', cyan: '#00FFFF', magenta: '#FF00FF', blue: '#0000FF', red: '#FF0000', darkBlue: '#000080', darkCyan: '#008080',
  darkGreen: '#008000', darkMagenta: '#800080', darkRed: '#800000', darkYellow: '#808000', darkGray: '#808080', lightGray: '#C0C0C0', black: '#000000', white: '#FFFFFF',
};
const drop = <T extends object>(o: T): T => {
  for (const k of Object.keys(o) as Array<keyof T>) if (o[k] === undefined) delete o[k];
  return o;
};

function shade(e: El | undefined): string | undefined {
  if (!e) return undefined;
  const v = e.a['w:val'] ?? 'clear';
  const fill = color(e.a['w:fill']) ?? 'none';
  if (v === 'nil' || v === 'clear') return fill;
  const fore = color(e.a['w:color']) ?? '#000000';
  if (v === 'solid') return fore;
  const m = /^pct(\d+)/.exec(v);
  if (!m) return fill;
  const p = Math.min(100, +m[1]) / 100;
  const base = fill === 'none' ? '#FFFFFF' : fill;
  const mix = (i: number): string => Math.round(parseInt(fore.slice(i, i + 2), 16) * p + parseInt(base.slice(i, i + 2), 16) * (1 - p)).toString(16).padStart(2, '0');
  return `#${mix(1)}${mix(3)}${mix(5)}`.toUpperCase();
}

const LINE: Record<string, string> = {
  single: 'SOLID', thick: 'SOLID', double: 'DOUBLE_SLIM', dotted: 'DASH', dashed: 'DOT', dashSmallGap: 'DOT', dotDash: 'DASH_DOT', dotDotDash: 'DASH_DOT_DOT',
  triple: 'SLIM_THICK_SLIM', wave: 'WAVE', doubleWave: 'DOUBLE_WAVE', thinThickSmallGap: 'SLIM_THICK', thickThinSmallGap: 'THICK_SLIM',
  thinThickMediumGap: 'SLIM_THICK', thickThinMediumGap: 'THICK_SLIM', thinThickLargeGap: 'SLIM_THICK', thickThinLargeGap: 'THICK_SLIM',
};
function border(e: El | undefined): Bd | null | undefined {
  if (!e) return undefined;
  const v = e.a['w:val'];
  if (!v || v === 'nil' || v === 'none') return null;
  return { type: LINE[v] ?? 'SOLID', w: Math.max(2, num(e.a['w:sz'], 4)), color: color(e.a['w:color']) ?? '#000000' };
}
function borders(e: El | undefined, names: string[]): Record<string, Bd | null> | undefined {
  if (!e) return undefined;
  const out: Record<string, Bd | null> = {};
  for (const n of names) {
    const alt = n === 'left' ? 'start' : n === 'right' ? 'end' : n;
    const b = border(el(e, `w:${n}`) ?? el(e, `w:${alt}`));
    if (b !== undefined) out[n] = b;
  }
  return out;
}

type Pts = Array<[number, number]>;

/** 자주 쓰는 도형의 꼭짓점 (너비 · 높이를 1로 본 값) */
function presetPoints(geom: string, w: number, h: number): Pts | undefined {
  const s = Math.min(w, h), hx = Math.min(1, s / 2 / w), hy = Math.min(1, s / 2 / h), q = s / 4 / w;
  const flip = (p: Pts): Pts => p.map(([x, y]) => [1 - x, y]);
  const turn = (p: Pts): Pts => p.map(([x, y]) => [y, 1 - x]);
  const right: Pts = [[0, 0.25], [1 - hx, 0.25], [1 - hx, 0], [1, 0.5], [1 - hx, 1], [1 - hx, 0.75], [0, 0.75]];
  const up: Pts = turn([[0, 0.25], [1 - hy, 0.25], [1 - hy, 0], [1, 0.5], [1 - hy, 1], [1 - hy, 0.75], [0, 0.75]]);
  const star = (n: number, inner: number, turnBy = -Math.PI / 2): Pts => Array.from({ length: n * 2 }, (_, i) => {
    const a = turnBy + (Math.PI * i) / n, r = i % 2 ? inner : 0.5;
    return [0.5 + r * Math.cos(a), 0.5 + r * Math.sin(a)] as [number, number];
  });
  const fit = (p: Pts): Pts => {
    const xs = p.map((v) => v[0]), ys = p.map((v) => v[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    return p.map(([x, y]) => [(x - x0) / (x1 - x0), (y - y0) / (y1 - y0)]);
  };
  switch (geom) {
    case 'triangle': case 'flowChartExtract': return [[0.5, 0], [1, 1], [0, 1]];
    case 'flowChartMerge': return [[0, 0], [1, 0], [0.5, 1]];
    case 'rtTriangle': return [[0, 0], [1, 1], [0, 1]];
    case 'diamond': case 'flowChartDecision': return [[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]];
    case 'parallelogram': case 'flowChartInputOutput': return [[q, 0], [1, 0], [1 - q, 1], [0, 1]];
    case 'trapezoid': return [[q, 0], [1 - q, 0], [1, 1], [0, 1]];
    case 'hexagon': case 'flowChartPreparation': return [[q, 0], [1 - q, 0], [1, 0.5], [1 - q, 1], [q, 1], [0, 0.5]];
    case 'pentagon': return fit(Array.from({ length: 5 }, (_, i) => [Math.cos(-Math.PI / 2 + (2 * Math.PI * i) / 5), Math.sin(-Math.PI / 2 + (2 * Math.PI * i) / 5)] as [number, number]));
    case 'homePlate': return [[0, 0], [1 - hx, 0], [1, 0.5], [1 - hx, 1], [0, 1]];
    case 'chevron': return [[0, 0], [1 - hx, 0], [1, 0.5], [1 - hx, 1], [0, 1], [hx, 0.5]];
    case 'rightArrow': return right;
    case 'leftArrow': return flip(right);
    case 'upArrow': return up;
    case 'downArrow': return up.map(([x, y]) => [x, 1 - y]);
    case 'leftRightArrow': return [[0, 0.5], [hx, 0], [hx, 0.25], [1 - hx, 0.25], [1 - hx, 0], [1, 0.5], [1 - hx, 1], [1 - hx, 0.75], [hx, 0.75], [hx, 1]];
    case 'star4': return star(4, 0.095);
    case 'star5': return fit(star(5, 0.191));
    case 'star6': return fit(star(6, 0.289));
    case 'star8': return star(8, 0.375);
    case 'mathPlus': case 'plus': return [[q, 0], [1 - q, 0], [1 - q, s / 4 / h], [1, s / 4 / h], [1, 1 - s / 4 / h], [1 - q, 1 - s / 4 / h], [1 - q, 1], [q, 1], [q, 1 - s / 4 / h], [0, 1 - s / 4 / h], [0, s / 4 / h], [q, s / 4 / h]];
    default: return undefined;
  }
}

/** 직접 그린 도형 — 한 붓으로 그린 것만 꼭짓점으로 옮긴다 */
function customPoints(g: El | undefined): Pts | undefined {
  const paths = els(el(g, 'a:pathLst'), 'a:path');
  if (paths.length !== 1 || els(paths[0], 'a:moveTo').length !== 1) return undefined;
  const w = num(paths[0].a.w), h = num(paths[0].a.h);
  if (!(w > 0 && h > 0)) return undefined;
  const out: Pts = [];
  for (const c of els(paths[0])) {
    const p = els(c, 'a:pt').map((k) => [num(k.a.x, NaN) / w, num(k.a.y, NaN) / h] as [number, number]);
    if (p.some((k) => !Number.isFinite(k[0]) || !Number.isFinite(k[1])) || c.n === 'a:arcTo') return undefined;
    if (c.n === 'a:cubicBezTo' && p.length === 3 && out.length) {
      const a = out[out.length - 1];
      for (let i = 1; i <= 8; i++) {
        const t = i / 8, u = 1 - t;
        out.push([0, 1].map((k) => u ** 3 * a[k] + 3 * u * u * t * p[0][k] + 3 * u * t * t * p[1][k] + t ** 3 * p[2][k]) as [number, number]);
      }
    } else out.push(...p);
  }
  return out.length > 2 && out.length < 2000 ? out : undefined;
}

/** .docx 문서인가? 이름이 틀려도 속 내용으로 가려낸다. 암호 걸린 .docx는 안내를 띄우려고 참으로 본다. */
export function isDocxFile(data: Uint8Array, fileName: string): boolean {
  if (/\.docx$/i.test(fileName.trim()) && isCompoundFile(data)) return true;
  if (!isZip(data)) return false;
  const tail = new TextDecoder('latin1').decode(data.subarray(Math.max(0, data.length - 400_000)));
  return tail.includes('word/') && !tail.includes('Contents/header.xml');
}

export async function docxToHwpx(data: Uint8Array): Promise<ReadResult> {
  if (isCompoundFile(data)) {
    throw new Error('암호가 걸렸거나 옛 형식(.doc)인 문서입니다. 원래 만든 프로그램에서 암호를 풀고 .docx로 저장한 뒤 열어 주세요.');
  }
  return new Reader(await unzip(data)).build();
}

class Reader {
  files: Files;
  notes = new Set<string>();
  main = '';
  themeFonts: Record<string, string> = {};
  styles = new Map<string, Style>();
  defR: R = {};
  defP: P = {};
  defPara = '';
  defTable = '';
  abs = new Map<string, Map<number, Lvl>>();
  nums = new Map<string, { abs: string; lv: Map<number, Lvl>; own: boolean }>();
  noteEls = { FOOTNOTE: new Map<string, El>(), ENDNOTE: new Map<string, El>() };
  noteRels = { FOOTNOTE: new Map() as ReturnType<typeof readRels>, ENDNOTE: new Map() as ReturnType<typeof readRels> };
  noteNo = { FOOTNOTE: 0, ENDNOTE: 0 };
  compat = 15;
  evenOdd = false;
  pitch = 0;
  // 만들어지는 .hwpx 자료
  fonts: string[] = [];
  charIds = new Map<string, number>();
  paraIds = new Map<string, number>();
  fillIds = new Map<string, number>();
  tabIds = new Map<string, number>();
  numIds = new Map<string, number>();
  numXml: string[] = [];
  bulIds = new Map<string, number>();
  styleIds = new Map<string, number>();
  bins: Array<{ id: string; name: string; mime: string; data: Uint8Array }> = [];
  binOf = new Map<string, string>();
  seq = 1000;
  z = 0;
  fields: Field[] = [];
  breakNext = '';
  lead = 0;
  tall = 0;

  constructor(files: Files) { this.files = files; }

  xml(p: string): El | undefined {
    const d = this.files.get(p);
    return d ? parseXml(d) : undefined;
  }

  // ---------- 준비: 모양 · 번호 · 각주 읽기 ----------

  rpr(e: El | undefined): R {
    if (!e) return {};
    const f = el(e, 'w:rFonts')?.a ?? {};
    const font = (n: string, t: string): string | undefined => (f[t] ? this.themeFonts[f[t]] : undefined) ?? f[n];
    const u = el(e, 'w:u');
    const c = el(e, 'w:color');
    const strike = onoff(e, 'w:strike');
    const dstrike = onoff(e, 'w:dstrike');
    const h = el(e, 'w:highlight')?.a['w:val'];
    const sz = el(e, 'w:sz')?.a['w:val'];
    const ww = el(e, 'w:w')?.a['w:val'];
    const sp = el(e, 'w:spacing')?.a['w:val'];
    const pos = el(e, 'w:position')?.a['w:val'];
    return drop<R>({
      fa: font('w:ascii', 'w:asciiTheme'), fh: font('w:hAnsi', 'w:hAnsiTheme'), fe: font('w:eastAsia', 'w:eastAsiaTheme'),
      sz: sz ? Math.max(2, Math.min(3276, tw(sz) || 20)) : undefined,
      b: onoff(e, 'w:b'), i: onoff(e, 'w:i'), u: u ? u.a['w:val'] ?? 'single' : undefined, uc: u ? color(u.a['w:color']) ?? '' : undefined,
      st: dstrike ? 'DOUBLE_SLIM' : strike === undefined && dstrike === undefined ? undefined : strike ? 'SOLID' : '',
      co: c ? color(c.a['w:val']) ?? '#000000' : undefined, hl: h ? HL[h] ?? 'none' : undefined, shd: shade(el(e, 'w:shd')),
      va: el(e, 'w:vertAlign')?.a['w:val'], sp: sp ? tw(sp) : undefined, ww: ww ? num(ww, 100) : undefined,
      caps: onoff(e, 'w:caps') ?? onoff(e, 'w:smallCaps'), hide: onoff(e, 'w:vanish'), emb: onoff(e, 'w:emboss'), eng: onoff(e, 'w:imprint'),
      out: onoff(e, 'w:outline'), sha: onoff(e, 'w:shadow'), pos: pos ? tw(pos) : undefined,
    });
  }

  ppr(e: El | undefined): P {
    if (!e) return {};
    const ind = el(e, 'w:ind')?.a ?? {};
    const s = el(e, 'w:spacing')?.a ?? {};
    const n = el(e, 'w:numPr');
    const tabs = el(e, 'w:tabs');
    const char = (v: string | undefined): number | undefined => (v && num(v) ? Math.round(num(v) * 2.1) : undefined);
    const firstLine = ind['w:firstLine'] !== undefined ? tw(ind['w:firstLine']) : char(ind['w:firstLineChars']);
    const hang = ind['w:hanging'] !== undefined ? tw(ind['w:hanging']) : char(ind['w:hangingChars']);
    const left = ind['w:left'] ?? ind['w:start'];
    const right = ind['w:right'] ?? ind['w:end'];
    const lines = (v: string | undefined): number | undefined => (v && num(v) ? Math.round(num(v) * 2.4) : undefined);
    const ww = onoff(e, 'w:wordWrap');
    const ol = el(e, 'w:outlineLvl')?.a['w:val'];
    return drop<P>({
      jc: el(e, 'w:jc')?.a['w:val'],
      l: left !== undefined ? tw(left) : undefined, lc: left === undefined && num(ind['w:leftChars'] ?? ind['w:startChars']) ? num(ind['w:leftChars'] ?? ind['w:startChars']) : undefined,
      r: right !== undefined ? tw(right) : char(ind['w:rightChars'] ?? ind['w:endChars']),
      fi: hang !== undefined ? -hang : firstLine,
      be: s['w:before'] !== undefined ? tw(s['w:before']) : lines(s['w:beforeLines']),
      af: s['w:after'] !== undefined ? tw(s['w:after']) : lines(s['w:afterLines']),
      beA: s['w:beforeAutospacing'] === undefined ? undefined : !off(s['w:beforeAutospacing']),
      afA: s['w:afterAutospacing'] === undefined ? undefined : !off(s['w:afterAutospacing']),
      line: s['w:line'] !== undefined ? tw(s['w:line']) : undefined,
      rule: s['w:line'] !== undefined ? s['w:lineRule'] ?? 'auto' : undefined,
      keepN: onoff(e, 'w:keepNext'), keepL: onoff(e, 'w:keepLines'), pbb: onoff(e, 'w:pageBreakBefore'), widow: onoff(e, 'w:widowControl'),
      tabs: tabs ? els(tabs, 'w:tab').map((t) => ({ pos: tw(t.a['w:pos']), type: t.a['w:val'] ?? 'left', leader: t.a['w:leader'] ?? 'none' })) : undefined,
      numId: n ? el(n, 'w:numId')?.a['w:val'] : undefined, lvl: n && el(n, 'w:ilvl') ? num(el(n, 'w:ilvl')?.a['w:val']) : undefined,
      shd: shade(el(e, 'w:shd')), bd: borders(el(e, 'w:pBdr'), ['top', 'left', 'bottom', 'right']), ctx: onoff(e, 'w:contextualSpacing'),
      grid: onoff(e, 'w:snapToGrid'), wrapK: ww === undefined ? undefined : ww, outline: ol === undefined ? undefined : num(ol, 9),
    });
  }

  mergeP(a: P, b: P): P {
    const o = { ...a, ...b };
    if (a.tabs && b.tabs) {
      const m = new Map(a.tabs.map((t) => [t.pos, t]));
      for (const t of b.tabs) { if (t.type === 'clear') m.delete(t.pos); else m.set(t.pos, t); }
      o.tabs = [...m.values()];
    }
    if (b.l !== undefined && b.lc === undefined) delete o.lc;
    if (a.bd && b.bd) o.bd = { ...a.bd, ...b.bd };
    return o;
  }

  load(): void {
    for (const r of this.rootRels().values()) if (r.type === 'officeDocument') this.main = r.target;
    if (!this.main || !this.files.has(this.main)) this.main = 'word/document.xml';
    if (!this.files.has(this.main)) throw new Error('.docx 문서가 아니거나 파일이 손상되었습니다.');
    const rels = [...readRels(this.files, this.main).values()];
    const part = (t: string): El | undefined => { const r = rels.find((x) => x.type === t && !x.external); return r ? this.xml(r.target) : undefined; };

    const fs = find(part('theme'), 'a:fontScheme');
    for (const [k, n] of [['major', 'a:majorFont'], ['minor', 'a:minorFont']] as const) {
      const f = el(fs, n);
      if (!f) continue;
      const latin = el(f, 'a:latin')?.a.typeface;
      const hang = el(f, 'a:ea')?.a.typeface || els(f, 'a:font').find((x) => x.a.script === 'Hang')?.a.typeface;
      if (latin) { this.themeFonts[`${k}Ascii`] = latin; this.themeFonts[`${k}HAnsi`] = latin; this.themeFonts[`${k}Bidi`] = latin; }
      if (hang) this.themeFonts[`${k}EastAsia`] = hang;
    }

    const st = part('styles');
    const dd = el(st, 'w:docDefaults');
    this.defR = this.rpr(path(dd, 'w:rPrDefault', 'w:rPr'));
    this.defP = this.ppr(path(dd, 'w:pPrDefault', 'w:pPr'));
    for (const e of els(st, 'w:style')) {
      const id = e.a['w:styleId'] ?? '';
      const type = e.a['w:type'] ?? 'paragraph';
      const dflt = e.a['w:default'] !== undefined && !off(e.a['w:default']);
      this.styles.set(id, {
        id, type, dflt, name: el(e, 'w:name')?.a['w:val'] ?? id, based: el(e, 'w:basedOn')?.a['w:val'], next: el(e, 'w:next')?.a['w:val'],
        r: this.rpr(el(e, 'w:rPr')), p: this.ppr(el(e, 'w:pPr')), e,
      });
      if (dflt && type === 'paragraph') this.defPara = id;
      if (dflt && type === 'table') this.defTable = id;
    }

    const nm = part('numbering');
    for (const a of els(nm, 'w:abstractNum')) {
      const m = new Map<number, Lvl>();
      for (const l of els(a, 'w:lvl')) m.set(num(l.a['w:ilvl']), this.level(l));
      this.abs.set(a.a['w:abstractNumId'], m);
    }
    for (const a of els(nm, 'w:abstractNum')) {
      const link = el(a, 'w:numStyleLink')?.a['w:val'];
      const target = link ? els(nm, 'w:abstractNum').find((x) => el(x, 'w:styleLink')?.a['w:val'] === link) : undefined;
      if (target) this.abs.set(a.a['w:abstractNumId'], this.abs.get(target.a['w:abstractNumId']) ?? new Map());
    }
    for (const n of els(nm, 'w:num')) {
      const abs = el(n, 'w:abstractNumId')?.a['w:val'] ?? '';
      const lv = new Map(this.abs.get(abs) ?? []);
      let own = false;
      for (const o of els(n, 'w:lvlOverride')) {
        const i = num(o.a['w:ilvl']);
        const l = el(o, 'w:lvl');
        if (l) { lv.set(i, this.level(l)); own = true; }
        const s = el(o, 'w:startOverride');
        const cur = lv.get(i);
        if (s && cur) { lv.set(i, { ...cur, start: num(s.a['w:val'], 1) }); own = true; }
      }
      this.nums.set(n.a['w:numId'], { abs, lv, own });
    }

    const set = part('settings');
    this.evenOdd = onoff(set, 'w:evenAndOddHeaders') ?? false;
    for (const c of els(el(set, 'w:compat'), 'w:compatSetting')) if (c.a['w:name'] === 'compatibilityMode') this.compat = num(c.a['w:val'], 15);
    for (const [kind, t, n] of [['FOOTNOTE', 'footnotes', 'w:footnote'], ['ENDNOTE', 'endnotes', 'w:endnote']] as const) {
      const r = rels.find((x) => x.type === t);
      if (!r) continue;
      for (const f of els(this.xml(r.target), n)) if (!f.a['w:type'] || f.a['w:type'] === 'normal') this.noteEls[kind].set(f.a['w:id'], f);
      this.noteRels[kind] = readRels(this.files, r.target);
    }
    if (rels.some((x) => x.type === 'comments')) this.notes.add('메모');
  }

  rootRels(): ReturnType<typeof readRels> {
    const d = this.files.get('_rels/.rels');
    const m = new Map() as ReturnType<typeof readRels>;
    if (d) for (const r of els(parseXml(d))) m.set(r.a.Id, { type: (r.a.Type ?? '').split('/').pop() ?? '', target: (r.a.Target ?? '').replace(/^\//, ''), external: false });
    return m;
  }

  level(l: El): Lvl {
    const alt = find(l, 'w:numFmt');
    return {
      start: num(el(l, 'w:start')?.a['w:val'], 1), fmt: alt?.a['w:val'] ?? 'decimal', text: el(l, 'w:lvlText')?.a['w:val'] ?? '',
      p: this.ppr(el(l, 'w:pPr')), r: this.rpr(el(l, 'w:rPr')), suff: el(l, 'w:suff')?.a['w:val'] ?? 'tab',
    };
  }

  chain(id: string | undefined): Style[] {
    const out: Style[] = [];
    const seen = new Set<string>();
    for (let s = id ? this.styles.get(id) : undefined; s && !seen.has(s.id); s = s.based ? this.styles.get(s.based) : undefined) { seen.add(s.id); out.unshift(s); }
    return out;
  }

  // ---------- .hwpx 모양 목록 만들기 ----------

  id(map: Map<string, number>, key: string, from = 0): number {
    let i = map.get(key);
    if (i === undefined) { i = map.size + from; map.set(key, i); }
    return i;
  }

  font(n: string | undefined): number {
    const name = (n || '맑은 고딕').trim();
    let i = this.fonts.indexOf(name);
    if (i < 0) i = this.fonts.push(name) - 1;
    return i;
  }

  fill(b: { l?: Bd | null; r?: Bd | null; t?: Bd | null; b?: Bd | null }, bg?: string): number {
    const one = (n: string, x: Bd | null | undefined): string => (x
      ? `<hh:${n} type="${x.type}" width="${(x.w * 0.0441).toFixed(2)} mm" color="${x.color}"/>`
      : `<hh:${n} type="NONE" width="0.1 mm" color="#000000"/>`);
    const key = `${one('leftBorder', b.l)}${one('rightBorder', b.r)}${one('topBorder', b.t)}${one('bottomBorder', b.b)}<hh:diagonal type="SOLID" width="0.1 mm" color="#000000"/>${
      bg && bg !== 'none' ? `<hc:fillBrush><hc:winBrush faceColor="${bg}" hatchColor="#999999" alpha="0"/></hc:fillBrush>` : ''}`;
    return this.id(this.fillIds, key, 1);
  }

  charPr(r: R): number {
    const f = (a: string): string => { const e = this.font(r.fe ?? r.fa); const l = this.font(r.fa ?? r.fh); const h = this.font(r.fh ?? r.fa); return `<hh:${a} hangul="${e}" latin="${l}" hanja="${e}" japanese="${e}" other="${h}" symbol="${h}" user="${h}"/>`; };
    const same = (a: string, v: number): string => `<hh:${a} hangul="${v}" latin="${v}" hanja="${v}" japanese="${v}" other="${v}" symbol="${v}" user="${v}"/>`;
    const sz = r.sz ?? 20;
    const bg = r.hl && r.hl !== 'none' ? r.hl : r.shd ?? 'none';
    const gap = r.sp ? Math.max(-50, Math.min(50, Math.round((r.sp / 20 / (sz / 2)) * 100))) : 0;
    const ul = r.u && r.u !== 'none';
    const shape = !ul ? 'SOLID' : /double/i.test(r.u!) ? 'DOUBLE_SLIM' : /wav/i.test(r.u!) ? 'WAVE' : /dotDotDash/i.test(r.u!) ? 'DASH_DOT_DOT' : /dotDash|dashDot/i.test(r.u!) ? 'DASH_DOT' : /dash/i.test(r.u!) ? 'DASH' : /dot/i.test(r.u!) ? 'DOT' : 'SOLID';
    const key = `height="${sz * 50}" textColor="${r.co ?? '#000000'}" shadeColor="${bg}" useFontSpace="0" useKerning="0" symMark="NONE" borderFillIDRef="${this.fill({})}">${f('fontRef')}${same('ratio', Math.max(50, Math.min(200, Math.round(r.ww ?? 100))))}${same('spacing', gap)}${same('relSz', 100)}${same('offset', r.pos ? Math.max(-100, Math.min(100, Math.round((-r.pos / sz) * 100))) : 0)}${
      r.i ? '<hh:italic/>' : ''}${r.b ? '<hh:bold/>' : ''}<hh:underline type="${ul ? 'BOTTOM' : 'NONE'}" shape="${shape}" color="${(ul && r.uc) || r.co || '#000000'}"/><hh:strikeout shape="${r.st || 'NONE'}" color="${r.co ?? '#000000'}"/><hh:outline type="${r.out ? 'SOLID' : 'NONE'}"/><hh:shadow type="${r.sha ? 'DROP' : 'NONE'}" color="#C0C0C0" offsetX="10" offsetY="10"/>${
      r.emb ? '<hh:emboss/>' : ''}${r.eng ? '<hh:engrave/>' : ''}${r.va === 'superscript' ? '<hh:supscript/>' : ''}${r.va === 'subscript' ? '<hh:subscript/>' : ''}`;
    return this.id(this.charIds, key);
  }

  /** 줄 높이(1/20 포인트)를 글자 크기에 대한 비율로 바꾼다 */
  lineSpacing(p: P, sz: number, factor: number): { type: string; value: number } {
    const nat = sz * 10 * factor;
    const line = p.line ?? 240;
    if (p.rule === 'exact' || line < 0) return { type: 'FIXED', value: Math.max(100, Math.abs(line) * 5) };
    const base = this.pitch > 0 && p.grid !== false ? Math.ceil(nat / this.pitch - 0.01) * this.pitch : nat;
    if (p.rule === 'atLeast') return line > base ? { type: 'AT_LEAST', value: line * 5 } : { type: 'PERCENT', value: Math.round((base / (sz * 10)) * 100) };
    return { type: 'PERCENT', value: Math.max(50, Math.min(500, Math.round((base * line) / 240 / (sz * 10) * 100))) };
  }

  paraPr(p: P, sz: number, factor: number, head?: string): number {
    const jc: Record<string, string> = { center: 'CENTER', right: 'RIGHT', end: 'RIGHT', both: 'JUSTIFY', distribute: 'DISTRIBUTE', thaiDistribute: 'DISTRIBUTE' };
    const ls = this.lineSpacing(p, sz, factor);
    const l = ((p.l ?? 0) + Math.min(0, p.fi ?? 0)) * 5; // .hwpx 는 내어쓰기의 첫 줄 자리를 왼쪽 여백으로 센다
    const sp = (m: number): string => {
      const v = (n: string, x: number): string => `<hc:${n} value="${Math.round(x * m)}" unit="HWPUNIT"/>`;
      return `<hh:margin>${v('intent', (p.fi ?? 0) * 5)}${v('left', l)}${v('right', (p.r ?? 0) * 5)}${v('prev', p.beA ? 1400 : (p.be ?? 0) * 5)}${v('next', p.afA ? 1400 : (p.af ?? 0) * 5)}</hh:margin><hh:lineSpacing type="${ls.type}" value="${ls.type === 'PERCENT' ? ls.value : ls.value * m}" unit="HWPUNIT"/>`;
    };
    const tabs = (p.tabs ?? []).filter((t) => t.type !== 'clear' && t.type !== 'bar' && t.pos > 0).sort((a, b) => a.pos - b.pos);
    const tabOne = (t: Tab, m: number, u: string): string => `<hh:tabItem pos="${t.pos * 5 * m}" type="${t.type === 'right' || t.type === 'end' ? 'RIGHT' : t.type === 'center' ? 'CENTER' : t.type === 'decimal' ? 'DECIMAL' : 'LEFT'}" leader="${({ dot: 'DOT', middleDot: 'DOT', hyphen: 'DASH', underscore: 'SOLID', heavy: 'SOLID' } as Record<string, string>)[t.leader] ?? 'NONE'}"${u}/>`;
    const tabKey = `autoTabLeft="${(p.fi ?? 0) < 0 ? 1 : 0}" autoTabRight="0"${tabs.length ? `>${tabs.map((t) => `<hp:switch><hp:case hp:required-namespace="http://www.hancom.co.kr/hwpml/2016/HwpUnitChar">${tabOne(t, 1, ' unit="HWPUNIT"')}</hp:case><hp:default>${tabOne(t, 2, '')}</hp:default></hp:switch>`).join('')}</hh:tabPr>` : '/>'}`;
    const b = p.bd ?? {};
    const bg = p.shd && p.shd !== 'none' ? p.shd : undefined;
    const has = bg || b.top || b.bottom || b.left || b.right;
    const key = `tabPrIDRef="${this.id(this.tabIds, tabKey)}" condense="0" fontLineHeight="0" snapToGrid="0" suppressLineNumbers="0" checked="0"><hh:align horizontal="${jc[p.jc ?? ''] ?? 'LEFT'}" vertical="BASELINE"/>${
      head ?? '<hh:heading type="NONE" idRef="0" level="0"/>'}<hh:breakSetting breakLatinWord="KEEP_WORD" breakNonLatinWord="${p.wrapK === false ? 'KEEP_WORD' : 'BREAK_WORD'}" widowOrphan="${p.widow === false ? 0 : 1}" keepWithNext="${p.keepN ? 1 : 0}" keepLines="${p.keepL ? 1 : 0}" pageBreakBefore="${p.pbb ? 1 : 0}" lineWrap="BREAK"/><hh:autoSpacing eAsianEng="0" eAsianNum="0"/><hp:switch><hp:case hp:required-namespace="http://www.hancom.co.kr/hwpml/2016/HwpUnitChar">${sp(1)}</hp:case><hp:default>${sp(2)}</hp:default></hp:switch><hh:border borderFillIDRef="${
      has ? this.fill({ l: b.left, r: b.right, t: b.top, b: b.bottom }, bg) : this.fill({})}" offsetLeft="0" offsetRight="0" offsetTop="0" offsetBottom="0" connect="${has ? 1 : 0}" ignoreMargin="0"/>`;
    return this.id(this.paraIds, key);
  }

  heading(numId: string, lvl: number, p: P, r: R): string | undefined {
    lvl = Math.min(6, lvl);
    const n = this.nums.get(numId);
    const l = n?.lv.get(lvl);
    if (!n || !l || l.fmt === 'none' || !l.text) return undefined;
    if (l.fmt === 'bullet') {
      const ch = symbolChar(l.text.codePointAt(0)!, l.r.fa ?? '');
      const c = ch === 'o' ? '○' : ch;
      return `<hh:heading type="BULLET" idRef="${this.id(this.bulIds, `char="${esc(c)}" useImage="0"><hh:paraHead level="0" align="LEFT" useInstWidth="0" autoIndent="0" ${this.gap(l, p, r, c.charCodeAt(0) < 128 ? 0.5 : 1)}`, 1)}" level="${lvl}"/>`;
    }
    const key = n.own ? `n${numId}` : `a${n.abs}`;
    let i = this.numIds.get(key);
    if (i === undefined) {
      i = this.numIds.size + 1;
      this.numIds.set(key, i);
      const heads: string[] = [];
      const width = (t: string, st: number): number => [...t.replace(/\^\d/g, String(st))].reduce((a, c) => a + (isEast(c) ? 0.92 : /[.,:;'()[\]]/.test(c) ? 0.27 : 0.55), 0);
      for (let k = 0; k < 10; k++) {
        const x = n.lv.get(k);
        const fmt = NUMFMT.find((f) => f[0] === x?.fmt)?.[1] ?? 'DIGIT';
        const s = !x ? `^${k + 1}.` : x.fmt === 'bullet' ? symbolChar((x.text || '•').codePointAt(0)!, x.r.fa ?? '') : x.text.replace(/%(\d)/g, '^$1');
        heads.push(`<hh:paraHead start="${x?.start ?? 1}" level="${k + 1}" align="LEFT" useInstWidth="1" autoIndent="0" ${x ? this.gap(x, k === lvl ? p : x.p, r, width(s, x.start)) : 'widthAdjust="0" textOffsetType="PERCENT" textOffset="50"'} numFormat="${fmt}" charPrIDRef="4294967295" checkable="0">${esc(s)}</hh:paraHead>`);
      }
      this.numXml.push(`<hh:numbering id="${i}" start="0">${heads.join('')}</hh:numbering>`);
    }
    return `<hh:heading type="NUMBER" idRef="${i}" level="${lvl}"/>`;
  }

  /** 번호 뒤의 본문이 내어쓰기 자리에서 시작하도록 번호 칸의 너비를 맞춘다 */
  gap(l: Lvl, p: P, r: R, em: number): string {
    const sz = (r.sz ?? 20) * 50;
    const hang = Math.max(0, -(p.fi ?? 0)) * 5;
    const free = hang - em * sz;
    if (l.suff === 'nothing') return 'widthAdjust="0" textOffsetType="PERCENT" textOffset="0"';
    if (l.suff === 'space' || free < sz * 0.2) return 'widthAdjust="0" textOffsetType="PERCENT" textOffset="50"';
    return `widthAdjust="${Math.min(30000, Math.round(free))}" textOffsetType="PERCENT" textOffset="0"`;
  }

  // ---------- 본문 ----------

  /** 문단 하나. 쪽 나눔이 문단 가운데 있으면 여러 개가 된다. */
  para(p: El, ctx: Ctx, around: { prev?: string; next?: string } = {}): string[] {
    const pp = el(p, 'w:pPr');
    const sid = el(pp, 'w:pStyle')?.a['w:val'] ?? this.defPara;
    const chain = this.chain(sid);
    const direct = this.ppr(pp);
    let P0 = this.mergeP(this.defP, ctx.tp ?? {});
    let R0: R = { ...this.defR, ...(ctx.tr ?? {}) };
    for (const s of chain) {
      if (s.p.numId && s.p.numId !== '0') {
        const l = this.nums.get(s.p.numId)?.lv.get(s.p.lvl ?? 0);
        if (l) P0 = this.mergeP(P0, l.p);
      }
      P0 = this.mergeP(P0, s.p);
      R0 = { ...R0, ...s.r };
    }
    if (direct.numId && direct.numId !== '0') {
      const l = this.nums.get(direct.numId)?.lv.get(direct.lvl ?? P0.lvl ?? 0);
      if (l) P0 = this.mergeP(P0, l.p);
    } else if (direct.numId === '0') P0 = { ...P0, l: 0, fi: 0 };
    P0 = this.mergeP(P0, direct);
    if (P0.ctx) {
      if (around.prev === sid) P0 = { ...P0, be: 0, beA: false };
      if (around.next === sid) P0 = { ...P0, af: 0, afA: false };
    }
    if (P0.lc !== undefined) P0 = { ...P0, l: Math.round((P0.lc / 100) * (this.defR.sz ?? 20) * 10) + Math.max(0, -(P0.fi ?? 0)) };
    // 여백 기준 맞춤 탭(ptab)은 같은 자리의 탭으로 바꾼다
    const auto = els(p, 'w:r').flatMap((q) => els(q, 'w:ptab')).map((q) => q.a['w:alignment']).filter((q) => q === 'right' || q === 'center');
    if (auto.length) P0 = { ...P0, tabs: auto.map((q) => ({ pos: Math.round(ctx.width / 5 / (q === 'center' ? 2 : 1)), type: q as string, leader: 'none' })) };
    const mark: R = { ...R0, ...this.rpr(el(pp, 'w:rPr')) };

    const out: string[] = [];
    let runs = '';
    let buf = '';
    let cur = -1;
    let any = false;
    let max = 0;
    let factor = 0;
    let first = true;
    const head = P0.numId && P0.numId !== '0' ? this.heading(P0.numId, P0.lvl ?? 0, P0, mark) : undefined;
    const flushT = (): void => { if (buf) { runs += `<hp:t>${buf}</hp:t>`; buf = ''; } };
    const use = (r: R): void => {
      const id = this.charPr(r);
      if (id !== cur) { flushT(); if (cur >= 0) runs += '</hp:run>'; runs += `<hp:run charPrIDRef="${id}">`; cur = id; }
    };
    const size = (r: R, s: string): void => {
      const e = isEast(s);
      const sz = r.sz ?? 20;
      const f = lineFactor((e ? r.fe ?? r.fa : r.fa) ?? '맑은 고딕', e);
      if (sz * f > max * factor || !max) { max = Math.max(max, sz); factor = Math.max(f, factor); }
    };
    const put = {
      text: (r: R, s: string): void => { if (s) { use(r); buf += s; any = true; } },
      obj: (r: R, s: string): void => { if (s) { use(r); flushT(); runs += s; any = true; } },
      size,
      brk: (kind: string): void => {
        end(true);
        this.breakNext = kind;
      },
    };
    const end = (split: boolean): void => {
      if (cur < 0) { runs = `<hp:run charPrIDRef="${this.charPr(mark)}"><hp:t></hp:t></hp:run>`; } else { flushT(); runs += '</hp:run>'; }
      if (!max) size(mark, '');
      const ls = this.lineSpacing(P0, max, factor);
      this.lead = Math.max(0, ls.type === 'PERCENT' ? ((ls.value - 100) * max) / 2 : ls.value - max * 50);
      this.tall += (ls.type === 'PERCENT' ? (ls.value * max) / 2 : ls.value) + ((P0.be ?? 0) + (split ? 0 : P0.af ?? 0)) * 5;
      const pr = first ? P0 : { ...P0, fi: 0, be: 0, pbb: false };
      const pid = this.paraPr(split ? { ...pr, af: 0 } : pr, max, factor, first ? head : undefined);
      const br = this.breakNext;
      this.breakNext = '';
      out.push(`<hp:p id="${this.seq++}" paraPrIDRef="${pid}" styleIDRef="${this.styleIds.get(sid) ?? 0}" pageBreak="${br === 'page' ? 1 : 0}" columnBreak="${br === 'column' ? 1 : 0}" merged="0">${runs}</hp:p>`);
      runs = ''; buf = ''; cur = -1; any = false; max = 0; factor = 0; first = false;
    };
    this.inline(p, R0, ctx, put);
    // 글이 쪽 나눔으로 끝나면 남은 빈 문단은 만들지 않고, 나눔은 다음 문단이 이어받는다
    if (first || any) end(false);
    return out;
  }

  inline(parent: El, base: R, ctx: Ctx, put: Put): void {
    for (const e of els(parent)) {
      switch (e.n) {
        case 'w:r': this.runEl(e, base, ctx, put); break;
        case 'w:hyperlink': {
          const rel = e.a['r:id'] ? ctx.rels.get(e.a['r:id']) : undefined;
          const url = rel?.external ? rel.target + (e.a['w:anchor'] ? `#${e.a['w:anchor']}` : '') : '';
          this.link(url, base, put, () => this.inline(e, base, ctx, put));
          break;
        }
        case 'w:fldSimple': {
          const k = this.fieldKind(e.a['w:instr'] ?? '');
          if (k.num) { const s = find(e, 'w:rPr'); put.obj({ ...base, ...this.rpr(s) }, this.autoNum(k.num)); put.size(base, '1'); } else this.link(k.url, base, put, () => this.inline(e, base, ctx, put));
          break;
        }
        case 'w:del': case 'w:moveFrom': this.notes.add('변경 내용 추적(바뀐 뒤의 글로 표시)'); break;
        case 'w:sdt': this.inline(el(e, 'w:sdtContent') ?? e, base, ctx, put); break;
        case 'w:ins': case 'w:moveTo': case 'w:smartTag': case 'w:customXml': case 'w:dir': case 'w:bdo': this.inline(e, base, ctx, put); break;
        case 'm:oMath': case 'm:oMathPara':
          for (const m of e.n === 'm:oMath' ? [e] : els(e, 'm:oMath')) this.equation(m, base, put);
          break;
        case 'mc:AlternateContent': this.inline(this.pick(e), base, ctx, put); break;
        default:
      }
    }
  }

  pick(e: El): El {
    const c = els(e, 'mc:Choice').find((x) => find(x, 'wps:wsp') || find(x, 'pic:pic') || find(x, 'wpg:wgp'));
    return c ?? el(e, 'mc:Fallback') ?? el(e, 'mc:Choice') ?? { n: 'x', a: {}, c: [] };
  }

  equation(m: El, r: R, put: Put): void {
    const s = ommlToScript(m).replace(/\s+/g, ' ').trim();
    if (!s) return;
    const unit = (r.sz ?? 20) * 50;
    const tall = /\bover\b|matrix|sum|int\b|prod/.test(s) ? 2.4 : 1.2;
    const w = Math.round(Math.max(1, s.replace(/[{}"~^_]|\b(over|LEFT|RIGHT|sqrt|of)\b/g, '').replace(/[A-Za-z]{3,}/g, 'x').replace(/\s+/g, '').length) * unit * 0.6);
    put.obj(r, `<hp:equation id="${this.seq++}" zOrder="${this.z++}" numberingType="EQUATION" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" version="Equation Version 60" baseLine="${tall > 2 ? 66 : 85}" textColor="${r.co ?? '#000000'}" baseUnit="${unit}" lineMode="CHAR" font="HYhwpEQ"><hp:script>${esc(s)}</hp:script>${this.place({ w, h: Math.round(unit * tall), inline: true })}</hp:equation>`);
    put.size(r, 'x');
  }

  fieldKind(instr: string): { num?: string; url: string } {
    const s = instr.trim();
    const w = s.split(/\s+/)[0]?.toUpperCase();
    if (w === 'PAGE') return { num: 'PAGE', url: '' };
    if (w === 'NUMPAGES' || w === 'SECTIONPAGES') return { num: 'TOTAL_PAGE', url: '' };
    if (w === 'HYPERLINK') { const m = /^HYPERLINK\s+(?:"([^"]+)"|([^\s\\]\S*))/i.exec(s); return { url: m ? m[1] ?? m[2] : '' }; }
    return { url: '' };
  }

  autoNum(k: string): string {
    return `<hp:ctrl><hp:autoNum num="1" numType="${k}"><hp:autoNumFormat type="DIGIT" userChar="" prefixChar="" suffixChar="" supscript="0"/></hp:autoNum></hp:ctrl>`;
  }

  linkOpen(url: string): { open: string; close: string } {
    const id = this.seq++;
    const safe = /^(https?|mailto|ftp|tel):/i.test(url) ? url : '';
    if (!safe) return { open: '', close: '' };
    return {
      open: `<hp:ctrl><hp:fieldBegin id="${id}" type="HYPERLINK" name="" editable="0" dirty="1"><hp:parameters cnt="1" name=""><hp:stringParam name="Command">${esc(safe.replace(/([:;])/g, '\\$1'))};1;0;0;</hp:stringParam></hp:parameters></hp:fieldBegin></hp:ctrl>`,
      close: `<hp:ctrl><hp:fieldEnd beginIDRef="${id}"/></hp:ctrl>`,
    };
  }

  link(url: string, r: R, put: Put, body: () => void): void {
    const l = this.linkOpen(url);
    if (l.open) put.obj(r, l.open);
    body();
    if (l.close) put.obj(r, l.close);
  }

  runEl(e: El, base: R, ctx: Ctx, put: Put): void {
    const rp = el(e, 'w:rPr');
    let r: R = { ...base };
    for (const s of this.chain(el(rp, 'w:rStyle')?.a['w:val'])) r = { ...r, ...s.r };
    r = { ...r, ...this.rpr(rp) };
    const hint = el(rp, 'w:rFonts')?.a['w:ascii'] ?? '';
    const f = this.fields[this.fields.length - 1];
    const quiet = this.fields.some((x) => x.phase === 0 || (x.phase === 1 && x.kind === 'num'));
    const write = (raw: string): void => {
      if (r.hide || !raw) return;
      const s = r.caps ? raw.toUpperCase() : raw;
      put.size(r, s);
      put.text(r, esc(s));
    };
    for (const c of els(e)) {
      if (c.n === 'w:fldChar') {
        const t = c.a['w:fldCharType'];
        if (t === 'begin') {
          const box = find(c, 'w:checkBox');
          this.fields.push({ instr: '', phase: 0, kind: '', box: box ? ((onoff(box, 'w:checked') ?? onoff(box, 'w:default')) ? '☑' : '☐') : undefined });
        } else if (f && (t === 'separate' || t === 'end')) {
          if (f.phase === 0) {
            const k = this.fieldKind(f.instr);
            const l = this.linkOpen(k.url);
            const nested = this.fields.slice(0, -1).some((x) => x.phase === 0);
            f.phase = 1;
            if (k.num && !nested) { f.kind = 'num'; put.obj(r, this.autoNum(k.num)); put.size(r, '1'); } else if (l.open && !nested) { f.kind = l.close; put.obj(r, l.open); } else if (f.box) write(f.box);
          }
          if (t === 'end') { this.fields.pop(); if (f.kind && f.kind !== 'num') put.obj(r, f.kind); }
        }
        continue;
      }
      if (c.n === 'w:instrText') { if (f && f.phase === 0) f.instr += text(c); continue; }
      if (quiet && this.fields.length) continue;
      switch (c.n) {
        case 'w:t':
          if (/^(wingdings|symbol)/i.test(hint)) write([...text(c)].map((x) => symbolChar(x.codePointAt(0)!, hint)).join(''));
          else write(text(c).replace(/[\uf020-\uf0ff]/g, (x) => symbolChar(x.charCodeAt(0), r.fa ?? '')));
          break;
        case 'w:tab': case 'w:ptab': if (!r.hide) { put.size(r, ''); put.text(r, '<hp:tab width="0" leader="0" type="1"/>'); } break;
        case 'w:cr': put.text(r, '<hp:lineBreak/>'); break;
        case 'w:br': {
          const t = c.a['w:type'];
          if ((t === 'page' || t === 'column') && ctx.depth === 0) put.brk(t);
          else if (!t || t === 'textWrapping') put.text(r, '<hp:lineBreak/>');
          break;
        }
        case 'w:noBreakHyphen': write('-'); break;
        case 'w:softHyphen': write('\u00ad'); break;
        case 'w:pgNum': put.obj(r, this.autoNum('PAGE')); break;
        case 'w:sym': write(symbolChar(parseInt(c.a['w:char'] ?? '25AA', 16) || 0x25aa, c.a['w:font'] ?? '')); break;
        case 'w:ruby': this.inline(el(c, 'w:rubyBase') ?? c, base, ctx, put); this.notes.add('한자 위 토(덧말)'); break;
        case 'w:footnoteRef': case 'w:endnoteRef':
          if (ctx.note) put.obj(r, `<hp:ctrl><hp:autoNum num="${this.noteNo[ctx.note]}" numType="${ctx.note}"><hp:autoNumFormat type="DIGIT" userChar="" prefixChar="" suffixChar=")" supscript="0"/></hp:autoNum></hp:ctrl>`);
          break;
        case 'w:footnoteReference': case 'w:endnoteReference': {
          const kind = c.n === 'w:footnoteReference' ? 'FOOTNOTE' : 'ENDNOTE';
          const n = this.noteEls[kind].get(c.a['w:id']);
          if (!n || ctx.note) break;
          const tag = kind === 'FOOTNOTE' ? 'footNote' : 'endNote';
          const no = ++this.noteNo[kind];
          const save = this.fields;
          this.fields = [];
          const body = this.blocks(els(n), { rels: this.noteRels[kind], note: kind, width: ctx.width, depth: ctx.depth + 1 });
          this.fields = save;
          put.obj({ ...r, va: undefined }, `<hp:ctrl><hp:${tag} number="${no}" suffixChar="41" instId="${this.seq++}">${this.subList(body)}</hp:${tag}></hp:ctrl>`);
          break;
        }
        case 'w:drawing': this.drawing(c, r, ctx, put); break;
        case 'w:pict': case 'w:object': this.vml(c, r, ctx, put); break;
        case 'mc:AlternateContent': {
          const x = this.pick(c);
          this.runEl({ n: 'w:r', a: {}, c: [...(rp ? [rp] : []), ...els(x)] }, base, ctx, put);
          break;
        }
        default:
      }
    }
  }

  subList(body: string, v = 'TOP', dir = 'HORIZONTAL'): string {
    return `<hp:subList id="" textDirection="${dir}" lineWrap="BREAK" vertAlign="${v}" linkListIDRef="0" linkListNextIDRef="0" textWidth="0" textHeight="0" hasTextRef="0" hasNumRef="0">${body}</hp:subList>`;
  }

  empty(sz = 20, tiny = false): string {
    const br = this.breakNext;
    this.breakNext = '';
    this.lead = 0;
    const pid = this.paraPr(tiny ? { rule: 'exact', line: 20, widow: false } : {}, sz, 1);
    return `<hp:p id="${this.seq++}" paraPrIDRef="${pid}" styleIDRef="0" pageBreak="${br === 'page' ? 1 : 0}" columnBreak="${br === 'column' ? 1 : 0}" merged="0"><hp:run charPrIDRef="${this.charPr({ ...this.defR, sz })}"><hp:t></hp:t></hp:run></hp:p>`;
  }

  /** 표는 높이가 거의 없는 전용 문단에 붙인다 (쪽을 넘는 표도 나뉘어 보이게) */
  hold(obj: string): string {
    return this.empty(2, true).replace('<hp:t></hp:t>', `${obj}<hp:t></hp:t>`);
  }

  flat(items: El[]): El[] {
    const out: El[] = [];
    for (const e of items) {
      if (e.n === 'w:sdt') out.push(...this.flat(els(el(e, 'w:sdtContent'))));
      else if (e.n === 'w:customXml' || e.n === 'w:ins' || e.n === 'w:moveTo') out.push(...this.flat(els(e)));
      else if (e.n === 'mc:AlternateContent') out.push(...this.flat(els(this.pick(e))));
      else out.push(e);
    }
    return out;
  }

  blockList(items: El[], ctx: Ctx): string[] {
    const list = this.flat(items).filter((e) => ['w:p', 'w:tbl', 'm:oMathPara', 'm:oMath', 'w:altChunk'].includes(e.n));
    const sid = (e?: El): string | undefined => (e?.n === 'w:p' ? path(e, 'w:pPr', 'w:pStyle')?.a['w:val'] ?? this.defPara : undefined);
    const out: string[] = [];
    list.forEach((e, i) => {
      if (e.n === 'w:p') out.push(...this.para(e, ctx, { prev: sid(list[i - 1]), next: sid(list[i + 1]) }));
      else if (e.n === 'w:tbl') { const t = this.table(e, ctx); if (t) out.push(this.hold(t)); } else if (e.n === 'w:altChunk') this.notes.add('끼워 넣은 다른 문서');
      else out.push(...this.para({ n: 'w:p', a: {}, c: [e] }, ctx));
    });
    if (!out.length) out.push(this.empty());
    return out;
  }

  blocks(items: El[], ctx: Ctx): string { return this.blockList(items, ctx).join(''); }

  // ---------- 그림 · 도형 ----------

  place(o: { w: number; h: number; inline: boolean; x?: number; y?: number; hr?: string; vr?: string; ha?: string; va?: string; m?: number[]; flow?: boolean }): string {
    const m = o.m ?? [0, 0, 0, 0];
    return `<hp:sz width="${Math.max(1, Math.round(o.w))}" widthRelTo="ABSOLUTE" height="${Math.max(1, Math.round(o.h))}" heightRelTo="ABSOLUTE" protect="0"/><hp:pos treatAsChar="${o.inline ? 1 : 0}" affectLSpacing="0" flowWithText="${o.flow === false ? 0 : 1}" allowOverlap="${o.inline ? 0 : 1}" holdAnchorAndSO="0" vertRelTo="${o.vr ?? 'PARA'}" horzRelTo="${o.hr ?? 'PARA'}" vertAlign="${o.va ?? 'TOP'}" horzAlign="${o.ha ?? 'LEFT'}" vertOffset="${Math.round(o.y ?? 0)}" horzOffset="${Math.round(o.x ?? 0)}"/><hp:outMargin left="${m[0]}" right="${m[1]}" top="${m[2]}" bottom="${m[3]}"/>`;
  }

  frame(tag: string, w: number, h: number, o: { wrap?: string; rot?: number; fh?: boolean; fv?: boolean; attrs?: string; num?: string; px?: number; py?: number; group?: boolean }): string {
    w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
    const px = Math.round(o.px ?? 0), py = Math.round(o.py ?? 0);
    const a = ((o.rot ?? 0) * Math.PI) / 180;
    const c = Math.cos(a), s = Math.sin(a), cx = w / 2, cy = h / 2;
    const f = (n: number): string => String(+n.toFixed(6));
    const rot = o.rot ? `e1="${f(c)}" e2="${f(-s)}" e3="${f(cx - c * cx + s * cy)}" e4="${f(s)}" e5="${f(c)}" e6="${f(cy - s * cx - c * cy)}"` : 'e1="1" e2="0" e3="0" e4="0" e5="1" e6="0"';
    return `<hp:${tag} id="${this.seq++}" zOrder="${this.z++}" numberingType="${o.num ?? 'PICTURE'}" textWrap="${o.wrap ?? 'TOP_AND_BOTTOM'}" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" href="" groupLevel="${o.group ? 1 : 0}" instid="${this.seq++}"${o.attrs ?? ''}><hp:offset x="${px}" y="${py}"/><hp:orgSz width="${w}" height="${h}"/><hp:curSz width="${w}" height="${h}"/><hp:flip horizontal="${o.fh ? 1 : 0}" vertical="${o.fv ? 1 : 0}"/><hp:rotationInfo angle="${Math.round(o.rot ?? 0)}" centerX="${Math.round(w / 2)}" centerY="${Math.round(h / 2)}" rotateimage="1"/><hp:renderingInfo><hc:transMatrix e1="1" e2="0" e3="${px}" e4="0" e5="1" e6="${py}"/><hc:scaMatrix e1="1" e2="0" e3="0" e4="0" e5="1" e6="0"/><hc:rotMatrix ${rot}/></hp:renderingInfo>`;
  }

  bin(target: string): { id: string; w: number; h: number } | undefined {
    const d = this.files.get(target);
    if (!d || !d.length) return undefined;
    const s = imageSize(d);
    if (!s) { this.notes.add('일부 그림 형식'); return undefined; }
    let id = this.binOf.get(target);
    if (!id) {
      id = `image${this.bins.length + 1}`;
      const mime: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', tif: 'image/tiff', emf: 'image/x-emf', wmf: 'image/x-wmf' };
      this.bins.push({ id, name: `BinData/${id}.${s.ext}`, mime: mime[s.ext], data: d });
      this.binOf.set(target, id);
    }
    return { id, w: s.w, h: s.h };
  }

  pic(target: string | undefined, w: number, h: number, tail: string, o: Parameters<Reader['frame']>[3], crop: number[] = [0, 0, 0, 0]): string {
    const b = target ? this.bin(target) : undefined;
    if (!b) return '';
    w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
    const dw = b.w ? b.w * 75 : w, dh = b.h ? b.h * 75 : h;
    const c = crop.map((x) => Math.max(0, Math.min(0.99, x)));
    return `${this.frame('pic', w, h, { ...o, attrs: ' reverse="0"' })}<hp:imgRect><hc:pt0 x="0" y="0"/><hc:pt1 x="${w}" y="0"/><hc:pt2 x="${w}" y="${h}"/><hc:pt3 x="0" y="${h}"/></hp:imgRect><hp:imgClip left="${Math.round(dw * c[0])}" right="${Math.round(dw * (1 - c[2]))}" top="${Math.round(dh * c[1])}" bottom="${Math.round(dh * (1 - c[3]))}"/><hp:inMargin left="0" right="0" top="0" bottom="0"/><hp:imgDim dimwidth="${dw}" dimheight="${dh}"/><hc:img binaryItemIDRef="${b.id}" bright="0" contrast="0" effect="REAL_PIC" alpha="0"/>${tail}</hp:pic>`;
  }

  dmlColor(e: El | undefined): string | undefined {
    if (!e) return undefined;
    const c = el(e, 'a:srgbClr')?.a.val ?? el(e, 'a:sysClr')?.a.lastClr;
    if (c) return color(c);
    const s = el(e, 'a:schemeClr');
    if (!s) return undefined;
    if (!this.scheme) {
      this.scheme = {};
      const rel = [...readRels(this.files, this.main).values()].find((x) => x.type === 'theme');
      for (const x of els(find(rel ? this.xml(rel.target) : undefined, 'a:clrScheme'))) { const v = this.dmlColor(x); if (v) this.scheme[x.n.slice(2)] = v; }
    }
    const alias: Record<string, string> = { tx1: 'dk1', bg1: 'lt1', tx2: 'dk2', bg2: 'lt2' };
    let v = this.scheme[alias[s.a.val] ?? s.a.val] ?? '#000000';
    const mod = num(el(s, 'a:lumMod')?.a.val, 100000) / 100000;
    const add = num(el(s, 'a:lumOff')?.a.val, 0) / 100000;
    // 어둡게(shade) · 밝게(tint)는 빛의 세기로 섞는다
    const shade = num(el(s, 'a:shade')?.a.val, 100000) / 100000, tint = num(el(s, 'a:tint')?.a.val, 100000) / 100000;
    if (shade < 1 || tint < 1) v = `#${[1, 3, 5].map((i) => Math.round(255 * (((parseInt(v.slice(i, i + 2), 16) / 255) ** 2.2 * shade - 1) * tint + 1) ** (1 / 2.2)).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
    if (mod !== 1 || add) v = `#${[1, 3, 5].map((i) => Math.round(Math.max(0, Math.min(255, parseInt(v.slice(i, i + 2), 16) * mod + 255 * add))).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
    return v;
  }
  scheme?: Record<string, string>;

  /** 도형 하나(글상자 포함). tail 은 크기 · 위치 정보다. */
  shape(e: El, w: number, h: number, tail: string, o: Parameters<Reader['frame']>[3], ctx: Ctx): string {
    const sp = el(e, 'wps:spPr');
    const geom = el(sp, 'a:prstGeom')?.a.prst ?? 'rect';
    const ln = el(sp, 'a:ln');
    const st = el(e, 'wps:style');
    const noLine = el(ln, 'a:noFill') !== undefined || (!ln && !el(st, 'a:lnRef'));
    const lc = this.dmlColor(el(ln, 'a:solidFill')) ?? this.dmlColor(el(st, 'a:lnRef')) ?? '#000000';
    const lw = Math.max(10, Math.round(num(ln?.a.w, [9525, 6350, 12700, 19050][num(el(st, 'a:lnRef')?.a.idx)] ?? 9525) / EMU));
    const dash = el(ln, 'a:prstDash')?.a.val ?? 'solid';
    const line = `<hp:lineShape color="${lc}" width="${noLine ? 0 : lw}" style="${noLine ? 'NONE' : dash === 'solid' ? 'SOLID' : /dot/i.test(dash) && !/dash/i.test(dash) ? 'DOT' : 'DASH'}" endCap="FLAT" headStyle="${el(ln, 'a:headEnd')?.a.type && el(ln, 'a:headEnd')?.a.type !== 'none' ? 'ARROW' : 'NORMAL'}" tailStyle="${el(ln, 'a:tailEnd')?.a.type && el(ln, 'a:tailEnd')?.a.type !== 'none' ? 'ARROW' : 'NORMAL'}" headfill="1" tailfill="1" headSz="MEDIUM_MEDIUM" tailSz="MEDIUM_MEDIUM" outlineStyle="NORMAL" alpha="0"/>`;
    const grad = els(path(sp, 'a:gradFill', 'a:gsLst'), 'a:gs')[0];
    const bg = el(sp, 'a:noFill') ? undefined : this.dmlColor(el(sp, 'a:solidFill')) ?? this.dmlColor(grad) ?? (geom === 'line' ? undefined : this.dmlColor(el(st, 'a:fillRef')?.a.idx === '0' ? undefined : el(st, 'a:fillRef')));
    const brush = bg ? `<hc:fillBrush><hc:winBrush faceColor="${bg}" hatchColor="#000000" alpha="0"/></hc:fillBrush>` : '';
    const box = path(e, 'wps:txbx', 'w:txbxContent');
    const body = el(e, 'wps:bodyPr');
    return this.shapeXml(geom, w, h, line, brush, box, body?.a, tail, o, ctx, customPoints(el(sp, 'a:custGeom')));
  }

  shapeXml(geom: string, w: number, h: number, line: string, brush: string, box: El | undefined, b: Record<string, string> | undefined, tail: string, o: Parameters<Reader['frame']>[3], ctx: Ctx, custom?: Pts): string {
    w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
    if (/^(line|straightConnector1|bentConnector\d|curvedConnector\d)$/.test(geom)) {
      const p = [o.fh ? w : 0, o.fv ? h : 0, o.fh ? 0 : w, o.fv ? 0 : h];
      return `${this.frame('line', w, h, { ...o, fh: false, fv: false, attrs: ' isReverseHV="0"' })}${line}<hc:startPt x="${p[0]}" y="${p[1]}"/><hc:endPt x="${p[2]}" y="${p[3]}"/>${tail}</hp:line>`;
    }
    let draw = '';
    if (box) {
      const save = this.fields;
      this.fields = [];
      const br = this.breakNext;
      this.breakNext = '';
      const m = (k: string, d: number): number => Math.round(num(b?.[k], d) / EMU);
      const pad = [m('lIns', 91440), m('rIns', 91440), m('tIns', 45720), m('bIns', 45720)];
      // 화살표 · 세모 등은 글이 놓이는 안쪽 자리만큼 여백을 더한다
      const inset = /^(left|right|leftRight)Arrow$/.test(geom) ? [0, 0, 0.25, 0.25] : /^(up|down)Arrow$/.test(geom) ? [0.25, 0.25, 0, 0] : geom === 'triangle' ? [0.25, 0.25, 0.5, 0]
        : /^(diamond|flowChartDecision|star\d)$/.test(geom) ? [0.25, 0.25, 0.25, 0.25] : [0, 0, 0, 0];
      inset.forEach((v, i) => { pad[i] += Math.round(v * (i < 2 ? w : h)); });
      const inner = this.blocks(els(box), { rels: ctx.rels, width: Math.max(500, w - pad[0] - pad[1]), depth: ctx.depth + 1 });
      this.fields = save;
      this.breakNext = br;
      const anchor = b?.anchor === 'ctr' ? 'CENTER' : b?.anchor === 'b' ? 'BOTTOM' : 'TOP';
      draw = `<hp:drawText lastWidth="${w}" name="" editable="0">${this.subList(inner, anchor, /^(eaVert|vert)$/.test(b?.vert ?? '') ? 'VERTICAL' : 'HORIZONTAL')}<hp:textMargin left="${pad[0]}" right="${pad[1]}" top="${pad[2]}" bottom="${pad[3]}"/></hp:drawText>`;
    }
    if (geom === 'ellipse') {
      const cx = Math.round(w / 2), cy = Math.round(h / 2);
      return `${this.frame('ellipse', w, h, { ...o, attrs: ' intervalDirty="0" hasArcPr="0" arcType="NORMAL"' })}${line}${brush}${draw}<hc:center x="${cx}" y="${cy}"/><hc:ax1 x="${w}" y="${cy}"/><hc:ax2 x="${cx}" y="0"/><hc:start1 x="0" y="0"/><hc:end1 x="0" y="0"/><hc:start2 x="0" y="0"/><hc:end2 x="0" y="0"/>${tail}</hp:ellipse>`;
    }
    const pts = custom ?? presetPoints(geom, w, h);
    if (pts) {
      const all = [...pts, pts[0]];
      return `${this.frame('polygon', w, h, { ...o, attrs: '' })}${line}${brush}${draw}${all.map(([x, y]) => `<hc:pt x="${Math.round(x * w)}" y="${Math.round(y * h)}"/>`).join('')}${tail}</hp:polygon>`;
    }
    if (!/^(rect|roundRect|flowChartProcess|flowChartAlternateProcess|snip.*|round.*)$/.test(geom)) this.notes.add('일부 도형 모양(네모로 표시)');
    return `${this.frame('rect', w, h, { ...o, attrs: ` ratio="${/round|Alternate/.test(geom) ? 20 : 0}"` })}${line}${brush}${draw}<hc:pt0 x="0" y="0"/><hc:pt1 x="${w}" y="0"/><hc:pt2 x="${w}" y="${h}"/><hc:pt3 x="0" y="${h}"/>${tail}</hp:rect>`;
  }

  drawing(d: El, r: R, ctx: Ctx, put: Put): void {
    if (ctx.depth > 20) return;
    const a = el(d, 'wp:inline') ?? el(d, 'wp:anchor');
    if (!a || r.hide || el(a, 'wp:docPr')?.a.hidden === '1') return;
    const inline = a.n === 'wp:inline';
    const ext = el(a, 'wp:extent');
    const w = num(ext?.a.cx) / EMU, h = num(ext?.a.cy) / EMU;
    const g = path(a, 'a:graphic', 'a:graphicData');
    const o: Parameters<Reader['frame']>[3] = {};
    const pos: Parameters<Reader['place']>[0] = { w, h, inline };
    if (!inline) {
      const ph = el(a, 'wp:positionH'), pv = el(a, 'wp:positionV');
      const hrel: Record<string, string> = { page: 'PAPER', leftMargin: 'PAPER', margin: 'PAGE', column: 'COLUMN', character: 'PARA' };
      pos.hr = hrel[ph?.a.relativeFrom ?? 'column'] ?? 'PAGE';
      pos.vr = ({ page: 'PAPER', topMargin: 'PAPER', margin: 'PAGE' } as Record<string, string>)[pv?.a.relativeFrom ?? 'paragraph'] ?? 'PARA';
      pos.x = num(text(el(ph, 'wp:posOffset'))) / EMU;
      pos.y = num(text(el(pv, 'wp:posOffset'))) / EMU;
      pos.ha = ({ center: 'CENTER', right: 'RIGHT', inside: 'INSIDE', outside: 'OUTSIDE' } as Record<string, string>)[text(el(ph, 'wp:align')).trim()];
      pos.va = ({ center: 'CENTER', bottom: 'BOTTOM' } as Record<string, string>)[text(el(pv, 'wp:align')).trim()];
      if (el(a, 'wp:simplePos') && a.a.simplePos === '1') { pos.hr = 'PAPER'; pos.vr = 'PAPER'; pos.x = num(el(a, 'wp:simplePos')?.a.x) / EMU; pos.y = num(el(a, 'wp:simplePos')?.a.y) / EMU; }
      pos.m = ['distL', 'distR', 'distT', 'distB'].map((k) => Math.round(num(a.a[k]) / EMU));
      pos.flow = pos.vr === 'PARA';
      o.wrap = el(a, 'wp:wrapTopAndBottom') ? 'TOP_AND_BOTTOM' : el(a, 'wp:wrapNone') ? (a.a.behindDoc === '1' || a.a.behindDoc === 'true' ? 'BEHIND_TEXT' : 'IN_FRONT_OF_TEXT') : 'SQUARE';
    }
    const tail = this.place(pos);
    const xml = this.graphic(g, w, h, tail, o, ctx);
    if (xml) { put.obj(r, xml); if (inline) put.size(r, ''); }
    else if (find(g, 'c:chart') || (g?.a.uri ?? '').includes('chart')) this.notes.add('차트');
    else if ((g?.a.uri ?? '').includes('diagram')) this.notes.add('도식(다이어그램)');
  }

  xfrm(e: El | undefined): { rot: number; fh: boolean; fv: boolean; x: number; y: number; w: number; h: number } {
    return {
      rot: num(e?.a.rot) / 60000, fh: e?.a.flipH === '1' || e?.a.flipH === 'true', fv: e?.a.flipV === '1' || e?.a.flipV === 'true',
      x: num(el(e, 'a:off')?.a.x), y: num(el(e, 'a:off')?.a.y), w: num(el(e, 'a:ext')?.a.cx), h: num(el(e, 'a:ext')?.a.cy),
    };
  }

  graphic(g: El | undefined, w: number, h: number, tail: string, o: Parameters<Reader['frame']>[3], ctx: Ctx): string {
    const pic = el(g, 'pic:pic');
    if (pic) {
      const x = this.xfrm(path(pic, 'pic:spPr', 'a:xfrm'));
      return this.picture(pic, w, h, tail, { ...o, rot: x.rot, fh: x.fh, fv: x.fv }, ctx);
    }
    const wsp = el(g, 'wps:wsp');
    if (wsp) {
      const x = this.xfrm(path(wsp, 'wps:spPr', 'a:xfrm'));
      return this.shape(wsp, w, h, tail, { ...o, rot: x.rot, fh: x.fh, fv: x.fv }, ctx);
    }
    const grp = el(g, 'wpg:wgp');
    if (grp) {
      const kids = this.group(grp, w, h, 0, 0, ctx, 0);
      if (kids) return `${this.frame('container', w, h, o)}${kids}${tail}</hp:container>`;
    }
    return '';
  }

  picture(pic: El, w: number, h: number, tail: string, o: Parameters<Reader['frame']>[3], ctx: Ctx): string {
    const blip = path(pic, 'pic:blipFill', 'a:blip');
    const rel = ctx.rels.get(blip?.a['r:embed'] ?? '');
    const c = el(el(pic, 'pic:blipFill'), 'a:srcRect')?.a ?? {};
    return this.pic(rel && !rel.external ? rel.target : undefined, w, h, tail, o, [c.l, c.t, c.r, c.b].map((v) => num(v) / 100000));
  }

  group(g: El, w: number, h: number, ox: number, oy: number, ctx: Ctx, depth: number): string {
    if (depth > 10) return '';
    const t = path(g, 'wpg:grpSpPr', 'a:xfrm');
    const ch = el(t, 'a:chOff')?.a ?? {}, ce = el(t, 'a:chExt')?.a ?? {};
    const sx = num(ce.cx) ? w / num(ce.cx) : 1 / EMU, sy = num(ce.cy) ? h / num(ce.cy) : 1 / EMU;
    let out = '';
    for (const k of els(g)) {
      const pr = k.n === 'wps:wsp' ? 'wps:spPr' : k.n === 'pic:pic' ? 'pic:spPr' : k.n === 'wpg:grpSp' || k.n === 'wpg:wgp' ? 'wpg:grpSpPr' : '';
      if (!pr) continue;
      const x = this.xfrm(path(k, pr, 'a:xfrm'));
      const px = ox + (x.x - num(ch.x)) * sx, py = oy + (x.y - num(ch.y)) * sy, kw = x.w * sx, kh = x.h * sy;
      const o = { rot: x.rot, fh: x.fh, fv: x.fv, px, py, group: true };
      const tail = this.place({ w: kw, h: kh, inline: false, hr: 'PAPER', vr: 'PAPER', flow: false });
      if (k.n === 'wps:wsp') out += this.shape(k, kw, kh, tail, o, ctx);
      else if (k.n === 'pic:pic') out += this.picture(k, kw, kh, tail, o, ctx);
      else out += this.group(k, kw, kh, px, py, ctx, depth + 1);
    }
    return out;
  }

  /** 옛 방식 그림 · 글상자 (개체의 미리보기 그림 포함) */
  vml(e: El, r: R, ctx: Ctx, put: Put): void {
    if (r.hide || ctx.depth > 20) return;
    if (e.n === 'w:object') this.notes.add('끼워 넣은 개체(그림으로 표시)');
    const walk = (x: El): void => {
      for (const s of els(x)) {
        if (s.n === 'v:group') { walk(s); continue; }
        if (!/^v:(shape|rect|roundrect|oval|line)$/.test(s.n)) continue;
        const css: Record<string, string> = {};
        for (const kv of (s.a.style ?? '').split(';')) { const i = kv.indexOf(':'); if (i > 0) css[kv.slice(0, i).trim()] = kv.slice(i + 1).trim(); }
        const len = (v: string | undefined): number => { const m = /^(-?[\d.]+)(pt|in|cm|mm|px)?/.exec(v ?? ''); return m ? parseFloat(m[1]) * (({ pt: 100, in: 7200, cm: 2834.6, mm: 283.46, px: 75 } as Record<string, number>)[m[2] ?? 'px'] ?? 75) : 0; };
        const w = len(css.width), h = len(css.height);
        if (!w || !h || w > 200000 || h > 200000) continue;
        const inline = css.position !== 'absolute';
        const tail = this.place({ w, h, inline, x: len(css['margin-left'] ?? css.left), y: len(css['margin-top'] ?? css.top), hr: css['mso-position-horizontal-relative'] === 'page' ? 'PAPER' : 'COLUMN', vr: css['mso-position-vertical-relative'] === 'page' ? 'PAPER' : 'PARA', ha: css['mso-position-horizontal'] === 'center' ? 'CENTER' : css['mso-position-horizontal'] === 'right' ? 'RIGHT' : undefined });
        const o = { wrap: inline ? undefined : find(s, 'w10:wrap')?.a.type === 'square' ? 'SQUARE' : num(css['z-index']) < 0 ? 'BEHIND_TEXT' : find(s, 'w10:wrap')?.a.type === 'topAndBottom' ? 'TOP_AND_BOTTOM' : 'IN_FRONT_OF_TEXT' };
        const img = el(s, 'v:imagedata');
        if (img) {
          const rel = ctx.rels.get(img.a['r:id'] ?? img.a['o:relid'] ?? '');
          const crop = ['cropleft', 'croptop', 'cropright', 'cropbottom'].map((k) => { const v = img.a[k]; return !v ? 0 : v.endsWith('f') ? num(v) / 65536 : num(v); });
          put.obj(r, this.pic(rel && !rel.external ? rel.target : undefined, w, h, tail, o, crop));
          continue;
        }
        const hex = (v: string | undefined): string | undefined => (v && /^#[0-9a-f]{6}/i.test(v) ? v.slice(0, 7).toUpperCase() : v && /^#[0-9a-f]{3}\b/i.test(v) ? `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`.toUpperCase() : undefined);
        const no = (v: string | undefined): boolean => v === 'f' || v === 'false';
        const box = path(s, 'v:textbox', 'w:txbxContent');
        if (!box && s.n === 'v:shape') continue;
        const line = `<hp:lineShape color="${hex(s.a.strokecolor) ?? '#000000'}" width="33" style="${no(s.a.stroked) ? 'NONE' : 'SOLID'}" endCap="FLAT" headStyle="NORMAL" tailStyle="NORMAL" headfill="1" tailfill="1" headSz="MEDIUM_MEDIUM" tailSz="MEDIUM_MEDIUM" outlineStyle="NORMAL" alpha="0"/>`;
        const brush = no(s.a.filled) || s.n === 'v:line' ? '' : `<hc:fillBrush><hc:winBrush faceColor="${hex(s.a.fillcolor) ?? '#FFFFFF'}" hatchColor="#000000" alpha="0"/></hc:fillBrush>`;
        put.obj(r, this.shapeXml(s.n === 'v:oval' ? 'ellipse' : s.n === 'v:roundrect' ? 'roundRect' : s.n === 'v:line' ? 'line' : 'rect', w, h, line, brush, box, undefined, tail, o, ctx));
      }
    };
    walk(e);
  }

  // ---------- 표 ----------

  table(t: El, ctx: Ctx): string {
    if (ctx.depth > 30) { this.notes.add('너무 깊게 겹친 표'); return ''; }
    const pr = el(t, 'w:tblPr');
    const chain = this.chain(el(pr, 'w:tblStyle')?.a['w:val'] ?? this.defTable).filter((s) => s.type === 'table');
    const look = el(pr, 'w:tblLook')?.a;
    const bits = parseInt(look?.['w:val'] ?? '04A0', 16);
    const flag = (n: string, bit: number, inv = false): boolean => { const v = look?.[`w:${n}`]; const y = v !== undefined ? !off(v) : (bits & bit) !== 0; return inv ? !y : y; };
    const use = { firstRow: flag('firstRow', 0x20), lastRow: flag('lastRow', 0x40), firstCol: flag('firstColumn', 0x80), lastCol: flag('lastColumn', 0x100), h: flag('noHBand', 0x200, true), v: flag('noVBand', 0x400, true) };
    const names = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'];
    const mar = { left: 108, right: 108, top: 0, bottom: 0 };
    let sb: Record<string, Bd | null> = {};
    let sp: P = {}, sr: R = {}, band = 1, bandV = 1;
    const cond = new Map<string, El[]>();
    const margins = (e: El | undefined, m: typeof mar): void => {
      for (const k of ['left', 'right', 'top', 'bottom'] as const) {
        const x = el(e, `w:${k}`) ?? el(e, k === 'left' ? 'w:start' : k === 'right' ? 'w:end' : '-');
        if (x && x.a['w:type'] !== 'nil') m[k] = Math.max(0, tw(x.a['w:w']));
      }
    };
    for (const s of chain) {
      const q = el(s.e, 'w:tblPr');
      sb = { ...sb, ...borders(el(q, 'w:tblBorders'), names) };
      margins(el(q, 'w:tblCellMar'), mar);
      band = num(el(q, 'w:tblStyleRowBandSize')?.a['w:val'], band) || 1;
      bandV = num(el(q, 'w:tblStyleColBandSize')?.a['w:val'], bandV) || 1;
      sp = this.mergeP(sp, s.p);
      sr = { ...sr, ...s.r };
      const base = el(s.e, 'w:tcPr');
      if (base) cond.set('wholeTable', [...(cond.get('wholeTable') ?? []), { n: 'x', a: {}, c: [base] }]);
      for (const c of els(s.e, 'w:tblStylePr')) { const k = c.a['w:type'] ?? ''; cond.set(k, [...(cond.get(k) ?? []), c]); }
    }
    const tb = borders(el(pr, 'w:tblBorders'), names) ?? {};
    margins(el(pr, 'w:tblCellMar'), mar);

    interface Cell { r: number; c: number; cs: number; rs: number; tc: El; row: El }
    const rows: El[] = [];
    for (const x of this.flat(els(t))) if (x.n === 'w:tr' && !path(x, 'w:trPr', 'w:del')) rows.push(x);
    if (!rows.length) return '';
    const W = els(el(t, 'w:tblGrid'), 'w:gridCol').map((g) => Math.max(0, tw(g.a['w:w'])));
    const cells: Cell[] = [];
    const used = new Set<string>();
    let cols = 0;
    const hints = new Map<number, number>();
    rows.forEach((row, r) => {
      const trp = el(row, 'w:trPr');
      let c = Math.min(60, num(el(trp, 'w:gridBefore')?.a['w:val']));
      let last: Cell | undefined;
      for (const tc of this.flat(els(row))) {
        if (tc.n !== 'w:tc') continue;
        const tp = el(tc, 'w:tcPr');
        const cs = Math.max(1, Math.min(200, num(el(tp, 'w:gridSpan')?.a['w:val'], 1)));
        const vm = el(tp, 'w:vMerge'), hm = el(tp, 'w:hMerge');
        if (hm && hm.a['w:val'] !== 'restart' && last) { for (let k = 0; k < cs; k++) used.add(`${r},${c + k}`); last.cs += cs; c += cs; continue; }
        const w = el(tp, 'w:tcW');
        if (w && cs === 1 && (w.a['w:type'] ?? 'dxa') === 'dxa') hints.set(c, Math.max(hints.get(c) ?? 0, tw(w.a['w:w'])));
        const up = vm && vm.a['w:val'] !== 'restart' ? cells.find((x) => x.c === c && x.cs === cs && x.r + x.rs === r) : undefined;
        for (let k = 0; k < cs; k++) used.add(`${r},${c + k}`);
        if (up) { up.rs++; last = undefined; } else { last = { r, c, cs, rs: 1, tc, row }; cells.push(last); }
        c += cs;
      }
      cols = Math.max(cols, c + Math.min(60, num(el(trp, 'w:gridAfter')?.a['w:val'])));
    });
    if (!cols) return '';
    const sum = (): number => { let s = 0; for (let i = 0; i < cols; i++) s += W[i] ?? 0; return s; };
    if (W.length < cols || !sum() || W.slice(0, cols).some((x) => x < 20)) {
      const free = ctx.width / 5;
      for (let i = 0; i < cols; i++) if (!W[i] || W[i] < 20) W[i] = hints.get(i) ?? Math.max(200, Math.round(free / cols));
      const s = sum();
      if (s > free * 1.3) for (let i = 0; i < cols; i++) W[i] = Math.max(20, Math.round((W[i] * free) / s));
    }
    const span = (c: number, n: number): number => { let s = 0; for (let i = c; i < c + n && i < cols; i++) s += W[i] * 5; return s; };
    const heights = rows.map((row) => { const h = path(row, 'w:trPr', 'w:trHeight'); return h ? Math.max(0, tw(h.a['w:val'])) * 5 : 0; });
    const min = Math.round((mar.top + mar.bottom) * 5 + 300);

    const least = rows.map(() => min);
    // .docx의 줄 높이에는 칸의 위아래 여백이 들어 있지 않다
    const pads = rows.map(() => 0);
    const byRow: string[][] = rows.map(() => []);
    const at: number[][] = rows.map(() => []);
    for (const x of cells) {
      const tp = el(x.tc, 'w:tcPr');
      const kinds: Array<[string, boolean, boolean, boolean, boolean]> = [['wholeTable', x.r === 0, x.r + x.rs === rows.length, x.c === 0, x.c + x.cs >= cols]];
      const hr = x.r - (use.firstRow ? 1 : 0), vc = x.c - (use.firstCol ? 1 : 0);
      if (use.v && vc >= 0) kinds.push([Math.floor(vc / bandV) % 2 ? 'band2Vert' : 'band1Vert', x.r === 0, x.r + x.rs === rows.length, true, true]);
      if (use.h && hr >= 0) kinds.push([Math.floor(hr / band) % 2 ? 'band2Horz' : 'band1Horz', true, true, x.c === 0, x.c + x.cs >= cols]);
      if (use.firstCol && x.c === 0) kinds.push(['firstCol', x.r === 0, x.r + x.rs === rows.length, true, true]);
      if (use.lastCol && x.c + x.cs >= cols) kinds.push(['lastCol', x.r === 0, x.r + x.rs === rows.length, true, true]);
      if (use.firstRow && x.r === 0) kinds.push(['firstRow', true, true, x.c === 0, x.c + x.cs >= cols]);
      if (use.lastRow && x.r + x.rs === rows.length && rows.length > 1) kinds.push(['lastRow', true, true, x.c === 0, x.c + x.cs >= cols]);
      if (use.firstRow && use.firstCol && x.r === 0 && x.c === 0) kinds.push(['nwCell', true, true, true, true]);
      if (use.firstRow && use.lastCol && x.r === 0 && x.c + x.cs >= cols) kinds.push(['neCell', true, true, true, true]);
      const e: { t?: Bd | null; b?: Bd | null; l?: Bd | null; r?: Bd | null } = {};
      const edge = (b: Record<string, Bd | null>, T: boolean, B: boolean, L: boolean, Rr: boolean): void => {
        const set = (k: 't' | 'b' | 'l' | 'r', v: Bd | null | undefined): void => { if (v !== undefined) e[k] = v; };
        set('t', T ? b.top : b.insideH); set('b', B ? b.bottom : b.insideH); set('l', L ? b.left : b.insideV); set('r', Rr ? b.right : b.insideV);
      };
      const [, T, B, L, Rr] = kinds[0];
      edge(sb, T, B, L, Rr);
      let bg: string | undefined;
      let cp = sp, cr = sr;
      for (const [k, a, b, c, d] of kinds) {
        for (const q of cond.get(k) ?? []) {
          const tcp = el(q, 'w:tcPr');
          edge(borders(path(q, 'w:tblPr', 'w:tblBorders'), names) ?? {}, a, b, c, d);
          edge(borders(el(tcp, 'w:tcBorders'), names) ?? {}, a, b, c, d);
          bg = shade(el(tcp, 'w:shd')) ?? bg;
          if (k !== 'wholeTable') { cp = this.mergeP(cp, this.ppr(el(q, 'w:pPr'))); cr = { ...cr, ...this.rpr(el(q, 'w:rPr')) }; }
        }
      }
      edge(tb, T, B, L, Rr);
      const ex = borders(path(x.row, 'w:tblPrEx', 'w:tblBorders'), names);
      if (ex) edge(ex, T, B, L, Rr);
      const own = borders(el(tp, 'w:tcBorders'), names) ?? {};
      for (const [k, n] of [['t', 'top'], ['b', 'bottom'], ['l', 'left'], ['r', 'right']] as const) if (own[n] !== undefined) e[k] = own[n];
      bg = shade(el(tp, 'w:shd')) ?? shade(el(pr, 'w:shd')) ?? bg;
      const m = { ...mar };
      margins(el(tp, 'w:tcMar'), m);
      const w = span(x.c, x.cs);
      const save = this.breakNext;
      this.breakNext = '';
      this.lead = 0;
      const tall = this.tall;
      this.tall = 0;
      const body = this.blocks(els(x.tc), { rels: ctx.rels, tr: cr, tp: cp, note: ctx.note, width: Math.max(500, w - (m.left + m.right) * 5), depth: ctx.depth + 1 });
      this.breakNext = save;
      // 이 편집기는 칸의 마지막 줄 아래 간격을 빼므로 그만큼 위아래 여백으로 나눠 준다
      const lead = Math.round(this.lead / 2);
      pads[x.r] = Math.max(pads[x.r], (m.top + m.bottom) * 5);
      if (x.rs === 1) least[x.r] = Math.max(least[x.r], Math.min(60000, this.tall) + (m.top + m.bottom) * 5);
      this.tall = tall;
      const va = el(tp, 'w:vAlign')?.a['w:val'];
      const vert = /^(tbRl|btLr|tbRlV|rl|lr)/.test(el(tp, 'w:textDirection')?.a['w:val'] ?? '');
      const hd = onoff(el(x.row, 'w:trPr'), 'w:tblHeader') ? 1 : 0;
      byRow[x.r].push(`<hp:tc name="" header="${hd}" hasMargin="1" protect="0" editable="0" dirty="0" borderFillIDRef="${this.fill(e, bg)}">${this.subList(body, va === 'center' ? 'CENTER' : va === 'bottom' ? 'BOTTOM' : 'TOP', vert ? 'VERTICAL' : 'HORIZONTAL')}<hp:cellAddr colAddr="${x.c}" rowAddr="${x.r}"/><hp:cellSpan colSpan="${x.cs}" rowSpan="${x.rs}"/><hp:cellSz width="${w}" height="\u0001${x.r},${x.rs}\u0001"/><hp:cellMargin left="${m.left * 5}" right="${m.right * 5}" top="${m.top * 5 + lead}" bottom="${m.bottom * 5 + lead}"/></hp:tc>`);
      at[x.r].push(x.c);
    }
    // 줄마다 칸 수가 다르면 빈 자리를 테두리 없는 칸으로 채운다
    rows.forEach((_, r) => {
      for (let c = 0; c < cols; c++) {
        if (used.has(`${r},${c}`)) continue;
        let n = 1;
        while (c + n < cols && !used.has(`${r},${c + n}`)) n++;
        byRow[r].push(`<hp:tc name="" header="0" hasMargin="0" protect="0" editable="0" dirty="0" borderFillIDRef="${this.fill({})}">${this.subList(this.empty(2, true))}<hp:cellAddr colAddr="${c}" rowAddr="${r}"/><hp:cellSpan colSpan="${n}" rowSpan="1"/><hp:cellSz width="${span(c, n)}" height="\u0001${r},1\u0001"/><hp:cellMargin left="0" right="0" top="0" bottom="0"/></hp:tc>`);
        at[r].push(c);
        c += n - 1;
      }
    });
    // 줄 높이: 정해진 값과 내용이 한 줄씩일 때의 높이 가운데 큰 쪽
    const tallRow = heights.map((v, r) => Math.round(Math.max(v ? v + pads[r] : 0, least[r])));
    const total = tallRow.reduce((a, b) => a + b, 0);
    const fit = (q: string): string => q.replace(/\u0001(\d+),(\d+)\u0001/g, (_, r: string, n: string) => String(tallRow.slice(+r, +r + +n).reduce((a, b) => a + b, 0)));
    const fl = el(pr, 'w:tblpPr');
    const jc = fl?.a['w:tblpXSpec'] ?? el(pr, 'w:jc')?.a['w:val'];
    const ha = jc === 'center' ? 'CENTER' : jc === 'right' || jc === 'end' ? 'RIGHT' : 'LEFT';
    const ind = el(pr, 'w:tblInd');
    let x = ind && ind.a['w:type'] !== 'pct' ? tw(ind.a['w:w']) : 0;
    if (this.compat < 15 && !ctx.tp) x -= mar.left;
    if (fl && !fl.a['w:tblpXSpec']) x = tw(fl.a['w:tblpX']);
    const hr = fl?.a['w:horzAnchor'] === 'page' ? 'PAPER' : fl?.a['w:horzAnchor'] === 'margin' ? 'PAGE' : ctx.depth ? 'PARA' : 'COLUMN';
    const repeat = rows.some((q) => onoff(el(q, 'w:trPr'), 'w:tblHeader'));
    const order = (r: number): string => at[r].map((c, i) => [c, byRow[r][i]] as const).sort((a, b) => a[0] - b[0]).map((q) => q[1]).join('');
    return `<hp:tbl id="${this.seq++}" zOrder="${this.z++}" numberingType="TABLE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" pageBreak="CELL" repeatHeader="${repeat ? 1 : 0}" rowCnt="${rows.length}" colCnt="${cols}" cellSpacing="0" borderFillIDRef="${this.fill({})}" noAdjust="0">${
      this.place({ w: span(0, cols), h: total, inline: false, hr, ha, x: ha === 'LEFT' ? x * 5 : 0 })}<hp:inMargin left="${mar.left * 5}" right="${mar.right * 5}" top="${mar.top * 5}" bottom="${mar.bottom * 5}"/>${rows.map((_, r) => `<hp:tr>${fit(order(r))}</hp:tr>`).join('')}</hp:tbl>`;
  }

  // ---------- 구역 · 전체 ----------

  sections(): string[] {
    const body = el(this.xml(this.main), 'w:body');
    if (!body) throw new Error('.docx 문서의 본문을 찾지 못했습니다.');
    const rels = readRels(this.files, this.main);
    const groups: Array<{ items: El[]; pr: El | undefined }> = [];
    let items: El[] = [];
    for (const e of this.flat(els(body))) {
      if (e.n === 'w:sectPr') { groups.push({ items, pr: e }); items = []; continue; }
      const s = e.n === 'w:p' ? path(e, 'w:pPr', 'w:sectPr') : undefined;
      if (s) {
        const blank = !els(e).some((x) => x.n !== 'w:pPr');
        if (!blank || !items.length) items.push(e);
        groups.push({ items, pr: s });
        items = [];
      } else items.push(e);
    }
    if (items.length || !groups.length) groups.push({ items, pr: undefined });
    const last = groups[groups.length - 1];
    if (groups.length > 1 && !last.items.length) groups.pop();

    // 기본 모양을 0번으로 먼저 만들고, 쓰인 모양(스타일) 목록을 만든다
    this.fill({});
    const base = this.chain(this.defPara).reduce<R>((a, s) => ({ ...a, ...s.r }), { ...this.defR });
    this.charPr(base);
    const paras = [...this.styles.values()].filter((s) => s.type === 'paragraph').sort((a, b) => Number(b.dflt) - Number(a.dflt)).slice(0, 250);
    paras.forEach((s, i) => this.styleIds.set(s.id, i));

    const sections: string[] = [];
    let cur: string[] = [];
    let prev: El | undefined;
    const held: Record<string, El | undefined> = {};
    const same = (a: El | undefined, b: El | undefined): boolean => JSON.stringify([el(a, 'w:pgSz')?.a, el(a, 'w:pgMar')?.a]) === JSON.stringify([el(b, 'w:pgSz')?.a, el(b, 'w:pgMar')?.a]);
    const colPr = (s: El | undefined): string => {
      const c = el(s, 'w:cols');
      const n = Math.max(1, Math.min(20, num(c?.a['w:num'], 1)));
      const kids = els(c, 'w:col');
      if (n > 1 && c && off(c.a['w:equalWidth']) && kids.length >= n) {
        return `<hp:ctrl><hp:colPr id="" type="NEWSPAPER" layout="LEFT" colCount="${n}" sameSz="0" sameGap="0">${kids.slice(0, n).map((k) => `<hp:colSz width="${tw(k.a['w:w']) * 5}" gap="${tw(k.a['w:space']) * 5}"/>`).join('')}</hp:colPr></hp:ctrl>`;
      }
      return `<hp:ctrl><hp:colPr id="" type="NEWSPAPER" layout="LEFT" colCount="${n}" sameSz="1" sameGap="${n > 1 ? tw(c?.a['w:space'], 720) * 5 : 0}"/></hp:ctrl>`;
    };
    for (const g of groups) {
      const s = g.pr;
      const sz = el(s, 'w:pgSz')?.a ?? {};
      const mg = el(s, 'w:pgMar')?.a ?? {};
      const w = Math.max(1000, tw(sz['w:w'], 11906)) * 5, h = Math.max(1000, tw(sz['w:h'], 16838)) * 5;
      const top = Math.abs(tw(mg['w:top'], 1701)) * 5, bot = Math.abs(tw(mg['w:bottom'], 1440)) * 5;
      const head = Math.min(top, tw(mg['w:header'], 851) * 5), foot = Math.min(bot, tw(mg['w:footer'], 992) * 5);
      const left = tw(mg['w:left'], 1440) * 5, right = tw(mg['w:right'], 1440) * 5, gut = tw(mg['w:gutter'], 0) * 5;
      const gr = el(s, 'w:docGrid')?.a ?? {};
      this.pitch = /^(lines|linesAndChars|snapToChars)$/.test(gr['w:type'] ?? '') ? tw(gr['w:linePitch'], 0) : 0;
      const ncol = Math.max(1, num(el(s, 'w:cols')?.a['w:num'], 1));
      const width = (w - left - right - gut - (ncol - 1) * tw(el(s, 'w:cols')?.a['w:space'], 720) * 5) / ncol;
      const joined = cur.length > 0 && el(s, 'w:type')?.a['w:val'] === 'continuous' && same(prev, s);
      const list = this.blockList(g.items, { rels, width, depth: 0 });
      if (joined) {
        if (colPr(prev) !== colPr(s)) list[0] = this.inject(list[0], colPr(s));
        cur.push(...list);
        prev = s;
        continue;
      }
      if (cur.length) { sections.push(cur.join('')); cur = []; }
      this.breakNext = '';
      const titlePg = onoff(s, 'w:titlePg') ?? false;
      let hf = '';
      for (const kind of ['header', 'footer'] as const) {
        for (const ref of els(s, `w:${kind}Reference`)) held[`${kind}-${ref.a['w:type'] ?? 'default'}`] = ref;
        const write = (type: string, apply: string): void => {
          const ref = held[`${kind}-${type}`];
          const rel = ref ? rels.get(ref.a['r:id']) : undefined;
          const x = rel ? this.xml(rel.target) : undefined;
          if (!rel || !x) return;
          const pitch = this.pitch;
          const b = this.blocks(els(x), { rels: readRels(this.files, rel.target), width: w - left - right, depth: 1 });
          this.pitch = pitch;
          this.fields = [];
          hf += `<hp:ctrl><hp:${kind} id="${this.seq++}" applyPageType="${apply}">${this.subList(b, kind === 'footer' ? 'BOTTOM' : 'TOP').replace('textWidth="0" textHeight="0"', `textWidth="${w - left - right}" textHeight="${Math.max(0, kind === 'header' ? top - head : bot - foot)}"`)}</hp:${kind}></hp:ctrl>`;
        };
        if (this.evenOdd) { write('even', 'EVEN'); write('default', 'ODD'); } else write('default', 'BOTH');
        if (titlePg) {
          const f = held[`${kind}-first`];
          const rel = f ? rels.get(f.a['r:id']) : undefined;
          const x = rel ? this.xml(rel.target) : undefined;
          if (x && (text(x).trim() || find(x, 'w:drawing') || find(x, 'w:pict'))) this.notes.add('첫 쪽에만 다르게 넣은 머리말 · 꼬리말');
        }
      }
      const land = w > h;
      const start = el(s, 'w:pgNumType')?.a['w:start'];
      const pb = borders(el(s, 'w:pgBorders'), ['top', 'left', 'bottom', 'right']);
      const pbf = pb ? this.fill({ l: pb.left, r: pb.right, t: pb.top, b: pb.bottom }) : 1;
      const t0 = titlePg ? 1 : 0;
      const kind = el(s, 'w:type')?.a['w:val'];
      const sec = `<hp:secPr id="" textDirection="HORIZONTAL" spaceColumns="1134" tabStop="4000" tabStopVal="4000" tabStopUnit="HWPUNIT" outlineShapeIDRef="0" memoShapeIDRef="0" textVerticalWidthHead="0" masterPageCnt="0"><hp:grid lineGrid="0" charGrid="0" wonggojiFormat="0"/><hp:startNum pageStartsOn="${kind === 'evenPage' ? 'EVEN' : kind === 'oddPage' ? 'ODD' : 'BOTH'}" page="${start !== undefined ? Math.max(1, num(start, 1)) : 0}" pic="0" tbl="0" equation="0"/><hp:visibility hideFirstHeader="${t0}" hideFirstFooter="${t0}" hideFirstMasterPage="0" border="SHOW_ALL" fill="SHOW_ALL" hideFirstPageNum="0" hideFirstEmptyLine="0" showLineNumber="0"/><hp:lineNumberShape restartType="0" countBy="0" distance="0" startNumber="0"/><hp:pagePr landscape="${land ? 'NARROWLY' : 'WIDELY'}" width="${land ? h : w}" height="${land ? w : h}" gutterType="LEFT_ONLY"><hp:margin header="${top - head}" footer="${bot - foot}" gutter="${gut}" left="${left}" right="${right}" top="${head}" bottom="${foot}"/></hp:pagePr>${
        this.notePr('footNotePr', 'EACH_COLUMN', -1)}${this.notePr('endNotePr', 'END_OF_DOCUMENT', 14692344)}${['BOTH', 'EVEN', 'ODD'].map((k) => `<hp:pageBorderFill type="${k}" borderFillIDRef="${pbf}" textBorder="PAPER" headerInside="0" footerInside="0" fillArea="PAPER"><hp:offset left="1417" right="1417" top="1417" bottom="1417"/></hp:pageBorderFill>`).join('')}</hp:secPr>`;
      list[0] = this.inject(list[0], sec + colPr(s) + hf);
      cur = list;
      prev = s;
    }
    sections.push(cur.join(''));

    const styleXml = paras.map((s, i) => {
      let p = this.defP, r = this.defR;
      for (const x of this.chain(s.id)) { p = this.mergeP(p, x.p); r = { ...r, ...x.r }; }
      const nx = s.next ? this.styleIds.get(s.next) : undefined;
      return `<hh:style id="${i}" type="PARA" name="${esc(i === 0 && /^normal$/i.test(s.name) ? '바탕글' : s.name)}" engName="${esc(s.name)}" paraPrIDRef="${this.paraPr({ ...p, numId: undefined }, r.sz ?? 20, lineFactor(r.fe ?? r.fa ?? '', true))}" charPrIDRef="${this.charPr(r)}" nextStyleIDRef="${nx ?? i}" langID="1042" lockForm="0"/>`;
    });
    this.styleXml = styleXml.length ? styleXml : [`<hh:style id="0" type="PARA" name="바탕글" engName="Normal" paraPrIDRef="${this.paraPr({}, 20, 1.3)}" charPrIDRef="0" nextStyleIDRef="0" langID="1042" lockForm="0"/>`];
    return sections;
  }
  styleXml: string[] = [];

  notePr(tag: string, place: string, len: number): string {
    return `<hp:${tag}><hp:autoNumFormat type="DIGIT" userChar="" prefixChar="" suffixChar=")" supscript="0"/><hp:noteLine length="${len}" type="SOLID" width="0.12 mm" color="#000000"/><hp:noteSpacing betweenNotes="283" belowLine="567" aboveLine="850"/><hp:numbering type="CONTINUOUS" newNum="1"/><hp:placement place="${place}" beneathText="0"/></hp:${tag}>`;
  }

  inject(p: string, s: string): string {
    const i = p.indexOf('>') + 1;
    const c = /charPrIDRef="(\d+)"/.exec(p)?.[1] ?? '0';
    return `${p.slice(0, i)}<hp:run charPrIDRef="${c}">${s}</hp:run>${p.slice(i)}`;
  }

  async build(): Promise<ReadResult> {
    this.load();
    const secs = this.sections();
    const ns = ['app:ha', 'paragraph:hp', 'section:hs', 'core:hc', 'head:hh', 'history:hhs', 'master-page:hm'].map((x) => { const [a, b] = x.split(':'); return `xmlns:${b}="http://www.hancom.co.kr/hwpml/2011/${a}"`; }).join(' ')
      + ' xmlns:hp10="http://www.hancom.co.kr/hwpml/2016/paragraph" xmlns:hpf="http://www.hancom.co.kr/schema/2011/hpf" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:opf="http://www.idpf.org/2007/opf/" xmlns:hwpunitchar="http://www.hancom.co.kr/hwpml/2016/HwpUnitChar" xmlns:config="urn:oasis:names:tc:opendocument:xmlns:config:1.0"';
    const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>';
    const list = (tag: string, one: string, m: Map<string, number>, wrap: (k: string, i: number) => string): string => (m.size ? `<hh:${tag} itemCnt="${m.size}">${[...m].map(([k, i]) => wrap(k, i)).join('')}</hh:${tag}>` : one);
    const fonts = this.fonts.map((f, i) => `<hh:font id="${i}" face="${esc(f)}" type="TTF" isEmbedded="0"><hh:typeInfo familyType="FCAT_GOTHIC" weight="6" proportion="4" contrast="0" strokeVariation="1" armStyle="1" letterform="1" midline="1" xHeight="1"/></hh:font>`).join('');
    const langs = ['HANGUL', 'LATIN', 'HANJA', 'JAPANESE', 'OTHER', 'SYMBOL', 'USER'];
    const header = `${X}<hh:head ${ns} version="1.2" secCnt="${secs.length}"><hh:beginNum page="1" footnote="1" endnote="1" pic="1" tbl="1" equation="1"/><hh:refList><hh:fontfaces itemCnt="7">${langs.map((l) => `<hh:fontface lang="${l}" fontCnt="${this.fonts.length}">${fonts}</hh:fontface>`).join('')}</hh:fontfaces>${
      list('borderFills', '', this.fillIds, (k, i) => `<hh:borderFill id="${i}" threeD="0" shadow="0" centerLine="NONE" breakCellSeparateLine="0"><hh:slash type="NONE" Crooked="0" isCounter="0"/><hh:backSlash type="NONE" Crooked="0" isCounter="0"/>${k}</hh:borderFill>`)}${
      list('charProperties', '', this.charIds, (k, i) => `<hh:charPr id="${i}" ${k}</hh:charPr>`)}${
      list('tabProperties', '', this.tabIds, (k, i) => `<hh:tabPr id="${i}" ${k}`)}${
      this.numXml.length ? `<hh:numberings itemCnt="${this.numXml.length}">${this.numXml.join('')}</hh:numberings>` : ''}${
      list('bullets', '', this.bulIds, (k, i) => `<hh:bullet id="${i}" ${k} numFormat="DIGIT" charPrIDRef="4294967295" checkable="0"/></hh:bullet>`)}${
      list('paraProperties', '', this.paraIds, (k, i) => `<hh:paraPr id="${i}" ${k}</hh:paraPr>`)}<hh:styles itemCnt="${this.styleXml.length}">${this.styleXml.join('')}</hh:styles></hh:refList><hh:compatibleDocument targetProgram="HWP201X"><hh:layoutCompatibility/></hh:compatibleDocument><hh:docOption><hh:linkinfo path="" pageInherit="0" footnoteInherit="0"/></hh:docOption></hh:head>`;
    const title = text(find(this.xml('docProps/core.xml'), 'dc:title') ?? find(this.xml('docProps/core.xml'), 'title')).trim();
    const item = (id: string, href: string, mime: string, more = ''): string => `<opf:item id="${id}" href="${href}" media-type="${mime}"${more}/>`;
    const hpf = `${X}<opf:package ${ns} version="" unique-identifier="" id=""><opf:metadata>${title ? `<opf:title>${esc(title)}</opf:title>` : '<opf:title/>'}<opf:language>ko</opf:language></opf:metadata><opf:manifest>${item('header', 'Contents/header.xml', 'application/xml')}${
      secs.map((_, i) => item(`section${i}`, `Contents/section${i}.xml`, 'application/xml')).join('')}${item('settings', 'settings.xml', 'application/xml')}${
      this.bins.map((b) => item(b.id, b.name, b.mime, ' isEmbeded="1"')).join('')}</opf:manifest><opf:spine><opf:itemref idref="header" linear="yes"/>${secs.map((_, i) => `<opf:itemref idref="section${i}" linear="yes"/>`).join('')}</opf:spine></opf:package>`;
    const bytes = await zip([
      ['mimetype', 'application/hwp+zip'],
      ['version.xml', `${X}<hv:HCFVersion xmlns:hv="http://www.hancom.co.kr/hwpml/2011/version" tagetApplication="WORDPROCESSOR" major="5" minor="1" micro="0" buildNumber="1" os="1" xmlVersion="1.5" application="MochiDoc" appVersion="1"/>`],
      ['Contents/header.xml', header],
      ...secs.map((s, i): [string, string] => [`Contents/section${i}.xml`, `${X}<hs:sec ${ns}>${s}</hs:sec>`]),
      ...this.bins.map((b): [string, Uint8Array] => [b.name, b.data]),
      ['settings.xml', `${X}<ha:HWPApplicationSetting xmlns:ha="http://www.hancom.co.kr/hwpml/2011/app"><ha:CaretPosition listIDRef="0" paraIDRef="0" pos="0"/></ha:HWPApplicationSetting>`],
      ['Contents/content.hpf', hpf],
      ['META-INF/container.xml', `${X}<ocf:container xmlns:ocf="urn:oasis:names:tc:opendocument:xmlns:container" xmlns:hpf="http://www.hancom.co.kr/schema/2011/hpf"><ocf:rootfiles><ocf:rootfile full-path="Contents/content.hpf" media-type="application/hwpml-package+xml"/></ocf:rootfiles></ocf:container>`],
      ['META-INF/manifest.xml', `${X}<odf:manifest xmlns:odf="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0"/>`],
    ], ['mimetype']);
    return { bytes, notes: [...this.notes] };
  }
}
