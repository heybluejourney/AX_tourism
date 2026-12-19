/*
 * [시안 G · 팀원 C] 홈 화면 (laserandme.com 구성 참고, 글·사진·후기는 가져오지 않음)
 * 첫 화면(글 + 큰 사진 + 업종 썸네일) → 소개(사진 + 사실 4개) → 업종 4개(어두운 구역)
 * → (기존 시장별 패키지 줄) → 숫자 띠 → 무드 체크 띠
 * 숫자·가격은 서버 값을 그 자리에서 센다. 후기·평점·수상·전후 사진은 쓰지 않는다.
 */
const G_TEXT = {
  ko: {
    kicker: "신제주 의료 · 뷰티 · 힐링 · 웰니스",
    title1: "제주에서,", title2: "회복하는 여행.",
    lead: "진료와 관리 뒤에 쉬어 가는 일정까지. 신제주 업체와 패키지를 간체·영문으로 한곳에서 보고, 마음에 드는 것만 모아 예약을 요청하세요.",
    ai: "AI로 내 패키지 찾기", browse: "전체 패키지 둘러보기",
    viewing: "지금 보는 업종", all: "전체", pkgN: "패키지 {n}개", from: "{p}부터",
    photo: "사진은 시연용으로 만든 이미지예요. 실제 업체 사진이 아닙니다.", tag: "시연용 이미지", pickPhoto: "업종 사진 고르기",
    aboutKicker: "제주 웰니스 AX는", about1: "치료부터 쉼까지,", about2: "한 번에 고르는 곳.",
    aboutBody: "중화권·동남아 여행자가 신제주의 의료·뷰티·힐링·웰니스 업체를 자기 언어로 보고, 일정에 맞는 패키지를 고를 수 있게 만들었어요. 가격과 예약 방법은 업체가 적은 사실 그대로 보여 줘요.",
    facts: [["한국어 · 간체 · 영문", "업체 소개와 패키지를 세 언어로"], ["AI 맞춤 추천", "관심사·일수·예산으로 패키지 추천"],
      ["1분 무드 체크", "질문 몇 개로 나와 닮은 제주 캐릭터"], ["내 여행에 모아 예약 요청", "찜한 것을 모아 업체에 한 번에"]],
    aboutAlt: "찻잔과 한방차가 놓인 쉼 공간 (시연용 이미지)",
    catKicker: "업종별 패키지", catTitle: "네 가지 방법으로 쉬어 가세요.", catAll: "전체 패키지 보기",
    eg: { medical: "한방 체질 상담, 피부 시술, 건강검진 뒤 회복 일정", beauty: "퍼스널컬러, 에스테틱, 네일·헤어와 제주 화장품",
      healing: "쿠킹·공예 클래스로 손을 쓰며 쉬는 하루", wellness: "요가·명상, 족욕과 스파 바디테라피" },
    stPkg: "패키지", stBiz: "입점 업체 (가상)", stCourse: "무료 자연 코스", stLang: "지원 언어",
    stNote: "시연 서버에서 지금 센 숫자예요. 업체와 패키지는 시연용 가상 데이터예요.",
    ctaKicker: "처음이라면", cta1: "1분 무드 체크로", cta2: "시작해 보세요.",
    ctaBody: "색·장면·마음을 고르면 제주 캐릭터 5종 가운데 나와 닮은 하나와 회복 코스를 보여 드려요.",
    ctaMood: "무드 체크 시작", ctaAi: "AI 추천 받기",
  },
  "zh-CN": {
    kicker: "新济州 医疗 · 美容 · 疗愈 · 康养",
    title1: "在济州，", title2: "来一场恢复之旅。",
    lead: "从诊疗、护理到之后的休养行程。用中文一次看懂新济州的商家与套餐，把喜欢的收藏起来再提交预约请求。",
    ai: "用 AI 找适合我的套餐", browse: "查看全部套餐",
    viewing: "当前类别", all: "全部", pkgN: "{n} 个套餐", from: "{p} 起",
    photo: "图片为演示用示意图，并非真实商家照片。", tag: "演示用图片", pickPhoto: "选择类别图片",
    aboutKicker: "济州康养 AX", about1: "从治疗到休养，", about2: "一次选好。",
    aboutBody: "让来自中华圈和东南亚的游客用自己的语言浏览新济州的医疗、美容、疗愈、康养商家，并按行程挑选套餐。价格和预约方式按商家填写的事实原样展示。",
    facts: [["韩文 · 简体 · 英文", "商家介绍与套餐提供三种语言"], ["AI 定制推荐", "按兴趣、天数和预算推荐套餐"],
      ["1分钟心情测试", "几个问题找到与你相似的济州角色"], ["收藏到我的行程再预约", "把收藏的内容一次发给商家"]],
    aboutAlt: "摆着茶杯与韩方茶的休憩空间（演示图片）",
    catKicker: "按类别的套餐", catTitle: "四种方式，好好休息。", catAll: "查看全部套餐",
    eg: { medical: "韩医体质咨询、皮肤医美、体检后的恢复行程", beauty: "个人色彩、美容护理、美甲美发与济州化妆品",
      healing: "烹饪与手作课程，动动手放松一天", wellness: "瑜伽冥想、足浴与水疗身体理疗" },
    stPkg: "套餐", stBiz: "入驻商家（虚拟）", stCourse: "免费自然路线", stLang: "支持语言",
    stNote: "数字来自演示服务器的实时统计。商家与套餐均为演示用虚拟数据。",
    ctaKicker: "第一次来？", cta1: "从1分钟心情测试", cta2: "开始吧。",
    ctaBody: "选择颜色、场景和心情，就能在5位济州角色中找到与你相似的那位，并看到恢复路线。",
    ctaMood: "开始心情测试", ctaAi: "获取 AI 推荐",
  },
  en: {
    kicker: "Medical · Beauty · Healing · Wellness in New Jeju",
    title1: "In Jeju,", title2: "travel to recover.",
    lead: "From treatment and care to the slow days after. See New Jeju's businesses and packages in English, save what you like, and send one booking request.",
    ai: "Find my package with AI", browse: "Browse all packages",
    viewing: "Now viewing", all: "All", pkgN: "{n} packages", from: "from {p}",
    photo: "Photos are demo images, not real business photos.", tag: "Demo image", pickPhoto: "Choose a category photo",
    aboutKicker: "Jeju Wellness AX", about1: "From treatment to rest,", about2: "chosen in one place.",
    aboutBody: "Built so travelers from Greater China and Southeast Asia can read about New Jeju's medical, beauty, healing and wellness businesses in their own language and pick packages that fit their trip. Prices and booking methods are shown exactly as the business wrote them.",
    facts: [["Korean · Chinese · English", "Business info and packages in three languages"], ["AI recommendations", "Packages by interest, days and budget"],
      ["1-minute mood check", "A few questions, one Jeju character like you"], ["Collect in My Trip, then request", "Send everything you saved at once"]],
    aboutAlt: "A resting space with a teacup and herbal tea (demo image)",
    catKicker: "Packages by category", catTitle: "Four ways to slow down.", catAll: "See all packages",
    eg: { medical: "Korean medicine consults, skin treatments, recovery after a checkup", beauty: "Personal color, esthetics, nails and hair, Jeju cosmetics",
      healing: "Cooking and craft classes for a hands-on day", wellness: "Yoga and meditation, foot baths and spa body therapy" },
    stPkg: "Packages", stBiz: "Businesses (demo)", stCourse: "Free nature courses", stLang: "Languages",
    stNote: "Counted live on the demo server. Businesses and packages are demo data.",
    ctaKicker: "First time here?", cta1: "Start with the", cta2: "1-minute mood check.",
    ctaBody: "Pick a color, a scene and a mood to meet the one of five Jeju characters most like you, with a recovery course.",
    ctaMood: "Start the mood check", ctaAi: "Get AI picks",
  },
};
const G_PHOTOS = [
  { id: "all", img: "/media/pkg-spa3.jpg" },
  { id: "medical", img: "/media/pkg-medical2.jpg", card: "/media/pkg-medical.jpg" },
  { id: "beauty", img: "/media/pkg-beauty5.jpg", card: "/media/pkg-beauty2.jpg" },
  { id: "healing", img: "/media/pkg-healing2.jpg", card: "/media/pkg-class.jpg" },
  { id: "wellness", img: "/media/pkg-wellness.jpg", card: "/media/pkg-wellness2.jpg" },
];
const gT = (lang) => G_TEXT[lang] || G_TEXT.ko;
const gFill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k]);
const gCheck = () => icon("check", 18);

// 업종별 개수·최저가 (서버 패키지에서 바로 계산)
function gThemeStats(pkgs) {
  const out = { all: { count: pkgs.length } };
  for (const p of pkgs) {
    const s = out[p.theme] || (out[p.theme] = { count: 0, from: Infinity });
    s.count += 1; s.from = Math.min(s.from, p.total_price_krw);
  }
  return out;
}

function gHero(lang, stats) {
  const T = gT(lang);
  const stage = el("img", { class: "g-stage-img", alt: "", src: G_PHOTOS[0].img });
  const viewing = el("p", { class: "g-viewing" });
  const paintViewing = (id) => {
    const s = stats[id] || { count: 0 };
    const name = id === "all" ? T.all : t(lang, `theme_${id}`);
    viewing.replaceChildren(`${T.viewing}: `, el("b", { text: name }),
      ` · ${gFill(T.pkgN, { n: s.count })}${s.from && s.from !== Infinity ? ` · ${gFill(T.from, { p: won(s.from, lang) })}` : ""}`);
  };
  paintViewing("all");
  const thumbs = el("div", { class: "g-thumbs", role: "group", "aria-label": T.pickPhoto },
    G_PHOTOS.map((ph, k) => el("button", {
      type: "button", class: "g-thumb", "aria-pressed": String(k === 0),
      onclick: (e) => {
        thumbs.querySelectorAll(".g-thumb").forEach((b) => b.setAttribute("aria-pressed", String(b === e.currentTarget)));
        stage.style.opacity = "0";
        setTimeout(() => { stage.src = ph.img; stage.style.opacity = "1"; }, REDUCED_MOTION ? 0 : 160);
        paintViewing(ph.id);
      },
    }, el("img", { alt: "", src: ph.img, loading: "lazy" }), el("span", { text: ph.id === "all" ? T.all : t(lang, `theme_${ph.id}`) }))));
  return el("section", { class: "g-hero" },
    el("div", { class: "g-hero-text" },
      el("p", { class: "g-kicker", text: T.kicker }),
      el("h1", { class: "g-h1" }, T.title1, el("br"), el("span", { class: "g-accent", text: T.title2 })),
      el("p", { class: "g-lead", text: T.lead }),
      el("div", { class: "g-actions" },
        el("a", { class: "g-btn g-btn-fill", href: "#recommend" }, el("span", { text: T.ai }), icon("arrowRight", 16)),
        el("a", { class: "g-btn g-btn-line", href: "#packages", text: T.browse })),
      viewing,
      el("p", { class: "g-note", text: T.photo })),
    el("div", { class: "g-hero-media" },
      el("div", { class: "g-stage" }, stage, el("span", { class: "g-tag", text: T.tag })),
      thumbs));
}

function gAbout(lang) {
  const T = gT(lang);
  return el("section", { class: "g-about" },
    el("div", { class: "g-about-photo" }, el("img", { alt: T.aboutAlt, src: "/media/pkg-tea1.jpg", loading: "lazy" })),
    el("div", {},
      el("p", { class: "g-kicker", text: T.aboutKicker }),
      el("h2", { class: "g-h2" }, T.about1, el("br"), el("span", { class: "g-accent", text: T.about2 })),
      el("p", { class: "g-body", text: T.aboutBody }),
      el("ul", { class: "g-facts" }, T.facts.map(([b, s]) =>
        el("li", {}, gCheck(), el("div", {}, el("b", { text: b }), el("small", { text: s })))))));
}

function gCats(lang, stats) {
  const T = gT(lang);
  return el("section", { class: "g-dark" },
    el("div", { class: "g-dark-in" },
      el("div", { class: "g-dark-head" },
        el("div", {}, el("p", { class: "g-kicker", text: T.catKicker }), el("h2", { class: "g-h2", text: T.catTitle })),
        el("a", { href: "#packages" }, el("span", { text: T.catAll }), icon("arrowRight", 16))),
      el("div", { class: "g-cats" }, G_PHOTOS.slice(1).map((ph, k) => {
        const s = stats[ph.id] || { count: 0, from: Infinity };
        return el("a", { class: "g-cat", href: "#packages" },
          el("span", { class: "g-num", text: `0${k + 1}` }),
          el("h3", { text: t(lang, `theme_${ph.id}`) }),
          el("span", { class: "g-from" }, `${gFill(T.pkgN, { n: s.count })} · `,
            el("b", { text: s.from !== Infinity ? gFill(T.from, { p: won(s.from, lang) }) : "" })),
          el("span", { class: "g-rule", "aria-hidden": "true" }),
          el("p", { text: T.eg[ph.id] }),
          el("div", { class: "g-cat-img" }, el("img", { alt: "", src: ph.card, loading: "lazy" })));
      }))));
}

function gStats(lang, nPkg, nBiz, nCourse) {
  const T = gT(lang);
  const items = [[nPkg, T.stPkg], [nBiz, T.stBiz], [nCourse, T.stCourse], [3, T.stLang]].filter(([n]) => n > 0);
  return el("section", { class: "g-stats" },
    el("ul", { style: `--n:${items.length}` }, items.map(([n, label]) => el("li", {}, el("b", { text: String(n) }), el("span", { text: label })))),
    el("p", { class: "g-src", text: T.stNote }));
}

function gCta(lang) {
  const T = gT(lang);
  return el("section", { class: "g-cta" },
    el("p", { class: "g-kicker g-kicker-center", text: T.ctaKicker }),
    el("h2", { class: "g-h2" }, `${T.cta1} `, el("span", { class: "g-accent", text: T.cta2 })),
    el("p", { class: "g-body", text: T.ctaBody }),
    el("div", { class: "g-actions g-actions-center" },
      el("a", { class: "g-btn g-btn-fill", href: "#mood", text: T.ctaMood }),
      el("a", { class: "g-btn g-btn-line", href: "#recommend", text: T.ctaAi })));
}

// 홈 G: 서버에서 업체 수·자연 코스 수를 받아 숫자 띠에 쓴다 (못 받으면 그 칸은 빼고 보여 줌)
async function homeG(lang, pkgs) {
  const [biz, courses] = await Promise.all([
    api("/api/businesses").catch(() => []),
    api("/api/visitjeju/courses").catch(() => null),
  ]);
  const stats = gThemeStats(pkgs);
  const nCourse = courses && courses.available && Array.isArray(courses.items) ? courses.items.length : 0;
  return {
    hero: gHero(lang, stats), about: gAbout(lang), cats: gCats(lang, stats),
    stats: gStats(lang, pkgs.length, biz.length, nCourse), cta: gCta(lang),
  };
}

// [시안 G · 팀원 C] 넘김 표시: 지금 장은 긴 검은 알약, 나머지는 작은 점, 옆에 "1 / 4" 알약
// onGo(k)가 있으면 점을 눌러 그 장으로 간다. 돌려받은 요소의 .set(i)로 지금 장을 알려 준다.
function gDots(n, onGo, label) {
  const dots = Array.from({ length: n }, (_, k) => el("button", { type: "button", class: "g-dot",
    "aria-label": `${k + 1} / ${n}`, onclick: onGo ? () => onGo(k) : null }));
  const count = el("span", { class: "g-count", "aria-live": "polite" });
  const root = el("div", { class: "g-dots", role: "group", "aria-label": label || "Slides" }, el("div", { class: "g-dot-row" }, dots), count);
  root.set = (i) => {
    dots.forEach((d, k) => d.setAttribute("aria-current", String(k === i)));
    count.textContent = `${i + 1} / ${n}`;
  };
  root.set(0);
  return root;
}
