/* API client and safe DOM helpers. All dynamic text goes in as text nodes (no innerHTML), which prevents XSS. */
(function () {
  'use strict';
  const G = window.GDTA = window.GDTA || {};

  G.api = async function (action, payload, token) {
    const url = (window.GDTA_CONFIG || {}).API_URL;
    if (!url) throw Object.assign(new Error('Setup needed: add your Apps Script Web App URL in js/config.js.'), { code: 'NOT_CONFIGURED' });
    let res, json;
    const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), 90000);
    try {
      // text/plain avoids a CORS preflight, which Apps Script cannot answer.
      res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, payload: payload || {}, token }), redirect: 'follow', signal: ctrl.signal });
      json = await res.json();
    } catch (e) {
      throw Object.assign(new Error(navigator.onLine ? 'Could not reach the server. Please try again.' : 'You are offline. Check your internet connection.'), { code: 'NETWORK' });
    } finally { clearTimeout(timer); }
    if (!json.success) throw Object.assign(new Error(json.message), { code: json.code, data: json.data });
    return json.data;
  };

  /* h('div.card#id', {onclick}, child, 'text', [more]) */
  G.h = function (spec, attrs, ...kids) {
    const m = spec.split(/(?=[.#])/), el = document.createElement(m[0] || 'div');
    m.slice(1).forEach(p => p[0] === '#' ? el.id = p.slice(1) : el.classList.add(p.slice(1)));
    if (attrs !== undefined && attrs !== null && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
    const late = [];
    Object.entries(attrs || {}).forEach(([k, v]) => {
      if (v === undefined || v === null || v === false) return;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'value') late.push(v);
      else if (k === 'checked') el.checked = !!v;
      else if (k === 'class') el.className += ' ' + v;
      else if (k === 'href' || k === 'src') el.setAttribute(k, G.safeUrl(v));
      else el.setAttribute(k, v === true ? '' : v);
    });
    kids.flat(Infinity).forEach(c => { if (c !== null && c !== undefined && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c))); });
    late.forEach(v => { el.value = v; });
    return el;
  };
  G.safeUrl = u => /^\s*(javascript|vbscript|data:text)/i.test(String(u)) ? '#' : String(u);
  G.$ = (s, r) => (r || document).querySelector(s);
  G.clear = el => { el.textContent = ''; return el; };

  G.toast = function (msg, type) {
    let box = G.$('#toasts');
    if (!box) document.body.append(box = G.h('div#toasts', { 'aria-live': 'polite' }));
    const t = G.h('div.toast', { class: type || 'info', role: type === 'error' ? 'alert' : 'status' }, msg);
    box.append(t); while (box.children.length > 3) box.firstChild.remove(); setTimeout(() => t.remove(), type === 'error' ? 7000 : 4000);
  };
  /* Modal dialog. buttons: [[label, class, handler]]; a handler returning false keeps it open. */
  G.modal = function (title, body, buttons, opts) {
    const prev = document.activeElement;
    const close = () => { back.remove(); document.removeEventListener('keydown', esc); if (prev && prev.focus) prev.focus(); if (opts && opts.onClose) opts.onClose(); };
    const esc = e => { if (e.key === 'Escape') close(); };
    const bar = G.h('div.modal-actions', (buttons || [['Close', 'ghost']]).map(([label, cls, fn]) => G.h('button.btn', { type: 'button', class: cls, onclick: async ev => {
      const b = ev.currentTarget; b.disabled = true;
      try { if (!fn || (await fn()) !== false) close(); } catch (e) { G.toast(e.message, 'error'); } finally { b.disabled = false; }
    } }, label)));
    const box = G.h('div.modal', { role: 'dialog', 'aria-modal': 'true', 'aria-label': title, class: opts && opts.wide ? 'wide' : '' },
      G.h('div.modal-head', G.h('h3', title), G.h('button.icon-btn', { type: 'button', 'aria-label': 'Close', onclick: () => close() }, '✕')), G.h('div.modal-body', body), bar);
    const back = G.h('div.modal-back', box);
    document.body.append(back); document.addEventListener('keydown', esc);
    box.querySelector('button').focus();
    return { close, box };
  };
  G.confirm = (msg, yes) => new Promise(resolve => {
    let ok = false;
    G.modal('Please confirm', G.h('p', msg), [['Cancel', 'ghost'], [yes || 'Yes, continue', 'primary', () => { ok = true; }]], { onClose: () => resolve(ok) });
  });
  G.busy = async function (btn, fn) {
    if (btn.disabled) return;
    btn.disabled = true; btn.classList.add('loading');
    try { return await fn(); } catch (e) { G.toast(e.message, 'error'); } finally { btn.disabled = false; btn.classList.remove('loading'); }
  };
  G.fmtDate = (v, time) => { if (!v) return 'To be announced'; const d = new Date(v); return isNaN(d) ? String(v) : d.toLocaleDateString('en-IN', Object.assign({ day: 'numeric', month: 'short', year: 'numeric' }, time ? { hour: '2-digit', minute: '2-digit' } : {})); };
  G.statusLabel = s => ({ PENDING: 'Pending review', APPROVED: 'Approved', REJECTED: 'Not accepted', WAITLISTED: 'On waiting list' }[s] || s);
  G.seatInfo = b => ({ AVAILABLE: ['ok', b.availableSeats === null ? 'Open' : b.availableSeats + ' seats available'], LIMITED: ['warn', 'Limited seats: ' + b.availableSeats + ' left'], FULL: ['bad', b.canWaitlist ? 'Batch full – waiting list open' : 'Batch full'], CLOSED: ['bad', 'Registration closed'], COMING_SOON: ['muted', 'Coming soon'] }[b.state] || ['muted', b.state]);

  if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !/admin\.html/.test(location.pathname)) navigator.serviceWorker.register('service-worker.js').catch(() => {});
})();
