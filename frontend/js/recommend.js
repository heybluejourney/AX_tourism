/*
 * 3번 탭 AI 추천 (S04 조건 선택 → S05 추천 결과). 방문객 화면이라 한국어·간체·영문.
 * 패키지 선택·조합은 서버 규칙이 하고, AI는 추천 이유와 맞춤 패키지 이름만 쓴다.
 * 결과 아래 "제주 숲길에서 바다까지"는 목적·일정에 맞춘 무료 자연 코스 (고르기는 규칙, 이유는 AI).
 * 관심사를 고르면 그 아래 세부 항목이 나온다. 세부 항목을 안 고르면 그 업종 전체(수술 제외).
 * 수술은 세부 항목에서 직접 골랐을 때만, 회복 일정까지 넣어 체류 일수가 충분할 때 추천된다.
 *
 * 흐름: #recommend      ① 걸으며 보기 고르기 (화면 전체를 왼쪽 숲길 / 오른쪽 거울 앞 뷰티로 나눔)
 *       → 걸으며 보기 페이지(iframe)의 "맞춤 선택으로" 버튼이 /?activities=… 또는 /?beauty=…&ingredient=… #recommend/form 으로 보낸다
 *       #recommend/form ② 맞춤 선택 (걸으며 고른 것을 관심사·세부 항목에 미리 채움) → ③ 추천 결과
 */
const recState = {
  interests: new Set(),
  subs: new Set(),
  purpose: "rest",
  budget: 300000,
  days: 2,
  companion: "solo",
  result: null, // { lang, body, data }
  loading: false,
};
const REC_THEMES = ["medical", "beauty", "healing", "wellness"];
// 세부 항목 (backend/app/common/taxonomy.py 와 같은 목록)
const REC_SUBS = {
  medical: ["procedure", "surgery", "checkup"],
  beauty: ["cosmetics", "esthetic", "nail", "hair", "makeup"],
  healing: ["craft", "cooking"],
  wellness: ["yoga", "meditation", "bodytherapy", "fitness"],
};

function recBody(lang) {
  return {
    interests: [...recState.interests], subs: [...recState.subs], purpose: recState.purpose, budget_krw: Number(recState.budget) || 0,
    days: Math.min(30, Math.max(1, Number(recState.days) || 1)), companion: recState.companion, lang,
    // 숲길 걸으며 보기에서 고른 활동 → 무료 자연 코스 순서에 쓴다 (gotjawal, songi, geo, yoga, surf)
    walk: recState.walk && recState.walk.kind === "nature" ? recState.walk.picks.map((p) => p.key).filter(Boolean) : [],
  };
}

async function recFetch(lang) {
  const body = recBody(lang);
  const res = await fetch("/api/recommend", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`recommend ${res.status}`);
  recState.result = { lang, body, data: await res.json() };
}

function recChips(items, isOn, onPick) {
  return el("div", { class: "chips" }, items.map(([value, label]) =>
    el("button", { type: "button", "aria-pressed": String(isOn(value)), text: label, onclick: () => onPick(value) })));
}

async function renderRecommend(lang, id) {
  applyWalkPicks(); // 걸으며 보기에서 넘어온 값이 주소에 있으면 맞춤 선택에 미리 채운다 (한 번만)
  if (id !== "form") return [walkIntro(lang)];
  // 언어를 바꾸면 추천 이유도 그 언어로 다시 받는다
  if (recState.result && recState.result.lang !== lang) {
    try { await recFetch(lang); } catch { recState.result = null; }
  }
  const T = (k, v) => t(lang, k, v);

  const budgetInput = el("input", { class: "inp", type: "number", min: "0", step: "10000", value: recState.budget });
  budgetInput.addEventListener("input", () => { recState.budget = budgetInput.value; });
  const daysInput = el("input", { class: "inp", type: "number", min: "1", max: "30", value: recState.days });
  daysInput.addEventListener("input", () => { recState.days = daysInput.value; });

  const submit = el("button", { type: "button", class: "btn-accent", text: recState.loading ? T("rec_loading") : T("rec_submit"), disabled: recState.loading });
  submit.addEventListener("click", async () => {
    recState.loading = true;
    render();
    try {
      await recFetch(lang);
    } catch (e) {
      console.error(e);
      recState.result = { lang, error: true };
    }
    recState.loading = false;
    await render();
    document.getElementById("rec-results")?.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  // 고른 관심사마다 세부 항목 줄 (안 고르면 전체, 수술은 골라야만)
  const subRows = REC_THEMES.filter((k) => recState.interests.has(k)).map((k) =>
    el("div", { class: `sub-group theme-${k}` },
      el("span", { class: "sub-label", text: T(`theme_${k}`) }),
      recChips(REC_SUBS[k].map((s) => [s, T(`sub_${s}`)]), (v) => recState.subs.has(v),
        (v) => { recState.subs.has(v) ? recState.subs.delete(v) : recState.subs.add(v); render(); }),
      k === "medical" ? el("p", { class: "hint", text: T("sub_surgery_hint") }) : null,
    ));

  const form = el("section", { class: "card rec-form" },
    el("div", { class: "rec-field" }, el("span", { class: "label", text: `1. ${T("rec_interests")}` }),
      recChips(REC_THEMES.map((k) => [k, T(`theme_${k}`)]), (v) => recState.interests.has(v),
        (v) => {
          if (recState.interests.has(v)) {
            recState.interests.delete(v);
            REC_SUBS[v].forEach((s) => recState.subs.delete(s)); // 관심사를 빼면 그 세부 항목도 뺀다
          } else recState.interests.add(v);
          render();
        }),
      subRows.length ? el("p", { class: "hint", text: T("rec_subs") }) : null,
      subRows),
    el("div", { class: "rec-field" }, el("span", { class: "label", text: `2. ${T("rec_purpose")}` }),
      recChips(["recovery", "rest", "beauty", "health"].map((k) => [k, T(`purpose_${k}`)]), (v) => recState.purpose === v,
        (v) => { recState.purpose = v; render(); })),
    el("div", { class: "rec-row" },
      el("label", { class: "rec-field" }, el("span", { class: "label", text: `3. ${T("rec_budget")}` }), budgetInput,
        recChips([100000, 300000, 500000, 1000000, 3000000, 5000000].map((v) => [v, won(v, lang)]), (v) => Number(recState.budget) === v,
          (v) => { recState.budget = v; render(); })),
      el("label", { class: "rec-field" }, el("span", { class: "label", text: `4. ${T("rec_days")}` }), daysInput,
        recChips([1, 2, 3, 7, 14].map((v) => [v, T("days", { n: v })]), (v) => Number(recState.days) === v,
          (v) => { recState.days = v; render(); })),
    ),
    el("div", { class: "rec-field" }, el("span", { class: "label", text: `5. ${T("rec_companion")}` }),
      recChips(["solo", "couple", "group"].map((k) => [k, T(`comp_${k}`)]), (v) => recState.companion === v,
        (v) => { recState.companion = v; render(); })),
    el("div", { class: "actions" }, submit,
      el("p", { class: "hint" }, el("span", { text: T("rec_no_health") }), el("br"), el("span", { text: T("rec_lang_note") }))),
  );

  return [
    hero(lang, "recommend_eyebrow", "recommend_title", "recommend_desc", "images/hero_recommend.jpg"),
    recSteps(lang, recState.result && !recState.loading ? 3 : 2),
    walkPicked(lang),
    form,
    recState.loading ? recSkeleton(lang) : recResults(lang),
    el("p", { class: "notice", text: `${T("recommend_note")} ${T("rec_rule_note")}` }),
  ];
}

// [시안 E] 추천 중: 결과 카드 자리를 미리 보여 주는 스켈레톤 + 지금 하는 일 (휴리스틱 1, Ch.26)
function recSkeleton(lang) {
  const card = () => el("div", { class: "card skel-card", "aria-hidden": "true" },
    el("span", { class: "skel w30" }), el("span", { class: "skel w60 tall" }), el("span", { class: "skel w90" }), el("span", { class: "skel w80" }), el("span", { class: "skel w40" }));
  return el("section", { id: "rec-results", class: "rec-loading", "aria-busy": "true" },
    el("h2", { text: t(lang, "rec_results") }),
    el("p", { class: "loading-line", role: "status", text: t(lang, "rec_loading_stage") }),
    card(), card());
}

/*
 * 걸으며 보기 탭: 누르면 스크롤 페이지를 화면 전체 창으로 연다.
 *   walk/index.html   제주 숲길에서 바다까지 (자연 탭)
 *   beauty/index.html 거울 앞 뷰티 가이드 (뷰티·의료 탭)
 * 페이지는 iframe 안에서 그대로 돌아가서 앱 CSS·id와 섞이지 않는다.
 * 요가·명상·테라피, 공예·수작업 탭은 전용 페이지가 생기면 여기에 한 줄씩 더한다.
 * (숲길 페이지는 walk/index.html?theme=wellness 로 열면 편백숲 요가 쉼터부터 보여 준다)
 */
const WALK_TABS = [
  { key: "nature", icon: "wellness", src: "walk/index.html" },  // [F-14] 이모지 → SVG 아이콘 이름
  { key: "beauty", icon: "beauty", src: "beauty/index.html" },
];

// 걸으며 보기 첫 화면·맞춤 선택에 쓰는 문구 (방문객 화면이라 세 언어)
const WALK_TEXT = {
  ko: {
    steps: ["걸으며 보기", "맞춤 선택", "추천 결과"],
    nature: { kicker: "자연", title: "제주 숲길에서 바다까지",
      desc: "곶자왈 숲길로 걸어 들어가 화산송이, 편백숲 요가를 지나 바다 서핑까지. 스크롤로 걸으며 하고 싶은 활동을 골라요.",
      path: ["곶자왈 숲길", "화산송이·지질", "편백숲 요가", "바다 서핑"], cta: "숲길 걷기 시작" },
    beauty: { kicker: "뷰티·의료", title: "거울 앞 뷰티 가이드",
      desc: "거울 속 얼굴 부위를 눌러 시술 안내를 보고, 제주 원료 화장품까지 골라요.",
      path: ["이마·눈매", "쌍꺼풀·코·입술", "제주 원료 화장품"], cta: "거울 앞에 서기" },
    pick: "어느 길로 걸어 볼까요?",
    skip: "걸으며 보기 없이 바로 조건 고르기", prev: "이전 추천 결과 보기", lang_note: "",
    picked: "걸으며 고른 것", picked_hint: "관심사와 세부 항목에 미리 넣어 두었어요. 아래에서 바꿀 수 있어요.",
    surgery_days: "수술 상담을 골라서, 회복 기간을 생각해 머무는 일수를 7일로 맞췄어요.", again: "다시 걸어 보기",
  },
  "zh-CN": {
    steps: ["边走边看", "定制选择", "推荐结果"],
    nature: { kicker: "自然", title: "从济州林间小路走到大海",
      desc: "走进榧子林（Gotjawal）小路，经过火山石、扁柏林瑜伽，一直走到海边冲浪。边滚动边挑选想做的活动。",
      path: ["榧子林小路", "火山石·地质", "扁柏林瑜伽", "海上冲浪"], cta: "开始林间漫步" },
    beauty: { kicker: "美容·医疗", title: "镜子前的美容指南",
      desc: "点击镜中的面部部位查看项目介绍，再挑选济州原料化妆品。",
      path: ["额头·眼周", "双眼皮·鼻子·嘴唇", "济州原料化妆品"], cta: "站到镜子前" },
    pick: "想走哪条路？",
    skip: "跳过边走边看，直接选择条件", prev: "查看上次推荐结果", lang_note: "体验页面目前仅提供韩语。",
    picked: "边走边选的项目", picked_hint: "已预先填入兴趣和细项，可在下方修改。",
    surgery_days: "因选择了手术咨询，已考虑恢复期把停留天数设为7天。", again: "重新走一遍",
  },
  en: {
    steps: ["Walk through", "Fine-tune", "Your picks"],
    nature: { kicker: "Nature", title: "From Jeju forest trails to the sea",
      desc: "Walk into a Gotjawal forest, past volcanic scoria and hinoki forest yoga, all the way to surfing. Pick what you'd like to do as you scroll.",
      path: ["Gotjawal forest", "Scoria · geology", "Hinoki forest yoga", "Surfing"], cta: "Start the forest walk" },
    beauty: { kicker: "Beauty · Medical", title: "Beauty guide at the mirror",
      desc: "Tap parts of the face in the mirror to see treatment guides, then pick Jeju-ingredient cosmetics.",
      path: ["Forehead · eyes", "Eyelids · nose · lips", "Jeju-ingredient cosmetics"], cta: "Step up to the mirror" },
    pick: "Which way would you like to walk?",
    skip: "Skip the walk and set conditions now", prev: "See your last recommendation", lang_note: "The walk-through pages are in Korean only.",
    picked: "Picked on your walk", picked_hint: "We've pre-filled your interests and details below. Change anything you like.",
    surgery_days: "You picked surgery consultations, so we set your stay to 7 days to allow for recovery.", again: "Walk again",
  },
};
const WT = (lang) => WALK_TEXT[lang] || WALK_TEXT.en;
// 첫 화면 사진 (걸으며 보기 페이지의 첫 장면)
const WALK_COVER = { nature: "walk/img/01-gotjawal.jpg", beauty: "beauty/img/01-mirror.jpg" };

// 걸으며 보기에서 고른 것 → 관심사·세부 항목 (backend/app/common/taxonomy.py 의 세부 항목)
const WALK_PICKS = {
  activities: { // 숲길 (walk/index.html)
    gotjawal: { theme: "wellness", sub: "meditation", ko: "곶자왈 걷기", zh: "榧子林漫步", en: "Gotjawal forest walk" },
    songi: { theme: "wellness", sub: "bodytherapy", ko: "화산송이 걷기", zh: "火山石赤足步行", en: "Volcanic scoria barefoot walk" },
    geo: { theme: "wellness", sub: "meditation", ko: "지질 체험", zh: "地质体验", en: "Geology walk" },
    yoga: { theme: "wellness", sub: "yoga", ko: "편백숲 요가", zh: "扁柏林瑜伽", en: "Hinoki forest yoga" },
    surf: { theme: "wellness", sub: "fitness", ko: "바다 서핑", zh: "海上冲浪", en: "Surfing" },
  },
  beauty: { // 거울 앞 뷰티 가이드: 상담받고 싶은 시술
    forehead: { theme: "medical", sub: "procedure", ko: "이마", zh: "额头", en: "Forehead" },
    eyes: { theme: "medical", sub: "procedure", ko: "눈매", zh: "眼周", en: "Eye area" },
    eyelid: { theme: "medical", sub: "surgery", ko: "쌍꺼풀", zh: "双眼皮", en: "Double eyelids" },
    nose: { theme: "medical", sub: "surgery", ko: "코", zh: "鼻子", en: "Nose" },
    lips: { theme: "medical", sub: "procedure", ko: "입술", zh: "嘴唇", en: "Lips" },
  },
  ingredient: { // 거울 앞 뷰티 가이드: 관심 있는 제주 원료 화장품
    songi: { theme: "beauty", sub: "esthetic", ko: "화산송이 화장품", zh: "火山石化妆品", en: "Volcanic scoria cosmetics" },
    basalt: { theme: "beauty", sub: "cosmetics", ko: "현무암 미네랄 화장품", zh: "玄武岩矿物化妆品", en: "Basalt mineral cosmetics" },
    lava: { theme: "beauty", sub: "cosmetics", ko: "용암해수 화장품", zh: "熔岩海水化妆品", en: "Lava seawater cosmetics" },
    citrus: { theme: "beauty", sub: "cosmetics", ko: "감귤·한라봉 화장품", zh: "柑橘·汉拿峰化妆品", en: "Citrus cosmetics" },
  },
};

// 주소의 ?activities= / ?beauty=&ingredient= 를 읽어 맞춤 선택에 미리 채우고, 주소에서는 지운다
function applyWalkPicks() {
  const q = new URLSearchParams(location.search);
  if (!["activities", "beauty", "ingredient"].some((k) => q.has(k))) return;
  const picks = [];
  Object.keys(WALK_PICKS).forEach((k) => (q.get(k) || "").split(",").filter(Boolean).forEach((v) => {
    if (WALK_PICKS[k][v]) picks.push({ ...WALK_PICKS[k][v], key: v });
  }));
  history.replaceState(null, "", location.pathname + location.hash);
  const kind = q.has("activities") ? "nature" : "beauty";
  recState.interests = new Set(picks.map((p) => p.theme));
  recState.subs = new Set(picks.map((p) => p.sub));
  recState.purpose = kind === "nature" ? (picks.some((p) => ["yoga", "fitness"].includes(p.sub)) ? "health" : "rest") : "beauty";
  recState.surgeryBump = false;
  if (recState.subs.has("surgery") && Number(recState.days) < 7) { recState.days = 7; recState.surgeryBump = true; }
  recState.result = null;
  recState.walk = { kind, picks };
}

// ① 첫 화면: 화면 전체를 둘로 나눠 고른다. 고른 쪽 걸으며 보기를 화면 전체 창으로 연다
function walkIntro(lang) {
  const W = WT(lang);
  const half = (key) => {
    const w = WALK_TABS.find((x) => x.key === key);
    const x = W[key];
    return el("button", { type: "button", class: `ws-half ws-${key}`, onclick: () => openWalk(w, lang), "aria-label": `${x.title} · ${x.cta}` },
      el("span", { class: "ws-bg", "aria-hidden": "true", style: `background-image:url('${WALK_COVER[key]}')` }),
      el("span", { class: "ws-shade", "aria-hidden": "true" }),
      el("span", { class: "ws-content" },
        el("span", { class: "ws-kicker", text: x.kicker }),
        el("span", { class: "ws-title", text: x.title }),
        el("span", { class: "ws-desc", text: x.desc }),
        el("span", { class: "ws-path" }, x.path.map((p, i) => el("span", { style: `--i:${i}`, text: p }))),
        el("span", { class: "ws-cta" }, el("span", { text: x.cta }), el("span", { class: "ws-arrow", "aria-hidden": "true" }, icon("arrowRight", 18))),
      ));
  };
  return el("section", { class: "walk-split" },
    half("nature"),
    half("beauty"),
    el("div", { class: "ws-top" },
      recSteps(lang, 1),
      el("p", { class: "ws-pick", text: W.pick })),
    el("div", { class: "ws-foot" },
      el("a", { class: "ws-skip", href: "#recommend/form" }, el("span", { text: W.skip }), icon("arrowRight", 16)),
      recState.result ? el("a", { class: "ws-skip", href: "#recommend/form", text: W.prev }) : null,
      W.lang_note ? el("span", { class: "ws-note", text: W.lang_note }) : null),
  );
}

// ① 걸으며 보기 → ② 맞춤 선택 → ③ 추천 결과
function recSteps(lang, now) {
  const W = WT(lang);
  return el("ol", { class: "rec-steps", "aria-label": W.steps.join(" → ") },
    W.steps.map((label, i) => {
      const n = i + 1;
      const inner = [el("span", { class: "rs-num" }, n < now ? icon("check", 14) : String(n)), el("span", { text: label })];
      return el("li", { class: n === now ? "now" : n < now ? "done" : "" , "aria-current": n === now ? "step" : null },
        n === 1 && now > 1 ? el("a", { href: "#recommend", title: W.again }, inner) : inner);
    }));
}

// ② 맞춤 선택 위: 걸으며 고른 것
function walkPicked(lang) {
  const w = recState.walk;
  if (!w || !w.picks.length) return null;
  const W = WT(lang);
  const key = DATA_KEY[lang];
  return el("section", { class: "card walk-picked" },
    el("div", { class: "wp-head" },
      el("h2", { class: "wp-title", text: W.picked }),
      el("a", { class: "wp-again", href: "#recommend", text: W.again })),
    el("div", { class: "wp-chips" }, w.picks.map((p, i) => el("span", { class: `wp-chip theme-${p.theme}`, style: `--i:${i}`, text: p[key] || p.en }))),
    el("p", { class: "hint", text: W.picked_hint }),
    recState.surgeryBump ? el("p", { class: "hint", text: W.surgery_days }) : null,
  );
}

function openWalk(w, lang) {
  document.querySelector(".walk-overlay")?.remove();
  const close = () => {
    // [F-16] 닫힐 때 짧게 사라진다
    overlay.classList.add("closing");
    setTimeout(() => overlay.remove(), REDUCED_MOTION ? 0 : 180);
    document.documentElement.classList.remove("walk-open");
    removeEventListener("keydown", onKey);
    removeEventListener("hashchange", close);
  };
  const onKey = (e) => { if (e.key === "Escape") close(); };
  const overlay = el("div", { class: "walk-overlay", role: "dialog", "aria-modal": "true", "aria-label": t(lang, `walk_${w.key}`) },
    el("iframe", { src: w.src, title: t(lang, `walk_${w.key}`) }),
    el("button", { type: "button", class: "walk-close", onclick: close }, icon("x", 18), t(lang, "walk_close")),
  );
  document.body.append(overlay);
  document.documentElement.classList.add("walk-open");
  addEventListener("keydown", onKey);
  addEventListener("hashchange", close);
  overlay.querySelector(".walk-close").focus();
}

function recResults(lang) {
  const r = recState.result;
  const T = (k, v) => t(lang, k, v);
  if (!r) return null;
  const wrap = el("section", { id: "rec-results" }, el("h2", { text: T("rec_results") }));
  if (r.error) {
    // [시안 E] AI가 실패해도 목표는 남아 있다: "그래도 이렇게 할 수 있어요" (Ch.26)
    wrap.append(el("div", { class: "card rec-empty rec-fail" },
      el("p", { text: T("load_error") }),
      el("div", { class: "fail-actions" },
        el("button", { type: "button", class: "btn-accent", text: T("rec_retry"),
          onclick: async () => { recState.loading = true; render(); try { await recFetch(lang); } catch { recState.result = { lang, error: true }; } recState.loading = false; render(); } }),
        el("a", { class: "btn-ghost", href: "#packages", text: T("rec_fallback_browse") }),
      )));
    return wrap;
  }
  const { results, suggestion } = r.data;
  if (!results.length) {
    const box = el("div", { class: "card rec-empty" }, el("h3", { text: T("rec_none") }));
    if (suggestion && suggestion.min_budget_krw) {
      box.append(el("p", { text: T("rec_raise_budget", { v: won(suggestion.min_budget_krw, lang) }) }),
        el("button", { type: "button", class: "btn-p", text: T("rec_apply"),
          onclick: async () => { recState.budget = suggestion.min_budget_krw; await recFetch(lang); render(); } }));
    } else if (suggestion && suggestion.min_days) {
      box.append(el("p", { text: T("rec_raise_days", { n: suggestion.min_days }) }),
        el("button", { type: "button", class: "btn-p", text: T("rec_apply"),
          onclick: async () => { recState.days = suggestion.min_days; await recFetch(lang); render(); } }));
    }
    wrap.append(box);
    wrap.append(...vjRecCourseSection(r.data.courses, lang, r.body.purpose)); // 패키지가 없어도 무료 자연 코스는 보여 준다
    return wrap;
  }
  const hint = r.data.surgery_hint;
  if (hint) {
    // 수술을 골랐는데 다른 결과만 나왔을 때: 수술 일정에 필요한 일수·예산 안내
    wrap.append(el("div", { class: "card rec-empty surgery-hint" },
      el("p", { text: T("rec_surgery_hint", { n: hint.min_days, v: won(hint.min_budget_krw, lang) }) }),
      el("button", { type: "button", class: "btn-p", text: T("rec_apply"),
        onclick: async () => {
          recState.days = Math.max(Number(recState.days) || 1, hint.min_days);
          recState.budget = Math.max(Number(recState.budget) || 0, hint.min_budget_krw);
          await recFetch(lang); render();
        } })));
  }
  results.forEach((x) => wrap.append(recCard(x, lang)));
  // 제주 숲길에서 바다까지: 고른 목적·일정에 맞춘 무료 자연 코스 (비짓제주 실제 장소, js/visitjeju.js)
  wrap.append(...vjRecCourseSection(r.data.courses, lang, r.body.purpose));
  return wrap;
}

function recCard(x, lang) {
  const T = (k, v) => t(lang, k, v);
  let n = 0;
  const points = x.items.map((i) => ({
    lat: i.lat, lng: i.lng, category: i.business_category, num: ++n, day: i.day,
    label: `${n}. ${pick(i.program.name, lang)}`, sub: pick(i.business_name, lang), href: `#business/${i.business_id}`,
  }));
  n = 0;
  const segs = scheduleSegments(x.items.map((i) => ({ ...i, num: ++n })), x.days);

  return el("article", { class: `card rec-card theme-${x.theme}` },
    el("div", { class: "card-top" },
      el("span", { class: `badge ${x.kind === "custom" ? "accent" : ""}`, text: T(x.kind === "custom" ? "rec_custom" : "rec_curated") }),
      el("span", { class: `badge theme-badge theme-${x.theme}`, text: T(`theme_${x.theme}`) }),
      el("span", { class: "badge muted", text: T("days", { n: x.days }) }),
      x.max_walk_min ? el("span", { class: "badge muted", text: T("rec_max_walk", { n: x.max_walk_min }) }) : null,
    ),
    el("h3", { class: "rec-title", text: pick(x.title, lang) }),
    el("div", { class: "rec-reason" },
      el("span", { class: "hint", text: T(x.reason_source === "ai" ? "rec_reason_ai" : "rec_reason_template") }),
      el("p", { text: x.reason })),
    el("div", { class: "rec-body" },
      el("div", { class: "rec-plan" },
        segs.map((seg) => seg.rest ? restDay(seg, lang, "rec-day") : el("div", { class: "rec-day" },
          el("div", { class: "day-label", text: segLabel(seg, lang) }),
          el("ol", {}, seg.items.map((i) => el("li", {},
            el("span", { class: `num-dot theme-${i.business_category}`, text: String(i.num) }),
            el("div", { class: "rec-item" },
              el("div", { class: "item-name" }, pick(i.program.name, lang), recoveryBadge(i.program, lang)),
              el("a", { class: "item-biz", href: `#business/${i.business_id}`, text: pick(i.business_name, lang) }),
              i.is_new ? el("span", { class: "badge new-badge", text: T("new_partner") }) : null,
              i.walk_min_from_prev ? el("span", { class: "hint", text: ` · ${T("walk_min", { n: i.walk_min_from_prev })}` }) : null),
            el("strong", { class: "rec-price", text: priceText(i.program, lang) }),
          ))),
        )),
        el("div", { class: "total" }, el("span", { text: T("total") }), el("strong", { text: won(x.total_price_krw, lang) })),
        hasSurgery(x.items) ? el("p", { class: "note medical", text: T("surgery_note") }) : null,
        el("div", { class: "actions" },
          x.kind === "curated"
            ? el("a", { class: "btn-ghost", href: `#package/${x.id}`, text: T("rec_view_detail") })
            : el("a", { class: "btn-ghost", href: `#business/${x.anchor_business_id}`, text: T("rec_view_anchor") }),
          tripBookButton(x, lang, x.kind === "curated" ? "package" : "course")), // [시안 F-12] 예약 요청 (시연)
      ),
      // 오른쪽: 대표 이미지 + 지도
      el("div", { class: "rec-side" },
        photo((x.images || [])[0], lang, pick(x.title, lang), "rec-img"),
        makeMap(points, { route: true, height: 300, note: `${T("map_note")} · ${T("walk_note")}` })),
    ),
  );
}
