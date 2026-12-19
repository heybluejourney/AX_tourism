"""서버 시작점.

backend 폴더에서 실행:
    uvicorn app.main:app --reload
브라우저에서 http://localhost:8000 을 열면 frontend 화면이 보인다.
"""
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from app.core.config import FRONTEND_DIR
from app.core.database import IMAGE_DIR
from app.routers import catalog, health, onboarding, recommend, visitjeju
from app.routers import wearable
from app.services.seed import seed_if_needed


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # DB가 비어 있거나 database/seed 파일이 바뀌었으면 가상 데이터를 다시 넣는다.
    seed_if_needed()
    yield


app = FastAPI(title="제주 웰니스 의료관광 플랫폼 (시연용)", lifespan=lifespan)


# [팀원 C] 화면 파일(html·js·css)은 브라우저가 옛 버전을 들고 있지 않게 매번 서버에 확인하게 한다.
# 고친 디자인이 새로고침만으로 바로 보이게 하려는 것. 사진(/media)은 그대로 캐시한다.
@app.middleware("http")
async def no_stale_frontend(request, call_next):
    response = await call_next(request)
    path = request.url.path
    if not path.startswith(("/api", "/media")) and (path == "/" or path.endswith((".html", ".js", ".css"))):
        response.headers["Cache-Control"] = "no-cache"
    return response

app.include_router(health.router)
app.include_router(catalog.router)
app.include_router(onboarding.router)
app.include_router(recommend.router)
app.include_router(visitjeju.router)  # 비짓제주 실제 장소 (database/visitjeju/visitjeju.json)
app.include_router(wearable.router)

# 패키지 이미지: database/image → /media/<파일 이름>
app.mount("/media", StaticFiles(directory=IMAGE_DIR, check_dir=False), name="media")
# API 라우터를 먼저 등록하고, 나머지 주소는 frontend 정적 파일로 보낸다.
app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")
