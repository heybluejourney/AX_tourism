"""가짜 생성기. 키 없이 변환 흐름을 시연하려고 쓴다. 문장은 고정 틀이고 번역 품질 검토 대상이 아니다.

프로그램명은 작은 용어집으로만 옮기고, 모르는 낱말이 있으면 （待翻译）/(to be translated) 를 붙인다.
"""
from app.schemas.onboarding import ContentDraft, ProgramTranslation

# 한국어 → (간체, 영어). 긴 낱말을 먼저 찾는다.
GLOSSARY = {
    "필라테스": ("普拉提", "Pilates"), "건강검진": ("体检", "Health Checkup"), "스트레칭": ("拉伸", "Stretching"),
    "에스테틱": ("美容护理", "Esthetic"), "페디큐어": ("美足", "Pedicure"), "매니큐어": ("美甲", "Manicure"),
    "마사지": ("按摩", "Massage"), "아로마": ("芳香", "Aroma"), "클래스": ("课程", "Class"),
    "리프팅": ("提拉", "Lifting"), "레이저": ("激光", "Laser"), "명상": ("冥想", "Meditation"),
    "요가": ("瑜伽", "Yoga"), "스파": ("水疗", "Spa"), "족욕": ("足浴", "Foot Bath"), "녹차": ("绿茶", "Green Tea"),
    "다도": ("茶道", "Tea Ceremony"), "네일": ("美甲", "Nail"), "헤어": ("美发", "Hair"), "피부": ("皮肤", "Skin"),
    "수분": ("补水", "Hydration"), "수액": ("输液", "IV Drip"), "상담": ("咨询", "Consultation"),
    "관리": ("护理", "Care"), "체험": ("体验", "Experience"), "검진": ("体检", "Checkup"), "자세": ("体态", "Posture"),
    "감귤": ("柑橘", "Tangerine"), "제주": ("济州", "Jeju"), "1일": ("一日", "One-Day"), "1:1": ("一对一", "1:1"),
    "차": ("茶", "Tea"),
}

CATEGORY_ZH = {"medical": "医疗", "beauty": "美容", "healing": "疗愈", "wellness": "康养"}
CATEGORY_EN = {"medical": "medical", "beauty": "beauty", "healing": "healing", "wellness": "wellness"}
CATEGORY_KO = {"medical": "의료", "beauty": "뷰티", "healing": "힐링", "wellness": "웰니스"}


def translate(name: str) -> tuple[str, str]:
    """원문 순서대로 용어집 낱말을 찾아 옮긴다. 모르는 낱말이 남으면 '번역 전' 표시를 붙인다."""
    keys = sorted(GLOSSARY, key=len, reverse=True)
    zh, en, leftover, i = [], [], False, 0
    while i < len(name):
        key = next((k for k in keys if name.startswith(k, i)), None)
        if key:
            zh.append(GLOSSARY[key][0])
            en.append(GLOSSARY[key][1])
            i += len(key)
        else:
            if name[i].strip() and name[i] not in "+·,()&-/":
                leftover = True
            i += 1
    if not zh:
        return f"{name}（待翻译）", f"{name} (to be translated)"
    if leftover:
        return "".join(zh) + "（待翻译）", " ".join(en) + " (to be translated)"
    return "".join(zh), " ".join(en)


class FakeGenerator:
    name = "fake"

    def generate(self, channel: str, facts: dict) -> ContentDraft:
        cat_zh = CATEGORY_ZH.get(facts["category"], "康养")
        cat_ko = CATEGORY_KO.get(facts["category"], "웰니스")
        name_zh = facts["name_zh"] or f"{facts['name_ko']}（中文名待确认）"
        name_en = facts["name_en"] or f"{facts['name_ko']} (English name to be confirmed)"
        programs = []
        for i, p in enumerate(facts["programs"]):
            zh, en = translate(p["name_ko"])
            programs.append(ProgramTranslation(index=i, name_zh=zh, name_en=en if channel == "platform" else "",
                                               name_ko_back=p["name_ko"]))
        first = programs[0].name_zh if programs else cat_zh
        first_ko = facts["programs"][0]["name_ko"] if facts["programs"] else cat_ko

        if channel == "platform":
            return ContentDraft(
                strategy_ko="방문객 화면(2번 탭)에 올라갈 소개예요. 업종과 대표 프로그램을 짧게 알려요.",
                name_zh=name_zh, name_en=name_en,
                title_zh=f"济州{cat_zh} · {first}", title_ko=f"제주 {cat_ko} · {first_ko}",
                body_zh=f"位于济州的{cat_zh}商家，提供{first}等项目。具体项目与价格请以商家确认的信息为准。",
                body_ko=f"제주에 있는 {cat_ko} 업체로, {first_ko} 등의 프로그램을 제공합니다. 자세한 프로그램과 가격은 업체가 확인한 정보를 따릅니다.",
                body_en=f"A {CATEGORY_EN.get(facts['category'], 'wellness')} partner in Jeju offering programs such as {programs[0].name_en if programs else 'wellness programs'}. Please refer to the partner's confirmed details for programs and prices.",
                programs=programs,
            )
        if channel == "xiaohongshu":
            return ContentDraft(
                strategy_ko="샤오홍슈는 여행 전 '어디 갈까'를 찾는 곳이라, 지역과 체험 이유를 앞에 두고 업체가 직접 소개하는 말투로 써요.",
                name_zh=name_zh, name_en="",
                title_zh=f"济州旅行｜在{cat_zh}小店慢慢放松", title_ko=f"제주 여행 | {cat_ko} 가게에서 천천히 쉬어 가기",
                body_zh=(f"你好，这里是济州的{name_zh}。我们想把店里的{first}介绍给来济州旅行的朋友。"
                         "在行程中留一点时间给自己，安静地放松一下。我们会用心准备每一次体验，让你在济州的自然里感受慢下来的节奏。"
                         "如果你正在规划济州的行程，可以把这里加入路线，在散步或自驾的间隙来坐一坐。"
                         "项目内容和店铺信息整理在下方，以商家确认的信息为准。"
                         "本笔记为商家发布的信息。"),
                body_ko=(f"안녕하세요, 제주의 {facts['name_ko']}입니다. 제주를 여행하는 분들께 저희 {first_ko}을(를) 소개하고 싶습니다. "
                         "여행 중에 자신을 위한 시간을 조금 남겨 조용히 쉬어 가세요. 매번의 체험을 정성껏 준비해, 제주의 자연 속에서 느려지는 리듬을 느끼실 수 있게 하겠습니다. "
                         "제주 일정을 짜고 계신다면 산책이나 드라이브 중간에 들러 보세요. 프로그램과 가게 정보는 아래에 정리했고, 업체가 확인한 정보를 따릅니다. "
                         "이 노트는 업체가 올린 정보입니다."),
                hashtags_zh=["济州岛旅行", f"济州{cat_zh}", "韩国旅行"], hashtags_ko=["제주도여행", f"제주{cat_ko}", "한국여행"],
                programs=programs,
            )
        return ContentDraft(
            strategy_ko="따종디엔핑은 방문 직전에 정보를 확인하는 곳이라, 업종·대표 프로그램을 사실 위주로 적어요.",
            name_zh=name_zh, name_en="",
            title_zh=f"{name_zh}｜济州{cat_zh}", title_ko=f"{facts['name_ko']} | 제주 {cat_ko}",
            body_zh=(f"本店位于济州，是一家{cat_zh}商家，主要提供{first}等项目。店内环境整洁安静，适合旅途中前来体验，"
                     "也欢迎和家人朋友一起来感受济州的慢节奏。"
                     "项目及营业信息请以商家确认的资料为准。本介绍为商家提供的信息。"),
            body_ko=(f"제주에 있는 {cat_ko} 업체로, 주로 {first_ko} 등의 프로그램을 제공합니다. 깔끔하고 조용한 공간이라 여행 중 들러 체험하기 좋고, "
                     "가족·친구와 함께 제주의 느린 리듬을 느끼기에도 좋습니다. "
                     "프로그램과 영업 정보는 업체가 확인한 자료를 따릅니다. 이 소개는 업체가 제공한 정보입니다."),
            programs=programs,
        )
