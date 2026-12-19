"""가상 위치 계산. 도보 시간은 직선거리 기준의 대략값이다 (실제 길 찾기 아님)."""
import math
import random

WALK_M_PER_MIN = 70  # 도보 속도 약 4.2km/h
# 지역별 가상 위치 범위 (신제주). 4번 탭 신규 입점 업체 위치를 정할 때 쓴다.
AREA_BOUNDS = {
    "연동": ((33.4835, 33.4915), (126.4870, 126.4990)),
    "노형동": ((33.4805, 33.4890), (126.4720, 126.4850)),
    "신제주": ((33.4850, 33.4900), (126.4850, 126.4920)),
}
DEFAULT_AREA = "신제주"


def distance_m(lat1: float, lng1: float, lat2: float, lng2: float) -> int:
    r = 6371000
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(2 * r * math.asin(math.sqrt(a)))


def walk_min(meters: int) -> int:
    return max(1, math.ceil(meters / WALK_M_PER_MIN))


def area_point(area: str, seed: str) -> tuple[float, float]:
    """지역 안의 가상 위치 하나 (같은 seed 면 같은 점)."""
    (la1, la2), (lo1, lo2) = AREA_BOUNDS.get(area, AREA_BOUNDS[DEFAULT_AREA])
    r = random.Random(seed)
    return round(r.uniform(la1, la2), 5), round(r.uniform(lo1, lo2), 5)
