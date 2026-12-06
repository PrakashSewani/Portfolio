// Builds dist/ for Cloudflare Pages (build command: npm run build, output: dist).
// Inlines market.js, GSAP, ScrollTrigger, Lenis and app.js into dist/index.html,
// copies static files and renders the share image and icon.
// SITE_URL is the address the page's link-preview tags point at.
const fs = require('fs');
const { execFileSync } = require('child_process');
const SITE_URL = (process.env.SITE_URL || 'https://pitch.prakashsewani.com').replace(/\/$/, '');
const r = f => fs.readFileSync(f, 'utf8');
const safe = s => s.replace(/<\/script/gi, '<\\/script');
let h = r('src/index.html').split('__SITE__').join(SITE_URL);
const rep = {
  '/*__MARKET_JS__*/': r('src/market.js'),
  '/*__GSAP__*/': r('node_modules/gsap/dist/gsap.min.js'),
  '/*__SCROLLTRIGGER__*/': r('node_modules/gsap/dist/ScrollTrigger.min.js'),
  '/*__LENIS__*/': r('node_modules/lenis/dist/lenis.min.js'),
  '/*__APP_JS__*/': r('src/app.js')
};
for (const [k, v] of Object.entries(rep)) { if (!h.includes(k)) throw new Error('missing ' + k); h = h.split(k).join(safe(v)); }
fs.rmSync('dist', { recursive: true, force: true });
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/index.html', h);
for (const f of fs.readdirSync('static')) fs.copyFileSync('static/' + f, 'dist/' + f);
execFileSync(process.execPath, ['og-image.js', 'dist/og-image.png', 'dist/apple-touch-icon.png']);
console.log('built dist/ for', SITE_URL, h.length, 'bytes');
