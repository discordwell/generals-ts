// With ?rust the objects of the page are twins of those in Rust, and only Rust says who comes and who goes (src/rust/twins.ts).

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { G, GameLogic, Object as Thing, ObjectStatusMaskType, ObjectStatusTypes, type ThingTemplate, type WeaponTemplate } from '../src/engine/all.ts'
import { isHiddenShot } from '../src/rust/logic.ts'
import { destroy, make, onlyByRust } from '../src/rust/twins.ts'

/** A thing of which only the number counts, and what else happens when it goes */
function thing(id: number, onDestroy: () => void = () => {}): Thing {
  const it: Thing = Object.assign(Object.create(Thing.prototype), {
    m_id: id, m_status: new ObjectStatusMaskType(), setStatus: (status: ObjectStatusMaskType) => { it.m_status.set_BitFlags(status) }, getBehaviorModules: () => [], m_behaviors: [], getAIUpdateInterface: () => null, onDestroy, isKindOf: () => false, hasAnySpecialPower: () => false,
  })
  logic.addObjectToLookupTable(it)
  return it
}
const logic: GameLogic = Object.assign(Object.create(GameLogic.prototype), { m_objVector: [], m_objectsToDestroy: [] })
G.TheGameLogic = logic

test('a tank is made with a turret beside it, and the turret that Rust has told of before is still there', () => {
  const turret = thing(12)
  G.TheThingFactory = { newObject: () => {
    const first = logic.getObjectIDCounter()
    logic.setObjectIDCounter(first + 2)
    thing(first + 1)
    return thing(first)
  } } as unknown as typeof G.TheThingFactory
  const tank = make(logic, 11, {} as ThingTemplate, null)
  assert.equal(logic.m_objectsToDestroy.length, 1)
  for (const it of logic.m_objectsToDestroy.splice(0)) logic.removeObjectFromLookupTable(it)
  assert.deepEqual([logic.findObjectByID(11), logic.findObjectByID(12)], [tank, turret])
  assert.equal(logic.m_objVector.length, 13)
})

test('a twin that goes takes nobody with it', () => {
  const rider = thing(8)
  const transport = thing(9, () => logic.destroyObject(rider))
  onlyByRust(logic, () => destroy(logic, transport))
  assert.deepEqual([transport.isDestroyed(), rider.isDestroyed()], [true, false])
  // At the end of a game everybody goes, as without Rust.
  logic.destroyObject(rider)
  assert.ok(rider.isDestroyed())
})

test('whom Rust has called destroyed a frame before he has gone goes here too', () => {
  const victim = thing(10), before = logic.m_objectsToDestroy.length
  victim.m_status.set(ObjectStatusTypes.OBJECT_STATUS_DESTROYED)
  destroy(logic, victim)
  assert.equal(logic.m_objectsToDestroy.length, before + 1)
})

test('the shot of a sniper who hides is seen by his own player alone, until somebody finds him', () => {
  const sniper = thing(20), states = new Set<ObjectStatusTypes>([ObjectStatusTypes.OBJECT_STATUS_STEALTHED]), rifle = { isPlayFXWhenStealthed: () => false } as WeaponTemplate
  let isMine = false
  Object.assign(sniper, { testStatus: (state: ObjectStatusTypes) => states.has(state), isLocallyControlled: () => isMine })
  assert.equal(isHiddenShot(sniper, rifle), true)
  isMine = true
  assert.equal(isHiddenShot(sniper, rifle), false)
  isMine = false
  states.add(ObjectStatusTypes.OBJECT_STATUS_DETECTED)
  assert.equal(isHiddenShot(sniper, rifle), false)
})
