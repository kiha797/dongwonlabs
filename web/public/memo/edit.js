// 메모 글 편집기. 줄마다 <div data-t="p|dot|num|todo|img"> 하나. 저장 형식은 model.js 의 body 와 같다
import { cleanBody } from "./model.js";
const SIZE = { s: "2", l: "5", x: "6" }, ZIS = { 1: "s", 2: "s", 4: "l", 5: "l", 6: "x", 7: "x" }, URLS = /\bhttps?:\/\/[^\s<>"'`]+|\bwww\.[^\s<>"'`]+\.[^\s<>"'`]+/g;
const TAG = { b: "b", i: "i", u: "u", s: "s" }, CMD = { b: "bold", i: "italic", u: "underline", s: "strikeThrough" }, KEYOF = { B: "b", STRONG: "b", I: "i", EM: "i", U: "u", S: "s", STRIKE: "s", DEL: "s" };
const len = (b) => (b.t === "img" ? 0 : b.r.reduce((a, x) => a + x[0].length, 0)), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const join = (r) => r.reduce((o, [s, y]) => { if (!s) return o; const p = o.at(-1); if (p && same(p[1], y)) p[0] += s; else o.push([s, y]); return o; }, []);
const order = (y) => { const o = {}; for (const k of ["b", "i", "u", "s", "c", "z"]) if (y[k]) o[k] = y[k]; return o; };
const cut = (r, a, b) => { const out = []; let p = 0; for (const [s, y] of r) { const f = Math.max(0, a - p), t = Math.min(s.length, b - p); if (t > f) out.push([s.slice(f, t), y]); p += s.length; } return out; };
const live = new Set();                             // 화면의 모든 편집기 (인터넷 주소 밑줄을 한꺼번에 그린다)
const paint = () => { if (!globalThis.CSS?.highlights) return; const l = [...live].flatMap((e) => e.links.map((x) => x.range)); l.length ? CSS.highlights.set("mz-link", new Highlight(...l)) : CSS.highlights.delete("mz-link"); };

export function editor(host, { change, images, onlink, onimage, readonly }) {
  host.contentEditable = readonly ? "false" : "true"; host.spellcheck = false;
  const me = { links: [] }; live.add(me);
  let hist = [], at = -1, last = 0, burst = false, comp = false;

  /* 그리기 · 읽기 */
  const run = ([s, y]) => { let n = document.createTextNode(s); if (y.c || y.z) { const f = document.createElement("font"); if (y.c) f.color = y.c; if (y.z) f.size = SIZE[y.z]; f.append(n); n = f; } for (const k in TAG) if (y[k]) { const e = document.createElement(TAG[k]); e.append(n); n = e; } return n; };
  const row = (b) => {
    const d = document.createElement("div"); d.dataset.t = b.t;
    if (b.t === "img") { d.contentEditable = "false"; d.dataset.id = b.id; d.dataset.w = b.w; const s = document.createElement("span"), i = document.createElement("img"), g = document.createElement("i"); i.src = images()[b.id] || ""; i.alt = "사진"; i.draggable = false; s.style.width = b.w + "%"; s.append(i, g); d.append(s); return d; }
    if (b.on) d.dataset.on = "1"; const r = b.r.filter((x) => x[0]); r.length ? d.append(...r.map(run)) : d.append(document.createElement("br")); return d;
  };
  const read = () => {
    const out = []; let cur = null;
    const put = (s, y) => { if (!cur) out.push((cur = { t: "p", r: [] })); cur.r.push([s.replace(/\u00a0/g, " ").replace(/[\u200b\ufeff\r\n]/g, ""), order(y)]); };
    const walk = (n, y) => {
      if (n.nodeType === 3) return put(n.nodeValue, y); if (n.nodeType !== 1) return;
      if (n.tagName === "BR") { if (n.nextSibling && n.parentNode !== host) { const t = cur?.t || "p"; out.push((cur = { t, r: [] })); } return; }
      if (n.dataset.t === "img") { out.push({ t: "img", id: n.dataset.id, w: +n.dataset.w }); cur = null; return; }
      if (/^(DIV|P|LI)$/.test(n.tagName)) { out.push((cur = { t: n.dataset.t || "p", r: [] })); if (n.dataset.on && cur.t === "todo") cur.on = 1; for (const c of n.childNodes) walk(c, y); if (n.parentNode === host) cur = null; return; }
      const z = { ...y }; if (KEYOF[n.tagName]) z[KEYOF[n.tagName]] = 1; if (n.tagName === "FONT") { if (n.color) z.c = n.color.toUpperCase(); if (n.size) { const s = ZIS[n.size]; if (s) z.z = s; else delete z.z; } }
      for (const c of n.childNodes) walk(c, z);
    };
    for (const c of host.childNodes) walk(c, {});
    for (const b of out) if (b.r) b.r = join(b.r); return cleanBody(out);
  };
  const render = (body) => { const y = host.scrollTop; host.replaceChildren(...body.map(row)); host.scrollTop = y; };

  /* 커서 자리 ↔ [줄, 글자 수] */
  const locate = (node, off) => { if (node === host) { const n = host.children.length; if (off >= n) { const d = host.children[n - 1]; return [n - 1, d?.textContent.length || 0]; } return [off, 0]; } let d = node; while (d && d.parentNode !== host) d = d.parentNode; if (!d) return null; const r = document.createRange(); r.setStart(d, 0); r.setEnd(node, off); return [[...host.childNodes].indexOf(d), r.toString().length]; };
  const spot = (l, o) => { const d = host.children[Math.min(l, host.children.length - 1)]; if (!d) return [host, 0]; if (d.dataset.t === "img") return [host, l]; const w = document.createTreeWalker(d, 4); let n, e = null; while ((n = w.nextNode())) { e = n; if (o <= n.length) return [n, o]; o -= n.length; } return e ? [e, e.length] : [d, 0]; };
  const sel = () => { const s = getSelection(); if (!s.rangeCount || !host.contains(s.anchorNode)) return null; const r = s.getRangeAt(0), a = locate(r.startContainer, r.startOffset), b = locate(r.endContainer, r.endOffset); return a && b && { a, b, empty: s.isCollapsed }; };
  const pick = (a, b = a) => { const s = getSelection(), r = document.createRange(); r.setStart(...spot(...a)); r.setEnd(...spot(...b)); s.removeAllRanges(); s.addRange(r); const d = host.children[b[0]]; if (d) { const p = d.getBoundingClientRect(), h = host.getBoundingClientRect(); if (p.bottom > h.bottom) host.scrollTop += p.bottom - h.bottom + 6; else if (p.top < h.top) host.scrollTop -= h.top - p.top + 6; } };

  const relink = () => { me.links = []; [...host.children].forEach((d, l) => { if (d.dataset.t === "img") return; for (const m of d.textContent.matchAll(URLS)) { const u = m[0].replace(/[.,)\]}!?;:'"]+$/, ""), r = document.createRange(); r.setStart(...spot(l, m.index)); r.setEnd(...spot(l, m.index + u.length)); me.links.push({ l, a: m.index, b: m.index + u.length, url: /^http/i.test(u) ? u : "https://" + u, range: r }); } }); paint(); };
  // 바뀜 기록: 빠르게 이어 친 글자는 한 번에 되돌린다
  const changed = (step, how = 1) => { const b = read(), j = JSON.stringify(b); if (hist[at]?.j === j) return; const now = Date.now(), e = { j, s: sel() }; hist.length = at + 1; if (!step && burst === how && now - last < 700 && at > 0) hist[at] = e; else { hist.push(e); if (hist.length > 200) hist.shift(); at = hist.length - 1; } burst = step ? false : how; last = now; if (!comp) relink(); change(b); };
  const edit = (fn) => { const b = read(), s = sel() || { a: [b.length - 1, len(b.at(-1))], b: [b.length - 1, len(b.at(-1))], empty: true }, r = fn(b, s); if (!r) return; const n = cleanBody(r.body || b); render(n); if (r.at) pick(r.at, r.to); changed(true); };
  const go = (d) => { if (!hist[at + d]) return; at += d; const e = hist[at], b = JSON.parse(e.j); render(b); relink(); burst = false; host.focus({ preventScroll: true }); if (e.s) pick(e.s.b); change(b); };

  /* 자료를 바꾸는 일 */
  const remove = (b, s) => { const [l, o] = s.a, [m, p] = s.b; if (l === m && o === p) return b; const f = b[l], t = b[m]; if (f.t === "img") { b.splice(l, m - l + (t.t === "img" ? 1 : 0)); if (t.t !== "img") t.r = cut(t.r, p, 1e9); if (!b.length) b.push({ t: "p", r: [] }); if (!b[l] || b[l].t === "img") b.splice(l, 0, { t: "p", r: [] }); return b; } f.r = [...cut(f.r, 0, o), ...(t.t === "img" ? [] : cut(t.r, p, 1e9))]; b.splice(l + 1, m - l); return b; };
  const insert = (rows) => edit((b, s) => {
    if (!s.empty) remove(b, s); let [l, o] = s.a; if (b[l].t === "img") { b.splice(l + 1, 0, { t: "p", r: [] }); l++; o = 0; }
    const f = b[l], head = cut(f.r, 0, o), tail = cut(f.r, o, 1e9), one = rows.length === 1 && rows[0].t === "p"; if (one) { f.r = [...head, ...rows[0].r, ...tail]; return { at: [l, o + len(rows[0])] }; }
    const mid = rows.map((x) => ({ ...x })), blank = !head.length; if (!blank && mid[0].t === "p") { f.r = [...head, ...mid.shift().r]; } else if (!blank) f.r = head;
    const z = mid.at(-1); let end; if (z.t === "img") { mid.push({ t: "p", r: tail }); end = [l + mid.length - (blank ? 1 : 0), 0]; } else { end = [l + mid.length - (blank ? 1 : 0), len(z)]; z.r = [...z.r, ...tail]; }
    b.splice(blank ? l : l + 1, blank ? 1 : 0, ...mid); return { at: end };
  });
  const range = (b, s) => { const l = []; for (let i = s.a[0]; i <= s.b[0]; i++) if (b[i].t !== "img") l.push(i); return l; };
  const kind = (t) => edit((b, s) => { const l = range(b, s); if (!l.length) return; const off = l.every((i) => b[i].t === t); for (const i of l) { b[i].t = off ? "p" : t; if (b[i].t !== "todo") delete b[i].on; } return { at: s.a, to: s.b }; });
  const style = (k, v) => {
    const s = sel(); host.focus({ preventScroll: true });
    if (!s || s.empty) { document.execCommand("styleWithCSS", false, false); if (CMD[k]) document.execCommand(CMD[k]); else if (k === "c") document.execCommand("foreColor", false, v || getComputedStyle(host).color); else document.execCommand("fontSize", false, v ? SIZE[v] : "3"); return; }
    edit((b, s) => { const part = (i) => [i === s.a[0] ? s.a[1] : 0, i === s.b[0] ? s.b[1] : len(b[i])], l = range(b, s), val = CMD[k] ? !l.every((i) => cut(b[i].r, ...part(i)).every((x) => x[1][k])) : v; for (const i of l) { const [p, q] = part(i); b[i].r = join([...cut(b[i].r, 0, p), ...cut(b[i].r, p, q).map(([t, y]) => { const z = { ...y }; if (val) z[k] = val === true ? 1 : val; else delete z[k]; return [t, order(z)]; }), ...cut(b[i].r, q, 1e9)]); } return { at: s.a, to: s.b }; });
  };
  const toggle = (l) => edit((b, s) => { if (b[l]?.t !== "todo") return; if (b[l].on) delete b[l].on; else b[l].on = 1; return { at: s.a, to: s.b }; });
  const width = (d, w, done) => { w = Math.round(Math.min(100, Math.max(10, w))); d.dataset.w = w; d.firstChild.style.width = w + "%"; if (done) changed(true); };

  /* 키보드 */
  const KEYS = { KeyB: ["b"], KeyI: ["i"], KeyU: ["u"] };
  host.addEventListener("keydown", (e) => {
    const c = e.ctrlKey || e.metaKey, s = sel(); if (e.isComposing) return;
    if (c && !e.altKey) {
      const k = e.code; if (k === "KeyZ") { e.preventDefault(); return go(e.shiftKey ? 1 : -1); } if (k === "KeyY") { e.preventDefault(); return go(1); }
      if (KEYS[k] && !e.shiftKey) { e.preventDefault(); return style(KEYS[k][0]); } if (e.shiftKey && k === "KeyX") { e.preventDefault(); return style("s"); }
      if (e.shiftKey && /^Digit[789]$/.test(k)) { e.preventDefault(); return kind({ 7: "num", 8: "dot", 9: "todo" }[k[5]]); }
      if (e.key === "Enter" && s) { e.preventDefault(); return toggle(s.a[0]); } if (k === "KeyA") return;
    }
    const pic = host.querySelector(".sel"); if (pic && (e.key === "Delete" || e.key === "Backspace")) { e.preventDefault(); return drop(pic); }
    if (!s) return; const multi = s.a[0] !== s.b[0];
    // 여러 줄을 고르고 글자를 치면 먼저 지운 다음 넣는다 (한글 입력도 포함)
    if (multi && !c && !e.altKey && (e.key.length === 1 || e.key === "Enter" || (e.keyCode === 229 && /^(Key|Digit)/.test(e.code)))) edit((b, s) => { remove(b, s); return { at: s.a }; });
    if (e.key === "Tab" && !c && !e.shiftKey) { e.preventDefault(); return document.execCommand("insertText", false, "\t"); }
    if ((e.key === "Backspace" || e.key === "Delete") && multi) { e.preventDefault(); return edit((b, s) => { remove(b, s); return { at: s.a }; }); }
    if (e.key === "Backspace" && s.empty && s.a[1] === 0) { const l = s.a[0], t = host.children[l]?.dataset.t; if (!t) return; e.preventDefault(); return edit((b) => { if (b[l].t !== "p" && b[l].t !== "img") { b[l].t = "p"; delete b[l].on; return { at: [l, 0] }; } if (!l) return; const p = b[l - 1]; if (p.t === "img") { b.splice(l - 1, 1); return { at: [l - 1, 0] }; } const o = len(p); p.r = join([...p.r, ...(b[l].r || [])]); b.splice(l, 1); return { at: [l - 1, o] }; }); }
    if (e.key === "Delete" && s.empty) { const l = s.a[0], d = host.children[l]; if (d?.dataset.t !== "img" && s.a[1] === d?.textContent.length) { e.preventDefault(); return edit((b) => { const n = b[l + 1]; if (!n) return; if (n.t !== "img") b[l].r = join([...b[l].r, ...n.r]); b.splice(l + 1, 1); return { at: s.a }; }); } }
    if (e.key === "Enter" && !c) { e.preventDefault(); edit((b, s) => { if (!s.empty) remove(b, s); const [l, o] = s.a, f = b[l]; if (f.t === "img") { b.splice(l + 1, 0, { t: "p", r: [] }); return { at: [l + 1, 0] }; } if (f.t !== "p" && !len(f)) { f.t = "p"; delete f.on; return { at: [l, 0] }; } const n = { t: f.t, r: cut(f.r, o, 1e9) }; f.r = cut(f.r, 0, o); if (f.on && !o) { n.on = 1; delete f.on; } b.splice(l + 1, 0, n); return { at: [l + 1, 0] }; }); }
  });
  const drop = (d) => { const l = [...host.children].indexOf(d); edit((b) => { b.splice(l, 1); if (!b.length) b.push({ t: "p", r: [] }); return { at: [Math.min(l, b.length - 1), 0] }; }); host.focus({ preventScroll: true }); };
  // 화면 자판(휴대폰)은 keydown 이 안 오므로 여기서도 줄바꿈 · 되돌리기를 받는다
  host.addEventListener("beforeinput", (e) => { if (e.inputType === "historyUndo" || e.inputType === "historyRedo") { e.preventDefault(); go(e.inputType === "historyUndo" ? -1 : 1); } });
  const AUTO = [[/^[-*•] $/, "dot"], [/^\[ ?\] $/, "todo"], [/^\[[xX]\] $/, "todo", 1], [/^1[.)] $/, "num"]];
  host.addEventListener("input", (e) => {
    if (comp) return changed();
    if (![...host.childNodes].every((d) => d.nodeType === 1 && d.dataset.t && ![...d.children].some((x) => /^(DIV|P)$/.test(x.tagName))) || !host.firstChild) { const s = sel(), b = read(); render(b); if (s) pick([Math.min(s.b[0], b.length - 1), s.b[1]]); }
    if (e.inputType === "insertParagraph") { const s = sel(), d = s && host.children[s.a[0]]; if (d?.dataset.on) { delete d.dataset.on; } }
    if (e.data === " ") { const s = sel(), d = s && host.children[s.a[0]], a = d?.dataset.t === "p" && AUTO.find((x) => x[0].test(d.textContent.slice(0, s.a[1]).replace(/\u00a0/g, " "))); if (a) { changed(true); return edit((b, s) => { const f = b[s.a[0]]; f.r = cut(f.r, s.a[1], 1e9); f.t = a[1]; if (a[2]) f.on = 1; return { at: [s.a[0], 0] }; }); } }
    changed(false, /^delete/.test(e.inputType) ? 2 : 1);
  });
  host.addEventListener("compositionstart", () => { comp = true; }); host.addEventListener("compositionend", () => { comp = false; changed(); });

  /* 붙여 넣기 · 복사 */
  const fromText = (t) => t.replace(/\r\n?/g, "\n").replace(/\n$/, "").split("\n").map((l) => { const m = l.match(/^\[([ xX])\] (.*)$/); return m ? { t: "todo", r: [[m[2], {}]], ...(m[1] !== " " && { on: 1 }) } : { t: "p", r: [[l, {}]] }; });
  host.addEventListener("paste", (e) => { const d = e.clipboardData; if (!d) return; e.preventDefault(); const own = d.getData("text/x-mozzimemo"), t = d.getData("text/plain"), pics = [...d.files].filter((f) => f.type.startsWith("image/")); if (own) { try { return insert(cleanBody(JSON.parse(own)).filter((b) => b.t !== "img" || images()[b.id])); } catch { /* 글로 붙인다 */ } } if (t) insert(fromText(t)); else if (pics.length) onimage(pics); });
  const copy = (e) => { const s = sel(); if (!s || s.empty) return; e.preventDefault(); const b = read(), l = b.slice(s.a[0], s.b[0] + 1).map((x) => ({ ...x })), one = l.length === 1; if (l.at(-1).r) l.at(-1).r = cut(l.at(-1).r, 0, s.b[1]); if (l[0].r) l[0].r = cut(l[0].r, s.a[1], 1e9); if (one) l[0] = l[0].t === "img" ? l[0] : { t: "p", r: l[0].r }; let k = 0; e.clipboardData.setData("text/x-mozzimemo", JSON.stringify(l)); e.clipboardData.setData("text/plain", l.map((x) => { k = x.t === "num" ? k + 1 : 0; return (x.t === "todo" ? (x.on ? "[x] " : "[ ] ") : x.t === "dot" ? "- " : x.t === "num" ? k + ". " : "") + (x.r || []).map((y) => y[0]).join(""); }).join("\r\n")); if (e.type === "cut" && !readonly) edit((b, s) => { remove(b, s); return { at: s.a }; }); };
  host.addEventListener("copy", copy); host.addEventListener("cut", copy);
  host.addEventListener("dragstart", (e) => e.preventDefault()); host.addEventListener("drop", (e) => { if (e.dataTransfer?.files.length) return; e.preventDefault(); const t = e.dataTransfer?.getData("text/plain"); if (!t) return; const p = document.caretPositionFromPoint?.(e.clientX, e.clientY), r = p ? [p.offsetNode, p.offset] : null; if (r && host.contains(r[0])) pick(locate(...r)); insert(fromText(t)); });

  /* 누르기: 체크 상자 · 사진 · 인터넷 주소 */
  const unsel = () => host.querySelector(".sel")?.classList.remove("sel");
  host.addEventListener("pointerdown", (e) => {
    unsel(); const d = e.target.closest?.("[data-t]"); if (!d || !host.contains(d)) return;
    if (d.dataset.t === "todo" && e.target === d && e.clientX - d.getBoundingClientRect().left < 26) { e.preventDefault(); if (!readonly) toggle([...host.children].indexOf(d)); return; }
    if (d.dataset.t === "img" && e.target !== d) { e.preventDefault(); d.classList.add("sel"); host.focus({ preventScroll: true }); if (e.target.tagName !== "I" || readonly) return; const x = e.clientX, w = d.firstChild.offsetWidth, full = d.clientWidth, g = e.target; g.setPointerCapture(e.pointerId); const mv = (m) => width(d, ((w + m.clientX - x) / full) * 100), up = () => { g.removeEventListener("pointermove", mv); g.removeEventListener("pointerup", up); changed(true); }; g.addEventListener("pointermove", mv); g.addEventListener("pointerup", up); }
  });
  host.addEventListener("dragover", (e) => { if (![...(e.dataTransfer?.types || [])].includes("Files")) e.preventDefault(); });
  host.addEventListener("click", (e) => { const s = sel(); if (!s?.empty || e.target.closest?.("[data-t=img]")) return; const k = me.links.find((x) => x.l === s.a[0] && s.a[1] >= x.a && s.a[1] <= x.b); if (k) { const r = [...k.range.getClientRects()].find((r) => e.clientX >= r.left - 2 && e.clientX <= r.right + 2 && e.clientY >= r.top - 2 && e.clientY <= r.bottom + 2); if (r) onlink(k.url, r, e); } });
  host.addEventListener("blur", unsel);

  return { host, read, insert, style, kind, undo: () => go(-1), redo: () => go(1), can: () => [at > 0, at < hist.length - 1], sel, picture: () => host.querySelector(".sel"), width: (d, w) => width(d, w, true), removePicture: drop,
    set(body, keep) { render(cleanBody(body)); if (!keep) { hist = [{ j: JSON.stringify(read()), s: null }]; at = 0; burst = false; } relink(); },
    focus(end) { host.focus({ preventScroll: true }); if (end) { const n = host.children.length - 1; pick([n, host.children[n]?.textContent.length || 0]); } },
    state() { const s = sel(); if (!s) return {}; const d = host.children[s.a[0]], q = (c) => { try { return document.queryCommandState(c); } catch { return false; } }; return { t: d?.dataset.t, b: q("bold"), i: q("italic"), u: q("underline"), s: !d?.dataset.on && q("strikeThrough") }; },
    stop() { live.delete(me); paint(); } };
}
