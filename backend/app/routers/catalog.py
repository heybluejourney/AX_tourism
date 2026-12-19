"""가상 업체·패키지 조회 API."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.repositories import catalog_repository as repo
from app.schemas.catalog import BusinessOut, NearbyOut, PackageOut
from app.services.catalog_service import business_out, package_out

router = APIRouter(prefix="/api", tags=["catalog"])


@router.get("/businesses", response_model=list[BusinessOut])
def businesses(category: str | None = None, db: Session = Depends(get_db)):
    return [business_out(b) for b in repo.list_businesses(db, category)]


@router.get("/businesses/{business_id}", response_model=BusinessOut)
def business(business_id: str, db: Session = Depends(get_db)):
    b = repo.get_business(db, business_id)
    if b is None:
        raise HTTPException(status_code=404, detail="업체를 찾을 수 없습니다.")
    return business_out(b)


@router.get("/businesses/{business_id}/nearby", response_model=list[NearbyOut])
def business_nearby(business_id: str, minutes: int = 15, db: Session = Depends(get_db)):
    b = repo.get_business(db, business_id)
    if b is None:
        raise HTTPException(status_code=404, detail="업체를 찾을 수 없습니다.")
    minutes = max(1, min(minutes, 30))
    return [NearbyOut(business=business_out(x), distance_m=d, walk_min=w) for x, d, w in repo.nearby(db, b, minutes)]


@router.get("/packages", response_model=list[PackageOut])
def packages(market: str | None = None, theme: str | None = None, db: Session = Depends(get_db)):
    return [package_out(p) for p in repo.list_packages(db, market, theme)]


@router.get("/packages/{package_id}", response_model=PackageOut)
def package(package_id: str, db: Session = Depends(get_db)):
    p = repo.get_package(db, package_id)
    if p is None:
        raise HTTPException(status_code=404, detail="패키지를 찾을 수 없습니다.")
    return package_out(p)
