/*
 * 화면 전환: 주소의 # 뒤 이름으로 화면을 고른다.
 *   #home              S01 홈
 *   #packages          2번 탭 업체·패키지
 *   #recommend         3번 탭 AI 추천 (js/recommend.js)
 *   #partner[/<단계>]  4번 탭 업체 입점 (한국어 고정, js/partner.js)
 *   #package/<id>      S02 패키지 상세
 *   #business/<id>     S03 업체 소개
 *   #account           S11 계정 방식 안내 (js/guide.js)
 *   #entry             S12 입국·비자 안내 (js/guide.js)
 */
const ROUTES = {
  home: { tab: "home", audience: "visitor", render: renderHome },
  packages: { tab: "packages", audience: "visitor", render: renderPackagesTab },
  recommend: { tab: "recommend", audience: "visitor", render: renderRecommend },
  partner: { tab: "partner", audience: "partner", render: renderPartner },
  package: { tab: "packages", audience: "visitor", render: renderPackageDetail },
  business: { tab: "packages", audience: "visitor", render: renderBusinessDetail },
  account: { tab: null, audience: "visitor", render: renderAccount },
  entry: { tab: null, audience: "visitor", render: renderEntry },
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
    themeCover(pkg),
    heart,
    el("div", { class: "card-top" },
      el("span", { class: `badge theme-pill theme-${pkg.theme}`, text: `${t(cardLang, `theme_${pkg.theme}`)} · ${t(cardLang, "days", { n: pkg.days })}` }),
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
      text: th === "all" ? t(rowLang, "filter_all") : th === "fav" ? `♡ ${t(rowLang, "fav_chip")}` : t(rowLang, `theme_${th}`), onclick: () => pickTheme(th) })));
    const step = (dir) => track.scrollBy({ left: dir * track.clientWidth * 0.85, behavior: "smooth" });
    const prev = el("button", { type: "button", class: "rail-btn", "aria-label": t(lang, "rail_prev"), text: "←", onclick: () => step(-1) });
    const next = el("button", { type: "button", class: "rail-btn", "aria-label": t(lang, "rail_next"), text: "→", onclick: () => step(1) });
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
    hero(lang, "home_eyebrow", "home_hero_title", "home_hero_desc", "images/hero_home.jpg", [
      el("a", { class: "hero-cta", href: "#recommend" }, el("span", { class: "spark", "aria-hidden": "true", text: "✦" }), t(lang, "home_cta_ai")),
      el("a", { class: "hero-link", href: "#packages", text: t(lang, "home_cta_browse") }),
    ]),
    searchBar(lang),
    ...(lang === "en" ? [rowSea, rowCn] : [rowCn, rowSea]),
    el("section", { class: "guide-strip" },
      el("a", { class: "card guide-card", href: "#entry" },
        el("span", { class: "guide-ico", "aria-hidden": "true", text: "✈" }),
        el("div", {},
          el("span", { class: "eyebrow", text: t(lang, "guide_entry_eyebrow") }),
          el("h3", { text: t(lang, "guide_entry") }),
          el("p", { class: "card-desc", text: t(lang, "guide_entry_desc") }),
          el("span", { class: "guide-btn", text: `${t(lang, "guide_open")} ›` }),
        ),
      ),
      el("a", { class: "card guide-card", href: "#account" },
        el("span", { class: "guide-ico", "aria-hidden": "true", text: "◎" }),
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
      location.hash = "#recommend";
    } },
    sel("sb-theme", t(lang, "sb_theme"), [["any", t(lang, "sb_any")], ...REC_THEMES.map((k) => [k, t(lang, `theme_${k}`)])], curTheme),
    sel("sb-days", t(lang, "sb_days"), [1, 2, 3, 7, 14].map((v) => [v, t(lang, "days", { n: v })]), recState.days),
    sel("sb-with", t(lang, "sb_with"), ["solo", "couple", "group"].map((k) => [k, t(lang, `comp_${k}`)]), recState.companion),
    el("button", { type: "submit", class: "sb-go", text: `${t(lang, "sb_go")} →` }),
  );
}

function hero(lang, eyebrowKey, titleKey, descKey, img, actions = null) {
  return el("section", { class: "hero" },
    el("div", { class: "intro" },
      el("p", { class: "eyebrow", text: t(lang, eyebrowKey) }),
      el("h1", { text: t(lang, titleKey) }),
      el("p", { class: "desc", text: t(lang, descKey) }),
      actions ? el("div", { class: "hero-actions" }, actions) : null,
    ),
    el("div", { class: "hero-photo", style: `background-image:url('${img}')`, role: "img", "aria-label": t(lang, "photo_note") },
      el("span", { class: "photo-note", text: t(lang, "photo_note") }),
    ),
  );
}

// 2번 탭: 업체 목록(분류 필터) + 패키지 목록 (고른 언어)
async function renderPackagesTab(lang) {
  // 업체 목록은 4번 탭 승인으로 바뀔 수 있어 매번 새로 받는다.
  delete cache["/api/businesses"];
  const [businesses, pkgs] = await Promise.all([api("/api/businesses"), api("/api/packages")]);
  const list = el("div", { class: "grid grid-3" });
  const chips = el("div", { class: "chips", role: "group" });
  const mapBox = makeMap([], { height: 340, note: t(lang, "map_note") });

  const draw = () => {
    // 신규 입점 업체를 먼저, 그다음 의료·뷰티·힐링·웰니스 순
    const sorted = [...businesses].sort((a, b) => (b.is_new - a.is_new) || (CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category)));
    const shown = bizFilter === "all" ? sorted : sorted.filter((b) => b.category === bizFilter);
    list.replaceChildren(...shown.map((b) => businessCard(b, lang)));
    mapBox.mapCtl.setPoints(shown.map((b) => ({
      lat: b.lat, lng: b.lng, category: b.category, label: pick(b.name, lang),
      sub: t(lang, `cat_${b.category}`), href: `#business/${b.id}`,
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
    el("p", { class: "eyebrow", text: "PARTNERS & PACKAGES" }),
    el("h1", { text: t(lang, "packages_title") }),
    el("p", { class: "desc", text: t(lang, "packages_desc") }),
    el("h2", { text: t(lang, "packages_section_pkg") }),
    el("div", { class: "grid grid-4" }, sortByTheme(pkgs).map((p) => packageCard(p, lang))),
    el("h2", { text: t(lang, "packages_section_biz") }),
    chips,
    mapBox,
    list,
  ];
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

  return [
    backLink(lang),
    themeCover(pkg, "detail-cover"),
    el("div", { class: "card-top" },
      el("span", { class: `badge theme-badge theme-${pkg.theme}`, text: t(lang, `theme_${pkg.theme}`) }),
      el("span", { class: "badge muted", text: t(lang, `market_${pkg.market}`) }),
      el("span", { class: "badge muted", text: t(lang, "days", { n: pkg.days }) }),
    ),
    el("h1", { text: pick(pkg.title, lang) }),
    el("p", { class: "desc", text: pick(pkg.summary, lang) }),
    el("h2", { text: t(lang, "schedule") }),
    el("div", { class: "schedule" },
      scheduleSegments(pkg.items, pkg.days).map((seg) => seg.rest ? restDay(seg, lang) :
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
        ),
      ),
    ),
    el("div", { class: "total" },
      el("span", { text: t(lang, "total") }),
      el("strong", { text: won(pkg.total_price_krw, lang) }),
    ),
    el("p", { class: "note", text: t(lang, "demo_price_note") }),
    hasMedical ? el("p", { class: "note medical", text: t(lang, "medical_note") }) : null,
    hasSurgery(pkg.items) ? el("p", { class: "note medical", text: t(lang, "surgery_note") }) : null,
    el("button", { class: "btn", type: "button", disabled: true, text: t(lang, "book_disabled") }),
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
  const points = [
    { lat: biz.lat, lng: biz.lng, category: biz.category, label: pick(biz.name, lang), main: true },
    ...near.map((n) => ({ lat: n.business.lat, lng: n.business.lng, category: n.business.category,
      label: pick(n.business.name, lang), sub: t(lang, "walk_min", { n: n.walk_min }), href: `#business/${n.business.id}` })),
  ];

  return [
    backLink(lang),
    el("div", { class: "card-top" },
      el("span", { class: `badge theme-badge theme-${biz.category}`, text: t(lang, `cat_${biz.category}`) }),
      biz.is_new ? el("span", { class: "badge new-badge", text: t(lang, "new_partner") }) : null,
      biz.tier ? el("span", { class: `badge tier tier-${biz.tier}`, text: t(lang, `tier_${biz.tier}`) }) : null,
      el("span", { class: "badge muted", text: `${t(lang, "area")} · ${areaName(biz.area, lang)}` }),
    ),
    el("h1", { text: pick(biz.name, lang) }),
    el("p", { class: "desc", text: pick(biz.description, lang) }),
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
      el("ul", { class: "program-list" }, near.map((n) => el("li", {},
        el("span", {},
          el("span", { class: `badge theme-badge theme-${n.business.category}`, text: t(lang, `cat_${n.business.category}`) }),
          " ",
          el("a", { class: "item-biz", href: `#business/${n.business.id}`, text: pick(n.business.name, lang) })),
        el("span", { class: "item-meta", text: t(lang, "walk_min", { n: n.walk_min }) }))))),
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
  view.replaceChildren(...nodes.filter(Boolean));
  runMapInits(); // 지도는 화면에 붙은 뒤에 그린다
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
