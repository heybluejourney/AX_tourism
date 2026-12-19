"""3번 탭 AI 추천.

고르고 묶는 일은 전부 규칙으로 한다. AI(Gemini)는 추천 이유와 맞춤 패키지 이름만 쓴다.
- 미리 만든 패키지: 예산·일수 안에서 관심·목적·언어권이 가장 잘 맞는 1개
- 맞춤 패키지: 관심 업종의 중심 업체 하나를 고르고, 도보 15분 안의 업체 프로그램으로 하루 2~3개씩 채운 1~2개
예산·일수를 넘는 패키지는 절대 내보내지 않는다. 건강 상태·병력은 받지 않는다.
"""
from sqlalchemy.orm import Session

from app.common.geo import distance_m, walk_min
from app.core.config import get_settings
from app.models.catalog import Business
from app.repositories import catalog_repository as repo
from app.schemas.catalog import I18nText
from app.schemas.recommend import COMPANIONS, PURPOSES, RecItem, RecommendIn, RecommendOut, RecResult
from app.services import checks
from app.services.catalog_service import package_out, program_out
from app.services.generators import AIError, get_generator

THEMES = ("medical", "beauty", "healing", "wellness")
PURPOSE_THEMES = {"recovery": ("medical", "healing"), "rest": ("healing", "wellness"),
                  "beauty": ("beauty", "medical"), "health": ("wellness", "medical")}
COMPANION_THEMES = {"solo": (), "couple": ("healing", "beauty"), "group": ("healing", "wellness")}
LANG_MARKET = {"zh-CN": "greater_china", "en": "southeast_asia"}
MAX_WALK = 15          # 맞춤 패키지: 중심 업체에서 도보 몇 분 안
MAX_CUSTOM_DAYS = 3    # 맞춤 패키지 최대 일수
PER_DAY_ITEMS = 3      # 하루짜리일 때. 여러 날이면 하루 2개로 여유 있게
PER_DAY_MINUTES = 240
ADVICE = ["建议您治疗", "适合您的病", "诊断", "处方", "diagnos", "prescri", "you should get treatment", "treat your",
          "진단", "처방", "치료를 받", "완치", "효과를 보장", "최고", "인기"]

THEME_NAME = {
    "zh-CN": {"medical": "医疗", "beauty": "美容", "healing": "疗愈", "wellness": "康养"},
    "en": {"medical": "medical", "beauty": "beauty", "healing": "healing", "wellness": "wellness"},
    "ko": {"medical": "의료", "beauty": "뷰티", "healing": "힐링", "wellness": "웰니스"},
}
PURPOSE_NAME = {
    "zh-CN": {"recovery": "诊疗后休养", "rest": "放松休息", "beauty": "美丽变身", "health": "健康管理"},
    "en": {"recovery": "post-treatment recovery", "rest": "rest and relaxation", "beauty": "beauty", "health": "health care"},
    "ko": {"recovery": "진료 후 회복", "rest": "휴식", "beauty": "뷰티 케어", "health": "건강 관리"},
}


def _clean(text: str) -> str:
    return text.replace("（虚拟）", "").replace(" (Demo)", "").strip()


# ---------- 점수 ----------

def _theme_score(theme: str, req: RecommendIn, interests: set[str]) -> float:
    return (3 if theme in interests else 0) + (2 if theme in PURPOSE_THEMES[req.purpose] else 0) \
        + (0.5 if theme in COMPANION_THEMES[req.companion] else 0)


# ---------- 미리 만든 패키지 ----------

def _curated(db: Session, req: RecommendIn, interests: set[str]) -> list[RecResult]:
    market = LANG_MARKET.get(req.lang)
    scored = []
    for p in repo.list_packages(db):
        out = package_out(p)
        if out.total_price_krw > req.budget_krw or out.days > req.days:
            continue
        s = _theme_score(out.theme, req, interests) + (1 if out.market == market else 0)
        if out.theme not in interests and interests:
            continue  # 관심을 골랐으면 그 테마만
        scored.append((s, -out.total_price_krw, out))
    scored.sort(key=lambda x: (x[0], x[1]), reverse=True)
    results = []
    for _, _, out in scored[:1]:
        items, prev_by_day = [], {}
        for it in out.items:
            prev = prev_by_day.get(it.day)
            w = walk_min(distance_m(prev[0], prev[1], it.lat, it.lng)) if prev else None
            prev_by_day[it.day] = (it.lat, it.lng)
            items.append(RecItem(day=it.day, program=it.program, business_id=it.business_id,
                                 business_category=it.business_category, business_name=it.business_name,
                                 lat=it.lat, lng=it.lng, walk_min_from_prev=w))
        results.append(RecResult(kind="curated", id=out.id, theme=out.theme, market=out.market, title=out.title,
                                 days=out.days, total_price_krw=out.total_price_krw,
                                 max_walk_min=max([i.walk_min_from_prev or 0 for i in items] or [0]),
                                 items=items, reason="", reason_source="template"))
    return results


# ---------- 맞춤 패키지 ----------

def _build(anchor: Business, near: list[tuple[Business, int, int]], req: RecommendIn,
           interests: set[str], wanted: set[str]):
    plan_days = min(req.days, MAX_CUSTOM_DAYS)
    pool = []  # (점수, 업체, 프로그램)
    for biz in [anchor] + [b for b, _, _ in near]:
        if biz.category not in wanted:
            continue
        for prog in biz.programs:
            pool.append((_theme_score(biz.category, req, interests), biz, prog))
    budget = req.budget_krw
    per_day = PER_DAY_ITEMS if plan_days == 1 else 2
    # 의료 프로그램은 관심에 '의료'가 있을 때만 2개까지, 아니면 1개까지
    medical_cap = 2 if "medical" in interests else 1
    used_biz, used_cats = set(), set()
    days: list[list[tuple[Business, object]]] = []
    total, score = 0, 0.0

    # 첫 일정은 중심 업체 프로그램 (예산 안에서 점수 높은 것, 같으면 싼 것)
    first = sorted([p for p in pool if p[1].id == anchor.id and p[2].price_krw <= budget],
                   key=lambda p: (-p[0], p[2].price_krw))
    if not first:
        return None
    s0, b0, p0 = first[0]
    days.append([(b0, p0)])
    used_biz.add(b0.id)
    used_cats.add(b0.category)
    total, score = p0.price_krw, s0

    for d in range(plan_days):
        if d >= len(days):
            days.append([])
        day = days[d]
        while len(day) < per_day:
            minutes = sum(p.duration_min for _, p in day)
            last = day[-1][0] if day else anchor
            medical_today = any(b.category == "medical" for b, _ in day)
            medical_total = sum(b.category == "medical" for dd in days for b, _ in dd)
            best = None
            for s, biz, prog in pool:
                if biz.id in used_biz or total + prog.price_krw > budget:
                    continue
                if minutes + prog.duration_min > PER_DAY_MINUTES:
                    continue
                if biz.category == "medical" and (medical_today or medical_total >= medical_cap):
                    continue
                w = walk_min(distance_m(last.lat, last.lng, biz.lat, biz.lng))
                day_cats = {b.category for b, _ in day}
                v = s + (1.5 if biz.category not in day_cats else 0) + (1 if biz.category not in used_cats else 0) - w / 15
                if best is None or v > best[0] or (v == best[0] and prog.price_krw < best[2].price_krw):
                    best = (v, biz, prog)
            if best is None:
                break
            _, biz, prog = best
            day.append((biz, prog))
            used_biz.add(biz.id)
            used_cats.add(biz.category)
            total += prog.price_krw
            score += best[0]
    days = [d for d in days if d]
    n_items = sum(len(d) for d in days)
    if n_items < 2:
        return None
    return score, total, days


def _custom(db: Session, req: RecommendIn, interests: set[str]) -> list[RecResult]:
    # 관심을 골랐으면 그 업종만 묶고, 목적은 점수에만 쓴다. 관심이 없으면 목적의 업종으로.
    wanted = set(interests) or set(PURPOSE_THEMES[req.purpose])
    anchor_themes = set(wanted)
    if wanted == {"medical"}:
        # 의료만 고르면 진료 뒤 쉬어 갈 곳(목적의 다른 업종)을 함께 묶는다. 병원 하루 두 곳은 넣지 않는다.
        wanted |= set(PURPOSE_THEMES[req.purpose]) - {"medical"} or {"healing"}
    businesses = repo.list_businesses(db)
    anchors = [b for b in businesses if b.category in anchor_themes]
    built = []
    for a in anchors:
        near = repo.nearby(db, a, MAX_WALK)
        r = _build(a, near, req, interests, wanted)
        if r:
            score, total, days = r
            ids = {p.id for d in days for _, p in d}
            # 새로 입점한 업체가 들어가면 조금 더 앞에 (시연용 연결)
            bonus = 0.5 if any(b.is_new for d in days for b, _ in d) else 0
            built.append((score + bonus, total, a, days, ids))
    built.sort(key=lambda x: (x[0], -x[1]), reverse=True)

    picked = []
    for cand in built:
        if any(c[2].id == cand[2].id or len(cand[4] & c[4]) / len(cand[4] | c[4]) >= 0.5 for c in picked):
            continue
        picked.append(cand)
        if len(picked) == 2:
            break

    results = []
    for score, total, anchor, days, ids in picked:
        items = []
        for d, day in enumerate(days, 1):
            prev = None
            for biz, prog in day:
                w = walk_min(distance_m(prev.lat, prev.lng, biz.lat, biz.lng)) if prev else None
                items.append(RecItem(day=d, program=program_out(prog), business_id=biz.id, business_category=biz.category,
                                     business_name=I18nText(ko=biz.name_ko, zh=biz.name_zh, en=biz.name_en),
                                     is_new=biz.is_new, lat=biz.lat, lng=biz.lng, walk_min_from_prev=w))
                prev = biz
        title = I18nText(
            ko=f"{_clean(anchor.name_ko)} 주변 맞춤 {len(days)}일",
            zh=f"{_clean(anchor.name_zh)}周边·{THEME_NAME['zh-CN'][anchor.category]}定制之旅",
            en=f"Custom {THEME_NAME['en'][anchor.category].title()} Trip around {_clean(anchor.name_en)}",
        )
        results.append(RecResult(kind="custom", id=f"custom-{anchor.id}-" + "-".join(sorted(ids))[:60],
                                 theme=anchor.category, title=title, days=len(days), total_price_krw=total,
                                 max_walk_min=max([i.walk_min_from_prev or 0 for i in items] or [0]),
                                 anchor_business_id=anchor.id, items=items, reason="", reason_source="template"))
    return results


# ---------- 추천 이유 ----------

def _template_reason(r: RecResult, req: RecommendIn, interests: set[str]) -> str:
    lang = req.lang if req.lang in THEME_NAME else "en"
    theme = THEME_NAME[lang][r.theme]
    purpose = PURPOSE_NAME[lang][req.purpose]
    medical = any(i.business_category == "medical" for i in r.items)
    if lang == "zh-CN":
        s = f"这是以{theme}为主的行程，适合{purpose}的旅行目的，总价在您的预算之内。"
        s += "所有项目都在中心商家附近，可步行往返，行程不会太赶。" if r.kind == "custom" else "这是平台整理好的套餐，行程和商家都已确定。"
        if medical:
            s += "医疗项目请直接与医院确认，本推荐不构成医疗建议。"
        return s
    if lang == "ko":
        s = f"{theme} 중심의 일정이라 {purpose} 목적의 여행에 잘 맞고, 총액이 예산 안에 들어와요. "
        s += "모든 프로그램이 중심 업체 가까이에 있어 걸어서 오갈 수 있고, 일정도 빠듯하지 않아요." if r.kind == "custom" \
            else "플랫폼이 미리 정리한 패키지라 일정과 업체가 정해져 있어요."
        if medical:
            s += " 의료 프로그램은 병원에 직접 확인해 주세요. 이 추천은 의료 조언이 아닙니다."
        return s
    s = f"This {theme}-focused plan suits a trip for {purpose} and stays within your budget. "
    s += "All stops are within walking distance of the main partner, so the schedule stays relaxed." if r.kind == "custom" \
        else "It is a ready-made package with confirmed partners and schedule."
    if medical:
        s += " Please confirm any medical program directly with the clinic; this is not medical advice."
    return s


def _safe(text: str) -> bool:
    if not text.strip():
        return False
    bad = checks.RANKING + checks.EFFICACY + checks.MEDICAL_BLOCK + checks.REVIEW_LIKE + checks.INCENTIVE + ADVICE
    return not checks._find(text, bad) and not checks.PRICE_TIME.search(text) and not checks.DIGIT.search(text)


def _add_reasons(results: list[RecResult], req: RecommendIn, interests: set[str]) -> None:
    for r in results:
        r.reason = _template_reason(r, req, interests)
    gen = get_generator()
    if not hasattr(gen, "recommend") or not results:
        return
    payload = [{
        "id": r.id, "kind": r.kind, "theme": r.theme, "days": r.days,
        "items": [{"day": i.day, "program": i.program.name.ko, "business": _clean(i.business_name.ko),
                   "category": i.business_category} for i in r.items],
    } for r in results]
    conditions = {"interests": sorted(interests), "purpose": req.purpose, "companion": req.companion,
                  "days": req.days, "within_budget": True}
    try:
        ai = {x.id: x for x in gen.recommend(req.lang, conditions, payload).items}
    except AIError:
        return  # 실패하면 정해진 문장 그대로
    for r in results:
        x = ai.get(r.id)
        if x is None:
            continue
        if _safe(x.reason):
            r.reason, r.reason_source = x.reason, "ai"
        if r.kind == "custom" and _safe(x.title_zh) and _safe(x.title_en):
            r.title = I18nText(ko=r.title.ko, zh=x.title_zh, en=x.title_en)


# ---------- 맞는 결과가 없을 때 ----------

def _has_result(db: Session, req: RecommendIn, interests: set[str]) -> bool:
    return bool(_curated(db, req, interests) or _custom(db, req, interests))


def _suggestion(db: Session, req: RecommendIn, interests: set[str]) -> dict:
    """결과가 없을 때 예산(1만 원 단위)이나 일수를 얼마나 늘리면 되는지 찾는다."""
    top = 10_000_000
    if not _has_result(db, req.model_copy(update={"budget_krw": top}), interests):
        for d in range(req.days + 1, 31):
            if _has_result(db, req.model_copy(update={"budget_krw": top, "days": d}), interests):
                return {"min_days": d}
        return {}
    lo, hi = req.budget_krw // 10_000, top // 10_000  # lo 는 안 됨, hi 는 됨
    while hi - lo > 1:
        mid = (lo + hi) // 2
        if _has_result(db, req.model_copy(update={"budget_krw": mid * 10_000}), interests):
            hi = mid
        else:
            lo = mid
    return {"min_budget_krw": hi * 10_000}


def recommend(db: Session, req: RecommendIn) -> RecommendOut:
    if req.purpose not in PURPOSES:
        req.purpose = "rest"
    if req.companion not in COMPANIONS:
        req.companion = "solo"
    if req.lang not in THEME_NAME:  # zh-CN / en / ko 만 받는다. ko 는 언어권 가산점 없음
        req.lang = "en"
    interests = {t for t in req.interests if t in THEMES}
    results = _curated(db, req, interests) + _custom(db, req, interests)
    _add_reasons(results, req, interests)
    return RecommendOut(results=results, suggestion=None if results else _suggestion(db, req, interests),
                        ai_mode=get_settings().ai_mode)
