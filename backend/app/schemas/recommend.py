"""3번 탭 AI 추천 요청·응답."""
from pydantic import BaseModel, Field

from app.schemas.catalog import I18nText, ProgramOut

PURPOSES = ("recovery", "rest", "beauty", "health")
COMPANIONS = ("solo", "couple", "group")


class RecommendIn(BaseModel):
    interests: list[str] = []  # medical / beauty / healing / wellness (여러 개)
    # 세부 항목 (app/common/taxonomy.py). 업종 안에서 고른 것만 쓰고, 안 고른 업종은 전체.
    # 수술(surgery)은 여기서 직접 골랐을 때만 추천한다.
    subs: list[str] = []
    # 거울 앞에서 고른 수술 부위 (eyelid / nose). 수술을 골랐을 때 같은 부위의 패키지를 먼저 보여 준다.
    surgery_kinds: list[str] = []
    purpose: str = "rest"
    budget_krw: int = Field(default=300000, ge=0)
    days: int = Field(default=2, ge=1, le=30)
    companion: str = "solo"
    lang: str = "zh-CN"  # zh-CN / en / ko (ko 는 입점 업체가 방문객 화면을 한국어로 볼 때)
    # 걸으며 보기 "제주 숲길에서 바다까지"(walk/index.html)에서 고른 활동: gotjawal / songi / geo / yoga / surf
    walk: list[str] = []


class RecItem(BaseModel):
    day: int
    program: ProgramOut
    business_id: str
    business_category: str
    business_name: I18nText
    is_new: bool = False
    lat: float
    lng: float
    walk_min_from_prev: int | None = None  # 같은 날 앞 일정에서 걸어서 몇 분 (첫 일정은 없음)


class RecResult(BaseModel):
    kind: str  # curated(미리 만든 패키지) / custom(주변 업체로 묶은 맞춤 패키지)
    id: str
    theme: str
    market: str | None = None
    title: I18nText
    days: int
    total_price_krw: int
    max_walk_min: int
    anchor_business_id: str | None = None
    items: list[RecItem]
    images: list[str] = []  # 미리 만든 패키지는 그 패키지 이미지, 맞춤·수술 일정은 세부 항목 대표 이미지
    reason: str
    reason_source: str  # ai / template


class RecCourse(BaseModel):
    """'제주 숲길에서 바다까지': 무료 자연 코스 (비짓제주 실제 장소, 가격·예약 없음). 고르기는 규칙, 이유는 AI."""
    id: str
    title: I18nText
    summary: I18nText
    photo: str = ""
    distance_km: float  # 신제주에서 첫 걷는 곳까지 (직선)
    climb: bool = False  # 오름 오르막이 있는지
    walk_match: list[str] = []  # 걸으며 고른 활동 중 이 코스와 이어지는 것
    places: list[dict]  # 걷는 곳(walk) → 근처에 들를 곳(stop), visitjeju_service.courses() 와 같은 모양
    reason: str
    reason_source: str  # ai / template


class RecommendOut(BaseModel):
    results: list[RecResult]
    courses: list[RecCourse] = []  # 무료 자연 코스 (패키지 결과가 없어도 나온다)
    suggestion: dict | None = None  # 맞는 결과가 없을 때: {"min_budget_krw": ..} 또는 {"min_days": ..}
    # 수술을 골랐는데 다른 결과만 나왔을 때: 수술 일정이 나오려면 필요한 {"min_days": .., "min_budget_krw": ..}
    surgery_hint: dict | None = None
    ai_mode: str


class AiReason(BaseModel):
    id: str = Field(description="결과 id 그대로")
    title_zh: str = Field(description="맞춤 패키지 이름 중국어(간체), 숫자 금지. 미리 만든 패키지는 빈 문자열")
    title_en: str = Field(description="맞춤 패키지 이름 영어, 숫자 금지. 미리 만든 패키지는 빈 문자열")
    reason: str = Field(description="추천 이유 2~3문장, 요청 언어로. 숫자·가격·효과 보장·의료 조언 금지")


class AiReasons(BaseModel):
    items: list[AiReason]
