// Moving a visitor on foot.
export const STRIDE = .06 // metres
/** Moves in small strides, so running or a slow device never carries you past a step before you've climbed it. */
export function advance(player, dx, dz, blocked, floor) {
  const n = Math.ceil(Math.hypot(dx, dz) / STRIDE)
  for (let i = 0; i < n; i++) {
    if (dx && !blocked(player.x + dx / n, player.z)) player.x += dx / n
    if (dz && !blocked(player.x, player.z + dz / n)) player.z += dz / n
    if (player.fall <= 0) player.y = Math.max(player.y, floor())
  }
}
