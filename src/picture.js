// The last steps between the scene and the screen: contact shadows, glow, film-like colour and sharpening.
// It starts at the level the device should manage, and steps down by itself if frames run long.
import * as THREE from 'three'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

const LEVELS = ['low', 'mid', 'high'], VERT = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }'
/**
 * One step easier on a slow device, given how long a frame takes in seconds, or the same again if nothing should change.
 * Extras go first, starting with the mirrored streets, to reach 42 frames a second. Sharpness goes only to hold 30, and not at all once `fixed` says it doesn't help.
 */
export function easier(s, took) {
  if (took <= .0235) return s
  if (s.level === 'high') return { ...s, level: 'mid' }
  if (s.level === 'mid' && s.contact) return { ...s, contact: false }
  if (took <= .034) return s
  if (!s.fixed && s.scale > .75) return { ...s, scale: s.scale - .14 }
  if (s.level === 'mid') return { ...s, level: 'low' }
  return !s.fixed && s.scale > .6 ? { ...s, scale: s.scale - .12 } : s
}
const shader = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false })
const DEPTH = `uniform highp sampler2D tDepth; uniform mat4 inv; uniform float near, far;
  float lin(float d){ return near * far / (far - d * (far - near)); }
  vec3 pos(vec2 p){ float d = texture2D(tDepth, p).x; vec4 q = inv * vec4(vec3(p, d) * 2. - 1., 1.); return q.xyz / q.w; }`

export function makePicture(renderer, scene, camera, asked) {
  let street, mirrored = () => 0
  const phone = matchMedia('(pointer: coarse)').matches
  const gl = renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'), gpu = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER))
  const modest = phone || /Intel|Iris|UHD|Mali|Adreno|PowerVR|SwiftShader|llvmpipe|Basic Render/i.test(gpu)
  let level = LEVELS.includes(asked) ? asked : modest ? 'mid' : 'high', scale = 1, contact = true, w = 1, h = 1, base = 1
  const beauty = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) })
  const plain = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 }) // What low draws into.
  const shade = new THREE.WebGLRenderTarget(4, 4, { type: THREE.UnsignedByteType, depthBuffer: false }), done = new THREE.WebGLRenderTarget(4, 4, { type: THREE.UnsignedByteType, depthBuffer: false })
  const lens = { tDepth: { value: beauty.depthTexture }, inv: { value: camera.projectionMatrixInverse }, near: { value: camera.near }, far: { value: camera.far } }
  // Contact shadows look at a few points around each pixel: 14 on high, and 7 at a smaller size on mid.
  const contactShadow = points => new FullScreenQuad(shader({ ...lens, proj: { value: 1 }, size: { value: new THREE.Vector2() } }, `varying vec2 v; uniform float proj; uniform vec2 size; ${DEPTH}
    #define POINTS ${points}
    void main(){ float d = texture2D(tDepth, v).x; if (d > .99999) { gl_FragColor = vec4(1.); return; }
      vec3 p = pos(v); vec2 t = 1. / size; vec3 r = pos(v + vec2(t.x, 0.)) - p, l = p - pos(v - vec2(t.x, 0.)), u = pos(v + vec2(0., t.y)) - p, b = p - pos(v - vec2(0., t.y));
      vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(b.z) ? u : b));
      float turn = 6.2831 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), sum = 0., R = 1.5, px = clamp(R * proj / -p.z, 3. * t.y, .16);
      for (int i = 0; i < POINTS; i++) { float k = (float(i) + .5) / float(POINTS), a = turn + k * 15.08; vec3 q = pos(v + vec2(cos(a) * size.y / size.x, sin(a)) * k * px) - p; float m = dot(q, q); sum += max(0., dot(q, n) - .012 * -p.z * .12 - .01) / (m + .02) * smoothstep(R * R * 1.6, R * R * .3, m); }
      gl_FragColor = vec4(vec3(clamp(1. - sum / float(POINTS) * 1.7, 0., 1.)), 1.); }`)), ao = { high: contactShadow(14), mid: contactShadow(7) }
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .2, .5, 1.3); bloom.renderToScreen = false
  const mix = new FullScreenQuad(shader({ ...lens, tMap: { value: beauty.texture }, tShade: { value: shade.texture }, size: { value: new THREE.Vector2() }, on: { value: 1 }, toneMappingExposure: { value: 1.72 } }, `varying vec2 v; uniform sampler2D tMap, tShade; uniform vec2 size; uniform float on; ${DEPTH}
    #define saturate(a) clamp(a, 0., 1.)
    #include <tonemapping_pars_fragment>
    void main(){ vec3 c = texture2D(tMap, v).rgb; float d = texture2D(tDepth, v).x;
      if (on > .5 && d < .99999) { float z = lin(d), s = 0., k = 0.; for (int i = -2; i < 2; i++) for (int j = -2; j < 2; j++) { vec2 p = v + (vec2(float(i), float(j)) + .5) / size; float g = 1. / (.02 + abs(lin(texture2D(tDepth, p).x) - z) / z * 12.); s += texture2D(tShade, p).r * g; k += g; } float o = s / k; c *= mix(vec3(o), pow(vec3(o), vec3(.82, .95, 1.)), .6); }
      c = AgXToneMapping(c); float l = dot(c, vec3(.2126, .7152, .0722)); c = max(mix(vec3(l), c, 1.38), 0.); c = pow(c, vec3(1.3)) * 1.1;
      gl_FragColor = vec4(mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-5)), vec3(.41666)) - .055, step(.0031308, c)), 1.); }`))
  const last = new FullScreenQuad(shader({ tMap: { value: done.texture }, size: { value: new THREE.Vector2() }, time: { value: 0 } }, `varying vec2 v; uniform sampler2D tMap; uniform vec2 size; uniform float time;
    void main(){ vec2 t = 1. / size; vec3 c = texture2D(tMap, v).rgb, a = texture2D(tMap, v - vec2(0., t.y)).rgb, b = texture2D(tMap, v + vec2(0., t.y)).rgb, l = texture2D(tMap, v - vec2(t.x, 0.)).rgb, r = texture2D(tMap, v + vec2(t.x, 0.)).rgb;
      vec3 lo = min(c, min(min(a, b), min(l, r))), hi = max(c, max(max(a, b), max(l, r))), k = sqrt(clamp(min(lo, 1. - hi) / max(hi, vec3(1e-3)), 0., 1.)) * -.17;
      c = clamp((c + (a + b + l + r) * k) / (1. + 4. * k), 0., 1.); vec2 q = v - .5; c *= 1. - dot(q, q) * .28;
      c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy + time, vec2(.06711056, .00583715)))) - .5) / 128.; gl_FragColor = vec4(c, 1.); }`))

  const size = () => { const r = base * scale; renderer.setPixelRatio(r); renderer.setSize(w, h, false); const  x = Math.max(2, Math.round(w * r)), y = Math.max(2, Math.round(h * r)); (level === 'low' ? plain : beauty).setSize(x, y); done.setSize(x, y); bloom.setSize(x >> 1, y >> 1); const k = level === 'high' ? 2 : 3, a = Math.ceil(x / k), b = Math.ceil(y / k); shade.setSize(a, b); mix.material.uniforms.size.value.set(a, b); for (const q of Object.values(ao)) q.material.uniforms.size.value.set(a, b); last.material.uniforms.size.value.set(x, y); street?.resize(x, y) }
  let sum = 0, seen = 0, rest = 1.5, sharper = null, fixed = false
  return {
    get level() { return level }, set level(v) { level = v; size() },
    get scale() { return scale },
    /** The closest thing the camera can see. Further out is steadier from the air, where thin layers on the ground would flicker. */
    near(v) { if (camera.near !== v) { camera.near = v; camera.updateProjectionMatrix(); lens.near.value = v } },
    /** The wet street, and a function saying how much it should mirror from where you stand. Only high draws the mirror. */
    wet(s, show) { street = s; mirrored = show; size() },
    /** Sets how bright the picture is and how far bright things glow. */
    look(T) { mix.material.uniforms.toneMappingExposure.value = 1.72 * T.exposure; [bloom.strength, bloom.radius, bloom.threshold] = T.bloom },
    /** Runs `fn` with the best picture this city can draw, then puts the visitor's own level back. */
    best(fn) { const keep = { level, scale, contact }; level = 'high'; scale = 1; try { return fn() } finally { ({ level, scale, contact } = keep); size() } },
    resize(a, b, ratio) { w = a; h = b; base = ratio; size() },
    /** Call once a frame with the real time since the last one, in seconds. */
    pace(s) {
      if (asked || s > .4) return
      if (rest > 0) return void (rest -= s)
      sum += s; if (++seen < 45) return
      const took = sum / seen; sum = seen = 0
      // If the last loss of sharpness didn't help, the graphics card isn't what's slow. It comes back, and stays.
      if (sharper && took > sharper.took * .94) { scale = sharper.scale; fixed = true; size() }
      sharper = null
      const now = { level, scale, contact, fixed }, next = easier(now, took); if (next === now) return
      rest = .5; if (next.scale < scale) sharper = { took, scale }
      ;({ level, scale, contact } = next); size()
    },
    /** Builds everything an object needs to be drawn, before it's shown. Without this the picture stops while it happens, for seconds on some computers. */
    async ready(object) {
      const was = renderer.getRenderTarget(), tone = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; renderer.setRenderTarget(beauty)
      const done = renderer.compileAsync(object, camera, scene); renderer.setRenderTarget(was); renderer.toneMapping = tone
      await Promise.race([done, new Promise(r => setTimeout(r, 8000))])
    },
    render(t) {
      // Every level draws the city in the same way, so changing level never makes the browser rebuild its shaders.
      const low = level === 'low', from = low ? plain : beauty, u = mix.material.uniforms
      renderer.toneMapping = THREE.NoToneMapping; street?.reflect(renderer, camera, level === 'high' ? mirrored() : 0); renderer.setRenderTarget(from); renderer.clear(); renderer.render(scene, camera); u.tMap.value = from.texture
      if (low) { u.on.value = 0; renderer.setRenderTarget(null); return mix.render(renderer) }
      const deep = level === 'high' || contact
      if (deep) { const q = ao[level]; q.material.uniforms.proj.value = .5 / Math.tan(camera.fov * Math.PI / 360); renderer.setRenderTarget(shade); q.render(renderer) }
      bloom.render(renderer, null, beauty, 0, false)
      u.on.value = deep ? 1 : 0; renderer.setRenderTarget(done); mix.render(renderer)
      last.material.uniforms.time.value = t * 60 % 64; renderer.setRenderTarget(null); last.render(renderer)
    },
  }
}
