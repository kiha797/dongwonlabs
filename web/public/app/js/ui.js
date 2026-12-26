// 웹 프로그램들이 함께 쓰는 화면 부품. 파일은 모두 이 브라우저 안에서만 다룬다 (서버로 보내지 않음).
export const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "class") e.className = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...kids.flat().filter((x) => x != null && x !== false));
  return e;
};
export const human = (n) => {
  for (const u of ["B", "KB", "MB"]) { if (n < 1024) return (u === "B" ? n : n.toFixed(1)) + u; n /= 1024; }
  return n.toFixed(2) + "GB";
};
export const stem = (name) => name.replace(/\.[^.]+$/, "");
export class Oops extends Error {}          // 이용자에게 그대로 보여 줄 쉬운 안내

const loaded = {};
export const script = (src) => (loaded[src] ||= new Promise((ok, no) => {
  const s = el("script", { src });
  s.onload = ok;
  s.onerror = () => { delete loaded[src]; s.remove(); no(new Oops("프로그램을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.")); };
  document.head.append(s);
}));

export function save(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = el("a", { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// 끌어다 놓은 폴더 안의 파일까지 모두 찾는다 → [{file, path}]
async function fromDrop(dt) {
  const entries = [...dt.items].filter((i) => i.kind === "file").map((i) => i.webkitGetAsEntry?.() || i.getAsFile());
  const out = [];
  const walk = async (e, base) => {
    if (e instanceof File) return out.push({ file: e, path: e.name });
    if (e.isFile) { const f = await new Promise((ok, no) => e.file(ok, no)); return out.push({ file: f, path: base + f.name }); }
    const r = e.createReader();
    for (;;) {                                // 한 번에 100개까지만 주기 때문에 빌 때까지 읽는다
      const part = await new Promise((ok, no) => r.readEntries(ok, no));
      if (!part.length) break;
      for (const x of part) await walk(x, base + e.name + "/");
    }
  };
  for (const e of entries) if (e) await walk(e, "");
  return out;
}

// 파일 고르기 상자. onfiles([{file, path}])
export function drop({ title, note, accept, multiple = true, mini = false, host, onfiles }) {
  const input = el("input", { type: "file", accept, multiple, hidden: true, onchange: () => { const l = [...input.files]; input.value = ""; if (l.length) onfiles(l.map((f) => ({ file: f, path: f.name }))); } });
  const box = el("div", { class: "drop" + (mini ? " mini" : ""), role: "button", tabindex: "0", onclick: (e) => { if (e.target !== input) input.click(); },
    onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.click(); } } }, el("b", {}, title), note && el("span", {}, note), input);
  const zone = host || box;
  let depth = 0;
  const isFile = (e) => [...(e.dataTransfer?.types || [])].includes("Files");
  zone.ondragenter = (e) => { if (isFile(e)) { e.preventDefault(); depth++; zone.classList.add("over"); } };
  zone.ondragover = (e) => { if (isFile(e)) e.preventDefault(); };
  zone.ondragleave = (e) => { if (isFile(e) && --depth <= 0) { depth = 0; zone.classList.remove("over"); } };
  zone.ondrop = async (e) => {
    if (!isFile(e)) return;
    e.preventDefault(); depth = 0; zone.classList.remove("over");
    const l = await fromDrop(e.dataTransfer);
    if (l.length) onfiles(multiple ? l : l.slice(0, 1));
  };
  return box;
}

// 끌어서 순서 바꾸기. items 배열을 직접 바꾸고 redraw 를 부른다
export function sortable(node, items, i, redraw) {
  node.draggable = true;
  node.ondragstart = (e) => { e.dataTransfer.setData("text/mz-idx", String(i)); e.dataTransfer.effectAllowed = "move"; node.classList.add("dragging"); };
  node.ondragend = () => node.classList.remove("dragging");
  node.ondragover = (e) => { if ([...e.dataTransfer.types].includes("text/mz-idx")) e.preventDefault(); };
  node.addEventListener("drop", (e) => {
    const from = e.dataTransfer.getData("text/mz-idx");
    if (from === "") return;
    e.preventDefault(); e.stopPropagation();
    if (+from !== i) { items.splice(i, 0, items.splice(+from, 1)[0]); redraw(); }
  });
}

export function fileList(items, redraw, { sort = true } = {}) {
  const move = (i, d) => { const j = i + d; if (j < 0 || j >= items.length) return; [items[i], items[j]] = [items[j], items[i]]; redraw(); };
  return el("ul", { class: "list scroll" }, items.map((it, i) => {
    const li = el("li", {}, el("span", { class: "nm", title: it.path }, it.path), el("span", { class: "sz" }, human(it.file.size)),
      sort && el("button", { class: "ic", type: "button", "aria-label": "위로", onclick: () => move(i, -1) }, "↑"),
      sort && el("button", { class: "ic", type: "button", "aria-label": "아래로", onclick: () => move(i, 1) }, "↓"),
      el("button", { class: "ic", type: "button", "aria-label": "빼기", onclick: () => { items.splice(i, 1); redraw(); } }, "✕"));
    if (sort) sortable(li, items, i, redraw);
    return li;
  }));
}

export const field = (label, control) => el("label", {}, label, control);
export const select = (pairs, value) => { const s = el("select", {}, pairs.map(([v, t]) => el("option", { value: v }, t))); if (value != null) s.value = value; return s; };

// 작업 실행: 진행 막대 · 오류 안내 · 결과. fn(report) 이 { text, files:[{name, blob}] } 를 돌려준다
export function runner(button, out) {
  return async (fn) => {
    if (button.disabled) return;
    button.disabled = true;
    const bar = el("i"), txt = el("p", { "aria-live": "polite" }, "준비하는 중…");
    out.replaceChildren(el("div", { class: "prog" }, el("div", {}, bar), txt));
    let last = 0;
    const report = async (pct, msg) => {
      bar.style.width = Math.min(100, pct) + "%"; if (msg) txt.textContent = msg;
      if (performance.now() - last > 60) { await new Promise((r) => setTimeout(r)); last = performance.now(); }   // 화면이 멈추지 않게
    };
    try {
      const r = await fn(report);
      if (!r) return out.replaceChildren();
      const box = el("div", { class: "msg ok", role: "status" }, el("b", {}, "완료했어요."), r.text || "", el("span", { class: "sp" }));
      const files = r.files || [];
      if (files.length === 1) box.append(el("button", { class: "btn main sm", type: "button", onclick: () => save(files[0].blob, files[0].name) }, "다시 저장"));
      out.replaceChildren(box);
      if (files.length === 1) save(files[0].blob, files[0].name);
    } catch (e) {
      if (e?.name === "AbortError") return out.replaceChildren();
      if (!(e instanceof Oops)) console.error(e);
      const big = e instanceof RangeError || /memory|allocation/i.test(e?.message || "");
      out.replaceChildren(el("div", { class: "msg bad", role: "alert" }, e instanceof Oops ? e.message
        : big ? "파일이 너무 커서 브라우저에서 처리하지 못했어요. PC 프로그램을 이용해 주세요." : "처리하지 못했어요. 파일이 손상되었거나 지원하지 않는 형식일 수 있어요."));
    } finally { button.disabled = false; }
  };
}

// 여러 파일을 ZIP 하나로 묶기
export async function bundle(files, name) {
  if (files.length === 1) return files;
  await script("/app/vendor/zip.min.js");
  const w = new zip.ZipWriter(new zip.BlobWriter("application/zip"), { level: 1 });
  for (const f of files) await w.add(f.name, new zip.BlobReader(f.blob));
  return [{ name, blob: await w.close() }];
}

/** 가운데 뜨는 작은 창 */
export function pop(title, ...body) {
  const d = el("dialog", { class: "pop", "aria-label": title, onclick: (e) => { if (e.target === d) d.close(); }, onclose: () => d.remove() }, el("button", { type: "button", class: "x", "aria-label": "닫기", onclick: () => d.close() }, "✕"), el("h2", {}, title), ...body);
  document.body.append(d); d.showModal(); return d;
}
