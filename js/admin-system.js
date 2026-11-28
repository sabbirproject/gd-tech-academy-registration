/* Staff and roles, settings, email templates, activity history and backups. */
(function () {
  const G = window.GDTA, h = G.h, A = G.admin;
  const T = (k, label, t, extra) => Object.assign({ k, label, t }, extra);

  A.view('staff', 'Staff & roles', ['manage_staff', 'manage_admins'], async el => {
    const d = await A.api('getAdmins'), perms = A.meta.permissions;
    const roles = A.meta.roles.map(r => [r.id, r.name]).filter(r => A.isSuper() || r[0] !== 'SUPER_ADMIN');
    const act = (p) => A.act('manageAdmins', p, A.refresh);
    const boxes = (selected, locked) => { const set = new Set(selected); return [set, h('div.perm-grid', perms.map(([id, label]) => h('label.check', h('input', { type: 'checkbox', checked: set.has(id), disabled: locked, onchange: e => e.target.checked ? set.add(id) : set.delete(id) }), h('span', label))))]; };
    const overrides = a => {
      const [extra, e] = boxes(a.extraPerms), [denied, n] = boxes(a.deniedPerms);
      G.modal('Permissions for ' + a.email, [h('p.muted', 'These are added to or removed from the role defaults.'), h('h4', 'Extra permissions'), e, h('h4', 'Blocked permissions'), n], [['Cancel', 'ghost'], ['Save', 'primary', () => act({ op: 'update', id: a.id, extraPerms: [...extra], deniedPerms: [...denied] })]], { wide: true });
    };
    el.append(A.head('Staff and roles', A.button('+ Add / invite', () => A.editor('Add account', [T('email', 'Google / sign-in email', 'email'), T('name', 'Name'), T('role', 'Role', 'select', { options: roles }), T('invite', 'Send invitation email', 'bool')], { role: 'STAFF', invite: true }, x => act(Object.assign({ op: 'add' }, x))), 'primary')),
      A.table(['Name', 'Email', 'Role', 'Status', 'Last sign-in', 'Actions'], d.admins.map(a => {
        const self = a.id === A.user.id, locked = self || (a.role === 'SUPER_ADMIN' && !A.isSuper());
        return [a.name, a.email, a.role.replace('_', ' '), h('span.badge', { class: a.status === 'Active' ? 'ok' : a.status === 'Pending' ? 'warn' : 'bad' }, a.status), a.lastLogin ? G.fmtDate(a.lastLogin, true) : 'Never',
          locked ? h('span.muted', self ? 'Your account' : '—') : h('div.row', a.status === 'Pending' && A.button('Approve', () => A.editor('Approve ' + a.email, [T('role', 'Role', 'select', { options: roles })], { role: 'STAFF' }, x => act({ op: 'update', id: a.id, role: x.role, status: 'Active' })), 'primary'), a.status === 'Pending' && A.button('Reject', () => act({ op: 'reject', id: a.id }), 'danger'),
            A.button('Edit', () => A.editor('Edit ' + a.email, [T('name', 'Name'), T('role', 'Role', 'select', { options: roles }), T('status', 'Status', 'select', { options: ['Active', 'Disabled', 'Suspended', 'Pending'] })], a, x => act({ op: 'update', id: a.id, name: x.name, role: x.role, status: x.status }))), A.button('Permissions', () => overrides(a)), A.button('Sign out everywhere', () => act({ op: 'reset', id: a.id })), A.button('Remove', async () => { if (await G.confirm('Remove access for ' + a.email + '?')) await act({ op: 'remove', id: a.id }); }, 'danger'))];
      })));
    const matrix = {}; Object.keys(d.matrix).forEach(r => { matrix[r] = new Set(d.matrix[r]); });
    const ids = Object.keys(matrix);
    el.append(h('div.card', h('h3', 'Permission matrix'), h('p.muted', A.isSuper() ? 'Tick permissions for each role, then save that role.' : 'Only a Super Admin can change this.'),
      h('div.table-wrap.matrix', h('table.table', h('thead', h('tr', h('th', 'Permission'), ids.map(r => h('th', r.replace('_', ' '))))), h('tbody', perms.map(([p, label]) => h('tr', h('td', label), ids.map(r => h('td', h('input', { type: 'checkbox', 'aria-label': label + ' for ' + r, checked: matrix[r].has(p), disabled: !A.isSuper() || r === 'SUPER_ADMIN', onchange: e => e.target.checked ? matrix[r].add(p) : matrix[r].delete(p) })))))))),
      A.isSuper() && h('div.row', ids.filter(r => r !== 'SUPER_ADMIN').map(r => A.button('Save ' + r.replace('_', ' '), () => A.act('manageRoles', { role: r, permissions: [...matrix[r]] }, A.refresh))))));
  });

  A.view('settings', 'Settings', 'manage_settings', async el => {
    const d = await A.api('getSystemSettings'), email = d.email, system = d.system, folders = d.folders;
    let key = 'received';
    const tbox = h('div');
    const draw = () => G.clear(tbox).append(A.form([T('subject', 'Subject'), T('body', 'Body', 'textarea', { rows: 10, help: 'Placeholders: {{name}} {{registrationId}} {{course}} {{batch}} {{date}} {{status}} {{summary}} {{disclaimer}} {{message}} {{startDate}} {{classDays}} {{classTime}} {{location}} {{studentId}} {{dashboardLink}}' })], email.templates[key]));
    draw();
    el.append(A.head('System settings'),
      h('div.card', h('h3', 'Email'), h('p.muted', 'Remaining quota today: ' + d.emailQuota), A.form([T('adminEmail', 'Admin notification email(s), comma separated'), T('senderName', 'Sender name'), T('sendApplicant', 'Email the applicant on registration', 'bool'), T('sendAdmin', 'Email the admin on registration', 'bool')], email),
        h('h4', 'Email templates'), A.select(Object.entries(email.templates).map(([k, v]) => [k, v.label]), key, v => { key = v; draw(); }, undefined, { 'aria-label': 'Template' }), h('p'), tbox, A.button('Save email settings', () => A.act('updateSystemSettings', { email }), 'primary')),
      h('div.card', h('h3', 'Website, sign-in and data'), A.form([T('siteUrl', 'Public website address', 'text', { help: 'Example: https://yourname.github.io/gd-tech-academy-registration/ (used in emails and QR codes)' }), T('googleClientId', 'Google Sign-In client ID (optional)'), T('sessionHours', 'Admin session length (hours, max 6)', 'number'), T('globalSubmitPerMinute', 'Maximum submissions per minute (spam limit)', 'number'), T('retentionMonths', 'Data retention (months)', 'number', { help: 'Used only when you run retention below.' })], system),
        A.button('Save settings', () => A.act('updateSystemSettings', { system }), 'primary')),
      h('div.card', h('h3', 'Drive folder IDs'), A.form(Object.keys(folders).map(k => T(k, k)), folders), A.button('Save folders', () => A.act('updateSystemSettings', { folders }))),
      h('div.card', h('h3', 'Backup and retention'), h('p.muted', 'A backup copies the whole database to Drive → System Backups and downloads the website configuration. Uploaded files stay in their Drive folders.'),
        h('div.row', A.button('Create backup', () => A.act('backupSystem', {}, r => A.saveFile('gdta-config-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(r.config, null, 2), 'application/json')), 'primary'),
          A.button('Apply data retention', async () => { const p = await A.api('applyRetention', { preview: true }); if (!p.count) return G.toast(p.message, 'success'); if (await G.confirm(p.message + ' Anonymise rejected/archived ones now? This cannot be undone.')) await A.act('applyRetention', {}); }, 'danger'))));
  });

  const f = { search: '', from: '', to: '', page: 1 };
  A.view('audit', 'Activity history', 'view_audit', async el => {
    const list = h('div');
    const load = async () => {
      const r = await A.api('getAuditLogs', f);
      G.clear(list).append(h('p.muted', r.total + ' entries'), A.table(['When', 'Who', 'Role', 'Action', 'Target', 'Details'], r.logs.map(l => [G.fmtDate(l.createdAt, true), l.actor, l.role, l.action, l.target, l.details])),
        h('div.row.center', r.page > 1 && A.button('Newer', () => { f.page--; return load(); }), r.page * r.pageSize < r.total && A.button('Older', () => { f.page++; return load(); })));
    };
    el.append(A.head('Activity history'), h('form.card.filters', { onsubmit: e => { e.preventDefault(); f.page = 1; load().catch(x => G.toast(x.message, 'error')); } }, h('input', { type: 'search', placeholder: 'Search person, action or ID', 'aria-label': 'Search history', value: f.search, oninput: e => { f.search = e.target.value; } }), h('input', { type: 'date', 'aria-label': 'From', value: f.from, onchange: e => { f.from = e.target.value; } }), h('input', { type: 'date', 'aria-label': 'To', value: f.to, onchange: e => { f.to = e.target.value; } }), h('button.btn.small.primary', { type: 'submit' }, 'Search')), list);
    await load();
  });
})();
