// The time of day: the sky, the light that goes with it, and the reflections it leaves on metal and water.
import * as THREE from 'three'

// Colours in `sky` are mixed from the horizon up. `town` is light from the city caught in the air low down, and `at` is where the sun or moon stands.
// `fill` is light with no direction, `air` is how strongly surfaces reflect the sky, and `fog` is where haze starts and where it hides everything.
// `exposure` is brightness, then the same for the low level, whose simpler colour step crushes the dark. `bloom` is strength, spread and how bright a thing must be to glow.
export const TIMES = {
  morning: {
    label: 'Morning', at: [.66, .5, .56],
    sky: { haze: '#d3a08a', mid: '#8c86b4', high: '#39539b', glow: '#ffd49a', cloud: [.62, .5, .6], town: [0, 0, 0], cover: .75, rim: 1, halo: .22, disc: 3, tight: 900, stars: 0, floor: '#4c5540' },
    beam: ['#ffd09a', 3.4], fill: ['#cfd3f0', '#7d6a48', 1.1], air: .95, fog: [90, 520], exposure: [1, 1], bloom: [.2, .5, 1.3],
  },
  dusk: {
    label: 'Dusk', at: [-.84, .2, .5],
    sky: { haze: '#8a4a3c', mid: '#443a6e', high: '#111a42', glow: '#ff8c42', cloud: [.05, .035, .085], town: [.07, .022, .008], cover: .85, rim: .55, halo: .3, disc: 5, tight: 1400, stars: .3, floor: '#211f20' },
    beam: ['#ff9455', 2.1], fill: ['#8189c4', '#4a3b3a', .42], air: .5, fog: [60, 400], exposure: [1.12, 1.3], bloom: [.24, .55, 1.05],
  },
  night: {
    label: 'Night', at: [.55, .62, .56],
    sky: { haze: '#181a30', mid: '#10132a', high: '#05070f', glow: '#b9ccff', cloud: [.012, .012, .024], town: [.03, .012, .013], cover: .9, rim: .07, halo: .02, disc: 1.6, tight: 9000, stars: .8, floor: '#0b0c12' },
    beam: ['#a3b3ea', .5], fill: ['#7c86b8', '#3d3236', .27], air: .25, fog: [45, 340], exposure: [1.62, 2.9], bloom: [.2, .55, .9],
  },
}
/** The time asked for in the address, or morning. */
export const timeOf = name => Object.hasOwn(TIMES, name ?? '') ? name : 'morning'

export function makeSky(scene, renderer, { sun, fill }) {
  const u = Object.fromEntries(['haze', 'mid', 'high', 'glow'].map(k => [k, { value: new THREE.Color() }]))
  Object.assign(u, { sun: { value: new THREE.Vector3() }, cloud: { value: new THREE.Vector3() }, town: { value: new THREE.Vector3() } }, Object.fromEntries(['cover', 'rim', 'halo', 'disc', 'tight', 'stars'].map(k => [k, { value: 0 }])))
  const dome = new THREE.Mesh(new THREE.SphereGeometry(650, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u,
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 haze, high, mid, glow, sun, cloud, town; uniform float cover, rim, halo, disc, tight, stars;
      float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a*n(p); p = p*2.03 + 7.1; a *= .5; } return s; }
      void main(){ vec3 v = normalize(d); float y = max(v.y, 0.);
        vec3 c = mix(haze, mid, smoothstep(.0, .22, y)); c = mix(c, high, smoothstep(.16, .8, y));
        float s = max(dot(v, sun), 0.); c += glow * (pow(s, 6.)*halo + pow(s, tight)*disc);
        vec2 p = v.xz / (v.y + .16) * 1.5;
        if (stars > 0.) { vec2 q = v.xz / (v.y + .35) * 95., i = floor(q); float r = h(i); vec2 o = fract(q) - .5 - (vec2(h(i + 3.1), h(i + 7.7)) - .5) * .6; c += vec3(.75, .82, 1.) * stars * step(.982, r) * smoothstep(.16, .02, length(o)) * (.25 + 40. * (r - .982)) * smoothstep(.1, .45, y); }
        float k = smoothstep(.5, .82, fbm(p + fbm(p*1.7)*.6)) * smoothstep(.03, .22, y);
        c = mix(c, mix(cloud + town * .5 * exp(-y * 2.5), glow*1.06, (.45 + .5*pow(s, 2.)) * rim), k*cover);
        c += town * exp(-y * 7.);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  }))
  dome.frustumCulled = false; dome.renderOrder = -1; scene.add(dome)
  scene.background = new THREE.Color(); scene.fog = new THREE.Fog('#000', 1, 2)
  const only = new THREE.Scene(), make = new THREE.PMREMGenerator(renderer), floor = new THREE.Mesh(new THREE.CircleGeometry(600, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial()), mirrors = new Map()
  floor.position.y = -20; only.add(floor)
  const at = new THREE.Vector3()
  return {
    dome,
    /** Points at the sun or moon. */
    at,
    set(name) {
      const T = TIMES[name], S = T.sky
      at.set(...T.at).normalize(); u.sun.value.copy(at); u.cloud.value.set(...S.cloud); u.town.value.set(...S.town)
      for (const k of ['haze', 'mid', 'high', 'glow']) u[k].value.set(S[k])
      for (const k of ['cover', 'rim', 'halo', 'disc', 'tight', 'stars']) u[k].value = S[k]
      // What shiny things reflect is worked out once for each time of day, the first time it's shown.
      if (!mirrors.has(name)) { const back = dome.position.clone(); dome.position.set(0, 0, 0); floor.material.color.set(S.floor); only.add(dome); mirrors.set(name, make.fromScene(only, .02, .1, 1000).texture); scene.add(dome); dome.position.copy(back) }
      scene.environment = mirrors.get(name); scene.environmentIntensity = T.air
      // Haze takes the colour the sky has at the horizon, so there's no line between them.
      scene.fog.color.set(S.haze); scene.fog.color.r += S.town[0]; scene.fog.color.g += S.town[1]; scene.fog.color.b += S.town[2]; scene.background.copy(scene.fog.color); [scene.fog.near, scene.fog.far] = T.fog
      sun.color.set(T.beam[0]); sun.intensity = T.beam[1]; fill.color.set(T.fill[0]); fill.groundColor.set(T.fill[1]); fill.intensity = T.fill[2]
      return T
    },
  }
}
