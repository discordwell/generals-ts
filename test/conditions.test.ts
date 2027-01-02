// What a trait waits for (src/formats/conditions.ts) may not tell an enemy what he could not see: a plane that has its order and stands in its place yet still sleeps for him.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { answersOf, G, JetAIUpdate, ModelConditionFlags, ModelConditionFlagType, type Object as Thing, Relationship } from '../src/engine/all.ts'

test('a parked plane wakes with its order for its own side and who watches, and for an enemy when it goes', () => {
  const plane = { x: 0, health: 100, isIdle: true, flags: new ModelConditionFlags() }, side = { getRelationship: (team: unknown) => (team === 'ally' ? Relationship.ALLIES : Relationship.ENEMIES) }
  const ai: unknown = Object.assign(Object.create(JetAIUpdate.prototype) as object, { friend_needsRunway: () => true, isIdle: () => plane.isIdle })
  const thing = (): Thing => ({ getAI: () => ai, getPosition: () => ({ x: plane.x, y: 0 }), getOrientation: () => 0, getBodyModule: () => ({ getHealth: () => plane.health }), getDrawable: () => ({ getModelConditionFlags: () => plane.flags }), isEffectivelyDead: () => false, isDisabled: () => false, getControllingPlayer: () => side }) as unknown as Thing
  let frame = 0
  G.TheGameLogic = { getFrame: () => frame } as never
  const sleeps = (it: Thing, viewer: 'ally' | 'enemy' | 'watcher'): boolean => {
    G.ThePlayerList = { getLocalPlayer: () => ({ isPlayerActive: () => viewer !== 'watcher', getDefaultTeam: () => viewer }) } as never
    return answersOf(it, [{ name: 'parked', value: '' }]) === 1
  }
  const seen = (['ally', 'enemy', 'watcher'] as const).map(viewer => {
    Object.assign(plane, { x: 0, health: 100, isIdle: true })
    const it = thing(), said: boolean[] = [], look = (frames: number, now: Partial<typeof plane> = {}): void => { frame += frames; Object.assign(plane, now); said.push(sleeps(it, viewer)) }
    look(1) // It may have stood there for long.
    look(1, { health: 90 })
    look(140)
    look(9)
    look(1)
    look(1, { isIdle: false })
    look(1, { x: 1 })
    look(1, { isIdle: true })
    look(75)
    look(75)
    look(1, { health: 100 })
    look(151) // Nobody has looked meanwhile.
    plane.flags.set(ModelConditionFlagType.MODELCONDITION_JETAFTERBURNER, true)
    look(1)
    plane.flags.clear()
    return said.map(Number).join('')
  })
  assert.deepEqual(seen, ['1000100001010', '1000110001010', '1000100001010'])
})
