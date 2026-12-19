"""S09 자동 검사. 골목너머(china_marketing) 검수 규칙을 웰니스·의료 업종에 맞게 옮겼다.

- BLOCK : 고치기 전에는 승인·내보내기 불가
- REVIEW: 사장님이 '확인함'을 눌러야 승인 가능
- PASS  : 이 검사에서는 문제 없음 (플랫폼 승인 보장 아님)
"""
import re

from app.services.diagnosis_service import confirmed as confirmed_items

PASS, REVIEW, BLOCK = "PASS", "REVIEW", "BLOCK"

REVIEW_LIKE = ["亲测", "我吃了", "我去了", "我们去了", "强烈推荐", "五星好评", "好评", "探店",
               "顾客都说", "网友说", "打卡", "种草"]
XHS_SOFT = ["打卡", "种草"]  # 샤오홍슈에서는 업체도 쓰는 말: 막지 않고 확인만
INCENTIVE = ["好评返现", "返现", "晒图送", "评价送", "打卡送", "好评送"]
RANKING = ["第一", "No.1", "NO.1", "最好", "最正宗", "排名", "榜单", "官方推荐", "官方认证", "获奖", "冠军",
           "爆款", "网红", "热门", "人气王", "超火", "排队", "必去", "必打卡", "best in", "number one", "#1"]
EFFICACY = ["治愈", "根治", "保证效果", "效果保证", "无副作用", "零风险", "100%", "百分百", "立竿见影",
            "cure", "guarantee", "no side effect", "risk-free", "100 percent"]
# 의료광고 규정(의료법 제56조 취지): 전후 비교, 할인·무료 유인, 환자 후기, 비교 광고, 안전·무통 보장
MEDICAL_BLOCK = ["前后对比", "术前术后", "对比照", "优惠", "打折", "折扣", "特价", "限时", "免费", "患者评价",
                 "患者好评", "无痛", "最安全", "比其他医院", "before and after", "discount", "% off", "free ",
                 "painless", "safest"]
# 자가진단에서 '예'라고 답해야 쓸 수 있는 정보
UNCONFIRMED = {
    "booking": (["预约", "预订", "订位", "booking", "book now", "reservation"], "예약 방법"),
    "payment": (["支付宝", "微信支付", "银联", "刷卡", "alipay", "wechat pay"], "외국인 결제"),
    "language": (["中文服务", "中文接待", "中文咨询", "会说中文", "chinese-speaking", "english-speaking"], "외국어 응대"),
}
PRICE_TIME = re.compile(
    r"\d[\d,，.]*\s*(韩元|元|块|₩|원|won|krw)|₩\s*\d|\d{1,2}\s*[:：点]\s*\d{0,2}",
    re.IGNORECASE,
)
DIGIT = re.compile(r"[0-9０-９]")
LENGTH = {"platform": (40, 250), "xiaohongshu": (150, 600), "dianping": (80, 220)}


def _c(rule, status, target, reason, evidence=None, fix=None):
    return {"rule": rule, "status": status, "target": target, "reason": reason, "evidence": evidence, "fix": fix}


def _find(text: str, words) -> list[str]:
    low = text.lower()
    return [w for w in words if w.lower() in low]


def _text_checks(channel: str, target: str, text: str, app) -> list[dict]:
    out = []
    if not text.strip():
        return [_c("EMPTY", BLOCK, target, "문구가 비어 있습니다.", fix="문구를 채워 주세요.")]
    xhs = channel == "xiaohongshu"
    hits = _find(text, [w for w in REVIEW_LIKE if not (xhs and w in XHS_SOFT)])
    if hits:
        out.append(_c("REVIEW-LIKE", BLOCK, target, "손님 후기처럼 보이는 표현은 쓸 수 없습니다.", ", ".join(hits),
                      "업체가 직접 소개하는 문장으로 바꿔 주세요."))
    soft = _find(text, XHS_SOFT) if xhs else []
    if soft:
        out.append(_c("REVIEW-TONE", REVIEW, target, "손님 체험담처럼 읽히지 않는지 확인해 주세요.", ", ".join(soft)))
    hits = _find(text, INCENTIVE)
    if hits:
        out.append(_c("INCENTIVE", BLOCK, target, "리뷰 대가 제공으로 보이는 표현입니다.", ", ".join(hits), "해당 표현을 지워 주세요."))
    hits = _find(text, RANKING)
    if hits:
        out.append(_c("RANKING", BLOCK, target, "확인되지 않은 순위·인기·최상급 주장입니다.", ", ".join(hits),
                      "순위·인기 표현을 빼 주세요."))
    hits = _find(text, EFFICACY)
    if hits:
        out.append(_c("EFFICACY", BLOCK, target, "효과를 보장하는 표현은 쓸 수 없습니다.", ", ".join(hits),
                      "효과 보장 표현을 빼고 프로그램 내용만 소개해 주세요."))
    if app.category == "medical":
        hits = _find(text, MEDICAL_BLOCK)
        if hits:
            out.append(_c("MEDICAL-AD", BLOCK, target,
                          "의료광고 규정상 전후 비교·할인·무료·환자 후기·비교·무통 보장 표현은 쓸 수 없습니다.",
                          ", ".join(hits), "해당 표현을 지워 주세요."))
    ok = confirmed_items(app.diagnosis)
    for key, (words, label) in UNCONFIRMED.items():
        hits = _find(text, words)
        if hits and key not in ok:
            out.append(_c("UNCONFIRMED", BLOCK, target, f"자가진단에서 확인되지 않은 정보({label})가 들어 있습니다.",
                          ", ".join(hits), f"{label}을(를) 빼거나, 자가진단에서 '예'로 고친 뒤 다시 만들어 주세요."))
    m = PRICE_TIME.search(text)
    if m:
        out.append(_c("PRICE-IN-TEXT", BLOCK, target, "가격·시간은 문장에 쓰지 않습니다. 시스템이 입력값으로 따로 붙입니다.",
                      m.group(0), "문장에서 숫자를 빼 주세요."))
    elif DIGIT.search(text):
        out.append(_c("DIGIT", REVIEW, target, "문장에 숫자가 있습니다. 사실인지 확인해 주세요.", DIGIT.search(text).group(0)))
    return out


def run_checks(content, app) -> list[dict]:
    d = content.draft
    ch = content.channel
    out = []
    if content.facts_version != app.facts_version:
        out.append(_c("FACTS-CHANGED", BLOCK, "facts", "업체 정보가 바뀌었습니다. 콘텐츠를 다시 만들어 주세요.",
                      f"콘텐츠 v{content.facts_version} / 업체 정보 v{app.facts_version}", "다시 만들기를 눌러 주세요."))

    texts = [("title_zh", d.get("title_zh", "")), ("body_zh", d.get("body_zh", ""))]
    if ch == "platform":
        texts += [("body_en", d.get("body_en", "")), ("name_zh", d.get("name_zh", "")), ("name_en", d.get("name_en", ""))]
    if ch == "xiaohongshu":
        texts.append(("hashtags_zh", " ".join(d.get("hashtags_zh", []))))
    for target, text in texts:
        out += _text_checks(ch, target, text, app)

    # 상호: 사장님이 준 값과 같은지, 아니면 AI 후보인지
    for lang in ("zh", "en") if ch == "platform" else ("zh",):
        given = getattr(app, f"name_{lang}")
        got = d.get(f"name_{lang}", "")
        label = "중국어" if lang == "zh" else "영문"
        if given and got != given:
            out.append(_c("NAME", BLOCK, f"name_{lang}", f"{label} 상호가 입력값과 다릅니다.", got, given))
        elif not given:
            out.append(_c("NAME", REVIEW, f"name_{lang}", f"{label} 상호는 입력값이 없어 만든 후보입니다. 맞는지 확인해 주세요.", got))

    # 프로그램 번역: 입력한 프로그램 전부가 있어야 한다
    trans = {p["index"]: p for p in d.get("programs", [])}
    for i, p in enumerate(app.programs):
        t = trans.get(i)
        target = f"program[{i}]"
        if t is None or not t.get("name_zh"):
            out.append(_c("PROGRAM", BLOCK, target, "프로그램 번역이 빠졌습니다.", p["name_ko"], "다시 만들어 주세요."))
            continue
        if ch == "platform" and not t.get("name_en"):
            out.append(_c("PROGRAM", BLOCK, target, "프로그램 영문 이름이 빠졌습니다.", p["name_ko"]))
        if "待翻译" in t["name_zh"] or "to be translated" in t.get("name_en", ""):
            out.append(_c("PROGRAM", REVIEW, target, "번역이 덜 된 프로그램명입니다. 고쳐 주세요.", t["name_zh"]))
        if DIGIT.search(t["name_zh"]) and not DIGIT.search(p["name_ko"]):
            out.append(_c("PROGRAM", BLOCK, target, "원문에 없는 숫자가 프로그램명에 들어 있습니다.", t["name_zh"]))

    lo, hi = LENGTH[ch]
    n = len(d.get("body_zh", ""))
    if not lo <= n <= hi:
        out.append(_c("LENGTH", REVIEW, "body_zh", f"본문 길이는 {lo}~{hi}자를 권장합니다.", f"{n}자"))
    if ch == "xiaohongshu" and not 3 <= len(d.get("hashtags_zh", [])) <= 8:
        out.append(_c("HASHTAGS", REVIEW, "hashtags_zh", "해시태그는 3~8개를 권장합니다.", f"{len(d.get('hashtags_zh', []))}개"))
    if app.category == "medical":
        out.append(_c("MEDICAL-REVIEW", REVIEW, "all",
                      "의료광고는 게시 전 사전심의 대상일 수 있습니다. 게시 전에 확인해 주세요."))
    out.append(_c("POLICY", REVIEW, "all", "플랫폼 규정 준수를 자동으로 보장하지 않습니다. 게시 전에 현재 규정을 확인해 주세요."))
    if not any(c["status"] == BLOCK for c in out):
        out.insert(0, _c("AUTO", PASS, "all", "자동 검사에서 막히는 표현이 없습니다."))
    return out


def summary(checks: list[dict]) -> str:
    if any(c["status"] == BLOCK for c in checks):
        return BLOCK
    if any(c["status"] == REVIEW for c in checks):
        return REVIEW
    return PASS
