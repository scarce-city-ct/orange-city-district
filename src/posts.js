// Street lamps: where they stand and what they look like. Orange City's own design, a slice of orange on a slim post.
// They stand in the public edge, tight against the build area, so the street, every entrance and every drop pad stay clear.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { LOT, PAD } from './layout.js'

export const POST = { tall: 4.75, radius: .09, gap: .45, apart: 14, door: 4 } // metres
export const AMBER = '#ff9a3d'

/** Spots for the lamps, as [{ x, z, turn }]. `keep` holds the parcels that are park, which have lamps of their own. */
export function lampSpots(squares, frames, keep) {
  const cells = new Map(), grid = new Map(), out = [], key = (x, z) => `${x},${z}`
  squares.forEach((q, i) => { for (let a = 0; a < q.s; a++) for (let b = 0; b < q.s; b++) cells.set(key(q.x + a, q.y + b), i) })
  // True in front of any entrance, on either side of the street.
  const door = (x, z) => { const cx = Math.floor(x / LOT), cz = Math.floor(z / LOT), seen = new Set(); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) seen.add(cells.get(key(cx + a, cz + b))); seen.delete(undefined)
    return [...seen].some(i => { const f = frames[i], across = Math.abs(x - f.cx), out = (z - f.cz) * f.dir - f.build / 2; return across < Math.max(POST.door, PAD) && out > -1 && out < 9 }) }
  const close = (x, z) => { const a = Math.floor(x / POST.apart), b = Math.floor(z / POST.apart); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const p of grid.get(key(a + i, b + j)) ?? []) if (Math.hypot(p.x - x, p.z - z) < POST.apart) return true; return false }
  const order = squares.map((q, i) => i).filter(i => squares[i].s > 1 && !keep.has(i)).sort((a, b) => squares[b].s - squares[a].s || a - b)
  for (const i of order) { const f = frames[i], h = f.build / 2, e = h + POST.gap, c = h - 1.2
    for (const [a, b, turn] of [[-c, e, 0], [c, e, 0], [-e, 0, Math.PI / 2], [e, 0, Math.PI / 2], [-c, -e, 0], [c, -e, 0]]) {
      const x = f.cx + a * f.dir, z = f.cz + b * f.dir; if (door(x, z) || close(x, z)) continue
      const p = { x, z, turn }, k = key(Math.floor(x / POST.apart), Math.floor(z / POST.apart)); out.push(p); grid.has(k) ? grid.get(k).push(p) : grid.set(k, [p]) } }
  return out
}

/** Draws them, in 96 m tiles so the ones you can't see cost nothing. */
export function makePosts(scene, spots, level) {
  const y = POST.tall, pole = mergeGeometries([new THREE.CylinderGeometry(.05, .075, y - .4, 8).translate(0, (y - .4) / 2, 0), new THREE.CylinderGeometry(.13, .15, .22, 10).translate(0, .11, 0), new THREE.TorusGeometry(.5, .035, 6, 28).translate(0, y, 0)])
  // Rind, then six segments.
  const slice = mergeGeometries([new THREE.TorusGeometry(.43, .03, 6, 28), ...Array.from({ length: 6 }, (_, i) => new THREE.CylinderGeometry(.33, .33, .03, 5, 1, false, .1, Math.PI / 3 - .2).rotateX(Math.PI / 2).translate(.045, 0, 0).rotateZ(i * Math.PI / 3 + Math.PI / 3))].map(g => g.index ? g.toNonIndexed() : g)).translate(0, y, 0)
  const dark = new THREE.MeshStandardMaterial({ color: '#23242f', roughness: .5, metalness: .6 }), lit = new THREE.MeshStandardMaterial({ color: '#000000', emissive: AMBER, emissiveIntensity: 2.3 })
  const by = new Map(), m = new THREE.Matrix4(), FAR = { high: 300, mid: 240, low: 160 }[level], tiles = []
  for (const p of spots) { const k = `${Math.floor(p.x / 96)},${Math.floor(p.z / 96)}`; by.has(k) ? by.get(k).push(p) : by.set(k, [p]) }
  for (const list of by.values()) for (const [g, mat] of [[pole, dark], [slice, lit]]) { const o = new THREE.InstancedMesh(g, mat, list.length); list.forEach((p, i) => o.setMatrixAt(i, m.makeRotationY(p.turn).setPosition(p.x, 0, p.z))); o.castShadow = false; o.computeBoundingSphere(); scene.add(o); tiles.push(o) }
  const solids = []
  return {
    spots, tiles, solids,
    /** Keeps only the posts near you in the list that stops you, so walking stays quick. */
    near(x, z) { solids.length = 0; for (const p of spots) if (Math.abs(p.x - x) < 24 && Math.abs(p.z - z) < 24) solids.push({ at: [p.x, y / 2, p.z], half: [POST.radius, y / 2, POST.radius], on: true }); for (const o of tiles) o.visible = Math.hypot(o.boundingSphere.center.x - x, o.boundingSphere.center.z - z) - o.boundingSphere.radius < FAR },
  }
}
