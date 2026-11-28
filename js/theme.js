/* Applies the published theme as CSS variables. */
(function () {
  const G = window.GDTA = window.GDTA || {};
  const MAP = { primary: '--primary', secondary: '--secondary', accent: '--accent', background: '--bg', card: '--card', text: '--text', button: '--button', border: '--border', gradientFrom: '--grad-from', gradientTo: '--grad-to', headerBg: '--header-bg', headerText: '--header-text', footerBg: '--footer-bg', footerText: '--footer-text' };
  const ink = hex => { const n = parseInt(String(hex).slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) > 150 ? '#06122b' : '#ffffff'; };
  G.applyTheme = function (t, root) {
    if (!t) return;
    const s = (root || document.documentElement).style;
    Object.entries(MAP).forEach(([k, v]) => { if (t[k]) s.setProperty(v, t[k]); });
    s.setProperty('--btn-text', ink(t.button || '#1546e0'));
    s.setProperty('--btn-radius', t.buttonRadius + 'px');
    s.setProperty('--card-radius', t.cardRadius + 'px');
    s.setProperty('--shadow', t.shadow ? '0 12px 34px rgba(0,0,0,.28)' : 'none');
    if (t.font && /^[A-Za-z0-9 ]+$/.test(t.font)) {
      s.setProperty('--font', "'" + t.font + "', system-ui, sans-serif");
      let l = document.getElementById('theme-font');
      if (!l) { l = document.createElement('link'); l.id = 'theme-font'; l.rel = 'stylesheet'; document.head.append(l); }
      l.href = 'https://fonts.googleapis.com/css2?family=' + encodeURIComponent(t.font).replace(/%20/g, '+') + ':wght@400;600;800&display=swap';
    }
    if (!root) { const m = document.querySelector('meta[name=theme-color]'); if (m && t.headerBg) m.content = t.headerBg; }
  };
  /* Public configuration. Only non-personal website content is cached, for fast first paint. */
  G.loadConfig = async function (onCached) {
    let cached = null;
    try { cached = JSON.parse(localStorage.getItem('gdta_public')); } catch (e) {}
    if (cached) { G.applyTheme(cached.theme); if (onCached) onCached(cached); }
    try {
      const cfg = await G.api('getPublicConfig');
      try { localStorage.setItem('gdta_public', JSON.stringify(cfg)); } catch (e) {}
      G.applyTheme(cfg.theme);
      return cfg;
    } catch (e) { if (cached && e.code === 'NETWORK') { cached.offline = true; return cached; } throw e; }
  };
})();
