// Plates and roofs of our buildings had normals that leaned towards the sun, as the game sets a house down by itself. Turned half round, as players and computers do, the same house was nearly black. tools/models/buildings/upright.py.

import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { readOwnModel } from '../src/formats/ownmodel.ts'
import { darkWhenTurned, leaning } from '../tools/models/upright.ts'

const models = new URL('../models/', import.meta.url)

test('what is level on our buildings looks straight up, however somebody turns them', () => {
  const dark: string[] = []
  let plates = 0
  for (const file of readdirSync(models).filter(file => /^(ab|nb|ub|zb).*\.glb$/.test(file))) {
    const { materials, meshes: all } = readOwnModel(readFileSync(new URL(file, models)), file), meshes = all.filter(({ material }) => materials[material]!.holes === 0), said = darkWhenTurned(meshes)
    plates += leaning(meshes).level
    if (said) dark.push(`${file}: ${said}`)
  }
  assert.ok(plates > 100_000, 'the buildings have plates and roofs')
  assert.deepEqual(dark, [])
})

test('a plate that leans is named, and a round edge is not', () => {
  const plate = (...ways: [number, number][]) => [{ name: 'body', places: new Float32Array([0, 0, 0, 40, 0, 0, 0, 40, 0]), normals: new Float32Array(ways.flatMap(([x, y]) => [x, y, Math.sqrt(1 - x * x - y * y)])), corners: new Uint32Array([0, 1, 2]) }]
  assert.equal(darkWhenTurned(plate([0, 0], [0, 0], [0, 0])), null)
  assert.match(darkWhenTurned(plate([0.3, 0.2], [0.3, 0.2], [0.3, 0.2]))!, /gets dark/)
  assert.equal(darkWhenTurned(plate([0.3, 0], [-0.15, 0.26], [-0.15, -0.26])), null)
})
