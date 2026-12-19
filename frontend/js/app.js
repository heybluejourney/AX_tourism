/*
 * 화면 전환: 주소의 # 뒤 이름으로 화면을 고른다.
 *   #home              S01 홈
 *   #packages          2번 탭 웰니스관광 (업체·패키지)
 *   #recommend         3번 탭 AI 추천 (js/recommend.js)
 *   #mood[/result|/<캐릭터>]  1분 여행 무드 체크 (js/mood.js)
 *   #partner[/<단계>]  4번 탭 업체 입점 (한국어 고정, js/partner.js)
 *   #package/<id>      S02 패키지 상세
 *   #business/<id>     S03 업체 소개
 *   #course/<id>       무료 자연 코스 상세 (비짓제주 실제 장소, js/visitjeju.js)
 *   #account           S11 계정 방식 안내 (js/guide.js)
 *   #entry             S12 입국·비자 안내 (js/guide.js)
 *   #trip              내 여행: 예약 요청·체험 도장·인증 카드·내 후기 (js/trip.js, 시연)
 */
const ROUTES = {
  home: { tab: "home", audience: "visitor", render: renderHome },
  packages: { tab: "packages", audience: "visitor", render: renderPackagesTab },
  recommend: { tab: "recommend", audience: "visitor", render: renderRecommend },
  mood: { tab: "packages", audience: "visitor", render: renderMood }, // 결과가 2번 탭으로 이어진다
  partner: { tab: "partner", audience: "partner", render: renderPartner },
  package: { tab: "packages", audience: "visitor", render: renderPackageDetail },
  business: { tab: "packages", audience: "visitor", render: renderBusinessDetail },
  course: { tab: "packages", audience: "visitor", render: renderCourseDetail },
  account: { tab: null, audience: "visitor", render: renderAccount },
  entry: { tab: null, audience: "visitor", render: renderEntry },
  trip: { tab: null, audience: "visitor", render: renderTrip },
};

const THEMES = ["medical", "beauty", "healing", "wellness"];
const CATEGORIES = ["medical", "beauty", "healing", "wellness"];
let bizFilter = "all";

// ---------- 공통 도구 ----------

function getVisitorLang() {
  const saved = localStorage.getItem("lang");
  return VISITOR_LANGS.includes(saved) ? saved : DEFAULT_LANG;
}

function setVisitorLang(lang) {
  if (VISITOR_LANGS.includes(lang)) localStorage.setItem("lang", lang);
}

function parseHash() {
  const [name, id] = location.hash.replace(/^#/, "").split("/");
  return ROUTES[name] ? { name, id: id ? decodeURIComponent(id) : null } : { name: "home", id: null };
}

function t(lang, key, vars) {
  // 영어 단수형: days_one 처럼 _one 키가 있으면 n=1 일 때 쓴다
  if (vars && Number(vars.n) === 1 && I18N[lang] && I18N[lang][`${key}_one`]) key = `${key}_one`;
  let s = (I18N[lang] && I18N[lang][key]) || (I18N.en && I18N.en[key]) || "";
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, v);
  return s;
}

// API 데이터의 {ko, zh, en} 묶음에서 현재 언어 값 꺼내기
function pick(text, lang) {
  return (text && text[DATA_KEY[lang]]) || "";
}

function areaName(area, lang) {
  return (AREA_NAMES[area] && AREA_NAMES[area][lang]) || area;
}

function won(n, lang) {
  return n === 0 ? t(lang, "free") : `₩${n.toLocaleString("en-US")}`;
}

// 프로그램 가격: 수술 후 경과 확인은 수술비에 포함
function priceText(program, lang) {
  return program.step === "aftercare" ? t(lang, "included") : won(program.price_krw, lang);
}

// 수술 프로그램이면 "회복 n일" 표시
function recoveryBadge(program, lang) {
  return program.recovery_days ? el("span", { class: "badge recovery", text: t(lang, "recovery_n", { n: program.recovery_days }) }) : null;
}

function hasSurgery(items) {
  return items.some((i) => i.program.sub === "surgery" && !i.program.step);
}

// 일정 묶음: 일정이 있는 날은 {day, items}, 일정이 없는 날(수술 회복 중 휴식일)은 이어지는 날끼리 {rest, from, to}
function scheduleSegments(items, days) {
  const byDay = new Map();
  items.forEach((it) => byDay.set(it.day, [...(byDay.get(it.day) || []), it]));
  const last = Math.max(days || 0, ...byDay.keys());
  const segs = [];
  for (let d = 1; d <= last; d++) {
    const its = byDay.get(d);
    const prev = segs[segs.length - 1];
    if (its) segs.push({ day: d, items: its });
    else if (prev && prev.rest && prev.to === d - 1) prev.to = d;
    else segs.push({ rest: true, from: d, to: d });
  }
  return segs;
}

function segLabel(seg, lang) {
  if (seg.rest && seg.to > seg.from) return t(lang, "day_range", { a: seg.from, b: seg.to });
  return t(lang, "day_n", { n: seg.rest ? seg.from : seg.day });
}

function restDay(seg, lang, cls = "day") {
  return el("div", { class: `${cls} rest` },
    el("div", { class: "day-label", text: segLabel(seg, lang) }),
    el("p", { class: "rest-note", text: t(lang, "rest_day") }));
}

// 요소 만들기. 글자는 항상 textContent 로 넣는다.
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? "" : v);
  }
  for (const c of children.flat()) if (c) node.append(c);
  return node;
}

const cache = {};
async function api(path) {
  if (!cache[path]) {
    cache[path] = fetch(path).then((r) => {
      if (!r.ok) throw new Error(`${r.status} ${path}`);
      return r.json();
    });
    cache[path].catch(() => delete cache[path]);
  }
  return cache[path];
}

// ---------- 공통 조각 ----------

// [시안 F] 찜: 이 기기 브라우저에만 저장 (계정·서버 없음)
const FAV_KEY = "fav_pkgs";
const favs = new Set(JSON.parse(localStorage.getItem(FAV_KEY) || "[]"));
function toggleFav(id) {
  favs.has(id) ? favs.delete(id) : favs.add(id);
  localStorage.setItem(FAV_KEY, JSON.stringify([...favs]));
}

// 패키지 이미지 (database/image → /media/...). 모두 Gemini로 만든 시연용 이미지라 작은 표시를 붙인다.
function photo(src, lang, alt, cls = "card-img") {
  if (!src) return null;
  const img = el("img", { src, alt: alt || "", loading: "lazy", decoding: "async" });
  const box = el("div", { class: cls }, img, el("span", { class: "img-tag", text: t(lang, "photo_tag") }));
  img.addEventListener("error", () => box.remove()); // 파일이 없으면 이미지 칸을 숨긴다
  return box;
}

// [시안 F] 카드 사진: 마우스를 올리면 패키지 사진이 천천히 넘어간다 (사진이 1장이면 살짝 확대만)
const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function cardGallery(pkg, lang) {
  const srcs = pkg.images;
  // 사진을 옆으로 나란히 두고, 띠(track)를 천천히 옆으로 밀어 다음 사진으로 넘긴다
  const slides = srcs.map((src, i) => el("img", { src, alt: i === 0 ? pick(pkg.title, lang) : "", loading: "lazy", decoding: "async", class: i === 0 ? "on" : "" }));
  const track = el("div", { class: "cg-track" }, slides);
  const dots = srcs.length > 1 ? el("span", { class: "img-dots", "aria-hidden": "true" }, srcs.map((_, i) => el("i", { class: i === 0 ? "on" : "" }))) : null;
  const box = el("div", { class: "card-img card-gallery" }, track, el("span", { class: "img-tag", text: t(lang, "photo_tag") }), dots);
  if (srcs.length < 2 || REDUCED_MOTION) return box;
  let i = 0, timer = null;
  const show = (n) => {
    i = n % slides.length;
    track.style.transform = `translateX(-${i * 100}%)`;
    slides.forEach((im, k) => im.classList.toggle("on", k === i));
    dots.querySelectorAll("i").forEach((d, k) => d.classList.toggle("on", k === i));
  };
  const start = () => { if (timer) return; timer = setInterval(() => show(i + 1), 3000); };  // 바로 바뀌지 않고 잠시 뒤부터 천천히
  const stop = () => { clearInterval(timer); timer = null; show(0); };
  // 휴대폰(마우스 없음): 화면에 60% 이상 보이는 카드만 천천히 혼자 넘어간다
  if (window.matchMedia("(hover: none)").matches && "IntersectionObserver" in window) {
    const io = new IntersectionObserver(([e]) => {
      if (!box.isConnected) { io.disconnect(); clearInterval(timer); return; }
      if (e.isIntersecting) { if (!timer) timer = setInterval(() => show(i + 1), 3600); }
      else { clearInterval(timer); timer = null; }
    }, { threshold: 0.6 });
    io.observe(box);
    return box;
  }
  // 카드 전체(사진·글)에 마우스를 올릴 때와 키보드로 카드에 들어올 때
  requestAnimationFrame(() => {
    const card = box.closest(".pkg-card") || box;
    card.addEventListener("mouseenter", start);
    card.addEventListener("mouseleave", stop);
    card.addEventListener("focusin", start);
    card.addEventListener("focusout", stop);
  });
  return box;
}

function packageCard(pkg, lang, { lockLang = false } = {}) {
  // lockLang: 홈처럼 카드가 자기 언어(중화권=간체, 동남아=영문)로 고정될 때
  const cardLang = lockLang ? pkg.default_lang : lang;
  const go = (e) => {
    e.preventDefault();
    // 카드를 누르면 그 패키지 언어로 바꾼다 → 2·3번 탭에도 반영
    if (lockLang) setVisitorLang(pkg.default_lang);
    location.hash = `#package/${encodeURIComponent(pkg.id)}`;
  };
  const heart = el("button", { type: "button", class: "fav-btn", "aria-pressed": String(favs.has(pkg.id)),
    "aria-label": t(cardLang, favs.has(pkg.id) ? "fav_remove" : "fav_add"),
    onclick: (e) => {
      e.stopPropagation();
      toggleFav(pkg.id);
      const on = favs.has(pkg.id);
      heart.setAttribute("aria-pressed", String(on));
      heart.setAttribute("aria-label", t(cardLang, on ? "fav_remove" : "fav_add"));
    } });
  heart.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>';
  // 카드 전체를 누르면 상세로 (제목 링크가 카드 전체를 덮음). 찜 버튼은 그 위에 따로 눌림.
  return el(
    "div",
    { class: `card pkg-card theme-${pkg.theme}`, lang: cardLang },
    // 팀 이미지가 있으면 사진(마우스를 올리면 넘어감), 없으면 [시안 F] 일러스트
    (pkg.images || []).length ? cardGallery(pkg, cardLang) : themeCover(pkg),
    el("div", { class: "card-top" },
      el("span", { class: `badge theme-badge theme-${pkg.theme}`, text: t(cardLang, `theme_${pkg.theme}`) }),
      el("span", { class: "badge muted", text: t(cardLang, "days", { n: pkg.days }) }),
      heart,
    ),
    el("h3", {}, el("a", { class: "card-link", href: `#package/${pkg.id}`, onclick: go, text: pick(pkg.title, cardLang) })),
    el("p", { class: "card-desc", text: pick(pkg.summary, cardLang) }),
    el("div", { class: "card-bottom" },
      el("strong", { class: "price", text: won(pkg.total_price_krw, cardLang) }),
      el("span", { class: "demo-tag", text: t(cardLang, "demo_banner").split("·")[0].trim() }),
    ),
    el("span", { class: "card-more", "aria-hidden": "true", text: `${t(cardLang, "card_more")} →` }),
  );
}

// [시안 F] 카드 그림: 패키지 첫 프로그램 종류로 고른 장면 일러스트(직접 그린 그림, 실제 업체 사진 아님).
// 그림으로 무슨 패키지인지 먼저 알아보게 한다(기억보다 알아보기, 닐슨 6).
const SUB_ILLUST = {
  procedure: "clinic", surgery: "recovery", checkup: "checkup",
  esthetic: "esthetic", cosmetics: "esthetic", nail: "salon", hair: "salon", makeup: "makeup",
  craft: "craft", cooking: "cooking",
  bodytherapy: "spa", yoga: "yoga", meditation: "yoga", fitness: "active",
};
const THEME_ILLUST = { medical: "clinic", beauty: "esthetic", healing: "craft", wellness: "yoga" };
function illustFor(pkg) {
  const sub = pkg.items && pkg.items[0] && pkg.items[0].program && pkg.items[0].program.sub;
  return `images/illust/${SUB_ILLUST[sub] || THEME_ILLUST[pkg.theme] || "yoga"}.svg`;
}
function themeCover(pkg, cls = "pkg-cover") {
  return el("div", { class: `${cls} theme-${pkg.theme}`, style: `background-image:url('${illustFor(pkg)}')`, "aria-hidden": "true" });
}

function businessCard(biz, lang) {
  return el(
    "a",
    { class: "card biz-card", href: `#business/${biz.id}` },
    el("div", { class: "card-top" },
      el("span", { class: `badge theme-badge theme-${biz.category}`, text: t(lang, `cat_${biz.category}`) }),
      biz.is_new ? el("span", { class: "badge new-badge", text: t(lang, "new_partner") }) : null,
      biz.tier ? el("span", { class: `badge tier tier-${biz.tier}`, text: t(lang, `tier_${biz.tier}`) }) : null,
      el("span", { class: "badge muted", text: areaName(biz.area, lang) }),
    ),
    el("h3", { text: pick(biz.name, lang) }),
    el("p", { class: "card-desc", text: pick(biz.description, lang) }),
  );
}

function sortByTheme(pkgs) {
  return [...pkgs].sort((a, b) => THEMES.indexOf(a.theme) - THEMES.indexOf(b.theme));
}

function message(text) {
  return el("div", { class: "placeholder", text });
}

// ---------- 화면 ----------

// S01 홈: 중화권판은 간체, 동남아권판은 영문으로 고정해 두 줄로 보여 준다.
// 위쪽 소개(hero)는 고른 언어(한국어·간체·영문)를 따르지만, 두 패키지 줄은 한국어를 골라도 바뀌지 않는다.
async function renderHome(lang) {
  // [시안 E] 홈 목적: 둘러보고, 맞는 것은 AI로 찾으러 간다.
  // 주요 행동 하나(히어로 버튼) · 시장별 줄은 옆으로 넘기기(잘린 카드 = 더 있음) · 내 언어권 줄 먼저
  setTimeout(maybeOpenMoodPopup, 300); // 처음 들어오면 1분 여행 무드 체크 팝업 (이번 방문에 한 번, js/mood.js)
  const pkgs = await api("/api/packages");
  const row = (market, titleKey, descKey, rowLang) => {
    const list = sortByTheme(pkgs.filter((p) => p.market === market));
    const track = el("div", { class: "rail-track", tabindex: "0", role: "region", "aria-label": t(rowLang, titleKey) },
      list.map((p) => packageCard(p, lang, { lockLang: true })));
    // [시안 F] 줄 안에서 업종 거르기 (화면 전체를 다시 그리지 않음)
    const themesHere = THEMES.filter((th) => list.some((p) => p.theme === th));
    const chips = el("div", { class: "row-chips", role: "group", "aria-label": t(rowLang, "filter_all") });
    const pickTheme = (th) => {
      chips.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.th === th)));
      const shown = list.filter((p) => th === "all" || (th === "fav" ? favs.has(p.id) : p.theme === th));
      track.replaceChildren(...(shown.length ? shown.map((p) => packageCard(p, lang, { lockLang: true }))
        : [el("p", { class: "rail-empty", lang: rowLang, text: t(rowLang, "fav_empty") })]));
      track.scrollLeft = 0; requestAnimationFrame(sync);
    };
    ["all", ...themesHere, "fav"].forEach((th) => chips.append(el("button", {
      type: "button", class: `row-chip${th === "fav" ? " fav-chip" : ""}`, "data-th": th, "aria-pressed": String(th === "all"), lang: rowLang,
      text: th === "all" ? t(rowLang, "filter_all") : th === "fav" ? t(rowLang, "fav_chip") : t(rowLang, `theme_${th}`), onclick: () => pickTheme(th) })));
    chips.querySelector(".fav-chip")?.prepend(icon("heart", 14)); // [F-13] 글자 ♡ 대신 아이콘
    const step = (dir) => track.scrollBy({ left: dir * track.clientWidth * 0.85, behavior: "smooth" });
    const prev = el("button", { type: "button", class: "rail-btn", "aria-label": t(lang, "rail_prev"), onclick: () => step(-1) }, icon("chevronLeft", 20));
    const next = el("button", { type: "button", class: "rail-btn", "aria-label": t(lang, "rail_next"), onclick: () => step(1) }, icon("chevronRight", 20));
    const sync = () => {
      prev.disabled = track.scrollLeft < 8;
      next.disabled = track.scrollLeft + track.clientWidth > track.scrollWidth - 8;
    };
    track.addEventListener("scroll", sync, { passive: true });
    requestAnimationFrame(sync);
    return el("section", { class: "pkg-row" },
      el("div", { class: "section-head" },
        el("h2", { lang: rowLang, text: t(rowLang, titleKey) }),
        el("p", { class: "desc", lang: rowLang, text: t(rowLang, descKey) }),
        el("div", { class: "rail-ctl" },
          el("a", { class: "rail-all", href: "#packages", text: `${t(lang, "home_row_more")} ${list.length}` }),
          prev, next),
      ),
      chips,
      track,
    );
  };
  const rowCn = row("greater_china", "home_row_cn", "home_row_cn_desc", "zh-CN");
  const rowSea = row("southeast_asia", "home_row_sea", "home_row_sea_desc", "en");
  return [
    moodBanner(lang), // 무드 체크 팝업을 건너뛴 사람을 위한 "나중에 하기" 입구 (닫으면 이번 방문 동안 숨김, js/mood.js)
    homeBanner(lang),
    ...(lang === "en" ? [rowSea, rowCn] : [rowCn, rowSea]),
    el("section", { class: "guide-strip" },
      el("a", { class: "card guide-card", href: "#entry" },
        el("span", { class: "guide-ico", "aria-hidden": "true" }, icon("plane", 22)),
        el("div", {},
          el("span", { class: "eyebrow", text: t(lang, "guide_entry_eyebrow") }),
          el("h3", { text: t(lang, "guide_entry") }),
          el("p", { class: "card-desc", text: t(lang, "guide_entry_desc") }),
          el("span", { class: "guide-btn", text: `${t(lang, "guide_open")} ›` }),
        ),
      ),
      el("a", { class: "card guide-card", href: "#account" },
        el("span", { class: "guide-ico", "aria-hidden": "true" }, icon("shield", 22)),
        el("div", {},
          el("span", { class: "eyebrow", text: t(lang, "guide_account_eyebrow") }),
          el("h3", { text: t(lang, "guide_account") }),
          el("p", { class: "card-desc", text: t(lang, "guide_account_desc") }),
          el("span", { class: "guide-btn", text: `${t(lang, "guide_open")} ›` }),
        ),
      ),
    ),
    el("p", { class: "notice", text: t(lang, "home_note") }),
  ];
}

// 홈 머리 판 사진: 팀이 올린 시연용 이미지(database/image)에서 제주 풍경이 보이는 장면 위주
const HOME_SLIDES = ["images/hero_home.jpg", "/media/pkg-tea1.jpg", "/media/pkg-wellness.jpg", "/media/pkg-rest.jpg", "/media/pkg-spa.jpg", "/media/pkg-healing2.jpg"];

// [시안 F-5] 홈 배너: 배너 전체(사진+글+버튼)가 옆으로 넘어가는 캐러셀.
// 1장은 서비스 소개, 2~5장은 업종별. 업종 장의 버튼은 그 업종을 골라 둔 채 AI 추천으로 간다.
// pos: 사진에서 보여 줄 중심(가로% 세로%)
const BANNER = [  // 가로로 넓힌 배너 사진(images/banner, 2000×600). 원본 사진은 오른쪽에 그대로.
  { key: "main", img: "/images/banner/main.jpg?v=3", pos: "100% 50%" },
  { key: "medical", img: "/images/banner/medical.jpg?v=3", pos: "100% 50%" },
  { key: "beauty", img: "/images/banner/beauty.jpg?v=3", pos: "100% 50%" },
  { key: "healing", img: "/images/banner/healing.jpg?v=3", pos: "100% 50%" },
  { key: "wellness", img: "/images/banner/wellness.jpg?v=3", pos: "100% 50%" },
];
function homeBanner(lang) {
  const n = BANNER.length;
  const aiWith = (theme) => (e) => {
    e.preventDefault();
    recState.interests = new Set([theme]); recState.subs = new Set(); recState.result = null;
    location.hash = "#recommend/form"; // 업종을 이미 골랐으니 걸으며 보기 없이 맞춤 선택으로
  };
  const slides = BANNER.map((b, k) => {
    const isMain = b.key === "main";
    return el("div", { class: `hb-slide hb-${b.key}`, role: "group", "aria-roledescription": "slide",
        "aria-label": `${k + 1} / ${n}` },
      el("div", { class: "hb-photo", "aria-hidden": "true" },
        el("div", { class: "hb-photo-img", style: `background-image:url('${b.img}');background-position:${b.pos};background-size:${b.size || 'cover'}` })),
      el("div", { class: "hb-copy" },
        el("p", { class: "eyebrow", text: isMain ? t(lang, "home_eyebrow") : t(lang, `theme_${b.key}`) }),
        el(k === 0 ? "h1" : "h2", { class: "hb-title", text: t(lang, isMain ? "home_hero_title" : `bn_${b.key}_title`) }),
        el("p", { class: "desc", text: t(lang, isMain ? "home_hero_desc" : `bn_${b.key}_desc`) }),
        el("div", { class: "hero-actions" },
          isMain
            ? [el("a", { class: "hero-cta", href: "#recommend" }, el("span", { class: "spark", "aria-hidden": "true" }, icon("sparkle", 16)), t(lang, "home_cta_ai")),
               el("a", { class: "hero-link", href: "#packages", text: t(lang, "home_cta_browse") })]
            : [el("a", { class: "hero-cta", href: "#recommend", onclick: aiWith(b.key) }, el("span", { class: "spark", "aria-hidden": "true" }, icon("sparkle", 16)), t(lang, "bn_cta_theme")),
               el("a", { class: "hero-link", href: "#packages", text: t(lang, "home_cta_browse") })],
        ),
      ),
    );
  });
  const track = el("div", { class: "hb-track" }, slides);
  const box = el("section", { class: "home-banner", role: "region", "aria-roledescription": "carousel", "aria-label": t(lang, "home_hero_title") },
    track, el("span", { class: "photo-note", text: t(lang, "photo_note") }));
  let i = 0, paused = REDUCED_MOTION, hold = false;
  const dots = BANNER.map((b, k) => el("button", { type: "button", class: "hc-dot", "aria-label": `${k + 1} / ${n}`,
    "aria-current": String(k === 0), onclick: () => go(k, true) }));
  const go = (m, user = false) => {
    i = (m + n) % n;
    track.style.transform = `translateX(-${i * 100}%)`;
    slides.forEach((sl, k) => { const on = k === i; sl.classList.toggle("on", on); sl.toggleAttribute("inert", !on); sl.setAttribute("aria-hidden", String(!on)); });
    dots.forEach((d, k) => d.setAttribute("aria-current", String(k === i)));
    if (user) restart();
  };
  let timer = null;
  const restart = () => { clearInterval(timer); timer = setInterval(() => {
    if (!box.isConnected) { clearInterval(timer); return; }
    if (!paused && !hold && !document.hidden) go(i + 1);
  }, 7000); };
  const svg = (d) => `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const prev = el("button", { type: "button", class: "hc-nav hc-prev", "aria-label": t(lang, "rail_prev"), onclick: () => go(i - 1, true) });
  const next = el("button", { type: "button", class: "hc-nav hc-next", "aria-label": t(lang, "rail_next"), onclick: () => go(i + 1, true) });
  prev.innerHTML = svg("M15 5l-7 7 7 7"); next.innerHTML = svg("M9 5l7 7-7 7");
  const pause = el("button", { type: "button", class: "hc-pause" });
  const paint = () => {
    pause.setAttribute("aria-label", t(lang, paused ? "slide_play" : "slide_pause"));
    pause.setAttribute("aria-pressed", String(paused));
    pause.innerHTML = paused ? '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>'
      : '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor"/></svg>';
  };
  pause.addEventListener("click", () => { paused = !paused; paint(); });
  paint();
  box.addEventListener("mouseenter", () => { hold = true; });
  box.addEventListener("mouseleave", () => { hold = false; });
  box.addEventListener("focusin", () => { hold = true; });
  box.addEventListener("focusout", () => { hold = false; });
  let x0 = null;
  box.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  box.addEventListener("touchend", (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 40) go(i + (dx < 0 ? 1 : -1), true);
  });
  box.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") { go(i - 1, true); } else if (e.key === "ArrowRight") { go(i + 1, true); }
  });
  box.append(prev, next, el("div", { class: "hc-bar" }, pause, el("div", { class: "hc-dots" }, dots)));
  go(0); restart();
  return box;
}

// [시안 F] 홈 검색 막대: 추천 폼의 실제 항목(테마·일정·동행)을 미리 채우고 AI 추천 탭으로 보낸다.
function searchBar(lang) {
  const ICON = {
    "sb-theme": '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
    "sb-days": '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
    "sb-with": '<circle cx="9" cy="9" r="3.2"/><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="17" cy="9.5" r="2.5"/><path d="M16.5 14.2c2.2.2 3.6 1.8 4 4.3"/>',
  };
  const sel = (id, label, opts, cur) => {
    const ico = el("span", { class: "sb-ico", "aria-hidden": "true" });
    ico.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICON[id]}</svg>`;
    return el("label", { class: "sb-field", for: id }, ico,
      el("span", { class: "sb-text" },
        el("span", { class: "sb-label", text: label }),
        el("select", { id, class: "sb-select" }, opts.map(([v, txt]) => el("option", { value: String(v), text: txt, ...(String(v) === String(cur) ? { selected: "" } : {}) })))));
  };
  const curTheme = recState.interests.size === 1 ? [...recState.interests][0] : "any";
  return el("form", { class: "search-bar", onsubmit: (e) => {
      e.preventDefault();
      const f = e.currentTarget;
      const th = f.querySelector("#sb-theme").value;
      recState.interests = th === "any" ? new Set() : new Set([th]);
      recState.subs = new Set();
      recState.days = Number(f.querySelector("#sb-days").value);
      recState.companion = f.querySelector("#sb-with").value;
      recState.result = null;
      location.hash = "#recommend/form"; // 조건을 이미 골랐으니 맞춤 선택으로
    } },
    sel("sb-theme", t(lang, "sb_theme"), [["any", t(lang, "sb_any")], ...REC_THEMES.map((k) => [k, t(lang, `theme_${k}`)])], curTheme),
    sel("sb-days", t(lang, "sb_days"), [1, 2, 3, 7, 14].map((v) => [v, t(lang, "days", { n: v })]), recState.days),
    sel("sb-with", t(lang, "sb_with"), ["solo", "couple", "group"].map((k) => [k, t(lang, `comp_${k}`)]), recState.companion),
    el("button", { type: "submit", class: "sb-go", text: `${t(lang, "sb_go")} →` }),
  );
}

function hero(lang, eyebrowKey, titleKey, descKey, img, actions = null) {
  // img: 주소 하나 또는 여러 장(홈: 사진 캐러셀 — 6초마다 옆으로 넘어감, 좌우 버튼·점·멈춤)
  const imgs = Array.isArray(img) ? img : [img];
  const intro = el("div", { class: "intro" },
    el("p", { class: "eyebrow", text: t(lang, eyebrowKey) }),
    el("h1", { text: t(lang, titleKey) }),
    el("p", { class: "desc", text: t(lang, descKey) }),
    actions ? el("div", { class: "hero-actions" }, actions) : null,
  );
  const track = el("div", { class: "hc-track" },
    imgs.map((src, k) => el("div", { class: "hc-slide", role: "group", "aria-roledescription": "slide",
      "aria-label": `${k + 1} / ${imgs.length}`, style: `background-image:url('${src}')` })));
  const box = el("div", { class: "hero-carousel", role: "region", "aria-roledescription": "carousel", "aria-label": t(lang, "photo_note") },
    track, el("span", { class: "photo-note", text: t(lang, "photo_note") }));
  if (imgs.length > 1) {
    let i = 0, paused = REDUCED_MOTION, timer = null;
    const dots = imgs.map((_, k) => el("button", { type: "button", class: "hc-dot", "aria-label": `${k + 1} / ${imgs.length}`,
      "aria-current": k === 0 ? "true" : "false", onclick: () => { go(k); restart(); } }));
    const go = (n) => {
      i = (n + imgs.length) % imgs.length;
      track.style.transform = `translateX(-${i * 100}%)`;
      dots.forEach((d, k) => d.setAttribute("aria-current", String(k === i)));
    };
    const tick = () => {
      if (!box.isConnected) { clearInterval(timer); return; }
      if (!paused && !document.hidden) go(i + 1);
    };
    let restart = () => {};
    const svg = (d) => `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    const prev = el("button", { type: "button", class: "hc-nav hc-prev", "aria-label": t(lang, "rail_prev"), onclick: () => { go(i - 1); restart(); } });
    const next = el("button", { type: "button", class: "hc-nav hc-next", "aria-label": t(lang, "rail_next"), onclick: () => { go(i + 1); restart(); } });
    prev.innerHTML = svg("M15 5l-7 7 7 7"); next.innerHTML = svg("M9 5l7 7-7 7");
    // 5초 넘게 움직이므로 멈춤 버튼 (WCAG 2.2.2). 동작 줄이기 설정이면 처음부터 멈춤.
    const pause = el("button", { type: "button", class: "hc-pause" });
    const paint = () => {
      pause.setAttribute("aria-label", t(lang, paused ? "slide_play" : "slide_pause"));
      pause.setAttribute("aria-pressed", String(paused));
      pause.innerHTML = paused ? '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>'
        : '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor"/></svg>';
    };
    pause.addEventListener("click", () => { paused = !paused; paint(); });
    paint();
    // 마우스를 올려 두거나 키보드로 안에 들어오면 잠시 멈춤
    let hold = false;
    box.addEventListener("mouseenter", () => { hold = true; });
    box.addEventListener("mouseleave", () => { hold = false; });
    const baseTick = tick;
    timer = setInterval(() => { if (!hold) baseTick(); }, 6000);
    restart = () => { clearInterval(timer); timer = setInterval(() => { if (!hold) baseTick(); }, 6000); };
    // 휴대폰: 옆으로 밀어서 넘기기
    let x0 = null;
    box.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    box.addEventListener("touchend", (e) => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 40) { go(i + (dx < 0 ? 1 : -1)); restart(); }
    });
    box.append(prev, next, el("div", { class: "hc-bar" }, pause, el("div", { class: "hc-dots" }, dots)));
  }
  return el("section", { class: `hero${imgs.length > 1 ? " hero-carousel-on" : ""}` }, intro, box);
}

// 2번 탭: 업체 목록(분류 필터) + 패키지 목록 (고른 언어)
async function renderPackagesTab(lang) {
  // 무드 체크를 끝냈으면 그 캐릭터에 맞춘 업체·패키지 (js/mood.js). "전체 보기"를 누르면 아래 원래 목록
  const ch = moodChar();
  if (ch) return renderCharPackages(lang, ch);
  // TODO: 걸으며 보기에서 넘어오면 주소에 고른 항목이 붙는다.
  //       숲길(walk/index.html): ?activities=songi,yoga
  //       뷰티 가이드(beauty/index.html): ?beauty=eyelid,nose&ingredient=songi,citrus
  //       이 값으로 패키지를 골라 보여 주는 건 아직 안 했다. new URLSearchParams(location.search)
  // 업체 목록은 4번 탭 승인으로 바뀔 수 있어 매번 새로 받는다.
  delete cache["/api/businesses"];
  const [businesses, pkgs, courses] = await Promise.all([
    api("/api/businesses"), api("/api/packages"),
    vjCourseSection(lang), // 무료 자연 코스 (비짓제주 실제 장소, js/visitjeju.js). 데이터가 없으면 빈 목록
  ]);
  const chips = el("div", { class: "chips", role: "group" });
  const mapBox = makeMap([], { height: 560, note: t(lang, "map_note") });

  const draw = () => {
    // 신규 입점 업체를 먼저, 그다음 의료·뷰티·힐링·웰니스 순
    const sorted = [...businesses].sort((a, b) => (b.is_new - a.is_new) || (CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category)));
    const shown = bizFilter === "all" ? sorted : sorted.filter((b) => b.category === bizFilter);
    // 업체는 카드로 늘어놓지 않고 지도 점으로만. 점을 누르면 업체 소개 팝업 (bizPopup)
    mapBox.mapCtl.setPoints(shown.map((b) => ({
      lat: b.lat, lng: b.lng, category: b.category, label: pick(b.name, lang),
      sub: t(lang, `cat_${b.category}`), href: `#business/${b.id}`, popup: () => bizPopup(b, lang),
    })));
    chips.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.cat === bizFilter)));
  };
  ["all", ...CATEGORIES].forEach((cat) => {
    const count = cat === "all" ? businesses.length : businesses.filter((b) => b.category === cat).length;
    chips.append(el("button", {
      type: "button", "data-cat": cat,
      text: `${t(lang, cat === "all" ? "filter_all" : `cat_${cat}`)} ${count}`,
      onclick: () => { bizFilter = cat; draw(); },
    }));
  });
  draw();

  return [
    moodBackChip(lang), // 무드 체크를 끝낸 뒤 전체 보기로 바꿨으면 "캐릭터 맞춤 보기" 버튼
    el("p", { class: "eyebrow", text: "JEJU WELLNESS TRAVEL" }),
    el("h1", { text: t(lang, "packages_title") }),
    el("p", { class: "desc", text: t(lang, "packages_desc") }),
    // 패키지: 업종별 큰 사진 슬라이드 ① 의료 ② 웰니스 ③ 뷰티·힐링 (js/pkgshow.js)
    ...PKG_SHOWS.map((s, i) => pkgShowcase(pkgs, lang, s, i + 1)),
    ...courses, // 무료 자연 코스 (비짓제주 실제 장소, js/visitjeju.js)
    el("h2", { text: t(lang, "packages_section_biz") }),
    chips,
    el("p", { class: "hint biz-map-hint", text: (BIZ_POP_TEXT[lang] || BIZ_POP_TEXT.en).hint }),
    mapBox,
  ];
}

// 2번 탭 지도: 업체 점을 누르면 열리는 업체 소개 팝업
const BIZ_POP_TEXT = {
  ko: { hint: "지도의 점을 누르면 업체 소개가 열려요. 위 칩으로 업종을 골라 볼 수 있어요.", programs: "프로그램 {n}개", from: "{p}부터", more: "업체 상세보기" },
  "zh-CN": { hint: "点击地图上的圆点即可查看商家介绍，也可用上方按钮按类别筛选。", programs: "{n}个项目", from: "{p}起", more: "查看商家详情" },
  en: { hint: "Tap a dot on the map to see the partner. Use the chips above to filter by category.", programs: "{n} programs", from: "from {p}", more: "View partner" },
};
function bizPopup(b, lang) {
  const X = BIZ_POP_TEXT[lang] || BIZ_POP_TEXT.en;
  const progs = (b.programs || []).filter((p) => p.step !== "aftercare");
  const paid = progs.map((p) => p.price_krw).filter((v) => v > 0);
  const minPrice = paid.length ? Math.min(...paid) : 0;
  const thumb = b.image ? el("img", { class: "biz-pop-img", src: b.image, alt: pick(b.name, lang), width: 100, height: 100, loading: "lazy" }) : null;
  if (thumb) thumb.addEventListener("error", () => thumb.remove());
  return el("div", { class: `biz-pop theme-${b.category}` },
    el("div", { class: "biz-pop-head" },
      thumb,
      el("div", { class: "biz-pop-title" },
        el("div", { class: "card-top" },
          el("span", { class: `badge theme-badge theme-${b.category}`, text: t(lang, `cat_${b.category}`) }),
          b.is_new ? el("span", { class: "badge new-badge", text: t(lang, "new_partner") }) : null,
          b.tier ? el("span", { class: `badge tier tier-${b.tier}`, text: t(lang, `tier_${b.tier}`) }) : null),
        el("h3", { text: pick(b.name, lang) }),
        el("span", { class: "hint", text: areaName(b.area, lang) }))),
    el("p", { class: "biz-pop-desc", text: pick(b.description, lang) }),
    progs.length ? el("ul", { class: "biz-pop-progs" }, progs.slice(0, 3).map((p) =>
      el("li", {}, el("span", { text: pick(p.name, lang) }), el("strong", { text: priceText(p, lang) })))) : null,
    el("div", { class: "biz-pop-foot" },
      el("span", { class: "hint", text: [X.programs.replace("{n}", progs.length), minPrice ? X.from.replace("{p}", won(minPrice, lang)) : ""].filter(Boolean).join(" · ") }),
      el("a", { class: "biz-pop-more", href: `#business/${encodeURIComponent(b.id)}` }, el("span", { text: X.more }), icon("arrowRight", 16) /* [F-20] 글자 화살표 → 아이콘 */)),
  );
}

// S02 패키지 상세
async function renderPackageDetail(lang, id) {
  let pkg;
  try {
    pkg = await api(`/api/packages/${encodeURIComponent(id)}`);
  } catch {
    return [backLink(lang), message(t(lang, "not_found"))];
  }
  const hasMedical = pkg.items.some((it) => it.business_category === "medical");
  const segs = scheduleSegments(pkg.items, pkg.days);
  // 비짓제주: 날마다 첫 업체 근처의 실제 장소 (데이터가 없으면 아무것도 안 나온다)
  const bizById = Object.fromEntries((await api("/api/businesses").catch(() => [])).map((b) => [b.id, b]));
  const vj = await vjDaysNearby(segs, bizById);

  return [
    backLink(lang),
    (pkg.images || []).length ? null : themeCover(pkg, "detail-cover"),
    el("div", { class: "card-top" },
      el("span", { class: `badge theme-badge theme-${pkg.theme}`, text: t(lang, `theme_${pkg.theme}`) }),
      el("span", { class: "badge muted", text: t(lang, `market_${pkg.market}`) }),
      el("span", { class: "badge muted", text: t(lang, "days", { n: pkg.days }) }),
    ),
    el("h1", { text: pick(pkg.title, lang) }),
    el("p", { class: "desc", text: pick(pkg.summary, lang) }),
    (pkg.images || []).length
      ? el("div", { class: `pkg-gallery n${pkg.images.length}` },
        pkg.images.map((src) => photo(src, lang, pick(pkg.title, lang), "gallery-img")))
      : null,
    el("h2", { text: t(lang, "schedule") }),
    el("div", { class: "schedule" },
      segs.map((seg, si) => seg.rest ? restDay(seg, lang) :
        el("div", { class: "day" },
          el("div", { class: "day-label", text: segLabel(seg, lang) }),
          el("ul", {}, seg.items.map((it) =>
            el("li", {},
              el("div", {},
                el("div", { class: "item-name" }, pick(it.program.name, lang), recoveryBadge(it.program, lang)),
                el("a", { class: "item-biz", href: `#business/${it.business_id}`, text: pick(it.business_name, lang) }),
              ),
              el("div", { class: "item-meta" },
                el("span", { text: t(lang, "minutes", { n: it.program.duration_min }) }),
                el("strong", { text: priceText(it.program, lang) }),
              ),
            ),
          )),
          vjDayStrip(vj.days[si], lang),
        ),
      ),
    ),
    vj.any ? vjCredit(vj, lang) : null,
    el("div", { class: "total" },
      el("span", { text: t(lang, "total") }),
      el("strong", { text: won(pkg.total_price_krw, lang) }),
    ),
    el("p", { class: "note", text: t(lang, "demo_price_note") }),
    hasMedical ? el("p", { class: "note medical", text: t(lang, "medical_note") }) : null,
    hasSurgery(pkg.items) ? el("p", { class: "note medical", text: t(lang, "surgery_note") }) : null,
    tripBookButton(pkg, lang), // [시안 F-12] 예약 요청 (시연, js/trip.js)
  ];
}

// S03 업체 소개
async function renderBusinessDetail(lang, id) {
  let biz;
  try {
    delete cache[`/api/businesses/${encodeURIComponent(id)}`];
    biz = await api(`/api/businesses/${encodeURIComponent(id)}`);
  } catch {
    return [backLink(lang), message(t(lang, "not_found"))];
  }
  const pkgs = (await api("/api/packages")).filter((p) => p.items.some((it) => it.business_id === biz.id));
  let near = [];
  try {
    near = (await api(`/api/businesses/${encodeURIComponent(biz.id)}/nearby?minutes=10`)).slice(0, 8);
  } catch {}
  const VJ_MIN = 15;
  const vjNear = await vjNearbyData(biz.lat, biz.lng, { minutes: VJ_MIN, limit: 6 }); // 비짓제주 실제 장소
  const points = [
    { lat: biz.lat, lng: biz.lng, category: biz.category, label: pick(biz.name, lang), main: true },
    ...near.map((n) => ({ lat: n.business.lat, lng: n.business.lng, category: n.business.category,
      label: pick(n.business.name, lang), sub: t(lang, "walk_min", { n: n.walk_min }), href: `#business/${n.business.id}` })),
    ...(vjNear.items || []).map((it) => ({ lat: it.lat, lng: it.lng, category: "vj",
      label: vjPick(it.title, lang), sub: `${vjPick(it.category_label, lang)} · ${t(lang, "walk_min", { n: it.walk_min })}` })),
  ];

  // 업체 종류에 맞는 대표 사진 (서버가 정해 준 biz.image, 시연용 이미지)
  const bizPhoto = biz.image ? photo(biz.image, lang, pick(biz.name, lang), "biz-hero-img") : null;
  return [
    backLink(lang),
    el("div", { class: `biz-hero theme-${biz.category}${bizPhoto ? "" : " no-img"}` },
      el("div", { class: "biz-hero-text" },
        el("div", { class: "card-top" },
          el("span", { class: `badge theme-badge theme-${biz.category}`, text: t(lang, `cat_${biz.category}`) }),
          biz.is_new ? el("span", { class: "badge new-badge", text: t(lang, "new_partner") }) : null,
          biz.tier ? el("span", { class: `badge tier tier-${biz.tier}`, text: t(lang, `tier_${biz.tier}`) }) : null,
          el("span", { class: "badge muted", text: `${t(lang, "area")} · ${areaName(biz.area, lang)}` }),
        ),
        el("h1", { text: pick(biz.name, lang) }),
        el("p", { class: "desc", text: pick(biz.description, lang) })),
      bizPhoto),
    biz.category === "medical" ? el("p", { class: "note medical", text: t(lang, "medical_note") }) : null,
    el("h2", { text: t(lang, "programs") }),
    el("ul", { class: "program-list" }, biz.programs.map((p) =>
      el("li", {},
        el("span", { class: "item-name" }, pick(p.name, lang), recoveryBadge(p, lang)),
        el("span", { class: "item-meta" },
          el("span", { text: t(lang, "minutes", { n: p.duration_min }) }),
          el("strong", { text: priceText(p, lang) }),
        ),
      ),
    )),
    biz.programs.some((p) => p.sub === "surgery" && !p.step) ? el("p", { class: "note medical", text: t(lang, "surgery_note") }) : null,
    el("h2", { text: t(lang, "nearby_title") }),
    el("div", { class: "nearby" },
      makeMap(points, { height: 300, note: `${t(lang, "map_note")} · ${t(lang, "walk_note")}` }),
      el("ul", { class: "program-list near-list" }, near.map((n) => el("li", {},
        el("span", { class: "near-name" },
          n.business.image ? el("img", { class: "near-img", src: n.business.image, alt: "", width: 40, height: 40, loading: "lazy" }) : null,
          el("span", { class: `badge theme-badge theme-${n.business.category}`, text: t(lang, `cat_${n.business.category}`) }),
          " ",
          el("a", { class: "item-biz", href: `#business/${n.business.id}`, text: pick(n.business.name, lang) })),
        el("span", { class: "item-meta", text: t(lang, "walk_min", { n: n.walk_min }) }))))),
    ...vjNearbySection(vjNear, lang, VJ_MIN),
    el("h2", { text: t(lang, "included_in") }),
    pkgs.length
      ? el("div", { class: "grid grid-3" }, sortByTheme(pkgs).map((p) => packageCard(p, lang)))
      : el("p", { class: "desc", text: t(lang, "none") }),
    el("p", { class: "note", text: t(lang, "demo_price_note") }),
  ];
}

function backLink(lang) {
  return el("a", {
    class: "back", href: "#packages", text: t(lang, "back"),
    onclick: (e) => { if (history.length > 1) { e.preventDefault(); history.back(); } },
  });
}

// ---------- 그리기 ----------

// [시안 F] 스크롤하면 묶음이 살짝 떠오른다. 다른 화면으로 옮겨 왔을 때만 (칩 하나 누를 때마다 다시 나오지 않게)
let lastRevealRoute = null;
const revealIO = "IntersectionObserver" in window ? new IntersectionObserver((entries) => {
  entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); revealIO.unobserve(e.target); } });
}, { rootMargin: "0px 0px -8% 0px" }) : null;
function revealOnScroll() {
  const route = location.hash.split("/")[0] || "#home";
  const fresh = route !== lastRevealRoute;
  lastRevealRoute = route;
  if (!fresh || !revealIO || REDUCED_MOTION) return;
  // 첫 화면에 이미 보이는 것은 바로 보여 준다 (비어 보이는 순간이 없게). 아래쪽 묶음만 떠오름.
  document.querySelectorAll("#view > *, #view .rail-track > .pkg-card, #view .grid > .card").forEach((node, k) => {
    if (node.getBoundingClientRect().top + window.scrollY < window.innerHeight * 0.9) return;
    node.classList.add("reveal");
    node.style.setProperty("--d", `${[0, 50, 90, 120, 140, 155][k % 6]}ms`); // [F-16] 점점 좁아지는 간격 (같은 간격보다 자연스러움)
    revealIO.observe(node);
  });
}

let renderSeq = 0;
async function render() {
  const seq = ++renderSeq;
  const { name, id } = parseHash();
  const route = ROUTES[name];
  // 업체 탭은 항상 한국어, 방문객 화면은 고른 언어
  const lang = route.audience === "partner" ? "ko" : getVisitorLang();
  const visitorLang = getVisitorLang();

  // 업체 탭에서는 머리글 이름·소개를 업체용 문구(partner_brand 등)로 바꿔 쓴다
  const headKey = (key) => (route.audience === "partner" && I18N.ko[`partner_${key}`] ? `partner_${key}` : key);

  document.documentElement.lang = lang;
  document.body.dataset.audience = route.audience;
  document.body.dataset.view = id ? `${name}/${id}` : name; // 화면별 CSS (예: AI 추천 첫 화면은 여백 없이 화면 전체)
  document.title = t(lang, headKey("brand"));

  document.querySelectorAll("[data-i18n]").forEach((node) => {
    const key = headKey(node.dataset.i18n);
    node.textContent = t(lang, key) || t(visitorLang, key);
  });
  // 시연용 표시는 "시연용 · 가상 데이터"를 둘로 나눠 넣는다 (휴대폰 폭에서는 앞부분만 보인다)
  const [demoMain, ...demoRest] = t(lang, "demo_banner").split("·");
  document.querySelector(".demo-pill .demo-main").textContent = demoMain.trim();
  document.querySelector(".demo-pill .demo-sub").textContent = demoRest.length ? ` · ${demoRest.join("·").trim()}` : "";
  document.querySelectorAll(".tabbar a, .top-nav a").forEach((a) => {
    const on = a.dataset.tab === route.tab;
    a.classList.toggle("active", on);
    if (on) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  document.querySelectorAll(".lang-switch button").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.lang === visitorLang));
  });

  const view = document.getElementById("view");
  clearMaps();
  let nodes;
  try {
    nodes = await route.render(lang, id);
  } catch (err) {
    console.error(err);
    nodes = [message(t(lang, "load_error"))];
  }
  if (seq !== renderSeq) return; // 그 사이 다른 화면으로 이동함
  // [F-16] 화면 등장 애니메이션은 다른 화면으로 옮겨 왔을 때만 (칩·필터를 누를 때마다 다시 나오지 않게)
  view.classList.toggle("route-enter", (location.hash.split("/")[0] || "#home") !== lastRevealRoute);
  view.replaceChildren(...nodes.filter(Boolean));
  runMapInits(); // 지도는 화면에 붙은 뒤에 그린다
  tripHeader(visitorLang, route); // [시안 F-12] 머리글 "내 여행" 링크
  revealOnScroll();
}

document.querySelectorAll(".lang-switch button").forEach((b) => {
  b.addEventListener("click", () => {
    setVisitorLang(b.dataset.lang);
    render();
  });
});

window.addEventListener("hashchange", () => {
  render().then(() => window.scrollTo(0, 0));
});
render();
