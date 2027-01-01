import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { BALL, facing, makeBall, PERFECT, RIM, room, shoot, step } from '../src/ball.js'
import { BOARD, HOOPS } from '../src/hoop.js'

const world = { hoops: HOOPS, boxes: HOOPS.map(h => ({ at: [h.x, BOARD.y, h.board], half: [BOARD.w / 2, BOARD.h / 2, BOARD.d / 2], glass: true })), floor: () => .1 }
/** Shoots from (x, z), looking `off` radians to one side of the far hoop. */
const play = (x, z, power = PERFECT, off = 0, eye = 1.75) => {
  const h = HOOPS[0], b = makeBall(x, eye, z), a = Math.atan2(h.z - z, h.x - x) + off; Object.assign(b, shoot(b, [Math.cos(a), Math.sin(a)], 0, HOOPS, power))
  for (let i = 0; i < 240 * 6 && !b.asleep; i++) step(b, 1 / 240, world); return b
}
const spots = []; for (let r = 1.2; r <= 9; r += .6) for (let k = -75; k <= 75; k += 15) spots.push([HOOPS[0].x + Math.sin(k * Math.PI / 180) * r, HOOPS[0].z + Math.cos(k * Math.PI / 180) * r, r])

test('let go in the green and it goes in, from anywhere in front of the hoop', () => { for (const [x, z] of spots) assert(play(x, z).made, `missed from ${x.toFixed(1)}, ${z.toFixed(1)}`) })
test('the whole green part counts, not only its middle', () => { for (const [x, z, r] of spots) for (const s of [-1, 1]) assert(play(x, z, PERFECT + s * room(r) * .98).made) })
test('well short or well long misses', () => { const far = spots.filter(q => q[2] > 3); for (const p of [.15, .3, 1]) { const n = far.filter(([x, z]) => play(x, z, p).made).length; assert(n / far.length < .15, `${n} of ${far.length} went in at ${p}`) } })
test('looking well away from the hoop misses, and a little to one side is forgiven', () => { assert(play(9, -6, PERFECT, .05).made); assert(!play(9, -6, PERFECT, .2).made); assert(!play(9, -6, PERFECT, -.2).made) })
test('it is harder from further out', () => { assert(room(2) > room(6) && room(6) > room(12)) })
test('with no hoop ahead, the ball goes where you look', () => { const v = shoot({ x: 9, y: 1.7, z: 0 }, [1, 0], 0, HOOPS, .5); assert(v.vx > 2 && Math.abs(v.vz) < 1e-9 && v.vy > 0); assert.equal(facing({ x: 9, z: 0 }, [1, 0], HOOPS), null) })
test('a dropped ball bounces to about its real height, then comes to rest on the floor', () => {
  const b = makeBall(5, 1.8 + .1 + BALL.r, 0); let low = false, top = 0
  for (let i = 0; i < 240 * 20 && !b.asleep; i++) { const v = b.vy; step(b, 1 / 240, world); if (v < 0 && b.vy > 0) { if (low) break; low = true } if (low) top = Math.max(top, b.y - .1 - BALL.r) }
  assert(top > .9 && top < 1.3, `bounced ${top}`); for (let i = 0; i < 240 * 30 && !b.asleep; i++) step(b, 1 / 240, world); assert(b.asleep); assert(Math.abs(b.y - .1 - BALL.r) < .01)
})
test('the ball cannot pass through the backboard or the rim', () => {
  const h = HOOPS[0], b = makeBall(h.x, BOARD.y, h.z + 2); b.vz = Math.sign(h.board) * 14; for (let i = 0; i < 90; i++) { step(b, 1 / 240, world); assert(Math.abs(b.z) < Math.abs(h.board)) }
  const c = makeBall(h.x + RIM.r, h.y + 1, h.z); for (let i = 0; i < 150; i++) step(c, 1 / 240, world); assert(c.touched)
})
test('the court has no stray number on it, and its hoops come from the game', () => { const p = JSON.parse(readFileSync(new URL('../parcels/980/parcel.json', import.meta.url))); assert(!p.signs.some(s => s.text === '21')); assert(!p.parts.some(q => q.shape === 'torus' || q.shape === 'sphere')) })
