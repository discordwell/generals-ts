// The second list of repaired faults, those that people who play against each other complain about: docs/repairs.md. Here are the ones that a small game does not show well; judge/faults.ts plays the others.

import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import {
  ActiveBody, AIFreeToExitType, AIPlayer, AIStateType, AIUpdateInterface, BunkerBusterBehavior, ChinookAIUpdate, Coord3D, CrateCollide, DamageInfo, DamageType, ExperienceTracker, FlammableUpdate, G, HelixContain, InstantDeathBehavior, isLeftLying, isShutUp, KindOfType, type Object as GameObject,
  ModuleInfo_Nugget, ObjectID, ObjectStatusTypes, Player, PoisonedBehavior, Pro, REPAIRS, repairFiles, StealthUpdate, SupplyCenterDockUpdate, TransportContain, UndeadBody, WanderAIUpdate, Weapon, WeaponSet, WeaponTemplate, WeaponAntiMaskType, KindOfMaskType, type ThingTemplate, PI, STEALTH_NOT_WHILE_TAKING_DAMAGE,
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
const make = <T extends object>(kind: { prototype: T }, fields: object): T => Object.assign(Object.create(kind.prototype) as T, fields)
const frame = (now: number): void => void (G.TheGameLogic = quiet({ getFrame: () => now, findObjectByID: () => null }))

test('who follows the way of a script in a mission and has stood blocked on one spot for a minute goes through whoever bars it, by all rules, and nobody else does', () => {
  const { AI_FOLLOW_WAYPOINT_PATH_AS_TEAM, AI_MOVE_TO } = AIStateType
  const goesThrough = (seconds: number, state: number = AI_FOLLOW_WAYPOINT_PATH_AS_TEAM, isMission = true, moves = 0): boolean => {
    let now = 100
    G.TheGameLogic = quiet({ getFrame: () => now, isInSinglePlayerGame: () => isMission })
    const pos = new Coord3D(500, 500, 0)
    const lorry = make(AIUpdateInterface, {
      m_curLocomotor: null, m_blockedFrames: 0, m_ignoreCollisionsUntil: 0, m_wedgedFrames: 0, m_wedgedAt: new Coord3D(), getObject: () => quiet({ getPosition: () => pos }), getCurrentStateID: () => state, chooseGoodLocomotorFromCurrentSet() {}
    })
    for (; now < 100 + seconds * 30; now++) {
      lorry.m_isBlocked = true
      pos.x += moves
      lorry.doLocomotor()
    }
    return lorry.m_ignoreCollisionsUntil > now
  }
  assert.deepEqual([goesThrough(59), goesThrough(61), goesThrough(61, AI_MOVE_TO), goesThrough(61, undefined, false), goesThrough(61, undefined, true, 0.1)], [false, true, false, false, false])
})

test('what heals faster than it is disabled does not save it up', () => {
  const body = make(ActiveBody, { m_currentSubdualDamage: 0, m_maxHealth: 300, getActiveBodyModuleData: () => ({ m_subdualDamageCap: 600, m_maxHealth: 300 }) })
  const after = (...by: number[]): number => {
    body.m_currentSubdualDamage = 0
    for (const delta of by) body.internalAddSubdualDamage(delta)
    return body.m_currentSubdualDamage
  }
  assert.deepEqual(both(() => after(20, -50, -50)), [-80, 0])
  // And the cap as it is in the files, but for whoever has more health than that.
  assert.deepEqual(both(() => after(900)), [600, 600])
  body.m_maxHealth = 750
  assert.deepEqual(both(() => after(5000)), [600, 1500])
})

test('a bus on its first life that is hurt through its armor gets its second one only when that would have killed it', () => {
  const taken: number[] = []
  const plain = ActiveBody.prototype.attemptDamage
  ActiveBody.prototype.attemptDamage = info => void taken.push(info!.in.m_amount)
  try {
    const startsIn = (amount: number): boolean => {
      let starts = false
      const body = make(UndeadBody, { m_isSecondLife: false, getHealth: () => 100, estimateDamage: ({ m_amount }: { m_amount: number }) => m_amount / 4, startSecondLife: () => void (starts = true) }), info = new DamageInfo()
      info.in.m_amount = amount
      info.in.m_damageType = DamageType.DAMAGE_EXPLOSION
      body.attemptDamage(info)
      return starts
    }
    assert.deepEqual(both(() => [startsIn(150), startsIn(500)]), [[true, true], [false, true]])
  } finally {
    ActiveBody.prototype.attemptDamage = plain
  }
})

test('who is healed while he is shot at does not hide', () => {
  frame(100)
  const isHidden = (): boolean => {
    const self = quiet<GameObject>({ getStatusBits: () => ({ test: (status: number) => status === ObjectStatusTypes.OBJECT_STATUS_CAN_STEALTH, testForAny: () => false }), isKindOf: () => false, getBodyModule: () => ({ getLastDamageTimestamp: () => 100, getLastDamageInfo: () => ({ in: { m_damageType: DamageType.DAMAGE_HEALING } }) }) })
    return make(StealthUpdate, { getObject: () => self, getStealthUpdateModuleData: () => ({ m_stealthLevel: STEALTH_NOT_WHILE_TAKING_DAMAGE, m_requiredStatus: { any: () => false }, m_forbiddenStatus: null, m_stealthSpeed: 0 }) }).allowedToStealth(self)
  }
  assert.deepEqual(both(isHidden), [true, false])
})

test('poison and fire say who it was', () => {
  frame(50)
  const killers: number[] = []
  const victim = quiet<GameObject>({ getID: () => 7, attemptDamage: (info: DamageInfo) => void killers.push(info.in.m_sourceID), getStatusBits: () => ({ test: () => true }) })
  const hit = (type: number): DamageInfo => {
    const info = new DamageInfo()
    info.in.m_sourceID = 42 as ObjectID
    info.in.m_damageType = type as DamageType
    info.out.m_actualDamageDealt = 2
    return info
  }
  both(() => {
    const poison = make(PoisonedBehavior, { m_poisonDamageFrame: 0, m_poisonOverallStopFrame: 0, m_poisonSource: 0, getObject: () => victim, setWakeFrame: () => {}, getPoisonedBehaviorModuleData: () => ({ m_poisonDurationData: 90, m_poisonDamageIntervalData: 0 }) })
    poison.onDamage(hit(DamageType.DAMAGE_POISON))
    poison.update()
    const fire = make(FlammableUpdate, { m_flameSource: 0, m_lastFlameDamageDealt: 0, getObject: () => victim, getFlammableUpdateModuleData: () => ({ m_flameDamageExpirationDelay: 0, m_aflameDamageAmount: 3 }) })
    fire.onDamage(hit(DamageType.DAMAGE_FLAME))
    fire.doAflameDamage()
  })
  assert.deepEqual(killers, [0, 7, 42, 42])
})

test('a worker on a motorcycle gets no rank, and a soldier does', () => {
  const canBe = (isRiderTrainable: boolean | null): boolean => {
    const template = (is: boolean): object => ({ isTrainable: () => is }), rider = isRiderTrainable === null ? [] : [quiet({ getTemplate: () => template(isRiderTrainable) })]
    return make(ExperienceTracker, { m_parent: quiet({ getTemplate: () => template(true), getContain: () => ({ isRiderChangeContain: () => true, getContainedItemsList: () => rider }) }) }).isTrainable()
  }
  assert.deepEqual(both(() => [canBe(false), canBe(true), canBe(null)]), [[true, true, true], [false, true, true]])
})

test('nobody gets out of a car that is inside of something, and whoever sits in a bunker on a tank does', () => {
  const carrier = (encloses: boolean): GameObject => quiet({ getContain: () => ({ isEnclosingContainerFor: () => encloses }) })
  const isFree = (by: GameObject | null): boolean => make(TransportContain, { getObject: () => quiet({ getContainedBy: () => by, isUsingAirborneLocomotor: () => true }) }).isSpecificRiderFreeToExit(quiet())
  assert.deepEqual(both(() => [isFree(null), isFree(carrier(true)), isFree(carrier(false))]), [[true, true, true], [true, false, true]])
})

test('a helicopter learns from what the gun on it kills', () => {
  const sinks: number[] = []
  both(() => {
    const gun = quiet<GameObject>({ isKindOf: (kind: number) => kind === KindOfType.KINDOF_PORTABLE_STRUCTURE, getID: () => 9, getExperienceTracker: () => ({ setExperienceSink: (sink: number) => void sinks.push(sink) }) })
    make(HelixContain, { m_portableStructureID: ObjectID.INVALID_ID, getObject: () => quiet({ getID: () => 5 }) }).addToContain(gun)
  })
  assert.deepEqual(sinks, [5])
})

test('a bomb against bunkers that is shot down on its way clears none', () => {
  const clears = (hasArrived: boolean): number => {
    let count = 0
    G.TheGameLogic = quiet({ findObjectByID: () => quiet({ getContain: () => ({ isBustable: () => true, killAllContained: () => void count++ }) }) })
    make(BunkerBusterBehavior, { m_upgradeRequired: null, m_victimID: 3, getObject: () => quiet({ testStatus: () => hasArrived }), getBunkerBusterBehaviorModuleData: () => ({}) }).bustTheBunker()
    return count
  }
  assert.deepEqual(both(() => [clears(true), clears(false)]), [[1, 1], [1, 0]])
})

test('whoever sits in something, or on something that sits in something, is shut up', () => {
  const holder = (encloses: boolean, outside: GameObject | null = null): GameObject => quiet({ getContain: () => ({ isEnclosingContainerFor: () => encloses }), getContainedBy: () => outside })
  const inside = (by: GameObject | null): GameObject => quiet({ getContainedBy: () => by })
  assert.deepEqual([inside(null), inside(holder(false)), inside(holder(true)), inside(holder(false, holder(true)))].map(isShutUp), [false, false, true, true])
})

test('a tank that nothing ends after its death is taken away, and a bomb stays to burst once more', () => {
  const dead = (...kinds: number[]): boolean => isLeftLying(quiet({ getAI: () => ({}), isKindOf: (kind: number) => kinds.includes(kind), getBehaviorModules: () => [quiet()] }), new DamageInfo())
  assert.deepEqual([dead(KindOfType.KINDOF_VEHICLE), dead(KindOfType.KINDOF_PROJECTILE)], [true, false])
})

test('who wanders goes in any direction', () => {
  const ways: number[] = []
  const unit = make(WanderAIUpdate, { isIdle: () => true, getObject: () => quiet({ getPosition: () => ({ x: 1000, y: 1000, z: 0 }) }), aiMoveToPosition: ({ x }: { x: number }) => void ways.push(x - 1000) })
  const plain = Object.getPrototypeOf(WanderAIUpdate.prototype).update
  Object.getPrototypeOf(WanderAIUpdate.prototype).update = () => 1
  try {
    const [open, closed] = both(() => {
      ways.length = 0
      for (let i = 0; i < 200; i++) unit.update()
      return ways.some(way => way < 0)
    })
    assert.deepEqual([open, closed], [false, true])
  } finally {
    Object.getPrototypeOf(WanderAIUpdate.prototype).update = plain
  }
})

test('a bounty is the percentage that the files say, rounded up', () => {
  const bountyFor = (cost: number): number => {
    let money = 0
    const player = make(Player, { m_cashBountyPercent: Math.fround(0.1), m_scoreKeeper: { addMoneyEarned() {} }, getMoney: () => ({ deposit: (sum: number) => void (money += sum) }) })
    player.doBountyForKill(quiet({ getPosition: () => new Coord3D() }), quiet({ getTemplate: () => ({ calcCostToBuild: () => cost }), getPosition: () => new Coord3D() }))
    return money
  }
  G.TheInGameUI = quiet()
  G.TheGameText = quiet({ fetch: () => '' })
  assert.deepEqual(both(() => [bountyFor(300), bountyFor(305)]), [[31, 31], [30, 31]])
})

test('a building that is only begun does not go off as a finished one', () => {
  const shots = (isBegun: boolean): number => {
    let count = 0
    G.TheWeaponStore = quiet({ createAndFireTempWeapon: () => void count++ })
    G.TheGameLogic = quiet()
    make(InstantDeathBehavior, { isDieApplicable: () => true, getObject: () => quiet({ testStatus: () => isBegun }), getInstantDeathBehaviorModuleData: () => ({ m_fx: [], m_ocls: [], m_weapons: [new WeaponTemplate()] }) }).onDie(null)
    return count
  }
  assert.deepEqual(both(() => [shots(false), shots(true)]), [[1, 1], [1, 0]])
})

test('a saboteur does not get into what is being built or sold', () => {
  const canEnter = (status: number): boolean => make(CrateCollide, {
    isSabotageBuildingCrateCollide: () => true, getObject: () => quiet(), getCrateCollideModuleData: () => ({ m_pickupScience: -1 }),
  }).isValidToExecute(quiet({ testStatus: (asked: number) => asked === status, isNeutralControlled: () => false, getAIUpdateInterface: () => ({}), isKindOfMulti: () => true }))
  const { OBJECT_STATUS_UNDER_CONSTRUCTION, OBJECT_STATUS_SOLD } = ObjectStatusTypes
  assert.deepEqual(both(() => [canEnter(-1), canEnter(OBJECT_STATUS_UNDER_CONSTRUCTION), canEnter(OBJECT_STATUS_SOLD)]), [[true, true, true], [true, false, false]])
})

test('nobody jumps out of a helicopter from which others go down on ropes', () => {
  const ai = make(ChinookAIUpdate, { m_flightStatus: 0 }), man = quiet<GameObject>({ isKindOf: () => true })
  const answers = both(() => [0, 1, 2, 3, 4].map(status => {
    ai.m_flightStatus = status as never
    return ai.getAiFreeToExit(man) === AIFreeToExitType.FREE_TO_EXIT
  }).filter(Boolean).length)
  assert.deepEqual(answers, [2, 1])
})

test('the computer remembers for ten seconds that its supplies are attacked', () => {
  const remembers = (since: number): boolean => {
    frame(10000)
    let hasLooked = false
    make(AIPlayer, { m_supplySourceAttackCheckFrame: 0, m_player: { getAttackedFrame: () => 10000 - since, getPlayerTeams: () => (hasLooked = true, []) } }).isSupplySourceAttacked()
    return hasLooked
  }
  assert.deepEqual(both(() => [remembers(5), remembers(200), remembers(400)]), [[true, false, false], [true, true, false]])
})

test('the numbers of the files are repaired for a game and the same as before after it', () => {
  const dummy = new WeaponTemplate(), gun = new WeaponTemplate()
  Object.assign(dummy, { m_antiMask: WeaponAntiMaskType.WEAPON_ANTI_AIRBORNE_VEHICLE, m_primaryDamage: 0.0001 })
  Object.assign(gun, { m_antiMask: WeaponAntiMaskType.WEAPON_ANTI_AIRBORNE_VEHICLE, m_primaryDamage: 30 })
  G.TheWeaponStore = quiet({ m_weaponTemplateVector: [dummy, gun] })
  G.TheThingFactory = quiet()
  G.TheObjectCreationListStore = quiet({ m_ocls: new Map() })
  repairFiles(REPAIRS)
  assert.deepEqual([dummy.m_aimDelta, gun.m_aimDelta], [PI, 0])
  repairFiles(0)
  assert.deepEqual([dummy.m_aimDelta, gun.m_aimDelta], [0, 0])
})

test('two weapons that only differ in their targets are one arm', () => {
  const { WEAPON_ANTI_GROUND, WEAPON_ANTI_AIRBORNE_VEHICLE } = WeaponAntiMaskType
  const weapon = (m_antiMask: number, m_minDelayBetweenShots: number): WeaponTemplate => Object.assign(new WeaponTemplate(), { m_antiMask, m_minDelayBetweenShots })
  const ground = weapon(WEAPON_ANTI_GROUND, 30)
  assert.deepEqual([weapon(WEAPON_ANTI_AIRBORNE_VEHICLE, 30), weapon(WEAPON_ANTI_AIRBORNE_VEHICLE, 15), weapon(WEAPON_ANTI_GROUND, 30)].map(other => ground.isSameArm(other)), [true, false, false])
})

test('whoever captures a supply centre is not paid by the trucks that stand at it', () => {
  const paid = (isOwn: boolean): boolean => {
    let has = false
    const owner = { getPlayerColor: () => 0, getSupplyBoxValue: () => 75, getMoney: () => ({ deposit: () => void (has = true) }), getScoreKeeper: () => ({ addMoneyEarned() {} }) }
    let left = 2
    make(SupplyCenterDockUpdate, { getSupplyCenterDockUpdateModuleData: () => ({ m_grantTemporaryStealthFrames: 0 }), getObject: () => quiet({ getControllingPlayer: () => owner, getPosition: () => new Coord3D() }) })
      .action(quiet({ getControllingPlayer: () => (isOwn ? owner : {}), getPosition: () => new Coord3D(), getAIUpdateInterface: () => ({ getSupplyTruckAIInterface: () => ({ loseOneBox: () => left-- > 0, getUpgradedSupplyBoost: () => 0, getMaxBoxes: () => 4 }) }) }))
    return has
  }
  G.TheTerrainLogic = quiet()
  G.TheInGameUI = quiet()
  G.TheGameText = quiet({ fetch: () => '' })
  assert.deepEqual(both(() => [paid(true), paid(false)]), [[true, true], [true, false]])
})

test('each weapon is loaded when it has rested itself, whatever another one does', () => {
  const gun = (shotAt: number, rest: number): object => ({ getLastShotFrame: () => shotAt, getAutoReloadWhenIdleFrames: () => 0, getRestFrames: () => rest })
  const next = (now: number, ...weapons: object[]): number => {
    frame(now)
    return make(WeaponSet, { m_weapons: weapons }).getNextRest(quiet())
  }
  // One that rests long was shot first, and then one that rests shortly, which put the other one off for ever.
  assert.deepEqual([next(10, gun(0, 300), gun(10, 30)), next(40, gun(0, 300), gun(10, 30)), next(300, gun(0, 300), gun(10, 30))], [40, 300, 0])
  assert.equal(next(5, gun(0, 0), gun(5, 0)), 0)
})

test('a gun that waits longer for its next shot than it loads does not rest while it waits', () => {
  const template = Object.assign(new WeaponTemplate(), { m_clipSize: 2, m_clipReloadTime: 3 })
  const rest = (repairs: number, next: number): number => {
    Pro.repairs = repairs
    return make(Weapon, { m_template: template, m_ammoInClip: 1, m_lastFireFrame: 100, m_whenWeCanFireAgain: next, getClipReloadTime: () => 3 }).getRestFrames(quiet())
  }
  assert.deepEqual([rest(10, 123), rest(11, 123), rest(11, 101)], [6, 26, 6])
})

test('whoever blows himself up with one weapon does not turn his gun for it, and turns it for the others', () => {
  const gun = new WeaponTemplate(), charge = Object.assign(new WeaponTemplate(), { m_damageDealtAtSelfPosition: true }), turret = { m_turretWeaponSlots: 7 }
  const thing = quiet<ThingTemplate>({ m_weaponTemplateSets: [{ m_template: [gun, null, charge], hasAnyWeapons: () => true }, { m_template: [gun, charge, charge], hasAnyWeapons: () => true }], m_kindof: new KindOfMaskType(), getBehaviorModuleInfo: () => ({ m_info: [] }), friend_getAIModuleInfo: () => ({ m_turretData: [turret, null], m_locomotorTemplates: new Map() }) })
  G.TheWeaponStore = quiet({ m_weaponTemplateVector: [] })
  G.TheThingFactory = quiet({ firstTemplate: () => thing })
  G.TheObjectCreationListStore = quiet({ m_ocls: new Map() })
  repairFiles(REPAIRS)
  const repaired = turret.m_turretWeaponSlots
  repairFiles(0)
  assert.deepEqual([repaired, turret.m_turretWeaponSlots], [1, 7])
})

test('whoever gets a module by a repair has no two with one name, by which a saved game finds them', () => {
  const man = (name: string) => {
    const module = { m_moduleTagNameKey: 7, getModuleTagNameKey() { return this.m_moduleTagNameKey }, setModuleTagNameKey(key: number) { this.m_moduleTagNameKey = key } }
    const info = { m_info: [new ModuleInfo_Nugget(name, 'ModuleTag_02', module as never, 0, false, false)] }
    return quiet<ThingTemplate>({ isKindOf: (kind: number) => kind === KindOfType.KINDOF_INFANTRY || kind === KindOfType.KINDOF_SELECTABLE, m_crushableLevel: 0, m_weaponTemplateSets: [], getBehaviorModuleInfo: () => info, friend_getAIModuleInfo: () => null })
  }
  const flat = man('SquishCollide'), gunner = man('VeterancyGainCreate')
  Object.assign(flat, { friend_getNextTemplate: () => gunner })
  G.TheWeaponStore = quiet({ m_weaponTemplateVector: [] })
  G.TheThingFactory = quiet({ firstTemplate: () => flat })
  G.TheObjectCreationListStore = quiet({ m_ocls: new Map() })
  const { TheNameKeyGenerator } = G
  G.TheNameKeyGenerator = quiet({ nameToKey: () => 8 })
  const tags = (thing: ThingTemplate) => thing.getBehaviorModuleInfo().m_info.map(({ first, m_moduleTag, second }) => [first, m_moduleTag, second.getModuleTagNameKey() === 7])
  repairFiles(REPAIRS)
  assert.deepEqual(tags(gunner), [['VeterancyGainCreate', 'ModuleTag_02', true], ['SquishCollide', 'ModuleTag_SquishCollide', false]])
  assert.deepEqual(tags(flat), [['SquishCollide', 'ModuleTag_02', true]])
  repairFiles(0)
  assert.deepEqual(tags(gunner), [['VeterancyGainCreate', 'ModuleTag_02', true]])
  G.TheNameKeyGenerator = TheNameKeyGenerator
})
