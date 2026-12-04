// Reads the numbers off a photo of a receipt or bank slip, right in the phone's browser (free, nothing is sent anywhere to be read).
// It is a CHECK, not a source of truth: the person always confirms or types the amount, and the server flags an amount that isn't on the paper.
(function (root) {
  const MONEY = /(\d{1,3}(?:,\d{3})+|\d+)\.(\d{2})(?!\d)/g;
  const MERCHANTS = [
    [/home\s*depot/i, "Home Depot", "Shop supplies"], [/lowe'?s/i, "Lowe's", "Shop supplies"], [/wal-?mart/i, "Walmart", "Shop supplies"], [/amazon/i, "Amazon", "Shop supplies"],
    [/staples|office\s*depot/i, "Staples", "Shop supplies"], [/autozone|advance\s*auto|o'?reilly|napa/i, "", "Shop supplies"], [/harbor\s*freight/i, "Harbor Freight", "Tools & equipment"],
    [/xpel|llumar|suntek|ceramic\s*pro|3m\b|film/i, "", "Film & materials"],
    [/dunkin|mcdonald|wawa|subway|starbucks|chipotle|pizza|deli\b|diner|burger|wendy|taco|chick-?fil|panera|sandwich|restaurant|cafe|grill/i, "", "Meals & misc"],
  ];
  const toNum = (m) => Number(m[1].replace(/,/g, "") + "." + m[2]);
  function amountsIn(text) { const out = []; let m; MONEY.lastIndex = 0; while ((m = MONEY.exec(text))) out.push(toNum(m)); return out; }
  // text from the photo -> every money amount on it, the best guess at the total, the store name and a suggested category
  function parse(text) {
    const lines = String(text || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const all = []; lines.forEach((l) => amountsIn(l).forEach((n) => { if (n > 0 && n < 1e7 && !all.includes(n)) all.push(n); }));
    const maxOn = (rx, bad) => { let best = null; lines.forEach((l) => { if (rx.test(l) && !(bad && bad.test(l))) amountsIn(l).forEach((n) => { if (n > 0 && (best === null || n > best)) best = n; }); }); return best; };
    let total = maxOn(/\b(grand\s+)?total\b/i, /sub\s*-?\s*total|tax|savings|discount/i);
    if (total === null) total = maxOn(/amount\s+(due|paid)|balance\s+due|total\s+due|\bpaid\b|\bsale\b|visa|master\s*card|debit|credit|card\b/i, /sub\s*-?\s*total|tax/i);
    if (total === null && all.length) total = Math.max.apply(null, all);          // last resort: the biggest amount on the paper
    const head = lines.slice(0, 10).join(" \n ");
    let store = "", suggested = "";
    for (const [rx, name, cat] of MERCHANTS) { const m = head.match(rx); if (m) { store = name || m[0].replace(/\b\w/g, (c) => c.toUpperCase()); suggested = cat; break; } }
    if (!store) { const first = lines.slice(0, 6).find((l) => (l.match(/[A-Za-z]/g) || []).length >= 5 && !/\d{3,}/.test(l) && !amountsIn(l).length); store = first ? first.replace(/[^A-Za-z0-9&' .-]/g, "").trim().slice(0, 40) : ""; }
    return { amounts: all, total, store, suggested };
  }
  let libPromise = null;
  function loadLib() {
    if (root.Tesseract) return Promise.resolve(root.Tesseract);
    if (!libPromise) libPromise = new Promise((ok, no) => { const s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js"; s.onload = () => ok(root.Tesseract); s.onerror = () => { libPromise = null; no(new Error("The reader could not load.")); }; document.head.appendChild(s); });
    return libPromise;
  }
  // Shrinks a phone photo (they are huge) so reading is quick, and so the upload is small.
  function shrink(file, maxSide, quality) {
    return new Promise((ok) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => { try { const k = Math.min(1, maxSide / Math.max(img.width, img.height)), c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); c.toBlob((b) => ok({ canvas: c, blob: b }), "image/jpeg", quality || 0.85); } catch (e) { URL.revokeObjectURL(url); ok(null); } };
      img.onerror = () => { URL.revokeObjectURL(url); ok(null); }; img.src = url;
    });
  }
  // Resolves to { ok:true, ...parse() } or { ok:false } if the photo couldn't be read (never rejects, never takes more than ~50 seconds).
  async function read(file) {
    const guard = new Promise((res) => setTimeout(() => res({ ok: false, timedOut: true }), 50000));
    const work = (async () => {
      try {
        const small = await shrink(file, 1600, 0.9); if (!small) return { ok: false };
        const T = await loadLib(); const r = await T.recognize(small.canvas, "eng");
        const p = parse(r && r.data && r.data.text); return { ok: true, ...p, uploadBlob: null };
      } catch (e) { return { ok: false }; }
    })();
    return Promise.race([work, guard]);
  }
  const api = { parse, read, shrink };
  root.ReceiptReader = api; if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
