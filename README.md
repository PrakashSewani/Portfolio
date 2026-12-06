# Prakash Sewani — Portfolio

[prakashsewani.com](https://prakashsewani.com) · **Software engineer, every layer of the system.**

A static React 19 + Vite site told as one long scroll. The name fills the screen and flies past you,
a single sentence lights up word by word, a config file builds a live property panel, the results
section opens as a white circle, and four projects slide past sideways, each with its own animated
drawing of how it works. The other projects and a searchable index sit behind them. The design
contract is [`DESIGN.md`](./DESIGN.md).

## Stack

- **React 19** + **TypeScript**, **Vite 6**. No UI framework.
- **GSAP** (ScrollTrigger, MotionPathPlugin) drives every scroll scene and project drawing. Scenes
  live in `src/lib/scroll.ts`; drawings loop only while on screen (`src/lib/loop.ts`).
- Plain CSS on a single dark token map (`src/styles/tokens.css`).
- Fonts are self-hosted through `@fontsource` (Geist and Geist Mono, variable).
- Hosted on **Cloudflare Pages** as a plain static site (`npm run build` → `dist/`).

## Run it

Node **≥ 22.18** (`.nvmrc` pins it; the tests import TypeScript sources directly).

```bash
npm install
npm run dev      # http://localhost:3000
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run build` | `vite build`, then `scripts/prerender.mjs` |
| `npm run preview` | Serve the built `dist/` |
| `npm run lint` | `tsc --noEmit` |
| `npm test` | `node --test tests/*.test.mjs` (content contract, cold-start readout) |
| `npm run check:tokens` | WCAG AA contrast gate |
| `npm run check` | lint + tokens + tests |
| `npm run normalize` | Rewrite `content/projects/*.json` in canonical form |
| `node scripts/brand-assets.mjs` | Regenerate the favicons and the social card. The card needs Edge or Chrome, or pass `--card-svg=card.svg` and render that SVG with any renderer |

## Structure

```
content/projects/*.json     the single source of truth for every project
src/
  App.tsx, main.tsx         routes: /, /projects, /projects/<slug>, anything else → not found
  components/
    LayerMark.tsx           the five-plane mark used on case pages and the index
    Figures.tsx             drawn case figures (inline SVG)
    Palette.tsx, Icons.tsx
    site/                   Header, MobileNav, Footer
    home/                   Hero, Statement, Platform, Impact, Reel, More, Contact
    visuals/                animated project drawings: Nexus, Jury, Atlas, Spy
  pages/                    Home, ProjectIndex, ProjectCase, NotFound
  data/                     projects.ts (validated content + derived counts), layers.ts,
                            principles.ts, profile.ts
  lib/                      projects.js (+ .d.ts, the schema), router.tsx, scroll.ts (home scenes), loop.ts (drawing loops), boot.ts, motion.ts, meta.ts
  styles/                   tokens, base, shell, home, figures, case, index
scripts/
  prerender.mjs             post-build: per-project HTML, /projects, sitemap.xml, measured script weight
  check-tokens.mjs, load-content.mjs, normalize-content.mjs, brand-assets.mjs
tests/                      content.test.mjs, boot.test.mjs
```

## Content model

`content/projects/<slug>.json` is the only description of a project; the filename must equal the
slug. The schema (`src/lib/projects.js`) rejects unknown keys, so a typo fails the build.

Required: `slug`, `title`, `summary`, `status` (`shipped | in-progress | archived`), `stack`, `links`,
and `layers`: one or more of `machine | infrastructure | software | intelligence | interface`, primary
first. The layers decide where a project shows up in the hero counts, the Layers section, the mark
and the filters.

Optional fields, and what each one adds to the case page:

| Field | Adds |
| --- | --- |
| `kicker` | `"Category / subcategory"` line; the category also labels the bench tile |
| `year` | the year everywhere the project is listed |
| `challenge` | **Problem** |
| `invariant` | **Invariant**: the one rule the system never breaks, in the project's own terms |
| `decisions` | **Approach** |
| `specimen` | **How it works**: a drawn figure, if `Figures.tsx` has a drawing for its `kind` |
| `evidence` | **Facts** (label/value pairs: releases, licence, distribution, measured outcomes) |
| `ownership` | **My part** |
| `featured`, `order` | case-file selection and ordering |

In `npm run dev`, every missing field on a case page shows a dashed "content slot" naming the field
to add. Production builds never show it.

`featured: true` puts a project in the six case files on the home page. Exactly six are expected, they
come first in `order`, each needs `kicker`, `invariant`, `challenge`, `decisions`, `evidence`,
`ownership` and a drawn `specimen`, and between them they cover all five layers (the tests check all
of this).

Adding a project is one file. The home page, bench, index, palette, case pages, prerendered HTML and
sitemap all read it.

## Honest numbers

Every figure on the home page comes from real work: the three results, the team size and the
project facts are the same ones on the resume and in the content files. The project drawings and the
property panel are illustrations of how each system works, not live data. They are hidden from
screen readers, and the text beside each one says the same thing in words. Every count is derived from the content files. The footer's script weight is
measured by the prerender step after bundling.

## Deploy

Cloudflare Pages, Git-integrated: build command `npm run build`, output directory `dist`, Node 22.18+.
Unknown paths fall back to `index.html` (there is deliberately no `404.html`, which would disable that
fallback); `/projects` and `/projects/<slug>` are served from their prerendered files. The footer
links the build's commit when `CF_PAGES_COMMIT_SHA` is set.

## License

Personal project. All rights reserved.
