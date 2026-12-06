// ColdWatch PC bridge: reads the board's local /data page every 5 s and uploads it to Firebase
// exactly like the ColdWatch firmware does (devices/<id>/live every 5 s, /history every 60 s).
// Use it while the board still runs the older "cam-station" program; the real firmware uploads by itself.
//   node tools/bridge.js 10.117.12.73
// Firebase settings and the device login are read from firmware/include/config.h (never hard-coded here).
const fs = require("fs"), path = require("path");
const BOARD = process.argv[2] || "10.117.12.73";
const cfg = fs.readFileSync(path.join(__dirname, "..", "firmware", "include", "config.h"), "utf8");
const def = k => (new RegExp(`#define\\s+${k}\\s+"([^"]*)"`).exec(cfg) || [])[1];
const KEY = def("FIREBASE_API_KEY"), DB = def("FIREBASE_DB_URL"), EMAIL = def("DEVICE_EMAIL"), PASS = def("DEVICE_PASSWORD"), ID = def("DEVICE_ID") || "coldwatch-01";
if (!KEY || !DB || !EMAIL || !PASS) { console.error("config.h is missing Firebase settings"); process.exit(1); }

let token = "", tokenAt = 0, lastHist = 0, ctl = { tempMin: 0, tempMax: 8, humMax: 90 }, alarmText = "";
async function login() {
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${KEY}`,
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: EMAIL, password: PASS, returnSecureToken: true }) });
  const j = await r.json(); if (!j.idToken) throw new Error("Firebase login failed: " + (j.error?.message || r.status));
  token = j.idToken; tokenAt = Date.now(); console.log(time(), "Firebase login OK");
}
const time = () => new Date().toLocaleTimeString();
const url = p => `${DB}/devices/${ID}${p}.json?auth=${token}`;
async function db(method, p, body) {
  if (!token || Date.now() - tokenAt > 50 * 60e3) await login();
  const r = await fetch(url(p), { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) throw new Error(`${method} ${p} -> ${r.status}`); return r.json();
}
const n = v => (typeof v === "number" && isFinite(v)) ? v : null;

async function tick() {
  let d;
  try { d = await (await fetch(`http://${BOARD}/data`, { signal: AbortSignal.timeout(4000) })).json(); }
  catch { console.log(time(), "board not reachable at", BOARD); return; }
  try {
    const c = await db("GET", "/control"); if (c) ctl = { ...ctl, ...c };
    const t = n(d.ds18b20) ?? n(d.dht_temp), hum = n(d.dht_hum);
    // same alarm rules as the firmware (no door switch on this build)
    alarmText = t !== null && t > ctl.tempMax + 1 ? "Too warm" : t !== null && t < ctl.tempMin - 1 ? "Too cold"
      : hum !== null && hum > ctl.humMax ? "Humid" : n(d.ds18b20) === null ? "Probe error" : "";
    await db("PATCH", "/live", { tempProbe: n(d.ds18b20), tempAir: n(d.dht_temp), humidity: n(d.dht_hum), door: false, fan: !!d.relay,
      alarm: !!alarmText, alarmText, rssi: d.rssi ?? null, ai: "idle", source: "bridge", ts: { ".sv": "timestamp" } });
    if (Date.now() - lastHist > 60e3) { lastHist = Date.now();
      await db("POST", "/history", { t: n(d.ds18b20), a: n(d.dht_temp), h: n(d.dht_hum), d: 0, ts: { ".sv": "timestamp" } }); }
    console.log(time(), `uploaded  probe ${d.ds18b20}°C  air ${d.dht_temp}°C  hum ${d.dht_hum}%${alarmText ? "  ALARM: " + alarmText : ""}`);
  } catch (e) { console.log(time(), "upload error:", e.message); token = ""; }
}
(async () => {
  console.log(`ColdWatch bridge: ${BOARD} -> ${DB} (${ID}). Ctrl+C to stop.`);
  await db("PATCH", "/info", { ip: BOARD, fw: "cam-station via PC bridge", boot: { ".sv": "timestamp" } });
  await tick(); setInterval(tick, 5000);
})().catch(e => { console.error(e.message); process.exit(1); });
