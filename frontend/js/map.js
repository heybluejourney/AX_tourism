/*
 * OpenStreetMap 지도 (Leaflet, 키 없음). 업체 위치는 모두 가상 위치다.
 * makeMap() 은 지도 자리를 먼저 만들고, 화면에 붙은 뒤 runMapInits() 가 실제 지도를 그린다.
 */
const CAT_COLOR = { medical: "#2e6480", beauty: "#a84d72", healing: "#3f7f5c", wellness: "#1d6b66", vj: "#e8892f" }; // [F-20] 웰니스·뷰티 색을 사이트 업종 색과 통일 // vj: 비짓제주 실제 장소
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
  pendingMaps.push(() => {
    if (typeof L === "undefined") {
      holder.textContent = "Map unavailable";
      return;
    }
    ctl.map = L.map(holder, { scrollWheelZoom: false, zoomAnimation: false, fadeAnimation: false, markerZoomAnimation: false }).setView(SHIN_JEJU, 15);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(ctl.map);
    drawPoints(ctl, opts);
    liveMaps.push(ctl.map);
  });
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
