// Short setup guides for anything that needs a key. Opened from the "📘" buttons and Guide page.
const L = (en, zh) => ({ en, zh });
export const TUT = {
  tgBot: {
    icon: "🤖", who: L("Admin · once", "管理员 · 做一次"), time: L("2 min", "2 分钟"),
    title: L("Create the Telegram bot", "建立 Telegram 机器人"),
    steps: [
      L("Open @BotFather, send /newbot", "打开 @BotFather，发 /newbot"),
      L("Give it a name, then a username ending in bot", "取个名字，再取一个 bot 结尾的用户名"),
      L("Copy the token it sends you", "复制它给你的 token"),
      L("Admin → Notify: paste the token, Save", "管理 → 通知：贴上 token，按保存"),
    ],
    tips: [L("The token is a password. Don't share it.", "token 等于密码，不要外传。")],
    links: [["https://t.me/BotFather", L("Open @BotFather", "打开 @BotFather")]],
  },
  tgUser: {
    icon: "✈️", who: L("Everyone · once", "每个人 · 做一次"), time: L("1 min", "1 分钟"),
    title: L("Get Telegram alerts", "收 Telegram 警报"),
    steps: [
      L("Me → Alerts → Telegram: tap \"Open @…bot\", press Start", "我的 → 警报通知 → Telegram：按「打开 @…bot」，按 Start"),
      L("Open @userinfobot, press Start, copy your Id", "打开 @userinfobot，按 Start，复制你的 Id"),
      L("Paste it in Chat ID → Save → Send test", "贴到 Chat ID → 保存 → 发送测试"),
    ],
    tips: [L("Nothing arrives? Press Start on the ColdWatch bot.", "收不到？记得在 ColdWatch 机器人按 Start。")],
    links: [["https://t.me/userinfobot", L("Open @userinfobot", "打开 @userinfobot")]],
  },
  gmail: {
    icon: "📧", who: L("Admin · once", "管理员 · 做一次"), time: L("5 min", "5 分钟"),
    title: L("Set up Gmail alerts", "设置 Gmail 警报"),
    steps: [
      L("Open script.google.com → New project", "打开 script.google.com → 新项目"),
      L("Tap \"Copy script\" below, paste it all in", "按下面「复制脚本」，全部贴上"),
      L("Change CHANGE-ME to your own password", "把 CHANGE-ME 改成你自己的密码"),
      L("Deploy → New deployment → Web app · Me · Anyone", "部署 → 新部署 → 网页应用 · 我 · 任何人"),
      L("Allow access (warning? Advanced → Go to …)", "允许权限（有警告就按 高级 → 继续）"),
      L("Admin → Notify: paste the /exec URL + password, Save", "管理 → 通知：贴上 /exec 网址和密码，按保存"),
    ],
    tips: [L("First email in Spam? Mark \"Not spam\".", "第一封在垃圾邮件？标记「不是垃圾邮件」。")],
    links: [["https://script.google.com", L("Open Apps Script", "打开 Apps Script")]],
    script: true,
  },
  gemini: {
    icon: "🧠", who: L("Admin · once", "管理员 · 做一次"), time: L("1 min", "1 分钟"),
    title: L("AI key (Gemini)", "AI 密钥（Gemini）"),
    steps: [
      L("Open Google AI Studio → Create API key", "打开 Google AI Studio → Create API key"),
      L("Copy the key (starts with AIza)", "复制 key（AIza 开头）"),
      L("Admin → AI: paste it, Save", "管理 → AI：贴上，按保存"),
    ],
    tips: [],
    links: [["https://aistudio.google.com/apikey", L("Open AI Studio", "打开 AI Studio")]],
  },
};
export const TUT_ORDER = ["tgBot", "tgUser", "gmail", "gemini"];

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export function tutorialHtml(key, lang) {
  const d = TUT[key]; if (!d) return "";
  const z = lang === "zh" ? "zh" : "en", g = o => o[z];
  return `<div class="tut">
    <div class="h2" style="margin-bottom:2px">${d.icon} ${esc(g(d.title))}</div>
    <p class="faint" style="font-size:13px;margin-bottom:14px">${esc(g(d.who))} · ${esc(g(d.time))}</p>
    <ol class="tut-steps">${d.steps.map(s => `<li>${esc(g(s))}</li>`).join("")}</ol>
    <div class="tut-links">${d.links.map(([u, l]) => `<a class="btn ice" href="${u}" target="_blank" rel="noopener">${esc(g(l))} ↗</a>`).join("")}
      ${d.script ? `<button class="btn ghost" type="button" id="tutCopy">📋 ${z === "zh" ? "复制脚本" : "Copy script"}</button>` : ""}</div>
    ${d.tips.length ? `<div class="tut-tips">💡 ${d.tips.map(s => esc(g(s))).join("<br>💡 ")}</div>` : ""}
  </div>`;
}
export async function copyScript() {
  const txt = await (await fetch("assets/gmail-relay.txt", { cache: "no-store" })).text();
  try { await navigator.clipboard.writeText(txt); return true; }
  catch { const ta = document.createElement("textarea"); ta.value = txt; document.body.appendChild(ta); ta.select(); const ok = document.execCommand("copy"); ta.remove(); return ok; }
}
