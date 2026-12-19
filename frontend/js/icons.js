/*
 * [시안 F-13 · 팀원 C] 아이콘 한 벌 (선 굵기 1.75, 24×24, 끝 둥글게)
 * 글자 기호(⌂ ▦ ✦ ✎ ✈ ← → ✓ ✚ 등)나 이모지를 아이콘 대신 쓰지 않도록 모두 이 SVG로 그린다.
 *   icon("home")            → <svg> 요소
 *   iconHTML("home")        → 문자열 (index.html처럼 처음부터 있는 곳에 넣을 때)
 */
const ICON_PATHS = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
  sparkle: '<path d="M12 3.5c.6 3.9 2.6 5.9 6.5 6.5-3.9.6-5.9 2.6-6.5 6.5-.6-3.9-2.6-5.9-6.5-6.5 3.9-.6 5.9-2.6 6.5-6.5Z"/><path d="M18.5 15.5c.25 1.6 1 2.35 2.5 2.5-1.5.25-2.25 1-2.5 2.5-.25-1.5-1-2.25-2.5-2.5 1.5-.15 2.25-.9 2.5-2.5Z"/>',
  store: '<path d="M4 9.5 5.5 4h13L20 9.5"/><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M5.5 12v8h13v-8"/><path d="M10 20v-4.5h4V20"/>',
  plane: '<path d="M10.5 13.5 4 11l1.5-1.5 7 .5 4-4.2a2 2 0 0 1 2.8 2.8l-4.2 4 .5 7L14 21l-2.5-6.5"/><path d="M7 17l-2 2"/>',
  shield: '<path d="M12 3.5 19 6v5.5c0 4.3-3 7.7-7 9-4-1.3-7-4.7-7-9V6l7-2.5Z"/><path d="m9 12 2 2 4-4"/>',
  chevronLeft: '<path d="m14.5 6-6 6 6 6"/>',
  chevronRight: '<path d="m9.5 6 6 6-6 6"/>',
  arrowRight: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12"/><path d="M18 6 6 18"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.8C19.5 15.4 12 20 12 20Z"/>',
  // 분야 도장: 의료(십자), 뷰티(꽃), 힐링(손), 웰니스(잎)
  medical: '<path d="M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5V4Z"/>',
  beauty: '<circle cx="12" cy="12" r="2.2"/><path d="M12 9.8c-1.6-2.6-1.2-5 0-6 1.2 1 1.6 3.4 0 6Z"/><path d="M12 14.2c-1.6 2.6-1.2 5 0 6 1.2-1 1.6-3.4 0-6Z"/><path d="M9.8 12c-2.6-1.6-5-1.2-6 0 1 1.2 3.4 1.6 6 0Z"/><path d="M14.2 12c2.6-1.6 5-1.2 6 0-1 1.2-3.4 1.6-6 0Z"/>',
  healing: '<path d="M8 12V6.5a1.5 1.5 0 0 1 3 0V11"/><path d="M11 10.5V5a1.5 1.5 0 0 1 3 0v6"/><path d="M14 11V7a1.5 1.5 0 0 1 3 0v6.5c0 4-2.5 7-6 7-2.4 0-3.8-1.2-5-3.2L4.3 14.5a1.6 1.6 0 0 1 2.6-1.8L8 14"/>',
  wellness: '<path d="M5 19c0-8 5-13.5 14-14 .3 8.5-5 14-12 14H5Z"/><path d="M5 19c3-4.5 6-7 10-9"/>',
  trip: '<path d="M10.5 13.5 4 11l1.5-1.5 7 .5 4-4.2a2 2 0 0 1 2.8 2.8l-4.2 4 .5 7L14 21l-2.5-6.5"/><path d="M7 17l-2 2"/>',
  // 무드 체크 '마음 날씨' (F-15)
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>',
  cloud: '<path d="M7 18.5h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 9.6 4.5 4.5 0 0 0 7 18.5Z"/>',
  rain: '<path d="M7 14.5h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 5.6a4.5 4.5 0 0 0 0 8.9Z"/><path d="M8.5 17.5 7.5 20M12.5 17.5l-1 2.5M16.5 17.5l-1 2.5"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z"/>', // [F-18] 슬라이드 자동 넘김
  pause: '<path d="M9 5.5v13"/><path d="M15 5.5v13"/>',
  wind: '<path d="M3 8.5h11a2.5 2.5 0 1 0-2.5-2.5"/><path d="M3 12.5h15a3 3 0 1 1-3 3"/><path d="M3 16.5h7"/>',
  pen: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/>',
};

function iconHTML(name, size = 20) {
  const p = ICON_PATHS[name] || "";
  return `<svg class="ico ico-${name}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${p}</svg>`;
}

function icon(name, size = 20) {
  const t = document.createElement("template");
  t.innerHTML = iconHTML(name, size);
  return t.content.firstElementChild;
}

// 처음부터 HTML에 있는 탭 아이콘(글자 기호)을 SVG로 바꾼다
(function swapTabIcons() {
  const map = { home: "home", packages: "grid", recommend: "sparkle", partner: "store" };
  const run = () => document.querySelectorAll(".tabbar a[data-tab] .tab-icon").forEach((s) => {
    const name = map[s.parentElement.dataset.tab];
    if (name && !s.querySelector("svg")) { s.textContent = ""; s.append(icon(name, 20)); }
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run); else run();
})();
