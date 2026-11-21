/* =====================================================================
 * KCM Travel & Tours: quotation PDF and "email to customer".
 * The PDF follows KCM's own quotation layout: header with logo and contact details, "To" block,
 * customer lines (description, qty, price, VAT, total), totals, deposit and terms, payment
 * instructions and an authorised signature. Built as HTML and converted with Apps Script's PDF converter.
 * Company details, bank details, signature and the email wording live in OpsSettings / Drive, never in code.
 * Internal supplier costs and margin never appear on the PDF.
 * ===================================================================== */

const QUOTE_LOGO_PNG = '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';

const QUOTE_PROFILE_DEFAULTS = {
  companyName: 'KCM TRAVEL & TOURS', address: 'Nelspruit (Mbombela)\nMpumalanga', phone: '', email: '', vatNumber: '', regNumber: '',
  bankName: '', accountName: '', accountNumber: '', branchCode: '', accountType: '', paymentNote: 'Please use the quotation number as your payment reference.',
  signatory: '', intro: 'Thank you for your enquiry. We are pleased to quote as below.',
  closing: 'We hope you find our offer in line with your requirements. Your booking is confirmed once the deposit has been received and verified.',
  signatureFileId: '', noSignature: false,
};
/** Built-in default signature (only in the private backend copy; see backend/apps-script/private/). */
function defaultSignature_() { return typeof QUOTE_DEFAULT_SIGNATURE !== 'undefined' ? QUOTE_DEFAULT_SIGNATURE : ''; }
const QUOTE_EMAIL_DEFAULTS = {
  subject: 'Your KCM Travel & Tours quotation {quoteNo} ({ref})',
  body: 'Hi {name},\n\nThank you for considering KCM Travel & Tours for {trip}. Please find your quotation {quoteNo} attached as a PDF.\n\nThe total comes to {total}, and a deposit of {deposit} secures your booking. This quotation is valid until {validUntil}.\n\nIf you have any questions or would like us to change anything, simply reply to this email or WhatsApp us on {whatsapp}. We would love to help you plan this trip.\n\nWarm regards,\n{sender}\nKCM Travel & Tours',
};
const QUOTE_PROFILE_FIELDS = { companyName: 80, address: 300, phone: 40, email: 120, vatNumber: 40, regNumber: 40, bankName: 60, accountName: 80, accountNumber: 40,
  branchCode: 20, accountType: 40, paymentNote: 200, signatory: 80, intro: 400, closing: 600 };

function opsSetting_(key, defaults) {
  const s = readTable_('OpsSettings').find(x => x.Key === key);
  let v = {}; try { v = s ? JSON.parse(s.Value) : {}; } catch (e) { /* */ }
  return Object.assign({}, defaults, v);
}
function saveOpsSetting_(key, value, actor) {
  withLock_(() => {
    const f = findRow_('OpsSettings', key);
    const row = { Key: key, Value: JSON.stringify(value), Updated: new Date(), UpdatedBy: actor };
    if (f) writeRow_('OpsSettings', f.index, row); else appendObj_('OpsSettings', row);
  });
}
function quoteProfile_() { return opsSetting_('quoteProfile', QUOTE_PROFILE_DEFAULTS); }
function quoteEmailTemplate_() { return opsSetting_('quoteEmail', QUOTE_EMAIL_DEFAULTS); }
/** Customer-facing quotation number: ticket + version, e.g. KCM-2026-000025-Q2. */
function quoteNumber_(q) { return q.TicketRef + '-Q' + num_(q.Version); }
function randFmt_(n) {
  const v = Math.round((Number(n) || 0) * 100) / 100, p = Math.abs(v).toFixed(2).split('.');
  return (v < 0 ? '-' : '') + 'R ' + p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + '.' + p[1];
}
function fmtDay_(d) { return d ? Utilities.formatDate(new Date(d), 'Africa/Johannesburg', 'd MMM yyyy') : ''; }

/* ---------- settings (company, bank, signature, email wording) ---------- */

function quoteSettings_(b) {
  requireAnyPerm_(b.token, ['ops.templates', 'quote.prepare']);
  const p = quoteProfile_();
  const source = p.noSignature ? 'none' : p.signatureFileId ? 'uploaded' : defaultSignature_() ? 'default' : 'none';
  return { profile: Object.assign({}, p, { signatureFileId: undefined, noSignature: undefined, hasSignature: source !== 'none', signatureSource: source, hasDefaultSignature: !!defaultSignature_() }), email: quoteEmailTemplate_(), defaults: { email: QUOTE_EMAIL_DEFAULTS } };
}
function saveQuoteSettings_(b) {
  const actor = requirePerm_(b.token, 'ops.templates');
  const cur = quoteProfile_(), d = b.profile || {};
  const next = Object.assign({}, cur);
  Object.keys(QUOTE_PROFILE_FIELDS).forEach(k => { if (d[k] !== undefined) next[k] = safe_(String(d[k]).replace(/\r/g, ''), QUOTE_PROFILE_FIELDS[k]).replace(/^'/, ''); });
  if (next.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(next.email)) throw userError_('Check the email address on the quotation.');
  if (b.removeSignature) { next.signatureFileId = ''; next.noSignature = true; }
  if (b.useDefaultSignature) { next.signatureFileId = ''; next.noSignature = false; }
  if (b.signature) {
    const m = /^data:(image\/(?:png|jpeg));base64,([A-Za-z0-9+/=]+)$/.exec(String(b.signature));
    if (!m) throw userError_('The signature must be a PNG or JPG image.');
    if (m[2].length > 400000) throw userError_('The signature image is too big. Use one under 300 KB.');
    const file = opsFolder_().createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], 'Quotation signature.' + (m[1] === 'image/png' ? 'png' : 'jpg')));
    next.signatureFileId = file.getId(); next.noSignature = false;
  }
  saveOpsSetting_('quoteProfile', next, actor.Email);
  if (b.email) {
    const subject = safe_(b.email.subject || QUOTE_EMAIL_DEFAULTS.subject, 160), body = String(b.email.body || QUOTE_EMAIL_DEFAULTS.body).replace(/\r/g, '').slice(0, 3000);
    saveOpsSetting_('quoteEmail', { subject, body }, actor.Email);
  }
  audit_(actor.Email, 'settings', 'quote_settings_updated', b.signature ? 'with new signature' : '');
  return quoteSettings_(b);
}

/* ---------- the PDF ---------- */

/** Loads a quotation the user may send: they must see the ticket fully (not the finance money-only view). */
function loadQuoteForCustomer_(user, quoteId, needEdit) {
  const qf = findRow_('Quotes', String(quoteId || ''));
  if (!qf) throw userError_('Quotation not found.', 'notfound');
  const f = loadTicket_(user, qf.row.TicketRef, !!needEdit);
  if (moneyOnlyView_(user, f.row) && !can_(user, 'ops.view.all')) throw userError_('Quotation not found.', 'notfound');
  const cust = findRow_('Customers', f.row.CustomerRef);
  return { q: qf.row, qIndex: qf.index, t: f.row, c: cust ? cust.row : {} };
}

function quoteLines_(q, t) {
  let items = []; try { items = JSON.parse(q.Items || '[]'); } catch (e) { /* */ }
  if (items.length) return items;
  // older quotations without customer lines: one line for the whole trip
  const pax = [num_(t.Adults) && num_(t.Adults) + ' adult' + (num_(t.Adults) === 1 ? '' : 's'), num_(t.Children) && num_(t.Children) + ' child' + (num_(t.Children) === 1 ? '' : 'ren')].filter(Boolean).join(', ');
  return [{ description: t.Package || t.Destination || 'Travel arrangements as discussed', details: [t.DepartDate && fmtDay_(t.DepartDate) + (t.ReturnDate ? ' to ' + fmtDay_(t.ReturnDate) : ''), pax].filter(Boolean).join(' · '), qty: 1, price: num_(q.SellingPrice) }];
}

function quotePdfHtml_(q, t, c, prof) {
  const mode = q.VatMode, rate = VAT_RATE, lines = quoteLines_(q, t);
  const approved = ['Approved', 'Sent', 'Accepted'].indexOf(q.Status) !== -1;
  const nl = s => esc_(s).replace(/\n/g, '<br>');
  const rows = lines.map((l, i) => {
    const amt = Math.round(l.qty * l.price * 100) / 100;
    const vat = mode === 'exclusive' ? amt * rate : mode === 'inclusive' ? amt * rate / (1 + rate) : 0;
    const total = mode === 'exclusive' ? amt + vat : amt;
    return `<tr><td class="c">${i + 1}</td><td><b>${esc_(l.description)}</b>${l.details ? `<div class="sub">${esc_(l.details)}</div>` : ''}</td><td class="n">${l.qty}</td><td class="n">${randFmt_(l.price)}</td>
      ${mode !== 'none' ? `<td class="n">${randFmt_(vat)}<div class="sub">${mode === 'inclusive' ? 'incl. ' : ''}${Math.round(rate * 100)}%</div></td>` : ''}<td class="n">${randFmt_(total)}</td></tr>`;
  }).join('');
  const sub = num_(q.SellingPrice), disc = num_(q.Discount), vat = num_(q.VatAmount), fin = num_(q.FinalAmount);
  const tot = [['SUB TOTAL', randFmt_(mode === 'exclusive' || mode === 'none' ? sub : sub)]];
  if (disc) tot.push(['DISCOUNT', '-' + randFmt_(disc)]);
  if (mode === 'exclusive') tot.push(['VAT (' + Math.round(rate * 100) + '%)', randFmt_(vat)]);
  if (mode === 'inclusive') tot.push(['VAT included', randFmt_(vat)]);
  const pax = [num_(t.Adults) && num_(t.Adults) + ' adult' + (num_(t.Adults) === 1 ? '' : 's'), num_(t.Children) && num_(t.Children) + ' child' + (num_(t.Children) === 1 ? '' : 'ren')].filter(Boolean).join(', ');
  const trip = [t.Package || t.Destination, t.DepartDate && fmtDay_(t.DepartDate) + (t.ReturnDate ? ' to ' + fmtDay_(t.ReturnDate) : ''), pax].filter(Boolean).join(' · ');
  let sig = '';
  if (!prof.noSignature && !prof.signatureFileId && defaultSignature_()) sig = `<img class="sig" src="${defaultSignature_()}" alt="Signature">`;
  if (!prof.noSignature && prof.signatureFileId) { try { const bl = DriveApp.getFileById(prof.signatureFileId).getBlob(); sig = `<img class="sig" src="data:${bl.getContentType()};base64,${Utilities.base64Encode(bl.getBytes())}" alt="Signature">`; } catch (e) { sig = ''; } }
  const bank = [['Bank', prof.bankName], ['Account name', prof.accountName], ['Account number', prof.accountNumber], ['Branch code', prof.branchCode], ['Account type', prof.accountType], ['Reference', quoteNumber_(q)]].filter(r => r[1]);
  const contact = [prof.phone && 'Tel ' + esc_(prof.phone), prof.email && esc_(prof.email)].filter(Boolean).join(' &nbsp;·&nbsp; ');
  const first = String(c.FullName || '').split(' ')[0];
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    @page { size: A4; margin: 14mm 14mm 16mm; }
    body { font-family: Arial, Helvetica, sans-serif; font-size: 10pt; color: #1d2420; margin: 0; }
    table { border-collapse: collapse; width: 100%; }
    .head td { vertical-align: top; }
    .logo { width: 82px; }
    .co { text-align: center; }
    .co h1 { font-size: 17pt; letter-spacing: 1px; margin: 0 0 3px; color: #0e1512; }
    .co p { margin: 0; font-size: 9pt; color: #444; line-height: 1.45; }
    .title { text-align: right; font-size: 17pt; font-weight: bold; color: #0e1512; }
    .rule { border-top: 1.5px solid #0e1512; margin: 10px 0 12px; }
    .meta td { vertical-align: top; font-size: 9.5pt; line-height: 1.5; }
    .meta .r { text-align: right; }
    .lbl { font-weight: bold; }
    .draft { background: #fbe9e7; color: #a12a1a; border: 1px solid #e3a59c; padding: 6px 10px; font-weight: bold; text-align: center; margin: 0 0 10px; }
    .items { margin-top: 10px; }
    .items th { background: #eef0ee; text-align: left; font-size: 8.5pt; letter-spacing: .5px; padding: 7px 6px; border-top: 1px solid #c9cec9; border-bottom: 1px solid #c9cec9; }
    .items td { padding: 8px 6px; border-bottom: 1px dashed #c9cec9; vertical-align: top; }
    .items .n { text-align: right; white-space: nowrap; }
    .items th.n { text-align: right; }
    .items .c { width: 18px; }
    .sub { font-size: 8.5pt; color: #666; margin-top: 2px; }
    .tot { width: 46%; margin-left: 54%; margin-top: 6px; }
    .tot td { padding: 5px 6px; font-size: 9.5pt; }
    .tot td.n { text-align: right; }
    .tot .g td { background: #eef0ee; font-weight: bold; border-top: 1.5px solid #0e1512; font-size: 10.5pt; }
    .tot .d td { font-size: 9pt; color: #333; }
    .foot td { vertical-align: top; }
    h3 { font-size: 9.5pt; margin: 0 0 4px; letter-spacing: .5px; }
    .bank td { padding: 1px 10px 1px 0; font-size: 9pt; }
    .sig { max-width: 200px; max-height: 72px; }
    .sigline { border-top: 1px solid #1d2420; width: 170px; margin-left: auto; padding-top: 3px; font-size: 8.5pt; text-align: center; }
    .small { font-size: 8.5pt; color: #555; }
  </style></head><body>
  ${approved ? '' : '<div class="draft">DRAFT: not yet approved. Do not send this version to the customer.</div>'}
  <table class="head"><tr>
    <td style="width:24%"><img class="logo" src="data:image/png;base64,${QUOTE_LOGO_PNG}" alt="KCM Travel &amp; Tours"></td>
    <td class="co" style="width:52%"><h1>${esc_(prof.companyName || 'KCM TRAVEL & TOURS')}</h1><p>${nl(prof.address)}</p>${contact ? `<p>${contact}</p>` : ''}${prof.vatNumber ? `<p>VAT no. ${esc_(prof.vatNumber)}</p>` : ''}${prof.regNumber ? `<p>Reg. no. ${esc_(prof.regNumber)}</p>` : ''}</td>
    <td class="title" style="width:24%">Quotation</td></tr></table>
  <div class="rule"></div>
  <table class="meta"><tr>
    <td style="width:55%"><span class="lbl">To,</span><br>${esc_(c.FullName || 'Customer')}${c.Phone ? `<br>${esc_(String(c.Phone).replace(/^'/, ''))}` : ''}${c.Email ? `<br>${esc_(c.Email)}` : ''}${c.Location ? `<br>${esc_(c.Location)}` : ''}</td>
    <td class="r"><span class="lbl">Quotation #</span> ${esc_(quoteNumber_(q))}<br><span class="lbl">Date:</span> ${fmtDay_(q.ApprovedAt || q.PreparedAt || new Date())}<br>${q.ValidUntil ? `<span class="lbl">Valid until:</span> ${fmtDay_(q.ValidUntil)}<br>` : ''}<span class="lbl">Ticket:</span> ${esc_(t.Ref)}</td></tr></table>
  <p style="margin:14px 0 4px">Dear ${esc_(first || 'Sir/Madam')},</p>
  <p style="margin:0 0 4px">${nl(prof.intro)}</p>
  ${trip ? `<p class="small" style="margin:0"><b>Trip:</b> ${esc_(trip)}</p>` : ''}
  <table class="items"><thead><tr><th class="c">#</th><th>DESCRIPTION</th><th class="n">QTY</th><th class="n">PRICE</th>${mode !== 'none' ? '<th class="n">VAT</th>' : ''}<th class="n">TOTAL</th></tr></thead><tbody>${rows}</tbody></table>
  <table class="tot">${tot.map(r => `<tr><td>${r[0]}</td><td class="n">${r[1]}</td></tr>`).join('')}
    <tr class="g"><td>GRAND TOTAL</td><td class="n">${randFmt_(fin)}</td></tr>
    <tr class="d"><td>Deposit to secure (${num_(q.DepositPct)}%)</td><td class="n">${randFmt_(num_(q.DepositAmount))}</td></tr></table>
  ${q.Notes ? `<p style="margin:14px 0 0"><b>Notes:</b> ${nl(q.Notes)}</p>` : ''}
  <p style="margin:14px 0 18px">${nl(prof.closing)}</p>
  <table class="foot"><tr>
    <td style="width:55%">${bank.length ? `<h3>PAYMENT INSTRUCTIONS</h3><table class="bank">${bank.map(r => `<tr><td>${r[0]}</td><td><b>${esc_(r[1])}</b></td></tr>`).join('')}</table>${prof.paymentNote ? `<p class="small">${esc_(prof.paymentNote)}</p>` : ''}` : `<h3>PAYMENT</h3><p class="small">Payment details will be sent with your invoice.</p>`}</td>
    <td style="text-align:right"><b>For, ${esc_(prof.companyName || 'KCM TRAVEL & TOURS')}</b><div style="height:76px;margin-top:6px">${sig}</div><div class="sigline">AUTHORISED SIGNATURE${prof.signatory ? '<br>' + esc_(prof.signatory) : ''}</div></td></tr></table>
  </body></html>`;
}

function quotePdfBlob_(q, t, c) {
  const html = quotePdfHtml_(q, t, c, quoteProfile_());
  const name = 'KCM Quotation ' + quoteNumber_(q) + '.pdf';
  return Utilities.newBlob(html, 'text/html', 'quote.html').getAs('application/pdf').setName(name);
}

function quotePdf_(b) {
  const user = requireAnyPerm_(b.token, ['quote.prepare', 'ops.view.all']);
  const L = loadQuoteForCustomer_(user, b.quoteId, false);
  const blob = quotePdfBlob_(L.q, L.t, L.c);
  audit_(user.Email, L.t.Ref, 'quote_pdf_downloaded', { quote: L.q.QuoteID, version: L.q.Version });
  return { fileName: blob.getName(), base64: Utilities.base64Encode(blob.getBytes()) };
}

/* ---------- email to the customer with the PDF attached ---------- */

function fillTemplate_(s, vals) { return String(s).replace(/\{(\w+)\}/g, (m, k) => (vals[k] !== undefined && vals[k] !== '' ? vals[k] : m)); }
function quoteEmailVals_(L, user) {
  const prof = quoteProfile_();
  return { name: String(L.c.FullName || '').split(' ')[0] || 'there', fullName: L.c.FullName || '', ref: L.t.Ref, quoteNo: quoteNumber_(L.q), total: randFmt_(num_(L.q.FinalAmount)),
    deposit: randFmt_(num_(L.q.DepositAmount)), validUntil: fmtDay_(L.q.ValidUntil) || 'the date on the quotation', trip: L.t.Package || L.t.Destination || 'your trip',
    sender: String(user.Name || '').replace(/\s*\(demo.*\)$/, '') || 'The KCM team', whatsapp: prof.phone || '076 436 0010' };
}
/** Pre-filled email (from the template) for the compose window. */
function quoteEmailDraft_(b) {
  const user = requirePerm_(b.token, 'quote.prepare');
  const L = loadQuoteForCustomer_(user, b.quoteId, true);
  const tpl = quoteEmailTemplate_(), v = quoteEmailVals_(L, user);
  return { to: L.c.Email || '', subject: fillTemplate_(tpl.subject, v), message: fillTemplate_(tpl.body, v), fileName: 'KCM Quotation ' + quoteNumber_(L.q) + '.pdf', status: L.q.Status };
}
function quoteEmailHtml2_(message) {
  const paras = String(message).split(/\n{2,}/).map(p => `<p style="margin:0 0 14px">${esc_(p).replace(/\n/g, '<br>')}</p>`).join('');
  return `<table role="presentation" style="width:100%;max-width:600px;border-collapse:collapse"><tr><td style="padding:0 0 16px;border-bottom:3px solid #0e1512">
    <img src="data:image/png;base64,${QUOTE_LOGO_PNG}" alt="" width="56" style="vertical-align:middle"> <strong style="font-size:17px;letter-spacing:1px;vertical-align:middle">KCM TRAVEL &amp; TOURS</strong></td></tr>
    <tr><td style="padding:20px 0 0">${paras}<p style="margin:18px 0 0;font-size:13px;color:#555">Your quotation is attached as a PDF.</p></td></tr></table>`;
}
function emailQuote_(b) {
  const user = requirePerm_(b.token, 'quote.prepare');
  const L = loadQuoteForCustomer_(user, b.quoteId, true);
  if (['Approved', 'Sent', 'Accepted'].indexOf(L.q.Status) === -1) throw userError_('A quotation must be approved before it is emailed to the customer.');
  const to = cleanEmail_(b.to || L.c.Email);
  const subject = safe_(b.subject, 180).replace(/^'/, '');
  const message = String(b.message || '').replace(/\r/g, '').slice(0, 5000).trim();
  if (!subject) throw userError_('Add a subject.');
  if (message.length < 10) throw userError_('Write a short message to the customer.');
  if (subject.indexOf(L.t.Ref) === -1) throw userError_('Keep the ticket number ' + L.t.Ref + ' in the subject, so replies find their way back.');
  const blob = quotePdfBlob_(L.q, L.t, L.c);
  const prof = quoteProfile_();
  const ok = sendMail_(to, subject, quoteEmailHtml2_(message), { attachments: [blob], replyTo: prof.email || undefined, raw: true });
  if (!ok) throw userError_('The email could not be sent. Please try again later, or download the PDF and send it yourself.');
  if (L.q.Status === 'Approved') quoteAction_({ token: b.token, quoteId: L.q.QuoteID, step: 'send', channel: 'Email' });
  else addNoteRow_(L.t.Ref, user.Email, 'customer', 'Email', `Quotation ${quoteNumber_(L.q)} emailed again to ${to} (PDF attached).`);
  audit_(user.Email, L.t.Ref, 'quote_emailed', { quote: L.q.QuoteID, version: L.q.Version, to });
  return { sent: true, to, fileName: blob.getName() };
}
