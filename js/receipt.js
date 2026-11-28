/* Printable receipt with QR code, plus a downloadable image for browsers that cannot print. */
(function () {
  const G = window.GDTA, h = G.h;
  const base = cfg => (cfg && cfg.siteUrl) || new URL('.', location.href).href;
  const link = (r, cfg) => base(cfg) + 'status.html?id=' + encodeURIComponent(r.registrationId) + '&v=' + encodeURIComponent(r.verifyCode);
  function qr(text) { const q = window.qrcode(0, 'M'); q.addData(text); q.make(); return q; }
  const rows = r => [['Registration ID', r.registrationId], ['Applicant name', r.name], ['Course', r.courseName], ['Batch', r.batchName], ['Program', r.type === 'paid' ? 'Paid class' : 'Free class'], ['Registration date', G.fmtDate(r.createdAt, true)], ['Status', r.status === 'PENDING' ? 'APPLICATION RECEIVED' : r.status]].concat(r.type === 'paid' ? [['Payment status', r.paymentStatus]] : []);
  function element(r, cfg) {
    return h('div.receipt', h('div.receipt-head', h('img', { src: cfg.brand.logo, alt: '' }), h('div', h('h2', cfg.brand.name), h('div', cfg.brand.tagline), h('strong', 'Registration Receipt'))),
      h('table', rows(r).map(x => h('tr', h('th', x[0]), h('td', x[1])))),
      h('div.receipt-qr', h('img', { src: qr(link(r, cfg)).createDataURL(4, 8), alt: 'QR code to check application status' }), h('small', 'Scan to check the current status')),
      h('p.pre', cfg.disclaimer.text), h('small', [cfg.contact.email, cfg.contact.phone, cfg.contact.address].filter(Boolean).join(' · ')));
  }
  function print(r, cfg) {
    let area = G.$('#print-area'); if (area) area.remove();
    area = h('div#print-area', element(r, cfg)); document.body.append(area);
    const imgs = [...area.querySelectorAll('img')];
    Promise.all(imgs.map(i => i.decode().catch(() => {}))).then(() => window.print());
  }
  async function download(r, cfg) {
    const c = document.createElement('canvas'), x = c.getContext('2d'), W = c.width = 900; c.height = 1500;
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, 1500); x.fillStyle = '#06122b'; x.textAlign = 'center';
    const logo = new Image(); logo.crossOrigin = 'anonymous';
    await new Promise(ok => { logo.onload = logo.onerror = ok; logo.src = cfg.brand.logo; });
    if (logo.naturalWidth) x.drawImage(logo, W / 2 - 90, 20, 180, 180);
    x.font = 'bold 42px sans-serif'; x.fillText(cfg.brand.name, W / 2, 245); x.font = '24px sans-serif'; x.fillText('Registration Receipt', W / 2, 285);
    let y = 345;
    const wrap = (text, left, max, lh) => { String(text).split('\n').forEach(par => { let line = ''; par.split(' ').forEach(w => { if (line && x.measureText(line + ' ' + w).width > max) { x.fillText(line, left, y); y += lh; line = w; } else line = line ? line + ' ' + w : w; }); x.fillText(line, left, y); y += lh; }); };
    x.textAlign = 'left';
    rows(r).forEach(([k, v]) => { x.font = '24px sans-serif'; x.fillStyle = '#55617d'; x.fillText(k, 60, y); x.font = 'bold 26px sans-serif'; x.fillStyle = '#06122b'; wrap(v, 340, 500, 34); y += 16; });
    const q = qr(link(r, cfg)), n = q.getModuleCount(), s = Math.floor(240 / n), left = Math.round((W - n * s) / 2); y += 10;
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (q.isDark(a, b)) x.fillRect(left + b * s, y + a * s, s, s);
    y += n * s + 50; x.font = '21px sans-serif'; wrap(cfg.disclaimer.text, 60, 780, 30);
    const out = document.createElement('canvas'); out.width = W; out.height = Math.min(1500, y + 30); out.getContext('2d').drawImage(c, 0, 0);
    const a = h('a', { download: r.registrationId + '-receipt.png' }); a.href = out.toDataURL('image/png'); document.body.append(a); a.click(); a.remove();
  }
  G.receipt = { element, print, download, link };
})();
