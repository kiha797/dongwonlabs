// MozziSlide 편집 화면: 부품을 모아 켠다. 파일은 이 브라우저 안에서만 다룬다
import { E, el, S, $, on, ui, all, draw, overlay, canUndo, setZoom, fit, view } from "./core.js";
import { ribbon } from "./ribbon.js";
import * as TB from "./tabs.js";
import * as FL from "./files.js";
import { bars } from "./status.js";
import { setExtra, undoKey, redoKey } from "./keys.js";
import { play, reading, showGet, showOpt } from "./present.js";
import { pane } from "./pane.js";
import { add as addMemo, reviewTab } from "./comments.js";
import { penTab } from "./pen.js";
import { setup, customMenu, rehearse } from "./show.js";
import { transTab, animTab, dropMine, preview } from "./motion.js";
import { crop, cropTo, cropFit } from "./crop.js";
import { linkDialog } from "./dialogs.js";
import { go } from "./ops.js";
import { setView } from "./thumbs.js";

TB.plug({ play, reading, showOpt, showGet, presenter: 1, trans: transTab, anim: animTab, masterTab: 1, comment: addMemo, review: reviewTab, pen: penTab, setup, custom: customMenu, rehearse, crop, cropTo, cropFit, pane: (k) => pane(k, true) });
const backstage = () => [
  { t: "새로 만들기", ic: "new-doc", kt: "N", on: FL.newDialog }, { t: "열기", ic: "open", key: "Ctrl+O", kt: "O", on: FL.choose1 }, null, { t: "저장", ic: "save", key: "Ctrl+S", kt: "S", on: FL.savePptx }, { t: "다른 이름으로 저장", ic: "save", kt: "A", on: FL.saveAs }, null, "내보내기", { t: "PDF 로 저장", ic: "pdf", kt: "E", on: () => { Object.assign(FL.PO, { what: "slides", range: "all", paper: "slide" }); return FL.printNow(); } }, { t: "그림(PNG)으로 저장 · 현재 슬라이드", ic: "photo", kt: "G", on: () => FL.savePng(false) }, { t: "그림(PNG)으로 저장 · 모든 슬라이드", ic: "photo", kt: "H", on: () => FL.savePng(true) }, null, { t: "인쇄", ic: "print", key: "Ctrl+P", kt: "P", on: FL.printDialog }];
const rib = ribbon({ TABS: TB.TABS(), NAMES: TB.NAMES, KEYS: TB.KEYS, BASE: TB.BASE, ORDER: TB.ORDER, state: TB.state, backstage });
bars({ play, reading });
setExtra({ play, reading, pane, animDel: dropMine, ribbon: rib, show: TB.toggleShow, crop, swapPic: TB.swapPic, comment: addMemo });

const sync = () => { rib.setCtx(TB.ctxTabs()); rib.refresh(); }; let mode = E.mode, tab = "";
for (const k of ["ui", "change", "caret", "tool"]) on(k, sync);
on("mode", () => { if (mode === E.mode) return; mode = E.mode; rib.setTabs(TB.TABS(), mode === "master" ? "master" : "view"); if (E.pane === "anim" || E.pane === "cm") pane(null); });
on("pane", (k, t) => pane(k, t)); on("needview", setView); on("preview", (k) => preview(Array.isArray(k) ? k : null)); on("goto", (t) => { const k = t === "fpic" ? "pic" : t; if (rib.cur !== k) rib.go(k); });
document.getElementById("rib").addEventListener("click", () => { if (tab !== E.tab) { tab = E.tab; overlay(); } });                // 애니메이션 탭을 열면 순서 번호가 보이게
FL.boot(); sync();

// 시험할 때 쓰는 손잡이
window.mozzi = { E, S, get doc() { return E.doc; }, get assets() { return E.assets; }, ui, all, draw, go, setZoom, fit, play, reading, pane, rib, load: FL.load, openFile: FL.openFile, savePptx: FL.savePptx, pptxBytes: FL.pptxBytes, slidePng: FL.slidePng, printPages: FL.printPages, canUndo, undoKey, redoKey };
void el; void $; void linkDialog; void view;
