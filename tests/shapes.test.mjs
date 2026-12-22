/** The page says it is built from 675 bars and that 584 of them fall. These tests count them. */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import * as shapes from '../src/shapes.ts';

const { BARS, KEPT, STRIDE } = shapes;
const desktop = { w: 16, h: 10, x: 3.3, y: 0.3, scale: 1, tall: false };
const phone = { w: 4.6, h: 10, x: 0, y: 2, scale: 0.56, tall: true };
const lit = (shape) => Array.from({ length: BARS }, (_, i) => shape.data[i * STRIDE + 10] > 0).filter(Boolean).length;

const everyShape = (view) => ({
  scatter: shapes.scatter(view),
  eight: shapes.panels(view),
  ...Object.fromEntries(shapes.DEVICES.map((_, n) => [`device ${n + 1}`, shapes.panels(view, n)])),
  wall: shapes.wall(view, 0.1),
  lit: shapes.wall(view, 0.85),
  defects: shapes.defects(view, false),
  fallen: shapes.defects(view, true),
  home: shapes.home(view),
  relay: shapes.streams(view),
  jury: shapes.jury(view),
  atlas: shapes.atlas(view, false),
  planet: shapes.atlas(view, true),
  calm: shapes.dial(view, false),
  dial: shapes.dial(view, true),
  stairs: shapes.stairs(view),
});

test('every shape uses exactly 675 real bars, on a desktop and on a phone', () => {
  for (const view of [desktop, phone]) {
    for (const [name, shape] of Object.entries(everyShape(view))) {
      assert.equal(shape.data.length, BARS * STRIDE, name);
      const moving = new Float32Array(STRIDE);
      for (let i = 0; i < BARS; i++) {
        for (const time of shape.live ? [0, 7.3, 1000] : [0]) {
          const bar = shape.live ? (shape.live(i, time, moving), moving) : shape.data.subarray(i * STRIDE, (i + 1) * STRIDE);
          assert.ok(bar.every(Number.isFinite), `${name}: bar ${i} has a number that is not finite`);
          assert.ok(Math.abs(Math.hypot(...bar.subarray(3, 7)) - 1) < 1e-3, `${name}: bar ${i} has a broken rotation`);
          assert.ok(bar.subarray(7, 10).every((side) => side >= 0), `${name}: bar ${i} is inside out`);
        }
      }
    }
  }
});

test('the windows show 10% and 85%, whatever the light passing over them does', () => {
  const bar = new Float32Array(STRIDE);
  for (const share of [0.1, 0.85]) {
    const { live } = shapes.wall(desktop, share);
    for (const time of [0, 1.7, 4, 6.2]) {
      const on = Array.from({ length: BARS }, (_, i) => (live(i, time, bar), bar[10] > 0)).filter(Boolean).length;
      assert.equal(Math.round((on / BARS) * 100), share * 100, `after ${time} s`);
    }
  }
});

test('675 defects, then 91 left standing and 584 in a heap that is really stacked', () => {
  assert.equal(lit(shapes.defects(desktop, false)), 675);
  for (const view of [desktop, phone]) {
    const { data } = shapes.defects(view, true);
    const before = shapes.defects(view, false).data;
    const floor = shapes.landing(view);
    const boxes = [];
    for (let i = 0; i < BARS; i++) {
      const [x, y, z, a, b, c, d, ...rest] = data.subarray(i * STRIDE, (i + 1) * STRIDE);
      if (rest[3]) continue; // the ones that stay are lit
      // Each box lies on one of its sides: one axis points up, the other two are its footprint.
      const axes = [[1 - 2 * (b * b + c * c), 2 * (a * b + c * d), 2 * (a * c - b * d)], [2 * (a * b - c * d), 1 - 2 * (a * a + c * c), 2 * (b * c + a * d)], [2 * (a * c + b * d), 2 * (b * c - a * d), 1 - 2 * (a * a + b * b)]].map((v, k) => ({ v, half: rest[k] / 2 }));
      const up = axes.find(({ v }) => Math.abs(v[1]) > 0.999);
      assert.ok(up, 'a box is balancing on an edge');
      boxes.push({ x, z, foot: y - up.half - floor, top: y + up.half - floor, flat: axes.filter((axis) => axis !== up) });
      assert.ok(Math.abs(x - before[i * STRIDE]) < 0.85, 'a box lands far from where it fell');
    }
    assert.equal(boxes.length, 584);
    assert.equal(BARS - boxes.length, KEPT);
    /** How far one reaches over the other, seen from above. */
    const over = (p, q) => Math.min(...[...p.flat, ...q.flat].map(({ v }) => {
      const reach = [...p.flat, ...q.flat].reduce((sum, f) => sum + f.half * Math.abs(f.v[0] * v[0] + f.v[2] * v[2]), 0);
      return reach - Math.abs((p.x - q.x) * v[0] + (p.z - q.z) * v[2]);
    }));
    let slivers = 0;
    for (const p of boxes) {
      const near = boxes.filter((q) => q !== p && Math.hypot(p.x - q.x, p.z - q.z) < 0.5).map((q) => [q, over(p, q)]).filter(([, by]) => by > 0);
      assert.ok(near.every(([q, by]) => by < 0.005 || q.top < p.foot + 0.005 || q.foot > p.top - 0.005), 'two boxes are in the same place');
      const held = near.filter(([q]) => Math.abs(q.top - p.foot) < 0.005).map(([, by]) => by);
      assert.ok(p.foot < 0.005 || held.length, 'a box hangs in the air');
      if (p.foot > 0.005 && Math.max(...held) < 0.04 * view.scale) slivers++;
    }
    assert.ok(slivers < 6, `${slivers} boxes are held by a sliver`);
  }
});

test('the house is finished: four panes lit, and the bars left over go up the chimney', () => {
  const { live } = shapes.home({ ...desktop, x: 0, y: 0 });
  const bars = Array.from({ length: BARS }, (_, i) => { const out = new Float32Array(STRIDE); live(i, 5, out); return out; });
  const sparks = bars.filter((b) => b[7] === b[8] && b[8] === b[9]);
  assert.ok(sparks.length > 20 && sparks.length < 60, `${sparks.length} sparks`);
  assert.equal(bars.filter((b) => b[10] > 0.5 && !sparks.includes(b)).length, 4);
  assert.ok(bars.every((b) => b[1] > -3.31), 'something is under the floor');
});

test('nothing jumps or tumbles: every bar of every living shape moves smoothly, from one frame to the next', () => {
  for (const [name, { live }] of Object.entries(everyShape(desktop))) {
    if (!live || name === 'dial') continue; // the needle is meant to shake
    const now = new Float32Array(BARS * STRIDE);
    const aim = new Float32Array(STRIDE);
    for (let i = 0; i < BARS; i++) { live(i, 0, aim); now.set(aim, i * STRIDE); }
    // Every seventh bar, for a minute, at 30 frames a second.
    for (let time = 0; time < 60; time += 1 / 30) {
      live(0, time, aim);
      for (let i = 0; i < BARS; i += 7) {
        const o = i * STRIDE;
        const was = now.slice(o, o + STRIDE);
        live(i, time, aim);
        shapes.approach(now, o, aim, 0.27);
        const long = Math.hypot(now[o + 3], now[o + 4], now[o + 5], now[o + 6]);
        assert.ok(long > 0.9, `${name}: bar ${i} loses its rotation after ${time.toFixed(1)} s`);
        const same = Math.abs(was[3] * now[o + 3] + was[4] * now[o + 4] + was[5] * now[o + 5] + was[6] * now[o + 6]) / long / Math.hypot(...was.subarray(3, 7));
        assert.ok(2 * Math.acos(Math.min(1, same)) < 0.2 || now[o + 7] < 0.02, `${name}: bar ${i} tumbles after ${time.toFixed(1)} s`);
      }
    }
  }
});

test('the needle goes from the green to the red without a jump, and lights the dial up on the way', () => {
  const calm = shapes.dial(desktop, false).data;
  const { data: red, way } = shapes.dial(desktop, true);
  const bar = new Float32Array(STRIDE);
  const at = (u) => Array.from({ length: BARS }, (_, i) => (way(i, u, bar), [...bar]));
  assert.deepEqual(at(0).flat(), [...calm]);
  assert.deepEqual(at(1).flat(), [...red]);
  const bright = [0, 0.25, 0.5, 0.75, 1].map((u) => at(u).filter((b) => Math.max(...b.slice(10)) > 0.2).length);
  assert.deepEqual(bright, [...bright].sort((a, b) => a - b));
  assert.ok(bright[4] > bright[0] * 5);
});

test('the steps are solid blocks: every row is full and nothing sticks out', () => {
  const { data } = shapes.stairs(desktop);
  const rows = new Map();
  for (let i = 0; i < BARS; i++) {
    const [x, y, z] = data.subarray(i * STRIDE, i * STRIDE + 3);
    const row = `${x.toFixed(2)} ${y.toFixed(3)}`;
    rows.set(row, [...(rows.get(row) ?? []), z.toFixed(2)]);
  }
  assert.equal(new Set([...rows.values()].map((depths) => depths.sort().join())).size, 1);
});

test('the place where the planet stops is never on screen, on any wide screen, however long you stay', () => {
  for (const w of [11.5, 13.3, 16, 17.8, 21, 24]) {
    for (const ceiling of [-1.5, 0, 1.5]) {
      const view = shapes.planet({ ...desktop, w }, ceiling);
      const { live } = shapes.atlas(view, true);
      const bar = new Float32Array(STRIDE);
      for (const time of [0, 45, 90, 500]) {
        for (let i = BARS - 40; i < BARS; i++) {
          live(i, time, bar);
          assert.ok(bar[1] < -view.h / 2, `the edge shows at y = ${bar[1].toFixed(2)} on a screen ${w} wide after ${time} s`);
        }
      }
    }
  }
});

test('the satellites go all the way round the planet, never touch in sight, and never leave the sky empty', () => {
  const { live } = shapes.atlas({ ...desktop, x: 0, y: 0 }, true);
  const bar = new Float32Array(STRIDE);
  const lowest = Array(6).fill(0);
  for (let time = 0; time < (2 * Math.PI) / 0.23; time += 0.05) {
    const at = [0, 1, 2, 3, 4, 5].map((j) => (live(j, time, bar), [...bar.subarray(0, 3)]));
    at.forEach(([, y], j) => (lowest[j] = Math.min(lowest[j], y)));
    const up = at.map(([, y]) => y > 1.8);
    assert.ok(up.filter(Boolean).length >= 2, `an empty sky after ${time.toFixed(1)} s`);
    for (let a = 0; a < 6; a++) for (let b = 0; b < a; b++) assert.ok(!(up[a] || up[b]) || Math.hypot(...at[a].map((v, c) => v - at[b][c])) > 0.27, `${b} and ${a} meet after ${time.toFixed(1)} s`);
  }
  assert.ok(lowest.every((y) => y < -2.8), `some never go underneath: ${lowest.map((y) => y.toFixed(2))}`);
});

test('a satellite lights up the ground below it, and leaves the rest dark', () => {
  for (const horizon of [true, false]) {
    const { live } = shapes.atlas({ ...desktop, x: 0, y: 0 }, horizon);
    const bars = Array.from({ length: BARS }, (_, i) => { const out = new Float32Array(STRIDE); live(i, 3, out); return out; });
    const ground = bars.slice(72);
    const angle = (a, b) => Math.acos((a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a.subarray(0, 3)) * Math.hypot(...b.subarray(0, 3))));
    for (const craft of bars.slice(0, 6)) {
      const below = ground.reduce((near, bar) => (angle(bar, craft) < angle(near, craft) ? bar : near));
      if (angle(below, craft) < 0.09) assert.ok(below[11] > 0.35, `only ${below[11].toFixed(2)} below a satellite`);
    }
    assert.ok(ground.filter((bar) => bar[11] < 0.1).length > ground.length / 2, 'most of it is lit');
  }
});

test('all eight layers of a panel line up, and no two parts of one overlap', () => {
  for (let device = 0; device < shapes.DEVICES.length; device++) {
    const { data } = shapes.panels(desktop, device);
    const layer = (l) => Array.from({ length: 84 }, (_, i) => data.subarray((l * 84 + i) * STRIDE, (l * 84 + i) * STRIDE + 2).join()).join();
    for (let l = 1; l < 8; l++) assert.equal(layer(l), layer(0), `device ${device + 1}, layer ${l + 1}`);
    const apart = (a, b, c) => Math.abs(data[a * STRIDE + c] - data[b * STRIDE + c]) >= (data[a * STRIDE + 7 + c] + data[b * STRIDE + 7 + c]) / 2 - 1e-4;
    for (let a = 0; a < 84; a++) for (let b = 0; b < a; b++) assert.ok(apart(a, b, 0) || apart(a, b, 1), `device ${device + 1}: parts ${b} and ${a} are in the same place`);
  }
});

test('the eight panels each come over in one piece, and the front one docks last', () => {
  const { order } = shapes.panels(desktop, 0);
  const layers = Array.from({ length: 8 }, (_, l) => new Set(order.subarray(l * 84, (l + 1) * 84)));
  assert.ok(layers.every((times) => times.size === 1), 'a panel comes apart on the way');
  const times = layers.map(([time]) => time);
  assert.deepEqual(times, [...times].sort((a, b) => b - a));
});

test('letters always come out as 675 bars, and no slice is cut where it shows', () => {
  for (const count of [1, 7, 110, 337, 338, 600, 674, 675]) {
    const rects = Array.from({ length: count }, (_, i) => ({ x: i % 20, y: i, w: 1 + (i % 3), h: 0.1 }));
    const { data } = shapes.letters(rects, 0.6);
    assert.equal(data.length, BARS * STRIDE, `${count} slices`);
    const seen = new Set();
    for (let i = 0; i < BARS; i++) {
      const [x, y] = data.subarray(i * STRIDE, i * STRIDE + 2);
      seen.add(y);
      assert.ok(x === rects[y].x && data[i * STRIDE + 7] === rects[y].w, `slice ${y} of ${count} is not in one piece`);
    }
    assert.equal(seen.size, count, `${count - seen.size} slices of ${count} are missing`);
  }
  // The braces share the 675 with the CSS between them, which stays between them.
  const braces = [0, 10].flatMap((x) => Array.from({ length: 40 }, (_, i) => ({ x, y: i / 4, w: 2, h: 0.2 })));
  const css = shapes.rules(braces);
  assert.equal(shapes.letters(braces, 1, css).data.length, BARS * STRIDE);
  for (const { at, size } of css) assert.ok(at[0] - size[0] / 2 > 1 && at[0] + size[0] / 2 < 9 && at[1] > 0 && at[1] < 10);
  // A ring: two strokes per row in the middle, one at the top and bottom, never more than the bars allow.
  const ring = shapes.slice((x, y) => Math.abs(Math.hypot(x - 100, y - 100) - 80) < 15, 200, [[0, 200]], 64);
  assert.ok(ring.length > 64 && ring.length <= BARS);
});

test('every shape named in the page has lighting and something to build it', async () => {
  const [html, stage] = await Promise.all(['index.html', 'src/stage.ts'].map((f) => readFile(new URL(`../${f}`, import.meta.url), 'utf8')));
  const names = [...html.matchAll(/data-shapes="([^"]+)"/g)].flatMap(([, list]) => list.split(' ').map((s) => s.split(':')[0]));
  assert.ok(names.length > 10);
  for (const name of names) {
    assert.match(stage, new RegExp(`\\n  ${name}: mood\\(`), `no lighting for "${name}"`);
    assert.ok(html.includes(`data-trace="${name}"`) || stage.includes(`      ${name}: () =>`), `nothing builds "${name}"`);
  }
});
