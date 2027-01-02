// The hover bike: one small model made here in code, so there is nothing to download.
// It never touches the street, so it needs no driving physics: it points where you look, glides along, and can rise above the roofs.
import * as THREE from 'three'
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'

export const BIKE = { top: 27, climb: 11, sink: 5, land: 15, ceiling: 46, radius: .95, tall: 1.7, nose: 1.55 } // metres, and metres a second
const TRAIL = 26, V = (...a) => new THREE.Vector3(...a)

// Everything points along -z, the way you face when you look north.
const tint = (g, color) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); return g.setAttribute('color', new THREE.BufferAttribute(a, 3)) }
const limb = (a, b, r, q = r) => { const d = b.clone().sub(a), l = d.length(); return new THREE.CylinderGeometry(q, r, l, 12, 1).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())).translate(...a.clone().add(b).multiplyScalar(.5)) }
const ball = (at, x, y = x, z = x) => new THREE.SphereGeometry(1, 20, 14).scale(x, y, z).translate(...at)
const tube = (points, r, n = 36) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), n, r, 6)
// Narrows a shape towards the nose (`z0`) and the tail (`z1`).
const taper = (g, z0, z1, nose, rear) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = THREE.MathUtils.clamp((p.getZ(i) - z0) / (z1 - z0), 0, 1), w = k < .4 ? nose + (1 - nose) * Math.sin(k / .4 * Math.PI / 2) : 1 - (1 - rear) * ((k - .4) / .6) ** 1.6; p.setX(i, p.getX(i) * w) } return g }
/** A side view, drawn as [forward, up], given thickness and a rounded edge. */
const slab = (outline, wide, edge) => {
  const s = new THREE.Shape(new THREE.SplineCurve([...outline, outline[0]].map(p => new THREE.Vector2(...p))).getPoints(64))
  return toCreasedNormals(new THREE.ExtrudeGeometry(s, { depth: wide, bevelEnabled: true, bevelSize: edge, bevelThickness: edge * 1.5, bevelSegments: 6, curveSegments: 1, steps: 1 }).translate(0, 0, -wide / 2).rotateY(Math.PI / 2), .7)
}

function model() {
  const shell = '#1a1c46', deep = '#0c0d22', steel = '#767ca8', suit = '#15172f', hot = '#ff6a08', both = f => [-1, 1].flatMap(f), paint = [], dark = [], glow = []
  // Body: a long low blade, high at the tail, with a slimmer core hung under it.
  paint.push(tint(taper(slab([[-1.72, 1.06], [-1.2, .98], [-.62, .82], [-.16, .8], [.2, 1.0], [.58, 1.02], [1.2, .78], [1.95, .4], [1.35, .5], [.7, .62], [.1, .6], [-.5, .66], [-1.1, .86]], .2, .07), -1.95, 1.7, .22, .5), shell))
  dark.push(tint(taper(slab([[-.98, .74], [-.3, .64], [.5, .62], [1.15, .5], [.8, .34], [0, .24], [-.6, .32], [-1.05, .54]], .12, .06), -1.2, 1.1, .5, .6), deep))
  // A thin blade each side carries it where the wheels would be.
  paint.push(...both(s => [tint(taper(slab([[.3, .3], [.8, .37], [1.5, .3], [2.15, .16], [1.4, .15], [.7, .17]], .035, .03), -2.2, -.25, .2, .9).translate(s * .36, 0, 0), shell), tint(taper(slab([[-1.85, .42], [-1.1, .38], [-.4, .33], [0, .24], [-.5, .17], [-1.2, .18]], .035, .03), -.05, 1.9, .5, .3).translate(s * .36, 0, 0), shell)]))
  dark.push(...both(s => [limb(V(s * .1, .56, -.85), V(s * .36, .28, -1.1), .05, .03), limb(V(s * .1, .52, .5), V(s * .36, .3, .72), .055, .035), limb(V(s * .1, 1.0, -.46), V(s * .34, 1.05, -.32), .02)].map(g => tint(g, steel))), ...both(s => [tint(limb(V(s * .26, 1.035, -.37), V(s * .4, 1.06, -.28), .03), deep)]))
  dark.push(tint(taper(slab([[-.72, .9], [-.3, .885], [.02, .94], [0, .84], [-.7, .83]], .16, .03), -.1, .8, 1, .6), deep))
  // Light: a line along each side, one under each blade, the tail and the lamp.
  glow.push(...both(s => [
    tint(tube([V(s * .125, 1.0, 1.56), V(s * .19, .885, .9), V(s * .222, .74, .2), V(s * .222, .8, -.3), V(s * .2, .78, -.9), V(s * .1, .52, -1.7)], .011), hot),
    tint(new THREE.BoxGeometry(.028, .016, 1.1).translate(s * .36, .142, -1.05), hot), tint(new THREE.BoxGeometry(.028, .016, 1.0).translate(s * .36, .146, .8), hot),
    tint(tube([V(0, 1.075, 1.72), V(s * .1, 1.02, 1.6), V(s * .17, .93, 1.3)], .014, 14), '#ff3d08')]))
  glow.push(tint(tube([V(-.12, .565, -1.62), V(0, .5, -1.9), V(.12, .565, -1.62)], .014, 14), '#bcd6ff'))
  // The rider, tucked in behind the bars.
  const hip = V(0, .98, .38), chest = V(0, 1.38, .02), neck = V(0, 1.5, -.1)
  dark.push(...[limb(hip, chest, .125, .165), ball(hip, .15, .13, .18), ball(chest, .19, .14, .15), limb(chest, neck, .1, .07)].map(g => tint(g, suit)))
  dark.push(...both(s => { const arm = V(s * .2, 1.4, -.02), elbow = V(s * .34, 1.17, -.1), hand = V(s * .33, 1.06, -.3), thigh = V(s * .11, .96, .32), knee = V(s * .24, .82, -.16), foot = V(s * .24, .46, .22)
    return [limb(arm, elbow, .06, .05), limb(elbow, hand, .05, .036), ball(arm, .068), ball(elbow, .051), ball(hand, .046), limb(thigh, knee, .1, .075), limb(knee, foot, .075, .05), ball(knee, .078), ball(foot.clone().add(V(0, -.01, -.06)), .055, .045, .13)].map(g => tint(g, suit)) }))
  paint.push(tint(ball(V(0, 1.65, -.17), .135, .145, .16), shell))
  dark.push(tint(ball(V(0, 1.645, -.215), .118, .075, .13), '#07081a'))
  glow.push(tint(tube([V(0, 1.02, .55), V(0, 1.2, .37), V(0, 1.44, .165), V(0, 1.53, .03)], .011, 16), hot), tint(tube([V(0, 1.72, -.02), V(0, 1.795, -.12), V(0, 1.79, -.24)], .009, 10), hot))
  const one = (list, o) => new THREE.Mesh(mergeGeometries(list), new THREE.MeshStandardMaterial({ vertexColors: true, ...o }))
  const light = new THREE.Mesh(mergeGeometries(glow), new THREE.MeshBasicMaterial({ vertexColors: true })); light.material.color.setScalar(2.1)
  const glass = new THREE.Mesh(new THREE.SphereGeometry(.34, 20, 10, Math.PI * 1.15, Math.PI * .7, .5, .75).scale(.62, .9, 1.05).translate(0, .84, -.42), new THREE.MeshStandardMaterial({ color: '#9fb6ff', transparent: true, opacity: .22, roughness: .08, metalness: .2, side: THREE.DoubleSide, depthWrite: false }))
  return [one(paint, { roughness: .2, metalness: .7 }), one(dark, { roughness: .55, metalness: .25 }), light, glass]
}

// A soft round spot, used for the shadow and for the light on the street.
function pool(color, size, additive) {
  const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }), g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  q.addColorStop(0, '#fff'); q.addColorStop(.35, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64)
  const m = new THREE.Mesh(new THREE.PlaneGeometry(...size).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color, transparent: true, depthWrite: false, fog: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }))
  m.renderOrder = additive ? 3 : 2; return m
}

/** `hits(x, y, z, r)` says whether something r metres wide each way would be inside something there. Without r, it's the bike. `floor(y)` is the height of whatever is under the player. */
export function makeBike(scene, { player, hits, floor }) {
  const root = new THREE.Group(), lean = new THREE.Group(), shade = pool('#0b0a1e', [2.3, 4.4]), light = pool('#ff8a1c', [3, 4.6], true); lean.add(...model()); root.add(lean); root.visible = shade.visible = light.visible = false
  const spots = new Float32Array(TRAIL * 6), tail = new THREE.BufferGeometry(), past = []
  tail.setAttribute('position', new THREE.BufferAttribute(spots, 3).setUsage(THREE.DynamicDrawUsage)); { const c = new Float32Array(TRAIL * 6); for (let i = 0; i < TRAIL; i++) { const k = (1 - i / (TRAIL - 1)) ** 2.4; for (const o of [0, 3]) c.set([1.15 * k, .2 * k, .01 * k], i * 6 + o) } tail.setAttribute('color', new THREE.BufferAttribute(c, 3)) }
  tail.setIndex(Array.from({ length: TRAIL - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat())
  const trail = new THREE.Mesh(tail, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); trail.frustumCulled = false; trail.visible = false
  scene.add(root, shade, light, trail)
  let on = false, landing = false, vx = 0, vz = 0, vy = 0, roll = 0, tip = 0, was = 0, back = 0, grow = 0, hum
  const speed = () => Math.hypot(vx, vz), show = v => { root.visible = shade.visible = light.visible = trail.visible = v }
  const bike = {
    get on() { return on }, get landing() { return landing }, get speed() { return speed() }, get up() { return player.y - floor(player.y) },
    /** How far ahead to start loading, so buildings are there when you arrive. */
    get ahead() { return on ? { x: vx * 1.6, z: vz * 1.6 } : { x: 0, z: 0 } },
    /** Returns false if there is no room for it here. */
    start() {
      if (hits(player.x, player.y, player.z)) return false
      on = true; landing = false; vx = vz = vy = roll = tip = back = grow = 0; was = player.yaw; past.length = 0; player.fall = 0; show(true); return true
    },
    stop() { on = landing = false; show(false); hum?.gain.gain.setTargetAtTime(0, hum.gain.context.currentTime, .08) },
    /** Step off. In the air it comes down first. */
    leave() { if (bike.up < .6) bike.stop(); else landing = !landing },
    listen(ctx) {
      if (hum) return
      const gain = ctx.createGain(), soft = ctx.createBiquadFilter(), low = ctx.createOscillator(), high = ctx.createOscillator(); gain.gain.value = 0; soft.type = 'lowpass'; soft.frequency.value = 260; low.type = 'sawtooth'; high.type = 'triangle'; low.frequency.value = 55; high.frequency.value = 110.7
      low.connect(soft); high.connect(soft); soft.connect(gain); gain.connect(ctx.destination); low.start(); high.start(); hum = { gain, soft, low, high }
    },
    /** `go` and `turn` run from -1 to 1. `hold` keeps it at this height. */
    drive(dt, go, turn, rise, hold) {
      const k = speed() / BIKE.top; player.yaw -= turn * (1.9 - .75 * k) * dt
      const want = go > 0 ? go * BIKE.top : go * 7, pull = 1 - Math.exp(-dt * (Math.abs(want) > speed() ? 1.5 : 1.9)), tx = -Math.sin(player.yaw) * want, tz = -Math.cos(player.yaw) * want
      // It drifts a little: the speed it has keeps turning towards the way it points.
      const grip = 1 - Math.exp(-dt * 3.2), s = speed(), dir = vx * -Math.sin(player.yaw) + vz * -Math.cos(player.yaw) < 0 ? -1 : 1
      vx += (-Math.sin(player.yaw) * s * dir - vx) * grip; vz += (-Math.cos(player.yaw) * s * dir - vz) * grip; vx += (tx - vx) * pull; vz += (tz - vz) * pull
      // Small steps, so it can't jump through a thin wall when frames run long.
      const n = Math.max(1, Math.ceil(speed() * dt / .5)), endAt = (x, z, k) => hits(x - Math.sin(player.yaw) * BIKE.nose * k, player.y, z - Math.cos(player.yaw) * BIKE.nose * k, .5)
      // It is longer than it is wide, so its two ends stop at walls too. An end that is already in one can still come out.
      const stuck = [1, -1].filter(k => endAt(player.x, player.z, k)), stops = (x, z) => hits(x, player.y, z) || [1, -1].some(k => !stuck.includes(k) && endAt(x, z, k))
      for (let i = 0; i < n; i++) {
        const dx = vx * dt / n, dz = vz * dt / n
        if (stops(player.x + dx, player.z)) vx *= -.12; else player.x += dx
        if (stops(player.x, player.z + dz)) vz *= -.12; else player.z += dz
      }
      // Turned into a wall, it backs away from it.
      if (stuck.length === 1) { const k = stuck[0], x = player.x + Math.sin(player.yaw) * k * 5 * dt, z = player.z + Math.cos(player.yaw) * k * 5 * dt; if (!hits(x, player.y, z)) { player.x = x; player.z = z }
        const into = (vx * -Math.sin(player.yaw) + vz * -Math.cos(player.yaw)) * k; if (into > 0) { vx += Math.sin(player.yaw) * k * into; vz += Math.cos(player.yaw) * k * into } }
      const ground = floor(player.y), want_y = hold ? 0 : landing ? -BIKE.land : rise ? BIKE.climb * Math.min(1, Math.max(0, (BIKE.ceiling - player.y) / 4)) : -BIKE.sink
      vy += (want_y - vy) * (1 - Math.exp(-dt * 3.5)); let y = player.y + vy * dt
      if (vy > 0 && hits(player.x, y, player.z)) { y = player.y; vy = 0 }
      if (y <= ground) { y = player.y < ground ? Math.min(ground, player.y + 4 * dt) : ground; vy = Math.max(0, vy) }
      if (y > BIKE.ceiling) { y = BIKE.ceiling; vy = Math.min(0, vy) }
      player.y = y
      if (landing && y - ground < .05) bike.stop()
    },
    /** Places the model and returns where the camera goes. */
    follow(t, dt, camera, clear) {
      const ground = floor(player.y), up = player.y - ground, k = speed() / BIKE.top, ease = 1 - Math.exp(-dt * 6), turned = dt ? Math.atan2(Math.sin(player.yaw - was), Math.cos(player.yaw - was)) / dt : 0; was = player.yaw
      grow = Math.min(1, grow + dt * 3.4); const g = 1 - (1 - grow) ** 3
      roll += (THREE.MathUtils.clamp(turned * .34 * (.35 + k), -.62, .62) - roll) * ease; tip += (THREE.MathUtils.clamp(vy * .035 - k * .035, -.3, .3) - tip) * ease
      root.position.set(player.x, player.y + .24 + Math.sin(t * 2.1) * .035, player.z); root.rotation.y = player.yaw; root.scale.setScalar(.2 + .8 * g); lean.rotation.set(tip, 0, roll)
      const fade = Math.max(0, 1 - up / 9); shade.position.set(player.x, ground + .05, player.z); light.position.set(player.x, ground + .06, player.z); shade.rotation.y = light.rotation.y = player.yaw
      shade.material.opacity = .55 * fade * g; light.material.opacity = (.34 + .05 * Math.sin(t * 5)) * fade * g; shade.scale.setScalar(1 + up * .12); light.scale.setScalar(1 + up * .2)
      // The trail keeps a point every .9 m.
      const at = lean.localToWorld(V(0, 1.06, 1.72)); if (!past.length || past[0].distanceTo(at) > .9) { past.unshift(at); if (past.length > TRAIL - 1) past.pop() }
      const cx = Math.cos(player.yaw), sz = -Math.sin(player.yaw)
      for (let i = 0; i < TRAIL; i++) { const p = i ? past[Math.min(i - 1, past.length - 1)] : at, w = .045 * (1 - i / TRAIL) + .006; spots.set([p.x - cx * w, p.y, p.z - sz * w, p.x + cx * w, p.y, p.z + sz * w], i * 6) }
      tail.attributes.position.needsUpdate = true
      if (hum) { const now = hum.gain.context.currentTime; hum.gain.gain.setTargetAtTime(.012 + .03 * k, now, .12); hum.soft.frequency.setTargetAtTime(220 + 620 * k, now, .12); hum.low.frequency.setTargetAtTime(52 + 46 * k, now, .12); hum.high.frequency.setTargetAtTime(105 + 93 * k, now, .12) }
      // The camera sits behind and above, and comes closer when something is in the way.
      const pitch = player.pitch - .13, cp = Math.cos(pitch), ox = Math.sin(player.yaw) * cp, oy = -Math.sin(pitch), oz = Math.cos(player.yaw) * cp, hy = player.y + 1.75
      let far = 5.1 + 1.5 * k; for (let d = .8; d <= far; d += .35) if (!clear(player.x + ox * d, hy + oy * d, player.z + oz * d) || hy + oy * d < ground + .25) { far = Math.max(.6, d - .4); break }
      back = far < back || !back ? far : back + (far - back) * (1 - Math.exp(-dt * 3))
      camera.position.set(player.x + ox * back, hy + oy * back, player.z + oz * back); camera.rotation.set(pitch, player.yaw, roll * .12, 'YXZ')
    },
  }
  return bike
}
