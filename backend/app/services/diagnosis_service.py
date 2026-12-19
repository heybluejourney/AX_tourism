"""S06 해외 홍보 자가진단. AI 없이 규칙으로 계산한다.

답은 yes / no / unknown. 점수 = '예' 개수 / 질문 수 × 100.
'예'라고 답한 일부 항목(예약·결제·외국어 응대)은 S09 검사에서 '확인된 정보'로 쓴다.
"""

QUESTIONS = [
    {"id": "intro_material", "text": "중국어(간체)나 영어로 된 업체 소개 자료가 있나요?",
     "tip": "변환 단계에서 한국어 소개를 간체·영문으로 만들어 드려요."},
    {"id": "price_public", "text": "대표 프로그램의 가격을 공개하고 있나요?",
     "tip": "가격이 없으면 해외 고객이 비교하기 어려워요. 정보 입력에서 가격을 꼭 넣어 주세요."},
    {"id": "booking", "text": "외국인이 예약하거나 문의할 방법이 있나요? (위챗, 이메일, 예약 페이지 등)",
     "tip": "예약 방법이 확인되지 않으면 콘텐츠에 '예약 가능'이라고 쓰지 않아요."},
    {"id": "language", "text": "중국어나 영어로 응대할 수 있나요?",
     "tip": "응대가 어렵다면 콘텐츠에 '중국어 응대'를 쓰지 않고, 번역 앱 안내 등을 준비해 주세요."},
    {"id": "photo_rights", "text": "매장·프로그램 사진을 홍보에 쓸 권한이 있나요?",
     "tip": "직접 찍은 사진이나 사용 허락을 받은 사진만 올려 주세요."},
    {"id": "sns_account", "text": "샤오홍슈나 따종디엔핑 계정이 있나요?",
     "tip": "계정이 없어도 콘텐츠는 만들 수 있어요. 게시는 계정을 만든 뒤 직접 해 주세요."},
    {"id": "payment", "text": "알리페이·위챗페이·해외카드 결제가 되나요?",
     "tip": "결제 수단이 확인되지 않으면 콘텐츠에 결제 안내를 넣지 않아요."},
    {"id": "medical_registration", "text": "외국인환자 유치 의료기관으로 등록되어 있나요?", "medical_only": True,
     "tip": "외국인 환자를 유치·광고하려면 등록이 필요할 수 있어요. 담당 기관에 먼저 확인해 주세요."},
]

ANSWERS = ("yes", "no", "unknown")


def questions_for(category: str) -> list[dict]:
    return [q for q in QUESTIONS if not q.get("medical_only") or category == "medical"]


def evaluate(category: str, answers: dict) -> dict:
    qs = questions_for(category)
    clean = {q["id"]: answers.get(q["id"]) if answers.get(q["id"]) in ANSWERS else "unknown" for q in qs}
    yes = sum(v == "yes" for v in clean.values())
    score = round(yes / len(qs) * 100)
    if score >= 75:
        level, summary = "ready", "해외 홍보를 바로 시작할 수 있어요."
    elif score >= 40:
        level, summary = "partial", "몇 가지만 보완하면 해외 홍보를 시작할 수 있어요."
    else:
        level, summary = "starting", "기본 정보부터 차근차근 준비해 봐요."
    gaps = [{"id": q["id"], "question": q["text"], "answer": clean[q["id"]], "tip": q["tip"]}
            for q in qs if clean[q["id"]] != "yes"]
    return {"category": category, "answers": clean, "score": score, "level": level,
            "summary": summary, "gaps": gaps, "total": len(qs), "yes": yes}


def confirmed(diagnosis: dict) -> set[str]:
    """자가진단에서 '예'라고 답한 항목 id."""
    return {k for k, v in (diagnosis or {}).get("answers", {}).items() if v == "yes"}
