"""업체 입점 흐름: S06 진단 → S07 입력·승인 → S08 변환 → S09 검토·승인 → S10 내보내기.

골목너머(china_marketing)의 '승인된 사실만 쓰기, 정보가 바뀌면 다시 만들기, 승인본만 복사' 원칙을 그대로 따른다.
"""
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.common.taxonomy import guess_sub
from app.common.geo import area_point
from app.models.catalog import Business, Program
from app.models.onboarding import Application, Content
from app.schemas.onboarding import CATEGORIES, CHANNELS, ApplicationIn, ContentEdit
from app.services import checks as chk
from app.services import diagnosis_service
from app.services.generators import AIError, get_generator

FACT_FIELDS = ("name_ko", "name_zh", "name_en", "category", "area", "address", "description_ko", "goal")
CHANNEL_KO = {"platform": "플랫폼 소개", "xiaohongshu": "샤오홍슈", "dianping": "따종디엔핑"}


class FlowError(Exception):
    """흐름상 아직 할 수 없는 일 (예: 승인 전 변환). detail 은 사장님께 보여 줄 한국어."""

    def __init__(self, detail, status_code: int = 409):
        super().__init__(str(detail))
        self.detail = detail
        self.status_code = status_code


# ---------- S07 정보 입력·승인 ----------

def _clean_programs(programs) -> list[dict]:
    out = []
    for p in programs:
        name = (p.name_ko or "").strip()
        if not name and p.price_krw is None and p.duration_min is None:
            continue  # 빈 줄
        out.append({"name_ko": name, "price_krw": p.price_krw, "duration_min": p.duration_min})
    return out


def _apply(app: Application, data: ApplicationIn) -> bool:
    """입력값을 넣고, 사실이 바뀌었으면 True."""
    changed = False
    for f in FACT_FIELDS:
        v = (getattr(data, f) or "").strip()
        if getattr(app, f) != v:
            setattr(app, f, v)
            changed = True
    programs = _clean_programs(data.programs)
    if app.programs != programs:
        app.programs = programs
        changed = True
    if data.diagnosis is not None:
        category = data.diagnosis.get("category") or data.category
        evaluated = diagnosis_service.evaluate(category, data.diagnosis.get("answers", {}))
        new = {"answers": evaluated["answers"], "score": evaluated["score"], "level": evaluated["level"]}
        if app.diagnosis != new:
            app.diagnosis = new
            changed = True
    if app.consent != data.consent:
        app.consent = data.consent
        changed = True
    return changed


def create_application(db: Session, data: ApplicationIn) -> Application:
    app = Application()
    _apply(app, data)
    db.add(app)
    db.commit()
    return app


def get_application(db: Session, app_id: int) -> Application:
    app = db.get(Application, app_id)
    if app is None:
        raise FlowError("입점 신청을 찾을 수 없습니다.", 404)
    return app


def update_application(db: Session, app_id: int, data: ApplicationIn) -> Application:
    app = get_application(db, app_id)
    if _apply(app, data):
        # 사실이 바뀌면 다시 승인해야 하고, 이전 콘텐츠는 '다시 만들기 필요'가 된다.
        app.facts_version += 1
        app.status = "draft"
        app.approved_at = None
        _unpublish(db, app)
    db.commit()
    return app


def missing_fields(app: Application) -> list[str]:
    missing = []
    if not app.name_ko:
        missing.append("업체명")
    if app.category not in CATEGORIES:
        missing.append("업종")
    if not app.area:
        missing.append("지역")
    if len(app.description_ko) < 10:
        missing.append("업체 소개(10자 이상)")
    if not app.programs:
        missing.append("대표 프로그램(1개 이상)")
    for i, p in enumerate(app.programs, 1):
        if not p["name_ko"]:
            missing.append(f"프로그램 {i} 이름")
        if p["price_krw"] is None or p["price_krw"] < 0:
            missing.append(f"프로그램 {i} 가격")
        if not p["duration_min"] or p["duration_min"] <= 0:
            missing.append(f"프로그램 {i} 소요 시간")
    if not app.diagnosis:
        missing.append("자가진단")
    if not app.consent:
        missing.append("사실 확인·게시 동의")
    return missing


def approve_application(db: Session, app_id: int) -> Application:
    app = get_application(db, app_id)
    missing = missing_fields(app)
    if missing:
        # 비어 있는 값은 AI가 채우지 않고 사장님께 확인을 요청한다.
        raise FlowError({"message": "필수 정보가 비어 있어 승인할 수 없습니다.", "missing": missing}, 422)
    app.status = "approved"
    app.approved_at = datetime.now()
    db.commit()
    return app


def facts_of(app: Application) -> dict:
    return {
        **{f: getattr(app, f) for f in FACT_FIELDS},
        "programs": app.programs,
        "confirmed": diagnosis_service.confirmed(app.diagnosis),
    }


# ---------- S08 변환 ----------

def generate(db: Session, app_id: int, channel: str) -> Content:
    if channel not in CHANNELS:
        raise FlowError("알 수 없는 채널입니다.", 404)
    app = get_application(db, app_id)
    if app.status != "approved":
        raise FlowError("업체 정보를 먼저 승인해 주세요.")
    try:
        gen = get_generator()
        draft = gen.generate(channel, facts_of(app))
    except AIError as e:
        raise FlowError(f"AI 변환에 실패했습니다. 잠시 뒤 다시 시도해 주세요. ({e})", 503)
    content = Content(application_id=app.id, channel=channel, facts_version=app.facts_version,
                      generator=gen.name, draft=draft.model_dump())
    db.add(content)
    if channel == "platform":
        _unpublish(db, app)  # 새 소개를 다시 승인해야 게시된다
    db.commit()
    return content


def latest_contents(app: Application) -> dict[str, Content]:
    out = {}
    for c in app.contents:  # id 순서라 마지막이 최신
        out[c.channel] = c
    return out


def content_view(content: Content, app: Application) -> dict:
    checks = chk.run_checks(content, app)
    return {
        "id": content.id, "channel": content.channel, "channel_ko": CHANNEL_KO[content.channel],
        "status": content.status, "stale": content.facts_version != app.facts_version,
        "generator": content.generator, "draft": content.draft,
        "checks": checks, "check_summary": chk.summary(checks),
        "created_at": content.created_at, "approved_at": content.approved_at,
    }


# ---------- S09 검토·승인 ----------

def _get_content(db: Session, content_id: int) -> Content:
    c = db.get(Content, content_id)
    if c is None:
        raise FlowError("콘텐츠를 찾을 수 없습니다.", 404)
    return c


def edit_content(db: Session, content_id: int, edit: ContentEdit) -> Content:
    c = _get_content(db, content_id)
    draft = dict(c.draft)
    for k, v in edit.model_dump(exclude_none=True).items():
        draft[k] = v
    c.draft = draft
    c.status = "draft"  # 고치면 다시 승인
    c.approved_at = None
    if c.channel == "platform":
        _unpublish(db, c.application)
    db.commit()
    return c


def approve_content(db: Session, content_id: int, confirm_review: bool) -> Content:
    c = _get_content(db, content_id)
    app = c.application
    checks = chk.run_checks(c, app)
    if chk.summary(checks) == chk.BLOCK:
        raise FlowError("막힌 항목을 먼저 고쳐 주세요.")
    if chk.summary(checks) == chk.REVIEW and not confirm_review:
        raise FlowError("확인이 필요한 항목을 읽고 '확인함'을 눌러 주세요.")
    c.status = "approved"
    c.approved_at = datetime.now()
    if c.channel == "platform":
        _publish(db, app, c)
    db.commit()
    return c


# ---------- S10 내보내기 ----------

def _price_lines(app: Application, draft: dict) -> list[str]:
    names = {p["index"]: p["name_zh"] for p in draft.get("programs", [])}
    return [f"· {names.get(i, p['name_ko'])}  ₩{p['price_krw']:,} · {p['duration_min']}分钟"
            for i, p in enumerate(app.programs)]


def export_text(db: Session, content_id: int) -> tuple[str, str]:
    c = _get_content(db, content_id)
    app = c.application
    if c.status != "approved" or c.facts_version != app.facts_version:
        raise FlowError("승인된 최신 콘텐츠만 내보낼 수 있습니다.")
    d = c.draft
    lines = [d["title_zh"], "", d["body_zh"], ""]
    if d.get("hashtags_zh"):
        lines += [" ".join(f"#{t}" for t in d["hashtags_zh"]), ""]
    lines += ["— 店铺信息 —", f"店名：{d['name_zh']}"]
    if app.address:
        lines.append(f"地址：{app.address}")
    lines += ["项目与价格（以商家确认为准）："] + _price_lines(app, d)
    filename = f"{c.channel}_{app.id}_v{c.facts_version}.txt"
    return "\n".join(lines) + "\n", filename


# ---------- 2번 탭 게시 ("신규 입점(시연)") ----------

def _business_id(app: Application) -> str:
    return f"new-{app.id}"


def _unpublish(db: Session, app: Application) -> None:
    biz = db.get(Business, _business_id(app))
    if biz is not None:
        db.delete(biz)
        db.flush()


def _publish(db: Session, app: Application, content: Content) -> None:
    _unpublish(db, app)
    d = content.draft
    trans = {p["index"]: p for p in d.get("programs", [])}
    lat, lng = area_point(app.area, _business_id(app))  # 고른 지역 안의 가상 위치
    db.add(Business(
        id=_business_id(app), category=app.category, subtype="new_partner", tier=None, area=app.area,
        lat=lat, lng=lng,
        name_ko=app.name_ko, name_zh=d["name_zh"], name_en=d["name_en"],
        description_ko=app.description_ko, description_zh=d["body_zh"], description_en=d["body_en"],
        is_demo=True, is_new=True,
        programs=[
            Program(id=f"{_business_id(app)}-{i}", name_ko=p["name_ko"],
                    name_zh=trans[i]["name_zh"], name_en=trans[i]["name_en"],
                    price_krw=p["price_krw"], duration_min=p["duration_min"],
                    # 세부 항목은 프로그램 이름으로 짐작 (3번 탭 세부 선택에 쓰임)
                    sub=guess_sub(app.category, p["name_ko"]))
            for i, p in enumerate(app.programs)
        ],
    ))
    db.flush()


def republish_all(db: Session) -> None:
    """카탈로그를 다시 만든 뒤, 승인된 최신 플랫폼 소개를 다시 올린다."""
    for app in db.scalars(select(Application).where(Application.status == "approved")):
        c = latest_contents(app).get("platform")
        if c and c.status == "approved" and c.facts_version == app.facts_version:
            _publish(db, app, c)
    db.commit()
