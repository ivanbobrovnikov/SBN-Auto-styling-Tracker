// The Job Status page's styling travels WITH the page code. If a deployment ever updates this file but leaves an older
// style.css in place (or a browser keeps showing a stale copy of it), the page would otherwise render as unstyled stacked
// text. Putting the rules here means the page and its styling can never be out of step.
(function installJobStatusStyles() {
  if (document.getElementById("jobs-css")) return;
  const style = document.createElement("style");
  style.id = "jobs-css";
  style.textContent = `
/* Job Status: compact, searchable appointment rows */
.appt-bar { position: sticky; top: 0; z-index: 5; background: var(--bg); padding: 8px 0 4px; margin-bottom: 8px; border-bottom: 0.5px solid var(--borderSoft); }
.appt-chips { display: flex; gap: 6px; overflow-x: auto; padding: 2px 0 4px; }
.appt-chip { flex: 0 0 auto; padding: 6px 11px; font-size: 12.5px; white-space: nowrap; }
.appt-sum { cursor: pointer; }
.appt-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.appt-tag { font-size: 10px; font-weight: 700; letter-spacing: 0.04em; padding: 2px 6px; border-radius: 5px; border: 0.5px solid var(--border); white-space: nowrap; text-decoration: none; }

/* Job Status: status board / list with a permanent job panel (notes on the right).
   Three tiers: phones (under 700px) get a sheet that slides in from the right; 700px and up gets the panel beside the
   board, with one board column at a time; 1000px and up gets all three board columns side by side. */
.jp-main { display: block; }
.jb-board { display: block; }
.jb-tabs { display: flex; gap: 6px; margin-bottom: 10px; }
.jb-col { display: none; }
.jb-colhead { display: none; font-size: 12.5px; font-weight: 600; padding: 4px 2px 6px; border-top: 2px solid var(--border); margin-bottom: 8px; color: var(--sub); }
.jb-col-here .jb-colhead { border-top-color: var(--green); color: var(--green); }
.jb-board.show-coming .jb-col-coming, .jb-board.show-here .jb-col-here, .jb-board.show-done .jb-col-done { display: block; }
.jb-card { background: var(--card); border: 0.5px solid var(--border); border-radius: 9px; padding: 9px 10px; margin-bottom: 8px; cursor: pointer; }
.jb-card.sel { border-color: var(--amber); background: var(--cardAlt); }
.jb-card .tab-btn { padding: 8px 14px; }
.jb-title { overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.jp-host { min-width: 0; }
.jp-panel { background: var(--card); border: 0.5px solid var(--border); border-radius: 10px; padding: 14px; }
.jp-sec { margin-bottom: 14px; }
.jc-contact { display: grid; grid-template-columns: 1.3fr 1fr; gap: 8px; margin: 10px 0 4px; }
.jc-big { min-height: 48px; border-radius: 12px; font-size: 15px; font-weight: 700; cursor: pointer; border: 1px solid var(--border); background: transparent; color: var(--text); font-family: inherit; padding: 0 12px; }
.jc-big.text { background: var(--cardAlt); border-color: var(--acc); }
.jc-big.go.on { background: var(--green); border-color: var(--green); color: #07140e; }
.jc-big.bad { color: var(--red); border-color: var(--red); }
.jc-big.bad.on { background: rgba(255,107,107,0.15); }
.jc-big.on { border-color: var(--green); color: var(--green); }
.jc-big.pri { background: var(--acc); border-color: var(--acc); color: #07101f; }
.jc-small { min-height: 40px; font-size: 13px; font-weight: 600; color: var(--sub); }
.jc-rows { display: flex; flex-direction: column; gap: 8px; }
.jc-row3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.jc-row2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.jc-chip { min-height: 44px; padding: 0 16px; border-radius: 22px; border: 1px solid var(--border); background: transparent; color: var(--text); font-size: 14px; font-family: inherit; cursor: pointer; }
.jc-chip.active { border-color: var(--acc); background: var(--cardAlt); font-weight: 700; }
.jc-calls { display: none; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 8px; }
.jc-calls.open { display: grid; }
.jc-calls a { display: flex; align-items: center; justify-content: center; min-height: 44px; border: 1px solid var(--border); border-radius: 10px; color: var(--text); text-decoration: none; font-weight: 600; font-size: 14px; }
.jp-panel [data-act="panel-add-tip"] { display: none; }
.jc-chat { position: fixed; z-index: 90; left: 0; right: 0; bottom: 0; top: 56px; background: var(--card); border-top: 1px solid var(--border); border-radius: 18px 18px 0 0; padding: 14px 16px; display: flex; flex-direction: column; gap: 10px; box-sizing: border-box; box-shadow: 0 -8px 30px rgba(0,0,0,0.5); }
.jc-thread { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; border-top: 1px solid var(--border); padding-top: 10px; }
.jc-msg { max-width: 82%; border-radius: 14px; padding: 9px 11px; font-size: 14px; line-height: 1.35; overflow-wrap: anywhere; }
.jc-msg.in { align-self: flex-start; background: var(--cardAlt); }
.jc-msg.out { align-self: flex-end; background: rgba(91,157,255,0.22); }
.jc-msg small { display: block; font-size: 10.5px; color: var(--sub); margin-top: 3px; }
.jc-quick { display: flex; gap: 6px; overflow-x: auto; padding-bottom: 2px; }
.jc-quick button { white-space: nowrap; text-align: center; flex: 0 0 auto; width: auto; min-height: 44px; padding: 6px 14px; line-height: 1.3; border-radius: 14px; border: 1px solid var(--border); background: var(--bg); color: var(--text); font-size: 13px; font-family: inherit; cursor: pointer; }
@media (min-width: 1000px) { .jc-chat { top: 0; left: auto; width: 400px; border-radius: 0; border-top: 0; border-left: 1px solid var(--border); } }
.jp-top, .jp-tabs, .jp-close { display: none; }
.jp-editgroup { display: none; margin-top: 8px; padding: 10px 12px; border: 0.5px dashed var(--border); border-radius: 8px; }
.jp-editgroup.open { display: block; }
.jp-flash { outline: 1.5px solid var(--green); outline-offset: 3px; border-radius: 8px; }
.appt-bar input[type="search"] { order: 3; flex: 1 1 100%; min-width: 140px; }

@media (min-width: 700px) {
  #app.app-wide { max-width: 1500px; }
  .jp-main { display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: 14px; align-items: start; }
  .jp-host { position: sticky; top: 8px; max-height: calc(100vh - 16px); overflow-y: auto; }
}
@media (min-width: 1000px) {
  .jb-board { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; align-items: start; }
  .jb-board .jb-col { display: block; }
  .jb-colhead { display: block; }
  .jb-tabs { display: none; }
  .jb-card .tab-btn { padding: 5px 10px; }
  .appt-bar input[type="search"] { order: 0; flex: 1 1 140px; }
}
@media (min-width: 1150px) {
  .jp-main { grid-template-columns: minmax(0, 1fr) 410px; }
}
@media (max-width: 699px) {
  #app.app-wide { padding: 12px; }
  .jp-host { position: fixed; top: 0; right: 0; bottom: 0; width: 100%; z-index: 70; background: var(--bg); overflow-y: auto; padding: 10px 10px 90px; box-sizing: border-box; transform: translateX(105%); visibility: hidden; transition: transform 0.2s ease; }
  .jp-host.open { transform: translateX(0); visibility: visible; }
  .jp-top { display: block; margin-bottom: 8px; }
  .jp-close { display: inline-block; }
  .jp-tabs { display: flex; gap: 6px; margin: 10px 0 12px; }
  .jp-panel [data-tab] { display: none; }
  .jp-panel.tab-job [data-tab="job"], .jp-panel.tab-notes [data-tab="notes"], .jp-panel.tab-edit [data-tab="edit"] { display: block; }
  .jp-panel.tab-job .jp-tab-job, .jp-panel.tab-notes .jp-tab-notes, .jp-panel.tab-edit .jp-tab-edit { background: var(--cardAlt); color: var(--amber); border-color: var(--amber); }
  .jp-editgroup { display: block; margin-top: 0; }
  .jp-edittoggle { display: none; }
  .jp-daynav { gap: 6px !important; flex-wrap: nowrap !important; }
  .jp-daynav button { padding: 6px 8px; font-size: 12.5px; white-space: nowrap; }
  .jp-daynav input[type="date"] { width: 124px !important; }
}
`;
  document.head.appendChild(style);
})();

const el = (tag, attrs = {}, children = []) => {
  const e = document.createElement(tag);
  // Every button defaults to type="button" unless explicitly overridden. Without this, a
  // plain <button> defaults to type="submit" — which some mobile browsers treat as an
  // implicit form action even with no real <form> on the page, causing exactly the
  // "jumps back to the start" behavior when tapping something.
  if (tag === "button" && !("type" in attrs)) e.setAttribute("type", "button");
  Object.entries(attrs).forEach(([k, v]) => {
    if (k === "text") e.textContent = v;
    else if (k === "html") e.innerHTML = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2).toLowerCase(), v);
    else e.setAttribute(k, v);
  });
  (Array.isArray(children) ? children : [children]).forEach((c) => c && e.appendChild(c));
  return e;
};
// Must match BUILD in server.js - the header compares the two and flags a half-updated deploy.
const UI_BUILD = "2026-12-29-clover4";
// A phone that leaves the tracker open for days keeps running the old screen against the new server (a deposit refused for a missing photo even though the photo was attached, for example).
// So the screen asks the server which build it is on every few minutes and whenever the tab comes back to the front; if it's newer, a bar appears: tap it and the app reloads.
(function watchForNewBuild() {
  let shown = false;
  const check = async () => {
    if (shown) return;
    try {
      const r = await fetch("/api/version", { cache: "no-store" }); if (!r.ok) return; const v = await r.json();
      if (!v || !v.build || v.build === UI_BUILD) return; shown = true;
      const bar = document.createElement("button"); bar.type = "button"; bar.setAttribute("data-part", "new-build-bar"); bar.textContent = "A new version is ready. Tap here to update.";
      bar.style.cssText = "position:fixed;top:0;left:0;right:0;z-index:99999;background:#f5a524;color:#111;font-weight:700;font-size:15px;padding:14px 12px;border:0;text-align:center;cursor:pointer";
      bar.onclick = () => location.reload(); document.body.appendChild(bar);
    } catch (e) { /* offline or the server is restarting: try again later */ }
  };
  setInterval(check, 3 * 60 * 1000); document.addEventListener("visibilitychange", () => { if (!document.hidden) check(); }); setTimeout(check, 20 * 1000);
})();

let liveInflight = 0;
async function api(path, opts = {}) {
  liveInflight++;
  let res;
  try {
    res = await fetch(path, {
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      ...opts,
    });
  } finally { liveInflight--; }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const err = new Error(data.error || "Something went wrong."); err.data = data; err.status = res.status; throw err; }
  return data;
}
const paidWhen = (s) => { const iso = s.paidCardAt || s.paidCashAt || s.paidAt; return iso ? " \u00B7 " + new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" }) + (s.paidBy ? " by " + s.paidBy : "") : ""; };
function money(n) { return "$" + (Math.round((n || 0) * 100) / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function pct(n) { return isFinite(n) ? Math.round(n) + "%" : "0%"; }
// Today's calendar date in Eastern time. The shops run on Eastern, but toISOString() is UTC, which turns
// into "tomorrow" around 8pm Eastern - so pickers built on it opened on an empty future day every evening.
function easternToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

function formatDateTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

// Reusable Day / Week / Month / Year selector. Calls onChange({period, date, month}) whenever it changes.
function nextOrTodayTuesday(fromDateStr) {
  const d = new Date(fromDateStr + "T00:00:00Z");
  const day = d.getUTCDay(); // 0=Sun ... 2=Tue
  const diff = (2 - day + 7) % 7;
  d.setUTCDate(d.getUTCDate() + diff);
  return d.toISOString().slice(0, 10);
}

// The pay cycle is Thursday through Wednesday, every 14 days, anchored on the Wednesday that ends a period (Aug 26, 2026): Oct 22 - Nov 4, Nov 5 - Nov 18, Nov 19 - Dec 2, and so on (the old Wednesday-to-Tuesday cycle ended Oct 7).
// This is ONLY the fallback for when the server's pay schedule can't be loaded, so it has to match the real cycle. It used to be the old Tuesday-ending one, which silently showed Nov 4 - Nov 17 instead of Nov 5 - Nov 18.
const PAY_PERIOD_ANCHOR = "2026-08-26";
// Sales reps run a genuinely different cadence — Thursday morning through the following
// Wednesday night, one calendar day offset from the tech/manager cycle above. Same 14-day
// length, just shifted, so this gets its own anchor rather than reusing the one above.
const SALES_PAY_PERIOD_ANCHOR = "2026-08-26";
function nearestValidPayPeriodEnd(referenceDateStr, anchorOverride) {
  const anchor = new Date((anchorOverride || PAY_PERIOD_ANCHOR) + "T00:00:00Z");
  const ref = new Date(referenceDateStr + "T00:00:00Z");
  let n = Math.max(1, Math.ceil((ref - anchor) / (1000 * 60 * 60 * 24 * 14)));
  let end = new Date(anchor);
  end.setUTCDate(end.getUTCDate() + 14 * n);
  while (end < ref) { n++; end = new Date(anchor); end.setUTCDate(end.getUTCDate() + 14 * n); }
  return end.toISOString().slice(0, 10);
}

// The real pay schedule (Thursday to Wednesday, with the short transition periods), loaded once after sign-in. Any "Pay period" button that doesn't bring its own cadence (the Dashboard,
// Statistics, Cash, the printable report, and every manager and tech screen) follows it, so they all show the same periods as Payroll. The sales screens keep their own cadence.
let payScheduleCache = null;
let pendingPayrollRange = null;                      // set by a link like /#payroll=2026-10-13_2026-10-21, used once by the owner's Payroll screen
const takePendingRange = () => { const r = pendingPayrollRange; pendingPayrollRange = null; return r; };
let payScheduleLoading = false;
async function loadPayScheduleCache() {
  // Three tries (now, then half a second later, then a second and a half later): one hiccup (a shop restarting, a weak signal) must not leave the whole session on the fallback cycle.
  for (const wait of [0, 500, 1500]) {
    if (wait) await new Promise((r) => setTimeout(r, wait));
    try { const sc = await api("/api/pay-schedule"); payScheduleCache = { periods: sc.periods }; return; } catch (e) { payScheduleCache = null; }
  }
}

// teamSchedule (techs and managers only) is the server's pay schedule: { periods, currentIndex }. Without it, or for sales reps (who pass their own
// anchor), the picker behaves exactly as it always did.
function renderPeriodPicker(onChange, defaultPeriod = "month", payPeriodAnchor, teamSchedule, initialRange) {
  if (!payPeriodAnchor && !teamSchedule && payScheduleCache && payScheduleCache.periods.length) {
    const t = easternToday(), ps = payScheduleCache.periods;                 // worked out fresh each time, so it moves on at midnight
    let idx = ps.findIndex((p) => p.start <= t && t <= p.end); if (idx < 0) idx = Math.max(0, ps.findIndex((p) => p.start > t));
    teamSchedule = { periods: ps, today: t, mode: "containing", currentIndex: idx };
  }
  const teamMode = !payPeriodAnchor && !!(teamSchedule && teamSchedule.periods && teamSchedule.periods.length);
  // "Current": on the Payroll screen (mode "runnable") that is the earliest period that is over and not yet run, otherwise the period we are in; on Attendance
  // (mode "containing") always the period we are in. Worked out fresh each time, so it moves on after a period is run.
  const teamCurrent = () => {
    const ps = teamSchedule.periods, t = teamSchedule.today;
    if (teamSchedule.mode === "runnable") { const f = ps.findIndex((p) => p.kind !== "old" && !p.closedRunId); if (f >= 0 && ps[f].end < t) return f; }
    const inside = ps.findIndex((p) => p.start <= t && t <= p.end);
    return inside >= 0 ? inside : Math.max(0, ps.findIndex((p) => p.start > t));
  };
  let teamIdx = teamMode ? Math.max(0, Math.min(teamSchedule.periods.length - 1, teamSchedule.currentIndex)) : 0;
  if (teamMode && initialRange) { const i = teamSchedule.periods.findIndex((p) => p.start === initialRange.start && p.end === initialRange.end); if (i >= 0) teamIdx = i; }
  let period = defaultPeriod;
  const today = easternToday();
  const vis = (key) => (period === key ? "" : "display:none");
  const dayInput = el("input", { type: "date", value: today, style: vis("day") });
  const weekInput = el("input", { type: "date", value: today, style: vis("week") });
  const monthInput = el("input", { type: "month", value: today.slice(0, 7), style: vis("month") });
  const yearInput = el("input", { type: "number", value: today.slice(0, 4), style: vis("year") + ";max-width:100px" });
  let payPeriodEnd = teamMode ? teamSchedule.periods[teamIdx].end : nearestValidPayPeriodEnd(today, payPeriodAnchor);
  const payPeriodLabel = el("div", { class: "muted", style: `font-size:11.5px;${vis("payperiod")}` });
  const payPeriodStepper = el("div", { style: `display:flex;gap:8px;align-items:center;${vis("payperiod")}` });
  const customStartInput = el("input", { type: "date", value: today, style: "max-width:150px" });
  const customEndInput = el("input", { type: "date", value: today, style: "max-width:150px" });
  const customWrap = el("div", { style: `display:flex;gap:8px;align-items:center;flex-wrap:wrap;${vis("custom")}` }, [
    el("span", { class: "muted", style: "font-size:12px", text: "From" }), customStartInput,
    el("span", { class: "muted", style: "font-size:12px", text: "to" }), customEndInput,
  ]);

  function shiftPayPeriod(deltaDays) {
    if (teamMode) {
      teamIdx = Math.max(0, Math.min(teamSchedule.periods.length - 1, teamIdx + (deltaDays > 0 ? 1 : -1)));
      payPeriodEnd = teamSchedule.periods[teamIdx].end;
    } else {
      const d = new Date(payPeriodEnd + "T00:00:00Z");
      d.setUTCDate(d.getUTCDate() + deltaDays);
      payPeriodEnd = d.toISOString().slice(0, 10);
    }
    updatePayPeriodLabel();
    fire();
  }

  function formatPlainDate(dateStr) {
    // Formats a "YYYY-MM-DD" calendar date directly, with zero timezone conversion —
    // this is a plain date, not a real instant, so it should never shift based on
    // whatever timezone the browser happens to be in.
    const [y, m, d] = dateStr.split("-").map(Number);
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return `${months[m - 1]} ${d}`;
  }
  function updatePayPeriodLabel() {
    const end = new Date(payPeriodEnd + "T00:00:00Z");
    const start = new Date(end);
    start.setUTCDate(start.getUTCDate() - 13); // matches the server's non-overlapping 14-day span exactly
    const fmt = (d) => formatPlainDate(d.toISOString().slice(0, 10)); // read the calendar date straight from UTC, never through local-timezone display
    const fmtDay = (ymd) => `${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(ymd + "T00:00:00Z").getUTCDay()]} ${formatPlainDate(ymd)}`;
    if (teamMode) {
      const p = teamSchedule.periods[teamIdx];
      payPeriodLabel.textContent = p.kind === "old"
        ? `Covers ${formatPlainDate(p.start)} – ${formatPlainDate(p.end)} (payroll processed ${formatPlainDate(p.end)}) · old Wed–Tue cycle`
        : `Covers ${formatPlainDate(p.start)} \u2013 ${formatPlainDate(p.end)}` + [p.name, p.submit ? `submit ${fmtDay(p.submit)}` : "", p.paid ? `paid ${fmtDay(p.paid)}` : ""].filter(Boolean).map((x) => ` \u00B7 ${x}`).join("") + (p.note ? ` (${p.note})` : "") + (p.closedRunId ? (p.skipped ? " \u00B7 \u2713 paid another way" : " \u00B7 \u2713 payroll run") : "");
    } else {
      const standard = !payPeriodAnchor;               // a sales screen brings its own cycle; anything else here is standing in for the real schedule, which could not be loaded
      payPeriodLabel.textContent = `Covers ${fmt(start)} \u2013 ${fmt(end)}` + (standard ? " \u00B7 standard 2-week cycle (the pay schedule couldn't be loaded, so pay dates aren't shown here)" : ` (payroll processed ${fmt(end)})`);
    }
  }

  function currentParams() {
    if (period === "day") return { period, date: dayInput.value };
    if (period === "week") return { period, date: weekInput.value };
    if (period === "year") return { period, date: `${yearInput.value}-01-01` };
    if (period === "payperiod") {
      if (teamMode) { const p = teamSchedule.periods[teamIdx]; return p.kind === "old" ? { period, date: p.end } : { period: "custom", startDate: p.start, endDate: p.end }; } // the short periods are not 14 days, so they go in as exact dates
      return { period, date: payPeriodEnd };
    }
    if (period === "custom") return { period, startDate: customStartInput.value, endDate: customEndInput.value };
    return { period: "month", month: monthInput.value };
  }
  function fire() { onChange(currentParams()); }

  payPeriodStepper.appendChild(el("button", { class: "tab-btn", onclick: () => shiftPayPeriod(-14), text: "◀ Prev" }));
  payPeriodStepper.appendChild(el("button", { class: "tab-btn", onclick: () => { if (teamMode) { teamIdx = teamCurrent(); payPeriodEnd = teamSchedule.periods[teamIdx].end; } else payPeriodEnd = nearestValidPayPeriodEnd(today, payPeriodAnchor); updatePayPeriodLabel(); fire(); }, text: "Current" })); // uses this picker's own cycle (sales reps used to be sent to the techs' cycle here)
  payPeriodStepper.appendChild(el("button", { class: "tab-btn", onclick: () => shiftPayPeriod(14), text: "Next ▶" }));

  const periodTabs = el("div", { style: "display:flex;gap:6px;margin-bottom:8px;flex-wrap:wrap" });
  [["day", "Day"], ["week", "Week"], ["month", "Month"], ["year", "Year"], ["payperiod", "Pay period"], ["custom", "Custom"]].forEach(([p, label]) => {
    const btn = el("button", {
      class: "tab-btn" + (p === period ? " active" : ""),
      text: label,
    });
    btn.addEventListener("click", () => {
      period = p;
      Array.from(periodTabs.children).forEach((c) => c.classList.remove("active"));
      dayInput.style.display = p === "day" ? "" : "none";
      weekInput.style.display = p === "week" ? "" : "none";
      monthInput.style.display = p === "month" ? "" : "none";
      yearInput.style.display = p === "year" ? "" : "none";
      payPeriodStepper.style.display = p === "payperiod" ? "flex" : "none";
      payPeriodLabel.style.display = p === "payperiod" ? "" : "none";
      customWrap.style.display = p === "custom" ? "flex" : "none";
      if (p === "payperiod") updatePayPeriodLabel();
      btn.classList.add("active");
      if (p !== "custom") fire(); // custom waits for both dates - fired by its own inputs below instead
    });
    periodTabs.appendChild(btn);
  });

  [dayInput, weekInput, monthInput, yearInput].forEach((inp) => inp.addEventListener("change", fire));
  [customStartInput, customEndInput].forEach((inp) => inp.addEventListener("change", () => { if (period === "custom") fire(); }));
  if (period === "payperiod") updatePayPeriodLabel();

  const wrap = el("div", { class: "field", style: "max-width:320px" }, [
    el("label", { text: "Time period" }),
    periodTabs,
    dayInput, weekInput, monthInput, yearInput, payPeriodStepper,
    payPeriodLabel, customWrap,
  ]);
  return {
    el: wrap, getParams: currentParams,
    // techs and managers only: lets the Payroll screen read the period that is showing, move on to the next one, and refresh the label after a run
    team: teamMode ? { period: () => teamSchedule.periods[teamIdx], index: () => teamIdx, next: () => shiftPayPeriod(14), prev: () => shiftPayPeriod(-14), refresh: updatePayPeriodLabel, goTo: (id) => { const i = teamSchedule.periods.findIndex((p) => p.id === id); if (i >= 0) { teamIdx = i; payPeriodEnd = teamSchedule.periods[i].end; updatePayPeriodLabel(); fire(); } } } : null,
  };
}

let session = { role: null };
let currentTab = localStorage.getItem("lastTab") || "jobs";

async function boot() {
  session = await api("/api/session");
  if (session.role && !payScheduleCache) await loadPayScheduleCache();
  const hm = /^#payroll=(\d{4}-\d{2}-\d{2})_(\d{4}-\d{2}-\d{2})$/.exec(location.hash || "");
  if (hm && session.role === "owner") { pendingPayrollRange = { start: hm[1], end: hm[2] }; currentTab = "owner-payroll"; localStorage.setItem("lastTab", currentTab); history.replaceState(null, "", location.pathname + location.search); }
  render();
}

// ---------------- Live updates ----------------
// The server tells every open screen when the shop's data changed. The screen that is showing registers how to re-read itself (setLive); it only does so when nobody
// is typing, no pop-up or chat is open and nothing is mid-save, so a refresh never eats someone's half-typed note.
let liveRefresh = null, liveSrc = null, liveRev = null, liveDirty = false, liveLast = 0, liveTick = null, liveTouch = 0;
function setLive(fn) { liveRefresh = fn; }
function liveBusy() {
  if (document.hidden || liveInflight > 0 || Date.now() - liveTouch < 2000) return true;
  const a = document.activeElement;
  if (a && a !== document.body && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return true;
  return !!document.querySelector(".jc-chat, .inv-sheet, .more-sheet, [data-live-hold]");
}
function liveMarkDirty() { liveDirty = true; if (!liveTick) liveTick = setTimeout(liveRun, 1500 + Math.random() * 4000); }
function liveRun() {
  liveTick = null;
  if (!liveDirty || !liveRefresh) { liveDirty = false; return; }
  if (liveBusy() || Date.now() - liveLast < 10000) { liveTick = setTimeout(liveRun, 3000 + Math.random() * 3000); return; }
  liveDirty = false; liveLast = Date.now();
  try { const r = liveRefresh(); if (r && r.catch) r.catch(() => {}); } catch (e) {}
}
function liveSeen(rev) { if (liveRev !== null && rev !== liveRev) liveMarkDirty(); liveRev = rev; }
function startLive() {
  if (liveSrc || typeof EventSource === "undefined") return;
  try {
    const src = new EventSource("/api/live"); liveSrc = src;
    src.onmessage = (e) => liveSeen(Number(e.data));
    src.onerror = () => { if (src.readyState === 2) { liveSrc = null; setTimeout(() => { if (session.role) startLive(); }, 15000); } };
  } catch (e) { liveSrc = null; }
}
function stopLive() { if (liveSrc) { liveSrc.close(); liveSrc = null; } liveRev = null; liveRefresh = null; }
["pointerdown", "keydown", "input", "touchstart", "wheel"].forEach((ev) => document.addEventListener(ev, () => { liveTouch = Date.now(); }, { capture: true, passive: true }));
document.addEventListener("visibilitychange", () => { if (!document.hidden && session && session.role) { if (!liveSrc) startLive(); liveMarkDirty(); } });
// Safety net: if a network or proxy swallows the stream, a quiet check every 30 seconds still catches changes.
setInterval(() => { if (!session || !session.role || document.hidden) return; fetch("/api/rev", { cache: "no-store", credentials: "same-origin" }).then((r) => r.ok ? r.json() : null).then((v) => { if (v && typeof v.rev === "number" && v.live !== false) liveSeen(v.rev); }).catch(() => {}); }, 30000);

function render() {
  liveRefresh = null;
  if (session.role) startLive(); else stopLive();
  if (session.role && !payScheduleCache && !payScheduleLoading) { payScheduleLoading = true; loadPayScheduleCache().finally(() => { payScheduleLoading = false; }); }      // still without the real schedule: try again in the background, so the next screen opened has it
  const app = document.getElementById("app");
  app.innerHTML = "";

  if (!session.role) {
    app.appendChild(renderLoginScreen());
    return;
  }

  const roleLabel = session.role === "owner" ? "Owner" : session.role === "manager" ? "Manager" : session.role === "sales" ? "Sales" : "Employee";
  app.appendChild(el("div", { class: "header" }, [
    el("img", { class: "logo", src: "/logo.png", alt: "SBN Auto Styling" }),
    el("div", { style: "flex:1;min-width:0" }, [
      el("div", { class: "title oswald" }, [el("span", { text: "SBN Autostyling" }), el("span", { class: "hdr-word", text: " Tracker" })]),
      el("div", { class: "subtitle" }, [el("span", { class: "hdr-tag", text: "Window tint \u00B7 PPF \u00B7 Ceramic coating \u2014 " }), el("span", { class: "hdr-loc", text: session.shopLocation || "" })]),
      (() => {
        // Shows which release this screen is, and goes red if the server is on a different one.
        // A network hiccup alone never triggers the warning - only a real answer that doesn't match.
        const line = el("div", { class: "muted hdr-build", text: `build ${UI_BUILD}` });
        fetch("/api/version", { cache: "no-store" })
          .then(async (r) => { let v = null; if (r.ok) { try { v = await r.json(); } catch (e) {} } return { reached: true, v }; })
          .catch(() => ({ reached: false }))
          .then(({ reached, v }) => {
            if (!reached || (v && v.build === UI_BUILD)) return;
            line.style.color = "var(--red)";
            line.textContent = `\u26A0 screen ${UI_BUILD} \u00B7 server ${v && v.build ? v.build : "OLD"} \u2014 update both files`;
          });
        return line;
      })(),
    ]),
    el("div", { class: "hdr-acct" }, [
      el("div", { class: "hdr-name", text: session.name || "Owner" }),
      el("div", { class: "hdr-sub" }, [
        (session.name && session.name !== roleLabel) ? el("span", { class: "hdr-role", text: roleLabel + " \u00B7 " }) : null,
        el("button", { class: "hdr-out", onclick: async () => { await api("/api/logout", { method: "POST" }); await boot(); }, text: "Log out" }),
      ]),
    ]),
  ]));

  const content = el("div", { id: "content" });
  app.appendChild(content);
  app.appendChild(renderBottomNav());
  app.classList.remove("app-wide"); // every screen starts at the normal width; Job Status widens itself
  if (session.role === "owner") renderOwnerTabContent(content);
  else if (session.role === "manager") renderManagerTabContent(content);
  else if (session.role === "sales") renderSalesTabContent(content);
  else renderEmployeeTabContent(content);
}

function renderLoginScreen() {
  const inner = session.ownerPinSet ? renderLogin() : renderOwnerSetup();
  return el("div", { style: "min-height:78vh;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px" }, [
    el("img", { src: "/logo.png", alt: "SBN Auto Styling", style: "height:64px;width:auto;margin-bottom:10px" }),
    el("div", { style: "text-align:center;margin-bottom:28px" }, [
      el("div", { class: "muted", style: "font-size:11px;letter-spacing:0.12em;text-transform:uppercase", text: "Shop Management Tracker" }),
    ]),
    inner,
  ]);
}

function renderOwnerSetup() {
  const pinInput = el("input", { type: "password", placeholder: "Choose a PIN (4+ digits)" });
  const notice = el("div", { class: "notice" });
  return el("div", { class: "card", style: "max-width:360px;width:100%;border-top:2px solid var(--amber)" }, [
    el("div", { style: "font-size:11.5px;color:var(--sub);text-transform:uppercase;letter-spacing:0.06em;margin-bottom:14px;text-align:center", text: "First-time setup" }),
    el("div", { class: "field" }, [el("label", { text: "Create the owner PIN" }), pinInput]),
    el("button", { class: "primary", style: "width:100%;margin-top:6px", onclick: async () => {
      try { await api("/api/setup/owner-pin", { method: "POST", body: JSON.stringify({ pin: pinInput.value }) }); await boot(); }
      catch (e) { notice.className = "notice err"; notice.textContent = e.message; }
    }, text: "Set PIN & continue" }),
    notice,
  ]);
}

function renderLogin() {
  const pinInput = el("input", { type: "password", placeholder: "PIN" });
  const notice = el("div", { class: "notice" });
  const submit = async () => {
    try { session = await api("/api/login", { method: "POST", body: JSON.stringify({ pin: pinInput.value }) }); render(); }
    catch (e) { notice.className = "notice err"; notice.textContent = e.message; }
  };
  pinInput.addEventListener("keydown", (e) => { if (e.key === "Enter") submit(); });
  return el("div", { class: "card", style: "max-width:340px;width:100%;border-top:2px solid var(--amber)" }, [
    el("div", { class: "field" }, [el("label", { text: "Enter your PIN" }), pinInput]),
    el("button", { class: "primary", style: "width:100%;margin-top:6px", onclick: submit, text: "Log in" }),
    notice,
  ]);
}

// ---------- Statistics ----------
// The revenue cutoff used to sit as a card at the top of the Dashboard. It's still a real setting - jobs
// dated before it are left out of every revenue and commission total - so it lives here, tucked away.
function renderRevenueStartCard(onChanged) {
  const input = el("input", { type: "date" });
  const notice = el("span", { class: "muted", style: "font-size:11.5px" });
  async function loadIt() {
    const r = await api("/api/owner/revenue-start-date");
    if (r.revenueStartDate) {
      input.value = r.revenueStartDate;
      notice.textContent = `Currently tracking revenue from ${r.revenueStartDate} onward. Everything before that is excluded from every total, but still fully visible in All Jobs.`;
    } else {
      input.value = "";
      notice.textContent = "No cutoff set — every job ever entered counts toward revenue.";
    }
  }
  const card = el("div", { class: "card", style: "max-width:520px" }, [
    el("div", { class: "muted", style: "margin-bottom:8px", text: "REVENUE TRACKING START DATE — jobs before this date are excluded from every revenue and commission total everywhere, but stay completely visible in All Jobs, Search, and the schedule with their real prices intact. Nothing ever gets deleted or altered." }),
    el("div", { style: "display:flex;gap:8px;align-items:center;flex-wrap:wrap" }, [
      input,
      el("button", { class: "primary", text: "Set cutoff", onclick: async () => { await api("/api/owner/revenue-start-date", { method: "POST", body: JSON.stringify({ date: input.value }) }); await loadIt(); onChanged(); } }),
      el("button", { class: "ghost", text: "Clear cutoff", onclick: async () => { await api("/api/owner/revenue-start-date", { method: "POST", body: JSON.stringify({ date: null }) }); await loadIt(); onChanged(); } }),
    ]),
    notice,
  ]);
  return { el: card, load: loadIt };
}

const STAT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function statDay(ymd, withYear) {
  const [y, m, d] = ymd.split("-").map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
  return `${wd} ${STAT_MONTHS[m - 1]} ${d}${withYear ? ", " + y : ""}`;
}
function statMonth(ym) { const [y, m] = ym.split("-").map(Number); return `${STAT_MONTHS[m - 1]} ${y}`; }
const statPct = (n) => `${(Math.round((n || 0) * 10) / 10).toFixed(1)}%`;
const statHour = (h) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? "AM" : "PM"}`;
const statPlural = (n, one, many) => `${n} ${n === 1 ? one : many || one + "s"}`;

// A small "up or down compared with the period before" line. Percent for money and counts, points for rates.
function statDelta(cur, prev, kind, lowerIsBetter) {
  if (prev === null || prev === undefined) return null;
  const same = (t) => el("div", { class: "muted", style: "font-size:11px;margin-top:2px", text: t });
  let text, good;
  if (kind === "points") {
    const diff = cur - prev;
    if (Math.abs(diff) < 0.05) return same("no change vs previous");
    text = `${diff > 0 ? "▲" : "▼"} ${(Math.round(Math.abs(diff) * 10) / 10).toFixed(1)} pts vs previous`;
    good = lowerIsBetter ? diff < 0 : diff > 0;
  } else if (prev === 0) {
    if (cur === 0) return null;
    text = "▲ new vs previous"; good = !lowerIsBetter;
  } else {
    const pct = ((cur - prev) / prev) * 100;
    if (Math.abs(pct) < 0.05) return same("no change vs previous");
    text = `${pct > 0 ? "▲" : "▼"} ${(Math.round(Math.abs(pct) * 10) / 10).toFixed(1)}% vs previous`;
    good = lowerIsBetter ? pct < 0 : pct > 0;
  }
  return el("div", { style: `font-size:11px;margin-top:2px;color:${good ? "var(--green)" : "var(--red)"}`, text });
}
function statTile(label, value, opts = {}) {
  return el("div", { class: "metric" }, [
    el("div", { class: "metric-label", text: label }),
    el("div", { class: "metric-value", style: opts.color ? `color:${opts.color}` : "", text: value }),
    opts.sub ? el("div", { class: "muted", style: "font-size:11px;margin-top:2px", text: opts.sub }) : null,
    opts.delta || null,
  ]);
}
// A table can say how wide it needs to be (minw). On a screen narrower than that it scrolls sideways inside its own box instead of cutting its numbers off.
function statTable(headers, rows, cols, fs, minw) {
  if (rows.length === 0) return el("div", { class: "muted", style: "font-size:12px", text: "Nothing in this period." });
  const tpl = `grid-template-columns:${cols || `minmax(0,1.6fr) repeat(${headers.length - 1},minmax(0,1fr))`}`;      // a table can set its own widths when its numbers need more room
  const line = (cells, head) => el("div", { style: `display:grid;${tpl};gap:8px;align-items:center;padding:6px 0;${head ? "color:var(--sub);font-size:10.5px;" : `border-top:0.5px solid var(--border);font-size:${fs || 12.5}px;`}` },
    cells.map((c, i) => el("div", { style: `${i ? "text-align:right;" : ""}${!head && i ? "font-family:'JetBrains Mono',monospace;" : ""}overflow:hidden;text-overflow:ellipsis`, text: c })));
  const tbl = el("div", {}, [line(headers, true), ...rows.map((r) => line(r))]);
  return minw ? el("div", { style: "overflow-x:auto", "data-part": "stat-scroll" }, [el("div", { style: `min-width:${minw}px` }, [tbl])]) : tbl;
}
function statSection(title, ...children) {
  return el("div", { class: "card", style: "margin-bottom:14px" }, [el("div", { class: "muted", style: "font-size:11px;letter-spacing:0.03em;margin-bottom:8px", text: title }), ...children]);
}

async function renderStatistics(content) {
  let allTime = false, latestRequestId = 0, lastParams = null;
  const picker = renderPeriodPicker((params) => { allTime = false; syncAll(); load(params); }, "month");
  const allBtn = el("button", { class: "ghost", text: "All time", onclick: () => { allTime = true; syncAll(); load({ period: "all" }); } });
  const syncAll = () => { allBtn.className = allTime ? "primary" : "ghost"; };
  const recordsWrap = el("div");
  const periodLine = el("div", { class: "muted", style: "font-size:12px;margin:8px 0 12px" });
  const body = el("div");
  const revenueCard = renderRevenueStartCard(() => load(lastParams));
  const advBody = el("div", { style: "display:none;margin-top:10px" }, [revenueCard.el]);
  const advBtn = el("button", { class: "ghost", text: "Advanced ▸", onclick: () => {
    const open = advBody.style.display !== "none";
    advBody.style.display = open ? "none" : "block";
    advBtn.textContent = open ? "Advanced ▸" : "Advanced ▾";
  } });

  function renderRecords(r) {
    const cols = [["week", "This week"], ["month", "This month"], ["year", "This year"], ["all", "All time"]];
    const cell = (when, main, sub) => el("div", { style: "min-width:0" }, [
      el("div", { class: "muted", style: "font-size:10.5px", text: when }),
      el("div", { class: "mono", style: "font-size:16px;font-weight:600", text: main }),
      el("div", { class: "muted", style: "font-size:11px", text: sub }),
    ]);
    const grid = (cells) => el("div", { style: "display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px" }, cells);
    const dayRow = (map, mainFn, subFn) => grid(cols.map(([k, label]) => (map[k] ? cell(label, mainFn(map[k]), subFn(map[k])) : cell(label, "—", "nothing yet"))));
    recordsWrap.innerHTML = "";
    recordsWrap.appendChild(statSection("BEST DAY SO FAR · MONEY COLLECTED", dayRow(r.bestDayCollected, (x) => money(x.revenue), (x) => `${statDay(x.day, true)} · ${statPlural(x.cars, "car")}`)));
    recordsWrap.appendChild(statSection("BEST DAY SO FAR · CARS SERVICED", dayRow(r.bestDayCars, (x) => statPlural(x.cars, "car"), (x) => `${statDay(x.day, true)} · ${money(x.revenue)}`)));
    recordsWrap.appendChild(statSection("BEST DAY SO FAR · DEALS CLOSED (VALUE)", dayRow(r.bestDayClosed, (x) => money(x.value), (x) => `${statDay(x.day, true)} · ${statPlural(x.count, "deal")}`)));
    const bucket = (b, subFn) => (b ? [money(b.revenue), subFn(b)] : ["—", "nothing yet"]);
    recordsWrap.appendChild(statSection("BEST WEEK AND MONTH · MONEY COLLECTED", grid([
      cell("Best week this year", ...bucket(r.bestWeek.year, (b) => `Week of ${statDay(b.key)}`)), cell("Best week ever", ...bucket(r.bestWeek.all, (b) => `Week of ${statDay(b.key, true)}`)),
      cell("Best month this year", ...bucket(r.bestMonth.year, (b) => statMonth(b.key))), cell("Best month ever", ...bucket(r.bestMonth.all, (b) => statMonth(b.key))),
    ])));
  }

  function renderBody(d) {
    body.innerHTML = "";
    const h = d.headline, p = d.previous, pv = (k) => (p ? p[k] : null);
    const range = d.period.key === "all" ? `All time (${statDay(d.period.start, true)} to today)` : d.period.start === d.period.end ? statDay(d.period.start, true) : `${statDay(d.period.start, true)} to ${statDay(d.period.end, true)}`;
    periodLine.textContent = `${range}${p ? " · compared with the period before it" : ""}`;
    body.appendChild(el("div", { class: "metric-grid" }, [
      statTile("Money collected", money(h.revenue), { sub: `${statPlural(h.paidJobs, "paid job")}`, delta: statDelta(h.revenue, pv("revenue")), color: "var(--green)" }),
      statTile("Cars serviced", String(h.carsServiced), { delta: statDelta(h.carsServiced, pv("carsServiced")) }),
      statTile("Average ticket", money(h.avgTicket), { sub: "per paid job", delta: statDelta(h.avgTicket, pv("avgTicket")) }),
      statTile("Deals closed", String(h.dealsClosed), { sub: `avg ${money(h.avgDeal)}`, delta: statDelta(h.dealsClosed, pv("dealsClosed")), color: "var(--cyan)" }),
      statTile("Closed value", money(h.dealValue), { sub: "base price of deals closed", delta: statDelta(h.dealValue, pv("dealValue")), color: "var(--amber)" }),
      statTile("Upsell revenue", money(h.upsellRevenue), { sub: `${statPct(h.upsellPercent)} of money collected`, delta: statDelta(h.upsellRevenue, pv("upsellRevenue")) }),
      statTile("Upsell attach rate", statPct(h.attachRate), { sub: "serviced cars with an upsell", delta: statDelta(h.attachRate, pv("attachRate"), "points") }),
      statTile("No-show rate", statPct(h.noShowRate), { sub: `${h.noShow} no-show, ${h.arrived} arrived`, delta: statDelta(h.noShowRate, pv("noShowRate"), "points", true) }),
      statTile("Cancelled", String(h.cancelled), { sub: `${statPct(h.cancelRate)} of those booked`, delta: statDelta(h.cancelRate, pv("cancelRate"), "points", true) }),
      statTile("Still to show", money(h.pendingValue), { sub: statPlural(h.pendingJobs, "booked job") }),
      statTile("Walk-in money", money(h.walkInRevenue), { delta: statDelta(h.walkInRevenue, pv("walkInRevenue")) }),
      statTile("Online-booking money", money(h.onlineRevenue), { delta: statDelta(h.onlineRevenue, pv("onlineRevenue")) }),
      statTile("Tips", money(h.tips), { delta: statDelta(h.tips, pv("tips")) }),
      statTile("Expenses logged", money(d.cash.expensesTotal), { sub: "from Cash & Expenses", color: "var(--red)" }),
      statTile("Collected minus expenses", money(d.cash.collectedMinusExpenses), { sub: "before pay and commissions", color: d.cash.collectedMinusExpenses < 0 ? "var(--red)" : "var(--green)" }),
      statTile("Booked this far ahead", `${(Math.round(d.leadTime.avgDays * 10) / 10).toFixed(1)} days`, { sub: `${statPct(d.leadTime.sameDayPercent)} booked the same day` }),
    ]));

    // Money and cars over time
    const pts = d.trend.points, top = Math.max(1, ...pts.map((x) => x.revenue));
    const unitName = { day: "day", week: "week", month: "month" }[d.trend.unit];
    const label = (x) => (d.trend.unit === "month" ? statMonth(x.key) : d.trend.unit === "week" ? `Week of ${statDay(x.key)}` : statDay(x.key));
    body.appendChild(statSection(`MONEY COLLECTED BY ${unitName.toUpperCase()}`,
      el("div", { style: "display:flex;align-items:flex-end;gap:3px;height:120px;overflow-x:auto;padding-bottom:4px" }, pts.map((x) => el("div", {
        title: `${label(x)}: ${money(x.revenue)} · ${statPlural(x.cars, "car")}`, "data-bar": x.key,
        style: `flex:1 0 ${pts.length > 40 ? 6 : 14}px;background:var(--green);height:${Math.max(2, (x.revenue / top) * 100)}%;border-radius:3px 3px 0 0;opacity:${x.revenue ? 1 : 0.25}`,
      }))),
      el("div", { class: "muted", style: "font-size:11px;margin-top:6px", text: pts.length ? `${pts.length} ${unitName}${pts.length === 1 ? "" : "s"} · ${label(pts[0])} to ${label(pts[pts.length - 1])} · tallest bar ${money(top === 1 && !pts.some((x) => x.revenue) ? 0 : top)}` : "No data yet." })));

    body.appendChild(statSection("BY SERVICE", statTable(["Service", "Jobs", "Money", "Avg ticket", "Share"], d.byService.map((x) => [x.service, String(x.jobs), money(x.revenue), money(x.avgTicket), statPct(x.share)]), "minmax(0,0.85fr) minmax(0,0.5fr) minmax(0,1.35fr) minmax(0,1.35fr) minmax(0,0.75fr)", null, 312)));
    body.appendChild(statSection("SALES REPS · RANKED BY VALUE CLOSED", statTable(["Rep", "Deals", "Closed", "Showed", "Show rate", "Commission"], d.bySalesRep.map((x) => [x.name, String(x.dealsClosed), money(x.dealValue), String(x.showed), x.showRate === null ? "—" : statPct(x.showRate), money(x.commission)]), "minmax(0,0.8fr) minmax(0,0.5fr) minmax(0,1.35fr) minmax(0,0.65fr) minmax(0,0.8fr) minmax(0,1.25fr)", 11.5, 372)));
    const pt = d.peopleTotals, redoTxt = (n, rate) => (rate === null || rate === undefined ? String(n) : `${n} (${Math.round(rate)}%)`);
    body.appendChild(statSection("TECHS AND MANAGERS: CARS AND UPSELLS", statTable(["Name", "Role", "Cars", "Solo", "Upsells", "Upsell $"], d.people.length ? [...d.people.map((x) => [x.name, x.role === "Manager" ? "Mgr" : x.role, String(x.carsCompleted), String(x.carsSolo || 0), String(x.upsells), money(x.upsellRevenue)]), ["Total", "", String(pt.carsCompleted), String(pt.carsSolo || 0), String(pt.upsells), money(pt.upsellRevenue)]] : [], "minmax(0,1.2fr) minmax(0,0.5fr) minmax(0,0.5fr) minmax(0,0.5fr) minmax(0,0.7fr) minmax(0,1.2fr)")));
    body.appendChild(statSection("TECHS AND MANAGERS: WALK-INS AND REDOS", statTable(["Name", "Walk-ins", "Walk-in $", "Redos"], d.people.length ? [...d.people.map((x) => [x.name, x.walkIns === x.walkInPaid ? String(x.walkIns) : `${x.walkInPaid} of ${x.walkIns}`, money(x.walkInRevenue), redoTxt(x.redos, x.redoRate)]), ["Total", pt.walkIns === pt.walkInPaid ? String(pt.walkIns) : `${pt.walkInPaid} of ${pt.walkIns}`, money(pt.walkInRevenue), redoTxt(pt.redos, pt.redoRate)]] : [], "minmax(0,1fr) minmax(0,1fr) minmax(0,1.3fr) minmax(0,1.25fr)"),
      el("div", { class: "muted", style: "font-size:11px;margin-top:6px", text: "Walk-ins: the ones they closed that arrived and were paid, out of all they closed (cancelled ones are left out). Walk-in $ is the base price of those, the same as Payroll. Redos are the ones counted against the person, with the rate out of the cars they worked." })));

    const busiest = d.byDayOfWeek.reduce((a, x) => (x.avgRevenue > (a ? a.avgRevenue : -1) ? x : a), null);
    body.appendChild(statSection("DAY OF THE WEEK", statTable(["Day", "Jobs", "Money", "Avg per day", "Cars"], d.byDayOfWeek.map((x) => [x.day + (busiest && busiest.avgRevenue > 0 && x.day === busiest.day ? "  ★ busiest" : ""), String(x.jobs), money(x.revenue), money(x.avgRevenue), String(x.cars)]), "minmax(0,1.15fr) minmax(0,0.5fr) minmax(0,1.35fr) minmax(0,1.2fr) minmax(0,0.5fr)", null, 316),
      el("div", { class: "muted", style: "font-size:11px;margin-top:6px", text: "The average divides by how many of that weekday fell in the period, so five Saturdays don't make Saturday look busier." })));
    const hmax = Math.max(1, ...d.byHour.map((x) => x.jobs));
    body.appendChild(statSection("WHAT TIME CARS COME IN", d.byHour.length === 0 ? el("div", { class: "muted", style: "font-size:12px", text: "Nothing in this period." }) : el("div", {}, d.byHour.map((x) => el("div", { style: "display:flex;align-items:center;gap:8px;margin-bottom:3px" }, [
      el("span", { class: "muted", style: "font-size:11px;width:54px", text: statHour(x.hour) }),
      el("div", { style: "flex:1;background:var(--panel);border-radius:4px;height:12px" }, [el("div", { style: `background:var(--cyan);height:100%;border-radius:4px;width:${(x.jobs / hmax) * 100}%` })]),
      el("span", { class: "mono", style: "font-size:11px;width:24px;text-align:right", text: String(x.jobs) }),
    ])))));
    body.appendChild(statSection("HOW PEOPLE PAY", statTable(["Method", "Jobs", "Money"], d.paymentMix.map((x) => [{ cash: "Cash", card: "Card", both: "Cash + card", unknown: "Not recorded" }[x.method] || x.method, String(x.jobs), money(x.revenue)]))));
    body.appendChild(statSection("TOP UPSELLS", statTable(["Upsell", "Sold", "Money"], d.topUpsells.map((x) => [x.name, String(x.count), money(x.revenue)]))));
    body.appendChild(statSection("CUSTOMERS",
      statTable(["", "Jobs", "Share"], d.customers.jobs ? [["From new customers", String(d.customers.newJobs), statPct(100 - d.customers.returningPercent)], ["From returning customers", String(d.customers.returningJobs), statPct(d.customers.returningPercent)]] : []),
      el("div", { class: "muted", style: "font-size:11px;margin-top:6px", text: `Ever: ${statPlural(d.customers.allTimeCustomers, "customer")}, ${d.customers.allTimeRepeatCustomers} of them came back for a second job.` })));
    body.appendChild(statSection("CASH AND EXPENSES",
      statTable(["", "Amount"], [["Customer cash logged", money(d.cash.customerCashLogged)], ["Expenses logged", money(d.cash.expensesTotal)], ["Money collected minus expenses", money(d.cash.collectedMinusExpenses)]]),
      d.cash.expensesByCategory.length ? el("div", { style: "margin-top:8px" }, [statTable(["Expense category", "Entries", "Total"], d.cash.expensesByCategory.map((x) => [x.category, String(x.entries), money(x.total)]))]) : null));

    body.appendChild(el("div", { class: "muted", style: "font-size:11px;margin:4px 0 10px", text: "Money collected means jobs marked paid, counted on the day of the appointment, never counting cancelled jobs: the same as the Dashboard's Total revenue. Records only count days up to today. Bookings marked as reschedules aren't counted as deals closed." }));
    if (d.cutoff) body.appendChild(el("div", { style: "font-size:12px;color:var(--amber);margin-bottom:10px", text: `Counting jobs from ${d.cutoff} onward only (the revenue start date). Change it under Advanced below.` }));
  }

  async function load(params) {
    const p = params || lastParams || picker.getParams();
    lastParams = p;
    const thisId = ++latestRequestId;
    let d;
    try { d = await api("/api/owner/statistics?" + new URLSearchParams(p).toString()); }
    catch (e) {
      if (thisId !== latestRequestId) return;
      body.innerHTML = "";
      body.appendChild(el("div", { class: "notice err", text: `Couldn't load the statistics: ${e.message || "something went wrong"}. Change the period or reload to try again.` }));
      return;
    }
    if (thisId !== latestRequestId) return; // a newer request already won
    renderRecords(d.records);
    renderBody(d);
  }

  content.appendChild(el("div", { class: "muted", style: "font-size:12px;margin-bottom:10px", text: "This location only. Pick a period for the numbers below; the best-day records at the top are always all-time." }));
  content.appendChild(recordsWrap);
  content.appendChild(picker.el);
  const dlBtn = el("button", { class: "ghost", "data-act": "stats-download", text: "Download CSV", onclick: () => { const p = lastParams || picker.getParams(); window.location.href = "/api/owner/statistics/export?" + new URLSearchParams(p).toString(); } });
  content.appendChild(el("div", { style: "margin-bottom:4px;display:flex;gap:8px;flex-wrap:wrap;align-items:center" }, [allBtn, dlBtn]));
  content.appendChild(el("div", { class: "muted", "data-part": "stats-download-note", style: "font-size:11px;margin-bottom:4px", text: "Download: every table on this page for the period shown, with no pay figures and no customer details. Opens in Excel or Sheets, or upload it to a chat." }));
  content.appendChild(periodLine);
  content.appendChild(body);
  content.appendChild(el("div", { style: "margin-top:6px" }, [advBtn, advBody]));
  await Promise.all([load(), revenueCard.load()]);
}

const TAB_ICONS = {
  "owner-summary": "📊", "owner-stats": "📈", "owner-payroll": "💵", "owner-sales": "🗓", "manager-jobs": "🚗",
  "owner-serviced": "✅", "owner-audit": "🕐", "owner-edit-history": "📝",
  "owner-redos": "\u{1F501}", "owner-ghlvalues": "\u{1F4B2}", "owner-shopsettings": "\u{1F3EA}", "owner-moneydash": "\u{1F4CA}", "owner-cleanup": "🧹", "owner-attendance": "✅", "owner-search": "🔍", "owner-team": "🧰",
  "owner-managers": "🧑‍💼", "owner-salesreps": "🤝", "owner-removed": "♻️", "owner-test": "🛠",
  "manager-performance": "📈", "manager-shop": "🏪", "sales-schedule": "📋", "sales-fullschedule": "🗓",
  "sales-performance": "📈", "schedule": "🗓", "performance": "📈",
};

const NAV_ICONS = {
  "owner-summary": `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>`,
  "owner-payroll": `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M14.6 9.3c-.6-.8-1.5-1.3-2.7-1.3-1.5 0-2.6.8-2.6 2 0 3 5.4 1.6 5.4 4.4 0 1.2-1.1 2-2.7 2-1.3 0-2.3-.5-2.9-1.4M12 6.5V8m0 8v1.5"/></svg>`,
  "owner-sales": `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11"/><path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01"/></svg>`,
  "manager-jobs": `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 16v-5l1.8-4.2A2 2 0 0 1 8.6 5.6h6.8a2 2 0 0 1 1.8 1.2L19 11v5"/><path d="M3 16h18v2.5a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1V16H7v2.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M7.5 13h.01M16.5 13h.01"/></svg>`,
  "sales-schedule": `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9zM9 12h6M9 16h4"/></svg>`,
  "calendar": `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>`,
  "chart": `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19V5M4 19h16"/><path d="M8 15l3-4 3 2 4-6"/></svg>`,
  "menu": `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>`,
};
NAV_ICONS["sales-fullschedule"] = NAV_ICONS.calendar; NAV_ICONS.schedule = NAV_ICONS.calendar;
NAV_ICONS["sales-performance"] = NAV_ICONS.chart; NAV_ICONS["manager-performance"] = NAV_ICONS.chart; NAV_ICONS.performance = NAV_ICONS.chart;
// bottom-bar icon: a clean line icon (the same family as the More menu), falling back to the old emoji if a tab has none
function tabIcon(key) {
  const svg = NAV_ICONS[key] || MORE_ICONS[key], d = el("div", { class: "tab-icon" });
  if (svg) d.innerHTML = svg; else d.textContent = TAB_ICONS[key] || "\u2022";
  return d;
}

function renderBottomNav() {
  let allTabs, primaryKeys;
  if (session.role === "owner") {
    allTabs = [["owner-summary", "Dashboard"], ["owner-stats", "Statistics"], ["owner-payroll", "Payroll"], ["owner-sales", "All jobs"], ["manager-jobs", "Job status"], ["owner-serviced", "Serviced Cars"], ["owner-arrived", "Cars Arrived"], ["owner-unpaid", "Unpaid Arrivals"], ["owner-audit", "Commission Audit"], ["owner-edit-history", "Edit History"], ["owner-cash", "Cash & Expenses"], ["owner-cleanup", "Cleanup"], ["owner-redos", "Redos"], ["owner-ghlvalues", "GHL values"], ["owner-moneydash", "Clover Dashboard"], ["owner-shopsettings", "Shop details"], ["owner-deadbookings", "No-shows & Cancels"], ["owner-attendance", "Attendance"], ["owner-search", "Search"], ["owner-team", "Employees"], ["owner-managers", "Managers"], ["owner-salesreps", "Sales Reps"], ["owner-removed", "Removed people"], ["owner-test", "Test tool"]];
    primaryKeys = ["owner-summary", "manager-jobs", "owner-sales", "owner-payroll"];
  } else if (session.role === "manager") {
    allTabs = [["manager-jobs", "Job status"], ["owner-unpaid", "Unpaid Arrivals"], ["owner-cleanup", "Cleanup"], ["owner-redos", "Redos"], ["owner-deadbookings", "No-shows & Cancels"], ["owner-attendance", "Attendance"], ["owner-search", "Search"], ["owner-team", "Employees"], ["manager-cash", "Cash"], ["manager-performance", "My performance"], ["manager-shop", "Shop performance"]];
    primaryKeys = ["manager-jobs", "owner-unpaid", "manager-cash", "owner-attendance"];
  } else if (session.role === "sales") {
    allTabs = [["sales-schedule", "My Bookings"], ["sales-fullschedule", "Full Schedule"], ["sales-performance", "My Performance"]];
    primaryKeys = allTabs.map((t) => t[0]);
  } else {
    allTabs = [["schedule", "Schedule"], ["performance", "My performance"]];
    primaryKeys = allTabs.map((t) => t[0]);
  }

  // A tab saved from a previous session might belong to a different role (someone else
  // logged in on this same phone) - fall back to this role's default rather than land on
  // something invalid or blank.
  if (!allTabs.some((t) => t[0] === currentTab)) {
    currentTab = allTabs[0][0];
    localStorage.setItem("lastTab", currentTab);
  }

  const primaryTabs = primaryKeys.map((k) => allTabs.find((t) => t[0] === k));
  const moreTabs = allTabs.filter((t) => !primaryKeys.includes(t[0]));

  const bar = el("div", { class: "bottom-tabs" });
  primaryTabs.forEach(([key, label]) => {
    bar.appendChild(el("button", {
      class: "bottom-tab" + (currentTab === key ? " active" : ""),
      onclick: () => { currentTab = key; localStorage.setItem("lastTab", currentTab); render(); },
    }, [
      tabIcon(key),
      el("div", { text: label }),
    ]));
  });
  if (moreTabs.length) {
    const isMoreActive = moreTabs.some((t) => t[0] === currentTab);
    bar.appendChild(el("button", {
      class: "bottom-tab" + (isMoreActive ? " active" : ""),
      onclick: () => openMoreSheet(moreTabs),
    }, [
      tabIcon("menu"),
      el("div", { text: "More" }),
    ]));
  }
  return bar;
}

function closeMoreSheet() {
  document.querySelectorAll(".more-sheet, .more-sheet-backdrop").forEach((n) => n.remove());
}

// The More menu: every tab that does not fit in the bottom bar, sorted into labeled groups and laid out as two-column tiles with icons, so it reads at a glance and
// fits on a phone without a long scroll. A tab that is not listed in a group below still shows (under "More"), so a new tab can never go missing.
const MORE_GROUPS = [
  ["Money", ["owner-cash", "owner-moneydash", "manager-cash", "owner-unpaid", "owner-stats", "owner-deadbookings"]],
  ["Jobs", ["owner-serviced", "owner-arrived", "owner-search", "owner-cleanup"]],
  ["Records", ["owner-audit", "owner-edit-history", "owner-attendance", "manager-shop", "owner-redos", "owner-ghlvalues"]],
  ["Settings", ["owner-shopsettings"]],
  ["People", ["owner-team", "owner-managers", "owner-salesreps", "owner-removed"]],
  ["Tools", ["owner-test"]],
];
const MORE_ICONS = {
  "owner-removed": `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>`,
  "owner-cash": `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="18" height="10" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6.5 12h.01M17.5 12h.01"/></svg>`,
  "manager-cash": `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="18" height="10" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6.5 12h.01M17.5 12h.01"/></svg>`,
  "owner-unpaid": `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M14.5 9.2c-.5-.8-1.4-1.2-2.5-1.2-1.5 0-2.5.8-2.5 1.9 0 2.7 5 1.3 5 4 0 1.1-1.1 2-2.5 2-1.1 0-2-.5-2.5-1.3M12 6.5V8M12 16v1.5"/></svg>`,
  "owner-stats": `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 20V11M12 20V4M19 20v-6"/></svg>`,
  "owner-serviced": `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/></svg>`,
  "owner-arrived": `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>`,
  "owner-search": `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>`,
  "owner-redos": `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 4v5h-5"/></svg>`,
  "owner-deadbookings": `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0"/><path d="M17 8l5 5M22 8l-5 5"/></svg>`,
  "owner-cleanup": `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h16M7 20l2-8h6l2 8M10 12V5a2 2 0 014 0v7"/></svg>`,
  "owner-audit": `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`,
  "owner-edit-history": `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/></svg>`,
  "owner-attendance": `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M9 15l2 2 4-4"/></svg>`,
  "manager-shop": `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9l1.5-5h15L21 9"/><path d="M4 9v11h16V9"/><path d="M3 9a3 3 0 006 0 3 3 0 006 0 3 3 0 006 0"/></svg>`,
  "owner-team": `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="12" rx="2"/><path d="M9 8V6a2 2 0 012-2h2a2 2 0 012 2v2M3 13h18"/></svg>`,
  "owner-managers": `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/></svg>`,
  "owner-salesreps": `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.5 3-6 6.5-6s6.5 2.5 6.5 6M16 4.5a3.5 3.5 0 010 7M18 14.5c2.2.6 3.5 2.4 3.5 5.5"/></svg>`,
  "owner-test": `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 7a4 4 0 105 5l-3 .5-1.5-1.5.5-3z"/><path d="M13 12l-8 8"/></svg>`,
};
const MORE_CLOSE_ICON = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>`;
function openMoreSheet(moreTabs) {
  const label = Object.fromEntries(moreTabs);
  const placed = new Set(), groups = [];
  MORE_GROUPS.forEach(([name, keys]) => {
    const mine = keys.filter((k) => label[k] !== undefined);
    mine.forEach((k) => placed.add(k));
    if (mine.length) groups.push([name, mine]);
  });
  const rest = moreTabs.map((t) => t[0]).filter((k) => !placed.has(k));
  if (rest.length) groups.push(["More", rest]);
  const tile = (key) => el("button", {
    class: "more-sheet-item" + (currentTab === key ? " active" : ""),
    "aria-current": currentTab === key ? "page" : "false",
    onclick: () => { currentTab = key; localStorage.setItem("lastTab", currentTab); closeMoreSheet(); render(); },
  }, [el("span", { class: "more-ico", html: MORE_ICONS[key] || "" }), el("span", { text: label[key] })]);
  const backdrop = el("div", { class: "more-sheet-backdrop", onclick: closeMoreSheet });
  const sheet = el("div", { class: "more-sheet", role: "dialog", "aria-label": "More" }, [
    el("div", { class: "more-grab" }),
    el("div", { class: "more-head" }, [el("div", { class: "more-title", text: "More" }), el("button", { class: "more-close", "aria-label": "Close", html: MORE_CLOSE_ICON, onclick: closeMoreSheet })]),
    ...groups.map(([name, keys]) => el("div", { class: "more-group" }, [el("div", { class: "more-group-title", text: name }), el("div", { class: "more-grid" }, keys.map(tile))])),
  ]);
  document.body.appendChild(backdrop);
  document.body.appendChild(sheet);
}

// ---------------- Employee views ----------------
async function renderEmployeeTabContent(content) {
  if (currentTab === "performance") return renderPerformance(content);
  return renderSchedule(content);
}

// The tech's schedule: a strip of days with the number of cars on each, then the chosen day as a timeline (time on the left, the car on the right).
// Only the car (year, make, model) and the time are shown: no service and no price, and the server doesn't send them either.
// Tapping a car opens its work card: upsell, tip, notes, walk-around video. Cancelled and no-show cars stay on the list, greyed out and not counted.
async function renderSchedule(content) {
  const addDays = (iso, n) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const today = easternToday(), open = new Set();
  let selected = today, stripStart = today, jobsNow = [], nextIdNow = null;
  const dow = (iso) => new Date(iso + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
  const dayWord = (iso) => iso === today ? "Today" : iso === addDays(today, 1) ? "Tomorrow" : iso === addDays(today, -1) ? "Yesterday" : new Date(iso + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" });
  const clock = (d) => new Date(d).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" });
  const title = el("div", { "data-part": "tech-day-title", style: "font-size:19px;font-weight:600" }), sub = el("div", { class: "muted", "data-part": "tech-day-sub", style: "font-size:12px;min-height:15px" });
  const arrow = (txt, label, delta) => el("button", { type: "button", class: "ghost", "data-act": delta < 0 ? "strip-prev" : "strip-next", "aria-label": label, text: txt, style: "padding:2px 14px;font-size:20px;line-height:1.2", onclick: () => { stripStart = addDays(stripStart, delta * 7); selected = stripStart; load(); } });
  const strip = el("div", { "data-part": "tech-day-strip", style: "display:flex;gap:6px;margin-bottom:14px" }), list = el("div", { "data-part": "tech-timeline" });
  const emptyMsg = el("div", { class: "muted", style: "display:none;padding:10px 0", text: "No cars on this day." });
  const tag = (txt, color) => el("span", { style: `font-size:11px;padding:2px 8px;border-radius:8px;margin-right:6px;border:0.5px solid ${color};color:${color}`, text: txt });

  function workCard(job) {
    const box = el("div", { "data-part": "tech-work", style: "margin-top:10px;border-top:0.5px solid var(--border);padding-top:10px" });
    if (job.customerName || job.customerPhone) box.appendChild(el("div", { class: "muted", text: `${job.customerName || ""}${job.customerPhone ? " \u00b7 " + job.customerPhone : ""}` }));
    box.appendChild(el("div", { class: "muted", style: "margin-bottom:8px", text: `Worked by: ${job.employeeNames}` }));
    box.appendChild(el("div", { style: "margin-bottom:6px" }, [
      ...(job.myUpsells || []).map((u) => el("span", { class: "pill", text: u.name })),
      el("span", { class: "muted", style: "font-size:12px", "data-part": "upsell-count", text: job.upsellCount ? `${job.upsellCount} upsell${job.upsellCount === 1 ? "" : "s"} logged on this car` : "No upsells logged yet" })]));
    box.appendChild(renderUpsellForm(job.id, () => load()));
    box.appendChild(renderPhotoGrid(job, () => load()));
    box.appendChild(renderNotesSection(job, () => load()));
    box.appendChild(renderTechTipRow(job, () => load()));
    return box;
  }
  // One car as a small card inside its column: time on top, car under it. Tapping it opens the work card in a full-width panel under the columns (a half-width column is too narrow for photos and notes).
  function card(job, nextId) {
    const dead = job.status === "cancelled" || job.status === "no_show", isNext = job.id === nextId, isOpen = !dead && open.has(job.id);
    const tags = el("div", { style: "margin-top:4px;display:flex;flex-wrap:wrap;gap:4px 0" });
    if (job.status === "arrived") tags.appendChild(tag("Arrived", "var(--green)"));
    if (job.status === "cancelled") tags.appendChild(tag("Cancelled", "var(--red)"));
    if (job.status === "no_show") tags.appendChild(tag("No-show", "var(--red)"));
    if (job.status === "unconfirmed") tags.appendChild(tag("Unconfirmed", "var(--sub)"));
    if (isNext) tags.appendChild(tag("Next up", "var(--cyan)"));
    if (job.isMine && !dead) tags.appendChild(tag("Yours", "var(--sub)"));
    return el("div", { class: "tech-row", "data-job": job.id, "data-line": job.line, ...(dead ? {} : { "data-act": "tech-open" }),
      ...(dead ? {} : { onclick: () => { if (open.has(job.id)) open.delete(job.id); else open.add(job.id); load(); } }),
      style: `padding:8px 10px;margin-bottom:8px;border-radius:10px;border:0.5px solid ${isOpen || isNext ? "var(--cyan)" : "var(--border)"};background:${isOpen ? "var(--cyanDim)" : "transparent"};${dead ? "opacity:0.55;" : "cursor:pointer;"}` }, [
      el("div", { style: `font-size:12px;${isNext ? "color:var(--cyan);font-weight:600" : "color:var(--sub)"}`, "data-part": "tech-time", text: clock(job.date) }),
      el("div", { style: "font-size:15px;font-weight:500;overflow-wrap:anywhere;margin-top:1px", "data-part": "tech-car", text: job.vehicle }), tags]);
  }
  function column(label, color, jobs, key) {
    const live = jobs.filter((j) => j.status !== "cancelled" && j.status !== "no_show").length;
    return el("div", { "data-part": "tech-col", "data-col": key, style: "flex:1;min-width:0" }, [
      el("div", { style: `font-size:12px;font-weight:600;letter-spacing:0.03em;color:${color};border-bottom:2px solid ${color};padding-bottom:5px;margin-bottom:8px`, "data-part": "tech-col-head", text: `${label} (${live})` }),
      ...(jobs.length ? [] : [el("div", { class: "muted", style: "font-size:13px;padding:4px 2px", text: "None" })]), ...jobs.map((j) => card(j, nextIdNow))]);
  }
  async function load() {
    const [counts, jobs] = await Promise.all([api(`/api/my/day-counts?from=${stripStart}&days=7`), api(`/api/my/jobs?period=day&date=${selected}`)]);
    strip.innerHTML = "";
    counts.forEach(({ day, count }) => { const on = day === selected;
      strip.appendChild(el("button", { type: "button", "data-act": "strip-day", "data-day": day, "aria-pressed": on ? "true" : "false", onclick: () => { selected = day; load(); },
        style: `flex:1;min-width:0;padding:6px 0;border-radius:10px;border:0.5px solid ${on ? "var(--cyan)" : "var(--border)"};text-align:center;cursor:pointer;background:${on ? "var(--cyanDim)" : "transparent"};color:var(--text)` },
        [el("div", { style: "font-size:11px;color:var(--sub)", text: day === today ? "Today" : dow(day) }), el("div", { style: "font-size:17px;font-weight:600", "data-part": "strip-count", text: String(count) })])); });
    jobsNow = jobs.slice().sort((a, b) => (a.date < b.date ? -1 : 1));
    const counted = jobsNow.filter((j) => j.status !== "cancelled" && j.status !== "no_show"), arrived = counted.filter((j) => j.status === "arrived").length;
    const nextJob = selected === today ? counted.find((j) => j.status !== "arrived" && Date.parse(j.date) >= Date.now() - 30 * 60000) : null;
    title.textContent = `${dayWord(selected)}, ${counted.length} ${counted.length === 1 ? "car" : "cars"}`;
    sub.textContent = arrived ? `${arrived} arrived` : "";
    nextIdNow = nextJob ? nextJob.id : null;
    list.innerHTML = ""; emptyMsg.style.display = jobsNow.length ? "none" : "";
    if (jobsNow.length) {
      const by = (k) => jobsNow.filter((j) => j.line === k), other = by("other");
      list.appendChild(el("div", { style: "display:flex;gap:10px;align-items:flex-start" }, [column("CERAMIC COATING", "var(--cyan)", by("ceramic"), "ceramic"), column("WINDOW TINT", "var(--amber)", by("tint"), "tint")]));
      if (other.length) list.appendChild(el("div", { style: "margin-top:6px" }, [column("OTHER", "var(--sub)", other, "other")]));
      jobsNow.filter((j) => open.has(j.id) && j.status !== "cancelled" && j.status !== "no_show").forEach((j) => list.appendChild(el("div", { "data-part": "tech-detail", style: "margin-top:10px;padding:10px 12px;border:0.5px solid var(--cyan);border-radius:12px" }, [
        el("div", { class: "row", style: "justify-content:space-between;gap:8px" }, [el("div", { style: "font-size:16px;font-weight:600;min-width:0;overflow-wrap:anywhere", text: `${clock(j.date)} \u00b7 ${j.vehicle}` }), el("button", { type: "button", class: "ghost", "data-act": "tech-close", text: "Close", style: "font-size:13px", onclick: () => { open.delete(j.id); load(); } })]), workCard(j)])));
    }
  }
  content.appendChild(el("div", { class: "row", style: "justify-content:space-between;align-items:flex-end;margin-bottom:10px" }, [el("div", {}, [title, sub]), el("div", { style: "display:flex;gap:4px" }, [arrow("\u2039", "Earlier days", -1), arrow("\u203A", "Later days", 1)])]));
  content.appendChild(strip); content.appendChild(list); content.appendChild(emptyMsg);
  setLive(() => load());
  await load();
}

const PHOTO_SLOT_DEFS = [["walkaround", "Walk-Around Video"]];
function isVideoFile(filename) {
  return /\.(mp4|mov|webm|m4v|avi)$/i.test(filename || "");
}

// Before/after walk-around clip - shared by Manager Job Status and Tech Schedule, so a
// tech can record it from either place. One clip per stage, video or photo, instead of a
// dozen separate stills.
// Shared note log - tech, manager, and owner can all see and add to it. Same reusable
// pattern as the photo grid, so it's identical wherever it shows up.
// Full-screen in-app image viewer with a real close button — used for receipts and
// anything else that just needs "show this picture," without navigating away to a raw
// image URL, which some mobile browsers (especially a site added to the home screen)
// leave you stuck on with no visible way back.
function showImageModal(url, title) {
  const overlay = el("div", {
    "data-live-hold": "1",
    style: "position:fixed;inset:0;background:rgba(0,0,0,0.9);z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px",
    onclick: (e) => { if (e.target === overlay) document.body.removeChild(overlay); },
  }, [
    el("div", { style: "width:100%;max-width:500px;display:flex;justify-content:space-between;align-items:center;margin-bottom:12px" }, [
      el("div", { style: "color:#fff;font-size:14px;font-weight:500", text: title || "Receipt" }),
      el("button", { class: "primary", style: "padding:8px 16px", onclick: () => document.body.removeChild(overlay), text: "✕ Close" }),
    ]),
    el("img", { src: url, style: "max-width:100%;max-height:80vh;border-radius:8px;object-fit:contain" }),
  ]);
  document.body.appendChild(overlay);
}

// A tip for ONE car. The car is already known (you're on its card), so there is no list of cars to hunt through: just the amount. The server splits it evenly
// among whoever worked the car, and this says who that is before you save.
function renderTipForm(job, onDone, onCancel) {
  const names = [job.employeeNames && job.employeeNames !== "Unassigned" ? job.employeeNames : "", job.managerHelperNames ? `${job.managerHelperNames} (manager)` : ""].filter(Boolean).join(", ");
  const amountInput = el("input", { type: "number", inputmode: "decimal", min: "0.01", step: "0.01", placeholder: "Tip amount", "aria-label": "Tip amount", style: "width:130px;flex:none", "data-field": "tip-amount" });
  const notice = el("div", { style: "font-size:12px;min-height:16px;margin-top:6px" });
  const say = (text, color) => { notice.textContent = text; notice.style.color = color || "var(--sub)"; };
  say(names ? `Split evenly between: ${names}` : "No one is assigned to this car yet. Add who worked on it first, then add the tip.", names ? "var(--sub)" : "var(--amber)");
  const saveBtn = el("button", { class: "primary", "data-act": "tip-save", text: "Save tip", ...(names ? {} : { disabled: "true" }), onclick: async (ev) => {
    ev.stopPropagation();
    if (!amountInput.value || parseFloat(amountInput.value) <= 0) { say("Enter the tip amount.", "var(--red)"); return; }
    saveBtn.disabled = true;
    try {
      await api("/api/manager/tips", { method: "POST", body: JSON.stringify({ saleId: job.id, amount: amountInput.value }) });
      say("Saved ✓", "var(--green)");
      setTimeout(onDone, 350);
    } catch (e) { say(e.message || "Couldn't save that tip.", "var(--red)"); saveBtn.disabled = false; }
  } });
  const box = el("div", { "data-part": "tip-form", onclick: (ev) => ev.stopPropagation() }, [
    el("div", { style: "display:flex;gap:8px;align-items:center;flex-wrap:wrap" }, [amountInput, saveBtn, el("button", { class: "ghost", text: "Cancel", onclick: (ev) => { ev.stopPropagation(); if (onCancel) onCancel(); } })]),
    notice,
  ]);
  return box;
}

// The tips already logged on one car, with a way to take one back (for managers and the owner). A tip whose payroll has already been run is locked, with the reason.
function renderTipsSection(job, onDone) {
  const tips = job.tips || [], total = tips.reduce((t, x) => t + (Number(x.amount) || 0), 0);
  const wrap = el("div", { "data-part": "tips", style: "margin-top:10px;border-top:0.5px solid var(--border);padding-top:10px" });
  wrap.appendChild(el("div", { class: "muted", style: "font-size:11.5px;margin-bottom:6px", text: tips.length ? `TIPS ON THIS CAR (${money(total)})` : "TIPS ON THIS CAR" }));
  const msg = el("div", { style: "font-size:12px;min-height:14px;margin-bottom:4px;color:var(--red)" });
  tips.forEach((t) => {
    const who = (t.split || []).map((p) => (p.amount == null ? p.name : `${p.name} ${money(p.amount)}`)).join(", ");
    wrap.appendChild(el("div", { class: "row", "data-part": "tip-row", style: "align-items:flex-start;gap:8px;margin-bottom:8px" }, [
      el("div", { style: "flex:1;min-width:0" }, [
        el("div", { style: "font-size:13px", text: `${money(t.amount)}${who ? " · " + who : ""}` }),
        el("div", { class: "muted", style: "font-size:11px", text: `Logged by ${t.loggedByName || "someone"} · ${formatDateTime(t.timestamp)}` }),
        t.removable ? null : el("div", { style: "font-size:11.5px;color:var(--warn);margin-top:2px", text: t.blockedReason }),
      ]),
      t.removable ? el("button", { class: "icon-danger", "data-act": "tip-remove", style: "font-size:12px;padding:4px 10px", text: "Remove", onclick: async (ev) => {
        ev.stopPropagation();
        if (!confirm(`Remove this ${money(t.amount)} tip?${who ? `\n\n${who} will lose their share.` : ""}`)) return;
        try { await api(`/api/manager/tips/${t.id}`, { method: "DELETE" }); onDone(); } catch (e) { msg.textContent = e.message || "Couldn't remove that tip."; }
      } }) : null,
    ]));
  });
  wrap.appendChild(msg);
  const formBox = el("div", { style: "display:none;margin-top:6px" });
  wrap.appendChild(el("button", { class: "ghost", "data-act": "panel-add-tip", text: "Add tip", onclick: () => {
    const open = formBox.style.display === "none";
    formBox.style.display = open ? "block" : "none";
    if (open) { formBox.innerHTML = ""; formBox.appendChild(renderTipForm(job, onDone, () => { formBox.style.display = "none"; })); const inp = formBox.querySelector("input"); if (inp) inp.focus(); }
  } }));
  wrap.appendChild(formBox);
  return wrap;
}

// The same idea on a technician's own schedule card: Add tip on the car, and for a few minutes a way to undo one they just logged by mistake.
function renderTechTipRow(job, onDone) {
  const wrap = el("div", { "data-part": "tech-tip", style: "border-top:0.5px solid var(--border);margin-top:8px;padding-top:8px" });
  const msg = el("div", { style: "font-size:12px;min-height:14px;margin-top:4px;color:var(--red)" });
  const formBox = el("div", { style: "display:none;margin-top:8px" });
  const row = el("div", { style: "display:flex;gap:8px;flex-wrap:wrap;align-items:center" });
  row.appendChild(el("button", { class: "ghost", "data-act": "add-tip", text: "Add tip", onclick: () => {
    const open = formBox.style.display === "none";
    formBox.style.display = open ? "block" : "none";
    if (open) { formBox.innerHTML = ""; formBox.appendChild(renderTipForm(job, onDone, () => { formBox.style.display = "none"; })); const inp = formBox.querySelector("input"); if (inp) inp.focus(); }
  } }));
  (job.myTips || []).forEach((t) => row.appendChild(el("button", { class: "icon-danger", "data-act": "tip-undo", style: "font-size:12px;padding:6px 12px", text: `Undo your ${money(t.amount)} tip`, onclick: async () => {
    if (!confirm(`Take back your ${money(t.amount)} tip on this car?`)) return;
    try { await api(`/api/manager/tips/${t.id}`, { method: "DELETE" }); onDone(); } catch (e) { msg.textContent = e.message || "Couldn't take that back."; }
  } })));
  wrap.appendChild(row); wrap.appendChild(formBox); wrap.appendChild(msg);
  return wrap;
}

// Clears a container and holds its height stable while the caller repopulates it right
// after — without this, the container briefly collapses to near-zero height the instant
// it's emptied, and the browser's native scroll behavior snaps back to the top during
// that gap. Call this right before rebuilding any list from scratch.
function clearHeightLocked(container) {
  const currentHeight = container.offsetHeight;
  if (currentHeight > 0) container.style.minHeight = currentHeight + "px";
  container.innerHTML = "";
  requestAnimationFrame(() => requestAnimationFrame(() => { container.style.minHeight = ""; }));
}

function renderNotesSection(job, onDone) {
  const notesList = el("div", { style: "margin-bottom:8px" }, (job.notes || []).map((n) => el("div", { class: "row", style: "font-size:12.5px;margin-bottom:6px;align-items:flex-start" }, [
    el("div", {}, [
      el("div", { text: n.text }),
      el("div", { class: "muted", style: "font-size:10.5px", text: `${n.authorName} · ${formatDateTime(n.timestamp)}` }),
    ]),
    el("button", { class: "icon-danger", style: "font-size:10px;padding:2px 6px", onclick: async () => { await api(`/api/sales/${job.id}/notes/${n.id}`, { method: "DELETE" }); onDone(); }, text: "✕" }),
  ])));
  const noteInput = el("input", { placeholder: "Add a note...", style: "flex:1" });
  const addBtn = el("button", { class: "ghost", onclick: async () => {
    if (!noteInput.value.trim()) return;
    await api(`/api/sales/${job.id}/notes`, { method: "POST", body: JSON.stringify({ text: noteInput.value }) });
    noteInput.value = "";
    onDone();
  }, text: "Add" });
  return el("div", { style: "border-top:0.5px solid var(--border);padding-top:8px;margin-top:8px" }, [
    el("div", { class: "muted", style: "font-size:11px;margin-bottom:6px;font-weight:600;letter-spacing:0.03em", text: "NOTES" }),
    notesList,
    el("div", { style: "display:flex;gap:6px" }, [noteInput, addBtn]),
  ]);
}

function renderPhotoGrid(job, onDone) {
  function stageSection(stage, label) {
    const photos = (job.photos && job.photos[stage]) || {};
    const filename = photos.walkaround;
    let content;
    if (filename) {
      const mediaEl = isVideoFile(filename)
        ? el("video", { src: `/api/photos/${filename}`, controls: "true", style: "width:100%;max-width:260px;border-radius:8px;border:0.5px solid var(--border);display:block" })
        : el("img", { src: `/api/photos/${filename}`, style: "width:100%;max-width:260px;border-radius:8px;border:0.5px solid var(--border);display:block" });
      content = el("div", { style: "position:relative;display:inline-block" }, [
        mediaEl,
        el("button", {
          class: "icon-danger", style: "position:absolute;top:-8px;right:-8px;width:22px;height:22px;padding:0;font-size:12px;border-radius:50%;line-height:1",
          onclick: async () => { await api(`/api/sales/${job.id}/photos/${stage}/walkaround`, { method: "DELETE" }); onDone(); },
          text: "✕",
        }),
      ]);
    } else {
      const statusLabel = el("div", { style: "font-size:10px", text: "Tap to record or upload" });
      const fileInput = el("input", { type: "file", accept: "video/*,image/*", style: "display:none" });
      const tile = el("div", {
        style: "width:130px;height:95px;border:1px dashed var(--border);border-radius:8px;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer;color:var(--muted);gap:4px",
        onclick: () => fileInput.click(),
      }, [el("div", { style: "font-size:24px", text: "🎥" }), statusLabel, fileInput]);
      fileInput.addEventListener("change", async () => {
        if (!fileInput.files[0]) return;
        statusLabel.textContent = "Uploading...";
        const formData = new FormData();
        formData.append("stage", stage);
        formData.append("slot", "walkaround");
        formData.append("photo", fileInput.files[0]);
        try {
          const res = await fetch(`/api/sales/${job.id}/photos`, { method: "POST", body: formData, credentials: "same-origin" });
          if (!res.ok) throw new Error();
          onDone();
        } catch (e) {
          statusLabel.textContent = "Upload failed - tap to retry";
        }
      });
      content = tile;
    }
    return el("div", { style: "margin-bottom:10px" }, [
      el("div", { class: "muted", style: "font-size:11px;margin-bottom:4px;font-weight:600;letter-spacing:0.03em", text: label.toUpperCase() }),
      content,
    ]);
  }
  return el("div", { style: "border-top:0.5px solid var(--border);padding-top:8px;margin-top:8px" }, [stageSection("before", "Before"), stageSection("after", "After")]);
}

function renderUpsellForm(jobId, onDone) {
  const nameInput = el("input", { placeholder: "Upsell (e.g. Headlight tint)" });
  const priceInput = el("input", { type: "number", placeholder: "Price", style: "max-width:100px" });
  const notice = el("div", { class: "notice" });
  return el("div", { style: "display:flex;gap:8px;margin-top:10px;align-items:center" }, [
    nameInput, priceInput,
    el("button", { class: "ghost", onclick: async () => {
      try {
        await api(`/api/sales/${jobId}/upsells`, { method: "POST", body: JSON.stringify({ name: nameInput.value, price: priceInput.value }) });
        onDone();
      } catch (e) { notice.className = "notice err"; notice.textContent = e.message; }
    }, text: "Add upsell" }),
    notice,
  ]);
}

async function renderPerformance(content) {
  const body = el("div");
  const picker = renderPeriodPicker((params) => load(params), "month");
  async function load(params) {
    const p = params || picker.getParams();
    const qs = new URLSearchParams(p).toString();
    const stats = await api(`/api/my/performance?${qs}`);
    clearHeightLocked(body);
    body.appendChild(el("div", { class: "metric-grid" }, [
      el("div", { class: "metric" }, [el("div", { class: "metric-label", text: "Your upsell revenue" }), el("div", { class: "metric-value mono", style: "color:var(--cyan)", text: money(stats.upsellRevenue) })]),
      el("div", { class: "metric" }, [el("div", { class: "metric-label", text: "Cars worked" }), el("div", { class: "metric-value mono", text: stats.cars })]),
      el("div", { class: "metric" }, [el("div", { class: "metric-label", text: "Attach rate" }), el("div", { class: "metric-value mono", text: pct(stats.attachRate) })]),
      stats.commissionRate > 0 ? el("div", { class: "metric" }, [el("div", { class: "metric-label", text: `Est. commission (${stats.commissionRate}%)` }), el("div", { class: "metric-value mono", style: "color:var(--green)", text: money(stats.commission) })]) : null,
    ]));
    if (stats.top && stats.top.length) {
      body.appendChild(el("div", { class: "card" }, [
        el("div", { class: "muted", style: "margin-bottom:8px", text: "STRONG SUIT" }),
        ...stats.top.map((t) => el("div", { class: "row", style: "margin-bottom:4px" }, [el("span", { text: t.name }), el("span", { class: "mono muted", text: `${t.count}x · ${money(t.revenue)}` })])),
      ]));
    }
    if (stats.growthArea) {
      body.appendChild(el("div", { class: "card" }, [
        el("div", { class: "muted", style: "margin-bottom:8px", text: "GROWTH AREA" }),
        el("div", { class: "row" }, [el("span", { text: stats.growthArea.name }), el("span", { class: "mono muted", text: `${stats.growthArea.count}x · ${money(stats.growthArea.revenue)}` })]),
      ]));
    }
    if (stats.walkInCommissionRate > 0 || stats.walkInClosedCount > 0) {
      body.appendChild(el("div", { class: "card" }, [
        el("div", { class: "muted", style: "margin-bottom:8px", text: "WALK-INS YOU CLOSED" }),
        el("div", { class: "row", style: "margin-bottom:4px" }, [el("span", { class: "muted", text: "Closed this period" }), el("span", { class: "mono", text: stats.walkInClosedCount })]),
        el("div", { class: "row", style: "margin-bottom:4px" }, [el("span", { class: "muted", text: "Arrived and paid" }), el("span", { class: "mono", style: "color:var(--green)", text: stats.walkInArrivedPaidCount })]),
        stats.walkInCommissionRate > 0
          ? el("div", { class: "row", style: "border-top:0.5px solid var(--border);padding-top:8px;margin-top:4px" }, [
              el("span", { class: "muted", text: `Commission (${stats.walkInCommissionRate}%, only on arrived + paid)` }),
              el("span", { class: "mono", style: "color:var(--green);font-weight:600", text: money(stats.walkInCommission) }),
            ])
          : el("div", { class: "muted", style: "font-size:11px;border-top:0.5px solid var(--border);padding-top:8px;margin-top:4px", text: "No walk-in commission rate set for you yet." }),
      ]));
    }
    if (stats.tipDetails !== undefined && stats.tipDetails.length > 0) {
      body.appendChild(el("div", { class: "card" }, [
        el("div", { class: "row" }, [
          el("span", { class: "muted", style: "margin-bottom:8px", text: `TIPS (${stats.tipDetails.length} CAR${stats.tipDetails.length !== 1 ? "S" : ""})` }),
          el("span", { class: "mono", style: "color:var(--green);font-weight:600", text: money(stats.tipsTotal) }),
        ]),
        el("div", { style: "margin-top:4px" }, stats.tipDetails.map((t) => el("div", { class: "row", style: "font-size:11px;margin-bottom:3px" }, [
          el("span", { class: "muted", text: `${t.car} — ${money(t.totalAmount)} (split ${t.splitCount} way${t.splitCount !== 1 ? "s" : ""})` }),
          el("span", { class: "mono", text: money(t.yourShare) }),
        ]))),
      ]));
    }
    if (stats.payType) {
      body.appendChild(el("div", { class: "card" }, [
        el("div", { class: "muted", style: "margin-bottom:8px", text: stats.payType === "salary" ? `BASE PAY — SALARY ($${stats.salaryPerPeriod}/period)` : stats.payType === "hourly" ? `BASE PAY — HOURLY ($${stats.hourlyRate}/hr)` : `CAR COMMISSION (${stats.carCommissionRate}% PER CAR)` }),
        el("div", { class: "row" }, [
          el("span", { class: "muted", text: stats.payType === "salary" ? `${stats.basePay.daysPresent} full day(s), ${stats.basePay.daysHalf} half day(s), ${stats.basePay.daysAbsent} absent` : stats.payType === "hourly" ? `${stats.basePay.hoursCounted.toFixed(1)} hours worked` : `${(stats.basePay.carDetails || []).length} car(s) arrived + paid` }),
          el("span", { class: "mono", style: "color:var(--green);font-weight:600", text: money(baseOnly(stats.basePay)) }),
        ]),
        stats.payType === "commission" && (stats.basePay.carDetails || []).length > 0
          ? el("div", { style: "margin-top:6px" }, stats.basePay.carDetails.map((c) => el("div", { class: "row", style: "font-size:11px;margin-bottom:3px" }, [
              el("span", { class: "muted", text: `${c.car} — ${money(c.total != null ? c.total : c.basePrice)}${c.upsellTotal > 0 ? ` (incl. ${money(c.upsellTotal)} upsell)` : ""} (split ${c.splitCount} way${c.splitCount !== 1 ? "s" : ""})` }),
              el("span", { class: "mono", text: money(c.yourShare) }),
            ])))
          : null,
        extraCarBlock(stats.basePay),
      ]));
    }
    body.appendChild(el("div", { class: "card" }, [
      el("div", { class: "row" }, [
        el("span", { style: "font-weight:600;font-size:14px", text: "Total owed to you" }),
        el("span", { class: "mono", style: "color:var(--amber);font-weight:700;font-size:18px", text: money(stats.totalPay) }),
      ]),
    ]));
  }
  content.appendChild(picker.el);
  content.appendChild(body);
  await load();
}

// ---------------- Owner views ----------------
async function renderManagerTabContent(content) {
  if (currentTab === "owner-search") return renderSearch(content);
  if (currentTab === "owner-attendance") return renderAttendance(content);
  if (currentTab === "owner-cleanup") return renderCleanup(content);
  if (currentTab === "owner-redos") return renderRedos(content);
  if (currentTab === "owner-ghlvalues") return renderGhlValues(content);
  if (currentTab === "owner-moneydash") return renderMoneyDash(content);
  if (currentTab === "owner-shopsettings") return renderShopSettings(content);
  if (currentTab === "owner-deadbookings") return renderDeadBookings(content);
  if (currentTab === "owner-team") return session.role === "owner" ? renderOwnerTeam(content) : renderManagerRoster(content);
  if (currentTab === "manager-cash") return renderCashLog(content);
  if (currentTab === "owner-unpaid") return renderUnpaidArrived(content);
  if (currentTab === "manager-performance") return renderManagerPerformance(content);
  if (currentTab === "manager-shop") return renderShopPerformance(content);
  return renderManagerJobs(content);
}

// A sales rep's resolved appointments, day by day: one row per day (how many arrived, any no-shows, the commission that day), and a tap on a day shows that day's
// appointments. A busy pay period used to dump every appointment in one long block of small text; now you read the days first and open only the one you want.
function renderRepDays(r) {
  const tz = "America/New_York";
  const dayKey = (iso) => new Date(iso).toLocaleDateString("en-CA", { timeZone: tz });
  const dayLabel = (key) => new Date(key + "T12:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" });
  const timeOf = (iso) => new Date(iso).toLocaleTimeString("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit" });
  const days = {};
  const add = (j, kind) => { const k = dayKey(j.date); (days[k] = days[k] || []).push({ ...j, kind }); };
  r.arrivedDetails.forEach((j) => add(j, "arrived"));
  r.noShowDetails.forEach((j) => add(j, "noshow"));
  const wrap = el("div", { class: "rep-days" });
  Object.keys(days).sort().forEach((k) => {
    const items = days[k].sort((x, y) => (new Date(x.date) - new Date(y.date)));
    const arrived = items.filter((j) => j.kind === "arrived"), ns = items.filter((j) => j.kind === "noshow");
    const comm = arrived.reduce((t, j) => t + (Number(j.commissionAmount) || 0), 0);
    const list = el("div", { class: "rep-day-list", style: "display:none" }, items.map((j) => el("div", { class: "rep-appt" + (j.kind === "noshow" ? " ns" : ""), "data-kind": j.kind }, [
      el("div", { class: "rep-appt-time", text: timeOf(j.date) }),
      el("div", { class: "rep-appt-main" }, [el("div", { class: "rep-appt-car", text: j.car }), j.customerName ? el("div", { class: "muted", style: "font-size:12px", text: j.customerName }) : null]),
      el("div", { class: "rep-appt-amt" }, [el("div", { class: "mono", text: money(j.basePrice) }), j.kind === "arrived" ? el("div", { class: "mono rep-comm", text: "+" + money(j.commissionAmount) }) : el("div", { class: "rep-ns", text: "No-show" })]),
    ])));
    const caret = el("span", { class: "rep-caret", text: "\u25B8" });
    const head = el("button", { class: "rep-day", "aria-expanded": "false", onclick: () => {
      const open = list.style.display === "none";
      list.style.display = open ? "block" : "none"; head.setAttribute("aria-expanded", String(open)); caret.textContent = open ? "\u25BE" : "\u25B8";
    } }, [
      caret, el("span", { class: "rep-day-name", text: dayLabel(k) }),
      el("span", { class: "rep-day-sum" }, [
        arrived.length ? el("span", { style: "color:var(--green)", text: `${arrived.length} arrived` }) : null,
        ns.length ? el("span", { style: "color:var(--red)", text: `${ns.length} no-show${ns.length !== 1 ? "s" : ""}` }) : null,
        arrived.length ? el("span", { class: "mono rep-comm", text: "+" + money(comm) }) : null,
      ]),
    ]);
    wrap.appendChild(el("div", { class: "rep-day-group", "data-day": k }, [head, list]));
  });
  return wrap;
}

async function renderSalesTabContent(content) {
  if (currentTab === "sales-performance") return renderSalesPerformance(content);
  if (currentTab === "sales-fullschedule") return renderSalesFullSchedule(content);
  return renderSalesSchedule(content);
}

async function renderOwnerTabContent(content) {
  if (currentTab === "owner-stats") return renderStatistics(content);
  if (currentTab === "owner-sales") return renderOwnerSales(content);
  if (currentTab === "owner-serviced") return renderServicedCars(content);
  if (currentTab === "owner-arrived") return renderCarsArrived(content);
  if (currentTab === "owner-audit") return renderCommissionAudit(content);
  if (currentTab === "owner-edit-history") return renderEditHistory(content);
  if (currentTab === "owner-cash") return renderOwnerCash(content);
  if (currentTab === "owner-unpaid") return renderUnpaidArrived(content);
  if (currentTab === "owner-payroll") return renderOwnerPayroll(content);
  if (currentTab === "owner-team") return session.role === "owner" ? renderOwnerTeam(content) : renderManagerRoster(content);
  if (currentTab === "owner-managers") return renderOwnerManagers(content);
  if (currentTab === "owner-removed") return renderRemovedPeople(content);
  if (currentTab === "owner-salesreps") return renderOwnerSalesReps(content);
  if (currentTab === "owner-attendance") return renderAttendance(content);
  if (currentTab === "owner-cleanup") return renderCleanup(content);
  if (currentTab === "owner-redos") return renderRedos(content);
  if (currentTab === "owner-ghlvalues") return renderGhlValues(content);
  if (currentTab === "owner-moneydash") return renderMoneyDash(content);
  if (currentTab === "owner-shopsettings") return renderShopSettings(content);
  if (currentTab === "owner-deadbookings") return renderDeadBookings(content);
  if (currentTab === "manager-jobs") return renderManagerJobs(content);
  if (currentTab === "owner-search") return renderSearch(content);
  if (currentTab === "owner-test") return renderTestTool(content);
  return renderOwnerSummary(content);
}

// Payroll — every person's own upsells grouped together, their commission owed, and the
// shop-wide combined total for comparison. This is the page built specifically for running pay.
// ---- small helpers for the payroll run card ----
const PAY_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const ymdShort = (ymd) => `${PAY_MONTHS[Number(ymd.slice(5, 7)) - 1]} ${Number(ymd.slice(8, 10))}`;
const ymdPlus = (ymd, n) => { const d = new Date(ymd + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const ymdDay = (ymd) => `${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(ymd + "T12:00:00Z").getUTCDay()]} ${ymdShort(ymd)}`;
const payPluralJs = (n, one) => `${n} ${one}${n === 1 ? "" : "s"}`;
const moneySigned = (n) => `${n < 0 ? "−" : "+"}${money(Math.abs(n))}`;
function clearEl(node) { while (node.firstChild) node.removeChild(node.firstChild); }

// Re-run a payroll that has already been run, so the checks come out right after something was corrected (a job marked paid late, attendance fixed, a tip added).
// It always shows what would change FIRST, and nothing happens until the owner confirms. After the pay date it also asks for confirmation that the checks have not gone out.
function renderRerunSection(run, again, opts) {
  const wrap = el("div", { "data-part": "rerun" });
  const panel = el("div");
  const note = (text, extra) => el("div", { class: "muted", style: `font-size:12px;margin:6px 0;${extra || ""}`, text });
  wrap.appendChild(el("button", { class: "ghost", "data-act": "rerun", style: "margin:6px 0", text: "Re-run this payroll (update the checks)", onclick: async () => {
    clearEl(panel);
    let pv;
    try { pv = await api(`/api/owner/payroll-run/${run.id}/rerun`, { method: "POST", body: JSON.stringify({ dryRun: true }) }); }
    catch (e) { alert(e.message || "Couldn't check that."); return; }
    const box = el("div", { "data-part": "rerun-panel", style: "margin-top:8px;padding:10px;border:1px solid var(--border);border-radius:var(--radius)" });
    box.appendChild(el("div", { style: "font-weight:600;font-size:13px", text: pv.changes.length ? "Re-running will change these checks" : "Nothing would change" }));
    pv.changes.forEach((c) => box.appendChild(el("div", { class: "row", "data-part": "rerun-change", style: "font-size:12.5px;margin:3px 0" }, [
      el("span", { text: `${c.name}: ${money(c.oldTotal)} \u2192 ${money(c.newTotal)}` }),
      el("span", { class: "mono", style: `color:var(--${c.delta > 0 ? "green" : "red"})`, text: moneySigned(c.delta) }),
    ])));
    if (pv.voidedCarried.length) box.appendChild(note(`Already waiting for the next check: ${pv.voidedCarried.map((v) => `${v.name} ${moneySigned(v.amount)}`).join(", ")}. That comes off the next check, because this check now includes it, so nobody is paid twice.`, "color:var(--cyan);"));
    if (pv.pendingLeft.length) box.appendChild(note(`${payPluralJs(pv.pendingLeft.length, "adjustment")} added since stay on the next check: ${pv.pendingLeft.map((p) => `${p.name} ${moneySigned(p.amount)}`).join(", ")}.`));
    if (pv.warnings.length) box.appendChild(note(`Still to check: ${pv.warnings.map((w) => w.text).join(" ")}`, "color:var(--warn);"));
    if (pv.changes.length === 0) { box.appendChild(el("button", { class: "ghost", style: "margin-top:6px", text: "Close", onclick: () => clearEl(panel) })); panel.appendChild(box); return; }
    let cb = null;
    if (pv.afterPayday) {
      cb = el("input", { type: "checkbox", "data-field": "checks-not-out", style: "width:auto;flex:none;margin:0" });
      box.appendChild(el("label", { style: "display:flex;gap:8px;align-items:center;font-size:12.5px;margin:8px 0;color:var(--warn)" }, [cb, el("span", { text: `The checks for this period have NOT gone out yet (the pay date, ${ymdDay(pv.payDate)}, has passed).` })]));
    }
    const go = el("button", { class: "primary", "data-act": "rerun-go", style: "margin:6px 8px 0 0", text: "Update the checks" });
    if (cb) { go.disabled = true; cb.addEventListener("change", () => { go.disabled = !cb.checked; }); }
    go.addEventListener("click", async () => {
      go.disabled = true;
      try { await api(`/api/owner/payroll-run/${run.id}/rerun`, { method: "POST", body: JSON.stringify({ confirmWarnings: pv.warnings.length > 0, checksNotOut: pv.afterPayday ? !!(cb && cb.checked) : true }) }); again(); }
      catch (e) { alert(e.message || "Couldn't re-run it."); go.disabled = false; }
    });
    box.appendChild(go);
    box.appendChild(el("button", { class: "ghost", style: "margin-top:6px", text: "Cancel", onclick: () => clearEl(panel) }));
    panel.appendChild(box);
  } }));
  wrap.appendChild(note(opts && opts.noChanges ? "Nothing has changed since this was run, but you can re-run it any time, for example after correcting attendance. It shows exactly what would change before it saves anything, and the earlier version is kept." : "Use this when this period's checks have not gone out yet. If they already have, use \"Add the underpayments to the next check\" instead. The earlier version is kept."));
  wrap.appendChild(panel);
  return wrap;
}

async function renderOwnerPayroll(content) {
  const body = el("div");
  // techs and managers follow the server's pay schedule (the 4-day and 8-day transition periods, then regular two-week periods); the page opens on
  // the period that is ready to run, or on the one we're in. Sales reps have their own section below and are not part of this.
  let teamSchedule;
  try { const sc = await api("/api/owner/pay-schedule"); teamSchedule = { periods: sc.periods, today: sc.today, mode: "runnable", currentIndex: sc.runnableIndex >= 0 ? sc.runnableIndex : sc.containingIndex }; } catch (e) { teamSchedule = undefined; }
  const picker = renderPeriodPicker((params) => load(params), "payperiod", undefined, teamSchedule, takePendingRange());
  const payrollEmployees = await api("/api/employees");
  const payrollManagers = await api("/api/managers");
  const payrollSalesReps = await api("/api/salesreps");

  function personCard(p, subtitle) {
    const rowsList = (p.individualUpsells || []).length
      ? p.individualUpsells.map((u) => {
          const nameInput = el("input", { value: u.name, style: "max-width:130px;font-size:12px" });
          const priceInput = el("input", { type: "number", value: u.price, style: "max-width:70px;font-size:12px" });
          const creditSelect = el("select", {
            style: "max-width:150px;font-size:11px;background:var(--panel);border:0.5px solid var(--border);border-radius:6px;color:var(--sub);padding:2px 4px",
            onchange: async (e) => {
              const [creditType, creditId] = e.target.value ? e.target.value.split("::") : ["none", ""];
              await api(`/api/sales/${u.saleId}/upsells/${u.id}`, { method: "PATCH", body: JSON.stringify({ creditType, creditId }) });
              load();
            },
          }, [
            el("option", { value: "", text: "Unassigned" }),
            ...payrollEmployees.map((e) => el("option", { value: `employee::${e.id}`, text: `Tech: ${e.name}`, ...(u.employeeId === e.id ? { selected: "true" } : {}) })),
            ...payrollManagers.map((m) => el("option", { value: `manager::${m.id}`, text: `Manager: ${m.name}`, ...(u.managerId === m.id ? { selected: "true" } : {}) })),
            ...payrollSalesReps.map((r) => el("option", { value: `salesrep::${r.id}`, text: `Rep: ${r.name}`, ...(u.salesRepId === r.id ? { selected: "true" } : {}) })),
          ]);
          return el("div", { class: "row", style: "margin-bottom:6px;align-items:center;flex-wrap:wrap;gap:4px" }, [
            el("div", { style: "min-width:0" }, [
              nameInput,
              el("div", { class: "muted", style: "font-size:10px", text: `${u.car || ""} · ${formatDateTime(u.date)}` }),
            ]),
            priceInput, creditSelect,
            el("button", { class: "ghost", style: "font-size:10px;padding:3px 7px", onclick: async () => {
              await api(`/api/sales/${u.saleId}/upsells/${u.id}`, { method: "PATCH", body: JSON.stringify({ name: nameInput.value, price: priceInput.value }) });
              load();
            }, text: "Save" }),
            el("button", { class: "icon-danger", style: "padding:3px 7px", onclick: async () => {
              await api(`/api/sales/${u.saleId}/upsells/${u.id}`, { method: "DELETE" });
              load();
            }, text: "✕" }),
          ]);
        })
      : [el("div", { class: "muted", style: "font-size:12.5px", text: "No upsells logged in this period." })];

    const count = (p.individualUpsells || []).length;
    const rowsWrap = el("div", { style: "display:none;padding-top:8px" }, rowsList);
    const toggleBtn = el("button", {
      class: "ghost", style: "width:100%;text-align:left;font-size:12.5px", onclick: () => {
        const showing = rowsWrap.style.display !== "none";
        rowsWrap.style.display = showing ? "none" : "block";
        toggleBtn.textContent = showing ? `▸ ${count} upsell${count !== 1 ? "s" : ""} logged — tap to view/edit` : `▾ Hide upsells`;
      },
      text: count ? `▸ ${count} upsell${count !== 1 ? "s" : ""} logged — tap to view/edit` : "No upsells logged in this period",
    });
    const upsellSection = count ? [toggleBtn, rowsWrap] : [toggleBtn];

    return el("div", { class: "card" }, [
      el("div", { class: "row", style: "margin-bottom:2px" }, [
        el("div", { class: "oswald", style: "font-size:15px", text: p.name }),
        el("div", { class: "mono", style: "color:var(--cyan);font-size:16px", text: money(p.upsellRevenue) }),
      ]),
      el("div", { class: "muted", style: "font-size:11.5px;margin-bottom:10px", text: subtitle }),
      el("div", { style: "border-top:0.5px solid var(--border);padding-top:8px;margin-bottom:8px" }, upsellSection),
      p.commissionRate > 0
        ? el("div", { class: "row", style: "border-top:0.5px solid var(--border);padding-top:8px" }, [
            el("span", { class: "muted", style: "font-size:12.5px", text: `Upsell commission (${p.commissionRate}%)` }),
            el("span", { class: "mono", style: "color:var(--green);font-weight:600", text: money(p.commission) }),
          ])
        : el("div", { class: "muted", style: "font-size:11.5px;border-top:0.5px solid var(--border);padding-top:8px", text: "No upsell commission rate set for this person." }),
      (p.walkInClosedCount > 0 || p.walkInCommissionRate > 0)
        ? el("div", { style: "border-top:0.5px solid var(--border);padding-top:8px;margin-top:6px" }, [
            el("div", { class: "row" }, [
              el("span", { class: "muted", style: "font-size:12.5px", text: `Walk-in revenue (${p.walkInArrivedPaidCount} arrived+paid)` }),
              el("span", { class: "mono", style: "color:var(--amber)", text: money(p.walkInRevenue) }),
            ]),
            el("div", { class: "row", style: "margin-top:2px" }, [
              el("span", { class: "muted", style: "font-size:12.5px", text: `Walk-in close commission (${p.walkInCommissionRate}%, ${p.walkInArrivedPaidCount} arrived+paid of ${p.walkInClosedCount} closed)` }),
              el("span", { class: "mono", style: "color:var(--green);font-weight:600", text: money(p.walkInCommission) }),
            ]),
            (() => {
              const walkInWrap = el("div", { style: "display:none;margin-top:6px" }, (p.walkInDetails || []).map((w) => el("div", { class: "row", style: "font-size:11.5px;margin-bottom:3px" }, [
                el("div", {}, [
                  el("div", { text: w.car }),
                  el("div", { class: "muted", style: "font-size:10px", text: `${formatDateTime(w.date)}${w.customerName ? " · " + w.customerName : ""}` }),
                ]),
                el("div", { style: "text-align:right" }, [
                  el("div", { class: "mono", style: "color:var(--amber)", text: money(w.basePrice) }),
                  el("div", { style: `font-size:10px;color:${w.status === "arrived" && w.paid ? "var(--green)" : w.status === "no_show" ? "var(--red)" : "var(--sub)"}`, text: w.status === "arrived" ? (w.paid ? "Arrived, paid" : "Arrived, unpaid") : w.status === "no_show" ? "No-show" : "Pending" }),
                  w.commissionAmount > 0 ? el("div", { class: "mono", style: "font-size:10px;color:var(--green)", text: `+${money(w.commissionAmount)}` }) : null,
                ]),
              ])));
              const walkInToggle = el("button", {
                class: "ghost", style: "width:100%;text-align:left;font-size:11.5px;margin-top:4px", onclick: () => {
                  const showing = walkInWrap.style.display !== "none";
                  walkInWrap.style.display = showing ? "none" : "block";
                  walkInToggle.textContent = showing ? "▸ See walk-ins closed" : "▾ Hide walk-ins";
                },
              }, [el("span", { text: (p.walkInDetails || []).length > 0 ? "▸ See walk-ins closed" : "No walk-ins this period" })]);
              if ((p.walkInDetails || []).length === 0) walkInToggle.disabled = true;
              return el("div", {}, [walkInToggle, walkInWrap]);
            })(),
          ])
        : null,
      p.payType
        ? el("div", { style: "border-top:0.5px solid var(--border);padding-top:8px;margin-top:6px" }, [
            el("div", { class: "row" }, [
              el("span", { class: "muted", style: "font-size:12.5px", text: p.payType === "salary" ? `Base pay (salary, $${p.salaryPerPeriod}/period)` : p.payType === "hourly" ? `Base pay (hourly, $${p.hourlyRate}/hr)` : `Car commission (${p.carCommissionRate}% per car)` }),
              el("span", { class: "mono", style: "color:var(--green);font-weight:600", text: money(baseOnly(p.basePay)) }),
            ]),
            p.payType === "commission"
              ? (() => {
                  const carsWrap = el("div", { style: "display:none;margin-top:6px" }, (p.basePay.carDetails || []).map((c) => el("div", { class: "row", style: "font-size:11px;margin-bottom:3px" }, [
                    el("span", { class: "muted", text: `${c.car} — ${money(c.total != null ? c.total : c.basePrice)}${c.upsellTotal > 0 ? ` (incl. ${money(c.upsellTotal)} upsell)` : ""} (split ${c.splitCount} way${c.splitCount !== 1 ? "s" : ""})` }),
                    el("span", { class: "mono", text: money(c.yourShare) }),
                  ])));
                  const toggleBtn = el("button", { class: "ghost", style: "width:100%;text-align:left;font-size:10.5px;margin-top:2px", onclick: () => {
                    const showing = carsWrap.style.display !== "none";
                    carsWrap.style.display = showing ? "none" : "block";
                    toggleBtn.textContent = showing ? `▸ See which cars (${(p.basePay.carDetails || []).length})` : "▾ Hide cars";
                  } }, [el("span", { text: (p.basePay.carDetails || []).length > 0 ? `▸ See which cars (${p.basePay.carDetails.length})` : "No arrived+paid cars yet" })]);
                  if ((p.basePay.carDetails || []).length === 0) toggleBtn.disabled = true;
                  return el("div", {}, [toggleBtn, carsWrap]);
                })()
              : el("div", { class: "muted", style: "font-size:10.5px;margin-top:2px", text: p.payType === "salary"
                  ? `${p.basePay.daysPresent} full day(s), ${p.basePay.daysHalf} half day(s), ${p.basePay.daysAbsent} absent`
                  : `${p.basePay.hoursCounted.toFixed(1)} hours worked`
                }),
          ])
        : el("div", { class: "muted", style: "font-size:11px;border-top:0.5px solid var(--border);padding-top:8px;margin-top:6px", text: "No base pay type set (Employees/Managers tab)." }),
      extraCarBlock(p.basePay),
      p.tipDetails !== undefined
        ? el("div", { style: "border-top:0.5px solid var(--border);padding-top:8px;margin-top:6px" }, [
            el("div", { class: "row" }, [
              el("span", { class: "muted", style: "font-size:12.5px", text: `Tips (${p.tipDetails.length} car${p.tipDetails.length !== 1 ? "s" : ""})` }),
              el("span", { class: "mono", style: "color:var(--green);font-weight:600", text: money(p.tipsTotal) }),
            ]),
            p.tipDetails.length > 0
              ? el("div", { style: "margin-top:4px" }, p.tipDetails.map((t) => el("div", { class: "row", style: "font-size:11px;margin-bottom:2px" }, [
                  el("span", { class: "muted", text: `${t.car} (split ${t.splitCount} way${t.splitCount !== 1 ? "s" : ""})` }),
                  el("span", { class: "mono", text: money(t.yourShare) }),
                ])))
              : null,
          ])
        : null,
      el("div", { class: "row", style: "border-top:1px solid var(--border);padding-top:8px;margin-top:8px" }, [
        el("span", { style: "font-weight:600;font-size:13px", text: "Total owed" }),
        el("span", { class: "mono", style: "color:var(--amber);font-weight:700;font-size:16px", text: money(p.totalPay) }),
      ]),
    ]);
  }

  // ===== PAYROLL RUN: techs and managers (sales reps keep their own section below, untouched) =====
  const runCard = el("div");
  async function renderRunCard(params) {
    clearEl(runCard);
    if (!teamSchedule || !params || params.period !== "custom") return;
    const idx = teamSchedule.periods.findIndex((x) => x.kind !== "old" && x.start === params.startDate && x.end === params.endDate);
    if (idx < 0) return;
    const period = teamSchedule.periods[idx];
    let st;
    try { st = await api(`/api/owner/payroll-run-status?start=${period.start}&end=${period.end}`); } catch (e) { return; }
    if (!st.period) return;
    clearEl(runCard);
    const rangeText = `${ymdShort(period.start)} – ${ymdShort(period.end)}`;
    const again = () => renderRunCard(params);
    const markClosed = (periodId, run) => { const i = teamSchedule.periods.findIndex((x) => x.id === periodId); if (i >= 0) { teamSchedule.periods[i].closedRunId = run.id; teamSchedule.periods[i].skipped = !!run.skipped; } if (picker.team) picker.team.refresh(); };
    const badge = st.run ? (st.run.skipped ? ["PAID ANOTHER WAY", "var(--sub)"] : ["RUN", "var(--green)"]) : st.runnable ? ["READY TO RUN", "var(--cyan)"] : st.blockedBy ? ["WAITING", "var(--amber)"] : ["NOT OVER YET", "var(--muted)"];
    const card = el("div", { class: "card", style: "border-color:var(--cyan);margin-bottom:12px" });
    card.appendChild(el("div", { class: "muted", style: "font-size:11px;letter-spacing:0.04em;margin-bottom:6px", text: "PAYROLL RUN · TECHS AND MANAGERS" }));
    card.appendChild(el("div", { class: "row", style: "align-items:flex-start;gap:10px" }, [
      el("div", {}, [
        el("div", { style: "font-weight:600", text: `${rangeText} · ${period.name}` }),
        el("div", { class: "muted", style: "font-size:12px", text: `${period.workDays} work days · submit ${ymdDay(period.submit)} · paid ${ymdDay(period.paid)}${period.note ? ` (${period.note})` : ""}` }),
      ]),
      el("span", { style: `font-size:10.5px;font-weight:600;letter-spacing:0.04em;padding:2px 8px;border:0.5px solid ${badge[1]};color:${badge[1]};border-radius:5px;white-space:nowrap`, text: badge[0] }),
    ]));
    const nextP = teamSchedule.periods[idx + 1];
    const nextBtn = nextP ? el("button", { class: "primary", style: "margin-top:12px", text: `Next: ${ymdShort(nextP.start)} – ${ymdShort(nextP.end)} ▶`, onclick: () => { if (picker.team) picker.team.next(); } }) : null;
    const note = (text, extra) => el("div", { class: "muted", style: `font-size:12.5px;margin:8px 0;${extra || ""}`, text });

    // ---- extra pay or corrections that go on this check ----
    function adjustmentsBox() {
      const box = el("div", { style: "margin-top:12px;border-top:0.5px solid var(--border);padding-top:10px" });
      box.appendChild(el("div", { class: "muted", style: "font-size:11px;letter-spacing:0.04em;margin-bottom:4px", text: "ADJUSTMENTS ON THIS CHECK" }));
      box.appendChild(el("div", { class: "muted", style: "font-size:11.5px;margin-bottom:6px", text: "Extra pay or corrections to add to this check, like a true-up or a correction carried over from the last one. A minus amount reduces someone's pay, so only do that with their OK." }));
      if (st.pending.length === 0) box.appendChild(el("div", { class: "muted", style: "font-size:12px;margin-bottom:6px", text: "None waiting." }));
      st.pending.forEach((a) => box.appendChild(el("div", { class: "row", style: "font-size:12.5px;margin-bottom:4px" }, [
        el("span", {}, [el("span", { text: a.personName }), el("span", { class: "muted", text: ` · ${a.note}${a.source === "carried" ? " (carried from an earlier check)" : ""}` })]),
        el("span", {}, [
          el("span", { class: "mono", style: `color:${a.amount < 0 ? "var(--red)" : "var(--green)"}`, text: moneySigned(a.amount) }),
          el("button", { class: "icon-danger", style: "margin-left:8px;font-size:11px;padding:2px 7px", text: "×", onclick: async () => { try { await api(`/api/owner/payroll-adjustments/${a.id}`, { method: "DELETE" }); again(); } catch (e) { alert(e.message || "Couldn't remove that."); } } }),
        ]),
      ])));
      const who = el("select", { style: "max-width:150px" }, [el("option", { value: "", text: "Who?" }), ...payrollEmployees.map((e) => el("option", { value: `employee::${e.id}`, text: e.name })), ...payrollManagers.map((m) => el("option", { value: `manager::${m.id}`, text: `${m.name} (manager)` }))]);
      const amount = el("input", { type: "number", step: "0.01", placeholder: "+ or − amount", style: "max-width:120px" });
      const why = el("input", { placeholder: "What it's for", style: "flex:1;min-width:120px" });
      const msg = el("div", { style: "font-size:12px;margin-top:4px" });
      box.appendChild(el("div", { style: "display:flex;gap:6px;flex-wrap:wrap;align-items:center" }, [who, amount, why, el("button", { class: "ghost", text: "Add", onclick: async () => {
        msg.textContent = "";
        const [pt, pid] = who.value ? who.value.split("::") : ["", ""];
        try { await api("/api/owner/payroll-adjustments", { method: "POST", body: JSON.stringify({ personType: pt, personId: pid, amount: amount.value === "" ? 0 : Number(amount.value), note: why.value }) }); again(); }
        catch (e) { msg.style.color = "var(--red)"; msg.textContent = e.message || "Couldn't add that."; }
      } })]));
      box.appendChild(msg);
      return box;
    }

    // ---- the one-time look back at the check paid just before this schedule began ----
    function trueUpBox() {
      const tu = st.trueUp;
      const label = (open) => `Check the ${ymdShort(tu.start)} – ${ymdShort(tu.end)} payroll (paid ${ymdShort(tu.paidOn)}) ${open ? "▾" : "▸"}`;
      const panel = el("div", { style: "display:none;margin-top:8px;padding:10px;border:0.5px solid var(--border);border-radius:var(--radius)" });
      let loaded = false;
      const toggle = el("button", { class: "ghost", text: label(false), onclick: async () => {
        const open = panel.style.display === "none";
        panel.style.display = open ? "block" : "none";
        toggle.textContent = label(open);
        if (open && !loaded) { loaded = true; await fill(); }
      } });
      async function fill() {
        const d = await api(`/api/owner/payroll?period=custom&startDate=${tu.start}&endDate=${tu.end}`);
        const people = [...d.employees.map((e) => ({ type: "employee", ...e })), ...d.managers.map((m) => ({ type: "manager", ...m }))].filter((p) => p.payType);
        panel.appendChild(el("div", { class: "muted", style: "font-size:11.5px;margin-bottom:8px", text: `The tracker's total for each person for ${ymdShort(tu.start)} – ${ymdShort(tu.end)} as it stands now. Type what each person was actually paid on ${ymdShort(tu.paidOn)} (gross). Anyone underpaid can be added to this check. Anyone who looks overpaid is only flagged, never deducted.` }));
        const rows = people.map((p) => {
          const paid = el("input", { type: "number", step: "0.01", placeholder: "Paid", style: "max-width:100px" });
          const out = el("span", { style: "font-size:12px" });
          paid.addEventListener("input", () => {
            if (paid.value === "") { out.textContent = ""; return; }
            const diff = Math.round((p.totalPay - Number(paid.value)) * 100) / 100;
            out.style.color = diff > 0.004 ? "var(--green)" : diff < -0.004 ? "var(--amber)" : "var(--sub)";
            out.textContent = diff > 0.004 ? `underpaid ${money(diff)}` : diff < -0.004 ? `paid ${money(-diff)} MORE (not deducted)` : "matches";
          });
          panel.appendChild(el("div", { class: "row", style: "gap:8px;margin-bottom:6px;flex-wrap:wrap" }, [el("span", { style: "min-width:90px", text: p.name }), el("span", { class: "mono muted", text: `tracker ${money(p.totalPay)}` }), paid, out]));
          return { p, paid };
        });
        const msg = el("div", { style: "font-size:12px;margin-top:6px" });
        panel.appendChild(el("button", { class: "primary", style: "margin-top:6px", text: "Add the underpayments as adjustments", onclick: async () => {
          msg.textContent = ""; let added = 0;
          try {
            for (const r of rows) {
              if (r.paid.value === "") continue;
              const diff = Math.round((r.p.totalPay - Number(r.paid.value)) * 100) / 100;
              if (diff > 0.004) { await api("/api/owner/payroll-adjustments", { method: "POST", body: JSON.stringify({ personType: r.p.type, personId: r.p.id, amount: diff, note: `${ymdShort(tu.start)} – ${ymdShort(tu.end)} true-up` }) }); added += 1; }
            }
            if (added === 0) { msg.style.color = "var(--sub)"; msg.textContent = "Nobody is underpaid, so nothing was added."; return; }
            again();
          } catch (e) { msg.style.color = "var(--red)"; msg.textContent = e.message || "Couldn't add those."; }
        } }));
        panel.appendChild(msg);
      }
      return el("div", { style: "margin-top:12px" }, [toggle, panel]);
    }

    // A brand-new shop (no payroll run yet) is offered a one-tap start, on whichever period is showing: otherwise every earlier period has to be marked done one at a time.
    const newShopBox = el("div", { "data-part": "new-shop-box" });                  // only appears on a shop that has never run payroll
    api("/api/owner/payroll-new-shop").then((info) => {
      if (!info.eligible || !info.options.length) return;
      newShopBox.appendChild(el("div", { style: "margin:10px 0 4px;font-weight:600", text: "Is this a new shop?" }));
      newShopBox.appendChild(el("div", { class: "muted", style: "font-size:12px;margin-bottom:8px", text: "It has no payroll history yet, so every earlier pay period would have to be marked done one at a time. Pick where this shop's payroll starts and everything before it is marked done in one tap. Nothing is calculated or paid for those." }));
      info.options.forEach((o) => newShopBox.appendChild(el("button", { type: "button", class: "primary", "data-act": "new-shop-start", "data-start": o.start, style: "margin:0 8px 8px 0;min-height:44px", text: `Start payroll with ${ymdShort(o.start)} \u2013 ${ymdShort(o.end)}${o.skipCount ? ` (marks ${o.skipCount} earlier period${o.skipCount === 1 ? "" : "s"} done)` : ""}`, onclick: async () => {
        if (!confirm(`Start this shop's payroll with ${ymdShort(o.start)} - ${ymdShort(o.end)}?\n\nEvery pay period before it will be marked as handled outside the tracker. Nothing is calculated or saved for them.`)) return;
        try { await api("/api/owner/payroll-run/skip-before", { method: "POST", body: JSON.stringify({ start: o.start }) }); location.reload(); } catch (e) { alert(e.message || "Couldn't do that."); }
      } })));
    }).catch(() => {});
    if (!st.run) card.appendChild(newShopBox);

    if (st.run && st.run.skipped) {
      card.appendChild(note(`Marked as paid another way on ${formatDateTime(st.run.closedAt)}. No numbers were saved for this period.`));
      if (nextBtn) card.appendChild(nextBtn);
    } else if (st.run) {
      // ---- already run: the saved register, and anything that has changed since ----
      const run = st.run;
      card.appendChild(note(`Run ${formatDateTime(run.closedAt)} by ${run.closedBy}${run.ranWithWarnings && run.ranWithWarnings.length ? " (with items still to check)" : ""}. This register is saved and won't change.`));
      const cols = "minmax(70px,1.2fr) minmax(78px,1.1fr) repeat(5, minmax(54px,1fr))"; // Total sits right next to the name so it is always on screen, even on a phone
      const cell = (t, o = {}) => el("div", { class: o.name ? "" : "mono", style: `font-size:11.5px;${o.name ? "" : "text-align:right;"}${o.head ? "color:var(--muted);" : ""}${o.bold ? "font-weight:600;" : ""}`, text: t });
      const rowOf = (c, t) => el("div", { style: `display:grid;grid-template-columns:${cols};gap:6px;padding:4px 0;border-top:0.5px solid var(--border)` }, c);
      const reg = [rowOf(["Name", "Total", "Base", "Upsell", "Walk-in", "Tips", "Adjust"].map((h, i) => cell(h, { head: true, name: i === 0 })))];
      run.lines.slice().sort((x, y) => x.name.localeCompare(y.name)).forEach((l) => {
        reg.push(rowOf([cell(l.name, { name: true }), cell(money(l.total), { bold: true }), cell(money(l.base)), cell(money(l.upsellCommission)), cell(money(l.walkInCommission)), cell(money(l.tips)), cell(l.adjustmentsTotal ? moneySigned(l.adjustmentsTotal) : "—")]));
        (l.adjustments || []).forEach((adj) => reg.push(el("div", { class: "muted", style: "font-size:11px;padding:0 0 4px 10px", text: `• ${adj.note} (${moneySigned(adj.amount)})` })));
      });
      const t = run.totals;
      reg.push(rowOf([cell("TOTAL", { name: true, bold: true }), cell(money(t.total), { bold: true }), cell(money(t.base), { bold: true }), cell(money(t.upsellCommission), { bold: true }), cell(money(t.walkInCommission), { bold: true }), cell(money(t.tips), { bold: true }), cell(t.adjustments ? moneySigned(t.adjustments) : "—", { bold: true })]));
      if ((run.revision || 1) > 1 && run.revisions && run.revisions.length) card.appendChild(note(`Re-run on ${new Date(run.revisedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })} (version ${run.revision}). Earlier versions are kept. The first version totalled ${money(run.revisions[0].totals.total)}${run.revisedAfterPayday ? ", and this was re-run after the pay date" : ""}.`, "color:var(--cyan);"));
      card.appendChild(el("div", { style: "overflow-x:auto" }, [el("div", { style: "min-width:470px" }, reg)]));
      const copyBtn = el("button", { class: "ghost", style: "margin-top:10px", text: "Copy for payroll provider", onclick: async () => {
        const lines = [`Payroll register: ${rangeText} (${period.name}) · paid ${ymdDay(period.paid)}`, ["Name", "Base", "Upsell commission", "Walk-in commission", "Tips", "Adjustments", "Total"].join("\t")];
        run.lines.slice().sort((x, y) => x.name.localeCompare(y.name)).forEach((l) => lines.push([l.name, l.base.toFixed(2), l.upsellCommission.toFixed(2), l.walkInCommission.toFixed(2), l.tips.toFixed(2), l.adjustmentsTotal.toFixed(2), l.total.toFixed(2)].join("\t")));
        lines.push(["TOTAL", t.base.toFixed(2), t.upsellCommission.toFixed(2), t.walkInCommission.toFixed(2), t.tips.toFixed(2), t.adjustments.toFixed(2), t.total.toFixed(2)].join("\t"));
        try { await navigator.clipboard.writeText(lines.join("\n")); copyBtn.textContent = "Copied ✓"; } catch (e) { window.prompt("Copy this:", lines.join("\n")); }
      } });
      card.appendChild(copyBtn);
      const d = st.diff || { under: [], over: [] };
      if (d.under.length || d.over.length) {
        const box = el("div", { style: "margin-top:12px;padding:10px;border:1px solid var(--amber);border-radius:var(--radius)" });
        box.appendChild(el("div", { style: "font-weight:600;color:var(--amber);font-size:13px", text: "Changes since this payroll was run" }));
        box.appendChild(el("div", { class: "muted", style: "font-size:11.5px;margin:2px 0 6px", text: "Something was corrected after you ran it (attendance, a job marked paid, a tip). The saved register above hasn't changed." }));
        d.under.forEach((x) => box.appendChild(el("div", { class: "row", style: "font-size:12.5px;margin-bottom:3px" }, [el("span", { text: `${x.name}: calculated ${money(x.calculated)}, now ${money(x.now)}` }), el("span", { class: "mono", style: "color:var(--green)", text: `${moneySigned(x.delta)} owed` })])));
        if (d.under.length) box.appendChild(el("button", { class: "primary", style: "margin:6px 0", text: "Add the underpayments to the next check", onclick: async () => { try { await api(`/api/owner/payroll-run/${run.id}/carry-forward`, { method: "POST", body: "{}" }); again(); } catch (e) { alert(e.message || "Couldn't do that."); } } }));
        d.over.forEach((x) => box.appendChild(el("div", { class: "row", style: "font-size:12.5px;margin-bottom:3px" }, [el("span", { text: `${x.name}: calculated ${money(x.calculated)}, now ${money(x.now)}` }), el("span", { class: "mono", style: "color:var(--red)", text: `${moneySigned(x.delta)} looks overpaid` })])));
        if (d.over.length) box.appendChild(el("div", { class: "muted", style: "font-size:11.5px;margin-top:4px", text: "Nothing is deducted automatically. If someone was overpaid, sort it out with them first (many states need written permission to deduct); you can add an adjustment on the next check once you've agreed." }));
        box.appendChild(renderRerunSection(run, again));
        card.appendChild(box);
      } else if (!run.skipped) {
        card.appendChild(el("div", { style: "margin-top:12px", "data-part": "rerun-standalone" }, [renderRerunSection(run, again, { noChanges: true })]));      // no change detected, but the option must never disappear
      }
      if (st.pending.length > 0) card.appendChild(note(`${payPluralJs(st.pending.length, "adjustment")} waiting for the next check: ${st.pending.map((a) => `${a.personName} ${moneySigned(a.amount)}`).join(", ")}.`, "color:var(--cyan);"));
      if (nextBtn) card.appendChild(nextBtn);
    } else if (!st.over) {
      card.appendChild(note(`Not over yet. This period ends ${ymdDay(period.end)}, so you can run it from ${ymdDay(ymdPlus(period.end, 1))} (submit by ${ymdDay(period.submit)}).`));
      if (!st.blockedBy) { card.appendChild(adjustmentsBox()); if (st.trueUp) card.appendChild(trueUpBox()); }
    } else if (st.blockedBy) {
      const b = st.blockedBy;
      card.appendChild(note(`Run ${ymdShort(b.start)} – ${ymdShort(b.end)} first. Pay periods are run in order.`));
      card.appendChild(el("div", { style: "display:flex;gap:8px;flex-wrap:wrap;margin-top:6px" }, [
        el("button", { class: "primary", text: `Go to ${ymdShort(b.start)} – ${ymdShort(b.end)}`, onclick: () => { if (picker.team) picker.team.goTo(b.id); } }),
        el("button", { class: "ghost", text: "That one was paid another way: mark it done", onclick: async () => {
          if (!confirm(`Mark ${ymdShort(b.start)} – ${ymdShort(b.end)} as already paid another way? Nothing is calculated or saved for it.`)) return;
          try { const r = await api("/api/owner/payroll-run/skip", { method: "POST", body: JSON.stringify({ start: b.start, end: b.end }) }); markClosed(b.id, r); again(); } catch (e) { alert(e.message || "Couldn't do that."); }
        } }),
      ]));
    } else {
      // ---- ready: the checklist, then the button ----
      const warnings = st.preview.warnings;
      if (warnings.length === 0) card.appendChild(note("✓ Attendance is complete, jobs are marked paid, and nothing is missing a price or rep.", "color:var(--green);"));
      warnings.forEach((w) => card.appendChild(el("div", { style: "margin:8px 0" }, [
        el("div", { style: "color:var(--amber);font-size:12.5px;font-weight:600", text: `⚠ ${w.text}` }),
        ...w.items.map((i) => el("div", { class: "muted", style: "font-size:11.5px;margin-left:16px", text: i })),
        w.code === "corrections" && w.periodId && picker.team ? el("button", { class: "ghost", "data-act": "goto-correction", style: "margin:4px 0 0 16px;font-size:12px", text: `Go to ${ymdShort(w.periodStart)} \u2013 ${ymdShort(w.periodEnd)} to re-run it`, onclick: () => picker.team.goTo(w.periodId) }) : null,
      ])));
      const runBtn = el("button", { class: "primary", style: "margin-top:8px", text: warnings.length ? `Run payroll anyway: ${rangeText}` : `Run payroll: ${rangeText}`, onclick: async () => {
        if (warnings.length && !confirm(`${payPluralJs(warnings.length, "thing")} still to check:\n\n${warnings.map((w) => `• ${w.text}`).join("\n")}\n\nRun payroll anyway?`)) return;
        runBtn.disabled = true;
        try {
          const run = await api("/api/owner/payroll-run", { method: "POST", body: JSON.stringify({ start: period.start, end: period.end, confirmWarnings: warnings.length > 0 }) });
          markClosed(period.id, run);
          again();
        } catch (e) { alert(e.message || "Couldn't run payroll."); runBtn.disabled = false; }
      } });
      card.appendChild(runBtn);
      card.appendChild(adjustmentsBox());
      if (st.trueUp) card.appendChild(trueUpBox());
    }
    runCard.appendChild(card);
  }

  async function load(params) {
    const p = params || picker.getParams();
    const qs = new URLSearchParams(p).toString();
    const d = await api(`/api/owner/payroll?${qs}`);
    renderRunCard(p);
    clearHeightLocked(body);

    body.appendChild(el("div", { class: "metric-grid" }, [
      el("div", { class: "metric" }, [el("div", { class: "metric-label", text: "Combined upsell revenue — everyone" }), el("div", { class: "metric-value mono", style: "color:var(--cyan)", text: money(d.shopTotalUpsellRevenue) })]),
      el("div", { class: "metric" }, [el("div", { class: "metric-label", text: "Total commission owed" }), el("div", { class: "metric-value mono", style: "color:var(--green)", text: money(d.employees.reduce((a, e) => a + e.commission + e.walkInCommission, 0) + d.managers.reduce((a, m) => a + m.commission + m.walkInCommission, 0) + (d.salesReps || []).reduce((a, r) => a + r.commission, 0)) })]),
    ]));

    body.appendChild(el("div", { class: "muted", style: "margin:16px 0 8px;font-size:11.5px;letter-spacing:0.04em", text: "EMPLOYEES — EACH PERSON'S OWN UPSELLS" }));
    if (d.employees.length === 0) body.appendChild(el("div", { class: "muted", text: "No employees added yet." }));
    d.employees.forEach((e) => body.appendChild(personCard(e, `${e.carsWorked} car${e.carsWorked !== 1 ? "s" : ""} worked · ${e.upsellCount} upsell${e.upsellCount !== 1 ? "s" : ""} sold`)));

    if (d.managers.length > 0) {
      body.appendChild(el("div", { class: "muted", style: "margin:16px 0 8px;font-size:11.5px;letter-spacing:0.04em", text: "MANAGERS — EACH PERSON'S OWN UPSELLS" }));
      d.managers.forEach((m) => body.appendChild(personCard(m, `${m.carsWorked || 0} car${m.carsWorked !== 1 ? "s" : ""} worked · ${m.upsellCount} upsell${m.upsellCount !== 1 ? "s" : ""} sold`)));
    }
  }

  // Sales reps run a different pay period entirely (Thursday through the following
  // Wednesday, not the Tuesday-to-Tuesday cycle above) — so this is a fully separate
  // section with its own stepper, not sharing the picker above at all.
  const salesRepBody = el("div");
  const salesRepPicker = renderPeriodPicker((params) => loadSalesReps(params), "payperiod", SALES_PAY_PERIOD_ANCHOR);
  async function loadSalesReps(params) {
    const p = params || salesRepPicker.getParams();
    const qs = new URLSearchParams(p).toString();
    const d = await api(`/api/owner/payroll?${qs}`);
    clearHeightLocked(salesRepBody);
    if (!d.salesReps || d.salesReps.length === 0) { salesRepBody.appendChild(el("div", { class: "muted", text: "No sales reps added yet." })); return; }
    d.salesReps.forEach((r) => {
      salesRepBody.appendChild(el("div", { class: "card" }, [
        el("div", { class: "row", style: "margin-bottom:2px" }, [
          el("div", { class: "oswald", style: "font-size:15px", text: r.name }),
          el("div", { class: "mono", style: "color:var(--amber);font-size:16px", text: money(r.showedValue) }),
        ]),
        el("div", { class: "muted", style: "font-size:11.5px;margin-bottom:4px", text: `${r.totalBooked} booked · ${r.showedCount} showed (no-shows earn nothing)` }),
        r.noShowCount > 0
          ? el("div", { class: "muted", style: `font-size:11.5px;margin-bottom:6px;color:${r.noShowRate >= 20 ? "var(--red)" : "var(--sub)"}`, text: `${r.noShowCount} no-show${r.noShowCount !== 1 ? "s" : ""} — ${Math.round(r.noShowRate)}% no-show rate` })
          : el("div", { class: "muted", style: "font-size:11.5px;margin-bottom:6px", text: "0 no-shows" }),
        (() => {
          const total = r.arrivedDetails.length + r.noShowDetails.length;
          const detailWrap = el("div", { style: "display:none;margin-bottom:10px" }, [renderRepDays(r)]);
          const toggleBtn = el("button", { class: "ghost", style: "width:100%;text-align:left;font-size:12.5px;margin-bottom:6px", "aria-expanded": "false", onclick: () => {
            const showing = detailWrap.style.display !== "none";
            detailWrap.style.display = showing ? "none" : "block";
            toggleBtn.setAttribute("aria-expanded", String(!showing));
            toggleBtn.textContent = showing ? "\u25B8 See who arrived / no-showed" : "\u25BE Hide details";
          }, text: total > 0 ? "\u25B8 See who arrived / no-showed" : "No resolved appointments yet" });
          if (total === 0) toggleBtn.disabled = true;
          return el("div", {}, [toggleBtn, detailWrap]);
        })(),
        r.commissionRate > 0
          ? el("div", { style: "border-top:0.5px solid var(--border);padding-top:8px" }, [
              el("div", { class: "row" }, [
                el("span", { class: "muted", style: "font-size:12.5px", text: "Commission owed" }),
                el("span", { class: "mono", style: "color:var(--green);font-weight:600", text: money(r.commission) }),
              ]),
              el("div", { class: "muted", style: "font-size:10.5px;margin-top:2px", text: `${r.duringHoursCount} in-hours sale${r.duringHoursCount !== 1 ? "s" : ""} @ ${r.commissionRate}% + ${r.afterHoursCount} after-hours sale${r.afterHoursCount !== 1 ? "s" : ""} @ ${r.afterHoursCommissionRate}% — calculated per sale, not a flat rate` }),
            ])
          : el("div", { class: "muted", style: "font-size:11.5px;border-top:0.5px solid var(--border);padding-top:8px", text: "No commission rate set for this person." }),
        (r.duplicateWarnings || []).length > 0
          ? el("div", { style: "margin-top:10px;padding:10px;border:1px solid var(--red);border-radius:var(--radius);background:var(--fill-danger, rgba(242,88,95,0.08))" }, [
              el("div", { style: "font-size:12px;font-weight:600;color:var(--red);margin-bottom:6px", text: `⚠ ${r.duplicateWarnings.length} possible duplicate job(s) — same real customer appears more than once, both counted toward the commission above` }),
              ...r.duplicateWarnings.map((w) => el("div", { class: "row", style: "font-size:11.5px;margin-bottom:2px" }, [
                el("span", {}, [el("span", { text: w.car }), el("span", { class: "muted", text: ` · ${formatDateTime(w.date)}` })]),
                el("span", { class: "mono", style: "color:var(--red)", text: `+${money(w.commissionAmount)}` }),
              ])),
              el("div", { class: "muted", style: "font-size:10.5px;margin-top:6px", text: "Check Test Tool → \"Check for duplicate jobs\" to review and remove the extra one." }),
            ])
          : null,
      ]));
    });
  }
  content.appendChild(picker.el);
  content.appendChild(runCard);
  content.appendChild(body);
  content.appendChild(el("div", { class: "muted", style: "margin:20px 0 8px;font-size:11.5px;letter-spacing:0.04em;border-top:0.5px solid var(--border);padding-top:16px", text: "SALES REPS — SEPARATE PAY PERIOD (THU–WED)" }));
  content.appendChild(salesRepPicker.el);
  content.appendChild(salesRepBody);
  await load();
  await loadSalesReps();
}

function openPrintableReport(title, s, periodLabel) {
  const win = window.open("", "_blank");
  const rowsEmp = s.perEmployee.map((e) => `<tr><td>${e.name}</td><td>${e.cars}</td><td>${money(e.upsellRevenue)}</td></tr>`).join("");
  const rowsMgr = (s.perManager || []).map((m) => `<tr><td>${m.name}</td><td>${m.cars || 0}</td><td>${money(m.upsellRevenue)}</td></tr>`).join("");
  const rowsLb = s.leaderboard.map((r) => `<tr><td>${r.upsell}</td><td>${r.employee}</td><td>${r.count}</td><td>${money(r.revenue)}</td></tr>`).join("");
  win.document.write(`
    <html><head><title>${title}</title>
    <style>
      body { font-family: Arial, sans-serif; color: #111; padding: 30px; }
      h1 { font-size: 20px; margin-bottom: 2px; }
      .sub { color: #666; font-size: 13px; margin-bottom: 20px; }
      .metrics { display: flex; gap: 24px; margin-bottom: 24px; flex-wrap: wrap; }
      .metric { border: 1px solid #ddd; border-radius: 6px; padding: 10px 16px; }
      .metric-label { font-size: 11px; color: #666; text-transform: uppercase; }
      .metric-value { font-size: 20px; font-weight: 600; }
      table { width: 100%; border-collapse: collapse; margin-bottom: 24px; font-size: 13px; }
      th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid #ddd; }
      th { color: #666; font-weight: 600; }
      h2 { font-size: 14px; margin: 20px 0 8px; }
    </style></head>
    <body>
      <h1>SBN Autostyling Tracker — ${title}</h1>
      <div class="sub">${periodLabel}</div>
      <div class="metrics">
        <div class="metric"><div class="metric-label">Total revenue</div><div class="metric-value">${money(s.totalRevenue)}</div></div>
        <div class="metric"><div class="metric-label">Total upsell revenue</div><div class="metric-value">${money(s.totalUpsellRevenue)}</div></div>
        <div class="metric"><div class="metric-label">Walk-in revenue</div><div class="metric-value">${money(s.walkInRevenue)}</div></div>
        <div class="metric"><div class="metric-label">Upsell % of revenue</div><div class="metric-value">${pct(s.upsellPercentOfRevenue)}</div></div>
        <div class="metric"><div class="metric-label">Cars serviced</div><div class="metric-value">${s.carCount}</div></div>
      </div>
      <h2>Per-employee breakdown</h2>
      <table><tr><th>Employee</th><th>Cars worked</th><th>Upsell revenue</th></tr>${rowsEmp}</table>
      ${rowsMgr ? `<h2>Managers</h2><table><tr><th>Manager</th><th>Cars worked</th><th>Upsell revenue</th></tr>${rowsMgr}</table>` : ""}
      <h2>Upsell leaderboard</h2>
      <table><tr><th>Upsell</th><th>Employee</th><th>Times sold</th><th>Revenue</th></tr>${rowsLb}</table>
    </body></html>
  `);
  win.document.close();
  setTimeout(() => win.print(), 300);
}

  const cloudStatus = el("div", { class: "muted", style: "font-size:11.5px;margin-bottom:16px" });
  const cloudStatusText = el("span", {});
  async function loadCloudStatus() {
    try {
      const s = await api("/api/owner/backup-status");
      if (!s.configured) {
        cloudStatusText.textContent = "☁ Automatic cloud backup: not set up yet.";
        cloudStatusText.style.color = "var(--sub)";
      } else if (s.last && s.last.ok) {
        cloudStatusText.textContent = `☁ Automatic cloud backup: last succeeded ${formatDateTime(s.last.time)}`;
        cloudStatusText.style.color = "var(--green)";
      } else if (s.last) {
        cloudStatusText.textContent = `☁ Automatic cloud backup: last attempt failed — ${s.last.error}`;
        cloudStatusText.style.color = "var(--red)";
      } else {
        cloudStatusText.textContent = "☁ Automatic cloud backup: configured, waiting for first run.";
        cloudStatusText.style.color = "var(--sub)";
      }
    } catch (e) {}
  }
  const backupNowBtn = el("button", { class: "ghost", style: "margin-left:8px", text: "Test now", onclick: async () => {
    backupNowBtn.textContent = "Testing...";
    await api("/api/owner/backup-now", { method: "POST" });
    await loadCloudStatus();
    backupNowBtn.textContent = "Test now";
  } });
  cloudStatus.appendChild(cloudStatusText);
  cloudStatus.appendChild(backupNowBtn);


  async function renderOwnerSummary(content) {
  content.appendChild(hookAlertBanner());
  const body = el("div");
  const picker = renderPeriodPicker((params) => load(params), "month");
  let lastSummary = null, lastQs = "";
  const actions = el("div", { style: "display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px" }, [
    el("button", { class: "ghost", text: "Print report", onclick: () => { if (lastSummary) openPrintableReport("Dashboard report", lastSummary, lastQs); } }),
    el("a", { href: "#", class: "ghost", style: "text-decoration:none;display:inline-block", text: "Export CSV", onclick: (e) => { e.preventDefault(); window.location.href = `/api/owner/export/csv?${lastQs}`; } }),
    el("a", { href: "/api/owner/backup", class: "ghost", style: "text-decoration:none;display:inline-block", text: "Download full backup" }),
  ]);
  async function load(params) {
    const p = params || picker.getParams();
    const qs = new URLSearchParams(p).toString();
    lastQs = qs;
    const s = await api(`/api/owner/summary?${qs}`);
    lastSummary = s;
    clearHeightLocked(body);
    body.appendChild(el("div", { class: "metric-grid" }, [
      el("div", { class: "metric" }, [el("div", { class: "metric-label", text: "Total revenue" }), el("div", { class: "metric-value mono", style: "color:var(--amber)", text: money(s.totalRevenue) })]),
      el("div", { class: "metric" }, [el("div", { class: "metric-label", text: "Total upsell revenue" }), el("div", { class: "metric-value mono", style: "color:var(--cyan)", text: money(s.totalUpsellRevenue) })]),
      el("div", { class: "metric" }, [el("div", { class: "metric-label", text: "Walk-in revenue" }), el("div", { class: "metric-value mono", style: "color:var(--sub)", text: money(s.walkInRevenue) })]),
      el("div", { class: "metric" }, [el("div", { class: "metric-label", text: "Upsell % of revenue" }), el("div", { class: "metric-value mono", text: pct(s.upsellPercentOfRevenue) })]),
      el("div", { class: "metric" }, [el("div", { class: "metric-label", text: "Shop attach rate" }), el("div", { class: "metric-value mono", text: pct(s.attachRate) })]),
      el("div", { class: "metric" }, [el("div", { class: "metric-label", text: "Cars serviced" }), el("div", { class: "metric-value mono", text: s.carCount })]),
    ]));
    const empTable = el("table", {}, [
      el("tr", {}, [el("th", { text: "Employee" }), el("th", { text: "Cars worked" }), el("th", { text: "Their upsell revenue" })]),
      ...s.perEmployee.map((e) => el("tr", {}, [el("td", { text: e.name }), el("td", { class: "mono", text: e.cars }), el("td", { class: "mono", style: "color:var(--cyan)", text: money(e.upsellRevenue) })])),
    ]);
    body.appendChild(el("div", { class: "card" }, [
      el("div", { class: "muted", style: "margin-bottom:10px", text: "PER-EMPLOYEE BREAKDOWN" }),
      el("div", { class: "muted", style: "margin-bottom:10px;font-size:11.5px", text: "Cars worked counts every job a tech was part of, including tag-teamed ones. Upsell revenue only counts what that person personally logged." }),
      empTable,
    ]));

    if (s.perManager && s.perManager.length > 0) {
      const mgrTable = el("table", {}, [
        el("tr", {}, [el("th", { text: "Manager" }), el("th", { text: "Cars worked" }), el("th", { text: "Their upsell revenue" })]),
        ...s.perManager.map((m) => el("tr", {}, [el("td", { text: m.name }), el("td", { class: "mono", text: m.cars || 0 }), el("td", { class: "mono", style: "color:var(--cyan)", text: money(m.upsellRevenue) })])),
      ]);
      body.appendChild(el("div", { class: "card" }, [
        el("div", { class: "muted", style: "margin-bottom:10px", text: "MANAGER UPSELLS" }),
        mgrTable,
      ]));
    }

    if (s.perSalesRep && s.perSalesRep.length > 0) {
      const repTable = el("table", {}, [
        el("tr", {}, [el("th", { text: "Sales rep" }), el("th", { text: "Booked" }), el("th", { text: "Showed" }), el("th", { text: "Showed value" }), el("th", { text: "Commission" })]),
        ...s.perSalesRep.map((r) => el("tr", {}, [
          el("td", { text: r.name }), el("td", { class: "mono", text: r.totalBooked }), el("td", { class: "mono", style: "color:var(--green)", text: r.showedCount }),
          el("td", { class: "mono", style: "color:var(--amber)", text: money(r.showedValue) }), el("td", { class: "mono", style: "color:var(--green)", text: money(r.commission) }),
        ])),
      ]);
      body.appendChild(el("div", { class: "card" }, [
        el("div", { class: "muted", style: "margin-bottom:10px", text: "SALES REP PERFORMANCE" }),
        el("div", { class: "muted", style: "margin-bottom:10px;font-size:11.5px", text: "Commission is on the base sale, only counted once a manager marks it arrived — no-shows earn nothing." }),
        repTable,
      ]));
    }

    const lbTable = el("table", {}, [
      el("tr", {}, [el("th", { text: "Upsell" }), el("th", { text: "Employee" }), el("th", { text: "Times sold" }), el("th", { text: "Revenue" })]),
      ...s.leaderboard.map((r) => el("tr", {}, [el("td", { text: r.upsell }), el("td", { class: "muted", text: r.employee }), el("td", { class: "mono", text: r.count }), el("td", { class: "mono", style: "color:var(--cyan)", text: money(r.revenue) })])),
    ]);
    body.appendChild(el("div", { class: "card" }, [el("div", { class: "muted", style: "margin-bottom:10px", text: "UPSELL LEADERBOARD BY EMPLOYEE" }), s.leaderboard.length ? lbTable : el("div", { class: "muted", text: "No upsells logged yet in this period." })]));

    body.appendChild(el("div", { class: "card" }, [
      el("div", { class: "muted", style: "margin-bottom:10px", text: "BOOKING PIPELINE — what's coming vs. what's already happened" }),
      el("div", { class: "metric-grid" }, [
        el("div", { class: "metric" }, [el("div", { class: "metric-label", text: `Booked, not shown yet (${s.bookedNotShownCount})` }), el("div", { class: "metric-value mono", style: "color:var(--sub)", text: money(s.bookedNotShownValue) })]),
        el("div", { class: "metric" }, [el("div", { class: "metric-label", text: `Shown up (${s.shownUpCount})` }), el("div", { class: "metric-value mono", style: "color:var(--green)", text: money(s.shownUpValue) })]),
      ]),
      el("div", { class: "muted", style: "font-size:11px;margin-top:8px", text: "\"Shown up\" counts the moment a car arrives, even before it's paid. \"Total revenue\" above is decided purely by payment — cash, card, or both — regardless of whether the service has been marked complete yet." }),
    ]));

    const unpaidArrived = await api("/api/manager/unpaid-arrived");
    const unpaidTotal = unpaidArrived.reduce((a, j) => a + (j.total || 0), 0);
    if (unpaidArrived.length > 0) {
      body.appendChild(el("div", {
        class: "card", style: "cursor:pointer;border-color:var(--warn);background:rgba(255,184,77,0.07)",
        onclick: () => { currentTab = "owner-unpaid"; localStorage.setItem("lastTab", currentTab); render(); },
      }, [
        el("div", { class: "row" }, [
          el("div", { class: "muted", text: `⚠ ${unpaidArrived.length} job${unpaidArrived.length !== 1 ? "s" : ""} showed up but haven't been marked paid — this is the gap you're seeing between Shown Up and Total Revenue` }),
          el("div", { class: "mono", style: "color:var(--warn);font-weight:600", text: money(unpaidTotal) }),
        ]),
        el("div", { class: "muted", style: "font-size:10.5px;margin-top:4px", text: "Tap to view and mark paid" }),
      ]));
    }
  }
  content.appendChild(picker.el);
  content.appendChild(actions);
  content.appendChild(cloudStatus);
  content.appendChild(body);
  await load();
  await loadCloudStatus();
}

function sameLocalDay(d1, d2) {
  return d1.getFullYear() === d2.getFullYear() && d1.getMonth() === d2.getMonth() && d1.getDate() === d2.getDate();
}
function jobStatusColors(s) {
  if (s.status === "cancelled") return { bg: "var(--borderSoft)", border: "var(--muted)", text: "var(--muted)" };
  if (s.status === "arrived") return { bg: "rgba(61, 220, 151, 0.12)", border: "var(--green)", text: "var(--green)" };
  if (s.status === "no_show") return { bg: "rgba(255, 138, 122, 0.12)", border: "var(--red)", text: "var(--red)" };
  return { bg: "var(--cyanDim)", border: "var(--cyan)", text: "var(--cyan)" };
}
function serviceAbbrev(baseService) {
  if (!baseService) return "";
  const s = baseService.toLowerCase();
  if (s.includes("ceramic")) return "CC";
  if (s.includes("tint")) return "WT";
  if (s.includes("ppf")) return "PPF";
  return baseService.slice(0, 3).toUpperCase();
}

// Week view — a real time-of-day grid, same visual language across all three calendar levels.
function renderWeekGrid(sales) {
  const startHour = 7, endHour = 19;
  const first = sales.length ? new Date(sales[0].date) : new Date();
  const day = first.getDay();
  const monday = new Date(first); monday.setDate(first.getDate() - ((day + 6) % 7)); monday.setHours(0, 0, 0, 0);
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(monday); d.setDate(monday.getDate() + i); return d; });
  const today = new Date();
  const gridHeight = (endHour - startHour) * 44;

  const header = el("div", { style: "display:grid;grid-template-columns:44px repeat(7,1fr);gap:0;font-size:11px;margin-bottom:2px" }, [
    el("div", {}),
    ...days.map((d) => el("div", {
      style: `text-align:center;padding:6px 2px;${sameLocalDay(d, today) ? "background:var(--cardAlt);border-radius:6px 6px 0 0;color:var(--amber);font-weight:500" : "color:var(--sub)"}`,
      text: d.toLocaleDateString(undefined, { weekday: "short", day: "numeric" }),
    })),
  ]);

  const axis = el("div", { style: `display:grid;grid-template-rows:repeat(${(endHour - startHour) / 2},88px)` });
  for (let h = startHour; h < endHour; h += 2) {
    axis.appendChild(el("div", { class: "muted", style: "font-size:10px;padding-top:2px", text: h === 12 ? "12pm" : h > 12 ? `${h - 12}pm` : `${h}am` }));
  }

  const grid = el("div", { style: `display:grid;grid-template-columns:44px repeat(7,minmax(90px,1fr));gap:0;border-top:0.5px solid var(--border)` }, [axis]);
  days.forEach((d) => {
    const col = el("div", { style: `position:relative;height:${gridHeight}px;border-left:0.5px solid var(--borderSoft)` });
    sales.filter((s) => sameLocalDay(new Date(s.date), d)).forEach((s) => {
      const jd = new Date(s.date);
      const hourFrac = Math.max(startHour, Math.min(endHour, jd.getHours() + jd.getMinutes() / 60));
      const top = ((hourFrac - startHour) / (endHour - startHour)) * gridHeight;
      const c = jobStatusColors(s);
      const timeLabel = jd.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
      col.appendChild(el("div", {
        style: `position:absolute;top:${top}px;left:2px;right:2px;background:${c.bg};border-left:3px solid ${c.border};border-radius:4px;padding:3px 5px;font-size:10px;cursor:default`,
        text: `${serviceAbbrev(s.baseService)} · ${s.car}`,
      }, [el("div", { style: `color:${c.text};font-size:9.5px`, text: timeLabel })]));
    });
    grid.appendChild(col);
  });

  return el("div", { style: "background:var(--panel);border-radius:12px;padding:14px;overflow-x:auto" }, [header, grid]);
}

// Month view — a day-grid (30 tiny time-grids would be unreadable), using the same colored
// chip language as the week view for visual consistency.
function renderMonthGrid(sales, monthStr) {
  const [y, m] = monthStr.split("-").map(Number);
  const firstOfMonth = new Date(y, m - 1, 1);
  const startOffset = firstOfMonth.getDay();
  const daysInMonth = new Date(y, m, 0).getDate();
  const cells = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(y, m - 1, d));
  const today = new Date();

  const header = el("div", { style: "display:grid;grid-template-columns:repeat(7,1fr);gap:1px;font-size:11px;margin-bottom:4px" },
    ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => el("div", { class: "muted", style: "text-align:center;padding:4px", text: d })));

  const grid = el("div", { style: "display:grid;grid-template-columns:repeat(7,1fr);grid-auto-rows:76px;gap:1px;background:var(--borderSoft)" });
  cells.forEach((d) => {
    if (!d) { grid.appendChild(el("div", { style: "background:var(--panel)" })); return; }
    const dayJobs = sales.filter((s) => sameLocalDay(new Date(s.date), d));
    const isToday = sameLocalDay(d, today);
    const cell = el("div", { style: `background:${isToday ? "var(--cardAlt)" : "var(--panel)"};padding:4px;${isToday ? "border:1px solid var(--amber)" : ""}` }, [
      el("div", { style: `font-size:10px;${isToday ? "color:var(--amber);font-weight:500" : "color:var(--sub)"}`, text: d.getDate() }),
    ]);
    dayJobs.slice(0, 2).forEach((s) => {
      const c = jobStatusColors(s);
      const jd = new Date(s.date);
      const timeLabel = jd.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
      cell.appendChild(el("div", { style: `background:${c.bg};border-radius:3px;padding:1px 4px;font-size:9.5px;color:${c.text};margin-top:2px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis`, text: `${serviceAbbrev(s.baseService)} ${s.car} ${timeLabel}` }));
    });
    if (dayJobs.length > 2) cell.appendChild(el("div", { class: "muted", style: "font-size:9px;margin-top:1px", text: `+${dayJobs.length - 2} more` }));
    grid.appendChild(cell);
  });

  return el("div", { style: "background:var(--panel);border-radius:12px;padding:14px;overflow-x:auto" }, [header, grid]);
}

// Year view — a density heatmap, the only readable way to show 365 days at once. Same
// amber-intensity language as the mockup: darker means more jobs that day.
function renderYearGrid(sales, yearStr) {
  const year = parseInt(yearStr, 10);
  const countsByDay = {};
  sales.forEach((s) => {
    const d = new Date(s.date);
    if (d.getFullYear() !== year) return;
    const key = `${d.getMonth()}-${d.getDate()}`;
    countsByDay[key] = (countsByDay[key] || 0) + 1;
  });
  const maxCount = Math.max(1, ...Object.values(countsByDay));
  const shades = ["var(--borderSoft)", "#23407D", "#3A6BD1", "#5B93FF"];
  function shadeFor(count) {
    if (!count) return shades[0];
    const ratio = count / maxCount;
    if (ratio > 0.66) return shades[3];
    if (ratio > 0.33) return shades[2];
    return shades[1];
  }
  const months = el("div", { style: "display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:14px" });
  for (let m = 0; m < 12; m++) {
    const daysInMonth = new Date(year, m + 1, 0).getDate();
    const monthLabel = new Date(year, m, 1).toLocaleDateString(undefined, { month: "short" });
    const dayGrid = el("div", { style: "display:grid;grid-template-columns:repeat(7,1fr);gap:2px" });
    for (let d = 1; d <= daysInMonth; d++) {
      const count = countsByDay[`${m}-${d}`] || 0;
      dayGrid.appendChild(el("div", { style: `aspect-ratio:1;background:${shadeFor(count)};border-radius:2px` }));
    }
    months.appendChild(el("div", {}, [el("div", { style: "font-size:11.5px;color:var(--amber);margin-bottom:4px", text: monthLabel }), dayGrid]));
  }
  const legend = el("div", { style: "display:flex;align-items:center;gap:6px;font-size:10px;margin-top:14px", class: "muted" }, [
    el("span", { text: "Fewer jobs" }),
    ...shades.map((s) => el("div", { style: `width:12px;height:12px;background:${s};border-radius:2px` })),
    el("span", { text: "More jobs" }),
  ]);
  return el("div", { style: "background:var(--panel);border-radius:12px;padding:14px" }, [months, legend]);
}

// Serviced Cars — only work that's actually been completed, regardless of payment status.
// Distinct from All Jobs (which shows the full schedule/pipeline) and from the Dashboard's
// stricter "Total Revenue" (which also requires paid).
// Commission Audit — every appointment attributed to any sales rep, any status, with the
// exact moment it closed and why it got the rate it did. This is the shop-wide answer to
// "how can I be sure this is accurate" — no manual checking required.
// Edit History — who changed a price, service, or sales rep, and when. Every entry is
// server-recorded at the moment the change happens; nothing here can be altered after
// the fact from the client side.
// Manager Cash Log — log entries, see only your own history. Never shows shop-wide
// totals; that's the owner's view specifically, on purpose.
// Shared entry-logging form - used by both the manager's Cash Log and the owner's Cash &
// Expenses page, so logging works identically for everyone regardless of role.
function renderCashEntryForm(onSaved, onMode) {
  // Photo first. Snap the receipt (or bank slip), the phone reads the amount off it, the person confirms it or types it, taps what it was for, and saves.
  // A card or cash expense can't be saved without a receipt photo and a bank deposit can't be saved without its slip. The server compares the typed amount with the
  // numbers read off the photo and flags a mismatch for the owner.
  const wrap = el("div", { class: "card" });
  let mode = "expense", doneMsg = null;
  const modes = [["expense", "New expense"], ["deposit", "Bank deposit"], ["cashin", "Cash received"]];
  function draw() {
    wrap.innerHTML = "";
    const tabs = el("div", { "data-part": "cash-modes", style: "display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-bottom:14px" });
    modes.forEach(([k, t]) => tabs.appendChild(el("button", { class: "jc-big" + (mode === k ? " pri" : ""), "data-act": "cash-mode-" + k, style: "min-height:46px;font-size:13.5px;padding:0 4px", text: t, onclick: () => { if (mode === k) return; mode = k; doneMsg = null; if (onMode) onMode(k); draw(); } })));
    wrap.appendChild(tabs);
    if (doneMsg) wrap.appendChild(el("div", { style: `font-size:13px;margin-bottom:12px;padding:10px;border-radius:10px;border:1px solid var(--border);color:${doneMsg.warn ? "var(--warn)" : "var(--green,#3ecf8e)"}`, text: doneMsg.text }));
    wrap.appendChild(mode === "cashin" ? cashInForm() : photoForm(mode));
  }
  const label = (t) => el("div", { style: "font-size:13px;font-weight:600;margin:0 0 8px" }, [el("span", { text: t })]);
  const bigBtn = (t, onclick, style) => el("button", { class: "primary", style: "min-height:50px;width:100%;font-size:15px;" + (style || ""), text: t, onclick });
  const section = (kids) => el("div", { style: "margin-bottom:16px" }, kids);
  function cashInForm() {
    const amt = el("input", { type: "number", inputmode: "decimal", step: "0.01", placeholder: "0.00", style: "font-size:24px;font-weight:700;width:100%;min-height:54px" });
    const note = el("input", { placeholder: "Who paid / which job (optional)", style: "width:100%" }), err = el("div", { style: "color:var(--red);font-size:13px;min-height:16px;margin-bottom:6px" });
    const save = bigBtn("Save", async () => {
      err.textContent = ""; const a = parseFloat(amt.value); if (!(a > 0)) { err.textContent = "Type the amount first."; return; }
      save.disabled = true;
      try { const fd = new FormData(); fd.append("type", "cashIn"); fd.append("amount", String(a)); fd.append("category", "Customer Payment"); fd.append("note", note.value); await api("/api/manager/cash-entries", { method: "POST", headers: {}, body: fd }); doneMsg = { text: "Saved." }; draw(); onSaved(); }
      catch (e) { err.textContent = e.message || "Couldn't save that."; } finally { save.disabled = false; }
    });
    return el("div", {}, [el("h3", { style: "margin:0 0 12px", text: "Cash received" }), section([label("How much"), amt]), section([label("Details"), note]), err, save]);
  }
  function photoForm(kind) {
    const isDep = kind === "deposit", what = isDep ? "bank slip" : "receipt";
    let file = null, previewUrl = null, read = null, amountMode = null, category = "", paid = "card", showOther = false, details = "";
    const fileInput = el("input", { type: "file", accept: "image/*", capture: "environment", style: "display:none" });
    const pickInput = el("input", { type: "file", accept: "image/*", style: "display:none" });   // no "capture": the phone offers its photo library / files, so a picture already taken (or a screenshot) can be used
    const typed = el("input", { type: "number", inputmode: "decimal", step: "0.01", placeholder: "0.00", style: "font-size:24px;font-weight:700;width:100%;min-height:54px" });
    const noteInput = el("input", { placeholder: isDep ? "Notes (optional)" : "e.g. towels and squeegees for the tint bay", style: "width:100%" });
    const otherSel = el("select", { style: "width:100%;margin-top:8px" }, [el("option", { value: "", text: "Pick..." }), ...["Rent & utilities", "Payroll & labor", "Marketing", "Software & fees", "Insurance & licenses", "Refunds", "Owner draw", "Other"].map((c) => el("option", { value: c, text: c }))]);
    const errBox = el("div", { role: "alert", style: "color:var(--red);font-size:13px;min-height:16px;margin-bottom:8px" });
    const body = el("div");
    noteInput.addEventListener("input", () => { details = noteInput.value; });
    typed.addEventListener("input", () => { errBox.textContent = ""; });
    otherSel.addEventListener("change", () => { category = otherSel.value; errBox.textContent = ""; paint(); });
    const onPicked = async (input) => {
      const f = input.files[0]; if (!f) return; file = f; errBox.textContent = ""; amountMode = null; typed.value = "";
      if (previewUrl) URL.revokeObjectURL(previewUrl); previewUrl = URL.createObjectURL(f); read = { status: "reading" }; paint();
      const r = await window.ReceiptReader.read(f);
      if (file !== f) return;                                     // they retook it while this was reading
      read = r.ok ? { status: "done", ...r } : { status: "failed" };
      if (!isDep && r.ok && r.suggested && !category) category = r.suggested;
      paint();
    };
    fileInput.addEventListener("change", () => onPicked(fileInput));
    pickInput.addEventListener("change", () => onPicked(pickInput));
    const amountNow = () => (amountMode === "confirmed" && read && read.total) ? read.total : parseFloat(typed.value);
    function chip(text, value, on, onclick) { return el("button", { class: "tab-btn", style: `min-height:46px;font-size:13.5px;border:1px solid ${on ? "var(--acc)" : "var(--border)"};background:${on ? "var(--cardAlt)" : "transparent"};color:var(--text);${on ? "font-weight:600;" : ""}`, text, onclick }); }
    function paint() {
      body.innerHTML = "";
      // 1. photo
      const photoBox = file
        ? el("div", { style: "display:flex;align-items:center;gap:12px;padding:10px;border:1px solid var(--green,#3ecf8e);border-radius:12px" }, [el("img", { src: previewUrl, alt: "", style: "width:62px;height:88px;object-fit:cover;border-radius:4px" }), el("div", {}, [el("div", { style: "color:var(--green,#3ecf8e);font-weight:600;margin-bottom:6px", text: "Photo attached" }), el("div", { style: "display:flex;gap:8px;flex-wrap:wrap" }, [el("button", { class: "ghost", "data-act": "photo-retake", style: "font-size:13px", text: "Retake", onclick: () => fileInput.click() }), el("button", { class: "ghost", "data-act": "photo-choose-another", style: "font-size:13px", text: "Choose another", onclick: () => pickInput.click() })])])])
        : el("div", { style: "display:grid;grid-template-columns:1fr 1fr;gap:8px" }, [bigBtn("Take a photo", () => fileInput.click()), bigBtn("Choose from photos", () => pickInput.click(), "background:transparent;border:1px solid var(--border);color:var(--text)")]);
      body.appendChild(section([label("1. Add the " + what + " photo"), photoBox, file ? null : el("div", { class: "muted", style: "font-size:12px;margin-top:6px", text: "Required. You can't save without it." }) ]));
      // 2. amount
      const amtKids = [label("2. Check the amount")];
      if (!file) amtKids.push(el("div", { class: "muted", style: "font-size:13px", text: `Add the ${what} photo first.` }));
      else if (read && read.status === "reading") amtKids.push(el("div", { class: "muted", style: "font-size:13px", text: `Reading the ${what}... (the first time can take 20 seconds)` }));
      else if (amountMode === "confirmed") amtKids.push(el("div", { style: "display:flex;justify-content:space-between;align-items:baseline;padding:12px;border:1px solid var(--green,#3ecf8e);border-radius:12px" }, [el("div", { style: "font-size:26px;font-weight:700", text: money(read.total) }), el("button", { class: "ghost", style: "font-size:13px", text: "Change", onclick: () => { amountMode = "typing"; typed.value = String(read.total); paint(); typed.focus(); } })]));
      else if (read && read.status === "done" && read.total && amountMode !== "typing") {
        amtKids.push(el("div", { style: "padding:12px;border:1px solid var(--border);border-radius:12px" }, [
          el("div", { class: "muted", style: "font-size:13px;margin-bottom:8px", text: `We read this from your ${what}:` }),
          el("div", { style: "display:flex;justify-content:space-between;align-items:baseline;margin-bottom:10px" }, [el("div", { style: "font-size:14px", text: read.store || "" }), el("div", { style: "font-size:26px;font-weight:700", text: money(read.total) })]),
          el("div", { style: "display:grid;grid-template-columns:1fr 1fr;gap:8px" }, [bigBtn("Yes, that's right", () => { amountMode = "confirmed"; errBox.textContent = ""; paint(); }, "background:var(--green,#3ecf8e);color:#07140e;min-height:48px"), el("button", { class: "ghost", style: "min-height:48px;border:1px solid var(--border)", text: "No, I'll type it", onclick: () => { amountMode = "typing"; paint(); typed.focus(); } })]),
        ]));
      } else {
        amtKids.push(el("div", { class: "muted", style: "font-size:13px;margin-bottom:8px", text: read && read.status === "done" ? `We couldn't find a total on the ${what}. Type the amount.` : (read && read.status === "failed" ? `We couldn't read the ${what}. Type the amount. It will be marked as not checked.` : "Type the amount.") }));
        amtKids.push(typed);
      }
      body.appendChild(section(amtKids));
      // 3. what for / 4. paid with (expenses only)
      if (!isDep) {
        const main = [["Film & materials", "Film"], ["Shop supplies", "Supplies"], ["Tools & equipment", "Tools"], ["Meals & misc", "Meals"]];
        const grid = el("div", { style: "display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px" }, main.map(([v, t]) => chip(t, v, category === v, () => { category = v; showOther = false; otherSel.value = ""; errBox.textContent = ""; paint(); })));
        const otherOn = showOther || (category && !main.some(([v]) => v === category));
        grid.appendChild(chip("Other...", "", otherOn, () => { showOther = true; if (main.some(([v]) => v === category)) category = ""; paint(); }));
        const catKids = [label("3. What was it for"), grid];
        if (otherOn) { otherSel.value = main.some(([v]) => v === category) ? "" : category; catKids.push(otherSel); }
        if (read && read.suggested && category === read.suggested) catKids.push(el("div", { style: "font-size:12px;color:var(--acc);margin-top:6px", text: `Suggested from the store name: ${main.find(([v]) => v === category) ? main.find(([v]) => v === category)[1] : category}. Tap another to change it.` }));
        body.appendChild(section(catKids));
        body.appendChild(section([label("4. Paid with"), el("div", { style: "display:grid;grid-template-columns:1fr 1fr;gap:8px" }, [chip("Company card", "card", paid === "card", () => { paid = "card"; paint(); }), chip("Cash from drawer", "cash", paid === "cash", () => { paid = "cash"; paint(); })])]));
      }
      body.appendChild(section([label(isDep ? "3. Notes (optional)" : "5. Details"), noteInput]));
    }
    paint();
    const save = bigBtn(isDep ? "Save deposit" : "Save expense", async () => {
      errBox.textContent = "";
      if (!file) { errBox.textContent = `You can't save this without a ${what}. Add a photo of the ${what} first.`; return; }
      if (read && read.status === "reading") { errBox.textContent = `Still reading the ${what}. Give it a few seconds.`; return; }
      if (read && read.status === "done" && read.total && !amountMode) { errBox.textContent = "Tap \"Yes, that's right\" or \"No, I'll type it\" for the amount."; return; }
      const amt = amountNow(); if (!(amt > 0)) { errBox.textContent = "Type the amount first."; return; }
      if (!isDep) {
        if (!category) { errBox.textContent = "Pick what it was for."; return; }
        if (!details.trim()) { errBox.textContent = "Write what it was for."; return; }
      }
      save.disabled = true;
      try {
        const small = await window.ReceiptReader.shrink(file, 2000, 0.85), upload = small && small.blob ? new File([small.blob], "receipt.jpg", { type: "image/jpeg" }) : file;
        let flags = {}, entry = null;
        for (let attempt = 0; attempt < 3 && !entry; attempt++) {
          try {
            const fd = new FormData();
            fd.append("type", isDep ? "bankDeposit" : (paid === "card" ? "cardExpense" : "cashOut")); fd.append("amount", String(amt)); fd.append("category", isDep ? "Other" : category); fd.append("note", details);
            fd.append("ocrAmounts", JSON.stringify(read && read.status === "done" ? read.amounts || [] : [])); fd.append("receiptStore", read && read.store ? read.store : "");
            Object.keys(flags).forEach((k) => fd.append(k, "true")); fd.append("receipt", upload);
            entry = await api("/api/manager/cash-entries", { method: "POST", headers: {}, body: fd });
          } catch (err) {
            const kind2 = err.data && err.data.needsConfirm;
            if (!kind2) { errBox.textContent = err.message || "Couldn't save that."; return; }
            if (!confirm(`${err.data.error}\n\nSave it anyway?`)) return;
            flags = { ...flags, [kind2 === "duplicate" ? "confirmDuplicate" : "confirmOverdraw"]: true };
          }
        }
        if (!entry) return;
        doneMsg = entry.ocrStatus === "mismatch" ? { warn: true, text: `Saved. The amount you typed isn't on the ${what}, so this was flagged for the owner to review.` } : entry.ocrStatus === "unreadable" ? { warn: true, text: `Saved. The ${what} photo couldn't be read, so the amount wasn't checked.` } : { text: "Saved." };
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        draw(); onSaved();
      } finally { save.disabled = false; }
    });
    return el("div", {}, [el("h3", { style: "margin:0 0 12px", text: isDep ? "Bank deposit" : "New expense" }), fileInput, pickInput, body, errBox, save]);
  }
  draw();
  return wrap;
}

// The exact gap between "Shown up" and "Total revenue" on the dashboard, made visible
// directly instead of making someone notice the two numbers don't match and go hunting.
// Every job here showed up but was never marked paid — a quick mark-paid button resolves
// it right from this list.
async function renderUnpaidArrived(content) {
  const unpaidBody = el("div");
  const unmarkedBody = el("div", { style: "display:none" });
  const summary = el("div", { class: "card" });

  async function loadUnpaid() {
    const jobs = await api("/api/manager/unpaid-arrived");
    clearHeightLocked(unpaidBody);
    const totalAtStake = jobs.reduce((a, j) => a + (j.total || 0), 0);
    summary.innerHTML = "";
    summary.appendChild(el("div", { class: "row" }, [
      el("span", { class: "muted", style: "font-size:13px", text: `${jobs.length} job${jobs.length !== 1 ? "s" : ""} showed up but haven't been marked paid` }),
      session.role === "owner" ? el("span", { class: "mono", "data-part": "unpaid-total", style: "color:var(--amber);font-weight:600", text: money(totalAtStake) }) : null,      // the combined dollar total is for the owner; a manager sees each job's own price below, but not the sum
    ]));
    if (jobs.length === 0) { unpaidBody.appendChild(el("div", { class: "muted", text: "Nothing outstanding — every arrived job is marked paid." })); return; }
    jobs.forEach((j) => {
      unpaidBody.appendChild(el("div", { class: "card" }, [
        el("div", { class: "row", style: "margin-bottom:8px" }, [
          el("div", {}, [
            el("div", { style: "font-weight:500", text: j.car }),
            el("div", { class: "muted", style: "font-size:12.5px", text: `${formatDateTime(j.date)}${j.customerName ? " · " + j.customerName : ""}${j.customerPhone ? " · " + j.customerPhone : ""}` }),
            el("div", { class: "muted", style: "font-size:12.5px", text: `${j.baseService || "no service set"} · ${j.employeeNames}` }),
          ]),
          el("div", { class: "mono", style: "color:var(--amber);font-size:16px;font-weight:600", text: money(j.total) }),
        ]),
        el("div", { style: "display:flex;gap:8px;justify-content:flex-end" }, [
          el("button", { class: "primary", onclick: async () => { await api(`/api/manager/jobs/${j.id}`, { method: "PATCH", body: JSON.stringify({ paidCash: true }) }); loadUnpaid(); }, text: "Mark paid — Cash" }),
          el("button", { class: "primary", onclick: async () => { await api(`/api/manager/jobs/${j.id}`, { method: "PATCH", body: JSON.stringify({ paidCard: true }) }); loadUnpaid(); }, text: "Mark paid — Card" }),
        ]),
      ]));
    });
  }

  // A genuinely different problem - appointments from today or any day before that were
  // never marked with ANY outcome at all, almost always meaning someone forgot to record
  // what happened. Deliberately excludes future bookings, which correctly haven't
  // happened yet and shouldn't be flagged.
  async function loadUnmarked() {
    const jobs = await api("/api/manager/unmarked-appointments");
    clearHeightLocked(unmarkedBody);
    if (jobs.length === 0) { unmarkedBody.appendChild(el("div", { class: "muted", text: "Nothing unmarked — every past appointment has a real outcome recorded." })); return; }
    unmarkedBody.appendChild(el("div", { class: "muted", style: "margin-bottom:10px", text: `${jobs.length} appointment${jobs.length !== 1 ? "s" : ""} from today or earlier with no recorded outcome (not arrived, no-show or cancelled).` }));
    const showed = jobs.filter((j) => j.serviced || j.paid);
    if (showed.length) unmarkedBody.appendChild(el("button", { class: "primary", style: "width:100%;margin-bottom:12px", "data-act": "mark-all-arrived", text: `Mark all ${showed.length} serviced or paid car${showed.length !== 1 ? "s" : ""} as arrived`, onclick: async () => {
      if (!confirm(`Mark ${showed.length} car${showed.length !== 1 ? "s" : ""} that are already ${"serviced or paid"} as arrived?`)) return;
      for (const j of showed) await api(`/api/manager/jobs/${j.id}`, { method: "PATCH", body: JSON.stringify({ status: "arrived" }) });
      loadUnmarked();
    } }));
    jobs.forEach((j) => {
      unmarkedBody.appendChild(el("div", { class: "card" }, [
        el("div", { class: "row", style: "margin-bottom:8px" }, [
          el("div", {}, [
            el("div", { style: "font-weight:500", text: j.car }),
            ...(j.serviced || j.paid ? [el("div", { style: "font-size:12.5px;color:var(--amber);font-weight:600", text: `${[j.serviced ? "Service done" : "", j.paid ? "Paid" : ""].filter(Boolean).join(" + ")} but not marked arrived` })] : []),
            el("div", { class: "muted", style: "font-size:12.5px", text: `${formatDateTime(j.date)}${j.customerName ? " · " + j.customerName : ""}${j.customerPhone ? " · " + j.customerPhone : ""}` }),
            el("div", { class: "muted", style: "font-size:12.5px", text: `${j.baseService || "no service set"} · ${j.employeeNames}` }),
          ]),
          el("div", { class: "mono", style: "color:var(--amber);font-size:16px;font-weight:600", text: money(j.basePrice) }),
        ]),
        el("div", { style: "display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap" }, [
          el("button", { class: "primary", onclick: async () => { await api(`/api/manager/jobs/${j.id}`, { method: "PATCH", body: JSON.stringify({ status: "arrived" }) }); loadUnmarked(); }, text: "Mark Arrived" }),
          el("button", { class: "ghost", onclick: async () => { await api(`/api/manager/jobs/${j.id}`, { method: "PATCH", body: JSON.stringify({ status: "no_show" }) }); loadUnmarked(); }, text: "Mark No-show" }),
          el("button", { class: "ghost", onclick: async () => { await api(`/api/manager/jobs/${j.id}`, { method: "PATCH", body: JSON.stringify({ status: "cancelled" }) }); loadUnmarked(); }, text: "Mark Cancelled" }),
        ]),
      ]));
    });
  }

  const tabBar = el("div", { style: "display:flex;gap:6px;margin-bottom:14px" });
  const unpaidTab = el("button", { class: "tab-btn active", onclick: () => {
    unpaidTab.classList.add("active"); unmarkedTab.classList.remove("active");
    unpaidBody.style.display = ""; unmarkedBody.style.display = "none";
    summary.style.display = "";
  }, text: "Unpaid Arrivals" });
  const unmarkedTab = el("button", { class: "tab-btn", onclick: () => {
    unmarkedTab.classList.add("active"); unpaidTab.classList.remove("active");
    unmarkedBody.style.display = ""; unpaidBody.style.display = "none";
    summary.style.display = "none";
  }, text: "Needs Status (Today & Before)" });
  tabBar.appendChild(unpaidTab); tabBar.appendChild(unmarkedTab);

  content.appendChild(el("div", { class: "muted", style: "margin-bottom:10px", text: "Every job that showed up but hasn't been marked paid yet — this is exactly why \"Shown up\" and \"Total revenue\" won't always match on the dashboard." }));
  content.appendChild(tabBar);
  content.appendChild(summary);
  content.appendChild(unpaidBody);
  content.appendChild(unmarkedBody);
  setLive(async () => { await loadUnpaid(); if (unmarkedBody.style.display !== "none") await loadUnmarked(); });
  await loadUnpaid();
  await loadUnmarked();
}

async function renderCashLog(content) {
  // The list under the form is sorted into tabs (Expenses, Bank deposits, Cash received, All) and follows the form's tab, so a deposit never sits among customer payments.
  // Expenses can be narrowed again by what was bought.
  const listEl = el("div", { style: "margin-top:16px" });
  const KINDS = [["expenses", "Expenses", (e) => e.type === "cardExpense" || e.type === "cashOut"], ["deposits", "Bank deposits", (e) => e.type === "bankDeposit"], ["cashin", "Cash received", (e) => e.type === "cashIn"], ["all", "All", () => true]];
  let view = "expenses", cat = "", mine = [];

  function draw() {
    clearHeightLocked(listEl);
    listEl.appendChild(el("div", { class: "muted", style: "margin-bottom:8px", text: "YOUR RECENT ENTRIES" }));
    if (mine.length === 0) { listEl.appendChild(el("div", { class: "muted", text: "Nothing logged yet." })); return; }
    const tabs = el("div", { "data-part": "cash-views", style: "display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:10px" });
    KINDS.forEach(([k, t, f]) => tabs.appendChild(el("button", { class: "jc-big" + (view === k ? " pri" : ""), "data-act": "cash-view-" + k, style: "min-height:50px;font-size:12.5px;padding:2px 2px;line-height:1.2", onclick: () => { view = k; cat = ""; refresh(); } }, [el("span", { text: t }), el("br"), el("span", { style: "font-size:11px;opacity:.75", text: String(mine.filter(f).length) })])));
    listEl.appendChild(tabs);
    const kind = KINDS.find((x) => x[0] === view), inKind = mine.filter(kind[2]);
    if (view === "expenses") {
      const cats = {}; inKind.forEach((e) => { cats[e.category || "Other"] = (cats[e.category || "Other"] || 0) + 1; });
      const names = Object.keys(cats).sort((a, b) => cats[b] - cats[a]);
      if (names.length > 1) {
        const chip = (label, on, fn) => el("button", { type: "button", style: `font-size:12.5px;padding:6px 10px;border-radius:999px;border:1px solid ${on ? "var(--acc)" : "var(--border)"};background:${on ? "var(--acc)" : "transparent"};color:${on ? "#fff" : "var(--text)"};min-height:34px`, text: label, onclick: fn });
        listEl.appendChild(el("div", { "data-part": "cash-cats", style: "display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px" }, [chip(`All (${inKind.length})`, !cat, () => { cat = ""; refresh(); }), ...names.map((n) => chip(`${n} (${cats[n]})`, cat === n, () => { cat = n; refresh(); }))]));
      }
    }
    const shown = view === "expenses" && cat ? inKind.filter((e) => (e.category || "Other") === cat) : inKind;
    if (!shown.length) { listEl.appendChild(el("div", { class: "muted", style: "padding:8px 0", text: "Nothing here yet." })); return; }
    listEl.appendChild(el("div", { "data-part": "cash-total", style: "font-size:13px;font-weight:600;margin-bottom:8px", text: `${shown.length} entr${shown.length === 1 ? "y" : "ies"} · ${money(shown.reduce((t, e) => t + (Number(e.amount) || 0), 0))}` }));
    shown.forEach((e) => {
      const typeLabel = e.type === "cashIn" ? "Cash in" : e.type === "cashOut" ? "Cash out" : e.type === "bankDeposit" ? "Bank Deposit" : "Card expense";
      const typeColor = e.type === "cashIn" ? "var(--green)" : "var(--red)";
      listEl.appendChild(el("div", { class: "card" }, [
        el("div", { class: "row" }, [
          el("div", {}, [
            el("div", { style: "font-weight:500", text: `${e.category}${e.isOnline ? " · Online" : ""}` }),
            el("div", { class: "muted", style: "font-size:12.5px", text: (e.note || "(no description)") + (e.autoFromJob ? " · from Job Status" : "") }),
            el("div", { class: "muted", style: "font-size:11px", text: formatDateTime(e.timestamp) }),
          ]),
          el("div", { style: "text-align:right" }, [
            el("div", { style: `color:${typeColor};font-size:12px;font-weight:600`, text: typeLabel }),
            el("div", { class: "mono", style: "font-weight:600", text: money(e.amount) }),
          ]),
        ]),
        el("div", { style: "display:flex;gap:8px;margin-top:6px;justify-content:flex-end" }, [
          e.receiptPhoto ? el("button", { class: "ghost", style: "font-size:10px;padding:3px 7px", onclick: () => showImageModal(`/api/photos/${e.receiptPhoto}`, "Receipt"), text: "View receipt" }) : null,
          el("button", { class: "icon-danger", style: "font-size:10px;padding:3px 7px", onclick: async () => { await api(`/api/manager/cash-entries/${e.id}`, { method: "DELETE" }); loadMine(); }, text: "Delete" }),
        ]),
      ]));
    });
  }
  const refresh = () => { listEl.innerHTML = ""; draw(); };
  async function loadMine() { mine = await api("/api/my/cash-entries"); refresh(); }

  content.appendChild(renderCashEntryForm(loadMine, (m) => { view = m === "deposit" ? "deposits" : m === "cashin" ? "cashin" : "expenses"; cat = ""; refresh(); }));
  content.appendChild(listEl);
  await loadMine();
}


// Shows the owner exactly which entries are making "cash on hand" wrong, each with a one-tap fix.
function renderCashAudit(a, reload) {
  const typeLabel = (t) => (t === "bankDeposit" ? "Bank deposit" : t === "cashIn" ? "Cash in" : "Cash out");
  const run = (fn) => async () => { try { await fn(); reload(); } catch (e) { alert(e.message || "Couldn't do that."); } };
  const btn = (text, onclick, danger) => el("button", { class: danger ? "icon-danger" : "ghost", style: "font-size:11.5px;padding:4px 9px", text, onclick: run(onclick) });
  const section = (title, hint) => [el("div", { style: "font-weight:600;margin:14px 0 2px", text: title }), el("div", { class: "muted", style: "font-size:12px;margin-bottom:6px", text: hint })];
  const kids = [
    el("div", { style: "font-weight:600;margin-bottom:2px", text: "Cash audit: entries worth a second look" }),
    el("div", { class: "muted", style: "font-size:12.5px", text: `${a.entryCount} entries checked. ${a.deposits.overdrawnCount} bank deposit${a.deposits.overdrawnCount !== 1 ? "s were" : " was"} bigger than the cash that had been recorded when ${a.deposits.overdrawnCount !== 1 ? "they were" : "it was"} logged (${money(a.deposits.overdrawnTotal)} in total); ${a.duplicates.length} may have been entered twice; ${a.wrongDirection.length} may have been entered the wrong way round.` }),
  ];
  if (a.deposits.biggest.length > 0) {
    kids.push(...section("Biggest bank deposits", "A deposit can't be bigger than the cash that was in the drawer. Red ones were bigger than the cash on record at that moment: a typo, or money that isn't drawer cash (card, Zelle, a bank transfer)."));
    a.deposits.biggest.slice(0, 5).forEach((d) => kids.push(el("div", { style: "padding:8px 0;border-top:0.5px solid var(--border)" }, [
      el("div", { class: "row", style: "align-items:flex-start" }, [
        el("div", { style: "font-size:13px" }, [
          el("div", { text: `${formatDateTime(d.timestamp)} · ${d.enteredByName || "Unknown"}${d.note ? " · " + d.note : ""}` }),
          d.overdrawn ? el("div", { style: "color:var(--red);font-size:11.5px", text: `Bigger than the cash on record by ${money(d.overdrawsBy)}` }) : null,
        ]),
        el("div", { class: "mono", style: `font-weight:600;color:${d.overdrawn ? "var(--red)" : "inherit"}`, text: money(d.amount) }),
      ]),
      el("div", { style: "display:flex;gap:8px;margin-top:6px" }, [
        btn("Fix the amount", async () => {
          const v = prompt(`What should this ${money(d.amount)} deposit be?`, String(d.amount));
          if (v === null) throw new Error("");
          const n = parseFloat(v);
          if (!(n > 0)) throw new Error("Enter a real amount.");
          await api(`/api/manager/cash-entries/${d.id}`, { method: "PATCH", body: JSON.stringify({ amount: n }) });
        }),
        btn("Delete it", async () => { if (!confirm(`Delete this ${money(d.amount)} deposit? Cash on hand goes up by ${money(d.amount)}.`)) throw new Error(""); await api(`/api/manager/cash-entries/${d.id}`, { method: "DELETE" }); }, true),
      ]),
    ])));
  }
  if (a.duplicates.length > 0) {
    kids.push(...section("Possibly entered twice", "The same amount, logged twice within a day and a half."));
    a.duplicates.forEach((p) => kids.push(el("div", { style: "padding:8px 0;border-top:0.5px solid var(--border)" }, [
      el("div", { class: "row", style: "align-items:flex-start" }, [
        el("div", { style: "font-size:13px" }, [
          el("div", { text: `${typeLabel(p.first.type)} of ${money(p.first.amount)} by ${p.first.enteredByName || "Unknown"} (${formatDateTime(p.first.timestamp)})` }),
          el("div", { text: `...and again by ${p.second.enteredByName || "Unknown"} (${formatDateTime(p.second.timestamp)})` }),
        ]),
        el("div", { class: "mono", style: "font-weight:600", text: money(p.first.amount) }),
      ]),
      el("div", { style: "display:flex;gap:8px;margin-top:6px;flex-wrap:wrap" }, [
        btn(`Delete ${p.second.enteredByName || "the"}'s later one`, async () => { if (!confirm(`Delete the second ${money(p.second.amount)} entry?`)) throw new Error(""); await api(`/api/manager/cash-entries/${p.second.id}`, { method: "DELETE" }); }, true),
        btn("They're both real", () => api("/api/owner/cash-audit/dismiss", { method: "POST", body: JSON.stringify({ ids: [p.first.id, p.second.id] }) })),
      ]),
    ])));
  }
  if (a.wrongDirection.length > 0) {
    kids.push(...section("Maybe entered the wrong way round", "Logged as cash OUT, but it looks like money that came IN. Putting a payment in as cash out takes it off twice."));
    a.wrongDirection.forEach((e) => kids.push(el("div", { style: "padding:8px 0;border-top:0.5px solid var(--border)" }, [
      el("div", { class: "row", style: "align-items:flex-start" }, [
        el("div", { style: "font-size:13px" }, [
          el("div", { text: `${formatDateTime(e.timestamp)} · ${e.enteredByName || "Unknown"} · ${e.category}${e.note ? " · " + e.note : ""}` }),
          el("div", { class: "muted", style: "font-size:11.5px", text: e.reason }),
        ]),
        el("div", { class: "mono", style: "font-weight:600", text: money(e.amount) }),
      ]),
      el("div", { style: "display:flex;gap:8px;margin-top:6px;flex-wrap:wrap" }, [
        btn("It's money IN: make it Cash in", async () => { if (!confirm(`Turn this ${money(e.amount)} cash-out into Cash in? Cash on hand goes up by ${money(e.amount * 2)}.`)) throw new Error(""); await api(`/api/manager/cash-entries/${e.id}`, { method: "PATCH", body: JSON.stringify({ type: "cashIn", category: "Customer Payment" }) }); }),
        e.category === "Customer Payment" ? btn("It's an expense: set category to Other", () => api(`/api/manager/cash-entries/${e.id}`, { method: "PATCH", body: JSON.stringify({ category: "Other" }) })) : null,
        btn("It's correct", () => api("/api/owner/cash-audit/dismiss", { method: "POST", body: JSON.stringify({ ids: [e.id] }) })),
      ]),
    ])));
  }
  return el("div", { class: "card", style: "border-color:var(--amber)" }, kids);
}

// Owner Cash & Expenses — full visibility across every manager, real totals, editable.
// ---------- Cash & Expenses: grouped by what it is, not one long list ----------
const CASH_CHOICES = ["Film & materials", "Shop supplies", "Tools & equipment", "Rent & utilities", "Payroll & labor", "Marketing", "Software & fees", "Insurance & licenses", "Refunds", "Owner draw", "Meals & misc", "Other"];
const cashDay = (iso) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
const cashDayLabel = (ymd) => new Date(ymd + "T12:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" });
const cashTime = (iso) => new Date(iso).toLocaleTimeString("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" });
const CASH_TYPE = { cashIn: ["Cash in", "var(--green)"], cashOut: ["Cash out", "var(--red)"], cardExpense: ["Card", "var(--red)"], bankDeposit: ["Deposit", "var(--cyan)"] };
// Clover dashboard (owner): Clover's card money next to the tracker's, with cash taken, cash spent and bank deposits, for any range; tap a day to see each payment lined up with Clover. Numbers and times only.
async function renderMoneyDash(content) {
  const etDay = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(d), today = etDay(new Date());
  const add = (date, n) => { const d = new Date(date + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const dow = (date) => new Date(date + "T12:00:00Z").getUTCDay(), monday = (date) => add(date, -((dow(date) + 6) % 7)), monthStart = (date) => date.slice(0, 8) + "01";
  const lastMonthEnd = add(monthStart(today), -1);
  const PRESETS = { today: ["Today", () => [today, today]], yesterday: ["Yesterday", () => [add(today, -1), add(today, -1)]], week: ["This week (Mon\u2013Sun)", () => [monday(today), today]], lastweek: ["Last week", () => [add(monday(today), -7), add(monday(today), -1)]], month: ["This month", () => [monthStart(today), today]], lastmonth: ["Last month", () => [monthStart(lastMonthEnd), lastMonthEnd]], d30: ["Last 30 days", () => [add(today, -29), today]], custom: ["Custom range", null] };
  let from = add(today, -6), to = today, group = "day", data = null;
  const out = el("div", { "data-part": "mdash-out" }), detail = el("div", { "data-part": "mdash-detail" });
  const preset = el("select", { "data-field": "mdash-preset", style: "min-height:42px;font-size:15px;max-width:100%" }, Object.entries(PRESETS).map(([k, v]) => el("option", { value: k, text: v[0] })));
  const fromIn = el("input", { type: "date", "data-field": "mdash-from", value: from, max: today, style: "min-height:42px;font-size:15px" }), toIn = el("input", { type: "date", "data-field": "mdash-to", value: to, max: today, style: "min-height:42px;font-size:15px" });
  const grp = el("select", { "data-field": "mdash-group", style: "min-height:42px;font-size:15px" }, [["day", "By day"], ["week", "By week"], ["month", "By month"]].map(([v, t]) => el("option", { value: v, text: t })));
  preset.value = "week"; { const [f, t] = PRESETS.week[1](); from = f; to = t; fromIn.value = f; toIn.value = t; }
  preset.addEventListener("change", () => { const p = PRESETS[preset.value]; if (p && p[1]) { [from, to] = p[1](); fromIn.value = from; toIn.value = to; load(); } });
  [fromIn, toIn].forEach((i) => i.addEventListener("change", () => { preset.value = "custom"; from = fromIn.value || from; to = toIn.value || to; load(); }));
  grp.addEventListener("change", () => { group = grp.value; draw(); });
  content.appendChild(el("h3", { style: "margin:0 0 4px", text: "Clover dashboard" }));
  content.appendChild(el("div", { class: "muted", style: "font-size:13px;margin-bottom:10px;line-height:1.45", text: "Clover's card money next to this tracker's, plus cash taken in, cash spent and bank deposits. Tap a day to see each payment lined up with Clover." }));
  content.appendChild(el("div", { style: "display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px" }, [preset, fromIn, el("span", { class: "muted", text: "to" }), toIn, grp]));
  content.appendChild(out); content.appendChild(detail);
  const usd = (n) => (n == null ? "\u2014" : money(n)), signed = (n) => (n == null ? "\u2014" : n === 0 ? money(0) : (n > 0 ? "+" : "\u2212") + money(Math.abs(n)));
  const clock = (iso) => (iso ? new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" }) : "no time");
  const clockMs = (ms) => new Date(ms).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" });
  const bookedNote = (r) => (r && r.paidOnAnotherDay ? `car booked ${dayName(r.apptDay)}` : "");
  const dayName = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
  const tile = (label, value, color, note) => el("div", { class: "card", style: "margin:0;padding:10px 12px;flex:1 1 140px;min-width:130px" }, [el("div", { class: "muted", style: "font-size:12px", text: label }), el("div", { style: `font-size:20px;font-weight:700;${color ? "color:" + color : ""}`, text: value }), note ? el("div", { class: "muted", style: "font-size:11.5px", text: note }) : null]);
  // Kind-of-money comparison: card payments, refunds, cash and the total, tracker next to Clover, with the count AND the dollars. trk/clv are {cardCount, cardAmount, cashCount, cashAmount, ...}.
  function categoryCard(trk, clv, note) {
    const cellT = (n, amt) => `${n} \u00B7 ${amt < 0 ? "\u2212" + money(-amt) : money(amt)}`, nz = (x) => Math.abs(x) > 0.004, box = el("div", { class: "card", "data-part": "mdash-categories", style: "margin:12px 0 0" });
    box.appendChild(el("div", { style: "font-weight:600;margin-bottom:6px", text: "By kind of money: tracker vs Clover" }));
    const wrap = el("div", { style: "overflow-x:auto" }), table = el("table", { style: "border-collapse:collapse;width:100%;font-size:13.5px" }, [el("thead", {}, [el("tr", {}, ["Kind", "Tracker", "Clover"].map((h, i) => el("th", { style: `padding:6px 6px;text-align:${i ? "right" : "left"};color:var(--sub);font-weight:600;font-size:12px`, text: h })))])]), tb = el("tbody"); table.appendChild(tb);
    const row = (label, t, c, o) => { o = o || {}; const dn = c ? c.n - t.n : null, da = c ? Math.round((c.a - t.a) * 100) / 100 : null, bad = c && (dn !== 0 || nz(da));
      const sg = (n) => (n > 0 ? "+" : n < 0 ? "\u2212" : ""), parts = []; if (c && dn) parts.push(`${sg(dn)}${Math.abs(dn)} payment${Math.abs(dn) === 1 ? "" : "s"}`); if (c && nz(da)) parts.push(`${sg(da)}${money(Math.abs(da))}`);
      const diffTxt = !c ? "\u2014" : !bad ? "same" : parts.join(" \u00B7 ");
      const dcol = !c ? "var(--sub)" : bad ? (o.soft ? "var(--warn)" : "var(--red)") : "var(--green)";
      tb.appendChild(el("tr", { "data-cat": o.key, style: `border-top:0.5px solid var(--border);${o.bold ? "font-weight:700;" : ""}` }, [el("td", { style: "padding:7px 6px 1px 0", text: label }), el("td", { style: "padding:7px 6px 1px;text-align:right;white-space:nowrap", text: t ? cellT(t.n, t.a) : "\u2014" }), el("td", { style: "padding:7px 0 1px 6px;text-align:right;white-space:nowrap", text: c ? cellT(c.n, c.a) : "\u2014" })]));
      tb.appendChild(el("tr", { "data-cat-diff": o.key }, [el("td", { colspan: "3", style: `padding:0 0 6px;text-align:right;font-size:12.5px;color:${dcol}`, text: !c ? "" : (bad ? "Clover vs tracker: " : "") + diffTxt })])); };
    const tCardN = trk.cardCount, tCardA = trk.cardAmount, tCashN = trk.cashCount, tCashA = trk.cashAmount;
    row("Card payments", { n: tCardN, a: tCardA }, clv && { n: clv.cardCount, a: clv.cardAmount }, { key: "card" });
    if (clv && (clv.refundCount || clv.refundAmount)) row("Card refunds", { n: 0, a: 0 }, { n: clv.refundCount, a: -clv.refundAmount }, { key: "refunds", soft: true });
    row("Cash payments", { n: tCashN, a: tCashA }, clv && { n: clv.cashCount, a: clv.cashAmount }, { key: "cash", soft: true });
    if (clv && (clv.otherCount || clv.otherAmount)) row("Other (checks, gift cards)", { n: 0, a: 0 }, { n: clv.otherCount, a: clv.otherAmount }, { key: "other", soft: true });
    row("Total taken", { n: tCardN + tCashN, a: Math.round((tCardA + tCashA) * 100) / 100 }, clv && { n: clv.cardCount + clv.cashCount + clv.otherCount, a: Math.round((clv.cardAmount - clv.refundAmount + clv.cashAmount + clv.otherAmount) * 100) / 100 }, { key: "total", bold: true });
    wrap.appendChild(table); box.appendChild(wrap);
    if (clv) box.appendChild(el("div", { class: "muted", style: "font-size:12px;margin-top:6px;line-height:1.45", text: `Card tips on Clover: ${money(clv.tips)}${trk.tips != null ? ` \u00B7 tips the tracker has logged: ${money(trk.tips)} (it doesn't record how a tip was paid, so cash tips explain a gap)` : ""}.` }));
    box.appendChild(el("div", { class: "muted", style: "font-size:12px;margin-top:4px;line-height:1.45", text: note || "Clover only knows the cash that staff ring up on it. If cash isn't rung up on Clover, its cash row will be empty and that's expected (shown in amber, not red)." }));
    return box;
  }
  async function load() {
    out.innerHTML = ""; detail.innerHTML = ""; out.appendChild(el("div", { class: "muted", text: "Loading (asking Clover for the days we haven't saved yet)..." }));
    try { data = await api(`/api/owner/money-range?from=${from}&to=${to}`); } catch (e) { out.innerHTML = ""; out.appendChild(el("div", { style: "color:var(--red)", text: e.message })); return; }
    draw();
  }
  function groupRows(rows) {
    if (group === "day") return rows.map((r) => ({ ...r, key: r.date, label: dayName(r.date), days: [r.date] }));
    const map = new Map();
    rows.forEach((r) => { const k = group === "week" ? monday(r.date) : r.date.slice(0, 7); if (!map.has(k)) map.set(k, { key: k, label: group === "week" ? `${dayName(k)} \u2013 ${dayName(add(k, 6)).replace(/^\w+, /, "")}` : new Date(k + "-15T12:00:00Z").toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }), days: [], trackerCard: 0, cloverNet: null, trackerWithClover: 0, cashIn: 0, cashOut: 0, cardSpend: 0, deposits: 0 });
      const g = map.get(k); g.days.push(r.date); ["trackerCard", "cashIn", "cashOut", "cardSpend", "deposits"].forEach((f) => { g[f] += r[f] || 0; }); if (r.cloverNet != null) { g.cloverNet = (g.cloverNet || 0) + r.cloverNet; g.trackerWithClover += r.trackerCard; } });
    return [...map.values()].map((g) => ({ ...g, diff: g.cloverNet == null ? null : Math.round((g.cloverNet - g.trackerWithClover) * 100) / 100 }));
  }
  function draw() {
    out.innerHTML = ""; if (!data) return; const t = data.totals;
    if (data.fake) out.appendChild(el("div", { style: "font-size:12px;margin-bottom:8px;color:var(--warn)", text: "TEST SITE: Clover is pretend here. It copies the tracker's card jobs and adds an extra $60 payment today so a mismatch can be seen." }));
    if (!data.cloverConfigured) out.appendChild(el("div", { class: "card", style: "margin:0 0 10px;font-size:13px", text: "Clover isn't connected for this shop yet. Cash & Expenses \u2192 Card check \u2192 Connect. The tracker's own numbers are shown below." }));
    if (data.cloverError) out.appendChild(el("div", { style: "color:var(--red);font-size:13px;margin-bottom:8px", "data-part": "mdash-error", text: data.cloverError }));
    if (data.cloverConfigured && data.cloverMissingDays && !data.cloverError) out.appendChild(el("div", { class: "muted", style: "font-size:12px;margin-bottom:8px", text: `${data.cloverMissingDays} day${data.cloverMissingDays === 1 ? "" : "s"} have no Clover numbers${data.olderThanClover ? ` (${data.olderThanClover} are older than Clover keeps; they fill in from now on as days are saved)` : ""}.` }));
    const off = Math.abs(t.diff) > 1;
    out.appendChild(el("div", { "data-part": "mdash-tiles", style: "display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px" }, [
      tile("Clover card (net)", usd(data.cloverConfigured ? t.cloverNet : null), "var(--cyan)"), tile("Tracker card", usd(t.trackerCard), "var(--cyan)"),
      tile("Difference", data.cloverConfigured ? signed(t.diff) : "\u2014", data.cloverConfigured ? (off ? "var(--red)" : "var(--green)") : "", "Clover minus tracker"),
      tile("Cash taken in", usd(t.cashIn), "var(--green)"), tile("Cash spent", usd(t.cashOut), "var(--warn)", `+ ${usd(t.cardSpend)} on cards`), tile("Deposited (TD)", usd(t.deposits), "")]));
    { const k = data.category, c = data.cloverConfigured ? k.clover : null; out.appendChild(categoryCard(k.tracker, c, k.excludedDays && data.cloverConfigured ? `Covers the ${k.days} day${k.days === 1 ? "" : "s"} that have Clover numbers (${k.excludedDays} left out so both sides cover the same days). Clover only knows the cash that staff ring up on it. If cash isn't rung up there, its cash row stays empty and that's expected.` : "")); }
    const gr = groupRows(data.rows), wrap = el("div", { style: "overflow-x:auto;border:0.5px solid var(--border);border-radius:12px" });
    const th = (x, right) => el("th", { style: `padding:8px 10px;font-size:12px;text-align:${right ? "right" : "left"};white-space:nowrap;color:var(--sub);font-weight:600`, text: x }), td = (x, o) => el("td", { style: `padding:9px 10px;font-size:13.5px;white-space:nowrap;text-align:${o && o.left ? "left" : "right"};${o && o.color ? "color:" + o.color + ";" : ""}${o && o.bold ? "font-weight:600;" : ""}`, text: x });
    const table = el("table", { "data-part": "mdash-table", style: "border-collapse:collapse;width:100%;min-width:620px" }, [el("thead", {}, [el("tr", {}, [th("Day"), th("Clover card", 1), th("Tracker card", 1), th("Diff", 1), th("Cash in", 1), th("Spent (cash)", 1), th("Deposited", 1)])])]);
    const tb = el("tbody"); table.appendChild(tb);
    gr.slice().reverse().forEach((r) => { const bad = r.diff != null && Math.abs(r.diff) > 1;
      const tr = el("tr", { "data-row": r.key, "data-bad": bad ? "1" : "0", style: `border-top:0.5px solid var(--border);${group === "day" ? "cursor:pointer;" : ""}`, ...(group === "day" ? { onclick: () => openDay(r.key) } : {}) }, [td(r.label, { left: true, bold: true }), td(usd(r.cloverNet)), td(usd(r.trackerCard)), td(signed(r.diff), { color: r.diff == null ? "var(--sub)" : bad ? "var(--red)" : "var(--green)", bold: bad }), td(usd(r.cashIn)), td(usd(r.cashOut)), td(usd(r.deposits))]); tb.appendChild(tr); });
    wrap.appendChild(table); out.appendChild(wrap);
    if (group === "day") out.appendChild(el("div", { class: "muted", style: "font-size:12px;margin:6px 2px 0", text: "Tap a day to see its payments lined up with Clover." }));
    // cash and the bank
    const change = Math.round((t.cashIn - t.cashOut - t.deposits) * 100) / 100;
    out.appendChild(el("div", { class: "card", "data-part": "mdash-bank", style: "margin:12px 0 0" }, [el("div", { style: "font-weight:600;margin-bottom:4px", text: "Cash and the bank (TD)" }),
      el("div", { style: "font-size:13.5px;line-height:1.5", text: `Cash taken in ${usd(t.cashIn)} \u2212 cash spent ${usd(t.cashOut)} \u2212 deposited ${usd(t.deposits)} = ${signed(change)} for this range.` }),
      el("div", { class: "muted", style: "font-size:12.5px;margin-top:3px", text: `Cash the tracker says should be in the drawer right now (all time): ${usd(data.drawerNow)}.` }),
      ...(data.deposits.length ? [el("div", { style: "font-size:13px;font-weight:600;margin-top:10px", text: `${data.deposits.length} deposit${data.deposits.length === 1 ? "" : "s"} in this range` }), ...data.deposits.map((d) => el("div", { "data-part": "mdash-deposit", style: "display:flex;justify-content:space-between;gap:8px;font-size:13px;padding:4px 0;border-top:0.5px solid var(--border)" }, [el("div", { style: "min-width:0" }, [el("div", { text: `${new Date(d.at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" })} \u00B7 ${d.by || "someone"}${d.hasSlip ? "" : " \u00B7 no slip photo"}` }), d.flagged ? el("div", { style: "color:var(--red);font-size:12px", text: "Flagged: " + (d.flagReason || "check it") }) : null]), el("div", { style: "font-weight:600", text: money(d.amount) })]))] : [el("div", { class: "muted", style: "font-size:12.5px;margin-top:8px", text: "No bank deposits in this range." })])]));
  }
  async function openDay(date) {
    detail.innerHTML = ""; const box = el("div", { class: "card", "data-part": "mdash-day", style: "margin:12px 0 0" }); detail.appendChild(box); box.appendChild(el("div", { class: "muted", text: "Loading " + dayName(date) + "..." })); box.scrollIntoView({ behavior: "smooth", block: "nearest" });
    let d; try { d = await api("/api/owner/clover/check?date=" + date); } catch (e) { d = { configured: true, error: e.message }; }
    let pay = d.payments; if (!pay) { try { pay = (await api("/api/owner/payments?date=" + date)).rows; } catch (e) { pay = []; } }
    box.innerHTML = ""; box.appendChild(el("div", { style: "font-weight:700;font-size:16px;margin-bottom:6px", text: dayName(date) }));
    if (d.error) box.appendChild(el("div", { style: "color:var(--red);font-size:13px;margin-bottom:6px", text: "Clover: " + d.error }));
    const line = (left, right, color, sub) => el("div", { style: "display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-top:0.5px solid var(--border);font-size:13.5px" }, [el("div", { style: "min-width:0" }, [el("div", { text: left }), sub ? el("div", { class: "muted", style: "font-size:12px", text: sub }) : null]), el("div", { style: `font-weight:600;white-space:nowrap${color ? ";color:" + color : ""}`, text: right })]);
    const section = (title, color, items, empty) => { box.appendChild(el("div", { style: `font-weight:600;margin:12px 0 2px;color:${color}`, text: title })); if (!items.length) box.appendChild(el("div", { class: "muted", style: "font-size:12.5px", text: empty })); items.forEach((i) => box.appendChild(i)); };
    if (d.configured && d.match) {
      const m = d.match, bad = !d.matches;
      box.appendChild(el("div", { "data-part": "day-verdict", style: `padding:8px 11px;border-radius:10px;font-weight:600;font-size:14px;border:0.5px solid ${bad ? "var(--red)" : "var(--green)"};color:${bad ? "var(--red)" : "var(--green)"}`, text: bad ? `Clover ${money(d.clover.net)} vs tracker ${money(d.tracker.cardTotal)}: ${d.diff > 0 ? money(d.diff) + " more" : money(-d.diff) + " less"} on Clover` : `Matches: ${money(d.clover.net)}` }));
        { const card = pay.filter((r) => r.method === "card"), cash = pay.filter((r) => r.method === "cash"), sum = (l) => Math.round(l.reduce((t, r) => t + r.amount, 0) * 100) / 100, c = d.clover;
        box.appendChild(categoryCard({ cardCount: card.length, cardAmount: sum(card), cashCount: cash.length, cashAmount: sum(cash) }, { cardCount: c.cardCount, cardAmount: c.cardSales, refundCount: c.refundCount, refundAmount: c.refunds, cashCount: c.cashCount, cashAmount: c.cashRung, tips: c.cardTips, otherCount: c.otherCount, otherAmount: c.otherRung }, "")); }
    section(`Clover payments with no card job (${m.cloverOnly.length})`, m.cloverOnly.length ? "var(--red)" : "var(--green)", m.cloverOnly.map((c) => line(`${clockMs(c.at)} \u00B7 Clover card payment`, money(c.amount), "var(--red)", c.tip ? `tip ${money(c.tip)} not included` : "")), "None. Every Clover card payment has a job.");
      section(`Jobs marked card with no Clover payment (${m.trackerOnly.length})`, m.trackerOnly.length ? "var(--red)" : "var(--green)", m.trackerOnly.map((r) => line(`${r.car || "Job"}${r.customer ? " \u00B7 " + r.customer : ""}`, money(r.amount), "var(--red)", [`marked paid ${r.at ? clock(r.at) : "(time not recorded)"}${r.by ? " by " + r.by : ""}`, bookedNote(r)].filter(Boolean).join(" \u00B7 "))), "None. Every card job has a Clover payment.");
      section(`Matched (${m.matched.length})`, "var(--sub)", m.matched.map((x) => line(`${x.job.car || "Job"}${x.job.customer ? " \u00B7 " + x.job.customer : ""}`, money(x.clover.amount), x.close ? "var(--warn)" : "", `Clover ${clockMs(x.clover.at)}${x.minutesApart != null ? ` \u00B7 marked paid ${clock(x.job.at)}${x.job.by ? " by " + x.job.by : ""} (${x.minutesApart} min apart)` : " \u00B7 marked paid before times were kept"}${x.close ? ` \u00B7 amount differs by ${money(Math.abs(x.amountDiff))}` : ""}${bookedNote(x.job) ? " \u00B7 " + bookedNote(x.job) : ""}`)), "Nothing matched yet.");
    }
    section(`Everything the tracker has paid that day (${pay.length})`, "var(--sub)", pay.map((r) => line(`${r.at ? clock(r.at) : "no time"} \u00B7 ${r.method === "card" ? "Card" : "Cash"} \u00B7 ${r.car || "Job"}`, money(r.amount), "", [r.customer, r.by ? "marked by " + r.by : "", bookedNote(r)].filter(Boolean).join(" \u00B7 "))), "No paid jobs that day.");
  }
  load();
}

// Card check: Clover's card total for one day next to the tracker's, plus the (collapsed) connection form. Numbers only; Clover has no customer names. Owner only.
function cloverCard() {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const card = el("div", { class: "card", "data-part": "clover-card", style: "margin:0 0 12px" }), result = el("div", { "data-part": "clover-result", style: "margin-top:10px" }), setup = el("div", { style: "display:none;margin-top:10px" });
  const dateIn = el("input", { type: "date", value: today, max: today, "data-field": "clover-date", style: "min-height:40px;font-size:15px" });
  const row = (label, value, note, color) => el("div", { style: "display:flex;justify-content:space-between;gap:10px;padding:5px 0;border-bottom:0.5px solid var(--border);font-size:14px" }, [el("div", { style: "min-width:0" }, [el("div", { text: label }), note ? el("div", { class: "muted", style: "font-size:11.5px", text: note }) : null]), el("div", { style: `font-weight:600;white-space:nowrap${color ? ";color:" + color : ""}`, text: value })]);
  async function check() {
    result.innerHTML = ""; result.appendChild(el("div", { class: "muted", text: "Asking Clover..." }));
    let d; try { d = await api("/api/owner/clover/check?date=" + encodeURIComponent(dateIn.value || today)); } catch (e) { result.innerHTML = ""; result.appendChild(el("div", { style: "color:var(--red);font-size:13px", "data-part": "clover-error", text: e.message })); return; }
    result.innerHTML = "";
    if (!d.configured) { result.appendChild(el("div", { class: "muted", style: "font-size:13px", text: "Not connected yet. Tap Connect below and add this shop's Clover merchant ID and read-only token." })); return; }
    const c = d.clover, t = d.tracker, off = !d.matches;
    result.appendChild(el("div", { "data-part": "clover-verdict", style: `padding:9px 12px;border-radius:10px;margin-bottom:8px;font-weight:600;font-size:14px;border:0.5px solid ${off ? "var(--red)" : "var(--green)"};color:${off ? "var(--red)" : "var(--green)"}`, text: off ? `Doesn't match: Clover is ${d.diff > 0 ? money(d.diff) + " MORE" : money(-d.diff) + " LESS"} than the tracker` : "Matches (within $1)" }));
    result.appendChild(row("Clover card sales", money(c.cardSales), `${c.cardCount} payment${c.cardCount === 1 ? "" : "s"}, tips not included`));
    if (c.refunds) result.appendChild(row("Clover refunds", "\u2212" + money(c.refunds), `${c.refundCount} refund${c.refundCount === 1 ? "" : "s"}`));
    result.appendChild(row("Clover total", money(c.net), "", "var(--cyan)"));
    result.appendChild(row("Tracker card total", money(t.cardTotal), `${t.jobs} job${t.jobs === 1 ? "" : "s"} paid by card that day (what was paid at the shop, after any deposit)`, "var(--cyan)"));
    if (c.cardTips) result.appendChild(row("Tips on Clover cards", money(c.cardTips), "For information, not compared"));
    if (c.cashCount) result.appendChild(row("Cash rung on Clover", money(c.cashRung), `${c.cashCount} payment${c.cashCount === 1 ? "" : "s"}, not compared`));
    if (c.otherCount) result.appendChild(row("Other Clover tenders", money(c.otherRung), "Checks, gift cards and the like, not compared"));
    if (off && t.depositsOnThoseJobs) result.appendChild(el("div", { class: "muted", style: "font-size:12px;margin-top:8px;line-height:1.45", text: `Those card jobs had ${money(t.depositsOnThoseJobs)} in deposits. If deposits are also taken on Clover that day, the gap should be about that.` }));
    if (d.fake) result.appendChild(el("div", { style: "font-size:12px;margin-top:8px;color:var(--warn)", text: "TEST SITE: this is pretend Clover data with an extra $60 payment added so you can see a mismatch." }));
  }
  const status = el("div", { style: "font-size:13px;min-height:18px;margin-top:6px" }), mid = el("input", { type: "text", "data-field": "clover-mid", placeholder: "13 letters and numbers", autocapitalize: "characters", style: "width:100%;box-sizing:border-box;min-height:44px;font-size:16px" }), tok = el("input", { type: "password", "data-field": "clover-token", placeholder: "Paste the token here", autocomplete: "off", style: "width:100%;box-sizing:border-box;min-height:44px;font-size:16px" });
  const tokNote = el("div", { class: "muted", style: "font-size:12px;margin:4px 0 10px" });
  async function loadCfg() {
    try { const c = await api("/api/owner/clover/config"); mid.value = c.merchantId || ""; tok.value = ""; tokNote.textContent = c.staging ? "Test site: pretend Clover, nothing is sent anywhere." : c.tokenSet ? `A token ending in \u2026${c.tokenTail} is saved. Leave this empty to keep it, or paste a new one to replace it.` : "No token saved yet."; } catch (e) { tokNote.textContent = e.message; }
  }
  const say = (m, bad) => { status.style.color = bad ? "var(--red)" : "var(--green)"; status.textContent = m; };
  setup.appendChild(el("div", { class: "muted", style: "font-size:12.5px;line-height:1.45;margin-bottom:8px", text: "In the Clover dashboard: Settings, View all settings, API tokens, Create new token. Tick Read on Payments only. The merchant ID is the 13 letters and numbers in the dashboard web address (not the 12-digit card processing MID)." }));
  setup.appendChild(el("div", { style: "font-size:13px;font-weight:600", text: "Clover merchant ID" })); setup.appendChild(mid);
  setup.appendChild(el("div", { style: "font-size:13px;font-weight:600;margin-top:10px", text: "Read-only token" })); setup.appendChild(tok); setup.appendChild(tokNote);
  setup.appendChild(el("div", { style: "display:flex;gap:8px;flex-wrap:wrap" }, [
    el("button", { class: "primary", "data-act": "clover-save", text: "Save and test", style: "min-height:44px", onclick: async (ev) => { const b = ev.currentTarget; b.disabled = true; say("Saving...", false); status.style.color = "var(--sub)"; try { await api("/api/owner/clover/config", { method: "PUT", body: JSON.stringify({ merchantId: mid.value, token: tok.value }) }); say("Saved. Testing with Clover...", false); status.style.color = "var(--sub)"; await api("/api/owner/clover/test", { method: "POST", body: "{}" }); say("Connected. Clover accepted the token.", false); await loadCfg(); check(); } catch (e) { say(e.message, true); } b.disabled = false; } }),
    el("button", { class: "ghost", "data-act": "clover-remove", text: "Remove token", style: "min-height:44px", onclick: async () => { if (!confirm("Remove the saved Clover token for this shop?")) return; try { await api("/api/owner/clover/config", { method: "PUT", body: JSON.stringify({ clearToken: true }) }); say("Token removed.", false); await loadCfg(); } catch (e) { say(e.message, true); } } })]));
  setup.appendChild(status);
  card.appendChild(el("div", { class: "row", style: "justify-content:space-between;gap:8px;align-items:center" }, [el("div", { style: "font-size:15px;font-weight:600", text: "Card check (Clover)" }), el("button", { class: "ghost", "data-act": "clover-connect", style: "font-size:13px;min-height:34px", text: "Connect", onclick: () => { const open = setup.style.display === "none"; setup.style.display = open ? "" : "none"; if (open) loadCfg(); } })]));
  card.appendChild(el("div", { class: "muted", style: "font-size:12.5px;margin:2px 0 8px;line-height:1.4", text: "Does Clover's card total for a day match the tracker's? Numbers only (Clover has no customer names)." }));
  card.appendChild(el("div", { style: "display:flex;gap:8px;align-items:center;flex-wrap:wrap" }, [dateIn, el("button", { class: "primary", "data-act": "clover-check", style: "min-height:40px", text: "Check", onclick: check })]));
  card.appendChild(result); card.appendChild(setup); check();
  return card;
}
async function renderOwnerCash(content) {
  let view = "spending", showWhy = false, showForm = false, data = null, firstDraw = true;
  const open = new Set(), body = el("div");
  const picker = renderPeriodPicker((params) => load(params), "month");
  const signed = (n) => (n < 0 ? "\u2212" + money(-n) : money(n));
  async function load(params) {
    const p = params || picker.getParams();
    data = await api(`/api/owner/cash-entries?${new URLSearchParams(p).toString()}`);
    data.audit = await api("/api/owner/cash-audit");
    draw();
  }
  const reload = () => load();
  const run = (fn) => async () => { try { await fn(); await reload(); } catch (e) { if (e && e.message) alert(e.message); } };
  const chip = (text, color) => el("span", { class: "rchip", style: color ? `color:${color};border-color:${color}` : "", text });
  function categorySelect(e) {
    const sel = el("select", { "aria-label": "Category", "data-field": "category", style: "max-width:175px;min-height:34px;padding:4px 8px;font-size:12.5px" }, CASH_CHOICES.map((c) => el("option", { value: c, text: c })));
    sel.value = CASH_CHOICES.includes(e.categoryLabel) ? e.categoryLabel : "Other";
    sel.addEventListener("change", run(() => api(`/api/manager/cash-entries/${e.id}`, { method: "PATCH", body: JSON.stringify({ category: sel.value }) })));
    return sel;
  }
  function entryRow(e, o) {
    o = o || {};
    const [tl, tc] = CASH_TYPE[e.type] || ["", ""];
    const controls = [];
    if ((e.type === "cashOut" || e.type === "cardExpense") && !e.autoFromJob) controls.push(categorySelect(e));
    if (e.type === "bankDeposit") controls.push(el("button", { class: "ghost", "data-act": "notcash", style: `font-size:12px;padding:5px 11px;min-height:34px;${e.notCash ? "color:var(--warn);border-color:var(--warn)" : ""}`, text: e.notCash ? "Not drawer cash \u2713" : "Mark as not drawer cash",
      onclick: run(() => api(`/api/manager/cash-entries/${e.id}`, { method: "PATCH", body: JSON.stringify({ notCash: !e.notCash }) })) }));
    if (e.suggestion && o.suggest) controls.push(el("button", { class: "primary", "data-act": "accept", title: `Matched "${e.suggestion.word}"`, style: "font-size:12.5px;padding:5px 12px;min-height:34px", text: `Use ${e.suggestion.category}`, onclick: run(() => api(`/api/manager/cash-entries/${e.id}`, { method: "PATCH", body: JSON.stringify({ category: e.suggestion.category }) })) }));
    if (e.receiptPhoto) controls.push(el("button", { class: "ghost", style: "font-size:11.5px;padding:4px 9px;min-height:30px", text: "Receipt", onclick: () => showImageModal(`/api/photos/${e.receiptPhoto}`, "Receipt") }));
    controls.push(el("button", { class: "icon-danger", style: "font-size:11.5px;padding:4px 9px", text: "Delete", onclick: run(async () => { if (!confirm(`Delete this ${money(e.amount)} entry (${e.note || tl})?`)) throw new Error(""); await api(`/api/manager/cash-entries/${e.id}`, { method: "DELETE" }); }) }));
    return el("div", { class: "crow", "data-part": "entry", "data-type": e.type }, [
      el("div", { style: "min-width:0;flex:1" }, [
        el("div", { style: "font-size:14px;line-height:1.3;overflow-wrap:anywhere", text: e.note || "(no description)" }),
        el("div", { class: "muted", style: "font-size:11.5px", text: `${o.noDate ? "" : cashDayLabel(cashDay(e.timestamp)) + " \u00B7 "}${cashTime(e.timestamp)} \u00B7 ${e.enteredByName || ""}${e.autoFromJob ? " \u00B7 from Job Status" : ""}${e.isOnline ? " \u00B7 online" : ""}${o.showType ? " \u00B7 " + tl : ""}` }),
        el("div", { style: "display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:6px" }, controls),
      ]),
      el("div", { class: "mono", style: `font-size:19px;font-weight:700;white-space:nowrap;color:${e.type === "bankDeposit" && e.notCash ? "var(--muted)" : e.type === "cashIn" ? "var(--green)" : "var(--text)"}`, text: money(e.amount) }),
    ]);
  }
  function group(id, title, sub, total, rows, opts) {
    opts = opts || {};
    const key = view + ":" + id, isOpen = open.has(key);
    const head = el("button", { class: "cgroup-head", "data-part": "group-head", "aria-expanded": String(isOpen), onclick: () => { isOpen ? open.delete(key) : open.add(key); draw(); } }, [
      el("span", { class: "cg-caret", text: isOpen ? "\u25BE" : "\u25B8" }),
      el("span", { class: "cg-main" }, [el("span", { class: "cg-title", text: title }), el("span", { class: "cg-sub", text: sub }), opts.flag ? chip(opts.flag, "var(--warn)") : null]),
      el("span", { class: "mono cg-total", text: money(total) }),
    ]);
    const kids = [head];
    if (opts.pct !== undefined) kids.push(el("div", { class: "cbar" }, [el("div", { style: `width:${Math.max(2, Math.min(100, opts.pct))}%` })]));
    if (isOpen) kids.push(el("div", { class: "cgroup-body" }, rows()));
    return el("div", { class: "cgroup", "data-part": "group", "data-id": id }, kids);
  }
  function draw() {
    clearHeightLocked(body);
    const d = data, entries = d.entries;
    const spent = d.totalCashOut + d.totalCardExpense;
    if (firstDraw) { firstDraw = false; open.add("spending:__needs"); }
    body.appendChild(el("div", { class: "metric-grid", "data-part": "tiles" }, [
      el("div", { class: "metric" }, [el("div", { class: "metric-label", text: "Cash from customers" }), el("div", { class: "metric-value mono", style: "color:var(--green)", text: money(d.totalCashIn) })]),
      el("div", { class: "metric" }, [el("div", { class: "metric-label", text: "Spent (cash + card)" }), el("div", { class: "metric-value mono", style: "color:var(--red)", text: money(spent) }), el("div", { class: "muted", style: "font-size:11.5px", text: `Cash ${money(d.totalCashOut)} \u00B7 Card ${money(d.totalCardExpense)}` })]),
      el("div", { class: "metric" }, [el("div", { class: "metric-label", text: "Deposited to the bank" }), el("div", { class: "metric-value mono", style: "color:var(--cyan)", text: money(d.totalBankDeposits) }), d.totalNotCashDeposits ? el("div", { class: "muted", style: "font-size:11.5px", text: `${money(d.totalNotCashDeposits)} not drawer cash` }) : null]),
      el("div", { class: "metric" }, [el("div", { class: "metric-label", text: "Cash in the drawer (all time)" }), el("div", { class: "metric-value mono", "data-part": "net", style: `color:${d.netCash >= 0 ? "var(--green)" : "var(--red)"}`, text: signed(d.netCash) })]),
    ]));
    if (d.netCash < 0) body.appendChild(el("div", { class: "cwarn", "data-part": "negative" }, [el("span", { text: `The drawer shows ${signed(d.netCash)}: more has been deposited or paid out than the cash that came in.` }), el("button", { class: "ghost", "data-act": "why", style: "font-size:12.5px;padding:5px 12px;min-height:34px", text: showWhy ? "Hide" : "Why?", onclick: () => { showWhy = !showWhy; draw(); } })]));
    else body.appendChild(el("div", { style: "margin:-4px 0 10px" }, [el("button", { class: "ghost", "data-act": "why", style: "font-size:12px;padding:4px 11px;min-height:32px", text: showWhy ? "Hide how it adds up" : "How cash in the drawer adds up", onclick: () => { showWhy = !showWhy; draw(); } })]));
    if (showWhy) body.appendChild(whyCard());
    body.appendChild(el("div", { class: "seg2", role: "tablist", "aria-label": "View" }, [["spending", "Spending"], ["deposits", "Deposits"], ["cashin", "Cash in"], ["all", "Everything"]].map(([k, l]) => el("button", { class: "tab-btn" + (view === k ? " active" : ""), role: "tab", "data-view": k, "aria-selected": String(view === k), onclick: () => { view = k; draw(); }, text: l }))));
    if (d.entriesTruncated) body.appendChild(el("div", { class: "muted", style: "font-size:12px;margin-bottom:8px", text: "This period has more than 2,000 entries; showing the newest 2,000." }));
    if (!entries.length) body.appendChild(el("div", { class: "muted", style: "padding:10px 0", text: "Nothing logged in this period." }));
    else if (view === "spending") drawSpending(entries, spent); else if (view === "deposits") drawDeposits(entries); else if (view === "cashin") drawByDay(entries.filter((e) => e.type === "cashIn"), "Cash from customers, by day", false); else drawByDay(entries, "Everything, by day", true);
  }
  function whyCard() {
    const d = data, a = d.allTime, ratio = a.cashIn > 0 ? ((a.bankDeposits + a.cashOut) / a.cashIn) : 0;
    const line = (l, v, strong) => el("div", { class: "row", style: `font-size:13px;margin-bottom:4px;${strong ? "font-weight:600;border-top:0.5px solid var(--border);padding-top:6px;margin-top:6px" : ""}` }, [el("span", { text: l }), el("span", { class: "mono", text: v })]);
    const openingInput = el("input", { type: "number", step: "0.01", min: "0", placeholder: "0.00", value: d.openingBalance ? String(d.openingBalance) : "", style: "max-width:140px" }), openingNote = el("div", { style: "font-size:12px;margin-top:4px" });
    const kids = [
      el("div", { style: "font-weight:600;margin-bottom:6px", text: "How cash in the drawer adds up (all time, whatever period is on screen)" }),
      line("Opening balance (in the drawer before tracking started)", money(d.openingBalance)), line("+ All cash collected from customers", money(a.cashIn)), line("\u2212 All cash paid out", money(a.cashOut)), line("\u2212 All deposits counted as drawer cash", money(a.bankDeposits)), line("= Cash in the drawer", signed(d.netCash), true),
      a.notCashDeposits ? el("div", { class: "muted", style: "font-size:12.5px;margin-top:6px", text: `${money(a.notCashDeposits)} of deposits are marked "not drawer cash" and are left out.` }) : null,
    ];
    if (d.netCash < 0) kids.push(el("div", { class: "cexplain", "data-part": "explain", text: `Cash paid out and deposited (${money(a.cashOut + a.bankDeposits)}) is ${ratio.toFixed(1)} times the cash collected from customers (${money(a.cashIn)}). A drawer can't hand over more than it took in, so some of those deposits were probably money that never went through the drawer (card payouts, Zelle, checks), or were entered wrong. In the Deposits tab, mark those as "Not drawer cash" and this number fixes itself.` }));
    kids.push(el("div", { style: "display:flex;gap:8px;align-items:center;margin-top:12px;flex-wrap:wrap" }, [el("span", { class: "muted", style: "font-size:12px", text: "Opening balance $" }), openingInput, el("button", { class: "ghost", style: "font-size:12px", text: "Save opening balance", onclick: async () => { openingNote.textContent = ""; try { await api("/api/owner/cash-opening-balance", { method: "POST", body: JSON.stringify({ amount: openingInput.value === "" ? 0 : Number(openingInput.value) }) }); reload(); } catch (err) { openingNote.style.color = "var(--red)"; openingNote.textContent = err.message || "Couldn't save that."; } } })]), openingNote);
    const au = d.audit;
    if (au && au.deposits.overdrawnCount + au.duplicates.length + au.wrongDirection.length > 0) kids.push(renderCashAudit(au, reload));
    return el("div", { class: "card", "data-part": "why" }, kids);
  }
  function drawSpending(entries, spent) {
    const exp = entries.filter((e) => e.type === "cashOut" || e.type === "cardExpense");
    if (!exp.length) { body.appendChild(el("div", { class: "muted", style: "padding:10px 0", text: "No spending logged in this period." })); return; }
    const needs = exp.filter((e) => e.categoryLabel === "Other"), withSug = needs.filter((e) => e.suggestion);
    if (needs.length) {
      const total = needs.reduce((t, e) => t + e.amount, 0);
      const acceptAll = withSug.length ? el("button", { class: "primary", "data-act": "accept-all", style: "margin:2px 0 8px;font-size:13.5px;padding:8px 16px;min-height:40px", text: `Accept all ${withSug.length} suggestion${withSug.length === 1 ? "" : "s"}`, onclick: run(async () => { if (!confirm(`Move ${withSug.length} entries to the categories suggested for them? You can still change any of them after.`)) throw new Error(""); await api("/api/owner/cash-entries/recategorize", { method: "POST", body: JSON.stringify({ items: withSug.map((e) => ({ id: e.id, category: e.suggestion.category })) }) }); }) }) : null;
      body.appendChild(el("div", { class: "cneeds", "data-part": "needs-sorting" }, [
        group("__needs", `Needs sorting (${needs.length})`, `${money(total)} filed as Other${withSug.length ? " \u00B7 " + withSug.length + " have a suggestion" : ""}`, total, () => [acceptAll, ...needs.map((e) => entryRow(e, { suggest: true, showType: true }))].filter(Boolean)),
      ]));
    }
    const cats = {};
    exp.filter((e) => e.categoryLabel !== "Other").forEach((e) => { (cats[e.categoryLabel] = cats[e.categoryLabel] || []).push(e); });
    Object.entries(cats).map(([c, list]) => [c, list, list.reduce((t, e) => t + e.amount, 0)]).sort((a, b) => b[2] - a[2]).forEach(([c, list, total]) =>
      body.appendChild(group(c, c, `${list.length} entr${list.length === 1 ? "y" : "ies"} \u00B7 ${Math.round((total / spent) * 100)}%`, total, () => list.map((e) => entryRow(e, { showType: true })), { pct: (total / spent) * 100 })));
  }
  function drawDeposits(entries) {
    const dep = entries.filter((e) => e.type === "bankDeposit");
    if (!dep.length) { body.appendChild(el("div", { class: "muted", style: "padding:10px 0", text: "No bank deposits in this period." })); return; }
    const counted = dep.filter((e) => !e.notCash).reduce((t, e) => t + e.amount, 0), not = dep.filter((e) => e.notCash).reduce((t, e) => t + e.amount, 0);
    body.appendChild(el("div", { class: "card", "data-part": "deposit-help" }, [el("div", { style: "font-weight:500", text: `${dep.length} deposit${dep.length === 1 ? "" : "s"} \u00B7 ${money(counted)} counted as drawer cash${not ? " \u00B7 " + money(not) + " not" : ""}` }), el("div", { class: "muted", style: "font-size:12.5px;margin-top:4px", text: "Only cash that was in the drawer should come out of it. Card payouts, Zelle and checks go straight to the bank, so mark those \"Not drawer cash\". A day is flagged when more was deposited than cash was collected that day." })]));
    const cashByDay = {}; entries.filter((e) => e.type === "cashIn").forEach((e) => { const k = cashDay(e.timestamp); cashByDay[k] = (cashByDay[k] || 0) + e.amount; });
    const days = {}; dep.forEach((e) => { (days[cashDay(e.timestamp)] = days[cashDay(e.timestamp)] || []).push(e); });
    Object.keys(days).sort().reverse().forEach((k) => {
      const list = days[k], total = list.reduce((t, e) => t + e.amount, 0), drawer = list.filter((e) => !e.notCash).reduce((t, e) => t + e.amount, 0), cash = cashByDay[k] || 0;
      body.appendChild(group(k, cashDayLabel(k), `${list.length} deposit${list.length === 1 ? "" : "s"} \u00B7 ${money(cash)} cash collected`, total, () => list.map((e) => entryRow(e, { noDate: true })), { flag: drawer > cash + 0.005 ? "More than the cash collected" : null }));
    });
  }
  function drawByDay(list, title, showType) {
    if (!list.length) { body.appendChild(el("div", { class: "muted", style: "padding:10px 0", text: "Nothing in this period." })); return; }
    const days = {}; list.forEach((e) => { (days[cashDay(e.timestamp)] = days[cashDay(e.timestamp)] || []).push(e); });
    Object.keys(days).sort().reverse().forEach((k) => { const l = days[k]; body.appendChild(group(k, cashDayLabel(k), `${l.length} entr${l.length === 1 ? "y" : "ies"}`, l.reduce((t, e) => t + e.amount, 0), () => l.map((e) => entryRow(e, { noDate: true, showType })))); });
  }
  const formWrap = el("div", { style: "display:none" }, [renderCashEntryForm(reload)]);
  const addBtn = el("button", { class: "primary", "data-act": "add-entry", text: "+ Add an entry", onclick: () => { showForm = !showForm; formWrap.style.display = showForm ? "block" : "none"; addBtn.textContent = showForm ? "Close" : "+ Add an entry"; } });
  content.appendChild(el("div", { class: "row", style: "margin-bottom:10px" }, [el("div", { class: "muted", style: "font-size:13px", text: "Sort what was spent, and see where the cash went." }), addBtn]));
  content.appendChild(cloverCard()); content.appendChild(formWrap); content.appendChild(picker.el); content.appendChild(body);
  await load();
}

async function renderEditHistory(content) {
  // Every change made through the app or pulled in from GHL: who, when, and from what to what. Pick a day, narrow it to titles, prices (or just price DROPS, a customer being sold down), or one person.
  const body = el("div"), chipsBox = el("div", { style: "display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px" }), sum = el("div", { "data-part": "eh-summary", style: "font-weight:600;margin:4px 0 8px" }), whoBox = el("div", { style: "margin-bottom:12px" });
  const state = { kind: "all", actor: "", all: false }, KINDS = [["all", "Everything"], ["title", "Titles"], ["price", "Prices"], ["pricedown", "Price went down"], ["service", "Service"], ["rep", "Sales rep"], ["status", "Status"]];
  const nav = renderDayNav(() => { state.all = false; state.actor = ""; load(); });
  const dayName = (ymd) => new Date(ymd + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
  const num = (v) => { const n = parseFloat(String(v === null || v === undefined ? "" : v).replace(/[^0-9.\-]/g, "")); return Number.isFinite(n) ? n : null; };
  async function load() {
    const day = state.all ? "" : nav.getParams().date;
    let r; try { r = await api(`/api/owner/audit-log?kind=${state.kind}${day ? "&day=" + day : ""}${state.actor ? "&actor=" + encodeURIComponent(state.actor) : ""}`); } catch (e) { body.innerHTML = ""; body.appendChild(el("div", { class: "muted", text: e.message || "Couldn't load the edits." })); return; }
    clearHeightLocked(body); chipsBox.innerHTML = ""; whoBox.innerHTML = "";
    KINDS.forEach(([k, label]) => chipsBox.appendChild(el("button", { type: "button", class: state.kind === k ? "primary" : "ghost", "data-act": "eh-kind-" + k, "aria-pressed": String(state.kind === k), style: "min-height:40px;padding:0 14px", text: `${label}${k === "all" ? "" : " (" + (r.counts[k] || 0) + ")"}`, onclick: () => { state.kind = k; state.actor = ""; load(); } })));
    const allDays = el("button", { type: "button", class: state.all ? "primary" : "ghost", "data-act": "eh-all-days", style: "min-height:40px;padding:0 14px;margin-left:auto", text: state.all ? "Showing all days" : "Show all days", onclick: () => { state.all = !state.all; state.actor = ""; load(); } }); chipsBox.appendChild(allDays);
    const sel = el("select", { "data-field": "eh-actor", style: "width:100%" }); sel.appendChild(el("option", { value: "", text: "Everyone (" + r.actors.length + ")" })); r.actors.forEach((x) => sel.appendChild(el("option", { value: x, text: x }))); sel.value = state.actor; sel.addEventListener("change", () => { state.actor = sel.value; load(); }); whoBox.appendChild(sel);
    sum.textContent = state.all ? `The newest ${r.entries.length} edits, across all days` : `${dayName(day)} \u00B7 ${r.counts.all} edit${r.counts.all === 1 ? "" : "s"}${r.counts.all ? ` (${r.counts.title} title${r.counts.title === 1 ? "" : "s"}, ${r.counts.price} price${r.counts.price === 1 ? "" : "s"}${r.counts.pricedown ? `, ${r.counts.pricedown} price drop${r.counts.pricedown === 1 ? "" : "s"}` : ""})` : ""}`;
    body.innerHTML = "";
    if (r.entries.length === 0) body.appendChild(el("div", { class: "muted", "data-part": "eh-empty", style: "padding:14px 0", text: state.all ? "No edits recorded yet." : `No ${state.kind === "all" ? "" : "matching "}edits on this day.${r.oldest ? " Edit History goes back to " + new Date(r.oldest).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" }) + "." : ""}` }));
    r.entries.forEach((e) => {
      const isPrice = e.kind === "price", o = num(e.oldValue), n = num(e.newValue), fromGhl = /GHL/i.test(e.actor) || /Auto-sync/i.test(e.actor), shown = (v) => (isPrice && num(v) !== null ? money(num(v)) : v === null || v === "" || v === undefined ? "(empty)" : String(v)), what = e.kind === "title" ? "Title" : e.field;
      body.appendChild(el("div", { class: "card", "data-part": "eh-row", "data-kind": e.kind, "data-down": String(!!e.down) }, [el("div", { class: "row" }, [
        el("div", { style: "min-width:0" }, [
          el("div", { style: "font-weight:500", text: e.car || "(unknown car)" }),
          el("div", { class: "muted", style: "font-size:12px", text: `${what} changed by ${e.actor}` }),
          el("div", { class: "muted", style: "font-size:11px", text: formatDateTime(e.timestamp) }),
          e.kind === "title" && fromGhl ? el("div", { class: "muted", style: "font-size:11px;margin-top:2px", text: "From GHL: it can't say who edited it there, only when the tracker saw the change." }) : null]),
        el("div", { style: isPrice ? "text-align:right;font-size:13px;flex:none;white-space:nowrap" : "text-align:right;font-size:13px;max-width:55%" }, [      // a dollar amount never breaks across lines; a long title does
          el("div", { class: "muted", style: `text-decoration:line-through;${isPrice ? "" : "word-break:break-word"}`, text: shown(e.oldValue) }),
          el("div", { style: `color:${e.down ? "var(--red)" : "var(--green)"};font-weight:600;${isPrice ? "" : "word-break:break-word"}`, text: shown(e.newValue) }),
          isPrice && o !== null && n !== null && o !== n ? el("div", { "data-part": "eh-delta", style: `font-size:12px;font-weight:700;color:${n < o ? "var(--red)" : "var(--green)"}`, text: `${n < o ? "\u2212" : "+"}${money(Math.abs(n - o))}` }) : null])])]));
    });
    if (r.truncated) body.appendChild(el("div", { class: "muted", style: "font-size:12px", text: `Showing the first ${r.entries.length} of ${r.total}.` }));
    if (r.keeps) body.appendChild(el("div", { class: "muted", style: "font-size:11px;margin-top:10px", text: `Edit History keeps the newest ${r.keeps.toLocaleString("en-US")} edits${r.oldest ? ", back to " + new Date(r.oldest).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" }) : ""}.` }));
  }
  content.appendChild(el("div", { class: "muted", style: "margin-bottom:12px", text: "Every change made through the app or pulled in from GHL, most recent first. Pick a day, then narrow it to titles, prices, or just prices that went down." }));
  content.appendChild(nav.el); content.appendChild(chipsBox); content.appendChild(whoBox); content.appendChild(sum); content.appendChild(body);
  await load();
}

async function renderCommissionAudit(content) {
  const body = el("div");
  const picker = renderPeriodPicker((params) => load(params), "payperiod", SALES_PAY_PERIOD_ANCHOR);

  // Repair tool for historical data imported before the closedAt fix existed.
  const repairStageId = el("input", { placeholder: "Booked stage ID (from Test 2 in Test Tool)", style: "max-width:280px" });
  const repairLog = el("div", { style: "margin-top:8px;max-height:180px;overflow-y:auto" });
  const repairStatus = el("div", { class: "muted", style: "font-size:11.5px;margin-top:6px" });
  async function loadRepairStatus() {
    const s = await api("/api/owner/ghl-repair-closedat-status");
    repairStatus.textContent = s.cursorSet ? `In progress — ${s.totalFixedSoFar} fixed so far.` : s.totalFixedSoFar > 0 ? `Done — ${s.totalFixedSoFar} total fixed.` : "Not started.";
  }
  let repairRunning = false;
  async function runRepair(stopBtn, startBtn) {
    repairRunning = true; stopBtn.style.display = "inline-block"; startBtn.disabled = true;
    while (repairRunning) {
      let r;
      try {
        r = await api("/api/owner/ghl-repair-closedat", { method: "POST", body: JSON.stringify({ stageId: repairStageId.value.trim(), dryRun: false, batchSize: 15 }) });
      } catch (e) { repairLog.appendChild(el("div", { style: "color:var(--red);font-size:12px", text: `Error: ${e.message} — stopped.` })); break; }
      repairLog.appendChild(el("div", { style: "font-size:12px", text: `Batch done — fixed ${r.fixed}, already correct ${r.alreadyCorrect}, no match ${r.noMatchingJob}, total fixed: ${r.totalFixedSoFar}` }));
      await loadRepairStatus();
      if (!r.hasMore) { repairLog.appendChild(el("div", { style: "color:var(--green);font-size:12px;font-weight:600", text: "✓ All done." })); break; }
      await new Promise((res) => setTimeout(res, 500));
    }
    repairRunning = false; stopBtn.style.display = "none"; startBtn.disabled = false;
  }
  content.appendChild(el("div", { class: "card" }, [
    el("div", { class: "muted", style: "margin-bottom:8px", text: "REPAIR HISTORICAL TIMES — fixes closedAt on jobs already imported before this bug was caught. Only touches the timestamp; price, status, and attribution stay exactly as-is. Safe to re-run." }),
    repairStageId,
    (() => {
      const startBtn = el("button", { class: "primary", style: "margin-top:8px;background:var(--green)" });
      const stopBtn = el("button", { class: "icon-danger", style: "margin-top:8px;margin-left:8px;display:none" });
      startBtn.textContent = "Repair all"; startBtn.onclick = () => runRepair(stopBtn, startBtn);
      stopBtn.textContent = "Stop"; stopBtn.onclick = () => { repairRunning = false; };
      const resetBtn = el("button", { class: "icon-danger", style: "margin-top:8px;margin-left:8px", onclick: async () => {
        if (!confirm("Reset repair progress? You'll start over from the beginning next time.")) return;
        await api("/api/owner/ghl-repair-closedat-reset", { method: "POST" });
        await loadRepairStatus();
      }, text: "Reset progress" });
      return el("div", {}, [startBtn, stopBtn, resetBtn]);
    })(),
    repairStatus, repairLog,
  ]));
  loadRepairStatus();

  async function load(params) {
    const p = params || picker.getParams();
    const qs = new URLSearchParams(p).toString();
    const rows = await api(`/api/owner/commission-audit?${qs}`);
    clearHeightLocked(body);

    // Closing activity — how much got closed in this period, regardless of what day the
    // appointment itself is scheduled for. A deal closed today for an appointment two
    // weeks out shows up here, even though it won't show up in the list below at all
    // (that list tracks appointments happening in this period, a different question).
    const activity = await api(`/api/owner/closing-activity?${qs}`);
    body.appendChild(el("div", { class: "card" }, [
      el("div", { class: "muted", style: "margin-bottom:8px", text: "CLOSING ACTIVITY — deals actually closed in this period, regardless of when the appointment is scheduled for" }),
      el("div", { class: "metric-grid" }, [
        el("div", { class: "metric" }, [el("div", { class: "metric-label", text: "Total closes" }), el("div", { class: "metric-value mono", text: activity.totalCloses })]),
        el("div", { class: "metric" }, [el("div", { class: "metric-label", text: "Total value closed" }), el("div", { class: "metric-value mono", style: "color:var(--amber)", text: money(activity.totalValue) })]),
        el("div", { class: "metric" }, [el("div", { class: "metric-label", text: "Projected commission" }), el("div", { class: "metric-value mono", style: "color:var(--green)", text: money(activity.totalProjectedCommission) })]),
      ]),
      (activity.leftOut || []).length > 0 ? (() => {
        const n = activity.leftOut.length;
        const list = el("div", { style: "display:none;margin-top:6px;padding-left:8px;border-left:2px solid var(--amber)" }, activity.leftOut.map((c) => el("div", { class: "row", style: "font-size:11.5px;margin-bottom:6px" }, [
          el("div", {}, [
            el("div", { text: c.car || "(no car)" }),
            el("div", { class: "muted", style: "font-size:10.5px", text: `${c.repName}${c.customerName ? " · " + c.customerName : ""} · closed ${formatDateTime(c.closedAt)} · scheduled ${formatDateTime(c.date)}${c.kind === "same-day" ? " · same-day, no deposit, didn't show" : c.auto ? (c.autoReason === "same-day-rebook" ? " · flagged automatically (a same-day re-booking of a no-show)" : " · flagged automatically (the title says rescheduled)") : ""}` }),
          ]),
          el("div", { style: "text-align:right" }, [
            el("div", { class: "mono", style: "color:var(--amber)", text: money(c.basePrice) }),
          ]),
        ])));
        const nSD = activity.leftOut.filter((c) => c.kind === "same-day").length, nRe = n - nSD;
        const label = (open) => `${open ? "▾" : "▸"} ↻ ${n} booking${n !== 1 ? "s" : ""} left out of closing activity: ${[nRe ? `${nRe} rescheduled (still paid when the client shows)` : "", nSD ? `${nSD} same-day with no deposit that didn't show (counts again if the customer does)` : ""].filter(Boolean).join(", ")}. Change it in the rep tracker's Audit tab.`;
        const toggle = el("button", { class: "ghost", style: "width:100%;text-align:left;font-size:12px;margin-top:8px;color:var(--amber)", text: label(false), onclick: () => {
          const open = list.style.display !== "none";
          list.style.display = open ? "none" : "block";
          toggle.textContent = label(!open);
        } });
        return el("div", {}, [toggle, list]);
      })() : null,
      activity.perRep.length > 0
        ? el("div", { style: "margin-top:8px" }, activity.perRep.map((r) => {
            const closesWrap = el("div", { style: "display:none;margin-top:6px;padding-left:8px;border-left:2px solid var(--border)" }, r.closes.map((c) => el("div", { class: "row", style: "font-size:11.5px;margin-bottom:4px" }, [
              el("div", {}, [
                el("div", { text: c.car || "(no car)" }),
                el("div", { class: "muted", style: "font-size:10.5px", text: `Scheduled: ${formatDateTime(c.date)}` }),
                el("div", { class: "muted", style: "font-size:10.5px", text: `Closed: ${formatDateTime(c.closedAt)}${c.customerName ? " · " + c.customerName : ""}` }),
              ]),
              el("div", { style: "text-align:right" }, [
                c.missingPrice
                  ? el("div", { class: "mono", style: "color:var(--red);font-weight:600", text: "$0 — fix in Cleanup" })
                  : el("div", { class: "mono", style: "color:var(--amber)", text: money(c.basePrice) }),
                el("div", { class: "muted", style: "font-size:10px", text: c.status === "arrived" ? "Arrived" : c.status === "no_show" ? "No-show" : "Pending" }),
              ]),
            ])));
            const toggleBtn = el("button", {
              class: "ghost", style: "width:100%;text-align:left;font-size:12.5px;margin-bottom:2px", onclick: () => {
                const showing = closesWrap.style.display !== "none";
                closesWrap.style.display = showing ? "none" : "block";
                toggleBtn.textContent = "";
                toggleBtn.appendChild(el("span", { text: showing ? "▸ " : "▾ " }));
                toggleBtn.appendChild(el("span", { text: `${r.name} — ${r.closeCount} close${r.closeCount !== 1 ? "s" : ""} (${r.arrivedCount} arrived, ${r.pendingCount} pending, ${r.noShowCount} no-show)` }));
              },
            }, [el("span", { text: "▸ " }), el("span", { text: `${r.name} — ${r.closeCount} close${r.closeCount !== 1 ? "s" : ""} (${r.arrivedCount} arrived, ${r.pendingCount} pending, ${r.noShowCount} no-show)` })]);
            return el("div", { style: "margin-bottom:6px" }, [
              el("div", { class: "row" }, [
                toggleBtn,
                el("div", { style: "text-align:right;white-space:nowrap" }, [
                  el("div", { class: "mono", style: "color:var(--amber);font-size:11.5px", text: `Value: ${money(r.totalValue)}` }),
                  el("div", { class: "mono", style: "color:var(--green);font-size:11.5px", text: `Comm: ${money(r.projectedCommission)}` }),
                ]),
              ]),
              closesWrap,
            ]);
          }))
        : null,
      el("div", { class: "muted", style: "font-size:10.5px;margin-top:6px", text: "\"Projected\" assumes the deal holds — actual commission still only pays out once the customer shows, tracked below and on Payroll." }),
    ]));

    if (rows.length === 0) { body.appendChild(el("div", { class: "muted", text: "No sales rep-attributed appointments in this period." })); return; }
    const totalCommission = rows.reduce((a, r) => a + r.commissionAmount, 0);
    body.appendChild(el("div", { class: "muted", style: "margin:16px 0 8px;font-size:11.5px;letter-spacing:0.04em", text: "APPOINTMENTS SCHEDULED — PROJECTED COMMISSION IF EVERYONE SHOWS" }));
    body.appendChild(el("div", { class: "metric-grid" }, [
      el("div", { class: "metric" }, [el("div", { class: "metric-label", text: "Appointments" }), el("div", { class: "metric-value mono", text: rows.length })]),
      el("div", { class: "metric" }, [el("div", { class: "metric-label", text: "Total projected commission" }), el("div", { class: "metric-value mono", style: "color:var(--green)", text: money(totalCommission) })]),
    ]));
    body.appendChild(el("div", { class: "muted", style: "font-size:10.5px;margin-bottom:8px", text: "Assumes every appointment below shows up as scheduled — a no-show or reschedule will change this from what actually gets paid. Payroll always reflects the real, current total based on who has actually arrived." }));
    // Grouped by sales rep, each with its own subtotal, sorted chronologically within the group.
    const grouped = {};
    rows.forEach((r) => { (grouped[r.salesRepName] = grouped[r.salesRepName] || []).push(r); });
    Object.entries(grouped).sort((a, b) => a[0].localeCompare(b[0])).forEach(([repName, repRows]) => {
      const repCommission = repRows.reduce((a, r) => a + r.commissionAmount, 0);
      const listWrap = el("div", { style: "display:none;margin-top:6px" });
      const toggleBtn = el("button", {
        class: "ghost", style: "width:100%;text-align:left;font-size:12px;font-weight:600;letter-spacing:0.03em;margin:16px 0 2px", onclick: () => {
          const showing = listWrap.style.display !== "none";
          listWrap.style.display = showing ? "none" : "block";
          toggleBtn.textContent = `${showing ? "▸" : "▾"} ${repName.toUpperCase()} — ${repRows.length} appointment${repRows.length !== 1 ? "s" : ""}, ${money(repCommission)} projected`;
        },
      }, [el("span", { text: `▸ ${repName.toUpperCase()} — ${repRows.length} appointment${repRows.length !== 1 ? "s" : ""}, ${money(repCommission)} projected` })]);
      body.appendChild(toggleBtn);
      repRows.sort((a, b) => (a.closedAtRaw < b.closedAtRaw ? 1 : -1)).forEach((r) => {
        const statusLabel = r.status === "arrived" ? "Arrived" : r.status === "no_show" ? "No-show" : "Upcoming";
        const statusColor = r.status === "arrived" ? "var(--green)" : r.status === "no_show" ? "var(--red)" : "var(--sub)";
        const d2 = new Date(r.closedAtRaw);
        const pad = (n) => String(n).padStart(2, "0");
        const localValue = isNaN(d2.getTime()) ? "" : `${d2.getFullYear()}-${pad(d2.getMonth() + 1)}-${pad(d2.getDate())}T${pad(d2.getHours())}:${pad(d2.getMinutes())}`;
        const closedAtInput = el("input", { type: "datetime-local", value: localValue, style: "max-width:190px;font-size:11px" });
        const saveClosedAtBtn = el("button", { class: "ghost", style: "font-size:10px;padding:3px 7px", onclick: async () => {
          if (!closedAtInput.value) return;
          await api(`/api/manager/jobs/${r.saleId}`, { method: "PATCH", body: JSON.stringify({ closedAt: closedAtInput.value }) });
          load();
        }, text: "Save" });
        listWrap.appendChild(el("div", { class: "card" }, [
          el("div", { class: "row" }, [
            el("div", {}, [
              el("div", { style: "font-weight:500", text: r.car }),
              el("div", { class: "muted", style: "font-size:12.5px", text: r.customerName || "" }),
              el("div", { class: "muted", style: "font-size:11.5px", text: `Closed: ${r.closedAtEastern} — ${r.duringHours ? "in-hours" : "after-hours"} (${r.rateApplied}%)` }),
              r.isReschedule ? el("div", { style: "font-size:11px;color:var(--amber)", text: "↻ Reschedule: left out of closing activity, still paid when the client shows" }) : null,
              r.sameDayOut ? el("div", { style: "font-size:11px;color:var(--amber)", "data-part": "same-day-note", text: "↻ Same-day booking with no deposit that didn't show: not counted as a close (a deposit would have counted it; it counts again if the customer shows). Still a job for the VA, and still paid if they show." }) : null,
              r.closedAtCheck ? el("div", { style: "font-size:11px;color:var(--amber)", text: "⚠ This time is when the booking reached the tracker, not a confirmed close time. If it was closed earlier, set the real time below and press Save (pressing Save on a correct time confirms it)." }) : null,
              el("div", { style: "display:flex;gap:6px;align-items:center;margin-top:4px" }, [closedAtInput, saveClosedAtBtn]),
            ]),
            el("div", { style: "text-align:right" }, [
              el("div", { style: `color:${statusColor};font-size:12px;font-weight:600`, text: statusLabel }),
              el("div", { class: "mono", style: "color:var(--amber);font-size:14px", text: money(r.basePrice) }),
              el("div", { class: "mono", style: "color:var(--green);font-size:12px", text: `+${money(r.commissionAmount)} projected` }),
            ]),
          ]),
        ]));
      });
      body.appendChild(listWrap);
    });
  }
  content.appendChild(picker.el);
  content.appendChild(body);
  await load();
}

async function renderServicedCars(content) {
  const body = el("div");
  const picker = renderPeriodPicker((params) => load(params), "day");

  async function load(params) {
    const p = params || picker.getParams();
    const qs = new URLSearchParams(p).toString();
    const sales = await api(`/api/owner/serviced-cars?${qs}`);
    clearHeightLocked(body);
    if (sales.length === 0) { body.appendChild(el("div", { class: "muted", text: "No cars completed in this period." })); return; }
    const totalValue = sales.reduce((a, s) => a + s.total, 0);
    body.appendChild(el("div", { class: "metric-grid" }, [
      el("div", { class: "metric" }, [el("div", { class: "metric-label", text: "Cars serviced" }), el("div", { class: "metric-value mono", text: sales.length })]),
      el("div", { class: "metric" }, [el("div", { class: "metric-label", text: "Combined value" }), el("div", { class: "metric-value mono", style: "color:var(--amber)", text: money(totalValue) })]),
    ]));

    // Grouped by sales rep - walk-ins and online bookings get their own group too, so
    // nothing gets silently dropped from the breakdown.
    const grouped = {};
    sales.forEach((s) => {
      const key = s.salesRepName || (s.isWalkIn ? "Walk-in (no rep)" : s.isOnlineBooking ? "Online Booking" : "Unassigned");
      (grouped[key] = grouped[key] || []).push(s);
    });
    Object.entries(grouped).sort((a, b) => b[1].length - a[1].length).forEach(([repName, repSales]) => {
      const repValue = repSales.reduce((a, s) => a + s.total, 0);
      body.appendChild(el("div", { class: "muted", style: "margin:16px 0 6px;font-size:12px;font-weight:600;letter-spacing:0.03em", text: `${repName.toUpperCase()} — ${repSales.length} car${repSales.length !== 1 ? "s" : ""}, ${money(repValue)}` }));
      repSales.sort((a, b) => (a.date < b.date ? 1 : -1)).forEach((s) => {
        body.appendChild(el("div", { class: "card" }, [
          el("div", { class: "row" }, [
            el("div", {}, [
              el("div", { style: "font-weight:500", text: `${s.car}${s.syncedFromGHL ? " 🔗" : ""}` }),
              el("div", { class: "muted", text: `${formatDateTime(s.date)}${s.customerName ? " · " + s.customerName : ""}` }),
              el("div", { class: "muted", style: "font-size:12.5px", text: `${s.employeeNames || "Unassigned"} · ${s.baseService || "no service set"}` }),
            ]),
            el("div", { style: "text-align:right" }, [
              el("div", { class: "mono", style: "color:var(--amber);font-size:16px;font-weight:600", text: money(s.total) }),
              s.paid ? el("div", { class: "muted", style: "font-size:11px", text: `Paid — ${s.paymentMethod === "cash" ? "Cash" : "Card"}${paidWhen(s)}` }) : el("div", { class: "muted", style: "font-size:11px;color:var(--red)", text: "Unpaid" }),
            ]),
          ]),
        ]));
      });
    });
  }
  content.appendChild(picker.el);
  content.appendChild(body);
  setLive(() => load());
  await load();
}

// A genuinely separate question from Serviced Cars - a car can arrive without the work
// being finished yet. Same layout, different underlying meaning.
async function renderCarsArrived(content) {
  const body = el("div");
  const picker = renderPeriodPicker((params) => load(params), "day");
  async function load(params) {
    const p = params || picker.getParams();
    const qs = new URLSearchParams(p).toString();
    const sales = await api(`/api/owner/cars-arrived?${qs}`);
    clearHeightLocked(body);
    if (sales.length === 0) { body.appendChild(el("div", { class: "muted", text: "No cars arrived in this period." })); return; }
    const totalValue = sales.reduce((a, s) => a + s.total, 0);
    body.appendChild(el("div", { class: "metric-grid" }, [
      el("div", { class: "metric" }, [el("div", { class: "metric-label", text: "Cars arrived" }), el("div", { class: "metric-value mono", text: sales.length })]),
      el("div", { class: "metric" }, [el("div", { class: "metric-label", text: "Combined value" }), el("div", { class: "metric-value mono", style: "color:var(--amber)", text: money(totalValue) })]),
    ]));
    const grouped = {};
    sales.forEach((s) => {
      const key = s.salesRepName || (s.isWalkIn ? "Walk-in (no rep)" : s.isOnlineBooking ? "Online Booking" : "Unassigned");
      (grouped[key] = grouped[key] || []).push(s);
    });
    Object.entries(grouped).sort((a, b) => b[1].length - a[1].length).forEach(([repName, repSales]) => {
      const repValue = repSales.reduce((a, s) => a + s.total, 0);
      body.appendChild(el("div", { class: "muted", style: "margin:16px 0 6px;font-size:12px;font-weight:600;letter-spacing:0.03em", text: `${repName.toUpperCase()} — ${repSales.length} car${repSales.length !== 1 ? "s" : ""}, ${money(repValue)}` }));
      repSales.sort((a, b) => (a.date < b.date ? 1 : -1)).forEach((s) => {
        body.appendChild(el("div", { class: "card" }, [
          el("div", { class: "row" }, [
            el("div", {}, [
              el("div", { style: "font-weight:500", text: `${s.car}${s.syncedFromGHL ? " 🔗" : ""}` }),
              el("div", { class: "muted", text: `${formatDateTime(s.date)}${s.customerName ? " · " + s.customerName : ""}` }),
              el("div", { class: "muted", style: "font-size:12.5px", text: `${s.employeeNames || "Unassigned"} · ${s.baseService || "no service set"}${s.completed ? " · Service complete" : " · Still in progress"}` }),
            ]),
            el("div", { style: "text-align:right" }, [
              el("div", { class: "mono", style: "color:var(--amber);font-size:16px;font-weight:600", text: money(s.total) }),
              s.paid ? el("div", { class: "muted", style: "font-size:11px", text: `Paid — ${s.paymentMethod === "cash" ? "Cash" : "Card"}${paidWhen(s)}` }) : el("div", { class: "muted", style: "font-size:11px;color:var(--red)", text: "Unpaid" }),
            ]),
          ]),
        ]));
      });
    });
  }
  content.appendChild(picker.el);
  content.appendChild(body);
  setLive(() => load());
  await load();
}

async function renderOwnerSales(content) {
  const body = el("div");
  const dayColsSetup = makeServiceColumns(); // built once - keeps whatever tab you had selected across every reload
  const picker = renderPeriodPicker((params) => load(params), "day");
  const employees = await api("/api/employees");
  const managersList = await api("/api/managers");
  const salesRepsList = await api("/api/salesreps");
  async function load(params) {
    const p = params || picker.getParams();
    const qs = new URLSearchParams(p).toString();
    const sales = await api(`/api/owner/sales?${qs}`);

    if (p.period !== "day") {
      dayColsSetup.wrap.style.display = "none";
      body.style.display = "";
      clearHeightLocked(body);
      if (sales.length === 0) { body.appendChild(el("div", { class: "muted", text: "No jobs in this period." })); return; }
      if (p.period === "week") { body.appendChild(renderWeekGrid(sales)); return; }
      if (p.period === "month") { body.appendChild(renderMonthGrid(sales, p.month)); return; }
      if (p.period === "year") { body.appendChild(renderYearGrid(sales, p.date.slice(0, 4))); return; }
      // pay period and anything else falls through to the flat agenda list below, using body as the mount target
    } else {
      // Day view specifically gets split into service columns; clearing just the cards
      // (not rebuilding the tab bar) is what actually keeps your selected filter in place.
      clearHeightLocked(body);
      body.style.display = sales.length === 0 ? "" : "none";
      dayColsSetup.clearAll();
      dayColsSetup.wrap.style.display = sales.length === 0 ? "none" : "";
      if (sales.length === 0) { body.appendChild(el("div", { class: "muted", text: "No jobs in this period." })); return; }
    }
    const dayCols = p.period === "day" ? dayColsSetup.cols : null;
    const mountTarget = body;

    sales.sort((a, b) => (a.date < b.date ? -1 : 1)).forEach((s) => {
      const cancelled = s.status === "cancelled";
      const statusLabel = cancelled ? "Cancelled" : s.status === "arrived" ? "Arrived" : s.status === "no_show" ? "No-show" : s.status === "unconfirmed" ? "Unconfirmed" : "Upcoming";
      const statusColor = cancelled ? "var(--red)" : s.status === "arrived" ? "var(--green)" : s.status === "no_show" ? "var(--red)" : s.status === "unconfirmed" ? "var(--amber)" : "var(--sub)";
      const d = new Date(s.date);
      const timeOnly = isNaN(d.getTime()) ? "—" : d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
      const dateOnly = isNaN(d.getTime()) ? "" : d.toLocaleDateString(undefined, { month: "short", day: "numeric" });

      const priceInput = el("input", { type: "number", value: s.basePrice, style: "max-width:80px;text-align:right;font-family:monospace;font-size:12px" });
      const priceRow = el("div", { style: "display:flex;align-items:center;gap:5px;justify-content:flex-end" }, [
        el("span", { class: "muted", style: "font-size:11px", text: "Base:" }), priceInput,
        el("button", { class: "ghost", style: "font-size:10px;padding:2px 6px", onclick: async () => { await api(`/api/manager/jobs/${s.id}`, { method: "PATCH", body: JSON.stringify({ basePrice: priceInput.value }) }); load(); }, text: "Save" }),
      ]);

      const upsellRows = (s.upsells || []).map((u) => {
        const nameInput = el("input", { value: u.name, style: "max-width:130px;font-size:11.5px" });
        const priceI = el("input", { type: "number", value: u.price, style: "max-width:70px;font-size:11.5px" });
        const creditSelect = el("select", {
          style: "max-width:150px;font-size:11px;background:var(--panel);border:0.5px solid var(--border);border-radius:6px;color:var(--sub);padding:2px 4px",
          onchange: async (e) => {
            const [creditType, creditId] = e.target.value ? e.target.value.split("::") : ["none", ""];
            await api(`/api/sales/${s.id}/upsells/${u.id}`, { method: "PATCH", body: JSON.stringify({ creditType, creditId }) });
            load();
          },
        }, [
          el("option", { value: "", text: "Unassigned" }),
          ...employees.map((e) => el("option", { value: `employee::${e.id}`, text: `Tech: ${e.name}`, ...(u.employeeId === e.id ? { selected: "true" } : {}) })),
          ...managersList.map((m) => el("option", { value: `manager::${m.id}`, text: `Manager: ${m.name}`, ...(u.managerId === m.id ? { selected: "true" } : {}) })),
          ...salesRepsList.map((r) => el("option", { value: `salesrep::${r.id}`, text: `Rep: ${r.name}`, ...(u.salesRepId === r.id ? { selected: "true" } : {}) })),
        ]);
        return el("div", { style: "display:flex;align-items:center;gap:5px;margin-top:4px;flex-wrap:wrap" }, [
          nameInput, priceI, creditSelect,
          el("button", { class: "ghost", style: "font-size:10px;padding:2px 6px", onclick: async () => {
            await api(`/api/sales/${s.id}/upsells/${u.id}`, { method: "PATCH", body: JSON.stringify({ name: nameInput.value, price: priceI.value }) });
            load();
          }, text: "Save" }),
          el("button", { class: "icon-danger", style: "padding:2px", onclick: async () => { await api(`/api/sales/${s.id}/upsells/${u.id}`, { method: "DELETE" }); load(); }, text: "✕" }),
        ]);
      });

      const photoToggleWrap = el("div", { style: "display:none" });
      const photoToggleBtn = el("button", { class: "ghost", style: "font-size:10px;padding:3px 7px", onclick: () => {
        const showing = photoToggleWrap.style.display !== "none";
        photoToggleWrap.style.display = showing ? "none" : "block";
        photoToggleBtn.textContent = showing ? "📷 Photos" : "📷 Hide";
      }, text: "📷 Photos" });

      const notesToggleWrap = el("div", { style: "display:none" });
      const notesToggleBtn = el("button", { class: "ghost", style: "font-size:10px;padding:3px 7px", onclick: () => {
        const showing = notesToggleWrap.style.display !== "none";
        notesToggleWrap.style.display = showing ? "none" : "block";
        notesToggleBtn.textContent = showing ? "📝 Notes" : "📝 Hide";
      }, text: `📝 Notes${(s.notes || []).length ? ` (${s.notes.length})` : ""}` });

      const editToggleWrap = el("div", { style: "display:none;margin-top:8px" });
      const editToggleBtn = el("button", { class: "ghost", style: "font-size:10px;padding:3px 7px", onclick: () => {
        const showing = editToggleWrap.style.display !== "none";
        editToggleWrap.style.display = showing ? "none" : "block";
        editToggleBtn.textContent = showing ? "✎ Edit" : "✎ Hide";
      }, text: "✎ Edit" });
      (() => {
        const d2 = new Date(s.date);
        const pad = (n) => String(n).padStart(2, "0");
        const localValue = isNaN(d2.getTime()) ? "" : `${d2.getFullYear()}-${pad(d2.getMonth() + 1)}-${pad(d2.getDate())}T${pad(d2.getHours())}:${pad(d2.getMinutes())}`;
        const dtInput = el("input", { type: "datetime-local", value: localValue, style: "max-width:200px" });
        const repSelect = el("select", { style: "max-width:200px" }, [
          el("option", { value: "", text: "Assign a sales rep..." }),
          ...salesRepsList.map((r) => el("option", { value: r.id, text: r.name, ...(s.salesRepId === r.id ? { selected: "true" } : {}) })),
          el("option", { value: "__online__", text: "Online Booking (website, no rep)", ...(s.isOnlineBooking ? { selected: "true" } : {}) }),
        ]);
        const carInput = el("input", { value: s.car || "", style: "max-width:220px" });
        const syncLine = ghlSyncLine(s);
        const afterCardSave = async () => { let g = null; try { g = await api(`/api/manager/jobs/${s.id}/ghl-sync`); } catch (e) { /* no status: just redraw */ } if (g && (g.state === "sending" || g.state === "retrying")) { syncLine.style.color = "var(--sub)"; syncLine.textContent = "Saved. Sending to GHL..."; await syncLine.watch(s.id); await new Promise((ok) => setTimeout(ok, 2200)); } load(); };
        editToggleWrap.appendChild(el("div", { style: "border-top:0.5px solid var(--border);padding-top:8px" }, [
          el("div", { class: "muted", style: "font-size:11px;margin-bottom:4px", text: "Car / Title — GHL doesn't tell us if this gets edited after booking" }),
          el("div", { style: "display:flex;gap:6px;align-items:center;margin-bottom:10px" }, [
            carInput,
            el("button", { class: "ghost", onclick: async () => { if (!carInput.value.trim()) return; await api(`/api/manager/jobs/${s.id}`, { method: "PATCH", body: JSON.stringify({ car: carInput.value }) }); await afterCardSave(); }, text: "Save" }),
          ]),
          techCarRow(s, () => load()),
          el("div", { class: "muted", style: "font-size:11px;margin-bottom:4px", text: "Date / time" }),
          el("div", { style: "display:flex;gap:6px;align-items:center;margin-bottom:10px" }, [
            dtInput,
            el("button", { class: "ghost", onclick: async () => { if (!dtInput.value) return; await api(`/api/manager/jobs/${s.id}`, { method: "PATCH", body: JSON.stringify({ date: dtInput.value }) }); await afterCardSave(); }, text: "Save" }),
          ]),
          syncLine,
          el("div", { class: "muted", style: "font-size:11px;margin-bottom:4px", text: `Sales rep (currently: ${s.salesRepName || "Unassigned"})` }),
          el("div", {}, [
            repSelect,
            (() => { repSelect.addEventListener("change", async (e) => {
              if (!e.target.value) return;
              if (e.target.value === "__online__") { await api(`/api/manager/jobs/${s.id}`, { method: "PATCH", body: JSON.stringify({ isOnlineBooking: true }) }); load(); return; }
              await api(`/api/manager/jobs/${s.id}`, { method: "PATCH", body: JSON.stringify({ salesRepId: e.target.value }) });
              load();
            }); return null; })(),
          ]),
        ]));
      })();

      (dayCols ? dayCols[serviceColumnFor(s.baseService)] : body).appendChild(el("div", { class: "card" }, [
        el("div", { style: `display:flex;flex-wrap:wrap;gap:8px 12px;align-items:flex-start;${cancelled ? "opacity:0.55" : ""}` }, [
        el("div", { style: "min-width:64px;text-align:center;background:var(--cardAlt);border-radius:7px;padding:8px 4px;flex-shrink:0" }, [
          el("div", { class: "mono", style: "font-size:14px;font-weight:600", text: timeOnly }),
          el("div", { class: "muted", style: "font-size:10px", text: dateOnly }),
        ]),
        el("div", { style: "flex:1 1 170px;min-width:0" }, [
          el("div", { style: `font-weight:500;${cancelled ? "text-decoration:line-through" : ""}`, text: `${s.car}${s.syncedFromGHL ? " 🔗" : ""}` }),
          el("div", { class: "muted", style: "font-size:12.5px", text: `${s.employeeNames || "Unassigned"} · ${s.baseService || "no service set"}` }),
          upsellRows.length ? el("div", { style: "margin-top:4px" }, upsellRows) : null,
        ]),
        el("div", { style: "text-align:right;flex:0 0 auto;margin-left:auto;max-width:100%" }, [
          el("div", { style: `color:${statusColor};font-size:12px;font-weight:600;margin-bottom:4px`, text: statusLabel }),
          priceRow,
          !cancelled && s.upsellTotal > 0 ? el("div", { class: "muted", style: "font-size:11px;margin-top:2px", text: `Upsells: ${money(s.upsellTotal)}` }) : null,
          el("div", { class: "mono", style: `color:${cancelled ? "var(--red)" : "var(--amber)"};font-size:16px;font-weight:600;margin-top:2px`, text: cancelled ? "—" : `Total: ${money(s.total)}` }),
          s.paid ? el("div", { class: "muted", style: "font-size:11px", text: `Paid — ${s.paymentMethod === "cash" ? "Cash" : "Card"}${paidWhen(s)}` }) : el("div", { class: "muted", style: "font-size:11px", text: cancelled ? "" : "Unpaid" }),
          el("div", { style: "display:flex;gap:6px;margin-top:6px;justify-content:flex-end;flex-wrap:wrap" }, [
            photoToggleBtn, notesToggleBtn, editToggleBtn,
            el("button", { class: "ghost", style: "font-size:10px;padding:3px 7px", onclick: () => navigator.clipboard.writeText(s.id), text: "Copy ID" }),
            el("button", { class: "icon-danger", onclick: async () => { await api(`/api/sales/${s.id}`, { method: "DELETE" }); load(); }, text: "Delete" }),
          ]),
        ]),
        ]),
        photoToggleWrap,
        notesToggleWrap,
        editToggleWrap,
      ]));
      photoToggleWrap.appendChild(renderPhotoGrid(s, load));
      notesToggleWrap.appendChild(renderNotesSection(s, load));
    });
  }
  content.appendChild(picker.el);
  content.appendChild(dayColsSetup.wrap);
  content.appendChild(body);
  setLive(() => load());
  await load();
}

// What a manager sees on the Employees tab: names, a way to reset a PIN, and a way to add a new tech. No pay anywhere (that is the owner's).
async function renderManagerRoster(content) {
  const msg = el("div", { style: "font-size:13px;min-height:16px;margin:6px 0" }), say = (t, c) => { msg.textContent = t; msg.style.color = c || "var(--sub)"; };
  const nameInput = el("input", { type: "text", placeholder: "Name", "data-field": "roster-name", style: "max-width:200px" });
  const pinInput = el("input", { type: "text", inputmode: "numeric", placeholder: "PIN (4+ digits)", "data-field": "roster-pin", style: "max-width:150px" });
  const list = el("div");
  async function load() {
    list.innerHTML = ""; const people = await api("/api/employees");
    if (!people.length) list.appendChild(el("div", { class: "muted", text: "No employees yet." }));
    people.forEach((e) => {
      const np = el("input", { type: "text", inputmode: "numeric", placeholder: "New PIN", "data-field": "roster-newpin", style: "max-width:120px" }), note = el("span", { class: "muted", style: "font-size:12px" });
      list.appendChild(el("div", { class: "card", "data-part": "roster-row" }, [el("div", { style: "font-weight:600;margin-bottom:8px", text: e.name }), el("div", { style: "display:flex;gap:8px;align-items:center;flex-wrap:wrap" }, [np, el("button", { class: "ghost", "data-act": "roster-reset", text: "Reset PIN", onclick: async () => { try { await api(`/api/employees/${e.id}`, { method: "PATCH", body: JSON.stringify({ pin: np.value }) }); np.value = ""; note.textContent = "PIN reset \u2713"; note.style.color = "var(--green)"; } catch (err) { note.textContent = err.message || "Couldn't reset that."; note.style.color = "var(--red)"; } } }), note])]));
    });
  }
  content.appendChild(el("div", { class: "card", "data-part": "roster-add" }, [el("div", { style: "font-weight:600;margin-bottom:4px", text: "Add a tech" }), el("div", { class: "muted", style: "font-size:13px;margin-bottom:10px", text: "Give them the PIN so they can log in. Their pay is set by the owner." }), el("div", { style: "display:flex;gap:8px;flex-wrap:wrap" }, [nameInput, pinInput, el("button", { class: "primary", "data-act": "roster-add", text: "Add", onclick: async () => { say(""); try { await api("/api/employees", { method: "POST", body: JSON.stringify({ name: nameInput.value, pin: pinInput.value }) }); nameInput.value = ""; pinInput.value = ""; say("Added. They can log in with that PIN.", "var(--green)"); await load(); } catch (err) { say(err.message || "Couldn't add that.", "var(--red)"); } } })]), msg]));
  content.appendChild(list); await load();
}
async function renderOwnerTeam(content) {
  const nameInput = el("input", { placeholder: "Name" });
  const pinInput = el("input", { type: "text", placeholder: "PIN (4+ digits)", style: "max-width:140px" });
  const rateInput = el("input", { type: "number", placeholder: "Upsell commission %", style: "max-width:150px" });
  const walkInRateInput = el("input", { type: "number", placeholder: "Walk-in close %", style: "max-width:140px" });
  const initialsNewInput = el("input", { placeholder: "Initials (optional)", maxlength: "4", "data-field": "new-initials", style: "max-width:140px;text-transform:uppercase" });
  const notice = el("div", { class: "notice" });
  const promoteNotice = el("div", { class: "notice" });
  const list = el("div");

  async function loadList() {
    const employees = await api("/api/employees");
    clearHeightLocked(list);
    employees.forEach((e) => {
      const rate = el("input", { type: "number", value: e.commissionRate, style: "max-width:70px" });
      rate.addEventListener("change", () => api(`/api/employees/${e.id}`, { method: "PATCH", body: JSON.stringify({ commissionRate: rate.value }) }));
      const walkInRate = el("input", { type: "number", value: e.walkInCommissionRate || 0, style: "max-width:70px" });
      walkInRate.addEventListener("change", () => api(`/api/employees/${e.id}`, { method: "PATCH", body: JSON.stringify({ walkInCommissionRate: walkInRate.value }) }));
      const initialsInput = el("input", { type: "text", maxlength: "4", placeholder: ((e.titleTags || [])[0] || "").slice(0, 4), value: e.initials || "", "data-field": "staff-initials", "aria-label": "Initials for titles", style: "max-width:64px;text-transform:uppercase" });
      const tagsNote = el("span", { class: "muted", "data-part": "staff-tags", style: "font-size:11px" });
      let currentTags = e.titleTags || [], clashes = e.tagClashes || [];
      const showNote = (err) => { if (err) { tagsNote.textContent = err; tagsNote.style.color = "var(--red)"; return; } const clash = clashes.length ? `${[...new Set(clashes.map((c) => c.tag))].join(", ")} is also ${[...new Set(clashes.map((c) => c.with))].join(" and ")}'s, so it won't count for either of you. Type your own initials.` : "", zero = Number(walkInRate.value) > 0 ? "" : "Walk-in close is 0%, so a walk-in under these initials earns nothing."; tagsNote.style.color = clash || zero ? "var(--warn)" : ""; tagsNote.textContent = [currentTags.length ? "Answers to " + currentTags.join(" or ") : "", clash, zero].filter(Boolean).join(". "); };
      showNote();
      walkInRate.addEventListener("input", () => showNote());
      initialsInput.addEventListener("change", async () => { try { const r = await api(`/api/employees/${e.id}`, { method: "PATCH", body: JSON.stringify({ initials: initialsInput.value }) }); initialsInput.value = r.initials || ""; currentTags = r.titleTags || []; clashes = r.tagClashes || []; showNote(); loadList(); } catch (err) { showNote(err.message || "Couldn't save those initials."); } });
      const newPinInput = el("input", { type: "text", placeholder: "New PIN", style: "max-width:100px" });
      const resetNotice = el("span", { class: "muted", style: "font-size:11px" });

      const payTypeSelect = el("select", { style: "max-width:110px" }, [
        el("option", { value: "", text: "Not set", ...(!e.payType ? { selected: "true" } : {}) }),
        el("option", { value: "salary", text: "Salary", ...(e.payType === "salary" ? { selected: "true" } : {}) }),
        el("option", { value: "hourly", text: "Hourly", ...(e.payType === "hourly" ? { selected: "true" } : {}) }),
        el("option", { value: "commission", text: "Commission", ...(e.payType === "commission" ? { selected: "true" } : {}) }),
      ]);
      const salaryInput = el("input", { type: "number", placeholder: "$ per period", value: e.salaryPerPeriod || "", style: `max-width:110px;${e.payType === "salary" ? "" : "display:none"}` });
      const hourlyInput = el("input", { type: "number", placeholder: "$ per hour", value: e.hourlyRate || "", style: `max-width:90px;${e.payType === "hourly" ? "" : "display:none"}` });
      const carCommissionInput = el("input", { type: "number", placeholder: "% per car", value: e.carCommissionRate || "", style: `max-width:90px;${e.payType === "commission" ? "" : "display:none"}` });
      payTypeSelect.addEventListener("change", async () => {
        salaryInput.style.display = payTypeSelect.value === "salary" ? "" : "none";
        hourlyInput.style.display = payTypeSelect.value === "hourly" ? "" : "none";
        carCommissionInput.style.display = payTypeSelect.value === "commission" ? "" : "none";
        await api(`/api/employees/${e.id}`, { method: "PATCH", body: JSON.stringify({ payType: payTypeSelect.value || null }) });
      });
      salaryInput.addEventListener("change", () => api(`/api/employees/${e.id}`, { method: "PATCH", body: JSON.stringify({ salaryPerPeriod: salaryInput.value }) }));
      hourlyInput.addEventListener("change", () => api(`/api/employees/${e.id}`, { method: "PATCH", body: JSON.stringify({ hourlyRate: hourlyInput.value }) }));
      carCommissionInput.addEventListener("change", () => api(`/api/employees/${e.id}`, { method: "PATCH", body: JSON.stringify({ carCommissionRate: carCommissionInput.value }) }));

      list.appendChild(el("div", { class: "card" }, [
        el("div", { class: "row", style: "margin-bottom:8px" }, [
          el("div", { style: "flex:1;font-weight:500", text: e.name }),
          el("button", { class: "icon-danger", onclick: async () => { if (!confirm(`Remove ${e.name}?\n\nThey will not be able to log in. They go to Removed people (More > People), and you can bring them back any time with their PIN and history.`)) return; await api(`/api/employees/${e.id}`, { method: "DELETE" }); loadList(); }, text: "Remove" }),
        ]),
        el("div", { style: "display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px" }, [
          el("span", { class: "muted", style: "font-size:11.5px;font-weight:600" , text: "Initials for titles:" }), initialsInput, tagsNote,
        ]),
        el("div", { style: "display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:6px" }, [
          el("span", { class: "muted", style: "font-size:11.5px", text: "Upsell:" }), rate, el("span", { class: "muted", style: "font-size:11.5px", text: "%" }),
          el("span", { class: "muted", style: "font-size:11.5px;margin-left:6px", text: "Walk-in close:" }), walkInRate, el("span", { class: "muted", style: "font-size:11.5px", text: "%" }),
        ]),
        el("div", { style: "display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:6px" }, [
          el("span", { class: "muted", style: "font-size:11.5px", text: "Base pay:" }), payTypeSelect, salaryInput, hourlyInput, carCommissionInput,
        ]),
        el("div", { style: "display:flex;gap:8px;align-items:center;flex-wrap:wrap" }, [
          newPinInput,
          el("button", { class: "ghost", onclick: async () => {
            if (!newPinInput.value.trim()) return;
            await api(`/api/employees/${e.id}`, { method: "PATCH", body: JSON.stringify({ pin: newPinInput.value.trim() }) });
            newPinInput.value = ""; resetNotice.textContent = "PIN reset ✓"; resetNotice.style.color = "var(--green)";
            setTimeout(() => { resetNotice.textContent = ""; }, 2500);
          }, text: "Reset PIN" }),
          resetNotice,
          // Owner only (the server enforces it too). Moves the person to the Manager role and
          // carries everything they've logged with them, rather than deleting and re-adding.
          session.role === "owner" ? el("button", { class: "ghost", style: "margin-left:auto", onclick: async () => {
            if (!confirm(`Make ${e.name} a manager?\n\nEverything ${e.name} has logged moves with them: upsells, walk-in closes, tips, attendance, and the cars they worked. Their rates and pay setup carry over. Same PIN, but they'll need to log in again.`)) return;
            try {
              const r = await api(`/api/employees/${e.id}/promote-to-manager`, { method: "POST" });
              const m = r.moved || {};
              const parts = [[m.upsells, "upsell"], [m.cars, "car worked", "cars worked"], [m.walkIns, "walk-in close"], [m.tips, "tip share"], [m.attendanceDays, "attendance day"]]
                .filter(([n]) => n > 0).map(([n, one, many]) => `${n} ${n === 1 ? one : (many || one + "s")}`);
              promoteNotice.className = "notice ok";
              promoteNotice.textContent = `${r.name} is now a manager. Moved with them: ${parts.length ? parts.join(", ") : "nothing logged yet, so nothing to move"}.`;
              loadList();
            } catch (err) { promoteNotice.className = "notice err"; promoteNotice.textContent = err.message || "Couldn't make that change."; }
          }, text: "Make manager" }) : null,
        ]),
      ]));
    });
  }

  content.appendChild(el("div", { class: "card" }, [
    el("div", { class: "muted", style: "margin-bottom:10px", text: "ADD EMPLOYEE — give them the PIN so they can log in. Walk-in close % only pays out once a job is marked both Arrived AND Paid." }),
    el("div", { style: "display:flex;gap:8px;flex-wrap:wrap" }, [nameInput, initialsNewInput, pinInput, rateInput, walkInRateInput,
      el("button", { class: "primary", onclick: async () => {
        try {
          await api("/api/employees", { method: "POST", body: JSON.stringify({ name: nameInput.value, pin: pinInput.value, commissionRate: rateInput.value, walkInCommissionRate: walkInRateInput.value, initials: initialsNewInput.value }) }); initialsNewInput.value = "";
          nameInput.value = ""; pinInput.value = ""; rateInput.value = ""; walkInRateInput.value = "";
          notice.className = "notice ok"; notice.textContent = "Added.";
          loadList();
        } catch (e) { notice.className = "notice err"; notice.textContent = e.message; }
      }, text: "Add" }),
    ]),
    notice,
  ]));
  content.appendChild(promoteNotice);
  content.appendChild(list);
  await loadList();
}

// ---------------- Sales rep: read-only bookings, no way to touch status ----------------
async function renderSalesSchedule(content) {
  const body = el("div");
  const { cols, wrap, clearAll } = makeServiceColumns();
  const nav = renderDayNav((params) => load(params));
  const searchInput = el("input", { placeholder: "Search by car or customer name...", style: "max-width:320px" });
  let searchMode = false;

  function renderJobCard(job) {
    const statusLabel = job.status === "arrived" ? "Showed" : job.status === "no_show" ? "No-show" : job.status === "cancelled" ? "Cancelled" : job.status === "unconfirmed" ? "Unconfirmed" : "Upcoming";
    const { cardStyle, badge } = cancelledTreatment(job.status);
    const notesSection = renderNotesSection(job, () => searchMode ? runSearch() : load());
    const upsellList = el("div", { style: "margin-bottom:6px" }, (job.upsells || []).map((u) =>
      el("span", { class: "pill", text: `${u.name} — ${money(u.price)} (${u.attributedToName})` })
    ));
    const upsellForm = renderUpsellForm(job.id, () => searchMode ? runSearch() : load());
    return el("div", { class: "card", style: cardStyle }, [
      el("div", { class: "row", style: "margin-bottom:8px" }, [
        el("div", {}, [
          el("div", { style: "font-weight:500" }, [el("span", { text: job.car }), badge]),
          el("div", { class: "muted", text: `${formatDateTime(job.date)} · ${job.customerName || ""} · ${job.baseService || ""}` }),
        ]),
        el("div", { style: "text-align:right" }, [
          el("div", { class: "mono", style: "color:var(--amber)", text: money(job.basePrice) }),
          el("div", { style: `color:${job.status === "arrived" ? "var(--green)" : job.status === "no_show" || job.status === "cancelled" ? "var(--red)" : job.status === "unconfirmed" ? "var(--amber)" : "var(--sub)"};font-size:12px;font-weight:600`, text: statusLabel }),
        ]),
      ]),
      el("div", { style: "border-top:0.5px solid var(--border);padding-top:8px;margin-top:4px" }, [upsellList, upsellForm]),
      notesSection,
    ]);
  }

  async function runSearch() {
    const q = searchInput.value.trim().toLowerCase();
    wrap.style.display = "none";
    body.style.display = "";
    clearHeightLocked(body);
    if (!q) { searchMode = false; nav.el.style.display = ""; return load(); }
    searchMode = true;
    nav.el.style.display = "none";
    // Searches the rep's whole history, not just one day - pulls a wide year-by-year net.
    const thisYear = new Date().getFullYear();
    const allJobs = [];
    for (const y of [thisYear - 1, thisYear, thisYear + 1]) {
      const jobs = await api(`/api/my/sales-schedule?period=year&date=${y}-01-01`);
      allJobs.push(...jobs);
    }
    const matches = allJobs.filter((j) => (j.car || "").toLowerCase().includes(q) || (j.customerName || "").toLowerCase().includes(q));
    if (matches.length === 0) { body.appendChild(el("div", { class: "muted", text: "No matching bookings found." })); return; }
    matches.sort((a, b) => (a.date < b.date ? 1 : -1)).forEach((job) => body.appendChild(renderJobCard(job)));
  }
  searchInput.addEventListener("input", () => { clearTimeout(searchInput._t); searchInput._t = setTimeout(runSearch, 300); });

  async function load(params) {
    if (searchMode) return; // search results already rendered - don't overwrite with the day view
    const p = params || nav.getParams();
    const qs = new URLSearchParams(p).toString();
    const jobs = await api(`/api/my/sales-schedule?${qs}`);
    clearHeightLocked(body);
    clearAll();
    if (jobs.length === 0) { wrap.style.display = "none"; body.style.display = ""; body.appendChild(el("div", { class: "muted", text: "No bookings on this day." })); return; }
    body.style.display = "none";
    wrap.style.display = "";
    jobs.sort((a, b) => (a.date < b.date ? -1 : 1)).forEach((job) => cols[serviceColumnFor(job.baseService)].appendChild(renderJobCard(job)));
  }
  content.appendChild(el("div", { class: "muted", style: "margin-bottom:10px", text: "Status here is set by your manager — this is a read-only view of what you booked and whether it showed." }));
  content.appendChild(el("div", { class: "field", style: "margin-bottom:10px" }, [el("label", { text: "Search all your bookings" }), searchInput]));
  content.appendChild(nav.el);
  content.appendChild(wrap);
  content.appendChild(body);
  setLive(() => load());
  await load();
}

// Full shop schedule for sales reps — every job, not just their own bookings. No price
// shown (same privacy rule as employees), but arrival/completion status is visible.
async function renderSalesFullSchedule(content) {
  const { cols, wrap, clearAll } = makeServiceColumns();
  const emptyMsg = el("div", { class: "muted", style: "display:none", text: "Nothing booked on this day." });
  const nav = renderDayNav((params) => load(params));
  async function load(params) {
    const p = params || nav.getParams();
    const qs = new URLSearchParams(p).toString();
    const jobs = await api(`/api/sales/full-schedule?${qs}`);
    clearAll();
    emptyMsg.style.display = jobs.length === 0 ? "" : "none";
    if (jobs.length === 0) return;
    jobs.sort((a, b) => (a.date < b.date ? -1 : 1)).forEach((job) => {
      const statusLabel = job.status === "arrived" ? "Arrived" : job.status === "no_show" ? "No-show" : job.status === "cancelled" ? "Cancelled" : job.status === "unconfirmed" ? "Unconfirmed" : "Upcoming";
      const statusColor = job.status === "arrived" ? "var(--green)" : job.status === "no_show" ? "var(--red)" : job.status === "cancelled" ? "var(--red)" : job.status === "unconfirmed" ? "var(--amber)" : "var(--sub)";
      const { cardStyle, badge } = cancelledTreatment(job.status);
      const upsellList = el("div", { style: "margin-bottom:6px" }, (job.upsells || []).map((u) =>
        el("span", { class: "pill", text: `${u.name} — ${money(u.price)} (${u.attributedToName})` })
      ));
      const upsellForm = renderUpsellForm(job.id, () => load());
      cols[serviceColumnFor(job.baseService)].appendChild(el("div", { class: "card", style: cardStyle }, [
        el("div", { class: "row", style: "margin-bottom:8px" }, [
          el("div", {}, [
            el("div", { style: "font-weight:500" }, [el("span", { text: job.car }), badge]),
            el("div", { class: "muted", text: `${formatDateTime(job.date)} · ${job.baseService || ""} · ${job.employeeNames}` }),
          ]),
          el("div", { style: "text-align:right" }, [
            el("div", { style: `color:${statusColor};font-size:12px;font-weight:600`, text: statusLabel }),
            job.completed ? el("div", { class: "muted", style: "font-size:11px", text: "Service complete" }) : null,
          ]),
        ]),
        el("div", { style: "border-top:0.5px solid var(--border);padding-top:8px;margin-top:4px" }, [upsellList, upsellForm]),
        renderNotesSection(job, () => load()),
      ]));
    });
  }
  content.appendChild(el("div", { class: "muted", style: "margin-bottom:10px", text: "Every car on the schedule, not just yours. Status is set by your manager." }));
  content.appendChild(nav.el);
  content.appendChild(wrap);
  content.appendChild(emptyMsg);
  setLive(() => load());
  await load();
}

async function renderSalesPerformance(content) {
  const body = el("div");
  const picker = renderPeriodPicker((params) => load(params), "payperiod", SALES_PAY_PERIOD_ANCHOR);
  async function load(params) {
    const p = params || picker.getParams();
    const qs = new URLSearchParams(p).toString();
    const stats = await api(`/api/my/sales-performance?${qs}`);
    clearHeightLocked(body);
    body.appendChild(el("div", { class: "metric-grid" }, [
      el("div", { class: "metric" }, [el("div", { class: "metric-label", text: "Total booked" }), el("div", { class: "metric-value mono", text: stats.totalBooked })]),
      el("div", { class: "metric" }, [el("div", { class: "metric-label", text: "Booked value" }), el("div", { class: "metric-value mono", style: "color:var(--amber)", text: money(stats.totalBookedValue) })]),
      el("div", { class: "metric" }, [el("div", { class: "metric-label", text: "Showed" }), el("div", { class: "metric-value mono", style: "color:var(--green)", text: stats.showedCount })]),
      el("div", { class: "metric" }, [el("div", { class: "metric-label", text: "No-shows" }), el("div", { class: "metric-value mono", style: "color:var(--red)", text: stats.noShowCount })]),
    ]));
    body.appendChild(el("div", { class: "card" }, [
      el("div", { class: "muted", style: "margin-bottom:10px", text: "PIPELINE — WHAT'S COMING VS. WHAT'S ALREADY HAPPENED" }),
      el("div", { class: "row", style: "margin-bottom:6px" }, [
        el("span", { class: "muted", text: `Booked, not shown yet (${stats.pendingCount})` }),
        el("span", { class: "mono", style: "color:var(--sub)", text: money(stats.pendingValue) }),
      ]),
      el("div", { class: "row" }, [
        el("span", { class: "muted", text: `Shown up (${stats.showedCount})` }),
        el("span", { class: "mono", style: "color:var(--green)", text: money(stats.showedValue) }),
      ]),
    ]));
    body.appendChild(el("div", { class: "card" }, [
      el("div", { class: "row", style: "margin-bottom:4px" }, [
        el("span", { class: "muted", text: "Value that showed (this is what your commission is based on)" }),
        el("span", { class: "mono", style: "color:var(--cyan)", text: money(stats.showedValue) }),
      ]),
      el("div", { class: "row", style: "margin-top:6px;font-size:12.5px" }, [
        el("span", { class: "muted", text: `During hours (${stats.commissionRate}%): ${stats.duringHoursCount} sale${stats.duringHoursCount !== 1 ? "s" : ""}` }),
        el("span", { class: "mono muted", text: money(stats.duringHoursValue) }),
      ]),
      el("div", { class: "row", style: "font-size:12.5px" }, [
        el("span", { class: "muted", text: `After hours (${stats.afterHoursCommissionRate}%): ${stats.afterHoursCount} sale${stats.afterHoursCount !== 1 ? "s" : ""}` }),
        el("span", { class: "mono muted", text: money(stats.afterHoursValue) }),
      ]),
      (stats.commissionRate > 0 || stats.afterHoursCommissionRate > 0)
        ? el("div", { class: "row", style: "border-top:0.5px solid var(--border);padding-top:8px;margin-top:8px" }, [
            el("span", { class: "muted", text: "Your total commission" }),
            el("span", { class: "mono", style: "color:var(--green);font-weight:600;font-size:18px", text: money(stats.commission) }),
          ])
        : el("div", { class: "muted", style: "font-size:11.5px;border-top:0.5px solid var(--border);padding-top:8px;margin-top:8px", text: "No commission rate set for you yet — ask the owner." }),
    ]));
    if ((stats.commissionAudit || []).length > 0) {
      body.appendChild(el("div", { class: "card" }, [
        el("div", { class: "muted", style: "margin-bottom:8px", text: "COMMISSION AUDIT — exactly when each deal closed and why it got the rate it did" }),
        ...stats.commissionAudit.map((a) => el("div", { class: "row", style: "margin-bottom:6px;font-size:12.5px" }, [
          el("span", {}, [
            el("div", { text: a.car }),
            el("div", { class: "muted", style: "font-size:11px", text: `${a.closedAtEastern} — ${a.duringHours ? "in-hours" : "after-hours"} (${a.rateApplied}%)` }),
          ]),
          el("span", { class: "mono", style: `color:${a.duringHours ? "var(--cyan)" : "var(--amber)"}`, text: money(a.commissionAmount) }),
        ])),
      ]));
    }
    if (stats.upsellsClosedCount > 0) {
      body.appendChild(el("div", { class: "card" }, [
        el("div", { class: "muted", style: "margin-bottom:8px", text: "UPSELLS YOU CLOSED (tracked separately from your base-sale commission above)" }),
        ...stats.upsellsClosed.map((u) => el("div", { class: "row", style: "margin-bottom:4px;font-size:13px" }, [
          el("span", {}, [
            el("div", { text: u.name }),
            el("div", { class: "muted", style: "font-size:11px", text: `${u.car} · ${formatDateTime(u.date)}` }),
          ]),
          el("span", { class: "mono", style: "color:var(--cyan)", text: money(u.price) }),
        ])),
        el("div", { class: "row", style: "border-top:0.5px solid var(--border);padding-top:8px;margin-top:6px" }, [
          el("span", { class: "muted", text: "Total" }),
          el("span", { class: "mono", style: "font-weight:600", text: money(stats.upsellsClosedValue) }),
        ]),
      ]));
    }
  }
  content.appendChild(picker.el);
  content.appendChild(body);
  await load();
}

// ---------------- Owner: manage sales reps ----------------
async function renderOwnerSalesReps(content) {
  const nameInput = el("input", { placeholder: "Name" });
  const initialsInput = el("input", { placeholder: "Initials (e.g. DG)", style: "max-width:130px" });
  const pinInput = el("input", { type: "text", placeholder: "PIN (4+ digits)", style: "max-width:140px" });
  const rateInput = el("input", { type: "number", placeholder: "Commission % (9am-6pm ET, Mon-Sat)", style: "max-width:220px" });
  const afterRateInput = el("input", { type: "number", placeholder: "After-hours %", style: "max-width:130px" });
  const phoneInput = el("input", { placeholder: "Mobile (for texts)", style: "max-width:150px" });
  const notice = el("div", { class: "notice" });
  const list = el("div");

  async function loadList() {
    const reps = await api("/api/salesreps");
    clearHeightLocked(list);
    if (reps.length === 0) list.appendChild(el("div", { class: "muted", text: "No sales reps added yet." }));
    reps.forEach((r) => {
      const initials = el("input", { value: r.initials || "", placeholder: "Initials", style: "max-width:70px" });
      initials.addEventListener("change", () => api(`/api/salesreps/${r.id}`, { method: "PATCH", body: JSON.stringify({ initials: initials.value }) }));
      const phone = el("input", { value: r.phone || "", placeholder: "Mobile", style: "width:128px;flex:none", "data-field": "phone" });
      const phoneNote = el("span", { class: "muted", style: "font-size:11px" });
      phone.addEventListener("change", async () => {
        try { const res = await api(`/api/salesreps/${r.id}`, { method: "PATCH", body: JSON.stringify({ phone: phone.value }) }); phone.value = res.phone || ""; phoneNote.textContent = phone.value ? "saved ✓" : "removed"; phoneNote.style.color = "var(--green)"; }
        catch (e) { phoneNote.textContent = e.message; phoneNote.style.color = "var(--red)"; }
        setTimeout(() => { phoneNote.textContent = ""; }, 3500);
      });
      const rate = el("input", { type: "number", value: r.commissionRate || 0, style: "max-width:70px" });
      const afterRate = el("input", { type: "number", value: r.afterHoursCommissionRate || 0, style: "max-width:70px" });
      rate.addEventListener("change", () => api(`/api/salesreps/${r.id}`, { method: "PATCH", body: JSON.stringify({ commissionRate: rate.value }) }));
      afterRate.addEventListener("change", () => api(`/api/salesreps/${r.id}`, { method: "PATCH", body: JSON.stringify({ afterHoursCommissionRate: afterRate.value }) }));
      const newPinInput = el("input", { type: "text", placeholder: "New PIN", style: "max-width:90px" });
      const resetNotice = el("span", { class: "muted", style: "font-size:11px" });
      list.appendChild(el("div", { class: "card row", style: "flex-wrap:wrap" }, [
        el("div", { style: "flex:1 1 140px;font-weight:500", text: r.name }),
        el("span", { class: "muted", style: "font-size:11.5px", text: "Initials:" }), initials,
        el("span", { class: "muted", style: "font-size:11.5px", text: "Mobile:" }), phone, phoneNote,
        el("span", { class: "muted", style: "font-size:11.5px", text: "In hours:" }), rate, el("span", { class: "muted", style: "font-size:11.5px", text: "%" }),
        el("span", { class: "muted", style: "font-size:11.5px;margin-left:8px", text: "After hours:" }), afterRate, el("span", { class: "muted", style: "font-size:11.5px", text: "%" }),
        newPinInput,
        el("button", { class: "ghost", onclick: async () => {
          if (!newPinInput.value.trim()) return;
          await api(`/api/salesreps/${r.id}`, { method: "PATCH", body: JSON.stringify({ pin: newPinInput.value.trim() }) });
          newPinInput.value = ""; resetNotice.textContent = "PIN reset ✓"; resetNotice.style.color = "var(--green)";
          setTimeout(() => { resetNotice.textContent = ""; }, 2500);
        }, text: "Reset PIN" }),
        resetNotice,
        el("button", { class: "icon-danger", onclick: async () => { if (!confirm(`Remove ${r.name}?\n\nThey will not be able to log in. They go to Removed people (More > People), and you can bring them back any time with their PIN, rates and history.`)) return; await api(`/api/salesreps/${r.id}`, { method: "DELETE" }); loadList(); }, text: "Remove" }),
      ]));
    });
  }

  content.appendChild(el("div", { class: "card" }, [
    el("div", { class: "muted", style: "margin-bottom:10px", text: "ADD SALES REP — this is the person who closed the deal, not the tech who worked it. Initials should match exactly what they type at the start of the appointment title (e.g. \"DG\" for Dmitriy Gumenyuk) — that's what the tracker uses to identify who booked a job. Their commission is on the base sale, only counted once a manager marks the appointment as arrived. The rate that applies depends on when the deal actually closed — during business hours (Mon–Sat, 9am–6pm Eastern) or after." }),
    el("div", { style: "display:flex;gap:8px;flex-wrap:wrap" }, [nameInput, initialsInput, pinInput, rateInput, afterRateInput, phoneInput,
      el("button", { class: "primary", onclick: async () => {
        try {
          await api("/api/salesreps", { method: "POST", body: JSON.stringify({ name: nameInput.value, initials: initialsInput.value, pin: pinInput.value, commissionRate: rateInput.value, afterHoursCommissionRate: afterRateInput.value, phone: phoneInput.value }) });
          nameInput.value = ""; initialsInput.value = ""; pinInput.value = ""; rateInput.value = ""; afterRateInput.value = ""; phoneInput.value = "";
          notice.className = "notice ok"; notice.textContent = "Added.";
          loadList();
        } catch (e) { notice.className = "notice err"; notice.textContent = e.message; }
      }, text: "Add" }),
    ]),
    notice,
  ]));
  content.appendChild(list);
  await loadList();
  await renderTextsCard(content);
}

// The owner's setup for texts to sales reps: the GHL address, a fallback number, the on/off switch, a test button, and the log of what was sent.
async function renderTextsCard(content) {
  const card = el("div", { class: "card", style: "margin-top:16px", "data-part": "texts" });
  content.appendChild(card);
  const fmt = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  async function draw(msg) {
    const t = await api("/api/owner/texts");
    card.innerHTML = "";
    const say = el("div", { style: "font-size:12.5px;min-height:16px;margin:8px 0" });
    const flash = (text, color) => { say.textContent = text; say.style.color = color || "var(--sub)"; };
    const url = el("input", { placeholder: t.webhookConfigured ? `Saved (${t.webhookMasked}). Paste a new address to replace it.` : "Paste the GHL workflow's webhook address (https://…)", style: "flex:1;min-width:240px", "data-field": "webhook" });
    const fb = el("input", { value: t.fallbackDisplay || "", placeholder: "Fallback mobile", style: "max-width:150px", "data-field": "fallback" });
    const testTo = el("input", { value: t.fallbackDisplay || "", placeholder: "Send the test to (mobile)", style: "max-width:190px", "data-field": "testto" });
    const run = async (fn, okText) => { try { await fn(); await draw({ text: okText, color: "var(--green)" }); } catch (e) { flash(e.message || "Something went wrong.", "var(--red)"); } };
    card.appendChild(el("div", { class: "row", style: "margin-bottom:6px" }, [
      el("div", { class: "muted", style: "flex:1", text: "TEXTS TO SALES REPS" }),
      el("span", { class: "appt-tag", style: `border-color:${t.enabled ? "var(--green)" : "var(--sub)"};color:${t.enabled ? "var(--green)" : "var(--sub)"}`, text: t.enabled ? "ON" : "OFF", "data-part": "texts-state" }),
    ]));
    card.appendChild(el("div", { class: "muted", style: "font-size:12.5px;line-height:1.55;margin-bottom:10px", text: "When a car is marked No-show or Cancelled for today, the sales rep on the job gets a text with the customer, car, time and number to call. This tracker decides when; GHL sends the text. A no-show text waits 20 seconds, so a mis-tap can be undone. A cancellation waits 3 minutes, in case it was really a reschedule. Only today's appointments, and one text per job. Follow-ups: when a rep adds a follow-up tag in GHL (like fu-fk-2h), they get a text with the contact's name and number when it's due." }));
    if (t.followUpsWaiting > 0) card.appendChild(el("div", { style: "font-size:12.5px;color:var(--amber);margin-bottom:6px", "data-part": "fu-waiting", text: `${t.followUpsWaiting} follow-up${t.followUpsWaiting !== 1 ? "s" : ""} waiting to be texted.` }));
    card.appendChild(el("div", { style: "display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px" }, [url, el("button", { class: "ghost", text: "Save address", onclick: () => run(() => api("/api/owner/texts", { method: "PUT", body: JSON.stringify({ webhookUrl: url.value }) }), "GHL address saved ✓") })]));
    card.appendChild(el("div", { style: "display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px" }, [fb, el("button", { class: "ghost", text: "Save fallback", onclick: () => run(() => api("/api/owner/texts", { method: "PUT", body: JSON.stringify({ fallbackPhone: fb.value }) }), "Fallback number saved ✓") }), el("span", { class: "muted", style: "font-size:11.5px", text: "gets the text when a job has no sales rep, or the rep has no mobile saved" })]));
    card.appendChild(el("div", { style: "display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:6px" }, [testTo, el("button", { class: "ghost", "data-part": "send-test", text: "Send a test text", onclick: async (ev) => {
      const btn = ev.currentTarget; btn.disabled = true; flash("Sending…");
      try { const r = await api("/api/owner/texts/test", { method: "POST", body: JSON.stringify({ phone: testTo.value }) }); await draw(r.status === "sent" ? { text: "Test sent ✓. Check that the phone got it.", color: "var(--green)" } : { text: `Not sent yet: ${r.reason || r.status}`, color: "var(--amber)" }); }
      catch (e) { flash(e.message, "var(--red)"); btn.disabled = false; }
    } }), el("button", { class: t.enabled ? "ghost" : "primary", "data-part": "toggle", text: t.enabled ? "Turn texts OFF" : "Turn texts ON", onclick: () => run(() => api("/api/owner/texts", { method: "PUT", body: JSON.stringify({ enabled: !t.enabled }) }), t.enabled ? "Texts are OFF." : "Texts are ON.") })]));
    card.appendChild(say);
    if (msg) flash(msg.text, msg.color);
    if (t.failed > 0) card.appendChild(el("div", { style: "font-size:12.5px;color:var(--red);margin-bottom:6px", text: `${t.failed} recent text${t.failed !== 1 ? "s" : ""} could not be sent. Check the GHL address and workflow.` }));
    card.appendChild(el("div", { class: "muted", style: "font-size:11.5px;margin:8px 0 4px", text: "RECENT TEXTS" }));
    if (t.log.length === 0) card.appendChild(el("div", { class: "muted", style: "font-size:12.5px", text: "Nothing yet." }));
    t.log.slice(0, 12).forEach((x) => {
      const col = x.status === "sent" ? "var(--green)" : x.status === "failed" ? "var(--red)" : x.status === "pending" ? "var(--amber)" : "var(--sub)";
      const label = x.status === "sent" ? "Sent ✓" : x.status === "failed" ? "Failed" : x.status === "pending" ? "Waiting" : x.status === "cancelled" ? "Cancelled" : "Not sent";
      const what = x.kind === "test" ? "Test" : x.kind === "follow_up" ? "Follow-up" : x.kind === "cancelled" ? "Cancelled" : "No-show";
      card.appendChild(el("div", { style: "border-top:0.5px solid var(--border);padding:7px 0;font-size:12.5px", "data-part": "log-row" }, [
        el("div", { class: "row" }, [el("div", { style: "flex:1", text: `${what}${x.customerName ? " · " + x.customerName : ""}${x.toName ? " → " + x.toName : ""}${x.toDisplay ? " " + x.toDisplay : ""}` }), el("span", { style: `color:${col};font-weight:600`, text: label })]),
        el("div", { class: "muted", style: "font-size:11.5px", text: `${x.status === "pending" && x.kind === "follow_up" && x.dueAt ? "Due " + fmt.format(new Date(x.dueAt)) + " · set " : ""}${fmt.format(new Date(x.at))}${x.reason ? " · " + x.reason : ""}` }),
      ]));
    });
  }
  await draw();
}

// ---------------- Attendance — who showed up, who didn't, who worked a half day ----------------
async function renderAttendance(content) {
  const dayBody = el("div");
  const nav = renderDayNav((params) => loadDay(params));
  async function loadDay(params) {
    const date = (params || nav.getParams()).date;
    const people = await api(`/api/manager/attendance?date=${date}`);
    clearHeightLocked(dayBody);
    if (people.length === 0) { dayBody.appendChild(el("div", { class: "muted", text: "No employees or managers added yet." })); return; }
    people.forEach((p) => {
      const statusBtn = (value, label, color) => {
        const active = p.status === value;
        return el("button", {
          class: "tab-btn" + (active ? " active" : ""),
          style: "border-color:" + (active ? color : "var(--border)") + ";color:" + (active ? color : "var(--sub)"),
          onclick: async () => {
            await api("/api/manager/attendance", { method: "POST", body: JSON.stringify({ personType: p.type, personId: p.id, date, status: active ? null : value }) });
            loadDay();
          },
          text: (active ? "✓ " : "") + label,
        });
      };
      const startInput = el("input", { type: "time", value: p.startTime || "", style: "max-width:110px" });
      const endInput = el("input", { type: "time", value: p.endTime || "", style: "max-width:110px" });
      const saveTimes = async () => {
        await api("/api/manager/attendance", { method: "POST", body: JSON.stringify({ personType: p.type, personId: p.id, date, startTime: startInput.value, endTime: endInput.value }) });
      };
      startInput.addEventListener("change", saveTimes);
      endInput.addEventListener("change", saveTimes);

      dayBody.appendChild(el("div", { class: "card" }, [
        el("div", { class: "row", style: "margin-bottom:8px" }, [
          el("div", {}, [
            el("div", { style: "font-weight:500", text: p.name }),
            el("div", { class: "muted", style: "font-size:11.5px", text: p.type === "manager" ? "Manager" : "Employee" }),
          ]),
          el("div", { style: "display:flex;gap:8px" }, [
            statusBtn("present", "Present", "var(--green)"),
            statusBtn("half_day", "Half day", "var(--amber)"),
            statusBtn("absent", "Absent", "var(--red)"),
          ]),
        ]),
        el("div", { style: "display:flex;gap:8px;align-items:center" }, [
          el("span", { class: "muted", style: "font-size:11.5px", text: "In:" }), startInput,
          el("span", { class: "muted", style: "font-size:11.5px", text: "Out:" }), endInput,
          el("span", { class: "muted", style: "font-size:10.5px", text: "usually 9–5 or 9–6, only fill in if it was different" }),
        ]),
      ]));
    });
  }

  const summaryBody = el("div");
  let attSchedule;
  if (session.role === "owner") { try { const sc = await api("/api/owner/pay-schedule"); attSchedule = { periods: sc.periods, today: sc.today, mode: "containing", currentIndex: sc.containingIndex }; } catch (e) { attSchedule = undefined; } }
  const summaryPicker = renderPeriodPicker((params) => loadSummary(params), "payperiod", undefined, attSchedule);
  async function loadSummary(params) {
    const p = params || summaryPicker.getParams();
    const qs = new URLSearchParams(p).toString();
    const rows = await api(`/api/owner/attendance-summary?${qs}`);
    clearHeightLocked(summaryBody);
    if (rows.length === 0) { summaryBody.appendChild(el("div", { class: "muted", text: "No one added yet." })); return; }
    const table = el("table", {}, [
      el("tr", {}, [el("th", { text: "Name" }), el("th", { text: "Present" }), el("th", { text: "Half day" }), el("th", { text: "Absent" })]),
      ...rows.map((r) => el("tr", {}, [
        el("td", { text: r.name }),
        el("td", { class: "mono", style: "color:var(--green)", text: r.present }),
        el("td", { class: "mono", style: "color:var(--amber)", text: r.halfDay }),
        el("td", { class: "mono", style: "color:var(--red)", text: r.absent }),
      ])),
    ]);
    summaryBody.appendChild(table);
  }

  content.appendChild(el("div", { class: "muted", style: "margin-bottom:8px;font-size:11.5px;letter-spacing:0.04em", text: "ATTENDANCE SUMMARY — DAYS PRESENT, HALF-DAY, AND MISSED" }));
  content.appendChild(summaryPicker.el);
  content.appendChild(summaryBody);
  content.appendChild(el("div", { class: "muted", style: "margin:20px 0 8px;font-size:11.5px;letter-spacing:0.04em", text: "MARK TODAY (OR ANY DAY)" }));
  content.appendChild(nav.el);
  content.appendChild(dayBody);
  await loadDay();
  try { await loadSummary(); } catch (e) { if (session.role === "owner") throw e; } // the summary is owner-only data; for a manager it just stays empty, as it always did
}

// ---------------- Cleanup — find and fix every job missing a price or a sales rep ----------------
// ---------- Redos: who gets the most, and the redo section on each appointment ----------
const redoShort = (r) => (r || "").replace(/ \(.*\)$/, "");
function renderRedoSection(job, onDone) {
  const wrap = el("div", { "data-part": "redo", style: "margin-top:12px;border-top:0.5px solid var(--border);padding-top:10px" });
  const box = el("div"); wrap.appendChild(box);
  const run = (fn) => async () => { try { await fn(); onDone(); } catch (e) { if (e && e.message) alert(e.message); } };
  function draw(d) {
    box.innerHTML = "";
    box.appendChild(el("div", { class: "muted", style: "font-size:11.5px;margin-bottom:4px", text: "REDOS" }));
    if (d.redoOf) {
      box.appendChild(el("div", { style: "font-size:13px", "data-part": "redo-of", text: `This is a redo of: ${d.redoOf.car} (${d.redoOf.date}). Counted against ${d.redoOf.people || "nobody"}.` }));
      box.appendChild(el("button", { class: "ghost", "data-act": "redo-unlink", style: "font-size:12px;margin-top:6px", text: "Not linked correctly? Unlink", onclick: run(() => api(`/api/manager/redos/${d.redoOf.eventId}`, { method: "DELETE" })) }));
      return;
    }
    if (job.isRedo) {
      box.appendChild(el("div", { style: "font-size:13px;color:var(--warn);margin-bottom:6px", text: "This redo isn't linked to the original job yet, so nobody is counted for it. Which job did it come from?" }));
      d.candidates.forEach((c) => box.appendChild(el("button", { class: "ghost", "data-act": "redo-link", style: "display:block;font-size:12.5px;margin:0 0 6px;text-align:left", text: `${c.car} on ${c.date} (${c.people || "no tech"})`,
        onclick: run(() => api(`/api/manager/jobs/${c.id}/redo`, { method: "POST", body: JSON.stringify({ reason: "Not set yet", redoSaleId: job.id }) })) })));
      if (!d.candidates.length) box.appendChild(el("div", { class: "muted", style: "font-size:12.5px;margin-bottom:6px", text: "No earlier finished job for this customer was found. Open the original job and use \"Car came back for a redo\" there." }));
      box.appendChild(el("button", { class: "ghost", "data-act": "redo-dismiss", style: "font-size:12px", text: "No original job (don't track)", onclick: run(() => api("/api/manager/redos/dismiss", { method: "POST", body: JSON.stringify({ saleId: job.id }) })) }));
      return;
    }
    d.events.forEach((e) => box.appendChild(el("div", { class: "row", "data-part": "redo-event", style: "align-items:flex-start;gap:8px;margin-bottom:6px" }, [
      el("div", { style: "flex:1;min-width:0;font-size:13px" }, [el("div", { text: `${e.date} \u00B7 ${redoShort(e.reason)}${e.notFault ? " \u00B7 not the tech's fault" : ""}` }), el("div", { class: "muted", style: "font-size:11.5px", text: `${e.people.map((p) => p.name).join(", ") || "nobody"}${e.note ? " \u00B7 " + e.note : ""}` })]),
      el("button", { class: "icon-danger", style: "font-size:11.5px;padding:4px 9px", text: "Remove", onclick: run(async () => { if (!confirm("Remove this redo?")) throw new Error(""); await api(`/api/manager/redos/${e.id}`, { method: "DELETE" }); }) })])));
    const form = el("div", { style: "display:none;margin-top:6px", "data-part": "redo-form" });
    const open = el("button", { class: "ghost", "data-act": "redo-open", text: "Car came back for a redo", onclick: () => { form.style.display = form.style.display === "none" ? "block" : "none"; if (form.style.display === "block" && !form.firstChild) buildForm(d, form); } });
    box.appendChild(open); box.appendChild(form);
  }
  function buildForm(d, form) {
    const reason = el("select", { "data-field": "redo-reason", style: "width:100%;margin-bottom:6px" }, [el("option", { value: "", text: "What went wrong?" }), ...d.reasons.filter((r) => r !== "Not set yet").map((r) => el("option", { value: r, text: r }))]);
    const note = el("input", { type: "text", "data-field": "redo-note", placeholder: "Note (optional): which window, what you saw", style: "width:100%;margin-bottom:6px" });
    const checks = d.roster.map((p) => { const cb = el("input", { type: "checkbox", checked: "true", "data-person": `${p.type}:${p.id}` }); cb.checked = true; return [cb, p]; });
    const who = el("div", { style: "margin-bottom:6px" }, [el("div", { class: "muted", style: "font-size:11.5px", text: "WHO IS THIS COUNTED AGAINST?" }), ...checks.map(([cb, p]) => el("label", { style: "display:flex;gap:8px;align-items:center;font-size:13.5px;padding:3px 0" }, [cb, el("span", { text: p.name + (p.type === "manager" ? " (manager)" : "") })]))]);
    const nf = el("input", { type: "checkbox", "data-field": "redo-notfault" });
    const date = el("input", { type: "date", "data-field": "redo-date", value: new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" }), style: "margin-bottom:6px" });
    const msg = el("div", { style: "font-size:12px;min-height:14px;color:var(--red);margin-bottom:4px" });
    async function save(confirmDuplicate) {
      msg.textContent = "";
      if (!reason.value) { msg.textContent = "Pick what went wrong."; return; }
      try { await api(`/api/manager/jobs/${job.id}/redo`, { method: "POST", body: JSON.stringify({ reason: reason.value, note: note.value, notFault: nf.checked, date: date.value, confirmDuplicate, people: checks.filter(([cb]) => cb.checked).map(([, p]) => `${p.type}:${p.id}`) }) }); onDone(); }
      catch (e) { if (e.data && e.data.needsConfirm && confirm(e.message)) return save(true); msg.textContent = e.message || "Couldn't save that."; }
    }
    form.appendChild(reason); form.appendChild(note); form.appendChild(who);
    form.appendChild(el("label", { style: "display:flex;gap:8px;align-items:center;font-size:13.5px;padding:3px 0;margin-bottom:6px" }, [nf, el("span", { text: "Not the tech's fault (customer damage, etc.). Record it, but don't count it against anyone." })]));
    form.appendChild(el("div", { class: "muted", style: "font-size:11.5px", text: "DATE IT CAME BACK" })); form.appendChild(date); form.appendChild(msg);
    form.appendChild(el("button", { class: "primary", "data-act": "redo-save", text: "Save redo", onclick: () => save(false) }));
  }
  api(`/api/manager/jobs/${job.id}/redos`).then(draw, () => { box.textContent = ""; });
  return wrap;
}
// The owner picks which GHL calendar is the Redo calendar. Anything booked on it is a free redo, linked to the car's earlier job and the techs who worked it.
function redoCalendarCard(onChange) {
  const box = el("div", { class: "card", "data-part": "redo-calendar-card" }), msg = el("div", { style: "font-size:13px;min-height:16px;margin-top:8px" });
  const say = (t, c) => { msg.textContent = t; msg.style.color = c || "var(--sub)"; };
  async function set(calendarId, isRedo, confirmMany) {
    try { const r = await api("/api/owner/redo-calendars", { method: "POST", body: JSON.stringify({ calendarId, isRedo, confirmMany }) }); await draw(); say(isRedo ? `Done. Every booking on this calendar from now on is a free redo.${r.flagged ? ` ${r.flagged} existing booking${r.flagged === 1 ? "" : "s"} marked as redos, ${r.linked} linked to the original job.` : ""}` : "Turned off. New bookings on it are treated as normal jobs. Redos already marked stay as they are.", "var(--green)"); if (onChange) onChange(); }
    catch (e) { if (e && e.data && e.data.count && confirm(`${e.message}\n\nIt has ${e.data.count} bookings. Only continue if this really is your Redo calendar. Mark all of them as free redos?`)) return set(calendarId, isRedo, true); say(e.message || "Couldn't save that.", "var(--red)"); }
  }
  async function draw() {
    const d = await api("/api/owner/redo-calendars"); box.innerHTML = "";
    box.appendChild(el("div", { style: "font-weight:600;margin-bottom:4px", text: "Redo calendar" }));
    box.appendChild(el("div", { class: "muted", style: "font-size:13px;margin-bottom:10px", text: "Anything booked on your Redo calendar counts as a redo: it's free (no revenue or commission), and it's linked to the car's earlier job so it counts against the techs who worked it. Book a test redo on that calendar in GHL, then pick it below." }));
    if (!d.calendars.length) box.appendChild(el("div", { class: "muted", style: "font-size:13px", text: "No bookings with a calendar yet. Book a test appointment on your Redo calendar in GHL (copy the original job's title), then come back here." }));
    d.calendars.forEach((c) => box.appendChild(el("div", { class: "row", "data-part": "redo-calendar-row", style: "padding:8px 0;border-top:1px solid var(--line);gap:10px;align-items:center" }, [
      el("div", { style: "min-width:0;flex:1" }, [
        el("div", { style: "font-size:14px;font-weight:600" , text: `Calendar \u2026${String(c.calendarId).slice(-6)}${c.isRedo ? "  \u2713 REDO CALENDAR" : ""}`, ...(c.isRedo ? { class: "redo-on" } : {}) }),
        el("div", { class: "muted", style: "font-size:12px;overflow-wrap:anywhere", text: c.last ? `${c.bookings} booking${c.bookings === 1 ? "" : "s"} \u00B7 last: ${c.last.car || c.last.customerName || "(no title)"} \u00B7 ${formatDateTime(c.last.date)}` : "No bookings yet" }),
      ]),
      el("button", { class: c.isRedo ? "ghost" : "primary", "data-act": c.isRedo ? "redo-cal-off" : "redo-cal-on", style: "font-size:12.5px;padding:6px 12px;white-space:nowrap", text: c.isRedo ? "Turn off" : "This is my Redo calendar", onclick: () => set(c.calendarId, !c.isRedo) }),
    ])));
    box.appendChild(msg);
    box.appendChild(backfillPart());
  }
  // One-time catch-up: pull the appointments already sitting on the shop's Redo calendars out of GHL (tint, coating...). Preview first, then import. Safe to run again: nothing is imported twice.
  function backfillPart() {
    const part = el("div", { "data-part": "redo-backfill", style: "margin-top:14px;padding-top:12px;border-top:1px solid var(--line)" }), out = el("div", { style: "font-size:13px;margin-top:8px;white-space:pre-wrap" });
    part.appendChild(el("div", { style: "font-weight:600;margin-bottom:4px", text: "Pull in redo appointments already in GHL" }));
    part.appendChild(el("div", { class: "muted", style: "font-size:12.5px;margin-bottom:8px", text: "Tick every Redo calendar (tint, coating...), pick the dates, and press Preview. Nothing changes until you press Import." }));
    const list = el("div"), today = new Date(), iso = (d) => d.toISOString().slice(0, 10);
    const from = el("input", { type: "date", value: iso(new Date(today.getTime() - 365 * 86400000)), "data-field": "bf-from" }), to = el("input", { type: "date", value: iso(new Date(today.getTime() + 120 * 86400000)), "data-field": "bf-to" });
    let cals = [];
    const chosen = () => cals.filter((c) => c.box.checked).map((c) => c.id);
    async function run(apply) {
      const ids = chosen(); if (!ids.length) { out.style.color = "var(--red)"; out.textContent = "Tick at least one calendar."; return; }
      out.style.color = "var(--sub)"; out.textContent = apply ? "Importing. This can take a minute..." : "Looking in GHL...";
      try {
        const r = await api("/api/owner/ghl-redo-backfill", { method: "POST", body: JSON.stringify({ calendarIds: ids, from: from.value, to: to.value, apply }) });
        const s = r.summary;
        out.style.color = "var(--green)";
        out.textContent = apply ? `Imported ${r.imported}. (${s.alreadyThere} were already here, ${s.cancelled} cancelled ones skipped.) ${r.needsLinking} still need linking to the original job in the Redos screen.`
          : `Found ${s.found} appointments: ${s.toImport} would be imported, ${s.alreadyThere} already here, ${s.cancelled} cancelled (skipped).` + (s.toImport ? "  Press Import to add them." : "");
        if (apply && onChange) onChange();
      } catch (e) { out.style.color = "var(--red)"; out.textContent = e.message || "That didn't work."; }
    }
    api("/api/owner/ghl-calendars").then((d) => {
      cals = (d.calendars || []).map((c) => ({ id: c.id, box: el("input", { type: "checkbox", checked: /redo/i.test(c.name || "") ? true : undefined }) , name: c.name }));
      cals.forEach((c) => list.appendChild(el("label", { style: "display:flex;gap:8px;align-items:center;padding:3px 0;font-size:14px" }, [c.box, el("span", { text: c.name || c.id })])));
    }).catch((e) => list.appendChild(el("div", { class: "muted", style: "font-size:12.5px", text: (e && e.message) || "Couldn't read the GHL calendars." })));
    part.appendChild(list);
    part.appendChild(el("div", { style: "display:flex;gap:8px;align-items:center;margin-top:8px;flex-wrap:wrap" }, [el("span", { class: "muted", style: "font-size:12.5px", text: "From" }), from, el("span", { class: "muted", style: "font-size:12.5px", text: "to" }), to]));
    part.appendChild(el("div", { style: "display:flex;gap:8px;margin-top:10px" }, [
      el("button", { class: "ghost", "data-act": "redo-backfill-preview", style: "font-size:12.5px;padding:6px 12px", text: "Preview", onclick: () => run(false) }),
      el("button", { class: "primary", "data-act": "redo-backfill-import", style: "font-size:12.5px;padding:6px 12px", text: "Import", onclick: () => run(true) }),
    ]));
    part.appendChild(out);
    return part;
  }
  draw().catch(() => box.remove()); return box;
}

// Find the original job for a redo under ANY customer, from right where the redo is listed. Type a name, a phone number, a car or a tech; tap the job it came from.
function redoFinder(redo, onLinked) {
  const box = el("div", { "data-part": "redo-finder", style: "margin-top:8px;padding:10px;border:1px solid var(--line);border-radius:12px" });
  const input = el("input", { type: "search", "data-field": "finder-q", placeholder: "Customer name, phone, car or tech", "aria-label": "Find the original job", value: redo.customerName || "", style: "width:100%;font-size:16px;box-sizing:border-box" });
  const list = el("div", { style: "margin-top:8px" });
  box.appendChild(el("div", { class: "muted", style: "font-size:11.5px;margin-bottom:6px", text: "Search ANY customer. Only cars that were worked and finished before this redo are listed." })); box.appendChild(input); box.appendChild(list);
  let timer = 0, token = 0;
  async function search() {
    const mine = ++token, q = input.value.trim(); list.innerHTML = "";
    if (q.length < 2) { list.appendChild(el("div", { class: "muted", "data-part": "finder-hint", style: "font-size:12.5px", text: "Type at least 2 letters or a few digits of the phone number." })); return; }
    let r; try { r = await api(`/api/manager/redos/find-original?redoId=${encodeURIComponent(redo.saleId)}&q=${encodeURIComponent(q)}`); } catch (e) { list.appendChild(el("div", { class: "muted", style: "font-size:12.5px", text: e.message || "Couldn't search." })); return; }
    if (mine !== token) return;
    if (!r.results.length) { list.appendChild(el("div", { class: "muted", "data-part": "finder-empty", style: "font-size:12.5px", text: "No finished job matches that. Try the phone number, the last name, or the car." })); return; }
    r.results.forEach((o) => list.appendChild(el("button", { type: "button", class: "ghost", "data-act": "finder-pick", "data-id": o.id, ...(o.linkable ? {} : { disabled: true }), style: "display:block;width:100%;text-align:left;margin:0 0 6px;font-size:12.5px;min-height:44px;padding:8px 10px;white-space:normal", onclick: async () => {
      if (!confirm(`Link this redo to:\n\n${o.car}\n${o.customerName || "(no name)"} \u00B7 ${o.date}\n\nIt will count against: ${o.people}.`)) return;
      try { await api(`/api/manager/jobs/${o.id}/redo`, { method: "POST", body: JSON.stringify({ reason: "Not set yet", redoSaleId: redo.saleId }) }); await onLinked(); } catch (e) { alert(e.message || "Couldn't link it."); } } }, [
      el("div", { style: "font-weight:500;overflow-wrap:anywhere", text: o.car }),
      el("div", { class: "muted", style: "font-size:11.5px", text: `${o.customerName || "(no name)"} \u00B7 ${o.customerPhone || "no phone"} \u00B7 ${o.date}` }),
      el("div", { class: "muted", style: "font-size:11.5px", text: o.linkable ? `Worked by ${o.people}` : "No tech is recorded on this job, so it can't be linked" })])));
  }
  input.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(search, 300); });
  setTimeout(() => { input.focus(); search(); }, 0);
  return box;
}


// Shows what the automatic GHL value update has done (or would do): owner only.
// Shop details: the per-shop things that used to be Railway variables. Saves instantly, no restart.
async function renderShopSettings(content) {
  content.appendChild(el("h3", { style: "margin:0 0 6px", text: "Shop details" }));
  content.appendChild(el("div", { class: "muted", style: "font-size:13px;margin-bottom:12px;line-height:1.45", text: "These print on this shop's invoices and control its GHL value updates. Change them any time; they save right away with no restart." }));
  const out = el("div"); content.appendChild(out); out.appendChild(el("div", { class: "muted", text: "Loading..." }));
  let d; try { d = await api("/api/owner/shop-settings"); } catch (e) { out.innerHTML = ""; out.appendChild(el("div", { style: "color:var(--red)", text: e.message })); return; }
  out.innerHTML = "";
  const field = (label, key, ph, hint) => {
    const input = el("input", { type: "text", value: d.settings[key] || "", placeholder: d.inUse[key] && !d.settings[key] ? d.inUse[key] : ph, "data-field": key, style: "width:100%;box-sizing:border-box;min-height:44px;font-size:16px;padding:8px 10px;border-radius:10px;background:var(--bg);color:var(--text);border:1px solid var(--border);margin:4px 0 2px" });
    return { input, node: el("div", { style: "margin-bottom:12px" }, [el("div", { style: "font-size:13px;font-weight:600", text: label }), input, hint ? el("div", { class: "muted", style: "font-size:11.5px", text: hint }) : null]) };
  };
  const f = { address: field("Address on invoices", "address", "123 Main St, City, ST 00000"), phone: field("Phone on invoices", "phone", "(555) 555-5555"),
    reviewLink: field("Google review link", "reviewLink", "https://g.page/r/.../review", "Shows as a button on invoices. Leave blank for none."),
    taxRate: field("Sales tax % on invoices", "taxRate", "6.625", "Shown on invoices as already inside the price. Blank = no tax line."),
    invoicePrefix: field("Invoice letters", "invoicePrefix", d.nextInvoice.split("-")[0], `Next invoice number: ${d.nextInvoice}`), valueFrom: field("GHL values: only jobs on or after", "valueFrom", "2026-12-05", "Blank = the last 60 days. Date like 2026-12-05.") };
  const card = el("div", { class: "card", style: "margin:0 0 12px" }); out.appendChild(card);
  ["address", "phone", "reviewLink", "taxRate", "invoicePrefix"].forEach((k) => card.appendChild(f[k].node));
  const mode = el("select", { "data-field": "valueSync", style: "width:100%;min-height:44px;font-size:16px;padding:8px 10px;border-radius:10px;background:var(--bg);color:var(--text);border:1px solid var(--border);margin:4px 0 2px" }, [
    el("option", { value: "", text: `Use the Railway setting (currently ${d.inUse.valueSync.toUpperCase()})` }), el("option", { value: "off", text: "Off: do nothing" }), el("option", { value: "log", text: "Log only: show what it would change" }), el("option", { value: "on", text: "On: update GHL values" })]);
  mode.value = d.settings.valueSync || "";
  const card2 = el("div", { class: "card", style: "margin:0 0 12px" }, [el("div", { style: "font-size:13px;font-weight:600", text: "Update GHL opportunity values" }), mode, el("div", { class: "muted", style: "font-size:11.5px;margin-bottom:12px", text: d.ghlConnected ? "GHL is connected for this shop." : "GHL isn't connected for this shop (token not set in Railway)." }), f.valueFrom.node]);
  out.appendChild(card2);
  const calMode = el("select", { "data-field": "calSync", style: "width:100%;min-height:44px;font-size:16px;padding:8px 10px;border-radius:10px;background:var(--bg);color:var(--text);border:1px solid var(--border);margin:4px 0 2px" }, [
    el("option", { value: "", text: `Standard (currently ${{ on: "BOTH WAYS", pull: "GHL TO TRACKER ONLY", off: "OFF" }[d.inUse.calSync] || "BOTH WAYS"})` }), el("option", { value: "on", text: "Both ways: a time or title changed here is sent to GHL" }), el("option", { value: "pull", text: "GHL to tracker only" }), el("option", { value: "off", text: "Off" })]);
  calMode.value = d.settings.calSync || "";
  out.appendChild(el("div", { class: "card", style: "margin:0 0 12px" }, [el("div", { style: "font-size:13px;font-weight:600", text: "Calendar sync with GHL" }), calMode, el("div", { class: "muted", style: "font-size:11.5px;line-height:1.4", text: "Whichever side changed an appointment's time or title last wins. A change made here is sent to the GHL appointment with customer notifications turned off." })]));
  const status = el("div", { style: "font-size:13px;min-height:18px;margin:6px 0" });
  const save = el("button", { class: "jc-big pri", "data-act": "shop-settings-save", style: "width:100%", text: `Save for ${d.label}`, onclick: async () => {
    save.disabled = true; status.style.color = "var(--sub)"; status.textContent = "Saving...";
    try { await api("/api/owner/shop-settings", { method: "PUT", body: JSON.stringify({ address: f.address.input.value, phone: f.phone.input.value, reviewLink: f.reviewLink.input.value, taxRate: f.taxRate.input.value, invoicePrefix: f.invoicePrefix.input.value, valueSync: mode.value, valueFrom: f.valueFrom.input.value, calSync: calMode.value }) }); status.style.color = "var(--green)"; status.textContent = "Saved. It's in use now."; }
    catch (e) { status.style.color = "var(--red)"; status.textContent = e.message; }
    save.disabled = false;
  } });
  out.appendChild(save); out.appendChild(status);
  out.appendChild(serverSpeedCard());
  out.appendChild(dataAccessCard());
}
// Owner > Shop details > Server speed: what is slowing this shop down, in plain words, plus the switch for live screen updates.
// Owner > Shop details > Data access: keys for another system to READ this shop's data (it can never change anything), and the one-click "Export all data" zip.
function dataAccessCard() {
  const card = el("div", { class: "card", "data-part": "data-access", style: "margin:14px 0 0" }), list = el("div"), msg = el("div", { style: "font-size:12.5px;margin-top:8px;overflow-wrap:anywhere" }), fresh = el("div");
  const say = (t, bad) => { msg.style.color = bad ? "var(--red)" : "var(--sub)"; msg.textContent = t; };
  const when = (iso) => iso ? formatDateTime(iso) : "never";
  const draw = async () => {
    let r; try { r = await api("/api/owner/api-keys"); } catch (e) { list.textContent = e.message; return; }
    list.innerHTML = "";
    if (!r.keys.length) list.appendChild(el("div", { class: "muted", style: "font-size:12.5px", text: "No keys yet." }));
    r.keys.forEach((k) => list.appendChild(el("div", { "data-part": "api-key", style: `border-top:1px solid var(--line);padding:8px 0;${k.revokedAt ? "opacity:.5" : ""}` }, [
      el("div", { style: "display:flex;justify-content:space-between;gap:8px;align-items:center" }, [
        el("div", { style: "font-weight:600;font-size:13px", text: k.name + (k.revokedAt ? " (revoked)" : "") }),
        k.revokedAt ? null : el("button", { class: "ghost", "data-act": "api-revoke", style: "font-size:12px;padding:4px 10px;color:var(--red)", text: "Revoke", onclick: async () => { if (!confirm(`Revoke "${k.name}"? Anything using it stops working right away.`)) return; try { await api(`/api/owner/api-keys/${k.id}`, { method: "DELETE" }); fresh.innerHTML = ""; draw(); } catch (e) { say(e.message, true); } } })]),
      el("div", { class: "muted", style: "font-size:11.5px", text: `Read only · ends ...${k.last4} · made ${when(k.createdAt)} · last used ${when(k.lastUsedAt)} · ${k.uses} calls` })])));
    if (r.recent.length) { const rec = el("div", { class: "muted", style: "font-size:11.5px;margin-top:8px", "data-part": "api-recent" }); rec.appendChild(el("div", { style: "font-weight:600", text: "Recent calls (since the last restart)" })); r.recent.slice(0, 8).forEach((x) => rec.appendChild(el("div", { text: `${formatDateTime(x.at)} · ${x.key} · ${x.method} ${x.path} · ${x.status}` }))); list.appendChild(rec); }
  };
  const nameIn = el("input", { type: "text", placeholder: "Who or what will use it, e.g. Sales OS", maxlength: "40", "data-field": "api-key-name", style: "flex:1;min-width:0;min-height:40px;box-sizing:border-box" });
  const make = el("button", { class: "primary", "data-act": "api-create", text: "Create key", onclick: async () => {
    make.disabled = true; try { const r = await api("/api/owner/api-keys", { method: "POST", body: JSON.stringify({ name: nameIn.value }) }); nameIn.value = ""; say("");
      fresh.innerHTML = ""; fresh.appendChild(el("div", { "data-part": "api-new-key", style: "border:1px solid var(--warn);border-radius:10px;padding:10px;margin-top:10px" }, [
        el("div", { style: "font-size:13px;font-weight:600", text: `Key for ${r.name}: copy it now, it is not shown again` }),
        el("div", { style: "font-family:monospace;font-size:12.5px;word-break:break-all;margin:6px 0", text: r.key }),
        el("button", { class: "ghost", "data-act": "api-copy", text: "Copy", onclick: (e) => { navigator.clipboard && navigator.clipboard.writeText(r.key).then(() => { e.target.textContent = "Copied"; }); } })]));
      draw(); } catch (e) { say(e.message, true); } make.disabled = false; } });
  const exp = el("button", { class: "ghost", "data-act": "data-export", text: "Export all data (zip)", onclick: async () => {
    exp.disabled = true; say("Building the export...");
    try { const r = await fetch("/api/owner/data-export.zip", { credentials: "same-origin" });
      if (!r.ok) { let m = "The export didn't work."; try { m = (await r.json()).error || m; } catch (e) { /* not json */ } throw new Error(m); }
      const blob = await r.blob(), a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = ((r.headers.get("Content-Disposition") || "").match(/filename="([^"]+)"/) || [])[1] || "export.zip"; document.body.appendChild(a); a.click(); a.remove(); say("Downloaded. It has every table as CSV and JSON, a manifest and the README.");
    } catch (e) { say(e.message, true); } exp.disabled = false; } });
  card.appendChild(el("div", { style: "font-size:13px;font-weight:600", text: "Data access for other systems" }));
  card.appendChild(el("div", { class: "muted", style: "font-size:12px;margin:2px 0 8px;line-height:1.45" }, [el("span", { text: `A key lets another system READ this shop's jobs, reps and outcomes. It can't change anything, and it can't reach settings, PINs, payroll or this tracker's code. Each shop has its own address and its own keys. This shop's address is ` }), el("b", { text: location.origin + "/api/v1" }), el("span", { text: ". Docs: " }), el("a", { href: "/api/v1/readme", target: "_blank", rel: "noopener", style: "color:inherit;text-decoration:underline", text: "read me" }), el("span", { text: " \u00b7 " }), el("a", { href: "/api/v1/openapi.json", target: "_blank", rel: "noopener", style: "color:inherit;text-decoration:underline", text: "OpenAPI" }), el("span", { text: ". Customer names, phones and emails are never included." })]));
  card.appendChild(el("div", { style: "display:flex;gap:8px" }, [nameIn, make]));
  card.appendChild(fresh); card.appendChild(list);
  card.appendChild(el("div", { style: "margin-top:10px" }, [exp])); card.appendChild(msg);
  draw();
  return card;
}
function serverSpeedCard() {
  const body = el("div", { style: "font-size:12.5px;line-height:1.55;margin-top:8px;overflow-wrap:anywhere" });
  const btn = el("button", { class: "ghost", "data-act": "speed-check", text: "Check speed now" });
  const live = el("button", { class: "ghost", "data-act": "live-toggle", style: "margin-left:8px", text: "Live screens: ..." });
  const show = (h) => {
    live.textContent = h.live ? "Live screens: ON (tap to turn off)" : "Live screens: OFF (tap to turn on)"; live.dataset.on = h.live ? "1" : "0";
    body.innerHTML = "";
    const row = (t, warn) => body.appendChild(el("div", { style: warn ? "color:var(--warn)" : "color:var(--sub)", text: t }));
    row(`Data file: ${h.dbMB} MB. Reading it takes ${h.loadMs} ms, and almost every tap or screen does that once or more. ${h.jobs} jobs, ${h.edits} edit-history lines.`, h.loadMs > 150);
    row(`Last hour: ${h.requests} requests. Typical ${h.typicalMs} ms, slower ones ${h.slowMs} ms, worst ${h.worstMs} ms.`, h.slowMs > 1000);
    row(h.sampleMinutes ? `Server froze for over a fifth of a second ${h.froze} times in the last ${h.sampleMinutes} min (worst ${h.frozeWorstMs} ms).` : "Not enough time yet to measure freezes. Check again in a few minutes.", h.froze > 10);
    row(`Open screens right now: ${h.screens}. Value re-check running: ${h.sweeping || h.valueBusy ? "yes" : "no"}.`, h.sweeping || h.valueBusy);
    if (h.heavy.length) { row("Where the server's time goes (last hour):"); h.heavy.forEach((x) => row(`  ${x.path}: ${x.calls} calls, ${x.totalSec} s total, worst ${x.maxMs} ms`)); }
    if (h.slowest.length) { row("Slowest right now:"); h.slowest.forEach((x) => row(`  ${x.path}: ${x.ms} ms, ${x.minutesAgo} min ago`)); }
  };
  const check = async () => { btn.disabled = true; try { show(await api("/api/owner/server-health")); } catch (e) { body.textContent = e.message; } btn.disabled = false; };
  btn.onclick = check;
  live.onclick = async () => { live.disabled = true; try { await api("/api/owner/live-toggle", { method: "POST", body: JSON.stringify({ on: live.dataset.on !== "1" }) }); } catch (e) { body.textContent = e.message; } live.disabled = false; check(); };
  setTimeout(check, 0);
  return el("div", { class: "card", style: "margin:14px 0 0" }, [el("div", { style: "font-size:13px;font-weight:600", text: "Server speed" }), el("div", { class: "muted", style: "font-size:12px;margin:2px 0 8px", text: "If this shop feels slow, tap Check speed now and send me a screenshot. Turning live screens off stops screens from refreshing themselves, which is the first thing to try if it lags." }), btn, live, body]);
}
async function renderGhlValuesList(content) {
  content.appendChild(el("h3", { style: "margin:0 0 6px", text: "GHL values" }));
  content.appendChild(el("div", { class: "muted", style: "font-size:13px;margin-bottom:12px;line-height:1.45", text: "As soon as a job is booked with a price, its total (price plus upsells) is written to that customer's opportunity in GHL, and again whenever the total changes, so your ad numbers stay right. It only touches a job when it is sure which opportunity is the right one." }));
  const out = el("div"); content.appendChild(out); out.appendChild(el("div", { class: "muted", text: "Loading..." }));
  let d; try { d = await api("/api/owner/ghl-value-log"); } catch (e) { out.innerHTML = ""; out.appendChild(el("div", { style: "color:var(--red)", text: e.message })); return; }
  out.innerHTML = "";
  const modeText = { off: "OFF: nothing is checked or changed.", log: "LOG ONLY: records what it would change, changes nothing in GHL.", on: "ON: updating GHL values for paid jobs." }[d.mode];
  out.appendChild(el("div", { class: "card", style: `border-color:${d.mode === "on" ? "var(--green)" : d.mode === "log" ? "var(--warn)" : "var(--border)"}` }, [
    el("div", { style: "font-weight:700", text: modeText }),
    el("div", { class: "muted", style: "font-size:12.5px;margin-top:4px", text: !d.connected ? "GHL isn't connected on this shop, so there is nothing to do here." : d.mode === "off" ? "Turned on by the GHL_VALUE_SYNC setting for this shop (log or on)." : `${d.waiting} job${d.waiting === 1 ? "" : "s"} waiting to be checked. It checks by itself every 5 minutes.` }),
    d.mode !== "off" ? (() => {
      const inp = el("input", { type: "date", value: d.from || "", "data-field": "value-recheck-from", style: "max-width:190px;margin-right:8px" });
      const btn = el("button", { class: "ghost", "data-act": "value-reset", text: "Re-check from this date", onclick: async (ev) => {
        if (!inp.value) { inp.focus(); return; }
        ev.target.disabled = true; ev.target.textContent = "Starting...";
        try { await api("/api/owner/ghl-value-run", { method: "POST", body: JSON.stringify({ reset: true, from: inp.value }) }); } catch (e) { /* shown by the list */ }
        content.innerHTML = ""; renderGhlValuesList(content);
      } });
      return el("div", { style: "margin-top:10px;padding-top:10px;border-top:1px solid var(--border)" }, [
        el("div", { style: "font-size:13px;font-weight:600", text: "Re-check from a date" }),
        el("div", { class: "muted", style: "font-size:12.5px;margin:2px 0 8px;line-height:1.4", text: "Looks again at every job booked on or after this date and fixes its GHL value. This date also becomes this shop's start date." }),
        el("div", { style: "display:flex;flex-wrap:wrap;gap:6px;align-items:center" }, [inp, btn]),
      ]);
    })() : null,
    d.mode !== "off" ? el("button", { class: "ghost", style: "margin-top:8px", "data-act": "value-run", text: "Check now", onclick: async (ev) => { ev.target.disabled = true; ev.target.textContent = "Checking..."; try { await api("/api/owner/ghl-value-run", { method: "POST" }); } catch (e) { /* shown by the list */ } content.innerHTML = ""; renderGhlValuesList(content); } }) : null,
  ]));
  if (d.sweeping) out.appendChild(el("div", { "data-part": "value-sweeping", style: "margin-top:8px;font-size:13px;color:var(--warn)", text: "Re-checking every job in the background. This takes a few minutes: leave this screen and open it again to see the list fill in." }));
  out.appendChild(el("div", { "data-part": "value-from", class: "muted", style: "font-size:12.5px;margin-top:8px", text: d.from ? `Only jobs on or after ${d.from} are checked or changed.` : "No start date set: jobs from the last 60 days (and ahead) are checked. To limit it, set GHL_VALUE_FROM (like 2026-12-05) on this shop." }));
  if (d.counts) out.appendChild(el("div", { "data-part": "value-counts", style: `margin-top:10px;font-size:13px;color:${d.counts.noContact ? "var(--warn)" : "var(--sub)"}`, text: `${d.counts.priced} priced job${d.counts.priced === 1 ? "" : "s"} within 60 days of today. ${d.counts.noContact ? `${d.counts.noContact} of them have NO GHL contact saved on the job (${d.counts.sample.join(", ")}${d.counts.noContact > 3 ? ", ..." : ""}), so they can't be matched to an opportunity.` : "All of them have a GHL contact saved."}` }));
  (d.jobs || []).forEach((j) => out.appendChild(el("div", { "data-part": "value-job", class: "muted", style: "font-size:12px;margin-top:6px;overflow-wrap:anywhere", text: `${j.name} \u00B7 ${j.car.slice(0, 40)} \u00B7 total ${money(j.total)} \u00B7 contact ${j.contact} \u00B7 ${j.eligible ? "can be checked" : "NOT eligible"} \u00B7 ${j.waiting ? "waiting" : "not waiting"}${j.logged != null ? ` \u00B7 logged ${money(j.logged)}` : ""}${j.sent != null ? ` \u00B7 sent ${money(j.sent)}` : ""}${j.skipKey ? ` \u00B7 skipped at ${j.skipKey}` : ""}` })));
  if (!d.log.length) { out.appendChild(el("div", { class: "muted", style: "margin-top:12px", text: "Nothing recorded yet." })); return; }
  d.log.forEach((e) => {
    const color = e.result === "changed" || e.result === "already correct" ? "var(--green)" : e.result === "would change" ? "var(--warn)" : "var(--sub)";
    out.appendChild(el("div", { class: "card", "data-part": "value-row" }, [
      el("div", { class: "row" }, [
        el("div", { style: "min-width:0" }, [el("div", { style: "font-weight:600", text: `${e.car || "(no title)"}` }), el("div", { class: "muted", style: "font-size:12px", text: `${e.customer || ""} \u00B7 ${formatDateTime(e.date)}` })]),
        el("div", { style: "text-align:right;white-space:nowrap" }, [el("div", { style: `color:${color};font-size:12px;font-weight:700;text-transform:uppercase`, text: e.result }), e.to != null ? el("div", { class: "mono", text: `${money(e.from)} \u2192 ${money(e.to)}` }) : null]),
      ]),
      e.note ? el("div", { style: "font-size:12.5px;color:var(--sub);margin-top:4px", text: e.note }) : null,
      el("div", { class: "muted", style: "font-size:11px;margin-top:2px", text: formatDateTime(e.at) }),
    ]));
  });
}

// ---- GHL values screen: two tabs. "Values" is the original screen; "Duplicates" lists customers with more than one opportunity or appointment that looks like the same thing, downloads the lists, and holds the prompt for GHL's AI.
let ghlValuesTab = "values";
const GHL_CLEANUP_PROMPT = `You are cleaning up duplicate records in this HighLevel sub-account. I am attaching a CSV exported from our tracker. Every row is one record (an opportunity, an appointment, or a tracker job). Work ONLY from that file and follow every rule below.

SAFETY RULES
1. Only touch records whose record_id appears in the file. Never edit, merge or delete contacts, conversations, workflows, pipelines, stages or calendars. Never create anything new.
2. Only act on rows where group_verdict = SAFE. Skip every group marked REVIEW and every row with recommended_action = REVIEW. List them for me at the end instead.
3. Rows marked KEEP must not be changed in any way.
4. Rows with kind "tracker job" are information only. Do nothing with them.
5. Before changing a record, check in HighLevel that it still matches the file (same record_id, same contact, same status, same value). If anything is different, skip it and tell me why.
6. OPPORTUNITIES marked DELETE: do not delete them in the first pass. Set their status to Abandoned and leave everything else on them alone. I will tell you separately when to delete the abandoned ones.
7. APPOINTMENTS marked CANCEL: set the status to Cancelled. Do not delete them. Do not send any message to the customer. If cancelling would send the customer a notification or text, stop and ask me first.
8. Work in batches of 10 groups. Before each batch, show me a table (group, record_id, customer, action, reason) and wait for me to reply "go". After each batch, tell me what changed and what you skipped.
9. If you hit an error or anything unexpected, stop and tell me. Do not guess.
10. When you finish, give me a final log table: record_id, what you did, and the time.`;
async function renderGhlValues(content) {
  const tabs = el("div", { style: "display:flex;gap:8px;margin-bottom:14px" }), body = el("div");
  [["values", "Values"], ["dupes", "Duplicates"]].forEach(([id, label]) => tabs.appendChild(el("button", { class: "ghost", "data-act": "ghl-tab-" + id, style: ghlValuesTab === id ? "border-color:var(--acc);background:var(--cyanDim);font-weight:600" : "", text: label, onclick: () => { ghlValuesTab = id; content.innerHTML = ""; renderGhlValues(content); } })));
  content.appendChild(tabs); content.appendChild(body);
  return ghlValuesTab === "dupes" ? renderGhlDuplicates(body) : renderGhlValuesList(body);
}
async function renderGhlDuplicates(content) {
  const box = el("div"); content.appendChild(box); let timer = null;
  const fmt = (iso) => (iso ? new Date(iso).toLocaleString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "");
  const when = (iso) => fmt(iso) || "no date";
  async function draw() {
    let d; try { d = await api("/api/owner/ghl-duplicates"); } catch (e) { box.innerHTML = ""; box.appendChild(el("div", { style: "color:var(--red)", text: e.message })); return; }
    if (!document.body.contains(box)) { clearTimeout(timer); return; }
    box.innerHTML = "";
    box.appendChild(el("h3", { style: "margin:0 0 6px", text: "Duplicates" }));
    box.appendChild(el("div", { class: "muted", style: "font-size:13px;line-height:1.45;margin-bottom:12px", text: "Finds customers who have more than one opportunity (made within 3 days of each other, same pipeline) or more than one appointment at the same time. It only reads GHL and changes nothing. Each group says which one to keep, and whether removing the rest is SAFE or needs a REVIEW first." }));
    if (!d.configured) { box.appendChild(el("div", { class: "muted", text: "GHL isn't connected on this shop." })); return; }
    box.appendChild(el("div", { style: "display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:10px" }, [
      el("button", { class: "ghost", "data-act": "dupes-scan", ...(d.running ? { disabled: "disabled" } : {}), text: d.running ? "Scanning..." : (d.result ? "Scan again" : "Scan GHL for duplicates"), onclick: async (e) => { e.target.disabled = true; e.target.textContent = "Starting..."; try { await api("/api/owner/ghl-duplicates/scan", { method: "POST", body: "{}" }); } catch (x) { /* shown below */ } draw(); } }),
      el("span", { class: "muted", style: "font-size:12.5px", "data-part": "dupes-status", text: d.running ? (d.progress || "Working...") + " This takes a minute or two. You can leave this screen." : d.finishedAt ? `Last scan ${when(d.finishedAt)}` : "Not scanned yet." })]));
    if (d.running) { clearTimeout(timer); timer = setTimeout(draw, 3000); }
    const r = d.result; if (!r) return;
    if (r.error) box.appendChild(el("div", { style: "color:var(--red);font-size:13px;margin-bottom:8px", text: r.error }));
    if (r.problems && r.problems.length) box.appendChild(el("div", { style: "color:var(--warn);font-size:12.5px;margin-bottom:8px", text: "Part of GHL couldn't be read, so these lists may be incomplete: " + r.problems.join(" ") }));
    if (!r.opportunities) return;
    const tile = (n, label, sub) => el("div", { style: "flex:1;min-width:150px;padding:12px 14px;border:1px solid var(--border);border-radius:12px;background:var(--bg)" }, [el("div", { style: "font-size:32px;font-weight:800;line-height:1", text: String(n) }), el("div", { style: "font-size:13px;font-weight:600;margin-top:4px", text: label }), el("div", { class: "muted", style: "font-size:11.5px;margin-top:2px", text: sub })]);
    const sub = (o) => `${o.extraRecords} extra record${o.extraRecords === 1 ? "" : "s"}: ${o.safeGroups} safe, ${o.reviewGroups} to review`;
    box.appendChild(el("div", { "data-part": "dupes-tiles", style: "display:flex;gap:10px;flex-wrap:wrap;margin-bottom:6px" }, [
      tile(r.opportunities.customers, "Customers with duplicate opportunities", sub(r.opportunities)),
      tile(r.appointments.customers, "Customers with duplicate appointments", sub(r.appointments)),
      tile(r.tracker.customers, "Duplicate jobs in the tracker", sub(r.tracker))]));
    box.appendChild(el("div", { class: "muted", style: "font-size:12px;margin-bottom:12px", text: `Looked at ${r.scanned.opportunities} opportunities, ${r.scanned.appointments} appointments and ${r.scanned.trackerJobs} tracker jobs.${r.repeatCustomers ? ` ${r.repeatCustomers} repeat customer${r.repeatCustomers === 1 ? " has" : "s have"} opportunities from different visits: those are not counted as duplicates.` : ""}` }));
    // downloads
    const dl = (kind, label) => el("a", { class: "ghost", "data-act": "dupes-download-" + kind, href: `/api/owner/ghl-duplicates.csv?kind=${kind}`, download: "", style: "display:inline-block;text-decoration:none;padding:8px 12px;border:1px solid var(--border);border-radius:10px;color:var(--text);font-size:13px", text: label });
    box.appendChild(el("div", { style: "font-size:13px;font-weight:600;margin:4px 0 6px", text: "Download the lists" }));
    box.appendChild(el("div", { style: "display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px" }, [dl("opportunities", "Opportunities (CSV)"), dl("appointments", "Appointments (CSV)"), dl("all", "Everything (CSV)")]));
    // the prompt for GHL's AI
    const pbox = el("textarea", { readonly: "readonly", rows: 12, "data-part": "dupes-prompt", style: "display:none;width:100%;box-sizing:border-box;font-size:12.5px;line-height:1.45;padding:10px;border-radius:10px;background:var(--bg);color:var(--text);border:1px solid var(--border);font-family:inherit;margin-top:8px" }); pbox.value = GHL_CLEANUP_PROMPT;
    const copyBtn = el("button", { class: "ghost", "data-act": "dupes-copy-prompt", text: "Copy the prompt for GHL's AI", onclick: async () => { pbox.style.display = "block"; try { await navigator.clipboard.writeText(GHL_CLEANUP_PROMPT); copyBtn.textContent = "Copied ✓ (paste it into GHL's AI with the CSV attached)"; } catch (e) { pbox.select(); copyBtn.textContent = "Select all and copy"; } } });
    box.appendChild(el("div", { style: "font-size:13px;font-weight:600;margin:4px 0 6px", text: "Clean it up with GHL's AI" }));
    box.appendChild(el("div", { class: "muted", style: "font-size:12.5px;line-height:1.4;margin-bottom:8px", text: "Attach the CSV, paste the prompt. The prompt only lets it touch SAFE groups, marks extra opportunities Abandoned instead of deleting, cancels extra appointments instead of deleting, and waits for your \"go\" every 10 groups." }));
    box.appendChild(copyBtn); box.appendChild(pbox);
    // the lists
    const section = (title, o, kind) => {
      const wrap = el("div", { style: "margin-top:18px" }); wrap.appendChild(el("div", { style: "font-size:14px;font-weight:700;margin-bottom:4px", text: `${title} (${o.groups} group${o.groups === 1 ? "" : "s"})` }));
      if (!o.groups) { wrap.appendChild(el("div", { style: "color:var(--green);font-size:13px", text: "✓ None found." })); return wrap; }
      const chip = (a) => el("span", { style: `font-size:10.5px;font-weight:700;padding:1px 7px;border-radius:999px;border:1px solid ${a === "KEEP" ? "var(--green)" : a === "REVIEW" ? "var(--warn)" : "var(--red)"};color:${a === "KEEP" ? "var(--green)" : a === "REVIEW" ? "var(--warn)" : "var(--red)"}`, text: a });
      let shown = 25; const listEl = el("div");
      const sorted = o.list.slice().sort((a, b) => (a.verdict === b.verdict ? 0 : a.verdict === "REVIEW" ? -1 : 1));
      const paint = () => { listEl.innerHTML = ""; sorted.slice(0, shown).forEach((g) => {
        listEl.appendChild(el("div", { "data-part": "dupe-group", "data-verdict": g.verdict, style: "padding:10px 0;border-top:1px solid var(--border)" }, [
          el("div", { style: "display:flex;justify-content:space-between;gap:8px;align-items:baseline" }, [el("div", { style: "font-size:13.5px;font-weight:600", text: [g.customer || "(no name)", g.phone].filter(Boolean).join(" · ") }), el("span", { style: `font-size:11px;font-weight:700;color:${g.verdict === "SAFE" ? "var(--green)" : "var(--warn)"}`, text: g.verdict === "SAFE" ? "SAFE TO CLEAN" : "NEEDS A LOOK" })]),
          ...g.rows.map((x) => el("div", { style: "display:flex;gap:8px;align-items:flex-start;margin-top:5px" }, [chip(x.action), el("div", { style: "min-width:0;font-size:12.5px" }, [el("div", { style: "overflow-wrap:anywhere", text: (x.name || "(no name)").slice(0, 80) + (x.value != null && kind === "opportunities" ? ` · $${x.value}` : "") }), el("div", { class: "muted", style: "font-size:11.5px", text: [kind === "opportunities" ? [x.pipeline, x.stage, x.status].filter(Boolean).join(" / ") : kind === "appointments" ? [when(x.start), x.status].filter(Boolean).join(" · ") : [when(x.start), x.status].join(" · "), x.reason].filter(Boolean).join(" — ") })])])),
          g.link ? el("a", { href: g.link, target: "_blank", rel: "noopener", style: "font-size:11.5px;color:var(--cyan);display:inline-block;margin-top:4px", text: "Open the customer in GHL" }) : null]));
      }); if (sorted.length > shown) listEl.appendChild(el("button", { class: "ghost", style: "margin-top:8px", text: `Show more (${sorted.length - shown} left; the CSV has all of them)`, onclick: () => { shown += 50; paint(); } })); };
      paint(); wrap.appendChild(listEl); return wrap;
    };
    box.appendChild(section("Duplicate opportunities", r.opportunities, "opportunities"));
    box.appendChild(section("Duplicate appointments", r.appointments, "appointments"));
    box.appendChild(section("Duplicate jobs in the tracker", r.tracker, "tracker"));
  }
  await draw();
}

async function renderRedos(content) {
  let data = null, view = "people"; const open = new Set(), body = el("div");
  const picker = renderPeriodPicker((p) => load(p), "month");
  async function load(params) { data = await api(`/api/manager/redos?${new URLSearchParams(params || picker.getParams()).toString()}`); draw(); }
  const reload = () => load();
  const run = (fn) => async () => { try { await fn(); await reload(); } catch (e) { if (e && e.message) alert(e.message); } };
  const reasonSelect = (e) => { const sel = el("select", { "data-field": "event-reason", style: "max-width:230px;min-height:34px;padding:4px 8px;font-size:12.5px" }, data.reasonsList.map((r) => el("option", { value: r, text: r }))); sel.value = e.reason; sel.addEventListener("change", run(() => api(`/api/manager/redos/${e.id}`, { method: "PATCH", body: JSON.stringify({ reason: sel.value }) }))); return sel; };
  function eventRow(e) {
    return el("div", { class: "crow", "data-part": "redo-row" }, [el("div", { style: "min-width:0;flex:1" }, [
      el("div", { style: "font-size:14px;overflow-wrap:anywhere", text: `${e.car}${e.customerName ? " \u00B7 " + e.customerName : ""}` }),
      el("div", { class: "muted", style: "font-size:11.5px", text: `Came back ${e.date} \u00B7 done ${e.originalDate || "?"} \u00B7 ${e.people.map((p) => p.name).join(", ") || "nobody"}${e.note ? " \u00B7 " + e.note : ""}${e.auto ? " \u00B7 linked automatically" : ""}` }),
      el("div", { style: "display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:6px" }, [reasonSelect(e),
        el("button", { class: "ghost", "data-act": "toggle-fault", style: `font-size:12px;padding:5px 11px;min-height:34px;${e.notFault ? "color:var(--warn);border-color:var(--warn)" : ""}`, text: e.notFault ? "Not their fault \u2713" : "Counts against them", onclick: run(() => api(`/api/manager/redos/${e.id}`, { method: "PATCH", body: JSON.stringify({ notFault: !e.notFault }) })) }),
        el("button", { class: "icon-danger", style: "font-size:11.5px;padding:4px 9px", text: "Delete", onclick: run(async () => { if (!confirm("Delete this redo?")) throw new Error(""); await api(`/api/manager/redos/${e.id}`, { method: "DELETE" }); }) })])])]);
  }
  function draw() {
    clearHeightLocked(body); const d = data, t = d.totals;
    body.appendChild(el("div", { class: "metric-grid", "data-part": "tiles" }, [
      el("div", { class: "metric" }, [el("div", { class: "metric-label", text: "Redos" }), el("div", { class: "metric-value mono", style: "color:" + (t.redos ? "var(--red)" : "var(--green)"), text: String(t.redos) })]),
      el("div", { class: "metric" }, [el("div", { class: "metric-label", text: "Cars worked" }), el("div", { class: "metric-value mono", text: String(t.cars) })]),
      el("div", { class: "metric" }, [el("div", { class: "metric-label", text: "Redo rate" }), el("div", { class: "metric-value mono", text: t.rate == null ? "\u2014" : t.rate + "%" })]),
      el("div", { class: "metric" }, [el("div", { class: "metric-label", text: "Not the tech's fault" }), el("div", { class: "metric-value mono", text: String(t.notTechFault) })]),
    ]));
    body.appendChild(el("div", { class: "seg2", role: "tablist" }, [["people", "Who gets the most"], ["recent", "Every redo"], ["reasons", "Why"]].map(([k, l]) => el("button", { class: "tab-btn" + (view === k ? " active" : ""), "data-view": k, role: "tab", onclick: () => { view = k; draw(); }, text: l }))));
    if (view === "people") {
      if (!d.people.length) body.appendChild(el("div", { class: "muted", style: "padding:10px 0", text: "No cars or redos in this period." }));
      d.people.forEach((p, i) => {
        const key = "p:" + p.key, isOpen = open.has(key), mine = d.events.filter((e) => e.people.some((x) => `${x.type}:${x.id}` === p.key));
        const top = Object.entries(p.reasons).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([r, c]) => `${redoShort(r)} ${c}`).join(" \u00B7 ");
        body.appendChild(el("div", { class: "cgroup", "data-part": "person", "data-key": p.key }, [
          el("button", { class: "cgroup-head", "data-part": "group-head", "aria-expanded": String(isOpen), onclick: () => { isOpen ? open.delete(key) : open.add(key); draw(); } }, [
            el("span", { class: "cg-caret", text: isOpen ? "\u25BE" : "\u25B8" }),
            el("span", { class: "cg-main" }, [el("span", { class: "cg-title", text: `${p.redos > 0 ? "#" + (i + 1) + "  " : ""}${p.name}${p.type === "manager" ? " (manager)" : ""}` }), el("span", { class: "cg-sub", text: `${p.cars} car${p.cars === 1 ? "" : "s"} worked${p.rate != null ? " \u00B7 " + p.rate + "% redo rate" : ""}${top ? " \u00B7 " + top : ""}` })]),
            el("span", { class: "mono cg-total", style: "color:" + (p.redos ? "var(--red)" : "var(--green)"), text: String(p.redos) })]),
          isOpen ? el("div", { class: "cgroup-body" }, mine.length ? mine.map(eventRow) : [el("div", { class: "muted", style: "padding:8px 0;font-size:13px", text: "No redos in this period." })]) : null]));
      });
    } else if (view === "recent") {
      if (!d.events.length) body.appendChild(el("div", { class: "muted", style: "padding:10px 0", text: "No redos in this period." }));
      else body.appendChild(el("div", { class: "cgroup" }, [el("div", { class: "cgroup-body" }, d.events.map(eventRow))]));
    } else {
      if (!d.reasons.length) body.appendChild(el("div", { class: "muted", style: "padding:10px 0", text: "No redos in this period." }));
      const max = Math.max(1, ...d.reasons.map((r) => r.count));
      d.reasons.forEach((r) => body.appendChild(el("div", { class: "cgroup", "data-part": "reason" }, [el("div", { class: "cgroup-head", style: "cursor:default" }, [el("span", { class: "cg-main" }, [el("span", { class: "cg-title", text: r.reason }), el("span", { class: "cg-sub", text: `${Math.round((r.count / Math.max(1, d.totals.redos)) * 100)}% of redos` })]), el("span", { class: "mono cg-total", text: String(r.count) })]), el("div", { class: "cbar" }, [el("div", { style: `width:${Math.max(3, (r.count / max) * 100)}%` })])])));
    }
    const needsEl = !d.needsLinking.length ? null : (el("div", { class: "cneeds", "data-part": "needs-linking" }, [el("div", { class: "cgroup" }, [
      el("div", { style: "padding:10px 14px;font-weight:500", text: `Needs linking (${d.needsLinking.length})` }),
      el("div", { class: "muted", style: "padding:0 14px 6px;font-size:12.5px", text: "These redo appointments aren't tied to the original job yet, so nobody is counted. Pick the job it came from." }),
      el("div", { class: "cgroup-body" }, d.needsLinking.map((n) => { const slot = el("div", { "data-part": "finder-slot" }); return el("div", { class: "crow", "data-part": "link-row" }, [el("div", { style: "flex:1;min-width:0" }, [
        el("div", { style: "font-size:14px;overflow-wrap:anywhere", text: `${n.car}${n.customerName ? " \u00B7 " + n.customerName : ""}` }), el("div", { class: "muted", style: "font-size:11.5px", text: `Redo booked for ${n.date}` }),
        el("div", { style: "display:flex;gap:6px;flex-wrap:wrap;margin-top:6px" }, [...n.candidates.map((c) => el("button", { class: "ghost", "data-act": "pick-original", style: "font-size:12px;min-height:34px;padding:5px 11px", text: `${c.car.slice(0, 38)} \u00B7 ${c.date} \u00B7 ${c.people || "no tech"}`, onclick: run(() => api(`/api/manager/jobs/${c.id}/redo`, { method: "POST", body: JSON.stringify({ reason: "Not set yet", redoSaleId: n.saleId }) })) })),
          el("button", { class: "ghost", "data-act": "find-original", style: "font-size:12px;min-height:34px;padding:5px 11px", text: "Find another job\u2026", onclick: () => { if (slot.firstChild) { slot.innerHTML = ""; return; } slot.appendChild(redoFinder(n, reload)); } }),
          el("button", { class: "ghost", "data-act": "dismiss-redo", style: "font-size:12px;min-height:34px;padding:5px 11px", text: "No original job", onclick: run(() => api("/api/manager/redos/dismiss", { method: "POST", body: JSON.stringify({ saleId: n.saleId }) })) })]), slot])]); }))])]));
    if (needsEl) body.appendChild(needsEl);
  }
  content.appendChild(el("div", { class: "muted", style: "font-size:13px;margin-bottom:8px", text: "A redo counts against the techs who worked the original car. Log one from the car's appointment: open the job and press \"Car came back for a redo\"." }));
  content.appendChild(picker.el); content.appendChild(body);
  if (session.role === "owner") content.appendChild(redoCalendarCard(() => reload()));      // the Redo calendar picker and the GHL import sit at the bottom; the techs' numbers come first
  await load();
}

// ---------- No-shows and cancellations ----------
async function renderDeadBookings(content) {
  let data = null; const open = new Set(), body = el("div");
  const picker = renderPeriodPicker((p) => load(p), "month");
  async function load(params) { data = await api(`/api/manager/dead-bookings?${new URLSearchParams(params || picker.getParams()).toString()}`); draw(); }
  const day = (iso) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const dayLabel = (ymd) => new Date(ymd + "T12:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" });
  const timeOf = (iso) => new Date(iso).toLocaleTimeString("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" });
  const list = (items, label) => el("div", { class: "card", "data-part": "dead-" + label.toLowerCase().replace(/\W+/g, "-"), style: "padding:12px 14px;margin-bottom:10px" }, [el("div", { style: "font-weight:500;margin-bottom:6px", text: label }), ...items.slice(0, 8).map((g) => el("div", { class: "row", style: "font-size:13px;padding:3px 0;gap:10px" }, [el("span", { style: "min-width:0;overflow-wrap:anywhere", text: g.name }), el("span", { class: "muted", style: "text-align:right", text: `${g.noShow} no-show${g.noShow === 1 ? "" : "s"} \u00B7 ${g.cancelled} cancelled \u00B7 ${money(g.lostValue)}` })]))]);
  const tile = (label, value, color, sub) => el("div", { class: "metric" }, [el("div", { class: "metric-label", text: label }), el("div", { class: "metric-value mono", style: color ? "color:" + color : "", text: value }), sub ? el("div", { class: "muted", style: "font-size:11.5px;margin-top:2px", text: sub }) : null]);
  function draw() {
    clearHeightLocked(body); const t = data.totals;
    body.appendChild(el("div", { class: "metric-grid", "data-part": "tiles" }, [
      tile("No-shows", String(t.noShow), "var(--red)", money(t.noShowValue)),
      tile("Cancelled", String(t.cancelled), "var(--warn)", money(t.cancelledValue)),
      tile("Total value lost", money(t.lostValue), "var(--red)", `${t.noShow + t.cancelled} booking${t.noShow + t.cancelled === 1 ? "" : "s"}`),
      tile("Won back", money(t.wonBackValue), "var(--green)", `${t.wonBackCount} rebooked`),
      tile("Booked", String(t.booked), "", money(t.bookedValue)),
      tile("Lost to no-show or cancel", t.rate == null ? "\u2014" : t.rate + "%", "", t.valueRate == null ? "" : t.valueRate + "% of the money booked"),
    ]));
    if (data.byRep.length) body.appendChild(list(data.byRep, "By sales rep"));
    if (data.byService.length) body.appendChild(list(data.byService, "By service"));
    if (!data.rows.length) { body.appendChild(el("div", { class: "muted", style: "padding:10px 0", text: "No no-shows or cancellations in this period." })); return; }
    const days = {}; data.rows.forEach((r) => { (days[day(r.date)] = days[day(r.date)] || []).push(r); });
    Object.keys(days).sort().reverse().forEach((k) => {
      const l = days[k], ns = l.filter((r) => r.status === "no_show").length, cx = l.length - ns, isOpen = open.has(k);
      body.appendChild(el("div", { class: "cgroup", "data-part": "group" }, [
        el("button", { class: "cgroup-head", "data-part": "group-head", "aria-expanded": String(isOpen), onclick: () => { isOpen ? open.delete(k) : open.add(k); draw(); } }, [el("span", { class: "cg-caret", text: isOpen ? "\u25BE" : "\u25B8" }), el("span", { class: "cg-main" }, [el("span", { class: "cg-title", text: dayLabel(k) }), el("span", { class: "cg-sub", text: `${ns} no-show${ns === 1 ? "" : "s"} \u00B7 ${cx} cancelled` })]), el("span", { class: "mono cg-total", "data-part": "day-value", text: money(l.reduce((t2, r) => t2 + r.price, 0)) })]),
        isOpen ? el("div", { class: "cgroup-body" }, l.map((r) => el("div", { class: "crow", "data-part": "dead-row", "data-status": r.status }, [el("div", { style: "min-width:0;flex:1" }, [
          el("div", { style: "font-size:14px;overflow-wrap:anywhere", text: `${r.customerName || "(no name)"} \u00B7 ${r.car}` }),
          el("div", { class: "muted", style: "font-size:11.5px", text: `${timeOf(r.date)} \u00B7 ${r.service}${r.salesRepName ? " \u00B7 " + r.salesRepName : ""}` }),
          el("div", { style: "display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:5px" }, [el("span", { class: "rchip", style: `color:${r.status === "no_show" ? "var(--red)" : "var(--warn)"};border-color:${r.status === "no_show" ? "var(--red)" : "var(--warn)"}`, text: r.status === "no_show" ? "No-show" : "Cancelled" }), r.phone ? el("a", { href: "tel:" + r.phone, style: "font-size:12.5px", text: r.phone }) : null, r.rebooked ? el("span", { class: "rchip", style: "color:var(--green);border-color:var(--green)", "data-part": "rebooked", text: "Rebooked \u2713" }) : null])]),
          el("div", { class: "mono", style: "font-size:17px;font-weight:700;white-space:nowrap", text: money(r.price) })]))) : null]));
    });
  }
  content.appendChild(el("div", { class: "muted", style: "font-size:13px;margin-bottom:8px", text: "Every no-show and cancellation, by the appointment's date. Reschedule copies and free redos are left out." }));
  content.appendChild(picker.el); content.appendChild(body);
  await load();
}

async function renderCleanup(content) {
  // CREDIT AND TITLE DISAGREE: jobs credited to one rep while the title carries another rep's initials. One tap gives the credit to the rep in the title, or keeps it (and stops listing it).
  const creditCard = el("div", { class: "card", "data-part": "credit-card" });
  content.appendChild(creditCard);
  const drawCredit = async () => {
    let r; try { r = await api("/api/manager/credit-mismatch"); } catch (e) { return; }
    creditCard.innerHTML = "";
    if (!r.rows.length) { creditCard.appendChild(el("div", { "data-part": "credit-clear", style: "color:var(--green);font-weight:600;font-size:14px", text: "\u2713 Every job's credit matches the initials in its title" })); return; }
    creditCard.appendChild(el("div", { style: "font-weight:700;color:var(--warn);margin-bottom:2px", text: `${r.rows.length} job${r.rows.length === 1 ? "" : "s"} credited to a different rep than the title says` }));
    creditCard.appendChild(el("div", { class: "muted", style: "font-size:12px;margin-bottom:8px", text: `Last ${r.days} days and upcoming. The title's initials say who closed it. If the title is right, give the credit to that rep; if the credit is right, keep it and this stops listing it.` }));
    r.rows.forEach((x) => {
      const when = new Date(x.date).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "America/New_York" }), state = x.paid ? "paid" : x.status === "arrived" ? "arrived" : x.status === "no_show" ? "no-show" : "pending";
      const give = el("button", { type: "button", class: "primary", "data-act": "credit-title", style: "min-height:40px;padding:0 14px", text: `Give the credit to ${x.titleRep}`, onclick: async () => { give.disabled = keep.disabled = true; try { await api("/api/manager/credit-fix", { method: "POST", body: JSON.stringify({ saleId: x.id, action: "title" }) }); } catch (e) { alert(e.message || "Couldn't change it."); } drawCredit(); } });
      const keep = el("button", { type: "button", class: "ghost", "data-act": "credit-keep", style: "min-height:40px;padding:0 14px", text: `Keep ${x.creditedTo}`, onclick: async () => { give.disabled = keep.disabled = true; try { await api("/api/manager/credit-fix", { method: "POST", body: JSON.stringify({ saleId: x.id, action: "keep" }) }); } catch (e) { alert(e.message || "Couldn't change it."); } drawCredit(); } });
      creditCard.appendChild(el("div", { "data-part": "credit-row", style: "border-top:1px solid var(--line);padding:10px 0" }, [
        el("div", { style: "font-weight:500;word-break:break-word", text: x.car }),
        el("div", { class: "muted", style: "font-size:12px", text: `${when} \u00B7 ${state} \u00B7 credited to ${x.creditedTo} \u00B7 the title says ${x.titleRep}` }),
        el("div", { style: "display:flex;gap:8px;flex-wrap:wrap;margin-top:8px" }, [give, keep])]));
    });
  };
  drawCredit();
  // WHY PRICES ARE MISSING: jobs with a rep and no price, and the reason for each, from what this shop has actually received (see the server's priceHealth).
  const priceCard = el("div", { class: "card", "data-part": "price-health" });
  content.appendChild(priceCard);
  (async () => {
    let r; try { r = await api("/api/owner/price-health"); } catch (e) { return; }
    priceCard.innerHTML = "";
    if (!r.total) { priceCard.appendChild(el("div", { "data-part": "price-clear", style: "color:var(--green);font-weight:600;font-size:14px", text: "\u2713 Every job from the last 30 days and upcoming has a price (or is part of another job that does)" })); if (!r.configured) priceCard.appendChild(el("div", { "data-part": "price-ghl", style: "color:var(--warn);font-size:12.5px;margin-top:6px", text: "The live link to GHL is not set up on this shop, so a price typed into a title in GHL after booking can't reach here." })); return; }
    priceCard.appendChild(el("div", { style: "font-weight:700;color:var(--warn);margin-bottom:2px", text: `${r.total} job${r.total === 1 ? "" : "s"} with a rep and no price (${r.upcoming} upcoming)` }));
    const line = (t, c, part) => priceCard.appendChild(el("div", { class: c || "muted", "data-part": part || "price-line", style: "font-size:12.5px;margin:3px 0" + (c === "warn" ? ";color:var(--warn)" : ""), text: t }));
    if (r.none) line(`${r.none}: no price is written in any title this shop has received. The price has to be typed into the title in GHL.`);
    if (r.unsure) line(`${r.unsure}: a number is written but it can't be told to be the price (it may be a model number). Check these.`);
    if (r.configured) line(`Live link to GHL: connected${r.lastRunAt ? ", last full check " + formatDateTime(r.lastRunAt) : ""}. Jobs still without a price are asked about again every few minutes, so a title edited in GHL arrives by itself.`);
    else line("Live link to GHL: NOT SET UP on this shop. A price typed into the title in GHL after the booking can never reach it. Add GHL_API_TOKEN and GHL_LOCATION_ID in Railway Variables.", "warn", "price-ghl");
    const list = el("div", { "data-part": "price-list", style: "display:none;margin-top:6px" }), toggle = el("button", { type: "button", class: "ghost", "data-act": "price-toggle", style: "min-height:36px;padding:0 12px;margin-top:6px", text: "Show these jobs", onclick: () => { const open = list.style.display !== "none"; list.style.display = open ? "none" : ""; toggle.textContent = open ? "Show these jobs" : "Hide these jobs"; } });
    r.examples.forEach((x) => list.appendChild(el("div", { "data-part": "price-row", style: "border-top:1px solid var(--line);padding:8px 0" }, [
      el("div", { style: "font-weight:500;word-break:break-word", text: x.car || "(no title)" }),
      el("div", { class: "muted", style: "font-size:12px", text: `${new Date(x.date).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "America/New_York" })} \u00B7 ${x.repName || "no rep"} \u00B7 ${x.kind === "unsure" ? "a number is written, can't tell if it's the price" : "no price written"}` }),
      x.earlier.length ? el("div", { class: "muted", style: "font-size:11.5px", text: "Earlier title: " + x.earlier[x.earlier.length - 1] }) : null])));
    priceCard.appendChild(toggle); priceCard.appendChild(list);
  })();
  // The live link to GHL: whether the tracker is mirroring GHL (edits and calendar moves), and a button to check right now.
  const ghlCard = el("div", { class: "card", "data-part": "ghl-card" });
  content.appendChild(ghlCard);
  const drawGhl = (st, result) => {
    ghlCard.innerHTML = "";
    ghlCard.appendChild(el("div", { style: "font-weight:600;margin-bottom:4px", text: "Live link to GHL" }));
    if (!st) { ghlCard.appendChild(el("div", { class: "muted", style: "font-size:13px", text: "Couldn't read the status." })); return; }
    if (!st.configured) { ghlCard.appendChild(el("div", { class: "muted", style: "font-size:13px", "data-part": "ghl-status", text: "Not set up on this shop yet. Until GHL_API_TOKEN and GHL_LOCATION_ID are added in Railway Variables, an appointment that is moved to another calendar or edited in GHL can't be matched automatically." })); return; }
    const when = st.lastRunAt ? formatDateTime(st.lastRunAt) : "not yet since the last restart";
    ghlCard.appendChild(el("div", { style: "font-size:13px", "data-part": "ghl-status", text: `On. ${st.matched} of ${st.upcoming} upcoming jobs are matched to their GHL appointment. Last full check: ${when}. It also checks GHL a moment after every booking and every 10 minutes.` }));
    if (st.upcoming > 0 && st.matched === 0) ghlCard.appendChild(el("div", { style: "font-size:12.5px;color:var(--warn);margin-top:6px", text: "None of the upcoming jobs could be matched to a GHL appointment yet, so a move can't be recognised. Press Check GHL now and see if that changes." }));
    if (st.push) {
      const pu = st.push, bad = pu.failed || pu.error;
      ghlCard.appendChild(el("div", { "data-part": "ghl-push", style: `font-size:13px;margin-top:6px;color:${bad ? "var(--warn)" : "var(--sub)"}`, text: st.calSync === "off" ? "Calendar sync with GHL is off." : st.calSync === "pull" ? "Calendar sync: GHL to tracker only." : `Changes made here go to GHL: ${pu.sent} sent since the last restart, ${pu.waiting} waiting${pu.failed ? `, ${pu.failed} couldn't be sent` : ""}.${pu.error ? " " + pu.error : ""}` }));
    }
    if (st.push && st.calSync === "on" && (st.push.waiting || st.push.failed || st.push.error)) ghlCard.appendChild(el("button", { class: "ghost", "data-act": "ghl-push-now", style: "margin-top:6px", text: "Send to GHL now", onclick: (e) => pushToGhlNow(e.target, async () => drawGhl(await api("/api/owner/ghl-sync-status"))) }));
    const out = el("div", { style: "margin-top:8px;font-size:13px", "data-part": "ghl-result" });
    if (result) out.textContent = result.configured === false ? "Not set up." : `Checked ${result.checked} customer${result.checked === 1 ? "" : "s"}: ${result.titles} title${result.titles === 1 ? "" : "s"}, ${result.times} time${result.times === 1 ? "" : "s"} and ${result.calendars} calendar${result.calendars === 1 ? "" : "s"} updated, ${result.merged} moved appointment${result.merged === 1 ? "" : "s"} merged${result.mergedNames && result.mergedNames.length ? " (" + result.mergedNames.join(", ") + ")" : ""}${result.unreadable ? `. ${result.unreadable} couldn't be read from GHL and were left alone` : ""}.`;
    const btn = el("button", { class: "ghost", "data-act": "ghl-check", style: "margin-top:8px", text: "Check GHL now", onclick: async () => { btn.disabled = true; btn.textContent = "Checking GHL..."; try { const r = await api("/api/owner/ghl-heal", { method: "POST", body: "{}" }); drawGhl(await api("/api/owner/ghl-sync-status"), r); } catch (e) { btn.disabled = false; btn.textContent = "Check GHL now"; alert(e.message || "Couldn't check GHL."); } } });
    ghlCard.appendChild(btn); ghlCard.appendChild(out);
    if (st.everyMinutes > 0) ghlCard.appendChild(el("div", { class: "muted", "data-part": "ghl-auto", style: "font-size:12px;margin-top:8px", text: `The full check (no-shows and cancelled jobs too) runs by itself every ${st.everyMinutes} minute${st.everyMinutes === 1 ? "" : "s"}, so a no-show that GHL moves to a new day comes back on its own.` }));
    else ghlCard.appendChild(el("div", { class: "muted", "data-part": "ghl-auto", style: "font-size:12px;margin-top:8px;color:var(--warn)", text: "The automatic check is switched off on this shop (GHL_CHECK_MINUTES is 0)." }));
    ghlCard.appendChild(cmpBox); drawCompare();
  };
  // "Compare with GHL": every place this shop disagrees with GHL. Reading it changes nothing; the buttons fix one thing at a time (or everything the automatic check can fix).
  const cmpBox = el("div", { "data-part": "ghl-compare", style: "margin-top:12px;padding-top:10px;border-top:1px solid var(--border)" });
  const KIND = { rescheduled: "Rescheduled in GHL, not moved here", "cancelled-here-live-there": "Cancelled here by a person, but still live in GHL", "cancelled-in-ghl": "Cancelled in GHL, still live here", "not-in-ghl": "Linked to GHL, but GHL has no matching appointment (check it by hand)", time: "Different time in GHL", "noshow-in-ghl": "No-show in GHL, still pending here" };
  const ACTION = { heal: "Fix", cancel: "Cancel it here", "bring-back": "Bring it back" };
  const shortWhen = (iso) => (iso ? new Date(iso).toLocaleString("en-US", { timeZone: "America/New_York", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "none");
  const niceStatus = (x) => String(x || "pending").replace("_", "-");
  async function runCompare() {
    cmpBox.innerHTML = ""; cmpBox.appendChild(el("div", { class: "muted", style: "font-size:13px", text: "Comparing every customer with GHL. This can take up to a minute..." }));
    let r; try { r = await api("/api/owner/ghl-alignment"); } catch (e) { cmpBox.innerHTML = ""; cmpBox.appendChild(el("div", { style: "color:var(--red);font-size:13px", text: e.message })); return; }
    cmpBox.innerHTML = "";
    if (!r.configured) { cmpBox.appendChild(el("div", { class: "muted", style: "font-size:13px", text: "This shop isn't connected to GHL's API, so it can't be compared." })); return; }
    cmpBox.appendChild(el("div", { "data-part": "ghl-compare-summary", style: "font-size:13px;margin-bottom:8px", text: `Compared ${r.checked} customer${r.checked === 1 ? "" : "s"} with GHL${r.unreadable ? ` (${r.unreadable} couldn't be read just now)` : ""}. ${r.differences.length ? `${r.differences.length} difference${r.differences.length === 1 ? "" : "s"} found.` : "Everything matches GHL."}` }));
    if (r.differences.some((d) => d.action === "heal")) cmpBox.appendChild(el("button", { class: "primary", "data-act": "ghl-fix-all", style: "margin-bottom:10px", text: "Fix everything that can be fixed automatically", onclick: async (e) => { e.target.disabled = true; e.target.textContent = "Fixing..."; try { await api("/api/owner/ghl-heal", { method: "POST" }); } catch (err) { /* shown by the next comparison */ } runCompare(); } }));
    Object.keys(KIND).forEach((k) => { const rows = r.differences.filter((d) => d.kind === k); if (!rows.length) return;
      cmpBox.appendChild(el("div", { class: "muted", style: "font-size:11.5px;letter-spacing:0.04em;margin:10px 0 4px", text: `${KIND[k].toUpperCase()} (${rows.length})` }));
      rows.forEach((d) => cmpBox.appendChild(el("div", { "data-part": "ghl-diff", "data-kind": d.kind, style: "padding:8px 0;border-top:1px solid var(--border)" }, [
        el("div", { style: "font-size:13px;font-weight:500", text: [d.customer, (d.car || "").slice(0, 46)].filter(Boolean).join(" \u00B7 ") }),
        el("div", { class: "muted", style: "font-size:12px;margin-top:2px", text: `Here: ${niceStatus(d.trackerStatus)}, ${shortWhen(d.trackerDate)}  \u2192  GHL: ${String(d.ghlStatus || "").toLowerCase() || "?"}, ${shortWhen(d.ghlDate)}` }),
        d.action ? el("button", { class: "ghost", "data-act": "ghl-fix", "data-action": d.action, style: "margin-top:6px;font-size:12px", text: ACTION[d.action], onclick: async (e) => { e.target.disabled = true; try { await api("/api/owner/ghl-alignment/fix", { method: "POST", body: JSON.stringify({ saleId: d.saleId, action: d.action }) }); } catch (err) { e.target.textContent = err.message; return; } runCompare(); } }) : null,
      ])));
    });
    cmpBox.appendChild(el("div", { class: "muted", style: "font-size:11.5px;margin-top:10px", text: "This compares customers with a job from two months ago to three months ahead. It does not look for appointments GHL has that the tracker never received: More \u2192 Test tool shows what GHL sent." }));
  }
  function drawCompare() {
    cmpBox.innerHTML = "";
    cmpBox.appendChild(el("button", { class: "ghost", "data-act": "ghl-compare", text: "Compare with GHL", onclick: runCompare }));
    cmpBox.appendChild(el("div", { class: "muted", style: "font-size:12px;margin-top:6px", text: "Lists every place this shop disagrees with GHL (a no-show GHL moved, a cancel that didn't arrive, a different time). Looking changes nothing." }));
  }
  api("/api/owner/ghl-sync-status").then((st) => drawGhl(st), () => drawGhl(null));
  const body = el("div");
  const salesReps = await api("/api/manager/salesreps-list");
  const employees = await api("/api/manager/employees");
  const managersList = await api("/api/manager/managers-list");

  const autoFixResult = el("div", { style: "margin-top:10px" });
  const autoFixBtn = el("button", { class: "primary", style: "background:var(--green)", onclick: async () => {
    const r = await api("/api/manager/cleanup-auto-fix", { method: "POST", body: JSON.stringify({ dryRun: true }) });
    autoFixResult.innerHTML = "";
    if (r.fixedService + r.fixedRep === 0) {
      autoFixResult.appendChild(el("div", { class: "muted", text: "Nothing found that can be auto-fixed from the car/title text — the rest genuinely need a human look." }));
      return;
    }
    autoFixResult.appendChild(el("div", { class: "card" }, [
      el("div", { style: "font-size:12.5px;margin-bottom:6px", text: `Would auto-fix ${r.fixedService} service(s) and ${r.fixedRep} sales rep(s) from the car/title text. ${r.stillNeedsPrice} job(s) still need a price entered by hand — that can never be guessed.` }),
      el("button", { class: "primary", style: "background:var(--red)", onclick: async () => {
        if (!confirm(`Apply these ${r.fixedService + r.fixedRep} fixes now?`)) return;
        await api("/api/manager/cleanup-auto-fix", { method: "POST", body: JSON.stringify({ dryRun: false }) });
        autoFixResult.innerHTML = "";
        load();
      }, text: `Apply ${r.fixedService + r.fixedRep} fixes now` }),
    ]));
    r.preview.forEach((p) => {
      autoFixResult.appendChild(el("div", { class: "card", style: "font-size:11.5px" }, [
        el("div", { text: p.car }),
        el("div", { class: "muted" }, [
          p.serviceFix ? el("span", { text: `Service → ${p.serviceFix}  ` }) : null,
          p.repFix ? el("span", { text: `Rep → ${p.repFix}` }) : null,
        ]),
      ]));
    });
  }, text: "Auto-fix what we can from car/title text" });
  content.appendChild(el("div", { class: "card" }, [
    el("div", { class: "muted", style: "margin-bottom:8px", text: "Detects service and sales rep the same way the live GHL flow already does — from the car/title text (e.g. \"DG 2024 Toyota Venza Ceramic Coating\"). Only fixes what it can clearly detect; price always needs a human. Preview first, nothing changes until you confirm." }),
    autoFixBtn, autoFixResult,
  ]));

  const calMapResult = el("div", { style: "margin-top:10px" });
  content.appendChild(el("div", { class: "card" }, [
    el("div", { class: "muted", style: "margin-bottom:8px", text: "CALENDAR → SERVICE MAPPING — for jobs whose title has nothing to guess from (a genuine online booking's title is often just the customer's name). Which calendar it came through is unambiguous, so tell it once here and it'll auto-fill going forward." }),
    el("button", { class: "primary", onclick: async () => {
      const d = await api("/api/manager/calendar-service-map");
      calMapResult.innerHTML = "";
      if (d.seenCalendars.length === 0) { calMapResult.appendChild(el("div", { class: "muted", text: "No calendar IDs seen in your data yet." })); return; }
      d.seenCalendars.forEach((c) => {
        const select = el("select", { style: "max-width:180px" }, [
          el("option", { value: "", text: "Not mapped yet..." }),
          el("option", { value: "Window Tint", text: "Window Tint", ...(d.map[c.calendarId] === "Window Tint" ? { selected: "true" } : {}) }),
          el("option", { value: "Ceramic Coating", text: "Ceramic Coating", ...(d.map[c.calendarId] === "Ceramic Coating" ? { selected: "true" } : {}) }),
          el("option", { value: "PPF", text: "PPF", ...(d.map[c.calendarId] === "PPF" ? { selected: "true" } : {}) }),
        ]);
        calMapResult.appendChild(el("div", { class: "card row" }, [
          el("div", { style: "font-size:12px" }, [
            el("div", { class: "mono", style: "font-size:11px", text: c.calendarId }),
            el("div", { class: "muted", style: "font-size:11px", text: `e.g. "${c.exampleCar}"` }),
          ]),
          el("div", { style: "display:flex;gap:8px;align-items:center" }, [
            select,
            el("button", { class: "ghost", onclick: async () => {
              if (!select.value) return;
              await api("/api/manager/calendar-service-map", { method: "POST", body: JSON.stringify({ calendarId: c.calendarId, service: select.value }) });
              const r = await api("/api/manager/cleanup-fix-by-calendar", { method: "POST", body: JSON.stringify({ dryRun: false }) });
              alert(`Saved. Fixed ${r.fixed} existing job(s) using this mapping.`);
              load();
            }, text: "Save" }),
          ]),
        ]));
      });
    }, text: "Show calendars seen so far" }),
    calMapResult,
  ]));

  const selectedForOnline = new Set();
  const bulkOnlineBar = el("div", { style: "display:none;margin-bottom:12px" });
  function updateBulkBar() {
    if (selectedForOnline.size === 0) { bulkOnlineBar.style.display = "none"; return; }
    bulkOnlineBar.style.display = "block";
    bulkOnlineBar.innerHTML = "";
    bulkOnlineBar.appendChild(el("div", { class: "card", style: "border-color:var(--amber)" }, [
      el("div", { style: "font-size:12.5px;margin-bottom:8px", text: `${selectedForOnline.size} job(s) selected — for genuine website self-bookings where nobody actually closed the deal.` }),
      el("button", { class: "primary", style: "background:var(--amber)", onclick: async () => {
        if (!confirm(`Mark ${selectedForOnline.size} job(s) as Online Booking? This clears any missing-rep flag on them.`)) return;
        await api("/api/manager/cleanup-mark-online", { method: "POST", body: JSON.stringify({ ids: Array.from(selectedForOnline) }) });
        selectedForOnline.clear();
        load();
      }, text: `Mark ${selectedForOnline.size} as Online Booking` }),
    ]));
  }

  async function load() {
    const jobs = await api("/api/manager/needs-cleanup");
    clearHeightLocked(body);
    selectedForOnline.clear();
    updateBulkBar();
    if (jobs.length === 0) { body.appendChild(el("div", { class: "muted", text: "Nothing to clean up — every job has a price and a sales rep or walk-in assignment." })); return; }
    jobs.forEach((job) => {
      const priceInput = el("input", { type: "number", value: job.basePrice || job.titlePrice || "", placeholder: "Base price", style: "max-width:100px" }); // a title price is offered, ready to save
      const serviceSelect = el("select", { style: "max-width:170px" }, [
        el("option", { value: "", text: "Set service..." }),
        el("option", { value: "Window Tint", text: "Window Tint", ...(job.baseService === "Window Tint" ? { selected: "true" } : {}) }),
        el("option", { value: "Ceramic Coating", text: "Ceramic Coating", ...(job.baseService === "Ceramic Coating" ? { selected: "true" } : {}) }),
        el("option", { value: "PPF", text: "PPF", ...(job.baseService === "PPF" ? { selected: "true" } : {}) }),
      ]);
      const repSelect = el("select", { style: "max-width:200px" }, [
        el("option", { value: "", text: "Assign a sales rep..." }),
        ...salesReps.map((r) => el("option", { value: r.id, text: r.name, ...(job.salesRepId === r.id ? { selected: "true" } : {}) })),
      ]);
      const closerSelect = el("select", { style: "max-width:200px" }, [
        el("option", { value: "", text: "...or a walk-in closer" }),
        ...employees.map((e) => el("option", { value: `employee::${e.id}`, text: `${e.name} (tech)`, ...(job.walkInClosedById === e.id ? { selected: "true" } : {}) })),
        ...managersList.map((m) => el("option", { value: `manager::${m.id}`, text: `${m.name} (manager)`, ...(job.walkInClosedById === m.id ? { selected: "true" } : {}) })),
      ]);
      const saveNotice = el("span", { class: "muted", style: "font-size:11px" });
      const onlineCheckbox = job.missingRep ? el("input", { type: "checkbox", onchange: (e) => {
        if (e.target.checked) selectedForOnline.add(job.id); else selectedForOnline.delete(job.id);
        updateBulkBar();
      } }) : null;

      body.appendChild(el("div", { class: "card" }, [
        el("div", { style: "display:flex;gap:8px;align-items:flex-start" }, [
          onlineCheckbox ? el("div", { style: "padding-top:2px" }, [onlineCheckbox]) : null,
          el("div", { style: "flex:1" }, [
            el("div", { style: "font-weight:500", text: job.car }),
            el("div", { class: "muted", style: "font-size:12.5px;margin-bottom:8px", text: `${formatDateTime(job.date)}${job.customerName ? " · " + job.customerName : ""} · ${job.baseService || "no service set"}` }),
            el("div", { style: "display:flex;gap:6px;margin-bottom:6px;flex-wrap:wrap" }, [
              job.missingPrice ? el("span", { class: "pill", style: "background:var(--amberDim);color:var(--amber)", text: "Missing price" }) : null,
              job.missingRep ? el("span", { class: "pill", style: "background:var(--amberDim);color:var(--amber)", text: "Missing sales rep — check the box above to bulk-mark as Online Booking" }) : null,
              job.missingService ? el("span", { class: "pill", style: "background:var(--amberDim);color:var(--amber)", text: "Missing service" }) : null,
            ]),
            el("div", { style: "display:flex;gap:8px;flex-wrap:wrap;align-items:center" }, [
              priceInput, serviceSelect, repSelect, closerSelect,
              el("button", { class: "primary", onclick: async () => {
                const patch = {};
                if (priceInput.value) patch.basePrice = priceInput.value;
                if (serviceSelect.value) patch.baseService = serviceSelect.value;
                if (repSelect.value) patch.salesRepId = repSelect.value;
                if (closerSelect.value) {
                  const [type, id] = closerSelect.value.split("::");
                  patch.isWalkIn = true; patch.walkInClosedByType = type; patch.walkInClosedById = id;
                }
                await api(`/api/manager/jobs/${job.id}`, { method: "PATCH", body: JSON.stringify(patch) });
                saveNotice.textContent = "Saved ✓"; saveNotice.style.color = "var(--green)";
                setTimeout(load, 600);
              }, text: "Save" }),
              saveNotice,
            ]),
          ]),
        ]),
      ]));
    });
  }
  content.appendChild(el("div", { class: "muted", style: "margin-bottom:14px", text: "Every job missing a base price or a sales rep, regardless of date. Fix what you can here — the rest can just stay as-is going forward." }));
  content.appendChild(bulkOnlineBar);
  // Jobs whose title carries a price that the tracker isn't using: a price typed in by hand, or a job that's already paid.
  const priceBox = el("div");
  async function loadPriceMismatches() {
    let rows;
    try { rows = await api("/api/manager/price-mismatches"); } catch (e) { return; }
    priceBox.innerHTML = "";
    if (rows.length === 0) return;
    const act = (id, body, ask) => async () => {
      if (ask && !confirm(ask)) return;
      try { await api(`/api/manager/jobs/${id}`, { method: "PATCH", body: JSON.stringify(body) }); await loadPriceMismatches(); }
      catch (err) { alert(err.message || "Couldn't change that."); }
    };
    const useAll = async () => {
      if (!confirm(`Use the title's price on all ${rows.length} of these?\n\nThis includes jobs that are already paid or completed${rows.some((r) => r.priceLocked) ? " and prices someone typed in by hand" : ""}. Every change is written to Edit History.`)) return;
      try { const r = await api("/api/manager/price-mismatches/use-title", { method: "POST", body: "{}" }); await loadPriceMismatches(); alert(`${r.changed} price${r.changed === 1 ? "" : "s"} changed to match the title.`); }
      catch (err) { alert(err.message || "Couldn't change that."); }
    };
    priceBox.appendChild(el("div", { class: "card", style: "border-color:var(--amber)" }, [
      el("div", { class: "muted", style: "margin-bottom:4px", text: `PRICE DOESN'T MATCH THE TITLE (${rows.length})` }),
      el("button", { class: "primary", "data-act": "use-title-all", style: "font-size:12px;padding:7px 12px;margin:2px 0 8px", text: `Use the title's price on all (${rows.length})`, onclick: useAll }),
      el("div", { class: "muted", style: "font-size:11.5px;margin-bottom:8px", text: "The price at the end of the title (like $644-$50) is what the team keeps up to date. Every job follows it automatically, paid or not. These didn't, because someone typed a price in by hand, or the job was already paid before that rule started." }),
      ...rows.map((r) => el("div", { style: "padding:8px 0;border-top:0.5px solid var(--border)" }, [
        el("div", { style: "font-weight:500", text: r.car }),
        el("div", { class: "muted", style: "font-size:11.5px", text: `${r.customerName ? r.customerName + " · " : ""}${formatDateTime(r.date)}` }),
        el("div", { style: "font-size:12px", text: `Tracker has ${money(r.basePrice)} · the title says ${money(r.titlePrice)}${r.titleDeposit > 0 ? ` (${money(r.titleDeposit)} deposit)` : ""}${r.ghlValue != null ? ` · GHL ${money(r.ghlValue)}` : ""}` }),
        r.upsellTotal > 0 ? el("div", { "data-part": "price-upsell", style: `font-size:12px;color:${r.trackerIncludesUpsell ? "#6BF0B4" : "var(--muted)"}`, text: r.trackerIncludesUpsell ? `The tracker's price is the total with the ${money(r.upsellTotal)} upsell (${money(r.titlePrice)} + ${money(r.upsellTotal)}). Using the title's price puts the base price back to ${money(r.titlePrice)}. The upsell stays on its own, and the job's total stays ${money(r.basePrice)}.` : `This job also has ${money(r.upsellTotal)} in upsells, kept separately. Changing the base price does not touch them.` }) : null,
        el("div", { style: "font-size:11px;color:var(--amber)", text: [r.priceLocked ? "price typed in by hand" : null, r.closed ? "already paid or completed" : null].filter(Boolean).join(" · ") }),
        el("div", { style: "display:flex;gap:8px;margin-top:6px;flex-wrap:wrap" }, [
          el("button", { class: "primary", style: "font-size:12px;padding:6px 12px", text: `Use the title's price (${money(r.titlePrice)})`, onclick: act(r.id, { useTitlePrice: true }, r.closed ? "This job is already paid or completed. Changing its price changes revenue and commission for that period. Continue?" : null) }),
          el("button", { class: "ghost", style: "font-size:12px", text: `Keep ${money(r.basePrice)}`, onclick: act(r.id, { dismissPriceMismatch: true }) }),
        ]),
      ])),
    ]));
  }
  // Jobs kept at $0 because their title has no price (the add-on appointment next to a priced job). One quiet line, so a price somebody forgot can't hide.
  const unpricedBox = el("div", { "data-part": "unpriced-card" });
  async function loadUnpriced() {
    let rows;
    try { rows = await api("/api/manager/unpriced"); } catch (e) { return; }
    unpricedBox.innerHTML = "";
    if (rows.length === 0) return;
    const list = el("div", { style: "display:none;margin-top:8px" }, rows.map((r) => el("div", { style: "padding:8px 0;border-top:0.5px solid var(--border)" }, [
      el("div", { style: "font-weight:500", text: r.car }),
      el("div", { class: "muted", style: "font-size:11.5px", text: `${r.customerName ? r.customerName + " \u00B7 " : ""}${formatDateTime(r.date)}${r.ghlValue ? ` \u00B7 GHL has ${money(r.ghlValue)} (not used)` : ""}` }),
      el("button", { class: "ghost", style: "font-size:11px;padding:3px 9px;margin-top:5px", text: "Add a price", onclick: async () => {
        const v = prompt("Price for this job:"); if (v === null || !(parseFloat(v) > 0)) return;
        try { await api(`/api/manager/jobs/${r.id}`, { method: "PATCH", body: JSON.stringify({ basePrice: v }) }); await loadUnpriced(); } catch (err) { alert(err.message || "Couldn't change that."); }
      } }),
    ])));
    const head = el("button", { class: "ghost", style: "width:100%;text-align:left;font-size:12.5px", text: "" });
    const label = (open) => `${open ? "\u25BE" : "\u25B8"} ${rows.length} job${rows.length === 1 ? "" : "s"} with no price in the title, kept at $0 (add-ons booked next to a priced job)`;
    head.textContent = label(false);
    head.onclick = () => { const open = list.style.display === "none"; list.style.display = open ? "block" : "none"; head.textContent = label(open); };
    unpricedBox.appendChild(el("div", { class: "card" }, [head, list]));
  }
  content.appendChild(priceBox);
  content.appendChild(unpricedBox);
  content.appendChild(body);
  loadPriceMismatches();
  loadUnpriced();
  await load();
}

function clear(node) { node.innerHTML = ""; return node; }

// ---------------- Search — find a job by customer name, phone, email, or car ----------------
async function renderSearch(content) {
  const input = el("input", { placeholder: "Search by name, phone, email, or car...", style: "max-width:400px" });
  const results = el("div", { style: "margin-top:14px" });
  let timer;
  async function runSearch() {
    const q = input.value.trim();
    if (!q) { results.innerHTML = ""; return; }
    const rows = await api(`/api/manager/search?q=${encodeURIComponent(q)}`);
    clearHeightLocked(results);
    if (rows.length === 0) { results.appendChild(el("div", { class: "muted", text: "No matches." })); return; }
    rows.forEach((s) => {
      const upsellPills = (s.upsells || []).length
        ? el("div", { style: "margin-top:6px" }, s.upsells.map((u) => el("span", { class: "pill", text: `${u.name} — ${money(u.price)} (${u.attributedToName})` })))
        : null;

      const detailWrap = el("div", { style: "display:none;margin-top:10px;border-top:0.5px solid var(--border);padding-top:10px" });
      function buildDetail() {
        detailWrap.innerHTML = "";
        const closerLabel = s.salesRepName ? `Sales rep: ${s.salesRepName}` : s.isWalkIn ? "Walk-in (no rep)" : s.isOnlineBooking ? "Online booking" : "Unassigned";
        detailWrap.appendChild(el("div", { class: "muted", style: "font-size:12.5px;margin-bottom:8px" }, [
          el("div", { text: `Base price: ${money(s.basePrice)}` }),
          el("div", { text: closerLabel }),
          s.managerHelperNames ? el("div", { text: `Manager help: ${s.managerHelperNames}` }) : null,
        ]));
        detailWrap.appendChild(renderPhotoGrid(s, runSearch));
        detailWrap.appendChild(renderNotesSection(s, runSearch));
      }
      buildDetail();

      const card = el("div", {
        class: "card", style: "cursor:pointer",
        onclick: (e) => {
          if (e.target.closest("button, input, select, textarea, a")) return; // don't toggle when interacting with something inside
          const showing = detailWrap.style.display !== "none";
          detailWrap.style.display = showing ? "none" : "block";
        },
      }, [
        el("div", { class: "row" }, [
          el("div", {}, [
            el("div", { style: "font-weight:500", text: s.car }),
            el("div", { class: "muted", text: `${s.customerName || ""}${s.customerPhone ? " · " + s.customerPhone : ""}${s.customerEmail ? " · " + s.customerEmail : ""}` }),
            el("div", { class: "muted", text: `${formatDateTime(s.date)} · ${s.employeeNames} · ${s.baseService || ""}` }),
          ]),
          el("div", { style: "text-align:right" }, [
            el("div", { class: "mono", style: "color:var(--amber)", text: money(s.total) }),
            el("div", { class: "muted", style: "font-size:11.5px", text: `${s.status || "pending"}${s.completed ? " · complete" : ""}${s.paid ? " · paid (" + (s.paymentMethod === "cash" ? "cash" : "card") + ")" : " · unpaid"}` }),
          ]),
        ]),
        upsellPills,
        el("div", { class: "muted", style: "font-size:10.5px;margin-top:6px", text: "Tap for full details, photos, and notes" }),
        detailWrap,
      ]);
      results.appendChild(card);
    });
  }
  input.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(runSearch, 300); });
  content.appendChild(el("div", { class: "field" }, [el("label", { text: "Look up a customer, vehicle, or job" }), input]));
  content.appendChild(results);
}

// ---------------- Manager's own performance — managers upsell too ----------------
// The whole shop's upsells and walk-ins, for every manager. Read-only. Pay and commission are deliberately not on it.
async function renderShopPerformance(content) {
  const body = el("div");
  const picker = renderPeriodPicker((params) => load(params), "month");
  const head = (text) => el("div", { class: "muted", style: "margin:16px 0 8px;font-weight:600;letter-spacing:0.04em", text });
  const metric = (label, value, color) => el("div", { class: "metric" }, [el("div", { class: "metric-label", text: label }), el("div", { class: "metric-value mono", style: color ? `color:${color}` : "", text: value })]);
  const tag = (text, color) => el("span", { style: `font-size:10px;font-weight:600;letter-spacing:0.04em;padding:1px 6px;border:0.5px solid ${color};color:${color};border-radius:4px;margin-left:6px;white-space:nowrap`, text });
  const empty = (text) => el("div", { class: "muted", style: "font-size:12.5px;padding:4px 0", text });
  async function load(params) {
    const p = params || picker.getParams();
    const d = await api(`/api/manager/shop-performance?${new URLSearchParams(p).toString()}`);
    clearHeightLocked(body);
    const u = d.upsells, w = d.walkIns;
    const iAm = d.you && d.you.role === "manager" ? d.you.id : null;
    const mine = (key) => iAm && key === "m:" + iAm;                 // a row in the upsell list
    const mineClosing = (key) => iAm && key === "manager:" + iAm;    // a row in the walk-in closers list

    body.appendChild(head("UPSELLS: WHOLE SHOP"));
    body.appendChild(el("div", { class: "metric-grid" }, [
      metric("Upsells sold", money(u.soldRevenue), "var(--cyan)"),
      metric("Number sold", String(u.soldCount)),
      metric("Cars with an upsell", String(u.carsWithUpsell)),
      metric("Attach rate", u.carsServiced > 0 ? `${Math.round(u.attachRate)}%` : "-"),
      metric("Collected so far", money(u.collectedRevenue), "var(--green)"),
    ]));
    body.appendChild(el("div", { class: "muted", style: "font-size:11.5px;margin:-4px 0 10px", text: u.carsServiced > 0 ? `Attach rate is the share of the ${u.carsServiced} serviced car${u.carsServiced !== 1 ? "s" : ""} that had at least one upsell. "Collected" is the part on jobs already paid.` : "Attach rate shows once a car is marked service complete." }));
    body.appendChild(el("div", { class: "card" }, [
      el("div", { class: "muted", style: "margin-bottom:8px", text: "WHO SOLD THEM" }),
      u.byPerson.length === 0 ? empty("No upsells in this period.") : null,
      ...u.byPerson.map((r, i) => el("div", { class: "row", style: `align-items:flex-start;margin-bottom:4px;padding:6px;border-radius:6px;${mine(r.key) ? "background:var(--cardAlt)" : ""}` }, [
        el("div", { style: r.revenue === 0 ? "color:var(--muted)" : "" }, [
          el("div", {}, [el("span", { class: "mono muted", style: "display:inline-block;width:22px", text: r.revenue > 0 ? `${i + 1}.` : "" }), el("span", { style: "font-weight:500", text: r.name }), mine(r.key) ? tag("YOU", "var(--cyan)") : null]),
          el("div", { class: "muted", style: "font-size:11px;margin-left:22px", text: [r.role, r.count > 0 ? `${r.cars} car${r.cars !== 1 ? "s" : ""}` : "nothing sold"].filter(Boolean).join(" · ") }),
        ]),
        el("div", { style: "text-align:right;white-space:nowrap;margin-left:10px" }, [el("div", { class: "mono", style: r.revenue === 0 ? "color:var(--muted)" : "font-weight:600", text: money(r.revenue) }), el("div", { class: "muted", style: "font-size:11px", text: `${r.count}x` })]),
      ])),
    ]));
    body.appendChild(el("div", { class: "card" }, [
      el("div", { class: "muted", style: "margin-bottom:8px", text: "WHAT SOLD" }),
      u.byItem.length === 0 ? empty("Nothing yet.") : null,
      ...u.byItem.map((r) => el("div", { class: "row", style: "margin-bottom:4px;align-items:flex-start" }, [el("span", { text: r.name }), el("span", { class: "mono muted", style: "white-space:nowrap;margin-left:10px", text: `${r.count}x · ${money(r.revenue)}` })])),
    ]));

    body.appendChild(head("WALK-INS: WHOLE SHOP"));
    body.appendChild(el("div", { class: "metric-grid" }, [
      metric("Walk-ins", String(w.total)),
      metric("Share of all jobs", w.allJobs > 0 ? `${Math.round(w.sharePercent)}%` : "-"),
      metric("Arrived", String(w.arrived)),
      metric("Paid", String(w.paid), "var(--green)"),
      metric("Walk-in revenue", money(w.revenue), "var(--green)"),
      metric("Average ticket", money(w.avgTicket)),
    ]));
    body.appendChild(el("div", { class: "muted", style: "font-size:11.5px;margin:-4px 0 10px", text: `Revenue is what walk-ins actually paid, upsells included (the same basis as the owner's dashboard). "My performance" shows base price only, because that's what your walk-in commission is figured on.` }));
    if (w.needsCloser > 0) {
      body.appendChild(el("div", { class: "card", style: "border-color:var(--amber)" }, [
        el("div", { style: "font-weight:600;color:var(--amber)", text: `${w.needsCloser} walk-in${w.needsCloser !== 1 ? "s have" : " has"} no closer recorded` }),
        el("div", { class: "muted", style: "font-size:12px", text: "Open the job on Job Status and choose who closed it, so the right person gets the credit." }),
      ]));
    }
    body.appendChild(el("div", { class: "card" }, [
      el("div", { class: "muted", style: "margin-bottom:8px", text: "WHO CLOSED THEM" }),
      w.byCloser.length === 0 ? empty("No walk-ins in this period.") : null,
      ...w.byCloser.map((r) => el("div", { class: "row", style: `align-items:flex-start;margin-bottom:4px;padding:6px;border-radius:6px;${mineClosing(r.key) ? "background:var(--cardAlt)" : ""}` }, [
        el("div", {}, [
          el("div", {}, [el("span", { style: `font-weight:500;${r.name === "No closer recorded" ? "color:var(--amber)" : ""}`, text: r.name }), mineClosing(r.key) ? tag("YOU", "var(--cyan)") : null]),
          el("div", { class: "muted", style: "font-size:11px", text: [r.role, `${r.closed} closed`, `${r.arrivedPaid} arrived + paid`].filter(Boolean).join(" · ") }),
        ]),
        el("div", { class: "mono", style: "white-space:nowrap;margin-left:10px;font-weight:600", text: money(r.revenue) }),
      ])),
    ]));
    if (w.byService.length > 0) {
      body.appendChild(el("div", { class: "card" }, [
        el("div", { class: "muted", style: "margin-bottom:8px", text: "BY SERVICE" }),
        ...w.byService.map((r) => el("div", { class: "row", style: "margin-bottom:4px;align-items:flex-start" }, [el("span", { text: r.service }), el("span", { class: "mono muted", style: "white-space:nowrap;margin-left:10px", text: `${r.count} walk-in${r.count !== 1 ? "s" : ""} · ${money(r.revenue)}` })])),
      ]));
    }
    body.appendChild(el("div", { class: "card" }, [
      el("div", { class: "muted", style: "margin-bottom:8px", text: `WALK-INS IN THIS PERIOD${w.total > w.recent.length ? ` (latest ${w.recent.length} of ${w.total})` : ""}` }),
      w.recent.length === 0 ? empty("None.") : null,
      ...w.recent.map((r) => el("div", { style: "padding:6px 0;border-top:0.5px solid var(--border)" }, [
        el("div", { class: "row" }, [
          el("span", { style: "font-weight:500" }, [el("span", { text: r.car }), r.paid ? tag("PAID", "var(--green)") : r.status === "arrived" ? tag("ARRIVED", "var(--sub)") : r.status === "no_show" ? tag("NO-SHOW", "var(--red)") : tag("BOOKED", "var(--muted)")]),
          el("span", { class: "mono", text: money(r.total) }),
        ]),
        el("div", { class: "muted", style: "font-size:11.5px", text: `${formatDateTime(r.date)}${r.service ? " · " + r.service : ""} · ${r.closerName ? "closed by " + r.closerName : "no closer recorded"}` }),
      ])),
    ]));
  }
  content.appendChild(el("div", { class: "muted", style: "margin-bottom:12px", text: "The whole shop's upsells and walk-ins, not just yours. Every manager sees the same numbers. Pay and commission stay private." }));
  content.appendChild(picker.el);
  content.appendChild(body);
  await load();
}

async function renderManagerPerformance(content) {
  const body = el("div");
  const picker = renderPeriodPicker((params) => load(params), "month");
  async function load(params) {
    const p = params || picker.getParams();
    const qs = new URLSearchParams(p).toString();
    const stats = await api(`/api/manager/performance?${qs}`);
    clearHeightLocked(body);
    body.appendChild(el("div", { class: "metric-grid" }, [
      el("div", { class: "metric" }, [el("div", { class: "metric-label", text: "Your upsell revenue" }), el("div", { class: "metric-value mono", style: "color:var(--cyan)", text: money(stats.upsellRevenue) })]),
      el("div", { class: "metric" }, [el("div", { class: "metric-label", text: "Cars you upsold" }), el("div", { class: "metric-value mono", text: stats.cars })]),
      el("div", { class: "metric" }, [el("div", { class: "metric-label", text: "Cars you worked" }), el("div", { class: "metric-value mono", text: stats.carsWorked || 0 })]),
      stats.commissionRate > 0 ? el("div", { class: "metric" }, [el("div", { class: "metric-label", text: `Est. commission (${stats.commissionRate}%)` }), el("div", { class: "metric-value mono", style: "color:var(--green)", text: money(stats.commission) })]) : null,
    ]));
    if (stats.top && stats.top.length) {
      body.appendChild(el("div", { class: "card" }, [
        el("div", { class: "muted", style: "margin-bottom:8px", text: "STRONG SUIT" }),
        ...stats.top.map((t) => el("div", { class: "row", style: "margin-bottom:4px" }, [el("span", { text: t.name }), el("span", { class: "mono muted", text: `${t.count}x · ${money(t.revenue)}` })])),
      ]));
    }
    if (stats.growthArea) {
      body.appendChild(el("div", { class: "card" }, [
        el("div", { class: "muted", style: "margin-bottom:8px", text: "GROWTH AREA" }),
        el("div", { class: "row" }, [el("span", { text: stats.growthArea.name }), el("span", { class: "mono muted", text: `${stats.growthArea.count}x · ${money(stats.growthArea.revenue)}` })]),
      ]));
    }
    if (stats.walkInCommissionRate > 0 || stats.walkInClosedCount > 0) {
      body.appendChild(el("div", { class: "card" }, [
        el("div", { class: "muted", style: "margin-bottom:8px", text: "WALK-INS YOU CLOSED" }),
        el("div", { class: "row", style: "margin-bottom:4px" }, [el("span", { class: "muted", text: "Closed this period" }), el("span", { class: "mono", text: stats.walkInClosedCount })]),
        el("div", { class: "row", style: "margin-bottom:4px" }, [el("span", { class: "muted", text: "Arrived and paid" }), el("span", { class: "mono", style: "color:var(--green)", text: stats.walkInArrivedPaidCount })]),
        stats.walkInCommissionRate > 0
          ? el("div", { class: "row", style: "border-top:0.5px solid var(--border);padding-top:8px;margin-top:4px" }, [
              el("span", { class: "muted", text: `Commission (${stats.walkInCommissionRate}%, only on arrived + paid)` }),
              el("span", { class: "mono", style: "color:var(--green);font-weight:600", text: money(stats.walkInCommission) }),
            ])
          : el("div", { class: "muted", style: "font-size:11px;border-top:0.5px solid var(--border);padding-top:8px;margin-top:4px", text: "No walk-in commission rate set for you yet." }),
      ]));
    }
    if (stats.tipDetails !== undefined && stats.tipDetails.length > 0) {
      body.appendChild(el("div", { class: "card" }, [
        el("div", { class: "row" }, [
          el("span", { class: "muted", style: "margin-bottom:8px", text: `TIPS (${stats.tipDetails.length} CAR${stats.tipDetails.length !== 1 ? "S" : ""})` }),
          el("span", { class: "mono", style: "color:var(--green);font-weight:600", text: money(stats.tipsTotal) }),
        ]),
        el("div", { style: "margin-top:4px" }, stats.tipDetails.map((t) => el("div", { class: "row", style: "font-size:11px;margin-bottom:3px" }, [
          el("span", { class: "muted", text: `${t.car} — ${money(t.totalAmount)} (split ${t.splitCount} way${t.splitCount !== 1 ? "s" : ""})` }),
          el("span", { class: "mono", text: money(t.yourShare) }),
        ]))),
      ]));
    }
    if (stats.payType) {
      body.appendChild(el("div", { class: "card" }, [
        el("div", { class: "muted", style: "margin-bottom:8px", text: stats.payType === "salary" ? `BASE PAY — SALARY ($${stats.salaryPerPeriod}/period)` : stats.payType === "hourly" ? `BASE PAY — HOURLY ($${stats.hourlyRate}/hr)` : `CAR COMMISSION (${stats.carCommissionRate}% PER CAR)` }),
        el("div", { class: "row" }, [
          el("span", { class: "muted", text: stats.payType === "salary" ? `${stats.basePay.daysPresent} full day(s), ${stats.basePay.daysHalf} half day(s), ${stats.basePay.daysAbsent} absent` : stats.payType === "hourly" ? `${stats.basePay.hoursCounted.toFixed(1)} hours worked` : `${(stats.basePay.carDetails || []).length} car(s) arrived + paid` }),
          el("span", { class: "mono", style: "color:var(--green);font-weight:600", text: money(baseOnly(stats.basePay)) }),
        ]),
        stats.payType === "commission" && (stats.basePay.carDetails || []).length > 0
          ? el("div", { style: "margin-top:6px" }, stats.basePay.carDetails.map((c) => el("div", { class: "row", style: "font-size:11px;margin-bottom:3px" }, [
              el("span", { class: "muted", text: `${c.car} — ${money(c.total != null ? c.total : c.basePrice)}${c.upsellTotal > 0 ? ` (incl. ${money(c.upsellTotal)} upsell)` : ""} (split ${c.splitCount} way${c.splitCount !== 1 ? "s" : ""})` }),
              el("span", { class: "mono", text: money(c.yourShare) }),
            ])))
          : null,
        extraCarBlock(stats.basePay),
      ]));
    }
    body.appendChild(el("div", { class: "card" }, [
      el("div", { class: "row" }, [
        el("span", { style: "font-weight:600;font-size:14px", text: "Total owed to you" }),
        el("span", { class: "mono", style: "color:var(--amber);font-weight:700;font-size:18px", text: money(stats.totalPay) }),
      ]),
    ]));
    body.appendChild(el("div", { class: "muted", style: "margin:16px 0 8px;font-size:11.5px;letter-spacing:0.04em", text: "CARS YOU UPSOLD THIS PERIOD" }));
    if (!stats.jobs || stats.jobs.length === 0) {
      body.appendChild(el("div", { class: "muted", text: "No upsells logged by you in this period." }));
    } else {
      stats.jobs.forEach((j) => {
        body.appendChild(el("div", { class: "card" }, [
          el("div", { class: "row" }, [
            el("div", {}, [
              el("div", { style: "font-weight:500", text: j.car }),
              el("div", { class: "muted", text: `${formatDateTime(j.date)}${j.customerName ? " · " + j.customerName : ""}` }),
            ]),
            el("div", { class: "mono", style: "color:var(--cyan)", text: money(j.upsells.reduce((a, u) => a + (parseFloat(u.price) || 0), 0)) }),
          ]),
          el("div", { style: "margin-top:6px" }, j.upsells.map((u) => el("span", { class: "pill", text: `${u.name} — ${money(u.price)}` }))),
        ]));
      });
    }
  }
  content.appendChild(el("button", { class: "ghost", style: "width:100%;margin-bottom:12px;text-align:left", text: "See the whole shop's upsells and walk-ins →", onclick: () => { currentTab = "manager-shop"; localStorage.setItem("lastTab", currentTab); render(); } }));
  content.appendChild(picker.el);
  content.appendChild(body);
  await load();
}

// "Compare with GHL" for the day on screen: GHL's calendars against the tracker, and every reason the two counts differ. Looking changes nothing; each fix is one tap.
// Sends every change waiting to go to GHL right now and says what GHL answered. onDone redraws the screen it was pressed on.
function pushToGhlNow(btn, onDone) {
  const was = btn.textContent; btn.disabled = true; btn.textContent = "Sending to GHL...";
  return api("/api/manager/ghl-push/now", { method: "POST", body: "{}" }).then((r) => {
    const msg = r.waiting ? `Sent. ${r.waiting} still couldn't go: ${(r.problems || []).map((p) => `${p.customer || p.car}: ${p.error}`).join(" | ")}` : "Sent. Everything changed here is now in GHL.";
    alert(msg); if (onDone) onDone();
  }).catch((e) => { btn.disabled = false; btn.textContent = was; alert(e.message || "Couldn't send."); });
}
const DC_LABEL = { title: "Title was changed in GHL", time: "Moved to another time or day in GHL", rescheduled: "Rescheduled in GHL, not moved here", "moved-here": "Moved onto this day in GHL", "cancelled-in-ghl": "Cancelled in GHL, still live here", "noshow-in-ghl": "Marked no-show in GHL", "cancelled-here-live-there": "Cancelled here by a person, still live in GHL", "not-in-ghl": "Linked to GHL, but GHL has no matching appointment", "missing-here": "In GHL, not in the tracker", "only-here": "Only in the tracker (added by hand, not from a GHL booking)", "redo-here": "Free redos (they live on their own calendar)", "push-waiting": "Changed here, not in GHL yet", unreadable: "Couldn't read these from GHL just now" };
const DC_ORDER = ["push-waiting", "title", "time", "rescheduled", "moved-here", "cancelled-in-ghl", "cancelled-here-live-there", "noshow-in-ghl", "not-in-ghl", "missing-here", "only-here", "redo-here", "unreadable"];
async function showDayCompare(date, onDone, addByHand) {
  document.querySelectorAll(".dc-sheet").forEach((n) => n.remove());
  const overlay = el("div", { class: "dc-sheet", "data-part": "day-compare", style: "position:fixed;inset:0;background:rgba(0,0,0,0.8);z-index:9999;display:flex;align-items:flex-end;justify-content:center", onclick: (e) => { if (e.target === overlay) overlay.remove(); } });
  const box = el("div", { class: "card", style: "width:100%;max-width:560px;margin:0;border-radius:18px 18px 0 0;max-height:92vh;overflow-y:auto;padding:18px" }); overlay.appendChild(box); document.body.appendChild(overlay);
  const isOwner = session.role === "owner", when = (iso) => (iso ? new Date(iso).toLocaleString("en-US", { timeZone: "America/New_York", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "none");
  const dayLabel = new Date(date + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
  async function draw() {
    box.innerHTML = "";
    box.appendChild(el("div", { style: "display:flex;justify-content:space-between;align-items:center;margin-bottom:2px" }, [el("div", { style: "font-size:19px;font-weight:700", text: "Compare with GHL" }), el("button", { class: "ghost", "data-act": "dc-close", style: "padding:4px 12px", text: "Close", onclick: () => overlay.remove() })]));
    box.appendChild(el("div", { class: "muted", style: "font-size:13px;margin-bottom:12px", text: dayLabel }));
    const status = el("div", { class: "muted", style: "font-size:13px", text: "Reading GHL's calendars for this day..." }); box.appendChild(status);
    let d; try { d = await api(`/api/manager/day-compare?date=${encodeURIComponent(date)}`); } catch (e) { status.style.color = "var(--red)"; status.textContent = e.message || "Couldn't compare just now."; return; }
    status.remove();
    if (!d.configured) { box.appendChild(el("div", { class: "muted", style: "font-size:13px", text: "This shop isn't connected to GHL's API, so it can't be compared." })); return; }
    const tile = (n, label, sub) => el("div", { style: "flex:1;min-width:0;padding:12px 14px;border:1px solid var(--border);border-radius:12px;background:var(--bg)" }, [el("div", { style: "font-size:34px;font-weight:800;line-height:1", text: String(n) }), el("div", { style: "font-size:13px;font-weight:600;margin-top:4px", text: label }), el("div", { class: "muted", style: "font-size:11.5px;margin-top:2px", text: sub })]);
    const tr = d.tracker, extra = [tr.deadOrCancelled ? `${tr.deadOrCancelled} cancelled or no-show` : "", tr.redo ? `${tr.redo} free redo${tr.redo === 1 ? "" : "s"}` : ""].filter(Boolean).join(", ");
    box.appendChild(el("div", { "data-part": "dc-counts", style: "display:flex;gap:10px;margin-bottom:12px" }, [
      tile(d.ghl.active, "In GHL", d.ghl.redoCalendar ? `${d.ghl.redoCalendar} of them on a redo calendar` : "active appointments on this day"),
      tile(tr.live, "In the tracker", extra ? `live jobs (plus ${extra})` : "live jobs on this day")]));
    if (d.unreadable || d.problems.length) box.appendChild(el("div", { style: "font-size:12.5px;color:var(--warn);margin-bottom:8px", text: `${d.unreadable ? d.unreadable + " customer(s) couldn't be read. " : ""}${d.problems.length ? "Part of GHL's calendar couldn't be read, so this may be incomplete." : ""}` }));
    const attention = d.rows.filter((r) => !["only-here", "redo-here"].includes(r.kind));
    if (!attention.length) box.appendChild(el("div", { "data-level": "clear", style: "padding:10px 14px;border-radius:12px;background:rgba(61,214,140,0.12);color:var(--green);font-weight:600;font-size:14px;margin-bottom:10px", text: "✓ Every GHL appointment on this day is in the tracker, and nothing disagrees." }));
    const refresh = async () => { if (onDone) onDone(); await draw(); };
    DC_ORDER.forEach((k) => {
      const list = d.rows.filter((r) => r.kind === k); if (!list.length) return;
      box.appendChild(el("div", { class: "muted", style: "font-size:11.5px;letter-spacing:0.04em;margin:12px 0 4px", text: `${DC_LABEL[k].toUpperCase()} (${list.length})` }));
      if (k === "push-waiting") box.appendChild(el("button", { class: "ghost", "data-act": "dc-push-now", style: "margin:2px 0 6px", text: "Send to GHL now", onclick: (e) => pushToGhlNow(e.target, refresh) }));
      if (k === "missing-here" && isOwner) box.appendChild(el("button", { class: "ghost", "data-act": "dc-bring-in", style: "margin:2px 0 6px", text: "Bring them in from GHL", onclick: async (e) => { e.target.disabled = true; e.target.textContent = "Bringing them in..."; try { await api("/api/owner/missing-sweep", { method: "POST", body: JSON.stringify({ apply: true }) }); } catch (x) { /* shown again by the refresh */ } await refresh(); } }));
      list.forEach((r) => {
        const detail = k === "push-waiting" ? (r.reason || "") : k === "title" ? `GHL now says: ${r.ghlTitle}` : k === "missing-here" ? `${when(r.ghlDate)} · ${r.ghlTitle || "no title"}` : r.ghlDate ? `Here: ${String(r.trackerStatus || "pending").replace("_", "-")}, ${when(r.trackerDate)}  →  GHL: ${String(r.ghlStatus || "").toLowerCase() || "?"}, ${when(r.ghlDate)}` : `Here: ${String(r.trackerStatus || "pending").replace("_", "-")}, ${when(r.trackerDate)}`;
        const mine = el("div", { "data-part": "dc-row", "data-kind": r.kind, style: "padding:8px 0;border-top:1px solid var(--border)" }, [
          el("div", { style: "font-size:13px;font-weight:500", text: k === "missing-here" ? (r.ghlTitle || "Appointment").slice(0, 70) : [r.customer, (r.car || "").slice(0, 52)].filter(Boolean).join(" · ") }),
          el("div", { class: "muted", style: "font-size:12px;margin-top:2px", text: detail })]);
        const act = r.action === "heal" ? { text: k === "title" ? "Use GHL's title" : "Update from GHL", run: () => api("/api/manager/day-compare/sync", { method: "POST", body: JSON.stringify({ saleId: r.saleId }) }) }
          : isOwner && r.action === "cancel" ? { text: "Cancel it here", run: () => api("/api/owner/ghl-alignment/fix", { method: "POST", body: JSON.stringify({ saleId: r.saleId, action: "cancel" }) }) }
          : isOwner && r.action === "bring-back" ? { text: "Bring it back", run: () => api("/api/owner/ghl-alignment/fix", { method: "POST", body: JSON.stringify({ saleId: r.saleId, action: "bring-back" }) }) } : null;
        if (act) mine.appendChild(el("button", { class: "ghost", "data-act": "dc-fix", style: "margin-top:6px;font-size:12px", text: act.text, onclick: async (e) => { e.target.disabled = true; e.target.textContent = "Working..."; try { const out = await act.run(); if (out && out.locked && k === "title") { e.target.textContent = "Title was typed by hand here: edit it on the job"; return; } } catch (x) { e.target.textContent = x.message || "Couldn't do that"; return; } await refresh(); } }));
        else if (k === "title" && r.saleId) mine.appendChild(el("div", { class: "muted", style: "font-size:11.5px;margin-top:4px", text: "This title was typed by hand here, so it is left alone. Edit it on the job." }));
        box.appendChild(mine);
      });
    });
    if (addByHand) box.appendChild(el("div", { style: "margin-top:14px;padding-top:10px;border-top:1px solid var(--border);text-align:center" }, [el("a", { href: "#", "data-act": "dc-add-by-hand", style: "font-size:12.5px;color:var(--sub)", text: "Still missing a job? Add it by hand", onclick: (e) => { e.preventDefault(); overlay.remove(); addByHand(); } })]));
  }
  draw();
}

// ---------------- Manager job-status board (used by both manager and owner) ----------------
// Manager/owner: the car name a tech sees on their schedule. Blank = worked out from the title automatically (shown faintly as the example).
function techCarRow(j, after) {
  const input = el("input", { value: j.techCar || "", placeholder: j.techCarAuto || "Car name", maxlength: "60", "data-field": "tech-car", style: "max-width:220px" });
  return el("div", { "data-part": "tech-car-row" }, [el("div", { class: "muted", style: "font-size:11px;margin-bottom:4px", text: "Car name techs see (blank = automatic)" }),
    el("div", { style: "display:flex;gap:6px;align-items:center;margin-bottom:10px" }, [input, el("button", { class: "ghost", "data-act": "tech-car-save", text: "Save", onclick: async () => { await api(`/api/manager/jobs/${j.id}`, { method: "PATCH", body: JSON.stringify({ techCar: input.value }) }); after(); } })])]);
}
// Under a job's Save buttons: shows whether the change reached GHL (it goes by itself; nothing to press).
function ghlSyncLine(s) {
  const line = el("div", { "data-part": "ghl-job-sync", style: "font-size:11.5px;margin:-4px 0 10px;min-height:14px" });
  const paint = (g) => { if (!g || !g.state) { line.textContent = ""; return; } const bad = g.state === "failed" || g.state === "retrying"; line.style.color = bad ? "var(--warn)" : g.state === "sent" ? "var(--green)" : "var(--sub)";
    line.textContent = g.state === "sent" ? `✓ Sent to GHL ${g.at ? formatDateTime(g.at) : ""}` : g.state === "sending" ? "Sending to GHL..." : g.state === "retrying" ? `Not in GHL yet, trying again: ${g.error}` : `Couldn't send to GHL: ${g.error}`; };
  paint(s.ghlSync);
  line.watch = async (jobId) => { for (let i = 0; i < 7; i++) { await new Promise((ok) => setTimeout(ok, i ? 2000 : 5000)); let g = null; try { g = await api(`/api/manager/jobs/${jobId}/ghl-sync`); } catch (e) { return; } paint(g); if (g && g.state !== "sending") return g; } return null; };
  return line;
}
function renderDayNav(onChange) {
  const dateInput = el("input", { type: "date", value: easternToday() });
  function fire() { onChange({ period: "day", date: dateInput.value }); }
  function shift(delta) {
    const d = new Date(dateInput.value + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() + delta);
    dateInput.value = d.toISOString().slice(0, 10);
    fire();
  }
  const prev = el("button", { class: "ghost", text: "< Prev day" });
  prev.addEventListener("click", () => shift(-1));
  const next = el("button", { class: "ghost", text: "Next day >" });
  next.addEventListener("click", () => shift(1));
  const todayBtn = el("button", { class: "ghost", text: "Today" });
  todayBtn.addEventListener("click", () => { dateInput.value = easternToday(); fire(); });
  dateInput.addEventListener("change", fire);
  const wrap = el("div", { style: "display:flex;gap:8px;align-items:center;margin-bottom:14px;flex-wrap:wrap" }, [prev, dateInput, next, todayBtn]);
  return { el: wrap, getParams: () => ({ period: "day", date: dateInput.value }) };
}

// Groups a job into a display column by service - reused by both Job Status and All Jobs.
function serviceColumnFor(baseService) {
  const s = (baseService || "").toLowerCase();
  if (s.includes("tint")) return "Window Tint";
  if (s.includes("ceramic")) return "Ceramic Coating";
  return "PPF";
}
// A cancelled job should be unmistakable at a glance, everywhere it shows up — not just
// slightly dimmer than an active one. Unconfirmed is a real, different status though —
// the customer hasn't confirmed they're still coming, not that they've definitely
// cancelled — so it gets its own distinct amber flag instead of the same red strikethrough.
function cancelledTreatment(status) {
  const isCancelled = status === "cancelled";
  const isUnconfirmed = status === "unconfirmed";
  return {
    cardStyle: isCancelled ? "opacity:0.6;text-decoration:line-through" : isUnconfirmed ? "border-left:3px solid var(--amber)" : "",
    badge: isCancelled
      ? el("span", { style: "text-decoration:none;color:var(--red);font-size:10px;font-weight:700;margin-left:6px;letter-spacing:0.04em", text: "CANCELLED" })
      : isUnconfirmed
      ? el("span", { style: "text-decoration:none;color:var(--amber);font-size:10px;font-weight:700;margin-left:6px;letter-spacing:0.04em", text: "UNCONFIRMED" })
      : null,
  };
}

function makeServiceColumns() {
  const cardLists = {}; // returned to callers - append job cards here; safe to clear without losing the header
  const outerBoxes = {}; // the full column including its header - used only for show/hide filtering
  [["Window Tint", "WINDOW TINT"], ["Ceramic Coating", "CERAMIC COATING"], ["PPF", "PPF / NEEDS SERVICE SET"]].forEach(([key, label]) => {
    const cardList = el("div", {});
    outerBoxes[key] = el("div", { style: "flex:1;min-width:280px" }, [
      el("div", { class: "muted", style: "margin-bottom:8px;font-weight:600;text-align:center;letter-spacing:0.04em", text: label }),
      cardList,
    ]);
    cardLists[key] = cardList;
  });
  const colsWrap = el("div", { style: "display:flex;gap:16px;flex-wrap:wrap;align-items:flex-start" }, Object.values(outerBoxes));

  // On a phone, three columns stacked full-width one after another is still effectively
  // one long scroll — this lets you filter down to just one service at a time instead.
  const tabs = ["All", "Window Tint", "Ceramic Coating", "PPF"];
  const tabBar = el("div", { style: "display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap" });
  function applyFilter(active) {
    Object.entries(outerBoxes).forEach(([name, boxEl]) => {
      const show = active === "All" || active === name;
      boxEl.style.display = show ? "" : "none";
      boxEl.style.minWidth = active === "All" ? "280px" : "0";
    });
  }
  tabs.forEach((t) => {
    const btn = el("button", { class: "tab-btn" + (t === "All" ? " active" : ""), text: t, onclick: () => {
      Array.from(tabBar.children).forEach((c) => c.classList.remove("active"));
      btn.classList.add("active");
      applyFilter(t);
    } });
    tabBar.appendChild(btn);
  });

  const wrap = el("div", {}, [tabBar, colsWrap]);
  // Clears just the cards for a reload, keeping the tab bar and whichever filter was
  // selected completely untouched. Also holds the container's height steady across the
  // clear-and-refill — without this, the page briefly collapses to near-zero height the
  // instant it's cleared, and the browser's native scroll behavior snaps back to the top
  // during that gap, before the new cards even render.
  const clearAll = () => {
    const currentHeight = colsWrap.offsetHeight;
    if (currentHeight > 0) colsWrap.style.minHeight = currentHeight + "px";
    Object.values(cardLists).forEach((c) => { c.innerHTML = ""; });
    requestAnimationFrame(() => requestAnimationFrame(() => { colsWrap.style.minHeight = ""; }));
  };
  return { cols: cardLists, wrap, clearAll };
}

// An ISO instant as the Eastern wall-clock "YYYY-MM-DDTHH:mm" the date editor expects.
function isoToEasternLocal(iso) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}


// Text and Call on the job card. Text opens the customer's GHL thread (a slide-up sheet on a phone, a side panel on a computer).
// Quick replies in the chat: tap one to fill the box, then edit or send. Four, no more. The review ask is NOT here: it's on the invoice page.
const firstNameOf = (job) => String(job.customerName || "").trim().split(/\s+/)[0];
const QUICK_REPLIES = [
  { label: "Ready for pickup", text: (j) => `Hey${firstNameOf(j) ? " " + firstNameOf(j) : ""}, this is SBN Auto Styling. Your vehicle is ready for pickup. See you soon!` },
  { label: "Progress update", update: true },
  { label: "Running behind", text: () => "Hey, this is SBN Auto Styling. We are running a little behind schedule with your vehicle." },
  { label: "We're ready for you", text: () => "Hey, we are ready for you. Let us know when you are on your way." },
];
const UPDATE_STEPS = ["washed & prepped", "film is on", "coating applied", "curing", "final inspection"], UPDATE_TIMES = ["later today", "around 12 PM", "around 3 PM", "around 5 PM", "around 6 PM", "tomorrow"];
const composeUpdate = (job, steps, when) => `Hey${firstNameOf(job) ? " " + firstNameOf(job) : ""}, this is SBN Auto Styling with a quick update. We're working on your vehicle${steps.length ? ". Where we're at: " + steps.join(", ") : ""}. It will be ready for pickup ${when}. We'll be in touch.`;
// The invoice sheet: opens when a job is marked Paid (or from the Send invoice button). The manager checks the vehicle and service wording, then sends the customer a link to their invoice page.
async function showInvoicePopup(job, quiet) {
  document.querySelectorAll(".inv-sheet").forEach((n) => n.remove());
  const overlay = el("div", { class: "inv-sheet", "data-part": "invoice-sheet", style: "position:fixed;inset:0;background:rgba(0,0,0,0.8);z-index:9999;display:flex;align-items:flex-end;justify-content:center;padding:0", onclick: (e) => { if (e.target === overlay) overlay.remove(); } });
  const box = el("div", { class: "card", style: "width:100%;max-width:520px;margin:0;border-radius:18px 18px 0 0;max-height:92vh;overflow-y:auto;padding:18px" }); overlay.appendChild(box); document.body.appendChild(overlay);
  const body = el("div", {}, [el("div", { class: "muted", text: "Loading..." })]); box.appendChild(body);
  let d; try { d = await api(`/api/manager/jobs/${job.id}/invoice-draft`); } catch (e) { if (quiet) { overlay.remove(); return; } body.innerHTML = ""; body.appendChild(el("div", { style: "color:var(--red);margin-bottom:12px", text: e.message })); body.appendChild(el("button", { class: "jc-big", text: "Close", onclick: () => overlay.remove() })); return; }
  const first = (d.customerName || "the customer").split(" ")[0];
  const inp = (val, ph) => el("input", { type: "text", value: val || "", placeholder: ph, style: "width:100%;box-sizing:border-box;min-height:44px;font-size:16px;padding:8px 10px;border-radius:10px;background:var(--bg);color:var(--text);border:1px solid var(--border);margin:4px 0 10px" });
  const veh = inp(d.vehicle, "2016 BMW M3"), svc = inp(d.service, "10-year ceramic coating"), status = el("div", { style: "font-size:13px;min-height:18px;margin-top:8px" });
  const send = el("button", { class: "jc-big pri", "data-act": "invoice-send", style: "width:100%", text: d.sentAt ? "Send again" : `Send invoice to ${first}` });
  body.innerHTML = "";
  body.appendChild(el("div", { style: "font-size:19px;font-weight:700;margin-bottom:2px", text: d.sentAt ? "Invoice already sent" : "Send the invoice?" }));
  body.appendChild(el("div", { class: "muted", style: "font-size:13px;margin-bottom:12px", text: d.sentAt ? `${d.customerName} already got one${d.no ? " (" + d.no + ")" : ""}. Sending again texts the same link with the wording below.` : `${d.customerName || "The customer"} gets a text with the paid invoice as a PDF attachment and a link to it.` }));
  body.appendChild(el("label", { class: "muted", style: "font-size:12px", text: "Vehicle" })); body.appendChild(veh);
  body.appendChild(el("label", { class: "muted", style: "font-size:12px", text: "Service (first line of the invoice)" })); body.appendChild(svc);
  const det = el("textarea", { rows: 4, "data-field": "invoice-details", placeholder: "One line each, for example: Side windows and rear window", style: "width:100%;box-sizing:border-box;font-size:15px;padding:8px 10px;border-radius:10px;background:var(--bg);color:var(--text);border:1px solid var(--border);margin:4px 0 10px;font-family:inherit" });
  det.value = (d.details || []).join("\n");
  body.appendChild(el("label", { class: "muted", style: "font-size:12px", text: "What was done (small lines under the service, from the title; fix anything misspelled)" })); body.appendChild(det);
  const m = (n) => "$" + Number(n).toFixed(2), lines = [[d.service, d.base], ...d.upsells.map((u) => [u.name, u.price])];
  body.appendChild(el("div", { style: "font-size:13.5px;border-top:1px solid var(--border);padding-top:8px" }, [
    ...lines.map(([n, p], i) => el("div", { style: "display:flex;justify-content:space-between;gap:10px;padding:3px 0" }, [el("span", { "data-part": i ? "" : "inv-service-line", text: i ? n : "Service" }), el("span", { text: m(p) })])),
    el("div", { style: "display:flex;justify-content:space-between;padding:6px 0 0;font-weight:700", "data-part": "inv-total" }, [el("span", { text: d.deposit > 0 ? `Paid today (after ${m(d.deposit)} deposit)` : "Total paid" }), el("span", { text: m(d.paidToday) })]),
  ]));
  if (!d.canText) status.textContent = "Texting isn't available for this job, so the invoice can't be sent.";
  if (!d.canText) { status.style.color = "var(--red)"; send.disabled = true; }
  body.appendChild(status);
  body.appendChild(el("div", { style: "display:flex;gap:10px;margin-top:12px" }, [el("button", { class: "jc-big", "data-act": "invoice-skip", style: "flex:0 0 38%", text: "Not now", onclick: () => overlay.remove() }), send]));
  send.onclick = async () => {
    send.disabled = true; status.style.color = "var(--sub)"; status.textContent = "Sending...";
    try {
      const r = await api(`/api/manager/jobs/${job.id}/invoice-send`, { method: "POST", body: JSON.stringify({ vehicle: veh.value, service: svc.value, details: det.value }) });
      job.receiptSentAt = r.sentAt || new Date().toISOString();
      document.querySelectorAll("[data-act=job-receipt]").forEach((b) => { b.textContent = `Invoice sent ${new Date(job.receiptSentAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" })} · send again`; b.style.borderColor = ""; b.style.color = ""; });
      status.style.color = r.attached ? "var(--green)" : "var(--warn)"; status.textContent = r.attached ? "Sent with the PDF attached." : "Sent with the link only. The PDF could not be attached."; setTimeout(() => overlay.remove(), r.attached ? 900 : 2500);
    } catch (e) { status.style.color = "var(--red)"; status.textContent = e.message || "Couldn't send. Nothing was sent."; send.disabled = false; }
  };
}
// Right after a job is marked Paid, offer the invoice (unless one already went out).
async function offerInvoice(job) { if (!job.receiptSentAt) showInvoicePopup(job, true); }
function contactRow(job, phoneDigits) {
  const calls = el("div", { class: "jc-calls" }, [
    phoneDigits ? el("a", { href: `tel:${phoneDigits}`, "data-act": "call-phone", text: "Call from phone" }) : el("span", { class: "muted", style: "font-size:12.5px;align-self:center", text: "No phone number on file" }),
    job.ghlContactUrl ? el("a", { href: job.ghlContactUrl, target: "_blank", rel: "noopener", "data-act": "call-ghl", text: "Open in GHL" }) : el("span", { class: "muted", style: "font-size:12.5px;align-self:center", text: "No GHL link for this job" }),
  ]);
  const row = el("div", { class: "jc-contact" }, [
    el("button", { class: "jc-big text", "data-act": "job-text", text: "Text", onclick: () => openChat(job, phoneDigits) }),
    el("button", { class: "jc-big", "data-act": "job-call", text: "Call", onclick: () => calls.classList.toggle("open") }),
  ]);
  // A paid job gets a Send invoice button (amber until sent): it opens a small sheet to check the vehicle and service, then texts the customer a link to their invoice.
  const rcptLabel = (j) => j.receiptSentAt ? `Invoice sent ${new Date(j.receiptSentAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" })} \u00B7 send again` : "Send invoice";
  const rcpt = job.paid ? el("button", { class: "jc-big", "data-act": "job-receipt", style: `width:100%;margin-top:8px;${job.receiptSentAt ? "" : "border-color:var(--warn);color:var(--warn)"}`, text: rcptLabel(job), onclick: () => showInvoicePopup(job) }) : null;
  return el("div", {}, [row, ...(rcpt ? [rcpt] : []), calls]);
}
let chatTimer = null;
function closeChat() { clearInterval(chatTimer); chatTimer = null; document.querySelectorAll(".jc-chat").forEach((n) => n.remove()); }
function openChat(job, phoneDigits) {
  closeChat();
  const box = el("div", { class: "jc-chat", "data-part": "chat" }), thread = el("div", { class: "jc-thread", "data-part": "chat-thread" });
  const status = el("div", { style: "font-size:12px;color:var(--sub);min-height:15px" });
  const ta = el("textarea", { "aria-label": "Message", placeholder: `Text ${(job.customerName || "customer").split(" ")[0]}...`, rows: "2", style: "flex:1;min-height:48px;border-radius:12px;resize:none;font-size:15px;padding:10px;box-sizing:border-box;background:var(--bg);color:var(--text);border:1px solid var(--border);font-family:inherit" });
  const send = el("button", { class: "jc-big pri", "data-act": "chat-send", text: "Send", style: "padding:0 18px" });
  box.appendChild(el("div", { style: "display:flex;justify-content:space-between;align-items:center;gap:10px" }, [
    el("div", { style: "min-width:0" }, [el("div", { style: "font-size:17px;font-weight:700", text: job.customerName || "Customer" }), el("div", { class: "muted", style: "font-size:12.5px;overflow-wrap:anywhere", text: `${job.customerPhone || "no phone"} · ${job.car || ""} · ${formatDateTime(job.date)}` })]),
    el("button", { "aria-label": "Close", "data-act": "chat-close", class: "jc-big", style: "min-width:42px;min-height:42px;padding:0;font-size:20px", text: "×", onclick: closeChat }),
  ]));
  const calls = el("div", { class: "jc-calls open" }, [
    phoneDigits ? el("a", { href: `tel:${phoneDigits}`, text: "Call from phone" }) : el("span", { class: "muted", style: "font-size:12.5px", text: "No phone number" }),
    job.ghlContactUrl ? el("a", { href: job.ghlContactUrl, target: "_blank", rel: "noopener", text: "Call in GHL" }) : el("span", { class: "muted", style: "font-size:12.5px", text: "No GHL link" }),
  ]);
  box.appendChild(calls); box.appendChild(thread);
  // Progress update: pick where the car is at (any number of steps) and when it'll be ready; the message writes itself into the box.
  let updSteps = [], updWhen = "later today";
  const updPanel = el("div", { "data-part": "update-builder", style: "display:none;border:1px solid var(--border);border-radius:12px;padding:8px 10px;margin:2px 0" });
  const redraw = () => { ta.value = composeUpdate(job, updSteps, updWhen); };
  const chip = (label, on, fn) => el("button", { type: "button", style: `font-size:12.5px;padding:6px 10px;border-radius:999px;border:1px solid ${on ? "var(--acc)" : "var(--border)"};background:${on ? "var(--acc)" : "transparent"};color:${on ? "#fff" : "var(--text)"};min-height:34px`, text: label, onclick: fn });
  const drawUpd = () => {
    updPanel.innerHTML = "";
    updPanel.appendChild(el("div", { class: "muted", style: "font-size:11.5px;margin-bottom:4px", text: "Where is the car at? (tap any)" }));
    updPanel.appendChild(el("div", { style: "display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px" }, UPDATE_STEPS.map((t) => chip(t, updSteps.includes(t), () => { updSteps = updSteps.includes(t) ? updSteps.filter((x) => x !== t) : [...updSteps, t]; drawUpd(); redraw(); }))));
    updPanel.appendChild(el("div", { class: "muted", style: "font-size:11.5px;margin-bottom:4px", text: "Ready for pickup" }));
    updPanel.appendChild(el("div", { style: "display:flex;gap:6px;flex-wrap:wrap" }, UPDATE_TIMES.map((t) => chip(t, updWhen === t, () => { updWhen = t; drawUpd(); redraw(); }))));
  };
  box.appendChild(el("div", { class: "jc-quick" }, QUICK_REPLIES.map((q) => el("button", { "data-act": "quick-" + q.label.toLowerCase().replace(/[^a-z]+/g, "-"), text: q.label, onclick: () => { if (q.update) { updPanel.style.display = "block"; ta.rows = 5; drawUpd(); redraw(); } else { updPanel.style.display = "none"; ta.rows = 2; ta.value = q.text(job); } ta.focus(); } }))));
  box.appendChild(updPanel);
  box.appendChild(el("div", { style: "display:flex;gap:8px;align-items:flex-end" }, [ta, send]));
  box.appendChild(status);
  box.appendChild(el("div", { class: "muted", style: "font-size:11.5px", text: "Sends from the shop's GHL number and shows in GHL too. Replies appear here. Tap a quick reply to fill the box, then edit or send. The review link goes out with the invoice." }));
  document.body.appendChild(box);
  let last = "", disabled = false;
  const dayLabel = (iso) => { const d = new Date(iso), t = new Date(), f = (x) => x.toLocaleDateString("en-CA", { timeZone: "America/New_York" }); return f(d) === f(t) ? "Today" : d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "America/New_York" }); };
  const draw = (msgs, test) => {
    const sig = JSON.stringify(msgs.map((m) => [m.id, m.status])); if (sig === last) return; last = sig;
    const atBottom = thread.scrollHeight - thread.scrollTop - thread.clientHeight < 60 || !thread.children.length;
    thread.innerHTML = ""; let day = "";
    if (!msgs.length) thread.appendChild(el("div", { class: "muted", style: "margin:auto;font-size:13px", text: "No texts with this customer yet." }));
    msgs.forEach((m) => {
      const dl = m.at ? dayLabel(m.at) : ""; if (dl && dl !== day) { day = dl; thread.appendChild(el("div", { style: "align-self:center;font-size:11px;color:var(--sub);margin:4px 0", text: dl })); }
      const tm = m.at ? new Date(m.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" }) : "";
      const st = m.dir === "out" && m.status ? ` · ${m.status === "delivered" ? "Delivered" : m.status === "failed" || m.status === "undelivered" ? "FAILED" : m.status.charAt(0).toUpperCase() + m.status.slice(1)}` : "";
      thread.appendChild(el("div", { class: "jc-msg " + m.dir }, [el("span", { text: m.text }), el("small", { style: st.includes("FAILED") ? "color:var(--red)" : "", text: `${m.dir === "out" && m.by ? m.by + " · " : ""}${tm}${st}` })]));
    });
    if (atBottom) thread.scrollTop = thread.scrollHeight;
    if (test) status.textContent = "TEST SITE: this is a pretend thread. Nothing is really sent.";
  };
  const load = async () => {
    try { const r = await api(`/api/manager/jobs/${job.id}/messages`); if (!r.ok) { disabled = true; thread.innerHTML = ""; thread.appendChild(el("div", { class: "muted", style: "margin:auto;font-size:13.5px;text-align:center", text: r.note || "Texting isn't available for this job." })); send.disabled = true; ta.disabled = true; clearInterval(chatTimer); return; } draw(r.messages, r.test); } catch (e) { status.textContent = e.message || "Couldn't load the texts."; status.style.color = "var(--red)"; }
  };
  send.onclick = async () => {
    const text = ta.value.trim(); if (!text || disabled) return; send.disabled = true; status.style.color = "var(--sub)"; status.textContent = "Sending...";
    try { await api(`/api/manager/jobs/${job.id}/messages`, { method: "POST", body: JSON.stringify({ text }) }); ta.value = ""; status.textContent = ""; last = ""; await load(); thread.scrollTop = thread.scrollHeight; }
    catch (e) { status.style.color = "var(--red)"; status.textContent = e.message || "Couldn't send. Nothing was sent."; }
    send.disabled = false;
  };
  load(); chatTimer = setInterval(load, 15000);
}

async function renderManagerJobs(content) {
  closeChat();
  // The board next to its panel needs room, so this one screen may use the full width of a computer or tablet.
  document.getElementById("app").classList.add("app-wide");
  // Status board + list, with one permanent panel for the selected job (its notes sit on the right).
  const entries = []; // one per appointment: { job, panel, board, row, col }
  let selectedId = null, panelOpen = false, panelTab = "job", boardTab = "coming", outOpen = false, lastRenderedId = null;
  const editOpen = new Set(); // jobs whose "Edit details" is open - remembered across the refresh that follows every tap
  let view = (() => { try { return localStorage.getItem("jobsView") === "list" ? "list" : "board"; } catch (e) { return "board"; } })();
  const filt = { text: "", status: "all", service: "all" };
  let lastDay = null, didAutoScroll = false, latestLoadId = 0;
  const tagPart = (name, node) => { node.setAttribute("data-part", name); return node; };
  const emptyMsg = el("div", { class: "muted", style: "display:none", text: "No jobs on this day." });
  const employees = await api("/api/manager/employees");
  const managersList = await api("/api/manager/managers-list");
  const salesRepsList = await api("/api/manager/salesreps-list");
  const nav = renderDayNav((params) => load(params));

  // Manual add - for a real job that's in GHL/the schedule but never synced to the
  // tracker for some reason. Not meant to replace the live sync, just a fallback so a
  // missing job doesn't have to sit invisible until the underlying sync issue is found.
  const addFormWrap = el("div", { style: "display:none" });
  const addCustomerName = el("input", { placeholder: "Customer name" });
  const addCar = el("input", { placeholder: "Car / title" });
  const addDate = el("input", { type: "datetime-local" });
  const addService = el("select", {}, [
    el("option", { value: "", text: "Service..." }),
    el("option", { value: "Window Tint", text: "Window Tint" }),
    el("option", { value: "Ceramic Coating", text: "Ceramic Coating" }),
    el("option", { value: "PPF", text: "PPF" }),
  ]);
  const addPrice = el("input", { type: "number", placeholder: "Base price" });
  const addEmployeeChecks = employees.map((e) => {
    const cb = el("input", { type: "checkbox", value: e.id });
    return { id: e.id, name: e.name, cb, row: el("label", { style: "display:flex;align-items:center;gap:6px;font-size:12.5px;margin-bottom:4px" }, [cb, el("span", { text: e.name })]) };
  });
  const addNotice = el("div", { class: "muted", style: "font-size:11.5px;margin-top:6px" });
  const addToggleBtn = el("button", { class: "ghost", style: "margin-bottom:10px", onclick: () => {
    const showing = addFormWrap.style.display !== "none";
    addFormWrap.style.display = showing ? "none" : "block";
    addToggleBtn.textContent = showing ? "+ Add a missing job" : "− Hide add-job form";
  }, text: "+ Add a missing job" });
  addFormWrap.appendChild(el("div", { class: "card" }, [
    el("div", { class: "muted", style: "margin-bottom:8px", text: "For a real job that's booked in GHL but never made it into the tracker — not a replacement for fixing the actual sync." }),
    el("div", { class: "field" }, [el("label", { text: "Customer name" }), addCustomerName]),
    el("div", { class: "field" }, [el("label", { text: "Car / title" }), addCar]),
    el("div", { class: "field" }, [el("label", { text: "Date & time" }), addDate]),
    el("div", { class: "field" }, [el("label", { text: "Service" }), addService]),
    el("div", { class: "field" }, [el("label", { text: "Base price" }), addPrice]),
    el("div", { style: "margin:8px 0" }, [el("div", { class: "muted", style: "font-size:11.5px;margin-bottom:4px", text: "Worked by" }), ...addEmployeeChecks.map((c) => c.row)]),
    el("button", { class: "primary", onclick: async () => {
      const employeeIds = addEmployeeChecks.filter((c) => c.cb.checked).map((c) => c.id);
      if (!addCar.value.trim() || employeeIds.length === 0) { addNotice.textContent = "Car and at least one tech are required."; addNotice.style.color = "var(--red)"; return; }
      await api("/api/sales", { method: "POST", body: JSON.stringify({
        customerName: addCustomerName.value, car: addCar.value, date: addDate.value || undefined,
        baseService: addService.value, basePrice: addPrice.value, employeeIds,
      }) });
      addCustomerName.value = ""; addCar.value = ""; addDate.value = ""; addService.value = ""; addPrice.value = "";
      addEmployeeChecks.forEach((c) => { c.cb.checked = false; });
      addNotice.textContent = "Added ✓"; addNotice.style.color = "var(--green)";
      addFormWrap.style.display = "none";
      addToggleBtn.textContent = "+ Add a missing job";
      load();
    }, text: "Add job" }),
    addNotice,
  ]));


  // ---------- columns ----------
  const columnOf = (j) => (j.status === "no_show" || j.status === "cancelled") ? "out" : (j.completed && (j.paid || j.noPaymentNeeded)) ? "done" : j.status === "arrived" ? "here" : "coming";
  // "Nano film $120 · Visor strip $40": each upsell on the car with its price (who sold it is on the full card).
  // "Paid card 2:14 PM by Maria": when the job was marked paid, by whom and how, so it can be lined up with Clover. Jobs paid before the tracker kept this say so.
  const paidLine = (job) => { if (!job.paid) return null; const t = (iso) => iso ? new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" }) : "", parts = [];
    if (job.paidCard) parts.push("card" + (job.paidCardAt ? " " + t(job.paidCardAt) : "")); if (job.paidCash) parts.push("cash" + (job.paidCashAt ? " " + t(job.paidCashAt) : ""));
    return el("div", { "data-part": "card-paid", style: "font-size:12px;color:var(--sub);margin-top:4px", text: "Paid " + (parts.join(" + ") || "") + (job.paidBy ? " by " + job.paidBy : "") + (!job.paidCardAt && !job.paidCashAt ? " (time not recorded)" : "") }); };
  const upsellLine = (job) => (job.upsells || []).length ? el("div", { "data-part": "card-upsells", style: "font-size:12px;color:var(--green);margin-top:5px;overflow-wrap:anywhere", text: "Upsold: " + job.upsells.map((u) => `${u.name} ${money(Number(u.price) || 0)}`).join(" \u00b7 ") }) : null;
  const jobTags = (job, withStatus) => {
    const d = new Date(job.date);
    const tag = (text, color) => el("span", { class: "appt-tag", style: `border-color:${color};color:${color}`, text });
    const out = [];
    if (job.status === "cancelled") out.push(tag("CANCELLED", "var(--red)"));
    else if (job.status === "no_show") out.push(tag("NO-SHOW", "var(--red)"));
    else if (job.status === "unconfirmed") out.push(tag("UNCONFIRMED", "var(--amber)"));
    else if (withStatus) out.push(tag(job.status === "arrived" ? "HERE" : "UPCOMING", job.status === "arrived" ? "var(--green)" : "var(--sub)"));
    if (job.completed) out.push(tag("DONE", "var(--green)"));
    if (job.isRedo) out.push(tag("REDO", "var(--cyan)"));
    if ((job.tips || []).length) out.push(tag("TIPS " + money(job.tips.reduce((t, x) => t + (Number(x.amount) || 0), 0)), "var(--cyan)"));
    if ((job.upsells || []).length) out.push(tag("UPSOLD " + money(job.upsellTotal != null ? job.upsellTotal : job.upsells.reduce((t, u) => t + (Number(u.price) || 0), 0)), "var(--green)"));   // what was sold on this car, so the owner needn't open the card
    if (job.closedAtCheck) out.push(tag("⚠ CHECK CLOSE TIME", "var(--amber)"));   // a second car re-created without a real close time: set the true one in Commission Audit
    if (job.paid) out.push(tag("PAID", "var(--green)"));
    else if (job.unpriced) out.push(tag("$0: NO PRICE IN TITLE", "var(--amber)"));   // an add-on appointment: the price lives on the main job
    else if (job.noPaymentNeeded) out.push(tag("NO CHARGE", "var(--green)"));   // a free redo owes nothing, so it is never "UNPAID" or "NO PRICE"
    else if ((job.status === "arrived" || job.completed) && job.status !== "no_show" && job.status !== "cancelled") out.push(tag("UNPAID", "var(--red)"));
    if (!(job.basePrice > 0) && !job.noPaymentNeeded && !job.unpriced) out.push(tag("NO PRICE", "var(--red)"));
    if (job.status === "arrived" && (!job.employeeNames || job.employeeNames === "Unassigned") && !job.managerHelperNames) out.push(tag("NO TECH", "var(--red)"));   // a manager who worked it counts as someone on the job
    if ((job.status === "arrived" || job.status === "no_show" || job.paid || job.completed) && d.getTime() > Date.now() + 6 * 3600 * 1000) out.push(tag("⚠ CHECK DATE", "var(--red)"));
    return out;
  };

  // ---------- the panel for the selected job ----------
  const panelHost = el("div", { class: "jp-host" });
  const placeholder = el("div", { class: "jp-panel muted", style: "text-align:center;padding:30px 16px", text: "Select an appointment to see its details and notes here." });
  const renderPanel = () => {
    const keep = panelHost.scrollTop;
    const e = entries.find((x) => x.job.id === selectedId);
    panelHost.innerHTML = "";
    if (!e) { panelHost.appendChild(placeholder); panelHost.classList.remove("open"); lastRenderedId = null; return; }
    e.panel.className = `jp-panel tab-${panelTab}`;
    panelHost.appendChild(e.panel);
    panelHost.classList.toggle("open", panelOpen);
    entries.forEach((x) => { x.board.classList.toggle("sel", x === e); x.row.classList.toggle("sel", x === e); });
    panelHost.scrollTop = lastRenderedId === selectedId ? keep : 0; // stay put across a refresh, start at the top for a different job
    lastRenderedId = selectedId;
  };
  const select = (id) => { if (id !== selectedId) closeChat(); selectedId = id; panelOpen = true; renderPanel(); };
  const focusPayment = (id) => {
    const e = entries.find((x) => x.job.id === id);
    if (!e) return;
    panelTab = "job";
    e.panel.className = "jp-panel tab-job";
    const row = e.panel.querySelector('[data-part="actions"]');
    if (row) { row.classList.add("jp-flash"); if (row.scrollIntoView) row.scrollIntoView({ block: "center" }); setTimeout(() => row.classList.remove("jp-flash"), 1600); }
  };

  const makeCard = (job, cardStyle, kind) => {
    const d = new Date(job.date);
    const time = isNaN(d.getTime()) ? "" : d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
    const col = columnOf(job);
    const needsPay = !job.paid && !job.noPaymentNeeded && (job.status === "arrived" || job.completed) && col !== "out";
    const serviceShort = { "Window Tint": "Tint", "Ceramic Coating": "Ceramic", "PPF": "PPF" }[serviceColumnFor(job.baseService)];
    const quick = col === "coming"
      ? el("button", { class: "tab-btn", style: "padding:5px 10px;font-size:12px;border-color:var(--green);color:var(--green)", text: "Arrived", onclick: async (ev) => {
          ev.stopPropagation();
          await api(`/api/manager/jobs/${job.id}`, { method: "PATCH", body: JSON.stringify({ status: "arrived" }) });
          load();
        } })
      : (col === "here" && needsPay)
      ? el("button", { class: "tab-btn", style: "padding:5px 10px;font-size:12px;border-color:var(--red);color:var(--red)", text: "Paid", onclick: (ev) => { ev.stopPropagation(); select(job.id); focusPayment(job.id); } })
      : null;
    const tipBox = el("div", { "data-part": "card-tip", style: "display:none;margin-top:8px;border-top:0.5px solid var(--border);padding-top:8px", onclick: (ev) => ev.stopPropagation() });
    const tipBtn = col === "out" ? null : el("button", { class: "tab-btn", "data-act": "add-tip", style: "padding:5px 10px;font-size:12px", text: "Add tip", onclick: (ev) => {
      ev.stopPropagation();
      const open = tipBox.style.display === "none";
      tipBox.style.display = open ? "block" : "none";
      if (open) { tipBox.innerHTML = ""; tipBox.appendChild(renderTipForm(job, () => load(), () => { tipBox.style.display = "none"; })); const inp = tipBox.querySelector("input"); if (inp) inp.focus(); }
    } });
    const card = el("div", { class: "jb-card", "data-job-id": job.id, style: cardStyle || "" }, [
      el("div", { style: "display:flex;justify-content:space-between;gap:8px;align-items:baseline" }, [
        el("span", { style: "display:flex;gap:2px 6px;align-items:baseline;flex-wrap:wrap;min-width:0" }, [el("span", { class: "mono", style: "font-weight:600;white-space:nowrap", text: time }), el("span", { class: "jb-first" })]),
        el("span", { style: "text-align:right" }, [
          el("div", { class: "mono", style: "color:var(--amber);font-weight:600", text: money(job.total) }),
          job.balanceDue != null && !job.paid && col !== "out" ? el("div", { class: "muted", style: "font-size:11px", text: `balance ${money(job.balanceDue)}` }) : null,
        ]),
      ]),
      el("div", { class: "jb-title", style: "font-weight:500;margin:2px 0", text: job.car || "(no title)" }),
      el("div", { class: "muted", style: "font-size:12px", text: [job.customerName, job.employeeNames && job.employeeNames !== "Unassigned" ? job.employeeNames : null, serviceShort].filter(Boolean).join(" · ") }),
      el("div", { style: "display:flex;gap:5px;flex-wrap:wrap;align-items:center;margin-top:6px" }, [...jobTags(job, kind === "row"), (tipBtn || quick) ? el("span", { style: "margin-left:auto;display:flex;gap:6px" }, [tipBtn, quick]) : null]),
      upsellLine(job),
      paidLine(job),
      tipBox,
    ]);
    card.addEventListener("click", () => select(job.id));
    return card;
  };

  const EDIT_LABEL = "✎ Edit details (title, service, price, time, rep, cancel / delete)";
  const buildEntry = (job, builtCard, cardStyle) => {
    const kids = Array.from(builtCard.children);
    const part = (n) => kids.filter((k) => k.getAttribute("data-part") === n);
    const phoneDigits = String(job.customerPhone || "").replace(/\D/g, "");
    const header = el("div", { class: "jp-head" }, [
      el("div", { style: "display:flex;justify-content:space-between;gap:10px;align-items:flex-start" }, [
        el("div", { style: "min-width:0" }, [
          el("div", { style: "font-weight:600;font-size:15px;line-height:1.3", text: job.car || "(no title)" }),
          el("div", { class: "muted", style: "margin-top:2px" }, [
            el("span", { text: job.customerName || "No name on file" }),
            phoneDigits ? el("a", { href: `tel:${phoneDigits}`, style: "color:var(--cyan);margin-left:8px", text: job.customerPhone }) : null,
          ]),
          el("div", { class: "muted", style: "font-size:12px", text: `${formatDateTime(job.date)} · ${job.baseService || "no service set"} · Rep: ${job.salesRepName || "none"}` }),
          // Where the price came from, whenever GHL's value disagrees with it.
          job.priceSource === "title" && job.ghlValue != null && Math.abs(job.ghlValue - job.basePrice) >= 0.5
            ? el("div", { style: "font-size:11.5px;color:var(--amber)", text: `Price is from the title. GHL's value says ${money(job.ghlValue)}.` }) : null,
          job.priceLocked && job.titlePrice != null && Math.abs(job.titlePrice - job.basePrice) >= 0.5
            ? el("div", { style: "font-size:11.5px;color:var(--amber)", text: `Price was typed in by hand. The title says ${money(job.titlePrice)}.` }) : null,
        ]),
        el("div", { style: "text-align:right;flex:0 0 auto" }, [
          el("div", { class: "mono", style: "color:var(--amber);font-size:17px;font-weight:600", text: money(job.total) }),
          el("div", { class: "muted", style: "font-size:11px", text: `Base ${money(job.basePrice)}${job.upsellTotal > 0 ? ` + upsells ${money(job.upsellTotal)}` : ""}` }),
          job.noPaymentNeeded ? el("div", { style: "font-size:11.5px;color:" + (job.unpriced ? "var(--amber)" : "var(--green)") + ";margin-top:2px", text: job.unpriced ? "No price in the title: kept at $0" : "Redo: no charge" }) : null,
          job.depositAmount > 0 ? el("div", { style: "font-size:11.5px;color:var(--green);margin-top:2px", text: `Deposit paid ${money(job.depositAmount)}` }) : null,
          job.depositAmount > 0 && !job.paid ? el("div", { class: "mono", style: "font-size:13px;font-weight:600;margin-top:1px", text: `Balance due ${money(job.balanceDue)}` }) : null,
        ]),
      ]),
      el("div", { style: "display:flex;gap:5px;flex-wrap:wrap;margin-top:6px" }, jobTags(job, true)),
      upsellLine(job),
      paidLine(job),
    ]);
    const sec = (tab, children) => el("div", { "data-tab": tab, class: "jp-sec" }, children);
    const editGroup = el("div", { class: "jp-editgroup" + (editOpen.has(job.id) ? " open" : "") }, part("edit"));
    const editToggle = el("button", { class: "ghost jp-edittoggle", text: editOpen.has(job.id) ? "✕ Hide edit details" : EDIT_LABEL, onclick: () => {
      const on = !editGroup.classList.contains("open");
      editGroup.classList.toggle("open", on);
      if (on) editOpen.add(job.id); else editOpen.delete(job.id);
      editToggle.textContent = on ? "✕ Hide edit details" : EDIT_LABEL;
    } });
    const tabBtn = (key, label) => el("button", { class: `tab-btn jp-tab jp-tab-${key}`, text: label, onclick: () => { panelTab = key; panel.className = `jp-panel tab-${key}`; } });
    // Wide screens show every section stacked (the buttons, then Notes, then the rest); on a phone the tabs pick one.
    const panel = el("div", { class: `jp-panel tab-${panelTab}` }, [
      el("div", { class: "jp-top" }, [el("button", { class: "ghost jp-close", text: "‹ Back to the day", onclick: () => { panelOpen = false; panelHost.classList.remove("open"); } })]),
      header,
      contactRow(job, phoneDigits),
      el("div", { class: "jp-tabs" }, [tabBtn("job", "Job"), tabBtn("notes", (job.notes || []).length ? `Notes (${job.notes.length})` : "Notes"), tabBtn("edit", "Edit")]),
      ...part("warn"),
      sec("job", part("actions")),
      sec("notes", part("notes")),
      sec("job", part("people")),
      sec("job", part("tips")),
      sec("job", part("redo")),
      sec("notes", part("photos")),
      sec("edit", [editToggle, editGroup]),
    ]);
    return { job, panel, board: makeCard(job, cardStyle, "board"), row: makeCard(job, cardStyle, "row"), col: columnOf(job) };
  };

  // ---------- the board, the list, and the bar above them ----------
  const colDefs = [["coming", "Coming"], ["here", "Here"], ["done", "Done"]];
  const colEls = {};
  const boardEl = el("div", { class: "jb-board show-coming" });
  const boardTabs = el("div", { class: "jb-tabs" });
  colDefs.forEach(([key, label]) => {
    const head = el("div", { class: "jb-colhead", text: label });
    const cards = el("div", {});
    const tabBtn = el("button", { class: "tab-btn", text: label, onclick: () => { boardTab = key; boardEl.className = `jb-board show-${key}`; applyFilters(); } });
    colEls[key] = { head, cards, tabBtn };
    boardEl.appendChild(el("div", { class: `jb-col jb-col-${key}` }, [head, cards]));
    boardTabs.appendChild(tabBtn);
  });
  const outCards = el("div", { class: "jb-out", style: "display:none;margin-top:8px" });
  const outToggle = el("button", { class: "ghost", style: "width:100%;text-align:left;margin-top:6px;font-size:12px", onclick: () => { outOpen = !outOpen; applyFilters(); } });
  const boardWrap = el("div", {}, [boardTabs, boardEl, outToggle, outCards]);
  const listEl = el("div", { class: "jb-list" });
  const emptyHint = emptyMsg;

  const STATUS_FILTERS = [
    ["all", "All", () => true],
    ["upcoming", "Upcoming", (j) => !["arrived", "no_show", "cancelled"].includes(j.status)],
    ["here", "Here", (j) => j.status === "arrived" && !(j.completed && (j.paid || j.noPaymentNeeded))],
    ["unpaid", "Unpaid", (j) => (j.status === "arrived" || j.completed) && !j.paid && !j.noPaymentNeeded && j.status !== "no_show" && j.status !== "cancelled"],
    ["done", "Done", (j) => !!(j.completed && (j.paid || j.noPaymentNeeded))],
    ["out", "No-show / Cancelled", (j) => j.status === "no_show" || j.status === "cancelled"],
  ];
  const searchInput = el("input", { type: "search", placeholder: "Search customer, car, phone, tech or rep…" }); // its size is set by the stylesheet, per screen size
  const serviceSel = el("select", { style: "max-width:130px;background:var(--panel);border:0.5px solid var(--border);border-radius:7px;color:var(--text);padding:6px 8px;font-size:13px" }, [
    el("option", { value: "all", text: "All services" }), el("option", { value: "Window Tint", text: "Tint" }),
    el("option", { value: "Ceramic Coating", text: "Ceramic" }), el("option", { value: "PPF", text: "PPF" }),
  ]);
  const chipBtns = {};
  STATUS_FILTERS.forEach(([key, label]) => {
    chipBtns[key] = el("button", { class: "tab-btn appt-chip" + (key === "all" ? " active" : ""), onclick: () => { filt.status = key; if (key === "out") outOpen = true; applyFilters(); }, text: label });
  });
  const viewBtns = {};
  const setView = (v) => {
    view = v;
    try { localStorage.setItem("jobsView", v); } catch (e) { /* private mode: just don't remember it */ }
    boardWrap.style.display = v === "board" ? "" : "none";
    listEl.style.display = v === "list" ? "" : "none";
    Object.entries(viewBtns).forEach(([k, b]) => b.classList.toggle("active", k === v));
  };
  [["board", "Board"], ["list", "List"]].forEach(([k, label]) => { viewBtns[k] = el("button", { class: "tab-btn" + (k === view ? " active" : ""), style: "padding:6px 14px", text: label, onclick: () => setView(k) }); });
  const summaryEl = el("div", { class: "muted", style: "font-size:12px;margin-top:2px" });
  const noMatch = el("div", { class: "muted", style: "display:none;margin:12px 2px", text: "No appointments match. Not on this day? Use the Search tab to look across all days." });
  const barEl = el("div", { class: "appt-bar" }, [
    el("div", { style: "display:flex;gap:8px;margin-bottom:6px;align-items:center;flex-wrap:wrap" }, [el("div", { style: "display:flex" }, [viewBtns.board, viewBtns.list]), searchInput, serviceSel]),
    el("div", { class: "appt-chips" }, Object.values(chipBtns)),
    summaryEl,
  ]);
  searchInput.addEventListener("input", () => { filt.text = searchInput.value; applyFilters(); });
  serviceSel.addEventListener("change", () => { filt.service = serviceSel.value; applyFilters(); });

  function applyFilters() {
    const tokens = filt.text.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const matchesText = (j) => {
      if (tokens.length === 0) return true;
      const hay = [j.car, j.customerName, j.customerPhone, j.employeeNames, j.managerHelperNames, j.salesRepName, j.baseService].filter(Boolean).join(" ").toLowerCase();
      const phone = String(j.customerPhone || "").replace(/\D/g, "");
      return tokens.every((t) => { const td = t.replace(/\D/g, ""); return hay.includes(t) || (td.length >= 3 && phone.includes(td)); });
    };
    const matchesService = (j) => filt.service === "all" || serviceColumnFor(j.baseService) === filt.service;
    const base = entries.filter((e) => matchesText(e.job) && matchesService(e.job)); // chip counts follow the search
    const active = STATUS_FILTERS.find(([k]) => k === filt.status) || STATUS_FILTERS[0];
    STATUS_FILTERS.forEach(([key, label, pred]) => {
      chipBtns[key].textContent = `${label} (${base.filter((e) => pred(e.job)).length})`;
      chipBtns[key].classList.toggle("active", key === filt.status);
    });
    let shown = 0;
    const count = { coming: 0, here: 0, done: 0, out: 0 };
    entries.forEach((e) => {
      const show = base.includes(e) && active[2](e.job);
      e.board.style.display = show ? "" : "none";
      e.row.style.display = show ? "" : "none";
      if (show) { shown += 1; count[e.col] += 1; }
    });
    colDefs.forEach(([key, label]) => {
      colEls[key].head.textContent = `${label} ${count[key]}`;
      colEls[key].tabBtn.textContent = `${label} ${count[key]}`;
      colEls[key].tabBtn.classList.toggle("active", boardTab === key);
    });
    outToggle.textContent = `${outOpen ? "▾" : "▸"} No-show / cancelled (${count.out})`;
    outToggle.style.display = entries.some((e) => e.col === "out") ? "" : "none";
    outCards.style.display = outOpen ? "block" : "none";
    summaryEl.textContent = entries.length === 0 ? "" : `Showing ${shown} of ${entries.length} appointment${entries.length !== 1 ? "s" : ""}`;
    noMatch.style.display = entries.length > 0 && shown === 0 ? "" : "none";
  }

  const clearAll = () => {
    const h = leftEl.offsetHeight; // hold the height steady across the rebuild so the page never jumps to the top
    if (h > 0) leftEl.style.minHeight = h + "px";
    Object.values(colEls).forEach((c) => { c.cards.innerHTML = ""; });
    outCards.innerHTML = "";
    listEl.innerHTML = "";
    requestAnimationFrame(() => requestAnimationFrame(() => { leftEl.style.minHeight = ""; }));
  };

  // Draws everything from `entries`: columns, list, the NEXT UP marker, and re-attaches the selected job's panel.
  function finishRender() {
    entries.forEach((e) => { (e.col === "out" ? outCards : colEls[e.col].cards).appendChild(e.board); listEl.appendChild(e.row); });
    const isToday = lastDay === easternToday();
    const next = isToday ? entries.find((e) => e.col === "coming" && new Date(e.job.date).getTime() >= Date.now() - 30 * 60 * 1000) : null;
    if (next) [next.board, next.row].forEach((c) => { const m = c.querySelector(".jb-first"); m.className = "jb-first appt-tag"; m.style.cssText = "border-color:var(--green);color:var(--green)"; m.textContent = "NEXT UP"; });
    applyFilters();
    if (selectedId && !entries.some((e) => e.job.id === selectedId)) { selectedId = null; panelOpen = false; }
    renderPanel();
    if (!didAutoScroll) {
      didAutoScroll = true;
      if (view === "list" && next && entries.indexOf(next) > 2 && !filt.text && next.row.scrollIntoView) next.row.scrollIntoView({ block: "center" });
    }
  }

  // Cars today that are an hour past their start time with no outcome marked: ask, so a no-show is a decision a person made, not a guess.
  const lateBanner = el("div", { style: "display:none", "data-part": "late-banner" });
  let textsOn = false, lateShowAll = false;
  api("/api/manager/texts-enabled").then((r) => { textsOn = !!r.enabled; }).catch(() => {});
  function drawLateBanner(jobs, day) {
    lateBanner.innerHTML = "";
    const timeOf = (iso) => { const d = new Date(iso); return isNaN(d.getTime()) ? "" : d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }); };
    const late = day === easternToday() ? (jobs || []).filter((j) => ["pending", "unconfirmed", undefined, null, ""].includes(j.status) && !j.completed && Date.parse(j.date) + 60 * 60 * 1000 < Date.now()).sort((x, y) => (x.date < y.date ? -1 : 1)) : [];
    if (late.length === 0) { lateBanner.style.display = "none"; return; }
    lateBanner.style.cssText = "display:block;border:1px solid var(--amber);border-radius:10px;padding:10px 12px;margin:0 0 12px;background:rgba(245,158,11,0.07)";
    lateBanner.appendChild(el("div", { style: "font-weight:600;color:var(--amber);font-size:13.5px", text: `⚠ ${late.length} car${late.length !== 1 ? "s are" : " is"} past ${late.length !== 1 ? "their" : "its"} time and not marked` }));
    lateBanner.appendChild(el("div", { class: "muted", style: "font-size:12px;margin:2px 0 8px", text: "Mark each one so it's counted right" + (textsOn ? " and the sales rep can follow up on a no-show." : ".") }));
    (lateShowAll ? late : late.slice(0, 5)).forEach((j) => {
      const name = j.customerName || "This customer";
      lateBanner.appendChild(el("div", { class: "row", style: "border-top:0.5px solid var(--border);padding:7px 0;gap:8px;flex-wrap:wrap" }, [
        el("div", { style: "flex:1;min-width:180px" }, [el("div", { style: "font-size:13px;font-weight:500", text: `${timeOf(j.date)} · ${name}` }), el("div", { class: "muted", style: "font-size:11.5px", text: `${j.car || ""}${j.salesRepName && j.salesRepName !== "Unassigned" ? " · " + j.salesRepName : ""}` })]),
        el("button", { class: "tab-btn", style: "border-color:var(--green);color:var(--green);padding:5px 12px;font-size:12px", "data-act": "late-arrived", text: "Arrived", onclick: async () => { await api(`/api/manager/jobs/${j.id}`, { method: "PATCH", body: JSON.stringify({ status: "arrived" }) }); load(); } }),
        el("button", { class: "tab-btn", style: "border-color:var(--red);color:var(--red);padding:5px 12px;font-size:12px", "data-act": "late-noshow", text: "No-show", onclick: async () => {
          if (!confirm(textsOn ? `Mark ${name} as a no-show? ${j.salesRepName && j.salesRepName !== "Unassigned" ? j.salesRepName : "The sales rep"} will get a text.` : `Mark ${name} as a no-show?`)) return;
          await api(`/api/manager/jobs/${j.id}`, { method: "PATCH", body: JSON.stringify({ status: "no_show" }) }); load();
        } }),
      ]));
    });
    if (late.length > 5) lateBanner.appendChild(el("button", { class: "ghost", style: "margin-top:6px;font-size:12px", text: lateShowAll ? "Show fewer" : `Show all ${late.length}`, onclick: () => { lateShowAll = !lateShowAll; drawLateBanner(jobs, day); } }));
  }
  async function load(params) {
    const p = params || nav.getParams();
    const qs = new URLSearchParams(p).toString();
    const myLoad = ++latestLoadId;
    drawUnpaidBox();                    // the unpaid count is re-checked every time the screen refreshes, so it is never out of date after someone marks a job paid
    const jobs = await api(`/api/manager/jobs?${qs}`);
    if (myLoad !== latestLoadId) return; // a newer refresh is already on its way; don't draw over it
    drawLateBanner(jobs, p.date);
    clearAll();
    entries.length = 0;
    if (p.date !== lastDay) { lastDay = p.date; didAutoScroll = false; selectedId = null; panelOpen = false; closeChat(); }
    emptyMsg.style.display = jobs.length === 0 ? "" : "none";
    if (jobs.length === 0) { finishRender(); return; }
    jobs.sort((a, b) => (a.date < b.date ? -1 : 1)).forEach((job) => {
      const statusBtn = (value, label) => {
        const active = job.status === value;
        return el("button", {
          class: "jc-big" + (value === "arrived" ? " go" : value === "no_show" ? " bad" : "") + (active ? " on" : ""),
          onclick: async () => { await api(`/api/manager/jobs/${job.id}`, { method: "PATCH", body: JSON.stringify({ status: active ? "pending" : value }) }); load(); },
          text: (active ? "✓ " : "") + label,
        });
      };
      const boolBtn = (field, label) => {
        const active = job[field];
        return el("button", {
          class: "jc-big" + (active ? " on" : ""),
          onclick: async () => { await api(`/api/manager/jobs/${job.id}`, { method: "PATCH", body: JSON.stringify({ [field]: !active }) }); load(); },
          text: (active ? "✓ " : "") + label,
        });
      };
      // Cash asks "how much?" before marking anything, because the amount is what gets
      // logged to Cash & Expenses. Full amount for the common case, or a custom amount when
      // a customer split the payment (some cash, rest on card, or just paid part so far).
      const cashNotice = el("div", { class: "muted", style: "font-size:11.5px;margin-top:6px" });
      const cashPanel = el("div", { style: "display:none;margin-bottom:10px;padding:10px 12px;background:var(--panel);border:0.5px solid var(--border);border-radius:8px" });
      const customCashInput = el("input", { type: "number", step: "0.01", min: "0", placeholder: "Custom amount", style: "max-width:130px" });
      const saveCash = async (amount) => {
        if (!(amount > 0)) { cashNotice.textContent = "Enter a real amount."; cashNotice.style.color = "var(--red)"; return; }
        // A typo like 5000 instead of 500 would silently overstate cash on hand, so an
        // amount above the job's total gets one confirmation (a bigger amount can be real).
        if ((job.total || 0) > 0 && amount > job.total + 0.005 && !confirm(`That's more than this job's total (${money(job.total || 0)}). Log ${money(amount)} in cash anyway?`)) return;
        try {
          await api(`/api/manager/jobs/${job.id}`, { method: "PATCH", body: JSON.stringify({ paidCash: true, cashPaidAmount: amount }) });
          load(); offerInvoice(job);
        } catch (err) { cashNotice.textContent = err.message || "Something went wrong."; cashNotice.style.color = "var(--red)"; }
      };
      // A customer who put a deposit down already paid that part (online), so only the BALANCE is handed over at pickup.
      // Logging the whole price as cash would overstate the cash in the drawer by the deposit on every such job.
      const hasDeposit = job.balanceDue != null && job.depositAmount > 0;
      const owed = hasDeposit ? job.balanceDue : job.total;
      const fullCashBtn = el("button", { class: "primary", onclick: () => saveCash(owed), text: owed > 0 ? `${hasDeposit ? "Balance due" : "Full amount"} — ${money(owed)}` : "Full amount — no price set" });
      if (!(owed > 0)) fullCashBtn.disabled = true;
      customCashInput.addEventListener("keydown", (ev) => { if (ev.key === "Enter") saveCash(parseFloat(customCashInput.value)); });
      cashPanel.appendChild(el("div", { class: "muted", style: "font-size:11.5px;margin-bottom:8px", text: hasDeposit
        ? `How much was paid in cash? The ${money(job.depositAmount)} deposit was paid earlier, so the balance is what's handed over. This goes straight into Cash & Expenses.`
        : "How much was paid in cash? This goes straight into Cash & Expenses." }));
      cashPanel.appendChild(el("div", { style: "display:flex;gap:8px;flex-wrap:wrap;align-items:center" }, [
        fullCashBtn,
        hasDeposit && job.total > 0 ? el("button", { class: "ghost", onclick: () => saveCash(job.total), text: `Whole price — ${money(job.total)}` }) : null,
        customCashInput,
        el("button", { class: "ghost", onclick: () => saveCash(parseFloat(customCashInput.value)), text: "Log custom" }),
        el("button", { class: "ghost", onclick: () => { cashPanel.style.display = "none"; }, text: "Cancel" }),
      ]));
      cashPanel.appendChild(cashNotice);
      const openCashPanel = () => {
        customCashInput.value = job.cashPaidAmount > 0 ? job.cashPaidAmount : "";
        cashNotice.textContent = "";
        cashPanel.style.display = "block";
      };
      // A job marked arrived/paid/done whose appointment is still in the future is the fingerprint
      // of an older job that a newer booking overwrote (the matching bug this build fixes).
      const looksOverwritten = (job.status === "arrived" || job.status === "no_show" || job.paid || job.completed) && new Date(job.date).getTime() > Date.now() + 6 * 3600 * 1000;
      const splitNotice = el("div", { style: "font-size:11.5px;margin-top:6px" });
      const splitDate = el("input", { type: "datetime-local", style: "max-width:210px" });
      const splitCar = el("input", { type: "text", value: job.car || "", placeholder: "Original appointment title", style: "max-width:100%" });
      const splitRep = el("select", { style: "max-width:220px;background:var(--panel);border:0.5px solid var(--border);border-radius:7px;color:var(--text);padding:6px 8px;font-size:13px" }, [
        el("option", { value: "", text: `Keep as is (currently ${job.salesRepName || "Unassigned"})` }),
        ...salesRepsList.map((r) => el("option", { value: r.id, text: r.name })),
      ]);
      const splitClosed = el("input", { type: "datetime-local", style: "max-width:210px" });
      const splitPanel = el("div", { style: "display:none;margin-bottom:10px;padding:10px 12px;background:var(--panel);border:0.5px solid var(--border);border-radius:8px" });
      splitPanel.appendChild(el("div", { class: "muted", style: "font-size:11.5px;margin-bottom:8px", text: "This job looks like an older appointment that a newer booking overwrote. Enter the ORIGINAL appointment's date and title, and who closed it. Everything this job has now (price, arrived/paid status, upsells, notes, photos, techs, tips) moves to that earlier appointment, and this job resets to a fresh pending booking, so also say when that new booking was actually closed." }));
      splitPanel.appendChild(el("div", { style: "display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px" }, [el("span", { class: "muted", style: "font-size:11.5px", text: "Original date / time" }), splitDate]));
      splitPanel.appendChild(el("div", { style: "margin-bottom:8px" }, [splitCar]));
      splitPanel.appendChild(el("div", { style: "display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px" }, [el("span", { class: "muted", style: "font-size:11.5px", text: "Who closed the original?" }), splitRep]));
      splitPanel.appendChild(el("div", { style: "display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px" }, [el("span", { class: "muted", style: "font-size:11.5px", text: "New booking closed (blank = now)" }), splitClosed]));
      splitPanel.appendChild(el("div", { style: "display:flex;gap:8px;flex-wrap:wrap" }, [
        el("button", { class: "primary", onclick: async () => {
          if (!splitDate.value) { splitNotice.textContent = "Enter the original appointment date and time."; splitNotice.style.color = "var(--red)"; return; }
          if (!confirm(`Split this job? The earlier appointment (${splitCar.value || job.car}) is restored with everything this job has now, and this job becomes a fresh pending booking.`)) return;
          try {
            await api(`/api/owner/jobs/${job.id}/split-earlier`, { method: "POST", body: JSON.stringify({ originalDate: splitDate.value, originalCar: splitCar.value, originalSalesRepId: splitRep.value || undefined, newClosedAt: splitClosed.value || undefined }) });
            load();
          } catch (err) { splitNotice.textContent = err.message || "Couldn't split this job."; splitNotice.style.color = "var(--red)"; }
        }, text: "Split into two jobs" }),
        el("button", { class: "ghost", onclick: () => { splitPanel.style.display = "none"; }, text: "Cancel" }),
      ]));
      splitPanel.appendChild(splitNotice);
      const paymentBtn = (field, label) => {
        const active = field === "paidCash" ? !!job.paidCash : !!job.paidCard;
        return el("button", {
          class: "jc-big" + (active ? " on" : ""),
          onclick: async () => {
            if (field === "paidCash") {
              if (!active) { if (cashPanel.style.display === "none") openCashPanel(); else cashPanel.style.display = "none"; return; }
              // Turning cash OFF also removes the logged cash entry, so say so first.
              if (job.cashPaidAmount > 0 && !confirm(`Remove the ${money(job.cashPaidAmount)} cash payment from this job and from Cash & Expenses?`)) return;
            }
            await api(`/api/manager/jobs/${job.id}`, { method: "PATCH", body: JSON.stringify({ [field]: !active }) });
            load(); if (!active) offerInvoice(job);
          },
          text: (active ? "✓ " : "") + label,
        });
      };

      const assignWrap = el("div", { style: "display:flex;gap:6px;flex-wrap:wrap" });
      let selected = new Set(job.employeeIds || []);
      employees.forEach((emp) => {
        const chip = el("button", {
          class: "jc-chip" + (selected.has(emp.id) ? " active" : ""),
          onclick: async () => {
            if (selected.has(emp.id)) selected.delete(emp.id); else selected.add(emp.id);
            await api(`/api/manager/jobs/${job.id}`, { method: "PATCH", body: JSON.stringify({ employeeIds: Array.from(selected) }) });
            load();
          },
          text: emp.name,
        });
        assignWrap.appendChild(chip);
      });

      const managerAssignWrap = el("div", { style: "display:flex;gap:6px;flex-wrap:wrap" });
      let selectedMgrs = new Set(job.managerHelperIds || []);
      managersList.forEach((mgr) => {
        const chip = el("button", {
          class: "jc-chip" + (selectedMgrs.has(mgr.id) ? " active" : ""),
          onclick: async () => {
            if (selectedMgrs.has(mgr.id)) selectedMgrs.delete(mgr.id); else selectedMgrs.add(mgr.id);
            await api(`/api/manager/jobs/${job.id}`, { method: "PATCH", body: JSON.stringify({ managerHelperIds: Array.from(selectedMgrs) }) });
            load();
          },
          text: mgr.name,
        });
        managerAssignWrap.appendChild(chip);
      });

      const upsellList = el("div", { style: "margin-bottom:6px" }, (job.upsells || []).map((u) => {
        const nameInput = el("input", { value: u.name, style: "max-width:120px;font-size:12px" });
        const priceInput = el("input", { type: "number", value: u.price, style: "max-width:65px;font-size:12px" });
        const creditSelect = el("select", {
          style: "max-width:170px;font-size:11px;margin-left:6px;background:var(--panel);border:0.5px solid var(--border);border-radius:6px;color:var(--sub);padding:2px 4px",
          onchange: async (e) => {
            const [creditType, creditId] = e.target.value ? e.target.value.split("::") : ["none", ""];
            await api(`/api/sales/${job.id}/upsells/${u.id}`, { method: "PATCH", body: JSON.stringify({ creditType, creditId }) });
            load();
          },
        }, [
          el("option", { value: "", text: "Unassigned" }),
          ...employees.map((e) => el("option", { value: `employee::${e.id}`, text: `Tech: ${e.name}`, ...(u.employeeId === e.id ? { selected: "true" } : {}) })),
          ...managersList.map((m) => el("option", { value: `manager::${m.id}`, text: `Manager: ${m.name}`, ...(u.managerId === m.id ? { selected: "true" } : {}) })),
          ...salesRepsList.map((r) => el("option", { value: `salesrep::${r.id}`, text: `Rep: ${r.name}`, ...(u.salesRepId === r.id ? { selected: "true" } : {}) })),
        ]);
        return el("div", { style: "display:flex;align-items:center;flex-wrap:wrap;gap:4px;margin-bottom:6px;background:var(--panel);border-radius:7px;padding:4px 6px" }, [
          nameInput, priceInput, creditSelect,
          el("button", { class: "ghost", style: "font-size:10px;padding:3px 7px", onclick: async () => {
            await api(`/api/sales/${job.id}/upsells/${u.id}`, { method: "PATCH", body: JSON.stringify({ name: nameInput.value, price: priceInput.value }) });
            load();
          }, text: "Save" }),
          el("button", { class: "icon-danger", style: "font-size:10px;padding:3px 7px", onclick: async () => {
            if (!confirm("Delete this upsell?")) return;
            await api(`/api/sales/${job.id}/upsells/${u.id}`, { method: "DELETE" });
            load();
          }, text: "✕" }),
        ]);
      }));
      const upsellForm = renderUpsellForm(job.id, () => load());
      upsellForm.style.display = "none";
      const tipsEl = tagPart("tips", renderTipsSection(job, () => load()));

      const priceInput = el("input", { type: "number", value: job.basePrice, style: "max-width:90px;text-align:right;font-family:monospace" });
      const priceNotice = el("span", { class: "muted", style: "font-size:10px" });
      const priceHelp = el("div", { style: "font-size:11.5px;margin-top:6px;text-align:right" });
      if (job.titlePrice != null) {
        priceHelp.appendChild(el("div", { class: "muted", text: `The title says ${money(job.titlePrice)}${job.depositAmount > 0 ? ` with a ${money(job.depositAmount)} deposit` : ""}${job.ghlValue != null ? ` · GHL's value is ${money(job.ghlValue)}` : ""}.` }));
        const row = el("div", { style: "display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:4px" });
        if (job.priceLocked || Math.abs(job.titlePrice - job.basePrice) >= 0.5) row.appendChild(el("button", { class: "ghost", style: "font-size:11px;padding:3px 8px", text: `Use the title's price (${money(job.titlePrice)})`, onclick: async () => {
          if ((job.paid || job.completed) && !confirm("This job is already paid or completed. Changing its price changes revenue and commission for that period. Continue?")) return;
          try { await api(`/api/manager/jobs/${job.id}`, { method: "PATCH", body: JSON.stringify({ useTitlePrice: true }) }); load(); } catch (err) { priceNotice.textContent = err.message; priceNotice.style.color = "var(--red)"; }
        } }));
        if (job.ghlValue != null && job.ghlValue > 0 && Math.abs(job.ghlValue - job.basePrice) >= 0.5) row.appendChild(el("button", { class: "ghost", style: "font-size:11px;padding:3px 8px", text: `Use GHL's value (${money(job.ghlValue)})`, onclick: async () => {
          await api(`/api/manager/jobs/${job.id}`, { method: "PATCH", body: JSON.stringify({ basePrice: job.ghlValue }) }); load();
        } }));
        if (row.children.length) priceHelp.appendChild(row);
      }
      const priceEditor = el("div", { style: "display:flex;align-items:center;gap:6px;justify-content:flex-end" }, [
        el("span", { class: "muted", style: "font-size:11px", text: "Base price:" }),
        priceInput,
        el("button", { class: "ghost", style: "font-size:11px;padding:3px 8px", onclick: async () => {
          await api(`/api/manager/jobs/${job.id}`, { method: "PATCH", body: JSON.stringify({ basePrice: priceInput.value }) });
          priceNotice.textContent = "Saved ✓"; priceNotice.style.color = "var(--green)";
          load();
        }, text: "Save" }),
      ]);

      const { cardStyle, badge } = cancelledTreatment(job.status);
      const builtCard = el("div", { class: "card", style: cardStyle }, [
        el("div", { "data-part": "head", class: "row", style: "margin-bottom:10px" }, [
          el("div", {}, [
            el("div", { style: "font-weight:500" }, [el("span", { text: job.car }), badge]),
            el("div", { class: "muted", text: `${formatDateTime(job.date)}${job.customerName ? " · " + job.customerName : ""}${job.customerPhone ? " · " + job.customerPhone : ""}` }),
            el("div", { class: "muted", text: job.baseService || "no service set" }),
          ]),
          el("div", { style: "text-align:right" }, [
            el("div", { class: "muted", style: "font-size:11px", text: `Base: ${money(job.basePrice)}` }),
            job.upsellTotal > 0 ? el("div", { class: "muted", style: "font-size:11px", text: `Upsells: ${money(job.upsellTotal)}` }) : null,
            el("div", { class: "mono", style: "color:var(--amber);font-size:17px;font-weight:600;margin-top:2px", text: `Total: ${money(job.total)}` }),
          ]),
        ]),
        el("div", { "data-part": "edit", style: "margin-bottom:10px" }, [
          el("div", { class: "muted", style: "font-size:11.5px;margin-bottom:4px", text: "CAR / TITLE — GHL doesn't tell us if this gets edited after booking, fix it here if it changes" }),
          (() => {
            const carInput = el("input", { value: job.car || "", style: "max-width:280px" });
            const saveBtn = el("button", { class: "ghost", style: "margin-left:6px", onclick: async () => {
              if (!carInput.value.trim()) return;
              await api(`/api/manager/jobs/${job.id}`, { method: "PATCH", body: JSON.stringify({ car: carInput.value }) });
              load();
            }, text: "Save" });
            // What does GHL actually have for this customer? Lists their real appointments and applies the right one with a tap.
            const ghlPanel = el("div", { style: "display:none;margin-top:8px" });
            const apply = async (fields, okText) => {
              try { await api(`/api/manager/jobs/${job.id}`, { method: "PATCH", body: JSON.stringify({ ...fields, titleFromGhl: true }) }); load(); }
              catch (err) { ghlPanel.appendChild(el("div", { style: "color:var(--red);font-size:12px;margin-top:4px", text: err.message || okText })); }
            };
            const ghlBtn = el("button", { class: "ghost", style: "margin-top:6px;font-size:12px", text: "Compare with GHL", onclick: async () => {
              ghlPanel.style.display = "block";
              ghlPanel.innerHTML = "";
              ghlPanel.appendChild(el("div", { class: "muted", style: "font-size:12px", text: "Asking GHL…" }));
              try {
                const r = await api(`/api/manager/jobs/${job.id}/ghl-appointments`);
                ghlPanel.innerHTML = "";
                if (!r.configured) { ghlPanel.appendChild(el("div", { class: "muted", style: "font-size:12px", text: "GHL isn't connected on this location, so there's nothing to compare." })); return; }
                if (r.note) { ghlPanel.appendChild(el("div", { class: "muted", style: "font-size:12px", text: r.note })); return; }
                if (r.appointments.length === 0) { ghlPanel.appendChild(el("div", { class: "muted", style: "font-size:12px", text: "GHL has no appointments for this customer." })); return; }
                ghlPanel.appendChild(el("div", { class: "muted", style: "font-size:11.5px;margin-bottom:6px", text: "This customer's appointments in GHL. Pick the one that belongs to THIS job (it keeps following GHL afterwards):" }));
                r.appointments.forEach((ap) => {
                  const sameTime = ap.startTime && formatDateTime(ap.startTime) === formatDateTime(job.date);
                  const tag = (t, c) => el("span", { class: "appt-tag", style: `border-color:${c};color:${c};margin-left:6px`, text: t });
                  ghlPanel.appendChild(el("div", { style: "padding:8px 0;border-top:0.5px solid var(--border)" }, [
                    el("div", { style: "font-size:12.5px" }, [
                      el("span", { style: "font-weight:500", text: ap.title || "(no title)" }),
                      ap.matchesThisJob ? tag("LOOKS LIKE THIS JOB", "var(--green)") : null,
                      ap.belongsToAnotherJob ? tag("ANOTHER JOB'S", "var(--sub)") : null,
                      /cancel/i.test(ap.status) ? tag("CANCELLED", "var(--red)") : null,
                    ]),
                    el("div", { class: "muted", style: "font-size:11.5px", text: `${ap.startTime ? formatDateTime(ap.startTime) : "no time"}${ap.sameTitleAsJob ? " · same title as this job" : ""}${sameTime ? " · same time as this job" : ""}` }),
                    sameTime && ap.sameTitleAsJob ? null : el("div", { style: "display:flex;gap:8px;margin-top:4px;flex-wrap:wrap" }, [
                      ap.sameTitleAsJob ? null : el("button", { class: "ghost", style: "font-size:11.5px;padding:4px 9px", onclick: () => apply({ car: ap.title }, "Couldn't apply that title."), text: "Use this title" }),
                      ap.startTime && !sameTime ? el("button", { class: "ghost", style: "font-size:11.5px;padding:4px 9px", onclick: () => apply({ car: ap.title, date: isoToEasternLocal(ap.startTime) }, "Couldn't apply that."), text: "Use title + time" }) : null,
                    ]),
                  ]));
                });
              } catch (err) {
                ghlPanel.innerHTML = "";
                ghlPanel.appendChild(el("div", { style: "color:var(--red);font-size:12px", text: err.message || "Couldn't reach GHL." }));
              }
            } });
            return el("div", {}, [el("div", { style: "display:flex;align-items:center" }, [carInput, saveBtn]), techCarRow(job, () => load()), ghlBtn, ghlPanel]);
          })(),
        ]),
        el("div", { "data-part": "edit", style: "margin-bottom:10px" }, [
          el("div", { class: "muted", style: "font-size:11.5px;margin-bottom:4px", text: `SERVICE (currently: ${job.baseService || "not set"})` }),
          el("select", {
            style: "max-width:200px;background:var(--panel);border:0.5px solid var(--border);border-radius:7px;color:var(--text);padding:6px 8px;font-size:13px",
            onchange: async (e) => {
              if (!e.target.value) return;
              await api(`/api/manager/jobs/${job.id}`, { method: "PATCH", body: JSON.stringify({ baseService: e.target.value }) });
              load();
            },
          }, [
            el("option", { value: "", text: "Set service..." }),
            el("option", { value: "Window Tint", text: "Window Tint", ...(job.baseService === "Window Tint" ? { selected: "true" } : {}) }),
            el("option", { value: "Ceramic Coating", text: "Ceramic Coating", ...(job.baseService === "Ceramic Coating" ? { selected: "true" } : {}) }),
            el("option", { value: "PPF", text: "PPF", ...(job.baseService === "PPF" ? { selected: "true" } : {}) }),
          ]),
        ]),
        el("div", { "data-part": "edit", style: "margin-bottom:10px;display:flex;gap:8px;flex-wrap:wrap" }, [
          job.status !== "cancelled"
            ? el("button", { class: "icon-danger", style: "font-size:11px;padding:4px 10px", onclick: async () => {
                if (!confirm(`Cancel this appointment for ${job.car}? This can't be easily undone from here.`)) return;
                await api(`/api/manager/jobs/${job.id}`, { method: "PATCH", body: JSON.stringify({ status: "cancelled" }) });
                load();
              }, text: "✕ Cancel appointment" })
            : el("button", { class: "ghost", style: "font-size:11px;padding:4px 10px", onclick: async () => {
                await api(`/api/manager/jobs/${job.id}`, { method: "PATCH", body: JSON.stringify({ status: "pending" }) });
                load();
              }, text: "↺ Uncancel" }),
          el("button", { class: "icon-danger", style: "font-size:11px;padding:4px 10px", onclick: async () => {
            if (!confirm(`Permanently DELETE this job (${job.car})? Only do this if it's genuinely not a real appointment - not in the CRM at all, a test entry, etc. This can't be undone.`)) return;
            await api(`/api/sales/${job.id}`, { method: "DELETE" });
            load();
          }, text: "🗑 Delete job" }),
          session.role === "owner" ? el("button", { class: "ghost", style: "font-size:11px;padding:4px 10px", onclick: () => { splitNotice.textContent = ""; splitPanel.style.display = splitPanel.style.display === "none" ? "block" : "none"; }, text: "⎘ Split off earlier appointment" }) : null,
        ]),
        looksOverwritten ? el("div", { "data-part": "warn", style: "margin-bottom:10px;padding:8px 10px;border:0.5px solid var(--red);border-radius:8px;color:var(--red);font-size:11.5px", text: "⚠ Marked as done, but the appointment is in the future. A newer booking may have overwritten an earlier job." + (session.role === "owner" ? " Use “Split off earlier appointment” to separate them." : " Ask the owner to check it.") }) : null,
        session.role === "owner" ? tagPart("edit", splitPanel) : null,
        el("div", { "data-part": "edit", style: "margin-bottom:10px" }, [priceEditor, priceNotice, priceHelp]),
        el("div", { "data-part": "edit", style: "margin-bottom:10px" }, [
          el("div", { class: "muted", style: "font-size:11.5px;margin-bottom:4px", text: "DATE / TIME — for the rare case it needs a manual fix" }),
          (() => {
            const dt = new Date(job.date);
            const pad = (n) => String(n).padStart(2, "0");
            const localValue = isNaN(dt.getTime()) ? "" : `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
            const dtInput = el("input", { type: "datetime-local", value: localValue, style: "max-width:220px" });
            return el("div", { style: "display:flex;align-items:center;gap:6px" }, [
              dtInput,
              el("button", { class: "ghost", onclick: async () => {
                if (!dtInput.value) return;
                await api(`/api/manager/jobs/${job.id}`, { method: "PATCH", body: JSON.stringify({ date: dtInput.value }) });
                load();
              }, text: "Save" }),
            ]);
          })(),
        ]),
        el("div", { "data-part": "edit", style: "margin-bottom:10px" }, [
          el("div", { class: "muted", style: "font-size:11.5px;margin-bottom:4px", text: `SALES REP (currently: ${job.salesRepName})` }),
          el("select", {
            style: "max-width:220px;background:var(--panel);border:0.5px solid var(--border);border-radius:7px;color:var(--text);padding:6px 8px;font-size:13px",
            onchange: async (e) => {
              if (!e.target.value) return;
              if (e.target.value === "__online__") { await api(`/api/manager/jobs/${job.id}`, { method: "PATCH", body: JSON.stringify({ isOnlineBooking: true }) }); load(); return; }
              await api(`/api/manager/jobs/${job.id}`, { method: "PATCH", body: JSON.stringify({ salesRepId: e.target.value }) });
              load();
            },
          }, [
            el("option", { value: "", text: "Assign a sales rep..." }),
            ...salesRepsList.map((r) => el("option", { value: r.id, text: r.name, ...(job.salesRepId === r.id ? { selected: "true" } : {}) })),
            el("option", { value: "__online__", text: "Online Booking (website, no rep)", ...(job.isOnlineBooking ? { selected: "true" } : {}) }),
          ]),
        ]),
        el("div", { "data-part": "actions", class: "jc-rows", style: "margin-bottom:10px" }, [
          el("div", { class: "jc-row3" }, [statusBtn("arrived", "Arrived"), boolBtn("completed", "Service done"), statusBtn("no_show", "No-show")]),
          job.noPaymentNeeded
            ? el("div", { class: "muted", style: "font-size:12px", text: "Redo: no payment needed" })
            : el("div", { class: "jc-row2" }, [paymentBtn("paidCash", "Paid \u2014 Cash"), paymentBtn("paidCard", "Paid \u2014 Card")]),
          el("div", { class: "jc-row2" }, [
            el("button", {
              class: "jc-big jc-small" + (job.isRedo ? " on" : ""),
              onclick: async () => { await api(`/api/manager/jobs/${job.id}`, { method: "PATCH", body: JSON.stringify({ isRedo: !job.isRedo }) }); load(); },
              text: (job.isRedo ? "\u2713 " : "") + "Redo (no charge)",
            }),
            el("button", {
              class: "jc-big jc-small" + (job.isWalkIn ? " on" : ""),
              onclick: async () => { await api(`/api/manager/jobs/${job.id}`, { method: "PATCH", body: JSON.stringify({ isWalkIn: !job.isWalkIn }) }); load(); },
              text: (job.isWalkIn ? "\u2713 " : "") + "Walk-in (no commission)",
            }),
          ]),
        ]),
        job.paidCash ? el("div", { "data-part": "actions", class: "row", style: "margin-bottom:10px;font-size:12px" }, [
          el("span", { style: job.cashPaidAmount > 0 ? "color:var(--green)" : "color:var(--sub)", text: job.cashPaidAmount > 0 ? `Cash received: ${money(job.cashPaidAmount)}` : "Cash amount not logged" }),
          el("button", { class: "ghost", style: "font-size:10.5px;padding:3px 8px", onclick: openCashPanel, text: job.cashPaidAmount > 0 ? "Edit" : "Log amount" }),
        ]) : null,
        tagPart("actions", cashPanel),
        job.isWalkIn ? el("div", { "data-part": "actions", style: "margin-bottom:10px" }, [
          el("div", { class: "muted", style: "font-size:11.5px;margin-bottom:4px", text: `WHO ACTUALLY CLOSED THIS WALK-IN? (currently: ${job.walkInClosedByName || "not set"})` }),
          el("select", {
            style: "max-width:220px;background:var(--panel);border:0.5px solid var(--border);border-radius:7px;color:var(--text);padding:6px 8px;font-size:13px",
            onchange: async (e) => {
              const [type, id] = e.target.value.split("::");
              if (!type || !id) return;
              await api(`/api/manager/jobs/${job.id}`, { method: "PATCH", body: JSON.stringify({ walkInClosedByType: type, walkInClosedById: id }) });
              load();
            },
          }, [
            el("option", { value: "", text: "Select who closed it..." }),
            ...employees.map((e) => el("option", { value: `employee::${e.id}`, text: `${e.name} (tech)`, ...(job.walkInClosedById === e.id ? { selected: "true" } : {}) })),
            ...managersList.map((m) => el("option", { value: `manager::${m.id}`, text: `${m.name} (manager)`, ...(job.walkInClosedById === m.id ? { selected: "true" } : {}) })),
          ]),
        ]) : null,
        el("div", { "data-part": "people", class: "muted", style: "font-size:11.5px;margin-bottom:2px", text: `TECHS WHO WORKED THIS CAR (currently: ${job.employeeNames})` }),
        tagPart("people", assignWrap),
        el("div", { "data-part": "people", class: "muted", style: "font-size:11.5px;margin:8px 0 2px", text: `MANAGERS WHO ALSO HELPED (currently: ${job.managerHelperNames || "none"})` }),
        tagPart("people", managerAssignWrap),
        el("div", { "data-part": "people", style: "margin-top:10px;border-top:0.5px solid var(--border);padding-top:10px" }, [
          el("div", { class: "muted", style: "font-size:11.5px;margin-bottom:6px", text: "UPSELLS AND TIPS" }),
          el("div", { class: "jc-row2" }, [
            el("button", { class: "jc-big pri", "data-act": "big-upsell", text: "+ Add upsell", onclick: () => { const open = upsellForm.style.display === "none"; upsellForm.style.display = open ? "flex" : "none"; if (open) { const i = upsellForm.querySelector("input"); if (i) i.focus(); } } }),
            el("button", { class: "jc-big", "data-act": "big-tip", text: "+ Add tip", onclick: () => { const b = tipsEl.querySelector('[data-act="panel-add-tip"]'); if (b) b.click(); } }),
          ]),
          el("div", { style: "margin-top:8px" }, [upsellList]),
          upsellForm,
        ]),
        tipsEl,
        tagPart("photos", renderPhotoGrid(job, () => load())),
        tagPart("notes", renderNotesSection(job, () => load())),
        tagPart("redo", renderRedoSection(job, () => load())),
      ]);
      entries.push(buildEntry(job, builtCard, cardStyle));
    });
    finishRender();
  }
  const leftEl = el("div", { class: "jp-left" }, [barEl, lateBanner, boardWrap, listEl, noMatch, emptyHint]);
  nav.el.style.marginBottom = "0";
  nav.el.classList.add("jp-daynav");
  const dateIn = nav.el.querySelector('input[type="date"]');
  if (dateIn) dateIn.style.cssText = "width:160px;flex:0 0 auto";
  addToggleBtn.style.marginBottom = "0";
  // THE FIRST THING A MANAGER SEES: how many cars showed up but haven't been marked paid, as one big block that opens the Unpaid Arrivals list. Amber for a few, red for five or more, and a slim green line when everything is paid.
  const unpaidBox = el("div", { "data-part": "unpaid-box", style: "margin-bottom:14px" });
  let unpaidToken = 0;
  async function drawUnpaidBox() {
    const mine = ++unpaidToken; let list;
    try { list = await api("/api/manager/unpaid-arrived"); } catch (e) { return; }          // if it can't be read, say nothing rather than block the screen
    if (mine !== unpaidToken) return;
    unpaidBox.innerHTML = "";
    if (!list.length) { unpaidBox.appendChild(el("div", { "data-level": "clear", style: "display:flex;align-items:center;gap:10px;padding:10px 16px;border-radius:12px;background:rgba(61,214,140,0.12);color:var(--green);font-weight:600;font-size:14px", text: "\u2713 Every car that showed up has been marked paid" })); return; }
    const showTotal = session.role === "owner", n = list.length, total = list.reduce((t, j) => t + (j.total || 0), 0), oldest = list.reduce((o, j) => (j.date < o ? j.date : o), list[0].date), red = n >= 5;
    const oldestLabel = new Date(oldest).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "America/New_York" }), bg = red ? "#D92D20" : "#FFB020", fg = red ? "#FFFFFF" : "#1A1300";
    unpaidBox.appendChild(el("button", { type: "button", "data-act": "unpaid-box", "data-level": red ? "red" : "amber", "aria-label": `${n} unpaid arrival${n === 1 ? "" : "s"}${showTotal ? ", " + money(total) + " not marked paid" : ""}. Open the list.`,
      onclick: () => { currentTab = "owner-unpaid"; localStorage.setItem("lastTab", currentTab); render(); },
      style: `display:flex;align-items:center;gap:16px;width:100%;box-sizing:border-box;min-height:88px;padding:14px 18px;border:0;border-radius:16px;cursor:pointer;text-align:left;font:inherit;background:${bg};color:${fg};box-shadow:0 6px 18px rgba(0,0,0,0.35)` }, [
      el("div", { "data-part": "unpaid-count", style: "font-size:56px;font-weight:800;line-height:1;min-width:68px;text-align:center", text: String(n) }),
      el("div", { style: "flex:1;min-width:0" }, [
        el("div", { style: "font-size:21px;font-weight:800;letter-spacing:0.04em", text: n === 1 ? "UNPAID ARRIVAL" : "UNPAID ARRIVALS" }),
        el("div", { "data-part": "unpaid-sub", style: "font-size:14px;font-weight:600;margin-top:2px", text: showTotal ? `${money(total)} not marked paid \u00B7 oldest ${oldestLabel}` : `Oldest one: ${oldestLabel}` }),
        el("div", { style: "font-size:13px;font-weight:800;letter-spacing:0.05em;margin-top:6px", text: "TAP TO SEE THEM" })]),
      el("div", { "aria-hidden": "true", style: "font-size:44px;font-weight:700;line-height:1", text: "\u203A" })]));
  }
  content.appendChild(unpaidBox);
  content.appendChild(el("div", { style: "display:flex;gap:10px 18px;flex-wrap:wrap;align-items:center;margin-bottom:12px" }, [nav.el, el("div", { style: "display:flex;gap:8px;flex-wrap:wrap" }, [el("button", { class: "ghost", "data-act": "day-compare", style: "margin-bottom:0", text: "Compare with GHL", onclick: () => showDayCompare(nav.getParams().date, () => load(), () => { addFormWrap.style.display = "block"; addFormWrap.scrollIntoView({ block: "center" }); }) })])]));
  content.appendChild(addFormWrap);
  content.appendChild(el("div", { class: "jp-main" }, [leftEl, panelHost]));
  setView(view);
  setLive(() => load());
  await load();
}

// ---------------- Owner: manage managers ----------------
// A manager's extra commission on the cars he works on certain days (Sundays), shown under his base pay with the cars it came from.
// base pay WITHOUT the extra car commission (which is shown on its own line right below it, so it is never counted twice on screen)
const baseOnly = (bp) => (bp && bp.extraCar ? Math.round((bp.amount - bp.extraCar.amount) * 100) / 100 : bp.amount);
const DAY_NAMES = ["Sundays", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays"];
function extraCarBlock(basePay) {
  const x = basePay && basePay.extraCar; if (!x) return null;
  const days = x.days.map((d) => DAY_NAMES[d]).join(", "), when = (iso) => new Date(iso).toLocaleDateString("en-US", { timeZone: "America/New_York", weekday: "short", month: "short", day: "numeric" });
  const wrap = el("div", { "data-part": "extra-car", style: "margin-top:8px;padding-top:6px;border-top:1px dashed var(--border)" });
  wrap.appendChild(el("div", { class: "row" }, [el("span", { class: "muted", style: "font-size:11.5px", text: `EXTRA CAR COMMISSION: ${x.rate}% on ${days}` }), el("span", { class: "mono", style: "color:var(--green);font-weight:600", text: money(x.amount) })]));
  if (!x.cars.length) wrap.appendChild(el("div", { class: "muted", style: "font-size:11px;margin-top:3px", text: `No arrived and paid cars on ${days} in this period.` }));
  x.cars.forEach((c) => wrap.appendChild(el("div", { class: "row", style: "font-size:11px;margin-top:3px" }, [el("span", { class: "muted", text: `${(c.car || "").slice(0, 40)} \u00B7 ${money(c.basePrice)} \u00B7 ${when(c.date)}` }), el("span", { class: "mono", text: money(c.commission) })])));
  return wrap;
}

async function renderOwnerManagers(content) {
  const nameInput = el("input", { placeholder: "Name" });
  const pinInput = el("input", { type: "text", placeholder: "PIN (4+ digits)", style: "max-width:140px" });
  const rateInput = el("input", { type: "number", placeholder: "Upsell commission %", style: "max-width:150px" });
  const walkInRateInput = el("input", { type: "number", placeholder: "Walk-in close %", style: "max-width:140px" });
  const initialsNewInput = el("input", { placeholder: "Initials (optional)", maxlength: "4", "data-field": "new-initials", style: "max-width:140px;text-transform:uppercase" });
  const notice = el("div", { class: "notice" });
  const demoteNotice = el("div", { class: "notice", "data-part": "demote-notice" });
  const list = el("div");

  async function loadList() {
    const managers = await api("/api/managers");
    clearHeightLocked(list);
    if (managers.length === 0) list.appendChild(el("div", { class: "muted", text: "No managers added yet." }));
    managers.forEach((m) => {
      const rate = el("input", { type: "number", value: m.commissionRate || 0, style: "max-width:70px" });
      rate.addEventListener("change", () => api(`/api/managers/${m.id}`, { method: "PATCH", body: JSON.stringify({ commissionRate: rate.value }) }));
      const walkInRate = el("input", { type: "number", value: m.walkInCommissionRate || 0, style: "max-width:70px" });
      walkInRate.addEventListener("change", () => api(`/api/managers/${m.id}`, { method: "PATCH", body: JSON.stringify({ walkInCommissionRate: walkInRate.value }) }));
      const initialsInput = el("input", { type: "text", maxlength: "4", placeholder: ((m.titleTags || [])[0] || "").slice(0, 4), value: m.initials || "", "data-field": "staff-initials", "aria-label": "Initials for titles", style: "max-width:64px;text-transform:uppercase" });
      const tagsNote = el("span", { class: "muted", "data-part": "staff-tags", style: "font-size:11px" });
      let currentTags = m.titleTags || [], clashes = m.tagClashes || [];
      const showNote = (err) => { if (err) { tagsNote.textContent = err; tagsNote.style.color = "var(--red)"; return; } const clash = clashes.length ? `${[...new Set(clashes.map((c) => c.tag))].join(", ")} is also ${[...new Set(clashes.map((c) => c.with))].join(" and ")}'s, so it won't count for either of you. Type your own initials.` : "", zero = Number(walkInRate.value) > 0 ? "" : "Walk-in close is 0%, so a walk-in under these initials earns nothing."; tagsNote.style.color = clash || zero ? "var(--warn)" : ""; tagsNote.textContent = [currentTags.length ? "Answers to " + currentTags.join(" or ") : "", clash, zero].filter(Boolean).join(". "); };
      showNote();
      walkInRate.addEventListener("input", () => showNote());
      initialsInput.addEventListener("change", async () => { try { const r = await api(`/api/managers/${m.id}`, { method: "PATCH", body: JSON.stringify({ initials: initialsInput.value }) }); initialsInput.value = r.initials || ""; currentTags = r.titleTags || []; clashes = r.tagClashes || []; showNote(); loadList(); } catch (err) { showNote(err.message || "Couldn't save those initials."); } });
      const newPinInput = el("input", { type: "text", placeholder: "New PIN", style: "max-width:100px" });
      const resetNotice = el("span", { class: "muted", style: "font-size:11px" });

      const payTypeSelect = el("select", { style: "max-width:110px" }, [
        el("option", { value: "", text: "Not set", ...(!m.payType ? { selected: "true" } : {}) }),
        el("option", { value: "salary", text: "Salary", ...(m.payType === "salary" ? { selected: "true" } : {}) }),
        el("option", { value: "hourly", text: "Hourly", ...(m.payType === "hourly" ? { selected: "true" } : {}) }),
        el("option", { value: "commission", text: "Commission", ...(m.payType === "commission" ? { selected: "true" } : {}) }),
      ]);
      const salaryInput = el("input", { type: "number", placeholder: "$ per period", value: m.salaryPerPeriod || "", style: `max-width:110px;${m.payType === "salary" ? "" : "display:none"}` });
      const hourlyInput = el("input", { type: "number", placeholder: "$ per hour", value: m.hourlyRate || "", style: `max-width:90px;${m.payType === "hourly" ? "" : "display:none"}` });
      const carCommissionInput = el("input", { type: "number", placeholder: "% per car", value: m.carCommissionRate || "", style: `max-width:90px;${m.payType === "commission" ? "" : "display:none"}` });
      payTypeSelect.addEventListener("change", async () => {
        salaryInput.style.display = payTypeSelect.value === "salary" ? "" : "none";
        hourlyInput.style.display = payTypeSelect.value === "hourly" ? "" : "none";
        carCommissionInput.style.display = payTypeSelect.value === "commission" ? "" : "none";
        await api(`/api/managers/${m.id}`, { method: "PATCH", body: JSON.stringify({ payType: payTypeSelect.value || null }) });
      });
      salaryInput.addEventListener("change", () => api(`/api/managers/${m.id}`, { method: "PATCH", body: JSON.stringify({ salaryPerPeriod: salaryInput.value }) }));
      hourlyInput.addEventListener("change", () => api(`/api/managers/${m.id}`, { method: "PATCH", body: JSON.stringify({ hourlyRate: hourlyInput.value }) }));
      carCommissionInput.addEventListener("change", () => api(`/api/managers/${m.id}`, { method: "PATCH", body: JSON.stringify({ carCommissionRate: carCommissionInput.value }) }));

      // the extra commission on the cars he works: a percent, and which days of the week
      const extraRate = el("input", { type: "number", min: "0", max: "100", step: "0.1", placeholder: "%", value: m.extraCarRate || "", "data-field": "mgr-extra-rate", "aria-label": "Extra commission percent on the cars he works", style: "max-width:70px" });
      const extraDays = new Set(Array.isArray(m.extraCarDays) ? m.extraCarDays : []);
      const extraNote = el("div", { class: "muted", "data-part": "mgr-extra-note", style: "font-size:11px;margin-bottom:6px" });
      const dayBtns = ["S", "M", "T", "W", "T", "F", "S"].map((lab, d) => el("button", { class: "ghost", "data-day": String(d), title: DAY_NAMES[d], style: "min-width:30px;padding:4px 7px;font-size:12px", text: lab, onclick: () => { if (extraDays.has(d)) extraDays.delete(d); else extraDays.add(d); saveExtra(); } }));
      const paintExtra = () => {
        dayBtns.forEach((b) => { const on = extraDays.has(Number(b.getAttribute("data-day"))); b.className = on ? "primary" : "ghost"; b.setAttribute("aria-pressed", on ? "true" : "false"); });
        const r = Number(extraRate.value) || 0, names = Array.from(extraDays).sort().map((d) => DAY_NAMES[d]).join(", ");
        extraNote.style.color = ""; extraNote.textContent = payTypeSelect.value === "commission" ? "Not used while he is paid per car: he already earns on every day." : r > 0 && extraDays.size ? `On top of his base pay, he earns ${r}% of the car's price, all of it, on cars he works on ${names}. Only cars he is marked on that arrived and were paid.` : "Off. Enter a percent to turn it on.";
      };
      const saveExtra = async () => {
        if ((Number(extraRate.value) || 0) > 0 && extraDays.size === 0) extraDays.add(0);          // Sunday unless told otherwise
        try { const r = await api(`/api/managers/${m.id}`, { method: "PATCH", body: JSON.stringify({ extraCarRate: extraRate.value === "" ? 0 : extraRate.value, extraCarDays: Array.from(extraDays).sort() }) }); paintExtra(); } catch (err) { extraNote.textContent = err.message || "Couldn't save that."; extraNote.style.color = "var(--red)"; }
      };
      extraRate.addEventListener("change", saveExtra); paintExtra(); payTypeSelect.addEventListener("change", paintExtra);
      list.appendChild(el("div", { class: "card" }, [
        el("div", { class: "row", style: "margin-bottom:8px" }, [
          el("div", { style: "flex:1;font-weight:500", text: m.name }),
          // Owner only (the server enforces it too). Moves the person to the Tech role and carries everything they've logged with them, instead of deleting them.
          el("button", { class: "ghost", "data-act": "demote", onclick: async () => {
            if (!confirm(`Demote ${m.name} to a tech?\n\nEverything ${m.name} has logged moves with them: upsells, walk-in closes, tips, attendance, and the cars they worked, so their pay stays exactly as it was. Their rates and pay setup carry over. Same PIN.\n\nThey lose manager access right away, and the same PIN then signs them in as a tech.`)) return;
            try {
              const r = await api(`/api/managers/${m.id}/demote-to-employee`, { method: "POST" });
              const mv = r.moved || {};
              const parts = [[mv.upsells, "upsell"], [mv.cars, "car worked", "cars worked"], [mv.walkIns, "walk-in close"], [mv.tips, "tip share"], [mv.attendanceDays, "attendance day"]]
                .filter(([n]) => n > 0).map(([n, one, many]) => `${n} ${n === 1 ? one : (many || one + "s")}`);
              demoteNotice.className = "notice ok";
              demoteNotice.textContent = `${r.name} is now a tech. Moved with them: ${parts.length ? parts.join(", ") : "nothing logged yet, so nothing to move"}.`;
              loadList();
            } catch (err) { demoteNotice.className = "notice err"; demoteNotice.textContent = err.message || "Couldn't make that change."; }
          }, text: "Demote to tech" }),
          el("button", { class: "icon-danger", onclick: async () => { if (!confirm(`Remove ${m.name}?\n\nThey will not be able to log in. They go to Removed people (More > People), and you can bring them back any time with their PIN and history.`)) return; await api(`/api/managers/${m.id}`, { method: "DELETE" }); loadList(); }, text: "Remove" }),
        ]),
        el("div", { style: "display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px" }, [
          el("span", { class: "muted", style: "font-size:11.5px;font-weight:600" , text: "Initials for titles:" }), initialsInput, tagsNote,
        ]),
        el("div", { style: "display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:6px" }, [
          el("span", { class: "muted", style: "font-size:11.5px", text: "Upsell:" }), rate, el("span", { class: "muted", style: "font-size:11.5px", text: "%" }),
          el("span", { class: "muted", style: "font-size:11.5px;margin-left:6px", text: "Walk-in close:" }), walkInRate, el("span", { class: "muted", style: "font-size:11.5px", text: "%" }),
        ]),
        el("div", { style: "display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:6px" }, [
          el("span", { class: "muted", style: "font-size:11.5px", text: "Base pay:" }), payTypeSelect, salaryInput, hourlyInput, carCommissionInput,
        ]),
        el("div", { style: "display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:6px", "data-part": "mgr-extra" }, [
          el("span", { class: "muted", style: "font-size:11.5px" , text: "Extra commission on cars he works:" }), extraRate, el("span", { class: "muted", style: "font-size:11.5px", text: "% of the car's price, on" }), ...dayBtns,
        ]),
        extraNote,
        el("div", { style: "display:flex;gap:8px;align-items:center;flex-wrap:wrap" }, [
          newPinInput,
          el("button", { class: "ghost", onclick: async () => {
            if (!newPinInput.value.trim()) return;
            await api(`/api/managers/${m.id}`, { method: "PATCH", body: JSON.stringify({ pin: newPinInput.value.trim() }) });
            newPinInput.value = ""; resetNotice.textContent = "PIN reset ✓"; resetNotice.style.color = "var(--green)";
            setTimeout(() => { resetNotice.textContent = ""; }, 2500);
          }, text: "Reset PIN" }),
          resetNotice,
        ]),
      ]));
    });
  }

  content.appendChild(el("div", { class: "card" }, [
    el("div", { class: "muted", style: "margin-bottom:10px", text: "ADD MANAGER — they get their own PIN, a Job Status dashboard, search, and their own upsell performance (no shop-wide revenue or other people's commissions). Walk-in close % only pays out once a job is marked both Arrived AND Paid." }),
    el("div", { style: "display:flex;gap:8px;flex-wrap:wrap" }, [nameInput, initialsNewInput, pinInput, rateInput, walkInRateInput,
      el("button", { class: "primary", onclick: async () => {
        try {
          await api("/api/managers", { method: "POST", body: JSON.stringify({ name: nameInput.value, pin: pinInput.value, commissionRate: rateInput.value, walkInCommissionRate: walkInRateInput.value, initials: initialsNewInput.value }) }); initialsNewInput.value = "";
          nameInput.value = ""; pinInput.value = ""; rateInput.value = ""; walkInRateInput.value = "";
          notice.className = "notice ok"; notice.textContent = "Added.";
          loadList();
        } catch (e) { notice.className = "notice err"; notice.textContent = e.message; }
      }, text: "Add" }),
    ]),
    notice,
  ]));
  content.appendChild(demoteNotice);
  content.appendChild(list);
  await loadList();
}

// ---------------- Owner: built-in webhook test tool ----------------
// What GHL sent the shop and what the shop did with it, newest first. If a booking "never showed up", it is either in here (and says what happened to it) or it never reached the shop.
function renderHookLog(content) {
  const box = el("div", { class: "card", "data-part": "hook-log-card" }), list = el("div", { "data-part": "hook-log" });
  const routeName = { booking: "Booking", cancelled: "Cancelled", unconfirmed: "Unconfirmed", deleted: "Deleted" };
  const color = (o) => (/^refused|not applied/.test(o) ? "var(--red)" : /not found|cancelled|deleted|unconfirmed/.test(o) ? "var(--amber)" : "var(--green)");
  const when = (iso) => new Date(iso).toLocaleString("en-US", { timeZone: "America/New_York", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  async function load() {
    list.innerHTML = ""; let r; try { r = await api("/api/owner/hook-log"); } catch (e) { list.appendChild(el("div", { class: "muted", text: e.message })); return; }
    if (!r.entries.length) { list.appendChild(el("div", { class: "muted", style: "font-size:12px", text: "Nothing yet. Every message GHL sends from now on shows up here with what happened to it." })); return; }
    r.entries.forEach((e) => list.appendChild(el("div", { "data-part": "hook-row", style: "padding:8px 0;border-top:1px solid var(--border)" }, [
      el("div", { class: "row", style: "gap:8px;align-items:baseline" }, [el("span", { class: "muted", style: "font-size:11.5px", text: `${when(e.at)} \u00B7 ${routeName[e.route] || e.route}` }), el("b", { style: `font-size:12.5px;color:${color(e.outcome)}`, text: e.outcome + (e.count > 1 ? ` \u00D7${e.count}` : "") })]),
      (e.customer || e.car) ? el("div", { style: "font-size:12.5px;margin-top:2px", text: [e.customer, e.car].filter(Boolean).join(" \u00B7 ") }) : null,
      (e.reason || e.merged) ? el("div", { class: "muted", style: "font-size:11.5px;margin-top:2px", text: [e.reason, e.merged ? "folded into an earlier job for the same car" : ""].filter(Boolean).join(" \u00B7 ") }) : null,
      e.appt ? el("div", { class: "muted", "data-part": "hook-id", style: "font-size:11px;margin-top:2px;word-break:break-all", text: "ID: " + e.appt + (e.apptId && e.apptId !== e.appt ? " \u00B7 appointment: " + e.apptId : "") + (e.contactId ? " \u00B7 contact: " + e.contactId : "") }) : null,       // the ID GHL sent: a cancel only finds a job whose booking carried the SAME ID
    ])));
  }
  box.appendChild(el("div", { class: "muted", style: "margin-bottom:8px", text: "WHAT THE SHOP RECEIVED FROM GHL (LAST 200)" }));
  box.appendChild(el("div", { class: "muted", style: "font-size:12px;margin-bottom:10px", text: "Every booking, cancel, unconfirm and delete GHL sends, and what the shop did with it. Red means it was turned away and is NOT in the tracker. If a booking isn't here at all, it never reached the shop: check the workflow's execution log in GHL." }));
  box.appendChild(el("div", { style: "display:flex;gap:8px;margin-bottom:6px" }, [el("button", { class: "ghost", "data-act": "hook-refresh", text: "Refresh", onclick: load }), el("button", { class: "ghost", "data-act": "hook-clear", text: "Clear", onclick: async () => { await api("/api/owner/hook-log/clear", { method: "POST" }); load(); } })]));
  // "Where did it go?": type a customer, car or id and see everything the shop received, removed, merged or changed for it.
  const q = el("input", { type: "text", placeholder: "Customer, car or appointment id", "data-field": "where-q", style: "flex:1;min-width:0" }), found = el("div", { "data-part": "where-out", style: "margin-bottom:10px" });
  const go = async () => { found.innerHTML = ""; let r; try { r = await api("/api/owner/where-did-it-go?q=" + encodeURIComponent(q.value)); } catch (e) { found.appendChild(el("div", { class: "muted", style: "font-size:12.5px;color:var(--red)", text: e.message })); return; }
    if (!r.entries.length) { found.appendChild(el("div", { class: "muted", style: "font-size:12.5px", text: "Nothing at all for that. If it was booked, the booking never reached the shop." })); return; }
    r.entries.forEach((e) => found.appendChild(el("div", { "data-part": "where-row", style: "padding:6px 0;border-top:1px solid var(--border);font-size:12.5px" }, [el("div", { style: "font-weight:600;color:" + (e.kind === "REMOVED" ? "var(--red)" : "var(--text)"), text: `${e.kind} \u00B7 ${when(e.at)}` }), el("div", { class: "muted", text: e.text })]))); };
  box.appendChild(el("div", { style: "display:flex;gap:8px;margin-bottom:8px" }, [q, el("button", { class: "primary", "data-act": "where-go", text: "Where did it go?", onclick: go })]));
  q.addEventListener("keydown", (ev) => { if (ev.key === "Enter") go(); });
  box.appendChild(found);
  box.appendChild(list); content.appendChild(box); load();
}
// A red warning at the top of the Dashboard when the shop turned GHL messages away in the last 24 hours: those jobs are not in the tracker.
function hookAlertBanner() {
  const box = el("div", { "data-part": "hook-alert" });
  api("/api/owner/hook-alert").then((r) => {
    if (!r || !r.refused) return;
    box.appendChild(el("div", { class: "card", style: "border:1px solid var(--red);margin-bottom:12px" }, [
      el("div", { style: "font-weight:600;color:var(--red)", text: `\u26A0 ${r.refused} message${r.refused === 1 ? "" : "s"} from GHL ${r.refused === 1 ? "was" : "were"} turned away in the last 24 hours` }),
      el("div", { class: "muted", style: "font-size:12.5px;margin:4px 0 8px", text: `Those jobs are NOT in the tracker. Latest: ${r.last.reason}${r.last.customer ? " (" + r.last.customer + ")" : ""}.` }),
      el("button", { class: "ghost", "data-act": "hook-open", text: "See what was turned away", onclick: () => { currentTab = "owner-test"; localStorage.setItem("lastTab", currentTab); render(); } }),
    ]));
  }).catch(() => {});
  return box;
}

async function renderTestTool(content) {
  renderHookLog(content);
  const car = el("input", { placeholder: "Car (e.g. 2023 BMW M3)", value: "2023 BMW M3" });
  const customer = el("input", { placeholder: "Customer name", value: "Test Customer" });
  const phone = el("input", { placeholder: "Customer phone", value: "555-123-4567" });
  const email = el("input", { placeholder: "Customer email", value: "test@example.com" });
  const employeeName = el("input", { placeholder: "Employee name(s) — separate multiple with a comma", value: "" });
  const salesRepName = el("input", { placeholder: "Sales rep name (who closed it)", value: "" });
  const baseService = el("select", {}, [
    el("option", { value: "Window Tint", text: "Window Tint" }),
    el("option", { value: "PPF", text: "PPF" }),
    el("option", { value: "Ceramic Coating", text: "Ceramic Coating" }),
  ]);
  const basePrice = el("input", { type: "number", placeholder: "Base price", value: "899" });
  const notice = el("div", { class: "notice" });

  content.appendChild(el("div", { class: "card", style: "max-width:480px" }, [
    el("div", { class: "muted", style: "margin-bottom:10px", text: "SIMULATE A JOB COMING IN FROM GOHIGHLEVEL — use this to test the whole flow before wiring up the real GHL webhook" }),
    el("div", { class: "field" }, [el("label", { text: "Car" }), car]),
    el("div", { class: "field" }, [el("label", { text: "Customer" }), customer]),
    el("div", { class: "field" }, [el("label", { text: "Phone" }), phone]),
    el("div", { class: "field" }, [el("label", { text: "Email" }), email]),
    el("div", { class: "field" }, [el("label", { text: "Employee name(s)" }), employeeName]),
    el("div", { class: "field" }, [el("label", { text: "Sales rep name" }), salesRepName]),
    el("div", { class: "field" }, [el("label", { text: "Base service" }), baseService]),
    el("div", { class: "field" }, [el("label", { text: "Base price" }), basePrice]),
    el("button", { class: "primary", onclick: async () => {
      try {
        await api("/api/owner/simulate-webhook", { method: "POST", body: JSON.stringify({
          date: new Date().toISOString(), customerName: customer.value, customerPhone: phone.value, customerEmail: email.value, car: car.value,
          employeeName: employeeName.value, salesRepName: salesRepName.value, baseService: baseService.value, basePrice: basePrice.value,
        }) });
        notice.className = "notice ok";
        notice.textContent = "Test job created — check \"All jobs\", \"Job status\", or \"Search\" to see it.";
      } catch (e) { notice.className = "notice err"; notice.textContent = e.message; }
    }, text: "Create test job" }),
    notice,
  ]));

  const cancelJobId = el("input", { placeholder: "Job ID to cancel (copy from All jobs)" });
  const cancelNotice = el("div", { class: "notice" });
  content.appendChild(el("div", { class: "card", style: "max-width:480px" }, [
    el("div", { class: "muted", style: "margin-bottom:10px", text: "SIMULATE A CANCELLATION — test what happens when GHL tells the tracker an appointment got cancelled. This removes the job from all revenue/commission totals but keeps it visible (marked Cancelled) in All Jobs and Search." }),
    el("div", { class: "field" }, [el("label", { text: "Job ID" }), cancelJobId]),
    el("button", { class: "primary", onclick: async () => {
      try {
        await api("/api/owner/simulate-cancel", { method: "POST", body: JSON.stringify({ saleId: cancelJobId.value.trim() }) });
        cancelNotice.className = "notice ok";
        cancelNotice.textContent = "Marked cancelled — check \"All jobs\" to see it, and \"Dashboard\" to confirm the revenue dropped.";
      } catch (e) { cancelNotice.className = "notice err"; cancelNotice.textContent = e.message; }
    }, text: "Cancel this job" }),
    cancelNotice,
  ]));

  const deleteJobId = el("input", { placeholder: "Job ID to delete (copy from All jobs)" });
  const deleteNotice = el("div", { class: "notice" });
  content.appendChild(el("div", { class: "card", style: "max-width:480px" }, [
    el("div", { class: "muted", style: "margin-bottom:10px", text: "SIMULATE A DELETION — test what happens when an appointment gets deleted in GHL, not just marked cancelled. This actually removes the job from the tracker entirely, rather than leaving it visible as Cancelled." }),
    el("div", { class: "field" }, [el("label", { text: "Job ID" }), deleteJobId]),
    el("button", { class: "primary", style: "background:var(--red);color:var(--ink)", onclick: async () => {
      try {
        await api("/api/owner/simulate-delete", { method: "POST", body: JSON.stringify({ saleId: deleteJobId.value.trim() }) });
        deleteNotice.className = "notice ok";
        deleteNotice.textContent = "Deleted — check \"All jobs\": it should be completely gone, not showing as Cancelled.";
      } catch (e) { deleteNotice.className = "notice err"; deleteNotice.textContent = e.message; }
    }, text: "Delete this job" }),
    deleteNotice,
  ]));

  const debugBody = el("div");
  async function loadDebugLog() {
    const log = await api("/api/owner/debug-log");
    debugBody.innerHTML = "";
    if (log.length === 0) { debugBody.appendChild(el("div", { class: "muted", text: "Nothing logged yet." })); return; }
    log.forEach((entry) => {
      const isFailure = !!entry.failedReason;
      const isWarning = !!entry.salesRepMatchFailed;
      const isSuccess = !!entry.matchedSaleId && !isWarning;
      const summary = [];
      if (entry.endpoint) summary.push(`Endpoint: ${entry.endpoint}`);
      if (isSuccess) summary.push(`✓ Matched and updated job ${entry.matchedSaleId}`);
      if (entry.before) summary.push(`Before: ${JSON.stringify(entry.before)}`);
      if (entry.after) summary.push(`After: ${JSON.stringify(entry.after)}`);
      if (isFailure) summary.push(`✗ FAILED: ${entry.failedReason}`);
      if (entry.knownContactIds) summary.push(`Contact IDs currently on file: ${JSON.stringify(entry.knownContactIds)}`);
      if (entry.salesRepMatchFailed) {
        summary.push(`⚠ Sales rep "${entry.salesRepNameReceived}" didn't match anyone registered`);
        summary.push(`Registered sales rep names: ${JSON.stringify(entry.knownSalesRepNames)}`);
      }
      if (entry.contentType) summary.push(`Content-Type: ${entry.contentType}`);
      if (entry.requestUrl) summary.push(`Called: ${entry.requestUrl}`);
      if (entry.responseStatus !== undefined) summary.push(`Response status: ${entry.responseStatus}`);
      if (entry.error) summary.push(`✗ ERROR: ${entry.error}`);
      const rawContent = entry.responseBody !== undefined ? entry.responseBody : entry.body;
      debugBody.appendChild(el("div", { class: "card" }, [
        el("div", { class: "muted", style: "font-size:11px;margin-bottom:6px", text: entry.receivedAt }),
        summary.length ? el("div", { style: `font-size:12px;margin-bottom:8px;font-weight:500;color:${isFailure || entry.error ? "var(--red)" : isWarning ? "var(--amber)" : isSuccess ? "var(--green)" : "var(--sub)"}` },
          summary.map((line) => el("div", { text: line }))) : null,
        el("div", { class: "muted", style: "font-size:10.5px;margin-bottom:4px", text: "Raw content received:" }),
        el("pre", { style: "font-family:monospace;font-size:11.5px;white-space:pre-wrap;word-break:break-all;color:var(--text);margin:0", text: JSON.stringify(rawContent, null, 2) }),
      ]));
    });
  }
  content.appendChild(el("div", { class: "card", style: "max-width:600px" }, [
    el("div", { class: "muted", style: "margin-bottom:10px", text: "GHL API IMPORT — PHASE 1: TEST ONLY. This does not import anything yet. It makes one real call to GHL's API and shows the raw response below, so we can see exactly what your account returns before building the real bulk import. Requires GHL_API_TOKEN and GHL_LOCATION_ID set as environment variables in Railway first." }),
    el("button", { class: "primary", style: "margin-bottom:10px", onclick: async () => {
      try {
        await api("/api/owner/ghl-import-test", { method: "POST" });
        await loadDebugLog();
      } catch (e) { alert(e.message); }
    }, text: "Test 1: Sample opportunities" }),
    el("div", { style: "margin-bottom:10px" }, [
      el("button", { class: "primary", onclick: async () => {
        try { await api("/api/owner/ghl-test-pipelines", { method: "POST" }); await loadDebugLog(); } catch (e) { alert(e.message); }
      }, text: "Test 2: Pipeline stage names" }),
    ]),
    el("div", { class: "muted", style: "font-size:11.5px;margin-bottom:4px", text: "Paste the 'Booked W Deposit' stage ID from Test 2's results:" }),
    (() => {
      const stageIdInput = el("input", { placeholder: "Stage ID", style: "max-width:280px;margin-bottom:10px" });
      return el("div", {}, [
        stageIdInput,
        el("button", { class: "primary", onclick: async () => {
          try { await api("/api/owner/ghl-test-booked-stage", { method: "POST", body: JSON.stringify({ stageId: stageIdInput.value.trim() }) }); await loadDebugLog(); } catch (e) { alert(e.message); }
        }, text: "Test 2b: Real booked jobs only" }),
      ]);
    })(),
    el("div", { class: "muted", style: "font-size:11.5px;margin-bottom:4px;margin-top:10px", text: "Paste a real contact ID from Test 1's results to run these two:" }),
    (() => {
      const contactIdInput = el("input", { placeholder: "Contact ID", style: "max-width:220px;margin-bottom:8px" });
      return el("div", {}, [
        contactIdInput,
        el("div", { style: "display:flex;gap:8px;flex-wrap:wrap" }, [
          el("button", { class: "primary", onclick: async () => {
            try { await api("/api/owner/ghl-test-contact", { method: "POST", body: JSON.stringify({ contactId: contactIdInput.value.trim() }) }); await loadDebugLog(); } catch (e) { alert(e.message); }
          }, text: "Test 3: Contact details (find sales rep)" }),
          el("button", { class: "primary", onclick: async () => {
            try { await api("/api/owner/ghl-test-appointments", { method: "POST", body: JSON.stringify({ contactId: contactIdInput.value.trim() }) }); await loadDebugLog(); } catch (e) { alert(e.message); }
          }, text: "Test 4: Their appointments (find car/date)" }),
        ]),
      ]);
    })(),
    el("div", { class: "muted", style: "font-size:11.5px;margin-bottom:4px;margin-top:10px", text: "Paste that user ID (from assignedUserId) to resolve it to a real name:" }),
    (() => {
      const userIdInput = el("input", { placeholder: "User ID", style: "max-width:220px;margin-bottom:8px" });
      return el("div", {}, [
        userIdInput,
        el("button", { class: "primary", onclick: async () => {
          try { await api("/api/owner/ghl-test-user", { method: "POST", body: JSON.stringify({ userId: userIdInput.value.trim() }) }); await loadDebugLog(); } catch (e) { alert(e.message); }
        }, text: "Test 5: Resolve user ID to name" }),
      ]);
    })(),
  ]));

  const titleSyncResult = el("div", { style: "margin-top:10px" });
  content.appendChild(el("div", { class: "card" }, [
    el("div", { class: "muted", style: "margin-bottom:8px", text: "AUTO TITLE SYNC — runs automatically every 30 minutes on its own, checking every upcoming job (next 3 weeks) directly against GHL and auto-correcting the title if it's changed. Run it manually here to test or check right now." }),
    el("button", { class: "primary", onclick: async () => {
      titleSyncResult.innerHTML = "";
      titleSyncResult.appendChild(el("div", { class: "muted", text: "Running..." }));
      const r = await api("/api/owner/title-sync-now", { method: "POST" });
      titleSyncResult.innerHTML = "";
      if (r.skipped) { titleSyncResult.appendChild(el("div", { class: "muted", text: r.reason })); return; }
      titleSyncResult.appendChild(el("div", { class: "card" }, [
        el("div", { style: "font-size:12.5px", text: `Checked ${r.checked} of ${r.candidateCount} upcoming job(s), corrected ${r.updated} title(s).${r.ambiguous ? ` ${r.ambiguous} couldn't be matched to one specific GHL appointment (for example two cars for the same customer with nothing linking them), so they were left alone. Open the job, tap Edit details, then Compare with GHL.` : ""}` }),
      ]));
    }, text: "Run title sync now" }),
    titleSyncResult,
  ]));

  const importStageId = el("input", { placeholder: "Booked stage ID (from Test 2)", style: "max-width:280px" });
  const importCutoff = el("input", { type: "date" });
  const importResults = el("div", { style: "margin-top:10px" });
  const importStatus = el("div", { class: "muted", style: "font-size:11.5px;margin-top:8px" });

  async function loadImportStatus() {
    const s = await api("/api/owner/ghl-bulk-import-status");
    importStatus.textContent = s.cursorSet
      ? `In progress — ${s.totalImportedSoFar} imported so far. Click "Import this batch" to continue.`
      : s.totalImportedSoFar > 0
        ? `Done — ${s.totalImportedSoFar} total imported. Nothing left to import.`
        : "Not started yet.";
  }

  function renderImportResult(r) {
    importResults.innerHTML = "";
    const lines = [
      `Processed: ${r.processed}`,
      `${r.dryRun ? "Would import" : "Imported"}: ${r.dryRun ? r.preview.length : r.imported}`,
      `Skipped (before cutoff date): ${r.skippedOld}`,
      `Skipped (no appointment found): ${r.skippedNoAppointment}`,
      r.errors.length ? `Errors: ${r.errors.length}` : null,
      r.totalAvailable !== null ? `Total in this stage: ${r.totalAvailable}` : null,
      r.hasMore ? "More batches remain — click again to continue." : "This was the last batch.",
    ].filter(Boolean);
    importResults.appendChild(el("div", { class: "card" }, lines.map((l) => el("div", { style: "font-size:12.5px", text: l }))));
    if (r.dryRun && r.preview.length) {
      r.preview.forEach((p) => {
        importResults.appendChild(el("div", { class: "card", style: "font-size:11.5px" }, [
          el("div", { style: "font-weight:500", text: p.car || "(no title)" }),
          el("div", { class: "muted", text: `${p.customerName} · ${p.date} · $${p.basePrice} · ${p.baseService || "service unknown"}` }),
        ]));
      });
    }
  }

  let autoImportRunning = false;
  const autoImportLog = el("div", { style: "margin-top:10px;max-height:240px;overflow-y:auto" });

  async function runAutoImport(stopBtn, startBtn) {
    autoImportRunning = true;
    stopBtn.style.display = "inline-block";
    startBtn.disabled = true;
    while (autoImportRunning) {
      let r;
      try {
        r = await api("/api/owner/ghl-bulk-import", { method: "POST", body: JSON.stringify({ stageId: importStageId.value.trim(), cutoffDate: importCutoff.value, dryRun: false, batchSize: 15 }) });
      } catch (e) {
        autoImportLog.appendChild(el("div", { style: "color:var(--red);font-size:12px", text: `Error: ${e.message} — stopped.` }));
        break;
      }
      autoImportLog.appendChild(el("div", { style: "font-size:12px", text: `Batch done — imported ${r.imported}, skipped ${r.skippedOld + r.skippedNoAppointment}, total so far: ${r.totalImportedSoFar}${r.totalAvailable ? ` of ~${r.totalAvailable}` : ""}` }));
      autoImportLog.scrollTop = autoImportLog.scrollHeight;
      await loadImportStatus();
      if (!r.hasMore) {
        autoImportLog.appendChild(el("div", { style: "color:var(--green);font-size:12px;font-weight:600", text: "✓ All done — nothing left to import." }));
        break;
      }
      await new Promise((res) => setTimeout(res, 500)); // brief pause between batches, easy on GHL's rate limits
    }
    autoImportRunning = false;
    stopBtn.style.display = "none";
    startBtn.disabled = false;
  }

  content.appendChild(el("div", { class: "card", style: "max-width:600px" }, [
    el("div", { class: "muted", style: "margin-bottom:10px", text: "PHASE 2: REAL IMPORT — imports real jobs from GHL's Booked stage using everything confirmed above. Preview first (nothing saved), then import in small batches. Safe to re-run — matches by opportunity ID, never creates duplicates." }),
    el("div", { class: "field" }, [el("label", { text: "Booked w/ Deposit stage ID" }), importStageId]),
    el("div", { class: "field" }, [el("label", { text: "Only import appointments on/after this date" }), importCutoff]),
    el("div", { style: "display:flex;gap:8px;flex-wrap:wrap;margin-top:8px" }, [
      el("button", { class: "ghost", onclick: async () => {
        try {
          const r = await api("/api/owner/ghl-bulk-import", { method: "POST", body: JSON.stringify({ stageId: importStageId.value.trim(), cutoffDate: importCutoff.value, dryRun: true, batchSize: 15 }) });
          renderImportResult(r);
        } catch (e) { alert(e.message); }
      }, text: "Preview this batch (no changes saved)" }),
      el("button", { class: "primary", onclick: async () => {
        try {
          const r = await api("/api/owner/ghl-bulk-import", { method: "POST", body: JSON.stringify({ stageId: importStageId.value.trim(), cutoffDate: importCutoff.value, dryRun: false, batchSize: 15 }) });
          renderImportResult(r);
          await loadImportStatus();
        } catch (e) { alert(e.message); }
      }, text: "Import this batch for real" }),
      el("button", { class: "icon-danger", onclick: async () => {
        if (!confirm("Reset the import progress cursor? You'll start over from the beginning of the Booked stage next time.")) return;
        await api("/api/owner/ghl-bulk-import-reset", { method: "POST" });
        await loadImportStatus();
      }, text: "Reset progress" }),
    ]),
    (() => {
      const startBtn = el("button", { class: "primary", style: "margin-top:8px;background:var(--green)" });
      const stopBtn = el("button", { class: "icon-danger", style: "margin-top:8px;margin-left:8px;display:none" });
      startBtn.textContent = "Auto-import everything remaining (keep this tab open)";
      startBtn.onclick = () => runAutoImport(stopBtn, startBtn);
      stopBtn.textContent = "Stop";
      stopBtn.onclick = () => { autoImportRunning = false; };
      return el("div", {}, [startBtn, stopBtn]);
    })(),
    importStatus,
    autoImportLog,
    importResults,
    (() => {
      const dedupeResult = el("div", { style: "margin-top:10px" });
      const dedupeBtn = el("button", { class: "ghost", text: "Preview one-click cleanup", onclick: async () => {
        const r = await api("/api/owner/dedupe-contacts", { method: "POST", body: JSON.stringify({ dryRun: true }) });
        dedupeResult.innerHTML = "";
        if (r.groupsAffected === 0) { dedupeResult.appendChild(el("div", { class: "muted", text: "Nothing to clean up." })); return; }
        dedupeResult.appendChild(el("div", { class: "card" }, [
          el("div", { style: "font-size:12.5px;margin-bottom:6px", text: `Would keep ${r.groupsAffected} job(s) (the most recent per customer) and delete ${r.totalRemoved} older duplicate(s). Check the times below before confirming.` }),
          el("button", { class: "primary", style: "background:var(--red)", onclick: async () => {
            if (!confirm(`This deletes ${r.totalRemoved} job(s) permanently, keeping only the most recent per customer. Continue?`)) return;
            const real = await api("/api/owner/dedupe-contacts", { method: "POST", body: JSON.stringify({ dryRun: false }) });
            dedupeResult.innerHTML = "";
            dedupeResult.appendChild(el("div", { class: "card", style: "color:var(--green)", text: `Done — removed ${real.totalRemoved} duplicate(s).` }));
          }, text: `Confirm — delete ${r.totalRemoved} older duplicates now` }),
        ]));
        r.plan.forEach((p) => {
          dedupeResult.appendChild(el("div", { class: "card", style: "font-size:11.5px" }, [
            el("div", { style: "color:var(--green);margin-bottom:3px", text: `✓ Keeping: ${p.keep.car || "(no car)"} — ${p.keep.customerName} — ${formatDateTime(p.keep.date)}` }),
            ...p.remove.map((rm) => el("div", { class: "muted", style: "margin-left:12px", text: `✕ Deleting: ${rm.car || "(no car)"} — ${formatDateTime(rm.date)}` })),
          ]));
        });
      } });
      return el("div", { style: "margin-bottom:10px" }, [
        el("div", { class: "muted", style: "font-size:11.5px;margin-bottom:6px", text: "ONE-CLICK CLEANUP — keeps whichever job has the most recent date per customer, deletes the rest. Preview first, no per-group review needed." }),
        dedupeBtn, dedupeResult,
      ]);
    })(),
    (() => {
      const diagResult = el("div", { style: "margin-top:10px" });
      async function runDiag() {
        const d = await api("/api/owner/import-diagnostic");
        diagResult.innerHTML = "";
        diagResult.appendChild(el("div", { class: "card" }, [
          el("div", { style: "font-size:12.5px", text: `Total jobs in database: ${d.totalSalesInDatabase}` }),
          el("div", { style: "font-size:12.5px", text: `Unique GHL opportunity IDs: ${d.uniqueOpportunityIds}` }),
          el("div", { style: `font-size:12.5px;font-weight:600;color:${d.duplicateOpportunityIds > 0 ? "var(--red)" : "var(--green)"}`, text: d.duplicateOpportunityIds > 0 ? `⚠ ${d.duplicateOpportunityIds} exact duplicate(s) found` : "✓ No exact duplicates (same opportunity ID)" }),
          el("div", { style: `font-size:12.5px;font-weight:600;color:${d.contactsWithMultipleJobs > 0 ? "var(--amber)" : "var(--green)"}`, text: d.contactsWithMultipleJobs > 0 ? `⚠ ${d.contactsWithMultipleJobs} customer(s) with multiple separate jobs — review below, or use one-click cleanup above` : "✓ No customers with multiple jobs" }),
          el("div", { style: `font-size:12.5px;font-weight:600;color:${d.nameOnlyDuplicateGroups > 0 ? "var(--amber)" : "var(--green)"}`, text: d.nameOnlyDuplicateGroups > 0 ? `⚠ ${d.nameOnlyDuplicateGroups} customer(s) with the same name on multiple jobs, any date — could be a reschedule that moved days, could be a genuine repeat customer, check below` : "✓ No same-name jobs on different dates" }),
        ]));
        (d.contactDuplicates || []).forEach((group) => {
          diagResult.appendChild(el("div", { class: "card" }, [
            el("div", { class: "muted", style: "font-size:11px;margin-bottom:6px", text: `Same customer, ${group.count} jobs that could be one booking (same car, or not enough in the title to tell). Check before deleting:` }),
            group.jobs.length === 2 ? el("button", { class: "primary", "data-act": "merge-pair", style: "margin:2px 0 8px;font-size:13px;padding:8px 14px", text: "Same appointment: merge into one", onclick: async () => { const [e, l] = group.jobs.slice().sort((x, y) => (x.date < y.date ? -1 : 1)); if (!confirm(`Merge these two into ONE job? It keeps the original close time and credits, and takes the later date and title (${formatDateTime(l.date)}).`)) return; try { await api("/api/manager/jobs/merge", { method: "POST", body: JSON.stringify({ liveId: l.id, earlierId: e.id }) }); runDiag(); } catch (err) { alert(err.message || "Couldn't merge those."); } } }) : null,
            ...group.jobs.map((j) => el("div", { class: "row", style: "margin-bottom:4px" }, [
              el("div", { style: "font-size:12px" }, [
                el("div", { text: j.car || "(no car)" }),
                el("div", { class: "muted", style: "font-size:10.5px", text: `${j.customerName} · ${formatDateTime(j.date)} · $${j.basePrice} · opp: ${j.ghlOpportunityId}` }),
              ]),
              el("button", { class: "icon-danger", onclick: async () => { await api(`/api/sales/${j.id}`, { method: "DELETE" }); runDiag(); }, text: "Delete this one" }),
            ])),
          ]));
        });
        (d.nameOnlyDuplicates || []).forEach((group) => {
          diagResult.appendChild(el("div", { class: "card", style: "border-color:var(--amber)" }, [
            el("div", { class: "muted", style: "font-size:11px;margin-bottom:6px", text: `"${group.customerName}" appears ${group.count} times — these could be one booking (same car, or not enough in the title to tell). Check before deleting:` }),
            group.jobs.length === 2 ? el("button", { class: "primary", "data-act": "merge-pair", style: "margin:2px 0 8px;font-size:13px;padding:8px 14px", text: "Same appointment: merge into one", onclick: async () => { const [e, l] = group.jobs.slice().sort((x, y) => (x.date < y.date ? -1 : 1)); if (!confirm(`Merge these two into ONE job? It keeps the original close time and credits, and takes the later date and title (${formatDateTime(l.date)}).`)) return; try { await api("/api/manager/jobs/merge", { method: "POST", body: JSON.stringify({ liveId: l.id, earlierId: e.id }) }); runDiag(); } catch (err) { alert(err.message || "Couldn't merge those."); } } }) : null,
            ...group.jobs.map((j) => el("div", { class: "row", style: "margin-bottom:4px" }, [
              el("div", { style: "font-size:12px" }, [
                el("div", { text: j.car || "(no car)" }),
                el("div", { class: "muted", style: "font-size:10.5px", text: `${formatDateTime(j.date)} · $${j.basePrice} · opp: ${j.ghlOpportunityId || "none"}` }),
              ]),
              el("button", { class: "icon-danger", onclick: async () => { await api(`/api/sales/${j.id}`, { method: "DELETE" }); runDiag(); }, text: "Delete this one" }),
            ])),
          ]));
        });
      }
      const diagBtn = el("button", { class: "ghost", text: "Check for duplicate jobs (manual review)", onclick: runDiag });
      return el("div", {}, [diagBtn, diagResult]);
    })(),
  ]));
  await loadImportStatus();
  content.appendChild(el("div", { class: "card", style: "max-width:600px" }, [
    el("div", { class: "muted", style: "margin-bottom:10px", text: "WEBHOOK DEBUG LOG — point any GHL webhook action at the URL below to see exactly what GHL actually sends, raw. Useful for checking whether an event (like a deleted appointment) secretly fires something we haven't mapped yet." }),
    el("div", { class: "mono", style: "font-size:11.5px;color:var(--cyan);margin-bottom:12px;word-break:break-all", text: `${window.location.origin}/api/webhook/ghl/debug?secret=YOUR_WEBHOOK_SECRET` }),
    el("div", { style: "display:flex;gap:8px;margin-bottom:12px" }, [
      el("button", { class: "ghost", onclick: loadDebugLog, text: "Refresh log" }),
      el("button", { class: "ghost", onclick: async () => { await api("/api/owner/debug-log/clear", { method: "POST" }); loadDebugLog(); }, text: "Clear log" }),
    ]),
  ]));
  content.appendChild(debugBody);
  await loadDebugLog();
}

boot();

// TEST SITE: a red bar on every screen so nobody mistakes it for the real tracker.
(function testSiteBanner() {
  fetch("/api/version").then((r) => r.json()).then((v) => {
    if (!v || !v.staging) return;
    const b = document.createElement("div"); b.textContent = "TEST SITE \u00B7 fake data \u00B7 not the real tracker";
    b.style.cssText = "position:fixed;top:0;left:0;right:0;z-index:99999;background:#c62828;color:#fff;font:700 12px sans-serif;text-align:center;padding:3px 0;letter-spacing:.04em;pointer-events:none";
    document.body.appendChild(b); document.body.style.paddingTop = "20px"; document.title = "TEST - " + document.title;
  }).catch(() => {});
})();
