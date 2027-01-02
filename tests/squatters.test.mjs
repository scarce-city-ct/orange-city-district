import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { COLORS, squatter, squatterSvg, TALL, WIDE } from '../src/squatter-art.js'
import { finds, line, makeBody, SAMPLE, spotOf } from '../src/squatters.js'
import { checkParcel } from '../src/parcel.js'
import { expandSides, openParcels, pack } from '../src/layout.js'

const { parcels: placed, waiting } = JSON.parse(readFileSync(new URL('../district/squatters.json', import.meta.url)))
const some = n => Array.from({ length: n }, (_, i) => Array.from({ length: 32 }, (_, k) => ((i * 7919 + k * 104729 + i * i * 31 + (i >> 3) * k) % 256).toString(16).padStart(2, '0')).join(''))

test('the same transaction always gives the same Squatter, and different ones differ', () => {
  assert.deepEqual(squatter(SAMPLE), squatter(SAMPLE)); assert.throws(() => squatter('nope'))
  // These three are fixed for good: once Squatters are on Bitcoin, a change here would change what people own.
  const sum = tx => squatter(tx).reduce((n, q) => (n * 31 + q.x * 7 + q.y * 13 + q.size * 17 + Object.keys(COLORS).indexOf(q.color)) >>> 0, 7)
  assert.deepEqual(['249af4da5a92683e5c8547218e906942b12769430fde6d42e15c3b018db781fb', placed[980].tx, 'ab'.repeat(32)].map(sum), [803760205,653395178,341041998])
  assert.ok(new Set(some(300).map(t => JSON.stringify(squatter(t)))).size > 290)
})
test('every Squatter is mirrored, has two eyes and two feet, stays in its frame and has no overlapping squares', () => {
  for (const tx of some(300)) {
    const q = squatter(tx), full = new Set(), key = s => [s.x, s.y, s.size, s.color].join(), all = new Set(q.map(key))
    assert.equal(q.filter(s => s.eye).length, 2); assert.equal(q.filter(s => s.y === TALL - 1).length, 2)
    for (const s of q) { assert.ok(s.x >= 0 && s.x + s.size <= WIDE && s.y + s.size <= TALL, JSON.stringify(s)); assert.ok(all.has(key({ ...s, x: WIDE - s.x - s.size })))
      for (let y = s.y; y < s.y + s.size; y++) for (let x = s.x; x < s.x + s.size; x++) { assert.ok(!full.has(`${x},${y}`)); full.add(`${x},${y}`) } }
  }
  assert.match(squatterSvg(SAMPLE), /^<svg/); assert.doesNotMatch(squatterSvg(SAMPLE, { dark: true }), /ff8c1a/)
})
test('a builder can say yes, no or exactly where, and silence means no', () => {
  const at = { at: [1, 1.4, 2], turn: 90 }
  assert.equal(spotOf({}, at), undefined); assert.equal(spotOf({ squatter: 'no' }, at), undefined); assert.equal(spotOf({ squatter: 'yes' }, { tx: SAMPLE }), undefined)
  assert.deepEqual(spotOf({ squatter: 'yes' }, at), at); assert.deepEqual(spotOf({ squatter: { at: [3, 1, 0] } }, at), { at: [3, 1, 0], turn: 0 })
  const base = { version: 1, parcel: 'open', name: 'A', about: 'B', builder: 'c', ground: '#aabbcc', parts: [{ shape: 'box', at: [0, 1, 0], size: [1, 1, 1], color: '#aabbcc' }] }, say = squatter => checkParcel({ ...base, squatter }, 'open', 58, []).join()
  for (const ok of [undefined, 'yes', 'no', at]) assert.equal(say(ok), '')
  assert.match(say('maybe'), /must be "yes", "no"/); assert.match(say({ turn: 3 }), /needs "at"/); assert.match(say({ at: [0, 1, 0], turn: 'x' }), /number of degrees/); assert.match(say({ at: [0, 1, 0], link: 'x' }), /not a setting/)
  assert.match(say({ at: [28.9, 1, 0] }), /leaves the/); assert.equal(say({ at: [28.9, 1, 0], turn: 90 }), ''); assert.match(say({ at: [0, .1, 0] }), /between the ground/)
})
test('finds are kept in the browser, once each, and bad or old data is ignored', () => {
  const kept = {}, store = { getItem: k => kept[k] ?? null, setItem(k, v) { kept[k] = v } }, a = finds([5, 9], store)
  assert.equal(a.add(5), true); assert.equal(a.add(5), false); assert.equal(a.add(77), false); assert.deepEqual([...finds([5, 9], store).found], [5]); assert.deepEqual([...finds([9], store).found], [])
  kept['orange-city-squatters'] = '{'; assert.equal(finds([5], store).found.size, 0)
  const shut = { getItem() { throw Error() }, setItem() { throw Error() } }; assert.equal(finds([5], shut).add(5), true)
})
test('the welcome Squatter at The Flyer has no limit', () => assert.equal(placed[980].editions, 'open'))
test('the list of Squatters matches the builds', () => {
  const dir = new URL('../parcels/', import.meta.url), has = readdirSync(dir).filter(n => /^\d+$/.test(n)).filter(n => { const q = JSON.parse(readFileSync(new URL(`${n}/parcel.json`, dir))).squatter; return q !== undefined && q !== 'no' })
  assert.deepEqual(Object.keys(placed).sort(), has.sort(), 'each parcel with a Squatter needs its transaction in district/squatters.json')
  for (const n of has) { assert.match(placed[n].tx, /^[0-9a-f]{64}$/); assert.ok(placed[n].editions === 'open' || Number.isInteger(placed[n].editions) && placed[n].editions > 0, `parcel ${n} needs its editions`); assert.ok(spotOf(JSON.parse(readFileSync(new URL(`${n}/parcel.json`, dir))), placed[n]), `parcel ${n} has no spot`); assert.ok(line(placed[n].tx)) }
})
test('a Squatter draws in two calls, and its pupils follow you', () => {
  const b = makeBody(SAMPLE), m = b.root.children; assert.equal(m.length, 2); assert.equal(m[1].count, 2)
  const x = () => m[1].instanceMatrix.array[12]; for (let i = 0; i < 60; i++) b.tick(.05, [2, 0, 1]); const right = x(); for (let i = 0; i < 60; i++) b.tick(.05, [-2, 0, 1]); assert.ok(right > x() + .02)
  b.cheer(); for (let i = 0; i < 40; i++) b.tick(.05, [0, 0, 1]); for (const v of m[0].instanceMatrix.array) assert.ok(Number.isFinite(v)); b.dispose()
})
test('the first 21 parcels each have a transaction waiting, and 21 different Squatters', () => {
  const district = JSON.parse(readFileSync(new URL('../district/district.json', import.meta.url))), open = openParcels(pack(expandSides(district)).squares, district.park)
  assert.deepEqual(Object.keys(waiting).map(Number).sort((a, b) => a - b), [...open].sort((a, b) => a - b)); assert.equal(new Set(Object.values(waiting).map(tx => JSON.stringify(squatter(tx)))).size, 21)
  for (const [n, q] of Object.entries(placed)) if (waiting[n]) { assert.equal(q.tx, waiting[n]); assert.equal(q.editions, 21) }
})
