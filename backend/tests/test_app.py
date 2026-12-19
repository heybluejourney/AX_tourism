from fastapi.testclient import TestClient

from app.main import app


def test_health_reports_mode_without_key_value():
    with TestClient(app) as client:
        body = client.get("/api/health").json()
    assert body["status"] == "ok"
    assert body["ai_mode"] in ("gemini", "mock")
    assert "gemini_api_key" not in body


def test_home_page_is_served():
    with TestClient(app) as client:
        res = client.get("/")
    assert res.status_code == 200
    assert "data-tab" in res.text


def test_guide_screens_are_served():
    # 6단계 S11·S12 안내 화면 스크립트가 붙어 있고, 공식 사이트로만 안내한다
    with TestClient(app) as client:
        page = client.get("/").text
        guide = client.get("/js/guide.js")
    assert "js/guide.js" in page and 'href="#entry"' in page
    assert guide.status_code == 200
    for url in ("https://www.visa.go.kr", "https://www.k-eta.go.kr", "https://www.e-arrivalcard.go.kr"):
        assert url in guide.text
    assert "待确认" in guide.text and "To be verified" in guide.text
