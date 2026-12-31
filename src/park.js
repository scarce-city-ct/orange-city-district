// Central Park. Orange City looks after this part, so unlike parcels it's written as code.
// World metres: +x east, +z south. The lake sits between the two tributes, with the first tree on its island.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { LOT } from './layout.js'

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

export function makePark(scene, { district, squares, frames, width, height, built, camera }) {
  const park = new Set(district.park), mask = new Uint8Array(width * height), taken = []
  for (const i of district.park) { const q = squares[i]; for (let j = 0; j < q.s; j++) mask.fill(built.has(i) ? 2 : 1, (q.y + j) * width + q.x, (q.y + j) * width + q.x + q.s); if (built.has(i)) taken.push(frames[i]) }
  const cell = (x, z) => { const a = Math.floor(x / LOT), b = Math.floor(z / LOT); return a < 0 || b < 0 || a >= width || b >= height ? 0 : mask[b * width + a] }
  const inPark = (x, z, r = 0) => r ? [[r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => cell(x + a, z + b)) : cell(x, z) > 0
  const nearBuild = (x, z, r) => taken.some(f => Math.abs(x - f.cx) < f.size / 2 + r && Math.abs(z - f.cz) < f.size / 2 + r)
  const std = o => new THREE.MeshStandardMaterial({ roughness: .9, ...o })
  const add = (g, m, { cast = false, y = 0 } = {}) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.castShadow = cast; o.position.y = y; o.matrixAutoUpdate = false; o.updateMatrix(); scene.add(o); return o }

  // Lawn, one quad per map square, with a colour that drifts slowly so it never reads as flat paint.
  { const pos = [], uv = [], col = [], idx = [], c = new THREE.Color(), a = new THREE.Color('#5f8a3e'), b = new THREE.Color('#86a04a'), d = new THREE.Color('#41713b')
    const N = 2, S = LOT / N
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (mask[y * width + x]) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = pos.length / 3
      for (const [p, q] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const X = x * LOT + (i + p) * S, Z = y * LOT + (j + q) * S, n = noise(X / 46, Z / 46), m = noise(X / 17 + 40, Z / 17); pos.push(X, 0, Z); uv.push(X / 5, Z / 5); c.copy(a).lerp(b, ease(.45, .85, n)).lerp(d, ease(.55, .9, m) * .7); col.push(c.r, c.g, c.b) }
      idx.push(k, k + 2, k + 1, k, k + 3, k + 2)
    }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setAttribute('color', new THREE.Float32BufferAttribute(col, 3)).setIndex(idx); g.computeVertexNormals()
    add(g, std({ vertexColors: true, map: speckle('#ffffff', 11, 2600) }), { y: .013 })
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
  // One path from the door of every first parcel, and one from each tribute.
  for (const i of [...district.first, ...district.park.filter(i => built.has(i))]) {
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
  add(strip(.35, .03), std({ color: '#7d6a58' })); add(strip(0, .045), std({ color: '#dcc3a0', map: speckle('#ffffff', 40, 1500) }))

  // Lake: bank, water, stones, lilies.
  const blob = (out, y, n = 120) => { const s = new THREE.Shape(range(0, n - 1, 1).map(i => { const [x, z] = edge(i / n * Math.PI * 2, out); return new THREE.Vector2(x, -z) })); return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).translate(0, y, 0) }
  add(blob(1.6, .024), std({ color: '#8a7a58' }))
  const ripple = waves(); ripple.repeat.set(.045, .045)
  const water = add(blob(0, .06), new THREE.MeshStandardMaterial({ color: '#1f5a66', roughness: .12, metalness: .35, envMapIntensity: 1.5, normalMap: ripple, normalScale: new THREE.Vector2(.16, .16) }))
  const parts = { rock: [], pad: [], bloom: [], tuft: [], petalA: [], petalB: [], bench: [], lamp: [], globe: [], oak: [], poplar: [], citrus: [] }
  const put = (list, x, z, { y = 0, s = 1, sy = s, turn = hash(x, z) * 6.28, tint } = {}) => list.push({ x, y, z, s, sy, turn, tint })
  for (let i = 0; i < 230; i++) { const a = i / 230 * Math.PI * 2 + hash(i) * .02; if (Math.abs(Math.cos(a)) < .055) continue; const [x, z] = edge(a, -.4 + hash(i, 1) * 1.6); put(parts.rock, x, z, { y: .02, s: .35 + hash(i, 2) ** 2 * .75 }) }
  for (let i = 0; i < 46; i++) { const a = i / 46 * Math.PI * 2; if (Math.abs(Math.cos(a)) < .2) continue; put(parts.rock, LAKE.x + Math.cos(a) * (ISLAND - .2), LAKE.z + Math.sin(a) * (ISLAND - .2), { y: .05, s: .4 + hash(i, 5) * .6 }) }
  for (let i = 0; i < 260; i++) { const a = hash(i, 9) * 6.28, [x, z] = edge(a, -2 - hash(i, 10) * 13); if (noise(x / 9, z / 9) < .52 || Math.abs(x - LAKE.x) < 4) continue; put(parts.pad, x, z, { y: .085 + hash(i, 11) * .01, s: .45 + hash(i, 12) * .75, sy: 1 }); if (hash(i, 13) > .72) put(parts.bloom, x + .1, z, { y: .12, s: .5 + hash(i, 14) * .3 }) }

  // The island and the first tree. Its 21 oranges are the first 21 parcels: each one lights when a build goes in.
  const island = new THREE.CylinderGeometry(ISLAND - 1.5, ISLAND, .5, 48).translate(LAKE.x, .2, LAKE.z)
  add(island, std({ color: '#7b9a48', map: speckle('#ffffff', 26, 2200) }))
  add(new THREE.RingGeometry(4.6, 6.6, 48).rotateX(-Math.PI / 2).translate(LAKE.x, .47, LAKE.z), std({ color: '#dcc3a0' }))
  add(mergeGeometries([-1, 1].map(s => new THREE.PlaneGeometry(DECK.half * 2, ISLAND - 1.5 - 6).rotateX(-Math.PI / 2).translate(LAKE.x, .465, LAKE.z + s * (6.2 + (ISLAND - 7.7) / 2)))), std({ color: '#dcc3a0' }))
  const tree = bigTree(); tree.position.set(LAKE.x, .4, LAKE.z); scene.add(tree)
  const lit = district.first.filter(i => built.has(i)).length
  const fruit = new THREE.SphereGeometry(.42, 18, 12), on = new THREE.MeshStandardMaterial({ color: '#ff8a1c', emissive: '#ff6a00', emissiveIntensity: 1.9, roughness: .5 }), off = new THREE.MeshStandardMaterial({ color: '#d9822b', roughness: .55 })
  for (let i = 0; i < 21; i++) { const a = i * 2.39996, r = 5.7 - (i % 3) * .55, o = new THREE.Mesh(fruit, i < lit ? on : off); o.position.set(LAKE.x + Math.cos(a) * r, 6.1 + (i / 20) * 4.6 - (i % 3) * .3, LAKE.z + Math.sin(a) * r * .96); o.castShadow = true; scene.add(o) }

  // Two arched bridges, north and south.
  const reach = s => Math.abs(edge(s * Math.PI / 2, 2.5)[1] - LAKE.z)
  const arch = (d, s) => { const t = (d - DECK.from) / (reach(s) - DECK.from); return t < 0 || t > 1 ? -1 : lerp(.45, .06, t) + DECK.rise * Math.sin(Math.PI * t) }
  { const wood = [], rail = []
    for (const s of [-1, 1]) { const L = reach(s) - DECK.from, n = Math.round(L / .42)
      for (let i = 0; i < n; i++) { const d = DECK.from + (i + .5) * L / n, y = arch(d, s), dy = (arch(d + .05, s) - arch(d - .05, s)) / .1; wood.push(new THREE.BoxGeometry(DECK.half * 2 + .3, .1, .39).rotateX(-Math.atan(dy) * s).translate(LAKE.x, y - .05, LAKE.z + s * d)) }
      for (const e of [-1, 1]) for (let i = 0; i <= 12; i++) { const d = DECK.from + i * L / 12, y = arch(Math.min(d, reach(s) - .01), s); rail.push(new THREE.BoxGeometry(.12, 1.05, .12).translate(LAKE.x + e * DECK.half, y + .5, LAKE.z + s * d)); if (i < 12) { const d2 = d + L / 12, y2 = arch(Math.min(d2, reach(s) - .01), s), h = Math.hypot(L / 12, y2 - y); for (const k of [.55, 1.02]) rail.push(new THREE.BoxGeometry(.09, .09, h).rotateX(-Math.atan2(y2 - y, L / 12) * s).translate(LAKE.x + e * DECK.half, (y + y2) / 2 + k, LAKE.z + s * (d + d2) / 2)) } } }
    add(mergeGeometries(wood), std({ color: '#b98d62' }), { cast: true }); add(mergeGeometries(rail), std({ color: '#5e3a24' }), { cast: true })
  }

  // Trees: thick woods at both ends, open lawn in the middle, an orchard in the east.
  const solids = [], clear = (x, z, r, trunk) => !(trunk > 1 && x > 922 && x < 998 && z > 612 && z < 712) && inPark(x, z, r) && !inLake(x, z, r + 1) && !nearBuild(x, z, r) && pathGap(x, z) > trunk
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

  const leaf = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, flatShading: true })
  const kinds = {
    oak: [oak(), leaf, true], poplar: [poplar(), leaf, true], citrus: [citrus(), leaf, true],
    rock: [new THREE.DodecahedronGeometry(1).scale(1, .62, .85), std({ color: '#a59a8c', flatShading: true }), true],
    pad: [new THREE.CircleGeometry(1, 14, .25, 5.85).rotateX(-Math.PI / 2), std({ color: '#5f9a4a', side: THREE.DoubleSide }), false],
    bloom: [petals('#ffe3ef', .55, .2), leaf, false], tuft: [tuft(), leaf, false], petalA: [flower('#ff8a2a'), leaf, false], petalB: [flower('#fff1d6'), leaf, false],
    bench: [bench(), leaf, true], lamp: [lamp(), leaf, true], globe: [new THREE.SphereGeometry(.26, 14, 10), new THREE.MeshStandardMaterial({ color: '#fff0cf', emissive: '#ffc470', emissiveIntensity: 1.6 }), false],
  }
  // Instances are grouped in 96 m tiles, so tiles you can't see cost nothing. Small plants stop drawing a short way off.
  const tiles = [], m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), tone = new THREE.Color()
  for (const [name, [geo, mat, cast]] of Object.entries(kinds)) {
    const by = new Map(); for (const o of parts[name]) { const k = `${Math.floor(o.x / 96)},${Math.floor(o.z / 96)}`; by.has(k) ? by.get(k).push(o) : by.set(k, [o]) }
    for (const list of by.values()) {
      const o = new THREE.InstancedMesh(geo, mat, list.length); o.castShadow = cast; o.receiveShadow = true
      list.forEach((p, i) => { o.setMatrixAt(i, m4.compose(new THREE.Vector3(p.x, p.y, p.z), q4.setFromAxisAngle(up, p.turn), new THREE.Vector3(p.s, p.sy, p.s))); if (mat === leaf && name !== 'bench' && name !== 'lamp') o.setColorAt(i, tone.setHSL(.09 + (p.tint ?? .5) * .1, .25, .82 + hash(p.x, p.z) * .16)) })
      o.computeBoundingSphere(); scene.add(o); tiles.push({ o, far: ['tuft', 'petalA', 'petalB', 'bloom', 'pad'].includes(name) ? 95 : name === 'rock' || name === 'bench' ? 220 : 520 })
    }
  }

  solids.push({ at: [LAKE.x, 3, LAKE.z], half: [1, 3, 1], on: true })
  for (const s of [-1, 1]) for (const e of [-1, 1]) { const L = reach(s) - DECK.from; solids.push({ at: [LAKE.x + e * (DECK.half + .05), 1.6, LAKE.z + s * (DECK.from + L / 2)], half: [.08, 1.6, L / 2], on: true }) }
  const onDeck = (x, z) => Math.abs(x - LAKE.x) <= DECK.half + .2 ? arch(Math.abs(z - LAKE.z), Math.sign(z - LAKE.z)) : -1
  const onIsland = (x, z) => Math.hypot(x - LAKE.x, z - LAKE.z) < ISLAND - 1
  let last = -9
  return {
    paths, counts: Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, v.length])), solids,
    interactions: [{ at: [LAKE.x, 1.8, LAKE.z + 1.4], reach: 3, prompt: 'Look at the first tree', action: 'say', text: `Twenty-one oranges, one for each of the first 21 builders. ${lit ? `${lit} ${lit === 1 ? 'is' : 'are'} lit.` : 'None are lit yet.'} One lights up each time a build joins the city.` }],
    /** The lake stops you, unless you're on a bridge or the island. */
    blocked: (x, z) => inLake(x, z, .6) && !onIsland(x, z) && onDeck(x, z) < 0,
    floor: (x, z) => { const d = onDeck(x, z); return d >= 0 ? d : onIsland(x, z) ? .46 : 0 },
    tick(t) {
      ripple.offset.set(t * .006, t * .009)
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
const oak = () => join([paint(pole(.38, .24, 3.4), '#5d4433', .3), paint(lump(2.5, 0, 5.1, 0, .8, 3), '#4f7f36', .35), paint(lump(1.8, 1.7, 4.3, .5, .8, 7), '#5c8c3c', .35), paint(lump(1.7, -1.5, 4.5, -.6, .8, 11), '#477532', .35), paint(lump(1.5, .1, 6.7, .3, .8, 13), '#6c9a43', .35)])
const poplar = () => join([paint(pole(.3, .2, 1.8), '#6a5140', .3), paint(lump(1.25, 0, 3.1, 0, 1.5, 5), '#476f35', .3), paint(lump(1.2, .1, 5.4, 0, 1.7, 9), '#527d3a', .3), paint(lump(.85, 0, 7.7, 0, 1.8, 15), '#5f8c42', .3)])
const citrus = () => join([paint(pole(.24, .17, 1.7), '#6b5038', .3), paint(lump(1.65, 0, 2.95, 0, .9, 4), '#3d7434', .3), paint(lump(1.1, .8, 2.5, .5, .85, 8), '#467f39', .3), ...range2(13).map(i => { const a = i * 2.4, y = 2.1 + (i % 5) * .42, r = 1.62 * Math.sqrt(Math.max(.2, 1 - ((y - 2.95) / 1.7) ** 2)); return paint(new THREE.IcosahedronGeometry(.19, 0).translate(Math.cos(a) * r, y, Math.sin(a) * r), '#ff8a1c') })])
const range2 = n => Array.from({ length: n }, (_, i) => i)
const petals = (color, r, h) => join(range2(6).map(i => paint(new THREE.ConeGeometry(r * .32, r, 4).rotateX(.9).translate(0, h, r * .35).rotateY(i * 1.047), color, .1)))
const flower = color => join([...range2(3).map(i => { const a = i * 2.1, x = Math.cos(a) * .2, z = Math.sin(a) * .2, h = .28 + i * .07; return join2([paint(pole(.015, .012, h, x, z, 0, 3), '#5c8a3e'), paint(new THREE.IcosahedronGeometry(.085, 0).scale(1, .6, 1).translate(x, h, z), color, .25)]) })])
const join2 = l => mergeGeometries(l)
const tuft = () => join(range2(6).map(i => paint(new THREE.ConeGeometry(.045, .34 + (i % 3) * .1, 3).translate(0, .18, .07).rotateX(.28).rotateY(i * 1.05), i % 2 ? '#7da046' : '#5f8a3a', .3)))
const bench = () => join([...[-.02, .16, .34].map(z => paint(new THREE.BoxGeometry(1.9, .06, .15).translate(0, .46, z), '#a3683a', .2)), ...[.68, .88].map(y => paint(new THREE.BoxGeometry(1.9, .14, .05).translate(0, y, -.14), '#a3683a', .2)), ...[-.8, .8].map(x => paint(new THREE.BoxGeometry(.08, .9, .08).translate(x, .45, -.12), '#33302e')), ...[-.8, .8].map(x => paint(new THREE.BoxGeometry(.08, .45, .5).translate(x, .22, .16), '#33302e'))])
const lamp = () => join([paint(pole(.12, .12, .3, 0, 0, 0, 10), '#2f3a35'), paint(pole(.055, .045, 3.5, 0, 0, .25, 8), '#2f3a35'), paint(new THREE.CylinderGeometry(.2, .1, .12, 10).translate(0, 3.68, 0), '#2f3a35'), paint(new THREE.ConeGeometry(.3, .22, 10).translate(0, 4.24, 0), '#2f3a35')])

function bigTree() {
  const g = new THREE.Group(), bark = [], limb = (a, b, r0, r1) => { const d = b.clone().sub(a), m = new THREE.CylinderGeometry(r1, r0, d.length(), 9, 1); m.translate(0, d.length() / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(a.x, a.y, a.z); bark.push(paint(m, '#6a4b35', .3)) }, V = (...v) => new THREE.Vector3(...v)
  limb(V(0, -.2, 0), V(.2, 2.8, .1), 1.15, .72); limb(V(.2, 2.7, .1), V(-.1, 5.6, -.1), .74, .5)
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + .3; limb(V(0, 0, 0), V(Math.cos(a) * 1.9, -.25, Math.sin(a) * 1.9), .5, .18); limb(V(.1, 3 + (i % 3) * .7, 0), V(Math.cos(a + .5) * 3.8, 6 + (i % 2) * .9, Math.sin(a + .5) * 3.8), .36, .14) }
  const crown = []; for (let i = 0; i < 17; i++) { const a = i * 2.39996, r = i ? 1.4 + 3 * Math.sqrt(i / 17) : 0, y = 9.4 - (r / 4.4) ** 2 * 2.6; crown.push(paint(lump(2.1 + hash(i, 3) * .6, Math.cos(a) * r, y, Math.sin(a) * r, .78, i + 20, 2), i % 3 ? '#3f7a37' : '#548f3f', .3)) }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, flatShading: true })
  for (const list of [bark, crown]) { const m = new THREE.Mesh(join(list), mat); m.castShadow = m.receiveShadow = true; g.add(m) }
  return g
}
function speckle(base, range, dots) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < dots; i++) { const v = 255 - Math.floor(hash(i, 50) * range * 2.2), x = hash(i, 51) * 256, y = hash(i, 52) * 256, r = .6 + hash(i, 53) * 2.4; g.fillStyle = `rgba(${v},${v},${v},.55)`; for (const [a, b] of [[0, 0], [-256, 0], [0, -256], [256, 0], [0, 256]]) { g.beginPath(); g.arc(x + a, y + b, r, 0, 7); g.fill() } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
}
function waves() {
  const N = 128, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N), T = Math.PI * 2 / N
  const h = (x, y) => { let s = 0; for (const [a, b, p, k] of [[1, 2, 0, 1], [3, -1, 1.7, .6], [-2, 5, 4, .4], [5, 4, 2.2, .28], [-7, 3, .8, .2], [4, -9, 3.1, .14]]) s += Math.sin((x * a + y * b) * T + p) * k; return s }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dx = h(x - 1, y) - h(x + 1, y), dy = h(x, y - 1) - h(x, y + 1), l = Math.hypot(dx * 2.2, dy * 2.2, 1), i = (y * N + x) * 4; im.data[i] = 127 + dx * 2.2 / l * 127; im.data[i + 1] = 127 + dy * 2.2 / l * 127; im.data[i + 2] = 127 + 127 / l; im.data[i + 3] = 255 }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t
}
