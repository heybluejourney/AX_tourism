"""서버 시작점.

backend 폴더에서 실행:
    uvicorn app.main:app --reload
브라우저에서 http://localhost:8000 을 열면 frontend 화면이 보인다.
"""
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from app.core.config import FRONTEND_DIR
from app.routers import health

app = FastAPI(title="제주 웰니스 의료관광 플랫폼 (시연용)")

app.include_router(health.router)

# API 라우터를 먼저 등록하고, 나머지 주소는 frontend 정적 파일로 보낸다.
app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")
