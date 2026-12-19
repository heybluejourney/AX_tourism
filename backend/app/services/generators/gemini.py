"""Gemini 생성기 (Google AI Studio). 사장님이 승인한 사실만 넘기고, 가격·주소는 넘기지 않는다.

키는 .env 의 GEMINI_API_KEY 로만 받는다.
"""
import json
import time

from app.schemas.onboarding import ContentDraft
from app.services.generators import AIError

RETRY_WAITS = (2, 5)  # 초. 무료 한도(429)를 우회하지 않고 짧게 두 번만 다시 시도한다.

COMMON = """아래는 제주 업체 사장님이 승인한 사실이다. 이 사실만 쓴다.
{facts}

반드시 지킬 것:
- 가격, 금액, 영업시간, 주소, 전화번호 등 숫자를 제목·본문·해시태그에 쓰지 않는다. 시스템이 따로 붙인다.
- 사실에 없는 정보(예약, 결제 수단, 중국어 응대, 주차, 수상, 인증)를 지어내지 않는다.
  다만 confirmed 목록에 있는 항목(booking=예약 방법 있음, payment=알리페이·위챗페이 등 결제, language=중국어·영어 응대)은 써도 된다.
- 손님 후기처럼 쓰지 않는다 (亲测, 我去了, 强烈推荐, 好评, 探店 금지). 업체가 직접 소개하는 말투.
- 순위·인기·최상급 주장 금지 (第一, 最好, 网红, 爆款, 必去, 排队 등).
- 효능·치료 효과를 보장하지 않는다 (治愈, 根治, 保证效果, 无副作用, 100% 등 금지).
- 업종이 medical(의료)이면 의료광고 규정을 지킨다: 치료 전후 비교, 할인·특가·무료 이벤트, 환자 후기, 다른 병원과 비교, 안전·무통 보장을 쓰지 않는다. 진료 내용을 사실대로만 소개한다.
- name_zh 가 주어졌으면 그대로 쓰고, 비어 있으면 자연스러운 중국어 상호 후보를 만든다. name_en 도 같다.
- programs 는 입력된 프로그램 전부를 index 순서대로 번역한다. name_ko_back 에는 name_zh 의 한국어 뜻을 쓴다.
- body_ko 는 body_zh 를 한국어로 다시 옮긴 뜻이다 (사장님 확인용 역번역).
"""

CHANNEL = {
    "platform": """너는 제주 웰니스 의료관광 플랫폼의 입점 업체 소개를 만드는 담당자다.
이 소개는 플랫폼 방문객 화면에 중국어(간체)와 영어로 함께 보인다.
할 일: title_zh 는 업종+대표 프로그램을 담은 한 줄(20자 이내). body_zh 는 약 60~150자 소개.
body_en 은 같은 내용의 영어 소개. programs 의 name_en 도 채운다. hashtags 는 빈 목록.""",
    "xiaohongshu": """너는 제주 업체의 샤오홍슈(小红书) 계정 노트(笔记)를 만드는 담당자다.
샤오홍슈는 중국인 여행객이 여행 전에 갈 곳을 찾는 곳이다.
할 일: title_zh 20자 이내 (지역+업종+특징). body_zh 약 150~500자, 끝에 "本笔记为商家发布的信息。".
hashtags_zh 3~8개(# 없이), hashtags_ko 에 같은 순서의 뜻. body_en 과 programs 의 name_en 은 빈 문자열.""",
    "dianping": """너는 제주 업체의 따종디엔핑(大众点评) 공식 매장정보(商户信息)를 만드는 담당자다.
따종디엔핑은 방문 직전에 정보를 확인하는 곳이다. 소비자 리뷰가 아니다.
할 일: title_zh 는 "중국어 상호｜济州+업종". body_zh 약 100~180자, 업종·실제 특징·대표 프로그램 중심.
hashtags 는 빈 목록. body_en 과 programs 의 name_en 은 빈 문자열.""",
}


class GeminiGenerator:
    def __init__(self, api_key: str, model: str, client=None):
        if client is None:
            if not api_key:
                raise AIError("GEMINI_API_KEY 가 설정되지 않았습니다.")
            from google import genai

            client = genai.Client(api_key=api_key)
        self.client = client
        self.model = model
        self.name = f"gemini:{model}"

    def _prompt(self, channel: str, facts: dict) -> str:
        safe = {
            "name_ko": facts["name_ko"], "name_zh": facts["name_zh"], "name_en": facts["name_en"],
            "category": facts["category"], "area": facts["area"], "description_ko": facts["description_ko"],
            "goal": facts["goal"], "confirmed": sorted(facts["confirmed"]),
            # 가격·소요 시간은 넘기지 않는다
            "programs": [{"index": i, "name_ko": p["name_ko"]} for i, p in enumerate(facts["programs"])],
        }
        return CHANNEL[channel] + "\n\n" + COMMON.format(facts=json.dumps(safe, ensure_ascii=False, indent=2))

    def _call(self, prompt: str) -> ContentDraft:
        from google.genai import errors, types

        try:
            response = self.client.models.generate_content(
                model=self.model,
                contents=[prompt],
                config=types.GenerateContentConfig(
                    response_mime_type="application/json", response_schema=ContentDraft, temperature=0.3,
                ),
            )
        except errors.APIError as e:
            raise AIError(f"Gemini 오류 {e.code}: {e.message}", retryable=e.code in (429, 503))
        result = response.parsed
        if isinstance(result, ContentDraft):
            return result
        try:
            return ContentDraft.model_validate_json(response.text or "")
        except ValueError as e:
            raise AIError(f"Gemini 응답을 해석할 수 없습니다: {e}")

    def generate(self, channel: str, facts: dict) -> ContentDraft:
        prompt = self._prompt(channel, facts)
        waits = list(RETRY_WAITS)
        while True:
            try:
                return self._call(prompt)
            except AIError as e:
                if not (e.retryable and waits):
                    raise
                time.sleep(waits.pop(0))
