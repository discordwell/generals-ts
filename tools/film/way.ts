// The way of a film's camera: points that it passes at their times, on a smooth line, as a cameraman would go who knows where he is going.

/** What the camera looks at, and from where. */
export interface Point {
  /** Seconds from the beginning of the cut */
  at: number
  /** The middle of the picture, on the ground */
  x: number
  y: number
  /** As many times as high as a player's camera usually stands. 1.5 is the highest in a game. */
  high: number
  /** Degrees to the left from north */
  turn: number
  /** Degrees down from the horizon. Nothing said: as a player's camera. Below 0 it looks up at something in the air. */
  down?: number
  /** How high above the ground that lies what it looks at */
  above?: number
}
export type View = Required<Omit<Point, 'at'>>

const PARTS = ['x', 'y', 'high', 'turn', 'down', 'above'] as const

/** The place on the way through these points after so many seconds. Two points are a straight line at one pace; with more the camera neither stops nor bends sharply at any of them. Before the first and behind the last point it goes on as it came. */
export function viewAt(points: readonly Point[], seconds: number, usualDown: number): View {
  const all = points.map(point => ({ ...point, down: point.down ?? usualDown, above: point.above ?? 0 }))
  const one = all[0]!
  if (all.length === 1) return one
  const next = Math.min(all.length - 1, Math.max(1, all.findIndex(({ at }) => at > seconds) < 0 ? all.length - 1 : all.findIndex(({ at }) => at > seconds)))
  const a = all[next - 1]!, b = all[next]!, before = all[next - 2], after = all[next + 1], long = b.at - a.at, t = (seconds - a.at) / long
  const view = { ...one }
  for (const part of PARTS) {
    const pace = (b[part] - a[part]) / long
    const into = before ? (pace * (a.at - before.at) + ((a[part] - before[part]) / (a.at - before.at)) * long) / (b.at - before.at) : null
    const out = after ? (pace * (after.at - b.at) + ((after[part] - b[part]) / (after.at - b.at)) * long) / (after.at - a.at) : null
    // An end has no turn of its own: it leaves in the direction that the rest of the way asks for.
    const from = into ?? (out === null ? pace : (3 * pace - out) / 2), to = out ?? (into === null ? pace : (3 * pace - into) / 2)
    const s = Math.max(0, Math.min(1, t))
    view[part] = a[part] + long * (from * s * (1 - s) ** 2 - to * s * s * (1 - s)) + (b[part] - a[part]) * s * s * (3 - 2 * s) + (t < 0 ? from : to) * (seconds - a.at - s * long)
  }
  return view
}
