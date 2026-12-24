// 편집기가 내보낸 .hwpx 묶음을 .docx 문서로 옮긴다.
import { unzip, zip, type Files } from './zip.ts';
import { el, els, esc, find, num, parseXml, path, text, type El } from './xml.ts';
import { imageSize, isEast, lineFactor, NUMFMT, symbolChar } from './common.ts';
import { scriptToOmml } from './equation.ts';

export interface WriteResult { bytes: Uint8Array; notes: string[] }

type Props = Map<string, string>;
interface Block { k: 'p' | 't'; ppr: Props; mark: string; body: string; text: boolean }
interface Rels { items: string[]; links: Map<string, string> }
interface Ctx { rels: Rels; width: number; note?: string; depth: number }
interface Sect { blocks: Block[]; sec: El | undefined; col: El | undefined; cont: boolean; hf: Array<{ kind: string; type: string; e: El }>; pageNum?: El; hide?: El; start?: string; old?: Array<{ kind: string; type: string; e: El }> }

const EMU = 127;
const RORD = ['rFonts', 'b', 'bCs', 'i', 'iCs', 'strike', 'dstrike', 'outline', 'shadow', 'emboss', 'imprint', 'color', 'spacing', 'w', 'position', 'sz', 'szCs', 'u', 'shd', 'vertAlign'];
const PORD = ['pStyle', 'keepNext', 'keepLines', 'pageBreakBefore', 'widowControl', 'numPr', 'pBdr', 'shd', 'tabs', 'wordWrap', 'autoSpaceDE', 'autoSpaceDN', 'spacing', 'ind', 'jc', 'outlineLvl'];
const join = (p: Props, ord: string[]): string => ord.map((k) => p.get(k) ?? '').join('');
const diff = (p: Props, base: Props | undefined): Props => (base ? new Map([...p].filter(([k, v]) => base.get(k) !== v)) : p);
const hex = (s: string | undefined): string | undefined => (s && /^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(s) ? s.slice(-6).toUpperCase() : undefined);
const twp = (v: number): number => Math.round(v / 5);

const NSX = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape" xmlns:wpg="http://schemas.microsoft.com/office/word/2010/wordprocessingGroup"';
const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

export async function hwpxToDocx(data: Uint8Array): Promise<WriteResult> {
  return new Writer(await unzip(data)).build();
}

class Writer {
  files: Files;
  notes = new Set<string>();
  faces = new Map<string, Map<string, string>>();
  chars = new Map<string, El>();
  paras = new Map<string, El>();
  fills = new Map<string, El>();
  tabs = new Map<string, El>();
  numberings = new Map<string, El>();
  bullets = new Map<string, El>();
  styles: Array<{ id: string; name: string; ppr: Props; rpr: Props; para: string; char: string; ol?: number }> = [];
  styleOf = new Map<string, number>();
  rprs = new Map<string, Props>();
  bins = new Map<string, string>();
  media = new Map<string, string>();
  parts: Array<[string, string | Uint8Array]> = [];
  types: string[] = [];
  exts = new Set<string>();
  nums = new Map<string, { id: number; e: El; bullet: boolean; suff: Map<number, string>; sz: Map<number, number> }>();
  foot: string[] = [];
  end: string[] = [];
  seq = 1;
  outline = '1';
  linkOpen = false;

  constructor(files: Files) { this.files = files; }

  // ---------- 모양 읽기 ----------

  load(): string[] {
    const xml = (n: string): El => { const d = this.files.get(n); if (!d) throw new Error('문서를 옮길 자료가 없습니다.'); return parseXml(d); };
    const h = el(xml('Contents/header.xml'), 'hh:refList');
    for (const f of els(el(h, 'hh:fontfaces'), 'hh:fontface')) this.faces.set(f.a.lang, new Map(els(f, 'hh:font').map((x) => [x.a.id, x.a.face])));
    const put = (m: Map<string, El>, a: string, b: string): void => { for (const x of els(el(h, a), b)) m.set(x.a.id, x); };
    put(this.fills, 'hh:borderFills', 'hh:borderFill'); put(this.chars, 'hh:charProperties', 'hh:charPr'); put(this.paras, 'hh:paraProperties', 'hh:paraPr');
    put(this.tabs, 'hh:tabProperties', 'hh:tabPr'); put(this.numberings, 'hh:numberings', 'hh:numbering'); put(this.bullets, 'hh:bullets', 'hh:bullet');
    const used = new Set<string>();
    for (const s of els(el(h, 'hh:styles'), 'hh:style')) {
      if (s.a.type === 'CHAR') continue;
      const i = this.styles.length;
      const m = /^(?:개요|제목|heading|outline)\s*(\d)$/i.exec(s.a.name) ?? /^(?:heading|outline)\s*(\d)$/i.exec(s.a.engName ?? '');
      let name = i === 0 ? 'Normal' : m ? `heading ${m[1]}` : s.a.name || s.a.engName || `스타일 ${i}`;
      while (used.has(name.toLowerCase())) name += ' ';
      name = name.trimEnd() === name ? name : `${name.trim()} (${i})`;
      used.add(name.toLowerCase());
      this.styleOf.set(s.a.id, i);
      this.styles.push({ id: i === 0 ? 'Normal' : m ? `Heading${m[1]}_${i}` : `S${i}`, name, para: s.a.paraPrIDRef, char: s.a.charPrIDRef, ppr: new Map(), rpr: new Map(), ol: m ? +m[1] - 1 : undefined });
    }
    if (!this.styles.length) this.styles.push({ id: 'Normal', name: 'Normal', para: '0', char: '0', ppr: new Map(), rpr: new Map() });
    for (const s of this.styles) {
      s.rpr = this.rpr(s.char);
      s.ppr = this.ppr(s.para, this.size(s.char), this.factor(s.char, '가'), false, 42000, s.ol);
    }
    const pkg = xml('Contents/content.hpf');
    const secs: string[] = [];
    const items = new Map(els(el(pkg, 'opf:manifest'), 'opf:item').map((x) => [x.a.id, x.a.href]));
    for (const [id, href] of items) if (href.toLowerCase().startsWith('bindata/')) this.bins.set(id, href);
    for (const r of els(el(pkg, 'opf:spine'), 'opf:itemref')) { const f = items.get(r.a.idref); if (f && /section\d+\.xml$/i.test(f)) secs.push(f); }
    return secs.length ? secs : [...this.files.keys()].filter((k) => /section\d+\.xml$/i.test(k)).sort((a, b) => num(/\d+/.exec(a)?.[0]) - num(/\d+/.exec(b)?.[0]));
  }

  size(c: string): number { return num(this.chars.get(c)?.a.height, 1000); }
  face(c: string, east: boolean): string {
    const r = el(this.chars.get(c), 'hh:fontRef')?.a ?? {};
    return this.faces.get(east ? 'HANGUL' : 'LATIN')?.get(east ? r.hangul : r.latin) ?? '맑은 고딕';
  }
  factor(c: string, s: string): number { const e = isEast(s); return lineFactor(this.face(c, e), e); }

  rpr(id: string): Props {
    const hit = this.rprs.get(id);
    if (hit) return hit;
    const e = this.chars.get(id);
    const p: Props = new Map();
    const A = (n: string): Record<string, string> => el(e, `hh:${n}`)?.a ?? {};
    const lat = esc(this.face(id, false)), han = esc(this.face(id, true));
    p.set('rFonts', `<w:rFonts w:ascii="${lat}" w:eastAsia="${han}" w:hAnsi="${lat}" w:cs="${lat}"/>`);
    const bold = !!el(e, 'hh:bold'), ital = !!el(e, 'hh:italic');
    p.set('b', bold ? '<w:b/>' : '<w:b w:val="0"/>'); p.set('bCs', bold ? '<w:bCs/>' : '<w:bCs w:val="0"/>');
    p.set('i', ital ? '<w:i/>' : '<w:i w:val="0"/>'); p.set('iCs', ital ? '<w:iCs/>' : '<w:iCs w:val="0"/>');
    const st = A('strikeout').shape ?? 'NONE';
    if (st !== 'NONE' && st !== '3D') p.set(st.startsWith('DOUBLE') ? 'dstrike' : 'strike', st.startsWith('DOUBLE') ? '<w:dstrike/>' : '<w:strike/>');
    else p.set('strike', '<w:strike w:val="0"/>');
    if ((A('outline').type ?? 'NONE') !== 'NONE') p.set('outline', '<w:outline/>');
    if ((A('shadow').type ?? 'NONE') !== 'NONE') p.set('shadow', '<w:shadow/>');
    if (el(e, 'hh:emboss')) p.set('emboss', '<w:emboss/>');
    if (el(e, 'hh:engrave')) p.set('imprint', '<w:imprint/>');
    const c = hex(e?.a.textColor) ?? '000000';
    p.set('color', `<w:color w:val="${c === '000000' ? 'auto' : c}"/>`);
    const rel = num(A('relSz').hangul, 100) / 100;
    const sz = Math.max(2, Math.round((this.size(id) * rel) / 50));
    p.set('spacing', `<w:spacing w:val="${Math.round((num(A('spacing').hangul) / 100) * sz * 10)}"/>`);
    p.set('w', `<w:w w:val="${Math.max(1, Math.min(600, Math.round(num(A('ratio').hangul, 100))))}"/>`);
    p.set('position', `<w:position w:val="${Math.round((-num(A('offset').hangul) / 100) * sz)}"/>`);
    p.set('sz', `<w:sz w:val="${sz}"/>`); p.set('szCs', `<w:szCs w:val="${sz}"/>`);
    const u = A('underline');
    const ul: Record<string, string> = { DASH: 'dash', DOT: 'dotted', DASH_DOT: 'dotDash', DASH_DOT_DOT: 'dotDotDash', LONG_DASH: 'dashLong', DOUBLE_SLIM: 'double', WAVE: 'wave', DOUBLE_WAVE: 'wavyDouble' };
    const uc = hex(u.color);
    p.set('u', u.type && u.type !== 'NONE' ? `<w:u w:val="${ul[u.shape] ?? 'single'}"${uc && uc !== c ? ` w:color="${uc}"` : ''}/>` : '<w:u w:val="none"/>');
    const bg = hex(e?.a.shadeColor);
    p.set('shd', bg ? `<w:shd w:val="clear" w:color="auto" w:fill="${bg}"/>` : '<w:shd w:val="clear" w:color="auto" w:fill="auto"/>');
    p.set('vertAlign', `<w:vertAlign w:val="${el(e, 'hh:supscript') ? 'superscript' : el(e, 'hh:subscript') ? 'subscript' : 'baseline'}"/>`);
    this.rprs.set(id, p);
    return p;
  }

  bd(n: string, e: El | undefined, sp = 0): string {
    const t = e?.a.type ?? 'NONE';
    if (!e || t === 'NONE') return `<w:${n} w:val="nil"/>`;
    const m: Record<string, string> = { DASH: 'dotted', DOT: 'dashed', DASH_DOT: 'dotDash', DASH_DOT_DOT: 'dotDotDash', LONG_DASH: 'dashed', CIRCLE: 'dotted', DOUBLE_SLIM: 'double', SLIM_THICK: 'thinThickSmallGap', THICK_SLIM: 'thickThinSmallGap', SLIM_THICK_SLIM: 'triple', WAVE: 'wave', DOUBLE_WAVE: 'doubleWave' };
    return `<w:${n} w:val="${m[t] ?? 'single'}" w:sz="${Math.max(2, Math.min(96, Math.round((num(e.a.width, 0.12) / 0.3528) * 8)))}" w:space="${sp}" w:color="${hex(e.a.color) ?? '000000'}"/>`;
  }
  bg(id: string | undefined): string | undefined {
    const b = el(this.fills.get(id ?? ''), 'hc:fillBrush');
    const g = el(el(b, 'hc:gradation'), 'hc:color')?.a.value;
    if (el(b, 'hc:imgBrush')) this.notes.add('배경에 깔린 그림');
    return hex(el(b, 'hc:winBrush')?.a.faceColor) ?? hex(g);
  }

  /** 문단 간격 값. 내보낸 자료는 1배(case)와 2배(default) 두 벌을 가진다. */
  margin(e: El | undefined): { m: Record<string, number>; ls: { type: string; v: number } } {
    const sw = els(e, 'hp:switch').find((x) => find(x, 'hh:margin'));
    const box = el(sw, 'hp:case') ?? el(sw, 'hp:default') ?? e;
    const k = sw && !el(sw, 'hp:case') ? 0.5 : 1;
    const g = (n: string): number => num(path(box, 'hh:margin', `hc:${n}`)?.a.value) * k * (path(box, 'hh:margin', `hc:${n}`)?.a.unit === 'CHAR' ? 0.5 : 1);
    const l = el(box, 'hh:lineSpacing')?.a ?? {};
    const t = l.type ?? 'PERCENT';
    return { m: { intent: g('intent'), left: g('left'), right: g('right'), prev: g('prev'), next: g('next') }, ls: { type: t, v: num(l.value, 160) * (t === 'PERCENT' ? 1 : k) } };
  }

  /** 마지막 줄 아래에 남는 간격 (표 칸 여백을 맞출 때 쓴다) */
  lead(para: string, sz: number): number {
    const { ls } = this.margin(this.paras.get(para));
    return Math.max(0, ls.type === 'PERCENT' ? ((ls.v - 100) * sz) / 100 : ls.type === 'BETWEEN_LINES' ? ls.v : ls.v - sz);
  }

  spacing(id: string, sz: number, factor: number, obj: boolean): string {
    const { m, ls } = this.margin(this.paras.get(id));
    let line = 240, rule = 'auto';
    if (ls.type === 'PERCENT') {
      const auto = (240 * ls.v) / 100 / factor;
      if (obj) { rule = 'atLeast'; line = Math.min(ls.v, 130) * sz / 500; if (ls.v < 100) { rule = 'auto'; line = 240; } } else {
        line = auto;
        for (const s of [240, 259, 276, 278, 360, 480]) if (Math.abs(auto - s) < s * 0.012) line = s;
      }
    } else if (ls.type === 'FIXED') { rule = obj ? 'atLeast' : 'exact'; line = ls.v / 5; } else if (ls.type === 'BETWEEN_LINES') { rule = 'atLeast'; line = (sz + ls.v) / 5; } else { rule = 'atLeast'; line = ls.v / 5; }
    return `<w:spacing w:before="${twp(m.prev)}" w:after="${twp(m.next)}" w:line="${Math.max(1, Math.min(31680, Math.round(line)))}" w:lineRule="${rule}"/>`;
  }

  ppr(id: string, sz: number, factor: number, obj: boolean, width: number, ol?: number, rightTab?: string): Props {
    const e = this.paras.get(id);
    const p: Props = new Map();
    const { m } = this.margin(e);
    const br = el(e, 'hh:breakSetting')?.a ?? {};
    const on = (n: string, v: string | undefined): void => { p.set(n, v === '1' ? `<w:${n}/>` : `<w:${n} w:val="0"/>`); };
    on('keepNext', br.keepWithNext); on('keepLines', br.keepLines); on('pageBreakBefore', br.pageBreakBefore); on('widowControl', br.widowOrphan);
    p.set('wordWrap', br.breakNonLatinWord === 'BREAK_WORD' ? '<w:wordWrap/>' : '<w:wordWrap w:val="0"/>');
    const sp = el(e, 'hh:autoSpacing')?.a ?? {};
    on('autoSpaceDE', sp.eAsianEng); on('autoSpaceDN', sp.eAsianNum);
    const hd = el(e, 'hh:heading')?.a ?? {};
    const n = hd.type && hd.type !== 'NONE' ? this.number(hd, id, sz) : undefined;
    p.set('numPr', n ?? '<w:numPr><w:numId w:val="0"/></w:numPr>');
    const bo = el(e, 'hh:border')?.a ?? {};
    const f = this.fills.get(bo.borderFillIDRef ?? '');
    const sides = (['top', 'left', 'bottom', 'right'] as const).map((s) => [s, el(f, `hh:${s}Border`)] as const).filter(([, b]) => b && b.a.type !== 'NONE');
    if (sides.length) p.set('pBdr', `<w:pBdr>${sides.map(([s, b]) => this.bd(s, b, Math.min(31, Math.round(num(bo[`offset${s[0].toUpperCase()}${s.slice(1)}`]) / 100)))).join('')}</w:pBdr>`);
    const bg = this.bg(bo.borderFillIDRef);
    p.set('shd', `<w:shd w:val="clear" w:color="auto" w:fill="${bg ?? 'auto'}"/>`);
    const t = this.tabs.get(e?.a.tabPrIDRef ?? '');
    const stops = els(t).map((s) => (s.n === 'hp:switch' ? { t: find(el(s, 'hp:case') ?? s, 'hh:tabItem'), k: el(s, 'hp:case') ? 1 : 0.5 } : { t: s.n === 'hh:tabItem' ? s : undefined, k: 0.5 })).filter((s) => s.t)
      .map((s) => ({ pos: twp(num(s.t!.a.pos) * s.k), val: ({ RIGHT: 'right', CENTER: 'center', DECIMAL: 'decimal' } as Record<string, string>)[s.t!.a.type] ?? 'left', ld: ({ DOT: 'dot', DASH: 'hyphen', SOLID: 'underscore' } as Record<string, string>)[s.t!.a.leader] }));
    if (rightTab && !stops.some((s) => s.val === 'right')) stops.push({ pos: twp(width - m.right), val: 'right', ld: rightTab });
    if (stops.length) p.set('tabs', `<w:tabs>${stops.sort((a, b) => a.pos - b.pos).map((s) => `<w:tab w:val="${s.val}"${s.ld ? ` w:leader="${s.ld}"` : ''} w:pos="${Math.min(31680, s.pos)}"/>`).join('')}</w:tabs>`);
    p.set('spacing', this.spacing(id, sz, factor, obj));
    const hang = m.intent < 0;
    p.set('ind', `<w:ind w:left="${twp(m.left - Math.min(0, m.intent))}" w:right="${twp(m.right)}" ${hang ? `w:hanging="${twp(-m.intent)}"` : `w:firstLine="${twp(m.intent)}"`}/>`);
    const a = el(e, 'hh:align')?.a.horizontal ?? 'JUSTIFY';
    p.set('jc', `<w:jc w:val="${({ CENTER: 'center', RIGHT: 'right', LEFT: 'left', DISTRIBUTE: 'distribute', DISTRIBUTE_SPACE: 'distribute' } as Record<string, string>)[a] ?? 'both'}"/>`);
    const lv = hd.type === 'OUTLINE' ? num(hd.level) : ol;
    if (lv !== undefined) p.set('outlineLvl', `<w:outlineLvl w:val="${Math.min(8, lv)}"/>`);
    return p;
  }

  number(h: Record<string, string>, para: string, sz: number): string | undefined {
    const bullet = h.type === 'BULLET';
    const id = h.type === 'OUTLINE' ? (this.numberings.has(this.outline) ? this.outline : '') : h.idRef;
    const e = bullet ? this.bullets.get(id) : this.numberings.get(id);
    if (!e) return undefined;
    const key = `${bullet ? 'b' : 'n'}${id}`;
    let n = this.nums.get(key);
    if (!n) { n = { id: this.nums.size + 1, e, bullet, suff: new Map(), sz: new Map() }; this.nums.set(key, n); }
    const lv = Math.min(8, num(h.level));
    if (!n.suff.has(lv)) { n.suff.set(lv, -this.margin(this.paras.get(para)).m.intent > sz * 0.9 ? 'tab' : 'space'); n.sz.set(lv, sz); }
    return `<w:numPr><w:ilvl w:val="${lv}"/><w:numId w:val="${n.id}"/></w:numPr>`;
  }

  // ---------- 본문 ----------

  t(s: string): string { return s ? `<w:t xml:space="preserve">${esc(s)}</w:t>` : ''; }

  run(c: string, inner: string, style: number, more?: Record<string, string>): string {
    if (!inner) return '';
    let p = this.rpr(c);
    if (more) { p = new Map(p); for (const [k, v] of Object.entries(more)) p.set(k, v); }
    const d = diff(p, this.styles[style]?.rpr);
    return `<w:r>${d.size ? `<w:rPr>${join(d, RORD)}</w:rPr>` : ''}${inner}</w:r>`;
  }

  field(instr: string, shown: string, c: string, style: number): string {
    return `${this.run(c, '<w:fldChar w:fldCharType="begin"/>', style)}${this.run(c, `<w:instrText xml:space="preserve"> ${instr} </w:instrText>`, style)}${this.run(c, '<w:fldChar w:fldCharType="separate"/>', style)}${this.run(c, this.t(shown), style)}${this.run(c, '<w:fldChar w:fldCharType="end"/>', style)}`;
  }

  /** 문단 하나 → 문단과 표 묶음 */
  para(p: El, ctx: Ctx, sect?: Sect): Block[] {
    const out: Block[] = [];
    const style = this.styleOf.get(p.a.styleIDRef) ?? 0;
    const pid = p.a.paraPrIDRef;
    let body = '';
    let max = 0;
    let factor = 0;
    let obj = false;
    let seen = false;
    let rightTab: string | undefined;
    let pen: string | undefined;
    let first = '';
    let tables = false;
    let brk = p.a.pageBreak === '1';
    let link = false;
    const early: Block[] = [];
    const width = ctx.width;
    const flush = (force: boolean): void => {
      if (link) { body += '</w:hyperlink>'; link = false; }
      if (!body && !force) return;
      const c = first || els(p, 'hp:run')[0]?.a.charPrIDRef || '0';
      if (!max) { max = this.size(c); factor = this.factor(c, '가'); }
      const ppr = new Map(diff(this.ppr(pid, max, factor || 1.3, obj, width, this.styles[style]?.ol, rightTab), this.styles[style]?.ppr));
      if (style) ppr.set('pStyle', `<w:pStyle w:val="${this.styles[style].id}"/>`);
      if (this.styles[style]?.ppr.has('pBdr') && !el(this.paras.get(pid), 'hh:border')) ppr.set('pBdr', '');
      if (brk) { ppr.set('pageBreakBefore', '<w:pageBreakBefore/>'); brk = false; }
      const d = diff(this.rpr(c), this.styles[style]?.rpr);
      out.push({ k: 'p', ppr, mark: d.size ? `<w:rPr>${join(d, RORD)}</w:rPr>` : '', body, text: seen });
      body = ''; max = 0; factor = 0; obj = false; seen = false;
    };
    const measure = (c: string, s: string): void => { const sz = this.size(c); if (sz >= max) { max = sz; factor = Math.max(factor, this.factor(c, s)); } first ||= c; };
    if (p.a.columnBreak === '1') body += '<w:r><w:br w:type="column"/></w:r>';
    for (const r of els(p, 'hp:run')) {
      const c = r.a.charPrIDRef ?? '0';
      for (const x of els(r)) {
        switch (x.n) {
          case 'hp:t': {
            let inner = '';
            const put = (s: string): void => { if (s) { inner += s; seen = true; } };
            const cut = (): void => { body += this.run(c, inner, style, pen ? { shd: `<w:shd w:val="clear" w:color="auto" w:fill="${pen}"/>` } : undefined); inner = ''; };
            for (const q of x.c) {
              if (typeof q === 'string') {
                const s = q.replace(/[\uf000-\uf0ff]/g, (ch) => symbolChar(ch.charCodeAt(0), 'Wingdings'));
                measure(c, s);
                put(this.t(s));
              } else if (q.n === 'hp:tab') { measure(c, ''); if (num(q.a.type) === 2) rightTab ??= num(q.a.leader) ? 'dot' : 'none'; put('<w:tab/>'); } else if (q.n === 'hp:lineBreak') { measure(c, ''); put('<w:br/>'); } else if (q.n === 'hp:nbSpace') put(this.t('\u00a0'));
              else if (q.n === 'hp:fwSpace') put(this.t('\u2007'));
              else if (q.n === 'hp:hyphen') put(this.t('-'));
              else if (q.n === 'hp:markpenBegin') { cut(); pen = hex(q.a.color) ?? 'FFFF00'; } else if (q.n === 'hp:markpenEnd') { cut(); pen = undefined; } else if (q.n === 'hp:insertBegin' || q.n === 'hp:deleteBegin') this.notes.add('변경 내용 추적');
            }
            cut();
            break;
          }
          case 'hp:ctrl':
            for (const q of els(x)) {
              if (q.n === 'hp:fieldBegin') {
                if (q.a.type === 'MEMO') this.notes.add('메모');
                if (q.a.type !== 'HYPERLINK') continue;
                const cmd = text(els(el(q, 'hp:parameters')).find((s) => s.a.name === 'Command'));
                const url = (/^((?:\\.|[^\\;])*)/.exec(cmd)?.[1] ?? '').replace(/\\(.)/g, '$1').trim();
                if (/^(https?|mailto|ftp|tel):/i.test(url)) {
                  if (link) body += '</w:hyperlink>';
                  body += `<w:hyperlink r:id="${this.rel(ctx.rels, 'hyperlink', url, true)}" w:history="1">`;
                  link = true;
                }
              } else if (q.n === 'hp:fieldEnd') { if (link) { body += '</w:hyperlink>'; link = false; } } else if (q.n === 'hp:footNote' || q.n === 'hp:endNote') { body += this.noteRef(q, c, style); seen = true; } else if (q.n === 'hp:autoNum') {
                const k = q.a.numType;
                measure(c, '1');
                if (k === 'PAGE') body += this.field('PAGE', q.a.num || '1', c, style);
                else if (k === 'TOTAL_PAGE') body += this.field('NUMPAGES', q.a.num || '1', c, style);
                else if ((k === 'FOOTNOTE' || k === 'ENDNOTE') && ctx.note) body += this.run(c, `<w:${ctx.note}Ref/>`, style, { vertAlign: '<w:vertAlign w:val="superscript"/>' });
                else body += this.field(`SEQ ${({ TABLE: '표', PICTURE: '그림', FIGURE: '그림', EQUATION: '수식' } as Record<string, string>)[k] ?? '번호'} \\* ARABIC`, q.a.num || '1', c, style);
                seen = true;
              } else if (sect && (q.n === 'hp:header' || q.n === 'hp:footer')) sect.hf.push({ kind: q.n.slice(3), type: q.a.applyPageType ?? 'BOTH', e: q });
              else if (sect && q.n === 'hp:pageNum') sect.pageNum = q;
              else if (sect && q.n === 'hp:pageHiding') { if (sect.blocks.length === 0) sect.hide = q; } else if (sect && q.n === 'hp:newNum' && q.a.numType === 'PAGE') { if (sect.blocks.length === 0) sect.start = q.a.num; } else if (q.n === 'hp:hiddenComment') this.notes.add('숨은 설명');
            }
            break;
          case 'hp:tbl': {
            const pos = el(x, 'hp:pos')?.a ?? {};
            const tac = pos.treatAsChar === '1';
            const m = this.margin(this.paras.get(pid)).m;
            const al = tac ? el(this.paras.get(pid), 'hh:align')?.a.horizontal : pos.horzAlign;
            const blocks = this.table(x, ctx, al === 'CENTER' ? 'center' : al === 'RIGHT' ? 'right' : 'left', tac ? m.left + Math.max(0, m.intent) : num(pos.horzOffset) > 2 ** 31 ? num(pos.horzOffset) - 2 ** 32 : num(pos.horzOffset));
            if (tac || num(pos.vertOffset) > 1500) { flush(false); out.push(...blocks); } else early.push(...blocks);
            tables = tables || tac;
            break;
          }
          case 'hp:equation': {
            const s = text(el(x, 'hp:script')).trim();
            if (s) { try { body += scriptToOmml(s); } catch { body += this.run(c, this.t(s), style); } seen = true; measure(c, 'x'); }
            break;
          }
          case 'hp:secPr': break;
          case 'hp:checkBtn': case 'hp:radioBtn': case 'hp:edit': case 'hp:comboBox': case 'hp:btn': {
            // 입력 양식은 보이는 그대로 글자로 옮긴다
            const on = /^(CHECKED|1|true)$/i.test(x.a.value ?? '');
            const mark = x.n === 'hp:checkBtn' ? (on ? '☑ ' : '☐ ') : x.n === 'hp:radioBtn' ? (on ? '◉ ' : '○ ') : '';
            const s = mark + (x.n === 'hp:edit' ? text(el(x, 'hp:text')) : x.n === 'hp:comboBox' ? x.a.selectedValue ?? '' : (x.a.captionText ?? x.a.caption ?? '').replace(/&&/g, '&'));
            const fc = el(x, 'hp:formCharPr')?.a.charPrIDRef;
            const cc = fc && this.chars.has(fc) ? fc : c;
            if (s) {
              // 상자 너비보다 길면 장평을 줄여 줄이 넘어가지 않게 한다
              let n = 0;
              for (const ch of s) n += isEast(ch) || ch === '☐' || ch === '☑' ? 1 : 0.52;
              const fit = Math.floor((num(el(x, 'hp:sz')?.a.width) / Math.max(1, n * this.size(cc))) * 92);
              measure(cc, s);
              body += this.run(cc, this.t(s), style, fit > 0 && fit < 100 ? { w: `<w:w w:val="${Math.max(60, fit)}"/>` } : undefined);
              seen = true;
            }
            this.notes.add('입력 양식(글자로 저장)');
            break;
          }
          default: {
            const d = this.object(x, ctx);
            if (d.xml) {
              measure(c, '');
              body += this.run(c, d.xml, style);
              seen = true;
              if (d.inline) obj = true;
            }
            for (const cap of d.caption) { flush(false); out.push(cap); tables = true; }
          }
        }
      }
    }
    if (body || !(tables && out.length)) flush(true);
    if (early.length) out.unshift(...early);
    if (brk || (out[0]?.k === 't' && p.a.pageBreak === '1')) out.unshift(this.tiny('<w:pageBreakBefore/>'));
    return out;
  }

  tiny(more = ''): Block {
    const p: Props = new Map([['spacing', '<w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/>'], ['ind', '<w:ind w:left="0" w:right="0" w:firstLine="0"/>'], ['numPr', '<w:numPr><w:numId w:val="0"/></w:numPr>']]);
    if (more) p.set('pageBreakBefore', more);
    return { k: 'p', ppr: p, mark: '<w:rPr><w:sz w:val="2"/><w:szCs w:val="2"/></w:rPr>', body: '', text: false };
  }

  /** 표끼리 붙거나 표로 끝나지 않게 아주 작은 문단을 끼운다 */
  settle(b: Block[], end = true): Block[] {
    const out: Block[] = [];
    b.forEach((x, i) => {
      out.push(x);
      const n = b[i + 1];
      if (x.k === 't' && (n ? n.k === 't' : end)) out.push(this.tiny());
    });
    if (!out.length) out.push(this.tiny());
    return out;
  }

  show(b: Block, sect = ''): string {
    if (b.k === 't') return b.body;
    const p = `${join(b.ppr, PORD)}${b.mark}${sect}`;
    return `<w:p>${p ? `<w:pPr>${p}</w:pPr>` : ''}${b.body}</w:p>`;
  }

  list(e: El | undefined, ctx: Ctx): string {
    const sub = e?.n === 'hp:subList' ? e : el(e, 'hp:subList');
    const b: Block[] = [];
    for (const p of els(sub, 'hp:p')) b.push(...this.para(p, { ...ctx, depth: ctx.depth + 1 }));
    return this.settle(b).map((x) => this.show(x)).join('');
  }

  noteRef(q: El, c: string, style: number): string {
    const foot = q.n === 'hp:footNote';
    const list = foot ? this.foot : this.end;
    const id = list.length + 1;
    list.push('');
    const rels: Rels = { items: [], links: new Map() };
    let body = this.list(q, { rels: foot ? this.footRels : this.endRels, width: 42000, note: foot ? 'footnote' : 'endnote', depth: 1 });
    void rels;
    if (!body.includes(`<w:${foot ? 'footnote' : 'endnote'}Ref/>`)) body = body.replace(/(<w:p>(?:<w:pPr>.*?<\/w:pPr>)?)/, `$1<w:r><w:rPr><w:vertAlign w:val="superscript"/></w:rPr><w:${foot ? 'footnote' : 'endnote'}Ref/></w:r>`);
    list[id - 1] = `<w:${foot ? 'footnote' : 'endnote'} w:id="${id}">${body}</w:${foot ? 'footnote' : 'endnote'}>`;
    return this.run(c, `<w:${foot ? 'footnote' : 'endnote'}Reference w:id="${id}"/>`, style, { vertAlign: '<w:vertAlign w:val="superscript"/>' });
  }
  footRels: Rels = { items: [], links: new Map() };
  endRels: Rels = { items: [], links: new Map() };

  rel(r: Rels, type: string, target: string, external = false): string {
    const key = `${type}|${target}`;
    let id = r.links.get(key);
    if (!id) {
      id = `rId${r.items.length + 1}`;
      r.links.set(key, id);
      r.items.push(`<Relationship Id="${id}" Type="${REL}/${type}" Target="${esc(target)}"${external ? ' TargetMode="External"' : ''}/>`);
    }
    return id;
  }

  // ---------- 표 ----------

  table(t: El, ctx: Ctx, jc: string, ind: number): Block[] {
    interface Cell { r: number; c: number; rs: number; cs: number; w: number; h: number; e: El }
    const cells: Cell[] = [];
    for (const tr of els(t, 'hp:tr')) for (const tc of els(tr, 'hp:tc')) {
      const a = el(tc, 'hp:cellAddr')?.a ?? {}, s = el(tc, 'hp:cellSpan')?.a ?? {}, z = el(tc, 'hp:cellSz')?.a ?? {};
      cells.push({ r: num(a.rowAddr), c: num(a.colAddr), rs: Math.max(1, num(s.rowSpan, 1)), cs: Math.max(1, num(s.colSpan, 1)), w: num(z.width), h: num(z.height), e: tc });
    }
    if (!cells.length) return [];
    const rows = Math.max(...cells.map((x) => x.r + x.rs)), cols = Math.max(...cells.map((x) => x.c + x.cs));
    const solve = (n: number, items: Array<{ at: number; n: number; v: number }>): number[] => {
      const v: number[] = new Array(n).fill(0);
      for (const x of items) if (x.n === 1) v[x.at] = Math.max(v[x.at], x.v);
      for (let round = 0; round < 3; round++) for (const x of [...items].sort((a, b) => a.n - b.n)) {
        if (x.n < 2) continue;
        const idx = Array.from({ length: x.n }, (_, i) => x.at + i).filter((i) => i < n);
        const zero = idx.filter((i) => !v[i]);
        const left = x.v - idx.reduce((s, i) => s + v[i], 0);
        if (zero.length && left > 0) for (const i of zero) v[i] = left / zero.length;
      }
      return v;
    };
    const W = solve(cols, cells.map((x) => ({ at: x.c, n: x.cs, v: x.w }))).map((x) => x || 500);
    const H = solve(rows, cells.map((x) => ({ at: x.r, n: x.rs, v: x.h })));
    const grid: Array<Array<Cell | undefined>> = Array.from({ length: rows }, () => new Array(cols).fill(undefined));
    for (const x of cells) for (let i = x.r; i < x.r + x.rs; i++) for (let j = x.c; j < x.c + x.cs; j++) grid[i][j] ??= x;
    const im = el(t, 'hp:inMargin')?.a ?? {};
    const mar = (a: Record<string, string>, cut = 0): string => `<w:top w:w="${twp(Math.max(0, num(a.top) - cut))}" w:type="dxa"/><w:left w:w="${twp(num(a.left))}" w:type="dxa"/><w:bottom w:w="${twp(Math.max(0, num(a.bottom) - cut))}" w:type="dxa"/><w:right w:w="${twp(num(a.right))}" w:type="dxa"/>`;
    const head = t.a.repeatHeader !== '0';
    const total = W.reduce((a, b) => a + b, 0);
    // 글로 가득 찬 높은 줄에 높이를 못 박으면 쪽을 넘겨 나누지 못하므로, 그런 줄은 내용에 맡긴다
    const full = (x: Cell): boolean => {
      const w = Math.max(500, x.w - 600);
      let h = 0;
      for (const p of els(el(x.e, 'hp:subList'), 'hp:p')) {
        const c = els(p, 'hp:run')[0]?.a.charPrIDRef ?? '0';
        const sz = this.size(c);
        let n = 0;
        for (const ch of text(p)) n += isEast(ch) ? 1 : 0.5;
        h += Math.max(1, Math.ceil((n * sz) / w)) * (sz + this.lead(p.a.paraPrIDRef, sz));
        for (const o of els(p, 'hp:run').flatMap((r) => els(r))) h += num(el(o, 'hp:sz')?.a.height);
      }
      return h > x.h * 0.6;
    };
    for (const x of cells) if (x.rs === 1 && x.h > 9000 && x.h >= H[x.r] * 0.95 && full(x)) H[x.r] = 0;
    let xml = `<w:tbl><w:tblPr><w:tblW w:w="${twp(total)}" w:type="dxa"/>${jc === 'left' ? '' : `<w:jc w:val="${jc}"/>`}${jc === 'left' ? `<w:tblInd w:w="${twp(ind)}" w:type="dxa"/>` : ''}<w:tblLayout w:type="fixed"/><w:tblCellMar>${mar(im)}</w:tblCellMar><w:tblLook w:val="0000"/></w:tblPr><w:tblGrid>${W.map((w) => `<w:gridCol w:w="${twp(w)}"/>`).join('')}</w:tblGrid>`;
    const cmOf = (x: Cell): Record<string, string> => (x.e.a.hasMargin === '1' ? el(x.e, 'hp:cellMargin')?.a ?? im : im);
    const leadOf = (x: Cell): number => {
      const ps = els(el(x.e, 'hp:subList'), 'hp:p');
      const lp = ps[ps.length - 1];
      return lp && !els(lp, 'hp:run').some((q) => els(q).some((k) => k.n !== 'hp:t' && k.n !== 'hp:ctrl')) ? this.lead(lp.a.paraPrIDRef, this.size(els(lp, 'hp:run')[0]?.a.charPrIDRef ?? '0')) : 0;
    };
    // .docx의 줄 높이에는 칸의 위아래 여백이 들어가지 않으므로 빼고 적는다
    for (let r = 0; r < rows; r++) {
      if (!H[r]) continue;
      let t = 0, b = 0;
      for (const x of cells) if (x.r === r) {
        const m = cmOf(x), l = leadOf(x) / 2;
        t = Math.max(t, num(m.top) - l); b = Math.max(b, num(m.bottom) - l);
      }
      H[r] = Math.max(100, H[r] - t - b);
    }
    for (let r = 0; r < rows; r++) {
      const isHead = head && cells.some((x) => x.r === r && x.e.a.header === '1');
      xml += `<w:tr><w:trPr>${t.a.pageBreak === 'NONE' ? '<w:cantSplit/>' : ''}${H[r] ? `<w:trHeight w:val="${twp(H[r])}" w:hRule="atLeast"/>` : ''}${isHead ? '<w:tblHeader/>' : ''}</w:trPr>`;
      for (let c = 0; c < cols;) {
        const x = grid[r][c];
        if (!x) { xml += `<w:tc><w:tcPr><w:tcW w:w="${twp(W[c])}" w:type="dxa"/></w:tcPr>${this.show(this.tiny())}</w:tc>`; c++; continue; }
        const own = x.r === r;
        const w = W.slice(x.c, x.c + x.cs).reduce((a, b) => a + b, 0);
        const f = this.fills.get(x.e.a.borderFillIDRef ?? '');
        const sub = el(x.e, 'hp:subList');
        const cm = cmOf(x);
        const lead = leadOf(x);
        const slash = el(f, 'hh:slash')?.a.type ?? 'NONE', back = el(f, 'hh:backSlash')?.a.type ?? 'NONE';
        const bg = this.bg(x.e.a.borderFillIDRef);
        const va = sub?.a.vertAlign;
        xml += `<w:tc><w:tcPr><w:tcW w:w="${twp(w)}" w:type="dxa"/>${x.cs > 1 ? `<w:gridSpan w:val="${x.cs}"/>` : ''}${x.rs > 1 ? (own ? '<w:vMerge w:val="restart"/>' : '<w:vMerge/>') : ''}<w:tcBorders>${this.bd('top', el(f, 'hh:topBorder'))}${this.bd('left', el(f, 'hh:leftBorder'))}${this.bd('bottom', el(f, 'hh:bottomBorder'))}${this.bd('right', el(f, 'hh:rightBorder'))}${back !== 'NONE' ? this.bd('tl2br', el(f, 'hh:diagonal')) : ''}${slash !== 'NONE' ? this.bd('tr2bl', el(f, 'hh:diagonal')) : ''}</w:tcBorders>${
          bg ? `<w:shd w:val="clear" w:color="auto" w:fill="${bg}"/>` : ''}<w:tcMar>${mar(cm, lead / 2)}</w:tcMar>${sub?.a.textDirection === 'VERTICAL' ? '<w:textDirection w:val="tbRl"/>' : ''}${va === 'CENTER' || va === 'BOTTOM' ? `<w:vAlign w:val="${va === 'CENTER' ? 'center' : 'bottom'}"/>` : ''}</w:tcPr>${
          own ? this.list(sub, { ...ctx, width: Math.max(500, w - num(cm.left) - num(cm.right)) }) : this.show(this.tiny())}</w:tc>`;
        c += Math.max(1, x.c + x.cs - c);
      }
      xml += '</w:tr>';
    }
    const cap = this.caption(t, ctx);
    const tbl: Block = { k: 't', ppr: new Map(), mark: '', body: `${xml}</w:tbl>`, text: false };
    return cap.top ? [...cap.blocks, tbl] : [tbl, ...cap.blocks];
  }

  caption(t: El, ctx: Ctx): { top: boolean; blocks: Block[] } {
    const c = el(t, 'hp:caption');
    const blocks: Block[] = [];
    for (const p of els(el(c, 'hp:subList'), 'hp:p')) blocks.push(...this.para(p, { ...ctx, depth: ctx.depth + 1 }));
    return { top: c?.a.side === 'TOP', blocks };
  }

  // ---------- 그림 · 도형 ----------

  image(id: string | undefined, ctx: Ctx): string | undefined {
    const href = this.bins.get(id ?? '');
    const d = href ? this.files.get(href) : undefined;
    if (!href || !d || !d.length) return undefined;
    let name = this.media.get(href);
    if (!name) {
      const ext = imageSize(d)?.ext;
      if (!ext) { this.notes.add('일부 그림 형식'); return undefined; }
      name = `media/image${this.media.size + 1}.${ext}`;
      this.media.set(href, name);
      this.exts.add(ext);
      this.parts.push([`word/${name}`, d]);
    }
    return this.rel(ctx.rels, 'image', name);
  }

  dims(e: El): { w: number; h: number; rot: number } {
    const s = el(e, 'hp:sz')?.a ?? {}, c = el(e, 'hp:curSz')?.a ?? {}, o = el(e, 'hp:orgSz')?.a ?? {};
    const rot = ((num(el(e, 'hp:rotationInfo')?.a.angle) % 360) + 360) % 360;
    const w = (rot ? num(c.width) : num(s.width)) || num(c.width) || num(o.width);
    const h = (rot ? num(c.height) : num(s.height)) || num(c.height) || num(o.height);
    return { w: Math.max(1, w), h: Math.max(1, h), rot };
  }

  xfrm(e: El, x = 0, y = 0, tag = 'a:xfrm', size?: { w: number; h: number }): string {
    const d = this.dims(e), f = el(e, 'hp:flip')?.a ?? {};
    const w = size?.w ?? d.w, h = size?.h ?? d.h;
    return `<${tag}${d.rot ? ` rot="${Math.round(d.rot * 60000)}"` : ''}${f.horizontal === '1' ? ' flipH="1"' : ''}${f.vertical === '1' ? ' flipV="1"' : ''}><a:off x="${Math.round(x * EMU)}" y="${Math.round(y * EMU)}"/><a:ext cx="${Math.round(w * EMU)}" cy="${Math.round(h * EMU)}"/>`;
  }

  /** 그림 · 도형의 알맹이 */
  dml(e: El, ctx: Ctx, x = 0, y = 0, k = { x: 1, y: 1 }, group = false): string {
    const id = this.seq++;
    const d = this.dims(e);
    const size = group ? { w: num(el(e, 'hp:curSz')?.a.width, d.w) * k.x, h: num(el(e, 'hp:curSz')?.a.height, d.h) * k.y } : d;
    if (e.n === 'hp:pic') {
      const rid = this.image(el(e, 'hc:img')?.a.binaryItemIDRef, ctx);
      if (!rid) return '';
      const c = el(e, 'hp:imgClip')?.a ?? {}, m = el(e, 'hp:imgDim')?.a ?? {};
      const W = num(m.dimwidth), H = num(m.dimheight);
      const pc = (v: number): number => Math.max(0, Math.min(99000, Math.round(v * 100000)));
      const crop = W && H && num(c.right) && num(c.bottom) ? [pc(num(c.left) / W), pc(num(c.top) / H), pc(1 - num(c.right) / W), pc(1 - num(c.bottom) / H)] : [0, 0, 0, 0];
      return `<pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="그림 ${id}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/>${crop.some((v) => v > 300) ? `<a:srcRect l="${crop[0]}" t="${crop[1]}" r="${crop[2]}" b="${crop[3]}"/>` : ''}<a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr>${this.xfrm(e, x, y, 'a:xfrm', size)}</a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic>`;
    }
    if (e.n === 'hp:container') {
      const kx = size.w / Math.max(1, num(el(e, 'hp:curSz')?.a.width, size.w)), ky = size.h / Math.max(1, num(el(e, 'hp:curSz')?.a.height, size.h));
      const kids = els(e).filter((q) => /^hp:(pic|rect|ellipse|line|connectLine|polygon|curve|arc|container|textart)$/.test(q.n)).map((q) => this.dml(q, ctx, num(el(q, 'hp:offset')?.a.x) * kx, num(el(q, 'hp:offset')?.a.y) * ky, { x: kx, y: ky }, true)).join('');
      const xf = `<wpg:grpSpPr>${this.xfrm(e, x, y, 'a:xfrm', size)}<a:chOff x="0" y="0"/><a:chExt cx="${Math.round(size.w * EMU)}" cy="${Math.round(size.h * EMU)}"/></a:xfrm></wpg:grpSpPr>`;
      if (!kids) return '';
      return group ? `<wpg:grpSp><wpg:cNvPr id="${id}" name="묶음 ${id}"/><wpg:cNvGrpSpPr/>${xf}${kids}</wpg:grpSp>` : `<wpg:wgp><wpg:cNvGrpSpPr/>${xf}${kids}</wpg:wgp>`;
    }
    const ln = el(e, 'hp:lineShape')?.a ?? {};
    const dash: Record<string, string> = { DASH: 'dash', DOT: 'sysDot', DASH_DOT: 'dashDot', DASH_DOT_DOT: 'lgDashDotDot', LONG_DASH: 'lgDash' };
    const arrow = (n: string, v: string | undefined): string => (v && v !== 'NORMAL' ? `<a:${n} type="${/ARROW/.test(v) ? 'triangle' : /DIAMOND/.test(v) ? 'diamond' : 'oval'}"/>` : '');
    const line = !ln.style || ln.style === 'NONE' || num(ln.width) === 0 && !/line/i.test(e.n) ? '<a:ln><a:noFill/></a:ln>'
      : `<a:ln w="${Math.max(3175, Math.round(num(ln.width, 33) * EMU))}"><a:solidFill><a:srgbClr val="${hex(ln.color) ?? '000000'}"/></a:solidFill>${dash[ln.style] ? `<a:prstDash val="${dash[ln.style]}"/>` : ''}${arrow('headEnd', ln.headStyle)}${arrow('tailEnd', ln.tailStyle)}</a:ln>`;
    const br = el(e, 'hc:fillBrush');
    const img = el(br, 'hc:imgBrush') ? this.image(find(br, 'hc:img')?.a.binaryItemIDRef, ctx) : undefined;
    const col = hex(el(br, 'hc:winBrush')?.a.faceColor) ?? hex(path(br, 'hc:gradation', 'hc:color')?.a.value);
    const fill = img ? `<a:blipFill><a:blip r:embed="${img}"/><a:stretch><a:fillRect/></a:stretch></a:blipFill>` : col ? `<a:solidFill><a:srgbClr val="${col}"/></a:solidFill>` : '<a:noFill/>';
    let geom = 'rect';
    let flip = '';
    if (e.n === 'hp:ellipse') geom = 'ellipse';
    else if (e.n === 'hp:arc') geom = 'arc';
    else if (e.n === 'hp:rect' && num(e.a.ratio) > 0) geom = 'roundRect';
    else if (e.n === 'hp:line' || e.n === 'hp:connectLine') {
      geom = 'line';
      const s = (el(e, 'hc:startPt') ?? el(e, 'hp:startPt'))?.a ?? {}, t = (el(e, 'hc:endPt') ?? el(e, 'hp:endPt'))?.a ?? {};
      flip = `${num(s.x) > num(t.x) ? ' flipH="1"' : ''}${num(s.y) > num(t.y) ? ' flipV="1"' : ''}`;
    }
    let shape = `<a:prstGeom prst="${geom}"><a:avLst/></a:prstGeom>`;
    if (e.n === 'hp:polygon' || e.n === 'hp:curve') {
      const pts = e.n === 'hp:polygon' ? els(e, 'hc:pt').map((q) => q.a) : els(e, 'hp:seg').flatMap((q, i) => [...(i ? [] : [{ x: q.a.x1, y: q.a.y1 }]), { x: q.a.x2, y: q.a.y2 }]);
      const o = el(e, 'hp:orgSz')?.a ?? {};
      if (pts.length > 1) shape = `<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="0" t="0" r="r" b="b"/><a:pathLst><a:path w="${Math.max(1, num(o.width))}" h="${Math.max(1, num(o.height))}">${pts.map((q, i) => `<a:${i ? 'lnTo' : 'moveTo'}><a:pt x="${num(q.x)}" y="${num(q.y)}"/></a:${i ? 'lnTo' : 'moveTo'}>`).join('')}${e.n === 'hp:polygon' ? '<a:close/>' : ''}</a:path></a:pathLst></a:custGeom>`;
    }
    const dt = el(e, 'hp:drawText');
    const tm = el(dt, 'hp:textMargin')?.a ?? {};
    const sub = el(dt, 'hp:subList');
    let box = '';
    if (dt && ctx.depth < 15) box = `<wps:txbx><w:txbxContent>${this.list(sub, { ...ctx, width: Math.max(500, d.w - num(tm.left) - num(tm.right)) })}</w:txbxContent></wps:txbx>`;
    else if (e.n === 'hp:textart') box = `<wps:txbx><w:txbxContent><w:p><w:r>${this.t(e.a.text ?? '')}</w:r></w:p></w:txbxContent></wps:txbx>`;
    const xf = this.xfrm(e, x, y, 'a:xfrm', size);
    const ins = (n: string, v: string | undefined): string => `${n}="${Math.round(num(v) * EMU)}"`;
    return `<wps:wsp>${group ? `<wps:cNvPr id="${id}" name="도형 ${id}"/>` : ''}${geom === 'line' ? '<wps:cNvCnPr/>' : `<wps:cNvSpPr${box ? ' txBox="1"' : ''}/>`}<wps:spPr>${flip ? xf.replace('<a:xfrm', `<a:xfrm${flip}`) : xf}</a:xfrm>${shape}${geom === 'line' ? '' : fill}${line}</wps:spPr>${box}<wps:bodyPr rot="0" vert="${sub?.a.textDirection?.startsWith('VERTICAL') ? 'eaVert' : 'horz'}" wrap="square" ${ins('lIns', tm.left)} ${ins('tIns', tm.top)} ${ins('rIns', tm.right)} ${ins('bIns', tm.bottom)} anchor="${sub?.a.vertAlign === 'CENTER' ? 'ctr' : sub?.a.vertAlign === 'BOTTOM' ? 'b' : 't'}"><a:noAutofit/></wps:bodyPr></wps:wsp>`;
  }

  object(e: El, ctx: Ctx): { xml: string; inline: boolean; caption: Block[] } {
    const none = { xml: '', inline: false, caption: [] };
    if (!/^hp:(pic|rect|ellipse|line|connectLine|polygon|curve|arc|container|textart)$/.test(e.n)) {
      const m: Record<string, string> = { 'hp:ole': '끼워 넣은 개체', 'hp:chart': '차트', 'hp:switch': '차트', 'hp:video': '동영상' };
      if (m[e.n]) this.notes.add(m[e.n]);
      else if (/^hp:(listBox|scrollBar)$/.test(e.n)) this.notes.add('입력 양식');
      return none;
    }
    const inner = this.dml(e, ctx);
    if (!inner) return none;
    const d = this.dims(e);
    const pos = el(e, 'hp:pos')?.a ?? {};
    const inline = pos.treatAsChar === '1';
    const om = el(e, 'hp:outMargin')?.a ?? {};
    const mm = (v: string | undefined): number => Math.max(0, Math.round(num(v) * EMU));
    const kind = e.n === 'hp:pic' ? 'pic' : e.n === 'hp:container' ? 'wpg' : 'wps';
    const uri = kind === 'pic' ? 'http://schemas.openxmlformats.org/drawingml/2006/picture' : `http://schemas.microsoft.com/office/word/2010/wordprocessing${kind === 'wpg' ? 'Group' : 'Shape'}`;
    const id = this.seq++;
    const ext = `<wp:extent cx="${Math.round(d.w * EMU)}" cy="${Math.round(d.h * EMU)}"/>`;
    const tail = `<wp:docPr id="${id}" name="${kind === 'pic' ? '그림' : '도형'} ${id}"/><wp:cNvGraphicFramePr/><a:graphic><a:graphicData uri="${uri}">${inner}</a:graphicData></a:graphic>`;
    let xml: string;
    if (inline) xml = `<wp:inline distT="${mm(om.top)}" distB="${mm(om.bottom)}" distL="${mm(om.left)}" distR="${mm(om.right)}">${ext}${tail}</wp:inline>`;
    else {
      const sg = (v: string | undefined): number => { const n = num(v); return n > 2 ** 31 ? n - 2 ** 32 : n; };
      const al: Record<string, string> = { CENTER: 'center', RIGHT: 'right', BOTTOM: 'bottom', INSIDE: 'inside', OUTSIDE: 'outside' };
      const axis = (n: string, from: string, a: string | undefined, o: number): string => `<wp:position${n} relativeFrom="${from}">${al[a ?? ''] && !o ? `<wp:align>${al[a!]}</wp:align>` : `<wp:posOffset>${Math.round(o * EMU)}</wp:posOffset>`}</wp:position${n}>`;
      const hz = ({ PAPER: 'page', PAGE: 'margin' } as Record<string, string>)[pos.horzRelTo] ?? 'column';
      const vt = ({ PAPER: 'page', PAGE: 'margin' } as Record<string, string>)[pos.vertRelTo] ?? 'paragraph';
      const wrap = e.a.textWrap === 'TOP_AND_BOTTOM' ? '<wp:wrapTopAndBottom/>' : e.a.textWrap === 'BEHIND_TEXT' || e.a.textWrap === 'IN_FRONT_OF_TEXT' ? '<wp:wrapNone/>' : '<wp:wrapSquare wrapText="bothSides"/>';
      xml = `<wp:anchor distT="${mm(om.top)}" distB="${mm(om.bottom)}" distL="${mm(om.left)}" distR="${mm(om.right)}" simplePos="0" relativeHeight="${Math.max(0, num(e.a.zOrder)) + 1024}" behindDoc="${e.a.textWrap === 'BEHIND_TEXT' ? 1 : 0}" locked="0" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/>${axis('H', hz, pos.horzAlign, sg(pos.horzOffset))}${axis('V', vt, vt === 'paragraph' ? undefined : pos.vertAlign, sg(pos.vertOffset))}${ext}<wp:effectExtent l="0" t="0" r="0" b="0"/>${wrap}${tail}</wp:anchor>`;
    }
    const cap = this.caption(e, ctx).blocks;
    const draw = `<w:drawing>${xml}</w:drawing>`;
    return { xml: kind === 'pic' ? draw : `<mc:AlternateContent><mc:Choice Requires="${kind}">${draw}</mc:Choice></mc:AlternateContent>`, inline, caption: cap };
  }

  // ---------- 구역 · 머리말 ----------

  sectPr(s: Sect, main: Rels, prev: Sect | undefined, even: boolean): string {
    const g = el(s.sec, 'hp:pagePr');
    const m = el(g, 'hp:margin')?.a ?? {};
    const land = g?.a.landscape === 'NARROWLY';
    const w = num(land ? g?.a.height : g?.a.width, 59528), h = num(land ? g?.a.width : g?.a.height, 84188);
    const width = w - num(m.left, 8504) - num(m.right, 8504);
    const vis = el(s.sec, 'hp:visibility')?.a ?? {};
    const pn = s.pageNum;
    const pos = pn?.a.pos ?? 'NONE';
    const part = (kind: string, e: El | undefined, withNum: boolean): string => {
      const rels: Rels = { items: [], links: new Map() };
      let body = e ? this.list(e, { rels, width, depth: 1 }) : '';
      if (withNum) {
        const f = ({ ROMAN_SMALL: ' \\* roman', ROMAN_CAPITAL: ' \\* ROMAN', LATIN_SMALL: ' \\* alphabetic', LATIN_CAPITAL: ' \\* ALPHABETIC', HANGUL_SYLLABLE: ' \\* GANADA' } as Record<string, string>)[pn?.a.formatType ?? ''] ?? '';
        const side = pn?.a.sideChar ? ` ${pn.a.sideChar} ` : '';
        const jc = /LEFT|INSIDE/.test(pos) ? 'left' : /RIGHT|OUTSIDE/.test(pos) ? 'right' : 'center';
        const line = `<w:p><w:pPr><w:spacing w:before="0" w:after="0"/><w:ind w:left="0" w:firstLine="0"/><w:jc w:val="${jc}"/></w:pPr><w:r>${this.t(side.trimStart())}</w:r>${this.field(`PAGE${f}`, '1', this.styles[0].char, 0)}<w:r>${this.t(side.trimEnd())}</w:r></w:p>`.replace(/<w:r><\/w:r>/g, '');
        body = body && e && text(e).trim() ? body + line : line;
      }
      if (!body) body = '<w:p/>';
      const name = `${kind}${this.parts.length + 1}.xml`;
      const tag = kind === 'header' ? 'hdr' : 'ftr';
      this.parts.push([`word/${name}`, `${X}<w:${tag} ${NSX} mc:Ignorable="">${body}</w:${tag}>`.replace(' mc:Ignorable=""', '')]);
      this.relPart(name, rels);
      this.types.push(`<Override PartName="/word/${name}" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.${kind}+xml"/>`);
      return this.rel(main, kind, name);
    };
    let refs = '';
    let title = false;
    if (!s.cont) {
      const hide = s.hide?.a ?? {};
      const later = s.old !== undefined;
      for (const kind of ['header', 'footer']) {
        const get = (t: string): El | undefined => (s.hf.find((x) => x.kind === kind && x.type === t) ?? (s.hf.some((x) => x.kind === kind) ? undefined : s.old?.find((x) => x.kind === kind && x.type === t)))?.e;
        const top = pos.includes('TOP');
        const has = pos !== 'NONE' && (kind === 'header') === top;
        const both = get('BOTH'), odd = get('ODD') ?? both, ev = get('EVEN') ?? both;
        const key = kind === 'header' ? 'Header' : 'Footer';
        const off = hide[`hide${key}`] === '1' || (!later && vis[`hideFirst${key}`] === '1');
        const noNum = has && (hide.hidePageNum === '1' || (!later && vis.hideFirstPageNum === '1'));
        if (odd || has) refs += `<w:${kind}Reference w:type="default" r:id="${part(kind, odd, has)}"/>`;
        else if (prev) refs += `<w:${kind}Reference w:type="default" r:id="${part(kind, undefined, false)}"/>`;
        if (even && (ev || has || prev)) refs += `<w:${kind}Reference w:type="even" r:id="${part(kind, ev, has)}"/>`;
        if ((off && (odd || has)) || noNum) { title = true; refs += `<w:${kind}Reference w:type="first" r:id="${part(kind, off ? undefined : odd, has && !noNum && !off)}"/>`; } else if (odd || has) this.firstKeep.push([kind, odd, has]);
      }
      if (title) {
        // 첫 쪽만 다르게 쓰면 나머지 한쪽(머리말/꼬리말)도 첫 쪽용이 따로 있어야 그대로 보인다
        for (const [kind, e, has] of this.firstKeep) refs += `<w:${kind}Reference w:type="first" r:id="${part(kind, e, has)}"/>`;
      }
      this.firstKeep = [];
    }
    const cnt = Math.max(1, num(s.col?.a.colCount, 1));
    const eq = s.col?.a.sameSz !== '0';
    const cols = cnt < 2 ? '<w:cols w:space="720"/>' : eq ? `<w:cols w:num="${cnt}" w:space="${twp(num(s.col?.a.sameGap))}"${el(s.col, 'hp:colLine') && el(s.col, 'hp:colLine')?.a.type !== 'NONE' ? ' w:sep="1"' : ''}/>`
      : `<w:cols w:num="${cnt}" w:equalWidth="0">${els(s.col, 'hp:colSz').slice(0, cnt).map((c) => `<w:col w:w="${twp(num(c.a.width))}" w:space="${twp(num(c.a.gap))}"/>`).join('')}</w:cols>`;
    const pb = els(s.sec, 'hp:pageBorderFill').find((x) => x.a.type === 'BOTH') ?? el(s.sec, 'hp:pageBorderFill');
    const pf = this.fills.get(pb?.a.borderFillIDRef ?? '');
    const po = el(pb, 'hp:offset')?.a ?? {};
    const sides = (['top', 'left', 'bottom', 'right'] as const).map((n) => [n, el(pf, `hh:${n}Border`)] as const).filter(([, b]) => b && b.a.type !== 'NONE');
    const st = s.start ?? el(s.sec, 'hp:startNum')?.a.page;
    const on = s.old ? 'BOTH' : el(s.sec, 'hp:startNum')?.a.pageStartsOn;
    const type = s.cont ? 'continuous' : on === 'ODD' ? 'oddPage' : on === 'EVEN' ? 'evenPage' : 'nextPage';
    return `<w:sectPr>${refs}<w:type w:val="${type}"/><w:pgSz w:w="${twp(w)}" w:h="${twp(h)}"${land ? ' w:orient="landscape"' : ''}/><w:pgMar w:top="${twp(num(m.top, 5668) + num(m.header, 4252))}" w:right="${twp(num(m.right, 8504))}" w:bottom="${twp(num(m.bottom, 4252) + num(m.footer, 4252))}" w:left="${twp(num(m.left, 8504))}" w:header="${twp(num(m.top, 5668))}" w:footer="${twp(num(m.bottom, 4252))}" w:gutter="${twp(num(m.gutter))}"/>${
      sides.length ? `<w:pgBorders w:offsetFrom="page">${sides.map(([n, b]) => this.bd(n, b, Math.min(31, Math.round(num(po[n], 1417) / 100)))).join('')}</w:pgBorders>` : ''}${st && num(st) > 0 && !s.cont ? `<w:pgNumType w:start="${num(st)}"/>` : ''}${cols}${title ? '<w:titlePg/>' : ''}</w:sectPr>`;
  }
  firstKeep: Array<[string, El | undefined, boolean]> = [];

  relPart(name: string, r: Rels): void {
    if (r.items.length) this.parts.push([`word/_rels/${name}.rels`, `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${r.items.join('')}</Relationships>`]);
  }

  async build(): Promise<WriteResult> {
    const secs = this.load();
    const main: Rels = { items: [], links: new Map() };
    for (const [t, f] of [['styles', 'styles.xml'], ['settings', 'settings.xml'], ['numbering', 'numbering.xml'], ['footnotes', 'footnotes.xml'], ['endnotes', 'endnotes.xml']]) this.rel(main, t, f);
    const all: Sect[] = [];
    for (const f of secs) {
      const e = parseXml(this.files.get(f)!);
      const ps = els(e, 'hp:p');
      const sec = find(ps[0], 'hp:secPr');
      this.outline = sec?.a.outlineShapeIDRef ?? '1';
      const g = el(sec, 'hp:pagePr');
      const m = el(g, 'hp:margin')?.a ?? {};
      if (num(sec?.a.masterPageCnt) > 0) this.notes.add('바탕쪽');
      const page = num(g?.a.landscape === 'NARROWLY' ? g?.a.height : g?.a.width, 59528) - num(m.left, 8504) - num(m.right, 8504);
      let cur: Sect = { blocks: [], sec, col: undefined, cont: false, hf: [] };
      all.push(cur);
      ps.forEach((p, i) => {
        const col = els(p, 'hp:run').flatMap((r) => els(r, 'hp:ctrl')).map((c) => el(c, 'hp:colPr')).find((c) => c);
        if (col) {
          if (i > 0 && JSON.stringify([col.a.colCount, col.a.sameGap]) !== JSON.stringify([cur.col?.a.colCount, cur.col?.a.sameGap])) { cur = { blocks: [], sec, col, cont: true, hf: cur.hf, pageNum: cur.pageNum }; all.push(cur); } else if (i === 0) cur.col = col;
        }
        const fresh = els(p, 'hp:run').flatMap((r) => els(r, 'hp:ctrl')).some((c) => el(c, 'hp:header') || el(c, 'hp:footer'));
        let q = p;
        if (i > 0 && fresh && cur.blocks.length) {
          if (p.a.pageBreak === '1') {
            q = { ...p, a: { ...p.a, pageBreak: '0' } };
            cur = { blocks: [], sec, col: cur.col, cont: false, hf: [], old: [...cur.hf, ...(cur.old ?? [])], pageNum: cur.pageNum, start: '0' };
            all.push(cur);
          } else if (cur.hf.length) this.notes.add('중간 쪽부터 바뀌는 머리말 · 꼬리말');
        }
        const n = Math.max(1, num(cur.col?.a.colCount, 1));
        cur.blocks.push(...this.para(q, { rels: main, width: (page - (n - 1) * num(cur.col?.a.sameGap)) / n, depth: 0 }, cur));
      });
    }
    // 본문 중간에서 새로 정한 머리말은 그 구역의 첫 쪽부터 적용한다
    const even = all.some((s) => [...s.hf, ...(s.old ?? [])].some((h) => h.type === 'EVEN' || h.type === 'ODD'));
    let body = '';
    all.forEach((s, i) => {
      const last = i === all.length - 1;
      const b = this.settle(s.blocks);
      const pr = this.sectPr(s, main, i ? all[i - 1] : undefined, even);
      b.forEach((x, k) => { body += this.show(x, !last && k === b.length - 1 ? pr : ''); });
      if (last) body += pr;
    });

    const base = this.styles[0];
    const styleXml = this.styles.map((s, i) => {
      const p = i ? diff(s.ppr, base.ppr) : s.ppr, r = i ? diff(s.rpr, base.rpr) : s.rpr;
      return `<w:style w:type="paragraph"${i ? '' : ' w:default="1"'} w:styleId="${s.id}"><w:name w:val="${esc(s.name)}"/>${i ? '<w:basedOn w:val="Normal"/>' : ''}<w:qFormat/><w:pPr>${join(p, PORD)}</w:pPr><w:rPr>${join(r, RORD)}</w:rPr></w:style>`;
    }).join('');
    const abs = [...this.nums.values()].map((n) => `<w:abstractNum w:abstractNumId="${n.id}"><w:multiLevelType w:val="multilevel"/>${Array.from({ length: 9 }, (_, i) => {
      const suff = `<w:suff w:val="${n.suff.get(i) ?? 'space'}"/>`;
      const sz = n.sz.get(i);
      if (n.bullet) {
        const ch = symbolChar((n.e.a.char || '•').codePointAt(0)!, 'Wingdings');
        return `<w:lvl w:ilvl="${i}"><w:start w:val="1"/><w:numFmt w:val="bullet"/>${suff}<w:lvlText w:val="${esc(ch)}"/><w:lvlJc w:val="left"/><w:rPr><w:rFonts w:ascii="맑은 고딕" w:eastAsia="맑은 고딕" w:hAnsi="맑은 고딕"/></w:rPr></w:lvl>`;
      }
      const h = els(n.e, 'hh:paraHead').find((x) => num(x.a.level) === i + 1);
      const own = /\^(\d)/g;
      const s = text(h).replace(/\^[Nn]/g, Array.from({ length: i + 1 }, (_, k) => `^${k + 1}`).join('.')).replace(/%/g, '').replace(own, '%$1');
      void sz;
      return `<w:lvl w:ilvl="${i}"><w:start w:val="${num(h?.a.start, 1)}"/><w:numFmt w:val="${NUMFMT.find((f) => f[1] === h?.a.numFormat)?.[0] ?? 'decimal'}"/>${suff}<w:lvlText w:val="${esc(s)}"/><w:lvlJc w:val="left"/></w:lvl>`;
    }).join('')}</w:abstractNum>`).join('');
    const numXml = [...this.nums.values()].map((n) => `<w:num w:numId="${n.id}"><w:abstractNumId w:val="${n.id}"/></w:num>`).join('');
    const notes = (tag: string, list: string[]): string => `${X}<w:${tag}s ${NSX}><w:${tag} w:type="separator" w:id="-1"><w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/></w:pPr><w:r><w:separator/></w:r></w:p></w:${tag}><w:${tag} w:type="continuationSeparator" w:id="0"><w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/></w:pPr><w:r><w:continuationSeparator/></w:r></w:p></w:${tag}>${list.join('')}</w:${tag}s>`;
    const title = text(path(parseXml(this.files.get('Contents/content.hpf')!), 'opf:metadata', 'opf:title')).trim();
    this.relPart('footnotes.xml', this.footRels);
    this.relPart('endnotes.xml', this.endRels);
    const W = 'application/vnd.openxmlformats-officedocument.wordprocessingml.';
    const mime: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', tif: 'image/tiff', emf: 'image/x-emf', wmf: 'image/x-wmf' };
    const ov = (n: string, t: string): string => `<Override PartName="/word/${n}.xml" ContentType="${W}${t}+xml"/>`;
    const bytes = await zip([
      ['[Content_Types].xml', `${X}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${[...this.exts].map((x) => `<Default Extension="${x}" ContentType="${mime[x]}"/>`).join('')}${ov('document', 'document.main')}${ov('styles', 'styles')}${ov('settings', 'settings')}${ov('numbering', 'numbering')}${ov('footnotes', 'footnotes')}${ov('endnotes', 'endnotes')}<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>${this.types.join('')}</Types>`],
      ['_rels/.rels', `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`],
      ['word/document.xml', `${X}<w:document ${NSX}><w:body>${body}</w:body></w:document>`],
      ['word/_rels/document.xml.rels', `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${main.items.join('')}</Relationships>`],
      ['word/styles.xml', `${X}<w:styles ${NSX}><w:docDefaults><w:rPrDefault><w:rPr>${base.rpr.get('rFonts')}<w:lang w:val="en-US" w:eastAsia="ko-KR" w:bidi="ar-SA"/></w:rPr></w:rPrDefault><w:pPrDefault/></w:docDefaults>${styleXml}<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:uiPriority w:val="99"/><w:semiHidden/><w:unhideWhenUsed/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="0" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style></w:styles>`],
      ['word/settings.xml', `${X}<w:settings ${NSX}><w:defaultTabStop w:val="800"/>${even ? '<w:evenAndOddHeaders/>' : ''}<w:characterSpacingControl w:val="doNotCompress"/><w:footnotePr><w:footnote w:id="-1"/><w:footnote w:id="0"/></w:footnotePr><w:endnotePr><w:endnote w:id="-1"/><w:endnote w:id="0"/></w:endnotePr><w:compat><w:balanceSingleByteDoubleByteWidth/><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>`],
      ['word/numbering.xml', `${X}<w:numbering ${NSX}>${abs}${numXml}</w:numbering>`],
      ['word/footnotes.xml', notes('footnote', this.foot)],
      ['word/endnotes.xml', notes('endnote', this.end)],
      ['docProps/core.xml', `${X}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${esc(title)}</dc:title></cp:coreProperties>`],
      ...this.parts,
    ]);
    return { bytes, notes: [...this.notes] };
  }
}
