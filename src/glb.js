// Reads the header and JSON of a .glb without running or rendering anything.
// Returns { problems, triangles, textures, min, max }.
export function inspectGlb(bytes) {
  const problems = [], none = { problems, triangles: 0, textures: 0, min: null, max: null }
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (bytes.length < 20 || v.getUint32(0, true) !== 0x46546c67) return { ...none, problems: ['is not a GLB file'] }
  if (v.getUint32(4, true) !== 2) return { ...none, problems: ['must be glTF version 2'] }
  if (v.getUint32(8, true) !== bytes.length) return { ...none, problems: ['is cut off or has extra data after the end'] }
  const len = v.getUint32(12, true)
  if (v.getUint32(16, true) !== 0x4e4f534a || 20 + len > bytes.length) return { ...none, problems: ['has a broken header'] }
  let g
  try { g = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + len))) } catch { return { ...none, problems: ['has unreadable contents'] } }

  const binAt = 20 + len, bin = binAt + 8 <= bytes.length && v.getUint32(binAt + 4, true) === 0x004e4942
    ? bytes.subarray(binAt + 8, binAt + 8 + v.getUint32(binAt, true)) : new Uint8Array()
  for (const x of [...(g.buffers ?? []), ...(g.images ?? [])]) if (x.uri !== undefined) problems.push('loads an outside file. Pack everything into the GLB')
  // The site loads plain GLB. Meshopt is allowed; Draco and KTX2 would need extra decoders.
  const okExt = new Set(['EXT_meshopt_compression', 'KHR_mesh_quantization', 'KHR_materials_emissive_strength', 'KHR_materials_unlit', 'KHR_texture_transform', 'EXT_texture_webp', 'KHR_materials_clearcoat', 'KHR_materials_transmission', 'KHR_materials_ior', 'KHR_materials_specular'])
  for (const e of g.extensionsRequired ?? []) if (!okExt.has(e)) problems.push(`needs the extension ${e}, which the site does not load`)
  if (g.animations?.length) problems.push('has baked animations. Use a motion from the menu instead')
  if (g.skins?.length) problems.push('has a skeleton. Export it as a plain mesh')
  if (g.cameras?.length || g.extensions?.KHR_lights_punctual) problems.push('has cameras or lights inside. Put lights in parcel.json')

  const acc = g.accessors ?? [], meshes = g.meshes ?? [], nodes = g.nodes ?? []
  const count = p => { const n = acc[p.indices ?? p.attributes?.POSITION]?.count ?? 0, m = p.mode ?? 4; return m === 4 ? n / 3 : m > 4 ? Math.max(0, n - 2) : 0 }
  let triangles = 0, min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]
  const seen = new Set()
  const walk = (i, parent) => {
    const n = nodes[i]
    if (!n || seen.has(i)) return
    seen.add(i)
    const m = mul(parent, n.matrix ?? trs(n))
    if (n.mesh !== undefined) for (const p of meshes[n.mesh]?.primitives ?? []) {
      const reps = n.extensions?.EXT_mesh_gpu_instancing ? Infinity : 1
      triangles += count(p) * reps
      const a = acc[p.attributes?.POSITION]
      if (!a?.min || !a?.max) { problems.push('is missing its size data. Export it again with bounds'); continue }
      const q = a.normalized ? { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[a.componentType] ?? 1 : 1
      for (let c = 0; c < 8; c++) {
        const pt = [0, 1, 2].map(k => ((c >> k) & 1 ? a.max[k] : a.min[k]) / q)
        for (let k = 0; k < 3; k++) {
          const w = m[k] * pt[0] + m[4 + k] * pt[1] + m[8 + k] * pt[2] + m[12 + k]
          min[k] = Math.min(min[k], w); max[k] = Math.max(max[k], w)
        }
      }
    }
    for (const c of n.children ?? []) walk(c, m)
  }
  for (const r of g.scenes?.[g.scene ?? 0]?.nodes ?? []) walk(r, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
  if (!Number.isFinite(triangles)) problems.push('uses GPU instancing. Export plain meshes')
  if (!(triangles > 0)) problems.push('has nothing to draw')
  let textures = 0
  for (const im of g.images ?? []) {
    const bv = g.bufferViews?.[im.bufferView]
    if (!bv) continue
    const size = imageSize(bin.subarray(bv.byteOffset ?? 0, (bv.byteOffset ?? 0) + bv.byteLength))
    if (!size) problems.push('has a texture that is not PNG, JPEG or WebP')
    else textures = Math.max(textures, ...size)
  }
  return { problems: [...new Set(problems)], triangles: Math.round(triangles), textures, min, max }
}

/** [width, height] of a PNG, JPEG or WebP, or undefined. */
export function imageSize(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), s = (i, n) => String.fromCharCode(...b.subarray(i, i + n))
  if (b.length > 24 && v.getUint32(0) === 0x89504e47) return [v.getUint32(16), v.getUint32(20)]
  if (b.length > 30 && s(0, 4) === 'RIFF' && s(8, 4) === 'WEBP') {
    const k = s(12, 4)
    if (k === 'VP8X') return [1 + (b[24] | b[25] << 8 | b[26] << 16), 1 + (b[27] | b[28] << 8 | b[29] << 16)]
    if (k === 'VP8L') { const n = v.getUint32(21, true); return [(n & 0x3fff) + 1, (n >> 14 & 0x3fff) + 1] }
    if (k === 'VP8 ') return [v.getUint16(26, true) & 0x3fff, v.getUint16(28, true) & 0x3fff]
  }
  if (b.length > 4 && v.getUint16(0) === 0xffd8) for (let i = 2; i + 9 < b.length;) {
    if (b[i] !== 0xff) return
    const t = b[i + 1]
    if (t >= 0xc0 && t <= 0xcf && t !== 0xc4 && t !== 0xc8 && t !== 0xcc) return [v.getUint16(i + 7), v.getUint16(i + 5)]
    i += 2 + v.getUint16(i + 2)
  }
}

function trs({ translation: t = [0, 0, 0], rotation: [x, y, z, w] = [0, 0, 0, 1], scale: s = [1, 1, 1] }) {
  return [
    (1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0,
    2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0,
    2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0,
    t[0], t[1], t[2], 1]
}
function mul(a, b) {
  const o = new Array(16).fill(0)
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]
  return o
}
