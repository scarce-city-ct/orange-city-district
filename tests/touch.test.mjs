import { test } from 'node:test'
import assert from 'node:assert/strict'
import { stick, STICK, swipe } from '../src/touch.js'

test('the stick follows the thumb and never goes past its ring', () => {
  assert.deepEqual([stick(0, 0).x, stick(0, 0).y], [0, 0]); assert(Math.abs(stick(23, 0).x - .5) < 1e-9)
  for (const [a, b] of [[300, 0], [0, -300], [-90, 90]]) { const s = stick(a, b); assert(Math.abs(Math.hypot(s.x, s.y) - 1) < 1e-9) }
})
test('everything inside the ring is a walk, so you never run by accident', () => { for (const d of [5, 20, STICK.reach, STICK.reach * 1.5]) assert.equal(stick(0, -d).run, 0, `${d} px`) })
test('past the ring, speed builds little by little, and only forwards', () => {
  const r = [1.6, 1.9, 2.2, 2.6, 4].map(k => stick(0, -STICK.reach * k).run); assert.equal(r[0], 0); assert(r[1] > 0 && r[1] < r[2] && r[2] < 1); assert(Math.abs(r[3] - 1) < 1e-9); assert.equal(r[4], 1)
  assert.equal(stick(0, 200).run, 0); assert.equal(stick(200, 0).run, 0); assert.equal(stick(120, -120).run, 0)
})
test('keeping going takes a long push, straight ahead', () => { assert.equal(stick(0, -STICK.reach * 2.6).lock, false); assert.equal(stick(10, -STICK.reach * 3).lock, true); assert.equal(stick(120, -140).lock, false); assert.equal(stick(0, 200).lock, false); assert(STICK.hold >= 300) })
test('swiping right looks right, and swiping up looks up', () => { assert(swipe(10, 0, 16, 1.7).yaw < 0); assert(swipe(-10, 0, 16, 1.7).yaw > 0); assert(swipe(0, -10, 16, 1.7).pitch > 0) })
test('quick swipes turn further, and upright phones turn less', () => { assert(Math.abs(swipe(40, 0, 8, 1.7).yaw) > Math.abs(swipe(40, 0, 80, 1.7).yaw)); assert(Math.abs(swipe(40, 0, 16, .46).yaw) < Math.abs(swipe(40, 0, 16, 1.7).yaw)) })
