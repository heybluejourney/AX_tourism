"""비짓제주 실제 장소: 작은 가짜 파일로 확인한다 (실제 파일이 있든 없든 같은 결과)."""
import json

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services import visitjeju_service as vj


def _place(pid, cat, lat, lng, title, tags="", intro="", photo=True):
    return {
        "id": pid, "category": cat, "category_label": {"ko": cat, "zh-CN": cat, "en": cat}, "region": "연동",
        "lat": lat, "lng": lng, "phone": "", "photo": f"https://img/{pid}.jpg" if photo else "", "thumb": "",
        "title": {"ko": title, "zh-CN": f"{title}-zh", "en": f"{title}-en"},
        "intro": {"ko": intro}, "address": {"ko": "제주시"}, "tags": {"ko": tags},
    }


@pytest.fixture()
def sample(tmp_path, monkeypatch):
    items = [
        _place("near-spot", "c1", 33.4880, 126.4890, "누웨마루 거리", "쇼핑,거리"),        # 약 130m
        _place("near-food", "c4", 33.4885, 126.4870, "연동 국수집", "맛집"),               # 약 150m
        _place("near-shop", "c2", 33.4870, 126.4900, "소품 가게", "소품"),                 # 약 200m
        _place("far-food", "c4", 33.5100, 126.5200, "먼 식당", "맛집"),                    # 약 4km
        _place("hotel", "c3", 33.4876, 126.4881, "호텔", "숙박"),                          # 숙박은 빼기
        _place("beach", "c1", 33.4600, 126.3100, "협재 해수욕장", "해변,바다,노을"),
        _place("oreum", "c1", 33.4000, 126.6000, "새별 오름", "오름,트레킹", "오름을 걷는 길"),
        _place("forest", "c1", 33.4500, 126.6500, "사려니 숲길", "숲,산책로", "조용한 숲"),
        _place("tea", "c4", 33.3000, 126.3000, "녹차 다원 카페", "녹차,다원", photo=False),
        _place("no-coord", "c1", None, None, "좌표 없는 곳", "해변"),
    ]
    f = tmp_path / "visitjeju.json"
    f.write_text(json.dumps({"source": "test", "credit": {"ko": "출처: 비짓제주", "zh-CN": "来源", "en": "Source"},
                             "items": items}, ensure_ascii=False), encoding="utf-8")
    monkeypatch.setattr(vj, "DATA_FILE", f)
    vj._cache.update(mtime=None, meta={}, items=[])
    yield
    vj._cache.update(mtime=None, meta={}, items=[])


def test_missing_file_turns_feature_off(tmp_path, monkeypatch):
    monkeypatch.setattr(vj, "DATA_FILE", tmp_path / "none.json")
    vj._cache.update(mtime=None, meta={}, items=[])
    with TestClient(app) as c:
        assert c.get("/api/visitjeju/status").json()["available"] is False
        r = c.get("/api/visitjeju/nearby", params={"lat": 33.4875, "lng": 126.488}).json()
        assert r["available"] is False and r["items"] == []
        assert c.get("/api/visitjeju/character/sumbi").json()["items"] == []


def test_nearby_walk_range_mixes_categories_and_skips_lodging(sample):
    with TestClient(app) as c:
        r = c.get("/api/visitjeju/nearby", params={"lat": 33.4875, "lng": 126.488, "minutes": 10}).json()
    ids = [i["id"] for i in r["items"]]
    assert set(ids) == {"near-spot", "near-food", "near-shop"}  # 먼 식당·숙박·좌표 없는 곳은 없음
    assert [i["distance_m"] for i in r["items"]] == sorted(i["distance_m"] for i in r["items"])
    assert r["items"][0]["title"]["zh"].endswith("-zh")  # 화면 데이터 키 {ko, zh, en}
    assert r["credit"]["zh"] == "来源"


def test_clinics_and_non_tourist_places_are_never_shown(tmp_path, monkeypatch):
    items = [
        _place("clinic", "c1", 33.4876, 126.4881, "VIP성형외과의원", "의료관광,성형"),
        _place("hospital", "c1", 33.4877, 126.4882, "제주한라병원", "의료관광"),
        _place("bus", "c1", 33.4878, 126.4883, "제주고속(주)", "자동차운송,운송"),
        _place("dogcare", "c1", 33.4879, 126.4884, "뒹굴개", "반려견카페,애견유치원"),
        _place("ok", "c1", 33.4880, 126.4885, "누웨마루거리", "쇼핑"),
    ]
    f = tmp_path / "v.json"
    f.write_text(json.dumps({"items": items}, ensure_ascii=False), encoding="utf-8")
    monkeypatch.setattr(vj, "DATA_FILE", f)
    vj._cache.update(mtime=None, meta={}, items=[])
    assert [i["id"] for i in vj.nearby(33.4875, 126.488, 10, 6)["items"]] == ["ok"]
    vj._cache.update(mtime=None, meta={}, items=[])


def test_nearby_can_exclude_places(sample):
    r = vj.nearby(33.4875, 126.488, 10, 6, {"near-food"})
    assert "near-food" not in [i["id"] for i in r["items"]]


def test_character_places_stay_within_radius(tmp_path, monkeypatch):
    items = [
        _place("near-beach", "c1", 33.4975, 126.4530, "이호테우 해변", "해변,바다"),        # 신제주에서 약 3.4km
        _place("far-beach", "c1", 33.4600, 126.3100, "협재 해수욕장", "해변,바다,노을"),    # 약 17km
    ]
    f = tmp_path / "v.json"
    f.write_text(json.dumps({"items": items}, ensure_ascii=False), encoding="utf-8")
    monkeypatch.setattr(vj, "DATA_FILE", f)
    vj._cache.update(mtime=None, meta={}, items=[])
    with TestClient(app) as c:
        r = c.get("/api/visitjeju/character/sumbi").json()  # 기본 5km
        assert [i["id"] for i in r["items"]] == ["near-beach"]
        assert r["radius_km"] == 5 and r["items"][0]["distance_km"] <= 5
        wide = c.get("/api/visitjeju/character/sumbi", params={"radius_km": 20}).json()
        assert [i["id"] for i in wide["items"]] == ["near-beach", "far-beach"]
    vj._cache.update(mtime=None, meta={}, items=[])


def test_character_places_follow_keywords(sample):
    with TestClient(app) as c:
        def ids(char):  # 키워드 규칙만 보려고 반경을 넓힌다 (예시 장소가 신제주에서 멀다)
            return [i["id"] for i in c.get(f"/api/visitjeju/character/{char}", params={"radius_km": 50}).json()["items"]]
        assert ids("sumbi") == ["beach"]
        assert ids("halla")[0] == "oreum"  # 숲길(산책로)도 걷는 곳이라 뒤에 함께 나온다
        assert ids("dol") == ["tea", "forest"]  # 낱말이 더 많이 맞는 곳이 먼저 (녹차·다원)
        assert c.get("/api/visitjeju/character/nobody").json()["items"] == []


def test_places_with_unreliable_coords_are_skipped(tmp_path, monkeypatch):
    items = [
        # 서로 다른 주소 3곳이 똑같은 좌표 → 마을 중심점으로 찍힌 좌표라 거리 추천에서 뺀다
        {**_place("ph1", "c1", 33.4900, 126.4900, "바닷가 해변", "해변"), "address": {"ko": "제주시 가길 1"}},
        {**_place("ph2", "c1", 33.4900, 126.4900, "포구 해안", "해변"), "address": {"ko": "제주시 나길 2"}},
        {**_place("ph3", "c4", 33.4900, 126.4900, "국수집", "맛집"), "address": {"ko": "제주시 다로 3"}},
        # 신제주 바로 옆 좌표인데 주소가 읍 → 좌표가 틀린 곳
        {**_place("wrong", "c1", 33.4890, 126.4890, "송당 오름 해변", "해변"), "address": {"ko": "제주특별자치도 제주시 구좌읍 송당리 산 3"}},
        _place("ok-beach", "c1", 33.4975, 126.4530, "이호테우 해변", "해변,바다"),
    ]
    f = tmp_path / "v.json"
    f.write_text(json.dumps({"items": items}, ensure_ascii=False), encoding="utf-8")
    monkeypatch.setattr(vj, "DATA_FILE", f)
    vj._cache.update(mtime=None, meta={}, items=[])
    assert [i["id"] for i in vj.for_character("sumbi")["items"]] == ["ok-beach"]
    assert vj.nearby(33.4900, 126.4900, 10, 6)["items"] == []
    vj._cache.update(mtime=None, meta={}, items=[])


@pytest.fixture()
def course_file(tmp_path, monkeypatch):
    f = tmp_path / "courses.json"
    f.write_text(json.dumps({"courses": [
        {"id": "forest", "walk": ["forest"], "chars": ["dol"],
         "title": {"ko": "숲 걷기", "zh": "森林", "en": "Forest"}, "summary": {"ko": "숲", "zh": "林", "en": "Forest"}},
        {"id": "sea", "walk": ["beach", "near-spot"], "chars": ["sumbi"],
         "title": {"ko": "바다", "zh": "海", "en": "Sea"}, "summary": {"ko": "바다", "zh": "海", "en": "Sea"}},
        {"id": "gone", "walk": ["no-such-place"], "chars": [],
         "title": {"ko": "없는 곳"}, "summary": {"ko": "없음"}},
    ]}, ensure_ascii=False), encoding="utf-8")
    monkeypatch.setattr(vj, "COURSE_FILE", f)


def test_nature_courses_walk_then_stop_nearby(sample, course_file):
    with TestClient(app) as c:
        r = c.get("/api/visitjeju/courses", params={"char": "sumbi"}).json()
        assert [x["id"] for x in r["items"]] == ["sea", "forest"]  # 맞는 캐릭터 코스가 먼저, 장소가 사라진 코스는 숨김
        assert [x["fit"] for x in r["items"]] == [True, False]
        sea = c.get("/api/visitjeju/courses/sea").json()
        roles = [p["role"] for p in sea["places"]]
        assert roles[:2] == ["walk", "walk"] and set(roles[2:]) <= {"stop"}
        stops = [p["id"] for p in sea["places"] if p["role"] == "stop"]
        assert stops and set(stops) <= {"near-food", "near-shop", "far-food"}  # 음식점·가게만 (숙박·관광지 아님)
        assert sea["places"][0]["from_prev_km"] > 10  # 첫 장소는 신제주에서 잰 거리 (협재)
        assert sea["title"]["zh"] == "海" and sea["credit"]["ko"]
        assert c.get("/api/visitjeju/courses/gone").status_code == 404


def test_nature_course_file_is_valid():
    """database/seed/nature_courses.json 을 고친 뒤에도 화면이 깨지지 않게: id·세 언어·종류·활동·장소 id 확인."""
    defs = vj._course_defs()
    assert len(defs) >= 30
    assert len({c["id"] for c in defs}) == len(defs)  # id 가 겹치지 않음
    for c in defs:
        assert c["type"] in ("forest", "oreum", "beach", "coast"), c["id"]
        assert set(c["purposes"]) <= {"rest", "health", "beauty", "recovery"}, c["id"]
        assert set(c["activities"]) <= {"gotjawal", "songi", "geo", "yoga", "surf"}, c["id"]
        assert set(c["chars"]) <= set(vj.CHAR_RULES), c["id"]
        assert not ("recovery" in c["purposes"] and c["climb"]), c["id"]  # 오르막 코스는 회복 목적에 넣지 않음
        for key in ("title", "summary"):
            assert all(c[key].get(lang) for lang in ("ko", "zh", "en")), (c["id"], key)
    vj._cache.update(mtime=None, meta={}, items=[])
    meta, items = vj._load()
    if not items:  # 비짓제주 파일이 없는 곳에서는 장소 확인을 건너뛴다
        return
    by_id = {it["id"]: it for it in items}
    for c in defs:
        assert c["walk"] and all(w in by_id for w in c["walk"]), c["id"]
    assert len(vj.courses()["items"]) == len(defs)
