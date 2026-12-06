// ColdWatch AI support - a chat helper for people who are not sure what to do.
// Model: Gemma 4 (Google's open-weights model, free on the Gemini API) -> falls back to Gemini Flash-Lite when busy.
// Grounded: it only gets the ColdWatch manual, the cold-chain table and this box's live status, and is told not to guess.
import * as cw from "./cw.js";
import { FOOD, ZONES } from "./foodkb.js";
import { lang } from "./i18n.js";
import { mascot } from "./mascot.js";

const MODELS = ["gemma-4-26b-a4b-it", "gemini-flash-lite-latest", "gemini-flash-latest"];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const zh = () => lang === "zh";
let msgs = [];            // {role:"user"|"model", text, by?}
let busy = false, open = false;

const MANUAL = `
COLDWATCH APP MANUAL (the only source of truth about the app)
- ColdWatch is a smart cold-storage box: ESP32-CAM camera, DS18B20 probe (food temperature), DHT22 (air temperature + humidity), door sensor, OLED screen, cooling fan on a relay, buzzer. It sends data to the cloud every 5 seconds; the app (website, Android app, iPhone "Add to Home Screen") shows it live.
- Tabs: Home (temperature, door, humidity, 3D box, insights), Scan, Items, Guide, Me. Admins also see Admin.
- Home buttons: Scan; Mode (pick Freezer -25..-18 C, Chiller 0..4 C, Fridge 2..8 C, Cool room 8..15 C, Room temp 15..25 C); Fan (auto/on/off, admins only); Sound (alarm sound on/off, admins only).
- Status pill: "Live" = data arriving; "Offline" = no data for over 1 minute -> check the box has power (5 V) and WiFi (2.4 GHz only).
- Scan tab: "Use phone camera" takes a photo with the phone; "Use box camera" asks the box to take a photo. AI names the item, says if it is frozen/chilled/fresh, gives the right temperature and "What to do". If the box is in the wrong mode there is a one-tap "Switch box to ..." button.
- After a scan: food from a phone scan is added to Items automatically. A box-camera scan has an "Add to items" button. Every scan has a red "Delete scan" button (deletes the photo, the AI result and the item it added). "Recent scans" list has Delete on each row and "Clear all".
- Items tab: each item shows days left (green ok, orange soon, red past best) and a red Delete button. The top card shows the best temperature for everything inside, or warns when items need different cold (e.g. ice cream + bananas).
- Excel export: Items tab or History -> "Excel" chip, or Me -> "Export to Excel". Pick last 24 h / 7 days / 30 days. The .xlsx has sheets: Summary, Temperature log, Items, AI scans, Alerts. On Android it opens the share menu (WhatsApp, Gmail, Drive...); on a computer it downloads.
- Alerts: Me -> Alerts. Choose Telegram and/or Gmail. (WhatsApp is not supported.) Choose which alerts: too warm/too cold, door left open, too humid, back to normal. "Send test" sends a test through the box (box must be online). A problem must last 15 s before an alert; reminders every 10 minutes while it continues; a message when back to normal.
  * Telegram: open the ColdWatch bot and press Start, get your Id from @userinfobot, paste it.
  * Gmail: type the email address; check Spam the first time.
- Alarms: Too warm (> max +1 C), Too cold (< min -1 C), Door left open (longer than the door limit, default 60 s), Humid (above max humidity), Probe error (probe unplugged). The box beeps for temperature/door alarms; Frosty turns red.
- History: Me -> History: temperature + humidity chart, alerts sent, recent events.
- Admin: Device (limits, humidity max, door seconds, buzzer, fan), AI (Gemini key), Notify (Telegram bot token, Gmail relay), Users (make admin/user).
- Accounts: sign up with email + password on the welcome screen; "Forgot password?" sends a reset email. The first admin is set by the project owner in Firebase.
- Demo mode: try without an account, data is simulated.
- Hardware tips: power with a good 5 V 2 A adapter (weak USB makes the ESP32-CAM reset); WiFi must be 2.4 GHz; the probe goes inside, near the food.
`;

function foodTable() {
  return Object.values(FOOD).filter(f => f.en).map(f => `${f.en} (${f.zh}): ${f.min}..${f.max} C, ${ZONES[f.zone]?.en || f.zone}, keeps ${f.shelfEn}. Tip: ${f.tipEn}`).join("\n");
}
function liveContext() {
  const s = cw.state, l = s.live || {}, c = s.control || {}, inv = Object.values(s.inventory || {});
  const offline = s.mode === "live" && (!l.ts || Date.now() - l.ts > 60000);
  return `BOX RIGHT NOW (${s.mode === "demo" ? "demo, simulated" : "live"}): ${offline ? "OFFLINE (no data for over 1 minute)" : "online"}. ` +
    `Probe ${l.tempProbe ?? "?"} C, air ${l.tempAir ?? "?"} C, humidity ${l.humidity ?? "?"}%, door ${l.door ? "OPEN" : "closed"}, fan ${l.fan ? "on" : "off"}, ` +
    `alarm: ${l.alarm ? l.alarmText : "none"}. Mode range ${c.tempMin}..${c.tempMax} C (${c.profile || "custom"}). ` +
    `Items inside (${inv.length}): ${inv.map(i => `${i.item} [${i.category}]`).join(", ") || "none"}. ` +
    `User: ${s.user?.name || "guest"}, role ${s.user?.role || "user"}. Alerts on: ${["wa", "tg", "em"].filter(k => s.alertSub?.[k]?.on).join(", ") || "none"}.`;
}
function systemPrompt() {
  return `You are "Frosty", the friendly customer-support assistant inside the ColdWatch smart cold-storage app.
RULES:
1. Answer ONLY from the MANUAL, the FOOD TABLE and the BOX RIGHT NOW data below, plus well-established food-safety facts (fridge <= 4 C, freezer <= -18 C, 2-hour rule).
2. If the answer is not there, say you are not sure and suggest asking the admin. Never invent features, buttons, prices or numbers.
3. Reply in the same language the user writes in (Chinese -> Simplified Chinese, English -> English, Malay -> Malay).
4. Be short and practical: at most 5 short lines or 4 bullet steps, plain words, tell them exactly which tab/button to press.
5. For food safety risks (food left warm for hours, medicine/insulin warm) say clearly when to throw it away or ask a pharmacist. You are not a doctor.
6. Off-topic questions: politely bring it back to ColdWatch and food storage.

${MANUAL}
FOOD TABLE (correct storage temperatures):
${foodTable()}

${liveContext()}`;
}

async function ask(question, history = []) {
  const key = cw.state.ai?.geminiKey;
  if (!key) return { text: offlineAnswer(question), by: "FAQ" };
  const contents = [...history.slice(-10).map(m => ({ role: m.role, parts: [{ text: m.text }] })), { role: "user", parts: [{ text: question }] }];
  let last = "";
  for (const m of MODELS) {
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), m.startsWith("gemma") ? 20000 : 25000);
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { method: "POST", signal: ctl.signal,
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: systemPrompt() }] }, contents, generationConfig: { temperature: .3, maxOutputTokens: 700 } }) });
      if (r.ok) {
        const j = await r.json(), parts = j.candidates?.[0]?.content?.parts || [];
        const text = parts.filter(p => !p.thought).map(p => p.text || "").join("").trim();
        if (text) return { text, by: m.startsWith("gemma") ? "Gemma 4 (open model)" : "Gemini" };
      } else last = `${r.status}`;
    } catch (e) { last = e.name === "AbortError" ? "timeout" : e.message; }
    finally { clearTimeout(to); }
  }
  return { text: offlineAnswer(question), by: `FAQ (${last})`, failed: true };
}

// When there is no key / no internet: match the question against built-in answers.
const FAQ = [
  [/offline|离线|没有数据|no data|wifi/i, "Offline means no data for over 1 minute. Check the box has 5 V power and is on 2.4 GHz WiFi, then wait 30 seconds.", "离线 = 超过 1 分钟没收到数据。请检查箱子有 5V 电源、连的是 2.4GHz WiFi，然后等 30 秒。"],
  [/delete|remove|删除|移除/i, "Scan tab: press the red \"Delete scan\" button, or Delete on a row in Recent scans. Items tab: press the red Delete on the item.", "识别页：按红色「删除这次识别」，或在「最近识别」那一行按删除。物品页：按物品上的红色删除。"],
  [/excel|export|导出|表格|report|报表/i, "Items or History page → \"📊 Excel\", or Me → Export to Excel. Pick 24 h / 7 days / 30 days.", "物品页或记录页 → 「📊 Excel」，或 我的 → 导出 Excel，选 24 小时 / 7 天 / 30 天。"],
  [/whatsapp|telegram|gmail|email|alert|通知|警报|提醒/i, "Me → Alerts. Turn on Telegram or Gmail (or both), fill in the details, Save, then Send test.", "我的 → 警报通知。打开 Telegram 或 Gmail（可以两个都要），填资料，保存，再按「发送测试」。"],
  [/ice ?cream|雪糕|冰淇淋|frozen|冷冻/i, "Ice cream and frozen food: −25 to −18 °C (Freezer mode).", "雪糕和冷冻食品：−25 到 −18°C（冷冻模式）。"],
  [/scan|camera|拍|识别|photo/i, "Scan tab → \"Use phone camera\" or \"Use box camera\". The AI names the item and tells you the right temperature.", "识别页 → 「用手机拍」或「用箱子摄像头」。AI 会认出物品并告诉你适合的温度。"],
  [/mode|温度|temperature|几度/i, "Home → Mode, pick the zone. Freezer −25…−18, Chiller 0…4, Fridge 2…8, Cool room 8…15 °C.", "首页 → 模式，选择：冷冻 −25…−18、冷藏 0…4、冷藏 2…8、阴凉 8…15°C。"],
];
function offlineAnswer(q) {
  const hit = FAQ.find(([re]) => re.test(q));
  if (hit) return zh() ? hit[2] : hit[1];
  return zh() ? "我还不确定答案。可以试试问：怎么删除识别？怎么导出 Excel？怎么设置 Telegram 通知？或者联系管理员。"
              : "I'm not sure about that yet. Try: how do I delete a scan? how do I export Excel? how do I set up Telegram alerts? Or ask your admin.";
}

// light formatting: **bold**, bullet lines, line breaks (everything escaped first)
const fmt = s => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/^\s*[-*•]\s+/gm, "• ").replace(/\n/g, "<br>");

const SUGGEST = { en: ["Why is my box offline?", "How do I delete a scan?", "Export Excel for my customer", "Set up Telegram alerts", "Where should ice cream go?"],
  zh: ["为什么显示离线？", "怎么删除识别记录？", "怎么导出 Excel 给客户？", "怎么设置 Telegram 通知？", "雪糕要放几度？"] };
const TXT = {
  en: { online: "Online", faq: "Quick answers", hi: "Hi, I'm Frosty", sub: "Ask me about your box.", ph: "Ask Frosty…", retry: "Try AI again", busy: "AI was busy · quick answer", newc: "New chat", close: "Close", send: "Send", open: "Chat with Frosty", typing: "Frosty is typing" },
  zh: { online: "在线", faq: "快速解答", hi: "你好，我是 Frosty", sub: "箱子的问题都可以问我。", ph: "问 Frosty…", retry: "再问一次 AI", busy: "AI 忙碌 · 先看常见答案", newc: "新对话", close: "关闭", send: "发送", open: "和 Frosty 聊天", typing: "Frosty 正在输入" } };
const T = k => TXT[zh() ? "zh" : "en"][k];
const I = {
  send: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>`,
  redo: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.6-5.9M20 4v5h-5"/></svg>`,
  x: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>`,
  down: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>`,
};
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const phone = () => matchMedia("(max-width: 900px)").matches;

export function mountSupport() {
  if (document.getElementById("cwHelp")) return;
  document.body.insertAdjacentHTML("beforeend", `
    <button class="help-fab" id="cwHelp" aria-haspopup="dialog" aria-expanded="false" aria-controls="cwChat" hidden>${mascot({ mood: "happy", size: 46 })}<span class="help-dot"></span></button>
    <section class="help" id="cwChat" role="dialog" aria-modal="false" aria-labelledby="cwChatT" hidden>
      <header class="help-top">
        <div class="who"><span class="help-av">${mascot({ mood: "happy", size: 38 })}</span>
          <div><b id="cwChatT">Frosty</b><span class="help-st" id="cwChatS"><i></i><em></em></span></div></div>
        <button class="help-ic" id="cwChatNew" type="button">${I.redo}</button>
        <button class="help-ic" id="cwChatX" type="button"><span class="ic-x">${I.x}</span><span class="ic-down">${I.down}</span></button>
      </header>
      <div class="help-log" id="cwLog" role="log" aria-live="polite" aria-relevant="additions"></div>
      <form class="help-in" id="cwForm">
        <textarea id="cwQ" rows="1" maxlength="500" enterkeyhint="send" autocomplete="off"></textarea>
        <button class="help-send" id="cwSend" type="submit" disabled>${I.send}</button>
      </form>
    </section>`);
  const $ = id => document.getElementById(id);
  const fab = $("cwHelp"), box = $("cwChat"), log = $("cwLog"), q = $("cwQ"), sendB = $("cwSend");
  const toBottom = () => log.scrollTo({ top: log.scrollHeight, behavior: reduced() ? "auto" : "smooth" });

  // one message row; bot rows show Frosty's face only on the first of a run
  const row = (m, i) => {
    const bot = m.role !== "user", prev = msgs[i - 1], first = bot && (!prev || prev.role === "user");
    const meta = m.failed
      ? `<div class="msg-meta warn">${esc(T("busy"))}</div>${i === msgs.length - 1 ? `<button type="button" class="help-retry" data-i="${i}">${I.redo}<span>${esc(T("retry"))}</span></button>` : ""}`
      : (bot && m.by ? `<div class="msg-meta">${esc(m.by)}</div>` : "");
    return `<div class="msg-row ${bot ? "bot" : "me"}${first ? " first" : ""}">${bot ? `<span class="msg-av">${first ? mascot({ mood: m.failed ? "think" : "happy", size: 30 }) : ""}</span>` : ""}<div class="msg-col"><div class="msg ${bot ? "bot" : "me"}">${fmt(m.text)}</div>${meta}</div></div>`;
  };
  const typing = () => `<div class="msg-row bot first" id="cwTyping"><span class="msg-av">${mascot({ mood: "think", size: 30 })}</span><div class="msg-col"><div class="msg bot typing" role="status" aria-label="${esc(T("typing"))}"><i></i><i></i><i></i></div></div></div>`;
  const welcome = () => `<div class="help-hello">${mascot({ mood: "wave", size: 92 })}<h3>${esc(T("hi"))}</h3><p>${esc(T("sub"))}</p>
      <div class="help-sug">${SUGGEST[zh() ? "zh" : "en"].map(s => `<button type="button" class="help-q">${esc(s)}</button>`).join("")}</div></div>`;

  const paintHead = () => {
    const ai = !!cw.state.ai?.geminiKey, st = $("cwChatS");
    st.className = "help-st" + (ai ? "" : " faq");
    st.querySelector("em").textContent = ai ? T("online") : T("faq");
    $("cwChatNew").setAttribute("aria-label", T("newc")); $("cwChatNew").title = T("newc");
    $("cwChatNew").hidden = !msgs.length;
    $("cwChatX").setAttribute("aria-label", T("close")); $("cwChatX").title = T("close");
    sendB.setAttribute("aria-label", T("send"));
    fab.setAttribute("aria-label", T("open"));
    q.placeholder = T("ph"); q.setAttribute("aria-label", T("ph"));
  };
  const paint = () => {
    paintHead();
    log.innerHTML = msgs.length ? msgs.map(row).join("") + (busy ? typing() : "") : welcome();
    log.scrollTop = msgs.length ? log.scrollHeight : 0;
  };
  const canSend = () => { sendB.disabled = busy || !q.value.trim(); };
  const grow = () => { q.style.height = "auto"; q.style.height = Math.min(q.scrollHeight, 120) + "px"; };

  // phones: keep the input above the on-screen keyboard (visualViewport shrinks when it opens)
  const vv = window.visualViewport;
  const fit = () => {
    if (!open || !phone() || !vv) { box.style.height = ""; box.style.top = ""; return; }
    box.style.height = vv.height + "px"; box.style.top = vv.offsetTop + "px";
    if (document.activeElement === q) log.scrollTop = log.scrollHeight;
  };
  vv?.addEventListener("resize", fit); vv?.addEventListener("scroll", fit);

  const setOpen = v => {
    open = v; box.hidden = !v; fab.setAttribute("aria-expanded", v); document.body.classList.toggle("help-open", v);
    if (v) { paint(); fit(); if (!phone()) setTimeout(() => q.focus(), 60); }
    else { fit(); if (!fab.hidden) fab.focus({ preventScroll: true }); }
  };

  const run = async (text, history) => {
    busy = true; canSend();
    log.insertAdjacentHTML("beforeend", typing()); toBottom();
    const a = await ask(text, history);
    msgs.push({ role: "model", text: a.text, by: a.by, failed: a.failed });
    busy = false; $("cwTyping")?.remove();
    if (!open) return canSend();
    log.insertAdjacentHTML("beforeend", row(msgs.at(-1), msgs.length - 1));
    // long answer: show its start, not only its end
    const last = log.lastElementChild;
    last?.scrollIntoView({ block: last.offsetHeight > log.clientHeight * .7 ? "start" : "end", behavior: reduced() ? "auto" : "smooth" });
    canSend(); paintHead();
  };
  const send = async text => {
    text = text.trim(); if (!text || busy) return;
    const history = msgs.slice();
    log.querySelectorAll(".help-retry").forEach(b => b.remove());
    if (!msgs.length) log.innerHTML = "";
    msgs.push({ role: "user", text }); q.value = ""; grow();
    log.insertAdjacentHTML("beforeend", row(msgs.at(-1), msgs.length - 1)); paintHead();
    await run(text, history);
  };
  const retry = async i => {
    if (busy || !msgs[i]?.failed || !msgs[i - 1] || i !== msgs.length - 1) return;
    const text = msgs[i - 1].text;
    msgs.splice(i, 1); log.querySelectorAll(".msg-row")[i]?.remove();
    await run(text, msgs.slice(0, i - 1));
  };

  fab.onclick = () => setOpen(!open);
  $("cwChatX").onclick = () => setOpen(false);
  $("cwChatNew").onclick = () => { if (!busy) { msgs = []; paint(); if (!phone()) q.focus(); } };
  $("cwForm").onsubmit = e => { e.preventDefault(); send(q.value); };
  q.addEventListener("input", () => { grow(); canSend(); });
  q.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(q.value); } });
  q.addEventListener("focus", () => setTimeout(fit, 250));
  log.onclick = e => {
    const s = e.target.closest(".help-q"); if (s) return send(s.textContent);
    const r = e.target.closest(".help-retry"); if (r) retry(+r.dataset.i);
  };
  addEventListener("keydown", e => { if (e.key === "Escape" && open) setOpen(false); });
  cw.on("user", u => { fab.hidden = !u; if (!u) { setOpen(false); msgs = []; } });
}
