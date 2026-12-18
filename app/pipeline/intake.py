"""1단계 입력: 업체 입력을 공통 데이터로 정리하고 빠진 값을 찾는다. 빠진 값은 추측하지 않는다."""
from app.schemas import Issue, ProductIn

REQUIRED = {
    "business_name": "업체명",
    "name_ko": "상품명(한국어)",
    "price_krw": "판매가",
    "volume": "용량",
    "ingredients": "원재료·성분",
}


def normalize(p: ProductIn) -> dict:
    data = p.model_dump()
    for key, value in data.items():
        if isinstance(value, str):
            data[key] = value.strip()
    data["selling_points"] = [s.strip() for s in p.selling_points if s.strip()]
    return data


def missing_fields(data: dict) -> list[Issue]:
    issues = []
    for key, label in REQUIRED.items():
        if data.get(key) in (None, "", []):
            issues.append(Issue(level="확인 필요", message=f"{label}이(가) 비어 있어요. 업체에 확인해 주세요."))
    if not data.get("name_zh"):
        issues.append(Issue(level="확인 필요", message="중국어 상품명이 없어요. 번역안을 업체가 확인해야 해요."))
    return issues
