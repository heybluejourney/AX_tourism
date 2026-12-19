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


def _is_surgery(i):
    return i["program"]["sub"] == "surgery" and not i["program"]["step"]


def test_surgery_never_recommended_unless_chosen():
    with _client() as c:
        r = _post(c, interests=["medical"], purpose="beauty", budget_krw=10_000_000, days=30)
    assert r["results"]
    assert not any(i["program"]["sub"] == "surgery" for x in r["results"] for i in x["items"])


def test_surgery_needs_enough_days_for_recovery():
    with _client() as c:
        short = _post(c, interests=[], subs=["surgery"], purpose="beauty", budget_krw=3_000_000, days=3)
        assert short["results"] == [] and short["suggestion"]["min_days"] >= 9
        r = _post(c, interests=[], subs=["surgery"], purpose="beauty", budget_krw=3_000_000, days=short["suggestion"]["min_days"])
    from app.core.database import SessionLocal
    from app.models.catalog import Program

    plans = [x for x in r["results"] if any(_is_surgery(i) for i in x["items"])]
    assert plans
    with SessionLocal() as db:
        for x in plans:
            assert x["days"] <= short["suggestion"]["min_days"] and x["total_price_krw"] <= 3_000_000
            op = next(i for i in x["items"] if _is_surgery(i))
            assert x["days"] >= op["day"] + op["program"]["recovery_days"]
            after = [i for i in x["items"] if i["day"] > op["day"]]
            # 수술 다음 날과 마지막 날은 경과 확인, 그 사이에는 가벼운 일정만 (하루 한 개)
            assert any(i["day"] == op["day"] + 1 and i["program"]["step"] == "aftercare" for i in after)
            assert any(i["day"] == x["days"] and i["program"]["step"] == "aftercare" for i in after)
            for i in after:
                if i["program"]["step"] != "aftercare":
                    assert db.get(Program, i["program"]["id"]).light
                    assert i["day"] >= op["day"] + 3
            days = [i["day"] for i in after]
            assert len(days) == len(set(days))
            assert "병원" in x["reason"] or "clinic" in x["reason"] or "医院" in x["reason"]


def test_subs_limit_programs_within_category():
    # 맞춤 패키지는 고른 세부 항목만. 탭 패키지는 고른 것을 꼭 담고, 안 고른 것이 섞이면 뒤로 밀린다.
    with _client() as c:
        r = _post(c, interests=["beauty"], subs=["nail"], budget_krw=300000, days=2)
    assert r["results"]
    for x in r["results"]:
        subs = [i["program"]["sub"] for i in x["items"] if i["business_category"] == "beauty"]
        if x["kind"] == "custom":
            assert all(s == "nail" for s in subs)
        else:
            assert "nail" in subs


def _walk(c, beauty_subs=(), kinds=(), days=2, budget=300000):
    return _post(c, interests=[], subs=["yoga", "fitness", *beauty_subs], surgery_kinds=list(kinds),
                 purpose="beauty", budget_krw=budget, days=days)


def test_walk_picks_rank_matching_tab_package_first():
    # 편백숲 요가·바다 서핑 + 거울 앞 선택 → 그 조합을 모두 담은 업체·패키지 탭 패키지가 1위
    cases = [((), (), "pkg-wellness-sea"), (("procedure",), (), "pkg-walk-procedure"),
             (("cosmetics",), (), "pkg-walk-cosmetics"), (("esthetic",), (), "pkg-walk-cosmetics"),
             (("procedure", "cosmetics"), (), "pkg-walk-procedure-cosmetics")]
    with _client() as c:
        for subs, kinds, want in cases:
            r = _walk(c, subs, kinds)
            curated = [x for x in r["results"] if x["kind"] == "curated"]
            assert curated[0]["id"] == want, (subs, curated[0]["id"])
            assert len(curated) <= 3


def test_walk_surgery_hint_points_to_matching_tab_package():
    # 수술은 일수·예산이 모자라면 그 부위의 조합 패키지로 안내하고, 안내대로 바꾸면 그 패키지가 1위
    cases = [(("surgery",), ("eyelid",), "pkg-walk-eyelid"), (("surgery",), ("nose",), "pkg-walk-nose"),
             (("surgery", "cosmetics"), ("eyelid",), "pkg-walk-eyelid-cosmetics"),
             (("surgery", "cosmetics"), ("nose",), "pkg-walk-nose-cosmetics")]
    with _client() as c:
        for subs, kinds, want in cases:
            r = _walk(c, subs, kinds, days=7)
            hint = r["surgery_hint"]
            assert hint["package_id"] == want
            r = _walk(c, subs, kinds, days=hint["min_days"], budget=hint["min_budget_krw"])
            assert r["results"][0]["id"] == want
            items = r["results"][0]["items"]
            op_day = next(i["day"] for i in items if _is_surgery(i))
            # 요가·운동은 수술 전에만
            assert all(i["day"] < op_day for i in items if i["program"]["sub"] in ("yoga", "fitness"))


def test_surgery_hint_when_other_results_only():
    with _client() as c:
        r = _post(c, interests=["medical"], subs=["procedure", "surgery"], purpose="beauty", budget_krw=1_000_000, days=3)
    assert r["results"] and not any(_is_surgery(i) for x in r["results"] for i in x["items"])
    assert r["surgery_hint"]["min_days"] >= 9 and r["surgery_hint"]["min_budget_krw"] > 1_000_000


def test_every_result_has_an_image():
    with _client() as c:
        for body in ({"interests": ["healing"], "budget_krw": 300000, "days": 2},
                     {"interests": ["wellness"], "subs": ["bodytherapy"], "budget_krw": 300000, "days": 2},
                     {"interests": [], "subs": ["surgery"], "budget_krw": 5_000_000, "days": 12}):
            r = _post(c, **body)
            assert r["results"]
            for x in r["results"]:
                assert x["images"] and all(u.startswith("/media/") for u in x["images"])
                assert c.get(x["images"][0]).status_code == 200


def _course_data(tmp_path, monkeypatch):
    """비짓제주 장소 3곳과 자연 코스 3개를 작은 가짜 파일로 (실제 파일이 있든 없든 같은 결과)."""
    import json
    from app.services import visitjeju_service as vj

    def place(pid, cat, lat, lng, title):
        return {"id": pid, "category": cat, "category_label": {"ko": cat}, "region": "", "lat": lat, "lng": lng,
                "photo": f"https://img/{pid}.jpg", "thumb": "", "title": {"ko": title, "zh-CN": title, "en": title},
                "intro": {"ko": ""}, "address": {"ko": "제주시"}, "tags": {"ko": ""}}
    places = [place("near-sea", "c1", 33.4975, 126.4530, "가까운 바다"),       # 신제주에서 약 3km
              place("far-forest", "c1", 33.4180, 126.6535, "먼 숲길"),       # 약 17km
              place("far-oreum", "c1", 33.3672, 126.3571, "먼 오름")]        # 약 18km
    courses = [
        {"id": "sea", "walk": ["near-sea"], "purposes": ["rest", "health"], "climb": True, "activities": ["surf"],
         "title": {"ko": "바다", "zh": "海", "en": "Sea"}, "summary": {"ko": "바다", "zh": "海", "en": "Sea"}},
        {"id": "forest", "walk": ["far-forest"], "purposes": ["rest", "recovery"], "climb": False, "activities": ["gotjawal"],
         "title": {"ko": "숲", "zh": "林", "en": "Forest"}, "summary": {"ko": "숲", "zh": "林", "en": "Forest"}},
        {"id": "oreum", "walk": ["far-oreum"], "purposes": ["health"], "climb": True, "activities": ["geo"],
         "title": {"ko": "오름", "zh": "岳", "en": "Oreum"}, "summary": {"ko": "오름", "zh": "岳", "en": "Oreum"}},
    ]
    (tmp_path / "v.json").write_text(json.dumps({"items": places}, ensure_ascii=False), encoding="utf-8")
    (tmp_path / "c.json").write_text(json.dumps({"courses": courses}, ensure_ascii=False), encoding="utf-8")
    monkeypatch.setattr(vj, "DATA_FILE", tmp_path / "v.json")
    monkeypatch.setattr(vj, "COURSE_FILE", tmp_path / "c.json")
    vj._cache.update(mtime=None, meta={}, items=[])


def test_nature_courses_follow_purpose_days_and_recovery(tmp_path, monkeypatch):
    _course_data(tmp_path, monkeypatch)
    with _client() as c:
        rest_long = _post(c, purpose="rest", days=3)
        rest_short = _post(c, purpose="rest", days=1)
        recovery = _post(c, purpose="recovery", days=3, budget_krw=10000)  # 패키지가 없어도 코스는 나온다
        health = _post(c, purpose="health", days=3, lang="ko")
    assert [x["id"] for x in rest_long["courses"]][:2] == ["sea", "forest"]   # 목적이 맞는 코스 먼저 (파일 순서)
    assert rest_short["courses"][0]["id"] == "sea"                              # 하루 일정이면 가까운 코스 먼저
    assert recovery["results"] == [] and [x["id"] for x in recovery["courses"]] == ["forest"]  # 오르막 코스는 뺌
    assert {x["id"] for x in health["courses"]} >= {"sea", "oreum"}
    assert all(x["reason_source"] == "template" and x["reason"] for x in health["courses"])
    assert "건강 관리" in health["courses"][0]["reason"]


def test_nature_course_ai_reason_used_only_when_safe(tmp_path, monkeypatch):
    _course_data(tmp_path, monkeypatch)

    class Gen:
        name = "stub"

        def recommend(self, lang, conditions, results):
            items = []
            for r in results:
                if r["id"] == "course:sea":
                    reason = "A free walk that cures stress in 30 minutes."  # 무료·효능·숫자 → 버림
                else:
                    reason = "A quiet walk that fits a restful trip."
                items.append(AiReason(id=r["id"], title_zh="", title_en="", reason=reason))
            return AiReasons(items=items)

    monkeypatch.setattr(recommend_service, "get_generator", lambda: Gen())
    reset_and_seed()
    from app.core.database import SessionLocal

    with SessionLocal() as db:
        out = recommend_service.recommend(db, RecommendIn(interests=["wellness"], purpose="rest", budget_krw=300000, days=3, lang="en"))
    src = {c.id: c.reason_source for c in out.courses}
    assert src["sea"] == "template" and src["forest"] == "ai"


def test_walk_picks_put_linked_nature_courses_first(tmp_path, monkeypatch):
    # 걸으며 보기 "제주 숲길에서 바다까지"에서 고른 활동과 이어지는 코스가 목적·거리보다 먼저 온다
    _course_data(tmp_path, monkeypatch)
    with _client() as c:
        geo = _post(c, purpose="rest", days=1, walk=["geo"], lang="ko")    # 휴식·하루면 원래는 가까운 바다가 먼저
        none = _post(c, purpose="rest", days=1, walk=["unknown"], lang="ko")
    assert geo["courses"][0]["id"] == "oreum" and geo["courses"][0]["walk_match"] == ["geo"]
    assert "걸으며 고른 활동(지질 체험)" in geo["courses"][0]["reason"]
    assert none["courses"][0]["id"] == "sea" and all(x["walk_match"] == [] for x in none["courses"])  # 모르는 키는 무시
