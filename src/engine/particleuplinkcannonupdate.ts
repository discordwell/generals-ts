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

// Translated to TypeScript and changed: ParticleUplinkCannonUpdate.cpp and ParticleUplinkCannonUpdate.h.

import {
  ACos, AudioEventRTS, type CommandButton, CommandOption, Coord3D, DamageInfo, DamageType, DamageTypeFlags, DeathType, type DisabledMaskType, DisabledType, DistanceCalculationType, DrawableID, FXList,
  type FieldParse, G, GameClientRandomValue, GameLogicRandomValue, INI, IntensityTypes, LOGICFRAMES_PER_SECOND, LaserRadiusUpdate, LaserStatus, type LaserUpdate, MAKE_DISABLED_MASK, MAKE_MODELCONDITION_MASK,
  MAX_OUTER_NODES, Matrix3D, ModelConditionFlagType, type Module, ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, ObjectShroudStatus, ObjectStatusTypes, PI, PUCStatus, PartitionFilterAlive,
  ParticleSystemID, ScienceType, Scorches, type SpecialPowerModuleInterface, type SpecialPowerTemplate, type SpecialPowerUpdateInterface, SpecialPowerUpdateModule, StaticNameKey, TWO_PI, TheDeathNames,
  type Thing, UpdateModule, UpdateSleepTime, Vector2, Vector3, WWMath, type Waypoint, WaypointID, type Xfer, XferMode, XferType, ref, refTo, RTS,
  type Drawable, cameraHeightFactor, isHarmForbidden,
  Pro,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('ParticleUplinkCannonUpdate')
const nameKeyClientUpdate = new StaticNameKey('LaserUpdate')

const { MODELCONDITION_PACKING, MODELCONDITION_UNPACKING, MODELCONDITION_DEPLOYED } = ModelConditionFlagType
const PACKING_UNPACKING_OR_DEPLOYED = MAKE_MODELCONDITION_MASK(MODELCONDITION_PACKING, MODELCONDITION_UNPACKING, MODELCONDITION_DEPLOYED)
const PACKING_OR_DEPLOYED = MAKE_MODELCONDITION_MASK(MODELCONDITION_PACKING, MODELCONDITION_DEPLOYED)
const PACKING_OR_UNPACKING = MAKE_MODELCONDITION_MASK(MODELCONDITION_PACKING, MODELCONDITION_UNPACKING)
const UNPACKING_OR_DEPLOYED = MAKE_MODELCONDITION_MASK(MODELCONDITION_UNPACKING, MODELCONDITION_DEPLOYED)
const PACKING = MAKE_MODELCONDITION_MASK(MODELCONDITION_PACKING)
const UNPACKING = MAKE_MODELCONDITION_MASK(MODELCONDITION_UNPACKING)
const DEPLOYED = MAKE_MODELCONDITION_MASK(MODELCONDITION_DEPLOYED)

const { DISABLED_SUBDUED, DISABLED_UNDERPOWERED, DISABLED_EMP, DISABLED_HACKED } = DisabledType
const DISABLED_TYPES_TO_PROCESS = MAKE_DISABLED_MASK(DISABLED_SUBDUED, DISABLED_UNDERPOWERED, DISABLED_EMP, DISABLED_HACKED)

const { STATUS_IDLE, STATUS_CHARGING, STATUS_PREPARING, STATUS_ALMOST_READY, STATUS_READY_TO_FIRE, STATUS_PREFIRE, STATUS_FIRING, STATUS_POSTFIRE, STATUS_PACKING } = PUCStatus
const { LASERSTATUS_NONE, LASERSTATUS_BORN, LASERSTATUS_DECAYING, LASERSTATUS_DEAD } = LaserStatus
const { IT_LIGHT, IT_MEDIUM, IT_INTENSE, IT_FINISH } = IntensityTypes
const { INVALID_DRAWABLE_ID } = DrawableID
const { INVALID_PARTICLE_SYSTEM_ID } = ParticleSystemID

const X_AXIS = new Vector3(1, 0, 0)
const ALMOST_1 = fround(0.99999)
const filters = [new PartitionFilterAlive()]

/** Of update, which runs each frame. */
const scratch = {
  buildingToInitialTargetVector: new Coord3D(),
  buildingToTargetVector: new Vector2(),
  cartesianTargetVector: new Vector2(),
  mtx: new Matrix3D(),
  v: new Vector3(),
  vector: new Coord3D(),
  orbitPosition: new Coord3D(),
  heard: new Coord3D(),
}

const dataFieldParse: readonly FieldParse<ParticleUplinkCannonUpdateModuleData>[] = [
  ['SpecialPowerTemplate', INI.parseSpecialPowerTemplate, null, 'm_specialPowerTemplate'],
  ['BeginChargeTime', INI.parseDurationUnsignedInt, null, 'm_beginChargeFrames'],
  ['RaiseAntennaTime', INI.parseDurationUnsignedInt, null, 'm_raiseAntennaFrames'],
  ['ReadyDelayTime', INI.parseDurationUnsignedInt, null, 'm_readyDelayFrames'],
  ['WidthGrowTime', INI.parseDurationUnsignedInt, null, 'm_widthGrowFrames'],
  ['BeamTravelTime', INI.parseDurationUnsignedInt, null, 'm_beamTravelFrames'],
  ['TotalFiringTime', INI.parseDurationUnsignedInt, null, 'm_totalFiringFrames'],
  ['RevealRange', INI.parseReal, null, 'm_revealRange'],
  ['OuterEffectBoneName', INI.parseAsciiString, null, 'm_outerEffectBaseBoneName'],
  ['OuterEffectNumBones', INI.parseUnsignedCount, null, 'm_outerEffectNumBones'],
  ['OuterNodesLightFlareParticleSystem', INI.parseAsciiString, null, 'm_outerNodesLightFlareParticleSystemName'],
  ['OuterNodesMediumFlareParticleSystem', INI.parseAsciiString, null, 'm_outerNodesMediumFlareParticleSystemName'],
  ['OuterNodesIntenseFlareParticleSystem', INI.parseAsciiString, null, 'm_outerNodesIntenseFlareParticleSystemName'],
  ['ConnectorBoneName', INI.parseAsciiString, null, 'm_connectorBoneName'],
  ['ConnectorMediumLaserName', INI.parseAsciiString, null, 'm_connectorMediumLaserNameName'],
  ['ConnectorIntenseLaserName', INI.parseAsciiString, null, 'm_connectorIntenseLaserNameName'],
  ['ConnectorMediumFlare', INI.parseAsciiString, null, 'm_connectorMediumFlareParticleSystemName'],
  ['ConnectorIntenseFlare', INI.parseAsciiString, null, 'm_connectorIntenseFlareParticleSystemName'],
  ['FireBoneName', INI.parseAsciiString, null, 'm_fireBoneName'],
  ['LaserBaseLightFlareParticleSystemName', INI.parseAsciiString, null, 'm_laserBaseLightFlareParticleSystemName'],
  ['LaserBaseMediumFlareParticleSystemName', INI.parseAsciiString, null, 'm_laserBaseMediumFlareParticleSystemName'],
  ['LaserBaseIntenseFlareParticleSystemName', INI.parseAsciiString, null, 'm_laserBaseIntenseFlareParticleSystemName'],
  ['ParticleBeamLaserName', INI.parseAsciiString, null, 'm_particleBeamLaserName'],
  ['SwathOfDeathDistance', INI.parseReal, null, 'm_swathOfDeathDistance'],
  ['SwathOfDeathAmplitude', INI.parseReal, null, 'm_swathOfDeathAmplitude'],
  ['TotalScorchMarks', INI.parseUnsignedInt, null, 'm_totalScorchMarks'],
  ['ScorchMarkScalar', INI.parseReal, null, 'm_scorchMarkScalar'],
  ['BeamLaunchFX', INI.parseFXList, null, 'm_beamLaunchFX'],
  ['DelayBetweenLaunchFX', INI.parseDurationUnsignedInt, null, 'm_framesBetweenLaunchFXRefresh'],
  ['GroundHitFX', INI.parseFXList, null, 'm_groundHitFX'],
  ['DamagePerSecond', INI.parseReal, null, 'm_damagePerSecond'],
  ['TotalDamagePulses', INI.parseUnsignedInt, null, 'm_totalDamagePulses'],
  ['DamageType', DamageTypeFlags.parseSingleBitFromINI, null, 'm_damageType'],
  ['DeathType', INI.parseIndexList, TheDeathNames, 'm_deathType'],
  ['DamageRadiusScalar', INI.parseReal, null, 'm_damageRadiusScalar'],
  ['PoweringUpSoundLoop', INI.parseAsciiString, null, 'm_powerupSoundName'],
  ['UnpackToIdleSoundLoop', INI.parseAsciiString, null, 'm_unpackToReadySoundName'],
  ['FiringToPackSoundLoop', INI.parseAsciiString, null, 'm_firingToIdleSoundName'],
  ['GroundAnnihilationSoundLoop', INI.parseAsciiString, null, 'm_annihilationSoundName'],
  ['DamagePulseRemnantObjectName', INI.parseAsciiString, null, 'm_damagePulseRemnantObjectName'],
  ['ManualDrivingSpeed', INI.parseReal, null, 'm_manualDrivingSpeed'],
  ['ManualFastDrivingSpeed', INI.parseReal, null, 'm_manualFastDrivingSpeed'],
  ['DoubleClickToFastDriveDelay', INI.parseDurationUnsignedInt, null, 'm_doubleClickToFastDriveDelay'],
  [null, null, null, 0],
]

const BEAM_HEIGHT = 500
/** How high above the ground the beam begins: more than in the original where the camera may stand higher, or one would see its end. */
const beamHeight = (): number => BEAM_HEIGHT * cameraHeightFactor()

/** LaserUpdate puts the beam halfway between its ends, and there it is heard: as low as in the original, or it would be fainter. */
function keepSoundLow(beam: Drawable, target: Coord3D): void {
  if (beamHeight() === BEAM_HEIGHT) return
  const { heard } = scratch
  heard.set(target)
  heard.z = fround(heard.z + BEAM_HEIGHT / 2)
  beam.setPosition(heard)
}

export class ParticleUplinkCannonUpdateModuleData extends ModuleData {
  m_beginChargeFrames = 0
  m_raiseAntennaFrames = 0
  m_readyDelayFrames = 0
  m_widthGrowFrames = 0
  m_beamTravelFrames = 0
  m_totalFiringFrames = 0
  m_framesBetweenLaunchFXRefresh = 30
  m_outerEffectBaseBoneName = ''
  m_outerEffectNumBones = 0
  m_outerNodesLightFlareParticleSystemName = ''
  m_outerNodesMediumFlareParticleSystemName = ''
  m_outerNodesIntenseFlareParticleSystemName = ''
  m_connectorBoneName = ''
  m_connectorMediumLaserNameName = ''
  m_connectorIntenseLaserNameName = ''
  m_connectorMediumFlareParticleSystemName = ''
  m_connectorIntenseFlareParticleSystemName = ''
  m_laserBaseLightFlareParticleSystemName = ''
  m_laserBaseMediumFlareParticleSystemName = ''
  m_laserBaseIntenseFlareParticleSystemName = ''
  m_fireBoneName = ''
  m_particleBeamLaserName = ''
  m_groundHitFX: FXList | null = null
  m_beamLaunchFX: FXList | null = null
  m_swathOfDeathDistance = 0
  m_swathOfDeathAmplitude = 0
  m_totalScorchMarks = 0
  m_scorchMarkScalar = 1
  m_totalDamagePulses = 0
  m_damagePerSecond = 0
  m_damageType: DamageType = DamageType.DAMAGE_LASER
  m_deathType: DeathType = DeathType.DEATH_LASERED
  m_damageRadiusScalar = 1
  m_revealRange = 0
  m_specialPowerTemplate: SpecialPowerTemplate | null = null
  m_powerupSoundName = ''
  m_unpackToReadySoundName = ''
  m_firingToIdleSoundName = ''
  m_annihilationSoundName = ''
  m_damagePulseRemnantObjectName = ''
  m_manualDrivingSpeed = 0
  m_manualFastDrivingSpeed = 0
  m_doubleClickToFastDriveDelay = 500

  static override buildFieldParse(p: MultiIniFieldParse): void {
    ModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Handles the building's states and the firing of the particle uplink cannon. */
export class ParticleUplinkCannonUpdate extends SpecialPowerUpdateModule {
  m_specialPowerModule: SpecialPowerModuleInterface | null = null
  m_powerupSound = new AudioEventRTS()
  m_unpackToReadySound = new AudioEventRTS()
  m_firingToIdleSound = new AudioEventRTS()
  m_annihilationSound = new AudioEventRTS()
  m_outerNodeOrientations: Matrix3D[] = Array.from({ length: MAX_OUTER_NODES }, () => new Matrix3D(true))
  m_outerNodePositions: Coord3D[] = Array.from({ length: MAX_OUTER_NODES }, () => new Coord3D())
  m_connectorNodePosition = new Coord3D()
  m_laserOriginPosition = new Coord3D()
  m_initialTargetPosition = new Coord3D()
  m_currentTargetPosition = new Coord3D()
  m_overrideTargetDestination = new Coord3D()
  m_status: PUCStatus = STATUS_IDLE
  m_laserStatus: LaserStatus = LASERSTATUS_NONE
  m_frames = 0
  m_outerSystemIDs = new Int32Array(MAX_OUTER_NODES).fill(INVALID_PARTICLE_SYSTEM_ID)
  m_laserBeamIDs = new Int32Array(MAX_OUTER_NODES).fill(INVALID_DRAWABLE_ID)
  m_groundToOrbitBeamID: DrawableID = INVALID_DRAWABLE_ID
  m_orbitToTargetBeamID: DrawableID = INVALID_DRAWABLE_ID
  /**
   * How wide the beam is, as in GeneralsX. Electronic Arts' code asks the drawable's LaserUpdate, which the client brings up to date before each frame of the logic.
   * This gives the same numbers, whenever the client draws.
   */
  m_orbitToTargetLaserRadius = new LaserRadiusUpdate()
  m_connectorSystemID: ParticleSystemID = INVALID_PARTICLE_SYSTEM_ID
  m_laserBaseSystemID: ParticleSystemID = INVALID_PARTICLE_SYSTEM_ID
  m_scorchMarksMade = 0
  m_nextScorchMarkFrame = 0
  m_nextLaunchFXFrame = 0
  m_damagePulsesMade = 0
  m_nextDamagePulseFrame = 0
  m_startAttackFrame = 0
  m_startDecayFrame = 0
  m_lastDrivingClickFrame = 0
  m_2ndLastDrivingClickFrame = 0
  m_nextDestWaypointID = 0
  m_upBonesCached = false
  m_defaultInfoCached = false
  m_invalidSettings = false
  m_manualTargetMode = false
  m_scriptedWaypointMode = false
  m_clientShroudedLastFrame = false

  killEverything(): void {
    this.removeAllEffects()

    // This laser is independent from the other effects and needs to be specially handled.
    if (this.m_orbitToTargetBeamID) {
      const beam = G.TheGameClient!.findDrawableByID(this.m_orbitToTargetBeamID)
      if (beam) G.TheGameClient!.destroyDrawable(beam)
      this.m_orbitToTargetBeamID = INVALID_DRAWABLE_ID
    }

    G.TheAudio!.removeAudioEvent(this.m_powerupSound.getPlayingHandle())
    G.TheAudio!.removeAudioEvent(this.m_unpackToReadySound.getPlayingHandle())
    G.TheAudio!.removeAudioEvent(this.m_firingToIdleSound.getPlayingHandle())
    G.TheAudio!.removeAudioEvent(this.m_annihilationSound.getPlayingHandle())
  }

  override destroy(): void {
    this.killEverything()
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new ParticleUplinkCannonUpdate(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getParticleUplinkCannonUpdateModuleData(): ParticleUplinkCannonUpdateModuleData {
    return this.getModuleData() as ParticleUplinkCannonUpdateModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new ParticleUplinkCannonUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, ParticleUplinkCannonUpdateModuleData.buildFieldParse)
    return data
  }

  override isSpecialAbility(): boolean { return false }
  override isActive(): boolean { return this.m_status !== STATUS_IDLE }
  override getSpecialPowerUpdateInterface(): SpecialPowerUpdateInterface | null { return this }
  override getCommandOption(): CommandOption { return 0 as CommandOption }
  override getExtraRequiredScience(): ScienceType { return ScienceType.SCIENCE_INVALID }
  override doesSpecialPowerHaveOverridableDestination(): boolean { return true }
  /** Disabled conditions to process (termination conditions!) */
  override getDisabledTypesToProcess(): DisabledMaskType { return DISABLED_TYPES_TO_PROCESS }

  /** Validate that we have the necessary data from the ini file. */
  override onObjectCreated(): void {
    const data = this.getParticleUplinkCannonUpdateModuleData()
    const obj = this.getObject()!

    if (!data.m_specialPowerTemplate) {
      this.m_invalidSettings = true
      return
    }

    this.m_specialPowerModule = obj.getSpecialPowerModule(data.m_specialPowerTemplate)
    this.m_connectorNodePosition.set(obj.getPosition()!)
    this.m_laserOriginPosition.set(obj.getPosition()!)

    // Create instances of the sounds required.
    this.m_powerupSound.setEventName(data.m_powerupSoundName)
    this.m_unpackToReadySound.setEventName(data.m_unpackToReadySoundName)
    this.m_firingToIdleSound.setEventName(data.m_firingToIdleSoundName)
    this.m_annihilationSound.setEventName(data.m_annihilationSoundName)
    G.TheAudio!.getInfoForAudioEvent(this.m_powerupSound)
    G.TheAudio!.getInfoForAudioEvent(this.m_unpackToReadySound)
    G.TheAudio!.getInfoForAudioEvent(this.m_firingToIdleSound)
    G.TheAudio!.getInfoForAudioEvent(this.m_annihilationSound)
  }

  override initiateIntentToDoSpecialPower(specialPowerTemplate: SpecialPowerTemplate | null, targetObj: Object | null, targetPos: Coord3D | null, way: Waypoint | null, commandOptions: number): boolean {
    const data = this.getParticleUplinkCannonUpdateModuleData()

    // Check to make sure our modules are connected.
    if (this.m_specialPowerModule!.getSpecialPowerTemplate() !== specialPowerTemplate) return false

    if (!(commandOptions & CommandOption.COMMAND_FIRED_BY_SCRIPT)) {
      // All human players have manual control and must "drive" the beam around!
      this.m_startAttackFrame = G.TheGameLogic!.getFrame()
      this.m_laserStatus = LASERSTATUS_NONE
      this.m_manualTargetMode = true
      this.m_initialTargetPosition.set(targetPos!)
      this.m_overrideTargetDestination.set(targetPos!)
      this.m_currentTargetPosition.set(targetPos!)
    } else if (way) {
      // Script fired with a specific waypoint path, so set things up to follow the waypoint!
      const now = G.TheGameLogic!.getFrame()

      const pos = way.getLocation()!
      this.m_startAttackFrame = Math.max(now, 1)
      this.m_scriptedWaypointMode = true
      this.m_laserStatus = LASERSTATUS_NONE
      this.setLogicalStatus(STATUS_READY_TO_FIRE)
      this.m_specialPowerModule!.setReadyFrame(now)
      this.m_initialTargetPosition.set(pos)
      this.m_currentTargetPosition.set(pos)

      this.m_nextDestWaypointID = way.getID()
      const linkCount = way.getNumLinks()
      const which = GameLogicRandomValue(0, linkCount - 1)
      const next = way.getLink(which)
      if (next) {
        this.m_nextDestWaypointID = next.getID()
        this.m_overrideTargetDestination.set(next.getLocation()!)
      }
    } else {
      // All computer controlled players have automatic control -- the "S" curve.
      const now = G.TheGameLogic!.getFrame()

      const pos = new Coord3D()
      if (targetPos) pos.set(targetPos)
      else if (targetObj) pos.set(targetObj.getPosition()!)
      this.m_initialTargetPosition.set(pos)
      this.m_startAttackFrame = Math.max(now, 1)
      this.m_laserStatus = LASERSTATUS_NONE
      this.setLogicalStatus(STATUS_READY_TO_FIRE)
      this.m_specialPowerModule!.setReadyFrame(now)
    }
    this.m_startDecayFrame = (this.m_startAttackFrame + data.m_totalFiringFrames) >>> 0

    const spmInterface = this.getObject()!.getSpecialPowerModule(specialPowerTemplate)
    if (spmInterface) spmInterface.markSpecialPowerTriggered(this.m_initialTargetPosition)
    return true
  }

  override isPowerCurrentlyInUse(_command?: CommandButton | null): boolean {
    return this.m_startAttackFrame !== 0 && this.m_startAttackFrame <= G.TheGameLogic!.getFrame()
  }

  override setSpecialPowerOverridableDestination(loc: Coord3D | null): void {
    if (!this.getObject()!.isDisabled()) {
      this.m_overrideTargetDestination.set(loc!)
      this.m_manualTargetMode = true
      this.m_2ndLastDrivingClickFrame = this.m_lastDrivingClickFrame
      this.m_lastDrivingClickFrame = G.TheGameLogic!.getFrame()
    }
  }

  override update(): UpdateSleepTime {
    if (this.m_invalidSettings) return UpdateSleepTime.UPDATE_SLEEP_NONE

    const data = this.getParticleUplinkCannonUpdateModuleData()

    const me = this.getObject()!

    // must test SOLD *before* the others.
    if (me.testStatus(ObjectStatusTypes.OBJECT_STATUS_SOLD)) {
      if (this.m_status !== STATUS_IDLE) {
        this.setLogicalStatus(STATUS_IDLE)
        this.killEverything()
      }
      return UpdateSleepTime.UPDATE_SLEEP_NONE
    }

    if (me.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) return UpdateSleepTime.UPDATE_SLEEP_NONE

    if (me.isEffectivelyDead()) return UpdateSleepTime.UPDATE_SLEEP_NONE

    // Check to see what our status is -- there are a couple:
    // 1) Idle while waiting to get near the time when we should be preparing to be ready.
    // 2) If superweapon delay is nuked (cheat) then we need to make the building ready now.
    const now = G.TheGameLogic!.getFrame()
    const readyToFireFrame = this.m_specialPowerModule!.isReady() ? now : this.m_specialPowerModule!.getReadyFrame()
    const almostReadyFrame = (readyToFireFrame - data.m_readyDelayFrames) >>> 0
    const raiseAntennaFrame = (almostReadyFrame - data.m_raiseAntennaFrames) >>> 0
    const beginChargeFrame = (raiseAntennaFrame - data.m_beginChargeFrames) >>> 0

    if (this.m_startAttackFrame !== 0 && this.m_startAttackFrame <= now) {
      if (this.m_startDecayFrame > now) {
        if (me.isDisabledByType(DISABLED_UNDERPOWERED) || me.isDisabledByType(DISABLED_EMP) || me.isDisabledByType(DISABLED_SUBDUED) || me.isDisabledByType(DISABLED_HACKED)) {
          // We must end the special power early! ABORT! ABORT!
          this.m_startDecayFrame = now
        }
      }
      const endDecayFrame = (this.m_startDecayFrame + data.m_widthGrowFrames) >>> 0
      const orbitalBirthFrame = (this.m_startAttackFrame + data.m_beamTravelFrames) >>> 0
      const orbitalDecayStart = (this.m_startDecayFrame + data.m_beamTravelFrames) >>> 0
      const orbitalDeathFrame = (orbitalDecayStart + data.m_widthGrowFrames) >>> 0
      switch (this.m_laserStatus) {
        case LASERSTATUS_NONE:
          // Means we are eligible to fire!
          if (orbitalBirthFrame <= now) {
            this.createOrbitToTargetLaser(data.m_widthGrowFrames)
            this.m_laserStatus = LASERSTATUS_BORN
            this.m_scorchMarksMade = 0
            this.m_nextScorchMarkFrame = now
            this.m_damagePulsesMade = 0
            this.m_nextDamagePulseFrame = now
          }
          break
        case LASERSTATUS_BORN: {
          const beam = G.TheGameClient!.findDrawableByID(this.m_orbitToTargetBeamID)
          if (beam) {
            if (orbitalDecayStart <= now) {
              const update = beam.findClientUpdateModule(nameKeyClientUpdate.key()) as LaserUpdate | null
              if (update) update.setDecayFrames(data.m_widthGrowFrames)
              this.m_orbitToTargetLaserRadius.setDecayFrames(data.m_widthGrowFrames)
              this.m_laserStatus = LASERSTATUS_DECAYING
            }
          }
          break
        }
        case LASERSTATUS_DECAYING: {
          const beam = G.TheGameClient!.findDrawableByID(this.m_orbitToTargetBeamID)
          if (beam) {
            G.TheAudio!.removeAudioEvent(this.m_annihilationSound.getPlayingHandle())
            if (orbitalDeathFrame <= now) {
              G.TheGameClient!.destroyDrawable(beam)
              this.m_orbitToTargetBeamID = INVALID_DRAWABLE_ID
              this.m_laserStatus = LASERSTATUS_DEAD
              this.m_startAttackFrame = 0
              this.setLogicalStatus(STATUS_IDLE)
            }
          }
          break
        }
        case LASERSTATUS_DEAD:
          // Nothing... this is just a wait state.
          break
      }

      const beam = G.TheGameClient!.findDrawableByID(this.m_orbitToTargetBeamID)
      if (beam && orbitalBirthFrame <= now && now <= orbitalDeathFrame) {
        const current = this.m_currentTargetPosition

        if (!this.m_manualTargetMode && !this.m_scriptedWaypointMode) {
          // Calculate the position of the beam because it swaths -- a nice S curve centering at the target location!

          // First determine the factor of time completed (ranges between 0.0 and 1.0)
          const factor = fround(fround((now - orbitalBirthFrame) >>> 0) / fround((orbitalDeathFrame - orbitalBirthFrame) >>> 0))

          // We're generating a swath that travels the points between sin( -1PI ) and sin( 1PI )
          const radians = fround(fround(factor * TWO_PI) - PI)
          const cxDistance = fround(fround(factor * data.m_swathOfDeathDistance) - fround(data.m_swathOfDeathDistance * 0.5)) // cx is cartesian x

          // Now calculate the amplitude value.
          const height = WWMath.Sin(radians)
          const cxHeight = fround(height * data.m_swathOfDeathAmplitude)

          const buildingToInitialTargetVector = scratch.buildingToInitialTargetVector
          buildingToInitialTargetVector.set(this.m_initialTargetPosition)
          buildingToInitialTargetVector.sub(me.getPosition()!)
          let targetDistance = buildingToInitialTargetVector.length()

          // Calculate the point position assuming the target position is on the x axis relative to the building.
          current.x = fround(cxDistance + targetDistance)
          current.y = cxHeight
          current.z = 0
          targetDistance = current.length()

          // Now that we have our cartesian offset relative to the target coordinate, we need to rotate that offset
          // so it's aligned to along the building -> target vector.
          const buildingToTargetVector = scratch.buildingToTargetVector
          buildingToTargetVector.Set(fround(this.m_initialTargetPosition.x - me.getPosition()!.x), fround(this.m_initialTargetPosition.y - me.getPosition()!.y))
          buildingToTargetVector.Normalize()
          const cartesianTargetVector = scratch.cartesianTargetVector
          cartesianTargetVector.Set(current.x, current.y)
          cartesianTargetVector.Normalize()

          let dotProduct = Vector2.Dot_Product(buildingToTargetVector, cartesianTargetVector)
          dotProduct = Math.min(ALMOST_1, Math.max(-ALMOST_1, dotProduct)) // Account for numerical errors.
          let angle = ACos(dotProduct)

          if (buildingToTargetVector.Y >= 0) angle = -angle

          const mtx = scratch.mtx
          mtx.Set_Vector3(X_AXIS)
          mtx.Scale(targetDistance)
          mtx.Rotate_Z(-angle)

          const v = mtx.Get_X_Vector(scratch.v)

          current.x = fround(me.getPosition()!.x + v.X)
          current.y = fround(me.getPosition()!.y + v.Y)
        } else {
          let speed = data.m_manualDrivingSpeed
          if (this.m_scriptedWaypointMode || (this.m_lastDrivingClickFrame - this.m_2ndLastDrivingClickFrame) >>> 0 < data.m_doubleClickToFastDriveDelay) {
            // Because we double clicked, use the faster driving speed.
            speed = data.m_manualFastDrivingSpeed
          }

          // Convert speed to speed per frame.
          speed = fround(speed / LOGICFRAMES_PER_SECOND)

          // Calculate the distance from our current position to our target dest.
          const vector = scratch.vector.set(this.m_overrideTargetDestination)
          vector.sub(current)
          const distance = vector.length()
          if (distance < speed) {
            // Don't allow the speed to overshoot the target point if close.
            speed = distance

            // If we're in scripted waypoint mode, go to the next waypoint!
            if (this.m_scriptedWaypointMode) {
              let way = G.TheTerrainLogic!.getWaypointByID(this.m_nextDestWaypointID)
              if (way) {
                // Advance to the next waypoint.
                const linkCount = way.getNumLinks()
                const which = GameLogicRandomValue(0, linkCount - 1)
                way = way.getLink(which)
                if (way) {
                  this.m_nextDestWaypointID = way.getID()
                  this.m_overrideTargetDestination.set(way.getLocation()!)
                } else {
                  // The original stops here with a crash, at the end of each path.
                  this.m_nextDestWaypointID = WaypointID.INVALID_WAYPOINT_ID
                }
              }
            }
          }

          // Unitize the vector then apply the distance we will move.
          vector.normalize()
          vector.scale(speed)

          // Move the current target position in the desired direction and speed.
          current.x = fround(current.x + vector.x)
          current.y = fround(current.y + vector.y)
        }

        // Regardless of which method we used to set the target position, make sure the z position is at the terrain.
        current.z = G.TheTerrainLogic!.getGroundHeight(current.x, current.y)

        const orbitPosition = scratch.orbitPosition
        orbitPosition.set(current)
        orbitPosition.z = fround(orbitPosition.z + beamHeight())

        let scorchRadius = 0
        let damageRadius = 0

        // Reset the laser position
        const update = beam.findClientUpdateModule(nameKeyClientUpdate.key()) as LaserUpdate | null
        if (update) {
          update.initLaser(null, null, orbitPosition, current, '')
          keepSoundLow(beam, current)
          this.m_orbitToTargetLaserRadius.updateRadius()
          const currentLaserRadius = fround(update.getTemplateLaserRadius() * this.m_orbitToTargetLaserRadius.getWidthScale())
          scorchRadius = fround(currentLaserRadius * data.m_scorchMarkScalar)
          damageRadius = fround(currentLaserRadius * data.m_damageRadiusScalar)
        }

        // Create scorch marks periodically
        if (this.m_nextScorchMarkFrame <= now) {
          this.m_scorchMarksMade++

          // Create the scorch mark now!
          const scorchID = GameClientRandomValue(Scorches.SCORCH_1, Scorches.SCORCH_4) as Scorches // Yes, this is just client fluff!
          G.TheGameClient!.addScorch(current, scorchRadius, scorchID)

          // Calculate next scorch mark frame.
          const nextFactor = fround(fround(this.m_scorchMarksMade) / fround(data.m_totalScorchMarks))
          this.m_nextScorchMarkFrame = fround(fround(orbitalBirthFrame) + fround(nextFactor * fround((orbitalDeathFrame - orbitalBirthFrame) >>> 0))) >>> 0

          // Generate iteration of fxlist for beam hitting ground.
          if (data.m_groundHitFX) FXList.doFXPos(data.m_groundHitFX, current, null)

          // Also reveal vision because the owning player has full rights to watch the carnage he created!
          G.ThePartitionManager!.doShroudReveal(current.x, current.y, data.m_revealRange, me.getControllingPlayer()!.getPlayerMask())
          G.ThePartitionManager!.undoShroudReveal(current.x, current.y, data.m_revealRange, me.getControllingPlayer()!.getPlayerMask())
        }

        // Handle damage pulses
        if (this.m_nextDamagePulseFrame <= now) {
          this.m_damagePulsesMade++

          const damageInfo = new DamageInfo()

          // Whole seconds: both are integers. (GeneralsX divides floats.)
          const totalFiringSeconds = fround(Math.trunc(data.m_totalFiringFrames / LOGICFRAMES_PER_SECOND))
          const damagePerPulse = fround(fround(totalFiringSeconds * data.m_damagePerSecond) / fround(data.m_totalDamagePulses))

          damageInfo.in.m_amount = damagePerPulse
          damageInfo.in.m_sourceID = me.getID()
          damageInfo.in.m_damageType = data.m_damageType
          damageInfo.in.m_deathType = data.m_deathType

          const iter = G.ThePartitionManager!.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(
            current, damageRadius, DistanceCalculationType.FROM_CENTER_2D, filters)!
          for (let obj = iter.first(); obj; obj = iter.next()) {
            const body = obj.getBodyModule()
            if (body && !(Pro.truce !== 0 && isHarmForbidden(obj, damageInfo))) body.attemptDamage(damageInfo)
          }

          if (data.m_damagePulseRemnantObjectName !== '') {
            // Create a remnant damaging object that will fade over time to represent the burning trail.
            const thing = G.TheThingFactory!.findTemplate(data.m_damagePulseRemnantObjectName)
            if (thing) {
              // Fire and forget
              const remnant = G.TheThingFactory!.newObject(thing, me.getTeam())
              if (remnant) remnant.setPosition(current)
            }
          }

          // Calculate next damage pulse frame.
          const nextFactor = fround(fround(this.m_damagePulsesMade) / fround(data.m_totalDamagePulses))
          this.m_nextDamagePulseFrame = fround(fround(orbitalBirthFrame) + fround(nextFactor * fround((orbitalDeathFrame - orbitalBirthFrame) >>> 0))) >>> 0

          iter.destroy()
        }
      }

      if (endDecayFrame <= now) this.setLogicalStatus(STATUS_PACKING)
      else if (this.m_startDecayFrame <= now) this.setLogicalStatus(STATUS_POSTFIRE)
      else this.setLogicalStatus(STATUS_FIRING)
    } else if (readyToFireFrame <= now) {
      this.setLogicalStatus(STATUS_READY_TO_FIRE)
    } else if (almostReadyFrame <= now) {
      this.setLogicalStatus(STATUS_ALMOST_READY)
    } else if (raiseAntennaFrame <= now) {
      this.setLogicalStatus(STATUS_PREPARING)
    } else if (beginChargeFrame <= now) {
      this.setLogicalStatus(STATUS_CHARGING)
    } else if (this.m_status === STATUS_ALMOST_READY) {
    } else if (this.m_status === STATUS_READY_TO_FIRE) {
      // The particle cannon timer has been reset (sabotaged?)
      // If so, when ready, pack it up again.
      if (!RTS.GENERALS) this.setLogicalStatus(STATUS_PACKING)
    }

    if (this.m_status === STATUS_FIRING) {
      if (this.m_nextLaunchFXFrame <= now) {
        // Generate iteration of fxlist for beam launching
        if (data.m_beamLaunchFX) FXList.doFXPos(data.m_beamLaunchFX, this.m_laserOriginPosition, null)
        this.m_nextLaunchFXFrame = (now + data.m_framesBetweenLaunchFXRefresh) >>> 0
      }
    }

    // Handle shrouded status changes for the client player.
    const localPlayer = G.ThePlayerList!.getLocalPlayer()
    if (localPlayer) {
      const shrouded = me.getShroudedStatus(localPlayer.getPlayerIndex()) !== ObjectShroudStatus.OBJECTSHROUD_CLEAR
      if (shrouded) {
        // We can't see it so any client effects that have been added logically needs to be removed!
        this.removeAllEffects()
      } else {
        // We can see it -- we only want to do anything if we just started seeing it, which means
        // we want to add client effects again.
        const revealThisFrame = this.m_clientShroudedLastFrame !== shrouded
        if (revealThisFrame) {
          // Only if we reveal this frame, will we add client effects. The logic can take it from
          // here on... unless of course we lose sight again.
          this.setClientStatus(this.m_status, revealThisFrame)
        }
      }
      this.m_clientShroudedLastFrame = shrouded
    }

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  createOuterNodeParticleSystems(intensity: IntensityTypes): void {
    const data = this.getParticleUplinkCannonUpdateModuleData()
    let str = ''
    switch (intensity) {
      case IT_LIGHT:
        str = data.m_outerNodesLightFlareParticleSystemName
        break
      case IT_MEDIUM:
        str = data.m_outerNodesMediumFlareParticleSystemName
        break
      case IT_INTENSE:
        str = data.m_outerNodesIntenseFlareParticleSystemName
        break
      case IT_FINISH:
        break
    }

    if (str !== '') {
      const tmp = G.TheParticleSystemManager!.findTemplate(str)
      if (tmp) {
        for (let i = 0; i < data.m_outerEffectNumBones; i++) {
          const system = G.TheParticleSystemManager!.createParticleSystem(tmp)
          if (system) {
            this.m_outerSystemIDs[i] = system.getSystemID()
            system.setPosition(this.m_outerNodePositions[i]!)
            system.setLocalTransform(this.m_outerNodeOrientations[i]!)
          }
        }
      }
    }
  }

  createConnectorLasers(intensity: IntensityTypes): void {
    // Cache bone positions for the laser when it is ready to fire
    if (!this.m_upBonesCached) {
      this.calculateUpBonePositions()
      this.m_upBonesCached = true
    }

    const data = this.getParticleUplinkCannonUpdateModuleData()
    let str = ''
    switch (intensity) {
      case IT_LIGHT:
        break
      case IT_MEDIUM:
        str = data.m_connectorMediumLaserNameName
        break
      case IT_INTENSE:
        str = data.m_connectorIntenseLaserNameName
        break
      case IT_FINISH:
        break
    }

    if (str !== '') {
      const thingTemplate = G.TheThingFactory!.findTemplate(str)
      if (thingTemplate) {
        for (let i = 0; i < data.m_outerEffectNumBones; i++) {
          const beam = G.TheThingFactory!.newDrawable(thingTemplate)
          if (beam) {
            this.m_laserBeamIDs[i] = beam.getID()

            const update = beam.findClientUpdateModule(nameKeyClientUpdate.key()) as LaserUpdate | null
            if (update) update.initLaser(null, null, this.m_outerNodePositions[i]!, this.m_connectorNodePosition, '')
          }
        }
      }
    }
  }

  createConnectorFlare(intensity: IntensityTypes): void {
    const data = this.getParticleUplinkCannonUpdateModuleData()
    let str = ''
    switch (intensity) {
      case IT_LIGHT:
        break
      case IT_MEDIUM:
        str = data.m_connectorMediumFlareParticleSystemName
        break
      case IT_INTENSE:
        str = data.m_connectorIntenseFlareParticleSystemName
        break
      case IT_FINISH:
        break
    }

    if (str !== '') {
      const tmp = G.TheParticleSystemManager!.findTemplate(str)
      if (tmp) {
        const system = G.TheParticleSystemManager!.createParticleSystem(tmp)
        if (system) {
          this.m_connectorSystemID = system.getSystemID()
          system.setPosition(this.m_connectorNodePosition)
        }
      }
    }
  }

  createLaserBaseFlare(intensity: IntensityTypes): void {
    const data = this.getParticleUplinkCannonUpdateModuleData()
    let str = ''
    switch (intensity) {
      case IT_LIGHT:
        str = data.m_laserBaseLightFlareParticleSystemName
        break
      case IT_MEDIUM:
        str = data.m_laserBaseMediumFlareParticleSystemName
        break
      case IT_INTENSE:
        str = data.m_laserBaseIntenseFlareParticleSystemName
        break
      case IT_FINISH:
        break
    }

    if (str !== '') {
      const tmp = G.TheParticleSystemManager!.findTemplate(str)
      if (tmp) {
        const system = G.TheParticleSystemManager!.createParticleSystem(tmp)
        if (system) {
          this.m_laserBaseSystemID = system.getSystemID()
          system.setPosition(this.m_laserOriginPosition)
        }
      }
    }
  }

  createGroundToOrbitLaser(growthFrames: number): void {
    const data = this.getParticleUplinkCannonUpdateModuleData()

    // Never true: setClientStatus has just removed this beam. (The original clears the ID of the other one.)
    const oldBeam = G.TheGameClient!.findDrawableByID(this.m_groundToOrbitBeamID)
    if (oldBeam) {
      G.TheGameClient!.destroyDrawable(oldBeam)
      this.m_orbitToTargetBeamID = INVALID_DRAWABLE_ID
    }

    if (data.m_particleBeamLaserName !== '') {
      const thingTemplate = G.TheThingFactory!.findTemplate(data.m_particleBeamLaserName)
      if (thingTemplate) {
        const beam = G.TheThingFactory!.newDrawable(thingTemplate)
        if (beam) {
          this.m_groundToOrbitBeamID = beam.getID()

          const update = beam.findClientUpdateModule(nameKeyClientUpdate.key()) as LaserUpdate | null
          if (update) {
            const orbitPosition = this.m_laserOriginPosition.clone()
            orbitPosition.z = fround(orbitPosition.z + beamHeight())
            update.initLaser(null, null, this.m_laserOriginPosition, orbitPosition, '', growthFrames)
          }
        }
      }
    }
  }

  createOrbitToTargetLaser(growthFrames: number): void {
    const data = this.getParticleUplinkCannonUpdateModuleData()

    const oldBeam = G.TheGameClient!.findDrawableByID(this.m_orbitToTargetBeamID)
    if (oldBeam) {
      G.TheAudio!.removeAudioEvent(this.m_annihilationSound.getPlayingHandle())
      G.TheGameClient!.destroyDrawable(oldBeam)
      this.m_orbitToTargetBeamID = INVALID_DRAWABLE_ID
    }

    if (data.m_particleBeamLaserName !== '') {
      const thingTemplate = G.TheThingFactory!.findTemplate(data.m_particleBeamLaserName)
      if (thingTemplate) {
        const beam = G.TheThingFactory!.newDrawable(thingTemplate)
        if (beam) {
          this.m_orbitToTargetBeamID = beam.getID()
          const update = beam.findClientUpdateModule(nameKeyClientUpdate.key()) as LaserUpdate | null
          if (update) {
            const orbitPosition = this.m_initialTargetPosition.clone()
            orbitPosition.z = fround(orbitPosition.z + beamHeight())
            update.initLaser(null, null, orbitPosition, this.m_initialTargetPosition, '', growthFrames)
            keepSoundLow(beam, this.m_initialTargetPosition)
          }
        }
      }
      if (this.m_annihilationSound.getEventName() !== '') {
        this.m_annihilationSound.setDrawableID(this.m_orbitToTargetBeamID)
        this.m_annihilationSound.setPlayingHandle(G.TheAudio!.addAudioEvent(this.m_annihilationSound))
      }
    }

    this.m_orbitToTargetLaserRadius = new LaserRadiusUpdate()
    this.m_orbitToTargetLaserRadius.initRadius(growthFrames)
  }

  removeAllEffects(): void {
    const data = this.getParticleUplinkCannonUpdateModuleData()
    for (let i = 0; i < data.m_outerEffectNumBones; i++) {
      if (this.m_outerSystemIDs[i]) {
        G.TheParticleSystemManager!.destroyParticleSystemByID(this.m_outerSystemIDs[i]!)
        this.m_outerSystemIDs[i] = INVALID_PARTICLE_SYSTEM_ID
      }
      const beam = G.TheGameClient!.findDrawableByID(this.m_laserBeamIDs[i]!)
      if (beam) {
        G.TheGameClient!.destroyDrawable(beam)
        this.m_laserBeamIDs[i] = INVALID_DRAWABLE_ID
      }
    }
    if (this.m_connectorSystemID) {
      G.TheParticleSystemManager!.destroyParticleSystemByID(this.m_connectorSystemID)
      this.m_connectorSystemID = INVALID_PARTICLE_SYSTEM_ID
    }
    if (this.m_laserBaseSystemID) {
      G.TheParticleSystemManager!.destroyParticleSystemByID(this.m_laserBaseSystemID)
      this.m_laserBaseSystemID = INVALID_PARTICLE_SYSTEM_ID
    }
    const beam = G.TheGameClient!.findDrawableByID(this.m_groundToOrbitBeamID)
    if (beam) {
      G.TheGameClient!.destroyDrawable(beam)
      this.m_groundToOrbitBeamID = INVALID_DRAWABLE_ID
    }
  }

  calculateDefaultInformation(): boolean {
    const data = this.getParticleUplinkCannonUpdateModuleData()
    const obj = this.getObject()!

    // Get the local bone positions for each of the outer nodes.
    const bonePositions = Array.from({ length: MAX_OUTER_NODES }, () => new Coord3D())
    const boneMatrices = Array.from({ length: MAX_OUTER_NODES }, () => new Matrix3D())
    const numBones = obj.getMultiLogicalBonePosition(data.m_outerEffectBaseBoneName, data.m_outerEffectNumBones, bonePositions, boneMatrices, false)

    if (numBones !== data.m_outerEffectNumBones) {
      this.m_invalidSettings = true
      return false
    }

    for (let i = 0; i < data.m_outerEffectNumBones; i++) {
      this.m_laserBeamIDs[i] = INVALID_DRAWABLE_ID
      this.m_outerSystemIDs[i] = INVALID_PARTICLE_SYSTEM_ID

      // Convert the local bone position into world space.
      obj.convertBonePosToWorldPos(bonePositions[i]!, boneMatrices[i]!, this.m_outerNodePositions[i]!, this.m_outerNodeOrientations[i]!)
    }

    return true
  }

  calculateUpBonePositions(): boolean {
    const data = this.getParticleUplinkCannonUpdateModuleData()
    const obj = this.getObject()!
    // Due to instant special weapons (or scripting)... it's possible to be in many states that are ready to fire (or firing)
    const draw = obj.getDrawable()
    const mtx = new Matrix3D()
    const pos = new Coord3D()
    if (draw) {
      if (data.m_connectorBoneName !== '' && draw.getCurrentClientBonePositions(data.m_connectorBoneName, 0, [pos], [mtx], 1)) {
        obj.convertBonePosToWorldPos(pos, mtx, this.m_connectorNodePosition, mtx)
      }
      // The original asks for the name of the connector's bone here too.
      if (data.m_connectorBoneName !== '' && draw.getCurrentClientBonePositions(data.m_fireBoneName, 0, [pos], [mtx], 1)) {
        obj.convertBonePosToWorldPos(pos, mtx, this.m_laserOriginPosition, mtx)
      }
    }
    return true
  }

  setLogicalStatus(newStatus: PUCStatus): void {
    const obj = this.getObject()!

    if (this.m_status === newStatus) return

    // Handle entering new status
    switch (newStatus) {
      case STATUS_IDLE:
        // Set unpacked animation
        obj.clearModelConditionFlags(PACKING_UNPACKING_OR_DEPLOYED)
        G.TheAudio!.removeAudioEvent(this.m_powerupSound.getPlayingHandle())
        G.TheAudio!.removeAudioEvent(this.m_unpackToReadySound.getPlayingHandle())
        G.TheAudio!.removeAudioEvent(this.m_firingToIdleSound.getPlayingHandle())
        G.TheAudio!.removeAudioEvent(this.m_annihilationSound.getPlayingHandle())
        break
      case STATUS_CHARGING:
        this.m_laserStatus = LASERSTATUS_NONE
        this.m_powerupSound.setObjectID(obj.getID())
        this.m_powerupSound.setPlayingHandle(G.TheAudio!.addAudioEvent(this.m_powerupSound))
        G.TheAudio!.removeAudioEvent(this.m_unpackToReadySound.getPlayingHandle())
        G.TheAudio!.removeAudioEvent(this.m_firingToIdleSound.getPlayingHandle())
        G.TheAudio!.removeAudioEvent(this.m_annihilationSound.getPlayingHandle())
        break
      case STATUS_PREPARING:
        // Set unpacking animation
        obj.clearAndSetModelConditionFlags(PACKING_OR_DEPLOYED, UNPACKING)
        if (this.m_unpackToReadySound.getEventName() !== '') {
          this.m_unpackToReadySound.setObjectID(obj.getID())
          this.m_unpackToReadySound.setPlayingHandle(G.TheAudio!.addAudioEvent(this.m_unpackToReadySound))
        }
        G.TheAudio!.removeAudioEvent(this.m_firingToIdleSound.getPlayingHandle())
        G.TheAudio!.removeAudioEvent(this.m_annihilationSound.getPlayingHandle())

        this.m_laserStatus = LASERSTATUS_NONE
        break
      case STATUS_ALMOST_READY:
        // Set deployed animation
        obj.clearAndSetModelConditionFlags(PACKING_OR_UNPACKING, DEPLOYED)
        this.m_laserStatus = LASERSTATUS_NONE
        break
      case STATUS_READY_TO_FIRE:
        obj.clearAndSetModelConditionFlags(PACKING_OR_UNPACKING, DEPLOYED)
        G.TheAudio!.removeAudioEvent(this.m_powerupSound.getPlayingHandle())
        G.TheAudio!.removeAudioEvent(this.m_firingToIdleSound.getPlayingHandle())
        G.TheAudio!.removeAudioEvent(this.m_annihilationSound.getPlayingHandle())
        this.m_laserStatus = LASERSTATUS_NONE
        break
      case STATUS_PREFIRE:
        break
      case STATUS_FIRING:
        obj.clearAndSetModelConditionFlags(PACKING_OR_UNPACKING, DEPLOYED)
        if (this.m_firingToIdleSound.getEventName() !== '') {
          this.m_firingToIdleSound.setObjectID(obj.getID())
          this.m_firingToIdleSound.setPlayingHandle(G.TheAudio!.addAudioEvent(this.m_firingToIdleSound))
        }
        G.TheAudio!.removeAudioEvent(this.m_powerupSound.getPlayingHandle())
        G.TheAudio!.removeAudioEvent(this.m_unpackToReadySound.getPlayingHandle())
        G.TheAudio!.removeAudioEvent(this.m_annihilationSound.getPlayingHandle())
        this.m_nextLaunchFXFrame = 0
        break
      case STATUS_POSTFIRE:
        break
      case STATUS_PACKING:
        // Set packing animation
        obj.clearAndSetModelConditionFlags(UNPACKING_OR_DEPLOYED, PACKING)
        break
    }

    // Set new status.
    this.m_status = newStatus

    this.setClientStatus(this.m_status, false)
  }

  setClientStatus(newStatus: PUCStatus, revealThisFrame: boolean): void {
    const data = this.getParticleUplinkCannonUpdateModuleData()

    // Caches bone positions for positioning the client beams.
    if (!this.m_defaultInfoCached) {
      if (!this.calculateDefaultInformation()) {
        this.m_invalidSettings = true
        return
      }
      this.m_defaultInfoCached = true
    }

    // This isn't the most efficient way to do this. Various effects can live in more than
    // one status state, but keeping track of them properly is error-prone and hard to read.
    // Therefore, the new philosophy is to delete EVERYTHING between status changes and
    // create the ones we want!
    this.removeAllEffects()

    // Handle entering new status
    switch (newStatus) {
      case STATUS_IDLE:
        break
      case STATUS_CHARGING:
        this.createOuterNodeParticleSystems(IT_LIGHT)
        break
      case STATUS_PREPARING:
        this.createOuterNodeParticleSystems(IT_MEDIUM)
        break
      case STATUS_ALMOST_READY:
        this.createOuterNodeParticleSystems(IT_MEDIUM)
        this.createConnectorLasers(IT_MEDIUM)
        this.createConnectorFlare(IT_MEDIUM)
        break
      case STATUS_READY_TO_FIRE:
        this.createOuterNodeParticleSystems(IT_MEDIUM)
        this.createConnectorLasers(IT_MEDIUM)
        this.createConnectorFlare(IT_MEDIUM)
        this.createLaserBaseFlare(IT_LIGHT)
        break
      case STATUS_PREFIRE:
        break
      case STATUS_FIRING:
        if (revealThisFrame) this.createGroundToOrbitLaser(0)
        else this.createGroundToOrbitLaser(data.m_widthGrowFrames)
        this.createOuterNodeParticleSystems(IT_INTENSE)
        this.createConnectorLasers(IT_INTENSE)
        this.createConnectorFlare(IT_INTENSE)
        this.createLaserBaseFlare(IT_INTENSE)
        break
      case STATUS_POSTFIRE: {
        this.createOuterNodeParticleSystems(IT_MEDIUM)
        this.createConnectorLasers(IT_MEDIUM)
        this.createConnectorFlare(IT_MEDIUM)
        this.createLaserBaseFlare(IT_MEDIUM)
        this.createGroundToOrbitLaser(0)
        const beam = G.TheGameClient!.findDrawableByID(this.m_groundToOrbitBeamID)
        if (beam) {
          const update = beam.findClientUpdateModule(nameKeyClientUpdate.key()) as LaserUpdate | null
          if (update) {
            if (revealThisFrame) update.setDecayFrames(0)
            else update.setDecayFrames(data.m_widthGrowFrames)
          }
        }
        break
      }
      case STATUS_PACKING:
        break
    }
  }

  override doesSpecialPowerHaveOverridableDestinationActive(): boolean {
    return this.m_status === STATUS_PREFIRE || this.m_status === STATUS_FIRING || this.m_status === STATUS_POSTFIRE
  }

  // These three call UpdateModule's functions and not those of the class between.
  override crc(xfer: Xfer): void {
    UpdateModule.prototype.crc.call(this, xfer)
  }

  override xfer(xfer: Xfer): void {
    const data = this.getParticleUplinkCannonUpdateModuleData()

    const currentVersion = RTS.GENERALS ? 2 : 3
    const version = ref(currentVersion)
    xfer.xferVersion(version, currentVersion)

    UpdateModule.prototype.xfer.call(this, xfer)

    xfer.xferUser_Ref(refTo(this, 'm_status'), XferType.Enum)
    xfer.xferUser_Ref(refTo(this, 'm_laserStatus'), XferType.Enum)
    xfer.xferUnsignedInt(refTo(this, 'm_frames'))

    // we do not need to tie up the special power module pointer, it is done on object creation

    xfer.xferUser(this.m_outerSystemIDs, this.m_outerSystemIDs.byteLength)
    xfer.xferUser(this.m_laserBeamIDs, this.m_laserBeamIDs.byteLength)
    xfer.xferDrawableID(refTo(this, 'm_groundToOrbitBeamID'))
    xfer.xferDrawableID(refTo(this, 'm_orbitToTargetBeamID'))
    xfer.xferUser_Ref(refTo(this, 'm_connectorSystemID'), XferType.Enum)
    xfer.xferUser_Ref(refTo(this, 'm_laserBaseSystemID'), XferType.Enum)

    const positions = Float32Array.from(this.m_outerNodePositions.flatMap(position => [position.x, position.y, position.z]))
    xfer.xferUser(positions, positions.byteLength)
    const orientations = Float32Array.from(this.m_outerNodeOrientations.flatMap(orientation => [...orientation.Row]))
    xfer.xferUser(orientations, orientations.byteLength)
    if (xfer.getXferMode() === XferMode.XFER_LOAD) {
      this.m_outerNodePositions.forEach((position, i) => position.set_Real_Real_Real(positions[3 * i]!, positions[3 * i + 1]!, positions[3 * i + 2]!))
      this.m_outerNodeOrientations.forEach((orientation, i) => orientation.Set_float12(orientations.subarray(12 * i, 12 * i + 12)))
    }

    xfer.xferCoord3D(this.m_connectorNodePosition)
    xfer.xferCoord3D(this.m_laserOriginPosition)
    xfer.xferCoord3D(this.m_overrideTargetDestination)
    xfer.xferBool(refTo(this, 'm_upBonesCached'))
    xfer.xferBool(refTo(this, 'm_defaultInfoCached'))
    xfer.xferBool(refTo(this, 'm_invalidSettings'))
    xfer.xferCoord3D(this.m_initialTargetPosition)
    xfer.xferCoord3D(this.m_currentTargetPosition)
    xfer.xferUnsignedInt(refTo(this, 'm_scorchMarksMade'))
    xfer.xferUnsignedInt(refTo(this, 'm_nextScorchMarkFrame'))
    xfer.xferUnsignedInt(refTo(this, 'm_nextLaunchFXFrame'))
    xfer.xferUnsignedInt(refTo(this, 'm_damagePulsesMade'))
    xfer.xferUnsignedInt(refTo(this, 'm_nextDamagePulseFrame'))
    xfer.xferUnsignedInt(refTo(this, 'm_startAttackFrame'))

    if (xfer.getXferMode() === XferMode.XFER_SAVE || version.value >= 2) {
      xfer.xferUnsignedInt(refTo(this, 'm_startDecayFrame'))
    } else {
      this.m_startDecayFrame = (this.m_startAttackFrame + data.m_totalFiringFrames) >>> 0
    }

    xfer.xferUnsignedInt(refTo(this, 'm_lastDrivingClickFrame'))
    xfer.xferUnsignedInt(refTo(this, 'm_2ndLastDrivingClickFrame'))

    if (version.value >= 3) {
      xfer.xferBool(refTo(this, 'm_manualTargetMode'))
      xfer.xferBool(refTo(this, 'm_scriptedWaypointMode'))
      xfer.xferUnsignedInt(refTo(this, 'm_nextDestWaypointID'))
    }
  }

  override loadPostProcess(): void {
    UpdateModule.prototype.loadPostProcess.call(this)

    // m_orbitToTargetLaserRadius is not saved. The drawable has the same numbers.
    const beam = G.TheGameClient!.findDrawableByID(this.m_orbitToTargetBeamID)
    if (beam) {
      const update = beam.findClientUpdateModule(nameKeyClientUpdate.key()) as LaserUpdate | null
      if (update) this.m_orbitToTargetLaserRadius.set(update.getLaserRadiusUpdate())
    }
  }
}
