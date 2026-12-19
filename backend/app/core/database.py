"""SQLite 연결. DB 파일은 database/app.db (커밋하지 않음)."""
import os
from pathlib import Path

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.core.config import ROOT_DIR

DATABASE_DIR = ROOT_DIR / "database"
SEED_DIR = DATABASE_DIR / "seed"
# 테스트처럼 다른 DB 파일을 쓰고 싶을 때만 DATABASE_PATH 로 바꾼다.
DB_PATH = Path(os.getenv("DATABASE_PATH") or DATABASE_DIR / "app.db")

engine = create_engine(f"sqlite:///{DB_PATH}", connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
