// The court beside the Flyer: pick up a ball, aim, and let go at the right moment.
import * as THREE from 'three'
import { BALL, facing, makeBall, PERFECT, room, shoot, step } from './ball.js'
import { HOOPS, hoopSolids, makeHoops } from './hoop.js'
import { dice } from './stars.js'

const HOMES = [[19.4, .385 + BALL.r, -4.4], [19.4, .385 + BALL.r, -3.6], [19.4, .985 + BALL.r, -3.9], [9.6, .11 + BALL.r, .7], [6.7, .11 + BALL.r, -3.9]]
const FILL = 1.05, TICK = 1 / 240, EDGE = [27, 27] // Seconds from empty to full, one step, and how far a ball may go before it's put back.

/** A leather ball: pebbled, with eight panels. Painted once, for every ball. */
function leather() {
  const W = 1024, H = 512, canvas = () => Object.assign(document.createElement('canvas'), { width: W, height: H }), hue = canvas(), bump = canvas(), a = hue.getContext('2d'), b = bump.getContext('2d'), roll = dice(7)
  a.fillStyle = '#b5561f'; a.fillRect(0, 0, W, H); b.fillStyle = '#6a6a6a'; b.fillRect(0, 0, W, H)
  // Wear: broad soft patches, a little darker or lighter.
  for (let i = 0; i < 90; i++) { const x = roll() * W, y = roll() * H, r = 25 + roll() * 70; for (const o of [-W, 0, W]) { const g = a.createRadialGradient(x + o, y, 0, x + o, y, r), c = roll() < .5 ? '70,24,6' : '226,128,62'; g.addColorStop(0, `rgba(${c},.13)`); g.addColorStop(1, `rgba(${c},0)`); a.fillStyle = g; a.fillRect(x + o - r, y - r, r * 2, r * 2) } }
  // Pebbles, spread evenly over the ball, so each is stretched sideways on the flat picture near the top and bottom.
  for (let i = 0, n = 15000; i < n; i++) { const v = Math.acos(1 - 2 * (i + .5) / n) / Math.PI, x = i * .381966 % 1 * W, y = v * H, s = Math.min(40, 1 / Math.sin(v * Math.PI)); for (const o of x < 40 ? [0, W] : x > W - 40 ? [-W, 0] : [0]) { b.fillStyle = '#c4c4c4'; b.beginPath(); b.ellipse(x + o, y, 1.9 * s, 1.9, 0, 0, 7); b.fill(); a.fillStyle = 'rgba(255,170,100,.10)'; a.beginPath(); a.ellipse(x + o, y, 1.5 * s, 1.5, 0, 0, 7); a.fill() } }
  // Seams: two rings that cross, and a curve round each side.
  const seam = points => { for (const [g, color, r] of [[a, '#1a100b', 3.1], [b, '#8a8a8a', 5], [b, '#000', 3.1]]) { g.fillStyle = color; for (const [x, y, z] of points) { const u = (Math.atan2(z, -x) / 6.28318 + 1) % 1 * W, v = Math.acos(Math.max(-1, Math.min(1, y))) / Math.PI * H, s = Math.min(W, 1 / Math.max(.004, Math.hypot(x, z))); for (const o of [-W, 0, W]) { g.beginPath(); g.ellipse(u + o, v, r * s, r, 0, 0, 7); g.fill() } } } }
  const ring = f => Array.from({ length: 2600 }, (_, i) => f(i / 2600 * Math.PI * 2))
  seam(ring(t => [Math.cos(t), 0, Math.sin(t)])); seam(ring(t => [0, Math.cos(t), Math.sin(t)]))
  for (const side of [-1, 1]) seam(ring(t => { const c = Math.cos(t), s = Math.sin(t); let r = .8; for (let k = 0; k < 12; k++) { const x = .52 + .34 * (r * s) ** 2; r = Math.sqrt(Math.max(0, 1 - x * x)) } return [side * Math.sqrt(1 - r * r), r * s, r * c] }))
  const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t }
  return new THREE.MeshStandardMaterial({ map: tex(hue, true), bumpMap: tex(bump), bumpScale: 1.4, roughness: .62 })
}

/** `frame` is the Flyer's place on the map, `solids()` what stands on it, and `tell` shows words. */
export function makeCourt(scene, { frame: f, camera, player, solids, tell, swish, meter }) {
  const root = new THREE.Group(); root.position.set(f.cx, 0, f.cz); if (f.dir < 0) root.rotation.y = Math.PI
  const hoops = makeHoops(), skin = leather(), round = new THREE.SphereGeometry(BALL.r, 40, 28); root.add(hoops.root); scene.add(root); root.updateMatrixWorld(true)
  const blob = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }); { const g = blob.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(6,5,16,.85)'); q.addColorStop(.45, 'rgba(6,5,16,.4)'); q.addColorStop(1, 'rgba(6,5,16,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64) }
  const shade = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(blob), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), disc = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const balls = HOMES.map((h, i) => { const b = makeBall(...h), mesh = new THREE.Mesh(round, skin), dark = new THREE.Mesh(disc, shade.clone()); mesh.castShadow = mesh.receiveShadow = true; mesh.rotation.set(i * 1.3, i * 2.1, i * .7); b.asleep = true; root.add(mesh, dark)
    return Object.assign(b, { mesh, dark, home: h, back: 0, call: { at: [h[0], h[1], h[2]], reach: 1.3, prompt: 'Pick up the ball', action: 'run', run: () => take(b) } }) })
  const boxes = () => [...solids(), ...hoopSolids], floor = (x, z) => Math.abs(x - 9) < 10.5 && Math.abs(z) < 17 ? Math.abs(x - 9) < 7.5 && Math.abs(z) < 14 ? .107 : .085 : .06, world = { hoops: HOOPS, boxes: [], floor }
  const mine = [], axis = new THREE.Vector3(), eye = new THREE.Vector3(), ahead = new THREE.Vector3(), hand = new THREE.Vector3(), turn = new THREE.Quaternion(), inv = new THREE.Matrix4().copy(root.matrixWorld).invert()
  let held = null, power = -1, since = 0, left = 0, streak = 0, misses = 0, ease = 0, stirred = true, sound, lift = 0, sway = 0, last = [0, 0]

  function home(b) { Object.assign(b, makeBall(...b.home), { asleep: true, shot: null }); stirred = true }
  function take(b) { if (held) return; held = b; power = -1; lift = 0; b.asleep = true; b.shot = null; stirred = true }
  /** Lets go without shooting. */
  function drop(quiet) { if (!held) return; const b = held; held = null; power = -1; meter.hidden = true; if (quiet) return home(b); Object.assign(b, { vx: 0, vy: 0, vz: 0, asleep: false, still: 0, made: null, touched: false }) }
  const aim = () => { eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inv); camera.getWorldDirection(ahead).transformDirection(inv); const flat = Math.hypot(ahead.x, ahead.z) || 1; return { look: [ahead.x / flat, ahead.z / flat], tilt: Math.asin(THREE.MathUtils.clamp(ahead.y, -1, 1)) } }
  function release() {
    if (!held || power < 0) return
    const b = held, { look, tilt } = aim(), from = { x: eye.x + look[0] * .42, y: eye.y + .12, z: eye.z + look[1] * .42 }, at = facing(from, look, HOOPS)
    held = null; meter.hidden = true
    Object.assign(b, from, shoot(from, look, tilt, HOOPS, power, ease), { asleep: false, still: 0, made: null, touched: false, hit: 0, shot: at && { d: at.d, age: 0, told: false } })
    if (!at) misses++
    b.wx = -look[1] * -13; b.wz = look[0] * -13; b.wy = 0; power = -1 // Backspin.
  }

  // Sounds worked out here: a thump for the floor and a ring for the rim.
  function thud(b) {
    if (!sound || b.hit < .6) return
    const { ctx } = sound, now = ctx.currentTime, far = Math.hypot(b.x - eye.x, b.y - eye.y, b.z - eye.z), loud = Math.min(1, b.hit / 6) * .5 / (1 + far * .14), out = ctx.createGain(); out.connect(sound.to)
    const tone = (type, from, to, last, v) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(from, now); o.frequency.exponentialRampToValueAtTime(to, now + last); g.gain.setValueAtTime(v, now); g.gain.exponentialRampToValueAtTime(1e-4, now + last); o.connect(g); g.connect(out); o.start(now); o.stop(now + last) }
    out.gain.value = loud
    if (b.on === 'rim') { tone('triangle', 410, 400, .28, .35); tone('sine', 977, 960, .2, .22); tone('sine', 1630, 1600, .12, .12) }
    else if (b.on === 'glass') { tone('sine', 190, 120, .13, .9); tone('triangle', 640, 560, .06, .15) }
    else { tone('sine', 168, 74, .12, 1); tone('triangle', 420, 190, .035, .35) }
  }
  function scored(b) {
    swish(); streak++; const points = b.shot.d > 6.75 ? 3 : 2, how = b.touched ? 'In' : 'Swish'
    tell(`${how}. ${points} points${streak > 1 ? `. ${streak} in a row` : ''}`); b.shot.told = true; b.back = 1.1
  }

  return {
    root, balls, hoops, get held() { return !!held }, get power() { return power }, drop, interactions: mine,
    /** Shots missed so far, whether one is in the air, and how much easier to make it: 0 is the real game. */
    get misses() { return misses }, get flying() { return balls.some(b => b.shot && !b.shot.told) }, set ease(v) { ease = v },
    /** Hold to fill the meter, and let go to shoot. */
    charge() { if (held && power < 0) { power = 0; since = 0 } }, release, cancel() { power = -1 },
    listen(ctx) { if (!sound) { const to = ctx.createGain(); to.connect(ctx.destination); sound = { ctx, to } } },
    /** True if shadows need drawing again. */
    get stirred() { const s = stirred; stirred = false; return s },
    tick(t, dt) {
      const near = Math.hypot(player.x - f.cx, player.z - f.cz) < 150; root.visible = near; if (!near) { if (held) drop(true); mine.length = 0; return }
      camera.updateMatrixWorld(); const { look } = aim()
      mine.length = 0; if (!held) for (const b of balls) { b.call.at[0] = b.x; b.call.at[1] = b.y; b.call.at[2] = b.z; if (Math.hypot(b.vx, b.vy, b.vz) < 5) mine.push(b.call) }
      // A few balls are flying at most, so this stays cheap.
      const going = balls.filter(b => !b.asleep && b !== held); world.boxes = going.length ? boxes() : []
      left = Math.min(.06, left + dt)
      while (left >= TICK) { left -= TICK
        for (const b of going) { b.hit = 0; const had = b.made; step(b, TICK, world); if (b.hit) thud(b); if (!had && b.made && b.shot && !b.shot.told) scored(b) }
        if (Math.round(left / TICK) % 2 === 0) hoops.tick(TICK * 2, going) }
      for (const b of going) {
        stirred = true; if (b.shot) { b.shot.age += dt; if (!b.shot.told && b.shot.age > 2.6) { b.shot.told = true; streak = 0; misses++ } }
        // After it drops through, somebody seems to pass it back to you.
        if (b.back > 0 && (b.back -= dt) <= 0) { const dx = eye.x - b.x, dz = eye.z - b.z, d = Math.hypot(dx, dz); if (d > 1.5 && d < 14) { const v = Math.sqrt(1.1 * Math.max(.2, d - 1.1)) + .5; b.vx = dx / d * v; b.vz = dz / d * v } }
        // Walk into one and it rolls away from your feet.
        const kx = b.x - eye.x, kz = b.z - eye.z, kd = Math.hypot(kx, kz); if (kd < .34 && b.y < .5 && kd > .01) { b.vx += kx / kd * 4 * dt; b.vz += kz / kd * 4 * dt }
        const w = Math.hypot(b.wx, b.wy, b.wz); if (w > .01) b.mesh.quaternion.premultiply(turn.setFromAxisAngle(axis.set(b.wx / w, b.wy / w, b.wz / w), Math.min(1, w * dt)))
        if (Math.abs(b.x) > EDGE[0] || Math.abs(b.z) > EDGE[1]) home(b)
      }
      if (held) {
        const moved = Math.hypot(eye.x - last[0], eye.z - last[1]); sway += Math.min(.3, moved * 2.4)
        if (power >= 0) { since += dt; const k = since / FILL % 2; power = k > 1 ? 2 - k : k }
        lift += ((power >= 0 ? 1 : 0) - lift) * (1 - Math.exp(-dt * 11))
        // Carried low in front of you, and brought up to shoot.
        hand.set(.2 - .15 * lift, -.37 + .19 * lift + Math.sin(sway * 2) * .012, -.66 + .05 * lift).applyMatrix4(camera.matrixWorld).applyMatrix4(inv); held.x = hand.x; held.y = hand.y; held.z = hand.z; stirred = true
        held.mesh.quaternion.setFromRotationMatrix(camera.matrixWorld).multiply(turn.setFromAxisAngle(axis.set(.3, 1, .2).normalize(), .5))
        const at = facing(eye, look, HOOPS), w = at ? room(at.d) + ease : 0; meter.hidden = power < 0
        if (power >= 0) { meter.style.setProperty('--now', power.toFixed(3)); meter.style.setProperty('--from', (PERFECT - w).toFixed(3)); meter.style.setProperty('--wide', (w * 2).toFixed(3)); meter.classList.toggle('open', !at) }
        if (Math.abs(eye.x) > EDGE[0] + 2 || Math.abs(eye.z) > EDGE[1] + 2) { drop(true); tell('The ball went back to the rack.') }
      }
      last = [eye.x, eye.z]; hoops.draw()
      for (const b of balls) { b.mesh.position.set(b.x, b.y, b.z); const g = floor(b.x, b.z), up = b.y - BALL.r - g, k = b === held || up < -.02 || (b.asleep && up > .02) ? 0 : Math.max(0, 1 - up / 2.2); b.dark.visible = k > .02; b.dark.position.set(b.x, g + .012, b.z); b.dark.scale.setScalar(.3 + up * .18); b.dark.material.opacity = k }
    },
  }
}
