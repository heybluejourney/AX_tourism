"""환경 설정. 저장소 맨 위 .env 를 읽어 온다 (.env 는 커밋하지 않는다)."""
import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

# backend/app/core/config.py → 저장소 루트
ROOT_DIR = Path(__file__).resolve().parents[3]
FRONTEND_DIR = ROOT_DIR / "frontend"

load_dotenv(ROOT_DIR / ".env")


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
