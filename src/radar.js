// The round map in the corner. It turns with you, so up is always the way you're facing.
import { LOT } from './layout.js'

const FOOT = 105, RIDE = 210, C = { night: '#0c0e24', lot: '#2a3066', pick: '#3b4390', park: '#1d4a3a', path: '#8b86ad', lake: '#3672a8', build: '#ff9a26' }

/** Where something sits on a round map `r` across the middle, and whether it had to be held at the edge. Pure, so it can be tested. */
export function plot(dx, dz, yaw, reach, r) {
  const c = Math.cos(yaw), s = Math.sin(yaw), x = (dx * c - dz * s) / reach * r, y = (dx * s + dz * c) / reach * r, d = Math.hypot(x, y)
  return d <= r ? { x, y, far: false } : { x: x / d * r, y: y / d * r, far: true }
}

/** Draws the whole district once. After that each frame only turns the picture. */
function paint({ squares, park, pocket, canPick, built, garden, width, height }) {
  const c = Object.assign(document.createElement('canvas'), { width: width * LOT, height: height * LOT }), g = c.getContext('2d'); g.fillStyle = C.night; g.fillRect(0, 0, c.width, c.height)
  const fill = (color, test, gap) => { g.fillStyle = color; g.beginPath(); squares.forEach((q, i) => { if (test(i)) g.rect(q.x * LOT + gap, q.y * LOT + gap, q.s * LOT - gap * 2, q.s * LOT - gap * 2) }); g.fill() }
  const green = i => park.has(i) || pocket.has(i); fill(C.lot, i => !green(i) && !canPick.has(i), 2.4); fill(C.pick, i => !green(i) && canPick.has(i), 2.4); fill(C.park, green, 0)
  g.strokeStyle = C.path; g.lineCap = g.lineJoin = 'round'; const line = pts => { g.beginPath(); pts.forEach(([x, z], i) => i ? g.lineTo(x, z) : g.moveTo(x, z)) }
  for (const p of garden.paths) { g.lineWidth = p.w * 1.7; line(p.pts); g.stroke() }
  g.fillStyle = C.lake; line(garden.lake); g.fill(); g.fillStyle = C.park; g.beginPath(); g.arc(...garden.island, 0, 7); g.fill()
  fill(C.build, i => built.has(i), 3); return c
}

export function makeRadar(canvas, map) {
  const g = canvas.getContext('2d'); let base, reach = FOOT, next = 0, px = 0
  return {
    /** `marks` are { x, z, color } to point at, even from far away. One that's `drawn` is on the map already, so it only shows at the edge. */
    tick(t, dt, player, riding, marks) {
      reach += ((riding ? RIDE : FOOT) - reach) * (1 - Math.exp(-dt * 2.5)); if (t < next || !canvas.clientWidth) return; next = t + .045
      base ??= paint(map); const want = Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio)); if (px !== want) canvas.width = canvas.height = px = want
      const m = px / 2, k = m / reach, u = px / canvas.clientWidth; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = C.night; g.fillRect(0, 0, px, px)
      g.translate(m, m); g.rotate(player.yaw); g.scale(k, k); g.drawImage(base, -player.x, -player.z); g.setTransform(1, 0, 0, 1, m, m)
      for (const { x, z, color, drawn } of marks) { const p = plot(x - player.x, z - player.z, player.yaw, reach, m - 8 * u); if (drawn && !p.far) continue; g.globalAlpha = p.far ? .75 : 1; g.fillStyle = color; g.beginPath(); g.arc(p.x, p.y, (p.far ? 3 : 4.2) * u, 0, 7); g.fill(); g.strokeStyle = '#0c0e24'; g.lineWidth = 1.4 * u; g.stroke() }
      g.globalAlpha = 1; const n = plot(0, -1e5, player.yaw, reach, m - 9 * u); g.fillStyle = '#0c0e24'; g.beginPath(); g.arc(n.x, n.y, 7.5 * u, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = `700 ${10 * u}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', n.x, n.y + .5 * u)
      // You, in the middle.
      g.beginPath(); g.moveTo(0, -8 * u); g.lineTo(6 * u, 7 * u); g.lineTo(0, 3.6 * u); g.lineTo(-6 * u, 7 * u); g.closePath(); g.fillStyle = '#fff'; g.strokeStyle = '#0c0e24'; g.lineWidth = 2.4 * u; g.lineJoin = 'round'; g.stroke(); g.fill()
    },
  }
}
