// 비짓제주(VISIT JEJU) 실제 장소: ① 캐릭터별 자유시간 명소, ② 업체 근처 함께 가기
// - 서버: /api/visitjeju/* (database/visitjeju/visitjeju.json). 파일이 없으면 화면에 아무것도 나오지 않는다.
// - 우리 입점 업체(가상)와 섞지 않는다. 가격·예약이 없으므로 패키지에 넣지 않고 "함께 들를 곳"으로만 보여 준다.
// - 사진은 비짓제주 원본 주소를 그대로 쓰고, 출처를 항상 함께 적는다.

const VJ_TEXT = {
  ko: {
    near_title: "근처에 함께 들를 곳",
    near_hint: "걸어서 {n}분 안에 있는 실제 장소예요 · 비짓제주 소개",
    day_near: "이날 근처에 함께 들를 곳",
    char_title: "{name}의 자유시간 명소",
    char_hint: "프로그램 사이 자유시간에 들르기 좋은 실제 제주 장소예요. 신제주에서 {km}km 안, 비짓제주에 소개된 곳 중 캐릭터 성격에 맞는 곳을 골랐어요.",
    from_center: "신제주에서 약 {n}km",
    real: "실제 장소",
    note: "가격·운영 시간·예약은 각 장소에 직접 확인해 주세요. 거리는 직선거리로 잰 대략값이에요.",
    course_title: "무료 자연 코스",
    course_hint: "제주 곳곳의 숲길·오름·해변을 걷고, 근처 식당·가게까지 이어 둔 자유 코스예요. 모두 비짓제주에 소개된 실제 장소이고, 예약 없이 다녀올 수 있어요.",
    type_forest: "숲길·곶자왈", type_oreum: "오름", type_beach: "해변", type_coast: "해안 산책",
    zone_city: "제주시", zone_east: "동쪽", zone_west: "서쪽", zone_south: "남쪽",
    course_badge: "자연 코스",
    half_day: "반나절",
    course_free: "무료",
    course_fit: "{name}에게 맞아요",
    course_meta: "{n}곳 · 신제주에서 약 {km}km",
    course_meta_zone: "{zone} · {n}곳 · 신제주에서 약 {km}km",
    step_walk: "걷기",
    step_stop: "들르기",
    from_shin: "신제주에서 약 {n}km",
    from_prev: "앞 장소에서 약 {n}km",
    course_places: "코스 순서",
    course_map: "코스 지도",
    course_far: "신제주에서 약 {km}km 떨어져 있어 차나 택시로 이동해요.",
    course_near: "신제주에서 약 {km}km라 가까워요. 프로그램 사이에 다녀오기 좋아요.",
    course_note: "입장료 없이 걸을 수 있는 숲·해변·오름 위주로 골랐어요. 주차료·운영 시간·탐방로 통제 여부는 각 장소에서 확인해 주세요. 식당·가게는 이용한 만큼 비용이 들어요.",
    course_map_note: "번호는 걷는 순서예요. 거리는 직선거리로 잰 대략값이에요.",
    rec_course_title: "제주 숲길에서 바다까지",
    rec_course_hint: "고른 여행 목적과 일정에 맞춘 무료 자연 코스예요. 예약 없이 패키지 일정 사이에 다녀올 수 있어요.",
    rec_course_recovery: "시술·수술을 받았다면 병원에서 괜찮다고 한 활동만 해 주세요. 이 추천은 의료 조언이 아니에요.",
    credit: "출처: 제주관광공사 비짓제주",
    rec_course_hint_walk: "걸으며 고른 활동을 실제 제주 장소로 이어 둔 무료 자연 코스예요. 예약 없이 패키지 일정 사이에 다녀올 수 있어요.",
    walk_badge: "걸으며 고른 {names}",
  },
  "zh-CN": {
    near_title: "顺路可去的地方",
    near_hint: "步行{n}分钟内的真实地点 · 来自 VISIT JEJU",
    day_near: "当天顺路可去",
    char_title: "{name}的自由时间去处",
    char_hint: "适合在项目之间的空闲时间顺路去的济州真实地点，从 VISIT JEJU 介绍的、距新济州{km}公里以内的地方中按角色性格挑选。",
    from_center: "距新济州约{n}公里",
    real: "真实地点",
    note: "价格、营业时间和预约请直接向各地点确认。距离为直线距离，仅供参考。",
    course_title: "免费自然路线",
    course_hint: "漫步济州各地的林道、火山锥与海边，再顺路去附近的餐厅和小店。都是 VISIT JEJU 介绍的真实地点，无需预约，自由前往。",
    type_forest: "林道·戈特贾瓦尔", type_oreum: "火山锥(岳)", type_beach: "海边", type_coast: "海岸散步",
    zone_city: "济州市", zone_east: "东部", zone_west: "西部", zone_south: "南部",
    course_badge: "自然路线",
    half_day: "半天",
    course_free: "免费",
    course_fit: "适合{name}",
    course_meta: "{n}个地点 · 距新济州约{km}公里",
    course_meta_zone: "{zone} · {n}个地点 · 距新济州约{km}公里",
    step_walk: "步行",
    step_stop: "顺路",
    from_shin: "距新济州约{n}公里",
    from_prev: "距上一站约{n}公里",
    course_places: "路线顺序",
    course_map: "路线地图",
    course_far: "距新济州约{km}公里，需乘车或打车前往。",
    course_near: "距新济州约{km}公里，很近，适合在项目之间前往。",
    course_note: "主要挑选了无需门票即可步行的森林、海边与火山锥。停车费、开放时间及步道是否管制，请向各地点确认。餐厅和小店按实际消费付费。",
    course_map_note: "数字为步行顺序。距离为直线距离，仅供参考。",
    rec_course_title: "从济州林道到海边",
    rec_course_hint: "根据您选择的旅行目的和天数挑选的免费自然路线，无需预约，可安排在套餐行程之间。",
    rec_course_recovery: "如接受了治疗或手术，请只进行医院允许的活动。本推荐不构成医疗建议。",
    credit: "来源：济州观光公社 VISIT JEJU",
    rec_course_hint_walk: "把您边走边选的活动连到济州真实地点的免费自然路线，无需预约，可安排在套餐行程之间。",
    walk_badge: "边走边选：{names}",
  },
  en: {
    near_title: "Places to visit nearby",
    near_hint: "Real places within a {n}-minute walk · from VISIT JEJU",
    day_near: "Nearby on this day",
    char_title: "Free-time spots for {name}",
    char_hint: "Real Jeju places within {km} km of Shin-Jeju that are easy to drop by between programs, picked from VISIT JEJU to match your character.",
    from_center: "About {n} km from Shin-Jeju",
    real: "Real place",
    note: "Please check prices, hours and bookings with each place. Distances are rough straight-line estimates.",
    course_title: "Free nature courses",
    course_hint: "Walk forest trails, oreums and beaches all over Jeju, then stop by nearby places to eat and shop. All are real places featured on VISIT JEJU, with no booking needed.",
    type_forest: "Forests & Gotjawal", type_oreum: "Oreums", type_beach: "Beaches", type_coast: "Coastal walks",
    zone_city: "Jeju City", zone_east: "East", zone_west: "West", zone_south: "South",
    course_badge: "Nature course",
    half_day: "Half day",
    course_free: "Free",
    course_fit: "Good for {name}",
    course_meta: "{n} stops · about {km} km from Shin-Jeju",
    course_meta_zone: "{zone} · {n} stops · about {km} km from Shin-Jeju",
    step_walk: "Walk",
    step_stop: "Stop by",
    from_shin: "About {n} km from Shin-Jeju",
    from_prev: "About {n} km from the previous stop",
    course_places: "Course order",
    course_map: "Course map",
    course_far: "About {km} km from Shin-Jeju, so go by car or taxi.",
    course_near: "Only about {km} km from Shin-Jeju, easy to fit between programs.",
    course_note: "We picked mostly forests, beaches and volcanic cones you can walk without an entry fee. Please check parking fees, opening hours and trail closures with each place. Restaurants and shops cost what you spend.",
    course_map_note: "Numbers show the walking order. Distances are rough straight-line estimates.",
    rec_course_title: "From Jeju's forest trails to the sea",
    rec_course_hint: "Free nature courses picked for your purpose and length of stay. No booking needed; fit them between package days.",
    rec_course_recovery: "If you had a treatment or surgery, only do activities your clinic has approved. This is not medical advice.",
    credit: "Source: Jeju Tourism Organization, VISIT JEJU",
    rec_course_hint_walk: "Free nature courses that link what you picked on your walk to real places in Jeju. No booking needed; fit them between package days.",
    walk_badge: "From your walk: {names}",
  },
};

function vt(lang, key, vars) {
  let s = (VJ_TEXT[lang] && VJ_TEXT[lang][key]) || VJ_TEXT.en[key] || "";
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, v);
  return s;
}

// 비짓제주 글자: 그 언어가 비어 있으면 영어 → 한국어 순으로
function vjPick(text, lang) {
  return pick(text, lang) || (text && (text.en || text.ko)) || "";
}

async function vjGet(path) {
  try {
    return await api(path);
  } catch {
    return { available: false, items: [], credit: {} };
  }
}

function vjNearbyData(lat, lng, { minutes = 15, limit = 6 } = {}) {
  return vjGet(`/api/visitjeju/nearby?lat=${lat}&lng=${lng}&minutes=${minutes}&limit=${limit}`);
}

function vjImg(src, alt, cls) {
  if (!src) return null;
  const img = el("img", { src, alt: alt || "", loading: "lazy", decoding: "async", referrerpolicy: "no-referrer" });
  const box = el("div", { class: cls }, img);
  img.addEventListener("error", () => box.remove());
  return box;
}

function vjCard(it, lang, meta) {
  const title = vjPick(it.title, lang);
  return el("div", { class: "card vj-card" },
    vjImg(it.photo || it.thumb, title, "vj-img"),
    el("div", { class: "card-top" },
      el("span", { class: "badge vj-badge", text: vt(lang, "real") }),
      el("span", { class: "badge muted", text: vjPick(it.category_label, lang) }),
    ),
    el("h3", { text: title }),
    vjPick(it.intro, lang) ? el("p", { class: "card-desc vj-intro", text: vjPick(it.intro, lang) }) : null,
    el("div", { class: "vj-meta", text: meta }),
  );
}

function vjCredit(data, lang) {
  return el("p", { class: "note vj-credit" }, `${vjPick(data.credit, lang)} · ${vt(lang, "note")}`);
}

// ② 업체 근처 함께 가기 (업체 상세): 카드 묶음
function vjNearbySection(data, lang, minutes) {
  if (!data || !data.items || !data.items.length) return [];
  return [
    el("h2", { text: vt(lang, "near_title") }),
    el("p", { class: "desc vj-hint", text: vt(lang, "near_hint", { n: minutes }) }),
    el("div", { class: "grid grid-3 vj-grid" }, data.items.map((it) => vjCard(it, lang, t(lang, "walk_min", { n: it.walk_min })))),
    vjCredit(data, lang),
  ];
}

// ② 패키지 상세의 일차별 한 줄: 작은 사진 + 이름 + 도보 시간
function vjDayStrip(items, lang) {
  if (!items || !items.length) return null;
  return el("div", { class: "vj-day" },
    el("div", { class: "vj-day-title", text: vt(lang, "day_near") }),
    el("div", { class: "vj-chips" }, items.map((it) =>
      el("span", { class: "vj-chip", title: vjPick(it.intro, lang) },
        vjImg(it.thumb || it.photo, "", "vj-chip-img"),
        el("span", { class: "vj-chip-text" },
          el("strong", { text: vjPick(it.title, lang) }),
          el("small", { text: `${vjPick(it.category_label, lang)} · ${t(lang, "walk_min", { n: it.walk_min })}` }))))),
  );
}

// 패키지 일정의 날마다 첫 업체 위치에서 근처 장소를 받아, 날끼리 겹치지 않게 나눈다
async function vjDaysNearby(segs, bizById, perDay = 3) {
  const points = segs.map((seg) => {
    if (seg.rest || !seg.items || !seg.items.length) return null;
    const b = bizById[seg.items[0].business_id];
    return b ? b : null;
  });
  const results = await Promise.all(points.map((b) => b ? vjNearbyData(b.lat, b.lng, { minutes: 15, limit: 9 }) : null));
  const seen = new Set();
  const credit = (results.find((r) => r && r.items && r.items.length) || {}).credit || {};
  const days = results.map((r) => {
    if (!r || !r.items) return [];
    const out = r.items.filter((it) => !seen.has(it.id)).slice(0, perDay);
    out.forEach((it) => seen.add(it.id));
    return out;
  });
  return { days, credit, any: days.some((d) => d.length) };
}

// 카드를 옆으로 넘기는 줄: 홈의 시장별 줄과 같은 모양(.rail-track, .rail-btn)을 쓴다
// 화살표(←→)·가로 스크롤·손가락으로 밀기. 좁은 화면에서는 화살표가 숨고 밀어서 넘긴다
function vjRail(cards, label, lang) {
  const track = el("div", { class: "rail-track vj-rail-track", tabindex: "0", role: "region", "aria-label": label }, cards);
  const step = (dir) => track.scrollBy({ left: dir * track.clientWidth * 0.85, behavior: REDUCED_MOTION ? "auto" : "smooth" });
  const prev = el("button", { type: "button", class: "rail-btn", "aria-label": t(lang, "rail_prev"), onclick: () => step(-1) }, icon("chevronLeft", 20));
  const next = el("button", { type: "button", class: "rail-btn", "aria-label": t(lang, "rail_next"), onclick: () => step(1) }, icon("chevronRight", 20));
  const sync = () => {
    prev.disabled = track.scrollLeft < 8;
    next.disabled = track.scrollLeft + track.clientWidth > track.scrollWidth - 8;
  };
  track.addEventListener("scroll", sync, { passive: true });
  if ("ResizeObserver" in window) new ResizeObserver(sync).observe(track); // 화면 폭이 바뀌어도 화살표 상태를 맞춘다
  requestAnimationFrame(sync);
  return { track, sync, ctl: el("div", { class: "rail-ctl" }, prev, next) };
}

// ① 캐릭터별 자유시간 명소 (2번 탭 캐릭터 맞춤 화면): 신제주 반경 5km 안, 옆으로 넘기는 카드
async function vjCharSection(charId, lang, name, color) {
  const data = await vjGet(`/api/visitjeju/character/${encodeURIComponent(charId)}?limit=8`);
  if (!data.items || !data.items.length) return [];
  const title = vt(lang, "char_title", { name });
  const rail = vjRail(data.items.map((it) => vjCard(it, lang, vt(lang, "from_center", { n: it.distance_km }))), title, lang);
  return [
    el("section", { class: "vj-rail", style: `--char:${color}` },
      el("h2", { class: "char-day-title", text: title }),
      el("div", { class: "vj-rail-head" },
        el("p", { class: "desc vj-hint", text: vt(lang, "char_hint", { km: data.radius_km || 5 }) }),
        rail.ctl),
      rail.track,
      vjCredit(data, lang)),
  ];
}

// ③ 무료 자연 코스 (2번 탭): 숲·바다·오름을 걷고 근처 식당·가게까지 (비짓제주 실제 장소, 가격·예약 없음)
// - 걷는 곳은 database/seed/nature_courses.json 에서 고르고, 들를 곳은 서버가 근처에서 자동으로 붙인다.
// - 우리 입점 업체(가상) 패키지와 섞지 않고 따로 보여 준다.
const COURSE_NEAR_KM = 6; // 신제주에서 이보다 가까우면 "가까워요", 멀면 "차·택시로"

// reason: 3번 탭 AI 추천에서 붙이는 추천 이유 { text, source: "ai" | "template" }
// badge: 카드 위에 따로 붙일 표시 (예: 걸으며 고른 활동)
function vjCourseCard(c, lang, fitName, reason, badge) {
  return el("a", { class: "card vj-card course-card", href: `#course/${encodeURIComponent(c.id)}` },
    vjImg(c.photo, vjPick(c.title, lang), "vj-img"),
    el("div", { class: "card-top" },
      el("span", { class: "badge vj-badge", text: vjCourseType(c, lang) }),
      el("span", { class: "badge muted", text: vt(lang, "half_day") }),
      c.fit && fitName ? el("span", { class: "badge course-fit", text: vt(lang, "course_fit", { name: fitName }) }) : null,
      badge ? el("span", { class: "badge course-fit", text: badge }) : null),
    el("h3", { text: vjPick(c.title, lang) }),
    el("p", { class: "card-desc vj-intro", text: vjPick(c.summary, lang) }),
    el("div", { class: "vj-meta", text: c.zone
      ? vt(lang, "course_meta_zone", { zone: vt(lang, `zone_${c.zone}`), n: c.places.length, km: c.distance_km })
      : vt(lang, "course_meta", { n: c.places.length, km: c.distance_km }) }),
    reason && reason.text ? el("div", { class: "rec-reason course-reason" },
      el("span", { class: "hint", text: t(lang, reason.source === "ai" ? "rec_reason_ai" : "rec_reason_template") }),
      el("p", { text: reason.text })) : null,
    el("div", { class: "card-bottom" },
      el("strong", { class: "price", text: vt(lang, "course_free") }),
      el("span", { class: "demo-tag", text: vt(lang, "real") })),
  );
}

// ④ 3번 탭 AI 추천 결과 아래 "제주 숲길에서 바다까지": 고른 목적·일정에 맞춘 무료 자연 코스
// 고르기는 서버 규칙(recommend_service._nature_courses), 이유는 AI(실패하면 기본 문장)
// 숲길 걸으며 보기에서 고른 활동과 이어지는 코스는 맨 앞에 오고, 카드에 그 활동 이름을 붙인다
function vjRecCourseSection(courses, lang, purpose) {
  if (!courses || !courses.length) return [];
  const actName = (k) => {
    const p = typeof WALK_PICKS !== "undefined" && WALK_PICKS.activities[k];
    return p ? (p[DATA_KEY[lang]] || p.en) : k;
  };
  const walked = courses.some((c) => (c.walk_match || []).length);
  return [
    el("section", { class: "rec-courses" },
      el("h2", { text: vt(lang, "rec_course_title") }),
      el("p", { class: "desc vj-hint", text: vt(lang, walked ? "rec_course_hint_walk" : "rec_course_hint") }),
      purpose === "recovery" ? el("p", { class: "note medical", text: vt(lang, "rec_course_recovery") }) : null,
      el("div", { class: "grid grid-3 rec-course-grid" },
        courses.map((c) => vjCourseCard(c, lang, null, { text: c.reason, source: c.reason_source },
          (c.walk_match || []).length ? vt(lang, "walk_badge", { names: c.walk_match.map(actName).join(" · ") }) : null))),
      el("p", { class: "note vj-credit", text: `${vt(lang, "credit")} · ${vt(lang, "course_note")}` })),
  ];
}

const COURSE_TYPES = ["forest", "oreum", "beach", "coast"]; // 숲길·곶자왈 / 오름 / 해변 / 해안 산책
function vjCourseType(c, lang) {
  return COURSE_TYPES.includes(c.type) ? vt(lang, `type_${c.type}`) : vt(lang, "course_badge");
}

// 2번 탭 섹션 (전체 보기·캐릭터 맞춤 보기 모두). charId 를 주면 그 캐릭터에 맞는 코스가 먼저 온다
// 위의 칩으로 종류(숲길·곶자왈 / 오름 / 해변 / 해안 산책)를 거른다 (화면 전체를 다시 그리지 않음)
async function vjCourseSection(lang, charId, fitName) {
  const data = await vjGet(`/api/visitjeju/courses${charId ? `?char=${encodeURIComponent(charId)}` : ""}`);
  if (!data.items || !data.items.length) return [];
  const title = vt(lang, "course_title");
  const cardsOf = (list) => list.map((c) => vjCourseCard(c, lang, fitName));
  const rail = vjRail(cardsOf(data.items), title, lang);
  const types = COURSE_TYPES.filter((ty) => data.items.some((c) => c.type === ty));
  const chips = el("div", { class: "row-chips course-chips", role: "group", "aria-label": title });
  const pickType = (ty) => {
    chips.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.type === ty)));
    rail.track.replaceChildren(...cardsOf(ty === "all" ? data.items : data.items.filter((c) => c.type === ty)));
    rail.track.scrollLeft = 0;
    requestAnimationFrame(rail.sync);
  };
  if (types.length > 1) {
    ["all", ...types].forEach((ty) => chips.append(el("button", {
      type: "button", class: "row-chip", "data-type": ty, "aria-pressed": String(ty === "all"),
      text: `${ty === "all" ? t(lang, "filter_all") : vt(lang, `type_${ty}`)} ${ty === "all" ? data.items.length : data.items.filter((c) => c.type === ty).length}`,
      onclick: () => pickType(ty) })));
  }
  return [
    el("section", { class: "vj-rail course-rail" },
      el("h2", { text: title }),
      el("div", { class: "vj-rail-head" },
        el("p", { class: "desc vj-hint", text: vt(lang, "course_hint") }),
        rail.ctl),
      types.length > 1 ? chips : null,
      rail.track,
      vjCredit(data, lang)),
  ];
}

// #course/<id> 코스 상세: 걷는 순서 · 사진 · 지도
async function renderCourseDetail(lang, id) {
  let c;
  try {
    c = await api(`/api/visitjeju/courses/${encodeURIComponent(id)}`);
  } catch {
    return [backLink(lang), message(t(lang, "not_found"))];
  }
  const title = vjPick(c.title, lang);
  const role = (p) => vt(lang, p.role === "walk" ? "step_walk" : "step_stop");
  const pics = c.places.filter((p) => p.photo || p.thumb).slice(0, 3);
  const steps = el("ol", { class: "course-steps" }, c.places.map((p, i) =>
    el("li", { class: `course-step ${p.role}` },
      el("span", { class: "num-dot", "aria-hidden": "true", text: String(i + 1) }),
      vjImg(p.thumb || p.photo, "", "course-thumb"),
      el("div", { class: "course-step-text" },
        el("div", { class: "card-top" },
          el("span", { class: `badge ${p.role === "walk" ? "vj-badge" : "muted"}`, text: role(p) }),
          el("span", { class: "badge muted", text: vjPick(p.category_label, lang) })),
        el("strong", { class: "item-name", text: vjPick(p.title, lang) }),
        vjPick(p.intro, lang) ? el("p", { class: "card-desc", text: vjPick(p.intro, lang) }) : null,
        el("small", { class: "vj-meta", text: vt(lang, i === 0 ? "from_shin" : "from_prev", { n: p.from_prev_km }) })))));
  const points = c.places.map((p, i) => ({
    lat: p.lat, lng: p.lng, category: "vj", num: i + 1, day: 1, label: vjPick(p.title, lang), sub: role(p),
  }));
  return [
    backLink(lang),
    el("div", { class: "card-top" },
      el("span", { class: "badge vj-badge", text: vjCourseType(c, lang) }),
      c.zone ? el("span", { class: "badge muted", text: vt(lang, `zone_${c.zone}`) }) : null,
      el("span", { class: "badge muted", text: vt(lang, "half_day") }),
      el("span", { class: "badge muted", text: vt(lang, "real") })),
    el("h1", { text: title }),
    el("p", { class: "desc", text: vjPick(c.summary, lang) }),
    pics.length ? el("div", { class: "pkg-gallery course-gallery" },
      pics.map((p) => vjImg(p.photo || p.thumb, vjPick(p.title, lang), "gallery-img"))) : null,
    el("p", { class: "notice", text: vt(lang, c.distance_km > COURSE_NEAR_KM ? "course_far" : "course_near", { km: c.distance_km }) }),
    el("h2", { text: vt(lang, "course_places") }),
    steps,
    el("h2", { text: vt(lang, "course_map") }),
    makeMap(points, { height: 340, route: true, note: vt(lang, "course_map_note") }),
    el("div", { class: "total" },
      el("span", { text: title }),
      el("strong", { text: vt(lang, "course_free") })),
    el("p", { class: "note", text: vt(lang, "course_note") }),
    vjCredit(c, lang),
  ];
}
