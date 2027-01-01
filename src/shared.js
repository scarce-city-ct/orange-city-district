// Builds shared from someone's copy of the repo on GitHub, as ?from=name or ?from=name@branch. Used by the city, and by `npm run share`.
import { LIMITS } from './parcel.js'

export const REPO = 'orange-city-district', MOST = LIMITS.models + LIMITS.sounds
/** Who and which branch a link asks for, or null if it isn't one. */
export function readFrom(text) { const [, who, branch = 'main'] = /^([a-z0-9-]{1,39})(?:@([\w./-]{1,80}))?$/i.exec(text ?? '') ?? []; return who ? { who, branch } : null }
export const linkFor = (who, branch) => `https://orange.city/city/?from=${who}${branch === 'main' ? '' : `@${branch}`}`
export const folderOn = ({ who, branch }) => `https://raw.githubusercontent.com/${who}/${REPO}/${branch.split('/').map(encodeURIComponent).join('/')}/open/${who.toLowerCase()}/`

/** Gets parcel.json and every file it names. `get` takes an address and gives back bytes, or throws. */
export async function fetchShared(from, get) {
  const base = folderOn(from), files = new Map([['parcel.json', await get(base + 'parcel.json', 'parcel.json')]]); let p = {}
  try { p = JSON.parse(new TextDecoder().decode(files.get('parcel.json'))) } catch { /* the check explains it */ }
  const list = v => Array.isArray(v) ? v : [], names = new Set([...list(p.models), ...list(p.sounds)].map(m => m?.file).filter(f => typeof f === 'string' && /^[a-z0-9][a-z0-9_-]{0,40}\.(glb|mp3)$/.test(f)))
  await Promise.all([...names].slice(0, MOST).map(async f => files.set(f, await get(base + f, f))))
  return files
}
