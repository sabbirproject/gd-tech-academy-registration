/* Client-side validation and dynamic field rendering. The server repeats every check. */
(function () {
  const G = window.GDTA, h = G.h;
  const FILE = ['file', 'image', 'camera'], DISPLAY = ['heading', 'paragraph', 'divider', 'course', 'batch'];
  const STATES = ['Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'];
  const isMobile = t => t === 'mobile' || t === 'alt_mobile' || t === 'emergency';
  const normMobile = s => s.replace(/[\s-]/g, '').replace(/^(\+91|91(?=\d{10}$)|0(?=\d{10}$))/, '');

  function visible(f, answers, byId, depth = 0) {
    const c = f.condition;
    if (!c || !c.field) return true;
    const p = byId[c.field];
    if (!p || depth > 10 || !visible(p, answers, byId, depth + 1)) return false;
    const v = answers[c.field], list = Array.isArray(v) ? v.map(String) : [String(v === undefined || v === false ? '' : v)];
    if (c.op === 'notEmpty') return list.join('') !== '';
    const hit = list.includes(String(c.value));
    return c.op === 'notEquals' ? !hit : hit;
  }
  function check(f, v) {
    const label = f.label || f.id, bad = m => f.errorMessage || m;
    if ((f.type === 'checkbox' && !(f.options || []).length) || f.type === 'consent') return f.required && !v ? bad('Please tick "' + label + '".') : '';
    if (f.type === 'multiselect' || f.type === 'checkbox') return f.required && !(v || []).length ? bad(label + ' is required.') : '';
    let s = String(v === undefined || v === null ? '' : v).trim();
    if (!s) return f.required ? bad(label + ' is required.') : '';
    if (Number(f.minLength) && s.length < Number(f.minLength)) return bad(label + ' needs at least ' + f.minLength + ' characters.');
    if (f.type === 'email' && !/^[^\s@,;]+@[^\s@,;]+\.[A-Za-z]{2,}$/.test(s)) return bad('Enter a valid email address.');
    if (isMobile(f.type)) { s = normMobile(s); if (!/^[6-9]\d{9}$/.test(s)) return bad('Enter a valid 10-digit mobile number.'); }
    if (f.type === 'pincode' && !/^[1-9]\d{5}$/.test(s)) return bad('Enter a valid 6-digit PIN code.');
    if (f.type === 'dob' && (s >= new Date().toISOString().slice(0, 10) || s < '1920-01-01')) return bad('Enter a valid date of birth.');
    if (f.pattern) { try { if (!new RegExp('^(?:' + f.pattern + ')$').test(s)) return bad(label + ' is not in the expected format.'); } catch (e) {} }
    return '';
  }
  /* Returns a DOM node bound to answers[f.id]. */
  function render(f, answers, onChange) {
    if (f.type === 'heading') return h('h3', { 'data-field': f.id }, f.label);
    if (f.type === 'paragraph') return h('p.pre', { 'data-field': f.id }, f.description || f.label);
    if (f.type === 'divider') return h('hr', { 'data-field': f.id, style: 'border-color:var(--border)' });
    if (f.type === 'course' || f.type === 'batch') return h('div.field', { 'data-field': f.id }, h('label', f.label), h('strong', answers['_' + f.type] || ''));
    const id = 'f-' + f.id;
    if (answers[f.id] === undefined && f.defaultValue) answers[f.id] = f.type === 'multiselect' ? [f.defaultValue] : f.defaultValue;
    const v = answers[f.id], set = x => { answers[f.id] = x; onChange(f); };
    const common = { id, name: f.id, placeholder: f.placeholder || null, 'aria-required': f.required ? 'true' : null, maxlength: Number(f.maxLength) || null };
    const label = h('label', { for: id }, f.label, f.required && h('span.req', ' *'));
    let control;
    const options = f.options || [];
    if ((f.type === 'checkbox' && !options.length) || f.type === 'consent') {
      return h('div.field', { 'data-field': f.id }, h('label.check', h('input', { type: 'checkbox', id, checked: !!v, onchange: e => set(e.target.checked) }), h('span', f.label, f.required && h('span.req', ' *'))), f.description && h('div.help', f.description), h('div.err', { role: 'alert' }));
    }
    if (['radio', 'checkbox', 'multiselect'].includes(f.type)) {
      const multi = f.type !== 'radio';
      control = h('div', { id, role: 'group', 'aria-label': f.label }, options.map(o => h('label.check', h('input', { type: multi ? 'checkbox' : 'radio', name: f.id, value: o, checked: multi ? (v || []).includes(o) : v === o, onchange: e => {
        if (!multi) return set(o);
        const cur = new Set(answers[f.id] || []); e.target.checked ? cur.add(o) : cur.delete(o); set([...cur]);
      } }), h('span', o))));
    } else if (['dropdown', 'gender', 'qualification', 'state'].includes(f.type) && (options.length || f.type === 'state')) {
      control = h('select', Object.assign({}, common, { maxlength: null, onchange: e => set(e.target.value), value: v || '' }), h('option', { value: '' }, f.placeholder || 'Select…'), (options.length ? options : STATES).map(o => h('option', { value: o }, o)));
    } else if (f.type === 'long_text' || f.type === 'address') {
      control = h('textarea', Object.assign(common, { oninput: e => set(e.target.value), value: v || '', autocomplete: f.type === 'address' ? 'street-address' : null }));
    } else {
      const type = f.type === 'email' ? 'email' : isMobile(f.type) ? 'tel' : f.type === 'dob' || f.type === 'date' ? 'date' : 'text';
      const auto = { full_name: 'name', email: 'email', mobile: 'tel-national', pincode: 'postal-code' }[f.type];
      control = h('input', Object.assign(common, { type, autocomplete: auto || null, inputmode: f.type === 'pincode' ? 'numeric' : null, maxlength: f.type === 'pincode' ? 6 : isMobile(f.type) ? 15 : common.maxlength, max: f.type === 'dob' ? new Date().toISOString().slice(0, 10) : null, oninput: e => set(e.target.value), value: v || '' }));
    }
    return h('div.field', { 'data-field': f.id }, label, control, f.description && h('div.help', f.description), h('div.err', { role: 'alert' }));
  }
  function showError(container, id, msg) {
    const box = container.querySelector('[data-field="' + id + '"]');
    if (!box) return;
    box.classList.toggle('invalid', !!msg);
    const e = box.querySelector('.err'); if (e) e.textContent = msg;
  }
  G.forms = { visible, check, render, showError, FILE, DISPLAY, normMobile };
})();
