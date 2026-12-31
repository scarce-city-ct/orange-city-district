// Turns a checked parcel.json into three.js objects. Text is only ever drawn or set as plain text.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { signWidth, turnedHalf } from './parcel.js'
import { dress } from './surface.js'

const rad = v => v * Math.PI / 180
const shapes = {
  box: new THREE.BoxGeometry(1, 1, 1), cylinder: new THREE.CylinderGeometry(.5, .5, 1, 24), cone: new THREE.ConeGeometry(.5, 1, 24),
  sphere: new THREE.SphereGeometry(.5, 24, 16), torus: new THREE.TorusGeometry(.4, .1, 12, 32), plane: new THREE.PlaneGeometry(1, 1),
}
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)

export function buildParcel(p, fileUrl) {
  const root = new THREE.Group(), named = new Map(), moving = [], solids = [], own = []
  let gone = false
  const add = (object, q) => {
    object.position.set(...q.at)
    root.add(object)
    if (q.id) named.set(q.id, object)
    if (q.motion) moving.push({ object, ...q.motion, y: q.at[1], turn: object.rotation.clone(), scale: object.scale.clone() })
    object.userData.solids = []
    return object
  }
  for (const q of p.parts ?? []) {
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
  for (const s of p.solids ?? []) solids.push({ at: s.at, half: s.size.map(v => v / 2), on: true })
  for (const q of p.models ?? []) {
    const holder = new THREE.Group()
    holder.scale.setScalar(q.scale ?? 1); holder.rotation.y = rad(q.turn ?? 0)
    add(holder, q)
    loader.loadAsync(fileUrl(q.file)).then(({ scene }) => {
      if (gone) return dispose(scene)
      scene.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true })
      holder.add(scene)
    }, error => console.error(`Parcel ${p.parcel}: could not load ${q.file}`, error))
  }
  for (const q of p.lights ?? []) { const l = new THREE.PointLight(q.color, q.power, q.reach); l.position.set(...q.at); root.add(l) }
  for (const q of p.signs ?? []) {
    const s = sign(q); own.push(s.material, s.material.map, s.geometry)
    s.position.set(...q.at); s.rotation.y = rad(q.turn ?? 0); root.add(s)
  }
  return {
    root, solids, interactions: p.interactions ?? [], sounds: p.sounds ?? [],
    use(q) {
      const o = named.get(q.target)
      if (!o) return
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
    dispose() { gone = true; for (const h of root.children) if (h.isGroup) dispose(h); for (const o of own) o.dispose(); root.removeFromParent() },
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
