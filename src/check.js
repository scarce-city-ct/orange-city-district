// Checks one build from its files alone. The website and the pull request check both use this.
import { MAX_HEIGHT } from './layout.js'
import { checkParcel, FILES, LIMITS, turnedHalf } from './parcel.js'
import { inspectGlb } from './glb.js'

/** `files` maps each file name to its bytes. Returns a list of plain-language problems and the parsed parcel. */
export function checkFiles(files, index, build, portals = {}) {
  const out = [], names = [...files.keys()], ext = f => f.slice(f.lastIndexOf('.'))
  let total = 0, p
  for (const [f, bytes] of files) {
    if (f !== 'parcel.json' && !FILES[ext(f)]) out.push(`${f}: only ${Object.keys(FILES).join(', ')} and parcel.json are allowed`)
    if (f !== 'parcel.json' && !/^[a-z0-9][a-z0-9_-]{0,40}\.[a-z0-9]+$/.test(f)) out.push(`${f}: file names use lowercase letters, digits, - and _`)
    if (bytes.length > LIMITS.fileBytes) out.push(`${f}: is ${(bytes.length / 1e6).toFixed(1)} MB, the limit is ${LIMITS.fileBytes / 1e6} MB`)
    total += bytes.length
  }
  if (total > LIMITS.folderBytes) out.push(`folder: is ${(total / 1e6).toFixed(1)} MB, the limit is ${LIMITS.folderBytes / 1e6} MB`)
  if (!files.has('parcel.json')) return { problems: [...out, 'parcel.json is missing'] }
  if (out.length) return { problems: out }
  try { p = JSON.parse(new TextDecoder().decode(files.get('parcel.json'))) } catch (e) { return { problems: [`parcel.json: is not valid JSON (${e.message})`] } }
  out.push(...checkParcel(p, index, build, names, portals))
  if (out.length) return { problems: out }

  const used = new Set(['parcel.json', ...(p.models ?? []).map(m => m.file), ...(p.sounds ?? []).map(s => s.file)])
  for (const f of names) if (!used.has(f)) out.push(`${f}: is not used in parcel.json. Remove it`)
  let triangles = (p.parts ?? []).reduce((n, q) => n + { box: 12, plane: 2, cylinder: 96, cone: 48, sphere: 720, torus: 768 }[q.shape], 0)
  const glbs = new Map()
  for (const [i, m] of (p.models ?? []).entries()) {
    const g = glbs.get(m.file) ?? inspectGlb(files.get(m.file))
    if (!glbs.has(m.file)) {
      glbs.set(m.file, g)
      out.push(...g.problems.map(x => `${m.file}: ${x}`))
      if (g.textures > LIMITS.textures) out.push(`${m.file}: has a ${g.textures} px texture, the limit is ${LIMITS.textures}`)
    }
    triangles += g.triangles
    if (!g.min || g.problems.length) continue
    const k = m.scale ?? 1, a = (m.turn ?? 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a)
    const size = [0, 1, 2].map(j => (g.max[j] - g.min[j]) * k), mid = [0, 1, 2].map(j => (g.max[j] + g.min[j]) / 2 * k)
    let half = turnedHalf(size, [0, m.turn ?? 0, 0], m.motion && m.motion.type !== 'spin' ? m.motion : undefined)
    const at = [m.at[0] + mid[0] * c + mid[2] * s, m.at[1] + mid[1], m.at[2] - mid[0] * s + mid[2] * c]
    if (m.motion?.type === 'spin') { // Spins around its own origin, so allow the whole circle.
      const r = Math.hypot(Math.max(Math.abs(g.min[0]), Math.abs(g.max[0])), Math.max(Math.abs(g.min[2]), Math.abs(g.max[2]))) * k
      half = [r, half[1], r]; at[0] = m.at[0]; at[2] = m.at[2]
    }
    if (Math.abs(at[0]) + half[0] > build / 2 + 0.01 || Math.abs(at[2]) + half[2] > build / 2 + 0.01) out.push(`models[${i}] ${m.file}: leaves the ${build} x ${build} m build area`)
    if (at[1] - half[1] < -0.5 || at[1] + half[1] > MAX_HEIGHT + 0.01) out.push(`models[${i}] ${m.file}: must stay between the ground and ${MAX_HEIGHT} m`)
  }
  if (triangles > LIMITS.triangles) out.push(`folder: draws ${triangles.toLocaleString('en')} triangles, the limit is ${LIMITS.triangles.toLocaleString('en')}`)
  return { problems: out, p, triangles, bytes: total }
}
