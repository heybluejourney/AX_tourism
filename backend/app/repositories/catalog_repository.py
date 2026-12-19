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


def nearby(db: Session, business: Business, max_walk_min: int = 15) -> list[tuple[Business, int, int]]:
    """도보 max_walk_min 분 안의 다른 업체 (가까운 순). (업체, 거리 m, 도보 분)"""
    from app.common.geo import distance_m, walk_min

    out = []
    for b in list_businesses(db):
        if b.id == business.id:
            continue
        d = distance_m(business.lat, business.lng, b.lat, b.lng)
        if walk_min(d) <= max_walk_min:
            out.append((b, d, walk_min(d)))
    return sorted(out, key=lambda x: x[1])
