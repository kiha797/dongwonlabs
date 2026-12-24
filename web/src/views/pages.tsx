// 사용자 사이트 화면
import { displayName } from "../auth";
import { APP_NAMES, fmt, LINKS, type Device, type DeviceCode, type Product, type User } from "../db";
import { Badge, BRAND, Csrf, Layout, type PageCtx } from "./layout";
import { PRODUCT_INFO } from "./product_info";

const ProductIcon = ({ p, size = 64 }: { p: Product; size?: number }) => (
  PRODUCT_INFO[p.slug]
    ? <img class="app-icon" src={`/img/apps/${p.slug}.svg`} alt="" style={`width:${size}px;height:${size}px`} />
    : <div class="p-icon" style={`background:${p.color}22;width:${size}px;height:${size}px`}>
        <img src="/img/mochi.svg" alt="" style={`filter:drop-shadow(0 2px 0 ${p.color})`} />
      </div>
);

export const Home = ({ c, products }: { c: PageCtx; products: Product[] }) => (
  <Layout c={c}>
    <section class="hero">
      <div class="container">
        <div>
          <span class="badge">직원 전용 · Windows · 자동 업데이트</span>
          <h1>일 잘하는 PC 도구,<br /><em>한곳에서 받으세요.</em></h1>
          <p>엑셀 · 한글 · PDF 문서부터 캡처 · 압축 · 원격 관제까지.<br />설치한 뒤 프로그램에서 로그인하면 새 버전이 자동으로 설치됩니다.</p>
          <a class="btn btn-pink btn-lg" href="#products">제품 둘러보기</a>
        </div>
        <div class="app-bento">
          {products.filter((p) => PRODUCT_INFO[p.slug]).slice(0, 6).map((p) => (
            <a class="bento" href={`/products/${p.slug}`} style={`--tint:${p.color}`}>
              <img src={`/img/apps/${p.slug}.svg`} alt="" />
              <b>{p.name}</b><span>{p.tagline}</span>
            </a>
          ))}
        </div>
      </div>
    </section>
    <section class="section" id="products">
      <div class="container">
        <h2>{BRAND.name} 제품</h2>
        <p class="lead">동원 WORKS에 로그인한 직원만 내려받을 수 있습니다.</p>
        <div class="cards">
          {products.map((p) => (
            <div class="card">
              <ProductIcon p={p} />
              <h3>{p.name} {p.status === "coming" ? <Badge kind="gray">출시 예정</Badge> : <Badge kind="mint">{p.slug === "remote" ? "관제자 전용" : `v${p.version}`}</Badge>}</h3>
              <p>{p.tagline}</p>
              {p.status === "released" && LINKS[p.slug] ? (
                <><a class="btn btn-pink btn-sm" href={LINKS[p.slug]} target="_blank" rel="noopener">열기</a>
                  <a class="btn btn-sm btn-ghost" href={`/products/${p.slug}`}>자세히</a></>
              ) : p.status === "released" ? (
                <><a class="btn btn-pink btn-sm" href={`/download/${p.slug}`}>다운로드</a>
                  <a class="btn btn-sm btn-ghost" href={`/products/${p.slug}`}>자세히</a></>
              ) : <a class="btn btn-sm" href={`/products/${p.slug}`}>출시 알림 받기</a>}
            </div>
          ))}
        </div>
      </div>
    </section>
    <section class="section" style="background:var(--cream)">
      <div class="container">
        <h2>모찌캡처, 이런 게 좋아요</h2>
        <p class="lead">작업 표시줄 아이콘을 누르면 바로 캡처돼요.</p>
        <div class="features">
          <div class="feature"><div class="emoji">✂️</div><b>6가지 캡처</b><span>직접지정 · 창 · 단위영역 · 전체 · 스크롤 · 크기지정</span></div>
          <div class="feature"><div class="emoji">📐</div><b>크기지정 기억</b><span>정해 둔 위치와 크기를 다음에도 그대로</span></div>
          <div class="feature"><div class="emoji">🖍️</div><b>바로 편집</b><span>도형 · 화살표 · 펜 · 형광펜 · 모자이크 · 텍스트</span></div>
          <div class="feature"><div class="emoji">📋</div><b>자동 복사</b><span>캡처하면 바로 Ctrl+V. 카톡 · 메일에 붙여 넣기</span></div>
        </div>
      </div>
    </section>
  </Layout>
);

export const ProductPage = ({ c, p }: { c: PageCtx; p: Product }) => {
  const info = PRODUCT_INFO[p.slug];
  const released = p.status === "released";
  return (
    <Layout c={c} title={p.name}>
      <section class="hero product-hero" style="padding:56px 0 48px">
        <div class="container">
          <div>
            <ProductIcon p={p} size={84} />
            {info?.similar && <span class="badge">{info.similar}</span>}
            <h1 style="font-size:44px">{info?.headline || p.name}</h1>
            <p>{info?.intro || p.tagline}</p>
            {released && LINKS[p.slug] ? (
              <><a class="btn btn-pink btn-lg" href={LINKS[p.slug]} target="_blank" rel="noopener">{p.name} 열기</a>
                <p class="small muted" style="margin-top:12px">브라우저에서 바로 열려요 · 지정된 관제자만 들어갈 수 있어요</p></>
            ) : released ? (
              <><a class="btn btn-pink btn-lg" href={`/download/${p.slug}`}>다운로드 (v{p.version})</a>
                <a class="btn btn-lg btn-ghost" href="/guide" style="margin-left:8px">설치 안내</a>
                <p class="small muted" style="margin-top:12px">Windows 10 / 11 · 새 버전은 자동으로 업데이트돼요</p>
                {(p.slug === "hwp" || p.slug === "cell") && <p class="small muted">동원 WORKS 메일 · 대화 · 공지의 첨부파일은 설치하지 않아도 WORKS에서 바로 볼 수 있어요.</p>}</>
            ) : <span class="badge badge-gray" style="font-size:15px;padding:8px 16px">🛠 열심히 만드는 중이에요</span>}
          </div>
          {info?.shots[0] ? (
            <a class="hero-shot" href="#shot-0"><img src={info.shots[0].src} alt={`${p.name} 화면`} loading="eager" /></a>
          ) : <div class="hero-mochi"><img src="/img/mochi.svg" alt="" /></div>}
        </div>
      </section>
      {info && (
        <>
          <section class="section" style="padding-top:56px">
            <div class="container">
              <h2>화면 미리 보기</h2>
              <p class="lead">실제 {p.name} 화면이에요. 누르면 크게 볼 수 있어요.</p>
              <div class="shots">
                {info.shots.map((s, i) => (
                  <figure class="shot">
                    <a href={`#shot-${i}`}><img src={s.src} alt={s.title} loading="lazy" /></a>
                    <figcaption><b>{s.title}</b><span>{s.desc}</span></figcaption>
                  </figure>
                ))}
              </div>
            </div>
          </section>
          {info.shots.map((s, i) => (
            <div class="lightbox" id={`shot-${i}`}>
              <a class="lightbox-bg" href="#close" aria-label="닫기"></a>
              <figure>
                <img src={s.src} alt={s.title} />
                <figcaption><b>{s.title}</b> · {s.desc}</figcaption>
                <div class="lightbox-nav">
                  {i > 0 && <a href={`#shot-${i - 1}`}>‹ 이전</a>}
                  <a href="#close">닫기 ✕</a>
                  {i < info.shots.length - 1 && <a href={`#shot-${i + 1}`}>다음 ›</a>}
                </div>
              </figure>
            </div>
          ))}
          <section class="section" style="background:var(--cream)">
            <div class="container">
              <h2>이런 걸 할 수 있어요</h2>
              <p class="lead">{p.description}</p>
              <div class="features">
                {info.features.map((f) => (
                  <div class="feature" style="background:#fff"><span class="emoji">{f.icon}</span><b>{f.title}</b><span>{f.desc}</span></div>
                ))}
              </div>
            </div>
          </section>
          <section class="section">
            <div class="container">
              <h2>이렇게 써요</h2>
              <p class="lead">처음 쓰는 분도 3단계면 충분해요.</p>
              <div class="steps">
                {info.steps.map((st, i) => (
                  <div class="step"><div class="step-no">{i + 1}</div><b>{st.title}</b><span>{st.desc}</span></div>
                ))}
              </div>
              <div class="formats">
                <b>{LINKS[p.slug] ? "등록할 수 있는 PC" : "지원하는 파일"}</b>
                {info.formats.map((f) => <span class="badge badge-gray">{f}</span>)}
              </div>
            </div>
          </section>
        </>
      )}
    </Layout>
  );
};

const GUIDE: [string, string][] = [
  ["내려받기", "위쪽 [프로그램]에서 쓸 프로그램을 고르고 [다운로드]를 누르세요. 받은 파일은 보통 다운로드 폴더에 있어요."],
  ["설치하기", "받은 파일을 두 번 누르고 [다음]을 따라가세요. Windows 확인 창이 뜨면 이 사이트에서 받은 파일이 맞는지 보고 [추가 정보] → [실행]을 누르세요."],
  ["로그인하기", "프로그램 오른쪽 위 [로그인]을 누르면 브라우저가 열려요. 화면의 코드가 같은지 보고 [연결 승인]을 누르면 끝이에요."],
  ["업데이트", "로그인해 두면 새 버전이 나올 때 자동으로 설치돼요. 저장하지 않은 문서가 있으면 저장할 때까지 기다려요."],
];
export const Guide = ({ c }: { c: PageCtx }) => (
  <Layout c={c} title="설치 안내">
    <section class="section">
      <div class="container">
        <h2>설치 안내</h2>
        <p class="lead">모든 프로그램의 설치 방법이 같아요. Windows 10 · 11에서 쓸 수 있어요.</p>
        <div class="steps steps-4">
          {GUIDE.map(([title, desc], i) => <div class="step"><div class="step-no">{i + 1}</div><b>{title}</b><span>{desc}</span></div>)}
        </div>
        <div class="panel guide-note">
          <p><b>백신이 막을 때</b><br />백신을 끄거나 예외로 등록하지 말고 전산관리자에게 알려 주세요.</p>
          <p><b>PC를 바꿨을 때</b><br />한 계정으로 {c.s.device_limit}대까지 쓸 수 있어요. 쓰지 않는 PC는 <a href="/mypage">내 PC</a>에서 해제하세요.</p>
        </div>
      </div>
    </section>
  </Layout>
);

export const SignedOut = ({ c, msg }: { c: PageCtx; msg?: string }) => (
  <Layout c={c} title="로그인">
    <div class="auth container">
      <img src="/img/mochi.svg" alt="" style="width:110px" />
      <h1>{BRAND.name}</h1>
      <p class="sub">{msg || "로그아웃했습니다. 이 사이트는 동원 WORKS 계정으로 이용합니다."}</p>
      <a class="btn btn-pink btn-block btn-lg" href="/login">동원 WORKS로 로그인</a>
    </div>
  </Layout>
);

export const MyPage = ({ c, user, devices }: { c: PageCtx; user: User; devices: Device[] }) => (
  <Layout c={c} title="마이페이지">
    <div class="page container">
      <h1>{displayName(user)} 님의 PC</h1>
      <p class="muted">동원 WORKS 아이디 {user.email} · 이름과 비밀번호는 동원 WORKS에서 바꿀 수 있습니다.</p>
      <div class="panel">
        <h2>💻 내 PC <Badge>{new Set(devices.map((d) => d.device_id)).size} / {c.s.device_limit}대</Badge></h2>
        <p class="small muted">프로그램에서 로그인한 PC입니다. 로그인해 두면 새 버전이 자동으로 설치됩니다. 쓰지 않는 PC는 해제하세요.</p>
        <table class="table">
          <tr><th>PC 이름</th><th>프로그램</th><th>연결일</th><th>마지막 사용</th><th></th></tr>
          {devices.length ? devices.map((d) => (
            <tr><td><b>{d.device_name}</b></td><td>{APP_NAMES[d.app] || d.app} {d.app_version}</td><td>{fmt(d.created_at, "date")}</td><td>{fmt(d.last_seen_at)}</td>
              <td><form method="post" action={`/mypage/devices/${d.id}/revoke`} onsubmit="return confirm('이 PC의 로그인을 해제할까요?')"><Csrf c={c} /><button class="btn btn-sm btn-danger">해제</button></form></td></tr>
          )) : <tr><td colspan={5} class="empty">아직 연결된 PC가 없습니다. 프로그램에서 [로그인]을 눌러 연결하세요.</td></tr>}
        </table>
      </div>
    </div>
  </Layout>
);

export const DevicePage = ({ c, code, dc, expired }: { c: PageCtx; code: string; dc: DeviceCode | null; expired: boolean }) => (
  <Layout c={c} title="PC 프로그램 연결">
    <div class="device-box container">
      <img src="/img/mochi.svg" alt="" style="width:110px" />
      {dc && dc.status === "pending" && !expired ? (
        <>
          <h1>PC 프로그램과 연결할까요?</h1>
          <p class="muted"><b>{dc.device_name}</b> PC의 <b>{APP_NAMES[dc.app] || dc.app}</b>에서 로그인을 요청했어요.<br />PC 화면에 보이는 코드와 같은지 확인하세요.</p>
          <div class="device-code">{dc.user_code}</div>
          <form method="post" action="/device"><Csrf c={c} /><input type="hidden" name="code" value={dc.user_code} />
            <button class="btn btn-pink btn-lg" name="action" value="approve">연결 승인</button>{" "}
            <button class="btn btn-lg" name="action" value="deny">거절</button>
          </form>
          <p class="small muted" style="margin-top:20px">로그인 계정: {c.me?.email}</p>
        </>
      ) : (
        <>
          <h1>PC 연결 코드 입력</h1>
          <p class="muted">{code ? "코드가 맞지 않거나 시간이 지났어요. " : ""}PC 프로그램 화면에 보이는 8자리 코드를 입력하세요.</p>
          <form method="get" action="/device" class="form" style="max-width:320px;margin:20px auto">
            <input class="input center" name="code" placeholder="ABCD-1234" style="font-size:22px;letter-spacing:3px" required />
            <button class="btn btn-pink btn-block" style="margin-top:10px">확인</button>
          </form>
        </>
      )}
    </div>
  </Layout>
);

export const DeviceDone = ({ c, dc }: { c: PageCtx; dc: DeviceCode }) => (
  <Layout c={c} title="연결 완료">
    <div class="device-box container">
      <img src="/img/mochi.svg" alt="" style="width:120px" />
      <h1>연결 완료! 🎉</h1>
      <p class="muted"><b>{dc.device_name}</b> PC에 로그인되었습니다. 이 창은 닫고 프로그램으로 돌아가세요.</p>
    </div>
  </Layout>
);

export const Policy = ({ c, kind }: { c: PageCtx; kind: "terms" | "privacy" }) => (
  <Layout c={c} title={kind === "terms" ? "이용 안내" : "개인정보 처리 안내"}>
    <div class="page container" style="max-width:820px">
      {kind === "terms" ? (
        <>
          <h1>이용 안내</h1>
          <p>{BRAND.name}은 {c.company} 직원이 업무에 쓰는 PC 프로그램을 내려받는 곳입니다. 동원 WORKS 계정으로만 이용할 수 있습니다.</p>
          <p>내려받은 설치 파일을 회사 밖으로 전달하지 마세요.</p>
          <p>한 계정으로 PC {c.s.device_limit}대까지 프로그램에 로그인할 수 있습니다.</p>
        </>
      ) : (
        <>
          <h1>개인정보 처리 안내</h1>
          <h3>기록하는 항목</h3><p>동원 WORKS 아이디와 이름, 로그인한 PC 이름, 마지막 사용 시각, 다운로드 기록(파일·버전·시각)</p>
          <h3>이용 목적</h3><p>직원 확인, 프로그램 로그인과 업데이트, 설치 파일 배포 관리</p>
          <h3>보관 위치</h3><p>회사 Cloudflare 계정 · 비밀번호는 이 사이트에 저장하지 않습니다.</p>
        </>
      )}
    </div>
  </Layout>
);

export const ErrorPage = ({ c, code, msg }: { c: PageCtx; code: number; msg: string }) => (
  <Layout c={c} title={`오류 ${code}`}>
    <div class="device-box container">
      <img src="/img/mochi.svg" alt="" style="width:120px;transform:rotate(-8deg)" />
      <h1>앗, {code}</h1>
      <p class="muted">{msg}</p>
      <a class="btn btn-pink" href="/">홈으로</a>
    </div>
  </Layout>
);
