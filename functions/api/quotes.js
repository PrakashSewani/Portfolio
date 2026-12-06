// Cloudflare Pages Function at /api/quotes. Same code as worker/quotes-worker.js.
/**
 * Zeon Capital concept: quotes proxy for the site's ticker.
 *
 * Quotes handler (Cloudflare Workers, free plan is enough) that the site calls
 * for prices. Browsers can't call Yahoo Finance directly (no CORS headers),
 * so this fetches Yahoo's public chart endpoint server-side, trims the result
 * to what the ticker needs, caches it for 20 seconds and adds CORS headers.
 *
 * Response shape (the site accepts this from any backend, so it can later
 * point at a licensed feed, e.g. one from Dhankirti Wealth, without changes):
 *   { "asOf": "2026-12-07T05:01:22.000Z",
 *     "source": "Yahoo Finance (unofficial)",
 *     "quotes": [ { "symbol": "RELIANCE.NS", "price": 0, "change": 0, "changePct": 0, "currency": "INR" } ] }
 *
 * LIMITS, read before using this beyond a pitch:
 *  - Yahoo's endpoint is unofficial and undocumented. It can change or block
 *    traffic at any time, and its terms don't allow commercial redistribution.
 *  - Showing real-time NSE/BSE prices on a public commercial site needs a data
 *    licence from the exchange (or a licensed vendor). For production, use the
 *    market data feed of the broker partner or a licensed vendor instead.
 *
 * worker/index.js mounts this at /api/quotes on the same site, so the page
 * needs no extra setting. It can also run on its own as a separate Worker;
 * then point ZEON_CONFIG.quotesEndpoint in src/index.html at its URL.
 */

const ALLOWED_ORIGINS = ['*']; // tighten to the site's origin before sharing widely
const CACHE_SECONDS = 20;
const MAX_SYMBOLS = 25;
const SYMBOL_RE = /^[\^A-Z0-9&.\-]{1,20}$/;

const handler = {
  async fetch(request, env, ctx) {
    const origin = request.headers.get('Origin') || '*';
    const cors = {
      'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes('*') || ALLOWED_ORIGINS.includes(origin) ? (ALLOWED_ORIGINS.includes('*') ? '*' : origin) : 'null',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Vary': 'Origin'
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (request.method !== 'GET') return new Response('Method not allowed', { status: 405, headers: cors });

    const url = new URL(request.url);
    const symbols = (url.searchParams.get('symbols') || '')
      .split(',').map(s => s.trim().toUpperCase()).filter(s => SYMBOL_RE.test(s)).slice(0, MAX_SYMBOLS);
    if (!symbols.length) return json({ error: 'symbols required' }, 400, cors);

    const cacheKey = new Request('https://cache.zeon/quotes?s=' + symbols.join(','));
    const cache = caches.default;
    const hit = await cache.match(cacheKey);
    if (hit) return withHeaders(hit, cors);

    const results = await Promise.all(symbols.map(fetchOne));
    const body = {
      asOf: new Date().toISOString(),
      source: 'Yahoo Finance (unofficial)',
      quotes: results.filter(Boolean)
    };
    const res = json(body, body.quotes.length ? 200 : 502, { 'Cache-Control': 'public, max-age=' + CACHE_SECONDS });
    if (body.quotes.length) ctx.waitUntil(cache.put(cacheKey, res.clone()));
    return withHeaders(res, cors);
  }
};
export const onRequest = (context) => handler.fetch(context.request, context.env, context);

async function fetchOne(symbol) {
  try {
    const r = await fetch('https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(symbol) + '?range=1d&interval=5m', {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; quotes-proxy)' },
      cf: { cacheTtl: CACHE_SECONDS }
    });
    if (!r.ok) return null;
    const data = await r.json();
    const meta = data && data.chart && data.chart.result && data.chart.result[0] && data.chart.result[0].meta;
    if (!meta || typeof meta.regularMarketPrice !== 'number') return null;
    const prev = meta.chartPreviousClose ?? meta.previousClose;
    const change = typeof prev === 'number' ? meta.regularMarketPrice - prev : null;
    return {
      symbol,
      price: meta.regularMarketPrice,
      change,
      changePct: change !== null && prev ? (change / prev) * 100 : null,
      currency: meta.currency || 'INR',
      marketTime: meta.regularMarketTime ? new Date(meta.regularMarketTime * 1000).toISOString() : null
    };
  } catch (e) {
    return null;
  }
}

function json(obj, status, headers) {
  return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', ...headers } });
}
function withHeaders(res, extra) {
  const r = new Response(res.body, res);
  for (const [k, v] of Object.entries(extra)) r.headers.set(k, v);
  return r;
}
