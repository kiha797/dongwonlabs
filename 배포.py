# -*- coding: utf-8 -*-
"""동원LABS 홈페이지를 회사 계정(dongwon4)에 배포한다.

사용: python 배포.py                  홈페이지만 배포
      python 배포.py --hwp 1.3.10     모찌Docs 보기 엔진도 그 버전으로 바꿔서 배포 (보관함 R2 에서 받음)
      python 배포.py --dry-run        올리지 않고 점검만
"""
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
NW = HERE.parent / "dw계정이전" / "nw.py"


def nw(*args):
    return subprocess.run([sys.executable, str(NW), *args], cwd=NW.parent).returncode


args = sys.argv[1:]
if "--hwp" in args:
    i = args.index("--hwp")
    ver = args[i + 1]
    del args[i:i + 2]
    if not re.fullmatch(r"\d+\.\d+\.\d+", ver):
        sys.exit("중단: 버전은 1.3.10 처럼 적어 주세요.")
    with tempfile.TemporaryDirectory() as d:
        z = Path(d) / "hwp.zip"
        if nw("r2", "object", "get", f"dongwon-labs/releases/{ver}/MochiHwp_Web.zip", "--file", str(z), "--remote") or not z.exists():
            sys.exit("중단: 모찌Docs 웹 파일을 받지 못했습니다.")
        if subprocess.run(["node", str(HERE / "web" / "scripts" / "fetch-hwp-web.mjs"), str(z)]).returncode:
            sys.exit("중단: 모찌Docs 웹 파일을 풀지 못했습니다.")
# 동원 WORKS 첨부파일 미리보기 화면 두 개를 web/public/viewer 에 만든다 (동원LABS 화면에는 나오지 않는다)
VIEW = HERE / "web" / "public" / "viewer"
# 모찌Docs 보기: 빌드된 편집 엔진 · 글꼴(web/.hwp)에 보기 화면(mochi_hwp/view)을 붙인다
HWP = HERE / "web" / ".hwp"
engine = list((HWP / "assets").glob("rhwp_bg-*.wasm")) if HWP.exists() else []
if len(engine) != 1:
    sys.exit("중단: 모찌Docs 엔진이 없습니다. --hwp 버전 을 붙여 실행해 주세요.")
out = VIEW / "hwp"
(out / "licenses").mkdir(parents=True, exist_ok=True)
for f in (HERE / "mochi_hwp" / "view").iterdir():
    shutil.copy(f, out / f.name)
shutil.copy(HWP / "rhwp.js", out / "rhwp.js")
shutil.copy(engine[0], out / "rhwp_bg.wasm")
shutil.copytree(HWP / "fonts", out / "fonts", dirs_exist_ok=True)
shutil.copytree(HERE / "mochi_hwp" / "licenses", out / "licenses", dirs_exist_ok=True)
# 모찌Docs 웹: 동원 WORKS 메뉴에서 여는 편집 화면. 첫 화면은 로그인 확인 뒤에만 나가도록 page.txt 로 둔다(web/src/routes/site.tsx)
WEB = HERE / "web" / "public" / "hwp"
if WEB.exists():
    shutil.rmtree(WEB)
shutil.copytree(HWP, WEB, ignore=shutil.ignore_patterns("index.html", "samples", "*.d.ts"))
shutil.copy(HWP / "index.html", WEB / "page.txt")
# 모찌셀: 타입 검사 후 새로 만든다 (실패하면 배포하지 않는다)
CELL = HERE / "mochi_cell" / "app"
if not (CELL / "node_modules").exists():
    sys.exit("중단: mochi_cell/app 에서 npm ci 를 먼저 실행해 주세요.")
for tool in (["typescript/bin/tsc", "--noEmit"], ["vite/bin/vite.js", "build", "--outDir", str(VIEW / "cell"), "--emptyOutDir", "--logLevel", "error"]):
    if subprocess.run(["node", str(CELL / "node_modules" / tool[0]), *tool[1:]], cwd=CELL).returncode:
        sys.exit("중단: 모찌셀을 만들지 못했습니다.")
sys.exit(nw("deploy", "--config", str(HERE / "wrangler.toml"), *args))
