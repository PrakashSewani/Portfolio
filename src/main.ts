/**
 * The scroll. One loop reads the page position, turns it into a place on the sculpture's timeline
 * and hands the same eased value to the words and to the stage, so they can never drift apart.
 */
import Lenis from 'lenis';

const root = document.documentElement;
const bar = document.querySelector<HTMLElement>('.bar')!;
const browserBar = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!;
const canvas = document.querySelector<HTMLCanvasElement>('#stage')!;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $$ = <T extends HTMLElement>(q: string, from: ParentNode = document) => [...from.querySelectorAll<T>(q)];
const clamp = (u: number) => Math.min(1, Math.max(0, u));

// From here on the sections share one stage and change in place (style.css). Without this script they are a normal page.
root.classList.add('talk');

/** The sections of the page, with what each one needs while it is on screen. */
let shapesBefore = 0;
const beats = $$('.beat').map((el) => {
  const shapes = el.dataset.shapes!.split(' ').map((entry) => {
    const [name, when] = entry.split(':');
    const [ready, leaving] = when.split('-').map(Number);
    return { name, ready, leaving };
  });
  const lit = $$('[data-lit]', el)[0];
  const beat = {
    el,
    frame: el.firstElementChild as HTMLElement,
    lit,
    /** How many words there are to light up, and how far the light has come. */
    words: lit ? setWords(lit, lit.textContent!) : 0,
    read: 0,
    counts: $$('[data-count]', el).map((node) => ({ node, range: node.dataset.count!.split(' ').map(Number) })),
    shapes,
    /** Where this section's shapes sit on the timeline. */
    first: shapesBefore,
    last: shapesBefore + shapes.length - 1,
    /** The scroll positions between which it is pinned. */
    top: 0,
    end: 1,
  };
  shapesBefore += shapes.length;
  return beat;
});
type Beat = (typeof beats)[number];
const names = beats.flatMap((b) => b.shapes.map((s) => s.name));
const panel = names.indexOf('one');

/** Put each word of a text in a span of its own. Gives back how many there are. */
function setWords(el: HTMLElement, text: string) {
  const words = text.split(/\s+/).filter(Boolean);
  el.replaceChildren(
    ...words.flatMap((word, n) => {
      const span = document.createElement('span');
      span.textContent = word;
      span.style.setProperty('--n', String(n));
      return [span, ' '];
    }),
  );
  return words.length;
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
    b.end = b.top + Math.max(1, b.el.offsetHeight - screen);
  }
  // Two neighbours are pinned together for a while. That is the hand-over; what a section does is timed between its two.
  marks = beats.flatMap((b, i) => {
    const from = beats[i - 1]?.end ?? b.top;
    const to = beats[i + 1]?.top ?? b.end;
    return b.shapes.flatMap((s) => [from + s.ready * (to - from), from + s.leaving * (to - from)]);
  });

  const before = full;
  full = canvas.clientHeight;
  if (!before || before === full) return;
  // Turned, folded or unfolded: stay on the same slide.
  lenis?.resize();
  if (lenis) lenis.scrollTo(spot * full, { immediate: true, force: true });
  else scrollTo(0, spot * full);
}

/**
 * Scroll position → place on the timeline: 2 is the third shape, 2.5 is halfway to the fourth. The second number runs
 * from 0 to 1 while a shape stands, and back to 0 on the way to the next.
 */
function timeline(y: number): [number, number] {
  for (let i = 0; i < names.length; i++) {
    const [ready, leaving] = [marks[i * 2], marks[i * 2 + 1]];
    if (y < ready) {
      const f = i === 0 ? 1 : clamp((y - marks[i * 2 - 1]) / Math.max(1, ready - marks[i * 2 - 1]));
      return [i - 1 + f, 1 - f];
    }
    if (y <= leaving) return [i, (y - ready) / Math.max(1, leaving - ready)];
  }
  return [names.length - 1, 1];
}

/** Fade, light up and count the words. `behind` is how far the timeline still has to go: nobody reads at that speed. */
function speak(dt: number, behind: number) {
  beats.forEach((b, i) => {
    const coming = i ? (t - b.first + 0.45) / 0.3 : 1;
    const going = i < beats.length - 1 ? (b.last + 0.45 - t) / 0.3 : 1;
    const here = clamp(Math.min(coming, going)) * clamp(1.6 - behind * 2);
    b.frame.style.setProperty('--here', here.toFixed(3));
    b.frame.style.setProperty('--from', coming < going ? '1' : '-1');
    b.frame.classList.toggle('on', here > 0.5);
    if (b.lit) {
      // Word by word: as fast as you scroll, and at reading pace if you don't.
      const scrolled = t > b.first ? 1 : t === b.first ? held : 0;
      b.read = here ? Math.max(b.read + dt * 9, scrolled * b.words) : 0;
      b.lit.style.setProperty('--lit', still ? '999' : b.read.toFixed(2));
    }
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
      if (t < panel - 0.02) goTo(marks[panel * 2], 1.2); // the eight are still up: go and see it
    });
    return button;
  });
  field.addEventListener('focusin', () => (demo.playing = false));
  field.append(...buttons);
  field.hidden = false;
}

/** The visitor takes the stand: the bars spell what they type, as big as the screen allows. An empty field says "Your turn". */
const sign = document.querySelector<HTMLElement>('[data-trace="turn"]')!;
const field = document.querySelector<HTMLInputElement>('.yours input')!;
const invitation = sign.textContent!;
function fitSign() {
  const name = field.value.trim();
  setWords(sign, name || invitation);
  sign.classList.toggle('typed', !!name);
  sign.style.setProperty('--fit', '1');
  if (!name) return;
  const frame = sign.parentElement!;
  const { paddingLeft, paddingRight, paddingTop, paddingBottom } = getComputedStyle(frame);
  // The camera stands at an angle, which makes the near end of a word a little bigger.
  const wide = 0.94 * (frame.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight));
  const tall = 0.72 * (frame.clientHeight - parseFloat(paddingTop) - parseFloat(paddingBottom) - $$('.say', frame)[0].offsetHeight);
  sign.style.setProperty('--fit', String(Math.min(1.7, wide / sign.offsetWidth, tall / sign.offsetHeight)));
}
field.addEventListener('input', () => {
  fitSign();
  stage?.rebuild('turn');
});
field.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.isComposing) return;
  field.blur(); // puts the phone's keyboard away
  if (!still) stage?.strike(innerWidth / 2, innerHeight / 2);
});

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
  $$('.staged, .yours').forEach((line) => (line.hidden = false));
  showDevices(DEVICES.length, stage.setDevice);
  await stage.prepare();
  // A graphics card can drop a page. The words are back at once, and the stage as soon as the card is.
  canvas.addEventListener('webglcontextlost', () => root.classList.remove('live'));
  canvas.addEventListener('webglcontextrestored', () => {
    stage.relight();
    root.classList.add('live');
  });
  return stage;
}

const lenis = still ? null : new Lenis({ lerp: 0.085 });
/** When the visitor last moved the page, and which way. While `guided`, the page moves by itself. */
let moved = 0;
let heading = 1;
let guided = false;
let finger = false;
function goTo(y: number, duration: number) {
  if (!lenis) return scrollTo(0, y);
  // It sets off at the speed the page already has, so nobody can tell where the hand left off.
  const speed = Math.min(3, Math.max(0, (lenis.velocity * 60 * duration) / (y - scrollY || 1)));
  guided = true;
  lenis.scrollTo(y, { duration, easing: (u) => u * u * (3 - 2 * u) + speed * u * (1 - u) ** 2, onComplete: () => (guided = false) });
}
/** Nobody is left looking at rubble: whoever stops between two shapes is taken on to the next, or back if they had hardly set off. */
function finish(now: number) {
  if (!lenis || guided || finger || now - moved < 110) return;
  const [place] = timeline(lenis.targetScroll);
  const i = Math.floor(place);
  const f = place - i;
  if (f < 0.01 || f > 0.99) return;
  if (f > (heading > 0 ? 0.06 : 0.94)) goTo(marks[i * 2 + 2] + 2, 0.5 + 0.7 * (1 - f));
  else goTo(marks[i * 2 + 1] - 2, 0.5 + 0.7 * f);
}
function takeOver(way = heading) {
  if (guided) {
    // Lenis would hold on to the page until it has arrived.
    lenis!.stop();
    lenis!.start();
  }
  guided = false;
  moved = performance.now();
  heading = way || heading;
}
addEventListener('wheel', (e) => takeOver(Math.sign(e.deltaY)), { passive: true, capture: true });
for (const event of ['touchstart', 'keydown']) addEventListener(event, () => takeOver(), { passive: true, capture: true });
// Some browsers call a touch off as soon as it turns into scrolling, and never say that it has ended.
for (const event of ['touchstart', 'touchend', 'touchcancel'] as const) addEventListener(event, (e) => (finger = e.touches.length > 0), { passive: true, capture: true });

let stage: Awaited<ReturnType<typeof raiseStage>> | null = null;
let lightsUp = 0;
// The script can run before the stylesheet has applied, so measure again whenever the layout changes.
new ResizeObserver(measure).observe(document.querySelector('main')!);
measure();
let [t, held] = timeline(scrollY);
speak(0, 0);
let previous = performance.now();
let touched = previous;
let lastY = scrollY;

// Touch, keys and the scroll bar move the page without Lenis.
addEventListener('scroll', () => {
  if (!guided && lenis?.isScrolling !== 'smooth' && scrollY !== lastY) takeOver(Math.sign(scrollY - lastY));
  lastY = scrollY;
});

// The loop starts now, not when the stage is ready: Lenis owns the wheel from here on.
function frame(ms: number) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0, ms - previous) / 1000);
  previous = ms;
  if (ms - touched > 30_000) return; // nobody is moving: stop drawing and save the battery
  finish(ms);
  lenis?.raf(ms);
  if (canvas.clientHeight === full) spot = scrollY / full; // not while a fold is being measured
  const [target, holding] = timeline(scrollY);
  const behind = still ? 0 : Math.abs(target - t);
  held += (holding - held) * (1 - Math.exp(-dt * 11));
  t = still ? Math.round(target) : t + (target - t) * (1 - Math.exp(-dt * 11));
  if (Math.abs(target - t) < 0.0005) t = target;
  speak(dt, behind);
  root.classList.toggle('at-top', t < 0.5);
  if (!stage) return;
  if (!demo.playing || Math.abs(t - panel) > 0.02) demo.due = ms + 1400;
  else if (ms > demo.due) {
    demo.show(demo.device + 1);
    demo.due = ms + 2200;
  }
  const grown = Math.min(full - screen, Math.max(0, innerHeight - screen));
  const house = stage.render(t, held, dt, still ? 1 : clamp((ms - lightsUp) / 1600), grown);
  if (root.classList.contains('house') !== house > 0.2) browserBar.content = root.classList.toggle('house') ? '#f4f4f4' : '#000000';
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

for (const event of ['scroll', 'pointermove', 'pointerdown', 'keydown', 'input', 'resize']) {
  addEventListener(event, () => (touched = performance.now()), { passive: true });
}

// The canvas changes size when the screen is turned, folded or split, and never for the address bar.
let settle = 0;
new ResizeObserver(() => {
  stage?.fit();
  clearTimeout(settle);
  settle = window.setTimeout(() => {
    fitSign();
    stage?.resize();
  }, 120);
}).observe(canvas);

if (!still) {
  addEventListener('pointermove', (e) => e.pointerType === 'mouse' && stage?.point(e.clientX, e.clientY), { passive: true });
  root.addEventListener('pointerleave', () => stage?.leave());
  addEventListener('click', (e) => stage?.strike(e.clientX, e.clientY));
}

/** Where a section has everything up. */
const standing = (b: Beat) => marks[b.first * 2] + (b.first ? 2 : 0);
// Going to a section is something a button does, not an address.
for (const button of $$('[data-to]')) {
  button.addEventListener('click', () => {
    const b = beats.find(({ el }) => el.id === button.dataset.to)!;
    goTo(standing(b), 1.8);
    b.el.focus({ preventScroll: true }); // the next Tab continues from there
  });
}
// Tabbing to a link that is not up yet brings its section up.
addEventListener('focusin', (e) => {
  const b = beats.find(({ el }) => el.contains(e.target as Node));
  if (b && !guided && (t < b.first - 0.5 || t > b.last + 0.5)) goTo(standing(b), 1);
});

const copy = document.querySelector<HTMLButtonElement>('#copy')!;
copy.addEventListener('click', async () => {
  const address = 'contact@prakashsewani.com';
  try {
    await navigator.clipboard.writeText(address);
  } catch {
    location.href = `mailto:${address}`; // some browsers inside apps keep the clipboard to themselves
    return;
  }
  copy.textContent = 'Email copied';
  setTimeout(() => (copy.textContent = 'Copy email'), 2000);
});
