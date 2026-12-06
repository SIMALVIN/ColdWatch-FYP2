// ColdWatch data layer — Firebase (live) or in-memory simulator (demo).
import { FOOD, CATEGORY_LIST, normaliseCategory, assess } from "./foodkb.js";

const CFG = window.CW_CONFIG || { firebase: {}, deviceId: "coldwatch-01" };
export const HAS_FIREBASE = !!(CFG.firebase && CFG.firebase.apiKey);
const FB_VER = "10.12.2";

export const safeGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
export const safeSet = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

// ---------------------------------------------------------------- store
const L = {};
export const state = {
  mode: null,              // "demo" | "live"
  user: null,              // { uid, name, email, role }
  live: null, history: [], analysis: null, camera: null, inventory: {}, users: {},
  control: { tempMin: 0, tempMax: 4, humMax: 90, doorMaxSec: 60, buzzer: true, fanMode: "auto", profile: "chill" },
  ai: { geminiKey: "", geminiModel: "gemini-flash-lite-latest", deepseekKey: "", deepseekModel: "deepseek-v4-flash" },
  scans: [],               // recent scan results [{id, ...}]
  alertSub: null,          // this user's alert channels
  alertCfg: null,          // admin: bot token / gmail relay
  alertPub: null,          // public: telegram bot username
  alertsLog: [],           // alerts the box has sent
};
export function on(evt, fn) { (L[evt] ||= []).push(fn); if (state[evt] !== undefined && state[evt] !== null) fn(state[evt]); return () => L[evt] = L[evt].filter(f => f !== fn); }
function emit(evt, v) { state[evt] = v; (L[evt] || []).forEach(f => f(v)); }

let fb = null, timers = [];

// ---------------------------------------------------------------- firebase
async function loadFirebase() {
  if (fb) return fb;
  const [app, auth, db] = await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-auth.js`),
    import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-database.js`)]);
  const a = app.initializeApp(CFG.firebase);
  fb = { auth, a: auth.getAuth(a), ...db, db: db.getDatabase(a), base: `devices/${CFG.deviceId}` };
  return fb;
}
const R = p => fb.ref(fb.db, p);

export async function watchAuth(cb) {
  if (!HAS_FIREBASE) return cb(null);
  await loadFirebase();
  fb.auth.onAuthStateChanged(fb.a, async u => {
    if (!u) { if (state.mode === "live") stop(); return cb(null); }
    let snap = await fb.get(R(`users/${u.uid}`));
    if (!snap.exists()) { await fb.set(R(`users/${u.uid}`), { name: u.email.split("@")[0], email: u.email, role: "user", createdAt: Date.now() }); snap = await fb.get(R(`users/${u.uid}`)); }
    const p = snap.val();
    startLive({ uid: u.uid, name: p.name, email: u.email, role: p.role || "user" });
    cb(state.user);
  });
}
export async function signIn(email, pw) { await loadFirebase(); return fb.auth.signInWithEmailAndPassword(fb.a, email, pw); }
export async function signUp(name, email, pw) {
  await loadFirebase();
  const c = await fb.auth.createUserWithEmailAndPassword(fb.a, email, pw);
  await fb.set(R(`users/${c.user.uid}`), { name, email, role: "user", createdAt: Date.now() });
}
export async function resetPw(email) { await loadFirebase(); return fb.auth.sendPasswordResetEmail(fb.a, email); }
export async function signOut() { if (state.mode === "demo") { stop(); return; } if (fb) await fb.auth.signOut(fb.a); stop(); }

function startLive(user) {
  stop(); state.mode = "live"; emit("user", user);
  const b = fb.base, sub = (p, f) => timers.push(fb.onValue(R(p), f));
  sub(`${b}/live`, s => s.exists() && emit("live", s.val()));
  sub(`${b}/control`, s => s.exists() && emit("control", { ...state.control, ...s.val() }));
  sub(`${b}/analysis/latest`, s => s.exists() && emit("analysis", s.val()));
  sub(`${b}/camera`, s => s.exists() && emit("camera", s.val()));
  sub(`${b}/inventory`, s => emit("inventory", s.val() || {}));
  sub(`config/ai`, s => s.exists() && emit("ai", { ...state.ai, ...s.val() }));
  timers.push(fb.onValue(fb.query(R(`${b}/history`), fb.limitToLast(240)), s => emit("history", s.exists() ? Object.values(s.val()) : [])));
  timers.push(fb.onValue(fb.query(R(`${b}/analysis/history`), fb.limitToLast(30)), s => emit("scans", withIds(s.val()).sort((x, y) => (y.ts || 0) - (x.ts || 0)))));
  timers.push(fb.onValue(fb.query(R(`${b}/alerts`), fb.limitToLast(50)), s => emit("alertsLog", withIds(s.val()).sort((x, y) => (y.ts || 0) - (x.ts || 0)))));
  sub(`alerts/subs/${user.uid}`, s => emit("alertSub", s.val() || {}));
  sub(`alerts/pub`, s => emit("alertPub", s.val() || {}));
  if (user.role === "admin") { sub(`users`, s => emit("users", s.val() || {})); sub(`alerts/cfg`, s => emit("alertCfg", s.val() || {})); }
}
const withIds = o => Object.entries(o || {}).map(([id, v]) => ({ id, ...v }));

function stop() {
  timers.forEach(t => typeof t === "function" ? t() : clearInterval(t)); timers = [];
  state.mode = null; emit("user", null);
}

// ---------------------------------------------------------------- actions
export async function saveControl(patch) {
  emit("control", { ...state.control, ...patch });
  if (state.mode === "live") await fb.update(R(`${fb.base}/control`), patch);
}
export async function saveAI(patch) {
  emit("ai", { ...state.ai, ...patch });
  if (state.mode === "live") await fb.update(R(`config/ai`), patch); else safeSet("cw-demo-ai", JSON.stringify(state.ai));
}
export async function setRole(uid, role) {
  const u = { ...state.users, [uid]: { ...state.users[uid], role } }; emit("users", u);
  if (state.mode === "live") await fb.set(R(`users/${uid}/role`), role);
}
export async function requestScan() {
  if (state.mode === "live") return fb.update(R(`${fb.base}/control`), { scanRequest: Date.now() });
  emit("live", { ...state.live, ai: "detecting" });
  await new Promise(r => setTimeout(r, 2200));
  const a = demoAnalysis(); a.trigger = "box"; a.id = "s" + Date.now();   // box scans are not auto-added (user taps Add)
  emit("analysis", a); emit("scans", [a, ...state.scans]); emit("live", { ...state.live, ai: "done" });
  return a;
}
export async function addItem(a) {
  const it = { item: a.item, category: a.category, emoji: (FOOD[a.category] || FOOD.unknown).emoji, addedAt: Date.now(),
    by: state.user?.name || "box", thumb: a.thumb || null };
  if (state.mode === "live") { const r = await fb.push(R(`${fb.base}/inventory`), it); return r.key; }
  const id = "d" + Date.now(); emit("inventory", { ...state.inventory, [id]: it }); return id;
}
export async function removeItem(id) {
  const inv = { ...state.inventory }; delete inv[id]; emit("inventory", inv);
  if (state.mode === "live") await fb.remove(R(`${fb.base}/inventory/${id}`));
}
// Delete a scan: its photo, its result, and the item it added (if still on the list).
export async function deleteScan(a, { keepItem = false } = {}) {
  if (!a) return;
  if (!keepItem && a.itemId && state.inventory?.[a.itemId]) await removeItem(a.itemId);
  emit("scans", state.scans.filter(x => x.id !== a.id));
  const isLatest = !!state.analysis && (state.analysis.id === a.id || state.analysis.ts === a.ts);
  if (isLatest) { emit("analysis", null); emit("camera", null); }
  if (state.mode !== "live") return;
  if (a.id) await fb.remove(R(`${fb.base}/analysis/history/${a.id}`));
  if (isLatest) { await fb.remove(R(`${fb.base}/analysis/latest`)); await fb.remove(R(`${fb.base}/camera`)); }
}
// Clear the scan log only - items already on the list stay.
export async function clearScans() { for (const a of [...state.scans]) await deleteScan(a, { keepItem: true }); }
// A box-camera scan isn't added automatically (the door closes many times a day) - the user taps "Add".
export async function addScanToItems(a) {
  const itemId = await addItem(a), upd = { ...a, itemId };
  emit("analysis", upd); emit("scans", state.scans.map(x => x.id === a.id ? upd : x));
  if (state.mode === "live" && a.id) {
    await fb.update(R(`${fb.base}/analysis/history/${a.id}`), { itemId });
    if (state.analysis?.id === a.id) await fb.update(R(`${fb.base}/analysis/latest`), { itemId });
  }
  return itemId;
}

// ---------------------------------------------------------------- alerts (WhatsApp / Telegram / Gmail - sent by the box)
export async function saveAlertSub(subs) {
  const v = { ...subs, name: state.user?.name || "", updatedAt: Date.now() }; emit("alertSub", v);
  if (state.mode === "live") await fb.set(R(`alerts/subs/${state.user.uid}`), v); else safeSet("cw-demo-alert", JSON.stringify(v));
}
export async function saveAlertCfg(cfg, pub) {
  emit("alertCfg", { ...state.alertCfg, ...cfg }); emit("alertPub", { ...state.alertPub, ...pub });
  if (state.mode === "live") { await fb.update(R(`alerts/cfg`), cfg); await fb.update(R(`alerts/pub`), pub); }
}
// Ask the box to send a test message to every channel this user turned on.
export async function testAlert() {
  if (state.mode === "live") return fb.update(R(`${fb.base}/control`), { testAlert: Date.now(), testAlertUid: state.user.uid });
  emit("alertsLog", [{ id: "t" + Date.now(), type: "Test", text: "Test alert (demo)", ts: Date.now(), sent: "demo" }, ...state.alertsLog]);
}

// ---------------------------------------------------------------- export data (for Excel)
export async function exportData(days = 7) {
  const from = Date.now() - days * 864e5;
  let readings = state.history, scans = state.scans, alerts = state.alertsLog;
  if (state.mode === "live") {
    const q = (p, n) => fb.get(fb.query(R(`${fb.base}/${p}`), fb.orderByChild("ts"), fb.startAt(from), fb.limitToLast(n)));
    const [h, s, a] = await Promise.all([q("history", 50000), q("analysis/history", 2000), q("alerts", 5000)]);
    readings = Object.values(h.val() || {}); scans = withIds(s.val()); alerts = withIds(a.val());
  }
  const by = (x, y) => (x.ts || 0) - (y.ts || 0), inRange = r => (r.ts || 0) >= from;
  return { readings: readings.filter(inRange).sort(by), scans: scans.filter(inRange).sort(by), alerts: alerts.filter(inRange).sort(by),
    items: withIds(state.inventory), control: state.control, live: state.live, user: state.user, from, to: Date.now() };
}

// ---------------------------------------------------------------- AI (free: Gemini; optional DeepSeek)
const parseJSON = s => { try { return JSON.parse(String(s).replace(/^\s*```(json)?|```\s*$/g, "").trim()); } catch { return {}; } };
// Free Gemini models are sometimes busy (503/429) - fall back to the next one instead of failing the scan.
// flash-lite answers a photo in ~1-2 s; full Flash is often overloaded (measured 30 s - 3 min), so it is only the backup.
const GEMINI_FALLBACK = ["gemini-flash-lite-latest", "gemini-flash-latest"];
async function gemini(parts, key, model) {
  let last = "";
  for (const m of [...new Set([model, ...GEMINI_FALLBACK])]) {
    let r;
    try { r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
      signal: AbortSignal.timeout(20000),   // a busy model must not freeze the scan - try the next one
      method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseMimeType: "application/json", temperature: .2 } }) });
    } catch (e) { last = `Gemini ${m}: no answer in 20 s`; continue; }
    if (r.ok) { const j = await r.json(); return { ...parseJSON(j.candidates?.[0]?.content?.parts?.[0]?.text), _model: m }; }
    last = `Gemini ${r.status}: ${(await r.text()).slice(0, 140)}`;
    if (![404, 429, 500, 503].includes(r.status)) break;     // e.g. bad key - other models won't help
  }
  throw new Error(last);
}
async function deepseek(prompt, key, model) {
  const r = await fetch("https://api.deepseek.com/chat/completions", { method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
    body: JSON.stringify({ model, response_format: { type: "json_object" }, messages: [
      { role: "system", content: "You are a cold-chain food safety expert. Answer in JSON only." }, { role: "user", content: prompt }] }) });
  if (!r.ok) throw new Error(`DeepSeek ${r.status}`);
  const j = await r.json(); return parseJSON(j.choices?.[0]?.message?.content);
}

export async function analyzeImage(file, lang = "en") {
  const dataUrl = await readAsDataURL(file), small = await shrink(dataUrl, 768), b64 = small.split(",")[1];
  const thumb = await shrink(dataUrl, 160);
  emit("camera", { img: b64, trigger: "phone", ts: Date.now() });
  const k = state.ai;
  if (!k.geminiKey) {
    if (state.mode === "demo") { await new Promise(r => setTimeout(r, 1600)); const a = { ...demoAnalysis(), thumb, id: "s" + Date.now() };
      a.itemId = await addItem(a); emit("analysis", a); emit("scans", [a, ...state.scans]); return a; }
    throw new Error(lang === "zh" ? "管理员还没设置 AI 密钥（Admin → AI）。" : "No AI key yet. An admin can add a free Gemini key in Admin → AI.");
  }
  const zh = lang === "zh", c = state.control, now = state.live?.tempProbe, model = k.geminiModel || "gemini-flash-lite-latest";
  const v = await gemini([{ text:
    `You are the vision brain of a smart cold-storage box (fridge/freezer). Look carefully at the photo: read any label, brand or packaging text, ` +
    `then decide what the MAIN item is, whether it is food, and whether it is frozen, chilled, fresh, cooked or shelf-stable. ` +
    `Be specific (e.g. "Frozen chicken nuggets", "Fresh milk 1 L", "Ripe banana"), never vague like "food" or "package". ` +
    `Choose category from exactly this list: ${CATEGORY_LIST}. Frozen packs (nuggets, dumplings, frozen meat, ice cream) must use a frozen category. ` +
    `The box is now ${now ?? "unknown"} C and set to ${c.tempMin}..${c.tempMax} C. ` +
    `Reply ONLY JSON {"item":string,"brand":string or "","isFood":boolean,"state":"frozen"|"chilled"|"fresh"|"cooked"|"shelf-stable"|"not food",` +
    `"category":string,"confidence":0-1,"description":short string,"idealMin":number,"idealMax":number,"keeps":short string,` +
    `"recommendation":one short sentence saying exactly what to do with it in THIS box right now,"tips":[3 short practical strings]}. ` +
    `If it is not food or medicine, set isFood=false, category="unknown" and say in recommendation whether it needs cold storage at all.` +
    (zh ? " Write item, description, keeps, recommendation and tips in Simplified Chinese." : " Use simple English.") },
    { inline_data: { mime_type: "image/jpeg", data: b64 } }], k.geminiKey, model);
  const category = v.isFood === false ? "unknown" : normaliseCategory(v.category, v.item);
  let tips = v.tips || [], advisor = v._model === model ? "Gemini" : `Gemini (${v._model})`;
  if (k.deepseekKey) {
    try { const d = await deepseek(`Item: ${v.item} (${category}). Box temperature now ${state.live?.tempProbe ?? "?"} C. Give 3 short storage tips for normal people as JSON {"tips":[...]}` + (zh ? " in Simplified Chinese." : "."), k.deepseekKey, k.deepseekModel);
      if (d.tips?.length) { tips = d.tips; advisor = "Gemini + DeepSeek"; } } catch {}
  }
  const a = { item: v.item || "Unknown", brand: v.brand || "", isFood: v.isFood !== false, foodState: v.state || "", category,
    confidence: v.confidence || 0, description: v.description || "", recommendation: v.recommendation || "", keeps: v.keeps || "",
    aiMin: num(v.idealMin), aiMax: num(v.idealMax), tips, advisor, trigger: "phone", ts: Date.now(), thumb };
  // food/medicine from a phone scan goes straight onto the item list (the result card has a Delete button)
  a.itemId = a.isFood ? await addItem(a) : null;
  if (state.mode === "live") {
    const { thumb: _, ...rest } = a, r = await fb.push(R(`${fb.base}/analysis/history`), rest); a.id = r.key;
    await fb.set(R(`${fb.base}/analysis/latest`), { ...rest, id: a.id });
  } else { a.id = "s" + Date.now(); emit("scans", [a, ...state.scans]); }
  emit("analysis", a);
  return a;
}
const num = x => (typeof x === "number" && isFinite(x)) ? x : null;
const readAsDataURL = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
function shrink(dataUrl, max) {
  return new Promise(res => { const im = new Image(); im.onload = () => { const s = Math.min(1, max / Math.max(im.width, im.height));
    const c = document.createElement("canvas"); c.width = im.width * s; c.height = im.height * s;
    c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL("image/jpeg", .82)); }; im.src = dataUrl; });
}

// ---------------------------------------------------------------- DEMO
const DEMO_SCANS = [
  { item: "Vanilla ice cream", category: "ice_cream", confidence: .95, description: "500 ml tub" },
  { item: "Chicken breast", category: "poultry", confidence: .9, description: "Fresh, wrapped" },
  { item: "Fresh milk", category: "dairy", confidence: .93, description: "1 L carton" },
  { item: "Banana", category: "tropical_fruit", confidence: .97, description: "Bunch of 5" },
  { item: "Insulin pen", category: "medicine", confidence: .82, description: "Unopened" },
  { item: "Lettuce", category: "leafy_veg", confidence: .88, description: "Green leaf" },
];
let demoI = 0;
function demoAnalysis() { const d = DEMO_SCANS[demoI++ % DEMO_SCANS.length], f = FOOD[d.category];
  return { ...d, isFood: true, tips: [f.tipEn], advisor: "Gemini (demo)", trigger: "demo", ts: Date.now(),
    recommendation: `Keep it at ${f.min}…${f.max} °C.` }; }

export function startDemo(role = "user") {
  stop(); state.mode = "demo";
  try { const s = JSON.parse(safeGet("cw-demo-ai") || "null"); if (s) state.ai = { ...state.ai, ...s }; } catch {}
  emit("user", { uid: "demo", name: role === "admin" ? "Admin (demo)" : "Guest", email: "demo@coldwatch.app", role });
  emit("users", {
    u1: { name: "Sim Zhe An", email: "zhean@coldwatch.app", role: "admin", createdAt: Date.now() - 864e5 * 30 },
    u2: { name: "Aisyah", email: "aisyah@kedai.my", role: "user", createdAt: Date.now() - 864e5 * 9 },
    u3: { name: "Mr Tan", email: "tan@clinic.my", role: "user", createdAt: Date.now() - 864e5 * 2 } });
  const now = Date.now();
  emit("inventory", {
    a: { item: "Fresh milk", category: "dairy", emoji: "🥛", addedAt: now - 864e5 * 2, by: "Aisyah" },
    b: { item: "Chicken breast", category: "poultry", emoji: "🍗", addedAt: now - 864e5 * 1.6, by: "Mr Tan" },
    c: { item: "Lettuce", category: "leafy_veg", emoji: "🥬", addedAt: now - 864e5 * 3, by: "Aisyah" },
  });
  const first = { ...DEMO_SCANS[2], id: "s0", isFood: true, tips: [FOOD.dairy.tipEn], advisor: "Gemini (demo)", ts: now - 36e5, itemId: "a", trigger: "phone" };
  emit("analysis", first); emit("scans", [first]);
  try { emit("alertSub", JSON.parse(safeGet("cw-demo-alert") || "{}")); } catch { emit("alertSub", {}); }
  emit("alertPub", { telegramBot: "ColdWatchDemoBot", gmailReady: true }); emit("alertCfg", {});
  emit("alertsLog", [{ id: "x1", type: "Door left open", text: "Door left open for 75 s", temp: 4.2, ts: now - 5 * 36e5, sent: "Telegram, Gmail" }]);
  const hist = [];
  for (let i = 240; i > 0; i--) hist.push({ t: +(2.4 + Math.sin(i / 18) * 1.1 + (Math.random() - .5) * .25).toFixed(2), h: +(78 + Math.sin(i / 25) * 6).toFixed(1), d: 0, ts: now - i * 6e4 });
  emit("history", hist);
  let tp = 2.6, hu = 80, door = false, doorSince = 0, fan = false, tick = 0;
  const step = () => {
    tick++; if (tick % 24 === 0) { door = !door; doorSince = Date.now(); }
    const c = state.control, mid = (c.tempMin + c.tempMax) / 2;
    tp += (mid - tp) * .04 + (door ? .22 : 0) + (fan ? -.08 : 0) + (Math.random() - .5) * .06;
    hu = Math.max(55, Math.min(95, hu + (door ? .6 : -.15) + (Math.random() - .5)));
    fan = c.fanMode === "on" ? true : c.fanMode === "off" ? false : tp > c.tempMax ? true : tp < c.tempMax - .5 ? false : fan;
    const openSec = door ? (Date.now() - doorSince) / 1000 : 0;
    let alarmText = "";
    if (tp > c.tempMax + 1) alarmText = "Too warm"; else if (tp < c.tempMin - 1) alarmText = "Too cold";
    else if (openSec > c.doorMaxSec) alarmText = "Door left open"; else if (hu > c.humMax) alarmText = "Humid";
    emit("live", { tempProbe: +tp.toFixed(2), tempAir: +(tp + 1.2).toFixed(2), humidity: +hu.toFixed(1), door, doorSince, fan,
      alarm: !!alarmText, alarmText, rssi: -57, ai: state.live?.ai === "detecting" ? "detecting" : "idle", ts: Date.now() });
    if (tick % 8 === 0) { hist.push({ t: +tp.toFixed(2), h: +hu.toFixed(1), d: door ? 1 : 0, ts: Date.now() }); hist.shift(); emit("history", [...hist]); }
  };
  step(); timers.push(setInterval(step, 1500));
}

export { assess };
