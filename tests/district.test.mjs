import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { checkFolder, checkScope, district } from '../tools/check.mjs'
import { EDGE, expandSides, LOT, openParcels, OPEN_SIDE, pack, parcelFrame, parcelSide, turnedParcels } from '../src/layout.js'
import { badText, checkParcel, SURFACES } from '../src/parcel.js'
import { SURFACES as DRAWN } from '../src/surface.js'
import { inspectGlb } from '../src/glb.js'
import { checkFiles } from '../src/check.js'

const base = () => JSON.parse(readFileSync(new URL('../parcels/_template/parcel.json', import.meta.url)))
const problems = change => { const p = base(); change(p); return checkParcel(p, 1, 26, ['a.glb', 'a.mp3']).join('\n') }
const temp = files => {
  const root = mkdtempSync(join(tmpdir(), 'parcel-')), dir = join(root, 'parcels/1'); mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'parcel.json'), JSON.stringify(base()))
  for (const [f, body] of Object.entries(files)) writeFileSync(join(dir, f), body)
  return { root, dir }
}
function glb(json) {
  let j = JSON.stringify(json); while (j.length % 4) j += ' '
  const b = Buffer.alloc(20 + j.length); b.writeUInt32LE(0x46546c67, 0); b.writeUInt32LE(2, 4); b.writeUInt32LE(b.length, 8); b.writeUInt32LE(j.length, 12); b.writeUInt32LE(0x4e4f534a, 16); b.write(j, 20)
  return b
}
const cube = (extra = {}, node = {}) => ({ asset: { version: '2.0' }, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, ...node }], meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }], accessors: [{ count: 36, componentType: 5126, min: [-1, 0, -1], max: [1, 2, 1] }], ...extra })

test('parcel sizes follow the Bitmap log scale', () => assert.deepEqual([0, 1, 1e6, 1e6 + 1, 1e8, 5e9].map(parcelSide), [1, 1, 1, 2, 3, 5]))
test('parcels never overlap and all are placed', () => {
  const sides = Array.from({ length: 900 }, (_, i) => i % 37 ? 1 : 1 + i % 4), { squares, width } = pack(sides), seen = new Set()
  for (const q of squares) for (let j = 0; j < q.s; j++) for (let i = 0; i < q.s; i++) { const k = (q.y + j) * width + q.x + i; assert(!seen.has(k)); assert(q.x + i < width); seen.add(k) }
  assert.equal(squares.length, 900)
})
test('the public edge comes off every side, whatever the size', () => { for (const s of [1, 2, 3, 6]) assert.equal(parcelFrame({ x: 0, y: 0, s }).build, s * LOT - EDGE * 2) })
test('the starter building passes', () => assert.equal(problems(() => {}), ''))
test('nothing can stand in the public edge', () => {
  assert.match(problems(p => { p.parts[0].at = [8, 0.1, 0] }), /leaves the 26 x 26 m/)
  assert.match(problems(p => { p.parts[0] = { shape: 'box', at: [0, 2, 0], size: [25, 1, 25], color: '#ffffff', turn: [0, 45, 0] } }), /leaves the 26 x 26 m/)
  assert.match(problems(p => { p.parts[0] = { shape: 'box', at: [0, 2, 0], size: [25, 1, 25], color: '#ffffff', motion: { type: 'spin' } } }), /leaves the 26 x 26 m/)
  assert.match(problems(p => { p.signs[0].at = [12, 3, 12.9] }), /leaves the 26 x 26 m/)
  assert.match(problems(p => { p.parts[0].at = [0, 45, 0] }), /40 m/)
})
test('scam wording is refused wherever visitors can read it', () => {
  for (const t of ['https://x.y', 'orange-city.xyz', 'Mint here', 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4', 'Connect your wallet', 'send BTC', 'seed\u200b phrase', 'ｍｉｎｔ ｎｏｗ']) assert(badText(t), t)
  for (const t of ['Open or close the shutter', 'Mint tea, 3 cups', 'Block 840,000', 'Est. 2009. Closed Mondays', 'Fresh mint. Now with lemon']) assert(!badText(t), t)
  assert.match(problems(p => { p.interactions[1].text = 'Claim now at drop.xyz' }), /can't contain/)
  assert.match(problems(p => { p.about = 'see www.site' }), /can't contain/)
})
test('unknown settings and broken values are refused, not ignored', () => {
  assert.match(problems(p => { p.script = 'alert(1)' }), /not a setting/)
  assert.match(problems(p => { p.parts[0].onclick = 'x' }), /not a setting/)
  assert.match(problems(p => { p.parts[0].at = [0, null, 0] }), /needs "at"/)
  assert.match(problems(p => { p.parts[0].turn = ['a', 0, 0] }), /turn/)
  assert.match(problems(p => { p.models = [{ file: '../2/a.glb', at: [0, 0, 0] }] }), /in this folder/)
  assert.match(problems(p => { p.interactions[0].target = 'nothing' }), /target must be/)
  assert.match(problems(p => { p.interactions[0].text = 'Claim now' }), /only works with the say action/)
  assert.match(problems(p => { p.parcel = 2 }), /same as the folder/)
  assert.match(problems(p => { p.parts = []; p.interactions = [] }), /is empty/)
  assert.doesNotThrow(() => { for (const v of [null, [], 'x', { parts: [null], signs: [1], lights: {}, interactions: ['a'] }]) checkParcel(v, 1, 26) })
})
test('only the approved parcel can hold a portal', () => {
  const p = base(); p.interactions[1] = { at: [0, 1, 0], reach: 1, prompt: 'Board', action: 'portal', target: 'terminus' }
  const go = portals => checkParcel(p, 1, 26, [], portals).join()
  assert.equal(go({ terminus: { parcel: 1 } }), '')
  assert.match(go({ terminus: { parcel: 2 } }), /Orange City only/); assert.match(go({}), /Orange City only/)
  p.interactions[1].target = 'constructor'; assert.match(go({}), /Orange City only/)
})
test('models are measured where they really stand', () => {
  assert.deepEqual(inspectGlb(glb(cube())).problems, [])
  assert.equal(inspectGlb(glb(cube())).triangles, 12)
  assert.equal(inspectGlb(glb(cube({}, { translation: [20, 0, 0] }))).max[0], 21)
  assert.match(inspectGlb(glb(cube({ images: [{ uri: 'https://a.b/c.png' }] }))).problems.join(), /outside file/)
  assert.match(inspectGlb(glb(cube({ extensionsRequired: ['KHR_draco_mesh_compression'] }))).problems.join(), /draco/i)
  assert.match(inspectGlb(Buffer.from('hello there, not a glb at all')).problems.join(), /not a GLB/)
  const { root, dir } = temp({ 'a.glb': glb(cube({}, { translation: [80, 0, 0] })) }), p = base()
  p.models = [{ file: 'a.glb', at: [0, 0, 0] }]; writeFileSync(join(dir, 'parcel.json'), JSON.stringify(p))
  assert.match(checkFolder(root, 1).join(), /leaves the \d+ x \d+ m/)
})
test('only plain, used, allowed files get in', () => {
  assert.deepEqual(checkFolder(temp({}).root, 1), [])
  assert.match(checkFolder(temp({ 'run.js': 'x' }).root, 1).join(), /only .glb/)
  assert.match(checkFolder(temp({ 'a.mp3': 'x' }).root, 1).join(), /not used/)
  assert.match(checkFolder(temp({ 'a.mp3': Buffer.alloc(2_100_000) }).root, 1).join(), /limit is 2 MB/)
  const t = temp({}); symlinkSync('/etc/passwd', join(t.dir, 'b.glb')); assert.match(checkFolder(t.root, 1).join(), /plain files/)
})
test('a pull request can change one reserved parcel and nothing else', () => {
  const claims = { 7: { github: 'Alice' } }, go = (files, who = 'alice') => checkScope(files, who, claims, ['boss']).problems.join('\n')
  assert.equal(go(['parcels/7/parcel.json', 'parcels/7/a.glb']), '')
  assert.match(go(['parcels/7/parcel.json', 'tools/check.mjs']), /outside its own/)
  assert.match(go(['parcels/7/parcel.json', '.github/workflows/check.yml']), /outside its own/)
  assert.match(go(['parcels/7/../../README.md']), /outside its own/)
  assert.match(go(['parcels/7/parcel.json', 'parcels/8/parcel.json']), /exactly one/)
  assert.match(go(['parcels/7/parcel.json'], 'mallory'), /not reserved/)
  assert.match(go(['parcels/9/parcel.json']), /not been offered/)
  assert.match(go([]), /exactly one/)
  assert.equal(go(['src/main.js'], 'boss'), '')
  assert.equal(go(['open/alice/parcel.json', 'open/alice/a.glb'], 'Alice'), '')
  assert.match(go(['open/alice/parcel.json'], 'mallory'), /use the folder open\/mallory/)
  assert.match(go(['open/alice/parcel.json', 'parcels/7/parcel.json']), /exactly one/)
  assert.match(go(['open/alice/x/parcel.json']), /outside its own/)
  assert.match(go(['open/README.md']), /outside its own/)
})
test('an open call build is checked like a parcel, without a number', () => {
  const root = mkdtempSync(join(tmpdir(), 'open-')), dir = join(root, 'open/alice'); mkdirSync(dir, { recursive: true })
  const p = base(); p.parcel = 'open'; writeFileSync(join(dir, 'parcel.json'), JSON.stringify(p))
  assert.deepEqual(checkFolder(root, 'open/alice'), [])
  p.interactions[1] = { at: [0, 1, 0], reach: 1, prompt: 'Go', action: 'portal', target: 'terminus' }; writeFileSync(join(dir, 'parcel.json'), JSON.stringify(p))
  assert.match(checkFolder(root, 'open/alice').join(), /Orange City only/)
  assert.match(checkFolder(root, 'open/../parcels').join(), /not in this district/)
})
test('the park is one piece, and every gate is on its edge', () => {
  const { squares, width } = pack(expandSides(district)), at = new Map()
  squares.forEach((q, i) => { for (let j = 0; j < q.s; j++) for (let k = 0; k < q.s; k++) at.set((q.y + j) * width + q.x + k, i) })
  const beside = i => { const { x, y, s } = squares[i], n = new Set()
    for (let k = 0; k < s; k++) for (const [a, b] of [[x + k, y - 1], [x + k, y + s], [x - 1, y + k], [x + s, y + k]]) if (a >= 0 && a < width) n.add(at.get(b * width + a))
    return [...n] }
  const park = new Set(district.park), seen = new Set([district.park[0]]), todo = [...seen]
  while (todo.length) for (const n of beside(todo.pop())) if (park.has(n) && !seen.has(n)) { seen.add(n); todo.push(n) }
  assert.equal(seen.size, park.size)
  for (const i of district.gates) { assert(!park.has(i)); assert(beside(i).some(n => park.has(n)), `parcel ${i}`) }
  // Parcels south of the park are turned to look at it. These two face each other across the lake.
  const turned = new Set(turnedParcels(squares, district.park))
  assert(turned.has(1312) && !turned.has(499)); assert(![...turned].some(i => park.has(i)))
})
test('a new build fits every parcel a builder can pick', () => {
  const { squares } = pack(expandSides(district)), open = parcelFrame({ x: 0, y: 0, s: OPEN_SIDE }).build
  assert.equal(open, 58)
  const pick = openParcels(squares, district.park)
  assert.equal(pick.length, 21); assert.deepEqual([...pick].sort((a, b) => a - b), [409, 410, 460, 470, 474, 477, 482, 558, 574, 575, 1209, 1310, 1332, 1359, 1362, 1410, 1420, 1424, 1437, 1460, 1505])
  for (const i of pick) { assert([58, 74].includes(parcelFrame(squares[i]).build) && open === 58); assert(!district.park.includes(i)) }
})
test('the browser and the command line give the same answer', () => {
  const p = base(); p.parcel = 'open'; const go = q => checkFiles(new Map([['parcel.json', new TextEncoder().encode(JSON.stringify(q))]]), 'open', 26).problems
  assert.deepEqual(go(p), [])
  p.about = 'Mint now'; assert.match(go(p).join(), /wallet or mint wording/)
  assert.match(checkFiles(new Map([['parcel.json', new TextEncoder().encode('{')]]), 'open', 26).problems.join(), /not valid JSON/)
  assert.match(checkFiles(new Map(), 'open', 26).problems.join(), /missing/)
})
test('every surface a builder can pick exists, and others are refused', () => {
  assert.deepEqual([...SURFACES].sort(), [...DRAWN].sort())
  assert.equal(problems(p => { p.parts[0].surface = 'brick' }), '')
  assert.match(problems(p => { p.parts[0].surface = 'gold' }), /surface must be one of/)
})

test('a build at the 1,000-part limit still draws in a few calls', async () => {
  const { buildParcel } = await import('../src/build.js'), { SURFACES } = await import('../src/surface.js')
  const parts = Array.from({ length: 1000 }, (_, i) => ({ shape: ['box', 'cylinder', 'sphere'][i % 3], at: [i % 20, 1, i / 40], size: [1, 1, 1], color: '#aabbcc', surface: SURFACES[i % SURFACES.length], ...(i === 0 ? { id: 'door' } : i === 1 ? { opacity: .5 } : i === 2 ? { motion: { type: 'spin' } } : i % 50 === 0 ? { glow: 2 } : {}) }))
  const b = buildParcel({ parcel: 1, parts }, () => ''), meshes = []; b.root.traverse(o => o.isMesh && meshes.push(o))
  assert.ok(meshes.length <= SURFACES.length + 4, `${meshes.length} meshes`)
  assert.equal(b.solids.length, 1000)
})
test('a model used in several places is loaded once, and each copy still moves on its own', async () => {
  const { buildParcel } = await import('../src/build.js'), THREE = await import('three')
  let loads = 0, readied = 0, freed = 0
  const load = async () => {
    loads++; const scene = new THREE.Group(), map = new THREE.Texture(), mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ map }))
    mesh.position.x = 2; map.addEventListener('dispose', () => freed++); scene.add(mesh); return { scene }
  }
  const at = [[0, 0, 0], [5, 0, 0], [9, 0, 0]], models = at.map((at, i) => ({ id: `m${i}`, file: i < 2 ? 'chair.glb' : 'lamp.glb', at, scale: i + 1, ...(i === 1 ? { motion: { type: 'spin' } } : {}) }))
  const b = buildParcel({ parcel: 1, models }, f => f, async () => { readied++ }, load)
  while (b.loading) await new Promise(r => setTimeout(r))
  const [one, two, other] = b.root.children.map(h => h.children[0].children[0])
  assert.equal(loads, 2); assert.equal(readied, 2)
  assert.notEqual(one, two); assert.equal(one.geometry, two.geometry); assert.equal(one.material.map, two.material.map); assert.notEqual(one.material, other.material)
  for (const m of [one, two, other]) { assert.equal(m.position.x, 2); assert.ok(m.castShadow && m.receiveShadow) }
  b.tick(1, .1); assert.equal(b.root.children[0].rotation.y, 0); assert.equal(b.root.children[1].rotation.y, 1)
  b.use({ action: 'toggle', target: 'm0' }); assert.equal(b.root.children[0].visible, false); assert.equal(b.root.children[1].visible, true)
  b.dispose(); await new Promise(r => setTimeout(r)); assert.ok(freed >= 2)
  // Leaving before a model arrives frees it too, and one bad file doesn't stop the others.
  freed = 0; const c = buildParcel({ parcel: 1, models }, f => f, undefined, load); c.dispose(); while (c.loading) await new Promise(r => setTimeout(r)); assert.ok(freed >= 2); assert.equal(c.root.children[0].children.length, 0)
  const say = console.error; let said = 0; console.error = () => said++
  const d = buildParcel({ parcel: 1, models }, f => f, undefined, async f => { if (f === 'chair.glb') throw new Error('no'); return load() }); while (d.loading) await new Promise(r => setTimeout(r)); console.error = say
  assert.equal(said, 2); assert.deepEqual(d.root.children.map(h => h.children.length), [0, 0, 1])
})
test('the example build passes every check', () => { const p = JSON.parse(readFileSync(new URL('../examples/mempool/parcel.json', import.meta.url))); assert.deepEqual(checkParcel(p, 'open', 58, []), []) })
test('the README, terms and agent instructions tell builders the same rules', () => {
  const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')
  for (const f of ['README.md', 'TERMS.md', 'AGENTS.md']) {
    const s = read(f)
    assert.doesNotMatch(s, /January/, `${f}: no deadline`); assert.match(s, /\b21\b/, `${f}: how many`); assert.doesNotMatch(s, /\b34\b|builds 1 to 10/i, `${f}: old numbers`); assert.match(s, /invit/i, `${f}: by invitation`); assert.match(s, /AI agent[^.]* picks? the/, `${f}: who picks`); assert.match(s, /a person (at Orange City|there) confirms each pick/, `${f}: who confirms`); assert.match(s, /3 days/, `${f}: time to choose`); assert.match(s, /available/, `${f}: which parcels`)
    assert.doesNotMatch(s, /21 favou?rites|\bgift|free parcel|26 x 26|\b634\b|anyone can send/i, `${f}: old plan`)
  }
})
