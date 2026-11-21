/* =====================================================================
 * KCM Travel & Tours: dashboard helpers.
 *  - navCounts: one call for the numbers on the menu tabs (what needs action, for this person)
 *  - listApprovals: everything waiting on a manager (quotations, refunds, partner payouts)
 *  - search: find tickets and partners by ticket number, name, phone or email
 * Every number and result respects the person's access profiles.
 * ===================================================================== */

function requireStaff_(token) {
  const user = requireUser_(token);
  if (!isStaff_(user)) throw userError_('You do not have access to this.', 'forbidden');
  return user;
}
const OPS_VIEW_PERMS = ['ops.view.all', 'ops.edit.own', 'ops.view.unassigned', 'ops.view.money'];

function navCounts_(b) {
  const user = requireStaff_(b.token), me = user.Email, c = {};
  const has = p => can_(user, p);
  if (OPS_VIEW_PERMS.some(has)) {
    const open = readTable_('Tickets').filter(t => CLOSED_STATUSES.indexOf(t.OpStatus) === -1);
    if (has('ops.view.all')) c.incoming = open.filter(t => ['NEW ENQUIRY', 'AWAITING REVIEW'].indexOf(t.OpStatus) !== -1).length;
    if (has('ops.view.all') || has('ops.view.unassigned')) c.unassigned = open.filter(t => !t.AssignedTo).length;
    if (has('ops.edit.own')) {
      const endOfDay = new Date(); endOfDay.setHours(23, 59, 59, 999);
      c.tasksDue = readTable_('Tasks').filter(k => k.AssignedTo === me && ['COMPLETED', 'CANCELLED'].indexOf(k.Status) === -1 && k.Due && day_(k.Due) <= endOfDay.getTime()).length;
    }
  }
  if (has('quote.approve')) c.quoteApprovals = readTable_('Quotes').filter(q => q.Status === 'Awaiting approval').length;
  if (has('pay.verify') || has('pay.refund.approve')) {
    const pays = readTable_('Payments');
    if (has('pay.verify')) c.paymentsToVerify = pays.filter(p => p.Type !== 'refund' && p.Verification === 'Unverified' && p.RecordedBy !== me).length;
    if (has('pay.refund.approve')) c.refundApprovals = pays.filter(p => p.Type === 'refund' && p.ApprovalStatus === 'Pending approval' && p.RecordedBy !== me).length;
  }
  if (has('payouts.approve') || has('payouts.manage')) {
    const jobs = readTable_('Jobs');
    if (has('payouts.approve')) c.payoutApprovals = jobs.filter(j => (j.PayoutStatus || 'Pending') === 'Pending' && j.CreatedBy !== me).length;
    if (has('payouts.manage')) c.payoutsToPay = jobs.filter(j => j.PayoutStatus === 'Approved').length;
    c.payouts = (c.payoutApprovals || 0) + (c.payoutsToPay || 0);
  }
  if (['quote.approve', 'pay.refund.approve', 'payouts.approve'].some(has)) c.approvals = (c.quoteApprovals || 0) + (c.refundApprovals || 0) + (c.payoutApprovals || 0);
  if (has('partners.view')) c.pending = readTable_('Partners').filter(p => p.Status === 'Pending' || p.Status === 'In review').length;
  if (has('bookings.view')) c.newBookings = readTable_('Bookings').filter(x => x.Status === 'New').length;
  if (has('messages.view')) c.newMessages = readTable_('Messages').filter(m => !m.Status || m.Status === 'New').length;
  return c;
}

function listApprovals_(b) {
  const user = requireAnyPerm_(b.token, ['quote.approve', 'pay.refund.approve', 'payouts.approve']), me = user.Email;
  const tickets = {}; readTable_('Tickets').forEach(t => { tickets[t.Ref] = t; });
  const customers = {}; readTable_('Customers').forEach(x => { customers[x.CustomerRef] = x; });
  const who = t => (t && customers[t.CustomerRef] && customers[t.CustomerRef].FullName) || '';
  const out = { quotes: [], refunds: [], payouts: [] };
  if (can_(user, 'quote.approve')) out.quotes = readTable_('Quotes').filter(q => q.Status === 'Awaiting approval' && tickets[q.TicketRef])
    .map(q => Object.assign(quoteView_(q, user), { customer: who(tickets[q.TicketRef]), trip: tickets[q.TicketRef].Package || tickets[q.TicketRef].Destination || '', assignedTo: tickets[q.TicketRef].AssignedTo || '' }));
  if (can_(user, 'pay.refund.approve')) out.refunds = readTable_('Payments').filter(p => p.Type === 'refund' && p.ApprovalStatus === 'Pending approval')
    .map(p => ({ id: p.PaymentID, ref: p.TicketRef, customer: who(tickets[p.TicketRef]), amount: num_(p.Amount), method: p.Method, reference: p.Reference, notes: p.Notes,
      recordedBy: p.RecordedBy, recordedAt: iso_(p.RecordedAt), mine: p.RecordedBy === me }));
  if (can_(user, 'payouts.approve')) {
    const names = {}; readTable_('Partners').forEach(p => { names[p.ID] = p.BusinessName; });
    out.payouts = readTable_('Jobs').filter(j => (j.PayoutStatus || 'Pending') === 'Pending')
      .map(j => Object.assign(jobView_(j, names), { createdBy: j.CreatedBy, mine: j.CreatedBy === me }));
  }
  return out;
}

/** Search tickets (number, customer name, phone, email, trip) and partners (business name). */
function search_(b) {
  const user = requireStaff_(b.token);
  const q = String(b.q || '').trim().toLowerCase().slice(0, 60);
  if (q.length < 2) return { tickets: [], partners: [] };
  const digits = q.replace(/\D/g, ''), phoneKey = digits.length >= 6 ? digits.slice(-9) : '';
  const out = { tickets: [], partners: [] };
  if (OPS_VIEW_PERMS.some(p => can_(user, p))) {
    const customers = {}; readTable_('Customers').forEach(x => { customers[x.CustomerRef] = x; });
    const qr = quoteRefs_();
    readTable_('Tickets').forEach(t => {
      if (!canSeeTicket_(user, t, qr)) return;
      const c = customers[t.CustomerRef] || {}, limited = moneyOnlyView_(user, t);
      const phones = limited ? '' : [c.Phone, c.WhatsApp, c.AltPhone].map(x => String(x || '').replace(/\D/g, '')).join(' ');
      const hit = String(t.Ref).toLowerCase().indexOf(q) !== -1 || (digits.length >= 3 && String(t.Ref).replace(/\D/g, '').endsWith(digits) && digits.length <= 6)
        || String(c.FullName || '').toLowerCase().indexOf(q) !== -1 || String(t.Package || t.Destination || '').toLowerCase().indexOf(q) !== -1
        || (!limited && String(c.Email || '').toLowerCase().indexOf(q) !== -1) || (phoneKey && phones.indexOf(phoneKey) !== -1);
      if (hit) out.tickets.push({ ref: t.Ref, customer: c.FullName || '', trip: t.Package || t.Destination || '', status: t.OpStatus, assignedTo: t.AssignedTo || '',
        open: CLOSED_STATUSES.indexOf(t.OpStatus) === -1, updated: iso_(t.Updated || t.Created) });
    });
    out.tickets.sort((a, z) => (z.open - a.open) || String(z.updated).localeCompare(String(a.updated)));
    out.total = out.tickets.length;
    out.tickets = out.tickets.slice(0, 12);
  }
  if (can_(user, 'partners.view')) out.partners = readTable_('Partners').filter(p => p.Status !== 'Uploading' && (String(p.BusinessName || '').toLowerCase().indexOf(q) !== -1 || String(p.Email || '').toLowerCase() === q))
    .slice(0, 6).map(p => ({ id: p.ID, name: p.BusinessName, status: p.Status }));
  return out;
}
