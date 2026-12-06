/**
 * ColdWatch Gmail relay (free - Google Apps Script).
 * The ESP32 POSTs {secret, to, subject, body} here and this script sends the email from YOUR Gmail.
 *
 * Setup (5 minutes):
 *  1. https://script.google.com -> New project -> paste this whole file.
 *  2. Change SECRET below to your own random text (same text goes in the app: Admin -> Notify -> Secret).
 *  3. Deploy -> New deployment -> type "Web app"
 *       Execute as: Me      Who has access: Anyone
 *     -> Deploy -> allow the permissions -> copy the Web app URL into Admin -> Notify.
 *  Free Gmail can send about 100 emails a day with Apps Script.
 */
const SECRET = "CHANGE-ME-to-your-own-secret";

function doPost(e) {
  let d = {};
  try { d = JSON.parse(e.postData.contents); } catch (err) { return out({ ok: false, error: "bad json" }); }
  if (d.secret !== SECRET) return out({ ok: false, error: "wrong secret" });
  const to = String(d.to || "").split(",").map(s => s.trim()).filter(s => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s));
  if (!to.length) return out({ ok: false, error: "no valid address" });
  const subject = String(d.subject || "ColdWatch alert").slice(0, 150);
  const body = String(d.body || "").slice(0, 4000);
  const html = '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5">' +
    '<h2 style="margin:0 0 8px;color:#0b6bcb">❄️ ColdWatch</h2>' +
    body.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>") +
    '<p style="color:#888;font-size:12px;margin-top:18px">Sent automatically by your ColdWatch cold box.</p></div>';
  to.forEach(addr => MailApp.sendEmail({ to: addr, subject: subject, body: body, htmlBody: html, name: "ColdWatch" }));
  return out({ ok: true, sent: to.length });
}

function doGet() { return out({ ok: true, service: "ColdWatch Gmail relay" }); }
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
