// The rules in here are the fallback: people play those in rust/thing and rust/object. Change them there. The rest is the client, which everybody plays with: AGENTS.md beside this file.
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

// Translated to TypeScript and changed: Object.cpp, Object.h, and the table of WeaponSet.h that stands under DEFINE_WEAPONCONDITIONMAP.

import {
  AIGroup, AIUpdateInterface, AbleToAttackType, AllowPlayerRelationship, ArmorSetType, AttitudeType, AudioControl, AudioEventRTS, AudioPriority, AutoHealBehavior, BehaviorModule,
  BodyModuleInterface, COMMAND_OPTION_NEED_OBJECT_TARGET, CONSTRUCTION_COMPLETE, CanAttackResult, CommandButton, CommandOption, CommandSourceType, ContainModuleInterface, Coord2D,
  Coord3D, CountermeasuresBehaviorInterface, CrushSquishTestType, DISABLEDMASK_NONE, DamageInfo, DamageInfoInput, DamageModule, DamageType, DeathType, Dict, DisabledMaskType,
  DisabledType, DistanceCalculationType, DockUpdateInterface, DozerTask, Drawable, DrawableID, DynamicAudioEventInfo, EvaMessage, ExitInterface, ExperienceTracker, FOREVER,
  FiringTracker, FiringTrackerModuleData, FormationID, G, GUICommandType, GameMakeColor, GeometryInfo, HUGE_DAMAGE_AMOUNT, ICoord3D, INT_TO_REAL, INVALID_ANGLE, IterOrderType,
  KINDOFMASK_FS, KINDOFMASK_NONE, KindOfType, Large, LOGICFRAMES_PER_SECOND, LocomotorSurfaceType, MAKE_DISABLED_MASK, MAKE_KINDOF_MASK, MAKE_MODELCONDITION_MASK, MAKE_OBJECT_STATUS_MASK,
  MAX_COMMANDS_PER_SET, MAX_PLAYER_COUNT, Matrix3D, ModelConditionFlagType, ModelConditionFlags, Module, ModuleType, NAMEKEY, NEVER, NameKeyType, ObjectDefectionHelper,
  ObjectDefectionHelperModuleData, ObjectID, ObjectRepulsorHelper, ObjectRepulsorHelperModuleData, ObjectSMCHelper, ObjectSMCHelperModuleData, ObjectScriptStatusBit,
  ObjectShroudStatus, ObjectStatusMaskType, ObjectStatusTypes, ObjectWeaponStatusHelper, ObjectWeaponStatusHelperModuleData, Object_MAX_TRIGGER_AREA_INFOS,
  Object_ObjectPrivateStatusBits, OverchargeBehavior, PLAYERMASK_ALL, PartitionData, PartitionFilterAcceptByKindOf, PartitionFilterSameMapStatus, PathfindLayerEnum,
  PhysicsBehavior, Player, PolygonTrigger, PowerPlantUpgrade, ProductionUpdateInterface, ProjectileUpdateInterface, REAL_TO_INT, RTS, RadarEventType, RadarObject,
  RadarPriorityType, RadarUpgrade, RebuildHoleBehavior, type Ref, Region3D, Relationship, SET_SPECIALPOWERMASK, SPECIALPOWERMASK_ANY_SET, SightingInfo, Snapshot,
  SpawnBehaviorInterface, SpecialAbilityUpdate, SpecialPowerCompletionDie, SpecialPowerMaskType, SpecialPowerModuleInterface, SpecialPowerTemplate, SpecialPowerType,
  SpecialPowerUpdateInterface, StaticNameKey, StatusDamageHelper, StatusDamageHelperModuleData, StealthUpdate, StickyBombUpdate, SubdualDamageHelper, SubdualDamageHelperModuleData,
  TEAM_ID_INVALID, TEST_DISABLEDMASK, TEST_SPECIALPOWERMASK, TTAUDIO_soundDie, TTAUDIO_soundDieFire, TTAUDIO_soundDieToxin, Team, TempWeaponBonusHelper,
  TempWeaponBonusHelperModuleData, TheKey_objectAggressiveness, TheKey_objectEnabled, TheKey_objectGrantUpgrade, TheKey_objectIndestructible, TheKey_objectInitialHealth,
  TheKey_objectMaxHPs, TheKey_objectName, TheKey_objectPowered, TheKey_objectRecruitableAI, TheKey_objectSelectable, TheKey_objectShroudClearingDistance, TheKey_objectSoundAmbient,
  TheKey_objectSoundAmbientCustomized, TheKey_objectSoundAmbientEnabled, TheKey_objectSoundAmbientLoopCount, TheKey_objectSoundAmbientLooping, TheKey_objectSoundAmbientMaxRange,
  TheKey_objectSoundAmbientMinRange, TheKey_objectSoundAmbientMinVolume, TheKey_objectSoundAmbientPriority, TheKey_objectSoundAmbientVolume, TheKey_objectStoppingDistance,
  TheKey_objectTargetable, TheKey_objectTime, TheKey_objectUnsellable, TheKey_objectVeterancy, TheKey_objectVisualRange, TheKey_objectWeather, Thing, ThingTemplate, TimeOfDay,
  TintStatus, ToppleUpdate, UpdateModule, UpgradeMaskType, UpgradeTemplate, UpgradeType, VeterancyLevel, Waypoint, Weapon, WeaponBonusConditionType, WeaponChoiceCriteria,
  WeaponLockType, WeaponSet, WeaponSetConditionType, WeaponSetFlags, WeaponSetType, WeaponSlotType, WeaponStatus, Weather, WhichTurretType, WorldAnimationOptions, Xfer, XferMode,
  XferType, ref, refTo, realRef, type CollideModuleInterface, type HordeUpdateInterface, type SlavedUpdateInterface, isPowerForbidden, isUpgradeForbidden, isReplacementOutOfReach, isHarmForbidden, Pro, isLeftLying, checkNumber, noteShot,
} from './all.ts'

const fround = Math.fround

const { EFFECTIVELY_DEAD, UNDETECTED_DEFECTOR, CAPTURED, OFF_MAP } = Object_ObjectPrivateStatusBits

/** Whenever you change a weaponset, the model condition state associated with it will be properly set exclusively. */
const TheWeaponSetTypeToModelConditionTypeMap: readonly ModelConditionFlagType[] = [
  /* WEAPONSET_VETERAN */ ModelConditionFlagType.MODELCONDITION_WEAPONSET_VETERAN,
  /* WEAPONSET_ELITE */ ModelConditionFlagType.MODELCONDITION_WEAPONSET_ELITE,
  /* WEAPONSET_HERO */ ModelConditionFlagType.MODELCONDITION_WEAPONSET_HERO,
  /* WEAPONSET_PLAYER_UPGRADE */ ModelConditionFlagType.MODELCONDITION_WEAPONSET_PLAYER_UPGRADE,
  /* WEAPONSET_CRATEUPGRADE_ONE */ ModelConditionFlagType.MODELCONDITION_WEAPONSET_CRATEUPGRADE_ONE,
  /* WEAPONSET_CRATEUPGRADE_TWO */ ModelConditionFlagType.MODELCONDITION_WEAPONSET_CRATEUPGRADE_TWO,
  /* WEAPONSET_VEHICLE_HIJACK */ ModelConditionFlagType.MODELCONDITION_INVALID,
  /* WEAPONSET_CARBOMB */ ModelConditionFlagType.MODELCONDITION_INVALID,
  /* WEAPONSET_MINE_CLEARING_DETAIL */ ModelConditionFlagType.MODELCONDITION_INVALID,
  /* WEAPONSET_RIDER1 */ ModelConditionFlagType.MODELCONDITION_RIDER1,
  /* WEAPONSET_RIDER2 */ ModelConditionFlagType.MODELCONDITION_RIDER2,
  /* WEAPONSET_RIDER3 */ ModelConditionFlagType.MODELCONDITION_RIDER3,
  /* WEAPONSET_RIDER4 */ ModelConditionFlagType.MODELCONDITION_RIDER4,
  /* WEAPONSET_RIDER5 */ ModelConditionFlagType.MODELCONDITION_RIDER5,
  /* WEAPONSET_RIDER6 */ ModelConditionFlagType.MODELCONDITION_RIDER6,
  /* WEAPONSET_RIDER7 */ ModelConditionFlagType.MODELCONDITION_RIDER7,
  /* WEAPONSET_RIDER8 */ ModelConditionFlagType.MODELCONDITION_RIDER8,
]

const s_allWeaponFireFlags: readonly ModelConditionFlags[] = [
  MAKE_MODELCONDITION_MASK(
    ModelConditionFlagType.MODELCONDITION_FIRING_A,
    ModelConditionFlagType.MODELCONDITION_BETWEEN_FIRING_SHOTS_A,
    ModelConditionFlagType.MODELCONDITION_RELOADING_A,
    ModelConditionFlagType.MODELCONDITION_PREATTACK_A,
    ModelConditionFlagType.MODELCONDITION_USING_WEAPON_A,
  ),
  MAKE_MODELCONDITION_MASK(
    ModelConditionFlagType.MODELCONDITION_FIRING_B,
    ModelConditionFlagType.MODELCONDITION_BETWEEN_FIRING_SHOTS_B,
    ModelConditionFlagType.MODELCONDITION_RELOADING_B,
    ModelConditionFlagType.MODELCONDITION_PREATTACK_B,
    ModelConditionFlagType.MODELCONDITION_USING_WEAPON_B,
  ),
  MAKE_MODELCONDITION_MASK(
    ModelConditionFlagType.MODELCONDITION_FIRING_C,
    ModelConditionFlagType.MODELCONDITION_BETWEEN_FIRING_SHOTS_C,
    ModelConditionFlagType.MODELCONDITION_RELOADING_C,
    ModelConditionFlagType.MODELCONDITION_PREATTACK_C,
    ModelConditionFlagType.MODELCONDITION_USING_WEAPON_C,
  ),
]

const BOOBY_TRAP_SCAN_RANGE = 25

/** (WeaponSlotType)-1 */
const NO_SLOT = -1 as number as WeaponSlotType

// Masks that the C++ makes at each use. Nobody changes them.
const MASK_UNSELECTABLE = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_UNSELECTABLE)
const FACTION_STRUCTURE_OF_GENERALS = MAKE_KINDOF_MASK(KindOfType.KINDOF_FS_POWER, KindOfType.KINDOF_FS_FACTORY, KindOfType.KINDOF_FS_BASE_DEFENSE, KindOfType.KINDOF_FS_TECHNOLOGY)
const MASK_MASKED = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_MASKED)
const MASK_MASKED_UNSELECTABLE = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_MASKED, ObjectStatusTypes.OBJECT_STATUS_UNSELECTABLE)
const MASK_SPECIAL_CHEERING = MAKE_MODELCONDITION_MASK(ModelConditionFlagType.MODELCONDITION_SPECIAL_CHEERING)
const KINDOFMASK_BOOBY_TRAP = MAKE_KINDOF_MASK(KindOfType.KINDOF_BOOBY_TRAP)
const DISABLED_EXCEPTIONS = MAKE_DISABLED_MASK(DisabledType.DISABLED_HELD, DisabledType.DISABLED_SCRIPT_DISABLED, DisabledType.DISABLED_UNMANNED)
const FLAGS_CARBOMB = new WeaponSetFlags(WeaponSetFlags.kInit, WeaponSetType.WEAPONSET_CARBOMB)

const key_ModuleTag_SMCHelper = new StaticNameKey('ModuleTag_SMCHelper')
const key_ModuleTag_StatusDamageHelper = new StaticNameKey('ModuleTag_StatusDamageHelper')
const key_ModuleTag_SubdualDamageHelper = new StaticNameKey('ModuleTag_SubdualDamageHelper')
const key_ModuleTag_RepulsorHelper = new StaticNameKey('ModuleTag_RepulsorHelper')
const key_ModuleTag_DefectionHelper = new StaticNameKey('ModuleTag_DefectionHelper')
const key_ModuleTag_WeaponStatusHelper = new StaticNameKey('ModuleTag_WeaponStatusHelper')
const key_ModuleTag_FiringTrackerHelper = new StaticNameKey('ModuleTag_FiringTrackerHelper')
const key_ModuleTag_TempWeaponBonusHelper = new StaticNameKey('ModuleTag_TempWeaponBonusHelper')
const key_PhysicsUpdate = new StaticNameKey('PhysicsBehavior')
const key_StickyBombUpdate = new StaticNameKey('StickyBombUpdate')
const key_squish = new StaticNameKey('SquishCollide')
const key_ToppleUpdate = new StaticNameKey('ToppleUpdate')
const key_AutoHealBehavior = new StaticNameKey('AutoHealBehavior')

/** The `static` variables inside the functions of Object.cpp. */
export const Object_statics = {
  smcModuleData: null as ObjectSMCHelperModuleData | null,
  statusModuleData: null as StatusDamageHelperModuleData | null,
  subdualModuleData: null as SubdualDamageHelperModuleData | null,
  repulsorModuleData: null as ObjectRepulsorHelperModuleData | null,
  defectionModuleData: null as ObjectDefectionHelperModuleData | null,
  weaponStatusModuleData: null as ObjectWeaponStatusHelperModuleData | null,
  firingTrackerModuleData: null as FiringTrackerModuleData | null,
  tempWeaponBonusModuleData: null as TempWeaponBonusHelperModuleData | null,
}

const scratchStatus = new ObjectStatusMaskType()
const scratchDisabled = new DisabledMaskType()
const scratchRotation = realRef()
const scratchPitch = realRef()
const mapExtent = new Region3D()

function isPosDifferent(a: Coord3D, b: Coord3D): boolean {
  // this is necessary because PhysicsBehavior may generate tiny changes even when
  // "standing still", due to roundoff errors. It's important that we only invalidate
  // the PartitionManager stuff when the pos/orientation really changes (for efficiency purposes)
  // so we must put in some cleverness...
  const THRESH = fround(0.01)

  if (Math.abs(fround(a.x - b.x)) > THRESH) return true

  if (Math.abs(fround(a.y - b.y)) > THRESH) return true

  if (Math.abs(fround(a.z - b.z)) > THRESH) return true

  return false
}

function isAngleDifferent(a: number, b: number): boolean {
  const THRESH = fround(0.01) // in radians, this is approx 1/2 degree.

  if (Math.abs(fround(a - b)) > THRESH) return true

  return false
}

function localIsHero(obj: Object | null, userData: unknown): void {
  const hero = userData as Ref<boolean>

  if (obj && obj.isKindOf(KindOfType.KINDOF_HERO)) hero.value = true
}

export class TTriggerInfo {
  pTrigger: PolygonTrigger | null = null
  entered: number = 0
  exited: number = 0
  isInside: number = 0
}

const key_RadarUpgrade = new StaticNameKey('RadarUpgrade')
const key_PowerPlantUpgrade = new StaticNameKey('PowerPlantUpgrade')
const key_OverchargeBehavior = new StaticNameKey('OverchargeBehavior')
const key_SpecialPowerCompletionDie = new StaticNameKey('SpecialPowerCompletionDie')

/** By WeaponStatus */
const s_wsfLookup: readonly WeaponSetConditionType[] = [
  WeaponSetConditionType.WSF_NONE, // READY_TO_FIRE,
  WeaponSetConditionType.WSF_NONE, // OUT_OF_AMMO,
  WeaponSetConditionType.WSF_BETWEEN, // BETWEEN_FIRING_SHOTS,
  WeaponSetConditionType.WSF_RELOADING, // RELOADING_CLIP,
  WeaponSetConditionType.WSF_PREATTACK, // PRE_ATTACK,
]

const scratch = ref(0)
const maskToCheck = new UpgradeMaskType()
const onePosition: Coord3D[] = []
const oneTransform: Matrix3D[] = []
const turretPosition = new Coord3D()
const bonePosition = new Coord3D()
const turretRotation = realRef()
const boneOffset = new Matrix3D()
const turnAdjustment = new Matrix3D()
const boneLogicTransform = new Matrix3D()
const worldTransform = new Matrix3D()

/**
 * Not in the C++: what the modules of an object answer when they are asked for these interfaces, in their order. The answers never change, most modules have none of them, and to ask
 * eight modules of eight classes takes much longer than to look here.
 */
class BehaviorInterfaces {
  readonly m_collide: CollideModuleInterface[] = []
  readonly m_specialPower: SpecialPowerModuleInterface[] = []
  readonly m_specialPowerUpdate: SpecialPowerUpdateInterface[] = []
  // Of these only the first is ever asked for.
  m_productionUpdate: ProductionUpdateInterface | null = null
  m_spawnBehavior: SpawnBehaviorInterface | null = null
  m_slavedUpdate: SlavedUpdateInterface | null = null
  m_hordeUpdate: HordeUpdateInterface | null = null

  add(b: BehaviorModule): void {
    const collide = b.getCollide()
    if (collide) this.m_collide.push(collide)
    const specialPower = b.getSpecialPower()
    if (specialPower) this.m_specialPower.push(specialPower)
    const specialPowerUpdate = b.getSpecialPowerUpdateInterface()
    if (specialPowerUpdate) this.m_specialPowerUpdate.push(specialPowerUpdate)
    this.m_productionUpdate ??= b.getProductionUpdateInterface()
    this.m_spawnBehavior ??= b.getSpawnBehaviorInterface()
    this.m_slavedUpdate ??= b.getSlavedUpdateInterface()
    this.m_hordeUpdate ??= b.getHordeUpdateInterface()
  }
}

export class Object extends Thing implements Snapshot {
  /** Not in the C++: whether m_disabledMask has a bit set. GameLogic asks it before each update of a module, and here it lies beside what is asked with it. */
  m_isDisabled = false
  m_id: ObjectID = 0
  m_producerID: ObjectID = 0
  m_builderID: ObjectID = 0
  m_drawable: Drawable | null = null
  m_name: string = ''
  m_next: Object | null = null
  m_prev: Object | null = null
  m_status: ObjectStatusMaskType = new ObjectStatusMaskType()
  declare m_geometryInfo: GeometryInfo
  m_group: AIGroup | null = null
  m_partitionLastLook: SightingInfo | null = null
  m_partitionRevealAllLastLook: SightingInfo | null = null
  m_visionSpiedBy: (number)[] = Array.from({ length: MAX_PLAYER_COUNT }, () => 0)
  m_visionSpiedMask: number = 0
  m_partitionLastShroud: SightingInfo | null = null
  m_partitionLastThreat: SightingInfo | null = null
  m_partitionLastValue: SightingInfo | null = null
  m_visionRange: number = 0
  m_shroudClearingRange: number = 0
  m_shroudRange: number = 0
  m_disabledMask: DisabledMaskType = new DisabledMaskType()
  m_disabledTillFrame: (number)[] = Array.from({ length: DisabledType.DISABLED_COUNT }, () => 0)
  m_smcUntil: number = 0
  m_repulsorHelper: ObjectRepulsorHelper | null = null
  m_smcHelper: ObjectSMCHelper | null = null
  m_wsHelper: ObjectWeaponStatusHelper | null = null
  m_defectionHelper: ObjectDefectionHelper | null = null
  m_statusDamageHelper: StatusDamageHelper | null = null
  m_subdualDamageHelper: SubdualDamageHelper | null = null
  m_tempWeaponBonusHelper: TempWeaponBonusHelper | null = null
  m_firingTracker: FiringTracker | null = null
  m_behaviors: BehaviorModule[] = []
  m_interfaces: BehaviorInterfaces = new BehaviorInterfaces()
  m_contain: ContainModuleInterface | null = null
  m_body: BodyModuleInterface | null = null
  m_stealth: StealthUpdate | null = null
  m_ai: AIUpdateInterface | null = null
  m_physics: PhysicsBehavior | null = null
  m_partitionData: PartitionData | null = null
  m_radarData: RadarObject | null = null
  m_experienceTracker: ExperienceTracker | null = null
  m_containedBy: Object | null = null
  m_xferContainedByID: ObjectID = 0
  m_containedByFrame: number = 0
  m_constructionPercent: number = 0
  m_objectUpgradesCompleted: UpgradeMaskType = new UpgradeMaskType()
  m_team: Team | null = null
  m_originalTeamName: string = ''
  m_indicatorColor: number = 0
  m_healthBoxOffset: Coord3D = new Coord3D()
  m_dlink_TeamMemberList: Object_DLINK_TeamMemberList = new Object_DLINK_TeamMemberList()
  m_weaponSet: WeaponSet = new WeaponSet()
  m_curWeaponSetFlags: WeaponSetFlags = new WeaponSetFlags()
  m_weaponBonusCondition: number = 0
  m_lastWeaponCondition: (number)[] = Array.from({ length: WeaponSlotType.WEAPONSLOT_COUNT }, () => 0)
  m_specialPowerBits: SpecialPowerMaskType = new SpecialPowerMaskType()
  m_soleHealingBenefactorID: ObjectID = 0
  m_soleHealingBenefactorExpirationFrame: number = 0
  m_triggerInfo: (TTriggerInfo)[] = Array.from({ length: Object_MAX_TRIGGER_AREA_INFOS }, () => new TTriggerInfo())
  m_enteredOrExitedFrame: number = 0
  m_iPos: ICoord3D = new ICoord3D()
  m_layer: PathfindLayerEnum = 0
  m_destinationLayer: PathfindLayerEnum = 0
  m_formationID: FormationID = 0
  m_formationOffset: Coord2D = new Coord2D()
  m_commandSetStringOverride: string = ''
  m_safeOcclusionFrame: number = 0
  /** Our own, for the picture alone: what another engine tells of what it has been through (stories.ts), and null where this one plays. */
  m_toldStory: number | null = null
  m_isSelectable: boolean = false
  m_modulesReady: boolean = false
  m_scriptStatus: number = 0
  m_privateStatus: number = 0
  m_numTriggerAreasActive: number = 0
  m_singleUseCommandUsed: boolean = false
  m_isReceivingDifficultyBonus: boolean = false
  constructor(tt: ThingTemplate | null, objectStatusMask: ObjectStatusMaskType, team: Team | null) {
    super(tt)
    this.m_geometryInfo = tt!.getTemplateGeometryInfo().clone()

    // Modules have not been created yet!
    this.m_modulesReady = false

    // Force the thing template to use the most overridden version of itself - jkmcd
    // Note that after this, the object will be using m_template, which forces the usage of the
    // most overridden version of tt, so this is okay.
    tt = tt!.getFinalOverride() as ThingTemplate | null

    this.m_formationOffset.x = this.m_formationOffset.y = 0
    this.m_iPos.zero()
    for (let i = 0; i < MAX_PLAYER_COUNT; ++i) this.m_visionSpiedBy[i] = 0
    for (let i = 0; i < DisabledType.DISABLED_COUNT; i++) this.m_disabledTillFrame[i] = NEVER

    this.m_weaponBonusCondition = 0
    this.m_curWeaponSetFlags.clear()

    // sanity
    if (G.TheGameLogic === null || tt === null) return

    // Object's set of these persist for the life of the object.
    this.m_partitionLastLook = new SightingInfo()
    this.m_partitionLastLook.reset()
    this.m_partitionRevealAllLastLook = new SightingInfo()
    this.m_partitionRevealAllLastLook.reset()
    this.m_partitionLastShroud = new SightingInfo()
    this.m_partitionLastShroud.reset()
    this.m_partitionLastThreat = new SightingInfo()
    this.m_partitionLastThreat.reset()
    this.m_partitionLastValue = new SightingInfo()
    this.m_partitionLastValue.reset()

    // must set ID to zero, since some of these set methods
    // will cause network messages to be sent
    // which use this ID.
    this.m_id = ObjectID.INVALID_ID
    this.m_producerID = ObjectID.INVALID_ID
    this.m_builderID = ObjectID.INVALID_ID

    this.m_status.assign(objectStatusMask)
    this.m_layer = PathfindLayerEnum.LAYER_GROUND

    this.m_group = null

    this.m_constructionPercent = CONSTRUCTION_COMPLETE // complete by default

    this.m_visionRange = tt.friend_calcVisionRange()
    this.m_shroudClearingRange = tt.friend_calcShroudClearingRange()
    if (this.m_shroudClearingRange === -1) this.m_shroudClearingRange = this.m_visionRange // Backwards compatible, and perfectly logical default to assign
    this.m_shroudRange = 0

    this.m_singleUseCommandUsed = false

    // assign unique object id
    this.setID(G.TheGameLogic.allocateObjectID())

    const mi = tt.getBehaviorModuleInfo()

    // set m_team to null before the first call, to avoid naughtiness...
    // If no team is specified in the constructor, then assign the object
    // to the neutral team.
    this.setTeam(team ? team : G.ThePlayerList!.getNeutralPlayer()!.getDefaultTeam())

    // the helpers are done first -- even before Behaviors! -- in case a module needs
    // to call something that uses them.
    const statics = Object_statics
    const smcHelperModuleDataTagNameKey = key_ModuleTag_SMCHelper.key()
    statics.smcModuleData ??= new ObjectSMCHelperModuleData()
    statics.smcModuleData.setModuleTagNameKey(smcHelperModuleDataTagNameKey)
    this.m_smcHelper = new ObjectSMCHelper(this, statics.smcModuleData)
    this.addBehavior(this.m_smcHelper)

    // Inactive bodies can't take special damage since they can't take damage
    let isInactiveBody = RTS.GENERALS // It has neither of the two helpers.
    for (let infoIndex = 0; infoIndex < mi.getCount(); ++infoIndex) {
      const modName = mi.getNthName(infoIndex)
      if (modName === '') continue

      if (modName === 'InactiveBody') {
        isInactiveBody = true
        break
      }
    }

    if (!isInactiveBody) {
      const statusHelperModuleDataTagNameKey = key_ModuleTag_StatusDamageHelper.key()
      statics.statusModuleData ??= new StatusDamageHelperModuleData()
      statics.statusModuleData.setModuleTagNameKey(statusHelperModuleDataTagNameKey)
      this.m_statusDamageHelper = new StatusDamageHelper(this, statics.statusModuleData)
      this.addBehavior(this.m_statusDamageHelper)

      const subdualHelperModuleDataTagNameKey = key_ModuleTag_SubdualDamageHelper.key()
      statics.subdualModuleData ??= new SubdualDamageHelperModuleData()
      statics.subdualModuleData.setModuleTagNameKey(subdualHelperModuleDataTagNameKey)
      this.m_subdualDamageHelper = new SubdualDamageHelper(this, statics.subdualModuleData)
      this.addBehavior(this.m_subdualDamageHelper)
    }

    if (G.TheAI !== null && G.TheAI.getAiData()!.m_enableRepulsors && this.isKindOf(KindOfType.KINDOF_CAN_BE_REPULSED)) {
      // if we can ever be a temporary-repulsor, make a repulsor helper. (srj)
      const repulsorHelperModuleDataTagNameKey = key_ModuleTag_RepulsorHelper.key()
      statics.repulsorModuleData ??= new ObjectRepulsorHelperModuleData()
      statics.repulsorModuleData.setModuleTagNameKey(repulsorHelperModuleDataTagNameKey)
      this.m_repulsorHelper = new ObjectRepulsorHelper(this, statics.repulsorModuleData)
      this.addBehavior(this.m_repulsorHelper)
    }

    // shrubbery cannot defect. no, really.
    if (!tt.isKindOf(KindOfType.KINDOF_SHRUBBERY)) {
      const defectionModuleDataTagNameKey = key_ModuleTag_DefectionHelper.key()
      statics.defectionModuleData ??= new ObjectDefectionHelperModuleData()
      statics.defectionModuleData.setModuleTagNameKey(defectionModuleDataTagNameKey)
      this.m_defectionHelper = new ObjectDefectionHelper(this, statics.defectionModuleData)
      this.addBehavior(this.m_defectionHelper)
    }

    if (tt.canPossiblyHaveAnyWeapon()) {
      // we only need a firingtracker and wshelper if we can possibly have a weapon.
      const weaponStatusModuleDataTagNameKey = key_ModuleTag_WeaponStatusHelper.key()
      statics.weaponStatusModuleData ??= new ObjectWeaponStatusHelperModuleData()
      statics.weaponStatusModuleData.setModuleTagNameKey(weaponStatusModuleDataTagNameKey)
      this.m_wsHelper = new ObjectWeaponStatusHelper(this, statics.weaponStatusModuleData)
      this.addBehavior(this.m_wsHelper)

      const firingTrackerModuleDataTagNameKey = key_ModuleTag_FiringTrackerHelper.key()
      statics.firingTrackerModuleData ??= new FiringTrackerModuleData()
      statics.firingTrackerModuleData.setModuleTagNameKey(firingTrackerModuleDataTagNameKey)
      this.m_firingTracker = new FiringTracker(this, statics.firingTrackerModuleData)
      this.addBehavior(this.m_firingTracker)

      if (!RTS.GENERALS) {
        const tempWeaponBonusHelperModuleDataTagNameKey = key_ModuleTag_TempWeaponBonusHelper.key()
        statics.tempWeaponBonusModuleData ??= new TempWeaponBonusHelperModuleData()
        statics.tempWeaponBonusModuleData.setModuleTagNameKey(tempWeaponBonusHelperModuleDataTagNameKey)
        this.m_tempWeaponBonusHelper = new TempWeaponBonusHelper(this, statics.tempWeaponBonusModuleData)
        this.addBehavior(this.m_tempWeaponBonusHelper)
      }
    }

    // behaviors are always done first, so they get into the publicModule arrays
    // before anything else.
    for (let modIdx = 0; modIdx < mi.getCount(); ++modIdx) {
      const modName = mi.getNthName(modIdx)
      if (modName === '') continue

      const newMod = G.TheModuleFactory!.newModule(this, modName, mi.getNthData(modIdx), ModuleType.MODULETYPE_BEHAVIOR) as BehaviorModule
      this.addBehavior(newMod)

      const body = newMod.getBody()
      if (body) this.m_body = body

      const contain = newMod.getContain()
      if (contain) this.m_contain = contain

      const stealth = newMod.getStealth()
      if (stealth) this.m_stealth = stealth

      const ai = newMod.getAIUpdateInterface()
      if (ai) this.m_ai = ai

      const physicsKey = key_PhysicsUpdate.key() // First this name gets its number, then the module's own.
      if (newMod.getModuleNameKey() === physicsKey) this.m_physics = newMod as PhysicsBehavior
    }

    const ai = this.getAIUpdateInterface()
    if (ai) {
      ai.setAttitude(this.getTeam()!.getPrototype()!.getTemplateInfo()!.m_initialTeamAttitude)
      if (this.m_team && this.m_team.getPrototype() && this.m_team.getPrototype()!.getAttackPriorityName() !== '') {
        const name = this.m_team.getPrototype()!.getAttackPriorityName()
        const info = G.TheScriptEngine!.getAttackInfo(name)
        if (info && info.getName() !== '') ai.setAttackInfo(info)
      }
    }

    // allocate experience tracker
    this.m_experienceTracker = new ExperienceTracker(this)

    // If a valid team has been assigned me, then I have a Player I can ask about my starting level
    const controller = this.getControllingPlayer()
    this.m_experienceTracker.setVeterancyLevel(controller!.getProductionVeterancyLevel(this.getTemplate()!.getName()))

    /// allow for inter-Module resolution
    for (const b of this.m_behaviors) b.onObjectCreated()

    this.m_numTriggerAreasActive = 0
    this.m_enteredOrExitedFrame = 0
    this.m_isSelectable = tt.isKindOf(KindOfType.KINDOF_SELECTABLE)

    this.m_healthBoxOffset.zero() // this is used for units that are amorphous, like angry mob

    // Modules have now been completely created!
    this.m_modulesReady = true

    G.TheRadar!.addObject(this)

    // register the object with the GameLogic
    G.TheGameLogic.registerObject(this)

    // disable occlusion for some time after object is created to allow them to exit the factory/building.
    this.m_safeOcclusionFrame = (G.TheGameLogic.getFrame() + tt.getOcclusionDelay()) >>> 0

    this.m_soleHealingBenefactorID = ObjectID.INVALID_ID
    this.m_soleHealingBenefactorExpirationFrame = 0

    // emit message announcing object's creation. The original does it at the head of initObject, after the onCreate of the modules, and crashes when one of them wants the drawable.
    G.TheGameLogic.sendObjectCreated(this)
  }
  override destroy(): void {
    // tell the AI the building is gone
    G.TheAI!.pathfinder()!.removeObjectFromPathfindMap(this)

    if (!this.isKindOf(KindOfType.KINDOF_PROJECTILE) && !this.isKindOf(KindOfType.KINDOF_INERT)) {
      // Notify script conditions to update conditions that consider unit counts.
      // We ignore projectiles cause they are frequently created & destroyed, and are not
      // of general interest.  Normal unit count tests consider tanks or infantry or planes, etc. jba.
      G.TheGameLogic!.updateObjectsChangedTriggerAreas()
      G.TheScriptEngine!.notifyOfObjectCreationOrDestruction()
    }

    //
    // remove from radar before we NULL out the team ... the order of ops are critical here
    // because the radar code will sometimes look at the team info and it is assumed through
    // the team and player code that the team is valid
    //
    if (this.m_radarData) G.TheRadar!.removeObject(this)

    // emit message announcing object's destruction. Again, order is important; we must do this
    // before wiping out the team.
    G.TheGameLogic!.sendObjectDestroyed(this)

    // empty the team
    this.setTeam(null)

    // Object's set of these persist for the life of the object.
    this.m_partitionLastLook!.destroy()
    this.m_partitionLastLook = null
    this.m_partitionRevealAllLastLook!.destroy()
    this.m_partitionRevealAllLastLook = null
    this.m_partitionLastShroud!.destroy()
    this.m_partitionLastShroud = null
    this.m_partitionLastThreat!.destroy()
    this.m_partitionLastThreat = null
    this.m_partitionLastValue!.destroy()
    this.m_partitionLastValue = null

    // remove the object from the partition system if present
    if (this.m_partitionData) G.ThePartitionManager!.unRegisterObject(this)

    // if we are in a group, remove us
    this.leaveGroup()

    // note, do NOT free these, there are just a shadow copy!
    this.m_ai = null
    this.m_physics = null

    // delete any modules present
    const behaviors = this.m_behaviors
    for (const b of behaviors) {
      b.destroy()
      this.m_behaviors = [] // The C++ writes NULL over the first one, where every search ends: other modules may call findModule from their dtor.
      this.m_interfaces = new BehaviorInterfaces()
    }

    if (this.m_experienceTracker) this.m_experienceTracker.destroy()
    this.m_experienceTracker = null

    // we don't need to delete these, there were deleted on the m_behaviors list
    this.m_firingTracker = null
    this.m_repulsorHelper = null

    this.m_statusDamageHelper = null
    this.m_tempWeaponBonusHelper = null
    this.m_subdualDamageHelper = null
    this.m_smcHelper = null
    this.m_wsHelper = null
    this.m_defectionHelper = null

    // reset id to zero so we never mistaken grab "dead" objects
    this.m_id = ObjectID.INVALID_ID

    // Instead of removing it from the named cache, notify the script engine that it has died.
    // The script engine will remove it from the cache if necessary. The script engine needs to take
    // a crack at this in case it is the current "This Object" pointer.
    G.TheScriptEngine!.notifyOfObjectDestruction(this)

    this.m_weaponSet.destroy()
    super.destroy()
  }
  initObject(): void {
    // Weapons & Damage
    // The flags are constructed to empty, and between then and now they may be set in valid ways by onCreate modules.
    if (RTS.GENERALS) {
      // It clears them once more, so an object that is born as a veteran has the weapons of one only after its next promotion.
      this.m_curWeaponSetFlags.clear()
      this.m_weaponSet.updateWeaponSet(this)
      this.m_weaponBonusCondition = 0
    }
    for (let i = 0; i < WeaponSlotType.WEAPONSLOT_COUNT; ++i) this.m_lastWeaponCondition[i] = WeaponSetConditionType.WSF_INVALID

    // If I have a valid team assigned, I can run through my Upgrade modules with his flags
    this.updateUpgradeModules()

    // If the player has battle plans (America Strategy Center), then apply those bonuses
    // to this object if applicable. Internally it validates certain kinds of objects.
    const controller = this.getControllingPlayer()
    if (controller) {
      if (!this.getReceivingDifficultyBonus() && G.TheScriptEngine!.getObjectsShouldReceiveDifficultyBonus()) this.setReceivingDifficultyBonus(true)

      if (controller.getNumBattlePlansActive() > 0) controller.applyBattlePlanBonusesForObject(this)
    }

    // For each special power module that we have, add it's type to the specialpower bits. This is
    // for optimal access later.
    for (const sp of this.m_interfaces.m_specialPower) {
      const spTemplate = sp.getSpecialPowerTemplate()
      if (spTemplate) SET_SPECIALPOWERMASK(this.m_specialPowerBits, spTemplate.getSpecialPowerType())
    }

    if (!this.isKindOf(KindOfType.KINDOF_PROJECTILE) && !this.isKindOf(KindOfType.KINDOF_INERT)) {
      // Notify script conditions to update conditions that consider unit counts.
      G.TheScriptEngine!.notifyOfObjectCreationOrDestruction()
      G.TheGameLogic!.updateObjectsChangedTriggerAreas()
    }

    // Everything (like weaponSet flags) is inited, so check if the WeaponSet needs to change.
    if (!RTS.GENERALS) this.m_weaponSet.updateWeaponSet(this)

    if (this.isKindOf(KindOfType.KINDOF_MINE) || this.isKindOf(KindOfType.KINDOF_BOOBY_TRAP) || this.isKindOf(KindOfType.KINDOF_DEMOTRAP)) {
      G.ThePlayerList!.getNeutralPlayer()!.getAcademyStats()!.recordMine()
    }
  }
  onDestroy(): void {
    // This is the old cleanUpContain safeguard.  Say goodbye so they don't try to look us up.
    if (this.m_containedBy && this.m_containedBy.getContain()) {
      // The container may be gone already. The original reads its freed memory here.
      if (!G.TheGameLogic!.findObjectByID(this.m_containedBy.getID())) this.onRemovedFrom(null)
      else this.m_containedBy.getContain()!.removeFromContain(this)
    }

    //
    // run the onDelete on all modules present so they each have an opportunity to cleanup
    // anything they need to ... including talking to any other modules
    //
    for (const b of this.m_behaviors) b.onDelete()

    // Have to remove ourself from looking as well.  RebuildHoleWorkers definately hit here.
    this.handlePartitionCellMaintenance()

    // A saved game puts every worker on the list of the idle ones while it is loaded, and one that is at work stays there. The original would follow a pointer to one that is gone.
    if (this.isKindOf(KindOfType.KINDOF_DOZER)) for (let i = 0; i < MAX_PLAYER_COUNT; i++) G.TheInGameUI!.removeIdleWorker(this, i)
  }
  getNextObject(): Object | null { return this.m_next }
  updateObjValuesFromMapProperties(properties: Dict | null): void {
    const exists = ref(false)

    let valStr = properties!.getAsciiString(TheKey_objectName.key(), exists)
    if (exists.value) this.setName(valStr)

    let valInt = properties!.getInt(TheKey_objectMaxHPs.key(), exists)
    if (exists.value && valInt >= 0) {
      const body = this.getBodyModule()
      if (body) body.setMaxHealth(fround(valInt))
    }

    valInt = properties!.getInt(TheKey_objectInitialHealth.key(), exists)
    if (exists.value) {
      const body = this.getBodyModule()
      if (body) body.setInitialHealth(valInt)
    }

    if (RTS.GENERALS) this.setTimeAndWeather(properties!, this.getDrawable()!)

    // set the veterancy level
    valInt = properties!.getInt(TheKey_objectVeterancy.key(), exists)
    if (exists.value) {
      if (this.m_experienceTracker && this.m_experienceTracker.isTrainable()) this.m_experienceTracker.setVeterancyLevel(valInt as VeterancyLevel)
    }

    // set the aggressiveness/mood
    valInt = properties!.getInt(TheKey_objectAggressiveness.key(), exists)
    if (exists.value) {
      const ai = this.getAIUpdateInterface()
      if (ai) ai.setAttitude(valInt as AttitudeType)
    }

    // set recruitable
    let valBool = properties!.getBool(TheKey_objectRecruitableAI.key(), exists)
    if (exists.value) {
      if (this.getAIUpdateInterface()) this.getAIUpdateInterface()!.setIsRecruitable(valBool)
    }

    // set selectable
    valBool = properties!.getBool(TheKey_objectSelectable.key(), exists)
    if (exists.value) {
      if (valBool !== this.isSelectable()) this.setSelectable(valBool)
    }

    // set the stopping distance
    let valReal = properties!.getReal(TheKey_objectStoppingDistance.key(), exists)
    if (exists.value && valReal >= 0.5) {
      if (this.getAIUpdateInterface() && this.getAIUpdateInterface()!.getCurLocomotor()) {
        const loco = this.getAIUpdateInterface()!.getCurLocomotor()!
        loco.setCloseEnoughDist(valReal)
      }
    }

    // set the disabledness of this object
    valBool = properties!.getBool(TheKey_objectEnabled.key(), exists)
    if (exists.value) this.setScriptStatus(ObjectScriptStatusBit.OBJECT_STATUS_SCRIPT_DISABLED, !valBool)

    // set the disabledness of this object
    valBool = properties!.getBool(TheKey_objectPowered.key(), exists)
    if (exists.value) this.setScriptStatus(ObjectScriptStatusBit.OBJECT_STATUS_SCRIPT_UNPOWERED, !valBool)

    // set the invulnerability of the object
    valBool = properties!.getBool(TheKey_objectIndestructible.key(), exists)
    if (exists.value) {
      const body = this.getBodyModule()
      if (body) body.setIndestructible(valBool)
    }

    // set the sellability of the object
    valBool = properties!.getBool(TheKey_objectUnsellable.key(), exists)
    if (exists.value) this.setScriptStatus(ObjectScriptStatusBit.OBJECT_STATUS_SCRIPT_UNSELLABLE, valBool)

    //Set the player targetable setting of the object
    valBool = properties!.getBool(TheKey_objectTargetable.key(), exists)
    if (exists.value) this.setScriptStatus(ObjectScriptStatusBit.OBJECT_STATUS_SCRIPT_TARGETABLE, valBool)

    // adjust the vision distance of this object, overriding its default vision distance
    valInt = properties!.getInt(TheKey_objectVisualRange.key(), exists)
    if (exists.value) {
      if (valInt < 0) valInt = 0
      this.m_visionRange = INT_TO_REAL(valInt)
    }

    // adjust the shroud clearing distance of this object, overriding its default distance
    valInt = properties!.getInt(TheKey_objectShroudClearingDistance.key(), exists)
    if (exists.value) {
      if (valInt < 0) valInt = 0
      this.m_shroudClearingRange = INT_TO_REAL(valInt)
    }

    let upgradeNum = 0
    do {
      const keyName = `${G.TheNameKeyGenerator!.keyToName(TheKey_objectGrantUpgrade.key())}${upgradeNum}`
      valStr = properties!.getAsciiString(NAMEKEY(keyName), exists)

      if (exists.value) {
        const ut = G.TheUpgradeCenter!.findUpgrade(valStr)
        if (ut) this.giveUpgrade(ut)
      } else valStr = ''

      ++upgradeNum
    } while (valStr !== '')

    // The first game knows no sounds that a map gives its objects.
    const drawable = RTS.GENERALS ? null : this.getDrawable()
    if (drawable) {
      this.setTimeAndWeather(properties!, drawable)

      // See if we are supposed to playing the ambient sound
      const soundEnabledExists = ref(false)
      let soundEnabled = properties!.getBool(TheKey_objectSoundAmbientEnabled.key(), soundEnabledExists)

      let audioToModify: DynamicAudioEventInfo | null = null
      let infoModified = false
      valStr = properties!.getAsciiString(TheKey_objectSoundAmbient.key(), exists)
      if (exists.value) {
        if (valStr === '') {
          drawable.setCustomSoundAmbientOff()
          soundEnabledExists.value = true
          soundEnabled = false // Don't bother trying to enable later
        } else {
          const baseInfo = G.TheAudio!.findAudioEventInfo(valStr)
          if (baseInfo !== null) {
            audioToModify = new DynamicAudioEventInfo(baseInfo)
            infoModified = true
          }
        }
      }

      // Don't do anything more to audio if we forced the ambient sound off
      if (!(exists.value && valStr === '')) {
        valBool = properties!.getBool(TheKey_objectSoundAmbientCustomized.key(), exists)
        if (exists.value && valBool) {
          if (audioToModify === null) {
            const baseInfo = drawable.getBaseSoundAmbientInfo()
            if (baseInfo !== null) audioToModify = new DynamicAudioEventInfo(baseInfo)
          }

          if (audioToModify !== null) {
            valBool = properties!.getBool(TheKey_objectSoundAmbientLooping.key(), exists)
            if (exists.value) {
              audioToModify.overrideLoopFlag(valBool)
              infoModified = true
            }

            valInt = properties!.getInt(TheKey_objectSoundAmbientLoopCount.key(), exists)
            if (exists.value && (audioToModify.m_control & AudioControl.AC_LOOP) !== 0) {
              audioToModify.overrideLoopCount(valInt)
              infoModified = true
            }

            valReal = properties!.getReal(TheKey_objectSoundAmbientMinVolume.key(), exists)
            if (exists.value) {
              audioToModify.overrideMinVolume(valReal)
              infoModified = true
            }

            valReal = properties!.getReal(TheKey_objectSoundAmbientVolume.key(), exists)
            if (exists.value) {
              audioToModify.overrideVolume(valReal)
              infoModified = true
            }

            valReal = properties!.getReal(TheKey_objectSoundAmbientMinRange.key(), exists)
            if (exists.value) {
              audioToModify.overrideMinRange(valReal)
              infoModified = true
            }

            valReal = properties!.getReal(TheKey_objectSoundAmbientMaxRange.key(), exists)
            if (exists.value) {
              audioToModify.overrideMaxRange(valReal)
              infoModified = true
            }

            valInt = properties!.getInt(TheKey_objectSoundAmbientPriority.key(), exists)
            if (exists.value) {
              audioToModify.overridePriority(valInt as AudioPriority)
              infoModified = true
            }
          }
        }
      }

      if (!soundEnabledExists.value) {
        // Decide if the sound should start enabled or not, since the map maker didn't record
        // a preference. Enable permanently looping sounds, disable one-shot sounds by default
        if (audioToModify !== null) {
          soundEnabled = audioToModify.isPermanentSound()
          soundEnabledExists.value = true // To get into enableAmbientSoundFromScript() call.
        } else {
          // Use default audio
          const baseInfo = drawable.getBaseSoundAmbientInfo()
          if (baseInfo !== null) {
            soundEnabled = baseInfo.isPermanentSound()
            soundEnabledExists.value = true // To get into enableAmbientSoundFromScript() call.
          }
        }
      }

      if (soundEnabledExists.value && !soundEnabled) {
        // Make sure sound doesn't start playing when we set it
        // ...FromScript because this is also controlled by the map designer not the game logic
        drawable.enableAmbientSoundFromScript(false)
      }

      if (infoModified && audioToModify !== null) {
        // Give a custom, level-specific name
        drawable.mangleCustomAudioName(audioToModify)

        // Pass to TheAudio
        G.TheAudio!.addAudioEventInfo(audioToModify)

        drawable.setCustomSoundAmbientInfo(audioToModify)
        audioToModify = null // Belongs to TheAudio now
      }

      if (audioToModify !== null) {
        audioToModify.destroy()
        audioToModify = null
      }

      if (soundEnabledExists.value && soundEnabled) {
        // Play sound now that it is set up, if needed. Don't call if already enabled because that
        // can cause sound to play twice
        if (!drawable.getAmbientSoundEnabledFromScript()) drawable.enableAmbientSoundFromScript(true)
      }
    }
  }
  private setTimeAndWeather(properties: Dict, drawable: Drawable): void {
    const exists = ref(false)
    let valInt = properties.getInt(TheKey_objectTime.key(), exists)
    if (exists.value) {
      switch (valInt) {
        case 1:
          drawable.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_NIGHT)
          break
        case 2:
          drawable.setModelConditionState(ModelConditionFlagType.MODELCONDITION_NIGHT)
          break
      }
    }

    valInt = properties.getInt(TheKey_objectWeather.key(), exists)
    if (exists.value) {
      switch (valInt) {
        case 1:
          drawable.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_SNOW)
          break
        case 2:
          drawable.setModelConditionState(ModelConditionFlagType.MODELCONDITION_SNOW)
          break
      }
    }
  }
  getID(): ObjectID { return this.m_id }
  friend_bindToDrawable(draw: Drawable | null): void {
    this.m_drawable = draw
    if (this.m_drawable) {
      const set = new ModelConditionFlags()
      const clr = new ModelConditionFlags()
      for (let i = 0; i < WeaponSetType.WEAPONSET_COUNT; ++i) {
        const mcs = TheWeaponSetTypeToModelConditionTypeMap[i]!
        if (mcs !== ModelConditionFlagType.MODELCONDITION_INVALID) {
          if (this.m_curWeaponSetFlags.test(i)) set.set(mcs)
          else clr.set(mcs)
        }
      }
      const TheGlobalData = G.TheWritableGlobalData
      if (TheGlobalData) {
        if (TheGlobalData.m_forceModelsToFollowTimeOfDay) set.set(ModelConditionFlagType.MODELCONDITION_NIGHT, TheGlobalData.m_timeOfDay === TimeOfDay.TIME_OF_DAY_NIGHT ? 1 : 0)

        if (TheGlobalData.m_forceModelsToFollowWeather) set.set(ModelConditionFlagType.MODELCONDITION_SNOW, TheGlobalData.m_weather === Weather.WEATHER_SNOWY ? 1 : 0)
      }
      this.m_drawable.clearAndSetModelConditionFlags(clr, set)
    }

    for (const b of this.m_behaviors) b.onDrawableBoundToObject()
  }
  getDrawable(): Drawable | null {
    if (this.m_isDrawableBehind) this.bringDrawable()
    return this.m_drawable
  }
  // In a large battle: the object has moved, and its drawable follows when somebody asks for it, or at the end of the frame. Then also those follow who ride on it.
  private m_isAmongMoved = false
  private m_isDrawableBehind = false
  private m_areRidersBehind = false
  /** Its locomotor has turned it, and nobody has heard of it yet: the physics move it in the same frame, and once is enough. */
  private m_hasTurned = false
  private m_isTurning = false
  private noteMove(): void {
    if (this.m_isAmongMoved) return
    this.m_isAmongMoved = true
    G.TheGameLogic!.m_movedObjects.push(this)
  }
  bringDrawable(): void {
    if (this.m_isDrawableBehind && this.m_drawable) this.m_drawable.lag()
    this.m_isDrawableBehind = false
  }
  bringWhatFollows(): void {
    if (this.m_hasTurned) this.reactToTransformChange(this.getTransformMatrix(), this.getPosition(), this.getOrientation())
    this.m_isAmongMoved = false
    this.bringDrawable()
    if (this.m_areRidersBehind) this.getContain()?.containReactToTransformChange()
    this.m_areRidersBehind = false
  }
  /** What a locomotor does to turn it: a whole matrix, or an angle. */
  turn(to: Matrix3D | number): void {
    this.m_isTurning = Large.on
    if (typeof to === 'number') this.setOrientation(to)
    else this.setTransformMatrix(to)
    this.m_isTurning = false
  }
  getProducerID(): ObjectID { return this.m_producerID }
  setProducer(obj: Object | null): void { this.m_producerID = obj ? obj.getID() : ObjectID.INVALID_ID }
  getBuilderID(): ObjectID { return this.m_builderID }
  setBuilder(obj: Object | null): void { this.m_builderID = obj ? obj.getID() : ObjectID.INVALID_ID }
  enterGroup(group: AIGroup | null): void {
    // if we are in another group, remove ourselves from it first
    this.leaveGroup()

    this.m_group = group
  }
  leaveGroup(): void {
    // if we are in a group, remove ourselves from it
    if (this.m_group) {
      // to avoid recursion, set m_group to NULL before removing
      const group = this.m_group
      this.m_group = null
      group.remove(this)
    }
  }
  getGroup(): AIGroup | null {
    return this.m_group
  }
  isMobile(): boolean {
    if (this.isKindOf(KindOfType.KINDOF_IMMOBILE)) return false

    if (this.isDisabled()) return false

    return true
  }
  isAbleToAttack(): boolean {
    // For things that may or may not be able to normally attack, but are under a status condition
    if (this.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_NO_ATTACK)) return false

    // if we're contained within a transport we cannot attack unless it specifically allows us
    const containedBy = this.getContainedBy()
    if (containedBy && containedBy.getContain() && !containedBy.getContain()!.isPassengerAllowedToFire(this.getID())) return false

    // We can't fire if under construction
    if (this.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) return false

    // or being sold
    if (this.testStatus(ObjectStatusTypes.OBJECT_STATUS_SOLD)) return false

    if (this.isDisabledByType(DisabledType.DISABLED_SUBDUED)) return false // A Microwave Tank is cooking me

    //We can't fire if we, as a portable structure, are aptly disabled
    if (this.isKindOf(KindOfType.KINDOF_PORTABLE_STRUCTURE) || this.isKindOf(KindOfType.KINDOF_SPAWNS_ARE_THE_WEAPONS)) {
      if (this.isDisabledByType(DisabledType.DISABLED_HACKED) || this.isDisabledByType(DisabledType.DISABLED_EMP)) return false

      if (this.isKindOf(KindOfType.KINDOF_INFANTRY)) { // I must be a stinger soldier or similar
        for (const update of this.getBehaviorModules()) {
          const sdu = update.getSlavedUpdateInterface()
          if (sdu) {
            const slaverID = sdu.getSlaverID()
            if (slaverID !== ObjectID.INVALID_ID) {
              const slaver = G.TheGameLogic!.findObjectByID(slaverID)
              if (slaver && slaver.isDisabledByType(DisabledType.DISABLED_SUBDUED)) return false // if my stinger site is subdued, so am I
            }

            break //only expect one slavedupdate, so stop searching
          }
        }
      }
    }

    //We can't fire if all our weapons are disabled!
    //Currently, only turreted weapons can be disabled.
    //ONLY DO THIS CHECK IF OUR UNIT DOESN'T HAVE THE
    //KINDOF_CAN_ATTACK flag... nuke cannons have disabled
    //turrets when not deployed, and need to be able to attack to deploy!
    //Strategy centers can't attack when bombardment isn't active!
    let anyEnabled = false
    let anyWeapon = false
    const ai = this.getAI()
    if (ai && !this.isKindOf(KindOfType.KINDOF_CAN_ATTACK)) {
      for (let i = 0; i < WeaponSlotType.WEAPONSLOT_COUNT; i++) {
        //Find the weapon in this slot.
        const weapon = this.getWeaponInWeaponSlot(i as WeaponSlotType)
        if (!weapon) continue

        anyWeapon = true

        //We found a weapon, is it a turret?
        const tur = ai.getWhichTurretForWeaponSlot(i as WeaponSlotType, scratch)
        if (tur === WhichTurretType.TURRET_INVALID) {
          //Currently impossible to disable a non-turreted weapon, so we
          //have a non turreted weapon that is enabled. Quit.
          anyEnabled = true
          break
        }

        if (ai.isTurretEnabled(tur)) {
          //The turret is enable, meaning we have an enabled weapon. Quit.
          anyEnabled = true
          break
        }
      }
      if (anyWeapon && !anyEnabled) return false //We failed to find any active weapons.
    }

    // for certain buildings
    if (this.isKindOf(KindOfType.KINDOF_CAN_ATTACK)) return true

    // for garrisonned buildings that can attack sometimes
    if (this.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_CAN_ATTACK)) return true

    // for weaponless transports.  This will make me think I can, but I will check if I literally can by looking
    // at passenger weapons in CanAttack.
    const contain = this.getContain()
    if (contain && contain.isPassengerAllowedToFire(this.getID()) && contain.getContainCount() > 0) return true

    // if we have AI and a weapon, assume we know how to use it
    if (this.getAIUpdateInterface() !== null && this.m_weaponSet.hasAnyWeapon()) return true

    const spawnInterface = this.getSpawnBehaviorInterface()
    if (spawnInterface) {
      if (spawnInterface.canAnySlavesAttack()) return true
    }

    if (this.getTemplate()!.isEnterGuard()) return true

    return false
  }
  maskObject(mask: boolean): void {
    // set or clear the mask bit
    this.setStatus(MASK_MASKED, mask)

    //
    // when masking objects they become unselected ... we do this in any situation for
    // any player cause you aren't allowed to select masked objects, if the object is not
    // selected (ie, belongs to another player) it's no big deal cause it won't be selected
    // anyway
    //
    // A PlayerMaskType has 16 bits.
    if (mask) G.TheGameLogic!.deselectObject(this, ~this.getControllingPlayer()!.getPlayerMask() & 0xffff, true)
  }
  checkAndDetonateBoobyTrap(victim: Object | null): boolean {
    if (!this.testStatus(ObjectStatusTypes.OBJECT_STATUS_BOOBY_TRAPPED)) return false

    const filters = [new PartitionFilterAcceptByKindOf(KINDOFMASK_BOOBY_TRAP, KINDOFMASK_NONE), new PartitionFilterSameMapStatus(this)]

    const iter = G.ThePartitionManager!.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(
      this.getPosition(), fround(BOOBY_TRAP_SCAN_RANGE + this.getGeometryInfo().getBoundingCircleRadius()),
      DistanceCalculationType.FROM_CENTER_2D, filters, IterOrderType.ITER_SORTED_NEAR_TO_FAR)!

    let ourBoobyTrap: Object | null = null
    for (let other = iter.first(); other; other = iter.next()) {
      // Sticky bombs call the thing they are on their producer for just such an occasion
      if (other.getProducerID() === this.getID()) {
        ourBoobyTrap = other
        break
      }
    }
    iter.destroy()

    if (ourBoobyTrap) {
      const update = ourBoobyTrap.findUpdateModule(key_StickyBombUpdate.key()) as StickyBombUpdate | null
      if (update) {
        if (victim && ourBoobyTrap.getControllingPlayer()!.getRelationship(victim.getTeam()) === Relationship.ALLIES) return false // Friends don't touch friends boobies.

        update.detonate()
        return true // Booby Trapped status will be cleared by stickybomb, as they set it
      }
    }

    return false
  }
  isDestroyed(): boolean { return this.m_status.test(ObjectStatusTypes.OBJECT_STATUS_DESTROYED) }
  isAirborneTarget(): boolean { return this.m_status.test(ObjectStatusTypes.OBJECT_STATUS_AIRBORNE_TARGET) }
  isUsingAirborneLocomotor(): boolean {
    return this.m_ai !== null && this.m_ai.getCurLocomotor() !== null && (this.m_ai.getCurLocomotor()!.getLegalSurfaces() & LocomotorSurfaceType.LOCOMOTORSURFACE_AIR) !== 0
  }
  onCapture(oldOwner: Player | null, newOwner: Player | null): void {
    // Everybody dhills when they captured so they don't keep doing something the new player might not want him to be doing
    // A closed fault: whoever gets the units of an ally who gives up gets them all idle, hackers too.
    const isGiven = Pro.repairs !== 0 && oldOwner!.getRelationship(newOwner!.getDefaultTeam()) === Relationship.ALLIES
    if (this.getAIUpdateInterface() && oldOwner !== newOwner && !isGiven) this.getAIUpdateInterface()!.aiIdle(CommandSourceType.CMD_FROM_AI)

    // this gets the new owner some points
    newOwner!.getScoreKeeper()!.addObjectCaptured(this)

    // rip through the behavior modules and call the onCapture for any modules that care
    for (const module of this.m_behaviors) module.onCapture(oldOwner, newOwner)

    //
    // We have to undo our look for the old team and redo it for the new.
    // onCapture is used now, so it better be called after ownership changes and not before.
    //
    this.handlePartitionCellMaintenance()

    // Design needs the player to be able to sell buildings he steals from the AI's build list, and this is the
    // easiest fix.  The only snafu would be a key building build listed by the AI that the player can capture
    // and the AI tries to capture back but needs to not sell.  In that case, a Cinematic Unsellable version
    // of the building needs to be made.  This fix has been okayed as the most non-lethal in November.
    this.clearScriptStatus(ObjectScriptStatusBit.OBJECT_STATUS_SCRIPT_UNSELLABLE)

    // mark the command bar to redraw
    G.TheControlBar!.markUIDirty()

    if (oldOwner !== newOwner && newOwner!.isSkirmishAIPlayer()) {
      // The skirmish ai doesn't know what to do with captured faction buildings except sell them.
      if (this.isFactionStructure()) G.TheBuildAssistant!.sellObject(this)
    }
  }
  onDie(damageInfo: DamageInfo | null): void {
    this.checkAndDetonateBoobyTrap(null) // Already dying, so no need to handle death case of explosion

    const selfInflicted = damageInfo!.in.m_sourceID === this.getID()

    // FIRST, call our die modules.
    for (const d of this.m_behaviors) {
      const die = d.getDie()
      if (die) die.onDie(damageInfo)
    }
    // A closed fault: some have no end for some kinds of death, as by being crushed, and lie there for ever, as an obstacle that nobody can destroy.
    if (Pro.repairs && isLeftLying(this, damageInfo)) G.TheGameLogic!.destroyObject(this)

    // When objects die we remove from the radar as they're really not interesting anymore
    if (this.m_radarData) G.TheRadar!.removeObject(this)

    // Just in case I have been sporting one of thise fancy Terrain Decals,
    //I naturally lose it now, because I'm dead.
    const draw = this.getDrawable()
    if (draw) draw.setTerrainDecalFadeTarget(0, fround(-0.03)) //fade...

    // objects that were spawned from something, need to tell their spawner that they have died
    const spawner = G.TheGameLogic!.findObjectByID(this.getProducerID())
    if (spawner) {
      // get the spawn behavior interface of the spawner
      const spawnerBehavior = spawner.getSpawnBehaviorInterface()
      if (spawnerBehavior) spawnerBehavior.onSpawnDeath(this.getID(), damageInfo)
    }

    this.handlePartitionCellMaintenance()
    if (this.m_team) this.m_team.notifyTeamOfObjectDeath()
    if (RTS.GENERALS) this.playSoundOfDeath(damageInfo!.in.m_deathType)

    if (this.isLocallyControlled() && !selfInflicted) { // wasLocallyControlled? :-)
      if (this.isKindOf(KindOfType.KINDOF_STRUCTURE) && this.isKindOf(KindOfType.KINDOF_MP_COUNT_FOR_VICTORY)) {
        G.TheEva!.setShouldPlay(EvaMessage.EVA_BuldingLost)
      } else if (this.isKindOf(KindOfType.KINDOF_INFANTRY) || this.isKindOf(KindOfType.KINDOF_VEHICLE)) {
        G.TheEva!.setShouldPlay(EvaMessage.EVA_UnitLost)
        //Create a fake radar event so the user can use the spacebar to quickly jump to this!
        G.TheRadar!.tryEvent(RadarEventType.RADAR_EVENT_FAKE, this.getPosition())
      }
    }

    // This call won't do anything if we aren't actually in the list.
    //Kris: Added NULL check to prevent crash with combat bikes & their riders getting deleted on exit.
    if (this.getControllingPlayer()) G.TheInGameUI!.removeIdleWorker(this, this.getControllingPlayer()!.getPlayerIndex())

    //When a GLA hole is in the process of rebuilding, and that rebuild is lost, we need to
    //tell anyone attacking it to transfer the attack to the hole that still exists.
    if (!RTS.GENERALS && this.testStatus(ObjectStatusTypes.OBJECT_STATUS_RECONSTRUCTING)) {
      const hole = G.TheGameLogic!.findObjectByID(this.getProducerID())
      if (hole) {
        // set the information in the hole about what to build
        const rhbi = RebuildHoleBehavior.getRebuildHoleBehaviorInterfaceFromObject(hole)

        // start the rebuild process
        if (rhbi) rhbi.startRebuildProcess(this.getTemplate(), this.getID())

        //Transfer any attackers from the destroyed building to the hole.
        for (let obj = G.TheGameLogic!.getFirstObject(); obj; obj = obj.getNextObject()) {
          const ai = obj.getAI()
          if (!ai) continue

          ai.transferAttack(this.getID(), hole.getID())
        }
      }
    }
  }
  /** Object::onDie of Generals. Zero Hour has the sounds in its effects. */
  private playSoundOfDeath(deathType: DeathType): void {
    const tmplate = this.getTemplate()!
    let deathSound = tmplate.getAudio(TTAUDIO_soundDie)
    // If we were killed by fire, or by poison, we should play those die sounds instead of the usual sound
    if (deathType === DeathType.DEATH_BURNED) deathSound = tmplate.getAudio(TTAUDIO_soundDieFire)
    else if (deathType === DeathType.DEATH_POISONED || deathType === DeathType.DEATH_POISONED_BETA) deathSound = tmplate.getAudio(TTAUDIO_soundDieToxin)

    // If we didn't actually have a specialized die sound we should use the generic death sound
    if (!G.TheAudio!.isValidAudioEvent(deathSound)) deathSound = tmplate.getAudio(TTAUDIO_soundDie)

    // Use the position. Next frame, when this unit is gone, this sound will be clipped because we can no longer automatically find its position. - jkmcd
    deathSound = deathSound.clone()
    deathSound.setPosition(this.getPosition())
    deathSound.setPlayerIndex(this.getControllingPlayer()?.getPlayerIndex() ?? 0)
    G.TheAudio!.addAudioEvent(deathSound)
  }
  attemptDamage(damageInfo: DamageInfo | null): void {
    if (Pro.truce !== 0 && isHarmForbidden(this, damageInfo!)) return
    const body = this.getBodyModule()
    if (body) body.attemptDamage(damageInfo)

    const { in: in_, out } = damageInfo!

    // Process any shockwave forces that might affect this object due to the incurred damage
    if (in_.m_shockWaveAmount > 0 && in_.m_shockWaveRadius > 0) {
      const behavior = this.getPhysics()
      if (behavior && this.isAirborneTarget() === false && !this.isKindOf(KindOfType.KINDOF_PROJECTILE)) {
        // Calculate the shockwave taperoff amount due to distance from ground zero
        const shockWaveScalar = in_.m_shockWaveVector.length()
        const relativeDistance = fround(shockWaveScalar / in_.m_shockWaveRadius)
        const distanceFromCenter = 1 < relativeDistance ? 1 : relativeDistance
        const distanceTaper = fround(distanceFromCenter * fround(1 - in_.m_shockWaveTaperOff))
        const shockTaperMult = fround(1 - distanceTaper)

        // Set up the shockwave force to use apply on object
        const shockWaveForce = in_.m_shockWaveVector.clone()
        shockWaveForce.normalize()
        shockWaveForce.scale(fround(in_.m_shockWaveAmount * shockTaperMult))
        shockWaveForce.z = shockWaveForce.length() // Apply up force equal to the lateral force for dramatic effect

        // Apply the shock to the object
        behavior.applyShock(shockWaveForce)

        // Add random rotation to the object for drama
        behavior.applyRandomRotation()

        // Set stunned state due to the shock for the object
        behavior.setStunned(true)

        this.setModelConditionState(ModelConditionFlagType.MODELCONDITION_STUNNED_FLAILING)
      }
    }

    this.getDrawable()?.noteHit(in_.m_damageType, out.m_actualDamageDealt)

    //
    // if actual damage occurred, and this is an object owned by the local player we
    // might do a radar event for under attack. Note that we do not even try
    // to do radar events for DAMAGE_PENALTY as that damage type is a type of damage
    // that occurs with explicit player knowledge
    //
    if (
      out.m_actualDamageDealt > 0 &&
      in_.m_damageType !== DamageType.DAMAGE_PENALTY &&
      in_.m_damageType !== DamageType.DAMAGE_HEALING &&
      this.getControllingPlayer() &&
      (in_.m_sourcePlayerMask & this.getControllingPlayer()!.getPlayerMask()) === 0 &&
      this.m_radarData !== null &&
      this.getControllingPlayer() === G.ThePlayerList!.getLocalPlayer()
    ) {
      G.TheRadar!.tryUnderAttackEvent(this)
    }
  }
  attemptHealing(amount: number, source: Object | null): void {
    const body = this.getBodyModule()
    if (body) {
      const damageInfo = new DamageInfo()
      damageInfo.in.m_damageType = DamageType.DAMAGE_HEALING
      damageInfo.in.m_deathType = DeathType.DEATH_NONE
      damageInfo.in.m_sourceID = source ? source.getID() : ObjectID.INVALID_ID
      damageInfo.in.m_amount = amount
      body.attemptHealing(damageInfo)
    }
  }
  attemptHealingFromSoleBenefactor(amount: number, source: Object | null, duration: number): boolean {
    // for the non-stacking healers like ambulance and propaganda

    if (!source) return false // sanity

    const now = G.TheGameLogic!.getFrame()
    const id = source.getID()

    // Either it is ok to accept healing from any who offer or this is my guy, calling again
    if (now > this.m_soleHealingBenefactorExpirationFrame || this.m_soleHealingBenefactorID === id) {
      this.m_soleHealingBenefactorID = id
      this.m_soleHealingBenefactorExpirationFrame = (now + duration) >>> 0

      const body = this.getBodyModule()
      if (body) {
        const damageInfo = new DamageInfo()
        damageInfo.in.m_damageType = DamageType.DAMAGE_HEALING
        damageInfo.in.m_deathType = DeathType.DEATH_NONE
        damageInfo.in.m_sourceID = source ? source.getID() : ObjectID.INVALID_ID
        damageInfo.in.m_amount = amount
        body.attemptHealing(damageInfo)
      }

      return true
    }

    return false
  }
  getSoleHealingBenefactor(): ObjectID {
    const now = G.TheGameLogic!.getFrame()
    if (now > this.m_soleHealingBenefactorExpirationFrame) return ObjectID.INVALID_ID

    return this.m_soleHealingBenefactorID
  }
  estimateDamage(damageInfo: DamageInfoInput): number {
    const body = this.getBodyModule()
    if (body) return body.estimateDamage(damageInfo)

    return 0
  }
  kill(damageType: DamageType = DamageType.DAMAGE_UNRESISTABLE, deathType: DeathType = DeathType.DEATH_NORMAL): void {
    const damageInfo = new DamageInfo()

    // Do unmodifiable damage equal to their max health to kill.
    damageInfo.in.m_damageType = damageType
    damageInfo.in.m_deathType = deathType
    damageInfo.in.m_sourceID = ObjectID.INVALID_ID
    damageInfo.in.m_amount = this.getBodyModule()!.getMaxHealth()
    damageInfo.in.m_kill = !RTS.GENERALS // Triggers object to die no matter what.
    this.attemptDamage(damageInfo)
  }
  healCompletely(): void { this.attemptHealing(HUGE_DAMAGE_AMOUNT, null) }
  notifySubdualDamage(amount: number): void {
    if (this.m_subdualDamageHelper) this.m_subdualDamageHelper.notifySubdualDamage(amount)

    // If we are gaining subdual damage, we are slowly tinting
    if (this.getDrawable()) {
      if (amount > 0) this.getDrawable()!.setTintStatus(TintStatus.TINT_STATUS_GAINING_SUBDUAL_DAMAGE)
      else this.getDrawable()!.clearTintStatus(TintStatus.TINT_STATUS_GAINING_SUBDUAL_DAMAGE)
    }
  }
  doStatusDamage(status: ObjectStatusTypes, duration: number): void {
    if (this.m_statusDamageHelper) this.m_statusDamageHelper.doStatusDamage(status, duration)
  }
  doTempWeaponBonus(status: WeaponBonusConditionType, duration: number): void {
    if (this.m_tempWeaponBonusHelper) this.m_tempWeaponBonusHelper.doTempWeaponBonus(status, duration)
  }
  scoreTheKill(victim: Object | null): void {
    // Do stuff that has nothing to do with experience points here, like tell our Player we killed something
    const victimController = victim!.getControllingPlayer()
    // if the other player is not a playable side (i.e. they are civilian, observer, whatever)
    // we shouldn't count the kill.
    if (victimController!.isPlayableSide() === false) return

    if (victim!.isKindOf(KindOfType.KINDOF_IGNORED_IN_GUI)) return

    const controller = this.getControllingPlayer()

    if (victimController) victimController.getScoreKeeper()!.addObjectLost(victim)

    const r = this.getRelationship(victim)
    if (r !== Relationship.ENEMIES) return

    // Don't count kills that I do on my own buildings or units, cause thats just silly.
    if (controller === victimController) return
    noteShot(this, victim!)

    if (controller) {
      controller.getScoreKeeper()!.addObjectDestroyed(victim)
      controller.addSkillPointsForKill(this, victim)
      controller.doBountyForKill(this, victim)
    }

    // Now handle experience, if we can gain any
    if (this.m_experienceTracker && this.m_experienceTracker.isAcceptingExperiencePoints()) {
      // srj sez: per dustin, no experience (et al) for killing things under construction.
      if (!victim!.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) {
        const experienceValue = victim!.getExperienceTracker()!.getExperienceValue(this)
        this.getExperienceTracker()!.addExperiencePoints(experienceValue)
      }
    }
  }
  onVeterancyLevelChanged(oldLevel: VeterancyLevel, newLevel: VeterancyLevel, provideFeedback: boolean = true): void {
    this.updateUpgradeModules()

    const up = G.TheUpgradeCenter!.findVeterancyUpgrade(newLevel)
    if (up) this.giveUpgrade(up)

    const body = this.getBodyModule()
    if (body) body.onVeterancyLevelChanged(oldLevel, newLevel, provideFeedback)

    let hideAnimationForStealth = false
    if (
      !this.isLocallyControlled() &&
      this.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED) &&
      (RTS.GENERALS || !this.testStatus(ObjectStatusTypes.OBJECT_STATUS_DETECTED) && !this.testStatus(ObjectStatusTypes.OBJECT_STATUS_DISGUISED))
    ) {
      hideAnimationForStealth = true
    }

    let doAnimation = !hideAnimationForStealth && newLevel > oldLevel && !this.isKindOf(KindOfType.KINDOF_IGNORED_IN_GUI) // First, we plan to do the animation if the level went up

    switch (newLevel) {
      case VeterancyLevel.LEVEL_REGULAR:
        this.clearWeaponSetFlag(WeaponSetType.WEAPONSET_VETERAN)
        this.clearWeaponSetFlag(WeaponSetType.WEAPONSET_ELITE)
        this.clearWeaponSetFlag(WeaponSetType.WEAPONSET_HERO)
        this.clearWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_VETERAN)
        this.clearWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_ELITE)
        this.clearWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_HERO)
        doAnimation = false // ... but not if somehow up to Regular
        break
      case VeterancyLevel.LEVEL_VETERAN:
        this.setWeaponSetFlag(WeaponSetType.WEAPONSET_VETERAN)
        this.clearWeaponSetFlag(WeaponSetType.WEAPONSET_ELITE)
        this.clearWeaponSetFlag(WeaponSetType.WEAPONSET_HERO)
        this.setWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_VETERAN)
        this.clearWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_ELITE)
        this.clearWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_HERO)
        break
      case VeterancyLevel.LEVEL_ELITE:
        this.clearWeaponSetFlag(WeaponSetType.WEAPONSET_VETERAN)
        this.setWeaponSetFlag(WeaponSetType.WEAPONSET_ELITE)
        this.clearWeaponSetFlag(WeaponSetType.WEAPONSET_HERO)
        this.clearWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_VETERAN)
        this.setWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_ELITE)
        this.clearWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_HERO)
        break
      case VeterancyLevel.LEVEL_HEROIC:
        this.clearWeaponSetFlag(WeaponSetType.WEAPONSET_VETERAN)
        this.clearWeaponSetFlag(WeaponSetType.WEAPONSET_ELITE)
        this.setWeaponSetFlag(WeaponSetType.WEAPONSET_HERO)
        this.clearWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_VETERAN)
        this.clearWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_ELITE)
        this.setWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_HERO)
        break
    }

    if (doAnimation && G.TheGameLogic!.getDrawIconUI() && provideFeedback) {
      const TheGlobalData = G.TheWritableGlobalData!
      if (G.TheAnim2DCollection && TheGlobalData.m_levelGainAnimationName !== '') {
        const animTemplate = G.TheAnim2DCollection.findTemplate(TheGlobalData.m_levelGainAnimationName)

        const pos = this.getPosition()!.clone()
        pos.add(this.m_healthBoxOffset)

        G.TheInGameUI!.addWorldAnimation(
          animTemplate, pos, WorldAnimationOptions.WORLD_ANIM_FADE_ON_EXPIRE,
          TheGlobalData.m_levelGainAnimationDisplayTimeInSeconds, TheGlobalData.m_levelGainAnimationZRisePerSecond)
      }

      const soundToPlay = G.TheAudio!.getMiscAudio()!.m_unitPromoted.clone()
      soundToPlay.setObjectID(this.getID())
      G.TheAudio!.addAudioEvent(soundToPlay)
    }
  }
  getExperienceTracker(): ExperienceTracker | null { return this.m_experienceTracker }
  getVeterancyLevel(): VeterancyLevel { return this.m_experienceTracker ? this.m_experienceTracker.getVeterancyLevel() : VeterancyLevel.LEVEL_REGULAR }
  getName(): string { return this.m_name }
  setName(newName: string): void { this.m_name = newName }
  getTeam(): Team | null { return this.m_team }
  setTeam(team: Team | null): void {
    // In order to prevent spawning useful units for a player after he dies, we
    // just assign objects to the neutral player if we try to misbehave.
    if (team && !team.getControllingPlayer()!.isPlayerActive()) team = G.ThePlayerList!.getNeutralPlayer()!.getDefaultTeam()

    this.setTemporaryTeam(team)
    this.m_originalTeamName = this.m_team ? this.m_team.getName() : ''
  }
  setTemporaryTeam(team: Team | null): void {
    const restoring = false
    this.setOrRestoreTeam(team, restoring)
  }
  getControllingPlayer(): Player | null {
    const myTeam = this.getTeam()
    if (myTeam) return myTeam.getControllingPlayer()

    return null
  }
  getRelationship(that: Object | null): Relationship {
    const myTeam = this.getTeam()

    if (myTeam && that) {
      if (this.getIsUndetectedDefector()) return Relationship.NEUTRAL // so my AI does not give away my position by auto acquire
      else if (that.getIsUndetectedDefector()) return Relationship.ALLIES // so I treat undetecteddefectors like they were my very own
      else return myTeam.getRelationship(that.getTeam())
    }

    return Relationship.NEUTRAL
  }
  getIndicatorColor(): number {
    if (this.m_indicatorColor === 0) {
      const myTeam = this.getTeam()
      if (myTeam) {
        const p = myTeam.getControllingPlayer()
        if (p) return p.getPlayerColor()
      }
      return GameMakeColor(0, 0, 0, 255)
    } else {
      return this.m_indicatorColor
    }
  }
  getNightIndicatorColor(): number {
    if (this.m_indicatorColor === 0) {
      const myTeam = this.getTeam()
      if (myTeam) {
        const p = myTeam.getControllingPlayer()
        if (p) return p.getPlayerNightColor()
      }
      return GameMakeColor(0, 0, 0, 255)
    } else {
      return this.m_indicatorColor
    }
  }
  hasCustomIndicatorColor(): boolean { return this.m_indicatorColor !== 0 }
  setCustomIndicatorColor(c: number): void {
    if (this.m_indicatorColor !== c) {
      this.m_indicatorColor = c
      if (this.m_drawable) this.m_drawable.changedTeam()
    }
  }
  removeCustomIndicatorColor(): void { this.setCustomIndicatorColor(0) }
  isLocallyControlled(): boolean { return this.getControllingPlayer() === G.ThePlayerList!.getLocalPlayer() }
  isNeutralControlled(): boolean { return this.getControllingPlayer() === G.ThePlayerList!.getNeutralPlayer() }
  getIsUndetectedDefector(): boolean { return (this.m_privateStatus & UNDETECTED_DEFECTOR) !== 0 }
  friend_setUndetectedDefector(status: boolean): void {
    if (status) this.m_privateStatus |= UNDETECTED_DEFECTOR
    else this.m_privateStatus &= ~UNDETECTED_DEFECTOR
  }
  isOffMap(): boolean { return (this.m_privateStatus & OFF_MAP) !== 0 }
  isCaptured(): boolean { return (this.m_privateStatus & CAPTURED) !== 0 }
  setCaptured(isCaptured: boolean): void {
    if (isCaptured) this.m_privateStatus |= CAPTURED
    else this.m_privateStatus &= ~CAPTURED

    // No need to see if we should skip updates, this flag has no effect on skipping updates.
  }
  getGeometryInfo(): GeometryInfo { return this.m_geometryInfo }
  setGeometryInfo(geom: GeometryInfo): void {
    this.m_geometryInfo.assign(geom)
    if (this.m_partitionData) {
      // if our geometry changes, we unregister and re-register with the partitionmgr
      // so that our size gets updated appropriately. this shouldn't be a problem
      // unless setGeometryInfo gets called frequently. (srj)
      G.ThePartitionManager!.unRegisterObject(this)
      G.ThePartitionManager!.registerObject(this)
    }

    if (this.m_drawable) this.m_drawable.reactToGeometryChange()
  }
  setGeometryInfoZ(newZ: number): void {
    // A Z change only does not need to un/register with the PartitionManager
    this.m_geometryInfo.setMaxHeightAbovePosition(newZ)

    if (this.m_drawable) this.m_drawable.reactToGeometryChange()
  }
  onCollide(other: Object | null, loc: Coord3D | null, normal: Coord3D | null): void {
    for (const collide of this.m_interfaces.m_collide) {
      // check each time thru the loop, in case a collide module sets it
      if (this.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_NO_COLLISIONS)) break
      collide.onCollide(other, loc, normal)
    }
  }
  getCarrierDeckHeight(): number {
    const producer = G.TheGameLogic!.findObjectByID(this.getProducerID())
    if (producer) {
      // Find a parking place behavior.
      for (const i of producer.getBehaviorModules()) {
        const pp = i.getParkingPlaceBehaviorInterface()
        if (pp) return pp.getLandingDeckHeightOffset()
      }
    }
    return 0
  }
  areModulesReady(): boolean { return this.m_modulesReady }
  private addBehavior(b: BehaviorModule): void {
    this.m_behaviors.push(b)
    this.m_interfaces.add(b)
  }
  /** No null at the end: `for (BehaviorModule** m = obj->getBehaviorModules(); *m; ++m)` is `for (const m of obj.getBehaviorModules())`. */
  getBehaviorModules(): BehaviorModule[] { return this.m_behaviors }
  getBodyModule(): BodyModuleInterface | null { return this.m_body }
  getContain(): ContainModuleInterface | null { return this.m_contain }
  getStealth(): StealthUpdate | null { return this.m_stealth }
  getSpawnBehaviorInterface(): SpawnBehaviorInterface | null { return this.m_interfaces.m_spawnBehavior }
  getProjectileUpdateInterface(): ProjectileUpdateInterface | null {
    for (const m of this.m_behaviors) {
      const pui = m.getProjectileUpdateInterface()
      if (pui) return pui
    }
    return null
  }
  getAIUpdateInterface(): AIUpdateInterface | null { return this.m_ai }
  getAI(): AIUpdateInterface | null { return this.m_ai }
  getPhysics(): PhysicsBehavior | null { return this.m_physics }
  topple(toppleDirection: Coord3D | null, toppleSpeed: number, options: number): void {
    const toppleUpdate = this.findModule(key_ToppleUpdate.key()) as ToppleUpdate | null
    if (toppleUpdate && toppleUpdate.isAbleToBeToppled()) {
      // apply the topple force
      toppleUpdate.applyTopplingForce(toppleDirection, toppleSpeed, options)
    }
  }
  findUpdateModule(key: NameKeyType): UpdateModule | null { return this.findModule(key) as UpdateModule | null }
  findDamageModule(key: NameKeyType): DamageModule | null { return this.findModule(key) as DamageModule | null }
  isSalvageCrate(): boolean {
    for (const collide of this.m_interfaces.m_collide) if (collide.isSalvageCrateCollide()) return true
    return false
  }
  getProductionUpdateInterface(): ProductionUpdateInterface | null { return this.m_interfaces.m_productionUpdate }
  getDockUpdateInterface(): DockUpdateInterface | null {
    for (const u of this.m_behaviors) {
      const dock = u.getDockUpdateInterface()
      if (dock !== null) return dock
    }

    return null
  }
  findSpecialPowerModuleInterface(type: SpecialPowerType): SpecialPowerModuleInterface | null {
    for (const sp of this.m_interfaces.m_specialPower) {
      const spTemplate = sp.getSpecialPowerTemplate()
      if ((spTemplate && spTemplate.getSpecialPowerType() === type) || type === SpecialPowerType.SPECIAL_INVALID) return sp
    }
    return null
  }
  /** Whether one of its powers is a shortcut, allowed or not: its modules stay as they are. */
  hasShortcutPower(): boolean { return (this.m_hasShortcutPower ??= this.m_interfaces.m_specialPower.some(power => power.getSpecialPowerTemplate()?.isShortcutPower())) }
  private m_hasShortcutPower: boolean | undefined = undefined
  findAnyShortcutSpecialPowerModuleInterface(): SpecialPowerModuleInterface | null {
    for (const sp of this.m_interfaces.m_specialPower) {
      const spTemplate = sp.getSpecialPowerTemplate()
      if (spTemplate && spTemplate.isShortcutPower() && !isPowerForbidden(this, spTemplate)) return sp
    }
    return null
  }
  findSpecialAbilityUpdate(type: SpecialPowerType): SpecialAbilityUpdate | null {
    for (const spInterface of this.m_interfaces.m_specialPowerUpdate) {
      if (spInterface.isSpecialAbility()) {
        const spUpdate = spInterface as unknown as SpecialAbilityUpdate
        if (spUpdate.getSpecialPowerType() === type) return spUpdate
      }
    }

    return null
  }
  findSpecialPowerCompletionDie(): SpecialPowerCompletionDie | null {
    return this.findModule(key_SpecialPowerCompletionDie.key()) as SpecialPowerCompletionDie | null
  }
  /** Simply find the special power module that is currently allowing plotting of positions to target. */
  findSpecialPowerWithOverridableDestinationActive(_type: SpecialPowerType = SpecialPowerType.SPECIAL_INVALID): SpecialPowerUpdateInterface | null {
    for (const spInterface of this.m_interfaces.m_specialPowerUpdate) if (spInterface.doesSpecialPowerHaveOverridableDestinationActive()) return spInterface
    return null
  }
  /** Simply find the special power module that is potentially allowed to plot positions to target. */
  findSpecialPowerWithOverridableDestination(_type: SpecialPowerType = SpecialPowerType.SPECIAL_INVALID): SpecialPowerUpdateInterface | null {
    for (const spInterface of this.m_interfaces.m_specialPowerUpdate) if (spInterface.doesSpecialPowerHaveOverridableDestination()) return spInterface
    return null
  }
  getCountermeasuresBehaviorInterface(): CountermeasuresBehaviorInterface | null {
    for (const i of this.getBehaviorModules()) {
      const cbi = i.getCountermeasuresBehaviorInterface()
      if (cbi) return cbi
    }
    return null
  }
  /** The field itself, where the C++ gives a copy: who changes it, or keeps it while the object lives on, makes a clone(). */
  getStatusBits(): ObjectStatusMaskType { return this.m_status }
  testStatus(bit: ObjectStatusTypes): boolean { return this.m_status.test(bit) }
  setStatus(objectStatus: ObjectStatusMaskType, set: boolean = true): void {
    const oldStatus = scratchStatus.assign(this.m_status)
    const wasUnderConstruction = oldStatus.test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)

    if (set) this.m_status.set_BitFlags(objectStatus)
    else this.m_status.clear_BitFlags(objectStatus)

    if (!this.m_status.equals(oldStatus)) {
      if (set && objectStatus.test(ObjectStatusTypes.OBJECT_STATUS_REPULSOR) && this.m_repulsorHelper !== null) {
        // Damaged repulsable civilians scare (repulse) other civs, but only
        // for a short amount of time... use the repulsor helper to turn off repulsion shortly.
        this.m_repulsorHelper.sleepUntil((G.TheGameLogic!.getFrame() + 2 * LOGICFRAMES_PER_SECOND) >>> 0)
      }

      if (objectStatus.test(ObjectStatusTypes.OBJECT_STATUS_STEALTHED) || objectStatus.test(ObjectStatusTypes.OBJECT_STATUS_DETECTED) || objectStatus.test(ObjectStatusTypes.OBJECT_STATUS_DISGUISED)) {
        // Kris: Aug 20, 2003
        // When any of the three key status bits for stealth go on or off, then handle partition updates for vision.
        if (this.getTemplate()!.getShroudRevealToAllRange() > 0) this.handlePartitionCellMaintenance()
      }

      // when an object's construction status changes, it needs to have its partition data updated,
      // in order to maintain the shroud correctly.
      if (this.m_status.test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION) !== wasUnderConstruction) {
        // CHECK FOR MINES, AND DETONATE THEM NOW
        const iter = G.ThePartitionManager!.iteratePotentialCollisions(this.getPosition(), this.getGeometryInfo(), this.getOrientation())!
        for (let them = iter.first(); them; them = iter.next()) {
          if (them.isKindOf(KindOfType.KINDOF_MINE)) {
            // DETONATE ANY ENEMY MINES, OR DELETE FRIENDLY ONES
            const r = this.getRelationship(them)
            if (r === Relationship.ENEMIES) them.kill() // detonate mine
            else G.TheGameLogic!.destroyObject(them)
          }
        }

        if (this.m_partitionData) this.m_partitionData.makeDirty(true)
        iter.destroy()
      }
    }
  }
  clearStatus(objectStatus: ObjectStatusMaskType): void { this.setStatus(objectStatus, false) }
  updateUpgradeModules(): void {
    if (!RTS.GENERALS && this.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) return // No upgrade can run if we are under construction.  The three places that clear UnderConstruction will re-update us.

    if (!RTS.GENERALS && this.testStatus(ObjectStatusTypes.OBJECT_STATUS_DESTROYED)) return // Patch 1.03 -- Fixes crash when you upgrade a fake GLA command center to a real one if (toxic or demo).

    if (this.getControllingPlayer() === null) return // This can only happen in game teardown.  No upgrades for you without a player.  Weird crashes are bad.

    const playerMask = this.getControllingPlayer()!.getCompletedUpgradeMask()
    const objectMask = this.getObjectCompletedUpgradeMask()
    const maskToCheck = playerMask.clone()
    maskToCheck.set_BitFlags(objectMask)
    // We need to add in all of the already owned upgrades to handle "AND" requiring upgrades.
    // We combine all the masks in case someone has a Object AND Player combination

    for (const module of this.m_behaviors) {
      const upgrade = module.getUpgrade()
      if (!upgrade) continue

      if (!upgrade.isAlreadyUpgraded()) upgrade.attemptUpgrade(maskToCheck)
    }
  }
  /** The field itself, as in the reference. Electronic Arts' code gives a copy. */
  getObjectCompletedUpgradeMask(): UpgradeMaskType { return this.m_objectUpgradesCompleted }
  forceRefreshSubObjectUpgradeStatus(): void {
    for (const module of this.m_behaviors) {
      const upgrade = module.getUpgrade()
      if (!upgrade) continue

      if (upgrade.isSubObjectsUpgrade()) upgrade.forceRefreshUpgrade()
    }
  }
  testScriptStatusBit(b: ObjectScriptStatusBit): boolean { return (this.m_scriptStatus & b) !== 0 }
  setScriptStatus(bit: ObjectScriptStatusBit, set: boolean = true): void {
    const oldScriptStatus = this.m_scriptStatus

    if (set) this.m_scriptStatus |= bit
    else this.m_scriptStatus &= ~bit

    if (this.m_scriptStatus !== oldScriptStatus) {
      const { OBJECT_STATUS_SCRIPT_DISABLED, OBJECT_STATUS_SCRIPT_UNPOWERED } = ObjectScriptStatusBit
      if ((this.m_scriptStatus & OBJECT_STATUS_SCRIPT_DISABLED) !== (oldScriptStatus & OBJECT_STATUS_SCRIPT_DISABLED)) {
        // if an object becomes disabled or unpowered, then you have to update its partition data because it will
        // change how far it can see.
        if (this.m_partitionData) this.m_partitionData.makeDirty(true)
        if (this.m_scriptStatus & OBJECT_STATUS_SCRIPT_DISABLED) this.setDisabled(DisabledType.DISABLED_SCRIPT_DISABLED) // I am now disabled, so tell the main game engine!
        else this.clearDisabled(DisabledType.DISABLED_SCRIPT_DISABLED) // I am no longer disabled, so tell the main game engine!
      }
      if ((this.m_scriptStatus & OBJECT_STATUS_SCRIPT_UNPOWERED) !== (oldScriptStatus & OBJECT_STATUS_SCRIPT_UNPOWERED)) {
        if (this.m_partitionData) this.m_partitionData.makeDirty(true)
        if (this.m_scriptStatus & OBJECT_STATUS_SCRIPT_UNPOWERED) this.setDisabled(DisabledType.DISABLED_SCRIPT_UNDERPOWERED) // I am now underpowered, so tell the main game engine!
        else this.clearDisabled(DisabledType.DISABLED_SCRIPT_UNDERPOWERED) // I am no longer undperpowered, so tell the main game engine!
      }
    }
  }
  clearScriptStatus(bit: ObjectScriptStatusBit): void { this.setScriptStatus(bit, false) }
  setSelectable(selectable: boolean): void {
    this.m_isSelectable = selectable
    if (this.m_drawable) this.m_drawable.setSelectable(selectable)
  }
  isSelectable(): boolean {
    if (this.getTemplate()!.isKindOf(KindOfType.KINDOF_ALWAYS_SELECTABLE)) return true

    if (RTS.GENERALS && this.isKindOf(KindOfType.KINDOF_DRONE)) return false

    if (this.m_isSelectable && !this.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNSELECTABLE) && !this.isEffectivelyDead()) return true

    return false
  }
  isMassSelectable(): boolean { return this.isSelectable() && !this.isKindOf(KindOfType.KINDOF_STRUCTURE) }
  setFormationID(id: FormationID): void { this.m_formationID = id }
  getFormationID(): FormationID { return this.m_formationID }
  setFormationOffset(offset: Coord2D): void { this.m_formationOffset.set(offset) }
  getFormationOffset(offset: Coord2D | null): void { offset!.set(this.m_formationOffset) }
  getHealthBoxPosition(pos: Coord3D): void {
    pos.set(this.getPosition()!)
    pos.z = fround(pos.z + fround(this.getGeometryInfo().getMaxHeightAbovePosition() + 10))
    pos.add(this.m_healthBoxOffset)

    // this needs to get moved to the mobspawnerupdate
    if (this.isKindOf(KindOfType.KINDOF_MOB_NEXUS)) pos.z = fround(pos.z + 20)
  }
  getHealthBoxDimensions(healthBoxHeight: Ref<number>, healthBoxWidth: Ref<number>): boolean {
    if (this.isKindOf(KindOfType.KINDOF_IGNORED_IN_GUI)) {
      healthBoxHeight.value = 0
      healthBoxWidth.value = 0
      return false
    }

    //just add the major and minor axes
    const size = Math.max(20, Math.min(150, fround(this.getGeometryInfo().getMajorRadius() + this.getGeometryInfo().getMinorRadius())))
    healthBoxHeight.value = 3
    healthBoxWidth.value = Math.max(20, fround(size * 2))
    return true
  }
  isEffectivelyDead(): boolean { return (this.m_privateStatus & EFFECTIVELY_DEAD) !== 0 }
  setEffectivelyDead(dead: boolean): void {
    if (dead) this.m_privateStatus |= EFFECTIVELY_DEAD
    else this.m_privateStatus &= ~EFFECTIVELY_DEAD
    if (this.m_partitionData && this.m_partitionData.m_place >= 0) G.ThePartitionManager!.m_crowd!.setDead(this.m_partitionData.m_place, dead)

    if (dead) {
      if (this.m_radarData) G.TheRadar!.removeObject(this)
    }
  }
  markSingleUseCommandUsed(): void { this.m_singleUseCommandUsed = true }
  hasSingleUseCommandBeenUsed(): boolean { return this.m_singleUseCommandUsed }
  canCrushOrSquish(otherObj: Object | null, testType: CrushSquishTestType = CrushSquishTestType.TEST_CRUSH_OR_SQUISH): boolean {
    if (!otherObj) return false // Can't crush anything.

    // Unmanned vehicles cannot crush troops. This was happening when Jarmen Kell sniped
    // the vehicle and booted the guys out while still moving, as the vehicle is now
    // on a different team.
    if (this.isDisabledByType(DisabledType.DISABLED_UNMANNED)) return false

    const crusherLevel = this.getCrusherLevel()

    // order matters: we want to know if I consider it to be an ally, not vice versa
    if (this.getRelationship(otherObj) === Relationship.ALLIES) return false // Friends don't let friends crush friends.

    if (!crusherLevel) return false // Can't crush anything!

    // Test this case for generic infantry getting squished by vehicles!
    if (testType === CrushSquishTestType.TEST_SQUISH_ONLY || testType === CrushSquishTestType.TEST_CRUSH_OR_SQUISH) {
      // See if other is squishable
      if (otherObj.findModule(key_squish.key())) return true // squishable.
    }

    const crushableLevel = otherObj.getCrushableLevel()

    if (testType === CrushSquishTestType.TEST_CRUSH_ONLY || testType === CrushSquishTestType.TEST_CRUSH_OR_SQUISH) {
      if (crusherLevel > crushableLevel) return true
    }

    return false
  }
  getCrusherLevel(): number { return this.getTemplate()!.getCrusherLevel() }
  getCrushableLevel(): number { return this.getTemplate()!.getCrushableLevel() }
  hasUpgrade(upgradeT: UpgradeTemplate | null): boolean {
    return this.m_objectUpgradesCompleted.testForAll(upgradeT!.getUpgradeMask())
  }
  affectedByUpgrade(upgradeT: UpgradeTemplate | null): boolean {
    maskToCheck.assign(this.getControllingPlayer()!.getCompletedUpgradeMask())
    maskToCheck.set_BitFlags(this.getObjectCompletedUpgradeMask())
    maskToCheck.set_BitFlags(upgradeT!.getUpgradeMask())

    // We need to add in all of the already owned upgrades to handle "AND" requiring upgrades.
    // We combine all the masks in case someone has a Object AND Player combination

    for (const module of this.m_behaviors) {
      const upgrade = module.getUpgrade()
      if (!upgrade) continue

      // if any of my many upgrade modules would execute in response to this flag, say yes.
      if (upgrade.wouldUpgrade(maskToCheck)) return true
    }
    return false
  }
  giveUpgrade(upgradeT: UpgradeTemplate | null): void {
    if (upgradeT) {
      this.m_objectUpgradesCompleted.set_BitFlags(upgradeT.getUpgradeMask())

      //
      // iterate through all the upgrade modules of this object and call the method to
      // grant a new upgrade
      //
      this.updateUpgradeModules()
    }
  }
  removeUpgrade(upgradeT: UpgradeTemplate | null): void {
    this.m_objectUpgradesCompleted.clear_BitFlags(upgradeT!.getUpgradeMask())
    for (const module of this.m_behaviors) {
      const upgrade = module.getUpgrade()
      if (!upgrade) continue

      // Whoa, please note that while the function is called Object::RemoveUpgrade, it is not removing anything
      // in the sense of undoing the effects.  It is just resetting the upgrade so it may be run again.
      upgrade.resetUpgrade(upgradeT!.getUpgradeMask())
    }
  }
  hasCountermeasures(): boolean {
    const cbi = this.getCountermeasuresBehaviorInterface()
    return cbi !== null && cbi.isActive()
  }
  reportMissileForCountermeasures(missile: Object | null): void {
    for (const i of this.getBehaviorModules()) {
      const cbi = i.getCountermeasuresBehaviorInterface()
      if (cbi) cbi.reportMissileForCountermeasures(missile)
    }
  }
  calculateCountermeasureToDivertTo(victim: Object): ObjectID {
    const ai = this.getAI()
    if (ai) {
      for (const i of victim.getBehaviorModules()) {
        const cbi = i.getCountermeasuresBehaviorInterface()
        if (cbi) {
          const decoyID = cbi.calculateCountermeasureToDivertTo(victim)
          return decoyID
        }
      }
    }
    return ObjectID.INVALID_ID
  }
  setConstructionPercent(percent: number): void {
    const isSite = this.m_constructionPercent === 0
    this.m_constructionPercent = percent
    if (Large.on && isSite !== (percent === 0)) G.TheAI!.pathfinder()!.m_large?.touchBelow(this)
  }
  getConstructionPercent(): number { return this.m_constructionPercent }
  setLayer(layer: PathfindLayerEnum): void {
    if (layer !== this.m_layer) {
      G.TheAI!.pathfinder()!.removePos(this)
      this.m_layer = layer
      G.TheAI!.pathfinder()!.updatePos(this, this.getPosition())
    }
  }
  getLayer(): PathfindLayerEnum { return this.m_layer }
  setDestinationLayer(layer: PathfindLayerEnum): void { if (layer !== this.m_destinationLayer) this.m_destinationLayer = layer }
  getDestinationLayer(): PathfindLayerEnum { return this.m_destinationLayer }
  prependToList(pListHead: Ref<Object | null>): void {
    this.m_prev = null
    this.m_next = pListHead.value
    if (pListHead.value) pListHead.value.m_prev = this
    pListHead.value = this
  }
  removeFromList(pListHead: Ref<Object | null>): void {
    if (this.m_next) this.m_next.m_prev = this.m_prev

    if (this.m_prev) this.m_prev.m_next = this.m_next
    else pListHead.value = this.m_next

    this.m_prev = null
    this.m_next = null
  }
  isInList(pListHead: Ref<Object | null>): boolean { return this.m_prev !== null || this.m_next !== null || pListHead.value === this }
  friend_deleteInstance(): void { this.destroy() }
  friend_setPartitionData(pd: PartitionData | null): void { this.m_partitionData = pd }
  friend_getPartitionData(): PartitionData | null { return this.m_partitionData }
  onPartitionCellChange(): void {
    this.handlePartitionCellMaintenance()
  }
  handlePartitionCellMaintenance(): void {
    this.handleShroud()
    this.handleValueMap()
    this.handleThreatMap()
  }
  getVisionRange(): number {
    return this.m_visionRange
  }
  setVisionRange(newVisionRange: number): void {
    this.m_visionRange = newVisionRange
  }
  getShroudRange(): number {
    return this.m_shroudRange
  }
  setShroudRange(newShroudRange: number): void {
    this.m_shroudRange = newShroudRange
  }
  getShroudClearingRange(): number {
    let shroudClearingRange = this.m_shroudClearingRange

    if (this.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) {
      //structures under construction have limited vision range.  For now, base it
      //on the geometry extents so the structure can only see itself.
      shroudClearingRange = this.getGeometryInfo().getBoundingCircleRadius()
    }

    return shroudClearingRange
  }
  setShroudClearingRange(newShroudClearingRange: number): void {
    if (newShroudClearingRange !== this.m_shroudClearingRange) {
      // The partition cell refresh is a slow operation, so only do it if you really have to.
      // Range change is a valid reason to relook.
      this.m_shroudClearingRange = newShroudClearingRange

      /*
        Complete and total monkey hack fix.

        The problem: newObject doesn't get an initial pos, so all objects start at 0,0,0.
        Most code paths instantly move 'em to a good pos, but in some cases, that is too late:
        If we have search-and-destroy battle plan, we will apply it at that point, and clear out
        a vision range based on our current (wrong) location. Doh!

        So, this just sez: if you are at 0,0,0, don't call handlePartitionCellMaintenance()... since
        you will either (1) be moved elsewhere immediately, thus forcing it to be called via
        another route anyway, or (2) not be moved, which means you are a very naughty and worthless
        object anyway and we should just ignore you.
      */
      const pos = this.getPosition()!
      if (pos.x || pos.y || pos.z) this.handlePartitionCellMaintenance()
    }
  }
  setVisionSpied(setting: boolean, byWhom: number): void {
    let needRefresh = false // If this setting is an edge trigger on the reference count, I need to refresh

    if (setting) {
      this.m_visionSpiedBy[byWhom] = (this.m_visionSpiedBy[byWhom]! + 1) | 0
      if (this.m_visionSpiedBy[byWhom] === 1) needRefresh = true
    } else {
      this.m_visionSpiedBy[byWhom] = (this.m_visionSpiedBy[byWhom]! - 1) | 0
      if (this.m_visionSpiedBy[byWhom] === 0) needRefresh = true
    }

    if (needRefresh) {
      let workingMask = 0
      for (let i = 0; i < MAX_PLAYER_COUNT; ++i) {
        if (this.m_visionSpiedBy[i]! > 0) workingMask |= 1 << i
        else workingMask &= ~(1 << i)
      }

      this.m_visionSpiedMask = workingMask

      if (this.m_modulesReady) this.handlePartitionCellMaintenance() // While it is made it has no place yet.
    }
  }
  friend_prepareForMapBoundaryAdjust(): void {
    // NOTE - DO NOT remove from pathfind map. jba.

    // remove from the radar, remove from the partition manager
    G.TheRadar!.removeObject(this)
    G.ThePartitionManager!.unRegisterObject(this)

    // The whole PartitionManager and all of the Looker data is about to be blown away,
    // so forget what I think I have done
    this.m_partitionLastLook!.reset()
    this.m_partitionRevealAllLastLook!.reset()
    this.m_partitionLastShroud!.reset()

    this.m_partitionLastThreat!.reset()
    this.m_partitionLastValue!.reset()
  }
  friend_notifyOfNewMapBoundary(): void {
    G.ThePartitionManager!.registerObject(this)
    G.TheRadar!.addObject(this)
    G.TheAI!.pathfinder()!.addObjectToPathfindMap(this)

    // Now that the PartitionManager has finished its reset, we need to relook
    this.handlePartitionCellMaintenance()

    G.TheTerrainLogic!.getExtent(mapExtent)
    if (mapExtent.isInRegionNoZ(this.getPosition()!)) this.m_privateStatus &= ~OFF_MAP
    else this.m_privateStatus |= OFF_MAP
  }
  friend_setRadarData(rd: RadarObject | null): void { this.m_radarData = rd }
  friend_getRadarData(): RadarObject | null { return this.m_radarData }
  getRadarPriority(): RadarPriorityType {
    // first, get the priority at the thing template level
    let priority = this.getTemplate()!.getDefaultRadarPriority()

    //
    // there are some objects that we want to show up on the radar when they have
    // certain properties ... here we will check for those properties unless the INI
    // setting of "not on radar" has been manually entered which explicitly forbids an
    // object from being on the radar ... by default objects get an "invalid" priority
    // on the radar and this means that we are free to decide one here if we want
    //
    if (priority === RadarPriorityType.RADAR_PRIORITY_INVALID) {
      // objects that are "garrisonable" show up on the radar
      const cmi = this.getContain()
      if (cmi && cmi.isGarrisonable()) priority = RadarPriorityType.RADAR_PRIORITY_STRUCTURE

      // objects that are "capturable" show up on the radar
      if (this.isKindOf(KindOfType.KINDOF_CAPTURABLE)) priority = RadarPriorityType.RADAR_PRIORITY_STRUCTURE
    }

    // Carbombs will show up as units regardless of their default priority
    if (this.testStatus(ObjectStatusTypes.OBJECT_STATUS_IS_CARBOMB)) priority = RadarPriorityType.RADAR_PRIORITY_UNIT

    // return the priority we're going to use
    return priority
  }
  getContainedBy(): Object | null { return this.m_containedBy }
  getContainedByFrame(): number { return this.m_containedByFrame }
  isContained(): boolean { return this.m_containedBy !== null }
  onContainedBy(containedBy: Object | null): void {
    this.setStatus(MASK_UNSELECTABLE)
    if (containedBy && containedBy.getContain()!.isEnclosingContainerFor(this)) this.setStatus(MASK_MASKED)
    else this.clearStatus(MASK_MASKED)
    this.m_containedBy = containedBy
    this.m_containedByFrame = G.TheGameLogic!.getFrame()

    if (!RTS.GENERALS) this.handlePartitionCellMaintenance() // which should unlook me now that I am contained
  }
  onRemovedFrom(removedFrom: Object | null): void {
    this.clearStatus(MASK_MASKED_UNSELECTABLE)
    this.m_containedBy = null
    this.m_containedByFrame = 0

    if (!RTS.GENERALS) this.handlePartitionCellMaintenance() // get a clean look, now that I am outdoors, again
  }
  getTransportSlotCount(): number {
    let count = this.getTemplate()!.getRawTransportSlotCount()
    const contain = this.getContain()
    if (contain && contain.isSpecialZeroSlotContainer()) {
      count = 0
      const items = contain.getContainedItemsList()
      if (items) for (const it of items) count += it!.getTransportSlotCount()
    }
    return count
  }
  friend_setContainedBy(containedBy: Object | null): void { this.m_containedBy = containedBy }
  /** Given a special power template, find the module in the object that can implement it. There can be at most one */
  getSpecialPowerModule(specialPowerTemplate: SpecialPowerTemplate | null): SpecialPowerModuleInterface | null {
    // sanity
    if (specialPowerTemplate === null) return null

    // search the modules for the one with the matching template
    for (const sp of this.m_interfaces.m_specialPower) {
      if (sp.isModuleForPower(specialPowerTemplate)) return sp
    }

    return null
  }
  doSpecialPower(specialPowerTemplate: SpecialPowerTemplate | null, commandOptions: number, forced = false): void {
    if (this.isDisabled()) return

    // sanity
    if (!forced && G.TheSpecialPowerStore!.canUseSpecialPower(this, specialPowerTemplate) === false) return

    // get the module and execute
    const mod = this.getSpecialPowerModule(specialPowerTemplate)
    if (mod) mod.doSpecialPower(commandOptions)
  }
  doSpecialPowerAtObject(specialPowerTemplate: SpecialPowerTemplate | null, obj: Object | null, commandOptions: number, forced = false): void {
    if (this.isDisabled()) return

    // sanity
    if (!forced && G.TheSpecialPowerStore!.canUseSpecialPower(this, specialPowerTemplate) === false) return

    // get the module and execute
    const mod = this.getSpecialPowerModule(specialPowerTemplate)
    if (mod) mod.doSpecialPowerAtObject(obj, commandOptions)
  }
  doSpecialPowerAtLocation(specialPowerTemplate: SpecialPowerTemplate | null, loc: Coord3D | null, angle: number, commandOptions: number, forced = false): void {
    if (this.isDisabled()) return

    // sanity
    if (!forced && G.TheSpecialPowerStore!.canUseSpecialPower(this, specialPowerTemplate) === false) return

    // get the module and execute
    const mod = this.getSpecialPowerModule(specialPowerTemplate)
    if (mod) mod.doSpecialPowerAtLocation(loc, angle, commandOptions)
  }
  doSpecialPowerUsingWaypoints(specialPowerTemplate: SpecialPowerTemplate | null, way: Waypoint | null, commandOptions: number, forced = false): void {
    if (this.isDisabled()) return

    // sanity
    if (!forced && G.TheSpecialPowerStore!.canUseSpecialPower(this, specialPowerTemplate) === false) return

    // get the module and execute
    const mod = this.getSpecialPowerModule(specialPowerTemplate)
    if (mod) mod.doSpecialPowerUsingWaypoints(way, commandOptions)
  }
  doCommandButton(commandButton: CommandButton | null, cmdSource: CommandSourceType): void {
    if (this.isDisabled()) return

    const ai = this.getAIUpdateInterface()
    if (commandButton) {
      switch (commandButton.getCommandType()) {
        case GUICommandType.GUI_COMMAND_SPECIAL_POWER:
          if (commandButton.getSpecialPowerTemplate()) {
            const commandOptions = (commandButton.getOptions() | CommandOption.COMMAND_FIRED_BY_SCRIPT) >>> 0
            this.doSpecialPower(commandButton.getSpecialPowerTemplate(), commandOptions, cmdSource === CommandSourceType.CMD_FROM_SCRIPT)
            return
          }
          break
        case GUICommandType.GUI_COMMAND_STOP:
          if (ai) {
            ai.aiIdle(cmdSource)
            return
          }
          break

        case GUICommandType.GUI_COMMAND_SWITCH_WEAPON: {
          const weaponSlot = commandButton.getWeaponSlot()
          // GUI_COMMAND_SWITCH_WEAPON switches until un-switched, or switched to something else.
          this.setWeaponLock(weaponSlot, WeaponLockType.LOCKED_PERMANENTLY)
          return
        }

        case GUICommandType.GUI_COMMAND_FIRE_WEAPON:
          if (ai) {
            if (RTS.GENERALS) this.setWeaponLock(commandButton.getWeaponSlot(), WeaponLockType.LOCKED_TEMPORARILY)
            else if ((commandButton.getOptions() & COMMAND_OPTION_NEED_OBJECT_TARGET) === 0 && (commandButton.getOptions() & CommandOption.NEED_TARGET_POS) === 0) {
              this.setWeaponLock(commandButton.getWeaponSlot(), WeaponLockType.LOCKED_TEMPORARILY)
              //LOCATION BASED FIRE WEAPON
              // Electronic Arts' code hands over NULL here, which aiAttackPosition copies from.
              ai.aiAttackPosition(this.getPosition(), commandButton.getMaxShotsToFire(), cmdSource)
            }
            return
          }
          break

        case GUICommandType.GUI_COMMAND_OBJECT_UPGRADE:
        case GUICommandType.GUI_COMMAND_PLAYER_UPGRADE: {
          const upgradeT = commandButton.getUpgradeTemplate()
          // sanity
          if (upgradeT === null) break
          if (upgradeT.getUpgradeType() === UpgradeType.UPGRADE_TYPE_OBJECT) {
            if (this.hasUpgrade(upgradeT) || !this.affectedByUpgrade(upgradeT)) break
          }
          // producer must have a production update
          const pu = this.getProductionUpdateInterface()
          if (pu === null) break
          // queue the upgrade "research"
          pu.queueUpgrade(upgradeT)
          return
        }
        case GUICommandType.GUI_COMMAND_UNIT_BUILD:
        case GUICommandType.GUI_COMMAND_DOZER_CONSTRUCT: {
          const tt = commandButton.getThingTemplate()
          const pu = this.getProductionUpdateInterface()
          if (pu && tt) {
            pu.queueCreateUnit(tt, pu.requestUniqueUnitID())
            return
          }
          break
        }
        case GUICommandType.GUI_COMMAND_HACK_INTERNET:
          if (ai) {
            ai.aiHackInternet(cmdSource)
            return
          }
          break

        case GUICommandType.GUI_COMMAND_SELL:
          if (!RTS.GENERALS) G.TheBuildAssistant!.sellObject(this)
          return

        //Feel free to implement object based command buttons.
        default:
          break
      }
    }
  }
  doCommandButtonAtObject(commandButton: CommandButton | null, obj: Object | null, cmdSource: CommandSourceType): void {
    if (this.isDisabled()) return

    const ai = this.getAIUpdateInterface()
    if (commandButton) {
      switch (commandButton.getCommandType()) {
        case GUICommandType.GUI_COMMAND_COMBATDROP:
          if (!obj) return // Only in the reference. Electronic Arts' code would copy the place of no object.

          if (ai) ai.aiCombatDrop(obj, obj.getPosition()!, cmdSource)
          return
        case GUICommandType.GUI_COMMAND_SPECIAL_POWER:
          // The reference returns when there is no object. In Electronic Arts' code an ability with an update module then starts without a target.
          if (commandButton.getSpecialPowerTemplate()) {
            const commandOptions = (commandButton.getOptions() | CommandOption.COMMAND_FIRED_BY_SCRIPT) >>> 0
            this.doSpecialPowerAtObject(commandButton.getSpecialPowerTemplate(), obj, commandOptions, cmdSource === CommandSourceType.CMD_FROM_SCRIPT)
          }
          return

        case GUICommandType.GUI_COMMAND_STOP:
          if (ai) ai.aiIdle(cmdSource)
          return

        case GUICommandType.GUI_COMMAND_FIRE_WEAPON:
          if (ai) {
            if (!RTS.GENERALS && (commandButton.getOptions() & COMMAND_OPTION_NEED_OBJECT_TARGET) !== 0) {
              //OBJECT BASED FIRE WEAPON
              if (!obj) break

              if (!commandButton.isValidObjectTarget_Object_Object(this, obj)) break

              this.setWeaponLock(commandButton.getWeaponSlot(), WeaponLockType.LOCKED_TEMPORARILY)

              if ((commandButton.getOptions() & CommandOption.ATTACK_OBJECTS_POSITION) !== 0) {
                //Actually, you know what.... we want to attack the object's location instead.
                ai.aiAttackPosition(obj.getPosition(), commandButton.getMaxShotsToFire(), cmdSource)
              } else ai.aiAttackObject(obj, commandButton.getMaxShotsToFire(), cmdSource)
            }
            return
          }
          break

        case GUICommandType.GUICOMMANDMODE_HIJACK_VEHICLE:
        case GUICommandType.GUICOMMANDMODE_CONVERT_TO_CARBOMB:
        case GUICommandType.GUICOMMANDMODE_SABOTAGE_BUILDING:
          if (RTS.GENERALS && commandButton.getCommandType() === GUICommandType.GUICOMMANDMODE_CONVERT_TO_CARBOMB) return
          if (ai) ai.aiEnter(obj, cmdSource)
          return

        //Feel free to implement object based command buttons.
        default:
          break
      }
    }
  }
  doCommandButtonAtPosition(commandButton: CommandButton | null, pos: Coord3D | null, cmdSource: CommandSourceType): void {
    if (this.isDisabled()) return

    const ai = this.getAIUpdateInterface()
    if (commandButton) {
      switch (commandButton.getCommandType()) {
        case GUICommandType.GUI_COMMAND_SPECIAL_POWER:
          if (commandButton.getSpecialPowerTemplate()) {
            const commandOptions = (commandButton.getOptions() | CommandOption.COMMAND_FIRED_BY_SCRIPT) >>> 0
            this.doSpecialPowerAtLocation(commandButton.getSpecialPowerTemplate(), pos, INVALID_ANGLE, commandOptions, cmdSource === CommandSourceType.CMD_FROM_SCRIPT)
            return
          }
          break
        case GUICommandType.GUI_COMMAND_ATTACK_MOVE:
          if (ai) {
            ai.aiAttackMoveToPosition(pos, commandButton.getMaxShotsToFire(), cmdSource)
            return
          }
          break
        case GUICommandType.GUI_COMMAND_STOP:
          if (ai) {
            ai.aiIdle(cmdSource)
            return
          }
          break

        case GUICommandType.GUI_COMMAND_DOZER_CONSTRUCT:
          G.TheBuildAssistant!.buildObjectNow(this, commandButton.getThingTemplate(), pos, 0, this.getControllingPlayer())
          return

        case GUICommandType.GUI_COMMAND_FIRE_WEAPON:
          if (ai) {
            if (!RTS.GENERALS && (commandButton.getOptions() & CommandOption.NEED_TARGET_POS) !== 0) {
              //LOCATION BASED FIRE WEAPON
              if (!pos) break
              this.setWeaponLock(commandButton.getWeaponSlot(), WeaponLockType.LOCKED_TEMPORARILY)
              ai.aiAttackPosition(pos, commandButton.getMaxShotsToFire(), cmdSource)
            }
            return
          }
          break

        default:
          break
      }
    }
  }
  doCommandButtonUsingWaypoints(commandButton: CommandButton | null, way: Waypoint | null, cmdSource: CommandSourceType): void {
    if (this.isDisabled()) return

    if (commandButton) {
      //Our button doesn't support waypoints.
      if ((commandButton.getOptions() & CommandOption.CAN_USE_WAYPOINTS) === 0) return
      switch (commandButton.getCommandType()) {
        case GUICommandType.GUI_COMMAND_SPECIAL_POWER:
          if (commandButton.getSpecialPowerTemplate()) {
            const commandOptions = (commandButton.getOptions() | CommandOption.COMMAND_FIRED_BY_SCRIPT) >>> 0
            this.doSpecialPowerUsingWaypoints(commandButton.getSpecialPowerTemplate(), way, commandOptions, cmdSource === CommandSourceType.CMD_FROM_SCRIPT)
            return
          }
          break
        default:
          break
      }
    }
  }
  getCommandSetString(): string {
    if (this.m_commandSetStringOverride !== '') return this.m_commandSetStringOverride

    return this.getTemplate()!.friend_getCommandSetString()
  }
  setCommandSetStringOverride(newCommandSetString: string): void { this.m_commandSetStringOverride = newCommandSetString }
  canProduceUpgrade(upgrade: UpgradeTemplate | null): boolean {
    if (isUpgradeForbidden(upgrade) || isReplacementOutOfReach(this, upgrade)) return false
    // We need to have the button to make the upgrade.  CommandSets are a weird Logic/Client hybrid.
    // Only the reference asks whether the two are there.
    const set = G.TheControlBar ? G.TheControlBar.findCommandSet(this.getCommandSetString()) : null
    if (!set) return false

    for (let buttonIndex = 0; buttonIndex < MAX_COMMANDS_PER_SET; buttonIndex++) {
      const button = set.getCommandButton(buttonIndex)
      // getUpgradeTemplate only returns something if it is actually an upgrade
      if (RTS.GENERALS && button && button.getCommandType() !== GUICommandType.GUI_COMMAND_PLAYER_UPGRADE && button.getCommandType() !== GUICommandType.GUI_COMMAND_OBJECT_UPGRADE) continue
      if (button && button.getUpgradeTemplate() && button.getUpgradeTemplate() === upgrade) return true
    }

    return false // Cheatin' punk.
  }
  reloadAllAmmo(now: boolean): void { this.m_weaponSet.reloadAllAmmo(this, now) }
  hasShotWithAnother(weapon: Weapon): boolean { return this.m_weaponSet.hasShotWithAnother(weapon) }
  reloadRestedAmmo(): void { this.m_weaponSet.reloadRestedAmmo(this) }
  getNextRest(): number { return this.m_weaponSet.getNextRest(this) }
  isOutOfAmmo(): boolean { return this.m_weaponSet.isOutOfAmmo() }
  hasAnyWeapon(): boolean { return this.m_weaponSet.hasAnyWeapon() }
  hasAnyDamageWeapon(): boolean {
    // First check to see if we have any weapons -- if not return false.
    if (!this.m_weaponSet.hasAnyDamageWeapon()) return false
    return true
  }
  hasWeaponToDealDamageType(typeToDeal: DamageType): boolean { return this.m_weaponSet.hasWeaponToDealDamageType(typeToDeal) }
  getLargestWeaponRange(): number {
    let retVal = -1
    for (let i: number = WeaponSlotType.PRIMARY_WEAPON; i < WeaponSlotType.WEAPONSLOT_COUNT; ++i) {
      const weapon = this.m_weaponSet.getWeaponInWeaponSlot(i as WeaponSlotType)
      if (!weapon) continue

      const tmpVal = weapon.getAttackRange(this)
      if (tmpVal > retVal) retVal = tmpVal
    }
    return retVal
  }
  getWeaponInWeaponSlot(wslot: WeaponSlotType): Weapon | null { return this.m_weaponSet.getWeaponInWeaponSlot(wslot) }
  getWeaponInWeaponSlotCommandSourceMask(wSlot: WeaponSlotType): number { return this.m_weaponSet.getNthCommandSourceMask(wSlot) }
  isReloadTimeShared(): boolean { return this.m_weaponSet.isSharedReloadTime() }
  getCurrentWeapon(wslot: Ref<WeaponSlotType> | null = null): Weapon | null {
    if (!this.m_weaponSet.hasAnyWeapon()) return null

    if (wslot) wslot.value = this.m_weaponSet.getCurWeaponSlot()
    return this.m_weaponSet.getCurWeapon()
  }
  setFiringConditionForCurrentWeapon(): void {
    if (this.m_drawable) {
      const wslot = this.m_weaponSet.getCurWeaponSlot()
      const c = WeaponSet.getModelConditionForWeaponSlot(wslot, WeaponSetConditionType.WSF_FIRING)
      this.m_drawable.clearAndSetModelConditionFlags(s_allWeaponFireFlags[wslot]!, c)
    }
  }
  /**
   * A weapon cannot be in charge of maintaining condition flags as it is all event driven.
   * I will maintain my ModelCondition myself if it should change.  Firing is set by firing logic,
   * so I don't include it here.  It is only the states that expire on timers that noone watches
   * that I am concerned with.
   */
  adjustModelConditionForWeaponStatus(): void {
    const now = G.TheGameLogic!.getFrame()

    for (let i = 0; i < WeaponSlotType.WEAPONSLOT_COUNT; ++i) {
      const w = this.m_weaponSet.getWeaponInWeaponSlot(i as WeaponSlotType)
      if (!w) {
        this.m_lastWeaponCondition[i] = WeaponSetConditionType.WSF_NONE
        continue
      }

      let conditionToSet: WeaponSetConditionType = WeaponSetConditionType.WSF_INVALID
      if (i !== this.m_weaponSet.getCurWeaponSlot()) {
        // if this isn't the current weapon, then we never set ANYTHING for it.
        conditionToSet = WeaponSetConditionType.WSF_NONE
      } else if (w.getLastShotFrame() === now) {
        // yep, this overrides any weapon-status condition!
        conditionToSet = WeaponSetConditionType.WSF_FIRING
      } else if (!this.testStatus(ObjectStatusTypes.OBJECT_STATUS_IS_ATTACKING)) {
        // srj sez: not 100% sure about this one, but the problem is: say we were attacking,
        // then issue a move command. if we didn't do this here, we might still have a 'firing'
        // pose, because his weapon might be in 'reloading' mode. since we're not attacking, however,
        // we really don't care, so we just force the issue here. (This might still need tweaking for the pursue state.)
        conditionToSet = WeaponSetConditionType.WSF_NONE
      } else {
        const newStatus = w.getStatus()

        conditionToSet = s_wsfLookup[newStatus]!

        // special case this: say we are firing in bursts: pow-pow-pow-pause, etc.
        // then we might have a frame where we have reloaded and are ready-to-fire,
        // but haven't fired yet this frame. in that case, use 'between' so we still have
        // a firing pose, 'cuz if we use 'none' we will 'pop' back to idle for a frame. (srj)
        // additional note: only do if aiming or firing, since we could also be in this state if
        // we are approaching or pursuing a target! (srj)
        if (newStatus === WeaponStatus.READY_TO_FIRE && conditionToSet === WeaponSetConditionType.WSF_NONE && this.testStatus(ObjectStatusTypes.OBJECT_STATUS_IS_ATTACKING) &&
            (this.testStatus(ObjectStatusTypes.OBJECT_STATUS_IS_AIMING_WEAPON) || this.testStatus(ObjectStatusTypes.OBJECT_STATUS_IS_FIRING_WEAPON))) {
          conditionToSet = WeaponSetConditionType.WSF_BETWEEN
        }
      }

      if (this.m_drawable) {
        this.m_drawable.updateDrawableClipStatus(w.getRemainingAmmo(), w.getClipSize(), w.getWeaponSlot())
        if (conditionToSet !== WeaponSetConditionType.WSF_INVALID && conditionToSet !== this.m_lastWeaponCondition[i]) {
          this.m_lastWeaponCondition[i] = conditionToSet
          const c = WeaponSet.getModelConditionForWeaponSlot(i as WeaponSlotType, conditionToSet)
          this.m_drawable.clearAndSetModelConditionFlags(s_allWeaponFireFlags[i]!, c)
          if (conditionToSet === WeaponSetConditionType.WSF_PREATTACK) {
            // in the preattack state, adjust the speed of the preattack anim to match the actual time it will take
            const preAttackDone = w.getPreAttackFinishedFrame()
            if (preAttackDone > now) this.m_drawable.setAnimationLoopDuration(preAttackDone - now)
          }
        }
      }
    }
  }
  fireCurrentWeapon(target: Object | null): void {
    // victim may have already been destroyed
    if (target === null) return

    const weapon = this.m_weaponSet.getCurWeapon()
    if (weapon && weapon.getStatus() === WeaponStatus.READY_TO_FIRE) {
      const reloaded = weapon.fireWeapon(this, target)
      if (this.m_firingTracker) this.m_firingTracker.shotFired(weapon, target.getID())
      if (reloaded) this.releaseWeaponLock(WeaponLockType.LOCKED_TEMPORARILY) // release any temporary locks.

      this.friend_setUndetectedDefector(false) // My secret is out
    }
  }
  fireCurrentWeapon_Coord3D(pos: Coord3D | null): void {
    if (pos === null) return

    const weapon = this.m_weaponSet.getCurWeapon()
    if (weapon && weapon.getStatus() === WeaponStatus.READY_TO_FIRE) {
      const reloaded = weapon.fireWeapon_Object_Coord3D_ObjectID(this, pos)
      if (this.m_firingTracker) this.m_firingTracker.shotFired(weapon, ObjectID.INVALID_ID)
      if (reloaded) this.releaseWeaponLock(WeaponLockType.LOCKED_TEMPORARILY) // release any temporary locks.

      this.friend_setUndetectedDefector(false) // My secret is out
    }
  }
  preFireCurrentWeapon(victim: Object | null): void {
    const weapon = this.m_weaponSet.getCurWeapon()

    // If we are going to be capable of firing our weapon NEXT frame, set the pre-attack
    // up now. This gets called by AIAttackFireWeaponState::onEnter().. but the update happens
    // next frame.
    if (weapon && (G.TheGameLogic!.getFrame() + 1) >>> 0 >= weapon.getPossibleNextShotFrame()) {
      weapon.preFireWeapon(this, victim)
      this.friend_setUndetectedDefector(false) // My secret is out
    }
  }
  getLastShotFiredFrame(): number {
    let recent = 0
    for (let i = 0; i < WeaponSlotType.WEAPONSLOT_COUNT; ++i) {
      const w = this.m_weaponSet.getWeaponInWeaponSlot(i as WeaponSlotType)
      if (w) {
        const when = w.getLastShotFrame()
        if (when > recent) recent = when
      }
    }
    return recent
  }
  findWaypointFollowingCapableWeapon(): Weapon | null { return this.m_weaponSet.findWaypointFollowingCapableWeapon() }
  getAmmoPipShowingInfo(numTotal: Ref<number>, numFull: Ref<number>): boolean {
    const w = this.m_weaponSet.findAmmoPipShowingWeapon()
    if (w) {
      numTotal.value = w.getClipSize()
      numFull.value = w.getRemainingAmmo()
      return true
    } else {
      return false
    }
  }
  notifyFiringTrackerShotFired(weaponFired: Weapon | null, victimID: ObjectID): void { if (this.m_firingTracker) this.m_firingTracker.shotFired(weaponFired, victimID) }
  getAbleToAttackSpecificObject(t: AbleToAttackType, target: Object | null, commandSource: CommandSourceType, specificSlot: WeaponSlotType = NO_SLOT): CanAttackResult {
    return this.m_weaponSet.getAbleToAttackSpecificObject(t, this, target, commandSource, specificSlot)
  }
  getAbleToUseWeaponAgainstTarget(attackType: AbleToAttackType, victim: Object | null, pos: Coord3D | null, commandSource: CommandSourceType, specificSlot: WeaponSlotType = NO_SLOT): CanAttackResult {
    return this.m_weaponSet.getAbleToUseWeaponAgainstTarget(attackType, this, victim, pos, commandSource, specificSlot)
  }
  chooseBestWeaponForTarget(target: Object | null, criteria: WeaponChoiceCriteria, cmdSource: CommandSourceType): boolean { return this.m_weaponSet.chooseBestWeaponForTarget(this, target, criteria, cmdSource) }
  setModelConditionState(a: ModelConditionFlagType): void { if (this.m_drawable) this.m_drawable.setModelConditionState(a) }
  clearModelConditionState(a: ModelConditionFlagType): void { if (this.m_drawable) this.m_drawable.clearModelConditionState(a) }
  clearAndSetModelConditionState(clr: ModelConditionFlagType, set: ModelConditionFlagType): void { if (this.m_drawable) this.m_drawable.clearAndSetModelConditionState(clr, set) }
  setSpecialModelConditionState(set: ModelConditionFlagType, frames: number = 0): void {
    this.clearSpecialModelConditionStates()

    this.setModelConditionState(set)

    if (frames === 0) frames = 1

    this.m_smcUntil = (G.TheGameLogic!.getFrame() + frames) >>> 0
    this.m_smcHelper!.sleepUntil(this.m_smcUntil)
  }
  clearSpecialModelConditionStates(): void {
    this.clearModelConditionFlags(MASK_SPECIAL_CHEERING)
    this.m_smcUntil = NEVER
  }
  clearModelConditionFlags(clr: ModelConditionFlags): void { if (this.m_drawable) this.m_drawable.clearModelConditionFlags(clr) }
  setModelConditionFlags(set: ModelConditionFlags): void { if (this.m_drawable) this.m_drawable.setModelConditionFlags(set) }
  clearAndSetModelConditionFlags(clr: ModelConditionFlags, set: ModelConditionFlags): void { if (this.m_drawable) this.m_drawable.clearAndSetModelConditionFlags(clr, set) }
  setWeaponSetFlag(wst: WeaponSetType): void {
    this.m_curWeaponSetFlags.set(wst)
    this.m_weaponSet.updateWeaponSet(this)
    if (this.m_drawable) this.m_drawable.setModelConditionState(TheWeaponSetTypeToModelConditionTypeMap[wst]!)
  }
  clearWeaponSetFlag(wst: WeaponSetType): void {
    this.m_curWeaponSetFlags.set(wst, 0)
    this.m_weaponSet.updateWeaponSet(this)
    if (this.m_drawable) this.m_drawable.clearModelConditionState(TheWeaponSetTypeToModelConditionTypeMap[wst]!)
  }
  testWeaponSetFlag(wst: WeaponSetType): boolean { return this.m_curWeaponSetFlags.test(wst) }
  getWeaponSetFlags(): WeaponSetFlags { return this.m_curWeaponSetFlags }
  setWeaponLock(weaponSlot: WeaponSlotType, lockType: WeaponLockType): boolean { return this.m_weaponSet.setWeaponLock(weaponSlot, lockType) }
  releaseWeaponLock(lockType: WeaponLockType): void { this.m_weaponSet.releaseWeaponLock(lockType) }
  isCurWeaponLocked(): boolean { return this.m_weaponSet.isCurWeaponLocked() }
  setArmorSetFlag(ast: ArmorSetType): void { this.m_body!.setArmorSetFlag(ast) }
  clearArmorSetFlag(ast: ArmorSetType): void { this.m_body!.clearArmorSetFlag(ast) }
  testArmorSetFlag(ast: ArmorSetType): boolean { return this.m_body!.testArmorSetFlag(ast) }
  hasSpecialPower(type: SpecialPowerType): boolean { return TEST_SPECIALPOWERMASK(this.m_specialPowerBits, type) }
  hasAnySpecialPower(): boolean { return SPECIALPOWERMASK_ANY_SET(this.m_specialPowerBits) }
  setWeaponBonusCondition(wst: WeaponBonusConditionType): void {
    const oldCondition = this.m_weaponBonusCondition
    this.m_weaponBonusCondition = (this.m_weaponBonusCondition | (1 << wst)) >>> 0

    // Our weapon bonus just changed, so we need to immediately update our weapons
    if (oldCondition !== this.m_weaponBonusCondition) this.m_weaponSet.weaponSetOnWeaponBonusChange(this)
  }
  clearWeaponBonusCondition(wst: WeaponBonusConditionType): void {
    const oldCondition = this.m_weaponBonusCondition
    this.m_weaponBonusCondition = (this.m_weaponBonusCondition & ~(1 << wst)) >>> 0

    // Our weapon bonus just changed, so we need to immediately update our weapons
    if (oldCondition !== this.m_weaponBonusCondition) this.m_weaponSet.weaponSetOnWeaponBonusChange(this)
  }
  testWeaponBonusCondition(wst: WeaponBonusConditionType): boolean { return (this.m_weaponBonusCondition & (1 << wst)) !== 0 }
  getWeaponBonusCondition(): number { return this.m_weaponBonusCondition }
  getSingleLogicalBonePosition(boneName: string | null, position: Coord3D | null, transform: Matrix3D | null): boolean {
    if (position) onePosition[0] = position
    if (transform) oneTransform[0] = transform
    if (this.getDrawable() && this.m_drawable!.getPristineBonePositions(boneName, 0, position && onePosition, transform && oneTransform, 1) === 1) {
      this.m_drawable!.convertBonePosToWorldPos(position, transform, position, transform)
      return true
    } else {
      if (position) position.set(this.getPosition()!)
      if (transform) transform.set(this.getTransformMatrix()!)
      return false
    }
  }
  getSingleLogicalBonePositionOnTurret(whichTurret: WhichTurretType, boneName: string | null, position: Coord3D | null, transform: Matrix3D | null): boolean {
    if (this.getDrawable() === null || this.getAI() === null) return false

    turretPosition.zero()
    bonePosition.zero()

    // We need to find the TurretBone's pristine position.
    this.getDrawable()!.getProjectileLaunchOffset(WeaponSlotType.PRIMARY_WEAPON, 1, null, whichTurret, turretPosition, null)
    // And the required bone's pristine position
    onePosition[0] = bonePosition
    if (this.getDrawable()!.getPristineBonePositions(boneName, 0, onePosition, null, 1) !== 1) return false
    //Then we mojo the Logic position of the required bone like Missile firing does.  Using the logic twist of the turret
    turretRotation.value = 0
    this.getAI()!.getTurretRotAndPitch(whichTurret, turretRotation, null)

    boneOffset.Make_Identity() // This will be from the turret to the requested bone
    boneOffset.Translate(bonePosition.x, bonePosition.y, bonePosition.z)

    turnAdjustment.Make_Identity() // this is the turret twist to be applied to the final answer

    turnAdjustment.Translate(turretPosition.x, turretPosition.y, turretPosition.z)
    turnAdjustment.In_Place_Pre_Rotate_Z(turretRotation.value)
    turnAdjustment.Translate(-turretPosition.x, -turretPosition.y, -turretPosition.z)

    boneLogicTransform.mul(turnAdjustment, boneOffset)

    this.convertBonePosToWorldPos(null, boneLogicTransform, null, worldTransform)

    if (position) position.set_Real_Real_Real(worldTransform.Get_X_Translation(), worldTransform.Get_Y_Translation(), worldTransform.Get_Z_Translation())
    if (transform) transform.set(worldTransform)

    return true
  }
  getMultiLogicalBonePosition(boneNamePrefix: string | null, maxBones: number, positions: Coord3D[] | null, transforms: Matrix3D[] | null, convertToWorld = true): number {
    let count: number
    if (this.getDrawable() && (count = this.m_drawable!.getPristineBonePositions(boneNamePrefix, 1, positions, transforms, maxBones)) > 0) {
      if (convertToWorld) {
        for (let i = 0; i < count; ++i) {
          const position = positions ? positions[i]! : null
          const transform = transforms ? transforms[i]! : null
          this.m_drawable!.convertBonePosToWorldPos(position, transform, position, transform)
        }
      }
      return count
    } else return 0
  }
  didEnter(pTrigger: PolygonTrigger | null): boolean {
    if (!this.didEnterOrExit()) return false

    for (let i = 0; i < this.m_numTriggerAreasActive; i++) {
      if (this.m_triggerInfo[i]!.entered && this.m_triggerInfo[i]!.pTrigger === pTrigger) return true
    }
    return false
  }
  didExit(pTrigger: PolygonTrigger | null): boolean {
    if (!this.didEnterOrExit()) return false

    for (let i = 0; i < this.m_numTriggerAreasActive; i++) {
      if (this.m_triggerInfo[i]!.exited && this.m_triggerInfo[i]!.pTrigger === pTrigger) return true
    }
    return false
  }
  isInside(pTrigger: PolygonTrigger | null): boolean {
    for (let i = 0; i < this.m_numTriggerAreasActive; i++) {
      if (this.m_triggerInfo[i]!.isInside && this.m_triggerInfo[i]!.pTrigger === pTrigger) return true
    }
    return false
  }
  getObjectExitInterface(): ExitInterface | null {
    let exitInterface: ExitInterface | null = null

    for (const umod of this.m_behaviors) {
      if ((exitInterface = umod.getUpdateExitInterface()) !== null) break
    }

    // If you don't have a fancy one, you may have one from your contain module,
    // since if you can contain something, they will need to get out.
    if (exitInterface === null) {
      const cmod = this.getContain()
      if (cmod) exitInterface = cmod.getContainExitInterface()
    }

    return exitInterface
  }
  getShroudedStatus(playerIndex: number): ObjectShroudStatus {
    const data = this.m_partitionData
    if (data !== null && data.m_place >= 0 && !data.m_isAlwaysVisible) return data.getShroudedStatus(playerIndex)
    if (this.getTemplate()!.isKindOf(KindOfType.KINDOF_ALWAYS_VISIBLE)) return ObjectShroudStatus.OBJECTSHROUD_CLEAR

    if (data) return data.getShroudedStatus(playerIndex)

    // This can happen for objects removed from the partition system (e.g.,
    // for soldiers that are garrisoned inside a building).
    return ObjectShroudStatus.OBJECTSHROUD_CLEAR
  }
  /** The field itself, where the C++ gives a copy: who changes it, or keeps it while the object lives on, makes a clone(). */
  getDisabledFlags(): DisabledMaskType { return this.m_disabledMask }
  isDisabled(): boolean { return this.m_isDisabled }
  private setInDisabledMask(type: DisabledType, disabled: boolean): void {
    this.m_disabledMask.set(type, disabled)
    this.m_isDisabled = this.m_disabledMask.any()
  }
  clearDisabled(type: DisabledType): boolean {
    if (type < 0 || type >= DisabledType.DISABLED_COUNT) return false

    if (!this.isDisabledByType(type)) return false

    const { DISABLED_UNDERPOWERED, DISABLED_EMP, DISABLED_SUBDUED, DISABLED_HACKED, DISABLED_HELD } = DisabledType
    if (type === DISABLED_UNDERPOWERED || type === DISABLED_EMP || type === DISABLED_SUBDUED || type === DISABLED_HACKED) {
      // We've regained power-- make sure we aren't still disabled by another type.
      if (
        (!this.isDisabledByType(DISABLED_UNDERPOWERED) || type === DISABLED_UNDERPOWERED) &&
        (!this.isDisabledByType(DISABLED_EMP) || type === DISABLED_EMP) &&
        (!this.isDisabledByType(DISABLED_SUBDUED) || type === DISABLED_SUBDUED) &&
        (!this.isDisabledByType(DISABLED_HACKED) || type === DISABLED_HACKED)
      ) {
        if (this.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
          const sound = new AudioEventRTS().set(G.TheAudio!.getMiscAudio()!.m_buildingReenabled)
          sound.setPosition(this.getPosition())
          G.TheAudio!.addAudioEvent(sound)
        } else if (this.isKindOf(KindOfType.KINDOF_VEHICLE)) {
          const sound = new AudioEventRTS().set(G.TheAudio!.getMiscAudio()!.m_vehicleReenabled)
          sound.setPosition(this.getPosition())
          G.TheAudio!.addAudioEvent(sound)
        }
      }
    }

    // an edge-test for disabledness, for type. This DECREMENTS m_pauseCount
    // srj sez: HELD nevers disables special powers.
    if (type !== DISABLED_HELD && this.isDisabledByType(type)) this.pauseAllSpecialPowers(false)

    const contain = this.getContain()
    if (contain) {
      // We explicitly pass stuff in up in the set, so we need to turn it off if it is a forever type
      const rider = contain.friend_getRider()
      if (rider && this.m_disabledTillFrame[type] === FOREVER) rider.clearDisabled(type)
    }

    if (!RTS.GENERALS && this.isKindOf(KindOfType.KINDOF_SPAWNS_ARE_THE_WEAPONS)) {
      const sbi = this.getSpawnBehaviorInterface()
      // Kris: Patch 1.02 - December 17, 2003
      // Make sure slaves can recover from being disabled by subdual (stinger site soldier case)
      if (sbi) sbi.orderSlavesToClearDisabled(type)
    }

    this.m_disabledTillFrame[type] = NEVER
    this.setInDisabledMask(type, false)

    const myFlagsMinusExceptions = scratchDisabled.assign(this.getDisabledFlags())
    myFlagsMinusExceptions.clearAndSet(DISABLED_EXCEPTIONS, DISABLEDMASK_NONE)

    // to clarify, if I am NOT disabled by anything other than DISABLED_HELD, or DISABLED_SCRIPT_DISABLED
    if (myFlagsMinusExceptions.count() === 0) {
      // I have no disabled flag that is not one of the exceptions above.
      if (this.m_drawable) this.m_drawable.clearTintStatus(TintStatus.TINT_STATUS_DISABLED)
    }

    const isMoreThanOne = this.isDisabled()
    this.checkDisabledStatus() // in case we just edged

    // if we're no longer disabled by anything, then call the edge function.
    // A closed fault: of two that end in the same step each did, and the building's power and radar came back twice.
    if (!this.isDisabled() && !(isMoreThanOne && Pro.repairs >= 7)) this.onDisabledEdge(false)
    return true
  }
  setDisabled(type: DisabledType): void { this.setDisabledUntil(type, FOREVER) }
  setDisabledUntil(type: DisabledType, frame: number): void {
    const edgeCase = !this.isDisabled()

    if (type < 0 || type >= DisabledType.DISABLED_COUNT) return

    const { DISABLED_UNMANNED, DISABLED_UNDERPOWERED, DISABLED_EMP, DISABLED_SUBDUED, DISABLED_HACKED, DISABLED_HELD, DISABLED_SCRIPT_DISABLED } = DisabledType

    // Handle audio events!
    if (type === DISABLED_UNMANNED && !this.isKindOf(KindOfType.KINDOF_DRONE)) {
      // We've been sniped! Play a splatter sound for the pilot losing his face.
      const sound = new AudioEventRTS().set(G.TheAudio!.getMiscAudio()!.m_splatterVehiclePilotsBrain)
      sound.setPosition(this.getPosition())
      G.TheAudio!.addAudioEvent(sound)
    } else if (type === DISABLED_UNDERPOWERED || type === DISABLED_EMP || type === DISABLED_SUBDUED || type === DISABLED_HACKED) {
      // We've lost power -- make sure we aren't already out of power as the sounds shouldn't happen
      // if you were already disabled.
      if (!this.isDisabledByType(DISABLED_UNDERPOWERED) && !this.isDisabledByType(DISABLED_EMP) && !this.isDisabledByType(DISABLED_SUBDUED) && !this.isDisabledByType(DISABLED_HACKED)) {
        if (this.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
          const sound = new AudioEventRTS().set(G.TheAudio!.getMiscAudio()!.m_buildingDisabled)
          sound.setPosition(this.getPosition())
          G.TheAudio!.addAudioEvent(sound)
        } else if (this.isKindOf(KindOfType.KINDOF_VEHICLE)) {
          const sound = new AudioEventRTS().set(G.TheAudio!.getMiscAudio()!.m_vehicleDisabled)
          sound.setPosition(this.getPosition())
          G.TheAudio!.addAudioEvent(sound)
        }
      }
    }

    if (this.m_disabledTillFrame[type] !== frame) {
      // an edge-test for disabledness, for type. This INCREMENTS m_pauseCount
      // srj sez: HELD nevers disables special powers.
      if (type !== DISABLED_HELD && !this.isDisabledByType(type)) this.pauseAllSpecialPowers(true)

      this.m_disabledTillFrame[type] = frame
      this.setInDisabledMask(type, frame > G.TheGameLogic!.getFrame())

      if (this.m_drawable) {
        if (this.isDisabled()) {
          // Held does not tint anybody.  If we are multiply disabled, the other setting will hit the tint,
          // and in clear, only-held and not-disabled are both causes to untint.
          // Doh. Also shouldn't be tinting when disabled by scripting.
          // Doh^2. Also shouldn't be CLEARING tinting if we're disabling by held or script disabledness
          // Doh^3. Unmanned is no tint too
          if (type !== DISABLED_HELD && type !== DISABLED_SCRIPT_DISABLED && type !== DISABLED_UNMANNED) this.m_drawable.setTintStatus(TintStatus.TINT_STATUS_DISABLED)
        }
      }

      const contain = this.getContain()
      if (contain) {
        const rider = contain.friend_getRider()
        if (rider) rider.setDisabledUntil(type, frame)
      }

      if (!RTS.GENERALS && this.isKindOf(KindOfType.KINDOF_SPAWNS_ARE_THE_WEAPONS)) {
        const sbi = this.getSpawnBehaviorInterface()
        // Kris: Patch 1.01 - November 12, 2003
        // Actually, we want to disable the slaves, not order them to go idle! This fix was made to
        // stinger sites getting hit by an EMP to prevent the soldiers from attacking.
        if (sbi) sbi.orderSlavesDisabledUntil(type, frame)
      }
    }

    if (type === DISABLED_UNMANNED && !this.isKindOf(KindOfType.KINDOF_DRONE)) {
      // strange but true: If I am a carbomb,
      // my driver actually has a dead-man's
      // trigger for my dynamite...
      // If he gets sniped, I blow up! Wheeee!
      const set = this.getTemplate()!.findWeaponTemplateSet(FLAGS_CARBOMB)
      if (set && set.testWeaponSetFlag(WeaponSetType.WEAPONSET_CARBOMB)) {
        const sniper = G.TheGameLogic!.findObjectByID(this.getBodyModule()!.getLastDamageInfo()!.in.m_sourceID)
        if (sniper) sniper.scoreTheKill(this)

        this.kill()
      } else {
        // This vehicle's pilot has been sniped, so we want to clear the veterancy rating (if any)
        const xpTracker = this.getExperienceTracker()
        if (xpTracker) xpTracker.setExperienceAndLevel(0, false)
        // Not only that, but it also loses any healing bonuses it may have earned in its prior life
        const autoHeal = this.findUpdateModule(key_AutoHealBehavior.key()) as AutoHealBehavior | null
        if (autoHeal) autoHeal.undoUpgrade()
      }
    }

    // This will only be called if we were NOT disabled before coming into this function.
    if (edgeCase) this.onDisabledEdge(true)
  }
  isDisabledByType(type: DisabledType): boolean { return this.m_isDisabled && TEST_DISABLEDMASK(this.m_disabledMask, type) }
  pauseAllSpecialPowers(disabling: boolean): void {
    for (const sp of this.m_interfaces.m_specialPower) {
      sp.pauseCountdown(disabling) // So it will pause if we are disabling.
    }
  }
  checkDisabledStatus(): void {
    const now = G.TheGameLogic!.getFrame()
    for (let i = 0; i < DisabledType.DISABLED_COUNT; i++) {
      const type = i as DisabledType
      if (this.isDisabledByType(type)) {
        if (now >= this.m_disabledTillFrame[i]!) {
          this.clearDisabled(type) // This will also DECREMENT m_pauseCount in all specialpowers
          this.setInDisabledMask(type, false)
        }
      }
    }
  }
  clearLeechRangeModeForAllWeapons(): void {
    this.m_weaponSet.clearLeechRangeModeForAllWeapons()
  }
  getNumConsecutiveShotsFiredAtTarget(victim: Object | null): number {
    return this.m_firingTracker ? this.m_firingTracker.getNumConsecutiveShotsAtVictim(victim) : 0
  }
  setHealthBoxOffset(offset: Coord3D): void { this.m_healthBoxOffset.set(offset) }
  defect(newTeam: Team | null, detectionTime: number): void {
    if (this.isContained()) return //@todo (KRIS?) make contained units unselectable, until then... lorenzen

    const player = this.getControllingPlayer()
    if (!player) return

    const myTeam = player.getDefaultTeam()
    if (myTeam === newTeam) return // can't defect from my own team, that would be silly

    // things that are under construction, or sold, cannot defect.
    if (this.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION) || this.testStatus(ObjectStatusTypes.OBJECT_STATUS_SOLD)) return

    // Before switch ////////////////////////////////////////

    //Design says:
    const production = this.getProductionUpdateInterface()
    if (production) production.cancelAndRefundAllProduction()

    // pop it up on the radar, so as to warn those who care
    // do this first, since after setTeam() the infiltrator
    // becomes the controllingplayer, not me

    // But don't do this is if the new team is not a real team.  "'Enemy' infiltration" wouldn't make
    // sense, and we are probably just reverting a cave or something.
    if (this.friend_getRadarData() && newTeam!.getControllingPlayer()!.isPlayableSide() && myTeam!.getControllingPlayer()!.isPlayableSide()) {
      G.TheRadar!.tryInfiltrationEvent(this)
    }

    this.friend_setUndetectedDefector(detectionTime > 0)

    if (this.m_defectionHelper) this.m_defectionHelper.startDefectionTimer(detectionTime)

    // Switch ////////////////////////////////////////
    this.setTeam(newTeam)

    // After switch ////////////////////////////////////////

    const ai = this.getAI()

    this.handlePartitionCellMaintenance() // to clear the shoud for my new master

    if (ai) ai.aiIdle(CommandSourceType.CMD_FROM_AI)

    // Play our sound indicating we've been defected. (weird verbage, but true.)
    const voiceDefect = this.getTemplate()!.getVoiceDefect()!.clone()
    voiceDefect.setObjectID(this.getID())
    G.TheAudio!.addAudioEvent(voiceDefect)

    //make the new recruit the only selected thing, awaiting new command to move, attack, etc...
    const dr = this.getDrawable()
    if (dr) {
      dr.flashAsSelected() //This is the first of several flashes which get cue'd by doDefectorUpdateStuff()
      const defectorTimerSound = G.TheAudio!.getMiscAudio()!.m_defectorTimerTickSound.clone()
      defectorTimerSound.setObjectID(this.getID())
      G.TheAudio!.addAudioEvent(defectorTimerSound)
    }

    const ct = this.getContain()
    // Caves really really don't want to do this.
    if (ct && ct.isKickOutOnCapture()) ct.removeAllContained(true)

    // if it has parking places, defect anything parked there.
    for (const i of this.getBehaviorModules()) {
      const pp = i.getParkingPlaceBehaviorInterface()
      if (pp) {
        pp.defectAllParkedUnits(newTeam, detectionTime)
        break
      }
    }

    // defect any mines that are owned by this structure, right now.
    // unfortunately, structures don't keep list of mines they own, so we must do
    // this the hard way :-( [fortunately, this doens't happen very often, so this
    // is probably an acceptable, if icky, solution.] (srj)
    for (let mine = G.TheGameLogic!.getFirstObject(); mine; mine = mine.getNextObject()) {
      if (mine.isKindOf(KindOfType.KINDOF_MINE)) {
        if (mine.getProducerID() === this.getID()) mine.setTeam(newTeam)
      }
    }
  }
  goInvulnerable(time: number): void {
    const WITHOUT_DEFECTOR_FX = false

    this.friend_setUndetectedDefector(time > 0)

    if (this.m_defectionHelper) this.m_defectionHelper.startDefectionTimer(time, WITHOUT_DEFECTOR_FX)
  }
  reactToTurretChange(turret: WhichTurretType, oldRotation: number, oldPitch: number): void {
    scratchRotation.value = 0
    scratchPitch.value = 0
    if (this.getAI()) this.getAI()!.getTurretRotAndPitch(turret, scratchRotation, scratchPitch)
    const rotationChange = scratchRotation.value !== oldRotation

    if (rotationChange) {
      if (this.getContain()) this.getContain()!.containReactToTransformChange()
    }
  }
  isStructure(): boolean { return this.isKindOf(KindOfType.KINDOF_STRUCTURE) }
  isFactionStructure(): boolean { return this.isAnyKindOf(RTS.GENERALS ? FACTION_STRUCTURE_OF_GENERALS : KINDOFMASK_FS) }
  isNonFactionStructure(): boolean { return this.isStructure() && !this.isFactionStructure() }
  isHero(): boolean {
    const contain = this.getContain()
    if (contain) {
      const heroInside = ref(false)
      contain.iterateContained(localIsHero, heroInside, false)
      if (heroInside.value) return true
    }
    return this.isKindOf(KindOfType.KINDOF_HERO)
  }
  getReceivingDifficultyBonus(): boolean { return this.m_isReceivingDifficultyBonus }
  setReceivingDifficultyBonus(receive: boolean): void {
    if (receive === this.m_isReceivingDifficultyBonus) return

    this.m_isReceivingDifficultyBonus = receive
    this.getControllingPlayer()!.friend_applyDifficultyBonusesForObject(this, this.m_isReceivingDifficultyBonus)
  }
  getSafeOcclusionFrame(): number { return this.m_safeOcclusionFrame }
  setSafeOcclusionFrame(frame: number): void { this.m_safeOcclusionFrame = frame }
  friend_adjustPowerForPlayer(incoming: boolean): void {
    // Disabledness only affects Producers, not Consumers.
    if (this.isDisabled() && this.getTemplate()!.getEnergyProduction() > 0) return

    if (incoming) this.getControllingPlayer()!.getEnergy()!.objectEnteringInfluence(this)
    else this.getControllingPlayer()!.getEnergy()!.objectLeavingInfluence(this)
  }
  setOrRestoreTeam(team: Team | null, restoring: boolean): void {
    // don't do anything if the team hasn't changed
    if (this.m_team === team) return

    const oldTeam = this.m_team

    // Before Switch
    if (this.m_team) {
      if (this.m_team.isInList_TeamMemberList(this)) {
        this.m_team.removeFrom_TeamMemberList(this)
        this.m_team.getControllingPlayer()!.becomingTeamMember(this, false)
      }
    }

    // Switch
    this.m_team = team
    this.m_partitionData?.updatePlayer()

    // After Switch
    if (this.m_team) {
      if (!this.m_team.isInList_TeamMemberList(this)) {
        this.m_team.prependTo_TeamMemberList(this)
        this.m_team.getControllingPlayer()!.becomingTeamMember(this, true, restoring)
      }

      // now, adjust the attitude of the unit to its new team.
      const proto = this.m_team.getPrototype()
      if (proto && proto.getTemplateInfo()) {
        const ai = this.getAIUpdateInterface()
        if (ai) {
          ai.setAttitude(proto.getTemplateInfo()!.m_initialTeamAttitude)
          if (proto.getAttackPriorityName() !== '') {
            const name = proto.getAttackPriorityName()
            const info = G.TheScriptEngine!.getAttackInfo(name)
            if (info && info.getName() !== '') ai.setAttackInfo(info)
          }
        }
      }
      // emit message announcing object's new alliance
      const draw = this.getDrawable()
      if (draw) draw.changedTeam()
    }

    // This can't just go in ::defect, because some things just do setTeam.  The act of
    // setting a new team needs to tell the modules and do other important stuff.
    // And it needs to happen after the switch.
    if (oldTeam && team && !restoring) this.onCapture(oldTeam.getControllingPlayer(), team.getControllingPlayer())

    //
    // the team changed we have a change in priorities on the radar if we are
    // a candidate for the radar as it is
    //
    if (this.m_radarData) {
      // removing it and adding it will cause a resort to happen
      G.TheRadar!.removeObject(this)
      G.TheRadar!.addObject(this)
    }

    // Tell TheInGameUI that the object has changed hands
    const oldPlayerIndex = oldTeam ? oldTeam.getControllingPlayer()!.getPlayerIndex() : -1
    const newPlayerIndex = this.m_team ? this.m_team.getControllingPlayer()!.getPlayerIndex() : -1
    if (oldPlayerIndex !== newPlayerIndex) G.TheInGameUI!.objectChangedTeam(this, oldPlayerIndex, newPlayerIndex)
  }
  onDisabledEdge(becomingDisabled: boolean): void {
    // rip through the behavior modules and call the onDisabledEdge for any modules that care
    if (!RTS.GENERALS) for (const module of this.m_behaviors) module.onDisabledEdge(becomingDisabled)

    // The reference has this in DozerAIUpdate::onDisabledEdge and WorkerAIUpdate::onDisabledEdge, and so have we with the repairs.
    const dozerAI = this.getAI() ? this.getAI()!.getDozerAIInterface() : null
    if (!Pro.repairs && !RTS.GENERALS && becomingDisabled && dozerAI) {
      // Have to say goodbye to the thing we might be building or repairing so someone else can do it.
      if (dozerAI.getCurrentTask() !== DozerTask.DOZER_TASK_INVALID) dozerAI.cancelTask(dozerAI.getCurrentTask())
    }

    const controller = this.getControllingPlayer()
    // can be called during game teardown, thus controller can be null
    if (controller) {
      const mod = this.findModule(key_RadarUpgrade.key())
      if (mod) {
        const radarMod = mod as RadarUpgrade
        if (radarMod.isAlreadyUpgraded()) {
          // Need to decrement the count here, because we own a radar upgrade
          if (becomingDisabled) controller.removeRadar(radarMod.getIsDisableProof())
          else controller.addRadar(radarMod.getIsDisableProof())
        }
      }
    }

    // We will need to adjust power ... somehow ...
    let powerToAdjust = this.getTemplate()!.getEnergyProduction()

    // A closed fault: an unfinished power plant has given nothing that could be taken away.
    if (powerToAdjust > 0 && !(Pro.repairs && this.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION))) {
      // We can't affect something that consumes, or else we go low power which removes the consumption
      // which makes us not low power so we add the consumption so we go low power...
      // This check also guaards the IsDisabled in friend_adjustPower above
      const powerPlant = key_PowerPlantUpgrade.key()
      const overCharge = key_OverchargeBehavior.key()

      let mod = this.findModule(powerPlant)
      if (mod) {
        const powerPlantMod = mod as PowerPlantUpgrade
        if (powerPlantMod.isAlreadyUpgraded()) powerToAdjust = (powerToAdjust + this.getTemplate()!.getEnergyBonus()) | 0
      }

      mod = this.findModule(overCharge)
      if (mod) {
        const overChargeMod = mod as OverchargeBehavior
        if (overChargeMod.isOverchargeActive()) powerToAdjust = (powerToAdjust + this.getTemplate()!.getEnergyBonus()) | 0
      }

      // Now, adjust the power for the player.
      if (controller) controller.getEnergy()!.adjustPower(powerToAdjust, !becomingDisabled)
    }
  }
  crc(xfer: Xfer): void {
    scratch.value = this.m_privateStatus
    xfer.xferUnsignedByte(scratch)
    xfer.xferUser(this.getTransformMatrix()!.Row, 48)
    scratch.value = this.m_id
    xfer.xferUser_Ref(scratch, XferType.Enum)
    // sizeof(Int64) in the C++: the first 64 of the 128 bits
    xfer.xferUser(this.m_objectUpgradesCompleted.m_bits, 8)
    if (this.m_experienceTracker) xfer.xferSnapshot(this.m_experienceTracker)

    scratch.value = this.getBodyModule()!.getHealth()
    xfer.xferUser_Ref(scratch, XferType.Real)

    scratch.value = this.m_weaponBonusCondition
    xfer.xferUnsignedInt(scratch)

    scratch.value = this.getBodyModule()!.getDamageScalar()
    xfer.xferUser_Ref(scratch, XferType.Real)

    for (let i = 0; i < WeaponSlotType.WEAPONSLOT_COUNT; ++i) {
      const thisWeapon = this.getWeaponInWeaponSlot(i as WeaponSlotType)
      if (thisWeapon) xfer.xferSnapshot(thisWeapon)
    }
  }
  /**
   * Version Info:
   * 1: Initial version
   * 2: Xfers m_singleUseCommandUsed... determines if the single use command button has been used or not.
   * 3: Xfers the solehealingbenefactor ID and expiration frame
   * 4: misc stuff that got missed somehow
   * 5: m_isReceivingDifficultyBonus
   * 6: We do indeed need to save m_containedBy.  The comment misrepresents what the contain module will do.
   * 7: save full mtx, not pos+orient.
   * 8: Kris: Conversion of object status bits from UnsignedInt to BitFlags<>
   * 9: Extra sighting for reveal to all with different range units
   */
  xfer(xfer: Xfer): void {
    // version
    const currentVersion = RTS.GENERALS ? 7 : 9
    const versionData = ref<number>(currentVersion)
    xfer.xferVersion(versionData, currentVersion)
    const version = versionData.value

    // object ID
    const id = ref<ObjectID>(this.getID())
    xfer.xferObjectID(id)
    this.setID(checkNumber(xfer, id.value))

    if (version >= 7) {
      const mtx = this.getTransformMatrix()!.clone()
      xfer.xferMatrix3D(mtx)
      this.setTransformMatrix(mtx)
    } else {
      // object position
      const pos = this.getPosition()!.clone()
      xfer.xferCoord3D(pos)
      this.setPosition(pos)

      // orientation
      const orientation = ref(this.getOrientation())
      xfer.xferReal(orientation)
      this.setOrientation(orientation.value)
    }

    // team
    const teamID = ref(this.m_team ? this.m_team.getID() : TEAM_ID_INVALID)
    xfer.xferUser_Ref(teamID, XferType.UnsignedInt)
    // DON'T set the team yet; must wait till we read our status bits,
    // since setTeam can affect the player's power usage, but that could
    // be done incorrectly if our status bits aren't accurate yet... (srj)

    // producer id
    xfer.xferObjectID(refTo(this, 'm_producerID'))

    // builder id
    xfer.xferObjectID(refTo(this, 'm_builderID'))

    // drawable id
    const draw = this.getDrawable()
    const drawableID = ref<DrawableID>(draw ? draw.getID() : DrawableID.INVALID_DRAWABLE_ID)
    xfer.xferDrawableID(drawableID)
    // change the ID of the drawable attached to be the same ID as it was when it was saved
    if (xfer.getXferMode() === XferMode.XFER_LOAD) draw!.setID(checkNumber(xfer, drawableID.value))

    // internal name
    xfer.xferAsciiString(refTo(this, 'm_name'))

    // status
    if (version >= 8) this.m_status.xfer(xfer)
    else {
      //We are loading an old version, so we must convert it from a 32-bit int to a bitflag
      const oldStatus = ref(0)
      if (xfer.getXferMode() === XferMode.XFER_SAVE) for (let i = 0; i < 28; i++) if (this.m_status.test(i + 1)) oldStatus.value |= 1 << i
      oldStatus.value >>>= 0
      xfer.xferUnsignedInt(oldStatus)

      //Clear our status
      this.m_status.clear()

      for (let i = 0; i < 32; i++) {
        const bit = 1 << i
        if (oldStatus.value & bit) {
          const status = (i + 1) as ObjectStatusTypes
          this.m_status.set_BitFlags(MAKE_OBJECT_STATUS_MASK(status))
        }
      }
    }

    // script status
    xfer.xferUnsignedByte(refTo(this, 'm_scriptStatus'))

    // private status
    xfer.xferUnsignedByte(refTo(this, 'm_privateStatus'))

    // geometry info
    xfer.xferSnapshot(this.m_geometryInfo)

    // sighting info, last look - must be saved cause we save PartitionCell::m_shroudLevel
    xfer.xferSnapshot(this.m_partitionLastLook)

    if (version >= 9) xfer.xferSnapshot(this.m_partitionRevealAllLastLook)

    // sighting info, last shroud - must be saved cause we save PartitionCell::m_shroudLevel
    xfer.xferSnapshot(this.m_partitionLastShroud)

    // vision spied by. In Generals this belongs to the player.
    if (!RTS.GENERALS) for (let i = 0; i < xfer.m_players; i++) xfer.xferInt(refTo(this.m_visionSpiedBy, i))

    // vision spied by mask
    if (!RTS.GENERALS) xfer.xferPlayerMask(refTo(this, 'm_visionSpiedMask'))

    // vision range
    xfer.xferReal(refTo(this, 'm_visionRange'))

    // shroud clearing range
    xfer.xferReal(refTo(this, 'm_shroudClearingRange'))

    // shroud range
    xfer.xferReal(refTo(this, 'm_shroudRange'))

    // disabled mask
    this.m_disabledMask.xfer(xfer)
    this.m_isDisabled = this.m_disabledMask.any()

    //New var added for version 2. Determines if the single use command button has been used or not.
    if (xfer.getXferMode() === XferMode.XFER_SAVE || version >= 2) xfer.xferBool(refTo(this, 'm_singleUseCommandUsed'))
    else this.m_singleUseCommandUsed = false

    // disabled till frame
    for (let i = 0; i < DisabledType.DISABLED_COUNT; i++) if (!RTS.GENERALS || i < DisabledType.DISABLED_AWESTRUCK || i >= DisabledType.DISABLED_SCRIPT_DISABLED) xfer.xferUnsignedInt(refTo(this.m_disabledTillFrame, i))

    // OK, now that we have xferred our status bits and disabled data, it's safe to set the team...
    // The original sets it before the disabled data, so a disabled power plant gave its power after loading.
    if (xfer.getXferMode() === XferMode.XFER_LOAD) {
      const team = G.TheTeamFactory!.findTeamByID(teamID.value)
      if (team === null) throw new Error('SC_INVALID_DATA')
      const restoring = true
      this.setOrRestoreTeam(team, restoring)
    }

    // special model condition until
    xfer.xferUnsignedInt(refTo(this, 'm_smcUntil'))

    //
    // radar data ... when loading, we will remove all objects from the radar and let
    // the radar system load itself as a separate chunk of data from the save file
    //
    if (xfer.getXferMode() === XferMode.XFER_LOAD && this.m_radarData) G.TheRadar!.removeObject(this)

    // experience tracker
    xfer.xferSnapshot(this.m_experienceTracker)

    if (version >= 6) {
      // No, the contain module is just going to friend_ reach in and set this for us.
      // Containers more complicated than Open (like Tunnel) can't do that.  Our variable,
      // our responsibility.
      if (xfer.getXferMode() === XferMode.XFER_SAVE) {
        if (this.m_containedBy !== null) this.m_xferContainedByID = this.m_containedBy.getID()
        else this.m_xferContainedByID = ObjectID.INVALID_ID
      }

      xfer.xferObjectID(refTo(this, 'm_xferContainedByID'))
    }

    // contained by frame
    xfer.xferUnsignedInt(refTo(this, 'm_containedByFrame'))

    // construction percent
    xfer.xferReal(refTo(this, 'm_constructionPercent'))

    // upgrades completed
    xfer.xferUpgradeMask(this.m_objectUpgradesCompleted)

    // original team name
    xfer.xferAsciiString(refTo(this, 'm_originalTeamName'))

    // indicator color
    xfer.xferColor(refTo(this, 'm_indicatorColor'))

    // health box offset
    xfer.xferCoord3D(this.m_healthBoxOffset)

    // Entered & exited housekeeping.
    xfer.xferByte(refTo(this, 'm_numTriggerAreasActive'))
    xfer.xferUnsignedInt(refTo(this, 'm_enteredOrExitedFrame'))
    xfer.xferICoord3D(this.m_iPos)
    if (this.m_numTriggerAreasActive < 0 || this.m_numTriggerAreasActive > Object_MAX_TRIGGER_AREA_INFOS) throw new Error('SC_INVALID_DATA')
    for (let i = 0; i < this.m_numTriggerAreasActive; i++) {
      const info = this.m_triggerInfo[i]!
      const triggerName = ref('')
      if (info.pTrigger) triggerName.value = info.pTrigger.getTriggerName()
      xfer.xferAsciiString(triggerName)
      if (xfer.getXferMode() === XferMode.XFER_LOAD) info.pTrigger = G.TheTerrainLogic!.getTriggerAreaByName(triggerName.value)
      xfer.xferByte(refTo(info, 'entered'))
      xfer.xferByte(refTo(info, 'exited'))
      xfer.xferByte(refTo(info, 'isInside'))
    }
    // Layer object is pathing on.
    xfer.xferUser_Ref(refTo(this, 'm_layer'), XferType.Enum)

    // Layer of current path goal.
    xfer.xferUser_Ref(refTo(this, 'm_destinationLayer'), XferType.Enum)

    // Object selectability.
    xfer.xferBool(refTo(this, 'm_isSelectable'))

    xfer.xferUnsignedInt(refTo(this, 'm_safeOcclusionFrame'))

    // User formations.
    xfer.xferUser_Ref(refTo(this, 'm_formationID'), XferType.Enum)
    if (this.m_formationID !== FormationID.NO_FORMATION_ID) xfer.xferCoord2D(this.m_formationOffset)

    this.xferModules(xfer)

    if (version >= 3) {
      xfer.xferObjectID(refTo(this, 'm_soleHealingBenefactorID'))
      xfer.xferUnsignedInt(refTo(this, 'm_soleHealingBenefactorExpirationFrame'))
    } else if (xfer.getXferMode() === XferMode.XFER_LOAD) {
      this.m_soleHealingBenefactorID = ObjectID.INVALID_ID
      this.m_soleHealingBenefactorExpirationFrame = 0
    }

    if (version >= 4) {
      // xfer the weaponSetFlags FIRST, since we need 'em to restore the weaponSet properly. (srj)
      this.m_curWeaponSetFlags.xfer(xfer)
      xfer.xferUnsignedInt(refTo(this, 'm_weaponBonusCondition'))
      for (let i = 0; i < WeaponSlotType.WEAPONSLOT_COUNT; i++) xfer.xferByte(refTo(this.m_lastWeaponCondition, i))

      // do the weaponSet itself after all the weapon-related stuff, just in case
      xfer.xferSnapshot(this.m_weaponSet)

      this.m_specialPowerBits.xfer(xfer)

      xfer.xferAsciiString(refTo(this, 'm_commandSetStringOverride'))

      xfer.xferBool(refTo(this, 'm_modulesReady'))
    }

    if (version >= 5) xfer.xferBool(refTo(this, 'm_isReceivingDifficultyBonus'))
    else this.m_isReceivingDifficultyBonus = false
  }
  private xferModules(xfer: Xfer): void {
    // module count
    const moduleCount = ref(this.m_behaviors.length)
    xfer.xferUnsignedShort(moduleCount)
    const moduleIdentifier = ref('')
    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      // go through all modules
      for (const module of this.m_behaviors) {
        // write module identifier
        moduleIdentifier.value = G.TheNameKeyGenerator!.keyToName(module.getModuleTagNameKey())
        xfer.xferAsciiString(moduleIdentifier)

        // begin a data block
        xfer.beginBlock()

        // xfer data
        xfer.xferSnapshot(module)

        // end data block
        xfer.endBlock()
      }
    } else {
      // read all module data
      const unread = [...this.m_behaviors]
      for (let i = 0; i < moduleCount.value; ++i) {
        // read module name
        xfer.xferAsciiString(moduleIdentifier)
        const moduleIdentifierKey = G.TheNameKeyGenerator!.nameToKey(moduleIdentifier.value)

        // find the module with this identifier in the module list. Games saved before 2027-01-01 have men with two modules of one name, by a fault of filerepairs.ts, and a mod may give somebody such. The C++ reads both blocks into
        // the first of them, which may take another number of bytes, and then nothing behind it is read right.
        const place = unread.findIndex(b => moduleIdentifierKey === b.getModuleTagNameKey())
        const module = place < 0 ? null : unread.splice(place, 1)[0]!

        // start of a new block
        const dataSize = xfer.beginBlock()

        //
        // if we didn't find the module, it's quite possible that we have removed
        // it from the object definition in a future patch, if that is so, we need to
        // skip the module data in the file
        //
        if (module === null) xfer.skip(dataSize)
        else xfer.xferSnapshot(module)

        // end block
        xfer.endBlock()
      }
    }
  }
  loadPostProcess(): void {
    if (this.m_xferContainedByID !== ObjectID.INVALID_ID) this.m_containedBy = G.TheGameLogic!.findObjectByID(this.m_xferContainedByID)
    else this.m_containedBy = null
  }
  handleShroud(): void {
    // Undo last looking
    this.unlook()
    // and shrouding
    this.unshroud()

    // redo shrouding
    this.shroud()
    // Redo looking
    this.look()
  }
  handleValueMap(): void {
    this.removeValue()
    if (!Large.on || G.ThePlayerList!.hasComputer()) this.addValue() // Only they ask where the threat and the money are. When one takes over in the middle of a game, takeOver adds all.
  }
  handleThreatMap(): void {
    this.removeThreat()
    if (!Large.on || G.ThePlayerList!.hasComputer()) this.addThreat()
  }
  findModule(key: NameKeyType): Module | null {
    let m: Module | null = null

    for (const b of this.m_behaviors) {
      if (b.getModuleNameKey() === key) {
        m = b
        break
      }
    }

    return m
  }
  didEnterOrExit(): boolean {
    if (this.isKindOf(KindOfType.KINDOF_INERT)) return false
    // note that this needs to return true if we
    // entered or exited on the current frame OR
    // the previous frame... since the current execution
    // order is ScriptEngine, then ObjectUpdates,
    // enter/exits detected in ObjectUpdate on frame N
    // won't be noticed by the ScriptEngine till frame N+1.
    const now = G.TheGameLogic!.getFrame()
    return this.m_enteredOrExitedFrame === now || this.m_enteredOrExitedFrame === (now - 1) >>> 0
  }
  setID(id: ObjectID): void {
    // if id hasn't changed do nothing
    if (this.m_id === id) return

    // remove this objects previous id from the lookup table
    G.TheGameLogic!.removeObjectFromLookupTable(this)

    // assign new id
    this.m_id = id

    // add new id to lookup table
    G.TheGameLogic!.addObjectToLookupTable(this)
  }
  override asObjectMeth(): Object | null { return this }
  override calculateHeightAboveTerrain(): number {
    const pos = this.getPosition()!
    const terrainZ = G.TheTerrainLogic!.getLayerHeight(pos.x, pos.y, this.m_layer)
    const myZ = pos.z
    return fround(myZ - terrainZ)
  }
  updateTriggerAreaFlags(): void {
    let j = 0
    // Update the flags, and remove any trigger areas that this object isn't inside.
    for (let i = 0; i < this.m_numTriggerAreasActive; i++) {
      if (!this.m_triggerInfo[j]!.isInside) continue // j where i is meant, a fault of the C++: behind the first area that was left all others are forgotten too.
      this.m_triggerInfo[j]!.entered = 0
      this.m_triggerInfo[j]!.exited = 0
      this.m_triggerInfo[j]!.isInside = this.m_triggerInfo[i]!.isInside
      this.m_triggerInfo[j]!.pTrigger = this.m_triggerInfo[i]!.pTrigger
      j++
    }
    this.m_numTriggerAreasActive = j
  }
  setTriggerAreaFlagsForChangeInPosition(): void {
    // projectiles cannot trigger areas. (jkmcd)
    // neither can inert objects, like the radar ping, etc. (jkmcd)
    if (this.isKindOf(KindOfType.KINDOF_PROJECTILE) || this.isKindOf(KindOfType.KINDOF_INERT)) return

    const pos = this.getPosition()!
    const iPosX = REAL_TO_INT(pos.x)
    const iPosY = REAL_TO_INT(pos.y)
    const iPosZ = 0 // Trigger areas compare on xy only.
    if (this.m_iPos.x === iPosX && this.m_iPos.y === iPosY) return // didn't move enough to change integer position.

    if (!this.isKindOf(KindOfType.KINDOF_IMMOBILE)) {
      if (this.isKindOf(KindOfType.KINDOF_INFANTRY) || this.isKindOf(KindOfType.KINDOF_VEHICLE)) G.TheGameClient!.notifyTerrainObjectMoved(this)
    }

    if (this.getAIUpdateInterface()) G.TheAI!.pathfinder()!.updatePos(this, this.getPosition())

    const now = G.TheGameLogic!.getFrame()
    if (this.m_enteredOrExitedFrame !== 0 && this.m_enteredOrExitedFrame !== now) this.updateTriggerAreaFlags()

    // Check for exited. m_iPos is still the old position, so leaving is noticed one step late.
    for (let i = 0; i < this.m_numTriggerAreasActive; i++) {
      const info = this.m_triggerInfo[i]!
      if (!info.pTrigger!.pointInTrigger(this.m_iPos)) {
        info.isInside = 0
        info.exited = 1
        this.m_enteredOrExitedFrame = now
        if (this.m_team) this.m_team.setEnteredExited()
        G.TheGameLogic!.updateObjectsChangedTriggerAreas()
      }
    }

    this.m_iPos.set_Int_Int_Int(iPosX, iPosY, iPosZ)

    for (let pTrig = PolygonTrigger.getFirstPolygonTrigger(); pTrig; pTrig = pTrig.getNext()) {
      let skip = false
      for (let i = 0; i < this.m_numTriggerAreasActive; i++) {
        if (this.m_triggerInfo[i]!.pTrigger === pTrig) {
          // Already handled this one in the check for exited above.
          skip = true
          break
        }
      }
      if (skip) continue
      if (pTrig.pointInTrigger(this.m_iPos)) {
        if (this.m_numTriggerAreasActive < Object_MAX_TRIGGER_AREA_INFOS) {
          const info = this.m_triggerInfo[this.m_numTriggerAreasActive]!
          info.isInside = 1
          info.entered = 1
          info.exited = 0
          info.pTrigger = pTrig
          this.m_enteredOrExitedFrame = now
          if (this.m_team) this.m_team.setEnteredExited()
          G.TheGameLogic!.updateObjectsChangedTriggerAreas()
          ++this.m_numTriggerAreasActive
        }
      }
    }
  }
  look(): void {
    const lastLook = this.m_partitionLastLook!
    if (!lastLook.isInvalid()) return

    const controller = this.getControllingPlayer()
    if (controller) {
      // I removed the check for objects under construction by request of designers since
      // they want constructing objects to have a reduced sight range now. -MW
      // dead or blind things don't reveal shroud

      // Some things get Destroyed directly without hitting Death.
      if (!this.isDestroyed() && !this.isEffectivelyDead()) {
        const contain = this.getContainedBy() ? this.getContainedBy()!.getContain() : null
        if (!RTS.GENERALS && contain && !contain.isGarrisonable()) return // dont look, 'cause you are in a tunnel, now
        // GS 10-20 Need to expand that exception to all transports or else you get a perma reveal where
        // you entered the transport.  Remember, this hackiness is caused by the fact that we never realized that
        // garrisoned buildings weren't looking, we were just seeing the leftover last look of the guy inside.
        // Otherwise we'd just have enclosingContainer control looking which is the 'correct' answer.

        const shroudClearingRange = this.getShroudClearingRange()
        if (shroudClearingRange > 0) {
          let lookingMask = 0

          if (this.isKindOf(KindOfType.KINDOF_REVEAL_TO_ALL)) lookingMask = PLAYERMASK_ALL
          else {
            for (let currentIndex = G.ThePlayerList!.getPlayerCount() - 1; currentIndex >= 0; currentIndex--) {
              const currentPlayer = G.ThePlayerList!.getNthPlayer(currentIndex)!

              // Build mask of of allies who can see me.
              // This is the Object-centric game level that cares
              if (this.getControllingPlayer()!.getRelationship(currentPlayer.getDefaultTeam()) === Relationship.ALLIES) lookingMask |= currentPlayer.getPlayerMask()
            }

            // Other players can also be looking through our eyes.
            lookingMask |= RTS.GENERALS ? controller.m_visionSpiedMask : this.m_visionSpiedMask
          }

          const pos = this.getPosition()!
          G.ThePartitionManager!.doShroudReveal(pos.x, pos.y, shroudClearingRange, lookingMask)

          lastLook.m_where.set(pos)
          lastLook.m_forWhom = lookingMask
          lastLook.m_howFar = this.getShroudClearingRange()
        }

        //Now reveal to everyone if we're special. Note this works differently than KINDOF_REVEAL_TO_ALL because
        //the kindof uses the same range as allies, spies, and owners would see. This template based shroud
        //reveal to all range can specify a different value so we can get a much smaller reveal distance.
        // And don't reveal while under construction.  When finished, a refresh occurs, so don't worry.
        const shroudRevealToAllRange = this.getTemplate()!.getShroudRevealToAllRange()
        if (shroudRevealToAllRange > 0 && !this.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) {
          //Kris: August 20, 2003
          //Seeing I added this concept, I'm changing it now to only reveal to all when the unit is visible. If it's stealthed,
          //we won't reveal it anymore (stealth general scudstorm).
          const stealthedAndNotDetected = this.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED) &&
            !this.testStatus(ObjectStatusTypes.OBJECT_STATUS_DETECTED) && !this.testStatus(ObjectStatusTypes.OBJECT_STATUS_DISGUISED)
          if (!stealthedAndNotDetected) {
            const pos = this.getPosition()!
            const thePlayersMask = G.ThePlayerList!.getPlayersWithRelationship(this.getControllingPlayer()!.getPlayerIndex(),
              AllowPlayerRelationship.ALLOW_ENEMIES | AllowPlayerRelationship.ALLOW_NEUTRAL)
            G.ThePartitionManager!.doShroudReveal(pos.x, pos.y, shroudRevealToAllRange, thePlayersMask)
            const revealAllLastLook = this.m_partitionRevealAllLastLook!
            revealAllLastLook.m_where.set(pos)
            revealAllLastLook.m_forWhom = thePlayersMask
            revealAllLastLook.m_howFar = shroudRevealToAllRange
          }
        }
      }
    }
  }
  unlook(): void {
    const lastLook = this.m_partitionLastLook!
    // Your very first action will be an unlook, so of course you haven't looked yet.  This is not an error
    // This early return prevents an extra unlook if you never looked.  Like you have 0 vision.
    if (lastLook.isInvalid()) return

    G.ThePartitionManager!.queueUndoShroudReveal(lastLook.m_where.x, lastLook.m_where.y, lastLook.m_howFar, lastLook.m_forWhom)

    lastLook.reset()

    const revealAllLastLook = this.m_partitionRevealAllLastLook!
    if (!revealAllLastLook.isInvalid()) {
      G.ThePartitionManager!.queueUndoShroudReveal(revealAllLastLook.m_where.x, revealAllLastLook.m_where.y, revealAllLastLook.m_howFar, revealAllLastLook.m_forWhom)

      revealAllLastLook.reset()
    }
  }
  shroud(): void {
    const lastShroud = this.m_partitionLastShroud!
    if (!lastShroud.isInvalid()) return

    const controller = this.getControllingPlayer()
    if (controller) {
      // things under construction don't  shroud. (srj), nor do dead or blind things
      if (!this.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION) && !this.isEffectivelyDead() && this.getShroudRange() > 0) {
        let shroudingMask = 0
        for (let currentIndex = G.ThePlayerList!.getPlayerCount() - 1; currentIndex >= 0; currentIndex--) {
          const currentPlayer = G.ThePlayerList!.getNthPlayer(currentIndex)!
          //Build mask of NON-allies.  This is the Object-centric game level that cares
          if (this.getControllingPlayer()!.getRelationship(currentPlayer.getDefaultTeam()) !== Relationship.ALLIES) shroudingMask |= currentPlayer.getPlayerMask()
        }

        const pos = this.getPosition()!
        G.ThePartitionManager!.doShroudCover(pos.x, pos.y, this.getShroudRange(), shroudingMask)

        lastShroud.m_where.set(pos)
        lastShroud.m_forWhom = shroudingMask
        lastShroud.m_howFar = this.getShroudRange()
      }
    }
  }
  unshroud(): void {
    const lastShroud = this.m_partitionLastShroud!
    // Your very first action will be an unlook, so of course you haven't looked yet.  This is not an error
    // This early return prevents an extra unlook if you never looked.  Like you have 0 shroud generation.
    if (lastShroud.isInvalid()) return

    G.ThePartitionManager!.undoShroudCover(lastShroud.m_where.x, lastShroud.m_where.y, lastShroud.m_howFar, lastShroud.m_forWhom)

    lastShroud.reset()
  }
  addValue(): void {
    const lastValue = this.m_partitionLastValue!
    if (!lastValue.isInvalid()) return

    if (!this.getControllingPlayer()) return

    if (this.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION) || this.isEffectivelyDead() || this.getShroudClearingRange() <= 0) return

    lastValue.m_where.set(this.getPosition()!)
    lastValue.m_data = this.getTemplate()!.friend_getBuildCost()

    lastValue.m_forWhom = this.getControllingPlayer()!.getPlayerMask()
    lastValue.m_howFar = this.getVisionRange() // we are valuable all the way to where we can target.

    G.ThePartitionManager!.doValueAffect(lastValue.m_where.x, lastValue.m_where.y, lastValue.m_howFar, lastValue.m_data, lastValue.m_forWhom)
  }
  removeValue(): void {
    const lastValue = this.m_partitionLastValue!
    // removing before adding is valid, cause we always remove before adding. (So the first remove
    // will occur before the first add)
    if (lastValue.isInvalid()) return

    G.ThePartitionManager!.undoValueAffect(lastValue.m_where.x, lastValue.m_where.y, lastValue.m_howFar, lastValue.m_data, lastValue.m_forWhom)

    lastValue.reset()
  }
  addThreat(): void {
    const lastThreat = this.m_partitionLastThreat!
    if (!lastThreat.isInvalid()) return

    if (!this.getControllingPlayer()) return

    if (this.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION) || this.isEffectivelyDead() || this.getShroudClearingRange() <= 0) return

    lastThreat.m_where.set(this.getPosition()!)
    lastThreat.m_data = this.getTemplate()!.getThreatValue()

    lastThreat.m_forWhom = this.getControllingPlayer()!.getPlayerMask()
    lastThreat.m_howFar = this.getVisionRange() // we are threatening all the way to where we can target.

    G.ThePartitionManager!.doThreatAffect(lastThreat.m_where.x, lastThreat.m_where.y, lastThreat.m_howFar, lastThreat.m_data, lastThreat.m_forWhom)
  }
  removeThreat(): void {
    const lastThreat = this.m_partitionLastThreat!
    // removing before adding is valid, cause we always remove before adding. (So the first remove
    // will occur before the first add)
    if (lastThreat.isInvalid()) return

    G.ThePartitionManager!.undoThreatAffect(lastThreat.m_where.x, lastThreat.m_where.y, lastThreat.m_howFar, lastThreat.m_data, lastThreat.m_forWhom)

    lastThreat.reset()
  }
  override reactToTransformChange(oldMtx: Matrix3D | null, oldPos: Coord3D | null, oldAngle: number): void {
    const pos = this.getPosition()!
    if (Number.isNaN(pos.x) || Number.isNaN(pos.y) || Number.isNaN(pos.z)) G.TheGameLogic!.destroyObject(this)
    if (!Large.on) this.m_drawable?.setTransformMatrix(this.getTransformMatrix())
    else {
      this.m_isDrawableBehind = true
      this.noteMove()
      if (this.m_isTurning) {
        this.m_hasTurned = true
        return
      }
    }

    const posDiff = this.m_hasTurned || isPosDifferent(oldPos!, this.getPosition()!)
    const angDiff = this.m_hasTurned || isAngleDifferent(oldAngle, this.getOrientation())
    this.m_hasTurned = false

    if (posDiff || angDiff) {
      if (this.m_partitionData) this.m_partitionData.makeDirty(true)

      const contain = this.getContain()
      if (contain) {
        if (Large.on) this.m_areRidersBehind = true
        else contain.containReactToTransformChange()
      }
    }

    if (posDiff) {
      this.setTriggerAreaFlagsForChangeInPosition() // Update for entered/exited

      G.TheTerrainLogic!.getExtent(mapExtent)
      if (mapExtent.isInRegionNoZ(this.getPosition()!)) this.m_privateStatus &= ~OFF_MAP
      else this.m_privateStatus |= OFF_MAP
    }
  }
  dlink_next_TeamMemberList(): Object | null { return this.m_dlink_TeamMemberList.m_next }
  dlink_isInList_TeamMemberList(pListHead: Ref<Object | null>): boolean {
    return pListHead.value === this || this.m_dlink_TeamMemberList.m_prev !== null || this.m_dlink_TeamMemberList.m_next !== null
  }
  dlink_prependTo_TeamMemberList(pListHead: Ref<Object | null>): void {
    this.m_dlink_TeamMemberList.m_next = pListHead.value
    if (pListHead.value) pListHead.value.m_dlink_TeamMemberList.m_prev = this
    pListHead.value = this
  }
  dlink_removeFrom_TeamMemberList(pListHead: Ref<Object | null>): void {
    if (this.m_dlink_TeamMemberList.m_next) this.m_dlink_TeamMemberList.m_next.m_dlink_TeamMemberList.m_prev = this.m_dlink_TeamMemberList.m_prev
    if (this.m_dlink_TeamMemberList.m_prev) this.m_dlink_TeamMemberList.m_prev.m_dlink_TeamMemberList.m_next = this.m_dlink_TeamMemberList.m_next
    else pListHead.value = this.m_dlink_TeamMemberList.m_next
    this.m_dlink_TeamMemberList.m_prev = null
    this.m_dlink_TeamMemberList.m_next = null
  }
}

export class Object_DLINK_TeamMemberList {
  m_prev: Object | null = null
  m_next: Object | null = null
}
