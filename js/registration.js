/* Multi-step registration wizard. */
(function () {
  'use strict';
  const G = window.GDTA, h = G.h, F = G.forms, root = G.$('#app'), params = new URLSearchParams(location.search);
  const STEPS = ['Program', 'Course', 'Batch', 'Your details', 'Photo & documents', 'Terms', 'Review'];
  const DRAFT = 'gdta_draft';
  const newId = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + '-' + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2));
  let cfg, S;
  const fresh = () => ({ step: 0, type: '', courseId: '', batchId: '', joinWaitlist: false, answers: {}, files: {}, consents: {}, paymentRef: '', receipt: [], requestId: newId(), uploadToken: '', ch: null, answer: '', saveDraft: false, hp: '', busy: 0 });

  const course = () => cfg.courses.find(c => c.id === S.courseId);
  const batch = () => cfg.batches.find(b => b.id === S.batchId);
  const card = key => cfg.cards.find(c => c.key === key);
  const typeOpen = key => { const c = card(key); return c && c.show && c.registrationOpen && cfg.courses.some(x => x.type === key && x.status === 'Active'); };
  const fields = step => cfg.fields.filter(f => (f.step || 'info') === step && (!f.appliesTo || f.appliesTo === 'all' || f.appliesTo === S.type || f.appliesTo === S.courseId)).sort((a, b) => a.order - b.order);
  const byId = () => Object.fromEntries(fields('info').concat(fields('docs')).map(f => [f.id, f]));
  const shown = f => F.visible(f, S.answers, byId());

  function saveDraft() {
    try {
      if (!S.saveDraft || !cfg.registration.draftEnabled) return;
      localStorage.setItem(DRAFT, JSON.stringify({ at: Date.now(), type: S.type, courseId: S.courseId, batchId: S.batchId, answers: S.answers }));
    } catch (e) {}
  }
  const clearDraft = () => { try { localStorage.removeItem(DRAFT); } catch (e) {} };

  async function session(refresh) {
    if (S.ch && !refresh) return;
    const c = await G.api('getChallenge');
    S.ch = c; S.answer = '';
    if (!S.uploadToken) S.uploadToken = c.uploadToken;
  }
  function resetUploads() { S.files = {}; S.receipt = []; S.uploadToken = ''; S.ch = null; }

  /* ---------- steps ---------- */
  function stepProgram() {
    return [h('h2', 'Select program'), ['free', 'paid'].map(key => {
      const c = card(key); if (!c || !c.show) return null;
      return h('button.choice', { type: 'button', 'data-type': key, disabled: !typeOpen(key), 'aria-pressed': String(S.type === key), onclick: () => { if (S.type !== key) { S.type = key; S.courseId = S.batchId = ''; S.consents.conditions = false; } go(1); } }, h('strong', c.title), h('span', c.description), !typeOpen(key) && h('div', h('span.badge.muted', 'Not open now')));
    })];
  }
  function stepCourse() {
    return [h('h2', 'Select course'), cfg.courses.filter(c => c.type === S.type && c.status === 'Active').map(c =>
      h('button.choice', { type: 'button', 'aria-pressed': String(S.courseId === c.id), onclick: () => { if (S.courseId !== c.id) { S.courseId = c.id; S.batchId = ''; } go(2); } }, h('strong', c.name), h('span', c.description),
        h('div.muted', [c.duration && 'Duration: ' + c.duration, c.type === 'paid' && c.fee !== '' && 'Fee: ₹' + c.fee, c.eligibility && 'Eligibility: ' + c.eligibility].filter(Boolean).join(' · '))))];
  }
  function fullPopup(b) {
    const R = cfg.registration, free = S.type === 'free';
    const buttons = [['Close', 'ghost']];
    if (R.knowMeLink) buttons.push([R.knowMeText, 'ghost', () => { window.open(G.safeUrl(R.knowMeLink), '_blank', 'noopener'); return false; }]);
    if (free && typeOpen('paid')) buttons.push(['Explore Paid Courses', 'ghost', () => { S.type = 'paid'; S.courseId = S.batchId = ''; go(1); }]);
    if (b.canWaitlist) buttons.push(['Join waiting list', 'primary', () => { S.batchId = b.id; S.joinWaitlist = true; render(); }]);
    G.modal(free ? R.fullTitle : 'Batch full', h('p.pre', free ? R.fullMessage : 'All seats in this batch are taken.'), buttons);
  }
  function stepBatch() {
    const list = cfg.batches.filter(b => b.courseId === S.courseId);
    const free = S.type === 'free';
    return [h('h2', 'Select batch'), !list.length && h('p', 'No batch is available for this course yet.'), list.map(b => {
      const [cls, label] = G.seatInfo(b);
      return h('button.choice', { type: 'button', disabled: !(b.canApply || b.state === 'FULL'), 'aria-pressed': String(S.batchId === b.id), onclick: () => { if (b.state === 'FULL') { S.batchId = ''; render(); fullPopup(b); } else { S.batchId = b.id; S.joinWaitlist = false; render(); } } },
        h('div.row.between', h('strong', b.name), h('span.badge', { class: cls }, label)),
        h('div.muted', ['Starts: ' + G.fmtDate(b.startDate), b.classDays, b.classTime, [b.mode, b.location].filter(Boolean).join(' · '), b.deadline && 'Apply by ' + G.fmtDate(b.deadline)].filter(Boolean).join(' | ')), b.instructions && h('div.muted', b.instructions));
    }), S.joinWaitlist && S.batchId && h('p.notes', 'You are joining the waiting list. A seat is not reserved.'),
    (course().conditions || (batch() && batch().instructions)) && h('div.notes.pre', course().conditions || ''),
    free && h('div.card', { style: 'margin-top:14px' }, h('h3', cfg.freeInfo.title), h('ul', cfg.freeInfo.items.map(i => h('li', i))),
      h('label.check', h('input#c-conditions', { type: 'checkbox', checked: S.consents.conditions, onchange: e => { S.consents.conditions = e.target.checked; } }), h('span', cfg.freeInfo.checkbox, h('span.req', ' *'))))];
  }
  function stepInfo() {
    const box = h('div');
    const draw = () => {
      S.answers._course = course().name; S.answers._batch = batch().name;
      G.clear(box).append(...fields('info').filter(shown).map(f => F.render(f, S.answers, changed)));
    };
    const changed = f => {
      saveDraft(); F.showError(box, f.id, '');
      if (cfg.fields.some(x => x.condition && x.condition.field === f.id)) { draw(); const el = box.querySelector('#f-' + CSS.escape(f.id)); if (el && el.focus) el.focus(); }
    };
    draw();
    return [h('h2', 'Your details'), box, cfg.registration.draftEnabled && h('label.check', h('input', { type: 'checkbox', checked: S.saveDraft, onchange: e => { S.saveDraft = e.target.checked; S.saveDraft ? saveDraft() : clearDraft(); } }), h('span.muted', 'Save a draft on this device (do not use on a shared phone).'))];
  }
  function uploader(f, list, rules) {
    const previews = h('div.previews'), status = h('div', { 'aria-live': 'polite' }), max = rules.multiple ? rules.maxFiles || 3 : 1;
    const accept = rules.types.map(t => t === 'pdf' ? 'application/pdf' : t === 'png' ? 'image/png' : 'image/jpeg').join(',');
    const picker = h('input', { type: 'file', accept, hidden: true, 'data-upload': f.id, multiple: max > 1, onchange: e => { const files = [...e.target.files]; e.target.value = ''; add(files); } });
    const camInput = h('input', { type: 'file', accept: 'image/*', capture: 'user', hidden: true, onchange: e => { const files = [...e.target.files]; e.target.value = ''; add(files); } });
    const isCam = f.type === 'camera' && rules.camera !== false;
    function draw() {
      G.clear(previews).append(...list.map((item, i) => h('div.preview', item.url && h('img', { src: item.url, alt: 'Preview of ' + f.label }), h('div', item.name), h('span.badge.ok', 'Uploaded'),
        h('div', h('button.btn.small.ghost', { type: 'button', onclick: () => { list.splice(i, 1); draw(); } }, 'Remove')))));
    }
    async function add(files) {
      for (let i = 0; i < files.length; i++) {
        if (max > 1 && list.length >= max) { G.toast('Maximum ' + max + ' files.', 'error'); break; }
        F.showError(root, f.id, '');
        S.busy++;
        G.clear(status).append(h('div.muted', 'Uploading ' + (i + 1) + ' of ' + files.length + '…'), h('div.bar', h('i')));
        try {
          const ready = await G.uploads.prepare(files[i], rules);
          const data = await G.uploads.readDataURL(ready.blob);
          await session();
          const r = await G.api('uploadFile', { uploadToken: S.uploadToken, fieldId: f.id, fileName: ready.name, base64: data });
          const item = { id: r.uploadId, name: r.fileName, url: ready.blob.type.startsWith('image/') ? data : '' };
          if (max === 1) list.length = 0;
          list.push(item); draw();
        } catch (e) {
          if (e.code === 'CHALLENGE_EXPIRED') { resetUploads(); render(); }
          F.showError(root, f.id, e.message); G.toast(e.message, 'error');
        } finally { S.busy--; G.clear(status); }
      }
    }
    draw();
    return h('div.field.upload', { 'data-field': f.id }, h('label', f.label, f.required && h('span.req', ' *')), rules.category && h('div', h('span.badge', rules.category)), f.description && h('div.help', f.description),
      h('div.help', rules.types.join(', ').toUpperCase() + ' · up to ' + rules.maxMB + ' MB' + (max > 1 ? ' · max ' + max + ' files' : '')),
      h('div.row', isCam && h('button.btn.primary.small', { type: 'button', onclick: () => G.camera.supported() ? G.camera.open(b => add([new File([b], 'camera-photo.jpg', { type: 'image/jpeg' })]), () => camInput.click()) : camInput.click() }, 'Open camera'),
        h('button.btn.ghost.small', { type: 'button', onclick: () => picker.click() }, f.type === 'file' ? 'Choose file' : 'Upload from gallery')), picker, camInput, previews, status, h('div.err', { role: 'alert' }));
  }
  function paymentBox() {
    if (S.type !== 'paid') return null;
    const P = cfg.payment, c = course();
    return h('div.card', h('h3', 'Payment information'), c.fee !== '' && h('p', h('strong', 'Course fee: ₹' + c.fee), c.discount ? ' · Discount: ' + c.discount : ''), h('p.pre', c.paymentInstructions || P.instructions), c.installment && h('p', 'Installments: ' + c.installment), P.upiId && h('p', 'UPI ID: ', h('strong', P.upiId)), P.bankDetails && h('p.pre', P.bankDetails),
      P.askReference && h('div.field', h('label', { for: 'pay-ref' }, 'Payment reference number (if already paid)'), h('input#pay-ref', { maxlength: 60, value: S.paymentRef, oninput: e => { S.paymentRef = e.target.value; } })),
      P.askReceipt && uploader({ id: '_payment', label: 'Payment receipt', type: 'file' }, S.receipt, { maxMB: 3, types: ['jpg', 'png', 'pdf'] }),
      h('p.muted', 'Payment is checked manually by the Academy. Uploading a receipt does not verify it.'));
  }
  function stepDocs() {
    const list = fields('docs').filter(shown);
    return [h('h2', 'Photo and documents'), !list.length && h('p', 'No files are needed. Continue to the next step.'), list.map(f => uploader(f, S.files[f.id] || (S.files[f.id] = []), f.fileConfig || { maxMB: 2, types: ['jpg', 'png'] })), paymentBox()];
  }
  function consent(key, text) {
    return h('div.field', { 'data-field': '_' + key }, h('label.check', h('input', { type: 'checkbox', id: 'c-' + key, checked: S.consents[key], onchange: e => { S.consents[key] = e.target.checked; } }), h('span', text, h('span.req', ' *'))), h('div.err', { role: 'alert' }));
  }
  function stepTerms() {
    return [h('h2', 'Terms and conditions'), h('h4', 'Registration conditions'), h('p.pre', cfg.legal.rules), course().conditions && [h('h4', 'Program terms'), h('p.pre', course().conditions)], h('details', h('summary', 'Terms'), h('p.pre', cfg.legal.terms)), h('details', { open: true }, h('summary', 'Privacy information'), h('p.pre', cfg.legal.privacy)),
      h('div.notes', h('strong', cfg.disclaimer.title), h('p.pre', cfg.disclaimer.text)), h('p'), consent('disclaimer', cfg.disclaimer.checkbox), consent('terms', cfg.legal.checkbox)];
  }
  function stepReview() {
    const edit = n => h('button.btn.small.ghost', { type: 'button', onclick: () => go(n) }, 'Edit');
    const dl = pairs => h('dl.facts', pairs.map(p => [h('dt', p[0]), h('dd', p[1] || '—')]));
    const q = h('label', { for: 'ch-answer' }, S.ch ? S.ch.question : 'Loading security question…');
    if (!S.ch) session().then(() => { q.textContent = S.ch.question; }).catch(e => G.toast(e.message, 'error'));
    return [h('h2', 'Review your application'), h('div.review',
      h('h4', 'Program', edit(0)), dl([['Program', card(S.type).title], ['Course', course().name], ['Batch', batch().name + (S.joinWaitlist ? ' (waiting list)' : '')]]),
      h('h4', 'Details', edit(3)), dl(fields('info').filter(f => !F.DISPLAY.includes(f.type) && shown(f)).map(f => { const v = S.answers[f.id]; return [f.label, Array.isArray(v) ? v.join(', ') : v === true ? 'Yes' : v]; })),
      h('h4', 'Files', edit(4)), dl(fields('docs').filter(shown).map(f => [f.label, (S.files[f.id] || []).map(x => x.name).join(', ') || 'Not uploaded']).concat(S.type === 'paid' ? [['Payment reference', S.paymentRef], ['Payment receipt', S.receipt.map(x => x.name).join(', ')]] : []))),
      h('div.notes', h('strong', cfg.disclaimer.title), h('p.pre', cfg.disclaimer.text)),
      h('div.field', { 'data-field': '_challenge', style: 'margin-top:14px' }, q, h('input#ch-answer', { inputmode: 'numeric', autocomplete: 'off', value: S.answer, oninput: e => { S.answer = e.target.value; } }), h('div.err', { role: 'alert' })),
      h('input.hp', { name: 'website', tabindex: -1, autocomplete: 'off', 'aria-hidden': 'true', oninput: e => { S.hp = e.target.value; } })];
  }

  /* ---------- navigation ---------- */
  function validateStep(n) {
    if (n === 0 && !S.type) return 'Select a program.';
    if (n === 1 && !course()) return 'Select a course.';
    if (n === 2) { if (!batch()) return 'Select a batch.'; if (S.type === 'free' && !S.consents.conditions) return 'Please accept the Free Class conditions to continue.'; }
    if (n === 3 || n === 4) {
      let first = '';
      fields(n === 3 ? 'info' : 'docs').filter(f => !F.DISPLAY.includes(f.type) && shown(f)).forEach(f => {
        const msg = n === 3 ? F.check(f, S.answers[f.id]) : (f.required && !(S.files[f.id] || []).length ? f.errorMessage || f.label + ' is required.' : '');
        F.showError(root, f.id, msg); if (msg && !first) first = msg;
      });
      if (n === 4 && S.busy) return 'Please wait for the upload to finish.';
      return first;
    }
    if (n === 5) { let m = ''; ['disclaimer', 'terms'].forEach(k => { const x = S.consents[k] ? '' : 'This box must be ticked.'; F.showError(root, '_' + k, x); if (x) m = 'Please tick both boxes to continue.'; }); return m; }
    return '';
  }
  function go(n) {
    // Never skip past an incomplete earlier step.
    for (let i = 0; i < Math.min(n, 3); i++) if (validateStep(i)) { n = i; break; }
    S.step = n; saveDraft(); render(); scrollTo(0, 0);
  }
  function next() {
    const err = validateStep(S.step);
    if (err) { G.toast(err, 'error'); const bad = root.querySelector('.field.invalid'); if (bad) bad.scrollIntoView({ block: 'center' }); return; }
    go(S.step + 1);
  }
  async function submit(extra) {
    for (const n of [0, 1, 2, 3, 4, 5]) if (n < 3 || n === 5) { const e = validateStep(n); if (e) { go(n); G.toast(e, 'error'); return; } }
    if (!String(S.answer).trim()) { F.showError(root, '_challenge', 'Answer the security question.'); return; }
    await session();
    const answers = {}, uploads = {};
    fields('info').filter(f => !F.DISPLAY.includes(f.type) && shown(f)).forEach(f => { if (S.answers[f.id] !== undefined) answers[f.id] = S.answers[f.id]; });
    fields('docs').filter(shown).forEach(f => { uploads[f.id] = (S.files[f.id] || []).map(x => x.id); });
    try {
      const r = await G.api('submitRegistration', Object.assign({ requestId: S.requestId, courseId: S.courseId, batchId: S.batchId, joinWaitlist: S.joinWaitlist, answers, uploads, consents: S.consents, paymentRef: S.paymentRef, paymentReceipt: S.receipt[0] && S.receipt[0].id, uploadToken: S.uploadToken, challenge: S.ch.challenge, answer: S.answer, website: S.hp }, extra));
      clearDraft(); success(r);
    } catch (e) {
      if (e.code === 'DUPLICATE_WARNING') { if (await G.confirm(e.message, 'Submit anyway')) return submit(Object.assign({}, extra, { confirmDuplicate: true })); return; }
      if (e.code === 'BATCH_FULL') { if (e.data && e.data.canWaitlist) { if (await G.confirm(e.message, 'Join waiting list')) { S.joinWaitlist = true; return submit(extra); } return; } cfg = await G.loadConfig(); S.batchId = ''; go(2); throw e; }
      if (e.code === 'CHALLENGE_EXPIRED') { if (/upload|session expired/i.test(e.message)) { resetUploads(); go(4); } else { await session(true); render(); } throw e; }
      if (e.code === 'CHALLENGE_WRONG') F.showError(root, '_challenge', e.message);
      const field = e.data && e.data.field;
      if (field && byId()[field]) { go(byId()[field].step === 'docs' ? 4 : 3); if (e.code === 'UPLOAD_MISSING') S.files[field] = []; F.showError(root, field, e.message); }
      throw e;
    }
  }
  function success(r) {
    const rc = r.receipt, c = cfg.contact;
    G.clear(root).append(h('div.page.center', h('div.card', h('div.tick', { 'aria-hidden': 'true' }, '✓'), h('img.logo-tile', { src: cfg.brand.logo, alt: cfg.brand.name, style: 'width:100px;margin:0 auto 14px' }),
      h('h2', cfg.success.thankYou), h('p', cfg.success.message), h('p', rc.name), h('div.muted', 'Registration ID'), h('div.big-id#reg-id', rc.registrationId),
      h('dl.facts', { style: 'text-align:left' }, [['Course', rc.courseName], ['Batch', rc.batchName], ['Date', G.fmtDate(rc.createdAt, true)], ['Status', rc.status === 'WAITLISTED' ? 'APPLICATION RECEIVED – WAITING LIST' : 'APPLICATION RECEIVED']].map(x => [h('dt', x[0]), h('dd', x[1])])),
      h('p.notes.pre', cfg.success.nextSteps), h('p.muted', r.emailSent ? 'A confirmation email has been sent. Check your spam folder too.' : 'Please save your Registration ID and receipt now.'), h('p.muted', 'Contact: ' + [c.phone, c.email].filter(Boolean).join(' · ')),
      h('div.row.center', h('button.btn.primary', { onclick: e => G.busy(e.currentTarget, () => G.receipt.download(rc, cfg)) }, 'Download Registration Receipt'), h('button.btn.ghost', { onclick: () => G.receipt.print(rc, cfg) }, 'Print / Save PDF'), h('a.btn.ghost', { href: 'index.html' }, 'Return to Home')))));
    S = null; scrollTo(0, 0);
  }
  const VIEWS = [stepProgram, stepCourse, stepBatch, stepInfo, stepDocs, stepTerms, stepReview];
  function render() {
    const last = S.step === STEPS.length - 1;
    G.clear(root).append(h('div.page', h('div.top', h('img.logo-tile', { src: cfg.brand.logo, alt: '' }), h('a', { href: 'index.html' }, cfg.brand.name), h('a.btn.ghost.small', { href: 'status.html', style: 'margin:0' }, 'Status')),
      h('div.muted', 'Step ' + (S.step + 1) + ' of ' + STEPS.length + ' · ' + STEPS[S.step]), h('div.progress', { role: 'progressbar', 'aria-valuenow': S.step + 1, 'aria-valuemin': 1, 'aria-valuemax': STEPS.length }, h('i', { style: 'width:' + ((S.step + 1) / STEPS.length * 100) + '%' })),
      h('form.card', { novalidate: true, onsubmit: e => { e.preventDefault(); if (last) G.busy(e.target.querySelector('[type=submit]'), () => submit({})); else next(); } }, VIEWS[S.step](),
        h('div.step-actions', S.step > 0 && h('button.btn.ghost', { type: 'button', onclick: () => go(S.step - 1) }, 'Back'), S.step > 1 && h('button.btn.primary', { type: 'submit' }, last ? 'Submit registration' : 'Continue')))));
  }
  async function start() {
    try { cfg = await G.loadConfig(); if (cfg.offline) throw new Error('You are offline. Registration needs an internet connection.'); }
    catch (e) { G.clear(root).append(h('div.page.center', h('h2', 'Registration'), h('p', e.message), h('button.btn.primary', { onclick: () => location.reload() }, 'Try again'))); return; }
    if (!cfg.registration.open) { G.clear(root).append(h('div.page.center', h('div.card', h('h2', 'Registration closed'), h('p', cfg.registration.closedMessage), h('a.btn.primary', { href: 'index.html' }, 'Home')))); return; }
    S = fresh();
    let draft = null;
    try { draft = JSON.parse(localStorage.getItem(DRAFT)); if (draft && Date.now() - draft.at > 7 * 86400000) { clearDraft(); draft = null; } } catch (e) {}
    const t = params.get('type'), c = cfg.courses.find(x => x.id === params.get('course') && x.status === 'Active'), b = cfg.batches.find(x => x.id === params.get('batch'));
    if (typeOpen(t)) { S.type = t; S.step = 1; if (c && c.type === t) { S.courseId = c.id; S.step = 2; if (b && b.courseId === c.id && b.canApply) S.batchId = b.id; } }
    render();
    if (draft && cfg.registration.draftEnabled) G.modal('Continue your draft?', h('p', 'A saved draft was found on this device.'), [['Delete draft', 'ghost', clearDraft], ['Continue draft', 'primary', () => {
      S.answers = draft.answers || {}; S.saveDraft = true; if (typeOpen(draft.type)) S.type = draft.type;
      if (cfg.courses.some(x => x.id === draft.courseId && x.type === S.type && x.status === 'Active')) S.courseId = draft.courseId;
      if (cfg.batches.some(x => x.id === draft.batchId && x.courseId === S.courseId && x.canApply)) S.batchId = draft.batchId;
      go(S.batchId ? 2 : S.courseId ? 2 : S.type ? 1 : 0);
    }]]);
  }
  addEventListener('beforeunload', e => { if (S && S.step >= 3) { e.preventDefault(); e.returnValue = ''; } });
  start();
})();
