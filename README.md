# Prakash Sewani — Portfolio

[prakashsewani.com](https://prakashsewani.com)

One page, one sculpture. 675 metal bars spell my name, break apart, and rebuild themselves as each
piece of work while you scroll. 675 is a real number: it was our defect index before we brought it
down to 91, and on that slide 584 of the bars fall off.

## Run it

Node 22.18 or newer.

```bash
npm install
npm run dev      # http://localhost:3000
npm run check    # types and tests
npm run build    # dist/
```

## How it works

| File | What it does |
| --- | --- |
| `index.html` | All the words. The page is complete and readable without JavaScript. |
| `src/main.ts` | The scroll loop: page position → place on a timeline, shared by the words and the stage. |
| `src/shapes.ts` | Every shape the bars take. Pure maths, so the tests can count the bars. |
| `src/stage.ts` | The WebGL scene: metal, mirror floor, camera, and a lighting plan per shape. |
| `src/style.css` | Type and layout. The build puts it inside each page (`vite.config.ts`). |
| `404.html` | What Cloudflare shows for an address that does not exist. |

three.js draws the stage and Lenis smooths the wheel. There is no framework: the content is static.

## Change something

- **Words:** edit `index.html`.
- **When a shape appears:** `data-shapes="wall:0-0.1 lit:0.6-1"` on a section means the wall holds for
  the first 10% of that section, then turns into the lit wall, which holds from 60% to the end.
  `--len` is the section's length in screens.
- **Which side it stands on:** `data-side="left"` on a section's frame. Leave it out for right. `center`
  is made for the planet.
- **A new shape:** write a function in `shapes.ts` that returns exactly 675 bars, then give it a name
  in `build()` and a mood in `MOODS` (both in `stage.ts`). The tests fail if either is missing.
- **Lettering:** put `data-trace="name"` on any text and the bars will copy it.
- **The panel demo:** each entry in `DEVICES` (`shapes.ts`) is one device and one button. The
  headline says eight, so change it too.

## Deploy

Cloudflare Pages, Git-integrated: build command `npm run build`, output directory `dist`.
`public/_redirects` sends the old `/projects/...` links to the home page.

## License

Personal project. All rights reserved.
