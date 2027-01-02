// Turns a checked parcel.json into three.js objects. Text is only ever drawn or set as plain text.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { signWidth, turnedHalf } from './parcel.js'
import { dress, dressMany } from './surface.js'

const rad = v => v * Math.PI / 180
const shapes = {
  box: new THREE.BoxGeometry(1, 1, 1), cylinder: new THREE.CylinderGeometry(.5, .5, 1, 24), cone: new THREE.ConeGeometry(.5, 1, 24),
  sphere: new THREE.SphereGeometry(.5, 24, 16), torus: new THREE.TorusGeometry(.4, .1, 12, 32), plane: new THREE.PlaneGeometry(1, 1),
}
/** Puts still parts that share a surface into one mesh. */
function merge(list, material) {
  const size = list.reduce((n, q) => { const g = shapes[q.shape]; return [n[0] + g.attributes.position.count, n[1] + g.index.count] }, [0, 0])
  const at = {}, put = (name, n) => at[name] = new Float32Array(size[0] * n), pos = put('position', 3), nor = put('normal', 3), col = put('color', 3), aAt = put('aAt', 3), aUp = put('aUp', 3), aSize = put('aSize', 3), aTurn = put('aTurn', 4), aFin = put('aFin', 4), index = new Uint32Array(size[1])
  const v = new THREE.Vector3(), n = new THREE.Vector3(), s = new THREE.Vector3(), r = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color()
  let k = 0, j = 0
  for (const q of list) {
    const g = shapes[q.shape], P = g.attributes.position, N = g.attributes.normal, clean = q.glow || q.shape === 'plane'
    s.set(...(q.shape === 'plane' ? [q.size[0], q.size[1], 1] : q.size)); r.setFromEuler(e.set(...(q.turn ?? [0, 0, 0]).map(rad))); c.set(q.color)
    const fin = [q.rough ?? .75, q.metal ?? 0, !clean && q.shape === 'box' ? Math.min(.045, Math.min(...q.size) * .22) : 0, q.glow ?? 0]
    for (let i = 0; i < g.index.count; i++) index[j++] = k + g.index.getX(i)
    for (let i = 0; i < P.count; i++, k++) {
      v.fromBufferAttribute(P, i).multiply(s); v.toArray(aAt, k * 3); n.fromBufferAttribute(N, i).divide(s).normalize(); n.toArray(aUp, k * 3)
      v.applyQuaternion(r); pos[k * 3] = v.x + q.at[0]; pos[k * 3 + 1] = v.y + q.at[1]; pos[k * 3 + 2] = v.z + q.at[2]; n.applyQuaternion(r).toArray(nor, k * 3)
      c.toArray(col, k * 3); s.toArray(aSize, k * 3); r.toArray(aTurn, k * 4); aFin.set(fin, k * 4)
    }
  }
  const g = new THREE.BufferGeometry().setIndex(new THREE.BufferAttribute(index, 1))
  for (const [name, a] of Object.entries(at)) g.setAttribute(name, new THREE.BufferAttribute(a, name === 'aTurn' || name === 'aFin' ? 4 : 3))
  const m = new THREE.Mesh(g, material); m.castShadow = m.receiveShadow = true; return m
}
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)

/** `ready` gets a model's materials built before it's shown. */
export function buildParcel(p, fileUrl, ready = async () => {}, load = url => loader.loadAsync(url)) {
  const root = new THREE.Group(), named = new Map(), moving = [], solids = [], own = [], still = new Map(), lights = []
  let gone = false, waiting = 0, changed = true
  const add = (object, q) => {
    object.position.set(...q.at)
    root.add(object)
    if (q.id) named.set(q.id, object)
    if (q.motion) moving.push({ object, ...q.motion, y: q.at[1], turn: object.rotation.clone(), scale: object.scale.clone() })
    object.userData.solids = []
    return object
  }
  for (const q of p.parts ?? []) {
    // Parts that never move, open or let light through are drawn together.
    if (!q.id && !q.motion && (q.opacity ?? 1) === 1) {
      const key = q.shape === 'plane' ? 'plane' : q.glow ? 'glow' : q.surface ?? (q.metal > .5 ? 'metal' : 'plain')
      still.has(key) ? still.get(key).push(q) : still.set(key, [q])
      if (q.solid !== false) solids.push({ at: q.at, half: turnedHalf(q.size, q.turn), on: true })
      continue
    }
    const material = new THREE.MeshStandardMaterial({
      color: q.color, roughness: q.rough ?? .75, metalness: q.metal ?? 0, emissive: q.glow ? q.color : '#000000', emissiveIntensity: q.glow ?? 0,
      transparent: (q.opacity ?? 1) < 1, opacity: q.opacity ?? 1, side: q.shape === 'plane' ? THREE.DoubleSide : THREE.FrontSide,
    })
    // Every solid part gets a surface, and boxes get softened corners. Glowing and see-through parts stay clean.
    if (material.opacity === 1 && !q.glow && q.shape !== 'plane') dress(material, q.surface ?? (q.metal > .5 ? 'metal' : 'plain'), { size: q.size, edge: q.shape === 'box' ? Math.min(.045, Math.min(...q.size) * .22) : 0 })
    own.push(material)
    const mesh = new THREE.Mesh(shapes[q.shape], material)
    mesh.scale.set(...(q.shape === 'plane' ? [q.size[0], q.size[1], 1] : q.size))
    if (q.turn) mesh.rotation.set(...q.turn.map(rad))
    mesh.castShadow = mesh.receiveShadow = material.opacity === 1
    add(mesh, q)
    if (q.solid !== false) {
      const s = { at: q.at, half: turnedHalf(q.size, q.turn), on: true }
      solids.push(s); mesh.userData.solids.push(s)
    }
  }
  for (const [key, list] of still) {
    const material = dressMany(key === 'plane' || key === 'glow' ? null : key, key === 'plane' ? THREE.DoubleSide : THREE.FrontSide), mesh = merge(list, material)
    own.push(material, mesh.geometry); root.add(mesh)
  }
  for (const s of p.solids ?? []) solids.push({ at: s.at, half: s.size.map(v => v / 2), on: true })
  // Each model file is loaded once. Every place it's used gets its own copy to move, with the same shapes and textures.
  const files = new Map(), fetched = file => {
    if (!files.has(file)) files.set(file, load(fileUrl(file)).then(async ({ scene }) => {
      scene.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true })
      await ready(scene)
      if (gone) dispose(scene)
      return scene
    }))
    return files.get(file)
  }
  for (const q of p.models ?? []) {
    const holder = new THREE.Group()
    holder.scale.setScalar(q.scale ?? 1); holder.rotation.y = rad(q.turn ?? 0)
    add(holder, q)
    waiting++
    fetched(q.file).then(scene => { if (!gone) holder.add(clone(scene)) })
      .catch(error => console.error(`Parcel ${p.parcel}: could not load ${q.file}`, error)).finally(() => { waiting--; changed = true })
  }
  // The city has a few real lights and lends them to whichever of these are nearest.
  for (const q of p.lights ?? []) { const o = new THREE.Object3D(); o.position.set(...q.at); root.add(o); lights.push({ o, color: new THREE.Color(q.color), power: q.power, reach: q.reach }) }
  for (const q of p.signs ?? []) {
    const s = sign(q); own.push(s.material, s.material.map, s.geometry)
    s.position.set(...q.at); s.rotation.y = rad(q.turn ?? 0); root.add(s)
  }
  return {
    /** True while a model is still loading. */
    get loading() { return waiting > 0 },
    /** True if shadows need drawing again: something moves, opened or just arrived. */
    get stirred() { const s = changed || moving.length > 0; changed = false; return s },
    root, solids, lights, interactions: p.interactions ?? [], sounds: p.sounds ?? [],
    use(q) {
      const o = named.get(q.target)
      if (!o) return
      changed = true
      if (q.action === 'toggle') { o.visible = !o.visible; for (const s of o.userData.solids) s.on = o.visible }
      if (q.action === 'open') { // Slides up like a shutter, and back down on the next use.
        o.userData.open = !o.userData.open
        for (const s of o.userData.solids) s.on = !o.userData.open
      }
    },
    tick(t, dt) {
      for (const o of named.values()) if (o.userData.open !== undefined) {
        o.userData.lift ??= { from: o.position.y, now: 0 }
        const want = o.userData.open ? Math.max(2.2, o.scale.y * .92) : 0, l = o.userData.lift
        if (Math.abs(want - l.now) > .01) changed = true
        l.now += (want - l.now) * Math.min(1, dt * 5); o.position.y = l.from + l.now
      }
      for (const m of moving) {
        const a = t * (m.speed ?? 1), n = m.amount ?? .2
        if (m.type === 'spin') m.object.rotation.y = m.turn.y + a
        if (m.type === 'bob') m.object.position.y = m.y + Math.sin(a * 2) * n
        if (m.type === 'sway') m.object.rotation.z = m.turn.z + Math.sin(a * 1.6) * n * .4
        if (m.type === 'pulse') m.object.scale.copy(m.scale).multiplyScalar(1 + Math.sin(a * 2.4) * n)
      }
    },
    dispose() { gone = true; for (const f of files.values()) f.then(dispose, () => {}); for (const o of own) o.dispose(); root.removeFromParent() },
  }
}

function dispose(root) {
  root.traverse(o => {
    if (!o.isMesh) return
    o.geometry.dispose()
    for (const m of [o.material].flat()) { for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); m.dispose() }
  })
}

function sign(q) {
  const w = signWidth(q), c = document.createElement('canvas'), px = Math.min(128, 1600 / (w / q.height))
  c.height = Math.ceil(px); c.width = Math.ceil(px * w / q.height)
  const g = c.getContext('2d')
  if (q.back) { g.fillStyle = q.back; g.fillRect(0, 0, c.width, c.height) }
  g.fillStyle = q.color; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.font = `650 ${px * .72}px system-ui, sans-serif`
  g.fillText(q.text, c.width / 2, c.height * .53, c.width * .94)
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4
  return new THREE.Mesh(new THREE.PlaneGeometry(w, q.height), new THREE.MeshBasicMaterial({ map, transparent: !q.back, side: THREE.DoubleSide, toneMapped: false }))
}
