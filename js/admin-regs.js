/* Registrations, verification, students, reports, communication and messages. */
(function () {
  const G = window.GDTA, h = G.h, A = G.admin;
  const STATUS = ['PENDING', 'APPROVED', 'REJECTED', 'WAITLISTED'];
  const badge = s => h('span.badge', { class: { APPROVED: 'ok', REJECTED: 'bad', WAITLISTED: 'warn', Active: 'ok', SENT: 'ok', FAILED: 'bad', Verified: 'ok' }[s] || 'muted' }, s);
  const filters = { search: '', type: '', courseId: '', batchId: '', status: '', paymentStatus: '', from: '', to: '', archived: false, page: 1 };
  const courseOpts = () => A.catalog.courses.map(c => [c.id, c.name]);
  const batchOpts = type => A.catalog.batches.filter(b => b.status !== 'Archived').map(b => { const c = A.catalog.courses.find(x => x.id === b.courseId) || {}; return !type || c.type === type ? [b.id, (c.name || '?') + ' – ' + b.name] : null; }).filter(Boolean);
  const field = (label, node) => h('div.field', h('label', label), node);
  /* Retry once with overrideSeats when the server reports a full batch. */
  async function seatSafe(action, payload, after) {
    try { return await A.act(action, payload, after); }
    catch (e) { if (e.code !== 'BATCH_FULL') throw e; if (await G.confirm(e.message, 'Go over capacity')) return A.act(action, Object.assign({ overrideSeats: true }, payload), after); }
  }
  function emailDialog(ids) {
    const d = { template: 'general', message: '', subject: '', body: 'Dear {{name}},\n\n' };
    const spec = [{ k: 'template', label: 'Template', t: 'select', options: [['general', 'General Notification'], ['approved', 'Application Approved'], ['rejected', 'Application Rejected'], ['waitlist', 'Waitlist Notification'], ['schedule', 'Batch Schedule'], ['paymentReminder', 'Payment Reminder'], ['paymentVerified', 'Payment Verified'], ['admission', 'Admission Confirmed'], ['received', 'Registration Received'], ['custom', 'Custom message']] },
      { k: 'message', label: 'Extra message (fills {{message}})', t: 'textarea' }, { k: 'subject', label: 'Subject (custom only)' }, { k: 'body', label: 'Body (custom only)', t: 'textarea', rows: 6, help: 'Placeholders: {{name}} {{registrationId}} {{course}} {{batch}}' }];
    G.modal('Email ' + ids.length + ' applicant(s)', A.form(spec, d), [['Cancel', 'ghost'], ['Send', 'primary', () => A.act('sendApplicantEmail', Object.assign({ ids }, d))]], { wide: true });
  }
  async function openFile(f) {
    const r = await A.api('getFile', { uploadId: f.uploadId }), bin = atob(r.base64), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const blob = new Blob([bytes], { type: r.mimeType }), url = URL.createObjectURL(blob);
    G.modal(r.fileName, r.mimeType.startsWith('image/') ? h('img', { src: url, alt: r.fileName }) : h('p', 'PDF document. Download it to view.'), [['Close', 'ghost'], ['Download', 'primary', () => { A.saveFile(r.fileName, blob); return false; }]], { wide: true, onClose: () => setTimeout(() => URL.revokeObjectURL(url), 1000) });
  }
  function applicationText(d) {
    const r = d.registration;
    return [['Registration ID', r.id], ['Course', r.courseName], ['Batch', r.batchName], ['Status', r.status], ['Verification', r.verification], ['Payment', r.paymentStatus], ['Submitted', G.fmtDate(r.createdAt, true)]].concat(d.details.map(x => [x.label, x.value]));
  }
  async function detail(id) {
    if (!A.catalog) await A.loadCatalog();
    const d = await A.api('getRegistrationDetails', { id }), r = d.registration;
    let m;
    const again = async () => { m.close(); await detail(id); A.refresh(); };
    const upd = (changes) => seatSafe('updateRegistration', { id, changes }, again);
    const setStatus = status => {
      const o = { notify: A.can('send_emails'), message: '' };
      G.modal('Mark as ' + status, A.form([{ k: 'notify', label: 'Email the applicant', t: 'bool' }, { k: 'message', label: 'Message (optional)', t: 'textarea' }], o), [['Cancel', 'ghost'], ['Confirm', 'primary', () => seatSafe('updateRegistrationStatus', Object.assign({ id, status }, o), again)]]);
    };
    const edit = () => {
      const vals = {}, items = d.details.filter(x => !['file', 'image', 'camera', 'consent'].includes(x.type));
      items.forEach(x => { vals[x.fieldId] = x.value; });
      A.editor('Edit application', items.map(x => ({ k: x.fieldId, label: x.label })), vals, c => upd({ answers: c }));
    };
    const notes = h('textarea', { value: r.notes, 'aria-label': 'Internal notes' });
    const pay = { status: r.paymentStatus, remarks: '', notify: false };
    const body = [
      h('div.row', badge(r.status), badge(r.verification), r.contacted && badge('Contacted'), r.studentId && h('span.badge.ok', r.studentId), r.archived && badge('Archived')),
      h('div.row.actions',
        A.can('approve_registrations') && r.status !== 'APPROVED' && A.button('Approve', () => setStatus('APPROVED'), 'primary'),
        A.can('reject_registrations') && r.status !== 'REJECTED' && A.button('Reject', () => setStatus('REJECTED'), 'danger'),
        A.can(['approve_registrations', 'reject_registrations']) && r.status !== 'WAITLISTED' && !r.studentId && A.button('Waitlist', () => setStatus('WAITLISTED')),
        A.can('edit_registrations') && A.button(r.contacted ? 'Unmark contacted' : 'Mark contacted', () => upd({ contacted: !r.contacted })),
        A.can('manage_students') && r.status === 'APPROVED' && !r.studentId && A.button('Convert to student', () => A.act('convertToStudent', { ids: [id] }, again), 'primary'),
        A.can('edit_registrations') && A.button('Edit', edit), A.can('send_emails') && A.button('Send email', () => emailDialog([id])),
        A.button('Print', () => A.printTable('Application ' + id, ['Field', 'Value'], applicationText(d))),
        A.can('export_data') && A.button('Download CSV', () => A.csv(id + '.csv', ['Field', 'Value'], applicationText(d))),
        A.button('Receipt', async () => { const cfg = await G.loadConfig(); G.receipt.print({ registrationId: r.id, name: r.name, courseName: r.courseName, batchName: r.batchName, type: r.type, createdAt: r.createdAt, status: r.status, paymentStatus: r.paymentStatus, verifyCode: r.verifyCode }, cfg); }),
        A.can('edit_registrations') && A.button(r.archived ? 'Unarchive' : 'Archive', () => upd({ archived: !r.archived }))),
      h('dl.facts', applicationText(d).map(x => [h('dt', x[0]), h('dd', x[1])])),
      d.files.length ? [h('h4', 'Uploaded files'), h('div.row', d.files.map(f => A.button('View ' + ((d.details.find(x => x.fieldId === f.fieldId) || {}).label || 'file') + ' (' + f.fileName + ')', () => openFile(f))))] : null,
      A.can('edit_registrations') && [h('h4', 'Verification and assignment'), h('div.form-grid',
        field('Document verification', A.select(A.meta.verificationStatuses, r.verification, v => upd({ verification: v }).catch(e => G.toast(e.message, 'error')))),
        A.user.role !== 'STAFF' && field('Assigned staff', A.select(A.meta.staff.map(s => [s.id, s.name]), r.assignedTo, v => upd({ assignedTo: v }).catch(e => G.toast(e.message, 'error')), 'Not assigned')),
        field('Change batch', A.select(batchOpts(r.type), r.batchId, v => upd({ batchId: v }).catch(e => G.toast(e.message, 'error'))))),
        field('Internal notes', notes), A.button('Save notes', () => upd({ notes: notes.value }))],
      A.can('verify_payments') && r.type === 'paid' && [h('h4', 'Payment verification'), h('p', 'Reference: ' + (r.paymentRef || 'none')), A.form([{ k: 'status', label: 'Payment status', t: 'select', options: A.meta.paymentStatuses }, { k: 'remarks', label: 'Remarks' }, { k: 'notify', label: 'Email applicant when verified', t: 'bool' }], pay), A.button('Save payment status', () => A.act('updatePaymentStatus', Object.assign({ id }, pay), again))],
      h('details', h('summary', 'History (' + d.history.length + ')'), A.table(['When', 'Who', 'Action', 'Details'], d.history.map(l => [G.fmtDate(l.createdAt, true), l.actor, l.action, l.details]))),
      d.emails.length ? h('details', h('summary', 'Emails (' + d.emails.length + ')'), A.table(['When', 'Subject', 'Status'], d.emails.map(x => [G.fmtDate(x.createdAt, true), x.subject, badge(x.status)]))) : null,
      A.can('manage_settings') && h('details', h('summary', 'Privacy: delete or anonymise'), h('p.muted', 'This cannot be undone.'), h('div.row', ['anonymise', 'delete'].map(mode => A.button(mode === 'delete' ? 'Delete permanently' : 'Anonymise', async () => { if (await G.confirm('Really ' + mode + ' ' + id + '? Files go to Drive Trash.')) await A.act('deleteRegistrationData', { id, mode }, () => { m.close(); A.refresh(); }); }, 'danger'))))];
    m = G.modal(r.id + ' · ' + r.name, body, [['Close', 'ghost']], { wide: true });
  }
  async function createDialog() {
    const cfg = await G.loadConfig(), o = { courseId: '', batchId: '', answers: {}, sendEmail: false };
    const box = h('div');
    const draw = () => {
      const c = A.catalog.courses.find(x => x.id === o.courseId);
      G.clear(box).append(...(c ? cfg.fields.filter(f => !['file', 'image', 'camera', 'heading', 'paragraph', 'divider', 'course', 'batch'].includes(f.type) && (!f.appliesTo || ['all', c.type, c.id].includes(f.appliesTo))).map(f => A.form([{ k: f.id, label: f.label + (['full_name', 'mobile'].includes(f.id) ? ' *' : ''), t: f.options.length && !['multiselect', 'checkbox'].includes(f.type) ? 'select' : ['dob', 'date'].includes(f.type) ? 'date' : 'text', options: f.options, blank: 'Select…' }], o.answers)) : []));
    };
    G.modal('Add application (walk-in)', [A.form([{ k: 'batchId', label: 'Course and batch', t: 'select', blank: 'Select…', options: batchOpts(), onchange: v => { const b = A.catalog.batches.find(x => x.id === v); o.courseId = b ? b.courseId : ''; draw(); } }, { k: 'sendEmail', label: 'Send confirmation email', t: 'bool' }], o), box],
      [['Cancel', 'ghost'], ['Create', 'primary', async () => { try { await A.act('createRegistration', o, A.refresh); } catch (e) { if (e.code === 'DUPLICATE_WARNING' && await G.confirm(e.message)) await A.act('createRegistration', Object.assign({ confirmDuplicate: true }, o), A.refresh); else throw e; } }]], { wide: true });
  }
  A.view('registrations', 'Registrations', 'view_registrations', async el => {
    await A.loadCatalog();
    const list = h('div'), selected = new Set();
    async function load() {
      selected.clear();
      const r = await A.api('getRegistrations', filters);
      G.clear(list).append(h('p.muted', r.total + ' application(s)'), A.table([h('span', 'Select'), 'Registration ID', 'Applicant Name', 'Mobile', 'Email', 'Course', 'Batch', 'Type', 'Date', 'Status', 'Actions'],
        r.items.map(x => [h('input', { type: 'checkbox', 'aria-label': 'Select ' + x.id, onchange: e => e.target.checked ? selected.add(x.id) : selected.delete(x.id) }), x.id, x.name, x.mobile, x.email, x.courseName, x.batchName, x.type, G.fmtDate(x.createdAt), badge(x.status), A.button('Open', () => detail(x.id))]), 'No applications match.'),
        h('div.row.center', r.page > 1 && A.button('Previous', () => { filters.page--; return load(); }), h('span', 'Page ' + r.page + ' of ' + Math.max(1, Math.ceil(r.total / r.pageSize))), r.page * r.pageSize < r.total && A.button('Next', () => { filters.page++; return load(); })));
    }
    const apply = () => { filters.page = 1; return load().catch(e => G.toast(e.message, 'error')); };
    const sel = (k, opts, blank) => A.select(opts, filters[k], v => { filters[k] = v; apply(); }, blank, { 'aria-label': blank });
    const need = () => { if (!selected.size) throw new Error('Tick at least one application.'); return [...selected]; };
    el.append(A.head('Registrations', A.can('create_registrations') && A.button('+ Add', createDialog, 'primary'), A.can('export_data') && A.button('Export CSV', async () => { const t = await A.api('exportData', Object.assign({ report: 'all', includeDetails: true }, filters)); A.csv('registrations.csv', t.headers, t.rows); }),
      A.can('send_emails') && A.button('Email selected', () => emailDialog(need())), A.can('manage_students') && A.button('Convert selected to students', () => A.act('convertToStudent', { ids: need() }, load))),
      h('form.card.filters', { onsubmit: e => { e.preventDefault(); apply(); } },
        h('input#reg-search', { type: 'search', placeholder: 'Search ID, name, mobile, email, course, batch', value: filters.search, 'aria-label': 'Search', oninput: e => { filters.search = e.target.value; } }),
        sel('type', [['free', 'Free class'], ['paid', 'Paid class']], 'All types'), sel('courseId', courseOpts(), 'All courses'), sel('batchId', batchOpts(), 'All batches'), sel('status', STATUS.concat('CONTACTED'), 'All statuses'), sel('paymentStatus', A.meta.paymentStatuses, 'All payments'),
        h('input', { type: 'date', 'aria-label': 'From date', value: filters.from, onchange: e => { filters.from = e.target.value; apply(); } }), h('input', { type: 'date', 'aria-label': 'To date', value: filters.to, onchange: e => { filters.to = e.target.value; apply(); } }),
        h('label.check', h('input', { type: 'checkbox', checked: filters.archived, onchange: e => { filters.archived = e.target.checked; apply(); } }), 'Archived'), h('button.btn.small.primary', { type: 'submit' }, 'Search')), list);
    await load();
  });
  A.view('verify', 'Verify application', 'view_registrations', async el => {
    const input = h('input#verify-id', { placeholder: 'GDTA-2026-00001 or scanned receipt link', 'aria-label': 'Registration ID' });
    el.append(A.head('Application verification'), h('form.card', { onsubmit: e => { e.preventDefault(); const m = input.value.toUpperCase().match(/GDTA-\d{4}-\d{5,}/); if (!m) return G.toast('Enter a Registration ID.', 'error'); G.busy(e.target.querySelector('button'), () => detail(m[0])); } },
      h('p', 'Type the Registration ID (or paste the link from the receipt QR code). Compare the details and photo, then set Document verification.'), h('div.field', input), h('button.btn.primary', { type: 'submit' }, 'Open application')));
  });
  A.view('students', 'Students', 'manage_students', async el => {
    await A.loadCatalog();
    const f = { search: '', batchId: '', status: '' }, list = h('div');
    let rows = [];
    const COLS = ['Student ID', 'Name', 'Mobile', 'Course', 'Batch', 'Joined', 'Status'];
    const plain = () => rows.map(s => [s.id, s.name, s.mobile, s.courseName, s.batchName, String(s.joinDate).slice(0, 10), s.status]);
    async function load() {
      rows = (await A.api('getStudents', f)).students;
      G.clear(list).append(h('p.muted', rows.length + ' student(s)'), A.table(COLS.concat('Actions'), rows.map(s => [s.id, s.name, s.mobile, s.courseName, s.batchName, G.fmtDate(s.joinDate), badge(s.status),
        h('div.row', A.button('Manage', () => A.editor(s.id + ' · ' + s.name, [{ k: 'status', label: 'Status', t: 'select', options: A.meta.studentStatuses }, { k: 'batchId', label: 'Batch', t: 'select', options: batchOpts() }, { k: 'notes', label: 'Notes', t: 'textarea' }], s, c => A.act('updateStudent', c, load))), A.can('view_registrations') && A.button('Application', () => detail(s.registrationId)))]), 'No students yet. Approve an application, then convert it.'));
    }
    const go = () => load().catch(e => G.toast(e.message, 'error'));
    el.append(A.head('Students (batch-wise records)', A.can('export_data') && A.button('Export CSV', () => A.csv('students.csv', COLS, plain())), A.button('Print list', () => A.printTable('Students', COLS, plain()))),
      h('div.card.filters', h('input', { type: 'search', placeholder: 'Search students', 'aria-label': 'Search students', oninput: e => { f.search = e.target.value; }, onchange: go }), A.select(batchOpts(), '', v => { f.batchId = v; go(); }, 'All batches'), A.select(A.meta.studentStatuses, '', v => { f.status = v; go(); }, 'All statuses'), A.button('Search', load, 'primary')), list);
    await load();
  });
  A.view('reports', 'Reports', 'view_reports', async el => {
    await A.loadCatalog();
    const f = { report: 'all', from: '', to: '', batchId: '' }, out = h('div');
    const run = async () => {
      const t = await A.api('getReports', f);
      G.clear(out).append(h('div.row.between', h('h3', t.title + ' (' + t.rows.length + ')'), h('div.row', A.can('export_data') && A.button('Export CSV', async () => { const x = await A.api('exportData', f); A.csv(f.report + '-report.csv', x.headers, x.rows); }), A.button('Print / Save PDF', () => A.printTable(t.title, t.headers, t.rows)))), A.table(t.headers, t.rows, 'No data for these filters.'));
    };
    el.append(A.head('Reports'), h('div.card.filters', A.form([{ k: 'report', label: 'Report', t: 'select', options: [['all', 'Total registrations'], ['free', 'Free class'], ['paid', 'Paid class'], ['course', 'Course-wise'], ['batch', 'Batch-wise'], ['status', 'Status-wise'], ['date', 'Date-wise'], ['payment', 'Payment'], ['students', 'Attendance-ready student list']] }, { k: 'from', label: 'From', t: 'date' }, { k: 'to', label: 'To', t: 'date' }, { k: 'batchId', label: 'Batch', t: 'select', blank: 'All batches', options: batchOpts() }], f), A.button('Show report', run, 'primary')), out);
    await run();
  });
  A.view('emails', 'Email centre', 'send_emails', async el => {
    const r = await A.api('getEmailLogs');
    el.append(A.head('Email history', A.button('Refresh', A.refresh)), h('p.muted', 'Remaining email quota today: ' + r.quota + '. Send new messages from a registration or by selecting several. Edit templates under Settings.'),
      A.table(['When', 'To', 'Subject', 'Status', 'Tries', 'Actions'], r.logs.map(l => [G.fmtDate(l.createdAt, true), l.to, l.subject, h('div', badge(l.status), l.error && h('div.muted', l.error)), l.attempts, h('div.row', A.button('View', () => G.modal(l.subject, h('p.pre', l.body))), l.status === 'FAILED' && A.button('Retry', () => A.act('retryEmail', { id: l.id }, A.refresh), 'primary'))])));
  });
  A.view('messages', 'Messages', 'manage_frontend', async el => {
    const r = await A.api('getContactMessages');
    el.append(A.head('Contact messages', A.button('Refresh', A.refresh)), A.table(['When', 'Name', 'Contact', 'Message', 'Status', 'Actions'], r.messages.map(m => [G.fmtDate(m.createdAt, true), m.name, m.contact, h('div.pre', m.message), badge(m.status), h('div.row', A.button(m.status === 'Handled' ? 'Reopen' : 'Mark handled', () => A.act('updateContactMessage', { id: m.id, status: m.status === 'Handled' ? 'New' : 'Handled' }, A.refresh)), A.button('Delete', async () => { if (await G.confirm('Delete this message?')) await A.act('updateContactMessage', { id: m.id, remove: true }, A.refresh); }, 'danger'))])));
  });
})();
