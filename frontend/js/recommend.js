/*
 * 3번 탭 AI 추천 (S04 조건 선택 → S05 추천 결과). 방문객 화면이라 한국어·간체·영문.
 * 패키지 선택·조합은 서버 규칙이 하고, AI는 추천 이유와 맞춤 패키지 이름만 쓴다.
 * 관심사를 고르면 그 아래 세부 항목이 나온다. 세부 항목을 안 고르면 그 업종 전체(수술 제외).
 * 수술은 세부 항목에서 직접 골랐을 때만, 회복 일정까지 넣어 체류 일수가 충분할 때 추천된다.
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

async function renderRecommend(lang) {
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
    walkTabs(lang),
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

function walkTabs(lang) {
  const T = (k) => t(lang, k);
  return el("section", { class: "card walk-tabs" },
    el("div", { class: "walk-head" },
      el("h2", { text: T("walk_title") }),
      el("p", { class: "hint", text: T("walk_desc") })),
    el("div", { class: "walk-tablist", role: "group", "aria-label": T("walk_title") },
      WALK_TABS.map((w) => el("button", {
        type: "button", class: "walk-tab", onclick: () => openWalk(w, lang),
      }, el("span", { class: "walk-icon", "aria-hidden": "true" }, icon(w.icon, 22)), el("span", { text: T(`walk_${w.key}`) })))),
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
