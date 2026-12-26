// DW웍스(works.ipharmkorea.com) 로그인 연결: 로그인 확인은 전부 DW웍스가 하고, 여기서는 결과만 받는다
import { HTTPException } from "hono/http-exception";
import { randomToken } from "./auth";
import { now, type Env, type User } from "./db";

export const WORKS = "https://works.ipharmkorea.com";
export interface WorksUser { id: string; username: string; name: string; admin: boolean }

/** 확인 결과를 다시 묻기까지의 시간 / DW웍스가 잠깐 응답하지 않을 때 봐주는 시간 */
export const RECHECK_MS = 5 * 60_000;
const GRACE_MS = 60 * 60_000;

async function ask(env: Env, body: Record<string, unknown>): Promise<{ user: WorksUser | null; sessionRef?: string | null }> {
  const r = await env.WORKS.fetch(`${WORKS}/api/labs-access`, {
    method: "POST", body: JSON.stringify(body),
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.LABS_SYNC_TOKEN || ""}` },
  });
  if (!r.ok) throw new Error(`works ${r.status}`);
  const d = (await r.json()) as { user?: WorksUser | null; sessionRef?: string | null };
  if (d.user === undefined) throw new Error("works: bad answer");
  return { user: d.user, sessionRef: d.sessionRef };
}

/** 모찌메모 보관: 메모는 동원 WORKS 에 둔다. 누구의 메모인지는 WORKS 가 이 로그인(ref)으로 정하고, 여기서는 그대로 전한다 */
export async function memoData(env: Env, ref: string, query: string, body?: string): Promise<Response> {
  const r = await env.WORKS.fetch(`${WORKS}/api/memos${query}`, { method: body === undefined ? "GET" : "POST", body, headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.LABS_SYNC_TOKEN || ""}`, "x-labs-session": ref } });
  return new Response(r.body, { status: r.status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}

const unavailable = () => new HTTPException(503, { message: "동원 WORKS 로그인 확인이 잠시 되지 않습니다. 잠시 후 다시 시도해 주세요." });

export const newState = () => [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, "0")).join("");

export async function exchange(env: Env, code: string, state: string) {
  try { return await ask(env, { action: "exchange", code, state }); } catch (e) { console.error(e); throw unavailable(); }
}

/** 동원 WORKS 프로그램이 발급한 1회용 표를 로그인으로 바꾼다 */
export async function redeem(env: Env, ticket: string) {
  try { return await ask(env, { action: "redeem", ticket }); } catch (e) { console.error(e); return { user: null, sessionRef: null }; }
}

/** 홈페이지 로그인이 아직 유효한지. true/false, 확인을 못 했으면 최근 확인 시각을 보고 판단 */
export async function sessionAlive(env: Env, ref: string, checkedAt: number): Promise<{ user: WorksUser | null; checked: boolean }> {
  try { return { user: (await ask(env, { action: "session", sessionRef: ref })).user, checked: true }; } catch (e) {
    console.error(e);
    if (Date.now() - checkedAt < GRACE_MS) return { user: null, checked: false };
    throw unavailable();
  }
}

/** PC 프로그램: 사원 계정이 아직 사용 중인지 (퇴사·중지면 false) */
export async function employeeActive(env: Env, u: User): Promise<boolean> {
  if (u.provider !== "works" || !u.provider_id) return false;
  const last = u.works_checked_at ? Date.parse(u.works_checked_at) : 0;
  if (Date.now() - last < RECHECK_MS) return true;
  let live: WorksUser | null;
  try { live = (await ask(env, { action: "user", id: u.provider_id })).user; } catch (e) {
    console.error(e);
    if (Date.now() - last < GRACE_MS) return true;
    throw unavailable();                       // 401 로 답하면 프로그램이 로그아웃되므로 503
  }
  if (!live) return false;
  await env.DB.prepare("UPDATE users SET works_checked_at = ? WHERE id = ?").bind(now(), u.id).run();
  return true;
}

/** DW웍스 사원을 labs 회원표에 맞춰 둔다 (비밀번호는 저장하지 않음) */
export async function upsertUser(env: Env, w: WorksUser): Promise<User> {
  const db = env.DB, role = w.admin ? "admin" : "user", t = now();
  const old = await db.prepare("SELECT * FROM users WHERE provider = 'works' AND provider_id = ?").bind(w.id).first<User>();
  if (old) await db.prepare("UPDATE users SET email = ?, name = ?, role = ?, works_checked_at = ?, last_login_at = ? WHERE id = ?")
    .bind(w.username, w.name, role, t, t, old.id).run();
  else await db.prepare(`INSERT INTO users (email, name, role, provider, provider_id, created_at, works_checked_at, last_login_at)
    VALUES (?,?,?,'works',?,?,?,?)`).bind(w.username, w.name, role, w.id, t, t, t).run();
  return (await db.prepare("SELECT * FROM users WHERE provider = 'works' AND provider_id = ?").bind(w.id).first<User>())!;
}

// ---------- 설치파일 (R2) ----------
export const FILES: Record<string, string> = {
  "MochiCapture_Setup.exe": "capture", "MochiPDF_Setup.exe": "pdf", "MochiZip_Setup.exe": "zip",
  "MochiHwp_Setup.exe": "hwp", "MochiCell_Setup.exe": "cell", "MochiHwp_Web.zip": "",
};
export const VERSION = /^\d{1,4}\.\d{1,4}\.\d{1,5}$/;
export const fileOf = (slug: string) => Object.keys(FILES).find((f) => FILES[f] === slug && slug) || "";
export const keyOf = (version: string, file: string) => `releases/${version}/${file}`;
export const cmpVer = (a: string, b: string) => {
  const x = a.split(".").map(Number), y = b.split(".").map(Number);
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
};

async function sign(env: Env, text: string): Promise<string> {
  if (!env.SECRET_KEY) throw new Error("SECRET_KEY missing");
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(`file:${env.SECRET_KEY}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const s = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(text));
  return [...new Uint8Array(s)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
/** 로그인한 프로그램에게만 주는 15분짜리 다운로드 주소 */
export async function signedUrl(env: Env, base: string, version: string, file: string): Promise<string> {
  const exp = Date.now() + 15 * 60_000;
  return `${base}/api/file/${version}/${file}?e=${exp}&s=${await sign(env, `${version}/${file}/${exp}`)}`;
}
export async function validSign(env: Env, version: string, file: string, exp: string, sig: string): Promise<boolean> {
  return Number(exp) > Date.now() && sig.length === 64 && sameText(await sign(env, `${version}/${file}/${exp}`), sig);
}
export function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
export async function sendFile(env: Env, version: string, file: string): Promise<Response | null> {
  const o = await env.FILES.get(keyOf(version, file));
  if (!o) return null;
  return new Response(o.body, { headers: { "Content-Type": "application/octet-stream", "Content-Length": String(o.size),
    "Content-Disposition": `attachment; filename="${file}"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
export { randomToken };
