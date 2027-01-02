// Plates and roofs of our buildings had normals that leaned towards the sun, as the game sets a house down by itself. Turned half round, as players and computers do, the same house was nearly black (tools/models/buildings/upright.py).

import type { OwnMesh } from '../../src/formats/ownmodel.ts'

/** A face counts as level when it looks up by this, and its light leans when the normals of its corners look so far to one side of it: eight degrees. */
const LEVEL = 0.98, LEANS = 0.14
/** What is narrower is a bar and no plate. The pale stars of a scaffold look to the sun on purpose. */
const BROAD = 3

/** How much of a model is level, and how much of that leans to one side, an eighth of the circle. At round edges and on broken ground some leans to every side, and this is the side with the most. In squares of a step. */
export function leaning(meshes: readonly Pick<OwnMesh, 'name' | 'places' | 'normals' | 'corners'>[]): { level: number; leans: number } {
  const sides = new Float64Array(8)
  let level = 0
  for (const { name, places, normals, corners } of meshes) {
    if (/shadow/i.test(name)) continue
    for (let t = 0; t < corners.length; t += 3) {
      const [a, b, c] = [3 * corners[t]!, 3 * corners[t + 1]!, 3 * corners[t + 2]!]
      const u = [0, 1, 2].map(k => places[b + k]! - places[a + k]!), v = [0, 1, 2].map(k => places[c + k]! - places[a + k]!)
      const across = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!] as const, size = Math.hypot(...across)
      if (across[2] < LEVEL * size || size < BROAD * Math.max(Math.hypot(...u), Math.hypot(...v), Math.hypot(...u.map((w, k) => w - v[k]!)))) continue
      level += size / 2
      const [x, y] = [0, 1].map(k => (normals[a + k]! + normals[b + k]! + normals[c + k]!) / 3 - across[k]! / size) as [number, number]
      if (Math.hypot(x, y) > LEANS) sides[Math.floor((Math.atan2(y, x) / Math.PI + 1) * 4) % 8]! += size / 2
    }
  }
  return { level, leans: Math.max(...sides) }
}

/** What is wrong with a building whose level faces lean, in words, or null */
export function darkWhenTurned(meshes: Parameters<typeof leaning>[0]): string | null {
  const { level, leans } = leaning(meshes)
  return leans > 150 && leans > 0.13 * level
    ? `The normals of ${Math.round((100 * leans) / level)} % of what is level lean to one side: turned half round the house gets dark there. They have to look straight up, and the brightness belongs into the paint (python3 tools/models/buildings/upright.py FILE does both).`
    : null
}
