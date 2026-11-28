/* Cinematic intro: lightweight canvas, skippable, sound only after a tap. Sound is synthesised, so no licence is needed. */
(function () {
  const G = window.GDTA;
  function chime(ctx) {
    [261.6, 392, 523.3, 784].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * 0.13;
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 1.3);
    });
  }
  G.playIntro = function (cfg, brand) {
    let seen = false;
    try { seen = sessionStorage.getItem('gdta_intro') === '1'; } catch (e) {}
    if (!cfg || !cfg.enabled || seen || location.hash || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    try { sessionStorage.setItem('gdta_intro', '1'); } catch (e) {}
    const h = G.h, canvas = h('canvas', { 'aria-hidden': 'true' });
    let audio = null, soundOn = false, raf = 0, timer = 0;
    const done = () => { cancelAnimationFrame(raf); clearTimeout(timer); el.classList.add('out'); setTimeout(() => { el.remove(); if (audio) audio.close(); }, 550); };
    const sound = cfg.sound && h('button.btn.small', { 'aria-pressed': 'false', onclick: e => {
      soundOn = !soundOn; e.target.textContent = soundOn ? 'Sound on' : 'Sound off'; e.target.setAttribute('aria-pressed', soundOn);
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
      if (soundOn) { audio = audio || new A(); audio.resume(); chime(audio); } else if (audio) audio.suspend();
    } }, 'Sound off');
    const el = h('div#intro', { role: 'dialog', 'aria-label': 'Welcome' }, canvas, h('div.intro-core', h('img.logo-tile', { src: brand.logo, alt: brand.name }), h('h2', cfg.title), h('p.tagline', cfg.tagline)), h('div.intro-bar', sound, h('button.btn.small', { onclick: done }, 'Skip intro')));
    const bg = matchMedia('(max-width:820px)').matches ? cfg.background : cfg.backgroundDesktop || cfg.background;
    if (bg) el.style.backgroundImage = 'url("' + encodeURI(decodeURI(G.safeUrl(bg))) + '")';
    document.body.append(el);
    const c = canvas.getContext('2d'), W = canvas.width = Math.min(innerWidth, 900), H = canvas.height = Math.round(W * innerHeight / innerWidth);
    const dots = Array.from({ length: 36 }, () => ({ x: Math.random() * W, y: Math.random() * H, v: 0.3 + Math.random(), r: 0.6 + Math.random() * 1.6 }));
    (function tick() {
      c.clearRect(0, 0, W, H);
      dots.forEach((d, i) => { d.y -= d.v; if (d.y < -30) d.y = H + 30; c.fillStyle = i % 3 ? '#2f7bff' : '#19e6d2'; c.globalAlpha = 0.75; c.beginPath(); c.arc(d.x, d.y, d.r, 0, 7); c.fill(); if (i % 5 === 0) { c.globalAlpha = 0.2; c.fillRect(d.x, d.y, 1, 34); } });
      raf = requestAnimationFrame(tick);
    })();
    timer = setTimeout(done, Math.min(8, Math.max(1.5, Number(cfg.duration) || 3.5)) * 1000);
  };
})();
