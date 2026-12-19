/*
 * [시안 F-12 · 팀원 C] 내 여행: 예약 요청 → 내 여행 → 체험 완료 도장 → 인증 카드 → 내 후기
 *
 * 모두 시연용이다.
 * - 서버·계정 없이 이 기기 브라우저(localStorage)에만 저장한다.
 * - 이름·전화번호·여권·결제 정보는 받지 않는다. 연락 방법은 "종류"만 고른다.
 * - 실제 예약·결제·병원 확정은 하지 않는다. 의료 일정은 병원과 직접 확정해야 한다고 안내한다.
 * - 후기는 이 기기에서 본인이 쓴 것만 본인에게 보여 준다(다른 사람에게 공개하거나 별점 평균을 만들지 않는다).
 *
 *   #trip  내 여행 (예약 요청 목록 · 찜 목록)
 */

const TRIP_KEY = "trip_v1";
const TRIP_CATS = ["medical", "beauty", "healing", "wellness"];
const TRIP_CAT_ICON = { medical: "✚", beauty: "✿", healing: "✦", wellness: "❂" };
const TRIP_CONTACTS = ["wechat", "whatsapp", "email"];

const TRIP_TEXT = {
  ko: {
    nav: "내 여행",
    book: "예약 요청하기",
    book_demo: "시연 · 실제 예약·결제 없음",
    dlg_title: "예약 요청",
    start: "시작 날짜",
    people: "인원",
    people_n: "{n}명",
    minus: "인원 줄이기", plus: "인원 늘리기",
    contact: "연락받을 방법",
    contact_wechat: "위챗", contact_whatsapp: "왓츠앱", contact_email: "이메일",
    contact_note: "연락처는 받지 않아요. 시연에서는 고른 방법만 저장돼요.",
    period: "기간",
    total: "예상 금액",
    total_note: "1인 금액 × 인원 · 시연용 가상 가격",
    medical_confirm: "의료 일정은 병원과 직접 상담해 확정해야 해요. 이 요청은 병원 예약이 아닙니다.",
    send: "요청 보내기",
    cancel: "닫기",
    sent_title: "예약 요청을 저장했어요",
    sent_desc: "요청 번호 {id} · 시연판이라 업체에 실제로 전달되지는 않아요.",
    go_trip: "내 여행에서 보기",
    eyebrow: "내 여행",
    title: "나의 제주 회복 여행",
    desc: "예약 요청과 찜한 패키지를 모아 봤어요. 이 기기 브라우저에만 저장돼요(시연).",
    empty_title: "아직 담긴 여행이 없어요",
    empty_desc: "패키지를 둘러보거나, 1분 무드 체크로 나에게 맞는 코스를 찾아보세요.",
    to_packages: "업체·패키지 둘러보기",
    to_mood: "1분 무드 체크",
    sec_bookings: "예약 요청",
    sec_favs: "찜한 패키지",
    status_requested: "요청됨",
    status_cancelled: "취소됨",
    status_done: "여행 완료",
    req_no: "요청 번호",
    progress: "체험 {a}/{b} 완료",
    mark_done: "체험 완료로 표시",
    marked: "완료",
    done_hint: "다녀온 체험을 눌러 도장을 모아 보세요 (시연).",
    stamps: "모은 도장",
    view_plan: "일정 보기",
    hide_plan: "일정 접기",
    cancel_req: "요청 취소",
    cancel_confirm: "이 예약 요청을 취소할까요?",
    remove: "목록에서 지우기",
    cert_eyebrow: "제주 복합 회복 여행 인증",
    cert_title: "{name}의 여행을 마쳤어요",
    cert_sub: "{a}부터 {b}까지 · {n}가지 체험",
    cert_kinds: "함께한 여행",
    cert_save: "인증 카드 이미지로 저장",
    cert_saved: "이미지를 저장했어요",
    cert_note: "시연용 인증 카드 · 공식 인증서가 아닙니다",
    traveler: "여행자",
    review: "후기 남기기",
    review_edit: "후기 고치기",
    review_title: "내 후기",
    review_private: "이 기기에만 저장 · 다른 사람에게 공개되지 않아요",
    review_stars: "만족도",
    star_n: "{n}점",
    review_ph: "어떤 점이 좋았나요? 회복하는 동안 편했나요? (200자까지)",
    review_save: "후기 저장",
    review_delete: "후기 지우기",
    review_saved: "후기를 저장했어요",
    from_rec: "AI 추천 코스",
    day_n: "{n}일차",
  },
  "zh-CN": {
    nav: "我的行程",
    book: "提交预约申请",
    book_demo: "演示 · 不会真实预约或付款",
    dlg_title: "预约申请",
    start: "开始日期",
    people: "人数",
    people_n: "{n}人",
    minus: "减少人数", plus: "增加人数",
    contact: "联系方式",
    contact_wechat: "微信", contact_whatsapp: "WhatsApp", contact_email: "邮箱",
    contact_note: "不收集联系方式。演示中只保存你选择的方式。",
    period: "日期",
    total: "预计金额",
    total_note: "单人金额 × 人数 · 演示用虚拟价格",
    medical_confirm: "医疗日程须直接与医院咨询确认。此申请不是医院预约。",
    send: "提交申请",
    cancel: "关闭",
    sent_title: "已保存预约申请",
    sent_desc: "申请编号 {id} · 演示版不会真正发送给商家。",
    go_trip: "在我的行程中查看",
    eyebrow: "我的行程",
    title: "我的济州休养之旅",
    desc: "汇集了预约申请和收藏的套餐。仅保存在本设备浏览器中（演示）。",
    empty_title: "还没有行程",
    empty_desc: "看看套餐，或用 1 分钟心情测试找到适合你的路线。",
    to_packages: "浏览商家与套餐",
    to_mood: "1 分钟心情测试",
    sec_bookings: "预约申请",
    sec_favs: "收藏的套餐",
    status_requested: "已申请",
    status_cancelled: "已取消",
    status_done: "旅程完成",
    req_no: "申请编号",
    progress: "已完成体验 {a}/{b}",
    mark_done: "标记为已体验",
    marked: "已完成",
    done_hint: "点一点去过的体验，集齐印章吧（演示）。",
    stamps: "已集印章",
    view_plan: "查看日程",
    hide_plan: "收起日程",
    cancel_req: "取消申请",
    cancel_confirm: "要取消这个预约申请吗？",
    remove: "从列表删除",
    cert_eyebrow: "济州复合休养旅行认证",
    cert_title: "完成了{name}的旅程",
    cert_sub: "{a} 至 {b} · {n} 项体验",
    cert_kinds: "体验类型",
    cert_save: "保存认证卡图片",
    cert_saved: "图片已保存",
    cert_note: "演示用认证卡 · 并非官方证书",
    traveler: "旅行者",
    review: "写评价",
    review_edit: "修改评价",
    review_title: "我的评价",
    review_private: "仅保存在本设备 · 不会公开给他人",
    review_stars: "满意度",
    star_n: "{n}分",
    review_ph: "哪些地方让你满意？恢复期间感觉舒适吗？（最多 200 字）",
    review_save: "保存评价",
    review_delete: "删除评价",
    review_saved: "评价已保存",
    from_rec: "AI 推荐路线",
    day_n: "第{n}天",
  },
  en: {
    nav: "My trip",
    book: "Request booking",
    book_demo: "Demo · no real booking or payment",
    dlg_title: "Booking request",
    start: "Start date",
    people: "Travelers",
    people_n: "{n}",
    minus: "Fewer travelers", plus: "More travelers",
    contact: "How to reach you",
    contact_wechat: "WeChat", contact_whatsapp: "WhatsApp", contact_email: "Email",
    contact_note: "We don't ask for contact details. The demo only saves the method you pick.",
    period: "Dates",
    total: "Estimated total",
    total_note: "Price per person × travelers · demo prices",
    medical_confirm: "Medical schedules must be confirmed directly with the clinic. This request is not a clinic booking.",
    send: "Send request",
    cancel: "Close",
    sent_title: "Booking request saved",
    sent_desc: "Request {id} · this demo doesn't actually send it to the business.",
    go_trip: "See it in My trip",
    eyebrow: "My trip",
    title: "My Jeju recovery trip",
    desc: "Your booking requests and saved packages, kept only in this browser (demo).",
    empty_title: "Nothing here yet",
    empty_desc: "Browse packages, or take the 1-minute mood check to find a course that suits you.",
    to_packages: "Browse packages",
    to_mood: "1-minute mood check",
    sec_bookings: "Booking requests",
    sec_favs: "Saved packages",
    status_requested: "Requested",
    status_cancelled: "Cancelled",
    status_done: "Completed",
    req_no: "Request",
    progress: "{a} of {b} done",
    mark_done: "Mark as done",
    marked: "Done",
    done_hint: "Tap the experiences you've done to collect stamps (demo).",
    stamps: "Stamps",
    view_plan: "Show schedule",
    hide_plan: "Hide schedule",
    cancel_req: "Cancel request",
    cancel_confirm: "Cancel this booking request?",
    remove: "Remove from list",
    cert_eyebrow: "Jeju recovery journey certificate",
    cert_title: "You finished {name}",
    cert_sub: "{a} – {b} · {n} experiences",
    cert_kinds: "What you did",
    cert_save: "Save card as image",
    cert_saved: "Image saved",
    cert_note: "Demo card · not an official certificate",
    traveler: "Traveler",
    review: "Write a review",
    review_edit: "Edit review",
    review_title: "My review",
    review_private: "Saved on this device only · never shown to others",
    review_stars: "Rating",
    star_n: "{n} stars",
    review_ph: "What did you like? Was recovery comfortable? (up to 200 characters)",
    review_save: "Save review",
    review_delete: "Delete review",
    review_saved: "Review saved",
    from_rec: "AI course",
    day_n: "Day {n}",
  },
};

function tt(lang, key, vars) {
  let s = (TRIP_TEXT[lang] && TRIP_TEXT[lang][key]) || TRIP_TEXT.en[key] || "";
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(v);
  return s;
}

// ---------- 저장 ----------

function tripLoad() {
  try {
    const d = JSON.parse(localStorage.getItem(TRIP_KEY) || "{}");
    return { bookings: Array.isArray(d.bookings) ? d.bookings : [], reviews: d.reviews || {} };
  } catch { return { bookings: [], reviews: {} }; }
}
function tripSave(d) { localStorage.setItem(TRIP_KEY, JSON.stringify(d)); }
function tripActiveCount() { return tripLoad().bookings.filter((b) => b.status === "requested" && b.done.length < b.plan.items.length).length; }

function tripNewId() {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 5; i++) s += abc[Math.floor(Math.random() * abc.length)];
  return `JW-${s}`;
}

// 날짜: "2026-12-24" 형식 문자열로 다룬다 (시간대 영향 없이)
function tripISO(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
function tripAddDays(iso, n) { const [y, m, d] = iso.split("-").map(Number); return tripISO(new Date(y, m - 1, d + n)); }
function tripDate(iso, lang) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(lang === "zh-CN" ? "zh-CN" : lang === "en" ? "en-US" : "ko-KR",
    { month: "short", day: "numeric", weekday: "short" });
}

// 패키지·AI 추천 코스를 같은 모양으로 바꾼다 (화면에 다시 그릴 때 서버 없이도 보이게 필요한 것만 저장)
function tripPlanFrom(src, kind = "package") {
  return {
    kind, id: src.id || null, theme: src.theme, days: src.days, total: src.total_price_krw,
    title: src.title, image: (src.images || [])[0] || null,
    items: (src.items || []).map((i) => ({
      day: i.day, name: i.program.name, biz: i.business_name, biz_id: i.business_id,
      cat: i.business_category, price: i.program.price_krw, step: i.program.step || "",
    })),
  };
}

// ---------- 작은 안내 띠 (저장·완료 알림) ----------

function tripToast(text) {
  let box = document.querySelector(".trip-toast");
  if (!box) { box = el("div", { class: "trip-toast", role: "status", "aria-live": "polite" }); document.body.append(box); }
  box.textContent = text;
  box.classList.remove("show");
  void box.offsetWidth;
  box.classList.add("show");
  clearTimeout(box._t);
  box._t = setTimeout(() => box.classList.remove("show"), 2600);
}

// ---------- 머리글 "내 여행" ----------

function tripHeader(lang, route) {
  const right = document.querySelector(".top-right");
  if (!right) return;
  let link = right.querySelector(".trip-link");
  if (!link) {
    link = el("a", { class: "trip-link", href: "#trip" },
      el("span", { class: "trip-link-icon", "aria-hidden": "true", text: "✈" }),
      el("span", { class: "trip-link-text" }),
      el("span", { class: "trip-count", "aria-hidden": "true" }));
    right.prepend(link);
  }
  const n = tripActiveCount();
  link.hidden = route.audience === "partner";
  link.querySelector(".trip-link-text").textContent = tt(lang, "nav");
  link.lang = lang;
  const count = link.querySelector(".trip-count");
  count.textContent = n ? String(n) : "";
  count.hidden = !n;
  link.setAttribute("aria-label", n ? `${tt(lang, "nav")} (${n})` : tt(lang, "nav"));
  const on = location.hash.startsWith("#trip");
  link.classList.toggle("active", on);
  if (on) link.setAttribute("aria-current", "page"); else link.removeAttribute("aria-current");

  // 휴대폰: 머리글이 좁아서 아래 탭 줄에 다섯 번째 칸으로 넣는다 (PC에서는 CSS로 숨김)
  const bar = document.querySelector(".tabbar");
  if (!bar) return;
  let tab = bar.querySelector(".tab-trip");
  if (!tab) {
    tab = el("a", { class: "tab-trip", href: "#trip" },
      el("span", { class: "tab-icon", "aria-hidden": "true", text: "✈" }),
      el("span", { class: "tab-trip-text" }),
      el("span", { class: "trip-count", "aria-hidden": "true" }));
    bar.append(tab);
  }
  tab.querySelector(".tab-trip-text").textContent = tt(lang, "nav");
  tab.lang = lang;
  const tc = tab.querySelector(".trip-count");
  tc.textContent = n ? String(n) : ""; tc.hidden = !n;
  tab.setAttribute("aria-label", link.getAttribute("aria-label"));
  tab.classList.toggle("active", on);
  if (on) tab.setAttribute("aria-current", "page"); else tab.removeAttribute("aria-current");
}

// ---------- 예약 요청 ----------

function tripBookButton(src, lang, kind = "package") {
  return el("div", { class: "trip-book" },
    el("button", { type: "button", class: "btn-accent trip-book-btn", text: tt(lang, "book"),
      onclick: (e) => openBookDialog(tripPlanFrom(src, kind), lang, e.currentTarget) }),
    el("span", { class: "hint", text: tt(lang, "book_demo") }));
}

function openBookDialog(plan, lang, opener) {
  const T = (k, v) => tt(lang, k, v);
  const today = tripISO(new Date());
  const st = { start: tripAddDays(today, 7), people: 1, contact: "wechat", sent: null };
  const hasMedical = plan.items.some((i) => i.cat === "medical");

  const back = el("div", { class: "trip-modal", role: "presentation" });
  const panel = el("div", { class: "trip-panel", role: "dialog", "aria-modal": "true", "aria-labelledby": "trip-dlg-title", lang });
  back.append(panel);

  const close = () => {
    back.classList.add("closing");
    document.removeEventListener("keydown", onKey);
    setTimeout(() => back.remove(), REDUCED_MOTION ? 0 : 180);
    document.body.classList.remove("trip-lock");
    if (opener && document.contains(opener)) opener.focus();
  };
  const onKey = (e) => {
    if (e.key === "Escape") close();
    if (e.key === "Tab") { // 대화 상자 안에서만 초점이 돈다
      const f = [...panel.querySelectorAll("button, input, a[href], textarea")].filter((n) => !n.disabled && n.offsetParent);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  };
  back.addEventListener("click", (e) => { if (e.target === back) close(); });
  document.addEventListener("keydown", onKey);
  window.addEventListener("hashchange", () => { if (document.contains(back)) close(); }, { once: true }); // 다른 화면으로 가면 닫는다

  const draw = () => {
    if (st.sent) {
      panel.replaceChildren(
        el("div", { class: "trip-sent" },
          el("span", { class: "trip-sent-mark", "aria-hidden": "true", text: "✓" }),
          el("h2", { id: "trip-dlg-title", text: T("sent_title") }),
          el("p", { class: "desc", text: T("sent_desc", { id: st.sent }) }),
          el("div", { class: "trip-actions" },
            el("button", { type: "button", class: "btn-ghost", text: T("cancel"), onclick: close }),
            el("a", { class: "btn-accent", href: "#trip", text: T("go_trip"), onclick: () => close() }))));
      panel.querySelector(".btn-accent").focus();
      return;
    }
    const end = tripAddDays(st.start, Math.max(plan.days, 1) - 1);
    const dateIn = el("input", { type: "date", id: "trip-start", min: tripAddDays(today, 1), value: st.start, required: true });
    dateIn.addEventListener("change", () => { if (dateIn.value && dateIn.value >= dateIn.min) { st.start = dateIn.value; draw(); panel.querySelector("#trip-start").focus(); } });
    const stepBtn = (d, label) => el("button", { type: "button", class: "trip-step", "aria-label": T(label),
      disabled: (d < 0 && st.people <= 1) || (d > 0 && st.people >= 6),
      text: d < 0 ? "−" : "+", onclick: () => { st.people += d; draw(); panel.querySelector(`.trip-step[aria-label="${T(label)}"]`)?.focus(); } });

    panel.replaceChildren(...[
      el("div", { class: "trip-panel-head" },
        el("div", {},
          el("p", { class: "eyebrow", text: T("dlg_title") }),
          el("h2", { id: "trip-dlg-title", text: pick(plan.title, lang) })),
        el("button", { type: "button", class: "trip-x", "aria-label": T("cancel"), text: "×", onclick: close })),
      el("div", { class: "trip-form" },
        el("div", { class: "trip-field" }, el("label", { for: "trip-start", text: T("start") }), dateIn),
        el("div", { class: "trip-field" },
          el("span", { class: "trip-label", id: "trip-people-l", text: T("people") }),
          el("div", { class: "trip-stepper", role: "group", "aria-labelledby": "trip-people-l" },
            stepBtn(-1, "minus"), el("output", { "aria-live": "polite", text: T("people_n", { n: st.people }) }), stepBtn(1, "plus"))),
        el("div", { class: "trip-field wide" },
          el("span", { class: "trip-label", id: "trip-contact-l", text: T("contact") }),
          el("div", { class: "chips trip-contacts", role: "group", "aria-labelledby": "trip-contact-l" },
            TRIP_CONTACTS.map((c) => el("button", { type: "button", class: "chip", "aria-pressed": String(st.contact === c),
              text: T(`contact_${c}`), onclick: () => { st.contact = c; draw(); panel.querySelector(".trip-contacts [aria-pressed=true]").focus(); } }))),
          el("p", { class: "hint", text: T("contact_note") }))),
      el("dl", { class: "trip-summary" },
        el("div", {}, el("dt", { text: T("period") }), el("dd", { text: `${tripDate(st.start, lang)} – ${tripDate(end, lang)}` })),
        el("div", {}, el("dt", { text: T("total") }),
          el("dd", {}, el("strong", { text: won(plan.total * st.people, lang) }), el("small", { text: T("total_note") })))),
      hasMedical ? el("p", { class: "note medical", text: T("medical_confirm") }) : null,
      el("div", { class: "trip-actions" },
        el("button", { type: "button", class: "btn-ghost", text: T("cancel"), onclick: close }),
        el("button", { type: "button", class: "btn-accent", text: T("send"), onclick: () => {
          const d = tripLoad();
          const id = tripNewId();
          d.bookings.unshift({ id, plan, start: st.start, people: st.people, contact: st.contact, status: "requested",
            created: Date.now(), done: [], char: (typeof moodState !== "undefined" && moodState.result) ? moodState.result.char : null });
          tripSave(d);
          st.sent = id;
          tripHeader(lang, { audience: "visitor" });
          draw();
        } })),
    ].filter(Boolean));
  };

  document.body.append(back);
  document.body.classList.add("trip-lock");
  draw();
  requestAnimationFrame(() => (panel.querySelector("#trip-start") || panel).focus());
}

// ---------- 내 여행 화면 ----------

const tripOpen = new Set(); // 일정을 펼친 예약 요청

async function renderTrip(lang) {
  const T = (k, v) => tt(lang, k, v);
  const d = tripLoad();
  let favPkgs = [];
  try { favPkgs = (await api("/api/packages")).filter((p) => favs.has(p.id)); } catch {}

  const head = el("section", { class: "trip-head" },
    el("p", { class: "eyebrow", text: T("eyebrow") }),
    el("h1", { text: T("title") }),
    el("p", { class: "desc", text: T("desc") }));

  if (!d.bookings.length && !favPkgs.length) {
    return [head, el("div", { class: "card trip-empty" },
      el("span", { class: "trip-empty-icon", "aria-hidden": "true", text: "✈" }),
      el("h2", { text: T("empty_title") }),
      el("p", { class: "desc", text: T("empty_desc") }),
      el("div", { class: "trip-actions center" },
        el("a", { class: "btn-ghost", href: "#packages", text: T("to_packages") }),
        el("button", { type: "button", class: "btn-accent", text: T("to_mood"),
          onclick: () => (typeof openMoodPopup === "function" ? openMoodPopup() : (location.hash = "#mood")) })))];
  }

  const out = [head];
  if (d.bookings.length) {
    out.push(el("h2", { class: "trip-sec", text: T("sec_bookings") }),
      el("div", { class: "trip-list" }, d.bookings.map((b) => tripCard(b, d, lang))));
  }
  if (favPkgs.length) {
    out.push(el("h2", { class: "trip-sec", text: T("sec_favs") }),
      el("div", { class: "grid grid-3 trip-favs" }, favPkgs.map((p) => packageCard(p, lang))));
  }
  return out;
}

function tripUpdate(fn) { const d = tripLoad(); fn(d); tripSave(d); render(); }

function tripCard(b, d, lang) {
  const T = (k, v) => tt(lang, k, v);
  const p = b.plan;
  const total = p.items.length;
  const doneSet = new Set(b.done);
  const doneN = doneSet.size;
  const cancelled = b.status === "cancelled";
  const end = tripAddDays(b.start, Math.max(p.days, 1) - 1);
  const open = tripOpen.has(b.id);
  const finished = !cancelled && total > 0 && doneN === total;
  const doneCats = new Set(p.items.filter((_, k) => doneSet.has(k)).map((i) => i.cat));
  const charId = b.char || (typeof moodState !== "undefined" && moodState.result ? moodState.result.char : null);
  const charColor = charId && typeof MOOD_CHARS !== "undefined" && MOOD_CHARS[charId] ? MOOD_CHARS[charId].color : "var(--color-primary)";

  const card = el("article", { class: `card trip-card theme-${p.theme}${cancelled ? " is-cancelled" : ""}`, style: `--char:${charColor}` });

  const thumb = p.image ? el("img", { class: "trip-thumb", src: p.image, alt: "", loading: "lazy" })
    : el("div", { class: `trip-thumb theme-${p.theme}`, "aria-hidden": "true" });

  card.append(
    el("div", { class: "trip-top" },
      thumb,
      el("div", { class: "trip-main" },
        el("div", { class: "card-top" },
          el("span", { class: `badge trip-status ${finished ? "done" : b.status}`, text: T(finished ? "status_done" : `status_${b.status}`) }),
          el("span", { class: `badge theme-badge theme-${p.theme}`, text: t(lang, `theme_${p.theme}`) }),
          p.kind === "course" ? el("span", { class: "badge muted", text: T("from_rec") }) : null),
        el("h3", {}, p.kind === "package" && p.id ? el("a", { href: `#package/${p.id}`, text: pick(p.title, lang) }) : pick(p.title, lang)),
        el("p", { class: "trip-meta" },
          el("span", { text: `${tripDate(b.start, lang)} – ${tripDate(end, lang)}` }),
          el("span", { text: T("people_n", { n: b.people }) }),
          el("span", { text: T(`contact_${b.contact}`) }),
          el("strong", { text: won(p.total * b.people, lang) })),
        el("p", { class: "trip-id", text: `${T("req_no")} ${b.id}` }))),
  );

  if (!cancelled && total) {
    card.append(el("div", { class: "trip-progress" },
      el("div", { class: "trip-progress-top" },
        el("span", { text: T("progress", { a: doneN, b: total }) }),
        el("span", { class: "trip-stamps", "aria-label": T("stamps") },
          TRIP_CATS.filter((c) => p.items.some((i) => i.cat === c)).map((c) =>
            el("span", { class: `trip-stamp theme-${c}${doneCats.has(c) ? " on" : ""}`, title: t(lang, `cat_${c}`),
              "aria-label": `${t(lang, `cat_${c}`)}${doneCats.has(c) ? ` · ${T("marked")}` : ""}`, text: TRIP_CAT_ICON[c] })))),
      el("div", { class: "trip-bar", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": String(total), "aria-valuenow": String(doneN), "aria-label": T("progress", { a: doneN, b: total }) },
        el("span", { style: `width:${Math.round(doneN / total * 100)}%` }))));
  }

  if (open && !cancelled) {
    const byDay = new Map();
    p.items.forEach((it, k) => byDay.set(it.day, [...(byDay.get(it.day) || []), { ...it, k }]));
    card.append(el("p", { class: "hint", text: T("done_hint") }),
      el("ol", { class: "trip-plan" }, [...byDay.entries()].sort((a, c) => a[0] - c[0]).map(([day, its]) =>
        el("li", {},
          el("span", { class: "trip-day", text: T("day_n", { n: day }) }),
          el("div", { class: "trip-items" }, its.map((it) => {
            const on = doneSet.has(it.k);
            return el("button", { type: "button", class: `trip-item${on ? " on" : ""}`, "aria-pressed": String(on),
              onclick: () => tripUpdate((dd) => {
                const bb = dd.bookings.find((x) => x.id === b.id);
                const s = new Set(bb.done);
                s.has(it.k) ? s.delete(it.k) : s.add(it.k);
                bb.done = [...s];
                tripOpen.add(b.id);
              }) },
              el("span", { class: "trip-check", "aria-hidden": "true", text: on ? "✓" : "" }),
              el("span", { class: "trip-item-text" },
                el("strong", { text: pick(it.name, lang) }),
                el("small", { text: `${pick(it.biz, lang)} · ${t(lang, `cat_${it.cat}`)}` })),
              el("span", { class: "trip-item-state", text: on ? T("marked") : T("mark_done") }));
          }))))));
  }

  if (finished) card.append(...[tripCert(b, lang, charId), tripReview(b, d, lang)].filter(Boolean));
  const hasReviewUI = finished && (d.reviews[b.id] || tripOpen.has(`${b.id}:review`));

  card.append(el("div", { class: "trip-actions" },
    finished && !hasReviewUI ? el("button", { type: "button", class: "btn-accent", text: T("review"),
      onclick: () => { tripOpen.add(`${b.id}:review`); render(); } }) : null,
    !cancelled ? el("button", { type: "button", class: "btn-ghost", "aria-expanded": String(open),
      text: open ? T("hide_plan") : T("view_plan"),
      onclick: () => { open ? tripOpen.delete(b.id) : tripOpen.add(b.id); render(); } }) : null,
    !cancelled && !finished ? el("button", { type: "button", class: "btn-ghost danger", text: T("cancel_req"),
      onclick: () => { if (confirm(T("cancel_confirm"))) tripUpdate((dd) => { dd.bookings.find((x) => x.id === b.id).status = "cancelled"; }); } }) : null,
    cancelled ? el("button", { type: "button", class: "btn-ghost", text: T("remove"),
      onclick: () => tripUpdate((dd) => { dd.bookings = dd.bookings.filter((x) => x.id !== b.id); delete dd.reviews[b.id]; }) }) : null));
  return card;
}

// ---------- 인증 카드 ----------

function tripCharName(charId, lang) {
  return charId && typeof mt === "function" ? mt(lang, `name_${charId}`) : tt(lang, "traveler");
}

function tripCert(b, lang, charId) {
  const T = (k, v) => tt(lang, k, v);
  const p = b.plan;
  const cats = TRIP_CATS.filter((c) => p.items.some((i) => i.cat === c));
  const end = tripAddDays(b.start, Math.max(p.days, 1) - 1);
  const emblem = charId && typeof MOOD_CHARS !== "undefined" && MOOD_CHARS[charId] ? MOOD_CHARS[charId].emblem : "🌿";
  return el("section", { class: "trip-cert", "aria-label": T("cert_eyebrow") },
    el("div", { class: "trip-cert-art", "aria-hidden": "true" }, el("span", { text: emblem })),
    el("div", { class: "trip-cert-body" },
      el("p", { class: "eyebrow", text: T("cert_eyebrow") }),
      el("h3", { text: T("cert_title", { name: pick(p.title, lang) }) }),
      el("p", { class: "trip-cert-sub", text: `${tripCharName(charId, lang)} · ${T("cert_sub", { a: tripDate(b.start, lang), b: tripDate(end, lang), n: p.items.length })}` }),
      el("div", { class: "trip-cert-kinds" }, cats.map((c) => el("span", { class: `badge theme-badge theme-${c}`, text: `${TRIP_CAT_ICON[c]} ${t(lang, `cat_${c}`)}` }))),
      el("p", { class: "trip-cert-no", text: `No. ${b.id} · ${T("cert_note")}` }),
      el("button", { type: "button", class: "btn-ghost", text: T("cert_save"), onclick: () => tripCertImage(b, lang, charId) })));
}

// 인증 카드를 PNG로 그려 내려받기 (서버 없이 캔버스로)
async function tripCertImage(b, lang, charId) {
  const T = (k, v) => tt(lang, k, v);
  const p = b.plan;
  const W = 1080, H = 1350, c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d");
  const color = charId && typeof MOOD_CHARS !== "undefined" && MOOD_CHARS[charId] ? MOOD_CHARS[charId].color : "#237a4f";
  const emblem = charId && typeof MOOD_CHARS !== "undefined" && MOOD_CHARS[charId] ? MOOD_CHARS[charId].emblem : "🌿";
  const font = lang === "zh-CN" ? "'Noto Sans SC', sans-serif" : "'Noto Sans KR', sans-serif";
  try { await document.fonts.ready; } catch {}

  const grad = g.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, color); grad.addColorStop(1, "#185a3a");
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  g.fillStyle = "#fff"; rr(72, 72, W - 144, H - 144, 36); g.fill();

  g.textAlign = "center";
  g.fillStyle = color; g.beginPath(); g.arc(W / 2, 330, 150, 0, Math.PI * 2); g.fill();
  g.font = `150px ${font}`; g.textBaseline = "middle"; g.fillText(emblem, W / 2, 340);
  g.textBaseline = "alphabetic";
  g.fillStyle = "#237a4f"; g.font = `700 30px ${font}`; g.fillText(T("cert_eyebrow"), W / 2, 570);
  g.fillStyle = "#1c2420"; g.font = `700 52px ${font}`;
  // 긴 글은 낱말 단위로 줄바꿈 (중국어는 글자 단위)
  const wrap = (text, maxW) => {
    const parts = lang === "zh-CN" ? [...text] : text.split(/(\s+)/);
    const out = []; let line = "";
    for (const w of parts) {
      if (line && g.measureText(line + w).width > maxW) { out.push(line.trim()); line = w.trimStart(); } else line += w;
    }
    if (line.trim()) out.push(line.trim());
    return out;
  };
  const lines = wrap(T("cert_title", { name: pick(p.title, lang) }), W - 260);
  lines.slice(0, 3).forEach((ln, k) => g.fillText(ln, W / 2, 660 + k * 68));
  const y0 = 660 + Math.min(lines.length, 3) * 68 + 20;
  g.fillStyle = "#56605a"; g.font = `400 30px ${font}`;
  g.fillText(`${tripCharName(charId, lang)} · ${T("cert_sub", { a: tripDate(b.start, lang), b: tripDate(tripAddDays(b.start, p.days - 1), lang), n: p.items.length })}`, W / 2, y0);
  const cats = TRIP_CATS.filter((cc) => p.items.some((i) => i.cat === cc));
  const chipW = 190, gap = 20, startX = W / 2 - (cats.length * chipW + (cats.length - 1) * gap) / 2;
  cats.forEach((cc, k) => {
    const x = startX + k * (chipW + gap);
    g.fillStyle = "#e6f2eb"; rr(x, y0 + 50, chipW, 64, 32); g.fill();
    g.fillStyle = "#185a3a"; g.font = `700 28px ${font}`; g.fillText(`${TRIP_CAT_ICON[cc]} ${t(lang, `cat_${cc}`)}`, x + chipW / 2, y0 + 92);
  });
  // 내가 쓴 후기가 있으면 카드에 함께 (이 기기에서 만든 이미지에만 들어간다)
  const rv = tripLoad().reviews[b.id];
  if (rv) {
    g.fillStyle = "#d9902f"; g.font = `400 40px ${font}`;
    g.fillText("★".repeat(rv.stars) + "☆".repeat(5 - rv.stars), W / 2, y0 + 200);
    if (rv.text) {
      g.fillStyle = "#1c2420"; g.font = `400 30px ${font}`;
      wrap(`“${rv.text}”`, W - 300).slice(0, 4).forEach((ln, k) => g.fillText(ln, W / 2, y0 + 260 + k * 46));
    }
  }
  g.fillStyle = "#56605a"; g.font = `400 24px ${font}`;
  g.fillText(`No. ${b.id} · ${T("cert_note")}`, W / 2, H - 170);
  g.fillStyle = "#1c2420"; g.font = `700 30px ${font}`; g.fillText("제주 웰니스 AX · Jeju Wellness AX", W / 2, H - 120);

  const a = el("a", { href: c.toDataURL("image/png"), download: `jeju-wellness-${b.id}.png` });
  document.body.append(a); a.click(); a.remove();
  tripToast(T("cert_saved"));
}

// ---------- 내 후기 (이 기기에만) ----------

function tripReview(b, d, lang) {
  const T = (k, v) => tt(lang, k, v);
  const saved = d.reviews[b.id];
  const editing = tripOpen.has(`${b.id}:review`) || false;

  if (saved && !editing) {
    return el("section", { class: "trip-review" },
      el("div", { class: "trip-review-head" },
        el("h4", { text: T("review_title") }),
        el("span", { class: "trip-stars", "aria-label": T("star_n", { n: saved.stars }), text: "★".repeat(saved.stars) + "☆".repeat(5 - saved.stars) })),
      el("p", { text: saved.text }),
      el("p", { class: "hint", text: T("review_private") }),
      el("div", { class: "trip-actions" },
        el("button", { type: "button", class: "btn-ghost", text: T("review_edit"), onclick: () => { tripOpen.add(`${b.id}:review`); render(); } }),
        el("button", { type: "button", class: "btn-ghost danger", text: T("review_delete"),
          onclick: () => tripUpdate((dd) => { delete dd.reviews[b.id]; }) })));
  }
  if (!editing) return null;

  let stars = saved ? saved.stars : 5;
  const area = el("textarea", { id: `rv-${b.id}`, maxlength: "200", rows: "3", placeholder: T("review_ph") });
  area.value = saved ? saved.text : "";
  const count = el("span", { class: "hint trip-count-chars", text: `${area.value.length}/200` });
  area.addEventListener("input", () => { count.textContent = `${area.value.length}/200`; });
  const starBox = el("div", { class: "trip-star-input", role: "radiogroup", "aria-label": T("review_stars") });
  const drawStars = () => starBox.replaceChildren(...[1, 2, 3, 4, 5].map((n) => el("button", {
    type: "button", role: "radio", "aria-checked": String(n === stars), "aria-label": T("star_n", { n }),
    class: n <= stars ? "on" : "", text: n <= stars ? "★" : "☆",
    onclick: () => { stars = n; drawStars(); starBox.querySelector(`[aria-checked=true]`).focus(); } })));
  drawStars();
  return el("section", { class: "trip-review editing" },
    el("h4", { text: T("review_title") }),
    starBox,
    el("label", { class: "sr-only", for: `rv-${b.id}`, text: T("review_ph") }),
    area, count,
    el("p", { class: "hint", text: T("review_private") }),
    el("div", { class: "trip-actions" },
      el("button", { type: "button", class: "btn-ghost", text: T("cancel"), onclick: () => { tripOpen.delete(`${b.id}:review`); render(); } }),
      el("button", { type: "button", class: "btn-accent", text: T("review_save"), onclick: () => {
        const text = area.value.trim().slice(0, 200);
        tripOpen.delete(`${b.id}:review`);
        tripUpdate((dd) => { dd.reviews[b.id] = { stars, text, at: Date.now() }; });
        tripToast(T("review_saved"));
      } })));
}
