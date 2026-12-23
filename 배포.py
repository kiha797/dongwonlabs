# -*- coding: utf-8 -*-
"""모찌LAB(동원 복사본) 홈페이지를 회사 계정(dongwon4)에 배포한다.

사용: python 배포.py          (실제 배포)
      python 배포.py --dry-run (올리지 않고 점검만)
"""
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
NW = HERE.parent / "dw계정이전" / "nw.py"

print("1) 모찌한글 웹 버전 받는 중...")
if subprocess.run(["node", str(HERE / "web" / "scripts" / "fetch-hwp-web.mjs")]).returncode:
    sys.exit("중단: 모찌한글 웹 버전을 받지 못했습니다.")
print("2) 회사 계정에 배포 중...")
sys.exit(subprocess.run([sys.executable, str(NW), "deploy", "--config", str(HERE / "wrangler.toml"), *sys.argv[1:]],
                        cwd=NW.parent).returncode)
