import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fetchShared, folderOn, linkFor, MOST, readFrom } from '../src/shared.js'
import { LIMITS } from '../src/parcel.js'

const bytes = v => new TextEncoder().encode(typeof v === 'string' ? v : JSON.stringify(v))
test('a shared link brings every file a build may have', async () => {
  // It once stopped at 14 files while builds could have more, so a good build was refused and its owner was left at the statue.
  const models = Array.from({ length: LIMITS.models }, (_, i) => ({ file: `m${i}.glb` })), sounds = Array.from({ length: LIMITS.sounds }, (_, i) => ({ file: `s${i}.mp3` }))
  const files = await fetchShared({ who: 'Ann', branch: 'main' }, async u => bytes(u.endsWith('.json') ? { models, sounds } : 'x'))
  assert.equal(MOST, LIMITS.models + LIMITS.sounds); assert.equal(files.size, MOST + 1)
})
test('a link says whose copy and which branch, and nothing else gets through', () => {
  assert.deepEqual(readFrom('ctramount@crest-hill-manor'), { who: 'ctramount', branch: 'crest-hill-manor' }); assert.deepEqual(readFrom('ann'), { who: 'ann', branch: 'main' })
  for (const t of [null, '', 'a b', '../x', 'ann@', 'ann@a b', 'https://x.y', 'ann@a?b']) assert.equal(readFrom(t), null, String(t))
  assert.equal(linkFor('ann', 'main'), 'https://orange.city/city/?from=ann'); assert.equal(linkFor('Ann', 'feat/one'), 'https://orange.city/city/?from=Ann@feat/one')
  assert.equal(folderOn({ who: 'Ann', branch: 'feat/one' }), 'https://raw.githubusercontent.com/Ann/orange-city-district/feat/one/open/ann/')
})
test('only plain model and sound names are fetched, each once', async () => {
  const asked = []; await fetchShared({ who: 'a', branch: 'main' }, async (u, n) => { asked.push(n); return bytes({ models: [{ file: '../../x.glb' }, { file: 'https://e.vil/x.glb' }, { file: 'ok.glb' }, { file: 'ok.glb' }, null, { file: 5 }], sounds: 'x' }) })
  assert.deepEqual(asked, ['parcel.json', 'ok.glb'])
})
test('a missing file is named, so the message can say which', () => assert.rejects(fetchShared({ who: 'a', branch: 'main' }, async (u, n) => { if (n === 'b.glb') throw Error(n); return bytes({ models: [{ file: 'b.glb' }] }) }), /b\.glb/))
test('agents are told to use the command, and never to send the plain address', () => { const g = readFileSync(new URL('../AGENTS.md', import.meta.url), 'utf8'); assert.match(g, /npm run share/); assert.match(g, /exactly as printed/) })
