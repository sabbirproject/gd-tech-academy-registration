/* Landing page: every section is rendered from backend configuration. */
(function () {
  'use strict';
  const G = window.GDTA, h = G.h, root = G.$('#app');
  let introDone = false;

  function facts(pairs) { return h('dl.facts', pairs.filter(p => p[1]).map(p => [h('dt', p[0]), h('dd', p[1])])); }

  function header(c) {
    const H = c.header; if (!H.show) return null;
    const nav = h('nav.nav', (H.nav || []).map(n => h('a', { href: n.link, onclick: () => nav.classList.remove('open') }, n.label)), H.buttonText && h('a.btn.primary.small', { href: H.buttonLink }, H.buttonText));
    const el = h('header.site-header', { class: H.sticky ? 'sticky' : '' }, h('div.wrap', h('a.brand', { href: '#top' }, h('img.logo-tile', { src: c.brand.logo, alt: '' }), h('span', c.brand.name)), nav, h('button.icon-btn.menu-btn', { 'aria-label': 'Menu', onclick: () => nav.classList.toggle('open') }, '☰')));
    el.style.setProperty('--header-h', (Number(H.height) || 64) + 'px');
    if (H.background) el.style.background = H.background;
    if (H.textColor) el.style.color = H.textColor;
    return el;
  }
  function hero(c) {
    const H = c.hero; if (!H.show) return null;
    const bg = h('div.hero-bg');
    const pick = () => { const u = matchMedia('(max-width:820px)').matches ? H.backgroundMobile || H.background : H.background; bg.style.backgroundImage = u ? 'url("' + encodeURI(decodeURI(G.safeUrl(u))) + '")' : 'none'; };
    pick(); matchMedia('(max-width:820px)').addEventListener('change', pick);
    const el = h('section.hero', { class: (H.animation ? 'animated ' : '') + (H.backgroundMobile === 'assets/wallpaper-mobile.jpg' && H.title.trim().toUpperCase() === 'GD TECH ACADEMY' ? 'art-title' : ''), id: 'top' }, bg, h('div.wrap', h('div.hero-copy',
      H.showLogo && h('img.logo-tile', { src: c.brand.logo, alt: c.brand.name + ' logo' }),
      h('h1', H.title), h('p.tagline', H.subtitle), h('p.pre', H.description),
      h('div.row', h('a.btn.primary', { href: 'registration.html' }, H.primaryText), h('a.btn.ghost', { href: '#classes' }, H.secondaryText), h('a.btn.ghost', { href: '#contact' }, H.helpText)))));
    el.style.setProperty('--hero-h', Math.min(100, Math.max(50, Number(H.height) || 88)) + 'svh');
    return el;
  }
  function batchBox(c, course, b) {
    const [cls, label] = G.seatInfo(b);
    return h('div.batch', { class: G.truthy(b.highlight) ? 'hl' : '' },
      h('div.row.between', h('strong', b.name), h('span.badge', { class: cls }, label)),
      facts([['Starts', G.fmtDate(b.startDate)], ['Ends', b.endDate && G.fmtDate(b.endDate)], ['Days', b.classDays], ['Timing', b.classTime], ['Mode', [b.mode, b.location].filter(Boolean).join(' · ')], ['Instructor', b.instructor], ['Apply by', b.deadline && G.fmtDate(b.deadline)], ['Note', b.instructions]]),
      (b.canApply || b.canWaitlist) && course.status === 'Active' && h('a.btn.small.ghost', { href: 'registration.html?type=' + course.type + '&course=' + course.id + '&batch=' + b.id }, b.canWaitlist ? 'Join waiting list' : 'Apply for this batch'));
  }
  function courseBlock(c, course) {
    const paid = course.type === 'paid', batches = c.batches.filter(b => b.courseId === course.id);
    const fee = course.fee !== '' && course.fee !== undefined ? '₹' + course.fee + (course.discount ? ' (Discount: ' + course.discount + ')' : '') : '';
    return h('div.course', { class: G.truthy(course.highlight) ? 'hl' : '' },
      h('div.row.between', h('h4', course.name), h('div.row', course.badge && h('span.badge', course.badge), course.status !== 'Active' && h('span.badge.muted', course.status === 'Coming Soon' ? 'Coming soon' : 'Registration closed'))),
      course.image && h('img', { src: course.image, alt: '', loading: 'lazy', style: 'border-radius:10px;max-height:150px' }),
      h('p.pre', course.description), facts([['Duration', course.duration], ['Fee', paid && (fee || 'To be announced')], ['Eligibility', course.eligibility]]),
      h('details', h('summary', 'Full details'), facts([['Syllabus', course.syllabus], ['Certificate', course.certificate], ['Documents', course.documents], ['Conditions', course.conditions], ['Instructions', course.instructions], ['Installments', paid && course.installment], ['Payment', paid && (course.paymentInstructions || c.payment.instructions)], ['Pay by', paid && course.paymentDeadline && G.fmtDate(course.paymentDeadline)]])),
      batches.length ? batches.map(b => batchBox(c, course, b)) : h('p.muted', 'Batch dates will be announced soon.'));
  }
  const SECTIONS = {
    notices: c => c.notices.length ? h('div.wrap', c.notices.map(n => h('div.card.notice', { class: (n.type || '') + (n.highlight ? ' highlight' : ''), style: 'margin-bottom:12px' }, h('strong', n.title), h('div.pre', n.text)))) : null,
    classes: c => h('div.wrap', h('h2.center', 'Choose your class'), h('div.grid', c.cards.filter(x => x.show).sort((a, b) => a.order - b.order).map(card => {
      const list = c.courses.filter(x => x.type === card.key), open = card.registrationOpen && c.registration.open && list.some(x => x.status === 'Active');
      const el = h('article.card.program', { id: card.key + '-classes' }, card.image && h('img', { src: card.image, alt: '', loading: 'lazy' }), card.badge && h('div', h('span.badge', card.badge)), h('h3', card.title), h('p.pre', card.description),
        list.length ? list.map(x => courseBlock(c, x)) : h('p.muted', 'Courses will be announced soon.'),
        open ? h('a.btn.primary.block.cta', { href: 'registration.html?type=' + card.key }, card.button) : h('button.btn.block.cta', { disabled: true }, list.some(x => x.status === 'Coming Soon') ? 'Coming soon' : 'Registration closed'));
      if (card.color) el.style.setProperty('--program', card.color);
      return el;
    }))),
    freeInfo: c => c.cards.some(x => x.key === 'free' && x.show) ? h('div.wrap', h('div.card', h('h2', c.freeInfo.title), h('ul', c.freeInfo.items.map(i => h('li', i))))) : null,
    about: c => h('div.wrap', h('h2', c.about.title), h('p.pre', c.about.text), h('p.muted', [c.brand.meaning, c.brand.owner && 'Owner: ' + c.brand.owner].filter(Boolean).join(' · ')), h('div.row', (c.about.links || []).map(l => h('a.btn.ghost', { href: l.link, target: '_blank', rel: 'noopener' }, l.label)))),
    gallery: c => (c.gallery.images || []).length ? h('div.wrap', h('h2', c.gallery.title), h('div.gallery', c.gallery.images.map(i => h('figure', { style: 'margin:0' }, h('img', { src: i.url, alt: i.caption || '', loading: 'lazy' }), h('figcaption.muted', i.caption))))) : null,
    testimonials: c => (c.testimonials.items || []).length ? h('div.wrap', h('h2', c.testimonials.title), h('div.grid', c.testimonials.items.map(t => h('blockquote.card', { style: 'margin:0' }, h('p.pre', t.text), h('strong', t.name))))) : null,
    faq: c => c.faq.length ? h('div.wrap', h('h2', 'Frequently asked questions'), c.faq.map(f => h('details', h('summary', f.question), h('p.pre', f.answer)))) : null,
    contact: c => {
      const C = c.contact, form = C.formEnabled && contactForm();
      return h('div.wrap', h('h2', C.title), h('div.grid', h('div.card',
        facts([['Address', C.address]]), h('div.row', C.phone && h('a.btn.ghost', { href: 'tel:' + C.phone }, 'Call ' + C.phone), C.whatsapp && h('a.btn.ghost', { href: 'https://wa.me/' + String(C.whatsapp).replace(/\D/g, ''), target: '_blank', rel: 'noopener' }, 'WhatsApp'), C.email && h('a.btn.ghost', { href: 'mailto:' + C.email }, C.email)),
        h('p'), h('h4', c.legal.rules ? 'Rules and conditions' : ''), h('p.pre', c.legal.rules), h('details', h('summary', 'Privacy policy'), h('p.pre', c.legal.privacy)), h('details', h('summary', 'Terms'), h('p.pre', c.legal.terms))), form));
    }
  };
  function contactForm() {
    let ch = null;
    const q = h('label', { for: 'c-ans' }, 'Security question'), name = h('input#c-name', { maxlength: 80, required: true }), contact = h('input#c-contact', { maxlength: 100, required: true }), text = h('textarea#c-text', { maxlength: 1500, required: true }), ans = h('input#c-ans', { inputmode: 'numeric', required: true }), hp = h('input.hp', { name: 'website', tabindex: -1, autocomplete: 'off' });
    const load = async () => { ch = await G.api('getChallenge'); q.textContent = ch.question; ans.value = ''; };
    return h('form.card', { onfocusin: () => { if (!ch) { ch = {}; load().catch(e => { ch = null; G.toast(e.message, 'error'); }); } }, onsubmit: e => {
      e.preventDefault();
      G.busy(e.target.querySelector('[type=submit]'), async () => {
        try { const r = await G.api('sendContactMessage', { name: name.value, contact: contact.value, text: text.value, challenge: ch && ch.challenge, answer: ans.value, website: hp.value }); G.toast(r.message, 'success'); e.target.reset(); await load(); }
        catch (x) { if (x.code === 'CHALLENGE_EXPIRED') await load(); throw x; }
      });
    } }, h('h3', 'Send us a message'), h('div.field', h('label', { for: 'c-name' }, 'Your name'), name), h('div.field', h('label', { for: 'c-contact' }, 'Mobile or email'), contact), h('div.field', h('label', { for: 'c-text' }, 'Message'), text), h('div.field', q, ans), hp, h('button.btn.primary', { type: 'submit' }, 'Send message'));
  }
  function footer(c) {
    const F = c.footer; if (!F.show) return null;
    const el = h('footer.site-footer', h('div.wrap', h('h3', F.name), h('p', [F.address, F.contact].filter(Boolean).join(' · ')),
      h('p.row', F.email && h('a', { href: 'mailto:' + F.email }, F.email), F.website && h('a', { href: F.website, target: '_blank', rel: 'noopener' }, 'Website'), (F.social || []).map(s => h('a', { href: s.link, target: '_blank', rel: 'noopener' }, s.label)), h('a', { href: 'status.html' }, 'Check application status')),
      h('p.muted', F.copyright)));
    if (F.background) el.style.background = F.background;
    if (F.textColor) el.style.color = F.textColor;
    return el;
  }
  G.truthy = v => v === true || v === 'true' || v === 'TRUE';
  function render(c) {
    const order = c.sections.filter(s => s.show).sort((a, b) => a.order - b.order);
    G.clear(root).append(...[header(c), h('main', hero(c), order.map(s => { const body = SECTIONS[s.key] && SECTIONS[s.key](c); return body && h('section.block', { id: s.key }, body); })), footer(c)].filter(Boolean));
    document.title = c.brand.name + ' – Admissions';
    if (location.hash) { const t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }
  }
  async function start() {
    let shown = false;
    const intro = c => { if (introDone) return; introDone = true; G.playIntro(c.intro, c.brand); };
    try {
      const cfg = await G.loadConfig(c => { shown = true; render(c); intro(c); });
      intro(cfg); render(cfg);
      if (cfg.offline) G.toast('Showing saved information. You are offline.', 'error');
    } catch (e) {
      if (!shown) G.clear(root).append(h('div.wrap.center', { style: 'padding:60px 0' }, h('img.logo-tile', { src: 'assets/logo.png', alt: 'GD Tech Academy', style: 'width:150px;margin:auto' }), h('h2', 'GD TECH ACADEMY'), h('p', e.message), h('button.btn.primary', { onclick: () => location.reload() }, 'Try again')));
      else G.toast(e.message, 'error');
    }
  }
  start();
})();
