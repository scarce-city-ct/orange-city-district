// Squatters: one small orange creature hidden in each build, if its builder wants one. Walk up to it and press E to find it.
// The builder's answer is "squatter" in parcel.json. district/squatters.json holds each parcel's transaction, and the spot when Orange City picks it.
import * as THREE from 'three'
import { COLORS, squatter, squatterSvg, TALL, WIDE } from './squatter-art.js'

/** Metres across. The widest one is this wide. */
export const ACROSS = .75
const CELL = ACROSS / WIDE, DEEP = .035, REACH = 2.4, AWAKE = 14
/** Shown on a build that has no parcel yet. Its real one appears once the builder has picked. */
export const SAMPLE = 'bae3295b22d62592d6f3179dd63a6f2710b47a6a6dd1dab81732036b4981e266'
const LINES = [
  'I was here before the furniture.', 'I don’t pay rent. I pay attention.', 'You didn’t see me. All right, you saw me.', 'Nobody has asked me to leave yet.',
  'I came with the land.', 'Best wall in the city. Don’t tell the others.', 'I’ve been holding this pose for hours.', 'Shh. The owner thinks I’m a tile.',
  'I’d offer you a seat, but I don’t own one.', 'One transaction. That’s all it took to make me.', 'I’m not hiding. I’m settled.', 'There are more of us. Keep looking.',
]
export const line = tx => LINES[parseInt(tx.slice(0, 8), 16) % LINES.length]

/** Where a build's Squatter goes, in the build's own metres, or nothing if it has none or its spot isn't chosen yet. */
export function spotOf(p, placed) {
  const q = p?.squatter
  if (q === undefined || q === 'no') return
  const s = q === 'yes' ? placed : q
  return s?.at ? { at: s.at, turn: s.turn ?? 0 } : undefined
}

const KEY = 'orange-city-squatters'
/** What this browser has found, as parcel numbers. */
export function finds(known, store = globalThis.localStorage) {
  const found = new Set(); try { for (const n of JSON.parse(store.getItem(KEY) ?? '[]')) if (known.includes(n)) found.add(n) } catch { /* A private window: start again each visit. */ }
  return { found, add(n) { if (!known.includes(n) || found.has(n)) return false; found.add(n); try { store.setItem(KEY, JSON.stringify([...found])) } catch { /* Same. */ } return true } }
}

const box = new THREE.BoxGeometry(1, 1, 1), shine = new THREE.MeshStandardMaterial({ roughness: .24, metalness: 0 })
// Each tile gives off a little of its own colour, so you can spot one in a dark room.
shine.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * .3;') }
shine.customProgramCacheKey = () => 'squatter'

// A faint warm glow on the wall behind it, so a dark corner isn't just eyes and tiles.
let halo; const warm = () => halo ??= (() => {
  const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }), g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); for (let i = 0; i <= 8; i++) q.addColorStop(i / 8, `rgba(255,128,36,${((1 - i / 8) ** 2.4).toFixed(3)})`); g.fillStyle = q; g.fillRect(0, 0, 64, 64)
  return new THREE.Mesh(new THREE.PlaneGeometry(ACROSS * 2.6, ACROSS * 2.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), opacity: .1, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))
})()

/** One Squatter in two draws: its tiles, and its pupils, which follow you. */
export function makeBody(tx) {
  const tiles = squatter(tx), root = new THREE.Group(), body = new THREE.InstancedMesh(box, shine, tiles.length), pupils = new THREE.InstancedMesh(box, shine, 2), eyes = tiles.filter(q => q.eye)
  const m = new THREE.Matrix4(), at = new THREE.Vector3(), turn = new THREE.Quaternion(), size = new THREE.Vector3(), still = new THREE.Quaternion(), axis = new THREE.Vector3(0, 1, 0), color = new THREE.Color()
  const mid = q => [(q.x + q.size / 2 - WIDE / 2) * CELL, (TALL / 2 - q.y - q.size / 2) * CELL]
  tiles.forEach((q, i) => body.setColorAt(i, color.set(COLORS[q.color]))); for (const i of [0, 1]) pupils.setColorAt(i, color.set(COLORS.ink))
  body.receiveShadow = true; root.add(body, pupils)
  let gaze = [0, 0], shut = 0, blink = 2, cheer = 0
  function pose() {
    tiles.forEach((q, i) => {
      const [x, y] = mid(q), s = q.size * CELL - CELL * .1, k = cheer ? THREE.MathUtils.clamp((1.15 - cheer - Math.hypot(x, y) * .9) / .45, 0, 1) : 0, hop = Math.sin(k * Math.PI)
      body.setMatrixAt(i, m.compose(at.set(x, y, DEEP / 2 + hop * .09), turn.setFromAxisAngle(axis, k * Math.PI * 2), size.set(s, q.eye ? s * (1 - shut * .86) : s, DEEP)))
    })
    eyes.forEach((q, i) => { const [x, y] = mid(q); pupils.setMatrixAt(i, m.compose(at.set(x + gaze[0] * CELL * .42, y + gaze[1] * CELL * .42, DEEP + .004 + (cheer ? .05 : 0)), still, size.set(CELL * .95, CELL * .95 * (1 - shut * .9), .012))) })
    body.instanceMatrix.needsUpdate = pupils.instanceMatrix.needsUpdate = true
  }
  pose(); body.computeBoundingSphere(); body.boundingSphere.radius += .2; pupils.frustumCulled = false
  return {
    root, cheer() { cheer = 1.15 },
    /** `to` is where you are, as seen from its wall: right, up and out, in metres. */
    tick(dt, to) {
      const far = Math.hypot(...to) || 1, k = 1 - Math.exp(-dt * 9), want = [THREE.MathUtils.clamp(to[0] / far * 1.5, -1, 1), THREE.MathUtils.clamp(to[1] / far * 1.5, -1, 1)]
      gaze = gaze.map((v, i) => v + (want[i] - v) * k)
      blink -= dt; if (blink < 0) blink = 2.2 + Math.random() * 3.4; shut = blink < .16 ? Math.sin(blink / .16 * Math.PI) : 0
      cheer = Math.max(0, cheer - dt); pose()
    },
    dispose() { body.dispose(); pupils.dispose() },
  }
}

const $ = id => document.getElementById(id)
/** `placed` is district/squatters.json: for each parcel, its transaction and maybe a spot. `hidden` says which ones haven't come out yet. `names` gives a build's name and builder when it has loaded. */
export function makeSquatters({ player, placed, hidden = () => false }) {
  const known = Object.keys(placed).map(Number).sort((a, b) => a - b), { found, add } = finds(known), calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const homes = new Set(); let open = null, sound
  const count = () => `Squatters found: ${found.size}`, supply = n => placed[n].editions === 'open' ? 'Editions: no limit' : `Editions: ${placed[n].editions}`
  function pill() { $('found').hidden = !found.size; $('squat-found').textContent = count() }
  function shelf(now) { $('squat-all').replaceChildren(...known.map(n => { const i = document.createElement('li'); i.className = n === now ? 'now' : ''; i.innerHTML = squatterSvg(placed[n].tx, { size: 44, dark: !found.has(n), label: found.has(n) ? `Squatter ${n}, found` : 'Not found yet' }); return i })) }
  function show({ n, title, where, says, note }) { open = { n }; $('squat').hidden = false; $('squat-name').textContent = title; $('squat-count').textContent = n === undefined ? '' : count(); $('squat-supply').textContent = placed[n] ? supply(n) : ''; $('squat-says').textContent = says; $('squat-where').textContent = where; $('squat-note').textContent = note; $('squat-pic').innerHTML = n === undefined ? squatterSvg(SAMPLE, { size: 104 }) : n === null ? '' : squatterSvg(placed[n].tx, { size: 104 }); $('squat-pic').hidden = n === null; $('squat-says').hidden = !says; shelf(n); $('squat-all').hidden = n === undefined }
  const me = {
    known, found,
    get open() { return open !== null }, get with() { return open?.n ?? undefined },
    /** Where the one you're talking to is, so the view can keep it above the card. */
    get facing() { const h = open?.home; return h && { x: h.b.f.cx + h.spot.at[0] * h.b.f.dir, y: h.spot.at[1], z: h.b.f.cz + h.spot.at[2] * h.b.f.dir } },
    close() { if (!open) return; open = null; $('squat').hidden = true },
    /** Everything you've found so far. */
    collection() { show({ n: null, title: 'Your Squatters', says: '', where: found.size === known.length ? 'You’ve found every Squatter here so far. More move in as new builds go up.' : 'There are more hiding in the builds. Keep looking.', note: 'Saved in this browser only.' }) },
    listen(ctx) { sound = ctx },
    /** Puts a build's Squatter in place. `b` is a loaded build, and `n` its parcel, or undefined while it has none. */
    settle(b, n) {
      const spot = spotOf(b.p, placed[n]); if (!spot) return
      const tx = placed[n]?.tx ?? SAMPLE, body = makeBody(tx), turn = spot.turn * Math.PI / 180, side = [Math.cos(turn), -Math.sin(turn)], out = [Math.sin(turn), Math.cos(turn)]
      body.root.position.set(...spot.at); body.root.rotation.y = turn; const glow = warm().clone(); glow.position.z = .006; body.root.add(glow); b.root.add(body.root)
      const from = () => { const x = (player.x - b.f.cx) * b.f.dir - spot.at[0], z = (player.z - b.f.cz) * b.f.dir - spot.at[2]; return [x * side[0] + z * side[1], player.y + 1.6 - spot.at[1], x * out[0] + z * out[1]] }
      const home = { b, n, body, spot, from }, off = b.dispose; homes.add(home); body.root.visible = !hidden(n)
      b.dispose = () => { homes.delete(home); body.dispose(); if (open?.home === home) me.close(); off() }
      // Only from its own side of the wall, so the prompt never gives one away through a wall.
      b.interactions = [...b.interactions, { at: spot.at, get reach() { return body.root.visible && from()[2] > .1 && !me.open ? REACH : -9 }, prompt: 'Say hi', action: 'run', squatter: n, ride: true, run() {
        const fresh = n !== undefined && placed[n] && add(n)
        if (!calm) body.cheer()
        if (sound) chime(sound, fresh)
        placed[n] ? show({ n, title: fresh ? 'You found a Squatter' : `Squatter ${n}`, says: line(tx), where: `It lives in ${b.p.name}, built by ${b.p.builder}.`, note: 'Saved in this browser only.' })
          : show({ n: undefined, title: 'This build’s Squatter', says: 'Just a sample of me.', where: 'The real one gets its looks from the parcel you pick.', note: '' })
        open.home = home; pill()
      } }]
    },
    /** One that was hidden comes out. */
    reveal(n) { for (const h of homes) if (h.n === n && !h.body.root.visible) { h.body.root.visible = true; if (!calm) h.body.cheer(); if (sound) chime(sound, true) } },
    /** Makes every Squatter nearby hop, for filming. */
    hop() { for (const h of homes) h.body.cheer() },
    /** Where to stand to look at the Squatter in `b`, in the build's own metres. */
    view(b) { const h = [...homes].find(h => h.b === b); if (!h) return; const t = h.spot.turn * Math.PI / 180; return { x: h.spot.at[0] + Math.sin(t) * 1.9, z: h.spot.at[2] + Math.cos(t) * 1.9, y: Math.max(0, h.spot.at[1] - 1.68), yaw: t } },
    tick(dt) {
      for (const h of homes) { const to = h.from(); if (Math.hypot(...to) < AWAKE) h.body.tick(dt, to); if (open?.home === h && Math.hypot(...to) > REACH + 3) me.close() }
    },
  }
  $('squat-close').addEventListener('click', () => { me.close(); $('world').focus() }); $('squat-found').addEventListener('click', () => { me.open ? me.close() : me.collection(); $('squat-found').blur(); $('world').focus() }); pill()
  return me
}

/** A few bright plucks: more of them the first time. */
function chime(ctx, fresh) {
  const t = ctx.currentTime, out = ctx.createGain(); out.gain.value = .16; out.connect(ctx.destination)
  ;(fresh ? [659, 880, 1109, 1319] : [880, 1109]).forEach((hz, i) => { const o = ctx.createOscillator(), g = ctx.createGain(), at = t + i * .085; o.type = 'triangle'; o.frequency.value = hz; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(1, at + .008); g.gain.exponentialRampToValueAtTime(.001, at + .42); o.connect(g).connect(out); o.start(at); o.stop(at + .45) })
}
