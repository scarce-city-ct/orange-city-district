import * as THREE from 'three'
import district from '../district/district.json'
import { portals } from '../district/portals.json'
import { EDGE, expandSides, LOT, OPEN_SIDE, pack, PAD, parcelFrame } from './layout.js'
import { buildParcel } from './build.js'

const designs = import.meta.glob(['../parcels/*/parcel.json', '!../parcels/_template/**'], { import: 'default' })
const openDesigns = import.meta.glob('../open/*/parcel.json', { import: 'default' })
const urls = import.meta.glob(['../parcels/*/*.{glb,mp3}', '../open/*/*.{glb,mp3}'], { query: '?url', import: 'default', eager: true })
const built = new Map(Object.entries(designs).map(([f, load]) => [Number(f.split('/').at(-2)), load]))
const query = new URLSearchParams(location.search)
const { squares, width, height } = pack(expandSides(district))
const park = new Set(district.park), first = new Set(district.first), turned = new Set(district.turned)
// An open call build has no parcel yet, so ?open=<name> tries it on an empty one beside the park.
const TRY = district.first.find(i => squares[i].s === OPEN_SIDE && !built.has(i)) ?? 0, tried = query.get('open')?.toLowerCase(), tryLoad = openDesigns[`../open/${tried}/parcel.json`]
if (tryLoad) built.set(TRY, tryLoad)
const folderOf = i => i === TRY && tryLoad ? `../open/${tried}` : `../parcels/${i}`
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
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: query.has('shot') })
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.shadowMap.enabled = true
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(68, 1, .08, 700)
scene.background = new THREE.Color('#8a6374'); scene.fog = new THREE.Fog('#8a6374', 70, 460)
scene.add(new THREE.HemisphereLight('#d9cbe6', '#7a5a48', 2.6))
const sun = new THREE.DirectionalLight('#ffc48a', 3)
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .06
Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 160 })
scene.add(sun, sun.target)

// Street, then one instanced draw each for the lots and drop pads. Park parcels join up into one lawn.
const street = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.MeshStandardMaterial({ color: '#4a4450', roughness: .92 }))
street.rotation.x = -Math.PI / 2; street.receiveShadow = true; scene.add(street)
const flat = (count, color, y) => {
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color, roughness: .85 }), count)
  m.receiveShadow = true; m.position.y = y; m.frustumCulled = false; scene.add(m); return m
}
const lots = flat(frames.length, '#ffffff', .012), pads = flat(frames.length, '#c9702a', .008), mat = new THREE.Matrix4()
frames.forEach((f, i) => {
  const lawn = park.has(i), w = lawn ? f.size : f.build, pad = lawn ? 0 : PAD * .8
  lots.setMatrixAt(i, mat.makeScale(w, 1, w).setPosition(f.cx, 0, f.cz))
  lots.setColorAt(i, new THREE.Color(lawn ? '#4f7a45' : first.has(i) ? '#8a6a4c' : '#6d6470'))
  pads.setMatrixAt(i, mat.makeScale(pad, 1, pad).setPosition(f.cx, 0, f.cz + f.dir * (f.size / 2 - EDGE / 2)))
})

const live = new Map(), LOAD = 110, DROP = 140
let sounds
function stream() {
  for (const [i, load] of built) {
    const f = frames[i]
    if (!f) continue
    const d = Math.max(0, Math.hypot(player.x - f.cx, player.z - f.cz) - f.size / 2)
    if (d < LOAD && !live.has(i)) {
      live.set(i, null)
      load().then(p => {
        const b = buildParcel(p, name => urls[`${folderOf(i)}/${name}`])
        b.root.position.set(f.cx, 0, f.cz); if (f.dir < 0) b.root.rotation.y = Math.PI
        scene.add(b.root)
        if (p.ground && !park.has(i)) { lots.setColorAt(i, new THREE.Color(p.ground)); lots.instanceColor.needsUpdate = true }
        live.set(i, { ...b, p, f, index: i })
        if (sounds) sounds.add(live.get(i))
      }).catch(e => console.error(`Parcel ${i}:`, e))
    } else if (d > DROP && live.get(i)) { sounds?.remove(live.get(i)); live.get(i).dispose(); live.delete(i) }
  }
}

const wanted = Number((tryLoad && TRY) ?? query.get('parcel') ?? [...built.keys()].sort((a, b) => a - b)[0] ?? 1)
const start = frames[wanted] ?? frames[0], R = .35, STEP = .55
const player = { x: start.cx, y: 0, z: start.cz + start.dir * (start.size / 2 + 5), fall: 0, yaw: start.dir < 0 ? Math.PI : 0, pitch: .05 }
if (query.has('view')) { const [x, y, z, yaw, pitch] = query.get('view').split(',').map(Number); Object.assign(player, { x: start.cx + x * start.dir, y, z: start.cz + z * start.dir, yaw: yaw * Math.PI / 180 + (start.dir < 0 ? Math.PI : 0), pitch: pitch * Math.PI / 180, fixed: true }) }

function near(fn) {
  for (const b of live.values()) if (b && Math.abs(player.x - b.f.cx) < b.f.size / 2 + 4 && Math.abs(player.z - b.f.cz) < b.f.size / 2 + 4) for (const s of b.solids) if (s.on && fn(s, (player.x - b.f.cx) * b.f.dir, (player.z - b.f.cz) * b.f.dir, b)) return true
  return false
}
const blocked = (x, z) => { const px = player.x, pz = player.z; player.x = x; player.z = z
  const hit = near((s, lx, lz) => Math.abs(lx - s.at[0]) < s.half[0] + R && Math.abs(lz - s.at[2]) < s.half[2] + R && s.at[1] + s.half[1] > player.y + STEP && s.at[1] - s.half[1] < player.y + 1.75)
  player.x = px; player.z = pz; return hit }
const floor = () => { let y = 0; near((s, lx, lz) => { const t = s.at[1] + s.half[1]; if (Math.abs(lx - s.at[0]) < s.half[0] + R * .6 && Math.abs(lz - s.at[2]) < s.half[2] + R * .6 && t <= player.y + STEP + .01) y = Math.max(y, t) }); return y }

const keys = new Set(), touch = { move: null, look: null, x: 0, y: 0 }
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey) return; keys.add(e.code); if (e.code === 'Space') e.preventDefault(); if (e.code === 'KeyE' && !e.repeat) use(); listen() })
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear())
canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture(e.pointerId); canvas.focus(); listen()
  if (e.pointerType === 'touch') { $('keys').textContent = 'Left side to walk, right side to look'; if (e.clientX < innerWidth / 2 && !touch.move) return touch.move = { id: e.pointerId, x: e.clientX, y: e.clientY } }
  touch.look = { id: e.pointerId, x: e.clientX, y: e.clientY }
})
canvas.addEventListener('pointermove', e => {
  if (touch.move?.id === e.pointerId) { touch.x = THREE.MathUtils.clamp((e.clientX - touch.move.x) / 50, -1, 1); touch.y = THREE.MathUtils.clamp((e.clientY - touch.move.y) / 50, -1, 1) }
  if (touch.look?.id !== e.pointerId) return
  player.yaw += (e.clientX - touch.look.x) * .004; player.pitch = THREE.MathUtils.clamp(player.pitch + (e.clientY - touch.look.y) * .004, -1.4, 1.4)
  touch.look.x = e.clientX; touch.look.y = e.clientY
})
const up = e => { if (touch.move?.id === e.pointerId) { touch.move = null; touch.x = touch.y = 0 } if (touch.look?.id === e.pointerId) touch.look = null }
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); $('use').addEventListener('click', () => use())

function listen() {
  if (sounds) return
  const listener = new THREE.AudioListener(); camera.add(listener)
  const loader = new THREE.AudioLoader()
  sounds = {
    add(b) { b.audio = new Map(); for (const s of b.p.sounds ?? []) loader.loadAsync(urls[`${folderOf(b.index)}/${s.file}`]).then(buffer => {
      if (!live.get(b.index)) return
      const a = new THREE.PositionalAudio(listener).setBuffer(buffer).setRefDistance(2).setMaxDistance(s.reach).setDistanceModel('linear').setVolume(s.volume ?? .6).setLoop(s.loop ?? true)
      a.position.set(...s.at); b.root.add(a); b.audio.set(s.id, a); if (s.loop ?? true) a.play() }, console.error) },
    remove(b) { for (const a of b.audio?.values() ?? []) { if (a.isPlaying) a.stop(); a.disconnect() } },
  }
  for (const b of live.values()) if (b) sounds.add(b)
}

let target, saidUntil = 0, leaving
// Every way out of the city says where it goes first, and opens beside it.
function offer(p) {
  leaving = p; $('leave').hidden = !p
  if (!p) return canvas.focus()
  $('leave-where').textContent = `Leave for ${p.name}?`; $('leave-host').textContent = `Opens ${new URL(p.url).host} in a new tab`; $('leave-go').href = p.url; $('leave-go').focus()
}
$('leave-stay').addEventListener('click', () => offer()); $('leave-go').addEventListener('click', () => setTimeout(offer))
addEventListener('keydown', e => { if (e.code === 'Escape' && leaving) offer() })
function look() {
  target = undefined; let best = Infinity
  for (const b of live.values()) for (const q of b?.interactions ?? []) {
    const d = Math.hypot((player.x - b.f.cx) * b.f.dir - q.at[0], player.y + 1 - q.at[1], (player.z - b.f.cz) * b.f.dir - q.at[2])
    if (d < q.reach + 1 && d < best) { best = d; target = { b, q } }
  }
  $('prompt').hidden = !target || !!leaving; if (target) $('prompt').textContent = `E  ${target.q.prompt}`
  $('use').hidden = !(target && matchMedia('(pointer: coarse)').matches)
}
function use() {
  if (!target || leaving) return
  const { b, q } = target
  if (q.action === 'portal') { const p = portals[q.target]; if (p?.parcel === b.index) { keys.clear(); offer(p) } return }
  if (q.action === 'say') { $('said').textContent = q.text; $('said').hidden = false; saidUntil = clock.elapsedTime + 6 }
  else if (q.action === 'sound') { const a = b.audio?.get(q.target); if (a) a.isPlaying ? a.pause() : a.play() }
  else b.use(q)
}

let where = -2
function label() {
  const i = parcelAt(player.x, player.z)
  if (i === where && (!built.has(i) || live.get(i)?.told)) return
  where = i; const p = live.get(i)?.p
  if (p) live.get(i).told = true
  $('name').textContent = i < 0 ? 'Edge of the district' : p ? p.name : park.has(i) ? 'Central Park' : `Parcel ${i}`
  $('by').textContent = i < 0 ? '' : p ? `${p.parcel === 'open' ? 'Open call' : `Parcel ${i}`}, built by ${p.builder}` : park.has(i) ? 'Public space' : first.has(i) ? 'Reserved for one of the first 21 builders' : 'Not built yet'
  $('about').textContent = p?.about ?? ''
}

function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix() }
addEventListener('resize', resize); resize()

const clock = new THREE.Clock(); let streamed = -1
renderer.setAnimationLoop(() => {
  const dt = Math.min(.05, clock.getDelta()), t = clock.elapsedTime
  if (t - streamed > .4) { streamed = t; stream(); label() }
  const on = (...k) => k.some(c => keys.has(c))
  let f = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown') - touch.y, s = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft') + touch.x
  const n = Math.max(1, Math.hypot(f, s)), v = (on('ShiftLeft', 'ShiftRight') ? 11 : 4.5) * dt / n
  if (!player.fixed && !leaving) {
    const dx = (Math.sin(player.yaw) * -f + Math.cos(player.yaw) * s) * v, dz = (-Math.cos(player.yaw) * f - Math.sin(player.yaw) * s) * v
    if (dx && !blocked(player.x + dx, player.z)) player.x += dx
    if (dz && !blocked(player.x, player.z + dz)) player.z += dz
    const g = floor()
    if (on('Space') && player.y <= g + .02) player.fall = 5
    player.fall -= 14 * dt; player.y += player.fall * dt
    if (player.y <= g || (player.fall <= 0 && player.y - g < STEP * .6 && player.fall > -3)) { player.y = g; player.fall = 0 }
  }
  camera.position.set(player.x, player.y + 1.68, player.z); camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ')
  sun.target.position.set(player.x, 0, player.z); sun.position.set(player.x - 42, 58, player.z + 34)
  street.position.set(player.x, 0, player.z)
  for (const b of live.values()) b?.tick(t, dt)
  look(); if (t > saidUntil) $('said').hidden = true
  renderer.render(scene, camera)
  canvas.dataset.ready = String([...built.keys()].filter(i => live.has(i)).every(i => live.get(i)))
})
Object.assign(globalThis, { district: { player, live, frames } }) // For previews and tests.
