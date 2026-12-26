// 색 계산. 색은 "#RRGGBB" · "#RRGGBBAA" 또는 디자인을 따라가는 이름("t:a0", 밝기를 바꾼 것은 "t:a0~40" = 40% 밝게, "~-25" = 25% 어둡게)
export const rgb = (h) => [0, 2, 4].map((i) => parseInt(h.replace("#", "").slice(i, i + 2), 16));
export const hexOf = (a) => "#" + a.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, "0")).join("").toUpperCase();
export function toHsl([r, g, b]) { r /= 255; g /= 255; b /= 255; const M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m; if (!d) return [0, 0, l]; const s = l > 0.5 ? d / (2 - M - m) : d / (M + m), h = M === r ? (g - b) / d + (g < b ? 6 : 0) : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h / 6, s, l]; }
export function fromHsl([h, s, l]) { const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q, f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; }; return s ? [f(h + 1 / 3), f(h), f(h - 1 / 3)].map((x) => x * 255) : [l, l, l].map((x) => x * 255); }
// n% 밝게(+) · 어둡게(-): 발표 파일이 쓰는 셈법과 같다
export const shade = (hex, n) => { const q = toHsl(rgb(hex)); q[2] = n > 0 ? q[2] * (1 - n / 100) + n / 100 : q[2] * (1 + n / 100); return hexOf(fromHsl(q)); };
export const TOKEN = /^t:(\w+)(?:~(-?\d+))?$/;
export function col(c, th) {
  if (!c || c === "none") return "transparent"; const m = TOKEN.exec(c); if (!m) return c;
  const h = (m[1][0] === "a" && /\d/.test(m[1][1]) ? th.a[+m[1][1]] : th[m[1]]) || "#000000"; return m[2] ? shade(h, +m[2]) : h;
}
export const lum = (h) => { const [r, g, b] = rgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const alpha = (hex, a) => (a >= 1 ? hex : hex.slice(0, 7) + Math.round(Math.max(0, a) * 255).toString(16).padStart(2, "0"));
export const STD = [["#C00000", "진한 빨강"], ["#FF0000", "빨강"], ["#FFC000", "주황"], ["#FFFF00", "노랑"], ["#92D050", "연한 녹색"], ["#00B050", "녹색"], ["#00B0F0", "연한 파랑"], ["#0070C0", "파랑"], ["#002060", "진한 파랑"], ["#7030A0", "자주"]];
const STEPS = { light: [-5, -15, -25, -35, -50], dark: [50, 35, 25, 15, 5], mid: [80, 60, 40, -25, -50], pale: [-10, -25, -50, -75, -90] };
// 색 판: 디자인 색 10가지 × 밝기 6단계 → [값, 보이는 색, 이름]
export function palette(th) {
  const base = [["t:bg", "배경 1"], ["t:ink", "텍스트 1"], ["t:bg2", "배경 2"], ["t:sub", "텍스트 2"], ...th.a.map((_, i) => ["t:a" + i, "강조 " + (i + 1)])], rows = [base.map(([k, n]) => [k, col(k, th), n])];
  const st = base.map(([k]) => { const l = toHsl(rgb(col(k, th)))[2]; return l > 0.93 ? STEPS.light : l < 0.08 ? STEPS.dark : l > 0.8 ? STEPS.pale : STEPS.mid; });
  for (let r = 0; r < 5; r++) rows.push(base.map(([k, n], i) => { const d = st[i][r], v = `${k}~${d}`; return [v, col(v, th), `${n}, ${Math.abs(d)}% 더 ${d > 0 ? "밝게" : "어둡게"}`]; })); return rows;
}
