"""콘텐츠 생성기 선택. GEMINI_API_KEY 가 있으면 Gemini, 없으면 가짜 생성기."""
from app.core.config import get_settings


class AIError(Exception):
    """AI 호출 실패. retryable 이면 잠시 뒤 다시 시도할 수 있다 (예: 429)."""

    def __init__(self, message: str, retryable: bool = False):
        super().__init__(message)
        self.retryable = retryable


def get_generator():
    settings = get_settings()
    if settings.ai_mode == "gemini":
        from app.services.generators.gemini import GeminiGenerator

        return GeminiGenerator(api_key=settings.gemini_api_key, model=settings.gemini_model)
    from app.services.generators.fake import FakeGenerator

    return FakeGenerator()
