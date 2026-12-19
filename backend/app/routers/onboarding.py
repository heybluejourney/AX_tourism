"""업체 입점(4번 탭) API. 화면은 한국어만 쓴다."""
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import PlainTextResponse
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.onboarding import CATEGORIES, ApplicationIn, ApproveIn, ContentEdit, DiagnosisIn
from app.services import diagnosis_service, onboarding_service as svc

router = APIRouter(prefix="/api/onboarding", tags=["onboarding"])


def _run(fn, *args):
    try:
        return fn(*args)
    except svc.FlowError as e:
        raise HTTPException(status_code=e.status_code, detail=e.detail)


def _app_view(app) -> dict:
    return {
        "id": app.id, "status": app.status, "facts_version": app.facts_version,
        "diagnosis": app.diagnosis,
        **{f: getattr(app, f) for f in svc.FACT_FIELDS},
        "programs": app.programs, "consent": app.consent,
        "missing": svc.missing_fields(app), "approved_at": app.approved_at,
        "published_business_id": f"new-{app.id}" if any(
            c.channel == "platform" and c.status == "approved" and c.facts_version == app.facts_version
            for c in app.contents) and app.status == "approved" else None,
    }


@router.get("/questions")
def questions(category: str = ""):
    return diagnosis_service.questions_for(category)


@router.post("/diagnosis")
def diagnosis(body: DiagnosisIn):
    if body.category not in CATEGORIES:
        raise HTTPException(status_code=422, detail="업종을 골라 주세요.")
    return diagnosis_service.evaluate(body.category, body.answers)


@router.post("/applications")
def create(body: ApplicationIn, db: Session = Depends(get_db)):
    return _app_view(svc.create_application(db, body))


@router.get("/applications/{app_id}")
def read(app_id: int, db: Session = Depends(get_db)):
    return _app_view(_run(svc.get_application, db, app_id))


@router.put("/applications/{app_id}")
def update(app_id: int, body: ApplicationIn, db: Session = Depends(get_db)):
    return _app_view(_run(svc.update_application, db, app_id, body))


@router.post("/applications/{app_id}/approve")
def approve(app_id: int, db: Session = Depends(get_db)):
    return _app_view(_run(svc.approve_application, db, app_id))


@router.post("/applications/{app_id}/contents/{channel}")
def generate(app_id: int, channel: str, db: Session = Depends(get_db)):
    content = _run(svc.generate, db, app_id, channel)
    return svc.content_view(content, content.application)


@router.get("/applications/{app_id}/contents")
def contents(app_id: int, db: Session = Depends(get_db)):
    app = _run(svc.get_application, db, app_id)
    return {ch: svc.content_view(c, app) for ch, c in svc.latest_contents(app).items()}


@router.put("/contents/{content_id}")
def edit(content_id: int, body: ContentEdit, db: Session = Depends(get_db)):
    c = _run(svc.edit_content, db, content_id, body)
    return svc.content_view(c, c.application)


@router.post("/contents/{content_id}/approve")
def approve_content(content_id: int, body: ApproveIn, db: Session = Depends(get_db)):
    c = _run(svc.approve_content, db, content_id, body.confirm_review)
    return svc.content_view(c, c.application)


@router.get("/contents/{content_id}/export", response_class=PlainTextResponse)
def export(content_id: int, db: Session = Depends(get_db)):
    text, filename = _run(svc.export_text, db, content_id)
    return PlainTextResponse(text, headers={"Content-Disposition": f'attachment; filename="{filename}"'})
