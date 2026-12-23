import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector4, WebGLCoordinateSystem, WebGPUCoordinateSystem } from 'three';

/** What `Pipeline.unproject` does with its six numbers (away and aside), next to the whole matrix it stands for. */
for (const system of [WebGPUCoordinateSystem, WebGLCoordinateSystem]) test(`a depth without a matrix is the depth with one (${system === WebGPUCoordinateSystem ? 'WebGPU' : 'WebGL'})`, () => {
  const camera = new PerspectiveCamera(32, 16 / 9, 0.5, 120);
  camera.coordinateSystem = system; camera.setViewOffset(1920, 1080, 90, -40, 1920, 1080); camera.updateProjectionMatrix();
  const e = camera.projectionMatrixInverse.elements, gpu = system === WebGPUCoordinateSystem;
  const away = gpu ? [e[11]!, e[15]!] : [e[11]! * 2, e[15]! - e[11]!], aside = [e[0]! * 2, e[5]! * -2, e[12]! - e[0]!, e[13]! + e[5]!];
  for (const x of [0, 0.3, 1]) for (const y of [0, 0.7, 1]) for (const d of [0, 0.5, 0.97, 1]) {
    const whole = new Vector4(x * 2 - 1, 1 - y * 2, gpu ? d : d * 2 - 1, 1).applyMatrix4(camera.projectionMatrixInverse), far = 1 / (d * away[0]! + away[1]!);
    for (const [a, b] of [[(x * aside[0]! + aside[2]!) * far, whole.x / whole.w], [(y * aside[1]! + aside[3]!) * far, whole.y / whole.w], [-far, whole.z / whole.w]]) assert.ok(Math.abs(a! - b!) < 1e-6 * Math.max(1, Math.abs(b!)), `${a} ${b}`);
  }
});
