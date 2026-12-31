import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Coord3D, G, type Object as GameObject, ObjectID, type PartitionFilter, RailroadBehavior, Relationship } from '../src/engine/all.ts'

/** A train that has been loaded from a saved game and stands close together, the locomotive first. Every carriage is near enough for every other one. */
function train(length: number): RailroadBehavior[] {
  const all: { object: GameObject; behavior: RailroadBehavior }[] = []
  const find = (id: ObjectID): GameObject | null => all[id - 1]?.object ?? null
  G.TheGameLogic = { findObjectByID: find } as never
  G.ThePartitionManager = {
    getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D: (_pos: Coord3D, _radius: number, _kind: number, filters: PartitionFilter[]) => all.map(({ object }) => object).find(object => filters.every(filter => filter.allow(object))) ?? null,
  } as never
  for (let id = 1; id <= length; id++) {
    const behavior: RailroadBehavior = Object.create(RailroadBehavior.prototype)
    const object = {
      getID: () => id, findUpdateModule: () => behavior, getGeometryInfo: () => ({ getMajorRadius: () => 10 }), getPosition: () => new Coord3D(), getUnitDirectionVector2D: () => new Coord3D(1, 0, 0), getRelationship: () => Relationship.ALLIES,
      setProducer: () => {},
    } as unknown as GameObject
    Object.assign(behavior, { getObject: () => object, getRailroadBehaviorModuleData: () => ({}), m_isLocomotive: id === 1, m_hasEverBeenHitched: id > 1, m_trailerID: id < length ? id + 1 : ObjectID.INVALID_ID })
    all.push({ object, behavior })
  }
  return all.map(({ behavior }) => behavior)
}

test('the last carriage of a loaded train does not take its own locomotive for one more', () => {
  const [locomotive, ...carriages] = train(5)
  carriages[0]!.hitchNewCarriagebyProximity(1, { incReference() {} } as never)
  assert.deepEqual([locomotive!, ...carriages].map(behavior => behavior.m_trailerID), [2, 3, 4, 5, ObjectID.INVALID_ID])
})

test('a carriage that nobody pulls yet is taken', () => {
  const [, first, second] = train(3)
  first!.m_trailerID = ObjectID.INVALID_ID
  second!.m_hasEverBeenHitched = false
  first!.hitchNewCarriagebyProximity(1, { incReference() {} } as never)
  assert.equal(first!.m_trailerID, 3)
})
