"""README 8번 시험 표를 코드로 옮긴 것: 정상 · 수치 변경 · 누락 · 금지 표현."""
import importlib

import pytest
from fastapi.testclient import TestClient

from app.pipeline.verify import status_of, verify

BASE = {
    "business_name": "시연용 제주 농원", "name_ko": "시연용 감귤 주스", "name_zh": "济州柑橘汁",
    "category": "식음료", "price_krw": 15000, "volume": "500ml", "ingredients": "감귤 100%",
    "storage": "냉장 보관", "selling_points": ["설탕 무첨가"], "is_demo": True,
}


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("DB_PATH", str(tmp_path / "test.db"))
    monkeypatch.setenv("AI_PROVIDER", "demo")
    import app.config
    importlib.reload(app.config)  # 시험용 DB 경로를 먼저 읽힌 뒤 서버를 불러온다
    import app.main
    importlib.reload(app.main)
    return TestClient(app.main.app)


def test_normal_input_passes(client):
    p = client.post("/api/products", json=BASE).json()
    drafts = client.post(f"/api/products/{p['id']}/drafts").json()
    assert {d["status"] for d in drafts} == {"통과"}
    assert client.post(f"/api/drafts/{drafts[0]['id']}/approve").json()["approved"] is True


def test_price_change_needs_new_approval(client):
    p = client.post("/api/products", json=BASE).json()
    d = client.post(f"/api/products/{p['id']}/drafts").json()[0]
    client.post(f"/api/drafts/{d['id']}/approve")
    updated = client.put(f"/api/products/{p['id']}", json={**BASE, "price_krw": 18000}).json()
    assert updated["version"] == 2
    assert all(x["status"] == "이전 버전" and not x["approved"] for x in updated["drafts"])
    assert client.post(f"/api/drafts/{d['id']}/approve").status_code == 409
    new = client.post(f"/api/products/{p['id']}/drafts").json()
    assert "18,000" in new[0]["text"]


def test_missing_field_asks_instead_of_guessing(client):
    p = client.post("/api/products", json={**BASE, "price_krw": None, "name_zh": ""}).json()
    drafts = client.post(f"/api/products/{p['id']}/drafts").json()
    assert all(d["status"] == "확인 필요" for d in drafts)
    assert "价格待确认" in drafts[0]["text"]


def test_banned_phrase_blocks():
    issues = verify(BASE, "喝了能治疗感冒 15,000韩元 500ml 100", "xiaohongshu", banned=["治疗"])
    assert status_of(issues) == "막힘"


def test_invented_number_flagged():
    issues = verify(BASE, "15,000韩元 500ml 100 销量第1", "xiaohongshu", banned=[])
    assert status_of(issues) == "확인 필요"
    assert any("'1'" in i.message for i in issues)
