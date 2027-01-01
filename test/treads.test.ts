// A model goes to the graphics card before anybody has built a tank with it. The crate then took its tracks for a picture that moves by itself: they ran on while the tank stood, since only a tank that is there says
// how far they have gone.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isTread, movesTracks } from '../src/browser/cratemodels.ts'
import { LinearOffsetTextureMapperClass, MaterialInfoClass, type ThingTemplate, VertexMaterialClass } from '../src/engine/all.ts'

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

// A column of tanks that only drives over a bridge in a mission is one model, and no tank. Its tracks stood still, since nobody said how far they had gone.
test('the tracks of a model that no tank has run on by themselves', () => {
  const thingOf = (...modules: object[]) => ({ getDrawModuleInfo: () => ({ getCount: () => modules.length, getNthData: (i: number) => modules[i] }) }) as unknown as ThingTemplate
  assert.equal(movesTracks(thingOf({}, { m_treadAnimationRate: 2 })), true)
  assert.equal(movesTracks(thingOf({})), false)
  assert.equal(movesTracks(thingOf({ m_treadAnimationRate: 0 })), false)
  assert.equal(movesTracks(null), true) // Nobody knows whose it is.
})
