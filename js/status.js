/* Safe status lookup: needs the Registration ID plus mobile/email, or the code inside the receipt QR. */
(function () {
  const G = window.GDTA, h = G.h, root = G.$('#app'), q = new URLSearchParams(location.search);
  async function start() {
    let cfg;
    try { cfg = await G.loadConfig(); } catch (e) { G.clear(root).append(h('div.page.center', h('p', e.message), h('button.btn.primary', { onclick: () => location.reload() }, 'Try again'))); return; }
    const result = h('div', { 'aria-live': 'polite' });
    const id = h('input#s-id', { placeholder: 'GDTA-2026-00001', value: q.get('id') || '', autocapitalize: 'characters', required: true });
    const proof = h('input#s-proof', { placeholder: 'Registered mobile number or email', required: true });
    const lookup = async payload => {
      G.clear(result);
      const r = await G.api('checkRegistrationStatus', payload);
      const cls = { APPROVED: 'ok', REJECTED: 'bad', WAITLISTED: 'warn', PENDING: '' }[r.status];
      result.append(h('div.card', { style: 'margin-top:16px' }, h('div.row.between', h('h3', r.registrationId), h('span.badge', { class: cls }, G.statusLabel(r.status))),
        h('dl.facts', [['Applicant', r.applicant], ['Course', r.courseName], ['Batch', r.batchName], ['Submitted', G.fmtDate(r.submittedOn)], ['Verification', r.verification], r.paymentStatus && ['Payment', r.paymentStatus], ['Last updated', G.fmtDate(r.updatedAt, true)]].filter(Boolean).map(x => [h('dt', x[0]), h('dd', x[1])])),
        h('p.notes', r.admitted ? 'Your student record has been created. The Academy will share class details.' : cfg.disclaimer.text.split('\n').slice(-1)[0])));
    };
    G.clear(root).append(h('div.page', h('div.top', h('img.logo-tile', { src: cfg.brand.logo, alt: '' }), h('a', { href: 'index.html' }, cfg.brand.name), h('a.btn.ghost.small', { href: 'index.html', style: 'margin:0' }, 'Home')),
      h('form.card', { onsubmit: e => { e.preventDefault(); G.busy(e.target.querySelector('[type=submit]'), () => lookup({ registrationId: id.value, proof: proof.value })); } },
        h('h2', 'Check application status'), h('div.field', h('label', { for: 's-id' }, 'Registration ID'), id), h('div.field', h('label', { for: 's-proof' }, 'Mobile number or email'), proof), h('button.btn.primary.block', { type: 'submit' }, 'Check status')), result));
    if (q.get('id') && q.get('v')) lookup({ registrationId: q.get('id'), code: q.get('v') }).catch(e => G.toast(e.message, 'error'));
  }
  start();
})();
