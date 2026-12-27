/** Every weather's shaders are written out, without a graphics card: a slip in one of them shows here and not behind somebody's loading screen. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as three from 'three/webgpu';
import * as TSL from 'three/tsl';
import { Dungeon } from '../../src/engine/dungeon.ts';
import { LightGrid } from '../../src/engine/lights.ts';
import { TELLS } from '../../src/engine/post/gloss.ts';
import { QUALITY } from '../../src/engine/quality.ts';
import { Sky } from '../../src/engine/sky.ts';
import { Winter } from '../../src/engine/snow.ts';
import { Water } from '../../src/engine/water.ts';
import { WeatherAir } from '../../src/engine/weather.ts';
import { setSceneDistance } from '../../src/fx/depth.ts';
import { rowOf, settle } from '../../src/game/weather.ts';
import { AreaId } from '../../src/game/ids.ts';
import { generate } from '../../src/world/gen.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
const T = three as any, tsl = TSL as any;
/** A renderer that has never seen a card, which is enough to write code with. */
const renderer: any = new T.WebGPURenderer({ canvas: { width: 64, height: 64, style: {}, addEventListener() {}, removeEventListener() {}, getContext: () => null, setAttribute() {} } });
renderer._initialized = true; renderer.hasFeature = () => false; renderer._bindings = { getSharedBindGroup: (g: unknown) => g };
renderer.backend.device = { limits: {}, features: new Set() }; renderer.backend.hasFeature = () => false;
/** The two pictures that the scene is drawn into at once (Pipeline.sceneBuf). */
const both = new T.RenderTarget(4, 4, { count: 2 }); both.textures[0].name = 'output'; both.textures[1].name = 'gloss';
function written(mesh: any, scene: any, camera: any): string {
  const b = renderer.backend.createNodeBuilder(mesh, renderer);
  b.scene = scene; b.material = mesh.material; b.camera = camera; b.context.material = mesh.material; b.lightsNode = b.environmentNode = b.fogNode = b.clippingContext = null;
  b.build(); return b.vertexShader + b.fragmentShader;
}
for (const area of [0, 1, 2, 3, 4]) for (const id of [0, 1, 2]) test(`the shaders of ${['abbey', 'weir', 'field', 'school', 'snow'][area]} ${id} can be written`, () => {
  settle(3, area, { candles: [], done: false, busy: true }, id);
  const scene = new T.Scene(), fxScene = new T.Scene(), camera = new T.PerspectiveCamera(), sky = new Sky(324), quality = QUALITY.high, falls = rowOf(area, id)?.falls ?? '';
  setSceneDistance(() => tsl.float(20));
  const v: any = { scene, fxScene, camera, quality, lights: new LightGrid(), time: tsl.uniform(0) };
  new WeatherAir(v, sky); assert.equal(fxScene.children.length, falls === '' || falls === 'snow' ? 0 : 1);
  // The simplest picture has the light of it and nothing falling.
  const low = new T.Scene(); new WeatherAir({ ...v, fxScene: low, quality: QUALITY.low }, sky); assert.equal(low.children.length, 0);
  if (area === AreaId.Snow) new Winter(v);
  if (area === AreaId.Weir || area === AreaId.School) new Water(v, { world: { query: () => ({}) } } as any, sky, generate(3, area));
  // Stone, floor and reeds as the dungeon makes them, on a patch of nothing.
  const sheet = () => { const t = new T.DataArrayTexture(new Uint8Array(4), 1, 1, 1); return t; }, stone = { generated: false, albedo: sheet(), normal: sheet(), orm: sheet(), soft: 0 }, halls = new (Dungeon as any)({ ...v, fxScene: new T.Scene(), crowd: { feet: null } }, sky, {}, stone, () => null, area);
  assert.equal(halls.reeds !== null, area === AreaId.Weir && id === 2); assert.equal(halls.weather.wet, falls === 'rain');
  const patch = new T.PlaneGeometry(); patch.setAttribute('uv1', patch.attributes.uv.clone()); patch.setAttribute('color', new T.BufferAttribute(new Float32Array(16), 4)); patch.setAttribute('burn', new T.InstancedBufferAttribute(new Float32Array(2), 2));
  for (const m of [halls.material, halls.ground, halls.reeds]) if (m) { const q = new T.InstancedMesh(patch, m, 1); q.name = m === halls.ground ? 'floor' : m === halls.reeds ? 'reeds' : 'stone'; scene.add(q); }
  const lit = new T.Mesh(new T.PlaneGeometry(), new T.MeshBasicNodeMaterial()); lit.material.colorNode = sky.irradianceAt(tsl.positionWorld); scene.add(lit);
  // And what comes from all round, as every lighting model gets it.
  { const got: any[] = [], context = { irradiance: { addAssign: (n: any) => got.push(n) }, lightingModel: { indirectRadiance: (f: any) => got.push(f(tsl.normalWorld, tsl.float(0.4))) } }; lit.material.colorNode = tsl.Fn(() => { sky.around.pour({ context }, sky, v.lights); return lit.colors = got[0].add(got[1]).add(sky.irradianceAt(tsl.positionWorld)); })(); }
  for (const at of [scene, fxScene]) { renderer.setRenderTarget(at === scene ? both : null); renderer.setMRT(at === scene ? TELLS : null); for (const mesh of at.children) { if (mesh.name === 'adrift') continue; const code = written(mesh, at, camera); assert.ok(code.includes('fn main') && !/\bundefined\b|\bNaN\b/.test(code), mesh.name); if (at === scene) assert.match(code, /m1/, `${mesh.name} tells nothing`); } }
});
