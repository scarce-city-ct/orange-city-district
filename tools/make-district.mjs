#!/usr/bin/env node
// Builds the map in district/district.json from a block's transaction outputs.
//   npm run district -- --height 123456 --values values.json
// values.json is a list with the total output of every transaction in the block, in sats, in block order.
// The park, the first 21 parcels and the turned ones are chosen by hand, so they're kept for the same block.
import { readFileSync, writeFileSync } from 'node:fs'
import { pack, parcelSide } from '../src/layout.js'
const flag = n => { const i = process.argv.indexOf(n); return i < 0 ? undefined : process.argv[i + 1] }
const height = Number(flag('--height')), values = JSON.parse(readFileSync(flag('--values'), 'utf8'))
if (!Number.isInteger(height) || !Array.isArray(values) || !values.every(v => Number.isSafeInteger(v) && v >= 0)) throw Error('Needs --height and a list of whole sat amounts')
const file = new URL('../district/district.json', import.meta.url), old = JSON.parse(readFileSync(file, 'utf8')), same = old.height === height
const all = values.map(parcelSide), sides = all.flatMap((s, i) => s > 1 ? [[i, s]] : []), map = pack(all)
const { park, first, turned } = same ? old : { park: [], first: [], turned: [] }
const fields = { version: 1, height, parcelCount: all.length, sides, park, first, turned }
writeFileSync(file, `{\n${Object.entries(fields).map(([k, v]) => `  "${k}": ${JSON.stringify(v).replaceAll(',', ', ')}`).join(',\n')}\n}\n`)
console.log(`${height}.bitmap: ${all.length} parcels on a ${map.width} x ${map.height} map, ${sides.length} larger than one square`)
if (!same) console.log('This is a different block. Choose its park and first parcels again.')
