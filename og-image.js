// Renders the link-preview image (1200x630) and an app icon (180x180) as PNG
// with plain Node (zlib only): anti-aliased strokes, glow and gradients.
const fs = require('fs');
const zlib = require('zlib');

function canvas(W, H) {
  const px = new Float32Array(W * H * 3);
  return { W, H, px };
}
function blend(c, x, y, rgb, a) {
  if (x < 0 || y < 0 || x >= c.W || y >= c.H || a <= 0) return;
  const i = (y * c.W + x) * 3;
  c.px[i] += (rgb[0] - c.px[i]) * a;
  c.px[i + 1] += (rgb[1] - c.px[i + 1]) * a;
  c.px[i + 2] += (rgb[2] - c.px[i + 2]) * a;
}
function add(c, x, y, rgb, a) {
  if (x < 0 || y < 0 || x >= c.W || y >= c.H || a <= 0) return;
  const i = (y * c.W + x) * 3;
  c.px[i] = Math.min(255, c.px[i] + rgb[0] * a);
  c.px[i + 1] = Math.min(255, c.px[i + 1] + rgb[1] * a);
  c.px[i + 2] = Math.min(255, c.px[i + 2] + rgb[2] * a);
}
function distSeg(px, py, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy;
  let t = l ? ((px - x0) * dx + (py - y0) * dy) / l : 0;
  t = Math.max(0, Math.min(1, t));
  const qx = x0 + t * dx, qy = y0 + t * dy;
  return [Math.hypot(px - qx, py - qy), t];
}
// Polyline stroke; color may be a function of x for gradients.
function stroke(c, pts, w, color, opts = {}) {
  const glow = opts.glow || 0, alpha = opts.alpha == null ? 1 : opts.alpha;
  const pad = w / 2 + glow * 3 + 2;
  let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
  pts.forEach(p => { minx = Math.min(minx, p[0]); miny = Math.min(miny, p[1]); maxx = Math.max(maxx, p[0]); maxy = Math.max(maxy, p[1]); });
  for (let y = Math.max(0, Math.floor(miny - pad)); y <= Math.min(c.H - 1, Math.ceil(maxy + pad)); y++) {
    for (let x = Math.max(0, Math.floor(minx - pad)); x <= Math.min(c.W - 1, Math.ceil(maxx + pad)); x++) {
      let d = Infinity;
      for (let i = 0; i < pts.length - 1; i++) {
        const [dd] = distSeg(x + 0.5, y + 0.5, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
        if (dd < d) d = dd;
      }
      const col = typeof color === 'function' ? color(x, y) : color;
      if (glow) add(c, x, y, col, Math.exp(-Math.max(0, d - w / 2) / glow) * 0.35 * alpha);
      const cov = Math.max(0, Math.min(1, w / 2 - d + 0.5));
      if (cov) blend(c, x, y, col, cov * alpha);
    }
  }
}
function lerp(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
const ION = [122, 240, 255], ION2 = [157, 140, 255], WHITE = [233, 235, 239], MUTE = [141, 148, 160];
const grad = (x0, x1) => x => lerp(ION, ION2, Math.max(0, Math.min(1, (x - x0) / (x1 - x0))));

function roundRect(x, y, w, h, r, n = 8) {
  const pts = [];
  const corners = [[x + w - r, y + r, -Math.PI / 2], [x + w - r, y + h - r, 0], [x + r, y + h - r, Math.PI / 2], [x + r, y + r, Math.PI]];
  corners.forEach(([cx, cy, a0]) => { for (let i = 0; i <= n; i++) { const a = a0 + (i / n) * Math.PI / 2; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } });
  pts.push(pts[0]);
  return pts;
}
// Monoline letters in a box (x, y, w, h).
const L = {
  Z: (x, y, w, h) => [[[x, y], [x + w, y], [x, y + h], [x + w, y + h]]],
  E: (x, y, w, h) => [[[x + w, y], [x, y], [x, y + h], [x + w, y + h]], [[x, y + h / 2], [x + w * 0.82, y + h / 2]]],
  O: (x, y, w, h) => [roundRect(x, y, w, h, Math.min(w, h) * 0.48, 14)],
  N: (x, y, w, h) => [[[x, y + h], [x, y], [x + w, y + h], [x + w, y]]],
  C: (x, y, w, h) => { const p = []; for (let i = 0; i <= 24; i++) { const a = Math.PI * 0.25 + (i / 24) * Math.PI * 1.5; p.push([x + w / 2 + (w / 2) * Math.cos(a), y + h / 2 - (h / 2) * Math.sin(a)]); } return [p]; },
  A: (x, y, w, h) => [[[x, y + h], [x + w / 2, y], [x + w, y + h]], [[x + w * 0.22, y + h * 0.62], [x + w * 0.78, y + h * 0.62]]],
  P: (x, y, w, h) => { const p = [[x, y + h], [x, y], [x + w * 0.55, y]]; for (let i = 0; i <= 12; i++) { const a = -Math.PI / 2 + (i / 12) * Math.PI; p.push([x + w * 0.55 + w * 0.45 * Math.cos(a), y + h * 0.27 + h * 0.27 * Math.sin(a)]); } p.push([x, y + h * 0.54]); return [p]; },
  I: (x, y, w, h) => [[[x + w / 2, y], [x + w / 2, y + h]]],
  T: (x, y, w, h) => [[[x, y], [x + w, y]], [[x + w / 2, y], [x + w / 2, y + h]]],
  L: (x, y, w, h) => [[[x, y], [x, y + h], [x + w, y + h]]]
};
function word(c, text, x, y, w, h, gap, sw, color, opts) {
  let cx = x;
  for (const ch of text) {
    if (ch === ' ') { cx += w * 0.6; continue; }
    const lw = ch === 'I' ? 0 : w;
    L[ch](cx, y, lw, h).forEach(p => stroke(c, p, sw, color, opts));
    cx += lw + gap;
  }
  return cx;
}
function bg(c) {
  for (let y = 0; y < c.H; y++) for (let x = 0; x < c.W; x++) {
    const i = (y * c.W + x) * 3;
    const g = Math.exp(-(((x - c.W * 0.7) / (c.W * 0.55)) ** 2 + ((y - c.H * 0.1) / (c.H * 0.9)) ** 2));
    c.px[i] = 5 + 14 * g; c.px[i + 1] = 7 + 26 * g; c.px[i + 2] = 10 + 34 * g;
  }
}
function png(c, file) {
  const raw = Buffer.alloc((c.W * 3 + 1) * c.H);
  for (let y = 0; y < c.H; y++) {
    raw[y * (c.W * 3 + 1)] = 0;
    for (let x = 0; x < c.W * 3; x++) raw[y * (c.W * 3 + 1) + 1 + x] = Math.max(0, Math.min(255, Math.round(c.px[y * c.W * 3 + x])));
  }
  const crcT = []; for (let n = 0; n < 256; n++) { let k = n; for (let j = 0; j < 8; j++) k = k & 1 ? 0xedb88320 ^ (k >>> 1) : k >>> 1; crcT[n] = k >>> 0; }
  const crc = b => { let r = 0xffffffff; for (const v of b) r = crcT[(r ^ v) & 255] ^ (r >>> 8); return (r ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const cr = Buffer.alloc(4); cr.writeUInt32BE(crc(td)); return Buffer.concat([l, td, cr]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(c.W, 0); ih.writeUInt32BE(c.H, 4); ih[8] = 8; ih[9] = 2; ih[10] = 0; ih[11] = 0; ih[12] = 0;
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
}

// ---------- 1200x630 share image ----------
(function () {
  const c = canvas(1200, 630);
  bg(c);
  // grid
  for (let x = 0; x <= 1200; x += 60) stroke(c, [[x, 0], [x, 630]], 1, [255, 255, 255], { alpha: 0.035 });
  for (let y = 0; y <= 630; y += 60) stroke(c, [[0, y], [1200, y]], 1, [255, 255, 255], { alpha: 0.035 });
  // market line
  let v = 0.55, pts = [], seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i <= 60; i++) { v += (rnd() - 0.47) * 0.07 + Math.sin(i * 0.25) * 0.012; v = Math.max(0.15, Math.min(0.9, v)); pts.push([i * 20, 600 - v * 280]); }
  // area fill under line
  for (let x = 0; x < 1200; x++) {
    const i = Math.min(59, Math.floor(x / 20)), t = (x - i * 20) / 20;
    const yl = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t;
    for (let y = Math.ceil(yl); y < 630; y++) blend(c, x, y, ION, 0.14 * (1 - (y - yl) / (630 - yl)));
  }
  stroke(c, [[0, 600 - 0.48 * 280], [1200, 600 - 0.48 * 280]], 1, MUTE, { alpha: 0.25 });
  const purple = [157, 140, 255];
  const pts2 = pts.map((p, i) => [p[0], p[1] + 40 + Math.sin(i * 0.4) * 18]);
  stroke(c, pts2, 2, purple, { alpha: 0.45 });
  stroke(c, pts, 4, grad(0, 1200), { glow: 10 });
  const head = pts[50];
  for (let r = 0; r < 3; r++) stroke(c, roundRect(head[0] - 9 - r * 10, head[1] - 9 - r * 10, 18 + r * 20, 18 + r * 20, 9 + r * 10, 10), r ? 1.5 : 8, ION, { alpha: r ? 0.25 / r : 1 });
  // mark
  stroke(c, roundRect(80, 80, 96, 96, 24, 10), 2, [255, 255, 255], { alpha: 0.18 });
  stroke(c, [[108, 112], [148, 112], [108, 144], [148, 144]], 9, grad(108, 148), { glow: 6 });
  // wordmark
  word(c, 'ZEON', 206, 92, 46, 54, 26, 7, WHITE);
  word(c, 'CAPITAL', 208, 160, 11, 14, 13, 2.2, MUTE);
  // concept pill
  stroke(c, roundRect(984, 92, 140, 36, 18, 10), 1.5, [244, 193, 93], { alpha: 0.7 });
  word(c, 'CONCEPT', 1003, 103, 9, 14, 6, 2, [244, 193, 93]);
  png(c, process.argv[2] || 'og-image.png');
})();

// ---------- 180x180 icon ----------
(function () {
  const c = canvas(180, 180);
  for (let i = 0; i < c.px.length; i += 3) { c.px[i] = 5; c.px[i + 1] = 7; c.px[i + 2] = 10; }
  stroke(c, [[50, 56], [130, 56], [50, 124], [130, 124]], 15, grad(50, 130), { glow: 5 });
  png(c, process.argv[3] || 'icon-180.png');
})();
