# -*- coding: utf-8 -*-
"""모찌메모 · 모찌슬라이드 웹 화면을 가져와 회사용으로 바꾼다.

사용: python web/scripts/import_web_tools.py <모찌랩 소스의 web/public 폴더>

- 화면은 모두 브라우저 안에서만 돈다(메모 · 발표 자료를 서버로 보내지 않는다).
- index.html 은 public 에 두지 않고 src/web_tools.json 에 넣는다 → 동원 WORKS 로그인을 확인한 뒤에만 내보낸다(routes/site.tsx).
- 한 PC 를 여럿이 쓸 때 섞이지 않게, 저장 자리 이름에 로그인한 직원 번호(data-u)를 붙인다.
"""
import json
import re
import shutil
import sys
from pathlib import Path

SRC = Path(sys.argv[1])
WEB = Path(__file__).resolve().parent.parent
PUB = WEB / "public"
U = "document.documentElement.dataset.u"
# 파일: [(찾을 글, 바꿀 글, 개수)] — 개수가 다르면 원본이 바뀐 것이므로 멈춘다
EDITS = {
    "memo/store.js": [
        ('indexedDB.open("mozzi-memo", 1)', f'indexedDB.open("mozzi-memo-" + {U}, 1)', 1),
        ('new BroadcastChannel("mozzi-memo")', f'new BroadcastChannel("mozzi-memo-" + {U})', 1),
    ],
    "memo/memo.js": [
        ('p.document.title = "MozziMemo"', 'p.document.title = "모찌메모"', 1),
        ('new Notification("MozziMemo 알림"', 'new Notification("모찌메모 알림"', 1),
        ("`MozziMemo_${stamp()}.mozzimemo`", "`모찌메모_${stamp()}.mozzimemo`", 1),
        ('"MozziMemo 백업 파일이 아니에요."', '"모찌메모 백업 파일이 아니에요."', 1),
    ],
    "app/js/office.js": [('indexedDB.open("mozzi-office", 1)', f'indexedDB.open("mozzi-office-" + {U}, 1)', 1)],
    "slide/comments.js": [('"mz_slide_me"', f'"mz_slide_me_" + {U}', 2)],
    "slide/present.js": [("발표자 보기 — MozziSlide", "발표자 보기 — 모찌슬라이드", 1)],
    "slide/status.js": [('"MozziSlide"', '"모찌슬라이드"', 1)],
    "slide/pptx-out.js": [
        ('th.name || "MozziSlide"', 'th.name || "모찌슬라이드"', 1),
        ("<Application>MozziSlide</Application>", "<Application>모찌슬라이드</Application>", 1),
    ],
    "slide/dialogs.js": [("워드아트", "글자 꾸미기", None)],
    "slide/tabs.js": [("워드아트", "글자 꾸미기", None)],
    "app/js/fonts.js": [("MozziDocs", "모찌Docs", None)],
}
FILES = [*sorted(p for d in ("memo", "slide") for p in (SRC / d).iterdir() if p.suffix in (".js", ".css")),
         *(SRC / "app" / n for n in ("app.css", "office.css", "js/office.js", "js/ui.js", "js/pkg.js", "js/fonts.js", "js/font-names.js")),
         *(SRC / "img" / "apps" / n for n in ("memo.svg", "slide.svg"))]


def edit(rel, s):
    for old, new, n in EDITS.pop(rel, []):
        have = s.count(old)
        if not have or (n and have != n):
            sys.exit(f"중단: {rel} 에서 바꿀 곳이 {have}곳입니다(예상 {n or '1곳 이상'}): {old}")
        s = s.replace(old, new)
    return s


for d in ("memo", "slide", "app"):
    if (PUB / d).exists():
        shutil.rmtree(PUB / d)
for f in FILES:
    rel = f.relative_to(SRC).as_posix()
    out = PUB / rel
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(edit(rel, f.read_text(encoding="utf-8")), encoding="utf-8", newline="\n")
if EDITS:
    sys.exit("중단: 없는 파일 " + ", ".join(EDITS))
(PUB / "app" / "icons").mkdir()
shutil.copy(SRC / "app" / "icons" / "memo-96.png", PUB / "app" / "icons")   # 메모 알림 그림
pages = {}
for slug, title in (("memo", "모찌메모"), ("slide", "모찌슬라이드")):
    s = (SRC / slug / "index.html").read_text(encoding="utf-8")
    s = re.sub(r"<title>.*?</title>", f"<title>{title}</title>", s, count=1)
    pages[slug] = re.sub(r'((?:href|src)=")(?![/h])', rf"\1/{slug}/", s)
(WEB / "src" / "web_tools.json").write_text(json.dumps(pages, ensure_ascii=False, indent=1), encoding="utf-8", newline="\n")
# 불러 쓰는 부품이 빠지면 저장·열기가 멈추므로 여기서 확인한다
lost = sorted({m for d in ("memo", "slide", "app") for p in (PUB / d).rglob("*.js") for m in re.findall(r"""(?:from|import)\s*\(?\s*["']([./][^"'\n]+)["']""", p.read_text(encoding="utf-8")) if not (PUB / m[1:] if m[0] == "/" else p.parent / m).exists()})
if lost:
    sys.exit("중단: 빠진 부품 " + ", ".join(lost))
left = [f"{p.relative_to(PUB)}: {m}" for d in ("memo", "slide", "app") for p in (PUB / d).rglob("*.[jc]s*") for m in re.findall(r"labelpos|mozzilab\.|파워포인트|엑셀|워드아트", p.read_text(encoding="utf-8"))]
print(f"파일 {len(FILES)}개, 화면 2개를 가져왔습니다. 확인할 글: {left or '없음'}")
