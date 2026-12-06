// Adds camera permission and a Java-21-compatible Gradle to the generated Android project.
const fs = require("fs");
const m = "android/app/src/main/AndroidManifest.xml";
let x = fs.readFileSync(m, "utf8");
if (!x.includes("android.permission.CAMERA")) {
  x = x.replace("</manifest>", '    <uses-permission android:name="android.permission.CAMERA" />\n</manifest>');
  fs.writeFileSync(m, x);
}
const w = "android/gradle/wrapper/gradle-wrapper.properties";
let g = fs.readFileSync(w, "utf8").replace(/gradle-8\.2\.1-all/, "gradle-8.7-all").replace(/networkTimeout=\d+/, "networkTimeout=300000");
fs.writeFileSync(w, g);
console.log("android patched");
