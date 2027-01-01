// Real lights are costly, so the city runs a few and lends them to whichever lights are nearest. They fade as they change hands.
// Every light that isn't running still gets a soft glow and a pool on the ground, as bright as the real one would leave, so far builds look lit too.
import * as THREE from 'three'

/** How many run at once. */
export const RUN = { high: 12, mid: 8, low: 4 }
// A parcel's `power` runs at this strength at night. At full strength a few lights wash a whole build out.
const STRENGTH = .42
const SHADOWED = 2, GLOWS = 360, REACH = 170

// three.js works out every light for every pixel, even where it can't reach. This skips those, which is most of them.
{ const C = THREE.ShaderChunk, a = 'RE_Direct( directLight, geometryPosition', was = C.lights_fragment_begin; if (!was.includes(`if ( directLight.visible ) ${a}`)) C.lights_fragment_begin = was.replace(a, `if ( directLight.visible ) ${a}`) }

/**
 * Decides which light each lamp runs next. `near` is every light, nearest first, and `held` what each lamp runs now.
 * The first `shadowed` lamps cast shadows and take the nearest lights. They keep one until it's clearly no longer among the nearest, so shadows don't flicker as you walk.
 */
export function share(near, held, { run, shadowed = 0 }) {
  const next = held.map(() => null), used = new Set(), give = (i, q) => { next[i] = q; used.add(q) }
  for (let i = 0; i < shadowed; i++) if (held[i] && near.slice(0, shadowed + 1).includes(held[i]) && !used.has(held[i])) give(i, held[i])
  for (let i = 0; i < shadowed; i++) if (!next[i]) { const q = near.slice(0, shadowed + 1).find(q => !used.has(q)); if (q) give(i, q) }
  const want = near.slice(0, run).filter(q => !used.has(q))
  for (let i = shadowed; i < Math.min(run, held.length); i++) if (held[i] && want.includes(held[i]) && !used.has(held[i])) give(i, held[i])
  const left = want.filter(q => !used.has(q)); for (let i = shadowed; i < Math.min(run, held.length) && left.length; i++) if (!next[i]) give(i, left.shift())
  return next
}

export function makeLights(scene, { renderer, picture, player, posts }) {
  const start = picture.level, lamps = Array.from({ length: RUN[start] }, (_, i) => {
    const l = new THREE.PointLight('#fff', 0, 10)
    if (start === 'high' && i < SHADOWED) { l.castShadow = true; l.shadow.mapSize.set(512, 512); l.shadow.camera.near = .6; l.shadow.bias = -.004; l.shadow.normalBias = .05; l.shadow.radius = 2; l.shadow.autoUpdate = false }
    scene.add(l); return { l, for: null, next: null, dirty: false, drawn: 0 }
  }), casting = lamps.filter(a => a.l.castShadow)

  // Glows face you, and pools lie flat. Both are one draw each.
  const quad = flat => { const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(2, 2); if (flat) p.rotateX(-Math.PI / 2); g.setIndex(p.index); g.setAttribute('position', p.attributes.position); g.setAttribute('uv', p.attributes.uv)
    for (const [n, k] of [['aAt', 4], ['aHue', 4]]) g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(GLOWS * k), k).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0; return g }
  const soft = (flat, body, end) => { const m = new THREE.Mesh(quad(flat), new THREE.ShaderMaterial({
    uniforms: { haze: { value: new THREE.Vector2(scene.fog.near, scene.fog.far) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false, polygonOffset: flat, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: `attribute vec4 aAt, aHue; varying vec2 v; varying vec4 hue; varying float far; void main(){ v = uv * 2. - 1.; hue = aHue; ${body} far = -at.z; gl_Position = projectionMatrix * at; }`,
    fragmentShader: `varying vec2 v; varying vec4 hue; varying float far; uniform vec2 haze; void main(){ float d = length(v); if (d > 1.) discard; ${end} gl_FragColor = vec4(hue.rgb * k * (1. - smoothstep(haze.x, haze.y, far)), 1.); }`,
  })); m.frustumCulled = false; m.renderOrder = 4; scene.add(m); return m }
  // A glow sits a little towards you, so the lamp itself doesn't cut it in half.
  const halo = soft(false, 'vec4 at = viewMatrix * vec4(aAt.xyz, 1.); at.xyz *= 1. - .5 / max(1., length(at.xyz)); at.xy += position.xy * aAt.w;', 'float k = pow(1. - d, 2.4) * hue.a;')
  // hue.a is the light's height over the ground in pool widths: a low light leaves a tight pool and a high one a wide, even one.
  const pool = soft(true, 'vec4 at = viewMatrix * vec4(aAt.xyz + position * aAt.w, 1.);', 'float r = d / hue.a, k = pow(1. + r * r, -1.5) * (1. - smoothstep(.55, 1., d));')
  const street = posts.map(p => ({ at: new THREE.Vector3(p.x, p.y, p.z), color: p.color, power: p.power, reach: p.reach, open: true, ground: p.ground ?? 0, lit: 0 }))

  /** A parcel's lights, with where each one is and the floor below it, worked out once. */
  const known = b => { if (b.sources) return b.sources
    return b.sources = b.lights.map(q => { const at = q.o.getWorldPosition(new THREE.Vector3()), [x, y, z] = q.o.position.toArray(); let ground = 0
      for (const s of b.solids) { const top = s.at[1] + s.half[1]; if (top < y - .3 && top > ground && Math.abs(x - s.at[0]) < s.half[0] && Math.abs(z - s.at[2]) < s.half[2]) ground = top }
      return { at, color: q.color, power: q.power * STRENGTH, reach: q.reach, open: false, ground, lit: 0, home: b } }) }
  let shown = []
  const high = () => picture.level === 'high'
  const api = {
    lamps,
    /** Call a few times a second: finds the nearest lights, and gives the rest their glow. */
    lend(live) {
      const all = [...street]; for (const b of live.values()) if (b?.lights?.length) all.push(...known(b))
      for (const q of all) q.far = Math.hypot(q.at.x - player.x, q.at.z - player.z)
      // A build's own lights come before the street's.
      const near = all.filter(q => q.far < 90).sort((a, b) => a.far - a.reach + (a.open ? 9 : 0) - (b.far - b.reach + (b.open ? 9 : 0))), next = share(near, lamps.map(a => a.for), { run: RUN[picture.level], shadowed: casting.length })
      lamps.forEach((a, i) => { a.next = next[i] })
      shown = all.filter(q => q.far < REACH).sort((a, b) => a.far - b.far).slice(0, GLOWS)
      const H = halo.geometry.attributes.aAt.array, P = pool.geometry.attributes.aAt.array
      shown.forEach((q, i) => { const h = Math.max(.4, q.at.y - q.ground), r = Math.min(q.reach, 2 + h * 2.2); q.h = h; q.r = r; H.set([q.at.x, q.at.y, q.at.z, q.open ? 1.5 : 1 + q.reach * .16], i * 4); P.set([q.at.x, q.ground + (q.ground ? .025 : .062), q.at.z, r], i * 4) })
      for (const m of [halo, pool]) { m.geometry.instanceCount = shown.length; m.geometry.attributes.aAt.needsUpdate = true }
      return shown
    },
    fade(dt) {
      for (const q of shown) q.lit = 0
      for (const a of lamps) {
        if (a.for !== a.next && a.l.intensity < .5) { a.for = a.next; a.l.intensity = 0; if (a.for) { a.l.position.copy(a.for.at); a.l.color.copy(a.for.color); a.l.distance = a.for.reach; if (a.l.castShadow) { a.l.shadow.camera.far = a.for.reach; a.l.shadow.camera.updateProjectionMatrix(); a.dirty = true } } }
        const to = a.for && a.for === a.next ? a.for.power : 0; a.l.intensity += (to - a.l.intensity) * Math.min(1, dt * 6)
        if (a.for) a.for.lit = Math.min(1, a.for.lit + a.l.intensity / a.for.power)
      }
      const H = halo.geometry.attributes.aHue, P = pool.geometry.attributes.aHue
      shown.forEach((q, i) => { const { r, g, b } = q.color, edge = 1 - THREE.MathUtils.smoothstep(q.far, REACH - 50, REACH), w = (1 - q.lit) * edge, k = q.power / (q.h * q.h + .3) * .06 * w, s = (q.open ? .2 * edge + .25 * w : Math.min(.09, q.power * .0011) * w)
        H.array.set([r, g, b, s], i * 4); P.array.set([r * k, g * k, b * k, q.h / q.r], i * 4) })
      H.needsUpdate = P.needsUpdate = true
    },
    /** Something moved in this build, so the shadows its lamps cast are out of date. */
    stir(b) { for (const a of casting) if (a.for && (!b || a.for.home === b || a.for.open)) a.dirty = true },
    /** Redraws at most one lamp's shadows a frame, and each a few times a second at most. Only high has them. */
    shadows(t) {
      for (const a of casting) a.l.shadow.intensity = high() ? 1 : 0
      if (!high()) return
      const a = casting.filter(a => a.dirty && a.for && (a.fresh !== a.for || Math.abs(t - a.drawn) > .16)).sort((a, b) => a.drawn - b.drawn)[0]; if (!a) return
      a.dirty = false; a.drawn = t; a.fresh = a.for; a.l.shadow.needsUpdate = true; renderer.shadowMap.needsUpdate = true
    },
    /** Gives every lamp to its new light at once, for a photo taken somewhere you aren't standing. */
    settle(live) { api.lend(live); for (const a of lamps) a.l.intensity = 0; api.fade(1); for (const a of casting) if (a.for && high()) { a.dirty = false; a.l.shadow.needsUpdate = true; renderer.shadowMap.needsUpdate = true } },
  }
  return api
}
