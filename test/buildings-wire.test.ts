// A fence of wire stood in the snow as a white curtain: its wire looked up to the sky, as a roof does, and snow lies on what looks up. tools/models/buildings/kit.py, `upright`.

import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { Glb } from '../src/formats/glb.ts'

const models = new URL('../models/', import.meta.url)

test('snow finds no hold on the upright wire of the fences round America\'s bases', () => {
  const white: string[] = []
  let fences = 0
  for (const file of readdirSync(models).filter(file => /^(ab|zb).*\.glb$/.test(file))) {
    const glb = new Glb(readFileSync(new URL(file, models)))
    for (const { attributes, indices } of glb.json.meshes!.filter(({ name }) => name === 'wire').flatMap(({ primitives }) => primitives)) {
      const places = glb.numbers(attributes.POSITION!, 'VEC3').values, looks = glb.numbers(attributes.NORMAL!, 'VEC3').values, corners = glb.numbers(indices!, 'SCALAR').values
      for (let t = 0; t < corners.length; t += 3) {
        const [a, b, c] = [0, 1, 2].map(k => places.slice(3 * corners[t + k]!, 3 * corners[t + k]! + 3)) as [Float64Array, Float64Array, Float64Array]
        const p = [0, 1, 2].map(k => b[k]! - a[k]!), q = [0, 1, 2].map(k => c[k]! - a[k]!), across = [p[1]! * q[2]! - p[2]! * q[1]!, p[2]! * q[0]! - p[0]! * q[2]!, p[0]! * q[1]! - p[1]! * q[0]!]
        if (Math.abs(across[1]!) > 0.2 * Math.hypot(...across)) continue // It lies, or leans.
        fences++
        // `coverAt` in rust/draw/src/enhance_lain.rs lays no snow on what looks up by less than a quarter.
        if ([0, 1, 2].some(k => looks[3 * corners[t + k]! + 1]! >= 0.25) && !white.includes(file)) white.push(file)
      }
    }
  }
  assert.ok(fences > 100, 'the bases have fences')
  assert.deepEqual(white, [])
})
