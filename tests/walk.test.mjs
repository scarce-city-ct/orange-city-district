import test from 'node:test'
import assert from 'node:assert/strict'
import { advance } from '../src/walk.js'

// Fourteen steps, 40 cm high and 30 cm deep: the steepest stairs that AGENTS.md's rules lead people to build.
const steps = Array.from({ length: 14 }, (_, i) => ({ near: -i * .3, far: -i * .3 - .34, top: .4 * (i + 1) })), R = .35, STEP = .55
function climb(metres) {
  const p = { x: 0, y: 0, z: 2, fall: 0 }
  const blocked = (x, z) => steps.some(s => z < s.near + R && z > s.far - R && s.top > p.y + STEP), floor = () => Math.max(0, ...steps.filter(s => p.z < s.near + R * .6 && p.z > s.far - R * .6 && s.top <= p.y + STEP + .01).map(s => s.top))
  for (let gone = 0; gone < 5.9; gone += metres) advance(p, 0, -metres, blocked, floor)
  return p.y
}
test('you can climb steep steps at any speed and on any device', () => { for (const [what, metres] of [['walking, 60 frames', .075], ['running, 60 frames', .183], ['walking, 20 frames', .225], ['running, 20 frames', .55]]) assert(climb(metres) > 5.5, `${what}: got to ${climb(metres).toFixed(1)} m`) })
test('a wall still stops you', () => { const p = { x: 0, y: 0, z: 2, fall: 0 }; for (let i = 0; i < 20; i++) advance(p, 0, -.55, (x, z) => z < .35, () => 0); assert(p.z >= .35 && p.z < .42) })
test('in the air you keep your height', () => { const p = { x: 0, y: 1, z: 0, fall: 3 }; advance(p, .5, 0, () => false, () => 2); assert.equal(p.y, 1); assert(Math.abs(p.x - .5) < 1e-9) })
