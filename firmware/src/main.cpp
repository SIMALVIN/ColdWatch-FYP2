// =====================================================================
//  ColdWatch - Smart Cold Storage Monitoring System (ESP32-CAM)
//  Sensors : DS18B20 probe (temp), DHT22 (humidity + air temp), MC-38 door
//  Outputs : OLED 0.96", relay -> fan + red/green LED, buzzer (+ flash LED)
//  Cloud   : Firebase Realtime Database (REST)
//  AI      : Gemini (what is in the photo) -> DeepSeek (storage advice)
// =====================================================================
#include <Arduino.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <Wire.h>
#include <OneWire.h>
#include <DallasTemperature.h>
#include <DHT.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <Fonts/FreeSansBold18pt7b.h>
#include <Fonts/FreeSansBold9pt7b.h>
#include <ArduinoJson.h>
#include <esp_task_wdt.h>
#include <base64.h>
#include "esp_camera.h"
#include "soc/soc.h"
#include "soc/rtc_cntl_reg.h"

#if __has_include("config.h")
  #include "config.h"
#else
  #warning "config.h not found - using config.example.h. Copy it to config.h and fill in your keys."
  #include "config.example.h"
#endif

// ---------------- AI-Thinker camera pins (fixed by the board) ----------------
#define PWDN_GPIO_NUM 32
#define RESET_GPIO_NUM -1
#define XCLK_GPIO_NUM 0
#define SIOD_GPIO_NUM 26
#define SIOC_GPIO_NUM 27
#define Y9_GPIO_NUM 35
#define Y8_GPIO_NUM 34
#define Y7_GPIO_NUM 39
#define Y6_GPIO_NUM 36
#define Y5_GPIO_NUM 21
#define Y4_GPIO_NUM 19
#define Y3_GPIO_NUM 18
#define Y2_GPIO_NUM 5
#define VSYNC_GPIO_NUM 25
#define HREF_GPIO_NUM 23
#define PCLK_GPIO_NUM 22

// ---------------- Objects ----------------
OneWire oneWire(PIN_DS18B20);
DallasTemperature ds18(&oneWire);
DHT dht(PIN_DHT22, DHT22);
Adafruit_SSD1306 oled(128, 64, &Wire, -1);
bool oledOk = false, camOk = false;

// ---------------- State ----------------
struct Reading {
  float tProbe = NAN, tAir = NAN, hum = NAN;
  bool door = false, fan = false, alarm = false;
  String alarmText = "";
} R;

struct Limits {
  float tMin = DEFAULT_TEMP_MIN, tMax = DEFAULT_TEMP_MAX, hMax = DEFAULT_HUM_MAX;
  int doorMax = DEFAULT_DOOR_MAX_SEC;
  bool buzzerOn = true;
  String fanMode = "auto";  // auto | on | off
  bool doorOn = false;       // door switch fitted? set in the app (Admin -> Device). Off = door always reported closed
} L;

// ---------------- OLED UI state (brightness / flip / pages are set from the app: Admin -> Device) ----------------
struct OledCfg { bool flip = false; int bright = 200; bool pages = true; } OC;
float spark[64]; int sparkN = 0;                 // last 64 temperatures, one every 15 s (= 16 minutes)
String lastItem = "", profileName = "";
unsigned long lastItemAt = 0;
bool cloudOk = false;

String idToken;
unsigned long tokenAt = 0;
unsigned long doorOpenedAt = 0;
double lastScanReq = 0;
bool wasDoorOpen = false;
String aiStatus = "idle";
bool firstControlPoll = true;
double lastTestReq = 0;
String testUid = "";
bool testPending = false;
void runScan(const char *trigger);
#define BUZZ_CH 4   // LEDC channel 4 (timer 2) - channel 0 is used by the camera clock

// =====================================================================
//  Small helpers
// =====================================================================
void relayWrite(bool on) { digitalWrite(PIN_RELAY, (on == RELAY_ACTIVE_HIGH) ? HIGH : LOW); }
void buzzerIdle()        { if (PIN_BUZZER < 0) return; ledcDetachPin(PIN_BUZZER); pinMode(PIN_BUZZER, OUTPUT);
                           digitalWrite(PIN_BUZZER, BUZZER_ACTIVE_HIGH ? LOW : HIGH); }
void beep(int f, int ms) {
  if (PIN_BUZZER < 0) return;                     // no buzzer fitted
  if (!L.buzzerOn) return;
  ledcSetup(BUZZ_CH, f, 8); ledcAttachPin(PIN_BUZZER, BUZZ_CH); ledcWrite(BUZZ_CH, 128);
  delay(ms); ledcWrite(BUZZ_CH, 0); buzzerIdle();
}

String fmt(float v, int d = 1) { return isnan(v) ? String("--") : String(v, d); }

void oledMsg(const String &a, const String &b = "") {
  if (!oledOk) return;
  oled.clearDisplay(); oled.setTextColor(SSD1306_WHITE);
  oled.setTextSize(1); oled.setCursor(0, 0); oled.println("ColdWatch");
  oled.setCursor(0, 20); oled.println(a);
  oled.setCursor(0, 36); oled.println(b);
  oled.display();
}

// ---------------- OLED UI: status bar + big temperature + range bar + icons, 4 rotating pages, alarm card ----------------
void iconWifi(int x, int y) {
  int r = WiFi.RSSI(), bars = WiFi.status() != WL_CONNECTED ? 0 : r > -55 ? 4 : r > -65 ? 3 : r > -75 ? 2 : 1;
  for (int i = 0; i < 4; i++) { int h = 2 + i * 2; if (i < bars) oled.fillRect(x + i * 3, y + 8 - h, 2, h, 1); else oled.drawPixel(x + i * 3, y + 7, 1); }
}
void iconCloud(int x, int y, bool ok) {
  oled.fillCircle(x + 3, y + 5, 3, 1); oled.fillCircle(x + 7, y + 3, 4, 1); oled.fillCircle(x + 11, y + 5, 3, 1); oled.fillRect(x + 3, y + 5, 9, 4, 1);
  if (!ok) { oled.drawLine(x + 1, y + 9, x + 13, y - 1, 0); oled.drawLine(x + 2, y + 9, x + 14, y - 1, 0); }
}
void iconDrop(int x, int y) { oled.fillTriangle(x + 3, y, x, y + 5, x + 6, y + 5, 1); oled.fillCircle(x + 3, y + 6, 3, 1); }
void iconDoor(int x, int y, bool open) { oled.drawRect(x, y, 7, 10, 1); if (open) oled.fillRect(x + 1, y + 1, 3, 8, 1); else oled.drawPixel(x + 5, y + 5, 1); }
void iconFan(int x, int y, bool on) {
  float ph = on ? millis() / 90.0f : 0; int cx = x + 5, cy = y + 5;
  for (int i = 0; i < 3; i++) { float a = ph + i * 2.094f;
    oled.fillTriangle(cx, cy, cx + cosf(a) * 5, cy + sinf(a) * 5, cx + cosf(a + .7f) * 5, cy + sinf(a + .7f) * 5, 1); }
  oled.fillCircle(cx, cy, 1, 0);
}
void textCenter(const String &s, int y, const GFXfont *f, int size = 1) {
  oled.setFont(f); oled.setTextSize(size); int16_t bx, by; uint16_t bw, bh;
  oled.getTextBounds(s, 0, y, &bx, &by, &bw, &bh); oled.setCursor((128 - bw) / 2 - bx, y); oled.print(s); oled.setFont(nullptr);
}
void textRight(const String &s, int y) { oled.setFont(nullptr); oled.setTextSize(1); oled.setCursor(128 - s.length() * 6, y); oled.print(s); }

void statusBar(int page) {
  iconWifi(0, 0); iconCloud(14, 0, cloudOk);
  if (OC.pages) for (int i = 0; i < 4; i++) { if (i == page) oled.fillRect(48 + i * 6, 3, 4, 4, 1); else oled.drawRect(48 + i * 6, 3, 4, 4, 1); }
  textRight(profileName.length() ? profileName : String("COLDWATCH"), 1);
}

void pageMain() {
  { String tt = isnan(R.tProbe) ? String("--.-") : String(R.tProbe, 1); int16_t bx, by; uint16_t bw, bh;
    oled.setFont(&FreeSansBold18pt7b); oled.getTextBounds(tt, 0, 37, &bx, &by, &bw, &bh);
    oled.setCursor(max(0, (108 - (int)bw) / 2 - bx), 37); oled.print(tt); oled.setFont(nullptr); }
  oled.setFont(nullptr); oled.setTextSize(1); oled.setCursor(112, 16); oled.print("o"); oled.setCursor(118, 18); oled.print("C");
  // range bar: where the temperature sits between the set limits
  float t = R.tProbe, lo = L.tMin - 4, hi = L.tMax + 4; if (!isnan(t)) { lo = min(lo, t - 1); hi = max(hi, t + 1); }
  auto X = [&](float v) { return 4 + (int)((v - lo) / (hi - lo) * 119); };
  oled.drawRect(4, 42, 120, 4, 1); oled.fillRect(X(L.tMin), 42, max(2, X(L.tMax) - X(L.tMin)), 4, 1);
  if (!isnan(t)) { int x = X(t); oled.fillTriangle(x - 3, 40, x + 3, 40, x, 44, 1); oled.drawLine(x, 40, x, 47, 1); }
  oled.setFont(nullptr); oled.setTextSize(1);
  iconDrop(2, 53); oled.setCursor(12, 55); oled.print(fmt(R.hum, 0) + "%");
  iconDoor(48, 53, R.door); oled.setCursor(58, 55); oled.print(PIN_DOOR < 0 || !L.doorOn ? "--" : R.door ? "OPEN" : "SHUT");
  iconFan(90, 53, R.fan); oled.setCursor(103, 55); oled.print(L.fanMode == "auto" ? (R.fan ? "ON" : "AUTO") : L.fanMode == "on" ? "ON" : "OFF");
}
void pageChart() {
  oled.setFont(nullptr); oled.setTextSize(1); oled.setCursor(0, 13); oled.print("LAST 16 MIN");
  if (sparkN < 2) { textCenter("collecting...", 40, nullptr); return; }
  float lo = 1e9, hi = -1e9; for (int i = 0; i < sparkN; i++) { lo = min(lo, spark[i]); hi = max(hi, spark[i]); }
  if (hi - lo < 2) { float m = (hi + lo) / 2; lo = m - 1; hi = m + 1; }
  auto Y = [&](float v) { return 62 - (int)((v - lo) / (hi - lo) * 38); };
  for (int i = 1; i < sparkN; i++) oled.drawLine(2 + (i - 1) * 2, Y(spark[i - 1]), 2 + i * 2, Y(spark[i]), 1);
  for (float lim : { L.tMin, L.tMax }) if (lim > lo && lim < hi) for (int x = 0; x < 128; x += 4) oled.drawPixel(x, Y(lim), 1);
  textRight(String(spark[sparkN - 1], 1) + "C", 13);
  oled.setCursor(96, 24); oled.print(String(hi, 0)); oled.setCursor(96, 56); oled.print(String(lo, 0));
}
void pageNetwork() {
  oled.setFont(nullptr); oled.setTextSize(1);
  oled.setCursor(0, 14); oled.print("WiFi  "); oled.print(WiFi.status() == WL_CONNECTED ? WiFi.SSID() : String("connecting..."));
  oled.setCursor(0, 25); oled.print("IP    "); oled.print(WiFi.localIP().toString());
  oled.setCursor(0, 36); oled.print("Signal "); oled.print(WiFi.RSSI()); oled.print(" dBm");
  oled.setCursor(0, 47); oled.print("Cloud "); oled.print(cloudOk ? "synced" : "offline");
  unsigned long m = millis() / 60000; oled.setCursor(0, 57); oled.print("Uptime "); oled.print(m / 60); oled.print("h "); oled.print(m % 60); oled.print("m");
}
void pageAI() {
  oled.setFont(nullptr); oled.setTextSize(1); oled.setCursor(0, 14); oled.print("AI LAST SCAN");
  if (!lastItem.length()) { textCenter("no scan yet", 42, nullptr); return; }
  textCenter(lastItem.substring(0, 21), 34, nullptr);
  unsigned long ago = (millis() - lastItemAt) / 60000; textCenter(ago < 1 ? String("just now") : String(ago) + " min ago", 50, nullptr);
}
void pageAlarm(bool blink) {
  oled.fillRect(0, 12, 128, 52, 1);
  oled.setTextColor(0); String a = R.alarmText == "Door left open" ? String("DOOR OPEN") : R.alarmText; a.toUpperCase();
  textCenter(a, 34, &FreeSansBold9pt7b);
  oled.setFont(nullptr); oled.setTextSize(1);
  String d = isnan(R.tProbe) ? String("") : String(R.tProbe, 1) + "C  limit " + String(L.tMin, 0) + ".." + String(L.tMax, 0);
  textCenter(d, 52, nullptr); oled.setTextColor(1);
  oled.invertDisplay(blink);
}

// "working on it" screen: shown while the box is busy (AI scan, sending alerts) so you always see what it is doing
void pageBusy(const String &title, const String &step, int stepNo, int steps) {
  oled.setFont(nullptr); oled.setTextSize(1);
  textCenter(title, 30, &FreeSansBold9pt7b);
  textCenter(step, 44, nullptr);
  for (int i = 0; i < steps; i++) { int x = 64 - steps * 8 + i * 16; if (i < stepNo) oled.fillRect(x, 54, 12, 4, 1); else oled.drawRect(x, 54, 12, 4, 1); }
  float a = millis() / 120.0f; oled.fillCircle(118 + cosf(a) * 5, 32 + sinf(a) * 5, 2, 1);   // spinner
}

// One plain information screen: easy to read on a 0.96" display.
//   ColdWatch     WiFi OK
//     25.9 C                 <- probe (food) temperature, large
//   Air 30.0C  Hum 82%
//   Door --    Fan OFF
//   Status: OK               <- "! TOO WARM" etc. in reverse video when there is an alarm
void oledDashboard() {
  if (!oledOk) return;
  oled.clearDisplay(); oled.invertDisplay(false); oled.setFont(nullptr); oled.setTextColor(SSD1306_WHITE); oled.setTextSize(1);
  oled.setCursor(0, 0); oled.print("ColdWatch");
  String net = WiFi.status() != WL_CONNECTED ? "No WiFi" : cloudOk ? "WiFi OK" : "No cloud";
  oled.setCursor(128 - net.length() * 6, 0); oled.print(net);
  // big temperature (size-3 font: 18 px per character)
  String tt = isnan(R.tProbe) ? String("--.-") : String(R.tProbe, 1);
  oled.setTextSize(3); int w = tt.length() * 18 + 12;
  oled.setCursor(max(0, (128 - w) / 2), 13); oled.print(tt);
  oled.setTextSize(1); oled.setCursor(oled.getCursorX() + 2, 13); oled.print("o");
  oled.setTextSize(2); oled.setCursor(oled.getCursorX(), 16); oled.print("C");
  oled.setTextSize(1);
  oled.setCursor(0, 39); oled.print("Air "); oled.print(fmt(R.tAir)); oled.print("C");
  oled.setCursor(72, 39); oled.print("Hum "); oled.print(fmt(R.hum, 0)); oled.print("%");
  oled.setCursor(0, 48); oled.print("Door "); oled.print(PIN_DOOR < 0 || !L.doorOn ? "--" : R.door ? "OPEN" : "shut");
  oled.setCursor(72, 48); oled.print("Fan "); oled.print(R.fan ? "ON" : "OFF");
  // status line
  String st = aiStatus == "capturing" ? "AI: taking photo" : aiStatus == "detecting" ? "AI: naming food" : aiStatus == "advising" ? "AI: advice"
            : "Mode " + (profileName.length() ? profileName : String("CUSTOM")) + " " + String(L.tMin, 0) + ".." + String(L.tMax, 0) + "C";
  oled.setCursor(0, 56); oled.print(st);
  oled.display();
}

// =====================================================================
//  Firebase (REST)
// =====================================================================
int httpsCode(const String &method, const String &url, const String &body, String *out,
              const char *authHeader = nullptr, uint32_t timeoutMs = 15000) {
  esp_task_wdt_reset();                           // a slow request is not a hang
  WiFiClientSecure cli; cli.setInsecure();
  HTTPClient http; http.setTimeout(timeoutMs); http.setConnectTimeout(10000);
  if (!http.begin(cli, url)) return -1;
  http.addHeader("Content-Type", "application/json");
  if (authHeader) http.addHeader("Authorization", authHeader);
  int code = http.sendRequest(method.c_str(), (uint8_t *)body.c_str(), body.length());
  if (out) *out = http.getString();
  http.end();
  if (code < 200 || code >= 300) Serial.printf("[HTTP] %s %d\n", url.substring(0, 60).c_str(), code);
  return code;
}
bool httpsJson(const String &method, const String &url, const String &body, String *out,
               const char *authHeader = nullptr, uint32_t timeoutMs = 15000) {
  int code = httpsCode(method, url, body, out, authHeader, timeoutMs);
  return code >= 200 && code < 300;
}

// POST to the Gmail relay (Google Apps Script) and read its JSON answer.
// Google runs the script, then answers 302 -> script.googleusercontent.com where the result waits (fetched with GET).
int gmailPost(const String &url, const String &body, String &out) {
  String loc; int code;
  {
    esp_task_wdt_reset();
    WiFiClientSecure cli; cli.setInsecure();
    HTTPClient http; http.setTimeout(20000); http.setConnectTimeout(10000);
    const char *keys[] = {"Location"}; http.collectHeaders(keys, 1);
    if (!http.begin(cli, url)) return -1;
    http.addHeader("Content-Type", "application/json");
    code = http.POST(body);
    if (code >= 301 && code <= 308) loc = http.header("Location"); else out = http.getString();
    http.end();
  }
  if (loc.length()) {
    esp_task_wdt_reset();
    WiFiClientSecure cli; cli.setInsecure();
    HTTPClient http; http.setTimeout(20000); http.setConnectTimeout(10000);
    if (!http.begin(cli, loc)) return -1;
    code = http.GET(); out = http.getString(); http.end();
  }
  Serial.printf("[GMAIL] %d %s\n", code, out.substring(0, 120).c_str());
  return code;
}

// Escape text so it can sit inside a JSON string.
String jsonEsc(const String &s) {
  String o; o.reserve(s.length() + 16);
  for (size_t i = 0; i < s.length(); i++) {
    char c = s[i];
    if (c == '"' || c == '\\') { o += '\\'; o += c; }
    else if (c == '\n') o += "\\n";
    else if ((uint8_t)c < 0x20) o += ' ';
    else o += c;
  }
  return o;
}
// Percent-encode text for a URL query (UTF-8 safe).
String urlEnc(const String &s) {
  const char *hex = "0123456789ABCDEF"; String o; o.reserve(s.length() * 3);
  for (size_t i = 0; i < s.length(); i++) {
    uint8_t c = (uint8_t)s[i];
    if (isalnum(c) || c == '-' || c == '_' || c == '.' || c == '~') o += (char)c;
    else { o += '%'; o += hex[c >> 4]; o += hex[c & 15]; }
  }
  return o;
}

bool firebaseLogin() {
  String url = String("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=") + FIREBASE_API_KEY;
  String body = String("{\"email\":\"") + DEVICE_EMAIL + "\",\"password\":\"" + DEVICE_PASSWORD + "\",\"returnSecureToken\":true}";
  String resp;
  if (!httpsJson("POST", url, body, &resp)) return false;
  JsonDocument doc; deserializeJson(doc, resp);
  idToken = doc["idToken"].as<String>();
  tokenAt = millis();
  return idToken.length() > 20;
}

String dbUrl(const String &path) {
  if (idToken.isEmpty() || millis() - tokenAt > 50UL * 60UL * 1000UL) firebaseLogin();  // token lasts 60 min
  return String(FIREBASE_DB_URL) + "/devices/" + DEVICE_ID + path + ".json?auth=" + idToken;
}
bool dbPatch(const String &p, const String &b) { return httpsJson("PATCH", dbUrl(p), b, nullptr); }
bool dbPut(const String &p, const String &b)   { return httpsJson("PUT", dbUrl(p), b, nullptr); }
bool dbPost(const String &p, const String &b)  { return httpsJson("POST", dbUrl(p), b, nullptr); }
bool dbGet(const String &p, String &out)        { return httpsJson("GET", dbUrl(p), "", &out); }

String numOrNull(float v, int d = 2) { return isnan(v) ? String("null") : String(v, d); }

String readingJson() {
  String s = "{";
  s += "\"tempProbe\":" + numOrNull(R.tProbe) + ",";
  s += "\"tempAir\":" + numOrNull(R.tAir) + ",";
  s += "\"humidity\":" + numOrNull(R.hum, 1) + ",";
  s += "\"door\":" + String(R.door ? "true" : "false") + ",";
  s += "\"fan\":" + String(R.fan ? "true" : "false") + ",";
  s += "\"alarm\":" + String(R.alarm ? "true" : "false") + ",";
  s += "\"alarmText\":\"" + R.alarmText + "\",";
  s += "\"rssi\":" + String(WiFi.RSSI()) + ",";
  s += "\"ai\":\"" + aiStatus + "\",";
  s += "\"ts\":{\".sv\":\"timestamp\"}}";
  return s;
}

void pullControl() {
  String resp;
  if (!dbGet("/control", resp) || resp == "null") return;
  JsonDocument d; if (deserializeJson(d, resp)) return;
  L.tMin = d["tempMin"] | L.tMin;
  L.tMax = d["tempMax"] | L.tMax;
  L.hMax = d["humMax"] | L.hMax;
  L.doorMax = d["doorMaxSec"] | L.doorMax;
  L.buzzerOn = d["buzzer"] | L.buzzerOn;
  L.fanMode = d["fanMode"] | L.fanMode;
  L.doorOn = d["doorSensor"] | false;
  // OLED settings from the app + the mode name shown in the status bar
  const char *pf = d["profile"] | "";
  profileName = !strcmp(pf, "deepfreeze") ? "FREEZER" : !strcmp(pf, "chill") ? "CHILLER" : !strcmp(pf, "fridge") ? "FRIDGE"
              : !strcmp(pf, "cool") ? "COOL ROOM" : !strcmp(pf, "room") ? "ROOM" : !strcmp(pf, "custom") ? "CUSTOM" : "";
  bool flip = d["oledFlip"] | OC.flip; int br = d["oledBright"] | OC.bright; OC.pages = d["oledPages"] | OC.pages;
  if (oledOk && flip != OC.flip) { OC.flip = flip; oled.setRotation(flip ? 2 : 0); }
  if (oledOk && br != OC.bright) { OC.bright = constrain(br, 1, 255); oled.ssd1306_command(SSD1306_SETCONTRAST); oled.ssd1306_command(OC.bright); }
  double req = d["scanRequest"] | 0.0;
  double treq = d["testAlert"] | 0.0;
  if (firstControlPoll) {                            // ignore old requests left over from before a reboot
    lastScanReq = req; lastTestReq = treq; firstControlPoll = false; return;
  }
  if (treq > lastTestReq) { lastTestReq = treq; testUid = d["testAlertUid"] | ""; testPending = true; }
  if (req > lastScanReq) { lastScanReq = req; runScan("box"); }
}

// =====================================================================
//  Alerts -> Telegram bot / Gmail (Apps Script relay)
//  Contacts live in /alerts/subs/<uid>, keys in /alerts/cfg (only admins + this box can read them).
// =====================================================================
JsonDocument alertsDoc;
String alertActive = "", alertCandidate = "";
unsigned long candSince = 0, alertLastSent = 0;
#define ALERT_CONFIRM_MS  15000UL                    // a problem must last 15 s before anyone is messaged
#define ALERT_REPEAT_MS   (10UL * 60UL * 1000UL)     // remind every 10 min while it continues

void pullAlerts() {
  dbUrl("");                                          // refreshes the login token if needed
  String r;
  if (httpsJson("GET", String(FIREBASE_DB_URL) + "/alerts.json?auth=" + idToken, "", &r) && r != "null") {
    alertsDoc.clear(); deserializeJson(alertsDoc, r);
  }
}

const char *alertKind(const String &a) {
  if (a == "Door left open") return "door";
  if (a == "Humid") return "hum";
  if (a == "Back to normal") return "normal";
  return "temp";                                      // Too warm / Too cold / Probe error
}

String nowText() {
  struct tm tmv; if (!getLocalTime(&tmv, 50)) return "";
  char b[24]; strftime(b, sizeof b, "%d/%m/%Y %H:%M", &tmv); return String(b);
}

String alertMessage(const String &type, bool reminder) {
  String head = type == "Back to normal" ? "✅ ColdWatch: back to normal"
              : type == "Test" ? "🧪 ColdWatch: test alert - your alerts work!"
              : String("⚠️ ColdWatch: ") + (reminder ? "still " : "") + type;
  String m = head + "\nCold Box 01: " + fmt(R.tProbe) + " °C (set " + fmt(L.tMin) + " to " + fmt(L.tMax) + " °C)";
  m += "\nHumidity " + fmt(R.hum, 0) + "% · Door " + (R.door ? "OPEN" : "closed");
  if (type == "Too warm") m += "\nCheck the door and the power. Move food that must stay frozen.";
  else if (type == "Too cold") m += "\nFood may freeze. Check the temperature setting.";
  else if (type == "Door left open") m += "\nPlease close the door.";
  String tt = nowText(); if (tt.length()) m += "\n" + tt;
  return m;
}

// Send one alert to every subscriber who wants this kind (or only to `onlyUid` for a test).
void sendAlert(const String &type, bool reminder, const String &onlyUid) {
  if (oledOk) { oledMsg("Sending alert...", type); }
  if (alertsDoc["subs"].isNull()) pullAlerts();
  String msg = alertMessage(type, reminder), enc = urlEnc(msg);
  String tok = alertsDoc["cfg"]["telegramToken"] | "";
  String gUrl = alertsDoc["cfg"]["gmailUrl"] | "", gSec = alertsDoc["cfg"]["gmailSecret"] | "";
  const char *kind = alertKind(type);
  bool defOn = strcmp(kind, "hum") != 0;              // humidity alerts are opt-in
  int nTg = 0; String fails, emails;
  auto fail = [&](const String &f) { if (fails.indexOf(f) < 0) fails += String(fails.length() ? ", " : "") + f; };
  for (JsonPair kv : alertsDoc["subs"].as<JsonObject>()) {
    if (onlyUid.length() && onlyUid != kv.key().c_str()) continue;
    JsonObject s = kv.value().as<JsonObject>();
    if (type != "Test" && !(s["types"][kind] | defOn)) continue;
    if (s["tg"]["on"] | false) {
      String chat = s["tg"]["chat"] | "", body;
      if (!tok.length()) fail("Telegram FAILED (admin has not set the bot token)");
      else if (!chat.length()) fail("Telegram FAILED (chat ID missing)");
      else {
        int c = httpsCode("GET", "https://api.telegram.org/bot" + tok + "/sendMessage?chat_id=" + urlEnc(chat) + "&text=" + enc, "", &body);
        if (c == 200) nTg++;
        else if (c == 401 || c == 404) fail("Telegram FAILED (bot token wrong)");
        else if (c == 403 || body.indexOf("chat not found") >= 0) fail("Telegram FAILED (press Start on the bot / check chat ID)");
        else fail("Telegram FAILED (" + String(c) + ")");
      }
    }
    if (s["em"]["on"] | false) { String a = s["em"]["addr"] | ""; if (a.length()) { if (emails.length()) emails += ","; emails += a; } }
  }
  bool emOk = false;
  if (emails.length() && !gUrl.length()) fail("Gmail FAILED (admin has not set the Gmail relay)");
  if (emails.length() && gUrl.length()) {
    String body = "{\"secret\":\"" + jsonEsc(gSec) + "\",\"to\":\"" + jsonEsc(emails) + "\",\"subject\":\"" +
                  jsonEsc(msg.substring(0, msg.indexOf('\n'))) + "\",\"body\":\"" + jsonEsc(msg) + "\"}";
    String res;                                        // the relay answers {"ok":true} only after the mail is sent
    int code = gmailPost(gUrl, body, res);
    emOk = res.indexOf("\"ok\":true") >= 0;
    if (!emOk) fail(res.indexOf("wrong secret") >= 0 ? "Gmail FAILED (secret does not match the script)"
                  : code == 404 || res.indexOf("<html") >= 0 || res.indexOf("<!DOCTYPE") >= 0 ? "Gmail FAILED (relay URL wrong or not deployed for Anyone)"
                  : "Gmail FAILED (" + String(code) + ")");
  }
  String sent;
  if (nTg) sent += "Telegram x" + String(nTg);
  if (emOk) sent += String(sent.length() ? ", " : "") + "Gmail";
  if (fails.length()) sent += String(sent.length() ? ", " : "") + fails;
  if (!sent.length()) sent = "nobody (no channel set up)";
  dbPost("/alerts", "{\"type\":\"" + jsonEsc(type) + "\",\"text\":\"" + jsonEsc(msg.substring(0, msg.indexOf('\n'))) +
                    "\",\"temp\":" + numOrNull(R.tProbe) + ",\"sent\":\"" + jsonEsc(sent) + "\",\"ts\":{\".sv\":\"timestamp\"}}");
}

// Called every loop: debounce, first alert, reminders, "back to normal", test requests.
void handleAlerts() {
  unsigned long now = millis();
  if (testPending) { testPending = false; pullAlerts(); sendAlert("Test", false, testUid); }
  if (R.alarmText != alertCandidate) { alertCandidate = R.alarmText; candSince = now; }
  if (now - candSince < ALERT_CONFIRM_MS) return;
  if (alertCandidate.length() && alertCandidate != alertActive) {
    alertActive = alertCandidate; alertLastSent = now; sendAlert(alertActive, false, "");
  } else if (alertCandidate.length() && now - alertLastSent > ALERT_REPEAT_MS) {
    alertLastSent = now; sendAlert(alertActive, true, "");
  } else if (!alertCandidate.length() && alertActive.length()) {
    alertActive = ""; sendAlert("Back to normal", false, "");
  }
}

// =====================================================================
//  Camera + AI
// =====================================================================
bool initCamera() {
  camera_config_t c = {};
  c.ledc_channel = LEDC_CHANNEL_0; c.ledc_timer = LEDC_TIMER_0;
  c.pin_d0 = Y2_GPIO_NUM; c.pin_d1 = Y3_GPIO_NUM; c.pin_d2 = Y4_GPIO_NUM; c.pin_d3 = Y5_GPIO_NUM;
  c.pin_d4 = Y6_GPIO_NUM; c.pin_d5 = Y7_GPIO_NUM; c.pin_d6 = Y8_GPIO_NUM; c.pin_d7 = Y9_GPIO_NUM;
  c.pin_xclk = XCLK_GPIO_NUM; c.pin_pclk = PCLK_GPIO_NUM; c.pin_vsync = VSYNC_GPIO_NUM;
  c.pin_href = HREF_GPIO_NUM; c.pin_sccb_sda = SIOD_GPIO_NUM; c.pin_sccb_scl = SIOC_GPIO_NUM;
  c.pin_pwdn = PWDN_GPIO_NUM; c.pin_reset = RESET_GPIO_NUM;
  c.xclk_freq_hz = 20000000; c.pixel_format = PIXFORMAT_JPEG;
  c.frame_size = psramFound() ? FRAMESIZE_VGA : FRAMESIZE_QVGA;
  c.jpeg_quality = 14; c.fb_count = 1;
  c.fb_location = psramFound() ? CAMERA_FB_IN_PSRAM : CAMERA_FB_IN_DRAM;
  c.grab_mode = CAMERA_GRAB_LATEST;
  if (esp_camera_init(&c) != ESP_OK) return false;
  // Dark fridge, no flash (IO4 drives the fan relay): let the sensor expose longer and amplify more.
  sensor_t *s = esp_camera_sensor_get();
  if (s) {
    s->set_exposure_ctrl(s, 1);                 // auto exposure on
    s->set_aec2(s, 1);                          // DSP night mode: allows longer exposure in low light
    s->set_ae_level(s, 2);                      // aim brighter (-2..2)
    s->set_gain_ctrl(s, 1);                     // auto gain on
    s->set_gainceiling(s, GAINCEILING_32X);     // allow more gain (default 2X)
    s->set_brightness(s, 1);
    s->set_whitebal(s, 1); s->set_awb_gain(s, 1);
    s->set_lenc(s, 1);                          // lens shading fix: corners less dark
    s->set_bpc(s, 1); s->set_wpc(s, 1);         // hide hot pixels that high gain brings out
  }
  return true;
}

String extractText(const String &json, bool gemini) {
  JsonDocument d; if (deserializeJson(d, json)) return "";
  if (gemini) return d["candidates"][0]["content"]["parts"][0]["text"].as<String>();
  return d["choices"][0]["message"]["content"].as<String>();
}

// One Gemini call: name the item AND give storage advice (was two round trips).
// Returns the HTTP code (200 = ok); the model's JSON text goes into `text`.
int askGemini(const String &imgB64, String &text) {
  String prompt =
    "You are the AI of a cold-storage box. Read any label or packaging and identify the MAIN item in this photo, "
    "then give storage advice for it. The photo may be dark (inside a fridge, no flash): look carefully before saying Unknown. "
    "Be specific (e.g. Frozen chicken nuggets, Fresh milk 1 L, Ripe banana). "
    "Choose category from exactly this list: ice_cream, frozen_meat, frozen_food, fresh_meat, poultry, seafood, dairy, eggs, "
    "leafy_veg, vegetables, fruit, tropical_fruit, cooked_food, drinks, medicine, chocolate, bread, unknown. "
    "Frozen packs must use a frozen category. Current box probe temperature " + fmt(R.tProbe) + " C, humidity " + fmt(R.hum, 0) + "%. "
    "Reply ONLY JSON: {\"item\":string,\"brand\":string,\"isFood\":boolean,\"state\":\"frozen|chilled|fresh|cooked|shelf-stable|not food\","
    "\"category\":string,\"confidence\":0-1,\"description\":short string,"
    "\"advice\":{\"idealTempMin\":number,\"idealTempMax\":number,\"idealHumidity\":string,\"shelfLife\":string,"
    "\"suitable\":boolean,\"verdict\":short string,\"tips\":[3 short strings]}}. "
    "Advice is for ordinary people, simple words. If nothing recognisable, item=\"Unknown\", category=\"unknown\", advice={}.";
  String body; body.reserve(imgB64.length() + 1400);
  // the prompt contains quotes, so it must be escaped before it goes inside the JSON body
  body = "{\"contents\":[{\"parts\":[{\"text\":\"" + jsonEsc(prompt) + "\"},{\"inline_data\":{\"mime_type\":\"image/jpeg\",\"data\":\"";
  body += imgB64;
  body += "\"}}]}],\"generationConfig\":{\"responseMimeType\":\"application/json\",\"temperature\":0.2}}";
  String url = String("https://generativelanguage.googleapis.com/v1beta/models/") + GEMINI_MODEL + ":generateContent?key=" + GEMINI_API_KEY;
  String resp;
  int code = httpsCode("POST", url, body, &resp, nullptr, 25000);
  text = (code >= 200 && code < 300) ? extractText(resp, true) : "";
  return code;
}

void runScan(const char *trigger) {
  if (!camOk) return;
  unsigned long t0 = millis();
  aiStatus = "capturing"; oledDashboard();
  // throw away a few frames so auto exposure / gain can settle on the dark scene
  for (int i = 0; i < 4; i++) { camera_fb_t *d = esp_camera_fb_get(); if (d) esp_camera_fb_return(d); }
  camera_fb_t *fb = esp_camera_fb_get();
  if (!fb) { aiStatus = "camera error"; return; }
  String b64 = base64::encode(fb->buf, fb->len);
  esp_camera_fb_return(fb);
  unsigned long tCap = millis() - t0;

  String img; img.reserve(b64.length() + 80);
  img = "{\"img\":\""; img += b64; img += "\",\"trigger\":\""; img += trigger; img += "\",\"ts\":{\".sv\":\"timestamp\"}}";
  dbPut("/camera", img); img = "";

  if (strlen(GEMINI_API_KEY) < 10) { aiStatus = "no AI key"; dbPatch("/live", "{\"ai\":\"no AI key\"}"); return; }

  aiStatus = "detecting"; oledDashboard();
  dbPatch("/live", "{\"ai\":\"detecting\"}");
  unsigned long tA = millis();
  String txt; int code = askGemini(b64, txt);
  if (code == 429 || code == 500 || code == 503 || code < 0) {   // busy / timeout: one quick retry
    Serial.printf("[AI] retry after %d\n", code);
    delay(800); esp_task_wdt_reset();
    code = askGemini(b64, txt);
  }
  b64 = "";
  unsigned long tAi = millis() - tA;
  JsonDocument v;
  bool ok = code >= 200 && code < 300 && txt.length() && !deserializeJson(v, txt);
  Serial.printf("[AI] code=%d ok=%d capture=%lums ai=%lums\n", code, ok, tCap, tAi);
  if (!ok) {
    // do not save a fake "Unknown" result - say why it failed instead
    aiStatus = "AI error " + String(code);
    dbPatch("/live", "{\"ai\":\"" + aiStatus + "\",\"aiMs\":" + String(tAi) + "}");
    beep(600, 200);
    return;
  }
  String item = v["item"] | "Unknown";
  lastItem = item; lastItemAt = millis();
  JsonVariant a = v["advice"];

  JsonDocument out;
  out["item"] = item;
  out["brand"] = v["brand"] | "";
  out["isFood"] = v["isFood"] | (item != "Unknown");
  out["foodState"] = v["state"] | "";
  out["category"] = v["category"] | "";
  out["confidence"] = v["confidence"] | 0.0;
  out["description"] = v["description"] | "";
  out["advice"] = a;
  out["tips"] = a["tips"];
  out["recommendation"] = a["verdict"] | "";
  out["advisor"] = "Gemini";
  out["model"] = GEMINI_MODEL;
  out["trigger"] = trigger;
  out["timing"]["captureMs"] = tCap;
  out["timing"]["aiMs"] = tAi;
  out["timing"]["totalMs"] = millis() - t0;
  out["ts"][".sv"] = "timestamp";
  String o, resp; serializeJson(out, o);
  // history entry first, so "latest" can carry its id (the app's Delete button needs it)
  if (httpsJson("POST", dbUrl("/analysis/history"), o, &resp)) {
    JsonDocument r; if (!deserializeJson(r, resp)) { out["id"] = r["name"] | ""; o = ""; serializeJson(out, o); }
  }
  dbPut("/analysis/latest", o);
  aiStatus = "done";
  dbPatch("/live", "{\"ai\":\"done\",\"aiMs\":" + String(tAi) + ",\"scanMs\":" + String(millis() - t0) + "}");
  beep(2000, 80); beep(2600, 80);
}

// =====================================================================
//  Sensors + logic
// =====================================================================
void readSensors() {
  ds18.requestTemperatures();
  float t = ds18.getTempCByIndex(0);
  // -127 = no answer, 85.0 = the probe's power-on value before its first real conversion: both are not readings
  R.tProbe = (t == DEVICE_DISCONNECTED_C || t < -55 || t == 85.0f) ? NAN : t;
  R.hum = dht.readHumidity();
  R.tAir = dht.readTemperature();
  R.door = PIN_DOOR >= 0 && L.doorOn && digitalRead(PIN_DOOR) == DOOR_OPEN_LEVEL;   // switch not fitted / turned off -> "closed"
  // raw values for troubleshooting: -127 = probe not answering (data wire), 85 = probe without proper power (VCC)
  Serial.printf("[SENSOR] DS18B20 raw=%.2f (devices=%d) | DHT22 t=%.1f h=%.1f | heap=%u\n",
                t, ds18.getDeviceCount(), R.tAir, R.hum, (unsigned)ESP.getFreeHeap());
}

void applyLogic() {
  // door timer + auto scan when the door closes
  if (R.door && !wasDoorOpen) doorOpenedAt = millis();
  if (!R.door && wasDoorOpen && AUTO_SCAN_ON_DOOR_CLOSE) { wasDoorOpen = false; runScan("door closed"); }
  wasDoorOpen = R.door;
  unsigned long openSec = R.door ? (millis() - doorOpenedAt) / 1000 : 0;

  // cooling fan via relay (hysteresis 0.5 C)
  float t = isnan(R.tProbe) ? R.tAir : R.tProbe;
  if (firstControlPoll && millis() < 30000) R.fan = false;   // wait for the app settings (max 30 s, then run on defaults)
  else if (L.fanMode == "on") R.fan = true;
  else if (L.fanMode == "off") R.fan = false;
  else if (!isnan(t)) { if (t > L.tMax) R.fan = true; else if (t < L.tMax - 0.5f) R.fan = false; }
  relayWrite(R.fan);

  // alarms
  R.alarmText = "";
  if (!isnan(t) && t > L.tMax + 1.0f) R.alarmText = "Too warm";
  else if (!isnan(t) && t < L.tMin - 1.0f) R.alarmText = "Too cold";
  else if (openSec > (unsigned long)L.doorMax) R.alarmText = "Door left open";
  else if (!isnan(R.hum) && R.hum > L.hMax) R.alarmText = "Humid";
  else if (isnan(R.tProbe)) R.alarmText = "Probe error";
  R.alarm = R.alarmText.length() > 0;
  if (R.alarm && R.alarmText != "Humid" && R.alarmText != "Probe error") beep(2400, 150);
}

// =====================================================================
void connectWiFi() {
  WiFi.mode(WIFI_STA); WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  oledMsg("Connecting WiFi", WIFI_SSID);
  unsigned long t0 = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - t0 < 20000) delay(300);
}

void setup() {
  WRITE_PERI_REG(RTC_CNTL_BROWN_OUT_REG, 0);   // ESP32-CAM resets easily on weak USB power
  Serial.begin(115200); delay(300);
  Serial.println("\n=== ColdWatch booting ===");

  if (PIN_DOOR >= 0) pinMode(PIN_DOOR, INPUT_PULLUP);
  if (PIN_ALARM_LED >= 0) { pinMode(PIN_ALARM_LED, OUTPUT); digitalWrite(PIN_ALARM_LED, LOW); }
  pinMode(PIN_RELAY, OUTPUT); relayWrite(false);
  buzzerIdle();

  // camera first, then the OLED - same order as the working cam-station build (the camera driver sets up I2C)
  camOk = initCamera();
  Serial.printf("Camera: %s  PSRAM: %s\n", camOk ? "OK" : "FAIL", psramFound() ? "yes" : "no");

  Wire.begin(PIN_OLED_SDA, PIN_OLED_SCL);
  oledOk = oled.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  Serial.printf("OLED: %s\n", oledOk ? "OK" : "NOT FOUND (check SDA=IO15, SCL=IO14)");
  oledMsg("Starting...");
  ds18.begin();
  Serial.printf("DS18B20 found: %d\n", ds18.getDeviceCount());

  connectWiFi();
  Serial.printf("WiFi: %s  IP: %s\n", WiFi.status() == WL_CONNECTED ? "OK" : "FAIL", WiFi.localIP().toString().c_str());
  bool fb = WiFi.status() == WL_CONNECTED && firebaseLogin();
  Serial.printf("Firebase login: %s\n", fb ? "OK" : "FAIL (check API key / email / password)");
  oledMsg(fb ? "Cloud connected" : "Cloud FAILED", WiFi.localIP().toString());
  if (fb) dbPatch("/info", String("{\"ip\":\"") + WiFi.localIP().toString() + "\",\"fw\":\"1.1.0\",\"boot\":{\".sv\":\"timestamp\"}}");
  configTime(8 * 3600, 0, "pool.ntp.org", "time.google.com");   // Malaysia time (UTC+8) for alert messages
  if (fb) pullAlerts();
  // watchdog: if the program ever freezes for 60 s, the board restarts by itself instead of staying stuck
  esp_task_wdt_init(60, true); esp_task_wdt_add(NULL);

#if PIN_DHT22 == 1
  // GPIO1 is the TX pin. From here on it is used by the DHT22, so serial logs stop.
  Serial.println("Switching TX pin to DHT22 - serial log ends here. Watch the OLED / website.");
  Serial.flush(); Serial.end();
#endif
  dht.begin();
  beep(1800, 100);
}

void loop() {
  static unsigned long tSense = 0, tUp = 0, tHist = 0, tCtl = 0, tAl = 0, tOled = 0, tSpark = 0;
  unsigned long now = millis();
  esp_task_wdt_reset();

  if (WiFi.status() != WL_CONNECTED) connectWiFi();

  if (now - tSense > SENSOR_INTERVAL_MS) { tSense = now; readSensors(); applyLogic(); }
  if (now - tSpark > 15000 && !isnan(R.tProbe)) { tSpark = now;    // chart page: one point every 15 s
    if (sparkN < 64) spark[sparkN++] = R.tProbe; else { memmove(spark, spark + 1, sizeof(float) * 63); spark[63] = R.tProbe; } }
  if (now - tOled > 1000) { tOled = now; oledDashboard();            // plain info screen, refreshed every second
    // red LED + buzzer on IO12: pulse on serious alarms (too warm / too cold / door), silent if the app turned sound off
    bool serious = R.alarm && R.alarmText != "Humid" && R.alarmText != "Probe error";
    if (PIN_ALARM_LED >= 0) digitalWrite(PIN_ALARM_LED, serious && L.buzzerOn && (now / 400) % 2 ? HIGH : LOW); }
  if (WiFi.status() == WL_CONNECTED) {
    if (now - tUp > UPLOAD_INTERVAL_MS)   { tUp = now;   cloudOk = dbPatch("/live", readingJson()); }
    if (now - tCtl > CONTROL_POLL_MS)     { tCtl = now;  pullControl(); }
    if (now - tAl > 60000UL)              { tAl = now;   pullAlerts(); }   // pick up new contacts each minute
    handleAlerts();
    if (now - tHist > HISTORY_INTERVAL_MS){ tHist = now;
      dbPost("/history", String("{\"t\":") + numOrNull(R.tProbe) + ",\"a\":" + numOrNull(R.tAir) +
             ",\"h\":" + numOrNull(R.hum, 1) + ",\"d\":" + (R.door ? "1" : "0") + ",\"ts\":{\".sv\":\"timestamp\"}}");
    }
  }
  delay(20);
}
