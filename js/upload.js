/* Image compression, file checks and upload. */
(function () {
  const G = window.GDTA;
  const readDataURL = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(new Error('Could not read the file.')); r.readAsDataURL(blob); });
  function loadImage(blob) {
    return new Promise((ok, no) => { const img = new Image(), url = URL.createObjectURL(blob); img.onload = () => { URL.revokeObjectURL(url); ok(img); }; img.onerror = () => { URL.revokeObjectURL(url); no(new Error('This image cannot be opened. Please choose a JPG or PNG.')); }; img.src = url; });
  }
  async function compress(blob, maxBytes) {
    const img = await loadImage(blob);
    let side = 1400, quality = 0.85, out;
    for (let i = 0; i < 6; i++) {
      const k = Math.min(1, side / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      out = await new Promise(ok => c.toBlob(ok, 'image/jpeg', quality));
      if (out && out.size <= Math.min(maxBytes, 900 * 1024)) break;
      side = Math.round(side * 0.82); quality -= 0.06;
    }
    return out;
  }
  /* rules: {maxMB, types:['jpg','png','pdf']}. Returns {blob, name} ready to send. */
  async function prepare(file, rules) {
    const max = rules.maxMB * 1048576, name = file.name || 'camera-photo.jpg';
    const ext = (name.split('.').pop() || '').toLowerCase().replace('jpeg', 'jpg');
    const isPdf = file.type === 'application/pdf' || ext === 'pdf';
    if (isPdf) {
      if (!rules.types.includes('pdf')) throw new Error('PDF is not allowed here. Choose an image.');
      if (file.size > max) throw new Error('The PDF is larger than ' + rules.maxMB + ' MB.');
      return { blob: file, name };
    }
    if (!/^image\//.test(file.type) && !['jpg', 'png'].includes(ext)) throw new Error('Allowed files: ' + rules.types.join(', ').toUpperCase());
    if (!rules.types.includes('jpg') && !rules.types.includes('png')) throw new Error('Only PDF files are allowed here.');
    if (file.size > 25 * 1048576) throw new Error('This photo is too large.');
    if (!rules.types.includes('jpg')) { if (ext !== 'png' || file.size > max) throw new Error('Choose a PNG under ' + rules.maxMB + ' MB.'); return { blob: file, name }; }
    const blob = await compress(file, max);
    if (!blob || blob.size > max) throw new Error('Could not shrink this image below ' + rules.maxMB + ' MB.');
    return { blob, name: name.replace(/\.[^.]*$/, '') + '.jpg' };
  }
  G.uploads = { prepare, readDataURL };
})();
