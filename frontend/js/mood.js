/*
 * 1분 여행 무드 체크 (방문객 화면, 한국어·간체·영문)
 *   홈에 처음 들어오면 팝업으로 바로 시작 (이번 방문에 한 번, 건너뛰기 가능). 건너뛰면 홈 맨 위 배너로 나중에 할 수 있다.
 *   #mood            질문 5개 (색 → 장면 → 마음 날씨 → 몸 배터리 → 속도·동행)
 *   #mood/result     결과: 지금 나의 마음 + 상태(게이지 3개) + 캐릭터 + 3일 흐름
 *   #mood/<캐릭터>    공유 링크로 들어온 화면 (게이지 없이 캐릭터와 3일 흐름만)
 *   결과를 보면 2번 탭(웰니스관광)이 그 캐릭터에 맞춰 바뀐다 (renderCharPackages). "전체 보기"로 원래 목록.
 *
 * 지킬 것
 * - 진단이 아니라 여행 취향을 고르는 재미용 테스트. 증상·병명·약·임신 여부는 묻지 않는다.
 * - 답변은 저장하지 않고 이 화면(브라우저 메모리)에서만 계산한다. 서버에 보내지 않는다 (새로고침하면 사라짐).
 * - 캐릭터 맞춤 목록에 시술·수술 같은 의료 업체는 넣지 않는다.
 * - AI 추천(3번 탭)과는 따로 움직인다. 캐릭터와 업체 고르기는 아래 규칙(점수표·하루 테마)으로만 한다.
 */
const MOOD_STEPS = 5;

// 색마다 그 색이 담긴 제주 사진 (database/image/color-*.jpg). 사진이 없으면 단색 동그라미로 보인다.
const MOOD_COLORS = [
  { id: "sea", hex: "#2f6f8f", img: "/media/color-sea.jpg" },
  { id: "forest", hex: "#3f7a52", img: "/media/color-forest.jpg" },
  { id: "tangerine", hex: "#e8892f", img: "/media/color-tangerine.jpg" },
  { id: "camellia", hex: "#c0393f", img: "/media/color-camellia.jpg" },
  { id: "basalt", hex: "#5d625e", img: "/media/color-basalt.jpg" },
  { id: "canola", hex: "#e7c43a", img: "/media/color-canola.jpg" },
];

// 색 동그라미: 바탕은 그 색, 위에 제주 사진 (사진이 없거나 못 불러오면 색만 남는다)
function moodSwatch(c) {
  const img = el("img", { src: c.img, alt: "", loading: "lazy", decoding: "async" });
  img.addEventListener("error", () => img.remove());
  return el("span", { class: "swatch", style: `background:${c.hex}` }, img);
}
// 장면 사진은 패키지 이미지(database/image)를 다시 쓴다
const MOOD_SCENES = [
  { id: "meditation", img: "/media/pkg-wellness2.jpg" }, { id: "spa", img: "/media/pkg-recovery.jpg" },
  { id: "craft", img: "/media/pkg-healing.jpg" }, { id: "cooking", img: "/media/pkg-class.jpg" },
  { id: "beauty", img: "/media/pkg-beauty2.jpg" }, { id: "pool", img: "/media/pkg-spa.jpg" },
];
const MOOD_WEATHER = [
  { id: "sunny", icon: "sun" }, { id: "cloudy", icon: "cloud" }, { id: "rainy", icon: "rain" }, { id: "windy", icon: "wind" },  // [F-15] 이모지 → SVG 아이콘 이름
];

// 캐릭터: 색·상징 그림·이미지(char-*.jpg, 없으면 상징 그림)와 3일 흐름.
// days: 하루 테마마다 업체 종류(subtype). 2번 탭 캐릭터 맞춤 목록이 이 순서대로 업체를 보여 준다.
const MOOD_CHARS = {
  sumbi: { color: "#2f6f8f", emblem: "🌊", img: "/media/char-sumbi.jpg", days: [
    { ko: "쉬기", zh: "休息", en: "Rest", hint_ko: "족욕·다도", hint_zh: "足浴·茶道", hint_en: "foot baths & tea", kinds: ["foot_bath", "tea_house"] },
    { ko: "풀기", zh: "放松", en: "Release", hint_ko: "스파·마사지·찜질", hint_zh: "水疗·按摩·汗蒸", hint_en: "spa, massage & sauna", kinds: ["spa", "massage", "aroma_therapy", "jjimjilbang"] },
    { ko: "숨 고르기", zh: "调整呼吸", en: "Breathe", hint_ko: "명상·사운드배스", hint_zh: "冥想·颂钵", hint_en: "meditation & sound bath", kinds: ["meditation", "sound_bath"] },
  ] },
  camellia: { color: "#c0393f", emblem: "🌺", img: "/media/char-camellia.jpg", days: [
    { ko: "피부", zh: "肌肤", en: "Skin", hint_ko: "에스테틱·두피 관리", hint_zh: "美容护理·头皮护理", hint_en: "esthetics & scalp care", kinds: ["esthetic", "scalp_care"] },
    { ko: "손발", zh: "手足", en: "Hands & feet", hint_ko: "네일·페디큐어", hint_zh: "美甲·足部护理", hint_en: "nails & pedicure", kinds: ["manicure", "pedicure"] },
    { ko: "나만의 색", zh: "专属色彩", en: "Your colors", hint_ko: "퍼스널컬러·메이크업·헤어", hint_zh: "个人色彩·彩妆·美发", hint_en: "personal color, makeup & hair", kinds: ["personal_color", "makeup_studio", "lash", "hair_salon", "cosmetics_store"] },
  ] },
  gyul: { color: "#e8892f", emblem: "🍊", img: "/media/char-gyul.jpg", days: [
    { ko: "만들기", zh: "动手做", en: "Make", hint_ko: "공예 클래스", hint_zh: "手工课", hint_en: "craft classes", kinds: ["glass_craft", "candle_craft", "pottery", "woodwork", "natural_dyeing", "stone_craft", "flower_tea_class"] },
    { ko: "맛보기", zh: "尝一尝", en: "Taste", hint_ko: "쿠킹 클래스", hint_zh: "烹饪课", hint_en: "cooking classes", kinds: ["cooking_class"] },
    { ko: "가져가기", zh: "带回家", en: "Take home", hint_ko: "베이킹·오메기떡", hint_zh: "烘焙·奥美基糕", hint_en: "baking & rice cakes", kinds: ["baking_class", "rice_cake_class"] },
  ] },
  halla: { color: "#3f7a52", emblem: "🍃", img: "/media/char-halla.jpg", days: [
    { ko: "깨우기", zh: "唤醒", en: "Wake up", hint_ko: "요가", hint_zh: "瑜伽", hint_en: "yoga", kinds: ["yoga"] },
    { ko: "움직이기", zh: "动起来", en: "Move", hint_ko: "필라테스·PT", hint_zh: "普拉提·私教", hint_en: "Pilates & PT", kinds: ["pilates", "personal_training"] },
    { ko: "정리하기", zh: "整理", en: "Cool down", hint_ko: "아쿠아·스트레칭·식단", hint_zh: "水中健身·拉伸·饮食", hint_en: "aqua, stretching & diet", kinds: ["aqua_fitness", "stretching_studio", "health_care", "nutrition_coaching"] },
  ] },
  dol: { color: "#5d625e", emblem: "🪨", img: "/media/char-dol.jpg", days: [
    { ko: "데우기", zh: "暖身", en: "Warm up", hint_ko: "한방차·족욕·찜질", hint_zh: "韩方茶·足浴·汗蒸", hint_en: "herbal tea, foot baths & sauna", kinds: ["tea_house", "foot_bath", "jjimjilbang"] },
    { ko: "바로 세우기", zh: "调整体态", en: "Realign", hint_ko: "자세 관리·스트레칭", hint_zh: "体态管理·拉伸", hint_en: "posture care & stretching", kinds: ["health_care", "stretching_studio"] },
    { ko: "가라앉히기", zh: "静下来", en: "Settle", hint_ko: "명상·사운드배스", hint_zh: "冥想·颂钵", hint_en: "meditation & sound bath", kinds: ["meditation", "sound_bath"] },
  ] },
};
const MOOD_CHAR_ORDER = ["sumbi", "dol", "camellia", "gyul", "halla"]; // 점수가 같을 때 앞쪽

// 점수표: 답 하나마다 캐릭터에 점수를 더한다
const MOOD_POINTS = {
  color: { sea: { sumbi: 2, halla: 1 }, forest: { halla: 2, dol: 1 }, tangerine: { gyul: 3 },
    camellia: { camellia: 3 }, basalt: { dol: 2, sumbi: 1 }, canola: { gyul: 2, halla: 1 } },
  scene: { meditation: { sumbi: 2, dol: 1 }, spa: { sumbi: 2, camellia: 1 }, craft: { gyul: 2 },
    cooking: { gyul: 2 }, beauty: { camellia: 3 }, pool: { halla: 3 } },
  weather: { sunny: { halla: 1, gyul: 1 }, cloudy: { dol: 2 }, rainy: { sumbi: 3 }, windy: { halla: 1, dol: 1 } },
  pace: { slow: { sumbi: 1, dol: 1 }, full: { halla: 1, gyul: 1 } },
};

const MOOD_TEXT = {
  ko: {
    my_mind: "지금 나의 마음",
    flow: "{name}의 3일 흐름",
    see_partners: "나에게 맞는 업체·패키지 보기",
    pk_title: "{name}에게 맞춘 업체·패키지",
    pk_desc: "무드 체크 결과에 맞춰 3일 흐름대로 골랐어요. 하루 테마마다 업체를 둘러보세요.",
    pk_packages: "나에게 맞는 패키지",
    ds_title: "{name}의 3일 추천", ds_hint: "일차를 누르거나 옆으로 넘겨 하루씩 보세요.", ds_count: "업체 {n}곳",
    pk_no_pkg: "딱 맞는 패키지는 아직 없어요. 아래 하루 테마별 업체를 둘러보세요.",
    pk_show_all: "전체 업체·패키지 보기",
    pk_back_char: "{name} 맞춤 보기",
    mind_sumbi: "지금은 채우기보다 비우는 여행이 필요해요.",
    mind_camellia: "오늘은 나를 가장 먼저 챙기는 날이에요.",
    mind_gyul: "새로운 걸 손으로 만들면 기분이 바뀌어요.",
    mind_halla: "땀 한 번이면 머리가 맑아져요.",
    mind_dol: "애써 온 몸에 따뜻한 쉼을 주세요.",
    skip: "건너뛰기",
    popup_intro: "1분이면 나에게 맞는 제주 캐릭터와 회복 코스를 찾아 드려요.",
    title: "1분 여행 무드 체크",
    banner_desc: "색·장면·마음·몸 배터리로 나에게 맞는 제주 캐릭터와 회복 코스를 찾아 드려요.",
    start: "시작하기", close: "닫기", next: "다음", back: "이전", see_result: "결과 보기",
    q1: "지금 가장 끌리는 제주의 색은?",
    q2: "가장 가고 싶은 장면을 골라 주세요 (최대 2개)",
    q3: "요즘 내 마음의 날씨는?",
    q4: "지금 내 몸의 배터리는?",
    q4_hint: "아픈 곳이 아니라, 지금 느끼는 기운을 골라 주세요.",
    q5: "어떤 속도로, 누구와 여행하나요?",
    color_sea: "바다 파랑", color_forest: "숲 초록", color_tangerine: "감귤 주황",
    color_camellia: "동백 빨강", color_basalt: "현무암 회색", color_canola: "유채 노랑",
    scene_meditation: "숲속 명상", scene_spa: "스파·마사지", scene_craft: "공예 공방",
    scene_cooking: "쿠킹 클래스", scene_beauty: "뷰티 살롱", scene_pool: "수영장 운동",
    weather_sunny: "맑음", weather_cloudy: "흐림", weather_rainy: "비", weather_windy: "바람",
    weather_sunny_sub: "가볍고 좋아요", weather_cloudy_sub: "조금 무거워요",
    weather_rainy_sub: "많이 지쳤어요", weather_windy_sub: "생각이 많아요",
    pace_slow: "느긋하게", pace_full: "알차게",
    my_char: "나의 여행 캐릭터", my_state: "지금 나의 상태",
    g_energy: "에너지", g_calm: "마음 여유", g_novelty: "새로움 욕구",
    lv_low: "낮음", lv_mid: "보통", lv_high: "높음",
    retry: "다시 하기", copy: "결과 링크 복사", copied: "복사했어요",
    shared: "친구가 공유한 캐릭터예요.", try_it: "나도 해 보기",
    disclaimer: "여행 무드 체크는 여행 취향을 고르기 위한 재미용 테스트이며, 의료적 판단이 아닙니다. 답변은 저장하지 않고 이 화면에서만 계산해요.",
    name_sumbi: "숨비 해녀", name_camellia: "동백", name_gyul: "감귤", name_halla: "한라 바람", name_dol: "돌하르방",
    tag_sumbi: "깊게 쉬고, 다시 숨 고르기", tag_camellia: "나를 가꾸며 피어나기", tag_gyul: "새로운 경험으로 기분 전환",
    tag_halla: "몸을 움직여 개운하게", tag_dol: "묵묵히 버틴 몸, 차분히 돌보기",
    desc_sumbi: "해녀가 물 위로 올라와 길게 내쉬는 숨, 숨비소리처럼 지금은 천천히 숨을 고를 때예요. 쉬기 → 풀기 → 숨 고르기 순서로, 하루 한 가지씩 느리게 채워 보세요.",
    desc_camellia: "한겨울에도 붉게 피는 제주 동백처럼, 나를 위한 시간이 필요해요. 피부 → 손발 → 나만의 색 순서로 나를 가꿔 보세요.",
    desc_gyul: "상큼한 제주 감귤처럼 새로운 경험이 기운을 줄 거예요. 만들기 → 맛보기 → 가져가기 순서로 강사와 함께 손으로 만들어 보세요.",
    desc_halla: "한라산을 넘어오는 바람처럼 몸을 움직이면 머리도 맑아져요. 깨우기 → 움직이기 → 정리하기 순서로 활기차게 움직여 보세요.",
    desc_dol: "제주를 오래 지켜 온 돌하르방처럼 그동안 많이 버텨 왔어요. 데우기 → 바로 세우기 → 가라앉히기 순서로, 강한 운동 없이 하루 한 가지씩 차분히 돌봐 주세요.",
  },
  "zh-CN": {
    my_mind: "我现在的心情",
    flow: "{name}的3天节奏",
    see_partners: "查看适合我的商家与套餐",
    pk_title: "为{name}挑选的商家与套餐",
    pk_desc: "根据心情测试结果，按3天的节奏为你挑选。看看每天主题下的商家吧。",
    pk_packages: "适合你的套餐",
    ds_title: "{name}的3天推荐", ds_hint: "点击天数或左右滑动，逐日查看。", ds_count: "{n}家商家",
    pk_no_pkg: "暂时没有完全匹配的套餐，请看看下面按每日主题挑选的商家。",
    pk_show_all: "查看全部商家与套餐",
    pk_back_char: "查看{name}专属推荐",
    mind_sumbi: "现在你需要的是放空，而不是填满的旅行。",
    mind_camellia: "今天是把自己放在第一位的日子。",
    mind_gyul: "亲手做点新东西，心情就会焕然一新。",
    mind_halla: "出一身汗，头脑就会清爽起来。",
    mind_dol: "给一直努力的身体一份温暖的休息。",
    skip: "跳过",
    popup_intro: "只需1分钟，为你找到适合的济州角色与放松路线。",
    title: "1分钟旅行心情测试",
    banner_desc: "通过颜色、场景、心情和身体电量，找到适合你的济州角色与放松路线。",
    start: "开始测试", close: "关闭", next: "下一步", back: "上一步", see_result: "查看结果",
    q1: "现在最吸引你的济州颜色是？",
    q2: "选出最想去的场景（最多2个）",
    q3: "最近你的心情天气是？",
    q4: "现在你的身体电量是？",
    q4_hint: "不是病痛，而是你此刻感受到的精力。",
    q5: "你想以什么节奏、和谁一起旅行？",
    color_sea: "大海蓝", color_forest: "森林绿", color_tangerine: "柑橘橙",
    color_camellia: "山茶红", color_basalt: "玄武岩灰", color_canola: "油菜花黄",
    scene_meditation: "森林冥想", scene_spa: "水疗按摩", scene_craft: "手作工坊",
    scene_cooking: "烹饪课", scene_beauty: "美妆沙龙", scene_pool: "泳池运动",
    weather_sunny: "晴朗", weather_cloudy: "多云", weather_rainy: "下雨", weather_windy: "有风",
    weather_sunny_sub: "轻松愉快", weather_cloudy_sub: "有点沉重",
    weather_rainy_sub: "很疲惫", weather_windy_sub: "思绪很多",
    pace_slow: "慢慢来", pace_full: "充实一点",
    my_char: "我的旅行角色", my_state: "我现在的状态",
    g_energy: "精力", g_calm: "内心余裕", g_novelty: "想要新鲜感",
    lv_low: "低", lv_mid: "中", lv_high: "高",
    retry: "重新测试", copy: "复制结果链接", copied: "已复制",
    shared: "这是朋友分享的角色。", try_it: "我也来测一测",
    disclaimer: "旅行心情测试只是帮助选择旅行偏好的趣味测试，并非医疗判断。答案不会被保存，只在此页面中计算。",
    name_sumbi: "深呼吸海女", name_camellia: "山茶花", name_gyul: "小柑橘", name_halla: "汉拿山之风", name_dol: "石头爷爷",
    tag_sumbi: "深深休息，重新调整呼吸", tag_camellia: "好好照顾自己，静静绽放", tag_gyul: "用新鲜体验转换心情",
    tag_halla: "动起来，焕然一新", tag_dol: "默默坚持的身体，好好照顾",
    desc_sumbi: "就像海女浮出水面时长长的呼气声，现在是慢慢调整呼吸的时候。按照休息 → 放松 → 调整呼吸的顺序，每天只安排一项，慢慢来。",
    desc_camellia: "像在寒冬里也红艳绽放的济州山茶花一样，你需要一段属于自己的时间。按照肌肤 → 手足 → 专属色彩的顺序好好呵护自己。",
    desc_gyul: "像清爽的济州柑橘一样，新鲜的体验会带给你活力。按照动手做 → 尝一尝 → 带回家的顺序，跟着讲师亲手制作。",
    desc_halla: "就像越过汉拿山的风，动一动身体，头脑也会清爽起来。按照唤醒 → 动起来 → 整理的顺序，活力满满地动起来。",
    desc_dol: "就像长久守护济州的石头爷爷，你已经坚持了很久。按照暖身 → 调整体态 → 静下来的顺序，不做剧烈运动，每天一项，温和地照顾自己。",
  },
  en: {
    my_mind: "How my heart feels",
    flow: "{name}'s 3-day flow",
    see_partners: "See partners & packages for me",
    pk_title: "Partners & packages picked for {name}",
    pk_desc: "Picked from your mood check, following a 3-day flow. Browse partners for each day's theme.",
    pk_packages: "Packages for you",
    ds_title: "{name}'s 3-day picks", ds_hint: "Tap a day or swipe to browse one day at a time.", ds_count: "{n} partners",
    pk_no_pkg: "No exact package match yet. Browse partners by daily theme below.",
    pk_show_all: "See all partners & packages",
    pk_back_char: "Back to picks for {name}",
    mind_sumbi: "Right now you need a trip that empties, not one that fills.",
    mind_camellia: "Today is a day to put yourself first.",
    mind_gyul: "Making something new with your hands will change your mood.",
    mind_halla: "One good sweat and your head will clear.",
    mind_dol: "Give your hard-working body some warm rest.",
    skip: "Skip",
    popup_intro: "In one minute, find your Jeju character and a recovery course.",
    title: "1-Minute Travel Mood Check",
    banner_desc: "Pick a color, a scene, your mood and body battery to meet your Jeju character and a recovery course.",
    start: "Start", close: "Close", next: "Next", back: "Back", see_result: "See my result",
    q1: "Which Jeju color draws you right now?",
    q2: "Pick the scenes you'd most like to be in (up to 2)",
    q3: "What's the weather in your heart lately?",
    q4: "How charged is your body right now?",
    q4_hint: "Not symptoms—just how much energy you feel.",
    q5: "What pace, and who's coming?",
    color_sea: "Ocean blue", color_forest: "Forest green", color_tangerine: "Tangerine orange",
    color_camellia: "Camellia red", color_basalt: "Basalt gray", color_canola: "Canola yellow",
    scene_meditation: "Forest meditation", scene_spa: "Spa & massage", scene_craft: "Craft studio",
    scene_cooking: "Cooking class", scene_beauty: "Beauty salon", scene_pool: "Pool workout",
    weather_sunny: "Sunny", weather_cloudy: "Cloudy", weather_rainy: "Rainy", weather_windy: "Windy",
    weather_sunny_sub: "Light and good", weather_cloudy_sub: "A bit heavy",
    weather_rainy_sub: "Worn out", weather_windy_sub: "Restless mind",
    pace_slow: "Slow and easy", pace_full: "Make the most of it",
    my_char: "My travel character", my_state: "How I feel now",
    g_energy: "Energy", g_calm: "Peace of mind", g_novelty: "Craving for new",
    lv_low: "Low", lv_mid: "Medium", lv_high: "High",
    retry: "Retake", copy: "Copy result link", copied: "Copied",
    shared: "A friend shared this character.", try_it: "Try it yourself",
    disclaimer: "The mood check is a fun quiz to match your travel taste, not a medical assessment. Your answers aren't saved; they're only used on this screen.",
    name_sumbi: "Sumbi the Haenyeo", name_camellia: "Dongbaek the Camellia", name_gyul: "Gyul the Tangerine",
    name_halla: "Halla the Wind", name_dol: "Dol the Stone Guardian",
    tag_sumbi: "Rest deeply, catch your breath", tag_camellia: "Bloom by caring for yourself",
    tag_gyul: "Refresh with something new", tag_halla: "Move your body, feel refreshed",
    tag_dol: "Gently care for a body that's held on",
    desc_sumbi: "Like the long breath a haenyeo lets out when she surfaces, now is the time to slow down. Rest, Release, then Breathe, one calm activity a day.",
    desc_camellia: "Like Jeju's camellias that bloom red even in midwinter, you need some time for yourself. Skin, Hands & feet, then Your colors.",
    desc_gyul: "Like a zesty Jeju tangerine, something new will lift your mood. Make, Taste, then Take home, all with instructors.",
    desc_halla: "Like the wind sweeping over Hallasan, moving your body clears your mind. Wake up, Move, then Cool down.",
    desc_dol: "Like the dol hareubang that has guarded Jeju for centuries, you've been holding on for a long time. Warm up, Realign, then Settle, one gentle step a day with no intense workouts.",
  },
};

// 답변은 메모리에만 (새로고침하면 사라진다)
const MOOD_FRESH = { step: 1, color: null, scenes: [], weather: null, battery: 50, pace: null, companion: "solo", result: null };
const moodState = { ...MOOD_FRESH };
function moodReset() { Object.assign(moodState, { ...MOOD_FRESH, scenes: [] }); }

function mt(lang, key, vars) {
  let s = (MOOD_TEXT[lang] && MOOD_TEXT[lang][key]) || MOOD_TEXT.en[key] || "";
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, v);
  return s;
}

const clamp = (v) => Math.max(5, Math.min(95, Math.round(v)));

// 지금 나의 상태 (0~100): 에너지 = 배터리, 마음 여유 = 날씨, 새로움 욕구 = 색 + 장면
function moodGauges(s) {
  const calm = { sunny: 85, windy: 50, cloudy: 40, rainy: 20 }[s.weather] + ({ sea: 5, forest: 5, basalt: -10 }[s.color] || 0);
  const sceneAdj = { craft: 10, cooking: 10, beauty: 5, pool: 10, meditation: -10, spa: -5 };
  const novelty = { tangerine: 80, canola: 75, camellia: 65, forest: 45, sea: 40, basalt: 30 }[s.color]
    + s.scenes.reduce((a, id) => a + (sceneAdj[id] || 0), 0);
  return { energy: clamp(s.battery), calm: clamp(calm), novelty: clamp(novelty) };
}

// 캐릭터: 점수표 + 배터리
function moodCharacter(s) {
  const score = Object.fromEntries(MOOD_CHAR_ORDER.map((k) => [k, 0]));
  const add = (pts) => pts && Object.entries(pts).forEach(([k, v]) => { score[k] += v; });
  add(MOOD_POINTS.color[s.color]);
  s.scenes.forEach((id) => add(MOOD_POINTS.scene[id]));
  add(MOOD_POINTS.weather[s.weather]);
  add(MOOD_POINTS.pace[s.pace]);
  if (s.battery <= 30) add({ sumbi: 3, dol: 1 });
  else if (s.battery <= 60) add({ dol: 2 });
  else add({ halla: 2, gyul: 1 });
  return MOOD_CHAR_ORDER.reduce((best, k) => (score[k] > score[best] ? k : best), MOOD_CHAR_ORDER[0]);
}

// ---------- 처음 들어올 때 팝업 ----------

let moodModal = null;

function moodIntroSeen() {
  try { return sessionStorage.getItem("moodIntroSeen") === "1"; } catch { return false; }
}

// 홈에 처음 들어오면 (이번 방문에 한 번) 팝업으로 바로 질문을 시작한다
function maybeOpenMoodPopup() {
  if (moodModal || moodIntroSeen()) return;
  try { sessionStorage.setItem("moodIntroSeen", "1"); } catch {}
  openMoodPopup();
}

function openMoodPopup() {
  if (moodModal) return;
  moodReset();
  const panel = el("div", { class: "mood-panel", tabindex: "-1" });
  const overlay = el("div", { class: "mood-modal", role: "dialog", "aria-modal": "true" }, panel);
  const onKey = (e) => { if (e.key === "Escape") close(true); };
  const onHash = () => close(false); // 팝업이 떠 있는 채로 주소가 바뀌면 (뒤로 가기 등) 조용히 닫는다
  const close = (skipped) => {
    // [F-16] 닫힐 때도 짧게 사라진다 (열릴 때보다 빠르게)
    overlay.classList.add("closing");
    setTimeout(() => overlay.remove(), REDUCED_MOTION ? 0 : 160);
    document.body.classList.remove("modal-open");
    document.removeEventListener("keydown", onKey);
    window.removeEventListener("hashchange", onHash);
    moodModal = null;
    if (skipped) render(); // 건너뛰면 홈에 "나중에 하기" 배너가 보이게 다시 그린다
  };
  const draw = () => {
    const lang = getVisitorLang();
    overlay.setAttribute("aria-label", mt(lang, "title"));
    panel.replaceChildren(
      el("div", { class: "mood-modal-top" },
        // 처음 온 외국인이 바로 언어를 바꿀 수 있게 팝업 안에도 언어 선택
        el("div", { class: "lang-switch", role: "group", "aria-label": "Language" },
          [["ko", "한"], ["zh-CN", "中"], ["en", "EN"]].map(([l, label]) =>
            el("button", { type: "button", "data-lang": l, lang: l, "aria-pressed": String(l === lang), text: label,
              onclick: () => { setVisitorLang(l); render(); draw(); } }))),
        el("button", { type: "button", class: "mood-skip", text: mt(lang, "skip"), onclick: () => close(true) })),
      el("p", { class: "mood-modal-intro", text: mt(lang, "popup_intro") }),
      ...moodQuestion(lang, { redraw: draw, onDone: () => close(false), scrollTop: () => panel.scrollTo(0, 0) }),
    );
  };
  moodModal = overlay;
  draw();
  document.body.append(overlay);
  document.body.classList.add("modal-open");
  document.addEventListener("keydown", onKey);
  window.addEventListener("hashchange", onHash);
  panel.focus();
}

// ---------- 홈 배너 ----------

function moodBannerClosed() {
  try { return sessionStorage.getItem("moodBannerClosed") === "1"; } catch { return false; }
}

function moodBanner(lang) {
  // 팝업이 아직 안 떴거나 떠 있는 동안에는 숨기고, 건너뛴 뒤에 "나중에 하기" 입구로 보여 준다
  if (moodBannerClosed() || !moodIntroSeen() || moodModal) return null;
  const box = el("section", { class: "mood-banner" },
    el("div", { class: "mood-emblems", "aria-hidden": "true" },
      MOOD_CHAR_ORDER.map((k) => el("span", { style: `background:${MOOD_CHARS[k].color}` }, el("img", { src: MOOD_CHARS[k].img, alt: "", loading: "lazy" })))),  // [F-15] 이모지 대신 캐릭터 그림
    el("div", { class: "mood-banner-text" },
      el("strong", { text: mt(lang, "title") }),
      el("p", { text: mt(lang, "banner_desc") })),
    el("a", { class: "btn-accent", href: "#mood", text: mt(lang, "start"),
      onclick: moodReset }),
    el("button", { type: "button", class: "mood-close", "aria-label": mt(lang, "close"),
      onclick: () => { try { sessionStorage.setItem("moodBannerClosed", "1"); } catch {} box.remove(); } }, icon("x", 20)), // [F-13] 글자 × 대신 아이콘
  );
  return box;
}

// ---------- 질문 ----------

function moodOption(label, on, onPick, extra = {}) {
  return el("button", { type: "button", class: `mood-opt ${extra.cls || ""}`, "aria-pressed": String(on), onclick: onPick, style: extra.style },
    ...(extra.children || []), el("span", { class: "mood-opt-label", text: label }), extra.sub ? el("small", { text: extra.sub }) : null);
}

function moodStepReady(s) {
  return { 1: !!s.color, 2: s.scenes.length > 0, 3: !!s.weather, 4: true, 5: !!s.pace }[s.step];
}

// opts.redraw: 다시 그리기 (기본: 화면 전체), opts.onDone: 결과 보기를 눌렀을 때, opts.scrollTop: 다음 질문으로 넘어갈 때
function moodQuestion(lang, opts = {}) {
  const s = moodState;
  const M = (k, v) => mt(lang, k, v);
  const redraw = opts.redraw || (() => render());
  let title, body;
  if (s.step === 1) {
    title = M("q1");
    body = el("div", { class: "mood-grid colors" }, MOOD_COLORS.map((c) =>
      moodOption(M(`color_${c.id}`), s.color === c.id, () => { s.color = c.id; redraw(); },
        { cls: "color", children: [moodSwatch(c)] })));
  } else if (s.step === 2) {
    title = M("q2");
    body = el("div", { class: "mood-grid scenes" }, MOOD_SCENES.map((sc) =>
      moodOption(M(`scene_${sc.id}`), s.scenes.includes(sc.id), () => {
        if (s.scenes.includes(sc.id)) s.scenes = s.scenes.filter((x) => x !== sc.id);
        else s.scenes = [...s.scenes, sc.id].slice(-2); // 최대 2개 (3번째를 고르면 가장 먼저 고른 것을 뺀다)
        redraw();
      }, { cls: "scene", children: [el("img", { src: sc.img, alt: "", loading: "lazy" })] })));
  } else if (s.step === 3) {
    title = M("q3");
    body = el("div", { class: "mood-grid weather" }, MOOD_WEATHER.map((w) =>
      moodOption(M(`weather_${w.id}`), s.weather === w.id, () => { s.weather = w.id; redraw(); },
        { cls: "weather", sub: M(`weather_${w.id}_sub`), children: [el("span", { class: "wx" }, icon(w.icon, 34))] })));
  } else if (s.step === 4) {
    title = M("q4");
    const fill = el("span", { class: "battery-fill" });
    const num = el("strong", { class: "battery-num" });
    const paint = () => {
      fill.style.width = `${s.battery}%`;
      fill.style.background = s.battery <= 30 ? "#d9773c" : s.battery <= 60 ? "#e2b23a" : "#3f7a52";
      num.textContent = `${s.battery}%`;
    };
    const range = el("input", { type: "range", min: "10", max: "100", step: "10", value: String(s.battery), class: "battery-range",
      "aria-label": M("q4") });
    range.addEventListener("input", () => { s.battery = Number(range.value); paint(); });
    paint();
    body = el("div", { class: "battery-box" },
      el("div", { class: "battery" }, fill, el("span", { class: "battery-cap" })), num, range,
      el("p", { class: "hint", text: M("q4_hint") }));
  } else {
    title = M("q5");
    body = el("div", {},
      el("div", { class: "mood-grid pace" }, ["slow", "full"].map((p) =>
        moodOption(M(`pace_${p}`), s.pace === p, () => { s.pace = p; redraw(); }, { cls: "pace" }))),
      el("div", { class: "chips mood-companion" }, ["solo", "couple", "group"].map((c) =>
        el("button", { type: "button", "aria-pressed": String(s.companion === c), text: t(lang, `comp_${c}`),
          onclick: () => { s.companion = c; redraw(); } }))));
  }

  const ready = moodStepReady(s);
  const last = s.step === MOOD_STEPS;
  return [
    el("section", { class: "mood-wrap card" },
      el("div", { class: "mood-head" },
        el("span", { class: "eyebrow", text: mt(lang, "title") }),
        el("span", { class: "mood-count", text: `${s.step} / ${MOOD_STEPS}` })),
      el("div", { class: "mood-progress" }, el("span", { style: `width:${(s.step / MOOD_STEPS) * 100}%` })),
      el("h1", { class: "mood-q", text: title }),
      body,
      el("div", { class: "mood-actions" },
        s.step > 1 ? el("button", { type: "button", class: "btn-ghost", text: M("back"), onclick: () => { s.step -= 1; redraw(); } }) : el("span"),
        el("button", { type: "button", class: "btn-accent", disabled: !ready, text: last ? M("see_result") : M("next"),
          onclick: () => {
            if (!moodStepReady(s)) return;
            if (last) {
              s.result = { char: moodCharacter(s), gauges: moodGauges(s) };
              if (opts.onDone) opts.onDone();
              location.hash = "#mood/result";
            } else { s.step += 1; redraw(); (opts.scrollTop || (() => window.scrollTo(0, 0)))(); }
          } })),
      el("p", { class: "note", text: M("disclaimer") }),
    ),
  ];
}

// ---------- 결과 ----------

function moodCharArt(charId, lang) {
  const c = MOOD_CHARS[charId];
  const emblem = el("span", { class: "char-emblem", style: `background:${c.color}`, text: c.emblem, "aria-hidden": "true" });
  const img = el("img", { class: "char-img", src: c.img, alt: mt(lang, `name_${charId}`), loading: "lazy" });
  img.addEventListener("load", () => emblem.remove());
  img.addEventListener("error", () => img.remove()); // 캐릭터 이미지가 아직 없으면 상징 그림만
  return el("div", { class: "char-art" }, emblem, img);
}

function moodGauge(label, v, lang) {
  const lv = v < 40 ? "lv_low" : v < 70 ? "lv_mid" : "lv_high";
  return el("div", { class: "gauge" },
    el("div", { class: "gauge-top" }, el("span", { text: label }), el("strong", { text: mt(lang, lv) })),
    el("div", { class: "gauge-bar" }, el("span", { style: `width:${v}%` })));
}

// 하루 테마 이름 (언어별)
function moodDayName(d, lang) { return d[lang === "zh-CN" ? "zh" : lang === "en" ? "en" : "ko"]; }
function moodDayHint(d, lang) { return d[lang === "zh-CN" ? "hint_zh" : lang === "en" ? "hint_en" : "hint_ko"]; }

// 3일 흐름 (1일차 쉬기 → 2일차 풀기 → 3일차 숨 고르기)
function moodFlow(charId, lang) {
  return el("ol", { class: "mood-flow", style: `--char:${MOOD_CHARS[charId].color}` },
    MOOD_CHARS[charId].days.map((d, i) => el("li", {},
      el("span", { class: "flow-day", text: t(lang, "day_n", { n: i + 1 }) }),
      el("strong", { text: moodDayName(d, lang) }),
      el("small", { text: moodDayHint(d, lang) }))));
}

async function moodResult(lang, charId, gauges, shared) {
  const M = (k, v) => mt(lang, k, v);
  const c = MOOD_CHARS[charId];
  const name = M(`name_${charId}`);
  const copyBtn = el("button", { type: "button", class: "btn-ghost", text: M("copy") });
  copyBtn.addEventListener("click", async () => {
    const url = `${location.origin}${location.pathname}#mood/${charId}`;
    try { await navigator.clipboard.writeText(url); copyBtn.textContent = M("copied"); } catch { prompt(M("copy"), url); }
  });

  return [
    shared ? el("div", { class: "card mood-shared" }, el("span", { text: M("shared") }),
      el("a", { class: "btn-accent", href: "#mood", text: M("try_it"), onclick: moodReset })) : null,
    el("section", { class: "card char-card", style: `--char:${c.color}` },
      moodCharArt(charId, lang),
      el("div", { class: "char-text" },
        el("span", { class: "eyebrow", text: M("my_char") }),
        el("h1", { text: name }),
        el("p", { class: "char-tag", text: M(`tag_${charId}`) }),
        el("blockquote", { class: "char-mind" }, el("span", { text: M("my_mind") }), el("strong", { text: M(`mind_${charId}`) })),
        el("p", { class: "desc", text: M(`desc_${charId}`) }),
        gauges ? el("div", { class: "gauges" },
          el("span", { class: "label", text: M("my_state") }),
          moodGauge(M("g_energy"), gauges.energy, lang),
          moodGauge(M("g_calm"), gauges.calm, lang),
          moodGauge(M("g_novelty"), gauges.novelty, lang)) : null,
        el("div", { class: "actions" },
          shared ? null : copyBtn,
          shared ? null : el("a", { class: "btn-ghost", href: "#mood", text: M("retry"), onclick: moodReset })),
      ),
    ),
    el("h2", { text: M("flow", { name }) }),
    moodFlow(charId, lang),
    // 결과를 본 사람만 2번 탭이 캐릭터 맞춤으로 바뀐다 (공유 링크로 온 사람은 "나도 해 보기")
    shared ? null : el("div", { class: "mood-cta" },
      el("a", { class: "btn-accent", href: "#packages", text: M("see_partners"),
        onclick: () => { moodState.showAll = false; } })),
    el("p", { class: "note", text: M("disclaimer") }),
  ];
}

// ---------- 2번 탭: 캐릭터 맞춤 업체·패키지 ----------

// 지금 2번 탭에 적용할 캐릭터 (무드 체크를 끝낸 경우만, "전체 보기"를 누르면 꺼짐)
function moodChar() {
  return moodState.result && !moodState.showAll ? moodState.result.char : null;
}

// 전체 목록 위에 보이는 "캐릭터 맞춤 보기" 버튼 (무드 체크를 끝낸 뒤 전체 보기로 바꿨을 때)
function moodBackChip(lang) {
  if (!moodState.result || !moodState.showAll) return null;
  const id = moodState.result.char;
  return el("div", { class: "mood-back" },
    el("span", { class: "mood-back-emblem", style: `background:${MOOD_CHARS[id].color}` }, el("img", { src: MOOD_CHARS[id].img, alt: "" })),
    el("button", { type: "button", class: "btn-ghost", text: mt(lang, "pk_back_char", { name: mt(lang, `name_${id}`) }),
      onclick: () => { moodState.showAll = false; render(); } }));
}

// 3일 추천 슬라이드: 일차 탭·화살표·옆으로 밀기·←→ 키로 하루씩 넘긴다
// days: [{ d, list: 업체[] }], nearby: 날마다 비짓제주 근처 장소 (vjDaysNearby 결과의 days)
function moodDaySlider(lang, charId, days, nearby) {
  const M = (k, v) => mt(lang, k, v);
  const c = MOOD_CHARS[charId];
  const n = days.length;
  let cur = 0;
  const slides = days.map(({ d, list }, i) => el("div", {
    class: "ds-slide", id: `ds-${charId}-${i}`, role: "tabpanel", "aria-label": t(lang, "day_n", { n: i + 1 }) },
    el("div", { class: "ds-slide-head" },
      el("span", { class: "ds-num", "aria-hidden": "true", text: String(i + 1).padStart(2, "0") }),
      el("div", {},
        el("span", { class: "flow-day", text: t(lang, "day_n", { n: i + 1 }) }),
        el("h3", { text: moodDayName(d, lang) }),
        el("p", { class: "desc", text: moodDayHint(d, lang) })),
      el("span", { class: "badge muted ds-count", text: M("ds_count", { n: list.length }) })),
    el("div", { class: "ds-cards" }, list.map((b, k) => {
      const card = businessCard(b, lang);
      card.style.setProperty("--k", Math.min(k, 8));
      return card;
    })),
    vjDayStrip((nearby || [])[i], lang),
  ));
  const track = el("div", { class: "ds-track" }, slides);
  const view = el("div", { class: "ds-view" }, track);
  const tabs = days.map(({ d }, i) => el("button", {
    type: "button", class: "ds-tab", role: "tab", "aria-controls": `ds-${charId}-${i}`, onclick: () => go(i) },
    el("span", { class: "flow-day", text: t(lang, "day_n", { n: i + 1 }) }),
    el("strong", { text: moodDayName(d, lang) })));
  const ink = el("span", { class: "ds-ink", "aria-hidden": "true" });
  // 화살표: 디자인 시안의 아이콘(icons.js)이 있으면 아이콘, 없으면 글자
  const arrow = (name, ch) => (typeof icon === "function" ? icon(name, 20) : ch);
  const prev = el("button", { type: "button", class: "rail-btn", "aria-label": t(lang, "rail_prev"), onclick: () => go(cur - 1) }, arrow("chevronLeft", "←"));
  const next = el("button", { type: "button", class: "rail-btn", "aria-label": t(lang, "rail_next"), onclick: () => go(cur + 1) }, arrow("chevronRight", "→"));
  const counter = el("span", { class: "ds-counter", "aria-live": "polite" });
  let root = null;

  const fit = () => { view.style.height = `${slides[cur].offsetHeight}px`; };
  const ro = "ResizeObserver" in window ? new ResizeObserver(fit) : null;
  function go(i, instant) {
    cur = Math.max(0, Math.min(n - 1, i));
    track.style.transition = instant ? "none" : "";
    track.style.transform = `translateX(${-cur * 100}%)`;
    ink.style.transform = `translateX(${cur * 100}%)`;
    slides.forEach((s, k) => {
      const on = k === cur;
      s.classList.toggle("on", on);
      s.toggleAttribute("inert", !on); // 안 보이는 날은 키보드로 들어가지 않게
      s.setAttribute("aria-hidden", String(!on));
    });
    tabs.forEach((b, k) => b.setAttribute("aria-selected", String(k === cur)));
    prev.disabled = cur === 0;
    next.disabled = cur === n - 1;
    counter.textContent = `${cur + 1} / ${n}`;
    if (ro) { ro.disconnect(); ro.observe(slides[cur]); }
    requestAnimationFrame(fit);
    // 아래로 내려 읽다가 다른 날로 넘기면, 그날 첫 줄부터 보이게 슬라이드 맨 위로 올린다
    if (!instant && root && view.getBoundingClientRect().top < 0) root.scrollIntoView({ block: "start", behavior: REDUCED_MOTION ? "auto" : "smooth" });
    // 끝에 닿아 화살표가 꺼지면 포커스가 사라지므로 슬라이드에 남겨 ←→ 키가 계속 먹게 한다
    if (document.activeElement && document.activeElement.disabled && root) root.focus({ preventScroll: true });
  }

  // 옆으로 밀기 (손가락·마우스). 조금만 움직이면 그냥 누르기로 본다
  let x0 = null, y0 = 0, dx = 0, dragging = false;
  view.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    x0 = e.clientX; y0 = e.clientY; dx = 0; dragging = false;
  });
  view.addEventListener("pointermove", (e) => {
    if (x0 === null) return;
    dx = e.clientX - x0;
    if (!dragging && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(e.clientY - y0)) {
      dragging = true; view.setPointerCapture(e.pointerId); view.classList.add("dragging");
    }
    if (dragging) {
      const edge = (cur === 0 && dx > 0) || (cur === n - 1 && dx < 0) ? 0.3 : 1; // 끝에서는 덜 끌린다
      track.style.transition = "none";
      track.style.transform = `translateX(calc(${-cur * 100}% + ${dx * edge}px))`;
    }
  });
  const end = () => {
    if (x0 === null) return;
    const moved = dragging;
    x0 = null; dragging = false; view.classList.remove("dragging");
    if (!moved) return;
    go(Math.abs(dx) > Math.min(90, view.clientWidth * 0.18) ? cur - Math.sign(dx) : cur);
  };
  view.addEventListener("dragstart", (e) => e.preventDefault()); // 카드 링크·사진을 끌면 밀기가 취소되므로 막는다
  view.addEventListener("pointerup", end);
  view.addEventListener("pointercancel", end);
  view.addEventListener("click", (e) => { if (Math.abs(dx) > 10) { e.preventDefault(); e.stopPropagation(); dx = 0; } }, true);

  root = el("section", { class: "day-slider", style: `--char:${c.color}; --n:${n}`, tabindex: "-1",
    onkeydown: (e) => {
      if (e.target.closest("input, textarea")) return;
      if (e.key === "ArrowRight") { e.preventDefault(); go(cur + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); go(cur - 1); }
    } },
    el("div", { class: "ds-head" },
      el("div", {},
        el("h2", { text: M("ds_title", { name: M(`name_${charId}`) }) }),
        el("p", { class: "desc", text: M("ds_hint") })),
      el("div", { class: "ds-ctl" }, counter, prev, next)),
    el("div", { class: "ds-tabs", role: "tablist" }, tabs, ink),
    view,
  );
  root.go = (i) => go(i);
  window.addEventListener("resize", fit, { passive: true });
  go(0, true);
  return root;
}

async function renderCharPackages(lang, charId) {
  const M = (k, v) => mt(lang, k, v);
  const c = MOOD_CHARS[charId];
  const name = M(`name_${charId}`);
  delete cache["/api/businesses"]; // 4번 탭 승인으로 바뀔 수 있어 매번 새로 받는다
  const [businesses, pkgs] = await Promise.all([api("/api/businesses"), api("/api/packages")]);
  const kinds = new Set(c.days.flatMap((d) => d.kinds));
  const kindOf = Object.fromEntries(businesses.map((b) => [b.id, b.subtype]));
  // 패키지: 그 패키지 테마의 업체가 모두 캐릭터의 하루 테마 업체 종류일 때만 (의료 업체는 들어가지 않는다)
  const fit = pkgs.filter((p) => {
    const core = p.items.filter((i) => i.business_category === p.theme);
    return core.length && core.every((i) => kinds.has(kindOf[i.business_id]))
      && p.items.every((i) => i.business_category !== "medical");
  });
  // 하루 테마별 업체 (테마 안에서는 업체 종류 순서대로)
  const days = c.days.map((d) => ({
    d, list: businesses.filter((b) => b.category !== "medical" && d.kinds.includes(b.subtype))
      .sort((a, b) => d.kinds.indexOf(a.subtype) - d.kinds.indexOf(b.subtype)),
  }));
  // 비짓제주: 자유시간 명소 + 날마다 첫 업체 근처 장소 (데이터가 없으면 둘 다 비어 있다)
  const bizById = Object.fromEntries(businesses.map((b) => [b.id, b]));
  const [vjSpots, vjNear, vjCourses] = await Promise.all([
    vjCharSection(charId, lang, name, c.color),
    vjDaysNearby(days.map(({ list }) => ({ items: list.length ? [{ business_id: list[0].id }] : [] })), bizById),
    vjCourseSection(lang, charId, name), // 무료 자연 코스: 이 캐릭터에 맞는 코스가 먼저
  ]);
  const slider = moodDaySlider(lang, charId, days, vjNear.days);
  const flowJump = moodFlow(charId, lang);
  flowJump.classList.add("flow-jump");
  [...flowJump.children].forEach((li, i) => {
    li.tabIndex = 0; li.setAttribute("role", "button");
    const jump = () => { slider.go(i); slider.scrollIntoView({ behavior: REDUCED_MOTION ? "auto" : "smooth", block: "start" }); };
    li.addEventListener("click", jump);
    li.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); jump(); } });
  });
  const points = days.flatMap(({ list }, i) => list.map((b) => ({
    lat: b.lat, lng: b.lng, category: b.category, label: pick(b.name, lang),
    sub: `${t(lang, "day_n", { n: i + 1 })} · ${moodDayName(c.days[i], lang)}`, href: `#business/${b.id}`,
  })));

  return [
    el("section", { class: "card char-strip", style: `--char:${c.color}` },
      moodCharArt(charId, lang),
      el("div", { class: "char-text" },
        el("span", { class: "eyebrow", text: M("my_char") }),
        el("h1", { text: M("pk_title", { name }) }),
        el("blockquote", { class: "char-mind" }, el("strong", { text: M(`mind_${charId}`) })),
        el("p", { class: "desc", text: M("pk_desc") }),
        flowJump,
        el("div", { class: "actions" },
          el("button", { type: "button", class: "btn-ghost", text: M("pk_show_all"),
            onclick: () => { moodState.showAll = true; render(); } }),
          el("a", { class: "btn-ghost", href: "#mood", text: M("retry"), onclick: moodReset })),
      ),
    ),
    el("h2", { text: M("pk_packages") }),
    fit.length
      ? el("div", { class: "grid grid-4" }, sortByTheme(fit).map((p) => packageCard(p, lang)))
      : el("p", { class: "desc", text: M("pk_no_pkg") }),
    ...vjCourses, // 비짓제주 실제 장소: 무료 자연 코스 (visitjeju.js)
    ...vjSpots, // 비짓제주 실제 장소: 자유시간 명소 (visitjeju.js)
    slider, // 3일 추천 슬라이드
    el("h2", { text: t(lang, "packages_section_biz") }),
    makeMap(points, { height: 340, note: t(lang, "map_note") }),
    el("p", { class: "note", text: M("disclaimer") }),
  ];
}

// 라우터 진입점 (app.js ROUTES.mood)
async function renderMood(lang, id) {
  if (id === "result") {
    if (!moodState.result) return moodQuestion(lang); // 새로고침하면 답이 사라지므로 처음부터
    return moodResult(lang, moodState.result.char, moodState.result.gauges, false);
  }
  if (id && MOOD_CHARS[id]) return moodResult(lang, id, null, true);
  if (moodState.result) moodReset(); // 결과를 본 뒤 #mood 로 다시 오면 처음부터
  return moodQuestion(lang);
}
