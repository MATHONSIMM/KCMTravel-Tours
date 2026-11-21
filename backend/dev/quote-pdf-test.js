#!/usr/bin/env node
/**
 * Quotation PDF + "email to customer" tests.
 *   node backend/dev/mock-server.js &  ;  curl -s http://127.0.0.1:8787/__demo  ;  node backend/dev/quote-pdf-test.js
 * Needs the demo data (thandi.demo = manager, nomsa.demo = consultant, fiona.demo = finance). PDFs are rendered by headless Chrome in the emulator.
 */
const crypto = require("crypto"), fs = require("fs"), { execFileSync } = require("child_process");
const API = process.env.API || "http://127.0.0.1:8787", PW = "Demo-Lowveld-2026";
const results = [];
const call = async (action, p = {}, token) => (await (await fetch(API, { method: "POST", body: JSON.stringify(Object.assign({ action }, token ? { token } : {}, p)) })).json());
const ok = async (a, p, t) => { const r = await call(a, p, t); if (!r.ok) throw new Error(`${a}: ${r.error}`); return r.data; };
const check = (name, cond, detail) => { results.push(!!cond); console.log(cond ? "  ✓" : "  ✗", name, cond ? "" : detail || ""); };
const expectError = async (name, a, p, t, re) => { const r = await call(a, p, t); check(name, !r.ok && (!re || re.test(r.error + " " + r.code)), r.ok ? "unexpectedly succeeded" : r.error); };
function totp(secret) { const B = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; let bits = ""; for (const c of secret) bits += B.indexOf(c).toString(2).padStart(5, "0"); const key = Buffer.from(bits.match(/.{8}/g).map(b => parseInt(b, 2))); const m = Buffer.alloc(8); m.writeUInt32BE(Math.floor(Date.now() / 30000), 4); const h = crypto.createHmac("sha1", key).update(m).digest(); const o = h[19] & 15; return String(((h[o] & 127) << 24 | h[o + 1] << 16 | h[o + 2] << 8 | h[o + 3]) % 1e6).padStart(6, "0"); }
async function login(u) { let r = await ok("signIn", { email: u, password: PW }); if (r.mfa === "setup") r = await ok("mfaSetupConfirm", { challenge: r.challenge, code: totp(r.secret) }); return r.token; }
const pdfText = b64 => { fs.writeFileSync("/tmp/kcm-q.pdf", Buffer.from(b64, "base64")); return execFileSync("pdftotext", ["-layout", "/tmp/kcm-q.pdf", "-"]).toString(); };

(async () => {
    const M = await login("thandi.demo"), N = await login("nomsa.demo"), F = await login("fiona.demo");
    console.log("Settings");
    const hasPrivSig = fs.existsSync(__dirname + "/../apps-script/private/Signature.gs");
    if (hasPrivSig) {
        const s0 = await ok("quoteSettings", {}, M);
        check("KCM's signature is used by default (private build)", s0.profile.signatureSource === "default" && s0.profile.hasSignature);
        const anyQ = (await ok("listQuotes", {}, M)).find(x => x.status === "Accepted");
        fs.writeFileSync("/tmp/kcm-q0.pdf", Buffer.from((await ok("quotePdf", { quoteId: anyQ.id }, M)).base64, "base64"));
        const imgs = execFileSync("pdfimages", ["-list", "/tmp/kcm-q0.pdf"]).toString().trim().split("\n").length - 2;
        check("the default signature is printed on the PDF (logo + signature images)", imgs >= 2, "images: " + imgs);
    }
    const sig = "data:image/png;base64," + fs.readFileSync(__dirname + "/../../KcmTravel/wwwroot/images/brand/icon-192.png").toString("base64");
    await expectError("a consultant cannot change the quotation settings", "saveQuoteSettings", { profile: { bankName: "X" } }, N, /access/i);
    const st = await ok("saveQuoteSettings", { profile: { phone: "+27 76 000 0000 (demo)", email: "quotes@demo.kcm.test", bankName: "Demo Bank (demo)", accountName: "KCM Travel & Tours (demo)", accountNumber: "0000000000", branchCode: "000000", signatory: "Thandi Nkosi (demo)" }, signature: sig }, M);
    check("a manager saves company, bank and signature details", st.profile.bankName === "Demo Bank (demo)" && st.profile.hasSignature && !st.profile.signatureFileId);

    console.log("Quotation with customer lines");
    const ref = (await ok("submitBooking", { booking: { tour: "Kruger Full-Day Open-Vehicle Safari", startDate: "2027-06-12", adults: 2, children: 1, name: "Datapwa Moyo", phone: "+44 7539 350280", email: "datapwa@example.com", consent: true, source: "website" } })).reference;
    await ok("claimTicket", { ref }, N);
    const sq = await ok("saveQuote", { ref, quote: { items: [{ description: "Game drive", details: "Afternoon drive, open vehicle", qty: 1, price: 2000 }, { description: "Park entry", details: "Kruger conservation fee", qty: 3, price: 460 }], lines: [{ category: "Transport", description: "Vehicle and guide", cost: 1200 }], vatMode: "exclusive", depositPct: 30 } }, N);
    check("customer lines set the price: (2000 + 3×460) + 15% VAT = R3 887", sq.calc.selling === 3380 && Math.abs(sq.calc.final - 3887) < 0.01, JSON.stringify(sq.calc));
    let tk = await ok("getTicket", { ref }, N);
    const q = tk.quotes[0];
    check("quotation number is ticket + version", q.number === ref + "-Q1" && q.items.length === 2);
    let pdf = await ok("quotePdf", { quoteId: q.id }, N);
    let txt = pdfText(pdf.base64);
    check("draft PDF downloads and is clearly marked DRAFT", Buffer.from(pdf.base64, "base64").slice(0, 5).toString() === "%PDF-" && /DRAFT/.test(txt) && pdf.fileName === `KCM Quotation ${ref}-Q1.pdf`, pdf.fileName);
    await expectError("a draft cannot be emailed to the customer", "emailQuote", { quoteId: q.id, subject: ref, message: "Hello there, see attached." }, N, /approved/i);
    await ok("quoteAction", { quoteId: q.id, step: "submit" }, N);
    await ok("quoteAction", { quoteId: q.id, step: "approve" }, M);
    pdf = await ok("quotePdf", { quoteId: q.id }, N); txt = pdfText(pdf.base64);
    check("approved PDF has the layout: To block, lines, VAT, totals, deposit, bank, signature block", !/DRAFT/.test(txt) && /Datapwa Moyo/.test(txt) && /Game drive/.test(txt) && /Afternoon drive/.test(txt) && /R 1 587\.00/.test(txt) && /R 207\.00/.test(txt) && /GRAND TOTAL\s+R 3 887\.00/.test(txt) && /Deposit to secure \(30%\)\s+R 1 166\.10/.test(txt) && /Demo Bank \(demo\)/.test(txt) && /AUTHORISED SIGNATURE/.test(txt) && /Quotation #\s+KCM-/.test(txt), txt.slice(0, 1500));
    check("internal supplier costs and margin are not on the PDF", !/Vehicle and guide/.test(txt) && !/1 200/.test(txt) && !/argin/.test(txt));

    console.log("Email to customer");
    const dr = await ok("quoteEmailDraft", { quoteId: q.id }, N);
    check("email draft: customer address, ticket number in the subject, greeting by name, WhatsApp number", dr.to === "datapwa@example.com" && dr.subject.includes(ref) && /^Hi Datapwa,/.test(dr.message) && /WhatsApp us on \+27 76 000 0000/.test(dr.message) && /R 3 887\.00/.test(dr.message), JSON.stringify(dr));
    await expectError("the ticket number must stay in the subject", "emailQuote", { quoteId: q.id, to: dr.to, subject: "Your quote", message: dr.message }, N, /ticket number/i);
    await expectError("finance cannot email quotations", "emailQuote", { quoteId: q.id, to: dr.to, subject: dr.subject, message: dr.message }, F, /access|not found/i);
    const sent = await ok("emailQuote", { quoteId: q.id, to: dr.to, subject: dr.subject, message: dr.message + "\n\nPS: the lodge has a pool." }, N);
    const mail = (await (await fetch(API + "/__mail")).json()).reverse().find(m => m.to === "datapwa@example.com");
    check("email sent with the PDF automatically attached", sent.sent && mail && mail.subject === dr.subject && mail.attachments.length === 1 && mail.attachments[0].head === "%PDF-" && mail.attachments[0].name === `KCM Quotation ${ref}-Q1.pdf`, JSON.stringify(mail && mail.attachments));
    check("email body is the edited message, replies go to the KCM quotes address", /the lodge has a pool/.test(mail.htmlBody) && mail.replyTo === "quotes@demo.kcm.test");
    tk = await ok("getTicket", { ref }, N);
    check("emailing an approved quotation marks it Sent and logs it on the ticket", tk.quotes[0].status === "Sent" && tk.opStatus === "QUOTATION SENT" && tk.notes.some(n => /sent to the customer/i.test(n.content)));
    await ok("emailQuote", { quoteId: q.id, to: dr.to, subject: dr.subject, message: dr.message }, N);
    tk = await ok("getTicket", { ref }, N);
    check("sending again is allowed and noted", tk.notes.some(n => /emailed again/.test(n.content)));
    const tpl = await ok("saveQuoteSettings", { email: { subject: "KCM quotation {quoteNo} · {ref}", body: "Dear {fullName},\n\nAttached: {quoteNo}.\n\n{sender}" } }, M);
    const dr2 = await ok("quoteEmailDraft", { quoteId: q.id }, N);
    check("the email template can be changed in settings", dr2.subject === `KCM quotation ${ref}-Q1 · ${ref}` && /^Dear Datapwa Moyo,/.test(dr2.message) && /Nomsa Mokoena/.test(dr2.message), JSON.stringify(dr2));

    console.log("Older quotations without customer lines");
    const demoQ = (await ok("listQuotes", {}, M)).find(x => x.status === "Accepted");
    const old = await ok("quotePdf", { quoteId: demoQ.id }, M);
    check("an older quotation still prints, as one line for the trip", /GRAND TOTAL/.test(pdfText(old.base64)));

    const failed = results.filter(x => !x).length;
    console.log(`\n${results.length - failed}/${results.length} checks passed${failed ? `, ${failed} FAILED` : ""}`);
    process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
