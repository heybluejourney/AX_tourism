"""database/seed/*.json 을 읽어 DB를 새로 만든다.

backend 폴더에서 직접 실행: python -m app.services.seed
서버를 켤 때 DB가 비어 있으면 자동으로 한 번 실행된다.
"""
import json

from sqlalchemy import select

from app.core.database import SEED_DIR, Base, SessionLocal, engine
from app.models.catalog import Business, Package, PackageItem, Program


def _load(name: str) -> dict:
    return json.loads((SEED_DIR / name).read_text(encoding="utf-8"))


def reset_and_seed() -> tuple[int, int]:
    """테이블을 지우고 seed 파일 내용으로 다시 채운다. (업체 수, 패키지 수)를 돌려준다."""
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)

    businesses = _load("businesses.json")["businesses"]
    packages = _load("packages.json")["packages"]

    with SessionLocal() as db:
        for b in businesses:
            db.add(Business(
                id=b["id"], category=b["category"], subtype=b["subtype"], tier=b.get("tier"),
                area=b["area"],
                name_ko=b["name"]["ko"], name_zh=b["name"]["zh"], name_en=b["name"]["en"],
                description_ko=b["description"]["ko"], description_zh=b["description"]["zh"],
                description_en=b["description"]["en"],
                programs=[
                    Program(
                        id=p["id"], name_ko=p["name"]["ko"], name_zh=p["name"]["zh"], name_en=p["name"]["en"],
                        price_krw=p["price_krw"], duration_min=p["duration_min"],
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
                items=[
                    PackageItem(program_id=item["program_id"], day=item["day"], position=i)
                    for i, item in enumerate(p["items"])
                ],
            ))
        db.commit()
    return len(businesses), len(packages)


def seed_if_empty() -> None:
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        if db.scalar(select(Business.id).limit(1)) is not None:
            return
    reset_and_seed()


if __name__ == "__main__":
    n_biz, n_pkg = reset_and_seed()
    print(f"가상 업체 {n_biz}곳, 패키지 {n_pkg}종을 넣었습니다.")
