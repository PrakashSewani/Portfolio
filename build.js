// Builds dist/ for Cloudflare Pages (build command: npm run build, output: dist).
// Inlines market.js, the sample portfolios and app.js into dist/index.html,
// copies the self-hosted fonts and static files, and renders the share image and icon.
// SITE_URL is the address the page's link-preview tags point at.
const fs = require('fs');
const { execFileSync } = require('child_process');
const SITE_URL = (process.env.SITE_URL || 'https://pitch.prakashsewani.com').replace(/\/$/, '');
const r = f => fs.readFileSync(f, 'utf8');
const safe = s => s.replace(/<\/script/gi, '<\\/script');
let h = r('src/index.html').split('__SITE__').join(SITE_URL);
const rep = {
  '/*__MARKET_JS__*/': r('src/market.js'),
  '/*__PORTFOLIOS_JS__*/': r('src/portfolios.js'),
  '/*__APP_JS__*/': r('src/app.js')
};
for (const [k, v] of Object.entries(rep)) { if (!h.includes(k)) throw new Error('missing ' + k); h = h.split(k).join(safe(v)); }
fs.rmSync('dist', { recursive: true, force: true });
fs.mkdirSync('dist/fonts', { recursive: true });
fs.writeFileSync('dist/index.html', h);
const fonts = {
  'newsreader.woff2': 'node_modules/@fontsource-variable/newsreader/files/newsreader-latin-standard-normal.woff2',
  'plex-400.woff2': 'node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff2',
  'plex-500.woff2': 'node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-500-normal.woff2',
  'plex-600.woff2': 'node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff2'
};
for (const [to, from] of Object.entries(fonts)) fs.copyFileSync(from, 'dist/fonts/' + to);
for (const f of fs.readdirSync('static')) fs.copyFileSync('static/' + f, 'dist/' + f);
execFileSync(process.execPath, ['og-image.js', 'dist/og-image.png', 'dist/apple-touch-icon.png']);
console.log('built dist/ for', SITE_URL, h.length, 'bytes');
