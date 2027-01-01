import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DAMP, hollows, PUDDLE } from '../src/street.js'
import { easier } from '../src/picture.js'

const px = hollows(), N = 256, at = (x, y, c) => px[((Math.floor(y * N) % N + N) % N * N + (Math.floor(x * N) % N + N) % N) * 4 + c] / 255
// The same sum as in the street's shader.
const height = (x, z) => at(x / 61, z / 61, 0) * .62 + at((.8 * x - .6 * z) / 23, (.6 * x + .8 * z) / 23, 1) * .38

test('some of the street is under water, about half is damp, and the rest is dry', () => {
  let pool = 0, damp = 0, n = 0
  for (let x = 0; x < 400; x += 2.3) for (let z = 0; z < 400; z += 2.3) { const h = height(x, z); n++; if (h < (PUDDLE[0] + PUDDLE[1]) / 2) pool++; if (h < (DAMP[0] + DAMP[1]) / 2) damp++ }
  assert(pool / n > .05 && pool / n < .2, `puddles cover ${pool / n}`); assert(damp / n > .3 && damp / n < .7, `damp covers ${damp / n}`)
  assert(PUDDLE[0] < PUDDLE[1] && PUDDLE[1] < DAMP[1] && DAMP[0] < DAMP[1])
})
test('the pattern has no seams', () => { let edge = 0, inner = 0; for (let y = 0; y < N; y++) { edge += Math.abs(at(0, y / N, 0) - at((N - 1) / N, y / N, 0)); inner += Math.abs(at(.5, y / N, 0) - at(.5 + 1 / N, y / N, 0)) } assert(edge < inner * 3 + 1) })
test('the shader lays water where these tests say it does', () => { const s = readFileSync(new URL('../src/street.js', import.meta.url), 'utf8'); assert(s.includes('p / 61.).r * .62') && s.includes('* p / 23.).g * .38')) })
test('mirrored streets go first on a slow device, before anything gets less sharp', () => { const s = easier({ level: 'high', scale: 1, contact: true }, 1 / 40); assert.equal(s.level, 'mid'); assert.equal(s.scale, 1) })
test('only the street gets wet: lots and drop pads keep the plain ground', () => { const s = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'); assert.match(s, /lots = flat\(.*'gravel'\), pads = flat\(.*'tile'\)/); assert.match(s, /makeStreet\(scene, \{ skip: \[lots, pads/) })
test('high draws the mirrored city for the puddles, and no other level does', () => assert.match(readFileSync(new URL('../src/picture.js', import.meta.url), 'utf8'), /street\?\.reflect\(renderer, camera, level === 'high' \? mirrored\(\) : 0\)/))
