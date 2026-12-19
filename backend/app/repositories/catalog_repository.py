"""업체·패키지 조회."""
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models.catalog import Business, Package, PackageItem, Program


def list_businesses(db: Session, category: str | None = None) -> list[Business]:
    stmt = select(Business).options(selectinload(Business.programs)).order_by(Business.id)
    if category:
        stmt = stmt.where(Business.category == category)
    return list(db.scalars(stmt))


def get_business(db: Session, business_id: str) -> Business | None:
    return db.get(Business, business_id, options=[selectinload(Business.programs)])


_PACKAGE_LOAD = selectinload(Package.items).selectinload(PackageItem.program).selectinload(Program.business)


def list_packages(db: Session, market: str | None = None, theme: str | None = None) -> list[Package]:
    stmt = select(Package).options(_PACKAGE_LOAD).order_by(Package.id)
    if market:
        stmt = stmt.where(Package.market == market)
    if theme:
        stmt = stmt.where(Package.theme == theme)
    return list(db.scalars(stmt))


def get_package(db: Session, package_id: str) -> Package | None:
    return db.get(Package, package_id, options=[_PACKAGE_LOAD])
