// Read-only data API (/api/v1) and the owner's one-time "Export all" zip, for handing this shop's history to another system.
//
// What this can and cannot do, on purpose:
//  - READ ONLY. Every write (POST/PATCH/PUT/DELETE) is refused with 403, whatever key is used. A "full" key level exists in the key list only so a future,
//    narrower write path can be added deliberately; none can be created today.
//  - It never touches settings, PINs, GHL tokens, the cross-shop secret, payroll, code or owners. It builds plain copies of the data and sends those.
//  - No customer names, phone numbers or emails, no notes, no photos. Customers are identified by their GHL contact id only.
//  - Keys are shown once, stored only as a SHA-256 hash, can be revoked at any moment, and are rate limited.
const crypto = require("crypto");
const zlib = require("zlib");

module.exports = function registerDataApi(app, d) {
  const { loadDB, saveDB, requireOwner, newId, saleTotal, depositOf, saleUpsellTotal, vehicleFromTitle, salesRepCommissionForSale, easternWallClockToUTC, shop, readme, logAudit } = d;
  const TZ = "America/New_York";
  const PARTS = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const DAY = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
  const RATE_PER_MIN = 120, MAX_KEYS = 10, CACHE_MS = 45000, EXPORT_GAP_MS = 120000;

  // ---------- time and money ----------
  function ms(v) {
    if (v == null || v === "") return null;
    if (typeof v === "number") return v;
    const s = String(v); let t = Date.parse(s);
    if (isNaN(t)) return null;
    if (!/[zZ]$|[+-]\d\d:?\d\d$/.test(s)) { const m = s.match(/^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)(?::(\d\d))?/); if (m) t = easternWallClockToUTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)).getTime(); }
    return t;
  }
  function iso(v) {
    const t = ms(v); if (t == null) return null;
    const p = {}; PARTS.formatToParts(new Date(t)).forEach((x) => { p[x.type] = x.value; });
    const off = Math.round((Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(t / 1000) * 1000) / 60000), a = Math.abs(off);
    return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}${off < 0 ? "-" : "+"}${String(Math.floor(a / 60)).padStart(2, "0")}:${String(a % 60).padStart(2, "0")}`;
  }
  const dayOf = (v) => { const t = ms(v); return t == null ? null : DAY.format(new Date(t)); };
  const cents = (x) => (x == null || x === "" || isNaN(parseFloat(x)) ? null : Math.round(parseFloat(x) * 100));
  const baseId = (x) => (x ? String(x).split("~")[0] : null);
  const slug = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  // ---------- keys ----------
  const sha = (s) => crypto.createHash("sha256").update(String(s)).digest("hex");
  let keyCache = null, keyCacheAt = 0, dirty = false;
  const stats = new Map();        // key id -> { uses, last }: kept in memory and written to disk every few minutes, so a busy caller never makes the shop save its data file on every request
  const access = [];              // the last 500 calls: when, which key (by name), what was asked, what was answered. Never the key itself.
  function keysNow() { if (!keyCache || Date.now() - keyCacheAt > 30000) { keyCache = (loadDB().apiKeys || []).map((k) => ({ ...k })); keyCacheAt = Date.now(); } return keyCache; }
  function flushStats() {
    if (!dirty) return; dirty = false;
    try { const db = loadDB(); (db.apiKeys || []).forEach((k) => { const s = stats.get(k.id); if (s) { k.lastUsedAt = s.last; k.uses = (k.uses || 0) + s.uses; s.uses = 0; } }); saveDB(db, true); keyCache = null; } catch (e) { dirty = true; }
  }
  setInterval(flushStats, 5 * 60000).unref();
  const fails = new Map();        // ip -> times of wrong keys, so guessing is shut out quickly
  const windows = new Map();      // key id -> times of requests in the last minute
  const apiErr = (res, status, code, message, extra) => res.status(status).json({ error: { code, message, ...(extra || {}) } });

  function authenticate(req, res, next) {
    const ip = String(req.ip || ""), now = Date.now();
    const bad = (fails.get(ip) || []).filter((t) => now - t < 600000);
    if (bad.length >= 20) { res.set("Retry-After", "600"); return apiErr(res, 429, "too_many_bad_keys", "Too many wrong keys from this address. Try again in 10 minutes."); }
    const m = String(req.headers.authorization || "").match(/^Bearer\s+(\S{20,200})$/i);
    const given = m ? Buffer.from(sha(m[1]), "hex") : null;
    const key = given && keysNow().find((k) => !k.revokedAt && k.hash && k.hash.length === 64 && crypto.timingSafeEqual(Buffer.from(k.hash, "hex"), given));
    if (!key) { bad.push(now); fails.set(ip, bad); return apiErr(res, 401, "invalid_key", "Missing, wrong or revoked key. Send it as: Authorization: Bearer <key>"); }
    const w = (windows.get(key.id) || []).filter((t) => now - t < 60000);
    if (w.length >= RATE_PER_MIN) { res.set("Retry-After", String(Math.max(1, Math.ceil((60000 - (now - w[0])) / 1000)))); windows.set(key.id, w); return apiErr(res, 429, "rate_limited", `Limit is ${RATE_PER_MIN} requests a minute for each key.`); }
    w.push(now); windows.set(key.id, w);
    const s = stats.get(key.id) || { uses: 0, last: null }; s.uses += 1; s.last = new Date().toISOString(); stats.set(key.id, s); dirty = true;
    req.apiKey = key;
    res.on("finish", () => { access.unshift({ at: new Date().toISOString(), key: key.name, method: req.method, path: req.path, query: Object.keys(req.query || {}).join(","), status: res.statusCode }); if (access.length > 500) access.length = 500; });
    next();
  }

  // ---------- building the tables ----------
  const PII = /^(customerName|customerPhone|customerEmail|notes|photos?|ghlSnap|ghlPush|ghlSentAt|editedAt|titleLog|upsells|messages|chat)$/i, SECRETISH = /pin|hash|token|secret|password|key|signature|photo|image/i;
  const OUTCOME = { cancelled: "cancelled", no_show: "no_show", arrived: "arrived" };
  function statusOf(s) {
    if (s.status === "cancelled") return "cancelled";
    if (s.status === "no_show") return "no_show";
    if (s.completed || (s.paid && s.status === "arrived")) return "completed";
    if (s.status === "arrived") return "arrived";
    return "pending";
  }
  const MAPPED = new Set(["id", "ghlOpportunityId", "ghlAppointmentId", "contactId", "salesRepId", "salesRepName", "car", "baseService", "basePrice", "titleDeposit", "closedAt", "date", "status", "completed", "paid", "calendarId", "employeeIds", "employeeNames"]);

  function build(db) {
    const sh = shop(), locId = "loc_" + (slug(sh.name) || "shop");
    const locations = [{ id: locId, name: sh.name, ghl_location_id: sh.ghlLocationId || null, created_at: null, updated_at: null, deleted_at: null }];

    const present = new Set((db.salesReps || []).map((r) => r.id)), repRec = new Map(), reps = [];
    const addRep = (r, removedAt) => {
      repRec.set(r.id, r);
      reps.push({
        id: r.id, full_name: r.name, initials: r.initials || null, email: r.email || null, active: !removedAt, location_ids: [locId],
        commission: { in_hours_percent: r.commissionRate == null ? null : Number(r.commissionRate), after_hours_percent: r.afterHoursCommissionRate == null ? null : Number(r.afterHoursCommissionRate),
          after_hours_rule: "Sundays all day, and Monday to Saturday before 8:00 AM or from 6:00 PM (America/New_York), judged at the moment the deal closed", flat_rate: null, effective_from: null, effective_to: null,
          history_kept: false, note: "Only the rates in force today are stored. Earlier rates were not kept." },
        created_at: null, updated_at: null, deleted_at: removedAt ? iso(removedAt) : null,
      });
    };
    (db.salesReps || []).forEach((r) => addRep(r, null));
    (db.removedPeople || []).filter((r) => r.type === "salesrep" && !present.has(r.id) && r.record).forEach((r) => addRep(r.record, r.removedAt));
    const repByName = new Map(); reps.forEach((r) => { if (!repByName.has(r.full_name)) repByName.set(r.full_name, r); });

    // Sales rep pay cycle: Thursday to Wednesday, 14 days, anchored on the Wednesday of 2026-08-26 (the same rule the tracker's Pay period button uses).
    const pay_periods = [], anchor = Date.parse("2026-08-26T00:00:00Z"), DAYMS = 86400000, periodFor = {};
    for (let n = -40; n <= 30; n++) { const e = anchor + n * 14 * DAYMS, s = e - 13 * DAYMS, end = new Date(e).toISOString().slice(0, 10), start = new Date(s).toISOString().slice(0, 10); pay_periods.push({ id: `${start}_${end}`, start_date: start, end_date: end, pay_date: null, kind: "sales_rep_cycle", derived: true, created_at: null, updated_at: null, deleted_at: null }); }
    const periodOfDay = (day) => { if (!day) return null; const p = pay_periods.find((x) => x.start_date <= day && day <= x.end_date); return p ? p.id : null; };

    // What the edit history says about each job.
    const audit = new Map(); (db.auditLog || []).forEach((a) => { if (!a.saleId) return; if (!audit.has(a.saleId)) audit.set(a.saleId, []); audit.get(a.saleId).push(a); });
    const oldestAudit = (db.auditLog || []).length ? (db.auditLog || []).reduce((m, a) => (a.timestamp < m ? a.timestamp : m), "9999") : null;
    const tomb = new Map((db.deletedSales || []).map((x) => [x.record && x.record.id, x]));

    const deals = [], appointment_outcomes = [], appointment_events = [], handoffs = [];
    const all = [...(db.sales || []).map((s) => ({ s, del: null })), ...(db.deletedSales || []).filter((x) => x.record && !(db.sales || []).some((s) => s.id === x.record.id)).map((x) => ({ s: x.record, del: x }))];
    all.forEach(({ s, del }) => {
      const events = (audit.get(s.id) || []).slice().sort((a, b) => (a.timestamp < b.timestamp ? -1 : 1));
      const apptMode = !!(s.ghlAppointmentId || s.ghlApptSeen || db.ghlIdsAreAppointments);
      const appt = baseId(s.ghlAppointmentId) || (apptMode ? baseId(s.ghlOpportunityId) : null);
      const opp = s.ghlAppointmentId ? baseId(s.ghlOpportunityId) : (apptMode ? null : baseId(s.ghlOpportunityId));
      const rep = repRec.get(s.salesRepId) || null, status = statusOf(s), amount = cents(saleTotal(s)), base = cents(s.basePrice);
      const initials = (rep && rep.initials) || (String(s.car || "").split(/\s+/)[0] || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3) || null;
      let comm = null;
      if (rep && s.status === "arrived") { const c = salesRepCommissionForSale(rep, s); comm = { rate: c.duringHours ? (rep.commissionRate || 0) : (rep.afterHoursCommissionRate || 0), cents: cents(c.amount) }; }
      const lastEdit = Math.max(0, ...Object.values(s.editedAt || {}).map(Number).filter(Number.isFinite), ...events.map((e) => ms(e.timestamp) || 0), ms(s.closedAt) || 0);
      const reschedules = events.filter((e) => e.field === "Date/Time").length;
      const extra = {}; Object.keys(s).forEach((k) => { if (MAPPED.has(k) || PII.test(k) || SECRETISH.test(k)) return; const v = s[k]; if (v == null || ["string", "number", "boolean"].includes(typeof v) || (Array.isArray(v) && v.every((x) => ["string", "number", "boolean"].includes(typeof x)))) extra[k] = v; });
      deals.push({
        id: s.id, ghl_appointment_id: appt, ghl_contact_id: s.contactId || null, ghl_opportunity_id: opp, ghl_location_id: sh.ghlLocationId || null, location_id: locId,
        ghl_id_kind: appt ? "appointment" : opp ? "opportunity" : "none", ghl_id_verified: !!s.ghlApptSeen, ghl_id_raw: s.ghlOpportunityId || null, ghl_appointment_id_raw: s.ghlAppointmentId || null, ghl_calendar_id: s.calendarId || null,
        is_test: String(s.contactId || "").startsWith("test-"),
        rep_id: s.salesRepId || null, rep_name_on_job: s.salesRepName || null, rep_initials: initials, title: s.car || "", title_history: (s.titleLog || []).map((t) => ({ title: t.t, at: iso(t.at) })),
        services: [s.baseService, ...(s.upsells || []).map((u) => u.name)].filter(Boolean), vehicle: vehicleFromTitle(s.car) || null,
        booked_at: iso(s.closedAt), scheduled_for: iso(s.date), amount_cents: amount, base_price_cents: base, upsell_cents: cents(saleUpsellTotal(s)), deposit_cents: cents(depositOf(s)),
        paid: !!s.paid, status, tech_names: s.employeeNames || null, tech_ids: s.employeeIds || [],
        commission_rate_percent: comm ? comm.rate : null, commission_estimated_cents: comm ? comm.cents : null, commission_paid_cents: null, paid_in_pay_period_id: null, pay_period_id_derived: periodOfDay(dayOf(s.date)),
        chargeback: null, chargeback_amount_cents: null, chargeback_date: null, notes: null, reschedule_count: reschedules, extra,
        created_at: iso(s.closedAt), updated_at: iso(lastEdit || s.closedAt || s.date), deleted_at: del ? iso(del.deletedAt) : null, deleted_reason: del ? del.how || null : null,
      });
      const hasOutcome = s.status === "arrived" || s.status === "no_show" || s.status === "cancelled" || !!s.completed || !!s.paid;
      const stEv = events.filter((e) => e.field === "Status").pop();
      if (hasOutcome) appointment_outcomes.push({
        id: "o_" + s.id, ghl_appointment_id: appt, ghl_contact_id: s.contactId || null, ghl_location_id: sh.ghlLocationId || null, location_id: locId, deal_id: s.id, rep_id: s.salesRepId || null, rep_initials: initials,
        scheduled_for: iso(s.date), outcome: status === "pending" ? (OUTCOME[s.status] || "arrived") : status, outcome_at: stEv ? iso(stEv.timestamp) : null, recorded_by: stEv ? stEv.actor : null, reason: null, rescheduled_to: null,
        final_amount_cents: s.paid || s.completed ? amount : null, notes: null, created_at: stEv ? iso(stEv.timestamp) : iso(s.closedAt), updated_at: iso(lastEdit || s.closedAt || s.date), deleted_at: del ? iso(del.deletedAt) : null,
      });
      events.filter((e) => e.field === "Date/Time" || /^Reschedule/.test(e.field)).forEach((e) => { if (e.field !== "Date/Time") return; appointment_outcomes.push({
        id: `o_${s.id}_r_${e.id}`, ghl_appointment_id: appt, ghl_contact_id: s.contactId || null, ghl_location_id: sh.ghlLocationId || null, location_id: locId, deal_id: s.id, rep_id: s.salesRepId || null, rep_initials: initials,
        scheduled_for: iso(e.oldValue), outcome: "rescheduled", outcome_at: iso(e.timestamp), recorded_by: e.actor, reason: null, rescheduled_to: iso(e.newValue), final_amount_cents: null, notes: null,
        created_at: iso(e.timestamp), updated_at: iso(e.timestamp), deleted_at: null }); });
      const outId = hasOutcome ? "o_" + s.id : null;
      events.forEach((e) => {
        appointment_events.push({ id: e.id, appointment_outcome_id: outId, deal_id: s.id, ghl_appointment_id: appt, ghl_contact_id: s.contactId || null, event: e.field, at: iso(e.timestamp), by: e.actor || null, old_value: e.oldValue == null ? null : e.oldValue, new_value: e.newValue == null ? null : e.newValue, created_at: iso(e.timestamp), updated_at: iso(e.timestamp), deleted_at: null });
        if (/^Sales rep/.test(e.field) && String(e.oldValue || "") !== String(e.newValue || "")) {
          const person = (name) => { const r = name && repByName.get(String(name)); return { id: r ? r.id : null, name: name || "Unassigned", role: name && name !== "Unassigned" ? "sales_rep" : "unassigned" }; };
          handoffs.push({ id: "h_" + e.id, deal_id: s.id, ghl_appointment_id: appt, ghl_contact_id: s.contactId || null, from_person: person(e.oldValue), to_person: person(e.newValue), location_id: locId, handed_off_at: iso(e.timestamp), reason: e.field, changed_by: e.actor || null, commission_split: null, status: "completed", created_at: iso(e.timestamp), updated_at: iso(e.timestamp), deleted_at: null });
        }
      });
      (s.titleLog || []).forEach((t, i) => appointment_events.push({ id: `${s.id}_t${i}`, appointment_outcome_id: outId, deal_id: s.id, ghl_appointment_id: appt, ghl_contact_id: s.contactId || null, event: "Title seen", at: iso(t.at), by: null, old_value: null, new_value: t.t, created_at: iso(t.at), updated_at: iso(t.at), deleted_at: null }));
    });
    return { tables: { locations, reps, pay_periods, deals, handoffs, appointment_outcomes, appointment_events }, meta: { oldestAudit, shop: sh } };
  }

  let snap = null;
  function snapshot(fresh) { if (fresh || !snap || Date.now() - snap.at > CACHE_MS) snap = { at: Date.now(), ...build(loadDB()) }; return snap; }

  // ---------- listing ----------
  const RES = {
    locations: { t: "locations", sort: () => "" },
    reps: { t: "reps", sort: (r) => r.full_name || "" },
    "pay-periods": { t: "pay_periods", sort: (r) => r.start_date },
    deals: { t: "deals", sort: (r) => r.scheduled_for || "", date: (r) => r.scheduled_for },
    handoffs: { t: "handoffs", sort: (r) => r.handed_off_at || "", date: (r) => r.handed_off_at },
    "appointment-outcomes": { t: "appointment_outcomes", sort: (r) => r.scheduled_for || "", date: (r) => r.scheduled_for },
  };
  const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  const enc = (o) => Buffer.from(JSON.stringify(o)).toString("base64url"), dec = (s) => { try { return JSON.parse(Buffer.from(String(s), "base64url").toString()); } catch (e) { return null; } };
  function filterRows(res, rows, q) {
    const def = RES[res], from = q.from && String(q.from), to = q.to && String(q.to), since = q.updated_since && ms(q.updated_since);
    return rows.filter((r) => {
      if (!(q.include_deleted === "true" || q.include_deleted === "1") && r.deleted_at) return false;
      if (q.rep_id && r.rep_id !== q.rep_id && !(r.from_person && (r.from_person.id === q.rep_id || r.to_person.id === q.rep_id))) return false;
      if (q.location_id && r.location_id && r.location_id !== q.location_id) return false;
      if (q.status && r.status !== q.status && r.outcome !== q.status) return false;
      if (q.ghl_appointment_id && r.ghl_appointment_id !== q.ghl_appointment_id) return false;
      if (since != null && (ms(r.updated_at) || 0) < since) return false;
      if (def.date && (from || to)) { const day = dayOf(def.date(r)); if (!day || (from && day < from) || (to && day > to)) return false; }
      return true;
    });
  }
  function validate(q) {
    const fields = {};
    ["from", "to"].forEach((k) => { if (q[k] && !/^\d{4}-\d{2}-\d{2}$/.test(String(q[k]))) fields[k] = "Use a date like 2026-12-10."; });
    if (q.updated_since && ms(q.updated_since) == null) fields.updated_since = "Use a timestamp like 2026-12-10T15:43:00-05:00.";
    if (q.limit && !(parseInt(q.limit, 10) >= 1 && parseInt(q.limit, 10) <= 500)) fields.limit = "Between 1 and 500.";
    if (q.cursor && !dec(q.cursor)) fields.cursor = "That cursor isn't valid. Use next_cursor from the previous page.";
    if (q.status && !["pending", "arrived", "completed", "cancelled", "no_show", "rescheduled"].includes(String(q.status))) fields.status = "One of pending, arrived, completed, cancelled, no_show, rescheduled.";
    return fields;
  }
  function page(res, rows, q) {
    const def = RES[res], limit = Math.min(500, parseInt(q.limit, 10) || 100);
    const keyed = rows.map((r) => [def.sort(r) + "|" + r.id, r]).sort((a, b) => cmp(a[0], b[0]));
    const cur = q.cursor ? dec(q.cursor) : null, start = cur ? keyed.findIndex((x) => x[0] > cur.k) : 0, slice = start < 0 ? [] : keyed.slice(start, start + limit);
    return { data: slice.map((x) => x[1]), next_cursor: start >= 0 && start + limit < keyed.length ? enc({ k: slice[slice.length - 1][0] }) : null };
  }

  const v1 = require("express").Router();
  v1.get("/openapi.json", (req, res) => res.json(openapi()));
  v1.get("/readme", (req, res) => res.type("text/markdown").send(readme));
  v1.use(authenticate);
  v1.use((req, res, next) => { if (req.method === "GET" || req.method === "HEAD") return next(); return apiErr(res, 403, "read_only", "This API is read-only. Nothing can be created, changed or deleted through it."); });

  v1.get("/audit-log", (req, res) => res.json({ data: access.slice(0, 200), note: "Who asked for what (key name, endpoint, answer). No writes exist, so this is a record of reads. Kept in memory since the last restart." }));
  v1.get("/export", (req, res) => apiErr(res, 403, "scope_required", "The full export needs a full-scope key, and none can be created. The shop owner downloads it from Shop details > Data access."));
  v1.get("/summary", (req, res) => {
    const f = validate(req.query); if (Object.keys(f).length) return apiErr(res, 422, "validation_failed", "Some filters are wrong.", { fields: f });
    const rows = filterRows("deals", snapshot().tables.deals, req.query), sum = (a, k) => a.reduce((n, r) => n + (r[k] || 0), 0);
    const counted = rows.filter((r) => r.status === "arrived" || r.status === "completed");
    res.json({ from: req.query.from || null, to: req.query.to || null, rep_id: req.query.rep_id || null, location_id: req.query.location_id || null, deals: rows.length, sales_cents: sum(counted, "amount_cents"), booked_cents: sum(rows.filter((r) => r.status !== "cancelled"), "amount_cents"),
      arrived: rows.filter((r) => r.status === "arrived" || r.status === "completed").length, cancelled: rows.filter((r) => r.status === "cancelled").length, no_shows: rows.filter((r) => r.status === "no_show").length,
      commission_estimated_cents: sum(rows, "commission_estimated_cents"), commission_paid_cents: null, commission_paid_note: "Paid commission is kept in the payroll tracker, not here." });
  });
  v1.get("/appointment-outcomes/:id/events", (req, res) => {
    const t = snapshot().tables, o = t.appointment_outcomes.find((x) => x.id === req.params.id);
    if (!o) return apiErr(res, 404, "not_found", "No appointment outcome with that id.");
    res.json({ data: t.appointment_events.filter((e) => e.deal_id === o.deal_id).sort((a, b) => cmp(a.at || "", b.at || "")), next_cursor: null });
  });
  Object.keys(RES).forEach((name) => {
    v1.get("/" + name, (req, res) => {
      const f = validate(req.query); if (Object.keys(f).length) return apiErr(res, 422, "validation_failed", "Some filters are wrong.", { fields: f });
      res.json(page(name, filterRows(name, snapshot().tables[RES[name].t], req.query), req.query));
    });
    v1.get("/" + name + "/:id", (req, res) => {
      const row = snapshot().tables[RES[name].t].find((r) => r.id === req.params.id);
      if (!row) return apiErr(res, 404, "not_found", "No record with that id.");
      res.json(row);
    });
  });
  v1.use((req, res) => apiErr(res, 404, "not_found", "No such endpoint. See /api/v1/openapi.json"));
  app.use("/api/v1", v1);

  // ---------- the owner's screen: keys + Export all ----------
  const keyView = (k) => { const s = stats.get(k.id); return { id: k.id, name: k.name, scope: k.scope, last4: k.last4, createdAt: k.createdAt, lastUsedAt: (s && s.last) || k.lastUsedAt || null, uses: (k.uses || 0) + (s ? s.uses : 0), revokedAt: k.revokedAt || null }; };
  app.get("/api/owner/api-keys", requireOwner, (req, res) => {
    const db = loadDB(); res.json({ keys: (db.apiKeys || []).map(keyView), base: "/api/v1", limitPerMinute: RATE_PER_MIN, recent: access.slice(0, 15) });
  });
  app.post("/api/owner/api-keys", requireOwner, (req, res) => {
    const name = String((req.body || {}).name || "").trim().slice(0, 40);
    if (!name) return res.status(400).json({ error: "Give the key a name, like the person or system that will use it." });
    const db = loadDB(); db.apiKeys = db.apiKeys || [];
    if (db.apiKeys.filter((k) => !k.revokedAt).length >= MAX_KEYS) return res.status(400).json({ error: `There are already ${MAX_KEYS} active keys. Revoke one first.` });
    const key = "sbn_" + crypto.randomBytes(30).toString("base64url");
    db.apiKeys.push({ id: newId(), name, scope: "read", hash: sha(key), last4: key.slice(-4), createdAt: new Date().toISOString(), lastUsedAt: null, uses: 0, revokedAt: null });
    logAudit(db, req, { id: "", car: "Data API" }, "API key created", "", `${name} (read only)`); saveDB(db); keyCache = null;
    res.json({ name, key, note: "Copy it now. It is not shown again, and only a scrambled copy is kept here." });
  });
  app.delete("/api/owner/api-keys/:id", requireOwner, (req, res) => {
    const db = loadDB(), k = (db.apiKeys || []).find((x) => x.id === req.params.id);
    if (!k) return res.status(404).json({ error: "No such key." });
    k.revokedAt = k.revokedAt || new Date().toISOString(); logAudit(db, req, { id: "", car: "Data API" }, "API key revoked", k.name, ""); saveDB(db); keyCache = null; res.json({ ok: true });
  });

  // ---------- the zip ----------
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (buf) => { let c = 0xffffffff; for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  function zip(files) {
    const out = [], central = []; let off = 0; const now = new Date(), dt = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate(), tm = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    files.forEach((f) => {
      const name = Buffer.from(f.name), data = Buffer.from(f.data), comp = zlib.deflateRawSync(data), crc = crc32(data), h = Buffer.alloc(30);
      h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(8, 8); h.writeUInt16LE(tm, 10); h.writeUInt16LE(dt, 12); h.writeUInt32LE(crc, 14); h.writeUInt32LE(comp.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(name.length, 26);
      const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(8, 10); c.writeUInt16LE(tm, 12); c.writeUInt16LE(dt, 14); c.writeUInt32LE(crc, 16); c.writeUInt32LE(comp.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(name.length, 28); c.writeUInt32LE(off, 42);
      out.push(h, name, comp); central.push(c, name); off += 30 + name.length + comp.length;
    });
    const cd = Buffer.concat(central), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
    return Buffer.concat([...out, cd, end]);
  }
  const flat = (o, p, into) => { Object.entries(o || {}).forEach(([k, v]) => { const key = p ? p + "_" + k : k; if (v && typeof v === "object" && !Array.isArray(v)) flat(v, key, into); else into[key] = Array.isArray(v) ? JSON.stringify(v) : v; }); return into; };
  const cell = (v) => { if (v == null) return ""; const s = typeof v === "object" ? JSON.stringify(v) : String(v); return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  function csv(rows) { const flatRows = rows.map((r) => flat(r, "", {})), cols = []; flatRows.forEach((r) => Object.keys(r).forEach((k) => { if (!cols.includes(k)) cols.push(k); })); return "﻿" + [cols.join(","), ...flatRows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\r\n") + "\r\n"; }
  function exportZip() {
    const { tables, meta } = snapshot(true), files = [], manifest = { exported_at: iso(Date.now()), shop: meta.shop.name, ghl_location_id: meta.shop.ghlLocationId || null, timezone: TZ, includes_deleted: true, files: [], known_limits: [] };
    const dateOf = { deals: (r) => r.scheduled_for, handoffs: (r) => r.handed_off_at, appointment_outcomes: (r) => r.scheduled_for, appointment_events: (r) => r.at, pay_periods: (r) => r.start_date };
    Object.entries(tables).forEach(([name, rows]) => {
      files.push({ name: name + ".json", data: JSON.stringify(rows, null, 1) }, { name: name + ".csv", data: csv(rows) });
      const ds = dateOf[name] ? rows.map(dateOf[name]).filter(Boolean).sort() : [];
      manifest.files.push({ file: name + ".json", rows: rows.length, earliest: ds[0] || null, latest: ds[ds.length - 1] || null }, { file: name + ".csv", rows: rows.length, earliest: ds[0] || null, latest: ds[ds.length - 1] || null });
    });
    manifest.known_limits.push(meta.oldestAudit ? `Edit history (appointment_events, handoffs, reschedules) only reaches back to ${iso(meta.oldestAudit)}. Older edits were not kept.` : "No edit history was available.");
    manifest.known_limits.push("Jobs deleted before this export feature existed are not recoverable; only jobs deleted afterwards appear with deleted_at set.");
    files.push({ name: "manifest.json", data: JSON.stringify(manifest, null, 2) }, { name: "README.md", data: readme }, { name: "openapi.json", data: JSON.stringify(openapi(), null, 2) });
    return { buf: zip(files), shop: meta.shop.name };
  }
  let lastExport = 0;
  app.get("/api/owner/data-export.zip", requireOwner, (req, res) => {
    const wait = EXPORT_GAP_MS - (Date.now() - lastExport);
    if (wait > 0) return res.status(429).json({ error: `An export was just made. Try again in ${Math.ceil(wait / 1000)} seconds (it is heavy on the shop's server).` });
    lastExport = Date.now();
    try { const { buf, shop: nm } = exportZip(); res.set({ "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="sbn-${slug(nm) || "shop"}-export-${DAY.format(new Date())}.zip"` }); res.send(buf); }
    catch (e) { lastExport = 0; res.status(500).json({ error: "The export failed: " + e.message }); }
  });

  function openapi() {
    const list = (summary, extra) => ({ get: { summary, parameters: ["from", "to", "rep_id", "location_id", "status", "ghl_appointment_id", "updated_since", "include_deleted", "limit", "cursor"].map((n) => ({ name: n, in: "query", schema: { type: "string" } })), responses: { 200: { description: "{ data: [...], next_cursor: string|null }" }, 401: { description: "Bad key" }, 422: { description: "Bad filter" }, 429: { description: "Rate limited" } }, ...(extra || {}) } });
    const one = (summary) => ({ get: { summary, parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { 200: { description: "The record" }, 404: { description: "Not found" } } } });
    const paths = {}; Object.keys(RES).forEach((n) => { paths["/api/v1/" + n] = list("List " + n); paths["/api/v1/" + n + "/{id}"] = one("One of " + n); });
    paths["/api/v1/appointment-outcomes/{id}/events"] = one("Every recorded change for one appointment outcome");
    paths["/api/v1/summary"] = list("Totals for a date range");
    paths["/api/v1/audit-log"] = { get: { summary: "Who asked for what (reads only)", responses: { 200: { description: "Recent calls" } } } };
    return { openapi: "3.0.3", info: { title: "SBN shop data API (read only)", version: "1.0.0", description: "One API per shop. Read only: POST, PATCH, PUT and DELETE are refused with 403. Money is integer cents. Times are ISO 8601 with an offset (America/New_York). No customer names, phones or emails." }, servers: [{ url: "/" }], components: { securitySchemes: { bearer: { type: "http", scheme: "bearer" } } }, security: [{ bearer: [] }], paths };
  }
};
