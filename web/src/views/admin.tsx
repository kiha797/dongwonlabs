// 관리자 화면
import { APP_NAMES, fmt, type Device, type Product, type User } from "../db";
import { AdminLayout, Badge, Csrf, Pager, type PageCtx } from "./layout";

export interface Log { id: number; username: string; name: string; file: string; version: string; created_at: string }
type L<T> = { c: PageCtx; items: T[]; total: number; page: number; pages: number };

export const Downloads = ({ c, items, total, page, pages }: L<Log>) => (
  <AdminLayout c={c}>
    <div class="admin-top"><h1>다운로드 기록 <Badge>{total}건</Badge></h1></div>
    <div class="panel"><table class="table">
      <tr><th>시각</th><th>이름</th><th>아이디</th><th>파일</th><th>버전</th></tr>
      {items.length ? items.map((d) => <tr><td>{fmt(d.created_at)}</td><td>{d.name}</td><td>{d.username}</td><td>{d.file}</td><td>{d.version}</td></tr>)
        : <tr><td colspan={5} class="empty">아직 기록이 없습니다.</td></tr>}
    </table><Pager page={page} pages={pages} base="/admin" /></div>
  </AdminLayout>
);

export const Users = ({ c, items, total, page, pages }: L<User & { pcs: number }>) => (
  <AdminLayout c={c}>
    <div class="admin-top"><h1>사용한 직원 <Badge>{total}명</Badge></h1></div>
    <p class="muted">계정 추가·중지는 동원 WORKS에서 합니다. 거기서 중지하면 여기도 5분 안에 막힙니다.</p>
    <div class="panel"><table class="table">
      <tr><th>이름</th><th>아이디</th><th>권한</th><th>연결된 PC</th><th>마지막 로그인</th></tr>
      {items.map((u) => <tr><td>{u.name}</td><td>{u.email}</td><td>{u.role === "admin" ? "관리자" : "직원"}</td><td>{u.pcs}대</td><td>{fmt(u.last_login_at)}</td></tr>)}
    </table><Pager page={page} pages={pages} base="/admin/users" /></div>
  </AdminLayout>
);

export const Devices = ({ c, items, total, page, pages }: L<Device & { name: string }>) => (
  <AdminLayout c={c}>
    <div class="admin-top"><h1>연결된 PC <Badge>{total}건</Badge></h1></div>
    <div class="panel"><table class="table">
      <tr><th>이름</th><th>PC</th><th>프로그램</th><th>마지막 사용</th><th></th></tr>
      {items.map((d) => <tr><td>{d.name} <span class="small muted">{d.email}</span></td><td>{d.device_name}</td><td>{APP_NAMES[d.app] || d.app} {d.app_version}</td><td>{fmt(d.last_seen_at)}</td>
        <td><form method="post" action={`/admin/devices/${d.id}/revoke`} onsubmit="return confirm('이 PC의 로그인을 해제할까요?')"><Csrf c={c} /><button class="btn btn-sm btn-danger">해제</button></form></td></tr>)}
    </table><Pager page={page} pages={pages} base="/admin/devices" /></div>
  </AdminLayout>
);

export const Products = ({ c, items }: { c: PageCtx; items: Product[] }) => (
  <AdminLayout c={c}>
    <div class="admin-top"><h1>제품 관리</h1></div>
    <p class="muted">버전은 새 설치 파일이 올라오면 자동으로 바뀝니다.</p>
    <div class="panel"><table class="table">
      <tr><th>제품</th><th>버전</th><th>다운로드</th><th>상태</th></tr>
      {items.map((p) => <tr><td>{p.name}</td><td>{p.version}</td><td>{p.downloads}회</td><td>
        <form method="post" action={`/admin/products/${p.id}`} class="inline"><Csrf c={c} />
          <select class="input" name="status" style="width:auto"><option value="released" selected={p.status === "released"}>공개</option><option value="coming" selected={p.status !== "released"}>숨김(준비 중)</option></select>{" "}
          <button class="btn btn-sm btn-dark">저장</button></form></td></tr>)}
    </table></div>
  </AdminLayout>
);
