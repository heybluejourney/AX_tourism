"""업종(관심사)별 세부 항목. 프로그램마다 sub 하나를 가진다.

- 의료: procedure 간단 시술(보톡스·필러·레이저) / surgery 수술(쌍꺼풀·코·양악·안면거상, 회복 기간 필요) / checkup 검진·한방·치과
- 뷰티: cosmetics 화장품 체험·쇼핑 / esthetic 에스테틱(피부·바디·복합) / nail 네일 / hair 헤어·두피 / makeup 메이크업·퍼스널컬러
- 힐링: craft 공예·만들기 클래스 / cooking 요리·베이킹 클래스
- 웰니스: yoga 요가·필라테스 / meditation 명상·티 / bodytherapy 바디테라피(스파·마사지) / fitness 운동·건강관리

화면(frontend/js/recommend.js 의 REC_SUBS)과 같은 목록을 쓴다. 바꾸면 함께 고칠 것.
"""
SUBS: dict[str, tuple[str, ...]] = {
    "medical": ("procedure", "surgery", "checkup"),
    "beauty": ("cosmetics", "esthetic", "nail", "hair", "makeup"),
    "healing": ("craft", "cooking"),
    "wellness": ("yoga", "meditation", "bodytherapy", "fitness"),
}
SUB_THEME = {sub: theme for theme, subs in SUBS.items() for sub in subs}

# 방문객이 직접 골랐을 때만 추천하는 세부 항목 (수술은 '의료'만 골라서는 넣지 않는다)
OPT_IN_SUBS = {"surgery"}
# 회복 일수가 적혀 있지 않은 수술(4번 탭 신규 입점 등)에 쓰는 기본값
DEFAULT_RECOVERY_DAYS = 7

# 세부 항목 대표 이미지 (database/image). 규칙으로 묶는 맞춤 패키지·수술 일정에 쓴다.
SUB_IMAGE = {
    "procedure": "pkg-esthetic1.jpg", "surgery": "pkg-rest.jpg", "checkup": "pkg-medical.jpg",
    "cosmetics": "pkg-beauty4.jpg", "esthetic": "pkg-esthetic2.jpg", "nail": "pkg-beauty1.jpg",
    "hair": "pkg-beauty3.jpg", "makeup": "pkg-beauty2.jpg",
    "craft": "pkg-healing.jpg", "cooking": "pkg-class.jpg",
    "yoga": "pkg-wellness.jpg", "meditation": "pkg-wellness2.jpg", "bodytherapy": "pkg-recovery.jpg",
    "fitness": "pkg-spa.jpg",
}

# 업체 대표 사진 (database/image, Gemini로 만든 시연용). 업체 종류(subtype)마다 1~2장, 같은 종류 업체끼리는 id 로 번갈아 쓴다.
SUBTYPE_IMAGES: dict[str, list[str]] = {
    # 의료
    "clinic": ["pkg-medical.jpg", "pkg-recovery2.jpg"], "dental": ["pkg-medical.jpg"],
    "dermatology": ["pkg-recovery2.jpg", "pkg-esthetic1.jpg"], "korean_medicine": ["pkg-tea2.jpg"],
    "plastic_surgery": ["pkg-medical2.jpg", "pkg-recovery.jpg"],
    # 뷰티
    "cosmetics_store": ["pkg-beauty4.jpg", "pkg-beauty3.jpg"], "esthetic": ["pkg-esthetic3.jpg"],
    "hair_salon": ["pkg-beauty3.jpg", "pkg-beauty2.jpg"], "lash": ["pkg-beauty2.jpg"], "makeup_studio": ["pkg-beauty2.jpg"],
    "manicure": ["pkg-beauty6.jpg"], "pedicure": ["pkg-beauty1.jpg"], "personal_color": ["pkg-beauty5.jpg"], "scalp_care": ["pkg-beauty3.jpg"],
    # 힐링 (공예·요리 클래스)
    "baking_class": ["pkg-class2.jpg"], "candle_craft": ["pkg-healing.jpg"], "cooking_class": ["pkg-class.jpg", "pkg-class2.jpg"],
    "flower_tea_class": ["pkg-tea1.jpg"], "glass_craft": ["pkg-healing2.jpg"], "natural_dyeing": ["pkg-healing.jpg"],
    "pottery": ["pkg-healing2.jpg"], "rice_cake_class": ["pkg-class2.jpg"], "stone_craft": ["pkg-healing.jpg"], "woodwork": ["pkg-healing2.jpg"],
    # 웰니스
    "aqua_fitness": ["pkg-spa4.jpg"], "aroma_therapy": ["pkg-esthetic2.jpg"], "foot_bath": ["pkg-rest2.jpg", "pkg-spa2.jpg"],
    "health_care": ["pkg-wellness3.jpg"], "jjimjilbang": ["pkg-recovery.jpg"], "massage": ["pkg-esthetic2.jpg"],
    "meditation": ["pkg-wellness2.jpg", "pkg-rest4.jpg"], "nutrition_coaching": ["pkg-spa.jpg"], "personal_training": ["pkg-wellness3.jpg"],
    "pilates": ["pkg-wellness3.jpg"], "sound_bath": ["pkg-wellness2.jpg"], "spa": ["pkg-spa3.jpg", "pkg-spa.jpg"],
    "stretching_studio": ["pkg-wellness.jpg"], "tea_house": ["pkg-tea3.jpg", "pkg-rest4.jpg"], "yoga": ["pkg-wellness.jpg", "pkg-wellness2.jpg"],
}
CATEGORY_IMAGE = {"medical": "pkg-medical.jpg", "beauty": "pkg-esthetic3.jpg", "healing": "pkg-class.jpg", "wellness": "pkg-spa2.jpg"}


def business_image(business_id: str, category: str, subtype: str | None) -> str:
    """업체 대표 사진 주소 (/media/...). 종류에 맞는 사진이 없으면(4번 탭 신규 입점 등) 업종 대표 사진."""
    pics = SUBTYPE_IMAGES.get(subtype or "")
    if not pics:
        return f"/media/{CATEGORY_IMAGE.get(category, 'pkg-spa2.jpg')}"
    return f"/media/{pics[sum(map(ord, business_id)) % len(pics)]}"


DEFAULT_SUB = {"medical": "procedure", "beauty": "esthetic", "healing": "craft", "wellness": "bodytherapy"}
# 4번 탭 신규 입점 업체 프로그램은 이름으로 세부 항목을 짐작한다 (업종 안에서만)
KEYWORDS: list[tuple[str, tuple[str, ...]]] = [
    ("surgery", ("수술", "거상", "양악", "코 성형", "쌍꺼풀")),
    ("procedure", ("보톡스", "필러", "레이저", "리프팅", "주름", "시술", "토닝")),
    ("checkup", ("검진", "한방", "한의", "침", "뜸", "추나", "수액", "치과", "스케일링", "미백")),
    ("cosmetics", ("화장품", "코스메틱")),
    ("nail", ("네일", "매니큐어", "페디큐어")),
    ("hair", ("헤어", "두피", "미용실", "드라이")),
    ("makeup", ("메이크업", "퍼스널", "속눈썹")),
    ("esthetic", ("에스테틱", "피부 관리", "바디 관리", "얼굴 관리")),
    ("cooking", ("요리", "쿠킹", "베이킹", "떡", "디저트", "김밥")),
    ("craft", ("공예", "공방", "만들기", "목공", "유리", "도자기", "캔들", "염색", "클래스")),
    ("yoga", ("요가", "필라테스")),
    ("meditation", ("명상", "다도", "차 ", "사운드")),
    ("bodytherapy", ("마사지", "스파", "족욕", "아로마", "찜질", "테라피")),
    ("fitness", ("트레이닝", "PT", "스트레칭", "식단", "피트니스", "운동")),
]


def guess_sub(category: str, name_ko: str) -> str:
    allowed = SUBS.get(category, ())
    for sub, words in KEYWORDS:
        if sub in allowed and any(w in name_ko for w in words):
            return sub
    return DEFAULT_SUB.get(category, "")
