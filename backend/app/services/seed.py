"""database/seed/*.json 을 읽어 DB를 새로 만든다.

backend 폴더에서 직접 실행: python -m app.services.seed
서버를 켤 때 DB가 비어 있거나 seed 파일이 바뀌었으면 자동으로 실행된다.
"""
import hashlib
import json

from sqlalchemy import String, select
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import SEED_DIR, Base, SessionLocal, engine
import app.models  # noqa: F401  (모든 테이블 등록)
from app.models.catalog import Business, Package, PackageItem, Program


SEED_FILES = ("businesses.json", "packages.json")
# 카탈로그 테이블 모양을 바꾸면 올린다. 그러면 기존 app.db 도 서버 시작 때 새 모양으로 다시 만들어진다.
CATALOG_SCHEMA_VERSION = "5"  # 2: is_new, 3: lat/lng, 4: programs.sub/recovery_days/step/light, 5: packages.images


class SeedInfo(Base):
    """마지막으로 넣은 seed 파일의 지문. 파일이 바뀌면 DB를 다시 만든다."""

    __tablename__ = "seed_info"

    key: Mapped[str] = mapped_column(String, primary_key=True)
    value: Mapped[str] = mapped_column(String)


def _seed_hash() -> str:
    h = hashlib.sha256(CATALOG_SCHEMA_VERSION.encode())
    for name in SEED_FILES:
        h.update((SEED_DIR / name).read_bytes())
    return h.hexdigest()


def _load(name: str) -> dict:
    return json.loads((SEED_DIR / name).read_text(encoding="utf-8"))


def reset_and_seed() -> tuple[int, int]:
    """테이블을 지우고 seed 파일 내용으로 다시 채운다. (업체 수, 패키지 수)를 돌려준다."""
    # 카탈로그 테이블만 다시 만든다. 입점 신청(applications·contents)은 지우지 않는다.
    catalog_tables = [Base.metadata.tables[n] for n in ("package_items", "packages", "programs", "businesses", "seed_info")]
    Base.metadata.drop_all(engine, tables=catalog_tables)
    Base.metadata.create_all(engine)

    businesses = _load("businesses.json")["businesses"]
    packages = _load("packages.json")["packages"]

    with SessionLocal() as db:
        for b in businesses:
            db.add(Business(
                id=b["id"], category=b["category"], subtype=b["subtype"], tier=b.get("tier"),
                area=b["area"], lat=b["lat"], lng=b["lng"],
                name_ko=b["name"]["ko"], name_zh=b["name"]["zh"], name_en=b["name"]["en"],
                description_ko=b["description"]["ko"], description_zh=b["description"]["zh"],
                description_en=b["description"]["en"],
                programs=[
                    Program(
                        id=p["id"], name_ko=p["name"]["ko"], name_zh=p["name"]["zh"], name_en=p["name"]["en"],
                        price_krw=p["price_krw"], duration_min=p["duration_min"],
                        sub=p["sub"], recovery_days=p.get("recovery_days", 0), step=p.get("step", ""),
                        light=p.get("light", False),
                    )
                    for p in b["programs"]
                ],
            ))
        db.flush()
        for p in packages:
            db.add(Package(
                id=p["id"], theme=p["theme"], market=p["market"], days=p["days"],
                title_ko=p["title"]["ko"], title_zh=p["title"]["zh"], title_en=p["title"]["en"],
                summary_ko=p["summary"]["ko"], summary_zh=p["summary"]["zh"], summary_en=p["summary"]["en"],
                images=",".join(p.get("images", [])),
                items=[
                    PackageItem(program_id=item["program_id"], day=item["day"], position=i)
                    for i, item in enumerate(p["items"])
                ],
            ))
        db.add(SeedInfo(key="seed_hash", value=_seed_hash()))
        db.commit()

        # 4번 탭에서 이미 승인된 입점 업체를 2번 탭에 다시 올린다.
        from app.services.onboarding_service import republish_all

        republish_all(db)
    return len(businesses), len(packages)


def seed_if_needed() -> None:
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        saved = db.get(SeedInfo, "seed_hash")
        has_data = db.scalar(select(Business.id).limit(1)) is not None
        if has_data and saved is not None and saved.value == _seed_hash():
            return
    reset_and_seed()


if __name__ == "__main__":
    n_biz, n_pkg = reset_and_seed()
    print(f"가상 업체 {n_biz}곳, 패키지 {n_pkg}종을 넣었습니다.")
