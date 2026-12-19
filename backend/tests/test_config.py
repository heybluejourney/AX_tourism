"""윈도우에서 한글이 ANSI(cp949)로 저장된 .env 도 서버가 읽을 수 있어야 한다."""
import os

import pytest

from app.core.config import load_env_file


@pytest.mark.parametrize("content", [
    "# 한글 설명\nAX_TEST_KEY=abc123\n".encode("utf-8"),
    "\ufeff# 한글 설명\nAX_TEST_KEY=abc123\n".encode("utf-8"),               # BOM 붙은 UTF-8
    "# 한글 설명\nAX_TEST_KEY=abc123\n".encode("cp949"),                     # 메모장 ANSI
    "# 한글 설명\n".encode("utf-8") + "# 여기에_받은_키\n".encode("cp949") + b"AX_TEST_KEY=abc123\n",  # 섞임
])
def test_env_file_in_any_korean_encoding(tmp_path, monkeypatch, content):
    monkeypatch.delenv("AX_TEST_KEY", raising=False)
    f = tmp_path / ".env"
    f.write_bytes(content)
    load_env_file(f)
    assert os.environ.get("AX_TEST_KEY") == "abc123"
    monkeypatch.delenv("AX_TEST_KEY", raising=False)


def test_missing_env_file_is_fine(tmp_path):
    load_env_file(tmp_path / "none.env")
