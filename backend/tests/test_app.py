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
