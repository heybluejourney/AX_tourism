"""업체 입점(4번 탭) 테이블: 입점 신청서와 채널별 콘텐츠."""
from datetime import datetime

from sqlalchemy import JSON, Boolean, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Application(Base):
    """S06 자가진단 + S07 정보 입력. 사장님이 승인한 값만 '사실'로 쓴다."""

    __tablename__ = "applications"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    status: Mapped[str] = mapped_column(String, default="draft")  # draft / approved
    facts_version: Mapped[int] = mapped_column(Integer, default=1)

    # S06 자가진단: {"answers": {질문id: yes/no/unknown}, "score": 0~100}
    diagnosis: Mapped[dict] = mapped_column(JSON, default=dict)

    # S07 정보 입력 (한국어 원문 A)
    name_ko: Mapped[str] = mapped_column(String, default="")
    name_zh: Mapped[str] = mapped_column(String, default="")  # 선택: 사장님이 아는 중국어 상호
    name_en: Mapped[str] = mapped_column(String, default="")  # 선택: 영문 상호
    category: Mapped[str] = mapped_column(String, default="")  # medical / beauty / healing / wellness
    area: Mapped[str] = mapped_column(String, default="")
    address: Mapped[str] = mapped_column(String, default="")
    description_ko: Mapped[str] = mapped_column(Text, default="")
    goal: Mapped[str] = mapped_column(String, default="")  # visit / booking / awareness
    programs: Mapped[list] = mapped_column(JSON, default=list)  # [{name_ko, price_krw, duration_min}]
    consent: Mapped[bool] = mapped_column(Boolean, default=False)  # 사실 확인 + 플랫폼 게시 동의

    approved_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now)

    contents: Mapped[list["Content"]] = relationship(
        back_populates="application", cascade="all, delete-orphan", order_by="Content.id"
    )


class Content(Base):
    """S08 변환 결과(A′)와 S09 검토 상태. channel: platform / xiaohongshu / dianping"""

    __tablename__ = "contents"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    application_id: Mapped[int] = mapped_column(ForeignKey("applications.id"), index=True)
    channel: Mapped[str] = mapped_column(String)
    facts_version: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String, default="draft")  # draft / approved
    generator: Mapped[str] = mapped_column(String)
    draft: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now)
    approved_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    application: Mapped[Application] = relationship(back_populates="contents")
