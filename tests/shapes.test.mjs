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
  rise: shapes.rise(view),
  relay: shapes.streams(view),
  jury: shapes.jury(view),
  atlas: shapes.atlas(view, false),
  planet: shapes.atlas(view, true),
  dial: shapes.dial(view),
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

test('the windows show 10% and 85%', () => {
  assert.equal(Math.round((lit(shapes.wall(desktop, 0.1)) / BARS) * 100), 10);
  assert.equal(Math.round((lit(shapes.wall(desktop, 0.85)) / BARS) * 100), 85);
});

test('675 defects, then 91 left standing and 584 on the floor', () => {
  assert.equal(lit(shapes.defects(desktop, false)), 675);
  for (const view of [desktop, phone]) {
    const { data } = shapes.defects(view, true);
    const standing = Array.from({ length: BARS }, (_, i) => data[i * STRIDE + 1]).filter((y) => y > shapes.landing(view) + 0.5);
    assert.equal(standing.length, KEPT);
    assert.equal(BARS - standing.length, 584);
  }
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

test('all eight layers of a panel line up', () => {
  for (let device = 0; device < shapes.DEVICES.length; device++) {
    const { data } = shapes.panels(desktop, device);
    const layer = (l) => Array.from({ length: 84 }, (_, i) => data.subarray((l * 84 + i) * STRIDE, (l * 84 + i) * STRIDE + 2).join()).join();
    for (let l = 1; l < 8; l++) assert.equal(layer(l), layer(0), `device ${device + 1}, layer ${l + 1}`);
  }
});

test('letters always come out as 675 bars, however many slices the type gives', () => {
  for (const count of [1, 7, 110, 337, 338, 600, 674, 675]) {
    const rects = Array.from({ length: count }, (_, i) => ({ x: i % 20, y: i, w: 1 + (i % 3), h: 0.1 }));
    assert.equal(shapes.letters(rects, 0.6).data.length, BARS * STRIDE, `${count} slices`);
  }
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
