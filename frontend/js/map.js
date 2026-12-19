/*
 * OpenStreetMap 지도 (Leaflet, 키 없음). 업체 위치는 모두 가상 위치다.
 * makeMap() 은 지도 자리를 먼저 만들고, 화면에 붙은 뒤 runMapInits() 가 실제 지도를 그린다.
 */
const CAT_COLOR = { medical: "#2e6480", beauty: "#b8577a", healing: "#3f7f5c", wellness: "#7a5ca8", vj: "#e8892f" }; // vj: 비짓제주 실제 장소
const SHIN_JEJU = [33.4865, 126.4860];
let pendingMaps = [];
let liveMaps = [];

// points: [{lat, lng, category, label, href, num, main}]  opts: {route, height, note}
function makeMap(points, opts = {}) {
  const box = el("div", { class: "map-box" });
  const holder = el("div", { class: "map", style: `height:${opts.height || 320}px` });
  box.append(holder, el("div", { class: "map-note", text: opts.note || "" }));
  const ctl = { points, map: null, layer: null };
  ctl.setPoints = (pts) => {
    ctl.points = pts;
    if (ctl.map) drawPoints(ctl, opts);
  };
  let started = false;
  const init = () => {
    if (started) return;
    started = true;
    if (typeof L === "undefined") {
      holder.textContent = "Map unavailable";
      return;
    }
    ctl.map = L.map(holder, { scrollWheelZoom: false, zoomAnimation: false, fadeAnimation: false, markerZoomAnimation: false }).setView(SHIN_JEJU, 15);
    // [시안 G · 팀원 C] 키 없이 쓸 수 있는 지도. 색은 CSS 로 사이트 톤에 맞춰 차분하게.
    // tile.openstreetmap.org 는 파일·일부 브라우저 요청을 'Access blocked(403)' 그림으로 막아서 쓰지 않는다.
    // 1순위 OSM HOT(한글 표기, 밝은 색) → 타일이 3번 실패하면 2순위 CyclOSM → 그것도 실패하면 안내 문구.
    const SOURCES = [
      ["https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png", "&copy; OpenStreetMap contributors, Tiles HOT · OSM France"],
      ["https://{s}.tile-cyclosm.openstreetmap.fr/cyclosm/{z}/{x}/{y}.png", "&copy; OpenStreetMap contributors, CyclOSM"],
    ];
    let srcIdx = 0, fails = 0, layer = null;
    const useSource = (i) => {
      if (layer) layer.remove();
      fails = 0;
      layer = L.tileLayer(SOURCES[i][0], { maxZoom: 19, subdomains: "abc", attribution: SOURCES[i][1] }).addTo(ctl.map);
      layer.on("tileload", () => holder.classList.remove("map-offline"));
      layer.on("tileerror", () => {
        if (++fails !== 3) return;
        if (srcIdx + 1 < SOURCES.length) useSource(++srcIdx);
        else holder.classList.add("map-offline"); // 인터넷이 없을 때: 회색 빈칸 대신 안내 문구, 점은 그대로
      });
    };
    useSource(0);
    // 지도 칸 크기가 바뀌면(화면 회전·창 크기·늦게 보이는 칸) 회색 빈칸이 생기지 않게 다시 맞춘다
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(() => {
        // 다른 화면으로 넘어가 지도가 지워졌으면 아무것도 하지 않는다
        if (!holder.isConnected || !ctl.map || !ctl.map._mapPane || !ctl.map._loaded) return;
        try { ctl.map.invalidateSize({ animate: false }); } catch { /* 지도가 막 지워지는 중 */ }
      });
      ro.observe(holder);
      ctl.map.on("unload", () => ro.disconnect());
    }
    drawPoints(ctl, opts);
    liveMaps.push(ctl.map);
  };
  pendingMaps.push(init);
  // 버튼을 누른 뒤에 화면에 붙는 지도(추천 결과 등)도 붙는 순간 스스로 그린다
  const waitAttach = (n) => { if (started) return; if (holder.isConnected) init(); else if (n < 600) setTimeout(() => waitAttach(n + 1), 100); };
  setTimeout(() => waitAttach(0), 0);
  box.mapCtl = ctl;
  return box;
}

function drawPoints(ctl, opts) {
  if (ctl.layer) ctl.layer.remove();
  ctl.layer = L.layerGroup().addTo(ctl.map);
  const latlngs = [];
  for (const p of ctl.points) {
    const ll = [p.lat, p.lng];
    latlngs.push(ll);
    let marker;
    if (p.num !== undefined) {
      const icon = L.divIcon({ className: "num-pin", html: "", iconSize: [26, 26], iconAnchor: [13, 13] });
      marker = L.marker(ll, { icon });
      marker.on("add", () => {
        const node = marker.getElement();
        if (node) {
          node.textContent = String(p.num);
          node.style.background = CAT_COLOR[p.category] || "#204b3e";
        }
      });
    } else {
      marker = L.circleMarker(ll, {
        radius: p.main ? 10 : 7, weight: p.main ? 3 : 1.5, color: p.main ? "#17372f" : "#fff",
        fillColor: CAT_COLOR[p.category] || "#204b3e", fillOpacity: 0.95,
      });
    }
    // 팝업은 DOM 으로 만들어 글자를 그대로 넣는다. p.popup(함수)이 있으면 그 내용으로 큰 팝업(업체 소개 카드)
    if (p.popup) {
      marker.bindPopup(() => p.popup(), { className: "biz-pop-wrap", maxWidth: 340, minWidth: 300, autoPanPadding: [24, 24] });
    } else {
      const pop = el("div", { class: "map-pop" },
        p.href ? el("a", { href: p.href, text: p.label }) : el("strong", { text: p.label }),
        p.sub ? el("div", { class: "hint", text: p.sub }) : null);
      marker.bindPopup(pop);
    }
    marker.addTo(ctl.layer);
  }
  if (opts.route && ctl.points.length > 1) {
    // 같은 날 일정끼리 선으로 잇는다
    const byDay = {};
    ctl.points.forEach((p) => (byDay[p.day] = byDay[p.day] || []).push([p.lat, p.lng]));
    Object.values(byDay).forEach((line) => line.length > 1 && L.polyline(line, { color: "#dc7c43", weight: 3, dashArray: "6 6" }).addTo(ctl.layer));
  }
  if (latlngs.length === 1) ctl.map.setView(latlngs[0], 16, { animate: false });
  else if (latlngs.length > 1) ctl.map.fitBounds(latlngs, { padding: [28, 28], maxZoom: 17, animate: false });
}

function runMapInits() {
  const inits = pendingMaps;
  pendingMaps = [];
  inits.forEach((f) => f());
}

function clearMaps() {
  liveMaps.forEach((m) => m.remove());
  liveMaps = [];
  pendingMaps = [];
}
