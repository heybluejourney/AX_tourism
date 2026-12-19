from fastapi.testclient import TestClient

from app.main import app
from app.services.checks import BLOCK, run_checks
from app.services.seed import reset_and_seed

ANSWERS_YES = {k: "yes" for k in ("intro_material", "price_public", "booking", "language", "photo_rights",
                                  "sns_account", "payment", "medical_registration")}


def _form(**over):
    base = {
        "diagnosis": {"category": "wellness", "answers": {"price_public": "yes", "photo_rights": "yes"}},
        "name_ko": "숲길 요가", "name_zh": "", "name_en": "", "category": "wellness", "area": "연동",
        "address": "제주시 연동 (가상)", "description_ko": "한라산이 보이는 작은 요가 스튜디오입니다.", "goal": "visit",
        "programs": [{"name_ko": "1일 요가 클래스", "price_krw": 30000, "duration_min": 60},
                     {"name_ko": "명상 체험", "price_krw": 20000, "duration_min": 40}],
        "consent": True,
    }
    base.update(over)
    return base


def _client():
    reset_and_seed()
    return TestClient(app)


def test_diagnosis_scores_and_medical_only_question():
    with _client() as c:
        w = c.post("/api/onboarding/diagnosis", json={"category": "wellness", "answers": ANSWERS_YES}).json()
        m = c.post("/api/onboarding/diagnosis", json={"category": "medical", "answers": {}}).json()
    assert w["score"] == 100 and w["total"] == 7 and w["gaps"] == []
    assert m["total"] == 8 and m["score"] == 0 and m["level"] == "starting"
    assert any(g["id"] == "medical_registration" for g in m["gaps"])


def test_approve_blocked_when_required_missing():
    with _client() as c:
        a = c.post("/api/onboarding/applications", json=_form(programs=[{"name_ko": "요가"}], consent=False)).json()
        r = c.post(f"/api/onboarding/applications/{a['id']}/approve")
    assert r.status_code == 422
    missing = r.json()["detail"]["missing"]
    assert "프로그램 1 가격" in missing and "사실 확인·게시 동의" in missing


def test_full_flow_publishes_to_partner_tab_and_exports():
    with _client() as c:
        a = c.post("/api/onboarding/applications", json=_form()).json()
        # 승인 전에는 변환 불가
        assert c.post(f"/api/onboarding/applications/{a['id']}/contents/platform").status_code == 409
        assert c.post(f"/api/onboarding/applications/{a['id']}/approve").json()["status"] == "approved"

        p = c.post(f"/api/onboarding/applications/{a['id']}/contents/platform").json()
        assert p["draft"]["body_zh"] and p["draft"]["body_en"] and p["draft"]["body_ko"]
        assert p["check_summary"] != BLOCK
        # REVIEW 항목은 확인 없이 승인 불가
        assert c.post(f"/api/onboarding/contents/{p['id']}/approve", json={}).status_code == 409
        ok = c.post(f"/api/onboarding/contents/{p['id']}/approve", json={"confirm_review": True})
        assert ok.status_code == 200

        biz = c.get(f"/api/businesses/new-{a['id']}").json()
        assert biz["is_new"] is True and len(biz["programs"]) == 2
        assert biz["programs"][0]["price_krw"] == 30000

        x = c.post(f"/api/onboarding/applications/{a['id']}/contents/xiaohongshu").json()
        assert c.get(f"/api/onboarding/contents/{x['id']}/export").status_code == 409  # 승인 전
        c.post(f"/api/onboarding/contents/{x['id']}/approve", json={"confirm_review": True})
        txt = c.get(f"/api/onboarding/contents/{x['id']}/export")
        assert txt.status_code == 200 and "₩30,000" in txt.text and "#济州岛旅行" in txt.text

        # 정보를 바꾸면: 다시 승인 필요, 콘텐츠 stale, 2번 탭에서 내려감
        changed = c.put(f"/api/onboarding/applications/{a['id']}", json=_form(description_ko="바뀐 소개 문장입니다. 열 글자 이상.")).json()
        assert changed["status"] == "draft" and changed["facts_version"] == 2
        assert c.get(f"/api/businesses/new-{a['id']}").status_code == 404
        latest = c.get(f"/api/onboarding/applications/{a['id']}/contents").json()
        assert latest["xiaohongshu"]["stale"] is True and latest["xiaohongshu"]["check_summary"] == BLOCK
        assert c.get(f"/api/onboarding/contents/{x['id']}/export").status_code == 409


def test_edit_with_bad_words_is_blocked():
    with _client() as c:
        a = c.post("/api/onboarding/applications", json=_form(category="medical",
                   diagnosis={"category": "medical", "answers": {}})).json()
        c.post(f"/api/onboarding/applications/{a['id']}/approve")
        d = c.post(f"/api/onboarding/applications/{a['id']}/contents/dianping").json()
        bad = c.put(f"/api/onboarding/contents/{d['id']}",
                    json={"body_zh": "限时优惠，术前术后对比，保证效果，可以预约，价格30000韩元。"}).json()
        rules = {x["rule"] for x in bad["checks"] if x["status"] == BLOCK}
        assert {"MEDICAL-AD", "EFFICACY", "UNCONFIRMED", "PRICE-IN-TEXT"} <= rules
        assert c.post(f"/api/onboarding/contents/{d['id']}/approve", json={"confirm_review": True}).status_code == 409


def test_published_partner_survives_reseed():
    with _client() as c:
        a = c.post("/api/onboarding/applications", json=_form()).json()
        c.post(f"/api/onboarding/applications/{a['id']}/approve")
        p = c.post(f"/api/onboarding/applications/{a['id']}/contents/platform").json()
        c.post(f"/api/onboarding/contents/{p['id']}/approve", json={"confirm_review": True})
    reset_and_seed()
    with TestClient(app) as c:
        assert c.get(f"/api/businesses/new-{a['id']}").status_code == 200


def test_gemini_generator_with_stub_client():
    from app.services.generators.gemini import GeminiGenerator
    from app.schemas.onboarding import ContentDraft

    class Resp:
        parsed = ContentDraft(strategy_ko="s", name_zh="林间瑜伽", title_zh="济州瑜伽", title_ko="제주 요가",
                              body_zh="位于济州的瑜伽馆。", body_ko="제주 요가원.", programs=[])
        text = ""

    class Models:
        def __init__(self):
            self.prompts = []

        def generate_content(self, model, contents, config):
            self.prompts.append(contents[0])
            return Resp()

    class Client:
        models = Models()

    gen = GeminiGenerator(api_key="", model="test-model", client=Client())
    facts = {"name_ko": "숲길 요가", "name_zh": "", "name_en": "", "category": "wellness", "area": "연동",
             "description_ko": "소개", "goal": "visit", "confirmed": {"booking"},
             "programs": [{"name_ko": "요가", "price_krw": 30000, "duration_min": 60}]}
    draft = gen.generate("xiaohongshu", facts)
    assert draft.name_zh == "林间瑜伽"
    prompt = Client.models.prompts[0]
    assert "30000" not in prompt and "샤오홍슈" in prompt and "booking" in prompt
