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
    char_hint: "프로그램 사이 자유시간에 들르기 좋은 실제 제주 장소예요. 비짓제주에 소개된 곳 중 캐릭터 성격에 맞는 곳을 골랐어요.",
    from_center: "신제주에서 약 {n}km",
    real: "실제 장소",
    note: "가격·운영 시간·예약은 각 장소에 직접 확인해 주세요. 거리는 직선거리로 잰 대략값이에요.",
  },
  "zh-CN": {
    near_title: "顺路可去的地方",
    near_hint: "步行{n}分钟内的真实地点 · 来自 VISIT JEJU",
    day_near: "当天顺路可去",
    char_title: "{name}的自由时间去处",
    char_hint: "适合在项目之间的空闲时间顺路去的济州真实地点，从 VISIT JEJU 介绍的地方中按角色性格挑选。",
    from_center: "距新济州约{n}公里",
    real: "真实地点",
    note: "价格、营业时间和预约请直接向各地点确认。距离为直线距离，仅供参考。",
  },
  en: {
    near_title: "Places to visit nearby",
    near_hint: "Real places within a {n}-minute walk · from VISIT JEJU",
    day_near: "Nearby on this day",
    char_title: "Free-time spots for {name}",
    char_hint: "Real Jeju places that are easy to drop by between programs, picked from VISIT JEJU to match your character.",
    from_center: "About {n} km from Shin-Jeju",
    real: "Real place",
    note: "Please check prices, hours and bookings with each place. Distances are rough straight-line estimates.",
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

// ① 캐릭터별 자유시간 명소 (2번 탭 캐릭터 맞춤 화면)
async function vjCharSection(charId, lang, name, color) {
  const data = await vjGet(`/api/visitjeju/character/${encodeURIComponent(charId)}?limit=8`);
  if (!data.items || !data.items.length) return [];
  return [
    el("h2", { class: "char-day-title", style: `--char:${color}` }, vt(lang, "char_title", { name })),
    el("p", { class: "desc vj-hint", text: vt(lang, "char_hint") }),
    el("div", { class: "grid grid-4 vj-grid" }, data.items.map((it) => vjCard(it, lang, vt(lang, "from_center", { n: it.distance_km })))),
    vjCredit(data, lang),
  ];
}
