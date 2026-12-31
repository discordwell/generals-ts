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

// Translated to TypeScript and changed: ConvertToHijackedVehicleCrateCollide.cpp and ConvertToHijackedVehicleCrateCollide.h.

import {
  AudioEventRTS, CommandSourceType, CrateCollide, CrateCollideModuleData, DozerTask, EvaMessage, G, type HijackerUpdate, type INI, KindOfType, MAKE_OBJECT_STATUS_MASK, type Module, type ModuleData, type MultiIniFieldParse,
  type NameKeyType, type Object, ObjectStatusTypes, Relationship, StaticNameKey, type Thing, type VeterancyLevel, type Xfer, ref, RTS,
} from './all.ts'

const nk = new StaticNameKey('ConvertToHijackedVehicleCrateCollide')
const key_HijackerUpdate = new StaticNameKey('HijackerUpdate')

export class ConvertToHijackedVehicleCrateCollideModuleData extends CrateCollideModuleData {
  m_rangeOfEffect = 0

  static override buildFieldParse(p: MultiIniFieldParse): void { CrateCollideModuleData.buildFieldParse(p) }
}

/** A crate (actually a terrorist - mobile crate) that makes the target vehicle switch sides, and kills its driver */
export class ConvertToHijackedVehicleCrateCollide extends CrateCollide {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(thing, moduleData) }
  override destroy(): void { super.destroy() }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new ConvertToHijackedVehicleCrateCollide(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getConvertToHijackedVehicleCrateCollideModuleData(): ConvertToHijackedVehicleCrateCollideModuleData { return this.getModuleData() as ConvertToHijackedVehicleCrateCollideModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new ConvertToHijackedVehicleCrateCollideModuleData()
    if (ini) ini.initFromINIMultiProc(data, ConvertToHijackedVehicleCrateCollideModuleData.buildFieldParse)
    return data
  }

  override isHijackedVehicleCrateCollide(): boolean { return true }

  override isValidToExecute(other: Object | null): boolean {
    if (!super.isValidToExecute(other)) return false

    // can't hijack a dead vehicle
    if (other!.isEffectivelyDead()) return false

    // Kris: Patch 1.03 -- Prevent hijackers from being able to hijack battle buses.
    if (!RTS.GENERALS && other!.isKindOf(KindOfType.KINDOF_IMMUNE_TO_CAPTURE)) return false

    // Can't hijack planes and boats!
    if (other!.isKindOf(KindOfType.KINDOF_AIRCRAFT) || other!.isKindOf(KindOfType.KINDOF_BOAT)) return false

    // Can't hijack drones!
    if (!RTS.GENERALS && other!.isKindOf(KindOfType.KINDOF_DRONE)) return false

    // oops, sorry, I'll jack the next one.
    if (other!.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_HIJACKED)) return false

    const r = this.getObject()!.getRelationship(other)
    // Only hijack enemy objects
    if (r !== Relationship.ENEMIES) return false

    if (other!.isKindOf(KindOfType.KINDOF_TRANSPORT)) {
      // Kris: Allow empty transports to be hijacked.
      // dustin sez: do not jack vehicles that may carry hostile passengers
      if (other!.getContain() && other!.getContain()!.getContainCount() > 0) return false
    }

    // Kris: Make sure you can't hijack any aircraft (or hijack-enter).
    if (other!.isKindOf(KindOfType.KINDOF_AIRCRAFT)) return false

    return true
  }

  override executeCrateBehavior(other: Object | null): boolean {
    // Check to make sure that the other object is also the goal object in the AIUpdateInterface
    // in order to prevent an unintentional conversion simply by having the terrorist walk too close
    // to it.
    const obj = this.getObject()!
    const ai = obj.getAIUpdateInterface()
    if (ai && ai.getGoalObject() !== other) return false

    G.TheRadar!.tryInfiltrationEvent(other)

    // Before the actual defection takes place, play the "vehicle stolen" EVA
    // event if the local player is the victim!
    if (other!.isLocallyControlled()) G.TheEva!.setShouldPlay(EvaMessage.EVA_VehicleStolen)

    other!.setTeam(obj.getControllingPlayer()!.getDefaultTeam())
    other!.setStatus(MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_HIJACKED)) // I claim this car in the name of the GLA

    const targetAI = other!.getAIUpdateInterface()!
    targetAI.aiMoveToPosition(other!.getPosition(), CommandSourceType.CMD_FROM_AI)
    targetAI.aiIdle(CommandSourceType.CMD_FROM_AI)

    // Just in case this target is a dozer, lets make him stop al his dozer tasks, like building and repairing,
    // So the previous owner does not benefit from these tasks
    const dozerAI = targetAI.getDozerAIInterface()
    if (dozerAI) {
      for (let task: number = DozerTask.DOZER_TASK_FIRST; task < DozerTask.DOZER_NUM_TASKS; ++task) dozerAI.cancelTask(task as DozerTask)
    }

    const hijackEvent = AudioEventRTS.of_ObjectID('HijackDriver', obj.getID())
    G.TheAudio!.addAudioEvent(hijackEvent)

    // In order to make things easier for the designers, we are going to transfer the hijacker's name
    // to the car... so the designer can control the car with their scripts.
    G.TheScriptEngine!.transferObjectName(obj.getName(), other)

    const targetExp = other!.getExperienceTracker()
    const jackerExp = obj.getExperienceTracker()
    if (targetExp && jackerExp) {
      const highestLevel = Math.max(targetExp.getVeterancyLevel(), jackerExp.getVeterancyLevel()) as VeterancyLevel
      jackerExp.setVeterancyLevel(highestLevel, false)
      targetExp.setVeterancyLevel(highestLevel, false)
    }

    let targetCanEject = false
    for (const dmi of other!.getBehaviorModules()) {
      if (dmi.getEjectPilotDieInterface()) {
        targetCanEject = true
        break
      }
    }

    if (!targetCanEject) {
      G.TheGameLogic!.destroyObject(obj)
      return true
    }

    // I we have made it this far, we are going to ride in this vehicle for a while
    const hijackerUpdate = obj.findUpdateModule(key_HijackerUpdate.key()) as HijackerUpdate | null
    if (hijackerUpdate) {
      hijackerUpdate.setTargetObject(other)
      hijackerUpdate.setIsInVehicle(true)
      hijackerUpdate.setUpdate(true)

      // flag bits so hijacker won't be selectible or collideable
      // while within the vehicle
      obj.setStatus(MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_NO_COLLISIONS, ObjectStatusTypes.OBJECT_STATUS_MASKED, ObjectStatusTypes.OBJECT_STATUS_UNSELECTABLE))
    }

    // THIS BLOCK HIDES THE HIJACKER AND REMOVES HIM FROM PARTITION MANAGER
    // remove object from its group (if any)
    obj.leaveGroup()
    // By setting him to idle, we will prevent him from entering the target after this gets called.
    if (ai) ai.aiIdle(CommandSourceType.CMD_FROM_AI)

    // This is kinda special... we will endow our new ride with our vision and shroud range, since we are driving
    other!.setVisionRange(this.getObject()!.getVisionRange())
    other!.setShroudClearingRange(this.getObject()!.getShroudClearingRange())

    // remove rider from partition manager
    G.ThePartitionManager!.unRegisterObject(obj)

    // hide the drawable associated with rider
    if (obj.getDrawable()) obj.getDrawable()!.setDrawableHidden(true)

    // By returning false, we will not remove the object (Hijacker)
    return false
  }

  override crc(xfer: Xfer | null): void { super.crc(xfer) }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void { super.loadPostProcess() }
}
