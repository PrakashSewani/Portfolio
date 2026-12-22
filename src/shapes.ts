/**
 * The sculpture. Everything on the page is built from the same 675 bars: one for every point of the
 * defect index before the work in "675 to 91", which leaves 91 standing.
 *
 * Pure maths: no DOM and no renderer, so the tests can count the bars.
 */
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';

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
  /** The part of the picture the words take, when they stand in the middle of it. */
  words?: { left: number; right: number; top: number; bottom: number };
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
  /** 0…1 per bar: who moves first on the way into this shape. Bars with the same number travel as one piece. */
  order: Float32Array;
  /** 0 = all together, near 1 = one at a time. */
  stagger: number;
  /** Drop under gravity instead of gliding. */
  fall?: boolean;
  /** How much the bars ripple while the shape is at rest. Only lettering does. */
  sway: number;
  /** Shapes that keep moving overwrite a bar's target every frame. */
  live?: (i: number, time: number, out: Float32Array) => void;
  /** A way of its own to get here from the shape before it, `u` from 0 to 1, instead of every bar gliding across. */
  way?: (i: number, u: number, out: Float32Array) => void;
}

export const WARM: Vec = [1, 0.44, 0.09];
export const RED: Vec = [0.72, 0.012, 0.01];

const { PI, sin, cos, exp, min, max, floor, sqrt, hypot } = Math;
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

/**
 * Take a bar `k` of the way from where it is to where it should be. The same rotation can be written with either sign,
 * and the far one would lead through no rotation at all: the bar would tumble for a moment.
 */
export function approach(bar: Float32Array, o: number, aim: Float32Array, k: number) {
  const near = bar[o + 3] * aim[3] + bar[o + 4] * aim[4] + bar[o + 5] * aim[5] + bar[o + 6] * aim[6] < 0 ? -1 : 1;
  for (let c = 0; c < STRIDE; c++) bar[o + c] += ((c > 2 && c < 7 ? near : 1) * aim[c] - bar[o + c]) * k;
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
 * Letters made of bars, `deep` from front to back. Every slice is cut into layers, and the bars left over give some
 * slices one layer more, so that a slice is never cut where it shows. `extra` bars come out of the same 675.
 */
export function letters(rects: Rect[], deep: number, extra: Bar[] = []): Shape {
  if (!rects.length) throw new Error('nothing to build the letters from');
  const share = (i: number) => floor((i * (BARS - extra.length)) / rects.length);
  const bars = rects.flatMap(({ x, y, w, h }, i) => {
    const layers = share(i + 1) - share(i);
    return Array.from({ length: layers }, (_, l): Bar => ({ at: [x, y, (0.5 - (l + 0.5) / layers) * deep], size: [w, h * 0.8, (deep / layers) * 0.97] }));
  });
  return pack([...bars, ...extra], { stagger: 0.5, sway: 1 });
}

/** Class Spy: the CSS between the braces. One line per rule: a property, then its value, some with a colour swatch. */
export function rules(braces: Rect[]): Bar[] {
  const left = min(...braces.map((r) => r.x - r.w / 2));
  const right = max(...braces.map((r) => r.x + r.w / 2));
  const top = max(...braces.map((r) => r.y));
  const bottom = min(...braces.map((r) => r.y));
  const [w, h] = [right - left, top - bottom];
  const property: Vec = [0.02, 0.26, 1];
  const lines: { name: number; value: number; hue: Vec; swatch?: boolean }[] = [
    { name: 0.15, value: 0.18, hue: [1, 0.06, 0.34], swatch: true },
    { name: 0.22, value: 0.12, hue: WARM },
    { name: 0.1, value: 0.22, hue: [0, 0.85, 0.36], swatch: true },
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

/** Parts that never learned to work together. However they turn, they keep clear of the words. */
export function scatter(view: View): Shape {
  const rnd = random(11);
  const scale = min(1, view.w / 9);
  const { left, right, top, bottom } = view.words ?? { left: 1, right: -1, top: -1, bottom: 1 };
  const bars = Array.from({ length: BARS }, (): Bar => {
    const z = -14 + rnd() * 22;
    const spread = (18.66 - z) / 18.66;
    const long = (0.35 + rnd() * 1.5) * scale;
    // Half its own length, and what the camera's turning moves it by.
    const [aside, over] = [0.13, 0.05].map((turn) => 0.1 + (long / 2 + Math.abs(z) * turn) / spread);
    let x = 0;
    let y = 0;
    do {
      x = (rnd() - 0.5) * 1.3 * view.w;
      y = (rnd() - 0.5) * 1.3 * view.h;
    } while (x > left - aside && x < right + aside && y > bottom - over && y < top + over);
    return {
      at: [x * spread, y * spread, z],
      size: [long, 0.085 * scale, (0.085 + rnd() * 0.2) * scale],
      turn: [rnd() * TAU, rnd() * TAU, rnd() * TAU],
    };
  });
  const spin = bars.map(() => [rnd() - 0.5, rnd() - 0.5]);
  const live = (i: number, time: number): Bar => {
    const [rx, ry, rz] = bars[i].turn!;
    return { ...bars[i], turn: [rx + time * spin[i][0] * 0.3, ry + time * spin[i][1] * 0.3, rz] };
  };
  return pack(bars, { live, stagger: 0.35, order: ranks(bars.map((b) => hypot(b.at[0], b.at[1]) + rnd() * 4)) });
}

/** One entry per kind of device: what its settings panel needs, and the colour of its lamps. The panel is drawn from this. */
export const DEVICES: { fields: number; switches: number; sliders: number; hue: Vec }[] = [
  { fields: 3, switches: 2, sliders: 1, hue: [1, 0.4, 0.05] },
  { fields: 1, switches: 4, sliders: 2, hue: [0.02, 0.24, 1] },
  { fields: 4, switches: 1, sliders: 0, hue: [0, 0.8, 0.36] },
  { fields: 0, switches: 3, sliders: 4, hue: [1, 0.05, 0.17] },
  { fields: 2, switches: 0, sliders: 3, hue: [0.34, 0.08, 1] },
  { fields: 1, switches: 6, sliders: 0, hue: [0, 0.6, 0.9] },
  { fields: 2, switches: 3, sliders: 2, hue: [1, 0.17, 0.02] },
  { fields: 0, switches: 1, sliders: 1, hue: [0.3, 0.85, 0.05] },
];

const PER_LAYER = floor(BARS / DEVICES.length);

/**
 * One layer of a panel: 84 bars laid out as a heading, controls, and a live chart from the rest. No two may share a
 * spot: their faces would be equally far from the camera and tear.
 */
function panelLayer({ fields, switches, sliders, hue }: (typeof DEVICES)[number]): ((time: number) => Bar)[] {
  const W = 4.7;
  const H = 6.7;
  const left = -W / 2;
  const out: ((time: number) => Bar)[] = [];
  const bar = (x: number, y: number, w: number, h: number, glow?: Vec) => {
    const part: Bar = { at: [x + w / 2, y, 0], size: [w, h, 0.1], glow };
    out.push(() => part);
  };
  let y = H / 2 - 0.2;
  bar(left, y, 2.3, 0.3);
  bar(left + W - 0.34, y, 0.34, 0.3, hue);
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
    bar(left + W - (on ? 0.36 : 0.8), y, 0.36, 0.3, on ? hue : undefined);
  }
  for (let i = 0; i < sliders; i++, y -= 0.52) {
    const value = 0.3 + ((i * 5 + fields) % 4) * 0.17;
    bar(left, y, 1.2, 0.13);
    bar(left + 1.9, y, (W - 1.9) * value - 0.1, 0.1, hue);
    bar(left + 1.9 + (W - 1.9) * value + 0.1, y, (W - 1.9) * (1 - value) - 0.1, 0.06);
    bar(left + 1.9 + (W - 1.9) * value - 0.08, y, 0.16, 0.36);
  }
  const columns = PER_LAYER - out.length;
  const floorY = -H / 2;
  const tall = y + 0.1 - floorY;
  const pitch = W / columns;
  for (let i = 0; i < columns; i++) {
    const u = i / columns;
    out.push((time) => {
      const reading = 0.3 + 0.26 * sin(u * 7 + fields + time * 0.9) + 0.16 * sin(u * 17 + switches + time * 1.7) + 0.22 * u;
      const h = max(0.12, tall * reading);
      return { at: [left + (i + 0.5) * pitch, floorY + h / 2, 0], size: [pitch * 0.62, h, 0.1], glow: hue.map((c) => c * 0.05 + c * max(0, reading) ** 3 * 0.9) as Vec };
    });
  }
  return out;
}

/** Eight different panels side by side, or (with `device`) eight layers pressed into one. */
export function panels(view: View, device?: number): Shape {
  const layers = DEVICES.map((own) => panelLayer(device === undefined ? own : DEVICES[device]));
  const k = view.tall ? 0.34 : 0.37;
  // Eight layers of 84 leave three bars over; they double up the first three of the front layer.
  const layerOf = (i: number) => floor(i / PER_LAYER) % 8;
  const live = (i: number, time: number): Bar => {
    const l = layerOf(i);
    const { at: [x, y], size: [w, h], glow } = layers[l][i % PER_LAYER](time);
    if (device !== undefined) return { at: [x, y, 0.6 - l * 0.16], size: [w, h, 0.135], glow: l ? undefined : glow };
    const column = (l % 4) - 1.5;
    const face = column * -0.16;
    return {
      at: [x * k * cos(face) + column * (view.tall ? 1.9 : 2.02) + (view.tall ? 0 : 0.35), y * k + (0.5 - floor(l / 4)) * 3.4, -x * k * sin(face)],
      size: [w * k, max(0.042, h * k), 0.12],
      turn: [0, face, 0],
      glow,
    };
  };
  const bars = Array.from({ length: BARS }, (_, i) => live(i, 0));
  // One after the other, each from the top down.
  if (device === undefined) return pack(bars, { view, live, stagger: 0.6, order: ranks(bars.map((_, i) => layerOf(i) * 0.5 - layers[layerOf(i)][i % PER_LAYER](0).at[1])) });
  // Each panel comes over in one piece and docks, the back one first.
  return pack(bars, { view, live, stagger: 0.62, order: Float32Array.from(bars, (_, i) => 1 - layerOf(i) / 7) });
}

const COLS = 27;
const ROWS = BARS / COLS;

/** A lamp's colour: `power` is how bright, `tone` runs from amber to white. */
const lamp = (power: number, tone: number): Vec => [power, power * (0.4 + tone * 0.26), power * (0.08 + tone * 0.3)];

/** A building at night. `lit` is the share of windows with the light on. It goes up floor by floor; the lights come on in any order. */
export function wall(view: View, lit: number): Shape {
  const rnd = random(23);
  const lucky = ranks(Array.from({ length: BARS }, rnd));
  const pitch = view.tall ? 0.285 : 0.33;
  const bars = Array.from({ length: BARS }, (_, i): Bar => ({
    at: [((i % COLS) - (COLS - 1) / 2) * pitch, ((ROWS - 1) / 2 - floor(i / COLS)) * 0.27, 0],
    size: [pitch - 0.045, 0.19, 0.34],
    glow: lucky[i] < lit ? lamp(0.2 + rnd() ** 1.6 * 0.85, rnd()) : undefined,
  }));
  // The tests never stop running: a brighter band passes over the windows that are on.
  const live = (i: number, time: number): Bar => {
    const { at, size, glow } = bars[i];
    if (!glow) return bars[i];
    const from = at[0] + at[1] * 0.35 - (((time * 2.2) % 15) - 7.5);
    const power = 0.85 + 0.8 * exp(-from * from * 1.1);
    return { at, size, glow: glow.map((c) => c * power) as Vec };
  };
  const goesUp = lit < 0.5;
  return pack(bars, { view, live, order: goesUp ? ranks(bars.map((b) => b.at[1] + rnd() * 1.2)) : lucky, stagger: goesUp ? 0.7 : 0.96 });
}

/**
 * Let boxes fall into a heap, one after the other. Each comes down flat on one of its sides, on whatever lies there
 * already, in the lowest of a few places it could go: so none of them sinks into another or hangs in the air.
 */
function heap(xs: number[], [w, h, d]: Vec, near: number, far: number, rnd: () => number) {
  // Flat, on its long side, or on its end: what it covers, how high it is, and the turn that puts it there.
  const sides = [
    { a: w, b: d, up: h, roll: new Quaternion() },
    { a: h, b: d, up: w, roll: new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), PI / 2) },
    { a: w, b: h, up: d, roll: new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), PI / 2) },
  ];
  interface Box { x: number; z: number; c: number; s: number; side: (typeof sides)[number]; yaw: number; base: number; hold: number }
  /** How far `q` reaches over `p`, seen from above and measured along the sides of `p`. Below zero there is a gap. */
  const reach = (dx: number, dz: number, p: Box, q: Box) => {
    const [c, s] = [Math.abs(p.c * q.c + p.s * q.s), Math.abs(p.c * q.s - p.s * q.c)];
    return min((p.side.a + q.side.a * c + q.side.b * s) / 2 - Math.abs(dx * p.c - dz * p.s), (p.side.b + q.side.a * s + q.side.b * c) / 2 - Math.abs(dx * p.s + dz * p.c));
  };
  /** A box that is held by a sliver looks as if it hangs in the air. */
  const cost = ({ base, hold }: Box) => base + (base && hold < 0.05 ? 0.3 : 0);
  // Sorted into strips half a unit wide, which is more than any box: only the next strip on either side can matter.
  const strips = Array.from({ length: 40 }, (): Box[] => []);
  const strip = (x: number) => floor(x * 2) + 20;
  return xs.map((middle) => {
    let best: Box | undefined;
    for (let tries = 0; tries < 10; tries++) {
      const yaw = rnd() * PI;
      const box = { x: middle + (rnd() - 0.5) * 0.5, z: near + ((rnd() + rnd()) / 2) * (far - near), c: cos(yaw), s: sin(yaw), side: sides[floor(rnd() ** 1.6 * 3)], yaw, base: 0, hold: 0 };
      for (let k = strip(box.x) - 1; k <= strip(box.x) + 1; k++) for (const other of strips[k]) {
        const dx = other.x - box.x;
        const dz = other.z - box.z;
        const top = other.base + other.side.up;
        if (top < box.base) continue;
        const hold = min(reach(dx, dz, box, other), reach(dx, dz, other, box));
        if (hold < 0.002) continue;
        box.hold = top > box.base ? hold : max(hold, box.hold);
        box.base = top;
      }
      if (!best || cost(box) < cost(best)) best = box;
    }
    const { x, z, yaw, side, base } = best!;
    strips[strip(x)].push(best!);
    return { at: [x, base + side.up / 2, z] as Vec, turn: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw).multiply(side.roll) };
  });
}

/** The wall with one red bar per defect; `fallen` is the same wall once only 91 are left. */
export function defects(view: View, fallen: boolean): Shape {
  const rnd = random(31);
  const fromMiddle = (i: number) => hypot((i % COLS) - 13, floor(i / COLS) - 12);
  const keep = (i: number) => Math.abs((i % COLS) - 13) <= 6 && Math.abs(floor(i / COLS) - 12) <= 3;
  const { data } = wall(view, 0);
  const { x, y, scale } = view;
  if (!fallen) {
    for (let i = 0; i < BARS; i++) data.set(RED, i * STRIDE + 10);
    // The alarm: red spreads from the middle, and keeps beating.
    return {
      data,
      order: ranks(Array.from({ length: BARS }, (_, i) => fromMiddle(i) + rnd() * 2)),
      stagger: 0.7,
      sway: 0,
      live: (i, time, out) => {
        out.set(data.subarray(i * STRIDE, (i + 1) * STRIDE));
        const beat = 1 + 0.35 * sin(time * 2.6 - fromMiddle(i) * 0.4);
        for (let c = 10; c < 13; c++) out[c] *= beat;
      },
    };
  }
  const order = ranks(Array.from({ length: BARS }, (_, i) => (keep(i) ? 99 : 3 - fromMiddle(i) * 0.12 + rnd() * 1.6)));
  const falling = Array.from(order, (_, i) => i).filter((i) => !keep(i)).sort((a, b) => order[a] - order[b]);
  const [near, far] = view.tall ? [0.4, -3.2] : [1.2, -2.8];
  // Straight down from where it was, into a heap a little narrower than the wall, so it keeps clear of the words.
  const places = heap(falling.map((i) => ((data[i * STRIDE] - x) / scale) * 0.86), [...data.subarray(7, 10)].map((side) => side / scale) as Vec, near, far, rnd);
  falling.forEach((i, n) => {
    const { at, turn } = places[n];
    data.set([x + at[0] * scale, landing(view) + at[1] * scale, at[2] * scale, turn.x, turn.y, turn.z, turn.w], i * STRIDE);
  });
  for (let i = 0; i < BARS; i++) {
    const o = i * STRIDE;
    if (!keep(i)) continue;
    // The ones that stay step forward, into a calmer light.
    data.set([x + (data[o] - x) * 1.45, y + 0.5 + (data[o + 1] - y) * 1.45, 1], o);
    for (let c = 7; c < 10; c++) data[o + c] *= 1.4;
    data.set([0.28, 0.3, 0.34], o + 10);
  }
  return { data, order, stagger: 0.82, sway: 0, fall: true };
}

/** After hours: a house at night with one window still lit, built from the bars that fell. */
export function home(view: View): Shape {
  const [W, D, WALL, ROOF] = [5.4, 3.8, 3.2, 2.6]; // how wide, how deep, how high the walls, and the roof above them
  const BASE = -3.3;
  const ROW = 0.2;
  const BOARD = 0.95;
  const rnd = random(43);
  const bars: Bar[] = [];
  /** A row of boards. The joints of every other row are half a board further, the way a carpenter does it. */
  const boards = (from: number, to: number, row: number, put: (middle: number, long: number) => Bar) => {
    const cuts = [from];
    for (let at = from + BOARD * (row % 2 ? 0.5 : 1); at < to - BOARD * 0.3; at += BOARD) cuts.push(at);
    [...cuts.slice(1), to].forEach((end, i) => bars.push(put((cuts[i] + end) / 2, end - cuts[i] - 0.03)));
  };
  const front = (y: number, z: number) => (x: number, long: number): Bar => ({ at: [x, y, z], size: [long, 0.16, 0.1] });
  const door = { left: -1.9, right: -0.8, low: 0, high: 2.2 };
  const pane = { left: 0.45, right: 1.95, low: 1.2, high: 2.6 };
  for (let row = 0; row < WALL / ROW; row++) {
    const up = (row + 0.5) * ROW;
    let from = -W / 2;
    for (const gap of [door, pane, { left: W / 2, right: 0, low: 0, high: WALL }]) {
      if (up < gap.low || up > gap.high) continue;
      boards(from, gap.left, row, front(BASE + up, D / 2));
      from = gap.right;
    }
    boards(-W / 2, W / 2, row, front(BASE + up, -D / 2));
    for (const side of [-1, 1]) boards(0.05 - D / 2, D / 2 - 0.05, row, (z, long) => ({ at: [side * (W / 2 - 0.05), BASE + up, z], size: [0.1, 0.16, long] }));
  }
  for (let row = 0; row < ROOF / ROW - 1; row++) {
    const half = (W / 2) * (1 - ((row + 1) * ROW) / ROOF);
    for (const z of [D / 2, -D / 2]) boards(-half, half, row, front(BASE + WALL + (row + 0.5) * ROW, z));
  }
  const slope = Math.atan2(ROOF, W / 2);
  for (let row = 0; row < 21; row++) {
    const down = (row + 0.5) * ROW;
    for (const side of [-1, 1]) {
      const [x, y] = [side * (down * cos(slope) + 0.09 * sin(slope)), BASE + WALL + ROOF - down * sin(slope) + 0.09 * cos(slope)];
      boards(-D / 2 - 0.3, D / 2 + 0.3, row, (z, long) => ({ at: [x, y, z], size: [0.185, 0.07, long], turn: [0, 0, -side * slope] }));
    }
  }
  boards(-D / 2 - 0.3, D / 2 + 0.3, 0, (z, long) => ({ at: [0, BASE + WALL + ROOF + 0.13, z], size: [0.24, 0.07, long] }));
  for (let k = 0; k < 9; k++) bars.push({ at: [-1.25, 1.1 + k * 0.22, -0.7], size: [0.56, 0.2, 0.56] });
  for (let k = 0; k < 5; k++) bars.push({ at: [door.left + 0.11 + k * 0.22, BASE + 1.09, D / 2 - 0.04], size: [0.2, 2.16, 0.06] });
  bars.push({ at: [(door.left + door.right) / 2, BASE + 0.06, D / 2 + 0.35], size: [1.4, 0.12, 0.56] });
  bars.push({ at: [(pane.left + pane.right) / 2, BASE + pane.low - 0.06, D / 2 + 0.08], size: [1.74, 0.08, 0.24] });
  const built = bars.length;
  for (const x of [0.795, 1.605]) for (const up of [1.52, 2.28]) bars.push({ at: [x, BASE + up, D / 2 - 0.02], size: [0.69, 0.64, 0.05], glow: [1.1, 0.5, 0.1] });
  const lit = bars.length;
  // What is left goes up the chimney.
  const sparks = Array.from({ length: BARS - lit }, () => [rnd(), rnd(), rnd()]);
  const live = (i: number, time: number): Bar => {
    if (i < lit) return bars[i];
    const [a, b, c] = sparks[i - lit];
    const u = (a + time * (0.07 + b * 0.05)) % 1;
    const size = 0.085 * min(1, u * 8) * (1 - u) * (0.6 + c * 0.6);
    const heat = 1.2 * (1 - u);
    return {
      at: [-1.25 + sin(u * 5 + b * TAU) * (0.1 + u * 0.4) + u * 0.4, 3 + u * 2, -0.7 + cos(u * 4 + c * TAU) * (0.1 + u * 0.4)],
      size: [size, size, size],
      turn: [time * (b + 0.4), a * TAU, 0],
      glow: [heat, heat * 0.36, heat * 0.05],
    };
  };
  // From the ground up. The light goes on last.
  const order = ranks(Array.from({ length: BARS }, (_, i) => (i < built ? bars[i].at[1] + rnd() * 0.5 : i < lit ? 20 : 10)));
  return pack(Array.from({ length: BARS }, (_, i) => live(i, 0)), { view, live, order, stagger: 0.75 });
}

/** NexusRelay: three providers' traffic goes through one gate and leaves as a single stream. */
export function streams(view: View): Shape {
  const GATE = 75;
  const rnd = random(53);
  const jitter = Array.from({ length: BARS }, () => [rnd(), rnd() * TAU, rnd()]);
  const hues: Vec[] = [[0.02, 0.2, 1], [0, 0.8, 0.5], [0.34, 0.07, 1]];
  const live = (i: number, time: number): Bar => {
    if (i < GATE) {
      const a = (i / GATE) * TAU;
      // Two lights run round the gate: everything that goes through is checked.
      const check = max(0, cos(a * 2 - time * 3.2)) ** 24;
      return { at: [0, cos(a) * 1.55, sin(a) * 1.55], size: [0.75, 0.1, 0.1], turn: [-a, 0, 0], glow: [check * 0.7, check * 0.85, check] };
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
      glow: hue.map((c) => c + (0.85 - c) * past) as Vec,
    };
  };
  // The gate first, then the traffic, from the providers' side.
  return pack(jitter.map((_, i) => live(i, 0)), { view, live, stagger: 0.6, order: ranks(jitter.map(([, , phase], i) => (i < GATE ? i / GATE - 1 : phase * 2))) });
}

const smooth = (u: number) => {
  const c = min(1, max(0, u));
  return c * c * (3 - 2 * c);
};

/** Jury Forge: seven reviewers standing around one pull request, reading it line by line until they agree. */
export function jury(view: View): Shape {
  const JURORS = 7;
  const HEIGHT = 30;
  const LINES = 15;
  const seated = JURORS * HEIGHT * 3;
  const rnd = random(61);
  // Every line starts with its mark and has two words. White stays, red goes, green is new.
  const lines = [...'  --+++  -++ + '].map((kind) => {
    const first = 0.35 + rnd() * 0.75;
    return {
      hue: ({ '-': [1, 0.05, 0.06], '+': [0.02, 0.85, 0.26] } as Record<string, Vec>)[kind] ?? [0.8, 0.8, 0.8],
      words: [[-1.2, 0.09], [-1, first], [first - 0.9, 0.25 + rnd() * (1.75 - first)]],
    };
  });
  const live = (i: number, time: number): Bar => {
    // Seven seconds to read it, then the verdict goes round, and then the next one.
    const round = time % 10;
    const line = 1.1 - (round / 7) * LINES * 0.27;
    const clear = 1 - smooth((round - 8.8) / 1);
    if (i >= seated) {
      const k = i - seated;
      const y = 1.1 - floor(k / 3) * 0.27;
      const read = 0.2 + 0.4 * smooth((y - line) / 0.27) * clear + 1.1 * exp(-(((y - line) / 0.2) ** 2));
      const { hue, words } = lines[floor(k / 3)];
      const [from, long] = words[k % 3];
      return { at: [from + long / 2, y, 1.6], size: [long, 0.13, 0.08], glow: hue.map((c) => c * read) as Vec };
    }
    const j = floor(i / (HEIGHT * 3));
    const row = floor((i % (HEIGHT * 3)) / 3);
    const layer = (i % 3) - 1;
    const a = PI + ((j + 0.5) / JURORS) * PI;
    const turn = PI / 2 - a + PI;
    const y = -3.2 + row * 0.205;
    // Their eyes follow the line, not all of them equally fast. The verdict runs up through one after the other.
    const eyes = 0.6 * exp(-(((y - line - ((j * 3) % JURORS) * 0.07) / 0.17) ** 2));
    const verdict = 0.9 * exp(-(((row - (round - 7.3 - j * 0.13) * 34) / 2.6) ** 2));
    const glow = eyes + verdict;
    return {
      at: [cos(a) * 3.55 + sin(turn) * layer * 0.2, y, sin(a) * 3.3 + 0.6 + cos(turn) * layer * 0.2],
      size: [0.95, 0.15, 0.17],
      turn: [0, turn, 0],
      glow: [glow, glow * 0.42, glow * 0.07],
    };
  };
  // One juror after the other stands up. The document comes last.
  const order = ranks(Array.from({ length: BARS }, (_, i) => (i < seated ? floor(i / 90) * 14 + floor((i % 90) / 3) : 130 + (i - seated) / 3)));
  return pack(Array.from(order, (_, i) => live(i, 0)), { view, live, order, stagger: 0.72 });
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

const AGENTS = 6;
const PARTS = 12;
/** Where satellite `j` is, from the centre: high over the planet, or circling the whole globe. */
function satellite(j: number, time: number, horizon: boolean, out: Vector3) {
  if (!horizon) {
    const a = (j / AGENTS) * TAU + time * 0.22;
    return out.set(cos(a), sin(a) * (j % 2 ? 0.5 : -0.5), sin(a)).multiplyScalar(3.5);
  }
  const { beats, phase, way, off } = ORBITS[j];
  const turn = phase + beats * time * 0.23;
  // Most of the way round is out of sight, so they hurry there and take their time over the top.
  const a = turn - 0.6 * sin(turn);
  const side = cos(a) * sin(off);
  return out.set(sin(a) * cos(way) - side * sin(way), cos(a) * cos(off), sin(a) * sin(way) + side * cos(way)).multiplyScalar(ORBIT);
}

/**
 * CodeAtlas AI: one map of a repository, and six specialists reading it. A globe with satellites around it, or
 * (`horizon`) the top of a planet the satellites go all the way round, for when it fills the screen.
 */
export function atlas(view: View, horizon: boolean): Shape {
  const R = 2.75;
  const crew = AGENTS * PARTS;
  const lamp: Vec = [0.03, 1, 0.36];
  const spin = new Quaternion();
  const [point, ahead, out, side] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  const frame = new Matrix4();
  // The globe leans like the Earth does. The planet must not: leaning would turn the side where it stops into view.
  const up = horizon ? new Vector3(0, 1, 0) : new Vector3(0.16, 1, 0.1).normalize();
  /** Where the camera is, seen from the centre: a satellite is gone while it is behind the planet, which has gaps. */
  const eye = horizon ? new Vector3(0, 3.7, 5.7) : new Vector3(0, 4.6, 33);
  /** Where each satellite's light falls, now and a moment ago: they leave a trail on what they have read. */
  const TRAIL = 5;
  const beams = Array.from({ length: AGENTS * TRAIL }, () => new Vector3());
  const live = (i: number, time: number): Bar => {
    // Bars are asked for in order, so the first one is the moment to work out what they all need.
    if (i === 0) beams.forEach((beam, n) => satellite(n % AGENTS, time - floor(n / AGENTS) * 0.42, horizon, beam).normalize());
    if (i < crew) {
      const j = i % AGENTS;
      const part = floor(i / AGENTS);
      satellite(j, time, horizon, point);
      satellite(j, time + 0.02, horizon, ahead).sub(point);
      out.copy(point).normalize();
      side.crossVectors(out, ahead).normalize();
      euler.setFromRotationMatrix(frame.makeBasis(side, out, ahead.crossVectors(side, out)));
      // Two bars are the body, and the other ten are its wings.
      const wing = part < 2 ? 0 : (part % 2 ? 1 : -1) * (0.038 + floor((part - 2) / 2) * 0.0195);
      const away = ahead.subVectors(eye, point).normalize().dot(point);
      const k = (horizon ? 1 : 2.9) * (away > 0 ? 1 : smooth((sqrt(point.lengthSq() - away * away) - R + 0.1) / 0.25));
      point.addScaledVector(side, wing * k).addScaledVector(out, part === 1 ? 0.02 * k : 0);
      return {
        at: [point.x, point.y, point.z],
        size: part < 2 ? [0.036 * k, (0.036 - part * 0.02) * k, (0.05 - part * 0.02) * k] : [0.0155 * k, 0.005 * k, 0.062 * k],
        turn: [euler.x, euler.y, euler.z],
        glow: part < 2 ? [0.5, 1.5, 1] : [0, 0.9, 0.38],
      };
    }
    // Spread evenly over the globe, or over just the part of it that is in sight.
    const k = i - crew;
    const v = 1 - ((horizon ? 0.6 : 2) * (k + 0.5)) / (BARS - crew);
    const ring = sqrt(1 - v * v);
    const lon = k * PI * (3 - sqrt(5));
    point.set(cos(lon) * ring, v, sin(lon) * ring).applyQuaternion(spin.setFromAxisAngle(up, time * (horizon ? 0.035 : 0.12)));
    let light = 0;
    beams.forEach((beam, n) => (light = max(light, exp((beam.dot(point) - 1) * (horizon ? 170 : 40)) * (1 - floor(n / AGENTS) / TRAIL) ** 1.5)));
    return {
      at: [point.x * R, point.y * R, point.z * R],
      size: horizon ? [0.33, 0.052, 0.075] : [0.5, 0.075, 0.1],
      turn: [0, PI / 2 - Math.atan2(point.z, point.x), 0],
      glow: lamp.map((c) => c * light * 0.8) as Vec,
    };
  };
  return pack(Array.from({ length: BARS }, (_, i) => live(i, 0)), {
    view,
    live,
    // It grows from the pole down, and then they come to read it.
    order: ranks(Array.from({ length: BARS }, (_, i) => (i < crew ? BARS + (i % AGENTS) : i))),
    stagger: 0.6,
  });
}

/** Where the needle stands for an old, safe domain and for a brand-new one, as a share of the dial. */
const OLD = 0.07;
const NEW = 0.93;
const TIERS: Vec[] = [[0, 0.75, 0.24], [0.95, 0.6, 0.02], [1, 0.25, 0.01], [1, 0.02, 0.05]];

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
  return { at: [cos(a) * r, sin(a) * r - 1, 0.35 + ((k % 3) - 1) * 0.12], size: [0.075, 0.34 * (1.15 - r / 2.5), 0.1], turn: [0, 0, a], glow: [0.45, 0.45, 0.45] };
}

/** Noobie: a dial with four levels of risk. It starts in the green, and (`fresh`) the needle climbs into the red and shakes. */
export function dial(view: View, fresh: boolean): Shape {
  const bars = Array.from({ length: BARS }, (_, i) => dialBar(i, fresh ? NEW : OLD));
  // The scale runs up from the green, and the needle comes last.
  if (!fresh) return pack(bars, { view, stagger: 0.7, order: ranks(bars.map((_, i) => (i < 600 ? (i % 100) + floor(i / 100) * 2 : 112))) });
  return pack(bars, {
    view,
    way: (i, u) => dialBar(i, OLD + (NEW - OLD) * u ** 1.5),
    live: (i, time) => {
      const bar = dialBar(i, NEW + (sin(time * 31) + sin(time * 47)) * 0.004);
      const alarm = i < 600 && i % 100 > 74 ? 1 + 0.4 * sin(time * 6) : 1;
      return { ...bar, glow: bar.glow?.map((c) => c * alarm) as Vec };
    },
  });
}

/** The way up: three solid steps, one for each line beside them. 13 + 25 + 37 rows of 9 bars is exactly 675. */
export function stairs(view: View): Shape {
  const pitch = 5.25 / 37;
  const steps = [13, 25, 37];
  const where = steps.flatMap((rows, step) => Array.from({ length: rows * 9 }, (_, k) => ({ step, row: floor(k / 9), deep: k % 9 })));
  const bars = where.map(({ step, row, deep }): Bar => ({
    at: [(step - 1) * 2.45, -3.3 + (row + 0.5) * pitch, 1.6 - deep * 0.36],
    size: [2.38, pitch * 0.74, 0.3],
  }));
  // The edge of each step is lit, like in a theatre, and a brighter light goes up them.
  const live = (i: number, time: number): Bar => {
    const { step, row, deep } = where[i];
    if (deep || row < steps[step] - 1) return bars[i];
    const power = 0.4 + 1.6 * exp(-((((time * 0.9) % 5) - step - 0.8) ** 2) * 2.2);
    return { ...bars[i], glow: [power, power * 0.42, power * 0.08] };
  };
  // Built one after the other, from the ground up.
  return pack(bars, { view, live, stagger: 0.8, order: ranks(where.map(({ step, row, deep }) => step * 30 + row + deep * 0.1)) });
}
