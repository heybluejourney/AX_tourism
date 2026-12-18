"""핵심 흐름 한 번: 입력 → 공통 데이터 → 채널별 변환 → 코드 대조 → (사람 승인은 API에서)."""
from app.pipeline.channels import CHANNELS
from app.pipeline.generate import generate
from app.pipeline.intake import missing_fields
from app.pipeline.verify import status_of, verify


def make_drafts(product: dict, channels: list[str] | None = None) -> list[dict]:
    input_issues = missing_fields(product)
    drafts = []
    for ch in channels or list(CHANNELS):
        text, by = generate(product, ch)
        issues = input_issues + verify(product, text, ch)
        drafts.append({
            "product_id": product["id"],
            "product_version": product["version"],
            "channel": ch,
            "text": text,
            "generated_by": by,
            "status": status_of(issues),
            "issues": [i.model_dump() for i in issues],
        })
    return drafts
