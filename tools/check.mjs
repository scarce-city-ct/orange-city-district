#!/usr/bin/env node
// Checks parcels. Reads files only: it never runs anything a contributor wrote.
//   npm run check -- 21                     check one parcel
//   npm run check -- open/yourname          check an open call build
//   npm run check                           check everything
//   node tools/check.mjs --pr <dir> --changed <file> --author <login>     used on pull requests
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expandSides, OPEN_SIDE, pack, parcelFrame } from '../src/layout.js'
import { checkFiles } from '../src/check.js'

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
  const files = new Map()
  for (const f of readdirSync(dir)) {
    const s = lstatSync(join(dir, f))
    if (!s.isFile()) out.push(`${f}: only plain files are allowed, no folders or links`)
    else files.set(f, s.size > 50e6 ? { length: s.size } : readFileSync(join(dir, f)))
  }
  if (out.length) return out
  const { build } = parcelFrame(open ? { x: 0, y: 0, s: OPEN_SIDE } : layout[index])
  return checkFiles(files, index, build, portals).problems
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
    if (!c) problems.push(`parcel ${i} has not been offered to anyone. New builds go in open/${who}`)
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
