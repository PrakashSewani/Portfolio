/**
 * The lens: how the stage becomes a picture. It is drawn in full light range, lamps and glints get a halo, and only
 * then is it developed for the screen. The picture's alpha says how much of a pixel is a lamp.
 */
import { AdditiveBlending, HalfFloatType, LinearMipmapLinearFilter, NoBlending, ShaderMaterial, Vector2, WebGLRenderTarget, type Camera, type Scene, type WebGLRenderer } from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const HALOS = 6;

const pass = (fragment: string, uniforms: Record<string, unknown>, blending: typeof AdditiveBlending | typeof NoBlending = NoBlending) =>
  new FullScreenQuad(
    new ShaderMaterial({
      uniforms: Object.fromEntries(Object.entries(uniforms).map(([name, value]) => [name, { value }])),
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `uniform sampler2D map; uniform vec2 texel; varying vec2 vUv;
        vec3 at(float x, float y) {
          vec4 p = texture2D(map, vUv + vec2(x, y) * texel);
          return min(p.rgb, 4.) * max(min(p.a, 1.), 1. - 1. / max(1., max(p.r, max(p.g, p.b))));
        }
        ${fragment}`,
      blending,
      depthTest: false,
      depthWrite: false,
    }),
  );

export function createLens(renderer: WebGLRenderer) {
  const film = (options = {}) => new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false, resolveDepthBuffer: false, ...options });
  const picture = film({ samples: 4, depthBuffer: true });
  /** What the floor sees. Its smaller copies are the blur. */
  const mirror = film({ depthBuffer: true, generateMipmaps: true, minFilter: LinearMipmapLinearFilter });
  const halos = Array.from({ length: HALOS }, () => film());

  // Half the size each time and back up again: a wide, soft halo for the price of one small blur (Bjørge, 2015).
  const shrink = pass('void main() { gl_FragColor = vec4((at(0., 0.) * 4. + at(-1., -1.) + at(1., 1.) + at(1., -1.) + at(-1., 1.)) / 8., 1.); }', {
    map: null,
    texel: new Vector2(),
  });
  const grow = pass(
    'void main() { gl_FragColor = vec4((at(-2., 0.) + at(2., 0.) + at(0., -2.) + at(0., 2.) + 2. * (at(-1., 1.) + at(1., 1.) + at(1., -1.) + at(-1., -1.))) / 12., 1.); }',
    { map: null, texel: new Vector2() },
    AdditiveBlending,
  );
  // The grain hides the steps between the darkest greys, which a screen shows as bands.
  const develop = pass(
    `uniform sampler2D halo; uniform float glare; uniform float seed;
     float noise(float n) { return fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)) + n) * 43758.5453); }
     void main() {
       gl_FragColor = vec4(texture2D(map, vUv).rgb + texture2D(halo, vUv).rgb * glare, 1.);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
       gl_FragColor.rgb += (noise(seed) + noise(seed + 1.7) - 1.) / 170.;
     }`,
    { map: picture.texture, halo: halos[0].texture, glare: 0, seed: 0 },
  );

  const run = (quad: FullScreenQuad, target: WebGLRenderTarget | null) => {
    renderer.setRenderTarget(target);
    quad.render(renderer);
  };
  const uniforms = (quad: FullScreenQuad) => (quad.material as ShaderMaterial).uniforms;

  const size = new Vector2();
  return {
    mirror: mirror.texture,
    resize() {
      renderer.getDrawingBufferSize(size);
      picture.setSize(size.x, size.y);
      mirror.setSize(Math.ceil(size.x / 2), Math.ceil(size.y / 2));
      halos.forEach((halo, i) => halo.setSize(Math.max(1, size.x >> (i + 1)), Math.max(1, size.y >> (i + 1))));
      return size;
    },
    /** Materials are built for what they are drawn on, so they have to be compiled for the picture and not for the screen. */
    compile(scene: Scene, camera: Camera) {
      renderer.setRenderTarget(picture);
      const done = renderer.compileAsync(scene, camera);
      renderer.setRenderTarget(null);
      return done;
    },
    reflect(scene: Scene, camera: Camera) {
      renderer.setRenderTarget(mirror);
      renderer.render(scene, camera);
    },
    /** `glare` is how strong the halos are: none in a white room, where everything is as bright as a lamp. */
    shoot(scene: Scene, camera: Camera, glare: number) {
      renderer.setRenderTarget(picture);
      renderer.render(scene, camera);

      const [down, up] = [uniforms(shrink), uniforms(grow)];
      halos.forEach((halo, i) => {
        const from = i ? halos[i - 1] : picture;
        down.map.value = from.texture;
        down.texel.value.set(1 / from.width, 1 / from.height);
        run(shrink, halo);
      });
      renderer.autoClear = false;
      for (let i = HALOS - 1; i > 0; i--) {
        up.map.value = halos[i].texture;
        up.texel.value.set(0.5 / halos[i].width, 0.5 / halos[i].height);
        run(grow, halos[i - 1]);
      }
      renderer.autoClear = true;
      uniforms(develop).seed.value = Math.random() * 6;
      uniforms(develop).glare.value = glare;
      run(develop, null);
    },
  };
}
