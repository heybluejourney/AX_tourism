"""3번 탭 AI 추천.

고르고 묶는 일은 전부 규칙으로 한다. AI(Gemini)는 추천 이유와 맞춤 패키지 이름만 쓴다.
- 미리 만든 패키지(업체·패키지 탭): 세부 항목을 골랐으면 고른 것을 많이 담은 순서로 최대 3개
  (담은 것 +3, 안 고른 것이 섞이면 -1, 고른 일수와 하루 차이마다 -0.5, 같으면 싼 것).
  세부 항목 없이 관심·목적만 있으면 관심·목적·언어권이 가장 잘 맞는 1개
- 맞춤 패키지: 관심 업종의 중심 업체 하나를 고르고, 도보 15분 안의 업체 프로그램으로 하루 2~3개씩 채운 1~2개
- 수술 일정: 세부 항목에서 '수술'을 직접 골랐을 때만. 상담 → 수술 → 다음 날 경과 확인 → 가벼운 일정만 →
  회복 마지막 날 경과 확인. 회복 기간을 포함한 체류 일수가 충분할 때만 내보낸다.
세부 항목(app/common/taxonomy.py)을 고르면 그 업종은 고른 항목의 프로그램만 쓴다.
예산·일수를 넘는 패키지는 절대 내보내지 않는다. 건강 상태·병력은 받지 않는다.
- 제주 숲길에서 바다까지: 무료 자연 코스(비짓제주 실제 장소)를 여행 목적·일수로 최대 3개 고른다. 진료 후 회복이면 오르막 코스는 뺀다.
"""
from sqlalchemy.orm import Session

from app.common.geo import distance_m, walk_min
from app.common.taxonomy import DEFAULT_RECOVERY_DAYS, OPT_IN_SUBS, SUB_IMAGE, SUB_THEME
from app.core.config import get_settings
from app.models.catalog import Business
from app.repositories import catalog_repository as repo
from app.schemas.catalog import I18nText
from app.schemas.recommend import COMPANIONS, PURPOSES, RecCourse, RecItem, RecommendIn, RecommendOut, RecResult
from app.services import checks
from app.services import visitjeju_service as vj
from app.services.catalog_service import media_url, package_out, program_out
from app.services.generators import AIError, get_generator

THEMES = ("medical", "beauty", "healing", "wellness")
# 힐링 = 공예·요리 체험 클래스, 웰니스 = 요가·명상·바디테라피·운동
PURPOSE_THEMES = {"recovery": ("medical", "wellness"), "rest": ("wellness", "healing"),
                  "beauty": ("beauty", "medical"), "health": ("wellness", "medical")}
COMPANION_THEMES = {"solo": (), "couple": ("healing", "beauty"), "group": ("healing", "wellness")}
LANG_MARKET = {"zh-CN": "greater_china", "en": "southeast_asia"}
MAX_WALK = 15          # 맞춤 패키지: 중심 업체에서 도보 몇 분 안
MAX_CUSTOM_DAYS = 3    # 맞춤 패키지 최대 일수
PER_DAY_ITEMS = 3      # 하루짜리일 때. 여러 날이면 하루 2개로 여유 있게
PER_DAY_MINUTES = 240
LIGHT_FROM = 3         # 수술 날로부터 며칠 뒤부터 가벼운 일정을 넣을지 (수술 2일차 → 5일차부터)
MAX_LIGHT = 4          # 회복 기간에 넣는 가벼운 일정 최대 개수 (이틀에 한 번)
MAX_COURSES = 3        # '제주 숲길에서 바다까지' 무료 자연 코스 몇 개
NEAR_COURSE_KM = 6     # 신제주에서 이 거리 안이면 가까운 코스 (하루 일정에도 넣기 쉬움)
# 걸으며 보기 "제주 숲길에서 바다까지"의 활동 이름 (frontend/js/recommend.js WALK_PICKS.activities 와 같은 키)
WALK_ACTIVITY_NAME = {
    "gotjawal": {"ko": "곶자왈 걷기", "zh-CN": "榧子林漫步", "en": "Gotjawal forest walk"},
    "songi": {"ko": "화산송이 걷기", "zh-CN": "火山石赤足步行", "en": "volcanic scoria barefoot walk"},
    "geo": {"ko": "지질 체험", "zh-CN": "地质体验", "en": "geology walk"},
    "yoga": {"ko": "편백숲 요가", "zh-CN": "扁柏林瑜伽", "en": "hinoki forest yoga"},
    "surf": {"ko": "바다 서핑", "zh-CN": "海上冲浪", "en": "surfing"},
}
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


# ---------- 세부 항목 ----------

def _picked(req: RecommendIn) -> dict[str, set[str]]:
    """고른 세부 항목을 업종별로. {"medical": {"surgery"}, ...}"""
    out: dict[str, set[str]] = {}
    for sub in req.subs:
        if sub in SUB_THEME:
            out.setdefault(SUB_THEME[sub], set()).add(sub)
    return out


def _allowed(category: str, prog, picked: dict[str, set[str]]) -> bool:
    """세부 항목 조건에 맞는 프로그램인지. 수술은 직접 골랐을 때만, 업종 안에서 고른 게 있으면 그것만."""
    chosen = picked.get(category)
    if prog.sub in OPT_IN_SUBS and not (chosen and prog.sub in chosen):
        return False
    return not chosen or prog.sub in chosen


def _is_surgery(prog) -> bool:
    return prog.sub == "surgery" and not prog.step


def _sub_images(items: list[RecItem], limit: int = 2) -> list[str]:
    """맞춤 패키지·수술 일정 이미지: 일정에 나오는 세부 항목 순서대로 대표 이미지 (중복 없이)."""
    out = []
    for i in items:
        name = SUB_IMAGE.get(i.program.sub)
        if name and media_url(name) not in out:
            out.append(media_url(name))
    return out[:limit]


# ---------- 점수 ----------

def _theme_score(theme: str, req: RecommendIn, interests: set[str]) -> float:
    return (3 if theme in interests else 0) + (2 if theme in PURPOSE_THEMES[req.purpose] else 0) \
        + (0.5 if theme in COMPANION_THEMES[req.companion] else 0)


# ---------- 미리 만든 패키지 ----------

SURGERY_KINDS = {"eyelid": "쌍꺼풀", "nose": "코 성형"}  # 거울 앞에서 고른 부위 → 수술 프로그램 이름
HIT, MISS, DAY_GAP = 3, 1, 0.5  # 고른 것을 담으면 +3, 안 고른 것이 섞이면 -1, 고른 일수와 하루 차이마다 -0.5
CURATED_MAX = 3


def _surgery_token(prog) -> str:
    for kind, word in SURGERY_KINDS.items():
        if word in prog.name.ko:
            return f"surgery:{kind}"
    return "surgery:other"


def _pkg_tokens(out) -> set[str]:
    """패키지에 든 세부 항목. 수술은 부위까지 (surgery:eyelid). 상담·경과 확인과 수술 뒤 가벼운 일정은 세지 않는다."""
    op_days = [i.day for i in out.items if _is_surgery(i.program)]
    op_day = min(op_days) if op_days else None
    tokens = set()
    for i in out.items:
        if i.program.sub == "surgery":
            if _is_surgery(i.program):
                tokens.add(_surgery_token(i.program))
        elif op_day is None or i.day < op_day:  # 수술 뒤 회복 기간의 가벼운 일정은 세지 않는다
            tokens.add(i.program.sub)
    return tokens


def _picked_tokens(req: RecommendIn) -> set[str]:
    tokens = {s for s in req.subs if s != "surgery"}
    if "surgery" in req.subs:
        kinds = [k for k in req.surgery_kinds if k in SURGERY_KINDS]
        tokens |= {f"surgery:{k}" for k in kinds} if kinds else {"surgery:*"}
    return tokens


def _match_score(out, picked: set[str], req: RecommendIn, days_gap: bool = True) -> float | None:
    """고른 세부 항목과 얼마나 맞는지. 하나도 안 맞거나 고르지 않은 수술이 들었으면 None."""
    tokens = _pkg_tokens(out)
    if any(t.startswith("surgery:") for t in tokens) and not any(p.startswith("surgery:") for p in picked):
        return None

    def hit(p):
        return any(t.startswith("surgery:") for t in tokens) if p == "surgery:*" else p in tokens

    def wanted(t):
        return t in picked or (t.startswith("surgery:") and "surgery:*" in picked)

    hits = sum(1 for p in picked if hit(p))
    if not hits:
        return None
    misses = sum(1 for t in tokens if not wanted(t))
    return HIT * hits - MISS * misses - (DAY_GAP * abs(req.days - out.days) if days_gap else 0)


def _curated_ranked(db: Session, req: RecommendIn, limit: bool = True):
    """세부 항목을 골랐을 때: 업체·패키지 탭의 패키지를 고른 것과 맞는 순서로. limit=False 면 예산·일수를 보지 않는다."""
    picked = _picked_tokens(req)
    scored = []
    for p in repo.list_packages(db):
        out = package_out(p)
        if limit and (out.total_price_krw > req.budget_krw or out.days > req.days):
            continue
        s = _match_score(out, picked, req, days_gap=limit)
        if s is not None:
            scored.append((s, -out.total_price_krw, out))
    scored.sort(key=lambda x: (x[0], x[1]), reverse=True)  # 점수가 같으면 싼 것 먼저
    return [out for _, _, out in scored]


def _curated(db: Session, req: RecommendIn, interests: set[str]) -> list[RecResult]:
    market = LANG_MARKET.get(req.lang)
    picked = _picked(req)
    if req.subs:
        return [_curated_result(out) for out in _curated_ranked(db, req)[:CURATED_MAX]]
    # 세부 항목 없이 관심사·목적만 있을 때: 테마 점수로 1개
    scored = []
    for p in repo.list_packages(db):
        out = package_out(p)
        if out.total_price_krw > req.budget_krw or out.days > req.days:
            continue
        s = _theme_score(out.theme, req, interests) + (1 if out.market == market else 0)
        if out.theme not in interests and interests:
            continue  # 관심을 골랐으면 그 테마만
        # 세부 항목: 패키지 테마의 프로그램이 모두 고른 항목이어야 한다 (수술 패키지는 수술을 골랐을 때만)
        core = [i for i in out.items if i.business_category == out.theme]
        if not core or not all(_allowed(i.business_category, i.program, picked) for i in core):
            continue
        if any(i.program.sub in OPT_IN_SUBS and not _allowed(i.business_category, i.program, picked) for i in out.items):
            continue
        if picked.get(out.theme):
            s += 1  # 세부 항목까지 맞으면 조금 더 앞에
        scored.append((s, -out.total_price_krw, out))
    scored.sort(key=lambda x: (x[0], x[1]), reverse=True)
    return [_curated_result(out) for _, _, out in scored[:1]]


def _curated_result(out) -> RecResult:
    items, prev_by_day = [], {}
    for it in out.items:
        prev = prev_by_day.get(it.day)
        w = walk_min(distance_m(prev[0], prev[1], it.lat, it.lng)) if prev else None
        prev_by_day[it.day] = (it.lat, it.lng)
        items.append(RecItem(day=it.day, program=it.program, business_id=it.business_id,
                             business_category=it.business_category, business_name=it.business_name,
                             lat=it.lat, lng=it.lng, walk_min_from_prev=w))
    return RecResult(kind="curated", id=out.id, theme=out.theme, market=out.market, title=out.title,
                     days=out.days, total_price_krw=out.total_price_krw,
                     max_walk_min=max([i.walk_min_from_prev or 0 for i in items] or [0]),
                     items=items, images=out.images, reason="", reason_source="template")


def _better_hint(db: Session, req: RecommendIn, shown: list[RecResult]) -> dict | None:
    """고른 것과 가장 잘 맞는 탭 패키지가 예산·일수 때문에 빠졌으면, 그 패키지에 필요한 일수·예산."""
    if not req.subs:
        return None
    ranked = _curated_ranked(db, req, limit=False)
    if "surgery" in req.subs:  # 수술을 골랐으면 수술이 든 패키지로 안내 (점수가 같은 시술 패키지보다 앞에)
        ranked = [o for o in ranked if any(_is_surgery(i.program) for i in o.items)]
    best = next(iter(ranked), None)
    if best is None or any(r.id == best.id for r in shown):
        return None
    return {"min_days": max(best.days, req.days), "min_budget_krw": -(-best.total_price_krw // 10_000) * 10_000,
            "package_id": best.id, "title": best.title.model_dump()}


# ---------- 맞춤 패키지 ----------

def _build(anchor: Business, near: list[tuple[Business, int, int]], req: RecommendIn,
           interests: set[str], wanted: set[str]):
    plan_days = min(req.days, MAX_CUSTOM_DAYS)
    picked = _picked(req)
    pool = []  # (점수, 업체, 프로그램)
    for biz in [anchor] + [b for b, _, _ in near]:
        if biz.category not in wanted:
            continue
        for prog in biz.programs:
            # 수술·수술 상담·경과 확인은 수술 일정(_surgery)에서만 묶는다
            if prog.sub == "surgery" or prog.step == "aftercare" or not _allowed(biz.category, prog, picked):
                continue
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
        wanted |= set(PURPOSE_THEMES[req.purpose]) - {"medical"} or {"wellness"}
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
                                 anchor_business_id=anchor.id, items=items, images=_sub_images(items),
                                 reason="", reason_source="template"))
    return results


# ---------- 수술 일정 ----------

def _surgery_plans(db: Session, req: RecommendIn, interests: set[str], fit: bool = True):
    """수술 하나마다 일정 하나. fit=True 면 예산·일수 안의 것만. (체류 일수, 총액, 병원, 수술, 일정) 목록."""
    picked = _picked(req)
    if "surgery" not in picked.get("medical", set()):
        return []
    plans = []
    for clinic in repo.list_businesses(db, "medical"):
        surgeries = [p for p in clinic.programs if _is_surgery(p)]
        if not surgeries:
            continue
        consult = next((p for p in clinic.programs if p.sub == "surgery" and p.step == "consult"), None)
        after = next((p for p in clinic.programs if p.sub == "surgery" and p.step == "aftercare"), None)
        near = None
        for op in surgeries:
            op_day = 2 if consult else 1
            stay = op_day + (op.recovery_days or DEFAULT_RECOVERY_DAYS)
            base = op.price_krw + (consult.price_krw if consult else 0) + (2 * after.price_krw if after else 0)
            if fit and (stay > req.days or base > req.budget_krw):
                continue
            plan: dict[int, list] = {}
            if consult:
                plan[1] = [(clinic, consult)]
            plan[op_day] = [(clinic, op)]
            if after:
                plan[op_day + 1] = [(clinic, after)]   # 수술 다음 날 경과 확인
                plan[stay] = [(clinic, after)]         # 회복 마지막 날 경과 확인
            total = base
            # 가벼운 일정: 수술 며칠 뒤부터 이틀에 한 번, 병원에서 걸어갈 수 있는 곳만
            if near is None:
                near = repo.nearby(db, clinic, MAX_WALK)
            light = sorted(
                [((3 if b.category in interests else 0) - w / 15, b, p) for b, _, w in near for p in b.programs
                 if p.light and _allowed(b.category, p, picked)],
                key=lambda x: (-x[0], x[2].price_krw))
            used = set()
            for d in range(op_day + LIGHT_FROM, stay, 2):
                if sum(1 for k in plan if k not in (1, op_day, op_day + 1, stay)) >= MAX_LIGHT:
                    break
                pick = next(((b, p) for _, b, p in light if b.id not in used and total + p.price_krw <= req.budget_krw), None)
                if pick is None:
                    break
                plan[d] = [pick]
                used.add(pick[0].id)
                total += pick[1].price_krw
            plans.append((stay, total, clinic, op, plan))
    return plans


def _surgery(db: Session, req: RecommendIn, interests: set[str], exclude: set[str] = frozenset()) -> list[RecResult]:
    # 체류 일수를 가장 알차게 쓰는 수술 일정부터, 같으면 싼 것. 최대 2개.
    # exclude: 미리 만든 패키지에 이미 나온 수술 프로그램 (같은 수술 일정이 두 번 나오지 않게)
    plans = [x for x in _surgery_plans(db, req, interests) if x[3].id not in exclude]
    plans = sorted(plans, key=lambda x: (req.days - x[0], x[1]))[:2]
    results = []
    for stay, total, clinic, op, plan in plans:
        items = []
        for d in sorted(plan):
            prev = None
            for biz, prog in plan[d]:
                w = walk_min(distance_m(prev.lat, prev.lng, biz.lat, biz.lng)) if prev else None
                items.append(RecItem(day=d, program=program_out(prog), business_id=biz.id, business_category=biz.category,
                                     business_name=I18nText(ko=biz.name_ko, zh=biz.name_zh, en=biz.name_en),
                                     is_new=biz.is_new, lat=biz.lat, lng=biz.lng, walk_min_from_prev=w))
                prev = biz
        title = I18nText(ko=f"{op.name_ko} · 회복 {stay}일", zh=f"{op.name_zh}与恢复 {stay}天",
                         en=f"{op.name_en} & Recovery, {stay} Days")
        results.append(RecResult(kind="custom", id=f"surgery-{op.id}", theme="medical", title=title, days=stay,
                                 total_price_krw=total, max_walk_min=0, anchor_business_id=clinic.id,
                                 items=items, images=_sub_images(items), reason="", reason_source="template"))
    return results


def _surgery_hint(db: Session, req: RecommendIn, interests: set[str]) -> dict | None:
    """수술을 골랐는데 수술 일정이 하나도 안 맞을 때, 가장 짧은 수술 일정에 필요한 일수·예산."""
    plans = _surgery_plans(db, req, interests, fit=False)
    if not plans:
        return None
    stay, total, *_ = min(plans, key=lambda x: (x[0], x[1]))
    return {"min_days": stay, "min_budget_krw": -(-total // 10_000) * 10_000}


# ---------- 제주 숲길에서 바다까지 (무료 자연 코스) ----------

def _i18n(d: dict) -> I18nText:
    return I18nText(ko=d.get("ko", ""), zh=d.get("zh", ""), en=d.get("en", ""))


def _course_reason(c: dict, req: RecommendIn, match: list[str]) -> str:
    lang = req.lang if req.lang in PURPOSE_NAME else "en"
    purpose = PURPOSE_NAME[lang][req.purpose]
    near = c["distance_km"] <= NEAR_COURSE_KM
    gentle = req.purpose == "recovery" and not c["climb"]
    names = ", ".join(WALK_ACTIVITY_NAME[a][lang] for a in match)
    if lang == "zh-CN":
        s = f"与您边走边选的活动（{names}）相连的真实地点。" if match else ""
        s += f"按照{purpose}的旅行目的挑选的路线。走完后可以顺路去附近的餐厅或小店歇歇脚。"
        s += "离新济州很近，短行程也能去。" if near else "需要乘车前往的半天路线，适合安排在比较空闲的一天。"
        return s + ("路线以平缓的林间步道为主，可以慢慢走。" if gentle else "")
    if lang == "ko":
        s = f"걸으며 고른 활동({names})과 이어지는 실제 장소예요. " if match else ""
        s += f"{purpose} 목적에 맞춰 고른 코스예요. 다 걷고 나면 근처 식당이나 가게에 들러 쉬어 갈 수 있어요. "
        s += "신제주에서 가까워 짧은 일정에도 다녀올 수 있어요." if near else "차로 이동하는 반나절 코스라 여유 있는 날에 맞아요."
        return s + (" 오르막이 적은 숲길이라 천천히 걷기 좋아요." if gentle else "")
    s = f"It links to what you picked on your walk ({names}). " if match else ""
    s += f"Picked for a trip focused on {purpose}. After the walk you can rest at a nearby place to eat or shop. "
    s += "It is close to Shin-Jeju, so it fits even a short stay." if near else "It is a half-day trip by car, best on a day with free time."
    return s + (" The trail is mostly gentle, so you can take it slowly." if gentle else "")


def _nature_courses(req: RecommendIn) -> list[RecCourse]:
    """무료 자연 코스를 규칙으로 고른다 (AI는 이유만 쓴다).
    걸으며 보기에서 고른 활동과 이어지는 코스가 맨 앞, 그다음 여행 목적이 맞는 코스, 하루 일정이면 신제주에서 가까운 코스 먼저,
    진료 후 회복이면 오름 오르막이 있는 코스는 뺀다.
    점수가 같으면 아직 안 고른 종류(숲길·오름·해변·해안)를 먼저, 그다음 가까운 코스와 먼 코스를 번갈아 골라
    숲에서 바다까지 섞이게 한다."""
    pool = []
    for i, c in enumerate(vj.courses()["items"]):
        if req.purpose == "recovery" and c["climb"]:
            continue
        near = c["distance_km"] <= NEAR_COURSE_KM
        match = [a for a in req.walk if a in c.get("activities", [])]
        score = 3 * (req.purpose in c["purposes"]) + (8 + len(match) if match else 0)  # 고른 활동이 목적·거리보다 우선
        if req.days <= 1:
            score += 2 if near else -2
        pool.append((score, i, near, c, match))
    picked: list[tuple] = []
    while pool and len(picked) < MAX_COURSES:
        best = min(pool, key=lambda x: (-x[0], sum(p[3].get("type") == x[3].get("type") for p in picked),
                                         sum(p[2] == x[2] for p in picked), x[1]))
        picked.append(best)
        pool.remove(best)
    return [RecCourse(id=c["id"], title=_i18n(c["title"]), summary=_i18n(c["summary"]), photo=c["photo"],
                      distance_km=c["distance_km"], climb=c["climb"], walk_match=match, places=c["places"],
                      reason=_course_reason(c, req, match), reason_source="template")
            for _, _, _, c, match in picked]


# ---------- 추천 이유 ----------

def _template_reason(r: RecResult, req: RecommendIn, interests: set[str]) -> str:
    lang = req.lang if req.lang in THEME_NAME else "en"
    theme = THEME_NAME[lang][r.theme]
    purpose = PURPOSE_NAME[lang][req.purpose]
    medical = any(i.business_category == "medical" for i in r.items)
    surgery = any(_is_surgery(i.program) for i in r.items)
    if surgery:
        return {
            "zh-CN": f"这是以{theme}为主的行程，总价在您的预算之内。术后第二天起只安排复诊和轻松行程，没有安排的日子为休息日。"
                     "恢复期与可进行的活动请务必与医院确认，本推荐不构成医疗建议。",
            "ko": f"{theme} 중심의 일정이고, 총액이 예산 안에 들어와요. 수술 다음 날부터는 경과 확인과 가벼운 일정만 넣었고, "
                  "일정이 없는 날은 쉬는 날이에요. 회복 기간과 활동은 꼭 병원에 직접 확인해 주세요. 이 추천은 의료 조언이 아닙니다.",
        }.get(lang, f"This {theme}-focused plan stays within your budget. From the day after surgery there are only check-ups "
                    "and light activities, and days without plans are for rest. Please confirm recovery time and activities "
                    "directly with the clinic; this is not medical advice.")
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


def _add_reasons(results: list[RecResult], req: RecommendIn, interests: set[str],
                 courses: list[RecCourse] = ()) -> None:
    for r in results:
        r.reason = _template_reason(r, req, interests)
    gen = get_generator()
    if not hasattr(gen, "recommend") or not (results or courses):
        return
    payload = [{
        "id": r.id, "kind": r.kind, "theme": r.theme, "days": r.days,
        "items": [{"day": i.day, "program": i.program.name.ko, "business": _clean(i.business_name.ko),
                   "category": i.business_category, "sub": i.program.sub, "step": i.program.step} for i in r.items],
    } for r in results]
    # 무료 자연 코스도 같은 한 번의 호출로 이유를 받는다 (id 앞에 course: 를 붙여 패키지와 겹치지 않게)
    payload += [{
        "id": f"course:{c.id}", "kind": "nature_course", "title": c.title.ko,
        "walk": [p["title"].get("ko", "") for p in c.places if p["role"] == "walk"],
        "stops": [p["title"].get("ko", "") for p in c.places if p["role"] == "stop"],
        "near_shin_jeju": c.distance_km <= NEAR_COURSE_KM, "climb": c.climb,
        "matches_walk_picks": [WALK_ACTIVITY_NAME[a]["ko"] for a in c.walk_match],
    } for c in courses]
    conditions = {"interests": sorted(interests), "purpose": req.purpose, "companion": req.companion,
                  "days": req.days, "within_budget": True,
                  "walk_picks": [WALK_ACTIVITY_NAME[a]["ko"] for a in req.walk]}  # 걸으며 보기에서 고른 활동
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
    for c in courses:
        x = ai.get(f"course:{c.id}")
        if x is not None and _safe(x.reason):
            c.reason, c.reason_source = x.reason, "ai"


# ---------- 맞는 결과가 없을 때 ----------

def _has_result(db: Session, req: RecommendIn, interests: set[str]) -> bool:
    return bool(_curated(db, req, interests) or _surgery_plans(db, req, interests) or _custom(db, req, interests))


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
    req.subs = [s for s in req.subs if s in SUB_THEME]
    req.walk = [a for a in dict.fromkeys(req.walk) if a in WALK_ACTIVITY_NAME]
    # 세부 항목만 골라도 그 업종을 고른 것으로 본다
    interests = {t for t in req.interests if t in THEMES} | set(_picked(req))
    curated = _curated(db, req, interests)
    shown_ops = {i.program.id for r in curated for i in r.items if _is_surgery(i.program)}
    results = curated + _surgery(db, req, interests, shown_ops) + _custom(db, req, interests)
    courses = _nature_courses(req)  # 제주 숲길에서 바다까지 (비짓제주 데이터가 없으면 빈 목록)
    _add_reasons(results, req, interests, courses)
    # 고른 것을 모두 담은 탭 패키지가 예산·일수 때문에 빠졌으면 그 패키지 기준으로, 아니면 수술 일정 기준으로 안내
    hint = _better_hint(db, req, curated) if results else None
    if hint is None and results and "surgery" in req.subs and not any(_is_surgery(i.program) for r in results for i in r.items):
        hint = _surgery_hint(db, req, interests)
    return RecommendOut(results=results, courses=courses, suggestion=None if results else _suggestion(db, req, interests),
                        surgery_hint=hint, ai_mode=get_settings().ai_mode)
