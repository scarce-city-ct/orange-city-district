// The hoops: real sizes, a glass board, a steel rim, and a net of knotted cord that moves when a ball goes through it.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { BALL, NET, RIM } from './ball.js'

export const BOARD = { w: 1.83, h: 1.07, d: .03, y: 2.9 + 1.07 / 2 }
const GAP = .151 // From the glass to the back of the rim.
/** The middle of each rim, and where its board stands, on the Flyer's own map. `s` is the end of the court it's at. */
export const HOOPS = [-1, 1].map(s => ({ s, x: 9, y: RIM.y, z: s * 12.58, board: s * (12.58 + RIM.r + GAP + BOARD.d / 2) }))
/** What you, the bike and the ball bump into. */
export const hoopSolids = HOOPS.flatMap(h => [
  { at: [h.x, BOARD.y, h.board], half: [BOARD.w / 2, BOARD.h / 2, BOARD.d / 2], on: true, glass: true },
  { at: [h.x, 1.9, h.s * 14.9], half: [.16, 1.9, .16], on: true },
  { at: [h.x, 3.43, h.s * 13.95], half: [.09, .1, .9], on: true }])

const tint = (g, color) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); return g.setAttribute('color', new THREE.BufferAttribute(a, 3)) }
const V = (...a) => new THREE.Vector3(...a), box = (w, h, d, x, y, z, r = .008) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)).translate(x, y, z)
const rod = (pts, r, n = 24, k = 10) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, r, k)

/** The white lines on the glass, painted once at a size that stays sharp up close. */
function lines() {
  const px = 560, c = Object.assign(document.createElement('canvas'), { width: Math.round(BOARD.w * px), height: Math.round(BOARD.h * px) }), g = c.getContext('2d'), w = .05 * px
  g.fillStyle = 'rgba(206,222,236,.13)'; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = '#fff'; g.lineWidth = w
  g.strokeRect(w / 2, w / 2, c.width - w, c.height - w)
  // The target: 61 by 46 cm, its lower line level with the rim.
  const tw = .61 * px, th = .457 * px, low = c.height - (RIM.y - 2.9) * px; g.strokeRect((c.width - tw + w) / 2, low - th + w / 2, tw - w, th - w)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
}

// Cords across, rows down, and how wide each row hangs.
const CORDS = 12, WIDE = [RIM.r - .004, .212, .188, .168, .155, .149, .152], ROWS = WIDE.length
function makeNet(hoop) {
  const n = CORDS * ROWS, rest = new Float32Array(n * 3), at = new Float32Array(n * 3), was = new Float32Array(n * 3), links = []
  for (let r = 0; r < ROWS; r++) for (let i = 0; i < CORDS; i++) { const a = (i + r % 2 / 2) / CORDS * Math.PI * 2, k = (r * CORDS + i) * 3; rest[k] = hoop.x + Math.cos(a) * WIDE[r]; rest[k + 1] = hoop.y - .016 - r / (ROWS - 1) * NET; rest[k + 2] = hoop.z + Math.sin(a) * WIDE[r]
    if (r) { const o = (i + (r % 2 ? 1 : CORDS - 1)) % CORDS; links.push([(r - 1) * CORDS + i, r * CORDS + i], [(r - 1) * CORDS + o, r * CORDS + i]) } }
  at.set(rest); was.set(rest); const long = links.map(([a, b]) => Math.hypot(rest[a * 3] - rest[b * 3], rest[a * 3 + 1] - rest[b * 3 + 1], rest[a * 3 + 2] - rest[b * 3 + 2]))
  return {
    at, links, awake: 0,
    /** Every knot falls back to where it hangs, its cords keep their length, and a ball pushes it out of the way. */
    step(dt, balls) {
      const keep = Math.exp(-dt * 3.2), pull = 1 - Math.exp(-dt * 5.5)
      for (let i = CORDS * 3; i < at.length; i++) { const v = (at[i] - was[i]) * keep; was[i] = at[i]; at[i] += v + (rest[i] - at[i]) * pull * dt * 9 }
      for (let turn = 0; turn < 3; turn++) {
        for (const b of balls) for (let i = CORDS; i < n; i++) { const k = i * 3, x = at[k] - b.x, y = at[k + 1] - b.y, z = at[k + 2] - b.z, d = Math.hypot(x, y, z), R = BALL.r + .006; if (d < R && d > 1e-6) { const s = R / d; at[k] = b.x + x * s; at[k + 1] = b.y + y * s; at[k + 2] = b.z + z * s } }
        links.forEach(([a, b], j) => { const p = a * 3, q = b * 3, x = at[q] - at[p], y = at[q + 1] - at[p + 1], z = at[q + 2] - at[p + 2], d = Math.hypot(x, y, z) || 1, s = (d - long[j]) / d * (a < CORDS ? .8 : .4); if (a >= CORDS) { at[p] += x * s; at[p + 1] += y * s; at[p + 2] += z * s } at[q] -= x * s; at[q + 1] -= y * s; at[q + 2] -= z * s })
      }
    },
  }
}

export function makeHoops() {
  const root = new THREE.Group(), steel = [], paint = [], soft = [], STEEL = '#1b1d22', ORANGE = '#e8501a'
  for (const { s, x, y, z, board } of HOOPS) {
    const back = board + s * (BOARD.d / 2 + .02), wide = BOARD.w / 2, tall = BOARD.h / 2
    // Frame behind the glass, the arm that holds it, and the post.
    for (const e of [-1, 1]) { steel.push(box(.04, BOARD.h + .03, .05, x + e * wide, BOARD.y, board + s * .008)); steel.push(rod([V(x + e * .55, BOARD.y + .3, back), V(x + e * .3, BOARD.y + .12, back + s * .28), V(x, 3.43, back + s * .62)], .018, 12, 8)) }
    for (const e of [-1, 1]) steel.push(box(BOARD.w + .04, .04, .05, x, BOARD.y + e * tall, board + s * .008))
    steel.push(box(.3, .36, .05, x, RIM.y + .1, back), box(.14, .16, 1.75, x, 3.43, s * 14.02, .02), box(.24, 3.72, .24, x, 1.86, s * 14.9, .03), rod([V(x, 2.55, s * 14.82), V(x, 3.0, s * 14.35), V(x, 3.38, s * 13.85)], .035, 14, 8), box(.56, .05, .56, x, .1, s * 14.9, .01))
    for (const a of [-1, 1]) for (const b of [-1, 1]) steel.push(new THREE.CylinderGeometry(.02, .02, .05, 8).translate(x + a * .22, .14, s * 14.9 + b * .22))
    // Padding on the post and along the bottom of the board, so nobody gets hurt.
    soft.push(box(.38, 1.75, .38, x, 1.03, s * 14.9, .06), box(BOARD.w + .08, .085, .1, x, BOARD.y - tall - .012, board, .035))
    for (const e of [-1, 1]) soft.push(box(.085, .36, .1, x + e * (wide + .01), BOARD.y - tall + .17, board, .035))
    // Rim, its plate on the glass, two braces, and a hook for each cord.
    const face = board - s * (BOARD.d / 2 + .008)
    paint.push(new THREE.TorusGeometry(RIM.r + RIM.tube, RIM.tube, 12, 64).rotateX(Math.PI / 2).translate(x, y, z), box(.2, .15, .016, x, y - .02, face, .004), box(.15, .014, GAP - .004, x, y - .002, z + s * (RIM.r + GAP / 2), .004))
    for (const e of [-1, 1]) paint.push(rod([V(x + e * .085, y - .08, face), V(x + e * .1, y - .035, z + s * (RIM.r + .05)), V(x + e * .12, y - .006, z + s * Math.sqrt(RIM.r ** 2 - .0144))], .007, 10, 8))
    for (let i = 0; i < CORDS; i++) { const a = i / CORDS * Math.PI * 2; paint.push(new THREE.TorusGeometry(.009, .0022, 5, 10).rotateY(-a + Math.PI / 2).translate(x + Math.cos(a) * (RIM.r + .002), y - .014, z + Math.sin(a) * (RIM.r + .002))) }
  }
  const one = (list, color, o, cast = true) => { const m = new THREE.Mesh(mergeGeometries(list.map(g => tint(g, color))), new THREE.MeshStandardMaterial({ vertexColors: true, ...o })); m.castShadow = cast; m.receiveShadow = true; root.add(m); return m }
  one(steel, STEEL, { roughness: .42, metalness: .6 }); one(soft, '#14573a', { roughness: .7 }); one(paint, ORANGE, { roughness: .38, metalness: .25, emissive: ORANGE, emissiveIntensity: .05 })
  const map = lines(), glass = new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: .16, transparent: true, roughness: .12, side: THREE.DoubleSide, depthWrite: false })
  for (const h of HOOPS) { const m = new THREE.Mesh(new THREE.PlaneGeometry(BOARD.w, BOARD.h), glass); m.position.set(h.x, BOARD.y, h.board - h.s * BOARD.d / 2); m.rotation.y = h.s > 0 ? Math.PI : 0; root.add(m) }

  const nets = HOOPS.map(makeNet), many = nets[0].links.length, cord = new THREE.InstancedMesh(new THREE.CylinderGeometry(.0042, .0042, 1, 6, 1, true), new THREE.MeshStandardMaterial({ color: '#f3efe6', roughness: .95, emissive: '#f3efe6', emissiveIntensity: .07 }), many * 2)
  const knot = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.0075, 1), cord.material, CORDS * (ROWS - 1) * 2); cord.frustumCulled = knot.frustumCulled = false; root.add(cord, knot)
  const a = V(), b = V(), q = new THREE.Quaternion(), up = V(0, 1, 0), size = V(1, 1, 1), m = new THREE.Matrix4(), id = new THREE.Quaternion()
  const hang = i => { const net = nets[i]
    net.links.forEach(([p, r], j) => { a.fromArray(net.at, p * 3); b.fromArray(net.at, r * 3).sub(a); const d = b.length(); a.addScaledVector(b, .5); q.setFromUnitVectors(up, b.multiplyScalar(1 / (d || 1))); cord.setMatrixAt(i * many + j, m.compose(a, q, size.set(1, d, 1))) })
    for (let k = CORDS; k < CORDS * ROWS; k++) knot.setMatrixAt(i * CORDS * (ROWS - 1) + k - CORDS, m.compose(a.fromArray(net.at, k * 3), id, size.set(1, 1, 1)))
    cord.instanceMatrix.needsUpdate = knot.instanceMatrix.needsUpdate = true }
  hang(0); hang(1)
  return {
    root, nets,
    /** Moves a net while a ball is in it, and for a moment after. */
    tick(dt, balls) {
      nets.forEach((net, i) => { const h = HOOPS[i], near = balls.filter(o => Math.hypot(o.x - h.x, o.z - h.z) < .5 && o.y < h.y + .2 && o.y > h.y - .8)
        if (near.length) net.awake = 2.2; if (net.awake <= 0) return
        net.awake -= dt; net.step(dt, near); net.changed = true })
    },
    draw() { nets.forEach((net, i) => { if (net.changed) { net.changed = false; hang(i) } }) },
  }
}
