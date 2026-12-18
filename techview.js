// The car as a tech should see it: "2021 Ram 1500". Reads only the year/make/model out of an appointment title like "DG 2021 Ram 1500 S+R 399-100depo".
// Never returns a service word or a price. If it can't find a car in the title it returns "" and the caller shows a neutral label.
const SHORT_MAKES = new Set(["kia", "ram", "gmc", "bmw", "vw", "mg"]);
const SERVICE = /^(tint\w*|ceramic|coating\w*|coat|ppf|wrap\w*|bra|s|r|sr|ws|fws|f|b|front|fronts?|rear|back|full|all|around|allaround|windshield|windsheild|wndshld|windows?|sides?|side|removal|remove|reschedule|resched\w*|rescheduled|nano|sunstrip|sun|strip|visor|stripe|correction|polish|detail\w*|paint|headlights?|tails?|taillights?|film|\d+\s?yr|\d+yr|\d+year|\d+%|vlt|and|plus|only|redo|warranty|depo\w*|deposit|paid|cash|card|zelle|venmo|walk-?in|lifetime|no-?fault|gift|cert\w*|upsell|special|promo|addon|add-on|sedan|coupe|suv|truck|2dr|4dr|2door|4door|two|2|3|front2|front3)$/i;
const PRICE = /^\$|\$$|^\d{2,4}\s*[-\u2013]\s*\d*|^\d+(\.\d+)?k$/i;
const KEEP_UPPER = /^(gt|gti|gtr|srt|ss|zl1|rs|rt|st|se|sl|sle|slt|lt|ltz|xl|xlt|xse|xle|le|ex|exl|lx|amg|m\d?|x\d|z\d|ls|ct\d?|cx-?\d+|rx|nx|gx|lx|es|is|gs|ev|suv|wrx|sti|r\/t|tdi|tsi|hd|crv|hrv|cr-v|hr-v|mkz|mkx|f-?\d{2,3}|c\d{3}|e\d{3}|s\d{3}|a\d|q\d|ram|gmc|bmw|vw|mg)$/i;
function pretty(w) { if (/^\d+[a-z]{1,2}$/i.test(w)) return w.toLowerCase(); if (/^[a-z]?\d/i.test(w) && /\d/.test(w)) return w.toUpperCase(); if (KEEP_UPPER.test(w) && w.length <= 4) return w.toUpperCase(); return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(); }
function vehicleForTech(title, repInitials) {
  let t = String(title || "").replace(/\{[^}]*\}/g, " ").replace(/\([^)]*\)/g, " ").replace(/[,;|]/g, " ").replace(/\s*([+&])\s*/g, " $1 ").replace(/\s+/g, " ").trim();
  let w = t.split(" ").filter(Boolean);
  if (!w.length) return "";
  const ini = new Set((repInitials || []).map((x) => String(x).toLowerCase()));
  if (w.length > 1 && /^[A-Za-z]{1,3}$/.test(w[0]) && (ini.has(w[0].toLowerCase()) || !SHORT_MAKES.has(w[0].toLowerCase()))) w.shift();
  const yi = w.findIndex((x) => /^(19|20)\d\d$/.test(x)), out = [];
  const take = (from) => {
    for (let i = from; i < w.length && out.length < 4; i++) {
      const x = w[i], low = x.toLowerCase();
      if (x === "+" || x === "&" || x === "-") break;
      if (PRICE.test(x) || /^\d{3,}$/.test(x) && !(out.length && /^(1500|2500|3500|4500|5500|300|350|500|911|370|330|328|535|740|750|550|450|350z|370z|124|500)$/.test(x) && /^(ram|silverado|sierra|f|f-|transit|sprinter|mustang|benz|bmw|dodge|chevy|chevrolet|ford|gmc|infiniti|lexus|porsche|fiat|nissan)$/i.test(out[out.length - 1] || ""))) break;
      if (SERVICE.test(low) && !(out.length === 0 && /^\d{4}$/.test(x))) { if (/^\d$/.test(x) && out.length && /^(model|series|class|serie|mazda|bmw)$/i.test(out[out.length - 1])) { out.push(x); continue; } break; }
      if (/^[+&]/.test(x) || /tint|sunstr|nano|windsh|wndsh|coating|ceramic/i.test(x)) break;
      out.push(x);
    }
  };
  if (yi >= 0) { out.push(w[yi]); take(yi + 1); if (out.length === 1) { const before = w.slice(0, yi).filter((x) => !SERVICE.test(x) && !PRICE.test(x)).slice(-2); if (before.length) out.push(...before); } }
  else take(0);
  if (!out.length || (out.length === 1 && /^\d{4}$/.test(out[0]))) return "";
  return out.map(pretty).join(" ").slice(0, 40);
}
module.exports = { vehicleForTech };
