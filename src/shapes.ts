/**
 * The sculpture. Everything on the page is built from the same 675 bars: one for every point of the
 * defect index before the work in "675 to 91", which leaves 91 standing.
 *
 * Pure maths: no DOM and no renderer, so the tests can count the bars.
 */
import { Euler, Quaternion, Vector3 } from 'three';

export const BARS = 675;
export const KEPT = 91;
/** Floats per bar: position 3, rotation 4 (quaternion), size 3, glow 3 (rgb). */
export const STRIDE = 13;

type Vec = [number, number, number];
export interface Bar {
  at: Vec;
  size: Vec;
  turn?: Vec;
  glow?: Vec;
}
/** What the camera sees at z = 0, in world units (the height is always 10), and the spot where the sculpture goes. */
export interface View {
  w: number;
  h: number;
  x: number;
  y: number;
  scale: number;
  /** The words are under the sculpture instead of beside it. */
  tall: boolean;
}
/** A slice of a letter, in world units, by its centre. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Shape {
  data: Float32Array;
  /** 0…1 per bar: who moves first on the way into this shape. */
  order: Float32Array;
  /** 0 = all together, near 1 = one at a time. */
  stagger: number;
  /** Drop under gravity instead of gliding. */
  fall?: boolean;
  /** How much the bars ripple while the shape is at rest. */
  sway: number;
  /** Shapes that keep moving overwrite a bar's target every frame. */
  live?: (i: number, time: number, out: Float32Array) => void;
  /** A way of its own to get here from the shape before it, `u` from 0 to 1, instead of every bar gliding across. */
  way?: (i: number, u: number, out: Float32Array) => void;
}

export const WARM: Vec = [1, 0.62, 0.28];
export const RED: Vec = [0.72, 0.012, 0.01];

const { PI, sin, cos, min, max, floor, sqrt, hypot } = Math;
const TAU = PI * 2;

/** Seeded, so the page looks the same on every visit and the tests are repeatable. */
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Each value's place in the sorted order, spread evenly over 0…1. */
function ranks(values: number[]): Float32Array {
  const out = new Float32Array(values.length);
  values
    .map((v, i) => [v, i])
    .sort((a, b) => a[0] - b[0])
    .forEach(([, i], place) => (out[i] = place / (values.length - 1)));
  return out;
}

/** The stage floor, when nothing stands on it. */
export const FLOOR = -4.35;
/** Where the fallen bars land: the floor, or on a tall screen just above the words. */
export const landing = (view: View) => (view.tall ? view.y - 3.3 * view.scale : FLOOR);

const euler = new Euler();
const quat = new Quaternion();

function write(bar: Bar, out: Float32Array, o: number, { x, y, scale: s }: Pick<View, 'x' | 'y' | 'scale'>) {
  const [rx, ry, rz] = bar.turn ?? [0, 0, 0];
  quat.setFromEuler(euler.set(rx, ry, rz));
  out.set([bar.at[0] * s + x, bar.at[1] * s + y, bar.at[2] * s, quat.x, quat.y, quat.z, quat.w], o);
  out.set([bar.size[0] * s, bar.size[1] * s, bar.size[2] * s, ...(bar.glow ?? [0, 0, 0])], o + 7);
}

type Options = Partial<Omit<Shape, 'data' | 'live' | 'way'>> & { view?: View; live?: (i: number, time: number) => Bar; way?: (i: number, u: number) => Bar };

function pack(bars: Bar[], { view, live, way, ...options }: Options = {}): Shape {
  if (bars.length !== BARS) throw new Error(`a shape needs exactly ${BARS} bars, got ${bars.length}`);
  const place = view ?? { x: 0, y: 0, scale: 1 };
  const data = new Float32Array(BARS * STRIDE);
  bars.forEach((bar, i) => write(bar, data, i * STRIDE, place));
  const rnd = random(7);
  return {
    data,
    order: ranks(bars.map((b) => b.at[0] + b.at[1] * 0.35 + rnd() * 3)),
    stagger: 0.45,
    sway: 0,
    live: live && ((i, time, out) => write(live(i, time), out, 0, place)),
    way: way && ((i, u, out) => write(way(i, u), out, 0, place)),
    ...options,
  };
}

/**
 * Cut drawn text into horizontal slices. `ink(x, y)` says whether a pixel is inside a letter; `lines`
 * are the [top, bottom] of each line of text. Uses as many rows as the bars allow.
 */
export function slice(ink: (x: number, y: number) => boolean, width: number, lines: [number, number][], maxRows: number): Rect[] {
  for (let rows = maxRows; rows > 4; rows--) {
    const out: Rect[] = [];
    for (const [top, bottom] of lines) {
      const pitch = (bottom - top) / rows;
      for (let r = 0; r < rows; r++) {
        const y = top + (r + 0.5) * pitch;
        let start = -1;
        for (let x = 0; x <= width; x++) {
          const inside = x < width && ink(x, floor(y));
          if (inside && start < 0) start = x;
          if (!inside && start >= 0) {
            if (x - start > 2) out.push({ x: (start + x) / 2, y, w: x - start, h: pitch });
            start = -1;
          }
        }
      }
    }
    if (out.length <= BARS) return out;
  }
  return [];
}

/**
 * Letters made of bars, `deep` from front to back. Spare bars go into depth; the last few split the widest slices.
 * `extra` bars come out of the same 675.
 */
export function letters(rects: Rect[], deep: number, extra: Bar[] = []): Shape {
  if (!rects.length) throw new Error('nothing to build the letters from');
  const room = BARS - extra.length;
  const layers = max(1, floor(room / rects.length));
  const flat = [...rects];
  while (flat.length * layers < room - layers + 1) split(flat);
  const bars: Bar[] = [];
  for (let l = 0; l < layers; l++) {
    for (const r of flat) bars.push({ at: [r.x, r.y, (0.5 - (l + 0.5) / layers) * deep], size: [r.w, r.h * 0.8, (deep / layers) * 0.94] });
  }
  while (bars.length < room) bars.push({ ...bars[bars.length - flat.length] });
  return pack([...bars, ...extra], { stagger: 0.5, sway: 1 });
}

/** Class Spy: the CSS between the braces. One line per rule: a property, then its value, some with a colour swatch. */
export function rules(braces: Rect[]): Bar[] {
  const left = min(...braces.map((r) => r.x - r.w / 2));
  const right = max(...braces.map((r) => r.x + r.w / 2));
  const top = max(...braces.map((r) => r.y));
  const bottom = min(...braces.map((r) => r.y));
  const [w, h] = [right - left, top - bottom];
  const property: Vec = [0.2, 0.5, 1];
  const lines: { name: number; value: number; hue: Vec; swatch?: boolean }[] = [
    { name: 0.15, value: 0.18, hue: [1, 0.3, 0.62], swatch: true },
    { name: 0.22, value: 0.12, hue: WARM },
    { name: 0.1, value: 0.22, hue: [0.25, 1, 0.62], swatch: true },
    { name: 0.19, value: 0.16, hue: WARM },
  ];
  return lines.flatMap(({ name, value, hue, swatch }, i) => {
    const y = top - h * (0.26 + i * 0.16);
    const start = left + w * 0.26;
    const gap = 0.05;
    const words = [{ x: start, w: name, glow: property }, { x: start + w * (name + gap + (swatch ? 0.04 + gap : 0)), w: value, glow: hue }];
    if (swatch) words.push({ x: start + w * (name + gap), w: 0.04, glow: hue });
    // Each word is three bars high and three deep, so it is as solid as the braces.
    return words.flatMap((word) =>
      Array.from({ length: 9 }, (_, k): Bar => ({
        at: [word.x + (word.w * w) / 2, y + (floor(k / 3) - 1) * h * 0.024, ((k % 3) - 1) * h * 0.04],
        size: [word.w * w, h * 0.019, h * 0.036],
        glow: word.glow,
      })),
    );
  });
}

function split(rects: Rect[]) {
  let widest = 0;
  rects.forEach((r, i) => r.w > rects[widest].w && (widest = i));
  const { x, y, w, h } = rects[widest];
  rects.splice(widest, 1, { x: x - w / 4, y, w: w / 2 - h * 0.12, h }, { x: x + w / 4, y, w: w / 2 - h * 0.12, h });
}

/** Parts that never learned to work together. They keep clear of the words on the left. */
export function scatter(view: View): Shape {
  const rnd = random(11);
  const scale = min(1, view.w / 9);
  const bars = Array.from({ length: BARS }, (): Bar => {
    let x = 0;
    let y = 0;
    do {
      x = (rnd() - 0.5) * 1.3;
      y = (rnd() - 0.5) * 1.3;
    } while (Math.abs(y) < 0.3 && x < 0.52);
    const z = -14 + rnd() * 22;
    const spread = (18.66 - z) / 18.66;
    return {
      at: [x * view.w * spread, y * view.h * spread, z],
      size: [(0.35 + rnd() * 1.5) * scale, 0.085 * scale, (0.085 + rnd() * 0.2) * scale],
      turn: [rnd() * TAU, rnd() * TAU, rnd() * TAU],
    };
  });
  return pack(bars, { stagger: 0.35, order: ranks(bars.map((b) => hypot(b.at[0], b.at[1]) + rnd() * 4)), sway: 0.6 });
}

/** One entry per kind of device: what its settings panel needs. The panel is drawn from this. */
export const DEVICES = [
  { fields: 3, switches: 2, sliders: 1 },
  { fields: 1, switches: 4, sliders: 2 },
  { fields: 4, switches: 1, sliders: 0 },
  { fields: 0, switches: 3, sliders: 4 },
  { fields: 2, switches: 0, sliders: 3 },
  { fields: 1, switches: 6, sliders: 0 },
  { fields: 2, switches: 3, sliders: 2 },
  { fields: 0, switches: 1, sliders: 1 },
];

const PER_LAYER = floor(BARS / DEVICES.length);

/**
 * One layer of a panel: 84 bars laid out as a heading, controls, and a chart from the rest. No two may share a spot:
 * their faces would be equally far from the camera and tear.
 */
function panelLayer({ fields, switches, sliders }: (typeof DEVICES)[number]): Bar[] {
  const W = 4.7;
  const H = 6.7;
  const left = -W / 2;
  const out: Bar[] = [];
  const bar = (x: number, y: number, w: number, h: number, glow?: Vec) => out.push({ at: [x + w / 2, y, 0], size: [w, h, 0.1], glow });
  let y = H / 2 - 0.2;
  bar(left, y, 2.3, 0.3);
  bar(left + W - 0.34, y, 0.34, 0.3, WARM);
  y -= 0.62;
  for (let i = 0; i < fields; i++, y -= 0.72) {
    bar(left, y, 1.1 + (i % 2) * 0.35, 0.13);
    bar(left + 1.9, y + 0.22, W - 1.9, 0.05);
    bar(left + 1.9, y - 0.22, W - 1.9, 0.05);
    bar(left + 1.9, y, 0.05, 0.37);
    bar(left + W - 0.05, y, 0.05, 0.37);
    bar(left + 2.1, y, 0.8 + ((i * 7) % 5) * 0.22, 0.13);
  }
  for (let i = 0; i < switches; i++, y -= 0.48) {
    const on = i % 3 !== 1;
    bar(left, y, 1.3 + ((i * 3) % 4) * 0.2, 0.13);
    bar(left + W - (on ? 0.8 : 0.42), y, 0.42, 0.13);
    bar(left + W - (on ? 0.36 : 0.8), y, 0.36, 0.3, on ? WARM : undefined);
  }
  for (let i = 0; i < sliders; i++, y -= 0.52) {
    const value = 0.3 + ((i * 5 + fields) % 4) * 0.17;
    bar(left, y, 1.2, 0.13);
    bar(left + 1.9, y, (W - 1.9) * value - 0.1, 0.1, WARM);
    bar(left + 1.9 + (W - 1.9) * value + 0.1, y, (W - 1.9) * (1 - value) - 0.1, 0.06);
    bar(left + 1.9 + (W - 1.9) * value - 0.08, y, 0.16, 0.36);
  }
  const columns = PER_LAYER - out.length;
  const floorY = -H / 2;
  const tall = y + 0.1 - floorY;
  const pitch = W / columns;
  for (let i = 0; i < columns; i++) {
    const u = i / columns;
    const h = tall * (0.3 + 0.26 * sin(u * 7 + fields) + 0.16 * sin(u * 17 + switches) + 0.22 * u);
    out.push({ at: [left + (i + 0.5) * pitch, floorY + max(0.12, h) / 2, 0], size: [pitch * 0.62, max(0.12, h), 0.1] });
  }
  return out;
}

/** Eight different panels side by side, or (with `device`) eight layers pressed into one. */
export function panels(view: View, device?: number): Shape {
  const narrow = view.tall;
  const bars = DEVICES.flatMap((_, l) => {
    const layer = panelLayer(DEVICES[device ?? l]);
    if (device !== undefined) return layer.map((b): Bar => ({ ...b, at: [b.at[0], b.at[1], 0.7 - l * 0.2], size: [b.size[0], b.size[1], 0.17], glow: l ? undefined : b.glow }));
    const k = narrow ? 0.34 : 0.37;
    const x = ((l % 4) - 1.5) * (narrow ? 1.9 : 2.02) + (narrow ? 0 : 0.35);
    const y = (0.5 - floor(l / 4)) * 3.4;
    const face = ((l % 4) - 1.5) * -0.16;
    return layer.map((b): Bar => ({ at: [b.at[0] * k * cos(face) + x, b.at[1] * k + y, -b.at[0] * k * sin(face)], size: [b.size[0] * k, max(0.042, b.size[1] * k * 1.25), 0.12], turn: [0, face, 0], glow: b.glow }));
  });
  // Eight layers of 84 leave three bars over; they double up the heading so that every layer matches.
  while (bars.length < BARS) bars.push({ ...bars[0] });
  return pack(bars, { view, stagger: device === undefined ? 0.5 : 0.3 });
}

const COLS = 27;
const ROWS = BARS / COLS;

/** A lamp's colour: `power` is how bright, `tone` runs from amber to white. */
const lamp = (power: number, tone: number): Vec => [power, power * (0.5 + tone * 0.24), power * (0.16 + tone * 0.3)];

/** A building at night. `lit` is the share of windows with the light on. */
export function wall(view: View, lit: number): Shape {
  const rnd = random(23);
  const order = ranks(Array.from({ length: BARS }, rnd));
  const pitch = view.tall ? 0.285 : 0.33;
  const bars = Array.from({ length: BARS }, (_, i): Bar => {
    const on = order[i] < lit;
    return {
      at: [((i % COLS) - (COLS - 1) / 2) * pitch, ((ROWS - 1) / 2 - floor(i / COLS)) * 0.27, 0],
      size: [pitch - 0.045, 0.19, 0.34],
      glow: on ? lamp(0.42 + rnd() * 0.58, rnd()) : undefined,
    };
  });
  return pack(bars, { view, order, stagger: 0.96 });
}

/** The wall with one red bar per defect; `fallen` is the same wall once only 91 are left. */
export function defects(view: View, fallen: boolean): Shape {
  const rnd = random(31);
  const keep = (i: number) => Math.abs((i % COLS) - 13) <= 6 && Math.abs(floor(i / COLS) - 12) <= 3;
  const start = wall(view, 0);
  const order = ranks(
    Array.from({ length: BARS }, (_, i) => (keep(i) ? 99 : 3 - hypot((i % COLS) - 13, floor(i / COLS) - 12) * 0.12 + rnd() * 1.6)),
  );
  const { x, y } = view;
  for (let i = 0; i < BARS; i++) {
    const o = i * STRIDE;
    if (!fallen) {
      start.data.set(RED, o + 10);
    } else if (keep(i)) {
      // The ones that stay step forward.
      start.data.set([x + (start.data[o] - x) * 1.45, y + 0.5 + (start.data[o + 1] - y) * 1.45, 1], o);
      for (let c = 7; c < 10; c++) start.data[o + c] *= 1.4;
    } else {
      // Straight down from where it was, into a heap a little narrower than the wall, so it keeps clear of the words.
      const deep = (view.tall ? -3.2 + rnd() * 3.6 : -2.8 + rnd() * 4) * view.scale;
      start.data.set([x + (start.data[o] - x) * 0.86 + (rnd() - 0.5) * 0.4 * view.scale, landing(view) + 0.08 + rnd() * rnd() * 0.8 * view.scale, deep], o);
      quat.setFromEuler(euler.set(PI / 2 + (rnd() - 0.5) * 0.5, rnd() * 0.4, rnd() * TAU));
      start.data.set([quat.x, quat.y, quat.z, quat.w], o + 3);
    }
  }
  return { ...start, order, stagger: fallen ? 0.82 : 0.4, fall: fallen };
}

/** After hours: the fallen bars drift back up. */
export function rise(view: View): Shape {
  const rnd = random(43);
  const seeds = Array.from({ length: BARS }, () => [rnd(), rnd(), rnd(), rnd()]);
  const live = (i: number, time: number): Bar => {
    const [a, b, c, d] = seeds[i];
    const z = -12 + c * 16;
    const spread = (18.66 - z) / 18.66;
    const u = (b + time * (0.012 + d * 0.02)) % 1;
    const x = (a - 0.5) * view.w * 1.25;
    const y = FLOOR / spread + u * (view.h + 4);
    // They shrink away as they pass behind the words, which sit in the middle, towards the left on a wide screen.
    const clear = !view.tall && x > view.w * 0.2 ? 1 : min(1, max(0, (Math.abs(y) - 0.7) / 0.9));
    const size = min(1, u * 6, (1 - u) * 6) * clear;
    return {
      at: [x * spread, y * spread, z],
      size: [(0.2 + d * 0.5) * size, 0.07 * size, 0.07 * size],
      turn: [0, a * TAU + time * 0.15, (d - 0.5) * 0.7],
      glow: d > 0.72 ? [WARM[0] * 0.9, WARM[1] * 0.9, WARM[2] * 0.9] : undefined,
    };
  };
  return pack(seeds.map((_, i) => live(i, 0)), { live });
}

/** NexusRelay: three providers' traffic goes through one gate and leaves as a single stream. */
export function streams(view: View): Shape {
  const GATE = 75;
  const rnd = random(53);
  const jitter = Array.from({ length: BARS }, () => [rnd(), rnd() * TAU, rnd()]);
  const hues: Vec[] = [[0.16, 0.42, 1], [0.1, 0.85, 0.75], [0.62, 0.3, 1]];
  const live = (i: number, time: number): Bar => {
    if (i < GATE) {
      const a = (i / GATE) * TAU;
      return { at: [0, cos(a) * 1.55, sin(a) * 1.55], size: [0.75, 0.1, 0.1], turn: [-a, 0, 0] };
    }
    const [radius, angle, phase] = jitter[i];
    const lane = i % 3;
    const u = (phase + time * 0.055) % 1;
    const x = -4.3 + u * 9.5;
    const open = 1 - smooth((x + 3.5) / 3.3);
    const r = sqrt(radius) * (0.34 + 0.26 * (1 - open));
    const size = min(1, u * 9, (1 - u) * 9);
    const past = smooth((x + 0.2) / 0.7);
    const hue = hues[lane];
    return {
      at: [x, (1 - lane) * 2.35 * open + cos(angle) * r, sin(angle) * r + (lane === 1 ? 1 : -0.4) * open],
      size: [0.42 * size, 0.055 * size, 0.055 * size],
      turn: [0, 0, (lane - 1) * 0.62 * sin(min(1, max(0, (x + 3.5) / 3.3)) * PI)],
      glow: hue.map((c) => c + (1 - c) * past) as Vec,
    };
  };
  return pack(jitter.map((_, i) => live(i, 0)), { view, live });
}

const smooth = (u: number) => {
  const c = min(1, max(0, u));
  return c * c * (3 - 2 * c);
};

/** Jury Forge: seven reviewers standing around one pull request. */
export function jury(view: View): Shape {
  const bars: Bar[] = [];
  for (let j = 0; j < 7; j++) {
    const a = PI + ((j + 0.5) / 7) * PI;
    const x = cos(a) * 3.55;
    const z = sin(a) * 3.3 + 0.6;
    const turn = PI / 2 - a + PI;
    for (let k = 0; k < 90; k++) {
      const layer = (k % 3) - 1;
      bars.push({
        at: [x + sin(turn) * layer * 0.2, -3.2 + floor(k / 3) * 0.205, z + cos(turn) * layer * 0.2],
        size: [0.95, 0.15, 0.17],
        turn: [0, turn, 0],
      });
    }
  }
  const rnd = random(61);
  for (let k = 0; k < 45; k++) {
    const row = floor(k / 3);
    const w = 0.2 + rnd() * 0.42;
    bars.push({ at: [((k % 3) - 1) * 0.72, 1.1 - row * 0.27, 1.6], size: [w, 0.1, 0.08], glow: [1, 0.72, 0.3] });
  }
  return pack(bars, { view });
}

/** How high the satellites fly over the planet, and where its surface stops, from its centre in its own units. */
const ORBIT = 3.02;
const RIM = 1.1;
/**
 * The satellites circle the planet like electrons, each the whole way round on an orbit of its own: `way` is where it
 * is heading when it passes over the top, `off` how far from the pole, `beats` how fast and which way round. The numbers
 * come from a search for six that never touch in sight and never leave the sky empty; the tests hold them to it.
 */
const ORBITS = [
  { beats: 2, phase: 6.19, way: 0.1, off: -0.2 },
  { beats: -2, phase: 4.48, way: 0.34, off: 0.3 },
  { beats: 3, phase: 5.24, way: 1.14, off: 0.17 },
  { beats: -3, phase: 4.34, way: 1.55, off: -0.05 },
  { beats: 2, phase: 3.51, way: 2.32, off: 0.06 },
  { beats: -2, phase: 0.45, way: 3.03, off: 0.24 },
];

/** A planet that fills the bottom of the screen up to `ceiling`, big enough that where it stops is out of sight. */
export function planet(view: View, ceiling: number): View {
  const scale = max(view.w / 5.6, (ceiling + view.h / 2 + 0.9) / (ORBIT - RIM));
  return { ...view, x: 0, y: ceiling - ORBIT * scale, scale };
}

/**
 * CodeAtlas AI: one map of a repository, and six specialists reading it. A globe with satellites around it, or
 * (`horizon`) the top of a planet the satellites go all the way round, for when it fills the screen.
 */
export function atlas(view: View, horizon: boolean): Shape {
  const AGENTS = 72;
  const R = 2.75;
  const lamp: Vec = [0.25, 1, 0.62];
  const point = new Vector3();
  const spin = new Quaternion();
  // The globe leans like the Earth does. The planet must not: leaning would turn the side where it stops into view.
  const up = horizon ? new Vector3(0, 1, 0) : new Vector3(0.16, 1, 0.1).normalize();
  const live = (i: number, time: number): Bar => {
    const part = floor(i / 6) - 5.5;
    if (i < AGENTS && horizon) {
      const { beats, phase, way, off } = ORBITS[i % 6];
      const turn = phase + beats * time * 0.23;
      // Most of the way round is out of sight, so they hurry there and take their time over the top.
      const a = turn - 0.6 * sin(turn);
      const r = ORBIT + part * 0.016;
      const side = cos(a) * sin(off);
      point.set(sin(a) * cos(way) - side * sin(way), cos(a) * cos(off), sin(a) * sin(way) + side * cos(way));
      return { at: [point.x * r, point.y * r, point.z * r], size: [0.13, 0.009, 0.13], turn: [Math.atan2(point.z, point.y), 0, -Math.asin(point.x)], glow: lamp };
    }
    if (i < AGENTS) {
      const a = ((i % 6) / 6) * TAU + time * 0.22;
      const tilt = (i % 6) % 2 ? 0.5 : -0.5;
      return { at: [cos(a) * 3.9, sin(a) * 3.9 * tilt + part * 0.06, sin(a) * 3.9], size: [0.36, 0.04, 0.36], turn: [0, -a, 0], glow: lamp };
    }
    // Spread evenly over the globe, or over just the part of it that is in sight.
    const k = i - AGENTS;
    const v = 1 - ((horizon ? 0.6 : 2) * (k + 0.5)) / (BARS - AGENTS);
    const ring = sqrt(1 - v * v);
    const lon = k * PI * (3 - sqrt(5));
    point.set(cos(lon) * ring * R, v * R, sin(lon) * ring * R);
    point.applyQuaternion(spin.setFromAxisAngle(up, time * (horizon ? 0.035 : 0.12)));
    return {
      at: [point.x, point.y, point.z],
      size: horizon ? [0.33, 0.052, 0.075] : [0.5, 0.075, 0.1],
      turn: [0, PI / 2 - Math.atan2(point.z, point.x), 0],
    };
  };
  return pack(Array.from({ length: BARS }, (_, i) => live(i, 0)), { view, live });
}

/** Where the needle stands for an old, safe domain and for a brand-new one, as a share of the dial. */
const OLD = 0.07;
const NEW = 0.93;
const TIERS: Vec[] = [[0.1, 0.85, 0.35], [0.95, 0.8, 0.1], [1, 0.42, 0.05], [1, 0.06, 0.08]];

/** One bar of the dial with its needle at `needle`. The scale is lit up to there. */
function dialBar(i: number, needle: number): Bar {
  if (i < 600) {
    const step = i % 100;
    const ring = floor(i / 100);
    const tier = floor(step / 25);
    const a = PI * 1.1 - ((step + 0.5 + tier * 0.6 - 0.9) / 101) * PI * 1.2;
    const r = 2.5 + ring * 0.24;
    const power = (0.25 + (ring / 5) * 0.75) * (0.07 + 0.93 * min(1, max(0, needle * 100 - step)));
    return {
      at: [cos(a) * r, sin(a) * r - 1, 0],
      size: [0.19, 0.075, 0.16 + (tier + 1) * 0.16],
      turn: [0, 0, a],
      glow: TIERS[tier].map((c) => c * power) as Vec,
    };
  }
  const k = i - 600;
  const a = PI * 1.1 - needle * PI * 1.2;
  const r = 0.1 + (floor(k / 3) / 25) * 2.15;
  return { at: [cos(a) * r, sin(a) * r - 1, 0.35 + ((k % 3) - 1) * 0.12], size: [0.075, 0.34 * (1.15 - r / 2.5), 0.1], turn: [0, 0, a] };
}

/** Noobie: a dial with four levels of risk. It starts in the green, and (`fresh`) the needle climbs into the red and shakes. */
export function dial(view: View, fresh: boolean): Shape {
  const bars = Array.from({ length: BARS }, (_, i) => dialBar(i, fresh ? NEW : OLD));
  if (!fresh) return pack(bars, { view });
  return pack(bars, {
    view,
    way: (i, u) => dialBar(i, OLD + (NEW - OLD) * u ** 1.5),
    live: (i, time) => dialBar(i, NEW + (sin(time * 31) + sin(time * 47)) * 0.004),
  });
}

/** The way up: three solid steps, one for each line beside them. 13 + 25 + 37 rows of 9 bars is exactly 675. */
export function stairs(view: View): Shape {
  const pitch = 5.25 / 37;
  const bars = [13, 25, 37].flatMap((rows, step) =>
    Array.from({ length: rows * 9 }, (_, k): Bar => ({
      at: [(step - 1) * 2.45, -3.3 + (floor(k / 9) + 0.5) * pitch, 1.6 - (k % 9) * 0.36],
      size: [2.38, pitch * 0.74, 0.3],
    })),
  );
  return pack(bars, { view });
}
