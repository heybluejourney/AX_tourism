"""공통 데이터: 업체가 한 번 입력하면 모든 채널이 이 값을 원본으로 쓴다."""
from pydantic import BaseModel, Field


class ProductIn(BaseModel):
    business_name: str = Field("", description="업체명")
    name_ko: str = Field("", description="상품명(한국어)")
    name_zh: str = Field("", description="상품명(중국어). 비우면 '확인 필요'로 표시")
    category: str = Field("", description="식음료 | 뷰티")
    price_krw: int | None = Field(None, description="판매가(원)")
    volume: str = Field("", description="용량. 예: 500ml, 30g")
    ingredients: str = Field("", description="원재료·성분")
    storage: str = Field("", description="보관 방법")
    selling_points: list[str] = Field(default_factory=list, description="업체가 확인한 특징")
    is_demo: bool = Field(False, description="시연용 가상 데이터 여부")


class Issue(BaseModel):
    level: str  # 확인 필요 | 막힘
    message: str


class Draft(BaseModel):
    id: int | None = None
    product_id: int
    product_version: int
    channel: str
    text: str
    generated_by: str  # "demo" 또는 실제 AI 이름. 사람이 쓴 값과 구분한다
    status: str
    issues: list[Issue] = Field(default_factory=list)
    approved: bool = False
