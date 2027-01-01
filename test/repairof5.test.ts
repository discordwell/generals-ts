// The repair that came with number 5 (docs/repairs.md). rust/logic/tests/repairs.rs asks the other engine the same.

import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { Coord3D, G, Pro, ScriptActions } from '../src/engine/all.ts'

afterEach(() => void (Pro.repairs = 0))

/** A thing that says 0, false and nothing to every question but these. */
const quiet = <T>(part: object = {}): T => new Proxy(part, { get: (target, name) => Reflect.get(target, name) ?? (() => null) }) as T

test('who finds no tech building in the area that the script names is not sent to the corner of the map', () => {
  const sent: unknown[] = [], ai = quiet({ aiMoveToObject: (goal: unknown) => void sent.push(goal) }), soldier = quiet({ getAIUpdateInterface: () => ai, getAI: () => ai, getPosition: () => new Coord3D(5, 5, 0) }), derrick = {}
  const members = () => { let isDone = false; return { done: () => isDone, cur: () => soldier, advance: () => { isDone = true } } }
  let isThere = false
  G.TheScriptEngine = quiet({ getTeamNamed: () => quiet({ iterate_TeamMemberList: members, getEstimateTeamPosition: () => new Coord3D(5, 5, 0) }), getUnitNamed: () => soldier, getQualifiedTriggerAreaByName: () => ({}), getObjectTypes: () => ({ getListSize: () => 1, getNthInList: () => 'Derrick' }) })
  G.TheThingFactory = quiet({ findTemplate: (name: string) => name === 'Derrick' ? {} : null })
  G.ThePartitionManager = quiet({ getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D: () => isThere ? derrick : null })
  const send = (repairs: number): unknown[] => {
    Pro.repairs = repairs
    sent.length = 0
    const actions = new ScriptActions()
    actions.doMoveTeamTowardsNearest('team', 'Tech Buildings', 'CombatZone')
    actions.doMoveUnitTowardsNearest('unit', 'Tech Buildings', 'CombatZone')
    return [...sent]
  }
  assert.deepEqual([0, 4, 5].map(send), [[null, null], [null, null], []])
  isThere = true
  assert.deepEqual([0, 5].map(send), [[derrick, derrick], [derrick, derrick]])
})
