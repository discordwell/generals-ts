// The known faults of the original that the rule faultsClosed closes. docs/pro-rules.md says what each one is. With the rule the fault is gone, and without it the original's behaviour stays, which the comparison with the original needs.

import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import {
  AIGroup, AIUpdateInterface, AttackNugget, CommandSourceType, Coord3D, DisabledType, DozerPrimaryStateMachine, DozerTask, G, GeometryInfo, GeometryType, ObjectStatusTypes, OCLSpecialPower, OCLUpdate, Pro, SpecialPowerModule,
  TunnelContain, wayOutOfSite, type Object as GameObject,
} from '../src/engine/all.ts'

afterEach(() => void (Pro.faultsClosed = 0))

/** A thing that says 0, false and nothing to every question but these. */
const quiet = <T>(part: object = {}): T => new Proxy(part, { get: (target, name) => Reflect.get(target, name) ?? (() => null) }) as T
/** What happens without the rule and with it. */
function both<T>(play: () => T): [open: T, closed: T] {
  Pro.faultsClosed = 0
  const open = play()
  Pro.faultsClosed = 1
  return [open, play()]
}
const UNFINISHED = ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION

test('a building whose weapon belongs to its special power does not fire it when a player orders an attack, and does when the power does', t => {
  const attacks: CommandSourceType[] = []
  t.mock.method(AIUpdateInterface.prototype, 'isAllowedToRespondToAiCommands', () => true)
  t.mock.method(AIUpdateInterface.prototype, 'privateAttackPosition', (_: Coord3D, __: number, source: CommandSourceType) => void attacks.push(source))
  const power: OCLSpecialPower = Object.create(OCLSpecialPower.prototype)
  power.findOCL = () => ({ m_nuggets: [new AttackNugget()] }) as never
  const ai: AIUpdateInterface = Object.create(AIUpdateInterface.prototype)
  Object.assign(ai, { getObject: () => quiet({ isKindOf: () => true, getBehaviorModules: () => [power] }) })
  const { CMD_FROM_AI, CMD_FROM_PLAYER } = CommandSourceType
  both(() => {
    ai.aiAttackPosition(new Coord3D(), 9, CMD_FROM_PLAYER)
    ai.aiAttackPosition(new Coord3D(), 9, CMD_FROM_AI)
  })
  assert.deepEqual(attacks, [CMD_FROM_PLAYER, CMD_FROM_AI, CMD_FROM_AI])
})

test('the power of an unfinished building is not ready', () => {
  G.TheGameLogic = quiet({ getFrame: () => 100 })
  const power: SpecialPowerModule = Object.create(SpecialPowerModule.prototype)
  Object.assign(power, { m_availableOnFrame: 0, m_pausedCount: 0, getObject: () => quiet({ testStatus: (status: number) => status === UNFINISHED }), getSpecialPowerModuleData: () => ({}) })
  assert.deepEqual(both(() => [power.isReady(), power.getPercentReady()]), [[true, 1], [false, 0]])
})

test('a building that is disabled while it is finished does not drop its supplies before the time', () => {
  const zone: OCLUpdate = Object.create(OCLUpdate.prototype)
  Object.assign(zone, { getObject: () => quiet({ isDisabled: () => true }) })
  const countOf = (from: number): number => {
    zone.m_nextCreationFrame = from
    zone.update()
    return zone.m_nextCreationFrame
  }
  assert.deepEqual(both(() => countOf(0)), [1, 0])
  // Its time stands still as before once it has begun.
  assert.deepEqual(both(() => countOf(500)), [501, 501])
})

test('an unfinished tunnel is none of the network, and a finished one is', () => {
  const inside: GameObject[] = [quiet()], known: GameObject[] = []
  const network = { getContainedItemsList: () => inside, getContainCount: () => 1, onTunnelCreated: (tunnel: GameObject) => void known.push(tunnel) }
  let isFinished = false
  const object = quiet<GameObject>({ getControllingPlayer: () => ({ getTunnelSystem: () => network }), testStatus: (status: number) => status === UNFINISHED && !isFinished })
  assert.deepEqual(both(() => {
    isFinished = false
    known.length = 0
    const tunnel: TunnelContain = Object.create(TunnelContain.prototype)
    Object.assign(tunnel, { m_needToRunOnBuildComplete: true, m_isCurrentlyRegistered: false, getObject: () => object })
    tunnel.onObjectCreated()
    const before = [known.length, tunnel.getContainCount(), tunnel.getContainedItemsList()]
    isFinished = true
    tunnel.onBuildComplete()
    return [before, [known.length, tunnel.getContainCount(), tunnel.getContainedItemsList()]]
  }), [[[1, 1, inside], [1, 1, inside]], [[0, 0, null], [1, 1, inside]]])
})

test('what is still being built is left out of a group that gets an order', () => {
  G.TheAI = quiet({ getNextGroupID: () => 1, destroyGroup() {} })
  const group = new AIGroup()
  const thing = (isFinished: boolean): GameObject => quiet({ testStatus: (status: number) => status === UNFINISHED && !isFinished, leaveGroup() {} })
  const finished = thing(true)
  for (const object of [thing(false), finished, thing(false)]) {
    group.m_memberList.push_back(object)
    group.m_memberListSize++
  }
  assert.equal(group.removeAnyObjectsUnderConstruction(), false)
  assert.equal(group.m_memberListSize, 1)
  assert.equal(group.m_memberList.first!.obj, finished)
})

test('nobody leaves something that he is not in', t => {
  const left: GameObject[] = []
  t.mock.method(AIUpdateInterface.prototype, 'getStateMachine', () => quiet({ setGoalObject: (goal: GameObject) => void left.push(goal) }))
  const me = quiet<GameObject>(), other = quiet<GameObject>({ getContain: () => ({ getContainedItemsList: () => [quiet()] }) }), mine = quiet<GameObject>({ getContain: () => ({ getContainedItemsList: () => [me] }) })
  const ai: AIUpdateInterface = Object.create(AIUpdateInterface.prototype)
  Object.assign(ai, { getObject: () => me })
  both(() => {
    ai.privateExit(other, CommandSourceType.CMD_FROM_PLAYER)
    ai.privateExit(mine, CommandSourceType.CMD_FROM_PLAYER)
  })
  assert.deepEqual(left.map(goal => goal === mine), [false, true, true])
})

test('a builder who sits in something begins none of his tasks, and begins them when he is out', () => {
  const taskOf = (car: GameObject | null): boolean => {
    const dozer = quiet<GameObject>({ getContainedBy: () => car, getAIUpdateInterface: () => ({ isIdle: () => true, getDozerAIInterface: () => ({ getMostRecentCommand: () => DozerTask.DOZER_TASK_BUILD }) }) })
    return DozerPrimaryStateMachine.isBuildMostImportant({ getMachineOwner: () => dozer } as never, null)
  }
  assert.deepEqual(both(() => [taskOf(quiet()), taskOf(null)]), [[true, true], [false, true]])
})

test('whoever stands where his building is to stand has to come out from under it', () => {
  const shape = new GeometryInfo(GeometryType.GEOMETRY_BOX, false, 20, 40, 50), place = new Coord3D(500, 500, 0)
  const builderAt = (x: number, y: number): GameObject => quiet({ getPosition: () => new Coord3D(x, y, 0), getGeometryInfo: () => new GeometryInfo(GeometryType.GEOMETRY_CYLINDER, true, 10, 7, 7) })
  let isFree = true
  G.ThePartitionManager = quiet({
    tryPosition(center: Coord3D, distance: number, angle: number, _: object, result: Coord3D) {
      result.x = center.x + distance * Math.cos(angle)
      result.y = center.y + distance * Math.sin(angle)
      return isFree
    },
  })
  const way = wayOutOfSite(builderAt(510, 505), place, shape, 0)
  assert.ok(way instanceof Coord3D && (Math.abs(way.x - 500) >= 47 || Math.abs(way.y - 500) >= 57), 'the way leads out')
  assert.equal(wayOutOfSite(builderAt(560, 500), place, shape, 0), null)
  // The same building turned by a quarter covers other ground.
  assert.notEqual(wayOutOfSite(builderAt(545, 500), place, shape, Math.fround(Math.PI / 2)), null)
  isFree = false
  assert.equal(wayOutOfSite(builderAt(510, 505), place, shape, 0), 'boxed in')
})

test('a new order of the player ends the right to walk through a building, and one that comes from the errand itself does not', t => {
  t.mock.method(AIUpdateInterface.prototype, 'isAllowedToRespondToAiCommands', () => true)
  t.mock.method(AIUpdateInterface.prototype, 'privateMoveToPosition', () => {})
  const ai: AIUpdateInterface = Object.create(AIUpdateInterface.prototype)
  Object.assign(ai, { getObject: () => quiet({ isKindOf: () => false, isDisabledByType: (_: DisabledType) => false }) })
  const ignoredAfter = (source: CommandSourceType): number => {
    ai.ignoreObstacleID(77)
    ai.aiMoveToPosition(new Coord3D(), source)
    return ai.getIgnoredObstacleID()
  }
  const { CMD_FROM_AI, CMD_FROM_PLAYER } = CommandSourceType
  assert.deepEqual(both(() => [ignoredAfter(CMD_FROM_PLAYER), ignoredAfter(CMD_FROM_AI)]), [[77, 77], [0, 77]])
})
