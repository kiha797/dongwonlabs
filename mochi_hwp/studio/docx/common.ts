// 두 방향 변환이 함께 쓰는 값들

/** 글꼴별 한 줄 높이(글자 크기의 몇 배인지). 실제 문서 프로그램에서 잰 값이다. */
export function lineFactor(font: string, east: boolean): number {
  if (/맑은 고딕|malgun/i.test(font)) return 1.725;
  if (/바탕|굴림|돋움|궁서|batang|gulim|dotum|gungsuh/i.test(font) && !/함초롬|hcr/i.test(font)) return 1.2925;
  if (/나눔|nanum/i.test(font)) return east ? 1.51 : 1.1625;
  if (east) return 1.3;
  if (/calibri|carlito/i.test(font)) return 1.2175;
  if (/times|arial|helvetica|liberation/i.test(font)) return 1.1425;
  return 1.1625;
}

export const isEast = (s: string): boolean => /[\u1100-\u11ff\u2e80-\ud7ff\uf900-\ufaff\uff00-\uffef]/.test(s);

/** 기호 글꼴(Wingdings 등)의 글자를 어디서나 보이는 글자로 바꾼다 */
const WING: Record<number, string> = {
  0x21: '✏', 0x22: '✂', 0x28: '☎', 0x2a: '✉', 0x46: '☞', 0x4a: '☺', 0x6c: '●', 0x6d: '❍', 0x6e: '■', 0x6f: '□', 0x70: '□', 0x71: '❑', 0x72: '❒',
  0x73: '◆', 0x74: '◆', 0x75: '◆', 0x76: '❖', 0x77: '◆', 0x78: '☒', 0x80: '⓪', 0x9e: '·', 0x9f: '•', 0xa1: '○', 0xa2: '○', 0xa3: '○', 0xa4: '◉',
  0xa7: '▪', 0xa8: '□', 0xaa: '✦', 0xab: '★', 0xac: '✶', 0xb2: '✧', 0xd8: '➢', 0xdc: '➲', 0xdf: '←', 0xe0: '→', 0xe1: '↑', 0xe2: '↓', 0xe8: '➔',
  0xef: '⇦', 0xf0: '⇨', 0xf1: '⇧', 0xf2: '⇩', 0xfb: '✗', 0xfc: '✓', 0xfd: '☒', 0xfe: '☑',
};
const SYMBOL: Record<number, string> = {
  0xb7: '•', 0xa8: '◆', 0xb0: '°', 0xb1: '±', 0xb4: '×', 0xb8: '÷', 0xa3: '≤', 0xb3: '≥', 0xb9: '≠', 0xbb: '≈', 0xae: '→', 0xac: '←', 0xad: '↑', 0xaf: '↓',
  0xde: '⇒', 0xa5: '∞', 0xe5: '∑', 0x61: 'α', 0x62: 'β', 0x64: 'δ', 0x65: 'ε', 0x67: 'γ', 0x6c: 'λ', 0x6d: 'μ', 0x70: 'π', 0x71: 'θ', 0x72: 'ρ', 0x73: 'σ',
  0x77: 'ω', 0x44: 'Δ', 0x57: 'Ω', 0x53: 'Σ', 0x2d: '−', 0xd7: '⋅', 0xe0: '◊', 0xd2: '®', 0xd3: '©', 0xd4: '™',
};

export function symbolChar(code: number, font: string): string {
  const c = code >= 0xf000 && code <= 0xf0ff ? code - 0xf000 : code;
  if (c < 0x100) {
    for (let i = 0; i < 10; i++) {
      if (/^wingdings$/i.test(font)) {
        if (c === 0x81 + i) return String.fromCodePoint(0x2460 + i);
        if (c === 0x8c + i) return String.fromCodePoint(0x2776 + i);
      }
    }
    if (/^wingdings 3$/i.test(font) && c > 0x20) return c === 0x26 || c === 0x22 ? '➤' : c === 0x7c || c === 0x74 ? '◀' : c === 0x70 ? '▲' : c === 0x71 ? '▼' : '▶';
    if (/^wingdings 2$/i.test(font) && c > 0x20) return c === 0x50 || c === 0x52 ? '✓' : c === 0x4f || c === 0x51 ? '✗' : c === 0x96 || c === 0x97 || c === 0x98 ? '●' : c === 0xa3 ? '□' : '■';
    const t = /^symbol$/i.test(font) ? SYMBOL[c] : /^wingdings/i.test(font) || code >= 0xf000 ? WING[c] : undefined;
    if (t) return t;
    if (code >= 0xf000) return /^symbol$/i.test(font) && c >= 0x20 && c < 0x7f ? String.fromCharCode(c) : c === 0xb7 ? '•' : '▪';
  }
  return String.fromCodePoint(code);
}

export function imageSize(b: Uint8Array): { w: number; h: number; ext: string } | null {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (b.length < 26) return null;
  if (b[0] === 0x89 && b[1] === 0x50) return { w: v.getUint32(16), h: v.getUint32(20), ext: 'png' };
  if (b[0] === 0x47 && b[1] === 0x49) return { w: v.getUint16(6, true), h: v.getUint16(8, true), ext: 'gif' };
  if (b[0] === 0x42 && b[1] === 0x4d) return { w: v.getInt32(18, true), h: Math.abs(v.getInt32(22, true)), ext: 'bmp' };
  if (b[0] === 0xff && b[1] === 0xd8) {
    for (let i = 2; i + 9 < b.length;) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { w: v.getUint16(i + 7), h: v.getUint16(i + 5), ext: 'jpg' };
      if (m === 0xff || (m >= 0xd0 && m <= 0xd9)) { i += m === 0xff ? 1 : 2; continue; }
      i += 2 + v.getUint16(i + 2);
    }
    return { w: 0, h: 0, ext: 'jpg' };
  }
  if (v.getUint32(0, true) === 1 && b.length > 44 && v.getUint32(40, true) === 0x464d4520) return { w: 0, h: 0, ext: 'emf' };
  if (v.getUint32(0, true) === 0x9ac6cdd7 || (v.getUint16(0, true) === 1 && v.getUint16(2, true) === 9)) return { w: 0, h: 0, ext: 'wmf' };
  if ((b[0] === 0x49 && b[1] === 0x49 && b[2] === 42) || (b[0] === 0x4d && b[1] === 0x4d && b[3] === 42)) return { w: 0, h: 0, ext: 'tif' };
  return null;
}

export const NUMFMT: Array<[string, string]> = [
  ['decimal', 'DIGIT'], ['decimalEnclosedCircle', 'CIRCLED_DIGIT'], ['decimalEnclosedCircleChinese', 'CIRCLED_DIGIT'],
  ['upperRoman', 'ROMAN_CAPITAL'], ['lowerRoman', 'ROMAN_SMALL'], ['upperLetter', 'LATIN_CAPITAL'], ['lowerLetter', 'LATIN_SMALL'],
  ['ganada', 'HANGUL_SYLLABLE'], ['chosung', 'HANGUL_JAMO'], ['koreanCounting', 'HANGUL_PHONETIC'], ['koreanDigital2', 'IDEOGRAPH'],
  ['koreanDigital', 'HANGUL_PHONETIC'], ['ideographDigital', 'IDEOGRAPH'], ['chineseCounting', 'IDEOGRAPH'],
];
