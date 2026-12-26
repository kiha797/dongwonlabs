// 애니메이션과 전환 효과의 이름표: 이름 · 그림 · 방향 · 기본 시간, 그리고 무엇이 언제 움직이는지(시간표)
const DIR4 = [["b", "아래에서"], ["l", "왼쪽에서"], ["r", "오른쪽에서"], ["t", "위에서"]], DIR8 = [["b", "아래에서"], ["bl", "왼쪽 아래에서"], ["l", "왼쪽에서"], ["tl", "왼쪽 위에서"], ["t", "위에서"], ["tr", "오른쪽 위에서"], ["r", "오른쪽에서"], ["br", "오른쪽 아래에서"]];
const SPLIT = [["vi", "세로 안쪽으로"], ["vo", "세로 바깥쪽으로"], ["hi", "가로 안쪽으로"], ["ho", "가로 바깥쪽으로"]], SHAPE = [["circle.i", "원형 · 안쪽으로"], ["circle.o", "원형 · 바깥쪽으로"], ["box.i", "상자 · 안쪽으로"], ["box.o", "상자 · 바깥쪽으로"], ["diamond.i", "다이아몬드 · 안쪽으로"], ["diamond.o", "다이아몬드 · 바깥쪽으로"], ["plus.i", "더하기 · 안쪽으로"], ["plus.o", "더하기 · 바깥쪽으로"]];
const WHEEL = [["1", "1개 살"], ["2", "2개 살"], ["3", "3개 살"], ["4", "4개 살"], ["8", "8개 살"]], BARS = [["h", "가로"], ["v", "세로"]], ZOOM = [["obj", "개체 가운데"], ["slide", "슬라이드 가운데"]];
// [이름, 그림, 기본 시간(초), 고를 수 있는 방향, 처음 방향]
const IO = {
  fade: ["밝기 변화", "an-fade", 0.5], fly: ["날아오기", "an-fly", 0.5, DIR8, "b"], float: ["떠오르기", "an-float", 1, [["u", "위로"], ["d", "아래로"]], "u"], split: ["나누기", "an-split", 0.5, SPLIT, "vi"], wipe: ["닦아내기", "an-wipe", 0.5, DIR4, "b"], shape: ["도형", "an-shape", 2, SHAPE, "circle.i"],
  wheel: ["시계 방향 회전", "an-wheel", 2, WHEEL, "1"], bars: ["실선 무늬", "an-bars", 0.5, BARS, "h"], grow: ["확대 및 회전", "an-grow", 1], zoom: ["확대/축소", "an-zoom", 0.5, ZOOM, "obj"], swivel: ["회전", "an-swivel", 2], bounce: ["바운드", "an-bounce", 2],
};
const COLOR = "color";
export const FX = {
  entr: { appear: ["나타내기", "an-appear", 0], ...IO },
  emph: { pulse: ["펄스", "an-pulse", 0.5], fillcolor: ["채우기 색", "an-fillcolor", 2, COLOR, "t:a1"], teeter: ["흔들기", "an-teeter", 1], spin: ["회전", "an-spin", 2, [["90", "90° 시계 방향"], ["180", "180° 시계 방향"], ["360", "360° 시계 방향"], ["720", "두 바퀴 시계 방향"], ["-90", "90° 시계 반대 방향"], ["-180", "180° 시계 반대 방향"], ["-360", "360° 시계 반대 방향"], ["-720", "두 바퀴 시계 반대 방향"]], "360"], growshrink: ["크게/작게", "an-growshrink", 2, [["25", "아주 작게"], ["50", "작게"], ["150", "크게"], ["400", "아주 크게"]], "150"], desat: ["흐리기", "an-desat", 0.5], darken: ["어둡게", "an-darken", 0.5], lighten: ["밝게", "an-lighten", 0.5], transp: ["투명", "an-transp", 0, [["25", "25%"], ["50", "50%"], ["75", "75%"], ["100", "100%"]], "50"], linecolor: ["선 색", "an-linecolor", 2, COLOR, "t:a1"] },
  exit: { appear: ["사라지기", "an-appear", 0], ...IO, fly: ["날아가기", ...IO.fly.slice(1)], float: ["가라앉기", "an-float", 1, [["d", "아래로"], ["u", "위로"]], "d"], grow: ["축소 및 회전", ...IO.grow.slice(1)] },
  path: { line: ["선", "path-line", 2, [["d", "아래로"], ["l", "왼쪽으로"], ["r", "오른쪽으로"], ["u", "위로"]], "d"], arc: ["원호", "path-arc", 2, [["d", "아래로"], ["l", "왼쪽으로"], ["r", "오른쪽으로"], ["u", "위로"]], "d"], turn: ["회전", "path-turn", 2, [["d", "아래로"], ["dr", "오른쪽 아래로"], ["u", "위로"], ["ur", "오른쪽 위로"]], "dr"], circle: ["도형", "path-circle", 2, [["circle", "원형"], ["diamond", "다이아몬드"], ["square", "사각형"], ["tri", "이등변 삼각형"]], "circle"], loop: ["반복", "path-loop", 2, [["h", "가로 8자"], ["v", "세로 8자"]], "h"] },
};
export const CLS = [["entr", "나타내기"], ["emph", "강조"], ["exit", "끝내기"], ["path", "이동 경로"]];
// 이동 경로: 슬라이드 너비 · 높이를 1로 본 좌표
const Q = 0.5523, circ = (rx, ry, cx, cy) => `M 0 0 C ${rx * Q} 0 ${rx} ${ry - ry * Q} ${rx} ${ry} C ${rx} ${ry + ry * Q} ${rx * Q} ${2 * ry} 0 ${2 * ry} C ${-rx * Q} ${2 * ry} ${-rx} ${ry + ry * Q} ${-rx} ${ry} C ${-rx} ${ry - ry * Q} ${-rx * Q} 0 0 0 Z`.replace(/-?\d*\.\d{5,}/g, (v) => (+v).toFixed(5)); void 0;
export const PATHS = {
  line: { d: "M 0 0 L 0 0.25", l: "M 0 0 L -0.25 0", r: "M 0 0 L 0.25 0", u: "M 0 0 L 0 -0.25" },
  arc: { d: "M 0 0 C 0.04 0.12 0.21 0.12 0.25 0", u: "M 0 0 C 0.04 -0.12 0.21 -0.12 0.25 0", l: "M 0 0 C -0.07 0.07 -0.07 0.18 0 0.25", r: "M 0 0 C 0.07 0.07 0.07 0.18 0 0.25" },
  turn: { d: "M 0 0 L 0.07 0 C 0.1 0 0.125 0.05 0.125 0.11 L 0.125 0.25", dr: "M 0 0 L 0 0.11 C 0 0.18 0.03 0.25 0.07 0.25 L 0.14 0.25", u: "M 0 0 L 0.07 0 C 0.1 0 0.125 -0.05 0.125 -0.11 L 0.125 -0.25", ur: "M 0 0 L 0 -0.11 C 0 -0.18 0.03 -0.25 0.07 -0.25 L 0.14 -0.25" },
  circle: { circle: circ(0.07, 0.125), diamond: "M 0 0 L 0.07 0.125 L 0 0.25 L -0.07 0.125 Z", square: "M 0 0 L 0.14 0 L 0.14 0.25 L 0 0.25 Z", tri: "M 0 0 L 0.07 0.22 L -0.07 0.22 Z" },
  loop: { h: "M 0 0 C 0.03 -0.1 0.12 -0.1 0.12 0 C 0.12 0.1 0.03 0.1 0 0 C -0.03 -0.1 -0.12 -0.1 -0.12 0 C -0.12 0.1 -0.03 0.1 0 0 Z", v: "M 0 0 C 0.06 0.05 0.06 0.21 0 0.21 C -0.06 0.21 -0.06 0.05 0 0 C 0.06 -0.05 0.06 -0.21 0 -0.21 C -0.06 -0.21 -0.06 -0.05 0 0 Z" },
};
export const pathOf = (a) => a.path || PATHS[a.fx]?.[a.o] || PATHS.line.d;
export const fxOf = (a) => FX[a.cls]?.[a.fx] || ["사용자 지정", "path-line", 2], fxName = (a) => fxOf(a)[0], optsOf = (a) => fxOf(a)[3];

/* 전환: [이름, 그림, 기본 시간, 방향들, 처음 방향] */
const S8 = [["r", "오른쪽에서"], ["t", "위에서"], ["l", "왼쪽에서"], ["b", "아래에서"], ["tr", "오른쪽 위에서"], ["br", "오른쪽 아래에서"], ["tl", "왼쪽 위에서"], ["bl", "왼쪽 아래에서"]], LR = [["r", "오른쪽에서"], ["l", "왼쪽에서"]], VH = [["v", "세로"], ["h", "가로"]];
export const TR = {
  none: ["없음", "tr-none", 0], morph: ["모양 이어 바꾸기", "tr-morph", 2], fade: ["밝기 변화", "tr-fade", 0.7, [["", "부드럽게"], ["blk", "검은색으로"]], ""], push: ["밀어내기", "tr-push", 1, DIR4, "b"], wipe: ["닦아내기", "tr-wipe", 1, S8, "r"], split: ["나누기", "tr-split", 1.5, SPLIT, "vo"], reveal: ["나타내기", "tr-reveal", 3.4, [["r", "오른쪽에서 부드럽게"], ["l", "왼쪽에서 부드럽게"], ["r.blk", "오른쪽에서 검은색으로"], ["l.blk", "왼쪽에서 검은색으로"]], "r"], bars: ["실선 무늬", "tr-bars", 1, VH, "v"], shape: ["도형", "tr-shape", 1, [["circle", "원형"], ["diamond", "다이아몬드"], ["plus", "더하기"], ["in", "안쪽으로"], ["out", "바깥쪽으로"]], "circle"], uncover: ["당기기", "tr-uncover", 1, S8, "r"], cover: ["덮기", "tr-cover", 1, S8, "r"], flash: ["깜박이기", "tr-flash", 1],
  blinds: ["블라인드", "tr-blinds", 1.6, VH, "v"], clock: ["시계", "tr-clock", 1, [["cw", "시계 방향"], ["ccw", "시계 반대 방향"], ["wedge", "쐐기"]], "cw"], checker: ["바둑판 무늬", "tr-checker", 1.6, [["l", "왼쪽에서"], ["t", "위에서"]], "l"], dissolve: ["흩어 뿌리기", "tr-dissolve", 1.2], flip: ["뒤집기", "tr-flip", 1.2, LR, "r"], cube: ["큐브", "tr-cube", 1.2, S8.slice(0, 4), "r"], doors: ["문", "tr-doors", 1.4, VH, "v"], window: ["창", "tr-window", 1.4, VH, "v"], zoom: ["확대/축소", "tr-zoom", 1.2, [["in", "확대"], ["out", "축소"], ["rot", "확대 및 회전"]], "in"], pan: ["이동", "tr-pan", 1, DIR4, "b"], gallery: ["갤러리", "tr-gallery", 1.6, LR, "r"],
};
export const trOf = (s) => (s?.tr && TR[s.tr.k] ? s.tr : { k: "none" });

/* 시간표: 클릭마다 무엇이 언제 시작하는지. 글상자를 단락별로 나타내면 단락마다 한 번씩 */
export function parts(s, a) {                                              // 단락 묶음 [[0],[1,2],…] 또는 null(통째로)
  if (a.by !== "p") return [null]; const it = s.items.find((i) => i.id === a.it), p = it?.tx?.p; if (!p) return [null]; const o = []; p.forEach((x, i) => { if (!x.r.some((r) => r.t || r.f)) return; if (!o.length || !(x.lv > 0)) o.push([i]); else o.at(-1).push(i); }); return o.length ? o : [null];
}
export function steps(s) {
  const o = []; let g = null, base = 0, end = 0;
  for (const a of s.an || []) { if (!s.items.some((i) => i.id === a.it || "g:" + i.g === a.it)) continue; parts(s, a).forEach((ps, n) => { const st = n && a.st === "with" ? "with" : n && a.st === "after" ? "after" : a.st || "click"; if (st === "click" || !g) { g = { auto: st !== "click", l: [] }; o.push(g); base = end = 0; } if (st === "after") base = end; const at = base + (a.delay || 0), d = a.d ?? 0.5; g.l.push({ a, ps, at, d }); end = Math.max(end, at + d); g.len = end; }); }
  return o;
}
// 슬라이드 위에 붙는 번호 (0 = 저절로 시작)
export const numbers = (s) => { const m = new Map(); let n = 0; for (const a of s.an || []) { if ((a.st || "click") === "click") n++; if (!m.has(a.id)) m.set(a.id, n); if (a.by === "p" && (a.st || "click") === "click") n += parts(s, a).length - 1; } return m; };
