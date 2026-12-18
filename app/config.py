"""설정값. 비밀값은 .env 에서만 읽는다."""
import os
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")

AI_PROVIDER = os.getenv("AI_PROVIDER", "demo")
AI_API_KEY = os.getenv("AI_API_KEY", "")  # 값을 로그나 화면에 내보내지 않는다
DB_PATH = ROOT / os.getenv("DB_PATH", "data/app.db")
DATA_DIR = ROOT / "data"

# 화면과 시연에서 같은 글자를 쓴다 (README 7번: 색만 쓰지 말고 글자도)
STATUS_PASS = "통과"
STATUS_CHECK = "확인 필요"
STATUS_BLOCKED = "막힘"
STATUS_OLD = "이전 버전"
