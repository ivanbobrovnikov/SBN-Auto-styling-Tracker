// Builds the invoice as a real PDF file, by hand, with no packages (so nothing can break a deploy). One US Letter page: logo, shop, invoice number, billed-to, line items, totals, PAID stamp, care/warranty note and a tappable review link.
// Text uses the standard Helvetica fonts that every PDF viewer has built in, so there is nothing to embed.
const fs = require("fs"), path = require("path");
const W_REG = [556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556], W_BOLD = [556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556];
const LOGO = (() => { try { const b = fs.readFileSync(path.join(__dirname, "public", "invoice-logo.jpg")); let i = 2, w = 0, h = 0; while (i < b.length) { if (b[i] !== 0xff) { i++; continue; } const m = b[i + 1]; if (m >= 0xc0 && m <= 0xc3) { h = b.readUInt16BE(i + 5); w = b.readUInt16BE(i + 7); break; } i += 2 + b.readUInt16BE(i + 2); } return w && h ? { data: b, w, h } : null; } catch (e) { return null; } })();
const latin = (t) => String(t == null ? "" : t).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/[^\x09\x0a\x0d\x20-\x7e\xa0-\xff]/g, "?");
const esc = (t) => latin(t).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
const width = (t, size, bold) => { const tb = bold ? W_BOLD : W_REG; let n = 0; for (const ch of latin(t)) n += tb[ch.charCodeAt(0)] || 556; return (n * size) / 1000; };
const f2 = (n) => (Math.round(n * 100) / 100).toString();
const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f2(v / 255)).join(" "); };
function wrap(text, size, maxW, bold) {
  const out = []; String(text || "").split(/\n/).forEach((para) => { let line = ""; para.split(/\s+/).filter(Boolean).forEach((word) => {
    let w = word; while (width(w, size, bold) > maxW && w.length > 1) { let k = w.length - 1; while (k > 1 && width(w.slice(0, k), size, bold) > maxW) k--; if (line) { out.push(line); line = ""; } out.push(w.slice(0, k)); w = w.slice(k); }
    const t = line ? line + " " + w : w; if (width(t, size, bold) <= maxW) line = t; else { if (line) out.push(line); line = w; } }); out.push(line); });
  return out;
}
function buildInvoicePdf(inv) {
  const PW = 612, PH = 792, M = 48, R = PW - M, BLUE = "#1d4ed8", INK = "#141a24", GRAY = "#5b6575", LIGHT = "#8a93a3", LINE = "#dfe3ea", GREEN = "#16a34a";
  const ops = [], links = []; let y = PH - M;                     // y measured from the bottom of the page
  const text = (t, x, yy, size, o = {}) => { const bold = !!o.bold, tw = width(t, size, bold), xx = o.align === "right" ? x - tw : o.align === "center" ? x - tw / 2 : x; ops.push(`BT /${bold ? "F2" : "F1"} ${f2(size)} Tf ${rgb(o.color || INK)} rg ${f2(xx)} ${f2(yy)} Td (${esc(t)}) Tj ET`); return tw; };
  const hline = (yy, color, lw) => ops.push(`${rgb(color || LINE)} RG ${f2(lw || 0.75)} w ${M} ${f2(yy)} m ${R} ${f2(yy)} l S`);
  const money = (n) => "$" + (Math.round((Number(n) || 0) * 100) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const day = (iso) => { try { return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/New_York" }); } catch (e) { return ""; } };
  // header
  const top = y;
  if (LOGO) ops.push(`q 56 0 0 56 ${M} ${f2(top - 56)} cm /Im1 Do Q`);
  const tx = LOGO ? M + 68 : M; text("SBN Auto Styling", tx, top - 16, 15, { bold: true });
  let hy = top - 31; [inv.shopLabel, inv.address, inv.phone].filter(Boolean).forEach((l) => { text(l, tx, hy, 9, { color: GRAY }); hy -= 12; });
  text("INVOICE", R, top - 20, 24, { bold: true, color: BLUE, align: "right" }); text("No. " + inv.no, R, top - 36, 9, { color: GRAY, align: "right" }); text(day(inv.createdAt), R, top - 48, 9, { color: GRAY, align: "right" });
  y = top - 80; hline(y);
  // meta row
  const cols = [["BILLED TO", [inv.customerName || "Customer", inv.customerPhone].filter(Boolean)], ["VEHICLE", inv.vehicle ? [inv.vehicle] : []], ["SERVICE DATE", [day(inv.serviceDate)]], ["PAID BY", inv.method ? [inv.method] : []]].filter(([, v]) => v.length);
  let cx = M, mh = 0; y -= 20; cols.forEach(([label, vals]) => { text(label, cx, y, 7, { color: LIGHT }); let vy = y - 13, maxw = width(label, 7); vals.forEach((v) => { text(v, cx, vy, 10); maxw = Math.max(maxw, width(v, 10)); vy -= 13; }); mh = Math.max(mh, y - vy); cx += maxw + 32; });
  y -= mh + 4; hline(y);
  // PAID stamp, tilted
  { const sx = R - 46, sy = y + 36, a = (-8 * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); ops.push(`q ${f2(c)} ${f2(s)} ${f2(-s)} ${f2(c)} ${f2(sx)} ${f2(sy)} cm ${rgb(GREEN)} RG 2 w -40 -14 80 28 re S`); text("PAID", -26, -6, 17, { bold: true, color: GREEN }); ops.push("Q"); }
  // line items
  y -= 24; text("DESCRIPTION", M, y, 7, { color: LIGHT }); text("AMOUNT", R, y, 7, { color: LIGHT, align: "right" }); y -= 8; hline(y);
  const items = [[inv.service, inv.base, inv.details || []], ...(inv.upsells || [])].map((u) => (Array.isArray(u) ? u : [u.name, u.price]));
  const shown = items.slice(0, 22), more = items.length - shown.length; if (more > 0) shown.push([`+ ${more} more item${more === 1 ? "" : "s"}`, null]);
  shown.forEach(([name, price, det]) => { const ls = wrap(name, 10.5, R - M - 110, false); y -= 8; ls.forEach((l, i) => { y -= 13; text(l, M, y, 10.5); if (i === 0 && price != null) text(money(price), R, y, 10.5, { align: "right" }); }); (det || []).forEach((d) => wrap(d, 9, R - M - 110, false).forEach((l) => { y -= 12; text(l, M, y, 9, { color: "#5b6575" }); })); y -= 6; hline(y, "#eef0f4"); });
  // totals
  y -= 8; const tl = R - 210; const trow = (l, v, o = {}) => { y -= o.gap || 16; text(l, tl, y, o.size || 10, { color: o.color || "#3b4454", bold: o.bold }); text(v, R, y, o.size || 10, { align: "right", bold: o.bold, color: o.color || "#3b4454" }); };
  if (inv.tax > 0) { trow("Price before tax", money(inv.total - inv.tax)); trow(`Sales tax (${inv.taxRate}%)`, money(inv.tax)); trow("Total", money(inv.total)); } else if (inv.deposit > 0) trow("Subtotal", money(inv.total));
  if (inv.deposit > 0) trow("Deposit paid earlier", "-" + money(inv.deposit));
  y -= 6; ops.push(`${rgb(INK)} RG 1.5 w ${tl} ${f2(y)} m ${R} ${f2(y)} l S`);
  trow(inv.deposit > 0 ? "Paid today" : "Total paid", money(inv.paidToday), { bold: true, size: 13, color: INK, gap: 20 });
  // footer
  y -= 36; wrap("Thank you for choosing SBN Auto Styling! All care and warranty instructions are in the guide you were emailed.", 10, R - M, false).forEach((l) => { text(l, M, y, 10, { color: "#3b4454" }); y -= 14; });
  if (inv.reviewLink) {                               // a review card: five gold stars, a line, and a tappable button
    y -= 8; const ch = 98, top2 = y, mid = PW / 2; ops.push(`${rgb("#f6f8fc")} rg ${rgb(LINE)} RG 0.75 w ${M} ${f2(top2 - ch)} ${R - M} ${ch} re B`);
    const star = (cx, cy, r) => { const pts = []; for (let i = 0; i < 10; i++) { const a = (Math.PI / 2) + (i * Math.PI) / 5, rr = i % 2 ? r * 0.4 : r; pts.push(`${f2(cx + rr * Math.cos(a))} ${f2(cy + rr * Math.sin(a))}`); } ops.push(`${rgb("#f5b301")} rg ${rgb("#d99a00")} RG 0.5 w ${pts[0]} m ${pts.slice(1).map((p) => p + " l").join(" ")} h B`); };
    for (let i = 0; i < 5; i++) star(mid + (i - 2) * 26, top2 - 22, 11);
    text("How did we do? A quick review helps a lot.", mid, top2 - 54, 10.5, { bold: true, align: "center" });
    const label = "Leave a Google review", bw = width(label, 10.5, true) + 36, bx = mid - bw / 2, by = top2 - 90;
    ops.push(`${rgb(BLUE)} rg ${f2(bx)} ${f2(by)} ${f2(bw)} 28 re f`); text(label, mid, by + 10, 10.5, { bold: true, color: "#ffffff", align: "center" }); links.push({ rect: [bx, by, bx + bw, by + 28], uri: inv.reviewLink });
  }
  // assemble
  const objs = []; const add = (body) => { objs.push(body); return objs.length; };
  const content = ops.join("\n"), hasLogo = !!LOGO;
  add("<< /Type /Catalog /Pages 2 0 R >>"); add("<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  const annotStart = hasLogo ? 8 : 7;
  add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >>${hasLogo ? " /XObject << /Im1 7 0 R >>" : ""} >> /Contents 6 0 R${links.length ? ` /Annots [${links.map((_, i) => `${annotStart + i} 0 R`).join(" ")}]` : ""} >>`);
  add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"); add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  add({ stream: Buffer.from(content, "latin1"), dict: "" });
  if (hasLogo) add({ stream: LOGO.data, dict: `/Type /XObject /Subtype /Image /Width ${LOGO.w} /Height ${LOGO.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode` });
  links.forEach((l) => add(`<< /Type /Annot /Subtype /Link /Rect [${l.rect.map(f2).join(" ")}] /Border [0 0 0] /A << /S /URI /URI (${esc(l.uri)}) >> >>`));
  const chunks = [Buffer.from("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n", "latin1")], offs = []; let pos = chunks[0].length;
  objs.forEach((o, i) => { offs.push(pos); const head = Buffer.from(`${i + 1} 0 obj\n`, "latin1"); let body; if (typeof o === "string") body = Buffer.from(o + "\nendobj\n", "latin1"); else body = Buffer.concat([Buffer.from(`<< /Length ${o.stream.length} ${o.dict} >>\nstream\n`, "latin1"), o.stream, Buffer.from("\nendstream\nendobj\n", "latin1")]); chunks.push(head, body); pos += head.length + body.length; });
  const xref = ["xref", `0 ${objs.length + 1}`, "0000000000 65535 f "].concat(offs.map((o) => String(o).padStart(10, "0") + " 00000 n ")).join("\n");
  chunks.push(Buffer.from(`${xref}\ntrailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${pos}\n%%EOF\n`, "latin1"));
  return Buffer.concat(chunks);
}
module.exports = { buildInvoicePdf };
