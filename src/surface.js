// What things are made of. Each surface is a small seamless pattern worked out here, so it adds nothing to a build's size.
import * as THREE from 'three'

const N = 256, made = new Map()
const lerp = (a, b, t) => a + (b - a) * t, fract = v => v - Math.floor(v), sat = v => Math.min(1, Math.max(0, v)), step = (a, b, v) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t) }
const hash = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453)
/** Seamless noise: x and y run 0 to 1, with n cells across. */
const noise = (x, y, n, s = 0) => { x *= n; y *= n; const i = Math.floor(x), j = Math.floor(y), f = step(0, 1, x - i), g = step(0, 1, y - j), h = (a, b) => hash((a % n + n) % n + s * 17, (b % n + n) % n + s * 31); return lerp(lerp(h(i, j), h(i + 1, j), f), lerp(h(i, j + 1), h(i + 1, j + 1), f), g) }
export const fbm = (x, y, n, o = 4, s = 0) => { let v = 0, a = .5; for (let i = 0; i < o; i++) { v += a * noise(x, y, n << i, s + i); a *= .5 } return v / (1 - .5 ** o) }
const grain = (x, y) => hash(Math.floor(x * N), Math.floor(y * N))
const pebbles = (x, y, n) => { let d = 9, id = 0; const X = x * n, Y = y * n, i = Math.floor(X), j = Math.floor(Y); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const p = (i + a + n) % n, q = (j + b + n) % n, e = Math.hypot(i + a + .2 + .6 * hash(p, q) - X, j + b + .2 + .6 * hash(q + 9, p) - Y); if (e < d) { d = e; id = hash(p + 3, q + 5) } } return [d, id] }
/** Rows of blocks: returns distance to the joint in cells, and a number for the block. */
const blocks = (x, y, cols, rows, shift = .5) => { const r = Math.floor(y * rows), u = x * cols + (r % 2) * shift, c = Math.floor(u); return [Math.min(fract(u), 1 - fract(u)) / cols, Math.min(fract(y * rows), 1 - fract(y * rows)) / rows, hash(((c % cols) + cols) % cols + 1, r + 3)] }

// Each returns [height, tone, roughness]: tone 1 leaves the colour alone, roughness .5 leaves it alone.
const KINDS = {
  plain: [1.6, .25, (x, y) => { const f = fbm(x, y, 5, 5); return [f * .5 + grain(x, y) * .06, .94 + f * .12, .44 + f * .14] }],
  concrete: [2.6, .8, (x, y) => { const f = fbm(x, y, 4, 6), pit = step(.74, .8, noise(x, y, 46, 4)) * step(.45, .6, noise(x, y, 9, 8)), s = step(.4, .75, fbm(x, y, 3, 4, 9)); return [f * .8 - pit * .5 + grain(x, y) * .1, .84 + f * .3 - pit * .22 - s * .1, .5 + f * .2 - s * .1] }],
  plaster: [2, .7, (x, y) => { const f = fbm(x, y, 8, 5), g = fbm(x, y, 26, 3, 5); return [f * .5 + g * .5, .92 + f * .13, .55 + g * .1] }],
  brick: [1.2, 2.2, (x, y) => { const [a, b, id] = blocks(x, y, 5, 14), j = step(.004, .011, Math.min(a, b)), f = fbm(x, y, 16, 4); return [j * (.75 + id * .25) + f * .25, j ? lerp(.74, .78 + id * .42, j) + f * .12 - .06 : .78, lerp(.7, .5 + f * .15, j)] }],
  stone: [2.4, 2, (x, y) => { const [a, b, id] = blocks(x, y, 3, 6), j = step(.003, .012, Math.min(a, b)), f = fbm(x, y, 9, 6); return [j * .8 + f * .55 + id * .1, lerp(.55, .84 + id * .26 + f * .14, j), .5 + f * .2] }],
  wood: [1.6, 1.1, (x, y) => { const p = Math.floor(y * 8), id = hash(p, 2), j = step(.0, .009, Math.min(fract(y * 8), 1 - fract(y * 8)) / 8), g = fbm(fract(x + id), y * 1, 3, 2, p), r = .5 + .5 * Math.sin((fract(y * 8) * 7 + g * 9 + id * 6) * 3.1), s = noise(x, y, 4, p) * .4 + hash(p * 3, Math.floor(y * N)) * .25; return [j * .8 + r * .16 + s * .15, lerp(.35, .78 + id * .3 + r * .11 - s * .14, j), .45 + s * .2] }],
  tile: [1, 1.4, (x, y) => { const [a, b, id] = blocks(x, y, 4, 4, 0), j = step(.004, .012, Math.min(a, b)), f = fbm(x, y, 6, 3); return [j + f * .06, lerp(.66, .95 + id * .1, j), lerp(.75, .3 + f * .08, j)] }],
  metal: [1.2, .35, (x, y) => { const s = hash(3, Math.floor(y * N)) * .6 + noise(x, y, 6, 2) * .2 + hash(Math.floor(x * 24), Math.floor(y * N)) * .2, w = step(.55, .8, fbm(x, y, 5, 4)); return [s * .5, .93 + s * .12 - w * .08, .4 + s * .16 + w * .16] }],
  panel: [2.4, 1.6, (x, y) => { const [a, b, id] = blocks(x, y, 2, 3, 0), j = step(.002, .007, Math.min(a, b)), u = fract(x * 2), v = fract(y * 3), rv = [[.07, .1], [.93, .1], [.07, .9], [.93, .9]].some(([c, d]) => Math.hypot((u - c) / 2, (v - d) / 3) < .008), f = fbm(x, y, 7, 5); return [j * .7 + (rv ? .4 : 0) + f * .1, lerp(.4, .9 + id * .1 + f * .12 - .04, j), .42 + f * .22] }],
  fabric: [.5, 1, (x, y) => { const a = Math.sin(x * Math.PI * 64), b = Math.sin(y * Math.PI * 64), o = (Math.floor(x * 32) + Math.floor(y * 32)) % 2, f = fbm(x, y, 5, 3); return [(o ? Math.abs(a) : Math.abs(b)) * .5 + f * .2, .86 + (o ? .08 : 0) + f * .16, .7] }],
  shingle: [1.6, 2, (x, y) => { const [a, , id] = blocks(x, y, 7, 8), v = fract(y * 8), j = step(.002, .009, a), f = fbm(x, y, 14, 4); return [(1 - v) * .8 * j + f * .2, lerp(.5, .78 + id * .36, j) * lerp(1, .72, step(.82, 1, v)) + f * .08, .55 + f * .1] }],
  asphalt: [2, 1.1, (x, y) => { const [d, id] = pebbles(x, y, 56), f = fbm(x, y, 4, 5), c = step(.012, .0, Math.abs(fbm(x, y, 3, 5, 12) - .5)); return [(1 - d) * .55 + f * .2 - c * .4, .82 + id * .26 + f * .16 - c * .3, .55 + id * .08] }],
  gravel: [1.8, 1.8, (x, y) => { const [d, id] = pebbles(x, y, 40), [e, k] = pebbles(fract(x + .37), fract(y + .61), 90), f = fbm(x, y, 4, 4); return [step(.75, .0, d) * .8 + (1 - e) * .15, .74 + id * .3 + k * .1 + f * .14 - step(.35, .8, d) * .2, .6] }],
  bark: [1.1, 2.4, (x, y) => { const r = Math.abs(fbm(x, y * .999, 6, 4) - .5) * 2, v = Math.abs(noise(x, y, 14, 3) - .5) * 2, g = Math.min(1, v * .8 + r * .7); return [g, .55 + g * .55, .7] }],
}
export const SURFACES = Object.keys(KINDS)

function pattern(kind) {
  if (made.has(kind)) return made.get(kind)
  const [, bump, fn] = KINDS[kind], px = new Uint8Array(N * N * 4), h = new Float32Array(N * N), at = (x, y) => h[((y + N) % N) * N + (x + N) % N]
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, r = fn((x + .5) / N, (y + .5) / N); h[i] = r[0]; px[i * 4 + 2] = sat(r[1] / 2) * 255; px[i * 4 + 3] = sat(r[2]) * 255 }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4; px[i] = sat(.5 + (at(x - 1, y) - at(x + 1, y)) * bump * .5) * 255; px[i + 1] = sat(.5 + (at(x, y - 1) - at(x, y + 1)) * bump * .5) * 255 }
  const t = new THREE.DataTexture(px, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true
  made.set(kind, t); return t
}

/**
 * Puts a surface on a standard material. `size` is a part's size in metres and keeps the pattern fixed to it, whatever its shape.
 * Without a size the pattern is laid across the world, for ground and planting. `edge` softens the corners of a box.
 */
export function dress(m, kind, { size, edge = 0, scale = 1 } = {}) {
  const world = !size, map = pattern(kind), tile = KINDS[kind][0] * scale, s = new THREE.Vector3(...(size ?? [1, 1, 1]))
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uMap: { value: map }, uTile: { value: 1 / tile }, uSize: { value: s }, uEdge: { value: edge } })
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt, vUp; uniform vec3 uSize;')
      .replace('#include <begin_vertex>', world ? `#include <begin_vertex>
        { mat4 w = modelMatrix;\n#ifdef USE_INSTANCING\n w = w * instanceMatrix;\n#endif\n vAt = (w * vec4(position, 1.)).xyz; vUp = mat3(w) * normal; }`
        : '#include <begin_vertex>\n vAt = position * uSize; vUp = normal / uSize;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vAt, vUp; uniform sampler2D uMap; uniform float uTile, uEdge; uniform vec3 uSize; ${world ? '' : 'uniform mat3 normalMatrix;'}
        vec4 sX, sY, sZ; vec3 sW, sN;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        sN = normalize(vUp); sW = pow(abs(sN), vec3(5.)); sW /= sW.x + sW.y + sW.z;
        { vec3 p = vAt * uTile; sX = texture2D(uMap, p.zy); sY = texture2D(uMap, p.xz); sZ = texture2D(uMap, p.xy); }
        vec4 sAll = sX * sW.x + sY * sW.y + sZ * sW.z; diffuseColor.rgb *= sAll.b * 2.;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor + (sAll.a - .5) * .9, .04, 1.);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 n = sN; vec2 a = sX.xy - .5, b = sY.xy - .5, c = sZ.xy - .5;
          n += vec3(0., a.y, a.x) * sW.x * 1.6 + vec3(b.x, 0., b.y) * sW.y * 1.6 + vec3(c.x, c.y, 0.) * sW.z * 1.6;
          ${edge ? 'vec3 e = uSize * .5 - abs(vAt); n += sign(vAt) * (1. - smoothstep(vec3(0.), vec3(uEdge), e)) * (1. - abs(sN)) * .8;' : ''}
          normal = normalize(${world ? 'mat3(viewMatrix) * n' : 'normalMatrix * (n * uSize)'}) * (gl_FrontFacing ? 1. : -1.); }`)
  }
  m.customProgramCacheKey = () => `surface${world}${!!edge}`
  return m
}

const rot = 'vec3 spin(vec4 q, vec3 v){ return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }'
/** One material for many still parts. Each part's size, turn and finish travel with its corners, so a whole build draws in a few calls. */
export function dressMany(kind, side = THREE.FrontSide) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, emissive: '#ffffff', side })
  m.onBeforeCompile = sh => {
    if (kind) Object.assign(sh.uniforms, { uMap: { value: pattern(kind) }, uTile: { value: 1 / KINDS[kind][0] } })
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
        attribute vec3 aAt, aUp, aSize; attribute vec4 aTurn, aFin; varying vec3 vAt, vUp; flat varying vec3 vSize; flat varying vec4 vTurn, vFin;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vAt = aAt; vUp = aUp; vSize = aSize; vTurn = aTurn; vFin = aFin;')
    let f = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vAt, vUp; flat varying vec3 vSize; flat varying vec4 vTurn, vFin; uniform mat3 normalMatrix; ${rot} ${kind ? 'uniform sampler2D uMap; uniform float uTile; vec4 sX, sY, sZ; vec3 sW, sN;' : ''}`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFin.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vColor * vFin.w;')
    if (kind) f = f.replace('#include <map_fragment>', `sN = normalize(vUp); sW = pow(abs(sN), vec3(5.)); sW /= sW.x + sW.y + sW.z;
        { vec3 p = vAt * uTile; sX = texture2D(uMap, p.zy); sY = texture2D(uMap, p.xz); sZ = texture2D(uMap, p.xy); }
        vec4 sAll = sX * sW.x + sY * sW.y + sZ * sW.z; diffuseColor.rgb *= sAll.b * 2.;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vFin.x + (sAll.a - .5) * .9, .04, 1.);')
      .replace('#include <normal_fragment_maps>', `{ vec3 n = sN; vec2 a = sX.xy - .5, b = sY.xy - .5, c = sZ.xy - .5;
          n += vec3(0., a.y, a.x) * sW.x * 1.6 + vec3(b.x, 0., b.y) * sW.y * 1.6 + vec3(c.x, c.y, 0.) * sW.z * 1.6;
          if (vFin.z > 0.) { vec3 e = vSize * .5 - abs(vAt); n += sign(vAt) * (1. - smoothstep(vec3(0.), vec3(vFin.z), e)) * (1. - abs(sN)) * .8; }
          normal = normalize(normalMatrix * spin(vTurn, n)) * (gl_FrontFacing ? 1. : -1.); }`)
    else f = f.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFin.x;')
    sh.fragmentShader = f
  }
  m.customProgramCacheKey = () => `many${!!kind}${side}`
  return m
}
