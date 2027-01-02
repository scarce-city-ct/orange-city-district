// The district map. A Bitmap district is one Bitcoin block. Each transaction in it is a parcel:
// a square whose side comes from the transaction's total output (log scale), packed in block order.

export const LOT = 16        // metres per map unit, the side of the smallest parcel
export const OPEN_SIDE = 4   // new builds are made for a parcel this many units wide
export const OPEN_SIDES = [4, 5] // and can go on these, so a build always fits
export const OPEN_NEAR = 150 // no further than this from the park, in metres
export const OPEN_COUNT = 21 // and only this many to begin with, the ones closest to The Flyer
export const FLYER_AT = [45, 43] // the middle of The Flyer's parcel, in map units
export const EDGE = 3        // public edge on every side of a parcel, in metres
export const PAD = 3         // side of the clear drop pad in the middle of the front edge, in metres
export const MAX_HEIGHT = 40 // metres

export function parcelSide(sats) {
  return sats > 0 ? Math.max(1, Math.ceil(Math.log10(sats)) - 5) : 1
}

/** First-fit packing in block order into a grid about sqrt(total area) wide. */
export function pack(sides) {
  const width = Math.max(1, Math.ceil(Math.sqrt(sides.reduce((a, s) => a + s * s, 0))), ...new Set(sides))
  const rows = []
  const row = y => (rows[y] ??= new Uint8Array(width))
  const free = (x, y, s) => {
    if (x + s > width) return false
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) if (row(y + j)[x + i]) return false
    return true
  }
  let first = 0
  const squares = sides.map(s => {
    while (row(first).every(Boolean)) first++
    for (let y = first; ; y++) for (let x = 0; x + s <= width; x++) {
      if (!free(x, y, s)) continue
      for (let j = 0; j < s; j++) row(y + j).fill(1, x, x + s)
      return { x, y, s }
    }
  })
  return { squares, width, height: squares.reduce((h, q) => Math.max(h, q.y + q.s), 1) }
}

/** `sides` in district.json lists only the parcels bigger than 1, as [index, side]. */
export function expandSides({ parcelCount, sides }) {
  const all = new Array(parcelCount).fill(1)
  for (const [i, s] of sides) all[i] = s
  return all
}

/** The first parcels a new build can go on: 64 or 80 m wide, close to the park, and nearest The Flyer. A new build is made for the smaller size, so it fits any of them. */
export function openParcels(squares, park) {
  const held = new Set(park), far = q => Math.min(...park.map(i => { const p = squares[i]; return Math.hypot(Math.max(0, p.x - q.x - q.s, q.x - p.x - p.s), Math.max(0, p.y - q.y - q.s, q.y - p.y - p.s)) })) * LOT
  const walk = i => Math.hypot(squares[i].x + squares[i].s / 2 - FLYER_AT[0], squares[i].y + squares[i].s / 2 - FLYER_AT[1])
  return squares.map((q, i) => i).filter(i => !held.has(i) && OPEN_SIDES.includes(squares[i].s) && far(squares[i]) <= OPEN_NEAR).sort((a, b) => walk(a) - walk(b) || a - b).slice(0, OPEN_COUNT)
}

/** Parcels turned half way round so that their front (+z) looks towards the park: everything south of it. */
export function turnedParcels(squares, park) {
  const held = new Set(park), top = [], bottom = []
  for (const i of park) { const { x, y, s } = squares[i]; for (let k = x; k < x + s; k++) { top[k] = Math.min(top[k] ?? Infinity, y); bottom[k] = Math.max(bottom[k] ?? 0, y + s) } }
  const west = top.findIndex(v => v !== undefined), middle = x => { const k = Math.min(Math.max(x, west), top.length - 1); return (top[k] + bottom[k]) / 2 }
  return squares.map((q, i) => i).filter(i => park.length && !held.has(i) && squares[i].y + squares[i].s / 2 > middle(squares[i].x))
}

/** World-space centre and sizes of one parcel, in metres. +x east, +z south. The front faces south. */
export function parcelFrame({ x, y, s }) {
  const size = s * LOT
  return { cx: (x + s / 2) * LOT, cz: (y + s / 2) * LOT, size, build: size - EDGE * 2 }
}
