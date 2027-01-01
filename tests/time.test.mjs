import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { timeOf, TIMES } from '../src/sky.js'
import { easier } from '../src/picture.js'

test('there are three times of day, and the city opens in the morning', () => {
  assert.deepEqual(Object.keys(TIMES), ['morning', 'dusk', 'night'])
  for (const t of Object.keys(TIMES)) assert.equal(timeOf(t), t)
  for (const t of [null, undefined, '', 'noon', 'Night', 'constructor', '__proto__']) assert.equal(timeOf(t), 'morning')
})
test('every time of day sets everything, so nothing is left over from the last one', () => {
  const shape = v => Array.isArray(v) ? v.map(shape) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shape(x)])) : typeof v
  for (const [name, T] of Object.entries(TIMES)) {
    assert.deepEqual(shape(T), shape(TIMES.morning), name)
    assert(T.at[1] > .1, `${name}: the light must stand above the ground`)
    assert(T.fog[0] < T.fog[1] && T.exposure.every(v => v > 0) && T.beam[1] > 0 && T.fill[2] > 0, name)
    for (const c of [T.beam[0], T.fill[0], T.fill[1], ...['haze', 'mid', 'high', 'glow', 'floor'].map(k => T.sky[k])]) assert.match(c, /^#[0-9a-f]{6}$/, name)
  }
})
test('it gets darker and hazier through the day, and lights glow more', () => {
  const [a, b, c] = Object.values(TIMES)
  for (const f of [T => T.beam[1], T => T.fill[2], T => T.air, T => T.fog[1]]) assert(f(a) > f(b) && f(b) > f(c))
  assert(a.bloom[2] > b.bloom[2] && b.bloom[2] > c.bloom[2])
})
test('a slow device gives up extras before sharpness', () => {
  const steps = []; let s = { level: 'high', scale: 1, contact: true }
  for (let n = easier(s); JSON.stringify(n) !== JSON.stringify(s); n = easier(s)) { steps.push(n); s = n; assert(steps.length < 20) }
  assert.deepEqual(steps[0], { level: 'mid', scale: 1, contact: true })
  assert.deepEqual(steps[1], { level: 'mid', scale: 1, contact: false })
  assert(steps.slice(2).every(n => n.scale < 1)); assert.equal(s.level, 'low'); assert(s.scale >= .35)
})
test('the README names every time of day', () => { const t = readFileSync(new URL('../README.md', import.meta.url), 'utf8'); for (const k of Object.keys(TIMES)) assert(t.includes(`?time=${k}`), k) })
