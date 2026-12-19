"""DB 모델을 API 응답 형태로 바꾼다."""
from app.common.taxonomy import business_image
from app.models.catalog import Business, Package, Program
from app.schemas.catalog import BusinessOut, I18nText, PackageItemOut, PackageOut, ProgramOut

MARKET_LANG = {"greater_china": "zh-CN", "southeast_asia": "en"}
MEDIA_URL = "/media/"  # database/image 를 보여 주는 주소 (app/main.py)


def media_url(name: str) -> str:
    return MEDIA_URL + name


def _text(obj, field: str) -> I18nText:
    return I18nText(ko=getattr(obj, f"{field}_ko"), zh=getattr(obj, f"{field}_zh"), en=getattr(obj, f"{field}_en"))


def program_out(p: Program) -> ProgramOut:
    return ProgramOut(id=p.id, name=_text(p, "name"), price_krw=p.price_krw, duration_min=p.duration_min,
                      sub=p.sub or "", recovery_days=p.recovery_days or 0, step=p.step or "")


def business_out(b: Business) -> BusinessOut:
    return BusinessOut(
        id=b.id, category=b.category, subtype=b.subtype, tier=b.tier, area=b.area, lat=b.lat, lng=b.lng,
        name=_text(b, "name"), description=_text(b, "description"), is_demo=b.is_demo, is_new=b.is_new,
        image=business_image(b.id, b.category, b.subtype),
        programs=[program_out(p) for p in b.programs],
    )


def package_out(pkg: Package) -> PackageOut:
    items = [
        PackageItemOut(
            day=i.day, program=program_out(i.program),
            business_id=i.program.business.id, business_category=i.program.business.category,
            business_name=_text(i.program.business, "name"),
            lat=i.program.business.lat, lng=i.program.business.lng,
        )
        for i in pkg.items
    ]
    return PackageOut(
        id=pkg.id, theme=pkg.theme, market=pkg.market, default_lang=MARKET_LANG.get(pkg.market, "en"),
        days=pkg.days, title=_text(pkg, "title"), summary=_text(pkg, "summary"),
        total_price_krw=sum(i.program.price_krw for i in items), is_demo=pkg.is_demo,
        images=[media_url(n) for n in (pkg.images or "").split(",") if n], items=items,
    )
