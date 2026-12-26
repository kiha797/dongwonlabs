// 리본 그리기: 탭 · 묶음 · 단추, 좁아질 때 접기, 리본 접기(Ctrl+F1), Alt 키 글자, 고를 때만 나오는 탭. 무엇을 할지는 tabs.js 가 정한다
import { E, el, ico, safe } from "./core.js";
import { pop, closeMenus, refocus as focusGrid, num } from "./ui.js";
const editing = () => false, H = { on: {} };

/* 단추 만들기 재료. on = 바로 실행, menu = ▾ 목록(둘 다 있으면 나뉜 단추), o = { st 눌림, off 흐림, key 단축키, kt Alt 글자, mk ▾의 Alt 글자 } */
const mk = (k) => (ic, t, on, menu, o = {}) => ({ k, ic, t, on, menu, ...o });
export const L = mk("L"), S = mk("s"), I = mk("i"), W = mk("t");
export const C = (...a) => ({ k: "C", a }), R = (...a) => ({ k: "R", a }), V = { k: "v" };
export const HD = (t) => ({ k: "h", t }), CK = (t, on, st, o = {}) => ({ k: "chk", t, on, st, ...o });
export const FD = (t, list, on, val, o = {}) => ({ k: "f", t, list, on, val, ...o }), DOM = (make, upd) => ({ k: "dom", make, upd });
// 글자를 적거나 목록에서 고르는 칸 (글꼴 · 크기 · 표시 형식). list() = [[값, 글, 모양]], val(s) = 지금 값
export const CB = (t, w, list, on, val, o = {}) => ({ k: "cb", t, w, list, on, val, ...o });
// 갤러리: tiles() = [{ k, t, html|node, cls, on }], cur(s) = 지금 고른 것, more() = ▾ 를 누르면 펼칠 것, w = 보여 줄 너비
export const GAL = (tiles, cur, more, w, o = {}) => ({ k: "gal", tiles, cur, more, w, ...o });
export const N = (t, on, val, o = {}) => ({ k: "n", t, on, val, ...o });
export const tile = (x) => { const b = el("button", { type: "button", class: "tile " + (x.cls || ""), title: x.tip || x.t, "aria-label": x.t, "data-v": x.k, onclick: () => { closeMenus(); safe(async () => { await x.on(); focusGrid(); })(); } }); if (x.node) b.append(x.node); else b.innerHTML = x.html || ""; if (x.label !== 0) b.append(el("span", {}, x.t)); return b; };
export const G = (k, n, ic, items, dl) => ({ k, n, ic, items, dl });

export function ribbon({ TABS, NAMES, KEYS, BASE, ORDER, state, backstage }) {
  const root = document.getElementById("rib"), svg = (tag, cls, n) => { const s = el(tag, { class: cls }); s.innerHTML = ico(n, ""); return s; };
  const tabsEl = el("div", { class: "rtabs", role: "tablist" }), qslot = el("span", { class: "qslot" }), fold = el("button", { type: "button", class: "rfold", title: "리본 접기 · 펴기 (Ctrl+F1)", "aria-label": "리본 접기 · 펴기" }), rib = el("div", { class: "rbody", role: "tabpanel" }), wrap = el("div", { class: "rwrap" }, rib);
  fold.innerHTML = ico("collapse", ""); root.append(el("div", { class: "trow" }, qslot, tabsEl, fold), wrap);
  let cur = "home", prev = "home", ctx = [], folded = false, live = [], popped = [], floatOn = false; try { folded = localStorage.getItem("mz_slide_fold") === "1"; } catch { /* 저장소 막힘 */ }
  const phone = () => innerWidth <= 760;

  /* 단추 */
  const back2grid = () => { if (!document.querySelector("dialog[open]") && !/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName) && !editing()) focusGrid(); };
  const act = (x) => safe(async (e) => { closeMenus(); hideFloat(); await x.on(e); refresh(); back2grid(); });
  const tip = (x) => (x.tip || x.t.replace(/\n/g, " ")) + (x.key ? ` (${x.key})` : "");
  function item(x, reg) {
    if (x.k === "v") return el("span", { class: "vl" }); if (x.k === "h") return el("span", { class: "hd" }, x.t);
    if (x.k === "C") return el("div", { class: "col" }, x.a.map((y) => item(y, reg))); if (x.k === "R") return el("div", { class: "two" }, x.a.map((r) => el("div", { class: "ln2" }, r.map((y) => item(y, reg)))));
    if (x.k === "dom") { const n = x.make(); if (x.upd) reg.push((s) => x.upd(n, s)); return n; }
    if (x.k === "chk") { const i = el("input", { type: "checkbox", onchange: () => { safe(x.on)(i.checked); focusGrid(); } }); reg.push((s) => { i.checked = !!x.st(s); }); return el("label", { class: "rck", "data-k": x.kt }, i, x.t); }
    if (x.k === "n") { const n = num(x.dv ?? 0, (v) => { safe(x.on)(v); refresh(); }, { ...x, t: x.t }); reg.push((s) => { const v = x.val(s); n.off(v == null || !!x.off?.(s)); n.set(v); }); return el("label", { class: "fld", "data-k": x.kt }, el("span", {}, x.t), n); }
    if (x.k === "gal") {
      const inn = el("div", { class: "in0 " + (x.cls || ""), style: `width:${x.w}px` }), box = el("div", { class: "gal", "data-t": x.t }, inn); let made = ""; const step = (d) => { const h = inn.clientHeight - 2; inn.scrollTop = Math.round((inn.scrollTop + d * h) / h) * h; };
      if (x.more) { const bt = (ic, t, f) => { const b = el("button", { type: "button", tabindex: "-1", title: t, "aria-label": t, onclick: f }); b.innerHTML = ico(ic); return b; }; box.append(el("div", { class: "gb" }, bt("collapse", "이전 줄", () => step(-1)), bt("chevron", "다음 줄", () => step(1)), bt("more", (x.t || "") + " 모두 보기", () => pop(box, x.more, { cls: "fxp" })))); }
      reg.push((s) => { const key = x.key?.(s) ?? "1"; if (made !== key) { made = key; inn.replaceChildren(...x.tiles(s).map(tile)); } const c = x.cur?.(s); for (const b of inn.children) b.classList.toggle("on", c != null && b.dataset.v === String(c)); }); return box;
    }
    if (x.k === "f") {
      const s = el("select", { "aria-label": x.t, onchange: () => { safe(x.on)(s.value); focusGrid(); } });
      reg.push((z) => { const v = String(x.val(z)), l = x.list.map((y) => (Array.isArray(y) ? y : [y, y])); if (!l.some(([a]) => String(a) === v)) l.unshift([v, x.show ? x.show(v) : v]); const k = JSON.stringify(l); if (s.dataset.l !== k) { s.dataset.l = k; s.replaceChildren(...l.map(([a, b]) => el("option", { value: a }, b))); } s.value = v; });
      return el("label", { class: "fld", "data-k": x.kt }, el("span", {}, x.t), s);
    }
    if (x.k === "cb") {
      const i = el("input", { "aria-label": x.t, title: tip(x), spellcheck: "false", readonly: x.ro, onfocus: () => i.select(), onclick: () => x.ro && b.click(), onkeydown: (e) => { if (e.isComposing) return; if (e.key === "Enter") { e.preventDefault(); done(i.value); } else if (e.key === "Escape") { i.value = i.dataset.v; focusGrid(); } else if (e.key === "ArrowDown") { e.preventDefault(); b.click(); } } }), done = async (v) => { closeMenus(); if (v !== i.dataset.v) await safe(x.on)(v); refresh(); focusGrid(); };
      const rows = () => x.list().map(([v, t, st]) => (v === null ? null : el("button", { type: "button", role: "menuitemradio", "aria-checked": String(String(v) === i.dataset.v), style: st, onclick: () => done(String(v)) }, t)));
      const b = el("button", { type: "button", tabindex: "-1", title: x.t + " 목록", "aria-label": x.t + " 목록", onclick: () => { x.open?.(); const m = pop(n, rows(), { cls: "cblist" }); m?.querySelector("[aria-checked=true]")?.scrollIntoView({ block: "center" }); if (x.open) H.on.relist = () => { if (m?.isConnected) { const y = m.scrollTop; m.replaceChildren(...rows()); m.scrollTop = y; } refresh(); }; } }), n = el("span", { class: "sel", style: `width:${x.w}px`, "data-k": x.kt, "data-t": x.t }, i, b); b.innerHTML = ico("drop", "car");
      reg.push((s) => { const v = String(x.val(s) ?? ""), t = x.show ? x.show(v) : v; i.dataset.v = v; if (document.activeElement !== i || x.ro) i.value = t; }); return n;
    }
    const cls = { L: "lg", s: "sm", i: "ib", t: "sm" }[x.k], split = x.on && x.menu, big = x.k === "L", label = () => (x.k === "i" ? null : el("span", { class: x.t.includes("\n") ? "" : "one" }, x.lb || x.t)), car = () => svg("i", "car", "drop"), pic = () => svg("i", "pic", x.ic);
    const open = (e) => { const b = e.currentTarget; pop(split ? b.parentNode : b, x.menu, { cls: x.mcls || "" }); }, plain = x.t.replace(/\n/g, " "); let n, main;
    if (split) {
      main = el("button", { type: "button", class: "sa", title: tip(x), "aria-label": tip(x), "data-k": x.kt, onclick: act(x) }, pic(), big ? null : label()); const b = el("button", { type: "button", class: "sb", title: plain + " 목록", "aria-label": plain + " 목록", "aria-haspopup": "menu", "data-k": x.mk, onclick: open }, big ? label() : null, car()); n = el("span", { class: `${cls} split` }, main, b);
      if (x.off) reg.push((s) => { main.disabled = b.disabled = !!x.off(s); });
    } else { main = n = el("button", { type: "button", class: cls, title: tip(x), "aria-label": tip(x), "aria-haspopup": x.menu ? "menu" : null, "data-k": x.kt || x.mk, onclick: x.menu ? open : act(x) }, pic(), label(), x.menu ? car() : null); if (x.off) reg.push((s) => { n.disabled = !!x.off(s); }); }
    if (x.st) reg.push((s) => { const on = !!x.st(s); main.setAttribute("aria-pressed", String(on)); n.classList.toggle("on", on); });
    n.dataset.t = plain; if (x.ink) reg.push(() => { const [k, v] = x.ink(); n.style.setProperty(k, v || "transparent"); }); if (x.bar) { const u = el("u", { class: "cbar" }); main.firstChild.append(u); reg.push(() => { u.style.background = x.bar(); }); } return n;
  }
  function group(g, reg) {
    const lab = el("div", { class: "gl" }, el("span", {}, g.n)); if (g.dl) { const b = el("button", { type: "button", class: "dl", title: `${g.n} 자세히`, "aria-label": `${g.n} 자세히`, onclick: act({ on: g.dl }) }); b.innerHTML = ico("launcher", ""); lab.append(b); }
    return [el("div", { class: "body" }, g.items.map((x) => item(x, reg))), lab];
  }
  function refresh() { let s; try { s = state(); } catch { return; } for (const f of [...live, ...popped]) try { f(s); } catch (e) { console.warn("리본 상태", e); } }
  function draw() {
    closeMenus(); live = []; popped = []; const cur0 = cur; const all = [...BASE.filter((t) => t === "file" || TABS[t]), ...ctx]; if (!all.includes(cur)) cur = all.includes(prev) ? prev : "home";
    tabsEl.replaceChildren(...all.map((t) => el("button", { type: "button", role: "tab", class: "rtab" + (t === "file" ? " file" : "") + (ctx.includes(t) ? " ctx" : ""), "aria-selected": String(t === cur), "data-t": t, "data-k": KEYS[t], onclick: () => go(t) }, NAMES[t])));
    rib.replaceChildren(...(TABS[cur] || []).map((g) => { const cb = el("button", { type: "button", class: "lg cb", "aria-haspopup": "menu", title: g.n, onclick: (e) => { popped = []; const d = el("div", { class: "g", "data-g": g.k }, group(g, popped)); pop(e.currentTarget, [d], { cls: "gpop" }); refresh(); } }, svg("i", "pic", g.ic), el("span", { class: "one" }, g.n), svg("i", "car", "chevron")); return el("div", { class: "g", role: "group", "aria-label": g.n, "data-g": g.k }, group(g, live), cb); }));
    E.tab = cur; void cur0; wrap.hidden = folded && !floatOn; wrap.classList.toggle("float", folded && floatOn); root.classList.toggle("folded", folded); tabsEl.querySelector("[aria-selected=true]")?.scrollIntoView({ block: "nearest", inline: "nearest" }); refresh(); fit();
  }
  // 넘치지 않을 때까지 한 단계씩: a 글자 숨김 → b 큰 단추를 작게 → c 묶음을 단추 하나로
  function fit() {
    for (const g of rib.children) g.classList.remove("a", "b", "c"); if (phone() || wrap.hidden) return;
    const order = ORDER[cur] || ["a", "b", "c"].flatMap((s) => (TABS[cur] || []).map((g) => g.k).reverse().map((k) => k + ":" + s));
    for (const st of order) { if (rib.scrollWidth <= rib.clientWidth) break; const [k, s] = st.split(":"), g = rib.querySelector(`[data-g="${k}"]`); if (!g || (s === "b" && !g.querySelector(".body>.lg"))) continue; if (s === "c") g.classList.remove("a", "b"); g.classList.add(s); }
  }
  const out = (e) => { if (!root.contains(e.target) && !e.target.closest?.(".cmenu,dialog")) hideFloat(); };
  const hideFloat = () => { if (floatOn) { floatOn = false; wrap.hidden = folded; wrap.classList.remove("float"); removeEventListener("pointerdown", out, true); } };
  const setFold = (v) => { folded = v; floatOn = false; removeEventListener("pointerdown", out, true); try { localStorage.setItem("mz_slide_fold", v ? "1" : "0"); } catch { /* 저장소 막힘 */ } draw(); };
  const go = (t) => { if (t !== "file") E.tab = t;  if (t === "file") return openBack(); const again = t === cur && floatOn; prev = cur = t; if (folded) { if (again) return hideFloat(); floatOn = true; addEventListener("pointerdown", out, true); } draw(); };
  fold.addEventListener("click", () => setFold(!folded)); let lastTab = 0, lastName = "";
  tabsEl.addEventListener("click", (e) => { const t = e.target.closest(".rtab"); if (!t || t.dataset.t === "file") return; const now = performance.now(); if (now - lastTab < 450 && t.dataset.t === lastName) { lastTab = 0; setFold(!folded); } else { lastTab = now; lastName = t.dataset.t; } });   // 두 번 누르면 접기 · 펴기 (탭을 다시 그려서 dblclick 은 못 쓴다)
  tabsEl.addEventListener("wheel", (e) => { const l = [...BASE, ...ctx].filter((t) => t !== "file"), i = l.indexOf(cur) + Math.sign(e.deltaY); e.preventDefault(); if (l[i] && !folded) go(l[i]); }, { passive: false });
  root.addEventListener("pointerdown", (e) => { if (!/^(INPUT|SELECT)$/.test(e.target.tagName)) e.preventDefault(); });          // 단추를 눌러도 쓰던 칸이 닫히지 않게

  /* 파일: 왼쪽 패널 */
  let back = null; const closeBack = () => { back?.remove(); back = null; removeEventListener("pointerdown", backOut, true); removeEventListener("keydown", backKey, true); }, backOut = (e) => { if (!back.contains(e.target) && !e.target.closest?.(".rtab.file")) closeBack(); }, backKey = (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeBack(); focusGrid(); } };
  function openBack() {
    if (back) { closeBack(); return focusGrid(); } closeMenus();
    back = el("div", { class: "back", role: "menu", "aria-label": "파일" }, backstage().map((x) => (x === null ? el("hr") : typeof x === "string" ? el("small", {}, x) : el("button", { type: "button", role: "menuitem", "data-k": x.kt, onclick: () => { closeBack(); safe(x.on)(); } }, svg("i", "pic", x.ic || ""), el("span", {}, x.t), x.key && el("kbd", {}, x.key)))));
    back.style.top = root.querySelector(".trow").getBoundingClientRect().bottom + "px"; document.body.append(back); addEventListener("pointerdown", backOut, true); addEventListener("keydown", backKey, true); back.querySelector("button").focus();
  }

  /* Alt 키 글자: 탭 → 단추. 글자는 e.code 로 읽는다 (한글 상태에서도 같게) */
  let tips = null, typed = "", alone = false; const endTips = () => { tips?.forEach((t) => t.remove()); tips = null; typed = ""; };
  const showTips = (host) => { endTips(); tips = [...host.querySelectorAll("[data-k]")].filter((b) => b.offsetParent).map((b) => { const r = b.getBoundingClientRect(), k = el("span", { class: "ktip" }, b.dataset.k); k.b = b; k.style.left = r.left + r.width / 2 + "px"; k.style.top = Math.min(r.bottom - 4, innerHeight - 18) + "px"; document.body.append(k); return k; }); };
  addEventListener("keydown", (e) => {
    if (e.key === "Alt" && e.code === "AltLeft") { if (!e.repeat) alone = !e.isComposing && !e.ctrlKey && !e.shiftKey && !document.querySelector("dialog[open]") && !editing(); return; } alone = false; if (!tips) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); endTips(); focusGrid(); return; } const ch = /^Key([A-Z])$/.exec(e.code)?.[1] || /^Digit(\d)$/.exec(e.code)?.[1]; if (!ch) { endTips(); focusGrid(); return; } e.preventDefault(); e.stopPropagation(); typed += ch;
    const hit = tips.find((t) => t.b.dataset.k === typed); if (hit) { const b = hit.b, tab = b.classList.contains("rtab"); endTips(); if (b.matches(".rck")) b.querySelector("input").click(); else if (b.matches(".fld")) b.querySelector("select").focus(); else if (b.matches(".sel")) b.querySelector("input").focus(); else if (/^(INPUT|SELECT)$/.test(b.tagName)) b.focus(); else b.click(); if (tab) showTips(b.dataset.t === "file" ? document.querySelector(".back") : rib); return; }
    for (const t of tips) t.hidden = !t.b.dataset.k.startsWith(typed); if (tips.every((t) => t.hidden)) { endTips(); focusGrid(); }
  }, true);
  addEventListener("keyup", (e) => { if (e.key !== "Alt" || e.code !== "AltLeft" || !alone) return; e.preventDefault(); alone = false; if (tips) { endTips(); focusGrid(); } else { closeMenus(); tabsEl.querySelector("[aria-selected=true]").focus(); showTips(tabsEl); } }, true);
  addEventListener("pointerdown", () => { alone = false; if (tips) endTips(); }, true); addEventListener("blur", () => { alone = false; });

  let rw = 0; new ResizeObserver(() => { if (root.clientWidth !== rw) { rw = root.clientWidth; closeMenus(); fit(); } }).observe(root); document.fonts?.ready.then(fit);
  const setCtx = (l, open) => { if (l.join() === ctx.join()) return; if (!ctx.includes(cur)) prev = cur; ctx = l; if (open && l.length) cur = l[0]; draw(); };          // 차트 · 피벗 · 표를 고를 때만 나오는 탭
  const setTabs = (t, to) => { for (const k of Object.keys(TABS)) delete TABS[k]; Object.assign(TABS, t); if (to) prev = cur = to; draw(); };       // 마스터 보기처럼 탭 구성이 바뀔 때
  draw(); return { draw, refresh, go, setCtx, setTabs, qslot, toggle: () => setFold(!folded), get cur() { return cur; } };
}
