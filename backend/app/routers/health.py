"""서버 상태 확인용 API."""
from fastapi import APIRouter

from app.core.config import get_settings

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health")
def health() -> dict:
    # 키 값은 절대 돌려주지 않고, 어떤 모드인지만 알려 준다.
    return {"status": "ok", "ai_mode": get_settings().ai_mode, "demo": True}
