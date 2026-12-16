/**
 * The scroll. One loop reads the page position, turns it into a place on the sculpture's timeline
 * and hands the same eased value to the words and to the stage, so they can never drift apart.
 */
import Lenis from 'lenis';

const root = document.documentElement;
const bar = document.querySelector<HTMLElement>('.bar')!;
const canvas = document.querySelector<HTMLCanvasElement>('#stage')!;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $$ = <T extends HTMLElement>(q: string, from: ParentNode = document) => [...from.querySelectorAll<T>(q)];
const clamp = (u: number) => Math.min(1, Math.max(0, u));

/** The sections of the page, with what each one needs while it is on screen. */
let shapesBefore = 0;
const beats = $$('.beat').map((el) => {
  const shapes = el.dataset.shapes!.split(' ').map((entry) => {
    const [name, when] = entry.split(':');
    const [ready, leaving] = when.split('-').map(Number);
    return { name, ready, leaving };
  });
  const beat = {
    el,
    frame: el.firstElementChild as HTMLElement,
    words: $$('.say, .speech', el)[0],
    lit: $$('[data-lit]', el)[0],
    counts: $$('[data-count]', el).map((node) => ({ node, range: node.dataset.count!.split(' ').map(Number) })),
    shapes,
    /** Where this section's first shape sits on the timeline. */
    first: shapesBefore,
    top: 0,
    hold: 1,
  };
  shapesBefore += shapes.length;
  return beat;
});
const names = beats.flatMap((b) => b.shapes.map((s) => s.name));
const panel = names.indexOf('one');

// Speeches light up word by word.
for (const { lit } of beats) {
  if (!lit) continue;
  const words = lit.textContent!.trim().split(/\s+/);
  lit.dataset.words = String(words.length);
  lit.replaceChildren(
    ...words.flatMap((word, n) => {
      const span = document.createElement('span');
      span.textContent = word;
      span.style.setProperty('--n', String(n));
      return [span, ' '];
    }),
  );
}

/** A [ready, leaving] pair of scroll positions per shape. Between two pairs the bars are on their way. */
let marks: number[] = [];
/** The visible height with the address bar showing, and without it. Scrolling changes neither. */
let screen = 1;
let full = 0;
/** How far down the page we are, in full screens: the same spot on every screen size. */
let spot = 0;
function measure() {
  screen = beats[0].frame.offsetHeight;
  for (const b of beats) {
    b.top = b.el.offsetTop;
    b.hold = Math.max(1, b.el.offsetHeight - screen);
  }
  marks = beats.flatMap((b) => b.shapes.flatMap((s) => [b.top + s.ready * b.hold, b.top + s.leaving * b.hold]));

  const before = full;
  full = canvas.clientHeight;
  if (!before || before === full) return;
  // Turned, folded or unfolded: stay on the same slide.
  lenis?.resize();
  if (lenis) lenis.scrollTo(spot * full, { immediate: true, force: true });
  else scrollTo(0, spot * full);
}

/** Scroll position → place on the timeline: 2 is the third shape, 2.5 is halfway to the fourth. */
function timeline(y: number) {
  for (let i = 0; i < names.length; i++) {
    const [ready, leaving] = [marks[i * 2], marks[i * 2 + 1]];
    if (y <= ready) return i === 0 ? 0 : i - 1 + clamp((y - marks[i * 2 - 1]) / Math.max(1, ready - marks[i * 2 - 1]));
    if (y <= leaving) return i;
  }
  return names.length - 1;
}

/** Fade, light up and count the words for this position. */
function speak(y: number, t: number) {
  beats.forEach((b, i) => {
    const before = (b.top - y) / screen;
    const after = (y - b.top - b.hold) / screen;
    if (before > 1.1 || after > 1.1) return;
    b.words.style.setProperty('--in', i === 0 ? '1' : clamp(1 - before / 0.45).toFixed(3));
    b.words.style.setProperty('--out', i === beats.length - 1 ? '0' : clamp(1 + after / 0.2).toFixed(3));
    b.lit?.style.setProperty('--lit', still ? '999' : (clamp(((y - b.top) / b.hold + 0.12) / 0.86) * (Number(b.lit.dataset.words) + 1)).toFixed(2));
    for (const { node, range } of b.counts) {
      const text = String(Math.round(range[0] + (range[1] - range[0]) * clamp(t - b.first)));
      if (node.textContent !== text) node.textContent = text;
    }
  });
}

/** The panel demo: one button per device, the sculpture does the rest. It plays by itself until somebody takes over. */
const demo = { playing: !still, device: 0, due: 0, show: (_: number) => {} };
function showDevices(count: number, choose: (n: number) => void) {
  const field = document.querySelector<HTMLFieldSetElement>('.devices')!;
  demo.show = (n) => {
    demo.device = n % count;
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === demo.device)));
    choose(demo.device);
  };
  const buttons = Array.from({ length: count }, (_, n) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = String(n + 1);
    button.setAttribute('aria-label', `Device ${n + 1}`);
    button.setAttribute('aria-pressed', String(n === 0));
    button.addEventListener('click', () => {
      demo.playing = false; // Safari does not focus a button that is clicked
      demo.show(n);
    });
    return button;
  });
  field.addEventListener('focusin', () => (demo.playing = false));
  field.append(...buttons);
  field.hidden = false;
}

/** The page is complete without the stage. It loads after everything else, and only where WebGL runs well. */
async function raiseStage() {
  if (document.readyState !== 'complete') await new Promise((done) => addEventListener('load', done, { once: true }));
  const [{ createStage }, { DEVICES }] = await Promise.all([
    import('./stage'),
    import('./shapes'),
    document.fonts.load('800 100px "Schibsted Grotesk Variable"'),
  ]);
  const frames = beats.flatMap((b) => b.shapes.map(() => b.frame));
  const stage = createStage(canvas, names, frames, still);
  // Everything that changes the height of the words comes before the stage measures the room they leave.
  $$('.staged').forEach((line) => (line.hidden = false));
  showDevices(DEVICES.length, stage.setDevice);
  await stage.prepare();
  return stage;
}

const lenis = still ? null : new Lenis({ lerp: 0.085 });
// The script can run before the stylesheet has applied, so measure again whenever the layout changes.
new ResizeObserver(measure).observe(document.querySelector('main')!);
measure();

let stage: Awaited<ReturnType<typeof raiseStage>> | null = null;
let lightsUp = 0;
let t = timeline(scrollY);
let previous = performance.now();
let touched = previous;

// The loop starts now, not when the stage is ready: Lenis owns the wheel from here on.
function frame(ms: number) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0, ms - previous) / 1000);
  previous = ms;
  if (ms - touched > 30_000) return; // nobody is moving: stop drawing and save the battery
  lenis?.raf(ms);
  if (canvas.clientHeight === full) spot = scrollY / full; // not while a fold is being measured
  const target = timeline(scrollY);
  t = still ? Math.round(target) : t + (target - t) * (1 - Math.exp(-dt * 11));
  if (Math.abs(target - t) < 0.0005) t = target;
  speak(scrollY, t);
  root.classList.toggle('at-top', scrollY < screen * 0.6);
  if (!stage) return;
  if (!demo.playing || Math.abs(t - panel) > 0.02) demo.due = ms + 1400;
  else if (ms > demo.due) {
    demo.show(demo.device + 1);
    demo.due = ms + 2200;
  }
  const grown = Math.min(full - screen, Math.max(0, innerHeight - screen));
  const house = stage.render(t, dt, ms / 1000, still ? 1 : clamp((ms - lightsUp) / 1800), grown);
  root.classList.toggle('house', house > 0.5);
  bar.style.setProperty('--house', house.toFixed(2));
}
requestAnimationFrame(frame);

raiseStage().then(
  (ready) => {
    stage = ready;
    lightsUp = touched = performance.now();
    root.classList.add('live');
  },
  (error) => console.warn('Showing the words without the stage.', error),
);

for (const event of ['scroll', 'pointermove', 'pointerdown', 'keydown', 'resize']) {
  addEventListener(event, () => (touched = performance.now()), { passive: true });
}

// The canvas changes size when the screen is turned, folded or split, and never for the address bar.
let settle = 0;
new ResizeObserver(() => {
  stage?.fit();
  clearTimeout(settle);
  settle = window.setTimeout(() => stage?.resize(), 120);
}).observe(canvas);

if (!still) {
  addEventListener('pointermove', (e) => e.pointerType === 'mouse' && stage?.point(e.clientX, e.clientY), { passive: true });
  root.addEventListener('pointerleave', () => stage?.leave());
  addEventListener('click', (e) => stage?.strike(e.clientX, e.clientY, performance.now() / 1000));
}

// Going to a section is something a button does, not an address.
for (const button of $$('[data-to]')) {
  button.addEventListener('click', () => {
    const section = document.getElementById(button.dataset.to!)!;
    if (lenis) lenis.scrollTo(section, { duration: 1.8, easing: (u) => (u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2) });
    else section.scrollIntoView();
    section.focus({ preventScroll: true }); // the next Tab continues from there
  });
}

const copy = document.querySelector<HTMLButtonElement>('#copy')!;
copy.addEventListener('click', async () => {
  await navigator.clipboard.writeText('contact@prakashsewani.com');
  copy.textContent = 'Email copied';
  setTimeout(() => (copy.textContent = 'Copy email'), 2000);
});
