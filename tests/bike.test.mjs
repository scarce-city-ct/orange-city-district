import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
const pen = new Proxy({}, { get: (_, k) => k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}, set: () => true })
globalThis.document ??= { createElement: () => ({ getContext: () => pen }) }
const { BIKE, makeBike } = await import('../src/bike.js')

const put = (o = {}) => { const player = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, fall: 0 }, bike = makeBike(new THREE.Scene(), { player, hits: () => false, floor: () => 0, ...o(player) }); return { player, bike, run(s, go, turn = 0, rise = false, dt = 1 / 60) { for (let t = 0; t < s && bike.on; t += dt) bike.drive(dt, go, turn, rise) } } }

test('the bike gets up to speed, goes where it points and stops', () => {
  const { player, bike, run } = put(() => ({})); assert.ok(bike.start()); run(6, 1)
  assert.ok(bike.speed > BIKE.top * .97 && bike.speed <= BIKE.top + .01); assert.ok(player.z < -100 && Math.abs(player.x) < .01)
  run(5, 0); assert.ok(bike.speed < .1)
})
test('a thin wall stops it at full speed, even at 20 frames a second', () => {
  const { player, bike, run } = put(() => ({ hits: (x, y, z) => Math.abs(z + 100) < BIKE.radius + .1 })); bike.start(); run(12, 1, 0, false, 1 / 20)
  assert.ok(player.z > -100)
})
test('it clears the tallest build, stays under its ceiling and lands before you step off', () => {
  const { player, bike, run } = put(() => ({})); bike.start(); run(12, 0, 0, true)
  assert.ok(player.y > 41 && player.y <= BIKE.ceiling); bike.leave(); assert.ok(bike.on && bike.landing); run(10, 0); assert.ok(!bike.on && player.y < .1)
})
test('it lands on a roof and stays out of ceilings', () => {
  const roof = put(p => ({ floor: y => y > 9.5 ? 10 : 0 })); roof.bike.start(); roof.run(4, 0, 0, true); roof.run(10, 0); assert.equal(roof.player.y, 10)
  const low = put(() => ({ hits: (x, y) => y > 3 })); low.bike.start(); low.run(5, 0, 0, true); assert.ok(low.player.y <= 3)
})
test("it won't start where there is no room", () => { const { bike } = put(() => ({ hits: () => true })); assert.equal(bike.start(), false); assert.equal(bike.on, false) })
test('its nose stops at a wall too, and turned into one it backs away', () => {
  const wall = (x, y, z, r = BIKE.radius) => z - r < -20, { player, bike, run } = put(() => ({ hits: wall })); bike.start(); run(8, 1)
  assert.ok(player.z - BIKE.nose - .5 > -20.05, `the nose is at ${player.z - BIKE.nose - .5}`)
  const side = put(() => ({ hits: wall })); side.player.z = -18.9; side.player.yaw = Math.PI / 2; side.bike.start(); side.run(1, 0); assert.ok(Math.abs(side.player.z + 18.9) < .01); side.player.yaw = 0; side.run(1.5, 0); assert.ok(side.player.z > -18.1, `${side.player.z}`)
})
test('it can hover in place', () => { const { player, bike } = put(() => ({})); bike.start(); player.y = 9; for (let i = 0; i < 120; i++) bike.drive(1 / 60, 0, 0, false, true); assert.ok(Math.abs(player.y - 9) < .05) })
