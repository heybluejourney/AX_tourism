"""비짓제주 실제 장소 API (업체 근처 함께 가기, 캐릭터별 자유시간 명소)."""
from fastapi import APIRouter, Query

from app.services import visitjeju_service as vj

router = APIRouter(prefix="/api/visitjeju", tags=["visitjeju"])


@router.get("/status")
def status():
    return vj.status()


@router.get("/nearby")
def nearby(
    lat: float = Query(..., ge=33.0, le=34.0),
    lng: float = Query(..., ge=126.0, le=127.2),
    minutes: int = Query(15, ge=1, le=30),
    limit: int = Query(6, ge=1, le=20),
    exclude: str = "",
):
    return vj.nearby(lat, lng, minutes, limit, {x for x in exclude.split(",") if x})


@router.get("/character/{char_id}")
def character(char_id: str, limit: int = Query(8, ge=1, le=20)):
    return vj.for_character(char_id, limit)
