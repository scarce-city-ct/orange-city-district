#!/usr/bin/env node
// Checks parcels. Reads files only: it never runs anything a contributor wrote.
//   npm run check -- 21                     check one parcel
//   npm run check -- open/yourname          check an open call build
//   npm run check                           check everything
//   node tools/check.mjs --pr <dir> --changed <file> --author <login>     used on pull requests
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expandSides, pack, parcelFrame } from '../src/layout.js'
import { checkParcel, FILES, LIMITS, signWidth, turnedHalf } from '../src/parcel.js'
import { imageSize, inspectGlb } from '../src/glb.js'

const HERE = resolve(fileURLToPath(new URL('..', import.meta.url)))
const readJson = f => JSON.parse(readFileSync(f, 'utf8'))
export const district = readJson(join(HERE, 'district/district.json'))
const { portals } = readJson(join(HERE, 'district/portals.json'))
const layout = pack(expandSides(district)).squares

/** Problems with one parcel folder. `root` is the repo (or pull request copy) that holds it. */
export function checkFolder(root, which) {
  const open = /^open\/([a-z0-9-]{1,39})$/.test(which), index = open ? 'open' : which
  const out = [], dir = open ? join(root, which) : join(root, 'parcels', String(index))
  if (!open && (!Number.isInteger(index) || index < 0 || index >= district.parcelCount)) return [`parcel ${index} is not in this district`]
  if (!existsSync(dir)) return [`${open ? which : `parcels/${index}`} does not exist`]
  let total = 0
  const files = readdirSync(dir)
  for (const f of files) {
    const s = lstatSync(join(dir, f))
    if (!s.isFile()) { out.push(`${f}: only plain files are allowed, no folders or links`); continue }
    if (f !== 'parcel.json' && !FILES[extname(f)]) out.push(`${f}: only ${Object.keys(FILES).join(', ')} and parcel.json are allowed`)
    if (f !== 'parcel.json' && !/^[a-z0-9][a-z0-9_-]{0,40}\.[a-z0-9]+$/.test(f)) out.push(`${f}: file names use lowercase letters, digits, - and _`)
    if (s.size > LIMITS.fileBytes) out.push(`${f}: is ${(s.size / 1e6).toFixed(1)} MB, the limit is ${LIMITS.fileBytes / 1e6} MB`)
    total += s.size
  }
  if (total > LIMITS.folderBytes) out.push(`folder: is ${(total / 1e6).toFixed(1)} MB, the limit is ${LIMITS.folderBytes / 1e6} MB`)
  if (!files.includes('parcel.json')) return [...out, 'parcel.json is missing']
  if (out.length) return out
  let p
  try { p = readJson(join(dir, 'parcel.json')) } catch (e) { return [`parcel.json: is not valid JSON (${e.message})`] }
  const { build } = parcelFrame(open ? { x: 0, y: 0, s: 1 } : layout[index])
  out.push(...checkParcel(p, index, build, files, portals))
  if (out.length) return out

  const used = new Set(['parcel.json', ...(p.models ?? []).map(m => m.file), ...(p.sounds ?? []).map(s => s.file)])
  for (const f of files) if (!used.has(f)) out.push(`${f}: is not used in parcel.json. Remove it`)
  let triangles = (p.parts ?? []).reduce((n, q) => n + { box: 12, plane: 2, cylinder: 96, cone: 48, sphere: 720, torus: 768 }[q.shape], 0)
  const glbs = new Map()
  for (const [i, m] of (p.models ?? []).entries()) {
    const g = glbs.get(m.file) ?? inspectGlb(readFileSync(join(dir, m.file)))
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
    if (at[1] - half[1] < -0.5 || at[1] + half[1] > 40.01) out.push(`models[${i}] ${m.file}: must stay between the ground and 40 m`)
  }
  if (triangles > LIMITS.triangles) out.push(`folder: draws ${triangles.toLocaleString('en')} triangles, the limit is ${LIMITS.triangles.toLocaleString('en')}`)
  return out
}

/** Which parcel a pull request is for, and anything it touches that it should not. */
export function checkScope(changed, author, claims, maintainers) {
  const paths = changed.map(s => s.trim()).filter(Boolean)
  const who = author.toLowerCase()
  const own = paths.map(p => { const m = /^(?:parcels\/(0|[1-9]\d{0,5})|(open\/[a-z0-9-]{1,39}))\/[^/]+$/.exec(p); return m?.[2] ?? (m ? Number(m[1]) : undefined) })
  const indexes = [...new Set(own.filter(v => v !== undefined))]
  if (maintainers.some(m => m.toLowerCase() === who)) return { indexes, problems: [], maintainer: true }
  const problems = []
  const outside = paths.filter((_, i) => own[i] === undefined)
  if (outside.length) problems.push(`changes files outside its own folder: ${outside.slice(0, 5).join(', ')}${outside.length > 5 ? ` and ${outside.length - 5} more` : ''}`)
  if (indexes.length !== 1) problems.push(`must change exactly one folder, this changes ${indexes.length}`)
  for (const i of indexes) {
    if (typeof i === 'string') { if (i !== `open/${who}`) problems.push(`use the folder open/${who}, not ${i}`); continue }
    const c = claims[i]
    if (!c) problems.push(`parcel ${i} has not been offered to anyone. Without an invitation, build in open/${who} instead`)
    else if (c.github?.toLowerCase() !== who) problems.push(`parcel ${i} is not reserved for @${author}`)
  }
  return { indexes, problems, maintainer: false }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), flag = n => { const i = args.indexOf(n); return i < 0 ? undefined : args[i + 1] }
  let failed = 0
  const report = (title, problems) => {
    console.log(`${problems.length ? 'FAIL' : 'ok  '}  ${title}`)
    for (const p of problems) console.log(`      - ${p.replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, 300)}`)
    failed += problems.length
  }
  if (flag('--pr')) {
    const claims = readJson(join(HERE, 'district/claims.json')).parcels, { maintainers } = readJson(join(HERE, 'district/maintainers.json'))
    const changed = readFileSync(flag('--changed'), 'utf8').split('\0')
    const { indexes, problems, maintainer } = checkScope(changed, flag('--author'), claims, maintainers)
    report(maintainer ? 'scope (maintainer: any file allowed)' : 'scope', problems)
    for (const i of indexes) if (existsSync(join(flag('--pr'), typeof i === 'string' ? i : `parcels/${i}`))) report(typeof i === 'string' ? i : `parcel ${i}`, checkFolder(flag('--pr'), i))
      else if (!maintainer) report(`parcel ${i}`, ['the folder was deleted'])
  } else {
    const asked = args.filter(a => /^(\d+|open\/[a-z0-9-]+)$/.test(a)).map(a => /^\d+$/.test(a) ? Number(a) : a)
    const opened = existsSync(join(HERE, 'open')) ? readdirSync(join(HERE, 'open')).filter(f => f !== 'README.md').map(f => `open/${f}`) : []
    const all = asked.length ? asked : readdirSync(join(HERE, 'parcels')).filter(f => /^\d+$/.test(f)).map(Number).sort((a, b) => a - b).concat(opened)
    for (const i of all) report(typeof i === 'string' ? i : `parcel ${i}`, checkFolder(HERE, i))
    if (!all.length) console.log('No parcels yet.')
  }
  if (failed) { console.log(`\n${failed} problem${failed > 1 ? 's' : ''} to fix. The rules are in AGENTS.md.`); process.exit(1) }
}
