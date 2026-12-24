<p align="center">
  <img src="web/public/img/mochi.svg" width="140" alt="모찌">
</p>

<h1 align="center">🍡 모찌랩 (MozziLab)</h1>
<p align="center"><b>말랑말랑, 누구나 쉬운 PC 도구</b><br>
<a href="https://labs.ipharmkorea.com">labs.ipharmkorea.com</a></p>

---

## 제품

| 제품 | 설명 | 상태 |
|---|---|---|
| **모찌캡처** | 직접지정 · 창 · 단위영역 · 전체화면 · 스크롤 · 크기지정 캡처, 도형·펜·모자이크 편집 | ✅ v1.0.0 |
| **모찌PDF** | 합치기 · 나누기 · 페이지 편집 · 이미지↔PDF · 용량 줄이기 · 암호 | ✅ v1.0.0 |
| **모찌압축** | ZIP · 7Z 압축/풀기, TAR 풀기, 암호, 한글 이름 복구, 오른쪽 클릭 메뉴 | ✅ v1.0.0 |
| **모찌한글** | 한컴오피스 없이 HWP · HWPX 열기 · 편집 · 저장, 표 · 수식 · 그림, PDF 저장 | 🆕 v1.3.0 |
| **모찌리모트** | 여러 PC 화면을 관제창에서 보고 조작 (지정된 관제자 전용, 별도 사이트로 연결) | 🔗 연결 |
| **모찌셀** | 엑셀 없이 .xlsx 열기 · 편집 · 저장 (웹, `/cell/`) | 🧪 게시 전 |

직원 전용이며 광고와 구독이 없습니다.

## 다운로드
https://labs.ipharmkorea.com 에서 동원 WORKS 로그인 후 받습니다. (Windows 10 / 11)

## 폴더 구성
| 폴더 | 내용 |
|---|---|
| [`web/`](web) | 웹사이트 — Cloudflare Workers + D1 (로그인 연결·관리자·PC 프로그램용 API) |
| [`mochi_capture/`](mochi_capture) | 모찌캡처 PC 프로그램 (Python · PySide6) |
| [`mochi_pdf/`](mochi_pdf) | 모찌PDF PC 프로그램 |
| [`mochi_zip/`](mochi_zip) | 모찌압축 PC 프로그램 |
| [`artcraft_kit/`](artcraft_kit) | 모찌한글 빌드 도구 (Rust 동원LABS 연동 포함) |
| [`shared/`](shared) | 모든 프로그램이 함께 쓰는 코드 (로그인 · 광고 · 디자인 · 창 틀) |

자세한 설치·배포 방법은 **[README_먼저읽어주세요.md](README_먼저읽어주세요.md)** 를 보세요.

## 보안 안내
결제 키·관리자 비밀번호 등 비밀 값은 이 저장소에 넣지 않고 **Cloudflare 대시보드의 Secret** 에만 저장합니다.
`web/.dev.vars.example` 의 비밀번호는 내 PC 테스트 전용 예시입니다.

