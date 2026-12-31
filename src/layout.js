// The district map. A Bitmap district is one Bitcoin block. Each transaction in it is a parcel:
// a square whose side comes from the transaction's total output (log scale), packed in block order.

export const LOT = 32        // metres per map unit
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

/** The 5 x 5 block of ordinary parcels nearest the middle of the map: 21 first builds, a plaza in the centre and 3 spares. */
export function centreBlock({ squares, width, height }, n = 5) {
  const at = new Map(squares.flatMap((q, i) => q.s === 1 ? [[q.y * width + q.x, i]] : []))
  let best, near = Infinity
  for (let y = 0; y + n <= height; y++) for (let x = 0; x + n <= width; x++) {
    const d = Math.hypot(x + n / 2 - width / 2, y + n / 2 - height / 2)
    if (d >= near) continue
    const block = Array.from({ length: n * n }, (_, i) => at.get((y + Math.floor(i / n)) * width + x + i % n))
    if (block.every(v => v !== undefined)) { best = block; near = d }
  }
  return best
}

/** World-space centre and sizes of one parcel, in metres. +x east, +z south. The front faces south. */
export function parcelFrame({ x, y, s }) {
  const size = s * LOT
  return { cx: (x + s / 2) * LOT, cz: (y + s / 2) * LOT, size, build: size - EDGE * 2 }
}
