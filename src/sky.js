// Early-morning sky, the light that goes with it, and the reflections it leaves on metal and water.
import * as THREE from 'three'

export const HAZE = '#d3a08a'
export const SUN = new THREE.Vector3(.66, .5, .56).normalize()

export function makeSky(scene, renderer) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(650, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { haze: { value: new THREE.Color(HAZE) }, high: { value: new THREE.Color('#39539b') }, mid: { value: new THREE.Color('#8c86b4') }, glow: { value: new THREE.Color('#ffd49a') }, sun: { value: SUN } },
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 haze, high, mid, glow, sun;
      float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a*n(p); p = p*2.03 + 7.1; a *= .5; } return s; }
      void main(){ vec3 v = normalize(d); float y = max(v.y, 0.);
        vec3 c = mix(haze, mid, smoothstep(.0, .22, y)); c = mix(c, high, smoothstep(.16, .8, y));
        float s = max(dot(v, sun), 0.); c += glow * (pow(s, 6.)*.22 + pow(s, 900.)*3.);
        vec2 p = v.xz / (v.y + .16) * 1.5; float k = smoothstep(.5, .82, fbm(p + fbm(p*1.7)*.6)) * smoothstep(.03, .22, y);
        c = mix(c, mix(vec3(.62,.5,.6), glow*1.06, .45 + .5*pow(s, 2.)), k*.75);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  }))
  dome.frustumCulled = false; dome.renderOrder = -1
  const only = new THREE.Scene(), make = new THREE.PMREMGenerator(renderer), floor = new THREE.Mesh(new THREE.CircleGeometry(600, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#4c5540' }))
  floor.position.y = -20; only.add(dome, floor)
  scene.environment = make.fromScene(only, .02, .1, 1000).texture; scene.environmentIntensity = .75
  scene.add(dome); scene.background = new THREE.Color(HAZE); scene.fog = new THREE.Fog(HAZE, 90, 520)
  return dome
}
