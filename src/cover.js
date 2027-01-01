// The loading screen: this district's own map at night. Its parcels light up outwards from the park while the city loads behind it.
// It's worked out when the site is built and sits in the page itself, so it shows at once, before anything else has arrived.
import { expandSides, pack } from './layout.js'
import { dice } from './stars.js'

export const WAVES = 7, MIDDLE = [52.9, 39.2] // How many steps the lights take, and the lake, in map squares.

// The Orange City mark. The MIT license doesn't cover it: see NOTICE.md.
const LOGO = `<svg class="logo" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="cover-g" gradientUnits="userSpaceOnUse" x1="80" y1="13" x2="38" y2="100"><stop stop-color="#FFB84D"/><stop offset=".42" stop-color="#FF8C1A"/><stop offset="1" stop-color="#F25C05"/></linearGradient><clipPath id="cover-c"><circle cx="50" cy="50" r="50"/></clipPath></defs><g clip-path="url(#cover-c)"><rect width="100" height="100" fill="#201E26"/><g fill="url(#cover-g)"><path d="M17.12 59.27h9.65v9.65h-9.65z"/><path d="M28.12 59.27h4.15v4.15h-4.15z"/><path d="M28.12 64.77h4.15v4.15h-4.15z"/><path d="M17.12 70.27h15.15v15.15h-15.15z"/><path d="M17.12 86.77h15.15v15.15h-15.15z"/><path d="M34.17 37.27h15.15v15.15h-15.15z"/><path d="M34.17 53.77h4.15v9.65h-4.15z"/><path d="M39.67 53.77h9.65v9.65h-9.65z"/><path d="M34.17 64.77h15.15v15.15h-15.15z"/><path d="M34.17 81.27h15.15v20.65h-15.15z"/><path d="M51.22 15.28h20.65v20.65h-20.65z"/><path d="M73.22 15.28h9.65v9.65h-9.65z"/><path d="M73.22 26.28h9.65v9.65h-9.65z"/><path d="M51.22 37.27h9.65v9.65h-9.65z"/><path d="M51.22 48.27h9.65v9.65h-9.65z"/><path d="M62.22 37.27h20.65v20.65h-20.65z"/><path d="M51.22 59.27h15.15v15.15h-15.15z"/><path d="M67.72 59.27h15.15v15.15h-15.15z"/><path d="M51.22 75.77h20.65v26.15h-20.65z"/><path d="M73.22 75.77h9.65v9.65h-9.65z"/><path d="M73.22 86.77h9.65v15.15h-9.65z"/></g></g></svg>`

/** The dark map in three shades, and the lit parcels of each wave, as SVG paths. */
export function plan(district) {
  const { squares, width, height } = pack(expandSides(district)), park = new Set(district.park), roll = dice(21), tones = ['', '', ''], waves = Array.from({ length: WAVES }, () => ['', '', ''])
  const far = q => Math.hypot(q.x + q.s / 2 - MIDDLE[0], q.y + q.s / 2 - MIDDLE[1]), square = (q, in_) => `M${+(q.x + in_).toFixed(2)} ${+(q.y + in_).toFixed(2)}h${+(q.s - in_ * 2).toFixed(2)}v${+(q.s - in_ * 2).toFixed(2)}h-${+(q.s - in_ * 2).toFixed(2)}z`
  let green = ''
  squares.forEach((q, i) => {
    if (park.has(i)) { green += `M${q.x} ${q.y}h${q.s}v${q.s}h-${q.s}z`; return }
    if (q.s > 1) tones[Math.floor(roll() * 3)] += square(q, .07)
    if (roll() < (q.s > 1 ? .3 : .1)) waves[Math.min(WAVES - 1, Math.max(0, Math.floor((far(q) + (roll() - .5) * 9) / 8.5)))][Math.floor(roll() * 3)] += square(q, .07)
  })
  return { width, height, green, tones, waves }
}

export function cover(district) {
  const { width, height, green, tones, waves } = plan(district)
  return `<div id="cover" role="status"><div id="chart"><svg viewBox="0 0 ${width} ${height}" aria-hidden="true"><defs><pattern id="ones" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M.07 .07h.86v.86h-.86z" fill="#14173a"/></pattern></defs><path d="M0 0h${width}v${height}h-${width}z" fill="url(#ones)"/>${tones.map((d, i) => `<path d="${d}" fill="${['#1a1e49', '#20255a', '#272d6b'][i]}" stroke="#090a1c" stroke-width=".14"/>`).join('')}<path d="${green}" fill="#0d1f2a" stroke="#0d1f2a" stroke-width=".06"/></svg></div>${LOGO}<p>Entering Orange City</p></div>
<script>{const m=document.getElementById('chart'),n=12;${JSON.stringify(waves)}.forEach((w,i)=>{const c=m.appendChild(document.createElement('canvas')),g=c.getContext('2d');c.width=${width}*n;c.height=${height}*n;c.style.setProperty('--i',i);g.scale(n,n);g.shadowColor='#ff8a1c';g.shadowBlur=n*.9;w.forEach((d,k)=>{g.fillStyle=['#ffb765','#ff9a26','#e97a12'][k];g.fill(new Path2D(d))})})}</script>`
}
