"""서버 진입점. 실행: uvicorn app.main:app --reload  →  http://127.0.0.1:8000"""
import json

from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles

from app import config, db
from app.pipeline.channels import CHANNELS
from app.pipeline.intake import normalize
from app.pipeline.run import make_drafts
from app.schemas import ProductIn

app = FastAPI(title="개맹이 AX 해커톤")
conn = db.connect(config.DB_PATH)


@app.get("/api/health")
def health():
    # 키 값은 내보내지 않고 설정 여부만 알려 준다
    return {"ok": True, "ai_provider": config.AI_PROVIDER, "demo_mode": config.AI_PROVIDER == "demo",
            "ai_key_set": bool(config.AI_API_KEY)}


@app.get("/api/channels")
def channels():
    return CHANNELS


@app.get("/api/demo/products")
def demo_products():
    path = config.DATA_DIR / "demo" / "products.json"
    return json.loads(path.read_text(encoding="utf-8"))


@app.post("/api/products")
def create_product(p: ProductIn):
    product_id = db.add_product(conn, normalize(p))
    return db.get_product(conn, product_id)


@app.get("/api/products/{product_id}")
def read_product(product_id: int):
    product = db.get_product(conn, product_id)
    if product is None:
        raise HTTPException(404, "상품이 없어요.")
    return {**product, "drafts": db.list_drafts(conn, product_id)}


@app.put("/api/products/{product_id}")
def edit_product(product_id: int, p: ProductIn):
    if db.get_product(conn, product_id) is None:
        raise HTTPException(404, "상품이 없어요.")
    db.update_product(conn, product_id, normalize(p))
    return read_product(product_id)


@app.post("/api/products/{product_id}/drafts")
def create_drafts(product_id: int):
    product = db.get_product(conn, product_id)
    if product is None:
        raise HTTPException(404, "상품이 없어요.")
    try:
        drafts = make_drafts(product)
    except NotImplementedError as e:
        raise HTTPException(503, str(e))
    for d in drafts:
        d["id"] = db.add_draft(conn, d)
    return drafts


@app.post("/api/drafts/{draft_id}/approve")
def approve(draft_id: int):
    """5단계 사람 승인. 막힘·이전 버전은 승인할 수 없다."""
    draft = db.get_draft(conn, draft_id)
    if draft is None:
        raise HTTPException(404, "초안이 없어요.")
    if draft["status"] in (config.STATUS_BLOCKED, config.STATUS_OLD):
        raise HTTPException(409, f"'{draft['status']}' 상태라 승인할 수 없어요.")
    db.approve_draft(conn, draft_id)
    return db.get_draft(conn, draft_id)


# 화면 (API 경로 뒤에 둔다)
app.mount("/", StaticFiles(directory=config.ROOT / "app" / "static", html=True), name="static")
