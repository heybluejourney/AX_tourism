"""3번 탭 AI 추천 API."""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.recommend import RecommendIn, RecommendOut
from app.services.recommend_service import recommend

router = APIRouter(prefix="/api", tags=["recommend"])


@router.post("/recommend", response_model=RecommendOut)
def post_recommend(body: RecommendIn, db: Session = Depends(get_db)):
    return recommend(db, body)
