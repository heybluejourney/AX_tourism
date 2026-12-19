"""환경 설정. 저장소 맨 위 .env 를 읽어 온다 (.env 는 커밋하지 않는다)."""
import io
import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

# backend/app/core/config.py → 저장소 루트
ROOT_DIR = Path(__file__).resolve().parents[3]
FRONTEND_DIR = ROOT_DIR / "frontend"


def load_env_file(path: Path) -> None:
    """.env 를 읽는다. 윈도우 메모장·PowerShell 이 한글을 ANSI(cp949)로 저장해도 서버가 멈추지 않게 한다.

    UTF-8 → cp949 순으로 읽어 보고, 둘 다 안 되면 깨진 글자만 바꿔서 읽는다 (키 값은 영문·숫자라 영향 없음).
    """
    if not path.exists():
        return
    raw = path.read_bytes()
    for enc in ("utf-8-sig", "cp949"):
        try:
            text = raw.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    else:
        text = raw.decode("utf-8", errors="replace")
    load_dotenv(stream=io.StringIO(text))


load_env_file(ROOT_DIR / ".env")


@dataclass(frozen=True)
class Settings:
    gemini_api_key: str
    gemini_model: str

    @property
    def ai_mode(self) -> str:
        """키가 있으면 실제 Gemini, 없으면 가짜 응답."""
        return "gemini" if self.gemini_api_key else "mock"


def get_settings() -> Settings:
    return Settings(
        gemini_api_key=os.getenv("GEMINI_API_KEY", "").strip(),
        gemini_model=os.getenv("GEMINI_MODEL", "").strip() or "gemini-2.5-flash",
    )
