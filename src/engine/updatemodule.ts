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

// Translated to TypeScript and changed: UpdateModule.cpp and UpdateModule.h.

import {
  BehaviorModule, BehaviorModuleData, type Coord3D, DISABLEDMASK_NONE, type DamageInfo, type DisabledMaskType, type ExitDoorType, FOREVER, G, type INI, type ModuleData, ModuleInterfaceType, type MultiIniFieldParse,
  type Object, type ObjectID, type ParticleSystemTemplate, type Ref, SleepyUpdatePhase, type Thing, type ThingTemplate, UPDATE_SLEEP, UpdateSleepTime, type WeaponSlotType, type WeaponTemplate, type Xfer, XferMode, ref,
} from './all.ts'

export abstract class UpdateModuleInterface {
  abstract update(): UpdateSleepTime
  abstract getDisabledTypesToProcess(): DisabledMaskType
}

export class UpdateModuleData extends BehaviorModuleData {
  static override buildFieldParse(p: MultiIniFieldParse): void {
    BehaviorModuleData.buildFieldParse(p)
  }
}

/**
 * What the heap of GameLogic compares and moves, thousands of times in a frame, of an update module. In the C++ these are fields of the module.
 * The modules have more than a hundred shapes, this has one, so that each access to it is fast.
 */
export class SleepyUpdate {
  declare readonly m_module: UpdateModule
  declare readonly m_object: Object | null
  declare readonly m_phase: SleepyUpdatePhase
  /** An absolute frame, not a count of frames, with the phase in its two lowest bits. Here it has a sign, so that "forever" is a small number to the engine, too. */
  m_nextCallFrameAndPhase = 0
  m_indexInLogic = -1

  constructor(module: UpdateModule) {
    this.m_module = module
    this.m_object = module.getObject()
    this.m_phase = module.getUpdatePhase()
  }

  friend_getPriority(): number { return this.m_nextCallFrameAndPhase >>> 0 }
  friend_getNextCallFrame(): number { return this.m_nextCallFrameAndPhase >>> 2 }
  friend_setNextCallFrame(frame: number): void {
    // anything greater than "forever" is still "forever"
    if (frame > UpdateSleepTime.UPDATE_SLEEP_FOREVER) frame = UpdateSleepTime.UPDATE_SLEEP_FOREVER
    this.m_nextCallFrameAndPhase = (frame << 2) | this.m_phase
  }
}

export abstract class UpdateModule extends BehaviorModule implements UpdateModuleInterface {
  readonly m_sleepy = new SleepyUpdate(this)

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }
  override destroy(): void {
    super.destroy()
  }

  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new UpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, UpdateModuleData.buildFieldParse)
    return data
  }

  static override getInterfaceMask(): number { return ModuleInterfaceType.MODULEINTERFACE_UPDATE }
  override getUpdate(): UpdateModuleInterface | null { return this }

  abstract update(): UpdateSleepTime
  /** Nobody may change the mask that this gives. */
  getDisabledTypesToProcess(): DisabledMaskType { return DISABLEDMASK_NONE }

  /** Nearly nobody should redefine this. */
  getUpdatePhase(): SleepyUpdatePhase { return SleepyUpdatePhase.PHASE_NORMAL }

  frameToSleepTime(frame1: number, frame2 = FOREVER, frame3 = FOREVER, frame4 = FOREVER): UpdateSleepTime {
    if (frame1 > frame2) frame1 = frame2
    if (frame1 > frame3) frame1 = frame3
    if (frame1 > frame4) frame1 = frame4
    const now = G.TheGameLogic!.getFrame()
    if (frame1 > now) return UPDATE_SLEEP(frame1 - now)
    else return UpdateSleepTime.UPDATE_SLEEP_NONE // also for a frame in the past
  }

  getWakeFrame(): UpdateSleepTime {
    const now = G.TheGameLogic!.getFrame()
    const nextCallFrame = this.m_sleepy.friend_getNextCallFrame()
    if (nextCallFrame > now) return UPDATE_SLEEP(nextCallFrame - now)
    else return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  /** Modules should only wake themselves up. */
  setWakeFrame(obj: Object | null, wakeDelay: UpdateSleepTime): void {
    const now = G.TheGameLogic!.getFrame()
    G.TheGameLogic!.friend_awakenUpdateModule(obj!, this.m_sleepy, (now + wakeDelay) >>> 0)
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)

    const nextCallFrameAndPhase = ref(this.m_sleepy.friend_getPriority())
    xfer!.xferUnsignedInt(nextCallFrameAndPhase)

    if (xfer!.getXferMode() === XferMode.XFER_LOAD) {
      // ensure the phase matches.
      this.m_sleepy.m_nextCallFrameAndPhase = (nextCallFrameAndPhase.value & ~3) | this.getUpdatePhase()
    }

    // m_indexInLogic is not saved -- it's restored by GameLogic when it has loaded.
    if (xfer!.getXferMode() === XferMode.XFER_LOAD) this.m_sleepy.m_indexInLogic = -1
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}

export abstract class SlavedUpdateInterface {
  abstract getSlaverID(): ObjectID
  abstract onEnslave(slaver: Object | null): void
  abstract onSlaverDie(info: DamageInfo | null): void
  abstract onSlaverDamage(info: DamageInfo | null): void
  abstract isSelfTasking(): boolean
}

export abstract class ProjectileUpdateInterface {
  abstract projectileLaunchAtObjectOrPosition(victim: Object | null, victimPos: Coord3D | null, launcher: Object | null, wslot: WeaponSlotType, specificBarrelToUse: number, detWeap: WeaponTemplate | null, exhaustSysOverride: ParticleSystemTemplate | null): void
  abstract projectileFireAtObjectOrPosition(victim: Object | null, victimPos: Coord3D | null, detWeap: WeaponTemplate | null, exhaustSysOverride: ParticleSystemTemplate | null): void
  abstract projectileIsArmed(): boolean
  abstract projectileGetLauncherID(): ObjectID
  abstract projectileHandleCollision(other: Object | null): boolean
  abstract setFramesTillCountermeasureDiversionOccurs(frames: number): void
  abstract projectileNowJammed(): void
}

export abstract class DockUpdateInterface {
  abstract isClearToApproach(docker: Object | null): boolean
  abstract reserveApproachPosition(docker: Object | null, position: Coord3D | null, index: Ref<number> | null): boolean
  abstract advanceApproachPosition(docker: Object | null, position: Coord3D | null, index: Ref<number> | null): boolean
  abstract isClearToEnter(docker: Object | null): boolean
  abstract isClearToAdvance(docker: Object | null, dockerIndex: number): boolean
  abstract getEnterPosition(docker: Object | null, position: Coord3D | null): void
  abstract getDockPosition(docker: Object | null, position: Coord3D | null): void
  abstract getExitPosition(docker: Object | null, position: Coord3D | null): void
  abstract onApproachReached(docker: Object | null): void
  abstract onEnterReached(docker: Object | null): void
  abstract onDockReached(docker: Object | null): void
  abstract onExitReached(docker: Object | null): void
  abstract action(docker: Object | null, drone?: Object | null): boolean
  abstract cancelDock(docker: Object | null): void
  abstract isDockOpen(): boolean
  abstract setDockOpen(open: boolean): void
  abstract setDockCrippled(setting: boolean): void
  abstract isAllowPassthroughType(): boolean
  abstract isRallyPointAfterDockType(): boolean
}

/** Modules that let units out of themselves, for whatever reason. */
export abstract class ExitInterface {
  abstract isExitBusy(): boolean
  abstract reserveDoorForExit(objType: ThingTemplate | null, specificObject: Object | null): ExitDoorType
  abstract exitObjectViaDoor(newObj: Object | null, exitDoor: ExitDoorType): void
  abstract exitObjectByBudding(newObj: Object | null, budHost: Object | null): void
  abstract unreserveDoorForExit(exitDoor: ExitDoorType): void
  /** Special call for objects exiting a tunnel network, does NOT change the ai state. */
  exitObjectInAHurry(_newObj: Object | null): void {}
  abstract setRallyPoint(pos: Coord3D | null): void
  abstract getRallyPoint(): Coord3D | null
  useSpawnRallyPoint(): boolean { return false }
  getNaturalRallyPoint(rallyPoint: Coord3D, _offset = true): boolean {
    rallyPoint.zero()
    return false
  }
  getExitPosition(exitPosition: Coord3D): boolean {
    exitPosition.zero()
    return false
  }
}
