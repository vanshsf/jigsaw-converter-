export const PRESET_GRIDS = {
  12: [4, 3],
  24: [6, 4],
  48: [8, 6],
  100: [10, 10],
  200: [20, 10],
  500: [25, 20],
  1000: [40, 25],
  1500: [50, 30],
  2000: [50, 40]
};

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function distance(a, b, c, d) {
  const dx = a - c;
  const dy = b - d;
  return Math.hypot(dx, dy);
}

export function formatTime(seconds) {
  seconds = Math.max(0, Math.floor(seconds));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function createSeededRandom(seed = 1337) {
  let t = seed >>> 0;
  return function random() {
    t += 0x6D2B79F5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function chooseGrid(targetPieces, aspect = 1.5) {
  const preset = PRESET_GRIDS[targetPieces];
  if (preset) return { cols: preset[0], rows: preset[1], actual: preset[0] * preset[1] };

  let best = null;
  const minRows = 2;
  const maxRows = Math.ceil(Math.sqrt(targetPieces) * 2.4) + 10;
  for (let rows = minRows; rows <= maxRows; rows++) {
    const cols = Math.max(2, Math.round(rows * aspect));
    for (let c = Math.max(2, cols - 4); c <= cols + 4; c++) {
      const actual = rows * c;
      if (actual < 10 || actual > 2000) continue;
      const pieceError = Math.abs(actual - targetPieces) / Math.max(1, targetPieces);
      const aspectError = Math.abs(c / rows - aspect) / Math.max(0.25, aspect);
      const score = pieceError * 2.8 + aspectError;
      if (!best || score < best.score) best = { rows, cols: c, actual, score };
    }
  }
  if (!best) {
    const rows = Math.round(Math.sqrt(targetPieces / aspect));
    const cols = Math.ceil(targetPieces / rows);
    return { rows, cols, actual: rows * cols };
  }
  return { cols: best.cols, rows: best.rows, actual: best.actual };
}

export function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(width));
  canvas.height = Math.max(1, Math.ceil(height));
  return canvas;
}

export function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read the image file.'));
    reader.readAsDataURL(file);
  });
}

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load this image.'));
    img.src = src;
  });
}


export function fetchUrlAsDataUrl(url) {
  return fetch(url)
    .then(response => {
      if (!response.ok) throw new Error('Could not load the built-in sample image.');
      return response.blob();
    })
    .then(blob => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Could not read the sample image.'));
      reader.readAsDataURL(blob);
    }));
}

export function compressImageDataUrl(img, maxSide = 1800, quality = 0.9) {
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
  const width = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
  const height = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));
  const canvas = makeCanvas(width, height);
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', quality);
}

export function drawImageToCanvas(ctx, image, width, height, fitMode = 'fit', rotation = 0) {
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.fillStyle = '#10162d';
  ctx.fillRect(0, 0, width, height);

  const radians = (rotation % 360) * Math.PI / 180;
  const rotated = Math.abs(rotation % 180) === 90;
  const iw = image.naturalWidth || image.width;
  const ih = image.naturalHeight || image.height;
  const sourceW = rotated ? ih : iw;
  const sourceH = rotated ? iw : ih;

  let scale;
  if (fitMode === 'fill' || fitMode === 'crop') {
    scale = Math.max(width / sourceW, height / sourceH);
  } else {
    scale = Math.min(width / sourceW, height / sourceH);
  }

  const dw = iw * scale;
  const dh = ih * scale;
  ctx.translate(width / 2, height / 2);
  ctx.rotate(radians);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function safeJsonParse(text, fallback = null) {
  try { return JSON.parse(text); } catch { return fallback; }
}

export function describeBytes(bytes) {
  if (!Number.isFinite(bytes)) return 'Unknown size';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
