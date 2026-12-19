/*
 * 화면 전환: 주소의 # 뒤 이름으로 화면을 고른다.
 *   #home              S01 홈
 *   #packages          2번 탭 업체·패키지
 *   #recommend         3번 탭 AI 추천 (js/recommend.js)
 *   #mood[/result|/<캐릭터>]  1분 여행 무드 체크 (js/mood.js)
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
  mood: { tab: "packages", audience: "visitor", render: renderMood }, // 결과가 2번 탭으로 이어진다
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

// 패키지 이미지 (database/image → /media/...). 모두 Gemini로 만든 시연용 이미지라 작은 표시를 붙인다.
function photo(src, lang, alt, cls = "card-img") {
  if (!src) return null;
  const img = el("img", { src, alt: alt || "", loading: "lazy", decoding: "async" });
  const box = el("div", { class: cls }, img, el("span", { class: "img-tag", text: t(lang, "photo_tag") }));
  img.addEventListener("error", () => box.remove()); // 파일이 없으면 이미지 칸을 숨긴다
  return box;
}

function packageCard(pkg, lang, { lockLang = false } = {}) {
  // lockLang: 홈처럼 카드가 자기 언어(중화권=간체, 동남아=영문)로 고정될 때
  const cardLang = lockLang ? pkg.default_lang : lang;
  const go = () => {
    // 카드를 누르면 그 패키지 언어로 바꾼다 → 2·3번 탭에도 반영
    if (lockLang) setVisitorLang(pkg.default_lang);
    location.hash = `#package/${encodeURIComponent(pkg.id)}`;
  };
  return el(
    "a",
    { class: `card pkg-card theme-${pkg.theme}`, href: `#package/${pkg.id}`, lang: cardLang, onclick: (e) => { e.preventDefault(); go(); } },
    photo((pkg.images || [])[0], cardLang, pick(pkg.title, cardLang)),
    el("div", { class: "card-top" },
      el("span", { class: `badge theme-badge theme-${pkg.theme}`, text: t(cardLang, `theme_${pkg.theme}`) }),
      el("span", { class: "badge muted", text: t(cardLang, "days", { n: pkg.days }) }),
    ),
    el("h3", { text: pick(pkg.title, cardLang) }),
    el("p", { class: "card-desc", text: pick(pkg.summary, cardLang) }),
    el("div", { class: "card-bottom" },
      el("strong", { class: "price", text: won(pkg.total_price_krw, cardLang) }),
      el("span", { class: "demo-tag", text: t(cardLang, "demo_banner").split("·")[0].trim() }),
    ),
  );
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
  setTimeout(maybeOpenMoodPopup, 300); // 처음 들어오면 1분 여행 무드 체크 팝업 (이번 방문에 한 번)
  const pkgs = await api("/api/packages");
  const row = (market, titleKey, descKey, rowLang) =>
    el("section", { class: "pkg-row" },
      el("div", { class: "section-head" },
        el("h2", { lang: rowLang, text: t(rowLang, titleKey) }),
        el("p", { class: "desc", lang: rowLang, text: t(rowLang, descKey) }),
      ),
      el("div", { class: "grid grid-4" },
        sortByTheme(pkgs.filter((p) => p.market === market)).map((p) => packageCard(p, lang, { lockLang: true })),
      ),
    );
  return [
    moodBanner(lang), // 팝업을 건너뛴 사람을 위한 "나중에 하기" 입구 (닫으면 이번 방문 동안 숨김)
    hero(lang, "home_eyebrow", "home_hero_title", "home_hero_desc", "images/hero_home.jpg"),
    row("greater_china", "home_row_cn", "home_row_cn_desc", "zh-CN"),
    row("southeast_asia", "home_row_sea", "home_row_sea_desc", "en"),
    el("section", { class: "guide-strip" },
      el("a", { class: "card guide-card", href: "#entry" },
        el("span", { class: "eyebrow", text: t(lang, "guide_entry_eyebrow") }),
        el("h3", { text: t(lang, "guide_entry") }),
        el("p", { class: "card-desc", text: t(lang, "guide_entry_desc") }),
      ),
      el("a", { class: "card guide-card", href: "#account" },
        el("span", { class: "eyebrow", text: t(lang, "guide_account_eyebrow") }),
        el("h3", { text: t(lang, "guide_account") }),
        el("p", { class: "card-desc", text: t(lang, "guide_account_desc") }),
      ),
    ),
    el("p", { class: "notice", text: t(lang, "home_note") }),
  ];
}

function hero(lang, eyebrowKey, titleKey, descKey, img) {
  return el("section", { class: "hero" },
    el("div", { class: "intro" },
      el("p", { class: "eyebrow", text: t(lang, eyebrowKey) }),
      el("h1", { text: t(lang, titleKey) }),
      el("p", { class: "desc", text: t(lang, descKey) }),
    ),
    el("div", { class: "hero-photo", style: `background-image:url('${img}')`, role: "img", "aria-label": t(lang, "photo_note") },
      el("span", { class: "photo-note", text: t(lang, "photo_note") }),
    ),
  );
}

// 2번 탭: 업체 목록(분류 필터) + 패키지 목록 (고른 언어)
async function renderPackagesTab(lang) {
  // 무드 체크를 끝냈으면 그 캐릭터에 맞춘 업체·패키지 (js/mood.js). "전체 보기"를 누르면 아래 원래 목록
  const ch = moodChar();
  if (ch) return renderCharPackages(lang, ch);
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
    moodBackChip(lang), // 무드 체크를 끝낸 뒤 전체 보기로 바꿨으면 "캐릭터 맞춤 보기" 버튼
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
  document.querySelectorAll(".tabbar a").forEach((a) => {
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
