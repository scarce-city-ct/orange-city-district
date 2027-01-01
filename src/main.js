import * as THREE from 'three'
import district from '../district/district.json'
import { portals } from '../district/portals.json'
import { EDGE, expandSides, LOT, openParcels, pack, PAD, parcelFrame, turnedParcels } from './layout.js'
import { buildParcel } from './build.js'
import { makePark } from './park.js'
import { makeTester } from './tester.js'
import { makeSky, NIGHT } from './sky.js'
import { makePicture } from './picture.js'
import { dress } from './surface.js'
import { makeStreet } from './street.js'
import { BIKE, makeBike } from './bike.js'
import { makeFrogs } from './frogs.js'
import { frogs as hidden } from '../frogs/frogs.json'

const designs = import.meta.glob(['../parcels/*/parcel.json', '!../parcels/_template/**'], { import: 'default' })
const openDesigns = import.meta.glob('../open/*/parcel.json', { import: 'default' })
const urls = import.meta.glob(['../parcels/*/*.{glb,mp3}', '../open/*/*.{glb,mp3}'], { query: '?url', import: 'default', eager: true })
const built = new Map(Object.entries(designs).map(([f, load]) => [Number(f.split('/').at(-2)), load]))
const frogUrls = Object.fromEntries(Object.entries(import.meta.glob('../frogs/*.glb', { query: '?url', import: 'default', eager: true })).map(([f, u]) => [parseInt(f.split('/').at(-1)), u]))
const query = new URLSearchParams(location.search)
const { squares, width, height } = pack(expandSides(district))
const park = new Set(district.park), canPick = new Set(openParcels(squares, district.park)), turned = new Set(turnedParcels(squares, district.park))
// A new build has no parcel yet, so ?open=<name> tries it on an empty one beside the park.
const facesPark = i => { const { x, y, s } = squares[i], row = turned.has(i) ? y - 1 : y + s; return district.park.some(j => { const p = squares[j]; return row >= p.y && row < p.y + p.s && x >= p.x && x < p.x + p.s }) }
const pocket = new Map((district.pockets ?? []).map(([i, , name]) => [i, name]))
const lakeside = i => Math.hypot(squares[i].x + squares[i].s / 2 - 53, squares[i].y + squares[i].s / 2 - 39), open = [...canPick].filter(i => !built.has(i)).sort((a, b) => lakeside(a) - lakeside(b)), TRY = open.find(i => !turned.has(i) && facesPark(i)) ?? open.find(facesPark) ?? open[0] ?? 0, tried = query.get('open')?.toLowerCase(), tryLoad = openDesigns[`../open/${tried}/parcel.json`]
if (tryLoad) built.set(TRY, tryLoad)
// `trial` is a build someone is testing in this browser. Its files never leave their computer.
let trial
const folderOf = i => i === TRY && tryLoad ? `../open/${tried}` : `../parcels/${i}`
const fileUrl = (i, name) => i === TRY && trial ? trial.urls.get(name) : urls[`${folderOf(i)}/${name}`]
const $ = id => document.getElementById(id)

// `dir` is -1 for parcels turned half way round, so that their front (+z) still faces the park.
const frames = squares.map((q, i) => ({ ...parcelFrame(q), dir: turned.has(i) ? -1 : 1 }))
const cells = new Int32Array(width * height).fill(-1)
squares.forEach((q, i) => { for (let j = 0; j < q.s; j++) cells.fill(i, (q.y + j) * width + q.x, (q.y + j) * width + q.x + q.s) })
const parcelAt = (x, z) => {
  const cx = Math.floor(x / LOT), cy = Math.floor(z / LOT)
  return cx < 0 || cy < 0 || cx >= width || cy >= height ? -1 : cells[cy * width + cx]
}

const canvas = $('world')
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: query.has('shot'), powerPreference: 'high-performance' })
renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.type = THREE.PCFSoftShadowMap
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(68, 1, .08, 700)
// Never wider than 76 degrees across, so shapes near the edge of a wide screen don't stretch.
function setLens(aspect) { camera.aspect = aspect; camera.fov = Math.min(68, 2 * Math.atan(Math.tan(38 * Math.PI / 180) / aspect) * 180 / Math.PI); camera.updateProjectionMatrix() }
const picture = makePicture(renderer, scene, camera, query.get('quality'))
// The moon, and light with no direction. sky.js sets both.
const sun = new THREE.DirectionalLight(), fill = new THREE.HemisphereLight()
const sharp = n => { if (sun.shadow.mapSize.x === n) return; sun.shadow.map?.dispose(); sun.shadow.map = null; sun.shadow.mapSize.set(n, n); renderer.shadowMap.needsUpdate = true }, SHARP = picture.level === 'high' ? 4096 : 2048
sun.castShadow = true; sharp(SHARP); sun.shadow.bias = -.0004; sun.shadow.normalBias = .05; sun.shadow.radius = 2
Object.assign(sun.shadow.camera, { left: -58, right: 58, top: 58, bottom: -58, near: 1, far: 190 })
scene.add(sun, sun.target, fill)
const sky = makeSky(scene, renderer, { sun, fill }); picture.look(NIGHT)

// One instanced draw each for the lots and drop pads. They stay dry, and the street under them is in street.js. The park draws its own ground.
const flat = (count, color, y, kind) => {
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), dress(new THREE.MeshStandardMaterial({ color, roughness: .9 }), kind), count)
  m.receiveShadow = true; m.position.y = y; m.frustumCulled = false; scene.add(m); return m
}
const lots = flat(frames.length, '#ffffff', .012, 'gravel'), pads = flat(frames.length, '#c9702a', .008, 'tile'), mat = new THREE.Matrix4()
frames.forEach((f, i) => {
  const lawn = park.has(i) || pocket.has(i), w = lawn ? 0 : f.build, pad = lawn ? 0 : PAD * .8
  lots.setMatrixAt(i, mat.makeScale(w, 1, w).setPosition(f.cx, 0, f.cz))
  lots.setColorAt(i, new THREE.Color(canPick.has(i) ? '#9c8069' : '#857b75'))
  pads.setMatrixAt(i, mat.makeScale(pad, 1, pad).setPosition(f.cx, 0, f.cz + f.dir * (f.size / 2 - EDGE / 2)))
})

// Every build can ask for lights, but the city only ever runs a few. They go to the nearest ones and fade as they change hands.
const GLOBE = new THREE.Color('#ffc470'), lamps = Array.from({ length: picture.level === 'high' ? 6 : 4 }, () => { const l = new THREE.PointLight('#fff', 0, 10); scene.add(l); return { l, for: null, next: null } }), spot = new THREE.Vector3()
function lend() {
  const near = []
  for (const b of live.values()) for (const q of b?.lights ?? []) { q.o.getWorldPosition(spot); near.push([Math.hypot(spot.x - player.x, spot.z - player.z) - q.reach, q]) }
  const want = new Set(near.sort((a, b) => a[0] - b[0]).slice(0, lamps.length).map(n => n[1]))
  // Puddles mirror the nearest lights. Each one fades out before it's far enough to be swapped for another.
  const seen = [...near.map(([, q]) => { q.o.getWorldPosition(spot); return { x: spot.x, y: spot.y, z: spot.z, color: q.color, power: q.power } }), ...garden.lamps.map(l => ({ x: l.x, y: l.y, z: l.z, color: GLOBE, power: 30 }))]
  street.glows(picture.level === 'high' ? [] : seen.map(g => ({ ...g, far: Math.hypot(g.x - player.x, g.z - player.z) })).filter(g => g.far < 70).sort((a, b) => a.far - b.far).slice(0, 8).map(g => ({ ...g, power: g.power * (1 - THREE.MathUtils.smoothstep(g.far, 45, 70)) })))
  for (const a of lamps) { if (want.has(a.for)) { a.next = a.for; want.delete(a.for) } else a.next = null }
  for (const q of want) { const a = lamps.find(a => !a.next); if (a) a.next = q }
}
/** Gives every lamp to its new light at once, for a photo taken somewhere you aren't standing. */
function settle() { lend(); for (const a of lamps) a.l.intensity = 0; fade(1) }
function fade(dt) {
  for (const a of lamps) {
    if (a.for !== a.next && a.l.intensity < .5) { a.for = a.next; a.l.intensity = 0; if (a.for) { a.for.o.getWorldPosition(a.l.position); a.l.color.copy(a.for.color); a.l.distance = a.for.reach } }
    const to = a.for && a.for === a.next ? a.for.power : 0; a.l.intensity += (to - a.l.intensity) * Math.min(1, dt * 6)
  }
}

const player = { x: 0, y: 0, z: 0 }
const garden = makePark(scene, { district, squares, frames, width, height, built, camera, player, level: picture.level })
const street = makeStreet(scene, { skip: [lots, pads, ...garden.small], planted: garden.planted })
/** How much of the mirrored city to show: all of it beside a street, and none deep in the park or high up, where you couldn't see it. */
function mirrored() {
  const high = 1 - THREE.MathUtils.smoothstep(camera.position.y, 20, 34); if (!high) return 0
  for (const d of [3, 12, 28, 50, 80]) for (const a of [-.55, -.28, 0, .28, .55]) { const i = parcelAt(player.x - Math.sin(player.yaw + a) * d, player.z - Math.cos(player.yaw + a) * d); if (i < 0 || !park.has(i)) return high }
  return 0
}
picture.wet(street, mirrored); street.sky(NIGHT.air)
// The park sits in the same list as loaded parcels, so its trees and bridges stop you like any wall.
const live = new Map([['park', { f: { cx: 0, cz: 0, size: 1e6, dir: 1 }, solids: garden.solids, interactions: garden.interactions, tick: garden.tick }]]), LOAD = 110, DROP = 140, turns = new Map()
let sounds
function stream() {
  // On the bike it also looks at where you will be shortly, and starts two builds at a time so nothing stutters.
  const go = bike.ahead, far = (f, x, z) => Math.max(0, Math.hypot(x - f.cx, z - f.cz) - f.size / 2), near = [...built].filter(([i]) => frames[i]).map(([i, load]) => ({ i, load, f: frames[i], d: Math.min(far(frames[i], player.x, player.z), far(frames[i], player.x + go.x, player.z + go.z)) })).sort((a, b) => a.d - b.d)
  let fresh = bike.on ? 2 : Infinity
  for (const { i, load, f, d } of near) {
    if (d < LOAD && !live.has(i)) {
      if (!fresh--) return
      const turn = {}; live.set(i, null); turns.set(i, turn)
      load().then(async p => {
        const b = buildParcel(p, name => fileUrl(i, name), picture.ready)
        await picture.ready(b.root); if (turns.get(i) !== turn || live.get(i) !== null) return b.dispose() // Something else took its place meanwhile.
        b.root.position.set(f.cx, 0, f.cz); if (f.dir < 0) b.root.rotation.y = Math.PI
        scene.add(b.root)
        if (p.ground && !park.has(i)) { lots.setColorAt(i, new THREE.Color(p.ground)); lots.instanceColor.needsUpdate = true }
        live.set(i, Object.assign(b, { p, f, index: i })); renderer.shadowMap.needsUpdate = true
        if (sounds) sounds.add(live.get(i))
      }).catch(e => console.error(`Parcel ${i}:`, e))
    } else if (d > DROP && live.get(i)) { sounds?.remove(live.get(i)); live.get(i).dispose(); live.delete(i); renderer.shadowMap.needsUpdate = true }
  }
}

const wanted = Number((tryLoad && TRY) ?? query.get('parcel') ?? /^#parcel-(\d+)$/.exec(location.hash)?.[1] ?? -1)
const start = frames[wanted] ?? { cx: 846, cz: 700, size: 0, dir: 1 }
// Places in the park: x, z, turn and tilt. #flyer at the end of the address starts you there.
const PLACES = { flyer: [736, 688, 90, 13], terminus: [960, 676, 0, 9], tree: [846, 647, 0, 9], orchard: [1120, 690, 40, 2], lake: [846, 700, 0, 3] }, R = .35, STEP = .55
Object.assign(player, { x: start.cx, y: 0, z: start.cz + start.dir * (start.size / 2 + 5), fall: 0, yaw: start.dir < 0 ? Math.PI : 0, pitch: .05 })
if (query.has('view')) { const [x, y, z, yaw, pitch] = query.get('view').split(',').map(Number); Object.assign(player, { x: start.cx + x * start.dir, y, z: start.cz + z * start.dir, yaw: yaw * Math.PI / 180 + (start.dir < 0 ? Math.PI : 0), pitch: pitch * Math.PI / 180, fixed: true }) }

function goTo(name) {
  const [x, z, yaw, pitch] = PLACES[name]
  bike.stop(); Object.assign(player, { x, y: garden.floor(x, z), z, yaw: yaw * Math.PI / 180, pitch: pitch * Math.PI / 180, fall: 0, fixed: false }); streamed = -1
}

function near(fn) {
  for (const b of live.values()) if (b && Math.abs(player.x - b.f.cx) < b.f.size / 2 + 4 && Math.abs(player.z - b.f.cz) < b.f.size / 2 + 4) for (const s of b.solids) if (s.on && fn(s, (player.x - b.f.cx) * b.f.dir, (player.z - b.f.cz) * b.f.dir, b)) return true
  return false
}
const blocked = (x, z) => { const px = player.x, pz = player.z; player.x = x; player.z = z
  const hit = near((s, lx, lz) => Math.abs(lx - s.at[0]) < s.half[0] + R && Math.abs(lz - s.at[2]) < s.half[2] + R && s.at[1] + s.half[1] > player.y + STEP && s.at[1] - s.half[1] < player.y + 1.75)
  player.x = px; player.z = pz; return hit || garden.blocked(x, z) }
const floor = () => { let y = garden.floor(player.x, player.z); near((s, lx, lz) => { const t = s.at[1] + s.half[1]; if (Math.abs(lx - s.at[0]) < s.half[0] + R * .6 && Math.abs(lz - s.at[2]) < s.half[2] + R * .6 && t <= player.y + STEP + .01) y = Math.max(y, t) }); return y }

// The bike is wider than you are, and only the lake's edge, not its water, gets in its way. Over the water it hovers.
const inside = (x, y, z, r, tall) => { const keep = [player.x, player.z]; player.x = x; player.z = z
  const hit = near((s, lx, lz) => Math.abs(lx - s.at[0]) < s.half[0] + r && Math.abs(lz - s.at[2]) < s.half[2] + r && s.at[1] + s.half[1] > y + (r > .5 ? STEP : 0) && s.at[1] - s.half[1] < y + tall)
  ;[player.x, player.z] = keep; return hit }
const bike = makeBike(scene, { player, floor, hits: (x, y, z) => inside(x, y, z, BIKE.radius, BIKE.tall) || x < -60 || z < -60 || x > width * LOT + 60 || z > height * LOT + 60 })
function ride() {
  if (leaving || garden.blocked(player.x, player.z) && bike.on) return bike.on && tell('There’s water below. Ride to the shore to get off.')
  pond.talk.close(); if (bike.on) bike.leave(); else { player.fixed = false; if (!bike.start()) tell('There isn’t room for the bike here. Try out on the street.') }
  signs()
}
const tell = words => { $('said').textContent = words; $('said').hidden = false; saidUntil = clock.elapsedTime + 4 }
const coarse = matchMedia('(pointer: coarse)').matches, HINT = { walk: 'W A S D to walk, drag to look, Shift to run, Space to jump, E to use, F for the bike', ride: 'W S to speed up and slow down, A D to steer, hold Space to rise, F to get off' }
function signs() { $('about').hidden = bike.on; $('ride').textContent = bike.on ? 'Get off' : 'Bike'; $('rise').hidden = !(bike.on && coarse); $('keys').textContent = coarse ? bike.on ? 'Left side to ride, right side to look' : 'Left side to walk, right side to look' : bike.on ? HINT.ride : HINT.walk }

// The frogs. One sits on a bench by the lake, and one on a lily pad.
const places = hidden.map(f => { if (f.at !== 'bench') return f; const b = garden.benches.reduce((a, c) => Math.hypot(c.x - f.near[0], c.z - f.near[1]) < Math.hypot(a.x - f.near[0], a.z - f.near[1]) ? c : a); return { ...f, at: [b.x + Math.sin(b.turn) * .16, b.z + Math.cos(b.turn) * .16], y: .5, turn: b.turn * 180 / Math.PI } })
for (const f of places) if (f.pad) garden.pad(...f.at, f.pad)
const pond = makeFrogs(scene, { ready: picture.ready, frogs: places, urls: frogUrls, player, floor: garden.floor, free: (x, z) => !garden.blocked(x, z) && !inside(x, .1, z, .35, .8), onMeet(n, of) { const el = $('found'); el.hidden = false; el.textContent = n === of ? `You found all ${of} BlockFrogs` : `BlockFrogs found: ${n} of ${of}` } })
live.set('frogs', { f: { cx: 0, cz: 0, size: 1e6, dir: 1 }, solids: pond.solids, interactions: pond.interactions, tick: pond.tick })
if (pond.met.size) { $('found').hidden = false; $('found').textContent = pond.met.size === places.length ? `You found all ${places.length} BlockFrogs` : `BlockFrogs found: ${pond.met.size} of ${places.length}` }

let streamed = -1
const clock = new THREE.Clock(), keys = new Set(), touch = { move: null, look: null, x: 0, y: 0 }
const typing = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName)
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || typing(e)) return; keys.add(e.code); if (e.code === 'Space') e.preventDefault(); if (e.code === 'KeyE' && !e.repeat) pond.talk.with !== null ? pond.talk.close() : use(); if (pond.talk.with !== null && /^Digit[1-3]$/.test(e.code)) pond.talk.ask(['block', 'mint', 'others'][e.code.at(-1) - 1]); listen(); if (e.code === 'KeyF' && !e.repeat) ride() })
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear())
canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture(e.pointerId); canvas.focus(); listen()
  if (e.pointerType === 'touch') { if (e.clientX < innerWidth / 2 && !touch.move) return touch.move = { id: e.pointerId, x: e.clientX, y: e.clientY } }
  touch.look = { id: e.pointerId, x: e.clientX, y: e.clientY }
})
canvas.addEventListener('pointermove', e => {
  if (touch.move?.id === e.pointerId) { touch.x = THREE.MathUtils.clamp((e.clientX - touch.move.x) / 50, -1, 1); touch.y = THREE.MathUtils.clamp((e.clientY - touch.move.y) / 50, -1, 1) }
  if (touch.look?.id !== e.pointerId) return
  watching = false
  player.yaw += (e.clientX - touch.look.x) * .004; player.pitch = THREE.MathUtils.clamp(player.pitch + (e.clientY - touch.look.y) * .004, -1.4, 1.4)
  touch.look.x = e.clientX; touch.look.y = e.clientY
})
const up = e => { if (touch.move?.id === e.pointerId) { touch.move = null; touch.x = touch.y = 0 } if (touch.look?.id === e.pointerId) touch.look = null }
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); $('use').addEventListener('click', () => use())
$('ride').addEventListener('click', () => { listen(); ride(); canvas.focus() }); let rising = false
$('rise').addEventListener('pointerdown', e => { e.preventDefault(); $('rise').setPointerCapture(e.pointerId); rising = true }); for (const k of ['pointerup', 'pointercancel']) $('rise').addEventListener(k, () => { rising = false }); $('rise').addEventListener('contextmenu', e => e.preventDefault())

function listen() {
  if (sounds) return
  const listener = new THREE.AudioListener(); camera.add(listener); bike.listen(listener.context)
  const loader = new THREE.AudioLoader()
  sounds = {
    add(b) { b.audio = new Map(); for (const s of b.p?.sounds ?? []) loader.loadAsync(fileUrl(b.index, s.file)).then(buffer => {
      if (!live.get(b.index)) return
      const a = new THREE.PositionalAudio(listener).setBuffer(buffer).setRefDistance(2).setMaxDistance(s.reach).setDistanceModel('linear').setVolume(s.volume ?? .6).setLoop(s.loop ?? true)
      a.position.set(...s.at); b.root.add(a); b.audio.set(s.id, a); if (s.loop ?? true) a.play() }, console.error) },
    remove(b) { for (const a of b.audio?.values() ?? []) { if (a.isPlaying) a.stop(); a.disconnect() } },
  }
  for (const b of live.values()) if (b) sounds.add(b)
}

let target, saidUntil = 0, leaving, watching = true // While you talk to a frog the view stays on it, until you look away yourself.
// Every way out of the city says where it goes first, and opens beside it.
function offer(p) {
  leaving = p; $('leave').hidden = !p
  if (!p) return canvas.focus()
  $('leave-where').textContent = `Leave for ${p.name}?`; $('leave-host').textContent = `Opens ${new URL(p.url).host} in a new tab`; $('leave-go').href = p.url; $('leave-go').focus()
}
$('leave-stay').addEventListener('click', () => offer()); $('leave-go').addEventListener('click', () => setTimeout(offer))
addEventListener('keydown', e => { if (e.code === 'Escape') leaving ? offer() : pond.talk.close() })
function look() {
  target = undefined; let best = Infinity
  if (!bike.on) for (const b of live.values()) for (const q of b?.interactions ?? []) {
    const d = Math.hypot((player.x - b.f.cx) * b.f.dir - q.at[0], player.y + 1 - q.at[1], (player.z - b.f.cz) * b.f.dir - q.at[2])
    if (d < q.reach + 1 && d < best) { best = d; target = { b, q } }
  }
  if (pond.talk.with !== null) target = undefined
  $('prompt').hidden = !target || !!leaving; if (target) $('prompt').textContent = `E  ${target.q.prompt}`
  $('use').hidden = !(target && matchMedia('(pointer: coarse)').matches)
}
function use() {
  if (!target || leaving) return
  const { b, q } = target
  if (q.action === 'portal') { const p = portals[q.target]; if (p?.parcel === b.index) { keys.clear(); offer(p) } return }
  if (q.action === 'say') { $('said').textContent = q.text; $('said').hidden = false; saidUntil = clock.elapsedTime + 6 }
  else if (q.action === 'talk') { $('said').hidden = true; q.talk() }
  else if (q.action === 'sound') { const a = b.audio?.get(q.target); if (a) a.isPlaying ? a.pause() : a.play() }
  else b.use(q)
}

let where = -2
function label() {
  const i = parcelAt(player.x, player.z)
  if (i === where && (!built.has(i) || live.get(i)?.told)) return
  where = i; const p = live.get(i)?.p
  if (p) live.get(i).told = true
  $('name').textContent = i < 0 ? 'Edge of the district' : p ? p.name : park.has(i) ? 'Central Park' : pocket.get(i) ?? `Parcel ${i}`
  $('by').textContent = i < 0 ? '' : p ? `${p.parcel === 'open' ? 'New build' : `Parcel ${i}`}, built by ${p.builder}` : park.has(i) ? 'Public space' : pocket.has(i) ? 'A pocket park. Public space' : canPick.has(i) ? 'Available to invited builders' : 'Not available yet'
  $('about').textContent = p?.about ?? ''
}

// Testing a build: drop a folder on the page and walk around it.
const drop = i => { const b = live.get(i); if (b) { sounds?.remove(b); b.dispose() } live.delete(i) }
const VIEWS = { Street: [0, 1.7, 21, 0, 4], Entrance: [3, 1.7, 9, 14, 2], Above: [20, 17, 24, 38, -30], Behind: [-18, 7, -22, 218, -12] }
function stand(name) {
  const f = frames[TRY], [a, y, c, yaw, pitch] = VIEWS[name], wide = Math.max(1, f.size / 32 * .84), x = a * wide, z = c * (name === 'Entrance' ? 1 : wide), r = Math.PI / 180; bike.stop(); signs()
  Object.assign(player, { x: f.cx + x * f.dir, y: name === 'Street' || name === 'Entrance' ? 0 : y * wide, z: f.cz + z * f.dir, yaw: yaw * r + (f.dir < 0 ? Math.PI : 0), pitch: pitch * r, fall: 0, fixed: name === 'Above' || name === 'Behind' })
}
makeTester({
  query, portals, build: frames[TRY].build,
  show(p, files) {
    for (const u of trial?.urls.values() ?? []) URL.revokeObjectURL(u)
    const again = !!trial; trial = { urls: new Map([...files].map(([n, b]) => [n, URL.createObjectURL(new Blob([b], { type: n.endsWith('.mp3') ? 'audio/mpeg' : 'model/gltf-binary' }))])) }
    drop(TRY); built.set(TRY, async () => p); where = -2; streamed = -1
    if (!again) stand('Street')
  },
  stand, views: Object.keys(VIEWS),
  /** Four views in one picture, for the pull request. */
  async photos() {
    const keep = { ...player }, w = 960, h = 600, sheet = Object.assign(document.createElement('canvas'), { width: w * 2, height: h * 2 }), g = sheet.getContext('2d'), size = renderer.getSize(new THREE.Vector2()), ratio = renderer.getPixelRatio()
    // Always drawn at high quality, whatever this device is using, then put back.
    sharp(4096)
    picture.best(() => { setLens(w / h); picture.resize(w, h, 1); Object.keys(VIEWS).forEach((name, i) => { stand(name); settle(); draw(clock.elapsedTime, 0); g.drawImage(renderer.domElement, (i % 2) * w, (i >> 1) * h, w, h) }) })
    sharp(SHARP); renderer.setPixelRatio(ratio); renderer.setSize(size.x, size.y, false); resize(); Object.assign(player, keep, { fixed: keep.fixed }); settle()
    return new Promise(done => sheet.toBlob(done, 'image/png'))
  },
  resume() { player.fixed = false; canvas.focus() },
})

function resize() { const w = innerWidth, h = innerHeight; setLens(w / h); picture.resize(w, h, Math.min(devicePixelRatio, 2)) }
addEventListener('resize', resize); resize()

if (/(^|\.)orange\.city$/.test(location.hostname)) $('home').hidden = false
const placed = location.hash.slice(1).replace('fps', '') || document.documentElement.dataset.start
if (Object.hasOwn(PLACES, placed) && !query.has('view') && !frames[wanted]) goTo(placed)
addEventListener('hashchange', () => { const n = location.hash.slice(1); if (Object.hasOwn(PLACES, n)) goTo(n) })
$('go').addEventListener('change', e => { if (e.target.value) goTo(e.target.value); e.target.value = ''; canvas.focus() })

let cover = $('cover'), frames20 = 0, since = 0, shaded = 0, shadeX = NaN, shadeZ = NaN
if (query.has('shot')) { cover.remove(); cover = null }
// Add #fps or ?fps to the address to see how fast the city runs on your device.
const meter = query.has('fps') || location.hash === '#fps' ? $('fps') : null; if (meter) meter.hidden = false

// One bad frame must not end the city, and a lost graphics card should say so instead of freezing.
const stuck = () => { $('stuck').hidden = false; $('again').focus() }
$('again').addEventListener('click', () => location.reload()); canvas.addEventListener('webglcontextlost', stuck)
let warm = false, failed = 0
picture.ready(scene).catch(e => console.error(e)).finally(() => { warm = true; clock.getDelta() })
renderer.setAnimationLoop(() => {
  if (!warm) return
  try { frame(); failed = 0 } catch (e) { if (!failed++) console.error(e); if (failed === 60) stuck() }
})
function frame() {
  if (player.fixed && !query.has('view') && !query.has('shot') && [...keys].some(k => /^(Key[WASD]|Arrow)/.test(k))) { player.fixed = false; player.y = 0 }
  const real = clock.getDelta(), dt = Math.min(.05, real), t = clock.elapsedTime
  if (!document.hidden) picture.pace(real)
  if (t - streamed > (bike.on ? .2 : .4)) { streamed = t; stream(); lend(); label() }
  const on = (...k) => k.some(c => keys.has(c))
  let f = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown') - touch.y, s = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft') + touch.x
  const n = Math.max(1, Math.hypot(f, s)), v = (on('ShiftLeft', 'ShiftRight') ? 11 : 4.5) * dt / n
  if (bike.on && !leaving) {
    bike.drive(dt, THREE.MathUtils.clamp(f, -1, 1), THREE.MathUtils.clamp(s, -1, 1), on('Space') || rising); if (!bike.on) { if (garden.blocked(player.x, player.z)) { bike.start(); tell('There’s water below. Ride to the shore to get off.') } signs() }
  } else if (!player.fixed && !leaving) {
    const dx = (Math.sin(player.yaw) * -f + Math.cos(player.yaw) * s) * v, dz = (-Math.cos(player.yaw) * f - Math.sin(player.yaw) * s) * v
    if (dx && !blocked(player.x + dx, player.z)) player.x += dx
    if (dz && !blocked(player.x, player.z + dz)) player.z += dz
    const g = floor()
    if (on('Space') && player.y <= g + .02) player.fall = 5
    player.fall -= 14 * dt; player.y += player.fall * dt
    if (player.y <= g || (player.fall <= 0 && player.y - g < STEP * .6 && player.fall > -3)) { player.y = g; player.fall = 0 }
  }
  const to = pond.facing
  if (!to) watching = true
  else if (watching && !bike.on) {
    const far = Math.hypot(to.x - player.x, to.z - player.z), yaw = Math.atan2(player.x - to.x, player.z - to.z), pitch = Math.max(-1.2, Math.atan2(to.y - player.y - 1.68, far) - camera.fov * Math.PI / 180 * .27), k = 1 - Math.exp(-dt * 5)
    player.yaw += Math.atan2(Math.sin(yaw - player.yaw), Math.cos(yaw - player.yaw)) * k; player.pitch += (pitch - player.pitch) * k
  }
  draw(t, dt)
  look(); if (t > saidUntil) $('said').hidden = true
  canvas.dataset.ready = String([...built.keys()].filter(i => live.has(i)).every(i => live.get(i) && !live.get(i).loading))
  if (cover && (canvas.dataset.ready === 'true' || t > 12)) { const c = cover; cover = null; c.style.opacity = 0; setTimeout(() => c.remove(), 500) }
  if (meter) { frames20++; if (t - since > .5) { meter.textContent = `${Math.round(frames20 / (t - since))} frames a second, ${picture.level} quality at ${Math.round(picture.scale * 100)}%`; since = t; frames20 = 0 } }
}
let late = false
function draw(t, dt) {
  picture.near(bike.on ? bike.up > 6 ? 1 : .25 : .08)
  if (bike.on) bike.follow(t, dt, camera, (x, y, z) => !inside(x, y, z, .25, .3)); else { camera.position.set(player.x, player.y + 1.68, player.z); camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ') }
  const step = bike.on ? 12 : 4, sx = Math.round(player.x / step) * step, sz = Math.round(player.z / step) * step // Moves in steps, so shadow edges don't crawl.
  sun.target.position.set(sx, 0, sz); sun.position.set(sx + sky.at.x * 90, sky.at.y * 90, sz + sky.at.z * 90); sky.dome.position.set(player.x, 0, player.z)
  street.tick(t, player)
  let stirred = false
  for (const b of live.values()) if (b) { b.tick(t, dt); if (b.stirred) stirred = true }
  if (garden.stirred) stirred = true
  // Shadows are the same from one frame to the next unless something moved, so they are drawn only when needed.
  if (sx !== shadeX || sz !== shadeZ) { shadeX = sx; shadeZ = sz; renderer.shadowMap.needsUpdate = true } else if (stirred && Math.abs(t - shaded) > .08) renderer.shadowMap.needsUpdate = true; else if (stirred) late = true
  if (late && Math.abs(t - shaded) > .08) { late = false; renderer.shadowMap.needsUpdate = true }
  if (renderer.shadowMap.needsUpdate) shaded = t
  fade(dt)
  picture.render(t)
}
Object.assign(globalThis, { district: { player, live, frames, garden, renderer, picture, bike, ride, pond, street } }) // For previews and tests.
