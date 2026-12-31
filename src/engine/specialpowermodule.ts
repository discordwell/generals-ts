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

// Translated to TypeScript and changed: SpecialPowerModule.cpp and SpecialPowerModule.h.

import {
  AudioEventRTS, BehaviorModule, BehaviorModuleData, type Coord3D, type DeletionUpdate, EvaMessage, type FieldParse, G, INI, KindOfType, type Module, type ModuleData, ModuleInterfaceType,
  type MultiIniFieldParse, type NameKeyType, type Object, ObjectStatusTypes, Relationship, type ScienceType, type SpecialPowerTemplate, SpecialPowerType, StaticNameKey, type Thing, type ThingTemplate,
  type Waypoint, type Xfer, ref, refTo, RTS, Pro,
  isPowerForbidden,
} from './all.ts'

const fround = Math.fround

const PERCENT_WHILE_PAUSED = fround(0.99999)
const FRAME_OF_REFUSED_LAUNCH = 0xffffffff

const nk = new StaticNameKey('SpecialPowerModule')
const key_DeletionUpdate = new StaticNameKey('DeletionUpdate')

const dataFieldParse: readonly FieldParse<SpecialPowerModuleData>[] = [
  ['SpecialPowerTemplate', INI.parseSpecialPowerTemplate, null, 'm_specialPowerTemplate'],
  ['UpdateModuleStartsAttack', INI.parseBool, null, 'm_updateModuleStartsAttack'],
  ['StartsPaused', INI.parseBool, null, 'm_startsPaused'],
  ['InitiateSound', INI.parseAudioEventRTS, null, 'm_initiateSound'],
  ['ScriptedSpecialPowerOnly', INI.parseBool, null, 'm_scriptedSpecialPowerOnly'],
  [null, null, null, 0],
]

const T = SpecialPowerType
const E = EvaMessage
/** For each superweapon what Eva says, by who launched it. */
const LAUNCH_WARNINGS: readonly { types: readonly SpecialPowerType[]; own: EvaMessage; ally: EvaMessage; enemy: EvaMessage }[] = [
  {
    types: [T.SPECIAL_PARTICLE_UPLINK_CANNON, T.SUPW_SPECIAL_PARTICLE_UPLINK_CANNON, T.LAZR_SPECIAL_PARTICLE_UPLINK_CANNON],
    own: E.EVA_SuperweaponLaunched_Own_ParticleCannon, ally: E.EVA_SuperweaponLaunched_Ally_ParticleCannon, enemy: E.EVA_SuperweaponLaunched_Enemy_ParticleCannon,
  },
  {
    types: [T.SPECIAL_NEUTRON_MISSILE, T.NUKE_SPECIAL_NEUTRON_MISSILE, T.SUPW_SPECIAL_NEUTRON_MISSILE],
    own: E.EVA_SuperweaponLaunched_Own_Nuke, ally: E.EVA_SuperweaponLaunched_Ally_Nuke, enemy: E.EVA_SuperweaponLaunched_Enemy_Nuke,
  },
  {
    types: [T.SPECIAL_SCUD_STORM],
    own: E.EVA_SuperweaponLaunched_Own_ScudStorm, ally: E.EVA_SuperweaponLaunched_Ally_ScudStorm, enemy: E.EVA_SuperweaponLaunched_Enemy_ScudStorm,
  },
  {
    types: [T.SPECIAL_GPS_SCRAMBLER, T.SLTH_SPECIAL_GPS_SCRAMBLER],
    own: E.EVA_SuperweaponLaunched_Own_GPS_Scrambler, ally: E.EVA_SuperweaponLaunched_Ally_GPS_Scrambler, enemy: E.EVA_SuperweaponLaunched_Enemy_GPS_Scrambler,
  },
  {
    types: [T.SPECIAL_SNEAK_ATTACK],
    own: E.EVA_SuperweaponLaunched_Own_Sneak_Attack, ally: E.EVA_SuperweaponLaunched_Ally_Sneak_Attack, enemy: E.EVA_SuperweaponLaunched_Enemy_Sneak_Attack,
  },
]

export abstract class SpecialPowerModuleInterface {
  abstract isModuleForPower(specialPowerTemplate: SpecialPowerTemplate | null): boolean
  abstract isReady(): boolean
  abstract getPercentReady(): number
  abstract getReadyFrame(): number
  abstract getPowerName(): string
  abstract getSpecialPowerTemplate(): SpecialPowerTemplate | null
  abstract getRequiredScience(): ScienceType
  abstract onSpecialPowerCreation(): void
  abstract setReadyFrame(frame: number): void
  abstract pauseCountdown(pause: boolean): void
  abstract doSpecialPower(commandOptions: number): void
  abstract doSpecialPowerAtObject(obj: Object | null, commandOptions: number): void
  abstract doSpecialPowerAtLocation(loc: Coord3D | null, angle: number, commandOptions: number): void
  abstract doSpecialPowerUsingWaypoints(way: Waypoint | null, commandOptions: number): void
  abstract markSpecialPowerTriggered(location: Coord3D | null): void
  abstract startPowerRecharge(): void
  abstract getInitiateSound(): AudioEventRTS
  abstract isScriptOnly(): boolean
  /** If the special power launches a construction site, we need to know the final product for placement purposes. */
  abstract getReferenceThingTemplate(): ThingTemplate | null
}

export class SpecialPowerModuleData extends BehaviorModuleData {
  m_specialPowerTemplate: SpecialPowerTemplate | null = null
  m_initiateSound: AudioEventRTS = new AudioEventRTS()
  /** update module determines when the special power actually starts! If true, update module is required. */
  m_updateModuleStartsAttack: boolean = false
  /** Paused on creation, someone else will have to unpause (like upgrade module, or script) */
  m_startsPaused: boolean = false
  m_scriptedSpecialPowerOnly: boolean = false

  static override buildFieldParse(p: MultiIniFieldParse): void {
    BehaviorModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

export class SpecialPowerModule extends BehaviorModule implements SpecialPowerModuleInterface {
  /** on this frame, this special power is available */
  m_availableOnFrame: number = 0
  /** Reference count of sources pausing me */
  m_pausedCount: number = 0
  m_pausedOnFrame: number = 0
  m_pausedPercent: number = 0

  // No class that derives from this one overrides what the constructor and the destructor call.
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)

    // we won't be able to use the power for X number of frames now

    // if we're pre-built, start counting down
    if (!this.getObject()!.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) {
      // A sharedNSync special only startPowerRecharges when first scienced or when executed,
      // since a new module with same SPTemplates may construct at any time.
      if (!this.getSpecialPowerTemplate()!.isSharedNSync()) this.startPowerRecharge()
    }

    // Some Special powers need to be activated by an Upgrade, so prevent the timer from going until then
    const md = moduleData as SpecialPowerModuleData
    if (md.m_startsPaused) this.pauseCountdown(true)

    // Now, if we find that we have just come into being, but there is already a science granted for our shared superweapon,
    // lets make sure TheIngameUI knows about our public timer
    if (this.m_pausedCount === 0 && this.getSpecialPowerTemplate()!.isSharedNSync()) this.addPublicTimer()
  }

  override destroy(): void {
    if (this.getSpecialPowerModuleData().m_specialPowerTemplate!.hasPublicTimer() && this.getObject()!.getControllingPlayer()) {
      G.TheInGameUI!.removeSuperweapon(
        this.getObject()!.getControllingPlayer()!.getPlayerIndex(), this.getPowerName(), this.getObject()!.getID(), this.getSpecialPowerModuleData().m_specialPowerTemplate)
    }

    super.destroy()
  }

  /** Only the classes that derive from this one can be made. */
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { throw new Error('ERROR_BUG') }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getSpecialPowerModuleData(): SpecialPowerModuleData { return this.getModuleData() as SpecialPowerModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new SpecialPowerModuleData()
    if (ini) ini.initFromINIMultiProc(data, SpecialPowerModuleData.buildFieldParse)
    return data
  }

  static override getInterfaceMask(): number { return ModuleInterfaceType.MODULEINTERFACE_SPECIAL_POWER }

  override getSpecialPower(): SpecialPowerModuleInterface | null { return this }

  getReferenceThingTemplate(): ThingTemplate | null { return null }

  /** add this weapon to the UI if it has a public timer for all to see. The C++ has this three times. */
  addPublicTimer(): void {
    if (this.getSpecialPowerTemplate()!.hasPublicTimer() && this.getObject()!.getControllingPlayer() && this.getObject()!.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
      G.TheInGameUI!.addSuperweapon(this.getObject()!.getControllingPlayer()!.getPlayerIndex(), this.getPowerName(), this.getObject()!.getID(), this.getSpecialPowerTemplate())
    }
  }

  getInitiateSound(): AudioEventRTS { return this.getSpecialPowerModuleData().m_initiateSound }

  setReadyFrame(frame: number): void {
    this.m_availableOnFrame = frame

    // If a script should change the ready frame, we need to update the paused frame. This value isn't
    // used directly to determine if paused or not... it uses m_pausedCount.
    if (!RTS.GENERALS) this.m_pausedOnFrame = G.TheGameLogic!.getFrame()
  }

  /** THIS gets called by addScience(), that is, when the General has purchased a new special power, and this module is thus activated. */
  onSpecialPowerCreation(): void {
    // start a power recharge going
    this.startPowerRecharge()

    // These special powers start ready to fire, so here (and only here) we will expressly set them to ready-now.
    if (this.getSpecialPowerTemplate()!.isSharedNSync()) {
      const player = this.getObject()!.getControllingPlayer()
      if (player) {
        player.expressSpecialPowerReadyFrame(this.getSpecialPowerTemplate(), G.TheGameLogic!.getFrame())
        this.m_availableOnFrame = player.getOrStartSpecialPowerReadyFrame(this.getSpecialPowerTemplate())
      }
    }

    // Some Special powers need to be activated by an Upgrade, so prevent the timer from going until then
    const md = this.getSpecialPowerModuleData()
    if (md.m_startsPaused) this.pauseCountdown(true)

    this.addPublicTimer()
  }

  getRequiredScience(): ScienceType { return this.getSpecialPowerModuleData().m_specialPowerTemplate!.getRequiredScience() }
  getSpecialPowerTemplate(): SpecialPowerTemplate | null { return this.getSpecialPowerModuleData().m_specialPowerTemplate }
  getPowerName(): string { return this.getSpecialPowerModuleData().m_specialPowerTemplate!.getName() }

  /** Is this module designed for the power identifier template passed in? */
  isModuleForPower(specialPowerTemplate: SpecialPowerTemplate | null): boolean {
    const modData = this.getSpecialPowerModuleData()
    return modData.m_specialPowerTemplate === specialPowerTemplate
  }

  /** Not in the C++: by the rules of prorules.ts its owner may not use it. A closed fault: until the building is finished 0 stands for the frame in which its power is ready. */
  isForbidden(): boolean {
    return isPowerForbidden(this.getObject(), this.getSpecialPowerTemplate()) || (Pro.faultsClosed !== 0 && this.getObject()!.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION))
  }
  isLocked(): boolean { return this.getObject()!.isDisabled() || this.isForbidden() }

  /** Is this special power ready to use */
  isReady(): boolean {
    if (this.isForbidden()) return false
    const obj = this.getObject()
    const modData = this.getSpecialPowerModuleData()

    if (obj && modData) {
      const player = this.getObject()!.getControllingPlayer()
      if (player) {
        if (modData.m_specialPowerTemplate!.isSharedNSync()) return G.TheGameLogic!.getFrame() >= player.getOrStartSpecialPowerReadyFrame(modData.m_specialPowerTemplate)
      }
    }

    return this.m_pausedCount === 0 && G.TheGameLogic!.getFrame() >= this.m_availableOnFrame
  }

  /** Get the percentage ready a special power is to use: 1 is ready now, 0.5 is 50% ready */
  getPercentReady(): number {
    if (this.isForbidden()) return 0
    if (!RTS.GENERALS && this.m_pausedCount > 0 && this.m_pausedPercent === 1) return PERCENT_WHILE_PAUSED // Don't consider it ready if paused.

    // easy case ... is ready
    if (this.isReady()) return 1

    if (this.m_pausedCount > 0) return this.m_pausedPercent

    const modData = this.getSpecialPowerModuleData()

    // sanity
    if (modData.m_specialPowerTemplate === null) return 0

    let readyFrame = this.m_availableOnFrame

    // unless
    const obj = this.getObject()
    if (obj) {
      const player = this.getObject()!.getControllingPlayer()
      if (player) {
        if (modData.m_specialPowerTemplate.isSharedNSync()) readyFrame = player.getOrStartSpecialPowerReadyFrame(this.getSpecialPowerTemplate())
      }
    }

    // calculate the percent
    const percent = fround(1 - fround(fround((readyFrame - G.TheGameLogic!.getFrame()) >>> 0) / fround(modData.m_specialPowerTemplate.getReloadTime())))

    return percent
  }

  /**
   * A special power module that is only supposed to be fired via scripts. An example of this are the various cargo plane units we have.
   * Scripters can launch specials from them after specifying a waypoint path for them to follow them.
   */
  isScriptOnly(): boolean {
    const modData = this.getSpecialPowerModuleData()
    return modData.m_scriptedSpecialPowerOnly
  }

  /** A special power has been used ... start the recharge process by computing the frame we will become fully available on in the future again */
  startPowerRecharge(): void {
    const modData = this.getSpecialPowerModuleData()

    // sanity
    if (modData.m_specialPowerTemplate === null) return

    const obj = this.getObject()
    if (!obj) return

    const player = this.getObject()!.getControllingPlayer()
    if (!player) return

    // Here, we make sure that general specials work as one between command centers
    if (modData.m_specialPowerTemplate.isSharedNSync()) {
      player.resetOrStartSpecialPowerReadyFrame(modData.m_specialPowerTemplate)
    } else {
      // set the frame we will be 100% available on now
      this.m_availableOnFrame = (G.TheGameLogic!.getFrame() + this.getSpecialPowerTemplate()!.getReloadTime()) >>> 0
    }
  }

  initiateIntentToDoSpecialPower(targetObj: Object | null, targetPos: Coord3D | null, way: Waypoint | null, commandOptions: number): boolean {
    let valid = false
    // tell our update modules that we intend to do this special power.
    for (const u of this.getObject()!.getBehaviorModules()) {
      const spu = u.getSpecialPowerUpdateInterface()
      if (spu) {
        // Validate that we are calling the correct module!
        if (this.isModuleForPower(this.getSpecialPowerModuleData().m_specialPowerTemplate)) {
          if (RTS.GENERALS) {
            spu.initiateIntentToDoSpecialPower(this.getSpecialPowerModuleData().m_specialPowerTemplate, targetObj, targetPos, way, commandOptions)
            valid = true
          } else if (spu.doesSpecialPowerUpdatePassScienceTest()) {
            if (spu.initiateIntentToDoSpecialPower(this.getSpecialPowerModuleData().m_specialPowerTemplate, targetObj, targetPos, way, commandOptions)) {
              // We have executed the special power, so don't try to execute any more. Else multi-level spectres
              // launch 2 or 3 at once.
              valid = true
              break
            }
          }
        }
      }
    }

    // MissileLauncherBuildingUpdate has refused the launch, where Electronic Arts' code crashes.
    if (this.m_availableOnFrame === FRAME_OF_REFUSED_LAUNCH) return false

    this.getObject()!.getControllingPlayer()!.getAcademyStats()!.recordSpecialPowerUsed(this.getSpecialPowerModuleData().m_specialPowerTemplate)

    return valid
  }

  triggerSpecialPower(location: Coord3D | null): void {
    this.aboutToDoSpecialPower(location) // do BEFORE recharge

    this.createViewObject(location)

    // we won't be able to use the power for X number of frames now
    this.startPowerRecharge()
  }

  createViewObject(location: Coord3D | null): void {
    const modData = this.getSpecialPowerModuleData()
    const powerTemplate = modData.m_specialPowerTemplate

    if (powerTemplate === null) return

    const visionRange = powerTemplate.getViewObjectRange()
    const visionDuration = powerTemplate.getViewObjectDuration()

    if (visionRange === 0 || visionDuration === 0) return // We don't want a view object at all.

    const objectName = G.TheWritableGlobalData!.m_specialPowerViewObjectName
    if (objectName === '') return

    const viewObjectTemplate = G.TheThingFactory!.findTemplate(objectName)
    if (viewObjectTemplate === null) return

    const viewObject = G.TheThingFactory!.newObject(viewObjectTemplate, this.getObject()!.getControllingPlayer()!.getDefaultTeam())

    if (viewObject === null) return

    viewObject.setPosition(location)
    viewObject.setShroudClearingRange(visionRange)

    const dup = viewObject.findUpdateModule(key_DeletionUpdate.key()) as DeletionUpdate | null
    if (dup) dup.setLifetimeRange(visionDuration, visionDuration)
  }

  /**
   * There are special powers that require some preliminary processing before the actual special power triggers. When the ini setting "UpdateModuleStartsAttack" is true, then
   * the update module will call this function, which resets the power recharge, and tells the scriptengine that the attack has started.
   */
  markSpecialPowerTriggered(location: Coord3D | null): void {
    this.triggerSpecialPower(location)
  }

  aboutToDoSpecialPower(location: Coord3D | null): void {
    // Tell the scripting engine!
    G.TheScriptEngine!.notifyOfTriggeredSpecialPower(
      this.getObject()!.getControllingPlayer()!.getPlayerIndex(), this.getSpecialPowerModuleData().m_specialPowerTemplate!.getName(), this.getObject()!.getID())

    // Let EVA do her thing
    const type = this.getSpecialPowerModuleData().m_specialPowerTemplate!.getSpecialPowerType()

    const localPlayer = G.ThePlayerList!.getLocalPlayer()!

    // All players need to hear these warnings, but there are different Eva messages depending on who launched
    const warnings = LAUNCH_WARNINGS.find(w => w.types.includes(type))
    if (warnings) {
      if (RTS.GENERALS || localPlayer === this.getObject()!.getControllingPlayer()) G.TheEva!.setShouldPlay(warnings.own)
      else if (localPlayer.getRelationship(this.getObject()!.getTeam()) !== Relationship.ENEMIES) G.TheEva!.setShouldPlay(warnings.ally) // Note: counting relationship NEUTRAL as ally.
      else G.TheEva!.setShouldPlay(warnings.enemy)
    }

    const modData = this.getSpecialPowerModuleData()

    // play our initiate sound if we have one
    const audioEvent = modData.m_specialPowerTemplate!.getInitiateSound()!.clone()
    audioEvent.setObjectID(this.getObject()!.getID())
    G.TheAudio!.addAudioEvent(audioEvent)

    // play sound at target location if specified
    if (location) {
      const soundAtLocation = modData.m_specialPowerTemplate!.getInitiateAtTargetSound()!.clone()
      soundAtLocation.setPosition(location)
      soundAtLocation.setPlayerIndex(this.getObject()!.getControllingPlayer()!.getPlayerIndex())
      G.TheAudio!.addAudioEvent(soundAtLocation)
    }
  }

  // By default, special powers are not triggered by its update module -- in which case it triggers it and resets its timer immediately. When the update module triggers it,
  // then all we do is initiate the special power, and trust that the update module will do the rest.

  doSpecialPower(commandOptions: number): void {
    if (this.m_pausedCount > 0 || this.isLocked()) return

    // This tells the update module that we want to do our special power. The update modules
    // will then start processing each frame.
    this.initiateIntentToDoSpecialPower(null, null, null, commandOptions)

    // Only trigger the special power immediately if the updatemodule doesn't start the attack.
    // An example of a case that wouldn't trigger immediately is for a unit that needs to
    // close to range before firing the special attack. A case that would trigger immediately
    // is the napalm strike. If we don't call this now, it's up to the update module to do so.
    if (!this.getSpecialPowerModuleData().m_updateModuleStartsAttack) {
      this.triggerSpecialPower(null) // Location-less trigger
    }
  }

  doSpecialPowerAtObject(obj: Object | null, commandOptions: number): void {
    if (this.m_pausedCount > 0 || this.isLocked()) return

    this.initiateIntentToDoSpecialPower(obj, null, null, commandOptions)

    if (!this.getSpecialPowerModuleData().m_updateModuleStartsAttack) {
      if (!obj) return // Electronic Arts' code crashes here.
      this.triggerSpecialPower(obj.getPosition())
    }
  }

  doSpecialPowerAtLocation(loc: Coord3D | null, angle: number, commandOptions: number): void {
    if (this.m_pausedCount > 0 || this.isLocked()) return

    this.initiateIntentToDoSpecialPower(null, loc, null, commandOptions)

    if (this.m_availableOnFrame === FRAME_OF_REFUSED_LAUNCH) return

    if (!this.getSpecialPowerModuleData().m_updateModuleStartsAttack) {
      this.triggerSpecialPower(loc)
    }
  }

  doSpecialPowerUsingWaypoints(way: Waypoint | null, commandOptions: number): void {
    if (this.m_pausedCount > 0 || this.isLocked()) return

    this.initiateIntentToDoSpecialPower(null, null, way, commandOptions)

    if (!this.getSpecialPowerModuleData().m_updateModuleStartsAttack) {
      this.triggerSpecialPower(null) // This type doesn't create view objects
    }
  }

  pauseCountdown(pause: boolean): void {
    if (pause) {
      if (this.m_pausedCount === 0) {
        // Only record this with the first pausing, otherwise upon final unpausing you would get credited the time
        // between pauses as time served.
        this.m_pausedOnFrame = G.TheGameLogic!.getFrame()
        this.m_pausedPercent = this.getPercentReady()
      }

      ++this.m_pausedCount
    } else if (this.m_pausedCount > 0) {
      // Only if I am in fact paused, so multiple unpauses don't break.
      --this.m_pausedCount

      // And only update the ready time if we are fully unpaused now.
      if (this.m_pausedCount === 0) {
        this.m_availableOnFrame = (this.m_availableOnFrame + (G.TheGameLogic!.getFrame() - this.m_pausedOnFrame)) >>> 0
      }
    }
  }

  /** The header has a second one without const, which gives m_availableOnFrame. Nobody calls it. */
  getReadyFrame(): number {
    if (this.isForbidden()) return 0xffffffff
    if (this.getSpecialPowerTemplate()!.isSharedNSync()) {
      const obj = this.getObject()
      if (obj) {
        const player = this.getObject()!.getControllingPlayer()
        if (player) return player.getOrStartSpecialPowerReadyFrame(this.getSpecialPowerTemplate())
      }
    }

    if (this.m_pausedCount > 0 || this.getObject()!.isDisabled()) {
      const pausedFrames = (G.TheGameLogic!.getFrame() - this.m_pausedOnFrame) | 0
      return (this.m_availableOnFrame + pausedFrames) >>> 0
    } else {
      return this.m_availableOnFrame
    }
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer!.xferUnsignedInt(refTo(this, 'm_availableOnFrame'))
    xfer!.xferInt(refTo(this, 'm_pausedCount'))
    xfer!.xferUnsignedInt(refTo(this, 'm_pausedOnFrame'))
    xfer!.xferReal(refTo(this, 'm_pausedPercent'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()

    // As in the constructor.
    if (this.m_pausedCount === 0 && this.getSpecialPowerTemplate()!.isSharedNSync()) this.addPublicTimer()
  }
}
