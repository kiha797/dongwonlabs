// PC 프로그램(모찌캡처 등)이 쓰는 API - 로그인 연결, 라이선스 확인, 광고 목록
// (예전 파이썬 서버와 주소·응답 형식이 같아서 PC 프로그램은 그대로 동작)
import { Hono } from "hono";
import { randomToken, sha256 } from "../auth";
import { addMinutes, now, type Device, type DeviceCode, type Product, type User } from "../db";
import { cmpVer, employeeActive, FILES, fileOf, keyOf, sameText, sendFile, signedUrl, validSign, VERSION } from "../works";
import { type AppEnv, type C, siteUrl } from "../ctx";
import { connectLive } from "../live";

const api = new Hono<AppEnv>();
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";   // 헷갈리는 0/O, 1/I 제외

function userCode(): string {
  const r = crypto.getRandomValues(new Uint8Array(8));
  const s = [...r].map((b) => CODE_CHARS[b % CODE_CHARS.length]).join("");
  return `${s.slice(0, 4)}-${s.slice(4)}`;
}

async function bearer(c: C): Promise<{ dev: Device; user: User } | null> {
  const auth = c.req.header("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return null;
  const dev = await c.env.DB.prepare("SELECT * FROM devices WHERE token_hash = ? AND revoked = 0").bind(await sha256(auth.slice(7).trim())).first<Device>();
  if (!dev) return null;
  const user = await c.env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(dev.user_id).first<User>();
  if (!user || user.status !== "active" || !(await employeeActive(c.env, user))) return null;
  c.executionCtx.waitUntil(c.env.DB.prepare("UPDATE devices SET last_seen_at = ? WHERE id = ?").bind(now(), dev.id).run());
  return { dev, user };
}

async function body(c: C): Promise<Record<string, any>> {
  try { return await c.req.json(); } catch { return {}; }
}

api.post("/api/device/start", async (c) => {
  const d = await body(c);
  const deviceCode = randomToken(32);
  const code = userCode();
  const t = now();
  await c.env.DB.prepare(`INSERT INTO device_codes (device_code, user_code, device_id, device_name, app, app_version, created_at, expires_at)
    VALUES (?,?,?,?,?,?,?,?)`).bind(deviceCode, code, String(d.device_id || "").slice(0, 100), String(d.device_name || "").slice(0, 100),
    String(d.app || "capture").slice(0, 30), String(d.version || "").slice(0, 30), t, addMinutes(t, 10)).run();
  return c.json({ device_code: deviceCode, user_code: code, interval: 3, expires_in: 600,
    verify_url: `${siteUrl(c)}/device?code=${code}` });
});

api.post("/api/device/poll", async (c) => {
  const d = await body(c);
  const dc = await c.env.DB.prepare("SELECT * FROM device_codes WHERE device_code = ?").bind(String(d.device_code || "")).first<DeviceCode>();
  if (!dc) return c.json({ status: "invalid" }, 404);
  if (dc.status === "pending" && dc.expires_at < now()) return c.json({ status: "expired" });
  if (dc.status === "approved" && dc.token) {
    await c.env.DB.prepare("UPDATE device_codes SET token = NULL, status = 'used' WHERE id = ?").bind(dc.id).run();
    return c.json({ status: "approved", token: dc.token });
  }
  return c.json({ status: dc.status });
});

api.get("/api/me", async (c) => {
  const b = await bearer(c);
  if (!b) return c.json({ error: "unauthorized" }, 401);
  const base = siteUrl(c);
  return c.json({
    email: b.user.email, name: b.user.name || b.user.email.split("@")[0], premium: false,
    plan_name: c.get("settings").plan_name,
    expires_at: null,
    mypage_url: `${base}/mypage`, pricing_url: base,
  });
});

// PC 프로그램이 켜져 있는 동안 연결해 두는 실시간 알림 통로 (유료 전환 등이 바로 반영되게)
api.get("/api/live", async (c) => {
  if (c.req.header("Upgrade") !== "websocket") return c.json({ error: "websocket only" }, 426);
  const b = await bearer(c);
  if (!b) return c.json({ error: "unauthorized" }, 401);
  return connectLive(c.env, b.user.id, c.req.raw);
});

api.post("/api/logout", async (c) => {
  const b = await bearer(c);
  if (b) await c.env.DB.prepare("UPDATE devices SET revoked = 1 WHERE id = ?").bind(b.dev.id).run();
  return c.json({ ok: true });
});

// 광고를 쓰지 않는다 (옛 프로그램이 물어봐도 항상 '없음')
api.get("/api/ads", (c) => c.json({ show_ads: false, banner: [], popup: [], pricing_url: siteUrl(c) }));

// ---------- 자동 업데이트: 로그인한 프로그램에게만 새 버전과 15분짜리 다운로드 주소를 준다 ----------
api.get("/api/release", async (c) => {
  const b = await bearer(c);
  if (!b) return c.json({ error: "login required" }, 401);
  const p = await c.env.DB.prepare("SELECT * FROM products WHERE slug = ? AND status = 'released'").bind(c.req.query("app") || "").first<Product>();
  const file = p ? fileOf(p.slug) : "";
  if (!p || !file || !(await c.env.FILES.head(keyOf(p.version, file)))) return c.json({ tag_name: "v0.0.0", body: "", assets: [] });
  return c.json({ tag_name: `v${p.version}`, body: "[필수]", assets: [{ name: file, browser_download_url: await signedUrl(c.env, siteUrl(c), p.version, file) }] },
    200, { "Cache-Control": "no-store" });
});

api.get("/api/file/:version/:file", async (c) => {
  const { version, file } = c.req.param();
  if (!VERSION.test(version) || !(file in FILES) || !(await validSign(c.env, version, file, c.req.query("e") || "", c.req.query("s") || "")))
    return c.json({ error: "link expired" }, 403);
  return (await sendFile(c.env, version, file)) || c.json({ error: "not found" }, 404);
});

// ---------- GitHub 빌드가 만든 설치파일 받기 ----------
const builder = (c: C) => !!c.env.RELEASE_KEY && sameText(c.req.header("Authorization") || "", `Bearer ${c.env.RELEASE_KEY}`);

api.put("/api/release/:version/:file", async (c) => {
  if (!builder(c)) return c.json({ error: "unauthorized" }, 401);
  const { version, file } = c.req.param();
  const size = Number(c.req.header("Content-Length"));
  if (!VERSION.test(version) || !(file in FILES) || !c.req.raw.body || !(size > 1024 * 1024 && size < 99 * 1024 * 1024)) return c.json({ error: "bad file" }, 400);
  const o = await c.env.FILES.put(keyOf(version, file), c.req.raw.body);
  return o && o.size === size ? c.json({ ok: true, size }) : c.json({ error: "size mismatch" }, 500);
});

/** 모두 올라온 뒤 한 번에 새 버전으로 바꾼다. 예전 버전은 파일마다 최근 3개만 남긴다 */
api.post("/api/release/:version", async (c) => {
  if (!builder(c)) return c.json({ error: "unauthorized" }, 401);
  const version = c.req.param("version");
  const files = (await body(c)).files as string[];
  if (!VERSION.test(version) || !Array.isArray(files) || !files.length || files.some((f) => !(f in FILES))) return c.json({ error: "bad request" }, 400);
  for (const f of files) if (!(await c.env.FILES.head(keyOf(version, f)))) return c.json({ error: `missing ${f}` }, 409);
  for (const f of files) if (FILES[f]) await c.env.DB.prepare("UPDATE products SET version = ?, status = 'released', download_url = ? WHERE slug = ?")
    .bind(version, `r2:${keyOf(version, f)}`, FILES[f]).run();
  const all = await c.env.FILES.list({ prefix: "releases/", limit: 1000 });
  const byFile = new Map<string, string[]>();
  for (const o of all.objects) { const [, v, f] = o.key.split("/"); byFile.set(f, [...(byFile.get(f) || []), v]); }
  const old = [...byFile].flatMap(([f, vs]) => vs.sort(cmpVer).reverse().slice(3).map((v) => keyOf(v, f)));
  if (old.length) await c.env.FILES.delete(old);
  return c.json({ ok: true, version, files: files.length, removed: old.length });
});

export default api;
