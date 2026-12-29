require("dotenv").config();
const express = require("express");
const cookieParser = require("cookie-parser");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const multer = require("multer");

const DATA_DIR = process.env.DATA_DIR || __dirname;
const DB_PATH = path.join(DATA_DIR, "data.json");
const PHOTOS_DIR = path.join(DATA_DIR, "photos");
if (!fs.existsSync(PHOTOS_DIR)) fs.mkdirSync(PHOTOS_DIR, { recursive: true });
const PORT = process.env.PORT || 3000;
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET || "change-me";
// Release label shown on screen so a half-updated deploy (one file replaced, not the other)
// is obvious at a glance instead of just looking "broken". Bump this with each release.
// TEST SITE switch (set STAGING=1 only on the test deployment). It can never reach the outside world: GHL, GitHub backups and
// anything that texts a customer are blocked at the lowest level, even if someone pastes a real key into the test site by mistake.
const STAGING = process.env.STAGING === "1";
if (STAGING) {
  const realFetch = globalThis.fetch;
  globalThis.fetch = (u, o) => /leadconnector|highlevel|msgsndr|gohighlevel|github|hooks\./i.test(String((u && u.url) || u)) ? Promise.reject(new Error("Blocked: this is the TEST site, it never talks to GHL, GitHub or customers.")) : realFetch(u, o);
}
const BUILD = "2026-12-29-clover4";
const { vehicleForTech } = require("./techview");
// The car a tech sees: the manager's correction if there is one, otherwise the year/make/model read from the title. Never the title itself (it carries the service and the price).
const techCarOf = (db, s) => String(s.techCar || "").trim() || vehicleForTech(s.car, (db.salesReps || []).map((r) => r.initials).filter(Boolean)) || "Car not named yet";
// Which column a car goes in on the tech schedule: "ceramic", "tint" or "other" (PPF, or a booking whose service isn't known). Only this label leaves the server, never the service text or the price.
const techLineOf = (s) => { const a = serviceLine(s.baseService); if (a === "ceramic" || a === "tint") return a; const t = String(s.car || "").toLowerCase(); if (/ceramic|coating|\bcoat\b/.test(t)) return "ceramic"; if (/tint/.test(t)) return "tint"; return "other"; };
function techJobView(full, s, db, myId) {
  const mine = (s.upsells || []).filter((u) => u.employeeId === myId);
  return { id: full.id, date: full.date, vehicle: techCarOf(db, s), line: techLineOf(s), status: full.status, isMine: saleEmployeeIds(s).includes(myId), customerName: full.customerName, customerPhone: full.customerPhone,
    employeeNames: full.employeeNames, managerHelperNames: full.managerHelperNames, upsellCount: (s.upsells || []).length, myUpsells: mine.map((u) => ({ id: u.id, name: u.name })), photos: full.photos, notes: full.notes, myTips: full.myTips };
}
// Separate from WEBHOOK_SECRET - protects the read/write endpoints the combined sales rep
// tracker app uses to pull stats and push Cleanup fixes. Never used by GHL at all.
const CROSS_LOCATION_SECRET = process.env.CROSS_LOCATION_SECRET || "change-me-cross-location";

const SESSION_SECRET = process.env.SESSION_SECRET || "change-me-too";
// This same codebase runs as multiple separate deployments, one per shop location — this
// is the one thing that should differ between them without touching any code. Defaults to
// West Berlin so the existing NJ deployment keeps working exactly as-is if this is never set.
const SHOP_LOCATION_LABEL = process.env.SHOP_LOCATION_LABEL || "West Berlin, NJ";

// ---------- tiny JSON "database" ----------
function loadDB() {
  if (!fs.existsSync(DB_PATH)) {
    const fresh = { employees: [], managers: [], salesReps: [], sales: [], attendance: [], auditLog: [], cashEntries: [], calendarServiceMap: {}, ownerPinHash: null };
    fs.writeFileSync(DB_PATH, JSON.stringify(fresh, null, 2));
    return fresh;
  }
  const db = JSON.parse(fs.readFileSync(DB_PATH, "utf8"));
  if (!db.managers) db.managers = [];
  if (!db.salesReps) db.salesReps = [];
  if (!db.attendance) db.attendance = [];
  if (!db.auditLog) db.auditLog = [];
  if (!db.cashEntries) db.cashEntries = [];
  if (!db.calendarServiceMap) db.calendarServiceMap = {};
  if (!db.tips) db.tips = [];
  if (!db.removedTips) db.removedTips = [];
  if (!db.textSettings) db.textSettings = { enabled: false, webhookUrl: "", fallbackPhone: "" };
  if (!db.textLog) db.textLog = [];
  return db;
}
// Who currently holds each role. A login cookie names a role and a person, and lasts a year, so on its own it would keep working for someone who has
// since been removed or moved to another role. Every request checks the person is still in that role. Kept in memory and refreshed on every save,
// so it costs nothing per request, and re-read from the file if a cookie names someone it hasn't seen (e.g. after a backup restore).
let rolePeople = null;
function refreshRolePeople(db) {
  rolePeople = { manager: new Set((db.managers || []).map((x) => x.id)), employee: new Set((db.employees || []).map((x) => x.id)), sales: new Set((db.salesReps || []).map((x) => x.id)) };
}
// Live updates: every open screen of this shop keeps one quiet connection to /api/live. When the saved data actually changes (anyone's tap, a new booking, a sync), the
// server says so after a short pause and each screen re-reads itself. Nothing is sent but a counter; the screens fetch their own data as usual.
let dataRev = 0, lastDbHash = "", liveTimer = null, liveOff = false;
const liveClients = new Set();
function noteDbChange(json, quiet) {
  const h = crypto.createHash("md5").update(json).digest("hex");
  if (h === lastDbHash) return;
  lastDbHash = h;
  if (quiet || liveOff) return;                                        // background bookkeeping (the GHL value sync) changes nothing a screen shows, so it doesn't wake every open screen
  dataRev++;
  if (liveTimer) return;
  liveTimer = setTimeout(() => { liveTimer = null; for (const r of liveClients) { try { r.write(`data: ${dataRev}\n\n`); } catch (e) {} } }, 2000);
}
function saveDB(db, quiet) {
  const tmp = DB_PATH + ".tmp";
  const json = JSON.stringify(db);                          // compact (about a third smaller and faster to write), and written whole before it replaces the real file
  fs.writeFileSync(tmp, json);
  fs.renameSync(tmp, DB_PATH);
  refreshRolePeople(db);
  noteDbChange(json, quiet);
}
function hash(pin) {
  return crypto.createHash("sha256").update(String(pin)).digest("hex");
}
function newId() {
  return crypto.randomBytes(8).toString("hex");
}
// Records who changed a price, service, or sales rep assignment, and when — the actual
// answer to "who changed this and why does the number look different now."
const AUDIT_KEEP = 8000;           // how many edits Edit History keeps (the newest ones). It used to be 1,000, which with the automatic entries could be only a few days.
function auditActor(db, req) {
  let actor = "Unknown";
  if (req.auth.label) actor = req.auth.label; // e.g. changes made from the combined rep tracker say so
  else if (req.auth.role === "owner") actor = "Owner";
  else if (req.auth.role === "manager") {
    const mgr = (db.managers || []).find((m) => m.id === req.auth.id);
    actor = `${mgr ? mgr.name : "Removed manager"} (manager)`;
  }
  return actor;
}
function logAudit(db, req, sale, field, oldValue, newValue) {
  if (oldValue === newValue) return; // no real change, nothing to log
  if (!db.auditLog) db.auditLog = [];
  const actor = auditActor(db, req);
  db.auditLog.unshift({
    id: newId(), timestamp: new Date().toISOString(), actor,
    saleId: sale.id, car: sale.car, field, oldValue: oldValue === undefined ? null : oldValue, newValue,
  });
  db.auditLog = db.auditLog.slice(0, AUDIT_KEEP); // cap size so this can't grow forever
}
// A permanent safeguard, not a separate tool to remember to run — this flags every sale
// that shares a real customer with another active sale, right where commission actually
// gets calculated. Matches by contactId when both have one (strongest signal); falls back
// to same customer name + same calendar day when contactId is missing.
function findDuplicateSaleIds(sales) {
  const flagged = new Set();
  const normalize = (s) => String(s || "").trim().toLowerCase();
  const byContact = {};
  const byNameDay = {};
  sales.forEach((s) => {
    if (s.contactId) (byContact[s.contactId] = byContact[s.contactId] || []).push(s);
    else if (s.customerName && s.date) {
      const key = `${s.customerName.trim().toLowerCase()}|${s.date.slice(0, 10)}`;
      (byNameDay[key] = byNameDay[key] || []).push(s);
    }
  });
  // Grouping by customer alone isn't safe — the same person can genuinely book more than
  // one car. Within each customer's group, only flag the ones that ALSO share the same
  // car/title text as an actual duplicate; a second, different car is a real separate job.
  function flagRealDuplicatesWithin(group) {
    // The same customer, the same title AND the same appointment time. A second appointment at a different time
    // (a second car, with an identical title) is a real separate job, not a duplicate.
    const byCar = {};
    group.forEach((s) => { const k = `${normalize(s.car)}|${String(s.date || "").slice(0, 16)}`; (byCar[k] = byCar[k] || []).push(s); });
    Object.values(byCar).forEach((carGroup) => { if (carGroup.length > 1) carGroup.forEach((s) => flagged.add(s.id)); });
  }
  Object.values(byContact).forEach(flagRealDuplicatesWithin);
  Object.values(byNameDay).forEach(flagRealDuplicatesWithin);
  return flagged;
}
function monthKey(dateStr) {
  return (dateStr || "").slice(0, 7);
}
// Business hours: Mon–Sat, 8am–6pm, Eastern time — regardless of what timezone the server
// itself runs in. This decides which of a sales rep's two commission rates applies, based
// on the moment the deal actually closed (opportunity hit Booked w/ Deposit), not the
// scheduled appointment time. Sundays are ALWAYS after-hours, all day, regardless of time.
function isDuringBusinessHours(isoString) {
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return true; // safest default if something's malformed — don't silently overpay
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York", hour: "numeric", hour12: false, weekday: "short",
  }).formatToParts(d);
  const weekday = (parts.find((p) => p.type === "weekday") || {}).value;
  let hour = parseInt((parts.find((p) => p.type === "hour") || {}).value, 10);
  if (hour === 24) hour = 0; // some ICU builds report midnight as "24" instead of "00"
  const openDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]; // closed Sunday
  return openDays.includes(weekday) && hour >= 8 && hour < 18;
}

// True start/end of a calendar day in Eastern time, converted to the correct UTC instant.
// Every period boundary in this app needs this — using UTC midnight instead (the old way)
// meant "end of day" was actually landing around 8pm Eastern, silently excluding anything
// that happened later that same real day.
function startOfDayEastern(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return easternWallClockToUTC(y, m - 1, d, 0, 0, 0).toISOString();
}
function endOfDayEastern(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const nextDayMidnight = easternWallClockToUTC(y, m - 1, d + 1, 0, 0, 0);
  return new Date(nextDayMidnight.getTime() - 1).toISOString();
}

function dateRangeFor(query) {
  const period = query.period || "month";
  const ref = query.date ? new Date(query.date) : new Date();
  let start, end;
  if (period === "custom") {
    // A genuinely arbitrary owner-picked range - any start date through any end date,
    // inclusive of both, same Eastern-day boundaries as every other period here.
    const startDateStr = query.startDate || new Date().toISOString().slice(0, 10);
    const endDateStr = query.endDate || startDateStr;
    start = startOfDayEastern(startDateStr);
    end = endOfDayEastern(endDateStr);
  } else if (period === "day") {
    const d = query.date || new Date().toISOString().slice(0, 10);
    start = startOfDayEastern(d);
    end = endOfDayEastern(d);
  } else if (period === "week") {
    const day = ref.getUTCDay(); // 0=Sun
    const monday = new Date(ref);
    monday.setUTCDate(ref.getUTCDate() - ((day + 6) % 7));
    const mondayStr = monday.toISOString().slice(0, 10);
    const sunday = new Date(monday);
    sunday.setUTCDate(monday.getUTCDate() + 6);
    const sundayStr = sunday.toISOString().slice(0, 10);
    start = startOfDayEastern(mondayStr);
    end = endOfDayEastern(sundayStr);
  } else if (period === "payperiod") {
    // Real payroll schedule: a true 14-calendar-day span, non-overlapping with adjacent
    // periods — e.g. Aug 26 through Sept 8 when Sept 8 is the payroll-processing date you
    // pick, with the very next period picking up Sept 9, not re-claiming Sept 8.
    const endDateStr = query.date || new Date().toISOString().slice(0, 10);
    const endRef = new Date(endDateStr + "T12:00:00Z"); // noon avoids any day-boundary ambiguity
    const startRef = new Date(endRef);
    startRef.setUTCDate(startRef.getUTCDate() - 13);
    start = startOfDayEastern(startRef.toISOString().slice(0, 10));
    end = endOfDayEastern(endDateStr);
  } else if (period === "year") {
    const y = query.date ? query.date.slice(0, 4) : String(ref.getUTCFullYear());
    start = startOfDayEastern(`${y}-01-01`);
    end = endOfDayEastern(`${y}-12-31`);
  } else {
    // month
    const m = query.month || new Date().toISOString().slice(0, 7);
    const [y, mo] = m.split("-").map(Number);
    const lastDay = new Date(y, mo, 0).getDate();
    start = startOfDayEastern(`${m}-01`);
    end = endOfDayEastern(`${m}-${String(lastDay).padStart(2, "0")}`);
  }
  return { start, end };
}
function inRange(dateStr, start, end) {
  if (!dateStr) return false;
  return dateStr >= start && dateStr <= end;
}
function saleUpsellTotal(sale) {
  return (sale.upsells || []).reduce((a, u) => a + (parseFloat(u.price) || 0), 0);
}
const { parseTitlePricing, titleMentionsAmount } = require("./pricing");
const { titleSaysReschedule, titleSaysRedo } = require("./titlewords");
function saleTotal(sale) {
  return (parseFloat(sale.basePrice) || 0) + saleUpsellTotal(sale);
}
// The deposit typed at the end of the title ("$644-$50" means $50 was already paid), and what is still owed after it.
// Only the deposit is subtracted: a customer who paid $50 down online only hands over the rest at pickup.
function depositOf(sale) { return Math.max(0, parseFloat(sale.titleDeposit) || 0); }
function balanceDueOf(sale) { return Math.max(0, Math.round((saleTotal(sale) - depositOf(sale)) * 100) / 100); }
// The price is typed into the appointment title far more reliably than GHL's opportunity value gets updated, so when the
// title has one, it is the job's price. The order is: a price someone typed in here by hand (never overwritten) > the price
// in the title > GHL's opportunity value (kept on record as ghlValue so a disagreement is visible).
// A job that is already paid or completed keeps its price, since that's history that payroll and revenue already rest on.
// The price in a title is the BASE price. Upsells are recorded on the job separately and added on top, so if someone types the TOTAL into the title (the base plus an upsell that is also recorded on the job), using it as the
// base price would count that upsell twice. A title that equals base + upsells exactly is therefore left alone: the base price stays the base price.
function titleIsTotalWithUpsells(sale, titleTotal) {
  const up = saleUpsellTotal(sale), base = parseFloat(sale.basePrice) || 0;
  return up > 0 && Math.abs(titleTotal - (base + up)) < 0.5 && Math.abs(titleTotal - base) >= 0.5;
}
function applyTitlePricing(db, sale, opts = {}) {
  const tp = parseTitlePricing(sale.car);
  if ((tp ? tp.total : null) !== (sale.titlePrice == null ? null : sale.titlePrice)) sale.priceMismatchDismissed = false; // a new price in the title is worth another look
  { const lg = sale.titleLog || (sale.titleLog = []); if (sale.car && (!lg.length || lg[lg.length - 1].t !== sale.car)) { lg.push({ t: sale.car, at: new Date().toISOString() }); if (lg.length > 4) lg.shift(); } }      // the last few titles this job has had, for "why is the price missing"
  sale.titlePrice = tp ? tp.total : null;
  sale.titleDeposit = tp ? tp.deposit : null;
  sale.siblingPriced = tp ? false : hasPricedSibling(db, sale, opts.sibIndex);       // is the price carried by another job of this customer's for the same car? (see unpricedByTitle)
  if (!tp) {
    // No price in the title. For a booking that came from GHL that means $0: GHL's opportunity value is kept on record (ghlValue) but is not used as the price.
    // Only when a live GHL event asks for it (zeroWhenUnpriced), only for a job that is still open, and never over a price someone typed in or a finished job.
    if (!opts.zeroWhenUnpriced || !sale.ghlOpportunityId || sale.priceLocked || sale.isRedo || isFinishedJob(sale)) return false;
    const wasPrice = parseFloat(sale.basePrice) || 0;
    sale.priceSource = "none";
    if (wasPrice <= 0) return false;
    sale.basePrice = 0;
    if (!opts.silent) {
      if (!db.auditLog) db.auditLog = [];
      db.auditLog.unshift({ id: newId(), timestamp: new Date().toISOString(), actor: opts.actor || "Auto (no price in the title)", saleId: sale.id, car: sale.car, field: opts.actor ? "Base price (from the title)" : "Base price", oldValue: wasPrice, newValue: 0 });
      db.auditLog = db.auditLog.slice(0, AUDIT_KEEP);
    }
    return true;
  }
  const missing = !((parseFloat(sale.basePrice) || 0) > 0);
  if (!opts.force) {
    if (sale.priceLocked) return false;
    if (sale.status === "cancelled") return false;
    // A price that's already there on a paid, completed or no-show job is history and stays. A price that is MISSING isn't
    // history, it's a gap (the opportunity value was never filled in), so it is filled whatever state the job is in. This is
    // what keeps those jobs out of Cleanup.
    if (!missing) {
      if ((sale.paid || sale.completed) && !opts.allowClosed) return false;
      if (sale.status === "no_show") return false;
    }
  }
  if (!opts.force && titleIsTotalWithUpsells(sale, tp.total)) return false;                       // the title is the total with the upsell(s): the base price stays as it is
  const prior = opts.priorPrice !== undefined ? opts.priorPrice : parseFloat(sale.basePrice) || 0;
  sale.priceSource = "title";
  if (Math.abs((parseFloat(sale.basePrice) || 0) - tp.total) >= 0.005) sale.basePrice = tp.total;
  if (!opts.silent && Math.abs(prior - sale.basePrice) >= 0.005) {
    if (!db.auditLog) db.auditLog = [];
    db.auditLog.unshift({ id: newId(), timestamp: new Date().toISOString(), actor: opts.actor || "Auto (price from the title)", saleId: sale.id, car: sale.car, field: opts.actor ? "Base price (from the title)" : "Base price", oldValue: prior, newValue: sale.basePrice });
    db.auditLog = db.auditLog.slice(0, AUDIT_KEEP);
  }
  return Math.abs(prior - sale.basePrice) >= 0.005;
}
// ---- REDO jobs ----
// A title that says "redo" means the work is being done again at no charge. Such a job is flagged automatically and is FREE (price $0, whatever GHL's
// opportunity value says) UNLESS the title carries a priced extra service ("... REDO + sunstrip $50"), a price was typed in by hand, or an upsell was
// added: then it's an ordinary paid job and everything works as usual. A free redo never needs a payment, so it is left out of Unpaid Arrivals and
// Cleanup, it isn't counted as a new close, and it still appears on Job Status.
// A job that has already been paid is never zeroed: real money is on it.
function redoFree(s) { return (!!s.isRedo || unpricedByTitle(s)) && saleTotal(s) <= 0; }
// A booking from GHL whose title has no price is $0 by design (for example the tint that is added to a ceramic coating job is booked as its own
// appointment, and the price lives on the coating job). It is not a separate sale, so it is treated like a free redo: it needs no payment, isn't counted
// as a new close and doesn't clutter Cleanup. A job someone added by hand, or whose price was typed in, is never "unpriced".
// ...but ONLY when the price really lives on another job: the same customer has a priced job for the same car close by (the coating the tint was added to). A booking whose title simply has no readable price, with nothing like that beside it,
// is NOT hidden: it is a sale that is missing its price, so it still shows as a close for the rep, still appears in Cleanup as "price needed", and is still caught by an arrival with no price. (Before, any title the reader could not read made the
// job vanish from the rep's closes and from Cleanup without a word.) s.siblingPriced is worked out whenever the title rules run, and again by the periodic sweep.
function unpricedByTitle(s) { return !!s.ghlOpportunityId && !s.priceLocked && !s.isRedo && s.titlePrice == null && s.siblingPriced === true; }
function hasPricedSibling(db, sale, idx) {
  const k = customerKeyOf(sale); if (!k || !sale.date) return false;
  const list = (idx || customerIndex(db))[k] || [], at = Date.parse(sale.date);
  return list.some((e) => e.id !== sale.id && e.status !== "cancelled" && !e.isRedo && ((parseFloat(e.basePrice) || 0) > 0 || e.titlePrice != null) && !carsDiffer(e.car, sale.car) && Math.abs(Date.parse(e.date) - at) <= 60 * 86400000);
}
const isFinishedJob = (s) => !!s.paid || !!s.completed || s.status === "arrived" || s.status === "no_show" || s.status === "cancelled";
const redoCalendarSet = (db) => new Set((db.redoCalendarIds || []).map(String));
function applyRedoRules(db, sale, opts = {}) {
  let changed = false;
  const log = (field, oldValue, newValue, actor) => {
    if (opts.silent) return;
    if (!db.auditLog) db.auditLog = [];
    db.auditLog.unshift({ id: newId(), timestamp: new Date().toISOString(), actor, saleId: sale.id, car: sale.car, field, oldValue, newValue });
    db.auditLog = db.auditLog.slice(0, AUDIT_KEEP);
  };
  const onRedoCalendar = !!sale.calendarId && redoCalendarSet(db).has(String(sale.calendarId));
  if (!sale.isRedo && !sale.redoDismissed && onRedoCalendar) {
    sale.isRedo = true; sale.redoAuto = true; sale.redoByCalendar = true; changed = true;
    log("Redo (no charge)", false, true, "Auto (booked on the Redo calendar)");
  }
  if (sale.isRedo && onRedoCalendar && !sale.redoByCalendar) { sale.redoByCalendar = true; changed = true; }
  if (!sale.isRedo && !sale.redoDismissed && titleSaysRedo(sale.car)) {
    sale.isRedo = true; sale.redoAuto = true; changed = true;
    log("Redo (no charge)", false, true, "Auto (title says redo)");
  }
  if (!sale.isRedo) return changed;
  const priced = !!parseTitlePricing(sale.car);
  const was = parseFloat(sale.basePrice) || 0;
  const mayZero = opts.force ? !sale.paid : (!sale.paid && !sale.completed);   // a quiet background pass never rewrites a finished job
  if ((!priced || sale.redoByCalendar) && !sale.priceLocked && was > 0 && mayZero) {   // on the Redo calendar it is free even if the copied title still carries the old price
    sale.basePrice = 0; sale.priceSource = "redo"; changed = true;
    log("Base price", was, 0, "Auto (redo, no charge)");
  }
  return changed;
}
// Every place a title arrives or changes runs the price rules and then the redo rules.
function applyTitleRules(db, sale, opts = {}) {
  const priceChanged = applyTitlePricing(db, sale, opts);
  const redoChanged = applyRedoRules(db, sale, opts);
  return priceChanged || redoChanged;
}
function backfillTitlePricing(db) {
  let changed = 0;
  db.sales.forEach((sale) => { if (applyTitleRules(db, sale)) changed += 1; });
  return changed;
}
function money2(n) {
  return (Math.round((n || 0) * 100) / 100).toFixed(2);
}
// A cancelled job should never count toward revenue, commission, or "cars serviced" —
// but it should still be VISIBLE everywhere (All jobs, Job status, Search) so nobody
// wonders where it went. This is the one shared filter that keeps that rule consistent.
function excludingCancelled(sales) {
  return sales.filter((s) => s.status !== "cancelled");
}
// A job dated before the owner's chosen revenue-tracking start date is excluded from
// every revenue/commission total, everywhere — but its real price is never touched, and
// it still shows up completely normally in All Jobs, Search, and the schedule.
function afterRevenueStart(sale, db) {
  if (!db.revenueStartDate) return true;
  return (sale.date || "") >= db.revenueStartDate;
}
// The one combined filter used everywhere a dollar total gets calculated.
function revenueEligible(sales, db) {
  return excludingCancelled(sales).filter((s) => afterRevenueStart(s, db));
}

// Converts a wall-clock date/time that's known to represent Eastern time into the correct
// real UTC instant — accounting for daylight saving automatically, without any external
// timezone library.
function easternWallClockToUTC(y, mo, d, h, mi, s) {
  const guessUTC = Date.UTC(y, mo, d, h, mi, s);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York", hour12: false,
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(new Date(guessUTC));
  const map = {};
  parts.forEach((p) => { map[p.type] = p.value; });
  let hh = parseInt(map.hour, 10);
  if (hh === 24) hh = 0;
  const asIfEasternWereUTC = Date.UTC(+map.year, +map.month - 1, +map.day, hh, +map.minute, +map.second);
  const offset = asIfEasternWereUTC - guessUTC;
  return new Date(guessUTC - offset);
}

// GHL can send the appointment date as a human-readable string like "Thursday, August 20,
// 2026 12:00 AM" with NO timezone marker at all. That string is Eastern wall-clock time —
// but naively parsing it assumes the SERVER's own clock (UTC on Railway), which silently
// produces a time several hours off. This detects that case and converts it correctly.
// If the incoming string already has an explicit "Z" or "+HH:MM" offset, it's unambiguous
// and gets trusted as-is.
// When GHL says an appointment was CREATED. Like its other dates it can come with no timezone marker, and that means Eastern wall-clock time: reading it as UTC made every fresh booking look 5 hours "early".
function ghlCreatedMs(e) { const iso = normalizeDate(e && e.dateAdded); const ms = iso ? Date.parse(iso) : NaN; return ms; }
function normalizeDate(input) {
  if (!input) return null;
  const hasExplicitOffset = /Z$|[+-]\d{2}:?\d{2}$/.test(String(input).trim());

  // GHL's own API (used by the bulk import) sends dates like "2026-09-03 09:00:00" — no
  // timezone marker, and not the same shape as the human-readable format below. Without
  // this, a real 9am Eastern appointment gets treated as 9am UTC and displays as 5am
  // Eastern — exactly the bug this catches. Seconds are optional here too, since a
  // datetime-local input field (used for manual date/time correction) never includes them.
  const plainFormat = !hasExplicitOffset && String(input).trim().match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (plainFormat) {
    const d = easternWallClockToUTC(parseInt(plainFormat[1], 10), parseInt(plainFormat[2], 10) - 1, parseInt(plainFormat[3], 10), parseInt(plainFormat[4], 10), parseInt(plainFormat[5], 10), parseInt(plainFormat[6] || "0", 10));
    if (!isNaN(d.getTime())) return d.toISOString();
  }

  const humanFormat = String(input).match(/(\w+),?\s+(\w+)\s+(\d{1,2}),?\s+(\d{4})\s+(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!hasExplicitOffset && humanFormat) {
    const months = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
    const mo = months.indexOf(humanFormat[2].toLowerCase());
    if (mo !== -1) {
      const day = parseInt(humanFormat[3], 10);
      const year = parseInt(humanFormat[4], 10);
      let hour = parseInt(humanFormat[5], 10);
      const minute = parseInt(humanFormat[6], 10);
      const ampm = humanFormat[7];
      if (ampm) {
        if (ampm.toUpperCase() === "PM" && hour !== 12) hour += 12;
        if (ampm.toUpperCase() === "AM" && hour === 12) hour = 0;
      }
      const d = easternWallClockToUTC(year, mo, day, hour, minute, 0);
      if (!isNaN(d.getTime())) return d.toISOString();
    }
  }
  const d = new Date(input);
  if (isNaN(d.getTime())) return null;
  return d.toISOString();
}

// GHL doesn't send our custom fields at the top level of the webhook body — it nests them
// inside a "customData" object alongside a large amount of its own native payload data
// (contact info, workflow info, calendar info, etc). This unwraps that, with a fallback
// to the raw body for our own internal test-tool calls, which send flat JSON directly.
function ghlPayload(body) {
  if (body && body.customData && typeof body.customData === "object") return body.customData;
  return body || {};
}

// One shared rule for figuring out what a "Booked By" / sales rep name actually means,
// used identically whether it arrives via the initial booking webhook or the later sync.
// A real registered sales rep name = normal commission attribution. Anything else — a
// manager, a tech, the owner personally, or just an unrecognized name — is a walk-in.
// It's never treated as an error; if it happens to match a specific manager or tech,
// they're pre-filled as the closer, otherwise it's left for a human to assign.
// Appointment titles at this shop start with the closer's initials, e.g. "DG 2024 Toyota
// Venza Ceramic Coating 499-95depo" — this pulls that leading token off and matches it
// against registered sales reps. This turned out to be more reliable than GHL's own
// "Contact Owner" field, which reflects generic account ownership, not who actually closed
// the specific deal.
// Appointment titles at this shop include the closer's initials somewhere — usually but
// not always at the start (e.g. "DG 2024 Toyota Venza Ceramic Coating 499-95depo"). This
// scans every all-caps 2-4 letter token in the title and returns the first one that
// matches a registered sales rep. This turned out to be more reliable than GHL's own
// "Contact Owner" field, which reflects generic account ownership, not who actually closed
// the specific deal.
// Known limitation, worth remembering: a car trim abbreviation (GT, RS, SS, etc.) could in
// theory collide with a rep's initials. Not a problem with the current three reps' initials
// (DG, FK, TG), but worth a second look if a future rep's initials match a common trim name.
function repFromTitleInitials(db, title) {
  if (!title) return null;
  const tokens = String(title).toUpperCase().match(/[A-Z]{2,4}/g) || [];
  for (const token of tokens) {
    const rep = db.salesReps.find((r) => r.initials && r.initials.toUpperCase() === token);
    if (rep) return rep;
  }
  return null;
}

// ---- Walk-ins closed by a manager or a tech: found from the FIRST word of the title (their initials or their first name) ----
// Sales reps' initials are checked first and win. A match has to be exactly one person (two people sharing a tag are never guessed between), and only the first word is looked at, so a
// model like "CR-V" in the middle of a title can't be mistaken for someone's initials.
function staffTags(p) {
  const name = typeof p === "string" ? p : (p && p.name) || "", custom = typeof p === "object" && p && p.initials ? String(p.initials).toUpperCase().replace(/[^A-Z]/g, "") : "";
  const words = String(name).trim().split(/\s+/).filter(Boolean).map((w) => w.replace(/[^A-Za-z]/g, "")).filter(Boolean), tags = [];
  if (custom) tags.push(custom);                 // initials typed in for this person replace the guessed ones
  else if (words.length >= 2) { tags.push((words[0][0] + words[words.length - 1][0]).toUpperCase()); if (words.length >= 3) tags.push(words.map((w) => w[0]).join("").toUpperCase()); }
  if (words.length && words[0].length >= 3) tags.push(words[0].toUpperCase());
  return [...new Set(tags)];
}
// Anyone else (tech, manager or sales rep) who answers to one of this person's tags: shown on their own card so they know to type their own initials.
function staffClashes(db, p) {
  const mine = staffTags(p), out = [];
  [...db.managers, ...db.employees].forEach((o) => { if (o.id !== p.id) staffTags(o).forEach((t) => { if (mine.includes(t)) out.push({ tag: t, with: o.name }); }); });
  db.salesReps.forEach((r) => { const t = String(r.initials || "").toUpperCase(); if (t && mine.includes(t)) out.push({ tag: t, with: r.name }); });
  return out;
}
// Initials typed in for a tech or manager: 2 to 4 letters, not a sales rep's, not anyone else's (guessed ones included), so a title can never mean two people.
function cleanStaffInitials(db, raw, selfId) {
  const v = String(raw == null ? "" : raw).trim().toUpperCase(); if (!v) return { value: "" };
  if (!/^[A-Z]{2,4}$/.test(v)) return { error: "Initials are 2 to 4 letters, like IK." };
  if (db.salesReps.some((r) => String(r.initials || "").toUpperCase() === v)) return { error: `${v} is a sales rep's initials, and a sales rep always wins. Pick different ones.` };
  const other = [...db.managers, ...db.employees].find((x) => x.id !== selfId && staffTags(x).includes(v));
  if (other) return { error: `${other.name} already answers to ${v}. Give one of you different initials.` };
  return { value: v };
}
function staffFromTitle(db, title) {
  const first = (String(title || "").match(/[A-Za-z]+/) || [])[0]; if (!first || first.length < 2) return null;
  const tag = first.toUpperCase(), hits = [];
  db.managers.forEach((m) => { if (staffTags(m).includes(tag)) hits.push({ type: "manager", id: m.id, name: m.name }); });
  db.employees.forEach((e) => { if (staffTags(e).includes(tag)) hits.push({ type: "employee", id: e.id, name: e.name }); });
  return hits.length === 1 ? hits[0] : null;
}
function autoCloserNote(db, sale, before) {
  if (sale.walkInClosedAuto === "title" && sale.walkInClosedByName && sale.walkInClosedByName !== before) logAudit(db, { auth: { label: "Auto (title)", role: "system" } }, sale, "Walk-in closer", before || "", sale.walkInClosedByName);
}

// Credit for a deal follows the initials in its title, with two protections:
//  - a credit someone assigned BY HAND (the job card's rep picker, or Cleanup in the rep tracker) is never taken back by a booking message or a sync; it is theirs until they change it again.
//  - every time credit moves because a title changed, Edit History records it ("Sales rep (from the title)"), so a move is never silent.
const creditSettled = (s) => isServiced(s) || s.status === "arrived" || !!s.completed || !!s.paid;
function manualRepCredit(db, sale) {
  if (sale.repLocked) return true;
  return (db.auditLog || []).some((e) => e.saleId === sale.id && e.field === "Sales rep" && (e.actor === "Owner" || /\(manager\)$/.test(String(e.actor)) || /rep tracker/i.test(String(e.actor))));       // assigned by hand before this was tracked as a lock
}
function creditFollowsTitle(db, req, sale, opts = {}) {
  if (manualRepCredit(db, sale)) return false;
  if (opts.skipWorked && creditSettled(sale)) return false;     // an automatic check never moves credit on a car that has already arrived or been paid
  const rep = repFromTitleInitials(db, sale.car);
  if (!rep || rep.id === sale.salesRepId) return false;
  logAudit(db, req, sale, "Sales rep (from the title)", sale.salesRepName, rep.name);
  sale.salesRepId = rep.id; sale.salesRepName = rep.name; sale.isWalkIn = false;
  return true;
}
function resolveSalesRepAttribution(db, salesRepName, appointmentTitle) {
  // Title initials are the trusted source now — proven more reliable than GHL's own
  // "Contact Owner" field, which reflects generic account ownership rather than who
  // actually closed this specific deal. Checked first, regardless of what else was sent.
  const titleRep = repFromTitleInitials(db, appointmentTitle);
  if (titleRep) return { salesRepId: titleRep.id, salesRepName: titleRep.name, isWalkIn: false };
  const titleStaff = staffFromTitle(db, appointmentTitle);
  if (titleStaff) return { salesRepId: null, salesRepName: "Walk-in (booked by staff)", isWalkIn: true, walkInClosedByType: titleStaff.type, walkInClosedById: titleStaff.id, walkInClosedByName: titleStaff.name, closerSource: "title" };

  if (!salesRepName) return null;
  const nameLower = String(salesRepName).trim().toLowerCase();
  const rep = db.salesReps.find((r) => r.name.toLowerCase() === nameLower);
  if (rep) return { salesRepId: rep.id, salesRepName: rep.name, isWalkIn: false };
  const staffManager = db.managers.find((m) => m.name.toLowerCase() === nameLower);
  const staffEmployee = !staffManager && db.employees.find((e) => e.name.toLowerCase() === nameLower);
  const result = { salesRepId: null, salesRepName: "Walk-in (needs closer assigned)", isWalkIn: true };
  if (staffManager || staffEmployee) {
    result.walkInClosedByType = staffManager ? "manager" : "employee";
    result.walkInClosedById = staffManager ? staffManager.id : staffEmployee.id;
    result.walkInClosedByName = staffManager ? staffManager.name : staffEmployee.name;
  }
  return result;
}

// A customer can book again later under the very same GHL opportunity (a "find and update"
// booking workflow reuses it), and the tracker identifies a job by that opportunity ID. Treating
// every incoming booking for an opportunity as "an update to my existing job" meant a NEW
// appointment quietly overwrote the OLD one: it moved it to the new date and renamed it, and left
// everything else behind - the old price, the arrived/paid status, the old close time, the
// upsells. That corrupted past payroll and made the new appointment look already paid.
// This decides whether an incoming booking is the SAME appointment (an edit, or a reschedule of
// one that's still live) or a separate, later appointment for the same customer.
const EASTERN_DAY_FMT = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" });
const normalizeTitle = (t) => String(t || "").trim().toLowerCase();
// The words that identify the car and the service, with everything that changes when a booking is merely
// RESCHEDULED taken out: the price and deposit written into the title ("$400-$350"), the rep's initials in front,
// and markers like "rescheduled". Titles here look like "JA 2015 Toyota Camry Sides + Rear + Removal $400-$350".
function titleTokens(t) {
  const toks = String(t || "").toLowerCase()
    .replace(/\$\s*\d[\d,]*(?:\.\d+)?(?:\s*-\s*\$?\s*\d[\d,]*(?:\.\d+)?)?/g, " ")
    .replace(/\b(?:re-?scheduled?|resched|rebooked?|moved|new)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ").trim().split(/\s+/).filter(Boolean);
  // The rep's initials come first, and very often the customer's first name after them: "fk 2015 toyota ...", "fk darrel 2026 bmw x5m ...". Neither says anything about the car, so everything in front of the year goes.
  const yi = toks.findIndex((t, i) => i >= 1 && i <= 4 && /^(19|20)\d\d$/.test(t));
  if (toks.length > 2 && /^[a-z]{2,3}$/.test(toks[0]) && yi >= 1 && toks.slice(0, yi).every((t) => /^[a-z]+$/.test(t))) toks.splice(0, yi);
  return toks;
}
// The car itself: the year and make at the front of a title ("2015 toyota"). Two titles that name DIFFERENT cars are
// never the same booking, whatever else they share.
function vehicleKey(t) {
  const toks = titleTokens(t);
  return toks.length >= 2 && /^(19|20)\d\d$/.test(toks[0]) ? `${toks[0]} ${toks[1]}` : null;
}
function vehiclesDiffer(a, b) {
  const ka = vehicleKey(a), kb = vehicleKey(b);
  return !!(ka && kb && ka !== kb);
}
// The model word that follows the year and make ("2026 bmw x5m" -> "x5m", "2022 tesla model y" -> "y"), or nothing when that word is really a colour or a service word.
const NOT_A_MODEL = new Set(["black", "white", "gray", "grey", "silver", "red", "blue", "green", "gold", "tan", "brown", "yellow", "orange", "purple", "maroon", "burgundy", "all", "full", "front", "rear", "sides", "side", "back", "windshield", "tint", "coating", "ceramic", "ppf", "nano", "plus", "and", "with", "drop", "off", "dropoff", "pickup", "night", "walk", "in", "walkin", "sedan", "coupe", "suv", "truck", "s", "r", "sr"]);
function modelWord(t) {
  const toks = titleTokens(t);
  if (!vehicleKey(t) || toks.length < 3) return null;
  let m = toks[2]; if (m === "model" && toks[3]) m = toks[3];
  return NOT_A_MODEL.has(m) ? null : m;
}
// Different cars: a different year, a different make, or the same year and make with clearly different models ("2026 bmw x5m" and "2026 bmw m3"). It is tolerant of how titles are really typed: "x5" and "x5m" are one car,
// a typo in a plain-letter word ("acorrd" for "accord") is not a different car, and neither is a longer make ("chevy"/"chevrolet", "benz"/"mercedes"). Numbers are NOT forgiven: "x5" and "x6" are different cars.
const MAKE_ALIASES = [["benz", "mercedes", "mercedesbenz", "merc"], ["vw", "volkswagen"], ["chevy", "chevrolet"], ["caddy", "cadillac"], ["infiniti", "infinity"], ["lexus", "lexis"]];
function editDistance(a, b) { const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; }
function lettersClose(a, b) { if (!/^[a-z]+$/.test(a) || !/^[a-z]+$/.test(b)) return false; const L = Math.min(a.length, b.length); return L >= 4 && editDistance(a, b) <= (L <= 5 ? 1 : 2); }
function similarMake(a, b) { return a === b || (Math.min(a.length, b.length) >= 3 && (a.startsWith(b) || b.startsWith(a))) || MAKE_ALIASES.some((g) => g.includes(a) && g.includes(b)) || lettersClose(a, b); }
function similarModel(a, b) { return a === b || a.startsWith(b) || b.startsWith(a) || lettersClose(a, b); }
function carsDiffer(a, b) {
  const ka = vehicleKey(a), kb = vehicleKey(b);
  if (!ka || !kb) return false;                                   // a title with no readable car is never claimed to be a different car
  const [ya, ma] = ka.split(" "), [yb, mb] = kb.split(" ");
  if (ya !== yb) return true;
  if (!similarMake(ma, mb)) return true;
  const wa = modelWord(a), wb = modelWord(b);
  return !!(wa && wb && !similarModel(wa, wb));
}
// "Same car and service". Comparing the raw text broke the moment anyone touched the deposit or added "WS" while
// rescheduling, which made a plain reschedule look like a brand-new deal (and a new close today).
// Stricter than titlesMatch, for "is this booking the SAME DEAL as that one": the same car AND the same words about the work. titlesMatch lets "S+R tint" and "windshield tint" through (the car and year are most of the words), which is
// fine for finding a reschedule but not for deciding that two live appointments are one sale. Prices, deposits and markers like "rescheduled" don't count; any other word that only one of the two titles has does.
const SAME_DEAL_NOISE = new Set(["depo", "deposit", "dep", "same", "day", "sameday", "walk", "in", "updated", "update", "redo"]);
function sameDealTitles(a, b) {
  if (!titlesMatch(a, b)) return false;
  const A = new Set(titleTokens(a)), B = new Set(titleTokens(b));
  const only = [...A].filter((t) => !B.has(t)).concat([...B].filter((t) => !A.has(t))).filter((t) => !/^\d+(depo|deposit|dep)?$/.test(t) && !SAME_DEAL_NOISE.has(t));
  return only.length === 0;
}
function titlesMatch(a, b) {
  const na = normalizeTitle(a), nb = normalizeTitle(b);
  if (!na || !nb) return false;
  if (na === nb || na.includes(nb) || nb.includes(na)) return true;
  const A = new Set(titleTokens(a)), B = new Set(titleTokens(b));
  if (Math.min(A.size, B.size) < 3) return false; // too little to compare safely
  let shared = 0;
  A.forEach((t) => { if (B.has(t)) shared += 1; });
  return shared / Math.min(A.size, B.size) >= 0.75;
}
// Work that was actually finished: marked complete, or the car came in and was paid once its appointment
// day had passed. Paying in advance, or paying a deposit, doesn't make a job "finished".
function isServiced(sale) {
  return !!sale.completed || (!!sale.paid && sale.status === "arrived" && Date.parse(sale.date) < Date.now());
}
// An earlier booking that is no longer going to happen: cancelled, a no-show, left unconfirmed, or an appointment whose
// day has already passed without the car coming in. A booking that is still coming up is LIVE, and a second booking next to
// a live one is a second appointment (for example another car), not a reschedule of it.
function isDeadBooking(s) {
  if (["cancelled", "no_show", "unconfirmed"].includes(s.status)) return true;
  if (s.status && s.status !== "pending") return false; // arrived: the car is here
  const ms = Date.parse(s.date);
  return !isNaN(ms) && EASTERN_DAY_FMT.format(new Date(ms)) < EASTERN_DAY_FMT.format(new Date());
}
const serviceLine = (v) => { const t = String(v || "").toLowerCase(); if (/tint/.test(t)) return "tint"; if (/ceramic|coat/.test(t)) return "ceramic"; if (/ppf|paint protection/.test(t)) return "ppf"; return ""; };
// Two bookings could be the same one only if they are not clearly different services. (A tint and a ceramic coating for one car are two jobs.)
function serviceCompat(a, b) { const x = serviceLine(a), y = serviceLine(b); return !x || !y || x === y; }
// Could these two jobs be ONE booking? Not if GHL gave them different appointment ids, not if one was worked or cancelled, not if they are clearly different cars or different services.
function couldBeSameBooking(a, b) {
  const live = (x) => !isServiced(x) && x.status !== "cancelled";
  if (a.ghlAppointmentId && b.ghlAppointmentId && String(a.ghlAppointmentId) !== String(b.ghlAppointmentId)) return false;
  if (a.isRedo || b.isRedo) return false;   // a redo and the job it redoes are two jobs, never one
  return live(a) && live(b) && !vehiclesDiffer(a.car, b.car) && serviceCompat(a.baseService, b.baseService);
}
const onlyPossibleSame = (group) => group.filter((a) => group.some((b) => b !== a && couldBeSameBooking(a, b)));
// Does this shop's booking workflow put the APPOINTMENT's own id in ghlOpportunityId? Then the same id is the same appointment edited (whatever was changed: the car text, the calendar, the service, the rep) and a different id is a different appointment (a customer
// with two cars has two). Set GHL_IDS_ARE_APPOINTMENTS=1 (or 0) to say so; otherwise the shop learns it: yes when a message carries an appointment id equal to ghlOpportunityId, no when one ghlOpportunityId turns out to cover several appointments (the older
// setup, where the id belongs to the customer's opportunity and the car, calendar and time have to be compared to tell an edit from a second booking).
const IDS_ARE_APPTS = String(process.env.GHL_IDS_ARE_APPOINTMENTS || "").toLowerCase();
function idsAreAppointments(db) { if (/^(1|true|yes)$/.test(IDS_ARE_APPTS)) return true; if (/^(0|false|no)$/.test(IDS_ARE_APPTS)) return false; return db.idsAreAppointments === true; }
const baseOppId = (id) => String(id || "").split("~")[0];
function isSeparateAppointment(...args) { return isSeparateAppointmentRule(...args); }
function isSeparateAppointmentRule(existing, incomingIso, incomingTitle, incomingCalendarId, incomingService, incomingApptId) {
  if (!incomingIso || !existing.date) return false;
  const oldMs = Date.parse(existing.date), newMs = Date.parse(incomingIso);
  if (isNaN(oldMs) || isNaN(newMs)) return false;
  // GHL's own appointment id, when the workflow sends it, settles this exactly: the same id is the same appointment edited, a different id is a different appointment.
  if (incomingApptId && existing.ghlAppointmentId) return String(incomingApptId) !== String(existing.ghlAppointmentId);
  // A booking on a DIFFERENT CALENDAR is a different appointment, not an edit of the first one: an edit stays on its own calendar. This is the customer who has
  // Window Tint Booking on one day and Ceramic Coating Booking on another for the same car (both under one GHL id). Without this, the second booking was taken for
  // an edit of the first: the tint appointment was rewritten into the ceramic one and vanished, and the close kept its old time so it didn't count today.
  // (Only when BOTH calendars are known. A job saved before calendars were recorded falls through to the older rules below.)
  // ...unless it is plainly the SAME booking sent again: identical title and the identical start time. The same appointment can reach us twice with a different calendar value
  // (two workflows, or an update), and that must not become a second job: it would double the revenue and the rep's close. A genuinely different appointment has a different title or time.
  const sameBooking = titlesMatch(existing.car, incomingTitle) && oldMs === newMs;
  if (incomingCalendarId && existing.calendarId) {
    if (String(incomingCalendarId) !== String(existing.calendarId) && !sameBooking) return true;
  } else if (serviceLine(incomingService) && serviceLine(existing.baseService) && serviceLine(incomingService) !== serviceLine(existing.baseService)) {
    // The calendar isn't known on one side (a job saved before calendars were recorded, or a message that didn't carry it), so fall back to the SERVICE: a tint
    // booking and a ceramic booking for the same customer are two appointments far more often than one appointment switched between them, and a duplicate is
    // visible and fixable (Cleanup, Edit) where a swallowed appointment is silent.
    return true;
  }
  // Not yet worked and not cancelled: then these two can be one appointment that was edited rather than a second visit.
  const untouched = !isServiced(existing) && existing.status !== "cancelled";
  // The first booking only had a NAME as its title (no car in it), and the real title has come in since: it is the same appointment, filled in (and possibly moved).
  if (untouched && !vehicleKey(existing.car) && vehicleKey(incomingTitle)) return false;
  // The SAME CAR and the same service, and the earlier appointment has not been worked: that is a reschedule (the same appointment moved), whether its old day has passed or not.
  // A DIFFERENT car is never folded in here: a customer with two cars has two jobs.
  if (untouched && newMs > oldMs && vehicleKey(existing.car) && vehicleKey(existing.car) === vehicleKey(incomingTitle) && !carsDiffer(existing.car, incomingTitle) && serviceCompat(existing.baseService, incomingService || incomingTitle)) return false;
  // Same Eastern day: a time tweak, or the same booking being re-synced - never a new appointment. The ONE exception is a clearly
  // DIFFERENT CAR while the first booking is still live: a customer bringing two cars in on one day. Both bookings arrive under the
  // same GHL id, and without this the second silently overwrote the first (the first car's job simply vanished).
  if (EASTERN_DAY_FMT.format(new Date(oldMs)) === EASTERN_DAY_FMT.format(new Date(newMs))) {
    return carsDiffer(existing.car, incomingTitle) && !["cancelled", "no_show", "unconfirmed"].includes(existing.status);
  }
  // Finished work is history: a new booking after it is a new deal.
  if (isServiced(existing)) return true;
  // A cancellation is explicit - that deal ended, so booking again is a fresh sale.
  if (existing.status === "cancelled") return true;
  // Everything else - still pending, a no-show, an appointment nobody marked, a car that came in but wasn't
  // finished - is a deal that never got completed. Moving it to another day is a RESCHEDULE of that same
  // deal (it keeps its original closing time, so it doesn't count as a new close) as long as it's the same
  // car and service. This is what Frank does when he edits the existing appointment.
  // A different CAR is a different booking, even when the old one is still upcoming (a customer with two cars), and however alike the rest of the two titles are: the same price and wording is often typed for both cars.
  if (carsDiffer(existing.car, incomingTitle)) return true;
  if (titlesMatch(existing.car, incomingTitle)) return false;
  // The same car but a different service: if the old booking is still upcoming and untouched it was simply edited;
  // otherwise it's a new deal for the same customer.
  const upcoming = oldMs >= Date.now() && (!existing.status || existing.status === "pending");
  return !upcoming;
}

// A short, plain record of every message GHL sent the shop and what the shop did with it (newest first, the last 200), so a booking that "never showed up" can be traced in seconds.
let lastUpsertNote = { isNew: false, revived: false };
// Ids of appointments that were removed ON PURPOSE in the tracker (deleted, merged into another job): the missed-appointment sweep must never bring those back.
function tombstone(db, sale, how) {
  if (!sale) return; db.ghlIgnored = db.ghlIgnored || [];
  { const copy = JSON.parse(JSON.stringify(sale)); Object.keys(copy).forEach((k) => { if (/photo|image|signature/i.test(k)) delete copy[k]; });
    db.deletedSales = db.deletedSales || []; db.deletedSales.unshift({ deletedAt: new Date().toISOString(), how: how || "removed", record: copy }); if (db.deletedSales.length > 3000) db.deletedSales.length = 3000; }   // the whole job is kept, so the data export can show it as deleted
  db.removedLog = db.removedLog || [];                     // the trail for "where did it go?": every job that was taken out of the tracker, how, and when
  db.removedLog.unshift({ at: new Date().toISOString(), how: how || "removed", customer: sale.customerName || "", car: sale.car || "", date: sale.date || "", status: sale.status || "pending", appt: sale.ghlOpportunityId || "", contactId: sale.contactId || "", rep: sale.salesRepName || "" });
  if (db.removedLog.length > 600) db.removedLog.length = 600;
  [sale.ghlOpportunityId, sale.ghlAppointmentId].filter(Boolean).map((x) => String(x).split("~")[0]).forEach((id) => { if (!db.ghlIgnored.includes(id)) db.ghlIgnored.push(id); });
  if (db.ghlIgnored.length > 4000) db.ghlIgnored = db.ghlIgnored.slice(-4000);
}
function hookNote(db, e) {
  if (!db.hookLog) db.hookLog = [];
  const now = Date.now();
  if (e.outcome === "refused" && !e.customer) {                // the same refusal over and over (a wrong secret, say) is ONE line with a count, however much else came in between
    const k = db.hookLog.slice(0, 40).findIndex((x) => x.outcome === "refused" && x.route === e.route && x.reason === e.reason && !x.customer && now - Date.parse(x.at) < 10 * 60000);
    if (k >= 0) { const [top] = db.hookLog.splice(k, 1); top.count = (top.count || 1) + 1; top.at = new Date(now).toISOString(); db.hookLog.unshift(top); return; }
  }
  db.hookLog.unshift({ id: newId(), at: new Date(now).toISOString(), ...e });
  // Keep the latest 200. When it is full the oldest ORDINARY entries go first, so a busy day can never push out something that was turned away.
  while (db.hookLog.length > 200) { let k = -1; for (let n = db.hookLog.length - 1; n >= 0; n--) if (db.hookLog[n].outcome !== "refused") { k = n; break; } db.hookLog.splice(k >= 0 ? k : db.hookLog.length - 1, 1); }
}
function badHookSecret(res, route) { const db = loadDB(); hookNote(db, { route, outcome: "refused", reason: "wrong secret in the webhook URL" }); saveDB(db); return res.status(401).json({ error: "Bad secret." }); }
// ---- Same-day deals ----
// A booking made for the SAME DAY it was closed (or with S DAY / SAME DAY in the title) only counts as a close if the customer shows. It counts like any close until 2 hours after its appointment
// time. If it is marked a no-show, or those 2 hours pass without the customer arriving, it stops counting in the rep's closed count and dollars. The JOB is untouched: it stays a no-show (or pending)
// so the VA can still call, and the rep's commission rules are exactly as before. When the customer finally shows, even on another day after a reschedule, it counts again, dated the day they showed.
const SAME_DAY_GRACE_MS = 2 * 3600000;
// The rule only applies to deals closed on or after the day this version first started, so past numbers (last month's closes, anything already reported or paid on) never change under you.
// SAME_DAY_RULE_FROM (a date) can set a different start; a date far in the future switches the rule off.
let sameDayFromMs = 0;
function initSameDayFrom() {
  if (process.env.SAME_DAY_RULE_FROM) { sameDayFromMs = Date.parse(process.env.SAME_DAY_RULE_FROM) || 0; return; }
  const db = loadDB(); if (!db.sameDayRuleFrom) { db.sameDayRuleFrom = startOfDayEastern(EASTERN_DAY_FMT.format(new Date())); saveDB(db); }
  sameDayFromMs = Date.parse(db.sameDayRuleFrom) || 0;
}
const sameDayWords = (t) => /\b(s[\s-]?day|same[\s-]?day)\b/i.test(String(t || ""));
const apptAtClose = (s) => Date.parse(s.closeApptDate || s.date);            // the appointment time the rep booked when they closed it (it does not move when the booking is rescheduled)
function isSameDayDeal(s) {
  if (!s.salesRepId || s.isRedo) return false;
  const appt = apptAtClose(s), closed = Date.parse(s.closedAt);
  if (isNaN(appt) || isNaN(closed) || closed < sameDayFromMs) return false;
  return sameDayWords(s.car) || EASTERN_DAY_FMT.format(new Date(closed)) === EASTERN_DAY_FMT.format(new Date(appt));
}
const showedUp = (s) => s.status === "arrived" || !!s.paid || !!s.completed;
// A booking flagged as a reschedule is normally NOT a new close. The exception: it re-books a same-day deal that had lapsed (so that deal's own close is out), and the customer has now come in: then it carries the credit.
const resched = (s) => !!s.isReschedule && !(s.reschedulesSameDay && showedUp(s));
// A same-day deal whose time has come and gone without the car coming in (marked a no-show, or two hours past the appointment). Whether it COUNTS is a separate question: see sameDayOut.
function sameDayLapsed(s, nowMs) {
  if (s.sameDayExempt || s.status === "cancelled" || !isSameDayDeal(s) || showedUp(s)) return false;
  return s.status === "no_show" || (nowMs || Date.now()) > apptAtClose(s) + SAME_DAY_GRACE_MS;
}
// A same-day deal with NO deposit that doesn't show doesn't count as a close. One with a DEPOSIT taken (the title says "-$50depo") does count toward closed value, whether the customer shows, doesn't, or reschedules:
// the money is already in. (It counts on the day it was closed, never moved to the day they show.)
function sameDayOut(s, nowMs) {                                               // true = this deal does NOT count as a close right now
  return depositOf(s) <= 0 && sameDayLapsed(s, nowMs);
}
// The moment a deal counts as closed: when it was closed, unless it is a same-day deal that did not show on time and came in later (after a reschedule): then the day it showed.
function closeTime(s) {
  if (depositOf(s) > 0) return s.closedAt || s.date;                         // a deposit was taken: it was closed when it was closed, on the day it showed or not
  if (s.isReschedule && s.reschedulesSameDay && showedUp(s)) return s.date;
  if (isSameDayDeal(s) && showedUp(s) && Date.parse(s.date) > apptAtClose(s) + SAME_DAY_GRACE_MS) return s.date;
  return s.closedAt || s.date;
}
function backfillCloseAppt(db) { let n = 0; db.sales.forEach((s) => { if (!s.closeApptDate && s.date) { s.closeApptDate = s.date; n++; } }); return n; }
// ---- Staying aligned with GHL when GHL says nothing ----
// GHL announces a new booking and a cancel, but NOT when a no-show or a cancelled appointment is simply moved to a new day: it just changes. These helpers let the shop notice.
const evActive = (e) => /^(new|confirmed)$/i.test(String(e.appointmentStatus || e.status || "").trim());
const GHL_MOVE_MS = 30 * 60000;                                     // moved later by at least this much to count as rescheduled (not a time tweak)
const GHL_RESCHED = { auth: { label: "Auto-sync (GHL): it was rescheduled in GHL", role: "system" } };
const GHL_SYNC = { auth: { label: "Auto-sync (GHL)", role: "system" } };
// A DIFFERENT rep re-closed a deal that had gone dead: it is theirs now, and its close time is when they re-closed it (the original rep's dead close is folded away).
function reCloseCredit(db, req, sale, att, whenIso) {
  const was = sale.salesRepName; sale.salesRepId = att.salesRepId; sale.salesRepName = att.salesRepName; sale.isWalkIn = false;
  logAudit(db, req, sale, "Sales rep (re-closed by another rep)", was || "", att.salesRepName);
  if (whenIso) { const wasClosed = sale.closedAt; sale.closedAt = whenIso; sale.closedAtSource = "reclose"; logAudit(db, req, sale, "Closed At (re-closed)", wasClosed || "", whenIso); }
}
function bringBackMoved(db, sale, evMs) {
  const was = sale.status, from = sale.date; sale.status = "pending"; delete sale.preCancelStatus; delete sale.cancelledManually; sale.date = new Date(evMs).toISOString();
  logAudit(db, GHL_RESCHED, sale, "Status", was, "pending"); logAudit(db, GHL_RESCHED, sale, "Date/time", String(from || "").slice(0, 16), sale.date.slice(0, 16));
}
// A dead job -> the ONE new live GHL appointment that is the same car and later (GHL made a new appointment for the reschedule). Only where it is unambiguous both ways.
function uniqueOrphanMatches(db, events, deadJobs) {
  const now = Date.now(), taken = (id) => db.sales.some((s) => s.ghlOpportunityId === id || String(s.ghlOpportunityId || "").startsWith(`${id}~`)), byEv = new Map(), byJob = new Map();
  deadJobs.forEach((j) => { const jm = Date.parse(j.date); events.forEach((e) => { const ms = evStartMs(e); if (e.id && evActive(e) && !isNaN(ms) && ms >= jm + GHL_MOVE_MS && ms >= now - 86400000 && !taken(e.id) && titlesMatch(j.car, e.title)) { if (!byEv.has(e.id)) byEv.set(e.id, []); byEv.get(e.id).push(j); if (!byJob.has(j.id)) byJob.set(j.id, []); byJob.get(j.id).push(e); } }); });
  const out = new Map(); byJob.forEach((evs, jid) => { if (evs.length === 1 && byEv.get(evs[0].id).length === 1) out.set(jid, evs[0]); }); return out;
}
function upsertSaleFromGHL(db, { date, customerName, customerPhone, customerEmail, contactId, car, employeeName, salesRepName, baseService, basePrice, ghlOpportunityId, closedAt, calendarId, appointmentId: apptIn }) {
  const idsAppt = idsAreAppointments(db), appointmentId = apptIn || (idsAppt ? baseOppId(ghlOpportunityId) : undefined);          // the appointment id this message is about
  const isSeparateAppointment = (s, ...rest) => isSeparateAppointmentRule(idsAppt && !s.ghlAppointmentId && s.ghlOpportunityId ? { ...s, ghlAppointmentId: baseOppId(s.ghlOpportunityId) } : s, ...rest);
  // employeeName can be a single tech or several, e.g. "Jordan Smith, Sam Rivera" —
  // this is how tag-teamed jobs (multiple techs on one car) get represented.
  const rawNames = String(employeeName || "").split(/[,&]/).map((n) => n.trim()).filter(Boolean);
  const matched = [];
  const unmatched = [];
  rawNames.forEach((n) => {
    const emp = db.employees.find((e) => e.name.toLowerCase() === n.toLowerCase());
    if (emp) matched.push(emp);
    else if (n) unmatched.push(n);
  });
  const attribution = resolveSalesRepAttribution(db, salesRepName, car);
  const incomingIso = normalizeDate(date);
  let sale = db.sales.find((s) => s.ghlOpportunityId === ghlOpportunityId);
  // Two cars on one day share ONE id: the newest job holds it and the other is filed under "<id>~earlier-...". When a booking comes round
  // again (a re-fire, a confirmation, a price change) for the OTHER car, it belongs to that car's job: update it in place, so re-firing
  // either booking never splits off a third copy or moves one car's details onto the other's job.
  // It only applies when the job holding the id is on the SAME DAY as this booking (the two-cars-one-day case), and only to a LIVE earlier job: a cancelled
  // or no-show job never absorbs a new booking (that booking would vanish into a dead job), and bookings on other days keep working exactly as before.
  if (sale && incomingIso && sale.date && carsDiffer(sale.car, car)) {
    const itsOwn = db.sales.find((s) => s !== sale && String(s.ghlOpportunityId || "").startsWith(`${ghlOpportunityId}~earlier-`)
      && s.date && !carsDiffer(s.car, car) && vehicleKey(s.car) && vehicleKey(s.car) === vehicleKey(car) && ["pending", "arrived"].includes(s.status || "pending")
      && !isSeparateAppointment(s, incomingIso, car, calendarId, baseService, appointmentId));        // and only if that job would itself take this booking as its own (the same car, not a second visit)
    if (itsOwn) sale = itsOwn;
  }
  let secondCarSameDay = false;       // this new job is a second car for a day that already has a live booking under this id
  if (sale && isSeparateAppointment(sale, incomingIso, car, calendarId, baseService, appointmentId)) {
    secondCarSameDay = !!(sale.date && incomingIso && EASTERN_DAY_FMT.format(new Date(sale.date)) === EASTERN_DAY_FMT.format(new Date(incomingIso)));
    // Same opportunity, different appointment. The old job keeps all of its own history untouched
    // but gives up its claim on the opportunity ID, so this booking - and every later event for
    // the opportunity (confirm, cancel, price changes) - lands on the new job instead.
    const oldKey = sale.ghlOpportunityId;
    sale.ghlOpportunityId = `${oldKey}~earlier-${sale.id}`;
    if (!db.auditLog) db.auditLog = [];
    db.auditLog.unshift({
      id: newId(), timestamp: new Date().toISOString(), actor: "Auto-split (new appointment)",
      saleId: sale.id, car: sale.car, field: "GHL Opportunity ID", oldValue: oldKey, newValue: sale.ghlOpportunityId,
    });
    db.auditLog = db.auditLog.slice(0, AUDIT_KEEP);
    sale = undefined;
  }
  let isNew = !sale;
  const digitsOf = (v) => String(v || "").replace(/\D/g, "");
  const phoneKey = digitsOf(customerPhone), emailKey = String(customerEmail || "").trim().toLowerCase();
  // Who counts as "the same customer": the GHL contact when we have it, otherwise their phone or email.
  const sameCustomer = (s) => (contactId ? s.contactId === contactId
    : !!((phoneKey && digitsOf(s.customerPhone) === phoneKey) || (emailKey && String(s.customerEmail || "").trim().toLowerCase() === emailKey)));
  if (!sale && (contactId || phoneKey || emailKey)) {
    // A booking that arrives with a DIFFERENT appointment ID is a different booking - the key is the appointment's ID,
    // so one appointment is one id. The one thing we still fold into an existing job is a booking the customer had
    // left UNCONFIRMED and has now re-confirmed (GHL can hand that a fresh ID), for the same car and service.
    // We never fold a new appointment into one that is still live: a customer with two cars books two appointments,
    // very possibly with identical titles, and merging them would silently erase one of two real jobs. Matching on
    // the title alone can't tell those apart, so a duplicate is the safer mistake: it's visible (Payroll warns
    // about identical bookings at the same time) and Cleanup suggests it once the earlier one is clearly dead.
    const existingUnresolved = db.sales.find((s) =>
      sameCustomer(s) && s.status === "unconfirmed" && titlesMatch(s.car, car)
      && !isSeparateAppointment(s, incomingIso, car, calendarId, baseService)
    );
    if (existingUnresolved) {
      sale = existingUnresolved;
      isNew = false;
      const oldOppId = sale.ghlOpportunityId;
      sale.ghlOpportunityId = ghlOpportunityId; // future events for this booking now match directly
      if (oldOppId !== ghlOpportunityId) {
        if (!db.auditLog) db.auditLog = [];
        db.auditLog.unshift({
          id: newId(), timestamp: new Date().toISOString(), actor: "Auto-matched (reschedule)",
          saleId: sale.id, car: sale.car, field: "GHL Opportunity ID", oldValue: oldOppId, newValue: ghlOpportunityId,
        });
        db.auditLog = db.auditLog.slice(0, AUDIT_KEEP);
      }
      // The customer re-confirmed a booking they'd left unconfirmed: it's a normal live appointment again.
      if (sale.status === "unconfirmed") {
        if (!db.auditLog) db.auditLog = [];
        db.auditLog.unshift({ id: newId(), timestamp: new Date().toISOString(), actor: "Auto-matched (re-confirmed)", saleId: sale.id, car: sale.car, field: "Status", oldValue: "unconfirmed", newValue: "pending" });
        db.auditLog = db.auditLog.slice(0, AUDIT_KEEP);
        sale.status = "pending";
      }
    }
  }
  if (!sale) {
    sale = { id: newId(), ghlOpportunityId, upsells: [], status: "pending", completed: false, paid: false };
    db.sales.push(sale);
  }
  lastUpsertNote = { isNew, revived: false };
  // closedAt is stamped ONCE, at the exact moment the deal was actually closed (this webhook
  // firing for the first time = the opportunity hitting Booked w/ Deposit). Later syncs
  // (like a price update) never touch it — that would let someone accidentally shift a
  // rep's commission rate after the fact just by editing the price later.
  if (isNew) {
    // A close time GHL sends is used, read the same Eastern-aware way as every other date (a time with no zone is Eastern wall-clock).
    // Without one, the close time is the moment this reached the tracker, which is right for a booking made just now, but wrong if the booking
    // is being fired again later. For an ordinary new job that is the long-standing behavior. For a SECOND CAR on a day that already has a booking
    // under the same id, it is more likely a re-fire, so it is marked for checking instead of being quietly trusted.
    const fromGhl = closedAt ? (normalizeDate(closedAt) || closedAt) : null;
    sale.closedAt = fromGhl || new Date().toISOString();
    sale.closedAtSource = fromGhl ? "ghl" : "tracker";
    sale.closeApptDate = incomingIso || null;        // remembered, so a later reschedule can never turn a same-day deal into an ordinary one
    if (!fromGhl && secondCarSameDay) {
      sale.closedAtCheck = true;
      if (!db.auditLog) db.auditLog = [];
      db.auditLog.unshift({ id: newId(), timestamp: new Date().toISOString(), actor: "Auto (second car, same day)", saleId: sale.id, car: car || "", field: "Closed At", oldValue: "", newValue: `${sale.closedAt} (when it reached the tracker: please check)` });
      db.auditLog = db.auditLog.slice(0, AUDIT_KEEP);
    }
  }
  // The customer didn't show, and the appointment was moved to another day: that's the same deal being
  // rescheduled, so it's a live booking again (the no-show stays visible in Edit History).
  if (!isNew && incomingIso && sale.date && sale.status === "no_show"
      && (EASTERN_DAY_FMT.format(new Date(sale.date)) !== EASTERN_DAY_FMT.format(new Date(incomingIso)) || Date.parse(incomingIso) >= Date.parse(sale.date) + GHL_MOVE_MS)) {
    if (!db.auditLog) db.auditLog = [];
    db.auditLog.unshift({ id: newId(), timestamp: new Date().toISOString(), actor: "Auto-matched (reschedule)", saleId: sale.id, car: sale.car, field: "Status", oldValue: "no_show", newValue: "pending" });
    db.auditLog = db.auditLog.slice(0, AUDIT_KEEP);
    sale.status = "pending";
  }
  // GHL says this appointment is confirmed again. If the tracker only has it cancelled BECAUSE GHL said so (not because a person tapped Cancel on purpose), it is a live booking again.
  // Cancelling and re-confirming in GHL is the usual way to re-send a booking, and used to leave the job cancelled and out of every total.
  if (!isNew && sale.status === "cancelled" && !sale.cancelledManually) {
    const back = sale.preCancelStatus === "arrived" ? "arrived" : "pending";
    if (!db.auditLog) db.auditLog = [];
    db.auditLog.unshift({ id: newId(), timestamp: new Date().toISOString(), actor: "Auto (confirmed again in GHL after it was cancelled)", saleId: sale.id, car: sale.car, field: "Status", oldValue: "cancelled", newValue: back });
    db.auditLog = db.auditLog.slice(0, AUDIT_KEEP);
    sale.status = back; delete sale.preCancelStatus; lastUpsertNote.revived = true;
  }
  const prevSnap = isNew ? null : { service: sale.baseService, car: sale.car };
  sale.date = (sale.ghlPush && incomingIso && !isNew) ? sale.date : (incomingIso || sale.date || new Date().toISOString());          // a change made here that is still on its way to GHL is not undone by GHL's message
  if (appointmentId) sale.ghlAppointmentId = String(appointmentId);
  sale.customerName = customerName || sale.customerName || "";
  sale.customerPhone = customerPhone || sale.customerPhone || "";
  sale.customerEmail = customerEmail || sale.customerEmail || "";
  sale.contactId = contactId || sale.contactId || null;
  sale.car = (sale.titleLocked || (sale.ghlPush && !isNew)) ? (sale.car || car || "") : (car || sale.car || "");
  if (prevSnap && prevSnap.car && prevSnap.car !== sale.car) logAudit(db, { auth: { label: "GHL booking message", role: "system" } }, sale, "Car/Title", prevSnap.car, sale.car);       // a booking message that carried a different title
  sale.employeeIds = matched.map((e) => e.id);
  sale.employeeNames = matched.map((e) => e.name).concat(unmatched.map((n) => n + " (unmatched)")).join(", ") || "Unassigned";
  const priorRepId = sale.salesRepId, priorRepName = sale.salesRepName, priorHere = isServiced(sale) || sale.status === "arrived" || !!sale.completed || !!sale.paid;
  // The title that counts for credit is the tracker's own when someone typed it by hand (GHL's copy may still carry the old initials), and a credit assigned by hand is left exactly as it is.
  const att = (!isNew && sale.titleLocked) ? resolveSalesRepAttribution(db, salesRepName, sale.car) : attribution;
  const repHeld = !isNew && !!priorRepId && manualRepCredit(db, sale);
  if (repHeld) { /* credit assigned by hand: a booking message never takes it back */ }
  else if (att) {
    sale.salesRepId = att.salesRepId; sale.salesRepName = att.salesRepName; sale.isWalkIn = att.isWalkIn;
    if (att.walkInClosedByType && !sale.closerLocked) {            // a closer chosen by hand is never overwritten
      const wasCloser = sale.walkInClosedByName;
      sale.walkInClosedByType = att.walkInClosedByType;
      sale.walkInClosedById = att.walkInClosedById;
      sale.walkInClosedByName = att.walkInClosedByName;
      sale.walkInClosedAuto = att.closerSource || null;
      autoCloserNote(db, sale, wasCloser);
    }
  }
  else if (salesRepName) { sale.salesRepId = sale.salesRepId || null; sale.salesRepName = salesRepName + " (unmatched)"; }
  else { sale.salesRepId = sale.salesRepId || null; sale.salesRepName = sale.salesRepName || "Unassigned"; }
  let reclosed = false;
  // An edit to the SAME appointment never moves its close time, whoever made it, even when another rep's initials are now in the title: the credit follows the title (the line below leaves a trail), the close stays on the day it was made.
  // Credit moved with the title on a car that had already been worked (so it was not a re-close): it used to move with no record at all.
  if (!isNew && !repHeld && !reclosed && priorRepId && sale.salesRepId && sale.salesRepId !== priorRepId) logAudit(db, { auth: { label: "GHL booking message", role: "system" } }, sale, "Sales rep (from the title)", priorRepName, sale.salesRepName);
  sale.baseService = baseService || sale.baseService || "";
  if (prevSnap && serviceLine(prevSnap.service) && serviceLine(sale.baseService) && serviceLine(prevSnap.service) !== serviceLine(sale.baseService)) {
    // An existing job just had its SERVICE swapped by an incoming booking (tint to ceramic, say). A second appointment normally stays its own job (see
    // isSeparateAppointment), so this means the two could not be told apart. Leave a plain trail so an appointment is never swallowed silently.
    if (!db.auditLog) db.auditLog = [];
    db.auditLog.unshift({ id: newId(), timestamp: new Date().toISOString(), actor: "GHL booking (replaced this job's service)", saleId: sale.id, car: sale.car, field: "Service", oldValue: prevSnap.service, newValue: sale.baseService });
    db.auditLog = db.auditLog.slice(0, AUDIT_KEEP);
    if (!db.debugLog) db.debugLog = [];
    db.debugLog.unshift({ receivedAt: new Date().toISOString(), endpoint: "booking", note: `a booking replaced this job's service (${prevSnap.service} to ${sale.baseService}). If it was really a SECOND appointment, add the missing one with Add a missing job.`, jobs: [{ id: sale.id, was: prevSnap.car, now: sale.car }], body: null });
    db.debugLog = db.debugLog.slice(0, 30);
  }
  // GHL's opportunity value is kept on record, but it never overwrites a price someone typed in by hand, and the price in the
  // title (see applyTitlePricing) takes priority over it.
  const priceBeforeUpdate = parseFloat(sale.basePrice) || 0;
  if (basePrice !== undefined) sale.ghlValue = parseFloat(basePrice) || 0;
  if (!sale.priceLocked && !isFinishedJob(sale)) sale.basePrice = basePrice !== undefined ? parseFloat(basePrice) || 0 : sale.basePrice || 0;   // a paid, completed or arrived job keeps its price: GHL's value never overwrites history
  else sale.basePrice = sale.basePrice || 0;
  sale.priceSource = sale.priceLocked ? "manual" : "ghl";
  sale.calendarId = calendarId || sale.calendarId || null;     // saved first, so the redo-calendar rule can see it
  applyTitleRules(db, sale, { priorPrice: priceBeforeUpdate, silent: isNew, allowClosed: true, zeroWhenUnpriced: true, actor: "GHL booking message" }); // a real GHL update for this booking: the title's price wins, paid or not; no price in the title is $0
  autoFlagRescheduleFromTitle(db, sale); // the title says rescheduled, and there is an earlier dead booking: not a new close
  if (isNew) autoFlagQuickReschedule(db, sale);      // a re-booking right after the earlier one ended (or after a missed day) is that booking moved, not a new close
  sale.calendarId = calendarId || sale.calendarId || null;
  sale.syncedFromGHL = true;
  if (!sale.status) sale.status = "pending";
  if (sale.completed === undefined) sale.completed = false;
  if (sale.paid === undefined) sale.paid = false;
  return sale;
}

// Backward/forward-compatible accessor: some records may still use the old single employeeId shape.
// Who worked a job, for display: the techs, plus any manager who helped hands-on. A job worked ONLY by a manager reads "Ivan (manager)" instead
// of "Unassigned" (tips and car commission already included that manager; the screens just never said so).
function workedByLabel(s) {
  const techs = s.employeeNames && s.employeeNames !== "Unassigned" ? s.employeeNames : "";
  const mgrs = s.managerHelperNames || "";
  if (techs && mgrs) return `${techs} + ${mgrs} (manager)`;
  if (mgrs) return `${mgrs} (manager)`;
  return techs || "Unassigned";
}
function saleEmployeeIds(sale) {
  if (sale.employeeIds) return sale.employeeIds;
  return sale.employeeId ? [sale.employeeId] : [];
}
// Every upsell knows who personally sold it (employeeId OR managerId) — this resolves that
// into an actual display name so anyone looking at a job can see who upsold what.
function resolveUpsellNames(upsells, db) {
  return (upsells || []).map((u) => {
    let name = "Unassigned";
    if (u.employeeId) name = (db.employees.find((e) => e.id === u.employeeId) || {}).name || "Removed employee";
    else if (u.managerId) name = (db.managers.find((m) => m.id === u.managerId) || {}).name || "Removed manager";
    else if (u.salesRepId) name = `${u.salesRepName || "Removed rep"} (sales rep)`;
    return { ...u, attributedToName: name };
  });
}

// ---------- app setup ----------
const app = express();
app.disable("etag"); // this is what was actually causing 304 "not modified" responses on API calls
app.use(express.json());
try { liveOff = !!loadDB().liveOff; } catch (e) { /* first start: no data yet */ }

// Speed check (Owner > Shop details > Server speed): how long each request takes, and how long the server was frozen by one slow job. Kept in memory only.
const reqLog = [], lagLog = [];
let lagLast = Date.now();
setInterval(() => { const now = Date.now(), lag = Math.max(0, now - lagLast - 500); lagLast = now; lagLog.push([now, lag]); while (lagLog.length && now - lagLog[0][0] > 300000) lagLog.shift(); }, 500).unref();
app.use((req, res, next) => {
  if (!req.path.startsWith("/api/") || req.path === "/api/live") return next();
  const t0 = process.hrtime.bigint();
  res.on("finish", () => { reqLog.push([Date.now(), req.method + " " + ((req.route && req.route.path) || req.path), Number(process.hrtime.bigint() - t0) / 1e6]); if (reqLog.length > 4000) reqLog.splice(0, reqLog.length - 3000); });
  next();
});
app.use(express.urlencoded({ extended: true })); // some webhook senders (possibly GHL) post form-encoded, not JSON
app.use(cookieParser());
// Every /api response is dynamic data — never let the browser cache it. Without this,
// a browser can silently serve a stale cached response (HTTP 304) for things like the
// debug log, dashboard numbers, or job status, making "refresh" appear to do nothing.
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store, no-cache, must-revalidate");
  next();
});
app.use(express.static(path.join(__dirname, "public"), {
  // Always re-check the app's own files with the server, so a redeploy takes effect on the
  // very next open instead of a phone quietly running a stale copy of the old screen.
  setHeaders: (res, filePath) => { if (/\.(js|html|css)$/.test(filePath)) res.setHeader("Cache-Control", "no-cache"); },
}));

const AUTH_COOKIE = "sbn_auth";
const AUTH_MAX_AGE = 1000 * 60 * 60 * 24 * 365; // 1 year — stays logged in on a phone indefinitely

function toBase64Url(buf) {
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromBase64Url(str) {
  const b64 = str.replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(b64, "base64");
}
function signAuth(payload) {
  const data = toBase64Url(Buffer.from(JSON.stringify(payload)));
  const sig = toBase64Url(crypto.createHmac("sha256", SESSION_SECRET).update(data).digest());
  return `${data}.${sig}`;
}
function verifyAuth(token) {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expected = toBase64Url(crypto.createHmac("sha256", SESSION_SECRET).update(data).digest());
  if (sig !== expected) return null;
  try { return JSON.parse(fromBase64Url(data).toString()); } catch (e) { return null; }
}
function setAuthCookie(res, payload) {
  res.cookie(AUTH_COOKIE, signAuth(payload), { maxAge: AUTH_MAX_AGE, httpOnly: true, sameSite: "lax" });
}

// Every request gets req.auth populated from the signed cookie — no server-side session
// store involved, so logins survive server restarts and redeploys.
app.use((req, res, next) => {
  const auth = verifyAuth(req.cookies[AUTH_COOKIE]) || { role: null };
  if (auth.role && auth.role !== "owner") {
    if (!rolePeople) refreshRolePeople(loadDB());
    if (!(rolePeople[auth.role] && rolePeople[auth.role].has(auth.id))) refreshRolePeople(loadDB());        // maybe the file changed under us: look once more
    if (!(rolePeople[auth.role] && rolePeople[auth.role].has(auth.id))) { req.auth = { role: null }; return next(); }   // no longer in that role: treated as logged out
  }
  req.auth = auth;
  next();
});

// Before/after documentation — one walk-around clip per stage instead of a dozen separate
// stills. Accepts either video or a photo in that same slot, since not every phone/network
// makes video easy in the moment.
const PHOTO_SLOTS = ["walkaround"];
const photoStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, PHOTOS_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || "") || ".mp4";
    cb(null, `${req.params.saleId}-${req.body.stage}-${req.body.slot}-${newId()}${ext}`);
  },
});
const photoUpload = multer({
  storage: photoStorage,
  limits: { fileSize: 300 * 1024 * 1024 }, // 300MB - a real walk-around video needs real room
  fileFilter: (req, file, cb) => {
    if (!/^image\/|^video\//.test(file.mimetype)) return cb(new Error("Only image or video files are allowed."));
    cb(null, true);
  },
});

app.post("/api/sales/:saleId/photos", requireEmployee, photoUpload.single("photo"), (req, res) => {
  const db = loadDB();
  const sale = db.sales.find((s) => s.id === req.params.saleId);
  if (!sale) return res.status(404).json({ error: "Job not found." });
  const { stage, slot } = req.body;
  if (!["before", "after"].includes(stage)) return res.status(400).json({ error: "stage must be 'before' or 'after'." });
  if (!PHOTO_SLOTS.includes(slot)) return res.status(400).json({ error: "Invalid photo slot." });
  if (!req.file) return res.status(400).json({ error: "No photo file received." });

  if (!sale.photos) sale.photos = { before: {}, after: {} };
  if (!sale.photos[stage]) sale.photos[stage] = {};
  // Replacing an existing photo in this slot — delete the old file so they don't pile up.
  const existing = sale.photos[stage][slot];
  if (existing) {
    const oldPath = path.join(PHOTOS_DIR, existing);
    if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
  }
  sale.photos[stage][slot] = req.file.filename;
  saveDB(db);
  res.json({ ok: true, filename: req.file.filename });
});

app.delete("/api/sales/:saleId/photos/:stage/:slot", requireEmployee, (req, res) => {
  const db = loadDB();
  const sale = db.sales.find((s) => s.id === req.params.saleId);
  if (!sale) return res.status(404).json({ error: "Job not found." });
  const { stage, slot } = req.params;
  const filename = sale.photos && sale.photos[stage] && sale.photos[stage][slot];
  if (filename) {
    const filePath = path.join(PHOTOS_DIR, filename);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    sale.photos[stage][slot] = null;
    saveDB(db);
  }
  res.json({ ok: true });
});

// Serves an actual photo file - requires login, same as everything else in this app.
app.get("/api/photos/:filename", requireEmployee, (req, res) => {
  const filePath = path.join(PHOTOS_DIR, req.params.filename);
  if (!filePath.startsWith(PHOTOS_DIR)) return res.status(400).end(); // guards against path traversal
  if (!fs.existsSync(filePath)) return res.status(404).end();
  res.sendFile(filePath);
});

function requireOwner(req, res, next) {
  if (req.auth.role === "owner") return next();
  return res.status(401).json({ error: "Owner login required." });
}
function requireManager(req, res, next) {
  if (req.auth.role === "manager" || req.auth.role === "owner") return next();
  return res.status(401).json({ error: "Manager login required." });
}
function requireEmployee(req, res, next) {
  if (req.auth.role === "employee" || req.auth.role === "manager" || req.auth.role === "owner") return next();
  return res.status(401).json({ error: "Login required." });
}
function requireSales(req, res, next) {
  if (req.auth.role === "sales" || req.auth.role === "owner") return next();
  return res.status(401).json({ error: "Sales login required." });
}
// Any logged-in role at all - used specifically for shared things like notes, where a
// sales rep needs the same access as everyone else without also opening up unrelated
// things like upsells or photo uploads that they were never asked to have.
function requireAnyStaff(req, res, next) {
  if (["employee", "manager", "owner", "sales"].includes(req.auth.role)) return next();
  return res.status(401).json({ error: "Login required." });
}

// Live updates (see saveDB). Staff only; the stream carries just a counter.
app.get("/api/live", requireAnyStaff, (req, res) => {
  if (liveOff) return res.status(204).end();
  res.set({ "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" });
  res.flushHeaders();
  res.write(`retry: 5000\ndata: ${dataRev}\n\n`);
  liveClients.add(res);
  const hb = setInterval(() => { try { res.write(": hb\n\n"); } catch (e) {} }, 20000);
  req.on("close", () => { clearInterval(hb); liveClients.delete(res); });
});
app.get("/api/rev", requireAnyStaff, (req, res) => res.json({ rev: dataRev, live: !liveOff }));
app.post("/api/owner/live-toggle", requireOwner, (req, res) => {
  const db = loadDB(); db.liveOff = !((req.body || {}).on); liveOff = db.liveOff; saveDB(db, true);
  if (liveOff) { for (const r of liveClients) { try { r.end(); } catch (e) {} } liveClients.clear(); }
  res.json({ ok: true, live: !liveOff });
});
app.get("/api/owner/server-health", requireOwner, (req, res) => {
  const now = Date.now(), hour = reqLog.filter((r) => now - r[0] <= 3600000), ms = hour.map((r) => r[2]).sort((a, b) => a - b), pct = (q) => (ms.length ? Math.round(ms[Math.min(ms.length - 1, Math.floor(ms.length * q))]) : 0);
  let bytes = 0; try { bytes = fs.statSync(DB_PATH).size; } catch (e) {}
  const t0 = Date.now(), db = loadDB(), loadMs = Date.now() - t0, by = {};
  hour.forEach((r) => { const k = r[1]; by[k] = by[k] || { path: k, calls: 0, totalMs: 0, maxMs: 0 }; by[k].calls++; by[k].totalMs += r[2]; by[k].maxMs = Math.max(by[k].maxMs, r[2]); });
  const lags = lagLog.map((x) => x[1]), froze = lags.filter((x) => x > 200);
  res.json({
    dbMB: Math.round(bytes / 1048576 * 10) / 10, loadMs, jobs: (db.sales || []).length, edits: (db.auditLog || []).length,
    requests: hour.length, typicalMs: pct(0.5), slowMs: pct(0.95), worstMs: ms.length ? Math.round(ms[ms.length - 1]) : 0,
    froze: froze.length, frozeWorstMs: lags.length ? Math.max(...lags) : 0, sampleMinutes: lagLog.length ? Math.round((now - lagLog[0][0]) / 60000) : 0,
    screens: liveClients.size, live: !liveOff, sweeping: valueSweeping, valueBusy,
    heavy: Object.values(by).sort((a, b) => b.totalMs - a.totalMs).slice(0, 6).map((x) => ({ path: x.path, calls: x.calls, totalSec: Math.round(x.totalMs / 100) / 10, maxMs: Math.round(x.maxMs) })),
    slowest: hour.slice().sort((a, b) => b[2] - a[2]).slice(0, 5).map((r) => ({ path: r[1], ms: Math.round(r[2]), minutesAgo: Math.round((now - r[0]) / 60000) })),
  });
});

// ---------- session / login ----------
// Public and harmless - just lets the screen confirm it's on the same release as the server.
app.get("/api/version", (req, res) => res.json({ build: BUILD, ...(STAGING ? { staging: true } : {}) }));

app.get("/api/session", (req, res) => {
  const db = loadDB();
  if (req.auth.role === "owner") return res.json({ role: "owner", shopLocation: SHOP_LOCATION_LABEL });
  if (req.auth.role === "manager") {
    const mgr = db.managers.find((m) => m.id === req.auth.id);
    if (mgr) return res.json({ role: "manager", managerId: mgr.id, name: mgr.name, shopLocation: SHOP_LOCATION_LABEL });
  }
  if (req.auth.role === "employee") {
    const emp = db.employees.find((e) => e.id === req.auth.id);
    if (emp) return res.json({ role: "employee", employeeId: emp.id, name: emp.name, shopLocation: SHOP_LOCATION_LABEL });
  }
  if (req.auth.role === "sales") {
    const rep = db.salesReps.find((r) => r.id === req.auth.id);
    if (rep) return res.json({ role: "sales", salesRepId: rep.id, name: rep.name, shopLocation: SHOP_LOCATION_LABEL });
  }
  return res.json({ role: null, ownerPinSet: !!db.ownerPinHash, shopLocation: SHOP_LOCATION_LABEL });
});

app.post("/api/setup/owner-pin", (req, res) => {
  const db = loadDB();
  if (db.ownerPinHash) return res.status(400).json({ error: "Owner PIN already set." });
  const { pin } = req.body;
  if (!pin || String(pin).length < 4) return res.status(400).json({ error: "PIN must be at least 4 digits." });
  db.ownerPinHash = hash(pin);
  saveDB(db);
  setAuthCookie(res, { role: "owner" });
  res.json({ ok: true });
});

app.post("/api/login", (req, res) => {
  const db = loadDB();
  const { pin } = req.body;
  if (db.ownerPinHash && hash(pin) === db.ownerPinHash) {
    setAuthCookie(res, { role: "owner" });
    return res.json({ role: "owner" });
  }
  const mgr = db.managers.find((m) => m.pinHash === hash(pin));
  if (mgr) {
    setAuthCookie(res, { role: "manager", id: mgr.id });
    return res.json({ role: "manager", managerId: mgr.id, name: mgr.name });
  }
  const emp = db.employees.find((e) => e.pinHash === hash(pin));
  if (emp) {
    setAuthCookie(res, { role: "employee", id: emp.id });
    return res.json({ role: "employee", employeeId: emp.id, name: emp.name });
  }
  const rep = db.salesReps.find((r) => r.pinHash === hash(pin));
  if (rep) {
    setAuthCookie(res, { role: "sales", id: rep.id });
    return res.json({ role: "sales", salesRepId: rep.id, name: rep.name });
  }
  return res.status(401).json({ error: "Incorrect PIN." });
});

app.post("/api/logout", (req, res) => {
  res.clearCookie(AUTH_COOKIE);
  res.json({ ok: true });
});

// ---------- employees (owner or manager can manage; employee can read own record) ----------
app.get("/api/employees", requireManager, (req, res) => {
  const db = loadDB();
  if (req.auth.role !== "owner") return res.json(db.employees.map((e) => ({ id: e.id, name: e.name })));   // a manager gets names only: pay is the owner's business
  res.json(db.employees.map((e) => ({
    id: e.id, name: e.name, initials: e.initials || "", titleTags: staffTags(e), tagClashes: staffClashes(db, e), commissionRate: e.commissionRate, walkInCommissionRate: e.walkInCommissionRate || 0,
    payType: e.payType || null, salaryPerPeriod: e.salaryPerPeriod || 0, hourlyRate: e.hourlyRate || 0, carCommissionRate: e.carCommissionRate || 0,
  })));
});

app.post("/api/employees", requireManager, (req, res) => {
  const db = loadDB();
  if (req.auth.role !== "owner") {                        // a manager can add a person with a name and a PIN. Pay, rates and initials are the owner's alone.
    const b = req.body || {}, extra = Object.keys(b).filter((k) => !["name", "pin"].includes(k) && b[k] !== "" && b[k] != null);
    if (extra.length) return res.status(403).json({ error: "Only the owner can set pay or initials." });
    const nm = String(b.name || "").trim(); if (!nm || nm.length > 60) return res.status(400).json({ error: "Enter the person's name." });
    if (!/^\d{4,12}$/.test(String(b.pin || ""))) return res.status(400).json({ error: "The PIN has to be 4 to 12 digits." });
    const emp = { id: newId(), initials: "", name: nm, commissionRate: 0, walkInCommissionRate: 0, pinHash: hash(String(b.pin)), payType: null, salaryPerPeriod: 0, hourlyRate: 0, carCommissionRate: 0 };
    db.employees.push(emp); saveDB(db); return res.json({ id: emp.id, name: emp.name });
  }
  const { name, commissionRate, walkInCommissionRate, pin, payType, salaryPerPeriod, hourlyRate, carCommissionRate } = req.body;
  if (!name || !pin) return res.status(400).json({ error: "Name and PIN are required." });
  const ini = cleanStaffInitials(db, req.body.initials, null); if (ini.error) return res.status(400).json({ error: ini.error });
  const emp = {
    initials: ini.value,
    id: newId(), name: name.trim(), commissionRate: parseFloat(commissionRate) || 0, walkInCommissionRate: parseFloat(walkInCommissionRate) || 0, pinHash: hash(pin),
    payType: ["salary", "hourly", "commission"].includes(payType) ? payType : null,
    salaryPerPeriod: parseFloat(salaryPerPeriod) || 0, hourlyRate: parseFloat(hourlyRate) || 0, carCommissionRate: parseFloat(carCommissionRate) || 0,
  };
  db.employees.push(emp);
  saveDB(db);
  res.json({ id: emp.id, name: emp.name, commissionRate: emp.commissionRate, walkInCommissionRate: emp.walkInCommissionRate, payType: emp.payType, salaryPerPeriod: emp.salaryPerPeriod, hourlyRate: emp.hourlyRate, carCommissionRate: emp.carCommissionRate });
});

app.patch("/api/employees/:id", requireManager, (req, res) => {
  const db = loadDB();
  const emp = db.employees.find((e) => e.id === req.params.id);
  if (!emp) return res.status(404).json({ error: "Not found." });
  if (req.auth.role !== "owner") {                        // a manager can reset a PIN, and that is all
    const b = req.body || {}, keys = Object.keys(b).filter((k) => b[k] !== undefined);
    if (keys.length !== 1 || keys[0] !== "pin") return res.status(403).json({ error: "Managers can only reset a PIN. Everything else is the owner's." });
    if (!/^\d{4,12}$/.test(String(b.pin))) return res.status(400).json({ error: "The PIN has to be 4 to 12 digits." });
    emp.pinHash = hash(String(b.pin)); saveDB(db); return res.json({ ok: true });
  }
  if (req.body.name) emp.name = req.body.name.trim();
  if (req.body.commissionRate !== undefined) emp.commissionRate = parseFloat(req.body.commissionRate) || 0;
  if (req.body.walkInCommissionRate !== undefined) emp.walkInCommissionRate = parseFloat(req.body.walkInCommissionRate) || 0;
  if (req.body.payType !== undefined) emp.payType = ["salary", "hourly", "commission"].includes(req.body.payType) ? req.body.payType : null;
  if (req.body.salaryPerPeriod !== undefined) emp.salaryPerPeriod = parseFloat(req.body.salaryPerPeriod) || 0;
  if (req.body.hourlyRate !== undefined) emp.hourlyRate = parseFloat(req.body.hourlyRate) || 0;
  if (req.body.carCommissionRate !== undefined) emp.carCommissionRate = parseFloat(req.body.carCommissionRate) || 0;
  if (req.body.initials !== undefined) { const ini = cleanStaffInitials(db, req.body.initials, emp.id); if (ini.error) return res.status(400).json({ error: ini.error }); emp.initials = ini.value; }
  if (req.body.pin) emp.pinHash = hash(req.body.pin);
  saveDB(db);
  res.json({ ok: true, initials: emp.initials || "", titleTags: staffTags(emp), tagClashes: staffClashes(db, emp) });
});

// Removing a person never destroys them: the whole record (PIN, pay settings, initials) goes to "Removed people", where the owner can bring them back. Their jobs, attendance and tips stay
// where they are, still pointing at their id, so a person brought back is whole again.
function archivePerson(db, type, person, req) {
  if (!person) return;
  db.removedPeople = db.removedPeople || [];
  db.removedPeople.unshift({ key: newId(), type, id: person.id, name: person.name, removedAt: new Date().toISOString(), removedBy: "Owner", record: JSON.parse(JSON.stringify(person)) });
  db.removedPeople = db.removedPeople.slice(0, 500);
  if (!db.auditLog) db.auditLog = [];
  db.auditLog.unshift({ id: newId(), timestamp: new Date().toISOString(), actor: "Owner", saleId: null, car: person.name, field: `${type === "salesrep" ? "Sales rep" : type === "manager" ? "Manager" : "Employee"} removed`, oldValue: person.name, newValue: "kept in Removed people" });
  db.auditLog = db.auditLog.slice(0, AUDIT_KEEP);
}
app.delete("/api/employees/:id", requireOwner, (req, res) => {
  const db = loadDB();
  archivePerson(db, "employee", db.employees.find((e) => e.id === req.params.id), req);
  db.employees = db.employees.filter((e) => e.id !== req.params.id);
  saveDB(db);
  res.json({ ok: true });
});

// Promotes a tech to manager WITHOUT losing anything they've logged. A person's history is
// attached to their ROLE, not just their name - upsells point at an "employee" or a "manager",
// and so do walk-in closes, tips and attendance - so simply moving the record would orphan all
// of it and wipe their pay history. The person keeps the same id, PIN and pay setup, and every
// reference to them is rewritten to the manager side in one pass (saved once: all or nothing).
function promoteEmployeeToManager(db, empId) {
  const emp = db.employees.find((e) => e.id === empId);
  if (!emp) return null;
  const moved = { upsells: 0, cars: 0, walkIns: 0, tips: 0, attendanceDays: 0 };

  db.managers.push({ ...emp, promotedFromEmployeeAt: new Date().toISOString() });
  db.employees = db.employees.filter((e) => e.id !== empId);

  db.sales.forEach((s) => {
    (s.upsells || []).forEach((u) => {
      if (u.employeeId === empId) { u.employeeId = null; u.managerId = empId; moved.upsells++; }
    });
    // "Techs who worked this car" becomes "Managers who also helped". Both count toward a car's
    // split (tips, car commission), so everyone else's share stays exactly what it was.
    const techIds = saleEmployeeIds(s);
    if (techIds.includes(empId)) {
      s.employeeIds = techIds.filter((id) => id !== empId);
      if (s.employeeId === empId) s.employeeId = null;
      s.employeeNames = s.employeeIds.map((id) => (db.employees.find((e) => e.id === id) || {}).name).filter(Boolean).join(", ") || "Unassigned";
      s.managerHelperIds = [...new Set([...(s.managerHelperIds || []), empId])];
      s.managerHelperNames = s.managerHelperIds.map((id) => (db.managers.find((m) => m.id === id) || {}).name).filter(Boolean).join(", ");
      moved.cars++;
    }
    if (s.walkInClosedByType === "employee" && s.walkInClosedById === empId) { s.walkInClosedByType = "manager"; moved.walkIns++; }
  });
  db.tips.forEach((t) => (t.split || []).forEach((sp) => {
    if (sp.personType === "employee" && sp.personId === empId) { sp.personType = "manager"; moved.tips++; }
  }));
  db.attendance.forEach((a) => {
    if (a.personType === "employee" && a.personId === empId) { a.personType = "manager"; moved.attendanceDays++; }
  });
  db.cashEntries.forEach((c) => { if (c.enteredByType === "employee" && c.enteredById === empId) c.enteredByType = "manager"; });
  return moved;
}

// The reverse of promoting: moves a manager to the tech side WITHOUT losing anything they've logged. Same id, PIN and pay setup; every reference to them
// is rewritten to the tech side in one pass (saved once: all or nothing), so their pay history comes with them exactly as it does the other way round.
function demoteManagerToEmployee(db, mgrId) {
  const mgr = db.managers.find((m) => m.id === mgrId);
  if (!mgr) return null;
  const moved = { upsells: 0, cars: 0, walkIns: 0, tips: 0, attendanceDays: 0 };
  const { promotedFromEmployeeAt, ...rest } = mgr;
  db.employees.push({ ...rest, demotedFromManagerAt: new Date().toISOString() });
  db.managers = db.managers.filter((m) => m.id !== mgrId);
  db.sales.forEach((s) => {
    (s.upsells || []).forEach((u) => {
      if (u.managerId === mgrId) { u.managerId = null; u.employeeId = mgrId; moved.upsells++; }
    });
    // "Managers who also helped" becomes "Techs who worked this car". Both count toward a car's split (tips, car commission), so everyone else's share is unchanged.
    if ((s.managerHelperIds || []).includes(mgrId)) {
      s.managerHelperIds = s.managerHelperIds.filter((id) => id !== mgrId);
      s.managerHelperNames = s.managerHelperIds.map((id) => (db.managers.find((m) => m.id === id) || {}).name).filter(Boolean).join(", ");
      s.employeeIds = [...new Set([...saleEmployeeIds(s), mgrId])];
      s.employeeNames = s.employeeIds.map((id) => (db.employees.find((e) => e.id === id) || {}).name).filter(Boolean).join(", ") || "Unassigned";
      moved.cars++;
    }
    if (s.walkInClosedByType === "manager" && s.walkInClosedById === mgrId) { s.walkInClosedByType = "employee"; moved.walkIns++; }
  });
  db.tips.forEach((t) => (t.split || []).forEach((sp) => {
    if (sp.personType === "manager" && sp.personId === mgrId) { sp.personType = "employee"; moved.tips++; }
  }));
  db.attendance.forEach((a) => {
    if (a.personType === "manager" && a.personId === mgrId) { a.personType = "employee"; moved.attendanceDays++; }
  });
  db.cashEntries.forEach((c) => { if (c.enteredByType === "manager" && c.enteredById === mgrId) c.enteredByType = "employee"; });
  return moved;
}

// Owner only. They lose manager access at once (the next thing they do signs them out), and the same PIN then signs them in as a tech.
// Refused if another person already uses that PIN: login takes the first match, so two people sharing a PIN could never both sign in as themselves.
app.post("/api/managers/:id/demote-to-employee", requireOwner, (req, res) => {
  const db = loadDB();
  const mgr = db.managers.find((m) => m.id === req.params.id);
  if (!mgr) return res.status(404).json({ error: "Manager not found." });
  const clash = [...db.employees.map((e) => ({ n: e.name, h: e.pinHash })), ...db.salesReps.map((r) => ({ n: r.name, h: r.pinHash })), ...db.managers.filter((m) => m.id !== mgr.id).map((m) => ({ n: m.name, h: m.pinHash }))].find((x) => x.h === mgr.pinHash);
  if (clash) return res.status(400).json({ error: `${clash.n} already uses ${mgr.name}'s PIN. Change one of the two PINs first, then try again.` });
  const name = mgr.name;
  const moved = demoteManagerToEmployee(db, req.params.id);
  saveDB(db);
  res.json({ ok: true, name, moved });
});

// Owner only. If they're logged in as an employee at that moment, the app just sends them back
// to the login screen, and the same PIN then signs them in as a manager.
app.post("/api/employees/:id/promote-to-manager", requireOwner, (req, res) => {
  const db = loadDB();
  const emp = db.employees.find((e) => e.id === req.params.id);
  if (!emp) return res.status(404).json({ error: "Employee not found." });
  const name = emp.name;
  const moved = promoteEmployeeToManager(db, req.params.id);
  saveDB(db);
  res.json({ ok: true, name, moved });
});

// ---------- managers (owner only to manage) ----------
app.get("/api/managers", requireOwner, (req, res) => {
  const db = loadDB();
  res.json(db.managers.map((m) => ({
    id: m.id, name: m.name, initials: m.initials || "", titleTags: staffTags(m), tagClashes: staffClashes(db, m), commissionRate: m.commissionRate || 0, walkInCommissionRate: m.walkInCommissionRate || 0,
    payType: m.payType || null, salaryPerPeriod: m.salaryPerPeriod || 0, hourlyRate: m.hourlyRate || 0, carCommissionRate: m.carCommissionRate || 0,
    extraCarRate: m.extraCarRate || 0, extraCarDays: Array.isArray(m.extraCarDays) ? m.extraCarDays : [],
  })));
});

app.post("/api/managers", requireOwner, (req, res) => {
  const db = loadDB();
  const { name, pin, commissionRate, walkInCommissionRate, payType, salaryPerPeriod, hourlyRate, carCommissionRate } = req.body;
  const ini = cleanStaffInitials(db, req.body.initials, null); if (ini.error) return res.status(400).json({ error: ini.error });
  if (!name || !pin) return res.status(400).json({ error: "Name and PIN are required." });
  const mgr = {
    id: newId(), initials: ini.value, name: name.trim(), pinHash: hash(pin), commissionRate: parseFloat(commissionRate) || 0, walkInCommissionRate: parseFloat(walkInCommissionRate) || 0,
    payType: ["salary", "hourly", "commission"].includes(payType) ? payType : null,
    salaryPerPeriod: parseFloat(salaryPerPeriod) || 0, hourlyRate: parseFloat(hourlyRate) || 0, carCommissionRate: parseFloat(carCommissionRate) || 0,
  };
  db.managers.push(mgr);
  saveDB(db);
  res.json({ id: mgr.id, name: mgr.name, commissionRate: mgr.commissionRate, walkInCommissionRate: mgr.walkInCommissionRate, payType: mgr.payType, salaryPerPeriod: mgr.salaryPerPeriod, hourlyRate: mgr.hourlyRate, carCommissionRate: mgr.carCommissionRate });
});

app.patch("/api/managers/:id", requireOwner, (req, res) => {
  const db = loadDB();
  const mgr = db.managers.find((m) => m.id === req.params.id);
  if (!mgr) return res.status(404).json({ error: "Not found." });
  if (req.body.commissionRate !== undefined) mgr.commissionRate = parseFloat(req.body.commissionRate) || 0;
  if (req.body.walkInCommissionRate !== undefined) mgr.walkInCommissionRate = parseFloat(req.body.walkInCommissionRate) || 0;
  if (req.body.payType !== undefined) mgr.payType = ["salary", "hourly", "commission"].includes(req.body.payType) ? req.body.payType : null;
  if (req.body.salaryPerPeriod !== undefined) mgr.salaryPerPeriod = parseFloat(req.body.salaryPerPeriod) || 0;
  if (req.body.hourlyRate !== undefined) mgr.hourlyRate = parseFloat(req.body.hourlyRate) || 0;
  if (req.body.carCommissionRate !== undefined) mgr.carCommissionRate = parseFloat(req.body.carCommissionRate) || 0;
  if (req.body.extraCarRate !== undefined) {
    const r = Number(req.body.extraCarRate); if (!isFinite(r) || r < 0 || r > 100) return res.status(400).json({ error: "The extra car commission is a percent from 0 to 100." });
    mgr.extraCarRate = Math.round(r * 100) / 100;
    if (mgr.extraCarRate > 0 && req.body.extraCarDays === undefined && !(Array.isArray(mgr.extraCarDays) && mgr.extraCarDays.length)) mgr.extraCarDays = [0];     // Sunday unless told otherwise
  }
  if (req.body.extraCarDays !== undefined) {
    const d = req.body.extraCarDays; if (!Array.isArray(d) || d.some((x) => !Number.isInteger(x) || x < 0 || x > 6)) return res.status(400).json({ error: "Pick days of the week." });
    mgr.extraCarDays = [...new Set(d)].sort();
  }
  if (req.body.initials !== undefined) { const ini = cleanStaffInitials(db, req.body.initials, mgr.id); if (ini.error) return res.status(400).json({ error: ini.error }); mgr.initials = ini.value; }
  if (req.body.pin) mgr.pinHash = hash(req.body.pin);
  saveDB(db);
  res.json({ ok: true, initials: mgr.initials || "", titleTags: staffTags(mgr), tagClashes: staffClashes(db, mgr) });
});

app.delete("/api/managers/:id", requireOwner, (req, res) => {
  const db = loadDB();
  archivePerson(db, "manager", db.managers.find((m) => m.id === req.params.id), req);
  db.managers = db.managers.filter((m) => m.id !== req.params.id);
  saveDB(db);
  res.json({ ok: true });
});

// ---------- sales reps (owner only to manage) — the person who CLOSED the deal, distinct from
// the techs who worked it and the managers who mark it arrived/no-show. Their commission
// depends on that arrived mark, so they get no ability to touch job status themselves. ----------
// =====================================================================================================================================
// TEXTS TO SALES REPS (phase 1: missed appointments)
// The tracker decides WHEN and WHO; GHL does the actual texting. For each text the tracker sends a small JSON message to a GHL "inbound webhook"
// workflow (set in Settings), and that workflow sends the text. Everything is kept in a durable queue (it survives a restart), failed sends are
// retried, and every text, sent or not, is written to a log the owner can read. Nothing is sent until the owner adds the address AND switches it on.
// =====================================================================================================================================
const TEXT_DELAY_NOSHOW_MS = Number(process.env.TEXT_DELAY_NOSHOW_MS ?? 20000);      // a mis-tapped No-show can be undone before anyone is texted
const TEXT_DELAY_CANCEL_MS = Number(process.env.TEXT_DELAY_CANCEL_MS ?? 180000);     // a GHL "cancel" might really be a reschedule: wait and re-check
const TEXT_POLL_MS = Number(process.env.TEXT_POLL_MS ?? 15000);
const TEXT_RETRY_SECONDS = String(process.env.TEXT_RETRY_SECONDS || "60,300,900").split(",").map((n) => Number(n)).filter((n) => n > 0);
const TEXT_LOG_MAX = 300;
const FOLLOWUP_TIME_SCALE = Number(process.env.FOLLOWUP_TIME_SCALE ?? 1);          // tests only: makes "1 hour" take seconds


function normalizePhone(input) {                      // US numbers only: returns +1XXXXXXXXXX, or null if it isn't one
  const d = String(input || "").replace(/\D/g, "");
  if (d.length === 10) return "+1" + d;
  if (d.length === 11 && d[0] === "1") return "+" + d;
  return null;
}
function fmtPhone(e164) {
  const d = String(e164 || "").replace(/\D/g, "").slice(-10);
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : String(e164 || "");
}
const fmtEasternTime = (iso) => new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
// "DG 2026 Toyota Corolla AllAroundTInt 485-50depo" -> "2026 Toyota Corolla AllAroundTInt" (the rep's initials and the price/deposit don't belong in a text)
function cleanCarForText(car) {
  let t = String(car || "").replace(/\s+/g, " ").trim();
  t = t.replace(/^[A-Za-z]{2,3}\s+(?=\d{4}\b)/, "");
  t = t.replace(/\s*[-–]?\s*\$?\d{2,5}\s*\$?\s*[-–]\s*\$?\d{1,5}\s*\$?\s*(depo|deposit)\w*/ig, "");
  t = t.replace(/\s*\b\d{2,5}\$/g, "").replace(/\s*\$\d[\d,]*(\.\d+)?/g, "");
  t = t.replace(/\s{2,}/g, " ").trim();
  return t.length > 60 ? t.slice(0, 57).trim() + "..." : t;
}
function textWebhookUrl(db) { return (db.textSettings && db.textSettings.webhookUrl) || process.env.REP_TEXT_WEBHOOK_URL || ""; }
function maskUrl(u) { try { const x = new URL(u); return `${x.origin}/…${u.slice(-6)}`; } catch (e) { return ""; } }
function validWebhookUrl(u) {
  try { const x = new URL(u); return x.protocol === "https:" || (x.protocol === "http:" && ["localhost", "127.0.0.1"].includes(x.hostname)); } catch (e) { return false; }
}

function logText(db, entry) {
  if (!db.textLog) db.textLog = [];
  const e = { id: newId(), at: new Date().toISOString(), attempts: 0, ...entry };
  db.textLog.unshift(e);
  if (db.textLog.length > TEXT_LOG_MAX) db.textLog = db.textLog.filter((x, i) => i < TEXT_LOG_MAX || x.status === "pending");
  return e;
}
function scheduleTextRun(ms) { const t = setTimeout(() => { processTextQueue().catch(() => {}); }, Math.min(ms + 100, 2147000000)); if (t.unref) t.unref(); }

function composeMissedText(sale, kind, prefix) {
  const label = `SBN ${SHOP_LOCATION_LABEL}`, who = sale.customerName || "A customer", car = cleanCarForText(sale.car), time = fmtEasternTime(sale.date);
  const num = normalizePhone(sale.customerPhone), call = num ? fmtPhone(num) : "";
  if (kind === "cancelled") return `${label}: ${prefix}CANCELLED - ${who}, ${car}, was ${time} today.${call ? ` Call to rebook: ${call}.` : " No phone on file."}`;
  return `${label}: ${prefix}MISSED - ${who}, ${car}, was due ${time} today.${call ? ` Call ${call}.` : " No phone on file."}`;
}

// Called when a job turns No-show or Cancelled. Only today's appointments, only once per job, only when the owner has switched texts on.
function maybeQueueMissedText(db, sale, newStatus) {
  const ts = db.textSettings || {};
  if (!ts.enabled || sale.missedTextAt || redoFree(sale)) return;
  if (!sale.date || EASTERN_DAY_FMT.format(new Date(sale.date)) !== EASTERN_DAY_FMT.format(new Date())) return;
  const kind = newStatus === "cancelled" ? "cancelled" : "no_show";
  const rep = sale.salesRepId ? db.salesReps.find((r) => r.id === sale.salesRepId) : null;
  const base = { kind, saleId: sale.id, customerName: sale.customerName || "", car: cleanCarForText(sale.car) };
  sale.missedTextAt = new Date().toISOString();
  if (!textWebhookUrl(db)) { logText(db, { ...base, toName: rep ? rep.name : "", status: "skipped", reason: "No GHL address is set yet." }); return; }
  let toPhone = rep && rep.phone ? rep.phone : "", toName = rep ? rep.name : "", prefix = "";
  if (!toPhone && ts.fallbackPhone) { toPhone = ts.fallbackPhone; toName = "Fallback number"; prefix = rep ? `(${rep.name} has no phone saved) ` : "(no sales rep on this job) "; }
  if (!toPhone) { logText(db, { ...base, toName: rep ? rep.name : "(no rep)", status: "skipped", reason: rep ? `${rep.name} has no phone number saved, and there is no fallback number.` : "No sales rep on this job, and there is no fallback number." }); return; }
  const delay = kind === "cancelled" ? TEXT_DELAY_CANCEL_MS : TEXT_DELAY_NOSHOW_MS;
  logText(db, { ...base, toName, toPhone, message: composeMissedText(sale, kind, prefix), status: "pending", nextAt: Date.now() + delay });
  scheduleTextRun(delay);
}

let textsProcessing = false;
async function processTextQueue() {
  if (textsProcessing) return;
  textsProcessing = true;
  try {
    for (let guard = 0; guard < 50; guard++) {
      let db = loadDB();
      const due = (db.textLog || []).filter((x) => x.status === "pending" && x.nextAt <= Date.now()).pop();     // oldest first (the log is newest-first)
      if (!due) break;
      const url = textWebhookUrl(db), sale = due.saleId ? db.sales.find((s) => s.id === due.saleId) : null;
      const finish = (patch) => { const d2 = loadDB(), e = (d2.textLog || []).find((x) => x.id === due.id); if (e) { Object.assign(e, patch); saveDB(d2); } };
      if (due.kind !== "test" && !(db.textSettings && db.textSettings.enabled)) { finish({ status: "skipped", reason: "Texts were switched OFF before it was sent." }); continue; }
      // Re-check just before sending: has the job gone back to how it was (an undone mis-tap, or a reschedule)?
      if ((due.kind === "no_show" || due.kind === "cancelled") && sale && sale.status !== due.kind) {
        const d2 = loadDB(), s2 = d2.sales.find((x) => x.id === due.saleId); if (s2) s2.missedTextAt = null; saveDB(d2);
        finish({ status: "skipped", reason: due.kind === "no_show" ? "It was changed back before the text went out." : "No longer cancelled (probably rescheduled), so no text was sent." });
        continue;
      }
      if (!url) { finish({ status: "skipped", reason: "No GHL address is set." }); continue; }
      const payload = { source: "sbn-tracker", location: SHOP_LOCATION_LABEL, kind: due.kind === "no_show" ? "missed_appointment" : due.kind === "cancelled" ? "cancelled_appointment" : due.kind,
        toName: due.toName, toPhone: due.toPhone, message: due.message, customerName: due.customerName || due.contactName || "", customerPhone: sale ? (normalizePhone(sale.customerPhone) || "") : (due.contactPhone || ""), car: due.car || "",
        appointmentTime: sale ? sale.date : "", appointmentTimeEastern: sale && sale.date ? fmtEasternTime(sale.date) : "", saleId: due.saleId || "", ...(due.kind === "follow_up" ? { contactId: due.contactId || "", note: due.note || "", dueAt: due.dueAt || "" } : {}) };
      try {
        const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), signal: AbortSignal.timeout(8000) });
        if (!r.ok) throw new Error(`GHL answered ${r.status}`);
        finish({ status: "sent", sentAt: new Date().toISOString(), attempts: (due.attempts || 0) + 1, reason: "" });
      } catch (e) {
        const attempts = (due.attempts || 0) + 1, wait = TEXT_RETRY_SECONDS[attempts - 1];
        const why = String((e && e.cause && e.cause.code) || (e && e.message) || e).slice(0, 120);
        if (wait) finish({ attempts, nextAt: Date.now() + wait * 1000, reason: `Retrying: ${why}` });
        else finish({ status: "failed", attempts, reason: `Gave up after ${attempts} tries: ${why}` });
        if (wait) scheduleTextRun(wait * 1000);
      }
    }
  } finally { textsProcessing = false; }
}
const textTimer = setInterval(() => { processTextQueue().catch(() => {}); }, TEXT_POLL_MS);
if (textTimer.unref) textTimer.unref();

function textsView(db) {
  const ts = db.textSettings || {}, url = textWebhookUrl(db), log = db.textLog || [];
  const lastSent = log.find((x) => x.status === "sent");
  return { enabled: !!ts.enabled, webhookConfigured: !!url, webhookMasked: url ? maskUrl(url) : "", webhookFromEnv: !!(!ts.webhookUrl && process.env.REP_TEXT_WEBHOOK_URL),
    fallbackPhone: ts.fallbackPhone || "", fallbackDisplay: ts.fallbackPhone ? fmtPhone(ts.fallbackPhone) : "", lastSentAt: lastSent ? lastSent.sentAt : null,
    pending: log.filter((x) => x.status === "pending").length, followUpsWaiting: log.filter((x) => x.status === "pending" && x.kind === "follow_up").length, failed: log.slice(0, 50).filter((x) => x.status === "failed").length,
    log: log.slice(0, 25).map((x) => ({ id: x.id, at: x.at, kind: x.kind, toName: x.toName || "", toDisplay: x.toPhone ? fmtPhone(x.toPhone) : "", customerName: x.customerName || x.contactName || "", car: x.car || "", message: x.message || "", dueAt: x.dueAt || null, status: x.status, attempts: x.attempts || 0, reason: x.reason || "", sentAt: x.sentAt || null })) };
}
app.get("/api/owner/texts", requireOwner, (req, res) => res.json(textsView(loadDB())));
app.put("/api/owner/texts", requireOwner, (req, res) => {
  const db = loadDB(), ts = db.textSettings, b = req.body || {};
  if (b.webhookUrl !== undefined) {
    const u = String(b.webhookUrl).trim();
    if (u && !validWebhookUrl(u)) return res.status(400).json({ error: "That isn't a valid address. It should start with https:// (copy it from the GHL workflow's webhook trigger)." });
    ts.webhookUrl = u;
  }
  if (b.fallbackPhone !== undefined) {
    const raw = String(b.fallbackPhone).trim();
    if (raw && !normalizePhone(raw)) return res.status(400).json({ error: "That doesn't look like a US phone number. Use 10 digits." });
    ts.fallbackPhone = raw ? normalizePhone(raw) : "";
  }
  if (b.enabled !== undefined) {
    if (b.enabled && !textWebhookUrl(db)) return res.status(400).json({ error: "Add the GHL address first, then switch texts on." });
    ts.enabled = !!b.enabled;
  }
  saveDB(db);
  res.json(textsView(db));
});
app.post("/api/owner/texts/test", requireOwner, async (req, res) => {
  const db = loadDB();
  if (!textWebhookUrl(db)) return res.status(400).json({ error: "Add the GHL address first." });
  const to = normalizePhone(req.body && req.body.phone);
  if (!to) return res.status(400).json({ error: "Enter a 10-digit US phone number to send the test to." });
  const e = logText(db, { kind: "test", toName: "Test", toPhone: to, message: `SBN ${SHOP_LOCATION_LABEL}: TEST - this is what a missed-appointment text will look like. Sent ${fmtEasternTime(new Date().toISOString())}.`, customerName: "", status: "pending", nextAt: Date.now() });
  saveDB(db);
  await processTextQueue();
  const done = (loadDB().textLog || []).find((x) => x.id === e.id) || e;
  res.json({ status: done.status, reason: done.reason || "" });
});

// ---------------------------------------------------------------------------------------------------------------------------------------
// FOLLOW-UPS. A rep puts a contact into follow-up in GHL (by adding a tag such as "fu-2h", or "fu-fk-2h" to name the rep), a small GHL workflow tells
// the tracker, and when the time comes the rep gets a text with the contact's name and number. GHL doesn't say WHO added a tag, and a contact's owner
// in GHL is often not the rep, so the rep is read from the initials in the tag first, then from the rep named in the message, then the fallback number.
// ---------------------------------------------------------------------------------------------------------------------------------------
const FU_TAG = /^(?:fu|follow[-_ ]?up)[-_ ]+(?:([a-z]{2,4})[-_ ]+)?(\d+(?:\.\d+)?\s*(?:m|min|mins|minutes?|h|hr|hrs|hours?|d|days?)|tomorrow|tmrw)$/i;
function followUpWhen(raw, now) {            // "2h", "90m", "3d", "tomorrow" -> a due time (tomorrow = 10:00 AM Eastern)
  const t = String(raw || "").trim().toLowerCase();
  if (t === "tomorrow" || t === "tmrw") {
    const iso = normalizeDate(`${EASTERN_DAY_FMT.format(new Date(now + 24 * 3600 * 1000))} 10:00:00`);
    return iso ? { dueMs: Date.parse(iso), label: "tomorrow 10 AM" } : { error: "Couldn't work out tomorrow." };
  }
  const m = t.match(/^(\d+(?:\.\d+)?)\s*(m|min|mins|minutes?|h|hr|hrs|hours?|d|days?)$/);
  if (!m) return { error: `I couldn't read "${raw}" as a time. Use something like 1h, 2h, 90m, 3d or tomorrow.` };
  const mins = Number(m[1]) * (/^m/.test(m[2]) ? 1 : /^h/.test(m[2]) ? 60 : 1440);
  if (!(mins >= 1 && mins <= 14 * 1440)) return { error: "A follow-up has to be between 1 minute and 14 days away." };
  return { dueMs: now + mins * 60000 * FOLLOWUP_TIME_SCALE, label: t };
}
function readFollowUp(p) {                   // finds the follow-up tag (or an explicit time) in whatever the GHL workflow sent
  const cands = []; const tags = Array.isArray(p.tags) ? p.tags : String(p.tags || p.tag || "").split(",");
  tags.map((x) => String(x).trim()).filter(Boolean).forEach((x) => cands.push(x));
  const when = p.minutes !== undefined && p.minutes !== "" ? `${p.minutes}m` : String(p.when || p.delay || "").trim();
  const hits = cands.map((c) => c.match(FU_TAG)).filter(Boolean).map((m) => ({ initials: m[1] || "", when: m[2] }));
  if (hits.length) return hits[hits.length - 1];                // tags are removed once used, so normally exactly one; if several, the last listed
  if (when) { const m = when.match(FU_TAG); return m ? { initials: m[1] || "", when: m[2] } : { initials: "", when }; }
  return null;
}
function findRepForFollowUp(db, initials, nameHint) {
  const reps = db.salesReps;
  if (initials) { const r = reps.find((x) => (x.initials || "").toLowerCase() === initials.toLowerCase()); if (r) return r; }
  const n = String(nameHint || "").trim().toLowerCase();
  if (n) {
    const exact = reps.find((x) => x.name.toLowerCase() === n || (x.initials || "").toLowerCase() === n); if (exact) return exact;
    const first = reps.filter((x) => x.name.toLowerCase().split(/\s+/)[0] === n.split(/\s+/)[0]); if (first.length === 1) return first[0];
  }
  return null;
}
app.post("/api/webhook/ghl/followup", (req, res) => {
  if (req.query.secret !== WEBHOOK_SECRET) return res.status(401).json({ error: "Bad secret." });
  const db = loadDB(), p = ghlPayload(req.body), ts = db.textSettings || {};
  const name = String(p.contactName || p.name || p.fullName || "").replace(/\s+/g, " ").trim().slice(0, 80);
  const phone = normalizePhone(p.contactPhone || p.phone);
  const contactKey = String(p.contactId || phone || name.toLowerCase());
  if (!name && !phone) return res.status(400).json({ error: "Send the contact's name or phone number." });
  const fu = readFollowUp(p);
  if (!fu) return res.status(400).json({ error: "No follow-up time found. Send a tag like fu-2h (or fu-fk-2h), or a time like 2h." });
  const due = followUpWhen(fu.when, Date.now());
  if (due.error) return res.status(400).json({ error: due.error });
  const note = String(p.note || "").replace(/\s+/g, " ").trim().slice(0, 140);
  const rep = findRepForFollowUp(db, fu.initials, p.salesRepName || p.repName || p.assignedTo || p.userName);
  const base = { kind: "follow_up", contactKey, contactId: String(p.contactId || ""), contactName: name || fmtPhone(phone), contactPhone: phone || "", note, dueAt: new Date(due.dueMs).toISOString() };
  if (!ts.enabled) { logText(db, { ...base, toName: rep ? rep.name : "", status: "skipped", reason: "Texts are switched OFF." }); saveDB(db); return res.json({ ok: true, queued: false, reason: "Texts are switched OFF." }); }
  if (!textWebhookUrl(db)) { logText(db, { ...base, toName: rep ? rep.name : "", status: "skipped", reason: "No GHL address is set yet." }); saveDB(db); return res.json({ ok: true, queued: false, reason: "No GHL address is set yet." }); }
  let toPhone = rep && rep.phone ? rep.phone : "", toName = rep ? rep.name : "", prefix = "";
  if (!toPhone && ts.fallbackPhone) { toPhone = ts.fallbackPhone; toName = "Fallback number"; prefix = rep ? `(${rep.name} has no phone saved) ` : "(no sales rep matched) "; }
  if (!toPhone) { logText(db, { ...base, toName: rep ? rep.name : "(no rep matched)", status: "skipped", reason: rep ? `${rep.name} has no phone number saved, and there is no fallback number.` : "Couldn't tell which sales rep this is for (put their initials in the tag, like fu-fk-2h), and there is no fallback number." }); saveDB(db); return res.json({ ok: true, queued: false, reason: "No one to text." }); }
  // one waiting follow-up per contact per rep: a newer one replaces the older (the rep changed their mind, or GHL sent it twice)
  (db.textLog || []).forEach((x) => { if (x.kind === "follow_up" && x.status === "pending" && x.contactKey === contactKey && x.toPhone === toPhone) { x.status = "cancelled"; x.reason = "Replaced by a newer follow-up."; } });
  const message = `SBN ${SHOP_LOCATION_LABEL}: ${prefix}FOLLOW-UP - ${base.contactName}${phone ? `, ${fmtPhone(phone)}` : ""}.${phone ? "" : " No phone on file."}${note ? ` Note: ${note}` : ""}`;
  const e = logText(db, { ...base, toName, toPhone, message, status: "pending", nextAt: due.dueMs });
  saveDB(db);
  scheduleTextRun(Math.max(0, due.dueMs - Date.now()));
  res.json({ ok: true, queued: true, id: e.id, dueAt: base.dueAt, toName, when: due.label });
});
// A rep takes a contact OUT of follow-up (e.g. adds a "fu-cancel" tag): any follow-up still waiting for that contact is cancelled.
app.post("/api/webhook/ghl/followup-cancel", (req, res) => {
  if (req.query.secret !== WEBHOOK_SECRET) return res.status(401).json({ error: "Bad secret." });
  const db = loadDB(), p = ghlPayload(req.body);
  const phone = normalizePhone(p.contactPhone || p.phone), name = String(p.contactName || p.name || "").replace(/\s+/g, " ").trim();
  const contactKey = String(p.contactId || phone || name.toLowerCase());
  if (!contactKey) return res.status(400).json({ error: "Send the contact's id, phone or name." });
  let n = 0;
  (db.textLog || []).forEach((x) => { if (x.kind === "follow_up" && x.status === "pending" && (x.contactKey === contactKey || (phone && x.contactPhone === phone))) { x.status = "cancelled"; x.reason = "Cancelled in GHL."; n++; } });
  saveDB(db);
  res.json({ ok: true, cancelled: n });
});

// the Job status screen asks this before it offers a No-show button, so it can say a sales rep will be texted
app.get("/api/manager/texts-enabled", requireManager, (req, res) => { const db = loadDB(); res.json({ enabled: !!(db.textSettings && db.textSettings.enabled && textWebhookUrl(db)) }); });

app.get("/api/salesreps", requireOwner, (req, res) => {
  const db = loadDB();
  res.json(db.salesReps.map((r) => ({ id: r.id, name: r.name, initials: r.initials || "", commissionRate: r.commissionRate || 0, afterHoursCommissionRate: r.afterHoursCommissionRate || 0, phone: r.phone ? fmtPhone(r.phone) : "" })));
});

app.post("/api/salesreps", requireOwner, (req, res) => {
  const db = loadDB();
  const { name, pin, commissionRate, afterHoursCommissionRate, initials, phone } = req.body;
  if (!name || !pin) return res.status(400).json({ error: "Name and PIN are required." });
  if (phone && !normalizePhone(phone)) return res.status(400).json({ error: "That doesn't look like a US phone number. Use 10 digits." });
  const rep = { id: newId(), name: name.trim(), initials: (initials || "").trim().toUpperCase(), pinHash: hash(pin), commissionRate: parseFloat(commissionRate) || 0, afterHoursCommissionRate: parseFloat(afterHoursCommissionRate) || 0 };
  if (phone) rep.phone = normalizePhone(phone);
  db.salesReps.push(rep);
  saveDB(db);
  res.json({ id: rep.id, name: rep.name, initials: rep.initials, commissionRate: rep.commissionRate, afterHoursCommissionRate: rep.afterHoursCommissionRate });
});

app.patch("/api/salesreps/:id", requireOwner, (req, res) => {
  const db = loadDB();
  const rep = db.salesReps.find((r) => r.id === req.params.id);
  if (!rep) return res.status(404).json({ error: "Not found." });
  if (req.body.commissionRate !== undefined) rep.commissionRate = parseFloat(req.body.commissionRate) || 0;
  if (req.body.afterHoursCommissionRate !== undefined) rep.afterHoursCommissionRate = parseFloat(req.body.afterHoursCommissionRate) || 0;
  if (req.body.initials !== undefined) rep.initials = req.body.initials.trim().toUpperCase();
  if (req.body.phone !== undefined) {
    const raw = String(req.body.phone).trim();
    if (raw && !normalizePhone(raw)) return res.status(400).json({ error: "That doesn't look like a US phone number. Use 10 digits." });
    if (raw) rep.phone = normalizePhone(raw); else delete rep.phone;
  }
  if (req.body.pin) rep.pinHash = hash(req.body.pin);
  saveDB(db);
  res.json({ ok: true, phone: rep.phone ? fmtPhone(rep.phone) : "" });
});

app.delete("/api/salesreps/:id", requireOwner, (req, res) => {
  const db = loadDB();
  archivePerson(db, "salesrep", db.salesReps.find((r) => r.id === req.params.id), req);
  db.salesReps = db.salesReps.filter((r) => r.id !== req.params.id);
  saveDB(db);
  res.json({ ok: true });
});

// Manager-safe name list, same idea as manager/employees — lets a manager assign/fix which
// sales rep gets credit for a booking, without seeing commission rates.
app.get("/api/manager/salesreps", requireManager, (req, res) => {
  const db = loadDB();
  res.json(db.salesReps.map((r) => ({ id: r.id, name: r.name })));
});

// ---------- GHL webhook (public endpoint, protected by shared secret) ----------
// Point your GoHighLevel workflow's Webhook action at:
//   POST https://your-domain.com/api/webhook/ghl?secret=YOUR_WEBHOOK_SECRET
// Body (JSON): { date, customerName, car, employeeName, baseService, basePrice, ghlOpportunityId }
app.post("/api/webhook/ghl", (req, res) => {
  if (req.query.secret !== WEBHOOK_SECRET) return badHookSecret(res, "booking");
  const db = loadDB();
  const data = ghlPayload(req.body);
  // accept the common spellings of the calendar field (the tracker only ever looked for "calendarId")
  if (!data.calendarId) { const c = data.calendar_id || data.calendarID || (data.calendar && (data.calendar.id || (typeof data.calendar === "string" ? data.calendar : ""))) || ""; if (c) data.calendarId = c; }
  if (!data.appointmentId) { const a = data.appointment_id || data.appointmentID || data.apptId || (data.appointment && (data.appointment.id || (typeof data.appointment === "string" ? data.appointment : ""))) || ""; if (a) data.appointmentId = String(a); }
  if (!data.appointmentId) { const cal = req.body && typeof req.body.calendar === "object" && req.body.calendar ? req.body.calendar : {}; const std = cal.appointmentId || cal.appointment_id || (req.body && (req.body.appointmentId || req.body.appointment_id)) || ""; if (std) data.appointmentId = String(std); }      // GHL's own appointment id from its standard data, whatever custom fields the workflow sends
  if (data.ghlOpportunityId && data.appointmentId && IDS_ARE_APPTS === "") {                                        // learn what this shop's ids are
    if (String(data.appointmentId) === String(data.ghlOpportunityId) && db.idsAreAppointments === undefined) db.idsAreAppointments = true;
    const holder = db.sales.find((x) => x.ghlOpportunityId === data.ghlOpportunityId);
    if (holder && holder.ghlAppointmentId && String(holder.ghlAppointmentId) !== String(data.appointmentId)) db.idsAreAppointments = false;      // one id covering several appointments: it is the customer's opportunity, not an appointment
  }
  if (!data.ghlOpportunityId) {
    if (!db.debugLog) db.debugLog = [];
    db.debugLog.unshift({ receivedAt: new Date().toISOString(), contentType: req.headers["content-type"] || "(none)", failedReason: "missing ghlOpportunityId", body: req.body });
    db.debugLog = db.debugLog.slice(0, 30);
    hookNote(db, { route: "booking", outcome: "refused", reason: "no opportunity ID in what GHL sent", customer: data.customerName || "", car: data.car || "" });
    saveDB(db);
    return res.status(400).json({ error: "ghlOpportunityId is required so we can avoid duplicates." });
  }
  const sale = upsertSaleFromGHL(db, data);
  const merged = autoMergeDuplicates(db, sale.contactId || data.contactId);   // the same booking under a new id is folded in straight away
  const edited = autoMergeMoved(db, sale.contactId || data.contactId); Object.assign(merged.remap, edited.remap);
  autoLinkRedos(db);                                                            // a redo appointment is linked back to the car's earlier job when that is clear
  hookNote(db, { route: "booking", outcome: lastUpsertNote.isNew ? "created" : lastUpsertNote.revived ? "brought back (confirmed again)" : "updated", appt: String(data.ghlOpportunityId), apptId: String(data.appointmentId || ""), contactId: String(sale.contactId || data.contactId || ""), customer: sale.customerName || "", car: sale.car || "", saleId: sale.id, merged: Object.keys(merged.remap || {}).length > 0 });
  saveDB(db);
  scheduleContactSync(sale.contactId || data.contactId, 2000);               // a moment later, ask GHL what this customer really has now
  res.json({ ok: true, saleId: (() => { let id = sale.id; for (let k = 0; k < 3 && merged.remap[id]; k++) id = merged.remap[id]; return id; })(), matchedEmployees: sale.employeeIds.length });
});

// ---------- Texting a customer from the job card (GHL conversations) ----------
// Reads the customer's thread and sends a text from the shop's GHL number. On the TEST site it is a pretend thread kept in this site's own data, and nothing is sent anywhere.
const GHL_CONV_VERSION = "2021-04-15";
function ghlContactUrlFor(sale) { return GHL_LOCATION_ID && sale && sale.contactId && !String(sale.contactId).startsWith("test-") ? `https://app.gohighlevel.com/v2/location/${encodeURIComponent(GHL_LOCATION_ID)}/contacts/detail/${encodeURIComponent(sale.contactId)}` : ""; }
async function ghlConv(pathAndQuery, method, body) {
  const r = await fetch(`${GHL_API_BASE}${pathAndQuery}`, { method: method || "GET", headers: { Authorization: `Bearer ${GHL_API_TOKEN}`, Version: GHL_CONV_VERSION, Accept: "application/json", "Content-Type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(15000) });
  let data = null; try { data = await r.json(); } catch (e) { /* not json */ }
  return { ok: r.ok, status: r.status, data };
}
const chatProblem = (r) => r.status === 401 || r.status === 403 ? "GHL says this connection isn't allowed to read or send texts (the token needs the Conversations permissions)." : (r.data && (r.data.message || r.data.error)) ? String(Array.isArray(r.data.message) ? r.data.message.join(", ") : (r.data.message || r.data.error)).slice(0, 200) : `GHL answered with an error (${r.status}).`;
function fakeThread(db, sale) {
  db.fakeChat = db.fakeChat || {};
  if (!db.fakeChat[sale.id]) { const t = (h) => new Date(Date.now() - h * 3600000).toISOString(); db.fakeChat[sale.id] = [
    { id: "f1", dir: "in", text: "Hi, I booked for today. Can I leave the car and get picked up later?", at: t(20), status: "" },
    { id: "f2", dir: "out", text: "Yes, drop it off anytime and we'll text you when it's ready.", at: t(19.7), status: "delivered", by: "Test Manager" },
    { id: "f3", dir: "in", text: "Perfect, on my way now", at: t(1), status: "" }]; }
  return db.fakeChat[sale.id];
}
app.get("/api/manager/jobs/:id/messages", requireManager, async (req, res) => {
  res.set("Cache-Control", "no-store"); const db = loadDB(), sale = db.sales.find((x) => x.id === req.params.id); if (!sale) return res.status(404).json({ error: "Job not found." });
  if (STAGING) { const t = fakeThread(db, sale); saveDB(db); return res.json({ ok: true, test: true, phone: sale.customerPhone || "", messages: t }); }
  if (!GHL_API_TOKEN || !GHL_LOCATION_ID) return res.json({ ok: false, note: "GHL isn't connected on this location, so texting isn't available here." });
  if (!sale.contactId) return res.json({ ok: false, note: "This job has no GHL contact on it, so there's no thread to show." });
  try {
    const c = await ghlConv(`/conversations/search?locationId=${encodeURIComponent(GHL_LOCATION_ID)}&contactId=${encodeURIComponent(sale.contactId)}`);
    if (!c.ok) return res.json({ ok: false, note: chatProblem(c) });
    const conv = c.data && Array.isArray(c.data.conversations) ? c.data.conversations[0] : null;
    if (!conv) return res.json({ ok: true, phone: sale.customerPhone || "", messages: [] });
    const m = await ghlConv(`/conversations/${encodeURIComponent(conv.id)}/messages?limit=50`);
    if (!m.ok) return res.json({ ok: false, note: chatProblem(m) });
    const list = (m.data && m.data.messages && Array.isArray(m.data.messages.messages) ? m.data.messages.messages : Array.isArray(m.data && m.data.messages) ? m.data.messages : []);
    const out = list.filter((x) => x && x.body).map((x) => ({ id: x.id, dir: String(x.direction).toLowerCase() === "inbound" ? "in" : "out", text: String(x.body), at: x.dateAdded || x.createdAt || "", status: String(x.status || "").toLowerCase() })).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
    res.json({ ok: true, phone: sale.customerPhone || "", messages: out });
  } catch (e) { res.json({ ok: false, note: "Couldn't reach GHL right now." }); }
});
app.get("/api/manager/jobs/:id/invoice-draft", requireManager, (req, res) => {
  const sale = loadDB().sales.find((x) => x.id === req.params.id); if (!sale) return res.status(404).json({ error: "Job not found." });
  if (!sale.paid) return res.status(400).json({ error: "Mark the job Paid first, then send the invoice." });
  res.json({ ...invoiceDraftFor(sale), canText: !!(STAGING || (GHL_API_TOKEN && sale.contactId)), customerName: sale.customerName || "", sentAt: sale.receiptSentAt || null, no: sale.invoice ? sale.invoice.no : null });
});
app.post("/api/manager/jobs/:id/invoice-send", requireManager, async (req, res) => {
  const db = loadDB(), sale = db.sales.find((x) => x.id === req.params.id); if (!sale) return res.status(404).json({ error: "Job not found." });
  if (!sale.paid) return res.status(400).json({ error: "Mark the job Paid first, then send the invoice." });
  if (!STAGING && (!GHL_API_TOKEN || !sale.contactId)) return res.status(400).json({ error: "Texting isn't available for this job." });
  const b = req.body || {}, vehicle = String(b.vehicle || "").trim().slice(0, 80), service = String(b.service || "").trim().slice(0, 80), details = (Array.isArray(b.details) ? b.details : String(b.details || "").split("\n")).map((x) => String(x).trim().slice(0, 100)).filter(Boolean).slice(0, 8);
  if (!service) return res.status(400).json({ error: "Give the service a name." });
  const who = req.auth.role === "owner" ? "Owner" : ((db.managers.find((m) => m.id === req.auth.id) || {}).name || "Manager"), d = invoiceDraftFor(sale), now = new Date().toISOString();
  const prior = sale.invoice;
  const inv = { token: prior ? prior.token : crypto.randomBytes(12).toString("hex"), no: prior ? prior.no : null, createdAt: prior ? prior.createdAt : now,
    customerName: sale.customerName || "", customerPhone: sale.customerPhone || "", serviceDate: sale.date, vehicle, service, details, base: d.base, upsells: d.upsells, total: d.total, deposit: d.deposit, paidToday: d.paidToday, method: d.method, ...invoiceTax(invoiceTaxable(db, sale, d.total)) };
  const url = `${process.env.PUBLIC_URL ? process.env.PUBLIC_URL.replace(/\/$/, "") : (String(req.get("x-forwarded-proto") || req.protocol).split(",")[0] + "://" + req.get("host"))}/invoice/${inv.token}`;
  // With the PDF attached the text carries NO link (the link is the hosting address, which looks ugly). The link only goes out if the PDF couldn't be attached, so the customer always gets their invoice some way.
  const first = String(sale.customerName || "").trim().split(/\s+/)[0], hi = `Hi${first ? " " + first : ""}, thank you for choosing SBN Auto Styling!`, text = `${hi} Here is your invoice: ${url}`, textWithPdf = `${hi} Your invoice is attached.`;
  if (STAGING) { if (!inv.no) inv.no = `${invoicePrefix()}-${db.invoiceSeq = (db.invoiceSeq || 1000) + 1}`; const t = fakeThread(db, sale); const m = { id: "f" + Date.now(), dir: "out", text: buildInvoicePdf ? textWithPdf + " [PDF attached]" : text, at: now, status: "delivered", by: who }; t.push(m); inv.attached = !!buildInvoicePdf; sale.invoice = inv; sale.receiptSentAt = now; sale.receiptSentBy = who; saveDB(db); return res.json({ ok: true, sentAt: now, link: url, attached: !!buildInvoicePdf }); }
  try {
    // The text carries the link AND the PDF as an attachment. If GHL or the carrier won't take the attachment, the same text goes without it so the customer still gets the link.
    const pdfUrl = buildInvoicePdf ? url.replace(/\/invoice\/[a-f0-9]+$/, `/invoice-file/${inv.token}.pdf`) : "";
    let attached = false, r = pdfUrl ? await ghlConv("/conversations/messages", "POST", { type: "SMS", contactId: sale.contactId, message: textWithPdf, attachments: [pdfUrl] }) : { ok: false, status: 0 };
    if (r.ok) attached = true;
    else if (r.status === 401 || r.status === 403) return res.status(502).json({ error: chatProblem(r) });
    else r = await ghlConv("/conversations/messages", "POST", { type: "SMS", contactId: sale.contactId, message: text });
    if (!r.ok) return res.status(502).json({ error: chatProblem(r) });
    const d2 = loadDB(), s2 = d2.sales.find((x) => x.id === sale.id) || sale; if (!inv.no) inv.no = `${invoicePrefix()}-${d2.invoiceSeq = (d2.invoiceSeq || 1000) + 1}`;      // numbered only once the text really went out, and from the freshest data so two sends can never share a number
    inv.attached = attached; s2.invoice = inv; s2.receiptSentAt = now; s2.receiptSentBy = who; logAudit(d2, req, s2, "Invoice sent to customer", "", inv.no + (attached ? " (PDF attached)" : " (link only)")); saveDB(d2);
    res.json({ ok: true, sentAt: now, link: url, attached });
  } catch (e) { res.status(502).json({ error: "Couldn't reach GHL right now. The invoice was NOT sent." }); }
});
app.post("/api/manager/jobs/:id/messages", requireManager, async (req, res) => {
  const db = loadDB(), sale = db.sales.find((x) => x.id === req.params.id); if (!sale) return res.status(404).json({ error: "Job not found." });
  const text = String((req.body || {}).text || "").trim(); if (!text) return res.status(400).json({ error: "Type a message first." }); if (text.length > 1000) return res.status(400).json({ error: "That message is too long for a text." });
  const who = req.auth.role === "owner" ? "Owner" : ((db.managers.find((m) => m.id === req.auth.id) || {}).name || "Manager");
  if (STAGING) { const t = fakeThread(db, sale); const m = { id: "f" + Date.now(), dir: "out", text, at: new Date().toISOString(), status: "delivered", by: who }; t.push(m); saveDB(db); return res.json({ ok: true, message: m }); }
  if (!GHL_API_TOKEN || !sale.contactId) return res.status(400).json({ error: "Texting isn't available for this job." });
  try {
    const r = await ghlConv("/conversations/messages", "POST", { type: "SMS", contactId: sale.contactId, message: text });
    if (!r.ok) return res.status(502).json({ error: chatProblem(r) });
    const d2 = loadDB(); const s2 = d2.sales.find((x) => x.id === sale.id) || sale; logAudit(d2, req, s2, "Text sent to customer", "", text.slice(0, 120)); saveDB(d2);
    res.json({ ok: true, message: { id: (r.data && (r.data.messageId || r.data.id)) || "m" + Date.now(), dir: "out", text, at: new Date().toISOString(), status: "sent", by: who } });
  } catch (e) { res.status(502).json({ error: "Couldn't reach GHL right now. The text was NOT sent." }); }
});

// Price/Rep sync — a DIFFERENT matching strategy than everything else above. GHL's
// "Opportunity Changed" trigger (needed to catch a price change after booking) doesn't
// reliably carry the Appointment ID the booking workflow used — that's a real platform
// limitation, confirmed by testing, not a setup mistake. Contact ID is the one thing
// genuinely available on both sides, so this endpoint matches by contact instead.
// Risk, stated plainly: if the same contact has TWO unresolved (pending) bookings at once,
// this can't tell them apart and will update whichever is most recent. For a shop where a
// customer books one job at a time, this is a safe, practical tradeoff — not a perfect one.
app.post("/api/webhook/ghl/sync", (req, res) => {
  if (req.query.secret !== WEBHOOK_SECRET) return res.status(401).json({ error: "Bad secret." });
  const db = loadDB();
  if (!db.debugLog) db.debugLog = [];
  const { contactId, basePrice, salesRepName, calendarId: syncCalendar, car: syncCar } = ghlPayload(req.body);
  if (!contactId) {
    db.debugLog.unshift({ receivedAt: new Date().toISOString(), endpoint: "sync", failedReason: "missing contactId", body: req.body });
    db.debugLog = db.debugLog.slice(0, 30);
    saveDB(db);
    return res.status(400).json({ error: "contactId is required." });
  }
  const matches = db.sales.filter((s) => s.contactId === contactId);
  if (matches.length === 0) {
    db.debugLog.unshift({ receivedAt: new Date().toISOString(), endpoint: "sync", failedReason: "no sale found with this contactId", body: req.body, knownContactIds: db.sales.map((s) => s.contactId) });
    db.debugLog = db.debugLog.slice(0, 30);
    saveDB(db);
    return res.json({ ok: true, found: false });
  }
  // Prefer the most recent still-pending booking for this contact — that's almost always
  // the one a phone call just closed. Falls back to the most recent overall if none are pending.
  const pending = matches.filter((s) => !s.status || s.status === "pending");
  let pool = pending.length ? pending : matches;
  // two live bookings for one customer: if the event says which calendar or car it is about, use that; otherwise the most recent, as before
  if (pool.length > 1 && syncCalendar) { const byCal = pool.filter((s) => String(s.calendarId) === String(syncCalendar)); if (byCal.length) pool = byCal; }
  if (pool.length > 1 && syncCar) { const byCar = pool.filter((s) => titlesMatch(s.car, syncCar)); if (byCar.length) pool = byCar; }
  const sale = pool.slice().sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  const before = { basePrice: sale.basePrice, salesRepName: sale.salesRepName };
  // The message carries the job's CURRENT title. It used to be used only to pick the job and was then thrown away, so a price typed into the title in GHL after the booking never arrived by this route. Now the new title is taken when it is plainly
  // this job's title being edited (the same car, the same words), never over a title someone edited by hand here, and never on a cancelled job.
  let titleTook = false;
  const incomingTitle = String(syncCar || "").trim();
  if (incomingTitle && !sale.titleLocked && !sale.ghlPush && sale.status !== "cancelled" && incomingTitle !== String(sale.car || "").trim() && !carsDiffer(sale.car, incomingTitle) && titlesMatch(sale.car, incomingTitle)) {
    logAudit(db, { auth: { label: "GHL sync message", role: "system" } }, sale, "Car/Title", sale.car, incomingTitle); sale.car = incomingTitle; titleTook = true;
  }
  if (basePrice !== undefined) sale.ghlValue = parseFloat(basePrice) || 0;       // kept on record only. It used to be written over the job's price, even a job that was already paid; the TITLE sets the price
  if (basePrice !== undefined || titleTook) applyTitleRules(db, sale, { priorPrice: before.basePrice, allowClosed: true, zeroWhenUnpriced: true });
  const attribution = resolveSalesRepAttribution(db, salesRepName, sale.car);
  if (attribution) {
    sale.salesRepId = attribution.salesRepId; sale.salesRepName = attribution.salesRepName; sale.isWalkIn = attribution.isWalkIn;
    if (attribution.walkInClosedByType && !sale.closerLocked) {            // a closer chosen by hand is never overwritten
      const wasCloser = sale.walkInClosedByName;
      sale.walkInClosedByType = attribution.walkInClosedByType;
      sale.walkInClosedById = attribution.walkInClosedById;
      sale.walkInClosedByName = attribution.walkInClosedByName;
      sale.walkInClosedAuto = attribution.closerSource || null;
      autoCloserNote(db, sale, wasCloser);
    }
  }
  db.debugLog.unshift({
    receivedAt: new Date().toISOString(), endpoint: "sync", matchedSaleId: sale.id, before,
    after: { basePrice: sale.basePrice, salesRepName: sale.salesRepName },
    body: req.body,
  });
  db.debugLog = db.debugLog.slice(0, 30);
  saveDB(db);
  res.json({ ok: true, found: true, saleId: sale.id });
});


// Cancel, unconfirm and delete events carry only the GHL id. A customer with two cars on one day has TWO jobs under that one id, so the id
// alone can't say which car the event is about, and guessing could cancel the wrong car. If the event names the car, that decides it. If it
// doesn't, and there is more than one live booking that day, NOTHING is changed and it is written to the Debug log for the owner, which is
// safer than quietly changing the wrong job.
function resolveByGhlId(db, body, endpoint, req) {
  const id = body.ghlOpportunityId;
  const holder = db.sales.find((s) => s.ghlOpportunityId === id);
  if (!holder) return { sale: null };
  const dayOf = (s) => (s.date ? EASTERN_DAY_FMT.format(new Date(s.date)) : "");
  // Only LIVE bookings (pending, or the car is here) can be confused with each other: a cancelled, no-show or unconfirmed one is already out of the picture.
  const live = (s) => ["pending", "arrived"].includes(s.status || "pending");
  // Bookings that can be mixed up under one id: two cars on the SAME DAY, or a second appointment on ANOTHER CALENDAR (tint one day, ceramic another).
  const otherCalendar = (s) => !!(s.calendarId && holder.calendarId && String(s.calendarId) !== String(holder.calendarId));
  const family = db.sales.filter((s) => (s === holder || String(s.ghlOpportunityId || "").startsWith(`${id}~earlier-`)) && live(s) && (s === holder || dayOf(s) === dayOf(holder) || otherCalendar(s)));
  if (family.length < 2) return { sale: holder };
  const title = body.car || body.title || body.appointmentTitle || "";
  const chose = (sale, how) => {          // the event named a calendar or a car, and that picked the job (written to the Debug log when it isn't simply the job holding the id)
    if (sale !== holder) {
      if (!db.debugLog) db.debugLog = [];
      db.debugLog.unshift({ receivedAt: new Date().toISOString(), endpoint, note: `two bookings share this id: used the ${how} named in the event to pick the job`, body: req.body, jobs: [{ id: sale.id, car: sale.car, date: sale.date }] });
      db.debugLog = db.debugLog.slice(0, 30);
    }
    return { sale };
  };
  if (body.calendarId) { const byCal = family.filter((s) => String(s.calendarId) === String(body.calendarId)); if (byCal.length === 1) return chose(byCal[0], "calendar"); }
  if (title) {
    const byTitle = family.filter((s) => titlesMatch(s.car, title));
    if (byTitle.length === 1) return chose(byTitle[0], "car");
    const key = vehicleKey(title), byCar = key ? family.filter((s) => vehicleKey(s.car) === key) : [];
    if (byCar.length === 1) return chose(byCar[0], "car");
  }
  if (!db.debugLog) db.debugLog = [];
  db.debugLog.unshift({ receivedAt: new Date().toISOString(), endpoint, failedReason: "two bookings share this id and the event doesn't say which one: nothing was changed", body: req.body, jobs: family.map((s) => ({ id: s.id, car: s.car, date: s.date, calendarId: s.calendarId || null })) });
  db.debugLog = db.debugLog.slice(0, 30);
  return { ambiguous: true };
}

// What GHL itself sends with every appointment event, whatever custom fields the workflow adds: the contact's id at the top, and a "calendar" block with the appointment's own id, calendar, title and start time.
function ghlAltIds(raw, payload) {
  raw = raw || {}; payload = payload || {};
  const cal = raw.calendar && typeof raw.calendar === "object" ? raw.calendar : {};
  const appts = [...new Set([cal.appointmentId, cal.appointment_id, raw.appointmentId, raw.appointment_id, payload.appointmentId].filter(Boolean).map(String))];
  const contactId = String(raw.contact_id || raw.contactId || payload.contactId || (raw.contact && raw.contact.id) || "");
  return { appts, contactId, calId: String(cal.id || raw.calendarId || payload.calendarId || ""), start: cal.startTime || raw.startTime || payload.startTime || "", title: String(cal.title || payload.car || payload.title || payload.appointmentTitle || ""), hasId: appts.length > 0 || !!contactId };
}
const seenId = (payload, req) => String((payload && payload.ghlOpportunityId) || ghlAltIds(req && req.body, payload).appts[0] || "");
const notFoundReason = (target, req, payload) => {
  const alt = ghlAltIds(req && req.body, payload), seen = [alt.contactId ? `contact ${alt.contactId}` : "", alt.appts[0] ? `appointment ${alt.appts[0]}` : ""].filter(Boolean).join(", ");
  return "the tracker has no job for this appointment" + (target && target.several ? ` (this customer has ${target.several} live bookings that fit and the event didn't say which, so nothing was changed)` : "") + (seen ? `. GHL also sent: ${seen}` : "");
};
// The job a cancel / unconfirm / delete is about. First by the id the workflow sent (a cancel only finds a job whose booking carried the SAME id). If that finds nothing, a workflow that sends a different id than the booking did used to leave the job untouched while GHL
// showed "Executed", so now: 1) GHL's own appointment id from the standard data, an exact match; 2) for a cancel or unconfirm only (both can be undone by confirming again), the customer, but only when exactly ONE live booking of theirs fits what the
// event says (its start time within 15 minutes, its calendar or its title). More than one, or none that fits: nothing changes. A delete never guesses.
function resolveGhlTarget(db, body, endpoint, req) {
  const first = body.ghlOpportunityId ? resolveByGhlId(db, body, endpoint, req) : { sale: null };
  if (first.sale || first.ambiguous) return first;
  const alt = ghlAltIds(req && req.body, body); let found = null, via = null;
  for (const a of alt.appts) { found = db.sales.find((s) => s.ghlOpportunityId === a || s.ghlAppointmentId === a); if (found) { via = "GHL's own appointment ID"; break; } }
  if (!found && alt.contactId && endpoint !== "delete") {
    const live = db.sales.filter((s) => s.contactId === alt.contactId && ["pending", "arrived"].includes(s.status || "pending")), at = Date.parse(alt.start);
    const fits = live.filter((s) => { const hasInfo = !isNaN(at) || alt.calId || alt.title; if (!hasInfo) return true; return (!isNaN(at) && Math.abs(Date.parse(s.date) - at) <= 15 * 60000) || (alt.calId && s.calendarId && String(s.calendarId) === alt.calId) || (alt.title && titlesMatch(s.car, alt.title)); });
    if (fits.length === 1) { found = fits[0]; via = "the customer (their only live booking that fits)"; } else if (fits.length > 1) return { sale: null, several: fits.length };
  }
  if (!found) return { sale: null };
  const r = resolveByGhlId(db, { ...body, ghlOpportunityId: found.ghlOpportunityId }, endpoint, req); r.via = via; return r;
}

// Cancellation — deliberately separate from the main webhook above. This one ONLY updates
// a job that already exists (matched by ghlOpportunityId); it never creates a new one.
// If the appointment was cancelled before it ever hit "Confirmed," there's nothing in the
// tracker to cancel, and this quietly does nothing rather than creating a phantom job.
// GHL can fire its cancel / unconfirm / delete workflow when a person merely EDITS an appointment. So before the tracker acts, it asks GHL what the appointment is right now.
// "live" = GHL still has it and it is not cancelled; "cancelled" = GHL has it, cancelled; "gone" = GHL no longer has it; "unknown" = GHL could not be read (or is not linked).
async function ghlVerify(sale, payload, req) {
  if (!ghlConfigured() || !sale) return { state: "unknown" };
  const alt = ghlAltIds(req && req.body, payload), contactId = sale.contactId || alt.contactId;
  if (!contactId) return { state: "unknown" };
  const events = await ghlEventsFor(contactId); if (!events) return { state: "unknown" };
  const ids = new Set([sale.ghlOpportunityId, sale.ghlAppointmentId, payload && payload.ghlOpportunityId, ...(alt.appts || [])].filter(Boolean).map((x) => String(x).split("~")[0]));
  const ev = events.find((e) => ids.has(String(e.id)));
  if (!ev) return { state: "gone" };
  return evCancelled(ev) ? { state: "cancelled", status: ev.appointmentStatus || ev.status } : { state: "live", status: String(ev.appointmentStatus || ev.status || "").toLowerCase() };
}
app.post("/api/webhook/ghl/cancel", async (req, res) => {
  if (req.query.secret !== WEBHOOK_SECRET) return badHookSecret(res, "cancelled");
  const payload = ghlPayload(req.body);
  const pre = resolveGhlTarget(loadDB(), payload, "cancel", req), verdict = pre.sale ? await ghlVerify(pre.sale, payload, req) : { state: "unknown" };
  const db = loadDB();
  if (!payload.ghlOpportunityId && !ghlAltIds(req.body, payload).hasId) { hookNote(db, { route: "cancelled", outcome: "refused", reason: "no opportunity ID in what GHL sent" }); saveDB(db); return res.status(400).json({ error: "ghlOpportunityId is required." }); }
  const target = resolveGhlTarget(db, payload, "cancel", req);
  if (target.ambiguous) { hookNote(db, { route: "cancelled", outcome: "not applied", reason: "could not tell which job (more than one match)", appt: seenId(payload, req) }); saveDB(db); return res.json({ ok: true, found: true, ambiguous: true }); }
  const sale = target.sale;
  if (!sale) { hookNote(db, { route: "cancelled", outcome: "not found", reason: notFoundReason(target, req, payload), appt: seenId(payload, req), contactId: ghlAltIds(req.body, payload).contactId }); saveDB(db); return res.json({ ok: true, found: false }); }
  if (verdict.state === "live") { hookNote(db, { route: "cancelled", outcome: "ignored", reason: `GHL still shows this appointment as ${verdict.status || "active"}, not cancelled (the workflow fired on an edit): nothing changed`, appt: seenId(payload, req), customer: sale.customerName || "", car: sale.car || "", saleId: sale.id }); saveDB(db); return res.json({ ok: true, found: true, ignored: true }); }
  const wasCancelled = sale.status === "cancelled";
  if (!wasCancelled) sale.preCancelStatus = sale.status || "pending";       // remembered, so confirming it again in GHL puts it back as it was
  delete sale.cancelledManually;                                            // this cancel came from GHL, not from a person tapping Cancel
  sale.status = "cancelled";
  if (!wasCancelled) sale.endedAt = new Date().toISOString();                // when it ended, so a re-booking right after can be recognised as a reschedule
  if (!wasCancelled) maybeQueueMissedText(db, sale, "cancelled");
  hookNote(db, { route: "cancelled", outcome: "cancelled", reason: target.via ? `matched by ${target.via}: the ID in the workflow didn't match the booking's` : undefined, appt: seenId(payload, req), customer: sale.customerName || "", car: sale.car || "", saleId: sale.id });
  saveDB(db);
  res.json({ ok: true, found: true, saleId: sale.id });
});

// Unconfirmed — a real, distinct appointment status in GHL, separate from Cancelled. This
// means the customer hasn't confirmed they're still coming, not that they've definitely
// cancelled — worth flagging for follow-up, but not treated as dead the way a cancellation is.
app.post("/api/webhook/ghl/unconfirm", async (req, res) => {
  if (req.query.secret !== WEBHOOK_SECRET) return badHookSecret(res, "unconfirmed");
  const payload = ghlPayload(req.body);
  const pre = resolveGhlTarget(loadDB(), payload, "unconfirm", req), verdict = pre.sale ? await ghlVerify(pre.sale, payload, req) : { state: "unknown" };
  const db = loadDB();
  if (!payload.ghlOpportunityId && !ghlAltIds(req.body, payload).hasId) { hookNote(db, { route: "unconfirmed", outcome: "refused", reason: "no opportunity ID in what GHL sent" }); saveDB(db); return res.status(400).json({ error: "ghlOpportunityId is required." }); }
  const target = resolveGhlTarget(db, payload, "unconfirm", req);
  if (target.ambiguous) { hookNote(db, { route: "unconfirmed", outcome: "not applied", reason: "could not tell which job (more than one match)", appt: seenId(payload, req) }); saveDB(db); return res.json({ ok: true, found: true, ambiguous: true }); }
  const sale = target.sale;
  if (!sale) { hookNote(db, { route: "unconfirmed", outcome: "not found", reason: notFoundReason(target, req, payload), appt: seenId(payload, req), contactId: ghlAltIds(req.body, payload).contactId }); saveDB(db); return res.json({ ok: true, found: false }); }
  if (verdict.state === "live" && /confirmed|showed|completed/.test(verdict.status || "")) { hookNote(db, { route: "unconfirmed", outcome: "ignored", reason: `GHL shows this appointment as ${verdict.status}, not unconfirmed (the workflow fired on an edit): nothing changed`, appt: seenId(payload, req), customer: sale.customerName || "", car: sale.car || "", saleId: sale.id }); saveDB(db); return res.json({ ok: true, found: true, ignored: true }); }
  if (sale.status !== "unconfirmed") sale.endedAt = new Date().toISOString();
  sale.status = "unconfirmed";
  hookNote(db, { route: "unconfirmed", outcome: "marked unconfirmed", reason: target.via ? `matched by ${target.via}: the ID in the workflow didn't match the booking's` : undefined, appt: seenId(payload, req), customer: sale.customerName || "", car: sale.car || "", saleId: sale.id });
  saveDB(db);
  res.json({ ok: true, found: true, saleId: sale.id });
});

// Deletion — a genuinely different outcome from cancellation. If the appointment itself
// gets deleted in GHL (not just marked cancelled), the job disappears from the tracker
// entirely rather than sticking around labeled "Cancelled." Matched by ghlOpportunityId,
// same as cancel — if nothing matches, this quietly does nothing.
app.post("/api/webhook/ghl/delete", async (req, res) => {
  if (req.query.secret !== WEBHOOK_SECRET) return badHookSecret(res, "deleted");
  const payload = ghlPayload(req.body);
  const pre = resolveGhlTarget(loadDB(), payload, "delete", req), verdict = pre.sale ? await ghlVerify(pre.sale, payload, req) : { state: "unknown" };
  const db = loadDB();
  if (!payload.ghlOpportunityId && !ghlAltIds(req.body, payload).hasId) { hookNote(db, { route: "deleted", outcome: "refused", reason: "no opportunity ID in what GHL sent" }); saveDB(db); return res.status(400).json({ error: "ghlOpportunityId is required." }); }
  const target = resolveGhlTarget(db, payload, "delete", req);
  if (target.ambiguous) { hookNote(db, { route: "deleted", outcome: "not applied", reason: "could not tell which job (more than one match)", appt: seenId(payload, req) }); saveDB(db); return res.json({ ok: true, found: true, ambiguous: true }); }
  // A delete only removes the job when GHL really no longer has the appointment. GHL still has it = the workflow fired on an edit: nothing is removed. GHL could not be read = the job is marked cancelled instead of erased (confirming it again brings it back).
  if (target.sale && verdict.state === "live") { hookNote(db, { route: "deleted", outcome: "ignored", reason: "GHL still has this appointment (the workflow fired on an edit): nothing was removed", appt: seenId(payload, req), customer: target.sale.customerName || "", car: target.sale.car || "", saleId: target.sale.id }); saveDB(db); return res.json({ ok: true, found: true, ignored: true }); }
  if (target.sale && (verdict.state === "unknown" && ghlConfigured() || verdict.state === "cancelled")) {
    const sale = target.sale; if (sale.status !== "cancelled") { sale.preCancelStatus = sale.status || "pending"; sale.endedAt = new Date().toISOString(); } delete sale.cancelledManually; sale.status = "cancelled";
    hookNote(db, { route: "deleted", outcome: "cancelled instead of deleted", reason: verdict.state === "cancelled" ? "GHL still lists it, as cancelled" : "couldn't confirm with GHL that it is gone, so the job was kept and marked cancelled", appt: seenId(payload, req), customer: sale.customerName || "", car: sale.car || "", saleId: sale.id }); saveDB(db); return res.json({ ok: true, found: true, saleId: sale.id });
  }
  const before = db.sales.length, gone = target.sale;
  if (target.sale) { tombstone(db, target.sale, "deleted by GHL (delete workflow), and GHL confirmed it is gone"); db.sales = db.sales.filter((s) => s !== target.sale); }
  const found = db.sales.length < before;
  hookNote(db, found ? { route: "deleted", outcome: "deleted the job", reason: target.via ? `matched by ${target.via}: the ID in the workflow didn't match the booking's` : undefined, appt: seenId(payload, req), customer: gone.customerName || "", car: gone.car || "" } : { route: "deleted", outcome: "not found", reason: notFoundReason(target, req, payload), appt: seenId(payload, req), contactId: ghlAltIds(req.body, payload).contactId });
  saveDB(db);
  res.json({ ok: true, found });
});

// Diagnostic endpoint — logs whatever GHL actually sends, no matter the shape, so we can
// see real payloads for events we haven't mapped yet (like checking whether a deleted
// appointment secretly fires a status-change event under a status we haven't tried).
app.post("/api/webhook/ghl/debug", (req, res) => {
  if (req.query.secret !== WEBHOOK_SECRET) return res.status(401).json({ error: "Bad secret." });
  const db = loadDB();
  if (!db.debugLog) db.debugLog = [];
  db.debugLog.unshift({ receivedAt: new Date().toISOString(), contentType: req.headers["content-type"] || "(none)", body: req.body });
  db.debugLog = db.debugLog.slice(0, 30); // keep only the most recent 30
  saveDB(db);
  res.json({ ok: true });
});

app.get("/api/owner/debug-log", requireOwner, (req, res) => {
  const db = loadDB();
  res.json(db.debugLog || []);
});
// "Where did it go?": everything the shop knows about one customer, car or appointment id: what it received, what it removed, merged or changed.
app.get("/api/owner/where-did-it-go", requireOwner, (req, res) => {
  const q = String(req.query.q || "").trim().toLowerCase(); if (q.length < 2) return res.status(400).json({ error: "Type at least 2 letters of the customer, car or appointment id." });
  const db = loadDB(), has = (...xs) => xs.some((x) => String(x || "").toLowerCase().includes(q));
  const jobs = db.sales.filter((s) => has(s.customerName, s.car, s.ghlOpportunityId, s.ghlAppointmentId, s.contactId)).slice(0, 15).map((s) => ({ kind: "job still here", at: s.date, text: `${s.customerName || "?"} \u00B7 ${s.car || ""} \u00B7 ${s.status || "pending"} \u00B7 appt ${String(s.date || "").slice(0, 16).replace("T", " ")} UTC` }));
  const removed = (db.removedLog || []).filter((r) => has(r.customer, r.car, r.appt, r.contactId)).map((r) => ({ kind: "REMOVED", at: r.at, text: `${r.customer || "?"} \u00B7 ${r.car} \u00B7 ${r.how}` }));
  const hooks = (db.hookLog || []).filter((h) => has(h.customer, h.car, h.appt, h.apptId, h.contactId)).map((h) => ({ kind: "GHL sent: " + h.route, at: h.at, text: `${h.outcome}${h.reason ? " \u00B7 " + h.reason : ""}` }));
  const audit = (db.auditLog || []).filter((a) => has(a.car, a.newValue, a.oldValue, a.field) && /Merged|Recovered|Closed At|Status|Cancel|Date/i.test(a.field || "")).slice(0, 30).map((a) => ({ kind: "changed: " + a.field, at: a.timestamp, text: `${a.car || ""} \u00B7 ${String(a.oldValue || "").slice(0, 40)} \u2192 ${String(a.newValue || "").slice(0, 40)} \u00B7 by ${a.actor}` }));
  res.json({ entries: [...removed, ...hooks, ...audit, ...jobs].sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 80) });
});
app.get("/api/owner/hook-log", requireOwner, (req, res) => { res.set("Cache-Control", "no-store"); res.json({ entries: loadDB().hookLog || [] }); });
app.post("/api/owner/hook-log/clear", requireOwner, (req, res) => { const db = loadDB(); db.hookLog = []; saveDB(db); res.json({ ok: true }); });
// What the Dashboard warns about: messages the shop turned away in the last 24 hours (so those jobs are NOT in the tracker).
app.get("/api/owner/hook-alert", requireOwner, (req, res) => {
  res.set("Cache-Control", "no-store"); const cutoff = Date.now() - 86400000, bad = (loadDB().hookLog || []).filter((e) => e.outcome === "refused" && Date.parse(e.at) >= cutoff);
  res.json({ refused: bad.reduce((a, e) => a + (e.count || 1), 0), last: bad[0] ? { at: bad[0].at, route: bad[0].route, reason: bad[0].reason, customer: bad[0].customer || "" } : null });
});

app.post("/api/owner/debug-log/clear", requireOwner, (req, res) => {
  const db = loadDB();
  db.debugLog = [];
  saveDB(db);
  res.json({ ok: true });
});

// Lets the owner test the automatic job-creation flow right from the dashboard,
// without needing GoHighLevel wired up yet or any external tool.
app.post("/api/owner/simulate-webhook", requireOwner, (req, res) => {
  const db = loadDB();
  const fakeOpportunityId = "test_" + newId();
  const sale = upsertSaleFromGHL(db, { ...req.body, ghlOpportunityId: fakeOpportunityId });
  saveDB(db);
  res.json({ ok: true, saleId: sale.id, matchedEmployees: sale.employeeIds.length });
});

// ---------- manual fallback entry (owner or manager — for walk-ins or if GHL sync misses one) ----------
app.post("/api/sales", requireManager, (req, res) => {
  const db = loadDB();
  const { date, customerName, car, employeeIds, baseService, basePrice } = req.body;
  if (!car || !employeeIds || !employeeIds.length) return res.status(400).json({ error: "Car and at least one employee are required." });
  const names = employeeIds.map((id) => (db.employees.find((e) => e.id === id) || {}).name).filter(Boolean);
  // Every date in this app is compared as a raw ISO string (inRange does a plain >= / <=
  // string comparison, not a real Date comparison) - so it MUST be normalized into the
  // exact same full ISO-with-Z format everything else uses. A datetime-local input's raw
  // value ("2026-09-16T14:00", no seconds, no timezone) stored as-is would silently fail
  // to match Job Status or any calendar's date range, even though it looks fine anywhere
  // that just displays the date rather than filtering by it (like Search).
  const normalizedDate = date ? normalizeDate(date) : null;
  const initialDate = normalizedDate || new Date().toISOString();
  const sale = {
    id: newId(),
    date: initialDate,
    closedAt: initialDate, // set at creation so a later reschedule never has to guess what the original date was
    customerName: customerName || "",
    car,
    employeeIds,
    employeeNames: names.join(", ") || "Unassigned",
    baseService: baseService || "",
    basePrice: parseFloat(basePrice) || 0,
    syncedFromGHL: false,
    upsells: [],
    status: "pending",
    completed: false,
    paid: false,
  };
  // Left blank, the price comes from the title ("... $644-$50"); a price typed in here is used exactly as typed.
  if ((parseFloat(basePrice) || 0) > 0) { sale.priceLocked = true; sale.priceSource = "manual"; }
  else { const tp = parseTitlePricing(sale.car); if (tp) sale.basePrice = tp.total; }
  applyTitleRules(db, sale, { silent: true }); // also records the deposit and the title's price (and notices a redo)
  db.sales.push(sale);
  saveDB(db);
  res.json({ ok: true, id: sale.id });
});

app.delete("/api/sales/:id", requireManager, (req, res) => {
  const db = loadDB();
  tombstone(db, db.sales.find((s) => s.id === req.params.id), "deleted by a person in the tracker");
  db.sales = db.sales.filter((s) => s.id !== req.params.id);
  // Cash that was auto-logged from this job's payment has nothing left to point at once the
  // job is gone - leaving it would overstate cash on hand with money nobody can trace.
  db.cashEntries = db.cashEntries.filter((e) => !(e.autoFromJob && e.saleId === req.params.id));
  saveDB(db);
  res.json({ ok: true });
});

// Lets the owner test the cancellation flow from the dashboard, same idea as simulate-webhook.
app.post("/api/owner/simulate-cancel", requireOwner, (req, res) => {
  const db = loadDB();
  const sale = db.sales.find((s) => s.id === req.body.saleId);
  if (!sale) return res.status(404).json({ error: "Job not found." });
  sale.status = "cancelled";
  saveDB(db);
  res.json({ ok: true });
});

// Lets the owner test the deletion flow — the job should actually vanish, not just get marked.
app.post("/api/owner/simulate-delete", requireOwner, (req, res) => {
  const db = loadDB();
  const before = db.sales.length;
  db.sales = db.sales.filter((s) => s.id !== req.body.saleId);
  const found = db.sales.length < before;
  saveDB(db);
  res.json({ ok: true, found });
});

// ---------- manager job-status updates (arrived / completed / paid) ----------
// Manager-safe employee list — names only, no commission rates or PINs.
app.get("/api/manager/employees", requireManager, (req, res) => {
  const db = loadDB();
  res.json(db.employees.map((e) => ({ id: e.id, name: e.name })));
});

// So a manager can mark THEMSELVES (or another manager) as having also physically
// worked a car, separate from the tech assignment.
app.get("/api/manager/managers-list", requireManager, (req, res) => {
  const db = loadDB();
  res.json(db.managers.map((m) => ({ id: m.id, name: m.name })));
});

// So a manager can assign or fix which real sales rep gets credit for a job — no
// commission rates or PINs exposed, just names.
app.get("/api/manager/salesreps-list", requireManager, (req, res) => {
  const db = loadDB();
  res.json(db.salesReps.map((r) => ({ id: r.id, name: r.name })));
});

// ---------- attendance — who showed up, who didn't, who worked a half day ----------
// ---------- cash and expense tracker ----------
// Managers log entries but only ever see their OWN log — never shop-wide totals. Full
// visibility and editing across everyone belongs to the owner only. This is a deliberate
// boundary, not an oversight: managers track what they spend, they don't see the till.
const CASH_CATEGORY_CHOICES = ["Film & materials", "Shop supplies", "Tools & equipment", "Rent & utilities", "Payroll & labor", "Marketing", "Software & fees", "Insurance & licenses", "Refunds", "Owner draw", "Meals & misc", "Other"];
const CASH_CATEGORIES = ["Customer Payment", ...CASH_CATEGORY_CHOICES, "Vehicle & fuel", "Supplies", "Tools", "Misc"];      // "Vehicle & fuel" is no longer offered, but entries that already have it keep it      // Supplies, Tools and Misc are the old names: entries keep them, and show under the new ones
const catLabel = (c) => ({ Supplies: "Shop supplies", Tools: "Tools & equipment", Misc: "Other" }[c] || c || "Other");
// A best guess at the category from what someone typed ("film roll", "Home Depot tape"). Only ever a suggestion: the owner has to accept it.
const CASH_KEYWORDS = [
  ["Film & materials", /\b(film|tint|ppf|ceramic|coating|vinyl|wrap|paint protection|xpel|llumar|ceramic pro)\b/i],
  ["Tools & equipment", /\b(tool|tools|heat gun|steamer|knife|scraper|vacuum|drill|ladder|polisher|buffer|compressor|equipment|squeegee set)\b/i],
  ["Shop supplies", /\b(towel|towels|microfiber|cleaner|soap|tape|blade|blades|squeegee|glove|gloves|chemical|solution|spray|bottle|slip|adhesive|razor|supplies|trash bag|paper towel)\b/i],
  ["Rent & utilities", /\b(rent|electric|electricity|water bill|gas bill|internet|wifi|utility|utilities|comcast|verizon|pseg|lease)\b/i],
  ["Payroll & labor", /\b(payroll|wage|wages|salary|helper|labor|worker|contractor|paid (him|her|them)|advance|bonus)\b/i],
  ["Marketing", /\b(ad|ads|advertis\w*|facebook|instagram|google|yelp|flyer|flyers|sign|banner|marketing|promo|promotion|business card|cards printed)\b/i],
  ["Software & fees", /\b(subscription|software|app|railway|stripe|square|processing fee|bank fee|monthly fee|ghl|gohighlevel|domain|hosting)\b/i],
  ["Insurance & licenses", /\b(insurance|license|licence|permit|registration|inspection)\b/i],
  ["Refunds", /\b(refund|refunded|chargeback|give ?back)\b/i],
  ["Owner draw", /\b(owner draw|personal|draw)\b/i],
  ["Meals & misc", /\b(lunch|dinner|food|coffee|pizza|meal|meals|snacks|drinks)\b/i],
];
function suggestCategory(note) { const t = String(note || ""); for (const [cat, rx] of CASH_KEYWORDS) { const m = t.match(rx); if (m) return { category: cat, word: m[0] }; } return null; }

function actorInfo(req, db) {
  if (req.auth.role === "owner") return { type: "owner", id: "owner", name: "Owner" };
  if (req.auth.role === "manager") {
    const mgr = db.managers.find((m) => m.id === req.auth.id);
    return { type: "manager", id: req.auth.id, name: mgr ? mgr.name : "Removed manager" };
  }
  if (req.auth.role === "employee") {
    const emp = db.employees.find((e) => e.id === req.auth.id);
    return { type: "employee", id: req.auth.id, name: emp ? emp.name : "Removed employee" };
  }
  if (req.auth.role === "sales") {
    const rep = db.salesReps.find((r) => r.id === req.auth.id);
    return { type: "sales", id: req.auth.id, name: rep ? rep.name : "Removed rep" };
  }
  return { type: "unknown", id: req.auth.id, name: "Unknown" };
}

// The entry and its photo arrive together (multipart). A card or cash expense is refused without a receipt photo, and a bank deposit without its bank slip, so nothing can be logged without proof.
// The phone reads the numbers off the photo and sends them along; the server compares them with the amount that was typed and flags a mismatch for the owner.
app.post("/api/manager/cash-entries", requireManager, (req, res, next) => receiptUpload.single("receipt")(req, res, next), (req, res) => {
  const dropFile = () => { if (req.file) { try { fs.unlinkSync(path.join(PHOTOS_DIR, req.file.filename)); } catch (e) {} } };
  const refuse = (code, body) => { dropFile(); return res.status(code).json(body); };
  const db = loadDB();
  const { type, amount, category, note, isOnline } = req.body;
  if (!["cashIn", "cashOut", "cardExpense", "bankDeposit"].includes(type)) return refuse(400, { error: "Invalid entry type." });
  const amt = parseFloat(amount);
  if (!amt || amt <= 0) return refuse(400, { error: "A real amount is required." });
  const isExp = type === "cashOut" || type === "cardExpense";
  if ((isExp || type === "bankDeposit") && !req.file) return refuse(400, { error: isExp ? "A receipt photo is required. Take a photo of the receipt to save this expense." : "The bank slip photo is required. Take a photo of the slip to save this deposit." });
  if (isExp) {
    if (!String(note || "").trim()) return refuse(400, { error: "Write what it was for." });
    if (!category || category === "Customer Payment") return refuse(400, { error: "Pick what it was for." });
  }
  let seen = []; try { seen = (JSON.parse(req.body.ocrAmounts || "[]") || []).map(Number).filter((n) => Number.isFinite(n) && n > 0 && n < 1e7).slice(0, 40); } catch (e) { seen = []; }
  const ocrStatus = !req.file || type === "cashIn" ? "none" : seen.length === 0 ? "unreadable" : seen.some((n) => Math.abs(n - amt) < 0.005) ? "matched" : "mismatch";
  const flagReason = ocrStatus === "mismatch" ? `Typed $${amt.toFixed(2)}, but that amount isn't on the ${type === "bankDeposit" ? "slip" : "receipt"} (it shows ${[...new Set(seen)].sort((a, b) => b - a).slice(0, 3).map((n) => "$" + n.toFixed(2)).join(", ")})` : "";
  const actor = actorInfo(req, db);
  // Two mistakes that wrecked the cash numbers: the same deposit entered twice (by two people), and a deposit far bigger
  // than the cash that has ever been recorded (a typo, or a total that isn't drawer cash). Neither is blocked outright,
  // but the person has to say "yes, that's right" before it counts.
  if (!req.body.confirmDuplicate && amt >= 100 && (type === "bankDeposit" || type === "cashOut")) {
    const dayAgo36 = Date.now() - 36 * 3600 * 1000;
    const twin = db.cashEntries.find((e) => e.type === type && !e.autoFromJob && Math.abs((Number(e.amount) || 0) - amt) < 0.005 && Date.parse(e.timestamp) >= dayAgo36);
    if (twin) return refuse(409, { needsConfirm: "duplicate", error: `${twin.enteredByName || "Someone"} already logged ${type === "bankDeposit" ? "a deposit" : "a cash-out"} of exactly $${amt.toFixed(2)} ${new Date(twin.timestamp).toLocaleString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}. This may be the same one entered twice.` });
  }
  if (type === "bankDeposit" && !req.body.confirmOverdraw) {
    const sum = (t) => db.cashEntries.filter((e) => e.type === t && !(t === "bankDeposit" && e.notCash)).reduce((a, e) => a + (Number(e.amount) || 0), 0);
    const inDrawer = (Number(db.cashOpeningBalance) || 0) + sum("cashIn") - sum("cashOut") - sum("bankDeposit");
    if (amt > Math.max(inDrawer, 0) + 0.005) return refuse(409, { needsConfirm: "overdraw", error: `A $${amt.toFixed(2)} deposit is more than the cash that has been recorded as coming in. Please check the amount for a typo, and that this is cash from the drawer.` });
  }
  const entry = {
    id: newId(), type, amount: amt, category: category && CASH_CATEGORIES.includes(category) ? category : "Other",
    note: (note || "").trim(), isOnline: isOnline === true || isOnline === "true", receiptPhoto: req.file ? req.file.filename : null,
    receiptStore: String(req.body.receiptStore || "").slice(0, 60), receiptAmounts: seen.slice(0, 12), ocrStatus, flagged: !!flagReason, flagReason,
    enteredByType: actor.type, enteredById: actor.id, enteredByName: actor.name,
    timestamp: new Date().toISOString(),
  };
  db.cashEntries.unshift(entry);
  saveDB(db);
  res.json(entry);
});

// A manager's own log only — never shop-wide totals. The owner sees everyone through the
// separate /api/owner/cash-entries endpoint below.
app.get("/api/my/cash-entries", requireManager, (req, res) => {
  const db = loadDB();
  const actor = actorInfo(req, db);
  const mine = db.cashEntries.filter((e) => e.enteredByType === actor.type && e.enteredById === actor.id);
  res.json(mine.slice(0, 200));      // sorted into tabs on screen, so enough to cover expenses even when job cash payments are many
});

app.patch("/api/manager/cash-entries/:id", requireManager, (req, res) => {
  const db = loadDB();
  const entry = db.cashEntries.find((e) => e.id === req.params.id);
  if (!entry) return res.status(404).json({ error: "Not found." });
  const actor = actorInfo(req, db);
  // A manager can only fix their own entries; the owner can fix anyone's.
  if (actor.type !== "owner" && !(entry.enteredByType === actor.type && entry.enteredById === actor.id)) {
    return res.status(403).json({ error: "You can only edit your own entries." });
  }
  const logChange = (field, from, to) => { entry.editLog = entry.editLog || []; entry.editLog.push({ at: new Date().toISOString(), by: actor.name, field, from, to }); };
  if (req.body.amount !== undefined) {
    const newAmt = parseFloat(req.body.amount) || entry.amount;
    if (newAmt !== entry.amount) { logChange("amount", entry.amount, newAmt); entry.amount = newAmt; }
  }
  if (req.body.type !== undefined && req.body.type !== entry.type) {
    if (actor.type !== "owner") return res.status(403).json({ error: "Only the owner can change what kind of entry this is." });
    if (!["cashIn", "cashOut", "cardExpense", "bankDeposit"].includes(req.body.type)) return res.status(400).json({ error: "Invalid entry type." });
    if (entry.autoFromJob) return res.status(400).json({ error: "This cash-in belongs to a job on Job Status, so it can't be changed into something else here." });
    logChange("type", entry.type, req.body.type);
    entry.type = req.body.type;
  }
  if (req.body.category !== undefined && CASH_CATEGORIES.includes(req.body.category)) {
    if (req.body.category !== entry.category) logChange("category", entry.category, req.body.category);
    entry.category = req.body.category;
  }
  if (req.body.note !== undefined) entry.note = req.body.note.trim();
  if (req.body.isOnline !== undefined) entry.isOnline = !!req.body.isOnline;
  if (req.body.notCash !== undefined) {
    if (actor.type !== "owner") return res.status(403).json({ error: "Only the owner can mark a deposit as not drawer cash." });
    if (entry.type !== "bankDeposit") return res.status(400).json({ error: "Only a bank deposit can be marked as not drawer cash." });
    if (!!req.body.notCash !== !!entry.notCash) logChange("notCash", !!entry.notCash, !!req.body.notCash);
    entry.notCash = !!req.body.notCash;
  }
  saveDB(db);
  res.json({ ok: true });
});

app.delete("/api/manager/cash-entries/:id", requireManager, (req, res) => {
  const db = loadDB();
  const entry = db.cashEntries.find((e) => e.id === req.params.id);
  if (!entry) return res.status(404).json({ error: "Not found." });
  const actor = actorInfo(req, db);
  if (actor.type !== "owner" && !(entry.enteredByType === actor.type && entry.enteredById === actor.id)) {
    return res.status(403).json({ error: "You can only delete your own entries." });
  }
  if (entry.receiptPhoto) {
    const p = path.join(PHOTOS_DIR, entry.receiptPhoto);
    if (fs.existsSync(p)) fs.unlinkSync(p);
  }
  db.cashEntries = db.cashEntries.filter((e) => e.id !== req.params.id);
  saveDB(db);
  res.json({ ok: true });
});

const receiptUpload = multer({ storage: photoStorage, limits: { fileSize: 15 * 1024 * 1024 }, fileFilter: (req, file, cb) => {
  if (!/^image\//.test(file.mimetype)) return cb(new Error("Receipts must be an image."));
  cb(null, true);
} });
app.post("/api/manager/cash-entries/:id/receipt", requireManager, receiptUpload.single("receipt"), (req, res) => {
  const db = loadDB();
  const entry = db.cashEntries.find((e) => e.id === req.params.id);
  if (!entry) return res.status(404).json({ error: "Not found." });
  const actor = actorInfo(req, db);
  if (actor.type !== "owner" && !(entry.enteredByType === actor.type && entry.enteredById === actor.id)) {
    return res.status(403).json({ error: "You can only attach a receipt to your own entry." });
  }
  if (!req.file) return res.status(400).json({ error: "No receipt file received." });
  if (entry.receiptPhoto) {
    const oldPath = path.join(PHOTOS_DIR, entry.receiptPhoto);
    if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
  }
  entry.receiptPhoto = req.file.filename;
  saveDB(db);
  res.json({ ok: true, filename: req.file.filename });
});

// Full visibility, owner-only — every entry from every manager, plus real totals.
app.get("/api/owner/cash-entries", requireOwner, (req, res) => {
  const db = loadDB(), round2 = (n) => Math.round(n * 100) / 100;
  const { start, end } = dateRangeFor(req.query);
  const entries = db.cashEntries.filter((e) => e.timestamp >= start && e.timestamp <= end);
  const sum = (list, t) => list.filter((e) => e.type === t).reduce((a, e) => a + (Number(e.amount) || 0), 0);
  const totalCashIn = sum(entries, "cashIn"), totalCashOut = sum(entries, "cashOut"), totalCardExpense = sum(entries, "cardExpense"), totalBankDeposits = sum(entries, "bankDeposit");
  const notCashInPeriod = entries.filter((e) => e.type === "bankDeposit" && e.notCash).reduce((a, e) => a + (Number(e.amount) || 0), 0);
  const cats = {};
  entries.filter((e) => e.type === "cashOut" || e.type === "cardExpense").forEach((e) => { const k = catLabel(e.category), c = cats[k] || (cats[k] = { total: 0, count: 0 }); c.total += Number(e.amount) || 0; c.count += 1; });
  // Cash in the drawer is a running balance over EVERY entry, whatever period is on screen. A deposit marked "not drawer cash" (a card payout, Zelle, a check) is still on record but does not come out of the drawer.
  const all = db.cashEntries, drawerDeposit = (e) => e.type === "bankDeposit" && !e.notCash;
  const allCashIn = sum(all, "cashIn"), allCashOut = sum(all, "cashOut"), allDeposits = all.filter(drawerDeposit).reduce((a, e) => a + (Number(e.amount) || 0), 0), allNotCash = all.filter((e) => e.type === "bankDeposit" && e.notCash).reduce((a, e) => a + (Number(e.amount) || 0), 0);
  const openingBalance = Number(db.cashOpeningBalance) || 0, inPeriod = new Set(entries.map((e) => e.id));
  const outflowsOutsidePeriod = all.filter((e) => (e.type === "cashOut" || drawerDeposit(e)) && !inPeriod.has(e.id)).sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1)).slice(0, 15)
    .map((e) => ({ id: e.id, type: e.type, category: e.category, amount: e.amount, note: e.note || "", enteredByName: e.enteredByName || "", timestamp: e.timestamp }));
  const CAP = 2000, shown = entries.slice(0, CAP).map((e) => { const unsorted = (e.type === "cashOut" || e.type === "cardExpense") && catLabel(e.category) === "Other";
    return { ...e, editLog: undefined, categoryLabel: catLabel(e.category), suggestion: unsorted ? suggestCategory(e.note) : null }; });
  res.json({
    entries: shown, entriesTruncated: entries.length > CAP,
    totalCashIn, totalCashOut, totalCardExpense, totalBankDeposits, totalNotCashDeposits: round2(notCashInPeriod),
    netCash: round2(openingBalance + allCashIn - allCashOut - allDeposits),
    openingBalance, openingBalanceSetAt: db.cashOpeningSetAt || null,
    allTime: { cashIn: round2(allCashIn), cashOut: round2(allCashOut), bankDeposits: round2(allDeposits), notCashDeposits: round2(allNotCash) },
    outflowsOutsidePeriod,
    needsSorting: shown.filter((e) => (e.type === "cashOut" || e.type === "cardExpense") && e.categoryLabel === "Other").length,
    byCategory: Object.entries(cats).map(([category, v]) => ({ category, total: round2(v.total), count: v.count })).sort((a, b) => b.total - a.total),
  });
});
// Sort many entries at once (accepting the suggestions): the owner only, expenses only, never a job's automatic cash-in. Each change is logged on the entry.
app.post("/api/owner/cash-entries/recategorize", requireOwner, (req, res) => {
  const db = loadDB(), items = Array.isArray((req.body || {}).items) ? req.body.items : [];
  if (!items.length || items.length > 500) return res.status(400).json({ error: "Send between 1 and 500 entries." });
  let changed = 0;
  for (const it of items) {
    const e = db.cashEntries.find((x) => x.id === it.id);
    if (!e || e.autoFromJob || !(e.type === "cashOut" || e.type === "cardExpense") || !CASH_CATEGORY_CHOICES.includes(it.category) || e.category === it.category) continue;
    e.editLog = e.editLog || []; e.editLog.push({ at: new Date().toISOString(), by: "Owner", field: "category", from: e.category, to: it.category });
    e.category = it.category; changed++;
  }
  saveDB(db); res.json({ ok: true, changed });
});

// Looks through every cash entry for the mistakes that make "cash on hand" wrong, and says exactly which entries they are:
//  - a bank deposit bigger than the cash that had been recorded as coming in at that moment (typo, or not drawer cash)
//  - the same amount entered twice within a day and a half
//  - a cash-OUT whose note says "payment" (probably money that came IN, entered the wrong way round)
function cashAuditFor(db) {
  const round2 = (n) => Math.round(n * 100) / 100;
  const all = (db.cashEntries || []).map((e) => ({ ...e, amount: Number(e.amount) || 0 }));
  const show = (e) => ({ id: e.id, type: e.type, amount: round2(e.amount), category: e.category, note: e.note || "", enteredByName: e.enteredByName || "", timestamp: e.timestamp, autoFromJob: !!e.autoFromJob });
  // 1) walk through time, tracking what was in the drawer, and note each deposit against it
  let balance = Number(db.cashOpeningBalance) || 0;
  const deposits = [];
  all.slice().sort((a, b) => (a.timestamp < b.timestamp ? -1 : a.timestamp > b.timestamp ? 1 : 0)).forEach((e) => {
    if (e.type === "cashIn") balance += e.amount;
    else if (e.type === "cashOut" || (e.type === "bankDeposit" && !e.notCash)) {
      if (e.type === "bankDeposit") {
        const over = Math.max(0, e.amount - Math.max(balance, 0));
        deposits.push({ ...show(e), balanceBefore: round2(balance), overdrawn: over > 0.005, overdrawsBy: round2(over) });
      }
      balance -= e.amount;
    }
  });
  const biggest = deposits.slice().sort((a, b) => b.amount - a.amount).slice(0, 8);
  const overdrawn = deposits.filter((d) => d.overdrawn);
  // 2) the same entry twice
  const groups = {};
  // Only deposits and larger cash-outs: two customers paying the same round amount in cash on one day is normal, so
  // matching Cash-in amounts say nothing about a repeat.
  all.filter((e) => !e.autoFromJob && !e.auditDismissed && ((e.type === "bankDeposit" && !e.notCash && e.amount >= 25) || (e.type === "cashOut" && e.amount >= 250)))
    .forEach((e) => { const k = `${e.type}|${e.amount.toFixed(2)}`; (groups[k] = groups[k] || []).push(e); });
  const duplicates = [];
  Object.values(groups).forEach((g) => {
    g.sort((a, b) => (a.timestamp < b.timestamp ? -1 : 1));
    for (let i = 1; i < g.length; i++) if (Date.parse(g[i].timestamp) - Date.parse(g[i - 1].timestamp) <= 36 * 3600 * 1000) duplicates.push({ first: show(g[i - 1]), second: show(g[i]) });
  });
  duplicates.sort((a, b) => b.first.amount - a.first.amount);
  // 3) cash-outs that look like money coming in
  const wrongDirection = all.filter((e) => e.type === "cashOut" && !e.autoFromJob && !e.auditDismissed && !/refund/i.test(e.note || "")).map((e) => {
    const noteSaysPayment = /\bpayment\b/i.test(e.note || "");
    const filedAsPayment = e.category === "Customer Payment";
    if (!noteSaysPayment && !filedAsPayment) return null;
    return { ...show(e), confidence: noteSaysPayment ? "high" : "low", reason: noteSaysPayment ? "The note says payment, which sounds like money coming IN." : "Filed under Customer Payment, which is the category for money coming in." };
  }).filter(Boolean).sort((a, b) => (a.confidence === b.confidence ? b.amount - a.amount : a.confidence === "high" ? -1 : 1)).slice(0, 15);
  return {
    entryCount: all.length,
    deposits: { count: deposits.length, total: round2(deposits.reduce((a, d) => a + d.amount, 0)), overdrawnCount: overdrawn.length, overdrawnTotal: round2(overdrawn.reduce((a, d) => a + d.amount, 0)), biggest },
    duplicates: duplicates.slice(0, 15),
    wrongDirection,
  };
}
app.get("/api/owner/cash-audit", requireOwner, (req, res) => res.json(cashAuditFor(loadDB())));
// "That's fine, stop flagging it" - for entries the audit suspects but the owner knows are right.
app.post("/api/owner/cash-audit/dismiss", requireOwner, (req, res) => {
  const ids = Array.isArray(req.body && req.body.ids) ? req.body.ids : [];
  if (ids.length === 0 || ids.length > 100) return res.status(400).json({ error: "Nothing to dismiss." });
  const db = loadDB();
  let n = 0;
  db.cashEntries.forEach((e) => { if (ids.includes(e.id)) { e.auditDismissed = true; n += 1; } });
  saveDB(db);
  res.json({ ok: true, dismissed: n });
});

// What was already in the drawer before cash started being tracked here. Without it, a catch-up bank deposit (or any
// cash-out) for older cash makes the running balance go negative.
app.post("/api/owner/cash-opening-balance", requireOwner, (req, res) => {
  const amt = Number(req.body && req.body.amount);
  if (!isFinite(amt) || amt < 0 || amt > 1000000) return res.status(400).json({ error: "Enter what was in the drawer before tracking started: a number, 0 or more." });
  const db = loadDB();
  db.cashOpeningBalance = Math.round(amt * 100) / 100;
  db.cashOpeningSetAt = new Date().toISOString();
  saveDB(db);
  res.json({ ok: true, openingBalance: db.cashOpeningBalance });
});

app.get("/api/manager/attendance", requireManager, (req, res) => {
  const db = loadDB();
  const date = req.query.date || new Date().toISOString().slice(0, 10);
  const people = [
    ...db.employees.map((e) => ({ id: e.id, name: e.name, type: "employee" })),
    ...db.managers.map((m) => ({ id: m.id, name: m.name, type: "manager" })),
  ];
  const records = db.attendance.filter((a) => a.date === date);
  res.json(people.map((p) => {
    const rec = records.find((r) => r.personType === p.type && r.personId === p.id);
    return { ...p, status: rec ? rec.status : null, startTime: rec ? rec.startTime || "" : "", endTime: rec ? rec.endTime || "" : "" };
  }));
});

app.post("/api/manager/attendance", requireManager, (req, res) => {
  const db = loadDB();
  const { personType, personId, date, status, startTime, endTime } = req.body;
  if (!personType || !personId || !date) return res.status(400).json({ error: "personType, personId, and date are required." });
  const existing = db.attendance.find((a) => a.personType === personType && a.personId === personId && a.date === date);
  if (!status && startTime === undefined && endTime === undefined) {
    db.attendance = db.attendance.filter((a) => a !== existing);
  } else if (existing) {
    if (status !== undefined) existing.status = status;
    // Usually 9-5 or 9-6, but not every day is usual — these stay optional and blank
    // unless a manager actually fills in a different time for that specific day.
    if (startTime !== undefined) existing.startTime = startTime;
    if (endTime !== undefined) existing.endTime = endTime;
  } else {
    db.attendance.push({ id: newId(), personType, personId, date, status: status || null, startTime: startTime || "", endTime: endTime || "" });
  }
  saveDB(db);
  res.json({ ok: true });
});

// Owner-side rollup — total days present/absent/half-day per person over a period, for payroll.
app.get("/api/owner/attendance-summary", requireOwner, (req, res) => {
  const db = loadDB();
  const { start, end } = dateRangeFor(req.query);
  // The end of an Eastern day is already the NEXT day in UTC, so cutting the date straight off the timestamp counted one extra day (today, after a period ended). Payroll uses this same helper.
  const startDay = start.slice(0, 10), endDay = endDateStringFor(end);
  const records = db.attendance.filter((a) => a.date >= startDay && a.date <= endDay);
  const people = [
    ...db.employees.map((e) => ({ id: e.id, name: e.name, type: "employee" })),
    ...db.managers.map((m) => ({ id: m.id, name: m.name, type: "manager" })),
  ];
  res.json(people.map((p) => {
    const mine = records.filter((r) => r.personType === p.type && r.personId === p.id);
    return {
      ...p,
      present: mine.filter((r) => r.status === "present").length,
      absent: mine.filter((r) => r.status === "absent").length,
      halfDay: mine.filter((r) => r.status === "half_day").length,
    };
  }));
});

// Finds every job missing a base price or a sales rep, regardless of when it happened —
// this is the cleanup tool for catching up jobs that came in before a fix was live.
// Shown up but not yet paid — the exact gap between "Shown up" and "Total revenue" on the
// dashboard, surfaced directly instead of making someone notice the two numbers don't
// match and go hunting for why. No date restriction, same as Cleanup, since this is meant
// to catch anything that's fallen through the cracks regardless of when it happened.
app.get("/api/manager/unpaid-arrived", requireManager, (req, res) => {
  const db = loadDB();
  const jobs = db.sales.filter((s) => s.status === "arrived" && !s.paid && !redoFree(s)); // a free redo never needs paying
  res.json(jobs.map((s) => ({
    id: s.id, date: s.date, car: s.car, customerName: s.customerName, customerPhone: s.customerPhone,
    baseService: s.baseService, basePrice: s.basePrice || 0, total: saleTotal(s), employeeNames: workedByLabel(s),
  })).sort((a, b) => (a.date < b.date ? 1 : -1)));
});

// Appointments scheduled for today or any day before it that were never marked with any
// real outcome at all - not arrived, not no-show, not cancelled, not completed. This
// almost always means someone forgot to click anything after the appointment happened,
// not that the appointment genuinely hasn't occurred yet. Deliberately excludes anything
// scheduled for a future day, since those correctly haven't happened yet and shouldn't be
// flagged as a problem.
app.get("/api/manager/unmarked-appointments", requireManager, (req, res) => {
  const db = loadDB();
  const todayEastern = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const cutoff = endOfDayEastern(todayEastern);
  const jobs = db.sales.filter((s) =>
    (s.date <= cutoff || s.completed) && !["arrived", "no_show", "cancelled"].includes(s.status)
  );
  res.json(jobs.map((s) => ({
    id: s.id, date: s.date, car: s.car, customerName: s.customerName, customerPhone: s.customerPhone,
    baseService: s.baseService, basePrice: s.basePrice || 0, employeeNames: workedByLabel(s),
    status: s.status || "pending", serviced: !!s.completed, paid: !!s.paid,
  })).sort((a, b) => (a.date < b.date ? 1 : -1)));
});

// Jobs whose title carries a price that is different from the one the tracker is using. Open jobs fix themselves (unless the
// price was typed by hand); these are the ones that didn't: a price set by hand, or a job that is already paid or completed.
function priceMismatchSales(db) {
  const since = Date.now() - 45 * 24 * 3600 * 1000;
  return db.sales.filter((s) => {
    if (s.status === "cancelled" || s.status === "no_show" || s.priceMismatchDismissed || redoFree(s)) return false; // a free redo is meant to be $0
    const tp = parseTitlePricing(s.car);
    return tp && Math.abs((parseFloat(s.basePrice) || 0) - tp.total) >= 0.5 && !titleIsTotalWithUpsells(s, tp.total) && Date.parse(s.date) >= since;
  }).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 60);
}
// One tap: use the title's price on every job listed (a price typed by hand is replaced too, since that is what the owner is choosing). Each change is written to Edit History.
app.post("/api/manager/price-mismatches/use-title", requireManager, (req, res) => {
  const db = loadDB(); let changed = 0;
  priceMismatchSales(db).forEach((sale) => {
    const before = parseFloat(sale.basePrice) || 0;
    sale.priceLocked = false;
    applyTitlePricing(db, sale, { force: true, silent: true });
    if (Math.abs(before - sale.basePrice) >= 0.005) { logAudit(db, req, sale, "Base price (from the title)", before, sale.basePrice); changed++; }
  });
  saveDB(db); res.json({ ok: true, changed });
});
// Jobs whose title has no price, so they are kept at $0 (the add-on appointment next to a priced job). Listed so a price somebody FORGOT to type can't hide.
app.get("/api/manager/unpriced", requireManager, (req, res) => {
  const db = loadDB(), since = Date.now() - 36 * 3600 * 1000;
  res.json(db.sales.filter((s) => unpricedByTitle(s) && saleTotal(s) <= 0 && !isFinishedJob(s) && Date.parse(s.date) >= since)
    .sort((a, b) => (a.date < b.date ? -1 : 1)).slice(0, 80).map((s) => ({ id: s.id, car: s.car, customerName: s.customerName || "", date: s.date, ghlValue: s.ghlValue == null ? null : s.ghlValue })));
});
app.get("/api/manager/price-mismatches", requireManager, (req, res) => {
  const db = loadDB();
  const rows = priceMismatchSales(db).map((s) => {
    const tp = parseTitlePricing(s.car);
    const up = saleUpsellTotal(s), base = parseFloat(s.basePrice) || 0;
    return { id: s.id, car: s.car, customerName: s.customerName || "", date: s.date, basePrice: base, upsellTotal: up, trackerIncludesUpsell: up > 0 && Math.abs(base - up - tp.total) < 0.5, titlePrice: tp.total, titleDeposit: tp.deposit, ghlValue: s.ghlValue == null ? null : s.ghlValue, priceLocked: !!s.priceLocked, closed: !!(s.paid || s.completed) };
  });
  res.json(rows);
});

app.get("/api/manager/needs-cleanup", requireManager, (req, res) => {
  const db = loadDB();
  const jobs = db.sales.filter((s) => s.status !== "cancelled" && !redoFree(s) && (!s.basePrice || (!s.salesRepId && !s.isWalkIn && !s.isOnlineBooking) || !s.baseService));
  res.json(jobs.map((s) => ({
    id: s.id, date: s.date, customerName: s.customerName, customerPhone: s.customerPhone, car: s.car,
    employeeNames: workedByLabel(s), baseService: s.baseService || "",
    salesRepId: s.salesRepId || null, salesRepName: s.salesRepName || "Unassigned", isWalkIn: !!s.isWalkIn, isOnlineBooking: !!s.isOnlineBooking,
    walkInClosedByType: s.walkInClosedByType || null, walkInClosedById: s.walkInClosedById || null, walkInClosedByName: s.walkInClosedByName || null,
    basePrice: s.basePrice || 0, titlePrice: s.titlePrice == null ? null : s.titlePrice, missingPrice: !s.basePrice, missingRep: !s.salesRepId && !s.isWalkIn && !s.isOnlineBooking, missingService: !s.baseService,
  })).sort((a, b) => (a.date < b.date ? 1 : -1)));
});

// ---------- Cross-location: for the standalone combined sales rep tracker app ----------
// Read-only and one narrow write action, all gated on CROSS_LOCATION_SECRET, never the
// session/PIN system, since these are called server-to-server with no logged-in owner.

// Raw individual close records per rep, not pre-aggregated - the combining app computes
// totals, trends, day-of-week and service breakdowns, and duplicate detection itself from
// this, so each location's own endpoint stays simple and low-risk.
app.get("/api/cross-location/salesrep-closes", (req, res) => {
  if (req.query.secret !== CROSS_LOCATION_SECRET) return res.status(401).json({ error: "Bad secret." });
  const db = loadDB();
  const { start, end } = dateRangeFor(req.query);
  // Two genuinely different questions need two different date bases. "appointment" (the
  // default) filters by when the job is scheduled and matches Payroll exactly - this is
  // what Combined's period stats need, so they agree with each location's own Payroll page.
  // "closed" filters by when the deal was actually closed, regardless of when the
  // appointment happens - this is what a live "who's closing deals today" leaderboard
  // needs, matching Closing Activity instead.
  const closedBasis = req.query.dateBasis === "closed";
  const dateBasis = closedBasis ? closeTime : (s) => s.date;
  const inRangeJobs = revenueEligible(db.sales.filter((s) => s.salesRepId && inRange(dateBasis(s), start, end)), db);
  // On the closing view a booking marked as a reschedule isn't a new close. On the appointment view (the one that
  // matches Payroll) it stays, so the rep is still paid when the client shows up.
  const relevant = (closedBasis ? inRangeJobs.filter((s) => !resched(s) && !sameDayOut(s)) : inRangeJobs).filter((s) => !redoFree(s)); // on BOTH bases a free redo is not a sale, so this agrees with Payroll
  const leftOut = closedBasis ? inRangeJobs.filter((s) => resched(s) || sameDayOut(s)).map((s) => {
    const r = db.salesReps.find((x) => x.id === s.salesRepId);
    return { id: s.id, kind: resched(s) ? "reschedule" : "same-day", auto: !!s.rescheduleAutoFlagged, autoReason: s.rescheduleAutoReason || "title", car: s.car, customerName: s.customerName, date: s.date, closedAt: s.closedAt || s.date, basePrice: parseFloat(s.basePrice) || 0, status: s.status || "pending", repName: r ? r.name : "Removed rep" };
  }) : [];
  const byRep = {};
  // On the closing view, an upsell credited to a sales rep is a close of its own (the rep sold something extra), dated when it was added. It counts toward closed value and deals
  // on the leaderboard only: it is marked isUpsell with status "upsell", so no combined screen turns it into commission, and the appointment view (which matches Payroll) never sees it.
  const upsellCloses = [];
  if (closedBasis) db.sales.filter((s) => s.status !== "cancelled" && !redoFree(s)).forEach((s) => (s.upsells || []).forEach((u) => {
    if (!u.salesRepId || !u.createdAt || !inRange(u.createdAt, start, end)) return;
    const rep = db.salesReps.find((r) => r.id === u.salesRepId); if (!rep) return;
    upsellCloses.push({ rep, close: { id: "u:" + u.id, isUpsell: true, car: `${u.name} (upsell) on ${s.car}`, customerName: s.customerName, date: s.date, closedAt: u.createdAt, basePrice: parseFloat(u.price) || 0, baseService: "Upsell", status: "upsell", duringHours: isDuringBusinessHours(u.createdAt), isReschedule: false } });
  }));
  relevant.forEach((s) => {
    const rep = db.salesReps.find((r) => r.id === s.salesRepId);
    if (!rep) return;
    if (!byRep[rep.name]) byRep[rep.name] = { name: rep.name, commissionRate: rep.commissionRate || 0, afterHoursCommissionRate: rep.afterHoursCommissionRate || 0, closes: [] };
    const duringHours = isDuringBusinessHours(s.closedAt || s.date);
    byRep[rep.name].closes.push({
      id: s.id, car: s.car, customerName: s.customerName, date: s.date, closedAt: closeTime(s),
      basePrice: parseFloat(s.basePrice) || 0, baseService: s.baseService || "", status: s.status || "pending", duringHours, isReschedule: !!s.isReschedule,
    });
  });
  upsellCloses.forEach(({ rep, close }) => { if (!byRep[rep.name]) byRep[rep.name] = { name: rep.name, commissionRate: rep.commissionRate || 0, afterHoursCommissionRate: rep.afterHoursCommissionRate || 0, closes: [] }; byRep[rep.name].closes.push(close); });
  res.json({ locationLabel: SHOP_LOCATION_LABEL, perRep: Object.values(byRep), leftOut });
});

// Same shape as the owner's own Cleanup list, so the combining app can render it identically.
app.get("/api/cross-location/cleanup-list", (req, res) => {
  if (req.query.secret !== CROSS_LOCATION_SECRET) return res.status(401).json({ error: "Bad secret." });
  const db = loadDB();
  const jobs = db.sales.filter((s) => s.status !== "cancelled" && !redoFree(s) && (!s.basePrice || (!s.salesRepId && !s.isWalkIn && !s.isOnlineBooking) || !s.baseService || (s.isWalkIn && !s.walkInClosedByName)));
  res.json({
    locationLabel: SHOP_LOCATION_LABEL,
    jobs: jobs.map((s) => ({
      id: s.id, date: s.date, customerName: s.customerName, customerPhone: s.customerPhone, car: s.car,
      employeeNames: workedByLabel(s), baseService: s.baseService || "",
      salesRepId: s.salesRepId || null, salesRepName: s.salesRepName || "Unassigned", isWalkIn: !!s.isWalkIn, isOnlineBooking: !!s.isOnlineBooking,
      basePrice: s.basePrice || 0, titlePrice: s.titlePrice == null ? null : s.titlePrice, missingPrice: !s.basePrice, missingRep: !s.salesRepId && !s.isWalkIn && !s.isOnlineBooking, missingService: !s.baseService, missingCloser: !!s.isWalkIn && !s.walkInClosedByName, walkInClosedByName: s.walkInClosedByName || null,
    })).sort((a, b) => (a.date < b.date ? 1 : -1)),
    staff: [...(db.managers || []).map((m) => ({ type: "manager", id: m.id, name: m.name })), ...(db.employees || []).map((e) => ({ type: "employee", id: e.id, name: e.name }))].filter((p) => p.name),
    reps: (db.salesReps || []).map((r) => ({ id: r.id, name: r.name })),
    possibleReschedules: findPossibleReschedules(db), leftOut: recentLeftOut(db), recentMerges: recentMerges(db),
  });
});

// Deliberately narrow - only the exact fields Cleanup itself allows fixing, nothing else.
// Same as tapping the fix directly inside this tracker; just reachable from the combined app.
app.post("/api/cross-location/cleanup-fix", (req, res) => {
  if (req.query.secret !== CROSS_LOCATION_SECRET) return res.status(401).json({ error: "Bad secret." });
  const db = loadDB();
  const sale = db.sales.find((s) => s.id === req.body.saleId);
  if (!sale) return res.status(404).json({ error: "Job not found." });
  const { basePrice, baseService, isWalkIn, isOnlineBooking, salesRepId } = req.body;
  if (basePrice !== undefined) { sale.basePrice = parseFloat(basePrice) || 0; if (sale.basePrice > 0) { sale.priceLocked = true; sale.priceSource = "manual"; } }
  if (baseService !== undefined) sale.baseService = baseService;
  if (isWalkIn !== undefined) { sale.isWalkIn = !!isWalkIn; if (sale.isWalkIn) { sale.isOnlineBooking = false; sale.salesRepId = null; sale.salesRepName = "Walk-in (booked by staff)"; } }
  if (isOnlineBooking !== undefined) sale.isOnlineBooking = !!isOnlineBooking;
  if (req.body.walkInClosedByType && req.body.walkInClosedById) {          // who at this shop closed the walk-in
    const person = req.body.walkInClosedByType === "manager" ? db.managers.find((m) => m.id === req.body.walkInClosedById) : db.employees.find((e) => e.id === req.body.walkInClosedById);
    if (!person) return res.status(400).json({ error: "That person isn't at this shop." });
    sale.isWalkIn = true; sale.isOnlineBooking = false;
    logAudit(db, { auth: { label: "Rep tracker (owner)", role: "system" } }, sale, "Walk-in closer", sale.walkInClosedByName || "", person.name);
    sale.walkInClosedByType = req.body.walkInClosedByType; sale.walkInClosedById = person.id; sale.walkInClosedByName = person.name;
    sale.closerLocked = true; sale.walkInClosedAuto = null;
  }
  if (salesRepId !== undefined) {
    const rep = db.salesReps.find((r) => r.id === salesRepId);
    if (rep && rep.id !== sale.salesRepId) logAudit(db, { auth: { label: "Rep tracker (owner)", role: "system" } }, sale, "Sales rep", sale.salesRepName, rep.name);
    sale.salesRepId = salesRepId;
    sale.salesRepName = rep ? rep.name : sale.salesRepName;
    sale.repLocked = true;          // assigned by hand
  }
  saveDB(db);
  res.json({ ok: true });
});

// ---------- Editing and adding jobs from the combined rep tracker ----------
// These let the owner correct or add jobs from the combined rep tracker. The edit runs through this
// shop's own job editor (patchJobHandler), so every rule - Eastern-aware times, validation, Edit
// History - is identical to editing on this shop's own screen. Edit History just says who did it.
// Each person's pay at THIS location for one pay period, for the combined rep tracker to add up across locations. Read-only, and gated on the shared secret like the
// other cross-location routes. Uses the same function as the Payroll screen (teamPayrollLines), so the numbers are the ones you'd see there. For a period whose payroll
// has already been run, it reports what the run recorded (that's what was paid, with its adjustments); otherwise the live figures plus any adjustments still waiting.
const crossSecretOk = (req) => { const given = req.get("x-cross-secret") || req.query.secret; return !!given && given === CROSS_LOCATION_SECRET; };
// Expenses and bank deposits for the owner's combined Owner area: one feed for every shop. Read-only; the receipt and slip photos are served below, but only ones that belong to an entry.
app.get("/api/cross-location/cash-feed", (req, res) => {
  if (!crossSecretOk(req)) return res.status(401).json({ error: "Wrong secret." });
  const since = Date.parse(req.query.since || "") || Date.now() - 14 * 86400000, db = loadDB();
  const entries = db.cashEntries.filter((e) => !e.autoFromJob && ["cardExpense", "cashOut", "bankDeposit"].includes(e.type) && Date.parse(e.timestamp) >= since).slice(0, 600).map((e) => ({
    id: e.id, type: e.type, amount: Number(e.amount) || 0, category: catLabel(e.category), note: e.note || "", by: e.enteredByName || "", byType: e.enteredByType || "", timestamp: e.timestamp,
    receiptFile: e.receiptPhoto || null, store: e.receiptStore || "", ocrStatus: e.ocrStatus || (e.receiptPhoto ? "old" : "none"), flagged: !!e.flagged, flagReason: e.flagReason || "",
  }));
  res.json({ ok: true, entries });
});
// Every cash and card entry in a date range (Eastern days, "to" included), for the owner's CSV download in the rep tracker. Unlike the Money feed it has no 600 cap and it includes cash received on jobs.
app.get("/api/cross-location/cash-export", (req, res) => {
  if (!crossSecretOk(req)) return res.status(401).json({ error: "Wrong secret." });
  const ok = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || "")), from = ok(req.query.from) ? req.query.from : "2000-01-01", to = ok(req.query.to) ? req.query.to : "2100-01-01";
  const next = new Date(to + "T12:00:00Z"); next.setUTCDate(next.getUTCDate() + 1);
  const lo = Date.parse(startOfDayEastern(from)), hi = Date.parse(startOfDayEastern(next.toISOString().slice(0, 10))), db = loadDB(), saleById = new Map(db.sales.map((x) => [x.id, x]));
  const entries = db.cashEntries.filter((e) => { const t = Date.parse(e.timestamp); return t >= lo && t < hi && ["cardExpense", "cashOut", "bankDeposit", "cashIn"].includes(e.type); }).slice(0, 20000).map((e) => {
    const sale = e.saleId ? saleById.get(e.saleId) : null;
    return { id: e.id, type: e.type, amount: Number(e.amount) || 0, category: catLabel(e.category), note: e.note || "", by: e.enteredByName || "", timestamp: e.timestamp, store: e.receiptStore || "", fromJob: !!e.autoFromJob,
      customer: sale ? sale.customerName || "" : "", car: sale ? sale.car || "" : "", notCash: !!e.notCash, hasReceipt: !!e.receiptPhoto, flagged: !!e.flagged, flagReason: e.flagReason || "" };
  });
  res.json({ ok: true, entries });
});
app.get("/api/cross-location/cash-photo/:file", (req, res) => {
  if (!crossSecretOk(req)) return res.status(401).end();
  const f = path.basename(String(req.params.file || "")), db = loadDB();
  if (!db.cashEntries.some((e) => e.receiptPhoto === f)) return res.status(404).end();
  const fp = path.join(PHOTOS_DIR, f); if (!fs.existsSync(fp)) return res.status(404).end();
  res.sendFile(fp);
});
// The money collected, for the owner's combined revenue screen in the rep tracker. It is exactly the Dashboard's "Total revenue": jobs marked PAID, base price plus upsells, in the period.
app.get("/api/cross-location/revenue", (req, res) => {
  if (!crossSecretOk(req)) return res.status(401).json({ error: "Bad secret." });
  const db = loadDB(), { start, end } = dateRangeFor(req.query), r2 = (n) => Math.round(n * 100) / 100;
  const sales = revenueEligible(db.sales.filter((s) => inRange(s.date, start, end)), db), paid = sales.filter((s) => s.paid);
  // The PROJECTION: what is collected, plus what is booked on top of it: cars that have arrived but are not paid yet, and jobs still to come (booked, not shown yet). The same buckets as the Dashboard's booking pipeline;
  // a cancelled job is already out, and a no-show or unconfirmed job is never counted. Base price plus upsells, and nothing before the revenue start date, exactly like the revenue itself.
  const tot = (list) => r2(list.reduce((a, s) => a + saleTotal(s), 0)), unpaid = sales.filter((s) => !s.paid), arrivedUnpaid = unpaid.filter((s) => s.status === "arrived"), pending = unpaid.filter((s) => !s.status || s.status === "pending");
  const priced = (list) => list.filter((s) => saleTotal(s) > 0).length;       // the counts are of jobs that carry a price (a free redo is not "a job booked")
  const booked = { arrivedUnpaid: tot(arrivedUnpaid), arrivedUnpaidCount: priced(arrivedUnpaid), pending: tot(pending), pendingCount: priced(pending) }; booked.projected = r2(tot(paid) + booked.arrivedUnpaid + booked.pending);
  res.json({ booked, revenue: r2(paid.reduce((a, s) => a + saleTotal(s), 0)), upsellRevenue: r2(paid.reduce((a, s) => a + saleUpsellTotal(s), 0)), walkInRevenue: r2(paid.filter((s) => s.isWalkIn).reduce((a, s) => a + saleTotal(s), 0)),
    paidJobs: paid.length, carsServiced: sales.filter((s) => s.completed).length, range: { start: EASTERN_DAY_FMT.format(new Date(start)), end: EASTERN_DAY_FMT.format(new Date(end)) } });
});
app.get("/api/cross-location/people-pay", (req, res) => {
  if (!crossSecretOk(req)) return res.status(401).json({ error: "Bad secret." });
  const db = loadDB(), today = trackerToday(), all = paySchedule.periods();
  const containingIndex = all.findIndex((p) => p.start <= today && today <= p.end);
  const period = req.query.periodId ? all.find((p) => p.id === String(req.query.periodId)) : all[containingIndex];
  if (!period) return res.status(400).json({ error: "That pay period isn't known here." });
  const run = payRuns(db).find((r) => r.periodId === period.id) || null;
  const waiting = payAdjustments(db).filter((a) => !a.appliedRunId), st0 = payrollStatus(db, period), plan = st0.runnable ? carryPlan(db, period) : { under: [], over: [] };      // the period about to be run: what the last payroll missed (proposed, NOT counted until approved)
  const people = [];
  teamPayrollLines(db, period, { detail: true }).forEach((l) => {
    const runLine = run && !run.skipped ? (run.lines || []).find((x) => x.key === l.key) || null : null;
    const src = runLine || l;                                   // a closed run's own numbers if there is one
    const myWait = waiting.filter((a) => payKey(a.personType, a.personId) === l.key), myCarry = plan.under.filter((x) => x.key === l.key);
    const adjustments = runLine ? runLine.adjustmentsTotal : run ? 0 : payRound(myWait.reduce((t, a) => t + a.amount, 0));
    const adjItems = runLine ? (runLine.adjustments || []).map((a) => ({ text: a.note, amount: a.amount })) : run ? [] : myWait.map((a) => ({ text: a.note, amount: a.amount }));
    if (l.detail && l.detail.breakdown && adjItems.length) l.detail.breakdown.lines.push({ key: "adjust", label: "Added from earlier pay periods", amount: adjustments, how: runLine ? "Added to this payroll when it was run." : "Approved earlier and waiting for this payroll.", items: adjItems });
    if (l.detail && l.detail.breakdown && myCarry.length) l.detail.breakdown.lines.push({ key: "proposed", label: "Missed on the last pay period", amount: 0, proposed: payRound(myCarry.reduce((t, x) => t + x.amount, 0)), how: "NOT added yet. It is only added if you approve it when you run payroll.", items: myCarry.map((x) => ({ text: `Changed since the ${x.from} payroll was run`, amount: x.amount })) });
    if (runLine && l.detail && l.detail.breakdown && payRound(l.subtotal) !== runLine.subtotal) l.detail.breakdown.changedSinceRun = { recorded: runLine.subtotal, now: payRound(l.subtotal) };      // a run keeps its own numbers: say when today's lines no longer match what was recorded
    if (!(src.subtotal !== 0 || adjustments !== 0 || l.payType || runLine)) return;       // nobody on this person's row: leave them off, as a payroll run does
    people.push({ name: l.name, role: l.personType === "manager" ? "manager" : "tech", payType: l.payType || null,
      base: src.base, upsellCommission: src.upsellCommission, walkInCommission: src.walkInCommission, tips: src.tips, subtotal: src.subtotal,
      adjustments, total: payRound(src.subtotal + adjustments), daysPresent: src.daysPresent || 0,
      changedSinceRun: !!(runLine && payRound(l.subtotal) !== runLine.subtotal), detail: l.detail });
  });
  let warnings = [];
  try { warnings = payrollPreview(db, period).warnings.map((w) => ({ code: w.code, count: w.count, text: w.text, items: (w.items || []).slice(0, 12), periodId: w.periodId || null, periodStart: w.periodStart || null, periodEnd: w.periodEnd || null })); } catch (e) { warnings = []; }
  res.json({ location: SHOP_LOCATION_LABEL, warnings, state: run ? (run.skipped ? "skipped" : "run") : "open", runClosedAt: run && !run.skipped ? run.closedAt : null,
    period: { id: period.id, start: period.start, end: period.end, name: period.name, kind: period.kind, workDays: period.workDays, submit: period.submit || null, paid: period.paid || null },
    people, ...(req.query.list ? { containingIndex, periods: all.map((p) => ({ id: p.id, start: p.start, end: p.end, name: p.name, kind: p.kind, paid: p.paid || null })) } : {}) });
});

// Sales rep pay at THIS location for one date range (their pay period is its own Thursday-to-Wednesday cycle). Read-only. Same figures as the Payroll screen's sales rep section.
app.get("/api/cross-location/salesrep-pay", (req, res) => {
  if (!crossSecretOk(req)) return res.status(401).json({ error: "Bad secret." });
  const ymd = /^\d{4}-\d{2}-\d{2}$/, start = String(req.query.start || ""), end = String(req.query.end || "");
  if (!ymd.test(start) || !ymd.test(end) || start > end) return res.status(400).json({ error: "A start and end date (YYYY-MM-DD) are required." });
  const p = buildPayroll(loadDB(), { period: "custom", startDate: start, endDate: end });
  res.json({ location: SHOP_LOCATION_LABEL, start, end, reps: (p.salesReps || []).map((r) => ({ name: r.name, commissionRate: r.commissionRate || 0, afterHoursCommissionRate: r.afterHoursCommissionRate || 0,
    totalBooked: r.totalBooked, showedCount: r.showedCount, noShowCount: r.noShowCount, showedValue: r.showedValue, commission: r.commission, duringHoursCount: r.duringHoursCount, afterHoursCount: r.afterHoursCount, duplicateCount: (r.duplicateWarnings || []).length })) });
});

// ===== Find an appointment and add an upsell: used by the rep tracker's sales-team screen. Secret-gated, like the other cross-location routes. =====
const repKey = (n) => String(n || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const upsellCreditName = (db, u) => (u.salesRepId ? (u.salesRepName || "Removed rep") + " (sales rep)" : u.employeeId ? ((db.employees.find((e) => e.id === u.employeeId) || {}).name || "Removed tech") + " (tech)" : u.managerId ? ((db.managers.find((m) => m.id === u.managerId) || {}).name || "Removed manager") + " (manager)" : "Unassigned");
// Search every appointment from 60 days back to 180 days ahead by customer name, car, service, rep or phone digits. Never returns a phone number or email.
app.get("/api/cross-location/appointments-search", (req, res) => {
  if (!crossSecretOk(req)) return res.status(401).json({ error: "Bad secret." });
  const db = loadDB(), q = String(req.query.q || "").trim().toLowerCase(), digits = q.replace(/\D/g, "");
  if (q.length < 2) return res.json({ location: SHOP_LOCATION_LABEL, results: [] });
  const tokens = q.split(/\s+/).filter(Boolean), now = Date.now(), lo = now - 60 * 86400000, hi = now + 180 * 86400000;
  const hits = db.sales.filter((s) => {
    if (s.status === "cancelled") return false;
    const t = Date.parse(s.date); if (isNaN(t) || t < lo || t > hi) return false;
    const rep = s.salesRepId ? (db.salesReps.find((r) => r.id === s.salesRepId) || {}).name || "" : "";
    const hay = `${s.customerName || ""} ${s.car || ""} ${s.baseService || ""} ${rep}`.toLowerCase();
    return tokens.every((tk) => hay.includes(tk)) || (digits.length >= 4 && String(s.customerPhone || "").replace(/\D/g, "").includes(digits));
  }).sort((a, b) => Math.abs(Date.parse(a.date) - now) - Math.abs(Date.parse(b.date) - now)).slice(0, 25);
  res.json({ location: SHOP_LOCATION_LABEL, results: hits.map((s) => ({ id: s.id, car: s.car, customerName: s.customerName || "", date: s.date, baseService: s.baseService || "", status: s.status || "pending",
    salesRepName: s.salesRepId ? ((db.salesReps.find((r) => r.id === s.salesRepId) || {}).name || null) : null, isOnlineBooking: !!s.isOnlineBooking, isWalkIn: !!s.isWalkIn,
    upsells: (s.upsells || []).map((u) => ({ id: u.id, name: u.name, price: u.price, creditedTo: upsellCreditName(db, u), addedVia: u.addedVia || null, createdAt: u.createdAt || null })) })) });
});
const auditAdd = (db, entry) => { if (!db.auditLog) db.auditLog = []; db.auditLog.unshift({ id: newId(), timestamp: new Date().toISOString(), ...entry }); db.auditLog = db.auditLog.slice(0, AUDIT_KEEP); };
// Add an upsell to an appointment, credited to a named sales rep (who must be set up at this location).
app.post("/api/cross-location/rep-upsell", (req, res) => {
  if (!crossSecretOk(req)) return res.status(401).json({ error: "Bad secret." });
  const db = loadDB(), { saleId, name, price, creditName, addedBy } = req.body || {};
  const sale = db.sales.find((s) => s.id === saleId);
  if (!sale) return res.status(404).json({ error: "That appointment wasn't found." });
  if (sale.status === "cancelled") return res.status(400).json({ error: "That appointment is cancelled." });
  const label = String(name || "").trim(), amt = Number(price);
  if (!label || label.length > 60) return res.status(400).json({ error: "Give the upsell a name (up to 60 characters)." });
  if (!isFinite(amt) || amt <= 0 || amt > 100000) return res.status(400).json({ error: "Enter the upsell's price, more than $0." });
  const rep = db.salesReps.find((r) => repKey(r.name) === repKey(creditName));
  if (!rep) return res.status(400).json({ error: `"${creditName || ""}" isn't set up as a sales rep at ${SHOP_LOCATION_LABEL}. Add them on that location's Sales Reps page first.` });
  sale.upsells = sale.upsells || [];
  const now = Date.now();
  if (sale.upsells.some((u) => u.salesRepId === rep.id && u.name === label && Number(u.price) === amt && u.createdAt && now - Date.parse(u.createdAt) < 120000)) return res.status(409).json({ error: "That exact upsell was just added. Not adding it twice." });
  const upsell = { id: newId(), name: label, price: Math.round(amt * 100) / 100, employeeId: null, managerId: null, salesRepId: rep.id, salesRepName: rep.name, createdAt: new Date(now).toISOString(), addedVia: "rep-tracker", addedBy: String(addedBy || "").slice(0, 60) };
  sale.upsells.push(upsell);
  auditAdd(db, { actor: `Rep tracker (${upsell.addedBy || "unknown"})`, saleId: sale.id, car: sale.car, field: "Upsell added", oldValue: "", newValue: `${label} $${upsell.price} credited to ${rep.name}` });
  saveDB(db);
  res.json({ ok: true, location: SHOP_LOCATION_LABEL, upsell: { id: upsell.id, name: upsell.name, price: upsell.price, creditedTo: rep.name, createdAt: upsell.createdAt } });
});
// Undo: only the person who added it (by name) and only within 30 minutes. The owner can remove any upsell from this location's own tracker.
app.post("/api/cross-location/rep-upsell/undo", (req, res) => {
  if (!crossSecretOk(req)) return res.status(401).json({ error: "Bad secret." });
  const db = loadDB(), { saleId, upsellId, addedBy } = req.body || {};
  const sale = db.sales.find((s) => s.id === saleId), u = sale && (sale.upsells || []).find((x) => x.id === upsellId);
  if (!u) return res.status(404).json({ error: "That upsell wasn't found." });
  if (u.addedVia !== "rep-tracker" || repKey(u.addedBy) !== repKey(addedBy)) return res.status(403).json({ error: "Only the person who added an upsell can undo it. Ask the owner to remove it." });
  if (!u.createdAt || Date.now() - Date.parse(u.createdAt) > 30 * 60000) return res.status(403).json({ error: "It's been more than 30 minutes, so only the owner can remove it now." });
  sale.upsells = sale.upsells.filter((x) => x.id !== upsellId);
  auditAdd(db, { actor: `Rep tracker (${u.addedBy})`, saleId: sale.id, car: sale.car, field: "Upsell removed", oldValue: `${u.name} $${u.price} credited to ${u.salesRepName}`, newValue: "" });
  saveDB(db); res.json({ ok: true });
});
// Upsells a rep has had credited since the start of today (Eastern), for the "My upsells today" list.
app.get("/api/cross-location/rep-upsells", (req, res) => {
  if (!crossSecretOk(req)) return res.status(401).json({ error: "Bad secret." });
  const db = loadDB(), who = repKey(req.query.name), me = repKey(req.query.addedBy || req.query.name), today = EASTERN_DAY_FMT.format(new Date()), out = [];
  db.sales.forEach((s) => (s.upsells || []).forEach((u) => {
    if (!u.salesRepId || repKey(u.salesRepName) !== who || !u.createdAt || EASTERN_DAY_FMT.format(new Date(u.createdAt)) !== today) return;
    out.push({ saleId: s.id, upsellId: u.id, name: u.name, price: u.price, car: s.car, customerName: s.customerName || "", createdAt: u.createdAt, addedBy: u.addedBy || "", canUndo: u.addedVia === "rep-tracker" && repKey(u.addedBy) === me && Date.now() - Date.parse(u.createdAt) <= 30 * 60000 });
  }));
  out.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  res.json({ location: SHOP_LOCATION_LABEL, upsells: out });
});

app.get("/api/cross-location/salesreps", (req, res) => {
  if (req.query.secret !== CROSS_LOCATION_SECRET) return res.status(401).json({ error: "Bad secret." });
  const db = loadDB();
  const detail = req.query.detail === "1";      // rates only when asked for (the rep tracker asks from behind its passcode)
  res.json({ locationLabel: SHOP_LOCATION_LABEL, salesReps: db.salesReps.map((r) => ({ id: r.id, name: r.name, initials: r.initials || "", ...(detail ? { commissionRate: r.commissionRate || 0, afterHoursCommissionRate: r.afterHoursCommissionRate || 0 } : {}) })) });
});


// The rep tracker adds a sales rep to this shop, so ONE action adds the same rep to every shop. It follows the same rules as everywhere else here, plus the ones adding a rep in three places
// needs: no second rep with the same name or initials, and a PIN nobody else at this shop already uses (a shop's login tries the owner, managers, techs and then reps, so a rep whose
// PIN matched anyone else would silently log in as that person). A rep who is already here is left exactly as they are.
app.post("/api/cross-location/salesreps", (req, res) => {
  if (!crossSecretOk(req)) return res.status(401).json({ error: "Bad secret." });
  const db = loadDB(), b = req.body || {}, name = String(b.name || "").trim().replace(/\s+/g, " "), initials = String(b.initials || "").trim().toUpperCase(), pin = String(b.pin || "");
  if (name.length < 2 || name.length > 60) return res.status(400).json({ error: "Enter the rep's name." });
  if (!/^[A-Z0-9]{1,5}$/.test(initials)) return res.status(400).json({ error: "Initials are 1 to 5 letters or numbers." });
  if (!/^\d{4,12}$/.test(pin)) return res.status(400).json({ error: "The PIN has to be 4 to 12 digits." });
  const rate = (v) => { const n = v === undefined || v === null || v === "" ? 0 : Number(v); return Number.isFinite(n) && n >= 0 && n <= 100 ? n : NaN; };
  const c1 = rate(b.commissionRate), c2 = rate(b.afterHoursCommissionRate);
  if (Number.isNaN(c1) || Number.isNaN(c2)) return res.status(400).json({ error: "Commission rates are percents from 0 to 100." });
  let phone; if (b.phone) { phone = normalizePhone(b.phone); if (!phone) return res.status(400).json({ error: "That doesn't look like a US phone number. Use 10 digits." }); }
  const norm = (n) => String(n || "").trim().replace(/\s+/g, " ").toLowerCase();
  const sameName = db.salesReps.find((r) => norm(r.name) === norm(name)), sameInit = db.salesReps.find((r) => String(r.initials || "").toUpperCase() === initials);
  if (sameName && sameInit && sameName.id === sameInit.id) return res.json({ ok: true, created: false, already: true, rep: { name: sameName.name, initials: sameName.initials } });
  if (sameName) return res.status(409).json({ error: `${sameName.name} is already here with ${sameName.initials ? "the initials " + sameName.initials : "no initials"}. Fix them in this shop's Sales Reps tab, or use those initials.` });
  if (sameInit) return res.status(409).json({ error: `The initials ${initials} already belong to ${sameInit.name} at this shop.` });
  const h = hash(pin);
  if ((db.ownerPinHash && h === db.ownerPinHash) || db.managers.some((m) => m.pinHash === h) || db.employees.some((e) => e.pinHash === h) || db.salesReps.some((r) => r.pinHash === h)) return res.status(409).json({ error: "That PIN is already used by someone at this shop. Choose a different one." });
  const rep = { id: newId(), name, initials, pinHash: h, commissionRate: c1, afterHoursCommissionRate: c2 }; if (phone) rep.phone = phone;
  db.salesReps.push(rep); saveDB(db);
  const clash = [...db.employees, ...db.managers].find((p) => String(p.initials || "").toUpperCase() === initials);
  res.json({ ok: true, created: true, id: rep.id, rep: { name: rep.name, initials: rep.initials }, ...(clash ? { warning: `${clash.name} here also uses the initials ${initials}. A title that starts with them goes to the sales rep.` } : {}) });
});

// Only these fields can be changed from there - nothing about payments, techs, upsells or deleting.
const CROSS_EDITABLE = ["closedAt", "date", "car", "basePrice", "baseService", "salesRepId", "isWalkIn", "isOnlineBooking", "status", "isReschedule", "rescheduleDismissed", "sameDayExempt"];
app.post("/api/cross-location/job-edit", (req, res) => {
  if (req.query.secret !== CROSS_LOCATION_SECRET) return res.status(401).json({ error: "Bad secret." });
  const db = loadDB();
  const sale = db.sales.find((s) => s.id === req.body.saleId);
  if (!sale) return res.status(404).json({ error: "Job not found." });
  const body = {};
  CROSS_EDITABLE.forEach((k) => { if (req.body[k] !== undefined) body[k] = req.body[k]; });
  // Checked up front so a bad value gets a clear message instead of being silently ignored.
  if (body.closedAt !== undefined && !normalizeDate(body.closedAt)) return res.status(400).json({ error: "That closing time isn't a valid date and time." });
  if (body.date !== undefined && !normalizeDate(body.date)) return res.status(400).json({ error: "That appointment time isn't a valid date and time." });
  if (body.basePrice !== undefined && !(parseFloat(body.basePrice) >= 0)) return res.status(400).json({ error: "Price must be a number, 0 or more." });
  if (body.car !== undefined && !String(body.car).trim()) return res.status(400).json({ error: "The title can't be empty." });
  if (body.status !== undefined && !["pending", "arrived", "no_show", "cancelled"].includes(body.status)) return res.status(400).json({ error: "Unknown status." });
  if (body.salesRepId !== undefined && !db.salesReps.some((r) => r.id === body.salesRepId)) return res.status(400).json({ error: "That sales rep doesn't exist at this location." });
  if ((body.isReschedule !== undefined && typeof body.isReschedule !== "boolean") || (body.rescheduleDismissed !== undefined && typeof body.rescheduleDismissed !== "boolean") || (body.sameDayExempt !== undefined && typeof body.sameDayExempt !== "boolean")) return res.status(400).json({ error: "That must be true or false." });
  req.params = { id: sale.id };
  req.body = body;
  req.auth = { role: "owner", id: "rep-tracker", label: "Rep tracker (owner)" };
  // Say which fields were actually applied, so the caller can tell a tracker that hasn't been updated yet
  // (it would silently ignore a field it doesn't know) from one that really did the change.
  const sendJson = res.json.bind(res);
  res.json = (obj) => sendJson(obj && obj.ok ? { ...obj, applied: Object.keys(body) } : obj);
  return patchJobHandler(req, res);
});

// Adds a job that never made it into the tracker. Unlike the shop's own add-job form it needs no
// tech, and it takes the sales rep and the REAL closing time, since those decide the commission.
app.post("/api/cross-location/job-add", (req, res) => {
  if (req.query.secret !== CROSS_LOCATION_SECRET) return res.status(401).json({ error: "Bad secret." });
  const db = loadDB();
  const { customerName, car, date, closedAt, basePrice, baseService, salesRepId, isWalkIn, isOnlineBooking, status, force } = req.body;
  if (!String(car || "").trim()) return res.status(400).json({ error: "Enter the car / title." });
  const apptIso = normalizeDate(date);
  if (!apptIso) return res.status(400).json({ error: "Enter the appointment date and time." });
  const closedIso = closedAt ? normalizeDate(closedAt) : new Date().toISOString();
  if (!closedIso) return res.status(400).json({ error: "That closing time isn't a valid date and time." });
  const typedPrice = basePrice === undefined || basePrice === null || basePrice === "" ? 0 : parseFloat(basePrice);
  if (!(typedPrice >= 0)) return res.status(400).json({ error: "Price must be a number, 0 or more." });
  // Left blank, the price comes from the title ("... $644-$50"); a price typed here is used as typed.
  const titlePricing = parseTitlePricing(car);
  const price = typedPrice > 0 ? typedPrice : (titlePricing ? titlePricing.total : 0);
  const st = status || "pending";
  if (!["pending", "arrived", "no_show"].includes(st)) return res.status(400).json({ error: "Unknown status." });
  let rep = null;
  if (salesRepId) {
    rep = db.salesReps.find((r) => r.id === salesRepId);
    if (!rep) return res.status(400).json({ error: "That sales rep doesn't exist at this location." });
  }
  // The most likely mistake is adding something that's already there - same customer, similar title,
  // same day. Say so first; the caller can resend with force to add it anyway.
  const cust = String(customerName || "").trim().toLowerCase();
  const title = String(car).trim().toLowerCase();
  if (cust && !force) {
    const dupe = db.sales.find((s) => s.status !== "cancelled" && String(s.customerName || "").trim().toLowerCase() === cust
      && EASTERN_DAY_FMT.format(new Date(s.date)) === EASTERN_DAY_FMT.format(new Date(apptIso))
      && (String(s.car || "").toLowerCase().includes(title) || title.includes(String(s.car || "").toLowerCase())));
    if (dupe) return res.status(409).json({ duplicate: true, error: `A job for ${customerName.trim()} with a similar title is already on the books for that day.`, existing: { id: dupe.id, car: dupe.car, date: dupe.date } });
  }
  const sale = {
    id: newId(), date: apptIso, closedAt: closedIso, customerName: String(customerName || "").trim(), car: String(car).trim(),
    employeeIds: [], employeeNames: "Unassigned", baseService: baseService || "", basePrice: price,
    syncedFromGHL: false, upsells: [], status: st, completed: false, paid: false,
    salesRepId: null, salesRepName: "Unassigned", isWalkIn: false, isOnlineBooking: false,
  };
  if (isWalkIn) { sale.isWalkIn = true; sale.salesRepName = "Walk-in (booked by staff)"; }
  else if (isOnlineBooking) { sale.isOnlineBooking = true; sale.salesRepName = "Online Booking"; }
  else if (rep) { sale.salesRepId = rep.id; sale.salesRepName = rep.name; }
  if (typedPrice > 0) { sale.priceLocked = true; sale.priceSource = "manual"; } // typed in the add form: used exactly as typed
  applyTitleRules(db, sale, { silent: true }); // records the deposit and the title's price too (and notices a redo)
  db.sales.push(sale);
  if (!db.auditLog) db.auditLog = [];
  db.auditLog.unshift({ id: newId(), timestamp: new Date().toISOString(), actor: "Rep tracker (owner)", saleId: sale.id, car: sale.car, field: "Job added", oldValue: null, newValue: `${sale.salesRepName} · $${sale.basePrice}` });
  db.auditLog = db.auditLog.slice(0, AUDIT_KEEP);
  saveDB(db);
  res.json({ ok: true, id: sale.id });
});

// Jobs whose credited rep is not the rep named in the initials of the title, and that nobody assigned by hand: either the title was changed after the credit was given (in GHL, or on the job card of a car that had already arrived),
// or the credit was wrong from the start. One tap gives the credit to the rep in the title, or keeps it as it is (and stops this job being listed).
app.get("/api/manager/credit-mismatch", requireManager, (req, res) => {
  const db = loadDB(), lo = Date.now() - 60 * 86400000;
  const rows = db.sales.filter((s) => s.status !== "cancelled" && !s.isRedo && s.date && Date.parse(s.date) >= lo && !manualRepCredit(db, s)).map((s) => {
    const t = repFromTitleInitials(db, s.car);
    return t && t.id !== s.salesRepId ? { id: s.id, car: s.car, date: s.date, status: s.status || "pending", paid: !!s.paid, price: parseFloat(s.basePrice) || 0, creditedTo: s.salesRepName || "Unassigned", titleRep: t.name, titleRepId: t.id, closedAt: s.closedAt || null } : null;
  }).filter(Boolean).sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  res.json({ rows, days: 60 });
});
app.post("/api/manager/credit-fix", requireManager, (req, res) => {
  const db = loadDB(), sale = db.sales.find((x) => x.id === (req.body || {}).saleId), action = (req.body || {}).action;
  if (!sale) return res.status(404).json({ error: "Job not found." });
  if (!["title", "keep"].includes(action)) return res.status(400).json({ error: "Pick give the credit to the rep in the title, or keep it." });
  const t = repFromTitleInitials(db, sale.car);
  if (!t) return res.status(400).json({ error: "This job's title has no rep's initials." });
  if (action === "title") {
    if (t.id !== sale.salesRepId) { logAudit(db, req, sale, "Sales rep (from the title)", sale.salesRepName, t.name); sale.salesRepId = t.id; sale.salesRepName = t.name; sale.isWalkIn = false; sale.isOnlineBooking = false; }
  } else { logAudit(db, req, sale, "Sales rep (kept as is)", t.name, sale.salesRepName || "Unassigned"); sale.repLocked = true; }
  saveDB(db);
  res.json({ ok: true, creditedTo: sale.salesRepName });
});
// Auto-fix as much of Cleanup as can be safely derived from data already on the job —
// the car/title text — using the exact same detection already proven for the live GHL
// flow and bulk import. Only acts when a real pattern is found; price can never be
// guessed and always needs a human, so it's reported but never touched here.
app.post("/api/manager/cleanup-auto-fix", requireManager, (req, res) => {
  const db = loadDB();
  const dryRun = !!req.body.dryRun;
  const jobs = db.sales.filter((s) => s.status !== "cancelled" && (!s.basePrice || (!s.salesRepId && !s.isWalkIn) || !s.baseService));
  const results = { fixedService: 0, fixedRep: 0, stillNeedsPrice: 0, stillNeedsManualService: 0, stillNeedsManualRep: 0, preview: [] };

  jobs.forEach((s) => {
    const hadService = !!s.baseService;
    const hadRep = !!(s.salesRepId || s.isWalkIn);
    const hadPrice = !!s.basePrice;

    let serviceFix = null, repFix = null;
    if (!hadService) {
      const guessed = guessServiceFromTitle(s.car);
      if (guessed) serviceFix = guessed;
    }
    if (!hadRep) {
      const rep = repFromTitleInitials(db, s.car);
      if (rep) repFix = rep;
    }

    if (serviceFix || repFix) {
      results.preview.push({ id: s.id, car: s.car, serviceFix, repFix: repFix ? repFix.name : null });
      if (!dryRun) {
        if (serviceFix) { logAudit(db, req, s, "Service", s.baseService, serviceFix); s.baseService = serviceFix; }
        if (repFix) { logAudit(db, req, s, "Sales rep", s.salesRepName, repFix.name); s.salesRepId = repFix.id; s.salesRepName = repFix.name; s.isWalkIn = false; }
      }
      if (serviceFix) results.fixedService++;
      if (repFix) results.fixedRep++;
    }

    if (!hadPrice) results.stillNeedsPrice++;
    if (!hadService && !serviceFix) results.stillNeedsManualService++;
    if (!hadRep && !repFix) results.stillNeedsManualRep++;
  });

  if (!dryRun) saveDB(db);
  res.json({ ok: true, dryRun, totalJobsChecked: jobs.length, ...results });
});

// Bulk-mark several jobs as Online Booking at once — for the real scenario where a
// backlog of genuine website self-bookings all sit flagged as "missing a rep" simply
// because nobody typed initials into a title nobody filled out themselves.
app.post("/api/manager/cleanup-mark-online", requireManager, (req, res) => {
  const db = loadDB();
  const { ids } = req.body;
  if (!Array.isArray(ids) || ids.length === 0) return res.status(400).json({ error: "No jobs selected." });
  let fixed = 0;
  ids.forEach((id) => {
    const sale = db.sales.find((s) => s.id === id);
    if (!sale) return;
    logAudit(db, req, sale, "Sales rep", sale.salesRepName, "Online Booking");
    sale.isOnlineBooking = true;
    sale.salesRepId = null; sale.salesRepName = "Online Booking"; sale.isWalkIn = false;
    sale.walkInClosedByType = null; sale.walkInClosedById = null; sale.walkInClosedByName = null;
    fixed++;
  });
  saveDB(db);
  res.json({ ok: true, fixed });
});

// Which GHL calendar means which service — a far more reliable signal than the title text,
// since a genuine online booking's title is often just the customer's name with nothing to
// guess a service from at all. The calendar itself is unambiguous.
app.get("/api/manager/calendar-service-map", requireManager, (req, res) => {
  const db = loadDB();
  // Every distinct calendarId already seen in the data, with one real example so the owner
  // can recognize which is which without needing to go look it up in GHL.
  const seen = {};
  db.sales.filter((s) => s.calendarId).forEach((s) => {
    if (!seen[s.calendarId]) seen[s.calendarId] = { calendarId: s.calendarId, exampleCar: s.car, exampleService: s.baseService || "" };
  });
  res.json({ map: db.calendarServiceMap || {}, seenCalendars: Object.values(seen) });
});

app.post("/api/manager/calendar-service-map", requireManager, (req, res) => {
  const db = loadDB();
  const { calendarId, service } = req.body;
  if (!calendarId || !service) return res.status(400).json({ error: "calendarId and service are required." });
  if (!db.calendarServiceMap) db.calendarServiceMap = {};
  db.calendarServiceMap[calendarId] = service;
  saveDB(db);
  res.json({ ok: true, map: db.calendarServiceMap });
});

// Re-checks every job still missing a service against the calendar mapping above — for
// jobs that already have a calendarId stored but no title-text keyword to guess from.
app.post("/api/manager/cleanup-fix-by-calendar", requireManager, (req, res) => {
  const db = loadDB();
  const dryRun = !!req.body.dryRun;
  const map = db.calendarServiceMap || {};
  const jobs = db.sales.filter((s) => s.status !== "cancelled" && !s.baseService && s.calendarId && map[s.calendarId]);
  const preview = jobs.map((s) => ({ id: s.id, car: s.car, calendarId: s.calendarId, serviceFix: map[s.calendarId] }));
  if (!dryRun) {
    jobs.forEach((s) => {
      logAudit(db, req, s, "Service", s.baseService, map[s.calendarId]);
      s.baseService = map[s.calendarId];
    });
    saveDB(db);
  }
  res.json({ ok: true, dryRun, fixed: jobs.length, preview });
});

// Tips - pick a job, amount auto-splits evenly among whoever's assigned to it.
const money$ = (n) => `$${(Math.round((Number(n) || 0) * 100) / 100).toFixed(2)}`;
const TIP_SELF_UNDO_MS = Number(process.env.TIP_SELF_UNDO_MS ?? 10 * 60 * 1000);       // a person can take back their OWN tip for 10 minutes
// The payroll run (if any) that has already counted a tip. A tip belongs to the pay period of the job's date. Once that payroll has been run (or skipped and carried
// forward), taking the tip away would silently change a check that's already gone out, so that has to be a payroll adjustment instead.
function tipRunBlock(db, tip) {
  const ymd = tip.date ? EASTERN_DAY_FMT.format(new Date(tip.date)) : null;
  const period = ymd ? paySchedule.periodContaining(ymd) : null;
  const run = period ? payRuns(db).find((r) => r.periodId === period.id) : null;
  return run ? { period, run } : null;
}
// Only the owner sees what each person was paid from a tip. Everyone else sees the tip, who was on the car, and their own share.
function tipForViewer(t, auth) {
  if (auth && auth.role === "owner") return t;
  return { ...t, split: (t.split || []).map((p) => ({ personType: p.personType, name: p.name, amount: auth && p.personId === auth.id && p.personType === auth.role ? p.amount : null })).map((p) => (p.amount === null ? { personType: p.personType, name: p.name } : p)) };
}
const tipView = (db, t, auth) => {
  const block = tipRunBlock(db, t);
  return { id: t.id, amount: t.amount, timestamp: t.timestamp, loggedByName: t.loggedByName || "", split: tipForViewer(t, auth).split.map((p) => ({ name: p.name, personType: p.personType, ...(p.amount !== undefined ? { amount: p.amount } : {}) })),
    removable: !block, blockedReason: block ? `Payroll for ${payShortDate(block.period.start)} to ${payShortDate(block.period.end)} has already been run. To correct this tip, add an adjustment on the Payroll screen.` : "" };
};
app.post("/api/manager/tips", requireAnyStaff, (req, res) => {
  const db = loadDB();
  const { saleId, amount } = req.body;
  const sale = db.sales.find((s) => s.id === saleId);
  const amt = parseFloat(amount);
  if (!sale) return res.status(404).json({ error: "Job not found." });
  if (!amt || amt <= 0) return res.status(400).json({ error: "A real amount is required." });
  // Techs AND any manager who helped hands-on both count toward the split - same
  // "who actually worked this car" logic already used for car commission.
  const workers = [
    ...saleEmployeeIds(sale).map((id) => ({ personType: "employee", personId: id })),
    ...(sale.managerHelperIds || []).map((id) => ({ personType: "manager", personId: id })),
  ];
  if (workers.length === 0) return res.status(400).json({ error: "No one is assigned to this car yet. Add who worked on it first, then add the tip." });
  const each = Math.round((amt / workers.length) * 100) / 100;
  const split = workers.map((w) => {
    const person = w.personType === "employee" ? db.employees.find((e) => e.id === w.personId) : db.managers.find((m) => m.id === w.personId);
    return { personType: w.personType, personId: w.personId, name: person ? person.name : "Removed person", amount: each };
  });
  const actor = actorInfo(req, db);
  const tip = { id: newId(), saleId, car: sale.car, date: sale.date, amount: amt, split, loggedByName: actor.name, loggedById: req.auth.id || null, loggedByRole: req.auth.role || null, timestamp: new Date().toISOString() };
  db.tips.push(tip);
  logAudit(db, req, sale, "Tip", "", `added ${money$(amt)}: ${split.map((p) => `${p.name} ${money$(p.amount)}`).join(", ")}`);
  saveDB(db);
  res.json({ ok: true, tip: tipForViewer(tip, req.auth) });
});
// Take a tip back (put on the wrong car, wrong amount). Owner and managers: any tip, until its pay period's payroll has been run. A tech: only a tip they logged themselves,
// within 10 minutes. The tip is archived (not lost) and the removal is written to the history.
app.delete("/api/manager/tips/:id", requireAnyStaff, (req, res) => {
  const db = loadDB(), tip = db.tips.find((t) => t.id === req.params.id);
  if (!tip) return res.status(404).json({ error: "That tip was already removed, or doesn't exist." });
  const role = req.auth.role, isBoss = role === "owner" || role === "manager";
  if (!isBoss) {
    const mine = tip.loggedById && tip.loggedById === req.auth.id && tip.loggedByRole === role;
    if (!mine || Date.now() - Date.parse(tip.timestamp) > TIP_SELF_UNDO_MS) return res.status(403).json({ error: "You can take back a tip you logged yourself for 10 minutes. After that, ask a manager to remove it." });
  }
  const block = tipRunBlock(db, tip);
  if (block) return res.status(409).json({ error: `Payroll for ${payShortDate(block.period.start)} to ${payShortDate(block.period.end)} has already been run, so this tip can't be removed here. To correct it, add an adjustment on the Payroll screen.` });
  const actor = actorInfo(req, db);
  db.tips = db.tips.filter((t) => t.id !== tip.id);
  db.removedTips.push({ ...tip, removedAt: new Date().toISOString(), removedByName: actor.name });
  logAudit(db, req, db.sales.find((s) => s.id === tip.saleId) || { id: tip.saleId, car: tip.car }, "Tip", `${money$(tip.amount)}: ${tip.split.map((p) => `${p.name} ${money$(p.amount)}`).join(", ")}`, "removed");
  saveDB(db);
  res.json({ ok: true });
});
app.get("/api/manager/tips", requireManager, (req, res) => {
  const db = loadDB();
  const { start, end } = dateRangeFor(req.query);
  res.json(db.tips.filter((t) => t.timestamp >= start && t.timestamp <= end).sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1)).map((t) => tipForViewer(t, req.auth)));
});

// Cash received against a job is kept in lockstep with the Cash & Expenses log. Marking a
// job paid in cash creates (or updates) ONE linked "cashIn" entry for the amount actually
// handed over; unmarking it removes that entry again, so cash on hand can never drift away
// from what Job Status says was collected. The cash entry is the single source of truth for
// the amount - Job Status reads it back from there rather than keeping a second copy that
// could disagree if someone later corrects the entry in Cash Log.
function linkedCashEntries(db, saleId) {
  return db.cashEntries.filter((e) => e.autoFromJob && e.saleId === saleId);
}
function reconcileCashPayment(db, req, sale, requestedAmount) {
  const linked = linkedCashEntries(db, sale.id);
  const existing = linked[0] || null;
  if (!sale.paidCash) {
    if (linked.length > 0) {
      const before = linked.reduce((a, e) => a + e.amount, 0);
      db.cashEntries = db.cashEntries.filter((e) => !(e.autoFromJob && e.saleId === sale.id));
      logAudit(db, req, sale, "Cash received", before, 0);
    }
    return;
  }
  // Newly marked with no amount given (e.g. the quick button on Unpaid Arrivals) defaults to what is still owed after the
  // deposit (the whole total when there was none), because a deposit was paid earlier, not handed over in cash at pickup.
  // An unrelated update to an already-logged job keeps what's there.
  const amount = requestedAmount !== undefined ? requestedAmount : existing ? existing.amount : balanceDueOf(sale);
  if (!(amount > 0)) return; // a job with no price yet has no cash amount to log
  if (existing) {
    if (linked.length > 1) db.cashEntries = db.cashEntries.filter((e) => !(e.autoFromJob && e.saleId === sale.id && e !== existing));
    if (existing.amount !== amount) {
      logAudit(db, req, sale, "Cash received", existing.amount, amount);
      existing.amount = amount;
    }
    return;
  }
  const actor = actorInfo(req, db);
  db.cashEntries.unshift({
    id: newId(), type: "cashIn", amount, category: "Customer Payment",
    note: `${sale.car || "Job"}${sale.customerName ? " — " + sale.customerName : ""}`,
    isOnline: false, receiptPhoto: null, saleId: sale.id, autoFromJob: true,
    enteredByType: actor.type, enteredById: actor.id, enteredByName: actor.name,
    timestamp: new Date().toISOString(),
  });
  logAudit(db, req, sale, "Cash received", 0, amount);
}

// Repairs a job that the old matching bug overwrote with a NEWER booking. Everything the job has
// accumulated - price, status, payment, close time, upsells, photos, notes, techs, tips, cash -
// belongs to the EARLIER appointment, so it all moves to a restored earlier job carrying the
// original date, and the live job is reset to what it really is: a fresh, pending booking.
// The original date can't be recovered automatically (the bug wrote over it), so the owner supplies it.
function splitEarlierAppointment(db, req, saleId, originalIso, originalCar, opts = {}) {
  const live = db.sales.find((s) => s.id === saleId);
  if (!live) return null;
  const earlier = JSON.parse(JSON.stringify(live));
  earlier.id = newId();
  earlier.date = originalIso;
  if (originalCar) earlier.car = originalCar;
  earlier.ghlOpportunityId = `${live.ghlOpportunityId}~earlier-${earlier.id}`;
  // The overwrite also replaced the rep with whoever booked the NEWER appointment, so without this
  // the original close would stay credited to the wrong person. The owner says who it really was.
  if (opts.originalRep) {
    earlier.salesRepId = opts.originalRep.id; earlier.salesRepName = opts.originalRep.name;
    earlier.isWalkIn = false; earlier.isOnlineBooking = false;
    earlier.walkInClosedByType = null; earlier.walkInClosedById = null; earlier.walkInClosedByName = null;
    logAudit(db, req, earlier, "Sales rep", live.salesRepName, opts.originalRep.name);
  }
  db.sales.push(earlier);
  // Things logged against the job back when it was still the earlier appointment go with it.
  db.tips.forEach((t) => { if (t.saleId === live.id) t.saleId = earlier.id; });
  db.cashEntries.forEach((c) => { if (c.autoFromJob && c.saleId === live.id) c.saleId = earlier.id; });
  // The live job becomes the fresh booking it really is. Price is cleared on purpose so it shows
  // up in Cleanup until the real one is entered (or GHL's price sync fills it in).
  live.status = "pending"; live.completed = false;
  live.paid = false; live.paidCash = false; live.paidCard = false; live.paymentMethod = null; delete live.paidAt; delete live.paidBy; delete live.paidById; delete live.paidCardAt; delete live.paidCashAt;
  // The new booking counts as a close for the rep on the day it REALLY closed (that decides the day it
  // shows in Closing Activity and whether the in-hours or after-hours rate applies); blank means now.
  live.basePrice = 0; live.closedAt = opts.newClosedIso || new Date().toISOString();
  live.upsells = []; live.notes = []; delete live.photos; delete live.isReschedule;
  live.employeeIds = []; live.employeeNames = "Unassigned"; live.managerHelperIds = []; live.managerHelperNames = "";
  delete live.employeeId;
  logAudit(db, req, live, "Split off earlier appointment", null, `${earlier.car} (${originalIso.slice(0, 10)})`);
  return { earlierId: earlier.id };
}

// Combines two bookings for the same customer into ONE job. The EARLIER job is the real deal (it keeps its original
// closing time, rep and history); the newer one is only where it got moved to, so its date, title and price move onto
// the earlier job and the duplicate goes away. It refuses whenever merging could lose something:
//  - the earlier job was actually finished (then it's a separate deal, not a reschedule),
//  - the newer job has already been worked (arrived / paid / completed), which a merge would drop,
//  - or the two don't look like the same customer's same booking.
const jobPersonKey = (s) => s.contactId || String(s.customerPhone || "").replace(/\D/g, "") || String(s.customerName || "").trim().toLowerCase();
function liveJobWorked(s) { return (!!s.status && s.status !== "pending") || !!s.paid || !!s.completed; }
function mergeJobPair(db, req, liveId, earlierId, opts) {
  const force = !!(opts && opts.force);          // GHL itself has confirmed the earlier appointment no longer exists, so it was moved, not a second booking
  const live = db.sales.find((s) => s.id === liveId), earlier = db.sales.find((s) => s.id === earlierId);
  if (!live || !earlier || live.id === earlier.id) return { status: 404, error: "Job not found." };
  const linked = (earlier.ghlOpportunityId || "").startsWith(`${live.ghlOpportunityId}~earlier-`) && !!live.ghlOpportunityId;
  // Same customer (or the same GHL opportunity) AND the same car and service. Sharing an opportunity alone isn't enough:
  // a cancelled Camry job and a new BMW booking on the same opportunity are two different sales.
  if (!force && !((linked || (jobPersonKey(live) && jobPersonKey(live) === jobPersonKey(earlier))) && titlesMatch(live.car, earlier.car))) {
    return { status: 409, error: "These two don't look like the same customer's same booking, so they weren't merged." };
  }
  if (!force && !isDeadBooking(earlier) && !isServiced(earlier)) return { status: 409, error: "That earlier booking is still coming up, so these look like two separate appointments (for example two cars), not a reschedule. Nothing was changed." };
  if (isServiced(earlier)) return { status: 409, error: "That earlier job was already completed or paid, so this is a separate deal, not a reschedule. Nothing was changed." };
  if (liveJobWorked(live)) return { status: 409, error: "The newer job has already been worked on (arrived, paid or completed), and merging would lose that. Use \"Don't count as a new close\" instead. Nothing was changed." };
  const fromDate = earlier.date;
  if (live.ghlOpportunityId) earlier.ghlOpportunityId = live.ghlOpportunityId; // so later GHL events for this booking find it
  earlier.date = live.date;
  if (live.car) earlier.car = live.car;
  if (live.baseService) earlier.baseService = live.baseService;
  if ((parseFloat(live.basePrice) || 0) > 0) earlier.basePrice = live.basePrice;
  applyTitleRules(db, earlier, { silent: true });
  if (earlier.status === "no_show" || earlier.status === "cancelled") earlier.status = "pending"; // it's a live booking again
  if (!earlier.salesRepId && live.salesRepId) { earlier.salesRepId = live.salesRepId; earlier.salesRepName = live.salesRepName; }
  else if (live.salesRepId && earlier.salesRepId && live.salesRepId !== earlier.salesRepId && !earlier.completed && !earlier.paid && earlier.status !== "arrived") {
    // Two reps: the earlier one's deal went dead and the other re-closed it. The merged job keeps the earlier record but belongs to the rep who re-closed it, from that moment.
    reCloseCredit(db, req, earlier, { salesRepId: live.salesRepId, salesRepName: live.salesRepName }, live.closedAt || null);
  }
  if (!(earlier.employeeIds || []).length && (live.employeeIds || []).length) { earlier.employeeIds = live.employeeIds; earlier.employeeNames = live.employeeNames; }
  earlier.upsells = [...(earlier.upsells || []), ...(live.upsells || [])];
  earlier.notes = [...(earlier.notes || []), ...(live.notes || [])];
  if (live.photos) {
    earlier.photos = earlier.photos || { before: {}, after: {} };
    ["before", "after"].forEach((stage) => Object.entries((live.photos || {})[stage] || {}).forEach(([slot, file]) => { earlier.photos[stage] = earlier.photos[stage] || {}; if (file && !earlier.photos[stage][slot]) earlier.photos[stage][slot] = file; }));
  }
  db.tips.forEach((t) => { if (t.saleId === live.id) t.saleId = earlier.id; });
  db.cashEntries.forEach((c) => { if (c.autoFromJob && c.saleId === live.id) c.saleId = earlier.id; });
  tombstone(db, live, "merged into another job (same appointment)");        // its appointment is now part of the earlier job: the sweep must not bring it back as a new one
  db.sales = db.sales.filter((s) => s.id !== live.id);
  logAudit(db, req, earlier, (opts && opts.label) || "Merged back (it was a reschedule)", fromDate.slice(0, 10), earlier.date.slice(0, 10));
  return { ok: true, id: earlier.id };
}
// The key-based form: the newer job holds the GHL opportunity id and the earlier one was re-keyed "~earlier-".
function mergeBackIntoEarlier(db, req, liveId) {
  const live = db.sales.find((s) => s.id === liveId);
  if (!live || !live.ghlOpportunityId) return { status: 404, error: "Job not found." };
  const earlier = db.sales.filter((s) => (s.ghlOpportunityId || "").startsWith(`${live.ghlOpportunityId}~earlier-`)).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  if (!earlier) return { status: 404, error: "There's no earlier job to merge this into." };
  return mergeJobPair(db, req, liveId, earlier.id);
}
// What has been merged lately, read straight from Edit History, so "what happened to that job?" always has an answer.
function recentMerges(db, days = 14) {
  const cutoff = Date.now() - days * 86400000;
  return (db.auditLog || []).filter((e) => /^Merged back/.test(e.field || "") && Date.parse(e.timestamp) >= cutoff).map((e) => {
    const sale = db.sales.find((x) => x.id === e.saleId);
    return { saleId: e.saleId, car: (sale && sale.car) || e.car || "", customerName: sale ? sale.customerName : "", mergedAt: e.timestamp, actor: e.actor || "", fromDate: e.oldValue, toDate: e.newValue, stillExists: !!sale };
  });
}
// A safety net for anything the automatic matching still misses: recent closes where the SAME customer already has an
// earlier, unfinished booking for the same car/service. These are what a reschedule that slipped through looks like,
// so the owner can flag them from Cleanup in one tap. Dismissed ones (marked "not a reschedule") never come back.
const customerKeyOf = (s) => s.contactId || String(s.customerPhone || "").replace(/\D/g, "") || String(s.customerName || "").trim().toLowerCase();
function customerIndex(db) {
  const byKey = {};
  db.sales.forEach((s) => { const k = customerKeyOf(s); if (k) (byKey[k] = byKey[k] || []).push(s); });
  return byKey;
}
// The earlier booking this one is probably a reschedule of: the same customer's, for the same car and service, that was never
// finished and is no longer going to happen (cancelled, a no-show, left unconfirmed, or a day that passed with nobody coming).
// A booking that is still upcoming, or one that was finished, is never the partner: that would be a second appointment.
function reschedulePartnerOf(db, j, byKey) {
  const k = customerKeyOf(j);
  if (!k) return null;
  const closedMs = Date.parse(j.closedAt || j.date);
  return (byKey[k] || [])
    .filter((e) => e.id !== j.id && !isServiced(e) && (isDeadBooking(e) || sameDayLapsed(e)) && Date.parse(e.closedAt || e.date) < closedMs - 60000 && titlesMatch(e.car, j.car))
    .sort((a, b) => (a.date < b.date ? 1 : -1))[0] || null;
}
// ===== A RESCHEDULE IS NOT A NEW CLOSE =====
// A booking that is really an earlier booking MOVED must not count as a new close today, and must not take today as its close time. The title-based rule above only catches a booking whose title says "rescheduled"; a customer who cancels and
// re-books (or misses the day and re-books) used to count as a brand-new close until somebody flagged it AND corrected the close time by hand.
//   - Same customer, same car, same service, same rep. The earlier booking was never worked, and it either ENDED (cancelled, no-show, unconfirmed) within the hour before this one arrived, or its appointment time passed with nobody
//     coming, a few days ago at most (RESCHEDULE_WINDOW_MINUTES and RESCHEDULE_MISSED_DAYS change those). A different car, a different service, a car that was actually worked, or a different rep (it may be a real re-close) is left alone.
//   - A booking flagged as a reschedule, by this rule or by hand, keeps the ORIGINAL close time (the earlier booking's). A close time the owner typed in is never touched.
// "Count as a close" still puts one back as a real close, and the owner's decision is never overridden again.
const RESCHEDULE_WINDOW_MS = (parseFloat(process.env.RESCHEDULE_WINDOW_MINUTES) || 60) * 60000;
const RESCHEDULE_MISSED_MS = (parseFloat(process.env.RESCHEDULE_MISSED_DAYS) || 3) * 86400000;
const DEAD_NOW = ["cancelled", "no_show", "unconfirmed"];
// A CANCELLED booking never counts as a close (cancelled jobs are excluded everywhere), so a new booking that is that same deal under a new appointment must CARRY the close: it takes the original close time, so the deal counts once, on the day it
// was really closed, and nothing new lands on today. (Flagging the new one as a reschedule instead left the deal counted nowhere.)
function takeOverClose(db, j, partner, who) {
  const orig = partner.closedAt || partner.date, was = j.closedAt; j.tookOverClose = partner.id;
  if (orig && Date.parse(was) > Date.parse(orig)) { j.closedAtBefore = was; j.closedAtSourceBefore = j.closedAtSource || null; j.closedAt = orig; j.closedAtSource = "reschedule"; j.closedAtKept = partner.id; logAudit(db, { auth: { label: who || "Auto (this booking replaced a cancelled one)", role: "system" } }, j, "Closed At (took over the cancelled booking's close)", was || "", orig); }
}
function stampEnded(sale, before) { if (DEAD_NOW.includes(sale.status) && sale.status !== before) sale.endedAt = new Date().toISOString(); }
function quickReschedulePartner(db, j) {
  const k = customerKeyOf(j); if (!k) return null;
  const now = Date.now(), jc = Date.parse(j.closedAt || j.date); let reason = null;
  const e = db.sales.filter((e) => {
    if (e.id === j.id || e.isRedo || isServiced(e) || customerKeyOf(e) !== k) return false;
    if (e.salesRepId && j.salesRepId && e.salesRepId !== j.salesRepId) return false;                 // another rep re-booking it may be a genuine re-close: left for a person
    if (carsDiffer(e.car, j.car) || !serviceCompat(e.baseService, j.baseService)) return false;
    if (!(titlesMatch(e.car, j.car) || (vehicleKey(e.car) && vehicleKey(e.car) === vehicleKey(j.car)))) return false;
    if (!(Date.parse(e.closedAt || e.date) < jc - 60000)) return false;
    if (e.endedAt && DEAD_NOW.includes(e.status)) { const ago = now - Date.parse(e.endedAt); if (ago >= -60000 && ago <= RESCHEDULE_WINDOW_MS) { e.__why = "rebooked-right-after"; return true; } }
    if (e.status !== "cancelled" && (isDeadBooking(e) || sameDayLapsed(e))) { const since = now - Date.parse(e.date); if (since >= 0 && since <= RESCHEDULE_MISSED_MS) { e.__why = "rebooked-after-miss"; return true; } }
    // the earlier booking is STILL BOOKED and this is a second appointment for the same car and service with the same words in the title: a rep who "updates" by booking again. The first one carries the close; this one is not a new close.
    if (["pending", "unconfirmed"].includes(e.status || "pending") && sameDealTitles(e.car, j.car)) { e.__why = "second-appointment"; return true; }
    return false;
  }).sort((a, b) => (a.date < b.date ? 1 : -1))[0] || null;
  if (e) { reason = e.__why; db.sales.forEach((x) => { delete x.__why; }); }
  return e ? { partner: e, reason } : null;
}
function autoFlagQuickReschedule(db, j) {
  if (!j || j.isReschedule || j.rescheduleDismissed || j.isRedo || j.status === "cancelled" || !j.salesRepId || !afterRevenueStart(j, db)) return false;
  const found = quickReschedulePartner(db, j); if (!found) return false;
  if (found.partner.status === "cancelled") { takeOverClose(db, j, found.partner); return true; }
  j.isReschedule = true; j.rescheduleAutoFlagged = true; j.rescheduleAutoReason = found.reason;
  if (sameDayOut(found.partner)) j.reschedulesSameDay = true;          // that same-day deal (no deposit) is out: this booking carries its credit when the customer shows. With a deposit the earlier deal already counts, so this one is simply left out.
  if (!db.auditLog) db.auditLog = [];
  db.auditLog.unshift({ id: newId(), timestamp: new Date().toISOString(), actor: found.reason === "rebooked-right-after" ? "Auto (re-booked right after the earlier booking ended)" : "Auto (re-booked after a missed appointment)", saleId: j.id, car: j.car, field: "Reschedule (not a new close)", oldValue: false, newValue: true });
  db.auditLog = db.auditLog.slice(0, AUDIT_KEEP);
  keepOriginalCloseTimes(db, j);
  return true;
}
function healLostCloses(db) {
  const byKey = customerIndex(db); let n = 0;
  db.sales.filter((j) => j.isReschedule && j.rescheduleAutoFlagged && !j.rescheduleDismissed && !j.reschedulesSameDay).forEach((j) => {
    const p = reschedulePartnerOf(db, j, byKey);
    if (!p || p.status !== "cancelled") return;                       // only when the original is cancelled (so it cannot carry the close); a flag the owner set by hand is never touched
    j.isReschedule = false; j.rescheduleAutoFlagged = false; delete j.rescheduleAutoReason;
    takeOverClose(db, j, p, "Auto (this booking replaced a cancelled one: it carries the close)"); n++;
  });
  return n;
}
function keepOriginalCloseTimes(db, onlyJob) {
  const byKey = customerIndex(db), sys = { auth: { label: "Auto (a reschedule keeps its original close time)", role: "system" } }; let fixed = 0;
  (onlyJob ? [onlyJob] : db.sales.filter((j) => j.isReschedule)).slice().sort((a, b) => ((a.closedAt || "") < (b.closedAt || "") ? -1 : 1)).forEach((j) => {
    if (!j.isReschedule || j.reschedulesSameDay || j.closedAtSource === "owner" || j.closedAtKept) return;        // a same-day deal has its own rule; a time the owner typed is final
    const p = reschedulePartnerOf(db, j, byKey) || ((quickReschedulePartner(db, j) || {}).partner);
    if (!p) return;
    const orig = p.closedAt || p.date; if (!orig || !(Date.parse(j.closedAt) > Date.parse(orig))) return;
    const was = j.closedAt; j.closedAtBefore = was; j.closedAtSourceBefore = j.closedAtSource || null; j.closedAt = orig; j.closedAtSource = "reschedule"; j.closedAtKept = p.id;      // the time it had is remembered, so "Count as a close" can put it back
    logAudit(db, sys, j, "Closed At (kept from the original booking)", was || "", orig); fixed++;
  });
  return fixed;
}
function findPossibleReschedules(db, days = 7) {
  const cutoff = Date.now() - days * 86400000;
  const byKey = customerIndex(db);
  const out = [];
  db.sales.forEach((j) => {
    if (j.isReschedule || j.rescheduleDismissed || j.status === "cancelled" || !j.salesRepId || !afterRevenueStart(j, db)) return;
    const closedMs = Date.parse(j.closedAt || j.date);
    if (!(closedMs >= cutoff)) return;
    const earlier = reschedulePartnerOf(db, j, byKey);
    if (!earlier) return;
    const rep = db.salesReps.find((r) => r.id === j.salesRepId);
    out.push({
      saleId: j.id, car: j.car, customerName: j.customerName, repName: rep ? rep.name : "Removed rep", closedAt: j.closedAt || j.date, date: j.date,
      basePrice: parseFloat(j.basePrice) || 0, status: j.status || "pending", canMerge: !liveJobWorked(j),
      earlier: { id: earlier.id, car: earlier.car, date: earlier.date, status: earlier.status || "pending", closedAt: earlier.closedAt || earlier.date, basePrice: parseFloat(earlier.basePrice) || 0 },
    });
  });
  return out.sort((a, b) => (a.closedAt < b.closedAt ? 1 : -1));
}
// The team types "RESCHEDULED" into the title of a booking that replaces an earlier one. That is a person telling us what it is, so
// when the same customer really does have an earlier dead booking for the same car, flag it as "not a new close" right away instead of
// waiting for the owner to tap it in Cleanup. Both things are required: with the word but NO earlier booking it is just an
// appointment that was moved (one record, and the genuine close), and flagging that would wrongly erase a real sale. Anything the
// owner has already looked at is left alone: a booking marked "not a reschedule" is never flagged, and one put back as a close stays that way.
// It never merges or deletes anything.
function autoFlagRescheduleFromTitle(db, onlyJob) {
  const cutoff = Date.now() - 14 * 86400000;
  const byKey = customerIndex(db);
  let flagged = 0;
  (onlyJob ? [onlyJob] : db.sales).forEach((j) => {
    if (j.isReschedule || j.rescheduleDismissed || j.status === "cancelled" || !j.salesRepId || !afterRevenueStart(j, db)) return;
    const says = titleSaysReschedule(j.car);
    // Without the word, ONLY a same-day booking that has just arrived (not an old job in a sweep) is caught: the rep re-booked a customer who no-showed (or whose same-day time lapsed) for the same car and service.
    // A cancelled earlier booking is an explicit ending, so that is still a fresh sale; everything else without the word stays a suggestion in Cleanup.
    if (!says && !(onlyJob && isSameDayDeal(j))) return;
    if (!(Date.parse(j.closedAt || j.date) >= cutoff)) return;
    const partner = reschedulePartnerOf(db, j, byKey);
    if (!partner) return;
    if (!says && !(partner.status === "no_show" || sameDayOut(partner) || (isDeadBooking(partner) && partner.status !== "cancelled" && partner.status !== "unconfirmed"))) return;
    if (partner.status === "cancelled") { takeOverClose(db, j, partner); flagged += 1; return; }       // the cancelled one cannot carry the close, so this booking does
    j.isReschedule = true;
    j.rescheduleAutoFlagged = true; j.rescheduleAutoReason = says ? "title" : "same-day-rebook";
    if (sameDayOut(partner)) j.reschedulesSameDay = true;        // that same-day deal is out; this booking carries its credit when the customer shows
    if (!db.auditLog) db.auditLog = [];
    db.auditLog.unshift({ id: newId(), timestamp: new Date().toISOString(), actor: says ? "Auto (title says rescheduled)" : "Auto (a same-day re-booking of a no-show)", saleId: j.id, car: j.car, field: "Reschedule (not a new close)", oldValue: false, newValue: true });
    db.auditLog = db.auditLog.slice(0, AUDIT_KEEP);
    flagged += 1;
  });
  return flagged;
}
// Bookings already marked as reschedules in the last month, so there's always a way to put one back.
function recentLeftOut(db, days = 30) {
  const cutoff = Date.now() - days * 86400000;
  return db.sales.filter((s) => s.isReschedule && Date.parse(s.closedAt || s.date) >= cutoff).map((s) => {
    const rep = db.salesReps.find((r) => r.id === s.salesRepId);
    return { saleId: s.id, auto: !!s.rescheduleAutoFlagged, car: s.car, customerName: s.customerName, repName: rep ? rep.name : (s.salesRepName || "Unassigned"), closedAt: s.closedAt || s.date, date: s.date, basePrice: parseFloat(s.basePrice) || 0, status: s.status || "pending" };
  }).sort((a, b) => (a.closedAt < b.closedAt ? 1 : -1));
}
app.get("/api/owner/possible-reschedules", requireOwner, (req, res) => {
  const db = loadDB();
  res.json({ possibleReschedules: findPossibleReschedules(db), leftOut: recentLeftOut(db) });
});

// The rep tracker's way to merge two of a location's bookings. The merge function does every safety check itself.
app.post("/api/cross-location/job-merge", (req, res) => {
  if (req.query.secret !== CROSS_LOCATION_SECRET) return res.status(401).json({ error: "Bad secret." });
  const { saleId, earlierId } = req.body || {};
  if (!saleId || !earlierId) return res.status(400).json({ error: "Both jobs are needed." });
  const db = loadDB();
  req.auth = { role: "owner", id: "rep-tracker", label: "Rep tracker (owner)" };
  const result = mergeJobPair(db, req, saleId, earlierId);
  if (result.error) return res.status(result.status).json({ error: result.error });
  saveDB(db);
  res.json(result);
});
app.post("/api/owner/jobs/:id/merge-earlier", requireOwner, (req, res) => {
  const db = loadDB();
  const result = mergeBackIntoEarlier(db, req, req.params.id);
  if (result.error) return res.status(result.status).json({ error: result.error });
  saveDB(db);
  res.json(result);
});

app.post("/api/owner/jobs/:id/split-earlier", requireOwner, (req, res) => {
  const db = loadDB();
  const originalIso = normalizeDate(req.body.originalDate);
  if (!originalIso) return res.status(400).json({ error: "Enter the original appointment date and time." });
  let originalRep = null;
  if (req.body.originalSalesRepId) {
    originalRep = db.salesReps.find((r) => r.id === req.body.originalSalesRepId);
    if (!originalRep) return res.status(400).json({ error: "That sales rep doesn't exist." });
  }
  let newClosedIso = null;
  if (req.body.newClosedAt) {
    newClosedIso = normalizeDate(req.body.newClosedAt);
    if (!newClosedIso) return res.status(400).json({ error: "Enter a valid close time for the new booking." });
  }
  const result = splitEarlierAppointment(db, req, req.params.id, originalIso, String(req.body.originalCar || "").trim(), { originalRep, newClosedIso });
  if (!result) return res.status(404).json({ error: "Job not found." });
  saveDB(db);
  res.json({ ok: true, ...result });
});

app.get("/api/manager/jobs", requireManager, (req, res) => {
  const db = loadDB();
  const { start, end } = dateRangeFor(req.query);
  const jobs = db.sales.filter((s) => inRange(s.date, start, end));
  const tipsBySale = {};
  db.tips.forEach((t) => { (tipsBySale[t.saleId] = tipsBySale[t.saleId] || []).push(t); });
  const cashBySale = {};
  db.cashEntries.forEach((e) => { if (e.autoFromJob && e.saleId) cashBySale[e.saleId] = (cashBySale[e.saleId] || 0) + e.amount; });
  res.json(jobs.map((s) => ({
    id: s.id, date: s.date, customerName: s.customerName, customerPhone: s.customerPhone, car: s.car, ghlSync: ghlSyncOf(db, s), techCar: s.techCar || "", techCarAuto: techCarOf(db, { ...s, techCar: "" }), ghlContactUrl: ghlContactUrlFor(s), reviewLink: reviewLink(), paid: !!s.paid, receiptSentAt: s.receiptSentAt || null, canText: !!(STAGING || (GHL_API_TOKEN && s.contactId)),
    cashPaidAmount: cashBySale[s.id] || 0, isReschedule: !!s.isReschedule, sameDayOut: sameDayOut(s), closedAtCheck: !!s.closedAtCheck,
    employeeIds: saleEmployeeIds(s), employeeNames: s.employeeNames || "Unassigned", baseService: s.baseService,
    managerHelperIds: s.managerHelperIds || [], managerHelperNames: s.managerHelperNames || "",
    salesRepId: s.salesRepId || null, salesRepName: s.salesRepName || "Unassigned", isWalkIn: !!s.isWalkIn,
    walkInClosedByType: s.walkInClosedByType || null, walkInClosedById: s.walkInClosedById || null, walkInClosedByName: s.walkInClosedByName || null,
    basePrice: s.basePrice || 0, total: saleTotal(s), upsellTotal: saleUpsellTotal(s), upsells: resolveUpsellNames(s.upsells, db),
    isRedo: !!s.isRedo, redoAuto: !!s.redoAuto, noPaymentNeeded: redoFree(s), unpriced: unpricedByTitle(s) && saleTotal(s) <= 0, titlePrice: s.titlePrice == null ? null : s.titlePrice, depositAmount: depositOf(s), balanceDue: depositOf(s) > 0 ? balanceDueOf(s) : null, ghlValue: s.ghlValue == null ? null : s.ghlValue, priceSource: s.priceSource || null, priceLocked: !!s.priceLocked,
    status: s.status || (s.arrived ? "arrived" : "pending"), completed: !!s.completed, paid: !!s.paid, paymentMethod: s.paymentMethod || null, paidCash: !!s.paidCash, paidCard: !!s.paidCard, paidAt: s.paidAt || null, paidCardAt: s.paidCardAt || null, paidCashAt: s.paidCashAt || null, paidBy: s.paidBy || "",
    photos: s.photos || { before: {}, after: {} }, notes: s.notes || [], tips: (tipsBySale[s.id] || []).map((t) => tipView(db, t, req.auth)),
  })));
});

// The shop's own job editor. Named so the combined rep tracker's edit endpoint can run the exact same code.
function patchJobHandler(req, res) {
  const db = loadDB();
  const sale = db.sales.find((s) => s.id === req.params.id);
  if (!sale) return res.status(404).json({ error: "Job not found." });
  // A car that has been serviced or paid has shown up. A tap on Arrived used to flip it back to pending (and take it off the rep's count) without a word.
  if (req.body.status === "pending" && sale.status === "arrived" && (sale.completed || sale.paid) && !(req.body.completed === false || req.body.paid === false)) {
    return res.status(409).json({ error: "This car is already marked " + (sale.completed ? "Service done" : "Paid") + ", so it can't go back to pending. Undo " + (sale.completed ? "Service done" : "Paid") + " first if that was a mistake." });
  }
  if (req.body.techCar !== undefined) { const v = String(req.body.techCar || "").trim().slice(0, 60); if (v) sale.techCar = v; else delete sale.techCar; }   // what techs see as the car; blank goes back to automatic
  // "This is a reschedule, not a new close": keeps the job out of closing activity (the audit, the rep tracker's
  // closes, Statistics) while leaving it fully in payroll. Owner only, and always logged.
  // "Count it anyway": the owner overrides the same-day rule for ONE deal (for example the customer did come in and nobody marked it). Nothing is ever hidden without a way back.
  if (req.body.sameDayExempt !== undefined) {
    if (req.auth.role !== "owner") return res.status(403).json({ error: "Only the owner can change this." });
    const flagSD = !!req.body.sameDayExempt;
    logAudit(db, req, sale, "Same-day rule (count it anyway)", !!sale.sameDayExempt, flagSD);
    sale.sameDayExempt = flagSD;
  }
  if (req.body.isReschedule !== undefined) {
    if (req.auth.role !== "owner") return res.status(403).json({ error: "Only the owner can change this." });
    const flag = !!req.body.isReschedule;
    logAudit(db, req, sale, "Reschedule (not a new close)", !!sale.isReschedule, flag);
    // Put back as a close after the tracker flagged it by itself: that is the owner's decision, so the title is never allowed to flag it again.
    if (!flag && (sale.rescheduleAutoFlagged || sale.closedAtKept)) sale.rescheduleDismissed = true;       // "Count as a close" is the owner's decision, whether the tracker flagged it or it was flagged by hand
    sale.rescheduleAutoFlagged = false;
    sale.isReschedule = flag;
    if (flag) { const pp = reschedulePartnerOf(db, sale, customerIndex(db)); if (pp && sameDayOut(pp)) sale.reschedulesSameDay = true; else delete sale.reschedulesSameDay; } else delete sale.reschedulesSameDay;
    if (flag) keepOriginalCloseTimes(db, sale);       // flagging it as a reschedule also puts back the close time it had before it was moved
    if (!flag && sale.closedAtKept) {                  // "Count as a close": it counts when it was really closed (the time it had before the original was put back), and is never put back again
      const wasT = sale.closedAt; sale.closedAt = sale.closedAtBefore || sale.closedAt; sale.closedAtSource = sale.closedAtSourceBefore || "tracker";
      delete sale.closedAtKept; delete sale.closedAtBefore; delete sale.closedAtSourceBefore; logAudit(db, req, sale, "Closed At (counted as a close again)", wasT || "", sale.closedAt);
    }
  }
  // "Not a reschedule": the owner looked at a Cleanup suggestion and says it's a genuinely separate deal.
  if (req.body.rescheduleDismissed !== undefined) {
    if (req.auth.role !== "owner") return res.status(403).json({ error: "Only the owner can change this." });
    const flag = !!req.body.rescheduleDismissed;
    logAudit(db, req, sale, "Reschedule suggestion dismissed", !!sale.rescheduleDismissed, flag);
    sale.rescheduleDismissed = flag;
  }
  // Manual price correction — the price GHL/sync captured isn't always final; a customer
  // can negotiate down after the fact. This flows through to every downstream number
  // automatically (total, commission math), since everything reads from this one field.
  if (req.body.basePrice !== undefined) {
    const newPrice = parseFloat(req.body.basePrice) || 0;
    logAudit(db, req, sale, "Base price", sale.basePrice, newPrice);
    sale.basePrice = newPrice;
    // Typed in by hand: from now on neither GHL's value nor the title overrides it (until "Use the title's price" is tapped).
    sale.priceLocked = true;
    sale.priceSource = "manual";
  }
  if (req.body.isRedo !== undefined) {
    const flag = !!req.body.isRedo;
    logAudit(db, req, sale, "Redo (no charge)", !!sale.isRedo, flag);
    sale.isRedo = flag; sale.redoAuto = false;
    if (flag) setImmediate(() => { try { const d2 = loadDB(); if (autoLinkRedos(d2)) saveDB(d2); } catch (e) {} });          // link it to the car's earlier job straight away when that is clear
    if (flag) {
      sale.redoDismissed = false;
      applyRedoRules(db, sale, { force: true, silent: true });
      // Pressing the Redo button yourself is an explicit decision, so it wins even when the title carries a price (almost every title does):
      // the job becomes free and stays free (its price is held at $0 until someone unmarks it). A job that has already been paid is never zeroed.
      if (!sale.paid && !sale.priceLocked && (parseFloat(sale.basePrice) || 0) > 0) {
        sale.basePrice = 0; sale.priceLocked = true; sale.redoPriceLocked = true; sale.priceSource = "redo";
      }
    } else {
      sale.redoDismissed = true;                       // the word in the title is never allowed to flag it again
      if (sale.priceSource === "redo" && (!sale.priceLocked || sale.redoPriceLocked)) {        // put back the price the redo rule took away
        if (sale.redoPriceLocked) { sale.priceLocked = false; sale.redoPriceLocked = false; }
        const tp = parseTitlePricing(sale.car);
        sale.basePrice = tp ? tp.total : (sale.ghlValue != null ? sale.ghlValue : 0);
        sale.priceSource = tp ? "title" : "ghl";
      }
    }
  }
  if (req.body.dismissPriceMismatch === true) sale.priceMismatchDismissed = true;
  if (req.body.useTitlePrice === true) {
    const tp = parseTitlePricing(sale.car);
    if (!tp) return res.status(400).json({ error: "There's no price in this job's title to use." });
    const before = parseFloat(sale.basePrice) || 0;
    sale.priceLocked = false;
    applyTitlePricing(db, sale, { force: true, silent: true });
    if (Math.abs(before - sale.basePrice) >= 0.005) logAudit(db, req, sale, "Base price (from the title)", before, sale.basePrice);
  }
  // Which service this actually is — needed for the Window Tint / Ceramic Coating / PPF
  // column split, and previously had no way to set or fix it anywhere in the app.
  if (req.body.baseService !== undefined) {
    logAudit(db, req, sale, "Service", sale.baseService, req.body.baseService);
    sale.baseService = req.body.baseService;
  }
  // GHL doesn't reliably notify us when someone just edits an appointment's title after
  // booking (no trigger fires for a plain edit) — this makes the manual fix a quick inline
  // correction instead of something requiring a database edit.
  if (req.body.car !== undefined && req.body.car.trim()) {
    const newTitle = req.body.car.trim();
    if (newTitle !== sale.car) {
      logAudit(db, req, sale, "Car/Title", sale.car, newTitle);
      markTrackerEdit(db, sale, { title: sale.car });
      sale.car = newTitle;
      // A title someone corrected by hand is theirs: neither the background sync nor a later GHL event may change it back.
      // (A title picked straight from GHL's own appointment list isn't hand-typed, so it stays free to follow GHL.)
      sale.titleLocked = !req.body.titleFromGhl;
      applyTitleRules(db, sale, { allowClosed: true, actor: auditActor(db, req) });          // a downsell typed into the job card is recorded under the person who typed it
      creditFollowsTitle(db, req, sale);                                                     // new initials in the title mean a different rep closed it: the credit follows, and it is recorded under whoever typed it
      autoFlagRescheduleFromTitle(db, sale);
    } else if (req.body.titleFromGhl) {
      sale.titleLocked = false;
    }
  }
  // Manual date/time correction — for the rare case an appointment's real time needs fixing
  // directly (a reschedule that didn't sync correctly, a data entry mistake, etc). Uses the
  // same wall-clock-to-UTC conversion as everything else, so this stays correct across DST.
  if (req.body.date !== undefined && req.body.date) {
    const normalized = normalizeDate(req.body.date);
    if (normalized) {
      // If this job has never had a real closedAt, this edit IS a reschedule of whatever
      // the date currently is - capture that current value now, before it's overwritten,
      // so this appointment's original scheduled time is preserved as its close date
      // forever, rather than drifting to match every future reschedule.
      if (!sale.closedAt && sale.date) sale.closedAt = sale.date;
      logAudit(db, req, sale, "Date/Time", sale.date, normalized);
      if (normalized !== sale.date) markTrackerEdit(db, sale, { time: sale.date });
      sale.date = normalized;
    }
  }
  // Manual correction for when the deal was actually closed — this directly decides which
  // commission rate applies (in-hours vs after-hours), so a wrong value here has real
  // dollar consequences. Same Eastern-aware parsing as the appointment date/time above.
  if (req.body.closedAt !== undefined && req.body.closedAt) {
    const normalized = normalizeDate(req.body.closedAt);
    if (normalized) {
      logAudit(db, req, sale, "Closed At", sale.closedAt, normalized);
      sale.closedAt = normalized;
      sale.closedAtCheck = false;          // someone has now looked at it and set it
      sale.closedAtSource = "owner"; delete sale.closedAtKept; delete sale.closedAtBefore; delete sale.closedAtSourceBefore;      // a time typed in by hand is final: nothing puts an "original" back over it
    }
  }
  const statusBefore = sale.status || "pending";
  if (req.body.status !== undefined) { if (req.body.status !== statusBefore) logAudit(db, req, sale, "Status", statusBefore, req.body.status); sale.status = req.body.status; sale.arrivedByComplete = false; if (sale.status === "cancelled") sale.cancelledManually = true; else { delete sale.cancelledManually; delete sale.preCancelStatus; } }      // someone chose the status themselves (a cancel by a person is remembered, so GHL confirming the appointment again never undoes it)
  if (req.body.status !== undefined) stampEnded(sale, statusBefore);
  if (req.body.status !== undefined && (sale.status === "no_show" || sale.status === "cancelled") && statusBefore !== sale.status) maybeQueueMissedText(db, sale, sale.status);
  if (req.body.completed !== undefined) {
    // A car can't be serviced without having shown up, so marking Service complete also marks a still-waiting car as Arrived. A sales rep's commission
    // (and the TV, and every total) all go off "arrived", so this keeps them agreeing. It is remembered, so undoing the Service complete (a mis-tap)
    // puts the car back as it was; if someone chose Arrived themselves, that stays put.
    const wasCompleted = !!sale.completed;
    sale.completed = !!req.body.completed;
    if (sale.completed && !wasCompleted && (!sale.status || sale.status === "pending" || sale.status === "unconfirmed")) {
      logAudit(db, req, sale, "Status", sale.status || "pending", "arrived (service complete)");
      sale.status = "arrived"; sale.arrivedByComplete = true;
    } else if (!sale.completed && wasCompleted && sale.arrivedByComplete && sale.status === "arrived") {
      logAudit(db, req, sale, "Status", "arrived", "pending (service complete undone)");
      sale.status = "pending"; sale.arrivedByComplete = false;
    }
  }
  // How much of the payment was actually cash - validated before anything is changed, so a
  // bad value can never leave a half-applied update behind.
  let cashAmountRequested;
  if (req.body.cashPaidAmount !== undefined) {
    const amt = Math.round(parseFloat(req.body.cashPaidAmount) * 100) / 100;
    if (!(amt > 0)) return res.status(400).json({ error: "Enter a real cash amount." });
    cashAmountRequested = amt;
  }
  if (req.body.paid !== undefined) {
    sale.paid = !!req.body.paid;
    if (!sale.paid) { sale.paidCash = false; sale.paidCard = false; sale.paymentMethod = null; }
  }
  // Cash and card are independent toggles now, not mutually exclusive — a customer can
  // genuinely pay part cash, part card, and both need to be markable at once.
  if (req.body.paidCash !== undefined) sale.paidCash = !!req.body.paidCash;
  if (req.body.paidCard !== undefined) sale.paidCard = !!req.body.paidCard;
  if (req.body.paidCash !== undefined || req.body.paidCard !== undefined) {
    sale.paid = !!(sale.paidCash || sale.paidCard);
    sale.paymentMethod = sale.paidCash && sale.paidCard ? "both" : sale.paidCash ? "cash" : sale.paidCard ? "card" : null;
  }
  // WHEN it was marked paid, by whom, and how: so each card payment can be lined up with Clover's own payment record. Stamped the first time each part becomes true; undoing clears it.
  if (req.body.paid !== undefined || req.body.paidCash !== undefined || req.body.paidCard !== undefined) {
    const nowIso = new Date().toISOString(), who = actorInfo(req, db);
    if (sale.paid) { if (!sale.paidAt) { sale.paidAt = nowIso; sale.paidBy = who.name; sale.paidById = who.id; } } else { delete sale.paidAt; delete sale.paidBy; delete sale.paidById; }
    if (sale.paidCard) { if (!sale.paidCardAt) sale.paidCardAt = nowIso; } else delete sale.paidCardAt;
    if (sale.paidCash) { if (!sale.paidCashAt) sale.paidCashAt = nowIso; } else delete sale.paidCashAt;
  }
  // Every path that can change cash (paidCash, paid:false which clears it, or an amount
  // edit) funnels through here, so the Cash & Expenses log always matches.
  if (req.body.paid !== undefined || req.body.paidCash !== undefined || req.body.paidCard !== undefined || cashAmountRequested !== undefined) {
    reconcileCashPayment(db, req, sale, cashAmountRequested);
  }
  if (req.body.employeeIds !== undefined) {
    sale.employeeIds = req.body.employeeIds;
    const names = req.body.employeeIds.map((id) => (db.employees.find((e) => e.id === id) || {}).name).filter(Boolean);
    sale.employeeNames = names.join(", ") || "Unassigned";
  }
  // Managers sometimes physically help with the work too — tracked separately from techs.
  if (req.body.managerHelperIds !== undefined) {
    sale.managerHelperIds = req.body.managerHelperIds;
    const names = req.body.managerHelperIds.map((id) => (db.managers.find((m) => m.id === id) || {}).name).filter(Boolean);
    sale.managerHelperNames = names.join(", ");
  }
  if (req.body.salesRepId !== undefined) {
    const rep = db.salesReps.find((r) => r.id === req.body.salesRepId);
    logAudit(db, req, sale, "Sales rep", sale.salesRepName, rep ? rep.name : "Unassigned");
    sale.salesRepId = req.body.salesRepId;
    sale.salesRepName = rep ? rep.name : "Unassigned";
    sale.repLocked = true;          // assigned by hand: a booking message or a sync will not take it back
    sale.isWalkIn = false;
    sale.isOnlineBooking = false;
  }
  // Manual override — mark any job as a walk-in/staff-booked appointment, no sales rep
  // commission applies regardless of what GHL says.
  if (req.body.isWalkIn !== undefined) {
    sale.isWalkIn = !!req.body.isWalkIn;
    if (sale.isWalkIn) { sale.salesRepId = null; sale.salesRepName = "Walk-in (booked by staff)"; sale.isOnlineBooking = false; }
    else { sale.walkInClosedByType = null; sale.walkInClosedById = null; sale.walkInClosedByName = null; }
  }
  // A genuine website self-booking — nobody actually closed this, so it correctly gets no
  // sales rep credit and no commission, but it shouldn't sit in Cleanup forever looking
  // like something's missing. This is its own real, resolved category, not an error state.
  if (req.body.isOnlineBooking !== undefined) {
    sale.isOnlineBooking = !!req.body.isOnlineBooking;
    if (sale.isOnlineBooking) {
      logAudit(db, req, sale, "Sales rep", sale.salesRepName, "Online Booking");
      sale.salesRepId = null; sale.salesRepName = "Online Booking"; sale.isWalkIn = false;
      sale.walkInClosedByType = null; sale.walkInClosedById = null; sale.walkInClosedByName = null;
    }
  }
  // Assign or change who actually closed a walk-in — attribution/tracking only, not tied
  // to any commission calculation.
  if (req.body.walkInClosedByType !== undefined && req.body.walkInClosedById !== undefined) {
    const person = req.body.walkInClosedByType === "manager"
      ? db.managers.find((m) => m.id === req.body.walkInClosedById)
      : db.employees.find((e) => e.id === req.body.walkInClosedById);
    sale.walkInClosedByType = req.body.walkInClosedByType;
    sale.walkInClosedById = req.body.walkInClosedById;
    sale.walkInClosedByName = person ? person.name : "Unknown";
    sale.closerLocked = true; sale.walkInClosedAuto = null;                 // chosen by a person: automation leaves it alone from now on
  }
  saveDB(db);
  res.json({ ok: true });
}
app.patch("/api/manager/jobs/:id", requireManager, patchJobHandler);

// ---------- upsells ----------
app.post("/api/sales/:id/upsells", requireAnyStaff, (req, res) => {
  const db = loadDB();
  const sale = db.sales.find((s) => s.id === req.params.id);
  if (!sale) return res.status(404).json({ error: "Job not found." });
  // Deliberately NOT restricted to techs assigned to the car — assignment tracks who did the
  // labor, upselling is separate. Anyone logged in can upsell any car on the schedule.
  const { name, price } = req.body;
  if (!name || !name.trim()) return res.status(400).json({ error: "Upsell name is required." });
  sale.upsells = sale.upsells || [];
  const upsell = { id: newId(), name: name.trim(), price: parseFloat(price) || 0, employeeId: null, managerId: null, salesRepId: null };
  if (req.auth.role === "employee") upsell.employeeId = req.auth.id;
  else if (req.auth.role === "manager") upsell.managerId = req.auth.id;
  else if (req.auth.role === "sales") {
    // A rep upselling over the phone - an online booking with no assigned rep, or a
    // callback on an existing customer to add something on before they arrive.
    const rep = db.salesReps.find((r) => r.id === req.auth.id);
    upsell.salesRepId = req.auth.id;
    upsell.salesRepName = rep ? rep.name : null;
    upsell.createdAt = new Date().toISOString(); upsell.addedVia = "shop"; upsell.addedBy = rep ? rep.name : "";
  }
  else if (req.body.employeeId) upsell.employeeId = req.body.employeeId;
  else if (req.body.managerId) upsell.managerId = req.body.managerId;
  sale.upsells.push(upsell);
  saveDB(db);
  res.json({ ok: true });
});

// A shared note log on the appointment — tech, manager, and owner can all see and add to
// it. Useful for things like "customer wants extra wax" or "called to confirm" that
// multiple people might need to know, not tied to any one person's own view.
function noteAuthorInfo(req, db) {
  if (req.auth.role === "owner") return "Owner";
  if (req.auth.role === "manager") {
    const mgr = db.managers.find((m) => m.id === req.auth.id);
    return `${mgr ? mgr.name : "Removed manager"} (manager)`;
  }
  if (req.auth.role === "sales") {
    const rep = db.salesReps.find((r) => r.id === req.auth.id);
    return `${rep ? rep.name : "Removed rep"} (sales)`;
  }
  const emp = db.employees.find((e) => e.id === req.auth.id);
  return emp ? emp.name : "Removed employee";
}

app.post("/api/sales/:id/notes", requireAnyStaff, (req, res) => {
  const db = loadDB();
  const sale = db.sales.find((s) => s.id === req.params.id);
  if (!sale) return res.status(404).json({ error: "Job not found." });
  const { text } = req.body;
  if (!text || !text.trim()) return res.status(400).json({ error: "Note text is required." });
  sale.notes = sale.notes || [];
  sale.notes.push({ id: newId(), text: text.trim(), authorName: noteAuthorInfo(req, db), timestamp: new Date().toISOString() });
  saveDB(db);
  res.json({ ok: true });
});

app.delete("/api/sales/:id/notes/:noteId", requireAnyStaff, (req, res) => {
  const db = loadDB();
  const sale = db.sales.find((s) => s.id === req.params.id);
  if (!sale) return res.status(404).json({ error: "Job not found." });
  sale.notes = (sale.notes || []).filter((n) => n.id !== req.params.noteId);
  saveDB(db);
  res.json({ ok: true });
});

// Fix a mistake on an upsell already logged — wrong price, wrong name typed in, whatever.
// Manager/owner only. Keeps the original attribution (who gets credit) intact, unlike
// deleting and re-adding it, which would change who it's credited to.
app.patch("/api/sales/:saleId/upsells/:upsellId", requireManager, (req, res) => {
  const db = loadDB();
  const sale = db.sales.find((s) => s.id === req.params.saleId);
  if (!sale) return res.status(404).json({ error: "Job not found." });
  const upsell = (sale.upsells || []).find((u) => u.id === req.params.upsellId);
  if (!upsell) return res.status(404).json({ error: "Upsell not found." });
  if (req.body.name !== undefined && req.body.name.trim()) upsell.name = req.body.name.trim();
  if (req.body.price !== undefined) upsell.price = parseFloat(req.body.price) || 0;
  // Who gets credit for this upsell is ONE choice across everyone in the system — an
  // employee, a manager, or a sales rep — not separate bolted-on fields. Setting one
  // clears the others, so credit is never ambiguous or double-counted.
  if (req.body.creditType !== undefined) {
    upsell.employeeId = null; upsell.managerId = null; upsell.salesRepId = null; upsell.salesRepName = null;
    if (req.body.creditType === "employee" && req.body.creditId) {
      upsell.employeeId = req.body.creditId;
    } else if (req.body.creditType === "manager" && req.body.creditId) {
      upsell.managerId = req.body.creditId;
    } else if (req.body.creditType === "salesrep" && req.body.creditId) {
      const rep = db.salesReps.find((r) => r.id === req.body.creditId);
      upsell.salesRepId = req.body.creditId;
      upsell.salesRepName = rep ? rep.name : null;
    }
    // creditType === "none" (or an unmatched value) leaves it fully unassigned.
  }
  saveDB(db);
  res.json({ ok: true });
});

app.delete("/api/sales/:saleId/upsells/:upsellId", requireEmployee, (req, res) => {
  const db = loadDB();
  const sale = db.sales.find((s) => s.id === req.params.saleId);
  if (!sale) return res.status(404).json({ error: "Job not found." });
  const target = (sale.upsells || []).find((u) => u.id === req.params.upsellId);
  if (!target) return res.status(404).json({ error: "Upsell not found." });
  // Employees can only undo their own entries; managers and the owner can remove any.
  if (req.auth.role === "employee" && target.employeeId !== req.auth.id) {
    return res.status(403).json({ error: "You can only remove upsells you personally logged." });
  }
  sale.upsells = (sale.upsells || []).filter((u) => u.id !== req.params.upsellId);
  saveDB(db);
  res.json({ ok: true });
});

// ---------- employee's own data only — server enforces this, ignores any client-supplied id ----------
// The full schedule — every job, not just ones a tech is assigned to. Assignment (who worked
// the car) is now purely a manager-entered record for pay purposes; it doesn't gate who can
// log an upsell. But what shows here is only the upsells THIS person personally logged —
// not a teammate's, even on a shared car. (Managers still see everyone's, on their own board.)
app.get("/api/my/jobs", requireEmployee, (req, res) => {
  const db = loadDB();
  const { start, end } = dateRangeFor(req.query);
  const myId = req.auth.id, isTech = req.auth.role === "employee";   // a tech gets a trimmed copy: no title, service, price or upsell price (see techJobView)
  const jobs = db.sales
    .filter((s) => inRange(s.date, start, end))
    .map((s) => { const full = {
      id: s.id,
      date: s.date,
      car: s.car,
      customerName: s.customerName || "",
      customerPhone: s.customerPhone || "",
      baseService: s.baseService,
      employeeNames: s.employeeNames || "Unassigned",
      managerHelperNames: s.managerHelperNames || "",
      status: s.status || "pending",
      // Every upsell on this car is visible to any tech working it, so someone tag-teaming
      // a job (like Nick alongside Gio) can see what's already been upsold, even though
      // commission credit still only goes to whoever actually logged it.
      upsells: resolveUpsellNames(s.upsells || [], db),
      photos: s.photos || { before: {}, after: {} }, notes: s.notes || [],
      // A tech sees ONLY a tip they logged themselves a moment ago (so they can take back a mis-tap). Other people's tips, and who got what, stay private.
      myTips: db.tips.filter((t) => t.saleId === s.id && t.loggedById === myId && t.loggedByRole === req.auth.role && Date.now() - Date.parse(t.timestamp) <= TIP_SELF_UNDO_MS).map((t) => ({ id: t.id, amount: t.amount, timestamp: t.timestamp })),
      // basePrice and total sale $ intentionally NOT sent to employees
    }; return isTech ? techJobView(full, s, db, myId) : full; });
  res.json(jobs);
});

// How many cars are on each of the next days, for the tech's day strip. Counts only: cancelled and no-show cars are left out.
app.get("/api/my/day-counts", requireEmployee, (req, res) => {
  const fmt = (ms) => new Date(ms).toLocaleDateString("en-CA", { timeZone: "America/New_York" }), todayMs = Date.now();
  const from = /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.from || "")) ? String(req.query.from) : fmt(todayMs), n = Math.min(14, Math.max(1, parseInt(req.query.days, 10) || 7));
  const start = Date.parse(from + "T12:00:00Z"), days = Array.from({ length: n }, (_, i) => fmt(start + i * 86400000)), counts = Object.fromEntries(days.map((d) => [d, 0]));
  loadDB().sales.forEach((s) => { if (s.status === "cancelled" || s.status === "no_show") return; const t = Date.parse(s.date); if (isNaN(t)) return; const d = fmt(t); if (d in counts) counts[d] += 1; });
  res.json(days.map((d) => ({ day: d, count: counts[d] })));
});
app.get("/api/my/performance", requireEmployee, (req, res) => {
  const db = loadDB();
  const employeeId = req.auth.role === "owner" && req.query.employeeId ? req.query.employeeId : req.auth.id;
  const { start, end } = dateRangeFor(req.query);
  const emp = db.employees.find((e) => e.id === employeeId);
  const mine = db.sales.filter((s) => saleEmployeeIds(s).includes(employeeId) && inRange(s.date, start, end) && s.status !== "cancelled" && afterRevenueStart(s, db));

  // Only upsells this specific person personally logged count toward their own numbers —
  // even on a shared job, a teammate's upsell isn't credited to them.
  const myUpsells = (s) => (s.upsells || []).filter((u) => u.employeeId === employeeId);
  const upsellRev = mine.reduce((a, s) => a + myUpsells(s).reduce((x, u) => x + (parseFloat(u.price) || 0), 0), 0);
  const cars = mine.length;
  const carsWithUpsell = mine.filter((s) => myUpsells(s).length > 0).length;
  const attachRate = cars ? (carsWithUpsell / cars) * 100 : 0;

  const breakdown = {};
  mine.forEach((s) => myUpsells(s).forEach((u) => {
    const k = u.name.trim();
    breakdown[k] = breakdown[k] || { name: k, count: 0, revenue: 0 };
    breakdown[k].count += 1;
    breakdown[k].revenue += parseFloat(u.price) || 0;
  }));
  const sorted = Object.values(breakdown).sort((a, b) => b.revenue - a.revenue);
  const commission = emp && emp.commissionRate ? upsellRev * (emp.commissionRate / 100) : 0;

  // Walk-in closer commission is separate from the tech-assignment filter above — closing
  // a walk-in isn't the same thing as being assigned to physically work the car.
  const myWalkIns = db.sales.filter((s) => s.walkInClosedByType === "employee" && s.walkInClosedById === employeeId && inRange(s.date, start, end) && s.status !== "cancelled" && afterRevenueStart(s, db));
  const walkInClosedCount = myWalkIns.length;
  const walkInArrivedPaidCount = myWalkIns.filter((s) => s.status === "arrived" && s.paid).length;
  const walkInRevenue = myWalkIns.filter((s) => s.status === "arrived" && s.paid).reduce((a, s) => a + (parseFloat(s.basePrice) || 0), 0);
  const walkInCommission = myWalkIns.reduce((a, s) => a + walkInCommissionForSale(emp, s), 0);

  const myAttendance = db.attendance.filter((a) => a.personType === "employee" && a.personId === employeeId && a.date >= start.slice(0, 10) && a.date <= endDateStringFor(end));
  const basePay = emp ? calculateBasePay(emp, myAttendance, mine) : { amount: 0, configured: false, carDetails: [] };
  const myTips = db.tips.filter((t) => inRange(t.date, start, end) && t.split.some((sp) => sp.personType === "employee" && sp.personId === employeeId));
  const tipsTotal = myTips.reduce((a, t) => a + t.split.find((sp) => sp.personType === "employee" && sp.personId === employeeId).amount, 0);
  const tipDetails = myTips.map((t) => ({ id: t.id, car: t.car, date: t.date, totalAmount: t.amount, yourShare: t.split.find((sp) => sp.personType === "employee" && sp.personId === employeeId).amount, splitCount: t.split.length }));

  res.json({
    cars, attachRate, upsellRevenue: upsellRev,
    top: sorted.slice(0, 2), growthArea: sorted.length > 1 ? sorted[sorted.length - 1] : null,
    commissionRate: emp ? emp.commissionRate : 0, commission,
    walkInCommissionRate: emp ? emp.walkInCommissionRate || 0 : 0, walkInClosedCount, walkInArrivedPaidCount, walkInCommission, walkInRevenue,
    payType: emp ? emp.payType : null, salaryPerPeriod: emp ? emp.salaryPerPeriod || 0 : 0, hourlyRate: emp ? emp.hourlyRate || 0 : 0, carCommissionRate: emp ? emp.carCommissionRate || 0 : 0, basePay,
    tipsTotal, tipDetails,
    totalPay: commission + walkInCommission + basePay.amount + tipsTotal,
  });
});

// ---------- manager's own upsell performance — managers upsell too, and get credited personally ----------
app.get("/api/manager/performance", requireManager, (req, res) => {
  const db = loadDB();
  const managerId = req.auth.role === "owner" && req.query.managerId ? req.query.managerId : req.auth.id;
  const { start, end } = dateRangeFor(req.query);
  const mgr = db.managers.find((m) => m.id === managerId);

  const myUpsells = (s) => (s.upsells || []).filter((u) => u.managerId === managerId);
  const relevant = db.sales.filter((s) => inRange(s.date, start, end) && s.status !== "cancelled" && afterRevenueStart(s, db) && myUpsells(s).length > 0);
  const upsellRev = relevant.reduce((a, s) => a + myUpsells(s).reduce((x, u) => x + (parseFloat(u.price) || 0), 0), 0);
  const cars = relevant.length;      // cars they UPSOLD
  const carsWorked = db.sales.filter((s) => inRange(s.date, start, end) && s.status !== "cancelled" && afterRevenueStart(s, db) && (s.managerHelperIds || []).includes(managerId)).length;   // cars they WORKED hands-on

  const breakdown = {};
  relevant.forEach((s) => myUpsells(s).forEach((u) => {
    const k = u.name.trim();
    breakdown[k] = breakdown[k] || { name: k, count: 0, revenue: 0 };
    breakdown[k].count += 1;
    breakdown[k].revenue += parseFloat(u.price) || 0;
  }));
  const sorted = Object.values(breakdown).sort((a, b) => b.revenue - a.revenue);
  const commission = mgr && mgr.commissionRate ? upsellRev * (mgr.commissionRate / 100) : 0;

  const myWalkIns = db.sales.filter((s) => s.walkInClosedByType === "manager" && s.walkInClosedById === managerId && inRange(s.date, start, end) && s.status !== "cancelled" && afterRevenueStart(s, db));
  const walkInClosedCount = myWalkIns.length;
  const walkInArrivedPaidCount = myWalkIns.filter((s) => s.status === "arrived" && s.paid).length;
  const walkInRevenue = myWalkIns.filter((s) => s.status === "arrived" && s.paid).reduce((a, s) => a + (parseFloat(s.basePrice) || 0), 0);
  const walkInCommission = myWalkIns.reduce((a, s) => a + walkInCommissionForSale(mgr, s), 0);

  const myAttendance = db.attendance.filter((a) => a.personType === "manager" && a.personId === managerId && a.date >= start.slice(0, 10) && a.date <= endDateStringFor(end));
  const periodSales = db.sales.filter((s) => inRange(s.date, start, end) && s.status !== "cancelled" && afterRevenueStart(s, db));
  const basePay = mgr ? calculateBasePay(mgr, myAttendance, periodSales) : { amount: 0, configured: false, carDetails: [] };
  const myTips = db.tips.filter((t) => inRange(t.date, start, end) && t.split.some((sp) => sp.personType === "manager" && sp.personId === managerId));
  const tipsTotal = myTips.reduce((a, t) => a + t.split.find((sp) => sp.personType === "manager" && sp.personId === managerId).amount, 0);
  const tipDetails = myTips.map((t) => ({ id: t.id, car: t.car, date: t.date, totalAmount: t.amount, yourShare: t.split.find((sp) => sp.personType === "manager" && sp.personId === managerId).amount, splitCount: t.split.length }));

  res.json({
    cars, carsWorked, upsellRevenue: upsellRev,
    top: sorted.slice(0, 2), growthArea: sorted.length > 1 ? sorted[sorted.length - 1] : null,
    commissionRate: mgr ? mgr.commissionRate : 0, commission,
    walkInCommissionRate: mgr ? mgr.walkInCommissionRate || 0 : 0, walkInClosedCount, walkInArrivedPaidCount, walkInCommission, walkInRevenue,
    payType: mgr ? mgr.payType : null, salaryPerPeriod: mgr ? mgr.salaryPerPeriod || 0 : 0, hourlyRate: mgr ? mgr.hourlyRate || 0 : 0, carCommissionRate: mgr ? mgr.carCommissionRate || 0 : 0, basePay,
    tipsTotal, tipDetails,
    totalPay: commission + walkInCommission + basePay.amount + tipsTotal,
    jobs: relevant.map((s) => ({
      id: s.id, date: s.date, car: s.car, customerName: s.customerName,
      upsells: myUpsells(s).map((u) => ({ name: u.name, price: u.price })),
    })).sort((a, b) => (a.date < b.date ? 1 : -1)),
  });
});

// The whole shop's upsell and walk-in performance, for every manager (the screen above this one shows only a manager's own).
// Deliberately NOT included: commission, pay, tips or any other person's earnings. That stays private to each person and the owner.
// Revenue figures use the same basis as the owner's Dashboard so the numbers agree: upsells are counted as SOLD on any non-cancelled job
// (with how much of it has been collected shown separately), and walk-in revenue is what the customer actually paid, upsells included.
app.get("/api/manager/shop-performance", requireManager, (req, res) => {
  const db = loadDB();
  const { start, end } = dateRangeFor(req.query);
  const sales = revenueEligible(db.sales.filter((s) => inRange(s.date, start, end)), db);
  const r2 = (n) => Math.round((n || 0) * 100) / 100;
  const price = (u) => parseFloat(u.price) || 0;

  // ---- upsells, credited to whoever sold them (a tech, a manager or a sales rep) ----
  const people = {}, items = {};
  const person = (key, name, role) => (people[key] = people[key] || { key, name, role, count: 0, revenue: 0, carIds: new Set() });
  db.managers.forEach((m) => person("m:" + m.id, m.name, "Manager"));
  db.employees.forEach((e) => person("e:" + e.id, e.name, "Tech"));
  let soldRevenue = 0, soldCount = 0, collectedRevenue = 0;
  sales.forEach((s) => (s.upsells || []).forEach((u) => {
    soldRevenue += price(u); soldCount += 1; if (s.paid) collectedRevenue += price(u);
    let p;
    if (u.managerId) p = person("m:" + u.managerId, (db.managers.find((m) => m.id === u.managerId) || {}).name || "Removed manager", "Manager");
    else if (u.employeeId) p = person("e:" + u.employeeId, (db.employees.find((e) => e.id === u.employeeId) || {}).name || "Removed employee", "Tech");
    else if (u.salesRepId) p = person("r:" + u.salesRepId, u.salesRepName || "Removed rep", "Sales rep");
    else p = person("none", "Unassigned", "");
    p.count += 1; p.revenue += price(u); p.carIds.add(s.id);
    const k = String(u.name || "").trim().toLowerCase();
    items[k] = items[k] || { name: String(u.name || "").trim(), count: 0, revenue: 0 };
    items[k].count += 1; items[k].revenue += price(u);
  }));
  const completed = sales.filter((s) => s.completed);
  const carsWithUpsell = sales.filter((s) => (s.upsells || []).length > 0).length;
  const upsells = {
    soldRevenue: r2(soldRevenue), soldCount, collectedRevenue: r2(collectedRevenue), carsWithUpsell,
    carsServiced: completed.length,
    attachRate: completed.length ? (completed.filter((s) => (s.upsells || []).length > 0).length / completed.length) * 100 : 0,
    byPerson: Object.values(people).map((p) => ({ key: p.key, name: p.name, role: p.role, count: p.count, revenue: r2(p.revenue), cars: p.carIds.size }))
      .sort((a, b) => b.revenue - a.revenue || b.count - a.count || a.name.localeCompare(b.name)),
    byItem: Object.values(items).map((i) => ({ name: i.name, count: i.count, revenue: r2(i.revenue) })).sort((a, b) => b.revenue - a.revenue || b.count - a.count),
  };

  // ---- walk-ins ----
  const walk = sales.filter((s) => s.isWalkIn);
  const paidWalk = walk.filter((s) => s.paid);
  const walkRevenue = paidWalk.reduce((a, s) => a + saleTotal(s), 0);
  const closers = {}, services = {};
  walk.forEach((s) => {
    const key = s.walkInClosedById ? `${s.walkInClosedByType}:${s.walkInClosedById}` : "none";
    const c = (closers[key] = closers[key] || { key, name: s.walkInClosedById ? (s.walkInClosedByName || "Unknown") : "No closer recorded", role: s.walkInClosedByType === "manager" ? "Manager" : s.walkInClosedByType === "employee" ? "Tech" : "", closed: 0, arrivedPaid: 0, revenue: 0 });
    c.closed += 1;
    if (s.status === "arrived" && s.paid) c.arrivedPaid += 1;
    if (s.paid) c.revenue += saleTotal(s);
    const svc = s.baseService || "No service set";
    const v = (services[svc] = services[svc] || { service: svc, count: 0, revenue: 0 });
    v.count += 1; if (s.paid) v.revenue += saleTotal(s);
  });
  const walkIns = {
    total: walk.length, arrived: walk.filter((s) => s.status === "arrived").length, paid: paidWalk.length,
    revenue: r2(walkRevenue), avgTicket: paidWalk.length ? r2(walkRevenue / paidWalk.length) : 0,
    sharePercent: sales.length ? (walk.length / sales.length) * 100 : 0, allJobs: sales.length,
    needsCloser: walk.filter((s) => !s.walkInClosedById).length,
    byCloser: Object.values(closers).map((c) => ({ ...c, revenue: r2(c.revenue) })).sort((a, b) => b.closed - a.closed || b.revenue - a.revenue),
    byService: Object.values(services).map((v) => ({ ...v, revenue: r2(v.revenue) })).sort((a, b) => b.count - a.count || b.revenue - a.revenue),
    recent: walk.slice().sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 30).map((s) => ({
      id: s.id, date: s.date, car: s.car, customerName: s.customerName || "", service: s.baseService || "", total: r2(saleTotal(s)),
      status: s.status || "pending", paid: !!s.paid, completed: !!s.completed, closerName: s.walkInClosedById ? (s.walkInClosedByName || "Unknown") : null,
    })),
  };
  res.json({ you: { role: req.auth.role, id: req.auth.id }, upsells, walkIns });
});

// ---------- sales rep — read-only view of their own bookings. Commission depends on the
// manager's arrived/no-show mark, so a sales rep can never touch status themselves; this
// role only has GET routes, no PATCH access to anything. ----------
// One place that decides which of a rep's two rates applies to a given sale, based on
// exactly when it closed — used everywhere commission gets calculated, so the rule can
// never drift out of sync between the rep's own dashboard, the owner dashboard, and payroll.
function salesRepCommissionForSale(rep, sale) {
  if (!rep || sale.status !== "arrived") return { amount: 0, duringHours: null };
  const duringHours = isDuringBusinessHours(sale.closedAt || sale.date);
  const rate = duringHours ? (rep.commissionRate || 0) : (rep.afterHoursCommissionRate || 0);
  return { amount: (parseFloat(sale.basePrice) || 0) * (rate / 100), duringHours };
}
// Walk-in closer commission — a DIFFERENT rule than sales reps. This requires the job to
// be both arrived AND marked paid, not just arrived. It's on the base price, only for
// whoever is recorded as having personally closed that specific walk-in.
function walkInCommissionForSale(person, sale) {
  if (!person || !sale.isWalkIn || sale.status !== "arrived" || !sale.paid) return 0;
  const rate = person.walkInCommissionRate || 0;
  return (parseFloat(sale.basePrice) || 0) * (rate / 100);
}

app.get("/api/my/sales-schedule", requireSales, (req, res) => {
  const db = loadDB();
  const repId = req.auth.role === "owner" && req.query.salesRepId ? req.query.salesRepId : req.auth.id;
  const { start, end } = dateRangeFor(req.query);
  const jobs = db.sales
    .filter((s) => s.salesRepId === repId && inRange(s.date, start, end))
    .map((s) => ({
      id: s.id, date: s.date, car: s.car, customerName: s.customerName, baseService: s.baseService,
      basePrice: s.basePrice, status: s.status || "pending", notes: s.notes || [],
      upsells: resolveUpsellNames(s.upsells || [], db),
      // No price/status editing here — this is a read-only view of what THEY sold and whether it showed.
    }));
  res.json(jobs);
});

// The full shop schedule — every job, not just their own bookings. No price shown, same
// privacy rule as employees. Read-only: sales reps can see arrival/completion status,
// never set it.
app.get("/api/sales/full-schedule", requireSales, (req, res) => {
  const db = loadDB();
  const { start, end } = dateRangeFor(req.query);
  const jobs = db.sales.filter((s) => inRange(s.date, start, end)).map((s) => ({
    id: s.id, date: s.date, car: s.car, baseService: s.baseService,
    employeeNames: workedByLabel(s),
    status: s.status || "pending", completed: !!s.completed, notes: s.notes || [],
    upsells: resolveUpsellNames(s.upsells || [], db),
  }));
  res.json(jobs);
});

// Owner-wide commission audit — every appointment attributed to any sales rep, regardless
// of status (pending, arrived, no-show), with exactly when it closed and why it got the
// rate it did. This is the full-system version of the per-rep audit trail below.
app.get("/api/owner/commission-audit", requireOwner, (req, res) => {
  const db = loadDB();
  const { start, end } = dateRangeFor(req.query);
  // Must match Payroll's own filtering exactly (excludingCancelled + the revenue start
  // date cutoff) - otherwise these two pages can silently disagree on the same numbers,
  // specifically when a revenue start date has been set to exclude old pre-tracking jobs.
  const relevant = revenueEligible(db.sales.filter((s) => s.salesRepId && inRange(s.date, start, end)), db);
  const rows = relevant.map((s) => {
    const rep = db.salesReps.find((r) => r.id === s.salesRepId);
    const closedAtRaw = s.closedAt || s.date;
    const closedDate = new Date(closedAtRaw);
    const easternLabel = isNaN(closedDate.getTime()) ? "unknown" : closedDate.toLocaleString("en-US", { timeZone: "America/New_York", weekday: "long", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
    const duringHours = isDuringBusinessHours(closedAtRaw);
    const rateApplied = duringHours ? (rep ? rep.commissionRate || 0 : 0) : (rep ? rep.afterHoursCommissionRate || 0 : 0);
    // Projected, not actual — this section answers "if every appointment currently
    // scheduled in this period shows up as planned, what's the commission total," which is
    // a genuinely different question from Payroll's number (actual commission owed, only
    // counting jobs that have actually arrived so far). A no-show or reschedule will change
    // this from what actually gets paid out - that's expected, not a bug.
    const commissionAmount = rep ? (parseFloat(s.basePrice) || 0) * (rateApplied / 100) : 0;
    return {
      saleId: s.id, car: s.car, customerName: s.customerName, basePrice: parseFloat(s.basePrice) || 0,
      salesRepName: rep ? rep.name : "Removed rep", status: s.status || "pending",
      closedAtRaw, closedAtEastern: easternLabel, duringHours, rateApplied, commissionAmount, isReschedule: !!s.isReschedule, closedAtCheck: !!s.closedAtCheck,
    };
  }).sort((a, b) => (a.closedAtRaw < b.closedAtRaw ? 1 : -1));
  res.json(rows);
});

// Closing activity — how much a sales rep actually CLOSED on a given day or week,
// regardless of what day the appointment is scheduled for. This is a genuinely different
// question than the audit above (which tracks appointments happening within a date range,
// and only counts commission once the customer actually shows). A deal closed today might
// be scheduled two weeks out — this measures the calling activity itself, showing what
// that activity is worth in projected commission if it holds, not what's been earned yet.
app.get("/api/owner/closing-activity", requireOwner, (req, res) => {
  const db = loadDB();
  const { start, end } = dateRangeFor(req.query);
  // A booking the owner marked as a RESCHEDULE is the same deal moved to a new day, not a new sale, so it stays out
  // of closing activity (it's listed separately as "left out", with a way to undo). It is NOT left out of payroll or
  // the appointment lists: when the client shows up, the rep is paid exactly as normal.
  const inClosingRange = db.sales.filter((s) => s.salesRepId && inRange(closeTime(s), start, end));
  const relevant = revenueEligible(inClosingRange.filter((s) => !resched(s) && !sameDayOut(s) && !redoFree(s)), db);
  const leftOut = revenueEligible(inClosingRange.filter((s) => resched(s) || sameDayOut(s)), db).map((s) => {
    const r = db.salesReps.find((x) => x.id === s.salesRepId);
    return { saleId: s.id, kind: resched(s) ? "reschedule" : "same-day", auto: !!s.rescheduleAutoFlagged, autoReason: s.rescheduleAutoReason || "title", car: s.car, customerName: s.customerName, date: s.date, closedAt: s.closedAt || s.date, basePrice: parseFloat(s.basePrice) || 0, repName: r ? r.name : "Removed rep", status: s.status || "pending" };
  });
  const byRep = {};
  relevant.forEach((s) => {
    const rep = db.salesReps.find((r) => r.id === s.salesRepId);
    const repName = rep ? rep.name : "Removed rep";
    if (!byRep[repName]) byRep[repName] = { name: repName, closeCount: 0, projectedCommission: 0, totalValue: 0, arrivedCount: 0, pendingCount: 0, noShowCount: 0, closes: [] };
    const duringHours = isDuringBusinessHours(s.closedAt || s.date);
    const rate = rep ? (duringHours ? (rep.commissionRate || 0) : (rep.afterHoursCommissionRate || 0)) : 0;
    const basePrice = parseFloat(s.basePrice) || 0;
    const projectedAmount = basePrice * (rate / 100);
    byRep[repName].closeCount += 1;
    byRep[repName].totalValue += basePrice;
    byRep[repName].projectedCommission += projectedAmount;
    if (s.status === "arrived") byRep[repName].arrivedCount += 1;
    else if (s.status === "no_show") byRep[repName].noShowCount += 1;
    else byRep[repName].pendingCount += 1;
    // Individual close detail - so a $0 value is immediately visible and traceable back
    // to a specific job that just needs its price filled in via Cleanup.
    byRep[repName].closes.push({
      saleId: s.id, car: s.car, customerName: s.customerName, date: s.date, closedAt: closeTime(s),
      basePrice, projectedCommission: projectedAmount, status: s.status || "pending", missingPrice: !s.basePrice,
    });
  });
  const perRep = Object.values(byRep).sort((a, b) => b.closeCount - a.closeCount);
  perRep.forEach((r) => r.closes.sort((a, b) => (a.date < b.date ? 1 : -1)));
  res.json({
    totalCloses: relevant.length,
    totalProjectedCommission: perRep.reduce((a, r) => a + r.projectedCommission, 0),
    totalValue: perRep.reduce((a, r) => a + r.totalValue, 0),
    perRep, leftOut,
  });
});

app.get("/api/my/sales-performance", requireSales, (req, res) => {
  const db = loadDB();
  const repId = req.auth.role === "owner" && req.query.salesRepId ? req.query.salesRepId : req.auth.id;
  const { start, end } = dateRangeFor(req.query);
  const rep = db.salesReps.find((r) => r.id === repId);
  const mine = db.sales.filter((s) => s.salesRepId === repId && inRange(s.date, start, end) && s.status !== "cancelled" && afterRevenueStart(s, db));

  const totalBooked = mine.length;
  const totalBookedValue = mine.reduce((a, s) => a + (parseFloat(s.basePrice) || 0), 0);
  const showed = mine.filter((s) => s.status === "arrived");
  const showedValue = showed.reduce((a, s) => a + (parseFloat(s.basePrice) || 0), 0);
  const noShowCount = mine.filter((s) => s.status === "no_show").length;
  const pending = mine.filter((s) => !s.status || s.status === "pending");
  const pendingCount = pending.length;
  const pendingValue = pending.reduce((a, s) => a + (parseFloat(s.basePrice) || 0), 0);

  let commission = 0, duringHoursValue = 0, afterHoursValue = 0, duringHoursCount = 0, afterHoursCount = 0;
  const commissionAudit = [];
  showed.forEach((s) => {
    const c = salesRepCommissionForSale(rep, s);
    commission += c.amount;
    if (c.duringHours) { duringHoursValue += parseFloat(s.basePrice) || 0; duringHoursCount += 1; }
    else { afterHoursValue += parseFloat(s.basePrice) || 0; afterHoursCount += 1; }
    // A real, per-job audit line — exactly when it closed, which bucket it landed in, and
    // why — so nobody ever has to manually reconstruct this by hand.
    const closedAtRaw = s.closedAt || s.date;
    const closedDate = new Date(closedAtRaw);
    const easternLabel = isNaN(closedDate.getTime()) ? "unknown" : closedDate.toLocaleString("en-US", { timeZone: "America/New_York", weekday: "long", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
    commissionAudit.push({
      saleId: s.id, car: s.car, basePrice: parseFloat(s.basePrice) || 0,
      closedAtRaw, closedAtEastern: easternLabel,
      duringHours: c.duringHours, rateApplied: c.duringHours ? (rep ? rep.commissionRate || 0 : 0) : (rep ? rep.afterHoursCommissionRate || 0 : 0),
      commissionAmount: c.amount,
    });
  });
  commissionAudit.sort((a, b) => (a.closedAtRaw < b.closedAtRaw ? 1 : -1));

  // Upsells this rep personally closed — tracked for visibility, e.g. a phone upsell on
  // someone else's booking. Separate from the base-sale commission above; shown, not
  // auto-paid, until a specific rate/rule for it is decided.
  const myUpsells = [];
  db.sales.filter((s) => inRange(s.date, start, end) && s.status !== "cancelled" && afterRevenueStart(s, db)).forEach((s) => {
    (s.upsells || []).forEach((u) => { if (u.salesRepId === repId) myUpsells.push({ id: u.id, name: u.name, price: u.price, car: s.car, date: s.date, saleId: s.id }); });
  });
  const upsellsClosedValue = myUpsells.reduce((a, u) => a + (parseFloat(u.price) || 0), 0);

  res.json({
    totalBooked, totalBookedValue, showedCount: showed.length, showedValue,
    noShowCount, pendingCount, pendingValue, commission,
    commissionRate: rep ? rep.commissionRate || 0 : 0,
    afterHoursCommissionRate: rep ? rep.afterHoursCommissionRate || 0 : 0,
    duringHoursCount, duringHoursValue, afterHoursCount, afterHoursValue,
    upsellsClosedCount: myUpsells.length, upsellsClosedValue, upsellsClosed: myUpsells,
    commissionAudit,
  });
});

// ---------- contact/vehicle search — find a job by customer name, phone, email, or car ----------
app.get("/api/manager/search", requireManager, (req, res) => {
  const db = loadDB();
  const q = String(req.query.q || "").trim().toLowerCase();
  if (!q) return res.json([]);
  const results = db.sales.filter((s) =>
    (s.customerName || "").toLowerCase().includes(q) ||
    (s.customerPhone || "").toLowerCase().includes(q) ||
    (s.customerEmail || "").toLowerCase().includes(q) ||
    (s.car || "").toLowerCase().includes(q) ||
    (s.employeeNames || "").toLowerCase().includes(q)
  );
  res.json(results
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, 50)
    .map((s) => ({
      id: s.id, date: s.date, car: s.car, customerName: s.customerName,
      customerPhone: s.customerPhone, customerEmail: s.customerEmail,
      employeeNames: s.employeeNames, managerHelperNames: s.managerHelperNames || "", baseService: s.baseService,
      basePrice: s.basePrice || 0, total: saleTotal(s), status: s.status, completed: !!s.completed, paid: !!s.paid, paymentMethod: s.paymentMethod || null,
      salesRepName: s.salesRepName || null, isWalkIn: !!s.isWalkIn, isOnlineBooking: !!s.isOnlineBooking,
      upsells: resolveUpsellNames(s.upsells, db), notes: s.notes || [], photos: s.photos || { before: {}, after: {} },
    }))
  );
});

// ---------- owner-only: everything ----------
app.get("/api/owner/sales", requireOwner, (req, res) => {
  const db = loadDB();
  const { start, end } = dateRangeFor(req.query);
  const sales = db.sales.filter((s) => inRange(s.date, start, end));
  res.json(sales.map((s) => ({ ...s, total: saleTotal(s), upsellTotal: saleUpsellTotal(s), techCarAuto: techCarOf(db, { ...s, techCar: "" }), upsells: resolveUpsellNames(s.upsells, db) })));
});

// Serviced Cars — only jobs actually marked Service Complete, regardless of payment status.
// This is the "work actually done" view, distinct from the schedule/booking pipeline.
app.get("/api/owner/serviced-cars", requireOwner, (req, res) => {
  const db = loadDB();
  const { start, end } = dateRangeFor(req.query);
  const sales = db.sales.filter((s) => inRange(s.date, start, end) && s.completed && s.status !== "cancelled");
  res.json(sales.map((s) => ({ ...s, total: saleTotal(s), upsellTotal: saleUpsellTotal(s), upsells: resolveUpsellNames(s.upsells, db) })));
});

// A genuinely separate question from Serviced Cars - a car can arrive without the work
// being finished yet, so this counts by arrival, not completion.
app.get("/api/owner/cars-arrived", requireOwner, (req, res) => {
  const db = loadDB();
  const { start, end } = dateRangeFor(req.query);
  const sales = db.sales.filter((s) => inRange(s.date, start, end) && s.status === "arrived");
  res.json(sales.map((s) => ({ ...s, total: saleTotal(s), upsellTotal: saleUpsellTotal(s), upsells: resolveUpsellNames(s.upsells, db) })));
});

// Payroll view — every person's own upsells grouped together (for paying commission),
// plus the shop-wide combined total for comparison. Owner-only.
// Base pay — salary or hourly, reduced for absences and half days. A full pay period
// is assumed to be 12 workdays (Mon-Sat x 2 weeks), so a salaried person's daily rate is
// their period salary divided by 12. An hourly person without specific start/end times
// entered for a given day (just a normal day, nothing unusual) is assumed to have worked
// a standard 9-hour day, matching this shop's actual business hours (8am-6pm minus a
// lunch hour) - real times entered for that day always override this assumption.
const FULL_PERIOD_WORKDAYS = 12;
const DEFAULT_HOURLY_DAY_HOURS = 9;
function timeStringToHours(t) {
  if (!t) return null;
  const parts = String(t).split(":");
  const h = parseInt(parts[0], 10), m = parseInt(parts[1], 10);
  if (isNaN(h) || isNaN(m)) return null;
  return h + m / 60;
}
// "End of day Eastern" converted to UTC can land in the next UTC calendar day (e.g.
// 11:59:59pm Eastern is already past 3am UTC the next day) — slicing that ISO string
// directly would silently pull in one extra day at the end of every attendance range.
// Pulling back a safe margin before slicing corrects it to the actual intended last day.
function endDateStringFor(endIso) {
  return new Date(new Date(endIso).getTime() - 6 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
// A manager on salary (or hourly) can also earn an EXTRA percent of a car's base price on the cars he works on certain days (Sundays, when the regular crew is off). It sits on top of his
// base pay. Only cars he is marked on that have arrived AND been paid count, and he gets the whole commission: it is not split with anyone else on the car.
function extraCarCommission(person, sales) {
  const rate = parseFloat(person.extraCarRate) || 0, days = Array.isArray(person.extraCarDays) ? person.extraCarDays : [];
  if (!(rate > 0) || !days.length || person.payType === "commission") return null;          // a commission person is already paid per car on every day
  const weekday = (iso) => new Date(EASTERN_DAY_FMT.format(new Date(iso)) + "T12:00:00Z").getUTCDay();
  const mine = (sales || []).filter((s) => ((s.managerHelperIds || []).includes(person.id) || (saleEmployeeIds(s) || []).includes(person.id)) && s.status === "arrived" && s.paid && !redoFree(s) && s.date && days.includes(weekday(s.date)));
  const cars = mine.map((s) => { const basePrice = parseFloat(s.basePrice) || 0; return { id: s.id, car: s.car, date: s.date, basePrice, commission: Math.round(basePrice * rate) / 100 }; });
  return { rate, days: days.slice(), amount: Math.round(cars.reduce((a, c) => a + c.commission, 0) * 100) / 100, cars };
}
function calculateBasePay(person, attendanceRecords, sales) {
  const base = calculateBasePayCore(person, attendanceRecords, sales), extra = extraCarCommission(person, sales);
  return extra ? { ...base, amount: base.amount + extra.amount, extraCar: extra } : base;
}
function calculateBasePayCore(person, attendanceRecords, sales) {
  if (!person.payType) return { amount: 0, daysPresent: 0, daysHalf: 0, daysAbsent: 0, hoursCounted: 0, dailyRate: 0, configured: false, carDetails: [] };
  if (person.payType === "salary") {
    const dailyRate = (person.salaryPerPeriod || 0) / FULL_PERIOD_WORKDAYS;
    let amount = 0, daysPresent = 0, daysHalf = 0, daysAbsent = 0;
    attendanceRecords.forEach((a) => {
      if (a.status === "present") { amount += dailyRate; daysPresent++; }
      else if (a.status === "half_day") { amount += dailyRate / 2; daysHalf++; }
      else if (a.status === "absent") { daysAbsent++; }
    });
    return { amount, daysPresent, daysHalf, daysAbsent, hoursCounted: 0, dailyRate, configured: true, carDetails: [] };
  }
  if (person.payType === "commission") {
    // A % of the car's TOTAL price (the base price plus every upsell on it), split evenly among everyone who worked it - techs
    // (employeeIds) and any manager who helped hands-on (managerHelperIds) both count,
    // both toward the split total and toward their own share. Same split math as tips,
    // just automatic and tied to the job's price instead of a manually entered amount.
    // Only counts once a car has actually arrived and been paid, same rule walk-in
    // commission already uses, so this reflects money actually collected.
    const allWorkers = (s) => [...(saleEmployeeIds(s) || []), ...(s.managerHelperIds || [])];
    const myCars = (sales || []).filter((s) => allWorkers(s).includes(person.id) && s.status === "arrived" && s.paid);
    let amount = 0;
    const carDetails = myCars.map((s) => {
      const splitCount = allWorkers(s).length;
      const basePrice = parseFloat(s.basePrice) || 0, upsellTotal = saleUpsellTotal(s), total = basePrice + upsellTotal;     // paid on everything the customer paid for: the base price AND the upsells
      const share = Math.round((total * (person.carCommissionRate || 0) / 100 / splitCount) * 100) / 100;
      amount += share;
      return { id: s.id, car: s.car, basePrice, upsellTotal, total, splitCount, yourShare: share };
    });
    return { amount, daysPresent: 0, daysHalf: 0, daysAbsent: 0, hoursCounted: 0, dailyRate: 0, configured: true, carDetails };
  }
  // hourly
  let amount = 0, hoursCounted = 0, daysPresent = 0, daysHalf = 0, daysAbsent = 0;
  attendanceRecords.forEach((a) => {
    if (a.status === "absent") { daysAbsent++; return; }
    if (!a.status) return;
    const startH = timeStringToHours(a.startTime), endH = timeStringToHours(a.endTime);
    let hours;
    if (a.status === "half_day") hours = DEFAULT_HOURLY_DAY_HOURS / 2;           // a half day pays exactly HALF of a full day, whatever times were typed in
    else if (startH !== null && endH !== null && endH > startH) hours = endH - startH;
    else hours = DEFAULT_HOURLY_DAY_HOURS;
    amount += hours * (person.hourlyRate || 0);
    hoursCounted += hours;
    if (a.status === "half_day") daysHalf++; else daysPresent++;
  });
  return { amount, daysPresent, daysHalf, daysAbsent, hoursCounted, dailyRate: 0, configured: true, carDetails: [] };
}

// The payroll calculation, lifted out of the route so a payroll RUN uses exactly the same numbers the Payroll screen shows.
function buildPayroll(db, query) {
  const { start, end } = dateRangeFor(query);
  const sales = revenueEligible(db.sales.filter((s) => inRange(s.date, start, end)), db);
  const shopTotalUpsellRevenue = sales.reduce((a, s) => a + saleUpsellTotal(s), 0);
  const duplicateSaleIds = findDuplicateSaleIds(sales);

  function personBreakdown(idField, id) {
    const mine = [];
    sales.forEach((s) => (s.upsells || []).forEach((u) => { if (u[idField] === id) mine.push({ ...u, saleId: s.id, car: s.car, date: s.date }); }));
    const revenue = mine.reduce((a, u) => a + (parseFloat(u.price) || 0), 0);
    const grouped = {};
    mine.forEach((u) => {
      const k = u.name.trim();
      grouped[k] = grouped[k] || { name: k, count: 0, revenue: 0 };
      grouped[k].count += 1;
      grouped[k].revenue += parseFloat(u.price) || 0;
    });
    return {
      revenue, count: mine.length, items: Object.values(grouped).sort((a, b) => b.revenue - a.revenue),
      individual: mine.slice().sort((a, b) => (a.date < b.date ? 1 : -1)),
    };
  }

  const employees = db.employees.map((emp) => {
    const b = personBreakdown("employeeId", emp.id);
    const carsWorked = sales.filter((s) => saleEmployeeIds(s).includes(emp.id)).length;
    const commission = emp.commissionRate ? b.revenue * (emp.commissionRate / 100) : 0;
    // Walk-ins this tech personally closed — a separate pay source from upsell commission,
    // only counted once a job is BOTH arrived and paid. This was missing from Payroll
    // even though it already worked correctly on the tech's own performance page.
    const myWalkIns = sales.filter((s) => s.walkInClosedByType === "employee" && s.walkInClosedById === emp.id);
    const walkInClosedCount = myWalkIns.length;
    const walkInArrivedPaidCount = myWalkIns.filter((s) => s.status === "arrived" && s.paid).length;
  const walkInRevenue = myWalkIns.filter((s) => s.status === "arrived" && s.paid).reduce((a, s) => a + (parseFloat(s.basePrice) || 0), 0);
    const walkInCommission = myWalkIns.reduce((a, s) => a + walkInCommissionForSale(emp, s), 0);
    // Individual walk-in details - same drill-down pattern already used for upsells and
    // sales rep arrivals, so a tech's walk-in total isn't just an opaque aggregate.
    const walkInDetails = myWalkIns.map((s) => ({
      id: s.id, car: s.car, customerName: s.customerName, date: s.date, basePrice: parseFloat(s.basePrice) || 0,
      status: s.status || "pending", paid: !!s.paid, commissionAmount: walkInCommissionForSale(emp, s),
    }));
    const myAttendance = db.attendance.filter((a) => a.personType === "employee" && a.personId === emp.id && a.date >= start.slice(0, 10) && a.date <= endDateStringFor(end));
    const basePay = calculateBasePay(emp, myAttendance, sales);
    // Tips - matched to whichever pay period the JOB happened in, not when the tip was
    // logged, so this stays consistent with how every other number on this page works.
    const myTips = db.tips.filter((t) => inRange(t.date, start, end) && t.split.some((sp) => sp.personType === "employee" && sp.personId === emp.id));
    const tipsTotal = myTips.reduce((a, t) => a + t.split.find((sp) => sp.personType === "employee" && sp.personId === emp.id).amount, 0);
    const tipDetails = myTips.map((t) => ({ id: t.id, car: t.car, date: t.date, totalAmount: t.amount, yourShare: t.split.find((sp) => sp.personType === "employee" && sp.personId === emp.id).amount, splitCount: t.split.length }));
    return {
      id: emp.id, name: emp.name, commissionRate: emp.commissionRate || 0, carsWorked, upsellRevenue: b.revenue, upsellCount: b.count, commission, upsells: b.items, individualUpsells: b.individual,
      walkInCommissionRate: emp.walkInCommissionRate || 0, walkInClosedCount, walkInArrivedPaidCount, walkInCommission, walkInRevenue, walkInDetails,
      payType: emp.payType || null, salaryPerPeriod: emp.salaryPerPeriod || 0, hourlyRate: emp.hourlyRate || 0, carCommissionRate: emp.carCommissionRate || 0, basePay,
      tipsTotal, tipDetails,
      totalPay: commission + walkInCommission + basePay.amount + tipsTotal,
    };
  });
  const managers = db.managers.map((mgr) => {
    const b = personBreakdown("managerId", mgr.id);
    const carsWorked = sales.filter((s) => (s.managerHelperIds || []).includes(mgr.id)).length;      // cars the manager worked hands-on, counted like a tech's
    const commission = mgr.commissionRate ? b.revenue * (mgr.commissionRate / 100) : 0;
    const myWalkIns = sales.filter((s) => s.walkInClosedByType === "manager" && s.walkInClosedById === mgr.id);
    const walkInClosedCount = myWalkIns.length;
    const walkInArrivedPaidCount = myWalkIns.filter((s) => s.status === "arrived" && s.paid).length;
  const walkInRevenue = myWalkIns.filter((s) => s.status === "arrived" && s.paid).reduce((a, s) => a + (parseFloat(s.basePrice) || 0), 0);
    const walkInCommission = myWalkIns.reduce((a, s) => a + walkInCommissionForSale(mgr, s), 0);
    const walkInDetails = myWalkIns.map((s) => ({
      id: s.id, car: s.car, customerName: s.customerName, date: s.date, basePrice: parseFloat(s.basePrice) || 0,
      status: s.status || "pending", paid: !!s.paid, commissionAmount: walkInCommissionForSale(mgr, s),
    }));
    const myAttendance = db.attendance.filter((a) => a.personType === "manager" && a.personId === mgr.id && a.date >= start.slice(0, 10) && a.date <= endDateStringFor(end));
    const basePay = calculateBasePay(mgr, myAttendance, sales);
    const myTips = db.tips.filter((t) => inRange(t.date, start, end) && t.split.some((sp) => sp.personType === "manager" && sp.personId === mgr.id));
    const tipsTotal = myTips.reduce((a, t) => a + t.split.find((sp) => sp.personType === "manager" && sp.personId === mgr.id).amount, 0);
    const tipDetails = myTips.map((t) => ({ id: t.id, car: t.car, date: t.date, totalAmount: t.amount, yourShare: t.split.find((sp) => sp.personType === "manager" && sp.personId === mgr.id).amount, splitCount: t.split.length }));
    return {
      id: mgr.id, name: mgr.name, commissionRate: mgr.commissionRate || 0, carsWorked, upsellRevenue: b.revenue, upsellCount: b.count, commission, upsells: b.items, individualUpsells: b.individual,
      walkInCommissionRate: mgr.walkInCommissionRate || 0, walkInClosedCount, walkInArrivedPaidCount, walkInCommission, walkInRevenue, walkInDetails,
      payType: mgr.payType || null, salaryPerPeriod: mgr.salaryPerPeriod || 0, hourlyRate: mgr.hourlyRate || 0, carCommissionRate: mgr.carCommissionRate || 0, basePay,
      tipsTotal, tipDetails,
      totalPay: commission + walkInCommission + basePay.amount + tipsTotal,
    };
  });
  // Sales reps are a different pay structure entirely — commission on the base sale, only
  // when the manager marked it arrived. Not tied to upsells at all.
  const salesReps = db.salesReps.map((rep) => {
    const mine = sales.filter((s) => s.salesRepId === rep.id && !redoFree(s));
    const showed = mine.filter((s) => s.status === "arrived");
    const noShow = mine.filter((s) => s.status === "no_show");
    const resolved = showed.length + noShow.length; // excludes still-pending future bookings
    const noShowRate = resolved > 0 ? (noShow.length / resolved) * 100 : 0;
    const showedValue = showed.reduce((a, s) => a + (parseFloat(s.basePrice) || 0), 0);
    let commission = 0, duringHoursCount = 0, afterHoursCount = 0;
    const duplicateWarnings = [];
    showed.forEach((s) => {
      const c = salesRepCommissionForSale(rep, s);
      commission += c.amount;
      if (c.duringHours) duringHoursCount += 1; else afterHoursCount += 1;
      if (duplicateSaleIds.has(s.id)) duplicateWarnings.push({ id: s.id, car: s.car, date: s.date, basePrice: s.basePrice, commissionAmount: c.amount });
    });
    // Individual arrived/no-show details - lets Payroll show a real drill-down instead of
    // just the aggregate counts, so you can see exactly which cars are behind each number.
    const arrivedDetails = showed.map((s) => ({ id: s.id, car: s.car, customerName: s.customerName, date: s.date, basePrice: parseFloat(s.basePrice) || 0, commissionAmount: salesRepCommissionForSale(rep, s).amount }));
    const noShowDetails = noShow.map((s) => ({ id: s.id, car: s.car, customerName: s.customerName, date: s.date, basePrice: parseFloat(s.basePrice) || 0 }));
    return { id: rep.id, name: rep.name, commissionRate: rep.commissionRate || 0, afterHoursCommissionRate: rep.afterHoursCommissionRate || 0, totalBooked: mine.length, showedCount: showed.length, showedValue, duringHoursCount, afterHoursCount, commission, noShowCount: noShow.length, noShowRate, duplicateWarnings, arrivedDetails, noShowDetails };
  });

  return { shopTotalUpsellRevenue, employees, managers, salesReps };
}
app.get("/api/owner/payroll", requireOwner, (req, res) => res.json(buildPayroll(loadDB(), req.query)));

// =====================================================================================================================================
// PAYROLL RUNS for techs and managers (sales reps are not part of this and are left exactly as they were).
// One schedule (see payschedule.js), one button. "Run payroll" works out everyone for a period using the SAME calculation the Payroll
// screen shows, saves a frozen register of what was calculated, and the screen moves on to the next period. Periods are run in order.
// Nothing runs by itself: a day nobody marked pays $0, so a person looks at the checklist and presses the button.
// =====================================================================================================================================
const paySchedule = require("./payschedule");
function trackerToday() { return process.env.TRACKER_TODAY || EASTERN_DAY_FMT.format(new Date()); } // the override exists only so tests can set the date
const payRound = (n) => Math.round((Number(n) || 0) * 100) / 100;
const payRuns = (db) => (db.payrollRuns = db.payrollRuns || []);
const payAdjustments = (db) => (db.payrollAdjustments = db.payrollAdjustments || []);
const payKey = (type, id) => `${type}:${id}`;
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const payShortDate = (ymd) => `${MONTHS_SHORT[Number(ymd.slice(5, 7)) - 1]} ${Number(ymd.slice(8, 10))}`;
const payPlural = (n, one, many) => `${n} ${n === 1 ? one : many || one + "s"}`;

// Every tech and manager's pay for a period: exactly what the Payroll screen shows, split into the pieces a payroll provider asks for.
// One person's days in a pay period, for the payroll tracker's "Days worked" drop-down: each work day with present / half day / missed / not marked (or coming up, for days that have not happened yet), the times if a different
// shift was entered, and for a manager on an extra car commission the cars that earned it. Read-only.
// "What's in this number", one person: every piece of their pay as its own line (what it is, how it was worked out, and the individual items behind it), built so the lines add up EXACTLY to their total.
function payBreakdown(p) {
  const bp = p.basePay || {}, ex = bp.extraCar || null, plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + "s"}`, m2 = (n) => "$" + money2(n), lines = [];
  const baseOnly = payRound((bp.amount || 0) - (ex ? ex.amount : 0));
  if (p.payType === "salary") lines.push({ key: "base", label: "Salary", amount: baseOnly, how: `${m2(p.salaryPerPeriod)} a pay period = ${m2(bp.dailyRate)} a day. ${bp.daysPresent || 0} worked${bp.daysHalf ? `, ${plural(bp.daysHalf, "half day")} (half pay)` : ""}${bp.daysAbsent ? `, ${bp.daysAbsent} missed (no pay)` : ""}.` });
  else if (p.payType === "hourly") lines.push({ key: "base", label: "Hourly pay", amount: baseOnly, how: `${m2(p.hourlyRate)} an hour: ${Math.round((bp.hoursCounted || 0) * 100) / 100} hours over ${plural((bp.daysPresent || 0) + (bp.daysHalf || 0), "day")}${bp.daysHalf ? " (a half day counts as half a full day)" : ""}.` });
  else if (p.payType === "commission") lines.push({ key: "base", label: "Per-car commission", amount: baseOnly, how: `${p.carCommissionRate || 0}% of each car's TOTAL price (the base price plus any upsells), split with anyone else who worked it: ${plural((bp.carDetails || []).length, "car")}.`, items: (bp.carDetails || []).map((c) => ({ text: `${String(c.car || "").slice(0, 44)} \u00B7 ${m2(c.total != null ? c.total : c.basePrice)}${c.upsellTotal > 0 ? ` (${m2(c.basePrice)} + ${m2(c.upsellTotal)} upsell)` : ""}${c.splitCount > 1 ? ` split ${c.splitCount} ways` : ""}`, amount: c.yourShare })) });
  else lines.push({ key: "base", label: "Base pay", amount: baseOnly, how: "No pay type is set up for this person." });
  if (ex) lines.push({ key: "sunday", label: "Sunday cars", amount: ex.amount, how: `${ex.rate}% of the price of ${plural(ex.cars.length, "car")} worked on ${ex.days.map((d) => ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][d]).join("/")} (only cars that arrived and were paid).`, items: ex.cars.map((c) => ({ text: `${String(c.date).slice(0, 10)} \u00B7 ${String(c.car || "").slice(0, 38)} \u00B7 ${m2(c.basePrice)}`, amount: c.commission })) });
  if (payRound(p.commission) !== 0) lines.push({ key: "upsell", label: "Upsell commission", amount: payRound(p.commission), how: `${p.commissionRate}% of ${m2(p.upsellRevenue)} in upsells (${plural(p.upsellCount || 0, "upsell")}).`, items: (p.upsells || []).map((u) => ({ text: `${u.name} \u00D7 ${u.count} \u00B7 ${m2(u.revenue)} sold`, amount: payRound(u.revenue * (p.commissionRate || 0) / 100) })) });
  if (payRound(p.walkInCommission) !== 0) lines.push({ key: "walkin", label: "Walk-in commission", amount: payRound(p.walkInCommission), how: `${p.walkInCommissionRate}% on walk-ins they closed: ${p.walkInArrivedPaidCount || 0} arrived and paid (of ${p.walkInClosedCount || 0} closed), ${m2(p.walkInRevenue)}.`, items: (p.walkInDetails || []).map((w) => ({ text: `${String(w.car || "").slice(0, 40)} \u00B7 ${w.status}${w.paid ? "" : " \u00B7 not paid yet"}`, amount: payRound(w.commissionAmount) })) });
  if (payRound(p.tipsTotal) !== 0) lines.push({ key: "tips", label: "Tips", amount: payRound(p.tipsTotal), how: `${plural((p.tipDetails || []).length, "tip")}, split evenly with the others on each car.`, items: (p.tipDetails || []).map((t) => ({ text: `${String(t.car || "").slice(0, 40)} \u00B7 ${m2(t.totalAmount)} split ${t.splitCount} ways`, amount: payRound(t.yourShare) })) });
  const sub = payRound(p.totalPay), got = payRound(lines.reduce((t, l) => t + l.amount, 0)), off = payRound(sub - got);
  if (off !== 0 && Math.abs(off) < 0.05) lines[0].amount = payRound(lines[0].amount + off);          // a stray cent of rounding lands on the first line, so the pieces always add up to the total
  return { lines };
}
function personDetail(db, period, type, p) {
  const today = trackerToday(), recs = db.attendance.filter((a) => a.personType === type && a.personId === p.id && a.date >= period.start && a.date <= period.end), by = new Map(recs.map((a) => [a.date, a]));
  const days = [], counts = { present: 0, half: 0, absent: 0, unmarked: 0, upcoming: 0 };
  for (let d = period.start; d <= period.end; d = paySchedule.add(d, 1)) {
    const rec = by.get(d), sunday = paySchedule.dow(d) === 0;
    if (sunday && !(rec && rec.status)) continue;                          // the shop is closed Sundays: not a work day unless someone was marked on it
    const st = rec && rec.status === "present" ? "present" : rec && rec.status === "half_day" ? "half" : rec && rec.status === "absent" ? "absent" : d > today ? "upcoming" : d === today ? "today" : "unmarked";
    counts[st === "today" ? "upcoming" : st]++;
    days.push({ date: d, dow: paySchedule.dow(d), status: st, start: rec ? rec.startTime || "" : "", end: rec ? rec.endTime || "" : "" });
  }
  const ex = p.basePay && p.basePay.extraCar, uses = p.payType === "salary" || p.payType === "hourly";
  if (!uses && !recs.some((a) => a.status)) { days.length = 0; Object.keys(counts).forEach((k) => { counts[k] = 0; }); }     // someone paid per car whose attendance nobody records: nothing to list, not seven "not marked" days
  return { breakdown: payBreakdown(p), workDays: days.length, counts, days, usesAttendance: p.payType === "salary" || p.payType === "hourly", sunday: ex ? { rate: ex.rate, amount: ex.amount, cars: ex.cars.map((c) => ({ date: c.date, car: c.car, basePrice: c.basePrice, commission: c.commission })) } : null };
}
function teamPayrollLines(db, period, opts) {
  const data = buildPayroll(db, { period: "custom", startDate: period.start, endDate: period.end });
  const line = (type, p) => {
    const upsell = payRound(p.commission), walkIn = payRound(p.walkInCommission), tips = payRound(p.tipsTotal);
    const subtotal = payRound(p.totalPay);                     // the same total the Payroll screen shows for this person
    const base = payRound(subtotal - upsell - walkIn - tips);   // a stray cent of rounding lands here, so the pieces always add up to the total
    return { key: payKey(type, p.id), personType: type, personId: p.id, name: p.name, payType: p.payType || null, base, upsellCommission: upsell, walkInCommission: walkIn, tips, subtotal,
      daysPresent: p.basePay.daysPresent || 0, daysHalf: p.basePay.daysHalf || 0, daysAbsent: p.basePay.daysAbsent || 0, hours: payRound(p.basePay.hoursCounted || 0),
      ...(opts && opts.detail ? { detail: personDetail(db, period, type, p) } : {}) };
  };
  return [...data.employees.map((e) => line("employee", e)), ...data.managers.map((m) => line("manager", m))];
}

// What to look at before pressing the button.
function payrollPreview(db, period) {
  const warnings = [];
  const days = [];
  for (let d = period.start; d <= period.end; d = paySchedule.add(d, 1)) if (paySchedule.dow(d) !== 0) days.push(d);   // closed Sundays
  const people = [...db.employees.map((p) => ({ type: "employee", p })), ...db.managers.map((p) => ({ type: "manager", p }))].filter((x) => x.p.payType === "salary" || x.p.payType === "hourly");
  const gaps = [], todayYmd = trackerToday();
  people.forEach(({ type, p }) => {
    const have = new Set(db.attendance.filter((a) => a.personType === type && a.personId === p.id && a.status).map((a) => a.date));
    const missing = days.filter((d) => d < todayYmd && !have.has(d));                // only days that have already happened: a day not yet worked is not missing
    if (missing.length) gaps.push({ name: p.name, days: missing });
  });
  if (gaps.length) {
    const total = gaps.reduce((a, g) => a + g.days.length, 0);
    warnings.push({ code: "attendance", count: total, text: `${payPlural(total, "work day")} with no attendance marked (${payPlural(gaps.length, "person", "people")}). A day nobody marked pays $0.`, items: gaps.slice(0, 12).map((g) => `${g.name}: ${g.days.slice(0, 8).map(payShortDate).join(", ")}${g.days.length > 8 ? "…" : ""}`) });
  }
  const range = dateRangeFor({ period: "custom", startDate: period.start, endDate: period.end });
  const jobs = revenueEligible(db.sales.filter((s) => inRange(s.date, range.start, range.end)), db);
  const jobLine = (s) => `${s.car} (${String(s.date).slice(0, 10)})`;
  const unpaid = jobs.filter((s) => s.status === "arrived" && !s.paid && !redoFree(s));
  if (unpaid.length) warnings.push({ code: "unpaid", count: unpaid.length, text: `${payPlural(unpaid.length, "job")} dated in this period arrived but ${unpaid.length === 1 ? "isn't" : "aren't"} marked paid. Commissions only count paid jobs.`, items: unpaid.slice(0, 8).map(jobLine) });
  // A manager on an extra car commission (Sundays) is only paid for the cars HE IS MARKED ON. A paid car on one of those days with NOBODY marked on it would pay him $0 without a word, so say so.
  const xm = db.managers.filter((m) => (parseFloat(m.extraCarRate) || 0) > 0 && Array.isArray(m.extraCarDays) && m.extraCarDays.length && m.payType !== "commission");
  if (xm.length) {
    const xdays = new Set(xm.flatMap((m) => m.extraCarDays)), dayName = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], wd = (iso) => new Date(EASTERN_DAY_FMT.format(new Date(iso)) + "T12:00:00Z").getUTCDay();
    const orphan = jobs.filter((s) => s.status === "arrived" && s.paid && !redoFree(s) && s.date && xdays.has(wd(s.date)) && !(s.managerHelperIds || []).length && !(saleEmployeeIds(s) || []).length);
    if (orphan.length) {
      const who = xm.map((m) => m.name).join(" or "), many = orphan.length > 1, owed = xm.length === 1 ? ` That is up to $${money2(orphan.reduce((a, s) => a + (parseFloat(s.basePrice) || 0) * xm[0].extraCarRate / 100, 0))} more for ${xm[0].name}.` : "";
      warnings.push({ code: "sundaycars", count: orphan.length, text: `${payPlural(orphan.length, "paid car")} on ${[...xdays].sort().map((d) => dayName[d]).join("/")} ${many ? "have" : "has"} nobody marked as having worked ${many ? "them" : "it"}. If ${who} worked ${many ? "them" : "it"}, mark ${xm.length === 1 ? "him" : "them"} on the job or ${xm.length === 1 ? "he" : "they"} won't be paid the extra car commission.${owed}`, items: orphan.slice(0, 8).map(jobLine) });
    }
  }
  const unmarked = jobs.filter((s) => !s.status || s.status === "pending" || s.status === "unconfirmed");
  if (unmarked.length) warnings.push({ code: "unmarked", count: unmarked.length, text: `${payPlural(unmarked.length, "job")} dated in this period ${unmarked.length === 1 ? "was" : "were"} never marked arrived or no-show.`, items: unmarked.slice(0, 8).map(jobLine) });
  const messy = jobs.filter((s) => !redoFree(s) && (!s.basePrice || !s.baseService || (!s.salesRepId && !s.isWalkIn && !s.isOnlineBooking)));
  if (messy.length) warnings.push({ code: "cleanup", count: messy.length, text: `${payPlural(messy.length, "job")} ${messy.length === 1 ? "is" : "are"} missing a price, service or sales rep (see Cleanup).`, items: messy.slice(0, 8).map(jobLine) });
  // Corrections made to an EARLIER check after it was run that nobody has put on a check yet: say so now, so an underpayment isn't forgotten.
  payRuns(db).filter((r) => !r.skipped && r.end < period.start && correctionsWatched(r)).sort((x, y) => (x.start < y.start ? -1 : 1)).forEach((r) => {
    const d = payrollDiff(db, r);
    if (d.under.length) warnings.push({ code: "corrections", count: d.under.length, text: `${payShortDate(r.start)} - ${payShortDate(r.end)} payroll has ${payPlural(d.under.length, "correction")} since it was run that no check has picked up yet. Open that period: press "Re-run this payroll" if its checks have not gone out yet, or "Add the underpayments to the next check" if they have.`, items: d.under.map((x) => `${x.name}: +$${x.delta.toFixed(2)}`), periodId: r.periodId, periodStart: r.start, periodEnd: r.end });
  });
  return { warnings, workDays: days.length };
}

function payrollStatus(db, period) {
  const runs = payRuns(db), today = trackerToday();
  const run = runs.find((r) => r.periodId === period.id) || null;
  const over = period.end < today;
  const blockedBy = paySchedule.isRunnableKind(period)
    ? paySchedule.periods().find((p) => paySchedule.isRunnableKind(p) && p.start < period.start && !runs.some((r) => r.periodId === p.id)) || null
    : null;
  return { run, over, blockedBy, runnable: paySchedule.isRunnableKind(period) && !run && over && !blockedBy };
}

// After a period has been run, things can still change (attendance corrected, a job marked paid late, a tip added). This is what is
// different now compared with what was calculated, per person. Anything already carried forward to a later check is not counted again.
// Corrections to an EARLIER payroll (its numbers changed after it was run) are only watched for pay periods that started on or after Nov 5, 2026 (PAYROLL_CORRECTIONS_FROM changes that). Before that, pay rules changed after those checks
// had gone out (commission on the total, the half-day rule...), so recalculating an old run with today's rules flagged people as "underpaid" for checks that were right when they were paid. An old period is still fully there on its own
// screen (its own corrections, Re-run, carry forward); it just no longer raises warnings or proposals on a newer period.
const PAY_CORRECTIONS_FROM = process.env.PAYROLL_CORRECTIONS_FROM || "2026-11-05";
const correctionsWatched = (run) => run.start >= PAY_CORRECTIONS_FROM;
function payrollDiff(db, run) {
  if (run.skipped) return { under: [], over: [] };
  const period = paySchedule.periodByRange(run.start, run.end);
  const live = new Map(teamPayrollLines(db, period).map((l) => [l.key, l]));
  const exists = new Set([...db.employees.map((e) => payKey("employee", e.id)), ...db.managers.map((m) => payKey("manager", m.id))]);
  const snap = new Map(run.lines.map((l) => [l.key, l]));
  const out = { under: [], over: [] };
  new Set([...snap.keys(), ...live.keys()]).forEach((k) => {
    if (!exists.has(k)) return;                                   // someone removed since: nothing to pay or flag
    const l = live.get(k), sn = snap.get(k), ref = l || sn;
    const delta = payRound((l ? l.subtotal : 0) - (sn ? sn.subtotal : 0) - ((run.carried && run.carried[k]) || 0));
    if (Math.abs(delta) < 0.01) return;
    (delta > 0 ? out.under : out.over).push({ key: k, personType: ref.personType, personId: ref.personId, name: ref.name, calculated: sn ? sn.subtotal : 0, now: l ? l.subtotal : 0, delta });
  });
  return out;
}

app.get("/api/owner/pay-schedule", requireOwner, (req, res) => {
  const db = loadDB(), today = trackerToday(), runs = payRuns(db);
  const periods = paySchedule.periods().map((p) => { const r = runs.find((x) => x.periodId === p.id); return { ...p, closedRunId: r ? r.id : null, skipped: !!(r && r.skipped) }; });
  const inside = periods.findIndex((p) => p.start <= today && today <= p.end);
  const first = periods.findIndex((p) => paySchedule.isRunnableKind(p) && !p.closedRunId);
  res.json({ today, periods, containingIndex: inside >= 0 ? inside : periods.findIndex((p) => p.start > today), runnableIndex: first >= 0 && periods[first].end < today ? first : -1 });
});

// The pay schedule every screen's "Pay period" button follows (the same one Payroll and Attendance use). Any signed-in person may read the period dates; nothing here says anything
// about payroll runs, submit days or pay days.
app.get("/api/pay-schedule", requireAnyStaff, (req, res) => {
  const today = trackerToday(), periods = paySchedule.periods().map((p) => ({ id: p.id, start: p.start, end: p.end, kind: p.kind, name: p.name }));
  const inside = periods.findIndex((p) => p.start <= today && today <= p.end);
  res.json({ today, periods, containingIndex: inside >= 0 ? inside : periods.findIndex((p) => p.start > today) });
});

app.get("/api/owner/payroll-run-status", requireOwner, (req, res) => {
  const db = loadDB();
  const period = paySchedule.periodByRange(req.query.start, req.query.end);
  if (!period || !paySchedule.isRunnableKind(period)) return res.json({ period: null });
  const st = payrollStatus(db, period);
  const pending = payAdjustments(db).filter((a) => !a.appliedRunId);
  const body = {
    period, today: trackerToday(), over: st.over, runnable: st.runnable,
    blockedBy: st.blockedBy ? { id: st.blockedBy.id, start: st.blockedBy.start, end: st.blockedBy.end, name: st.blockedBy.name } : null,
    run: st.run, pending,
  };
  if (!st.run) {
    body.preview = payrollPreview(db, period);
    const firstRunnable = paySchedule.periods().find(paySchedule.isRunnableKind);
    if (firstRunnable && firstRunnable.id === period.id) body.trueUp = paySchedule.FIRST_TRUE_UP;
  } else if (!st.run.skipped) { body.diff = payrollDiff(db, st.run); body.afterPayday = !!st.run.paid && trackerToday() > st.run.paid; }
  res.json(body);
});

// Running a pay period. ONE function, used by the owner's Run payroll button in the shop and by the payroll tracker's 'Run payroll for every shop', so they can never behave differently.
function runPayrollCore(db, start, end, confirmWarnings, closedBy, approvedCarry) {
  const period = paySchedule.periodByRange(start, end);
  if (!period || !paySchedule.isRunnableKind(period)) return { status: 400, json: { error: "That isn't one of the pay periods on the schedule." } };
  const st = payrollStatus(db, period);
  if (st.run) return { status: 409, json: { error: `Payroll for ${payShortDate(period.start)} - ${payShortDate(period.end)} was already run.` } };
  if (!st.over) return { status: 400, json: { error: `This pay period isn't over yet. It ends ${payShortDate(period.end)}, so it can be run from ${payShortDate(paySchedule.add(period.end, 1))}.` } };
  if (st.blockedBy) return { status: 400, json: { error: `Run ${payShortDate(st.blockedBy.start)} - ${payShortDate(st.blockedBy.end)} first. Pay periods are run in order.` } };
  const preview = payrollPreview(db, period);
  if (preview.warnings.length > 0 && !confirmWarnings) return { status: 409, json: { needsConfirm: true, error: "There are things to check before running this payroll.", warnings: preview.warnings } };
  // Corrections to the LAST payroll are only added when the owner approved them (approvedCarry: the ids shown in the review). Nothing is ever added on its own, and overpayments are never taken back.
  const carriedNow = [];
  if (approvedCarry && approvedCarry.length) {
    const plan = carryPlan(db, period), have = new Set(plan.under.map((x) => x.id));
    if (approvedCarry.some((id) => !have.has(id))) return { status: 409, json: { changed: true, error: "A correction you approved is no longer waiting (it changed, or was already added). Nothing was run. Review it again." } };
    payRuns(db).filter((r) => !r.skipped && r.end < period.start).forEach((r) => { const keep = payrollDiff(db, r).under.filter((x) => approvedCarry.includes(`${r.id}:${x.key}`)); if (keep.length) carriedNow.push(...carryForwardRun(db, r, { under: keep, over: [] }, closedBy)); });
  };

  const lines = teamPayrollLines(db, period).map((l) => ({ ...l, adjustments: [], adjustmentsTotal: 0, total: l.subtotal }));
  const byKey = new Map(lines.map((l) => [l.key, l]));
  const applied = [];
  payAdjustments(db).filter((a) => !a.appliedRunId).forEach((a) => {
    const k = payKey(a.personType, a.personId);
    let l = byKey.get(k);
    if (!l) { l = { key: k, personType: a.personType, personId: a.personId, name: a.personName, payType: null, base: 0, upsellCommission: 0, walkInCommission: 0, tips: 0, subtotal: 0, daysPresent: 0, daysHalf: 0, daysAbsent: 0, hours: 0, adjustments: [], adjustmentsTotal: 0, total: 0 }; lines.push(l); byKey.set(k, l); }
    l.adjustments.push({ id: a.id, note: a.note, amount: a.amount, source: a.source });
    l.adjustmentsTotal = payRound(l.adjustmentsTotal + a.amount);
    l.total = payRound(l.subtotal + l.adjustmentsTotal);
    applied.push(a);
  });
  const kept = lines.filter((l) => l.subtotal !== 0 || l.adjustments.length > 0 || l.payType);
  const sum = (f) => payRound(kept.reduce((a, l) => a + f(l), 0));
  const run = {
    id: newId(), periodId: period.id, start: period.start, end: period.end, name: period.name, kind: period.kind, workDays: period.workDays,
    submit: period.submit, paid: period.paid, ...(period.note ? { note: period.note } : {}),
    closedAt: new Date().toISOString(), closedBy, ranWithWarnings: preview.warnings.map((w) => w.code),
    lines: kept, ...(carriedNow.length ? { carriedFromEarlier: carriedNow.map((a) => ({ name: a.personName, amount: a.amount, note: a.note })) } : {}),
    totals: { base: sum((l) => l.base), upsellCommission: sum((l) => l.upsellCommission), walkInCommission: sum((l) => l.walkInCommission), tips: sum((l) => l.tips), adjustments: sum((l) => l.adjustmentsTotal), total: sum((l) => l.total) },
    carried: {},
  };
  applied.forEach((a) => { a.appliedRunId = run.id; });
  payRuns(db).unshift(run);
  saveDB(db);
  return { status: 200, json: run };
}

app.post("/api/owner/payroll-run", requireOwner, (req, res) => {
  const db = loadDB(), { start, end, confirmWarnings } = req.body || {};
  const out = runPayrollCore(db, start, end, confirmWarnings, "Owner");
  res.status(out.status).json(out.json);
});

// ---- Run payroll from the payroll tracker (secret-gated, like the other cross-location routes). It asks the shop what it would run, and runs through the SAME function as the owner's button. ----
// The preview carries a fingerprint of everything that matters (the period, the state, every person's pay, the pending adjustments, the notices). A run is refused unless the fingerprint it was reviewed with still matches, so a
// number or a notice that changed after you looked can never be run unseen.
function runPreviewFor(db, period) {
  const st = payrollStatus(db, period), pending = payAdjustments(db).filter((a) => !a.appliedRunId), lines = teamPayrollLines(db, period).filter((l) => l.subtotal !== 0 || l.payType);
  const plan = st.run ? { under: [], over: [] } : carryPlan(db, period), carryAmt = payRound(plan.under.reduce((t, x) => t + x.amount, 0));
  const adj = payRound(pending.reduce((t, a) => t + a.amount, 0)), total = payRound(lines.reduce((t, l) => t + l.subtotal, 0) + adj);
  const warnings = st.run ? [] : payrollPreview(db, period).warnings.filter((w) => w.code !== "corrections").map((w) => ({ code: w.code, count: w.count, text: w.text, items: (w.items || []).slice(0, 12) }));
  const state = st.run ? (st.run.skipped ? "skipped" : "run") : "open";
  const fingerprint = require("crypto").createHash("sha1").update(JSON.stringify({ id: period.id, state, over: st.over, runnable: st.runnable, blocked: st.blockedBy ? st.blockedBy.id : null, adj, pending: pending.length, lines: lines.map((l) => [l.key, l.subtotal]), carry: plan.under.map((x) => [x.key, x.amount, x.runId]), warnings: warnings.map((w) => [w.code, w.count]) })).digest("hex");
  return { location: SHOP_LOCATION_LABEL, today: trackerToday(), period: { id: period.id, start: period.start, end: period.end, name: period.name, kind: period.kind }, state, over: st.over, runnable: st.runnable,
    blockedBy: st.blockedBy ? { id: st.blockedBy.id, start: st.blockedBy.start, end: st.blockedBy.end, name: st.blockedBy.name } : null,
    run: st.run ? { closedAt: st.run.closedAt, closedBy: st.run.closedBy, skipped: !!st.run.skipped, total: st.run.totals ? st.run.totals.total : 0 } : null,
    people: lines.length, total, pendingAdjustments: { count: pending.length, amount: adj }, warnings, fingerprint,
    carry: { count: plan.under.length, amount: carryAmt, from: plan.last ? `${payShortDate(plan.last.start)} - ${payShortDate(plan.last.end)}` : null, items: plan.under.map((x) => ({ id: x.id, name: x.name, amount: x.amount, from: x.from })) }, older: plan.older,
    overpaid: { count: plan.over.length, items: plan.over.slice(0, 20).map((x) => ({ name: x.name, amount: x.amount, from: x.from })) } };
}
app.get("/api/cross-location/payroll-run-preview", (req, res) => {
  if (!crossSecretOk(req)) return res.status(401).json({ error: "Bad secret." }); res.set("Cache-Control", "no-store");
  const period = paySchedule.periods().find((p) => p.id === String(req.query.periodId || ""));
  if (!period || !paySchedule.isRunnableKind(period)) return res.status(400).json({ error: "That isn't one of the pay periods on the schedule." });
  res.json(runPreviewFor(loadDB(), period));
});
app.post("/api/cross-location/payroll-run", (req, res) => {
  if (!crossSecretOk(req)) return res.status(401).json({ error: "Bad secret." });
  const db = loadDB(), b = req.body || {}, period = paySchedule.periods().find((p) => p.id === String(b.periodId || ""));
  if (!period || !paySchedule.isRunnableKind(period)) return res.status(400).json({ error: "That isn't one of the pay periods on the schedule." });
  const now = runPreviewFor(db, period);
  if (!b.fingerprint || b.fingerprint !== now.fingerprint) return res.status(409).json({ changed: true, error: `Something at ${SHOP_LOCATION_LABEL} changed since you reviewed it (a person's pay, a notice, or the payroll's status). Nothing was run. Review it again.` });
  const approved = Array.isArray(b.approvedCarry) ? b.approvedCarry.map(String) : [];
  const out = runPayrollCore(db, period.start, period.end, true, "Owner (payroll tracker)", approved);
  if (out.status !== 200) return res.status(out.status).json({ error: out.json.error || "Couldn't run it.", ...(out.json.changed ? { changed: true } : {}), ...(out.json.warnings ? { warnings: out.json.warnings } : {}) });
  const run = out.json; res.json({ ok: true, location: SHOP_LOCATION_LABEL, runId: run.id, closedAt: run.closedAt, people: run.lines.length, total: run.totals.total, ranWithWarnings: run.ranWithWarnings, carried: run.carriedFromEarlier || [] });
});

// "We paid this period another way, outside the tracker": lets the next one be run (periods go in order) without making up numbers.
app.post("/api/owner/payroll-run/skip", requireOwner, (req, res) => {
  const db = loadDB();
  const { start, end } = req.body || {};
  const period = paySchedule.periodByRange(start, end);
  if (!period || !paySchedule.isRunnableKind(period)) return res.status(400).json({ error: "That isn't one of the pay periods on the schedule." });
  const st = payrollStatus(db, period);
  if (st.run) return res.status(409).json({ error: "That period was already run." });
  if (!st.over) return res.status(400).json({ error: "That pay period isn't over yet." });
  if (st.blockedBy) return res.status(400).json({ error: `Deal with ${payShortDate(st.blockedBy.start)} - ${payShortDate(st.blockedBy.end)} first. Pay periods go in order.` });
  const run = { id: newId(), periodId: period.id, start: period.start, end: period.end, name: period.name, kind: period.kind, workDays: period.workDays, submit: period.submit, paid: period.paid, closedAt: new Date().toISOString(), closedBy: "Owner", skipped: true, lines: [], totals: { base: 0, upsellCommission: 0, walkInCommission: 0, tips: 0, adjustments: 0, total: 0 }, carried: {} };
  payRuns(db).unshift(run);
  saveDB(db);
  res.json(run);
});

// A BRAND-NEW shop has no payroll history, so every earlier pay period would otherwise have to be marked "paid another way" one at a time before its first real one could be run, and until then
// "Run payroll for every shop" is blocked for ALL shops. This lists where a new shop can start (the period that just ended, or the current one) and marks everything before it done in one go.
// It only works on a shop that has never run real payroll, only touches periods that are already over, and makes exactly the records the single "paid another way" button makes.
function newShopOptions(db) {
  const runs = payRuns(db), today = trackerToday();
  if (runs.some((r) => !r.skipped || r.note === "Before this shop started")) return { eligible: false, options: [] };      // real payroll has been run, or the one-tap start was already used: it is a one-time setup, so it can never be tapped by accident later
  const open = paySchedule.periods().filter((p) => paySchedule.isRunnableKind(p) && !runs.some((r) => r.periodId === p.id)), over = open.filter((p) => p.end < today);
  if (!over.length) return { eligible: false, options: [] };
  const cands = [over[over.length - 1], paySchedule.periodContaining(today)].filter((p, i, a) => p && paySchedule.isRunnableKind(p) && a.findIndex((q) => q.id === p.id) === i);
  const options = cands.map((p) => ({ start: p.start, end: p.end, name: p.name, skipCount: over.filter((o) => o.end < p.start).length })).filter((o) => o.skipCount > 0);
  return { eligible: options.length > 0, options };
}
app.get("/api/owner/payroll-new-shop", requireOwner, (req, res) => res.json(newShopOptions(loadDB())));
app.post("/api/owner/payroll-run/skip-before", requireOwner, (req, res) => {
  const db = loadDB(), before = (req.body || {}).start, info = newShopOptions(db);
  if (!info.eligible) return res.status(409).json({ error: "This shop has already started its payroll, so earlier periods can't be skipped in one go." });
  const pick = info.options.find((o) => o.start === before);
  if (!pick) return res.status(400).json({ error: "Pick one of the pay periods offered." });
  const runs = payRuns(db), today = trackerToday(), todo = paySchedule.periods().filter((p) => paySchedule.isRunnableKind(p) && p.end < pick.start && p.end < today && !runs.some((r) => r.periodId === p.id));
  todo.forEach((period) => runs.unshift({ id: newId(), periodId: period.id, start: period.start, end: period.end, name: period.name, kind: period.kind, workDays: period.workDays, submit: period.submit, paid: period.paid, closedAt: new Date().toISOString(), closedBy: "Owner", skipped: true, note: "Before this shop started", lines: [], totals: { base: 0, upsellCommission: 0, walkInCommission: 0, tips: 0, adjustments: 0, total: 0 }, carried: {} }));
  saveDB(db);
  res.json({ ok: true, skipped: todo.length, startsWith: { start: pick.start, end: pick.end } });
});
// Turns what an earlier run UNDERPAID into adjustments waiting for the next check, and remembers (run.carried) how much was carried so it can never be carried or paid twice.
function carryForwardRun(db, run, diff, who) {
  run.carried = run.carried || {};
  return diff.under.map((d) => {
    run.carried[d.key] = payRound((run.carried[d.key] || 0) + d.delta);
    const adj = { id: newId(), personType: d.personType, personId: d.personId, personName: d.name, amount: d.delta, note: `Change since ${payShortDate(run.start)} - ${payShortDate(run.end)} payroll was run`, source: "carried", fromRunId: run.id, createdAt: new Date().toISOString(), createdBy: who, appliedRunId: null };
    payAdjustments(db).push(adj);
    return adj;
  });
}
// What the LAST payroll got wrong since it was run: people who were underpaid (PROPOSED, and added to the next payroll only if the owner approves each one) and people who look overpaid (only reported: pay is never
// taken back automatically). Read-only. A payroll that was skipped, or that is not before this period, is not looked at.
function carryPlan(db, period) {
  const earlier = payRuns(db).filter((r) => !r.skipped && r.end < period.start && correctionsWatched(r)).sort((a, b) => (a.start < b.start ? -1 : 1)), last = earlier[earlier.length - 1] || null, under = [], over = []; let older = 0;
  earlier.forEach((r) => {
    const d = payrollDiff(db, r), from = `${payShortDate(r.start)} - ${payShortDate(r.end)}`;
    if (r !== last) { older += d.under.length; return; }                                    // only the LAST pay period is proposed; older ones are only counted (they are never added unless you go to that period yourself)
    d.under.forEach((x) => under.push({ id: `${r.id}:${x.key}`, key: x.key, personType: x.personType, personId: x.personId, name: x.name, amount: x.delta, from, runId: r.id }));
    d.over.forEach((x) => over.push({ key: x.key, name: x.name, amount: x.delta, from, runId: r.id }));
  });
  return { under, over, older, last: last ? { id: last.id, start: last.start, end: last.end } : null };
}
// Anything that turned out UNDERPAID since a period was run goes on the next check as an adjustment. Anything that looks OVERPAID is only flagged:
// it is never deducted automatically (many states require written permission to deduct from pay).
app.post("/api/owner/payroll-run/:id/carry-forward", requireOwner, (req, res) => {
  const db = loadDB();
  const run = payRuns(db).find((r) => r.id === req.params.id);
  if (!run || run.skipped) return res.status(404).json({ error: "Payroll run not found." });
  const diff = payrollDiff(db, run);
  if (diff.under.length === 0) return res.status(400).json({ error: "Nobody is owed anything extra for this period right now." });
  const created = carryForwardRun(db, run, diff, "Owner");
  saveDB(db);
  res.json({ created, stillOver: diff.over });
});

// RE-RUN a payroll that has already been run, so the checks come out right after something was corrected (a job marked paid late, attendance fixed, a tip added).
// It rebuilds the saved register from today's numbers and keeps the adjustments that were on that check; the earlier version is kept in the run's history.
// Rules that keep anyone from being paid twice or having pay quietly taken back:
//  - if part of the change was already carried to a LATER check, it is refused (re-running would pay it twice);
//  - if it was carried but is still waiting for the next check, that carried amount is removed, because this check now includes it;
//  - adjustments added since stay on the NEXT check unless the owner asks for them to come onto this one;
//  - after the pay date the owner must confirm the checks for the period have not gone out;
//  - people who no longer exist keep the line that was recorded (they were already paid).
// "dryRun" only shows what would change. Nothing is deducted automatically either way: a lower total just means the check is smaller.
app.post("/api/owner/payroll-run/:id/rerun", requireOwner, (req, res) => {
  const db = loadDB(), { dryRun, confirmWarnings, checksNotOut, includePending } = req.body || {};
  const run = payRuns(db).find((r) => r.id === req.params.id);
  if (!run || run.skipped) return res.status(404).json({ error: "Payroll run not found." });
  const period = paySchedule.periodByRange(run.start, run.end);
  if (!period) return res.status(400).json({ error: "That isn't one of the pay periods on the schedule." });
  const adjAll = payAdjustments(db);
  const carriedAdj = adjAll.filter((a) => a.source === "carried" && a.fromRunId === run.id);
  const carriedUsed = carriedAdj.filter((a) => a.appliedRunId);
  if (carriedUsed.length) {
    const later = payRuns(db).find((r) => r.id === carriedUsed[0].appliedRunId);
    return res.status(409).json({ blocked: true, error: `Part of this period's change was already added to a later check${later ? ` (${payShortDate(later.start)} - ${payShortDate(later.end)})` : ""}. Re-running it would pay that part twice, so it can't be re-run.` });
  }
  const carriedPending = carriedAdj.filter((a) => !a.appliedRunId);
  const addNow = includePending ? adjAll.filter((a) => !a.appliedRunId && !carriedPending.includes(a)) : [];
  const afterPayday = !!run.paid && trackerToday() > run.paid;
  const exists = new Set([...db.employees.map((e) => payKey("employee", e.id)), ...db.managers.map((m) => payKey("manager", m.id))]);
  const lines = teamPayrollLines(db, period).map((l) => ({ ...l, adjustments: [], adjustmentsTotal: 0, total: l.subtotal }));
  const byKey = new Map(lines.map((l) => [l.key, l]));
  [...adjAll.filter((a) => a.appliedRunId === run.id), ...addNow].forEach((a) => {
    const k = payKey(a.personType, a.personId);
    let l = byKey.get(k);
    if (!l) { l = { key: k, personType: a.personType, personId: a.personId, name: a.personName, payType: null, base: 0, upsellCommission: 0, walkInCommission: 0, tips: 0, subtotal: 0, daysPresent: 0, daysHalf: 0, daysAbsent: 0, hours: 0, adjustments: [], adjustmentsTotal: 0, total: 0 }; lines.push(l); byKey.set(k, l); }
    l.adjustments.push({ id: a.id, note: a.note, amount: a.amount, source: a.source });
    l.adjustmentsTotal = payRound(l.adjustmentsTotal + a.amount);
    l.total = payRound(l.subtotal + l.adjustmentsTotal);
  });
  let kept = lines.filter((l) => l.subtotal !== 0 || l.adjustments.length > 0 || l.payType);
  run.lines.forEach((old) => { if (!exists.has(old.key) && !kept.some((l) => l.key === old.key)) kept.push(old); });      // someone removed since: their recorded line stays
  const sum = (f) => payRound(kept.reduce((t, l) => t + f(l), 0));
  const totals = { base: sum((l) => l.base), upsellCommission: sum((l) => l.upsellCommission), walkInCommission: sum((l) => l.walkInCommission), tips: sum((l) => l.tips), adjustments: sum((l) => l.adjustmentsTotal), total: sum((l) => l.total) };
  const was = new Map(run.lines.map((l) => [l.key, l])), now = new Map(kept.map((l) => [l.key, l])), changes = [];
  new Set([...was.keys(), ...now.keys()]).forEach((k) => {
    const o = was.get(k), n = now.get(k), ref = n || o, delta = payRound((n ? n.total : 0) - (o ? o.total : 0));
    if (Math.abs(delta) < 0.01) return;
    changes.push({ key: k, name: ref.name, oldTotal: o ? o.total : 0, newTotal: n ? n.total : 0, delta });
  });
  changes.sort((a, b) => a.name.localeCompare(b.name));
  const preview = payrollPreview(db, period);
  const body = { runId: run.id, afterPayday, payDate: run.paid || null, changes, oldTotals: run.totals, newTotals: totals, revision: run.revision || 1, warnings: preview.warnings,
    voidedCarried: carriedPending.map((a) => ({ name: a.personName, amount: a.amount })),
    pendingLeft: adjAll.filter((a) => !a.appliedRunId && !carriedPending.includes(a) && !addNow.includes(a)).map((a) => ({ name: a.personName, amount: a.amount, note: a.note })) };
  if (dryRun) return res.json({ preview: true, ...body });
  if (afterPayday && !checksNotOut) return res.status(409).json({ needsCheckConfirm: true, error: `The pay date for this period (${payShortDate(run.paid)}) has passed. Only re-run it if the checks for this period have NOT gone out yet.` });
  if (preview.warnings.length > 0 && !confirmWarnings) return res.status(409).json({ needsConfirm: true, error: "There are things to check before re-running this payroll.", warnings: preview.warnings });
  run.revisions = run.revisions || [];
  run.revisions.push({ revision: run.revision || 1, at: run.revisedAt || run.closedAt, lines: run.lines, totals: run.totals });
  run.lines = kept; run.totals = totals; run.revision = (run.revision || 1) + 1; run.revisedAt = new Date().toISOString(); run.revisedBy = "Owner"; run.revisedAfterPayday = afterPayday; run.ranWithWarnings = preview.warnings.map((w) => w.code); run.carried = {};
  carriedPending.forEach((a) => { const i = adjAll.indexOf(a); if (i >= 0) adjAll.splice(i, 1); });
  addNow.forEach((a) => { a.appliedRunId = run.id; });
  saveDB(db);
  res.json({ ok: true, ...body, run });
});

app.post("/api/owner/payroll-adjustments", requireOwner, (req, res) => {
  const db = loadDB();
  const { personType, personId, amount, note } = req.body || {};
  const person = personType === "employee" ? db.employees.find((e) => e.id === personId) : personType === "manager" ? db.managers.find((m) => m.id === personId) : null;
  if (!person) return res.status(400).json({ error: "Choose a tech or manager." });
  const amt = Number(amount);
  if (!isFinite(amt) || amt === 0 || Math.abs(amt) > 100000) return res.status(400).json({ error: "Enter an amount (plus or minus), not zero." });
  const text = String(note || "").trim();
  if (!text || text.length > 200) return res.status(400).json({ error: "Add a short note saying what this is for (up to 200 characters)." });
  const adj = { id: newId(), personType, personId, personName: person.name, amount: payRound(amt), note: text, source: "manual", createdAt: new Date().toISOString(), createdBy: "Owner", appliedRunId: null };
  payAdjustments(db).push(adj);
  saveDB(db);
  res.json(adj);
});

app.delete("/api/owner/payroll-adjustments/:id", requireOwner, (req, res) => {
  const db = loadDB();
  const adj = payAdjustments(db).find((a) => a.id === req.params.id);
  if (!adj) return res.status(404).json({ error: "Adjustment not found." });
  if (adj.appliedRunId) return res.status(400).json({ error: "That adjustment is already on a payroll that was run, so it can't be removed." });
  db.payrollAdjustments = payAdjustments(db).filter((a) => a.id !== adj.id);
  saveDB(db);
  res.json({ ok: true });
});

// Full raw backup — everyone's data, as a downloadable file the owner can save anywhere
// (their own computer, Google Drive, wherever) independent of Railway entirely.
// Checks whether the GHL import actually created duplicate jobs, or whether the running
// "imported" counter just double-counted re-processed records without creating duplicates
// (the counter increments on every upsert call, including ones that update an existing
// job rather than creating a new one — so the counter can honestly exceed the real total).
// Real audit trail for price, service, and sales rep changes - who changed what, when.
// Edit History. With no filters it is the newest 200 edits, exactly as before. With ?day=YYYY-MM-DD it is that (Eastern) day, and it can be narrowed to a kind of change (kind=title | price | pricedown | service | rep | status)
// and to one person or system (actor=...). A "price went down" is a base price edit whose new amount is lower than the old one.
const auditKind = (e) => { const f = String(e.field || ""); return /^Car\/Title/.test(f) ? "title" : /^Base price/.test(f) ? "price" : /^Service/.test(f) ? "service" : /^Sales rep/.test(f) ? "rep" : /^Status/.test(f) ? "status" : "other"; };
const auditNum = (v) => { const n = parseFloat(String(v === null || v === undefined ? "" : v).replace(/[^0-9.\-]/g, "")); return Number.isFinite(n) ? n : null; };
const auditDown = (e) => { if (auditKind(e) !== "price") return false; const a = auditNum(e.oldValue), b = auditNum(e.newValue); return a !== null && b !== null && b < a; };
app.get("/api/owner/audit-log", requireOwner, (req, res) => {
  const db = loadDB(), log = db.auditLog || [], q = req.query || {};
  if (q.day === undefined && q.kind === undefined && q.actor === undefined) return res.json(log.slice(0, 200));
  if (q.day !== undefined && q.day !== "" && !/^\d{4}-\d{2}-\d{2}$/.test(String(q.day))) return res.status(400).json({ error: "Pick a day." });
  const kinds = ["all", "title", "price", "pricedown", "service", "rep", "status"], kind = kinds.includes(q.kind) ? q.kind : "all";
  const inDay = log.filter((e) => !q.day || EASTERN_DAY_FMT.format(new Date(e.timestamp)) === q.day);
  const counts = { all: inDay.length, title: inDay.filter((e) => auditKind(e) === "title").length, price: inDay.filter((e) => auditKind(e) === "price").length, pricedown: inDay.filter(auditDown).length, service: inDay.filter((e) => auditKind(e) === "service").length, rep: inDay.filter((e) => auditKind(e) === "rep").length, status: inDay.filter((e) => auditKind(e) === "status").length };
  const ofKind = inDay.filter((e) => kind === "all" || (kind === "pricedown" ? auditDown(e) : auditKind(e) === kind)), actors = [...new Set(ofKind.map((e) => e.actor))].sort();
  const rows = ofKind.filter((e) => !q.actor || e.actor === q.actor), LIMIT = q.day ? 1500 : 200;
  res.json({ day: q.day || null, kind, counts, actors, total: rows.length, truncated: rows.length > LIMIT, entries: rows.slice(0, LIMIT).map((e) => ({ ...e, kind: auditKind(e), down: auditDown(e) })), keeps: AUDIT_KEEP, oldest: log.length ? log[log.length - 1].timestamp : null });
});

app.get("/api/owner/import-diagnostic", requireOwner, (req, res) => {
  const db = loadDB();
  const withOppId = db.sales.filter((s) => s.ghlOpportunityId);
  const idCounts = {};
  withOppId.forEach((s) => { idCounts[s.ghlOpportunityId] = (idCounts[s.ghlOpportunityId] || 0) + 1; });
  const duplicateIds = Object.entries(idCounts).filter(([id, count]) => count > 1);

  // Same real customer, multiple separate opportunities — a much stronger signal than
  // opportunity ID, and the one that actually catches "duplicate-looking" jobs that are
  // genuinely different GHL records (e.g. left over from testing appointment status
  // toggles before the bulk import existed).
  const withContactId = db.sales.filter((s) => s.contactId && s.status !== "cancelled");
  const byContact = {};
  withContactId.forEach((s) => { (byContact[s.contactId] = byContact[s.contactId] || []).push(s); });
  const contactDuplicates = Object.entries(byContact)
    .map(([contactId, group]) => [contactId, onlyPossibleSame(group)])
    .filter(([id, group]) => group.length > 1)
    .map(([contactId, group]) => ({
      contactId, count: group.length,
      jobs: group.map((s) => ({ id: s.id, car: s.car, date: s.date, customerName: s.customerName, basePrice: s.basePrice, ghlOpportunityId: s.ghlOpportunityId })),
    }));

  // Jobs missing the very IDs the checks above rely on — if a webhook event (like a
  // reschedule) doesn't include these, duplicates from it are invisible to every check
  // above, since there's nothing shared to match them by.
  const activeSales = db.sales.filter((s) => s.status !== "cancelled");
  const missingOppId = activeSales.filter((s) => !s.ghlOpportunityId);
  const missingContactId = activeSales.filter((s) => !s.contactId);

  // Fallback: same customer name + same calendar day, regardless of whether ghlOpportunityId
  // or contactId are present at all — catches duplicates the ID-based checks structurally
  // cannot see.
  const byNameAndDay = {};
  activeSales.forEach((s) => {
    if (!s.customerName || !s.date) return;
    const key = `${s.customerName.trim().toLowerCase()}|${s.date.slice(0, 10)}`;
    (byNameAndDay[key] = byNameAndDay[key] || []).push(s);
  });
  const nameAndDayDuplicates = Object.entries(byNameAndDay)
    .filter(([key, group]) => group.length > 1)
    .map(([key, group]) => ({
      customerName: group[0].customerName, date: group[0].date.slice(0, 10), count: group.length,
      jobs: group.map((s) => ({ id: s.id, car: s.car, date: s.date, basePrice: s.basePrice, ghlOpportunityId: s.ghlOpportunityId || null, contactId: s.contactId || null })),
    }));

  // Broader net: same customer name, ANY date — catches a reschedule that moved someone
  // to a completely different day, which the same-day check above structurally can't see.
  // Wider net means real risk of a genuine repeat customer showing up here too — needs a
  // human eye, not an auto-fix.
  const byNameOnly = {};
  activeSales.forEach((s) => {
    if (!s.customerName) return;
    const key = s.customerName.trim().toLowerCase();
    (byNameOnly[key] = byNameOnly[key] || []).push(s);
  });
  // Only jobs that COULD be one booking are listed (see couldBeSameBooking), and a pair already shown in the list above is not shown twice.
  const inContactList = new Set(contactDuplicates.flatMap((g) => g.jobs.map((x) => x.id)));
  const nameOnlyDuplicates = Object.entries(byNameOnly)
    .map(([key, group]) => onlyPossibleSame(group).filter((x) => !inContactList.has(x.id)))
    .filter((group) => group.length > 1)
    .map((group) => ({
      customerName: group[0].customerName, count: group.length,
      jobs: group.map((s) => ({ id: s.id, car: s.car, date: s.date, basePrice: s.basePrice, ghlOpportunityId: s.ghlOpportunityId || null, contactId: s.contactId || null })),
    }));

  res.json({
    totalSalesInDatabase: db.sales.length,
    salesWithGhlOpportunityId: withOppId.length,
    uniqueOpportunityIds: Object.keys(idCounts).length,
    duplicateOpportunityIds: duplicateIds.length,
    duplicateExamples: duplicateIds.slice(0, 5).map(([id, count]) => ({ ghlOpportunityId: id, count })),
    contactsWithMultipleJobs: contactDuplicates.length,
    contactDuplicates: contactDuplicates.slice(0, 20),
    missingOppIdCount: missingOppId.length,
    missingContactIdCount: missingContactId.length,
    nameAndDayDuplicateGroups: nameAndDayDuplicates.length,
    nameAndDayDuplicates: nameAndDayDuplicates.slice(0, 20),
    nameOnlyDuplicateGroups: nameOnlyDuplicates.length,
    nameOnlyDuplicates: nameOnlyDuplicates.slice(0, 30),
  });
});

// One-click cleanup: for every customer with multiple separate jobs, keep whichever one
// has the most recent date and delete the rest. Dry run shows exactly what would happen
// before anything is touched — worth a quick skim, but not a per-group manual review.
app.post("/api/owner/dedupe-contacts", requireOwner, (req, res) => {
  const db = loadDB();
  const dryRun = !!req.body.dryRun;
  const withContactId = db.sales.filter((s) => s.contactId && s.status !== "cancelled");
  const byContact = {};
  withContactId.forEach((s) => { (byContact[s.contactId] = byContact[s.contactId] || []).push(s); });

  const plan = [];
  Object.values(byContact).forEach((group) => {
    if (group.length < 2) return;
    // Prefer whichever record actually has a real price — a $0 duplicate is almost always
    // a stale/incomplete GHL record, not the real booking, regardless of which one happens
    // to have the most recent date.
    const sorted = group.slice().sort((a, b) => {
      const aPriced = (parseFloat(a.basePrice) || 0) > 0;
      const bPriced = (parseFloat(b.basePrice) || 0) > 0;
      if (aPriced !== bPriced) return aPriced ? -1 : 1;
      return a.date < b.date ? 1 : -1;
    });
    const keep = sorted[0];
    const remove = sorted.slice(1);
    plan.push({
      keep: { id: keep.id, car: keep.car, date: keep.date, customerName: keep.customerName, basePrice: keep.basePrice },
      remove: remove.map((s) => ({ id: s.id, car: s.car, date: s.date, customerName: s.customerName, basePrice: s.basePrice })),
    });
  });

  if (!dryRun) {
    const removeIds = new Set(plan.flatMap((p) => p.remove.map((r) => r.id)));
    db.sales.filter((s) => removeIds.has(s.id)).forEach((s) => tombstone(db, s, "merged as a duplicate"));
    db.sales = db.sales.filter((s) => !removeIds.has(s.id));
    saveDB(db);
  }

  res.json({ ok: true, dryRun, groupsAffected: plan.length, totalRemoved: plan.reduce((a, p) => a + p.remove.length, 0), plan: plan.slice(0, 30) });
});

app.get("/api/owner/backup", requireOwner, (req, res) => {
  const db = loadDB();
  const filename = `sbn-tracker-backup-${new Date().toISOString().slice(0, 10)}.json`;
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.setHeader("Content-Type", "application/json");
  res.send(JSON.stringify(db, null, 2));
});

// Revenue tracking start date — the real fix. Nothing about any job's actual price ever
// changes. Instead, every job dated before this cutoff simply gets skipped when totaling
// revenue or commission anywhere in the app, while still showing up completely normally
// in All Jobs, Search, and the schedule with its real original price intact.
app.get("/api/owner/revenue-start-date", requireOwner, (req, res) => {
  const db = loadDB();
  res.json({ revenueStartDate: db.revenueStartDate || null });
});
app.post("/api/owner/revenue-start-date", requireOwner, (req, res) => {
  const db = loadDB();
  db.revenueStartDate = req.body.date || null;
  saveDB(db);
  res.json({ ok: true, revenueStartDate: db.revenueStartDate });
});

// ---------- automated cloud backup — runs on its own, no manual click required ----------
// Pushes a copy of the entire database to a private GitHub repo on a schedule. This is
// genuinely off-Railway, genuinely automatic, and genuinely durable — the actual answer
// to "if the site breaks, I don't want to lose anything." Requires GITHUB_BACKUP_TOKEN
// and GITHUB_BACKUP_REPO to be set as environment variables; if they're not set, this
// quietly does nothing rather than crashing the app.
const GITHUB_BACKUP_TOKEN = process.env.GITHUB_BACKUP_TOKEN || "";
const GITHUB_BACKUP_REPO = process.env.GITHUB_BACKUP_REPO || ""; // format: "yourusername/your-repo"
let lastCloudBackup = null;

// EACH SHOP KEEPS ITS BACKUPS IN ITS OWN FOLDER of the repo (backups/<shop>/latest.json and backups/<shop>/snapshots/<day>.json), so several shops can share one backup repository without overwriting each other.
// The folder is the shop's label turned into a plain word (West Palm Beach, FL becomes west-palm-beach-fl); GITHUB_BACKUP_FOLDER sets it by hand if a shop's label ever has to change.
// (Before this, every shop wrote to the same two file names: the last shop to back up owned latest.json, and only the first shop each day got a daily snapshot.)
const GITHUB_API_BASE = process.env.GITHUB_API_BASE || "https://api.github.com";
const BACKUP_FOLDER = String(process.env.GITHUB_BACKUP_FOLDER || SHOP_LOCATION_LABEL || "shop").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "shop";
async function runCloudBackup() {
  if (!GITHUB_BACKUP_TOKEN || !GITHUB_BACKUP_REPO) {
    lastCloudBackup = { time: new Date().toISOString(), ok: false, error: "Not configured ? set GITHUB_BACKUP_TOKEN and GITHUB_BACKUP_REPO." };
    return lastCloudBackup;
  }
  try {
    const db = loadDB();
    const content = Buffer.from(JSON.stringify({ ...db, _backup: { shop: SHOP_LOCATION_LABEL, folder: BACKUP_FOLDER, at: new Date().toISOString(), build: BUILD } }, null, 2)).toString("base64");   // the file says which shop it is from
    const apiBase = `${GITHUB_API_BASE}/repos/${GITHUB_BACKUP_REPO}/contents`;
    const headers = {
      Authorization: `Bearer ${GITHUB_BACKUP_TOKEN}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      "User-Agent": "sbn-tracker",
    };
    const dir = `backups/${BACKUP_FOLDER}`;

    // Always-current backup ? one file, overwritten every time, for a fast restore. If GitHub says the file changed under us (409), look again and try once more.
    let putRes;
    for (let attempt = 0; attempt < 2; attempt++) {
      let sha;
      try {
        const getRes = await fetch(`${apiBase}/${dir}/latest.json`, { headers });
        if (getRes.ok) { const j = await getRes.json(); sha = j.sha; }
      } catch (e) {}
      putRes = await fetch(`${apiBase}/${dir}/latest.json`, {
        method: "PUT", headers,
        body: JSON.stringify({ message: `Backup ${SHOP_LOCATION_LABEL} ${new Date().toISOString()}`, content, sha }),
      });
      if (putRes.ok || (putRes.status !== 409 && putRes.status !== 422)) break;
    }
    if (!putRes.ok) {
      const errBody = await putRes.text();
      lastCloudBackup = { time: new Date().toISOString(), ok: false, error: `GitHub returned ${putRes.status}: ${errBody.slice(0, 200)}` };
      return lastCloudBackup;
    }

    // Also keep one dated snapshot per day, so there's real history to fall back to.
    const today = new Date().toISOString().slice(0, 10);
    const snapshotPath = `${dir}/snapshots/${today}.json`;
    let snapshotExists = false;
    try {
      const checkRes = await fetch(`${apiBase}/${snapshotPath}`, { headers });
      snapshotExists = checkRes.ok;
    } catch (e) {}
    if (!snapshotExists) {
      await fetch(`${apiBase}/${snapshotPath}`, {
        method: "PUT", headers,
        body: JSON.stringify({ message: `Daily snapshot ${SHOP_LOCATION_LABEL} ${today}`, content }),
      });
    }

    lastCloudBackup = { time: new Date().toISOString(), ok: true };
  } catch (e) {
    lastCloudBackup = { time: new Date().toISOString(), ok: false, error: e.message };
  }
  return lastCloudBackup;
}

app.get("/api/owner/backup-status", requireOwner, (req, res) => {
  res.json({ configured: !!(GITHUB_BACKUP_TOKEN && GITHUB_BACKUP_REPO), last: lastCloudBackup, folder: BACKUP_FOLDER });
});

app.post("/api/owner/backup-now", requireOwner, async (req, res) => {
  const result = await runCloudBackup();
  res.json(result);
});
// Bringing back someone who was removed: from the Removed people list, or from this shop's own cloud backups. Its own file.
require("./recoveryapi")(app, { loadDB, saveDB, requireOwner, newId, hash, cleanStaffInitials, staffTags, backup: () => ({ token: GITHUB_BACKUP_TOKEN, repo: GITHUB_BACKUP_REPO, folder: BACKUP_FOLDER, last: () => lastCloudBackup }) });

// ---------- GHL API bulk import — Phase 1: diagnostic only ----------
// This does NOT import anything. Each of these makes one real, read-only API call to GHL
// and dumps the raw response into the debug log — building up a real picture of your
// account's data shape, piece by piece, before any import logic gets written.
const GHL_API_TOKEN = process.env.GHL_API_TOKEN || "";
const GHL_LOCATION_ID = process.env.GHL_LOCATION_ID || "";
// Per-shop details, typed into the owner's "Shop details" screen (saved in this shop's own data, no Railway, no restart). Each falls back to the old Railway variable if the screen hasn't been filled in.
// The test site shows clearly fake samples.
const shopSet = () => loadDB().shopSettings || {};
// Read-only data API (/api/v1) and the owner's "Export all" zip. Own file; see dataapi.js for exactly what it can and cannot do.
require("./dataapi")(app, { loadDB, saveDB, requireOwner, newId, saleTotal, depositOf, saleUpsellTotal, vehicleFromTitle, salesRepCommissionForSale, easternWallClockToUTC, logAudit,
  shop: () => ({ name: SHOP_LOCATION_LABEL, ghlLocationId: GHL_LOCATION_ID }), readme: fs.readFileSync(path.join(__dirname, "API_README.md"), "utf8") });

const pickSetting = (key, envName, sample) => { const v = String(shopSet()[key] == null ? "" : shopSet()[key]).trim(); return v || String(process.env[envName] || "").trim() || (STAGING ? sample : ""); };
const reviewLink = () => pickSetting("reviewLink", "REVIEW_LINK", "https://g.page/r/SAMPLE-ONLY/review");
const shopAddress = () => pickSetting("address", "SHOP_ADDRESS", "123 Sample St, Sampletown");
const shopPhone = () => pickSetting("phone", "SHOP_PHONE", "(555) 000-0000");
// Sales tax % for the invoice (for example 6.625). The prices in the tracker are what the customer paid, so the tax is shown as already inside the price: nothing the tracker, payroll or commission counts changes.
const taxRate = () => { const v = parseFloat(pickSetting("taxRate", "TAX_RATE", "6.625")); return v > 0 && v <= 25 ? v : 0; };
// ---- Invoices: after a job is paid, the manager sends the customer a link to a clean invoice page (with Save as PDF / Print). The page is a snapshot taken at send time. ----
const invoicePrefix = () => (pickSetting("invoicePrefix", "INVOICE_PREFIX", "") || SHOP_LOCATION_LABEL.split(",")[0].split(/\s+/).map((w) => w[0] || "").join("")).toUpperCase().replace(/[^A-Z0-9]/g, "") || "INV";
const invMoney = (n) => "$" + (Math.round((Number(n) || 0) * 100) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// "KQ 2016 BMW M3 10yr coating 699$-100depo" -> "2016 BMW M3": the year and the words after it, up to the first service word, price, or symbol. The manager can fix it before sending.
function vehicleFromTitle(car) {
  const words = String(car || "").replace(/\s+/g, " ").trim().split(" "), yi = words.findIndex((w) => /^(19|20)\d\d$/.test(w));
  if (yi < 0) return String(car || "").replace(/[$\d+-]+\w*/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
  const stop = /^(\d+yr|\d+year|coating|ceramic|tint|ppf|wrap|\+|&|s|r|ws|fws|f|front|rear|full|windshield|sides?|removal|reschedule|all|single|[\d$-].*|.*\$.*|s\s*[+&]\s*r.*|.*[+&]r?tint.*|all\s?a?round.*|.*(tint|windsh|nano|strip).*)$/i, out = [words[yi]];
  for (let i = yi + 1; i < words.length && out.length < 4; i++) { if (stop.test(words[i])) break; out.push(words[i]); }
  if (out.length === 1 && yi > 0) { const before = words.slice(0, yi); if (before.length > 1 && before[0].length <= 3) before.shift(); return (out[0] + " " + before.slice(-3).join(" ")).trim(); }
  return out.join(" ");
}
// What was done, in plain words, worked out from the appointment title ("DG 2017 Jetta S+RTINT&Sunstrip 275-50depo"). Reps abbreviate and misspell, so words are matched loosely.
// Only things it is sure about are listed; the manager can change or add lines before sending.
function invoiceDetails(title, baseService) {
  let t = String(title || "").toLowerCase().replace(/\{[^}]*\}/g, " ");
  t = t.replace(/\$?\s*\d[\d,.]*\s*\$?\s*[-\u2013]\s*\$?\s*\d[\d,.]*\s*\$?\s*(depo\w*|deposit)?/g, " ").replace(/\$\s*\d[\d,.]*|\b\d[\d,.]*\s*\$/g, " ");
  t = t.replace(/\s*([+&])\s*/g, " $1 ").replace(/\s+/g, " ").trim();
  const flat = t.replace(/[^a-z0-9]/g, ""), has = (re) => re.test(t), out = [];
  const windshield = /windsh|wndsh|windsheild|\bws\b/.test(t) || /windsh|wndsh/.test(flat);
  const all = /all\s?a?r[ou]*nd|allaround|\bfull (car|tint)|all windows?/.test(t) || /allaroun|allarond|allaroud/.test(flat);
  const sr = has(/\bs\s*[+&]\s*r(?!emov)|\bsides?\s*(\+|&|and|n)?\s*(rear|back)/);
  const front2 = has(/front\s*(2|two)\b|\b(2|two)\s*front|front\s*windows?\b|front\s*(doors?|sides?)\b/);
  const back3 = has(/\b(3|three)\s*(back|rear)\s*windows?/) || /3backwindows|threebackwindows/.test(flat);
  const coating = /ceramic|coating|\bcoat\b/.test(t) && !/\btint\b|tint/.test(t.replace(/(sun|nano)/g, ""));
  if (all) out.push("All windows, including the windshield");
  else {
    if (sr) out.push("Side windows and rear window");
    if (front2) out.push("Front two side windows");
    if (back3) out.push("Back three windows (rear sides and back glass)");
    if (windshield && !coating) out.push("Windshield");
  }
  if (/nano/.test(t)) out.push("Nano ceramic film");
  if (/sun\s*-?strip|visor/.test(t)) out.push("Sun strip across the top of the windshield");
  if (/remov/.test(t)) out.push("Old tint removal");
  if (coating) {
    if (!/coat|ceramic/i.test(baseService || "")) out.push("Ceramic coating");
    const yr = (t.match(/(\d+)\s*-?\s*y(?:ea)?r/) || [])[1]; if (yr) out.push(yr + "-year warranty coating");
    if (/\brims?\b|wheels?/.test(t)) out.push("Wheels and rims coated");
    if (windshield) out.push("Windshield coated");
    if (/all\s*glass/.test(t)) out.push("All glass coated");
  }
  return out.slice(0, 6);
}
function invoiceTax(total) { const r = taxRate(); if (!r || !(total > 0)) return { taxRate: 0, tax: 0 }; const tax = Math.round((total - total / (1 + r / 100)) * 100) / 100; return { taxRate: r, tax }; }
// Sales tax is only charged on what was paid by card. Cash pays no tax; a split payment is taxed on the card part only.
function invoiceTaxable(db, sale, total) {
  if (sale.paymentMethod === "cash") return 0;
  if (sale.paymentMethod === "both") { const cash = (db.cashEntries || []).filter((e) => e.autoFromJob && e.saleId === sale.id).reduce((a, e) => a + (e.amount || 0), 0); return Math.max(0, total - cash); }
  return total;
}
function invoiceDraftFor(sale) {
  const dep = depositOf(sale), how = sale.paymentMethod === "both" ? "Cash and card" : sale.paymentMethod === "cash" ? "Cash" : sale.paymentMethod === "card" ? "Card" : "";
  return { vehicle: vehicleFromTitle(sale.car), details: invoiceDetails(sale.car, sale.baseService), service: String(sale.baseService || "").trim() || "Service", base: parseFloat(sale.basePrice) || 0,
    upsells: (sale.upsells || []).map((u) => ({ name: String(u.name || "Add-on").slice(0, 60), price: parseFloat(u.price) || 0 })), total: saleTotal(sale), deposit: dep, paidToday: balanceDueOf(sale), method: how };
}
const escHtml = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const STAR_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><polygon fill="#f5b301" stroke="#d99a00" stroke-width="0.6" stroke-linejoin="round" points="12,1.8 14.9,8.6 22.2,9.2 16.6,14 18.4,21.2 12,17.3 5.6,21.2 7.4,14 1.8,9.2 9.1,8.6"/></svg>';
function renderInvoiceHtml(inv) {
  const row = (n, p) => `<tr><td>${escHtml(n)}</td><td>${invMoney(p)}</td></tr>`;
  const first = `<tr><td>${escHtml(inv.service)}${(inv.details || []).length ? `<div class="dt">${inv.details.map((x) => escHtml(x)).join("<br>")}</div>` : ""}</td><td>${invMoney(inv.base)}</td></tr>`;
  const lines = first + inv.upsells.map((u) => row(u.name, u.price)).join("");
  const day = (iso) => { try { return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/New_York" }); } catch (e) { return ""; } };
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Invoice ${escHtml(inv.no)} - SBN Auto Styling</title>
<style>*{box-sizing:border-box}body{margin:0;background:#e9ecf1;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif;color:#141a24}
.page{max-width:720px;margin:24px auto;background:#fff;padding:44px 48px;box-shadow:0 4px 24px rgba(0,0,0,.12);position:relative}.top{display:flex;justify-content:space-between;align-items:flex-start;gap:20px}
.brand{display:flex;gap:14px;align-items:center}.brand img{width:56px;height:56px;object-fit:contain;border-radius:8px}.brand b{font-size:19px;display:block}.brand span{font-size:12.5px;color:#5b6575;line-height:1.5;display:block}
.inv{text-align:right}.inv h1{margin:0;font-size:28px;letter-spacing:.08em;color:#1d4ed8}.inv div{font-size:12.5px;color:#5b6575;margin-top:3px}hr{border:0;border-top:1px solid #dfe3ea;margin:26px 0}
.meta{display:flex;gap:40px;font-size:13px;flex-wrap:wrap}.meta small{display:block;color:#8a93a3;text-transform:uppercase;letter-spacing:.06em;font-size:10.5px;margin-bottom:3px}
table{width:100%;border-collapse:collapse;margin-top:6px;font-size:14px}th{text-align:left;font-size:10.5px;text-transform:uppercase;letter-spacing:.06em;color:#8a93a3;padding:8px 0;border-bottom:1px solid #dfe3ea}th:last-child,td:last-child{text-align:right}td{padding:11px 0;border-bottom:1px solid #eef0f4}
.tot{margin-left:auto;width:290px;margin-top:14px;font-size:14px}.tot div{display:flex;justify-content:space-between;padding:5px 0;color:#3b4454}.tot .grand{font-weight:700;font-size:17px;color:#141a24;border-top:2px solid #141a24;margin-top:6px;padding-top:10px}
.stamp{position:absolute;right:52px;top:150px;border:3px solid #16a34a;color:#16a34a;font-weight:800;letter-spacing:.14em;font-size:22px;padding:4px 14px;border-radius:6px;transform:rotate(-8deg);opacity:.85}
.review{margin-top:22px;border:1px solid #dfe3ea;border-radius:14px;background:#f6f8fc;padding:20px 16px;text-align:center}.review svg{width:30px;height:30px;margin:0 2px}.review .rt{font-weight:700;margin-top:8px;font-size:15px;color:#141a24}.review .rs{font-size:13px;color:#5b6575;margin-top:2px}.review .btn{margin-top:14px}
.dt{font-size:12.5px;color:#5b6575;margin-top:3px;line-height:1.5}.foot{margin-top:30px;font-size:13px;color:#3b4454;line-height:1.55}.btn{display:inline-block;margin-top:12px;background:#1d4ed8;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px}
.bar{max-width:720px;margin:16px auto 0;display:flex;justify-content:flex-end;gap:8px;padding:0 4px}.bar a.dl{background:#1d4ed8;color:#fff;font-size:13px;padding:8px 14px;border-radius:8px;text-decoration:none;font-weight:600}.bar button{background:#141a24;color:#fff;font-size:13px;padding:8px 14px;border-radius:8px;border:0;cursor:pointer}
@media(max-width:560px){.page{padding:26px 20px;margin:10px}.top{flex-direction:column}.inv{text-align:left}.meta{gap:16px}.stamp{top:178px;right:20px;font-size:18px}.tot{width:100%}}
@media print{body{background:#fff}.page{box-shadow:none;margin:0;max-width:none}.bar,.btn{display:none}}</style></head><body>
<div class="bar"><a class="dl" href="/invoice-file/${escHtml(inv.token)}.pdf">Download PDF</a><button onclick="window.print()">Print</button></div>
<div class="page"><div class="top"><div class="brand"><img src="/logo.png" alt=""><div><b>SBN Auto Styling</b><span>${escHtml(inv.shopLabel)}${inv.address ? "<br>" + escHtml(inv.address) : ""}${inv.phone ? "<br>" + escHtml(inv.phone) : ""}</span></div></div>
<div class="inv"><h1>INVOICE</h1><div>No. ${escHtml(inv.no)}</div><div>${escHtml(day(inv.createdAt))}</div></div></div><div class="stamp">PAID</div><hr>
<div class="meta"><div><small>Billed to</small>${escHtml(inv.customerName || "Customer")}${inv.customerPhone ? "<br>" + escHtml(inv.customerPhone) : ""}</div>${inv.vehicle ? `<div><small>Vehicle</small>${escHtml(inv.vehicle)}</div>` : ""}<div><small>Service date</small>${escHtml(day(inv.serviceDate))}</div>${inv.method ? `<div><small>Paid by</small>${escHtml(inv.method)}</div>` : ""}</div><hr>
<table><tr><th>Description</th><th>Amount</th></tr>${lines}</table>
<div class="tot">${inv.tax > 0 ? `<div><span>Price before tax</span><span>${invMoney(inv.total - inv.tax)}</span></div><div><span>Sales tax (${escHtml(inv.taxRate)}%)</span><span>${invMoney(inv.tax)}</span></div><div><span>Total</span><span>${invMoney(inv.total)}</span></div>` : inv.deposit > 0 ? `<div><span>Subtotal</span><span>${invMoney(inv.total)}</span></div>` : ""}${inv.deposit > 0 ? `<div><span>Deposit paid earlier</span><span>-${invMoney(inv.deposit)}</span></div>` : ""}<div class="grand"><span>${inv.deposit > 0 ? "Paid today" : "Total paid"}</span><span>${invMoney(inv.paidToday)}</span></div></div>
<div class="foot">Thank you for choosing SBN Auto Styling! All care and warranty instructions are in the guide you were emailed.</div>${inv.reviewLink ? `<div class="review"><div aria-label="5 stars">${STAR_SVG.repeat(5)}</div><div class="rt">How did we do?</div><div class="rs">A quick review helps a lot.</div><a class="btn" href="${escHtml(inv.reviewLink)}">Leave a Google review</a></div>` : ""}</div></body></html>`;
}
let buildInvoicePdf = null; try { buildInvoicePdf = require("./invoice-pdf").buildInvoicePdf; } catch (e) { console.error("Invoice PDF unavailable (the invoice page still works):", e.message); }
const invoiceFor = (token) => { const t = String(token || ""); const sale = /^[a-f0-9]{24}$/.test(t) ? loadDB().sales.find((x) => x.invoice && x.invoice.token === t) : null; return sale ? { ...sale.invoice, shopLabel: SHOP_LOCATION_LABEL, address: shopAddress(), phone: shopPhone(), reviewLink: reviewLink() } : null; };
// The invoice as a PDF file: the Download PDF button on the page, and what gets attached to the customer's text.
app.get("/invoice-file/:token.pdf", (req, res) => {
  res.set("Cache-Control", "no-store"); res.set("X-Robots-Tag", "noindex");
  const inv = invoiceFor(req.params.token); if (!inv || !buildInvoicePdf) return res.status(404).type("text").send("Invoice not found.");
  let pdf; try { pdf = buildInvoicePdf(inv); } catch (e) { console.error("Invoice PDF failed:", e.message); return res.status(500).type("text").send("Couldn't make the PDF."); }
  res.set("Content-Type", "application/pdf"); res.set("Content-Disposition", `${req.query.view ? "inline" : "attachment"}; filename="SBN-Invoice-${String(inv.no).replace(/[^A-Za-z0-9-]/g, "")}.pdf"`); res.send(pdf);
});
app.get("/invoice/:token", (req, res) => {
  const t = String(req.params.token || ""); const sale = /^[a-f0-9]{24}$/.test(t) ? loadDB().sales.find((x) => x.invoice && x.invoice.token === t) : null;
  res.set("Cache-Control", "no-store"); res.set("X-Robots-Tag", "noindex");
  if (!sale) return res.status(404).type("html").send("<!doctype html><meta name=viewport content='width=device-width,initial-scale=1'><body style='font-family:sans-serif;padding:32px'><h2>Invoice not found</h2><p>This link isn't valid. Please contact SBN Auto Styling.</p>");
  res.type("html").send(renderInvoiceHtml({ ...sale.invoice, shopLabel: SHOP_LOCATION_LABEL, address: shopAddress(), phone: shopPhone(), reviewLink: reviewLink() }));
});
const GHL_API_BASE = process.env.GHL_API_BASE || "https://services.leadconnectorhq.com";

// A customer can have SEVERAL appointments (several cars), so "the customer's appointment" is ambiguous. This picks the
// appointment that belongs to THIS job: its own appointment id first (the booking workflow keys every job on it), then the
// exact start time, then - only when the customer has exactly one upcoming appointment and exactly one such job - that
// one. If it can't tell, it returns nothing: leaving a title alone is far better than putting one car's title on another.
function appointmentForJob(sale, events, jobsForContact, now) {
  const isCancelled = (e) => String(e.appointmentStatus || e.status || "").toLowerCase() === "cancelled";
  const startMs = (e) => { const iso = normalizeDate(e.startTime); const ms = iso ? Date.parse(iso) : NaN; return ms; };
  const active = events.filter((e) => !isCancelled(e));
  if (sale.ghlOpportunityId) {
    const own = events.find((e) => e.id && e.id === sale.ghlOpportunityId);
    if (own) return own;
  }
  const saleMs = Date.parse(sale.date);
  if (!isNaN(saleMs)) {
    const sameTime = active.filter((e) => { const ms = startMs(e); return !isNaN(ms) && Math.abs(ms - saleMs) <= 60000; });
    if (sameTime.length === 1) return sameTime[0];
    if (sameTime.length > 1) return null;
  }
  const upcoming = active.filter((e) => { const ms = startMs(e); return !isNaN(ms) && ms >= now.getTime() - 24 * 60 * 60 * 1000; });
  if (jobsForContact.length === 1 && upcoming.length === 1) return upcoming[0];
  return null;
}

// GHL never fires any event for a plain title edit after booking — there's no signal to
// listen for, so instead of waiting for one, this periodically asks GHL directly using
// the same API connection the bulk import uses. Runs on upcoming jobs only, within a
// reasonable near-term window, so it stays a light, bounded check rather than scanning
// your entire history every time. One lookup per customer, and each job only ever takes the title of its OWN
// appointment; a title that was edited by hand in the tracker is locked and never overwritten.
// ONE-TIME REPAIR, runs at start and every sync: the first version of the late-booking rule read GHL's creation time in the wrong timezone and moved close times 5 hours early. This puts every such job back using the audit trail, without waiting for GHL.
function repairTzCloses() {
  const db = loadDB(); let fixed = 0;
  const bad = (db.auditLog || []).filter((a) => a.field === "Closed At (when GHL created the appointment)" && a.oldValue && a.saleId);
  bad.forEach((a) => {
    const j = db.sales.find((x) => x.id === a.saleId);
    if (!j || j.closedAtTzRepaired === "audit" || j.closedAt !== a.newValue) return;
    const wasWrong = j.closedAt;
    j.closedAt = a.oldValue; j.closedAtSource = "tracker"; j.closedAtFromGhl = false; j.closedAtCheck = false; j.closedAtTzRepaired = "audit";
    logAudit(db, GHL_SYS, j, "Closed At (restored: the earlier GHL-time fix had the wrong timezone)", wasWrong, j.closedAt); fixed++;
  });
  db.sales.forEach((j) => {
    if (j.closedAtSource !== "ghl-created" || j.closedAtTzRepaired) return;
    const d = new Date(j.closedAt); if (isNaN(d.getTime())) return;
    const wasWrong = j.closedAt;
    j.closedAt = easternWallClockToUTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()).toISOString();
    j.closedAtSource = "tracker"; j.closedAtFromGhl = false; j.closedAtTzRepaired = "wallclock";
    logAudit(db, GHL_SYS, j, "Closed At (restored: the earlier GHL-time fix had the wrong timezone)", wasWrong, j.closedAt); fixed++;
  });
  if (fixed) { saveDB(db); console.log(`[tz repair] restored ${fixed} close time(s)`); }
  return fixed;
}
// ---------- Keeping the GHL opportunity value equal to what the job really cost ----------
// The people at the shops never update the value in GHL, but the ad numbers are built from it. So as soon as a job is booked with a price, its total (price plus upsells) is written
// to that customer's opportunity, and again whenever that total changes (an upsell, a price fix), so it ends up as the full price the customer paid. GHL_VALUE_SYNC says what it may do: "off" (default, nothing), "log" (only records what it WOULD change, changes nothing) or "on".
// It looks for jobs by itself every few minutes, so it never depends on which screen someone used to change a price. It will not guess: if it can't tell for sure which
// opportunity belongs to the job, it skips it and says why.
const valueMode = () => { const v = String(shopSet().valueSync || process.env.GHL_VALUE_SYNC || "off").toLowerCase(); return v === "on" || v === "log" ? v : "off"; };
let valueBusy = false, valueBackoffUntil = 0;
let valueSweeping = false;
const VALUE_DAYS = 60, VALUE_PER_RUN = 15, VALUE_RETRY_MS = 6 * 3600000;
// GHL_VALUE_FROM=2026-12-05 (optional): jobs whose appointment is before this day (Eastern) are never touched. Left empty, it looks 60 days back.
const valueFromStr = () => String(shopSet().valueFrom || process.env.GHL_VALUE_FROM || "").trim();
const valueFromMs = () => { const v = valueFromStr(); return /^\d{4}-\d{2}-\d{2}$/.test(v) ? Date.parse(startOfDayEastern(v)) : 0; };
function valueEligible(s, mateOk) {
  if (s.isRedo || redoFree(s) || s.status === "cancelled" || s.status === "no_show" || !s.contactId || String(s.contactId).startsWith("test-")) return false;
  const total = Math.round(saleTotal(s) * 100) / 100; if (!(total > 0)) return false;
  const t = Date.parse(s.date); if (isNaN(t) || Math.abs(Date.now() - t) > VALUE_DAYS * 86400000) return false;
  if (!mateOk && t < valueFromMs()) return false;      // a car before the start day is not changed itself, but still counts toward its customer's total when a newer car is booked with it      // booked up to 60 days ahead, or done in the last 60 days
  return true;
}
// One customer bringing in several cars at once is ONE amount in GHL: the same contact's jobs whose appointments are within 7 days of each other are added together
// (each car stays its own job in the tracker). A repeat visit months later is a separate amount, never lumped in.
const VALUE_CLUSTER_MS = 30 * 86400000;
const VALUE_SAME_CAR_MS = 120 * 86400000;   // the same car coming back to finish the job counts as one, even a few months apart
const LEAD_GAP_MS = 3 * 86400000;   // opportunities made within 3 days of each other are ONE lead (GHL adding a second one when a booking comes in)
function valueCluster(db, s) {
  const mates = db.sales.filter((x) => x.contactId === s.contactId && valueEligible(x, true)).sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
  let group = [s], grew = true;
  // Jobs belong together when they are close in time, OR when it is the same vehicle (a second visit to finish the same car, like sides and rear first and the windshield later).
  const veh = (x) => { const v = vehicleFromTitle(x.car).toLowerCase(); return /\b(19|20)\d\d\b/.test(v) ? v : ""; };
  const linked = (x, g) => { const gap = Math.abs(Date.parse(x.date) - Date.parse(g.date)); return gap <= VALUE_CLUSTER_MS || (gap <= VALUE_SAME_CAR_MS && veh(x) && veh(x) === veh(g)); };
  while (grew) { grew = false; mates.forEach((x) => { if (!group.includes(x) && group.some((g) => linked(x, g))) { group.push(x); grew = true; } }); }
  return group;
}
const valueSum = (group) => Math.round(group.reduce((t, x) => t + saleTotal(x), 0) * 100) / 100;
function valueNeeds(s, mode, db) {
  const total = valueSum(valueCluster(db, s)), done = mode === "on" ? s.ghlValueSent : s.ghlValueLogged;
  if (done !== undefined && Math.abs(done - total) < 0.005) return false;
  if (s.ghlValueSkipKey === `${total}` && Date.now() - (s.ghlValueSkipAt || 0) < VALUE_RETRY_MS) return false;       // told why last time, same number: not again for a while
  return true;
}
function valueLog(db, e) { db.ghlValueLog = db.ghlValueLog || []; db.ghlValueLog.unshift({ at: new Date().toISOString(), ...e }); db.ghlValueLog = db.ghlValueLog.slice(0, 300); }
async function ghlValueCall(method, path, body) {
  const r = await fetch(`${GHL_API_BASE}${path}`, { method, headers: { Authorization: `Bearer ${GHL_API_TOKEN}`, Version: "2021-07-28", Accept: "application/json", "Content-Type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(15000) });
  let data = null; try { data = await r.json(); } catch (e) { /* not json */ }
  return { ok: r.ok, status: r.status, data };
}
async function runValueSync(force) {
  const mode = valueMode(); if (mode === "off" || valueBusy || !GHL_API_TOKEN || !GHL_LOCATION_ID || Date.now() < valueBackoffUntil) return { skipped: true };
  valueBusy = true; const out = { checked: 0, changed: 0 };
  try {
    const db0 = loadDB(), ids = [], covered = new Set();
    db0.sales.filter((s) => valueEligible(s) && valueNeeds(s, mode, db0)).sort((a, b) => (a.date < b.date ? 1 : -1)).forEach((s) => { if (covered.has(s.id) || ids.length >= VALUE_PER_RUN) return; ids.push(s.id); valueCluster(db0, s).forEach((m) => covered.add(m.id)); });
    for (const id of ids) {
      const db1 = loadDB(), s0 = db1.sales.find((x) => x.id === id); if (!s0 || !valueEligible(s0)) continue;
      const group = valueCluster(db1, s0), memberIds = group.map((x) => x.id), total = valueSum(group), bases = group.map((x) => baseOppId(x.ghlOpportunityId));
      const who = { saleId: s0.id, customer: s0.customerName || "", car: group.length > 1 ? `${group.length} cars: ${group.map((x) => x.car || "?").join(" + ")}` : (s0.car || ""), date: s0.date };
      let opp = null, why = "", res = null, list0 = "";
      try {
        const q = await ghlValueCall("GET", `/opportunities/search?location_id=${encodeURIComponent(GHL_LOCATION_ID)}&contact_id=${encodeURIComponent(s0.contactId)}&limit=20`);
        if (!q.ok) { if (q.status === 401 || q.status === 403) { valueBackoffUntil = Date.now() + 3600000; why = "GHL refused the lookup: this connection can't read opportunities."; } else why = `GHL lookup failed (${q.status}).`; }
        else {
          const list = (q.data && q.data.opportunities) || []; list0 = `${list.length} found for this contact`;
          // A booking can make GHL add a second opportunity a moment after the ad's one. Opportunities made within 3 days of each other are ONE lead:
          // the value goes on the OLDEST (the ad's) and the extra is left alone. If dates are missing, each stands alone and the old careful rules apply.
          const ts = (o) => { const t = Date.parse(o.createdAt || o.dateAdded || ""); return isNaN(t) ? null : t; };
          const leads = []; list.slice().sort((a, b) => (ts(a) || 0) - (ts(b) || 0)).forEach((o) => { const t = ts(o), last = leads[leads.length - 1]; if (last && t != null && last.t != null && t - last.t <= LEAD_GAP_MS) { last.opps.push(o); last.t = t; } else leads.push({ opps: [o], t }); });
          const own = list.find((o) => bases.includes(o.id)) || null;
          const lead = own ? leads.find((l) => l.opps.includes(own)) : (leads.length === 1 ? leads[0] : null);
          if (lead && !own) {
            // the customer's only lead belongs to their NEWEST visit, so an older visit never writes over it
            const latest = Math.max(...group.map((x) => Date.parse(x.date)));
            if (db1.sales.some((x) => x.contactId === s0.contactId && !memberIds.includes(x.id) && valueEligible(x, true) && Date.parse(x.date) > latest)) why = "This customer's only opportunity belongs to a newer visit, so this older one was left alone.";
          }
          if (lead && !why) opp = lead.opps[0];
          if (!opp && !why) why = list.length ? `This customer has ${list.length} opportunities made on different days and none is clearly this job's, so nothing was touched.` : "GHL has no opportunity for this customer.";
          if (why && list.length > 1) why += " In GHL: " + list.slice(0, 4).map((o) => `"${String(o.name || "").slice(0, 36)}" made ${ts(o) ? new Date(ts(o)).toLocaleString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "?"} $${Number(o.monetaryValue) || 0}`).join("; ") + ".";
        }
        const mark = (d) => d.sales.forEach((x) => { if (memberIds.includes(x.id)) { x.ghlValueSent = total; x.ghlValueLogged = total; } });
        if (opp && Math.abs((Number(opp.monetaryValue) || 0) - total) < 0.005) { const d = loadDB(); mark(d); valueLog(d, { ...who, mode, result: "already correct", oppId: opp.id, oppName: opp.name || "", from: Number(opp.monetaryValue) || 0, to: total, note: `GHL reports ${Number(opp.monetaryValue) || 0} on opportunity "${opp.name || opp.id}" (${list0}), same as the tracker, so nothing to change.` }); saveDB(d, true); continue; }   // already right in GHL
        out.checked++;
        if (opp && mode === "on") {
          res = await ghlValueCall("PUT", `/opportunities/${encodeURIComponent(opp.id)}`, { monetaryValue: total });
          if (!res.ok) { if (res.status === 401 || res.status === 403) { valueBackoffUntil = Date.now() + 3600000; why = "GHL refused the change: this connection isn't allowed to edit opportunities."; } else why = `GHL would not take the change (${res.status}).`; }
        }
      } catch (e) { why = "Couldn't reach GHL."; }
      const d = loadDB(), s = d.sales.find((x) => x.id === id); if (!s) continue;
      const members = d.sales.filter((x) => memberIds.includes(x.id));
      if (why) { members.forEach((x) => { x.ghlValueSkipKey = `${total}`; x.ghlValueSkipAt = Date.now(); }); valueLog(d, { ...who, mode, result: "skipped", note: why }); }
      else if (mode === "log") { members.forEach((x) => { x.ghlValueLogged = total; }); valueLog(d, { ...who, mode, result: "would change", oppId: opp.id, oppName: opp.name || "", from: Number(opp.monetaryValue) || 0, to: total }); }
      else { members.forEach((x) => { x.ghlValueSent = total; x.ghlValueLogged = total; }); out.changed++; logAudit(d, GHL_SYS, s, "GHL opportunity value", String(Number(opp.monetaryValue) || 0), String(total)); valueLog(d, { ...who, mode, result: "changed", oppId: opp.id, oppName: opp.name || "", from: Number(opp.monetaryValue) || 0, to: total }); }
      saveDB(d, true);
      await new Promise((r) => setTimeout(r, 400));          // gentle with GHL's rate limit
    }
  } catch (e) { console.error("GHL value sync failed:", e.message); }
  valueBusy = false; return out;
}
app.get("/api/owner/shop-settings", requireOwner, (req, res) => {
  const set = shopSet(); res.json({ label: SHOP_LOCATION_LABEL, staging: STAGING, settings: { address: set.address || "", phone: set.phone || "", reviewLink: set.reviewLink || "", invoicePrefix: set.invoicePrefix || "", taxRate: set.taxRate || "", valueSync: set.valueSync || "", valueFrom: set.valueFrom || "", calSync: set.calSync || "" },
    inUse: { address: shopAddress(), phone: shopPhone(), reviewLink: reviewLink(), invoicePrefix: invoicePrefix(), taxRate: taxRate() ? String(taxRate()) : "", valueSync: valueMode(), valueFrom: valueFromStr(), calSync: calSyncModeOf(loadDB()) },
    ghlConnected: !!(GHL_API_TOKEN && GHL_LOCATION_ID), nextInvoice: `${invoicePrefix()}-${(loadDB().invoiceSeq || 1000) + 1}` });
});
app.put("/api/owner/shop-settings", requireOwner, (req, res) => {
  const b = req.body || {}, clean = (v, n) => String(v == null ? "" : v).trim().slice(0, n), out = { address: clean(b.address, 160), phone: clean(b.phone, 40), reviewLink: clean(b.reviewLink, 300), taxRate: clean(b.taxRate, 8).replace(/%/g, "").trim(), invoicePrefix: clean(b.invoicePrefix, 6).toUpperCase().replace(/[^A-Z0-9]/g, ""), valueSync: clean(b.valueSync, 5).toLowerCase(), valueFrom: clean(b.valueFrom, 10), calSync: clean(b.calSync, 5).toLowerCase() };
  if (out.reviewLink && !/^https:\/\/[^\s]+$/i.test(out.reviewLink)) return res.status(400).json({ error: "The review link must start with https://" });
  if (out.taxRate && !(/^\d{1,2}(\.\d{1,4})?$/.test(out.taxRate) && parseFloat(out.taxRate) <= 25)) return res.status(400).json({ error: "Sales tax must be a percent like 6.625 (0 to 25)." });
  if (out.calSync && !["on", "pull", "off"].includes(out.calSync)) return res.status(400).json({ error: "Calendar sync must be on, pull only, or off." });
  if (out.valueSync && !["off", "log", "on"].includes(out.valueSync)) return res.status(400).json({ error: "GHL values must be off, log only, or on." });
  if (out.valueFrom && !(/^\d{4}-\d{2}-\d{2}$/.test(out.valueFrom) && !isNaN(Date.parse(out.valueFrom)))) return res.status(400).json({ error: "The start date must look like 2026-12-05." });
  const db = loadDB(), before = db.shopSettings || {}; db.shopSettings = out;
  const changed = Object.keys(out).filter((k) => String(before[k] || "") !== out[k]); if (changed.length) logAudit(db, req, { id: "", car: "Shop details" }, "Shop details changed", "", changed.join(", "));
  saveDB(db); res.json({ ok: true });
});
// ---------- Clover card check (read only) ----------
// The owner pastes a Clover merchant ID and a read-only token in Shop details. This compares one day's Clover card total with the card total the tracker has for that day, so a gap
// (card money that never got rung up, a job marked card that wasn't) shows up. It matches NUMBERS only: Clover has no customer names. The token is stored in db.clover, never sent back to a
// browser (only the last 4 characters), and Clover is only ever asked for payments and refunds with GET.
const clover = require("./clover");
const cloverCfg = () => { const c = loadDB().clover || {}; return { merchantId: String(c.merchantId || "").trim(), token: String(c.token || "").trim() }; };
const cloverReady = () => { const c = cloverCfg(); return !!(c.merchantId && c.token); };
// What the tracker says was paid, one row per payment: a card part and/or a cash part for each paid job. A payment belongs to the day it was MARKED PAID, not the day of the appointment, because a car
// (a ceramic coating, say) is often finished one day and picked up and paid for another. `at` is the time it was marked paid. Jobs paid before the tracker kept that time have no `at`, so they stay on
// the day of their appointment. The card part is the balance paid at the shop (total minus any deposit taken earlier, minus the cash part of a "both" job).
function trackerPaymentRows(db) {
  const rows = [];
  db.sales.forEach((x) => {
    if (!x.paid || x.status === "cancelled" || x.status === "no_show") return;
    const due = balanceDueOf(x), cashEntry = (db.cashEntries || []).find((e) => e.autoFromJob && e.saleId === x.id && e.type === "cashIn");
    const cashPart = x.paymentMethod === "cash" ? (cashEntry ? Number(cashEntry.amount) || 0 : due) : x.paymentMethod === "both" ? (cashEntry ? Number(cashEntry.amount) || 0 : 0) : 0;
    const cardPart = x.paymentMethod === "cash" ? 0 : Math.max(0, Math.round((due - cashPart) * 100) / 100);
    const base = { saleId: x.id, car: x.car || "", customer: x.customerName || "", by: x.paidBy || "", deposit: depositOf(x), apptDay: dayOfSaleET(x) };
    const put = (method, amount, at) => rows.push({ ...base, method, amount, at: at || null, day: at ? EASTERN_DAY_FMT.format(new Date(at)) : base.apptDay, paidOnAnotherDay: !!at && EASTERN_DAY_FMT.format(new Date(at)) !== base.apptDay });
    if (cardPart > 0) put("card", cardPart, x.paidCardAt || (x.paymentMethod === "card" ? x.paidAt : null));
    if (cashPart > 0) put("cash", Math.round(cashPart * 100) / 100, x.paidCashAt || (cashEntry && cashEntry.timestamp) || (x.paymentMethod === "cash" ? x.paidAt : null));
  });
  return rows.filter((r) => r.day).sort((a, b) => String(a.at || "9").localeCompare(String(b.at || "9")));
}
const dayOfSaleET = (x) => (x.date ? EASTERN_DAY_FMT.format(new Date(x.date)) : "");
function trackerPaymentsDay(db, date, all) { return (all || trackerPaymentRows(db)).filter((r) => r.day === date); }
function trackerCardDay(db, date, all) {
  const rows = trackerPaymentsDay(db, date, all), card = rows.filter((r) => r.method === "card");
  return { cardTotal: Math.round(card.reduce((t, r) => t + r.amount, 0) * 100) / 100, jobs: card.length, cashJobs: rows.filter((r) => r.method === "cash").length, depositsOnThoseJobs: Math.round(card.reduce((t, r) => t + r.deposit, 0) * 100) / 100 };
}
// Pair each Clover card payment with a tracker card payment: same amount first (nearest in time wins when several are the same), then amounts within $2 and within an hour, shown as "close". Clover has no names, so
// amount is the key and time is only a tie-break. Anything left over on either side is listed.
function matchPayments(clv, trk) {
  const left = trk.filter((r) => r.method === "card").map((r) => ({ ...r })), used = new Set(), matched = [], cloverLeft = [];
  const gap = (c, r) => (r.at ? Math.abs(c.at - Date.parse(r.at)) : Infinity), cents = (n) => Math.round(n * 100);
  const take = (c, test) => { let best = -1, bg = Infinity; left.forEach((r, i) => { if (used.has(i) || !test(r)) return; const g = gap(c, r); if (best < 0 || g < bg) { best = i; bg = g; } }); return best; };
  const pend = [];
  clv.forEach((c) => { const i = take(c, (r) => cents(r.amount) === cents(c.amount)); if (i >= 0) { used.add(i); matched.push({ clover: c, job: left[i], minutesApart: left[i].at ? Math.round(Math.abs(c.at - Date.parse(left[i].at)) / 60000) : null, close: false, amountDiff: 0 }); } else pend.push(c); });
  pend.forEach((c) => { const i = take(c, (r) => r.at && Math.abs(cents(r.amount) - cents(c.amount)) <= 200 && Math.abs(c.at - Date.parse(r.at)) <= 3600000); if (i >= 0) { used.add(i); matched.push({ clover: c, job: left[i], minutesApart: Math.round(Math.abs(c.at - Date.parse(left[i].at)) / 60000), close: true, amountDiff: Math.round((c.amount - left[i].amount) * 100) / 100 }); } else cloverLeft.push(c); });
  return { matched: matched.sort((a, b) => a.clover.at - b.clover.at), cloverOnly: cloverLeft, trackerOnly: left.filter((_, i) => !used.has(i)) };
}
// TEST SITE ONLY: a pretend Clover with a payment for every card job (a couple of minutes after it was marked paid) plus, on today only, one extra $60 payment so a mismatch can be seen. It never leaves the server.
function cloverFakeDay(db, date) {
  const rows = trackerPaymentsDay(db, date).filter((r) => r.method === "card"), extra = date === EASTERN_DAY_FMT.format(new Date()), base = Date.parse(startOfDayEastern(date)) + 13 * 3600000;
  const list = rows.map((r, i) => ({ id: "f" + i, at: r.at ? Date.parse(r.at) + 120000 : base + i * 60000, amount: r.amount, tip: 0 })); if (extra) list.push({ id: "fx", at: base + 3600000, amount: 60, tip: 0 });
  const total = Math.round(list.reduce((t, p) => t + p.amount, 0) * 100) / 100;
  return { cardSales: total, cardTips: 0, cardTax: Math.round(total * 6) / 100, cardCount: list.length, cashRung: 0, cashCount: 0, otherRung: 0, otherCount: 0, refunds: 0, refundCount: 0, cardPayments: list };
}
const cloverCache = new Map();
const dayBounds = (date) => { const next = new Date(date + "T12:00:00Z"); next.setUTCDate(next.getUTCDate() + 1); return [Date.parse(startOfDayEastern(date)), Date.parse(startOfDayEastern(next.toISOString().slice(0, 10)))]; };
async function cloverCheckFor(date) {
  const db = loadDB(), fake = STAGING && !process.env.CLOVER_BASE;
  if (!fake && !cloverReady()) return { configured: false, date };
  const key = date + "|" + (fake ? "fake" : cloverCfg().merchantId), hit = cloverCache.get(key); if (hit && Date.now() - hit.at < 45000 && !fake) return hit.v;
  const [lo, hi] = dayBounds(date), c = fake ? cloverFakeDay(db, date) : await clover.cloverDay(cloverCfg(), lo, hi), t = trackerCardDay(db, date);
  const cloverNet = Math.round((c.cardSales - c.refunds) * 100) / 100, diff = Math.round((cloverNet - t.cardTotal) * 100) / 100, rows = trackerPaymentsDay(db, date);
  const { cardPayments, ...cs } = c;
  const v = { configured: true, fake, date, clover: { ...cs, net: cloverNet }, tracker: t, diff, matches: Math.abs(diff) <= 1, match: matchPayments(cardPayments || [], rows), payments: rows };
  if (!fake) cloverCache.set(key, { at: Date.now(), v }); return v;
}
const cloverDateOk = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || "")) && !isNaN(Date.parse(d));
const cloverTodayET = () => EASTERN_DAY_FMT.format(new Date());
app.get("/api/owner/clover/config", requireOwner, (req, res) => {
  const c = cloverCfg(); res.json({ merchantId: c.merchantId, tokenSet: !!c.token, tokenTail: c.token ? c.token.slice(-4) : "", staging: STAGING && !process.env.CLOVER_BASE });
});
app.put("/api/owner/clover/config", requireOwner, (req, res) => {
  const b = req.body || {}, db = loadDB(), cur = db.clover || {}, mid = String(b.merchantId == null ? cur.merchantId || "" : b.merchantId).trim().toUpperCase().slice(0, 40);
  if (mid && clover.looksLikeProcessorMid(mid)) return res.status(400).json({ error: "That looks like the card processing MID (all numbers). Clover's own merchant ID is 13 letters and numbers, in the web address of the Clover dashboard (clover.com/dashboard/m/...)." });
  if (mid && !clover.validMerchantId(mid)) return res.status(400).json({ error: "Clover's merchant ID is 13 capital letters and numbers." });
  const token = b.clearToken ? "" : (String(b.token || "").trim().slice(0, 200) || cur.token || "");
  db.clover = { merchantId: mid, token }; logAudit(db, req, { id: "", car: "Shop details" }, "Clover connection changed", "", [mid !== (cur.merchantId || "") ? "merchant ID" : "", token !== (cur.token || "") ? (token ? "token set" : "token removed") : ""].filter(Boolean).join(", ") || "no change");
  saveDB(db); cloverCache.clear(); res.json({ ok: true });
});
app.post("/api/owner/clover/test", requireOwner, async (req, res) => {
  if (STAGING && !process.env.CLOVER_BASE) return res.json({ ok: true, fake: true });
  if (!cloverReady()) return res.status(400).json({ error: "Save the merchant ID and the token first." });
  try { await clover.cloverPing(cloverCfg()); res.json({ ok: true }); } catch (e) { res.status(502).json({ error: e.message || "Clover didn't answer." }); }
});
app.get("/api/owner/clover/check", requireOwner, async (req, res) => {
  const date = cloverDateOk(req.query.date) ? req.query.date : cloverTodayET();
  try { res.json(await cloverCheckFor(date)); } catch (e) { res.status(502).json({ error: e.message || "Clover didn't answer." }); }
});
app.get("/api/owner/payments", requireOwner, (req, res) => res.json({ date: cloverDateOk(req.query.date) ? req.query.date : cloverTodayET(), rows: trackerPaymentsDay(loadDB(), cloverDateOk(req.query.date) ? req.query.date : cloverTodayET()) }));
// ---- Dashboard over a range of days ----
// One row per day: Clover card (net of refunds) next to the tracker's card total, plus the tracker's cash taken in, cash spent, card spending and what was deposited at the bank. Clover only serves about the last 90
// days, so each finished day's Clover numbers are SAVED here (db.cloverDays) the first time they are read, and the history stays after Clover stops serving it. Yesterday and the day before are re-read each time
// (a refund or a late batch can still change them). Today is always live.
const CLOVER_WINDOW_DAYS = 88;
const etDaysBetween = (from, to) => { const out = []; const d = new Date(from + "T12:00:00Z"), end = new Date(to + "T12:00:00Z"); for (let n = 0; d <= end && n < 400; n++) { out.push(d.toISOString().slice(0, 10)); d.setUTCDate(d.getUTCDate() + 1); } return out; };
const etAdd = (date, n) => { const d = new Date(date + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
async function cloverSnapshotDays(days) {            // fetch these days from Clover in one go, store the finished ones; returns { date: snapshot } for all of them
  const fake = STAGING && !process.env.CLOVER_BASE, out = {}; if (!days.length) return out;
  if (fake) { const db = loadDB(); days.forEach((d) => { const { cardPayments, ...c } = cloverFakeDay(db, d); out[d] = { ...c, net: Math.round((c.cardSales - c.refunds) * 100) / 100 }; }); return out; }
  const [lo] = dayBounds(days[0]), [, hi] = dayBounds(days[days.length - 1]), raw = await clover.cloverFetch(cloverCfg(), lo, hi);
  const by = {}; days.forEach((d) => { by[d] = { payments: [], refunds: [] }; });
  raw.payments.forEach((p) => { const d = EASTERN_DAY_FMT.format(new Date(Number(p.createdTime) || 0)); if (by[d]) by[d].payments.push(p); });
  raw.refunds.forEach((r) => { const d = EASTERN_DAY_FMT.format(new Date(Number(r.createdTime) || 0)); if (by[d]) by[d].refunds.push(r); });
  const today = cloverTodayET(), db = loadDB(); db.cloverDays = db.cloverDays || {}; let saved = false;
  days.forEach((d) => { const sm = clover.summarize(by[d].payments, by[d].refunds); out[d] = { ...sm, net: Math.round((sm.cardSales - sm.refunds) * 100) / 100 }; if (d < today) { db.cloverDays[d] = { ...out[d], savedAt: new Date().toISOString() }; saved = true; } });
  if (saved) saveDB(db); return out;
}
async function cloverDaysFor(days) {                 // saved copies first; only ask Clover for what is missing, recent, or today
  const fake = STAGING && !process.env.CLOVER_BASE; if (!fake && !cloverReady()) return { configured: false, days: {} };
  const db = loadDB(), saved = db.cloverDays || {}, today = cloverTodayET(), fresh = new Set([today, etAdd(today, -1), etAdd(today, -2)]), earliest = etAdd(today, -CLOVER_WINDOW_DAYS), out = {}, need = [];
  days.forEach((d) => { if (d < today && saved[d] && !fresh.has(d)) out[d] = saved[d]; else if (d >= earliest || fake) need.push(d); });
  let error = "";
  if (need.length) { try { Object.assign(out, await cloverSnapshotDays(need.sort())); } catch (e) { error = e.message || "Clover didn't answer."; days.forEach((d) => { if (!out[d] && saved[d]) out[d] = saved[d]; }); } }
  return { configured: true, days: out, error, olderThanClover: days.filter((d) => !out[d] && d < earliest).length };
}
app.get("/api/owner/money-range", requireOwner, async (req, res) => {
  const today = cloverTodayET(); let from = cloverDateOk(req.query.from) ? req.query.from : etAdd(today, -6), to = cloverDateOk(req.query.to) ? req.query.to : today;
  if (to > today) to = today; if (from > to) from = to; if (etDaysBetween(from, to).length > 366) from = etAdd(to, -365);
  const days = etDaysBetween(from, to), db = loadDB(), cl = await cloverDaysFor(days), by = {}, allRows = trackerPaymentRows(db);
  days.forEach((d) => { by[d] = { date: d, cashIn: 0, cashOut: 0, cardSpend: 0, deposits: 0 }; });
  const deposits = [];
  (db.cashEntries || []).forEach((e) => { const d = EASTERN_DAY_FMT.format(new Date(e.timestamp)), r = by[d]; if (!r) return; const a = Number(e.amount) || 0;
    if (e.type === "cashIn") r.cashIn += a; else if (e.type === "cashOut") r.cashOut += a; else if (e.type === "cardExpense") r.cardSpend += a;
    else if (e.type === "bankDeposit" && !e.notCash) { r.deposits += a; deposits.push({ id: e.id, at: e.timestamp, amount: a, by: e.enteredByName || "", flagged: !!e.flagged, flagReason: e.flagReason || "", hasSlip: !!e.receiptPhoto, slipSeen: Array.isArray(e.receiptAmounts) ? e.receiptAmounts.slice(0, 6) : [] }); } });
  const rows = days.map((d) => { const t = trackerCardDay(db, d, allRows), c = cl.days[d] || null, r = by[d], rd = (n) => Math.round(n * 100) / 100;
    return { date: d, trackerCard: t.cardTotal, trackerCardJobs: t.jobs, cloverNet: c ? c.net : null, cloverCount: c ? c.cardCount : null, cloverTips: c ? c.cardTips : null, cloverCash: c ? c.cashRung : null, diff: c ? rd(c.net - t.cardTotal) : null, cashIn: rd(r.cashIn), cashOut: rd(r.cashOut), cardSpend: rd(r.cardSpend), deposits: rd(r.deposits) }; });
  const sum = (k) => Math.round(rows.reduce((t, r) => t + (r[k] || 0), 0) * 100) / 100, sumC = Math.round(rows.filter((r) => r.cloverNet != null).reduce((t, r) => t + r.cloverNet, 0) * 100) / 100;
  const allSum = (t) => db.cashEntries.filter((e) => e.type === t && !(t === "bankDeposit" && e.notCash)).reduce((a, e) => a + (Number(e.amount) || 0), 0);
  // Side by side by KIND of money, over the days that have Clover numbers (so both sides cover the same days): how many card payments and how much, cash, refunds, tips, and the total taken.
  const used = new Set(cl.configured ? rows.filter((r) => r.cloverNet != null).map((r) => r.date) : days), rdn = (n) => Math.round(n * 100) / 100;
  const trk = { cardCount: 0, cardAmount: 0, cashCount: 0, cashAmount: 0, tips: 0 }; allRows.forEach((r) => { if (!used.has(r.day)) return; if (r.method === "card") { trk.cardCount++; trk.cardAmount += r.amount; } else { trk.cashCount++; trk.cashAmount += r.amount; } });
  (db.tips || []).forEach((t) => { if (used.has(EASTERN_DAY_FMT.format(new Date(t.timestamp || t.date)))) trk.tips += Number(t.amount) || 0; });
  Object.keys(trk).forEach((k) => { trk[k] = rdn(trk[k]); });
  let clv = null; if (cl.configured) { clv = { cardCount: 0, cardAmount: 0, refundCount: 0, refundAmount: 0, cashCount: 0, cashAmount: 0, tips: 0, otherCount: 0, otherAmount: 0 }; used.forEach((d) => { const c = cl.days[d]; if (!c) return; clv.cardCount += c.cardCount || 0; clv.cardAmount += c.cardSales || 0; clv.refundCount += c.refundCount || 0; clv.refundAmount += c.refunds || 0; clv.cashCount += c.cashCount || 0; clv.cashAmount += c.cashRung || 0; clv.tips += c.cardTips || 0; clv.otherCount += c.otherCount || 0; clv.otherAmount += c.otherRung || 0; }); Object.keys(clv).forEach((k) => { clv[k] = rdn(clv[k]); }); }
  const category = { days: used.size, excludedDays: days.length - used.size, tracker: trk, clover: clv };
  res.json({ category, fake: STAGING && !process.env.CLOVER_BASE, from, to, rows, deposits: deposits.sort((a, b) => b.at.localeCompare(a.at)), cloverConfigured: cl.configured, cloverError: cl.error || "", cloverMissingDays: rows.filter((r) => r.cloverNet == null).length, olderThanClover: cl.olderThanClover || 0,
    totals: { trackerCard: sum("trackerCard"), cloverNet: sumC, diff: Math.round((sumC - rows.filter((r) => r.cloverNet != null).reduce((t, r) => t + r.trackerCard, 0)) * 100) / 100, cashIn: sum("cashIn"), cashOut: sum("cashOut"), cardSpend: sum("cardSpend"), deposits: sum("deposits") },
    drawerNow: Math.round(((Number(db.cashOpeningBalance) || 0) + allSum("cashIn") - allSum("cashOut") - allSum("bankDeposit")) * 100) / 100 });
});
// Keep a saved copy of each finished day even when nobody opens the screen (Clover forgets after about 90 days).
setTimeout(() => { const run = async () => { if (!cloverReady()) return; try { const t = cloverTodayET(); await cloverDaysFor(etDaysBetween(etAdd(t, -5), t)); } catch (e) { /* the screen shows the problem when someone looks */ } }; run(); setInterval(run, 6 * 3600000); }, 90000);
// For the combined rep tracker (owner phone alerts and the all-shops view). Same shared secret as the other cross-location routes.
app.get("/api/cross-location/clover-check", async (req, res) => {
  if (!crossSecretOk(req)) return res.status(401).json({ error: "Wrong secret." });
  const date = cloverDateOk(req.query.date) ? req.query.date : cloverTodayET();
  try { const { match, payments, ...lite } = await cloverCheckFor(date); res.json({ ok: true, ...lite, unmatched: match ? { cloverOnly: match.cloverOnly.length, trackerOnly: match.trackerOnly.length } : undefined }); } catch (e) { res.json({ ok: true, configured: true, date, error: e.message || "Clover didn't answer." }); }
});
// ---------- Duplicate report: every customer who has more than one opportunity or appointment that looks like the same thing ----------
// It only READS GHL. Each group says which record to KEEP and what to do with the rest, and whether that is SAFE to do without a person looking or needs a REVIEW first.
// The same lists download as CSV files so they can be handed to GHL's own AI for the clean-up.
let dupScan = { running: false, progress: "", startedAt: null, finishedAt: null, result: null };
async function runDupScan() {
  if (dupScan.running || !ghlConfigured()) return;
  dupScan = { running: true, progress: "Reading GHL's pipelines...", startedAt: new Date().toISOString(), finishedAt: null, result: dupScan.result };
  const problems = [], sleep = (ms) => new Promise((r) => setTimeout(r, ms)), enc = encodeURIComponent, DAY = 86400000, now = Date.now();
  try {
    const pipes = {}, stages = {};
    try { const r = await ghlValueCall("GET", `/opportunities/pipelines?locationId=${enc(GHL_LOCATION_ID)}`); ((r.data && r.data.pipelines) || []).forEach((p) => { pipes[p.id] = p.name; (p.stages || []).forEach((st) => { stages[st.id] = st.name; }); }); } catch (e) { /* names are a nicety */ }
    // 1) every opportunity in the location
    const opps = [], seenOpp = new Set(); let after = null;
    for (let page = 1; page <= 200; page++) {
      dupScan.progress = `Reading opportunities (${opps.length} so far)...`;
      const q = `/opportunities/search?location_id=${enc(GHL_LOCATION_ID)}&status=all&limit=100` + (after ? `&startAfter=${enc(after.startAfter)}&startAfterId=${enc(after.startAfterId)}` : `&page=${page}`);
      let r; try { r = await ghlValueCall("GET", q); } catch (e) { problems.push("Couldn't reach GHL while reading opportunities."); break; }
      if (!r.ok) { problems.push(`GHL said ${r.status} while reading opportunities.`); break; }
      const list = (r.data && r.data.opportunities) || []; let fresh = 0;
      list.forEach((o) => { if (o.id && !seenOpp.has(o.id)) { seenOpp.add(o.id); opps.push(o); fresh++; } });
      const m = r.data && r.data.meta; after = m && m.startAfterId && m.startAfter != null ? { startAfter: m.startAfter, startAfterId: m.startAfterId } : null;
      if (!fresh || list.length < 100) break;
      await sleep(250);
    }
    const db = loadDB(), linked = new Set(), nameOf = {}, phoneOf = {};
    db.sales.forEach((x) => { [x.ghlOpportunityId, x.ghlAppointmentId].filter(Boolean).forEach((i) => linked.add(String(i).split("~")[0])); if (x.contactId) { if (x.customerName && !nameOf[x.contactId]) nameOf[x.contactId] = x.customerName; if (x.customerPhone && !phoneOf[x.contactId]) phoneOf[x.contactId] = x.customerPhone; } });
    const cOf = (o) => o.contactId || (o.contact && o.contact.id) || "";
    opps.forEach((o) => { const c = cOf(o); if (c && o.contact) { if (o.contact.name && !nameOf[c]) nameOf[c] = o.contact.name; if (o.contact.phone && !phoneOf[c]) phoneOf[c] = o.contact.phone; } });
    const cTime = (o) => { const t = Date.parse(o.createdAt || o.dateAdded || ""); return isNaN(t) ? 0 : t; }, val = (o) => Number(o.monetaryValue) || 0, isOpen = (o) => !o.status || String(o.status).toLowerCase() === "open";
    const link = (c) => c ? `https://app.gohighlevel.com/v2/location/${enc(GHL_LOCATION_ID)}/contacts/detail/${enc(c)}` : "";
    // opportunities: the same customer, in the same pipeline, made within 3 days of each other
    const oppGroups = [], byKey = new Map();
    opps.forEach((o) => { const c = cOf(o); if (!c) return; const k = c + "|" + (o.pipelineId || ""); if (!byKey.has(k)) byKey.set(k, []); byKey.get(k).push(o); });
    let repeatCustomers = 0;
    byKey.forEach((list, k) => {
      if (list.length < 2) return; list.sort((a, b) => cTime(a) - cTime(b));
      const clusters = []; list.forEach((o) => { const last = clusters[clusters.length - 1]; if (last && cTime(o) - cTime(last[last.length - 1]) <= LEAD_GAP_MS) last.push(o); else clusters.push([o]); });
      if (clusters.length > 1) repeatCustomers++;
      clusters.filter((c) => c.length > 1).forEach((cl) => {
        const won = (o) => String(o.status || "").toLowerCase() === "won" ? 1 : 0, keep = cl.slice().sort((a, b) => won(b) - won(a) || cTime(a) - cTime(b) || (b.source ? 1 : 0) - (a.source ? 1 : 0) || val(b) - val(a))[0], c = cOf(keep);       // the OLDEST is kept (the ad's: it is the one the tracker puts the value on), unless one was won
        const rows = cl.map((o) => {
          const base = { id: o.id, name: o.name || "", value: val(o), status: String(o.status || "open"), pipeline: pipes[o.pipelineId] || o.pipelineId || "", stage: stages[o.pipelineStageId] || "", created: o.createdAt || "", source: o.source || "" };
          if (o === keep) return { ...base, action: "KEEP", reason: won(o) ? "The one to keep: it is the won one" : "The one to keep: the oldest (the ad's own opportunity)" };
          const same = val(o) === val(keep), safe = isOpen(o) && (val(o) === 0 || same);
          return { ...base, action: safe ? "DELETE" : "REVIEW", reason: safe ? (val(o) === 0 ? "Extra copy with no value, made within 3 days of the one to keep" : "Extra copy with the same value, made within 3 days of the one to keep") : (!isOpen(o) ? `This one is ${base.status}, so look at it first` : val(o) > val(keep) ? "This newer copy holds a higher value than the oldest one, so look at it first (the value may need moving)" : "This one has a different value than the one to keep, so look at it first") };
        });
        oppGroups.push({ contactId: c, customer: nameOf[c] || "", phone: phoneOf[c] || "", link: link(c), verdict: rows.every((r) => r.action !== "REVIEW") ? "SAFE" : "REVIEW", rows });
      });
    });
    // 2) appointments on every calendar, two weeks back to two months ahead
    dupScan.progress = "Reading appointments...";
    const cals = new Set([...redoCalendarSet(db), ...String(process.env.GHL_SWEEP_CALENDARS || "").split(",").map((x) => x.trim()).filter(Boolean)]);
    db.sales.forEach((x) => { if (x.calendarId && Date.parse(x.date) > now - 120 * DAY) cals.add(String(x.calendarId)); });
    const evs = [], seenEv = new Set(), from = now - 14 * DAY, to = now + 60 * DAY, headers = { Authorization: `Bearer ${GHL_API_TOKEN}`, Version: "2021-04-15", Accept: "application/json" };
    for (const calId of cals) for (let t = from; t < to; t += 28 * DAY) {
      try { const r = await fetch(`${GHL_API_BASE}/calendars/events?locationId=${enc(GHL_LOCATION_ID)}&calendarId=${enc(calId)}&startTime=${t}&endTime=${Math.min(t + 28 * DAY, to)}`, { headers, signal: AbortSignal.timeout(20000) }); const b = await r.json().catch(() => null); if (!r.ok || !b) { problems.push(`GHL said ${r.status} for one calendar.`); continue; } (b.events || []).forEach((e) => { if (e.id && !seenEv.has(String(e.id))) { seenEv.add(String(e.id)); evs.push({ ...e, id: String(e.id), calendarId: e.calendarId || calId }); } }); } catch (e) { problems.push("A calendar couldn't be read."); }
      await sleep(150);
    }
    const live = evs.filter((e) => !evCancelled(e) && e.contactId && !isNaN(evStartMs(e))), apptGroups = [], byContact = new Map();
    live.forEach((e) => { if (!byContact.has(e.contactId)) byContact.set(e.contactId, []); byContact.get(e.contactId).push(e); });
    const normTitle = (t) => String(t || "").toLowerCase().replace(/^(reschedule\w*|dg|ja|fk|kq)\s+/g, "").replace(/[^a-z0-9]/g, "");
    const evMade = (e) => { const t = Date.parse(e.dateAdded || e.createdAt || ""); return isNaN(t) ? evStartMs(e) : t; };
    byContact.forEach((list, c) => {
      list.sort((a, b) => evStartMs(a) - evStartMs(b));
      const used = new Set(), mkRows = (cl, why, safeOk) => {
        const lk = cl.filter((e) => linked.has(e.id)), keep = (lk.length === 1 ? lk[0] : cl.slice().sort((a, b) => evMade(a) - evMade(b))[0]), twoLinked = lk.length > 1;
        const rows = cl.map((e) => ({ id: e.id, name: e.title || "", status: String(e.appointmentStatus || e.status || ""), start: normalizeDate(e.startTime) || "", calendar: e.calendarId || "", created: e.dateAdded || e.createdAt || "", linkedInTracker: linked.has(e.id), action: e === keep ? "KEEP" : (safeOk && !twoLinked && !linked.has(e.id) ? "CANCEL" : "REVIEW"), reason: e === keep ? (lk.length === 1 ? "The one the tracker is linked to" : "The earliest booked") : (twoLinked ? "The tracker is linked to more than one of these, so look first" : !safeOk ? why : linked.has(e.id) ? "The tracker is linked to this one, so look first" : "Same customer at the same time as the one to keep") }));
        apptGroups.push({ contactId: c, customer: nameOf[c] || "", phone: phoneOf[c] || "", link: link(c), type: safeOk ? "same time" : "same title, different time", verdict: rows.every((r) => r.action !== "REVIEW") ? "SAFE" : "REVIEW", rows });
      };
      for (let i = 0; i < list.length; i++) { if (used.has(list[i].id)) continue; const cl = [list[i]]; for (let j = i + 1; j < list.length; j++) if (!used.has(list[j].id) && Math.abs(evStartMs(list[j]) - evStartMs(cl[0])) <= 5 * 60000) cl.push(list[j]); if (cl.length > 1) { cl.forEach((e) => used.add(e.id)); mkRows(cl, "", true); } }
      const rest = list.filter((e) => !used.has(e.id)), byTitle = new Map();
      rest.forEach((e) => { const k = EASTERN_DAY_FMT.format(new Date(evStartMs(e))) + "|" + normTitle(e.title); if (normTitle(e.title).length < 6) return; if (!byTitle.has(k)) byTitle.set(k, []); byTitle.get(k).push(e); });
      byTitle.forEach((cl) => { if (cl.length > 1) mkRows(cl, "Same car and day but a different time: possibly the old time of a reschedule, look first", false); });
    });
    // 3) the tracker's own jobs: the same customer at the same time
    const trackerGroups = [], jobsBy = new Map();
    db.sales.filter((x) => x.status !== "cancelled" && !x.isRedo && x.contactId && !isNaN(Date.parse(x.date))).forEach((x) => { if (!jobsBy.has(x.contactId)) jobsBy.set(x.contactId, []); jobsBy.get(x.contactId).push(x); });
    jobsBy.forEach((list, c) => { list.sort((a, b) => Date.parse(a.date) - Date.parse(b.date)); const used = new Set(); for (let i = 0; i < list.length; i++) { if (used.has(list[i].id)) continue; const cl = [list[i]]; for (let j = i + 1; j < list.length; j++) if (!used.has(list[j].id) && Math.abs(Date.parse(list[j].date) - Date.parse(cl[0].date)) <= 5 * 60000) cl.push(list[j]); if (cl.length > 1) { cl.forEach((x) => used.add(x.id)); trackerGroups.push({ contactId: c, customer: nameOf[c] || "", phone: phoneOf[c] || "", link: link(c), verdict: "REVIEW", rows: cl.map((x) => ({ id: x.id, name: x.car || "", status: x.status || "pending", start: x.date, paid: !!x.paid, action: "REVIEW", reason: "Two jobs for this customer at the same time: merge them on the job screen if they are the same car" })) }); } } });
    const sum = (g) => ({ groups: g.length, safeGroups: g.filter((x) => x.verdict === "SAFE").length, reviewGroups: g.filter((x) => x.verdict !== "SAFE").length, customers: new Set(g.map((x) => x.contactId)).size, extraRecords: g.reduce((n, x) => n + x.rows.filter((r) => r.action !== "KEEP").length, 0) });
    dupScan.result = { shop: SHOP_LOCATION_LABEL, scannedAt: new Date().toISOString(), problems: [...new Set(problems)].slice(0, 4), scanned: { opportunities: opps.length, appointments: live.length, trackerJobs: [...jobsBy.values()].reduce((n, l) => n + l.length, 0) }, repeatCustomers,
      opportunities: { ...sum(oppGroups), list: oppGroups }, appointments: { ...sum(apptGroups), list: apptGroups }, tracker: { ...sum(trackerGroups), list: trackerGroups } };
  } catch (e) { dupScan.result = { ...(dupScan.result || {}), error: "The scan stopped: " + (e.message || "unknown error") }; }
  dupScan.running = false; dupScan.finishedAt = new Date().toISOString(); dupScan.progress = "";
}
const csvCell = (v) => { let t = String(v == null ? "" : v); if (/^[=+\-@]/.test(t) && !/^[+-]?\d/.test(t)) t = "'" + t; return /[",\r\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
function dupCsv(result, kind) {
  const head = ["group", "kind", "group_verdict", "recommended_action", "customer_name", "phone", "contact_id", "record_id", "record_name", "status", "value", "pipeline", "stage", "created", "appointment_start", "calendar_id", "linked_in_tracker", "source", "reason", "contact_link"], out = [head.join(",")];
  const kinds = kind === "all" ? ["opportunities", "appointments", "tracker"] : [kind], one = { opportunities: "opportunity", appointments: "appointment", tracker: "tracker job" };
  kinds.forEach((k) => ((result[k] && result[k].list) || []).forEach((g, i) => g.rows.forEach((r) => out.push([`${one[k][0].toUpperCase()}${i + 1}`, one[k], g.verdict, r.action, g.customer, g.phone, g.contactId, r.id, r.name, r.status, r.value != null ? r.value : "", r.pipeline || "", r.stage || "", r.created || "", r.start || "", r.calendar || "", r.linkedInTracker == null ? "" : (r.linkedInTracker ? "yes" : "no"), r.source || "", r.reason, g.link].map(csvCell).join(",")))));
  return out.join("\r\n") + "\r\n";
}
app.post("/api/owner/ghl-duplicates/scan", requireOwner, (req, res) => { if (!ghlConfigured()) return res.status(400).json({ error: "This shop isn't connected to GHL." }); runDupScan().catch(() => { dupScan.running = false; }); res.json({ started: true }); });
app.get("/api/owner/ghl-duplicates", requireOwner, (req, res) => { res.set("Cache-Control", "no-store"); res.json({ configured: ghlConfigured(), running: dupScan.running, progress: dupScan.progress, startedAt: dupScan.startedAt, finishedAt: dupScan.finishedAt, result: dupScan.result }); });
app.get("/api/owner/ghl-duplicates.csv", requireOwner, (req, res) => {
  const kind = ["opportunities", "appointments", "tracker", "all"].includes(req.query.kind) ? req.query.kind : "all";
  if (!dupScan.result || dupScan.result.error) return res.status(404).send("Run the scan first.");
  const day = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" }), shop = String(SHOP_LOCATION_LABEL).replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "");
  res.set({ "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="duplicates-${kind}-${shop}-${day}.csv"`, "Cache-Control": "no-store" }); res.send("﻿" + dupCsv(dupScan.result, kind));
});
app.get("/api/owner/ghl-value-log", requireOwner, (req, res) => {
  const db = loadDB(), mode = valueMode();
  const near = db.sales.filter((s) => { const t = Date.parse(s.date); return !s.isRedo && !redoFree(s) && s.status !== "cancelled" && s.status !== "no_show" && saleTotal(s) > 0 && !isNaN(t) && Math.abs(Date.now() - t) <= VALUE_DAYS * 86400000; });
  const noContact = near.filter((s) => !s.contactId);
  res.json({ mode, sweeping: valueSweeping, from: valueFromStr() || null, connected: !!(GHL_API_TOKEN && GHL_LOCATION_ID), jobs: near.slice(0, 6).map((s) => ({ name: s.customerName || "", car: s.car || "", total: saleTotal(s), contact: s.contactId ? String(s.contactId).slice(0, 12) + (String(s.contactId).length > 12 ? "..." : "") : "(none)", eligible: valueEligible(s), waiting: mode === "off" ? false : valueEligible(s) && valueNeeds(s, mode, db), logged: s.ghlValueLogged === undefined ? null : s.ghlValueLogged, sent: s.ghlValueSent === undefined ? null : s.ghlValueSent, skipKey: s.ghlValueSkipKey || null })), counts: { priced: near.length, noContact: noContact.length, sample: noContact.slice(0, 3).map((s) => s.customerName || s.car || "") }, waiting: mode === "off" ? 0 : db.sales.filter((s) => valueEligible(s) && valueNeeds(s, mode, db)).length, log: (db.ghlValueLog || []).slice(0, 100) });
});
// "Re-check everything": a normal pass does 15 jobs every 5 minutes, which is slow after a cleanup. This keeps going back to back (a short pause between passes, so GHL is never hammered) until nothing is left to check.
async function runValueSweep() {
  if (valueSweeping) return; valueSweeping = true;
  const nap = (ms) => new Promise((ok) => setTimeout(ok, ms));
  try { for (let i = 0; i < 80; i++) { const r = await runValueSync(true); if (r && r.skipped) { if (valueBusy) { await nap(5000); continue; } break; } if (!r || !r.checked) break; await nap(2000); } }
  catch (e) { console.error("value sweep failed:", e.message); } finally { valueSweeping = false; }
}
app.post("/api/owner/ghl-value-run", requireOwner, async (req, res) => {
  if (valueMode() === "off") return res.status(400).json({ error: "This is turned off. Switch it to log or on in Shop details first." });
  Date.now() < valueBackoffUntil && (valueBackoffUntil = 0);
  const body = req.body || {}, from = body.from ? String(body.from) : "";
  if (from && !(/^\d{4}-\d{2}-\d{2}$/.test(from) && !isNaN(Date.parse(from)))) return res.status(400).json({ error: "The date must look like 2026-12-01." });
  if (body.reset) {
    // "Re-check from this date": the date also becomes this shop's start date, and only jobs on or after it are cleared and looked at again.
    const d = loadDB(), cut = from ? Date.parse(startOfDayEastern(from)) : 0;
    if (from) { d.shopSettings = { ...(d.shopSettings || {}), valueFrom: from }; logAudit(d, req, { id: "", car: "GHL values" }, "GHL values start date", "", from); }
    let n = 0; d.sales.forEach((x) => { if (!cut || Date.parse(x.date) >= cut) { n++; delete x.ghlValueSent; delete x.ghlValueLogged; delete x.ghlValueSkipKey; delete x.ghlValueSkipAt; } });
    saveDB(d); runValueSweep(); return res.json({ ok: true, sweeping: true, jobs: n });
  }
  const r = await runValueSync(true); res.json({ ok: true, ...r });
});

async function runTitleSync() {
  if (!GHL_API_TOKEN || !GHL_LOCATION_ID) return { skipped: true, reason: "GHL API not configured on this deployment." };
  const now = new Date();
  const horizon = new Date(now.getTime() + 21 * 24 * 60 * 60 * 1000); // next 3 weeks
  // Which jobs to look at, worked out from whatever the database holds at the moment it is asked.
  const pick = (db) => {
  const upcoming = db.sales.filter((s) =>
    s.contactId && ["arrived", "no_show", "cancelled"].indexOf(s.status) === -1 &&
    !isNaN(new Date(s.date).getTime()) && new Date(s.date) >= now && new Date(s.date) <= horizon
  );
  // Also any job still missing its price from the last 45 days, even if it has already happened: the team often puts the price in
  // the GHL title only after the car has been serviced, and GHL never announces a title edit. Matching to the right appointment is
  // as strict as ever (its own appointment id, or its exact start time), so a job it can't identify is simply left alone.
  const lookback = new Date(now.getTime() - 45 * 24 * 60 * 60 * 1000);
  const unpriced = db.sales.filter((s) =>
    s.contactId && s.status !== "cancelled" && !s.isRedo && !(parseFloat(s.basePrice) > 0) && !s.priceLocked &&
    !isNaN(new Date(s.date).getTime()) && new Date(s.date) >= lookback && new Date(s.date) <= horizon
  );
  const candidates = Array.from(new Map(upcoming.concat(unpriced).map((s) => [s.id, s])).values());
  const byContact = {};
  candidates.forEach((s) => { (byContact[s.contactId] = byContact[s.contactId] || []).push(s); });
  return { candidates, byContact };
  };
  // STEP 1: ask GHL about every customer. This takes minutes on a busy shop, and NO database copy is held while it waits: an old version of this loaded the data first and saved it again at the end,
  // which wiped any Arrived / Complete / Paid a manager tapped in the meantime (it "switched back by itself").
  const fetched = {};
  for (const contactId of Object.keys(pick(loadDB()).byContact)) {
    try {
      const apptUrl = `${GHL_API_BASE}/contacts/${contactId}/appointments`;
      const apptRes = await fetch(apptUrl, { headers: { Authorization: `Bearer ${GHL_API_TOKEN}`, Version: "2021-07-28", Accept: "application/json" } });
      const apptBody = await apptRes.json().catch(() => null);
      const events = (apptBody && apptBody.events) || [];
      if (events.length) fetched[contactId] = events;
    } catch (e) { /* one bad lookup shouldn't stop the whole run */ }
    await new Promise((r) => setTimeout(r, 200)); // same pacing as the bulk import - stays well under GHL's rate limits
  }
  // STEP 2: load the CURRENT data, apply what GHL said, save, with nothing awaited in between.
  const db = loadDB(), { candidates, byContact } = pick(db);
  let checked = 0, updated = 0, ambiguous = 0;
  for (const [contactId, jobs] of Object.entries(byContact)) {
    try {
      const events = fetched[contactId]; if (!events) continue;
      const taken = new Set();
      for (const sale of jobs) {
        if (sale.titleLocked || sale.ghlPush) continue; // edited by hand in the tracker, or a change still on its way to GHL: the tracker's title wins until it is sent
        const appt = appointmentForJob(sale, events, jobs, now);
        if (!appt) { ambiguous += 1; continue; } // can't tell which appointment is this job's: leave it alone
        if (appt.id) { if (taken.has(appt.id)) { ambiguous += 1; continue; } taken.add(appt.id); } // one appointment can only belong to one job
        checked++;
        const title = String(appt.title || "").trim();
        if (title && title !== sale.car) {
          const before = sale.car;
          sale.car = title;
          applyTitleRules(db, sale, { allowClosed: true, zeroWhenUnpriced: true, actor: "Auto-sync (GHL)" });
          creditFollowsTitle(db, GHL_SYNC, sale, { skipWorked: true });
          if (!db.auditLog) db.auditLog = [];
          db.auditLog.unshift({ id: newId(), timestamp: new Date().toISOString(), actor: "Auto-sync (GHL)", saleId: sale.id, car: sale.car, field: "Car/Title", oldValue: before, newValue: sale.car });
          db.auditLog = db.auditLog.slice(0, AUDIT_KEEP);
          updated++;
        }
      }
      const mirrored = reconcileContact(db, contactId, events); updated += mirrored.titles + mirrored.times + mirrored.calendars + mirrored.merged + mirrored.closes + mirrored.snaps + mirrored.queued; if (mirrored.seen) updated += 0, db.__mirrorSeen = true;
    } catch (e) {
      // one bad lookup shouldn't stop the whole run - just skip it and keep going
    }
  }
  const repriced = backfillTitlePricing(db); // every job picks up the price its title carries, even if the title didn't change
  const reflagged = autoFlagRescheduleFromTitle(db); // a title that now says rescheduled, or an earlier booking that has just turned dead
  if (updated > 0 || repriced > 0 || reflagged > 0 || db.__mirrorSeen) { delete db.__mirrorSeen; saveDB(db); }
  ghlLast = { at: new Date().toISOString(), result: { checked, updated } };
  return { skipped: false, candidateCount: candidates.length, checked, updated, ambiguous, repriced, reflagged };
}

// The same booking twice (same customer, same title, same start time, same price, both still open) is ONE appointment that reached us under two ids, for example after being moved
// to another calendar. It is folded together automatically: when it arrives, at start-up and every 10 minutes, so nobody ever has to find and delete the copy.
// The older job survives (its close time, rep credit, tips, notes and upsells). Two different cars, prices or times are never touched.
function autoMergeDuplicates(db, onlyContactId) {
  const remap = {}, groups = {};
  const open = (s) => !["arrived", "no_show", "cancelled"].includes(s.status || "pending") && !liveJobWorked(s);
  db.sales.filter((s) => open(s) && !s.isRedo && s.car && (!onlyContactId || s.contactId === onlyContactId)).forEach((s) => {
    const who = jobPersonKey(s); if (!who) return;
    const k = [who, normalizeTitle(s.car), Date.parse(s.date), parseFloat(s.basePrice) || 0].join("|");
    (groups[k] = groups[k] || []).push(s);
  });
  let count = 0;
  Object.values(groups).filter((g) => g.length > 1).forEach((g) => {
    g.sort((a, b) => ((a.closedAt || "") < (b.closedAt || "") ? -1 : 1));
    const keep = g[0];
    g.slice(1).forEach((dup) => { const r = mergeJobPair(db, GHL_SYS, dup.id, keep.id, { force: true, label: "Merged back (the same booking arrived twice)" }); if (r.ok) { remap[dup.id] = keep.id; count++; } });
  });
  return { count, remap };
}
// Pairs the shop split earlier ("<id>~earlier-...") that are plainly one edited appointment, by the same two tests as above.
function autoMergeMoved(db, onlyContactId) {
  const remap = {}, sys = { auth: { label: "Auto (same appointment edited)", role: "system" } }; let count = 0;
  db.sales.filter((s) => s.ghlOpportunityId && !String(s.ghlOpportunityId).includes("~") && s.date && (!onlyContactId || s.contactId === onlyContactId) && !liveJobWorked(s)).forEach((later) => {
    const earlier = db.sales.filter((e) => e !== later && String(e.ghlOpportunityId || "").startsWith(`${later.ghlOpportunityId}~earlier-`) && e.date && Date.parse(e.date) < Date.parse(later.date)).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
    if (earlier && later.ghlAppointmentId && earlier.ghlAppointmentId && String(later.ghlAppointmentId) !== String(earlier.ghlAppointmentId)) return;   // GHL says these are two different appointments: that is final
    if (earlier && (earlier.isRedo || later.isRedo)) return;
    if (!earlier || isServiced(earlier) || earlier.status === "cancelled" || !["pending", "no_show", "unconfirmed", undefined, null, ""].includes(earlier.status)) return;
    const stub = !vehicleKey(earlier.car) && vehicleKey(later.car), moved = vehicleKey(earlier.car) && vehicleKey(earlier.car) === vehicleKey(later.car) && serviceCompat(earlier.baseService, later.baseService);
    if (!stub && !moved) return;
    if (isSeparateAppointment(earlier, later.date, later.car, later.calendarId, later.baseService, later.ghlAppointmentId)) return;   // the booking rules said these are two appointments (another calendar, another GHL appointment id, ...): never override that
    const r = mergeJobPair(db, sys, later.id, earlier.id, { force: true, label: "Merged back (the same appointment was edited)" }); if (r.ok) { remap[later.id] = earlier.id; count++; }
  });
  return { count, remap };
}
// "These two are the same appointment": the owner says so, and the newer one is folded into the older (which keeps its original close time and credits).
app.post("/api/manager/jobs/merge", requireOwner, (req, res) => {
  const db = loadDB(), b = req.body || {}, r = mergeJobPair(db, req, b.liveId, b.earlierId, { force: true, label: "Merged back (you said these are the same appointment)" });
  if (!r.ok) return res.status(r.status || 400).json({ error: r.error }); saveDB(db); res.json(r);
});
app.post("/api/owner/auto-clean", requireOwner, (req, res) => { const out = runAutoMerge(); out.titles = runTitleSweep(); res.json(out); });
// ===== WHY IS THE PRICE MISSING =====
// For every job with a sales rep that has no price (the last 30 days and the next 90), say WHY, from what this shop has actually received: no price was written in any title it has seen, or a number is written that the reader can't be
// sure is the price (a model number looks the same), and whether the live link to GHL is connected at all, since without it a price typed into the title in GHL after the booking can never arrive. A job that is only an add-on to another priced job is not counted.
function priceHealth(db) {
  const now = Date.now(), lo = now - 30 * 86400000, hi = now + 90 * 86400000;
  const rows = db.sales.filter((s) => s.salesRepId && s.status !== "cancelled" && !s.isRedo && !s.priceLocked && !((parseFloat(s.basePrice) || 0) > 0) && !redoFree(s) && afterRevenueStart(s, db) && Date.parse(s.date) >= lo && Date.parse(s.date) <= hi).map((s) => {
    const titles = (s.titleLog || []).map((x) => x.t); if (!titles.includes(s.car)) titles.push(s.car);
    const rep = db.salesReps.find((r) => r.id === s.salesRepId);
    return { id: s.id, car: s.car || "", date: s.date, repName: rep ? rep.name : (s.salesRepName || ""), status: s.status || "pending", kind: titles.some(titleMentionsAmount) ? "unsure" : "none", earlier: titles.filter((t) => t !== s.car).slice(-2), readAt: s.titleReadAt || null };
  }).sort((a, b) => (a.date < b.date ? 1 : -1));
  return { location: SHOP_LOCATION_LABEL, configured: ghlConfigured(), lastRunAt: ghlLast.at, total: rows.length, none: rows.filter((r) => r.kind === "none").length, unsure: rows.filter((r) => r.kind === "unsure").length, upcoming: rows.filter((r) => Date.parse(r.date) >= now).length, examples: rows.slice(0, 40) };
}
app.get("/api/owner/price-health", requireOwner, (req, res) => res.json(priceHealth(loadDB())));
app.get("/api/cross-location/price-health", (req, res) => { if (req.query.secret !== CROSS_LOCATION_SECRET) return res.status(401).json({ error: "Bad secret." }); res.json(priceHealth(loadDB())); });
// ===== TITLES ARE READ CONTINUOUSLY =====
// Every few minutes every job in the working window (booked in the last 60 days or the next 150, plus any job still without a price) has its title read again under the same rules as a booking message: a price that has appeared in the
// title is picked up, a title's price the reader can now understand is picked up, and the "price lives on another job" flag is kept current. It needs no GHL connection (the title is already here), changes nothing a person typed
// (a locked price), nothing on a cancelled job, and a paid or completed job's existing price stays history; it only fills a blank there. And a close from the last 45 minutes that is still without a price has its customer re-read from GHL (when that is
// connected), since the price is often typed into the title a minute after the booking. PRICE_SWEEP_MINUTES changes how often (default 3); 0 turns it off.
const PRICE_SWEEP_MS = (process.env.PRICE_SWEEP_MINUTES !== undefined && process.env.PRICE_SWEEP_MINUTES !== "" ? parseFloat(process.env.PRICE_SWEEP_MINUTES) : 3) * 60000;
function runTitleSweep() {
  const db = loadDB(), idx = customerIndex(db), now = Date.now(); let changed = 0; const fresh = [];
  db.sales.forEach((sale) => {
    if (!sale.car) return;
    const at = Date.parse(sale.date), inWindow = !isNaN(at) && at >= now - 60 * 86400000 && at <= now + 150 * 86400000, gap = !((parseFloat(sale.basePrice) || 0) > 0);
    if (!inWindow && !gap) return;                                 // an old job that has its price is history
    const sib = sale.siblingPriced, price = sale.basePrice, redo = !!sale.isRedo;
    if (applyTitleRules(db, sale, { sibIndex: idx }) || sale.siblingPriced !== sib || sale.basePrice !== price || !!sale.isRedo !== redo) changed++;
    // still no price: ask GHL what this customer's appointment is called NOW (the price is often typed into the title after the booking). The newest closes first, then the others in turn, each at most every 20 minutes, a few customers per pass.
    if (sale.salesRepId && gap && sale.titlePrice == null && !sale.siblingPriced && !sale.isRedo && !sale.priceLocked && sale.status !== "cancelled" && sale.contactId) {
      const isFresh = Date.parse(sale.closedAt) > now - 45 * 60000, lastRead = Date.parse(sale.titleReadAt) || 0;
      if (isFresh || now - lastRead > 20 * 60000) fresh.push({ sale, isFresh, lastRead });
    }
  });
  let asked = 0;
  if (ghlConfigured()) {
    const seen = new Set();
    fresh.sort((a, b) => (a.isFresh === b.isFresh ? a.lastRead - b.lastRead : a.isFresh ? -1 : 1)).forEach((f) => { if (asked >= 8 || seen.has(f.sale.contactId)) return; seen.add(f.sale.contactId); f.sale.titleReadAt = new Date().toISOString(); asked++; changed++; scheduleContactSync(f.sale.contactId, 0); });
  }
  if (changed) saveDB(db);
  return { changed, waiting: fresh.length, asked };
}
function runAutoMerge() { const db = loadDB(), r = autoMergeDuplicates(db), m = autoMergeMoved(db), l = autoLinkRedos(db), c = autoAssignWalkInClosers(db), b = backfillCloseAppt(db), h = healLostCloses(db), k = keepOriginalCloseTimes(db); if (r.count || m.count || l || c || b || h || k) saveDB(db); return { duplicates: r.count, edited: m.count, linked: l, closers: c }; }

// ===== REDO TRACKING =====
// A redo record belongs to the ORIGINAL job and to the people who worked it (the techs, and any manager who helped hands-on), because their work is what came back.
// Sources: a button on the appointment ("Car came back for a redo"), or a redo appointment (the booking says "redo" / flagged by hand) linked back to the car's earlier job,
// automatically when there is exactly one earlier completed job for that customer and car, otherwise by the owner picking it from "Needs linking".
const REDO_REASONS = ["Contamination (dust or dirt in the film)", "Bubbles or water pockets", "Peeling or lifting edges", "Scratch or damage", "Gap or missed spot", "Wrong cut or size", "Film or product defect", "Coating streaks or high spots", "Customer not happy with the look", "Other", "Not set yet"];
const redoList = (db) => (db.redos = db.redos || []);
function redoRoster(db, sale) {
  const out = [], seen = new Set(), add = (p) => { const k = `${p.type}:${p.id}`; if (!seen.has(k)) { seen.add(k); out.push(p); } };      // a person listed twice on a job is still ONE person: a redo (or a car worked) is never counted against them twice
  saleEmployeeIds(sale).forEach((id) => { const e = db.employees.find((x) => x.id === id); if (e) return add({ type: "employee", id, name: e.name }); redoSplitNames(db, sale.employeeNames || "Removed employee").forEach(add); });      // an id that no longer resolves falls back to the names typed on the job, ONE PERSON EACH
  (sale.managerHelperIds || []).forEach((id) => { const m = db.managers.find((x) => x.id === id); add({ type: "manager", id, name: m ? m.name : "Removed manager" }); });
  return out;
}
// "Brian, Palm & Nick" is three people, never one. Each name is matched to a real tech or manager when it can be (so they get their own row and count), otherwise it stays a person of its own.
function redoSplitNames(db, text) {
  const known = (low) => db.employees.find((x) => String(x.name || "").trim().toLowerCase() === low) || db.employees.find((x) => String(x.name || "").trim().toLowerCase().split(/\s+/)[0] === low)
    || db.managers.find((x) => String(x.name || "").trim().toLowerCase() === low || String(x.name || "").trim().toLowerCase().split(/\s+/)[0] === low);
  const pieces = [];
  String(text || "").split(/\s*(?:,|&|\/|\band\b|\+)\s*/i).map((n) => n.trim()).filter(Boolean).forEach((n) => {
    const words = n.split(/\s+/);          // "Palm Nick" (comma forgotten): when every word is a known tech's name it is several people, not one
    if (words.length > 1 && !known(n.toLowerCase()) && words.every((w) => known(w.toLowerCase()))) words.forEach((w) => pieces.push(w)); else pieces.push(n);
  });
  return pieces.map((n) => {
    const low = n.toLowerCase(), e = db.employees.find((x) => String(x.name || "").trim().toLowerCase() === low) || db.employees.find((x) => String(x.name || "").trim().toLowerCase().split(/\s+/)[0] === low);
    if (e) return { type: "employee", id: e.id, name: e.name };
    const m = db.managers.find((x) => String(x.name || "").trim().toLowerCase() === low || String(x.name || "").trim().toLowerCase().split(/\s+/)[0] === low);
    return m ? { type: "manager", id: m.id, name: m.name } : { type: "employee", id: "name:" + low, name: n };
  });
}
// A redo logged earlier may hold one person whose name is really several ("Brian, Palm Nick"): split it into the individuals so each is counted on their own.
function redoPeopleSplit(db, people) {
  const out = new Map();
  (people || []).forEach((p) => {
    const real = p.type === "manager" ? db.managers.some((x) => x.id === p.id) : db.employees.some((x) => x.id === p.id);
    const parts = !real && /,|&|\/|\band\b|\+/i.test(String(p.name || "")) ? redoSplitNames(db, p.name) : [p];
    parts.forEach((q) => out.set(`${q.type}:${q.id}`, q));
  });
  return [...out.values()];
}
const redoPeopleOnce = (e) => [...new Map((e.people || []).map((p) => [`${p.type}:${p.id}`, p])).values()];      // events logged before this had the same person twice when the job did; they count once
function redoActorName(db, req) { if (req.auth && req.auth.role === "owner") return "Owner"; const m = (db.managers || []).find((x) => req.auth && x.id === req.auth.id); return m ? m.name : "Manager"; }
function createRedoEvent(db, orig, body, actor) {
  const roster = redoRoster(db, orig), wanted = Array.isArray(body.people) ? body.people.map(String) : null;
  const people = wanted ? roster.filter((p) => wanted.includes(`${p.type}:${p.id}`)) : roster;
  const ev = { id: newId(), saleId: orig.id, redoSaleId: body.redoSaleId || null, people, reason: body.reason, note: String(body.note || "").trim().slice(0, 500), notFault: !!body.notFault,
    date: /^\d{4}-\d{2}-\d{2}$/.test(String(body.date || "")) ? body.date : trackerToday(), car: orig.car, customerName: orig.customerName || "", service: orig.baseService || "", originalDate: String(orig.date || "").slice(0, 10),
    auto: !!body.auto, enteredBy: actor, createdAt: new Date().toISOString() };
  redoList(db).push(ev); return ev;
}
// The earlier completed job(s) a redo appointment could belong to: the same customer, the same car, finished before the redo, within a year.
function redoCandidates(db, redoSale) {
  const who = jobPersonKey(redoSale), at = Date.parse(redoSale.date);
  return db.sales.filter((o) => o.id !== redoSale.id && !o.isRedo && o.status === "arrived" && jobPersonKey(o) === who && who && Date.parse(o.date) < at && at - Date.parse(o.date) <= 366 * 86400000)
    .sort((a, b) => (a.date < b.date ? 1 : -1));
}
function autoLinkRedos(db) {
  let n = 0;
  db.sales.filter((s) => s.isRedo && !s.redoNoOriginal && s.status !== "cancelled" && !redoList(db).some((e) => e.redoSaleId === s.id)).forEach((s) => {
    const c = redoCandidates(db, s).filter((o) => !vehiclesDiffer(o.car, s.car));
    if (c.length !== 1) return;                                                          // none, or can't tell which: it waits in "Needs linking"
    createRedoEvent(db, c[0], { reason: "Not set yet", redoSaleId: s.id, auto: true, date: s.closedAt ? EASTERN_DAY_FMT.format(new Date(s.closedAt)) : trackerToday(), note: "Linked automatically from a redo appointment." }, "Auto (redo appointment)"); n++;
  });
  return n;
}
function redoStats(db, query) {
  const { start, end } = dateRangeFor(query), startDay = EASTERN_DAY_FMT.format(new Date(start)), endDay = EASTERN_DAY_FMT.format(new Date(end));
  const events = redoList(db).filter((e) => e.date >= startDay && e.date <= endDay).map((e) => ({ ...e, people: redoPeopleSplit(db, e.people) })).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (a.createdAt < b.createdAt ? 1 : -1)));
  const people = new Map(), get = (p) => { const k = `${p.type}:${p.id}`; if (!people.has(k)) people.set(k, { key: k, type: p.type, id: p.id, name: p.name, redos: 0, cars: 0, reasons: {} }); return people.get(k); };
  db.sales.filter((s) => s.status === "arrived" && !s.isRedo && s.date && EASTERN_DAY_FMT.format(new Date(s.date)) >= startDay && EASTERN_DAY_FMT.format(new Date(s.date)) <= endDay).forEach((s) => redoRoster(db, s).forEach((p) => { get(p).cars++; }));
  events.filter((e) => !e.notFault).forEach((e) => redoPeopleOnce(e).forEach((p) => { const r = get(p); r.redos++; r.reasons[e.reason] = (r.reasons[e.reason] || 0) + 1; }));
  const list = [...people.values()].map((p) => ({ ...p, rate: p.cars ? Math.round((p.redos / p.cars) * 1000) / 10 : null })).sort((a, b) => b.redos - a.redos || (b.rate || 0) - (a.rate || 0) || a.name.localeCompare(b.name));
  const counted = events.filter((e) => !e.notFault), reasonCounts = {}; counted.forEach((e) => { reasonCounts[e.reason] = (reasonCounts[e.reason] || 0) + 1; });
  const carsTotal = db.sales.filter((s) => s.status === "arrived" && !s.isRedo && s.date && EASTERN_DAY_FMT.format(new Date(s.date)) >= startDay && EASTERN_DAY_FMT.format(new Date(s.date)) <= endDay).length;
  return { people: list, events: events.slice(0, 300), totals: { redos: counted.length, notTechFault: events.length - counted.length, cars: carsTotal, rate: carsTotal ? Math.round((counted.length / carsTotal) * 1000) / 10 : null },
    reasons: Object.entries(reasonCounts).map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count) };
}
// ---------- Redo calendars: anything booked on one is a free redo, linked to the car's earlier job ----------
app.get("/api/owner/redo-calendars", requireOwner, (req, res) => {
  const db = loadDB(), set = redoCalendarSet(db), seen = {};
  db.sales.filter((s) => s.calendarId).forEach((s) => {
    const k = String(s.calendarId), c = seen[k] || (seen[k] = { calendarId: k, bookings: 0, redoJobs: 0, last: null });
    c.bookings++; if (s.isRedo && s.redoByCalendar) c.redoJobs++;
    if (!c.last || String(s.date) > String(c.last.date)) c.last = { car: s.car || "", customerName: s.customerName || "", date: s.date };
  });
  set.forEach((id) => { if (!seen[id]) seen[id] = { calendarId: id, bookings: 0, redoJobs: 0, last: null }; });
  res.json({ calendars: Object.values(seen).map((c) => ({ ...c, isRedo: set.has(c.calendarId) })).sort((a, b) => (b.isRedo - a.isRedo) || String((b.last || {}).date || "").localeCompare(String((a.last || {}).date || ""))) });
});
app.post("/api/owner/redo-calendars", requireOwner, (req, res) => {
  const db = loadDB(), id = String((req.body || {}).calendarId || "").trim(), on = !!(req.body || {}).isRedo;
  if (!id || id.length > 120) return res.status(400).json({ error: "Pick a calendar." });
  db.redoCalendarIds = (db.redoCalendarIds || []).map(String);
  if (!on) { db.redoCalendarIds = db.redoCalendarIds.filter((x) => x !== id); saveDB(db); return res.json({ ok: true, isRedo: false, flagged: 0, linked: 0 }); }
  const existing = db.sales.filter((s) => String(s.calendarId || "") === id && s.status !== "cancelled" && !s.isRedo && !s.redoDismissed);
  // A real Redo calendar is new and nearly empty. A busy one is almost certainly a normal calendar picked by mistake, and this would make all of it free.
  if (existing.length > 20 && !(req.body || {}).confirmMany) return res.status(409).json({ error: `That calendar already has ${existing.length} bookings, which looks like a normal calendar and not your Redo calendar. Nothing was changed.`, count: existing.length });
  if (!db.redoCalendarIds.includes(id)) db.redoCalendarIds.push(id);
  const before = redoList(db).length; let flagged = 0;
  existing.forEach((s) => { if (applyRedoRules(db, s, { force: true })) flagged++; });
  autoLinkRedos(db);
  saveDB(db); res.json({ ok: true, isRedo: true, flagged, linked: redoList(db).length - before });
});

// ===== MISSED-APPOINTMENT SWEEP =====
// A booking webhook can be lost (GHL does not retry, a restart, a hiccup). So every few minutes this reads the appointments GHL actually holds on this shop's calendars (the last few days and the next 60) and
// brings in any that the tracker does not have. An appointment counts as "here" when the tracker has it by its GHL id, or has the same customer on the same calendar at the same time; one the owner removed on purpose
// (deleted or merged) is never brought back; cancelled ones are skipped. A recovered job is marked "Recovered from GHL" in Edit History and the hook log, keeps GHL's own booking time as its close time, and takes the rep
// this customer's other jobs already have (when that is unambiguous). MISSING_SWEEP_MINUTES changes how often (default 10); 0 turns it off.
const MISSING_SWEEP_MS = (process.env.MISSING_SWEEP_MINUTES !== undefined && process.env.MISSING_SWEEP_MINUTES !== "" ? parseFloat(process.env.MISSING_SWEEP_MINUTES) : 10) * 60000;
let sweepBusy = false;
async function runMissingSweep(opts) {
  opts = opts || {};
  if (!ghlConfigured()) return { skipped: true, reason: "no GHL link" };
  if (sweepBusy) return { skipped: true, reason: "already running" };
  sweepBusy = true;
  try {
    const headers = { Authorization: `Bearer ${GHL_API_TOKEN}`, Version: "2021-04-15", Accept: "application/json" }, now = Date.now();
    const db0 = loadDB(), cals = new Set([...redoCalendarSet(db0), ...String(process.env.GHL_SWEEP_CALENDARS || "").split(",").map((x) => x.trim()).filter(Boolean)]);
    db0.sales.forEach((x) => { if (x.calendarId && Date.parse(x.date) > now - 120 * 86400000) cals.add(String(x.calendarId)); });
    const from = now - 3 * 86400000, to = now + 60 * 86400000, events = [], problems = [];
    for (const calId of cals) {
      for (let t = from; t < to; t += 28 * 86400000) {
        try {
          const r = await fetch(`${GHL_API_BASE}/calendars/events?locationId=${encodeURIComponent(GHL_LOCATION_ID)}&calendarId=${encodeURIComponent(calId)}&startTime=${t}&endTime=${Math.min(t + 28 * 86400000, to)}`, { headers, signal: AbortSignal.timeout(20000) });
          const b = await r.json().catch(() => null);
          if (!r.ok || !b) { problems.push(`${calId}: GHL said ${r.status}`); continue; }
          (b.events || []).forEach((e) => events.push({ ...e, calendarId: e.calendarId || calId }));
        } catch (e) { problems.push(`${calId}: ${e.message}`); }
        await new Promise((ok) => setTimeout(ok, 120));
      }
    }
    const db = loadDB(), have = new Set((db.ghlIgnored || []).map(String));
    db.sales.forEach((x) => [x.ghlOpportunityId, x.ghlAppointmentId].filter(Boolean).forEach((i) => have.add(String(i).split("~")[0])));
    const seen = new Set(), missing = [];
    events.forEach((e) => {
      if (!e.id || seen.has(e.id)) return; seen.add(e.id);
      if (evCancelled(e) || have.has(String(e.id))) return;
      const at = evStartMs(e); if (isNaN(at)) return;
      if (ghlCreatedMs(e) > now - 6 * 60000) return;                       // just booked: give its own webhook the first chance
      const twin = db.sales.some((x) => x.contactId && e.contactId && x.contactId === e.contactId && Math.abs(Date.parse(x.date) - at) < 60000 && (!x.calendarId || !e.calendarId || String(x.calendarId) === String(e.calendarId)));
      if (!twin) missing.push(e);
    });
    const out = { at: new Date().toISOString(), calendars: cals.size, found: seen.size, missing: missing.length, recovered: 0, problems: problems.slice(0, 5), list: missing.slice(0, 20).map((e) => ({ id: e.id, title: e.title || "", start: e.startTime || "", calendarId: e.calendarId })) };
    if (opts.apply === false) return out;
    const contacts = {};
    for (const e of missing.slice(0, 25)) {                                         // a few per pass: the rest next time, so GHL is never hammered
      if (e.contactId && !contacts[e.contactId]) {
        try { const r = await fetch(`${GHL_API_BASE}/contacts/${e.contactId}`, { headers: { ...headers, Version: "2021-07-28" }, signal: AbortSignal.timeout(10000) }); const b = await r.json().catch(() => null); if (r.ok && b && b.contact) contacts[e.contactId] = b.contact; } catch (x) { /* imported without a name */ }
        await new Promise((ok) => setTimeout(ok, 120));
      }
    }
    const db2 = loadDB();
    missing.slice(0, 25).forEach((e) => {
      const c = contacts[e.contactId] || {}, name = [c.firstName, c.lastName].filter(Boolean).join(" ") || c.name || c.contactName || "";
      const reps = [...new Set(db2.sales.filter((x) => x.contactId && x.contactId === e.contactId && x.salesRepName).map((x) => x.salesRepName))];
      const sale = upsertSaleFromGHL(db2, { date: e.startTime, customerName: name, customerPhone: c.phone || "", customerEmail: c.email || "", contactId: e.contactId || undefined, car: e.title || "", salesRepName: reps.length === 1 ? reps[0] : undefined, baseService: (db2.calendarServiceMap || {})[e.calendarId] || undefined, ghlOpportunityId: e.id, appointmentId: e.id, closedAt: isNaN(ghlCreatedMs(e)) ? undefined : new Date(ghlCreatedMs(e)).toISOString(), calendarId: e.calendarId });
      sale.recoveredFromGhl = true; out.recovered++;
      logAudit(db2, { auth: { label: "Auto (missed appointment sweep)", role: "system" } }, sale, "Recovered from GHL (the booking never reached the tracker)", "", String(sale.date || "").slice(0, 10));
      hookNote(db2, { route: "recovered", outcome: "recovered a missed appointment from GHL", reason: reps.length === 1 ? `rep taken from this customer's other jobs: ${reps[0]}` : "no rep known for this customer", appt: e.id, customer: sale.customerName || "", car: sale.car || "", saleId: sale.id });
    });
    if (out.recovered) autoLinkRedos(db2);
    db2.sweepLast = { at: out.at, found: out.found, missing: out.missing, recovered: out.recovered, problems: out.problems };
    saveDB(db2);
    return out;
  } finally { sweepBusy = false; }
}
app.get("/api/owner/missing-sweep", requireOwner, (req, res) => { const db = loadDB(); res.json({ every: MISSING_SWEEP_MS / 60000, last: db.sweepLast || null, configured: ghlConfigured() }); });
app.post("/api/owner/missing-sweep", requireOwner, async (req, res) => {
  try { res.json(await runMissingSweep({ apply: (req.body || {}).apply === true })); } catch (e) { res.status(502).json({ error: e.message }); }
});

// ---------- One-time back-fill: pull every appointment already sitting on the Redo calendars out of GHL ----------
// GET  /api/owner/ghl-calendars                       lists this location's GHL calendars (id + name) so the Redo ones can be picked
// POST /api/owner/ghl-redo-backfill {calendarIds, from, to, apply}   default is a PREVIEW (changes nothing); apply:true imports.
// Safe to run twice: an appointment already in the tracker (matched by its GHL id) is skipped, cancelled ones are skipped, and nothing is ever deleted.
app.get("/api/owner/ghl-calendars", requireOwner, async (req, res) => {
  if (!ghlConfigured()) return res.status(400).json({ error: "This shop has no GHL link yet (GHL_API_TOKEN and GHL_LOCATION_ID)." });
  try {
    const r = await fetch(`${GHL_API_BASE}/calendars/?locationId=${encodeURIComponent(GHL_LOCATION_ID)}`, { headers: { Authorization: `Bearer ${GHL_API_TOKEN}`, Version: "2021-04-15", Accept: "application/json" }, signal: AbortSignal.timeout(15000) });
    const b = await r.json().catch(() => null);
    if (!r.ok || !b) return res.status(502).json({ error: `GHL said ${r.status}.`, detail: b });
    const set = redoCalendarSet(loadDB());
    res.json({ calendars: (b.calendars || []).map((c) => ({ id: c.id, name: c.name, isRedo: set.has(String(c.id)) })) });
  } catch (e) { res.status(502).json({ error: "Couldn't reach GHL: " + e.message }); }
});
app.post("/api/owner/ghl-redo-backfill", requireOwner, async (req, res) => {
  if (!ghlConfigured()) return res.status(400).json({ error: "This shop has no GHL link yet (GHL_API_TOKEN and GHL_LOCATION_ID)." });
  const body = req.body || {}, apply = body.apply === true;
  const ids = [...new Set((Array.isArray(body.calendarIds) ? body.calendarIds : String(body.calendarIds || "").split(",")).map((x) => String(x).trim()).filter(Boolean))];
  if (!ids.length) return res.status(400).json({ error: "Give the Redo calendar id(s) (see /api/owner/ghl-calendars)." });
  const from = Date.parse(body.from || ""), to = Date.parse(body.to || "");
  if (isNaN(from) || isNaN(to) || to <= from) return res.status(400).json({ error: "Give a from and a to date, like 2026-01-01 and 2026-12-31." });
  if (to - from > 800 * 86400000) return res.status(400).json({ error: "Pick a range under about 2 years." });
  const headers = { Authorization: `Bearer ${GHL_API_TOKEN}`, Version: "2021-04-15", Accept: "application/json" };
  const events = [], problems = [];
  const STEP = 28 * 86400000;                                         // GHL limits one read to about a month
  for (const calId of ids) {
    for (let t = from; t < to; t += STEP) {
      const end = Math.min(t + STEP, to);
      try {
        const r = await fetch(`${GHL_API_BASE}/calendars/events?locationId=${encodeURIComponent(GHL_LOCATION_ID)}&calendarId=${encodeURIComponent(calId)}&startTime=${t}&endTime=${end}`, { headers, signal: AbortSignal.timeout(20000) });
        const b = await r.json().catch(() => null);
        if (!r.ok || !b) { problems.push(`${calId}: GHL said ${r.status} for ${new Date(t).toISOString().slice(0, 10)}`); continue; }
        (b.events || []).forEach((e) => events.push({ ...e, calendarId: e.calendarId || calId }));
      } catch (e) { problems.push(`${calId}: ${e.message}`); }
      await new Promise((ok) => setTimeout(ok, 150));
    }
  }
  if (problems.length) return res.status(502).json({ error: "GHL didn't answer cleanly, so nothing was imported.", problems: problems.slice(0, 10) });   // never import half a list
  const seenIds = new Set(), uniq = events.filter((e) => e.id && !seenIds.has(e.id) && seenIds.add(e.id));
  const db = loadDB();
  const have = new Set();
  db.sales.forEach((s) => { [s.ghlOpportunityId, s.ghlAppointmentId].filter(Boolean).forEach((x) => have.add(String(x).split("~")[0])); });
  const rows = uniq.map((e) => {
    const cancelled = evCancelled(e), dup = have.has(String(e.id));
    return { id: e.id, calendarId: e.calendarId, contactId: e.contactId || "", title: e.title || "", start: e.startTime || "", ghlStatus: e.appointmentStatus || e.status || "", action: cancelled ? "skip (cancelled)" : dup ? "skip (already in tracker)" : "import" };
  });
  const todo = rows.filter((r) => r.action === "import");
  const summary = { found: rows.length, toImport: todo.length, alreadyThere: rows.filter((r) => r.action.includes("already")).length, cancelled: rows.filter((r) => r.action.includes("cancelled")).length };
  if (!apply) return res.json({ preview: true, summary, sample: todo.slice(0, 15), note: "Nothing was changed. Send apply:true to import." });
  // Names and phones aren't on the event: read each customer once.
  const contacts = {};
  for (const cid of [...new Set(todo.map((r) => r.contactId).filter(Boolean))]) {
    try {
      const r = await fetch(`${GHL_API_BASE}/contacts/${cid}`, { headers: { ...headers, Version: "2021-07-28" }, signal: AbortSignal.timeout(10000) });
      const b = await r.json().catch(() => null); if (r.ok && b && b.contact) contacts[cid] = b.contact;
    } catch (e) { /* the job is still imported, just without a name */ }
    await new Promise((ok) => setTimeout(ok, 120));
  }
  const db2 = loadDB();                                                // reload: nothing awaited between this and the save
  db2.redoCalendarIds = (db2.redoCalendarIds || []).map(String);
  ids.forEach((id) => { if (!db2.redoCalendarIds.includes(id)) db2.redoCalendarIds.push(id); });
  let imported = 0;
  todo.forEach((r) => {
    const e = uniq.find((x) => x.id === r.id), c = contacts[r.contactId] || {};
    const name = [c.firstName, c.lastName].filter(Boolean).join(" ") || c.name || c.contactName || "";
    const sale = upsertSaleFromGHL(db2, { date: e.startTime, customerName: name, customerPhone: c.phone || "", customerEmail: c.email || "", contactId: r.contactId || undefined, car: e.title || "", baseService: (db2.calendarServiceMap || {})[e.calendarId] || undefined, basePrice: 0, ghlOpportunityId: e.id, appointmentId: e.id, closedAt: isNaN(ghlCreatedMs(e)) ? undefined : new Date(ghlCreatedMs(e)).toISOString(), calendarId: e.calendarId });
    applyRedoRules(db2, sale, { force: true });
    const st = String(e.appointmentStatus || e.status || "").toLowerCase();
    if (/no.?show/.test(st) && sale.status === "pending") sale.status = "no_show";
    else if (/showed|completed/.test(st) && sale.status === "pending") sale.status = "arrived";
    sale.importedFromGhlBackfill = true; imported++;
  });
  autoLinkRedos(db2);
  saveDB(db2);
  res.json({ ok: true, summary, imported, needsLinking: db2.sales.filter((s) => s.importedFromGhlBackfill && s.isRedo && !redoList(db2).some((x) => x.redoSaleId === s.id)).length });
});

app.get("/api/manager/redos", requireManager, (req, res) => {
  const db = loadDB(), out = redoStats(db, req.query);
  out.reasonsList = REDO_REASONS;
  out.needsLinking = db.sales.filter((s) => s.isRedo && !s.redoNoOriginal && s.status !== "cancelled" && !redoList(db).some((e) => e.redoSaleId === s.id)).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 40)
    .map((s) => ({ saleId: s.id, car: s.car, customerName: s.customerName || "", date: String(s.date || "").slice(0, 10), candidates: redoCandidates(db, s).slice(0, 6).map((o) => ({ id: o.id, car: o.car, date: String(o.date || "").slice(0, 10), people: redoRoster(db, o).map((p) => p.name).join(", ") })) }));
  res.json(out);
});
// Find the original job for a redo that isn't tied to one yet, under ANY customer (the suggestions only cover the same customer record, and a redo is often booked under another name or number).
// Only cars that were actually worked qualify: finished ("arrived"), not themselves a redo, and dated before the redo. Every word typed has to match somewhere (name, phone digits, email, car or title, tech).
app.get("/api/manager/redos/find-original", requireManager, (req, res) => {
  const db = loadDB(), redo = db.sales.find((x) => x.id === req.query.redoId && x.isRedo);
  if (!redo) return res.status(404).json({ error: "Redo not found." });
  const q = String(req.query.q || "").trim().toLowerCase(), words = q.split(/\s+/).filter(Boolean), at = Date.parse(redo.date);
  if (q.length < 2) return res.json({ results: [] });
  const digitsOf = (v) => String(v || "").replace(/\D/g, ""), qd = digitsOf(q), isPhone = qd.length >= 4 && /^[\d\s()+\-.]+$/.test(q);      // "(609) 555-0199", "609-555", "5550199": a phone number, typed any way
  const results = db.sales.filter((o) => o.id !== redo.id && !o.isRedo && o.status === "arrived" && Date.parse(o.date) < at).filter((o) => {
    if (isPhone) return digitsOf(o.customerPhone).includes(qd);
    const hay = [o.customerName, o.customerPhone, o.customerEmail, o.car, o.employeeNames, o.baseService].map((v) => String(v || "").toLowerCase()).join(" ");
    return words.every((w) => hay.includes(w));
  }).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 25).map((o) => { const people = redoRoster(db, o).map((p) => p.name); return { id: o.id, car: o.car, customerName: o.customerName || "", customerPhone: o.customerPhone || "", date: String(o.date || "").slice(0, 10), service: o.baseService || "", people: people.join(", "), linkable: people.length > 0 }; });
  res.json({ results });
});
app.get("/api/manager/jobs/:id/redos", requireManager, (req, res) => {
  const db = loadDB(), sale = db.sales.find((s) => s.id === req.params.id);
  if (!sale) return res.status(404).json({ error: "Job not found." });
  const link = redoList(db).find((e) => e.redoSaleId === sale.id) || null, orig = link ? db.sales.find((s) => s.id === link.saleId) : null;
  res.json({ roster: redoRoster(db, sale), reasons: REDO_REASONS, events: redoList(db).filter((e) => e.saleId === sale.id).sort((a, b) => (a.date < b.date ? 1 : -1)),
    redoOf: link ? { eventId: link.id, saleId: link.saleId, car: orig ? orig.car : link.car, date: link.originalDate, people: link.people.map((p) => p.name).join(", ") } : null,
    candidates: sale.isRedo && !link ? redoCandidates(db, sale).slice(0, 6).map((o) => ({ id: o.id, car: o.car, date: String(o.date || "").slice(0, 10), people: redoRoster(db, o).map((p) => p.name).join(", ") })) : [] });
});
app.post("/api/manager/jobs/:id/redo", requireManager, (req, res) => {
  const db = loadDB(), orig = db.sales.find((s) => s.id === req.params.id), b = req.body || {};
  if (!orig) return res.status(404).json({ error: "Job not found." });
  if (!REDO_REASONS.includes(b.reason)) return res.status(400).json({ error: "Pick what went wrong." });
  if (orig.isRedo) return res.status(400).json({ error: "That job is itself a redo. Log the redo against the ORIGINAL job." });
  const day = /^\d{4}-\d{2}-\d{2}$/.test(String(b.date || "")) ? b.date : trackerToday();
  if (redoList(db).some((e) => e.saleId === orig.id && e.reason === b.reason && e.date === day && !b.confirmDuplicate)) return res.status(409).json({ needsConfirm: true, error: "This exact redo is already logged for that day. Log it again anyway?" });
  if (b.redoSaleId && redoList(db).some((e) => e.redoSaleId === b.redoSaleId)) return res.status(409).json({ error: "That redo appointment is already linked to a job." });
  const ev = createRedoEvent(db, orig, { ...b, date: day }, redoActorName(db, req));
  if (!ev.people.length) { redoList(db).pop(); return res.status(400).json({ error: "Pick at least one person, or tick \"not the tech's fault\" if nobody is to blame." }); }
  saveDB(db); res.json({ ok: true, id: ev.id });
});
app.patch("/api/manager/redos/:id", requireManager, (req, res) => {
  const db = loadDB(), ev = redoList(db).find((e) => e.id === req.params.id), b = req.body || {};
  if (!ev) return res.status(404).json({ error: "Redo not found." });
  if (b.reason !== undefined) { if (!REDO_REASONS.includes(b.reason)) return res.status(400).json({ error: "Pick what went wrong." }); ev.reason = b.reason; }
  if (b.note !== undefined) ev.note = String(b.note).trim().slice(0, 500);
  if (b.notFault !== undefined) ev.notFault = !!b.notFault;
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(b.date || ""))) ev.date = b.date;
  if (Array.isArray(b.people)) { const orig = db.sales.find((s) => s.id === ev.saleId), roster = orig ? redoRoster(db, orig) : ev.people, keep = roster.filter((p) => b.people.includes(`${p.type}:${p.id}`)); if (keep.length) ev.people = keep; }
  ev.editedBy = redoActorName(db, req); saveDB(db); res.json({ ok: true });
});
app.delete("/api/manager/redos/:id", requireManager, (req, res) => {
  const db = loadDB(), i = redoList(db).findIndex((e) => e.id === req.params.id);
  if (i < 0) return res.status(404).json({ error: "Redo not found." });
  const ev = redoList(db)[i]; redoList(db).splice(i, 1);
  const rs = ev.redoSaleId && db.sales.find((s) => s.id === ev.redoSaleId); if (rs) rs.redoNoOriginal = true;      // unlinking by hand: don't auto-link the same redo appointment straight back
  saveDB(db); res.json({ ok: true });
});
app.post("/api/manager/redos/dismiss", requireManager, (req, res) => {
  const db = loadDB(), s = db.sales.find((x) => x.id === (req.body || {}).saleId);
  if (!s) return res.status(404).json({ error: "Job not found." });
  s.redoNoOriginal = true; saveDB(db); res.json({ ok: true });
});
// Every shop's redo numbers for the combined owner site.
app.get("/api/cross-location/redos", (req, res) => {
  if (!crossSecretOk(req)) return res.status(401).json({ error: "Bad secret." });
  const out = redoStats(loadDB(), req.query); out.locationLabel = SHOP_LOCATION_LABEL; res.json({ ...out, events: out.events.slice(0, 200) });
});

// ===== NO-SHOWS, CANCELLATIONS, AND THE VA'S CALL LISTS =====
const deadStatus = (s) => s.status === "no_show" || s.status === "cancelled";
const realBooking = (s) => !s.isReschedule && !s.isRedo && !redoFree(s);                      // a reschedule copy or a free redo is not a booking that was lost
// The same customer booked the same car again afterwards and it is still alive: the lost booking was won back.
function rebookedAfter(db, s) {
  const who = jobPersonKey(s); if (!who) return null;
  const made = Date.parse(s.closedAt || s.date) || 0;
  const later = db.sales.filter((o) => o.id !== s.id && realBooking(o) && !deadStatus(o) && jobPersonKey(o) === who && (Date.parse(o.closedAt || o.date) || 0) > made && !vehiclesDiffer(o.car, s.car)).sort((a, b) => (a.date < b.date ? -1 : 1))[0];
  return later ? { date: later.date, price: saleTotal(later) || 0, car: later.car } : null;
}
function deadBookingStats(db, query) {
  const { start, end } = dateRangeFor(query), r2 = (n) => Math.round(n * 100) / 100, val = (s) => saleTotal(s) || 0, sumVal = (list) => r2(list.reduce((t, s) => t + val(s), 0));
  const inR = db.sales.filter((s) => realBooking(s) && inRange(s.date, start, end));
  const dead = inR.filter(deadStatus), noShowList = dead.filter((s) => s.status === "no_show"), cancelList = dead.filter((s) => s.status !== "no_show");
  const all = dead.sort((a, b) => (a.date < b.date ? 1 : -1)).map((s) => ({ id: s.id, date: s.date, status: s.status, customerName: s.customerName || "", phone: String(s.customerPhone || "").replace(/[^\d+]/g, ""), car: s.car || "", service: s.baseService || "", salesRepName: s.salesRepName || "", price: val(s), rebooked: rebookedAfter(db, s) }));
  const won = all.filter((r) => r.rebooked);
  const group = (key) => { const m = {}; inR.forEach((s) => { const k = key(s) || "Unknown"; const g = m[k] || (m[k] = { name: k, noShow: 0, cancelled: 0, booked: 0, noShowValue: 0, cancelledValue: 0 }); g.booked++; if (s.status === "no_show") { g.noShow++; g.noShowValue += val(s); } else if (s.status === "cancelled") { g.cancelled++; g.cancelledValue += val(s); } });
    return Object.values(m).filter((g) => g.noShow + g.cancelled > 0).map((g) => ({ ...g, noShowValue: r2(g.noShowValue), cancelledValue: r2(g.cancelledValue), lostValue: r2(g.noShowValue + g.cancelledValue) })).sort((a, b) => b.lostValue - a.lostValue || (b.noShow + b.cancelled) - (a.noShow + a.cancelled)); };
  const noShowValue = sumVal(noShowList), cancelledValue = sumVal(cancelList), lostValue = r2(noShowValue + cancelledValue), bookedValue = sumVal(inR);
  return { totals: { booked: inR.length, noShow: noShowList.length, cancelled: cancelList.length, rate: inR.length ? Math.round((dead.length / inR.length) * 1000) / 10 : null,
      noShowValue, cancelledValue, lostValue, bookedValue, valueRate: bookedValue > 0 ? Math.round((lostValue / bookedValue) * 1000) / 10 : null, wonBackCount: won.length, wonBackValue: r2(won.reduce((t, r) => t + (r.rebooked.price || 0), 0)) },
    byRep: group((s) => s.isWalkIn ? "Walk-in" : s.salesRepName || "No rep"), byService: group((s) => s.baseService), rows: all.slice(0, 400) };
}
app.get("/api/manager/dead-bookings", requireManager, (req, res) => res.json(deadBookingStats(loadDB(), req.query)));
// The VA's lists, for the combined rep tracker (it adds the VA's own call notes). Includes phone numbers, so it is secret-gated like every cross-location route.
app.get("/api/cross-location/va-feed", (req, res) => {
  if (!crossSecretOk(req)) return res.status(401).json({ error: "Bad secret." });
  const db = loadDB(), kind = req.query.kind === "tomorrow" ? "tomorrow" : "dead", today = trackerToday(), dayOf = (s) => EASTERN_DAY_FMT.format(new Date(s.date));
  const shift = (ymd, n) => new Date(Date.parse(ymd + "T12:00:00Z") + n * 86400000).toISOString().slice(0, 10);
  const row = (s) => ({ saleId: s.id, contactId: s.contactId || "", customerName: s.customerName || "", phone: String(s.customerPhone || "").replace(/[^\d+]/g, ""), car: s.car || "", service: s.baseService || "", date: s.date, status: s.status || "pending", salesRepName: s.salesRepName || "", price: saleTotal(s) || 0 });
  let rows;
  if (kind === "tomorrow") { const t = shift(today, 1); rows = db.sales.filter((s) => realBooking(s) && !deadStatus(s) && s.status !== "arrived" && s.date && dayOf(s) === t).sort((a, b) => (a.date < b.date ? -1 : 1)).map(row); }
  else { const days = Math.min(120, Math.max(1, Number(req.query.days) || 30)), lo = shift(today, -days), hi = shift(today, 60);
    rows = db.sales.filter((s) => realBooking(s) && deadStatus(s) && s.date && dayOf(s) >= lo && dayOf(s) <= hi).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 500).map((s) => ({ ...row(s), rebooked: rebookedAfter(db, s) })); }
  res.json({ locationLabel: SHOP_LOCATION_LABEL, kind, rows });
});

// Existing walk-ins with no closer: fill them in from the title, but only in pay periods that have NOT been run (a check that has gone out never changes underneath you),
// and only for recent jobs.
function autoAssignWalkInClosers(db) {
  const sys = { auth: { label: "Auto (title)", role: "system" } }, cutoff = Date.now() - 60 * 86400000; let n = 0;
  const runs = (db.payrollRuns || []), inRun = (s) => { const day = EASTERN_DAY_FMT.format(new Date(s.date)); return runs.some((r) => r.start <= day && day <= r.end); };
  db.sales.filter((s) => s.isWalkIn && !s.walkInClosedById && !s.closerLocked && s.status !== "cancelled" && !redoFree(s) && Date.parse(s.date) >= cutoff && !inRun(s)).forEach((s) => {
    const who = staffFromTitle(db, s.car); if (!who) return;
    s.walkInClosedByType = who.type; s.walkInClosedById = who.id; s.walkInClosedByName = who.name; s.walkInClosedAuto = "title";
    logAudit(db, sys, s, "Walk-in closer", "", who.name); n++;
  });
  return n;
}
app.post("/api/owner/closer-backfill", requireOwner, (req, res) => { const db = loadDB(), n = autoAssignWalkInClosers(db); if (n) saveDB(db); res.json({ assigned: n }); });
// ===== LIVE MIRROR OF GHL =====
// GHL sends no signal for a plain edit, and moving an appointment to another calendar can give it a NEW appointment id, which used to leave the old job behind as a duplicate.
// So the tracker asks GHL directly: right after a booking arrives (about 2 seconds later), every 10 minutes for upcoming jobs, and on demand. For one customer it
//  1) brings each job in line with its own appointment in GHL (title, time, calendar), and
//  2) when a job's appointment has VANISHED from GHL (it had been seen there before) and exactly one new job for the same customer has appeared with a matching title, day or time, it was
//     moved, not added: the new job is folded into the old one, which keeps its close time, rep credit, tips, notes and upsells.
// It never touches a job that has been worked (arrived, paid, completed), never merges two appointments that both still exist in GHL, and does nothing if GHL doesn't answer.
const ghlConfigured = () => !!(GHL_API_TOKEN && GHL_LOCATION_ID);
const GHL_SYS = { auth: { label: "Auto-sync (GHL)", role: "system" } };
let ghlLast = { at: null, result: null };
async function ghlEventsFor(contactId) {
  try {
    const r = await fetch(`${GHL_API_BASE}/contacts/${contactId}/appointments`, { headers: { Authorization: `Bearer ${GHL_API_TOKEN}`, Version: "2021-07-28", Accept: "application/json" }, signal: AbortSignal.timeout(10000) });
    const b = await r.json().catch(() => null);
    return r.ok && b && Array.isArray(b.events) ? b.events : null;          // null = couldn't read it: never act on a failed read
  } catch (e) { return null; }
}
const evCancelled = (e) => /cancel|invalid|deleted/i.test(String(e.appointmentStatus || e.status || ""));
// The GHL appointment a job belongs to. Some shops stored GHL's opportunity id in one field and the real appointment id in another (or an id with a "~" tail), so every id the job holds is tried.
const evFor = (j, byId) => { for (const id of [j.ghlOpportunityId, j.ghlAppointmentId, String(j.ghlOpportunityId || "").split("~")[0], String(j.ghlAppointmentId || "").split("~")[0]]) { if (id && byId.has(id)) return byId.get(id); } return null; };
const evStartMs = (e) => { const iso = normalizeDate(e.startTime); return iso ? Date.parse(iso) : NaN; };
// ---------- Two-way calendar sync with GHL ----------
// Each job remembers the time and title that GHL and the tracker last AGREED on (ghlSnap). From that:
//   only GHL changed since -> the tracker follows GHL;  only the tracker changed -> the change is sent to GHL;  both changed -> whichever edit was made LAST wins.
// A change made in the tracker is queued on the job (ghlPush) and a background sender writes it to GHL's appointment with customer notifications turned off.
// Shop details has a switch: on (both ways), pull only (GHL -> tracker, as before), or off.
const calSyncModeOf = (db) => { const v = String(((db && db.shopSettings) || {}).calSync || process.env.GHL_CAL_SYNC || "on").toLowerCase(); return v === "pull" || v === "off" ? v : "on"; };
let ghlPushPending = true, ghlPushBusy = false, ghlPushBlockedUntil = 0, ghlPushNote = { at: null, sent: 0, error: "" };
const snapSame = (field, a, b) => field === "title" ? String(a == null ? "" : a).trim() === String(b == null ? "" : b).trim() : (Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= 60000);
// Called when a person changes a job's time or title in the tracker. old = { time: <the date before>, title: <the title before> } for whichever fields changed.
function markTrackerEdit(db, sale, old) {
  if (!sale || !(sale.ghlOpportunityId || sale.ghlAppointmentId) || !sale.contactId) return;               // a job added by hand isn't in GHL: nothing to send
  const worked = ["arrived", "no_show", "cancelled"].includes(sale.status || "pending") || liveJobWorked(sale);
  const sendTime = old.time !== undefined && !worked, sendTitle = old.title !== undefined && sale.status !== "cancelled";       // fixing the date of a car that already came in or was paid never moves its GHL appointment
  if (!sendTime && !sendTitle) return;
  if (!sale.ghlSnap) sale.ghlSnap = { title: sendTitle ? old.title : sale.car, startMs: sendTime ? Date.parse(old.time) : Date.parse(sale.date) };
  sale.editedAt = sale.editedAt || {}; const now = Date.now();
  if (sendTime) sale.editedAt.time = now; if (sendTitle) sale.editedAt.title = now;
  if (calSyncModeOf(db) === "on") { sale.ghlPush = { at: now, tries: 0, next: 0, error: "", failed: false }; ghlPushPending = true; setTimeout(() => runGhlPush().catch(() => {}), 4000); }
}
// A queued change that has stopped being needed (GHL took the later edit, or the two sides agree again) is dropped.
function settlePush(j) { if (j.ghlPush && j.ghlSnap && snapSame("time", Date.parse(j.date), j.ghlSnap.startMs) && snapSame("title", String(j.car || "").trim(), j.ghlSnap.title)) delete j.ghlPush; }
// What to do with one field of a job whose GHL appointment is known: "pull" (take GHL's), "push" (send ours), or "none".
function mergeSide(db, j, field, gVal, ev) {
  const sKey = field === "title" ? "title" : "startMs", snap = j.ghlSnap || (j.ghlSnap = {}), sVal = snap[sKey];
  const tVal = field === "title" ? String(j.car || "").trim() : Date.parse(j.date), push = calSyncModeOf(db) === "on";
  if (sVal === undefined || sVal === null) { if (field === "title" && j.titleLocked && !snapSame("title", gVal, tVal)) return "none"; return snapSame(field, gVal, tVal) ? "adopt" : "pull"; }       // first look: GHL is the truth (a hand-locked title is left alone)
  const gChanged = !snapSame(field, gVal, sVal), tChanged = !snapSame(field, tVal, sVal);
  if (snapSame(field, gVal, tVal)) return "adopt";                                                          // they agree: just remember it
  if (gChanged && !tChanged) return "pull";
  if (!gChanged && tChanged) return push ? "push" : "pull";
  if (!gChanged && !tChanged) return "adopt";
  const gTs = Date.parse(ev.dateUpdated || ev.updatedAt || ""), tTs = (j.editedAt || {})[field];             // both changed: the later edit wins
  return tTs && (isNaN(gTs) || tTs > gTs) ? (push ? "push" : "pull") : "pull";
}
async function runGhlPush() {
  if (ghlPushBusy || !ghlConfigured() || !ghlPushPending || Date.now() < ghlPushBlockedUntil) return;
  ghlPushBusy = true;
  try {
    const db0 = loadDB(); if (calSyncModeOf(db0) !== "on") { ghlPushPending = false; return; }
    const now0 = Date.now(), due = db0.sales.filter((x) => x.ghlPush && !x.ghlPush.failed);
    if (!due.length) { ghlPushPending = false; return; }
    for (const s0 of due.filter((x) => (x.ghlPush.next || 0) <= now0).slice(0, 8)) {
      const snap = s0.ghlSnap || {}, tStart = Date.parse(s0.date), car = String(s0.car || "").trim();
      const wantTime = Number.isFinite(tStart) && snap.startMs != null && !snapSame("time", tStart, snap.startMs), wantTitle = snap.title != null && car && !snapSame("title", car, snap.title) && s0.status !== "cancelled";
      const finish = (mut) => { const d = loadDB(), s = d.sales.find((x) => x.id === s0.id); if (!s || !s.ghlPush) return; mut(d, s); saveDB(d, true); };
      if (!wantTime && !wantTitle) { finish((d, s) => { delete s.ghlPush; }); continue; }
      const events = await ghlEventsFor(s0.contactId);
      if (!events) { finish((d, s) => { s.ghlPush.next = Date.now() + 5 * 60000; s.ghlPush.error = "Couldn't read GHL just now"; }); continue; }
      const ev = evFor(s0, new Map(events.filter((e) => e.id).map((e) => [String(e.id), e])));
      if (!ev) { finish((d, s) => { s.ghlPush.failed = true; s.ghlPush.error = "GHL has no appointment that matches this job, so the change couldn't be sent"; }); continue; }
      if (evCancelled(ev)) { finish((d, s) => { delete s.ghlPush; }); continue; }
      const gStart = evStartMs(ev), gEnd = Date.parse(normalizeDate(ev.endTime) || ""), dur = Number.isFinite(gEnd) && gEnd > gStart ? gEnd - gStart : 2 * 3600000, start = wantTime ? tStart : gStart, title = wantTitle ? car : String(ev.title || car);
      let r; try { const resp = await fetch(`${GHL_API_BASE}/calendars/events/appointments/${encodeURIComponent(ev.id)}`, { method: "PUT", headers: { Authorization: `Bearer ${GHL_API_TOKEN}`, Version: "2021-04-15", Accept: "application/json", "Content-Type": "application/json" }, body: JSON.stringify({ ...(ev.calendarId ? { calendarId: ev.calendarId } : {}), startTime: new Date(start).toISOString(), endTime: new Date(start + dur).toISOString(), title, toNotify: false, ignoreFreeSlotValidation: true, ignoreDateRange: true }), signal: AbortSignal.timeout(15000) }); r = { ok: resp.ok, status: resp.status, data: await resp.json().catch(() => null) }; } catch (e) { r = { ok: false, status: 0, data: null }; }
      const why = (r.data && (Array.isArray(r.data.message) ? r.data.message.join(", ") : r.data.message)) || "";
      if (r.ok) {
        ghlPushNote = { at: new Date().toISOString(), sent: ghlPushNote.sent + 1, error: "" };
        finish((d, s) => { s.ghlSentAt = new Date().toISOString(); s.ghlSnap = s.ghlSnap || {}; if (wantTime) s.ghlSnap.startMs = start; if (wantTitle) s.ghlSnap.title = title;
          logAudit(d, { auth: { label: "Auto (sent to GHL)", role: "system" } }, s, "Sent to GHL", "", [wantTime ? "time " + new Date(start).toISOString().slice(0, 16) : "", wantTitle ? "title" : ""].filter(Boolean).join(" + "));
          if (snapSame("time", Date.parse(s.date), s.ghlSnap.startMs) && snapSame("title", String(s.car || "").trim(), s.ghlSnap.title)) delete s.ghlPush; else { s.ghlPush.tries = 0; s.ghlPush.next = 0; } });
      } else if (r.status === 401 || r.status === 403) {
        ghlPushBlockedUntil = Date.now() + 120000; ghlPushNote = { ...ghlPushNote, error: "GHL refused: this shop's connection isn't allowed to edit calendar events. Turn on \"Edit calendar events\" for its private integration in GHL." };
        finish((d, s) => { s.ghlPush.error = ghlPushNote.error; }); break;
      } else if (r.status >= 400 && r.status < 500 && r.status !== 429) {
        finish((d, s) => { s.ghlPush.tries = (s.ghlPush.tries || 0) + 1; s.ghlPush.error = `GHL wouldn't take the change${why ? ": " + String(why).slice(0, 120) : " (" + r.status + ")"}`; if (s.ghlPush.tries >= 4) s.ghlPush.failed = true; else s.ghlPush.next = Date.now() + Math.pow(2, s.ghlPush.tries) * 60000; });
      } else { finish((d, s) => { s.ghlPush.next = Date.now() + 5 * 60000; s.ghlPush.error = "Couldn't reach GHL just now"; }); }
      await new Promise((ok) => setTimeout(ok, 400));
    }
    ghlPushPending = loadDB().sales.some((x) => x.ghlPush && !x.ghlPush.failed);
  } catch (e) { console.error("GHL push failed:", e.message); } finally { ghlPushBusy = false; }
}
// What a job card shows about the change it just sent to GHL: "sending", "sent", "failed" (with GHL's reason), or "" when the job isn't linked or sync is off.
function ghlSyncOf(db, s) {
  if (calSyncModeOf(db) !== "on" || !(s.ghlOpportunityId || s.ghlAppointmentId) || !s.contactId) return null;
  if (s.ghlPush) return { state: s.ghlPush.failed ? "failed" : (s.ghlPush.error ? "retrying" : "sending"), error: s.ghlPush.error || "" };
  return s.ghlSentAt ? { state: "sent", at: s.ghlSentAt } : { state: "" };
}
app.get("/api/manager/jobs/:id/ghl-sync", requireManager, (req, res) => { const db = loadDB(), s = db.sales.find((x) => x.id === req.params.id); if (!s) return res.status(404).json({ error: "Job not found." }); res.json(ghlSyncOf(db, s) || { state: "" }); });
// "Send now": forget any wait or give-up, try every queued change once more right away, and report GHL's own answer for each job that still can't go.
async function pushNowAndReport() {
  ghlPushBlockedUntil = 0;
  const d = loadDB(); d.sales.forEach((x) => { if (x.ghlPush) { x.ghlPush.failed = false; x.ghlPush.tries = 0; x.ghlPush.next = 0; } }); saveDB(d, true);
  ghlPushPending = true;
  for (let i = 0; i < 40 && ghlPushBusy; i++) await new Promise((ok) => setTimeout(ok, 500));
  await runGhlPush();
  const left = loadDB().sales.filter((x) => x.ghlPush);
  return { sent: ghlPushNote.sent, waiting: left.length, problems: left.map((x) => ({ customer: x.customerName || "", car: String(x.car || "").slice(0, 50), error: x.ghlPush.error || "" })).slice(0, 10) };
}
function reconcileContact(db, contactId, events) {
  const out = { titles: 0, times: 0, calendars: 0, merged: 0, seen: 0, revived: 0, closes: 0, snaps: 0, queued: 0, mergedNames: [], revivedNames: [] };
  if (!events || !events.length) return out;
  const byId = new Map(events.filter((e) => e.id).map((e) => [e.id, e]));
  const mine = () => db.sales.filter((s) => s.contactId === contactId && !s.isRedo);
  const open = (s) => !["arrived", "no_show", "cancelled"].includes(s.status || "pending") && !liveJobWorked(s);
  const note = (sale, field, from, to) => logAudit(db, GHL_SYS, sale, field, from, to);
  // A job that is DEAD here (a no-show, or cancelled by GHL's own message) whose appointment GHL now shows live and moved LATER was rescheduled, and GHL never said so.
  // A person's own Cancel is left alone (it is listed in "Compare with GHL" for the owner to decide).
  const deadHere = mine().filter((j) => (j.status === "no_show" || (j.status === "cancelled" && !j.cancelledManually)) && !j.completed && !j.paid && !isNaN(Date.parse(j.date)));
  const needOrphan = [];
  deadHere.forEach((j) => {
    const jm = Date.parse(j.date), own = evFor(j, byId);
    if (own && evActive(own)) { const ms = evStartMs(own); if (!isNaN(ms) && ms >= jm + GHL_MOVE_MS && ms >= Date.now() - 86400000) { bringBackMoved(db, j, ms); out.revived++; out.revivedNames.push(j.customerName || j.car); } return; }
    needOrphan.push(j);
  });
  uniqueOrphanMatches(db, events, needOrphan).forEach((e, jid) => {          // GHL made a NEW appointment for the reschedule: the job follows it
    const j = db.sales.find((x) => x.id === jid), ms = evStartMs(e), att = resolveSalesRepAttribution(db, "", e.title);
    j.ghlOpportunityId = e.id; j.ghlApptSeen = true; if (e.calendarId) j.calendarId = e.calendarId;
    bringBackMoved(db, j, ms); out.revived++; out.revivedNames.push(j.customerName || j.car);
    if (att && att.salesRepId && j.salesRepId && att.salesRepId !== j.salesRepId) reCloseCredit(db, GHL_RESCHED, j, att, null);
  });
  mine().forEach((j) => {
    const ev = evFor(j, byId);
    if (!ev || evCancelled(ev)) return;
    if (!j.ghlApptSeen) { j.ghlApptSeen = true; out.seen++; }                     // proof that this job's id really is a GHL appointment id
    // The TITLE follows GHL for every job, not only open ones: the price lives in the title, and it is very often corrected after the car has arrived, been worked on or been paid. A job someone cancelled here,
    // or whose title was edited by hand in the tracker (titleLocked), is left alone. A finished job whose new title has no price keeps its price, and a title that is just the total with an upsell never becomes the base price.
    const title = String(ev.title || "").trim();
    if (title && j.status !== "cancelled") {
      const act = mergeSide(db, j, "title", title, ev);
      if (act === "pull") { const was = j.car; j.car = title; j.titleLocked = false; applyTitleRules(db, j, { allowClosed: true, zeroWhenUnpriced: true, actor: "Auto-sync (GHL)" }); note(j, "Car/Title", was, j.car); creditFollowsTitle(db, GHL_SYNC, j, { skipWorked: true }); j.ghlSnap.title = title; settlePush(j); out.titles++; }
      else if (act === "adopt") { if (j.ghlSnap.title !== title) { j.ghlSnap.title = title; out.snaps++; } settlePush(j); }
      else if (act === "push" && !j.ghlPush) { j.ghlPush = { at: Date.now(), tries: 0, next: 0, error: "", failed: false }; ghlPushPending = true; out.queued++; }
    }
    // REPAIR: an earlier version of the rule below read GHL's creation time in the wrong timezone and moved fresh bookings to the early morning. Put every such job back to the close time it had before.
    if (j.closedAtSource === "ghl-created" && !j.closedAtTzRepaired) {
      const hit = (db.auditLog || []).find((a) => a.saleId === j.id && /^Closed At \(when GHL created/.test(a.field || "") && a.oldValue);
      const wasWrong = j.closedAt;
      if (hit) j.closedAt = hit.oldValue;
      else { const d = new Date(j.closedAt); if (!isNaN(d.getTime())) j.closedAt = easternWallClockToUTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()).toISOString(); }
      j.closedAtSource = "tracker"; j.closedAtFromGhl = false; j.closedAtTzRepaired = true;
      note(j, "Closed At (restored: the earlier GHL-time fix had the wrong timezone)", wasWrong, j.closedAt); out.closes++;
    }
    // A booking that reached the tracker LATE (it was sent again, or the first webhook was lost) was stamped with the moment it ARRIVED, which can be the next day and the wrong commission rate. GHL knows when the appointment was
    // really made: use that. Only a close time the tracker stamped itself ("tracker") is replaced, only when GHL's time is at least 6 HOURS earlier (so a timezone slip can never trigger it), and never one GHL sent, a reschedule, or one typed by hand.
    if (j.closedAtSource === "tracker" && !j.closedAtFromGhl && ev.dateAdded) {
      const made = ghlCreatedMs(ev), was = Date.parse(j.closedAt);
      if (!isNaN(made) && !isNaN(was) && was - made > 6 * 3600000 && made <= Date.now()) {
        const before = j.closedAt; j.closedAt = new Date(made).toISOString(); j.closedAtSource = "ghl-created"; j.closedAtFromGhl = true; j.closedAtTzRepaired = true; j.closedAtCheck = false;
        note(j, "Closed At (from GHL creation time)", before, j.closedAt); out.closes++;
      }
    }
    // A close time GHL SENT that is on a different day from when GHL says the appointment was made is never silently changed (a deal can be booked one day and closed with its deposit the next), but it is flagged for a look.
    if (j.closedAtSource === "ghl" && !j.closedAtCheck && !j.closedAtFromGhl && ev.dateAdded) {
      const made = ghlCreatedMs(ev), was = Date.parse(j.closedAt);
      if (!isNaN(made) && !isNaN(was) && was - made > 6 * 3600000 && EASTERN_DAY_FMT.format(new Date(made)) !== EASTERN_DAY_FMT.format(new Date(was))) {
        j.closedAtCheck = true; j.closedAtFromGhl = true;
        note(j, "Closed At (please check)", j.closedAt, `GHL made this appointment ${new Date(made).toISOString()}, but the close time sent is later`); out.closes++;
      }
    }
    if (!open(j)) return;                                                         // the time and the calendar only move for a job that has not been worked
    const ms = evStartMs(ev);
    if (!isNaN(ms)) {
      const act = mergeSide(db, j, "time", ms, ev);
      if (act === "pull") { const was = j.date; j.date = new Date(ms).toISOString(); note(j, "Date/time", was ? String(was).slice(0, 16) : "", j.date.slice(0, 16)); j.ghlSnap.startMs = ms; settlePush(j); out.times++; }
      else if (act === "adopt") { if (j.ghlSnap.startMs !== ms) { j.ghlSnap.startMs = ms; out.snaps++; } settlePush(j); }
      else if (act === "push" && !j.ghlPush) { j.ghlPush = { at: Date.now(), tries: 0, next: 0, error: "", failed: false }; ghlPushPending = true; out.queued++; }
    }
    if (ev.calendarId && ev.calendarId !== j.calendarId) {
      j.calendarId = ev.calendarId; out.calendars++;
      const mapped = db.calendarServiceMap && db.calendarServiceMap[ev.calendarId];
      if (mapped && mapped !== j.baseService) { note(j, "Service", j.baseService, mapped); j.baseService = mapped; }
    }
  });
  const gone = (s) => { const e = evFor(s, byId); return !e || evCancelled(e); };
  if (!db.ghlIdsAreAppointments && db.sales.filter((s) => s.ghlApptSeen).length >= 3) db.ghlIdsAreAppointments = true;
  const stale = mine().filter((s) => open(s) && (s.ghlApptSeen || db.ghlIdsAreAppointments) && s.ghlOpportunityId && !String(s.ghlOpportunityId).includes("~") && gone(s)).sort((a, b) => (a.closedAt || "") < (b.closedAt || "") ? -1 : 1);
  const fresh = mine().filter((s) => open(s) && s.ghlOpportunityId && (e => e && !evCancelled(e))(evFor(s, byId)));
  const used = new Set(), day = (s) => EASTERN_DAY_FMT.format(new Date(s.date));
  stale.forEach((a) => {
    const score = (b) => (titlesMatch(a.car, b.car) ? 2 : 0) + (day(a) === day(b) ? 1 : 0) + (Math.abs(Date.parse(a.date) - Date.parse(b.date)) <= 15 * 60000 ? 1 : 0);
    const cands = fresh.filter((b) => !used.has(b.id) && b.id !== a.id && (b.closedAt || "") >= (a.closedAt || "")).map((b) => [b, score(b)]).filter(([, sc]) => sc >= 1).sort((x, y) => y[1] - x[1]);
    if (!cands.length || (cands.length > 1 && cands[0][1] === cands[1][1])) return;           // nothing similar, or can't tell which: leave both alone
    const b = cands[0][0], bCal = b.calendarId, name = a.customerName || a.car;
    const r = mergeJobPair(db, GHL_SYS, b.id, a.id, { force: true });
    if (r.ok) { used.add(b.id); a.ghlApptSeen = true; if (bCal) a.calendarId = bCal; out.merged++; out.mergedNames.push(name); }
  });
  return out;
}
const syncTimers = new Map();
async function syncContactNow(contactId) {
  const events = await ghlEventsFor(contactId); if (!events) return null;
  const db = loadDB(), flagBefore = !!db.ghlIdsAreAppointments, r = reconcileContact(db, contactId, events);       // load and save with nothing awaited in between
  if (r.titles + r.times + r.calendars + r.merged + r.seen + r.revived + r.closes + r.snaps + r.queued > 0 || !!db.ghlIdsAreAppointments !== flagBefore) saveDB(db);       // only when something changed: it used to rewrite the whole file for every customer, every pass
  return r;
}
function scheduleContactSync(contactId, delayMs) {
  if (!contactId || !ghlConfigured()) return;
  if (syncTimers.has(contactId)) clearTimeout(syncTimers.get(contactId));
  syncTimers.set(contactId, setTimeout(() => { syncTimers.delete(contactId); syncContactNow(contactId).catch(() => {}); }, delayMs == null ? 2000 : delayMs));
}
// "Check GHL now": every customer with an open job from two weeks back to three months ahead.
let ghlHealRunning = false;
const ghlEveryMinutes = () => { const v = process.env.GHL_CHECK_MINUTES; const n = v === undefined || v === "" ? 15 : Number(v); return Number.isFinite(n) && n >= 0 ? n : 15; };      // how often it checks by itself (15 minutes unless set; 0 turns it off)
// Which customers to check against GHL, most urgent first. The window is long (jobs from 14 days ago to 90 days ahead, dead ones back 60 days) and new jobs sit at the END of the data, so cutting the list at its first 300 meant that on a busy
// shop the NEWEST bookings were never checked: a price typed into a title later, a moved appointment, a rescheduled same-day deal. Now: 1) a job with no price, a same-day deal that didn't show, a no-show from the last 3 days, or any job within
// 3 days either way; 2) the next three weeks; 3) the rest, and inside each group whoever was checked longest ago, so every customer is reached in turn.
const healSeen = new Map(), HEAL_BATCH = parseInt(process.env.GHL_HEAL_BATCH, 10) || 300, HEAL_PAUSE_MS = process.env.GHL_HEAL_PAUSE_MS !== undefined && process.env.GHL_HEAL_PAUSE_MS !== "" ? parseInt(process.env.GHL_HEAL_PAUSE_MS, 10) : 150;
function ghlContactsToCheck(db, limit) {
  const now = Date.now(), DAY = 86400000, lo = now - 14 * DAY, loDead = now - 60 * DAY, hi = now + 90 * DAY, dead = (s) => s.status === "no_show" || s.status === "cancelled", tier = new Map();
  db.sales.forEach((s) => {
    if (!s.contactId || s.isRedo) return;
    const at = Date.parse(s.date); if (isNaN(at) || at > hi || at < (dead(s) ? loDead : lo)) return;
    const gap = s.salesRepId && !((parseFloat(s.basePrice) || 0) > 0) && s.titlePrice == null && !s.siblingPriced && s.status !== "cancelled" && !s.priceLocked;
    let t = 2;
    if (gap || (sameDayLapsed(s) && at > now - 3 * DAY) || (s.status === "no_show" && at > now - 3 * DAY) || Math.abs(at - now) <= 3 * DAY) t = 0; else if (at >= now - 14 * DAY && at <= now + 21 * DAY) t = 1;
    if (!tier.has(s.contactId) || t < tier.get(s.contactId)) tier.set(s.contactId, t);
  });
  return [...tier.entries()].sort((a, b) => a[1] - b[1] || (healSeen.get(a[0]) || 0) - (healSeen.get(b[0]) || 0)).slice(0, limit).map((x) => x[0]);
}
async function runGhlHeal() {
  if (!ghlConfigured()) return { configured: false };
  if (ghlHealRunning) return { configured: true, busy: true, checked: 0, titles: 0, times: 0, calendars: 0, merged: 0, revived: 0, mergedNames: [], revivedNames: [], unreadable: 0 };
  ghlHealRunning = true;
  try {
    const db0 = loadDB(), now = Date.now(), lo = now - 14 * 86400000, loDead = now - 60 * 86400000, hi = now + 90 * 86400000, dead = (s) => s.status === "no_show" || s.status === "cancelled";
    const contacts = ghlContactsToCheck(db0, HEAL_BATCH);
    const total = { configured: true, checked: 0, titles: 0, times: 0, calendars: 0, merged: 0, revived: 0, mergedNames: [], revivedNames: [], unreadable: 0 };
    for (const c of contacts) {
      const r = await syncContactNow(c);
      if (!r) { total.unreadable++; continue; }
      total.checked++; healSeen.set(c, Date.now()); ["titles", "times", "calendars", "merged", "revived"].forEach((k) => { total[k] += r[k]; }); total.mergedNames.push(...r.mergedNames); total.revivedNames.push(...r.revivedNames);
      if (HEAL_PAUSE_MS > 0) await new Promise((res) => setTimeout(res, HEAL_PAUSE_MS));
    }
    ghlLast = { at: new Date().toISOString(), result: { checked: total.checked, titles: total.titles, times: total.times, calendars: total.calendars, merged: total.merged, revived: total.revived, unreadable: total.unreadable } };
    return total;
  } finally { ghlHealRunning = false; }
}
app.post("/api/manager/ghl-push/now", requireManager, async (req, res) => { if (!ghlConfigured()) return res.status(400).json({ error: "This shop isn't connected to GHL." }); res.json(await pushNowAndReport()); });
app.post("/api/owner/ghl-heal", requireOwner, async (req, res) => res.json(await runGhlHeal()));
// ---- "Compare with GHL": every place this shop disagrees with GHL, WITHOUT changing anything ----
// kind: rescheduled (dead here, live and later in GHL) | cancelled-here-live-there (a PERSON cancelled it here, GHL still has it live) | cancelled-in-ghl (GHL cancelled it, still live here)
//       | time (a different time in GHL) | noshow-in-ghl (GHL says no-show, still pending here). action: what a tap can do about it ("heal" = the automatic check fixes it).
function alignmentRows(db, contactId, events) {
  const rows = [], now = Date.now(), byId = new Map(events.filter((e) => e.id).map((e) => [e.id, e]));
  const mine = db.sales.filter((s) => s.contactId === contactId && !s.isRedo);
  const row = (j, kind, ev, action) => rows.push({ saleId: j.id, kind, action: action || null, customer: j.customerName || "", car: j.car || "", trackerStatus: j.status || "pending", trackerDate: j.date, ghlStatus: ev ? String(ev.appointmentStatus || ev.status || "") : "", ghlDate: ev ? (normalizeDate(ev.startTime) || null) : null });
  const orphanOf = uniqueOrphanMatches(db, events, mine.filter((j) => (j.status === "no_show" || (j.status === "cancelled" && !j.cancelledManually)) && !j.completed && !j.paid && !isNaN(Date.parse(j.date)) && !(evFor(j, byId) && evActive(evFor(j, byId)))));
  mine.forEach((j) => {
    const jm = Date.parse(j.date); if (isNaN(jm)) return;
    const own = evFor(j, byId), ms = own ? evStartMs(own) : NaN, worked = isServiced(j) || !!j.completed || !!j.paid || j.status === "arrived", dead = j.status === "no_show" || j.status === "cancelled";
    if (dead) {
      if (j.completed || j.paid) return;
      const manual = j.status === "cancelled" && j.cancelledManually;
      if (own && evActive(own) && !isNaN(ms) && ms >= jm + GHL_MOVE_MS && ms >= now - 86400000) return row(j, manual ? "cancelled-here-live-there" : "rescheduled", own, manual ? "bring-back" : "heal");
      if (!manual && orphanOf.has(j.id)) row(j, "rescheduled", orphanOf.get(j.id), "heal");
      return;
    }
    if (worked) return;
    if (!own) { if ((j.ghlOpportunityId || j.ghlAppointmentId) && jm >= now - 86400000) row(j, "not-in-ghl", null, null); return; }   // the job says it came from GHL, but none of this customer's GHL appointments is it
    if (evCancelled(own)) return row(j, "cancelled-in-ghl", own, "cancel");
    if (/no.?show/i.test(String(own.appointmentStatus || own.status || "")) && jm < now) return row(j, "noshow-in-ghl", own, null);
    if (evActive(own) && !isNaN(ms) && Math.abs(ms - jm) > 60000) row(j, "time", own, "heal");
  });
  return rows;
}
async function ghlAlignmentReport() {
  if (!ghlConfigured()) return { configured: false };
  const db = loadDB(), now = Date.now(), lo = now - 14 * 86400000, loDead = now - 60 * 86400000, hi = now + 90 * 86400000, dead = (s) => s.status === "no_show" || s.status === "cancelled";
  const contacts = ghlContactsToCheck(db, 300);
  const rows = []; let checked = 0, unreadable = 0;
  for (const c of contacts) {
    const events = await ghlEventsFor(c); if (!events) { unreadable++; continue; } checked++;
    rows.push(...alignmentRows(db, c, events)); await new Promise((r) => setTimeout(r, 120));
  }
  return { configured: true, location: SHOP_LOCATION_LABEL, checked, unreadable, customers: contacts.length, checkedAt: new Date().toISOString(), differences: rows, lastAutomatic: ghlLast.at, everyMinutes: ghlEveryMinutes() };
}
app.get("/api/owner/ghl-alignment", requireOwner, async (req, res) => { res.set("Cache-Control", "no-store"); res.json(await ghlAlignmentReport()); });
// The one-tap actions for differences that need a decision. Each one re-reads GHL first and refuses if GHL no longer shows the difference.
app.post("/api/owner/ghl-alignment/fix", requireOwner, async (req, res) => {
  if (!ghlConfigured()) return res.json({ configured: false });
  const first = loadDB().sales.find((s) => s.id === (req.body || {}).saleId);
  if (!first || !first.contactId) return res.status(404).json({ error: "Job not found." });
  const events = await ghlEventsFor(first.contactId); if (!events) return res.status(502).json({ error: "Couldn't read GHL just now. Nothing was changed." });
  const db = loadDB(), sale = db.sales.find((s) => s.id === first.id), r = alignmentRows(db, sale.contactId, events).find((x) => x.saleId === sale.id), action = (req.body || {}).action;
  if (!r || r.action !== action) return res.status(409).json({ error: "GHL no longer shows that difference, so nothing was changed." });
  const sys = { auth: { label: "GHL comparison (owner)", role: "system" } };
  if (action === "cancel") { sale.preCancelStatus = sale.status || "pending"; delete sale.cancelledManually; logAudit(db, sys, sale, "Status", sale.status || "pending", "cancelled"); sale.status = "cancelled"; sale.endedAt = new Date().toISOString(); saveDB(db); return res.json({ ok: true }); }
  if (action === "bring-back") { const ev = events.find((e) => e.id === sale.ghlOpportunityId); bringBackMoved(db, sale, evStartMs(ev)); saveDB(db); return res.json({ ok: true }); }
  if (action === "heal") { const out = await syncContactNow(sale.contactId); return res.json({ ok: true, ...(out || {}) }); }
  res.status(400).json({ error: "Unknown action." });
});
// "Compare with GHL" for ONE day: what GHL's calendars show for that day against what the tracker shows, and every reason the counts differ. Reading changes nothing.
app.get("/api/manager/day-compare", requireManager, async (req, res) => {
  res.set("Cache-Control", "no-store");
  if (!ghlConfigured()) return res.json({ configured: false });
  const date = String(req.query.date || ""); if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ error: "Pick a day first." });
  const [Y, M, D] = date.split("-").map(Number), t0 = easternWallClockToUTC(Y, M - 1, D, 0, 0, 0).getTime(), t1 = easternWallClockToUTC(Y, M - 1, D + 1, 0, 0, 0).getTime();
  const headers = { Authorization: `Bearer ${GHL_API_TOKEN}`, Version: "2021-04-15", Accept: "application/json" }, now = Date.now();
  const db = loadDB(), redoCals = redoCalendarSet(db), cals = new Set([...redoCals, ...String(process.env.GHL_SWEEP_CALENDARS || "").split(",").map((x) => x.trim()).filter(Boolean)]);
  db.sales.forEach((x) => { if (x.calendarId && Date.parse(x.date) > now - 120 * 86400000) cals.add(String(x.calendarId)); });
  const evs = [], problems = [], seen = new Set();
  for (const calId of cals) {
    try {
      const r = await fetch(`${GHL_API_BASE}/calendars/events?locationId=${encodeURIComponent(GHL_LOCATION_ID)}&calendarId=${encodeURIComponent(calId)}&startTime=${t0}&endTime=${t1}`, { headers, signal: AbortSignal.timeout(20000) });
      const b = await r.json().catch(() => null);
      if (!r.ok || !b) { problems.push(`GHL said ${r.status} for one calendar`); continue; }
      (b.events || []).forEach((e) => { if (e.id && !seen.has(String(e.id))) { seen.add(String(e.id)); evs.push({ ...e, id: String(e.id), calendarId: e.calendarId || calId }); } });
    } catch (e) { problems.push(e.message || "a calendar couldn't be read"); }
    await new Promise((ok) => setTimeout(ok, 100));
  }
  const dayOf = (iso) => { const t = Date.parse(iso); return isNaN(t) ? "" : EASTERN_DAY_FMT.format(new Date(t)); };
  const jobs = db.sales.filter((x) => dayOf(x.date) === date), isDead = (x) => x.status === "cancelled" || x.status === "no_show", live = jobs.filter((x) => !isDead(x));
  const active = evs.filter((e) => !evCancelled(e)), byId = new Map(active.map((e) => [e.id, e])), matched = new Set(), rows = [];
  const row = (kind, j, ev, action) => rows.push({ kind, action: action || null, saleId: j ? j.id : null, contactId: (j && j.contactId) || (ev && ev.contactId) || null, customer: j ? (j.customerName || "") : "", car: j ? (j.car || "") : "", trackerStatus: j ? (j.status || "pending") : "", trackerDate: j ? j.date : null, ghlTitle: ev ? String(ev.title || "") : "", ghlStatus: ev ? String(ev.appointmentStatus || ev.status || "") : "", ghlDate: ev ? (normalizeDate(ev.startTime) || null) : null, eventId: ev ? ev.id : null });
  const unmatched = [];
  live.forEach((j) => {
    let ev = evFor(j, byId);
    if (!ev && j.contactId) ev = active.find((e) => !matched.has(e.id) && e.contactId && e.contactId === j.contactId && Math.abs(evStartMs(e) - Date.parse(j.date)) < 60000 && (!j.calendarId || !e.calendarId || String(j.calendarId) === String(e.calendarId)));
    if (ev) { matched.add(ev.id); const t = String(ev.title || "").trim(); if (t && t !== String(j.car || "").trim()) row("title", j, ev, j.titleLocked ? null : "heal"); return; }
    if (!(j.ghlOpportunityId || j.ghlAppointmentId)) { row(j.isRedo ? "redo-here" : "only-here", j, null, null); return; }
    unmatched.push(j);
  });
  const byContact = new Map(); unmatched.forEach((j) => { if (j.contactId) byContact.set(j.contactId, true); });
  const cEvents = new Map(); let unreadable = 0;
  for (const c of byContact.keys()) { const e = await ghlEventsFor(c); if (e) cEvents.set(c, e); else unreadable++; await new Promise((ok) => setTimeout(ok, 100)); }
  const fresh = loadDB();
  unmatched.forEach((j) => {
    const events = cEvents.get(j.contactId); if (!events) { row("unreadable", j, null, null); return; }
    const found = alignmentRows(fresh, j.contactId, events).filter((r) => r.saleId === j.id);
    if (found.length) { const r = found[0], ev = events.find((e) => String(e.id) === String(r.ghlId || "")) || evFor(j, new Map(events.map((e) => [String(e.id), e]))); row(r.kind, j, ev || { startTime: r.ghlDate, appointmentStatus: r.ghlStatus }, r.action); return; }
    const own = evFor(j, new Map(events.map((e) => [String(e.id), e])));
    if (own && !evCancelled(own) && dayOf(own.startTime) && dayOf(normalizeDate(own.startTime)) !== date) row("time", j, own, isServiced(j) || j.completed || j.paid || j.status === "arrived" ? null : "heal");
    else if (own && evCancelled(own)) row("cancelled-in-ghl", j, own, null);
    else row("not-in-ghl", j, null, null);
  });
  active.forEach((e) => {
    if (matched.has(e.id)) return;
    const mine = fresh.sales.find((x) => [x.ghlOpportunityId, x.ghlAppointmentId].some((i) => i && String(i).split("~")[0] === e.id));
    if (mine) { row("moved-here", mine, e, "heal"); return; }
    if (e.contactId && fresh.sales.some((x) => x.contactId === e.contactId && Math.abs(Date.parse(x.date) - evStartMs(e)) < 60000)) return;
    row("missing-here", null, e, null);
  });
  jobs.filter((x) => x.ghlPush).forEach((x) => { row("push-waiting", x, null, null); rows[rows.length - 1].reason = x.ghlPush.failed ? (x.ghlPush.error || "GHL wouldn't take the change") + ". Not retrying: fix it in GHL by hand." : (x.ghlPush.error ? x.ghlPush.error + ". Trying again." : "On its way to GHL."); });
  const dead = jobs.filter(isDead).length, redo = live.filter((x) => x.isRedo).length, byHand = live.filter((x) => !x.isRedo && !(x.ghlOpportunityId || x.ghlAppointmentId)).length;
  res.json({ configured: true, date, ghl: { active: active.length, redoCalendar: active.filter((e) => redoCals.has(String(e.calendarId))).length }, tracker: { total: jobs.length, live: live.length, deadOrCancelled: dead, redo, byHand }, rows: rows.slice(0, 80), unreadable, problems: problems.slice(0, 3), checkedAt: new Date().toISOString() });
});
// One-tap catch-up for one job from the day compare: the same thing the automatic check does for a customer, nothing more.
app.post("/api/manager/day-compare/sync", requireManager, async (req, res) => {
  if (!ghlConfigured()) return res.json({ configured: false });
  const sale = loadDB().sales.find((x) => x.id === (req.body || {}).saleId);
  if (!sale || !sale.contactId) return res.status(404).json({ error: "Job not found." });
  const r = await syncContactNow(sale.contactId); if (!r) return res.status(502).json({ error: "Couldn't read GHL just now. Nothing was changed." });
  res.json({ ok: true, ...r, locked: !!(loadDB().sales.find((x) => x.id === sale.id) || {}).titleLocked });
});
// The same report for the rep tracker, so one screen can show all the shops. Read-only.
app.post("/api/cross-location/ghl-heal", async (req, res) => { if (!crossSecretOk(req)) return res.status(401).json({ error: "Bad secret." }); res.json(await runGhlHeal()); });
app.get("/api/cross-location/ghl-alignment", async (req, res) => { if (!crossSecretOk(req)) return res.status(401).json({ error: "Bad secret." }); res.set("Cache-Control", "no-store"); res.json(await ghlAlignmentReport()); });
app.get("/api/owner/ghl-sync-status", requireOwner, (req, res) => {
  const db = loadDB(), openJobs = db.sales.filter((s) => s.contactId && !["arrived", "no_show", "cancelled"].includes(s.status || "pending") && Date.parse(s.date) >= Date.now() - 86400000);
  const pend = db.sales.filter((s) => s.ghlPush), errs = [...new Set(pend.map((s) => s.ghlPush.error).filter(Boolean))].slice(0, 2);
  res.json({ configured: ghlConfigured(), upcoming: openJobs.length, matched: openJobs.filter((s) => s.ghlApptSeen).length, lastRunAt: ghlLast.at, lastResult: ghlLast.result, everyMinutes: ghlEveryMinutes(), calSync: calSyncModeOf(db), push: { waiting: pend.filter((s) => !s.ghlPush.failed).length, failed: pend.filter((s) => s.ghlPush.failed).length, sent: ghlPushNote.sent, lastSentAt: ghlPushNote.at, error: ghlPushNote.error || errs[0] || "" } });
});

// Lets a manager see EXACTLY what GHL has for this job's customer, so the right title (and time) can be applied with one
// tap when the automatic sync can't tell two appointments apart (for example two jobs that were bulk-imported with the
// same time). It only reads from GHL; nothing changes until a manager picks one.
app.get("/api/manager/jobs/:id/ghl-appointments", requireManager, async (req, res) => {
  if (!GHL_API_TOKEN || !GHL_LOCATION_ID) return res.json({ configured: false });
  const db = loadDB();
  const sale = db.sales.find((s) => s.id === req.params.id);
  if (!sale) return res.status(404).json({ error: "Job not found." });
  if (!sale.contactId) return res.json({ configured: true, appointments: [], note: "This job has no GHL contact on file, so there's nothing to compare." });
  let events;
  try {
    const r = await fetch(`${GHL_API_BASE}/contacts/${sale.contactId}/appointments`, { headers: { Authorization: `Bearer ${GHL_API_TOKEN}`, Version: "2021-07-28", Accept: "application/json" } });
    if (!r.ok) throw new Error(`GHL answered ${r.status}`);
    const body = await r.json();
    events = (body && body.events) || [];
  } catch (e) {
    return res.status(502).json({ error: "Couldn't reach GHL: " + (e.message || "unknown error") });
  }
  const mine = db.sales.filter((s) => s.contactId === sale.contactId && s.status !== "cancelled");
  // Two jobs for this customer at the same time (e.g. bulk-imported together) can't be told apart, so don't hint at all.
  const sameSlot = mine.filter((s) => Math.abs(Date.parse(s.date) - Date.parse(sale.date)) <= 60000).length > 1;
  const ownEvent = events.find((e) => e.id && e.id === sale.ghlOpportunityId);
  const match = sameSlot && !ownEvent ? null : appointmentForJob(sale, events, mine, new Date());
  const appointments = events.map((e) => {
    const title = String(e.title || "").trim();
    return {
      id: e.id || "", title, startTime: normalizeDate(e.startTime) || null, status: String(e.appointmentStatus || e.status || ""),
      matchesThisJob: !!match && match === e,
      sameTitleAsJob: title === sale.car,
      belongsToAnotherJob: !!e.id && db.sales.some((s) => s.id !== sale.id && s.contactId === sale.contactId && s.ghlOpportunityId === e.id),
    };
  }).sort((a, b) => String(a.startTime || "").localeCompare(String(b.startTime || "")));
  res.json({ configured: true, currentTitle: sale.car, currentDate: sale.date, appointments });
});

app.post("/api/owner/title-sync-now", requireOwner, async (req, res) => {
  const result = await runTitleSync();
  res.json({ ok: true, ...result });
});

async function ghlTestCall(db, label, url) {
  if (!db.debugLog) db.debugLog = [];
  if (!GHL_API_TOKEN || !GHL_LOCATION_ID) {
    return { error: "GHL_API_TOKEN and GHL_LOCATION_ID must be set as environment variables first." };
  }
  try {
    const ghlRes = await fetch(url, {
      headers: { Authorization: `Bearer ${GHL_API_TOKEN}`, Version: "2021-07-28", Accept: "application/json" },
    });
    const bodyText = await ghlRes.text();
    let parsed;
    try { parsed = JSON.parse(bodyText); } catch (e) { parsed = bodyText; }
    db.debugLog.unshift({ receivedAt: new Date().toISOString(), endpoint: label, requestUrl: url, responseStatus: ghlRes.status, responseBody: parsed });
    db.debugLog = db.debugLog.slice(0, 30);
    saveDB(db);
    return { ok: true, status: ghlRes.status };
  } catch (e) {
    db.debugLog.unshift({ receivedAt: new Date().toISOString(), endpoint: label, error: e.message });
    db.debugLog = db.debugLog.slice(0, 30);
    saveDB(db);
    return { error: e.message };
  }
}

app.post("/api/owner/ghl-import-test", requireOwner, async (req, res) => {
  const db = loadDB();
  const r = await ghlTestCall(db, "ghl-import-test", `https://services.leadconnectorhq.com/opportunities/search?location_id=${GHL_LOCATION_ID}&limit=5`);
  if (r.error) return res.status(400).json(r);
  res.json({ ...r, note: "Check the Webhook Debug Log to see the full raw response." });
});

// Test 2 — get the real pipeline stage names, so we can identify which stage ID means
// "Booked w/ Deposit" (the search results showed IDs, not names).
app.post("/api/owner/ghl-test-pipelines", requireOwner, async (req, res) => {
  const db = loadDB();
  const r = await ghlTestCall(db, "ghl-test-pipelines", `https://services.leadconnectorhq.com/opportunities/pipelines?locationId=${GHL_LOCATION_ID}`);
  if (r.error) return res.status(400).json(r);
  res.json({ ...r, note: "Check the debug log for pipeline stage names and IDs." });
});

// Test 2b — now that we know the real "Booked W Deposit" stage ID, pull opportunities
// filtered specifically to that stage, instead of just the most recent leads overall.
app.post("/api/owner/ghl-test-booked-stage", requireOwner, async (req, res) => {
  const db = loadDB();
  const stageId = req.body.stageId;
  if (!stageId) return res.status(400).json({ error: "stageId is required." });
  const url = `https://services.leadconnectorhq.com/opportunities/search?location_id=${GHL_LOCATION_ID}&pipeline_stage_id=${stageId}&limit=5`;
  const r = await ghlTestCall(db, "ghl-test-booked-stage", url);
  if (r.error) return res.status(400).json(r);
  res.json({ ...r, note: "Check the debug log — this should show real booked jobs, hopefully with a real assignedTo value this time." });
});

// Test 3 — look up one specific contact directly, to check whether their assigned
// "Owner" (sales rep) shows up at the contact level, since it wasn't in the opportunity data.
app.post("/api/owner/ghl-test-contact", requireOwner, async (req, res) => {
  const db = loadDB();
  const contactId = req.body.contactId;
  if (!contactId) return res.status(400).json({ error: "contactId is required." });
  const r = await ghlTestCall(db, "ghl-test-contact", `https://services.leadconnectorhq.com/contacts/${contactId}`);
  if (r.error) return res.status(400).json(r);
  res.json({ ...r, note: "Check the debug log for the contact's real field names, especially anything like 'assignedTo' or 'owner'." });
});

// Test 4 — pull calendar/appointment data for one contact, since that's where the car
// (appointment title) and real service date/time actually live.
app.post("/api/owner/ghl-test-appointments", requireOwner, async (req, res) => {
  const db = loadDB();
  const contactId = req.body.contactId;
  if (!contactId) return res.status(400).json({ error: "contactId is required." });
  const r = await ghlTestCall(db, "ghl-test-appointments", `https://services.leadconnectorhq.com/contacts/${contactId}/appointments`);
  if (r.error) return res.status(400).json(r);
  res.json({ ...r, note: "Check the debug log for the appointment title (car) and real date/time." });
});

// Test 5 — the appointment's assignedUserId is just a random-looking ID, not a name.
// This resolves it into the actual person's real name, so we can match it against your
// registered sales reps/managers/techs the same way the webhook flow already does.
app.post("/api/owner/ghl-test-user", requireOwner, async (req, res) => {
  const db = loadDB();
  const userId = req.body.userId;
  if (!userId) return res.status(400).json({ error: "userId is required." });
  const r = await ghlTestCall(db, "ghl-test-user", `https://services.leadconnectorhq.com/users/${userId}`);
  if (r.error) return res.status(400).json(r);
  res.json({ ...r, note: "Check the debug log — looking for firstName/lastName or a name field." });
});

// The title text itself usually names the service — a low-risk way to fill this in using
// data we already have, rather than guessing from an unconfirmed calendar-ID mapping.
function guessServiceFromTitle(title) {
  const t = (title || "").toLowerCase();
  if (t.includes("ceramic")) return "Ceramic Coating";
  if (t.includes("tint")) return "Window Tint";
  if (t.includes("ppf")) return "PPF";
  return "";
}

// ---------- GHL bulk import — Phase 2: the real thing ----------
// Pulls opportunities from the "Booked W Deposit" stage, looks up each contact's actual
// appointment (car, real date), and imports using the exact same upsert logic as the live
// webhook flow — so re-running this is always safe, never creates duplicates. Runs in
// small batches with a resumable cursor rather than all at once, both to stay well under
// any request timeout and so a dry-run preview can be checked before anything is saved.
app.post("/api/owner/ghl-bulk-import", requireOwner, async (req, res) => {
  const db = loadDB();
  if (!GHL_API_TOKEN || !GHL_LOCATION_ID) {
    return res.status(400).json({ error: "GHL_API_TOKEN and GHL_LOCATION_ID must be set first." });
  }
  const stageId = req.body.stageId;
  const cutoffDate = req.body.cutoffDate || null; // "YYYY-MM-DD" — only import appointments on/after this
  const dryRun = !!req.body.dryRun;
  const batchSize = Math.min(parseInt(req.body.batchSize, 10) || 15, 25); // capped for safety
  if (!stageId) return res.status(400).json({ error: "stageId is required." });

  if (db.ghlImportCursor === undefined) db.ghlImportCursor = null;
  if (db.ghlImportImportedCount === undefined) db.ghlImportImportedCount = 0;

  const baseUrl = `https://services.leadconnectorhq.com/opportunities/search?location_id=${GHL_LOCATION_ID}&pipeline_stage_id=${stageId}&limit=${batchSize}`;
  const url = db.ghlImportCursor || baseUrl;

  let searchRes, searchBody;
  try {
    searchRes = await fetch(url, { headers: { Authorization: `Bearer ${GHL_API_TOKEN}`, Version: "2021-07-28", Accept: "application/json" } });
    searchBody = await searchRes.json();
  } catch (e) {
    return res.status(500).json({ error: "Failed to reach GHL: " + e.message });
  }
  if (!searchRes.ok) {
    if (!db.debugLog) db.debugLog = [];
    db.debugLog.unshift({ receivedAt: new Date().toISOString(), endpoint: "ghl-bulk-import", requestUrl: url, responseStatus: searchRes.status, responseBody: searchBody });
    db.debugLog = db.debugLog.slice(0, 30);
    saveDB(db);
    return res.status(400).json({ error: `GHL returned ${searchRes.status} — check the Webhook Debug Log for the exact reason.`, detail: searchBody });
  }

  const opportunities = searchBody.opportunities || [];
  const results = { processed: 0, imported: 0, skippedOld: 0, skippedNoAppointment: 0, errors: [] };
  const preview = [];

  for (const opp of opportunities) {
    results.processed++;
    try {
      const apptUrl = `https://services.leadconnectorhq.com/contacts/${opp.contactId}/appointments`;
      const apptRes = await fetch(apptUrl, { headers: { Authorization: `Bearer ${GHL_API_TOKEN}`, Version: "2021-07-28", Accept: "application/json" } });
      const apptBody = await apptRes.json().catch(() => null);
      const events = (apptBody && apptBody.events) || [];
      if (events.length === 0) { results.skippedNoAppointment++; continue; }
      // If a contact has multiple appointments, the most recently created one is usually
      // the one tied to this specific deposit.
      const appt = events.slice().sort((a, b) => (a.dateAdded < b.dateAdded ? 1 : -1))[0];
      const normalizedDate = normalizeDate(appt.startTime);
      if (cutoffDate && normalizedDate && normalizedDate.slice(0, 10) < cutoffDate) { results.skippedOld++; continue; }

      const contact = opp.contact || {};
      // The real "closed" moment — when GHL's opportunity actually moved to Won — not
      // whenever this import happened to run. Without this, every bulk-imported job's
      // business-hours classification was silently based on the import's run time.
      const realClosedAt = opp.lastStatusChangeAt || opp.createdAt || null;
      // Which calendar this came through is a far more reliable signal than the title text
      // for what service this actually is — a genuine online booking's title is often just
      // the customer's name, with no service keyword to guess from at all, but the calendar
      // itself is unambiguous.
      const calendarService = (db.calendarServiceMap || {})[appt.calendarId];
      const record = {
        ghlOpportunityId: opp.id, contactId: opp.contactId,
        car: appt.title || "", date: appt.startTime, basePrice: opp.monetaryValue,
        customerName: contact.name || "", customerPhone: contact.phone || "", customerEmail: contact.email || "",
        baseService: calendarService || guessServiceFromTitle(appt.title), closedAt: realClosedAt,
        calendarId: appt.calendarId || null,
      };
      if (dryRun) preview.push(record);
      else { upsertSaleFromGHL(db, record); results.imported++; }
      // Small pacing delay between per-contact lookups — stays well under GHL's rate limits.
      await new Promise((r) => setTimeout(r, 200));
    } catch (e) {
      results.errors.push({ opportunityId: opp.id, error: e.message });
    }
  }

  if (!dryRun) {
    // Use GHL's own complete next-page URL as-is, rather than reconstructing pagination
    // params by hand — that reconstruction was the actual cause of the 422 error.
    db.ghlImportCursor = (searchBody.meta && searchBody.meta.nextPageUrl) ? searchBody.meta.nextPageUrl : null;
    db.ghlImportImportedCount = (db.ghlImportImportedCount || 0) + results.imported;
    saveDB(db);
  }

  res.json({
    ok: true, dryRun, ...results, preview: dryRun ? preview : undefined,
    hasMore: !!(searchBody.meta && searchBody.meta.nextPageUrl) && opportunities.length > 0,
    totalAvailable: searchBody.meta ? searchBody.meta.total : null,
    totalImportedSoFar: db.ghlImportImportedCount || 0,
  });
});

// Repairs the real closing timestamp on jobs already sitting in the tracker from a
// previous import that ran before this fix existed. Uses its OWN separate progress
// cursor from the main import, so running one never interferes with the other. Only
// touches closedAt — price, status, attribution, everything else stays exactly as-is.
app.post("/api/owner/ghl-repair-closedat", requireOwner, async (req, res) => {
  const db = loadDB();
  if (!GHL_API_TOKEN || !GHL_LOCATION_ID) {
    return res.status(400).json({ error: "GHL_API_TOKEN and GHL_LOCATION_ID must be set first." });
  }
  const stageId = req.body.stageId;
  const dryRun = !!req.body.dryRun;
  const batchSize = Math.min(parseInt(req.body.batchSize, 10) || 15, 25);
  if (!stageId) return res.status(400).json({ error: "stageId is required." });

  if (db.ghlRepairCursor === undefined) db.ghlRepairCursor = null;
  if (db.ghlRepairFixedCount === undefined) db.ghlRepairFixedCount = 0;

  const baseUrl = `https://services.leadconnectorhq.com/opportunities/search?location_id=${GHL_LOCATION_ID}&pipeline_stage_id=${stageId}&limit=${batchSize}`;
  const url = db.ghlRepairCursor || baseUrl;

  let searchRes, searchBody;
  try {
    searchRes = await fetch(url, { headers: { Authorization: `Bearer ${GHL_API_TOKEN}`, Version: "2021-07-28", Accept: "application/json" } });
    searchBody = await searchRes.json();
  } catch (e) {
    return res.status(500).json({ error: "Failed to reach GHL: " + e.message });
  }
  if (!searchRes.ok) return res.status(400).json({ error: `GHL returned ${searchRes.status}`, detail: searchBody });

  const opportunities = searchBody.opportunities || [];
  const results = { processed: 0, fixed: 0, noMatchingJob: 0, alreadyCorrect: 0, preview: [] };

  opportunities.forEach((opp) => {
    results.processed++;
    const sale = db.sales.find((s) => s.ghlOpportunityId === opp.id);
    if (!sale) { results.noMatchingJob++; return; }
    const correctClosedAt = opp.lastStatusChangeAt || opp.createdAt || null;
    if (!correctClosedAt) return;
    if (sale.closedAt === correctClosedAt) { results.alreadyCorrect++; return; }
    const before = sale.closedAt;
    if (dryRun) {
      results.preview.push({ car: sale.car, before, after: correctClosedAt });
    } else {
      sale.closedAt = correctClosedAt;
      results.fixed++;
    }
  });

  if (!dryRun) {
    db.ghlRepairCursor = (searchBody.meta && searchBody.meta.nextPageUrl) ? searchBody.meta.nextPageUrl : null;
    db.ghlRepairFixedCount = (db.ghlRepairFixedCount || 0) + results.fixed;
    saveDB(db);
  }

  res.json({
    ok: true, dryRun, ...results,
    hasMore: !!(searchBody.meta && searchBody.meta.nextPageUrl) && opportunities.length > 0,
    totalFixedSoFar: db.ghlRepairFixedCount || 0,
  });
});

app.get("/api/owner/ghl-repair-closedat-status", requireOwner, (req, res) => {
  const db = loadDB();
  res.json({ cursorSet: !!db.ghlRepairCursor, totalFixedSoFar: db.ghlRepairFixedCount || 0 });
});

app.post("/api/owner/ghl-repair-closedat-reset", requireOwner, (req, res) => {
  const db = loadDB();
  db.ghlRepairCursor = null;
  db.ghlRepairFixedCount = 0;
  saveDB(db);
  res.json({ ok: true });
});

app.get("/api/owner/ghl-bulk-import-status", requireOwner, (req, res) => {
  const db = loadDB();
  res.json({ cursorSet: !!db.ghlImportCursor, totalImportedSoFar: db.ghlImportImportedCount || 0 });
});

app.post("/api/owner/ghl-bulk-import-reset", requireOwner, (req, res) => {
  const db = loadDB();
  db.ghlImportCursor = null;
  db.ghlImportImportedCount = 0;
  saveDB(db);
  res.json({ ok: true });
});

function csvEscape(val) {
  const s = String(val === undefined || val === null ? "" : val);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

// Spreadsheet export of every job in a period, ready to open in Excel/Sheets.
app.get("/api/owner/export/csv", requireOwner, (req, res) => {
  const db = loadDB();
  const { start, end } = dateRangeFor(req.query);
  const sales = db.sales.filter((s) => inRange(s.date, start, end));
  const headers = ["Date", "Car", "Customer", "Phone", "Email", "Base Service", "Worked By", "Base Price", "Upsell Total", "Total", "Status", "Completed", "Paid", "Payment Method", "Paid at (ET)", "Marked paid by", "Upsells (detail)"];
  const rows = sales.map((s) => {
    const upsells = resolveUpsellNames(s.upsells, db);
    const upsellDetail = upsells.map((u) => `${u.name}: ${money2(u.price)} (${u.attributedToName})`).join("; ");
    return [
      s.date || "", s.car || "", s.customerName || "", s.customerPhone || "", s.customerEmail || "",
      s.baseService || "", s.employeeNames || "Unassigned", money2(s.basePrice), money2(saleUpsellTotal(s)), money2(saleTotal(s)),
      s.status || "pending", s.completed ? "Yes" : "No", s.paid ? "Yes" : "No", s.paymentMethod || "", (s.paidAt ? new Date(s.paidAt).toLocaleString("en-US", { timeZone: "America/New_York" }) : ""), s.paidBy || "", upsellDetail,
    ];
  });
  const csv = [headers, ...rows].map((r) => r.map(csvEscape).join(",")).join("\n");
  const filename = `sbn-tracker-export-${new Date().toISOString().slice(0, 10)}.csv`;
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.setHeader("Content-Type", "text/csv");
  res.send(csv);
});

app.get("/api/owner/summary", requireOwner, (req, res) => {
  const db = loadDB();
  const { start, end } = dateRangeFor(req.query);
  const sales = revenueEligible(db.sales.filter((s) => inRange(s.date, start, end)), db);
  // "Total revenue" means money actually collected — decided purely by whether payment
  // (cash, card, or both) has been marked, regardless of whether Service Complete is
  // checked. A job can be paid before the work is finished (deposit, pay-ahead, etc.) and
  // that money is real the moment it's collected.
  const realizedSales = sales.filter((s) => s.paid);
  const totalRevenue = realizedSales.reduce((a, s) => a + saleTotal(s), 0);
  const totalUpsell = realizedSales.reduce((a, s) => a + saleUpsellTotal(s), 0);
  // Walk-in revenue — how much of that realized total came from walk-ins specifically,
  // same paid basis as Total Revenue so the numbers are a genuine breakdown, not a
  // different measurement.
  const walkInRevenue = realizedSales.filter((s) => s.isWalkIn).reduce((a, s) => a + saleTotal(s), 0);
  // "Cars serviced" means the job is actually done — a manager marked it Service Complete.
  // Everything still on the schedule (booked, arrived-but-not-done, etc.) doesn't count yet.
  const completedSales = sales.filter((s) => s.completed);
  const carCount = completedSales.length;
  const attachRate = carCount ? (completedSales.filter((s) => (s.upsells || []).length > 0).length / carCount) * 100 : 0;

  // Booking pipeline breakdown — separate from the strict "Total Revenue" above, this shows
  // what's still upcoming (booked but hasn't happened yet) vs. what's already shown up
  // (regardless of whether it's been fully wrapped up and paid).
  const pendingSales = sales.filter((s) => !s.status || s.status === "pending");
  const bookedNotShownValue = pendingSales.reduce((a, s) => a + saleTotal(s), 0);
  const bookedNotShownCount = pendingSales.length;
  const shownUpSales = sales.filter((s) => s.status === "arrived");
  const shownUpValue = shownUpSales.reduce((a, s) => a + saleTotal(s), 0);
  const shownUpCount = shownUpSales.length;

  // Base price isn't split per tech since jobs are tag-teamed — "cars worked" and each
  // person's own logged upsell revenue are the numbers that stay unambiguous here.
  const perEmployee = db.employees.map((emp) => {
    const carsWorked = sales.filter((s) => saleEmployeeIds(s).includes(emp.id));
    const myUpsellRevenue = sales.reduce((a, s) => a + (s.upsells || []).filter((u) => u.employeeId === emp.id).reduce((x, u) => x + (parseFloat(u.price) || 0), 0), 0);
    return { id: emp.id, name: emp.name, cars: carsWorked.length, upsellRevenue: myUpsellRevenue };
  });
  // Managers upsell too, and some work cars hands-on (marked "manager also helped" on the job), which counts as a car worked just like a tech's.
  const perManager = db.managers.map((mgr) => {
    const myUpsellRevenue = sales.reduce((a, s) => a + (s.upsells || []).filter((u) => u.managerId === mgr.id).reduce((x, u) => x + (parseFloat(u.price) || 0), 0), 0);
    return { id: mgr.id, name: mgr.name, cars: sales.filter((s) => (s.managerHelperIds || []).includes(mgr.id)).length, upsellRevenue: myUpsellRevenue };
  });
  // Sales reps get commission on the BASE sale, only when it showed (manager-marked) —
  // completely separate from upsell commission the techs/managers earn.
  const perSalesRep = db.salesReps.map((rep) => {
    const mine = sales.filter((s) => s.salesRepId === rep.id && !redoFree(s));
    const showed = mine.filter((s) => s.status === "arrived");
    const showedValue = showed.reduce((a, s) => a + (parseFloat(s.basePrice) || 0), 0);
    const commission = showed.reduce((a, s) => a + salesRepCommissionForSale(rep, s).amount, 0);
    return { id: rep.id, name: rep.name, totalBooked: mine.length, showedCount: showed.length, showedValue, commissionRate: rep.commissionRate || 0, commission };
  });

  const leaderboard = [];
  const grouped = {};
  sales.forEach((s) => resolveUpsellNames(s.upsells, db).forEach((u) => {
    const key = u.name.trim() + "||" + u.attributedToName;
    grouped[key] = grouped[key] || { upsell: u.name.trim(), employee: u.attributedToName, count: 0, revenue: 0 };
    grouped[key].count += 1;
    grouped[key].revenue += parseFloat(u.price) || 0;
  }));
  Object.values(grouped).sort((a, b) => b.revenue - a.revenue).forEach((r) => leaderboard.push(r));

  res.json({
    totalRevenue, totalUpsellRevenue: totalUpsell, walkInRevenue,
    upsellPercentOfRevenue: totalRevenue ? (totalUpsell / totalRevenue) * 100 : 0,
    carCount, attachRate, perEmployee, perManager, perSalesRep, leaderboard,
    bookedNotShownValue, bookedNotShownCount, shownUpValue, shownUpCount,
  });
});

// ---------- Statistics ----------
// "Money" on this page means exactly what the Dashboard's Total revenue means: jobs marked PAID, counted
// on the day of the appointment, never cancelled, and nothing dated before the revenue start date. That
// way the two screens can never disagree. Days are Eastern days, same as everywhere else in the app.
const ymdOf = (iso) => EASTERN_DAY_FMT.format(new Date(iso));
const shiftYmd = (ymd, n) => { const d = new Date(ymd + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const daysBetweenYmd = (a, b) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 86400000);
const mondayOfYmd = (ymd) => shiftYmd(ymd, -((new Date(ymd + "T12:00:00Z").getUTCDay() + 6) % 7));
const EASTERN_WEEKDAY_HOUR_FMT = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "long", hour: "2-digit", hourCycle: "h23" });
function easternWeekdayHour(iso) {
  const p = Object.fromEntries(EASTERN_WEEKDAY_HOUR_FMT.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return { weekday: p.weekday, hour: Number(p.hour) };
}
const statRound = (n) => Math.round((n || 0) * 100) / 100;
const statSum = (list, f) => list.reduce((a, x) => a + f(x), 0);
const WEEKDAYS_MON_FIRST = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

// The headline numbers, worked out the same way for the chosen period and for the one before it, so
// every tile can show how it compares.
function statsHeadline(db, start, end) {
  const inP = (iso) => inRange(iso, start, end);
  const sales = revenueEligible(db.sales.filter((s) => inP(s.date)), db);
  const paid = sales.filter((s) => s.paid);
  const revenue = statSum(paid, saleTotal);
  const upsellRevenue = statSum(paid, saleUpsellTotal);
  const completed = sales.filter((s) => s.completed);
  const pending = sales.filter((s) => !s.status || s.status === "pending");
  const arrived = sales.filter((s) => s.status === "arrived").length;
  const noShow = sales.filter((s) => s.status === "no_show").length;
  const cancelled = db.sales.filter((s) => inP(s.date) && s.status === "cancelled" && afterRevenueStart(s, db)).length;
  const closed = db.sales.filter((s) => s.status !== "cancelled" && !resched(s) && !sameDayOut(s) && !redoFree(s) && afterRevenueStart(s, db) && inP(closeTime(s)));
  const dealValue = statSum(closed, (s) => parseFloat(s.basePrice) || 0);
  return {
    revenue: statRound(revenue), paidJobs: paid.length, avgTicket: statRound(paid.length ? revenue / paid.length : 0),
    upsellRevenue: statRound(upsellRevenue), upsellPercent: revenue ? (upsellRevenue / revenue) * 100 : 0,
    carsServiced: completed.length, attachRate: completed.length ? (completed.filter((s) => (s.upsells || []).length > 0).length / completed.length) * 100 : 0,
    arrived, noShow, noShowRate: arrived + noShow ? (noShow / (arrived + noShow)) * 100 : 0,
    dealsClosed: closed.length, dealValue: statRound(dealValue), avgDeal: closed.length ? statRound(dealValue / closed.length) : 0,
    walkInRevenue: statRound(statSum(paid.filter((s) => s.isWalkIn), saleTotal)), onlineRevenue: statRound(statSum(paid.filter((s) => s.isOnlineBooking), saleTotal)),
    pendingJobs: pending.length, pendingValue: statRound(statSum(pending, saleTotal)),
    cancelled, cancelRate: cancelled + sales.length ? (cancelled / (cancelled + sales.length)) * 100 : 0,
    tips: statRound(statSum(db.tips.filter((t) => inP(t.date)), (t) => t.amount || 0)),
  };
}

// The same kind of period, one step back - calendar-aware (last month, last year, the 14 days before a
// pay period), so "vs previous" compares like with like.
function previousStatsQuery(q, today) {
  if (q.period === "all") return null;
  if (q.period === "day") return { period: "day", date: shiftYmd(q.date, -1) };
  if (q.period === "week") return { period: "week", date: shiftYmd(q.date, -7) };
  if (q.period === "payperiod") return { period: "payperiod", date: shiftYmd(q.date, -14) };
  if (q.period === "year") return { period: "year", date: `${Number(q.date.slice(0, 4)) - 1}-01-01` };
  if (q.period === "custom") { const len = daysBetweenYmd(q.startDate, q.endDate) + 1; return { period: "custom", startDate: shiftYmd(q.startDate, -len), endDate: shiftYmd(q.startDate, -1) }; }
  const [y, mo] = q.month.split("-").map(Number);
  return { period: "month", month: mo === 1 ? `${y - 1}-12` : `${y}-${String(mo - 1).padStart(2, "0")}` };
}

// Best day / week / month so far. Independent of the period picker, and only days up to today count -
// money paid in advance for a future day isn't a record yet.
function statsRecords(db, today) {
  const revenue = {}, cars = {}, closed = {};
  revenueEligible(db.sales, db).forEach((s) => {
    const d = ymdOf(s.date);
    if (s.paid) revenue[d] = (revenue[d] || 0) + saleTotal(s);
    if (s.completed) cars[d] = (cars[d] || 0) + 1;
  });
  db.sales.filter((s) => s.status !== "cancelled" && !resched(s) && !sameDayOut(s) && !redoFree(s) && afterRevenueStart(s, db)).forEach((s) => {
    const d = ymdOf(closeTime(s));
    const c = (closed[d] = closed[d] || { count: 0, value: 0 });
    c.count += 1; c.value += parseFloat(s.basePrice) || 0;
  });
  const ranges = {
    week: [mondayOfYmd(today), today], month: [today.slice(0, 7) + "-01", today],
    year: [today.slice(0, 4) + "-01-01", today], all: ["0000-01-01", today],
  };
  const within = (map, [from, to]) => Object.keys(map).filter((d) => d >= from && d <= to);
  // Highest score wins; on a tie the later day.
  const best = (map, range, scoreFn) => {
    let top = null;
    within(map, range).forEach((d) => {
      const sc = scoreFn(d);
      const cmp = sc[0] - top?.sc[0] || sc[1] - top?.sc[1];
      if (!top || cmp > 0 || (cmp === 0 && d > top.d)) top = { d, sc };
    });
    return top && top.d;
  };
  const bucket = (keyFn, range) => {
    const sums = {};
    within(revenue, range).forEach((d) => { const k = keyFn(d); sums[k] = (sums[k] || 0) + revenue[d]; });
    let top = null;
    Object.entries(sums).forEach(([k, v]) => { if (!top || v > top.revenue || (v === top.revenue && k > top.key)) top = { key: k, revenue: v }; });
    return top && { key: top.key, revenue: statRound(top.revenue) };
  };
  const eachRange = (fn) => Object.fromEntries(Object.entries(ranges).map(([k, r]) => [k, fn(r)]));
  return {
    bestDayCollected: eachRange((r) => { const d = best(revenue, r, (x) => [revenue[x], cars[x] || 0]); return d ? { day: d, revenue: statRound(revenue[d]), cars: cars[d] || 0 } : null; }),
    bestDayCars: eachRange((r) => { const d = best(cars, r, (x) => [cars[x], revenue[x] || 0]); return d ? { day: d, cars: cars[d], revenue: statRound(revenue[d] || 0) } : null; }),
    bestDayClosed: eachRange((r) => { const d = best(closed, r, (x) => [closed[x].value, closed[x].count]); return d ? { day: d, value: statRound(closed[d].value), count: closed[d].count } : null; }),
    bestWeek: { year: bucket(mondayOfYmd, ranges.year), all: bucket(mondayOfYmd, ranges.all) },
    bestMonth: { year: bucket((d) => d.slice(0, 7), ranges.year), all: bucket((d) => d.slice(0, 7), ranges.all) },
  };
}

// Money collected and cars serviced over time: daily for a short period, weekly for a long one, monthly for
// "all time". Quiet days stay in as gaps; empty buckets still in the future are trimmed off the end.
function statsTrend(db, firstDay, lastDay, today) {
  const span = daysBetweenYmd(firstDay, lastDay) + 1;
  const unit = span <= 62 ? "day" : span <= 400 ? "week" : "month";
  const keyOf = (d) => (unit === "day" ? d : unit === "week" ? mondayOfYmd(d) : d.slice(0, 7));
  const buckets = {};
  const ensure = (k) => (buckets[k] = buckets[k] || { key: k, revenue: 0, cars: 0 });
  for (let d = firstDay; d <= lastDay; d = shiftYmd(d, 1)) ensure(keyOf(d));
  revenueEligible(db.sales, db).forEach((s) => {
    const d = ymdOf(s.date);
    if (d < firstDay || d > lastDay) return;
    const b = ensure(keyOf(d));
    if (s.paid) b.revenue += saleTotal(s);
    if (s.completed) b.cars += 1;
  });
  const points = Object.values(buckets).sort((a, b) => (a.key < b.key ? -1 : 1)).map((b) => ({ ...b, revenue: statRound(b.revenue) }));
  while (points.length && points[points.length - 1].key > today && !points[points.length - 1].revenue && !points[points.length - 1].cars) points.pop();
  return { unit, points };
}

function buildStatistics(query) {
  const db = loadDB();
  const today = ymdOf(new Date().toISOString());
  const period = query.period || "month";
  const q = { ...query, period };
  if (["day", "week", "payperiod", "year"].includes(period)) q.date = q.date || today;
  if (period === "month") q.month = q.month || today.slice(0, 7);
  if (period === "custom") { q.startDate = q.startDate || today; q.endDate = q.endDate || q.startDate; }

  const allDays = revenueEligible(db.sales, db).map((s) => ymdOf(s.date)).sort();
  let start, end, firstDay, lastDay;
  if (period === "all") {
    start = "0000-01-01T00:00:00.000Z"; end = "9999-12-31T23:59:59.999Z";
    firstDay = allDays[0] || today; lastDay = allDays.length && allDays[allDays.length - 1] > today ? allDays[allDays.length - 1] : today;
  } else {
    ({ start, end } = dateRangeFor(q));
    firstDay = ymdOf(start); lastDay = ymdOf(end);
  }
  const inP = (iso) => inRange(iso, start, end);
  const sales = revenueEligible(db.sales.filter((s) => inP(s.date)), db);
  const paid = sales.filter((s) => s.paid);
  const head = statsHeadline(db, start, end);
  const pq = previousStatsQuery(q, today);
  const previous = pq ? (({ start: ps, end: pe }) => statsHeadline(db, ps, pe))(dateRangeFor(pq)) : null;

  const completed = sales.filter((s) => s.completed);
  const closed = db.sales.filter((s) => s.status !== "cancelled" && !resched(s) && !sameDayOut(s) && !redoFree(s) && afterRevenueStart(s, db) && inP(closeTime(s)));
  const headline = head;

  const groupBy = (list, keyFn) => { const m = {}; list.forEach((x) => { const k = keyFn(x); (m[k] = m[k] || []).push(x); }); return m; };
  const byService = Object.entries(groupBy(sales, (s) => (s.baseService || "").trim() || "(not set)")).map(([service, list]) => {
    const p = list.filter((s) => s.paid), rev = statSum(p, saleTotal);
    return { service, jobs: list.length, paidJobs: p.length, revenue: statRound(rev), avgTicket: statRound(p.length ? rev / p.length : 0), share: head.revenue ? (rev / head.revenue) * 100 : 0 };
  }).sort((a, b) => b.revenue - a.revenue || b.jobs - a.jobs);

  const bySalesRep = db.salesReps.map((rep) => {
    const repClosed = closed.filter((s) => s.salesRepId === rep.id);
    const mine = sales.filter((s) => s.salesRepId === rep.id && !redoFree(s));
    const showed = mine.filter((s) => s.status === "arrived");
    const noShows = mine.filter((s) => s.status === "no_show").length;
    return {
      name: rep.name, dealsClosed: repClosed.length, dealValue: statRound(statSum(repClosed, (s) => parseFloat(s.basePrice) || 0)),
      showed: showed.length, noShows, showRate: showed.length + noShows ? (showed.length / (showed.length + noShows)) * 100 : null,
      commission: statRound(statSum(showed, (s) => salesRepCommissionForSale(rep, s).amount)),
    };
  }).filter((r) => r.dealsClosed || r.showed || r.noShows).sort((a, b) => b.dealValue - a.dealValue || b.dealsClosed - a.dealsClosed);

  const upsellsOn = (key, id) => paid.flatMap((s) => (s.upsells || []).filter((u) => u[key] === id));
  // Walk-ins are counted the way Payroll counts them: the ones a person closed (not cancelled), and their walk-in revenue is the BASE price of those that arrived and were paid.
  // Redos are the ones counted against the person (not marked "not the tech's fault"), out of the cars they worked.
  const walkInsOf = (type, id) => db.sales.filter((s) => s.walkInClosedByType === type && s.walkInClosedById === id && inP(s.date) && s.status !== "cancelled" && afterRevenueStart(s, db));
  const redoAll = redoStats(db, { period: "custom", startDate: firstDay, endDate: lastDay });
  const redoOf = (type, id) => redoAll.people.find((r) => r.type === type && r.id === id) || { redos: 0, rate: null };
  // "Solo" = the only person marked on the car: no other tech and no manager helping.
  const soloOn = (s, id) => { const all = new Set([...saleEmployeeIds(s), ...(s.managerHelperIds || [])]); return all.size === 1 && all.has(id); };
  const people = [
    ...db.employees.map((e) => ({ id: e.id, type: "employee", name: e.name, role: "Tech", cars: completed.filter((s) => saleEmployeeIds(s).includes(e.id)).length, solo: completed.filter((s) => soloOn(s, e.id)).length, list: upsellsOn("employeeId", e.id) })),
    ...db.managers.map((m) => ({ id: m.id, type: "manager", name: m.name, role: "Manager", cars: completed.filter((s) => (s.managerHelperIds || []).includes(m.id)).length, solo: completed.filter((s) => soloOn(s, m.id)).length, list: upsellsOn("managerId", m.id) })),
  ].map((p) => {
    const w = walkInsOf(p.type, p.id), wp = w.filter((s) => s.status === "arrived" && s.paid), rd = redoOf(p.type, p.id);
    return { name: p.name, role: p.role, carsCompleted: p.cars, carsSolo: p.solo, upsells: p.list.length, upsellRevenue: statRound(statSum(p.list, (u) => parseFloat(u.price) || 0)),
      walkIns: w.length, walkInPaid: wp.length, walkInRevenue: statRound(statSum(wp, (s) => parseFloat(s.basePrice) || 0)), redos: rd.redos, redoRate: rd.rate };
  }).filter((p) => p.carsCompleted || p.upsells || p.walkIns || p.redos).sort((a, b) => b.upsellRevenue - a.upsellRevenue || b.carsCompleted - a.carsCompleted);
  const peopleTotals = { carsCompleted: people.reduce((a, p) => a + p.carsCompleted, 0), carsSolo: people.reduce((a, p) => a + p.carsSolo, 0), upsells: people.reduce((a, p) => a + p.upsells, 0), upsellRevenue: statRound(statSum(people, (p) => p.upsellRevenue)),
    walkIns: people.reduce((a, p) => a + p.walkIns, 0), walkInPaid: people.reduce((a, p) => a + p.walkInPaid, 0), walkInRevenue: statRound(statSum(people, (p) => p.walkInRevenue)), redos: people.reduce((a, p) => a + p.redos, 0), redoRate: redoAll.totals.rate };

  // Day of week: totals, plus the AVERAGE per that weekday so a period with five Saturdays and four
  // Sundays doesn't make Saturday look busier than it is.
  const occurrences = Object.fromEntries(WEEKDAYS_MON_FIRST.map((d) => [d, 0]));
  for (let d = firstDay; d <= (lastDay < today ? lastDay : today); d = shiftYmd(d, 1)) occurrences[WEEKDAYS_MON_FIRST[(new Date(d + "T12:00:00Z").getUTCDay() + 6) % 7]] += 1;
  const dow = Object.fromEntries(WEEKDAYS_MON_FIRST.map((d) => [d, { day: d, jobs: 0, revenue: 0, cars: 0 }]));
  const hours = {};
  sales.forEach((s) => {
    const { weekday, hour } = easternWeekdayHour(s.date);
    dow[weekday].jobs += 1;
    if (s.paid) dow[weekday].revenue += saleTotal(s);
    if (s.completed) dow[weekday].cars += 1;
    hours[hour] = (hours[hour] || 0) + 1;
  });
  const byDayOfWeek = WEEKDAYS_MON_FIRST.map((d) => ({ ...dow[d], revenue: statRound(dow[d].revenue), occurrences: occurrences[d], avgRevenue: statRound(occurrences[d] ? dow[d].revenue / occurrences[d] : 0) }));
  const byHour = Object.entries(hours).map(([hour, jobs]) => ({ hour: Number(hour), jobs })).sort((a, b) => a.hour - b.hour);

  const paymentMix = Object.entries(groupBy(paid, (s) => s.paymentMethod || "unknown")).map(([method, list]) => ({ method, jobs: list.length, revenue: statRound(statSum(list, saleTotal)) })).sort((a, b) => b.revenue - a.revenue);

  const upsellGroups = {};
  paid.forEach((s) => (s.upsells || []).forEach((u) => {
    const key = String(u.name || "").trim().toLowerCase();
    if (!key) return;
    const g = (upsellGroups[key] = upsellGroups[key] || { name: String(u.name).trim(), count: 0, revenue: 0 });
    g.count += 1; g.revenue += parseFloat(u.price) || 0;
  }));
  const topUpsells = Object.values(upsellGroups).map((g) => ({ ...g, revenue: statRound(g.revenue) })).sort((a, b) => b.revenue - a.revenue || b.count - a.count).slice(0, 10);

  // New vs returning: a job is a returning customer's if that same customer had an earlier job.
  const custKey = (s) => s.contactId || String(s.customerPhone || "").replace(/\D/g, "") || String(s.customerName || "").trim().toLowerCase();
  const history = {};
  db.sales.filter((s) => s.status !== "cancelled").forEach((s) => { const k = custKey(s); if (k) (history[k] = history[k] || []).push(s.date); });
  const withKey = sales.filter((s) => custKey(s));
  const returningJobs = withKey.filter((s) => history[custKey(s)].some((d) => d < s.date)).length;
  const customers = {
    jobs: withKey.length, returningJobs, newJobs: withKey.length - returningJobs,
    returningPercent: withKey.length ? (returningJobs / withKey.length) * 100 : 0,
    allTimeCustomers: Object.keys(history).length, allTimeRepeatCustomers: Object.values(history).filter((d) => d.length >= 2).length,
  };

  const leads = sales.filter((s) => s.closedAt && s.date).map((s) => daysBetweenYmd(ymdOf(s.closedAt), ymdOf(s.date))).filter((n) => n >= 0);
  const leadTime = { sampled: leads.length, avgDays: leads.length ? statSum(leads, (n) => n) / leads.length : 0, sameDayPercent: leads.length ? (leads.filter((n) => n === 0).length / leads.length) * 100 : 0 };

  const cashRows = db.cashEntries.filter((e) => inP(e.timestamp));
  const expenseRows = cashRows.filter((e) => e.type === "cashOut" || e.type === "cardExpense");
  const expensesByCategory = Object.entries(groupBy(expenseRows, (e) => e.category || "Other")).map(([category, list]) => ({ category, total: statRound(statSum(list, (e) => e.amount || 0)), entries: list.length })).sort((a, b) => b.total - a.total);
  const expensesTotal = statRound(statSum(expenseRows, (e) => e.amount || 0));
  const cash = {
    customerCashLogged: statRound(statSum(cashRows.filter((e) => e.type === "cashIn" && e.category === "Customer Payment"), (e) => e.amount || 0)),
    expensesTotal, expensesByCategory, collectedMinusExpenses: statRound(head.revenue - expensesTotal),
  };

  return {
    period: { key: period, start: firstDay, end: lastDay }, cutoff: db.revenueStartDate || null,
    headline, previous, trend: statsTrend(db, firstDay, lastDay, today), records: statsRecords(db, today),
    byService, bySalesRep, people, peopleTotals, byDayOfWeek, byHour, paymentMix, topUpsells, customers, leadTime, cash,
  };
}
app.get("/api/owner/statistics", requireOwner, (req, res) => res.json(buildStatistics(req.query)));


// "Download" on the Statistics page: every table on the page for the period shown, as one CSV that opens in Excel or Sheets and reads cleanly when uploaded to a chat.
// It is built from the same numbers as the page. It never includes anyone's pay (salary, hourly, commission or tips shares) or any customer's phone, email or name.
app.get("/api/owner/statistics/export", requireOwner, (req, res) => {
  const d = buildStatistics(req.query), h = d.headline, r2 = (n) => (Math.round((Number(n) || 0) * 100) / 100).toFixed(2), pc = (n) => (n === null || n === undefined ? "" : (Math.round(Number(n) * 10) / 10).toFixed(1));
  // A cell that starts with = + - or @ is run as a formula by Excel and Sheets, and names here are typed by staff, so such a cell gets a leading apostrophe (plain numbers are left alone).
  const safe = (c) => (typeof c === "string" && /^[=+\-@\t\r]/.test(c) && !/^-?\d+(\.\d+)?$/.test(c) ? "'" + c : c);
  const out = [], line = (cells) => out.push(cells.map((c) => csvEscape(safe(c))).join(",")), section = (title, headers, rows) => { out.push(""); line([title]); line(headers); rows.forEach(line); };
  const range = d.period.start === d.period.end ? d.period.start : `${d.period.start} to ${d.period.end}`;
  line(["SBN Auto Styling: statistics"]); line(["Location", SHOP_LOCATION_LABEL]); line(["Period", d.period.key === "all" ? `All time (${range})` : range]);
  line(["Created", new Date().toLocaleString("en-US", { timeZone: "America/New_York" }) + " Eastern"]);
  if (d.cutoff) line(["Note", `Only jobs from ${d.cutoff} onward are counted (the revenue start date).`]);
  const pp = d.people;
  section("TECHS AND MANAGERS: ONE ROW PER PERSON", ["Name", "Role", "Cars worked", "Upsells sold", "Upsell revenue", "Upsell revenue per car worked", "Walk-ins closed", "Walk-ins closed that arrived and were paid", "Walk-in revenue (base price)", "Redos counted against them", "Redo rate % (redos / cars worked)"],
    [...pp.map((p) => [p.name, p.role, p.carsCompleted, p.upsells, r2(p.upsellRevenue), p.carsCompleted ? r2(p.upsellRevenue / p.carsCompleted) : "", p.walkIns, p.walkInPaid, r2(p.walkInRevenue), p.redos, pc(p.redoRate)]),
      ["TOTAL", "", d.peopleTotals.carsCompleted, d.peopleTotals.upsells, r2(d.peopleTotals.upsellRevenue), "", d.peopleTotals.walkIns, d.peopleTotals.walkInPaid, r2(d.peopleTotals.walkInRevenue), d.peopleTotals.redos, pc(d.peopleTotals.redoRate)]]);
  section("WHAT THOSE COLUMNS MEAN", ["Column", "Meaning"], [
    ["Cars worked", "Cars they were on that were completed in the period."],
    ["Upsells sold / Upsell revenue", "Upsells credited to them on jobs that were paid."],
    ["Walk-ins closed", "Walk-in jobs they closed in the period (cancelled ones are not counted)."],
    ["Walk-in revenue (base price)", "The base price of those walk-ins that arrived and were paid. The same number Payroll uses."],
    ["Redos counted against them", "Redos linked to a car they worked, not counting any marked as not the tech's fault."],
    ["TOTAL", "Cars can have more than one worker, so the cars total can be higher than the number of cars serviced."]]);
  section("SUMMARY", ["Measure", "Value"], [
    ["Money collected", r2(h.revenue)], ["Paid jobs", h.paidJobs], ["Cars serviced", h.carsServiced], ["Average ticket", r2(h.avgTicket)], ["Deals closed", h.dealsClosed], ["Average deal", r2(h.avgDeal)], ["Closed value (base price)", r2(h.dealValue)],
    ["Upsell revenue", r2(h.upsellRevenue)], ["Upsell % of money collected", pc(h.upsellPercent)], ["Upsell attach rate % (serviced cars with an upsell)", pc(h.attachRate)], ["No-shows", h.noShow], ["Arrived", h.arrived], ["No-show rate %", pc(h.noShowRate)],
    ["Cancelled", h.cancelled], ["Cancel rate %", pc(h.cancelRate)], ["Still to show (value)", r2(h.pendingValue)], ["Still to show (jobs)", h.pendingJobs], ["Walk-in money", r2(h.walkInRevenue)], ["Online-booking money", r2(h.onlineRevenue)], ["Tips", r2(h.tips)],
    ["Expenses logged", r2(d.cash.expensesTotal)], ["Money collected minus expenses", r2(d.cash.collectedMinusExpenses)], ["Booked this far ahead (days)", (Math.round(d.leadTime.avgDays * 10) / 10).toFixed(1)], ["Booked the same day %", pc(d.leadTime.sameDayPercent)]]);
  section("SALES REPS", ["Rep", "Deals closed", "Value closed (base price)", "Showed", "No-shows", "Show rate %"], d.bySalesRep.map((x) => [x.name, x.dealsClosed, r2(x.dealValue), x.showed, x.noShows, pc(x.showRate)]));
  section("BY SERVICE", ["Service", "Jobs", "Paid jobs", "Money collected", "Average ticket", "Share of money %"], d.byService.map((x) => [x.service, x.jobs, x.paidJobs, r2(x.revenue), r2(x.avgTicket), pc(x.share)]));
  section("TOP UPSELLS", ["Upsell", "Times sold", "Money"], d.topUpsells.map((x) => [x.name, x.count, r2(x.revenue)]));
  section("DAY OF THE WEEK", ["Day", "Jobs", "Money collected", "Cars serviced", "Days of this weekday in the period", "Average money per such day"], d.byDayOfWeek.map((x) => [x.day, x.jobs, r2(x.revenue), x.cars, x.occurrences, r2(x.avgRevenue)]));
  section("WHAT TIME CARS COME IN", ["Hour", "Jobs"], d.byHour.map((x) => [`${x.hour}:00`, x.jobs]));
  section("HOW PEOPLE PAY", ["Method", "Jobs", "Money"], d.paymentMix.map((x) => [x.method, x.jobs, r2(x.revenue)]));
  section("EXPENSES BY CATEGORY", ["Category", "Entries", "Total"], d.cash.expensesByCategory.map((x) => [x.category, x.entries, r2(x.total)]));
  const slug = String(SHOP_LOCATION_LABEL || "shop").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "shop";
  res.setHeader("Content-Disposition", `attachment; filename="sbn-statistics-${slug}-${d.period.key === "all" ? "all-time" : d.period.start + (d.period.end !== d.period.start ? "-to-" + d.period.end : "")}.csv"`);
  res.setHeader("Content-Type", "text/csv; charset=utf-8"); res.setHeader("Cache-Control", "no-store");
  res.send(out.join("\n") + "\n");
});

// ---------- TEST SITE: fake people and fake jobs, made once when the test site starts empty ----------
if (STAGING) {
  const db = loadDB();
  if (!db.ownerPinHash && !db.sales.length) {
    db.ownerPinHash = hash("1234");
    db.managers.push({ id: newId(), initials: "TM", name: "Test Manager", pinHash: hash("2222"), commissionRate: 0, walkInCommissionRate: 0, payType: null, salaryPerPeriod: 0, hourlyRate: 0, carCommissionRate: 0 });
    ["Alex", "Zach", "Camilo"].forEach((n, k) => db.employees.push({ id: newId(), initials: n.slice(0, 2).toUpperCase(), name: n, commissionRate: 10, walkInCommissionRate: 5, pinHash: hash("30" + k + "0"), payType: null, salaryPerPeriod: 0, hourlyRate: 0, carCommissionRate: 0 }));
    db.salesReps.push({ id: newId(), name: "Test Rep", initials: "TR", pinHash: hash("4444"), commissionRate: 5, afterHoursCommissionRate: 5 });
    const day = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
    [["09:00", "2024 Ford F-150", "Tom Reyes", "5550", "Window Tint", 250], ["11:00", "2019 Honda Civic", "Nina Patel", "5551", "Window Tint", 180], ["13:30", "2022 Audi Q5", "Marcus Hall", "5552", "Ceramic Coating", 600], ["16:00", "2026 BMW X3", "Patrice Dewar", "5553", "Window Tint", 250]].forEach(([t, car, cust, ph, svc, price], k) => {
      try { upsertSaleFromGHL(db, { date: `${day}T${t}:00`, customerName: cust, customerPhone: "(954) 555-" + ph, contactId: "test-contact-" + k, car, employeeName: "", salesRepName: "Test Rep", baseService: svc, basePrice: price, ghlOpportunityId: "test-opp-" + k, appointmentId: "test-appt-" + k }); } catch (e) { console.error("seed job failed:", e.message); }
    });
    saveDB(db); console.log("TEST SITE: made fake staff and jobs. Owner PIN 1234, manager 2222, techs 3000/3010/3020, rep 4444.");
  }
}
const server = app.listen(PORT, () => {
  console.log(`SBN Autostyling Tracker running on port ${PORT}`);
  // First backup shortly after boot (so you don't wait an hour to confirm it's working),
  // then every hour after that — no manual clicking required.
  setTimeout(runCloudBackup, 15 * 1000);
  setInterval(runCloudBackup, 60 * 60 * 1000);
  // Same idea for title sync — GHL never tells us when a title gets edited, so this asks
  // directly, on its own, every 30 minutes, no manual click required.
  setTimeout(runTitleSync, 30 * 1000);
  try { repairTzCloses(); } catch (e) { console.error("tz repair failed:", e.message); }
  setInterval(runTitleSync, 10 * 60 * 1000);
  setTimeout(() => { runValueSync().catch(() => {}); setInterval(() => runValueSync().catch(() => {}), 5 * 60 * 1000); }, 90 * 1000);
  if (PRICE_SWEEP_MS > 0) { setTimeout(() => { try { runTitleSweep(); } catch (e) { console.error("title sweep failed:", e.message); } }, 25 * 1000); setInterval(() => { try { runTitleSweep(); } catch (e) { console.error("title sweep failed:", e.message); } }, PRICE_SWEEP_MS); }
  setTimeout(runAutoMerge, 20 * 1000);                 // duplicates already in the system are cleaned up by themselves, now and every 10 minutes
  setInterval(runAutoMerge, 10 * 60 * 1000);
  if (MISSING_SWEEP_MS > 0) { setTimeout(() => runMissingSweep().catch((e) => console.error("missed-appointment sweep failed:", e.message)), 120 * 1000); setInterval(() => runMissingSweep().catch((e) => console.error("missed-appointment sweep failed:", e.message)), MISSING_SWEEP_MS); }
  // The full check against GHL used to run only when someone pressed "Check GHL now". It now runs by itself, so a no-show that GHL moved to a new day (which GHL never announces) comes back on its own.
  if (ghlConfigured()) { setInterval(() => runGhlPush().catch(() => {}), 30000); setTimeout(() => runGhlPush().catch(() => {}), 20000); }          // sends changes made here to GHL's appointments
  if (ghlConfigured() && ghlEveryMinutes() > 0) { setTimeout(() => runGhlHeal().catch(() => {}), Math.min(90 * 1000, ghlEveryMinutes() * 60 * 1000)); setInterval(() => runGhlHeal().catch(() => {}), ghlEveryMinutes() * 60 * 1000); }
  // Jobs already in the tracker pick up the price their title carries right away (open, unlocked jobs only; paid and completed
  // jobs keep their price, and are listed in Cleanup if the title disagrees).
  try { initSameDayFrom(); } catch (e) { console.error("same-day rule start failed:", e.message); }
  try { const db = loadDB(); const a = backfillTitlePricing(db), b = autoFlagRescheduleFromTitle(db); if (a + b > 0) saveDB(db); } catch (e) { console.error("title price / reschedule backfill failed:", e.message); }
});
// A walk-around video can take a while to upload on a slow shop wifi or mobile connection —
// Node's default request timeout is too tight for that, so this gives uploads real room.
server.requestTimeout = 10 * 60 * 1000; // 10 minutes
server.headersTimeout = 10 * 60 * 1000 + 1000;
