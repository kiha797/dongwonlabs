"""이번 배포에서 만들 프로그램을 고른다: 마지막 배포(v 번호표) 이후에 바뀐 것만.
빌드 설정(release.yml)의 '버전 정하기' 단계에서 실행한다. 직접 실행(Run workflow)하거나 판단이 안 되면 전부 만든다."""
import json
import os
import subprocess

PY = {
    "capture": {"dir": "mochi_capture", "exe": "MochiCapture", "name": "모찌캡처", "extra": ""},
    "pdf": {"dir": "mochi_pdf", "exe": "MochiPDF", "name": "모찌PDF",
            "extra": "--collect-all pypdfium2 --collect-all pypdfium2_raw"},
    "zip": {"dir": "mochi_zip", "exe": "MochiZip", "name": "모찌압축", "extra": "--collect-submodules py7zr"},
}
CRAFT = {
    "photo": {"app": "photo", "dir": "mochi_photo", "exe": "MochiPhoto", "name": "모찌포토", "pkg": "photocraft"},
    "vector": {"app": "vector", "dir": "mochi_vector", "exe": "MochiVector", "name": "모찌벡터", "pkg": "vectorcraft"},
}
ALL = set(PY) | set(CRAFT) | {"hwp"}


def pick(files):
    """바뀐 파일 목록 -> 새로 만들 프로그램"""
    apps = set()
    for f in files:
        top = f.split("/")[0]
        if f == "shared/installer_update.iss":      # 모든 설치파일이 함께 쓰는 파일
            apps |= ALL
        elif top == "shared":                       # 파이썬 프로그램 공통 코드
            apps |= set(PY)
        elif top == "artcraft_kit":
            apps |= set(CRAFT) | {"hwp"}
        elif top.startswith("mochi_") and top[6:] in ALL:
            apps.add(top[6:])
    return apps


def changed_files():
    repo, sha = os.environ["GITHUB_REPOSITORY"], os.environ["GITHUB_SHA"]

    def gh(*args):
        return subprocess.run(["gh", "api", *args], check=True, capture_output=True, text=True).stdout

    tags = gh(f"repos/{repo}/git/matching-refs/tags/v", "--paginate", "--jq", ".[].ref").split()
    last = max((t.rsplit("/", 1)[1] for t in tags), key=lambda t: [int(x) for x in t[1:].split(".")])
    files = gh(f"repos/{repo}/compare/{last}...{sha}", "--jq", ".files[].filename").split()
    if len(files) >= 300:                           # GitHub 가 목록을 다 주지 않는 경우
        raise RuntimeError("바뀐 파일이 너무 많음")
    return files


def main():
    if os.environ.get("GITHUB_EVENT_NAME") != "push" or os.environ.get("GITHUB_REF_TYPE") == "tag":
        apps = ALL
    else:
        try:
            apps = pick(changed_files())
        except Exception as e:
            print("바뀐 프로그램을 알 수 없어 전부 만듭니다:", e)
            apps = ALL
    out = {
        "py": json.dumps([v for k, v in PY.items() if k in apps], ensure_ascii=False),
        "craft": json.dumps([v for k, v in CRAFT.items() if k in apps], ensure_ascii=False),
        "hwp": "true" if "hwp" in apps else "false",
        "any": "true" if apps else "false",
        "files": json.dumps([v["exe"] + "_Setup.exe" for k, v in {**PY, **CRAFT}.items() if k in apps]
                            + (["MochiHwp_Setup.exe", "MochiHwp_Web.zip"] if "hwp" in apps else [])),
    }
    print("만들 프로그램:", ", ".join(sorted(apps)) or "없음")
    with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as f:
        for k, v in out.items():
            f.write(f"{k}={v}\n")


if __name__ == "__main__":
    main()
