/*
 * 화면 문구 모음.
 * - zh-CN, en : 방문객 화면(홈·2·3번 탭)용. 언어를 추가하려면 같은 키로 새 묶음을 넣는다.
 * - ko        : 4번 탭(업체 입점) 전용. 업체 화면은 한국어로만 보여 준다.
 */
const I18N = {
  "zh-CN": {
    brand: "济州康养之旅",
    demo_banner: "演示版 · 虚拟数据",
    tab_home: "首页",
    tab_packages: "商家·套餐",
    tab_recommend: "AI 推荐",
    home_title: "首页",
    home_desc: "济州医疗与康养套餐一站式了解。",
    packages_title: "商家·套餐",
    packages_desc: "查看入驻商家与 6 款康养套餐。",
    recommend_title: "AI 套餐推荐",
    recommend_desc: "选择兴趣、目的和预算，为您推荐合适的套餐。",
    coming_soon: "准备中",
  },
  en: {
    brand: "Jeju Wellness",
    demo_banner: "Demo · Sample data",
    tab_home: "Home",
    tab_packages: "Partners",
    tab_recommend: "AI Picks",
    home_title: "Home",
    home_desc: "Medical and wellness packages in Jeju, all in one place.",
    packages_title: "Partners & Packages",
    packages_desc: "Browse partner businesses and 6 wellness packages.",
    recommend_title: "AI Package Picks",
    recommend_desc: "Choose your interests, purpose and budget to get package suggestions.",
    coming_soon: "Coming soon",
  },
  ko: {
    brand: "제주 웰니스 업체 입점",
    demo_banner: "시연용 · 가상 데이터",
    partner_title: "업체 입점",
    partner_desc: "해외 홍보 자가진단부터 정보 입력, 간체 변환, 검토, 내보내기까지 이어집니다.",
    coming_soon: "준비 중",
  },
};

const VISITOR_LANGS = ["zh-CN", "en"];
const DEFAULT_LANG = "zh-CN";
