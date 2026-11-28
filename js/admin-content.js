/* Courses, batches, website customizer, notices, FAQ and theme. */
(function () {
  const G = window.GDTA, h = G.h, A = G.admin;
  const badge = s => h('span.badge', { class: s === 'Active' || s === 'Open' ? 'ok' : s === 'Archived' || s === 'Closed' ? 'bad' : 'muted' }, s);
  const T = (k, label, t, extra) => Object.assign({ k, label, t }, extra);

  A.view('courses', 'Courses', 'manage_courses', async el => {
    await A.loadCatalog();
    const spec = [T('type', 'Program type', 'select', { options: [['free', 'Free class'], ['paid', 'Paid course']] }), T('name', 'Course name'), T('status', 'Status', 'select', { options: ['Active', 'Closed', 'Coming Soon', 'Hidden', 'Archived'] }), T('badge', 'Badge'), T('order', 'Display order', 'number'), T('highlight', 'Highlight', 'bool'), T('description', 'Description', 'textarea'), T('duration', 'Duration'), T('fee', 'Fee (₹)', 'number'), T('discount', 'Discount'), T('installment', 'Installment option'), T('eligibility', 'Eligibility', 'textarea'), T('syllabus', 'Syllabus', 'textarea', { rows: 5 }), T('certificate', 'Certificate details'), T('conditions', 'Registration conditions', 'textarea'), T('documents', 'Required documents (information)', 'textarea'), T('instructions', 'Important instructions', 'textarea'), T('paymentInstructions', 'Payment instructions', 'textarea'), T('paymentDeadline', 'Payment deadline', 'date'), T('image', 'Course image', 'image')];
    const save = c => A.act(c.id ? 'updateCourse' : 'createCourse', { course: c }, A.refresh);
    const list = A.catalog.courses;
    const swap = async (i, j) => { const a = list[i], b = list[j]; await A.api('updateCourse', { course: Object.assign({}, a, { order: j + 1 }) }); await A.act('updateCourse', { course: Object.assign({}, b, { order: i + 1 }) }, A.refresh); };
    el.append(A.head('Courses', A.button('+ New course', () => A.editor('New course', spec, { type: 'free', status: 'Active', order: list.length + 1 }, save), 'primary')),
      A.table(['Order', 'Name', 'Type', 'Fee', 'Status', 'Actions'], list.map((c, i) => [h('div.row', A.button('↑', () => swap(i, i - 1), i ? 'ghost' : 'ghost hidden'), A.button('↓', () => swap(i, i + 1), i < list.length - 1 ? 'ghost' : 'ghost hidden')), c.name, c.type, c.type === 'paid' && c.fee !== '' ? '₹' + c.fee : '—', badge(c.status),
        h('div.row', A.button('Edit', () => A.editor('Edit course', spec, c, save)), A.button('Duplicate', () => save(Object.assign({}, c, { id: '', name: c.name + ' (copy)', status: 'Hidden' }))), A.button('Archive', () => A.act('deleteCourse', { id: c.id }, A.refresh)), A.button('Delete', async () => { if (await G.confirm('Delete this course? If it has batches or applications it is archived instead.')) await A.act('deleteCourse', { id: c.id, permanent: true }, A.refresh); }, 'danger'))])));
  });

  A.view('batches', 'Batches & seats', 'manage_batches', async el => {
    await A.loadCatalog();
    const courses = A.catalog.courses.map(c => [c.id, c.name + ' (' + c.type + ')']);
    const spec = [T('name', 'Batch name'), T('courseId', 'Course', 'select', { options: courses }), T('status', 'Batch status', 'select', { options: ['Open', 'Closed', 'Full', 'Coming Soon', 'Disabled', 'Archived'] }), T('totalSeats', 'Total seats (0 = unlimited)', 'number'), T('fullBehavior', 'When full', 'select', { options: [['waitlist', 'Allow waiting list'], ['block', 'Block new registrations']] }), T('startDate', 'Start date', 'date'), T('endDate', 'End date', 'date'), T('deadline', 'Registration deadline', 'date'), T('classDays', 'Class days'), T('classTime', 'Class time'), T('mode', 'Online / Offline', 'select', { options: ['Offline', 'Online', 'Hybrid'] }), T('location', 'Location'), T('instructor', 'Instructor'), T('instructions', 'Instructions', 'textarea'), T('highlight', 'Highlight this batch', 'bool'), T('order', 'Display order', 'number')];
    const save = b => A.act(b.id ? 'updateBatch' : 'createBatch', { batch: b }, A.refresh);
    const name = id => (A.catalog.courses.find(c => c.id === id) || {}).name || '—';
    el.append(A.head('Batches and seats', A.button('+ New batch', () => { if (!courses.length) throw new Error('Create a course first.'); A.editor('New batch', spec, { status: 'Open', totalSeats: 10, fullBehavior: 'waitlist', mode: 'Offline', order: A.catalog.batches.length + 1 }, save); }, 'primary')),
      A.table(['Batch', 'Course', 'Seats (taken / total)', 'Available', 'Waitlist', 'Status', 'Actions'], A.catalog.batches.map(b => [b.name, name(b.courseId), b.taken + ' / ' + (b.totalSeats || '∞'), b.availableSeats === null ? '∞' : b.availableSeats, b.waitlisted, h('div.row', badge(b.status), b.state === 'FULL' && h('span.badge.bad', 'Full')),
        h('div.row', A.button('Edit', () => A.editor('Edit batch', spec, b, save)), A.button(b.status === 'Open' ? 'Close registration' : 'Open registration', () => save(Object.assign({}, b, { status: b.status === 'Open' ? 'Closed' : 'Open' }))), A.button('Mark full', () => save(Object.assign({}, b, { status: 'Full' }))), A.button('Archive', () => A.act('deleteBatch', { id: b.id }, A.refresh)), A.button('Delete', async () => { if (await G.confirm('Delete this batch? A batch with applications is archived instead.')) await A.act('deleteBatch', { id: b.id, permanent: true }, A.refresh); }, 'danger'))])));
  });

  /* ---------- website customizer ---------- */
  const show = T('show', 'Show', 'bool');
  const linkList = (k, label) => T(k, label, 'list', { spec: [T('label', 'Label'), T('link', 'Link')], title: x => x.label || 'Link' });
  const SECTIONS = {
    brand: ['Brand and logo', [T('name', 'Academy name'), T('meaning', 'Brand meaning'), T('owner', 'Owner'), T('tagline', 'Tagline'), T('logo', 'Logo', 'image')]],
    header: ['Header and menu', [show, T('sticky', 'Sticky header', 'bool'), T('height', 'Height (px)', 'number'), T('background', 'Background', 'color', { optional: true }), T('textColor', 'Text colour', 'color', { optional: true }), T('buttonText', 'Button text'), T('buttonLink', 'Button link'), linkList('nav', 'Navigation menu')]],
    intro: ['Intro animation', [T('enabled', 'Show intro', 'bool'), T('sound', 'Offer sound on/off button', 'bool'), T('title', 'Intro text'), T('tagline', 'Tagline'), T('duration', 'Duration (seconds, 1.5–8)', 'number'), T('background', 'Phone background', 'image'), T('backgroundDesktop', 'Desktop background', 'image')]],
    hero: ['Hero section', [show, T('showLogo', 'Show logo', 'bool'), T('animation', 'Animation', 'bool'), T('title', 'Title'), T('subtitle', 'Subtitle'), T('description', 'Description', 'textarea'), T('height', 'Height (% of screen, 50–100)', 'number'), T('primaryText', 'Register button'), T('secondaryText', 'Explore button'), T('helpText', 'Help button'), T('background', 'Desktop wallpaper', 'image'), T('backgroundMobile', 'Phone wallpaper', 'image')]],
    cards: ['Free / Paid cards', null, [T('title', 'Card title'), show, T('registrationOpen', 'Registration open', 'bool'), T('description', 'Description', 'textarea'), T('badge', 'Badge'), T('button', 'Button text'), T('color', 'Accent colour', 'color', { optional: true }), T('image', 'Card image', 'image')], { fixed: true, ordered: true }],
    sections: ['Section order and visibility', null, [show], { fixed: true, ordered: true, title: x => x.key }],
    freeInfo: ['Free class conditions', [T('title', 'Heading'), T('items', 'Conditions (one per line)', 'lines'), T('checkbox', 'Mandatory checkbox text', 'textarea')]],
    disclaimer: ['Admission disclaimer', [T('title', 'Heading'), T('text', 'Notice text', 'textarea', { rows: 6 }), T('checkbox', 'Mandatory checkbox text', 'textarea')]],
    legal: ['Rules, privacy and terms', [T('rules', 'Rules and conditions', 'textarea', { rows: 5 }), T('privacy', 'Privacy policy', 'textarea', { rows: 6 }), T('terms', 'Terms', 'textarea', { rows: 5 }), T('checkbox', 'Mandatory checkbox text', 'textarea')]],
    registration: ['Registration settings', [T('open', 'Registration open', 'bool'), T('closedMessage', 'Closed message', 'textarea'), T('allowDuplicates', 'Allow duplicate mobile/email for same course', 'bool'), T('duplicateMode', 'If duplicates are not allowed', 'select', { options: [['block', 'Block the submission'], ['warn', 'Warn, then allow']] }), T('seatCounting', 'A seat is taken', 'select', { options: [['on_submit', 'As soon as the application is submitted'], ['on_approval', 'Only after approval']] }), T('draftEnabled', 'Allow drafts on applicant device', 'bool'), T('fullTitle', '"Free class full" popup title'), T('fullMessage', 'Popup message', 'textarea'), T('knowMeText', '"Know About Me" button text'), T('knowMeLink', '"Know About Me" link')]],
    payment: ['Payment instructions', [T('instructions', 'Instructions', 'textarea'), T('upiId', 'UPI ID (shown to paid applicants)'), T('bankDetails', 'Bank details (shown to paid applicants)', 'textarea'), T('askReference', 'Ask payment reference number', 'bool'), T('askReceipt', 'Allow payment receipt upload', 'bool')]],
    success: ['Success page', [T('thankYou', 'Thank-you heading'), T('message', 'Message', 'textarea'), T('nextSteps', 'Next steps', 'textarea')]],
    about: ['About academy', [T('title', 'Heading'), T('text', 'Text', 'textarea', { rows: 6 }), linkList('links', 'Buttons')]],
    gallery: ['Gallery', [T('title', 'Heading'), T('images', 'Images', 'list', { spec: [T('url', 'Image', 'image'), T('caption', 'Caption')] })], null, null, 'Turn the section on under "Section order and visibility".'],
    testimonials: ['Testimonials', [T('title', 'Heading'), T('items', 'Testimonials', 'list', { spec: [T('name', 'Name'), T('text', 'Words', 'textarea')] })], null, null, 'Publish only genuine feedback, with the student\'s permission.'],
    contact: ['Contact information', [T('title', 'Heading'), T('address', 'Address', 'textarea'), T('phone', 'Phone'), T('whatsapp', 'WhatsApp number with country code'), T('email', 'Email'), T('formEnabled', 'Show contact form', 'bool')]],
    footer: ['Footer', [show, T('name', 'Academy name'), T('address', 'Address'), T('contact', 'Contact'), T('email', 'Email'), T('website', 'Website'), linkList('social', 'Social links'), T('copyright', 'Copyright'), T('background', 'Background', 'color', { optional: true }), T('textColor', 'Text colour', 'color', { optional: true })]]
  };
  let current = 'hero';
  A.view('website', 'Website customizer', 'manage_frontend', async el => {
    const data = await A.api('getContent'), box = h('div');
    function draw() {
      const [title, spec, itemSpec, opts, help] = SECTIONS[current];
      const wrap = { v: JSON.parse(JSON.stringify(data.content[current])) };
      const body = spec ? A.form(spec, wrap.v) : A.form([Object.assign(T('v', title, 'list', { spec: itemSpec, title: x => x.title || x.key }), opts)], wrap);
      G.clear(box).append(h('div.card', h('h3', title), help && h('p.muted', help), body, h('div.row', A.button('Save and publish', async () => { await A.act('updateFrontendContent', { key: current, value: wrap.v }); data.content[current] = wrap.v; }, 'primary'), A.button('Reset form', draw), h('a.btn.small.ghost', { href: 'index.html', target: '_blank', rel: 'noopener' }, 'Open website'))));
    }
    el.append(A.head('Website customizer', A.select(Object.entries(SECTIONS).map(([k, v]) => [k, v[0]]), current, v => { current = v; draw(); }, undefined, { id: 'section-select', 'aria-label': 'Section' })), box,
      h('details', h('summary', 'Restore an earlier version'), A.table(['Saved', 'Change', 'Actions'], data.versions.map(v => [G.fmtDate(v.createdAt, true), v.label, A.button('Restore', async () => { const r = await A.api('getVersion', { id: v.id }); if (await G.confirm('Restore the earlier "' + r.data.key + '" content?')) await A.act('updateFrontendContent', r.data, A.refresh); })]), 'No changes yet.')));
    draw();
  });

  function listView(id, label, key, spec, columns, blank) {
    A.view(id, label, 'manage_frontend', async el => {
      const data = await A.api('getContent'), items = data[key];
      const save = item => A.act('saveListItem', { list: key, item }, A.refresh);
      el.append(A.head(label, A.button('+ Add', () => A.editor('Add', spec, blank(items), save), 'primary')),
        A.table(columns.map(c => c[1]).concat('Actions'), items.map(it => columns.map(c => c[0] === 'enabled' ? (G.admin.truthy(it.enabled) ? 'Yes' : 'No') : /Date/.test(c[0]) ? (it[c[0]] ? G.fmtDate(it[c[0]]) : '—') : it[c[0]]).concat([h('div.row', A.button('Edit', () => A.editor('Edit', spec, it, save)), A.button('Delete', async () => { if (await G.confirm('Delete this item?')) await A.act('deleteListItem', { list: key, id: it.id }, A.refresh); }, 'danger'))]))));
    });
  }
  A.truthy = v => v === true || v === 'true' || v === 'TRUE';
  listView('notices', 'Notices', 'notices', [T('title', 'Notice title'), T('text', 'Notice text', 'textarea'), T('type', 'Type', 'select', { options: [['info', 'Information'], ['warning', 'Warning'], ['important', 'Important']] }), T('startDate', 'Start date', 'date'), T('expiryDate', 'Expiry date', 'date'), T('enabled', 'Enabled', 'bool'), T('highlight', 'Highlight', 'bool')], [['title', 'Title'], ['type', 'Type'], ['startDate', 'Starts'], ['expiryDate', 'Expires'], ['enabled', 'Enabled']], () => ({ type: 'info', enabled: true }));
  listView('faq', 'FAQ', 'faq', [T('question', 'Question'), T('answer', 'Answer', 'textarea'), T('order', 'Order', 'number'), T('enabled', 'Enabled', 'bool')], [['order', 'Order'], ['question', 'Question'], ['enabled', 'Enabled']], items => ({ enabled: true, order: items.length + 1 }));

  /* ---------- theme manager ---------- */
  const BASE = { primary: '#1546e0', secondary: '#0b2a8a', accent: '#19e6d2', background: '#040b1c', card: '#0b1733', text: '#eef4ff', button: '#1546e0', border: '#1f3566', gradientFrom: '#0a1c4d', gradientTo: '#040b1c', font: 'Manrope', buttonRadius: 12, cardRadius: 18, shadow: true, headerBg: '#050e24', headerText: '#eef4ff', footerBg: '#02060f', footerText: '#b9c8e8' };
  const preset = (preset, o) => Object.assign({ preset }, BASE, o);
  const PRESETS = {
    'gd-blue': ['GD Blue – Original', preset('gd-blue', {})],
    'dark-cyber': ['Dark Cyber', preset('dark-cyber', { primary: '#7c3aed', secondary: '#3b0f82', accent: '#22f5ff', background: '#07070f', card: '#12121f', button: '#7c3aed', border: '#2e2a55', gradientFrom: '#1a0f3d', gradientTo: '#07070f', headerBg: '#0a0a16', footerBg: '#04040a' })],
    'navy-cyan': ['Navy & Cyan', preset('navy-cyan', { primary: '#067a96', accent: '#4de8ff', background: '#061326', card: '#0c2141', button: '#067a96', border: '#1d466f', gradientFrom: '#0a2b52', gradientTo: '#061326', headerBg: '#07172e' })],
    'blue-emerald': ['Blue & Emerald', preset('blue-emerald', { primary: '#047857', accent: '#4ade9f', background: '#04141a', card: '#0a2630', button: '#047857', border: '#175062', gradientFrom: '#0a3350', gradientTo: '#04141a', headerBg: '#051a22', footerBg: '#020b0f' })],
    'light': ['Light Professional', preset('light', { primary: '#1546e0', accent: '#0b6e66', background: '#f4f7fc', card: '#ffffff', text: '#0d1b3a', border: '#cfd9ee', gradientFrom: '#dfe9ff', gradientTo: '#f4f7fc', headerBg: '#ffffff', headerText: '#0d1b3a', footerBg: '#0d1b3a', footerText: '#dce6ff' })]
  };
  A.view('theme', 'Theme', 'manage_theme', async el => {
    const data = await A.api('getContent');
    const t = Object.assign({}, data.themeDraft || data.content.theme), editor = h('div');
    const sample = h('div.preview-box', h('div.pv-head', 'GD TECH ACADEMY'), h('div.pv-body', h('div.card', h('span.badge', 'Preview'), h('h3', 'FREE COMPUTER CLASSES'), h('p', 'Sample text on a card.'), h('button.btn.primary', { type: 'button' }, 'Register Now'), ' ', h('a', 'A link'))), h('div.pv-foot', 'Footer text'));
    const refresh = () => G.applyTheme(t, sample);
    const colors = [['primary', 'Primary'], ['secondary', 'Secondary'], ['accent', 'Accent'], ['background', 'Background'], ['card', 'Card background'], ['text', 'Text'], ['button', 'Button'], ['border', 'Border'], ['gradientFrom', 'Gradient start'], ['gradientTo', 'Gradient end'], ['headerBg', 'Header background'], ['headerText', 'Header text'], ['footerBg', 'Footer background'], ['footerText', 'Footer text']];
    function draw() {
      G.clear(editor).append(A.form(colors.map(c => T(c[0], c[1], 'color', { onchange: () => { t.preset = 'custom'; refresh(); } })).concat([T('font', 'Font', 'select', { options: ['Manrope', 'Poppins', 'Inter', 'Nunito', 'Roboto', 'Sora', 'Hind Siliguri', 'Noto Sans'], onchange: refresh }), T('buttonRadius', 'Button radius', 'number', { onchange: refresh }), T('cardRadius', 'Card radius', 'number', { onchange: refresh }), T('shadow', 'Shadows', 'bool', { onchange: refresh })]), t));
      refresh();
    }
    el.append(A.head('Theme manager', A.select(Object.entries(PRESETS).map(([k, v]) => [k, v[0]]).concat([['custom', 'Custom theme']]), t.preset, v => { if (PRESETS[v]) { Object.assign(t, PRESETS[v][1]); draw(); } else t.preset = 'custom'; }, undefined, { id: 'theme-preset', 'aria-label': 'Preset theme' }),
      A.button('Save draft', () => A.act('updateTheme', { theme: t, mode: 'draft' })), A.button('Publish theme', () => A.act('updateTheme', { theme: t }, r => { G.applyTheme(t); A.refresh(); }), 'primary'), A.button('Reset to GD Blue', () => { Object.assign(t, PRESETS['gd-blue'][1]); draw(); })),
      h('div.theme-grid', h('div.card', editor), h('div', h('h3', 'Live preview'), sample)),
      h('details', h('summary', 'Earlier published themes'), A.table(['Saved', 'Label', 'Actions'], data.themeVersions.map(v => [G.fmtDate(v.createdAt, true), v.label, A.button('Load', async () => { const r = await A.api('getVersion', { id: v.id }); Object.assign(t, r.data); draw(); G.toast('Loaded. Press Publish to apply.', 'success'); })]), 'No earlier themes.')));
    draw();
  });
})();
