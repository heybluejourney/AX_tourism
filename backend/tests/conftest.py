import os
import tempfile
from pathlib import Path

# 테스트는 실제 database/app.db 대신 임시 DB 파일을 쓴다. (app 을 불러오기 전에 정해야 함)
os.environ["DATABASE_PATH"] = str(Path(tempfile.mkdtemp()) / "test.db")
