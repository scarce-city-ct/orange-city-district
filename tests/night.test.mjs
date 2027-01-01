import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { NIGHT } from '../src/sky.js'
import { easier } from '../src/picture.js'

const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')
test('the city is always at night, with no way to change it', () => {
  assert(NIGHT.at[1] > .1, 'the moon stands above the ground'); assert(NIGHT.beam[1] < 1 && NIGHT.fill[2] < .5 && NIGHT.air < .5)
  for (const f of ['index.html', 'src/main.js', 'README.md']) assert.doesNotMatch(read(f), /[?&]time=|id="time"|morning/i, f)
})
const walk = (took, s = { level: 'high', scale: 1, contact: true }) => { const steps = []; for (let n = easier(s, took); n !== s; n = easier(s, took)) { steps.push(n); s = n; assert(steps.length < 20) } return steps }
test('a fast device keeps everything', () => assert.deepEqual(walk(1 / 60), []))
test('at 30 to 42 frames a second only the extras go, never the sharpness', () => { const s = walk(1 / 35); assert.deepEqual(s.map(n => [n.level, n.contact, n.scale]), [['mid', true, 1], ['mid', false, 1]]) })
test('a slow device gives up extras before sharpness', () => { const s = walk(1 / 15); assert.equal(s[1].scale, 1); assert(s.slice(2).every(n => n.scale < 1)); assert.equal(s.at(-1).level, 'low'); assert(s.at(-1).scale >= .45) })
test('sharpness stays once it turns out not to help', () => { const s = walk(1 / 15, { level: 'mid', scale: 1, contact: false, fixed: true }); assert.deepEqual(s.map(n => [n.level, n.scale]), [['low', 1]]) })
test('every level draws the city the same way, so none of them rebuilds the shaders', () => assert.equal(read('src/picture.js').match(/renderer\.toneMapping = (?!tone)/g).length, 2))
