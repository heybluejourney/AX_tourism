from fastapi.testclient import TestClient

from app.main import app
from app.services.seed import reset_and_seed


def _client() -> TestClient:
    reset_and_seed()
    return TestClient(app)


def test_seed_counts():
    assert reset_and_seed() == (21, 6)


def test_medical_businesses_are_9_in_three_types_with_tiers():
    with _client() as c:
        medical = c.get("/api/businesses", params={"category": "medical"}).json()
    assert len(medical) == 9
    for subtype in ("plastic_surgery", "dermatology", "clinic"):
        assert sum(b["subtype"] == subtype for b in medical) == 3
    assert {b["tier"] for b in medical} == {"premium", "standard", "budget"}


def test_every_text_has_ko_zh_en_and_demo_mark():
    with _client() as c:
        for b in c.get("/api/businesses").json():
            assert b["is_demo"] is True
            assert all(b["name"][k] and b["description"][k] for k in ("ko", "zh", "en"))
        for p in c.get("/api/packages").json():
            assert p["is_demo"] is True
            assert all(p["title"][k] and p["summary"][k] for k in ("ko", "zh", "en"))


def test_packages_three_themes_per_market_and_default_lang():
    with _client() as c:
        cn = c.get("/api/packages", params={"market": "greater_china"}).json()
        sea = c.get("/api/packages", params={"market": "southeast_asia"}).json()
    assert sorted(p["theme"] for p in cn) == ["beauty", "healing", "yoga_health"]
    assert sorted(p["theme"] for p in sea) == ["beauty", "healing", "yoga_health"]
    assert {p["default_lang"] for p in cn} == {"zh-CN"}
    assert {p["default_lang"] for p in sea} == {"en"}


def test_package_price_is_sum_of_programs():
    with _client() as c:
        p = c.get("/api/packages/pkg-yoga-cn").json()
    assert p["total_price_krw"] == sum(i["program"]["price_krw"] for i in p["items"])
    assert p["items"][0]["business_name"]["ko"].endswith("(가상)")


def test_unknown_ids_return_404():
    with _client() as c:
        assert c.get("/api/packages/nope").status_code == 404
        assert c.get("/api/businesses/nope").status_code == 404
