// The stars. Each one is placed by itself, the way a real sky is: a few bright ones, many faint ones, slightly different colours, and a loose band where they crowd together.
import * as THREE from 'three'

export const STARS = 4200
const BAND = [.42, .55, -.72] // The pole of the band, so the band itself runs across the sky at a slant.
const HUES = [['#b4c9ff', .2], ['#dfe7ff', .3], ['#fffaf2', .26], ['#ffe6bf', .15], ['#ffc78f', .09]]

/** The same numbers on every device, so everyone sees the same sky. */
export const dice = (seed = 912219) => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }

/** Where each star is, as a direction, how bright it is next to the brightest, and its colour. */
export function catalogue(count = STARS) {
  const roll = dice(), at = new Float32Array(count * 3), light = new Float32Array(count), hue = new Float32Array(count * 3), n = new THREE.Vector3(...BAND).normalize(), v = new THREE.Vector3(), c = new THREE.Color(), colours = HUES.map(([h]) => new THREE.Color(h))
  for (let i = 0; i < count;) {
    const y = roll() * 1.04 - .04, a = roll() * Math.PI * 2, r = Math.sqrt(Math.max(0, 1 - y * y)); v.set(Math.cos(a) * r, y, Math.sin(a) * r)
    const off = v.dot(n); if (roll() > .5 + .5 * Math.exp(-off * off / .035)) continue
    // Each step fainter has about three times as many stars.
    const mag = 5.4 + 2 * Math.log10(Math.max(1e-4, roll())); light[i] = Math.min(1, 10 ** (-.4 * (mag + 1.1)))
    let k = 0, pick = roll(); while (k < HUES.length - 1 && (pick -= HUES[k][1]) > 0) k++
    c.copy(colours[k]).lerp(colours[2], roll() * .5); v.toArray(at, i * 3); c.toArray(hue, i * 3); i++
  }
  return { at, light, hue }
}

/** `sky` is the dome's own shader code for clouds and its settings, so a cloud hides the stars behind it. */
export function makeStars(sky, uniforms) {
  const { at, light, hue } = catalogue(), g = new THREE.BufferGeometry(), px = { value: 800 }, time = { value: 0 }, view = new THREE.Vector4()
  g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setAttribute('light', new THREE.BufferAttribute(light, 1)); g.setAttribute('hue', new THREE.BufferAttribute(hue, 3))
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: { ...uniforms, px, time }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
    vertexShader: `attribute float light; attribute vec3 hue; varying vec3 c; uniform float px, time; ${sky}
      void main(){ vec3 v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position * 640., 1.);
        // Brighter stars look a little bigger. None is ever smaller than a pixel and a half: it gets dimmer instead, so it doesn't flicker as you turn.
        float size = (1.15 + 2.5 * pow(light, .38)) * px / 900., least = max(size, 1.7); gl_PointSize = least * 1.5;
        // Air near the ground hides the faint ones and makes the rest shimmer.
        float air = smoothstep(.02, .5, v.y), calm = 1. - (1. - air) * .35 * sin(time * (2.2 + 3.1 * fract(light * 971.)) + light * 4000.);
        c = hue * (.1 + 2.4 * pow(light, .6)) * (.12 + .88 * air) * calm * (size * size) / (least * least) * (1. - min(1., clouds(v) * 1.15)); }`,
    fragmentShader: 'varying vec3 c; void main(){ vec2 q = gl_PointCoord - .5; float d = dot(q, q) * 4.; if (d > 1.) discard; gl_FragColor = vec4(c * exp(-d * 3.6) * (1. - d), 1.); }',
  }))
  m.frustumCulled = false; m.renderOrder = -1
  m.onBeforeRender = r => { px.value = r.getCurrentViewport(view).w }
  return { mesh: m, tick(t) { time.value = t % 1000 } }
}
