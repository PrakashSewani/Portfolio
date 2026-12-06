#!/usr/bin/env node
/**
 * brand-assets.mjs: regenerate the favicon set and the social card from one source of truth, the
 * mark (five stacked planes, src/components/LayerMark.tsx) in the site's black and blue.
 *
 *   node scripts/brand-assets.mjs                  icons, plus the card if Edge/Chrome is installed
 *   node scripts/brand-assets.mjs --card-svg=x.svg also write the card as SVG, for any SVG renderer
 *
 * The icons are rasterised in-process (headless browsers refuse windows small enough for a 16 px
 * favicon). The social card is one SVG; with a browser it is screenshotted inside a page that loads
 * Geist from node_modules. Set BROWSER=<path> to override the browser lookup.
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { crc32, deflateSync } from 'node:zlib';
import { ROOT } from './load-content.mjs';

const PUBLIC = path.join(ROOT, 'public');
const FONT = (pkg, file) => pathToFileURL(path.join(ROOT, 'node_modules', pkg, 'files', file)).href;

const CANDIDATES = [
  process.env.BROWSER,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);
const browser = CANDIDATES.find((p) => existsSync(p));
const cardSvgArg = process.argv.find((a) => a.startsWith('--card-svg='))?.slice('--card-svg='.length);

// Tokens (src/styles/tokens.css).
const BG = '#f3f4f6';
const INK = '#11141a';
const MUTED = '#4a515c';
const SIGNAL = '#ff5a1f';
const OK = '#138a3d';
/** The icon tile is ink, so the orange mark reads on light and dark browser tabs alike. */
const TILE_BG = '#11141a';
const PLANE_FILL = '#ffffff';
const PLANE_STROKE = '#9aa1ab';

/** A colour scaled toward black: opaque, so lower planes never show through the ones above. */
const shade = (h, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');

/** SIGNAL faded toward BG, for the lower planes of the icon. */
const fade = (k) => '#' + [1, 3, 5].map((i) => parseInt(SIGNAL.slice(i, i + 2), 16)).map((c) => Math.round(c * k).toString(16).padStart(2, '0')).join('');

// ---------------------------------------------------------------------------------------------
// The icon: the mark redrawn for small sizes. A solid top plane sits over the front edges of the
// planes beneath it. Tab sizes (the SVG, 16, 32, 48) get three layers, because five outlines blur
// into one block at 16 px; app-icon sizes (180, 192, 512) get all five.

const TILE = 64;
const TILE_R = 13;

function iconGeometry(layers) {
  const hw = 23;
  const hh = 11.5;
  const step = layers >= 5 ? 7.4 : 11;
  const stroke = layers >= 5 ? 3.4 : 4.8;
  const height = 2 * hh + (layers - 1) * step;
  const cy0 = (TILE - height) / 2 + hh; // centre of the solid top plane
  const lips = Array.from({ length: layers - 1 }, (_, k) => cy0 + (k + 1) * step);
  return { cx: TILE / 2, hw, hh, cy0, stroke, lips };
}

const r2 = (n) => Math.round(n * 100) / 100;

/** Lower planes step down in brightness, so the stack reads as depth rather than three equal lines. */
const lipColour = (k, n) => fade(1 - ((k + 1) / n) * 0.42);

const markSvg = (layers = 3) => {
  const { cx, hw, hh, cy0, stroke, lips } = iconGeometry(layers);
  const top = `<path d="M${r2(cx)} ${r2(cy0 - hh)}L${r2(cx + hw)} ${r2(cy0)}L${r2(cx)} ${r2(cy0 + hh)}L${r2(cx - hw)} ${r2(cy0)}Z" fill="${SIGNAL}"/>`;
  const rest = lips
    .map((cy, k) => `<path d="M${r2(cx - hw)} ${r2(cy)}L${r2(cx)} ${r2(cy + hh)}L${r2(cx + hw)} ${r2(cy)}" fill="none" stroke="${lipColour(k, lips.length)}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"/>`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${TILE} ${TILE}"><rect width="${TILE}" height="${TILE}" rx="${TILE_R}" fill="${TILE_BG}"/>${top}${rest}</svg>`;
};

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const inRoundedSquare = (x, y) => {
  if (x < 0 || y < 0 || x > TILE || y > TILE) return false;
  const cx = Math.min(Math.max(x, TILE_R), TILE - TILE_R);
  const cy = Math.min(Math.max(y, TILE_R), TILE - TILE_R);
  return Math.hypot(x - cx, y - cy) <= TILE_R;
};
const distToSegment = (px, py, ax, ay, bx, by) => {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
};

function colourAt(x, y, g, maskable) {
  if (maskable) {
    // Full-bleed square; the mark shrinks into the 80% safe zone that launchers crop to.
    if (x < 0 || y < 0 || x > TILE || y > TILE) return null;
    x = TILE / 2 + (x - TILE / 2) / 0.72;
    y = TILE / 2 + (y - TILE / 2) / 0.72;
  } else if (!inRoundedSquare(x, y)) return null;
  if (Math.abs(x - g.cx) / g.hw + Math.abs(y - g.cy0) / g.hh <= 1) return SIGNAL;
  for (const [k, cy] of g.lips.entries()) {
    const d = Math.min(distToSegment(x, y, g.cx - g.hw, cy, g.cx, cy + g.hh), distToSegment(x, y, g.cx, cy + g.hh, g.cx + g.hw, cy));
    if (d <= g.stroke / 2) return lipColour(k, g.lips.length);
  }
  return TILE_BG;
}

function rasterise(size, layers, maskable = false) {
  const g = iconGeometry(layers);
  const SS = 6;
  const px = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let a = 0;
      let r = 0;
      let gg = 0;
      let b = 0;
      for (let sy = 0; sy < SS; sy += 1) {
        for (let sx = 0; sx < SS; sx += 1) {
          const c = colourAt(((x + (sx + 0.5) / SS) / size) * TILE, ((y + (sy + 0.5) / SS) / size) * TILE, g, maskable);
          if (!c) continue;
          const [cr, cg, cb] = hex(c);
          a += 1;
          r += cr;
          gg += cg;
          b += cb;
        }
      }
      const o = (y * size + x) * 4;
      if (a) {
        px[o] = Math.round(r / a);
        px[o + 1] = Math.round(gg / a);
        px[o + 2] = Math.round(b / a);
      }
      px[o + 3] = Math.round((a / (SS * SS)) * 255);
    }
  }
  return encodePng(size, size, px);
}

function encodePng(w, h, rgba) {
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y += 1) {
    raw[y * (w * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** A .ico is a small directory around PNG payloads, which every current browser accepts. */
function buildIco(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(entries.length, 4);
  let offset = 6 + entries.length * 16;
  const dir = [];
  for (const { size, png } of entries) {
    const e = Buffer.alloc(16);
    e.writeUInt8(size >= 256 ? 0 : size, 0);
    e.writeUInt8(size >= 256 ? 0 : size, 1);
    e.writeUInt16LE(1, 4);
    e.writeUInt16LE(32, 6);
    e.writeUInt32LE(png.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += png.length;
    dir.push(e);
  }
  return Buffer.concat([header, ...dir, ...entries.map((e) => e.png)]);
}

// ---------------------------------------------------------------------------------------------
// The social card: the name, what I build, and the mark drawn large in the hero's blue glow.

/** Same geometry as LayerMark.tsx: plane i = 0 is the bottom (Machine), in a 40 x 40 box. */
const markPlanes = () =>
  [0, 1, 2, 3, 4].map((i) => {
    const y = 3.2 + (4 - i) * 5.6;
    return `M20 ${r2(y)}L37 ${r2(y + 6.2)}L20 ${r2(y + 12.4)}L3 ${r2(y + 6.2)}Z`;
  });

export function cardSvg() {
  const planes = markPlanes()
    .map((d, i) =>
      i === 4
        ? `<path d="${d}" fill="url(#top)" stroke="${SIGNAL}" stroke-width="0.16" stroke-linejoin="round"/>`
        : `<path d="${d}" fill="${PLANE_FILL}" stroke="${PLANE_STROKE}" stroke-width="0.12" stroke-linejoin="round"/>`,
    )
    .join('');
  const text = (x, y, size, weight, fill, body, extra = '', family = 'Geist') =>
    `<text x="${x}" y="${y}" font-family="${family}" font-size="${size}" font-weight="${weight}" fill="${fill}"${extra}>${body}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<defs>
<radialGradient id="glow" cx="905" cy="300" r="430" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${SIGNAL}" stop-opacity=".22"/><stop offset=".45" stop-color="${SIGNAL}" stop-opacity=".06"/><stop offset="1" stop-color="${SIGNAL}" stop-opacity="0"/></radialGradient>
<linearGradient id="top" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff8a5c"/><stop offset="1" stop-color="${SIGNAL}"/></linearGradient>
<linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${BG}" stop-opacity="0"/><stop offset="1" stop-color="${BG}"/></linearGradient>
</defs>
<rect width="1200" height="630" fill="${BG}"/>
<rect width="1200" height="630" fill="url(#glow)"/>
<g transform="translate(725 115) scale(9)">${planes}</g>
<circle cx="80" cy="96" r="6" fill="${OK}"/>
${text(98, 104, 24, 500, MUTED, 'Open to new roles')}
${text(72, 228, 118, 760, INK, 'Prakash', ' letter-spacing="-4" font-stretch="80%"', 'Bricolage Grotesque')}
${text(72, 330, 118, 760, '#c43a00', 'Sewani', ' letter-spacing="-4" font-stretch="80%"', 'Bricolage Grotesque')}
${text(76, 412, 31, 500, INK, 'I build the real-time interfaces')}
${text(76, 452, 31, 500, INK, 'engineers use to configure')}
${text(76, 492, 31, 500, INK, 'industrial devices.')}
${text(76, 566, 24, 500, MUTED, 'Senior software engineer')}
${text(1124, 566, 24, 500, MUTED, 'prakashsewani.com', ' text-anchor="end"')}
</svg>`;
}

const cardHtml = (svg) => `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:'Geist';font-weight:100 900;src:url('${FONT('@fontsource-variable/geist', 'geist-latin-wght-normal.woff2')}') format('woff2-variations')}
@font-face{font-family:'Bricolage Grotesque';font-weight:200 800;font-stretch:75% 100%;src:url('${FONT('@fontsource-variable/bricolage-grotesque', 'bricolage-grotesque-latin-wdth-normal.woff2')}') format('woff2-variations')}
*{margin:0}body{width:1200px;height:630px;background:${BG};overflow:hidden}svg{display:block}
</style></head><body>${svg}</body></html>`;

async function shot(tmp, name, html, width, height, outFile) {
  const htmlPath = path.join(tmp, `${name}.html`);
  await writeFile(htmlPath, html);
  execFileSync(
    browser,
    [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      `--window-size=${width},${height}`,
      `--screenshot=${outFile}`,
      pathToFileURL(htmlPath).href,
    ],
    { stdio: 'ignore', timeout: 60_000 },
  );
}

await mkdir(PUBLIC, { recursive: true });
await writeFile(path.join(PUBLIC, 'favicon.svg'), markSvg(3) + '\n');

/** [file, size, layers, maskable]: three layers where the icon is tab-sized, all five where it has room. */
const pngs = [
  ['favicon-16x16.png', 16, 3],
  ['favicon-32x32.png', 32, 3],
  ['apple-touch-icon.png', 180, 5],
  ['android-chrome-192x192.png', 192, 5],
  ['android-chrome-512x512.png', 512, 5],
  ['maskable-512x512.png', 512, 5, true],
];
for (const [file, size, layers, maskable] of pngs) await writeFile(path.join(PUBLIC, file), rasterise(size, layers, maskable));
await writeFile(path.join(PUBLIC, 'favicon.ico'), buildIco([16, 32, 48].map((size) => ({ size, png: rasterise(size, 3) }))));

const svg = cardSvg();
if (cardSvgArg) await writeFile(cardSvgArg, svg);
if (browser) {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'brand-'));
  await shot(tmp, 'og', cardHtml(svg), 1200, 630, path.join(PUBLIC, 'og-image.png'));
  console.log(`icons and social card written to public/ (card rendered with ${path.basename(browser)})`);
} else {
  console.log('icons written to public/. No Edge/Chrome found, so og-image.png was left as it is; render the --card-svg output instead.');
}
