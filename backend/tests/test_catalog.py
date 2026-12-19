from fastapi.testclient import TestClient

from app.main import app
from app.services.seed import reset_and_seed


def _client() -> TestClient:
    reset_and_seed()
    return TestClient(app)


def test_seed_counts():
    # 의료 12·뷰티 11·힐링 11·웰니스 21, 패키지 24 (중화권 16·동남아권 8, 걸으며 보기 조합 pkg-walk-* 7종 포함)
    assert reset_and_seed() == (55, 24)


def test_every_program_has_sub_of_its_category():
    from app.common.taxonomy import SUBS
    with _client() as c:
        for b in c.get("/api/businesses").json():
            for p in b["programs"]:
                assert p["sub"] in SUBS[b["category"]], (b["id"], p["id"])
                if p["sub"] == "surgery" and not p["step"]:
                    assert p["recovery_days"] > 0
                else:
                    assert p["recovery_days"] == 0


def test_healing_is_classes_and_body_therapy_is_wellness():
    with _client() as c:
        healing = c.get("/api/businesses", params={"category": "healing"}).json()
        wellness = c.get("/api/businesses", params={"category": "wellness"}).json()
    assert len(healing) == 11 and len(wellness) == 21
    assert {p["sub"] for b in healing for p in b["programs"]} == {"craft", "cooking"}
    assert {b["subtype"] for b in wellness} >= {"spa", "massage", "foot_bath", "jjimjilbang", "yoga", "pilates", "meditation"}


def test_surgery_packages_cover_recovery_days():
    with _client() as c:
        pkgs = c.get("/api/packages").json()
    surgery = [p for p in pkgs if any(i["program"]["sub"] == "surgery" and not i["program"]["step"] for i in p["items"])]
    assert {p["market"] for p in surgery} == {"greater_china", "southeast_asia"}
    for p in surgery:
        op = next(i for i in p["items"] if i["program"]["sub"] == "surgery" and not i["program"]["step"])
        assert p["days"] >= op["day"] + op["program"]["recovery_days"]
        assert any(i["program"]["step"] == "aftercare" and i["day"] == op["day"] + 1 for i in p["items"])
        assert any(i["program"]["step"] == "aftercare" and i["day"] == p["days"] for i in p["items"])


def test_medical_businesses_include_3_each_of_core_types_with_tiers():
    with _client() as c:
        medical = c.get("/api/businesses", params={"category": "medical"}).json()
    assert len(medical) == 12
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


def test_packages_four_themes_per_market_and_default_lang():
    with _client() as c:
        cn = c.get("/api/packages", params={"market": "greater_china"}).json()
        sea = c.get("/api/packages", params={"market": "southeast_asia"}).json()
    assert {p["theme"] for p in cn} == {"beauty", "healing", "medical", "wellness"}
    assert {p["theme"] for p in sea} == {"beauty", "healing", "medical", "wellness"}
    assert {p["default_lang"] for p in cn} == {"zh-CN"}
    assert {p["default_lang"] for p in sea} == {"en"}


def test_package_price_is_sum_of_programs():
    with _client() as c:
        p = c.get("/api/packages/pkg-wellness-cn").json()
    assert p["total_price_krw"] == sum(i["program"]["price_krw"] for i in p["items"])
    assert p["items"][0]["business_name"]["ko"].endswith("(가상)")


def test_unknown_ids_return_404():
    with _client() as c:
        assert c.get("/api/packages/nope").status_code == 404
        assert c.get("/api/businesses/nope").status_code == 404


def test_seed_if_needed_reseeds_when_db_was_changed():
    from app.core.database import SessionLocal
    from app.models.catalog import Package
    from app.services.seed import SeedInfo, seed_if_needed

    reset_and_seed()
    with SessionLocal() as db:
        db.get(SeedInfo, "seed_hash").value = "old"
        db.delete(db.get(Package, "pkg-beauty-cn"))
        db.commit()
    seed_if_needed()
    with SessionLocal() as db:
        assert db.get(Package, "pkg-beauty-cn") is not None


def test_every_business_has_virtual_location_in_shin_jeju():
    with _client() as c:
        for b in c.get("/api/businesses").json():
            assert 33.47 < b["lat"] < 33.50 and 126.46 < b["lng"] < 126.51


def test_nearby_sorted_and_within_walk_limit():
    with _client() as c:
        near = c.get("/api/businesses/med-derm-1/nearby", params={"minutes": 10}).json()
    assert near and all(n["walk_min"] <= 10 for n in near)
    assert [n["distance_m"] for n in near] == sorted(n["distance_m"] for n in near)
    assert all(n["business"]["id"] != "med-derm-1" for n in near)


def test_every_package_has_served_images():
    from app.core.database import IMAGE_DIR
    with _client() as c:
        pkgs = c.get("/api/packages").json()
        used = []
        for p in pkgs:
            assert 1 <= len(p["images"]) <= 2, p["id"]
            for url in p["images"]:
                assert url.startswith("/media/") and (IMAGE_DIR / url.removeprefix("/media/")).is_file()
                used.append(url)
        r = c.get(pkgs[0]["images"][0])
        assert r.status_code == 200 and r.headers["content-type"] == "image/jpeg"
    # 한 사진은 한 패키지에만 쓴다 (카드 사진이 겹치지 않게)
    assert len(used) == len(set(used))
    # 패키지 이미지 38장(걸으며 보기 조합용 pkg-walk-* 7장 포함)이 모두 어딘가에 쓰인다
    assert {u.removeprefix("/media/") for u in used} == {f.name for f in IMAGE_DIR.glob("pkg-*.jpg")}


def test_dol_package_fits_calm_body_care():
    with _client() as c:
        p = c.get("/api/packages/pkg-dol-cn").json()
        kinds = {b["id"]: b["subtype"] for b in c.get("/api/businesses").json()}
    assert p["market"] == "greater_china" and p["days"] == 3
    assert [kinds[i["business_id"]] for i in p["items"]] == ["tea_house", "foot_bath", "health_care", "meditation"]
    assert p["total_price_krw"] == 123000


def test_every_business_has_a_photo_that_exists():
    """업체 대표 사진: 종류에 맞는 사진이 있고, 파일이 실제로 있으며, 같은 종류 둘이면 되도록 다른 사진."""
    from app.common.taxonomy import SUBTYPE_IMAGES
    from app.core.database import IMAGE_DIR
    with _client() as c:
        businesses = c.get("/api/businesses").json()
    for b in businesses:
        assert b["image"].startswith("/media/"), b["id"]
        assert (IMAGE_DIR / b["image"].removeprefix("/media/")).exists(), (b["id"], b["image"])
        assert b["subtype"] in SUBTYPE_IMAGES, b["subtype"]
    by_type = {}
    for b in businesses:
        by_type.setdefault(b["subtype"], set()).add(b["image"])
    assert len(by_type["foot_bath"]) == 2 and len(by_type["tea_house"]) == 2


def test_new_partner_without_known_type_gets_category_photo():
    from app.common.taxonomy import business_image
    assert business_image("new-1", "wellness", None) == "/media/pkg-spa2.jpg"
    assert business_image("new-2", "medical", "unknown") == "/media/pkg-medical.jpg"
