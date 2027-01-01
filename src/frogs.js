// Eleven BlockFrogs are hiding in and around Central Park. Each one is a real frog: its looks come from a real Bitcoin block.
// They run themselves: they nod, hop about, notice you, and talk. Their words and hiding places are in frogs/frogs.json.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { chat } from './chat.js'

const LOAD = 70, DROP = 130, NOTICE = 7, REACH = 2.6, TURN = 5
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const near = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a))

/** `floor(x, z)` is the height of the ground, `free(x, z)` whether a frog could stand there. `talk` opens the conversation. */
export function makeFrogs(scene, { frogs, urls, player, floor, free, onMeet, ready = async () => {} }) {
  const met = new Set(); try { for (const h of JSON.parse(localStorage.getItem('orange-city-frogs') ?? '[]')) if (frogs.some(f => f.block === h)) met.add(h) } catch { /* A private window: start again each visit. */ }
  const spot = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }); { const g = spot.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(10,9,30,.62)'); q.addColorStop(.5, 'rgba(10,9,30,.34)'); q.addColorStop(1, 'rgba(10,9,30,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64) }
  const shadow = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(spot), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), disc = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const all = frogs.map((data, i) => {
    const [x, z] = data.at, f = { data, x, z, y: data.y ?? floor(x, z), turn: (data.turn ?? 0) * Math.PI / 180, face: (data.turn ?? 0) * Math.PI / 180, rest: 3 + i * 1.7 % 9, hops: 0, state: 'off' }
    f.solid = { at: [x, f.y + data.tall / 2, z], half: [data.tall * .34, data.tall / 2, data.tall * .34], on: false }
    return f
  })
  const talk = chat({ frogs, met, save() { try { localStorage.setItem('orange-city-frogs', JSON.stringify([...met])) } catch { /* Same. */ } }, onMeet })

  async function load(f) {
    f.state = 'loading'
    try {
      const { scene: body, animations } = await loader.loadAsync(urls[f.data.block])
      // At night these had nothing to reflect and turned into black holes. They're green shades, so they look green: solid lenses that catch the sky, in a brighter green frame.
      body.traverse(o => { for (const m of o.isMesh ? [o.material].flat() : []) {
        if (m.name === 'glass') { m.color.set('#12a457'); m.metalness = .55; m.roughness = .12; m.iridescence = 0; m.emissive.set('#0b7a3e'); m.emissiveIntensity = .09; m.envMap = scene.environment; m.envMapIntensity = 2.4 }
        else if (m.name === 'plastic') { m.emissive.set('#19c46a'); m.emissiveIntensity = .11; m.envMap = scene.environment; m.envMapIntensity = 1.4 }
      } })
      await ready(body)
      if (f.state !== 'loading') return
      f.root = new THREE.Group(); f.root.add(body); f.mixer = new THREE.AnimationMixer(body)
      const clip = n => f.mixer.clipAction(animations.find(a => a.name === n)); f.idle = clip('idle'); f.walk = clip('walk'); f.idle.time = f.rest % 4; f.idle.play(); f.walk.play().setEffectiveWeight(0); f.walk.paused = true
      body.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.receiveShadow = true } })
      f.shade = new THREE.Mesh(disc, shadow); f.shade.scale.setScalar(f.data.tall * 1.25); f.shade.position.y = .02; f.root.add(f.shade)
      scene.add(f.root); f.solid.on = true; f.state = 'on'
    } catch (e) { f.state = 'off'; f.again = 20; console.error(`BlockFrog ${f.data.block}:`, e) }
  }
  function drop(f) {
    if (f.state === 'on') { scene.remove(f.root); f.mixer.stopAllAction(); f.root.traverse(o => { if (o.isMesh && o !== f.shade) { o.geometry.dispose(); for (const m of [o.material].flat()) { for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); m.dispose() } } }); f.solid.on = false }
    f.state = 'off'; f.root = f.mixer = null
  }
  /** One hop is one turn of the walk clip. The clip jumps on the spot, so the world moves the frog along. */
  const HOP = 5 / 6
  function hop(f, n) { f.hops = n; f.hop = 0; f.walk.reset(); f.walk.paused = false; f.idle.setEffectiveWeight(0); f.walk.setEffectiveWeight(1).play() }
  function settle(f) { f.hops = 0; f.walk.paused = true; f.walk.setEffectiveWeight(0); f.idle.setEffectiveWeight(1) }
  function live(f, dt) {
    const d = Math.hypot(player.x - f.x, player.z - f.z), chatting = talk.with === f.data.block
    if (d < NOTICE || chatting) { f.face = Math.atan2(player.x - f.x, player.z - f.z); if (!f.saw) { f.saw = true; if (!f.hops) hop(f, 1); f.still = true } f.rest = 4 } else { f.saw = false; f.rest -= dt }
    // Left alone, it hops to another spot near its hiding place now and then.
    if (!f.hops && f.rest < 0 && f.data.roam) {
      f.rest = 9 + Math.random() * 16
      f.solid.on = false // It isn't in its own way.
      for (let k = 0; k < 8; k++) { const a = Math.random() * 6.28, r = Math.random() * f.data.roam, x = f.data.at[0] + Math.cos(a) * r, z = f.data.at[1] + Math.sin(a) * r, far = Math.hypot(x - f.x, z - f.z); if (far < .4 || !free(x, z) || !free((x + f.x) / 2, (z + f.z) / 2)) continue; f.face = Math.atan2(x - f.x, z - f.z); f.still = false; f.go = { x, z }; f.wait = Math.max(1, Math.round(far / (1.56 * f.data.tall))); break }
      f.solid.on = true
    }
    const turn = near(f.turn, f.face); f.turn += Math.sign(turn) * Math.min(Math.abs(turn), TURN * dt)
    if (f.wait && Math.abs(turn) < .15 && !f.hops) { f.step = { x: (f.go.x - f.x) / f.wait, z: (f.go.z - f.z) / f.wait }; hop(f, f.wait); f.wait = 0 }
    if (f.hops) {
      f.hop += dt
      if (!f.still) { f.x += f.step.x * dt / HOP; f.z += f.step.z * dt / HOP }
      if (f.hop >= HOP) { f.hop -= HOP; if (!--f.hops) settle(f) }
    }
    f.y = f.data.y ?? floor(f.x, f.z); f.root.position.set(f.x, f.y, f.z); f.root.rotation.y = f.turn; f.solid.at[0] = f.x; f.solid.at[2] = f.z; f.solid.at[1] = f.y + f.data.tall / 2
    f.mixer.update(dt)
  }
  return {
    /** Where the frog you're talking to has its head, so the view can keep it in sight above the words. */
    get facing() { const f = all.find(f => f.data.block === talk.with); return f && { x: f.x, y: f.y + f.data.tall * .55, z: f.z } },
    all, met, talk, solids: all.map(f => f.solid),
    interactions: all.map(f => ({ get at() { return [f.x, f.y + .6, f.z] }, get reach() { return f.state === 'on' && talk.with === null ? f.data.reach ?? REACH : -9 }, prompt: 'Say hi', action: 'talk', talk() { talk.open(f.data); if (f.state === 'on' && !f.hops) { f.still = true; hop(f, 1) } } })),
    tick(t, dt) {
      for (const f of all) {
        const d = Math.hypot(player.x - f.x, player.z - f.z)
        if (f.again > 0) f.again -= dt
        if (f.state === 'off' && d < LOAD && !(f.again > 0)) load(f); else if (f.state !== 'off' && d > DROP) drop(f); else if (f.state === 'on') live(f, dt)
        if (talk.with === f.data.block && d > (f.data.reach ?? REACH) + 4) talk.close()
      }
    },
  }
}
