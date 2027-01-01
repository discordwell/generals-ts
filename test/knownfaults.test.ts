// The known faults of the original that a game by the rules "Optimized" has repaired. docs/repairs.md says what each one is. With the repairs the fault is gone, and without them the original's behaviour stays, which the comparison with the original needs.

import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import {
  AIDockProcessDockState, AIEnterState, AIFollowPathState, AIGroup, AIUpdateInterface, AttackNugget, BattlePlanBonuses, BattlePlanStatus, BattlePlanUpdate, BuildAssistant, BuildAssistant_LocalLegalToBuildOptions, CommandSourceType, Coord3D, CrateCollide, DisabledType, DozerAIUpdate, DozerPrimaryStateMachine, DozerTask, Energy, G, GeometryInfo, GeometryType, JetAIUpdate, leaveWalls, LegalBuildCode, lookForOtherWays, Object as GameObject,
  ObjectStatusTypes, OCLSpecialPower, OCLUpdate, PathfindZoneManager_UNINITIALIZED_ZONE, Pro, REPAIRS, ProductionEntry, ProductionUpdate, SpecialPowerModule, StateReturnType, StealthUpdate, TunnelContain, wayOutOfSite, Weapon, WeaponSet, WeaponStatus, AIGuardMachine, DemoTrapUpdate, KindOfType, PathfindCell_CellType, Pathfinder, PartitionFilterRejectByObjectStatus, Relationship, WeaponTemplate, GuardMode, type PartitionFilter, GameLogic, GameMessage, GameMessage_Type,
} from '../src/engine/all.ts'

afterEach(() => void (Pro.repairs = 0))

/** A thing that says 0, false and nothing to every question but these. */
const quiet = <T>(part: object = {}): T => new Proxy(part, { get: (target, name) => Reflect.get(target, name) ?? (() => null) }) as T
/** What happens without the repairs and with them. */
function both<T>(play: () => T): [open: T, closed: T] {
  Pro.repairs = 0
  const open = play()
  Pro.repairs = REPAIRS
  return [open, play()]
}
const UNFINISHED = ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION

test('a building whose weapon belongs to its special power does not fire it when a player orders an attack, and does when the power does', t => {
  const attacks: CommandSourceType[] = []
  t.mock.method(AIUpdateInterface.prototype, 'isAllowedToRespondToAiCommands', () => true)
  t.mock.method(AIUpdateInterface.prototype, 'privateAttackPosition', (_: Coord3D, __: number, source: CommandSourceType) => void attacks.push(source))
  const power: OCLSpecialPower = Object.create(OCLSpecialPower.prototype)
  Object.assign(power, { findOCL: () => ({ m_nuggets: [new AttackNugget()] }), getSpecialPowerTemplate: () => null })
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

test('a bomb clears a tunnel that does not outlive it, and comes to an end', t => {
  const inside: GameObject[] = [], thrown: GameObject[] = []
  const object = quiet<GameObject>({ getControllingPlayer: () => ({ getTunnelSystem: () => ({ getContainedItemsList: () => inside }) }) })
  const tunnel: TunnelContain = Object.create(TunnelContain.prototype)
  t.mock.method(tunnel, 'removeFromContain', (man: GameObject) => {
    if (thrown.push(man) > 5) throw new Error('it goes on for ever')
    if (tunnel.getTunnels()) inside.splice(inside.indexOf(man), 1)
  })
  // The first who is thrown out blows up, and the tunnel with him.
  const left = both(() => {
    Object.assign(tunnel, { m_isCurrentlyRegistered: true, getObject: () => object })
    inside.splice(0, 9, ...[1, 2, 3].map(() => quiet<GameObject>({ attemptDamage: () => void (tunnel.m_isCurrentlyRegistered = false) })))
    tunnel.harmAndForceExitAllContained(null)
    return inside.length
  })
  assert.deepEqual(left, [0, 2])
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
  const builderAt = (x: number, y: number): GameObject => quiet({ getPosition: () => new Coord3D(x, y, 0), getAI: () => quiet({ getLocomotorSet: () => quiet() }), getGeometryInfo: () => new GeometryInfo(GeometryType.GEOMETRY_CYLINDER, true, 10, 7, 7) })
  let isFree = true
  G.TheAI = quiet({ pathfinder: () => quiet({ clientSafeQuickDoesPathExist: () => true }) })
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

test('the bonus of a power plant that comes, goes or ends while the plant is disabled counts once', () => {
  const plant = (isDisabled: boolean): GameObject => quiet({ isDisabled: () => isDisabled, getTemplate: () => ({ getEnergyBonus: () => 5, getEnergyProduction: () => 10 }) })
  const energy: Energy = Object.create(Energy.prototype)
  const change = (what: 'addPowerBonus' | 'removePowerBonus', isDisabled: boolean): number => {
    Object.assign(energy, { m_owner: null, m_energyProduction: 20 })
    energy[what](plant(isDisabled))
    return energy.m_energyProduction
  }
  assert.deepEqual(both(() => [change('addPowerBonus', true), change('removePowerBonus', true), change('addPowerBonus', false), change('removePowerBonus', false)]), [[25, 15, 25, 15], [20, 20, 25, 15]])
})

test('an unfinished power plant that is disabled takes no power away', () => {
  let power = 10
  const plant: GameObject = Object.create(GameObject.prototype)
  Object.assign(plant, {
    m_behaviors: [], getAI: () => null, findModule: () => null, testStatus: (status: number) => status === UNFINISHED, getTemplate: () => ({ getEnergyProduction: () => 5, getEnergyBonus: () => 5 }),
    getControllingPlayer: () => ({ getEnergy: () => ({ adjustPower: (by: number, comes: boolean) => void (power += comes ? by : -by) }) }),
  })
  assert.deepEqual(both(() => {
    power = 10
    plant.onDisabledEdge(true)
    return power
  }), [5, 10])
})

test('who takes a pair back when one of the two is out gets the money for the other one', () => {
  let money = 0
  const factory: ProductionUpdate = Object.create(ProductionUpdate.prototype)
  Object.assign(factory, { getObject: () => ({ getControllingPlayer: () => ({ getMoney: () => ({ deposit: (sum: number) => void (money += sum) }) }) }), removeFromProductionQueue() {} })
  const takenBack = (produced: number): number => {
    money = 0
    const entry = new ProductionEntry()
    Object.assign(entry, { m_productionID: 7, m_objectToProduce: { calcCostToBuild: () => 300 }, m_productionQuantityTotal: 2, m_productionQuantityProduced: produced, destroy() {} })
    factory.m_productionQueue = entry
    factory.cancelUnitCreate(7)
    return money
  }
  assert.deepEqual(both(() => [takenBack(0), takenBack(1)]), [[300, 300], [300, 150]])
})

test('a crate that somebody has taken in this frame is there for nobody else', () => {
  const crate: CrateCollide = Object.create(CrateCollide.prototype)
  Object.assign(crate, { getCrateCollideModuleData: () => ({ m_pickupScience: -1 }), getObject: () => quiet({ isDestroyed: () => true, isAboveTerrain: () => false }) })
  const tank = quiet<GameObject>({ isKindOfMulti: () => true, getAIUpdateInterface: () => quiet(), isNeutralControlled: () => false })
  assert.deepEqual(both(() => crate.isValidToExecute(tank)), [true, false])
})

test('a bonus that comes and goes neither ends a reload nor begins it anew', () => {
  let now = 100, isFaster = false
  G.TheGameLogic = quiet({ getFrame: () => now, isInGameLogicUpdate: () => true })
  const make = (): Weapon => Object.assign(Object.create(Weapon.prototype) as Weapon, {
    m_template: { getDelayBetweenShots: () => (isFaster ? 240 : 300), getClipReloadTime: () => 0 }, m_ammoInClip: 9, m_whenPreAttackFinished: 0, m_whenLastReloadStarted: 100, m_whenWeCanFireAgain: 400, m_status: WeaponStatus.BETWEEN_FIRING_SHOTS, computeBonus() {},
  })
  assert.deepEqual(both(() => {
    // Both weapons share one reload, and the first one has fired in frame 100. A bonus is there for ten frames of each twenty.
    const weapons = [make(), Object.assign(make(), { m_whenLastReloadStarted: 0 })]
    const set: WeaponSet = Object.create(WeaponSet.prototype)
    Object.assign(set, { m_weapons: [...weapons, null] })
    const source = quiet<GameObject>({ isReloadTimeShared: () => true, getWeaponInWeaponSlot: (slot: number) => weapons[slot] ?? null })
    for (now = 100; now < 1000 && weapons[0]!.getStatus() !== WeaponStatus.READY_TO_FIRE; now++) {
      if (now % 10 !== 9) continue
      isFaster = !isFaster
      set.weaponSetOnWeaponBonusChange(source)
    }
    return now - 100
  }).map((frames, isClosed) => (isClosed ? frames > 240 && frames < 300 : frames < 60)), [true, true])
})

test('a reload that a change of the bonus has put back to before the first frame goes on', () => {
  let now = 5, delay = 300
  G.TheGameLogic = quiet({ getFrame: () => now, isInGameLogicUpdate: () => true })
  const weapon: Weapon = Object.assign(Object.create(Weapon.prototype) as Weapon, {
    m_template: { getDelayBetweenShots: () => delay, getClipReloadTime: () => 0 }, m_ammoInClip: 9, m_whenPreAttackFinished: 0, m_whenLastReloadStarted: 5, m_whenWeCanFireAgain: 245, m_status: WeaponStatus.BETWEEN_FIRING_SHOTS, computeBonus() {},
  })
  Pro.repairs = REPAIRS
  for (const [frame, next] of [[105, 300], [110, 240]] as const) {
    now = frame
    delay = next
    weapon.onWeaponBonusChange(quiet())
  }
  assert.equal(weapon.m_whenWeCanFireAgain, 246)
})

test('a truck that has not come near the dock does not dock', () => {
  let distance = 90, isAway = false
  G.ThePartitionManager = quiet({ getDistanceSquared: () => distance ** 2 })
  G.TheGameLogic = quiet({ getFrame: () => 1 })
  const state: AIDockProcessDockState = Object.create(AIDockProcessDockState.prototype)
  Object.assign(state, { getMachineOwner: () => quiet({ getAI: () => quiet() }), getMachineGoalObject: () => ({ getDockUpdateInterface: () => ({ cancelDock: () => void (isAway = true) }) }) })
  const { STATE_CONTINUE, STATE_FAILURE } = StateReturnType
  assert.deepEqual(both(() => [90, 1200].map(far => {
    distance = far
    return state.onEnter()
  })), [[STATE_CONTINUE, STATE_CONTINUE], [STATE_CONTINUE, STATE_FAILURE]])
  assert.ok(isAway, 'its place is free again')
})

test('whoever loses a building with a plan loses the plan, and whoever takes it has it', () => {
  const change = (counts: Map<string, number>, name: string) => ({ changeBattlePlan: (_: BattlePlanStatus, by: number) => void counts.set(name, (counts.get(name) ?? 0) + by) })
  assert.deepEqual(both(() => {
    const counts = new Map([['old', 1], ['new', 0]])
    const plan: BattlePlanUpdate = Object.create(BattlePlanUpdate.prototype)
    Object.assign(plan, { m_planAffectingArmy: BattlePlanStatus.PLANSTATUS_SEARCHANDDESTROY, m_bonuses: new BattlePlanBonuses() })
    plan.onCapture(change(counts, 'old') as never, change(counts, 'new') as never)
    return [...counts.values()]
  }), [[1, 0], [0, 1]])
})

test('nobody gets into something that is far above him, and everybody into what has landed', t => {
  const at = (z: number) => ({ getPosition: () => new Coord3D(100, 100, z), getGeometryInfo: () => ({ getMaxHeightAbovePosition: () => 13, getMinorRadius: () => 20, getMajorRadius: () => 20, getGeomType: () => GeometryType.GEOMETRY_CYLINDER }) })
  t.mock.method(Object.getPrototypeOf(AIEnterState.prototype) as { update(): StateReturnType }, 'update', () => StateReturnType.STATE_SUCCESS)
  G.TheActionManager = quiet({ canEnterObject: () => true })
  const getsIn = (height: number): boolean => {
    let isIn = false
    const state: AIEnterState = Object.create(AIEnterState.prototype)
    // He has just come out and still hangs a little above the ground himself.
    Object.assign(state, {
      m_goalPosition: new Coord3D(), getMachineOwner: () => quiet({ ...at(21), isAboveTerrain: () => true, getAI: () => quiet({ getLastCommandSource: () => CommandSourceType.CMD_FROM_PLAYER }) }),
      getMachineGoalObject: () => quiet({ ...at(20 + height), isAboveTerrain: () => true, getContain: () => ({ addToContain: () => void (isIn = true) }) }),
    })
    state.update()
    return isIn
  }
  assert.deepEqual(both(() => [getsIn(65), getsIn(5)]), [[true, true], [false, true]])
})

test('who cannot get up to a house that stands higher stops trying', t => {
  const at = (z: number) => ({ getPosition: () => new Coord3D(100, z, z), getGeometryInfo: () => ({ getMaxHeightAbovePosition: () => 13, getMinorRadius: () => 20, getMajorRadius: () => 20, getGeomType: () => GeometryType.GEOMETRY_CYLINDER }) })
  t.mock.method(Object.getPrototypeOf(AIEnterState.prototype) as { update(): StateReturnType }, 'update', () => StateReturnType.STATE_SUCCESS)
  G.TheActionManager = quiet({ canEnterObject: () => true })
  const state: AIEnterState = Object.create(AIEnterState.prototype)
  Object.assign(state, {
    m_goalPosition: new Coord3D(), getMachineOwner: () => quiet({ ...at(20), isAboveTerrain: () => false, getAI: () => quiet({ getLastCommandSource: () => CommandSourceType.CMD_FROM_PLAYER }) }),
    getMachineGoalObject: () => quiet({ ...at(58), isAboveTerrain: () => false }),
  })
  assert.deepEqual(both(() => state.update()), [StateReturnType.STATE_SUCCESS, StateReturnType.STATE_SUCCESS])
})

test('something hidden that is disabled can be found, and a vehicle without a crew is not hidden', () => {
  G.TheGameLogic = quiet({ getFrame: () => 100 })
  G.TheAudio = quiet()
  G.ThePlayerList = quiet({ getLocalPlayer: () => quiet() })
  const { OBJECT_STATUS_DETECTED, OBJECT_STATUS_STEALTHED } = ObjectStatusTypes
  const { DISABLED_EMP, DISABLED_UNMANNED } = DisabledType
  const found = (by: DisabledType): string => {
    const now = new Set<number>([OBJECT_STATUS_STEALTHED])
    const mask = (change: 'add' | 'delete') => (bits: { test(bit: number): boolean }) => [OBJECT_STATUS_DETECTED, OBJECT_STATUS_STEALTHED].forEach(bit => bits.test(bit) && now[change](bit))
    const self = quiet<GameObject>({
      getStatusBits: () => ({ test: (bit: number) => now.has(bit) }), setStatus: mask('add'), clearStatus: mask('delete'), isDisabled: () => true, isDisabledByType: (type: DisabledType) => type === by,
      getTemplate: () => ({ getSoundStealthOn: () => ({ clone: () => quiet() }), getSoundStealthOff: () => ({ clone: () => quiet() }) }),
    })
    const hidden: StealthUpdate = Object.create(StealthUpdate.prototype)
    Object.assign(hidden, { m_enabled: true, m_detectionExpiresFrame: 200, m_stealthAllowedFrame: 0, m_framesGranted: 0, getObject: () => self, calcStealthOwner: () => self, getStealthUpdateModuleData: () => quiet(), getRevealDistanceFromTarget: () => 0, calcSleepTime: () => 1 })
    // The logic asks this before it calls update.
    if (hidden.getDisabledTypesToProcess().test(by)) hidden.update()
    return [...now].map(bit => (bit === OBJECT_STATUS_DETECTED ? 'found' : 'hidden')).join(' ')
  }
  assert.deepEqual(both(() => [found(DISABLED_EMP), found(DISABLED_UNMANNED)]), [['hidden', 'hidden'], ['hidden found', 'found']])
})

/** A box of 80 by 100 in the middle of the map, and what the engine says of the ground below it */
function building(): GameObject {
  const it = quiet<GameObject>({ getID: () => 9, getPosition: () => new Coord3D(500, 500, 0), getOrientation: () => 0, getGeometryInfo: () => new GeometryInfo(GeometryType.GEOMETRY_BOX, false, 20, 40, 50) })
  G.TheGameLogic = quiet({ findObjectByID: () => it })
  G.TheAI = quiet({ pathfinder: () => quiet({ getCell: () => ({ getObstacleID: () => 9 }), clientSafeQuickDoesPathExist: () => true }) })
  G.ThePartitionManager = quiet({
    tryPosition(center: Coord3D, distance: number, angle: number, _: object, result: Coord3D) {
      result.x = center.x + distance * Math.cos(angle)
      result.y = center.y + distance * Math.sin(angle)
      return true
    },
  })
  return it
}

test('who stands idle inside the walls comes out, and who works there, or is a part of the building, stays', () => {
  building()
  const goesTo = (x: number, more: object = {}, task = false, source: CommandSourceType = CommandSourceType.CMD_FROM_PLAYER): boolean => {
    let place: Coord3D | null = null
    const ai = { getLastCommandSource: () => source, getLocomotorSet: () => quiet(), isDoingGroundMovement: () => true, getDozerAIInterface: () => ({ isAnyTaskPending: () => task }), aiMoveToPosition: (to: Coord3D) => void (place = to) }
    const unit = quiet<GameObject>({
      getAI: () => ai, getLayer: () => 1, isMobile: () => true, isKindOf: () => false, testStatus: () => false, getPosition: () => new Coord3D(x, 500, 0), getBehaviorModules: () => [],
      getGeometryInfo: () => new GeometryInfo(GeometryType.GEOMETRY_CYLINDER, true, 10, 7, 7), ...more,
    })
    assert.equal(leaveWalls(unit), place !== null)
    return place !== null && Math.abs((place as Coord3D).x - 500) >= 47
  }
  assert.equal(goesTo(510), true)
  assert.equal(goesTo(560), false)
  assert.equal(goesTo(510, {}, true), false)
  // A map or a script has put him there.
  assert.equal(goesTo(510, {}, false, CommandSourceType.CMD_FROM_AI), false)
  assert.equal(goesTo(510, { getContainedBy: () => quiet() }), false)
  assert.equal(goesTo(510, { getBehaviorModules: () => [{ getSlavedUpdateInterface: () => ({ getSlaverID: () => 9 }) }] }), false)
})

test('when a building is put into the way of somebody he looks for another way', () => {
  const site = building(), asked: string[] = []
  const wayOf = (...points: [number, number][]) => {
    const nodes = points.map(([x, y]) => ({ getPosition: () => new Coord3D(x, y, 0), next: null as object | null, getNextOptimized() { return this.next } }))
    nodes.forEach((node, i) => void (node.next = nodes[i + 1] ?? null))
    return { getFirstNode: () => nodes[0] }
  }
  const unit = (name: string, way: object | null, ignored = 0, isOnGround = true): GameObject =>
    quiet({ getAI: () => ({ getPath: () => way, isDoingGroundMovement: () => isOnGround, getIgnoredObstacleID: () => ignored, lookForWayAgain: () => void asked.push(name) }) })
  const through = wayOf([100, 480], [900, 520])
  const units = [unit('through', through), unit('beside', wayOf([100, 700], [900, 700])), unit('stands', null), unit('goes into it', through, 9), unit('flies', through, 0, false), unit('turns before it', wayOf([100, 500], [300, 500], [300, 900]))]
  units.forEach((one, i) => void Object.assign(one, { getNextObject: () => units[i + 1] ?? null }))
  Object.assign(G.TheGameLogic!, { getFirstObject: () => units[0], getFrame: () => 100 })
  lookForOtherWays(site)
  assert.deepEqual(asked, ['through'])
})

test('a building that has just been begun is found by the next order of the same frame', () => {
  G.TheTerrainLogic = quiet()
  G.TheAI = quiet({ pathfinder: () => quiet() })
  const dozer: DozerAIUpdate = Object.create(DozerAIUpdate.prototype)
  Object.assign(dozer, { m_dockPoint: [[], [], []], createMachines() {}, newTask() {}, getObject: () => quiet({ getPosition: () => new Coord3D() }) })
  assert.deepEqual(both(() => {
    let place: Coord3D | null = null, found: Coord3D | null = null
    const site = quiet<GameObject>({ setPosition: (to: Coord3D) => void (place = to), getBodyModule: () => quiet(), friend_getPartitionData: () => ({ updateCellsTouched: () => void (found = place) }) })
    G.TheThingFactory = quiet({ newObject: () => site })
    dozer.construct(quiet({ getTemplateGeometryInfo: () => new GeometryInfo(GeometryType.GEOMETRY_BOX, false, 20, 40, 50) }), new Coord3D(500, 500, 0), 0, quiet(), true)
    return found !== null && found === place
  }), [false, true])
})

test('who stands where a building was begun or has gone builds in the places that he can reach, and in no others', () => {
  // The zones below the building, from cell 5 to 14 both ways, are not known. A cliff along column 20 parts zone 1 from zone 2.
  const { CELL_CLEAR, CELL_CLIFF, CELL_OBSTACLE } = PathfindCell_CellType, cells = new Map<string, { zone: number }>()
  const cellAt = (x: number, y: number): { zone: number } => {
    const key = `${x} ${y}`, isBelow = x > 4 && x < 15 && y > 4 && y < 15
    if (!cells.has(key)) cells.set(key, Object.assign({ zone: isBelow ? PathfindZoneManager_UNINITIALIZED_ZONE : x < 20 ? 1 : 2 }, { getZone(this: { zone: number }) { return this.zone }, getType: () => (isBelow ? CELL_OBSTACLE : x === 20 ? CELL_CLIFF : CELL_CLEAR) }))
    return cells.get(key)!
  }
  G.TheTerrainLogic = quiet({ getMaximumPathfindExtent: (extent: { isInRegionNoZ: () => boolean }) => void (extent.isInRegionNoZ = () => true), getGroundHeight: () => 0, getLayerForDestination: () => 1 })
  const pathfinder: Pathfinder = Object.assign(Object.create(Pathfinder.prototype) as Pathfinder, {
    getClippedCell: (_: number, at: Coord3D) => cellAt(Math.floor(at.x / 10), Math.floor(at.y / 10)), getCell: (_: number, x: number, y: number) => cellAt(x, y),
    m_zoneManager: { getEffectiveZone: (_: number, __: boolean, zone: number) => zone, getEffectiveTerrainZone: (zone: number) => zone },
  })
  G.TheAI = quiet({ pathfinder: () => pathfinder })
  const kind = { isKindOf: () => false, getTemplateGeometryInfo: () => new GeometryInfo(GeometryType.GEOMETRY_BOX, false, 20, 40, 50) }, assistant: BuildAssistant = Object.create(BuildAssistant.prototype)
  const mayBuild = (from: number, to: number): boolean => {
    const locomotors = { getValidSurfaces: () => 1 }, at = new Coord3D(from, 100, 0)
    const ai = { getLocomotorSet: () => locomotors, isQuickPathAvailable: (place: Coord3D) => pathfinder.clientSafeQuickDoesPathExistForUI(locomotors as never, at, place) }
    const worker = quiet<GameObject>({ getAIUpdateInterface: () => ai, getAI: () => ai, getPosition: () => at })
    return assistant.isLocationLegalToBuild(new Coord3D(to, 100, 0), kind as never, 0, BuildAssistant_LocalLegalToBuildOptions.CLEAR_PATH, worker, null) === LegalBuildCode.LBC_OK
  }
  assert.deepEqual(both(() => [mayBuild(30, 180), mayBuild(30, 300), mayBuild(100, 180), mayBuild(100, 300)]), [[true, false, true, true], [true, false, true, false]])
})

/** Something that is being built or is finished */
const site = (isBegun: boolean, more: object = {}): GameObject => quiet({ testStatus: (status: number) => status === UNFINISHED && isBegun, getID: () => 9, isKindOf: (kind: KindOfType) => kind === KindOfType.KINDOF_STRUCTURE, getTemplate: () => ({ getFenceWidth: () => 0 }), ...more })

test('shots and looks go through a building that has only been begun, and one at which somebody shoots is hit', () => {
  const weapon: WeaponTemplate = Object.create(WeaponTemplate.prototype)
  Object.assign(weapon, { getDamageType: () => -1, getProjectileCollideMask: () => ~0 })
  const shell = quiet<GameObject>({ getRelationship: () => Relationship.ENEMIES })
  const stops = (isBegun: boolean, victim = 5): boolean => weapon.shouldProjectileCollideWith(null, shell, site(isBegun), victim)
  assert.deepEqual(both(() => [stops(true), stops(false), stops(true, 9)]), [[true, true, true], [false, true, true]])

  const wall = { getType: () => PathfindCell_CellType.CELL_OBSTACLE, isObstaclePresent: () => false, isObstacleTransparent: () => false, getObstacleID: () => 9 }
  const hides = (isBegun: boolean): number => {
    G.TheGameLogic = quiet({ findObjectByID: () => site(isBegun) })
    return Pathfinder.attackBlockedByObstacleCallback(null!, null, wall as never, 0, 0, { skipCount: 0, obj: quiet<GameObject>({ getBehaviorModules: () => [] }), victim: null, victimCell: null } as never)
  }
  assert.deepEqual(both(() => [hides(true), hides(false)]), [[1, 1], [0, 1]])
})

test('nobody builds a crate away that gives something to anybody, and scrap is cleared away', () => {
  const crate = (isScrap: boolean): GameObject => quiet({ isKindOf: (kind: KindOfType) => kind === KindOfType.KINDOF_CRATE || kind === KindOfType.KINDOF_CLEARED_BY_BUILD, getBehaviorModules: () => [{ getCollide: () => ({ isSalvageCrateCollide: () => isScrap }) }] })
  const assistant: BuildAssistant = Object.create(BuildAssistant.prototype)
  const answers = (isScrap: boolean) => {
    let left: GameObject | null = crate(isScrap)
    G.ThePartitionManager = quiet({ iteratePotentialCollisions: () => ({ first: () => left, next: () => (left = null) }), iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType: () => ({ first: () => null }) })
    const shape = new GeometryInfo(GeometryType.GEOMETRY_BOX, false, 20, 40, 50)
    return [assistant.isRemovableForConstruction(crate(isScrap)), assistant.isLocationClearOfObjects(new Coord3D(), quiet({ getTemplateGeometryInfo: () => shape, getFactoryExitWidth: () => 0, getFactoryExtraBibWidth: () => 0 }), 0, null, 0, null) === LegalBuildCode.LBC_OK]
  }
  assert.deepEqual(both(() => [answers(false), answers(true)]), [[[true, true], [true, true]], [[false, false], [true, true]]])
})

test('guards shoot at a building that is begun last of all, and aircraft not at all', () => {
  const begun = site(true, { getID: () => 1 }), soldier = quiet<GameObject>({ getID: () => 2 })
  const aimsAt = (isPlane: boolean, ...near: GameObject[]): number => {
    const isLeft = (filter: PartitionFilter, thing: GameObject): boolean => !(filter instanceof PartitionFilterRejectByObjectStatus) || !thing.testStatus(UNFINISHED)
    G.ThePartitionManager = quiet({ getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D: (_: Coord3D, __: number, ___: number, filters: PartitionFilter[]) => near.find(thing => filters.every(filter => isLeft(filter, thing))) ?? null })
    G.TheAI = quiet({ getAdjustedVisionRangeForObject: () => 100, getAiData: () => quiet() })
    let aim = 0
    const guard: AIGuardMachine = Object.create(AIGuardMachine.prototype)
    Object.assign(guard, {
      getOwner: () => quiet({ isAbleToAttack: () => true, isKindOf: (kind: KindOfType) => isPlane && kind === KindOfType.KINDOF_AIRCRAFT, getTeam: () => ({ getPrototype: () => ({ getTemplateInfo: () => ({ m_attackCommonTarget: false }) }) }), getTemplate: () => ({ isEnterGuard: () => false }), getPosition: () => new Coord3D() }),
      findTargetToGuardByID: () => null, getPositionToGuard: () => new Coord3D(), getAreaToGuard: () => null, getGuardMode: () => GuardMode.GUARDMODE_NORMAL, setNemesisID: (id: number) => void (aim = id),
    })
    guard.lookForInnerTarget()
    return aim
  }
  assert.deepEqual(both(() => [aimsAt(false, begun, soldier), aimsAt(false, begun), aimsAt(true, begun)]), [[1, 1, 1], [2, 1, 0]])
})

test('an order that the screen does not offer is left out of every game and not only of those over a network', () => {
  const order = new GameMessage(GameMessage_Type.MSG_SELL)
  order.friend_setPlayerIndex(1)
  const player = { getPlayerIndex: () => 1, getCurrentSelection: () => ({ getLiveObjects: () => [quiet({ getControllingPlayer: () => player, getCommandSetString: () => 'no button to sell it' })] }) }
  G.ThePlayerList = quiet({ getNthPlayer: () => player })
  G.TheControlBar = quiet({ findCommandSet: () => ({ getCommandButton: () => null }) })
  const logic: GameLogic = Object.create(GameLogic.prototype)
  let carriedOut = 0
  Object.assign(logic, { logicMessageDispatcher: () => void carriedOut++ })
  assert.deepEqual(both(() => {
    carriedOut = 0
    logic.processCommandList({ getFirstMessage: () => order } as never)
    return carriedOut
  }), [1, 0])
})

test('a jet whose airfield is sold or destroyed while it takes off flies on, where the original ends', t => {
  t.mock.method(AIFollowPathState.prototype, 'update', () => StateReturnType.STATE_CONTINUE)
  G.TheGameLogic = quiet({ findObjectByID: () => null })
  let lift = 0
  const ai = quiet({ getCurLocomotor: () => quiet({ setMaxLift: (to: number) => void (lift = to) }) })
  const jet = quiet<GameObject>({ getAIUpdateInterface: () => ai, getAI: () => ai, isEffectivelyDead: () => false, getProducerID: () => 7, getPosition: () => new Coord3D() })
  const jetAI: JetAIUpdate = Object.create(JetAIUpdate.prototype), TAKING_OFF = 1005
  Object.assign(jetAI, { getObject: () => jet, getJetAIUpdateModuleData: () => ({ m_needsRunway: true }) })
  const state = Object.assign(jetAI.makeStateMachine()!.internalGetState(TAKING_OFF), { m_maxLift: 100 })
  assert.equal(state.update(), StateReturnType.STATE_CONTINUE)
  assert.equal(lift, 100)
})
