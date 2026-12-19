/* Optional, local-demo-only wearable panel; no data persisted or sent to recommendation API. */
const wearableWords = {
  ko: { title:"스마트워치 실시간 심박수", intro:"동의 후 연결하면 현재 심박수만 이 화면에 표시합니다. PULSOID 외부 서비스에서 수신하며, 서버·브라우저에 기록하지 않고 추천이나 의료 판단에 사용하지 않습니다.", consent:"내 심박수 표시에 동의합니다.", connect:"워치 연결", stop:"연결 해제", idle:"연결 대기", waiting:"새 심박수 신호 대기", live:"실시간 수신 중", not_configured:"시연용 서버 토큰이 설정되지 않았습니다.", error:"연결 안 됨 · 인터넷 및 토큰 확인", ended:"연결 해제됨", min:"최저", avg:"평균", max:"최고", count:"최근 측정", unit:"개" },
  en: { title:"Live smartwatch heart rate", intro:"With consent, your current heart rate is displayed using the external PULSOID service. No history is stored or used for recommendations or medical decisions.", consent:"I consent to displaying my heart rate.", connect:"Connect watch", stop:"Disconnect", idle:"Not connected", waiting:"Waiting for new readings", live:"Receiving live readings", not_configured:"Demo token is not configured.", error:"Connection failed · check internet and token", ended:"Disconnected", min:"Min", avg:"Avg", max:"Max", count:"Recent readings", unit:"" },
  "zh-CN": { title:"智能手表实时心率", intro:"经您同意后，通过外部 PULSOID 服务显示当前心率。不保存记录，不用于推荐或医疗判断。", consent:"我同意显示自己的心率。", connect:"连接手表", stop:"断开连接", idle:"等待连接", waiting:"等待新心率数据", live:"正在接收实时数据", not_configured:"演示服务器尚未配置令牌。", error:"连接失败，请检查网络与令牌", ended:"已断开", min:"最低", avg:"平均", max:"最高", count:"最近测量", unit:"条" }
};
let wearableSession = {socket:null, consent:false, values:[], status:"idle", last:0, ts:0};
let wearablePanelRef = null;
function wearableDisconnect() {
  const s = wearableSession.socket;
  wearableSession.socket = null;
  if (s) s.close();
  wearableSession.values = [];
  wearableSession.last = 0;
  wearableSession.ts = 0;
  wearableSession.consent = false;
  wearableSession.status = "ended";
  wearableRefresh();
}
function wearableRefresh() {
  const p = wearablePanelRef, s = wearableSession;
  if (!p || !p.root.isConnected) return;
  const fresh = s.status === "live" && Date.now() - s.last < 20000;
  const vals = s.values;
  const show = fresh ? vals[vals.length - 1] : "—";
  p.bpm.textContent = show;
  p.status.textContent = p.w[s.status === "live" && !fresh ? "waiting" : s.status] || p.w.error;
  p.connect.disabled = !s.consent || !!s.socket;
  p.stop.disabled = !s.socket;
  p.checkbox.checked = s.consent;
  p.stats.textContent = fresh && vals.length ? p.w.min + " " + Math.min(...vals) + " · " + p.w.avg + " " + Math.round(vals.reduce((a,b)=>a+b,0)/vals.length) + " · " + p.w.max + " " + Math.max(...vals) + " · " + p.w.count + " " + vals.length + " " + p.w.unit : "—";
}
function wearableConnect() {
  const s = wearableSession;
  if (!s.consent || s.socket) return;
  s.values = []; s.last = 0; s.ts = 0; s.status = "waiting";
  const socket = new WebSocket((location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/api/wearable/live");
  s.socket = socket; wearableRefresh();
  socket.onmessage = event => {
    if (s.socket !== socket) return;
    let m; try { m = JSON.parse(event.data); } catch { return; }
    if (m.status === "live" && Number.isInteger(m.bpm) && m.bpm > 0 && m.bpm <= 300 && Number.isFinite(m.measured_at) && Math.abs(Date.now()-m.measured_at) < 30000) {
      s.values.push(m.bpm); if (s.values.length > 60) s.values.shift();
      s.last = Date.now(); s.ts = m.measured_at; s.status = "live";
    } else if (["waiting","not_configured","error"].includes(m.status)) { s.status = m.status; }
    wearableRefresh();
  };
  socket.onerror = () => { if (s.socket === socket) {s.status = "error"; wearableRefresh();} };
  socket.onclose = () => { if (s.socket === socket) {s.socket = null; if (!["not_configured","error"].includes(s.status)) s.status = "ended"; wearableRefresh();} };
}
function renderWearable(lang) {
  const w = wearableWords[lang] || wearableWords.en;
  const status = el("p",{class:"hint",role:"status",text:w[wearableSession.status]});
  const bpm = el("strong",{text:"—"});
  bpm.style.fontSize = "2.8rem";
  const stats = el("p",{class:"hint",text:"—"});
  const checkbox = el("input",{type:"checkbox"});
  checkbox.checked = wearableSession.consent;
  const connectBtn = el("button",{type:"button",class:"btn-accent",text:w.connect,disabled:!wearableSession.consent || !!wearableSession.socket,onclick:wearableConnect});
  const stop = el("button",{type:"button",class:"btn",text:w.stop,disabled:!wearableSession.socket,onclick:wearableDisconnect});
  checkbox.addEventListener("change",()=>{if(!checkbox.checked) wearableDisconnect(); else { wearableSession.consent=true; wearableRefresh(); }});
  const left = el("div",{},el("div",{},bpm," BPM"));
  const title = el("h2",{text:w.title});
  const intro = el("p",{class:"hint",text:w.intro});
  const consentLabel = el("label",{},checkbox," "+w.consent);
  const buttons = el("div",{},connectBtn,stop,status);
  const right = el("div",{},title,intro,consentLabel,buttons,stats);
  const root = el("section",{class:"card",id:"wearable-panel"},left,right);

  root.style.cssText = "display:flex;flex-wrap:wrap;align-items:center;gap:12px 24px;padding:12px 24px;box-sizing:border-box;width:100%;min-height:170px;";
  left.style.cssText = "flex:0 0 180px;text-align:center;color:#23754d;";
  bpm.style.cssText = "font-size:3.2rem;line-height:1.05;font-weight:750;";
  right.style.cssText = "flex:1 1 240px;min-width:0;display:flex;flex-direction:column;gap:8px;";
  title.style.cssText = "font-size:1.05rem;margin:0;line-height:1.3;";
  intro.style.cssText = "font-size:0.8rem;margin:0;line-height:1.45;";
  consentLabel.style.cssText = "display:flex;align-items:center;gap:6px;margin:0;font-size:0.85rem;line-height:1.4;";
  checkbox.style.cssText = "width:16px;height:16px;margin:0;flex:none;";
  buttons.style.cssText = "display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin:0;";

  for (const button of [connectBtn,stop]) {
    button.style.cssText = "width:auto;min-width:0;min-height:34px;height:auto;padding:6px 12px;margin:0;font-size:0.8rem;line-height:1.4;flex:0 0 auto;";
  }

  for (const p of [status,stats]) {
    p.style.cssText = "margin:0;font-size:0.8rem;line-height:1.4;";
  }
  wearablePanelRef = {root,w,status,bpm,stats,checkbox,connect:connectBtn,stop};
  requestAnimationFrame(wearableRefresh);
  return root;
}
window.addEventListener("hashchange",()=>{if (!location.hash.startsWith("#recommend/form")) wearableDisconnect();});
window.addEventListener("pagehide",wearableDisconnect);
setInterval(wearableRefresh,1000);
