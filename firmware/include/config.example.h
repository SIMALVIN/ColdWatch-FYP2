// =====================================================================
//  ColdWatch configuration
//  1) Copy this file and rename the copy to  config.h  (same folder)
//  2) Fill in your WiFi, Firebase and AI keys below
//  config.h is ignored by Git so your keys stay private.
// =====================================================================
#pragma once

// ---------- WiFi (2.4 GHz only - ESP32 cannot see 5 GHz WiFi) ----------
#define WIFI_SSID        "YOUR_WIFI_NAME"
#define WIFI_PASSWORD    "YOUR_WIFI_PASSWORD"

// ---------- Firebase (Realtime Database) ----------
// Firebase console -> Project settings -> General -> Web API Key
#define FIREBASE_API_KEY "AIzaSy..."
// Realtime Database URL, no trailing slash, e.g.
// "https://coldwatch-xxxx-default-rtdb.asia-southeast1.firebasedatabase.app"
#define FIREBASE_DB_URL  "https://YOUR-PROJECT-default-rtdb.asia-southeast1.firebasedatabase.app"
// The device login you create in Authentication -> Users
#define DEVICE_EMAIL     "device@coldwatch.app"
#define DEVICE_PASSWORD  "change-me-123"
#define DEVICE_ID        "coldwatch-01"

// ---------- AI ----------
// Google AI Studio key (https://aistudio.google.com/apikey) - looks at the photo
#define GEMINI_API_KEY   ""
#define GEMINI_MODEL     "gemini-flash-lite-latest"
// DeepSeek key (https://platform.deepseek.com/api_keys) - storage advice
// Leave "" to let Gemini give the advice as well.
#define DEEPSEEK_API_KEY ""
#define DEEPSEEK_MODEL   "deepseek-v4-flash"

// ---------- Pins (AI-Thinker ESP32-CAM, SD card NOT used) ----------
// See docs/wiring-guide.html for why each pin was chosen.
#define PIN_DS18B20   13   // probe DAT  (module already has 4.7k pull-up)
#define PIN_OLED_SDA  15
#define PIN_OLED_SCL  14
// Matches the board as actually wired (same pins as the earlier cam-station build).
#define PIN_DHT22      2   // DHT22 data. NOTE: unplug this wire while flashing (IO2 must be LOW to enter download mode)
#define PIN_DOOR       3   // MC-38 door switch: one wire -> IO3 (U0R), other -> GND. Unplug the MB's U0R jumper; plug it back only to flash.
#define PIN_RELAY      4   // relay IN (fan). Shares the white flash LED, so the flash lights with the fan.
#define PIN_BUZZER    -1   // buzzer: not fitted on this build (-1 = none)
#define PIN_ALARM_LED 12   // red LED + active buzzer (HIGH-trigger module) in parallel: beeps/flashes on serious alarms (-1 = none)

// ---------- Module polarity (run the hwtest program to find out) ----------
#define RELAY_ACTIVE_HIGH   true   // red relay module: true if HIGH turns it on
#define BUZZER_ACTIVE_HIGH  true   // false for "low-level trigger" buzzer modules
#define DOOR_OPEN_LEVEL     HIGH   // MC-38: level read when the door is OPEN

// ---------- Default limits (the website can change these live) ----------
#define DEFAULT_TEMP_MIN      0.0f   // degC
#define DEFAULT_TEMP_MAX      8.0f   // degC
#define DEFAULT_HUM_MAX      90.0f   // %RH
#define DEFAULT_DOOR_MAX_SEC    60   // alarm if door open longer than this

// ---------- Timing ----------
#define SENSOR_INTERVAL_MS    3000
#define UPLOAD_INTERVAL_MS    5000
#define HISTORY_INTERVAL_MS  60000
#define CONTROL_POLL_MS       4000
#define AUTO_SCAN_ON_DOOR_CLOSE true   // take a photo after the door is closed
