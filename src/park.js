// Central Park. Orange City looks after this part, so unlike parcels it's written as code.
// World metres: +x east, +z south. The lake sits between the two tributes, with the first tree on its island.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { LOT } from './layout.js'
import { dress } from './surface.js'

const LAKE = { x: 846, z: 628, a: 77, b: 43 }, ISLAND = 13, DECK = { half: 2.1, from: 11.2, rise: 1.5 }
const PATH = 2.6, WALK = 3.4 // half widths of side paths and of the long walk
const lerp = (a, b, t) => a + (b - a) * t
const ease = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
const hash = (x, y = 0) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = ease(0, 1, x - i), g = ease(0, 1, y - j); return lerp(lerp(hash(i, j), hash(i + 1, j), f), lerp(hash(i, j + 1), hash(i + 1, j + 1), f), g) }
const shore = a => 1 + .07 * Math.sin(3 * a + .6) + .045 * Math.sin(5 * a + 2)
/** Point on the lake's edge at an angle, pushed out by some metres. */
const edge = (a, out = 0) => { const k = shore(a), c = Math.cos(a), s = Math.sin(a), n = Math.hypot(c / LAKE.a, s / LAKE.b) || 1; return [LAKE.x + LAKE.a * k * c + out * c / LAKE.a / n, LAKE.z + LAKE.b * k * s + out * s / LAKE.b / n] }
const inLake = (x, z, out = 0) => { const dx = x - LAKE.x, dz = z - LAKE.z, a = Math.atan2(dz / LAKE.b, dx / LAKE.a), k = shore(a); return Math.hypot(dx / (LAKE.a * k + out), dz / (LAKE.b * k + out)) < 1 }

export function makePark(scene, { district, squares, frames, width, height, built, camera, player, level }) {
  const park = new Set(district.park), mask = new Uint8Array(width * height), taken = []
  for (const i of district.park) { const q = squares[i]; for (let j = 0; j < q.s; j++) mask.fill(built.has(i) ? 2 : 1, (q.y + j) * width + q.x, (q.y + j) * width + q.x + q.s); if (built.has(i)) taken.push(frames[i]) }
  const cell = (x, z) => { const a = Math.floor(x / LOT), b = Math.floor(z / LOT); return a < 0 || b < 0 || a >= width || b >= height ? 0 : mask[b * width + a] }
  const inPark = (x, z, r = 0) => r ? [[r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => cell(x + a, z + b)) : cell(x, z) > 0
  const nearBuild = (x, z, r) => taken.some(f => Math.abs(x - f.cx) < f.size / 2 + r && Math.abs(z - f.cz) < f.size / 2 + r)
  const std = o => new THREE.MeshStandardMaterial({ roughness: .9, ...o })
  const add = (g, m, { cast = false, y = 0 } = {}) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.castShadow = cast; o.position.y = y; o.matrixAutoUpdate = false; o.updateMatrix(); scene.add(o); return o }

  // Lawn, one quad per map square, with a colour that drifts slowly so it never reads as flat paint.
  const LAWN = ['#4f7a35', '#7d9440', '#3a6533'].map(c => new THREE.Color(c)), lawn = (c, X, Z) => c.copy(LAWN[0]).lerp(LAWN[1], ease(.45, .85, noise(X / 46, Z / 46))).lerp(LAWN[2], ease(.55, .9, noise(X / 17 + 40, Z / 17)) * .7)
  { const pos = [], uv = [], col = [], idx = [], c = new THREE.Color()
    const N = 2, S = LOT / N
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (mask[y * width + x]) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = pos.length / 3
      for (const [p, q] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const X = x * LOT + (i + p) * S, Z = y * LOT + (j + q) * S, k2 = 0; pos.push(X, k2, Z); uv.push(X / 3.2, Z / 3.2); lawn(c, X, Z); col.push(c.r, c.g, c.b) }
      idx.push(k, k + 2, k + 1, k, k + 3, k + 2)
    }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setAttribute('color', new THREE.Float32BufferAttribute(col, 3)).setIndex(idx); g.computeVertexNormals()
    add(g, std({ vertexColors: true, map: turf() }), { y: .013 })
  }

  // Paths. Each one is a list of points; everything else keeps clear of them.
  const mids = Array.from({ length: width }, (_, x) => { const r = []; for (let y = 0; y < height; y++) if (mask[y * width + x]) r.push((y + .5) * LOT); return r.length ? (r[0] + r.at(-1)) / 2 : null })
  const mid = x => { let s = 0, n = 0; for (let k = -7; k <= 7; k++) { const m = mids[Math.round(x / LOT - .5) + k], w = 1 / (1 + k * k / 9); if (m) { s += m * w; n += w } } return s / n }
  const smooth = (pts, step = 2) => { const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'); return c.getSpacedPoints(Math.max(2, Math.round(c.getLength() / step))).map(v => [v.x, v.z]) }
  const range = (a, b, s) => Array.from({ length: Math.floor((b - a) / s) + 1 }, (_, i) => a + i * s)
  const RING = 8, ring = range(0, 180, 1).map(i => edge(i / 180 * Math.PI * 2, RING))
  const walkW = smooth([...range(112, 690, 48).map(x => [x, mid(x)]), [724, 636], edge(Math.PI, RING)])
  const walkE = smooth([edge(.42, RING), [936, 668], [975, 670], [1024, 662], ...range(1072, width * LOT - 8, 48).map(x => [x, mid(x)])])
  const paths = [{ pts: ring, w: WALK }, { pts: walkW, w: WALK }, { pts: walkE, w: WALK }]
  const spine = [...ring, ...walkW, ...walkE]
  const nearest = (x, z) => spine.reduce((b, p) => { const d = Math.hypot(p[0] - x, p[1] - z); return d < b[0] ? [d, p] : b }, [Infinity])
  // One path from each gate on the park's edge, and one from each tribute.
  for (const i of [...district.gates, ...district.park.filter(i => built.has(i))]) {
    const f = frames[i], from = [f.cx, f.cz + f.dir * (f.size / 2 - 1.5)], out = [f.cx, f.cz + f.dir * (f.size / 2 + 9)], [d, to] = nearest(...out)
    if (d < 3 || d > 190) continue
    const pts = smooth([from, out, [lerp(out[0], to[0], .55), lerp(out[1], to[1], .5) + f.dir * 3], to])
    if (pts.slice(4).every(([x, z]) => inPark(x, z) && !inLake(x, z, 3))) paths.push({ pts, w: PATH })
  }
  { const pts = smooth([[749, 688], [764, 687], edge(2.62, RING)]); if (pts.every(([x, z]) => inPark(x, z))) paths.push({ pts, w: PATH }) }
  for (const s of [-1, 1]) paths.push({ pts: smooth([[LAKE.x, LAKE.z + s * (DECK.from + 34)], edge(s * Math.PI / 2, RING)]), w: DECK.half })
  const near = new Map(), key = (x, z) => Math.floor(x / 8) * 4096 + Math.floor(z / 8)
  for (const p of paths) for (const [x, z] of p.pts) { const k = key(x, z); near.has(k) ? near.get(k).push([x, z, p.w]) : near.set(k, [[x, z, p.w]]) }
  const pathGap = (x, z) => { let d = 99; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const [a, b, w] of near.get(key(x + i * 8, z + j * 8)) ?? []) d = Math.min(d, Math.hypot(a - x, b - z) - w); return d }
  const ribbon = (pts, w, y) => {
    const pos = [], uv = [], idx = []; let run = 0
    pts.forEach(([x, z], i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; if (i) run += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1])
      pos.push(x - nx * w, y, z - nz * w, x + nx * w, y, z + nz * w); uv.push(0, run / 3, w * 2 / 3, run / 3); if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1) } })
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setIndex(idx); g.computeVertexNormals()
    if (g.attributes.normal.getY(0) < 0) { g.index.array.reverse(); g.computeVertexNormals() }
    return g
  }
  const disc = (x, z, r, y) => new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2).translate(x, y, z).applyMatrix4(new THREE.Matrix4())
  const heads = [-1, 1].map(s => edge(s * Math.PI / 2, RING))
  const strip = (extra, y) => mergeGeometries([...paths.map((p, i) => ribbon(p.pts, p.w + extra, y + i * .0004)), ...heads.map(([x, z]) => disc(x, z, 7 + extra, y + .02))].map(g => g.toNonIndexed()))
  add(strip(.35, .03), dress(std({ color: '#8a7460' }), 'stone', { scale: .4 })); add(strip(0, .045), dress(std({ color: '#cdb494' }), 'gravel'))

  // Lake: bank, water, stones, lilies.
  const blob = (out, y, n = 120) => { const s = new THREE.Shape(range(0, n - 1, 1).map(i => { const [x, z] = edge(i / n * Math.PI * 2, out); return new THREE.Vector2(x, -z) })); return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).translate(0, y, 0) }
  add(blob(1.6, .024), dress(std({ color: '#8a7a58' }), 'gravel', { scale: 1.4 }))
  const ripple = waves(), flow = { value: 0 }, surf = new THREE.MeshStandardMaterial({ color: '#1c5560', roughness: .07, metalness: .25, envMapIntensity: 1.5 })
  // Two sets of small waves crossing each other, flattening out with distance so the far side stays a calm mirror.
  surf.onBeforeCompile = sh => { Object.assign(sh.uniforms, { uWave: { value: ripple }, uFlow: flow })
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vAt = (modelMatrix * vec4(position, 1.)).xyz;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform sampler2D uWave; uniform float uFlow;').replace('#include <normal_fragment_maps>', `
      { vec2 p = vAt.xz; float d = length(vAt - cameraPosition);
        p += (texture2D(uWave, p * .0111 + uFlow * .0017).xy - .5) * 9. + (texture2D(uWave, p.yx * .031 - uFlow * .003).xy - .5) * 3.;
        vec2 a = (texture2D(uWave, mat2(.8, .6, -.6, .8) * p * .117 + uFlow * vec2(.018, .011)).xy - .5) * (1. - .75 * smoothstep(15., 90., d)) + (texture2D(uWave, mat2(.39, -.92, .92, .39) * p * .283 - uFlow * vec2(.021, .015)).xy - .5) * (1. - smoothstep(6., 42., d)) + (texture2D(uWave, mat2(.97, -.24, .24, .97) * p * .037 + uFlow * .004).xy - .5) * .8;
        a *= mix(.3, .06, smoothstep(2., 75., d)); normal = normalize(mat3(viewMatrix) * vec3(a.x, 1., a.y)); }`).replace('#include <opaque_fragment>', 'outgoingLight = min(outgoingLight, vec3(2.5));\n#include <opaque_fragment>') } // A lamp's glint on the water stays a glint, and doesn't flood the glow.
  add(blob(0, .06), surf)
  const { barkMat, heartMat, leafMat, wind } = foliage()
  const parts = { rock: [], pad: [], bloom: [], tuft: [], petalA: [], petalB: [], bench: [], lamp: [], globe: [], oak: [], poplar: [], citrus: [], hedge: [] }
  const put = (list, x, z, { y = 0, s = 1, sy = s, turn = hash(x, z) * 6.28, tint } = {}) => list.push({ x, y, z, s, sy, turn, tint })
  for (let i = 0; i < 230; i++) { const a = i / 230 * Math.PI * 2 + hash(i) * .02; if (Math.abs(Math.cos(a)) < .055) continue; const [x, z] = edge(a, -.4 + hash(i, 1) * 1.6); put(parts.rock, x, z, { y: .02, s: .35 + hash(i, 2) ** 2 * .75 }) }
  for (let i = 0; i < 46; i++) { const a = i / 46 * Math.PI * 2; if (Math.abs(Math.cos(a)) < .2) continue; put(parts.rock, LAKE.x + Math.cos(a) * (ISLAND - .2), LAKE.z + Math.sin(a) * (ISLAND - .2), { y: .05, s: .4 + hash(i, 5) * .6 }) }
  for (let i = 0; i < 260; i++) { const a = hash(i, 9) * 6.28, [x, z] = edge(a, -2 - hash(i, 10) * 13); if (noise(x / 9, z / 9) < .52 || Math.abs(x - LAKE.x) < 4) continue; put(parts.pad, x, z, { y: .085 + hash(i, 11) * .01, s: .45 + hash(i, 12) * .75, sy: 1 }); if (hash(i, 13) > .72) put(parts.bloom, x + .1, z, { y: .12, s: .5 + hash(i, 14) * .3 }) }

  // The island and the first tree. An orange lights for each build in the city, up to 21.
  const island = new THREE.CylinderGeometry(ISLAND - 1.5, ISLAND, .5, 48).translate(LAKE.x, .2, LAKE.z)
  add(island, std({ color: '#5f8a3c', map: turf() }))
  add(new THREE.RingGeometry(4.6, 6.6, 48).rotateX(-Math.PI / 2).translate(LAKE.x, .47, LAKE.z), dress(std({ color: '#cdb494' }), 'gravel'))
  add(mergeGeometries([-1, 1].map(s => new THREE.PlaneGeometry(DECK.half * 2, ISLAND - 1.5 - 6).rotateX(-Math.PI / 2).translate(LAKE.x, .465, LAKE.z + s * (6.2 + (ISLAND - 7.7) / 2)))), dress(std({ color: '#cdb494' }), 'gravel'))
  const tree = bigTree(barkMat, heartMat, leafMat); tree.position.set(LAKE.x, .4, LAKE.z); scene.add(tree)
  const lit = Math.min(21, [...built.keys()].filter(i => !district.park.includes(i)).length)
  const fruit = new THREE.SphereGeometry(.42, 18, 12), on = new THREE.MeshStandardMaterial({ color: '#ff8a1c', emissive: '#ff6a00', emissiveIntensity: 1.9, roughness: .5 }), off = new THREE.MeshStandardMaterial({ color: '#d9822b', roughness: .55 })
  for (let i = 0; i < 21; i++) { const a = i * 2.39996, r = 5.05 - (i % 3) * .5, o = new THREE.Mesh(fruit, i < lit ? on : off); o.position.set(LAKE.x + Math.cos(a) * r, 6.1 + (i / 20) * 4.6 - (i % 3) * .3, LAKE.z + Math.sin(a) * r * .96); o.castShadow = true; scene.add(o) }

  // Four lanterns at its foot, so the tree is the brightest thing in the park.
  for (const a of [.6, 2.54, 3.74, 5.68]) { const o = { x: LAKE.x + Math.cos(a) * 7.3, z: LAKE.z + Math.sin(a) * 7.3 }; put(parts.globe, o.x, o.z, { y: .78, s: .8 }); Object.assign(parts.globe.at(-1), { power: 95, reach: 17, ground: .47 }) }

  const onIsland = (x, z) => Math.hypot(x - LAKE.x, z - LAKE.z) < ISLAND - 1
  // Two arched bridges, north and south.
  const reach = s => Math.abs(edge(s * Math.PI / 2, 2.5)[1] - LAKE.z)
  const arch = (d, s) => { const t = (d - DECK.from) / (reach(s) - DECK.from); return t < 0 || t > 1 ? -1 : lerp(.45, .06, t) + DECK.rise * Math.sin(Math.PI * t) }
  { const wood = [], rail = []
    for (const s of [-1, 1]) { const L = reach(s) - DECK.from, n = Math.round(L / .42)
      for (let i = 0; i < n; i++) { const d = DECK.from + (i + .5) * L / n, y = arch(d, s), dy = (arch(d + .05, s) - arch(d - .05, s)) / .1; wood.push(new THREE.BoxGeometry(DECK.half * 2 + .3, .1, .39).rotateX(-Math.atan(dy) * s).translate(LAKE.x, y - .05, LAKE.z + s * d)) }
      for (const e of [-1, 1]) for (let i = 0; i <= 12; i++) { const d = DECK.from + i * L / 12, y = arch(Math.min(d, reach(s) - .01), s); rail.push(new THREE.BoxGeometry(.12, 1.05, .12).translate(LAKE.x + e * DECK.half, y + .5, LAKE.z + s * d)); if (i < 12) { const d2 = d + L / 12, y2 = arch(Math.min(d2, reach(s) - .01), s), h = Math.hypot(L / 12, y2 - y); for (const k of [.55, 1.02]) rail.push(new THREE.BoxGeometry(.09, .09, h).rotateX(-Math.atan2(y2 - y, L / 12) * s).translate(LAKE.x + e * DECK.half, (y + y2) / 2 + k, LAKE.z + s * (d + d2) / 2)) } } }
    add(mergeGeometries(wood), dress(std({ color: '#a87b52' }), 'wood', { scale: 1.3 }), { cast: true }); add(mergeGeometries(rail), dress(std({ color: '#6b442b' }), 'bark', { scale: .6 }), { cast: true })
  }

  // Pocket parks: a few of the smallest parcels beside the park, each a 10 m garden with its own idea. The 3 m around it stays street.
  const solids = [], pockets = (district.pockets ?? []).map(([i, kind, name]) => ({ i, kind, name, ...frames[i] })), pocketGrass = [], jets = new THREE.Group()
  { const H = 5, grounds = [], curbs = [], walks = [], pools = [], stone = [], box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), wall = (x, z, hx, hz, h = .5) => solids.push({ at: [x, h, z], half: [hx, h, hz], on: true })
    const post = (x, z, r, h = 5) => solids.push({ at: [x, h / 2, z], half: [r, h / 2, r], on: true })
    for (const { cx, cz, dir, kind } of pockets) {
      // (a, b) inside a pocket: a runs across, b towards the gate, which faces the park.
      const at = (a, b) => [cx + a * dir, cz + b * dir], seat = (a, b, face) => { const [x, z] = at(a, b); put(parts.bench, x, z, { turn: face + (dir < 0 ? Math.PI : 0) }); solids.push({ at: [x, .3, z], half: [.8, .3, .8], on: true }) }, light = (a, b) => { const [x, z] = at(a, b); put(parts.lamp, x, z); put(parts.globe, x, z, { y: 3.9 }); post(x, z, .12, 4) }
      const plant = (list, a, b, s, r) => { const [x, z] = at(a, b); put(list, x, z, { s, tint: hash(x, z) }); post(x, z, r) }, bloom = (a, b, n) => { for (let k = 0; k < n; k++) { const [x, z] = at(a + (hash(k, a + 9) - .5) * 1.9, b + (hash(b + 7, k) - .5) * 1.1); put(k % 3 ? parts.petalA : parts.petalB, x, z, { y: .02, s: .8 + hash(k, 3) * .5 }) } }
      const g = new THREE.PlaneGeometry(H * 2, H * 2, 6, 6).rotateX(-Math.PI / 2).translate(cx, .022, cz), p = g.attributes.position, col = [], uv = [], c = new THREE.Color(); for (let k = 0; k < p.count; k++) { lawn(c, p.getX(k), p.getZ(k)); col.push(c.r, c.g, c.b); uv.push(p.getX(k) / 3.2, p.getZ(k) / 3.2) }
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); grounds.push(g)
      for (const s of [-1, 1]) { curbs.push(box(.24, .16, H * 2 + .24, cx + s * H, .08, cz), box(H - 1.25, .16, .24, cx + s * (H + 1.25) / 2, .08, cz + dir * H)) } curbs.push(box(H * 2, .16, .24, cx, .08, cz - dir * H))
      const round = { fountain: 2.9, pond: 0, reading: 1.7, oranges: 1.5, poplars: 1.9 }[kind], to = kind === 'pond' ? 1.9 : 0
      walks.push(new THREE.PlaneGeometry(2.1, H + .1 - to).rotateX(-Math.PI / 2).translate(cx, .034, cz + dir * (H + .1 + to) / 2)); if (round) walks.push(disc(cx, cz, round, .037))
      pocketGrass.push({ cx, cz, dir, H, round, to, pond: kind === 'pond' })
      // Hedges on the three closed sides, low enough to look over and tall enough to hide something small.
      for (let k = -1; k <= 1; k++) { const [x, z] = at(k * 3, -H + .55); put(parts.hedge, x, z, { y: .02, s: 1, turn: 0 }); wall(x, z, 1.45, .32) }
      for (const s of [-1, 1]) for (const b of [-2.1, .9]) { const [x, z] = at(s * (H - .55), b); put(parts.hedge, x, z, { y: .02, s: 1, turn: Math.PI / 2 }); wall(x, z, .32, 1.45) }
      if (kind === 'fountain') {
        stone.push(new THREE.CylinderGeometry(1.6, 1.68, .5, 40, 1, true).translate(cx, .25, cz), new THREE.RingGeometry(1.36, 1.62, 40).rotateX(-Math.PI / 2).translate(cx, .5, cz), new THREE.CylinderGeometry(1.37, 1.37, .5, 40, 1, true).scale(-1, 1, 1).translate(cx, .26, cz), new THREE.CylinderGeometry(.16, .24, 1.15, 20).translate(cx, .6, cz), new THREE.CylinderGeometry(.62, .2, .22, 28).translate(cx, 1.25, cz)); pools.push(disc(cx, cz, 1.4, .36), disc(cx, cz, .54, 1.365))
        solids.push({ at: [cx, .25, cz], half: [1.35, .25, 1.35], on: true }, { at: [cx, .9, cz], half: [.3, .6, .3], on: true })
        const wet = new THREE.MeshStandardMaterial({ color: '#dfeeff', transparent: true, opacity: .42, roughness: .05, metalness: .1, depthWrite: false })
        const arcs = []; for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283, pts = range(0, 8, 1).map(j => { const t = j / 8, r = .06 + t * .92; return new THREE.Vector3(Math.cos(a) * r, 1.38 + 1.9 * t * (1 - t) * 1.1 - t * t * 1.02, Math.sin(a) * r) }); arcs.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, .022, 5)) }
        arcs.push(new THREE.CylinderGeometry(.03, .06, .55, 8).translate(0, 1.62, 0)); const o = new THREE.Mesh(mergeGeometries(arcs), wet); o.position.set(cx, 0, cz); jets.add(o)
        seat(-3.4, 2.6, .85); seat(3.4, 2.6, -.85); light(-3.9, 4.1); bloom(-2.9, -3.1, 7); bloom(2.9, -3.1, 7)
      } else if (kind === 'pond') {
        const pts = range(0, 47, 1).map(k => { const a = k / 48 * 6.283, r = 2.25 + .32 * Math.sin(a * 2 + 1) + .2 * Math.sin(a * 3); return [Math.cos(a) * r * 1.25, Math.sin(a) * r * .88 - .7] }), shape = e => new THREE.ShapeGeometry(new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a * e, -(b + .7) * e + .7)))).rotateX(-Math.PI / 2)
        pools.push(shape(1).applyMatrix4(new THREE.Matrix4().makeRotationY(dir < 0 ? Math.PI : 0)).translate(cx, .05, cz)); pts.forEach(([a, b], k) => { if (k % 2) return; const [x, z] = at(a * 1.05, (b + .7) * 1.08 - .7); put(parts.rock, x, z, { y: .02, s: .22 + hash(k, 8) * .22 }) })
        for (let k = 0; k < 11; k++) { const a = hash(k, 51) * 6.283, r = Math.sqrt(hash(k, 52)) * 1.5, [x, z] = at(Math.cos(a) * r * 1.3, Math.sin(a) * r * .8 - .7); put(parts.pad, x, z, { y: .07 + k * .0015, s: .2 + hash(k, 53) * .22, sy: 1 }); if (k % 3 === 0) put(parts.bloom, x, z, { y: .08, s: .34 }) }
        solids.push({ at: [cx, .2, cz - dir * .7], half: [2.3, .32, 1.7], on: true }); seat(3.1, 3.4, -2.6); light(-3.9, 4.1); plant(parts.poplar, -3.5, -3.3, .62, .3); bloom(2.9, -3.6, 8)
      } else if (kind === 'reading') { plant(parts.oak, -2.6, -2.4, .82, .4); seat(-2.5, .9, 1.57); seat(2.6, -.2, -1.57); light(3.9, 3.9); bloom(2.8, -3.2, 9); bloom(-2.6, 3.5, 5) }
      else if (kind === 'oranges') { for (const [a, b] of [[-2.9, -2.7], [2.9, -2.7], [-2.9, 2.5], [2.9, 2.5]]) plant(parts.citrus, a, b, .86 + hash(a, b) * .1, .28); seat(0, -2.9, 0); light(3.95, 4.15) }
      else { for (const [a, b, s] of [[-3.1, -3.1, .74], [0, -3.3, .86], [3.1, -3.1, .7]]) plant(parts.poplar, a, b, s, .32); for (const [a, b, s] of [[.25, .1, .85], [-.75, -.35, .5], [.9, -.6, .38]]) { const [x, z] = at(a, b); put(parts.rock, x, z, { y: .05, s }) } { const [x, z] = at(0, 0); solids.push({ at: [x, .35, z], half: [.75, .35, .6], on: true }) } seat(-2.9, 1.9, 1.9); bloom(2.9, 2.6, 9) }
    }
    if (pockets.length) { add(mergeGeometries(grounds), std({ vertexColors: true, map: turf() })); add(mergeGeometries(walks), dress(std({ color: '#cdb494' }), 'gravel')); add(mergeGeometries(curbs), dress(std({ color: '#a8998a' }), 'stone', { scale: .5 }), { cast: true }); if (stone.length) add(mergeGeometries(stone), dress(std({ color: '#b9ac9c' }), 'stone', { scale: .5 }), { cast: true }); if (pools.length) add(mergeGeometries(pools.map(g => g.toNonIndexed())), surf); scene.add(jets) } }

  // Trees: thick woods at both ends, open lawn in the middle, an orchard in the east.
  const clear = (x, z, r, trunk) => !(trunk > 1 && x > 922 && x < 998 && z > 612 && z < 712) && inPark(x, z, r) && !inLake(x, z, r + 1) && !nearBuild(x, z, r) && pathGap(x, z) > trunk
  const trunk = (x, z, r, h = 5) => solids.push({ at: [x, h / 2, z], half: [r, h / 2, r], on: true })
  const ORCHARD = [1052, 640, 1190, 712]
  for (let x = ORCHARD[0]; x < ORCHARD[2]; x += 8) for (let z = ORCHARD[1]; z < ORCHARD[3]; z += 8) if (clear(x, z, 3, 1.6)) { put(parts.citrus, x, z, { s: .9 + hash(x, z) * .25 }); trunk(x, z, .3) }
  for (let gx = 60; gx < width * LOT; gx += 6.5) for (let gz = 420; gz < 740; gz += 6.5) {
    const x = gx + (hash(gx, gz) - .5) * 5.4, z = gz + (hash(gz, gx) - .5) * 5.4, far = Math.abs(x - 900)
    if (x > ORCHARD[0] - 6 && x < ORCHARD[2] + 6 && z > ORCHARD[1] - 6 && z < ORCHARD[3] + 6) continue
    const want = lerp(.10, .62, ease(230, 520, far)) * ease(.34, .62, noise(x / 38 + 9, z / 38)) * 1.5 + (far > 480 ? .1 : 0)
    if (hash(gx + 3, gz + 5) > want || !clear(x, z, 4.2, 2.2)) continue
    if (Math.abs(z - lerp(688, 640, ease(752, 960, x))) < 11 && x > 700 && x < 980) continue // the view between the two tributes
    const kind = hash(gx * 2, gz * 3), list = kind < .13 ? parts.citrus : kind < .3 ? parts.poplar : parts.oak, s = list === parts.citrus ? .95 + hash(x) * .3 : .8 + hash(x, z) * .65
    put(list, x, z, { s, sy: s * (.92 + hash(z, x) * .22), tint: hash(x * 3, z) }); trunk(x, z, .32 * s + .1)
  }
  // An avenue beside the long walk, then benches, lamps and planting.
  for (const pts of [walkW, walkE]) for (let i = 5; i < pts.length - 4; i += 6) for (const s of [-1, 1]) {
    const [x, z] = pts[i], a = pts[i - 1], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l * s, nz = (b[0] - a[0]) / l * s, X = x + nx * 6.6, Z = z + nz * 6.6, turn = Math.atan2(-nx, -nz)
    if (i % 12 === 5 && clear(X, Z, 3, 2)) { put(parts.poplar, X, Z, { s: .95 + hash(X) * .2 }); trunk(X, Z, .4) }
    else if (s === (i % 24 === 11 ? 1 : -1) && clear(x + nx * 4.6, z + nz * 4.6, 1, .2)) { put(parts.bench, x + nx * 4.6, z + nz * 4.6, { turn }); solids.push({ at: [x + nx * 4.6, .3, z + nz * 4.6], half: [.8, .3, .8], on: true }) }
    if (i % 12 === 5 && s > 0) { const p = [x + nx * 4.1, z + nz * 4.1]; if (clear(...p, .5, .1)) { put(parts.lamp, ...p); put(parts.globe, ...p, { y: 3.9 }); trunk(...p, .12, 4) } }
  }
  for (let i = 0; i < 26; i++) { const a = (i + .5) / 26 * Math.PI * 2; if (Math.abs(Math.cos(a)) < .13) continue; const bench = i % 2, [x, z] = edge(a, RING + (bench ? 4.7 : 4.1)); if (pathGap(x, z) < .2 || nearBuild(x, z, 1)) continue; if (bench) { put(parts.bench, x, z, { turn: Math.atan2(LAKE.x - x, (LAKE.z - z)) }); solids.push({ at: [x, .3, z], half: [.8, .3, .8], on: true }) } else { put(parts.lamp, x, z); put(parts.globe, x, z, { y: 3.9 }); trunk(x, z, .12, 4) } }
  for (let i = 0; i < 5200; i++) { const x = 560 + hash(i, 21) * 720, z = 430 + hash(i, 22) * 310, n = noise(x / 14 + 3, z / 14); if (n < .5 || !inPark(x, z, 1) || inLake(x, z, 1.8) || nearBuild(x, z, 0) || pathGap(x, z) < .3) continue
    const f = noise(x / 22, z / 22 + 30); if (f > .6 && hash(i, 23) > .35) put(hash(i, 24) > .4 ? parts.petalA : parts.petalB, x, z, { s: .7 + hash(i, 25) * .6 }); else put(parts.tuft, x, z, { s: .6 + hash(i, 26) * .8 }) }

  const leaf = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, flatShading: true }), leafy = [barkMat, heartMat, leafMat]
  const kinds = {
    rock: [boulder(), dress(std({ color: '#a59a8c' }), 'concrete', { scale: .5 }), true],
    pad: [new THREE.CircleGeometry(1, 14, .25, 5.85).rotateX(-Math.PI / 2), std({ color: '#5f9a4a', side: THREE.DoubleSide }), false],
    bloom: [petals('#ffe3ef', .55, .2), leaf, false], tuft: [tuft(), leaf, false], petalA: [flower('#ff8a2a'), leaf, false], petalB: [flower('#fff1d6'), leaf, false],
    hedge: [hedge(), [heartMat, leafMat], true], bench: [bench(), leaf, true], lamp: [lamp(), leaf, true], globe: [new THREE.SphereGeometry(.26, 14, 10), new THREE.MeshStandardMaterial({ color: '#fff0cf', emissive: '#ffc470', emissiveIntensity: 1.6 }), false],
  }
  // Instances are grouped in 96 m tiles, so tiles you can't see cost nothing. Small plants stop drawing a short way off.
  const tiles = [], m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), tone = new THREE.Color()
  for (const [name, [geo, mat, cast]] of Object.entries(kinds)) {
    const by = new Map(); for (const o of parts[name]) { const k = `${Math.floor(o.x / 96)},${Math.floor(o.z / 96)}`; by.has(k) ? by.get(k).push(o) : by.set(k, [o]) }
    for (const list of by.values()) {
      const o = new THREE.InstancedMesh(geo, mat, list.length); o.castShadow = cast; o.receiveShadow = true
      list.forEach((p, i) => { o.setMatrixAt(i, m4.compose(new THREE.Vector3(p.x, p.y, p.z), q4.setFromAxisAngle(up, p.turn), new THREE.Vector3(p.s, p.sy, p.s))); if (mat === leaf && name !== 'bench' && name !== 'lamp') o.setColorAt(i, tone.setHSL(.1 + (p.tint ?? .5) * .12, .25, .74 + hash(p.x, p.z) * .22)) })
      o.computeBoundingSphere(); scene.add(o); tiles.push({ o, far: ['tuft', 'petalA', 'petalB', 'bloom', 'pad'].includes(name) ? 95 : name === 'rock' || name === 'bench' || name === 'hedge' ? 220 : 520 })
    }
  }

  // Trees: full detail close to you, and a light copy with fewer, larger leaves further off, where you can't tell.
  const NEAR = { high: 58, mid: 44, low: 26 }[level], woods = []
  for (const [name, make] of Object.entries({ oak, poplar, citrus })) {
    const mesh = (geo, mat, n, cast) => { const o = new THREE.InstancedMesh(geo, mat, Math.max(1, n)); o.castShadow = cast; o.receiveShadow = true; o.setColorAt(0, tone); o.count = 0; scene.add(o); return o }
    const all = parts[name].map(p => ({ x: p.x, z: p.z, m: m4.compose(new THREE.Vector3(p.x, p.y, p.z), q4.setFromAxisAngle(up, p.turn), new THREE.Vector3(p.s, p.sy, p.s)).clone(), c: new THREE.Color().setHSL(.1 + (p.tint ?? .5) * .12, .38, .74 + hash(p.x, p.z) * .22) }))
    const close = mesh(make(false), leafy, Math.min(all.length, 260), true), geo = make(true), by = new Map()
    close.frustumCulled = false
    for (const p of all) { const k = `${Math.floor(p.x / 96)},${Math.floor(p.z / 96)}`; by.has(k) ? by.get(k).push(p) : by.set(k, [p]) }
    woods.push({ close, tiles: [...by.values()].map(list => {
      const o = mesh(geo, [heartMat, leafMat], list.length, false); list.forEach((p, i) => o.setMatrixAt(i, p.m)); o.count = list.length; o.computeBoundingSphere()
      return { o, list, x: o.boundingSphere.center.x, z: o.boundingSphere.center.z, r: o.boundingSphere.radius, mixed: true }
    }) })
  }
  let wx = NaN, wz = NaN
  /** Moves trees between the two kinds as you walk. Returns true if any changed. */
  const sortTrees = () => {
    if (Math.hypot(player.x - wx, player.z - wz) < 5) return false
    wx = player.x; wz = player.z
    for (const { close, tiles } of woods) {
      let n = 0
      for (const t of tiles) {
        const mixed = Math.hypot(t.x - wx, t.z - wz) - t.r < NEAR
        if (!mixed && !t.mixed) continue
        t.mixed = mixed; let k = 0
        for (const p of t.list) if (mixed && n < close.instanceMatrix.count && Math.hypot(p.x - wx, p.z - wz) < NEAR) { close.setMatrixAt(n, p.m); close.setColorAt(n++, p.c) } else { t.o.setMatrixAt(k, p.m); t.o.setColorAt(k++, p.c) }
        t.o.count = k; t.o.visible = k > 0; t.o.instanceMatrix.needsUpdate = t.o.instanceColor.needsUpdate = true
      }
      close.count = n; close.visible = n > 0; close.instanceMatrix.needsUpdate = close.instanceColor.needsUpdate = true
    }
    return true
  }

  // Real grass around your feet. The clear ground is painted once as a picture, then blades are laid out only near the visitor.
  const X0 = 100, Z0 = 400, WX = Math.ceil(width * LOT - X0), WZ = 360, plan = Object.assign(document.createElement('canvas'), { width: WX * 2, height: WZ * 2 }), pen = plan.getContext('2d', { willReadFrequently: true })
  pen.scale(2, 2); pen.translate(-X0, -Z0); pen.fillStyle = '#000'; pen.fillRect(X0, Z0, WX, WZ); pen.fillStyle = '#fff'
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (mask[y * width + x] === 1) pen.fillRect(x * LOT, y * LOT, LOT, LOT)
  pen.strokeStyle = pen.fillStyle = '#000'; pen.lineCap = pen.lineJoin = 'round'
  for (const p of paths) { pen.lineWidth = p.w * 2 + 1; pen.beginPath(); p.pts.forEach(([x, z], i) => i ? pen.lineTo(x, z) : pen.moveTo(x, z)); pen.stroke() }
  for (const [x, z] of heads) { pen.beginPath(); pen.arc(x, z, 7.6, 0, 7); pen.fill() }
  pen.beginPath(); for (let i = 0; i <= 120; i++) { const [x, z] = edge(i / 120 * Math.PI * 2, 2); i ? pen.lineTo(x, z) : pen.moveTo(x, z) } pen.fill()
  pen.fillStyle = '#fff'; pen.beginPath(); pen.arc(LAKE.x, LAKE.z, ISLAND - 1.8, 0, 7); pen.fill(); pen.lineWidth = 3; pen.beginPath(); pen.arc(LAKE.x, LAKE.z, 5.6, 0, 7); pen.stroke(); pen.fillStyle = '#000'; pen.fillRect(LAKE.x - 2.6, LAKE.z - ISLAND, 5.2, ISLAND * 2)
  for (const { cx, cz, dir, H, round, to, pond } of pocketGrass) { pen.fillStyle = '#fff'; pen.fillRect(cx - H + .5, cz - H + .5, H * 2 - 1, H * 2 - 1); pen.fillStyle = '#000'; pen.fillRect(cx - 1.3, Math.min(cz + dir * to, cz + dir * H), 2.6, H - to); if (round) { pen.beginPath(); pen.arc(cx, cz, round + .25, 0, 7); pen.fill() } if (pond) { pen.beginPath(); pen.ellipse(cx, cz - dir * .7, 3.5, 2.5, 0, 0, 7); pen.fill() } }
  const ink = pen.getImageData(0, 0, plan.width, plan.height).data, grassy = (x, z) => { const a = Math.floor((x - X0) * 2), b = Math.floor((z - Z0) * 2); return a >= 0 && b >= 0 && a < plan.width && b < plan.height && ink[(b * plan.width + a) * 4] > 200 }
  const blades = grass(scene, { player, grassy, lawn, wind, level, lift: (x, z) => onIsland(x, z) ? .44 : .01 })

  solids.push({ at: [LAKE.x, 3, LAKE.z], half: [1, 3, 1], on: true })
  for (const s of [-1, 1]) for (const e of [-1, 1]) { const L = reach(s) - DECK.from; solids.push({ at: [LAKE.x + e * (DECK.half + .05), 1.6, LAKE.z + s * (DECK.from + L / 2)], half: [.08, 1.6, L / 2], on: true }) }
  const onDeck = (x, z) => Math.abs(x - LAKE.x) <= DECK.half + .2 ? arch(Math.abs(z - LAKE.z), Math.sign(z - LAKE.z)) : -1
  const lily = new THREE.Mesh(kinds.pad[0], kinds.pad[1]); lily.visible = false; lily.receiveShadow = true; scene.add(lily) // One pad big enough to sit on.
  let last = -9, moved = true
  return {
    pockets, get benches() { return parts.bench }, get lamps() { return parts.globe }, planted: [...tiles.map(t => t.o), ...woods.flatMap(w => w.tiles.map(t => t.o))], small: [blades.mesh, ...tiles.filter(t => t.far === 95).map(t => t.o)], pad(x, z, s) { lily.position.set(x, .095, z); lily.scale.set(s, 1, s); lily.visible = true },
    paths, lake: Array.from({ length: 90 }, (_, i) => edge(i / 90 * Math.PI * 2)), island: [LAKE.x, LAKE.z, ISLAND], counts: Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, v.length])), solids,
    interactions: [{ at: [LAKE.x, 1.8, LAKE.z + 1.4], reach: 3, prompt: 'Look at the first tree', action: 'say', text: `The first tree. An orange lights up each time a build joins the city. ${lit ? `${lit} ${lit === 1 ? 'is' : 'are'} lit so far.` : 'None are lit yet.'}` }],
    /** The lake stops you, unless you're on a bridge or the island. */
    blocked: (x, z) => inLake(x, z, .6) && !onIsland(x, z) && onDeck(x, z) < 0,
    floor: (x, z) => { const d = onDeck(x, z); return d >= 0 ? d : onIsland(x, z) ? .46 : 0 },
    /** True once when the trees near you have changed, so their shadows need drawing again. */
    get stirred() { const s = moved; moved = false; return s },
    tick(t) {
      flow.value = t; wind.value = t; jets.children.forEach(o => { const k = 1 + .035 * Math.sin(t * 5.3) + .02 * Math.sin(t * 11); o.scale.set(k, 1, k) }); blades.follow(t); if (sortTrees()) moved = true
      if (t - last < .3) return; last = t
      for (const { o, far } of tiles) o.visible = o.boundingSphere.center.distanceTo(camera.position) - o.boundingSphere.radius < far
    },
  }
}

// Small shapes, each one merged into a single coloured mesh.
function paint(g, color, vary = 0) {
  g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, a = new Float32Array(n * 3), c = new THREE.Color(color), t = new THREE.Color()
  for (let i = 0; i < n; i += 3) { const v = (hash(i, n) - .5) * vary, y = g.attributes.position.getY(i); t.copy(c).offsetHSL(v * .08, 0, v * .5); for (let k = 0; k < 3; k++) { a[(i + k) * 3] = t.r; a[(i + k) * 3 + 1] = t.g; a[(i + k) * 3 + 2] = t.b } }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g
}
const lump = (r, x, y, z, squash = .85, seed = 1, detail = 1) => { const g = new THREE.IcosahedronGeometry(r, detail), p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + (hash(Math.round(v.x * 50) + seed, Math.round(v.y * 50) + Math.round(v.z * 50) * 3) - .5) * .3; p.setXYZ(i, v.x * k, v.y * k * squash, v.z * k) } g.translate(x, y, z); return g }
const pole = (r0, r1, h, x = 0, z = 0, y = 0, sides = 7) => new THREE.CylinderGeometry(r1, r0, h, sides, 1).translate(x, y + h / 2, z)
const join = list => { const g = mergeGeometries(list); g.computeVertexNormals(); return g }
/** A tree in three pieces that share one mesh: bark, a dark heart that stops you seeing through, and cards of leaves. */
function grow(bark, balls, { lite = false, cards = 26, size = 1.25, green = '#7dab4a', dark = '#4d7535', fruit } = {}) {
  const c = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Quaternion(), hearts = [], pos = [], nor = [], uv = [], col = [], g = new THREE.Color(green), k = new THREE.Color(dark), t = new THREE.Color()
  const top = Math.max(...balls.map(b => b[2] + b[0])), low = Math.min(...balls.map(b => b[2] - b[0])), mx = balls.reduce((s, b) => s + b[1], 0) / balls.length, mz = balls.reduce((s, b) => s + b[3], 0) / balls.length
  balls.forEach(([r, x, y, z, tall = .85], b) => {
    hearts.push(paint(new THREE.IcosahedronGeometry(r * (lite ? .54 : .62), lite ? 0 : 1).scale(1, tall, 1).translate(x, y, z), dark, .1))
    const count = Math.max(4, Math.round(cards * r * r / 3.2 * (lite ? .32 : 1)))
    for (let i = 0; i < count; i++) { const u = 1 - 2 * (i + .5) / count, a = i * 2.39996 + b, w = Math.sqrt(1 - u * u), out = .66 + hash(i, b + 7) * .42
      d.set(Math.cos(a) * w, u, Math.sin(a) * w); c.set(x + d.x * r * out, y + d.y * r * out * tall, z + d.z * r * out)
      q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n.set(d.x + (hash(i, 31) - .5) * 1.3, d.y + (hash(i, 32) - .5) * 1.3, d.z + (hash(i, 33) - .5) * 1.3).normalize())
      const s = size * (lite ? 1.85 : 1) * (.75 + hash(i, b + 3) * .55), roll = hash(i, 34) * 6.28, tile = Math.floor(hash(i, b + 60) * 4), v = ease(low, top, c.y)
      t.copy(k).lerp(g, .5 + .5 * v).offsetHSL((hash(i, 61) - .5) * .03, 0, (hash(i, 62) - .5) * .07)
      n.set(c.x - mx, (c.y - (low + top) / 2) * 1.1 + r * .5, c.z - mz).normalize()
      for (const [p, o] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { const e = new THREE.Vector3((p * Math.cos(roll) - o * Math.sin(roll)) * s / 2, (p * Math.sin(roll) + o * Math.cos(roll)) * s / 2, 0).applyQuaternion(q).add(c); pos.push(e.x, e.y, e.z); nor.push(n.x, n.y, n.z); uv.push((tile % 2 + (p + 1) / 2) / 2, ((tile >> 1) + (o + 1) / 2) / 2); col.push(t.r, t.g, t.b) } }
  })
  const plain = l => { const m = mergeGeometries(l); m.computeVertexNormals(); m.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(m.attributes.position.count * 2), 2)); return m }
  const leaves = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)).setAttribute('color', new THREE.Float32BufferAttribute(col, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  if (lite) return mergeGeometries([plain([...bark, ...hearts, ...(fruit ?? [])]), leaves], true)
  return mergeGeometries([plain(bark), plain(fruit ? [...hearts, ...fruit] : hearts), leaves], true)
}
const oak = lite => grow([paint(pole(.4, .24, 3.8, 0, 0, 0, 9), '#8d7460', .1), paint(new THREE.CylinderGeometry(.1, .17, 2.2, 6).translate(0, 1.1, 0).rotateZ(-.75).translate(.1, 2.7, 0), '#8d7460', .1), paint(new THREE.CylinderGeometry(.09, .16, 2, 6).translate(0, 1, 0).rotateZ(.8).rotateY(.6).translate(-.1, 2.9, 0), '#8d7460', .1)], [[2.4, 0, 5.2, 0], [1.75, 1.7, 4.5, .5], [1.7, -1.5, 4.7, -.6], [1.5, .1, 6.8, .3], [1.3, -.3, 4.4, 1.6], [1.3, .5, 4.6, -1.7]], { lite, cards: 34 })
const poplar = lite => grow([paint(pole(.3, .2, 2, 0, 0, 0, 8), '#8d7a68', .1)], [[1.2, 0, 3, 0, 1.5], [1.15, .1, 5.3, 0, 1.6], [.85, 0, 7.6, 0, 1.7]], { lite, cards: 92, size: .95, green: '#719c46', dark: '#456a34' })
const citrus = lite => grow([paint(pole(.24, .17, 1.9, 0, 0, 0, 8), '#8d7460', .1)], [[1.55, 0, 3, 0, .9], [1.05, .8, 2.55, .5], [1, -.7, 2.6, -.5]], { lite, cards: 74, size: .85, green: '#5f9c40', dark: '#38682f', fruit: range2(lite ? 8 : 15).map(i => { const a = i * 2.4, y = 2.05 + (i % 5) * .45, r = 1.86 * Math.sqrt(Math.max(.2, 1 - ((y - 2.95) / 1.8) ** 2)); return paint(new THREE.IcosahedronGeometry(lite ? .21 : .17, lite ? 0 : 1).translate(Math.cos(a) * r, y, Math.sin(a) * r), '#ff8316') }) })
/** A clipped hedge, 3 m long. */
const hedge = () => grow([], range2(7).map(i => [.46, (i - 3) * .42, .4, (i % 2 - .5) * .08, .98]), { lite: true, cards: 1700, size: .19, green: '#7aa548', dark: '#4d7a39' })
const boulder = () => { const g = lump(1, 0, 0, 0, .62, 5, 2); g.deleteAttribute('uv'); g.scale(1, 1, .85); g.computeVertexNormals(); return g }
const range2 = n => Array.from({ length: n }, (_, i) => i)
const petals = (color, r, h) => join(range2(6).map(i => paint(new THREE.ConeGeometry(r * .32, r, 4).rotateX(.9).translate(0, h, r * .35).rotateY(i * 1.047), color, .1)))
const flower = color => join([...range2(3).map(i => { const a = i * 2.1, x = Math.cos(a) * .2, z = Math.sin(a) * .2, h = .28 + i * .07; return join2([paint(pole(.015, .012, h, x, z, 0, 3), '#5c8a3e'), paint(new THREE.IcosahedronGeometry(.085, 0).scale(1, .6, 1).translate(x, h, z), color, .25)]) })])
const join2 = l => mergeGeometries(l)
const tuft = () => join(range2(6).map(i => paint(new THREE.ConeGeometry(.045, .34 + (i % 3) * .1, 3).translate(0, .18, .07).rotateX(.28).rotateY(i * 1.05), i % 2 ? '#7da046' : '#5f8a3a', .3)))
const bench = () => join([...[-.02, .16, .34].map(z => paint(new THREE.BoxGeometry(1.9, .06, .15).translate(0, .46, z), '#a3683a', .2)), ...[.68, .88].map(y => paint(new THREE.BoxGeometry(1.9, .14, .05).translate(0, y, -.14), '#a3683a', .2)), ...[-.8, .8].map(x => paint(new THREE.BoxGeometry(.08, .9, .08).translate(x, .45, -.12), '#33302e')), ...[-.8, .8].map(x => paint(new THREE.BoxGeometry(.08, .45, .5).translate(x, .22, .16), '#33302e'))])
const lamp = () => join([paint(pole(.12, .12, .3, 0, 0, 0, 10), '#2f3a35'), paint(pole(.055, .045, 3.5, 0, 0, .25, 8), '#2f3a35'), paint(new THREE.CylinderGeometry(.2, .1, .12, 10).translate(0, 3.68, 0), '#2f3a35'), paint(new THREE.ConeGeometry(.3, .22, 10).translate(0, 4.24, 0), '#2f3a35')])

function bigTree(barkMat, heartMat, leafMat) {
  const bark = [], limb = (a, b, r0, r1) => { const d = b.clone().sub(a), m = new THREE.CylinderGeometry(r1, r0, d.length(), 12, 1); m.translate(0, d.length() / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(a.x, a.y, a.z); bark.push(paint(m, '#927257', .08)) }, V = (...v) => new THREE.Vector3(...v)
  limb(V(0, -.2, 0), V(.2, 2.8, .1), 1.15, .72); limb(V(.2, 2.7, .1), V(-.1, 5.6, -.1), .74, .5)
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + .3; limb(V(0, 0, 0), V(Math.cos(a) * 1.9, -.25, Math.sin(a) * 1.9), .5, .18); limb(V(.1, 3 + (i % 3) * .7, 0), V(Math.cos(a + .5) * 3.8, 6 + (i % 2) * .9, Math.sin(a + .5) * 3.8), .36, .14) }
  const balls = range2(17).map(i => { const a = i * 2.39996, r = i ? 1.4 + 3 * Math.sqrt(i / 17) : 0; return [1.95 + hash(i, 3) * .55, Math.cos(a) * r, 9.4 - (r / 4.4) ** 2 * 2.6, Math.sin(a) * r, .8] })
  const m = new THREE.Mesh(grow(bark, balls, { cards: 48, size: 1.05, green: '#63a03f', dark: '#3a6a30' }), [barkMat, heartMat, leafMat]); m.castShadow = m.receiveShadow = true; return m
}
/** Bark, the dark inside of a crown, and leaves that move a little in the wind. */
function foliage() {
  const c = document.createElement('canvas'), S = 512; c.width = c.height = S; const g = c.getContext('2d')
  for (let t = 0; t < 4; t++) for (let i = 0; i < 62; i++) { const cx = (t % 2 + .5) * S / 2, cy = ((t >> 1) + .5) * S / 2, a = hash(i, t) * 6.28, r = Math.sqrt(hash(i, t + 9)) * S * .19, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r, l = 15 + hash(i, t + 5) * 13, v = 150 + Math.floor(hash(i, t + 2) * 105)
    g.save(); g.translate(x, y); g.rotate(a + (hash(i, t + 3) - .5) * 1.8); g.fillStyle = `rgb(${v},${v},${Math.floor(v * .9)})`; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(-l * .1, -l * .62, l, 0); g.quadraticCurveTo(-l * .1, l * .62, -l, 0); g.fill(); g.strokeStyle = `rgba(255,255,230,.35)`; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-l * .9, 0); g.lineTo(l * .8, 0); g.stroke(); g.restore() }
  const px = g.getImageData(0, 0, S, S); for (let i = 0; i < px.data.length; i += 4) if (px.data[i + 3] < 8) { px.data[i] = px.data[i + 1] = 190; px.data[i + 2] = 170 } // No dark rims on far leaves.
  const map = new THREE.DataTexture(new Uint8Array(px.data), S, S); map.colorSpace = THREE.SRGBColorSpace; map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter; map.magFilter = THREE.LinearFilter; map.anisotropy = 4; map.needsUpdate = true
  const wind = { value: 0 }, leafMat = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: .62, side: THREE.DoubleSide, alphaTest: .38, alphaToCoverage: true, envMapIntensity: 1.15 })
  leafMat.onBeforeCompile = sh => { sh.uniforms.wind = wind
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float wind;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 w = position;\n#ifdef USE_INSTANCING\n w += instanceMatrix[3].xyz;\n#endif\n float s = position.y * .012; transformed.x += sin(wind * 1.3 + w.x * .5 + w.y) * s; transformed.z += cos(wind * 1.1 + w.z * .6 + w.y * .8) * s; }`)
    // A leaf seen from behind is lit like its front, and lets some sun through.
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);') }
  return { wind, leafMat, barkMat: dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), 'bark'), heartMat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }) }
}
/** Blades that follow the visitor: a patch of clumps on a fixed grid, so each clump stays where it was when you come back. */
function grass(scene, { player, grassy, lawn, wind, level, lift }) {
  const R = level === 'high' ? 23 : level === 'mid' ? 17 : 11, GAP = level === 'high' ? .36 : .44, side = Math.ceil(R * 2 / GAP), pos = [], nor = [], col = []
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + .4, r = .05 + (i % 3) * .06, x = Math.cos(a * 2.3) * r, z = Math.sin(a * 2.3) * r, h = .15 + hash(i, 8) * .15, w = .011 + hash(i, 9) * .006, bx = Math.cos(a) * .09, bz = Math.sin(a) * .09, px = -Math.sin(a) * w, pz = Math.cos(a) * w
    const A = [x - px, 0, z - pz], B = [x + px, 0, z + pz], C = [x - px * .7 + bx * .35, h * .6, z - pz * .7 + bz * .35], D = [x + px * .7 + bx * .35, h * .6, z + pz * .7 + bz * .35], E = [x + bx, h, z + bz]
    for (const p of [A, B, D, A, D, C, C, D, E]) { pos.push(...p); nor.push(bx * 1.5, 1, bz * 1.5); const v = .9 + p[1] / .3 * .75; col.push(v, v * 1.02, v * .8) } }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)).setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, side: THREE.DoubleSide, envMapIntensity: 1 })
  mat.onBeforeCompile = sh => { sh.uniforms.wind = wind; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float wind;').replace('#include <begin_vertex>', '#include <begin_vertex>\n { vec3 w = instanceMatrix[3].xyz; float k = position.y * position.y * 1.6; transformed.x += sin(wind * 1.7 + w.x * .8 + w.z * .4) * k; transformed.z += sin(wind * 1.3 + w.z * .7) * k * .6; }')
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);') }
  const o = new THREE.InstancedMesh(g, mat, side * side); o.frustumCulled = false; o.receiveShadow = true; o.count = 0; o.setColorAt(0, new THREE.Color()); scene.add(o)
  const m = new THREE.Matrix4(), c = new THREE.Color(); let ax = NaN, az = NaN
  return { mesh: o, follow() {
    const X = Math.round(player.x / 1.8), Z = Math.round(player.z / 1.8); if (X === ax && Z === az) return
    ax = X; az = Z; let n = 0; const i0 = Math.floor((player.x - R) / GAP), j0 = Math.floor((player.z - R) / GAP)
    for (let i = i0; i < i0 + side; i++) for (let j = j0; j < j0 + side; j++) {
      const x = (i + .5 + (hash(i, j) - .5) * .95) * GAP, z = (j + .5 + (hash(j + 5, i) - .5) * .95) * GAP, d = Math.hypot(x - player.x, z - player.z)
      if (d > R || !grassy(x, z)) continue
      const s = (.75 + hash(i + 9, j) * .7) * (1 - ease(R * .62, R, d)), a = hash(i, j + 3) * 6.28, k = Math.cos(a) * s, l = Math.sin(a) * s
      m.set(k, 0, l, x, 0, s, 0, lift(x, z), -l, 0, k, z, 0, 0, 0, 1); o.setMatrixAt(n, m); lawn(c, x, z); c.multiplyScalar(1.12 + (hash(i, j + 8) - .5) * .3); o.setColorAt(n++, c) }
    o.count = n; o.instanceMatrix.needsUpdate = true; o.instanceColor.needsUpdate = true
  } }
}
/** Close-cropped lawn, drawn as thousands of short strokes. */
function turf() {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.fillStyle = '#c4c4c4'; g.fillRect(0, 0, S, S); g.lineCap = 'round'
  for (let i = 0; i < 9000; i++) { const x = hash(i, 71) * S, y = hash(i, 72) * S, a = hash(i, 73) * 6.28, l = 4 + hash(i, 74) * 9, v = 120 + Math.floor(hash(i, 75) * 135); g.strokeStyle = `rgba(${v},${v},${Math.floor(v * .86)},.6)`; g.lineWidth = .8 + hash(i, 76) * 1.1; for (const [p, q] of [[0, 0], [-S, 0], [0, -S]]) { g.beginPath(); g.moveTo(x + p, y + q); g.lineTo(x + p + Math.cos(a) * l, y + q + Math.sin(a) * l); g.stroke() } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
}
function waves() {
  const N = 128, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N), T = Math.PI * 2 / N
  const h = (x, y) => { let s = 0; for (const [a, b, p, k] of [[1, 2, 0, 1], [3, -1, 1.7, .6], [-2, 5, 4, .4], [5, 4, 2.2, .28], [-7, 3, .8, .2], [4, -9, 3.1, .14]]) s += Math.sin((x * a + y * b) * T + p) * k; return s }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dx = h(x - 1, y) - h(x + 1, y), dy = h(x, y - 1) - h(x, y + 1), l = Math.hypot(dx * 2.2, dy * 2.2, 1), i = (y * N + x) * 4; im.data[i] = 127 + dx * 2.2 / l * 127; im.data[i + 1] = 127 + dy * 2.2 / l * 127; im.data[i + 2] = 127 + 127 / l; im.data[i + 3] = 255 }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t
}
