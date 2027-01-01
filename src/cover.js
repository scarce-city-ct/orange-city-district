// The loading screen: this district's own map at night. Its parcels light up outwards from the park while the city loads behind it.
// It's worked out when the site is built and sits in the page itself, so it shows at once, before anything else has arrived.
import { expandSides, pack } from './layout.js'
import { dice } from './stars.js'

export const WAVES = 7, MIDDLE = [52.9, 39.2] // How many steps the lights take, and the lake, in map squares.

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
  return `<div id="cover" role="status"><div id="chart"><svg viewBox="0 0 ${width} ${height}" aria-hidden="true"><defs><pattern id="ones" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M.07 .07h.86v.86h-.86z" fill="#14173a"/></pattern></defs><path d="M0 0h${width}v${height}h-${width}z" fill="url(#ones)"/>${tones.map((d, i) => `<path d="${d}" fill="${['#1a1e49', '#20255a', '#272d6b'][i]}" stroke="#090a1c" stroke-width=".14"/>`).join('')}<path d="${green}" fill="#0d1f2a" stroke="#0d1f2a" stroke-width=".06"/></svg></div><p>Entering Orange City</p></div>
<script>{const m=document.getElementById('chart'),n=12;${JSON.stringify(waves)}.forEach((w,i)=>{const c=m.appendChild(document.createElement('canvas')),g=c.getContext('2d');c.width=${width}*n;c.height=${height}*n;c.style.setProperty('--i',i);g.scale(n,n);g.shadowColor='#ff8a1c';g.shadowBlur=n*.9;w.forEach((d,k)=>{g.fillStyle=['#ffb765','#ff9a26','#e97a12'][k];g.fill(new Path2D(d))})})}</script>`
}
