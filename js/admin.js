/* Admin shell: sign-in, navigation and a small schema-driven form engine. Permissions are enforced by the server; hiding menus here is only convenience. */
(function () {
  'use strict';
  const G = window.GDTA, h = G.h, root = G.$('#app');
  const A = G.admin = { views: [], user: null, meta: null, catalog: null };
  const KEY = 'gdta_admin';
  A.can = p => A.user && [].concat(p).some(x => A.user.permissions.includes(x));
  A.isSuper = () => A.user && A.user.role === 'SUPER_ADMIN';
  A.api = async function (action, payload) {
    try { return await G.api(action, payload, sessionStorage.getItem(KEY)); }
    catch (e) { if (e.code === 'UNAUTHORIZED') { signOutLocal(); } throw e; }
  };
  /* Run a write action, show its message, then refresh. */
  A.act = async function (action, payload, after) { const r = await A.api(action, payload); G.toast(r.message || 'Done', 'success'); if (after) await after(r); return r; };
  A.view = (id, label, perm, render) => A.views.push({ id, label, perm, render });
  A.loadCatalog = async () => (A.catalog = await A.api('getCatalog'));
  A.button = (label, fn, cls) => h('button.btn.small', { type: 'button', class: cls || 'ghost', onclick: e => G.busy(e.currentTarget, () => fn(e)) }, label);
  A.select = (options, value, onchange, blank, attrs) => h('select', Object.assign({ onchange: e => onchange && onchange(e.target.value), value: value || '' }, attrs), blank !== undefined && h('option', { value: '' }, blank), options.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return h('option', { value: v }, l); }));
  A.table = (headers, rows, empty) => rows.length ? h('div.table-wrap', h('table.table', h('thead', h('tr', headers.map(x => h('th', x)))), h('tbody', rows.map(r => h('tr', r.map((c, i) => h('td', { 'data-label': typeof headers[i] === 'string' ? headers[i] : '' }, c))))))) : h('p.muted', empty || 'Nothing here yet.');
  A.head = (title, ...tools) => h('div.row.between.view-head', h('h2', title), h('div.row', tools));
  A.csv = function (name, headers, rows) {
    // Cells starting with = + - @ are prefixed so spreadsheet programs do not execute them.
    const q = v => { let s = String(v === undefined || v === null ? '' : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    A.saveFile(name, '﻿' + [headers, ...rows].map(r => r.map(q).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
  };
  A.saveFile = function (name, content, type) {
    const url = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type }));
    const a = h('a', { download: name }); a.href = url; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  };
  A.printTable = function (title, headers, rows) {
    let area = G.$('#print-area'); if (area) area.remove();
    area = h('div#print-area', h('div.report', h('h2', (A.brand || 'GD TECH ACADEMY') + ' – ' + title), h('p', 'Generated ' + G.fmtDate(new Date(), true) + ' · ' + rows.length + ' row(s)'), h('table.table', h('thead', h('tr', headers.map(x => h('th', x)))), h('tbody', rows.map(r => h('tr', r.map(c => h('td', c))))))));
    document.body.append(area); window.print();
  };

  /* ---------- form engine ----------
     spec: [{k, label, t, options, help, spec, title}] ; edits obj in place. */
  let uid = 0;
  A.form = function (spec, obj) { return h('div.form-grid', spec.map(s => control(s, obj))); };
  function control(s, obj) {
    const id = 'af' + (++uid), t = s.t || 'text', set = v => { obj[s.k] = v; if (s.onchange) s.onchange(v); };
    const v = obj[s.k] === undefined || obj[s.k] === null ? '' : obj[s.k];
    const wrap = (node, wide) => h('div.field', { class: wide ? 'wide' : '', 'data-key': s.k }, h('label', { for: id }, s.label), node, s.help && h('div.help', s.help));
    if (t === 'bool') { obj[s.k] = v === true || v === 'true' || v === 'TRUE'; return h('div.field', { 'data-key': s.k }, h('label.check', h('input', { type: 'checkbox', id, checked: obj[s.k], onchange: e => set(e.target.checked) }), h('span', s.label)), s.help && h('div.help', s.help)); }
    if (t === 'select') { if (v === '' && s.options.length && !s.blank) obj[s.k] = [].concat(s.options[0])[0]; return wrap(A.select(s.options, obj[s.k], set, s.blank, { id })); }
    if (t === 'textarea') return wrap(h('textarea', { id, rows: s.rows || 3, value: v, oninput: e => set(e.target.value) }), true);
    if (t === 'lines') return wrap(h('textarea', { id, rows: 6, value: [].concat(v || []).join('\n'), oninput: e => set(e.target.value.split('\n').map(x => x.trim()).filter(Boolean)) }), true);
    if (t === 'color') {
      const text = h('input', { id, value: v, placeholder: s.optional ? 'default' : '#000000', oninput: e => { set(e.target.value.trim()); if (/^#[0-9a-f]{6}$/i.test(e.target.value)) pick.value = e.target.value; } });
      const pick = h('input', { type: 'color', 'aria-label': s.label + ' picker', value: /^#[0-9a-f]{6}$/i.test(v) ? v : '#000000', oninput: e => { text.value = e.target.value; set(e.target.value); } });
      return wrap(h('div.color-row', pick, text));
    }
    if (t === 'image') {
      const text = h('input', { id, value: v, placeholder: 'Image address', oninput: e => { set(e.target.value.trim()); img.src = e.target.value.trim() || 'assets/logo.png'; img.hidden = !e.target.value; } });
      const img = h('img.thumb', { src: v || 'assets/logo.png', alt: '', hidden: !v });
      const file = h('input', { type: 'file', accept: 'image/png,image/jpeg', hidden: true, onchange: async e => {
        const f = e.target.files[0]; if (!f) return;
        try {
          if (f.size > 3 * 1048576) throw new Error('Choose an image under 3 MB.');
          const data = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); });
          G.toast('Uploading image…');
          const r = await A.act('uploadAsset', { fileName: f.name, base64: data });
          text.value = r.url; set(r.url); img.src = r.url; img.hidden = false;
        } catch (x) { G.toast(x.message, 'error'); }
      } });
      return wrap(h('div', text, h('div.row', h('button.btn.small.ghost', { type: 'button', onclick: () => file.click() }, 'Upload image'), img, file)), true);
    }
    if (t === 'list') {
      const list = obj[s.k] = Array.isArray(obj[s.k]) ? obj[s.k] : [];
      const box = h('div');
      const draw = () => G.clear(box).append(...list.map((item, i) => h('div.list-item', h('div.row.between', h('strong', s.title ? s.title(item) : '#' + (i + 1)), h('div.row',
        h('button.icon-btn', { type: 'button', 'aria-label': 'Move up', disabled: i === 0, onclick: () => { list.splice(i - 1, 0, list.splice(i, 1)[0]); renum(); draw(); } }, '↑'),
        h('button.icon-btn', { type: 'button', 'aria-label': 'Move down', disabled: i === list.length - 1, onclick: () => { list.splice(i + 1, 0, list.splice(i, 1)[0]); renum(); draw(); } }, '↓'),
        !s.fixed && h('button.icon-btn', { type: 'button', 'aria-label': 'Remove', onclick: () => { list.splice(i, 1); draw(); } }, '✕'))), A.form(s.spec, item))));
      const renum = () => { if (s.ordered) list.forEach((x, i) => { x.order = i + 1; }); };
      if (s.ordered) list.sort((a, b) => a.order - b.order);
      draw();
      return h('div.field.wide', { 'data-key': s.k }, h('label', s.label), box, !s.fixed && h('button.btn.small.ghost', { type: 'button', onclick: () => { list.push({}); draw(); } }, '+ Add'));
    }
    return wrap(h('input', { id, type: t, value: t === 'date' ? String(v).slice(0, 10) : v, min: t === 'number' ? 0 : null, oninput: e => set(e.target.value) }));
  }
  /* Edit dialog for one record. */
  A.editor = function (title, spec, record, save) {
    const copy = JSON.parse(JSON.stringify(record || {}));
    G.modal(title, A.form(spec, copy), [['Cancel', 'ghost'], ['Save', 'primary', async () => { await save(copy); }]], { wide: true });
  };

  /* ---------- shell ---------- */
  function signOutLocal() { sessionStorage.removeItem(KEY); A.user = null; document.querySelectorAll('.modal-back').forEach(x => x.remove()); showLogin(); }
  let token = 0;
  async function show() {
    if (!A.user) return;
    const allowed = A.views.filter(v => !v.perm || A.can(v.perm));
    const v = allowed.find(x => '#' + x.id === location.hash) || allowed[0];
    document.querySelectorAll('.side a').forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + v.id));
    const side = G.$('.side'); if (side) side.classList.remove('open');
    const main = G.$('#view'), mine = ++token, holder = h('div');
    G.clear(main).append(h('div.spinner'));
    try { await v.render(holder); if (mine === token) G.clear(main).append(holder); }
    catch (e) { if (mine === token && A.user) G.clear(main).append(h('div.card', h('p', e.message), A.button('Retry', show))); }
  }
  A.refresh = show;
  function shell() {
    const side = h('nav.side', A.views.filter(v => !v.perm || A.can(v.perm)).map(v => h('a', { href: '#' + v.id }, v.label)));
    G.clear(root).append(h('header.admin-top', h('button.icon-btn.menu-btn', { 'aria-label': 'Menu', onclick: () => side.classList.toggle('open') }, '☰'), h('img.logo-tile', { src: 'assets/logo.png', alt: '' }), h('strong', 'Admin Dashboard'),
      h('span.muted.who', A.user.email + ' · ' + A.user.role.replace('_', ' ')), h('a.btn.small.ghost', { href: 'index.html', target: '_blank', rel: 'noopener' }, 'View site'), A.button('Logout', async () => { try { await A.api('adminLogout'); } finally { signOutLocal(); } })),
      h('div.admin-body', side, h('main#view')));
    show();
  }
  function signedIn(r) { if (r.token) sessionStorage.setItem(KEY, r.token); A.user = r.user; A.meta = r.meta; shell(); }
  async function showLogin() {
    let auth = {};
    const email = h('input#l-email', { type: 'email', autocomplete: 'email', required: true }), code = h('input#l-code', { inputmode: 'numeric', maxlength: 6, autocomplete: 'one-time-code' });
    const codeBox = h('div.field', { hidden: true }, h('label', { for: 'l-code' }, '6-digit code from your email'), code);
    const submit = h('button.btn.primary.block', { type: 'submit' }, 'Email me a sign-in code'), gbox = h('div.center', { style: 'margin-top:14px' });
    G.clear(root).append(h('div.login', h('div.card', h('img.logo-tile', { src: 'assets/logo.png', alt: 'GD Tech Academy', style: 'width:110px;margin:0 auto 14px' }), h('h2.center', 'Admin sign in'),
      h('form', { onsubmit: e => { e.preventDefault(); G.busy(submit, async () => {
        if (codeBox.hidden) { const r = await G.api('requestOtp', { email: email.value }); G.toast(r.message, 'success'); codeBox.hidden = false; submit.textContent = 'Verify and sign in'; code.focus(); }
        else signedIn(await G.api('verifyOtp', { email: email.value, code: code.value }));
      }); } }, h('div.field', h('label', { for: 'l-email' }, 'Authorised email'), email), codeBox, submit), gbox,
      h('p.center', h('button.btn.small.ghost', { type: 'button', onclick: () => requestAccess().catch(e => G.toast(e.message, 'error')) }, 'Request access')), h('p.center', h('a', { href: 'index.html' }, 'Back to website')))));
    try { auth = await G.api('getAuthConfig'); } catch (e) { G.toast(e.message, 'error'); }
    if (auth.googleClientId) {
      const s = h('script', { src: 'https://accounts.google.com/gsi/client', async: true });
      s.onload = () => { window.google.accounts.id.initialize({ client_id: auth.googleClientId, callback: async res => { try { signedIn(await G.api('googleLogin', { idToken: res.credential })); } catch (e) { G.toast(e.message, 'error'); } } }); window.google.accounts.id.renderButton(gbox, { theme: 'filled_blue', size: 'large' }); };
      document.head.append(s);
    }
  }
  async function requestAccess() {
    const ch = await G.api('getChallenge'), d = {};
    A.editor('Request dashboard access', [{ k: 'name', label: 'Your name' }, { k: 'email', label: 'Email', t: 'email' }, { k: 'answer', label: ch.question }], d, async x => { const r = await G.api('requestAccess', Object.assign({ challenge: ch.challenge }, x)); G.toast(r.message, 'success'); });
  }
  addEventListener('hashchange', show);
  addEventListener('DOMContentLoaded', async () => {
    G.loadConfig().then(c => { A.brand = c.brand.name; }).catch(() => {});
    if (sessionStorage.getItem(KEY)) { try { signedIn(await A.api('authenticateAdmin')); return; } catch (e) { sessionStorage.removeItem(KEY); } }
    showLogin();
  });
})();
