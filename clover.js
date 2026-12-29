// Clover, READ ONLY: one day's card payments, so the owner can see whether Clover's total matches the tracker's card total.
// It only ever sends GET requests, and only with the token the owner pasted into Shop details (a token that was made with "Read payments" and nothing else).
// Clover money is in cents. In a payment, `amount` is the sale including tax and WITHOUT the tip; `tipAmount` is the tip on its own.
const base = () => String(process.env.CLOVER_BASE || "https://api.clover.com").replace(/\/$/, "");

class CloverError extends Error { constructor(message, status) { super(message); this.status = status; } }

async function get(path, token) {
  let r;
  try { r = await fetch(base() + path, { headers: { Authorization: "Bearer " + token, Accept: "application/json" }, signal: AbortSignal.timeout(20000) }); }
  catch (e) { throw new CloverError("Couldn't reach Clover right now.", 0); }
  if (r.status === 401 || r.status === 403) throw new CloverError("Clover refused the token. It is wrong, was deleted, or doesn't have the Read payments permission.", r.status);
  if (r.status === 404) throw new CloverError("Clover doesn't know that merchant ID. Use Clover's own merchant ID (13 letters and numbers, in the dashboard web address), not the card processing MID.", 404);
  if (r.status === 429) throw new CloverError("Clover is rate limiting us. Try again in a minute.", 429);
  if (!r.ok) throw new CloverError("Clover answered with an error (" + r.status + ").", r.status);
  try { return await r.json(); } catch (e) { throw new CloverError("Clover's answer wasn't readable.", r.status); }
}

async function all(mId, token, kind, loMs, hiMs, expand) {
  const out = [];
  for (let offset = 0; offset < 10000; offset += 1000) {
    const q = `limit=1000&offset=${offset}&filter=createdTime>=${loMs}&filter=createdTime<${hiMs}` + (expand ? `&expand=${expand}` : "");
    const j = await get(`/v3/merchants/${encodeURIComponent(mId)}/${kind}?${q}`, token);
    const rows = Array.isArray(j.elements) ? j.elements : [];
    out.push(...rows); if (rows.length < 1000) break;
  }
  return out;
}

// "Credit Card", "Debit Card" and the like are card; "Cash" is cash; anything else (checks, gift cards, external payment) is counted apart so it can't hide inside the card number.
const kindOfTender = (t) => { const s = String((t && (t.label || "")) + " " + (t && (t.labelKey || ""))).toLowerCase(); return /cash/.test(s) ? "cash" : /credit|debit|card/.test(s) ? "card" : "other"; };

function summarize(payments, refunds) {
  const o = { cardSales: 0, cardTips: 0, cardTax: 0, cardCount: 0, cashRung: 0, cashCount: 0, otherRung: 0, otherCount: 0, refunds: 0, refundCount: 0 };
  payments.forEach((p) => {
    if (p.voided || (p.result && p.result !== "SUCCESS")) return;
    const k = kindOfTender(p.tender), amt = Number(p.amount) || 0;
    if (k === "card") { o.cardSales += amt; o.cardTips += Number(p.tipAmount) || 0; o.cardTax += Number(p.taxAmount) || 0; o.cardCount++; }
    else if (k === "cash") { o.cashRung += amt; o.cashCount++; }
    else { o.otherRung += amt; o.otherCount++; }
  });
  refunds.forEach((r) => { if (r.voided) return; o.refunds += Number(r.amount) || 0; o.refundCount++; });
  Object.keys(o).forEach((k) => { if (/Sales|Tips|Tax|Rung|refunds$/.test(k)) o[k] = Math.round(o[k]) / 100; });
  return o;
}

// Raw payments and refunds for a time window (Clover answers in pages of up to 1000).
async function cloverFetch(cfg, loMs, hiMs) {
  const [payments, refunds] = await Promise.all([all(cfg.merchantId, cfg.token, "payments", loMs, hiMs, "tender"), all(cfg.merchantId, cfg.token, "refunds", loMs, hiMs)]);
  return { payments, refunds };
}
// The successful card payments one by one (amount WITHOUT tip, in dollars), for lining them up with the tracker's card jobs.
const cardList = (payments) => payments.filter((p) => !p.voided && (!p.result || p.result === "SUCCESS") && kindOfTender(p.tender) === "card")
  .map((p) => ({ id: String(p.id || ""), at: Number(p.createdTime) || 0, amount: Math.round(Number(p.amount) || 0) / 100, tip: Math.round(Number(p.tipAmount) || 0) / 100 })).sort((a, b) => a.at - b.at);
async function cloverDay(cfg, loMs, hiMs) {
  const { payments, refunds } = await cloverFetch(cfg, loMs, hiMs);
  return { ...summarize(payments, refunds), cardPayments: cardList(payments) };
}

// A cheap call that proves the merchant ID and token work together (one payment, nothing read beyond that).
async function cloverPing(cfg) { await get(`/v3/merchants/${encodeURIComponent(cfg.merchantId)}/payments?limit=1`, cfg.token); return true; }

// Clover's own merchant IDs are 13 capital letters and digits. The 12-digit number printed on card processing statements is a different thing.
const looksLikeProcessorMid = (v) => /^\d{9,16}$/.test(String(v || "").trim());
const validMerchantId = (v) => /^[A-Z0-9]{13}$/.test(String(v || "").trim());

module.exports = { cloverDay, cloverFetch, cardList, cloverPing, summarize, kindOfTender, looksLikeProcessorMid, validMerchantId, CloverError };
