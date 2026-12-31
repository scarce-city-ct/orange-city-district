#!/usr/bin/env node
// npm run new -- <parcel number> <your handle>      starts a parcel from the starter building
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('..', import.meta.url)), [n, handle] = process.argv.slice(2)
if (!/^(0|[1-9]\d*)$/.test(n ?? '') || !/^[a-z0-9_-]{1,39}$/i.test(handle ?? '')) { console.error('Use: npm run new -- <parcel number> <your handle without @>'); process.exit(1) }
const dir = join(root, 'parcels', n)
if (existsSync(dir)) { console.error(`parcels/${n} already exists. Edit it there.`); process.exit(1) }
cpSync(join(root, 'parcels/_template'), dir, { recursive: true })
const f = join(dir, 'parcel.json'), p = JSON.parse(readFileSync(f, 'utf8'))
writeFileSync(f, readFileSync(f, 'utf8').replace(`"parcel": ${p.parcel}`, `"parcel": ${n}`).replace(`"builder": "${p.builder}"`, `"builder": "${handle}"`))
console.log(`Started parcels/${n}. Next: npm run dev, then open http://localhost:5173/?parcel=${n}`)
