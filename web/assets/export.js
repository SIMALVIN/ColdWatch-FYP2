// Excel report: readings, items, scans and alerts -> one .xlsx file.
// Website: normal download. Android app: saved to the app cache and opened in the share sheet
// (WhatsApp / Gmail / Drive...), because a WebView cannot "download" a file by itself.
import { FOOD, ZONES } from "./foodkb.js";

let libLoading = null;
function loadXLSX() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  return libLoading ||= new Promise((res, rej) => {
    const s = document.createElement("script"); s.src = "vendor/xlsx/xlsx.full.min.js";
    s.onload = () => res(window.XLSX); s.onerror = () => { libLoading = null; rej(new Error("Excel library failed to load")); };
    document.head.appendChild(s);
  });
}

const dt = ts => ts ? new Date(ts) : "";
const r1 = v => (v === null || v === undefined || isNaN(v)) ? "" : Math.round(v * 10) / 10;

export async function buildReport(d, zh) {
  const XLSX = await loadXLSX();
  const L = (en, cn) => zh ? cn : en, c = d.control || {};
  const inRange = t => t === null || t === undefined || t === "" ? "" : (t >= c.tempMin && t <= c.tempMax ? L("OK", "正常") : t > c.tempMax ? L("Too warm", "太暖") : L("Too cold", "太冷"));
  const temps = d.readings.map(r => r.t).filter(v => typeof v === "number");
  const avg = temps.length ? temps.reduce((a, b) => a + b, 0) / temps.length : null;
  const outOf = d.readings.filter(r => typeof r.t === "number" && (r.t > c.tempMax || r.t < c.tempMin)).length;
  const zone = ZONES[c.profile];

  const summary = [
    [L("ColdWatch cold storage report", "ColdWatch 冷藏报告")],
    [],
    [L("Box", "箱子"), "Cold Box 01"],
    [L("Period from", "开始时间"), dt(d.from)], [L("Period to", "结束时间"), dt(d.to)],
    [L("Prepared by", "导出人"), d.user?.name || ""],
    [L("Mode", "模式"), zone ? (zh ? zone.zh : zone.en) : L("Custom", "自定义")],
    [L("Set range (°C)", "设定范围 (°C)"), `${c.tempMin} … ${c.tempMax}`],
    [],
    [L("Readings", "读数数量"), d.readings.length],
    [L("Average temperature (°C)", "平均温度 (°C)"), r1(avg)],
    [L("Lowest (°C)", "最低 (°C)"), temps.length ? r1(Math.min(...temps)) : ""],
    [L("Highest (°C)", "最高 (°C)"), temps.length ? r1(Math.max(...temps)) : ""],
    [L("Readings out of range", "超出范围的读数"), outOf],
    [L("Time in range", "在范围内的比例"), temps.length ? `${Math.round((1 - outOf / temps.length) * 100)}%` : ""],
    [L("Alerts sent", "发出的警报"), d.alerts.length],
    [L("Items in box now", "目前箱内物品"), d.items.length],
  ];
  const readings = [[L("Time", "时间"), L("Probe °C", "探头 °C"), L("Air °C", "空气 °C"), L("Humidity %", "湿度 %"), L("Door", "门"), L("Status", "状态")],
    ...d.readings.map(r => [dt(r.ts), r1(r.t), r1(r.a), r1(r.h), r.d ? L("Open", "开") : L("Closed", "关"), inRange(r.t)])];
  const items = [[L("Item", "物品"), L("Type", "类别"), L("Ideal °C", "理想温度 °C"), L("Keeps", "可保存"), L("Added", "加入时间"), L("Days left", "剩余天数"), L("Added by", "加入者")],
    ...d.items.sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0)).map(it => { const f = FOOD[it.category] || FOOD.unknown;
      const left = f.days ? Math.round((f.days - (Date.now() - it.addedAt) / 864e5) * 10) / 10 : "";
      return [it.item, zh ? f.zh : f.en, `${f.min} … ${f.max}`, zh ? f.shelfZh : f.shelfEn, dt(it.addedAt), left, it.by || ""]; })];
  const scans = [[L("Time", "时间"), L("Item", "物品"), L("Type", "类别"), L("AI sure", "AI 把握度"), L("Recommendation", "建议"), L("From", "来源")],
    ...d.scans.map(s => { const f = FOOD[s.category] || FOOD.unknown;
      return [dt(s.ts), s.item, zh ? f.zh : f.en, s.confidence ? `${Math.round(s.confidence * 100)}%` : "", s.recommendation || (s.advice?.verdict ?? ""), s.trigger || ""]; })];
  const alerts = [[L("Time", "时间"), L("Alert", "警报"), L("Details", "详情"), L("°C", "°C"), L("Sent to", "发送到")],
    ...d.alerts.map(a => [dt(a.ts), a.type || "", a.text || "", r1(a.temp), a.sent || ""])];

  const wb = XLSX.utils.book_new();
  const sheet = (rows, widths, name) => {
    const ws = XLSX.utils.aoa_to_sheet(rows, { cellDates: true, dateNF: "yyyy-mm-dd hh:mm" });
    ws["!cols"] = widths.map(w => ({ wch: w }));
    if (name !== "summary" && rows.length > 1) ws["!autofilter"] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length - 1, c: rows[0].length - 1 } }) };
    return ws;
  };
  XLSX.utils.book_append_sheet(wb, sheet(summary, [30, 26], "summary"), L("Summary", "总结"));
  XLSX.utils.book_append_sheet(wb, sheet(readings, [18, 10, 10, 11, 9, 11]), L("Temperature log", "温度记录"));
  XLSX.utils.book_append_sheet(wb, sheet(items, [26, 26, 12, 18, 18, 10, 14]), L("Items", "物品"));
  XLSX.utils.book_append_sheet(wb, sheet(scans, [18, 26, 24, 10, 46, 12]), L("AI scans", "AI 识别"));
  XLSX.utils.book_append_sheet(wb, sheet(alerts, [18, 18, 40, 8, 22]), L("Alerts", "警报"));
  return XLSX.write(wb, { bookType: "xlsx", type: "base64", cellDates: true });
}

export async function saveReport(b64, filename) {
  const cap = window.Capacitor;
  if (cap?.isNativePlatform?.()) {
    const { Filesystem, Share } = cap.Plugins;
    const w = await Filesystem.writeFile({ path: filename, data: b64, directory: "CACHE" });
    await Share.share({ title: filename, url: w.uri, dialogTitle: "ColdWatch report" });
    return "shared";
  }
  const bin = atob(b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([u8], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const a = document.createElement("a"); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return "downloaded";
}
