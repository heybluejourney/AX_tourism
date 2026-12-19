"""업체 입점(4번 탭) 요청·응답 형태."""
from pydantic import BaseModel, Field

CATEGORIES = ("medical", "beauty", "healing", "wellness")
CHANNELS = ("platform", "xiaohongshu", "dianping")


class DiagnosisIn(BaseModel):
    category: str
    answers: dict[str, str] = {}


class ProgramIn(BaseModel):
    name_ko: str = ""
    price_krw: int | None = None
    duration_min: int | None = None


class ApplicationIn(BaseModel):
    diagnosis: dict | None = None  # {"category", "answers"} 또는 evaluate 결과
    name_ko: str = ""
    name_zh: str = ""
    name_en: str = ""
    category: str = ""
    area: str = ""
    address: str = ""
    description_ko: str = ""
    goal: str = ""
    programs: list[ProgramIn] = []
    consent: bool = False


class ProgramTranslation(BaseModel):
    index: int = Field(description="입력된 프로그램 순서 (0부터)")
    name_zh: str = Field(description="프로그램명 중국어(간체)")
    name_en: str = Field(default="", description="프로그램명 영어 (플랫폼 채널만, 나머지는 빈 문자열)")
    name_ko_back: str = Field(description="name_zh 의 한국어 뜻")


class ContentDraft(BaseModel):
    """AI(또는 가짜 생성기)가 채우는 부분. 가격·주소·숫자는 서버가 따로 붙인다."""

    strategy_ko: str = Field(description="이 콘텐츠의 홍보 포인트 (한국어 한두 문장)")
    name_zh: str = Field(description="업체명 중국어(간체). 사장님이 준 중국어 상호가 있으면 그대로")
    name_en: str = Field(default="", description="업체명 영어. 사장님이 준 영문 상호가 있으면 그대로")
    title_zh: str = Field(description="제목 중국어(간체). 숫자·가격 금지")
    title_ko: str = Field(description="title_zh 의 한국어 뜻")
    body_zh: str = Field(description="본문 중국어(간체). 숫자·가격·주소 금지")
    body_ko: str = Field(description="body_zh 전체의 한국어 뜻 (역번역)")
    body_en: str = Field(default="", description="플랫폼 채널만: 같은 내용의 영어 소개. 나머지는 빈 문자열")
    hashtags_zh: list[str] = Field(default=[], description="샤오홍슈만: 해시태그 3~8개, # 없이")
    hashtags_ko: list[str] = Field(default=[], description="hashtags_zh 와 같은 순서의 한국어 뜻")
    programs: list[ProgramTranslation] = Field(default=[], description="입력된 프로그램 전부의 번역")


class ContentEdit(BaseModel):
    """S09 점주 수정. 보낸 칸만 바뀐다."""

    name_zh: str | None = None
    name_en: str | None = None
    title_zh: str | None = None
    title_ko: str | None = None
    body_zh: str | None = None
    body_ko: str | None = None
    body_en: str | None = None
    hashtags_zh: list[str] | None = None
    programs: list[ProgramTranslation] | None = None


class ApproveIn(BaseModel):
    confirm_review: bool = False
