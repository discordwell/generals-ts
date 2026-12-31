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

import { AIGroup, AIUpdateInterface, AbleToAttackType, ArmorSetType, AudioEventRTS, AutoHealBehavior, BehaviorModule, BodyModuleInterface, CONSTRUCTION_COMPLETE, CanAttackResult, CommandButton, CommandSourceType, ContainModuleInterface, Coord2D, Coord3D, CountermeasuresBehaviorInterface, CrushSquishTestType, DISABLEDMASK_NONE, DamageInfo, DamageInfoInput, DamageModule, DamageType, DeathType, Dict, DisabledMaskType, DisabledType, DistanceCalculationType, DockUpdateInterface, Drawable, ExitInterface, ExperienceTracker, FOREVER, FiringTracker, FiringTrackerModuleData, FormationID, G, GameMakeColor, GeometryInfo, HUGE_DAMAGE_AMOUNT, ICoord3D, IterOrderType, KINDOFMASK_FS, KINDOFMASK_NONE, KindOfType, LOGICFRAMES_PER_SECOND, MAKE_DISABLED_MASK, MAKE_KINDOF_MASK, MAKE_MODELCONDITION_MASK, MAKE_OBJECT_STATUS_MASK, MAX_PLAYER_COUNT, Matrix3D, ModelConditionFlagType, ModelConditionFlags, Module, ModuleType, NEVER, NameKeyType, ObjectDefectionHelper, ObjectDefectionHelperModuleData, ObjectID, ObjectRepulsorHelper, ObjectRepulsorHelperModuleData, ObjectSMCHelper, ObjectSMCHelperModuleData, ObjectScriptStatusBit, ObjectShroudStatus, ObjectStatusMaskType, ObjectStatusTypes, ObjectWeaponStatusHelper, ObjectWeaponStatusHelperModuleData, Object_MAX_TRIGGER_AREA_INFOS, Object_ObjectPrivateStatusBits, PartitionData, PartitionFilterAcceptByKindOf, PartitionFilterSameMapStatus, PathfindLayerEnum, PhysicsBehavior, Player, PolygonTrigger, ProductionUpdateInterface, ProjectileUpdateInterface, REAL_TO_INT, RadarObject, RadarPriorityType, type Ref, Region3D, Relationship, SET_SPECIALPOWERMASK, SPECIALPOWERMASK_ANY_SET, SightingInfo, Snapshot, SpawnBehaviorInterface, SpecialAbilityUpdate, SpecialPowerCompletionDie, SpecialPowerMaskType, SpecialPowerModuleInterface, SpecialPowerTemplate, SpecialPowerType, SpecialPowerUpdateInterface, StaticNameKey, StatusDamageHelper, StatusDamageHelperModuleData, StealthUpdate, StickyBombUpdate, SubdualDamageHelper, SubdualDamageHelperModuleData, TEST_DISABLEDMASK, TEST_SPECIALPOWERMASK, Team, TempWeaponBonusHelper, TempWeaponBonusHelperModuleData, Thing, ThingTemplate, TimeOfDay, TintStatus, ToppleUpdate, UpdateModule, UpgradeMaskType, UpgradeTemplate, Vector3, VeterancyLevel, Waypoint, Weapon, WeaponBonusConditionType, WeaponChoiceCriteria, WeaponLockType, WeaponSet, WeaponSetConditionType, WeaponSetFlags, WeaponSetType, WeaponSlotType, WeaponStatus, Weather, WhichTurretType, WorldAnimationOptions, Xfer, ref, untranslated } from './all.ts'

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
  didWarn: false,
}

const scratchStatus = new ObjectStatusMaskType()
const scratchDisabled = new DisabledMaskType()
const scratchRotation = ref(0)
const scratchPitch = ref(0)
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
  padding: number = 0
}

export class Object extends Thing implements Snapshot {
  m_id: ObjectID = 0
  m_producerID: ObjectID = 0
  m_builderID: ObjectID = 0
  m_drawable: Drawable | null = null
  m_name: string = ''
  m_next: Object | null = null
  m_prev: Object | null = null
  m_status: ObjectStatusMaskType = new ObjectStatusMaskType()
  m_geometryInfo: GeometryInfo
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

    this.m_behaviors = []
    const curB = this.m_behaviors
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
    curB.push(this.m_smcHelper)

    // Inactive bodies can't take special damage since they can't take damage
    let isInactiveBody = false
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
      curB.push(this.m_statusDamageHelper)

      const subdualHelperModuleDataTagNameKey = key_ModuleTag_SubdualDamageHelper.key()
      statics.subdualModuleData ??= new SubdualDamageHelperModuleData()
      statics.subdualModuleData.setModuleTagNameKey(subdualHelperModuleDataTagNameKey)
      this.m_subdualDamageHelper = new SubdualDamageHelper(this, statics.subdualModuleData)
      curB.push(this.m_subdualDamageHelper)
    }

    if (G.TheAI !== null && G.TheAI.getAiData()!.m_enableRepulsors && this.isKindOf(KindOfType.KINDOF_CAN_BE_REPULSED)) {
      // if we can ever be a temporary-repulsor, make a repulsor helper. (srj)
      const repulsorHelperModuleDataTagNameKey = key_ModuleTag_RepulsorHelper.key()
      statics.repulsorModuleData ??= new ObjectRepulsorHelperModuleData()
      statics.repulsorModuleData.setModuleTagNameKey(repulsorHelperModuleDataTagNameKey)
      this.m_repulsorHelper = new ObjectRepulsorHelper(this, statics.repulsorModuleData)
      curB.push(this.m_repulsorHelper)
    }

    // shrubbery cannot defect. no, really.
    if (!tt.isKindOf(KindOfType.KINDOF_SHRUBBERY)) {
      const defectionModuleDataTagNameKey = key_ModuleTag_DefectionHelper.key()
      statics.defectionModuleData ??= new ObjectDefectionHelperModuleData()
      statics.defectionModuleData.setModuleTagNameKey(defectionModuleDataTagNameKey)
      this.m_defectionHelper = new ObjectDefectionHelper(this, statics.defectionModuleData)
      curB.push(this.m_defectionHelper)
    }

    if (tt.canPossiblyHaveAnyWeapon()) {
      // we only need a firingtracker and wshelper if we can possibly have a weapon.
      const weaponStatusModuleDataTagNameKey = key_ModuleTag_WeaponStatusHelper.key()
      statics.weaponStatusModuleData ??= new ObjectWeaponStatusHelperModuleData()
      statics.weaponStatusModuleData.setModuleTagNameKey(weaponStatusModuleDataTagNameKey)
      this.m_wsHelper = new ObjectWeaponStatusHelper(this, statics.weaponStatusModuleData)
      curB.push(this.m_wsHelper)

      const firingTrackerModuleDataTagNameKey = key_ModuleTag_FiringTrackerHelper.key()
      statics.firingTrackerModuleData ??= new FiringTrackerModuleData()
      statics.firingTrackerModuleData.setModuleTagNameKey(firingTrackerModuleDataTagNameKey)
      this.m_firingTracker = new FiringTracker(this, statics.firingTrackerModuleData)
      curB.push(this.m_firingTracker)

      const tempWeaponBonusHelperModuleDataTagNameKey = key_ModuleTag_TempWeaponBonusHelper.key()
      statics.tempWeaponBonusModuleData ??= new TempWeaponBonusHelperModuleData()
      statics.tempWeaponBonusModuleData.setModuleTagNameKey(tempWeaponBonusHelperModuleDataTagNameKey)
      this.m_tempWeaponBonusHelper = new TempWeaponBonusHelper(this, statics.tempWeaponBonusModuleData)
      curB.push(this.m_tempWeaponBonusHelper)
    }

    // behaviors are always done first, so they get into the publicModule arrays
    // before anything else.
    for (let modIdx = 0; modIdx < mi.getCount(); ++modIdx) {
      const modName = mi.getNthName(modIdx)
      if (modName === '') continue

      const newMod = G.TheModuleFactory!.newModule(this, modName, mi.getNthData(modIdx), ModuleType.MODULETYPE_BEHAVIOR) as BehaviorModule
      curB.push(newMod)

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
    for (const m of this.m_behaviors) {
      const sp = m.getSpecialPower()
      if (!sp) continue

      const spTemplate = sp.getSpecialPowerTemplate()
      if (spTemplate) SET_SPECIALPOWERMASK(this.m_specialPowerBits, spTemplate.getSpecialPowerType())
    }

    if (!this.isKindOf(KindOfType.KINDOF_PROJECTILE) && !this.isKindOf(KindOfType.KINDOF_INERT)) {
      // Notify script conditions to update conditions that consider unit counts.
      G.TheScriptEngine!.notifyOfObjectCreationOrDestruction()
      G.TheGameLogic!.updateObjectsChangedTriggerAreas()
    }

    // Everything (like weaponSet flags) is inited, so check if the WeaponSet needs to change.
    this.m_weaponSet.updateWeaponSet(this)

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
  }
  getNextObject(): Object | null { return this.m_next }
  updateObjValuesFromMapProperties(properties: Dict | null): void { return untranslated('Object::updateObjValuesFromMapProperties') }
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
  getDrawable(): Drawable | null { return this.m_drawable }
  getProducerID(): ObjectID { return this.m_producerID }
  setProducer(obj: Object | null): void { this.m_producerID = obj ? obj.getID() : ObjectID.INVALID_ID }
  getBuilderID(): ObjectID { return this.m_builderID }
  setBuilder(obj: Object | null): void { this.m_builderID = obj ? obj.getID() : ObjectID.INVALID_ID }
  enterGroup(group: AIGroup | null): void { return untranslated('Object::enterGroup') }
  leaveGroup(): void { return untranslated('Object::leaveGroup') }
  getGroup(): AIGroup | null { return untranslated('Object::getGroup') }
  isMobile(): boolean {
    if (this.isKindOf(KindOfType.KINDOF_IMMOBILE)) return false

    if (this.isDisabled()) return false

    return true
  }
  isAbleToAttack(): boolean { return untranslated('Object::isAbleToAttack') }
  maskObject(mask: boolean): void { return untranslated('Object::maskObject') }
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
  isUsingAirborneLocomotor(): boolean { return untranslated('Object::isUsingAirborneLocomotor') }
  onCapture(oldOwner: Player | null, newOwner: Player | null): void { return untranslated('Object::onCapture') }
  onDie(damageInfo: DamageInfo | null): void { return untranslated('Object::onDie') }
  attemptDamage(damageInfo: DamageInfo | null): void {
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
    damageInfo.in.m_kill = true // Triggers object to die no matter what.
    this.attemptDamage(damageInfo)
  }
  healCompletely(): void { this.attemptHealing(HUGE_DAMAGE_AMOUNT, null) }
  notifySubdualDamage(amount: number): void { return untranslated('Object::notifySubdualDamage') }
  doStatusDamage(status: ObjectStatusTypes, duration: number): void { return untranslated('Object::doStatusDamage') }
  doTempWeaponBonus(status: WeaponBonusConditionType, duration: number): void { return untranslated('Object::doTempWeaponBonus') }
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
      !this.testStatus(ObjectStatusTypes.OBJECT_STATUS_DETECTED) &&
      !this.testStatus(ObjectStatusTypes.OBJECT_STATUS_DISGUISED)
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

      const soundToPlay = new AudioEventRTS().set(G.TheAudio!.getMiscAudio()!.m_unitPromoted)
      soundToPlay.setObjectID(this.getID())
      G.TheAudio!.addAudioEvent(soundToPlay)
    }
  }
  getExperienceTracker(): ExperienceTracker | null { return this.m_experienceTracker }
  getVeterancyLevel(): VeterancyLevel { return this.m_experienceTracker ? this.m_experienceTracker.getVeterancyLevel() : VeterancyLevel.LEVEL_REGULAR }
  getName(): string { return this.m_name }
  setName(newName: string): void { this.m_name = newName }
  getTeam(): Team | null { return this.m_team }
  restoreOriginalTeam(): void {
    if (this.m_team === null || this.m_originalTeamName === '') return

    const origTeam = G.TheTeamFactory!.findTeam(this.m_originalTeamName)
    if (origTeam === null) return

    if (this.m_team === origTeam) return

    this.setTeam(origTeam)
  }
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
    for (const m of this.m_behaviors) {
      const collide = m.getCollide()
      if (!collide) continue

      // check each time thru the loop, in case a collide module sets it
      if (this.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_NO_COLLISIONS)) break
      collide.onCollide(other, loc, normal)
    }
  }
  getCarrierDeckHeight(): number { return untranslated('Object::getCarrierDeckHeight') }
  areModulesReady(): boolean { return this.m_modulesReady }
  /** No null at the end: `for (BehaviorModule** m = obj->getBehaviorModules(); *m; ++m)` is `for (const m of obj.getBehaviorModules())`. */
  getBehaviorModules(): BehaviorModule[] { return this.m_behaviors }
  getBodyModule(): BodyModuleInterface | null { return this.m_body }
  getContain(): ContainModuleInterface | null { return this.m_contain }
  getStealth(): StealthUpdate | null { return this.m_stealth }
  getSpawnBehaviorInterface(): SpawnBehaviorInterface | null { return untranslated('Object::getSpawnBehaviorInterface') }
  getProjectileUpdateInterface(): ProjectileUpdateInterface | null { return untranslated('Object::getProjectileUpdateInterface') }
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
    for (const m of this.m_behaviors) {
      const collide = m.getCollide()
      if (collide && collide.isSalvageCrateCollide()) return true
    }
    return false
  }
  getProductionUpdateInterface(): ProductionUpdateInterface | null { return untranslated('Object::getProductionUpdateInterface') }
  getDockUpdateInterface(): DockUpdateInterface | null { return untranslated('Object::getDockUpdateInterface') }
  findSpecialPowerModuleInterface(type: SpecialPowerType): SpecialPowerModuleInterface | null { return untranslated('Object::findSpecialPowerModuleInterface') }
  findAnyShortcutSpecialPowerModuleInterface(): SpecialPowerModuleInterface | null { return untranslated('Object::findAnyShortcutSpecialPowerModuleInterface') }
  findSpecialAbilityUpdate(type: SpecialPowerType): SpecialAbilityUpdate | null { return untranslated('Object::findSpecialAbilityUpdate') }
  findSpecialPowerCompletionDie(): SpecialPowerCompletionDie | null { return untranslated('Object::findSpecialPowerCompletionDie') }
  findSpecialPowerWithOverridableDestinationActive(type?: SpecialPowerType): SpecialPowerUpdateInterface | null { return untranslated('Object::findSpecialPowerWithOverridableDestinationActive') }
  findSpecialPowerWithOverridableDestination(type?: SpecialPowerType): SpecialPowerUpdateInterface | null { return untranslated('Object::findSpecialPowerWithOverridableDestination') }
  getCountermeasuresBehaviorInterface(): CountermeasuresBehaviorInterface | null { return untranslated('Object::getCountermeasuresBehaviorInterface') }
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
    if (this.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) return // No upgrade can run if we are under construction.  The three places that clear UnderConstruction will re-update us.

    if (this.testStatus(ObjectStatusTypes.OBJECT_STATUS_DESTROYED)) return // Patch 1.03 -- Fixes crash when you upgrade a fake GLA command center to a real one if (toxic or demo).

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

    if (this.m_isSelectable && !this.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNSELECTABLE) && !this.isEffectivelyDead()) return true

    return false
  }
  isMassSelectable(): boolean { return this.isSelectable() && !this.isKindOf(KindOfType.KINDOF_STRUCTURE) }
  setFormationID(id: FormationID): void { this.m_formationID = id }
  getFormationID(): FormationID { return this.m_formationID }
  setFormationOffset(offset: Coord2D): void { this.m_formationOffset.set(offset) }
  getFormationOffset(offset: Coord2D | null): void { offset!.set(this.m_formationOffset) }
  getHealthBoxPosition(pos: Coord3D): void { return untranslated('Object::getHealthBoxPosition') }
  getHealthBoxDimensions(healthBoxHeight: Ref<number>, healthBoxWidth: Ref<number>): boolean { return untranslated('Object::getHealthBoxDimensions') }
  isEffectivelyDead(): boolean { return (this.m_privateStatus & EFFECTIVELY_DEAD) !== 0 }
  setEffectivelyDead(dead: boolean): void {
    if (dead) this.m_privateStatus |= EFFECTIVELY_DEAD
    else this.m_privateStatus &= ~EFFECTIVELY_DEAD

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
  hasUpgrade(upgradeT: UpgradeTemplate | null): boolean { return untranslated('Object::hasUpgrade') }
  affectedByUpgrade(upgradeT: UpgradeTemplate | null): boolean { return untranslated('Object::affectedByUpgrade') }
  giveUpgrade(upgradeT: UpgradeTemplate | null): void { return untranslated('Object::giveUpgrade') }
  removeUpgrade(upgradeT: UpgradeTemplate | null): void { return untranslated('Object::removeUpgrade') }
  hasCountermeasures(): boolean { return untranslated('Object::hasCountermeasures') }
  reportMissileForCountermeasures(missile: Object | null): void { return untranslated('Object::reportMissileForCountermeasures') }
  calculateCountermeasureToDivertTo(victim: Object): ObjectID { return untranslated('Object::calculateCountermeasureToDivertTo') }
  calcNaturalRallyPoint(pt: Coord2D | null): void {
    const transform = this.getTransformMatrix()!
    const v = new Vector3()

    //
    // get the natural rally point from the template, this coord is in model space relative
    // to the model (0,0,0)
    //
    v.Set(0, 0, 0)

    // transform the point into world space
    Matrix3D.Transform_Vector(transform, v, v)

    // we're only concerned with the 2D elements for now
    pt!.x = v.X
    pt!.y = v.Y
  }
  setConstructionPercent(percent: number): void { this.m_constructionPercent = percent }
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
  friend_getConstPartitionData(): PartitionData | null { return this.m_partitionData }
  onPartitionCellChange(): void { return untranslated('Object::onPartitionCellChange') }
  handlePartitionCellMaintenance(): void { return untranslated('Object::handlePartitionCellMaintenance') }
  getVisionRange(): number { return untranslated('Object::getVisionRange') }
  setVisionRange(newVisionRange: number): void { return untranslated('Object::setVisionRange') }
  getShroudRange(): number { return untranslated('Object::getShroudRange') }
  setShroudRange(newShroudRange: number): void { return untranslated('Object::setShroudRange') }
  getShroudClearingRange(): number { return untranslated('Object::getShroudClearingRange') }
  setShroudClearingRange(newShroudClearingRange: number): void { return untranslated('Object::setShroudClearingRange') }
  setVisionSpied(setting: boolean, byWhom: number): void { return untranslated('Object::setVisionSpied') }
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
  getRadarPriority(): RadarPriorityType { return untranslated('Object::getRadarPriority') }
  getContainedBy(): Object | null { return this.m_containedBy }
  getContainedByFrame(): number { return this.m_containedByFrame }
  isContained(): boolean { return this.m_containedBy !== null }
  onContainedBy(containedBy: Object | null): void {
    this.setStatus(MASK_UNSELECTABLE)
    if (containedBy && containedBy.getContain()!.isEnclosingContainerFor(this)) this.setStatus(MASK_MASKED)
    else this.clearStatus(MASK_MASKED)
    this.m_containedBy = containedBy
    this.m_containedByFrame = G.TheGameLogic!.getFrame()

    this.handlePartitionCellMaintenance() // which should unlook me now that I am contained
  }
  onRemovedFrom(removedFrom: Object | null): void {
    this.clearStatus(MASK_MASKED_UNSELECTABLE)
    this.m_containedBy = null
    this.m_containedByFrame = 0

    this.handlePartitionCellMaintenance() // get a clean look, now that I am outdoors, again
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
  getSpecialPowerModule(specialPowerTemplate: SpecialPowerTemplate | null): SpecialPowerModuleInterface | null { return untranslated('Object::getSpecialPowerModule') }
  doSpecialPower(specialPowerTemplate: SpecialPowerTemplate | null, commandOptions: number, forced?: boolean): void { return untranslated('Object::doSpecialPower') }
  doSpecialPowerAtObject(specialPowerTemplate: SpecialPowerTemplate | null, obj: Object | null, commandOptions: number, forced?: boolean): void { return untranslated('Object::doSpecialPowerAtObject') }
  doSpecialPowerAtLocation(specialPowerTemplate: SpecialPowerTemplate | null, loc: Coord3D | null, angle: number, commandOptions: number, forced?: boolean): void { return untranslated('Object::doSpecialPowerAtLocation') }
  doSpecialPowerUsingWaypoints(specialPowerTemplate: SpecialPowerTemplate | null, way: Waypoint | null, commandOptions: number, forced?: boolean): void { return untranslated('Object::doSpecialPowerUsingWaypoints') }
  doCommandButton(commandButton: CommandButton | null, cmdSource: CommandSourceType): void { return untranslated('Object::doCommandButton') }
  doCommandButtonAtObject(commandButton: CommandButton | null, obj: Object | null, cmdSource: CommandSourceType): void { return untranslated('Object::doCommandButtonAtObject') }
  doCommandButtonAtPosition(commandButton: CommandButton | null, pos: Coord3D | null, cmdSource: CommandSourceType): void { return untranslated('Object::doCommandButtonAtPosition') }
  doCommandButtonUsingWaypoints(commandButton: CommandButton | null, way: Waypoint | null, cmdSource: CommandSourceType): void { return untranslated('Object::doCommandButtonUsingWaypoints') }
  getCommandSetString(): string { return untranslated('Object::getCommandSetString') }
  setCommandSetStringOverride(newCommandSetString: string): void { this.m_commandSetStringOverride = newCommandSetString }
  canProduceUpgrade(upgrade: UpgradeTemplate | null): boolean { return untranslated('Object::canProduceUpgrade') }
  reloadAllAmmo(now: boolean): void { this.m_weaponSet.reloadAllAmmo(this, now) }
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
  getMostPercentReadyToFireAnyWeapon(): number { return this.m_weaponSet.getMostPercentReadyToFireAnyWeapon() }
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
  adjustModelConditionForWeaponStatus(): void { return untranslated('Object::adjustModelConditionForWeaponStatus') }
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
  getLastVictimID(): ObjectID { return this.m_firingTracker ? this.m_firingTracker.getLastShotVictim() : ObjectID.INVALID_ID }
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
  setWeaponBonusCondition(wst: WeaponBonusConditionType): void { return untranslated('Object::setWeaponBonusCondition') }
  clearWeaponBonusCondition(wst: WeaponBonusConditionType): void { return untranslated('Object::clearWeaponBonusCondition') }
  testWeaponBonusCondition(wst: WeaponBonusConditionType): boolean { return (this.m_weaponBonusCondition & (1 << wst)) !== 0 }
  getWeaponBonusCondition(): number { return this.m_weaponBonusCondition }
  getSingleLogicalBonePosition(boneName: string | null, position: Coord3D | null, transform: Matrix3D | null): boolean { return untranslated('Object::getSingleLogicalBonePosition') }
  getSingleLogicalBonePositionOnTurret(whichTurret: WhichTurretType, boneName: string | null, position: Coord3D | null, transform: Matrix3D | null): boolean { return untranslated('Object::getSingleLogicalBonePositionOnTurret') }
  getMultiLogicalBonePosition(boneNamePrefix: string | null, maxBones: number, positions: Coord3D[] | null, transforms: Matrix3D[] | null, convertToWorld?: boolean): number { return untranslated('Object::getMultiLogicalBonePosition') }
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
  hasExitInterface(): boolean { return this.getObjectExitInterface() !== null }
  getShroudedStatus(playerIndex: number): ObjectShroudStatus {
    if (this.getTemplate()!.isKindOf(KindOfType.KINDOF_ALWAYS_VISIBLE)) return ObjectShroudStatus.OBJECTSHROUD_CLEAR

    if (this.m_partitionData) return this.m_partitionData.getShroudedStatus(playerIndex)

    // This can happen for objects removed from the partition system (e.g.,
    // for soldiers that are garrisoned inside a building).
    return ObjectShroudStatus.OBJECTSHROUD_CLEAR
  }
  /** The field itself, where the C++ gives a copy: who changes it, or keeps it while the object lives on, makes a clone(). */
  getDisabledFlags(): DisabledMaskType { return this.m_disabledMask }
  isDisabled(): boolean { return this.m_disabledMask.any() }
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

    if (this.isKindOf(KindOfType.KINDOF_SPAWNS_ARE_THE_WEAPONS)) {
      const sbi = this.getSpawnBehaviorInterface()
      // Kris: Patch 1.02 - December 17, 2003
      // Make sure slaves can recover from being disabled by subdual (stinger site soldier case)
      if (sbi) sbi.orderSlavesToClearDisabled(type)
    }

    this.m_disabledTillFrame[type] = NEVER
    this.m_disabledMask.set(type, 0)

    const myFlagsMinusExceptions = scratchDisabled.assign(this.getDisabledFlags())
    myFlagsMinusExceptions.clearAndSet(DISABLED_EXCEPTIONS, DISABLEDMASK_NONE)

    // to clarify, if I am NOT disabled by anything other than DISABLED_HELD, or DISABLED_SCRIPT_DISABLED
    if (myFlagsMinusExceptions.count() === 0) {
      // I have no disabled flag that is not one of the exceptions above.
      if (this.m_drawable) this.m_drawable.clearTintStatus(TintStatus.TINT_STATUS_DISABLED)
    }

    this.checkDisabledStatus() // in case we just edged

    // if we're no longer disabled by anything, then call the edge function.
    if (!this.isDisabled()) this.onDisabledEdge(false)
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
      this.m_disabledMask.set(type, frame > G.TheGameLogic!.getFrame())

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

      if (this.isKindOf(KindOfType.KINDOF_SPAWNS_ARE_THE_WEAPONS)) {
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
  isDisabledByType(type: DisabledType): boolean { return TEST_DISABLEDMASK(this.m_disabledMask, type) }
  getDisabledUntil(type: DisabledType = DisabledType.DISABLED_ANY): number {
    if (type === DisabledType.DISABLED_ANY) {
      let highestFrame = 0
      // Iterate through each disabled type and return the one with the highest frame.
      for (let i = 0; i < DisabledType.DISABLED_COUNT; i++) {
        if (this.m_disabledMask.test(i) && this.m_disabledTillFrame[i]! > highestFrame) highestFrame = this.m_disabledTillFrame[i]!
      }
      return highestFrame
    } else if (this.m_disabledMask.test(type)) {
      // Specific query.
      return this.m_disabledTillFrame[type]!
    }
    // Not disabled.
    return 0
  }
  pauseAllSpecialPowers(disabling: boolean): void {
    for (const m of this.m_behaviors) {
      const sp = m.getSpecialPower()
      if (!sp) continue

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
          this.m_disabledMask.set(type, 0)
        }
      }
    }
  }
  clearLeechRangeModeForAllWeapons(): void { return untranslated('Object::clearLeechRangeModeForAllWeapons') }
  getNumConsecutiveShotsFiredAtTarget(victim: Object | null): number { return untranslated('Object::getNumConsecutiveShotsFiredAtTarget') }
  setHealthBoxOffset(offset: Coord3D): void { this.m_healthBoxOffset.set(offset) }
  defect(newTeam: Team | null, detectionTime: number): void { return untranslated('Object::defect') }
  goInvulnerable(time: number): void { return untranslated('Object::goInvulnerable') }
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
  isFactionStructure(): boolean { return this.isAnyKindOf(KINDOFMASK_FS) }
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
  friend_adjustPowerForPlayer(incoming: boolean): void { return untranslated('Object::friend_adjustPowerForPlayer') }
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

    // After Switch
    if (this.m_team) {
      if (!this.m_team.isInList_TeamMemberList(this)) {
        this.m_team.prependTo_TeamMemberList(this)
        this.m_team.getControllingPlayer()!.becomingTeamMember(this, true)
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
  onDisabledEdge(becomingDisabled: boolean): void { return untranslated('Object::onDisabledEdge') }
  crc(xfer: Xfer | null): void { return untranslated('Object::crc') }
  xfer(xfer: Xfer | null): void { return untranslated('Object::xfer') }
  loadPostProcess(): void { return untranslated('Object::loadPostProcess') }
  handleShroud(): void { return untranslated('Object::handleShroud') }
  handleValueMap(): void { return untranslated('Object::handleValueMap') }
  handleThreatMap(): void { return untranslated('Object::handleThreatMap') }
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
        } else {
          // Shouldn't happen.
          if (!Object_statics.didWarn) {
            Object_statics.didWarn = true
            G.TheScriptEngine!.AppendDebugMessage('***WARNING - Too many nested trigger areas. ***', true)
          }
        }
      }
    }
  }
  look(): void { return untranslated('Object::look') }
  unlook(): void { return untranslated('Object::unlook') }
  shroud(): void { return untranslated('Object::shroud') }
  unshroud(): void { return untranslated('Object::unshroud') }
  addValue(): void { return untranslated('Object::addValue') }
  removeValue(): void { return untranslated('Object::removeValue') }
  addThreat(): void { return untranslated('Object::addThreat') }
  removeThreat(): void { return untranslated('Object::removeThreat') }
  override reactToTransformChange(oldMtx: Matrix3D | null, oldPos: Coord3D | null, oldAngle: number): void {
    const pos = this.getPosition()!
    if (Number.isNaN(pos.x) || Number.isNaN(pos.y) || Number.isNaN(pos.z)) G.TheGameLogic!.destroyObject(this)
    if (this.m_drawable) this.m_drawable.setTransformMatrix(this.getTransformMatrix())

    const posDiff = isPosDifferent(oldPos!, this.getPosition()!)
    const angDiff = isAngleDifferent(oldAngle, this.getOrientation())

    if (posDiff || angDiff) {
      if (this.m_partitionData) this.m_partitionData.makeDirty(true)

      if (this.getContain()) this.getContain()!.containReactToTransformChange()
    }

    if (posDiff) {
      this.setTriggerAreaFlagsForChangeInPosition() // Update for entered/exited

      G.TheTerrainLogic!.getExtent(mapExtent)
      if (mapExtent.isInRegionNoZ(this.getPosition()!)) this.m_privateStatus &= ~OFF_MAP
      else this.m_privateStatus |= OFF_MAP
    }
  }
  dlink_prev_TeamMemberList(): Object | null { return this.m_dlink_TeamMemberList.m_prev }
  dlink_next_TeamMemberList(): Object | null { return this.m_dlink_TeamMemberList.m_next }
  dlink_swapLinks_TeamMemberList(): void {
    const originalNext = this.m_dlink_TeamMemberList.m_next
    this.m_dlink_TeamMemberList.m_next = this.m_dlink_TeamMemberList.m_prev
    this.m_dlink_TeamMemberList.m_prev = originalNext
  }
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
  destroy(): void {}
}
