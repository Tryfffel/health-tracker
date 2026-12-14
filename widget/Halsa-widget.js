// Hälsa — hemskärmswidget för iPhone (Scriptable)
// Visar dagsform, sömn, HRV och vilopuls från Oura, och dagens yogaplan från hälsodashboarden.
// Fungerar i liten, mellan och stor storlek. Ett tryck öppnar dashboarden.
//
// Data:
//   oura-data.json  skrivs av Oura-synken i repot (flera gånger per dag)
//   widget.json     skrivs av dashboarden när du öppnar den eller bockar av något

const REPO = "https://raw.githubusercontent.com/Tryfffel/health-tracker/main/";
const APP = "https://tryfffel.github.io/health-tracker/";

const C = {
  bg1: new Color("#1C1B22"), bg2: new Color("#2A2733"),
  text: Color.white(), dim: new Color("#A09CAB"), faint: new Color("#6E6A78"),
  green: new Color("#34C759"), yellow: new Color("#FFCC00"), red: new Color("#FF6B5B"),
  indigo: new Color("#8E8CFF"), orange: new Color("#FF9F0A"), teal: new Color("#40C8E0")
};

// ── data, med lokal cache så widgeten fungerar utan nät ──
const fm = FileManager.local();
const dir = fm.joinPath(fm.documentsDirectory(), "halsa-widget");
if (!fm.fileExists(dir)) fm.createDirectory(dir);

async function load(name) {
  const path = fm.joinPath(dir, name);
  try {
    const r = new Request(REPO + name + "?t=" + Date.now());
    r.timeoutInterval = 10;
    const j = await r.loadJSON();
    fm.writeString(path, JSON.stringify(j));
    return j;
  } catch (e) {
    return fm.fileExists(path) ? JSON.parse(fm.readString(path)) : null;
  }
}

const pad = n => String(n).padStart(2, "0");
const ymd = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());

const [oura, feed] = await Promise.all([load("oura-data.json"), load("widget.json")]);
const now = new Date(), today = ymd(now);

// Senaste Oura-raden och 30-dagarssnitt före den
// Synken lägger ibland in en tom rad för morgondagen, så hoppa över rader utan dagsform
const rows = (oura || []).filter(r => r && r.date && r.dagsform_score != null).sort((a, b) => b.date.localeCompare(a.date));
const o = rows[0] || null;
const base = k => {
  const v = rows.slice(1, 31).map(r => r[k]).filter(x => x != null && !isNaN(x));
  return v.length >= 7 ? v.reduce((a, b) => a + b, 0) / v.length : null;
};

const days = (feed && feed.days) || [];
const di = days.findIndex(d => d.date === today);
const day = di >= 0 ? days[di] : null;
const upcoming = di >= 0 ? days.slice(di + 1) : [];
// Efter kl 15, eller när morgonen är avbockad, är kvällsrutinen nästa sak att göra
const eveningFirst = day && day.evening && (now.getHours() >= 15 || day.morning.done) && !day.evening.done;

// ── hjälpare ──
function scoreColor(v) { return v == null ? C.dim : v >= 85 ? C.green : v >= 70 ? C.yellow : C.red; }

function txt(stack, s, size, color, bold, lines) {
  const t = stack.addText(String(s));
  t.font = bold ? Font.boldSystemFont(size) : Font.systemFont(size);
  t.textColor = color || C.text;
  t.lineLimit = lines || 1;
  t.minimumScaleFactor = 0.7;
  return t;
}

function icon(stack, name, size, color) {
  const sym = SFSymbol.named(name);
  sym.applyFont(Font.boldSystemFont(size));
  const img = stack.addImage(sym.image);
  img.imageSize = new Size(size + 2, size + 2);
  img.tintColor = color;
  return img;
}

// Mått med pil mot ditt 30-dagarssnitt. up = högre är bättre.
function metric(stack, label, key, unit, up, size) {
  const v = o ? o[key] : null, b = base(key);
  const row = stack.addStack();
  row.centerAlignContent();
  txt(row, label, size, C.dim);
  row.addSpacer();
  txt(row, v == null ? "–" : Math.round(v) + unit, size, C.text, true);
  if (v != null && b != null) {
    const diff = v - b, small = Math.abs(diff) < Math.max(1, b * 0.03);
    const good = up ? diff > 0 : diff < 0;
    row.addSpacer(3);
    txt(row, small ? "→" : diff > 0 ? "↑" : "↓", size - 1, small ? C.faint : good ? C.green : C.red, true);
  }
}

function sleepTime() {
  if (!o || o.total_sleep_min == null) return null;
  return Math.floor(o.total_sleep_min / 60) + " h " + pad(o.total_sleep_min % 60) + " min";
}

// En rad i planen: ikon, namn och tid, bock när det är gjort
function planRow(stack, sym, color, title, sub, done, size) {
  const row = stack.addStack();
  row.centerAlignContent();
  icon(row, done ? "checkmark.circle.fill" : sym, size, done ? C.green : color);
  row.addSpacer(6);
  const col = row.addStack();
  col.layoutVertically();
  const t = txt(col, title, size, done ? C.dim : C.text, !done);
  if (sub) txt(col, sub, size - 3, C.faint);
  row.addSpacer();
  return row;
}

function morningRow(stack, size, withWhy) {
  const m = day.morning;
  planRow(stack, "figure.yoga", C.indigo, m.n, m.m + " min" + (withWhy && m.why ? " · " + m.why : ""), m.done, size);
}
function gymRow(stack, size) {
  if (!day.gym) return;
  planRow(stack, "dumbbell.fill", C.orange, "Gym, " + day.gym.toLowerCase(), null, day.gymDone, size);
}
function eveningRow(stack, size) {
  if (!day.evening) return;
  planRow(stack, "moon.fill", C.teal, day.evening.n, day.evening.m + " min, plus Calm Down Before Bed", day.evening.done, size);
}

function noPlan(stack, size) {
  txt(stack, "Ingen plan för i dag", size, C.text, true);
  txt(stack, "Öppna dashboarden en gång så fylls veckan i.", size - 3, C.dim, false, 2);
}

// ── widget ──
const fam = config.widgetFamily || "medium";
const w = new ListWidget();
const g = new LinearGradient();
g.colors = [C.bg1, C.bg2]; g.locations = [0, 1];
w.backgroundGradient = g;
w.url = APP;
w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);

const ds = o ? o.dagsform_score : null;
const ouraOld = o && o.date !== today;

if (fam === "small") {
  w.setPadding(14, 14, 14, 14);
  const top = w.addStack(); top.centerAlignContent();
  txt(top, "Dagsform", 11, C.dim);
  top.addSpacer();
  if (feed && feed.streak) txt(top, "🔥" + feed.streak, 11, C.orange, true);
  txt(w, ds == null ? "–" : ds, 38, scoreColor(ds), true);
  txt(w, "Sömn " + (o && o.sleep_score != null ? o.sleep_score : "–") + " · HRV " + (o && o.hrv_avg != null ? o.hrv_avg : "–"), 11, C.dim);
  w.addSpacer();
  if (!day) noPlan(w, 12);
  else if (eveningFirst) eveningRow(w, 12);
  else morningRow(w, 12, false);
} else {
  w.setPadding(14, 16, 14, 16);
  // Rubrikrad
  const head = w.addStack(); head.centerAlignContent();
  const dn = ["Söndag", "Måndag", "Tisdag", "Onsdag", "Torsdag", "Fredag", "Lördag"][now.getDay()];
  txt(head, dn + " " + now.getDate() + "/" + (now.getMonth() + 1), 13, C.text, true);
  head.addSpacer();
  if (feed) txt(head, "Yogavecka " + feed.yogaWeek + (feed.streak ? "  🔥 " + feed.streak + (feed.streak === 1 ? " dag" : " dagar") : ""), 11, C.dim);
  w.addSpacer(8);

  const body = w.addStack();
  body.topAlignContent();

  // Vänster: Oura
  const left = body.addStack();
  left.layoutVertically();
  left.size = new Size(fam === "large" ? 120 : 112, 0);
  txt(left, "Dagsform" + (ouraOld ? " (i går)" : ""), 11, C.dim);
  txt(left, ds == null ? "–" : ds, 34, scoreColor(ds), true);
  left.addSpacer(2);
  metric(left, "Sömn", "sleep_score", "", true, 12);
  metric(left, "HRV", "hrv_avg", "", true, 12);
  metric(left, "Vilopuls", "resting_hr", "", false, 12);
  if (fam === "large") {
    const st = sleepTime();
    if (st) { left.addSpacer(4); txt(left, st + " sömn", 11, C.faint); }
  }

  body.addSpacer(16);

  // Höger: dagens plan
  const right = body.addStack();
  right.layoutVertically();
  txt(right, "I dag", 11, C.dim);
  right.addSpacer(4);
  if (!day) noPlan(right, 13);
  else {
    const items = eveningFirst ? [eveningRow, morningRow, gymRow] : [morningRow, gymRow, eveningRow];
    items.forEach((fn, i) => {
      if (fn === gymRow && !day.gym) return;
      fn(right, fam === "large" ? 13 : 12, fam === "large" && fn === morningRow);
      right.addSpacer(fam === "large" ? 6 : 4);
    });
  }

  // Stor: kommande dagar
  if (fam === "large") {
    w.addSpacer(12);
    const line = w.addStack();
    line.backgroundColor = new Color("#FFFFFF", 0.08);
    line.size = new Size(0, 1);
    line.addSpacer();
    w.addSpacer(10);
    txt(w, "Kommande dagar", 11, C.dim);
    w.addSpacer(6);
    if (!upcoming.length) txt(w, "Öppna dashboarden så fylls veckan i.", 12, C.faint);
    upcoming.slice(0, 4).forEach(d => {
      const r = w.addStack(); r.centerAlignContent();
      const dl = r.addStack(); dl.size = new Size(64, 0);
      txt(dl, d.dow, 12, C.dim, true);
      txt(r, d.morning.n + ", " + d.morning.m + " min", 12, C.text);
      r.addSpacer();
      if (d.gym) icon(r, "dumbbell.fill", 11, C.orange);
      w.addSpacer(5);
    });
  }
  w.addSpacer();
}

if (config.runsInWidget) Script.setWidget(w);
else if (fam === "small") await w.presentSmall();
else if (fam === "large") await w.presentLarge();
else await w.presentMedium();
Script.complete();
