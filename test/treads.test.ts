// With ?draw=new a model goes to the graphics card before anybody has built a tank with it. The crate then took its tracks for a picture that moves by itself: they ran on while the tank stood, since only a tank that is there says
// how far they have gone.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isTread } from '../src/browser/cratemodels.ts'
import { LinearOffsetTextureMapperClass, MaterialInfoClass, VertexMaterialClass } from '../src/engine/all.ts'

const meshOf = (name: string, moves: boolean) => {
  const material = new VertexMaterialClass(), materials = new MaterialInfoClass()
  if (moves) (material as unknown as { Mapper: unknown[] }).Mapper[0] = Object.create(LinearOffsetTextureMapperClass.prototype)
  materials.Add_Vertex_Material(material)
  return { Get_Name: () => name, Get_Material_Info: () => materials }
}

test('the tracks of a tank are known by its model alone', () => {
  assert.equal(isTread(meshOf('TANK.TREADSL01', true)), true)
  assert.equal(isTread(meshOf('tank.treadsr01', true)), true)
  assert.equal(isTread(meshOf('TANK.TREADSL01', false)), false) // Its picture stands still.
  assert.equal(isTread(meshOf('FACTORY.BELT', true)), false) // It moves by itself.
})
