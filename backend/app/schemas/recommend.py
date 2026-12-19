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
    purpose: str = "rest"
    budget_krw: int = Field(default=300000, ge=0)
    days: int = Field(default=2, ge=1, le=30)
    companion: str = "solo"
    # slow: 맞춤 패키지 하루 일정을 줄인다 (무드 체크에서 많이 지친 사람). normal: 기존대로
    pace: str = "normal"
    # 무드 체크 캐릭터 (sumbi·camellia·gyul·halla·dol). AI가 추천 이유를 그 캐릭터에 어울리게 쓴다
    persona: str = ""
    lang: str = "zh-CN"  # zh-CN / en / ko (ko 는 입점 업체가 방문객 화면을 한국어로 볼 때)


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


class RecommendOut(BaseModel):
    results: list[RecResult]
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
