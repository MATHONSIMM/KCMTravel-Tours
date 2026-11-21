#!/usr/bin/env node
/**
 * Menu groups, pinned tabs, counts on tabs, Approvals inbox and search (v1.7).
 *   node backend/dev/mock-server.js & ; curl -s http://127.0.0.1:8787/__demo ; site on :5217
 *   cd shots-tool && node ../kcmtravel-tours/backend/dev/inbox-test.js   (needs playwright-core + Chrome)
 */
const crypto = require("crypto");
const { chromium } = require(process.env.PW || "playwright-core");
const API = "http://127.0.0.1:8787", S = "http://127.0.0.1:5217", PW = "Demo-Lowveld-2026";
const results = [];
const call = async (action, p = {}, token) => (await (await fetch(API, { method: "POST", body: JSON.stringify(Object.assign({ action }, token ? { token } : {}, p)) })).json());
const ok = async (a, p, t) => { const r = await call(a, p, t); if (!r.ok) throw new Error(`${a}: ${r.error}`); return r.data; };
const check = (name, cond, detail) => { results.push(!!cond); console.log(cond ? "  ✓" : "  ✗", name, cond ? "" : (detail || "")); };
function totp(secret) { const B = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; let bits = ""; for (const c of secret) bits += B.indexOf(c).toString(2).padStart(5, "0"); const key = Buffer.from(bits.match(/.{8}/g).map(b => parseInt(b, 2))); const m = Buffer.alloc(8); m.writeUInt32BE(Math.floor(Date.now() / 30000), 4); const h = crypto.createHmac("sha1", key).update(m).digest(); const o = h[19] & 15; return String(((h[o] & 127) << 24 | h[o + 1] << 16 | h[o + 2] << 8 | h[o + 3]) % 1e6).padStart(6, "0"); }
async function login(u) { let r = await ok("signIn", { email: u, password: PW }); if (r.mfa === "setup") r = await ok("mfaSetupConfirm", { challenge: r.challenge, code: totp(r.secret) }); return r; }

(async () => {
    const mgr = await login("thandi.demo"), con = await login("nomsa.demo"), fin = await login("fiona.demo"), sam = await login("sam.demo");
    const M = mgr.token, N = con.token, F = fin.token, SAM = sam.token;

    console.log("Counts on the tabs (backend)");
    const cm = await ok("navCounts", {}, M), cn = await ok("navCounts", {}, N), cf = await ok("navCounts", {}, F);
    const un = (await ok("listTickets", { view: "unassigned" }, M)).total;
    check("manager: Unassigned count matches the Unassigned list", cm.unassigned === un, `${cm.unassigned} vs ${un}`);
    const ap = await ok("listApprovals", {}, M);
    check("manager: Approvals count = quotations + refunds + payouts waiting (not their own)", cm.approvals === ap.quotes.length + ap.refunds.filter(x => !x.mine).length + ap.payouts.filter(x => !x.mine).length, JSON.stringify(cm));
    check("consultant: sees Unassigned and tasks due; no approvals, payments or partner numbers", "unassigned" in cn && "tasksDue" in cn && !("approvals" in cn) && !("paymentsToVerify" in cn) && !("pending" in cn) && !("incoming" in cn), JSON.stringify(cn));
    check("finance: payments to verify and payouts to pay; no ticket or approval numbers", "paymentsToVerify" in cf && "payoutsToPay" in cf && !("unassigned" in cf) && !("approvals" in cf), JSON.stringify(cf));

    console.log("Approvals inbox (backend)");
    check("consultant cannot open Approvals", !(await call("listApprovals", {}, N)).ok);
    check("finance cannot open Approvals", !(await call("listApprovals", {}, F)).ok);
    let tk = null;
    for (const t of (await ok("listTickets", { view: "all" }, M)).tickets.filter(t => /paid|Deposit/i.test(t.paymentStatus || ""))) { const full = await ok("getTicket", { ref: t.ref }, M); if (full.money.paid >= 50) { tk = t; break; } }
    const rf = await ok("recordPayment", { ref: tk.ref, payment: { type: "refund", amount: 50, method: "EFT", reference: "INBOX-RF", notes: "Inbox test refund" } }, SAM);
    const apSam = await ok("listApprovals", {}, SAM), apM = await ok("listApprovals", {}, M);
    check("a refund Sam recorded is marked as his own in his inbox, and is approvable by Thandi", apSam.refunds.find(x => x.id === rf.id)?.mine === true && apM.refunds.find(x => x.id === rf.id)?.mine === false);
    const cm2 = await ok("navCounts", {}, M);
    check("the new refund raises Thandi's Approvals count by one", cm2.approvals === cm.approvals + 1, `${cm.approvals} -> ${cm2.approvals}`);

    console.log("Search (backend)");
    const anyT = (await ok("listTickets", { view: "mine" }, N)).tickets[0];
    const s1 = await ok("search", { q: anyT.ref }, M);
    check("search by full ticket number", s1.tickets[0]?.ref === anyT.ref);
    const digits = String(Number(anyT.ref.slice(-6)));
    check("search by the short ticket number (e.g. 6 for KCM-2026-000006)", (await ok("search", { q: anyT.ref.slice(-6) }, M)).tickets.some(t => t.ref === anyT.ref));
    const surname = anyT.customerName.replace(/\s*\(demo\)/, "").split(" ").pop();
    check("search by customer surname", (await ok("search", { q: surname }, M)).tickets.some(t => t.ref === anyT.ref), surname);
    const full = await ok("getTicket", { ref: anyT.ref }, M);
    const phone = String(full.customer.phone || "").replace(/\D/g, "");
    check("search by the last digits of a phone number", phone.length >= 9 && (await ok("search", { q: phone.slice(-7) }, M)).tickets.some(t => t.ref === anyT.ref), phone);
    const theirs = (await ok("listTickets", { view: "all" }, M)).tickets.find(t => t.assignedTo && t.assignedTo !== "nomsa.ops@demo.kcm.test" && t.open !== false);
    check("a consultant does not find a colleague's ticket", !(await ok("search", { q: theirs.ref }, N)).tickets.length, theirs.ref);
    const ft = (await ok("listTickets", {}, F)).tickets[0], ftFull = await ok("getTicket", { ref: ft.ref }, M);
    const ftPhone = String(ftFull.customer.phone || "").replace(/\D/g, "");
    check("finance finds a money ticket by number, but not by the customer's phone", (await ok("search", { q: ft.ref }, F)).tickets.length === 1 && !(await ok("search", { q: ftPhone.slice(-7) }, F)).tickets.some(t => t.ref === ft.ref));
    check("partners are searchable by people who can see partners", (await ok("search", { q: "lowveld" }, M)).partners.length > 0 && !(await ok("search", { q: "lowveld" }, N)).partners.length);
    check("one-letter searches return nothing", !(await ok("search", { q: "a" }, M)).tickets.length);

    console.log("Screens");
    const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
    const page = async r => { const c = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await c.newPage(); p.on("pageerror", e => console.log("    PAGEERR", e.message)); await p.addInitScript(([t, u]) => localStorage.setItem("kcm-session", JSON.stringify({ token: t, user: u })), [r.token, r.user]); return p; };
    const groups = p => p.$$eval("[data-nav-group]:not([hidden]) span", x => x.map(e => e.textContent.trim()));
    const m = await page(mgr);
    await m.goto(S + "/admin#workspace"); await m.waitForSelector(".ws-greeting, .kpis", { timeout: 30000 });
    const gm = await groups(m);
    check("manager menu: My work, Tickets, Sales & money, Website & partners, Management", ["My work", "Tickets", "Sales & money", "Website & partners", "Management"].every(g => gm.includes(g)), gm.join(" | "));
    await m.waitForFunction(() => { const b = document.querySelector('[data-badge="approvals"]'); return b && !b.hidden; }, null, { timeout: 15000 }).catch(() => {});
    const badge = await m.textContent('[data-badge="approvals"]');
    check("Approvals tab shows the number waiting", Number(badge) === cm2.approvals, `${badge} vs ${cm2.approvals}`);
    await m.hover('.adm-nav > a[data-view="payments"]'); await m.click('.adm-nav > a[data-view="payments"] [data-pin]');
    check("pinning a tab adds it to Pinned at the top", await m.isVisible('[data-pins] a[data-pin-of="payments"]'));
    await m.reload(); await m.waitForSelector(".adm-nav > a[data-view] [data-pin]");
    check("pinned tabs are remembered after reloading", await m.isVisible('[data-pins] a[data-pin-of="payments"]'));
    await m.click('[data-pins] a[data-pin-of="payments"]'); await m.waitForTimeout(800);
    check("a pinned tab opens its page and is highlighted", m.url().endsWith("#payments") && await m.$eval('[data-pins] a[data-pin-of="payments"]', a => a.classList.contains("is-active")));
    await m.click('[data-pins] a[data-pin-of="payments"] [data-unpin]');
    check("unpinning removes it again", await m.isHidden("[data-pins]"));
    // approvals screen
    await m.goto(S + "/admin#approvals"); await m.waitForSelector(".appr-sec");
    const refundCard = `[data-appr="refund"][data-id="${rf.id}"]`;
    check("Approvals screen lists quotations, refunds and payouts", (await m.$$(".appr-sec")).length === 3 && await m.isVisible(refundCard));
    await m.click(`${refundCard} [data-do="approve"]`); await m.waitForSelector(".toast"); await m.waitForTimeout(1200);
    const after = (await ok("listApprovals", {}, M)).refunds.some(x => x.id === rf.id);
    check("approving from the inbox removes it from the list", !after && !(await m.$(refundCard)));
    const q1 = (await ok("listApprovals", {}, M)).quotes[0];
    if (q1) {
        await m.click(`[data-appr="quote"][data-id="${q1.id}"] [data-do="sendback"]`); await m.waitForSelector("[data-ops-modal][open] textarea[name=note]");
        await m.fill("[data-ops-modal] textarea[name=note]", "Please check the lodge rate (test)"); await m.click("[data-ops-modal] button[type=submit]"); await m.waitForTimeout(1500);
        const tq = await ok("getTicket", { ref: q1.ref }, M);
        check("Send back returns the quotation to draft with the manager's note", tq.quotes.find(x => x.id === q1.id).status === "Draft" && tq.notes.some(n => /lodge rate \(test\)/.test(n.content)));
    }
    // search
    await m.goto(S + "/admin#workspace"); await m.waitForSelector("[data-search-input]");
    await m.keyboard.press("/"); await m.keyboard.type(anyT.ref.slice(-6));
    await m.waitForSelector(".adm-search-item"); await m.keyboard.press("Enter"); await m.waitForSelector(".tk-head");
    check("press /, type the ticket number, Enter: the ticket opens", m.url().includes("#ticket/" + anyT.ref));
    // consultant and finance menus
    const n = await page(con); await n.goto(S + "/admin#workspace"); await n.waitForSelector(".ws-greeting");
    const gn = await groups(n);
    check("consultant menu has no Management or Administration groups", gn.includes("My work") && gn.includes("Tickets") && !gn.includes("Management") && !gn.includes("Administration"), gn.join(" | "));
    const f = await page(fin); await f.goto(S + "/admin"); await f.waitForSelector(".adm-nav > a[data-view]:not([hidden])"); await f.waitForTimeout(1500);
    const gf = await groups(f), tabsF = await f.$$eval(".adm-nav > a[data-view]:not([hidden])", x => x.map(a => a.dataset.view));
    check("finance menu: Tickets (money) and Sales & money only", gf.join("|") === "Tickets|Sales & money" && tabsF.join(",") === "tickets,payments,payouts", gf.join("|") + " / " + tabsF.join(","));
    await b.close();

    const failed = results.filter(x => !x).length;
    console.log(`\n${results.length - failed}/${results.length} checks passed${failed ? `, ${failed} FAILED` : ""}`);
    process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
