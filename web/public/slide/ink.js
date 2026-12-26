// 손글씨 한 획: 점 → 부드러운 선 → 슬라이드에 넣을 개체 (그리기 탭 · 발표 화면 공용)
import { item } from "./model.js";
const n1 = (v) => Math.round(v * 10) / 10;
// 가까운 점은 버리고 가운데 점을 지나는 곡선으로 잇는다
export const thin = (p, d = 1.5) => p.filter((q, i) => !i || i === p.length - 1 || Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) >= d);
export function curve(p) { if (p.length === 1) return [["M", ...p[0]], ["L", p[0][0] + 0.1, p[0][1]]]; const o = [["M", ...p[0]]]; for (let i = 1; i < p.length - 1; i++) o.push(["Q", p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2]); o.push(["L", ...p.at(-1)]); return o; }
export const dOf = (p) => curve(p).map(([k, ...v]) => k + v.map(n1).join(" ")).join("");
export function inkItem(pts, { c, w, hi }) { const p = thin(pts), X = p.map((q) => q[0]), Y = p.map((q) => q[1]), x = Math.min(...X), y = Math.min(...Y), W = Math.max(1, Math.max(...X) - x), H = Math.max(1, Math.max(...Y) - y); return item("shape", n1(x), n1(y), n1(W), n1(H), { ink: 1, ...(hi ? { hi: 1, lo: 0.5 } : {}), path: { w: n1(W), h: n1(H), c: curve(p.map(([a, b]) => [a - x, b - y])).map(([k, ...v]) => [k, ...v.map(n1)]) }, stroke: c, sw: w }); }
// 획의 점들 (지우개가 닿았는지 볼 때)
export const ptsOf = (it) => { const o = [], sx = it.w / (it.path.w || 1), sy = it.h / (it.path.h || 1); for (const [, ...v] of it.path.c) if (v.length) o.push([it.x + v.at(-2) * sx, it.y + v.at(-1) * sy]); return o; };
export const near = (p, x, y, r) => p.some((a, i) => { const b = p[i + 1] || a, dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L)) : 0; return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy) <= r; });
