#!/usr/bin/env node
// Builds district/district.json from a block's transaction outputs.
//   npm run district -- --height 123456 --values values.json
// values.json is a list with the total output of every transaction in the block, in sats, in block order.
import { readFileSync, writeFileSync } from 'node:fs'
import { centreBlock, pack, parcelSide } from '../src/layout.js'
const flag = n => { const i = process.argv.indexOf(n); return i < 0 ? undefined : process.argv[i + 1] }
const height = Number(flag('--height')), values = JSON.parse(readFileSync(flag('--values'), 'utf8'))
if (!Number.isInteger(height) || !Array.isArray(values) || !values.every(v => Number.isSafeInteger(v) && v >= 0)) throw Error('Needs --height and a list of whole sat amounts')
const all = values.map(parcelSide), sides = all.flatMap((s, i) => s > 1 ? [[i, s]] : [])
const map = pack(all), { width, height: rows } = map, centre = centreBlock(map)
writeFileSync(new URL('../district/district.json', import.meta.url), JSON.stringify({ version: 1, height, sample: false, parcelCount: all.length, sides, plazas: [...sides.map(([i]) => i), ...(centre ? [centre[12]] : [])], centre: centre ?? [] }, null, 2).replace(/\[\s+(\d+),\s+(\d+)\s+\]/g, '[$1, $2]') + '\n')
console.log(`${height}.bitmap: ${all.length} parcels on a ${width} x ${rows} map, ${sides.length} larger than one square`)
console.log(centre ? `First builds go around parcel ${centre[12]}: ${centre.join(', ')}` : 'No open 5 x 5 block near the middle')
