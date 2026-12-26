// 모찌랩 웹사이트 (Cloudflare Workers) - 사용자 사이트 + 관리자 사이트 + PC 프로그램용 API
import { Hono } from "hono";
import { loadSession, saveSession } from "./auth";
import { ensureSchema, getSettings, getUser, type Env } from "./db";
import { type AppEnv, form, pageCtx } from "./ctx";
import adminRoutes from "./routes/admin";
import apiRoutes from "./routes/api";
import siteRoutes from "./routes/site";
import { HTTPException } from "hono/http-exception";
import { RECHECK_MS, sessionAlive } from "./works";
import { ErrorPage } from "./views/pages";

export { LiveHub } from "./live";

const app = new Hono<AppEnv>();

// 모든 요청: DB 준비 → 설정 → 로그인 세션 → 폼 보안(CSRF) 확인
app.use("*", async (c, next) => {
  await ensureSchema(c.env);
  c.set("settings", await getSettings(c.env));
  const isApi = c.req.path.startsWith("/api/");
  if (isApi) {
    c.set("user", null);
    c.set("premium", false);
    c.set("session", { csrf: "", exp: 0 });
    return next();
  }
  const session = await loadSession(c);
  c.set("session", session);
  const post = c.req.method === "POST", path = c.req.path;
  const data = path === "/memo/data";          // 화면이 뒤에서 부르는 주소: 로그인은 WORKS 가 요청마다 확인한다
  const open = path === "/login" || path === "/auth/callback" || path === "/auth/works";
  let user = session.uid && session.ref ? await getUser(c.env, session.uid) : null;
  if (user && user.status !== "active") user = null;
  // DW웍스 로그인이 살아 있는지 5분마다(저장·다운로드는 매번) 다시 확인한다
  if (user && !open && ((post && !data) || path.startsWith("/download/") || path.startsWith("/admin") || Date.now() - (session.chk || 0) > RECHECK_MS)) {
    const r = await sessionAlive(c.env, session.ref!, session.chk || 0);
    if (r.checked && (!r.user || r.user.id !== user.provider_id)) user = null;
    else if (r.checked) {
      const role = r.user!.admin ? "admin" : "user";
      if (role !== user.role) { await c.env.DB.prepare("UPDATE users SET role = ? WHERE id = ?").bind(role, user.id).run(); user.role = role; }
      session.chk = Date.now();
      await saveSession(c, session);
    }
  }
  c.set("user", user);
  c.set("premium", true);   // 직원용: 모든 기능 사용 (예전 화면 코드와 맞추기 위한 값)
  if (data && !user) return c.json({ error: "동원 WORKS 로그인이 필요합니다." }, 401);
  if (data && post) return c.req.header("Origin") === new URL(c.req.url).origin ? next() : c.json({ error: "요청 출처를 확인할 수 없습니다." }, 403);
  if (!user && !open) {
    if (post) return c.text("동원 WORKS 로그인이 필요합니다.", 401);
    const u = new URL(c.req.url);
    return c.redirect(`/login?next=${encodeURIComponent(u.pathname + u.search)}`);
  }
  if (!c.req.header("Cookie")?.includes("ml_sess=")) await saveSession(c, session);
  if (c.req.method === "POST") {
    const f = await form(c);
    if (f._csrf !== session.csrf)
      return c.html(<ErrorPage c={pageCtx(c)} code={400} msg="보안 토큰이 만료되었습니다. 페이지를 새로고침한 뒤 다시 시도해 주세요." />, 400);
  }
  await next();
});

app.route("/", apiRoutes);
app.route("/admin", adminRoutes);
app.route("/", siteRoutes);

app.notFound((c) => {
  if (c.req.path.startsWith("/api/")) return c.json({ error: "not found" }, 404);
  return c.html(<ErrorPage c={pageCtx(c)} code={404} msg="페이지를 찾을 수 없어요." />, 404);
});

app.onError((err, c) => {
  if (err instanceof HTTPException) {
    if (c.req.path.startsWith("/api/")) return c.json({ error: err.message }, err.status);
    return c.html(<ErrorPage c={pageCtx(c)} code={err.status} msg={err.message} />, err.status);
  }
  console.error(err);
  if (c.req.path.startsWith("/api/")) return c.json({ error: "server error" }, 500);
  return c.html(<ErrorPage c={pageCtx(c)} code={500} msg="잠시 문제가 생겼어요. 잠시 후 다시 시도해 주세요." />, 500);
});

export default {
  fetch: app.fetch,
  // 매일 오전 9시(한국 시간): 오래된 로그인 코드 정리
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil((async () => {
      await ensureSchema(env);
      await env.DB.prepare("DELETE FROM device_codes WHERE created_at < ?").bind(new Date(Date.now() - 86400_000).toISOString()).run();
    })());
  },
};
