/* Dynamic form builder: add, edit, duplicate, delete, drag to reorder, preview, draft, publish, restore. */
(function () {
  const G = window.GDTA, h = G.h, A = G.admin;
  const TYPES = [['short_text', 'Short Text'], ['full_name', 'Full Name'], ['email', 'Email'], ['mobile', 'Mobile Number'], ['alt_mobile', 'Alternate Mobile Number'], ['dob', 'Date of Birth'], ['gender', 'Gender'], ['dropdown', 'Dropdown'], ['multiselect', 'Multi-select'], ['radio', 'Radio Buttons'], ['checkbox', 'Checkbox'], ['address', 'Address'], ['state', 'State'], ['district', 'District'], ['pincode', 'PIN Code'], ['qualification', 'Educational Qualification'], ['school', 'School/College Name'], ['student_id', 'Student ID'], ['course', 'Course Selection (shows choice)'], ['batch', 'Batch Selection (shows choice)'], ['date', 'Date Selection'], ['file', 'File Upload'], ['image', 'Image Upload'], ['camera', 'Camera Capture'], ['long_text', 'Long Text'], ['consent', 'Consent Checkbox'], ['emergency', 'Emergency Contact'], ['custom', 'Custom Field'], ['heading', 'Section Heading'], ['paragraph', 'Paragraph / Instructions'], ['divider', 'Divider']];
  const typeName = t => (TYPES.find(x => x[0] === t) || [t, t])[1];
  const FILES = ['file', 'image', 'camera'], CHOICE = ['dropdown', 'multiselect', 'radio', 'checkbox', 'gender', 'qualification', 'state', 'custom'];
  const LOCKED = ['full_name', 'mobile'];
  let fields = [], dirty = false;

  A.view('form', 'Form builder', 'manage_fields', async el => {
    const data = await A.api('getFormBuilder');
    await A.loadCatalog();
    fields = JSON.parse(JSON.stringify(data.draft || data.fields)); dirty = false;
    let versions = data.versions;
    const list = h('div#field-list'), state = h('p.muted', data.draft ? 'You are editing an unpublished draft.' : 'Showing the published form.');
    const touch = () => { dirty = true; state.textContent = 'Unsaved changes. Students see them only after Publish.'; draw(); };
    const move = (from, to) => { if (to < 0 || to >= fields.length || from === to) return; fields.splice(to, 0, fields.splice(from, 1)[0]); touch(); };
    function dragStart(ev, row) {
      ev.preventDefault();
      const handle = ev.currentTarget; handle.setPointerCapture(ev.pointerId); row.classList.add('dragging');
      const onMove = e => {
        const over = [...list.children].find(c => { const b = c.getBoundingClientRect(); return c !== row && e.clientY > b.top && e.clientY < b.bottom; });
        if (over) { const after = [...list.children].indexOf(over) > [...list.children].indexOf(row); list.insertBefore(row, after ? over.nextSibling : over); }
        if (e.clientY < 80) scrollBy(0, -14); else if (e.clientY > innerHeight - 80) scrollBy(0, 14);
      };
      const end = () => {
        handle.removeEventListener('pointermove', onMove); handle.removeEventListener('pointerup', end); handle.removeEventListener('pointercancel', end); row.classList.remove('dragging');
        const order = [...list.children].map(c => c.dataset.id);
        if (order.join() !== fields.map(f => f.id).join()) { fields.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)); touch(); }
      };
      handle.addEventListener('pointermove', onMove); handle.addEventListener('pointerup', end); handle.addEventListener('pointercancel', end);
    }
    function draw() {
      G.clear(list).append(...fields.map((f, i) => {
        const locked = LOCKED.includes(f.id);
        const row = h('div.field-row', { 'data-id': f.id, class: f.enabled && f.visible ? '' : 'off' });
        row.append(h('button.drag', { type: 'button', 'aria-label': 'Drag ' + (f.label || f.type), onpointerdown: e => dragStart(e, row) }, '⠿'),
          h('div.info', h('strong', f.label || typeName(f.type)), h('span.muted', typeName(f.type) + ' · ' + f.id + (f.required ? ' · required' : '') + (!f.enabled ? ' · disabled' : '') + (!f.visible ? ' · hidden' : '') + (f.appliesTo && f.appliesTo !== 'all' ? ' · only ' + f.appliesTo : '') + (f.condition ? ' · conditional' : ''))),
          h('div.row', h('button.icon-btn', { type: 'button', 'aria-label': 'Move up', onclick: () => move(i, i - 1) }, '↑'), h('button.icon-btn', { type: 'button', 'aria-label': 'Move down', onclick: () => move(i, i + 1) }, '↓'),
            A.button('Edit', () => edit(i)),
            !locked && A.button(f.required ? 'Optional' : 'Require', () => { f.required = !f.required; touch(); }),
            !locked && A.button(f.enabled ? 'Disable' : 'Enable', () => { f.enabled = !f.enabled; touch(); }),
            !locked && A.button('Duplicate', () => { const c = JSON.parse(JSON.stringify(f)); c.id = unique(f.id + '_copy'); c.label = f.label + ' (copy)'; fields.splice(i + 1, 0, c); touch(); }),
            !locked && A.button('Delete', async () => { if (await G.confirm('Delete field "' + (f.label || f.id) + '"? Old applications keep their answers.')) { fields.splice(i, 1); touch(); } }, 'danger')));
        return row;
      }));
    }
    const unique = base => { let id = base.slice(0, 36), n = 2; while (fields.some(f => f.id === id)) id = base.slice(0, 34) + n++; return id; };
    function edit(index) {
      const isNew = index === null;
      const f = isNew ? { id: unique('field'), type: 'short_text', label: '', required: false, enabled: true, visible: true, appliesTo: 'all', options: [] } : JSON.parse(JSON.stringify(fields[index]));
      const fc = Object.assign({ maxMB: 2, types: ['jpg', 'png'], multiple: false, maxFiles: 3, folder: 'documents', category: '', camera: true }, f.fileConfig || {});
      fc.typesText = fc.types.join(', ');
      const cond = Object.assign({ field: '', op: 'equals', value: '' }, f.condition || {});
      const box = h('div'), locked = LOCKED.includes(f.id);
      const draw2 = () => {
        const spec = [!locked && { k: 'type', label: 'Field type', t: 'select', options: TYPES, onchange: v => { if (FILES.includes(v) && !f.fileConfig) fc.typesText = v === 'file' ? 'jpg, png, pdf' : 'jpg, png'; draw2(); } },
          { k: 'label', label: 'Field label' }, !locked && { k: 'id', label: 'Field ID (letters, numbers, _)', help: 'Changing the ID of an existing field breaks conditions that use it.' },
          { k: 'placeholder', label: 'Placeholder' }, { k: 'description', label: f.type === 'paragraph' ? 'Paragraph text' : 'Description / instructions', t: 'textarea' },
          !locked && { k: 'required', label: 'Required', t: 'bool' }, !locked && { k: 'enabled', label: 'Enabled', t: 'bool' }, !locked && { k: 'visible', label: 'Visible', t: 'bool' },
          !locked && { k: 'appliesTo', label: 'Show for', t: 'select', options: [['all', 'All programs'], ['free', 'Free classes only'], ['paid', 'Paid classes only']].concat(A.catalog.courses.map(c => [c.id, 'Course: ' + c.name])) },
          { k: 'minLength', label: 'Minimum length', t: 'number' }, { k: 'maxLength', label: 'Maximum length', t: 'number' }, { k: 'pattern', label: 'Pattern (regular expression, optional)' }, { k: 'errorMessage', label: 'Custom error message' }, { k: 'defaultValue', label: 'Default value' },
          CHOICE.includes(f.type) && { k: 'options', label: 'Options (one per line)', t: 'lines' }].filter(Boolean);
        G.clear(box).append(A.form(spec, f),
          FILES.includes(f.type) ? h('div', h('h4', 'Upload settings'), A.form([{ k: 'maxMB', label: 'Maximum size (MB, up to 5)', t: 'number' }, { k: 'typesText', label: 'Allowed types (jpg, png, pdf)' }, { k: 'category', label: 'Document category' }, { k: 'folder', label: 'Upload folder', help: 'photos, documents, payments, or a Drive folder ID' }, { k: 'multiple', label: 'Allow multiple files', t: 'bool' }, { k: 'maxFiles', label: 'Maximum files (up to 5)', t: 'number' }, f.type === 'camera' && { k: 'camera', label: 'Offer "Open camera"', t: 'bool' }].filter(Boolean), fc)) : '',
          !locked ? h('div', h('h4', 'Conditional visibility'), A.form([{ k: 'field', label: 'Show only when field', t: 'select', blank: 'Always show', options: fields.filter(x => x.id !== f.id && !['heading', 'paragraph', 'divider', 'file', 'image', 'camera'].includes(x.type)).map(x => [x.id, x.label || x.id]) }, { k: 'op', label: 'Condition', t: 'select', options: [['equals', 'equals'], ['notEquals', 'does not equal'], ['notEmpty', 'is filled / ticked']] }, { k: 'value', label: 'Value (use Yes for a ticked box: choose "is filled")' }], cond)) : '');
      };
      draw2();
      G.modal(isNew ? 'Add field' : 'Edit field', box, [['Cancel', 'ghost'], ['Apply', 'primary', () => {
        f.id = String(f.id).trim();
        if (!/^[A-Za-z][A-Za-z0-9_]{1,40}$/.test(f.id)) { G.toast('Field ID must start with a letter and use letters, numbers or _.', 'error'); return false; }
        if (fields.some((x, i) => x.id === f.id && i !== index)) { G.toast('This Field ID is already used.', 'error'); return false; }
        if (!f.label && !['divider', 'paragraph'].includes(f.type)) { G.toast('Enter a label.', 'error'); return false; }
        f.condition = cond.field ? cond : null;
        if (FILES.includes(f.type)) { fc.types = fc.typesText.split(/[ ,]+/).filter(Boolean); delete fc.typesText; f.fileConfig = fc; } else f.fileConfig = null;
        f.step = FILES.includes(f.type) ? 'docs' : 'info';
        if (isNew) fields.push(f); else fields[index] = f;
        touch();
      }]], { wide: true });
    }
    function preview() {
      const answers = {}, box = h('div'), byId = Object.fromEntries(fields.map(f => [f.id, f]));
      const draw3 = () => G.clear(box).append(...fields.filter(f => f.enabled && f.visible && G.forms.visible(f, answers, byId)).map(f => FILES.includes(f.type) ? h('div.field', h('label', f.label + (f.required ? ' *' : '')), h('div.muted', 'Upload control (' + (f.fileConfig ? f.fileConfig.types.join(', ') : '') + ')')) : G.forms.render(f, answers, c => { if (fields.some(x => x.condition && x.condition.field === c.id)) draw3(); })));
      draw3(); G.modal('Form preview', box, [['Close', 'ghost']], { wide: true });
    }
    el.append(A.head('Form builder', A.button('+ Add field', () => edit(null), 'primary'), A.button('Preview', preview),
      A.button('Save draft', async () => { await A.act('saveFormDraft', { fields }); dirty = false; state.textContent = 'Draft saved.'; }),
      A.button('Publish', async () => { if (await G.confirm('Publish this form to students?')) await A.act('updateFormFields', { fields }, A.refresh); }, 'primary'),
      A.button('Discard changes', async () => { await A.act('saveFormDraft', { discard: true }, A.refresh); })), state, list,
      h('div.card', h('h3', 'Previous versions'), A.table(['Saved', 'Label', 'Actions'], versions.map(v => [G.fmtDate(v.createdAt, true), v.label, A.button('Load into editor', async () => { const r = await A.api('getVersion', { id: v.id }); fields = r.data.map(x => x); touch(); G.toast('Version loaded. Press Publish to restore it.', 'success'); })]), 'No earlier versions yet.')));
    draw();
  });
})();
