// Plates and roofs of our buildings had normals that leaned towards the sun, as the game sets a house down by itself. Turned half round, as players and computers do, the same house was nearly black. tools/models/buildings/upright.py.

import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { Glb } from '../src/formats/glb.ts'

const models = new URL('../models/', import.meta.url)

type Three = readonly [number, number, number]
const turn = ([x, y, z, w]: readonly number[], [a, b, c]: Three): Three => {
  const [p, q, r] = [2 * (y! * c - z! * b), 2 * (z! * a - x! * c), 2 * (x! * b - y! * a)]
  return [a + w! * p + y! * r - z! * q, b + w! * q + z! * p - x! * r, c + w! * r + x! * q - y! * p]
}

test('what is level on our buildings looks straight up, however somebody turns them', () => {
  const dark: string[] = []
  let plates = 0
  for (const file of readdirSync(models).filter(file => /^(ab|nb|ub|zb).*\.glb$/.test(file))) {
    const glb = new Glb(readFileSync(new URL(file, models))), nodes = glb.json.nodes!
    const over = new Map(nodes.flatMap(({ children }, i) => (children ?? []).map(child => [child, i] as const)))
    /** As it stands there, on its bones */
    const stands = (node: number | undefined, v: Three): Three => (node === undefined ? v : stands(over.get(node), nodes[node]!.rotation ? turn(nodes[node]!.rotation!, v) : v))
    let level = 0
    const leans = new Float64Array(8)
    for (const [node, { mesh, name }] of nodes.entries()) {
      if (mesh === undefined || /shadow/i.test(`${name} ${glb.json.meshes![mesh]!.name}`)) continue
      for (const { attributes, indices } of glb.json.meshes![mesh]!.primitives) {
        if (attributes.NORMAL === undefined || indices === undefined) continue
        const places = glb.numbers(attributes.POSITION!, 'VEC3').values, looks = glb.numbers(attributes.NORMAL, 'VEC3').values, corners = glb.numbers(indices, 'SCALAR').values
        for (let t = 0; t < corners.length; t += 3) {
          const [a, b, c] = [0, 1, 2].map(k => 3 * corners[t + k]!) as [number, number, number]
          const p = [0, 1, 2].map(k => places[b + k]! - places[a + k]!), q = [0, 1, 2].map(k => places[c + k]! - places[a + k]!)
          const own = stands(node, [p[1]! * q[2]! - p[2]! * q[1]!, p[2]! * q[0]! - p[0]! * q[2]!, p[0]! * q[1]! - p[1]! * q[0]!]), area = Math.hypot(...own)
          if (own[1] < 0.98 * area || area === 0) continue
          level += area / 2
          const way = stands(node, [0, 1, 2].map(k => (looks[a + k]! + looks[b + k]! + looks[c + k]!) / 3) as unknown as Three), [x, z] = [way[0] - own[0] / area, way[2] - own[2] / area]
          if (Math.hypot(x, z) > 0.14) leans[Math.floor((Math.atan2(z, x) / Math.PI + 1) * 4) % 8]! += area / 2
        }
      }
    }
    plates += level
    // At a round edge and on broken ground they lean to all sides.
    const most = Math.max(...leans)
    if (most > 150 && most > 0.13 * level) dark.push(`${file}: ${Math.round(most)} of ${Math.round(level)} lean to one side`)
  }
  assert.ok(plates > 100_000, 'the buildings have plates and roofs')
  assert.deepEqual(dark, [])
})
