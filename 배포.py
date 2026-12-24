# -*- coding: utf-8 -*-
"""동원LABS 홈페이지를 회사 계정(dongwon4)에 배포한다.

사용: python 배포.py                  홈페이지만 배포
      python 배포.py --hwp 1.3.10     모찌한글 웹도 그 버전으로 바꿔서 배포 (보관함 R2 에서 받음)
      python 배포.py --dry-run        올리지 않고 점검만
"""
import re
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
            sys.exit("중단: 모찌한글 웹 파일을 받지 못했습니다.")
        if subprocess.run(["node", str(HERE / "web" / "scripts" / "fetch-hwp-web.mjs"), str(z)]).returncode:
            sys.exit("중단: 모찌한글 웹 파일을 풀지 못했습니다.")
if not (HERE / "web" / "public" / "hwp" / "index.html").exists():
    sys.exit("중단: 모찌한글 웹이 없습니다. --hwp 버전 을 붙여 실행해 주세요.")
sys.exit(nw("deploy", "--config", str(HERE / "wrangler.toml"), *args))
