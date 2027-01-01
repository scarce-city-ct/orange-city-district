// The street after rain: damp patches, puddles, and what they mirror.
// High draws the city once more, upside down and at half size, for the puddles to show. Mid and low never do: their puddles mirror the sky and the nearest lights.
import * as THREE from 'three'
import { dress, fbm } from './surface.js'

const N = 256, GLOWS = 8
/** How high the ground stands, from 0 to 1, as a seamless square. Water lies in the low parts. */
export function hollows() {
  const px = new Uint8Array(N * N * 4)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4, u = (x + .5) / N, v = (y + .5) / N; px[i] = fbm(u, v, 4, 4, 41) * 255; px[i + 1] = fbm(u, v, 6, 3, 67) * 255; px[i + 2] = fbm(u, v, 10, 3, 83) * 255; px[i + 3] = 255 }
  return px
}
// Below the first number a puddle is full, and above the second the ground is dry. The same for damp ground around it.
export const PUDDLE = [.42, .455], DAMP = [.47, .6]

/** `skip` is never mirrored, and `planted` only when it's close: further off it's too low on the horizon to show in a puddle. */
export function makeStreet(scene, { skip = [], planted = [] } = {}) {
  const map = new THREE.DataTexture(hollows(), N, N); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 8; map.needsUpdate = true
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
  const u = {
    uHollow: { value: map }, uMirror: { value: target.texture }, uView: { value: new THREE.Vector2(1, 1) }, uShow: { value: 0 }, uSky: { value: 1 }, uTime: { value: 0 },
    uGlowAt: { value: Array.from({ length: GLOWS }, () => new THREE.Vector4()) }, uGlow: { value: Array.from({ length: GLOWS }, () => new THREE.Vector4()) },
  }
  const m = dress(new THREE.MeshStandardMaterial({ color: '#69656c', roughness: .95 }), 'asphalt'), dry = m.onBeforeCompile
  m.onBeforeCompile = sh => {
    dry(sh); Object.assign(sh.uniforms, u)
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        uniform sampler2D uHollow, uMirror; uniform vec2 uView; uniform float uShow, uSky, uTime; uniform vec4 uGlowAt[${GLOWS}], uGlow[${GLOWS}]; float pool, damp; vec2 lean;`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        { vec2 p = vAt.xz; float h = texture2D(uHollow, p / 61.).r * .62 + texture2D(uHollow, mat2(.8, .6, -.6, .8) * p / 23.).g * .38, far = length(vAt - cameraPosition);
          h += (sAll.b - .5) * .05; // Water finds the gaps between the stones first.
          pool = 1. - smoothstep(${PUDDLE.map(v => v.toFixed(3)).join(', ')}, h); damp = max(pool, 1. - smoothstep(${DAMP.map(v => v.toFixed(3)).join(', ')}, h));
          diffuseColor.rgb *= mix(1., mix(.52, .3, pool), damp);
          roughnessFactor = mix(roughnessFactor, mix(.34, .05, pool), damp);
          lean = (texture2D(uHollow, p * .31 + uTime * vec2(.011, .007)).rg + texture2D(uHollow, p.yx * .47 - uTime * vec2(.009, .012)).gb - .97) * mix(.05, .012, smoothstep(4., 40., far)); }`)
      .replace('#include <clearcoat_normal_fragment_begin>', `{ vec3 flatWet = normalize(mat3(viewMatrix) * vec3(lean.x, 1., lean.y)); normal = normalize(mix(normal, flatWet, max(pool, damp * .55))); }
        #include <clearcoat_normal_fragment_begin>`)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        radiance *= mix(1., uSky, pool);
        if (uShow > 0. && damp > .01) { vec3 n = inverseTransformDirection(normal, viewMatrix); float far = length(vAt - cameraPosition), k = uShow * damp * (1. - smoothstep(70., 120., far));
          // Still water shows a clear picture. Damp ground smears it downwards, the way wet tarmac does.
          float soft = 1. - pool, lod = mix(.6, 3.2, soft), run = mix(.004, .035, soft); vec2 at = vec2(1. - gl_FragCoord.x / uView.x, gl_FragCoord.y / uView.y) + n.xz * vec2(-.5, .5) * mix(.9, .35, pool); vec3 sum = vec3(0.);
          for (int i = -2; i <= 2; i++) sum += min(textureLod(uMirror, clamp(at + vec2(0., float(i) * run), .002, .998), lod).rgb, vec3(12.)) * (i == 0 ? .3 : abs(i) == 1 ? .22 : .13);
          radiance = mix(radiance, sum * mix(2.6, 2.1, pool), k); }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        if (damp > .01) { vec3 eye = normalize(vAt - cameraPosition), n = inverseTransformDirection(normal, viewMatrix), r = reflect(eye, n); float f = .05 + .95 * pow(1. - clamp(-dot(eye, n), 0., 1.), 5.);
          for (int i = 0; i < ${GLOWS}; i++) { if (uGlow[i].a <= 0.) continue; vec3 to = uGlowAt[i].xyz - vAt; float go = max(dot(to, r), 0.), wide = .22 + go * mix(.16, .025, pool), off = length((to - r * go) * vec3(1., mix(.35, .8, pool), 1.));
            reflectedLight.indirectSpecular += uGlow[i].rgb * exp(-off * off / (wide * wide)) * min(.5, f * .5 + .02) * damp * mix(.3, 1., pool); } }`)
  }
  m.customProgramCacheKey = () => 'street'
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), m); mesh.rotation.x = -Math.PI / 2; mesh.receiveShadow = true; scene.add(mesh)

  // A second camera, as far below the street as the real one is above it.
  const below = new THREE.PerspectiveCamera(), flip = new THREE.Matrix4().makeScale(1, -1, 1), side = new THREE.Matrix4().makeScale(-1, 1, 1), plane = new THREE.Plane(), c = new THREE.Vector4(), q = new THREE.Vector4(); below.matrixAutoUpdate = below.matrixWorldAutoUpdate = false
  const hide = [mesh, ...skip], FAR = 120
  return {
    mesh, target,
    resize(w, h) { target.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1)); u.uView.value.set(w, h) },
    /** How bright the sky is in a puddle, next to how much dry things reflect it. */
    sky(air) { u.uSky.value = Math.min(3, 1 / air) },
    /** The lights that puddles mirror when there is no second drawing: [{ x, y, z, color, power }], nearest first. */
    glows(list) { for (let i = 0; i < GLOWS; i++) { const g = list[i]; if (g) { u.uGlowAt.value[i].set(g.x, g.y, g.z, 0); const k = g.power * .022; u.uGlow.value[i].set(g.color.r * k, g.color.g * k, g.color.b * k, 1) } else u.uGlow.value[i].w = 0 } },
    tick(t, player) { u.uTime.value = t; mesh.position.set(player.x, 0, player.z) },
    /** Draws the mirrored city. `show` is how much of it to use, from 0 to 1, and at 0 nothing is drawn. */
    reflect(renderer, camera, show) {
      u.uShow.value = show; if (!show) return
      camera.updateMatrixWorld()
      below.matrixWorld.copy(flip).multiply(camera.matrixWorld).multiply(side); below.matrixWorldInverse.copy(below.matrixWorld).invert()
      const P = below.projectionMatrix.copy(camera.projectionMatrix), e = P.elements; below.near = camera.near; below.far = camera.far
      // Nothing under the street may show, so the nearest thing this camera sees is the street itself.
      plane.normal.set(0, 1, 0); plane.constant = 0; plane.applyMatrix4(below.matrixWorldInverse); c.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant)
      q.set((Math.sign(c.x) + e[8]) / e[0], (Math.sign(c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); c.multiplyScalar(2 / c.dot(q)); e[2] = c.x; e[6] = c.y; e[10] = c.z + 1 - .003; e[14] = c.w; below.projectionMatrixInverse.copy(P).invert()
      const out = [...hide, ...planted.filter(o => o.visible && o.boundingSphere && o.boundingSphere.center.distanceTo(camera.position) - o.boundingSphere.radius > FAR)]
      const was = out.map(o => o.visible), shadows = renderer.shadowMap.needsUpdate; for (const o of out) o.visible = false
      renderer.shadowMap.needsUpdate = false; renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, below)
      renderer.shadowMap.needsUpdate = shadows; out.forEach((o, i) => { o.visible = was[i] })
    },
  }
}
