"""가상 업체·프로그램·패키지 테이블. 문구는 한국어(ko)·간체(zh)·영문(en)을 함께 둔다."""
from sqlalchemy import Boolean, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Business(Base):
    __tablename__ = "businesses"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    category: Mapped[str] = mapped_column(String, index=True)  # medical / beauty / healing / wellness
    subtype: Mapped[str] = mapped_column(String)  # plastic_surgery, dermatology, clinic, spa ...
    tier: Mapped[str | None] = mapped_column(String, nullable=True)  # 병원만: premium / standard / budget
    area: Mapped[str] = mapped_column(String)
    # 가상 위치 (신제주 안에 임의로 찍은 점, 실제 업체 위치 아님)
    lat: Mapped[float] = mapped_column(Float)
    lng: Mapped[float] = mapped_column(Float)
    name_ko: Mapped[str] = mapped_column(String)
    name_zh: Mapped[str] = mapped_column(String)
    name_en: Mapped[str] = mapped_column(String)
    description_ko: Mapped[str] = mapped_column(Text)
    description_zh: Mapped[str] = mapped_column(Text)
    description_en: Mapped[str] = mapped_column(Text)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=True)
    # 4번 탭에서 입점 승인된 업체 (2번 탭에 "신규 입점(시연)"으로 표시)
    is_new: Mapped[bool] = mapped_column(Boolean, default=False)

    programs: Mapped[list["Program"]] = relationship(
        back_populates="business", order_by="Program.id", cascade="all, delete-orphan"
    )


class Program(Base):
    __tablename__ = "programs"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    business_id: Mapped[str] = mapped_column(ForeignKey("businesses.id"), index=True)
    name_ko: Mapped[str] = mapped_column(String)
    name_zh: Mapped[str] = mapped_column(String)
    name_en: Mapped[str] = mapped_column(String)
    price_krw: Mapped[int] = mapped_column(Integer)
    duration_min: Mapped[int] = mapped_column(Integer)
    # 세부 항목 (app/common/taxonomy.py): procedure·surgery·checkup / cosmetics… / craft·cooking / yoga…
    sub: Mapped[str] = mapped_column(String, default="")
    # 수술: 수술 뒤 회복 일수 (시연용 예시 값)
    recovery_days: Mapped[int] = mapped_column(Integer, default=0)
    # consult(상담) / aftercare(수술 후 경과 확인, 수술비 포함) / "" (그 밖)
    step: Mapped[str] = mapped_column(String, default="")
    # 수술 회복 기간에 넣을 수 있는 가벼운 일정 (명상·다도·공예 클래스 등)
    light: Mapped[bool] = mapped_column(Boolean, default=False)

    business: Mapped[Business] = relationship(back_populates="programs")


class Package(Base):
    __tablename__ = "packages"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    theme: Mapped[str] = mapped_column(String)  # medical / beauty / healing / wellness
    market: Mapped[str] = mapped_column(String, index=True)  # greater_china(간체) / southeast_asia(영문)
    days: Mapped[int] = mapped_column(Integer)
    title_ko: Mapped[str] = mapped_column(String)
    title_zh: Mapped[str] = mapped_column(String)
    title_en: Mapped[str] = mapped_column(String)
    summary_ko: Mapped[str] = mapped_column(Text)
    summary_zh: Mapped[str] = mapped_column(Text)
    summary_en: Mapped[str] = mapped_column(Text)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=True)
    # database/image 의 파일 이름들 (쉼표로 구분, 첫 장이 대표 이미지)
    images: Mapped[str] = mapped_column(Text, default="")

    items: Mapped[list["PackageItem"]] = relationship(
        back_populates="package", order_by="(PackageItem.day, PackageItem.position)",
        cascade="all, delete-orphan",
    )


class PackageItem(Base):
    __tablename__ = "package_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    package_id: Mapped[str] = mapped_column(ForeignKey("packages.id"), index=True)
    program_id: Mapped[str] = mapped_column(ForeignKey("programs.id"))
    day: Mapped[int] = mapped_column(Integer)
    position: Mapped[int] = mapped_column(Integer)

    package: Mapped[Package] = relationship(back_populates="items")
    program: Mapped[Program] = relationship()
