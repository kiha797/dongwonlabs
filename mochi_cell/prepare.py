"""모찌셀 데스크톱 앱 소스 모으기.  사용법: python mochi_cell/prepare.py <버전>  (GitHub 빌드가 실행)"""
import os
import shutil
import sys

root = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(root)
sys.path.insert(0, os.path.join(REPO, "artcraft_kit"))
from apply import KIT, mozzi_core, read, write  # noqa: E402


def main(version):
    """모찌셀: 데스크톱 앱(Tauri) 소스를 build/desk 에 모은다. 로그인 · 업데이트 코드는 모찌Docs와 같다"""
    from PIL import Image
    app = {"name": "모찌셀", "app_id": "MochiCell", "slug": "cell"}
    hwp = os.path.join(REPO, "mochi_hwp", "desk")
    desk = os.path.join(root, "build", "desk")
    shutil.copytree(os.path.join(root, "desk"), desk, ignore=shutil.ignore_patterns("target", "gen"), dirs_exist_ok=True)
    shutil.copy(os.path.join(hwp, "overlay.js"), os.path.join(desk, "overlay.js"))
    write(os.path.join(desk, "src", "mozzi.rs"), mozzi_core(app, version) + read(os.path.join(hwp, "mozzi_api.rs")))
    conf = read(os.path.join(desk, "tauri.conf.json"))
    write(os.path.join(desk, "tauri.conf.json"), conf.replace('"version": "1.0.0"', f'"version": "{version}"'))
    big = Image.open(os.path.join(KIT, "icons", "cell-1024.png")).convert("RGBA")
    os.makedirs(os.path.join(desk, "icons"), exist_ok=True)
    big.resize((512, 512), Image.LANCZOS).save(os.path.join(desk, "icons", "icon.png"))
    big.save(os.path.join(desk, "icons", "icon.ico"), sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])


if __name__ == "__main__":
    main(sys.argv[1])
