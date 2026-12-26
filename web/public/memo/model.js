// MozziMemo 자료 형식 (PC 프로그램 mochi_memo/model.py 와 같아야 한다)
//   메모 = { id, title, body:[줄], images:{번호:그림}, color, alpha, top, show, fold, x, y, w, h, order, created, updated, deleted, lock, alarm }
//   줄   = { t:"p|dot|num|todo", on:체크, r:[[글, {b,i,u,s,c:"#색",z:"s|l|x"}]] }  또는  { t:"img", id, w:폭% }
export const COLORS = [["lemon", "레몬", "#FFF3B0"], ["apricot", "살구", "#FFE1BA"], ["peach", "복숭아", "#FFD5CA"], ["pink", "분홍", "#FFD8E7"], ["lilac", "라일락", "#E6DCFF"], ["sky", "하늘", "#D0E7FF"], ["mint", "민트", "#CBF2E7"], ["leaf", "연두", "#DEF3C3"], ["sand", "모래", "#EFE8DA"], ["gray", "회색", "#E6EAF0"], ["white", "흰색", "#FFFFFF"], ["navy", "남색", "#27346B", 1], ["forest", "숲", "#1F5142", 1], ["grape", "포도", "#4B2E6B", 1], ["brick", "벽돌", "#7A2E2E", 1], ["ink", "먹색", "#23272F", 1]];
export const INKS = [["", "기본"], ["#DC2626", "빨강"], ["#EA580C", "주황"], ["#CA8A04", "겨자"], ["#16A34A", "초록"], ["#0891B2", "청록"], ["#2563EB", "파랑"], ["#7C3AED", "보라"], ["#DB2777", "진분홍"], ["#64748B", "회색"], ["#0F172A", "검정"], ["#FFFFFF", "흰색"]];
export const colorOf = (id) => COLORS.find((c) => c[0] === id) || COLORS[0];
export const KEEP = 30 * 86400000;                 // 휴지통에 두는 기간
const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, "0")).join("");
export const newId = () => hex(8);
export const empty = () => [{ t: "p", r: [] }];
export function blank(o = {}) { const t = Date.now(); return { id: newId(), title: "", body: empty(), images: {}, color: "lemon", alpha: 100, top: false, show: true, fold: false, x: 40, y: 40, w: 300, h: 280, order: t, created: t, updated: t, deleted: 0, lock: null, alarm: null, ...o }; }

export const lineText = (b) => (b.t === "img" ? "" : (b.r || []).map((x) => x[0]).join(""));
export const plain = (n) => (n.body || []).map(lineText).join("\n").trim();
export const todos = (n) => { const l = (n.body || []).filter((b) => b.t === "todo" && lineText(b).trim()); return l.length ? [l.filter((b) => b.on).length, l.length] : null; };
export const isEmpty = (n) => !n.lock && !n.title.trim() && !plain(n) && !(n.body || []).some((b) => b.t === "img");
export const label = (n) => (n.lock && !n.body?.length ? "잠긴 메모" : n.title.trim() || plain(n).split("\n").find((l) => l.trim())?.trim().slice(0, 60) || "새 메모");
// 다른 프로그램에 붙여 넣거나 글 파일로 낼 때
export const toText = (n) => { let k = 0; return [n.title.trim(), ...(n.body || []).map((b) => { k = b.t === "num" ? k + 1 : 0; return (b.t === "todo" ? (b.on ? "[x] " : "[ ] ") : b.t === "dot" ? "- " : b.t === "num" ? k + ". " : b.t === "img" ? "(사진)" : "") + lineText(b); })].filter((l, i) => i || l).join("\r\n"); };

const STYLE = { b: 1, i: 1, u: 1, s: 1 }, CID = /^[a-z]{2,10}$/, HEX = /^#[0-9a-f]{6}$/i, PIC = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
const num = (v, d, a, b) => (Number.isFinite(+v) ? Math.min(b, Math.max(a, +v)) : d), str = (v, n) => (typeof v === "string" ? v.slice(0, n) : "");
export const cleanBody = (l) => { const out = (Array.isArray(l) ? l : []).slice(0, 5000).map((b) => {
  if (b?.t === "img") return /^[a-z0-9]{1,32}$/.test(b.id) ? { t: "img", id: b.id, w: num(b.w, 100, 10, 100) } : null;
  const r = (Array.isArray(b?.r) ? b.r : []).filter((x) => typeof x?.[0] === "string" && x[0]).map(([s, y]) => { const o = {}; for (const k in STYLE) if (y?.[k]) o[k] = 1; if (HEX.test(y?.c || "")) o.c = y.c.toUpperCase(); if (["s", "l", "x"].includes(y?.z)) o.z = y.z; return [s.slice(0, 100000), o]; });
  const o = { t: ["dot", "num", "todo"].includes(b?.t) ? b.t : "p", r }; if (o.t === "todo" && b.on) o.on = 1; return o; }).filter(Boolean); return out.length ? out : empty(); };
const cleanImages = (m) => Object.fromEntries(Object.entries(m && typeof m === "object" ? m : {}).filter(([k, v]) => /^[a-z0-9]{1,32}$/.test(k) && PIC.test(v)));
// 바깥에서 들어온 메모(백업 파일 · 동기화)는 아는 값만 남긴다
export function clean(n) {
  if (!n || typeof n !== "object" || !/^[a-z0-9]{4,40}$/.test(n.id)) return null; const t = Date.now(), k = n.lock;
  const lock = k && [k.salt, k.iv, k.data].every((v) => /^[A-Za-z0-9+/=]+$/.test(v || "")) ? { salt: k.salt, iv: k.iv, data: k.data, iter: num(k.iter, 310000, 1000, 2000000) } : null;
  return { id: n.id, title: lock ? "" : str(n.title, 200), body: lock ? [] : cleanBody(n.body), images: lock ? {} : cleanImages(n.images), color: CID.test(n.color) ? colorOf(n.color)[0] : "lemon", alpha: num(n.alpha, 100, 30, 100), top: !!n.top, show: n.show !== false, fold: !!n.fold, x: num(n.x, 40, -20000, 20000), y: num(n.y, 40, -20000, 20000), w: num(n.w, 270, 160, 4000), h: num(n.h, 270, 80, 4000), order: num(n.order, t, -1e15, 1e15), created: num(n.created, t, 0, 1e15), updated: num(n.updated, t, 0, 1e15), deleted: num(n.deleted, 0, 0, 1e15), lock, alarm: n.alarm?.at ? { at: num(n.alarm.at, 0, 0, 1e15), every: ["day", "week", "month"].includes(n.alarm.every) ? n.alarm.every : "", ...(n.alarm.next?.at > 0 && { next: { at: num(n.alarm.next.at, 0, 0, 1e15), every: ["day", "week", "month"].includes(n.alarm.next.every) ? n.alarm.next.every : "" } }) } : null };
}

/* ───── 잠금: 비밀번호로 내용을 암호화한다 (PBKDF2-SHA256 → AES-256-GCM). 비밀번호는 어디에도 남지 않는다 ───── */
const b64 = (u) => { let s = ""; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); }, un64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const ITER = 310000;
async function derive(pw, salt, iter) { const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw.normalize("NFC")), "PBKDF2", false, ["deriveKey"]); return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iter }, k, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]); }
export async function newKey(pw) { const salt = crypto.getRandomValues(new Uint8Array(16)); return { key: await derive(pw, salt, ITER), salt: b64(salt), iter: ITER }; }
export async function seal(n, k) { const iv = crypto.getRandomValues(new Uint8Array(12)), data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k.key, new TextEncoder().encode(JSON.stringify({ title: n.title, body: n.body, images: n.images }))); return { salt: k.salt, iter: k.iter, iv: b64(iv), data: b64(new Uint8Array(data)) }; }
export async function unseal(lock, k) { const d = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: un64(lock.iv) }, k.key, un64(lock.data)))); return { title: str(d.title, 200), body: cleanBody(d.body), images: cleanImages(d.images) }; }
// 비밀번호가 맞으면 { key, title, body, images }, 틀리면 null
export async function open(lock, pw) { const k = { key: await derive(pw, un64(lock.salt), lock.iter), salt: lock.salt, iter: lock.iter }; try { return { key: k, ...(await unseal(lock, k)) }; } catch { return null; } }

/* ───── 백업 파일 (.mozzimemo) ───── */
export const pack = (notes) => JSON.stringify({ app: "MozziMemo", v: 1, at: Date.now(), notes });
export function unpack(text) { let d; try { d = JSON.parse(text.replace(/^\uFEFF/, "")); } catch { return null; } if (d?.app !== "MozziMemo" || !Array.isArray(d.notes)) return null; return { at: d.at, notes: d.notes.map(clean).filter(Boolean) }; }

/* ───── 찾기 · 순서 ───── */
export const SORTS = [["manual", "내가 정한 순서"], ["updated", "수정한 날짜"], ["created", "만든 날짜"], ["text", "가나다순"]];
export function find(list, { q = "", filter = "all", sort = "updated" }) {
  const k = q.trim().toLowerCase().split(/\s+/).filter(Boolean), hay = (n) => (n.title + "\n" + plain(n)).toLowerCase();
  const l = list.filter((n) => (filter === "trash" ? n.deleted : !n.deleted) && (filter !== "show" || n.show) && (filter !== "hide" || !n.show) && k.every((w) => hay(n).includes(w)));
  const by = { manual: (a, b) => b.order - a.order, updated: (a, b) => b.updated - a.updated, created: (a, b) => b.created - a.created, text: (a, b) => label(a).localeCompare(label(b), "ko") };
  return l.sort(filter === "trash" ? (a, b) => b.deleted - a.deleted : by[sort] || by.updated);
}
// 다음 알림 시각 (되풀이)
export function nextAlarm(a, now = Date.now()) { if (!a.every) return null; const d = new Date(a.at), day = d.getDate(); let m = 0; while (d <= now) { if (a.every === "day") d.setDate(d.getDate() + 1); else if (a.every === "week") d.setDate(d.getDate() + 7); else { m++; const s = new Date(a.at); s.setDate(1); s.setMonth(s.getMonth() + m); s.setDate(Math.min(day, new Date(s.getFullYear(), s.getMonth() + 1, 0).getDate())); d.setTime(+s); } } return { at: +d, every: a.every }; }

/* ───── 자석 · 배치 (PC 와 같은 계산) ───── */
// r 을 다른 상자들(others)과 바깥 테두리(area)에 붙인다. gap: 메모 사이 간격
export function snap(r, others, area, near = 10, gap = 8) {
  const fit = (lo, size, s, e, l, h) => { let best = near + 1, to = lo; const t = (v) => { const d = Math.abs(v - lo); if (d < best) { best = d; to = v; } }; t(s); t(e - size); for (const [a, b, c, d] of others.map((o) => l(o))) if (h(c, d)) { t(b + gap); t(a - gap - size); t(a); t(b - size); } return to; };
  return { x: fit(r.x, r.w, area.x, area.x + area.w, (o) => [o.x, o.x + o.w, o.y, o.y + o.h], (c, d) => r.y < d + gap + near && r.y + r.h > c - gap - near), y: fit(r.y, r.h, area.y, area.y + area.h, (o) => [o.y, o.y + o.h, o.x, o.x + o.w], (c, d) => r.x < d + gap + near && r.x + r.w > c - gap - near) };
}
// kind: grid 바둑판 · top 위쪽 한 줄 · left 왼쪽 한 줄 · stack 겹쳐 놓기
export function arrange(kind, sizes, area, gap = 12) {
  const n = sizes.length; if (!n) return [];
  if (kind === "stack") return sizes.map((s, i) => ({ x: area.x + gap + (i % 12) * 28, y: area.y + gap + (i % 12) * 34 }));
  if (kind === "left") { const out = []; let x = area.x + gap, y = area.y + gap, wide = 0; for (const s of sizes) { if (y > area.y + gap && y + s.h > area.y + area.h) { x += wide + gap; y = area.y + gap; wide = 0; } out.push({ x, y }); y += s.h + gap; wide = Math.max(wide, s.w); } return out; }
  const rows = [[]]; let x = gap; for (const [i, s] of sizes.entries()) { if (rows.at(-1).length && x + s.w + gap > area.w) { rows.push([]); x = gap; } rows.at(-1).push(i); x += s.w + gap; }
  const hs = rows.map((r) => Math.max(...r.map((i) => sizes[i].h))), all = hs.reduce((a, b) => a + b, 0) + gap * (rows.length - 1), out = []; let y = kind === "grid" ? area.y + Math.max(gap, (area.h - all) / 2) : area.y + gap;
  rows.forEach((r, k) => { const w = r.reduce((a, i) => a + sizes[i].w, 0) + gap * (r.length - 1); let px = area.x + Math.max(gap, (area.w - w) / 2); for (const i of r) { out[i] = { x: Math.round(px), y: Math.round(y) }; px += sizes[i].w + gap; } y += hs[k] + gap; });
  return out;
}
