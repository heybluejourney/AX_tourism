/*
 * 6단계 안내 화면 (방문객: 한국어·간체·영문 / 업체: 한국어)
 *   #account          S11 계정 방식 안내 (방문객)
 *   #entry            S12 입국·비자 안내 (방문객)
 *   #partner/account  S11 계정 방식 안내 (업체용 한국어, partner.js 에서 부른다)
 *
 * 입국·비자 정보는 자주 바뀌므로 모든 항목에 [확인 필요] 표시를 붙이고
 * 공식 사이트 링크로 안내한다. 이 플랫폼은 비자 대행·의료 상담을 하지 않는다.
 * 정리한 날짜: GUIDE_CHECKED (바뀌면 함께 고칠 것)
 */
const GUIDE_CHECKED = "2026-12-19";

// 공식 사이트 (모두 정부·공공기관 주소)
const OFFICIAL = {
  visa: "https://www.visa.go.kr",
  keta: "https://www.k-eta.go.kr",
  immigration: "https://www.immigration.go.kr",
  arrival: "https://www.e-arrivalcard.go.kr",
};

const GUIDE_TEXT = {
  "zh-CN": {
    verify: "待确认",
    unbuilt: "未实现（演示）",
    checked: `信息整理日期：${GUIDE_CHECKED}（演示用）`,
    official: "官方网站",
    acc_eyebrow: "账户说明",
    acc_title: "无需注册，直接浏览和获取推荐",
    acc_desc: "本演示平台不设游客账户。下面说明我们保存什么、不保存什么。",
    acc_cards: [
      ["游客：无需登录", "浏览商家与套餐、AI 推荐都不需要注册或登录。所选语言只保存在这台设备的浏览器里。"],
      ["我们不收集的信息", "不收集密码、健康状况、病史、证件号码和支付信息。推荐条件只用于当次计算，不会保存。"],
      ["预约与咨询", "演示版不提供预约、支付和账户内消息。如需咨询，请直接联系商家。"],
    ],
    acc_table_title: "账户方式一览",
    acc_rows: [
      ["游客", "无账户", "浏览·推荐即用即走，语言设置保存在浏览器"],
      ["合作商家", "无账户（入驻编号）", "入驻申请编号只保存在商家的浏览器中，用于继续填写"],
      ["小红书·大众点评账户连接", "未实现（演示）", "不连接外部账户、不索取密码；商家复制或导出内容后自行发布"],
      ["会员登录·预约记录", "未实现（演示）", "正式服务时再决定登录方式（例如邮箱或手机验证）"],
    ],
    acc_cols: ["对象", "方式", "说明"],
    acc_to_entry: "入境与签证说明 →",
    ent_eyebrow: "入境 · 签证",
    ent_title: "来济州前，请先在官方网站确认入境条件",
    ent_desc: "以下只是常见项目的整理。签证与入境政策经常变化，并且因国籍而不同，所有内容都需要在官方网站重新确认。",
    ent_warn: "本平台不代办签证，也不判断您是否符合条件。出发前请以韩国政府官方网站和韩国驻外使领馆的说明为准。",
    ent_items: [
      ["1. 先按国籍确认入境方式", "是否需要签证、可停留多久，取决于国籍和入境目的。请在韩国签证门户网站查询。", ["visa"]],
      ["2. 济州免签入境", "部分国家的国民直接飞抵济州时，可免签在济州停留一定期间（常见说明为最多 30 天），且只能在济州岛内活动。适用国家与条件请确认。", ["immigration", "visa"]],
      ["3. 电子旅行许可 K-ETA", "免签入境韩国的国家和地区，一般需在出发前申请 K-ETA。部分国家和地区的临时免除已公布至 2026 年 12 月 31 日，之后是否延长请确认。", ["keta"]],
      ["4. 医疗旅游签证", "在韩国接受诊疗时，可能需要医疗旅游签证（C-3-3，停留 90 天以内）或长期治疗签证（G-1-10）。同行照顾的家属也可另行申请。请向韩国驻外使领馆咨询。", ["visa"]],
      ["5. 团体游客的临时政策", "针对中国及部分东南亚国家团体游客的签证费减免等临时政策，期限和条件经常调整。", ["visa"]],
      ["6. 电子入境卡（e-Arrival Card）", "入境前可在线填写入境卡。请只使用官方网站，注意仿冒网站。", ["arrival"]],
    ],
    ent_stay_title: "本平台套餐的停留期间",
    ent_stay: "演示套餐按最长 30 天的停留设计。实际可停留期间以您的签证或免签条件为准。",
    ent_medical: "诊疗计划、术后恢复期和能否出行，请直接与医院确认。本平台不提供医疗建议。",
    ent_contact: "外国人综合咨询中心：在韩国拨打 1345，在海外拨打 +82-1345（多语言）。",
    ent_to_account: "← 账户说明",
    link_names: { visa: "韩国签证门户 Korea Visa Portal", keta: "K-ETA 电子旅行许可", immigration: "韩国出入境·外国人政策本部", arrival: "电子入境卡 e-Arrival Card" },
  },
  en: {
    verify: "To be verified",
    unbuilt: "Not built (demo)",
    checked: `Compiled on ${GUIDE_CHECKED} (demo)`,
    official: "Official sites",
    acc_eyebrow: "ACCOUNTS",
    acc_title: "No sign-up needed to browse or get picks",
    acc_desc: "This demo has no visitor accounts. Here is what we keep and what we don't.",
    acc_cards: [
      ["Visitors: no login", "Browsing partners and packages and getting AI picks need no sign-up or login. Your language choice is kept only in this browser."],
      ["What we never collect", "No passwords, health conditions, medical history, ID numbers or payment details. Pick conditions are used once to compute results and are not saved."],
      ["Booking and questions", "The demo has no booking, payment or in-app messages. Please contact the partner directly."],
    ],
    acc_table_title: "How accounts work",
    acc_rows: [
      ["Visitors", "No account", "Browse and get picks right away; language is saved in the browser"],
      ["Partners", "No account (application number)", "The application number is kept in the partner's browser so they can continue"],
      ["Xiaohongshu / Dianping linking", "Not built (demo)", "No outside accounts are linked and no passwords are asked; partners copy or export content and post it themselves"],
      ["Member login / booking history", "Not built (demo)", "A login method (e.g. email or phone check) will be decided for the real service"],
    ],
    acc_cols: ["Who", "Method", "Details"],
    acc_to_entry: "Entry & visa guide →",
    ent_eyebrow: "ENTRY · VISA",
    ent_title: "Before coming to Jeju, check entry rules on official sites",
    ent_desc: "This is only a summary of common items. Visa and entry rules change often and differ by nationality, so please confirm everything on the official sites.",
    ent_warn: "We do not process visas or decide whether you qualify. Before you travel, follow the Korean government's official sites and Korean embassies or consulates.",
    ent_items: [
      ["1. Check your entry route by nationality", "Whether you need a visa, and how long you may stay, depends on your nationality and purpose. Check the Korea Visa Portal.", ["visa"]],
      ["2. Jeju visa-free entry", "Nationals of some countries flying directly into Jeju may stay in Jeju without a visa for a set period (commonly described as up to 30 days), staying on Jeju Island only. Check eligible countries and conditions.", ["immigration", "visa"]],
      ["3. K-ETA travel authorization", "Visitors from visa-free countries generally need a K-ETA before departure. A temporary exemption for some countries and territories was announced until 31 December 2026; check whether it is extended.", ["keta"]],
      ["4. Medical tourism visas", "Treatment in Korea may require a medical tourism visa (C-3-3, stays up to 90 days) or a long-term treatment visa (G-1-10). Family members caring for the patient can apply separately. Ask a Korean embassy or consulate.", ["visa"]],
      ["5. Temporary rules for tour groups", "Temporary measures for group tourists from China and some Southeast Asian countries, such as visa fee waivers, change in period and conditions.", ["visa"]],
      ["6. e-Arrival Card", "You can fill in the arrival card online before entry. Use only the official site and beware of fake sites.", ["arrival"]],
    ],
    ent_stay_title: "Stay length for our packages",
    ent_stay: "Demo packages are designed for stays of up to 30 days. Your actual allowed stay follows your visa or visa-free conditions.",
    ent_medical: "Please confirm treatment plans, recovery time and fitness to travel directly with the hospital. We do not give medical advice.",
    ent_contact: "Immigration Contact Center: call 1345 in Korea or +82-1345 from abroad (multilingual).",
    ent_to_account: "← How accounts work",
    link_names: { visa: "Korea Visa Portal", keta: "K-ETA travel authorization", immigration: "Korea Immigration Service", arrival: "e-Arrival Card" },
  },
  // 방문객 화면을 한국어로 볼 때 (입점 업체가 외국인 방문객에게 어떻게 안내되는지 확인하는 용도)
  ko: {
    verify: "확인 필요",
    unbuilt: "미구현(시연)",
    checked: `정보 정리 날짜: ${GUIDE_CHECKED} (시연용)`,
    official: "공식 사이트",
    acc_eyebrow: "계정 방식 안내",
    acc_title: "가입 없이 바로 둘러보고 추천을 받아요",
    acc_desc: "이 시연 플랫폼에는 방문객 계정이 없습니다. 무엇을 저장하고 무엇을 저장하지 않는지 정리했습니다.",
    acc_cards: [
      ["방문객: 로그인 없음", "업체·패키지 둘러보기와 AI 추천 모두 가입이나 로그인이 필요 없어요. 고른 언어만 이 기기의 브라우저에 저장돼요."],
      ["받지 않는 정보", "비밀번호, 건강 상태, 병력, 신분증 번호, 결제 정보를 받지 않아요. 추천 조건은 그때 한 번 계산에만 쓰고 저장하지 않아요."],
      ["예약과 문의", "시연판에는 예약·결제·앱 안 메시지가 없어요. 문의는 업체에 직접 연락해 주세요."],
    ],
    acc_table_title: "계정 방식 한눈에 보기",
    acc_rows: [
      ["방문객", "계정 없음", "둘러보기·추천은 바로 사용, 언어 설정만 브라우저에 저장"],
      ["입점 업체", "계정 없음(신청 번호)", "신청 번호를 업체 브라우저에 저장해 이어서 작성"],
      ["샤오홍슈·따종디엔핑 계정 연결", "미구현(시연)", "외부 계정을 연결하거나 비밀번호를 묻지 않음, 업체가 문구를 복사·내보내 직접 게시"],
      ["회원 로그인·예약 기록", "미구현(시연)", "정식 서비스에서 로그인 방식(이메일·휴대폰 인증 등)을 정할 예정"],
    ],
    acc_cols: ["대상", "방식", "설명"],
    acc_to_entry: "입국·비자 안내 →",
    ent_eyebrow: "입국 · 비자",
    ent_title: "제주에 오기 전, 공식 사이트에서 입국 조건을 먼저 확인하세요",
    ent_desc: "아래는 자주 묻는 항목을 정리한 것일 뿐입니다. 비자·입국 제도는 자주 바뀌고 국적마다 다르므로, 모든 내용을 공식 사이트에서 다시 확인해야 합니다.",
    ent_warn: "이 플랫폼은 비자를 대행하지 않고, 조건에 맞는지도 판단하지 않습니다. 출발 전에는 대한민국 정부 공식 사이트와 재외 공관의 안내를 따르세요.",
    ent_items: [
      ["1. 국적별 입국 방법부터 확인", "비자가 필요한지, 얼마나 머물 수 있는지는 국적과 입국 목적에 따라 다릅니다. 대한민국 비자포털에서 확인하세요.", ["visa"]],
      ["2. 제주 무비자 입국", "일부 국가 국민은 제주로 직항 입국하면 비자 없이 일정 기간(흔히 최대 30일로 안내) 제주에 머물 수 있고, 제주도 안에서만 다닐 수 있습니다. 대상 국가와 조건을 확인하세요.", ["immigration", "visa"]],
      ["3. 전자여행허가 K-ETA", "무비자로 한국에 들어오는 국가·지역 방문객은 보통 출발 전에 K-ETA를 신청해야 합니다. 일부 국가·지역의 한시 면제는 2026년 12월 31일까지로 발표됐으며, 이후 연장 여부를 확인하세요.", ["keta"]],
      ["4. 의료관광 비자", "한국에서 진료를 받으려면 의료관광 비자(C-3-3, 90일 이내 체류)나 장기 치료 비자(G-1-10)가 필요할 수 있습니다. 간병하는 가족도 따로 신청할 수 있습니다. 재외 공관에 문의하세요.", ["visa"]],
      ["5. 단체 관광객 한시 정책", "중국과 일부 동남아 국가 단체 관광객 대상 비자 수수료 면제 등 한시 정책은 기간과 조건이 자주 바뀝니다.", ["visa"]],
      ["6. 전자입국신고서(e-Arrival Card)", "입국 전에 온라인으로 입국신고서를 쓸 수 있습니다. 공식 사이트만 이용하고 가짜 사이트를 조심하세요.", ["arrival"]],
    ],
    ent_stay_title: "이 플랫폼 패키지의 체류 기간",
    ent_stay: "시연 패키지는 최대 30일 체류를 기준으로 만들었습니다. 실제로 머물 수 있는 기간은 비자나 무비자 조건을 따릅니다.",
    ent_medical: "진료 계획, 회복 기간, 이동 가능 여부는 병원에 직접 확인하세요. 이 플랫폼은 의료 조언을 하지 않습니다.",
    ent_contact: "외국인종합안내센터: 국내에서는 1345, 해외에서는 +82-1345 (다국어).",
    ent_to_account: "← 계정 방식 안내",
    link_names: { visa: "대한민국 비자포털", keta: "K-ETA 전자여행허가", immigration: "법무부 출입국·외국인정책본부", arrival: "전자입국신고서 e-Arrival Card" },
  },
};

function gText(lang) {
  return GUIDE_TEXT[lang] || GUIDE_TEXT.en;
}

function verifyTag(g) {
  return el("span", { class: "badge verify", text: `[${g.verify}]` });
}

function officialLink(g, key) {
  return el("a", { class: "official-link", href: OFFICIAL[key], target: "_blank", rel: "noopener noreferrer" },
    el("span", { text: g.link_names[key] }),
    el("small", { text: OFFICIAL[key].replace("https://", "") }),
  );
}

function guideHero(eyebrow, title, desc) {
  return el("section", { class: "guide-hero" },
    el("p", { class: "eyebrow", text: eyebrow }),
    el("h1", { text: title }),
    el("p", { class: "desc", text: desc }),
  );
}

function accountTable(cols, rows, unbuiltLabel) {
  return el("div", { class: "table-wrap" },
    el("table", { class: "guide-table" },
      el("thead", {}, el("tr", {}, cols.map((c) => el("th", { text: c })))),
      el("tbody", {}, rows.map(([who, how, detail]) =>
        el("tr", {},
          el("th", { scope: "row", text: who }),
          el("td", {}, el("span", { class: `badge ${how === unbuiltLabel ? "unbuilt" : "muted"}`, text: how })),
          el("td", { text: detail }),
        ))),
    ),
  );
}

// S11 계정 방식 안내 (방문객)
async function renderAccount(lang) {
  const g = gText(lang);
  return [
    guideHero(g.acc_eyebrow, g.acc_title, g.acc_desc),
    el("div", { class: "grid grid-3" },
      g.acc_cards.map(([h, p]) => el("div", { class: "card" }, el("h3", { text: h }), el("p", { class: "card-desc", text: p }))),
    ),
    el("h2", { text: g.acc_table_title }),
    accountTable(g.acc_cols, g.acc_rows, g.unbuilt),
    el("div", { class: "guide-next" }, el("a", { class: "btn-ghost", href: "#entry", text: g.acc_to_entry })),
  ];
}

// S12 입국·비자 안내 (방문객)
async function renderEntry(lang) {
  const g = gText(lang);
  return [
    guideHero(g.ent_eyebrow, g.ent_title, g.ent_desc),
    el("div", { class: "guide-warn" }, verifyTag(g), el("p", { text: g.ent_warn })),
    el("div", { class: "guide-list" },
      g.ent_items.map(([h, p, links]) =>
        el("article", { class: "card guide-item" },
          el("div", { class: "card-top" }, verifyTag(g)),
          el("h3", { text: h }),
          el("p", { class: "card-desc", text: p }),
          el("div", { class: "official-links" }, links.map((k) => officialLink(g, k))),
        )),
    ),
    el("div", { class: "grid grid-3 guide-extra" },
      el("div", { class: "card" }, el("h3", { text: g.ent_stay_title }), el("p", { class: "card-desc", text: g.ent_stay })),
      el("div", { class: "card" }, el("p", { class: "note medical", text: g.ent_medical })),
      el("div", { class: "card" }, verifyTag(g), el("p", { class: "card-desc", text: g.ent_contact })),
    ),
    el("h2", { text: g.official }),
    el("div", { class: "official-links grid-links" }, Object.keys(OFFICIAL).map((k) => officialLink(g, k))),
    el("p", { class: "note", text: g.checked }),
    el("div", { class: "guide-next" }, el("a", { class: "btn-ghost", href: "#account", text: g.ent_to_account })),
  ];
}

// S11 계정 방식 안내 (업체용, 한국어)
function pAccountGuide() {
  const unbuilt = "미구현(시연)";
  return [
    el("p", { class: "eyebrow", text: "계정 방식 안내" }),
    el("h1", { text: "시연판은 계정 없이 신청 번호로 이어서 작성해요" }),
    el("p", { class: "desc", text: "사장님 계정, 외부 플랫폼 계정을 어떻게 다루는지 정리했습니다." }),
    el("div", { class: "grid grid-3" },
      [["신청 번호로 이어 하기", "자가진단을 마치면 신청 번호가 생기고, 이 브라우저에만 저장돼요. 다른 기기에서는 이어서 할 수 없어요."],
       ["비밀번호를 받지 않아요", "샤오홍슈·따종디엔핑 계정의 아이디·비밀번호를 묻지 않고, 외부 리뷰·별점도 가져오지 않아요."],
       ["게시는 사장님이 직접", "검토·승인한 문구를 복사하거나 TXT로 내보내 사장님 계정에 직접 올려요. 자동 게시는 하지 않아요."]]
        .map(([h, p]) => el("div", { class: "card" }, el("h3", { text: h }), el("p", { class: "card-desc", text: p }))),
    ),
    el("h2", { text: "계정 방식 한눈에 보기" }),
    accountTable(["대상", "방식", "설명"], [
      ["방문객", "계정 없음", "둘러보기·AI 추천은 로그인 없이 사용, 언어 설정만 브라우저에 저장"],
      ["입점 업체", "계정 없음(신청 번호)", "신청 번호를 브라우저에 저장해 이어서 작성"],
      ["샤오홍슈·따종디엔핑 연동", unbuilt, "외부 계정 연결·자동 게시 없음, 복사·내보내기만 제공"],
      ["업체 로그인·여러 담당자", unbuilt, "정식 서비스에서 로그인 방식(이메일·휴대폰 인증 등)을 정할 예정"],
    ], unbuilt),
    el("p", { class: "notice", text: "실제 업체 정보를 외부에 게시하려면 업체 동의가 필요합니다. 시연 데이터는 모두 가상입니다." }),
  ];
}
