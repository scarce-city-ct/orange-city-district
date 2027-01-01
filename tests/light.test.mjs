import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { RUN, share } from '../src/light.js'
import { lampSpots, POST } from '../src/posts.js'
import { EDGE, expandSides, LOT, pack, PAD, parcelFrame, turnedParcels } from '../src/layout.js'
import { BIKE } from '../src/bike.js'

const d = JSON.parse(readFileSync(new URL('../district/district.json', import.meta.url))), { squares } = pack(expandSides(d)), turned = new Set(turnedParcels(squares, d.park))
const frames = squares.map((q, i) => ({ ...parcelFrame(q), dir: turned.has(i) ? -1 : 1 })), keep = new Set([...d.park, ...d.pockets.map(p => p[0])]), spots = lampSpots(squares, frames, keep)
const near = (p, r) => frames.map((f, i) => [f, i]).filter(([f]) => Math.abs(f.cx - p.x) < f.size / 2 + r && Math.abs(f.cz - p.z) < f.size / 2 + r)

test('street lamps stand only in the public edge, never in a build area, the park or a pocket park', () => {
  assert(spots.length > 300, `${spots.length} lamps`)
  for (const p of spots) { const on = near(p, 0); assert.equal(on.length, 1); const [f, i] = on[0]; assert(!keep.has(i)); const a = Math.max(Math.abs(p.x - f.cx), Math.abs(p.z - f.cz)) - f.build / 2; assert(a >= POST.radius + .2 && a <= EDGE / 2, `lamp on ${i} is ${a} m out`) }
})
test('no lamp stands on a drop pad or in front of an entrance, its own or a neighbour’s', () => {
  for (const p of spots) for (const [f, i] of near(p, 8)) { const across = Math.abs(p.x - f.cx), out = (p.z - f.cz) * f.dir - f.size / 2; assert(!(across < PAD / 2 + 1 && Math.abs(out + EDGE / 2) < PAD / 2 + 1), `pad of ${i}`); assert(!(across < 3 && out > -EDGE && out < 5), `entrance of ${i}`) }
})
test('the bike always has room down the middle of the street', () => {
  // Streets run along parcel lines. A lamp must leave the bike, and some room to steer, on each side of the line.
  for (const p of spots) { const [[f]] = near(p, 0), toLine = f.size / 2 - Math.max(Math.abs(p.x - f.cx), Math.abs(p.z - f.cz)); assert(toLine - POST.radius > BIKE.radius * 2 + .4) }
})
test('lamps aren’t crowded', () => { for (let i = 0; i < spots.length; i += 7) for (const q of spots) if (q !== spots[i]) assert(Math.hypot(q.x - spots[i].x, q.z - spots[i].z) >= POST.apart - 1e-9) })
test('each level runs as many lights as planned', () => assert.deepEqual(RUN, { high: 12, mid: 8, low: 4 }))
test('the nearest lights run, each on one lamp, and the nearest two cast shadows', () => {
  const q = 'abcdefghijklmnop'.split(''), next = share(q, Array(12).fill(null), { run: 12, shadowed: 2 })
  assert.deepEqual(new Set(next), new Set(q.slice(0, 12))); assert.deepEqual(next.slice(0, 2), ['a', 'b'])
})
test('a lamp keeps its light as you walk, and a shadow only moves when another light is clearly nearer', () => {
  let held = share('abcdef'.split(''), Array(4).fill(null), { run: 4, shadowed: 2 })
  assert.deepEqual(share('bacdef'.split(''), held, { run: 4, shadowed: 2 }), held)
  assert.deepEqual(share('acbdef'.split(''), held, { run: 4, shadowed: 2 }).slice(0, 2), ['a', 'b'])
  held = share('cdabef'.split(''), held, { run: 4, shadowed: 2 }); assert(held.slice(0, 2).includes('d') || held.slice(0, 2).includes('c')); assert.equal(new Set(held).size, 4)
})
test('a slower level runs fewer without needing new lamps', () => { const next = share('abcdefghijkl'.split(''), Array(12).fill(null), { run: 4, shadowed: 2 }); assert.equal(next.filter(Boolean).length, 4) })
test('lights that can’t reach a pixel are skipped', () => assert.match(THREE.ShaderChunk.lights_fragment_begin, /if \( directLight\.visible \) RE_Direct/))
