"""스크롤 캡처의 계산 부분(numpy 만 사용): 두 화면이 몇 픽셀 움직였는지 찾고, 어디를 잘라 붙일지 정한다."""
import numpy as np

BINS = 160          # 가로를 이만큼으로 줄여서 비교 (속도)
ROW_OK = 6.0        # 이 밝기 차이 안이면 같은 줄로 본다
MIN_RATIO = 0.6     # 겹치는 줄 중 이 비율 이상이 맞아야 인정 (움직이는 광고 · 떠 있는 버튼 허용)
MIN_ROWS = 6        # 글자 · 그림이 있는 줄이 최소 이만큼은 맞아야 인정


def _shrink(gray):
    """가로 방향으로 묶어 평균을 낸다. (높이 x 최대 BINS)"""
    w = gray.shape[1]
    n = min(BINS, w)
    edges = np.linspace(0, w, n + 1).astype(np.int64)
    total = np.add.reduceat(gray.astype(np.float32), edges[:-1], axis=1)
    return total / np.diff(edges).astype(np.float32)


def _leading(flags):
    """앞에서부터 True 가 이어지는 개수"""
    stop = np.flatnonzero(~flags)
    return len(flags) if stop.size == 0 else int(stop[0])


def find_shift(prev, cur, expected=None):
    """prev 화면 내용이 cur 화면에서 몇 픽셀 위로 올라갔는지 계산한다.
    결과: (이동량, 위쪽 고정 높이, 아래쪽 고정 높이)
    이동량 0 = 움직이지 않음, -1 = 판단 불가"""
    if prev.shape != cur.shape:
        return -1, 0, 0
    h, w = prev.shape
    if h < 40 or w < 10:
        return -1, 0, 0
    if np.abs(prev - cur).mean() < 0.3:
        return 0, 0, 0
    P, C = _shrink(prev), _shrink(cur)
    diff = np.abs(P - C)
    changed = diff > 3
    if changed.mean() < 0.005:                    # 깜박이는 커서 정도의 변화
        return 0, 0, 0

    # 왼쪽 메뉴처럼 움직이지 않는 세로 영역은 비교에서 뺀다
    moving = changed.mean(axis=0) > 0.03
    if moving.sum() < 4:
        moving = changed.any(axis=0)
    P, C, diff = P[:, moving], C[:, moving], diff[:, moving]

    # 위 · 아래에 붙어 있는 고정 영역(제목줄, 상단 메뉴, 하단 배너)
    same = (diff.mean(axis=1) < 1.0) & (diff.max(axis=1) < 8)
    limit = int(h * 0.4)
    top = min(_leading(same), limit)
    foot = min(_leading(same[::-1]), limit)
    bot = h - foot
    span = bot - top
    if span < 40:
        return -1, top, foot

    # 빈 줄은 어디에나 맞으므로 판단에서 뺀다. 한쪽에만 내용이 있는 줄(아직 안 뜬 화면)은 '틀림'으로 센다
    tex_p, tex_c = P.std(axis=1) > 4, C.std(axis=1) > 4
    min_overlap = max(24, span // 10)
    found = []                                    # (일치 비율, 오차, 이동량)
    for d in range(1, span - min_overlap + 1):
        tex = tex_p[top + d:bot] | tex_c[top:bot - d]
        count = int(tex.sum())
        if count < MIN_ROWS:
            continue
        err = np.abs(P[top + d:bot][tex] - C[top:bot - d][tex]).mean(axis=1)
        good = err < ROW_OK
        n_good = int(good.sum())
        if n_good < MIN_ROWS or n_good < count * MIN_RATIO:
            continue
        # 오차는 맞지 않는 줄도 포함해서(상한을 두고) 계산: 비슷한 표 줄에 속지 않게
        found.append((n_good / count, float(np.minimum(err, ROW_OK * 3).mean()), d))
    if not found:
        return -1, top, foot
    best_ratio = max(f[0] for f in found)
    near = [f for f in found if f[0] >= best_ratio - 0.05]
    best_err = min(f[1] for f in near)
    ties = [f[2] for f in near if f[1] <= best_err + 0.25]
    if expected:
        return min(ties, key=lambda d: abs(d - expected)), top, foot
    return min(ties), top, foot


class Stitcher:
    """화면 조각을 차례로 이어 붙인다. crop(frame, y0, y1) 은 frame 의 y0~y1 줄을 잘라 주는 함수."""

    def __init__(self, first, height, crop):
        self.crop = crop
        self.h = height
        self.prev = first
        self.end = height                          # 지금까지 붙인 맨 아래가 prev 의 몇 번째 줄인지
        self.parts = [[crop(first, 0, height), height]]   # [조각, 그중 사용할 높이]

    @property
    def total_h(self):
        return sum(used for _, used in self.parts)

    def _trim(self, rows):
        while rows > 0 and self.parts:
            cut = min(rows, self.parts[-1][1])
            self.parts[-1][1] -= cut
            rows -= cut
            if self.parts[-1][1] == 0:
                self.parts.pop()

    def _append(self, frame, y0, y1):
        if y1 > y0:
            self.parts.append([self.crop(frame, y0, y1), y1 - y0])

    def add(self, frame, off, top, foot):
        bot = self.h - foot
        # 새 화면의 맨 아래는 떠 있는 버튼이 있을 수 있어 조금 남겨 두고 붙인다
        margin = max(0, min(int(self.h * 0.15), (bot - top - off) // 2))
        stop = bot - margin
        need = min(top + off, self.h)
        if self.end < need:                        # 빈틈이 생기지 않게 이전 화면에서 먼저 채운다
            self._append(self.prev, self.end, need)
            self.end = need
        seam = min(self.end, stop)
        self._trim(self.end - seam)
        self._append(frame, seam - off, stop)
        self.prev = frame
        self.end = stop

    def finish(self):
        """마지막 화면의 남은 아랫부분(고정 배너 포함)을 붙이고 (조각, 높이) 목록을 돌려준다."""
        self._append(self.prev, self.end, self.h)
        self.end = self.h
        return self.parts
