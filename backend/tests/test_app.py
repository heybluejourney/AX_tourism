from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_reports_mode_without_key_value():
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["ai_mode"] in ("gemini", "mock")
    assert "gemini_api_key" not in body


def test_home_page_is_served():
    res = client.get("/")
    assert res.status_code == 200
    assert "data-tab" in res.text
