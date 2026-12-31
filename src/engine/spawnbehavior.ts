/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

// Translated to TypeScript and changed: SpawnBehavior.cpp and SpawnBehavior.h.

import {
  type AbleToAttackType, BehaviorModule, BehaviorModuleData, type BodyDamageType, CanAttackResult, CommandSourceType, Coord3D, type DamageInfo, type DamageModuleInterface, DamageTypeFlags, type DieModuleInterface, DieMuxData,
  type DisabledType, DistanceCalculationType, ExitDoorType, type FieldParse, G, GameMessage_Type, INI, KindOfType, MAKE_OBJECT_STATUS_MASK, type Module, type ModuleData, ModuleInterfaceType, type MultiIniFieldParse,
  type NameKeyType, type Object, ObjectID, ObjectStatusTypes, SPAWN_UPDATE_RATE, StaticNameKey, type Thing, type ThingTemplate, UpdateModule, type UpdateModuleInterface, UpdateSleepTime, type Xfer, XferMode, ref, refTo,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('SpawnBehavior')

const { FROM_CENTER_2D } = DistanceCalculationType
const { ATTACKRESULT_POSSIBLE, ATTACKRESULT_POSSIBLE_AFTER_MOVING, ATTACKRESULT_NOT_POSSIBLE, ATTACKRESULT_INVALID_SHOT } = CanAttackResult

/** 0xffffffff, in an Int. */
const NONE_SPAWNED_YET = -1
const BIG_DISTANCE = fround(99999999.9)

const CAN_STEALTH = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_CAN_STEALTH)
const MASKED = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_MASKED)

/** Of computeAggregateStates, which only update calls. */
const avgSpawnPos = new Coord3D()

export class SpawnBehaviorModuleData extends BehaviorModuleData {
  /** How many spawn I maintain */
  m_spawnNumberData = 0
  /** How many spawn I start with */
  m_spawnStartNumberData = 0
  /** After this many frames, I can replace one */
  m_spawnReplaceDelayData = 0
  /** How many should I make immediately, ignoring the delay? */
  m_initialBurst = 0
  /** Do I just spawn once and go dormant? */
  m_isOneShotData = false
  /** Can I reclaim orphans for purposes of spawning */
  m_canReclaimOrphans = false
  /** should I calc an offset for the healthbox, averaging all my spawn */
  m_aggregateHealth = false
  /** do I create each new spawn atop an existing one? */
  m_exitByBudding = false
  /** Spawned objects can only exist while the spawner (us) is alive and present */
  m_spawnedRequireSpawner = false
  /** Slaves with free will don't attack when parent attacks. */
  m_slavesHaveFreeWill = false
  m_damageTypesToPropagateToSlaves = new DamageTypeFlags()
  m_spawnTemplateNameData: string[] = []
  m_dieMuxData = new DieMuxData()

  static override buildFieldParse(p: MultiIniFieldParse): void {
    BehaviorModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
    p.add(DieMuxData.getFieldParse(), 'm_dieMuxData')
  }
}

const dataFieldParse: readonly FieldParse<SpawnBehaviorModuleData>[] = [
  ['SpawnNumber', INI.parseInt, null, 'm_spawnNumberData'],
  ['SpawnReplaceDelay', INI.parseDurationUnsignedInt, null, 'm_spawnReplaceDelayData'],
  ['OneShot', INI.parseBool, null, 'm_isOneShotData'],
  ['CanReclaimOrphans', INI.parseBool, null, 'm_canReclaimOrphans'],
  ['AggregateHealth', INI.parseBool, null, 'm_aggregateHealth'],
  ['ExitByBudding', INI.parseBool, null, 'm_exitByBudding'],
  ['SpawnTemplateName', INI.parseAsciiStringVectorAppend, null, 'm_spawnTemplateNameData'],
  ['SpawnedRequireSpawner', INI.parseBool, null, 'm_spawnedRequireSpawner'],
  ['PropagateDamageTypesToSlavesWhenExisting', INI.parseDamageTypeFlags, null, 'm_damageTypesToPropagateToSlaves'],
  ['InitialBurst', INI.parseInt, null, 'm_initialBurst'],
  ['SlavesHaveFreeWill', INI.parseBool, null, 'm_slavesHaveFreeWill'],
  [null, null, null, 0],
]

export abstract class SpawnBehaviorInterface {
  abstract maySpawnSelfTaskAI(maxSelfTaskersRatio: number): boolean
  abstract onSpawnDeath(deadSpawn: ObjectID, damageInfo: DamageInfo | null): void
  abstract getClosestSlave(pos: Coord3D | null): Object | null
  abstract orderSlavesToAttackTarget(target: Object | null, maxShotsToFire: number, cmdSource: CommandSourceType): void
  abstract orderSlavesToAttackPosition(pos: Coord3D | null, maxShotsToFire: number, cmdSource: CommandSourceType): void
  abstract getCanAnySlavesAttackSpecificTarget(attackType: AbleToAttackType, target: Object | null, cmdSource: CommandSourceType): CanAttackResult
  abstract getCanAnySlavesUseWeaponAgainstTarget(attackType: AbleToAttackType, victim: Object | null, pos: Coord3D | null, cmdSource: CommandSourceType): CanAttackResult
  abstract canAnySlavesAttack(): boolean
  abstract orderSlavesToGoIdle(cmdSource: CommandSourceType): void
  abstract orderSlavesDisabledUntil(type: DisabledType, frame: number): void
  abstract orderSlavesToClearDisabled(type: DisabledType): void
  abstract giveSlavesStealthUpgrade(grantStealth: boolean): void
  abstract areAllSlavesStealthed(): boolean
  abstract revealSlaves(): void
  abstract doSlavesHaveFreedom(): boolean
}

/** Walks a std::list, which is an array here. Its iterator keeps its place when something else is taken out: a spawn that dies meanwhile comes to onSpawnDeath. */
function forEachSpawn(spawnIDs: readonly ObjectID[], func: (spawn: Object) => void): void {
  for (let i = 0; i < spawnIDs.length; ) {
    const id = spawnIDs[i]!
    const spawn = G.TheGameLogic!.findObjectByID(id)
    if (spawn) func(spawn)
    if (spawnIDs[i] === id) ++i
    else i = spawnIDs.indexOf(id) + 1 || i
  }
}

class OrphanData {
  m_matchTemplate: ThingTemplate | null = null
  m_source: Object | null = null
  m_closest: Object | null = null
  m_closestDistSq = BIG_DISTANCE
}

function findClosestOrphan(obj: Object, orphanData: OrphanData): void {
  // if template doesn't match do nothing
  if (!obj.getTemplate()!.isEquivalentTo(orphanData.m_matchTemplate)) return

  // this object must be orphaned
  if (obj.getProducerID() !== ObjectID.INVALID_ID) return

  // is this the closest one so far
  const distSq = G.ThePartitionManager!.getDistanceSquared(orphanData.m_source, obj, FROM_CENTER_2D)
  if (distSq < orphanData.m_closestDistSq) {
    orphanData.m_closest = obj
    orphanData.m_closestDistSq = distSq
  }
}

/** Creates and monitors a group of spawned units and replaces them as needed. */
export class SpawnBehavior extends UpdateModule implements SpawnBehaviorInterface, DieModuleInterface, DamageModuleInterface {
  /** What it is I spawn */
  m_spawnTemplate: ThingTemplate | null
  /** and if so, this is what "once" entails */
  m_oneShotCountdown: number
  m_framesToWait = 0
  /** how many to start off with on the first Update(); */
  m_firstBatchCount = 0
  /** A list of frame times that I need to create new spawns */
  m_replacementTimes: number[] = []
  /** My darling little spawns.  I need to keep track of them explicitly for the Slave type stuff */
  m_spawnIDs: ObjectID[] = []
  /** Am I currently turned on */
  m_active = true
  /** should I calc an offset for the healthbox, averaging all my spawn */
  m_aggregateHealth: boolean
  m_initialBurstTimesInited = false
  /** so I can track for zero = kill; (aggregate) */
  m_spawnCount = NONE_SPAWNED_YET
  /** How many of my spawn have I authorized to do their own thing? */
  m_selfTaskingSpawnCount = 0
  m_initialBurstCountdown: number
  /** A place in m_spawnTemplateNameData. Each new spawn moves it on, and from the end back to the beginning. */
  m_templateNameIterator = 0

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    const md = this.getSpawnBehaviorModuleData()

    this.m_spawnTemplate = G.TheThingFactory!.findTemplate(md.m_spawnTemplateNameData[this.m_templateNameIterator]!)

    if (md.m_isOneShotData) this.m_oneShotCountdown = md.m_spawnNumberData
    else this.m_oneShotCountdown = -1

    // The initializing of the initial bursters is handled in the first update
    this.m_initialBurstCountdown = md.m_initialBurst >>> 0

    this.m_aggregateHealth = md.m_aggregateHealth
  }

  override destroy(): void {
    this.m_replacementTimes.length = 0
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new SpawnBehavior(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getSpawnBehaviorModuleData(): SpawnBehaviorModuleData { return this.getModuleData() as SpawnBehaviorModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new SpawnBehaviorModuleData()
    if (ini) ini.initFromINIMultiProc(data, SpawnBehaviorModuleData.buildFieldParse)
    return data
  }

  static override getInterfaceMask(): number { return ModuleInterfaceType.MODULEINTERFACE_UPDATE | ModuleInterfaceType.MODULEINTERFACE_DIE | ModuleInterfaceType.MODULEINTERFACE_DAMAGE }
  override getUpdate(): UpdateModuleInterface | null { return this }
  override getDie(): DieModuleInterface | null { return this }
  override getDamage(): DamageModuleInterface | null { return this }
  override getSpawnBehaviorInterface(): SpawnBehaviorInterface | null { return this }

  onHealing(damageInfo: DamageInfo | null): void {}
  onBodyDamageStateChange(damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void {}

  doSlavesHaveFreedom(): boolean { return this.getSpawnBehaviorModuleData().m_slavesHaveFreeWill }

  override onDelete(): void {
    const modData = this.getSpawnBehaviorModuleData()

    // destroy anything that we have spawned that is not already dead
    if (modData.m_spawnedRequireSpawner) {
      // in the usual case this object "dies" and is not "destroyed".  on *death* we *KILL* our spawned things, but this is here
      // and will *DESTROY* our spawned things if we ourselves are destroyed and they are still alive
      forEachSpawn(this.m_spawnIDs, obj => {
        if (!obj.isEffectivelyDead()) G.TheGameLogic!.destroyObject(obj)
      })
    }
  }

  onDie(damageInfo: DamageInfo | null): void {
    const modData = this.getSpawnBehaviorModuleData()

    if (!modData.m_dieMuxData.isDieApplicable(this.getObject(), damageInfo)) return

    forEachSpawn(this.m_spawnIDs, currentSpawn => {
      // Go through all my spawns and see if they have a SlavedUpdate I can tell I was killed to
      for (const update of currentSpawn.getBehaviorModules()) {
        const sdu = update.getSlavedUpdateInterface()
        if (sdu !== null) {
          sdu.onSlaverDie(damageInfo)
          break
        }
      }

      // our spawner has died, we must invalidate the ID now in the spawned object
      currentSpawn.setProducer(null)
    })

    // kill anything that we have spawned if our module data directs us to do so
    if (modData.m_spawnedRequireSpawner) {
      forEachSpawn(this.m_spawnIDs, obj => {
        if (!obj.isEffectivelyDead()) obj.kill()
      })
    }
  }

  override update(): UpdateSleepTime {
    // EVERY FRAME
    if (this.m_aggregateHealth) this.computeAggregateStates()

    const md = this.getSpawnBehaviorModuleData()
    if (!this.m_initialBurstTimesInited) {
      this.m_initialBurstTimesInited = true

      const runtimeProduced = this.getObject()!.getProducerID() !== ObjectID.INVALID_ID // this was produced by a production module, rather than a script or worldbuilder
      for (let listIndex = 0; listIndex < md.m_spawnNumberData; listIndex++) {
        // The C++ works out a frame of birth for each of the burst, 16 frames apart, and then puts the flag into the list instead: all come at once.
        if (md.m_initialBurst > 0) this.m_replacementTimes.push(runtimeProduced ? 1 : 0)
        else this.m_replacementTimes.push(listIndex) // Set all spawns to be created as soon as possible
      }
    }

    // SPARSELY SOLVED
    if (--this.m_framesToWait > 0) return UpdateSleepTime.UPDATE_SLEEP_NONE

    this.m_framesToWait = SPAWN_UPDATE_RATE

    // Go through the list and make a spawn for each number that is less than now's frame
    if (this.shouldTryToSpawn()) {
      let iterator = 0
      while (iterator < this.m_replacementTimes.length) {
        const replacementTime = this.m_replacementTimes[iterator]!
        const currentTime = G.TheGameLogic!.getFrame()
        // If you create one, you pop the number off the list
        if (currentTime > replacementTime >>> 0 && this.createSpawn()) this.m_replacementTimes.splice(iterator, 1)
        else iterator++
      }

      if (md.m_isOneShotData && this.m_oneShotCountdown <= 0) this.stopSpawning() // I only trigger one batch.  ie on Creation.
    }
    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  maySpawnSelfTaskAI(maxSelfTaskersRatio: number): boolean {
    if (this.m_spawnCount === 0) return false
    if (maxSelfTaskersRatio === 0) return false

    // if my last attack command was from player or script, I need to forbid my spawn from disobeying that command
    // otherwise (since my attack state was autoacquired my ny own ai), let them deviate by the ratio specified.
    const obj = this.getObject()
    if (!obj) return false
    const ai = obj.getAI()
    if (!ai) return false

    const lastAttackCommandSource = ai.getLastCommandSource()

    if (lastAttackCommandSource !== CommandSourceType.CMD_FROM_AI) return false

    const curSelfTaskersRatio = fround(fround(this.m_selfTaskingSpawnCount) / fround(this.m_spawnCount))

    return curSelfTaskersRatio < maxSelfTaskersRatio
  }

  getClosestSlave(pos: Coord3D | null): Object | null {
    let closest: Object | null = null
    let closestDistance = 0
    for (const id of this.m_spawnIDs) {
      const obj = G.TheGameLogic!.findObjectByID(id)
      if (obj) {
        const distance = G.ThePartitionManager!.getDistanceSquared_Object_Coord3D_DistanceCalculationType_Coord3D(obj, pos, FROM_CENTER_2D)

        if (!closest || closestDistance > distance) {
          closest = obj
          closestDistance = distance
        }
      }
    }
    return closest // Could be null!
  }

  orderSlavesToAttackTarget(target: Object | null, maxShotsToFire: number, cmdSource: CommandSourceType): void {
    forEachSpawn(this.m_spawnIDs, obj => obj.getAI()?.aiForceAttackObject(target, maxShotsToFire, cmdSource))
  }

  orderSlavesToAttackPosition(pos: Coord3D | null, maxShotsToFire: number, cmdSource: CommandSourceType): void {
    forEachSpawn(this.m_spawnIDs, obj => obj.getAI()?.aiAttackPosition(pos, maxShotsToFire, cmdSource))
  }

  orderSlavesToGoIdle(cmdSource: CommandSourceType): void {
    forEachSpawn(this.m_spawnIDs, obj => obj.getAI()?.aiIdle(cmdSource))
  }

  orderSlavesDisabledUntil(type: DisabledType, frame: number): void {
    forEachSpawn(this.m_spawnIDs, obj => {
      obj.getAI()?.aiIdle(CommandSourceType.CMD_FROM_AI)
      obj.setDisabledUntil(type, frame)
    })
  }

  orderSlavesToClearDisabled(type: DisabledType): void {
    forEachSpawn(this.m_spawnIDs, obj => obj.clearDisabled(type))
  }

  getCanAnySlavesAttackSpecificTarget(attackType: AbleToAttackType, target: Object | null, cmdSource: CommandSourceType): CanAttackResult {
    let invalidShot = false
    for (const id of this.m_spawnIDs) {
      const obj = G.TheGameLogic!.findObjectByID(id)
      if (obj) {
        const result = obj.getAbleToAttackSpecificObject(attackType, target, cmdSource)
        if (result === ATTACKRESULT_POSSIBLE || result === ATTACKRESULT_POSSIBLE_AFTER_MOVING) return result
        if (result === ATTACKRESULT_INVALID_SHOT) invalidShot = true
      }
    }
    // Prioritize the reasonings!
    return invalidShot ? ATTACKRESULT_INVALID_SHOT : ATTACKRESULT_NOT_POSSIBLE
  }

  getCanAnySlavesUseWeaponAgainstTarget(attackType: AbleToAttackType, victim: Object | null, pos: Coord3D | null, cmdSource: CommandSourceType): CanAttackResult {
    let invalidShot = false
    for (const id of this.m_spawnIDs) {
      const obj = G.TheGameLogic!.findObjectByID(id)
      if (obj) {
        const result = obj.getAbleToUseWeaponAgainstTarget(attackType, victim, pos, cmdSource)
        if (result === ATTACKRESULT_POSSIBLE || result === ATTACKRESULT_POSSIBLE_AFTER_MOVING) return result
        if (result === ATTACKRESULT_INVALID_SHOT) invalidShot = true
      }
    }
    // Prioritize the reasonings!
    return invalidShot ? ATTACKRESULT_INVALID_SHOT : ATTACKRESULT_NOT_POSSIBLE
  }

  giveSlavesStealthUpgrade(grantStealth: boolean): void {
    forEachSpawn(this.m_spawnIDs, obj => obj.setStatus(CAN_STEALTH, grantStealth))
  }

  canAnySlavesAttack(): boolean {
    for (const id of this.m_spawnIDs) {
      const obj = G.TheGameLogic!.findObjectByID(id)
      if (obj && obj.isAbleToAttack()) return true
    }
    return false
  }

  reclaimOrphanSpawn(): Object | null {
    const player = this.getObject()!.getControllingPlayer()!
    const md = this.getSpawnBehaviorModuleData()

    // iterate all the objects my controlling player has and look for any orphaned things
    // that we would normally spawn, if found we'll just make it our own
    const orphanData = new OrphanData()
    let prevName = ''
    for (const tempName of md.m_spawnTemplateNameData) {
      // Meant to skip a name that stands there twice. compare() gives 0 for equal names, so it skips all others, and no orphan is ever found.
      if (prevName !== tempName) continue
      orphanData.m_matchTemplate = G.TheThingFactory!.findTemplate(tempName)
      orphanData.m_source = this.getObject()
      orphanData.m_closest = null
      orphanData.m_closestDistSq = BIG_DISTANCE
      player.iterateObjects(findClosestOrphan, orphanData)
      prevName = tempName
    }

    return orphanData.m_closest
  }

  createSpawn(): boolean {
    const parent = this.getObject()!
    const md = this.getSpawnBehaviorModuleData()

    const exitInterface = parent.getObjectExitInterface()
    if (exitInterface === null) return false

    const exitDoor = exitInterface.reserveDoorForExit(null, null)
    if (exitDoor === ExitDoorType.DOOR_NONE_AVAILABLE) return false

    let newSpawn: Object | null = null

    // try to reclaim orphaned objects if possible
    let reclaimedOrphan = false
    if (md.m_canReclaimOrphans && !md.m_isOneShotData) {
      newSpawn = this.reclaimOrphanSpawn()
      if (newSpawn) reclaimedOrphan = true
    }

    // This assures that an orphan has not just been reclaimed,
    // and that we really want a new spawn, here.
    if (newSpawn === null) {
      this.m_spawnTemplate = G.TheThingFactory!.findTemplate(md.m_spawnTemplateNameData[this.m_templateNameIterator]!)

      newSpawn = G.TheThingFactory!.newObject(this.m_spawnTemplate, parent.getTeam())! // just a little worried about this...

      // Count this unit towards our score.
      newSpawn.getControllingPlayer()!.onUnitCreated(parent, newSpawn)

      ++this.m_templateNameIterator
      if (this.m_templateNameIterator === md.m_spawnTemplateNameData.length) this.m_templateNameIterator = 0
    }

    newSpawn.setProducer(parent)

    // If they have a SlavedUpdate, then I have to tell them who their daddy is from now on.
    for (const update of newSpawn.getBehaviorModules()) {
      const sdu = update.getSlavedUpdateInterface()
      if (sdu !== null) {
        sdu.onEnslave(parent)
        break
      }
    }

    this.m_spawnIDs.push(newSpawn.getID())

    if (!reclaimedOrphan) {
      if (md.m_exitByBudding) {
        let barracksExitSuccess = false

        if (this.m_initialBurstCountdown > 0) {
          const barracks = G.TheGameLogic!.findObjectByID(parent.getProducerID())
          if (barracks && barracks.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
            const barracksExitInterface = barracks.getObjectExitInterface()
            if (barracksExitInterface) {
              const barracksDoor = barracksExitInterface.reserveDoorForExit(null, null)
              barracksExitInterface.exitObjectViaDoor(newSpawn, barracksDoor)
              newSpawn.setProducer(parent) // let parents producer exit him, but he thinks it was me
              --this.m_initialBurstCountdown
              barracksExitSuccess = true
            }
          }
        }

        if (!barracksExitSuccess) {
          // find the closest spawn to the nexus...
          // there is probably a more elegant way to choose the budHost, but oh well
          let budHost: Object | null = null
          let closest = fround(999999.9) // 1000 * 1000
          for (const id of this.m_spawnIDs) {
            const curSpawn = G.TheGameLogic!.findObjectByID(id)
            if (curSpawn) {
              if (curSpawn === newSpawn) continue

              const tapeMeasure = G.ThePartitionManager!.getDistanceSquared(curSpawn, parent, FROM_CENTER_2D)
              if (tapeMeasure < closest) {
                closest = tapeMeasure
                budHost = curSpawn
              }
            }
          }
          exitInterface.exitObjectByBudding(newSpawn, budHost) // also handles the NULL pointer okay
        }
      } else {
        exitInterface.exitObjectViaDoor(newSpawn, exitDoor)
      }
    } else exitInterface.unreserveDoorForExit(exitDoor)

    if (md.m_isOneShotData) this.m_oneShotCountdown--

    if (this.m_spawnCount === NONE_SPAWNED_YET) this.m_spawnCount = 1
    else ++this.m_spawnCount

    return true
  }

  /** Something we spawned and set up to tell us it died just died. */
  onSpawnDeath(deadSpawn: ObjectID, damageInfo: DamageInfo | null): void {
    const it = this.m_spawnIDs.indexOf(deadSpawn)
    if (it < 0) return

    // When one dies, you push (now + delay) as the time a new one should be made
    const md = this.getSpawnBehaviorModuleData()

    const replacementTime = (md.m_spawnReplaceDelayData + G.TheGameLogic!.getFrame()) | 0
    this.m_replacementTimes.push(replacementTime)

    this.m_spawnIDs.splice(it, 1)

    --this.m_spawnCount

    // I'm dead without my spawn
    if (this.m_spawnCount === 0 && this.m_aggregateHealth) {
      const killer = G.TheGameLogic!.findObjectByID(damageInfo!.in.m_sourceID)
      if (killer !== null) killer.scoreTheKill(this.getObject())
      G.TheGameLogic!.destroyObject(this.getObject())
    }
  }

  /** Whoever owns this module may want to turn it off */
  stopSpawning(): void { this.m_active = false }
  /** Whoever owns this module may want to turn it on */
  startSpawning(): void { this.m_active = true }

  /** When I become damaged */
  onDamage(info: DamageInfo | null): void {
    forEachSpawn(this.m_spawnIDs, currentSpawn => {
      // Go through all my spawns and see if they have a SlavedUpdate I can tell I was hurt to
      for (const update of currentSpawn.getBehaviorModules()) {
        const sdu = update.getSlavedUpdateInterface()
        if (sdu !== null) {
          sdu.onSlaverDamage(info)
          break
        }
      }
    })
  }

  /** For my own use, should I even think of spawning */
  shouldTryToSpawn(): boolean {
    const modData = this.getSpawnBehaviorModuleData()
    const obj = this.getObject()!

    // Not if we are turned off
    if (!this.m_active) return false
    if (obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_RECONSTRUCTING) && modData.m_isOneShotData) {
      // If we are a Hole rebuild, not only should we not, but we should never ask again.
      this.stopSpawning()
      return false
    }
    // Not if we are under construction or being sold
    if (obj.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION) || obj.testStatus(ObjectStatusTypes.OBJECT_STATUS_SOLD)) return false
    // Not if we are civilian controlled
    if (obj.isNeutralControlled()) return false

    return true
  }

  /**
   * This function allows various object states to be either inherited
   * from the spawner to the spawn, or vice versa
   * Selection is distributed across all spawn and spawner at once
   * Health for the spawner is calc'd by aggregating the sum of all
   *   spawn health, and dividing by optimal health of full population
   *   (that is, the max spawn, SpawnBehaviorModuleData::m_spawnNumberData)
   *   at full health.
   * The HealthBoxPosition (maybe to include moodicon, vet icon) is calc'd
   * as an average position of all the spawn.
   */
  computeAggregateStates(): void {
    if (!this.m_aggregateHealth) return // sanity

    const obj = this.getObject()!
    const md = this.getSpawnBehaviorModuleData()

    let spawnCount = 0
    const spawnCountMax = md.m_spawnNumberData

    avgSpawnPos.set_Real_Real_Real(0, 0, 0)
    let acrHealth = 0
    let avgHealthMax = 0

    const expTracker = obj.getExperienceTracker()!
    const vetLevel = expTracker.getVeterancyLevel()

    let SomebodyIsSelected = false
    let SomebodyIsNotSelected = false

    this.m_selfTaskingSpawnCount = 0

    for (const id of this.m_spawnIDs) {
      const currentSpawn = G.TheGameLogic!.findObjectByID(id)
      if (!currentSpawn) continue

      for (const update of currentSpawn.getBehaviorModules()) {
        const sdu = update.getSlavedUpdateInterface()
        if (sdu !== null) {
          if (sdu.isSelfTasking()) ++this.m_selfTaskingSpawnCount
          break
        }
      }

      // whoever has more, set the other guy
      const spawnVetLevel = currentSpawn.getVeterancyLevel()
      if (spawnVetLevel > vetLevel) expTracker.setVeterancyLevel(spawnVetLevel)
      else if (spawnVetLevel < vetLevel) currentSpawn.getExperienceTracker()!.setVeterancyLevel(vetLevel)

      avgSpawnPos.add(currentSpawn.getPosition()!)

      const body = currentSpawn.getBodyModule()!
      acrHealth = fround(acrHealth + body.getHealth())
      avgHealthMax = fround(avgHealthMax + body.getMaxHealth())

      if (currentSpawn.getDrawable()!.isSelected()) SomebodyIsSelected = true
      else SomebodyIsNotSelected = true

      spawnCount++
    }

    // IF ANY ONE OF MY SPAWN ARE SELECTED RIGHT NOW,
    // I JUST SET THEM ALL SELECTED
    // THIS WAY WE ARE ALWAYS ONE BIG HAPPY MOB
    // BUT I ONLY PROCEED IF THERE IS ONE AMONG ALL OF US WHO IS NOT SELECTED
    if (SomebodyIsSelected && (!obj.getDrawable()!.isSelected() || SomebodyIsNotSelected)) {
      const teamMsg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CREATE_SELECTED_GROUP)!
      teamMsg.appendBooleanArgument(false) // not creating new team so pass false

      // lets select everybody
      if (SomebodyIsNotSelected) {
        for (const id of this.m_spawnIDs) {
          const currentSpawn = G.TheGameLogic!.findObjectByID(id)

          if (currentSpawn) {
            const spawnDraw = currentSpawn.getDrawable()!

            if (!spawnDraw.isSelected()) {
              G.TheInGameUI!.selectDrawable(spawnDraw)
              G.TheInGameUI!.setDisplayedMaxWarning(false)
              teamMsg.appendBooleanArgument(false) // not creating new team so pass false
              teamMsg.appendObjectIDArgument(currentSpawn.getID())
            }
          }
        }
      }
      // if somebody is selected then I sure need to be!
      if (!obj.getDrawable()!.isSelected()) {
        G.TheInGameUI!.selectDrawable(obj.getDrawable())
        G.TheInGameUI!.setDisplayedMaxWarning(false)
        teamMsg.appendBooleanArgument(false) // not creating new team so pass false
        teamMsg.appendObjectIDArgument(obj.getID())
      }
    }

    // pick a centered, average spot to draw the health box
    avgSpawnPos.scale(fround(1 / spawnCount))
    avgSpawnPos.sub(obj.getPosition()!)
    obj.setHealthBoxOffset(avgSpawnPos)

    // make my health an aggregate of all my spawns' healths
    if (spawnCount) {
      avgHealthMax = fround(avgHealthMax / spawnCount)
      const perfectTotalHealth = fround(avgHealthMax * spawnCountMax)
      const actualHealth = fround(acrHealth / perfectTotalHealth)
      obj.getBodyModule()!.setInitialHealth(fround(100 * actualHealth) | 0)
    } else {
      obj.getBodyModule()!.setInitialHealth(0) // I been sick <
    }

    // make sure no enemies are shooting at the nexus, since it doesn't 'exist'
    obj.setStatus(MASKED)
  }

  /** If you have NO spawns, then they are considered stealthed. */
  areAllSlavesStealthed(): boolean {
    for (const id of this.m_spawnIDs) {
      const currentSpawn = G.TheGameLogic!.findObjectByID(id)
      if (currentSpawn) {
        const stealthUpdate = currentSpawn.getStealth()
        if (!stealthUpdate || !stealthUpdate.allowedToStealth(currentSpawn)) return false
      }
    }

    return true
  }

  revealSlaves(): void {
    forEachSpawn(this.m_spawnIDs, currentSpawn => currentSpawn.getStealth()?.markAsDetected())
  }

  // The C++ goes past UpdateModule in these three.
  override crc(xfer: Xfer | null): void { BehaviorModule.prototype.crc.call(this, xfer) }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 2
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    BehaviorModule.prototype.xfer.call(this, xfer)

    if (version.value >= 2) xfer!.xferBool(refTo(this, 'm_initialBurstTimesInited'))

    const name = ref(this.m_spawnTemplate ? this.m_spawnTemplate.getName() : '')
    xfer!.xferAsciiString(name)
    if (xfer!.getXferMode() === XferMode.XFER_LOAD) {
      this.m_spawnTemplate = null
      if (name.value !== '') {
        this.m_spawnTemplate = G.TheThingFactory!.findTemplate(name.value)
        if (this.m_spawnTemplate === null) throw new Error(`SC_INVALID_DATA: SpawnBehavior::xfer - Unable to find template '${name.value}'`)
      }
    }

    xfer!.xferInt(refTo(this, 'm_oneShotCountdown'))
    xfer!.xferInt(refTo(this, 'm_framesToWait'))
    xfer!.xferInt(refTo(this, 'm_firstBatchCount'))

    if (xfer!.getXferMode() === XferMode.XFER_LOAD) this.m_replacementTimes.length = 0
    xfer!.xferSTLIntList(this.m_replacementTimes)
    xfer!.xferSTLObjectIDList(this.m_spawnIDs)

    xfer!.xferBool(refTo(this, 'm_active'))
    xfer!.xferBool(refTo(this, 'm_aggregateHealth'))
    xfer!.xferInt(refTo(this, 'm_spawnCount'))
    xfer!.xferUnsignedInt(refTo(this, 'm_selfTaskingSpawnCount'))
  }

  override loadPostProcess(): void { BehaviorModule.prototype.loadPostProcess.call(this) }
}
