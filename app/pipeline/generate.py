"""3단계 생성: 공통 데이터로 채널별 중국어 초안을 만든다.

- demo: API 키 없이 정해진 틀로 만든다. 화면에 '시연 모드'로 표시한다.
- 실제 AI: 팀이 API를 정하면 call_ai() 를 채운다. 키는 config.AI_API_KEY 에서만 읽는다.
"""
from app import config
from app.pipeline.channels import CHANNELS


def generate(data: dict, channel: str) -> tuple[str, str]:
    """(초안, 만든 주체)를 돌려준다."""
    if channel not in CHANNELS:
        raise ValueError(f"알 수 없는 채널: {channel}")
    if config.AI_PROVIDER == "demo":
        return _demo(data, channel), "demo"
    return call_ai(data, channel), config.AI_PROVIDER


def call_ai(data: dict, channel: str) -> str:
    # TODO(개발): 팀이 쓸 AI API를 정하면 여기서 호출한다. 프롬프트에 CHANNELS[channel]["guide"]를 넣는다.
    raise NotImplementedError("AI API가 아직 정해지지 않았어요. .env 에서 AI_PROVIDER=demo 로 두세요.")


def _demo(d: dict, channel: str) -> str:
    name = d.get("name_zh") or d.get("name_ko", "")
    price = f"{d['price_krw']:,}韩元" if d.get("price_krw") is not None else "价格待确认"
    points = "；".join(d.get("selling_points", []))
    if channel == "detail_page":
        return (
            f"【商品名】{name}\n【品牌】{d.get('business_name', '')}\n【价格】{price}\n"
            f"【规格】{d.get('volume', '')}\n【成分】{d.get('ingredients', '')}\n"
            f"【保存方法】{d.get('storage', '') or '待确认'}\n【特点】{points}"
        )
    return f"来济州一定要试试 {name}！{points}。规格 {d.get('volume', '')}，价格 {price}。"
