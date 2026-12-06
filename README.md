# ColdWatch — Smart Cold Storage Monitoring System (FYP2)

One app for **web, Android and iPhone**: login, user dashboard, admin console, demo mode, illustrated guide.
ESP32-CAM + DS18B20 + DHT22 + MC-38 + OLED + relay/fan + buzzer → Firebase → app.
AI: photo → **Gemini (free, Google AI Studio)** names the item + category → built-in cold-chain table gives the
right temperature (ice cream −25…−18 °C, chicken 0…2 °C, banana 10…14 °C …) → compared with the box →
one tap switches the box mode. DeepSeek is optional (paid) for extra tips.

```
web/                  the app (index.html = everything; works as website + PWA + Android app)
  config.js           paste Firebase web config (empty = demo only)
  assets/foodkb.js    cold-chain knowledge base (17 food types, zones, shelf life)
firmware/             PlatformIO (env:coldwatch = system, env:hwtest = hardware test)
firebase/database.rules.json   roles: admin / user / device
docs/wiring-guide.html         wiring + setup (Chinese)
start-website.bat     run the website on this PC  -> http://localhost:5500
build-android.bat     build ColdWatch.apk (Android Studio already installed)
```

## Roles
| Role | Can do |
|---|---|
| Demo (no login) | Everything with simulated data; switch User ⇄ Admin view |
| User | Home, scan food, items + freshness, switch temperature mode, guide |
| Admin | + fan, alarm sound, humidity/door limits, AI keys, change user roles |

First admin: sign up in the app, then in Firebase Realtime Database set `users/<your uid>/role` = `admin`.

## iPhone
Apple only builds native apps on a Mac. Open the hosted site in Safari → Share → **Add to Home Screen** —
it runs full-screen like an app (PWA). Host it free with `firebase deploy --only hosting` (public dir = web).
