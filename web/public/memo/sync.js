// 회사 서버(동원 WORKS)와 맞추기. 이 브라우저의 메모(store.js)가 먼저고, 바뀐 것만 주고받는다
//   sync:on 켜짐 · sync:seq 어디까지 받았는지 · sync:d:<번호> 아직 안 보낸 메모 · sync:r:<번호> { rev, imgs, h } 마지막으로 맞춘 모습
import * as M from "./model.js";
import * as S from "./store.js";
const D = "sync:d:", R = "sync:r:", LAYOUT = ["x", "y", "w", "h", "show", "fold", "order", "alpha"], u = document.documentElement.dataset.u;
let hook = {}, running = null, again = false, timer = 0, last = 0;
export const isOn = () => S.kv.get("sync:on");
const hash = async (n) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([n.lock ? n.lock.data : [n.title, n.body], n.color, n.top, n.alarm, n.deleted]))))].map((b) => b.toString(16).padStart(2, "0")).join("");
const pics = (n) => [...new Set(n.body.filter((b) => b.t === "img").map((b) => b.id))];
class Stop extends Error {}
async function call(q, body) {
  let r, d; try { r = await fetch("/memo/data" + q, { ...(body && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }), cache: "no-store", redirect: "error", signal: AbortSignal.timeout(30000) }); d = await r.json(); } catch { throw new Stop("인터넷이 되면 서버에 저장"); }
  if (r.status === 401) throw new Stop("로그인하면 서버에 저장"); if (r.status >= 500) throw new Stop("잠시 뒤 서버에 저장"); return { s: r.status, d };
}
// 서버가 준 메모를 이 브라우저 모양으로. 가지고 있는 사진은 다시 받지 않는다
async function whole(m, mine) { if (!m.far && m.imgs.every((i) => mine?.images[i] || m.note.images[i])) return M.clean({ ...m.note, images: { ...Object.fromEntries(m.imgs.filter((i) => mine?.images[i]).map((i) => [i, mine.images[i]])), ...m.note.images } }); const { s, d } = await call("?id=" + m.id); return s === 200 && d.memo.note ? M.clean(d.memo.note) : null; }
const settle = async (n, rev, imgs) => S.kv.set(R + n.id, { rev, imgs: n.lock ? [] : imgs, h: await hash(n) });
const forget = async (id) => { await S.kv.del(D + id); await S.kv.del(R + id); };

async function pull() {
  const seq = (await S.kv.get("sync:seq")) || 0, { s, d } = await call("?since=" + seq); if (s !== 200) throw new Stop("잠시 뒤 서버에 저장");
  const put = [], drop = [];
  for (const m of d.memos) {
    const r = await S.kv.get(R + m.id); if (r?.rev === m.rev || (await S.kv.get(D + m.id))) continue;      // 내가 보낸 것이거나, 아직 안 보낸 내 것이 있으면 보낼 때 맞춘다
    if (m.gone) { if ((await S.get([m.id])).length) { await S.drop([m.id], true); drop.push(m.id); } await forget(m.id); continue; }
    const n = await whole(m, (await S.get([m.id]))[0]); if (!n) continue; await S.put([n], true); await settle(n, m.rev, m.imgs); put.push(n.id);
  }
  await S.kv.set("sync:seq", d.seq); if (put.length) S.heard({ put }); if (drop.length) S.heard({ drop }); return d.memos.length;
}
async function pushOne(id) {
  const token = await S.kv.get(D + id); let [n] = await S.get([id]), r = await S.kv.get(R + id), all = false;
  if (!n) { if (r) await call("", { action: "gone", ids: [id] }); return forget(id); }
  if (!r && (M.isEmpty(n) || hook.skip?.(n))) return S.kv.del(D + id);
  for (let i = 0; i < 5; i++) {
    const { s, d } = await call("", { action: "put", base: r?.rev || 0, note: { ...n, images: Object.fromEntries(Object.entries(n.images).filter(([k]) => all || !r?.imgs?.includes(k))) } });
    if (s === 200) { await settle(n, d.rev, pics(n)); if ((await S.kv.get(D + id)) === token) await S.kv.del(D + id); return; }
    if (s === 422) { all = true; continue; }
    if (s !== 409) throw new Error(d.error || "메모를 서버에 저장하지 못했어요.");
    const m = d.memo, mine = await hash(n);
    if (!m.note) { if (m.rev && mine === r?.h) { await S.drop([id], true); await forget(id); return S.heard({ drop: [id] }); } r = { rev: m.rev, imgs: [], h: r?.h }; continue; }
    const his = await whole(m, n), theirs = await hash(his);
    if (theirs === mine || theirs === r?.h) { r = { rev: m.rev, imgs: m.imgs, h: theirs }; continue; }                 // 서버 쪽은 자리만 바뀜: 내 것을 저장
    if (mine === r?.h) { for (const k of LAYOUT) his[k] = n[k]; n = his; await S.put([n], true); S.heard({ put: [id] }); r = { rev: m.rev, imgs: m.imgs, h: theirs }; continue; }   // 나는 자리만 바꿈: 서버 글을 받음
    const twin = { ...n, id: M.newId(), title: n.lock ? "" : ((n.title ? n.title + " " : "") + "(겹친 내용)").slice(0, 200), x: n.x + 28, y: n.y + 28 };                              // 둘 다 고침: 둘 다 남김
    await S.put([twin]); await S.put([his], true); await settle(his, m.rev, m.imgs); await S.kv.del(D + id); S.heard({ put: [id, twin.id] }); hook.twin?.(); return;
  }
  throw new Error("메모를 서버에 저장하지 못했어요.");
}
async function go() {
  if ((await isOn()) !== true) return; last = Date.now(); await hook.flush?.(); let bad = "";
  try {
    await pull(); await hook.flush?.();
    for (const k of (await S.kv.keys()).filter((k) => typeof k === "string" && k.startsWith(D))) try { await pushOne(k.slice(D.length)); } catch (e) { if (e instanceof Stop) throw e; console.error(e); bad = e.message; }
    hook.say?.(bad ? "서버에 저장 못 한 메모 있음" : "서버에 저장됨"); if (bad) hook.fail?.(bad);
  } catch (e) { if (!(e instanceof Stop)) console.error(e); hook.say?.(e instanceof Stop ? e.message : "잠시 뒤 서버에 저장"); }
}
export function sync() { if (running) { again = true; return running; } return (running = (navigator.locks ? navigator.locks.request("mozzi-sync-" + u, go) : go()).catch(console.error).finally(() => { running = null; if (again) { again = false; soon(); } })); }
export const soon = (ms = 1200) => { clearTimeout(timer); timer = setTimeout(sync, ms); };
export async function turn(on) { if (on) for (const n of (await S.load()).notes) if (!(await S.kv.get(R + n.id))) await S.kv.set(D + n.id, M.newId()); await S.kv.set("sync:on", on); if (on) return sync(); }
export function start(h) {
  hook = h; S.onWrite(async (ids) => { for (const i of ids) await S.kv.set(D + i, M.newId()); }, () => soon());
  const back = () => { if (document.hidden) { clearTimeout(timer); sync(); } else if (Date.now() - last > 8000) sync(); };
  document.addEventListener("visibilitychange", back); addEventListener("focus", () => { if (Date.now() - last > 8000) sync(); }); addEventListener("online", () => sync());
}
