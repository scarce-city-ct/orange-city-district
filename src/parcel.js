// What a parcel may contain. Everything is data: no parcel can ship code.
// The website and the pull request check both use this file.
import { MAX_HEIGHT } from './layout.js'

export const LIMITS = {
  parts: 1000, models: 20, lights: 10, signs: 16, sounds: 2, interactions: 12,
  folderBytes: 5_000_000, fileBytes: 2_000_000, triangles: 100_000, textures: 1024,
  text: 60, about: 280,
}
export const SHAPES = ['box', 'cylinder', 'cone', 'sphere', 'torus', 'plane']
export const SURFACES = ['plain', 'concrete', 'plaster', 'brick', 'stone', 'wood', 'tile', 'metal', 'panel', 'fabric', 'shingle', 'asphalt', 'gravel', 'bark']
export const MOTIONS = ['spin', 'bob', 'pulse', 'sway']
export const ACTIONS = ['toggle', 'open', 'say', 'sound', 'portal']
export const FILES = { '.glb': 'model', '.mp3': 'sound' }

const num = v => typeof v === 'number' && Number.isFinite(v)
const vec = (v, n) => Array.isArray(v) && v.length === n && v.every(num)
const hex = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)
const id = v => typeof v === 'string' && /^[a-z0-9-]{1,32}$/.test(v)
const file = (v, ext) => typeof v === 'string' && new RegExp(`^[a-z0-9][a-z0-9_-]{0,40}\\${ext}$`).test(v)

/** Signs, names and prompts are where a scam would go. Links, addresses and wallet talk are refused. */
export const BAD_TEXT = [
  [/https?:|www\.|:\/\//i, 'a link'],
  [/\b[a-z0-9-]+\.(com|net|org|io|xyz|city|gg|app|co|me|art|link|site|fun|finance|money|bitmap\.[a-z]+)\b/i, 'a web address'],
  [/\b(bc1|tb1)[a-z0-9]{8,}/i, 'a Bitcoin address'],
  [/\b[13][a-km-zA-HJ-NP-Z1-9]{25,34}\b/, 'a Bitcoin address'],
  [/\b0x[0-9a-f]{40}\b/i, 'a crypto address'],
  [/\bln(bc|url)[a-z0-9]{8,}/i, 'a Lightning invoice'],
  [/\b(seed phrase|private key|connect (your )?wallet|airdrop|claim now|mint (here|now)|send (btc|sats|bitcoin))\b/i, 'wallet or mint wording'],
]
export function badText(text) {
  const plain = String(text).normalize('NFKC').replace(/[\u200b-\u200f\u2060\ufeff]/g, '')
  return BAD_TEXT.find(([re]) => re.test(plain))?.[1]
}

const ALLOWED = {
  root: ['version', 'parcel', 'name', 'about', 'builder', 'ground', 'parts', 'models', 'lights', 'signs', 'sounds', 'interactions', 'solids', 'credits', 'squatter'],
  squatter: ['at', 'turn'],
  part: ['id', 'shape', 'at', 'size', 'turn', 'color', 'surface', 'glow', 'metal', 'rough', 'opacity', 'motion', 'solid'],
  model: ['id', 'file', 'at', 'turn', 'scale', 'motion'],
  light: ['at', 'color', 'power', 'reach'],
  sign: ['text', 'at', 'turn', 'height', 'color', 'back'],
  sound: ['id', 'file', 'at', 'reach', 'volume', 'loop'],
  interaction: ['at', 'reach', 'prompt', 'action', 'target', 'text'],
  solid: ['at', 'size'],
  motion: ['type', 'speed', 'amount'],
}

/** Returns a list of plain-language problems. Empty means the parcel is good. `build` is the build area in metres. */
export function checkParcel(p, index, build, files = [], portals = {}) {
  const out = []
  const bad = (where, why) => out.push(`${where}: ${why}`)
  if (!p || typeof p !== 'object' || Array.isArray(p)) return ['parcel.json: must be a JSON object']
  const keys = (o, kind, where) => {
    if (!o || typeof o !== 'object' || Array.isArray(o)) { bad(where, 'must be an object'); return false }
    for (const k of Object.keys(o)) if (!ALLOWED[kind].includes(k)) bad(where, `"${k}" is not a setting. Allowed: ${ALLOWED[kind].join(', ')}`)
    return true
  }
  const text = (v, max, where, needed = true) => {
    if (v === undefined && !needed) return
    if (typeof v !== 'string' || !v.trim() || v.length > max) return bad(where, `needs 1 to ${max} characters`)
    const why = badText(v)
    if (why) bad(where, `can't contain ${why}`)
  }
  const half = build / 2, eps = 1e-6
  const inside = (at, half3, where) => {
    const [x, y, z] = at, [hx, hy, hz] = half3
    if (Math.abs(x) + hx > half + eps || Math.abs(z) + hz > half + eps) bad(where, `leaves the ${build} x ${build} m build area. The edge outside it is public`)
    if (y - hy < -0.01 || y + hy > MAX_HEIGHT + eps) bad(where, `must stay between the ground and ${MAX_HEIGHT} m`)
  }
  const list = (name, max) => {
    const v = p[name] ?? []
    if (!Array.isArray(v)) { bad(name, 'must be a list'); return [] }
    if (v.length > max) bad(name, `has ${v.length}, the limit is ${max}`)
    return v.slice(0, max)
  }
  const motion = (m, where) => {
    if (m === undefined || !keys(m, 'motion', where)) return
    if (!MOTIONS.includes(m.type)) bad(where, `type must be one of ${MOTIONS.join(', ')}`)
    if (m.speed !== undefined && !(num(m.speed) && Math.abs(m.speed) <= 3)) bad(where, 'speed must be between -3 and 3')
    if (m.amount !== undefined && !(num(m.amount) && m.amount >= 0 && m.amount <= 1)) bad(where, 'amount must be between 0 and 1')
  }

  keys(p, 'root', 'parcel.json')
  if (p.version !== 1) bad('version', 'must be 1')
  if (p.parcel !== index) bad('parcel', index === 'open' ? 'must be "open" for a new build' : `must be ${index}, the same as the folder`)
  text(p.name, 40, 'name')
  text(p.about, LIMITS.about, 'about')
  text(p.credits, 600, 'credits', false)
  if (typeof p.builder !== 'string' || !/^[a-z0-9_-]{1,39}$/i.test(p.builder)) bad('builder', 'must be a GitHub or X handle without the @')
  if (p.ground !== undefined && !hex(p.ground)) bad('ground', 'must be a colour like #2b2b30')

  const ids = new Set(), soundIds = new Set()
  const name = (v, where, set = ids) => {
    if (v === undefined) return
    if (!id(v)) bad(where, 'id must be lowercase letters, digits and dashes')
    else if (set.has(v)) bad(where, `the id "${v}" is used twice`)
    set.add(v)
  }
  list('parts', LIMITS.parts).forEach((q, i) => {
    const w = `parts[${i}]`
    if (!keys(q, 'part', w)) return
    name(q.id, w)
    if (!SHAPES.includes(q.shape)) bad(w, `shape must be one of ${SHAPES.join(', ')}`)
    if (!hex(q.color)) bad(w, 'needs a color like #ff8a1f')
    if (q.surface !== undefined && !SURFACES.includes(q.surface)) bad(w, `surface must be one of ${SURFACES.join(', ')}`)
    if (!vec(q.at, 3)) return bad(w, 'needs "at": [x, y, z] in metres')
    if (!vec(q.size, 3) || q.size.some(v => v <= 0 || v > 200)) return bad(w, 'needs "size": [width, height, depth] in metres, all above 0')
    if (q.turn !== undefined && !vec(q.turn, 3)) return bad(w, '"turn" must be [x, y, z] in degrees')
    for (const k of ['glow', 'metal', 'rough', 'opacity']) if (q[k] !== undefined && !(num(q[k]) && q[k] >= 0 && q[k] <= (k === 'glow' ? 4 : 1))) bad(w, `${k} is out of range`)
    motion(q.motion, `${w}.motion`)
    inside(q.at, turnedHalf(q.size, q.turn, q.motion), w)
  })
  list('models', LIMITS.models).forEach((q, i) => {
    const w = `models[${i}]`
    if (!keys(q, 'model', w)) return
    name(q.id, w)
    if (!file(q.file, '.glb')) bad(w, 'file must be a .glb in this folder')
    else if (!files.includes(q.file)) bad(w, `${q.file} is not in this folder`)
    if (!vec(q.at, 3)) bad(w, 'needs "at": [x, y, z] in metres')
    if (q.turn !== undefined && !num(q.turn)) bad(w, '"turn" is one number: degrees around the vertical')
    if (q.scale !== undefined && !(num(q.scale) && q.scale > 0 && q.scale <= 100)) bad(w, 'scale must be above 0 and at most 100')
    motion(q.motion, `${w}.motion`)
  })
  list('lights', LIMITS.lights).forEach((q, i) => {
    const w = `lights[${i}]`
    if (!keys(q, 'light', w)) return
    if (!vec(q.at, 3)) return bad(w, 'needs "at": [x, y, z] in metres')
    if (!hex(q.color)) bad(w, 'needs a color')
    if (!(num(q.power) && q.power > 0 && q.power <= 200)) bad(w, 'power must be above 0 and at most 200')
    if (!(num(q.reach) && q.reach > 0 && q.reach <= 30)) bad(w, 'reach must be above 0 and at most 30')
    inside(q.at, [0, 0, 0], w)
  })
  list('signs', LIMITS.signs).forEach((q, i) => {
    const w = `signs[${i}]`
    if (!keys(q, 'sign', w)) return
    text(q.text, LIMITS.text, w)
    if (!vec(q.at, 3)) return bad(w, 'needs "at": [x, y, z] in metres')
    if (!(num(q.height) && q.height >= 0.1 && q.height <= 6)) return bad(w, 'height must be 0.1 to 6 metres')
    if (q.turn !== undefined && !num(q.turn)) bad(w, '"turn" is one number: degrees around the vertical')
    if (!hex(q.color)) bad(w, 'needs a color')
    if (q.back !== undefined && !hex(q.back)) bad(w, 'back must be a colour')
    const hw = signWidth(q) / 2, a = (num(q.turn) ? q.turn : 0) * Math.PI / 180
    inside(q.at, [hw * Math.abs(Math.cos(a)), q.height / 2, hw * Math.abs(Math.sin(a))], w)
  })
  list('sounds', LIMITS.sounds).forEach((q, i) => {
    const w = `sounds[${i}]`
    if (!keys(q, 'sound', w)) return
    name(q.id, w, soundIds)
    if (!file(q.file, '.mp3')) bad(w, 'file must be an .mp3 in this folder')
    else if (!files.includes(q.file)) bad(w, `${q.file} is not in this folder`)
    if (!vec(q.at, 3)) return bad(w, 'needs "at": [x, y, z] in metres')
    if (!(num(q.reach) && q.reach > 0 && q.reach <= 30)) bad(w, 'reach must be above 0 and at most 30 metres')
    if (q.volume !== undefined && !(num(q.volume) && q.volume >= 0 && q.volume <= 1)) bad(w, 'volume must be 0 to 1')
    if (q.loop !== undefined && typeof q.loop !== 'boolean') bad(w, 'loop must be true or false')
    inside(q.at, [0, 0, 0], w)
  })
  list('solids', 200).forEach((q, i) => {
    const w = `solids[${i}]`
    if (!keys(q, 'solid', w)) return
    if (!vec(q.at, 3) || !vec(q.size, 3) || q.size.some(v => v <= 0)) return bad(w, 'needs "at" and "size" in metres')
    inside(q.at, q.size.map(v => v / 2), w)
  })
  list('interactions', LIMITS.interactions).forEach((q, i) => {
    const w = `interactions[${i}]`
    if (!keys(q, 'interaction', w)) return
    if (!vec(q.at, 3)) return bad(w, 'needs "at": [x, y, z] in metres')
    if (!(num(q.reach) && q.reach > 0 && q.reach <= 5)) bad(w, 'reach must be above 0 and at most 5 metres')
    text(q.prompt, 32, `${w}.prompt`)
    if (!ACTIONS.includes(q.action)) bad(w, `action must be one of ${ACTIONS.join(', ')}`)
    if (q.action !== 'say' && q.text !== undefined) bad(w, '"text" only works with the say action')
    if (q.action === 'say') text(q.text, 200, `${w}.text`)
    else if (q.action === 'portal') { if (!Object.hasOwn(portals, q.target) || portals[q.target].parcel !== index) bad(w, 'portals are added by Orange City only') }
    else if (!(q.action === 'sound' ? soundIds : ids).has(q.target)) bad(w, 'target must be the id of something in this parcel')
    inside(q.at, [0, 0, 0], w)
  })
  // A Squatter is up to 75 cm across. It hangs on something flat, facing out.
  if (p.squatter !== undefined && p.squatter !== 'yes' && p.squatter !== 'no') {
    const q = p.squatter, w = 'squatter'
    if (!q || typeof q !== 'object' || Array.isArray(q)) bad(w, 'must be "yes", "no", or a spot like { "at": [3, 1.4, -2], "turn": 90 }')
    else if (keys(q, 'squatter', w)) {
      if (!vec(q.at, 3)) bad(w, 'needs "at": [x, y, z] in metres')
      else { const t = (num(q.turn) ? q.turn : 0) * Math.PI / 180; inside(q.at, [Math.abs(Math.cos(t)) * .38, .35, Math.abs(Math.sin(t)) * .38], w) }
      if (q.turn !== undefined && !num(q.turn)) bad(w, '"turn" must be a number of degrees')
    }
  }
  if (!(p.parts?.length || p.models?.length)) bad('parcel.json', 'is empty. Add parts or models')
  return out
}

export const signWidth = q => Math.max(1, String(q.text ?? '').length) * q.height * 0.62 + q.height * 0.5

/** Half-extents of the box around a turned part. A spinning part needs room for the whole circle. */
export function turnedHalf(size, turn = [0, 0, 0], motion) {
  const [hx, hy, hz] = size.map(v => v / 2)
  const [a, b, c] = turn.map(v => v * Math.PI / 180)
  const [ca, sa, cb, sb, cc, sc] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(c), Math.sin(c)]
  // Rows of the XYZ Euler rotation three.js uses.
  const m = [[cb * cc, -cb * sc, sb], [ca * sc + sa * cc * sb, ca * cc - sa * sc * sb, -sa * cb], [sa * sc - ca * cc * sb, sa * cc + ca * sc * sb, ca * cb]]
  let h = m.map(r => Math.abs(r[0]) * hx + Math.abs(r[1]) * hy + Math.abs(r[2]) * hz)
  const amount = motion?.amount ?? 0.2
  if (motion?.type === 'spin') { const r = Math.hypot(h[0], h[2]); h = [r, h[1], r] }
  if (motion?.type === 'pulse') h = h.map(v => v * (1 + amount))
  if (motion?.type === 'bob') h = [h[0], h[1] + amount, h[2]]
  if (motion?.type === 'sway') { const r = Math.hypot(...h); h = [r, r, r] }
  return h
}
