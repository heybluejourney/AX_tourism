/*
 * 화면 틀: 주소의 # 뒤 이름(#home 등)으로 탭을 바꾼다.
 * 각 탭 내용은 다음 단계에서 채운다. 지금은 제목과 "준비 중"만 보여 준다.
 */
const TABS = {
  home: { audience: "visitor", title: "home_title", desc: "home_desc" },
  packages: { audience: "visitor", title: "packages_title", desc: "packages_desc" },
  recommend: { audience: "visitor", title: "recommend_title", desc: "recommend_desc" },
  partner: { audience: "partner", title: "partner_title", desc: "partner_desc" },
};

function getVisitorLang() {
  const saved = localStorage.getItem("lang");
  return VISITOR_LANGS.includes(saved) ? saved : DEFAULT_LANG;
}

function currentTab() {
  const name = location.hash.replace("#", "");
  return TABS[name] ? name : "home";
}

// 지금 화면에서 쓸 언어: 업체 탭은 항상 한국어, 방문객 탭은 고른 언어
function activeLang(tabName) {
  return TABS[tabName].audience === "partner" ? "ko" : getVisitorLang();
}

function t(lang, key) {
  return (I18N[lang] && I18N[lang][key]) || "";
}

function render() {
  const tabName = currentTab();
  const tab = TABS[tabName];
  const lang = activeLang(tabName);
  const visitorLang = getVisitorLang();

  document.documentElement.lang = lang;
  document.body.dataset.audience = tab.audience;
  document.title = t(lang, "brand");

  // 탭 이름과 띠는 방문객 언어 기준, 업체 탭에서는 한국어
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.dataset.i18n;
    el.textContent = t(lang, key) || t(visitorLang, key);
  });

  document.querySelectorAll(".tabbar a").forEach((a) => {
    const on = a.dataset.tab === tabName;
    a.classList.toggle("active", on);
    if (on) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });

  document.querySelectorAll(".lang-switch button").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.lang === visitorLang));
  });

  const view = document.getElementById("view");
  view.replaceChildren();
  const h1 = document.createElement("h1");
  h1.textContent = t(lang, tab.title);
  const p = document.createElement("p");
  p.className = "desc";
  p.textContent = t(lang, tab.desc);
  const box = document.createElement("div");
  box.className = "placeholder";
  box.textContent = t(lang, "coming_soon");
  view.append(h1, p, box);
}

document.querySelectorAll(".lang-switch button").forEach((b) => {
  b.addEventListener("click", () => {
    localStorage.setItem("lang", b.dataset.lang);
    render();
  });
});

window.addEventListener("hashchange", render);
render();
