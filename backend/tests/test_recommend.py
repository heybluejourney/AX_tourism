from fastapi.testclient import TestClient

from app.main import app
from app.schemas.recommend import AiReason, AiReasons, RecommendIn
from app.services import recommend_service
from app.services.seed import reset_and_seed


def _client():
    reset_and_seed()
    return TestClient(app)


def _post(c, **body):
    base = {"interests": ["beauty"], "purpose": "beauty", "budget_krw": 300000, "days": 2, "companion": "solo", "lang": "en"}
    base.update(body)
    return c.post("/api/recommend", json=base).json()


def test_results_never_exceed_budget_or_days():
    with _client() as c:
        for budget in (50000, 150000, 400000, 1500000):
            for days in (1, 2, 4):
                for interests in (["medical"], ["healing", "wellness"], []):
                    r = _post(c, budget_krw=budget, days=days, interests=interests, purpose="rest")
                    for x in r["results"]:
                        assert x["total_price_krw"] <= budget
                        assert x["days"] <= days
                        assert x["total_price_krw"] == sum(i["program"]["price_krw"] for i in x["items"])


def test_custom_packages_stay_within_walking_distance_of_anchor():
    with _client() as c:
        r = _post(c, interests=["healing"], purpose="rest", budget_krw=400000, days=3)
    customs = [x for x in r["results"] if x["kind"] == "custom"]
    assert 1 <= len(customs) <= 2
    from app.common.geo import distance_m, walk_min
    for x in customs:
        a = next(i for i in x["items"] if i["business_id"] == x["anchor_business_id"])
        for i in x["items"]:
            assert walk_min(distance_m(a["lat"], a["lng"], i["lat"], i["lng"])) <= 15
        assert len({i["business_id"] for i in x["items"]}) == len(x["items"])  # 같은 업체 두 번 없음
        assert x["reason"] and x["reason_source"] == "template"


def test_interest_filter_and_at_most_one_medical_per_day():
    with _client() as c:
        r = _post(c, interests=["medical"], purpose="recovery", budget_krw=800000, days=3)
    assert r["results"]
    for x in r["results"]:
        if x["kind"] == "curated":
            assert x["theme"] == "medical"
            continue
        for d in {i["day"] for i in x["items"]}:  # 맞춤 패키지는 병원 하루 한 곳
            assert sum(i["business_category"] == "medical" for i in x["items"] if i["day"] == d) <= 1


def test_no_result_gives_budget_suggestion():
    with _client() as c:
        r = _post(c, interests=["beauty"], budget_krw=10000, days=1)
        assert r["results"] == [] and r["suggestion"]["min_budget_krw"] > 10000
        again = _post(c, interests=["beauty"], budget_krw=r["suggestion"]["min_budget_krw"], days=1)
    assert again["results"]


def test_new_partner_from_tab4_joins_custom_candidates():
    with _client() as c:
        form = {"diagnosis": {"category": "healing", "answers": {}}, "name_ko": "바람결 명상정원", "category": "healing",
                "area": "연동", "description_ko": "도심 속 작은 정원에서 쉬어 가는 공간입니다.", "goal": "visit",
                "programs": [{"name_ko": "정원 명상 체험", "price_krw": 10000, "duration_min": 40}], "consent": True}
        a = c.post("/api/onboarding/applications", json=form).json()
        c.post(f"/api/onboarding/applications/{a['id']}/approve")
        p = c.post(f"/api/onboarding/applications/{a['id']}/contents/platform").json()
        c.post(f"/api/onboarding/contents/{p['id']}/approve", json={"confirm_review": True})
        r = _post(c, interests=["healing"], purpose="rest", budget_krw=300000, days=1)
    ids = {i["business_id"] for x in r["results"] for i in x["items"]}
    assert f"new-{a['id']}" in ids


def test_ai_reason_used_only_when_safe(monkeypatch):
    class Gen:
        name = "stub"

        def recommend(self, lang, conditions, results):
            assert all("price" not in str(r) for r in results)  # 가격은 AI에 보내지 않음
            items = []
            for i, r in enumerate(results):
                reason = "Guaranteed cure, No.1 in Jeju for 30000 won." if i == 0 else "A calm plan for rest near the partner."
                items.append(AiReason(id=r["id"], title_zh="安静疗愈之旅" if r["kind"] == "custom" else "",
                                      title_en="Quiet Healing Trip" if r["kind"] == "custom" else "", reason=reason))
            return AiReasons(items=items)

    monkeypatch.setattr(recommend_service, "get_generator", lambda: Gen())
    reset_and_seed()
    from app.core.database import SessionLocal

    with SessionLocal() as db:
        out = recommend_service.recommend(db, RecommendIn(interests=["healing"], purpose="rest", budget_krw=300000, days=2, lang="en"))
    assert out.results[0].reason_source == "template"  # 위험한 문장은 버림
    assert out.results[-1].reason_source == "ai"
    assert any(x.title.en == "Quiet Healing Trip" for x in out.results if x.kind == "custom")


def test_korean_lang_gives_korean_reasons():
    # 입점 업체가 방문객 화면을 한국어로 볼 때: 추천 이유도 한국어, 영어로 바뀌지 않는다
    import re
    with _client() as c:
        r = _post(c, interests=["medical"], purpose="recovery", budget_krw=800000, days=3, lang="ko")
    assert r["results"]
    for x in r["results"]:
        assert re.search(r"[가-힣]", x["reason"])
        if any(i["business_category"] == "medical" for i in x["items"]):
            assert "병원에 직접 확인" in x["reason"]
