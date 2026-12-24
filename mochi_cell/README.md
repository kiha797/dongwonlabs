# 모찌셀 — 엑셀 파일 편집기 (Windows 설치 프로그램)

엑셀이 없는 PC에서 `.xlsx` · `.xlsm` · `.csv` 를 열고 고치고 저장한다. 파일은 서버로 올라가지 않는다.

| 파일 (`app/src`) | 내용 |
|---|---|
| `main.ts` | 화면 시작, 파일 메뉴, 저장, 단축키 |
| `ribbon.ts` | 리본(홈 · 삽입 · 수식 · 데이터 · 보기) |
| `read.ts` · `write.ts` | 엑셀 파일 읽기 · 쓰기. 원본에서 바뀐 부분만 다시 쓰므로 차트 · 그림 · 피벗 · 매크로가 남는다 |
| `rules.ts` | 조건부 서식 · 데이터 유효성 검사 |
| `style.ts` · `refs.ts` · `xml.ts` | 서식 · 주소 · XML |
| `print.ts` · `csv.ts` | 인쇄 · CSV |

- 표 편집 엔진: [Univer](https://github.com/dream-num/univer) 1.7.0 (Apache-2.0). 엑셀 파일 입출력은 직접 만들었다.
- 설치 프로그램: `desk/`(Tauri 창, 파일 열기 · 저장) + `prepare.py` + `installer.iss`. GitHub 에 올리면 자동으로 만들고 실제 창에서 열기 · 저장까지 점검한다. `try/이름` 브랜치에 올리면 만들어 보기만 한다.
- 화면만 띄워 보기: `cd app && npm ci && npm run dev`
- 보기 전용(`?view=1`): 동원 WORKS 첨부파일 미리보기에서 쓴다. `배포.py` 가 `web/public/viewer/cell` 로 빌드한다. 시험 `web/test/viewer.mjs`
- 시험: `test/make.py` → `test/round.ts`(왕복), `test/ui*.mjs`(화면), `test/prod.mjs`(배포본)
- 아직 안 되는 것: 차트 · 그림 · 피벗 보기와 만들기, 매크로 실행, `.xls`(옛 형식), 암호 걸린 파일
