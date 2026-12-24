# 모찌셀 — 엑셀 파일 편집기 (웹)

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
- 만들기: `cd app && npm ci && npm run dev` / 배포는 맨 위 `배포.py` 가 `web/public/cell` 로 빌드해서 함께 올린다.
- 시험: `test/make.py` → `test/round.ts`(왕복), `test/ui*.mjs`(화면), `test/prod.mjs`(배포본)
- 아직 안 되는 것: 차트 · 그림 · 피벗 보기와 만들기, 매크로 실행, `.xls`(옛 형식), 암호 걸린 파일
