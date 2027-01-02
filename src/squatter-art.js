// How a Squatter looks. Every parcel has its own, worked out from the Bitcoin transaction behind that parcel.
// Nothing here is random: the same transaction always gives the same Squatter, in any app that follows these steps.

export const COLORS = { orange: '#ff8c1a', deep: '#e35a06', light: '#ffb84d', white: '#fff3dc', ink: '#191c47' }
const SHADES = ['orange', 'orange', 'deep', 'light', 'orange', 'deep']
/** Size of the grid. The widest Squatter fills all 12 columns. */
export const WIDE = 12, TALL = 11

/** Squares that make up a Squatter: `x`, `y` from the top left, `size` in cells, and a colour. Left and right mirror each other. */
export function squatter(tx) {
  if (!/^[0-9a-f]{64}$/.test(tx)) throw Error('A Squatter needs a transaction id')
  const bytes = tx.match(/../g).map(h => parseInt(h, 16)); let i = 0
  const pick = n => bytes[i++ % bytes.length] % n
  const half = WIDE / 2, rows = TALL + 1, out = [], taken = Array.from({ length: rows }, () => Array(half).fill(false))
  const wide = Array.from({ length: rows }, (_, y) => y < 2 ? 2 + pick(3) : y > 9 ? 0 : 4 + pick(3)) // How far each row reaches from the middle.
  for (const y of [3, 4]) wide[y] = Math.max(wide[y], 4)
  const fits = (x, y, s) => { for (let j = y; j < y + s; j++) for (let k = x; k < x + s; k++) if (j >= rows || k >= half || taken[j][k] || k >= wide[j]) return false; return true }
  const lay = (x, y, size, color, eye = false) => {
    for (let j = y; j < y + size; j++) for (let k = x; k < x + size; k++) taken[j][k] = true
    out.push({ x: half + x, y, size, color, eye }, { x: half - x - size, y, size, color, eye })
  }
  lay(1, 3, 2, 'white', true)
  // Big squares first, then smaller ones in the gaps, the way a block's parcels are packed.
  for (const s of [3, 2, 1]) for (let y = 0; y < 10; y++) for (let x = 0; x < half; x++) if (fits(x, y, s) && (s === 1 || pick(s === 3 ? 4 : 2) === 0)) lay(x, y, s, SHADES[pick(6)])
  lay(1 + pick(3), 10, 1, 'deep') // Feet.
  return out
}

/** The same Squatter as a flat picture. `dark` draws only its outline, for one you haven't found. */
export function squatterSvg(tx, { size = 48, dark = false, label = '' } = {}) {
  const r = (x, y, s, c) => `<rect x="${x + .06}" y="${y + .06}" width="${s - .12}" height="${s - .12}" rx=".08" fill="${c}"/>`
  const body = squatter(tx).map(q => r(q.x, q.y, q.size, dark ? '#3a3552' : COLORS[q.color]) + (q.eye && !dark ? r(q.x + .5, q.y + .5, 1, COLORS.ink) : '')).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDE} ${TALL}" width="${size}" height="${Math.round(size * TALL / WIDE)}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${body}</svg>`
}
