// ColdWatch web landing page (website only - the Android/iOS app opens straight to sign-in).
// One idea, told with the real product: the cold box itself in 3D. Press a button and watch what the box does
// (door left open → it warms → alert; scan → it names the food). Then the box comes apart to show its parts.
import { lang, setLang } from "../assets/i18n.js";

const T = {
  en: {
    nav: ["Try it", "Inside", "How it works", "Questions"], signin: "Sign in", lang: "中文",
    h1: "Your cold box, on your phone",
    sub: "A small box reads temperature, humidity and the door every 5 seconds, and messages you when something is wrong.",
    open: "Open the app", demo: "Try the demo", apk: "Android app",
    st: { ok: "OK", warn: "Watch", bad: "Danger" },
    hint: "Drag to look around · click the door",
    hud: ["Inside", "Door", "Closed", "Open"],
    chap: {
      arrive: ["", ""],
      box: ["One small box, fitted in minutes", "It reads the food temperature, the air, the humidity and the door, every 5 seconds."],
      door: ["Someone leaves the door open", "Cold pours out. The box counts the seconds and watches the temperature climb."],
      phone: ["Your phone knows first", "Past the limit for 60 s, the box messages you on Telegram and Gmail. No app needs to be open."],
      scan: ["It also knows what's inside", "When the door shuts, the camera takes a photo and the AI names the food and its right cold."],
      parts: ["Every part has a job", "Hover a part to see what it does."],
    },
    partsStory: { unit: ["ColdWatch unit", "ESP32-CAM · WiFi · buzzer · fan relay"], probe: ["Food probe", "DS18B20 · ±0.5 °C · waterproof"], camera: ["Camera", "OV2640 · photo for the AI"], dht: ["Air sensor", "DHT22 · temperature and humidity"], door: ["Door switch", "MC-38 magnet · counts how long it's open"] },
    prodH: "Inside the box", prodP: "One small enclosure holds everything. Scroll to take it apart, drag to turn it.",
    parts: { case: "Enclosure with status light", oled: "0.96″ OLED screen", esp: "ESP32-CAM + OV2640 camera", dht: "DHT22 air and humidity", relay: "Relay for the cooling fan", buzz: "Alarm buzzer", probe: "DS18B20 food probe", door: "MC-38 door switch" },
    partInfo: { case: "Sits outside the box. Green, amber or red at a glance.", oled: "Shows temperature, humidity, door and WiFi on the box itself.", esp: "The brain: WiFi, the AI photo, the alerts.", dht: "Air temperature and humidity inside, every 5 s.", relay: "Switches the fan on when it gets too warm.", buzz: "Beeps on the spot, even with no WiFi.", probe: "Waterproof, ±0.5 °C, placed with the food.", door: "A magnet pair that counts how long the door is open." },
    howH: "Three things it does",
    how: [["home", "Watches", "Live temperature, humidity and door for each box."], ["items", "Knows what's inside", "Snap a photo. AI names the food and its right cold."], ["alerts", "Tells you", "Telegram or Gmail, even with the app closed."]],
    faqH: "Questions",
    faq: [
      ["Does the app have to be open?", "No. The box sends the alerts itself."],
      ["What if the WiFi drops?", "The box keeps reading and beeping. The app shows Offline after a minute."],
      ["Which WiFi?", "Normal 2.4 GHz WiFi."],
      ["iPhone?", "Open the site in Safari → Share → Add to Home Screen."],
      ["Can I give the data to a customer?", "Yes. Export an Excel report from the app."],
    ],
    ctaH: "Start watching your cold box",
    foot: ["Final Year Project 2 · Smart Cold Storage Monitoring System · Malaysia", "Guide"],
  },
  zh: {
    nav: ["试试看", "里面", "怎么运作", "常见问题"], signin: "登录", lang: "EN",
    h1: "冷藏柜，<br>装进你的手机",
    sub: "一个小盒子每 5 秒读取温度、湿度和门，一出问题就发消息给你。",
    open: "打开 App", demo: "先体验", apk: "Android App",
    st: { ok: "正常", warn: "注意", bad: "危险" },
    hint: "拖动看四周 · 点柜门开关",
    hud: ["柜内", "门", "关着", "开着"],
    chap: {
      arrive: ["", ""],
      box: ["一个小盒子，几分钟装好", "每 5 秒读一次食物温度、空气、湿度和门。"],
      door: ["有人忘了关门", "冷气一直跑出去。盒子开始计时，看着温度往上爬。"],
      phone: ["你的手机最先知道", "超过上限 60 秒，盒子就发 Telegram 和 Gmail 给你。App 不用开着。"],
      scan: ["它还知道里面放了什么", "门一关上，摄像头拍一张照，AI 认出食物和它适合的温度。"],
      parts: ["每个零件都有自己的工作", "指向零件看看它做什么。"],
    },
    partsStory: { unit: ["ColdWatch 盒子", "ESP32-CAM · WiFi · 蜂鸣器 · 风扇继电器"], probe: ["食物探头", "DS18B20 · ±0.5°C · 防水"], camera: ["摄像头", "OV2640 · 拍照给 AI"], dht: ["空气感应器", "DHT22 · 温度和湿度"], door: ["门磁开关", "MC-38 磁铁 · 计算开了多久"] },
    prodH: "盒子里面有什么", prodP: "一个小盒子装下全部零件。往下滑把它拆开，拖动可以转。",
    parts: { case: "外壳和状态灯", oled: "0.96″ OLED 屏幕", esp: "ESP32-CAM + OV2640 摄像头", dht: "DHT22 空气温湿度", relay: "风扇继电器", buzz: "警报蜂鸣器", probe: "DS18B20 食物探头", door: "MC-38 门磁开关" },
    partInfo: { case: "装在柜子外面，绿、黄、红一眼就懂。", oled: "盒子自己显示温度、湿度、门和 WiFi。", esp: "大脑：WiFi、AI 拍照、发警报。", dht: "每 5 秒读柜内空气温度和湿度。", relay: "太暖时自动开风扇。", buzz: "当场响，没 WiFi 也会响。", probe: "防水、±0.5°C，跟食物放一起。", door: "一对磁铁，算门开了多久。" },
    howH: "它做三件事",
    how: [["home", "看着", "每个箱子的实时温度、湿度和门。"], ["items", "知道里面有什么", "拍张照，AI 认出食物和适合的温度。"], ["alerts", "告诉你", "Telegram 或 Gmail，App 关着也会收到。"]],
    faqH: "常见问题",
    faq: [
      ["一定要开着 App 吗？", "不用，警报是箱子自己发的。"],
      ["WiFi 断了怎么办？", "箱子继续读数、会响。App 一分钟后显示离线。"],
      ["需要什么 WiFi？", "普通 2.4GHz WiFi。"],
      ["iPhone 能用吗？", "用 Safari 打开 → 分享 → 添加到主屏幕。"],
      ["数据能给客户看吗？", "可以，在 App 里导出 Excel 报表。"],
    ],
    ctaH: "开始看好你的冷藏柜",
    foot: ["毕业设计 FYP2 · 智能冷藏监测系统 · 马来西亚", "使用指南"],
  },
};

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// Firebase Hosting (free plan) refuses .apk files, so the Android download lives elsewhere: set CW_CONFIG.apkUrl in config.js
const APK = (window.CW_CONFIG && window.CW_CONFIG.apkUrl) || "";
let story = null, prod = null, cleanup = [], gen = 0;

export async function renderLanding(root, { onDemo, onLogin }) {
  const my = ++gen;
  cleanup.forEach(f => f()); cleanup = []; story?.dispose(); story = null; prod?.dispose(); prod = null;
  ensureCss();
  document.body.classList.add("lp-on");
  const zh = lang === "zh", L = T[zh ? "zh" : "en"];

  root.innerHTML = `
  <div class="lp" lang="${zh ? "zh-CN" : "en"}">
    <header class="lp-bar">
      <a class="lp-word" href="#/" aria-label="ColdWatch"><span class="logo"></span>ColdWatch</a>
      <nav aria-label="Sections"><a href="#lp-try">${L.nav[0]}</a><a href="#lp-prod">${L.nav[1]}</a><a href="#lp-how">${L.nav[2]}</a><a href="#lp-faq">${L.nav[3]}</a></nav>
      <span class="lp-sp"></span>
      <button class="lp-ghost" id="lpLang" type="button">${L.lang}</button>
      <a class="lp-btn lp-sm" href="#/login">${L.signin}</a>
    </header>

    <main>
      <section class="lp-story" id="lp-try" aria-label="${L.h1}">
        <div class="lp-story-pin">
          <canvas id="lpStory" aria-label="3D scene: a glass-door cold box with ColdWatch fitted, in a small shop back room"></canvas>
          <div class="st-tags" id="stTags" aria-hidden="true"></div>
          <div class="st-cap st-hero on" data-ch="arrive">
            <h1 id="lpH1">${L.h1}</h1><p>${L.sub}</p>
            <div class="lp-cta-row"><a class="lp-btn" href="#/login">${L.open}</a><button class="lp-ghost lp-big" type="button" id="lpDemo">${L.demo}</button>${APK ? `<a class="lp-ghost lp-big" href="${esc(APK)}" target="_blank" rel="noopener">${L.apk}</a>` : ""}</div>
          </div>
          ${Object.entries(L.chap).filter(([k]) => k !== "arrive").map(([k, [h, p]]) => `<div class="st-cap" data-ch="${k}"><h2>${h}</h2><p>${p}</p></div>`).join("")}
          <div class="st-hud" id="stHud" aria-live="polite">
            <div><span>${L.hud[0]}</span><b id="stT">2.6°C</b></div>
            <div><span>${L.hud[1]}</span><b id="stD">${L.hud[2]}</b></div>
            <div id="stP"></div>
          </div>
          <div class="st-dots" aria-hidden="true">${Object.keys(L.chap).map(() => "<i></i>").join("")}</div>
          <p class="st-hint">${L.hint}</p>
          <button class="st-skip lp-ghost" type="button" id="stSkip" aria-label="Skip">↓</button>
        </div>
      </section>

      <section class="lp-prod" id="lp-prod" aria-labelledby="lpProd">
        <div class="lp-prod-pin">
          <div class="lp-prod-text"><h2 id="lpProd">${L.prodH}</h2><p>${L.prodP}</p>
            <ul>${Object.entries(L.parts).map(([k, x]) => `<li><b>${x}</b><span>${L.partInfo[k]}</span></li>`).join("")}</ul></div>
          <div class="lp-prod-stage"><canvas id="lpProduct" aria-label="3D model of the ColdWatch box and its parts" role="img"></canvas></div>
        </div>
      </section>

      <section class="lp-how" id="lp-how" aria-labelledby="lpHowH">
        <h2 id="lpHowH">${L.howH}</h2>
        <div class="lp-how-row">
          ${L.how.map(([img, h, p]) => `<article><div class="lp-shot"><img src="lp/img/app-${img}.jpg" alt="" loading="lazy" decoding="async" width="750" height="1624"></div><h3>${h}</h3><p>${p}</p></article>`).join("")}
        </div>
      </section>

      <section class="lp-faq" id="lp-faq" aria-labelledby="lpFaqH">
        <h2 id="lpFaqH">${L.faqH}</h2>
        <div>${L.faq.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join("")}</div>
      </section>

      <section class="lp-end" aria-labelledby="lpEndH">
        <h2 id="lpEndH">${L.ctaH}</h2>
        <div class="lp-cta-row"><a class="lp-btn" href="#/login">${L.open}</a><button class="lp-ghost lp-big" type="button" id="lpDemo2">${L.demo}</button></div>
      </section>
    </main>

    <footer class="lp-foot"><span>${L.foot[0]}</span><a href="#/guide">${L.foot[1]}</a></footer>
  </div>`;

  const $ = s => root.querySelector(s);
  $("#lpLang").onclick = () => { setLang(zh ? "en" : "zh"); leaveLanding(); renderLanding(root, { onDemo, onLogin }); };
  $("#lpDemo").onclick = onDemo; $("#lpDemo2").onclick = onDemo;
  root.querySelectorAll('a[href^="#lp-"]').forEach(a => a.onclick = e => { e.preventDefault(); root.querySelector(a.getAttribute("href"))?.scrollIntoView({ behavior: "smooth" }); });

  // ---- the story: scroll drives the camera through the chapters
  const pill = lvl => `<span class="pill ${lvl}"><i></i>${L.st[lvl]}</span>`;
  const caps = [...root.querySelectorAll(".st-cap")], dots = [...root.querySelectorAll(".st-dots i")];
  const CH = Object.keys(L.chap);
  const showChapter = c => { caps.forEach(el => el.classList.toggle("on", el.dataset.ch === c)); dots.forEach((d, i) => d.classList.toggle("on", CH[i] === c)); $("#stHud").classList.toggle("on", c !== "arrive"); };
  let lastT = "";
  const onState = st => { const k = `${st.temp.toFixed(1)}|${st.door}|${st.lvl}`; if (k === lastT) return; lastT = k;
    $("#stT").textContent = st.temp.toFixed(1) + "°C"; $("#stT").className = st.lvl === "bad" ? "bad" : st.lvl === "warn" ? "warn" : "";
    $("#stD").textContent = st.door ? L.hud[3] : L.hud[2]; $("#stD").className = st.door ? "warn" : ""; $("#stP").innerHTML = pill(st.lvl); };
  const sec = $(".lp-story");
  $("#stSkip").onclick = () => $("#lp-prod").scrollIntoView({ behavior: "smooth" });
  try {
    const { createStory } = await import("./story.js");
    if (my !== gen) return;
    story = createStory($("#lpStory"), { onChapter: showChapter, onState, labels: $("#stTags"), partText: L.partsStory });
    story.setLang(zh ? "zh" : "en");
    const onScroll = () => { const r = sec.getBoundingClientRect(), span = r.height - innerHeight; story?.setProgress(span > 0 ? -r.top / span : 0); };
    addEventListener("scroll", onScroll, { passive: true }); onScroll(); cleanup.push(() => removeEventListener("scroll", onScroll));
  } catch (e) { console.warn("3D off", e); sec.classList.add("off"); showChapter("arrive"); }

  // ---- inside the box: scroll takes it apart
  try {
    const { createProduct } = await import("./product.js");
    if (my !== gen) return;
    prod = createProduct($("#lpProduct"), L.parts);
    const sec = $("#lp-prod");
    const onProd = () => { const r = sec.getBoundingClientRect(), span = r.height - innerHeight; const p = span > 0 ? -r.top / span : 0;
      prod?.setProgress(p < .5 ? p / .45 : (1 - p) / .3); };
    addEventListener("scroll", onProd, { passive: true }); onProd(); cleanup.push(() => removeEventListener("scroll", onProd));
  } catch (e) { console.warn("product 3D off", e); }

  // simple entrances
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("seen"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
  root.querySelectorAll(".lp-how article, .lp-end").forEach(el => io.observe(el));
  cleanup.push(() => io.disconnect());
}

export function leaveLanding() {
  gen++;
  cleanup.forEach(f => f()); cleanup = []; story?.dispose(); story = null; prod?.dispose(); prod = null;
  document.body.classList.remove("lp-on");
}

function ensureCss() {
  if (document.getElementById("lpCss")) return;
  const l = document.createElement("link"); l.id = "lpCss"; l.rel = "stylesheet"; l.href = "lp/landing.css?v=7"; document.head.appendChild(l);
}
