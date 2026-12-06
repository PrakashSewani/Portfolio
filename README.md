# pitch branch: Zeon Capital concept website

A pitch concept by Prakash Sewani for Zeon Capital. Not an official Zeon Capital site.
This branch has nothing to do with the portfolio; it only reuses the portfolio's Cloudflare Pages project, which builds every branch on its own preview address.

- Preview: https://pitch.portfolio-iox.pages.dev
- Build: `npm run build` → `dist/` (same settings as the portfolio project)
- `/api/quotes`: Pages Function in `functions/api/quotes.js` (Yahoo Finance chart endpoint, unofficial, 20 s cache)
- `?demo=live` forces an open market with simulated, labelled prices; `?demo=closed` forces the closed state.

## Custom domain (pitch.prakashsewani.com)
1. Cloudflare dashboard > Workers & Pages > the portfolio Pages project > Custom domains > Set up a custom domain > `pitch.prakashsewani.com` > Continue > Activate domain.
2. DNS for prakashsewani.com: edit the new `pitch` CNAME so its target is `pitch.portfolio-iox.pages.dev` (keep it proxied). Without this edit the subdomain shows the portfolio.

Link-preview tags point at `https://pitch.prakashsewani.com`. To use another address, change `SITE_URL` in `build.js`.

## Edit
`src/index.html` (layout, copy, styles), `src/portfolios.js` (sample portfolios), `src/app.js` (app-screen mockups, partner dashboard, scroll animation), `src/market.js` (session times, NSE holidays: add 2027 when NSE publishes it). Placeholders to confirm with Zeon are marked with a dashed underline on the page.
