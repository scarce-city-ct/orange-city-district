// Thumb controls, brought over from Orange City's first game so both feel the same.
// A stick appears wherever your left thumb lands. Your right thumb looks around. Each thumb works on its own.
export const STICK = { reach: 46, run: .86, lock: 1.45, side: .46, guard: 14 } // px, shares of the reach, share of the screen, px

/** Where the knob sits for a thumb (dx, dy) px from where it landed: -1 to 1 each way, whether you're running, and whether you keep going after letting go. */
export function stick(dx, dy) {
  const d = Math.hypot(dx, dy), k = d ? Math.min(d, STICK.reach) / d / STICK.reach : 0, x = dx * k, y = dy * k
  return { x, y, run: -y > STICK.run, lock: dy < -STICK.reach * STICK.lock && Math.abs(dx) < STICK.reach * .85 }
}
/** How far a swipe turns you, in radians. Quick swipes turn further, and narrow screens turn less, so your thumb stays accurate. */
export function swipe(dx, dy, ms, aspect) {
  const narrow = aspect < 1 ? Math.max(.58, aspect * .86) : 1, quick = 1 + Math.min(2.2, Math.abs(dx) / Math.max(4, ms) * 1.25)
  return { yaw: -dx * .0045 * narrow * quick, pitch: -dy * .0036 }
}

export function makeTouch(canvas, { ring, knob, pill, hint, turn, tap }) {
  const on = { x: 0, y: 0, run: false, going: false }, left = { id: null }, right = { id: null }
  const rest = () => { left.id = null; on.x = on.y = 0; on.run = false; ring.hidden = true }, stop = () => { on.going = false; pill.hidden = true }
  const quick = (t, e) => e.timeStamp - t.when < 260 && t.moved < 16
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch') return
    hint.hidden = true; const w = canvas.clientWidth || innerWidth
    if (e.clientX < STICK.guard || e.clientX > w - STICK.guard) return // The edge belongs to the phone's own back swipe.
    if (e.clientX < w * STICK.side && left.id === null) { stop(); Object.assign(left, { id: e.pointerId, x: e.clientX, y: e.clientY, when: e.timeStamp, moved: 0 }); ring.style.left = `${e.clientX}px`; ring.style.top = `${e.clientY}px`; knob.style.transform = ''; ring.hidden = false }
    else if (right.id === null) Object.assign(right, { id: e.pointerId, x: e.clientX, y: e.clientY, when: e.timeStamp, last: e.timeStamp, moved: 0 })
  })
  canvas.addEventListener('pointermove', e => {
    if (e.pointerId === left.id) {
      const dx = e.clientX - left.x, dy = e.clientY - left.y, s = stick(dx, dy); left.moved = Math.max(left.moved, Math.hypot(dx, dy))
      Object.assign(on, { x: s.x, y: s.y, run: s.run }); knob.style.transform = `translate(${(s.x * STICK.reach).toFixed(1)}px, ${(s.y * STICK.reach).toFixed(1)}px)`
      if (s.lock && !on.going) { on.going = true; pill.hidden = false; navigator.vibrate?.(12) }
    } else if (e.pointerId === right.id) {
      const dx = e.clientX - right.x, dy = e.clientY - right.y, r = canvas.getBoundingClientRect(), s = swipe(dx, dy, e.timeStamp - right.last, r.width / r.height)
      right.moved += Math.hypot(dx, dy); right.x = e.clientX; right.y = e.clientY; right.last = e.timeStamp; turn(s.yaw, s.pitch)
    }
  })
  const end = lifted => e => {
    if (e.pointerId === left.id) { const t = lifted && quick(left, e); rest(); if (t) tap() }
    else if (e.pointerId === right.id) { const t = lifted && quick(right, e); right.id = null; if (t) tap() }
  }
  canvas.addEventListener('pointerup', end(true)); canvas.addEventListener('pointercancel', end(false)); addEventListener('blur', () => { rest(); stop(); right.id = null })
  pill.addEventListener('click', stop)
  return {
    /** Forwards and sideways, from -1 to 1. Keeps you going after you let go, if you pushed far enough. */
    get forward() { return left.id === null && on.going ? 1 : -on.y }, get side() { return on.x }, get run() { return on.going || on.run }, stop,
  }
}
