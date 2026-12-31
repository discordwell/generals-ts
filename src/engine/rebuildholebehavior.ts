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

// Translated to TypeScript and changed: RebuildHoleBehavior.cpp and RebuildHoleBehavior.h.

import {
  CommandSourceType, DamageInfo, DamageType, DeathType, type DieModuleInterface, type FieldParse, G, INI, KindOfType, LOGICFRAMES_PER_SECOND, MAKE_OBJECT_STATUS_MASK, type Module, type ModuleData,
  ModuleInterfaceType, type MultiIniFieldParse, type NameKeyType, type Object, ObjectID, ObjectStatusTypes, StaticNameKey, type StickyBombUpdate, type Thing, type ThingTemplate, UpdateModule,
  UpdateModuleData, UpdateSleepTime, type Xfer, XferMode, ref, refTo, RTS,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('RebuildHoleBehavior')
const key_StickyBombUpdate = new StaticNameKey('StickyBombUpdate')

const healingInfo = new DamageInfo()

const dataFieldParse: readonly FieldParse<RebuildHoleBehaviorModuleData>[] = [
  ['WorkerObjectName', INI.parseAsciiString, null, 'm_workerTemplateName'],
  ['WorkerRespawnDelay', INI.parseDurationReal, null, 'm_workerRespawnDelay'],
  ['HoleHealthRegen%PerSecond', INI.parsePercentToReal, null, 'm_holeHealthRegenPercentPerSecond'],
  [null, null, null, 0],
]

export class RebuildHoleBehaviorModuleData extends UpdateModuleData {
  /** delay in frames from death of object till respawn of worker */
  m_workerRespawnDelay: number = 0
  /** the hole recovers this % of the max hit points per second */
  m_holeHealthRegenPercentPerSecond: number = fround(0.1)
  /** name of worker object */
  m_workerTemplateName: string = ''

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

export abstract class RebuildHoleBehaviorInterface {
  abstract startRebuildProcess(rebuild: ThingTemplate | null, spawnerID: ObjectID): void
  abstract getSpawnerID(): ObjectID
  abstract getReconstructedBuildingID(): ObjectID
  abstract getRebuildTemplate(): ThingTemplate | null
}

/** GLA Hole behavior that reconstructs a building after death */
export class RebuildHoleBehavior extends UpdateModule implements DieModuleInterface, RebuildHoleBehaviorInterface {
  /** id of the worker that will rebuild us */
  m_workerID: ObjectID = ObjectID.INVALID_ID
  /** ID of the object we're reconstructing */
  m_reconstructingID: ObjectID = ObjectID.INVALID_ID
  /** Object that was killed and therefore the object that created this hole */
  m_spawnerObjectID: ObjectID = ObjectID.INVALID_ID
  /** when this reaches zero we spawn a worker after death */
  m_workerWaitCounter: number = 0
  /** template of the worker to make */
  m_workerTemplate: ThingTemplate | null = null
  /** what we are rebuilding */
  m_rebuildTemplate: ThingTemplate | null = null

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    // ensure that our generated worker is destroyed,
    // just in case someone decides to destroy (not kill) us...
    if (this.m_workerID !== ObjectID.INVALID_ID) {
      const worker = G.TheGameLogic!.findObjectByID(this.m_workerID)
      if (worker) {
        G.TheGameLogic!.destroyObject(worker)
        this.m_workerID = ObjectID.INVALID_ID
      }
    }
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new RebuildHoleBehavior(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getRebuildHoleBehaviorModuleData(): RebuildHoleBehaviorModuleData { return this.getModuleData() as RebuildHoleBehaviorModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new RebuildHoleBehaviorModuleData()
    if (ini) ini.initFromINIMultiProc(data, RebuildHoleBehaviorModuleData.buildFieldParse)
    return data
  }

  override getRebuildHoleBehaviorInterface(): RebuildHoleBehaviorInterface | null { return this }

  static override getInterfaceMask(): number { return UpdateModule.getInterfaceMask() | ModuleInterfaceType.MODULEINTERFACE_DIE }

  override getDie(): DieModuleInterface | null { return this }

  getSpawnerID(): ObjectID { return this.m_spawnerObjectID }
  getReconstructedBuildingID(): ObjectID { return this.m_reconstructingID }
  getRebuildTemplate(): ThingTemplate | null { return this.m_rebuildTemplate }

  /** we need to start all the timers and ID ties to make a new worker at the correct time */
  newWorkerRespawnProcess(existingWorker: Object | null): void {
    const modData = this.getRebuildHoleBehaviorModuleData()

    // if we have an existing worker, get rid of it
    if (existingWorker) G.TheGameLogic!.destroyObject(existingWorker)
    this.m_workerID = ObjectID.INVALID_ID

    // set the timer for the next worker respawn
    this.m_workerWaitCounter = modData.m_workerRespawnDelay >>> 0

    //
    // this method is called when a worker needs to be respawned from the hole.  One of those
    // situations is where the building was killed.  Since during building reconstruction
    // we made the hole "effectively not here" we will always want to make the hole
    // "here again" (able to be selected, targeted by the AI etc) because it's the
    // "focus" of this small area again
    //
    this.getObject()!.maskObject(false)
  }

  startRebuildProcess(rebuild: ThingTemplate | null, spawnerID: ObjectID): void {
    // save what we're gonna do
    this.m_rebuildTemplate = rebuild

    // store the object that spawned this hole (even though it's likely being destroyed)
    this.m_spawnerObjectID = spawnerID

    // start the spawning process for a worker
    const worker = RTS.GENERALS ? null : G.TheGameLogic!.findObjectByID(this.m_workerID)
    this.newWorkerRespawnProcess(worker) // Kill the worker if we have one.
  }

  transferBombs(reconstruction: Object | null): void {
    const self = this.getObject()

    let obj = G.TheGameLogic!.getFirstObject()
    while (obj) {
      if (obj.isKindOf(KindOfType.KINDOF_MINE)) {
        const update = obj.findUpdateModule(key_StickyBombUpdate.key()) as StickyBombUpdate | null
        if (update && update.getTargetObject() === self) update.setTargetObject(reconstruction)
      }
      obj = obj.getNextObject()
    }
  }

  override update(): UpdateSleepTime {
    const modData = this.getRebuildHoleBehaviorModuleData()
    const hole = this.getObject()!
    let reconstructing: Object | null = null
    let worker: Object | null = null

    // get the worker object if we have one
    if (this.m_workerID !== 0) {
      worker = G.TheGameLogic!.findObjectByID(this.m_workerID)

      // if the worker is no longer there, start the respawning process for a worker again
      if (worker === null) this.newWorkerRespawnProcess(null)
    }

    // if we have a reconstructing object built, get the actual object pointer
    if (this.m_reconstructingID !== 0) {
      reconstructing = G.TheGameLogic!.findObjectByID(this.m_reconstructingID)

      //
      // if that object does not exist anymore, we need to kill a worker if we have one
      // and start the spawning process over again
      //
      if (reconstructing === null) {
        this.newWorkerRespawnProcess(worker)
        this.m_reconstructingID = ObjectID.INVALID_ID
      }
    }

    // see if it's time for us to spawn a worker
    if (worker === null && this.m_workerWaitCounter > 0) {
      // decrement counter and respawn if it's time
      if (--this.m_workerWaitCounter === 0) {
        // resolve the worker template pointer if necessary
        if (this.m_workerTemplate === null) this.m_workerTemplate = G.TheThingFactory!.findTemplate(modData.m_workerTemplateName)

        // create a worker
        worker = G.TheThingFactory!.newObject(this.m_workerTemplate, hole.getTeam())
        if (worker) {
          // set the position of the worker to that of the hole
          worker.setPosition(hole.getPosition())

          // save the ID of the worker spawned
          this.m_workerID = worker.getID()

          //
          // tell the worker to begin construction of a building if one does not
          // exist yet.  If one does, have construction resume
          //
          const ai = worker.getAIUpdateInterface()
          if (ai) {
            if (reconstructing === null) reconstructing = ai.construct(this.m_rebuildTemplate, hole.getPosition(), hole.getOrientation(), hole.getControllingPlayer(), true)
            else ai.aiResumeConstruction(reconstructing, CommandSourceType.CMD_FROM_AI)

            for (let obj = G.TheGameLogic!.getFirstObject(); obj; obj = obj.getNextObject()) {
              // Just like the building transfers attackers to the hole when it creates us, we need to transfer
              // attackers to our replacement building before we mask ourselves.
              const ai = obj.getAI()
              if (!ai) continue

              ai.transferAttack(hole.getID(), reconstructing!.getID())
            }

            // save the id of what we are reconstructing
            this.m_reconstructingID = reconstructing!.getID()

            // the hole is the producer, so that the attack goes back to the hole if the site dies.
            // The object has OBJECT_STATUS_RECONSTRUCTING which we check when the object dies.
            if (!RTS.GENERALS) reconstructing!.setProducer(hole)

            // we want to prevent the player from selecting and doing things with this worker
            worker.setStatus(MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_UNSELECTABLE))

            //
            // we want to prevent the player and the AI from selecting or targeting the hole
            // cause the focus in this area (while reconstruction is happening) is the
            // actual reconstructing building
            //
            hole.maskObject(true)

            this.transferBombs(reconstructing)
          }
        }
      }
    }

    // holes get auto-healed when they're sitting around
    const body = hole.getBodyModule()!
    if (body.getHealth() < body.getMaxHealth()) {
      // do some healing
      healingInfo.in.m_amount = fround(fround(modData.m_holeHealthRegenPercentPerSecond / LOGICFRAMES_PER_SECOND) * body.getMaxHealth())
      healingInfo.in.m_sourceID = hole.getID()
      healingInfo.in.m_damageType = DamageType.DAMAGE_HEALING
      healingInfo.in.m_deathType = DeathType.DEATH_NONE
      body.attemptHealing(healingInfo)
    }

    // when re-construction is complete, we remove this hole and worker
    if (reconstructing && !reconstructing.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) {
      // Transfer hole name to new building
      G.TheScriptEngine!.transferObjectName(hole.getName(), reconstructing)

      // make the worker go away
      if (worker) G.TheGameLogic!.destroyObject(worker)

      // make the hole go away
      G.TheGameLogic!.destroyObject(hole)
    }

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  onDie(damageInfo: DamageInfo | null): void {
    if (this.m_workerID !== ObjectID.INVALID_ID) {
      // Our rebuilding building and us the hole can be killed in the same frame, which means we may not have
      // deleted our generated worker since we do that in our update.
      const worker = G.TheGameLogic!.findObjectByID(this.m_workerID)
      if (worker) {
        G.TheGameLogic!.destroyObject(worker)
        this.m_workerID = ObjectID.INVALID_ID
      }
    }

    const obj = this.getObject()

    // destroy us
    G.TheGameLogic!.destroyObject(obj)
  }

  /** Helper method to get interface given an object */
  static getRebuildHoleBehaviorInterfaceFromObject(obj: Object | null): RebuildHoleBehaviorInterface | null {
    let rhbi: RebuildHoleBehaviorInterface | null = null

    if (obj) {
      for (const i of obj.getBehaviorModules()) {
        rhbi = i.getRebuildHoleBehaviorInterface()
        if (rhbi) break
      }
    }

    return rhbi
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 2
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)

    // worker ID
    xfer!.xferObjectID(refTo(this, 'm_workerID'))

    // reconstructing id
    xfer!.xferObjectID(refTo(this, 'm_reconstructingID'))

    // spawner ID
    if (version.value >= 2) xfer!.xferObjectID(refTo(this, 'm_spawnerObjectID'))

    // worker wait counter
    xfer!.xferUnsignedInt(refTo(this, 'm_workerWaitCounter'))

    // worker template
    const workerName = ref(this.m_workerTemplate ? this.m_workerTemplate.getName() : '')
    xfer!.xferAsciiString(workerName)
    if (xfer!.getXferMode() === XferMode.XFER_LOAD) {
      if (workerName.value !== '') {
        this.m_workerTemplate = G.TheThingFactory!.findTemplate(workerName.value)
        if (this.m_workerTemplate === null) throw new Error('SC_INVALID_DATA')
      } else this.m_workerTemplate = null
    }

    // rebuild template
    const rebuildName = ref(this.m_rebuildTemplate ? this.m_rebuildTemplate.getName() : '')
    xfer!.xferAsciiString(rebuildName)
    if (xfer!.getXferMode() === XferMode.XFER_LOAD) {
      if (rebuildName.value !== '') {
        this.m_rebuildTemplate = G.TheThingFactory!.findTemplate(rebuildName.value)
        if (this.m_rebuildTemplate === null) throw new Error('SC_INVALID_DATA')
      } else this.m_rebuildTemplate = null
    }
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
