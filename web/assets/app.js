// ColdWatch app: router + views (welcome/login, user, admin, demo, guide).
import * as cw from "./cw.js";
import { t, lang, setLang } from "./i18n.js";
import { FOOD, ZONES, assess, bestRangeFor, zoneOfRange, pick } from "./foodkb.js";
import { mascot } from "./mascot.js";
import { tutorialHtml, copyScript, TUT, TUT_ORDER } from "./tutorials.js";

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const app = $("#app");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (v, d = 1) => (v === null || v === undefined || isNaN(v)) ? "--" : Number(v).toFixed(d);
let cleanup = [], scene = null, charts = [];
const sub = (e, f) => cleanup.push(cw.on(e, f));

// ------------------------------------------------------------ icons
const IC = {
  home: '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',
  scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><circle cx="12" cy="12" r="3.5"/>',
  items: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M4 10h16M8 6.5v1M8 13v3"/>',
  history: '<path d="M4 18l5-6 4 3 7-9"/><path d="M4 21h16"/>',
  guide: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5v.01"/>',
  me: '<circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  admin: '<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  drop: '<path d="M12 3.5c3.5 4.2 6 7.4 6 10.5a6 6 0 0 1-12 0c0-3.1 2.5-6.3 6-10.5z"/>',
  thermo: '<path d="M14 14.5V5a2 2 0 0 0-4 0v9.5a4 4 0 1 0 4 0z"/><path d="M12 9v7"/>',
  door: '<path d="M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17M4 21h16"/><path d="M14.5 12v.01"/>',
  fan: '<circle cx="12" cy="12" r="1.6"/><path d="M12 10.4C11 7 12 4 14.5 4s2.5 3.5-1 6.6M13.6 12c3.4-1 6.4 0 6.4 2.5s-3.5 2.5-6.6-1M12 13.6c1 3.4 0 6.4-2.5 6.4s-2.5-3.5 1-6.6M10.4 12C7 13 4 12 4 9.5S7.5 7 10.6 10.1"/>',
  snow: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9S14.5 18.4 12 21c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  sheet: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 9h16M4 15h16M10 3v18"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.8"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
};
const icon = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${IC[k]}</svg>`;

// ------------------------------------------------------------ helpers
function toast(msg) { const el = $("#toast"); el.textContent = msg; el.classList.add("on"); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove("on"), 2200); }
function sheet(html, onMount) {
  $("#sheet").innerHTML = `<div class="grab"></div>${html}`; $("#sheet").classList.add("on"); $("#sheetBg").classList.add("on");
  onMount?.($("#sheet"));
}
// "📘 Setup guide" buttons anywhere in the app: <button data-tut="wa|tgBot|tgUser|gmail|gemini">
const tutBtn = (k, label) => `<button type="button" class="btn ghost sm" data-tut="${k}" style="margin-top:12px">${label || (lang === "zh" ? "设定教学" : "Setup guide")}</button>`;
function openTut(k) {
  sheet(tutorialHtml(k, lang) + `<button class="btn ice block" id="tutX" style="margin-top:16px">${lang === "zh" ? "知道了" : "Got it"}</button>`, el => {
    $("#tutX", el).onclick = closeSheet;
    const c = $("#tutCopy", el);
    if (c) c.onclick = async () => { try { toast(await copyScript() ? (lang === "zh" ? "📋 脚本已复制，去 Apps Script 贴上" : "📋 Script copied - paste it in Apps Script") : "Copy failed"); } catch { toast(lang === "zh" ? "复制失败，请检查网络" : "Copy failed - check the connection"); } };
  });
}
document.addEventListener("click", e => { const b = e.target.closest("[data-tut]"); if (b) { e.preventDefault(); openTut(b.dataset.tut); } });
function closeSheet() { $("#sheet").classList.remove("on"); $("#sheetBg").classList.remove("on"); }
$("#sheetBg").onclick = closeSheet;
// "Are you sure?" sheet - resolves true/false
function confirmSheet(title, body, okLabel, danger = true) {
  return new Promise(res => {
    let done = false; const fin = v => { if (done) return; done = true; closeSheet(); res(v); };
    sheet(`<div class="h2" style="margin-bottom:6px">${esc(title)}</div><p class="muted" style="margin-bottom:18px">${esc(body)}</p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><button class="btn ghost" id="cNo">${t("cancel")}</button>
      <button class="btn ${danger ? "red" : "ice"}" id="cYes">${esc(okLabel)}</button></div>`,
      el => { $("#cNo", el).onclick = () => fin(false); $("#cYes", el).onclick = () => fin(true); });
    const bg = $("#sheetBg"), prev = bg.onclick; bg.onclick = () => { bg.onclick = prev; fin(false); };
  });
}
// Excel export: pick a period, build the file, download (web) or share (Android app)
function exportSheet() {
  sheet(`<div class="h2" style="margin-bottom:6px">${t("exportT")}</div><p class="muted" style="margin-bottom:14px">${t("exportS")}</p>
    <div class="zones">${[[1, "p1"], [7, "p7"], [30, "p30"]].map(([d, k]) => `<button class="zonebtn" data-d="${d}"><span class="e">📅</span><b>${t(k)}</b><span>.xlsx</span></button>`).join("")}</div>
    <div class="err" id="xErr"></div>`, el => $$("[data-d]", el).forEach(b => b.onclick = async () => {
      $$("[data-d]", el).forEach(x => x.disabled = true); b.querySelector("span:last-child").textContent = "⏳";
      try {
        const [{ buildReport, saveReport }, data] = await Promise.all([import("./export.js"), cw.exportData(+b.dataset.d)]);
        const b64 = await buildReport(data, lang === "zh"), day = new Date().toISOString().slice(0, 10);
        const how = await saveReport(b64, `ColdWatch-report-${day}-${b.dataset.d}d.xlsx`);
        closeSheet(); toast(how === "shared" ? t("exportShared") : t("exportDone"));
      } catch (e) { $("#xErr", el).textContent = e.message || String(e); $$("[data-d]", el).forEach(x => x.disabled = false); b.querySelector("span:last-child").textContent = ".xlsx"; }
    }));
}

const ALARM = { "Too warm": ["tooWarm", "tooWarmS", "bad"], "Too cold": ["tooCold", "tooColdS", "bad"], "Door left open": ["doorLong", "doorLongS", "bad"],
  "Humid": ["humid", "humidS", "warn"], "Probe error": ["probeErr", "probeErrS", "warn"] };
function statusOf(l) {
  if (!l) return { key: "offlineT", sub: "offlineS", lvl: "off" };
  const offline = cw.state.mode === "live" && l.ts && Date.now() - l.ts > 60000;
  if (offline) return { key: "offlineT", sub: "offlineS", lvl: "off" };
  if (l.alarm && ALARM[l.alarmText]) { const a = ALARM[l.alarmText]; return { key: a[0], sub: a[1], lvl: a[2] }; }
  if (l.door) return { key: "doorOpen", sub: "doorOpenS", lvl: "warn" };
  return { key: "allGood", sub: "allGoodS", lvl: "ok" };
}
const moodFor = lvl => lvl === "ok" ? { mood: "happy", tint: "ice" } : lvl === "warn" ? { mood: "think", tint: "ice" } : lvl === "off" ? { mood: "sleep", tint: "ice" } : { mood: "worried", tint: "hot" };
const zoneName = z => (ZONES[z] || ZONES.fridge)[lang] || ZONES[z].en;
const currentZone = () => cw.state.control.profile && ZONES[cw.state.control.profile] ? cw.state.control.profile : zoneOfRange(cw.state.control.tempMin, cw.state.control.tempMax);

function daysLeft(it) { const f = FOOD[it.category] || FOOD.unknown; if (!f.days) return null; return f.days - (Date.now() - it.addedAt) / 864e5; }
function lifeColor(d, total) { if (d === null) return "var(--ink3)"; if (d <= 0) return "var(--red)"; if (d < Math.max(1, total * .25)) return "var(--amber)"; return "var(--mint)"; }

// recent live readings, for the small trend arrows (↑ ↓ →)
const recent = [];
cw.on("live", l => { if (!l) return; recent.push({ t: l.tempProbe, a: l.tempAir, h: l.humidity }); if (recent.length > 40) recent.shift(); });
function trend(k, eps = .15) {
  if (recent.length < 4) return "";
  const a = recent[Math.max(0, recent.length - 12)][k], b = recent[recent.length - 1][k];
  if (a == null || b == null) return "";
  const d = b - a;
  return d > eps ? `<span class="trend up" title="rising">↑</span>` : d < -eps ? `<span class="trend dn" title="falling">↓</span>` : `<span class="trend" title="steady">→</span>`;
}
const STATUS_TXT = { ok: ["sOk", "OK"], warn: ["sWatch", "Watch"], bad: ["sDanger", "Danger"], unk: ["sCheck", "Check"], off: ["offline", "Offline"] };
const pill = lvl => `<span class="pill ${lvl}"><i></i>${t(STATUS_TXT[lvl][0])}</span>`;
// one item → its status light, how long it has been in, how long it can still keep
function itemState(it) {
  const c = cw.state.control, l = cw.state.live || {}, f = FOOD[it.category] || FOOD.unknown;
  const a = assess(it.category, l.tempProbe, c.tempMin, c.tempMax), d = daysLeft(it);
  let lvl = "ok";
  if (a.status === "bad" || (d !== null && d <= 0)) lvl = "bad";
  else if (a.status === "warn" || a.status === "mismatch" || (d !== null && d < Math.max(1, f.days * .25))) lvl = "warn";
  else if (a.status === "unknown") lvl = "unk";
  return { f, a, d, lvl, tempLvl: a.status === "bad" ? "hot" : a.status === "warn" || a.status === "mismatch" ? "watch" : "" };
}
const zh = () => lang === "zh";
function since(ms) { const h = (Date.now() - ms) / 36e5; return h < 1 ? (zh() ? "刚放入" : "Just in") : h < 24 ? `${Math.floor(h)} ${zh() ? "小时" : "h"}` : `${Math.floor(h / 24)} ${zh() ? "天" : "d"}`; }
function keeps(d) { if (d === null) return "—"; if (d <= 0) return t("expired"); if (d < 1) return t("useToday"); return `${Math.floor(d)} ${zh() ? "天" : "d"}`; }
// box temperature over the last ~2 h, with this item's ideal band behind it
function sparkSvg(f, lvl) {
  const h = (cw.state.history || []).slice(-80).map(r => r.t).filter(v => v != null && !isNaN(v));
  if (h.length < 2) return "";
  let lo = Math.min(...h), hi = Math.max(...h); const pad = Math.max(.6, (hi - lo) * .25); lo -= pad; hi += pad;
  const W = 200, H = 40, y = v => H - (Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo) * H;
  const pts = h.map((v, i) => `${(i / (h.length - 1) * W).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const b1 = y(f.max), b2 = y(f.min), band = f === FOOD.unknown || b2 - b1 < .5 ? "" : `<rect x="0" y="${b1.toFixed(1)}" width="${W}" height="${(b2 - b1).toFixed(1)}" fill="var(--ok-bg)"/>`;
  const col = lvl === "bad" ? "var(--bad)" : lvl === "warn" ? "var(--warn)" : "var(--ink2)";
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${band}<polyline points="${pts}" fill="none" stroke="${col}" stroke-width="1.6" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`;
}
function itemCard(id, it, { del = true } = {}) {
  const { f, d, lvl, tempLvl } = itemState(it), l = cw.state.live || {};
  const pct = d === null ? 100 : Math.max(0, Math.min(100, d / f.days * 100));
  return `<article class="icard glass st-${lvl}">
    <header><span class="ic-em">${it.thumb ? `<img alt="" src="${it.thumb}">` : f.emoji}</span>
      <div class="ic-t"><b>${esc(it.item)}</b><span>${pick(lang, f, "")}${it.by ? ` · ${esc(it.by)}` : ""}</span></div>${pill(lvl)}</header>
    <div class="ic-grid">
      <div class="mt ${tempLvl}"><span>${t("boxNow")}</span><b>${fmt(l.tempProbe)}°C<em>${trend("t")}</em></b></div>
      <div class="mt"><span>${t("ideal")}</span><b>${f === FOOD.unknown ? "—" : `${f.min} ~ ${f.max}°C`}</b></div>
      <div class="mt"><span>${t("stored")}</span><b>${since(it.addedAt)}</b></div>
      <div class="mt ${lvl === "bad" && d !== null && d <= 0 ? "hot" : d !== null && d < Math.max(1, f.days * .25) ? "watch" : ""}"><span>${t("keepsFor")}</span><b>${keeps(d)}</b></div>
    </div>
    <div class="spark">${sparkSvg(f, lvl)}<div class="cap"><span>${t("last2h")}</span><span>${f === FOOD.unknown ? "" : t("bandIdeal")}</span></div></div>
    <footer><div class="life" title="${t("keepsFor")}"><i style="width:${pct}%;background:${lifeColor(d, f.days)}"></i></div>
      ${del ? `<button class="btn" data-rm="${id}">${t("delete")}</button>` : ""}</footer>
  </article>`;
}
function bindItemDelete(root) {
  $$("[data-rm]", root).forEach(b => b.onclick = async () => { const it = cw.state.inventory[b.dataset.rm]; if (!it) return;
    if (await confirmSheet(t("delItemT", { x: it.item }), t("delItemS"), t("delete"))) { await cw.removeItem(b.dataset.rm); toast(t("deleted")); } });
}

// ------------------------------------------------------------ router
const USER_TABS = ["home", "scan", "items", "guide", "me"];
function route() {
  const h = (location.hash || "#/").slice(2) || "", [page, sub2] = h.split("/");
  cleanup.forEach(f => f && f()); cleanup = []; charts.forEach(c => c.destroy()); charts = []; scene?.pause(true); scene = null;
  closeSheet(); scrollTo(0, 0); leaveLanding?.();
  const u = cw.state.user;
  if (!u) {
    if (page === "guide") return shell("guide", vGuide);
    // website visitors first see the product page; the installed app (Capacitor) goes straight to sign-in
    if (!page && !window.Capacitor?.isNativePlatform?.()) return vLanding();
    return vWelcome();
  }
  if (page === "login") return go(u.role === "admin" ? "admin" : "home");
  if (page === "admin") { if (u.role !== "admin") return go("home"); return shell("admin", v => vAdmin(sub2 || "overview")(v)); }
  const map = { home: vHome, scan: vScan, items: vItems, history: vHistory, guide: vGuide, me: vMe, alerts: vAlerts };
  shell(map[page] ? (page === "alerts" ? "me" : page) : "home", map[page] || vHome);
}
export const go = p => { location.hash = "#/" + p; };
addEventListener("hashchange", route);

function shell(active, render) {
  const u = cw.state.user;
  const tabs = u ? [...USER_TABS, ...(u.role === "admin" ? ["admin"] : [])] : ["guide"];
  const nav = cls => tabs.map(k => `<a class="navbtn ${k === active ? "on" : ""}" href="#/${k}" aria-label="${t(k)}">${icon(k)}<span>${t(k)}</span></a>`).join("");
  app.innerHTML = `
  <div class="shell">
    <nav class="rail"><a href="#/home" class="logo" aria-label="ColdWatch"></a>${nav()}<div class="sp"></div>
      <button class="navbtn" id="railLang">${lang === "zh" ? "EN" : "中文"}</button></nav>
    <main class="main" id="main"></main>
    <nav class="tabbar glass">${nav()}</nav>
  </div>`;
  $("#railLang").onclick = () => { setLang(lang === "zh" ? "en" : "zh"); route(); };
  const m = $("#main");
  if (cw.state.mode === "demo") m.insertAdjacentHTML("afterbegin", `<div class="banner"><span>${t("demoBanner")}</span><span class="bb"><button class="btn sm ghost" id="demoSwap">${u.role === "admin" ? t("demoUser") : t("demoAdmin")}</button><button class="btn sm ghost" id="demoExit">${t("exitDemo")}</button></span></div>`);
  $("#demoSwap")?.addEventListener("click", () => { cw.startDemo(u.role === "admin" ? "user" : "admin"); go(u.role === "admin" ? "home" : "admin"); route(); });
  $("#demoExit")?.addEventListener("click", async () => { await cw.signOut(); go(""); route(); });
  const view = document.createElement("div"); view.className = "view"; m.appendChild(view);
  render(view);
}

function pillHtml() {
  const s = statusOf(cw.state.live);
  return cw.state.mode === "demo" ? `<span class="dot" style="background:var(--ice)"></span>${t("demo")}`
    : s.lvl === "off" ? `<span class="dot off"></span>${t("offline")}` : `<span class="dot"></span>${t("live")}`;
}
// keep the Live/Offline badge current: on every reading, and every 10 s so it flips to Offline when the box stops sending
function refreshPill() { const p = document.getElementById("pill"); if (p) { const h = pillHtml(); if (p.innerHTML !== h) p.innerHTML = h; } }
cw.on("live", refreshPill);
setInterval(refreshPill, 10000);

function topbar(title, right = "") {
  const u = cw.state.user, pill = pillHtml();
  return `<div class="topbar"><div class="who">${u ? `<div class="avatar">${esc((u.name || "?")[0].toUpperCase())}</div>` : ""}
    <div style="min-width:0"><div class="h2">${title || `${t("hi")}, ${esc(u?.name || "")}`}</div></div></div><div style="display:flex;gap:8px;align-items:center">${right}<span class="chip" id="pill">${pill}</span></div></div>`;
}

// ============================================================ LANDING (website only)
let leaveLanding = null;
async function vLanding() {
  app.innerHTML = "";
  try {
    const m = await import("../lp/landing.js");
    leaveLanding = m.leaveLanding;
    await m.renderLanding(app, {
      onDemo: () => { cw.startDemo("user"); go("home"); },
      onLogin: ({ email }) => { prefillEmail = email || ""; go("login"); },
    });
  } catch (e) { console.warn("landing off", e); vWelcome(); }
}
let prefillEmail = "";

// ============================================================ WELCOME / LOGIN
async function vWelcome() {
  app.innerHTML = `
  <section class="welcome">
    <div class="stage">
      <div class="brand"><span class="logo"></span>ColdWatch</div>
      <canvas id="wcv" aria-label="3D cold box"></canvas>
      <div class="tag"><h1 class="h1">${t("tagline")}</h1><p>${t("tagsub")}</p>
        <div class="stats"><div><b>±0.5°C</b><span>DS18B20</span></div><div><b>5 s</b><span>${lang === "zh" ? "更新频率" : "live refresh"}</span></div><div><b>17</b><span>${lang === "zh" ? "食物类别" : "food types"}</span></div></div></div>
    </div>
    <div class="login glass">
      <div class="toprow"><div class="h2">${lang === "zh" ? "欢迎" : "Welcome"}</div>
        <div style="display:flex;gap:8px"><button class="chip" id="wTheme" aria-label="Theme">${icon("moon")}</button><button class="chip" id="wLang">${lang === "zh" ? "EN" : "中文"}</button></div></div>
      <div class="tabs2" role="tablist"><button class="on" data-m="in">${t("signin")}</button><button data-m="up">${t("signup")}</button></div>
      <form id="authForm" novalidate>
        <div class="field" id="nameF" hidden><label for="aName">${t("name")}</label><input class="input" id="aName" autocomplete="name"></div>
        <div class="field"><label for="aEmail">${t("email")}</label><input class="input" id="aEmail" type="email" autocomplete="email" inputmode="email"></div>
        <div class="field"><label for="aPw">${t("password")}</label><input class="input" id="aPw" type="password" autocomplete="current-password"></div>
        <div class="err" id="aErr">${cw.HAS_FIREBASE ? "" : t("noFirebase")}</div>
        <button class="btn pri block" id="aGo" ${cw.HAS_FIREBASE ? "" : "disabled"}>${t("signin")}</button>
        <button type="button" class="btn sm" id="aForgot" style="margin:6px auto 0;display:flex;color:var(--ink3)">${t("forgot")}</button>
      </form>
      <div class="or">${t("orTry")}</div>
      <div class="demo-pick">
        <button id="dUser"><b>👤 ${t("demoUser")}</b><span>${t("demoUserS")}</span></button>
        <button id="dAdmin"><b>🛡️ ${t("demoAdmin")}</b><span>${t("demoAdminS")}</span></button>
      </div>
      <a href="#/guide" class="btn sm ghost" style="margin:14px auto 0;display:flex;width:max-content">${t("guide")}</a>
    </div>
  </section>`;
  let mode = "in";
  $$(".tabs2 button").forEach(b => b.onclick = () => { mode = b.dataset.m; $$(".tabs2 button").forEach(x => x.classList.toggle("on", x === b));
    $("#nameF").hidden = mode !== "up"; $("#aGo").textContent = mode === "up" ? t("signup") : t("signin"); });
  if (prefillEmail) { $("#aEmail").value = prefillEmail; prefillEmail = ""; $$(".tabs2 button")[1].click(); $("#aName").focus(); }
  if (!window.Capacitor?.isNativePlatform?.()) $(".brand").insertAdjacentHTML("afterend", `<a href="#/" class="btn sm ghost" style="position:absolute;top:18px;right:18px;z-index:3">← ${lang === "zh" ? "产品介绍" : "About ColdWatch"}</a>`);
  $("#wLang").onclick = () => { setLang(lang === "zh" ? "en" : "zh"); route(); };
  $("#wTheme").onclick = toggleTheme;
  $("#authForm").onsubmit = async e => { e.preventDefault(); $("#aErr").textContent = "";
    const em = $("#aEmail").value.trim(), pw = $("#aPw").value;
    try { $("#aGo").disabled = true; if (mode === "up") await cw.signUp($("#aName").value.trim() || em.split("@")[0], em, pw); else await cw.signIn(em, pw); }
    catch (err) { $("#aErr").textContent = niceAuthError(err); } finally { $("#aGo").disabled = !cw.HAS_FIREBASE; } };
  $("#aForgot").onclick = async () => { try { await cw.resetPw($("#aEmail").value.trim()); toast("OK"); } catch (e) { $("#aErr").textContent = niceAuthError(e); } };
  $("#dUser").onclick = () => { cw.startDemo("user"); go("home"); route(); };
  $("#dAdmin").onclick = () => { cw.startDemo("admin"); go("admin"); route(); };
  loadScene($("#wcv"), { interactive: true }).then(s => { scene = s; s?.set({ temp: 2.8, label: lang === "zh" ? "冷藏" : "Chiller" });
    let k = 0; const iv = setInterval(() => { k++; s?.set({ door: innerWidth < 900 && k % 4 === 1, scanning: k % 4 === 2, temp: 2.6 + Math.sin(k) * .4, label: lang === "zh" ? "冷藏" : "Chiller" }); }, 2600);
    cleanup.push(() => clearInterval(iv)); });
}
function niceAuthError(e) {
  const c = e?.code || ""; const zh = lang === "zh";
  if (c.includes("invalid-credential") || c.includes("wrong-password") || c.includes("user-not-found")) return zh ? "电邮或密码不对。" : "Email or password is wrong.";
  if (c.includes("email-already")) return zh ? "这个电邮已经注册过了。" : "This email already has an account.";
  if (c.includes("weak-password")) return zh ? "密码至少 6 位。" : "Use at least 6 characters.";
  if (c.includes("invalid-email")) return zh ? "电邮格式不对。" : "That email doesn't look right.";
  return e?.message || String(e);
}
async function loadScene(canvas, opts) {
  try { const m = await import("./scene.js"); return m.createScene(canvas, opts); } catch (e) { console.warn("3D off", e); return null; }
}
function toggleTheme() { const r = document.documentElement, n = r.dataset.theme === "light" ? "dark" : "light"; r.dataset.theme = n; cw.safeSet("cw-theme", n); }

// ============================================================ HOME
function vHome(v) {
  v.innerHTML = topbar("") + `
  <section class="boxcard glass">
    <header class="bc-head"><div class="t"><span class="logo"></span><div><b>${t("box")}</b><div class="sub" id="zoneLbl"></div></div></div><span id="stPill"></span></header>
    <div class="bc-body">
      <div class="bc-cv"><canvas id="hcv" aria-label="3D cold box"></canvas></div>
      <div class="bc-read">
        <div>
          <div class="lbl">${t("probeT")}</div>
          <div class="bigtemp" id="bigT">--<sup>°C</sup></div>
          <div class="rbar" id="rbar"></div>
        </div>
        <div class="say" id="say"></div>
        <div class="actions">
          <button class="act" id="aScan">${icon("scan")}${t("scan")}</button>
          <button class="act" id="aMode">${icon("snow")}${t("mode")}</button>
          <button class="act" id="aFan">${icon("fan")}<span>${t("fan")}</span></button>
          <button class="act" id="aSound">${icon("bell")}${t("sound")}</button>
        </div>
      </div>
    </div>
    <div class="metrics">
      <div class="mtile"><div class="k">${icon("drop")}${t("humidity")}</div><div class="v" id="tHum">--</div><div class="s" id="sHum"></div></div>
      <div class="mtile"><div class="k">${icon("thermo")}${t("air")}</div><div class="v" id="tAir">--</div><div class="s" id="sTs"></div></div>
      <div class="mtile"><div class="k">${icon("door")}${t("door")}</div><div class="v" id="tDoor">--</div><div class="s" id="sDoor"></div></div>
      <div class="mtile"><div class="k">${icon("fan")}${t("fan")}</div><div class="v" id="tFan">--</div><div class="s" id="sFan"></div></div>
    </div>
  </section>
  <div class="sec"><span class="h2" id="itH">${t("itemsIn")}</span><a class="more" href="#/items">${t("seeAll")} ›</a></div>
  <div class="icards" id="hItems"></div>
  <div class="grid2" style="margin-top:12px">
    <div class="chart glass"><div class="lbl" style="margin-bottom:6px">${t("trend")}</div><div style="height:220px"><canvas id="chH"></canvas></div></div>
    <div class="glass pad"><div class="lbl" style="margin-bottom:12px">${t("insights")}</div><div id="ins"></div></div>
  </div>`;
  loadScene($("#hcv"), { interactive: true }).then(s => { scene = s; paint(); });
  $("#aScan").onclick = () => go("scan");
  $("#aMode").onclick = modeSheet;
  $("#aFan").onclick = () => { const order = ["auto", "on", "off"], c = cw.state.control.fanMode || "auto"; const n = order[(order.indexOf(c) + 1) % 3];
    if (!canControl()) return toast(zh() ? "只有管理员可以改" : "Admins only"); cw.saveControl({ fanMode: n }); toast(`${t("fan")}: ${t(n)}`); };
  $("#aSound").onclick = () => { if (!canControl()) return toast(zh() ? "只有管理员可以改" : "Admins only"); const b = !(cw.state.control.buzzer !== false); cw.saveControl({ buzzer: b }); toast(`${t("sound")}: ${t(b ? "on" : "off")}`); };
  const ch = lineChart($("#chH"), false); if (ch) charts.push(ch);
  let lastItems = "";
  function paint() {
    const l = cw.state.live || {}, c = cw.state.control, z = currentZone(), s = statusOf(cw.state.live), zc = ZONES[z];
    $("#bigT").innerHTML = `${fmt(l.tempProbe)}<sup>°C</sup>`;
    $("#zoneLbl").textContent = /°/.test(zoneName(z)) ? zoneName(z) : `${zoneName(z)} · ${c.tempMin} ~ ${c.tempMax}°C`;
    $("#stPill").innerHTML = `<span class="pill ${s.lvl}"><i></i>${t(s.key)}</span>`;
    // range bar: set range in the middle half, "now" marker on top
    const lo = c.tempMin - (c.tempMax - c.tempMin) * .6 - 1, hi = c.tempMax + (c.tempMax - c.tempMin) * .6 + 1, p = x => Math.max(0, Math.min(100, (x - lo) / (hi - lo) * 100));
    $("#rbar").innerHTML = `<div class="track"></div><div class="band" style="left:${p(c.tempMin)}%;width:${p(c.tempMax) - p(c.tempMin)}%"></div>
      ${l.tempProbe != null ? `<div class="now" style="left:${p(l.tempProbe)}%"></div>` : ""}<div class="ends"><span style="margin-left:calc(${p(c.tempMin)}% - 8px)">${c.tempMin}°</span><span style="margin-right:calc(${100 - p(c.tempMax)}% - 8px)">${c.tempMax}°</span></div>`;
    const m = moodFor(s.lvl);
    $("#say").innerHTML = `${mascot({ ...m, size: 52, prop: s.lvl === "bad" ? "bell" : "none" })}<div><b style="color:${s.lvl === "bad" ? "var(--bad)" : s.lvl === "warn" ? "var(--warn)" : "inherit"}">${t(s.key)}</b><p>${t(s.sub)}</p></div>`;
    $("#tHum").innerHTML = `<span>${fmt(l.humidity, 0)}<small> %</small></span>${trend("h", .8)}`;
    $("#sHum").textContent = l.humidity > (c.humMax || 90) ? t("humid") : "";
    $("#tAir").innerHTML = `<span>${fmt(l.tempAir)}<small> °C</small></span>${trend("a")}`;
    $("#sTs").textContent = l.ts ? new Date(l.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "";
    $("#tDoor").innerHTML = `<span style="color:${l.door ? "var(--warn)" : "inherit"}">${l.door ? t("open") : t("closed")}</span>`;
    $("#sDoor").textContent = l.door && l.doorSince ? `${Math.round((Date.now() - l.doorSince) / 1000)} s` : "";
    $("#tFan").innerHTML = `<span>${l.fan ? t("on") : t("off")}</span>`;
    $("#sFan").textContent = `${t("mode")}: ${t(c.fanMode || "auto")}`;
    $("#aFan").classList.toggle("on", !!l.fan); $("#aSound").classList.toggle("on", c.buzzer !== false); $("#aMode").classList.add("on");
    const inv = Object.entries(cw.state.inventory || {}).sort((a, b) => b[1].addedAt - a[1].addedAt);
    $("#itH").textContent = `${t("itemsIn")} · ${inv.length}`;
    const html = inv.length ? inv.slice(0, 3).map(([id, it]) => itemCard(id, it, { del: false })).join("")
      : `<div class="glass empty-state" style="grid-column:1/-1"><b>${t("noItems")}</b><a class="btn ghost sm" href="#/scan">${t("scan")}</a></div>`;
    if (html !== lastItems) { $("#hItems").innerHTML = html; lastItems = html; }
    $("#ins").innerHTML = insights().map(i => `<div class="insight ${i.lvl}">${i.e ? `<span class="e">${i.e}</span>` : ""}<div><b>${esc(i.t)}</b><p>${esc(i.s)}</p></div></div>`).join("");
    scene?.set({ temp: l.tempProbe ?? null, door: !!l.door, alarm: s.lvl === "bad", fan: !!l.fan, label: zoneName(z), zoneColor: parseInt(zc.color.slice(1), 16),
      scanning: ["capturing", "detecting", "advising"].includes(l.ai), items: inv.map(([, i]) => i).sort((a, b) => (a.addedAt || 0) - (b.addedAt || 0)).map(i => i.category) });
  }
  sub("live", paint); sub("control", paint); sub("inventory", paint);
  sub("history", h => { paint(); if (!ch) return; const s = h.slice(-90); ch.data.labels = s.map(r => new Date(r.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    ch.data.datasets[0].data = s.map(r => r.t); ch.data.datasets[1].data = s.map(() => cw.state.control.tempMax); ch.data.datasets[2].data = s.map(() => cw.state.control.tempMin); ch.update(); });
}
const canControl = () => cw.state.user?.role === "admin";

function insights() {
  const out = [], c = cw.state.control, l = cw.state.live || {}, inv = Object.entries(cw.state.inventory || {});
  const cats = inv.map(([, i]) => i.category);
  const best = bestRangeFor(cats);
  if (best && !best.ok) out.push({ lvl: "bad", e: "", t: t("conflict"), s: t("conflictS", { a: pick(lang, best.coldest, "") || best.coldest.en, b: pick(lang, best.warmest, "") || best.warmest.en }) });
  for (const [, it] of inv) {
    const a = assess(it.category, l.tempProbe, c.tempMin, c.tempMax), f = a.food, nm = it.item;
    if (a.status === "mismatch" || a.status === "bad") out.push({ lvl: "bad", e: f.emoji, t: `${nm}: ${f.min}…${f.max}°C`, s: `${t("switchTo")} ${zoneName(f.zone)}` });
    const d = daysLeft(it);
    if (d !== null && d < 1) out.push({ lvl: d <= 0 ? "bad" : "warn", e: f.emoji, t: nm, s: d <= 0 ? t("expired") : t("useToday") });
  }
  if (best && best.ok && (best.min !== c.tempMin || best.max !== c.tempMax)) out.push({ lvl: "warn", e: "", t: t("bestRange"), s: `${best.min}°C – ${best.max}°C` });
  if (!out.length) out.push({ lvl: "ok", e: "", t: t("allGood"), s: t("allGoodS") });
  return out.slice(0, 4);
}

function modeSheet() {
  const c = cw.state.control, cur = currentZone(), best = bestRangeFor(Object.values(cw.state.inventory || {}).map(i => i.category));
  const recZone = best?.ok ? zoneOfRange(best.min, best.max) : null;
  sheet(`<div class="h2" style="margin-bottom:6px">${t("limits")}</div><p class="faint" style="margin-bottom:14px">${best?.ok ? `${t("bestRange")}: ${best.min}…${best.max}°C` : ""}</p>
    <div class="zones">${Object.entries(ZONES).map(([k, z]) => `<button class="zonebtn ${k === cur ? "on" : ""}" data-z="${k}">${k === recZone ? `<span class="rec">AI ✓</span>` : ""}<span class="e">${z.icon}</span><b>${zoneName(k)}</b><span>${z.min}°C … ${z.max}°C</span></button>`).join("")}</div>`,
    el => $$(".zonebtn", el).forEach(b => b.onclick = async () => { const z = ZONES[b.dataset.z];
      await cw.saveControl({ tempMin: z.min, tempMax: z.max, profile: b.dataset.z }); closeSheet(); toast(t("applied")); }));
}

// ============================================================ SCAN
function vScan(v) {
  v.innerHTML = topbar(t("scan")) + `
  <div style="margin:4px 2px 16px"><div class="h1" style="font-size:clamp(28px,4vw,40px)">${t("scanTitle")}</div><p class="muted" style="margin-top:8px">${t("scanSub")}</p></div>
  <div class="scan">
    <div class="glass pad" style="padding:14px">
      <div class="viewfinder" id="vf"><div class="empty">${mascot({ mood: "wow", prop: "camera", size: 120 })}<span>${t("tapToScan")}</span></div><div class="corners"></div><div class="laser"></div></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px">
        <label class="btn ice">${icon("phone")}${t("usePhone")}<input type="file" accept="image/*" capture="environment" id="cam" hidden></label>
        <button class="btn ghost" id="boxCam">${icon("scan")}${t("useBox")}</button>
      </div>
      <div class="err" id="sErr"></div>
    </div>
    <div class="glass result" id="res"></div>
  </div>
  <div class="sec" style="display:flex;justify-content:space-between;align-items:center"><span class="h2">${t("recentScans")}</span>
    <button class="btn sm ghost" id="clrScans">${t("clearAll")}</button></div>
  <div class="glass list" id="scanList"></div>`;
  $("#clrScans").onclick = async () => { if (!cw.state.scans.length) return;
    if (await confirmSheet(t("clearScansT"), t("clearScansS"), t("clearAll"))) { await cw.clearScans(); toast(t("deleted")); } };
  sub("scans", list => { const el = $("#scanList"); if (!el) return;
    el.innerHTML = list.length ? list.slice(0, 20).map(a => { const f = FOOD[a.category] || FOOD.unknown;
      return `<div class="row"><div class="l">${a.thumb ? `<img alt="" src="${a.thumb}" style="width:40px;height:40px;border-radius:10px;object-fit:cover">` : `<span style="font-size:26px;width:40px;text-align:center">${f.emoji}</span>`}
        <div><b>${esc(a.item)}</b><span>${new Date(a.ts).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })} · ${a.trigger === "phone" ? "📱" : "📦"}${a.itemId && cw.state.inventory?.[a.itemId] ? ` · ✓ ${t("inItems")}` : ""}</span></div></div>
        <button class="btn sm ghost" data-del="${esc(a.id)}" aria-label="${t("delete")}" style="color:var(--ink3)">${t("delete")}</button></div>`; }).join("")
      : `<div class="row faint">${t("noScans")}</div>`;
    $$("[data-del]", el).forEach(b => b.onclick = () => askDeleteScan(list.find(x => x.id === b.dataset.del))); });
  const busy = b => $("#vf").classList.toggle("busy", b);
  $("#cam").onchange = async e => { const f = e.target.files[0]; if (!f) return; $("#sErr").textContent = ""; busy(true);
    $("#res").innerHTML = `<div class="empty-state">${mascot({ mood: "think", size: 110 })}<b>${t("looking")}</b></div>`;
    try { const a = await cw.analyzeImage(f, lang); toast(a.itemId ? "📦 " + t("addedItem") : "🤖 " + t("scanDone")); } catch (err) { $("#sErr").textContent = err.message; renderRes(cw.state.analysis); } finally { busy(false); e.target.value = ""; } };
  $("#boxCam").onclick = async () => { $("#sErr").textContent = ""; busy(true); $("#res").innerHTML = `<div class="empty-state">${mascot({ mood: "think", size: 110 })}<b>${t("looking")}</b></div>`;
    try { await cw.requestScan(); } catch (e) { $("#sErr").textContent = e.message; } if (cw.state.mode === "demo") busy(false); };
  sub("camera", c => { if (c?.img) $("#vf").innerHTML = `<img alt="" src="data:image/jpeg;base64,${c.img}"><div class="corners"></div><div class="laser"></div>`; });
  sub("analysis", a => { renderRes(a); busy(false); });
  sub("live", l => { if (["capturing", "detecting", "advising"].includes(l.ai)) busy(true);
    else if (/^AI error|^camera error|^no AI key/.test(l.ai || "") && $("#vf").classList.contains("busy")) { busy(false); $("#sErr").textContent = "📷 " + l.ai; renderRes(cw.state.analysis); } });
  sub("control", () => renderRes(cw.state.analysis));
  sub("inventory", () => renderRes(cw.state.analysis));
}
async function askDeleteScan(a) {
  if (!a) return;
  const inItems = a.itemId && cw.state.inventory?.[a.itemId];
  if (!await confirmSheet(t("delScanT", { x: a.item }), inItems ? t("delScanItem") : t("delScanS"), t("delete"))) return;
  await cw.deleteScan(a); toast(t("deleted"));
}
const STATE_BADGE = { frozen: ["🧊", "sFrozen"], chilled: ["❄️", "sChilled"], fresh: ["🌿", "sFresh"], cooked: ["🍲", "sCooked"], "shelf-stable": ["📦", "sShelf"], "not food": ["🚫", "sNotFood"] };
function renderRes(a) {
  const el = $("#res"); if (!el) return;
  if (!a) { el.innerHTML = `<div class="empty-state">${mascot({ mood: "wave", size: 110 })}<b>${t("tapToScan")}</b></div>`; if ($("#vf")) $("#vf").innerHTML = `<div class="empty">${mascot({ mood: "wow", prop: "camera", size: 120 })}<span>${t("tapToScan")}</span></div><div class="corners"></div><div class="laser"></div>`; return; }
  const c = cw.state.control, l = cw.state.live || {}, cat = FOOD[a.category] ? a.category : "unknown";
  const r = assess(cat, l.tempProbe, c.tempMin, c.tempMax), f = r.food;
  const V = { ok: ["perfect", "✅"], warn: ["warn", "🌡️"], bad: ["bad", "⚠️"], mismatch: ["mismatch", "🔁"], unknown: ["unknownV", "🤔"] }[r.status];
  const pos = x => Math.max(0, Math.min(100, (x + 25) / 50 * 100));
  const now = r.temp;
  const sb = STATE_BADGE[a.foodState] || (a.isFood === false ? STATE_BADGE["not food"] : null);
  const tips = a.tips || a.advice?.tips || [], rec = a.recommendation || a.advice?.verdict || "";
  const inItems = a.itemId && cw.state.inventory?.[a.itemId];
  el.innerHTML = `
    <div style="display:flex;gap:14px;align-items:center"><span class="em">${f.emoji}</span><div style="min-width:0"><div class="faint" style="font-size:13px;font-weight:700">${pick(lang, f, "")}${a.brand ? ` · ${esc(a.brand)}` : ""}</div><div class="name">${esc(a.item)}</div>
      ${sb ? `<span class="chip" style="height:26px;margin-top:6px">${sb[0]} ${t(sb[1])}</span>` : ""}</div></div>
    ${rec ? `<div class="insight ${a.isFood === false ? "warn" : r.status === "ok" ? "ok" : "bad"}" style="margin-top:12px"><span class="e">🤖</span><div><b>${t("aiSays")}</b><p>${esc(rec)}</p></div></div>` : ""}
    ${a.isFood === false ? "" : `<div class="verdict ${r.status}"><span style="font-size:26px">${V[1]}</span><div><b>${t(V[0])}</b><div class="muted" style="font-size:13.5px">${t("idealFor")}: ${f.min}°C … ${f.max}°C · ${zoneName(f.zone)}</div></div></div>
    <div class="thermo"><div class="bar"></div><div class="ok" style="left:${pos(f.min)}%;width:${pos(f.max) - pos(f.min)}%"></div>
      ${now !== null ? `<div class="now" style="left:${pos(now)}%"><b>${fmt(now)}°C</b></div>` : ""}
      <div class="ticks"><span>−25</span><span>−10</span><span>0</span><span>10</span><span>25°C</span></div></div>
    ${(r.status === "mismatch" || r.status === "bad") && cat !== "unknown" ? `<button class="btn ice block" id="apply" style="margin-top:14px">${ZONES[f.zone].icon} ${t("switchTo")} ${zoneName(f.zone)} (${f.min}…${f.max}°C)</button>` : ""}
    <div class="kv"><div><span>${t("keeps")}</span><b>${pick(lang, f, "shelf")}</b></div><div><span>${t("hum")}</span><b>${f.hum}</b></div>
      <div><span>${t("sure")}</span><b>${a.confidence ? Math.round(a.confidence * 100) + "%" : "—"}</b></div><div><span>${t("by")}</span><b>${esc(a.advisor || "—")}</b></div></div>
    <div class="tips">${[...new Set([cat === "unknown" ? "" : pick(lang, f, "tip"), ...tips].filter(Boolean))].slice(0, 4).map(x => `<div><span class="faint">·</span><span>${esc(x)}</span></div>`).join("")}</div>`}
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:16px">
      ${inItems ? `<a class="btn ghost" href="#/items">✓ ${t("inItems")}</a>` : a.isFood !== false ? `<button class="btn ice" id="addIt">${t("addToItems")}</button>` : `<span></span>`}
      <button class="btn red" id="delScan">${t("deleteScan")}</button></div>`;
  $("#apply")?.addEventListener("click", async () => { await cw.saveControl({ tempMin: f.min, tempMax: f.max, profile: f.zone }); toast(t("applied")); });
  $("#addIt")?.addEventListener("click", async () => { await cw.addScanToItems(a); toast(t("addedItem")); });
  $("#delScan")?.addEventListener("click", () => askDeleteScan(a));
}

// ============================================================ ITEMS
function vItems(v) {
  v.innerHTML = topbar(t("items"), `<button class="chip" id="xls">${icon("sheet")}Excel</button>`) + `<div id="conf"></div><div class="icards" id="list"></div>`;
  $("#xls").onclick = exportSheet;
  let last = "";
  const paint = () => {
    const inv = Object.entries(cw.state.inventory || {}).sort((a, b) => b[1].addedAt - a[1].addedAt), c = cw.state.control;
    const best = bestRangeFor(inv.map(([, i]) => i.category)), n = { ok: 0, warn: 0, bad: 0 };
    inv.forEach(([, it]) => { const s = itemState(it).lvl; if (n[s] !== undefined) n[s]++; });
    $("#conf").innerHTML = inv.length ? `<div class="isum glass"><div><b>${inv.length} ${t("itemsN")}</b><div class="faint" style="font-size:13px">${best ? (best.ok ? `${t("bestRange")}: ${best.min} ~ ${best.max}°C` : t("conflictS", { a: pick(lang, best.coldest, ""), b: pick(lang, best.warmest, "") })) : ""}</div></div>
      <div class="counts">${["ok", "warn", "bad"].filter(k => n[k]).map(k => `<span class="pill ${k}"><i></i>${n[k]} ${t(STATUS_TXT[k][0])}</span>`).join("")}</div></div>` : "";
    const html = inv.length ? inv.map(([id, it]) => itemCard(id, it)).join("")
      : `<div class="glass empty-state" style="grid-column:1/-1">${mascot({ mood: "wave", size: 110 })}<b class="h2">${t("noItems")}</b><p class="muted">${t("noItemsS")}</p><a class="btn ice" href="#/scan">${t("scan")}</a></div>`;
    if (html !== last) { $("#list").innerHTML = html; last = html; bindItemDelete($("#list")); }
  };
  sub("inventory", paint); sub("live", paint); sub("control", paint); sub("history", paint);
}

// ============================================================ HISTORY
function vHistory(v) {
  v.innerHTML = topbar(t("history"), `<button class="chip" id="xls">${icon("sheet")}Excel</button>`) + `<div class="chart glass" style="height:380px"><canvas id="chB"></canvas></div>
    <div class="sec"><span class="h2">🔔 ${t("alertsSent")}</span></div><div class="glass list" id="al"></div>
    <div class="sec"><span class="h2">${t("events")}</span></div><div class="glass list" id="ev"></div>`;
  $("#xls").onclick = exportSheet;
  sub("alertsLog", list => { $("#al").innerHTML = (list || []).slice(0, 15).map(a => `<div class="row"><div class="l"><span style="font-size:20px">${a.type === "Test" ? "🧪" : a.type === "Back to normal" ? "✅" : "⚠️"}</span>
    <div><b>${esc(a.text || a.type)}</b><span>${new Date(a.ts).toLocaleString()}${a.sent ? " · " + esc(a.sent) : ""}</span></div></div></div>`).join("") || `<div class="row faint">${t("noAlerts")}</div>`; });
  const ch = lineChart($("#chB"), true); if (ch) charts.push(ch);
  sub("history", h => { if (!ch) return; const s = h.slice(-240); ch.data.labels = s.map(r => new Date(r.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    ch.data.datasets[0].data = s.map(r => r.t); ch.data.datasets[1].data = s.map(() => cw.state.control.tempMax); ch.data.datasets[2].data = s.map(() => cw.state.control.tempMin); ch.data.datasets[3].data = s.map(r => r.h); ch.update(); });
  const ev = []; let prev = null;
  sub("live", l => { if (prev) { if (prev.door !== l.door) ev.unshift(["🚪", `${t("door")}: ${l.door ? t("open") : t("closed")}`]);
      if (l.alarmText && prev.alarmText !== l.alarmText) ev.unshift(["⚠️", t(ALARM[l.alarmText]?.[0] || l.alarmText)]);
      if (prev.fan !== l.fan) ev.unshift(["🌀", `${t("fan")}: ${l.fan ? t("on") : t("off")}`]); }
    prev = l; $("#ev").innerHTML = ev.slice(0, 30).map(([e, s]) => `<div class="row"><div class="l"><span style="font-size:20px">${e}</span><b>${esc(s)}</b></div></div>`).join("") || `<div class="row faint">—</div>`; });
}
function lineChart(cv, full) {
  if (!window.Chart || !cv) return null;
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const ctx = cv.getContext("2d"), line = css("--ice"), lim = css("--ink3");
  return new Chart(ctx, { type: "line", data: { labels: [], datasets: [
    { label: "°C", data: [], borderColor: line, fill: false, tension: .35, pointRadius: 0, borderWidth: 2 },
    { label: "max", data: [], borderColor: lim, borderDash: [4, 4], pointRadius: 0, borderWidth: 1 },
    { label: "min", data: [], borderColor: lim, borderDash: [4, 4], pointRadius: 0, borderWidth: 1 },
    ...(full ? [{ label: "%RH", data: [], borderColor: css("--ink2"), pointRadius: 0, borderWidth: 1.5, yAxisID: "y2", tension: .4 }] : [])] },
    options: { responsive: true, maintainAspectRatio: false, animation: false, interaction: { mode: "index", intersect: false },
      plugins: { legend: { display: full, labels: { color: css("--ink2"), boxWidth: 10 } } },
      scales: { x: { ticks: { color: css("--ink3"), maxTicksLimit: 5 }, grid: { display: false } }, y: { ticks: { color: css("--ink3") }, grid: { color: css("--stroke") }, border: { display: false } },
        ...(full ? { y2: { position: "right", ticks: { color: css("--ink3") }, grid: { display: false } } } : {}) } } });
}

// ============================================================ GUIDE
function vGuide(v) {
  const steps = [["g1", "plug", "happy"], ["g2", "phone", "wave"], ["g3", "camera", "wow"], ["g4", "thermo", "cool"], ["g5", "check", "happy"]];
  v.innerHTML = (cw.state.user ? topbar(t("guide")) : `<div class="topbar"><a href="#/" class="btn sm ghost">← ColdWatch</a><button class="chip" id="gl">${lang === "zh" ? "EN" : "中文"}</button></div>`) + `
  <div class="carousel" id="car">${steps.map(([k, p, m], i) => `<div class="gcard glass"><div class="step">${lang === "zh" ? `第 ${i + 1} 步` : `Step ${i + 1}`}</div>${mascot({ mood: m, prop: p, size: 150 })}<h3>${t(k)}</h3><p>${t(k + "s")}</p></div>`).join("")}</div>
  <div class="dots" id="gd">${steps.map((_, i) => `<i class="${i ? "" : "on"}"></i>`).join("")}</div>
  <div class="sec"><span class="h2">${t("colours")}</span></div>
  <div class="moods">
    <div class="mood glass">${mascot({ mood: "happy", size: 72 })}<div><b style="color:var(--mint)">●</b> <b>${t("cOk")}</b></div></div>
    <div class="mood glass">${mascot({ mood: "think", size: 72 })}<div><b style="color:var(--amber)">●</b> <b>${t("cWarn")}</b></div></div>
    <div class="mood glass">${mascot({ mood: "worried", tint: "hot", prop: "bell", size: 72 })}<div><b style="color:var(--red)">●</b> <b>${t("cBad")}</b></div></div>
  </div>
  <div class="sec"><span class="h2">${lang === "zh" ? "放对温度" : "The right cold for each food"}</span></div>
  <div class="items">${["ice_cream", "frozen_meat", "poultry", "seafood", "dairy", "leafy_veg", "fruit", "tropical_fruit", "medicine", "chocolate"].map(k => { const f = FOOD[k];
    return `<div class="item glass"><div class="e">${f.emoji}</div><div class="body"><b>${pick(lang, f, "")}</b><div class="faint" style="font-size:13px">${f.min}°C … ${f.max}°C · ${zoneName(f.zone)}</div></div></div>`; }).join("")}</div>
  <div class="sec"><span class="h2">${lang === "zh" ? "设定教学" : "Setup guides"}</span></div>
  <div class="items">${TUT_ORDER.map(k => { const z = lang === "zh" ? "zh" : "en", d = TUT[k];
    return `<button type="button" class="item glass" data-tut="${k}" style="text-align:left;cursor:pointer;font:inherit;color:inherit;width:100%"><div class="e">${d.icon}</div><div class="body"><b>${esc(d.title[z])}</b><div class="faint" style="font-size:13px">${esc(d.who[z])} · ${esc(d.time[z])}</div></div></button>`; }).join("")}</div>
  <div class="sec"><span class="h2">${t("faq")}</span></div>
  <div class="faq">${[1, 2, 3, 4].map(i => `<details><summary>${t("q" + i)}</summary><p>${t("a" + i)}</p></details>`).join("")}</div>`;
  $("#gl")?.addEventListener("click", () => { setLang(lang === "zh" ? "en" : "zh"); route(); });
  const car = $("#car"); car.onscroll = () => { const i = Math.round(car.scrollLeft / (car.firstElementChild.offsetWidth + 14)); $$("#gd i").forEach((d, k) => d.classList.toggle("on", k === i)); };
}

// ============================================================ ME
function vMe(v) {
  const u = cw.state.user, th = document.documentElement.dataset.theme === "light" ? "light" : "dark";
  v.innerHTML = topbar(t("me")) + `
  <div class="glass pad" style="display:flex;gap:16px;align-items:center"><div class="avatar" style="width:64px;height:64px;font-size:26px">${esc(u.name[0].toUpperCase())}</div>
    <div style="min-width:0"><div class="h2">${esc(u.name)}</div><div class="faint">${esc(u.email)}</div></div><span style="flex:1"></span><span class="role ${u.role}" style="display:inline-flex;align-items:center">${u.role}</span></div>
  <div class="glass list" style="margin-top:12px">
    <div class="row"><div class="l">${icon("globe")}<b>${t("language")}</b></div><div class="seg" id="sl"><button data-v="en" class="${lang === "en" ? "on" : ""}">English</button><button data-v="zh" class="${lang === "zh" ? "on" : ""}">中文</button></div></div>
    <div class="row"><div class="l">${icon("moon")}<b>${t("theme")}</b></div><div class="seg" id="st"><button data-v="dark" class="${th === "dark" ? "on" : ""}">${t("dark")}</button><button data-v="light" class="${th === "light" ? "on" : ""}">${t("light")}</button></div></div>
    <a class="row" href="#/alerts"><div class="l">${icon("bell")}<b>${t("alertsT")}</b></div><span class="faint">${alertSummary()} ›</span></a>
    <a class="row" href="#/history"><div class="l">${icon("history")}<b>${t("history")}</b></div><span class="faint">›</span></a>
    <button class="row" id="xls" style="width:100%"><div class="l">${icon("sheet")}<b>${t("exportT")}</b></div><span class="faint">.xlsx ›</span></button>
    ${u.role === "admin" ? `<a class="row" href="#/admin"><div class="l">${icon("admin")}<b>${t("admin")}</b></div><span class="faint">›</span></a>` : ""}
    <button class="row" id="inst" style="width:100%" hidden><div class="l">${icon("phone")}<b>${t("install")}</b></div><span class="faint">›</span></button>
  </div>
  <button class="btn red block" id="out" style="margin-top:16px">${t("signout")}</button>`;
  $("#sl").onclick = e => { const b = e.target.closest("button"); if (b) { setLang(b.dataset.v); route(); } };
  $("#st").onclick = e => { const b = e.target.closest("button"); if (b) { document.documentElement.dataset.theme = b.dataset.v; cw.safeSet("cw-theme", b.dataset.v); route(); } };
  $("#out").onclick = async () => { await cw.signOut(); go(""); route(); };
  $("#xls").onclick = exportSheet;
  if (window._installEvt) { $("#inst").hidden = false; $("#inst").onclick = () => window._installEvt.prompt(); }
}

// ============================================================ ALERTS (customer picks Telegram / Gmail - one or both)
const CH = [["tg", "Telegram", "✈️"], ["em", "Gmail", "📧"]];
function alertSummary() { const s = cw.state.alertSub || {}; return CH.filter(([k]) => s[k]?.on).map(([, , e]) => e).join(" ") || t("off"); }
function vAlerts(v) {
  const s = cw.state.alertSub || {}, pub = cw.state.alertPub || {}, u = cw.state.user, bot = pub.telegramBot || "";
  const types = { temp: true, door: true, hum: false, normal: true, ...(s.types || {}) };
  const card = (k, name, e, fields, tut) => `<div class="glass pad">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><div class="h2">${name}</div>
      <button class="tog ${s[k]?.on ? "on" : ""}" data-ch="${k}" aria-label="${name}"></button></div>
    <div data-body="${k}" ${s[k]?.on ? "" : "hidden"}>${fields}${tut}</div></div>`;
  v.innerHTML = topbar(t("alertsT")) + `
  <div style="margin:4px 2px 16px"><div class="h1" style="font-size:clamp(26px,4vw,36px)">${t("alertsH")}</div><p class="muted" style="margin-top:8px">${t("alertsSub")}</p></div>
  <div class="grid2" style="gap:12px">
    ${card("tg", "Telegram", "✈️", (bot ? `<a class="btn ghost block" href="https://t.me/${esc(bot)}" target="_blank" rel="noopener" style="margin-top:12px">${t("tgOpen")} @${esc(bot)}</a>`
      : `<p class="err" style="margin-top:10px">${t("tgNoBot")}</p>${u.role === "admin" ? tutBtn("tgBot", lang === "zh" ? "教学：建立 Telegram 机器人" : "Guide: create the Telegram bot") : ""}`) +
      `<div class="field"><label for="tgC">${t("tgChat")}</label><input class="input" id="tgC" inputmode="numeric" placeholder="5123456789" value="${esc(s.tg?.chat || "")}"></div>`, tutBtn("tgUser"))}
    ${card("em", "Gmail", "📧", (!pub.gmailReady ? `<p class="err" style="margin-top:10px">${t("emNoRelay")}</p>${u.role === "admin" ? tutBtn("gmail", lang === "zh" ? "教学：设置 Gmail 中继" : "Guide: set up the Gmail relay") : ""}` : "") +
      `<div class="field"><label for="emA">${t("email")}</label><input class="input" id="emA" type="email" inputmode="email" value="${esc(s.em?.addr || u.email || "")}"></div><p class="faint" style="font-size:13px;margin-top:8px">${t("emNote")}</p>`, "")}
    <div class="glass pad"><div class="h2" style="margin-bottom:10px">${t("whatAlerts")}</div><div class="list" style="padding:0">
      ${[["temp", "thermo", "tyTemp"], ["door", "door", "tyDoor"], ["hum", "drop", "tyHum"], ["normal", "check", "tyNormal"]].map(([k, e, l]) =>
        `<div class="row"><div class="l">${icon(e)}<b>${t(l)}</b></div><button class="tog ${types[k] ? "on" : ""}" data-ty="${k}" aria-label="${t(l)}"></button></div>`).join("")}</div></div>
  </div>
  <div class="err" id="alErr"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px"><button class="btn ghost" id="alTest">${t("sendTest")}</button><button class="btn ice" id="alSave">${t("save")}</button></div>
  <p class="faint" style="font-size:12.5px;margin-top:10px">${t("alertsNote")}</p>`;
  const on = { tg: !!s.tg?.on, em: !!s.em?.on };
  $$("[data-ch]", v).forEach(b => b.onclick = () => { const k = b.dataset.ch; on[k] = !on[k]; b.classList.toggle("on", on[k]); $(`[data-body="${k}"]`, v).hidden = !on[k]; });
  $$("[data-ty]", v).forEach(b => b.onclick = () => { const k = b.dataset.ty; types[k] = !types[k]; b.classList.toggle("on", types[k]); });
  const collect = () => {
    const tg = { on: on.tg, chat: $("#tgC").value.trim() }, em = { on: on.em, addr: $("#emA").value.trim() };
    if (tg.on && !/^-?\d{5,}$/.test(tg.chat)) throw new Error(t("tgMissing"));
    if (em.on && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em.addr)) throw new Error(t("emMissing"));
    return { tg, em, types };
  };
  $("#alSave").onclick = async () => { $("#alErr").textContent = ""; try { await cw.saveAlertSub(collect()); toast(t("saved")); } catch (e) { $("#alErr").textContent = e.message; } };
  $("#alTest").onclick = async () => { $("#alErr").textContent = "";
    try { const c = collect(); if (!c.tg.on && !c.em.on) throw new Error(t("pickOne"));
      await cw.saveAlertSub(c);
      if (cw.state.mode === "live" && statusOf(cw.state.live).lvl === "off") throw new Error(t("testOffline"));
      const seen = new Set((cw.state.alertsLog || []).map(x => x.id)), btn = $("#alTest"); btn.disabled = true; btn.textContent = t("testWait");
      await cw.testAlert();
      if (cw.state.mode !== "live") { btn.disabled = false; btn.textContent = t("sendTest"); toast(t("testSent")); return; }
      // the box writes what really happened to devices/<id>/alerts - show that instead of guessing
      const res = await new Promise(ok => { let off = null, done = false; const fin = a => { if (done) return; done = true; clearTimeout(tm); setTimeout(() => off && off(), 0); ok(a); };
        const tm = setTimeout(() => fin(null), 60000);
        off = cw.on("alertsLog", list => { const a = (list || []).find(x => x.type === "Test" && !seen.has(x.id)); if (a) fin(a); }); });
      if (!document.body.contains(btn)) return;        // user left the page
      btn.disabled = false; btn.textContent = t("sendTest");
      if (!res) throw new Error(t("testNoReply"));
      const sent = String(res.sent || "");
      if (/FAILED|nobody/.test(sent)) $("#alErr").textContent = "⚠️ " + t("testResult") + " " + sent;
      else toast(t("testResult") + " " + sent);
    } catch (e) { $("#alErr").textContent = e.message; const b = $("#alTest"); if (b) { b.disabled = false; b.textContent = t("sendTest"); } } };
}

// ============================================================ ADMIN
function vAdmin(tab) {
  return v => {
    const tabs = ["overview", "device", "ai", "notify", "users"];
    v.innerHTML = topbar(t("admin")) + `<div class="seg" style="margin-bottom:16px">${tabs.map(k => `<button data-t="${k}" class="${k === tab ? "on" : ""}">${t(k)}</button>`).join("")}</div><div id="adm"></div>`;
    $$(".seg [data-t]", v).forEach(b => b.onclick = () => go("admin/" + b.dataset.t));
    const box = $("#adm");
    if (tab === "overview") {
      box.innerHTML = `<div class="kpis">${[["usersN", "me", "kU"], ["online", "history", "kO"], ["alerts", "bell", "kA"], ["items", "items", "kI"]].map(([k, e, id]) =>
        `<div class="tile glass"><div class="k">${t(k)}<span class="faint">${icon(e)}</span></div><div class="v" id="${id}">--</div></div>`).join("")}</div>
        <div class="grid2" style="margin-top:12px"><div class="glass pad"><div class="lbl" style="margin-bottom:12px">${t("insights")}</div><div id="ains"></div></div>
        <div class="glass pad" style="display:grid;place-items:center;text-align:center;gap:6px">${mascot({ mood: "cool", prop: "check", size: 120 })}<b>${t("box")}</b><span class="faint" id="aBox"></span></div></div>`;
      const p = () => { const l = cw.state.live || {}, s = statusOf(cw.state.live);
        $("#kU").textContent = Object.keys(cw.state.users || {}).length; $("#kO").textContent = s.lvl === "off" ? "0/1" : "1/1";
        $("#kA").textContent = l.alarm ? 1 : 0; $("#kI").textContent = Object.keys(cw.state.inventory || {}).length;
        $("#aBox").textContent = `${fmt(l.tempProbe)}°C · ${fmt(l.humidity, 0)}% · RSSI ${l.rssi ?? "--"}`;
        $("#ains").innerHTML = insights().map(i => `<div class="insight ${i.lvl}">${i.e ? `<span class="e">${i.e}</span>` : ""}<div><b>${esc(i.t)}</b><p>${esc(i.s)}</p></div></div>`).join(""); };
      sub("live", p); sub("users", p); sub("inventory", p);
    }
    if (tab === "device") {
      const c = cw.state.control;
      box.innerHTML = `<div class="two"><div class="glass pad"><div class="lbl" style="margin-bottom:12px">${t("limits")}</div>
        <div class="zones">${Object.entries(ZONES).map(([k, z]) => `<button class="zonebtn ${k === currentZone() ? "on" : ""}" data-z="${k}"><span class="e">${z.icon}</span><b>${zoneName(k)}</b><span>${z.min}…${z.max}°C</span></button>`).join("")}</div>
        <div class="two" style="margin-top:6px"><div class="field"><label for="fMin">${t("lowest")}</label><input class="input" id="fMin" type="number" step=".5" value="${c.tempMin}"></div>
        <div class="field"><label for="fMax">${t("highest")}</label><input class="input" id="fMax" type="number" step=".5" value="${c.tempMax}"></div>
        <div class="field"><label for="fHum">${t("humMax")}</label><input class="input" id="fHum" type="number" value="${c.humMax}"></div>
        <div class="field"><label for="fDoor">${t("doorMax")}</label><input class="input" id="fDoor" type="number" value="${c.doorMaxSec}"></div></div></div>
        <div class="glass pad"><div class="list" style="padding:0">
          <div class="row"><div class="l">${icon("bell")}<b>${t("buzzer")}</b></div><button class="tog ${c.buzzer !== false ? "on" : ""}" id="tB" aria-label="${t("buzzer")}"></button></div>
          <div class="row"><div class="l">🌀<b>${t("fan")}</b></div><div class="seg" id="fs">${["auto", "on", "off"].map(m => `<button data-v="${m}" class="${(c.fanMode || "auto") === m ? "on" : ""}">${t(m)}</button>`).join("")}</div></div>
          <div class="row"><div class="l">🚪<b>${lang === "zh" ? "门磁感应器已安装" : "Door switch fitted"}</b></div><button class="tog ${c.doorSensor ? "on" : ""}" id="tDs" aria-label="Door switch fitted"></button></div>
          <div class="row"><div class="l">🖥️<b>${lang === "zh" ? "OLED 轮播 4 页" : "OLED rotating pages"}</b></div><button class="tog ${c.oledPages !== false ? "on" : ""}" id="tPg" aria-label="OLED pages"></button></div>
          <div class="row"><div class="l">🔃<b>${lang === "zh" ? "OLED 翻转 180°" : "Flip OLED 180°"}</b></div><button class="tog ${c.oledFlip ? "on" : ""}" id="tFl" aria-label="Flip OLED"></button></div>
          <div class="row"><div class="l">🔆<b>${lang === "zh" ? "OLED 亮度" : "OLED brightness"}</b></div><input type="range" id="oBr" min="10" max="255" step="5" value="${c.oledBright ?? 200}" aria-label="OLED brightness" style="width:140px"></div></div>
          <button class="btn ice block" id="sv" style="margin-top:18px">${t("save")}</button></div></div>`;
      let prof = c.profile, buzz = c.buzzer !== false, fan = c.fanMode || "auto", pages = c.oledPages !== false, flip = !!c.oledFlip;
      let doorS = !!c.doorSensor;
      $("#tDs").onclick = () => { doorS = !doorS; $("#tDs").classList.toggle("on", doorS); };
      $("#tPg").onclick = () => { pages = !pages; $("#tPg").classList.toggle("on", pages); };
      $("#tFl").onclick = () => { flip = !flip; $("#tFl").classList.toggle("on", flip); };
      $$(".zonebtn", box).forEach(b => b.onclick = () => { const z = ZONES[b.dataset.z]; prof = b.dataset.z; $("#fMin").value = z.min; $("#fMax").value = z.max; $$(".zonebtn", box).forEach(x => x.classList.toggle("on", x === b)); });
      $("#tB").onclick = () => { buzz = !buzz; $("#tB").classList.toggle("on", buzz); };
      $("#fs").onclick = e => { const b = e.target.closest("button"); if (!b) return; fan = b.dataset.v; $$("#fs button").forEach(x => x.classList.toggle("on", x === b)); };
      $("#sv").onclick = async () => { const mn = +$("#fMin").value, mx = +$("#fMax").value;
        await cw.saveControl({ tempMin: mn, tempMax: mx, humMax: +$("#fHum").value, doorMaxSec: +$("#fDoor").value, buzzer: buzz, fanMode: fan,
          oledPages: pages, oledFlip: flip, oledBright: +$("#oBr").value, doorSensor: doorS, profile: ZONES[prof] && ZONES[prof].min === mn && ZONES[prof].max === mx ? prof : "custom" }); toast(t("saved")); };
    }
    if (tab === "ai") {
      const a = cw.state.ai;
      box.innerHTML = `<div class="two"><div class="glass pad"><div class="h2">${t("aiTitle")}</div><p class="muted" style="margin:6px 0 4px">${t("aiFree")}</p>
        ${tutBtn("gemini")}
        <div class="field"><label for="gk">Gemini API key</label><input class="input" id="gk" type="password" value="${esc(a.geminiKey)}" placeholder="AIza…"></div>
        <div class="field"><label for="gm">Gemini model</label><input class="input" id="gm" value="${esc(a.geminiModel)}"></div>
        <p class="muted" style="margin-top:18px">${t("aiDeep")}</p>
        <div class="field"><label for="dk">DeepSeek API key</label><input class="input" id="dk" type="password" value="${esc(a.deepseekKey)}" placeholder="sk-…"></div>
        <div class="field"><label for="dm">DeepSeek model</label><input class="input" id="dm" value="${esc(a.deepseekModel)}"></div>
        <button class="btn ice block" id="as" style="margin-top:16px">${t("save")}</button></div>
        <div class="glass pad" style="display:grid;place-items:center;text-align:center;gap:10px">${mascot({ mood: "cool", prop: "camera", size: 150 })}
        <p class="muted" style="max-width:34ch">${lang === "zh" ? "照片 → Gemini 认出物品和类别 → 内置冷链资料库给出正确温度 → 和箱子现在的温度比较 → 一键切换模式。" : "Photo → Gemini names the item and its category → the built-in cold-chain table gives the right temperature → compared with the box right now → one tap to switch mode."}</p></div></div>`;
      $("#as").onclick = async () => { await cw.saveAI({ geminiKey: $("#gk").value.trim(), geminiModel: $("#gm").value.trim() || "gemini-flash-lite-latest", deepseekKey: $("#dk").value.trim(), deepseekModel: $("#dm").value.trim() || "deepseek-v4-flash" }); toast(t("saved")); };
    }
    if (tab === "notify") {
      const c = cw.state.alertCfg || {}, p = cw.state.alertPub || {};
      box.innerHTML = `<div class="two"><div class="glass pad"><div class="h2">✈️ Telegram bot</div>
        <p class="muted" style="margin-top:6px">${lang === "zh" ? "整个系统只要做一次，之后每个人都从这个机器人收到警报。" : "Do this once for the whole system; everyone gets alerts from this bot."}</p>${tutBtn("tgBot")}
        <div class="field"><label for="nTok">Bot token</label><input class="input" id="nTok" type="password" placeholder="123456:ABC…" value="${esc(c.telegramToken || "")}"></div>
        <div class="field"><label for="nBot">Bot username</label><input class="input" id="nBot" placeholder="ColdWatchAlertBot" value="${esc(p.telegramBot || "")}"></div></div>
        <div class="glass pad"><div class="h2">📧 Gmail relay</div>
        <p class="muted" style="margin-top:6px">${lang === "zh" ? "一个免费小脚本，让箱子用你的 Gmail 发信。" : "A small free script lets the box send email from your Gmail."}</p>${tutBtn("gmail")}
        <div class="field"><label for="nUrl">Web app URL</label><input class="input" id="nUrl" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(c.gmailUrl || "")}"></div>
        <div class="field"><label for="nSec">Secret</label><input class="input" id="nSec" type="password" value="${esc(c.gmailSecret || "")}"></div>
        </div></div>
        <div class="err" id="nErr"></div>
        <button class="btn ice block" id="nSave" style="margin-top:14px">${t("save")}</button>`;
      $("#nSave").onclick = async () => { $("#nErr").textContent = "";
        const zh = lang === "zh", bad = m => { $("#nErr").textContent = m; };
        const tok = $("#nTok").value.trim(), url = $("#nUrl").value.trim();
        let sec = $("#nSec").value.trim();
        const pasted = /SECRET\s*=\s*["'`]([^"'`]*)["'`]/.exec(sec) || /^["'`](.*)["'`];?$/.exec(sec);   // whole line pasted: keep only the text in quotes
        if (pasted) { sec = pasted[1]; $("#nSec").value = sec; }
        let bot = $("#nBot").value.trim().replace(/^https?:\/\/t\.me\//, "").replace(/^@/, "");
        if (tok && !/^\d{6,}:[\w-]{30,}$/.test(tok)) return bad(zh ? "Bot token 格式不对，应该像 123456789:AAH…（从 BotFather 整串复制）。" : "That bot token doesn't look right. It looks like 123456789:AAH… (copy the whole line from BotFather).");
        if (url && !/^https:\/\/script\.google\.com\/(a\/[^/]+\/)?macros\/s\/[\w-]+\/exec$/.test(url)) return bad(zh ? "Web app URL 应该是 https://script.google.com/macros/s/…/exec（复制「网页应用」网址，不是编辑器网址）。" : "The Web app URL should be https://script.google.com/macros/s/…/exec (the Web app URL, not the editor URL).");
        if (url && sec && url.includes(sec)) return bad(zh ? "Secret 不是网址里那串部署 ID，要填你在脚本 const SECRET = \"…\" 里自己写的密码。" : "The Secret is not the deployment ID from the URL - use the password you wrote in const SECRET = \"…\" in the script.");
        if (url && (!sec || /^CHANGE-ME/.test(sec))) return bad(zh ? "请填你在脚本里改好的 Secret（不能留 CHANGE-ME）。" : "Fill in the Secret you set in the script (not CHANGE-ME).");
        if (tok) {   // ask Telegram whether the token is real, and take the exact bot username from it
          try { const r = await (await fetch(`https://api.telegram.org/bot${tok}/getMe`)).json();
            if (!r.ok) return bad(zh ? "Telegram 说这个 token 无效，请回 BotFather 重新复制。" : "Telegram says this token is not valid. Copy it again from BotFather.");
            if (r.result?.username) { bot = r.result.username; $("#nBot").value = bot; }
          } catch { /* no internet to Telegram right now: keep what was typed */ }
          if (!/^\w{5,32}$/i.test(bot)) return bad(zh ? "请填机器人的用户名（bot 结尾，不要 @）。" : "Fill in the bot's username (ends in bot, no @).");
        }
        await cw.saveAlertCfg({ telegramToken: tok, gmailUrl: url, gmailSecret: sec, waToken: null, waPhoneId: null, waTemplate: null, waLang: null },
          { telegramBot: tok ? bot : "", gmailReady: !!url, waReady: null });
        toast(t("saved")); };
    }
    if (tab === "users") {
      box.innerHTML = `<div class="glass list" id="ul"></div>`;
      sub("users", us => { $("#ul").innerHTML = Object.entries(us || {}).map(([id, u]) => `<div class="row"><div class="l"><div class="avatar" style="width:38px;height:38px">${esc((u.name || "?")[0].toUpperCase())}</div><div><b>${esc(u.name)}</b><span>${esc(u.email)}</span></div></div>
        <div style="display:flex;gap:8px;align-items:center"><span class="role ${u.role}" style="display:inline-flex;align-items:center">${u.role}</span>
        ${id !== cw.state.user.uid ? `<button class="btn sm ghost" data-id="${id}" data-r="${u.role === "admin" ? "user" : "admin"}">${u.role === "admin" ? t("makeUser") : t("makeAdmin")}</button>` : ""}</div></div>`).join("");
        $$("#ul [data-id]").forEach(b => b.onclick = () => cw.setRole(b.dataset.id, b.dataset.r)); });
    }
  };
}

// ------------------------------------------------------------ boot
export function boot() {
  setLang(lang);
  addEventListener("beforeinstallprompt", e => { e.preventDefault(); window._installEvt = e; });
  import("./support.js").then(m => m.mountSupport()).catch(e => console.warn("support chat off", e));
  cw.watchAuth(u => { if (u && (!location.hash || location.hash === "#/" || location.hash === "#/login")) go(u.role === "admin" ? "admin" : "home"); route(); });
  route();
  setTimeout(() => $("#splash")?.remove(), 350);
}
