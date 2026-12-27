/**
 * TSL with loose types. The published types cannot follow node arithmetic across vec/float/uniform
 * mixes, so shader code goes through this one untyped door and everything else stays strict.
 */
import * as TSL from 'three/tsl';

/* eslint-disable @typescript-eslint/no-explicit-any */
const t = TSL as any;
export const {
  Break, Discard, bool, Fn, If, Loop, abs, acesFilmicToneMapping, acos, atan, attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, clamp, cos, cross, dFdx, dFdy, diffuseContribution, dot, exp, faceDirection, float, floor, fract, getViewPosition,
  instanceIndex, instancedBufferAttribute, instancedDynamicBufferAttribute, int, interleavedGradientNoise, ivec2, length, log2, mat3, mat4, max, min, mix, mod, modelViewMatrix, mrt, normalGeometry, normalLocal, normalView, normalWorld, output, positionGeometry, positionLocal, positionView,
  positionWorld, pow, property, reflect, roughness, saturate, screenCoordinate, screenUV, select, sign, sin, smoothstep, specularColorBlended, sqrt, step, texture, textureLoad, transformNormalToView, uint, uniform, unpackHalf2x16, uv, varying, varyingProperty, vec2, vec3, vec4, vertexColor, vertexIndex, vertexStage,
} = t;
