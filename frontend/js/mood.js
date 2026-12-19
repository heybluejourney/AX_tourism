/*
 * 1분 여행 무드 체크 (방문객 화면, 한국어·간체·영문)
 *   홈에 처음 들어오면 팝업으로 바로 시작 (이번 방문에 한 번, 건너뛰기 가능). 건너뛰면 홈 맨 위 배너로 나중에 할 수 있다.
 *   #mood            질문 5개 (색 → 장면 → 마음 날씨 → 몸 배터리 → 속도·동행)
 *   #mood/result     결과: 지금 나의 상태(게이지 3개) + 캐릭터 + 회복 코스
 *   #mood/<캐릭터>    공유 링크로 들어온 화면 (게이지 없이 캐릭터와 코스만)
 *
 * 지킬 것
 * - 진단이 아니라 여행 취향을 고르는 재미용 테스트. 증상·병명·약·임신 여부는 묻지 않는다.
 * - 답변은 저장하지 않고 이 화면(브라우저 메모리)에서만 계산한다. 서버에는 관심사·세부 항목·목적·동행·속도만 보낸다.
 * - 결과로 시술·수술 같은 의료 프로그램을 추천하지 않는다 (의료는 AI 추천 탭에서 직접 고를 때만).
 * 캐릭터와 코스는 아래 규칙(점수표)으로 정하고, AI는 추천 이유를 캐릭터에 어울리게 쓴다.
 */
const MOOD_STEPS = 5;
const MOOD_DAYS = 3;          // 결과 코스 기본 일수
const MOOD_BUDGET = 300000;   // 결과 코스 기본 1인 예산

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
  { id: "sunny", icon: "☀️" }, { id: "cloudy", icon: "☁️" }, { id: "rainy", icon: "🌧️" }, { id: "windy", icon: "🍃" },
];

// 캐릭터: 추천 조건(params)과 점수표. 이미지(char-*.jpg)가 database/image 에 없으면 상징 그림으로 보여 준다.
const MOOD_CHARS = {
  sumbi: { color: "#2f6f8f", emblem: "🌊", img: "/media/char-sumbi.jpg",
    params: { interests: ["wellness"], subs: ["meditation", "bodytherapy"], purpose: "rest", pace: "slow" } },
  camellia: { color: "#c0393f", emblem: "🌺", img: "/media/char-camellia.jpg",
    params: { interests: ["beauty"], subs: [], purpose: "beauty", pace: "normal" } },
  gyul: { color: "#e8892f", emblem: "🍊", img: "/media/char-gyul.jpg",
    params: { interests: ["healing"], subs: [], purpose: "rest", pace: "normal" } },
  halla: { color: "#3f7a52", emblem: "🍃", img: "/media/char-halla.jpg",
    params: { interests: ["wellness"], subs: ["yoga", "fitness"], purpose: "health", pace: "normal" } },
  dol: { color: "#5d625e", emblem: "🪨", img: "/media/char-dol.jpg",
    params: { interests: ["wellness"], subs: ["meditation", "fitness"], purpose: "health", pace: "slow" } },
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
    course: "{name} 회복 코스",
    course_note: "3일·1인 30만 원 기준으로 골랐어요. 조건을 바꾸려면 AI 추천에서 바꿔 보세요.",
    retry: "다시 하기", tweak: "AI 추천에서 조건 바꾸기", copy: "결과 링크 복사", copied: "복사했어요",
    shared: "친구가 공유한 캐릭터예요.", try_it: "나도 해 보기",
    disclaimer: "여행 무드 체크는 여행 취향을 고르기 위한 재미용 테스트이며, 의료적 판단이 아닙니다. 답변은 저장하지 않고 이 화면에서만 계산해요.",
    name_sumbi: "숨비 해녀", name_camellia: "동백", name_gyul: "감귤", name_halla: "한라 바람", name_dol: "돌하르방",
    tag_sumbi: "깊게 쉬고, 다시 숨 고르기", tag_camellia: "나를 가꾸며 피어나기", tag_gyul: "새로운 경험으로 기분 전환",
    tag_halla: "몸을 움직여 개운하게", tag_dol: "묵묵히 버틴 몸, 차분히 돌보기",
    desc_sumbi: "해녀가 물 위로 올라와 길게 내쉬는 숨, 숨비소리처럼 지금은 천천히 숨을 고를 때예요. 명상·족욕·바디테라피로 하루 한두 가지만 느리게 채웠어요.",
    desc_camellia: "한겨울에도 붉게 피는 제주 동백처럼, 나를 위한 시간이 필요해요. 에스테틱·네일·퍼스널컬러로 나를 가꾸는 일정을 골랐어요.",
    desc_gyul: "상큼한 제주 감귤처럼 새로운 경험이 기운을 줄 거예요. 강사와 함께하는 공예·쿠킹 클래스로 손으로 만드는 즐거움을 채웠어요.",
    desc_halla: "한라산을 넘어오는 바람처럼 몸을 움직이면 머리도 맑아져요. 요가·필라테스·아쿠아 피트니스로 활기찬 일정을 짰어요.",
    desc_dol: "제주를 오래 지켜 온 돌하르방처럼 그동안 많이 버텨 왔어요. 한방차·자세 관리·스트레칭으로 몸을 차분히 돌보는 일정을 골랐어요. 건강검진·한방 진료는 원하면 AI 추천에서 직접 추가할 수 있어요.",
  },
  "zh-CN": {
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
    course: "{name}的放松路线",
    course_note: "按3天、每人30万韩元挑选。想更改条件，请到AI推荐中调整。",
    retry: "重新测试", tweak: "在AI推荐中调整条件", copy: "复制结果链接", copied: "已复制",
    shared: "这是朋友分享的角色。", try_it: "我也来测一测",
    disclaimer: "旅行心情测试只是帮助选择旅行偏好的趣味测试，并非医疗判断。答案不会被保存，只在此页面中计算。",
    name_sumbi: "深呼吸海女", name_camellia: "山茶花", name_gyul: "小柑橘", name_halla: "汉拿山之风", name_dol: "石头爷爷",
    tag_sumbi: "深深休息，重新调整呼吸", tag_camellia: "好好照顾自己，静静绽放", tag_gyul: "用新鲜体验转换心情",
    tag_halla: "动起来，焕然一新", tag_dol: "默默坚持的身体，好好照顾",
    desc_sumbi: "就像海女浮出水面时长长的呼气声，现在是慢慢调整呼吸的时候。我们用冥想、足浴和身体理疗，每天只安排一两项，慢慢来。",
    desc_camellia: "像在寒冬里也红艳绽放的济州山茶花一样，你需要一段属于自己的时间。我们挑选了美容护理、美甲和个人色彩等呵护自己的行程。",
    desc_gyul: "像清爽的济州柑橘一样，新鲜的体验会带给你活力。我们安排了跟随讲师的手工与烹饪课程，享受亲手制作的乐趣。",
    desc_halla: "就像越过汉拿山的风，动一动身体，头脑也会清爽起来。我们用瑜伽、普拉提和水中健身安排了充满活力的行程。",
    desc_dol: "就像长久守护济州的石头爷爷，你已经坚持了很久。我们挑选了韩方茶、体态管理和拉伸，温和地照顾身体。如需体检或韩医诊疗，可在AI推荐中自行添加。",
  },
  en: {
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
    course: "Recovery course for {name}",
    course_note: "Picked for 3 days and ₩300,000 per person. Change the conditions in AI Picks.",
    retry: "Retake", tweak: "Adjust in AI Picks", copy: "Copy result link", copied: "Copied",
    shared: "A friend shared this character.", try_it: "Try it yourself",
    disclaimer: "The mood check is a fun quiz to match your travel taste, not a medical assessment. Your answers aren't saved; they're only used on this screen.",
    name_sumbi: "Sumbi the Haenyeo", name_camellia: "Dongbaek the Camellia", name_gyul: "Gyul the Tangerine",
    name_halla: "Halla the Wind", name_dol: "Dol the Stone Guardian",
    tag_sumbi: "Rest deeply, catch your breath", tag_camellia: "Bloom by caring for yourself",
    tag_gyul: "Refresh with something new", tag_halla: "Move your body, feel refreshed",
    tag_dol: "Gently care for a body that's held on",
    desc_sumbi: "Like the long breath a haenyeo lets out when she surfaces, now is the time to slow down. We kept it to one or two calm activities a day: meditation, foot baths and body therapy.",
    desc_camellia: "Like Jeju's camellias that bloom red even in midwinter, you need some time for yourself. We picked esthetics, nails and personal color to help you feel your best.",
    desc_gyul: "Like a zesty Jeju tangerine, something new will lift your mood. We filled your trip with instructor-led craft and cooking classes.",
    desc_halla: "Like the wind sweeping over Hallasan, moving your body clears your mind. We planned an active trip with yoga, Pilates and aqua fitness.",
    desc_dol: "Like the dol hareubang that has guarded Jeju for centuries, you've been holding on for a long time. We chose herbal tea, posture care and stretching to look after your body gently. You can add checkups or Korean medicine yourself in AI Picks.",
  },
};

// 답변은 메모리에만 (새로고침하면 사라진다)
const MOOD_FRESH = { step: 1, color: null, scenes: [], weather: null, battery: 50, pace: null, companion: "solo", result: null };
const moodState = { ...MOOD_FRESH };
function moodReset() { Object.assign(moodState, { ...MOOD_FRESH, scenes: [] }); }
const moodCourse = {}; // 캐릭터·언어별 추천 결과 (같은 화면을 다시 그릴 때 다시 부르지 않게)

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

function moodParams(charId, s) {
  const p = MOOD_CHARS[charId].params;
  return {
    interests: p.interests, subs: p.subs, purpose: p.purpose, budget_krw: MOOD_BUDGET, days: MOOD_DAYS,
    companion: (s && s.companion) || "solo",
    pace: s && s.pace === "slow" ? "slow" : p.pace, persona: charId,
  };
}

async function moodFetchCourse(charId, lang, s) {
  const body = { ...moodParams(charId, s), lang };
  const key = JSON.stringify(body);
  if (!moodCourse[key]) {
    moodCourse[key] = fetch("/api/recommend", { method: "POST", headers: { "Content-Type": "application/json" }, body: key })
      .then((r) => { if (!r.ok) throw new Error(`recommend ${r.status}`); return r.json(); });
    moodCourse[key].catch(() => delete moodCourse[key]);
  }
  return moodCourse[key];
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
    overlay.remove();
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
      MOOD_CHAR_ORDER.map((k) => el("span", { style: `background:${MOOD_CHARS[k].color}`, text: MOOD_CHARS[k].emblem }))),
    el("div", { class: "mood-banner-text" },
      el("strong", { text: mt(lang, "title") }),
      el("p", { text: mt(lang, "banner_desc") })),
    el("a", { class: "btn-accent", href: "#mood", text: mt(lang, "start"),
      onclick: moodReset }),
    el("button", { type: "button", class: "mood-close", "aria-label": mt(lang, "close"), text: "×",
      onclick: () => { try { sessionStorage.setItem("moodBannerClosed", "1"); } catch {} box.remove(); } }),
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
        { cls: "weather", sub: M(`weather_${w.id}_sub`), children: [el("span", { class: "wx", text: w.icon })] })));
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

async function moodResult(lang, charId, gauges, shared) {
  const M = (k, v) => mt(lang, k, v);
  const c = MOOD_CHARS[charId];
  const name = M(`name_${charId}`);
  let course;
  try {
    course = await moodFetchCourse(charId, lang, shared ? null : moodState);
  } catch (e) {
    console.error(e);
    course = null;
  }
  const copyBtn = el("button", { type: "button", class: "btn-ghost", text: M("copy") });
  copyBtn.addEventListener("click", async () => {
    const url = `${location.origin}${location.pathname}#mood/${charId}`;
    try { await navigator.clipboard.writeText(url); copyBtn.textContent = M("copied"); } catch { prompt(M("copy"), url); }
  });
  const tweak = () => {
    const p = moodParams(charId, shared ? null : moodState);
    Object.assign(recState, { interests: new Set(p.interests), subs: new Set(p.subs), purpose: p.purpose,
      companion: p.companion, pace: p.pace, days: MOOD_DAYS, budget: MOOD_BUDGET, result: null });
    location.hash = "#recommend";
  };

  return [
    shared ? el("div", { class: "card mood-shared" }, el("span", { text: M("shared") }),
      el("a", { class: "btn-accent", href: "#mood", text: M("try_it"), onclick: moodReset })) : null,
    el("section", { class: "card char-card", style: `--char:${c.color}` },
      moodCharArt(charId, lang),
      el("div", { class: "char-text" },
        el("span", { class: "eyebrow", text: M("my_char") }),
        el("h1", { text: name }),
        el("p", { class: "char-tag", text: M(`tag_${charId}`) }),
        el("p", { class: "desc", text: M(`desc_${charId}`) }),
        gauges ? el("div", { class: "gauges" },
          el("span", { class: "label", text: M("my_state") }),
          moodGauge(M("g_energy"), gauges.energy, lang),
          moodGauge(M("g_calm"), gauges.calm, lang),
          moodGauge(M("g_novelty"), gauges.novelty, lang)) : null,
        el("div", { class: "actions" },
          el("button", { type: "button", class: "btn-ghost", text: M("tweak"), onclick: tweak }),
          shared ? null : copyBtn,
          shared ? null : el("a", { class: "btn-ghost", href: "#mood", text: M("retry"), onclick: moodReset })),
      ),
    ),
    el("h2", { text: M("course", { name }) }),
    el("p", { class: "desc", text: M("course_note") }),
    ...(course && course.results.length
      ? course.results.slice(0, 2).map((x) => recCard(x, lang))
      : [message(t(lang, course ? "rec_none" : "load_error"))]),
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
