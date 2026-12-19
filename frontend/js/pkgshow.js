// 2번 탭 패키지 쇼케이스: 업종별로 큰 사진 슬라이드 (가운데가 크게, 양옆은 살짝 보임)
// - 섹션: ① 의료 ② 웰니스 ③ 뷰티·힐링
// - 넘기기: 화살표 · 아래 썸네일 · 마우스로 끌기 · ←→ 키 · 화면에 보이면 6.5초마다 자동 (멈춤 버튼, 마우스를 올리면 멈춤)
// - 사진은 Gemini로 만든 시연용 이미지라 "시연용 이미지" 표시를 붙인다
const PKG_SHOW_TEXT = {
  ko: {
    medical: ["의료 패키지", "진료·시술 뒤 회복까지 이어지는 일정이에요."],
    wellness: ["웰니스 패키지", "요가·명상·스파로 몸과 마음을 쉬게 하는 일정이에요."],
    other: ["뷰티·힐링 패키지", "피부·헤어 관리와 공예·요리 체험 일정이에요."],
    view: "상세보기", pause: "자동 넘김 멈추기", play: "자동 넘김 시작",
  },
  "zh-CN": {
    medical: ["医疗套餐", "从诊疗、项目到术后恢复的连贯行程。"],
    wellness: ["康养套餐", "用瑜伽、冥想、水疗让身心放松的行程。"],
    other: ["美容·疗愈套餐", "皮肤与发型护理，以及手工和料理体验行程。"],
    view: "查看详情", pause: "暂停自动播放", play: "开始自动播放",
  },
  en: {
    medical: ["Medical packages", "Treatments with time to recover, all in one plan."],
    wellness: ["Wellness packages", "Yoga, meditation and spa days to rest body and mind."],
    other: ["Beauty & healing packages", "Skin and hair care plus craft and cooking classes."],
    view: "View details", pause: "Pause slideshow", play: "Play slideshow",
  },
};
const PKG_SHOWS = [
  { key: "medical", themes: ["medical"] },
  { key: "wellness", themes: ["wellness"] },
  { key: "other", themes: ["beauty", "healing"] },
];
const PS_THEME_COLOR = { medical: "#2e6480", beauty: "#b8577a", healing: "#3f7f5c", wellness: "#7a5ca8" };
const PS_AUTO_MS = 6500;

function pkgShowcase(allPkgs, lang, show, num) {
  const pkgs = sortByTheme(allPkgs.filter((p) => show.themes.includes(p.theme)));
  if (!pkgs.length) return null;
  const X = PKG_SHOW_TEXT[lang] || PKG_SHOW_TEXT.en;
  const [title, desc] = X[show.key];
  const n = pkgs.length;
  let cur = 0;
  let paused = REDUCED_MOTION; // 움직임 줄이기 설정이면 처음부터 멈춤
  let hover = false;
  let visible = false;
  let timer = null;
  // 디자인 시안의 아이콘(icons.js)에 그 모양이 있으면 아이콘, 없으면 글자
  const arrow = (name, ch) => (typeof ICON_PATHS !== "undefined" && ICON_PATHS[name] ? icon(name, 20) : ch);

  const heartFor = (pkg) => {
    const b = el("button", { type: "button", class: "fav-btn", "aria-pressed": String(favs.has(pkg.id)),
      "aria-label": t(lang, favs.has(pkg.id) ? "fav_remove" : "fav_add"),
      onclick: (e) => {
        e.stopPropagation();
        toggleFav(pkg.id);
        const on = favs.has(pkg.id);
        b.setAttribute("aria-pressed", String(on));
        b.setAttribute("aria-label", t(lang, on ? "fav_remove" : "fav_add"));
      } });
    b.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>';
    return b;
  };

  const slides = pkgs.map((pkg, i) => {
    const imgs = (pkg.images || []).slice(0, 2);
    return el("article", { class: `ps-slide theme-${pkg.theme}`, style: `--tc:${PS_THEME_COLOR[pkg.theme]}`, "aria-roledescription": "slide",
      "aria-label": `${i + 1} / ${n} · ${pick(pkg.title, lang)}` },
      el("div", { class: `ps-media n${imgs.length}` },
        imgs.length ? imgs.map((src, k) => el("img", { src, alt: k ? "" : pick(pkg.title, lang), loading: i < 2 ? "eager" : "lazy", decoding: "async", draggable: "false" }))
          : themeCover(pkg),
        el("span", { class: "img-tag", text: t(lang, "photo_tag") })),
      el("div", { class: "ps-shade", "aria-hidden": "true" }),
      el("div", { class: "ps-body" },
        el("div", { class: "card-top" },
          el("span", { class: `badge theme-badge theme-${pkg.theme}`, text: t(lang, `theme_${pkg.theme}`) }),
          el("span", { class: "badge ps-chip", text: t(lang, "days", { n: pkg.days }) }),
          el("span", { class: "badge ps-chip", text: t(lang, `market_${pkg.market}`) })),
        el("h3", { text: pick(pkg.title, lang) }),
        el("p", { class: "ps-desc", text: pick(pkg.summary, lang) }),
        el("div", { class: "ps-meta" },
          el("strong", { class: "ps-price", text: won(pkg.total_price_krw, lang) }),
          el("span", { class: "ps-demo", text: t(lang, "demo_banner").split("·")[0].trim() })),
        el("div", { class: "ps-actions" },
          el("a", { class: "ps-view", href: `#package/${encodeURIComponent(pkg.id)}`, draggable: "false" },
            el("span", { text: X.view }), el("span", { class: "ps-arrow", "aria-hidden": "true", text: "→" })),
          heartFor(pkg))),
    );
  });
  const track = el("div", { class: "ps-track" }, slides);
  // 옆 슬라이드를 누르면 (안의 링크·찜 버튼이어도) 그 슬라이드로 넘어간다
  track.addEventListener("click", (e) => {
    const s = e.target.closest(".ps-slide");
    const i = slides.indexOf(s);
    if (s && i !== cur) { e.preventDefault(); e.stopPropagation(); go(i); }
  }, true);
  const stage = el("div", { class: "ps-stage" }, track);
  const thumbs = pkgs.map((pkg, i) => el("button", { type: "button", class: "ps-thumb", style: `--tc:${PS_THEME_COLOR[pkg.theme]}`, onclick: () => go(i) },
    (pkg.images || [])[0] ? el("img", { src: pkg.images[0], alt: "", loading: "lazy" }) : el("span", { class: "ps-thumb-ph" }),
    el("span", { class: "ps-thumb-text" },
      el("strong", { text: pick(pkg.title, lang) }),
      el("small", { text: won(pkg.total_price_krw, lang) })),
    el("span", { class: "ps-bar", "aria-hidden": "true" })));
  const counter = el("span", { class: "ds-counter", "aria-live": "polite" });
  const ind = gDots(n, (k) => go(k), title); // [시안 G] 사진 위 넘김 표시
  const toggle = el("button", { type: "button", class: "rail-btn ps-toggle", onclick: () => { paused = !paused; sync(); } });
  const prev = el("button", { type: "button", class: "rail-btn", "aria-label": t(lang, "rail_prev"), onclick: () => go(cur - 1) }, arrow("chevronLeft", "←"));
  const next = el("button", { type: "button", class: "rail-btn", "aria-label": t(lang, "rail_next"), onclick: () => go(cur + 1) }, arrow("chevronRight", "→"));

  // 가운데 정렬: 지금 슬라이드가 무대 가운데 오도록 띠를 민다
  const place = (dx = 0) => {
    const w = slides[0].offsetWidth;
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    const x = (stage.clientWidth - w) / 2 - cur * (w + gap) + dx;
    track.style.transform = `translate3d(${x}px, 0, 0)`;
  };
  function go(i) {
    cur = (i + n) % n; // 끝에서 넘기면 처음으로
    track.style.transition = "";
    slides.forEach((s, k) => {
      s.classList.toggle("on", k === cur);
      s.classList.toggle("near", Math.abs(k - cur) === 1);
      // 옆 슬라이드 안 링크·버튼은 키보드로 들어가지 않게 (마우스로 누르면 그 슬라이드로 이동)
      s.setAttribute("aria-hidden", String(k !== cur));
      s.querySelectorAll("a, button").forEach((f) => (k === cur ? f.removeAttribute("tabindex") : f.setAttribute("tabindex", "-1")));
    });
    thumbs.forEach((b, k) => {
      b.setAttribute("aria-current", String(k === cur));
      if (k === cur) { b.classList.remove("run"); void b.offsetWidth; } // 진행 막대를 처음부터
    });
    counter.textContent = `${cur + 1} / ${n}`;
    ind.set(cur);
    place();
    sync();
  }
  // 자동 넘김: 화면에 보이고, 멈추지 않았고, 마우스를 올리지 않았을 때만
  function sync() {
    const run = !paused && !hover && visible && !document.hidden && n > 1;
    toggle.setAttribute("aria-label", paused ? X.play : X.pause);
    toggle.replaceChildren(paused ? arrow("play", "▶") : arrow("pause", "❚❚"));
    root.classList.toggle("ps-running", run);
    thumbs[cur].classList.toggle("run", run);
    clearTimeout(timer);
    if (run) timer = setTimeout(() => { if (root.isConnected) go(cur + 1); }, PS_AUTO_MS);
  }

  // 마우스로 끌어서 넘기기
  let x0 = null, dx = 0, dragging = false;
  stage.addEventListener("dragstart", (e) => e.preventDefault());
  stage.addEventListener("pointerdown", (e) => { if (e.button === 0) { x0 = e.clientX; dx = 0; dragging = false; } });
  stage.addEventListener("pointermove", (e) => {
    if (x0 === null) return;
    dx = e.clientX - x0;
    if (!dragging && Math.abs(dx) > 8) { dragging = true; stage.setPointerCapture(e.pointerId); stage.classList.add("dragging"); }
    if (dragging) { track.style.transition = "none"; place(dx); }
  });
  const end = () => {
    if (x0 === null) return;
    x0 = null; stage.classList.remove("dragging");
    if (!dragging) return;
    dragging = false;
    go(Math.abs(dx) > 70 ? cur - Math.sign(dx) : cur);
  };
  stage.addEventListener("pointerup", end);
  stage.addEventListener("pointercancel", end);
  stage.addEventListener("click", (e) => { if (Math.abs(dx) > 8) { e.preventDefault(); e.stopPropagation(); dx = 0; } }, true);

  const root = el("section", { class: `pkg-show show-${show.key}`, "aria-roledescription": "carousel", "aria-label": title, tabindex: "-1",
    onmouseenter: () => { hover = true; sync(); },
    onmouseleave: () => { hover = false; sync(); },
    onkeydown: (e) => {
      if (e.key === "ArrowRight") { e.preventDefault(); go(cur + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); go(cur - 1); }
    } },
    el("div", { class: "ps-head" },
      el("div", {},
        el("span", { class: "ps-num", text: String(num).padStart(2, "0") }),
        el("h2", { text: title }),
        el("p", { class: "desc", text: desc })),
      el("div", { class: "ds-ctl" }, n > 1 ? toggle : null, prev, next)),
    el("div", { class: "ps-stage-wrap" }, stage, n > 1 ? ind : null),
    el("div", { class: "ps-thumbs", style: `--n:${n}; --dur:${PS_AUTO_MS}ms` }, thumbs),
  );

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([e]) => { visible = e.intersectionRatio > 0.55; sync(); }, { threshold: [0, 0.55, 1] }).observe(stage);
  }
  if ("ResizeObserver" in window) new ResizeObserver(() => { track.style.transition = "none"; place(); }).observe(stage);
  document.addEventListener("visibilitychange", sync);
  requestAnimationFrame(() => go(0));
  return root;
}
