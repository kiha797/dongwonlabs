// 메모 보관: 이 브라우저 안(IndexedDB). 회사 서버와 맞추는 일은 sync.js 가 한다
import { KEEP, clean, pack, unpack } from "./model.js";
let db; const chan = "BroadcastChannel" in self ? new BroadcastChannel("mozzi-memo-" + document.documentElement.dataset.u) : null;
const open = () => (db ||= new Promise((ok, no) => { const r = indexedDB.open("mozzi-memo-" + document.documentElement.dataset.u, 1); r.onupgradeneeded = () => { r.result.createObjectStore("notes", { keyPath: "id" }); r.result.createObjectStore("kv"); r.result.createObjectStore("backup", { keyPath: "at" }); }; r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); }; r.onerror = () => no(r.error); }));
const tx = async (store, mode, fn) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction(store, mode), q = fn(t.objectStore(store)); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); }); };

export const SET = { theme: "light", color: "lemon", w: 300, h: 280, alpha: 100, size: 15, font: "", magnet: true, sort: "manual", panel: true, relock: 5, sound: true, view: "list" };
export const load = async () => ({ notes: (await tx("notes", "readonly", (s) => s.getAll())).map((n) => clean(n)).filter(Boolean), set: { ...SET, ...(await tx("kv", "readonly", (s) => s.get("set"))) } });
// quiet: 서버에서 받은 것을 적을 때 (다시 보내지 않는다)
let mark = async () => {}, after = () => {}, ear = () => {};
export const onWrite = (m, a) => { mark = m; after = a; };
export const put = async (list, quiet) => { if (!quiet) await mark(list.map((n) => n.id)); await tx("notes", "readwrite", (s) => { for (const n of list) s.put(n); }); chan?.postMessage({ put: list.map((n) => n.id) }); if (!quiet) after(); };
export const drop = async (ids, quiet) => { if (!quiet) await mark(ids); await tx("notes", "readwrite", (s) => { for (const i of ids) s.delete(i); }); chan?.postMessage({ drop: ids }); if (!quiet) after(); };
export const get = async (ids) => { const out = []; for (const i of ids) { const n = await tx("notes", "readonly", (s) => s.get(i)); if (n) out.push(clean(n)); } return out; };
export const saveSet = async (v) => { await tx("kv", "readwrite", (s) => s.put(v, "set")); chan?.postMessage({ set: v }); };
export const kv = { get: (k) => tx("kv", "readonly", (s) => s.get(k)), set: (k, v) => tx("kv", "readwrite", (s) => s.put(v, k)), del: (k) => tx("kv", "readwrite", (s) => s.delete(k)), keys: () => tx("kv", "readonly", (s) => s.getAllKeys()) };
export const heard = (m) => ear(m);
export const listen = (fn) => { ear = fn; if (chan) chan.onmessage = (e) => fn(e.data); };

/* 자동 백업: 하루에 하나, 최근 14개. 되돌리기 직전에도 하나 남긴다 */
export const backups = async () => (await tx("backup", "readonly", (s) => s.getAll())).sort((a, b) => b.at - a.at).map((b) => ({ at: b.at, why: b.why, count: b.count }));
export async function backup(notes, why = "") { if (!notes.length) return; const at = Date.now(); await tx("backup", "readwrite", (s) => s.put({ at, why, count: notes.filter((n) => !n.deleted).length, data: pack(notes) })); const old = (await backups()).slice(14); if (old.length) await tx("backup", "readwrite", (s) => { for (const b of old) s.delete(b.at); }); }
export async function daily(notes) { const l = await backups(), d = (t) => new Date(t).toDateString(); if (!l.some((b) => !b.why && d(b.at) === d(Date.now()))) await backup(notes); }
export const readBackup = async (at) => unpack((await tx("backup", "readonly", (s) => s.get(at)))?.data || "");
// 메모를 잠그면 자동 백업에 남아 있던 잠그기 전 내용도 바꿔 둔다
export async function scrub(note) { for (const b of await tx("backup", "readonly", (s) => s.getAll())) { const d = unpack(b.data); if (!d) continue; let hit = false; const l = d.notes.map((n) => (n.id === note.id && !n.lock ? ((hit = true), { ...note, deleted: n.deleted }) : n)); if (hit) await tx("backup", "readwrite", (s) => s.put({ ...b, data: pack(l) })); } }
export const expired = (notes) => notes.filter((n) => n.deleted && Date.now() - n.deleted > KEEP).map((n) => n.id);
