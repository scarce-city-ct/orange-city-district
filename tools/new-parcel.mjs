#!/usr/bin/env node
// npm run new -- <parcel number> <your handle>      starts an invited parcel from the starter building
// npm run new -- open <your GitHub username>        starts an open call build
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('..', import.meta.url)), [n, handle] = process.argv.slice(2)
const open = n === 'open'
if (!(open || /^(0|[1-9]\d*)$/.test(n ?? '')) || !/^[a-z0-9_-]{1,39}$/i.test(handle ?? '')) { console.error('Use: npm run new -- open <your GitHub username>, or npm run new -- <parcel number> <your handle> if you were invited'); process.exit(1) }
const folder = open ? `open/${handle.toLowerCase()}` : `parcels/${n}`, dir = join(root, folder)
if (existsSync(dir)) { console.error(`${folder} already exists. Edit it there.`); process.exit(1) }
cpSync(join(root, 'parcels/_template'), dir, { recursive: true })
const f = join(dir, 'parcel.json'), p = JSON.parse(readFileSync(f, 'utf8'))
writeFileSync(f, readFileSync(f, 'utf8').replace(`"parcel": ${p.parcel}`, `"parcel": ${open ? '"open"' : n}`).replace(`"builder": "${p.builder}"`, `"builder": "${handle}"`))
console.log(`Started ${folder}. Next: npm run dev, then open http://localhost:5173/?${open ? `open=${handle.toLowerCase()}` : `parcel=${n}`}`)
