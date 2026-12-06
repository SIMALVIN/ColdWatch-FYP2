// Builds the folder Firebase Hosting serves (a clean copy of web/).
//   node tools/build-hosting.js   then   firebase deploy --only hosting
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, ".."), out = path.join(root, "hosting_public");
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(path.join(root, "web"), out, { recursive: true });
// Note: Firebase Hosting on the free Spark plan refuses .apk files, so the APK is NOT copied here.
// Upload ColdWatch.apk to Google Drive or a GitHub release and put the link in web/config.js -> apkUrl.
console.log("hosting_public ready");
