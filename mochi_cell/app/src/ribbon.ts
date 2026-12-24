// 엑셀과 같은 순서의 리본
export interface Tools { api: any; functions: Record<string, string[]>; hint: (n: string) => string; digit: () => number; fonts: string[]; ask: (t: string, b: string | Node, btn: [string, string][]) => Promise<string>; file: (at: HTMLElement) => void; print: () => unknown; fail: (e: unknown) => void }
type Item = { k?: string; t: string; i?: string; big?: boolean; f?: () => unknown; m?: () => HTMLElement; id?: string; txt?: boolean; el?: HTMLElement } | "br";
const I: Record<string, string> = {
  paste: "M7 4H4v13h12V4h-3M7 3h6v3H7zM7 10h6M7 13h4", cut: "M6 3l8 10M14 3L6 13M5 13a2 2 0 100 4 2 2 0 000-4zM15 13a2 2 0 100 4 2 2 0 000-4z", copy: "M7 7h9v10H7zM4 13V3h9", brush: "M4 4h11v5H4zM15 6h2v5h-7v2M9 13h2v4H9z",
  top: "M3 4h14M6 8h8M6 11h8", mid: "M3 10h14M6 6h8M6 14h8", bot: "M3 16h14M6 9h8M6 12h8", left: "M3 5h14M3 9h9M3 13h14M3 17h9", cen: "M3 5h14M6 9h8M3 13h14M6 17h8", right: "M3 5h14M8 9h9M3 13h14M8 17h9", wrap: "M3 5h14M3 10h11a3 3 0 010 6h-3M12 14l-2 2 2 2M3 15h4", merge: "M3 4h14v12H3zM3 10h4M17 10h-4M6 8l2 2-2 2M14 8l-2 2 2 2",
  border: "M3 3h14v14H3zM10 3v14M3 10h14", fill: "M5 10l5-6 6 6-6 5zM17 12c1 2 1 3 0 3s-1-1 0-3z", ins: "M3 4h14v5H3zM10 12v6M7 15h6", del: "M3 4h14v5H3zM7 13l6 5M13 13l-6 5", fmt: "M3 5h14v11H3zM3 9h14M8 5v11", sum: "M15 4H5l6 6-6 6h10", clear: "M8 4l8 7-5 6H7l-4-4zM6 8l7 7", sort: "M6 3v13M3 13l3 3 3-3M12 5h6M12 9h4M12 13h2", find: "M9 3a6 6 0 100 12A6 6 0 009 3zM13 13l5 5",
  asc: "M5 3v13M2 13l3 3 3-3M12 9l3-6 3 6M12 12h5l-5 5h5", desc: "M5 3v13M2 13l3 3 3-3M12 3h5l-5 5h5M12 17l3-6 3 6", filter: "M3 4h14l-5 6v6l-4-2v-4z", nofilter: "M3 4h14l-5 6v6l-4-2v-4zM3 17L17 3", split: "M3 4h14v12H3zM10 4v12M5 8h3M12 8h3", dup: "M3 3h9v5H3zM3 11h9v6H3zM14 12l4 4M18 12l-4 4", fx: "M12 3c-3 0-3 2-3.5 5L7 17c-.5 2-3 1-3 1M6 9h6M11 11l6 6M17 11l-6 6", calc: "M4 3h12v14H4zM7 6h6v2H7zM7 11h1M10 11h1M13 11h1M7 14h1M10 14h1M13 14h1", book: "M4 4h5l1 1 1-1h5v12h-5l-1 1-1-1H4zM10 5v12", clock: "M10 3a7 7 0 100 14 7 7 0 000-14zM10 6v4l3 2", name: "M3 6h9l5 4-5 4H3z",
  cf: "M3 3h14v14H3zM3 8h14M3 13h14M10 3v14M11 9h5v3h-5zM4 4h5v3H4z", valid: "M3 4h10v5H3zM3 12h10v5H3zM14 8l2 2 3-5M15 13l4 4M19 13l-4 4",
  grid: "M3 3h14v14H3zM3 8h14M3 13h14M8 3v14M13 3v14", freeze: "M3 3h14v14H3zM3 8h14M8 3v14M4 4l3 3", zoom: "M9 3a6 6 0 100 12A6 6 0 009 3zM13 13l5 5M6 9h6M9 6v6", z100: "M9 3a6 6 0 100 12A6 6 0 009 3zM13 13l5 5M7 9h4", sym: "M5 17h4c-6-5-4-13 1-13s7 8 1 13h4", sheet: "M3 3h14v11H3zM3 14h6v3H3zM3 7h14M8 3v11", print: "M6 8V3h8v5M4 8h12v6h-2M6 14H4V8M6 12h8v5H6z",
};
const svg = (n: string) => `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="${I[n]}"/></svg>`;
const el = <K extends keyof HTMLElementTagNameMap>(t: K, c = "", h = "") => { const e = document.createElement(t); if (c) e.className = c; if (h) e.innerHTML = h; return e; };
const FMT: [string, string, string][] = [["일반", "General", "서식 없음"], ["숫자", "0.00", "1234.10"], ["통화", '"₩"#,##0;-"₩"#,##0', "₩1,234"], ["회계", '_-"₩"* #,##0_-;-"₩"* #,##0_-;_-"₩"* "-"_-;_-@_-', "₩ 1,234"], ["간단한 날짜", "yyyy-mm-dd", "2026-01-31"], ["자세한 날짜", 'yyyy"년" m"월" d"일"', "2026년 1월 31일"], ["시간", "h:mm:ss", "13:30:00"], ["백분율", "0.00%", "12.34%"], ["분수", "# ?/?", "1/2"], ["지수", "0.00E+00", "1.23E+03"], ["텍스트", "@", "입력한 그대로"]];
const THEME = ["#FFFFFF", "#000000", "#E7E6E6", "#44546A", "#4472C4", "#ED7D31", "#A5A5A5", "#FFC000", "#5B9BD5", "#70AD47"], STD = ["#C00000", "#FF0000", "#FFC000", "#FFFF00", "#92D050", "#00B050", "#00B0F0", "#0070C0", "#002060", "#7030A0"];
const tint = (h: string, t: number) => "#" + [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16); return Math.round(t > 0 ? v + (255 - v) * t : v * (1 + t)).toString(16).padStart(2, "0"); }).join("").toUpperCase();

export function ribbon(root: HTMLElement, x: Tools) {
  const { api } = x, wb = () => api.getActiveWorkbook(), ws = () => wb().getActiveSheet(), cmd = (id: string, p?: any) => api.executeCommand(id, p);
  const ranges = (): any[] => ws().getSelection()?.getActiveRangeList() ?? [], R = () => ws().getSelection()?.getActiveRange(), g = () => { const a = R(); return { r: a.getRow(), c: a.getColumn(), h: a.getHeight(), w: a.getWidth() }; };
  // 행 전체를 고른 채 열을 넣거나, 열 전체를 고른 채 행을 넣을 때는 지금 칸 하나만 기준으로 한다
  const gr = () => { const a = g(); return a.h >= ws().getMaxRows() ? { ...a, r: ws().getActiveCell().getRow(), h: 1 } : a; }, gc = () => { const a = g(); return a.w >= ws().getMaxColumns() ? { ...a, c: ws().getActiveCell().getColumn(), w: 1 } : a; };
  const each = (f: (r: any) => void) => () => { for (const r of ranges()) f(r); };
  const act = async (f: () => unknown) => { try { if (wb()?.isCellEditing()) await wb().endEditingAsync(true); await f(); } catch (e) { x.fail(e); } later(); };
  let pop: HTMLElement | null = null, from: HTMLElement | null = null;
  const close = () => { pop?.remove(); pop = null; from?.setAttribute("aria-expanded", "false"); from = null; };
  const openPop = (b: HTMLElement, p: HTMLElement) => {
    const again = from === b; close(); if (again) return;
    p.classList.add("pop"); document.body.append(p); const q = b.getBoundingClientRect(); p.style.left = Math.max(4, Math.min(q.left, innerWidth - p.offsetWidth - 8)) + "px"; p.style.top = q.bottom + 2 + "px"; p.style.maxHeight = innerHeight - q.bottom - 14 + "px";
    pop = p; from = b; b.setAttribute("aria-expanded", "true");
    p.addEventListener("keydown", (e) => { const a = [...p.querySelectorAll<HTMLElement>("button")], i = a.indexOf(document.activeElement as HTMLElement); if (e.key === "Escape") { close(); b.focus(); } else if (e.key === "ArrowDown") { a[(i + 1) % a.length]?.focus(); e.preventDefault(); } else if (e.key === "ArrowUp") { a[(i - 1 + a.length) % a.length]?.focus(); e.preventDefault(); } });
  };
  addEventListener("pointerdown", (e) => { if (pop && !pop.contains(e.target as Node) && !from!.contains(e.target as Node)) close(); }, true); addEventListener("resize", close);
  const hold = (e: HTMLElement) => e.addEventListener("mousedown", (v) => { if (!(v.target as HTMLElement).closest("input,select")) v.preventDefault(); });
  const list = (a: ([string, () => unknown, string?, string?] | null)[]) => () => { const p = el("div", "list"); hold(p); for (const z of a) { if (!z) { p.append(el("hr")); continue; } const b = el("button"); b.append(z[0]); if (z[2]) { const s = el("small"); s.textContent = z[2]; b.append(s); } if (z[3]) b.title = z[3]; b.onclick = () => { close(); act(z[1]); }; p.append(b); } return p; };
  const colors = (none: string, set: (c: string | null) => void) => () => {
    const p = el("div", "colors"), n = el("button", "none"); hold(p); n.textContent = none; n.onclick = () => { close(); act(() => set(null)); }; p.append(n);
    const sw = (c: string) => { const b = el("button", "sw"); b.style.background = c; b.title = c; b.setAttribute("aria-label", c); b.onclick = () => { close(); act(() => set(c)); }; return b; };
    const t = el("div", "g"); for (const s of [0, .8, .6, .4, -.25, -.5]) for (const c of THEME) t.append(sw(c === "#000000" && s ? tint("#FFFFFF", -(1 - Math.abs(s)) * .9) : c === "#FFFFFF" && s ? tint(c, -Math.abs(1.05 - Math.abs(s)) * .5) : s ? tint(c, s) : c));
    const d = el("div", "g"); STD.forEach((c) => d.append(sw(c))); const l = el("label"), i = el("input"); i.type = "color"; l.append("다른 색 ", i); i.onchange = () => { const v = i.value.toUpperCase(); close(); act(() => set(v)); };
    p.append("테마 색", t, "표준 색", d, l); return p;
  };
  const num = async (title: string, label: string, now: number) => { const f = el("form"), l = el("label"), i = el("input"); i.type = "number"; i.step = "0.5"; i.min = "0"; i.max = "409"; i.value = String(now); i.name = "v"; l.append(label, i); f.append(l); f.onsubmit = (e) => { e.preventDefault(); (f.closest("dialog") as HTMLDialogElement).close("ok"); }; const p = x.ask(title, f, [["취소", ""], ["확인", "ok"]]); i.focus(); i.select(); return await p === "ok" && i.value !== "" && +i.value >= 0 ? +i.value : null; };
  const text = async (title: string, label: string, now: string) => { const f = el("form"), l = el("label"), i = el("input"); i.type = "text"; i.value = now; i.maxLength = 31; l.append(label, i); f.append(l); f.onsubmit = (e) => { e.preventDefault(); (f.closest("dialog") as HTMLDialogElement).close("ok"); }; const p = x.ask(title, f, [["취소", ""], ["확인", "ok"]]); i.focus(); i.select(); return await p === "ok" ? i.value.trim() : ""; };
  const DIM = { ROWS: 1, COLUMNS: 0 } as const, D = () => api.Enum.Dimension ?? DIM;

  const insertFn = (n: string) => cmd("formula-ui.operation.insert-function", { value: n });
  const decimal = (d: number) => () => { const p: string = R().getNumberFormat() || "General", base = p === "General" ? "0" : p; ranges().forEach((r) => r.setNumberFormat(base.split(";").map((s) => { const m = /0(\.0+)?(?=[^0]*$)/.exec(s); if (!m) return s; const k = Math.max(0, (m[1]?.length ?? 1) - 1 + d); return s.slice(0, m.index) + "0" + (k ? "." + "0".repeat(k) : "") + s.slice(m.index + m[0].length); }).join(";"))); };
  const B = () => api.Enum.BorderType, S = () => api.Enum.BorderStyleTypes;
  const border = (...a: [string, string][]) => each((r) => { for (const [t, s] of a) r.setBorder(B()[t], S()[s], "#000000"); });
  const merge = (how: string) => () => { const r = R(); if (how === "off") return r.breakApart(); if (how === "across") return r.mergeAcross({ isForceMerge: true }); if (how === "center" && r.isPartOfMerge()) return r.breakApart(); r.merge({ isForceMerge: true }); if (how === "center") r.setHorizontalAlignment("center"); };
  const sorted = (asc: boolean) => () => cmd(asc ? "sheet.command.sort-range-asc" : "sheet.command.sort-range-desc");
  const filter = () => cmd("sheet.command.smart-toggle-filter"), unfilter = () => cmd("sheet.command.clear-filter-criteria");
  const freeze = (r: number, c: number) => () => ws().setFreeze({ xSplit: c, ySplit: r, startRow: r || -1, startColumn: c || -1 });
  const rowH = async () => { const a = gr(), v = await num("행 높이", "행 높이(포인트)", +(ws().getRowHeight(a.r) * .75).toFixed(2)); if (v) ws().setRowHeightsForced(a.r, a.h, v * 4 / 3); };
  const colW = async () => { const a = gc(), d = x.digit(), v = await num("열 너비", "열 너비(글자 수)", +((ws().getColumnWidth(a.c) - 5) / d).toFixed(2)); if (v) ws().setColumnWidths(a.c, a.w, Math.round(v * d + 5)); };
  const rename = async () => { const s = ws(), v = await text("시트 이름 바꾸기", "새 이름", s.getSheetName()); if (!v || v === s.getSheetName()) return; if (/[\\/?*[\]:]/.test(v) || v[0] === "'" || wb().getSheets().some((z: any) => z.getSheetName().toLowerCase() === v.toLowerCase() && z.getSheetId() !== s.getSheetId())) throw new Error("이미 있는 이름이거나 쓸 수 없는 글자( \\ / ? * [ ] : )가 들어 있습니다."); s.setName(v); };
  const addSheet = () => { const n = wb().getSheets().map((s: any) => s.getSheetName()); let i = 1; while (n.includes("Sheet" + i)) i++; wb().setActiveSheet(wb().insertSheet("Sheet" + i, { index: ws().getIndex() + 1 })); };
  const delSheet = async () => { if (wb().getSheets().filter((s: any) => !s.isSheetHidden()).length < 2) throw new Error("보이는 시트가 하나뿐이면 지울 수 없습니다."); if (await x.ask("시트 삭제", `「${ws().getSheetName()}」 시트를 지울까요? 안의 내용도 함께 지워집니다.`, [["취소", ""], ["삭제", "ok"]]) === "ok") wb().deleteSheet(ws()); };
  const dedupe = async () => {
    let r = R(); if (r.getHeight() < 2) r = r.getDataRegion(); const cells: any[][] = r.getCellDatas(); if (cells.some((q) => q.some((c) => c?.f || c?.si))) throw new Error("수식이 들어 있는 범위에서는 중복 제거를 할 수 없습니다. 값으로 붙여넣은 뒤 다시 해 주세요.");
    const f = el("form"), l = el("label"), i = el("input"); i.type = "checkbox"; i.checked = true; l.append(i, "첫 줄은 제목입니다"); f.append(l);
    if (await x.ask("중복된 항목 제거", f, [["취소", ""], ["확인", "ok"]]) !== "ok") return;
    const seen = new Set<string>(), keep = cells.filter((q, n) => { if (!n && i.checked) return true; const k = JSON.stringify(q.map((c) => c?.v ?? null)); if (seen.has(k)) return false; seen.add(k); return true; }), gone = cells.length - keep.length;
    if (gone) r.setValues(cells.map((q, n) => q.map((_c, m) => ({ v: keep[n]?.[m]?.v ?? null, t: keep[n]?.[m]?.t ?? null }))));
    await x.ask("중복된 항목 제거", `중복된 ${gone}줄을 지우고 ${keep.length - (i.checked ? 1 : 0)}줄을 남겼습니다.`, [["확인", "ok"]]);
  };
  const split = async () => {
    const f = el("form"); f.innerHTML = [["쉼표", 2], ["탭", 1], ["세미콜론", 4], ["공백", 8]].map(([t, v], i) => `<label><input type="radio" name="d" value="${v}" ${i ? "" : "checked"}> ${t}</label>`).join("");
    if (await x.ask("텍스트 나누기: 구분 기호", f, [["취소", ""], ["마침", "ok"]]) === "ok") R().splitTextToColumns(false, +new FormData(f).get("d")!);
  };
  const symbol = (s: string) => () => { const r = ws().getActiveCell(), d = r.getCellData(); if (d?.f) throw new Error("수식이 든 칸에는 기호를 넣을 수 없습니다."); r.setValue({ v: String(d?.v ?? "") + s, t: 1 }); };
  const cfp = (value: number) => () => cmd("sheet.operation.open.conditional.formatting.panel", { value });
  const fnList = (names: string[]) => list(names.map((n) => [n, () => insertFn(n), "", x.hint(n)]));
  const more = () => cmd("formula-ui.operation.more-functions");
  const total = list([["합계", () => insertFn("SUM"), "Alt+="], ["평균", () => insertFn("AVERAGE")], ["숫자 개수", () => insertFn("COUNT")], ["최대값", () => insertFn("MAX")], ["최소값", () => insertFn("MIN")], null, ["기타 함수…", more]]);

  const font = el("select", "font"), size = el("input", "size"), nf = el("select", "nf"), dl = el("datalist"); font.setAttribute("aria-label", "글꼴"); size.setAttribute("aria-label", "글꼴 크기"); nf.setAttribute("aria-label", "표시 형식");
  x.fonts.forEach((f) => font.add(new Option(f, f))); font.onchange = () => act(() => each((r) => r.setFontFamily(font.value))());
  dl.id = "sizes"; [8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 36, 48, 72].forEach((n) => dl.append(new Option(String(n)))); size.setAttribute("list", "sizes"); size.inputMode = "decimal"; size.onfocus = () => size.select(); size.onchange = () => { const v = +size.value; if (v >= 1 && v <= 409) act(() => each((r) => r.setFontSize(v))()); };
  FMT.forEach(([n], i) => nf.add(new Option(n, String(i)))); nf.add(new Option("사용자 지정", "u")); nf.add(new Option("기타 표시 형식…", "m")); nf.onchange = () => { const v = nf.value; act(() => v === "m" ? cmd("sheet.operation.open.numfmt.panel") : v === "u" ? 0 : each((r) => r.setNumberFormat(FMT[+v][1]))()); };
  const ga = (s: string) => `<b class="ga" style="${s}">가</b>`, bar = (c: string, id: string) => `<i class="bar" id="${id}" style="background:${c}"></i>`;
  let fillC = "#FFFF00", fontC = "#FF0000";
  const setFill = (c: string | null) => { if (c) { fillC = c; document.getElementById("fc")!.style.background = c; } each((r) => c ? r.setBackgroundColor(c) : r.setBackground(null as any))(); }, setFont = (c: string | null) => { if (c) { fontC = c; document.getElementById("tc")!.style.background = c; } each((r) => r.setFontColor(c))(); };

  const TABS: [string, [string, Item[]][]][] = [
    ["홈", [
      ["클립보드", [{ t: "붙여넣기", i: svg("paste"), big: true, f: () => cmd("univer.command.paste"), m: list([["붙여넣기", () => cmd("univer.command.paste"), "Ctrl+V"], ["값만", () => cmd("sheet.command.paste-value"), "Ctrl+Shift+V"], ["수식만", () => cmd("sheet.command.paste-formula")], ["서식만", () => cmd("sheet.command.paste-format")], ["테두리만 제외", () => cmd("sheet.command.paste-besides-border")], ["열 너비만", () => cmd("sheet.command.paste-col-width")]]) }, { t: "잘라내기", i: svg("cut"), txt: true, f: () => cmd("univer.command.cut") }, { t: "복사", i: svg("copy"), txt: true, f: () => cmd("univer.command.copy") }, { t: "서식 복사", i: svg("brush"), txt: true, id: "painter", f: () => cmd("sheet.command.set-once-format-painter") }]],
      ["글꼴", [{ t: "글꼴", el: font }, { t: "크기", el: size }, { t: "글꼴 크기 크게", i: ga("font-size:15px") + "<sup>▲</sup>", f: () => cmd("sheet.command.set-range-font-increase") }, { t: "글꼴 크기 작게", i: ga("font-size:12px") + "<sup>▼</sup>", f: () => cmd("sheet.command.set-range-font-decrease") }, "br",
        { t: "굵게 (Ctrl+B)", id: "bl", i: ga("font-weight:900"), f: () => cmd("sheet.command.set-range-bold") }, { t: "기울임꼴 (Ctrl+I)", id: "it", i: ga("font-style:italic;font-weight:400"), f: () => cmd("sheet.command.set-range-italic") }, { t: "밑줄 (Ctrl+U)", id: "ul", i: ga("text-decoration:underline;font-weight:400"), f: () => cmd("sheet.command.set-range-underline") }, { t: "취소선 (Ctrl+5)", id: "st", i: ga("text-decoration:line-through;font-weight:400"), f: () => cmd("sheet.command.set-range-stroke") },
        { t: "테두리", i: svg("border"), f: border(["ALL", "THIN"]), m: list([["아래쪽 테두리", border(["BOTTOM", "THIN"])], ["위쪽 테두리", border(["TOP", "THIN"])], ["왼쪽 테두리", border(["LEFT", "THIN"])], ["오른쪽 테두리", border(["RIGHT", "THIN"])], null, ["테두리 없음", border(["NONE", "NONE"])], ["모든 테두리", border(["ALL", "THIN"])], ["바깥쪽 테두리", border(["OUTSIDE", "THIN"])], ["굵은 바깥쪽 테두리", border(["OUTSIDE", "MEDIUM"])], ["안쪽 테두리", border(["INSIDE", "THIN"])], null, ["아래쪽 이중 테두리", border(["BOTTOM", "DOUBLE"])], ["굵은 아래쪽 테두리", border(["BOTTOM", "MEDIUM"])], ["점선 모든 테두리", border(["ALL", "DOTTED"])]]) },
        { t: "채우기 색", i: svg("fill") + bar(fillC, "fc"), f: () => setFill(fillC), m: colors("채우기 없음", setFill) }, { t: "글꼴 색", i: ga("") + bar(fontC, "tc"), f: () => setFont(fontC), m: colors("자동", setFont) }]],
      ["맞춤", [{ t: "위쪽 맞춤", id: "v1", i: svg("top"), f: each((r) => r.setVerticalAlignment("top")) }, { t: "가운데 맞춤", id: "v2", i: svg("mid"), f: each((r) => r.setVerticalAlignment("middle")) }, { t: "아래쪽 맞춤", id: "v3", i: svg("bot"), f: each((r) => r.setVerticalAlignment("bottom")) }, { t: "텍스트 줄 바꿈", id: "wr", txt: true, i: svg("wrap"), f: () => { const on = !R().getWrap(); each((r) => r.setWrap(on))(); } }, "br",
        { t: "왼쪽 맞춤", id: "h1", i: svg("left"), f: each((r) => r.setHorizontalAlignment("left")) }, { t: "가운데 맞춤", id: "h2", i: svg("cen"), f: each((r) => r.setHorizontalAlignment("center")) }, { t: "오른쪽 맞춤", id: "h3", i: svg("right"), f: each((r) => r.setHorizontalAlignment("right")) }, { t: "병합하고 가운데 맞춤", k: "병합", id: "mg", txt: true, i: svg("merge"), f: merge("center"), m: list([["병합하고 가운데 맞춤", merge("center")], ["전체 병합(가로)", merge("across")], ["셀 병합", merge("all")], ["셀 분할", merge("off")]]) }]],
      ["표시 형식", [{ t: "표시 형식", el: nf }, "br", { t: "통화 표시 형식", i: "<b>₩</b>", f: each((r) => r.setNumberFormat(FMT[2][1])) }, { t: "백분율 스타일", i: "<b>%</b>", f: each((r) => r.setNumberFormat("0%")) }, { t: "쉼표 스타일", i: "<b>,</b>", f: each((r) => r.setNumberFormat("#,##0")) }, { t: "자릿수 늘림", i: "<b class=n>.0→<br>.00</b>", f: decimal(1) }, { t: "자릿수 줄임", i: "<b class=n>.00→<br>.0</b>", f: decimal(-1) }]],
      ["스타일", [{ t: "조건부 서식", i: svg("cf"), big: true, m: list([["셀 강조 규칙…", cfp(3)], ["상위/하위 규칙…", cfp(4)], ["데이터 막대…", cfp(7)], ["색조…", cfp(6)], ["아이콘 집합…", cfp(8)], ["수식으로 새 규칙…", cfp(5)], null, ["선택한 셀의 규칙 지우기", cfp(9)], ["시트 전체에서 규칙 지우기", cfp(10)], ["규칙 관리…", cfp(2)]]) }]],
      ["셀", [{ t: "삽입", i: svg("ins"), big: true, m: list([["셀 삽입: 오른쪽으로 밀기", () => R().insertCells(D().COLUMNS)], ["셀 삽입: 아래로 밀기", () => R().insertCells(D().ROWS)], null, ["시트 행 삽입", () => { const a = gr(); ws().insertRowsBefore(a.r, a.h); }], ["시트 열 삽입", () => { const a = gc(); ws().insertColumnsBefore(a.c, a.w); }], null, ["시트 삽입", addSheet]]) }, { t: "삭제", i: svg("del"), big: true, m: list([["셀 삭제: 왼쪽으로 밀기", () => R().deleteCells(D().COLUMNS)], ["셀 삭제: 위로 밀기", () => R().deleteCells(D().ROWS)], null, ["시트 행 삭제", () => { const a = gr(); ws().deleteRows(a.r, a.h); }], ["시트 열 삭제", () => { const a = gc(); ws().deleteColumns(a.c, a.w); }], null, ["시트 삭제", delSheet]]) },
        { t: "서식", i: svg("fmt"), big: true, m: list([["행 높이…", rowH], ["행 높이 자동 맞춤", () => { const a = gr(); ws().autoResizeRows(a.r, a.h); }], ["열 너비…", colW], ["열 너비 자동 맞춤", () => { const a = gc(); ws().autoResizeColumns(a.c, a.w); }], null, ["행 숨기기", () => { const a = gr(); ws().hideRows(a.r, a.h); }], ["열 숨기기", () => { const a = gc(); ws().hideColumns(a.c, a.w); }], ["숨기기 취소", () => { const a = g(); ws().showRows(a.r, a.h); ws().showColumns(a.c, a.w); }], null, ["시트 이름 바꾸기…", rename], ["시트 숨기기", () => ws().hideSheet()], ["숨긴 시트 모두 보이기", () => wb().getSheets().forEach((s: any) => s.isSheetHidden() && s.showSheet())]]) }]],
      ["편집", [{ t: "자동 합계", i: svg("sum"), txt: true, f: () => insertFn("SUM"), m: total }, "br", { t: "지우기", i: svg("clear"), txt: true, m: list([["모두 지우기", each((r) => r.clear())], ["서식 지우기", each((r) => r.clearFormat())], ["내용 지우기", each((r) => r.clearContent()), "Delete"]]) }, "br", { t: "정렬 및 필터", i: svg("sort"), big: true, m: list([["텍스트 오름차순 정렬", sorted(true)], ["텍스트 내림차순 정렬", sorted(false)], ["사용자 지정 정렬…", () => cmd("sheet.command.sort-range-custom")], null, ["필터", filter, "Ctrl+Shift+L"], ["필터 조건 지우기", unfilter]]) }, { t: "찾기 및 선택", i: svg("find"), big: true, m: list([["찾기…", () => cmd("ui.operation.open-find-dialog"), "Ctrl+F"], ["바꾸기…", () => cmd("ui.operation.open-replace-dialog"), "Ctrl+H"]]) }]],
    ]],
    ["삽입", [["셀", [{ t: "행", i: svg("ins"), big: true, f: () => { const a = gr(); ws().insertRowsBefore(a.r, a.h); } }, { t: "열", i: svg("fmt"), big: true, f: () => { const a = gc(); ws().insertColumnsBefore(a.c, a.w); } }, { t: "시트", i: svg("sheet"), big: true, f: addSheet }]],
      ["텍스트", [{ t: "오늘 날짜", i: svg("clock"), big: true, f: () => { const d = new Date(), r = ws().getActiveCell(); r.setValue({ v: Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5 + 25569, t: 2 }); r.setNumberFormat("yyyy-mm-dd"); } }]],
      ["기호", [{ t: "기호", i: svg("sym"), big: true, m: () => { const p = el("div", "syms"); hold(p); for (const s of "※○●◎◇◆□■△▲▽▼☆★→←↑↓↔①②③④⑤⑥⑦⑧⑨⑩℃％‰㎎㎏㎖ℓ㎝㎡㎥㎍±×÷≠≤≥∞∴㈜™®©₩＄€£¥§") { const b = el("button"); b.textContent = s; b.onclick = () => { close(); act(symbol(s)); }; p.append(b); } return p; } }]]]],
    ["수식", [["함수 라이브러리", [{ t: "함수 삽입", i: svg("fx"), big: true, f: more }, { t: "자동 합계", i: svg("sum"), big: true, f: () => insertFn("SUM"), m: total }, ...([["재무", "Financial", "book"], ["논리", "Logical", "book"], ["텍스트", "Text", "book"], ["날짜 및 시간", "Date", "clock"], ["찾기/참조 영역", "Lookup", "find"], ["수학/삼각", "Math", "calc"], ["통계", "Statistical", "book"], ["공학", "Engineering", "book"], ["정보", "Information", "book"]] as const).map(([t, k, i]) => ({ t, i: svg(i), big: true, m: () => fnList(x.functions[k] ?? [])() }))]],
      ["정의된 이름", [{ t: "이름 관리자", i: svg("name"), big: true, f: () => cmd("sidebar.operation.defined-name", { value: "open" }) }]], ["계산", [{ t: "지금 계산", i: svg("calc"), big: true, f: () => api.getFormula().executeCalculation() }]]]],
    ["데이터", [["정렬 및 필터", [{ t: "오름차순", i: svg("asc"), big: true, f: sorted(true) }, { t: "내림차순", i: svg("desc"), big: true, f: sorted(false) }, { t: "정렬", i: svg("sort"), big: true, f: () => cmd("sheet.command.sort-range-custom") }, { t: "필터", i: svg("filter"), big: true, id: "flt", f: filter }, { t: "지우기", i: svg("nofilter"), big: true, f: unfilter }]], ["데이터 도구", [{ t: "텍스트 나누기", i: svg("split"), big: true, f: split }, { t: "중복된 항목 제거", i: svg("dup"), big: true, f: dedupe }, { t: "데이터 유효성 검사", i: svg("valid"), big: true, m: list([["데이터 유효성 검사…", () => cmd("data-validation.command.addRuleAndOpen", { rule: { type: "list", formula1: "", showDropDown: true, showErrorMessage: true, errorStyle: 1, renderMode: 1, allowBlank: true, uid: "v" + Date.now().toString(36), ranges: ranges().map((r) => r.getRange()) } })], ["규칙 관리…", () => cmd("data-validation.operation.open-validation-panel", {})], ["선택한 셀의 규칙 지우기", () => cmd("sheets.command.clear-range-data-validation", { unitId: wb().getId(), subUnitId: ws().getSheetId(), ranges: ranges().map((r) => r.getRange()) })]]) }]]]],
    ["보기", [["표시", [{ t: "눈금선", i: svg("grid"), big: true, id: "gl", f: () => ws().setHiddenGridlines(!ws().hasHiddenGridLines()) }]], ["확대/축소", [{ t: "확대/축소", i: svg("zoom"), big: true, m: list([200, 150, 125, 100, 75, 50, 25].map((z) => [z + "%", () => ws().zoom(z / 100)])) }, { t: "100%", i: svg("z100"), big: true, f: () => ws().zoom(1) }]], ["창", [{ t: "틀 고정", i: svg("freeze"), big: true, id: "fz", m: list([["틀 고정(선택한 칸 기준)", () => { const a = g(); if (!a.r && !a.c) throw new Error("고정할 줄의 아래, 고정할 열의 오른쪽 칸을 먼저 선택해 주세요."); freeze(a.r, a.c)(); }], ["첫 행 고정", freeze(1, 0)], ["첫 열 고정", freeze(0, 1)], null, ["틀 고정 취소", () => ws().cancelFreeze()]]) }]], ["인쇄", [{ t: "인쇄", i: svg("print"), big: true, f: x.print }]]]],
  ];

  const tabs = el("div", "tabs"), body = el("div", "groups"); tabs.setAttribute("role", "tablist"); root.append(tabs, body, dl); hold(root);
  const file = el("button", "filetab"); file.textContent = "파일"; file.id = "file"; file.setAttribute("aria-haspopup", "menu"); file.onclick = () => { close(); x.file(file); }; tabs.append(file);
  const btn = (z: Exclude<Item, "br">) => {
    if (z.el) return z.el; const w = el("span", z.big ? "btn big" : "btn"), b = el("button"), cap = z.big || z.txt; if (z.id) w.dataset.id = z.id;
    b.innerHTML = `<span class="ic">${z.i}</span>`; if (cap) { const s = el("span", "cap"); s.textContent = (z.k ?? z.t) + (z.m && !z.f ? " ▾" : ""); b.append(s); } b.title = z.t; if (!cap) b.setAttribute("aria-label", z.t); w.append(b);
    const m = (e: HTMLElement) => { e.setAttribute("aria-haspopup", "menu"); e.onclick = () => openPop(e, z.m!()); };
    if (z.f) b.onclick = () => { close(); act(z.f!); }; else m(b);
    if (z.f && z.m) { const d = el("button", "dd", "▾"); d.setAttribute("aria-label", z.t + " 더 보기"); m(d); w.append(d); } return w;
  };
  const panes = TABS.map(([n, gs], i) => {
    const t = el("button"); t.textContent = n; t.setAttribute("role", "tab"); tabs.append(t); const p = el("div", "pane");
    for (const [gn, items] of gs) { const q = el("div", "grp"), r = el("div", "row"), bigs: HTMLElement[] = []; q.setAttribute("role", "group"); q.setAttribute("aria-label", gn); let col = el("div", "col"), ln = el("div", "ln"); col.append(ln); r.append(col);
      for (const z of items) { if (z === "br") { ln = el("div", "ln"); col.append(ln); } else if (z.big) { bigs.push(btn(z)); if (items[0] === z || col.textContent === "") r.insertBefore(bigs.at(-1)!, col); else r.append(bigs.at(-1)!); } else { if (gn === "클립보드") { if (ln.childElementCount) { ln = el("div", "ln"); col.append(ln); } } ln.append(btn(z)); } }
      if (!col.textContent && !col.querySelector("select,input,button")) col.remove(); const c = el("div", "gn"); c.textContent = gn; q.append(r, c); p.append(q); }
    body.append(p); t.onclick = () => { close(); show(i); }; return { t, p };
  });
  const show = (i: number) => panes.forEach((z, n) => { z.p.hidden = n !== i; z.t.setAttribute("aria-selected", String(n === i)); });
  show(0);

  // 선택한 칸의 서식을 단추에 비춘다
  const on = (id: string, v: boolean) => root.querySelectorAll<HTMLElement>(`[data-id=${id}]`).forEach((e) => e.classList.toggle("on", v));
  let tm = 0; const later = () => { clearTimeout(tm); tm = window.setTimeout(sync, 60); };
  const sync = () => {
    try {
      const w = ws(), c = w?.getActiveCell(); if (!c) return; const s = w.getSheet().getComposedCellStyle(c.getRow(), c.getColumn()) ?? {}, ff = s.ff || "맑은 고딕";
      if (document.activeElement !== font) { if (![...font.options].some((o) => o.value === ff)) font.add(new Option(ff, ff)); font.value = ff; } if (document.activeElement !== size) size.value = String(s.fs || 11);
      on("bl", !!s.bl); on("it", !!s.it); on("ul", !!s.ul?.s); on("st", !!s.st?.s); on("wr", s.tb === 3); for (const n of [1, 2, 3]) { on("h" + n, s.ht === n); on("v" + n, (s.vt || 3) === n); } on("mg", c.isPartOfMerge());
      const p = s.n?.pattern || "General", i = FMT.findIndex((z) => z[1] === p); nf.value = i >= 0 ? String(i) : /%/.test(p) ? "7" : /^#,##0(\.0+)?$|^0(\.0+)?$/.test(p) ? "1" : "u";
      on("gl", !w.hasHiddenGridLines()); const z = w.getFreeze(); on("fz", (z?.xSplit ?? 0) + (z?.ySplit ?? 0) > 0); on("flt", !!w.getFilter?.());
    } catch { /* 문서를 바꾸는 순간 */ }
  };
  api.addEvent(api.Event.CommandExecuted, later); later();
  return { tab: show, sync: later, close };
}
