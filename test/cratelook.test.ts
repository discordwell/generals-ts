import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type Shown, RowWriter } from '../src/browser/cratelook.ts'
import type { CrateModels, Known } from '../src/browser/cratemodels.ts'
import { Matrix3D, type RenderObjClass } from '../src/engine/all.ts'

const HEAD = 8, UNIT = 20, TURN_ABOUT_Z = 2

/** A tank whose first bone is its turret, turned by this */
function tank(angle: number): RenderObjClass {
  const CapTransform = new Matrix3D(true)
  CapTransform.Rotate_Z(angle)
  const tree = { Pivot: [{ IsCaptured: false }, { IsCaptured: true, CapTransform }] }
  return { Get_Transform: () => new Matrix3D(true), Get_HTree: () => tree, Get_Sub_Object: () => ({ Is_Hidden: () => false }), Get_ObjectColor: () => 0 } as unknown as RenderObjClass
}

test('two tanks of one kind have a turret each', () => {
  const models = { pivots: (tree: { Pivot: unknown[] }) => tree.Pivot, animation: () => 0, house: () => 0 } as unknown as CrateModels
  const [first, second] = [tank(0.5), tank(-1)]
  const known = { look: 0, tree: (first as unknown as { Get_HTree(): unknown }).Get_HTree(), isControlled: true, treads: [-1, -1], parts: 1, others: [] } as unknown as Known
  const shown: Shown = { set: 0, marks: 0, opacity: 1, tint: [0, 0, 0], glow: 0, reach: 0, sun: 0 }
  const writer = new RowWriter(models)
  writer.begin()
  writer.add(first, known, 1, shown)
  writer.add(second, known, 2, shown)
  const block = writer.end(1), numbers = new Float32Array(block.buffer), from = HEAD + 2 * UNIT
  assert.equal(block[3], 2)
  assert.deepEqual([block[from], block[from + 2]], [1 | (TURN_ABOUT_Z << 16), 1 | (TURN_ABOUT_Z << 16)])
  assert.deepEqual([numbers[from + 1]!.toFixed(4), numbers[from + 3]!.toFixed(4)], ['0.5000', '-1.0000'])
})
