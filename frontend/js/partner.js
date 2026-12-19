/*
 * 4번 탭 업체 입점 (한국어 전용)
 *   #partner            시작 화면
 *   #partner/diagnosis  S06 해외 홍보 자가진단
 *   #partner/info       S07 정보 입력·승인
 *   #partner/convert    S08 간체 변환 비교 (A ↔ A′)
 *   #partner/review     S09 점주 검토·수정·승인
 *   #partner/export     S10 복사·내보내기
 *   #partner/account    S11 계정 방식 안내 (업체용, js/guide.js)
 * 진행 중인 신청 번호는 이 브라우저의 localStorage(partnerAppId)에 둔다.
 */
const P_STEPS = [
  { id: "diagnosis", label: "자가진단", img: "/media/pkg-medical2.jpg", desc: "질문 몇 개로 해외 홍보 준비가 어디까지 됐는지 확인해요." },
  { id: "info", label: "정보 입력", img: "/media/pkg-tea1.jpg", desc: "프로그램·가격·운영 시간처럼 바뀌지 않는 사실만 적어요." },
  { id: "convert", label: "간체 변환", img: "/media/pkg-beauty5.jpg", desc: "한국어 원문(A)과 간체(A′)를 나란히 놓고 한국어 해석으로 확인해요." },
  { id: "review", label: "검토·승인", img: "/media/pkg-recovery2.jpg", desc: "가격·예약·효능·의료광고 표현을 자동 검사하고 사장님이 승인해요." },
  { id: "export", label: "내보내기", img: "/media/pkg-wellness3.jpg", desc: "플랫폼·샤오홍슈·따종디엔핑용 글을 복사하거나 TXT로 받아요." },
];
// 업체 입점 화면 사진 (database/image, Gemini로 만든 시연용 이미지)
const P_HERO_IMGS = ["/media/pkg-medical2.jpg", "/media/pkg-beauty5.jpg", "/media/pkg-class.jpg", "/media/pkg-wellness.jpg", "/media/pkg-rest2.jpg", "/media/pkg-spa.jpg"];
const P_CAT_CARDS = [
  { id: "medical", img: "/media/pkg-medical.jpg", eg: "건강검진 · 피부 시술 · 한방 · 성형 상담" },
  { id: "beauty", img: "/media/pkg-beauty4.jpg", eg: "에스테틱 · 네일 · 헤어 · 퍼스널컬러 · 화장품" },
  { id: "healing", img: "/media/pkg-class2.jpg", eg: "공예 · 요리 · 베이킹 · 떡 만들기 클래스" },
  { id: "wellness", img: "/media/pkg-wellness2.jpg", eg: "요가 · 명상 · 스파 · 족욕 · 다도" },
];
const P_CATEGORIES = { medical: "의료", beauty: "뷰티", healing: "힐링", wellness: "웰니스" };
const P_CHANNELS = { platform: "플랫폼 소개 (간체·영문)", xiaohongshu: "샤오홍슈", dianping: "따종디엔핑" };
const P_AREAS = ["연동", "노형동", "신제주", "기타"];
const P_GOALS = { visit: "체험·방문", booking: "예약 문의", awareness: "브랜드 알리기" };
const P_STATUS = { PASS: "통과", REVIEW: "확인 필요", BLOCK: "막힘" };

const pState = { diag: { category: "", answers: {} }, diagResult: null, channel: "platform", flash: null };

function pAppId() {
  return Number(localStorage.getItem("partnerAppId")) || null;
}

async function pFetch(path, { method = "GET", body } = {}) {
  const res = await fetch(path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    let detail = `요청이 실패했습니다 (${res.status}).`;
    try {
      const j = await res.json();
      detail = j.detail || detail;
    } catch {}
    const err = new Error(typeof detail === "string" ? detail : detail.message);
    err.detail = detail;
    throw err;
  }
  const type = res.headers.get("content-type") || "";
  return type.includes("json") ? res.json() : res.text();
}

function pGo(step) {
  location.hash = step ? `#partner/${step}` : "#partner";
}

function pFlash(kind, text) {
  pState.flash = { kind, text };
}

function pFlashBox() {
  const f = pState.flash;
  pState.flash = null;
  if (!f) return null;
  return el("div", { class: `flash flash-${f.kind}`, role: "status" },
    el("strong", { text: f.text.message || f.text }),
    f.text.missing ? el("ul", {}, f.text.missing.map((m) => el("li", { text: m }))) : null,
  );
}

// 버튼을 누르는 동안 비활성화하고, 실패하면 메시지를 보여 준다.
function pAction(label, fn, attrs = {}) {
  const btn = el("button", { type: "button", class: attrs.class || "btn-p", text: label, disabled: attrs.disabled });
  btn.addEventListener("click", async () => {
    btn.disabled = true;
    const old = btn.textContent;
    btn.textContent = attrs.busy || "처리 중…";
    try {
      await fn();
    } catch (e) {
      pFlash("error", e.detail && e.detail.missing ? e.detail : e.message);
    }
    btn.textContent = old;
    render();
  });
  return btn;
}

async function renderPartner(_lang, step) {
  const appId = pAppId();
  let app = null;
  if (appId) {
    try {
      app = await pFetch(`/api/onboarding/applications/${appId}`);
    } catch {
      localStorage.removeItem("partnerAppId");
    }
  }
  if (!step) return pStart(app);
  // [팀원 C] 신청서가 없거나 아직 승인 전인데 주소로 바로 3~5단계를 열면 오류가 나던 것 → 갈 수 있는 단계로 보낸다
  if (["convert", "review", "export"].includes(step) && !(app && app.status === "approved")) step = app ? "info" : "diagnosis";
  const body = await ({
    diagnosis: pDiagnosis, info: pInfo, convert: pConvert, review: pReview, export: pExport, account: pAccountGuide,
  }[step] || pDiagnosis)(app);
  return [el("div", { class: "p-shell" }, pSidebar(step, app), el("div", { class: "p-main" }, pFlashBox(), ...body))];
}

function pSidebar(step, app) {
  const approved = app && app.status === "approved";
  const reachable = { diagnosis: true, info: true, convert: approved, review: approved, export: approved };
  const idx = P_STEPS.findIndex((s) => s.id === step);
  const cur = P_STEPS[idx];
  return el("aside", { class: "p-side" },
    cur ? el("div", { class: "p-side-photo", style: `background-image:url('${cur.img}')` },
      el("span", { class: "p-side-step", text: `STEP ${idx + 1} / ${P_STEPS.length}` }),
      el("strong", { text: cur.label }),
      el("span", { class: "p-side-bar", "aria-hidden": "true" }, el("i", { style: `width:${((idx + 1) / P_STEPS.length) * 100}%` }))) : null,
    el("div", { class: "caption", text: "입점 작업공간" }),
    P_STEPS.map((s, i) =>
      el("button", {
        type: "button", class: `p-step${s.id === step ? " active" : ""}`, disabled: !reachable[s.id],
        onclick: () => pGo(s.id),
      }, el("span", { text: String(i + 1) }), s.label),
    ),
    el("hr"),
    el("button", { type: "button", class: `p-step p-guide${step === "account" ? " active" : ""}`, onclick: () => pGo("account") },
      el("span", { text: "?" }), "계정 방식 안내"),
    el("p", { class: "hint", text: app ? `신청 #${app.id} · ${app.status === "approved" ? "정보 승인됨" : "작성 중"} · 정보 v${app.facts_version}` : "아직 신청서가 없어요." }),
    el("p", { class: "hint", text: "시연용 화면입니다. 실제 게시·예약·결제는 하지 않습니다." }),
  );
}

// ---------- 시작 ----------
// 사진 모자이크 머리 → 이런 업체가 입점해요(업종 사진 카드, 누르면 그 업종으로 자가진단) → 입점 5단계 → 간체 변환 미리보기 → 마지막 띠

async function pStart(app) {
  let businesses = [];
  try { businesses = await api("/api/businesses"); } catch {}
  const count = (cat) => businesses.filter((b) => b.category === cat).length;
  const begin = (cat) => {
    if (cat) { pState.diag = { category: cat, answers: {} }; pState.diagResult = null; }
    pGo(app && !cat ? (app.status === "approved" ? "convert" : "info") : "diagnosis");
  };
  const mainCta = el("button", { type: "button", class: "btn-accent pt-cta", onclick: () => begin() },
    el("span", { text: app ? "이어서 하기" : "무료 해외 홍보 자가진단 시작" }), el("span", { class: "pt-arrow", "aria-hidden": "true", text: "→" }));

  const hero = el("section", { class: "pt-hero" },
    el("div", { class: "pt-hero-text" },
      el("p", { class: "eyebrow", text: "제주 업체 해외 홍보" }),
      el("h1", {}, "우리 업체를 ", el("em", { text: "중화권·동남아" }), " 관광객에게 알려 보세요."),
      el("p", { class: "desc", text: "자가진단부터 정보 입력, 간체 변환, 사장님 검토, 내보내기까지 한 번에 준비해요. 승인한 업체는 방문객 화면에 신규 입점으로 보여요." }),
      el("div", { class: "hero-actions" },
        mainCta,
        app ? el("button", { type: "button", class: "btn-ghost", text: "새로 시작",
          onclick: () => { localStorage.removeItem("partnerAppId"); pState.diag = { category: "", answers: {} }; pState.diagResult = null; pGo("diagnosis"); } }) : null),
      businesses.length ? el("div", { class: "pt-stats" },
        el("span", {}, el("strong", { text: String(businesses.length) }), "곳이 입점 중"),
        ...Object.keys(P_CATEGORIES).map((c) => el("span", { class: `pt-stat theme-${c}` }, P_CATEGORIES[c], el("b", { text: String(count(c)) })))) : null,
      app ? el("p", { class: "hint", text: `진행 중인 신청 #${app.id} · ${app.status === "approved" ? "정보 승인됨" : "작성 중"}` }) : null),
    el("div", { class: "pt-mosaic", "aria-hidden": "true" },
      P_HERO_IMGS.map((src, i) => el("div", { class: `pt-tile t${i + 1}`, style: `background-image:url('${src}'); --i:${i}` })),
      el("span", { class: "pt-float f1" }, el("b", { text: "✓" }), "간체 변환 완료"),
      el("span", { class: "pt-float f2" }, el("b", { text: "小红书" }), "소개글 준비"),
      el("span", { class: "pt-float f3" }, el("b", { text: "3/3" }), "사실 검수 통과"),
      el("span", { class: "photo-note pt-note", text: "시연용 이미지" })),
  );

  const cats = el("section", { class: "pt-section" },
    el("div", { class: "pt-head" },
      el("h2", { text: "이런 업체가 입점해요" }),
      el("p", { class: "desc", text: "업종을 누르면 그 업종으로 자가진단을 바로 시작해요." })),
    el("div", { class: "pt-cats" }, P_CAT_CARDS.map((c) =>
      el("button", { type: "button", class: `pt-cat theme-${c.id}`, onclick: () => begin(c.id) },
        el("span", { class: "pt-cat-img", style: `background-image:url('${c.img}')` }),
        el("span", { class: "pt-cat-shade" }),
        el("span", { class: "pt-cat-body" },
          el("span", { class: "pt-cat-name" }, P_CATEGORIES[c.id], businesses.length ? el("small", { text: `${count(c.id)}곳` }) : null),
          el("span", { class: "pt-cat-eg", text: c.eg }),
          el("span", { class: "pt-cat-go", text: "이 업종으로 진단 →" }))))),
  );

  const steps = el("section", { class: "pt-section" },
    el("div", { class: "pt-head" },
      el("h2", { text: "입점은 5단계면 끝나요" }),
      el("p", { class: "desc", text: "AI는 번역 초안만 돕고, 가격·예약·효능 같은 사실은 사장님이 적고 승인해요." })),
    el("ol", { class: "pt-steps" }, P_STEPS.map((st, i) =>
      el("li", { class: "pt-step", style: `--i:${i}` },
        el("span", { class: "pt-step-img", style: `background-image:url('${st.img}')` },
          el("span", { class: "pt-step-num", text: String(i + 1).padStart(2, "0") })),
        el("strong", { text: st.label }),
        el("span", { class: "pt-step-desc", text: st.desc })))),
  );

  const preview = el("section", { class: "pt-section pt-preview" },
    el("div", { class: "pt-prev-photo", style: "background-image:url('/media/pkg-rest2.jpg')" },
      el("span", { class: "photo-note", text: "예시 · 시연용 이미지" })),
    el("div", { class: "pt-prev-body" },
      el("p", { class: "eyebrow", text: "간체 변환 미리보기 · 예시" }),
      el("h2", { text: "원문과 번역을 나란히, 한국어 해석으로 확인해요" }),
      el("div", { class: "pt-ab" },
        el("div", { class: "pt-ab-row" }, el("span", { class: "pt-ab-tag", text: "A 한국어 원문" }),
          el("p", { text: "제주 감귤 껍질을 띄운 족욕과 따뜻한 한방차로 여행 피로를 풀어 보세요. 1인 2만 원, 예약은 전화로 받아요." })),
        el("div", { class: "pt-ab-row zh" }, el("span", { class: "pt-ab-tag", text: "A′ 간체" }),
          el("p", { lang: "zh-CN", text: "用漂着济州柑橘皮的足浴和温热的韩方茶，舒缓旅途的疲劳。每人2万韩元，电话预约。" })),
        el("div", { class: "pt-ab-row rt" }, el("span", { class: "pt-ab-tag", text: "다시 한국어로" }),
          el("p", { text: "제주 감귤 껍질을 띄운 족욕과 따뜻한 한방차로 여행의 피로를 풀어요. 1인 2만 원, 전화 예약." }))),
      el("div", { class: "pt-checks" },
        ["가격 원문과 같음", "예약 방법 같음", "효능·치료 표현 없음"].map((c) => el("span", {}, el("b", { text: "✓" }), c)))),
  );

  const band = el("section", { class: "pt-band", style: "background-image:url('/media/color-sea.jpg')" },
    el("div", { class: "pt-band-body" },
      el("h2", { text: "3분이면 자가진단이 끝나요" }),
      el("p", { text: "가입 없이 시작하고, 신청 번호는 이 브라우저에 저장돼요." }),
      el("button", { type: "button", class: "pt-band-btn", onclick: () => begin() }, app ? "이어서 하기 →" : "무료 자가진단 시작 →")));

  return [
    hero, cats, steps, preview, band,
    el("p", { class: "notice", text: "작동형 시연입니다. 샤오홍슈·따종디엔핑 자동 게시는 구현하지 않았고(미구현·시연), 결과는 복사·TXT로 내보냅니다. 사진은 Gemini로 만든 시연용 이미지예요." }),
    el("p", { class: "note" }, el("a", { href: "#partner/account", text: "계정 방식 안내 보기 →" })),
  ];
}

// ---------- S06 자가진단 ----------

async function pDiagnosis(app) {
  const d = pState.diag;
  if (app && !d.category) {
    d.category = app.category || (app.diagnosis && app.diagnosis.category) || "";
    d.answers = { ...((app.diagnosis && app.diagnosis.answers) || {}) };
  }
  const questions = d.category ? await pFetch(`/api/onboarding/questions?category=${d.category}`) : [];
  const result = pState.diagResult;

  const catPick = el("div", { class: "chips" }, Object.entries(P_CATEGORIES).map(([k, v]) =>
    el("button", { type: "button", "aria-pressed": String(d.category === k), text: v,
      onclick: () => { d.category = k; pState.diagResult = null; render(); } })));

  const qList = el("ol", { class: "q-list" }, questions.map((q) =>
    el("li", {},
      el("div", { class: "q-text", text: q.text }),
      el("div", { class: "seg" }, [["yes", "예"], ["no", "아니오"], ["unknown", "모름"]].map(([v, label]) =>
        el("button", { type: "button", "aria-pressed": String(d.answers[q.id] === v), text: label,
          onclick: () => { d.answers[q.id] = v; pState.diagResult = null; render(); } }))),
    )));

  const answered = questions.filter((q) => d.answers[q.id]).length;
  return [
    el("p", { class: "eyebrow", text: "STEP 1 / 5 · S06" }),
    el("h1", { text: "해외 홍보 자가진단" }),
    el("p", { class: "desc", text: "업종을 고르고 질문에 답하면 해외 홍보 준비도와 보완할 점을 알려 드려요. AI 없이 규칙으로 계산해요." }),
    el("div", { class: "card" }, el("h3", { text: "업종" }), catPick),
    d.category ? el("div", { class: "card" }, el("h3", { text: `질문 ${answered} / ${questions.length}` }), qList,
      el("div", { class: "actions" },
        pAction("진단 결과 보기", async () => {
          pState.diagResult = await pFetch("/api/onboarding/diagnosis", { method: "POST", body: { category: d.category, answers: d.answers } });
        }, { disabled: answered < questions.length }),
        answered < questions.length ? el("span", { class: "hint", text: "모든 질문에 답해 주세요. 모르면 '모름'을 골라요." }) : null,
      )) : null,
    result ? pDiagResult(result, app) : null,
  ];
}

function pDiagResult(r, app) {
  const label = { ready: "준비됨", partial: "보완 필요", starting: "시작 단계" }[r.level];
  return el("div", { class: "card diag-result" },
    el("div", { class: "score-row" },
      el("div", { class: `score score-${r.level}` }, el("strong", { text: String(r.score) }), el("span", { text: "점" })),
      el("div", {}, el("div", { class: `badge level-${r.level}`, text: label }), el("p", { text: r.summary }),
        el("p", { class: "hint", text: `${r.total}개 중 ${r.yes}개 준비됨` })),
    ),
    r.gaps.length ? el("div", {}, el("h3", { text: "보완할 점" }),
      el("ul", { class: "gap-list" }, r.gaps.map((g) => el("li", {},
        el("div", { class: "gap-q", text: `${g.question} (${g.answer === "no" ? "아니오" : "모름"})` }),
        el("div", { class: "gap-tip", text: g.tip }))))) : null,
    el("p", { class: "hint", text: "'예'라고 답한 예약·결제·외국어 응대만 콘텐츠에 쓸 수 있어요. 나머지는 검토 단계에서 자동으로 막아요." }),
    el("div", { class: "actions" }, pAction("이 진단으로 업체 정보 입력 →", async () => {
      const diagnosis = { category: r.category, answers: r.answers };
      if (app) {
        await pFetch(`/api/onboarding/applications/${app.id}`, { method: "PUT", body: { ...pAppBody(app), diagnosis, category: app.category || r.category } });
      } else {
        const created = await pFetch("/api/onboarding/applications", { method: "POST", body: { diagnosis, category: r.category } });
        localStorage.setItem("partnerAppId", String(created.id));
      }
      pGo("info");
    })),
  );
}

// 서버 신청서 → PUT 본문 (진단은 바꾸지 않음)
function pAppBody(app) {
  return {
    name_ko: app.name_ko, name_zh: app.name_zh, name_en: app.name_en, category: app.category, area: app.area,
    address: app.address, description_ko: app.description_ko, goal: app.goal, programs: app.programs, consent: app.consent,
  };
}

// ---------- S07 정보 입력 ----------

function pInfo(app) {
  if (!app) {
    return [el("h1", { text: "업체 정보 입력" }), el("p", { class: "desc", text: "먼저 자가진단을 해 주세요." }),
      el("button", { type: "button", class: "btn-p", text: "자가진단으로 →", onclick: () => pGo("diagnosis") })];
  }
  const f = { ...pAppBody(app), programs: (app.programs.length ? app.programs : [{ name_ko: "", price_krw: null, duration_min: null }]).map((p) => ({ ...p })) };
  const input = (key, attrs = {}) => {
    const node = el(attrs.multiline ? "textarea" : "input", { class: "inp", value: attrs.multiline ? null : f[key], placeholder: attrs.placeholder || "", rows: attrs.multiline ? 4 : null });
    if (attrs.multiline) node.value = f[key];
    node.addEventListener("input", () => { f[key] = node.value; });
    return node;
  };
  const select = (key, options) => {
    const node = el("select", { class: "inp" }, el("option", { value: "", text: "선택" }),
      Object.entries(options).map(([v, label]) => el("option", { value: v, text: label, selected: f[key] === v })));
    node.addEventListener("change", () => { f[key] = node.value; });
    return node;
  };
  const field = (label, control, hint, required) =>
    el("label", { class: "field" }, el("span", { class: "label", text: label + (required ? " *" : "") }), control, hint ? el("span", { class: "hint", text: hint }) : null);

  const progBox = el("div", { class: "prog-rows" });
  const drawPrograms = () => {
    progBox.replaceChildren(...f.programs.map((p, i) => {
      const num = (key, ph) => {
        const n = el("input", { class: "inp", type: "number", min: "0", placeholder: ph, value: p[key] ?? "" });
        n.addEventListener("input", () => { p[key] = n.value === "" ? null : Number(n.value); });
        return n;
      };
      const name = el("input", { class: "inp", placeholder: "예: 1일 요가 클래스", value: p.name_ko });
      name.addEventListener("input", () => { p.name_ko = name.value; });
      return el("div", { class: "prog-row" }, name, num("price_krw", "가격(원)"), num("duration_min", "소요(분)"),
        el("button", { type: "button", class: "btn-ghost small", text: "삭제", disabled: f.programs.length === 1,
          onclick: () => { f.programs.splice(i, 1); drawPrograms(); } }));
    }));
  };
  drawPrograms();

  const consent = el("input", { type: "checkbox", checked: f.consent });
  consent.addEventListener("change", () => { f.consent = consent.checked; });

  const save = async (approve) => {
    await pFetch(`/api/onboarding/applications/${app.id}`, { method: "PUT", body: f });
    if (approve) {
      await pFetch(`/api/onboarding/applications/${app.id}/approve`, { method: "POST" });
      pFlash("ok", "업체 정보를 승인했어요. 이제 간체로 변환할 수 있어요.");
    } else {
      pFlash("ok", "저장했어요.");
    }
  };

  return [
    el("p", { class: "eyebrow", text: "STEP 2 / 5 · S07" }),
    el("h1", { text: "우리 업체를 알려 주세요" }),
    el("p", { class: "desc", text: "여기 적은 내용만 '사실'로 써요. 비어 있는 값은 AI가 채우지 않고, 승인할 때 확인을 요청해요." }),
    app.status === "approved"
      ? el("div", { class: "flash flash-info", text: `정보 v${app.facts_version} 승인됨. 지금 내용을 바꾸면 다시 승인해야 하고, 만든 콘텐츠는 '다시 만들기 필요'가 돼요.` })
      : null,
    el("div", { class: "card form-grid" },
      field("업체명", input("name_ko", { placeholder: "예: 숲길 요가" }), null, true),
      field("업종", select("category", P_CATEGORIES), null, true),
      field("지역", select("area", Object.fromEntries(P_AREAS.map((a) => [a, a]))), null, true),
      field("주소", input("address", { placeholder: "예: 제주시 연동 ○○로 12" })),
      field("중국어 상호 (선택)", input("name_zh", { placeholder: "알고 있으면 입력" }), "비우면 변환할 때 후보를 만들고, 검토에서 확인을 받아요."),
      field("영문 상호 (선택)", input("name_en", { placeholder: "예: Supgil Yoga" })),
      el("div", { class: "span2" }, field("업체 소개·확인 가능한 강점", input("description_ko", { multiline: true, placeholder: "예: 한라산이 보이는 작은 요가 스튜디오입니다. 초보자도 따라 할 수 있는 1일 클래스를 운영합니다." }), "치료 효과나 순위처럼 확인할 수 없는 말은 빼 주세요.", true)),
      field("홍보 목표", select("goal", P_GOALS)),
    ),
    el("div", { class: "card" },
      el("h3", { text: "대표 프로그램과 가격 *" }),
      el("p", { class: "hint", text: "가격은 콘텐츠 문장에 넣지 않고, 내보낼 때 이 값 그대로 붙여요." }),
      progBox,
      el("button", { type: "button", class: "btn-ghost small", text: "+ 프로그램 추가",
        onclick: () => { f.programs.push({ name_ko: "", price_krw: null, duration_min: null }); drawPrograms(); } }),
    ),
    el("label", { class: "card consent" }, consent,
      el("span", { text: "입력한 정보가 현재 사실과 같고, 승인한 소개를 플랫폼 방문객 화면에 게시하는 데 동의합니다. (시연)" })),
    el("div", { class: "actions" },
      pAction("저장", () => save(false), { class: "btn-ghost" }),
      pAction("저장하고 승인", () => save(true)),
      app.status === "approved" ? el("button", { type: "button", class: "btn-accent", text: "간체 변환하러 가기 →", onclick: () => pGo("convert") }) : null,
    ),
  ];
}

// ---------- S08 변환 비교 ----------

function pChannelTabs(contents) {
  return el("div", { class: "chips" }, Object.entries(P_CHANNELS).map(([k, v]) => {
    const c = contents[k];
    const mark = !c ? "" : c.stale ? " · 다시 만들기 필요" : c.status === "approved" ? " · 승인됨" : " · 검토 전";
    return el("button", { type: "button", "aria-pressed": String(pState.channel === k), text: v + mark,
      onclick: () => { pState.channel = k; render(); } });
  }));
}

function pGenLabel(c) {
  return c.generator === "fake" ? "가짜 AI(키 없음)" : c.generator.replace("gemini:", "Gemini · ");
}

async function pConvert(app) {
  const contents = await pFetch(`/api/onboarding/applications/${app.id}/contents`);
  const ch = pState.channel;
  const c = contents[ch];
  const genBtn = pAction(c ? "다시 만들기" : "간체로 변환하기", async () => {
    await pFetch(`/api/onboarding/applications/${app.id}/contents/${ch}`, { method: "POST" });
    pFlash("ok", `${P_CHANNELS[ch]} 변환을 만들었어요.`);
  }, { busy: "변환 중…", class: c ? "btn-ghost" : "btn-p" });

  const original = el("div", { class: "card compare-col" },
    el("div", { class: "col-head" }, el("span", { class: "badge", text: "A · 한국어 원문" })),
    el("h3", { text: app.name_ko }),
    el("p", { text: app.description_ko }),
    el("ul", { class: "mini-list" }, app.programs.map((p) => el("li", {}, el("span", { text: p.name_ko }), el("span", { class: "hint", text: `₩${(p.price_krw || 0).toLocaleString()} · ${p.duration_min}분` })))),
  );
  let converted = el("div", { class: "card compare-col empty" }, el("p", { class: "hint", text: "아직 변환하지 않았어요. 위 버튼을 눌러 주세요." }));
  if (c) {
    const d = c.draft;
    const pair = (zh, ko, lang = "zh-CN") => el("div", { class: "pair" }, el("div", { class: "zh", lang, text: zh }), el("div", { class: "ko", text: ko }));
    converted = el("div", { class: "card compare-col" },
      el("div", { class: "col-head" }, el("span", { class: "badge accent", text: "A′ · 간체 결과" }), el("span", { class: "hint", text: pGenLabel(c) })),
      c.stale ? el("div", { class: "flash flash-error", text: "업체 정보가 바뀌었어요. 다시 만들어 주세요." }) : null,
      pair(d.name_zh, "업체명"),
      pair(d.title_zh, d.title_ko),
      pair(d.body_zh, d.body_ko),
      d.hashtags_zh && d.hashtags_zh.length ? pair(d.hashtags_zh.map((t) => `#${t}`).join(" "), d.hashtags_ko.join(", ")) : null,
      el("ul", { class: "mini-list" }, d.programs.map((p) => el("li", {}, el("span", { lang: "zh-CN", text: p.name_zh }), el("span", { class: "hint", text: p.name_ko_back })))),
      ch === "platform" ? el("div", { class: "en-box" }, el("div", { class: "badge", text: "English" }), el("p", { lang: "en", text: `${d.name_en} — ${d.body_en}` }),
        el("ul", { class: "mini-list" }, d.programs.map((p) => el("li", { lang: "en", text: p.name_en })))) : null,
    );
  }
  return [
    el("p", { class: "eyebrow", text: "STEP 3 / 5 · S08" }),
    el("h1", { text: "간체 변환 비교 (A ↔ A′)" }),
    el("p", { class: "desc", text: "한국어 원문과 간체 결과를 나란히 보고, 간체 아래 한국어 해석으로 뜻을 확인해요. 가격·주소는 문장에 넣지 않아요." }),
    pChannelTabs(contents),
    c ? el("p", { class: "hint", text: c.draft.strategy_ko }) : null,
    el("div", { class: "actions" }, genBtn,
      c ? el("button", { type: "button", class: "btn-p", text: "검토하러 가기 →", onclick: () => pGo("review") }) : null),
    el("div", { class: "compare" }, original, converted),
  ];
}

// ---------- S09 검토 ----------

async function pReview(app) {
  const contents = await pFetch(`/api/onboarding/applications/${app.id}/contents`);
  const ch = pState.channel;
  const c = contents[ch];
  const head = [
    el("p", { class: "eyebrow", text: "STEP 4 / 5 · S09" }),
    el("h1", { text: "사장님 검토·수정" }),
    el("p", { class: "desc", text: "자동 검사 결과를 보고 고칠 곳을 고친 뒤 승인해요. 막힘이 있으면 승인할 수 없어요." }),
    pChannelTabs(contents),
  ];
  if (!c) {
    return [...head, el("p", { class: "desc", text: "이 채널은 아직 변환하지 않았어요." }),
      el("button", { type: "button", class: "btn-p", text: "변환하러 가기 →", onclick: () => pGo("convert") })];
  }
  const d = JSON.parse(JSON.stringify(c.draft));
  const edit = {};
  const area = (key, label, rows = 3, lang = "zh-CN") => {
    const t = el("textarea", { class: "inp", rows, lang });
    t.value = d[key] || "";
    t.addEventListener("input", () => { edit[key] = t.value; });
    return el("label", { class: "field" }, el("span", { class: "label", text: label }), t);
  };
  const tagInput = el("input", { class: "inp", lang: "zh-CN", value: (d.hashtags_zh || []).join(", ") });
  tagInput.addEventListener("input", () => { edit.hashtags_zh = tagInput.value.split(/[,，\s]+/).map((s) => s.replace(/^#/, "")).filter(Boolean); });
  const progRows = d.programs.map((p) => {
    const zh = el("input", { class: "inp", lang: "zh-CN", value: p.name_zh });
    zh.addEventListener("input", () => { p.name_zh = zh.value; edit.programs = d.programs; });
    const en = el("input", { class: "inp", lang: "en", value: p.name_en });
    en.addEventListener("input", () => { p.name_en = en.value; edit.programs = d.programs; });
    return el("div", { class: "prog-row" }, el("span", { class: "hint", text: (app.programs[p.index] || {}).name_ko || "" }), zh, ch === "platform" ? en : null);
  });

  const checks = c.checks;
  const confirm = el("input", { type: "checkbox" });
  const blocked = c.check_summary === "BLOCK";

  return [
    ...head,
    el("div", { class: "status-line" },
      el("span", { class: `badge st-${c.status}`, text: c.status === "approved" ? "승인됨" : "검토 전" }),
      el("span", { class: "hint", text: `${pGenLabel(c)} · 정보 v${app.facts_version}` })),
    el("div", { class: "review" },
      el("div", { class: "card" },
        el("h3", { text: "수정하기" }),
        area("name_zh", "중국어 상호", 1),
        ch === "platform" ? area("name_en", "영문 상호", 1, "en") : null,
        area("title_zh", "제목 (간체)", 2), area("title_ko", "제목 한국어 해석", 2, "ko"),
        area("body_zh", "본문 (간체)", 6), area("body_ko", "본문 한국어 해석", 6, "ko"),
        ch === "platform" ? area("body_en", "영문 소개", 4, "en") : null,
        ch === "xiaohongshu" ? el("label", { class: "field" }, el("span", { class: "label", text: "해시태그 (쉼표로 구분)" }), tagInput) : null,
        el("div", { class: "field" }, el("span", { class: "label", text: "프로그램명" }), ...progRows),
        el("div", { class: "actions" }, pAction("수정 저장 후 다시 검사", async () => {
          await pFetch(`/api/onboarding/contents/${c.id}`, { method: "PUT", body: edit });
          pFlash("ok", "저장하고 다시 검사했어요. 고치면 다시 승인해야 해요.");
        }, { class: "btn-ghost" })),
      ),
      el("div", { class: "card checks" },
        el("h3", { text: "자동 검사" }),
        el("ul", {}, checks.map((x) => el("li", { class: `chk chk-${x.status}` },
          el("span", { class: "chk-st", text: P_STATUS[x.status] }),
          el("div", {},
            el("div", { text: x.reason }),
            x.evidence ? el("div", { class: "hint", text: `근거: ${x.evidence}` }) : null,
            x.fix ? el("div", { class: "hint", text: `고치는 법: ${x.fix}` }) : null),
        ))),
        el("label", { class: "consent" }, confirm, el("span", { text: "'확인 필요' 항목을 모두 읽고 확인했습니다. 사진·내용을 게시할 권한이 있습니다." })),
        el("div", { class: "actions" },
          pAction(blocked ? "막힌 항목을 고쳐야 승인할 수 있어요" : "승인", async () => {
            await pFetch(`/api/onboarding/contents/${c.id}/approve`, { method: "POST", body: { confirm_review: confirm.checked } });
            pFlash("ok", ch === "platform" ? "승인했어요. 2번 탭 업체 목록에 신규 입점으로 올라갔어요." : "승인했어요. 내보내기에서 복사할 수 있어요.");
          }, { disabled: blocked || c.status === "approved" }),
          c.status === "approved" ? el("button", { type: "button", class: "btn-accent", text: "내보내기 →", onclick: () => pGo("export") }) : null,
        ),
      ),
    ),
  ];
}

// ---------- S10 내보내기 ----------

async function pExport(app) {
  const contents = await pFetch(`/api/onboarding/applications/${app.id}/contents`);
  const cards = [];
  for (const [ch, label] of Object.entries(P_CHANNELS)) {
    const c = contents[ch];
    const ready = c && c.status === "approved" && !c.stale;
    if (ch === "platform") {
      cards.push(el("div", { class: "card" },
        el("h3", { text: label }),
        ready && app.published_business_id
          ? el("div", {}, el("p", { text: "방문객 화면 2번 탭에 '신규 입점(시연)'으로 게시됐어요." }),
            el("a", { class: "btn-p link", href: `#business/${app.published_business_id}`, text: "방문객 화면에서 보기 →" }))
          : el("p", { class: "hint", text: "검토에서 승인하면 2번 탭에 신규 입점으로 올라가요." })));
      continue;
    }
    if (!ready) {
      cards.push(el("div", { class: "card" }, el("h3", { text: label }),
        el("p", { class: "hint", text: c && c.stale ? "업체 정보가 바뀌어 다시 만들고 승인해야 해요." : "검토에서 승인한 콘텐츠만 내보낼 수 있어요." }),
        el("button", { type: "button", class: "btn-ghost", text: "검토로 가기", onclick: () => { pState.channel = ch; pGo("review"); } })));
      continue;
    }
    const text = await pFetch(`/api/onboarding/contents/${c.id}/export`);
    const copyBtn = el("button", { type: "button", class: "btn-p", text: "중국어 복사" });
    copyBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(text);
        copyBtn.textContent = "복사했어요";
      } catch {
        copyBtn.textContent = "복사 실패: 아래 글을 직접 선택해 주세요";
      }
    });
    const saveBtn = el("button", { type: "button", class: "btn-ghost", text: "TXT 저장" });
    saveBtn.addEventListener("click", () => {
      const a = el("a", { href: URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" })), download: `${ch}_${app.id}_v${c.draft && app.facts_version}.txt` });
      a.click();
      URL.revokeObjectURL(a.href);
    });
    cards.push(el("div", { class: "card" },
      el("h3", { text: label }),
      el("pre", { class: "export-pre", lang: "zh-CN", text }),
      el("div", { class: "actions" }, copyBtn, saveBtn,
        el("button", { type: "button", class: "btn-ghost", disabled: true, text: "자동 게시 (미구현·시연)" })),
    ));
  }
  return [
    el("p", { class: "eyebrow", text: "STEP 5 / 5 · S10" }),
    el("h1", { text: "복사·내보내기" }),
    el("p", { class: "desc", text: "사장님이 승인한 최신 콘텐츠만 복사·저장할 수 있어요. 가격·소요 시간은 입력값 그대로 아래에 붙어요." }),
    ...cards,
    el("p", { class: "notice", text: "게시 전 확인: 업체명·주소·프로그램 정보가 현재 사실과 같은지, 사진과 콘텐츠를 게시할 권한이 있는지, 현재 플랫폼 규정을 확인해 주세요." }),
  ];
}
