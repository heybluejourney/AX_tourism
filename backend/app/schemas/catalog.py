"""API 응답 형태. 문구는 {ko, zh, en} 묶음으로 내보낸다."""
from pydantic import BaseModel


class I18nText(BaseModel):
    ko: str
    zh: str
    en: str


class ProgramOut(BaseModel):
    id: str
    name: I18nText
    price_krw: int
    duration_min: int
    sub: str = ""  # 세부 항목 (app/common/taxonomy.py)
    recovery_days: int = 0  # 수술 회복 일수
    step: str = ""  # consult / aftercare


class BusinessOut(BaseModel):
    id: str
    category: str
    subtype: str
    tier: str | None
    area: str
    lat: float
    lng: float
    name: I18nText
    description: I18nText
    is_demo: bool
    is_new: bool = False
    image: str = ""  # 업체 대표 사진 /media/... (업체 종류에 맞춘 시연용 이미지)
    programs: list[ProgramOut]


class NearbyOut(BaseModel):
    business: BusinessOut
    distance_m: int
    walk_min: int


class PackageItemOut(BaseModel):
    day: int
    program: ProgramOut
    business_id: str
    business_category: str
    business_name: I18nText
    lat: float
    lng: float


class PackageOut(BaseModel):
    id: str
    theme: str
    market: str
    # 홈에서 처음 보여 줄 언어: 중화권판은 간체, 동남아권판은 영문
    default_lang: str
    days: int
    title: I18nText
    summary: I18nText
    total_price_krw: int
    is_demo: bool
    images: list[str] = []  # 이미지 주소 (/media/...), 첫 장이 대표
    items: list[PackageItemOut]
