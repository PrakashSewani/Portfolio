/**
 * The stage: one WebGL scene behind the whole page. `render(t)` shows the sculpture at position `t`
 * on the list of shapes; 2.5 is halfway between the third and the fourth.
 */
import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  Color,
  ConeGeometry,
  DoubleSide,
  Fog,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshDepthMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  RGBADepthPacking,
  Scene,
  ShaderMaterial,
  SpotLight,
  Vector3,
  WebGLRenderer,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import * as shapes from './shapes';
import { BARS, FLOOR, STRIDE, type Rect, type Shape, type View } from './shapes';

/** The lighting plan. Colour on this site only ever comes from light. */
interface Mood {
  key: string;
  keyPower: number;
  left: string;
  leftPower: number;
  right: string;
  rightPower: number;
  env: number;
  /** 0 = dark theatre, 1 = house lights up. */
  house: number;
  /** Camera, in degrees around the sculpture. */
  yaw: number;
  pitch: number;
  zoom: number;
  /** Underside of the sculpture, in its own units, when it stands on the floor. */
  stands?: number;
}
const mood = (m: Partial<Mood>): Mood => ({
  key: '#ffe9cf',
  keyPower: 5,
  left: '#4a7dff',
  leftPower: 4,
  right: '#ff9a52',
  rightPower: 2,
  env: 0.55,
  house: 0,
  yaw: 0,
  pitch: 2,
  zoom: 1,
  ...m,
});
const MOODS: Record<string, Mood> = {
  name: mood({ yaw: -6, pitch: -1, keyPower: 8, leftPower: 7, rightPower: 5, env: 1 }),
  scatter: mood({ key: '#9db8ff', keyPower: 2, left: '#2f5dff', leftPower: 6, right: '#7a3cff', rightPower: 4, env: 0.3, yaw: 10, pitch: 3, zoom: 0.92 }),
  eight: mood({ keyPower: 4, env: 0.6, yaw: -10, pitch: 5 }),
  one: mood({ keyPower: 6, env: 0.8, yaw: -24, pitch: 6, stands: -3.38 }),
  wall: mood({ key: '#8fa8d8', keyPower: 1.2, leftPower: 2, rightPower: 0.6, env: 0.18, yaw: -20, pitch: -2, stands: -3.5 }),
  lit: mood({ key: '#ffd9ae', keyPower: 1.6, leftPower: 2, rightPower: 2, env: 0.28, yaw: 14, pitch: -2, stands: -3.5 }),
  defects: mood({ key: '#ff3020', keyPower: 1, left: '#ff1a10', leftPower: 3, right: '#ff1a10', rightPower: 2, env: 0.06, yaw: 5, pitch: 5 }),
  // The same camera as before the fall, so that down is down.
  fallen: mood({ keyPower: 12, leftPower: 3, rightPower: 3, env: 1.25, yaw: 5, pitch: 5 }),
  rise: mood({ key: '#7f9cff', keyPower: 2, left: '#2446ff', leftPower: 5, right: '#ff8a3c', rightPower: 2, env: 0.25, yaw: 0, pitch: 4 }),
  relay: mood({ keyPower: 3, left: '#2f6bff', leftPower: 7, right: '#8a4dff', rightPower: 5, env: 0.4, yaw: -26, pitch: 9 }),
  jury: mood({ key: '#ffcf8a', keyPower: 6, left: '#ff9d2e', leftPower: 4, right: '#ffb45c', rightPower: 4, env: 0.35, yaw: 6, pitch: 11, stands: -3.32 }),
  atlas: mood({ keyPower: 4, left: '#00d68a', leftPower: 7, right: '#1fa3ff', rightPower: 5, env: 0.45, yaw: 0, pitch: 8 }),
  calm: mood({ keyPower: 3, left: '#12c96a', leftPower: 5, right: '#1fae8a', rightPower: 4, env: 0.35, yaw: 14, pitch: 4 }),
  dial: mood({ keyPower: 3, left: '#ff2f4e', leftPower: 5, right: '#ff5a2e', rightPower: 4, env: 0.35, yaw: -16, pitch: 4 }),
  class: mood({ keyPower: 6, left: '#a64dff', leftPower: 8, right: '#3d6bff', rightPower: 5, env: 0.7, yaw: -18, pitch: 3 }),
  braces: mood({ keyPower: 5, left: '#a64dff', leftPower: 9, right: '#3d6bff', rightPower: 7, env: 0.5, yaw: 20, pitch: 4 }),
  stairs: mood({ keyPower: 7, leftPower: 4, rightPower: 3, env: 0.6, yaw: -30, pitch: 12, stands: -3.34 }),
  turn: mood({ key: '#ffffff', keyPower: 3, left: '#ffffff', leftPower: 2, right: '#ffffff', rightPower: 2, env: 1, house: 1, yaw: 6, pitch: 1 }),
};

const FOV = 30;
const DISTANCE = 5 / Math.tan(MathUtils.degToRad(FOV / 2));

/** A unit box with rounded edges whose corners the shader pushes out, so every size has the same bevel. */
function barGeometry() {
  const n = 3;
  const geometry = new BoxGeometry(1, 1, 1, n, n, n).deleteAttribute('uv');
  const { position, normal } = geometry.attributes;
  const corner = new Float32Array(position.count * 3);
  const v = new Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    const sign = v.toArray().map(Math.sign);
    corner.set(sign, i * 3);
    v.set(v.x - (sign[0] * 0.5) / n, v.y - (sign[1] * 0.5) / n, v.z - (sign[2] * 0.5) / n).normalize();
    position.setXYZ(i, v.x, v.y, v.z);
    normal.setXYZ(i, v.x, v.y, v.z);
  }
  return geometry.setAttribute('corner', new BufferAttribute(corner, 3));
}

function bevel(shader: WebGLProgramParametersWithUniforms) {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec3 corner;\nattribute vec3 size;\nattribute vec3 glow;\nvarying vec3 vGlow;')
    .replace(
      '#include <begin_vertex>',
      `vec3 halfSize = size * .5;
       float radius = min(.028, min(halfSize.x, min(halfSize.y, halfSize.z)) * .8);
       vec3 transformed = corner * (halfSize - radius) + position * radius;
       vGlow = glow;`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vGlow;')
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vGlow * 1.15;');
}

/** A photographer's studio for the metal to reflect: softboxes in a black room. */
function studio(renderer: WebGLRenderer) {
  const room = new Scene();
  const softbox = (color: string, power: number, w: number, h: number, x: number, y: number, z: number) => {
    const box = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power), side: DoubleSide }));
    box.position.set(x, y, z);
    box.lookAt(0, 0, 0);
    room.add(box);
  };
  softbox('#ffffff', 11, 16, 3.2, 0, 10, 4);
  softbox('#fff1e0', 4, 2, 11, -10, 1, 5);
  softbox('#dfe8ff', 5, 1.4, 12, 10, 2, 2);
  softbox('#ffffff', 2.3, 13, 5, -2, 4.5, 12);
  softbox('#ffffff', 2, 12, 1, 0, -9, 5);
  return new PMREMGenerator(renderer).fromScene(room, 0.035).texture;
}

/** Slice an element's text into bars exactly where the browser drew it, in world units. Also gives the letters' height. */
function trace(el: HTMLElement, W: number, H: number): [Rect[], number] {
  const style = getComputedStyle(el);
  const frame = el.closest('.frame')!.getBoundingClientRect();
  const box = el.getBoundingClientRect();
  const k = Math.min(3, 1400 / box.width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(box.width * k);
  canvas.height = Math.ceil(box.height * k * 1.2);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.scale(k, k);
  ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const { actualBoundingBoxAscent: cap, fontBoundingBoxAscent: ascent } = ctx.measureText('H');
  const reach = el.dataset.reach ? Number(el.dataset.reach) : 0.012;
  const range = document.createRange();
  const lines = (el.children.length ? [...el.children] : [el]).map((line): [number, number] => {
    const node = line.firstChild as Text;
    let baseline = 0;
    [...node.data].forEach((ch, i) => {
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const at = range.getBoundingClientRect();
      baseline = at.top + ascent - box.top;
      ctx.fillText(style.textTransform === 'uppercase' ? ch.toUpperCase() : ch, at.left - box.left, baseline);
    });
    return [(baseline - cap * (1 + reach)) * k, (baseline + cap * reach) * k];
  }).filter(([top], i, all) => top !== all[i - 1]?.[0]); // two words on one line are cut once
  const { data, width } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const unit = 10 / H;
  const rects = shapes
    .slice((x, y) => data[(y * width + x) * 4 + 3] > 127, width, lines, Math.min(64, Math.floor(cap / 3.2)))
    .map((r) => ({
      x: (r.x / k + box.left - frame.left - W / 2) * unit,
      y: (H / 2 - (r.y / k + box.top - frame.top)) * unit,
      w: (r.w / k) * unit,
      h: (r.h / k) * unit,
    }));
  return [rects, cap * unit];
}

const ease = (u: number) => u * u * u * (u * (u * 6 - 15) + 10);
const clamp = (u: number) => Math.min(1, Math.max(0, u));

/** `frames` holds, for each name, the frame of the section it belongs to. */
export function createStage(canvas: HTMLCanvasElement, names: string[], frames: HTMLElement[], still: boolean) {
  // Throws without WebGL, or when it would run in software: the caller then shows the words alone.
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  // Everything far away falls into the dark of the theatre.
  const haze = new Fog('#000', 17, 37);
  scene.fog = haze;
  scene.environment = studio(renderer);
  const camera = new PerspectiveCamera(FOV, 1, 1, 80);

  // The bars, and their reflection in the stage floor.
  const geometry = barGeometry();
  const metal = new MeshPhysicalMaterial({ color: '#d9d9dc', metalness: 0.92, roughness: 0.3, clearcoat: 0.3, clearcoatRoughness: 0.25 });
  metal.onBeforeCompile = bevel;
  const bars = new InstancedMesh(geometry, metal, BARS);
  const size = new InstancedBufferAttribute(new Float32Array(BARS * 3), 3);
  const glow = new InstancedBufferAttribute(new Float32Array(BARS * 3), 3);
  geometry.setAttribute('size', size).setAttribute('glow', glow);
  bars.customDepthMaterial = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  bars.customDepthMaterial.onBeforeCompile = bevel;
  bars.castShadow = bars.receiveShadow = true;
  bars.frustumCulled = false;
  const mirror = new Group();
  const reflection = new InstancedMesh(geometry, metal, BARS);
  reflection.instanceMatrix = bars.instanceMatrix;
  reflection.frustumCulled = false;
  mirror.add(reflection);
  mirror.scale.y = -1;
  const floor = new Mesh(new PlaneGeometry(120, 60), new MeshStandardMaterial({ roughness: 0.85, transparent: true, envMapIntensity: 0 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(bars, mirror, floor);

  const light = (x: number, y: number, z: number, angle: number) => {
    const spot = new SpotLight('#fff', 1, 0, angle, 1, 0);
    spot.position.set(x, y, z);
    scene.add(spot, spot.target);
    return spot;
  };
  const key = light(-3, 12, 13, 0.42);
  const left = light(-14, 3, -7, 0.9);
  const right = light(14, 5, -8, 0.9);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 4;
  key.shadow.camera.far = 40;
  key.shadow.bias = -0.0006;
  key.shadow.radius = 5;

  const torch = new PointLight('#fff4e6', 0, 5, 1.4);
  scene.add(torch);

  // The follow-spot's beam, caught in the haze.
  const beam = new Mesh(
    new ConeGeometry(4.6, 17, 64, 1, true).translate(0, -8.5, 0),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      uniforms: { power: { value: 0 } },
      vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'uniform float power; varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ float edge = pow(abs(dot(normalize(vN), normalize(vV))), 2.6); float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5; gl_FragColor = vec4(vec3(1., .93, .82) * edge * pow(vUv.y, 2.6) * power + grain / 160. * step(.02, vUv.y), 1.); }',
    }),
  );
  beam.position.set(0, 12.5, -3);
  scene.add(beam);

  const moods = names.map((name) => MOODS[name]);
  const list: Shape[] = [];
  const now = new Float32Array(BARS * STRIDE);
  const aim = new Float32Array(STRIDE);
  const aimB = new Float32Array(STRIDE);
  const pace = Float32Array.from({ length: BARS }, (_, i) => 7 + ((i * 37) % 11) * 0.55);
  const view: View = { w: 16, h: 10, x: 0, y: 0, scale: 1, tall: false };
  let device = 0;
  let first = true;
  let floors: number[] = [];
  /** What the camera turns around, per shape: the shape itself, or the middle of the screen for the big lettering. */
  let pivots: number[] = [];

  /** If a device can't keep up, trade sharpness for smoothness, one step at a time. */
  let ratio = Math.min(devicePixelRatio, 2);
  let slow = 0;
  function keepUp(dt: number) {
    slow = dt > 1 / 42 ? slow + 1 : Math.max(0, slow - 2);
    if (slow < 12 || ratio <= 0.75) return;
    slow = 0;
    ratio = Math.max(0.75, ratio - 0.25);
    renderer.setPixelRatio(ratio);
  }

  const pointer = { x: 0, y: 0, tx: 0, ty: 0, power: 0, target: 0 };
  const ripple = { x: 0, y: 0, at: -10 };
  const toWorld = (px: number, py: number): [number, number] => [(px / canvas.clientWidth - 0.5) * view.w, (0.5 - py / canvas.clientHeight) * view.h];

  /** Beside the words on a wide screen, on the side the section asks for; on a tall one, in the room above them. */
  function place(frame: HTMLElement): View {
    const at = (px: number) => 5 - (px * 10) / canvas.clientHeight;
    // Layout positions, not where the words are drawn: they slide down when the address bar goes, and render() follows.
    const words = frame.querySelector<HTMLElement>('.say');
    if (view.tall) {
      const ceiling = at(66);
      const ground = at((words?.offsetTop ?? frame.clientHeight) - 14);
      return { ...view, y: (ceiling + ground) / 2, scale: Math.max(0, Math.min(view.w / 8.2, (ceiling - ground) / 7.5)) };
    }
    // Centred means huge: a planet that comes up to just below the words.
    if (frame.dataset.side === 'center' && words) return shapes.planet(view, at(words.offsetTop + words.offsetHeight) - 0.7);
    const x = view.w * (frame.dataset.side === 'left' ? -0.205 : 0.205);
    return { ...view, x, y: at(frame.clientHeight / 2) + 0.3, scale: Math.min(1, (view.w / 2 - 0.4) / 7.6) };
  }

  function build(name: string): Shape {
    const traced = document.querySelector<HTMLElement>(`[data-trace="${name}"]`);
    if (traced) {
      const [rects, cap] = trace(traced, canvas.clientWidth, canvas.clientHeight);
      return shapes.letters(rects, cap * 0.3, name === 'braces' ? shapes.rules(rects) : []);
    }
    const spot = place(frames[names.indexOf(name)]);
    const make: Record<string, () => Shape> = {
      scatter: () => shapes.scatter(spot),
      eight: () => shapes.panels(spot),
      one: () => shapes.panels(spot, device),
      wall: () => shapes.wall(spot, 0.1),
      lit: () => shapes.wall(spot, 0.85),
      defects: () => shapes.defects(spot, false),
      fallen: () => shapes.defects(spot, true),
      rise: () => shapes.rise(spot),
      relay: () => shapes.streams(spot),
      jury: () => shapes.jury(spot),
      atlas: () => shapes.atlas(spot, !view.tall),
      calm: () => shapes.dial(spot, false),
      dial: () => shapes.dial(spot, true),
      stairs: () => shapes.stairs(spot),
    };
    return make[name]();
  }

  /** Match the screen straight away. The bars glide to their new places once resize() has worked them out. */
  function fit() {
    const { clientWidth: w, clientHeight: h } = canvas;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    view.w = (10 * w) / h;
    view.tall = document.documentElement.classList.contains('stacked');
    beam.position.x = view.tall ? 0 : -0.28 * view.w;
  }

  function resize() {
    fit();
    names.forEach((name, i) => (list[i] = build(name)));
    const spots = frames.map(place);
    pivots = spots.map(({ x }, i) => (i === 0 || i === names.length - 1 ? 0 : x));
    floors = moods.map(({ stands }, i) => {
      if (names[i] === 'defects' || names[i] === 'fallen') return shapes.landing(spots[i]);
      if (names[i] === 'atlas' && !view.tall) return FLOOR * 6; // out of the planet's way
      return stands === undefined ? FLOOR : spots[i].y + stands * spots[i].scale;
    });
    // The name stands on the floor, wherever the layout put it.
    floors[0] = Math.min(...Array.from({ length: BARS }, (_, i) => list[0].data[i * STRIDE + 1] - list[0].data[i * STRIDE + 8] / 2)) - 0.04;
  }

  const mix = (a: Mood, b: Mood, f: number, k: 'keyPower' | 'leftPower' | 'rightPower' | 'env' | 'house' | 'yaw' | 'pitch' | 'zoom') => a[k] + (b[k] - a[k]) * f;
  const tint = new Color();
  const gel = (spot: SpotLight, a: string, b: string, f: number, power: number) => {
    spot.color.set(a).lerp(tint.set(b), f);
    spot.intensity = power;
  };
  const graphite = new Color('#1b1b1f');
  const silver = new Color('#d9d9dc');
  const white = new Color('#f4f4f4');
  const polish = new Color('#050507');

  /** Where a shape wants bar `i` right now. A bar trails a moving target by 1 / pace seconds, so it aims that far ahead. */
  function target(shape: Shape, i: number, clock: number, out: Float32Array) {
    if (shape.live) shape.live(i, still ? clock : clock + 1 / pace[i], out);
    else for (let c = 0; c < STRIDE; c++) out[c] = shape.data[i * STRIDE + c];
  }

  /** `grown` is how many pixels the address bar has given back. The sculpture stays in the middle of what is visible. */
  let lift = 0;
  function render(t: number, dt: number, time: number, intro: number, grown: number) {
    keepUp(dt);
    lift += (grown / 2 - lift) * (still ? 1 : 1 - Math.exp(-dt * 7));
    const a = Math.min(names.length - 1, Math.floor(t));
    const b = Math.min(names.length - 1, a + 1);
    const f = t - a;
    const A = list[a];
    const B = list[b];
    const clock = still ? 0 : time;

    pointer.x += (pointer.tx - pointer.x) * (1 - Math.exp(-dt * 5));
    pointer.y += (pointer.ty - pointer.y) * (1 - Math.exp(-dt * 5));
    pointer.power += (pointer.target - pointer.power) * (1 - Math.exp(-dt * 3));
    const sway = (A.sway + (B.sway - A.sway) * f) * intro;
    const since = time - ripple.at;
    const matrix = bars.instanceMatrix.array;

    for (let i = 0; i < BARS; i++) {
      const o = i * STRIDE;
      target(A, i, clock, aim);
      if (f > 0 && B.way) B.way(i, f, aim);
      else if (f > 0) {
        target(B, i, clock, aimB);
        const u = clamp((f - B.order[i] * B.stagger) / (1 - B.stagger));
        const e = B.fall ? u : ease(u);
        const flip = aim[3] * aimB[3] + aim[4] * aimB[4] + aim[5] * aimB[5] + aim[6] * aimB[6] < 0 ? -1 : 1;
        for (let c = 0; c < STRIDE; c++) aim[c] += ((c > 2 && c < 7 ? flip : 1) * aimB[c] - aim[c]) * (B.fall && c === 1 ? u * u : e);
        if (!B.fall) aim[2] += Math.sin(Math.PI * e) * (1 + (i % 7) * 0.35);
      }

      // The room reacts: a slow ripple at rest, a push under the pointer, a shockwave on a click.
      const dx = aim[0] - pointer.x;
      const dy = aim[1] - pointer.y;
      const push = still ? 0 : Math.exp(-(dx * dx + dy * dy) / 2.2) * pointer.power;
      const reach = Math.hypot(aim[0] - ripple.x, aim[1] - ripple.y) - since * 11;
      const wave = still || since > 2.5 ? 0 : Math.exp(-reach * reach * 0.9) * Math.exp(-since * 1.3);
      const tilt = Math.sin(aim[0] * 0.55 - aim[1] * 0.35 - clock * 0.75) * 0.3 * sway + push * 0.7 + wave * 0.9;
      aim[2] += push * 0.75 + wave * 1.3;

      // Bars arrive at their own pace, except where they have to stay in one piece, like a needle.
      const k = first || still ? 1 : 1 - Math.exp(-dt * (B.way ? 14 : pace[i]));
      for (let c = 0; c < STRIDE; c++) now[o + c] += (aim[c] - now[o + c]) * k;

      // Rotation: the bar's own, then the tilt about its long axis.
      const s = Math.sin(-tilt / 2);
      const w = Math.cos(tilt / 2);
      let [x, y, z, q] = [now[o + 3] * w + now[o + 6] * s, now[o + 4] * w + now[o + 5] * s, now[o + 5] * w - now[o + 4] * s, now[o + 6] * w - now[o + 3] * s];
      const n = 1 / (Math.hypot(x, y, z, q) || 1);
      x *= n; y *= n; z *= n; q *= n;
      const m = i * 16;
      matrix[m] = 1 - 2 * (y * y + z * z);
      matrix[m + 1] = 2 * (x * y + z * q);
      matrix[m + 2] = 2 * (x * z - y * q);
      matrix[m + 4] = 2 * (x * y - z * q);
      matrix[m + 5] = 1 - 2 * (x * x + z * z);
      matrix[m + 6] = 2 * (y * z + x * q);
      matrix[m + 8] = 2 * (x * z + y * q);
      matrix[m + 9] = 2 * (y * z - x * q);
      matrix[m + 10] = 1 - 2 * (x * x + y * y);
      matrix[m + 12] = now[o];
      matrix[m + 13] = now[o + 1];
      matrix[m + 14] = now[o + 2];
      matrix[m + 15] = 1;
      for (let c = 0; c < 3; c++) {
        size.array[i * 3 + c] = now[o + 7 + c];
        glow.array[i * 3 + c] = now[o + 10 + c];
      }
    }
    first = false;
    bars.instanceMatrix.needsUpdate = size.needsUpdate = glow.needsUpdate = true;

    const [ma, mb, e] = [moods[a], moods[b], ease(f)];
    const house = mix(ma, mb, e, 'house');
    gel(key, ma.key, mb.key, e, mix(ma, mb, e, 'keyPower') * intro);
    gel(left, ma.left, mb.left, e, mix(ma, mb, e, 'leftPower') * intro);
    gel(right, ma.right, mb.right, e, mix(ma, mb, e, 'rightPower') * intro);
    // The first light of the evening sweeps in from the wings; after that it follows the pointer.
    key.target.position.set(pointer.x * 0.5 - (1 - ease(intro)) * 15, pointer.y * 0.35, 0);
    torch.position.set(pointer.x, pointer.y, 2.6);
    torch.intensity = 26 * pointer.power * (1 - house);
    scene.environmentIntensity = mix(ma, mb, e, 'env') * intro;
    scene.environmentRotation.y = pointer.x * 0.05 + t * 0.22;
    metal.color.copy(silver).lerp(graphite, house);
    floor.position.y = floors[a] + (floors[b] - floors[a]) * e;
    mirror.position.y = floor.position.y * 2;
    // As the house lights come up the floor turns into the room, and its reflection goes with it.
    // 1.29 cancels the tone mapping, so it ends on exactly the colour of the backdrop.
    floor.material.color.copy(polish).multiplyScalar(1 - house);
    floor.material.emissive.copy(white).multiplyScalar(house * 1.29);
    floor.material.opacity = 0.9 + house * 0.1;
    mirror.visible = house < 1;
    beam.material.uniforms.power.value = 0.5 * intro * clamp(1 - t * 1.6);
    renderer.setClearColor(haze.color.set('#000').lerp(white, house));

    const yaw = MathUtils.degToRad(mix(ma, mb, e, 'yaw') * intro + pointer.x * 0.45 * pointer.power);
    const pitch = MathUtils.degToRad(mix(ma, mb, e, 'pitch') * intro + pointer.y * -0.4 * pointer.power);
    const distance = DISTANCE / mix(ma, mb, e, 'zoom');
    const pivot = pivots[a] + (pivots[b] - pivots[a]) * e;
    // Never below the floor: the mirror only works from above.
    const height = Math.max(Math.sin(pitch) * distance, floor.position.y + 1.1);
    camera.position.set(pivot + Math.sin(yaw) * Math.cos(pitch) * distance, height, Math.cos(yaw) * Math.cos(pitch) * distance);
    camera.lookAt(pivot, 0, 0);
    // Keep the pivot where it was on screen, so turning around the sculpture does not move the layout.
    camera.setViewOffset(canvas.clientWidth, canvas.clientHeight, (-pivot * canvas.clientHeight) / 10, -lift, canvas.clientWidth, canvas.clientHeight);
    renderer.render(scene, camera);
    return house;
  }

  return {
    fit,
    resize,
    render,
    /** Set up in small steps, with the shaders compiled off the main thread, so the page never stops responding. */
    async prepare() {
      await new Promise((next) => setTimeout(next));
      resize();
      await renderer.compileAsync(scene, camera);
    },
    point(px: number, py: number) {
      [pointer.tx, pointer.ty] = toWorld(px, py);
      pointer.target = 1;
    },
    leave: () => (pointer.target = 0),
    strike(px: number, py: number, time: number) {
      [ripple.x, ripple.y] = toWorld(px, py);
      ripple.at = time;
    },
    setDevice(next: number) {
      device = next;
      list[names.indexOf('one')] = build('one');
    },
  };
}
