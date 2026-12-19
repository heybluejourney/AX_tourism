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


def test_character_places_follow_keywords(sample):
    with TestClient(app) as c:
        def ids(char):
            return [i["id"] for i in c.get(f"/api/visitjeju/character/{char}").json()["items"]]
        assert ids("sumbi") == ["beach"]
        assert ids("halla")[0] == "oreum"  # 숲길(산책로)도 걷는 곳이라 뒤에 함께 나온다
        assert ids("dol") == ["tea", "forest"]  # 낱말이 더 많이 맞는 곳이 먼저 (녹차·다원)
        assert c.get("/api/visitjeju/character/nobody").json()["items"] == []
