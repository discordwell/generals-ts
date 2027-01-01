// The repair that came with number 8 (docs/repairs.md). rust/logic/tests/inside.rs asks the other engine the same.

import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { G, Pro, TransportContain, type Object as GameObject } from '../src/engine/all.ts'

afterEach(() => void (Pro.repairs = 0))

/** How many soldiers a transport has made after its first turn that comes with two of them */
function madeBy(repairs: number, isDestroyed: boolean): number {
  Pro.repairs = repairs
  const inside: GameObject[] = [], transport: TransportContain = Object.create(TransportContain.prototype)
  const self = { isDestroyed: () => isDestroyed, getContain: () => transport, getControllingPlayer: () => ({ getDefaultTeam: () => null }) }
  Object.assign(transport, {
    m_payloadCreated: false, m_objectEnterExitInfo: new Map(), m_doorCloseCountdown: 0, getObject: () => self, findPayloadTemplate: () => null, monitorConditionChanges: () => {},
    getTransportContainModuleData: () => ({ m_initialPayload: { count: 2 }, m_healthRegen: 0 }), isValidContainerFor: () => true, addToContain: (man: GameObject) => void inside.push(man),
  })
  G.TheThingFactory = { newObject: () => ({}) } as unknown as typeof G.TheThingFactory
  transport.update()
  return inside.length
}

test('a transport that is destroyed before its first turn, with the parachute that it hangs in, makes nobody who would sit in it for ever', () => {
  assert.deepEqual([0, 7, 8].map(repairs => madeBy(repairs, true)), [2, 2, 0]) // a recording of number 7 goes on as it was
  assert.deepEqual([0, 7, 8].map(repairs => madeBy(repairs, false)), [2, 2, 2])
})
