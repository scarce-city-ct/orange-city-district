import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { BASE, basket, due, ease, LANDING, step, words } from '../src/welcome.js'
import { BIKE } from '../src/bike.js'
import { makeBall, PERFECT, room, shoot, step as fly } from '../src/ball.js'
import { HOOPS } from '../src/hoop.js'

const p = JSON.parse(readFileSync(new URL('../parcels/980/parcel.json', import.meta.url)))
test('the welcome goes ball, basket, bike, shoe, claim', () => {
  assert.deepEqual([{ up: 0 }, { holding: true, up: 0 }, { scored: true, up: 0 }, { scored: true, on: true, up: 0 }, { scored: true, on: true, up: BASE, close: true }].map(step), [0, 1, 2, 3, 4])
  assert.equal(step({ on: true, up: BASE }), 0, 'nothing on the shoe before a basket'); assert.equal(step({ scored: true, on: false, up: BASE }), 3)
  for (const n of [0, 1, 2, 3, 4]) for (const on of [true, false]) for (const misses of [0, 2]) { const s = words(n, { touch: true, on, misses }); assert.ok(s && s.length < 100 && !/\bPress\b|\bSpace\b|\bE\b|—/.test(s), s) }
})
test('it is shown once, and not to anyone who has found its Squatter', () => {
  const store = v => ({ getItem: () => v }); assert.equal(due({ found: false }, store(null)), true); assert.equal(due({ found: false }, store('done')), false); assert.equal(due({ found: true }, store(null)), false); assert.equal(due({ found: true, again: true }, store('done')), true)
  const shut = { getItem() { throw Error() }, setItem() { throw Error() } }; assert.equal(due({ found: false }, shut), true); assert.equal(basket.made(shut), false); basket.keep(shut)
  const kept = {}, real = { getItem: k => kept[k] ?? null, setItem(k, v) { kept[k] = v } }; assert.equal(basket.made(real), false); basket.keep(real); assert.equal(basket.made(real), true)
})
test('a first basket is easier, and easier again after each miss', () => {
  assert.ok(ease(1) > ease(0) && ease(50) === ease(9)); const h = HOOPS[0], goes = (power, e) => { const b = makeBall(9, 1.75, h.z + 8); Object.assign(b, shoot(b, [0, -1], 0, HOOPS, power, e)); for (let i = 0; i < 1500 && !b.asleep; i++) fly(b, 1 / 240, { hoops: HOOPS, boxes: [], floor: () => .1 }); return !!b.made }
  const late = PERFECT + room(8) + .1; assert.equal(goes(late, 0), false); assert.equal(goes(late, ease(3)), true)
})
test('there is room to land, and its Squatter is in reach from there', () => {
  const [x, y, z] = LANDING, clear = p.solids.filter(s => Math.abs(x - s.at[0]) < s.size[0] / 2 + BIKE.radius && Math.abs(z - s.at[2]) < s.size[2] / 2 + BIKE.radius && s.at[1] - s.size[1] / 2 < y + BIKE.tall && s.at[1] + s.size[1] / 2 > y)
  assert.deepEqual(clear, []); const q = p.squatter.at; assert.ok(Math.hypot(x - q[0], y + 1 - q[1], z - q[2]) < 2.4)
})
test('the statue is solid from its shoes to its head', () => {
  const inside = (x, y, z) => p.solids.some(s => [x, y, z].every((v, i) => Math.abs(v - s.at[i]) < s.size[i] / 2))
  for (const at of [[-15, 4, 1.8], [-15, 4, -1.8], [-15.6, 14, 0], [-15.4, 19.5, 0], [-11, 3.2, 0]]) assert.ok(inside(...at), at.join())
})
