// =====================================================================
//  ColdWatch HARDWARE TEST  (PlatformIO env: hwtest)
//  Upload this first. Open Serial Monitor (115200). Follow the messages.
//  It tests: OLED, DS18B20, door sensor, relay, buzzer, camera.
//  The DHT22 sits on the TX pin, so it is tested LAST and shown on the OLED.
// =====================================================================
#include <Arduino.h>
#include <Wire.h>
#include <OneWire.h>
#include <DallasTemperature.h>
#include <DHT.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include "esp_camera.h"
#include "soc/soc.h"
#include "soc/rtc_cntl_reg.h"
#if __has_include("config.h")
  #include "config.h"
#else
  #include "config.example.h"
#endif

Adafruit_SSD1306 oled(128, 64, &Wire, -1);
bool oledOk = false;

void show(const String &a, const String &b = "", const String &c = "") {
  Serial.println(a + "  " + b + "  " + c);
  if (!oledOk) return;
  oled.clearDisplay(); oled.setTextSize(1); oled.setTextColor(SSD1306_WHITE);
  oled.setCursor(0, 0); oled.println("HW TEST");
  oled.setCursor(0, 16); oled.println(a);
  oled.setCursor(0, 32); oled.println(b);
  oled.setCursor(0, 48); oled.println(c);
  oled.display();
}

void line() { Serial.println("--------------------------------------------------"); }

void setup() {
  WRITE_PERI_REG(RTC_CNTL_BROWN_OUT_REG, 0);
  Serial.begin(115200); delay(1500);
  line(); Serial.println("ColdWatch hardware test"); line();

  // 1. OLED ---------------------------------------------------------
  Wire.begin(PIN_OLED_SDA, PIN_OLED_SCL);
  oledOk = oled.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  Serial.printf("[1] OLED ............ %s\n", oledOk ? "PASS (you should see text)" :
                "FAIL -> check VCC=3V3, GND, SDA=IO15, SCL=IO14");
  show("OLED OK");
  delay(1500);

  // 2. DS18B20 ------------------------------------------------------
  OneWire ow(PIN_DS18B20); DallasTemperature ds(&ow);
  ds.begin();
  int n = ds.getDeviceCount();
  ds.requestTemperatures();
  float t = ds.getTempCByIndex(0);
  Serial.printf("[2] DS18B20 ......... %s  (%d found, %.2f C)\n",
                (n > 0 && t > -55) ? "PASS" : "FAIL -> DAT=IO13, VCC=3V3, GND; check screw terminal colours", n, t);
  show("DS18B20", String(t, 2) + " C");
  delay(1500);

  // 3. Door sensor --------------------------------------------------
  pinMode(PIN_DOOR, INPUT_PULLUP);
  Serial.println("[3] DOOR: for 10 s, move the magnet close / away. Watch the values:");
  for (int i = 0; i < 20; i++) {
    int v = digitalRead(PIN_DOOR);
    Serial.printf("    IO%d = %s  -> magnet %s\n", PIN_DOOR, v ? "HIGH" : "LOW ", "?");
    show("Door pin", v ? "HIGH" : "LOW", "move the magnet");
    delay(500);
  }
  Serial.println("    Write down: level when magnet is AWAY (door open) -> put it in DOOR_OPEN_LEVEL");

  // 4. Relay --------------------------------------------------------
  pinMode(PIN_RELAY, OUTPUT);
  Serial.println("[4] RELAY: listen for the click + watch the relay LED / fan.");
  digitalWrite(PIN_RELAY, HIGH); show("Relay pin HIGH", "is fan ON?"); Serial.println("    pin HIGH (3 s)"); delay(3000);
  digitalWrite(PIN_RELAY, LOW);  show("Relay pin LOW", "is fan ON?");  Serial.println("    pin LOW  (3 s)"); delay(3000);
  Serial.println("    Fan ran on HIGH -> RELAY_ACTIVE_HIGH true.  Ran on LOW -> false.");

  // 5. Buzzer -------------------------------------------------------
  Serial.println("[5] BUZZER: two tones then silence.");
  ledcSetup(4, 2000, 8); ledcAttachPin(PIN_BUZZER, 4);
  ledcWrite(4, 128); delay(400); ledcWriteTone(4, 2600); delay(400); ledcWrite(4, 0);
  ledcDetachPin(PIN_BUZZER); pinMode(PIN_BUZZER, OUTPUT);
  digitalWrite(PIN_BUZZER, LOW);  show("Buzzer idle LOW", "silent?");  Serial.println("    idle LOW  (2 s) - silent? flash LED off?"); delay(2000);
  digitalWrite(PIN_BUZZER, HIGH); show("Buzzer idle HIGH", "silent?"); Serial.println("    idle HIGH (2 s) - silent? flash LED off?"); delay(2000);
  Serial.println("    If silent+dark on LOW -> BUZZER_ACTIVE_HIGH true. If on HIGH -> false.");
  digitalWrite(PIN_BUZZER, LOW);

  // 6. Camera -------------------------------------------------------
  camera_config_t c = {};
  c.ledc_channel = LEDC_CHANNEL_0; c.ledc_timer = LEDC_TIMER_0;
  c.pin_d0 = 5; c.pin_d1 = 18; c.pin_d2 = 19; c.pin_d3 = 21; c.pin_d4 = 36; c.pin_d5 = 39; c.pin_d6 = 34; c.pin_d7 = 35;
  c.pin_xclk = 0; c.pin_pclk = 22; c.pin_vsync = 25; c.pin_href = 23; c.pin_sccb_sda = 26; c.pin_sccb_scl = 27;
  c.pin_pwdn = 32; c.pin_reset = -1; c.xclk_freq_hz = 20000000; c.pixel_format = PIXFORMAT_JPEG;
  c.frame_size = FRAMESIZE_VGA; c.jpeg_quality = 14; c.fb_count = 1; c.fb_location = CAMERA_FB_IN_PSRAM;
  bool camOk = esp_camera_init(&c) == ESP_OK;
  size_t len = 0;
  if (camOk) { camera_fb_t *fb = esp_camera_fb_get(); if (fb) { len = fb->len; esp_camera_fb_return(fb); } }
  Serial.printf("[6] CAMERA .......... %s  (PSRAM %s, photo %u bytes)\n",
                (camOk && len) ? "PASS" : "FAIL -> re-seat the ribbon cable, latch closed", psramFound() ? "yes" : "NO", len);
  show("Camera", camOk ? "OK" : "FAIL", String(len) + " bytes");
  delay(1500);

  // 7. DHT22 (on TX pin) --------------------------------------------
  line();
  Serial.println("[7] DHT22 uses the TX pin, so serial output ENDS now.");
  Serial.println("    Look at the OLED: it shows humidity every 2 s.");
  Serial.println("    'nan' = wrong wiring (OUT -> U0T/TX pin, + -> 3V3, - -> GND).");
  line(); Serial.flush(); Serial.end();
}

void loop() {
  static DHT dht(PIN_DHT22, DHT22);
  static bool started = false;
  if (!started) { dht.begin(); started = true; delay(2000); }
  float h = dht.readHumidity(), t = dht.readTemperature();
  show("DHT22 (TX pin)", "Hum: " + String(h, 1) + " %", "Air: " + String(t, 1) + " C");
  delay(2000);
}
