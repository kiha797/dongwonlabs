// 관리자 (/admin) - DW웍스 전산관리자만: 다운로드 기록, 직원, 연결된 PC, 제품 상태
import { Hono } from "hono";
import { type Device, type Product, type User } from "../db";
import { type AppEnv, type C, flashRedirect, form, pageCtx, pageOf, PER_PAGE } from "../ctx";
import * as A from "../views/admin";
import { notifyUser } from "../live";
import { ErrorPage } from "../views/pages";

const admin = new Hono<AppEnv>();

admin.use("*", async (c, next) => {
  if (c.get("user")?.role !== "admin") return c.html(<ErrorPage c={pageCtx(c)} code={403} msg="전산관리자만 볼 수 있는 페이지입니다." />, 403);
  await next();
});

const list = async <T,>(c: C, cols: string, from: string, order: string) => {
  const page = pageOf(c), db = c.env.DB;
  const n = (await db.prepare(`SELECT COUNT(*) n FROM ${from}`).first<{ n: number }>())?.n || 0;
  const items = (await db.prepare(`SELECT ${cols} FROM ${from} ORDER BY ${order} LIMIT ? OFFSET ?`).bind(PER_PAGE, (page - 1) * PER_PAGE).all<T>()).results;
  return { items, total: n, page, pages: Math.ceil(n / PER_PAGE) };
};

admin.get("/", async (c) => c.html(<A.Downloads c={pageCtx(c)} {...await list<A.Log>(c, "*", "download_log", "id DESC")} />));
admin.get("/users", async (c) => c.html(<A.Users c={pageCtx(c)} {...await list<User & { pcs: number }>(c,
  "u.*, (SELECT COUNT(DISTINCT device_id) FROM devices d WHERE d.user_id = u.id AND d.revoked = 0) pcs", "users u WHERE u.provider = 'works'", "u.last_login_at DESC")} />));
admin.get("/devices", async (c) => c.html(<A.Devices c={pageCtx(c)} {...await list<Device & { name: string }>(c,
  "d.*, u.email, u.name", "devices d JOIN users u ON u.id = d.user_id WHERE d.revoked = 0", "d.last_seen_at DESC")} />));

admin.post("/devices/:id/revoke", async (c) => {
  const dev = await c.env.DB.prepare("UPDATE devices SET revoked = 1 WHERE id = ? RETURNING user_id").bind(Number(c.req.param("id"))).first<{ user_id: number }>();
  if (dev) await notifyUser(c.env, dev.user_id);
  return flashRedirect(c, "success", "PC 로그인을 해제했습니다.", "/admin/devices");
});

admin.get("/products", async (c) => c.html(<A.Products c={pageCtx(c)} items={(await c.env.DB.prepare("SELECT * FROM products ORDER BY sort").all<Product>()).results} />));
admin.post("/products/:id", async (c) => {
  const f = await form(c);
  await c.env.DB.prepare("UPDATE products SET status = ? WHERE id = ?").bind(f.status === "released" ? "released" : "coming", Number(c.req.param("id"))).run();
  return flashRedirect(c, "success", "저장했습니다.", "/admin/products");
});

export default admin;
