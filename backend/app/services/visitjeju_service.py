"""비짓제주(VISIT JEJU) 실제 장소 데이터 (database/visitjeju/visitjeju.json).

- 파일은 backend/scripts/fetch_visitjeju.py 로 만든다. 파일이 없으면 기능이 조용히 꺼진다(available=False).
- 서버를 켠 채로 파일을 다시 받아도, 파일 수정 시각이 바뀌면 다음 요청에서 새로 읽는다.
- 우리 입점 업체(가상)와 섞지 않는다. 가격·예약이 없으므로 패키지에 넣지 않고 "함께 들를 곳"으로만 보여 준다.
- 캐릭터 연결은 키워드 규칙이다(제목·태그·소개). 진단이나 효능을 뜻하지 않는다.
"""
from __future__ import annotations

import json
import re
import threading

from app.common.geo import distance_m, walk_min
from app.core.database import DATABASE_DIR, SEED_DIR

DATA_FILE = DATABASE_DIR / "visitjeju" / "visitjeju.json"
COURSE_FILE = SEED_DIR / "nature_courses.json"  # 2번 탭 무료 자연 코스 (걷는 곳은 직접 고르고, 들를 곳은 자동)
COURSE_STOP_CATS = ("c4", "c2")  # 자연 코스 끝에 들를 곳: 음식점·쇼핑
COURSE_STOP_RADII = (3000, 6000)  # 마지막 걷는 곳에서 이 거리(m) 안에서 찾고, 모자라면 넓힌다
# 코스 권역: 첫 걷는 곳의 비짓제주 지역 이름으로 (제주시 / 동쪽 / 서쪽 / 남쪽)
REGION_ZONE = {
    "제주시내": "city", "济州市": "city", "Jeju-si": "city",
    "조천": "east", "구좌": "east", "성산": "east", "우도": "east", "표선": "east",
    "朝天": "east", "Jocheon": "east", "Seongsan": "east", "表善": "east", "Pyoseon": "east",
    "애월": "west", "한림": "west", "한경": "west", "안덕": "west", "대정": "west",
    "涯月": "west", "翰林": "west", "安德": "west", "Andeok": "west", "大静": "west", "Daejong": "west",
    "서귀포시내": "south", "중문": "south", "남원": "south",
    "西归浦市": "south", "中文": "south", "Jungmun": "south", "Namwon": "south",
}
LANG_KEY = {"ko": "ko", "zh-CN": "zh", "en": "en"}  # 받기 스크립트의 언어 키 → 화면 데이터 키({ko, zh, en})
CENTER = (33.4875, 126.4880)  # 신제주(연동·노형동). 우리 가상 업체가 모인 곳
RADIUS_KM = 5  # 자유시간 명소: 신제주에서 이 거리(직선) 안의 장소만 추천
# 비짓제주 좌표가 틀린 곳 거르기 (거리 추천이 틀리지 않게)
# ① 서로 다른 주소 3곳 이상이 똑같은 좌표 → 마을·시내 중심점으로 대충 찍힌 좌표 (예: 교래리 31곳, 제주시 중심 12곳)
# ② 신제주에서 CITY_KM 안(제주시 동 지역)인데 주소가 읍·면·서귀포시 → 좌표가 엉뚱한 곳에 찍힘 (예: 송당리 돛오름)
CITY_KM = 6
RURAL_ADDR = re.compile(r"(읍|면)\s|서귀포시")

# 업체 근처 함께 가기: 관광지·음식점·쇼핑만 (숙박·기간 한정 행사·테마 글은 뺀다)
NEARBY_CATEGORIES = ("c1", "c4", "c2")

# "함께 들를 곳"에서 뺄 곳: 실제 병원·의원(의료관광으로 올라온 곳), 운송·차량, 반려동물 미용 등 관광객이 들를 곳이 아닌 곳
EXCLUDE_WORDS = ["의료관광", "병원", "의원", "성형", "치과", "한의원", "클리닉", "약국", "피부과",
                 "자동차운송", "운송", "렌터카", "렌트카", "애견미용", "애견유치원", "반려견카페", "애견호텔", "동물병원", "헬스장"]
# 캐릭터 명소에서만 뺄 곳: 자유시간에 잠깐 들르기에는 맞지 않는 곳
CHAR_SKIP_WORDS = ["야영장", "캠핑장", "휴게소"]
# 자연 코스 끝에 들를 곳에서만 뺄 곳: 걷고 나서 들를 만한 식당·가게가 아닌 곳
STOP_SKIP_WORDS = ["낚시", "농업회사법인", "주식회사", "법인", "하나로마트", "마트", "편의점", "주유소"]

# 캐릭터별 자유시간 명소: 어떤 분류에서 고르고, 어떤 낱말이 나오면 맞는다고 볼지 (제목·태그 2점, 소개 1점)
# 낱말은 다른 말에 섞여 잘못 걸리지 않게 고른다 (예: "절"은 "사계절"에 걸리므로 "사찰"을 쓴다)
CHAR_RULES: dict[str, dict] = {
    "sumbi": {  # 쉬기 → 풀기 → 숨 고르기: 바다를 보며 쉬는 곳
        "cats": {"c1"},
        "words": ["해변", "해수욕장", "바다", "해안", "해녀", "포구", "등대", "바닷가", "노을", "모래"],
    },
    "camellia": {  # 피부 → 손발 → 나만의 색: 꽃·정원·사진·예쁜 카페와 가게
        "cats": {"c1", "c2", "c4"},
        "words": ["동백", "꽃", "정원", "수국", "유채", "벚꽃", "포토스팟", "경관/포토", "갤러리", "미술관", "화장품", "소품", "디저트"],
    },
    "gyul": {  # 만들기 → 맛보기 → 가져가기: 체험·시장·먹거리
        "cats": {"c1", "c2", "c4"},
        "words": ["체험", "감귤", "귤", "농장", "시장", "오일장", "공방", "만들기", "특산", "향토", "흑돼지", "빵"],
    },
    "halla": {  # 깨우기 → 움직이기 → 정리하기: 오름·숲길·올레를 걷는 곳
        "cats": {"c1"},
        "words": ["오름", "걷기/등산", "트레킹", "올레", "둘레길", "탐방로", "한라산", "산책로", "액티비티", "승마", "카약", "서핑", "자전거"],
    },
    "dol": {  # 데우기 → 바로 세우기 → 가라앉히기: 조용한 숲·차·박물관
        "cats": {"c1", "c4"},
        "words": ["곶자왈", "휴양림", "숲", "사찰", "녹차", "다원", "차밭", "명상", "족욕", "박물관", "돌문화", "찻집", "휴식/힐링"],
    },
}

_lock = threading.Lock()
_cache: dict = {"mtime": None, "meta": {}, "items": []}


def _lang_dict(d: dict | None) -> dict:
    d = d or {}
    return {LANG_KEY.get(k, k): v for k, v in d.items() if v}


def _char_scores(item: dict) -> dict[str, int]:
    title = item["title"].get("ko", "")
    tags = item["tags"].get("ko", "")
    intro = item["intro"].get("ko", "")
    scores = {}
    for char, rule in CHAR_RULES.items():
        if item["category"] not in rule["cats"]:
            continue
        s = sum(2 * (w in title) + 2 * (w in tags) + (w in intro) for w in rule["words"])
        if s:
            scores[char] = s
    return scores


def _addr_key(addr: str) -> str:
    """주소를 도로명·번지까지만 (같은 건물의 층·호수 차이는 같은 주소로 본다)."""
    return re.sub(r"(\d+(-\d+)?).*$", r"\1", re.sub(r"\s+", "", addr or ""))


def _mark_bad_coords(items: list[dict]) -> None:
    """좌표를 믿기 어려운 곳에 bad_coords=True. 거리로 고르는 추천(근처·자유시간 명소·코스 들를 곳)에서 뺀다."""
    groups: dict[tuple, list] = {}
    for it in items:
        groups.setdefault((round(it["lat"], 5), round(it["lng"], 5)), []).append(it)
    for g in groups.values():
        shared = len(g) >= 3 and len({_addr_key(x["address"].get("ko", "")) for x in g}) >= 3
        for it in g:
            in_city = distance_m(CENTER[0], CENTER[1], it["lat"], it["lng"]) <= CITY_KM * 1000
            it["bad_coords"] = shared or (in_city and bool(RURAL_ADDR.search(it["address"].get("ko", ""))))


def _load() -> tuple[dict, list[dict]]:
    """파일을 읽어 둔다. 파일이 없으면 ({}, [])."""
    try:
        mtime = DATA_FILE.stat().st_mtime
    except FileNotFoundError:
        return {}, []
    with _lock:
        if _cache["mtime"] != mtime:
            raw = json.loads(DATA_FILE.read_text(encoding="utf-8"))
            items = []
            for r in raw.get("items", []):
                if r.get("lat") is None or r.get("lng") is None or not r.get("title"):
                    continue
                words = f"{(r.get('title') or {}).get('ko', '')} {(r.get('tags') or {}).get('ko', '')}"
                if any(w in words for w in EXCLUDE_WORDS):
                    continue
                it = {
                    "id": r["id"], "category": r.get("category", ""),
                    "category_label": _lang_dict(r.get("category_label")),
                    "title": _lang_dict(r.get("title")), "intro": _lang_dict(r.get("intro")),
                    "address": _lang_dict(r.get("address")), "tags": _lang_dict(r.get("tags")),
                    "region": r.get("region", ""), "lat": r["lat"], "lng": r["lng"],
                    "photo": r.get("photo", ""), "thumb": r.get("thumb", ""),
                }
                it["chars"] = _char_scores(it)
                items.append(it)
            _mark_bad_coords(items)
            meta = {k: v for k, v in raw.items() if k != "items"}
            meta["credit"] = _lang_dict(meta.get("credit"))
            _cache.update(mtime=mtime, meta=meta, items=items)
        return _cache["meta"], _cache["items"]


def _out(it: dict, **extra) -> dict:
    keep = ("id", "category", "category_label", "title", "intro", "address", "region", "lat", "lng", "photo", "thumb")
    return {**{k: it[k] for k in keep}, **extra}


def status() -> dict:
    meta, items = _load()
    return {"available": bool(items), "count": len(items), "fetched_at": meta.get("fetched_at", ""), "credit": meta.get("credit", {})}


def nearby(lat: float, lng: float, minutes: int = 15, limit: int = 6, exclude: set[str] | None = None) -> dict:
    """한 지점에서 걸어서 minutes 분 안의 장소. 가까운 순으로, 관광지·음식점·쇼핑을 번갈아 고른다."""
    meta, items = _load()
    max_m = minutes * 70
    exclude = exclude or set()
    by_cat: dict[str, list] = {c: [] for c in NEARBY_CATEGORIES}
    for it in items:
        if it["category"] not in by_cat or it["id"] in exclude or it["bad_coords"]:
            continue
        d = distance_m(lat, lng, it["lat"], it["lng"])
        if d <= max_m:
            by_cat[it["category"]].append((d, it))
    for lst in by_cat.values():
        lst.sort(key=lambda x: (x[0], not x[1]["photo"]))
    picked: list[tuple[int, dict]] = []
    while len(picked) < limit and any(by_cat.values()):
        for cat in NEARBY_CATEGORIES:
            if by_cat[cat] and len(picked) < limit:
                picked.append(by_cat[cat].pop(0))
    picked.sort(key=lambda x: x[0])
    return {
        "available": bool(items), "credit": meta.get("credit", {}),
        "items": [_out(it, distance_m=d, walk_min=walk_min(d)) for d, it in picked],
    }


def for_character(char_id: str, limit: int = 8, radius_km: float = RADIUS_KM) -> dict:
    """캐릭터에 맞는 자유시간 명소 (신제주에서 radius_km 안). 잘 맞는 곳 → 사진 있는 곳 → 가까운 곳 순."""
    meta, items = _load()
    if char_id not in CHAR_RULES:
        return {"available": bool(items), "credit": meta.get("credit", {}), "radius_km": radius_km, "items": []}
    max_m = radius_km * 1000
    cands = []
    for it in items:
        s = it["chars"].get(char_id, 0)
        if s < 2 or it["bad_coords"] or any(w in it["title"].get("ko", "") for w in CHAR_SKIP_WORDS):
            continue
        d = distance_m(CENTER[0], CENTER[1], it["lat"], it["lng"])
        if d > max_m:
            continue
        cands.append((-min(s, 6), not it["photo"], d, it))
    cands.sort(key=lambda x: x[:3])
    # 같은 곳만 몰리지 않게: 여러 분류에서 고르는 캐릭터는 분류(관광지·음식점·쇼핑)마다 많아야 절반
    cap = max(2, limit // 2) if len(CHAR_RULES[char_id]["cats"]) > 1 else limit
    out, per_cat = [], {}
    for _, _, d, it in cands:
        if per_cat.get(it["category"], 0) >= cap:
            continue
        per_cat[it["category"]] = per_cat.get(it["category"], 0) + 1
        out.append(_out(it, distance_km=round(d / 1000, 1)))
        if len(out) >= limit:
            break
    return {"available": bool(items), "credit": meta.get("credit", {}), "radius_km": radius_km, "items": out}


# ---------- 무료 자연 코스 (2번 탭) ----------
# 숲·해변·오름을 걷고(walk, database/seed/nature_courses.json 에서 직접 고름),
# 마지막으로 걸은 곳 근처의 음식점·가게(stop)를 비짓제주 데이터에서 자동으로 붙인다. 가격·예약은 없다.

def _course_defs() -> list[dict]:
    try:
        return json.loads(COURSE_FILE.read_text(encoding="utf-8")).get("courses", [])
    except FileNotFoundError:
        return []


def _stops_near(items: list[dict], lat: float, lng: float, exclude: set[str], limit: int = 2) -> list[dict]:
    """걸은 곳 근처에 들를 음식점·가게. 분류를 번갈아, 사진 있는 곳 → 가까운 곳 순."""
    picked: list[dict] = []
    for max_m in COURSE_STOP_RADII:
        by_cat: dict[str, list] = {c: [] for c in COURSE_STOP_CATS}
        for it in items:
            if it["category"] not in by_cat or it["id"] in exclude or it["bad_coords"]:
                continue
            if any(w in it["title"].get("ko", "") for w in CHAR_SKIP_WORDS + STOP_SKIP_WORDS):
                continue
            d = distance_m(lat, lng, it["lat"], it["lng"])
            if d <= max_m:
                by_cat[it["category"]].append((not it["photo"], d, it))
        for lst in by_cat.values():
            lst.sort(key=lambda x: x[:2])
        picked = []
        while len(picked) < limit and any(by_cat.values()):
            for c in COURSE_STOP_CATS:
                if by_cat[c] and len(picked) < limit:
                    picked.append(by_cat[c].pop(0)[2])
        if len(picked) >= limit:
            break
    return picked


def _build_course(c: dict, by_id: dict[str, dict], items: list[dict]) -> dict | None:
    walks = [by_id[i] for i in c.get("walk", []) if i in by_id]
    if not walks:  # 비짓제주 파일을 다시 받아 장소 id 가 사라졌으면 그 코스는 숨긴다
        return None
    last = walks[-1]
    stops = _stops_near(items, last["lat"], last["lng"], {w["id"] for w in walks})
    places, prev = [], CENTER
    for role, it in [("walk", w) for w in walks] + [("stop", s) for s in stops]:
        # 첫 장소는 신제주에서, 그다음은 바로 앞 장소에서 잰 직선거리
        places.append(_out(it, role=role, from_prev_km=round(distance_m(prev[0], prev[1], it["lat"], it["lng"]) / 1000, 1)))
        prev = (it["lat"], it["lng"])
    return {
        "id": c["id"], "type": c.get("type", ""), "zone": REGION_ZONE.get(walks[0]["region"], ""),
        "title": _lang_dict(c.get("title")), "summary": _lang_dict(c.get("summary")),
        "chars": c.get("chars", []), "purposes": c.get("purposes", []), "climb": bool(c.get("climb")),
        "activities": c.get("activities", []),
        "photo": walks[0]["photo"] or walks[0]["thumb"],
        "distance_km": places[0]["from_prev_km"], "places": places,
    }


def courses(char_id: str | None = None) -> dict:
    """무료 자연 코스 목록. char_id 를 주면 그 캐릭터에 맞는 코스가 먼저 온다 (fit=True)."""
    meta, items = _load()
    by_id = {it["id"]: it for it in items}
    out = []
    for c in _course_defs():
        built = _build_course(c, by_id, items)
        if built:
            built["fit"] = bool(char_id) and char_id in built["chars"]
            out.append(built)
    out.sort(key=lambda x: not x["fit"])  # 순서는 파일 순서를 지키면서 맞는 코스만 앞으로
    return {"available": bool(items), "credit": meta.get("credit", {}), "items": out}


def course(course_id: str) -> dict | None:
    data = courses()
    found = next((c for c in data["items"] if c["id"] == course_id), None)
    return {**found, "credit": data["credit"]} if found else None
