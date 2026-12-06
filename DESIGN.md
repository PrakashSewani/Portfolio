> **Chapters version** (branch `redesign/chapters`). Same content as the dark scroll story, different take:
> the page moves through three colours, midnight, cobalt (#1d2bf5) and sun yellow (#ffd23f), on one fixed
> backdrop that crossfades as you scroll. Mona Sans throughout, with its width axis driven by the scroll:
> the name squeezes and splits off both edges, two rows of big words slide past each other, results show
> one number per screen, projects come toward you out of the dark one at a time, project names stretch
> wide on hover, and the email widens to fill the screen. App windows stay neutral dark.

# DESIGN.md — Scroll story

The home page is one continuous scroll that shows the work instead of describing it. Each section
gets one moment, and the moment is the thing itself: the name, the sentence, the platform, the
numbers, the projects.

## Idea

Product-launch pacing for an engineer's work. A visitor should understand who this is in the first
screen, and by the end should have watched four systems run.

1. **Hero.** The name at full width in silver, with "Open to new roles" beside the email. The blue
   glow drifts after a mouse pointer. Scrolling pins the hero and pushes the camera through the name.
2. **Statement.** One sentence about the day job, lit word by word as you scroll.
3. **The platform.** A config file on the left; the property panel it produces assembles on the
   right, then multiplies into the eight device types it serves. Three numbered captions step
   through the story as you scroll, lighting one at a time.
4. **Results.** The page opens into white through a growing circle; three numbers count up.
5. **Projects.** A horizontal reel of four projects, with a small pill along the bottom naming the
   project you are on. Each project is shown as the app it is, in the same window chrome as the
   platform scene, and plays a short loop: NexusRelay's gateway console routing requests and then
   failing closed when Redis drops, a pull request reviewed by three Jury Forge reviewers,
   CodeAtlas cloning, indexing and streaming six specialists, and Class-Spy's hover card in VS Code.
6. **More.** The other projects fly in as small tiles, with a link to the full index.
7. **Contact.** The email address, large, sharpening into focus.

## Principles

- One moment per section. Nothing moves that is not the subject of that section.
- Show the work. Drawings explain the real architecture of each project, using the project's own terms.
- Contributions first. Headlines say what I built and decided; the employer is named once, in small
  type in the contact footer. Each project shows what I owned and two decisions, taken from its
  content file.
- Black, silver and one blue. Blue means live, moving or clickable.
- Every scene has a complete static layout. Motion is added on top, never required to read the page.

## Tokens (dark only)

All colours live in `src/styles/tokens.css`; `scripts/check-tokens.mjs` fails the build if a
declared text pair drops below WCAG AA.

| Token | Value | Use |
| --- | --- | --- |
| `--bg` | `#000000` | page |
| `--raised`, `--raised-2` | `#161617`, `#1d1d1f` | panels, drawings, tiles |
| `--ink` | `#f5f5f7` | text |
| `--muted`, `--faint` | `#a1a1a6`, `#8e8e93` | secondary text |
| `--signal` | `#2997ff` | links, live parts of drawings, in-progress status |
| `--action` | `#0071e3` | the one filled button |
| `--ok`, `--alarm` | `#30d158`, `#ff453a` | healthy and failed states inside drawings |

The results section is the single light surface (`#ffffff` with `#1d1d1f` text).

## Type

Geist for everything, Geist Mono for code. Display sizes are tight (letter-spacing −0.045 to −0.05em,
line-height under 1); body text stays at 17 px with a 44 ch measure. Headline silver is a vertical
gradient from white to `--faint`, used only on the name, section titles and the email.

## Motion

- GSAP ScrollTrigger, all set up in `useHomeScroll` (`src/lib/scroll.ts`) inside one `gsap.context`
  that is reverted on unmount, so client-side navigation leaves nothing behind.
- Initial hidden states are set in JavaScript only. Without JavaScript, or with
  `prefers-reduced-motion: reduce`, the page renders fully laid out and static.
- Layout that only exists while animating is gated: `.home.is-animated` (horizontal reel) and
  `.stage.anim` (tiles stacked over the panel).
- The platform scene pins only on wide screens (`matchMedia`); on phones its parts reveal in place.
- Project drawings loop only while at least 15 % visible (`useLoop`, IntersectionObserver).

## Phones

Below 900 px every two-column scene stacks, drawings sit above their text, and the reel scrolls
vertically when motion is off. Below 600 px the longer "why" paragraph in each project is hidden and
the device tiles drop to two columns.

## Banned

- A second accent colour; decorative gradients beyond the silver headline and the two blue glows.
- Invented numbers, outcomes, clients or testimonials. The client company is not named.
- The phone number, anywhere.
- Motion that is required to read content.

## Quality bars

- Keyboard complete; visible focus; skip link; every drawing has an accessible name or is hidden
  from assistive tech with the same information in text beside it.
- Lighthouse accessibility, best practices and SEO 100.
- `npm run check` and `npm run build` pass before every push.
