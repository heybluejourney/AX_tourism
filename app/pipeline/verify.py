"""4단계 코드 대조: AI 초안을 원본과 코드로 비교한다. AI에게 다시 묻지 않는다.

상태 판정
- 막힘: 금지 표현이 있음 → 승인할 수 없음
- 확인 필요: 원본 수치가 빠졌거나, 원본에 없는 수치가 생겼거나, 입력이 비었음
- 통과: 위 문제가 없음 (그래도 사람이 승인해야 게시)
"""
import json
import re

from app.config import DATA_DIR, STATUS_BLOCKED, STATUS_CHECK, STATUS_PASS
from app.pipeline.channels import CHANNELS
from app.schemas import Issue

NUM = re.compile(r"\d[\d,]*(?:\.\d+)?")


def _numbers(text: str) -> set[str]:
    return {m.replace(",", "") for m in NUM.findall(text or "")}


def load_banned() -> list[str]:
    path = DATA_DIR / "rules" / "banned_phrases.json"
    return json.loads(path.read_text(encoding="utf-8"))["phrases"]


def source_numbers(data: dict) -> set[str]:
    nums = set()
    if data.get("price_krw") is not None:
        nums.add(str(data["price_krw"]))
    for key in ("volume", "ingredients", "storage", "name_zh", "name_ko", "business_name"):
        nums |= _numbers(data.get(key, ""))
    for s in data.get("selling_points", []):
        nums |= _numbers(s)
    return nums


def verify(data: dict, text: str, channel: str, banned: list[str] | None = None) -> list[Issue]:
    issues: list[Issue] = []
    banned = load_banned() if banned is None else banned
    for phrase in banned:
        if phrase in text:
            issues.append(Issue(level=STATUS_BLOCKED, message=f"금지 표현 '{phrase}'이(가) 있어요."))

    src = source_numbers(data)
    out = _numbers(text)
    if data.get("price_krw") is not None and str(data["price_krw"]) not in out:
        issues.append(Issue(level=STATUS_CHECK, message=f"원본 가격 {data['price_krw']:,}원이 초안에 없어요."))
    for n in sorted(out - src):
        issues.append(Issue(level=STATUS_CHECK, message=f"원본에 없는 수치 '{n}'이(가) 생겼어요."))

    limit = CHANNELS[channel]["max_chars"]
    if len(text) > limit:
        issues.append(Issue(level=STATUS_CHECK, message=f"{limit}자를 넘었어요({len(text)}자)."))
    return issues


def status_of(issues: list[Issue]) -> str:
    levels = {i.level for i in issues}
    if STATUS_BLOCKED in levels:
        return STATUS_BLOCKED
    if STATUS_CHECK in levels:
        return STATUS_CHECK
    return STATUS_PASS
