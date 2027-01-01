import { test } from 'node:test'
import assert from 'node:assert/strict'
import { stick, STICK, swipe } from '../src/touch.js'

test('the stick follows the thumb and never goes past its ring', () => {
  assert.deepEqual([stick(0, 0).x, stick(0, 0).y], [0, 0]); assert(Math.abs(stick(23, 0).x - .5) < 1e-9)
  for (const [a, b] of [[300, 0], [0, -300], [-90, 90]]) { const s = stick(a, b); assert(Math.abs(Math.hypot(s.x, s.y) - 1) < 1e-9) }
})
test('a gentle push walks, a full push forward runs, and pulling back never does', () => { assert.equal(stick(0, -20).run, false); assert.equal(stick(0, -STICK.reach).run, true); assert.equal(stick(0, STICK.reach).run, false); assert.equal(stick(STICK.reach, 0).run, false) })
test('pushing well past the ring, straight ahead, keeps you going', () => { assert.equal(stick(0, -50).lock, false); assert.equal(stick(10, -70).lock, true); assert.equal(stick(60, -70).lock, false); assert.equal(stick(0, 90).lock, false) })
test('swiping right looks right, and swiping up looks up', () => { assert(swipe(10, 0, 16, 1.7).yaw < 0); assert(swipe(-10, 0, 16, 1.7).yaw > 0); assert(swipe(0, -10, 16, 1.7).pitch > 0) })
test('quick swipes turn further, and upright phones turn less', () => { assert(Math.abs(swipe(40, 0, 8, 1.7).yaw) > Math.abs(swipe(40, 0, 80, 1.7).yaw)); assert(Math.abs(swipe(40, 0, 16, .46).yaw) < Math.abs(swipe(40, 0, 16, 1.7).yaw)) })
