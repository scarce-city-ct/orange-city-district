import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { plot } from '../src/radar.js'
const close = (p, x, y) => assert(Math.abs(p.x - x) < 1e-6 && Math.abs(p.y - y) < 1e-6, JSON.stringify(p))
test('what is ahead of you is at the top, whichever way you face', () => {
  for (const yaw of [0, .7, 2, -1.4]) close(plot(-Math.sin(yaw) * 50, -Math.cos(yaw) * 50, yaw, 100, 60), 0, -30)
  close(plot(Math.cos(.7) * 50, -Math.sin(.7) * 50, .7, 100, 60), 30, 0) // And what is on your right is on the right.
})
test('far places stay at the edge, in the right direction', () => { const p = plot(0, -900, 0, 100, 60); close(p, 0, -60); assert(p.far) })
test('the radar never gives away a BlockFrog', () => { assert.doesNotMatch(readFileSync(new URL('../src/radar.js', import.meta.url), 'utf8').replace(/never.*frog.*/i, ''), /frog/i); const at = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8').match(/const MARKS = .*/)[0]; assert.doesNotMatch(at, /frog|pond|hidden/) })
