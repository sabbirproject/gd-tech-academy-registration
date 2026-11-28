/* In-page camera with front-camera preference; falls back to the device file picker. */
(function () {
  const G = window.GDTA, h = G.h;
  G.camera = {
    supported: () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.isSecureContext),
    open(onUse, onFallback) {
      let stream = null, facing = 'user', blob = null, url = '', closed = false;
      const video = h('video.cam', { autoplay: true, playsinline: true }), shot = h('img.cam', { alt: 'Captured photo preview', hidden: true }), msg = h('p.muted', 'Starting camera… allow camera access if asked.');
      const stop = () => { if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; };
      const mode = taken => { video.hidden = taken; shot.hidden = !taken; capture.hidden = flip.hidden = taken; retake.hidden = use.hidden = !taken; };
      async function start() {
        stop(); capture.disabled = true;
        try {
          const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
          if (closed) return s.getTracks().forEach(t => t.stop());
          stream = s; video.srcObject = s; video.classList.toggle('mirror', facing === 'user'); await video.play().catch(() => {}); capture.disabled = false; msg.textContent = 'Keep your face in the centre, then tap Capture photo.';
        } catch (e) { msg.textContent = e.name === 'NotAllowedError' ? 'Camera permission was denied. Use the button below to take or choose a photo.' : 'The camera is not available. Use the button below instead.'; fallback.hidden = false; }
      }
      const capture = h('button.btn.primary', { type: 'button', onclick: () => {
        if (!video.videoWidth) return;
        const c = document.createElement('canvas'); c.width = video.videoWidth; c.height = video.videoHeight; c.getContext('2d').drawImage(video, 0, 0);
        c.toBlob(b => { blob = b; URL.revokeObjectURL(url); url = URL.createObjectURL(b); shot.src = url; mode(true); }, 'image/jpeg', 0.92);
      } }, 'Capture photo');
      const flip = h('button.btn.ghost', { type: 'button', onclick: () => { facing = facing === 'user' ? 'environment' : 'user'; start(); } }, 'Switch camera');
      const retake = h('button.btn.ghost', { type: 'button', onclick: () => mode(false) }, 'Retake');
      const use = h('button.btn.primary', { type: 'button', onclick: () => { const b = blob; modal.close(); onUse(b); } }, 'Use photo');
      const fallback = h('button.btn.ghost', { type: 'button', hidden: true, onclick: () => { modal.close(); onFallback(); } }, 'Use phone camera / files');
      const modal = G.modal('Take photo', [msg, video, shot, h('div.row.center', capture, flip, retake, use, fallback)], [['Cancel', 'ghost']], { onClose: () => { closed = true; stop(); URL.revokeObjectURL(url); } });
      mode(false); start();
    }
  };
})();
