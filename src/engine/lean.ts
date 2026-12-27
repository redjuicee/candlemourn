import { DynamicDrawUsage, type RenderTarget, type WebGPURenderer } from 'three/webgpu';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/**
 * three.js 0.188 makes about 64 KB of garbage a frame, nearly half of it for finding out that nothing has changed:
 * a text for each pass to look its context up by, a list and a hash for each set of attachments, a name for an
 * inspector nobody opened, and a closure's worth for every attribute and texture of every draw. The answers are the
 * same each time, so they are kept here. Each shortcut only returns early with what the original would have said;
 * whenever anything is new or changed the original runs. Should a later version have other insides, nothing is touched.
 */
export function lean(renderer: WebGPURenderer): boolean {
  const r = renderer as N, attributes = r._attributes, textures = r._textures, contexts = r._renderContexts, backend = r.backend;
  if (!attributes?.update || !textures?.updateTexture || !contexts?.get || !backend?.updateTimeStampUID) return false;

  const update = attributes.update.bind(attributes);
  attributes.update = (attribute: N, type: N) => {
    const d = attributes.get(attribute);
    if (d.version === undefined || d.version < attribute.version || attribute.usage === DynamicDrawUsage) update(attribute, type);
  };

  const updateTexture = textures.updateTexture.bind(textures);
  textures.updateTexture = (texture: N, options?: N) => {
    const d = textures.get(texture);
    return d.initialized === true && d.version === texture.version ? d.generation : updateTexture(texture, options);
  };

  // How a texture is read is put into a text for each of its bindings in every draw, a quarter of all the garbage there was: seven numbers say whether it is the last one again.
  const updateSampler = textures.updateSampler?.bind(textures), read = new WeakMap<object, N>(); // not on the binding itself: a clone of it would take the answer along and have no sampler
  if (updateSampler) textures.updateSampler = (b: N) => {
    const t = b.texture, had = read.get(b);
    if (had && had.min === t.minFilter && had.mag === t.magFilter && had.s === t.wrapS && had.t === t.wrapT && had.r === t.wrapR && had.much === t.anisotropy && had.than === t.compareFunction && backend.get(b).sampler !== undefined) return had.key; // a target of a new size has let go of it
    const key = updateSampler(b); // alloc-ok: when it is another one, and the first time
    read.set(b, { min: t.minFilter, mag: t.magFilter, s: t.wrapS, t: t.wrapT, r: t.wrapR, much: t.anisotropy, than: t.compareFunction, key });
    return key;
  };

  // Which context a target is drawn with, by how deep in other drawing it happens (a shadow map inside a picture) and the kind of camera.
  const known = new WeakMap<RenderTarget, N[]>(), get = contexts.get.bind(contexts);
  contexts.get = (target: RenderTarget | null = null, mrt: N = null, depth = 0, camera: N = null) => {
    if (target === null || mrt !== null || depth < 0) return thrifty(get(target, mrt, depth, camera));
    let list = known.get(target);
    if (!list) known.set(target, (list = []));
    const at = depth * 2 + (camera?.isOrthographicCamera === true ? 1 : 0), had = list[at];
    const format = target.texture?.format, type = target.texture?.type; // a shadow map has only depth
    if (!had || had.sampleCount !== (target.samples || 1) || had.format !== format || had.type !== type) {
      const c = (list[at] = thrifty(get(target, mrt, depth, camera)));
      c.format = format; c.type = type;
      return c;
    }
    had.clearDepthValue = renderer.getClearDepth(); had.clearStencilValue = renderer.getClearStencil();
    return had;
  };

  // The hash of a target's textures. They are the same objects for as long as the target lives.
  const keys = new WeakMap<object, { depth: N; face: number; mip: number; key: number }>();
  const thrifty = (c: N) => {
    if (c.thrifty) return c;
    const key = c.getCacheKey.bind(c);
    c.thrifty = true;
    c.getCacheKey = () => {
      if (c.textures === null) return key();
      const had = keys.get(c.textures);
      if (had && had.depth === c.depthTexture && had.face === c.activeCubeFace && had.mip === c.activeMipmapLevel) return had.key;
      const k = key() as number;
      keys.set(c.textures, { depth: c.depthTexture, face: c.activeCubeFace, mip: c.activeMipmapLevel, key: k });
      return k;
    };
    return c;
  };

  // Every draw asks for the formats of what it is drawn into as a fresh list, and joins that into a text to compare it with the last. A list
  // that knows its own text serves for as long as the target's textures keep their kind.
  const utils = backend.utils, formats = utils?.getCurrentColorFormats?.bind(utils);
  if (formats) {
    const lists = new WeakMap<object, string[]>();
    utils.getCurrentColorFormats = (c: N) => {
      const t = c.textures as N[] | null;
      if (t === null) return formats(c);
      const had = lists.get(t);
      if (had && had.length === t.length) {
        let same = true;
        for (let i = 0; i < t.length; i++) if (had[i] !== utils.getTextureFormatGPU(t[i])) same = false;
        if (same) return had;
      }
      const list = formats(c) as string[], text = list.join();
      list.join = () => text;
      lists.set(t, list);
      return list;
    };
  }

  backend.updateTimeStampUID = () => {};
  return true;
}
