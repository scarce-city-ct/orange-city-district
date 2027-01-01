// The night: the sky, the moonlight that goes with it, and the reflections they leave on metal and water.
import * as THREE from 'three'
import { makeStars } from './stars.js'

// Clouds, worked out the same way for the sky and for the stars behind it.
const CLOUDS = `
      float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a*n(p); p = p*2.03 + 7.1; a *= .5; } return s; }
      float clouds(vec3 v){ vec2 p = v.xz / (max(v.y, 0.) + .16) * 1.5; return smoothstep(.5, .82, fbm(p + fbm(p*1.7)*.6)) * smoothstep(.03, .22, v.y); }`

// Colours in `sky` are mixed from the horizon up. `town` is light from the city caught in the air low down, and `at` is where the moon stands.
// `fill` is light with no direction, `air` is how strongly surfaces reflect the sky, and `fog` is where haze starts and where it hides everything.
// `bloom` is strength, spread and how bright a thing must be to glow.
export const NIGHT = {
  at: [.55, .62, .56],
  sky: { haze: '#181a30', mid: '#10132a', high: '#05070f', glow: '#b9ccff', cloud: [.012, .012, .024], town: [.03, .012, .013], cover: .9, rim: .07, halo: .02, disc: 1.6, tight: 9000, floor: '#0b0c12' },
  beam: ['#a3b3ea', .5], fill: ['#7c86b8', '#3d3236', .27], air: .25, fog: [45, 340], exposure: 1.62, bloom: [.2, .55, .9],
}

export function makeSky(scene, renderer, { sun, fill }) {
  const u = Object.fromEntries(['haze', 'mid', 'high', 'glow'].map(k => [k, { value: new THREE.Color() }]))
  Object.assign(u, { sun: { value: new THREE.Vector3() }, cloud: { value: new THREE.Vector3() }, town: { value: new THREE.Vector3() } }, Object.fromEntries(['cover', 'rim', 'halo', 'disc', 'tight'].map(k => [k, { value: 0 }])))
  const dome = new THREE.Mesh(new THREE.SphereGeometry(650, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u,
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 haze, high, mid, glow, sun, cloud, town; uniform float cover, rim, halo, disc, tight;
      ${CLOUDS}
      void main(){ vec3 v = normalize(d); float y = max(v.y, 0.);
        vec3 c = mix(haze, mid, smoothstep(.0, .22, y)); c = mix(c, high, smoothstep(.16, .8, y));
        float s = max(dot(v, sun), 0.); c += glow * (pow(s, 6.)*halo + pow(s, tight)*disc);
        float w = dot(v, normalize(vec3(.42, .55, -.72))); c += vec3(.0045, .005, .0075) * exp(-w * w / .03) * (.35 + fbm(v.xz * 5. + v.y * 3.)) * smoothstep(.08, .5, y); // The Milky Way, barely there over a city.
        float k = clouds(v);
        c = mix(c, mix(cloud + town * .5 * exp(-y * 2.5), glow*1.06, (.45 + .5*pow(s, 2.)) * rim), k*cover);
        c += town * exp(-y * 7.);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  }))
  dome.frustumCulled = false; dome.renderOrder = -1
  const T = NIGHT, S = T.sky, at = new THREE.Vector3(...T.at).normalize()
  u.sun.value.copy(at); u.cloud.value.set(...S.cloud); u.town.value.set(...S.town)
  for (const k of ['haze', 'mid', 'high', 'glow']) u[k].value.set(S[k])
  for (const k of ['cover', 'rim', 'halo', 'disc', 'tight']) u[k].value = S[k]
  // What shiny things reflect: this sky, over dark ground.
  const only = new THREE.Scene(), make = new THREE.PMREMGenerator(renderer), floor = new THREE.Mesh(new THREE.CircleGeometry(600, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: S.floor }))
  floor.position.y = -20; only.add(dome, floor)
  scene.environment = make.fromScene(only, .02, .1, 1000).texture; scene.environmentIntensity = T.air; scene.add(dome)
  // Haze takes the colour the sky has at the horizon, so there's no line between them.
  const far = new THREE.Color(S.haze); far.r += S.town[0]; far.g += S.town[1]; far.b += S.town[2]; scene.background = far; scene.fog = new THREE.Fog(far, ...T.fog)
  sun.color.set(T.beam[0]); sun.intensity = T.beam[1]; fill.color.set(T.fill[0]); fill.groundColor.set(T.fill[1]); fill.intensity = T.fill[2]
  const stars = makeStars(CLOUDS, {}); dome.add(stars.mesh)
  return { dome, tick: stars.tick, /** Points at the moon. */ at }
}
