// How a basketball flies, bounces and drops through a hoop. Only numbers in here, so it can be tested without drawing anything.
// Metres and seconds, real sizes: a size 7 ball and a rim 3.05 m up.
export const BALL = { r: .12, g: 9.81 }, RIM = { r: .2286, tube: .009, y: 3.05 }, NET = .42
/** Where on the meter a shot is right, and how far from there still counts. Further out it's harder. */
export const PERFECT = .72, room = d => Math.min(.1, Math.max(.04, .112 - .0055 * d))
const AIMED = .45, FAR = 17, FORGIVE = .065 // radians, metres, radians

export const makeBall = (x, y, z) => ({ x, y, z, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, still: 0, asleep: false, touched: false, made: null, hit: 0, on: '' })

/** The hoop you're facing, if there is one: how far it is, and how far off you're looking. `look` is [x, z], one metre long. */
export function facing(from, look, hoops) {
  let best = null
  for (const hoop of hoops) {
    const dx = hoop.x - from.x, dz = hoop.z - from.z, d = Math.hypot(dx, dz); if (d > FAR || d < .05) continue
    const off = Math.atan2(look[0] * dz - look[1] * dx, look[0] * dx + look[1] * dz)
    if (Math.abs(off) < AIMED && (!best || Math.abs(off) < Math.abs(best.off))) best = { hoop, d, off }
  }
  return best
}

/** The speed a ball leaves your hands with. `power` is 0 to 1, from the meter. `ease` widens the green part, and how far off you may look, for a first try. */
export function shoot(from, look, tilt, hoops, power, ease = 0) {
  const at = facing(from, look, hoops)
  if (!at) { const v = 3.5 + 8 * power, up = Math.min(1.35, Math.max(-.9, tilt + .3)); return { vx: look[0] * Math.cos(up) * v, vy: Math.sin(up) * v, vz: look[1] * Math.cos(up) * v } }
  const d = Math.max(.35, at.d), h = at.hoop.y - from.y, up = Math.min(1.4, Math.PI / 4 + Math.atan2(h, d) / 2 + .13)
  const right = Math.sqrt(BALL.g * d * d / (2 * Math.cos(up) ** 2 * (d * Math.tan(up) - h)))
  const miss = power - PERFECT, past = Math.sign(miss) * Math.max(0, Math.abs(miss) - room(d) - ease), v = right * (1 + past * .5)
  // Looking a little to one side is forgiven. More than that, and the ball goes where you look.
  const wide = -Math.sign(at.off) * Math.max(0, Math.abs(at.off) - FORGIVE - ease * 2), a = Math.atan2(at.hoop.z - from.z, at.hoop.x - from.x) + wide
  return { vx: Math.cos(a) * Math.cos(up) * v, vy: Math.sin(up) * v, vz: Math.sin(a) * Math.cos(up) * v }
}

/** Bounces off something whose surface points along (nx, ny, nz), `deep` metres in. */
function bounce(b, nx, ny, nz, deep, spring, grip, on) {
  b.x += nx * deep; b.y += ny * deep; b.z += nz * deep
  const into = b.vx * nx + b.vy * ny + b.vz * nz; if (into >= 0) return
  const keep = -into < .35 ? 0 : spring, tx = b.vx - into * nx, ty = b.vy - into * ny, tz = b.vz - into * nz
  if (-into > .5) { b.hit = Math.max(b.hit, -into); b.on = on }
  b.vx = tx * grip - into * keep * nx; b.vy = ty * grip - into * keep * ny; b.vz = tz * grip - into * keep * nz
  // It takes on the spin of rolling along whatever it touched.
  const s = .6 / BALL.r; b.wx += ((ny * b.vz - nz * b.vy) * s / .6 - b.wx) * .6; b.wy += ((nz * b.vx - nx * b.vz) * s / .6 - b.wy) * .6; b.wz += ((nx * b.vy - ny * b.vx) * s / .6 - b.wz) * .6
}

/** One small step. `floor(x, z)` is the ground's height, and `boxes` are { at, half, on }. */
export function step(b, dt, { hoops, boxes, floor }) {
  if (b.asleep) return
  const was = b.y; b.vy -= BALL.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt
  for (const h of hoops) {
    const dx = b.x - h.x, dz = b.z - h.z, flat = Math.hypot(dx, dz)
    if (flat > RIM.r + .3 || b.y < h.y - NET - .2 || b.y > h.y + .3) continue
    // The rim is a ring: the nearest point on it is straight out from the middle.
    const k = flat > 1e-6 ? RIM.r / flat : 0, ex = dx - dx * k, ez = dz - dz * k, ey = b.y - h.y, gap = Math.hypot(ex, ey, ez), reach = BALL.r + RIM.tube
    if (k && gap < reach && gap > 1e-6) { bounce(b, ex / gap, ey / gap, ez / gap, reach - gap, .52, .97, 'rim'); b.touched = true }
    if (was > h.y && b.y <= h.y && flat < RIM.r) b.made = h
    // The net slows it and brings it in to the middle.
    if (flat < RIM.r && b.y < h.y && b.y > h.y - NET && b.vy < 0) { const s = Math.exp(-dt * 11); b.vx *= s; b.vz *= s; if (b.vy < -2.4) b.vy += (-2.4 - b.vy) * (1 - Math.exp(-dt * 9)) }
  }
  for (const s of boxes) {
    if (s.on === false) continue
    const px = Math.max(-s.half[0], Math.min(s.half[0], b.x - s.at[0])), py = Math.max(-s.half[1], Math.min(s.half[1], b.y - s.at[1])), pz = Math.max(-s.half[2], Math.min(s.half[2], b.z - s.at[2]))
    const dx = b.x - s.at[0] - px, dy = b.y - s.at[1] - py, dz = b.z - s.at[2] - pz, gap = Math.hypot(dx, dy, dz)
    if (gap >= BALL.r) continue
    if (gap > 1e-6) { bounce(b, dx / gap, dy / gap, dz / gap, BALL.r - gap, s.glass ? .68 : .55, .97, s.glass ? 'glass' : 'hard'); if (s.glass) b.touched = true }
    else { // Its middle got inside. Out by the nearest side.
      const out = [0, 1, 2].map(i => s.half[i] - Math.abs([px, py, pz][i])), i = out.indexOf(Math.min(...out)), n = [0, 0, 0]; n[i] = Math.sign([px, py, pz][i]) || 1; bounce(b, ...n, out[i] + BALL.r, .4, .9, 'hard')
    }
  }
  const low = floor(b.x, b.z) + BALL.r
  if (b.y <= low) {
    const fell = b.vy; bounce(b, 0, 1, 0, low - b.y, .76, .985, 'floor')
    if (fell > -.5) { const v = Math.hypot(b.vx, b.vz), slow = Math.max(0, v - .55 * dt) / (v || 1); b.vx *= slow; b.vz *= slow }
  }
  b.still = Math.hypot(b.vx, b.vy, b.vz) < .09 ? b.still + dt : 0
  if (b.still > .35) { b.asleep = true; b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0 }
}
