// The first visit: make a basket, and a Squatter pops up on the statue's shoe. Then call the bike, fly up and claim it.
// It teaches the controls by using them, one at a time.
import * as THREE from 'three'
import { HOOPS } from './hoop.js'

/** In The Flyer's own metres: the statue, the light you land in, and how high its base is. */
export const STATUE = [-15.5, 0], LANDING = [-16.85, 3.38, 4.3], BASE = 3.37
const KEY = 'orange-city-welcome', MADE = 'orange-city-basket', AWAY = 90

/** Which step you're on. `up` is your height, and `close` means its Squatter is within reach. */
export const step = ({ scored, holding, on, up, close }) => !scored ? holding ? 1 : 0 : close ? 4 : on || up > BASE - .3 ? 3 : 2
/** What to say. `touch` is a phone or tablet. */
export function words(n, { touch, on, misses = 0 }) {
  if (n === 0) return on ? `The court has a secret. ${touch ? 'Tap Get off' : 'Press F'}, then pick up a ball.` : misses ? 'Not in yet. Pick up a ball and try again. Nearer the hoop is easier.' : `The court has a secret. ${touch ? 'Walk with your left thumb and pick' : 'Pick'} up the ball in the light.`
  if (n === 1) return `Face the hoop. Hold ${touch ? 'Shoot' : 'E'}, and let go when the bar is in the green.`
  if (n === 2) return `Something popped up on the statue’s shoe. ${touch ? 'Tap Bike' : 'Press F'} to call your ride.`
  if (n === 4) return `There it is. ${touch ? 'Tap Say hi' : 'Press E'} to claim your first Squatter.`
  if (!on) return 'Walk into the light beside the shoe.'
  return touch ? 'Hold Up to rise, and steer with your left thumb. Land in the light beside the shoe.' : 'Hold Space to rise. W goes forward, A and D steer. Land in the light beside the shoe.'
}
/** How much easier the first baskets are. Every miss makes the next one easier still. */
export const ease = misses => Math.min(.15, .05 + misses * .03)
/** Shown until you find it or skip it. `again` shows it once more. */
export const due = ({ found, again }, store = globalThis.localStorage) => { if (again) return true; if (found) return false; try { return !store.getItem(KEY) } catch { return true } }
/** Whether this browser has made a basket, which brings the Squatter out. */
export const basket = { made(store = globalThis.localStorage) { try { return !!store.getItem(MADE) } catch { return false } }, keep(store = globalThis.localStorage) { try { store.setItem(MADE, 'made') } catch { /* A private window: it hides again next time. */ } } }

const $ = id => document.getElementById(id)
export function makeWelcome(scene, { frame, player, camera, bike, court, glance, touch, scored, done }) {
  // A soft shaft of light over the next thing to do, and a ring under it. The shaft is flat and turns to face you, so its sides can fade out.
  const W = 64, H = 128, c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d')
  for (let x = 0; x < W; x++) { const k = Math.cos((x + .5 - W / 2) / W * Math.PI) ** 2, q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, 'rgba(255,150,50,0)'); q.addColorStop(1, `rgba(255,150,50,${k.toFixed(3)})`); g.fillStyle = q; g.fillRect(x, 0, 1, H) }
  const look = o => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, ...o })
  const shaft = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1).translate(0, .5, 0), look({ map: new THREE.CanvasTexture(c) })), ring = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 48).rotateX(-Math.PI / 2).translate(0, .03, 0), look({ color: '#ff9a3c' })), root = new THREE.Group()
  root.add(shaft, ring); scene.add(root); root.visible = false
  const point = ([x, y, z], tall, wide) => { root.position.set(frame.cx + x * frame.dir, y, frame.cz + z * frame.dir); shaft.scale.set(wide, tall, 1); ring.scale.setScalar(wide); shaft.rotation.y = Math.atan2(camera.position.x - root.position.x, camera.position.z - root.position.z) }
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, here = () => [(player.x - frame.cx) * frame.dir, (player.z - frame.cz) * frame.dir], nearest = list => { const [x, z] = here(); return list.reduce((a, b) => Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a) }
  let over = false, met = false, said, was
  function end() {
    if (over) return; over = true; court.ease = 0; try { localStorage.setItem(KEY, 'done') } catch { /* A private window: it shows again next time. */ }
    scene.remove(root); for (const m of [shaft, ring]) { m.geometry.dispose(); m.material.map?.dispose(); m.material.dispose() }
    $('welcome').hidden = true; for (const id of ['ride', 'rise', 'use']) $(id).classList.remove('next')
  }
  $('welcome-skip').addEventListener('click', () => { end(); $('world').focus() })
  return {
    get over() { return over },
    /** `close`: you could say hi to its Squatter now. `open`: you're saying hi. `busy`: something else has the screen. */
    tick(t, { close, open, busy }) {
      if (over) return
      if (open) met = true
      else if (met) { end(); return done() }
      const away = Math.hypot(player.x - frame.cx - STATUE[0] * frame.dir, player.z - frame.cz - STATUE[1] * frame.dir) > AWAY
      const n = step({ scored: scored(), holding: court.held || court.flying, on: bike.on, up: player.y, close }), text = words(n, { touch, on: bike.on, misses: court.misses })
      if (!scored()) court.ease = ease(court.misses)
      if (n === 1 && was === 0 && court.held) { const h = nearest(HOOPS); glance(h.x, h.z, h.y) }
      was = n; $('welcome').hidden = away || open || busy; root.visible = !away && !open && !(n === 1 && court.flying)
      if (text !== said) { said = text; $('welcome-says').textContent = text; $('welcome-step').textContent = `Step ${n + 1} of 5` }
      if (n === 0) { const loose = court.balls.filter(b => b.y < .4), b = nearest(loose.length ? loose : court.balls); point([b.x, b.y - .1, b.z], 4, .5) } else if (n === 1) { const h = nearest(HOOPS); point([h.x, h.y + .1, h.z], 5, .35) } else point(LANDING, 11, .8)
      $('ride').classList.toggle('next', !away && n === 2); $('rise').classList.toggle('next', !away && n === 3 && player.y < BASE); $('use').classList.toggle('next', !away && n === 1)
      const k = calm ? .5 : .5 + .5 * Math.sin(t * 2.6); shaft.material.opacity = .16 + .1 * k; ring.material.opacity = .45 + .4 * k
    },
  }
}
