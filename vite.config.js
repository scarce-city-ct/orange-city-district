import { readdirSync, readFileSync } from 'node:fs'
import { cover } from './src/cover.js'

// Puts the loading screen in the page, and lists the parcels that have a build, so orange.city can light them up on its map.
const taken = {
  name: 'taken',
  transformIndexHtml: html => html.replace('<!--cover-->', () => cover(JSON.parse(readFileSync('district/district.json', 'utf8')))),
  generateBundle() {
    const list = Object.fromEntries(readdirSync('parcels').filter(n => /^\d+$/.test(n)).map(n => [n, JSON.parse(readFileSync(`parcels/${n}/parcel.json`, 'utf8')).name]))
    this.emitFile({ type: 'asset', fileName: 'taken.json', source: JSON.stringify(list) })
    // The pocket parks, which the map draws as park.
    this.emitFile({ type: 'asset', fileName: 'pockets.json', source: JSON.stringify(Object.fromEntries(JSON.parse(readFileSync('district/district.json', 'utf8')).pockets.map(([i, , name]) => [i, name]))) })
  },
}
export default { base: './', plugins: [taken], build: { chunkSizeWarningLimit: 900 } }
