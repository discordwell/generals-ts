import { writeFileSync } from 'node:fs'
import { writePng } from '../png.ts'
import { type Lag, type Point, WAYS } from './lag.ts'

const SIDE = 380, COLOURS = { true: [150, 150, 150], behind: [90, 170, 255], newest: [120, 220, 120], ahead: [255, 120, 90] } as const

/** The ways of the three units that change their speed and direction most, one row for each line: from above, a point for each 33 ms, the true one grey and beneath the others. */
export function drawFilm(path: string, lags: readonly Lag[]): void {
  const tracks = new Map<number, Point[]>(), SPAN = 2500
  for (const point of lags[0]!.film) tracks.get(point.id)?.push(point) ?? tracks.set(point.id, [point])
  const worst = [...tracks].map(([id, points]) => ({ id, ...sharpest(points, SPAN) })).sort((a, b) => b.turns - a.turns).slice(0, 4)
  const width = worst.length * SIDE, height = lags.length * SIDE, rgb = new Uint8Array(3 * width * height).fill(24)
  worst.forEach(({ id, from }, column) => lags.forEach((lag, row) => {
    const points = lag.film.filter(point => point.id === id && point.time >= from && point.time < from + SPAN)
    if (points.length === 0) return
    const xs = points.map(point => point.true.x), ys = points.map(point => point.true.y), left = Math.min(...xs), low = Math.min(...ys), size = Math.max(20, Math.max(...xs) - left, Math.max(...ys) - low) * 1.3
    const dot = (x: number, y: number, [r, g, b]: readonly number[], radius: number): void => {
      const px = column * SIDE + 40 + (x - left) / size * SIDE, py = (row + 1) * SIDE - 40 - (y - low) / size * SIDE
      for (let dx = -radius; dx <= radius; dx++) for (let dy = -radius; dy <= radius; dy++) {
        const at = 3 * (Math.round(py + dy) * width + Math.round(px + dx))
        if (dx * dx + dy * dy <= radius * radius && at >= 0 && at < rgb.length) rgb.set([r!, g!, b!], at)
      }
    }
    for (const point of points) dot(point.true.x, point.true.y, COLOURS.true, 4)
    // Beside each other, or one would lie on the other.
    points.forEach((point, i) => { if (i % 2 === 0) WAYS.forEach((way, n) => dot(point[way].x + (n + 1) * size / 40, point[way].y - (n + 1) * size / 40, COLOURS[way], 2)) })
  }))
  writeFileSync(path, writePng({ width, height, rgb }))
}

function sharpest(points: readonly Point[], span: number): { from: number; turns: number } {
  let best = { from: 0, turns: 0 }
  for (let i = 0; i + 60 < points.length; i += 15) {
    const from = points[i]!.time, some = points.filter(({ time }) => time >= from && time < from + span)
    let turns = 0
    for (let n = 2; n < some.length; n++) turns += Math.hypot(some[n]!.true.x - 2 * some[n - 1]!.true.x + some[n - 2]!.true.x, some[n]!.true.y - 2 * some[n - 1]!.true.y + some[n - 2]!.true.y)
    if (some.length > 100 && turns > best.turns) best = { from, turns }
  }
  return best
}
