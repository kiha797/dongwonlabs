// 수식 옮기기: .docx 의 수식(OMML) <-> .hwp 수식 스크립트
import { type El, el, els, esc, text } from './xml.ts';

const SYM: Array<[string, string]> = [
  ['×', 'TIMES'], ['÷', 'DIV'], ['±', '+-'], ['∓', '-+'], ['≤', 'LEQ'], ['≥', 'GEQ'], ['≠', '!='], ['≈', 'APPROX'], ['≡', 'EQUIV'],
  ['∞', 'INF'], ['→', 'rarrow'], ['←', 'larrow'], ['↔', 'lrarrow'], ['∂', 'Partial'], ['∈', 'IN'], ['∀', 'FORALL'], ['∃', 'EXIST'],
  ['∴', 'THEREFORE'], ['∵', 'BECAUSE'], ['⊂', 'SUBSET'], ['∪', 'CUP'], ['∩', 'CAP'], ['∇', 'NABLA'], ['∙', 'cdot'], ['⋅', 'cdot'],
  ['…', 'LDOTS'], ['⋯', 'CDOTS'], ['∑', 'sum'], ['∏', 'prod'], ['∫', 'int'], ['∬', 'dint'], ['∭', 'tint'], ['∮', 'oint'],
  ['α', 'alpha'], ['β', 'beta'], ['γ', 'gamma'], ['δ', 'delta'], ['ε', 'epsilon'], ['ζ', 'zeta'], ['η', 'eta'], ['θ', 'theta'],
  ['ι', 'iota'], ['κ', 'kappa'], ['λ', 'lambda'], ['μ', 'mu'], ['ν', 'nu'], ['ξ', 'xi'], ['π', 'pi'], ['ρ', 'rho'], ['σ', 'sigma'],
  ['τ', 'tau'], ['υ', 'upsilon'], ['φ', 'phi'], ['χ', 'chi'], ['ψ', 'psi'], ['ω', 'omega'],
  ['Γ', 'GAMMA'], ['Δ', 'DELTA'], ['Θ', 'THETA'], ['Λ', 'LAMBDA'], ['Ξ', 'XI'], ['Π', 'PI'], ['Σ', 'SIGMA'], ['Φ', 'PHI'], ['Ψ', 'PSI'], ['Ω', 'OMEGA'],
];
const TO = new Map(SYM);
const FROM = new Map(SYM.map(([a, b]) => [b, a]));
for (const [a, b] of [['times', '×'], ['div', '÷'], ['DIVIDE', '÷'], ['leq', '≤'], ['geq', '≥'], ['LE', '≤'], ['GE', '≥'], ['inf', '∞'], ['INFINITY', '∞'],
  ['neq', '≠'], ['NEQ', '≠'], ['RARROW', '⇒'], ['LARROW', '⇐'], ['cdots', '⋯'], ['ldots', '…'], ['PLUSMINUS', '±'], ['CDOT', '⋅'], ['partial', '∂'],
  ['in', '∈'], ['approx', '≈'], ['SUM', '∑'], ['PROD', '∏'], ['INT', '∫'], ['OINT', '∮'], ['therefore', '∴'], ['because', '∵']]) FROM.set(a, b);

const WORDY = /^(sin|cos|tan|cot|sec|csc|log|ln|lim|max|min|exp|det|mod)$/;

function chars(s: string, plain: boolean): string {
  let out = '';
  for (const ch of s) {
    const k = TO.get(ch);
    if (k) out += ` ${k} `;
    else if (ch === ' ' || ch === '\u00a0') out += '~';
    else if ('{}#&^_"`'.includes(ch)) out += ` "${ch}" `;
    else out += ch;
  }
  return plain && /[A-Za-z가-힣]/.test(s) && !WORDY.test(s.trim()) ? ` "${s.replace(/"/g, '')}" ` : out;
}

const val = (e: El | undefined, n: string): string | undefined => el(e, n)?.a['m:val'];

export function ommlToScript(e: El): string {
  const kids = (x: El | undefined): string => (x ? els(x).map(ommlToScript).join(' ') : '');
  const g = (n: string): string => `{${kids(el(e, n)).trim() || '~'}}`;
  switch (e.n) {
    case 'm:r': {
      const plain = el(el(e, 'm:rPr'), 'm:nor') !== undefined;
      return chars(els(e, 'm:t').map(text).join(''), plain);
    }
    case 'm:f': return ` ${g('m:num')} over ${g('m:den')} `;
    case 'm:sSup': return ` ${g('m:e')} ^${g('m:sup')} `;
    case 'm:sSub': return ` ${g('m:e')} _${g('m:sub')} `;
    case 'm:sSubSup': return ` ${g('m:e')} _${g('m:sub')} ^${g('m:sup')} `;
    case 'm:sPre': return ` {} _${g('m:sub')} ^${g('m:sup')} ${g('m:e')} `;
    case 'm:rad': return el(e, 'm:deg') && els(el(e, 'm:deg')).some((x) => x.n !== 'm:ctrlPr')
      ? ` root ${g('m:deg')} of ${g('m:e')} ` : ` sqrt ${g('m:e')} `;
    case 'm:nary': {
      const pr = el(e, 'm:naryPr');
      const op = TO.get(val(pr, 'm:chr') ?? '∫') ?? 'sum';
      const has = (n: string): boolean => els(el(e, n)).some((x) => x.n !== 'm:ctrlPr');
      return ` ${op} ${has('m:sub') ? `_${g('m:sub')}` : ''} ${has('m:sup') ? `^${g('m:sup')}` : ''} ${g('m:e')} `;
    }
    case 'm:d': {
      const pr = el(e, 'm:dPr');
      const b = (s: string): string => (s === '' ? '.' : s === '{' || s === '}' ? s.replace('{', 'LBRACE').replace('}', 'RBRACE') : s);
      return ` LEFT ${b(val(pr, 'm:begChr') ?? '(')} ${els(e, 'm:e').map(kids).join(` ${val(pr, 'm:sepChr') ?? '|'} `)} RIGHT ${b(val(pr, 'm:endChr') ?? ')')} `;
    }
    case 'm:m': return ` matrix{${els(e, 'm:mr').map((r) => els(r, 'm:e').map(kids).join(' & ')).join(' # ')}} `;
    case 'm:eqArr': return ` eqalign{${els(e, 'm:e').map(kids).join(' # ')}} `;
    case 'm:bar': return ` ${val(el(e, 'm:barPr'), 'm:pos') === 'top' ? 'bar' : 'under'} ${g('m:e')} `;
    case 'm:acc': {
      const c = val(el(e, 'm:accPr'), 'm:chr') ?? '\u0302';
      const k: Record<string, string> = { '\u0305': 'bar', '\u0302': 'hat', '\u0303': 'tilde', '\u0307': 'dot', '\u0308': 'ddot', '\u20d7': 'vec', '\u0301': 'acute', '\u0300': 'grave' };
      return ` ${k[c] ?? 'hat'} ${g('m:e')} `;
    }
    case 'm:limLow': return ` ${kids(el(e, 'm:e'))} _${g('m:lim')} `;
    case 'm:limUpp': return ` ${g('m:e')} ^${g('m:lim')} `;
    case 'm:func': return ` ${kids(el(e, 'm:fName'))} ${g('m:e')} `;
    default: return /Pr$/.test(e.n) ? '' : kids(e);
  }
}

// ---- 스크립트 → OMML ----

type Tok = string;
const tokens = (s: string): Tok[] => s.match(/"[^"]*"|[A-Za-z]+|\d+(?:\.\d+)?|[+\-]{2}|!=|<=|>=|\s+|[\s\S]/g)?.filter((t) => !/^\s+$/.test(t)) ?? [];
const mr = (s: string, plain = false): string =>
  `<m:r>${plain ? '<m:rPr><m:nor/></m:rPr>' : ''}<w:rPr><w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math"/></w:rPr><m:t xml:space="preserve">${esc(s)}</m:t></m:r>`;

export function scriptToOmml(script: string): string {
  const t = tokens(script);
  let i = 0;
  const e = (x: string): string => `<m:e>${x}</m:e>`;
  const peek = (): string => (t[i] ?? '').toUpperCase();
  function group(stop: (s: string) => boolean, depth: number): string {
    let done = '';
    let prev = '';
    while (i < t.length && !stop(t[i])) {
      if (peek() === 'OVER' || peek() === 'ATOP') {
        i++;
        const den = scripts(depth);
        prev = `<m:f><m:num>${prev}</m:num><m:den>${den}</m:den></m:f>`;
        continue;
      }
      done += prev;
      prev = scripts(depth);
    }
    return done + prev;
  }
  function scripts(depth: number): string {
    const head = t[i] ?? '';
    let base = atom(depth);
    let sub = '';
    let sup = '';
    for (;;) {
      const k = peek();
      if (k === '_' || k === 'SUB') { i++; sub = atom(depth); } else if (k === '^' || k === 'SUP') { i++; sup = atom(depth); } else break;
    }
    const nary = FROM.get(head);
    if (nary && '∑∏∫∬∭∮'.includes(nary)) {
      const body = i < t.length && !/^(}|RIGHT|#|&|OVER)$/i.test(t[i]) ? scripts(depth) : '';
      return `<m:nary><m:naryPr><m:chr m:val="${nary}"/><m:limLoc m:val="${'∑∏'.includes(nary) ? 'undOvr' : 'subSup'}"/><m:subHide m:val="${sub ? 0 : 1}"/><m:supHide m:val="${sup ? 0 : 1}"/></m:naryPr><m:sub>${sub}</m:sub><m:sup>${sup}</m:sup>${e(body)}</m:nary>`;
    }
    if (sub && sup) base = `<m:sSubSup>${e(base)}<m:sub>${sub}</m:sub><m:sup>${sup}</m:sup></m:sSubSup>`;
    else if (sub) base = `<m:sSub>${e(base)}<m:sub>${sub}</m:sub></m:sSub>`;
    else if (sup) base = `<m:sSup>${e(base)}<m:sup>${sup}</m:sup></m:sSup>`;
    return base;
  }
  function rows(depth: number): string[][] {
    if (t[i] === '{') i++;
    const out: string[][] = [[]];
    while (i < t.length && t[i] !== '}') {
      out[out.length - 1].push(group((s) => s === '}' || s === '&' || s === '#', depth + 1));
      if (t[i] === '&') i++;
      else if (t[i] === '#') { i++; out.push([]); }
    }
    i++;
    return out;
  }
  function atom(depth: number): string {
    if (i >= t.length || depth > 60) { i++; return ''; }
    const k = t[i++];
    const u = k.toUpperCase();
    if (k === '{') { const r = group((s) => s === '}', depth + 1); i++; return r; }
    if (k === '~' || k === '`') return mr(' ');
    if (k[0] === '"') return mr(k.slice(1, -1), true);
    if (u === 'SQRT') return `<m:rad><m:radPr><m:degHide m:val="1"/></m:radPr><m:deg/>${e(atom(depth + 1))}</m:rad>`;
    if (u === 'ROOT') { const d = atom(depth + 1); if (peek() === 'OF') i++; return `<m:rad><m:deg>${d}</m:deg>${e(atom(depth + 1))}</m:rad>`; }
    if (u === 'LEFT') {
      const d = (s = ''): string => ({ LBRACE: '{', RBRACE: '}', '.': '' } as Record<string, string>)[s.toUpperCase()] ?? s;
      const b = d(t[i++]);
      const body = group((s) => s.toUpperCase() === 'RIGHT', depth + 1);
      i++;
      const c = d(t[i++]);
      return `<m:d><m:dPr><m:begChr m:val="${esc(b)}"/><m:endChr m:val="${esc(c)}"/></m:dPr>${e(body)}</m:d>`;
    }
    if (/^[PBD]?MATRIX$|^CASES$|^EQALIGN$|^PILE$/.test(u)) {
      const r = rows(depth);
      if (u === 'CASES' || u === 'EQALIGN' || u === 'PILE') {
        const arr = `<m:eqArr>${r.map((x) => e(x.join(mr(' ')))).join('')}</m:eqArr>`;
        return u === 'CASES' ? `<m:d><m:dPr><m:begChr m:val="{"/><m:endChr m:val=""/></m:dPr>${e(arr)}</m:d>` : arr;
      }
      const m = `<m:m>${r.map((x) => `<m:mr>${x.map(e).join('')}</m:mr>`).join('')}</m:m>`;
      const wrap: Record<string, [string, string]> = { PMATRIX: ['(', ')'], BMATRIX: ['[', ']'], DMATRIX: ['|', '|'] };
      const w = wrap[u];
      return w ? `<m:d><m:dPr><m:begChr m:val="${w[0]}"/><m:endChr m:val="${w[1]}"/></m:dPr>${e(m)}</m:d>` : m;
    }
    const acc: Record<string, string> = { BAR: '\u0305', HAT: '\u0302', TILDE: '\u0303', DOT: '\u0307', DDOT: '\u0308', VEC: '\u20d7' };
    if (acc[u]) return `<m:acc><m:accPr><m:chr m:val="${acc[u]}"/></m:accPr>${e(atom(depth + 1))}</m:acc>`;
    if (/^(RM|IT|BOLD|ROMAN)$/.test(u)) return '';
    if (k === '<=') return mr('≤');
    if (k === '>=') return mr('≥');
    const f = FROM.get(k);
    return mr(f ?? k, !f && WORDY.test(k));
  }
  let out = '';
  while (i < t.length) { out += group((s) => s === '}', 0); i++; }
  return `<m:oMath>${out}</m:oMath>`;
}
