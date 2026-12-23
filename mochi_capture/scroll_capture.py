"""스크롤 캡처: 선택한 영역을 자동으로 아래로 스크롤하면서 여러 장 찍고, 겹치는 부분을 찾아 한 장으로 이어 붙인다."""
import numpy as np
from PySide6.QtCore import QObject, QRect, Qt, QTimer, Signal
from PySide6.QtGui import QImage, QPainter
from PySide6.QtWidgets import QLabel

import capture
import winapi
from scroll_match import Stitcher, find_shift
from ui import px

MAX_STEPS = 300
MAX_HEIGHT = 30000
STILL_LIMIT = 3          # 이만큼 연속으로 안 움직이면 맨 아래로 본다
STILL_WAIT = 500         # 늦게 뜨는 내용을 기다리는 추가 시간(ms)
SETTLE_WAIT = 90         # 화면이 멈췄는지 다시 확인하는 간격(ms)
SETTLE_TRIES = 8
NOTCH = 120              # 마우스 휠 한 칸


def to_gray(img):
    g = img.convertToFormat(QImage.Format_Grayscale8)
    h, w, bpl = g.height(), g.width(), g.bytesPerLine()
    arr = np.frombuffer(g.constBits(), dtype=np.uint8, count=bpl * h).reshape(h, bpl)
    return arr[:, :w].astype(np.int16)


class ScrollCapture(QObject):
    finished = Signal(QImage)

    def __init__(self, rect, delay_ms=450):
        super().__init__()
        self.rect = rect
        self.delay = int(delay_ms)
        self.stitch = None
        self.prev = None
        self.steps = 0
        self.still = 0
        self.fails = 0
        self.wheel = NOTCH          # 한 번에 굴리는 양 (첫 번째는 한 칸만)
        self.expected = None        # 직전 이동량(픽셀)
        self.tip = QLabel("  스크롤 캡처 중…  ESC 키를 누르면 중지합니다  ")
        self.tip.setWindowFlags(Qt.FramelessWindowHint | Qt.WindowStaysOnTopHint | Qt.Tool)
        self.tip.setAttribute(Qt.WA_ShowWithoutActivating)
        self.tip.setAttribute(Qt.WA_TransparentForMouseEvents)
        self.tip.setStyleSheet("background:#4f5bff; color:white; padding:8px; font-size:10.5pt;")
        self.tip.adjustSize()
        self._place_tip()

    def _place_tip(self):
        sr = capture.screen_rect_containing(self.rect.center())
        size = self.tip.sizeHint()
        cands = [QRect(self.rect.left(), self.rect.top() - size.height() - px(6), size.width(), size.height()),
                 QRect(self.rect.left(), self.rect.bottom() + px(6), size.width(), size.height()),
                 QRect(sr.left() + px(10), sr.top() + px(10), size.width(), size.height()),
                 QRect(sr.right() - size.width() - px(10), sr.bottom() - size.height() - px(60),
                       size.width(), size.height())]
        self.tip_overlaps = True
        for c in cands:
            if sr.contains(c) and not c.intersects(self.rect):
                self.tip.setGeometry(c)
                self.tip_overlaps = False
                return
        self.tip.setGeometry(cands[2])

    def start(self):
        self.tip.show()
        QTimer.singleShot(200, self._settle)

    def _grab(self):
        if self.tip_overlaps:
            self.tip.hide()
        img = capture.grab_rect(self.rect)
        if self.tip_overlaps:
            self.tip.show()
        return img

    def _settle(self, last=None, tries=0):
        """부드러운 스크롤 · 불러오는 중인 화면이 멈출 때까지 기다렸다가 비교한다."""
        if winapi.key_down(winapi.VK_ESCAPE):
            self._finish()
            return
        img = self._grab()
        if img.isNull():
            self._finish()
            return
        cur = to_gray(img)
        stable = last is not None and last.shape == cur.shape and np.abs(last - cur).mean() < 0.5
        if stable or tries >= SETTLE_TRIES:
            self._step(img, cur)
        else:
            QTimer.singleShot(SETTLE_WAIT, lambda: self._settle(cur, tries + 1))

    def _scroll(self, amount, wait):
        """amount 만큼 휠을 굴리고(음수 = 아래로) wait ms 뒤에 다음 화면을 찍는다."""
        c = self.rect.center()
        winapi.scroll_at(c.x(), c.y(), amount / NOTCH)
        QTimer.singleShot(wait, self._settle)

    def _step(self, img, cur):
        self.steps += 1
        if self.stitch is None:
            self.stitch = Stitcher(img, img.height(), lambda f, y0, y1: f.copy(0, y0, f.width(), y1 - y0))
            self.prev = cur
            self._scroll(-self.wheel, self.delay)
            return

        cols = max(1, cur.shape[1] - px(20))          # 오른쪽 스크롤바는 비교에서 제외
        off, top, foot = find_shift(self.prev[:, :cols], cur[:, :cols], self.expected)

        if off == -1:                                 # 바로 끝내지 않고 다시 시도
            self.fails += 1
            if self.fails == 1:                       # 1) 조금 더 기다렸다가 다시 찍기
                QTimer.singleShot(self.delay + STILL_WAIT, self._settle)
            elif self.fails <= 3:                     # 2) 되돌아가서 더 조금만 내리기
                back = self.wheel
                self.wheel = max(NOTCH // 2, self.wheel // 2)
                self.expected = None
                c = self.rect.center()
                winapi.scroll_at(c.x(), c.y(), back / NOTCH)
                QTimer.singleShot(self.delay, lambda: self._scroll(-self.wheel, self.delay))
            else:
                self._finish()
            return

        self.fails = 0
        wait = self.delay
        if off == 0:
            self.still += 1
            self.wheel = max(self.wheel, NOTCH)
            wait += STILL_WAIT
        else:
            self.still = 0
            self.stitch.add(img, off, top, foot)
            self.prev = cur
            self.expected = off
            # 다음에는 화면의 약 40% 가 넘어가도록 휠 양을 맞춘다 (겹치는 부분 확보)
            target = (cur.shape[0] - top - foot) * 0.4
            notches = int(target / (off * NOTCH / self.wheel))
            self.wheel = min(3, notches) * NOTCH if notches >= 1 else min(self.wheel, NOTCH)

        if self.still >= STILL_LIMIT or self.steps >= MAX_STEPS or self.stitch.total_h >= MAX_HEIGHT:
            self._finish()
            return
        self._scroll(-self.wheel, wait)

    def _finish(self):
        self.tip.close()
        if self.stitch is None:
            self.finished.emit(QImage())
            return
        parts = self.stitch.finish()
        w = parts[0][0].width()
        out = QImage(w, self.stitch.total_h, QImage.Format_RGB32)
        out.fill(Qt.white)
        p = QPainter(out)
        y = 0
        for part, used in parts:
            p.drawImage(0, y, part, 0, 0, w, used)
            y += used
        p.end()
        self.finished.emit(out)
