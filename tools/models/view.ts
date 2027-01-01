// How one looks at a model in a picture of its own: for check.ts and anywhere.ts.

/** `View` of scene.rs, from far away through a long lens, for a square picture of this size. `points` of it are a step of the world. */
export function viewOf(middle: readonly number[], turn: number, pitch: number, points: number, size: number): Float32Array {
  const FAR = 400, wide = (2 * points * FAR) / size, [near, far] = [FAR - 200, FAR + 200]
  const forward = [-Math.cos(pitch) * Math.cos(turn), -Math.cos(pitch) * Math.sin(turn), -Math.sin(pitch)], right = [-Math.sin(turn), Math.cos(turn), 0], up = [-Math.sin(pitch) * Math.cos(turn), -Math.sin(pitch) * Math.sin(turn), Math.cos(pitch)]
  const eye = middle.map((value, k) => value - FAR * forward[k]!), row = (axis: number[], k: number): number[] => [...axis.map(value => value * k), -k * axis.reduce((sum, value, i) => sum + value * eye[i]!, 0)]
  const depth = row(forward, far / (far - near))
  depth[3]! -= (far * near) / (far - near)
  const view = new Float32Array([...row(right, wide), ...row(up, wide), ...depth, ...row(forward, 1), ...eye, 1, ...right, 0, ...up, 0, 0, 0, 0, 1, 0, 0, 0, 0])
  new Int32Array(view.buffer).set([0, 0, size, size], 32)
  return view
}
