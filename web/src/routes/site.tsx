// 사용자 사이트 - 홈, 제품, 요금제, 로그인/회원가입, 마이페이지, 구독 결제, PC 로그인 승인
import { Hono } from "hono";
import { randomToken, safeNext, saveSession, sha256 } from "../auth";
import { exchange, fileOf, memoData, newState, redeem, sendFile, upsertUser, WORKS } from "../works";
import { activeDevices, now, type DeviceCode, type Product, LINKS } from "../db";
import { type AppEnv, type C, flashRedirect, form, pageCtx } from "../ctx";
import * as V from "../views/pages";
import { notifyUser } from "../live";
import webTools from "../web_tools.json";

const site = new Hono<AppEnv>();

function needLogin(c: C): Response | null {
  if (c.get("user")) return null;
  const u = new URL(c.req.url);
  return c.redirect(`/login?next=${encodeURIComponent(u.pathname + u.search)}`);
}

site.get("/", async (c) => {
  const products = (await c.env.DB.prepare("SELECT * FROM products ORDER BY sort").all<Product>()).results;
  return c.html(<V.Home c={pageCtx(c)} products={products} />);
});

// 모찌메모 · 모찌슬라이드: 동원 WORKS 메뉴에서 여는 웹 화면 (로그인 확인은 index.tsx 가 먼저 한다)
// 발표 자료는 이 브라우저 안에만 있고, 메모는 본인이 켰을 때만 회사 서버로 간다. 아래 규칙 때문에 화면이 다른 사이트로 자료를 보낼 수 없다
const TOOL_CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data: blob: https://cdn.jsdelivr.net; connect-src 'self' data: blob:; frame-src 'self' blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'self'";
for (const slug of ["memo", "slide"] as const) {
  site.get(`/${slug}`, (c) => c.redirect(`/${slug}/`));
  site.get(`/${slug}/`, (c) => {
    c.header("Content-Security-Policy", TOOL_CSP);
    c.header("X-Content-Type-Options", "nosniff");
    c.header("Referrer-Policy", "no-referrer");
    c.header("Cache-Control", "private, no-store");
    // data-u: 한 PC 를 여럿이 써도 메모가 섞이지 않게 저장 자리를 직원별로 나누는 번호
    return c.html(webTools[slug].replace('<html lang="ko">', `<html lang="ko" data-u="${c.get("user")!.id}">`));
  });
}
// 모찌셀: 동원 WORKS 메뉴에서 여는 웹 화면. 첨부파일 미리보기와 같은 프로그램(public/viewer/cell)을 고칠 수 있는 상태로 연다
site.get("/cell", (c) => c.redirect("/cell/"));
site.get("/cell/", async (c) => {
  const r = await c.env.ASSETS.fetch(new Request(new URL("/viewer/cell/", c.req.url)));
  if (!r.ok) return c.notFound();
  c.header("Content-Security-Policy", TOOL_CSP.replace("script-src 'self'", "script-src 'self' 'wasm-unsafe-eval'") + "; worker-src 'self' blob:");
  c.header("X-Content-Type-Options", "nosniff");
  c.header("Referrer-Policy", "no-referrer");
  c.header("Cache-Control", "private, no-store");
  return c.html((await r.text()).replace(/((?:href|src)=")\.\//g, "$1/viewer/cell/"));
});
// 모찌Docs: 동원 WORKS 메뉴에서 여는 웹 화면. 화면 파일은 배포.py 가 public/hwp 에 두고, 첫 화면(page.txt)은 로그인을 확인한 뒤 여기서만 내보낸다
site.get("/hwp", (c) => c.redirect("/hwp/"));
site.get("/hwp/", async (c) => {
  const r = await c.env.ASSETS.fetch(new Request(new URL("/hwp/page.txt", c.req.url)));
  if (!r.ok) return c.notFound();
  c.header("Content-Security-Policy", TOOL_CSP.replace("script-src 'self'", "script-src 'self' 'wasm-unsafe-eval'") + "; worker-src 'self' blob:; manifest-src 'self'");
  c.header("X-Content-Type-Options", "nosniff");
  c.header("Referrer-Policy", "no-referrer");
  c.header("Cache-Control", "private, no-store");
  return c.html((await r.text()).replace('<html lang="ko">', `<html lang="ko" data-u="${c.get("user")!.id}">`));
});
// 모찌메모 자료 (로그인 · 요청 출처 확인은 index.tsx 가 먼저 한다)
site.get("/memo/data", (c) => { const q = new URLSearchParams(); for (const k of ["id", "since"]) { const v = c.req.query(k); if (v) q.set(k, v); } return memoData(c.env, c.get("session").ref!, q.size ? `?${q}` : ""); });
site.post("/memo/data", async (c) => { if (Number(c.req.header("Content-Length") || 0) > 16_000_000) return c.json({ error: "메모가 너무 큽니다." }, 413); return memoData(c.env, c.get("session").ref!, "", await c.req.text()); });
site.get("/guide", (c) => c.html(<V.Guide c={pageCtx(c)} />));

site.get("/products/:slug", async (c) => {
  const p = await c.env.DB.prepare("SELECT * FROM products WHERE slug = ?").bind(c.req.param("slug")).first<Product>();
  if (!p) return c.notFound();
  return c.html(<V.ProductPage c={pageCtx(c)} p={p} />);
});

site.get("/download/:slug", async (c) => {
  const p = await c.env.DB.prepare("SELECT * FROM products WHERE slug = ?").bind(c.req.param("slug")).first<Product>();
  if (!p) return c.notFound();
  if (LINKS[p.slug]) return c.redirect(LINKS[p.slug]);
  const file = fileOf(p.slug);
  const r = p.status === "released" && file ? await sendFile(c.env, p.version, file) : null;
  if (!r) return flashRedirect(c, "info", `${p.name} 설치 파일을 준비하고 있습니다. 잠시 후 다시 받아 주세요.`, `/products/${p.slug}`);
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE products SET downloads = downloads + 1 WHERE id = ?").bind(p.id),
    c.env.DB.prepare("INSERT INTO download_log (user_id, username, name, file, version, created_at) VALUES (?,?,?,?,?,?)")
      .bind(c.get("user")!.id, c.get("user")!.email, c.get("user")!.name, file, p.version, now()),
  ]);
  return r;
});

for (const old of ["/pricing", "/signup", "/support", "/subscribe"]) site.get(old, (c) => c.redirect("/"));
site.get("/terms", (c) => c.html(<V.Policy c={pageCtx(c)} kind="terms" />));
site.get("/privacy", (c) => c.html(<V.Policy c={pageCtx(c)} kind="privacy" />));

// ---------- 로그인 / 회원가입 ----------
/** 로그인은 DW웍스에서만 한다: DW웍스로 보냈다가 확인 코드를 받아 돌아온다 */
site.get("/login", async (c) => {
  const next = safeNext(c.req.query("next"), "/");
  if (c.req.query("out")) return c.html(<V.SignedOut c={pageCtx(c)} />);
  const s = { ...c.get("session"), oauth_state: newState(), next: next.startsWith("/login") || next.startsWith("/\\") ? "/" : next };
  await saveSession(c, s);
  return c.redirect(`${WORKS}/?labs_sso=1&state=${s.oauth_state}`);
});

/** 동원 WORKS 프로그램 · 앱에서 넘어올 때: 이 브라우저에는 WORKS 로그인이 없으므로 60초짜리 1회용 표로 확인한다 */
site.get("/auth/works", async (c) => {
  const next = safeNext(c.req.query("next"), "/"), ticket = c.req.query("ticket") || "";
  // 표를 못 쓰면 원래 가려던 곳으로 (로그인이 없거나 끝났으면 거기서 로그인으로 보낸다)
  const go = () => c.redirect(next);
  // 다른 웹사이트가 만든 링크로는 로그인시키지 않는다 (프로그램이 브라우저를 열면 none)
  if (!["none", "same-site", "same-origin"].includes(c.req.header("Sec-Fetch-Site") || "") || !/^[a-f0-9]{64}$/.test(ticket)) return go();
  const r = await redeem(c.env, ticket);
  if (!r.user || !r.sessionRef) return go();
  const user = await upsertUser(c.env, r.user);
  await saveSession(c, { uid: user.id, ref: r.sessionRef, chk: Date.now(), csrf: randomToken(18), exp: Date.now() + 30 * 86400_000 });
  return go();
});

site.get("/auth/callback", async (c) => {
  const s = c.get("session");
  const state = c.req.query("state") || "", code = c.req.query("code") || "";
  if (!code || !s.oauth_state || state !== s.oauth_state) return c.html(<V.SignedOut c={pageCtx(c)} msg="로그인 시간이 지났습니다. 다시 로그인해 주세요." />, 400);
  const r = await exchange(c.env, code, state);
  if (!r.user || !r.sessionRef) return c.html(<V.SignedOut c={pageCtx(c)} msg="동원 WORKS 로그인을 확인하지 못했습니다. 다시 로그인해 주세요." />, 401);
  const user = await upsertUser(c.env, r.user);
  await saveSession(c, { uid: user.id, ref: r.sessionRef, chk: Date.now(), csrf: randomToken(18), exp: Date.now() + 30 * 86400_000 });
  return c.redirect(s.next || "/");
});

site.post("/logout", async (c) => {
  await saveSession(c, { csrf: randomToken(18), exp: Date.now() + 30 * 86400_000 });
  return c.redirect("/login?out=1");
});

// ---------- 마이페이지 ----------
site.get("/mypage", async (c) => {
  const r = needLogin(c); if (r) return r;
  const user = c.get("user")!;
  return c.html(<V.MyPage c={pageCtx(c)} user={user} devices={await activeDevices(c.env, user.id)} />);
});

site.post("/mypage/devices/:id/revoke", async (c) => {
  const r = needLogin(c); if (r) return r;
  const dev = await c.env.DB.prepare("SELECT * FROM devices WHERE id = ? AND user_id = ?").bind(Number(c.req.param("id")), c.get("user")!.id)
    .first<{ id: number; device_name: string }>();
  if (!dev) return c.notFound();
  await c.env.DB.prepare("UPDATE devices SET revoked = 1 WHERE id = ?").bind(dev.id).run();
  await notifyUser(c.env, c.get("user")!.id);
  return flashRedirect(c, "success", `'${dev.device_name}' 기기의 로그인을 해제했습니다.`, "/mypage");
});

// ---------- PC 프로그램 로그인 승인 ----------
site.get("/device", async (c) => {
  const r = needLogin(c); if (r) return r;
  const code = (c.req.query("code") || "").trim().toUpperCase();
  const dc = code ? await c.env.DB.prepare("SELECT * FROM device_codes WHERE user_code = ?").bind(code).first<DeviceCode>() : null;
  return c.html(<V.DevicePage c={pageCtx(c)} code={code} dc={dc} expired={!!dc && dc.expires_at < now()} />);
});

site.post("/device", async (c) => {
  const r = needLogin(c); if (r) return r;
  const user = c.get("user")!;
  const f = await form(c);
  const db = c.env.DB;
  const dc = await db.prepare("SELECT * FROM device_codes WHERE user_code = ?").bind((f.code || "").trim().toUpperCase()).first<DeviceCode>();
  if (!dc || dc.status !== "pending" || dc.expires_at < now())
    return flashRedirect(c, "error", "코드가 맞지 않거나 시간이 지났습니다. PC 프로그램에서 로그인을 다시 눌러 주세요.", "/device");
  if (f.action === "deny") {
    await db.prepare("UPDATE device_codes SET status = 'denied' WHERE id = ?").bind(dc.id).run();
    return flashRedirect(c, "info", "연결을 거절했습니다.", "/mypage");
  }
  const limit = Number(c.get("settings").device_limit);
  const devices = await activeDevices(c.env, user.id);
  const same = devices.filter((d) => d.device_id === dc.device_id && d.app === dc.app);
  // 같은 PC 에서 모찌랩 프로그램 여러 개를 함께 써도 PC 1대로 계산
  const pcs = new Set(devices.map((d) => d.device_id));
  if (!pcs.has(dc.device_id) && pcs.size >= limit)
    return flashRedirect(c, "error", `PC는 최대 ${limit}대까지 연결할 수 있습니다. 아래 '내 PC 기기'에서 쓰지 않는 PC를 해제해 주세요.`, "/mypage");
  const token = randomToken(32);
  const t = now();
  await db.batch([
    ...same.map((d) => db.prepare("UPDATE devices SET revoked = 1 WHERE id = ?").bind(d.id)),
    db.prepare(`INSERT INTO devices (user_id, device_id, device_name, app, app_version, token_hash, created_at, last_seen_at)
      VALUES (?,?,?,?,?,?,?,?)`).bind(user.id, dc.device_id, dc.device_name || "내 PC", dc.app, dc.app_version, await sha256(token), t, t),
    db.prepare("UPDATE device_codes SET status = 'approved', user_id = ?, token = ? WHERE id = ?").bind(user.id, token, dc.id),
  ]);
  return c.html(<V.DeviceDone c={pageCtx(c)} dc={dc} />);
});

export default site;
