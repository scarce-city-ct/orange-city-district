import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { ASKS, reply, title } from '../src/chat.js'
import { expandSides, pack, parcelFrame } from '../src/layout.js'
const json = f => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url))), { frogs } = json('frogs/frogs.json'), district = json('district/district.json')
const { squares } = pack(expandSides(district)), park = new Set(district.park), where = (x, z) => squares.findIndex(q => { const f = parcelFrame(q); return Math.abs(x - f.cx) < f.size / 2 && Math.abs(z - f.cz) < f.size / 2 })

test('eleven frogs, each with its own model and the size its block gives it', () => {
  assert.equal(frogs.length, 11); assert.equal(new Set(frogs.map(f => f.block)).size, 11)
  for (const { block, tall } of frogs) { assert.ok(existsSync(new URL(`../frogs/${block}.glb`, import.meta.url)), block); assert.equal(tall, block <= 1000 ? 1 : block <= 10000 ? .875 : block <= 420000 ? .75 : block <= 796515 ? .625 : .5) }
  assert.equal(readdirSync(new URL('../frogs/', import.meta.url)).filter(f => f.endsWith('.glb')).length, 11)
  for (const { block } of frogs) assert.ok(statSync(new URL(`../frogs/${block}.glb`, import.meta.url)).size < 450_000)
})
test('six live in the park, three on streets beside it and two in pocket parks', () => {
  const pockets = new Set(district.pockets.map(p => p[0])), count = { park: 0, pocket: 0, street: 0 }
  for (const f of frogs) { const at = f.at === 'bench' ? f.near : f.at, i = where(...at), q = parcelFrame(squares[i]); if (park.has(i)) count.park++; else if (pockets.has(i)) count.pocket++; else { count.street++; assert.ok(Math.max(Math.abs(at[0] - q.cx), Math.abs(at[1] - q.cz)) > q.build / 2, `${f.block} stands in the street, not on a parcel's build area`) } }
  assert.deepEqual(count, { park: 6, pocket: 2, street: 3 })
})
test('pocket parks sit on the smallest parcels, outside Central Park and never on offer', () => { for (const [i] of district.pockets) { assert.equal(squares[i].s, 1); assert.ok(!park.has(i)) } })
test('every frog answers everything, and never talks about minting, finding or collecting', () => {
  for (const f of frogs) { const all = [f.hi, f.about, f.day, f.city, ...f.again]; for (const s of all) assert.ok(s && s.length < 260, `${f.block}: ${s}`); assert.doesNotMatch(all.join(' '), /\u2014|\bmint|collect|come (and )?find|\bsats?\b|\bprice|\bfree\b|\$|guarantee|invest|wallet/i); for (const k of ['mint', 'hint', 'tip']) assert.equal(f[k], undefined) }
})
test('a frog answers what you ask, and greets you differently the next time', () => {
  const me = frogs[0]; for (const [k] of ASKS) assert.ok(reply(me, k)); assert.equal(ASKS.length, 3)
  assert.equal(reply(me, 'hi'), me.hi); assert.equal(reply(me, 'hi', { visits: 1 }), me.again[0]); assert.equal(title(36351), 'BlockFrog #36,351')
})
test('nothing counts the frogs', () => { const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'); for (const f of ['src/main.js', 'src/frogs.js', 'src/chat.js', 'index.html']) assert.doesNotMatch(read(f), /orange-city-frogs|BlockFrogs found|frogs-found|\bmet\b/, f) })
