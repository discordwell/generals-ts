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

// Translated to TypeScript and changed: ScriptActions.cpp and ScriptActions.h.

import { AllowPlayerRelationship, type AttitudeType, AudioAffect, AudioEventRTS, AudioHandleSpecialValues, BuildableStatus, COMMAND_OPTION_NEED_OBJECT_TARGET, CaveInterface, type CommandButtonHuntUpdate, CommandOption, CommandSourceType, type ContainModuleInterface, Coord2D, Coord3D, DRAWABLE_FRAMES_PER_FLASH, DamageInfo, DamageType, DeathType, type DeliverPayloadAIUpdate, DisabledType, DistanceCalculationType, type EvacDisposition, FOREVER, FilterModes, FilterTypes, G, GUICommandType, GameWindow, GuardMode, HideControlBar, INVALID_ANGLE, IterOrderType, KINDOFMASK_NONE, KindOfType, LOGICFRAMES_PER_SECOND, LocomotorSetType, MAKE_KINDOF_MASK, MAKE_OBJECT_STATUS_MASK, MAP_XY_FACTOR, MAX_COMMANDS_PER_SET, Matrix3D, NAMEKEY, NEVER, NO_MAX_SHOTS_LIMIT, Object, ObjectID, ObjectScriptStatusBit, ObjectStatusTypes, PLAYERMASK_ALL, Parameter_GREATER, Parameter_GREATER_EQUAL, PartitionFilter, PartitionFilterAcceptByKindOf, PartitionFilterGarrisonable, PartitionFilterGarrisonableByPlayer, PartitionFilterOnMap, PartitionFilterPlayerAffiliation, PartitionFilterPolygonTrigger, PartitionFilterRejectByKindOf, PartitionFilterSameMapStatus, PartitionFilterThing, PartitionFilterUnmannedObject, PartitionFilterValidCommandButtonTarget, PartitionSolver, PlayerType, REAL_TO_INT_CEIL, RGBColor, RTS, RadarEventType, RailroadBehavior, Relationship, ScienceAvailabilityType, ScienceType, ScriptAction, ScriptAction_ScriptActionType, SequentialScript, ShowControlBar, SolutionType, SpecialPowerType, StaticNameKey, StickyBombUpdate, SubsystemInterface, SupplyWarehouseDockUpdate, TheObjectFlagsNames, type ThingTemplate, TimeOfDay, ValueOrThreat, Vector3, View_CameraLockType, View_CameraShakeType, ref, toInt, translate_UnicodeString } from './all.ts'

const fround = Math.fround

const REALLY_FAR = 100000 * MAP_XY_FACTOR

const key_DeliverPayloadAIUpdate = new StaticNameKey('DeliverPayloadAIUpdate')
const key_CommandButtonHuntUpdate = new StaticNameKey('CommandButtonHuntUpdate')

// when you set controlling player or merge teams, we don't always update all the upgrade stuff
// or the indicator color. this allows us to force the situation. (srj)
function updateTeamAndPlayerStuff(obj: Object | null, userData: unknown): void {
  if (obj) {
    obj.updateUpgradeModules()

    // srj sez: apparently we have to do this too, since Team::setControllingPlayer
    // does not. Might make more sense to do it there, but am scared to at this point.
    const draw = obj.getDrawable()
    if (draw) {
      if (G.TheWritableGlobalData!.m_timeOfDay === TimeOfDay.TIME_OF_DAY_NIGHT) draw.setIndicatorColor(obj.getNightIndicatorColor())
      else draw.setIndicatorColor(obj.getIndicatorColor())
    }
  }
}

export abstract class ScriptActionsInterface extends SubsystemInterface {
  abstract override init(): void
  abstract override reset(): void
  abstract override update(): void
  abstract executeAction(pAction: ScriptAction | null): void
  abstract closeWindows(suppressNewWindows: boolean): void
  // Called by the script engine in postProcessLoad()
  abstract doEnableOrDisableObjectDifficultyBonuses(enableBonuses: boolean): void
}

const SUBTITLE_DURATION = 8000

function getHumanPlayerMask(): number {
  // A fault of the original: nobody sets the mask before the players come in with `&=`. From 0 it stays 0 (docs/order.md).
  let mask = 0
  for (let i = 0; i < G.ThePlayerList!.getPlayerCount(); ++i) {
    const player = G.ThePlayerList!.getNthPlayer(i)!
    if (player.getPlayerType() === PlayerType.PLAYER_HUMAN) mask &= player.getPlayerMask()
  }

  return mask
}

const key_StickyBombUpdate = new StaticNameKey('StickyBombUpdate')

/** What doNamedSetBoobytrapped and doTeamSetBoobytrapped do with each object. In the C++ it stands in both. */
function setBoobytrapped(thingTemplateName: string, obj: Object): void {
  const thing = G.TheThingFactory!.findTemplate(thingTemplateName)
  if (thing) {
    const boobytrap = G.TheThingFactory!.newObject(thing, obj.getTeam())
    if (boobytrap) {
      const update = boobytrap.findUpdateModule(key_StickyBombUpdate.key()) as StickyBombUpdate | null
      if (update) {
        // The charge gets positioned randomly on the outside of the perimeter of the victim. For a sphere or a cylinder that leaves z unset, which is 0 (docs/order.md).
        const pos = new Coord3D()
        obj.getGeometryInfo().makeRandomOffsetOnPerimeter(pos)

        // Get the angle and transform matrix from the obj... then transform the calculated
        // position
        const transform = obj.getTransformMatrix()!
        const v = new Vector3(pos.x, pos.y, pos.z)
        Matrix3D.Transform_Vector(transform, v, v)
        pos.x = v.X
        pos.y = v.Y
        pos.z = v.Z

        update.initStickyBomb(obj, null, pos)
      }
    }
  }
}

/** Of W3DWater.cpp: hack to avoid including globaldata here. */
function doSkyBoxSet(startDraw: boolean): void {
  if (G.TheWritableGlobalData) G.TheWritableGlobalData.m_drawSkyBox = startDraw ? 1 : 0
}

function killTheObject(obj: Object | null, userObj: unknown): null {
  if (obj) obj.kill()
  return null
}

export class ScriptActions extends ScriptActionsInterface {
  static m_messageWindow: GameWindow | null = null
  m_suppressNewWindows: boolean = false
  m_unnamedUnit: string = ''
  constructor() {
    super()
    this.m_suppressNewWindows = false
    this.m_unnamedUnit = ''
  }
  override destroy(): void {
    this.reset() // just in case.
    super.destroy()
  }
  override init(): void {
    this.reset()
  }
  override reset(): void {
    this.m_suppressNewWindows = false
    this.closeWindows(false) // Close victory or defeat windows.
  }
  override update(): void {}
  override executeAction(pAction: ScriptAction): void {
    switch (pAction.getActionType()) {
      default:
        return
      case ScriptAction_ScriptActionType.DEBUG_MESSAGE_BOX:
        this.doDebugMessage(pAction.getParameter(0)!.getString(), true)
        return
      case ScriptAction_ScriptActionType.DEBUG_STRING:
        this.doDebugMessage(pAction.getParameter(0)!.getString(), false)
        return
      case ScriptAction_ScriptActionType.DAMAGE_MEMBERS_OF_TEAM:
        this.doDamageTeamMembers(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getReal())
        return
      case ScriptAction_ScriptActionType.MOVE_TEAM_TO:
        this.doMoveToWaypoint(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.MOVE_NAMED_UNIT_TO:
        this.doNamedMoveToWaypoint(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_SET_STATE:
        this.doSetTeamState(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_FOLLOW_WAYPOINTS:
        this.doTeamFollowWaypoints(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getInt() !== 0)
        return
      case ScriptAction_ScriptActionType.TEAM_FOLLOW_WAYPOINTS_EXACT:
        this.doTeamFollowWaypointsExact(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getInt() !== 0)
        return
      case ScriptAction_ScriptActionType.NAMED_FOLLOW_WAYPOINTS_EXACT:
        this.doNamedFollowWaypointsExact(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.SKIRMISH_FOLLOW_APPROACH_PATH:
        this.doTeamFollowSkirmishApproachPath(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getInt() !== 0)
        return
      case ScriptAction_ScriptActionType.SKIRMISH_MOVE_TO_APPROACH_PATH:
        this.doTeamMoveToSkirmishApproachPath(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.CREATE_REINFORCEMENT_TEAM:
        this.doCreateReinforcements(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.SKIRMISH_BUILD_BUILDING:
        this.doBuildBuilding(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.AI_PLAYER_BUILD_SUPPLY_CENTER:
        this.doBuildSupplyCenter(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getInt())
        return
      case ScriptAction_ScriptActionType.AI_PLAYER_BUILD_TYPE_NEAREST_TEAM:
        this.doBuildObjectNearestTeam(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getString())
        return
      case ScriptAction_ScriptActionType.AI_PLAYER_BUILD_UPGRADE:
        this.doBuildUpgrade(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.SKIRMISH_BUILD_BASE_DEFENSE_FRONT:
        this.doBuildBaseDefense(false)
        return
      case ScriptAction_ScriptActionType.SKIRMISH_BUILD_BASE_DEFENSE_FLANK:
        this.doBuildBaseDefense(true)
        return
      case ScriptAction_ScriptActionType.SKIRMISH_BUILD_STRUCTURE_FRONT:
        this.doBuildBaseStructure(pAction.getParameter(0)!.getString(), false)
        return
      case ScriptAction_ScriptActionType.SKIRMISH_BUILD_STRUCTURE_FLANK:
        this.doBuildBaseStructure(pAction.getParameter(0)!.getString(), true)
        return
      case ScriptAction_ScriptActionType.RECRUIT_TEAM:
        this.doRecruitTeam(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getReal())
        return
      case ScriptAction_ScriptActionType.PLAY_SOUND_EFFECT:
        this.doPlaySoundEffect(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.MOVE_CAMERA_TO:
        this.doMoveCameraTo(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getReal(), pAction.getParameter(2)!.getReal(), pAction.getParameter(3)!.getReal(), pAction.getParameter(4)!.getReal())
        return
      case ScriptAction_ScriptActionType.SETUP_CAMERA:
        this.doSetupCamera(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getReal(), pAction.getParameter(2)!.getReal(), pAction.getParameter(3)!.getString())
        return
      case ScriptAction_ScriptActionType.ZOOM_CAMERA:
        this.doZoomCamera(pAction.getParameter(0)!.getReal(), pAction.getParameter(1)!.getReal(), pAction.getParameter(2)!.getReal(), pAction.getParameter(3)!.getReal())
        return
      case ScriptAction_ScriptActionType.PITCH_CAMERA:
        this.doPitchCamera(pAction.getParameter(0)!.getReal(), pAction.getParameter(1)!.getReal(), pAction.getParameter(2)!.getReal(), pAction.getParameter(3)!.getReal())
        return
      case ScriptAction_ScriptActionType.CAMERA_FOLLOW_NAMED:
        this.doCameraFollowNamed(pAction.getParameter(0)!.getString(), pAction.getParameter(1) !== null && pAction.getParameter(1)!.getInt() !== 0)
        return
      case ScriptAction_ScriptActionType.CAMERA_STOP_FOLLOW:
        this.doStopCameraFollowUnit()
        return
      case ScriptAction_ScriptActionType.OVERSIZE_TERRAIN:
        this.doOversizeTheTerrain(pAction.getParameter(0)!.getInt())
        return
      case ScriptAction_ScriptActionType.CAMERA_MOD_LOOK_TOWARD:
        this.doModCameraLookToward(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.CAMERA_MOD_FINAL_LOOK_TOWARD:
        this.doModCameraFinalLookToward(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.MOVE_CAMERA_ALONG_WAYPOINT_PATH:
        this.doMoveCameraAlongWaypointPath(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getReal(), pAction.getParameter(2)!.getReal(), pAction.getParameter(3)!.getReal(), pAction.getParameter(4)!.getReal())
        return
      case ScriptAction_ScriptActionType.ROTATE_CAMERA:
        this.doRotateCamera(pAction.getParameter(0)!.getReal(), pAction.getParameter(1)!.getReal(), pAction.getParameter(2)!.getReal(), pAction.getParameter(3)!.getReal())
        return
      case ScriptAction_ScriptActionType.CAMERA_LOOK_TOWARD_OBJECT:
        this.doRotateCameraTowardObject(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getReal(), pAction.getParameter(2)!.getReal(), pAction.getParameter(3)!.getReal(), pAction.getParameter(4)!.getReal())
        return
      case ScriptAction_ScriptActionType.CAMERA_LOOK_TOWARD_WAYPOINT:
        this.doRotateCameraTowardWaypoint(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getReal(), pAction.getParameter(2)!.getReal(), pAction.getParameter(3)!.getReal(), pAction.getParameter(4)!.getInt() !== 0)
        return
      case ScriptAction_ScriptActionType.RESET_CAMERA:
        this.doResetCamera(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getReal(), pAction.getParameter(2)!.getReal(), pAction.getParameter(3)!.getReal())
        return
      case ScriptAction_ScriptActionType.MOVE_CAMERA_TO_SELECTION:
        this.doModCameraMoveToSelection()
        return
      case ScriptAction_ScriptActionType.CAMERA_MOD_FREEZE_TIME:
        G.TheTacticalView!.cameraModFreezeTime()
        return
      case ScriptAction_ScriptActionType.CAMERA_MOD_FREEZE_ANGLE:
        G.TheTacticalView!.cameraModFreezeAngle()
        return
      case ScriptAction_ScriptActionType.CAMERA_MOD_SET_FINAL_ZOOM:
        G.TheTacticalView!.cameraModFinalZoom(pAction.getParameter(0)!.getReal(), pAction.getParameter(1)!.getReal(), pAction.getParameter(2)!.getReal())
        return
      case ScriptAction_ScriptActionType.CAMERA_MOD_SET_FINAL_PITCH:
        G.TheTacticalView!.cameraModFinalPitch(pAction.getParameter(0)!.getReal(), pAction.getParameter(1)!.getReal(), pAction.getParameter(2)!.getReal())
        return
      case ScriptAction_ScriptActionType.CAMERA_MOD_SET_FINAL_SPEED_MULTIPLIER:
        G.TheTacticalView!.cameraModFinalTimeMultiplier(pAction.getParameter(0)!.getInt())
        return
      case ScriptAction_ScriptActionType.CAMERA_MOD_SET_ROLLING_AVERAGE:
        G.TheTacticalView!.cameraModRollingAverage(pAction.getParameter(0)!.getInt())
        return
      case ScriptAction_ScriptActionType.SET_VISUAL_SPEED_MULTIPLIER:
        G.TheTacticalView!.setTimeMultiplier(pAction.getParameter(0)!.getInt())
        return
      case ScriptAction_ScriptActionType.SUSPEND_BACKGROUND_SOUNDS:
        G.TheAudio!.pauseAudio(AudioAffect.AudioAffect_Sound)
        return
      case ScriptAction_ScriptActionType.RESUME_BACKGROUND_SOUNDS:
        G.TheAudio!.resumeAudio(AudioAffect.AudioAffect_Sound)
        return
      case ScriptAction_ScriptActionType.PLAY_SOUND_EFFECT_AT:
        this.doPlaySoundEffectAt(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.SET_INFANTRY_LIGHTING_OVERRIDE:
        this.doSetInfantryLightingOverride(pAction.getParameter(0)!.getReal())
        return
      case ScriptAction_ScriptActionType.RESET_INFANTRY_LIGHTING_OVERRIDE:
        this.doSetInfantryLightingOverride(-1)
        return
      case ScriptAction_ScriptActionType.QUICKVICTORY:
        this.doQuickVictory()
        return
      case ScriptAction_ScriptActionType.VICTORY:
        this.doVictory()
        return
      case ScriptAction_ScriptActionType.DEFEAT:
        this.doDefeat()
        return
      case ScriptAction_ScriptActionType.LOCALDEFEAT:
        this.doLocalDefeat()
        return
      case ScriptAction_ScriptActionType.CREATE_OBJECT: {
        const pos = new Coord3D()
        pAction.getParameter(2)!.getCoord3D(pos)
        this.doCreateObject(this.m_unnamedUnit, pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pos, pAction.getParameter(3)!.getReal())
        return
      }
      case ScriptAction_ScriptActionType.TEAM_ATTACK_TEAM:
        this.doAttack(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.NAMED_ATTACK_NAMED:
        this.doNamedAttack(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.CREATE_NAMED_ON_TEAM_AT_WAYPOINT:
        this.createUnitOnTeamAt(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getString(), pAction.getParameter(3)!.getString())
        return
      case ScriptAction_ScriptActionType.CREATE_UNNAMED_ON_TEAM_AT_WAYPOINT:
        this.createUnitOnTeamAt('', pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getString())
        return
      case ScriptAction_ScriptActionType.NAMED_APPLY_ATTACK_PRIORITY_SET:
        this.updateNamedAttackPrioritySet(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_APPLY_ATTACK_PRIORITY_SET:
        this.updateTeamAttackPrioritySet(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.SET_BASE_CONSTRUCTION_SPEED:
        this.updateBaseConstructionSpeed(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt())
        return
      case ScriptAction_ScriptActionType.NAMED_SET_ATTITUDE:
        this.updateNamedSetAttitude(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt())
        return
      case ScriptAction_ScriptActionType.TEAM_SET_ATTITUDE:
        this.updateTeamSetAttitude(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt())
        return
      case ScriptAction_ScriptActionType.NAMED_SET_REPULSOR:
        this.doNamedSetRepulsor(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt() !== 0)
        return
      case ScriptAction_ScriptActionType.TEAM_SET_REPULSOR:
        this.doTeamSetRepulsor(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt() !== 0)
        return
      case ScriptAction_ScriptActionType.NAMED_ATTACK_AREA:
        this.doNamedAttackArea(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.NAMED_ATTACK_TEAM:
        this.doNamedAttackTeam(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_ATTACK_AREA:
        this.doTeamAttackArea(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_ATTACK_NAMED:
        this.doTeamAttackNamed(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_LOAD_TRANSPORTS:
        this.doLoadAllTransports(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.NAMED_ENTER_NAMED:
        this.doNamedEnterNamed(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_ENTER_NAMED:
        this.doTeamEnterNamed(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.NAMED_EXIT_ALL:
        this.doNamedExitAll(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_EXIT_ALL:
        this.doTeamExitAll(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.NAMED_SET_EVAC_LEFT_OR_RIGHT:
        this.doNamedSetGarrisonEvacDisposition(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt())
        return
      case ScriptAction_ScriptActionType.NAMED_FOLLOW_WAYPOINTS:
        this.doNamedFollowWaypoints(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.NAMED_GUARD:
        this.doNamedGuard(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_GUARD:
        this.doTeamGuard(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_GUARD_POSITION:
        this.doTeamGuardPosition(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_GUARD_OBJECT:
        this.doTeamGuardObject(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_GUARD_AREA:
        this.doTeamGuardArea(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.NAMED_HUNT:
        this.doNamedHunt(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_HUNT:
        this.doTeamHunt(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_HUNT_WITH_COMMAND_BUTTON:
        this.doTeamHuntWithCommandButton(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.PLAYER_HUNT:
        this.doPlayerHunt(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.PLAYER_SELL_EVERYTHING:
        this.doPlayerSellEverything(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.PLAYER_DISABLE_BASE_CONSTRUCTION:
        this.doPlayerDisableBaseConstruction(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.PLAYER_DISABLE_FACTORIES:
        this.doPlayerDisableFactories(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.PLAYER_DISABLE_UNIT_CONSTRUCTION:
        this.doPlayerDisableUnitConstruction(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.PLAYER_ENABLE_BASE_CONSTRUCTION:
        this.doPlayerEnableBaseConstruction(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.PLAYER_ENABLE_FACTORIES:
        this.doPlayerEnableFactories(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.PLAYER_REPAIR_NAMED_STRUCTURE:
        this.doPlayerRepairStructure(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.PLAYER_ENABLE_UNIT_CONSTRUCTION:
        this.doPlayerEnableUnitConstruction(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.CAMERA_MOVE_HOME:
        this.doCameraMoveHome()
        return
      case ScriptAction_ScriptActionType.BUILD_TEAM:
        this.doBuildTeam(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.NAMED_DAMAGE:
        this.doNamedDamage(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt())
        return
      case ScriptAction_ScriptActionType.NAMED_DELETE:
        this.doNamedDelete(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_DELETE:
        this.doTeamDelete(pAction.getParameter(0)!.getString(), false)
        return
      case ScriptAction_ScriptActionType.TEAM_DELETE_LIVING:
        this.doTeamDelete(pAction.getParameter(0)!.getString(), true)
        return
      case ScriptAction_ScriptActionType.TEAM_WANDER:
        this.doTeamWander(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_WANDER_IN_PLACE:
        this.doTeamWanderInPlace(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_INCREASE_PRIORITY:
        this.doTeamIncreasePriority(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_DECREASE_PRIORITY:
        this.doTeamDecreasePriority(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_PANIC:
        this.doTeamPanic(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.NAMED_KILL:
        this.doNamedKill(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_KILL:
        this.doTeamKill(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.PLAYER_KILL:
        this.doPlayerKill(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.DISPLAY_TEXT:
        this.doDisplayText(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.DISPLAY_CINEMATIC_TEXT:
        this.doDisplayCinematicText(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getInt())
        return
      case ScriptAction_ScriptActionType.DEBUG_CRASH_BOX:
        return
      case ScriptAction_ScriptActionType.INGAME_POPUP_MESSAGE:
        this.doInGamePopupMessage(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt(), pAction.getParameter(2)!.getInt(), pAction.getParameter(3)!.getInt(), pAction.getParameter(4)!.getInt() !== 0)
        return
      case ScriptAction_ScriptActionType.CAMEO_FLASH:
        this.doCameoFlash(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt())
        return
      case ScriptAction_ScriptActionType.NAMED_FLASH:
        this.doNamedFlash(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt(), null)
        return
      case ScriptAction_ScriptActionType.TEAM_FLASH:
        this.doTeamFlash(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt(), null)
        return
      case ScriptAction_ScriptActionType.NAMED_FLASH_WHITE: {
        const c = new RGBColor()
        c.red = c.green = c.blue = 1
        this.doNamedFlash(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt(), c)
        return
      }
      case ScriptAction_ScriptActionType.NAMED_CUSTOM_COLOR:
        this.doNamedCustomColor(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt())
        return
      case ScriptAction_ScriptActionType.TEAM_FLASH_WHITE: {
        const c = new RGBColor()
        c.red = c.green = c.blue = 1
        this.doTeamFlash(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt(), c)
        return
      }
      case ScriptAction_ScriptActionType.MOVIE_PLAY_FULLSCREEN:
        this.doMoviePlayFullScreen(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.MOVIE_PLAY_RADAR:
        this.doMoviePlayRadar(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.SOUND_PLAY_NAMED:
        this.doSoundPlayFromNamed(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.SPEECH_PLAY:
        this.doSpeechPlay(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt() !== 0)
        return
      case ScriptAction_ScriptActionType.PLAYER_TRANSFER_OWNERSHIP_PLAYER:
        this.doPlayerTransferAssetsToPlayer(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.NAMED_TRANSFER_OWNERSHIP_PLAYER:
        this.doNamedTransferAssetsToPlayer(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.PLAYER_EXCLUDE_FROM_SCORE_SCREEN:
        this.excludePlayerFromScoreScreen(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.ENABLE_SCORING:
        this.enableScoring(true)
        return
      case ScriptAction_ScriptActionType.DISABLE_SCORING:
        this.enableScoring(false)
        return
      case ScriptAction_ScriptActionType.PLAYER_RELATES_PLAYER:
        this.updatePlayerRelationTowardPlayer(pAction.getParameter(0)!.getString(), pAction.getParameter(2)!.getInt(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.RADAR_CREATE_EVENT: {
        const pos = new Coord3D()
        pAction.getParameter(0)!.getCoord3D(pos)
        this.doRadarCreateEvent(pos, pAction.getParameter(1)!.getInt())
        return
      }
      case ScriptAction_ScriptActionType.OBJECT_CREATE_RADAR_EVENT:
        this.doObjectRadarCreateEvent(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt())
        return
      case ScriptAction_ScriptActionType.TEAM_CREATE_RADAR_EVENT:
        this.doTeamRadarCreateEvent(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt())
        return
      case ScriptAction_ScriptActionType.RADAR_DISABLE:
        this.doRadarDisable()
        return
      case ScriptAction_ScriptActionType.RADAR_ENABLE:
        this.doRadarEnable()
        return
      case ScriptAction_ScriptActionType.NAMED_SET_STEALTH_ENABLED:
        this.doNamedEnableStealth(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt() !== 0)
        return
      case ScriptAction_ScriptActionType.TEAM_SET_STEALTH_ENABLED:
        this.doTeamEnableStealth(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt() !== 0)
        return
      case ScriptAction_ScriptActionType.NAMED_SET_UNMANNED_STATUS:
        this.doNamedSetUnmanned(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_SET_UNMANNED_STATUS:
        this.doTeamSetUnmanned(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.NAMED_SET_BOOBYTRAPPED:
        this.doNamedSetBoobytrapped(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_SET_BOOBYTRAPPED:
        this.doTeamSetBoobytrapped(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.MAP_REVEAL_AT_WAYPOINT:
        this.doRevealMapAtWaypoint(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getReal(), pAction.getParameter(2)!.getString())
        return
      case ScriptAction_ScriptActionType.MAP_SHROUD_AT_WAYPOINT:
        this.doShroudMapAtWaypoint(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getReal(), pAction.getParameter(2)!.getString())
        return
      case ScriptAction_ScriptActionType.MAP_REVEAL_ALL:
        this.doRevealMapEntire(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.MAP_REVEAL_ALL_PERM:
        this.doRevealMapEntirePermanently(true, pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.MAP_REVEAL_ALL_UNDO_PERM:
        this.doRevealMapEntirePermanently(false, pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.MAP_SHROUD_ALL:
        this.doShroudMapEntire(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_AVAILABLE_FOR_RECRUITMENT:
        this.doTeamAvailableForRecruitment(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt() !== 0)
        return
      case ScriptAction_ScriptActionType.TEAM_COLLECT_NEARBY_FOR_TEAM:
        this.doCollectNearbyForTeam(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_MERGE_INTO_TEAM:
        this.doMergeTeamIntoTeam(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.IDLE_ALL_UNITS:
        this.doIdleAllPlayerUnits('')
        return
      case ScriptAction_ScriptActionType.RESUME_SUPPLY_TRUCKING:
        this.doResumeSupplyTruckingForIdleUnits('')
        return
      case ScriptAction_ScriptActionType.DISABLE_INPUT:
        this.doDisableInput()
        return
      case ScriptAction_ScriptActionType.ENABLE_INPUT:
        this.doEnableInput()
        return
      case ScriptAction_ScriptActionType.DISABLE_BORDER_SHROUD:
        this.doSetBorderShroud(false)
        return
      case ScriptAction_ScriptActionType.ENABLE_BORDER_SHROUD:
        this.doSetBorderShroud(true)
        return
      case ScriptAction_ScriptActionType.SOUND_AMBIENT_PAUSE:
        this.doAmbientSoundsPause(true)
        return
      case ScriptAction_ScriptActionType.SOUND_AMBIENT_RESUME:
        this.doAmbientSoundsPause(false)
        return
      case ScriptAction_ScriptActionType.MUSIC_SET_TRACK:
        this.doMusicTrackChange(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt() !== 0, pAction.getParameter(2)!.getInt() !== 0)
        return
      case ScriptAction_ScriptActionType.TEAM_GARRISON_SPECIFIC_BUILDING:
        this.doTeamGarrisonSpecificBuilding(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.EXIT_SPECIFIC_BUILDING:
        this.doExitSpecificBuilding(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_GARRISON_NEAREST_BUILDING:
        this.doTeamGarrisonNearestBuilding(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_EXIT_ALL_BUILDINGS:
        this.doTeamExitAllBuildings(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.NAMED_GARRISON_SPECIFIC_BUILDING:
        this.doUnitGarrisonSpecificBuilding(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.NAMED_GARRISON_NEAREST_BUILDING:
        this.doUnitGarrisonNearestBuilding(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.NAMED_EXIT_BUILDING:
        this.doUnitExitBuilding(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.PLAYER_GARRISON_ALL_BUILDINGS:
        this.doPlayerGarrisonAllBuildings(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.PLAYER_EXIT_ALL_BUILDINGS:
        this.doPlayerExitAllBuildings(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.CAMERA_LETTERBOX_BEGIN:
        this.doLetterBoxMode(true)
        return
      case ScriptAction_ScriptActionType.CAMERA_LETTERBOX_END:
        this.doLetterBoxMode(false)
        return
      case ScriptAction_ScriptActionType.CAMERA_BW_MODE_BEGIN:
        this.doBlackWhiteMode(true, pAction.getParameter(0) ? pAction.getParameter(0)!.getInt() : 0)
        return
      case ScriptAction_ScriptActionType.CAMERA_BW_MODE_END:
        this.doBlackWhiteMode(false, pAction.getParameter(0) ? pAction.getParameter(0)!.getInt() : 0)
        return
      case ScriptAction_ScriptActionType.DRAW_SKYBOX_BEGIN:
        this.doSkyBox(true)
        return
      case ScriptAction_ScriptActionType.DRAW_SKYBOX_END:
        this.doSkyBox(false)
        return
      case ScriptAction_ScriptActionType.SHOW_WEATHER:
        this.doWeather(pAction.getParameter(0)!.getInt() !== 0)
        return
      case ScriptAction_ScriptActionType.CAMERA_MOTION_BLUR:
        this.doCameraMotionBlur(pAction.getParameter(0)!.getInt() !== 0, pAction.getParameter(1)!.getInt() !== 0)
        return
      case ScriptAction_ScriptActionType.CAMERA_MOTION_BLUR_JUMP:
        this.doCameraMotionBlurJump(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt() !== 0)
        return
      case ScriptAction_ScriptActionType.CAMERA_MOTION_BLUR_FOLLOW:
        G.TheTacticalView!.setViewFilterMode((FilterModes.FM_VIEW_MB_PAN_ALPHA + pAction.getParameter(0)!.getInt()) as FilterModes)
        G.TheTacticalView!.setViewFilter(FilterTypes.FT_VIEW_MOTION_BLUR_FILTER)
        return
      case ScriptAction_ScriptActionType.CAMERA_MOTION_BLUR_END_FOLLOW:
        G.TheTacticalView!.setViewFilterMode(FilterModes.FM_VIEW_MB_END_PAN_ALPHA)
        G.TheTacticalView!.setViewFilter(FilterTypes.FT_VIEW_MOTION_BLUR_FILTER)
        return
      case ScriptAction_ScriptActionType.FREEZE_TIME:
        this.doFreezeTime()
        return
      case ScriptAction_ScriptActionType.UNFREEZE_TIME:
        this.doUnfreezeTime()
        return
      case ScriptAction_ScriptActionType.SHOW_MILITARY_CAPTION:
        this.doMilitaryCaption(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt())
        return
      case ScriptAction_ScriptActionType.CAMERA_SET_AUDIBLE_DISTANCE:
        this.doCameraSetAudibleDistance(pAction.getParameter(0)!.getReal())
        return
      case ScriptAction_ScriptActionType.SET_STOPPING_DISTANCE:
        this.doSetStoppingDistance(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getReal())
        return
      case ScriptAction_ScriptActionType.SET_FPS_LIMIT:
        if (!pAction.getParameter(0)!.getInt()) {
          G.TheGameEngine!.setFramesPerSecondLimit(G.TheWritableGlobalData!.m_framesPerSecondLimit)
        } else {
          G.TheGameEngine!.setFramesPerSecondLimit(pAction.getParameter(0)!.getInt())
        }
        // Setting the fps limit doesn't do much good if we don't use it.  jba.
        G.TheWritableGlobalData!.m_useFpsLimit = true
        return
      case ScriptAction_ScriptActionType.DISABLE_SPECIAL_POWER_DISPLAY:
        this.doDisableSpecialPowerDisplay()
        return
      case ScriptAction_ScriptActionType.ENABLE_SPECIAL_POWER_DISPLAY:
        this.doEnableSpecialPowerDisplay()
        return
      case ScriptAction_ScriptActionType.NAMED_HIDE_SPECIAL_POWER_DISPLAY:
        this.doNamedHideSpecialPowerDisplay(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.NAMED_SHOW_SPECIAL_POWER_DISPLAY:
        this.doNamedShowSpecialPowerDisplay(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.NAMED_SET_STOPPING_DISTANCE:
        this.doNamedSetStoppingDistance(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getReal())
        return
      case ScriptAction_ScriptActionType.NAMED_SET_HELD:
        this.doNamedSetHeld(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt() !== 0)
        return
      case ScriptAction_ScriptActionType.MUSIC_SET_VOLUME:
        this.doAudioSetVolume(AudioAffect.AudioAffect_Music, pAction.getParameter(0)!.getReal())
        return
      case ScriptAction_ScriptActionType.SOUND_SET_VOLUME:
        this.doAudioSetVolume((AudioAffect.AudioAffect_Sound | AudioAffect.AudioAffect_Sound3D) as AudioAffect, pAction.getParameter(0)!.getReal())
        return
      case ScriptAction_ScriptActionType.SPEECH_SET_VOLUME:
        this.doAudioSetVolume(AudioAffect.AudioAffect_Speech, pAction.getParameter(0)!.getReal())
        return
      case ScriptAction_ScriptActionType.TEAM_TRANSFER_TO_PLAYER:
        this.doTransferTeamToPlayer(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.PLAYER_SET_MONEY:
        this.doSetMoney(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt())
        return
      case ScriptAction_ScriptActionType.PLAYER_GIVE_MONEY:
        this.doGiveMoney(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt())
        return
      case ScriptAction_ScriptActionType.DISPLAY_COUNTDOWN_TIMER:
        this.doDisplayCountdownTimer(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.HIDE_COUNTDOWN_TIMER:
        this.doHideCountdownTimer(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.DISPLAY_COUNTER:
        this.doDisplayCounter(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.HIDE_COUNTER:
        this.doHideCounter(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.DISABLE_COUNTDOWN_TIMER_DISPLAY:
        this.doDisableCountdownTimerDisplay()
        return
      case ScriptAction_ScriptActionType.ENABLE_COUNTDOWN_TIMER_DISPLAY:
        this.doEnableCountdownTimerDisplay()
        return
      case ScriptAction_ScriptActionType.NAMED_STOP_SPECIAL_POWER_COUNTDOWN:
        this.doNamedStopSpecialPowerCountdown(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), true)
        return
      case ScriptAction_ScriptActionType.NAMED_START_SPECIAL_POWER_COUNTDOWN:
        this.doNamedStopSpecialPowerCountdown(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), false)
        return
      case ScriptAction_ScriptActionType.NAMED_SET_SPECIAL_POWER_COUNTDOWN:
        this.doNamedSetSpecialPowerCountdown(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getInt())
        return
      case ScriptAction_ScriptActionType.NAMED_ADD_SPECIAL_POWER_COUNTDOWN:
        this.doNamedAddSpecialPowerCountdown(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getInt())
        return
      case ScriptAction_ScriptActionType.NAMED_FIRE_SPECIAL_POWER_AT_WAYPOINT:
        this.doNamedFireSpecialPowerAtWaypoint(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getString())
        return
      case ScriptAction_ScriptActionType.SKIRMISH_FIRE_SPECIAL_POWER_AT_MOST_COST:
        this.doSkirmishFireSpecialPowerAtMostCost(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.NAMED_FIRE_SPECIAL_POWER_AT_NAMED:
        this.doNamedFireSpecialPowerAtNamed(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getString())
        return
      case ScriptAction_ScriptActionType.REFRESH_RADAR:
        this.doRadarRefresh()
        return
      case ScriptAction_ScriptActionType.NAMED_STOP:
        this.doNamedStop(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_STOP:
        this.doTeamStop(pAction.getParameter(0)!.getString(), false)
        return
      case ScriptAction_ScriptActionType.TEAM_STOP_AND_DISBAND:
        this.doTeamStop(pAction.getParameter(0)!.getString(), true)
        return
      case ScriptAction_ScriptActionType.CAMERA_TETHER_NAMED:
        this.doCameraTetherNamed(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt() !== 0, pAction.getParameter(2)!.getReal())
        return
      case ScriptAction_ScriptActionType.CAMERA_STOP_TETHER_NAMED:
        this.doCameraStopTetherNamed()
        return
      case ScriptAction_ScriptActionType.CAMERA_SET_DEFAULT:
        this.doCameraSetDefault(pAction.getParameter(0)!.getReal(), pAction.getParameter(1)!.getReal(), pAction.getParameter(2)!.getReal())
        return
      case ScriptAction_ScriptActionType.TEAM_SET_OVERRIDE_RELATION_TO_TEAM:
        this.doTeamSetOverrideRelationToTeam(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getInt())
        return
      case ScriptAction_ScriptActionType.TEAM_REMOVE_OVERRIDE_RELATION_TO_TEAM:
        this.doTeamRemoveOverrideRelationToTeam(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_REMOVE_ALL_OVERRIDE_RELATIONS:
        this.doTeamRemoveAllOverrideRelations(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_SET_OVERRIDE_RELATION_TO_PLAYER:
        this.doTeamSetOverrideRelationToPlayer(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getInt())
        return
      case ScriptAction_ScriptActionType.TEAM_REMOVE_OVERRIDE_RELATION_TO_PLAYER:
        this.doTeamRemoveOverrideRelationToPlayer(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.PLAYER_SET_OVERRIDE_RELATION_TO_TEAM:
        this.doPlayerSetOverrideRelationToTeam(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getInt())
        return
      case ScriptAction_ScriptActionType.PLAYER_REMOVE_OVERRIDE_RELATION_TO_TEAM:
        this.doPlayerRemoveOverrideRelationToTeam(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.NAMED_FIRE_WEAPON_FOLLOWING_WAYPOINT_PATH:
        this.doNamedFireWeaponFollowingWaypointPath(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.NAMED_USE_COMMANDBUTTON_ABILITY:
        this.doNamedUseCommandButtonAbility(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.NAMED_USE_COMMANDBUTTON_ABILITY_ON_NAMED:
        this.doNamedUseCommandButtonAbilityOnNamed(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getString())
        return
      case ScriptAction_ScriptActionType.NAMED_USE_COMMANDBUTTON_ABILITY_AT_WAYPOINT:
        this.doNamedUseCommandButtonAbilityAtWaypoint(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getString())
        return
      case ScriptAction_ScriptActionType.NAMED_USE_COMMANDBUTTON_ABILITY_USING_WAYPOINT_PATH:
        this.doNamedUseCommandButtonAbilityUsingWaypointPath(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_USE_COMMANDBUTTON_ABILITY:
        this.doTeamUseCommandButtonAbility(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_USE_COMMANDBUTTON_ABILITY_ON_NAMED:
        this.doTeamUseCommandButtonAbilityOnNamed(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_USE_COMMANDBUTTON_ABILITY_AT_WAYPOINT:
        this.doTeamUseCommandButtonAbilityAtWaypoint(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getString())
        return
      case ScriptAction_ScriptActionType.UNIT_EXECUTE_SEQUENTIAL_SCRIPT:
        this.doUnitStartSequentialScript(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), 0)
        return
      case ScriptAction_ScriptActionType.UNIT_EXECUTE_SEQUENTIAL_SCRIPT_LOOPING:
        this.doUnitStartSequentialScript(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), (pAction.getParameter(2)!.getInt() - 1) | 0)
        return
      case ScriptAction_ScriptActionType.UNIT_STOP_SEQUENTIAL_SCRIPT:
        this.doUnitStopSequentialScript(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_EXECUTE_SEQUENTIAL_SCRIPT:
        this.doTeamStartSequentialScript(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), 0)
        return
      case ScriptAction_ScriptActionType.TEAM_EXECUTE_SEQUENTIAL_SCRIPT_LOOPING:
        this.doTeamStartSequentialScript(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), (pAction.getParameter(2)!.getInt() - 1) | 0)
        return
      case ScriptAction_ScriptActionType.TEAM_STOP_SEQUENTIAL_SCRIPT:
        this.doTeamStopSequentialScript(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.UNIT_GUARD_FOR_FRAMECOUNT:
        this.doUnitGuardForFramecount(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt())
        return
      case ScriptAction_ScriptActionType.UNIT_IDLE_FOR_FRAMECOUNT:
        this.doUnitIdleForFramecount(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt())
        return
      case ScriptAction_ScriptActionType.TEAM_GUARD_FOR_FRAMECOUNT:
        // idles and does not guard, as in the original
        this.doTeamIdleForFramecount(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt())
        return
      case ScriptAction_ScriptActionType.TEAM_IDLE_FOR_FRAMECOUNT:
        this.doTeamIdleForFramecount(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt())
        return
      case ScriptAction_ScriptActionType.WATER_CHANGE_HEIGHT:
        this.doWaterChangeHeight(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getReal())
        return
      case ScriptAction_ScriptActionType.WATER_CHANGE_HEIGHT_OVER_TIME:
        this.doWaterChangeHeightOverTime(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getReal(), pAction.getParameter(2)!.getReal(), pAction.getParameter(3)!.getReal())
        return
      case ScriptAction_ScriptActionType.MAP_SWITCH_BORDER:
        this.doBorderSwitch(pAction.getParameter(0)!.getInt())
        return
      case ScriptAction_ScriptActionType.OBJECT_FORCE_SELECT:
        this.doForceObjectSelection(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getInt() !== 0, pAction.getParameter(3)!.getString())
        return
      case ScriptAction_ScriptActionType.UNIT_DESTROY_ALL_CONTAINED:
        this.doDestroyAllContained(pAction.getParameter(0)!.getString(), 0)
        return
      case ScriptAction_ScriptActionType.RADAR_FORCE_ENABLE:
        this.doRadarForceEnable()
        return
      case ScriptAction_ScriptActionType.RADAR_REVERT_TO_NORMAL:
        this.doRadarRevertNormal()
        return
      case ScriptAction_ScriptActionType.SCREEN_SHAKE:
        this.doScreenShake(pAction.getParameter(0)!.getInt())
        return
      case ScriptAction_ScriptActionType.TECHTREE_MODIFY_BUILDABILITY_OBJECT:
        this.doModifyBuildableStatus(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt())
        return
      case ScriptAction_ScriptActionType.SET_CAVE_INDEX:
        this.doSetCaveIndex(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt())
        return
      case ScriptAction_ScriptActionType.WAREHOUSE_SET_VALUE:
        this.doSetWarehouseValue(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt())
        return
      case ScriptAction_ScriptActionType.SOUND_DISABLE_TYPE:
        this.doSoundEnableType(pAction.getParameter(0)!.getString(), false)
        return
      case ScriptAction_ScriptActionType.SOUND_ENABLE_TYPE:
        this.doSoundEnableType(pAction.getParameter(0)!.getString(), true)
        return
      case ScriptAction_ScriptActionType.SOUND_ENABLE_ALL:
        this.doSoundEnableType('', true)
        return
      case ScriptAction_ScriptActionType.SOUND_REMOVE_ALL_DISABLED:
        this.doSoundRemoveAllDisabled()
        return
      case ScriptAction_ScriptActionType.SOUND_REMOVE_TYPE:
        this.doSoundRemoveType(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.AUDIO_OVERRIDE_VOLUME_TYPE:
        this.doSoundOverrideVolume(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getReal())
        return
      case ScriptAction_ScriptActionType.AUDIO_RESTORE_VOLUME_TYPE:
        this.doSoundOverrideVolume(pAction.getParameter(0)!.getString(), -100)
        return
      case ScriptAction_ScriptActionType.AUDIO_RESTORE_VOLUME_ALL_TYPE:
        this.doSoundOverrideVolume('', -100)
        return
      case ScriptAction_ScriptActionType.NAMED_SET_TOPPLE_DIRECTION: {
        const dir = new Coord3D()
        pAction.getParameter(1)!.getCoord3D(dir)
        this.doSetToppleDirection(pAction.getParameter(0)!.getString(), dir)
        return
      }
      case ScriptAction_ScriptActionType.UNIT_MOVE_TOWARDS_NEAREST_OBJECT_TYPE:
        this.doMoveUnitTowardsNearest(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_MOVE_TOWARDS_NEAREST_OBJECT_TYPE:
        this.doMoveTeamTowardsNearest(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getString())
        return
      case ScriptAction_ScriptActionType.NAMED_RECEIVE_UPGRADE:
        this.doUnitReceiveUpgrade(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.SKIRMISH_ATTACK_NEAREST_GROUP_WITH_VALUE:
        this.doSkirmishAttackNearestGroupWithValue(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt(), pAction.getParameter(2)!.getInt())
        return
      case ScriptAction_ScriptActionType.SKIRMISH_PERFORM_COMMANDBUTTON_ON_MOST_VALUABLE_OBJECT:
        this.doSkirmishCommandButtonOnMostValuable(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getReal(), pAction.getParameter(3)!.getInt() !== 0)
        return
      case ScriptAction_ScriptActionType.SKIRMISH_WAIT_FOR_COMMANDBUTTON_AVAILABLE_ALL:
        return
      case ScriptAction_ScriptActionType.SKIRMISH_WAIT_FOR_COMMANDBUTTON_AVAILABLE_PARTIAL:
        return
      case ScriptAction_ScriptActionType.TEAM_WAIT_FOR_NOT_CONTAINED_ALL:
        return
      case ScriptAction_ScriptActionType.TEAM_WAIT_FOR_NOT_CONTAINED_PARTIAL:
        return
      case ScriptAction_ScriptActionType.TEAM_SPIN_FOR_FRAMECOUNT:
        this.doTeamSpinForFramecount(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt())
        return
      case ScriptAction_ScriptActionType.TEAM_ALL_USE_COMMANDBUTTON_ON_NAMED:
        this.doTeamUseCommandButtonOnNamed(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_ALL_USE_COMMANDBUTTON_ON_NEAREST_ENEMY_UNIT:
        this.doTeamUseCommandButtonOnNearestEnemy(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_ALL_USE_COMMANDBUTTON_ON_NEAREST_GARRISONED_BUILDING:
        this.doTeamUseCommandButtonOnNearestGarrisonedBuilding(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_ALL_USE_COMMANDBUTTON_ON_NEAREST_KINDOF:
        this.doTeamUseCommandButtonOnNearestKindof(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getInt())
        return
      case ScriptAction_ScriptActionType.TEAM_ALL_USE_COMMANDBUTTON_ON_NEAREST_ENEMY_BUILDING:
        this.doTeamUseCommandButtonOnNearestBuilding(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_ALL_USE_COMMANDBUTTON_ON_NEAREST_ENEMY_BUILDING_CLASS:
        this.doTeamUseCommandButtonOnNearestBuildingClass(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getInt())
        return
      case ScriptAction_ScriptActionType.TEAM_ALL_USE_COMMANDBUTTON_ON_NEAREST_OBJECTTYPE:
        this.doTeamUseCommandButtonOnNearestObjectType(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_PARTIAL_USE_COMMANDBUTTON:
        this.doTeamPartialUseCommandButton(pAction.getParameter(0)!.getReal(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_CAPTURE_NEAREST_UNOWNED_FACTION_UNIT:
        this.doTeamCaptureNearestUnownedFactionUnit(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.PLAYER_CREATE_TEAM_FROM_CAPTURED_UNITS:
        this.doCreateTeamFromCapturedUnits(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.PLAYER_ADD_SKILLPOINTS:
        this.doPlayerAddSkillPoints(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt())
        return
      case ScriptAction_ScriptActionType.PLAYER_ADD_RANKLEVEL:
        this.doPlayerAddRankLevels(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt())
        return
      case ScriptAction_ScriptActionType.PLAYER_SET_RANKLEVEL:
        this.doPlayerSetRankLevel(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt())
        return
      case ScriptAction_ScriptActionType.PLAYER_SET_RANKLEVELLIMIT:
        this.doMapSetRankLevelLimit(pAction.getParameter(0)!.getInt())
        return
      case ScriptAction_ScriptActionType.PLAYER_GRANT_SCIENCE:
        this.doPlayerGrantScience(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.PLAYER_PURCHASE_SCIENCE:
        this.doPlayerPurchaseScience(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.PLAYER_SCIENCE_AVAILABILITY:
        this.doPlayerSetScienceAvailability(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_SET_EMOTICON:
        this.doTeamEmoticon(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getReal())
        return
      case ScriptAction_ScriptActionType.NAMED_SET_EMOTICON:
        this.doNamedEmoticon(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getReal())
        return
      case ScriptAction_ScriptActionType.OBJECTLIST_ADDOBJECTTYPE:
        this.doObjectTypeListMaintenance(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), true)
        return
      case ScriptAction_ScriptActionType.OBJECTLIST_REMOVEOBJECTTYPE:
        this.doObjectTypeListMaintenance(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), false)
        return
      case ScriptAction_ScriptActionType.MAP_REVEAL_PERMANENTLY_AT_WAYPOINT:
        this.doRevealMapAtWaypointPermanent(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getReal(), pAction.getParameter(2)!.getString(), pAction.getParameter(3)!.getString())
        return
      case ScriptAction_ScriptActionType.MAP_UNDO_REVEAL_PERMANENTLY_AT_WAYPOINT:
        this.doUndoRevealMapAtWaypointPermanent(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.EVA_SET_ENABLED_DISABLED:
        this.doEvaEnabledDisabled(pAction.getParameter(0)!.getInt() !== 0)
        return
      case ScriptAction_ScriptActionType.OPTIONS_SET_OCCLUSION_MODE:
        this.doSetOcclusionMode(pAction.getParameter(0)!.getInt() !== 0)
        return
      case ScriptAction_ScriptActionType.OPTIONS_SET_DRAWICON_UI_MODE:
        this.doSetDrawIconUIMode(pAction.getParameter(0)!.getInt() !== 0)
        return
      case ScriptAction_ScriptActionType.CAMERA_ENABLE_SLAVE_MODE:
        this.doC3CameraEnableSlaveMode(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.CAMERA_DISABLE_SLAVE_MODE:
        this.doC3CameraDisableSlaveMode()
        return
      case ScriptAction_ScriptActionType.CAMERA_ADD_SHAKER_AT:
        this.doC3CameraShake(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getReal(), pAction.getParameter(2)!.getReal(), pAction.getParameter(3)!.getReal())
        return
      case ScriptAction_ScriptActionType.OPTIONS_SET_PARTICLE_CAP_MODE:
        this.doSetDynamicLODMode(pAction.getParameter(0)!.getInt() !== 0)
        return
      case ScriptAction_ScriptActionType.SCRIPTING_OVERRIDE_HULK_LIFETIME:
        this.doOverrideHulkLifetime(pAction.getParameter(0)!.getReal())
        return
      case ScriptAction_ScriptActionType.NAMED_FACE_NAMED:
        this.doNamedFaceNamed(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.NAMED_FACE_WAYPOINT:
        this.doNamedFaceWaypoint(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_FACE_NAMED:
        this.doTeamFaceNamed(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.TEAM_FACE_WAYPOINT:
        this.doTeamFaceWaypoint(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.UNIT_AFFECT_OBJECT_PANEL_FLAGS:
        this.doAffectObjectPanelFlagsUnit(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getInt() !== 0)
        return
      case ScriptAction_ScriptActionType.TEAM_AFFECT_OBJECT_PANEL_FLAGS:
        this.doAffectObjectPanelFlagsTeam(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getInt() !== 0)
        return
      case ScriptAction_ScriptActionType.PLAYER_SELECT_SKILLSET:
        this.doAffectPlayerSkillset(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt())
        return
      case ScriptAction_ScriptActionType.COMMANDBAR_REMOVE_BUTTON_OBJECTTYPE:
        this.doRemoveCommandBarButton(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString())
        return
      case ScriptAction_ScriptActionType.COMMANDBAR_ADD_BUTTON_OBJECTTYPE_SLOT:
        this.doAddCommandBarButton(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getInt())
        return
      case ScriptAction_ScriptActionType.UNIT_SPAWN_NAMED_LOCATION_ORIENTATION: {
        const pos = new Coord3D()
        pAction.getParameter(3)!.getCoord3D(pos)
        this.doCreateObject(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getString(), pAction.getParameter(2)!.getString(), pos, pAction.getParameter(4)!.getReal())
        return
      }
      case ScriptAction_ScriptActionType.PLAYER_AFFECT_RECEIVING_EXPERIENCE:
        this.doAffectSkillPointsModifier(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getReal())
        return
      case ScriptAction_ScriptActionType.TEAM_GUARD_SUPPLY_CENTER:
        this.doGuardSupplyCenter(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt())
        return
      case ScriptAction_ScriptActionType.OBJECT_ALLOW_BONUSES:
        this.doEnableOrDisableObjectDifficultyBonuses(pAction.getParameter(0)!.getInt() !== 0)
        return
      case ScriptAction_ScriptActionType.TEAM_GUARD_IN_TUNNEL_NETWORK:
        this.doTeamGuardInTunnelNetwork(pAction.getParameter(0)!.getString())
        return
      case ScriptAction_ScriptActionType.RESIZE_VIEW_GUARDBAND:
        this.doResizeViewGuardband(pAction.getParameter(0)!.getReal(), pAction.getParameter(1)!.getReal())
        return
      case ScriptAction_ScriptActionType.DELETE_ALL_UNMANNED:
        this.deleteAllUnmanned()
        return
      case ScriptAction_ScriptActionType.CHOOSE_VICTIM_ALWAYS_USES_NORMAL:
        this.doChooseVictimAlwaysUsesNormal(pAction.getParameter(0)!.getInt() !== 0)
        return
      case ScriptAction_ScriptActionType.SET_TRAIN_HELD:
        this.doNamedSetTrainHeld(pAction.getParameter(0)!.getString(), pAction.getParameter(1)!.getInt() !== 0)
        return
      case ScriptAction_ScriptActionType.ENABLE_OBJECT_SOUND:
        this.doEnableObjectSound(pAction.getParameter(0)!.getString(), true)
        return
      case ScriptAction_ScriptActionType.DISABLE_OBJECT_SOUND:
        this.doEnableObjectSound(pAction.getParameter(0)!.getString(), false)
        return
    }
  }
  override closeWindows(suppressNewWindows: boolean): void {
    this.m_suppressNewWindows = suppressNewWindows

    if (ScriptActions.m_messageWindow) {
      G.TheWindowManager!.winDestroy(ScriptActions.m_messageWindow)
      ScriptActions.m_messageWindow = null
    }
  }
  override doEnableOrDisableObjectDifficultyBonuses(enableBonuses: boolean): void {
    // Loops over every object in the game, applying bonuses or not.
    let obj = G.TheGameLogic!.getFirstObject()
    while (obj) {
      obj.setReceivingDifficultyBonus(enableBonuses)
      obj = obj.getNextObject()
    }

    // notify the script engine of our decision
    G.TheScriptEngine!.setObjectsShouldReceiveDifficultyBonus(enableBonuses)
  }
  static clearWindow(): void {
    ScriptActions.m_messageWindow = null
  }
  changeObjectPanelFlagForSingleObject(obj: Object | null, flagToChange: string, newVal: boolean): void {
    // Enabled flag
    if (flagToChange === TheObjectFlagsNames[0]) {
      obj!.setScriptStatus(ObjectScriptStatusBit.OBJECT_STATUS_SCRIPT_DISABLED, !newVal)
      return
    }

    // Powered flag
    if (flagToChange === TheObjectFlagsNames[1]) {
      obj!.setScriptStatus(ObjectScriptStatusBit.OBJECT_STATUS_SCRIPT_UNPOWERED, !newVal)
      return
    }

    // Indestructible flag
    if (flagToChange === TheObjectFlagsNames[2]) {
      const body = obj!.getBodyModule()
      if (body) body.setIndestructible(newVal)
      return
    }

    // Unsellable flag
    if (flagToChange === TheObjectFlagsNames[3]) {
      obj!.setScriptStatus(ObjectScriptStatusBit.OBJECT_STATUS_SCRIPT_UNSELLABLE, newVal)
      return
    }

    // Selectable flag
    if (flagToChange === TheObjectFlagsNames[4]) {
      if (obj!.isSelectable() !== newVal) obj!.setSelectable(newVal)
      return
    }

    // AI Recruitable flag
    if (flagToChange === TheObjectFlagsNames[5]) {
      if (obj!.getAIUpdateInterface()) obj!.getAIUpdateInterface()!.setIsRecruitable(newVal)
      return
    }

    // Player targetable flag
    if (flagToChange === TheObjectFlagsNames[6]) {
      obj!.setScriptStatus(ObjectScriptStatusBit.OBJECT_STATUS_SCRIPT_TARGETABLE, newVal)
      return
    }
  }
  doChooseVictimAlwaysUsesNormal(enable: boolean): void {
    G.TheScriptEngine!.setChooseVictimAlwaysUsesNormal(enable)
  }
  doDebugMessage(msg: string, pause: boolean): void {
    G.TheScriptEngine!.AppendDebugMessage(msg, pause)
  }
  doPlaySoundEffect(sound: string): void {
    const audioEvent = new AudioEventRTS(sound)
    audioEvent.setIsLogicalAudio(true)
    audioEvent.setPlayerIndex(G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex())
    G.TheAudio!.addAudioEvent(audioEvent)
  }
  doMoveCameraTo(waypoint: string, sec: number, cameraStutterSec: number, easeIn: number, easeOut: number): void {
    for (let way = G.TheTerrainLogic!.getFirstWaypoint(); way; way = way.getNext()) {
      if (way.getName() === waypoint) {
        const destination = way.getLocation()!.clone()
        G.TheTacticalView!.moveCameraTo(destination, toInt(fround(sec * 1000)), toInt(fround(cameraStutterSec * 1000)), true, fround(easeIn * 1000), fround(easeOut * 1000))
        break
      }
    }
  }
  doSetupCamera(waypoint: string, zoom: number, pitch: number, lookAtWaypoint: string): void {
    const way = G.TheTerrainLogic!.getWaypointByName(waypoint)
    if (way === null) return
    const pos = way.getLocation()!.clone()
    const lookat = G.TheTerrainLogic!.getWaypointByName(lookAtWaypoint)
    if (lookat === null) return
    const destination = lookat.getLocation()!.clone()
    G.TheTacticalView!.moveCameraTo(pos, 0, 0, true, 0, 0)
    G.TheTacticalView!.cameraModLookToward(destination)
    G.TheTacticalView!.cameraModFinalPitch(pitch, 0, 0)
    G.TheTacticalView!.cameraModFinalZoom(zoom, 0, 0)
  }
  doRotateCamera(rotations: number, sec: number, easeIn: number, easeOut: number): void {
    G.TheTacticalView!.rotateCamera(rotations, toInt(fround(sec * 1000)), fround(easeIn * 1000), fround(easeOut * 1000))
  }
  doRotateCameraTowardObject(unitName: string, sec: number, holdSec: number, easeIn: number, easeOut: number): void {
    const unit = G.TheScriptEngine!.getUnitNamed(unitName)
    if (!unit) return
    G.TheTacticalView!.rotateCameraTowardObject(unit.getID(), toInt(fround(sec * 1000)), toInt(fround(holdSec * 1000)), fround(easeIn * 1000), fround(easeOut * 1000))
  }
  doRotateCameraTowardWaypoint(waypointName: string, sec: number, easeIn: number, easeOut: number, reverseRotation: boolean): void {
    const way = G.TheTerrainLogic!.getWaypointByName(waypointName)
    if (way === null) return
    G.TheTacticalView!.rotateCameraTowardPosition(way.getLocation(), toInt(fround(sec * 1000)), fround(easeIn * 1000), fround(easeOut * 1000), reverseRotation)
  }
  doPitchCamera(pitch: number, sec: number, easeIn: number, easeOut: number): void {
    G.TheTacticalView!.pitchCamera(pitch, toInt(fround(sec * 1000)), fround(easeIn * 1000), fround(easeOut * 1000))
  }
  doZoomCamera(zoom: number, sec: number, easeIn: number, easeOut: number): void {
    G.TheTacticalView!.zoomCamera(zoom, toInt(fround(sec * 1000)), fround(easeIn * 1000), fround(easeOut * 1000))
  }
  doResetCamera(waypoint: string, sec: number, easeIn: number, easeOut: number): void {
    for (let way = G.TheTerrainLogic!.getFirstWaypoint(); way; way = way.getNext()) {
      if (way.getName() === waypoint) {
        const destination = way.getLocation()!.clone()
        G.TheTacticalView!.resetCamera(destination, toInt(fround(sec * 1000)), fround(easeIn * 1000), fround(easeOut * 1000))
        break
      }
    }
  }
  doCameraFollowNamed(unit: string, snapToUnit: boolean): void {
    const theObj = G.TheScriptEngine!.getUnitNamed(unit)
    if (theObj) {
      G.TheTacticalView!.setCameraLock(theObj.getID())
      if (snapToUnit) G.TheTacticalView!.snapToCameraLock()

      G.TheTacticalView!.setSnapMode(View_CameraLockType.LOCK_FOLLOW, 0)
    }
  }
  doStopCameraFollowUnit(): void {
    G.TheTacticalView!.setCameraLock(ObjectID.INVALID_ID)
  }
  doCameraTetherNamed(unit: string, snapToUnit: boolean, play: number): void {
    const theObj = G.TheScriptEngine!.getUnitNamed(unit)
    if (theObj) {
      G.TheTacticalView!.setCameraLock(theObj.getID())
      if (snapToUnit) G.TheTacticalView!.snapToCameraLock()

      G.TheTacticalView!.setSnapMode(View_CameraLockType.LOCK_TETHER, play)
    }
  }
  doCameraStopTetherNamed(): void {
    G.TheTacticalView!.setCameraLock(ObjectID.INVALID_ID)
  }
  doCameraSetDefault(pitch: number, angle: number, maxHeight: number): void {
    G.TheTacticalView!.setDefaultView(pitch, angle, maxHeight)
  }
  doOversizeTheTerrain(amount: number): void {
    G.TheTerrainRenderObject?.oversizeTerrain(amount) // oversizeTheTerrain() of BaseHeightMap.cpp
    // The reference calls forceRedraw() here. The original scrolls there and back, which also ends a rotation of the camera.
    const offset = new Coord2D()
    offset.x = fround(0.0001)
    offset.y = fround(0.0001)
    G.TheTacticalView!.scrollBy(offset)
    offset.x = fround(-0.0001)
    offset.y = fround(-0.0001)
    G.TheTacticalView!.scrollBy(offset)
  }
  doMoveCameraAlongWaypointPath(waypoint: string, sec: number, cameraStutterSec: number, easeIn: number, easeOut: number): void {
    for (let way = G.TheTerrainLogic!.getFirstWaypoint(); way; way = way.getNext()) {
      if (way.getName() === waypoint) {
        G.TheTacticalView!.moveCameraAlongWaypointPath(way, toInt(fround(sec * 1000)), toInt(fround(cameraStutterSec * 1000)), true, fround(easeIn * 1000), fround(easeOut * 1000))
        break
      }
    }
  }
  doPlaySoundEffectAt(sound: string, waypoint: string): void {
    const way = G.TheTerrainLogic!.getWaypointByName(waypoint)
    if (!way) return

    const audioEvent = AudioEventRTS.of_Coord3D(sound, way.getLocation())
    audioEvent.setIsLogicalAudio(true)
    audioEvent.setPlayerIndex(G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex())
    G.TheAudio!.addAudioEvent(audioEvent)
  }
  doVictory(): void {
    this.closeWindows(false)
    G.TheGameLogic!.closeWindows()
    this.doDisableInput()
    if (!this.m_suppressNewWindows) {
      const localPlayer = G.ThePlayerList!.getLocalPlayer()!
      const showObserverWindow = localPlayer.isPlayerObserver() || G.TheScriptEngine!.hasShownMPLocalDefeatWindow()
      if (showObserverWindow) ScriptActions.m_messageWindow = G.TheWindowManager!.winCreateFromScript('Menus/ObserverQuit.wnd')
      else ScriptActions.m_messageWindow = G.TheWindowManager!.winCreateFromScript('Menus/Victorious.wnd')
    }
    if (G.TheCampaignManager) G.TheCampaignManager.SetVictorious(true)
    G.TheScriptEngine!.startEndGameTimer()
  }
  doQuickVictory(): void {
    this.closeWindows(false)
    G.TheGameLogic!.closeWindows()
    this.doDisableInput()
    if (G.TheCampaignManager) G.TheCampaignManager.SetVictorious(true)
    G.TheScriptEngine!.startQuickEndGameTimer()
  }
  doSetInfantryLightingOverride(setting: number): void {
    G.TheWritableGlobalData!.m_scriptOverrideInfantryLightScale = setting
  }
  doDamageTeamMembers(team: string, amount: number): void {
    const theTeam = G.TheScriptEngine!.getTeamNamed(team)
    // The team is the team based on the name, and the calling team (if any) and the team that
    // triggered the condition.  jba. :)
    if (theTeam) theTeam.damageTeamMembers(amount)
  }
  doModCameraMoveToSelection(): void {
    let count = 0
    const destination = new Coord3D()

    for (let d = G.TheGameClient!.firstDrawable(); d; d = d.getNextDrawable()) {
      if (d.isSelected()) {
        const pos = d.getPosition()!
        destination.x = fround(destination.x + pos.x)
        destination.y = fround(destination.y + pos.y)
        destination.z = fround(destination.z + pos.z)
        count++
      }
    }
    if (count) {
      destination.z = fround(destination.z / count)
      destination.x = fround(destination.x / count)
      destination.y = fround(destination.y / count)
      G.TheTacticalView!.cameraModFinalMoveTo(destination)
    }
  }
  doDefeat(): void {
    this.closeWindows(false)
    G.TheGameLogic!.closeWindows()
    this.doDisableInput()
    if (!this.m_suppressNewWindows) {
      const localPlayer = G.ThePlayerList!.getLocalPlayer()!
      const showObserverWindow = localPlayer.isPlayerObserver() || G.TheScriptEngine!.hasShownMPLocalDefeatWindow()
      if (showObserverWindow) ScriptActions.m_messageWindow = G.TheWindowManager!.winCreateFromScript('Menus/ObserverQuit.wnd')
      else ScriptActions.m_messageWindow = G.TheWindowManager!.winCreateFromScript('Menus/Defeat.wnd')
    }
    if (G.TheCampaignManager) G.TheCampaignManager.SetVictorious(false)
    G.TheScriptEngine!.startEndGameTimer()
  }
  doLocalDefeat(): void {
    G.TheScriptEngine!.markMPLocalDefeatWindowShown()
    this.closeWindows(false)
    G.TheGameLogic!.closeWindows()
    if (!this.m_suppressNewWindows) {
      if (!G.TheVictoryConditions!.amIObserver()) ScriptActions.m_messageWindow = G.TheWindowManager!.winCreateFromScript('Menus/LocalDefeat.wnd')
    }
    if (G.TheCampaignManager) G.TheCampaignManager.SetVictorious(false)
    G.TheScriptEngine!.startCloseWindowTimer()
  }
  doMoveToWaypoint(team: string, waypoint: string): void {
    const theTeam = G.TheScriptEngine!.getTeamNamed(team)

    // The team is the team based on the name, and the calling team (if any) and the team that
    // triggered the condition.  jba. :)
    if (theTeam) {
      const theGroup = G.TheAI!.createGroup()
      if (!theGroup) return

      theTeam.getTeamAsAIGroup(theGroup)
      const way = G.TheTerrainLogic!.getWaypointByName(waypoint)
      if (way) {
        const destination = way.getLocation()!.clone()
        theGroup.groupMoveToPosition(destination, false, CommandSourceType.CMD_FROM_SCRIPT)
      }
    }
  }
  doNamedMoveToWaypoint(unit: string, waypoint: string): void {
    const theObj = G.TheScriptEngine!.getUnitNamed(unit)
    if (theObj) {
      const way = G.TheTerrainLogic!.getWaypointByName(waypoint)
      if (!way) return

      const destination = way.getLocation()!.clone()

      const aiUpdate = theObj.getAIUpdateInterface()
      if (!aiUpdate) return

      aiUpdate.clearWaypointQueue()
      theObj.leaveGroup()
      aiUpdate.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_NORMAL)
      aiUpdate.aiMoveToPosition(destination, CommandSourceType.CMD_FROM_SCRIPT)
    }
  }
  doSetTeamState(team: string, state: string): void {
    const theTeam = G.TheScriptEngine!.getTeamNamed(team)
    // The team is the team based on the name, and the calling team (if any) and the team that
    // triggered the condition.  jba. :)
    if (theTeam) theTeam.setState(state)
  }
  doCreateReinforcements(team: string, waypoint: string): void {
    const theTeamProto = G.TheTeamFactory!.findTeamPrototype(team)

    let needToMoveToDestination = false
    //Validate the waypoint
    let way = G.TheTerrainLogic!.getWaypointByName(waypoint)
    if (way === null) return

    const destination = way.getLocation()!.clone()
    if (!theTeamProto) return
    const pInfo = theTeamProto.getTemplateInfo()!
    const origin = destination.clone()
    way = G.TheTerrainLogic!.getWaypointByName(pInfo.m_startReinforceWaypoint)
    if (way) {
      origin.set(way.getLocation()!)
      if (origin.x !== destination.x || origin.y !== destination.y) needToMoveToDestination = true
    }

    //Create the team (not the units inside team).
    const theTeam = G.TheTeamFactory!.createInactiveTeam(team)
    if (theTeam === null) return

    //Create the transport first (if applicable), so we can determine if it has paradrop capabilities.
    //If so, we'll be doing a lot of things differently!
    let transport: Object | null = null
    let contain: ContainModuleInterface | null = null
    const transportTemplate = G.TheThingFactory!.findTemplate(pInfo.m_transportUnitType)
    if (transportTemplate) {
      transport = G.TheThingFactory!.newObject(transportTemplate, theTeam)
      transport!.setPosition(origin)
      transport!.setOrientation(0)
      if (transport) contain = transport.getContain()
    }
    let transportCount = 1

    //Check to see if we have a transport, and if our transport has paradrop capabilities. If this is the
    //case, we'll need to create each unit inside "parachute containers".
    const key = key_DeliverPayloadAIUpdate.key()
    let dp: DeliverPayloadAIUpdate | null = null
    if (transport) dp = transport.findUpdateModule(key) as DeliverPayloadAIUpdate | null

    //Our tranport has a deliverPayload update module. This means it'll do airborned drops.
    let putInContainerTemplate: ThingTemplate | null = null
    if (dp) {
      //Check to see if we are packaging our units
      putInContainerTemplate = dp.getPutInContainerTemplateViaModuleData()
    }

    //Now create the units that make up the team.
    for (let i = 0; i < pInfo.m_numUnitsInfo; i++) {
      // get thing template based from map object name
      const unitTemplate = G.TheThingFactory!.findTemplate(pInfo.m_unitsInfo[i]!.unitThingName)
      const pos = origin.clone()
      if (unitTemplate && theTeam) {
        let obj: Object | null = null
        for (let j = 0; j < pInfo.m_unitsInfo[i]!.maxUnits; j++) {
          // create new object in the world
          obj = G.TheThingFactory!.newObject(unitTemplate, theTeam)
          if (obj) {
            /// @todo - have better positioning for reinforcement units.
            pos.x = fround(origin.x + 2.25 * j * obj.getGeometryInfo().getMajorRadius())
            pos.z = G.TheTerrainLogic!.getGroundHeight(pos.x, pos.y)
            obj.setPosition(pos)
            obj.setOrientation(0)
          }
        }
        if (obj) pos.y = fround(pos.y + fround(2 * obj.getGeometryInfo().getMajorRadius()))
      }
      origin.y = pos.y
    }
    origin.set(destination)
    if (pInfo.m_teamStartsFull) {
      // Have them load into transports in the team.
      const vecOfUnits: [ObjectID, number][] = []
      const vecOfTransports: [ObjectID, number][] = []

      for (const iter = theTeam.iterate_TeamMemberList(); !iter.done(); iter.advance()) {
        const obj = iter.cur()
        if (!obj) continue
        if (obj === transport) continue // Skip the one we created.  The team loads into the transports on the team for team starts full. jba
        if (obj.isKindOf(KindOfType.KINDOF_TRANSPORT)) {
          const contain = obj.getContain()
          if (contain) vecOfTransports.push([obj.getID(), contain.getContainMax() >>> 0])
        } else {
          let slots = obj.getTransportSlotCount()
          if (slots === 0) slots = 0x7fffff // 0 means lots.
          vecOfUnits.push([obj.getID(), slots >>> 0])
        }
      }

      // we've now built the necessary stuff. Partition the units.
      const partition = new PartitionSolver(vecOfUnits, vecOfTransports, SolutionType.PREFER_FAST_SOLUTION)
      partition.solve()
      const solution = partition.getSolution()
      for (let i = 0; i < solution.length; ++i) {
        const unit = G.TheGameLogic!.findObjectByID(solution[i]![0])
        const trans = G.TheGameLogic!.findObjectByID(solution[i]![1])
        if (!unit || !trans) continue
        const contain = trans.getContain()
        if (contain) contain.addToContain(unit)
      }
    }
    contain = null
    if (transport) contain = transport.getContain()
    if (contain) {
      for (const iter = theTeam.iterate_TeamMemberList(); !iter.done(); iter.advance()) {
        let obj = iter.cur()
        if (!obj) continue
        if (obj.getTemplate()!.isEquivalentTo(transport!.getTemplate())) {
          // it's our transport.
          continue
        }
        if (obj.getContainedBy() !== null) continue
        //Check to see if it's a valid transport for this unit, even if it's full.

        const pos = origin.clone()
        pos.x = fround(pos.x + fround(transportCount * transport!.getGeometryInfo().getMajorRadius()))
        pos.z = G.TheTerrainLogic!.getGroundHeight(pos.x, pos.y)

        if (contain && contain.isValidContainerFor(obj, false)) {
          //Now that we know it fits in the transport, check to see if it's full. If it is,
          //then we'll create a new transport.
          if (!contain.isValidContainerFor(obj, true)) {
            // full, try building another.
            transport = G.TheThingFactory!.newObject(transportTemplate, theTeam)
            transport!.setPosition(pos)
            transportCount++
            transport!.setOrientation(0)
            if (transport) contain = transport.getContain()
          }
          //If our unit is going to be put in another container (such as infantry being contained by a parachute)
          //do so now.
          if (putInContainerTemplate) {
            const container = G.TheThingFactory!.newObject(putInContainerTemplate, theTeam)!
            container.setPosition(pos)

            //Make sure this is valid.
            if (container.getContain() && container.getContain()!.isValidContainerFor(obj, true)) {
              container.getContain()!.addToContain(obj)
              obj = container
            }
          }

          //Add our unit to the transport.
          contain!.addToContain(obj)
        }
      }
    }

    if (theTeam) {
      if (transport) {
        for (const iter = theTeam.iterate_TeamMemberList(); !iter.done(); iter.advance()) {
          const obj = iter.cur()
          if (!obj) continue
          const ai = obj.getAIUpdateInterface()
          if (obj.getTemplate()!.isEquivalentTo(transport.getTemplate())) {
            if (dp) {
              dp.deliverPayloadViaModuleData(destination)
            }
            // it's our transport.
            else if (pInfo.m_transportsExit) {
              if (ai) {
                ai.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_NORMAL)
                ai.aiMoveToAndEvacuateAndExit(destination, CommandSourceType.CMD_FROM_SCRIPT)
              }
            } else {
              if (ai) {
                ai.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_NORMAL)
                ai.aiMoveToAndEvacuate(destination, CommandSourceType.CMD_FROM_SCRIPT)
              }
            }
          } else {
            // If there are any units that aren't transportable, move them to the goal.
            if (!obj.isDisabledByType(DisabledType.DISABLED_HELD)) {
              if (ai) {
                ai.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_NORMAL)
                ai.aiMoveToPosition(destination, CommandSourceType.CMD_FROM_SCRIPT)
              }
            }
          }
        }
      } else {
        theTeam.setActive()
        if (needToMoveToDestination) {
          const theGroup = G.TheAI!.createGroup()
          if (!theGroup) return
          theTeam.getTeamAsAIGroup(theGroup)
          theGroup.groupMoveToPosition(destination, false, CommandSourceType.CMD_FROM_SCRIPT)
        }
      }
    }
  }
  doModCameraLookToward(waypoint: string): void {
    for (let way = G.TheTerrainLogic!.getFirstWaypoint(); way; way = way.getNext()) {
      if (way.getName() === waypoint) {
        const destination = way.getLocation()!.clone()
        G.TheTacticalView!.cameraModLookToward(destination)
        break
      }
    }
  }
  doModCameraFinalLookToward(waypoint: string): void {
    for (let way = G.TheTerrainLogic!.getFirstWaypoint(); way; way = way.getNext()) {
      if (way.getName() === waypoint) {
        const destination = way.getLocation()!.clone()
        G.TheTacticalView!.cameraModFinalLookToward(destination)
        break
      }
    }
  }
  doCreateObject(objectName: string, thingName: string, teamName: string, pos: Coord3D | null, angle: number): void {
    let pOldObj: Object | null = null

    if (objectName !== this.m_unnamedUnit) {
      pOldObj = G.TheScriptEngine!.getUnitNamed(objectName)

      if (pOldObj && !pOldObj.isEffectivelyDead()) {
        G.TheScriptEngine!.AppendDebugMessage(`WARNING - Object with name ${objectName} already exists. Failed Create.`, false)
        // Unit by that name already exists
        return
      }
    }

    let theTeam = G.TheScriptEngine!.getTeamNamed(teamName)
    // The team is the team based on the name, and the calling team (if any) and the team that
    // triggered the condition.  jba. :)
    if (theTeam === null) {
      // We may need to create the team.
      theTeam = G.TheTeamFactory!.createTeam(teamName)
    }
    if (!theTeam) {
      G.TheScriptEngine!.AppendDebugMessage('***WARNING - Team not found:***', false)
      G.TheScriptEngine!.AppendDebugMessage(teamName, true)
      return
    }
    // get thing template based from map object name
    const thingTemplate = G.TheThingFactory!.findTemplate(thingName)
    if (thingTemplate) {
      // create new object in the world
      const obj = G.TheThingFactory!.newObject(thingTemplate, theTeam)
      if (obj) {
        if (objectName !== this.m_unnamedUnit) {
          obj.setName(objectName)
          if (pOldObj || G.TheScriptEngine!.didUnitExist(objectName)) G.TheScriptEngine!.transferObjectName(objectName, obj)
          else G.TheScriptEngine!.addObjectToCache(obj)
        }

        obj.setOrientation(angle)
        obj.setPosition(pos)

        if (obj.isKindOf(KindOfType.KINDOF_BLAST_CRATER)) { // since these footprints are permanent
          G.TheTerrainLogic!.createCraterInTerrain(obj)
          G.TheAI!.pathfinder()!.addObjectToPathfindMap(obj)
        }
      }
    }
  }
  doAttack(attackerName: string, victimName: string): void {
    const attackingTeam = G.TheScriptEngine!.getTeamNamed(attackerName)
    // The team is the team based on the name, and the calling team (if any) and the team that
    // triggered the condition.  jba. :)
    const victimTeam = G.TheScriptEngine!.getTeamNamed(victimName)

    // sanity
    if (attackingTeam === null || victimTeam === null) return

    const aiGroup = G.TheAI!.createGroup()
    if (!aiGroup) return

    attackingTeam.getTeamAsAIGroup(aiGroup)
    aiGroup.groupAttackTeam(victimTeam, NO_MAX_SHOTS_LIMIT, CommandSourceType.CMD_FROM_SCRIPT)
  }
  doNamedAttack(attackerName: string, victimName: string): void {
    const attackingObj = G.TheScriptEngine!.getUnitNamed(attackerName)
    const victimObj = G.TheScriptEngine!.getUnitNamed(victimName)

    if (!attackingObj || !victimObj) return

    const aiUpdate = attackingObj.getAIUpdateInterface()
    if (aiUpdate) {
      attackingObj.leaveGroup()
      aiUpdate.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_NORMAL)
      aiUpdate.aiForceAttackObject(victimObj, NO_MAX_SHOTS_LIMIT, CommandSourceType.CMD_FROM_SCRIPT)
    }
  }
  doBuildBuilding(buildingType: string): void {
    // This action ALWAYS occur on the current player.
    const thePlayer = G.TheScriptEngine!.getCurrentPlayer()
    if (thePlayer) thePlayer.buildSpecificBuilding(buildingType)
  }
  doBuildSupplyCenter(player: string, buildingType: string, cash: number): void {
    const thePlayer = G.TheScriptEngine!.getPlayerFromAsciiString(player)
    if (thePlayer) thePlayer.buildBySupplies(cash, buildingType)
  }
  doBuildObjectNearestTeam(playerName: string, buildingType: string, teamName: string): void {
    const thePlayer = G.TheScriptEngine!.getPlayerFromAsciiString(playerName)
    const theTeam = G.TheScriptEngine!.getTeamNamed(teamName)
    if (thePlayer && theTeam) thePlayer.buildSpecificBuildingNearestTeam(buildingType, theTeam)
  }
  doBuildUpgrade(player: string, upgrade: string): void {
    const thePlayer = G.TheScriptEngine!.getPlayerFromAsciiString(player)
    if (thePlayer) thePlayer.buildUpgrade(upgrade)
  }
  doBuildBaseDefense(flank: boolean): void {
    // This action ALWAYS occur on the current player.
    const thePlayer = G.TheScriptEngine!.getCurrentPlayer()
    if (thePlayer) thePlayer.buildBaseDefense(flank)
  }
  doBuildBaseStructure(buildingType: string, flank: boolean): void {
    // This action ALWAYS occur on the current player.
    const thePlayer = G.TheScriptEngine!.getCurrentPlayer()
    if (thePlayer) thePlayer.buildBaseDefenseStructure(buildingType, flank)
  }
  createUnitOnTeamAt(unitName: string, objType: string, teamName: string, waypoint: string): void {
    const pOldObj = G.TheScriptEngine!.getUnitNamed(unitName)

    if (pOldObj && !pOldObj.isEffectivelyDead()) {
      G.TheScriptEngine!.AppendDebugMessage(`WARNING - Object with name ${unitName} already exists. Failed Create.`, false)
      // Unit by that name already exists
      return
    }

    let theTeam = G.TheScriptEngine!.getTeamNamed(teamName)
    // The team is the team based on the name, and the calling team (if any) and the team that
    // triggered the condition.  jba. :)
    if (theTeam === null) {
      // We may need to create the team.
      theTeam = G.TheTeamFactory!.createTeam(teamName)
    }
    if (!theTeam) {
      G.TheScriptEngine!.AppendDebugMessage('***WARNING - Team not found:***', false)
      G.TheScriptEngine!.AppendDebugMessage(teamName, true)
      return
    }
    // get thing template based from map object name
    const thingTemplate = G.TheThingFactory!.findTemplate(objType)
    if (thingTemplate) {
      // create new object in the world
      const obj = G.TheThingFactory!.newObject(thingTemplate, theTeam)
      if (obj) {
        if (unitName !== this.m_unnamedUnit) {
          obj.setName(unitName)
          if (pOldObj || G.TheScriptEngine!.didUnitExist(unitName)) G.TheScriptEngine!.transferObjectName(unitName, obj)
          else G.TheScriptEngine!.addObjectToCache(obj)
        }

        const way = G.TheTerrainLogic!.getWaypointByName(waypoint)
        if (way) {
          const destination = way.getLocation()!.clone()
          obj.setPosition(destination)
        }
      }
    }
  }
  doNamedAttackArea(unitName: string, areaName: string): void {
    const theSrcUnit = G.TheScriptEngine!.getUnitNamed(unitName)
    if (!theSrcUnit) return

    const pTrig = G.TheScriptEngine!.getQualifiedTriggerAreaByName(areaName)
    if (!pTrig) return

    const aiUpdate = theSrcUnit.getAIUpdateInterface()
    if (!aiUpdate) return
    theSrcUnit.leaveGroup()
    aiUpdate.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_NORMAL)
    aiUpdate.aiAttackArea(pTrig, CommandSourceType.CMD_FROM_SCRIPT)
  }
  doNamedAttackTeam(unitName: string, teamName: string): void {
    const theSrcUnit = G.TheScriptEngine!.getUnitNamed(unitName)
    if (!theSrcUnit) return

    const theTeam = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!theTeam) return

    const aiUpdate = theSrcUnit.getAIUpdateInterface()
    if (!aiUpdate) return

    theSrcUnit.leaveGroup()
    aiUpdate.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_NORMAL)
    aiUpdate.aiAttackTeam(theTeam, NO_MAX_SHOTS_LIMIT, CommandSourceType.CMD_FROM_SCRIPT)
  }
  doTeamAttackArea(teamName: string, areaName: string): void {
    const theTeam = G.TheScriptEngine!.getTeamNamed(teamName)
    // The team is the team based on the name, and the calling team (if any) and the team that
    // triggered the condition.  jba. :)
    if (!theTeam) return

    const theGroup = G.TheAI!.createGroup()
    if (!theGroup) return

    theTeam.getTeamAsAIGroup(theGroup)

    const pTrig = G.TheScriptEngine!.getQualifiedTriggerAreaByName(areaName)
    if (!pTrig) return

    theGroup.groupAttackArea(pTrig, CommandSourceType.CMD_FROM_SCRIPT)
  }
  doTeamAttackNamed(teamName: string, unitName: string): void {
    const theTeam = G.TheScriptEngine!.getTeamNamed(teamName)
    // The team is the team based on the name, and the calling team (if any) and the team that
    // triggered the condition.  jba. :)
    if (!theTeam) return

    const theVictim = G.TheScriptEngine!.getUnitNamed(unitName)
    if (!theVictim) return

    const theGroup = G.TheAI!.createGroup()
    if (!theGroup) return

    theTeam.getTeamAsAIGroup(theGroup)
    theGroup.groupAttackObject(theVictim, NO_MAX_SHOTS_LIMIT, CommandSourceType.CMD_FROM_SCRIPT)
  }
  doNamedEnterNamed(unitSrcName: string, unitDestName: string): void {
    const theSrcUnit = G.TheScriptEngine!.getUnitNamed(unitSrcName)
    if (!theSrcUnit) return

    const theTransport = G.TheScriptEngine!.getUnitNamed(unitDestName)
    if (!theTransport) return

    const aiUpdate = theSrcUnit.getAIUpdateInterface()
    if (!aiUpdate) return
    theSrcUnit.leaveGroup()
    aiUpdate.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_NORMAL)
    aiUpdate.aiEnter(theTransport, CommandSourceType.CMD_FROM_SCRIPT)
  }
  doTeamEnterNamed(teamName: string, unitDestName: string): void {
    const theSrcTeam = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!theSrcTeam) return

    const theTransport = G.TheScriptEngine!.getUnitNamed(unitDestName)
    if (!theTransport) return

    const theGroup = G.TheAI!.createGroup()!
    theSrcTeam.getTeamAsAIGroup(theGroup)

    theGroup.groupEnter(theTransport, CommandSourceType.CMD_FROM_SCRIPT)
  }
  doNamedExitAll(unitName: string): void {
    const theTransport = G.TheScriptEngine!.getUnitNamed(unitName)
    if (!theTransport) return

    const aiUpdate = theTransport.getAIUpdateInterface()
    if (!aiUpdate) return

    theTransport.leaveGroup()
    aiUpdate.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_NORMAL)
    aiUpdate.aiEvacuate(false, CommandSourceType.CMD_FROM_SCRIPT)
  }
  doTeamExitAll(teamName: string): void {
    const theTeamOfTransports = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!theTeamOfTransports) return

    const theGroup = G.TheAI!.createGroup()!
    theTeamOfTransports.getTeamAsAIGroup(theGroup)

    theGroup.groupEvacuate(CommandSourceType.CMD_FROM_SCRIPT)
  }
  doNamedSetGarrisonEvacDisposition(unitName: string, disp: number): void {
    const theUnit = G.TheScriptEngine!.getUnitNamed(unitName)
    if (!theUnit) return

    const contain = theUnit.getContain()
    if (contain) contain.setEvacDisposition(disp as EvacDisposition)
    // should be safe to cast any-old int to this enum,
    // since only 1(EVAC_TO_LEFT) and 2(EVAC_TO_RIGHT) differ from default case
  }
  doNamedFollowWaypoints(unitName: string, waypointPathLabel: string): void {
    const theUnit = G.TheScriptEngine!.getUnitNamed(unitName)
    if (!theUnit) return
    const pos = theUnit.getPosition()!.clone()
    const aiUpdate = theUnit.getAIUpdateInterface()
    if (!aiUpdate) return

    const way = G.TheTerrainLogic!.getClosestWaypointOnPath(pos, waypointPathLabel)
    if (!way) return

    theUnit.leaveGroup()
    aiUpdate.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_NORMAL)
    aiUpdate.aiFollowWaypointPath(way, CommandSourceType.CMD_FROM_SCRIPT)
  }
  doTeamFollowWaypoints(teamName: string, waypointPathLabel: string, asTeam: boolean): void {
    const theTeam = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!theTeam) return

    const theGroup = G.TheAI!.createGroup()
    if (!theGroup) return
    theTeam.getTeamAsAIGroup(theGroup)
    let count = 0
    const pos = new Coord3D()

    // Get the center point for the team
    for (const iter = theTeam.iterate_TeamMemberList(); !iter.done(); iter.advance()) {
      const obj = iter.cur()!
      const objPos = obj.getPosition()!
      pos.x = fround(pos.x + objPos.x)
      pos.y = fround(pos.y + objPos.y)
      pos.z = fround(pos.z + objPos.z) // Not actually used by getClosestWaypointOnPath, but hey, might as well be correct.
      count++
    }
    if (count === 0) return // empty team.
    pos.x = fround(pos.x / count)
    pos.y = fround(pos.y / count)
    pos.z = fround(pos.z / count)

    const way = G.TheTerrainLogic!.getClosestWaypointOnPath(pos, waypointPathLabel)
    if (!way) return
    if (asTeam) theGroup.groupFollowWaypointPathAsTeam(way, CommandSourceType.CMD_FROM_SCRIPT)
    else theGroup.groupFollowWaypointPath(way, CommandSourceType.CMD_FROM_SCRIPT)
  }
  doTeamFollowWaypointsExact(teamName: string, waypointPathLabel: string, asTeam: boolean): void {
    const theTeam = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!theTeam) return

    const theGroup = G.TheAI!.createGroup()
    if (!theGroup) return
    theTeam.getTeamAsAIGroup(theGroup)
    let count = 0
    const pos = new Coord3D()

    // Get the center point for the team
    for (const iter = theTeam.iterate_TeamMemberList(); !iter.done(); iter.advance()) {
      const obj = iter.cur()!
      const objPos = obj.getPosition()!
      pos.x = fround(pos.x + objPos.x)
      pos.y = fround(pos.y + objPos.y)
      pos.z = fround(pos.z + objPos.z) // Not actually used by getClosestWaypointOnPath, but hey, might as well be correct.
      count++
    }
    if (count === 0) return // empty team.
    pos.x = fround(pos.x / count)
    pos.y = fround(pos.y / count)
    pos.z = fround(pos.z / count)

    const way = G.TheTerrainLogic!.getClosestWaypointOnPath(pos, waypointPathLabel)
    if (!way) return
    if (asTeam) theGroup.groupFollowWaypointPathAsTeamExact(way, CommandSourceType.CMD_FROM_SCRIPT)
    else theGroup.groupFollowWaypointPathExact(way, CommandSourceType.CMD_FROM_SCRIPT)
  }
  doNamedFollowWaypointsExact(unitName: string, waypointPathLabel: string): void {
    const theUnit = G.TheScriptEngine!.getUnitNamed(unitName)
    if (!theUnit) return
    const pos = theUnit.getPosition()!.clone()
    const aiUpdate = theUnit.getAIUpdateInterface()
    if (!aiUpdate) return

    const way = G.TheTerrainLogic!.getClosestWaypointOnPath(pos, waypointPathLabel)
    if (!way) return

    theUnit.leaveGroup()
    aiUpdate.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_NORMAL)
    aiUpdate.aiFollowWaypointPathExact(way, CommandSourceType.CMD_FROM_SCRIPT)
  }
  doTeamFollowSkirmishApproachPath(teamName: string, waypointPathLabel: string, asTeam: boolean): void {
    const theTeam = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!theTeam) return

    const theGroup = G.TheAI!.createGroup()
    if (!theGroup) return
    theTeam.getTeamAsAIGroup(theGroup)
    let count = 0
    const pos = new Coord3D()

    let firstUnit: Object | null = null
    // Get the center point for the team
    for (const iter = theTeam.iterate_TeamMemberList(); !iter.done(); iter.advance()) {
      const obj = iter.cur()!
      const objPos = obj.getPosition()!
      pos.x = fround(pos.x + objPos.x)
      pos.y = fround(pos.y + objPos.y)
      pos.z = fround(pos.z + objPos.z) // Not actually used by getClosestWaypointOnPath, but hey, might as well be correct.
      count++
      if (firstUnit === null) firstUnit = obj
    }
    if (count === 0) return // empty team.
    pos.x = fround(pos.x / count)
    pos.y = fround(pos.y / count)
    pos.z = fround(pos.z / count)

    const enemyPlayer = G.TheScriptEngine!.getSkirmishEnemyPlayer()
    if (enemyPlayer === null) return
    const mpNdx = enemyPlayer.getMpStartIndex() + 1

    const pathLabel = `${waypointPathLabel}${mpNdx}`
    const way = G.TheTerrainLogic!.getClosestWaypointOnPath(pos, pathLabel)
    if (!way) return

    const aiPlayer = G.TheScriptEngine!.getCurrentPlayer()
    if (aiPlayer && firstUnit) aiPlayer.checkBridges(firstUnit, way)

    if (asTeam) theGroup.groupFollowWaypointPathAsTeam(way, CommandSourceType.CMD_FROM_SCRIPT)
    else theGroup.groupFollowWaypointPath(way, CommandSourceType.CMD_FROM_SCRIPT)
  }
  doTeamMoveToSkirmishApproachPath(teamName: string, waypointPathLabel: string): void {
    const theTeam = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!theTeam) return

    const theGroup = G.TheAI!.createGroup()
    if (!theGroup) return
    theTeam.getTeamAsAIGroup(theGroup)
    let count = 0
    const pos = new Coord3D()

    // Get the center point for the team
    for (const iter = theTeam.iterate_TeamMemberList(); !iter.done(); iter.advance()) {
      const obj = iter.cur()!
      const objPos = obj.getPosition()!
      pos.x = fround(pos.x + objPos.x)
      pos.y = fround(pos.y + objPos.y)
      pos.z = fround(pos.z + objPos.z) // Not actually used by getClosestWaypointOnPath, but hey, might as well be correct.
      count++
    }
    if (count === 0) return // empty team.
    pos.x = fround(pos.x / count)
    pos.y = fround(pos.y / count)
    pos.z = fround(pos.z / count)

    const enemyPlayer = G.TheScriptEngine!.getSkirmishEnemyPlayer()
    if (enemyPlayer === null) return
    const mpNdx = enemyPlayer.getMpStartIndex() + 1

    const pathLabel = `${waypointPathLabel}${mpNdx}`
    const way = G.TheTerrainLogic!.getClosestWaypointOnPath(pos, pathLabel)
    if (!way) return
    theGroup.groupMoveToPosition(way.getLocation(), false, CommandSourceType.CMD_FROM_SCRIPT)
  }
  doNamedHunt(unitName: string): void {
    const theUnit = G.TheScriptEngine!.getUnitNamed(unitName)
    if (!theUnit) return

    const aiUpdate = theUnit.getAIUpdateInterface()
    if (!aiUpdate) return

    aiUpdate.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_NORMAL)
    aiUpdate.aiHunt(CommandSourceType.CMD_FROM_SCRIPT)
  }
  doTeamHunt(teamName: string): void {
    const theTeam = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!theTeam) return

    const theGroup = G.TheAI!.createGroup()
    if (!theGroup) return
    theTeam.getTeamAsAIGroup(theGroup)

    theGroup.groupHunt(CommandSourceType.CMD_FROM_SCRIPT)
  }
  doTeamHuntWithCommandButton(teamName: string, ability: string): void {
    const theTeam = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!theTeam) return

    const commandButton = G.TheControlBar!.findCommandButton(ability)
    if (!commandButton) return

    switch (commandButton.getCommandType()) {
      case GUICommandType.GUI_COMMAND_SPECIAL_POWER:
        if (commandButton.getSpecialPowerTemplate()) {
          if (commandButton.getOptions() & COMMAND_OPTION_NEED_OBJECT_TARGET) {
            // OK, we can hunt with a power that targets an object.
            break
          }
          G.TheScriptEngine!.AppendDebugMessage(`ERROR-Team hunt with command button - cannot hunt with ability ${ability}`, false)
          return
        }
        return
      case GUICommandType.GUI_COMMAND_SWITCH_WEAPON:
      case GUICommandType.GUI_COMMAND_FIRE_WEAPON:
        // ok, we can hunt with a weapon.
        break

      case GUICommandType.GUICOMMANDMODE_HIJACK_VEHICLE:
      case GUICommandType.GUICOMMANDMODE_CONVERT_TO_CARBOMB:
      case GUICommandType.GUICOMMANDMODE_SABOTAGE_BUILDING:
        //Various enter type hunts.
        if (RTS.GENERALS) return
        break

      default:
        G.TheScriptEngine!.AppendDebugMessage(`ERROR-Team hunt with command button - cannot hunt with ability ${ability}`, false)
        return
    }

    // Have all the members of the team do the command button.
    for (const iter = theTeam.iterate_TeamMemberList(); !iter.done(); iter.advance()) {
      const obj = iter.cur()!
      const ai = obj.getAIUpdateInterface()
      if (!ai) continue
      let foundCommand = false
      const commandSet = G.TheControlBar!.findCommandSet(obj.getCommandSetString())
      if (commandSet) {
        for (let i = 0; i < MAX_COMMANDS_PER_SET; i++) {
          const aCommandButton = commandSet.getCommandButton(i)
          if (commandButton === aCommandButton) {
            //We found the matching command button so now order the unit to do what the button wants.
            foundCommand = true
            break
          }
        }
      }
      if (!foundCommand) {
        G.TheScriptEngine!.AppendDebugMessage(`Error - Team hunt with command button - unit type '${obj.getTemplate()!.getName()}' is not valid for ability ${ability}`, false)
        continue
      }

      switch (commandButton.getCommandType()) {
        case GUICommandType.GUI_COMMAND_FIRE_WEAPON:
        case GUICommandType.GUI_COMMAND_SWITCH_WEAPON:
        case GUICommandType.GUI_COMMAND_SPECIAL_POWER:
        case GUICommandType.GUICOMMANDMODE_HIJACK_VEHICLE:
        case GUICommandType.GUICOMMANDMODE_CONVERT_TO_CARBOMB:
        case GUICommandType.GUICOMMANDMODE_SABOTAGE_BUILDING: {
          const huntUpdate = obj.findUpdateModule(key_CommandButtonHuntUpdate.key()) as CommandButtonHuntUpdate | null
          if (huntUpdate) huntUpdate.setCommandButton(ability)
          else G.TheScriptEngine!.AppendDebugMessage(`Error - Team hunt with command button - unit type '${obj.getTemplate()!.getName()}' requires CommandButtonHuntUpdate in .ini definition to hunt with ${ability}`, false)
          break
        }
      }
    }
  }
  doPlayerHunt(playerName: string): void {
    const pPlayer = G.TheScriptEngine!.getPlayerFromAsciiString(playerName)

    if (!pPlayer) return
    pPlayer.setUnitsShouldHunt(true, CommandSourceType.CMD_FROM_SCRIPT)
  }
  doNamedDelete(unitName: string): void {
    const theUnit = G.TheScriptEngine!.getUnitNamed(unitName)
    if (!theUnit) return

    G.TheGameLogic!.destroyObject(theUnit)
  }
  doTeamGarrisonSpecificBuilding(teamName: string, buildingName: string): void {
    const theTeam = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!theTeam) return

    const theBuilding = G.TheScriptEngine!.getUnitNamed(buildingName)
    if (!theBuilding) return

    if (!theBuilding.getContain()) return
    const player = theBuilding.getContain()!.getPlayerWhoEntered()

    // Also a container that is no structure, when the player's own units are inside.
    if (!((theBuilding.isKindOf(KindOfType.KINDOF_STRUCTURE) && player === 0) || player === theTeam.getControllingPlayer()!.getPlayerMask())) return

    const theGroup = G.TheAI!.createGroup()
    if (!theGroup) return

    theTeam.getTeamAsAIGroup(theGroup)
    theGroup.groupEnter(theBuilding, CommandSourceType.CMD_FROM_SCRIPT)
  }
  doTeamGarrisonNearestBuilding(teamName: string): void {
    const theTeam = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!theTeam) return

    const diter = theTeam.iterate_TeamMemberList()
    const leader = diter.cur()
    if (!leader) return

    const filters: PartitionFilter[] = []

    const f1 = new PartitionFilterAcceptByKindOf(MAKE_KINDOF_MASK(KindOfType.KINDOF_FS_INTERNET_CENTER), KINDOFMASK_NONE)
    const f2 = new PartitionFilterGarrisonableByPlayer(theTeam.getControllingPlayer(), true, CommandSourceType.CMD_FROM_SCRIPT)

    // If the leader is a hacker, then look for an internet center instead of a normal building!
    if (leader.isKindOf(KindOfType.KINDOF_MONEY_HACKER)) filters.push(f1)
    // If the leader ISN'T a hacker, then look for standard fare garrisonable buildings (internet centers won't show up)!
    else filters.push(f2)

    const filterMapStatus = new PartitionFilterSameMapStatus(leader)
    filters.push(filterMapStatus)

    const iter = G.ThePartitionManager!.iterateObjectsInRange(leader, REALLY_FAR, DistanceCalculationType.FROM_CENTER_3D, filters, IterOrderType.ITER_SORTED_NEAR_TO_FAR)!
    try {
      // here's what we do. Find out how many slots each building has open, and tell each unit individually to
      // garrison a specific building. We won't use the partition solver because we've already done most of the work

      for (let theBuilding = iter.first(); theBuilding; theBuilding = iter.next()) {
        const cmi = theBuilding.getContain()
        if (!cmi) continue

        const slotsAvailable = (cmi.getContainMax() - cmi.getContainCount()) | 0
        for (let i = 0; i < slotsAvailable; ) {
          const obj = diter.cur()
          if (diter.done() || !obj) return

          const ai = obj.getAIUpdateInterface()
          if (ai && obj.isKindOf(KindOfType.KINDOF_INFANTRY) && !obj.isKindOf(KindOfType.KINDOF_NO_GARRISON)) {
            ai.aiEnter(theBuilding, CommandSourceType.CMD_FROM_SCRIPT)
            ++i
          }
          diter.advance()
        }
      }
    } finally {
      iter.destroy()
    }
  }
  doTeamExitAllBuildings(teamName: string): void {
    const theTeam = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!theTeam) return

    for (const iter = theTeam.iterate_TeamMemberList(); !iter.done(); iter.advance()) {
      const obj = iter.cur()
      if (!obj) continue

      const ai = obj.getAIUpdateInterface()
      if (!ai) continue

      ai.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_NORMAL)
      ai.aiExit(null, CommandSourceType.CMD_FROM_SCRIPT)
    }
  }
  doExitSpecificBuilding(buildingName: string): void {
    const theBuilding = G.TheScriptEngine!.getUnitNamed(buildingName)
    if (!theBuilding) return

    if (!theBuilding.isKindOf(KindOfType.KINDOF_STRUCTURE)) return

    const ai = theBuilding.getAIUpdateInterface()
    if (ai) {
      ai.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_NORMAL)
      ai.aiEvacuate(false, CommandSourceType.CMD_FROM_SCRIPT)
      return
    }

    const contain = theBuilding.getContain()
    if (contain) contain.removeAllContained(false)
  }
  doUnitGarrisonSpecificBuilding(unitName: string, buildingName: string): void {
    const theUnit = G.TheScriptEngine!.getUnitNamed(unitName)
    if (!theUnit) return

    const theBuilding = G.TheScriptEngine!.getUnitNamed(buildingName)
    if (!theBuilding) return

    const contain = theBuilding.getContain()
    if (!contain) return
    const player = theBuilding.getContain()!.getPlayerWhoEntered()

    // Also a container that is no structure, when the player's own units are inside.
    if (!((theBuilding.isKindOf(KindOfType.KINDOF_STRUCTURE) && player === 0) || player === theUnit.getControllingPlayer()!.getPlayerMask())) return
    const ai = theUnit.getAIUpdateInterface()
    if (!ai) return

    ai.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_NORMAL)
    ai.aiEnter(theBuilding, CommandSourceType.CMD_FROM_SCRIPT)
  }
  doUnitGarrisonNearestBuilding(unitName: string): void {
    const theUnit = G.TheScriptEngine!.getUnitNamed(unitName)
    if (!theUnit) return

    const ai = theUnit.getAIUpdateInterface()
    if (!ai) return

    const filters: PartitionFilter[] = []

    const f1 = new PartitionFilterAcceptByKindOf(MAKE_KINDOF_MASK(KindOfType.KINDOF_STRUCTURE), KINDOFMASK_NONE)
    filters.push(f1)

    const filterMapStatus = new PartitionFilterSameMapStatus(theUnit)
    filters.push(filterMapStatus)

    const f2 = new PartitionFilterAcceptByKindOf(MAKE_KINDOF_MASK(KindOfType.KINDOF_FS_INTERNET_CENTER), KINDOFMASK_NONE)
    const f3 = new PartitionFilterRejectByKindOf(MAKE_KINDOF_MASK(KindOfType.KINDOF_FS_INTERNET_CENTER), KINDOFMASK_NONE)

    // If the unit is a hacker, then look for an internet center instead of a normal building!
    if (theUnit.isKindOf(KindOfType.KINDOF_MONEY_HACKER)) filters.push(f2)
    // If the unit ISN'T a hacker, then ignore internet centers!
    else filters.push(f3)

    const iter = G.ThePartitionManager!.iterateObjectsInRange(theUnit, REALLY_FAR, DistanceCalculationType.FROM_CENTER_3D, filters, IterOrderType.ITER_SORTED_NEAR_TO_FAR)!
    try {
      for (let theBuilding = iter.first(); theBuilding; theBuilding = iter.next()) {
        const contain = theBuilding.getContain()
        if (!contain) continue
        const player = theBuilding.getContain()!.getPlayerWhoEntered()
        if (!(player === 0 || player === theUnit.getControllingPlayer()!.getPlayerMask())) continue

        ai.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_NORMAL)
        ai.aiEnter(theBuilding, CommandSourceType.CMD_FROM_SCRIPT)
        return
      }
    } finally {
      iter.destroy()
    }
  }
  doUnitExitBuilding(unitName: string): void {
    const theUnit = G.TheScriptEngine!.getUnitNamed(unitName)
    if (!theUnit) return

    const ai = theUnit.getAIUpdateInterface()
    if (!ai) return

    ai.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_NORMAL)
    ai.aiExit(null, CommandSourceType.CMD_FROM_SCRIPT)
  }
  doPlayerGarrisonAllBuildings(playerName: string): void {
    const player = G.TheScriptEngine!.getPlayerFromAsciiString(playerName)
    if (!player) return

    player.garrisonAllUnits(CommandSourceType.CMD_FROM_SCRIPT)
  }
  doPlayerExitAllBuildings(playerName: string): void {
    const player = G.TheScriptEngine!.getPlayerFromAsciiString(playerName)
    if (!player) return

    player.ungarrisonAllUnits(CommandSourceType.CMD_FROM_SCRIPT)
  }
  doLetterBoxMode(startLetterbox: boolean): void {
    if (startLetterbox) {
      HideControlBar(true)
      G.TheDisplay!.enableLetterBox(true)
    } else {
      ShowControlBar(false)
      G.TheDisplay!.enableLetterBox(false)
    }
  }
  doBlackWhiteMode(startBWMode: boolean, frames: number): void {
    const TheTacticalView = G.TheTacticalView!
    if (startBWMode) {
      TheTacticalView.setViewFilterMode(FilterModes.FM_VIEW_BW_BLACK_AND_WHITE)
      TheTacticalView.setViewFilter(FilterTypes.FT_VIEW_BW_FILTER)
      TheTacticalView.setFadeParameters(frames, 1)
    } else {
      if (TheTacticalView.getViewFilterType() === FilterTypes.FT_VIEW_BW_FILTER) {
        // mode already set, turn it off
        TheTacticalView.setFadeParameters(frames, -1)
      }
    }
  }
  doSkyBox(startDraw: boolean): void {
    if (startDraw) doSkyBoxSet(true)
    else doSkyBoxSet(false)
  }
  doWeather(showWeather: boolean): void {
    G.TheSnowManager!.setVisible(showWeather)
  }
  doFreezeTime(): void {
    G.TheScriptEngine!.doFreezeTime()
  }
  doUnfreezeTime(): void {
    G.TheScriptEngine!.doUnfreezeTime()
  }
  doMilitaryCaption(briefing: string, duration: number): void {
    G.TheInGameUI!.militarySubtitle(briefing, duration)
  }
  doCameraSetAudibleDistance(audibleDistance: number): void {}
  doNamedSetHeld(unit: string, held: boolean): void {
    const theObj = G.TheScriptEngine!.getUnitNamed(unit)
    if (theObj) theObj.setDisabledUntil(DisabledType.DISABLED_HELD, held ? FOREVER : NEVER)
  }
  doNamedSetStoppingDistance(unit: string, stoppingDistance: number): void {
    const theObj = G.TheScriptEngine!.getUnitNamed(unit)
    if (theObj) {
      const aiUpdate = theObj.getAIUpdateInterface()
      if (!aiUpdate || !aiUpdate.getCurLocomotor()) return

      if (stoppingDistance >= 0.5) aiUpdate.getCurLocomotor()!.setCloseEnoughDist(stoppingDistance)
    }
  }
  doSetStoppingDistance(team: string, stoppingDistance: number): void {
    const theTeam = G.TheScriptEngine!.getTeamNamed(team)

    if (theTeam) {
      for (const iter = theTeam.iterate_TeamMemberList(); !iter.done(); iter.advance()) {
        const obj = iter.cur()!

        const aiUpdate = obj.getAIUpdateInterface()
        if (!aiUpdate || !aiUpdate.getCurLocomotor()) return

        if (stoppingDistance >= 0.5) aiUpdate.getCurLocomotor()!.setCloseEnoughDist(stoppingDistance)
      }
    }
  }
  doDisableSpecialPowerDisplay(): void {
    G.TheInGameUI!.setSuperweaponDisplayEnabledByScript(false)
  }
  doEnableSpecialPowerDisplay(): void {
    G.TheInGameUI!.setSuperweaponDisplayEnabledByScript(true)
  }
  doNamedHideSpecialPowerDisplay(unit: string): void {
    const theObj = G.TheScriptEngine!.getUnitNamed(unit)
    if (theObj) G.TheInGameUI!.hideObjectSuperweaponDisplayByScript(theObj)
  }
  doNamedShowSpecialPowerDisplay(unit: string): void {
    const theObj = G.TheScriptEngine!.getUnitNamed(unit)
    if (theObj) G.TheInGameUI!.showObjectSuperweaponDisplayByScript(theObj)
  }
  doNamedStopSpecialPowerCountdown(unit: string, specialPower: string, stop: boolean): void {
    const theObj = G.TheScriptEngine!.getUnitNamed(unit)
    const power = G.TheSpecialPowerStore!.findSpecialPowerTemplate(specialPower)
    if (theObj && power) {
      const mod = theObj.getSpecialPowerModule(power)
      if (mod) mod.pauseCountdown(stop)
    }
  }
  doNamedSetSpecialPowerCountdown(unit: string, specialPower: string, seconds: number): void {
    const theObj = G.TheScriptEngine!.getUnitNamed(unit)
    const power = G.TheSpecialPowerStore!.findSpecialPowerTemplate(specialPower)
    if (theObj && power) {
      const mod = theObj.getSpecialPowerModule(power)
      if (mod) {
        const frames = Math.imul(LOGICFRAMES_PER_SECOND, seconds)
        mod.setReadyFrame((G.TheGameLogic!.getFrame() + frames) >>> 0)
      }
    }
  }
  doNamedAddSpecialPowerCountdown(unit: string, specialPower: string, seconds: number): void {
    const theObj = G.TheScriptEngine!.getUnitNamed(unit)
    const power = G.TheSpecialPowerStore!.findSpecialPowerTemplate(specialPower)
    if (theObj && power) {
      const mod = theObj.getSpecialPowerModule(power)
      if (mod) {
        const frames = Math.imul(LOGICFRAMES_PER_SECOND, seconds)
        mod.setReadyFrame((mod.getReadyFrame() + frames) >>> 0)
      }
    }
  }
  doNamedFireSpecialPowerAtWaypoint(unit: string, specialPower: string, waypoint: string): void {
    const theObj = G.TheScriptEngine!.getUnitNamed(unit)
    const power = G.TheSpecialPowerStore!.findSpecialPowerTemplate(specialPower)
    if (theObj && power) {
      const mod = theObj.getSpecialPowerModule(power)
      if (mod) {
        const way = G.TheTerrainLogic!.getWaypointByName(waypoint)
        if (!way) return
        mod.doSpecialPowerAtLocation(way.getLocation(), INVALID_ANGLE, CommandOption.COMMAND_FIRED_BY_SCRIPT)
      }
    }
  }
  doNamedFireSpecialPowerAtNamed(unit: string, specialPower: string, target: string): void {
    const theObj = G.TheScriptEngine!.getUnitNamed(unit)
    const theTarget = G.TheScriptEngine!.getUnitNamed(target)
    const power = G.TheSpecialPowerStore!.findSpecialPowerTemplate(specialPower)
    if (theObj && power && theTarget) {
      const mod = theObj.getSpecialPowerModule(power)
      if (mod) mod.doSpecialPowerAtObject(theTarget, CommandOption.COMMAND_FIRED_BY_SCRIPT)
    }
  }
  doSkirmishFireSpecialPowerAtMostCost(player: string, specialPower: string): void {
    const enemyPlayer = G.TheScriptEngine!.getSkirmishEnemyPlayer()
    if (enemyPlayer === null) return
    const enemyNdx = enemyPlayer.getPlayerIndex()

    const power = G.TheSpecialPowerStore!.findSpecialPowerTemplate(specialPower)
    if (power === null) return
    let radius = 50
    if (power.getRadiusCursorRadius() > radius) radius = power.getRadiusCursorRadius()

    const pPlayer = G.TheScriptEngine!.getPlayerFromAsciiString(player)
    if (pPlayer === null) return

    const location = new Coord3D()
    if (RTS.GENERALS) pPlayer.computeSuperweaponTarget(power, location, enemyNdx, radius)

    for (const it of pPlayer.getPlayerTeams()!) {
      for (const iter = it!.iterate_TeamInstanceList(); !iter.done(); iter.advance()) {
        const team = iter.cur()
        if (!team) continue

        for (const iter = team.iterate_TeamMemberList(); !iter.done(); iter.advance()) {
          const pObj = iter.cur()
          if (!pObj) continue

          const mod = pObj.getSpecialPowerModule(power)
          if (mod) {
            if (RTS.GENERALS) {
              mod.doSpecialPowerAtLocation(location, INVALID_ANGLE, CommandOption.COMMAND_FIRED_BY_SCRIPT)
              break
            }
            if (!mod.isReady()) continue

            location.zero()
            let locationFound = false

            locationFound = pPlayer.computeSuperweaponTarget(power, location, enemyNdx, radius)

            if (locationFound && power.getSpecialPowerType() === SpecialPowerType.SPECIAL_SNEAK_ATTACK) {
              // We need to modify the location. We're already calculated the sweet spot, but we need to modify that
              // position if we can't place it in the current location.
              const sneakAttackTemplate = mod.getReferenceThingTemplate()
              if (sneakAttackTemplate) locationFound = pPlayer.calcClosestConstructionZoneLocation(sneakAttackTemplate, location)
            }

            if (locationFound && location.lengthSqr() > 0) mod.doSpecialPowerAtLocation(location, INVALID_ANGLE, CommandOption.COMMAND_FIRED_BY_SCRIPT)
            break
          }
        }
      }
    }
  }
  doNamedFireWeaponFollowingWaypointPath(unit: string, waypointPath: string): void {
    // Get the unit... if it fails, abort.
    const theUnit = G.TheScriptEngine!.getUnitNamed(unit)
    if (!theUnit) return

    const pos = theUnit.getPosition()!.clone()

    // Find the closest waypoint on the path.
    const way = G.TheTerrainLogic!.getClosestWaypointOnPath(pos, waypointPath)
    if (!way) return
    // We have to do special checking to make sure our unit even has a waypoint following capable weapon.
    const weapon = theUnit.findWaypointFollowingCapableWeapon()
    if (!weapon) return

    const projectile = weapon.forceFireWeapon(theUnit, pos)
    if (projectile) {
      // Get the AIUpdateInterface... if it fails, abort.
      const aiUpdate = projectile.getAIUpdateInterface()
      if (!aiUpdate) return

      projectile.leaveGroup()
      aiUpdate.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_NORMAL)
      aiUpdate.aiFollowWaypointPath(way, CommandSourceType.CMD_FROM_SCRIPT)
    }
  }
  doNamedUseCommandButtonAbility(unit: string, ability: string): void {
    const theObj = G.TheScriptEngine!.getUnitNamed(unit)

    // Sanity check
    if (!theObj) return

    const commandSet = G.TheControlBar!.findCommandSet(theObj.getCommandSetString())
    if (commandSet) {
      for (let i = 0; i < MAX_COMMANDS_PER_SET; i++) {
        // Get the command button.
        const commandButton = commandSet.getCommandButton(i)

        if (commandButton) {
          if (commandButton.getName() !== '') {
            if (commandButton.getName() === ability) theObj.doCommandButton(commandButton, CommandSourceType.CMD_FROM_SCRIPT)
          }
        }
      }
    }
  }
  doNamedUseCommandButtonAbilityOnNamed(unit: string, ability: string, target: string): void {
    const theObj = G.TheScriptEngine!.getUnitNamed(unit)
    const theTarget = G.TheScriptEngine!.getUnitNamed(target)

    // Sanity check
    if (!theObj || !theTarget) return

    const commandSet = G.TheControlBar!.findCommandSet(theObj.getCommandSetString())
    if (commandSet) {
      for (let i = 0; i < MAX_COMMANDS_PER_SET; i++) {
        // Get the command button.
        const commandButton = commandSet.getCommandButton(i)

        if (commandButton) {
          if (commandButton.getName() !== '') {
            if (commandButton.getName() === ability) theObj.doCommandButtonAtObject(commandButton, theTarget, CommandSourceType.CMD_FROM_SCRIPT)
          }
        }
      }
    }
  }
  doNamedUseCommandButtonAbilityAtWaypoint(unit: string, ability: string, waypoint: string): void {
    const theObj = G.TheScriptEngine!.getUnitNamed(unit)
    const pWaypoint = G.TheTerrainLogic!.getWaypointByName(waypoint)

    // Sanity check
    if (!theObj || !pWaypoint) return

    const commandSet = G.TheControlBar!.findCommandSet(theObj.getCommandSetString())
    if (commandSet) {
      for (let i = 0; i < MAX_COMMANDS_PER_SET; i++) {
        // Get the command button.
        const commandButton = commandSet.getCommandButton(i)

        if (commandButton) {
          if (commandButton.getName() !== '') {
            if (commandButton.getName() === ability) theObj.doCommandButtonAtPosition(commandButton, pWaypoint.getLocation(), CommandSourceType.CMD_FROM_SCRIPT)
          }
        }
      }
    }
  }
  doNamedUseCommandButtonAbilityUsingWaypointPath(unit: string, ability: string, waypointPath: string): void {
    const theObj = G.TheScriptEngine!.getUnitNamed(unit)
    if (!theObj) return

    const pWaypoint = G.TheTerrainLogic!.getClosestWaypointOnPath(theObj.getPosition(), waypointPath)

    // Sanity check
    if (!pWaypoint) return

    const commandSet = G.TheControlBar!.findCommandSet(theObj.getCommandSetString())
    if (commandSet) {
      for (let i = 0; i < MAX_COMMANDS_PER_SET; i++) {
        // Get the command button.
        const commandButton = commandSet.getCommandButton(i)

        if (commandButton) {
          if (commandButton.getName() !== '') {
            if (commandButton.getName() === ability) theObj.doCommandButtonUsingWaypoints(commandButton, pWaypoint, CommandSourceType.CMD_FROM_SCRIPT)
          }
        }
      }
    }
  }
  doTeamUseCommandButtonAbility(team: string, ability: string): void {
    // The team is the team based on the name, and the calling team (if any) and the team that
    // triggered the condition.  jba. :)
    const theTeam = G.TheScriptEngine!.getTeamNamed(team)
    if (!theTeam) return

    const commandButton = G.TheControlBar!.findCommandButton(ability)
    if (!commandButton) return

    const theGroup = G.TheAI!.createGroup()
    if (!theGroup) return

    theTeam.getTeamAsAIGroup(theGroup)

    theGroup.groupDoCommandButton(commandButton, CommandSourceType.CMD_FROM_SCRIPT)
  }
  doTeamUseCommandButtonAbilityOnNamed(team: string, ability: string, target: string): void {
    const theTeam = G.TheScriptEngine!.getTeamNamed(team)
    if (!theTeam) return

    const theObj = G.TheScriptEngine!.getUnitNamed(target)
    if (!theObj) return

    const commandButton = G.TheControlBar!.findCommandButton(ability)
    if (!commandButton) return

    const theGroup = G.TheAI!.createGroup()
    if (!theGroup) return

    theTeam.getTeamAsAIGroup(theGroup)

    theGroup.groupDoCommandButtonAtObject(commandButton, theObj, CommandSourceType.CMD_FROM_SCRIPT)
  }
  doTeamUseCommandButtonAbilityAtWaypoint(team: string, ability: string, waypoint: string): void {
    const theTeam = G.TheScriptEngine!.getTeamNamed(team)
    if (!theTeam) return

    const pWaypoint = G.TheTerrainLogic!.getWaypointByName(waypoint)
    if (!pWaypoint) return

    const commandButton = G.TheControlBar!.findCommandButton(ability)
    if (!commandButton) return

    const theGroup = G.TheAI!.createGroup()
    if (!theGroup) return

    theTeam.getTeamAsAIGroup(theGroup)

    theGroup.groupDoCommandButtonAtPosition(commandButton, pWaypoint.getLocation(), CommandSourceType.CMD_FROM_SCRIPT)
  }
  doDisplayCountdownTimer(timerName: string, timerText: string): void {
    G.TheInGameUI!.addNamedTimer(timerName, G.TheGameText!.fetch(timerText), true)
  }
  doHideCountdownTimer(timerName: string): void {
    G.TheInGameUI!.removeNamedTimer(timerName)
  }
  doDisableCountdownTimerDisplay(): void {
    G.TheInGameUI!.showNamedTimerDisplay(false)
  }
  doEnableCountdownTimerDisplay(): void {
    G.TheInGameUI!.showNamedTimerDisplay(true)
  }
  doDisplayCounter(counterName: string, counterText: string): void {
    G.TheInGameUI!.addNamedTimer(counterName, G.TheGameText!.fetch(counterText), false)
  }
  doHideCounter(counterName: string): void {
    G.TheInGameUI!.removeNamedTimer(counterName)
  }
  doAudioSetVolume(whichToAffect: AudioAffect, newVolumeLevel: number): void {
    newVolumeLevel = fround(newVolumeLevel / 100)
    if (newVolumeLevel < 0) newVolumeLevel = 0
    else if (newVolumeLevel > 1) newVolumeLevel = 1

    G.TheAudio!.setVolume(newVolumeLevel, whichToAffect)
  }
  doTransferTeamToPlayer(teamName: string, playerName: string): void {
    const theTeam = G.TheScriptEngine!.getTeamNamed(teamName)
    const playerDest = G.TheScriptEngine!.getPlayerFromAsciiString(playerName)
    if (!(theTeam && playerDest)) return

    theTeam.setControllingPlayer(playerDest)

    // srj sez: ensure that all these guys get the upgrades that belong to the new player
    theTeam.iterateObjects(updateTeamAndPlayerStuff, null)
  }
  doSetMoney(playerName: string, money: number): void {
    const player = G.TheScriptEngine!.getPlayerFromAsciiString(playerName)
    if (!player) return

    const m = player.getMoney()
    if (!m) return

    m.withdraw(m.countMoney())
    m.deposit(money >>> 0)
  }
  doGiveMoney(playerName: string, money: number): void {
    const player = G.TheScriptEngine!.getPlayerFromAsciiString(playerName)
    if (!player) return

    const m = player.getMoney()
    if (!m) return

    if (money < 0) m.withdraw(-money >>> 0)
    else m.deposit(money)
  }
  updateNamedAttackPrioritySet(unitName: string, attackPrioritySet: string): void {
    const theSrcUnit = G.TheScriptEngine!.getUnitNamed(unitName)
    if (!theSrcUnit) return

    const pInterface = theSrcUnit.getAIUpdateInterface()
    if (!pInterface) return

    const info = G.TheScriptEngine!.getAttackInfo(attackPrioritySet)

    pInterface.setAttackInfo(info)
  }
  updateTeamAttackPrioritySet(teamName: string, attackPrioritySet: string): void {
    const team = G.TheScriptEngine!.getTeamNamed(teamName)

    if (!team) return

    const info = G.TheScriptEngine!.getAttackInfo(attackPrioritySet)!

    if (info.getName() !== '') team.setAttackPriorityName(info.getName())

    // Set team member's attack priority.
    for (const iter = team.iterate_TeamMemberList(); !iter.done(); iter.advance()) {
      const obj = iter.cur()!
      const ai = obj.getAIUpdateInterface()
      if (!ai) continue
      ai.setAttackInfo(info)
    }
  }
  updateBaseConstructionSpeed(playerName: string, delayInSeconds: number): void {
    const thePlayer = G.TheScriptEngine!.getPlayerFromAsciiString(playerName)
    if (thePlayer) thePlayer.setTeamDelaySeconds(delayInSeconds)
  }
  updateNamedSetAttitude(unitName: string, attitude: number): void {
    const theSrcUnit = G.TheScriptEngine!.getUnitNamed(unitName)
    if (!theSrcUnit) return

    const pInterface = theSrcUnit.getAIUpdateInterface()
    if (!pInterface) return

    pInterface.setAttitude(attitude as AttitudeType)
  }
  updateTeamSetAttitude(teamName: string, attitude: number): void {
    const theSrcTeam = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!theSrcTeam) return

    const pAIGroup = G.TheAI!.createGroup()
    if (!pAIGroup) return

    theSrcTeam.getTeamAsAIGroup(pAIGroup)
    pAIGroup.setAttitude(attitude as AttitudeType)
  }
  doNamedSetRepulsor(unitName: string, repulsor: boolean): void {
    const theSrcUnit = G.TheScriptEngine!.getUnitNamed(unitName)
    if (!theSrcUnit) return
    theSrcUnit.setStatus(MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_REPULSOR), repulsor)
  }
  doTeamSetRepulsor(teamName: string, repulsor: boolean): void {
    const theSrcTeam = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!theSrcTeam) return

    for (const iter = theSrcTeam.iterate_TeamMemberList(); !iter.done(); iter.advance()) {
      const obj = iter.cur()
      if (!obj) continue
      obj.setStatus(MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_REPULSOR), repulsor)
    }
  }
  doLoadAllTransports(teamName: string): void {
    const theTeam = G.TheScriptEngine!.getTeamNamed(teamName)
    // The team is the team based on the name, and the calling team (if any) and the team that
    // triggered the condition.  jba. :)
    if (!theTeam) return

    const vecOfUnits: [ObjectID, number][] = []
    const vecOfTransports: [ObjectID, number][] = []

    for (const iter = theTeam.iterate_TeamMemberList(); !iter.done(); iter.advance()) {
      const obj = iter.cur()
      if (!obj) continue

      if (obj.isKindOf(KindOfType.KINDOF_TRANSPORT)) {
        const contain = obj.getContain()
        if (contain) vecOfTransports.push([obj.getID(), contain.getContainMax() >>> 0])
      } else {
        vecOfUnits.push([obj.getID(), obj.getTransportSlotCount() >>> 0])
      }
    }

    // we've now built the necessary stuff. Partition the units.
    const partition = new PartitionSolver(vecOfUnits, vecOfTransports, SolutionType.PREFER_FAST_SOLUTION)
    partition.solve()
    const solution = partition.getSolution()
    for (let i = 0; i < solution.length; ++i) {
      const unit = G.TheGameLogic!.findObjectByID(solution[i]![0])
      const trans = G.TheGameLogic!.findObjectByID(solution[i]![1])
      if (!unit || !trans) continue
      if (unit.getAIUpdateInterface()) {
        unit.getAIUpdateInterface()!.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_NORMAL)
        unit.getAIUpdateInterface()!.aiEnter(trans, CommandSourceType.CMD_FROM_SCRIPT)
      }
    }
  }
  doNamedGuard(unitName: string): void {
    const theUnit = G.TheScriptEngine!.getUnitNamed(unitName)
    if (!theUnit) return

    const aiUpdate = theUnit.getAIUpdateInterface()
    if (!aiUpdate) return

    theUnit.leaveGroup()
    const position = theUnit.getPosition()!.clone()
    aiUpdate.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_NORMAL)
    aiUpdate.aiGuardPosition(position, GuardMode.GUARDMODE_NORMAL, CommandSourceType.CMD_FROM_SCRIPT)
  }
  doTeamGuard(teamName: string): void {
    const theTeam = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!theTeam) return

    // Have all the members of the team guard at their current pos.
    for (const iter = theTeam.iterate_TeamMemberList(); !iter.done(); iter.advance()) {
      const obj = iter.cur()!
      const ai = obj.getAIUpdateInterface()
      if (!ai) continue
      const pos = obj.getPosition()!.clone()
      ai.aiGuardPosition(pos, GuardMode.GUARDMODE_NORMAL, CommandSourceType.CMD_FROM_SCRIPT)
    }
  }
  doTeamGuardPosition(teamName: string, waypointName: string): void {
    const way = G.TheTerrainLogic!.getWaypointByName(waypointName)
    const theTeam = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!theTeam || !way) return

    const theGroup = G.TheAI!.createGroup()
    if (!theGroup) return
    theTeam.getTeamAsAIGroup(theGroup)
    const position = way.getLocation()!.clone()

    theGroup.groupGuardPosition(position, GuardMode.GUARDMODE_NORMAL, CommandSourceType.CMD_FROM_SCRIPT)
  }
  doTeamGuardObject(teamName: string, unitName: string): void {
    const theUnit = G.TheScriptEngine!.getUnitNamed(unitName)
    const theTeam = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!theTeam || !theUnit) return

    const theGroup = G.TheAI!.createGroup()
    if (!theGroup) return
    theTeam.getTeamAsAIGroup(theGroup)

    theGroup.groupGuardObject(theUnit, GuardMode.GUARDMODE_NORMAL, CommandSourceType.CMD_FROM_SCRIPT)
  }
  doTeamGuardArea(teamName: string, areaName: string): void {
    const pTrig = G.TheScriptEngine!.getQualifiedTriggerAreaByName(areaName)
    const theTeam = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!theTeam || !pTrig) return

    const theGroup = G.TheAI!.createGroup()
    if (!theGroup) return
    theTeam.getTeamAsAIGroup(theGroup)

    theGroup.groupGuardArea(pTrig, GuardMode.GUARDMODE_NORMAL, CommandSourceType.CMD_FROM_SCRIPT)
  }
  doPlayerSellEverything(playerName: string): void {
    const pPlayer = G.TheScriptEngine!.getPlayerFromAsciiString(playerName)

    if (!pPlayer) return
    pPlayer.sellEverythingUnderTheSun()
  }
  doPlayerDisableBaseConstruction(playerName: string): void {
    const pPlayer = G.TheScriptEngine!.getPlayerFromAsciiString(playerName)

    if (!pPlayer) return
    pPlayer.setCanBuildBase(false)
  }
  doPlayerDisableFactories(playerName: string, objectName: string): void {
    const pPlayer = G.TheScriptEngine!.getPlayerFromAsciiString(playerName)

    if (!pPlayer) return
    pPlayer.setObjectsEnabled(objectName, false)
  }
  doPlayerDisableUnitConstruction(playerName: string): void {
    const pPlayer = G.TheScriptEngine!.getPlayerFromAsciiString(playerName)

    if (!pPlayer) return
    pPlayer.setCanBuildUnits(false)
  }
  doPlayerEnableBaseConstruction(playerName: string): void {
    const pPlayer = G.TheScriptEngine!.getPlayerFromAsciiString(playerName)

    if (!pPlayer) return

    pPlayer.setCanBuildBase(true)
  }
  doPlayerEnableFactories(playerName: string, objectName: string): void {
    const pPlayer = G.TheScriptEngine!.getPlayerFromAsciiString(playerName)

    if (!pPlayer) return
    pPlayer.setObjectsEnabled(objectName, true)
  }
  doPlayerRepairStructure(playerName: string, structureName: string): void {
    const pPlayer = G.TheScriptEngine!.getPlayerFromAsciiString(playerName)

    if (!pPlayer) return
    const pStructure = G.TheScriptEngine!.getUnitNamed(structureName)

    if (!pStructure) return
    pPlayer.repairStructure(pStructure.getID())
  }
  doPlayerEnableUnitConstruction(playerName: string): void {
    const pPlayer = G.TheScriptEngine!.getPlayerFromAsciiString(playerName)

    if (!pPlayer) return

    pPlayer.setCanBuildUnits(true)
  }
  doCameraMoveHome(): void {}
  doBuildTeam(teamName: string): void {
    const theTeamProto = G.TheTeamFactory!.findTeamPrototype(teamName)
    if (theTeamProto) {
      const player = theTeamProto.getControllingPlayer()
      if (player) player.buildSpecificTeam(theTeamProto)
    }
  }
  doRecruitTeam(teamName: string, recruitRadius: number): void {
    const theTeamProto = G.TheTeamFactory!.findTeamPrototype(teamName)
    if (theTeamProto) {
      const player = theTeamProto.getControllingPlayer()
      if (player) player.recruitSpecificTeam(theTeamProto, recruitRadius)
    }
  }
  doNamedDamage(unitName: string, damageAmt: number): void {
    const pUnit = G.TheScriptEngine!.getUnitNamed(unitName)

    if (!pUnit) return
    const damageInfo = new DamageInfo()
    damageInfo.in.m_damageType = DamageType.DAMAGE_UNRESISTABLE
    damageInfo.in.m_deathType = DeathType.DEATH_NORMAL
    damageInfo.in.m_sourceID = ObjectID.INVALID_ID
    damageInfo.in.m_amount = fround(damageAmt)
    pUnit.attemptDamage(damageInfo)
  }
  doTeamDelete(teamName: string, ignoreDead: boolean): void {
    const team = G.TheScriptEngine!.getTeamNamed(teamName)

    if (!team) return

    team.deleteTeam(ignoreDead)
  }
  doTeamIncreasePriority(teamName: string): void {
    const team = G.TheScriptEngine!.getTeamNamed(teamName)

    if (!team) return
    const theTeamProto = team.getPrototype()

    if (!theTeamProto) return
    theTeamProto.increaseAIPriorityForSuccess()
    G.TheScriptEngine!.AppendDebugMessage(`Team '${teamName}' priority increased to ${theTeamProto.getTemplateInfo()!.m_productionPriority} for success.`, false)
  }
  doTeamDecreasePriority(teamName: string): void {
    const team = G.TheScriptEngine!.getTeamNamed(teamName)

    if (!team) return
    const theTeamProto = team.getPrototype()

    if (!theTeamProto) return
    theTeamProto.decreaseAIPriorityForFailure()
    G.TheScriptEngine!.AppendDebugMessage(`Team '${teamName}' priority decreased to ${theTeamProto.getTemplateInfo()!.m_productionPriority} for failure.`, false)
  }
  doTeamWander(teamName: string, waypointPathLabel: string): void {
    const team = G.TheScriptEngine!.getTeamNamed(teamName)

    if (!team) return

    // Have all the members of the team wander.
    for (const iter = team.iterate_TeamMemberList(); !iter.done(); iter.advance()) {
      const obj = iter.cur()!
      const ai = obj.getAIUpdateInterface()
      if (!ai) continue
      const pos = obj.getPosition()!.clone()
      const way = G.TheTerrainLogic!.getClosestWaypointOnPath(pos, waypointPathLabel)
      if (!way) return
      ai.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_WANDER)
      ai.aiWander(way, CommandSourceType.CMD_FROM_SCRIPT)
    }
  }
  doTeamPanic(teamName: string, waypointPathLabel: string): void {
    const team = G.TheScriptEngine!.getTeamNamed(teamName)

    if (!team) return

    // Get the center point for the team
    for (const iter = team.iterate_TeamMemberList(); !iter.done(); iter.advance()) {
      const obj = iter.cur()!
      const ai = obj.getAIUpdateInterface()
      if (!ai) continue
      const pos = obj.getPosition()!.clone()
      const way = G.TheTerrainLogic!.getClosestWaypointOnPath(pos, waypointPathLabel)
      if (!way) return
      ai.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_PANIC)
      ai.aiPanic(way, CommandSourceType.CMD_FROM_SCRIPT)
    }
  }
  doTeamWanderInPlace(teamName: string): void {
    const team = G.TheScriptEngine!.getTeamNamed(teamName)

    if (!team) return

    // Have all the members of the team wander.
    for (const iter = team.iterate_TeamMemberList(); !iter.done(); iter.advance()) {
      const obj = iter.cur()!
      const ai = obj.getAIUpdateInterface()
      if (!ai) continue
      ai.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_WANDER)
      ai.aiWanderInPlace(CommandSourceType.CMD_FROM_SCRIPT)
    }
  }
  doNamedKill(unitName: string): void {
    const pUnit = G.TheScriptEngine!.getUnitNamed(unitName)

    if (!pUnit) return
    pUnit.kill()
  }
  doTeamKill(teamName: string): void {
    const team = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!team) return

    team.killTeam()
  }
  doPlayerKill(playerName: string): void {
    const pPlayer = G.TheScriptEngine!.getPlayerFromAsciiString(playerName)
    if (!pPlayer) return
    pPlayer.killPlayer()
  }
  doDisplayText(displayText: string): void {
    G.TheInGameUI!.message_AsciiString(displayText)
  }
  doDisplayCinematicText(displayText: string, fontType: string, timeInSeconds: number): void {
    // set the text
    const uStr = G.TheGameText!.fetch(displayText)
    const aStr = translate_UnicodeString(uStr)
    G.TheDisplay!.setCinematicText(aStr)

    // Gets the font info from parsing through fontType, which is "NAME - Size:NUMBER [Bold]"

    // get the font name. A fault of the original: each second letter adds the whole rest of the text, so no font has the name that comes out.
    let fontName = ''
    let c = 0
    for (; c < fontType.length; c++) {
      if (fontType[c] !== ' ' && fontType[c++] !== '-') fontName += fontType.slice(c)
      else break
    }
    // Where the ':' is missing, the original reads on behind the text.
    while (c < fontType.length && fontType[c] !== ':') c++
    c++ // eat through " - Size:"

    // get font size
    let fontSize = ''
    for (; c < fontType.length; c++) {
      if (fontType[c] !== ' ') fontSize += fontType[c]
      else break
    }
    const size = parseInt(fontSize, 10) | 0

    // get font fold
    let bold = false
    if (fontType.endsWith('[Bold]')) bold = true

    // phew, now set as new font
    const font = G.TheFontLibrary!.getFont(fontName, G.TheGlobalLanguageData!.adjustFontSize(size), bold)
    G.TheDisplay!.setCinematicFont(font)

    // set time
    const frames = Math.imul(LOGICFRAMES_PER_SECOND, timeInSeconds)
    G.TheDisplay!.setCinematicTextFrames(frames)
  }
  doCameoFlash(name: string, timeInSeconds: number): void {
    // sanity
    const button = G.TheControlBar!.findCommandButton(name)
    if (button === null) return // where the original crashes

    const frames = Math.imul(LOGICFRAMES_PER_SECOND, timeInSeconds)
    // every time the framecount % 20 == 0,  controlbar:: update will do Cameo Flash
    let count = (frames / DRAWABLE_FRAMES_PER_FLASH) | 0
    // make sure count is even, so the cameo will return to its original state
    if (count % 2 === 1) count++

    button.setFlashCount(count)
    G.TheControlBar!.setFlash(true)
  }
  doNamedFlash(unitName: string, timeInSeconds: number, color: RGBColor | null): void {
    // sanity
    const obj = G.TheScriptEngine!.getUnitNamed(unitName)
    if (!obj) return
    const drawable = obj.getDrawable()
    if (!drawable) return

    if (timeInSeconds > 0) {
      // The designer specifies how long he wants the unit to flash for. We will convert this number into a count of how many times to call the doNamedFlash method
      const frames = Math.imul(LOGICFRAMES_PER_SECOND, timeInSeconds)
      const count = (frames / DRAWABLE_FRAMES_PER_FLASH) | 0
      const flashy = color === null ? obj.getIndicatorColor() : color.getAsInt()
      drawable.setFlashColor(flashy)
      drawable.setFlashCount(count)
      return
    }
  }
  doNamedCustomColor(unitName: string, c: number): void {
    // sanity
    const obj = G.TheScriptEngine!.getUnitNamed(unitName)
    if (!obj) return
    obj.setCustomIndicatorColor(c)
  }
  doTeamFlash(teamName: string, timeInSeconds: number, color: RGBColor | null): void {
    const team = G.TheScriptEngine!.getTeamNamed(teamName)
    if (team === null || !team.hasAnyObjects()) return

    const iter = team.iterate_TeamMemberList()

    while (!iter.done()) {
      const obj = iter.cur()
      if (!obj) break

      iter.advance()
      const draw = obj.getDrawable()
      if (!draw) break
      const frames = Math.imul(LOGICFRAMES_PER_SECOND, timeInSeconds)

      const count = (frames / DRAWABLE_FRAMES_PER_FLASH) | 0
      const flashy = color === null ? obj.getIndicatorColor() : color.getAsInt()
      draw.setFlashColor(flashy)
      draw.setFlashCount(count)
    }
  }
  doMoviePlayFullScreen(movieName: string): void {
    G.TheDisplay!.playMovie(movieName)
  }
  doMoviePlayRadar(movieName: string): void {
    G.TheInGameUI!.playMovie(movieName)
  }
  doSoundPlayFromNamed(soundName: string, unitName: string): void {
    const pUnit = G.TheScriptEngine!.getUnitNamed(unitName)
    if (!pUnit) return

    const sfx = AudioEventRTS.of_ObjectID(soundName, pUnit.getID())
    sfx.setIsLogicalAudio(true)
    G.TheAudio!.addAudioEvent(sfx)
  }
  doSpeechPlay(speechName: string, allowOverlap: boolean): void {
    const speech = new AudioEventRTS(speechName)
    speech.setIsLogicalAudio(true)
    speech.setPlayerIndex(G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex())
    speech.setUninterruptable(!allowOverlap)
    G.TheAudio!.addAudioEvent(speech)

    if (RTS.GENERALS) return
    const subtitleLabel = `DIALOGEVENT:${speechName}Subtitle`

    // Found is important, because a failure will return a valid "Missing: 'Label'" string.
    const found = ref(false)
    const subtitle = G.TheGameText!.fetch(subtitleLabel, found)
    if (found.value && subtitle !== '' && subtitle[0] !== '*') {
      // Foreign versions can specify region specifc subtitle strings if they want.
      // English will have strings with / for easy translation, but they don't want to display.
      G.TheInGameUI!.militarySubtitle(subtitleLabel, SUBTITLE_DURATION)
    }
  }
  doPlayerTransferAssetsToPlayer(playerSrcName: string, playerDstName: string): void {
    const pPlayerDest = G.TheScriptEngine!.getPlayerFromAsciiString(playerDstName)
    const pPlayerSrc = G.TheScriptEngine!.getPlayerFromAsciiString(playerSrcName)
    if (!pPlayerDest || !pPlayerSrc) return

    pPlayerDest.transferAssetsFromThat(pPlayerSrc)
  }
  doNamedTransferAssetsToPlayer(unitName: string, playerDstName: string): void {
    const pObj = G.TheScriptEngine!.getUnitNamed(unitName)
    const pPlayer = G.TheScriptEngine!.getPlayerFromAsciiString(playerDstName)
    if (!pObj || !pPlayer) return

    const playerTeam = pPlayer.getDefaultTeam()
    if (!playerTeam) return

    pObj.setTeam(playerTeam)
    updateTeamAndPlayerStuff(pObj, null)
  }
  excludePlayerFromScoreScreen(playerName: string): void {
    const pPlayer = G.TheScriptEngine!.getPlayerFromAsciiString(playerName)
    if (pPlayer === null) return

    pPlayer.setListInScoreScreen(false)
  }
  enableScoring(score: boolean): void {
    G.TheGameLogic!.enableScoring(score)
  }
  updatePlayerRelationTowardPlayer(playerSrcName: string, relationType: number, playerDstName: string): void {
    const pPlayerDest = G.TheScriptEngine!.getPlayerFromAsciiString(playerDstName)
    const pPlayerSrc = G.TheScriptEngine!.getPlayerFromAsciiString(playerSrcName)
    if (!pPlayerDest || !pPlayerSrc) return

    pPlayerSrc.setPlayerRelationship(pPlayerDest, relationType as Relationship)
  }
  doRadarCreateEvent(pos: Coord3D | null, eventType: number): void {
    G.TheRadar!.createEvent(pos, eventType as RadarEventType)
  }
  doRadarDisable(): void {
    G.TheRadar!.hide(true)
  }
  doRadarEnable(): void {
    G.TheRadar!.hide(false)
  }
  doNamedEnableStealth(unitName: string, enabled: boolean): void {
    const self = G.TheScriptEngine!.getUnitNamed(unitName)
    if (self) self.setScriptStatus(ObjectScriptStatusBit.OBJECT_STATUS_SCRIPT_UNSTEALTHED, !enabled)
  }
  doTeamEnableStealth(teamName: string, enabled: boolean): void {
    const team = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!team) return

    for (const iter = team.iterate_TeamMemberList(); !iter.done(); iter.advance()) {
      const obj = iter.cur()
      if (obj) obj.setScriptStatus(ObjectScriptStatusBit.OBJECT_STATUS_SCRIPT_UNSTEALTHED, !enabled)
    }
  }
  doNamedSetUnmanned(unitName: string): void {
    const self = G.TheScriptEngine!.getUnitNamed(unitName)
    if (self) {
      self.setDisabled(DisabledType.DISABLED_UNMANNED)
      G.TheGameLogic!.deselectObject(self, PLAYERMASK_ALL, true)
      // Convert it to the neutral team so it renders gray giving visual representation that it is unmanned.
      self.setTeam(G.ThePlayerList!.getNeutralPlayer()!.getDefaultTeam())
    }
  }
  doTeamSetUnmanned(teamName: string): void {
    const team = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!team) return

    for (const iter = team.iterate_TeamMemberList(); !iter.done(); ) {
      const obj = iter.cur()

      // Advance the iterator NOW because when we unman the object, the team gets nuked, and
      // the iterator stops after the first iteration!
      iter.advance()

      if (obj) {
        obj.setDisabled(DisabledType.DISABLED_UNMANNED)
        G.TheGameLogic!.deselectObject(obj, PLAYERMASK_ALL, true)
        // Convert it to the neutral team so it renders gray giving visual representation that it is unmanned.
        obj.setTeam(G.ThePlayerList!.getNeutralPlayer()!.getDefaultTeam())
      }
    }
  }
  doNamedSetBoobytrapped(thingTemplateName: string, unitName: string): void {
    const obj = G.TheScriptEngine!.getUnitNamed(unitName)
    if (obj) setBoobytrapped(thingTemplateName, obj)
  }
  doTeamSetBoobytrapped(thingTemplateName: string, teamName: string): void {
    const team = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!team) return

    for (const iter = team.iterate_TeamMemberList(); !iter.done(); iter.advance()) setBoobytrapped(thingTemplateName, iter.cur()!)
  }
  doRevealMapAtWaypoint(waypointName: string, radiusToReveal: number, playerName: string): void {
    const way = G.TheTerrainLogic!.getWaypointByName(waypointName)
    if (!way) return

    const player = G.TheScriptEngine!.getPlayerFromAsciiString(playerName)
    let playerMask: number
    if (player && playerName !== '') playerMask = player.getPlayerMask()
    else playerMask = getHumanPlayerMask()

    const positionX = way.getLocation()!.x
    const positionY = way.getLocation()!.y

    // A reveal script is a quick look.  That way a Radar Jammer will still function correctly.
    G.ThePartitionManager!.doShroudReveal(positionX, positionY, radiusToReveal, playerMask)
    G.ThePartitionManager!.undoShroudReveal(positionX, positionY, radiusToReveal, playerMask)
  }
  doShroudMapAtWaypoint(waypointName: string, radiusToShroud: number, playerName: string): void {
    const way = G.TheTerrainLogic!.getWaypointByName(waypointName)
    if (!way) return

    const player = G.TheScriptEngine!.getPlayerFromAsciiString(playerName)
    let playerMask: number
    if (player && playerName !== '') playerMask = player.getPlayerMask()
    else playerMask = getHumanPlayerMask()

    const positionX = way.getLocation()!.x
    const positionY = way.getLocation()!.y

    // Likewise, this script does a dollop of shroud.  Not permanent active shroud
    G.ThePartitionManager!.doShroudCover(positionX, positionY, radiusToShroud, playerMask)
    G.ThePartitionManager!.undoShroudCover(positionX, positionY, radiusToShroud, playerMask)
  }
  doTeamAvailableForRecruitment(teamName: string, availability: boolean): void {
    const theTeam = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!theTeam) return

    theTeam.setRecruitable(availability)
  }
  doCollectNearbyForTeam(teamName: string): void {}
  doMergeTeamIntoTeam(teamSrcName: string, teamDestName: string): void {
    const teamSrc = G.TheScriptEngine!.getTeamNamed(teamSrcName)
    let teamDest = G.TheScriptEngine!.getTeamNamed(teamDestName)
    if (teamDest === null) teamDest = G.TheTeamFactory!.findTeam(teamDestName)
    if (!teamSrc || !teamDest) return

    const iter = teamSrc.iterate_TeamMemberList()
    let nextObj = iter.cur()

    // The first object changes its team twice.
    while (!iter.done()) {
      const obj = nextObj
      if (!obj) break

      // this has to be done here, setting the team will screw up the iterator. total bummer dude. jkmcd
      nextObj = iter.cur()
      iter.advance()
      obj.setTeam(teamDest)
      updateTeamAndPlayerStuff(obj, null)
    }

    if (nextObj) {
      nextObj.setTeam(teamDest)
      updateTeamAndPlayerStuff(nextObj, null)
    }

    teamSrc.deleteTeam()
    teamDest.setActive() // in case we just created him.
  }
  doIdleAllPlayerUnits(playerName: string): void {
    const player = G.TheScriptEngine!.getPlayerFromAsciiString(playerName)
    if (player && playerName !== '') {
      player.setUnitsShouldIdleOrResume(true)
    } else {
      for (let i = 0; i < G.ThePlayerList!.getPlayerCount(); ++i) {
        const player = G.ThePlayerList!.getNthPlayer(i)!
        if (player.getPlayerType() === PlayerType.PLAYER_HUMAN) player.setUnitsShouldIdleOrResume(true)
      }
    }
  }
  doResumeSupplyTruckingForIdleUnits(playerName: string): void {
    const player = G.TheScriptEngine!.getPlayerFromAsciiString(playerName)
    if (player && playerName !== '') {
      player.setUnitsShouldIdleOrResume(false)
    } else {
      for (let i = 0; i < G.ThePlayerList!.getPlayerCount(); ++i) {
        const player = G.ThePlayerList!.getNthPlayer(i)!
        if (player.getPlayerType() === PlayerType.PLAYER_HUMAN) player.setUnitsShouldIdleOrResume(false)
      }
    }
  }
  doDisableInput(): void {
    G.TheInGameUI!.setInputEnabled(false)
    G.TheMouse!.setVisibility(false)
    G.TheInGameUI!.deselectAllDrawables()
    G.TheInGameUI!.clearAttackMoveToMode()
    G.TheInGameUI!.setWaypointMode(false)
    G.TheControlBar!.deleteBuildTooltipLayout()
    G.TheLookAtTranslator!.resetModes()
  }
  doEnableInput(): void {
    G.TheInGameUI!.setInputEnabled(true)
    G.TheMouse!.setVisibility(true)
  }
  doSetBorderShroud(setting: boolean): void {
    if (setting) G.TheDisplay!.setBorderShroudLevel(G.TheWritableGlobalData!.m_shroudAlpha)
    else G.TheDisplay!.setBorderShroudLevel(G.TheWritableGlobalData!.m_clearAlpha)
  }
  doAmbientSoundsPause(pausing: boolean): void {
    G.TheAudio!.pauseAmbient(pausing)
  }
  doMusicTrackChange(newTrackName: string, fadeout: boolean, fadein: boolean): void {
    // Stop playing the music
    if (fadeout) G.TheAudio!.removeAudioEvent(AudioHandleSpecialValues.AHSV_StopTheMusicFade)
    else G.TheAudio!.removeAudioEvent(AudioHandleSpecialValues.AHSV_StopTheMusic)

    const event = new AudioEventRTS(newTrackName)
    event.setShouldFade(fadein)
    event.setPlayerIndex(G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex())
    G.TheAudio!.addAudioEvent(event)

    G.TheScriptEngine!.setCurrentTrackName(newTrackName)
  }
  doRevealMapEntire(playerName: string): void {
    const player = G.TheScriptEngine!.getPlayerFromAsciiString(playerName)
    if (player && playerName !== '') {
      G.ThePartitionManager!.revealMapForPlayer(player.getPlayerIndex())
    } else {
      for (let i = 0; i < G.ThePlayerList!.getPlayerCount(); ++i) {
        const player = G.ThePlayerList!.getNthPlayer(i)!
        if (player.getPlayerType() === PlayerType.PLAYER_HUMAN) G.ThePartitionManager!.revealMapForPlayer(i)
      }
    }
  }
  doRevealMapEntirePermanently(reveal: boolean, playerName: string): void {
    const player = G.TheScriptEngine!.getPlayerFromAsciiString(playerName)
    if (player && playerName !== '') {
      if (reveal) G.ThePartitionManager!.revealMapForPlayerPermanently(player.getPlayerIndex())
      else G.ThePartitionManager!.undoRevealMapForPlayerPermanently(player.getPlayerIndex())
    } else {
      for (let i = 0; i < G.ThePlayerList!.getPlayerCount(); ++i) {
        const player = G.ThePlayerList!.getNthPlayer(i)!
        if (player.getPlayerType() === PlayerType.PLAYER_HUMAN) {
          if (reveal) G.ThePartitionManager!.revealMapForPlayerPermanently(i)
          else G.ThePartitionManager!.undoRevealMapForPlayerPermanently(i)
        }
      }
    }
  }
  doShroudMapEntire(playerName: string): void {
    const player = G.TheScriptEngine!.getPlayerFromAsciiString(playerName)
    if (player && playerName !== '') {
      G.ThePartitionManager!.shroudMapForPlayer(player.getPlayerIndex())
    } else {
      for (let i = 0; i < G.ThePlayerList!.getPlayerCount(); ++i) {
        const player = G.ThePlayerList!.getNthPlayer(i)!
        if (player.getPlayerType() === PlayerType.PLAYER_HUMAN) G.ThePartitionManager!.shroudMapForPlayer(i)
      }
    }
  }
  doCameraMotionBlur(zoomIn: boolean, saturate: boolean): void {
    const TheTacticalView = G.TheTacticalView!
    if (TheTacticalView.setViewFilter(FilterTypes.FT_VIEW_MOTION_BLUR_FILTER)) {
      let mode: FilterModes
      if (saturate) {
        if (zoomIn) mode = FilterModes.FM_VIEW_MB_IN_SATURATE
        else mode = FilterModes.FM_VIEW_MB_OUT_SATURATE
      } else {
        if (zoomIn) mode = FilterModes.FM_VIEW_MB_IN_ALPHA
        else mode = FilterModes.FM_VIEW_MB_OUT_ALPHA
      }
      if (!TheTacticalView.setViewFilterMode(mode)) {
        // failed to set the filter so restore everything to normal
        TheTacticalView.setViewFilter(FilterTypes.FT_NULL_FILTER)
      }
    }
  }
  doCameraMotionBlurJump(waypointName: string, saturate: boolean): void {
    const way = G.TheTerrainLogic!.getWaypointByName(waypointName)
    if (!way) return

    const TheTacticalView = G.TheTacticalView!
    let passed = false // assume all filters were applied correctly.
    const pos = way.getLocation()!.clone()
    if (TheTacticalView.setViewFilter(FilterTypes.FT_VIEW_MOTION_BLUR_FILTER)) {
      passed = true
      if (saturate) {
        if (!TheTacticalView.setViewFilterMode(FilterModes.FM_VIEW_MB_IN_AND_OUT_SATURATE)) {
          // failed to set filter so restore default state
          TheTacticalView.setViewFilter(FilterTypes.FT_NULL_FILTER)
          passed = false
        }
      } else {
        if (!TheTacticalView.setViewFilterMode(FilterModes.FM_VIEW_MB_IN_AND_OUT_ALPHA)) {
          // failed to set filter so restore default state
          TheTacticalView.setViewFilter(FilterTypes.FT_NULL_FILTER)
          passed = false
        }
      }
      if (passed) TheTacticalView.setViewFilterPos(pos)
    }
    if (!passed) {
      // if we failed to apply the filter, we still need to get the camera to the target
      // so do it another way:
      TheTacticalView.lookAt(pos)
    }
  }
  doRadarRefresh(): void {
    G.TheRadar!.refreshTerrain(G.TheTerrainLogic)
  }
  doNamedStop(unitName: string): void {
    const theObj = G.TheScriptEngine!.getUnitNamed(unitName)
    if (!theObj) return

    const ai = theObj.getAIUpdateInterface()
    if (!ai) return

    ai.aiIdle(CommandSourceType.CMD_FROM_SCRIPT)
  }
  doTeamStop(teamName: string, shouldDisband: boolean): void {
    const theTeam = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!theTeam) return

    const theGroup = G.TheAI!.createGroup()
    if (!theGroup) return

    theTeam.getTeamAsAIGroup(theGroup)
    theGroup.groupIdle(CommandSourceType.CMD_FROM_SCRIPT)

    if (shouldDisband) {
      const playerDefaultTeam = theTeam.getControllingPlayer()!.getDefaultTeam()

      for (const iter = theTeam.iterate_TeamMemberList(); !iter.done(); iter.advance()) {
        const obj = iter.cur()!

        const ai = obj.getAIUpdateInterface()
        if (!ai) continue

        ai.setIsRecruitable(true)
      }

      this.doMergeTeamIntoTeam(teamName, playerDefaultTeam!.getName())
    }
  }
  doTeamSetOverrideRelationToTeam(teamName: string, otherTeam: string, relation: number): void {
    const theTeam = G.TheScriptEngine!.getTeamNamed(teamName)
    const theOtherTeam = G.TheScriptEngine!.getTeamNamed(otherTeam)
    if (theTeam && theOtherTeam) theTeam.setOverrideTeamRelationship(theOtherTeam.getID(), relation as Relationship)
  }
  doTeamRemoveOverrideRelationToTeam(teamName: string, otherTeam: string): void {
    const theTeam = G.TheScriptEngine!.getTeamNamed(teamName)
    const theOtherTeam = G.TheScriptEngine!.getTeamNamed(otherTeam)
    if (theTeam && theOtherTeam) theTeam.removeOverrideTeamRelationship(theOtherTeam.getID())
  }
  doTeamSetOverrideRelationToPlayer(teamName: string, otherPlayer: string, relation: number): void {
    const theTeam = G.TheScriptEngine!.getTeamNamed(teamName)
    const theOtherPlayer = G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(otherPlayer))
    if (theTeam && theOtherPlayer) theTeam.setOverridePlayerRelationship(theOtherPlayer.getPlayerIndex(), relation as Relationship)
  }
  doTeamRemoveOverrideRelationToPlayer(teamName: string, otherPlayer: string): void {
    const theTeam = G.TheScriptEngine!.getTeamNamed(teamName)
    const theOtherPlayer = G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(otherPlayer))
    if (theTeam && theOtherPlayer) theTeam.removeOverridePlayerRelationship(theOtherPlayer.getPlayerIndex())
  }
  doPlayerSetOverrideRelationToTeam(playerName: string, otherTeam: string, relation: number): void {
    const thePlayer = G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(playerName))
    const theOtherTeam = G.TheScriptEngine!.getTeamNamed(otherTeam)
    if (thePlayer && theOtherTeam) thePlayer.setTeamRelationship(theOtherTeam, relation as Relationship)
  }
  doPlayerRemoveOverrideRelationToTeam(playerName: string, otherTeam: string): void {
    const thePlayer = G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(playerName))
    const theOtherTeam = G.TheScriptEngine!.getTeamNamed(otherTeam)
    if (thePlayer && theOtherTeam) thePlayer.removeTeamRelationship(theOtherTeam)
  }
  doTeamRemoveAllOverrideRelations(teamName: string): void {
    const theTeam = G.TheScriptEngine!.getTeamNamed(teamName)
    if (theTeam) {
      // invalid ID is OK -- it removes all relationships
      theTeam.removeOverrideTeamRelationship(0)
      // A fault of the original: 0 is the first player and not the invalid index, -1. So only the relationship to him goes.
      theTeam.removeOverridePlayerRelationship(0)
    }
  }
  doUnitStartSequentialScript(unitName: string, scriptName: string, loopVal: number): void {
    const obj = G.TheScriptEngine!.getUnitNamed(unitName)
    if (!obj) return

    const script = G.TheScriptEngine!.findScriptByName(scriptName)
    if (!script) return

    const seqScript = new SequentialScript()
    seqScript.m_objectID = obj.getID()
    seqScript.m_scriptToExecuteSequentially = script
    seqScript.m_timesToLoop = loopVal

    G.TheScriptEngine!.appendSequentialScript(seqScript)

    seqScript.destroy()
  }
  doUnitStopSequentialScript(unitName: string): void {
    const obj = G.TheScriptEngine!.getUnitNamed(unitName)
    if (!obj) return

    G.TheScriptEngine!.removeAllSequentialScripts(obj)
  }
  doTeamStartSequentialScript(teamName: string, scriptName: string, loopVal: number): void {
    const team = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!team) return

    const script = G.TheScriptEngine!.findScriptByName(scriptName)
    if (!script) return

    // Idle the team so the seq script will start executing. jba.
    const theGroup = G.TheAI!.createGroup()
    if (!theGroup) return

    team.getTeamAsAIGroup(theGroup)
    theGroup.groupIdle(CommandSourceType.CMD_FROM_SCRIPT)

    const seqScript = new SequentialScript()
    seqScript.m_teamToExecOn = team
    seqScript.m_scriptToExecuteSequentially = script
    seqScript.m_timesToLoop = loopVal

    G.TheScriptEngine!.appendSequentialScript(seqScript)

    seqScript.destroy()
  }
  doTeamStopSequentialScript(teamName: string): void {
    const team = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!team) return

    G.TheScriptEngine!.removeAllSequentialScripts_Team(team)
  }
  doUnitGuardForFramecount(unitName: string, framecount: number): void {
    const obj = G.TheScriptEngine!.getUnitNamed(unitName)
    if (!obj) return

    const ai = obj.getAIUpdateInterface()
    if (!ai) return

    const pos = obj.getPosition()!.clone()
    ai.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_NORMAL)
    ai.aiGuardPosition(pos, GuardMode.GUARDMODE_NORMAL, CommandSourceType.CMD_FROM_SCRIPT)
    G.TheScriptEngine!.setSequentialTimer(obj, framecount)
  }
  doUnitIdleForFramecount(unitName: string, framecount: number): void {
    const obj = G.TheScriptEngine!.getUnitNamed(unitName)
    if (!obj) return

    const ai = obj.getAIUpdateInterface()
    if (!ai) return

    ai.aiIdle(CommandSourceType.CMD_FROM_SCRIPT)
    G.TheScriptEngine!.setSequentialTimer(obj, framecount)
  }
  doTeamGuardForFramecount(teamName: string, framecount: number): void {
    const theTeam = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!theTeam) return

    // Have all the members of the team guard at their current pos.
    for (const iter = theTeam.iterate_TeamMemberList(); !iter.done(); iter.advance()) {
      const obj = iter.cur()!
      const ai = obj.getAIUpdateInterface()
      if (!ai) continue
      const pos = obj.getPosition()!.clone()
      ai.aiGuardPosition(pos, GuardMode.GUARDMODE_NORMAL, CommandSourceType.CMD_FROM_SCRIPT)
    }
    G.TheScriptEngine!.setSequentialTimer_Team_Int(theTeam, framecount)
  }
  doTeamIdleForFramecount(teamName: string, framecount: number): void {
    const theTeam = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!theTeam) return

    const theGroup = G.TheAI!.createGroup()
    if (!theGroup) return

    theTeam.getTeamAsAIGroup(theGroup)
    const center = new Coord3D()
    theGroup.getCenter(center)

    theGroup.groupIdle(CommandSourceType.CMD_FROM_SCRIPT)
    G.TheScriptEngine!.setSequentialTimer_Team_Int(theTeam, framecount)
  }
  doWaterChangeHeight(waterName: string, newHeight: number): void {
    const water = G.TheTerrainLogic!.getWaterHandleByName(waterName)
    if (!water) return

    G.TheTerrainLogic!.setWaterHeight(water, newHeight, fround(999999.9), true)
  }
  doWaterChangeHeightOverTime(waterName: string, newHeight: number, time: number, damage: number): void {
    const water = G.TheTerrainLogic!.getWaterHandleByName(waterName)
    if (water) G.TheTerrainLogic!.changeWaterHeightOverTime(water, newHeight, time, damage)
  }
  doBorderSwitch(borderToUse: number): void {
    let observerPlayerIndex = -1
    if (G.ThePlayerList !== null) {
      const observer = G.ThePlayerList.findPlayerWithNameKey(G.TheNameKeyGenerator!.nameToKey('ReplayObserver'))

      if (observer !== null) observerPlayerIndex = observer.getPlayerIndex()
    }

    if (observerPlayerIndex !== -1) G.ThePartitionManager!.undoRevealMapForPlayerPermanently(observerPlayerIndex)

    G.TheTerrainLogic!.setActiveBoundary(borderToUse)

    if (observerPlayerIndex !== -1) G.ThePartitionManager!.revealMapForPlayerPermanently(observerPlayerIndex)

    G.ThePartitionManager!.refreshShroudForLocalPlayer()
  }
  doForceObjectSelection(teamName: string, objectType: string, centerInView: boolean, audioToPlay: string): void {
    const team = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!team) return

    let bestGuess: Object | null = null

    for (const iter = team.iterate_TeamMemberList(); !iter.done(); iter.advance()) {
      const obj = iter.cur()
      if (!obj) continue

      if (obj.getTemplate() && obj.getTemplate()!.getName() === objectType) {
        // lower ID means its newer
        if (bestGuess === null || obj.getID() < bestGuess.getID()) bestGuess = obj
      }
    }

    if (!(bestGuess && bestGuess.getDrawable())) return

    G.TheInGameUI!.deselectAllDrawables()
    G.TheInGameUI!.selectDrawable(bestGuess.getDrawable())
    // play the sound
    const audioEvent = new AudioEventRTS(audioToPlay)
    audioEvent.setPlayerIndex(G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex())
    G.TheAudio!.addAudioEvent(audioEvent)

    if (centerInView) {
      const pos = bestGuess.getPosition()!.clone()
      G.TheTacticalView!.moveCameraTo(pos, 0, 0, false, 0, 0)
    }
  }
  doDestroyAllContained(unitName: string, damageType: number): void {
    const obj = G.TheScriptEngine!.getUnitNamed(unitName)
    if (!obj) return

    const cmi = obj.getContain()
    if (!cmi || cmi.getContainCount() === 0) return

    cmi.iterateContained(killTheObject, null, false)
  }
  doRadarForceEnable(): void {
    G.TheRadar!.forceOn(true)
  }
  doRadarRevertNormal(): void {
    G.TheRadar!.forceOn(false)
  }
  doScreenShake(intensity: number): void {
    const pos = new Coord3D()
    G.TheTacticalView!.getPosition(pos)
    G.TheTacticalView!.shake(pos, intensity as View_CameraShakeType)
  }
  doModifyBuildableStatus(objectType: string, buildableStatus: number): void {
    const templ = G.TheThingFactory!.findTemplate(objectType)
    if (!templ) return
    G.TheGameLogic!.setBuildableStatusOverride(templ, buildableStatus as BuildableStatus)
  }
  doSetWarehouseValue(warehouseName: string, cashValue: number): void {
    const obj = G.TheScriptEngine!.getUnitNamed(warehouseName)
    if (!obj) return

    const warehouseModule = obj.findUpdateModule(key_SupplyWarehouseDockUpdate.key()) as SupplyWarehouseDockUpdate | null
    if (warehouseModule === null) return

    warehouseModule.setCashValue(cashValue)
  }
  doSetCaveIndex(caveName: string, caveIndex: number): void {
    const obj = G.TheScriptEngine!.getUnitNamed(caveName)
    if (!obj) return

    const caveModule = findCave(obj)
    if (caveModule === null) return

    caveModule.tryToSetCaveIndex(caveIndex)
  }
  doObjectRadarCreateEvent(unitName: string, eventType: number): void {
    // get the building
    const theBuilding = G.TheScriptEngine!.getUnitNamed(unitName)
    if (!theBuilding) return

    // get building's position
    const pos = theBuilding.getPosition()
    if (!pos) return

    // create event
    G.TheRadar!.createEvent(pos, eventType as RadarEventType)
  }
  doTeamRadarCreateEvent(teamName: string, eventType: number): void {
    // get the team
    const theTeam = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!theTeam) return
    if (!theTeam.hasAnyUnits()) return

    // get team's position
    const pos = theTeam.getEstimateTeamPosition()
    if (!pos) return

    // create event
    G.TheRadar!.createEvent(pos, eventType as RadarEventType)
  }
  doSoundEnableType(soundEventName: string, enable: boolean): void {
    G.TheAudio!.setAudioEventEnabled(soundEventName, enable)
  }
  doSoundRemoveType(soundEventName: string): void {
    G.TheAudio!.removeAudioEvent_AsciiString(soundEventName)
  }
  doSoundRemoveAllDisabled(): void {
    G.TheAudio!.removeDisabledEvents()
  }
  doSoundOverrideVolume(soundEventName: string, newVolume: number): void {
    G.TheAudio!.setAudioEventVolumeOverride(soundEventName, fround(newVolume / 100))
  }
  doInGamePopupMessage(message: string, x: number, y: number, width: number, pause: boolean): void {
    G.TheInGameUI!.popupMessage(message, x, y, width, pause, false)
  }
  doSetToppleDirection(unitName: string, direction: Coord3D | null): void {
    G.TheScriptEngine!.setToppleDirection(unitName, direction)
  }
  doMoveUnitTowardsNearest(unitName: string, objectType: string, triggerName: string): void {
    const obj = G.TheScriptEngine!.getUnitNamed(unitName)
    if (!obj) return

    const ai = obj.getAIUpdateInterface()
    if (!ai) return

    const trig = G.TheScriptEngine!.getQualifiedTriggerAreaByName(triggerName)
    if (!trig) return

    let bestObj: Object | null = null

    const templ = G.TheThingFactory!.findTemplate(objectType, false)
    if (templ) {
      const thingsToAccept = new PartitionFilterThing(templ, true)
      const acceptWithin = new PartitionFilterPolygonTrigger(trig)
      const filterMapStatus = new PartitionFilterSameMapStatus(obj)

      const filters = [thingsToAccept, acceptWithin, filterMapStatus]

      bestObj = G.ThePartitionManager!.getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(obj.getPosition(), REALLY_FAR, DistanceCalculationType.FROM_CENTER_2D, filters)
      if (!bestObj) return
    } else {
      const objectTypes = G.TheScriptEngine!.getObjectTypes(objectType)
      if (objectTypes) {
        const acceptWithin = new PartitionFilterPolygonTrigger(trig)
        const filterMapStatus = new PartitionFilterSameMapStatus(obj)

        const pos = obj.getPosition()!.clone()
        let closestDist = 0
        const dist = { value: 0 }

        for (let typeIndex = 0; typeIndex < objectTypes.getListSize(); typeIndex++) {
          const thisTypeName = objectTypes.getNthInList(typeIndex)
          const thisType = G.TheThingFactory!.findTemplate(thisTypeName)
          if (thisType) {
            const f2 = new PartitionFilterThing(thisType, true)
            const filters = [f2, acceptWithin, filterMapStatus]

            const obj = G.ThePartitionManager!.getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(pos, REALLY_FAR, DistanceCalculationType.FROM_CENTER_2D, filters, dist)
            if (obj) {
              if (!bestObj || dist.value < closestDist) {
                bestObj = obj
                closestDist = dist.value
              }
            }
          }
        }
      }
    }

    ai.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_NORMAL)
    ai.aiMoveToObject(bestObj, CommandSourceType.CMD_FROM_SCRIPT)
  }
  doMoveTeamTowardsNearest(teamName: string, objectType: string, triggerName: string): void {
    const team = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!team) return

    const trig = G.TheScriptEngine!.getQualifiedTriggerAreaByName(triggerName)
    if (!trig) return

    // Get the first object (to use in the partition filter checks).
    let teamObj: Object | null = null
    let iter = team.iterate_TeamMemberList()
    for (; !iter.done(); iter.advance()) {
      teamObj = iter.cur()
      if (teamObj) {
        const ai = teamObj.getAIUpdateInterface()
        if (ai) break
      }
    }
    if (!teamObj) return

    if (RTS.GENERALS) {
      const templ = G.TheThingFactory!.findTemplate(objectType)
      if (!templ) return
      for (let obj = team.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
        const ai = obj.getAIUpdateInterface()
        if (!ai) continue
        const filters = [new PartitionFilterThing(templ, true), new PartitionFilterPolygonTrigger(trig), new PartitionFilterSameMapStatus(obj)]
        const dest = G.ThePartitionManager!.getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(obj.getPosition(), REALLY_FAR, DistanceCalculationType.FROM_CENTER_2D, filters)
        if (!dest) return
        ai.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_NORMAL)
        ai.aiMoveToObject(dest, CommandSourceType.CMD_FROM_SCRIPT)
      }
      return
    }

    const teamPos = team.getEstimateTeamPosition()!.clone()
    const filterMapStatus = new PartitionFilterSameMapStatus(teamObj)
    const acceptWithin = new PartitionFilterPolygonTrigger(trig)
    let bestObj: Object | null = null

    const templ = G.TheThingFactory!.findTemplate(objectType, false)
    if (templ) {
      // Find the closest specified template.
      const thingsToAccept = new PartitionFilterThing(templ, true)
      const filters = [thingsToAccept, acceptWithin, filterMapStatus]
      bestObj = G.ThePartitionManager!.getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(teamPos, REALLY_FAR, DistanceCalculationType.FROM_CENTER_2D, filters)
      if (!bestObj) return
    } else {
      // Find the closest object within the object template list.
      const objectTypes = G.TheScriptEngine!.getObjectTypes(objectType)
      if (objectTypes) {
        let closestDist = 0
        const dist = { value: 0 }
        for (let typeIndex = 0; typeIndex < objectTypes.getListSize(); typeIndex++) {
          const thisTypeName = objectTypes.getNthInList(typeIndex)
          const thisType = G.TheThingFactory!.findTemplate(thisTypeName)
          if (thisType) {
            const thingToAccept = new PartitionFilterThing(thisType, true)
            const filters = [thingToAccept, acceptWithin, filterMapStatus]

            const obj = G.ThePartitionManager!.getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(teamPos, REALLY_FAR, DistanceCalculationType.FROM_CENTER_2D, filters, dist)
            if (obj) {
              if (!bestObj || dist.value < closestDist) {
                bestObj = obj
                closestDist = dist.value
              }
            }
          }
        }
      }
    }
    for (iter = team.iterate_TeamMemberList(); !iter.done(); iter.advance()) {
      const obj = iter.cur()
      if (!obj) return
      const ai = obj.getAI()
      // the first member without an AI ends it for those behind it too
      if (!ai) return
      ai.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_NORMAL)
      ai.aiMoveToObject(bestObj, CommandSourceType.CMD_FROM_SCRIPT)
    }
  }
  doUnitReceiveUpgrade(unitName: string, upgradeName: string): void {
    const obj = G.TheScriptEngine!.getUnitNamed(unitName)
    if (!obj) return

    const templ = G.TheUpgradeCenter!.findUpgrade(upgradeName)
    if (!templ) return

    obj.giveUpgrade(templ)
  }
  doSkirmishAttackNearestGroupWithValue(teamName: string, comparison: number, value: number): void {
    const team = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!team) return

    const theGroup = G.TheAI!.createGroup()!
    team.getTeamAsAIGroup(theGroup)

    const player = team.getControllingPlayer()

    if (!player) return

    // stays 0 when no group is found, or for another comparison; the C++ leaves it unset
    const loc = new Coord3D()
    const groupLoc = new Coord3D()
    theGroup.getCenter(groupLoc)
    if (comparison === Parameter_GREATER_EQUAL || comparison === Parameter_GREATER) {
      G.ThePartitionManager!.getNearestGroupWithValue(player.getPlayerIndex(), AllowPlayerRelationship.ALLOW_ENEMIES, ValueOrThreat.VOT_CashValue,
        groupLoc, value, true, loc)
    }

    theGroup.groupAttackMoveToPosition(loc, NO_MAX_SHOTS_LIMIT, CommandSourceType.CMD_FROM_SCRIPT)
  }
  doSkirmishCommandButtonOnMostValuable(teamName: string, ability: string, range: number, allTeamMembers: boolean): void {
    const team = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!team) return

    const theGroup = G.TheAI!.createGroup()!
    team.getTeamAsAIGroup(theGroup)

    const player = team.getControllingPlayer()
    if (!player) return

    const commandButton = G.TheControlBar!.findCommandButton(ability)
    if (!commandButton) return

    let srcObj: Object | null = null
    if (commandButton.getSpecialPowerTemplate()) {
      srcObj = theGroup.getSpecialPowerSourceObject(commandButton.getSpecialPowerTemplate()!.getID())
    } else {
      srcObj = theGroup.getCommandButtonSourceObject(commandButton.getCommandType())
    }

    if (!srcObj) return

    const pos = new Coord3D()
    theGroup.getCenter(pos)

    const f1 = new PartitionFilterPlayerAffiliation(team.getControllingPlayer(), AllowPlayerRelationship.ALLOW_ENEMIES, true)
    const f2 = new PartitionFilterValidCommandButtonTarget(srcObj, commandButton, true, CommandSourceType.CMD_FROM_SCRIPT)
    const filterMapStatus = new PartitionFilterSameMapStatus(srcObj)

    const filters = [f1, f2, filterMapStatus]
    // @todo: Should we add the group's radius to the range? Seems like a possibility.
    const iter = G.ThePartitionManager!.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(pos, range, DistanceCalculationType.FROM_CENTER_2D, filters, IterOrderType.ITER_SORTED_EXPENSIVE_TO_CHEAP)

    if (iter && iter.first()) {
      theGroup.groupDoCommandButtonAtObject(commandButton, iter.first(), CommandSourceType.CMD_FROM_SCRIPT)
    }
    if (iter) iter.destroy()
  }
  doTeamSpinForFramecount(teamName: string, waitForFrames: number): void {
    const team = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!team) return

    G.TheScriptEngine!.setSequentialTimer_Team_Int(team, waitForFrames)
  }
  doTeamUseCommandButtonOnNamed(teamName: string, commandAbility: string, unitName: string): void {
    const team = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!team) return

    const theGroup = G.TheAI!.createGroup()!
    team.getTeamAsAIGroup(theGroup)

    const commandButton = G.TheControlBar!.findCommandButton(commandAbility)
    if (!commandButton) return

    let srcObj: Object | null = null
    if (commandButton.getSpecialPowerTemplate()) {
      srcObj = theGroup.getSpecialPowerSourceObject(commandButton.getSpecialPowerTemplate()!.getID())
    } else {
      srcObj = theGroup.getCommandButtonSourceObject(commandButton.getCommandType())
    }

    if (!srcObj) return

    const obj = G.TheScriptEngine!.getUnitNamed(unitName)
    if (!obj) return

    if (commandButton.isValidToUseOn(srcObj, obj, null, CommandSourceType.CMD_FROM_SCRIPT)) {
      theGroup.groupDoCommandButtonAtObject(commandButton, obj, CommandSourceType.CMD_FROM_SCRIPT)
    }
  }
  doTeamUseCommandButtonOnNearestEnemy(teamName: string, commandAbility: string): void {
    const team = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!team) return

    const theGroup = G.TheAI!.createGroup()!
    team.getTeamAsAIGroup(theGroup)

    const commandButton = G.TheControlBar!.findCommandButton(commandAbility)
    if (!commandButton) return

    let srcObj: Object | null = null
    if (commandButton.getSpecialPowerTemplate()) {
      srcObj = theGroup.getSpecialPowerSourceObject(commandButton.getSpecialPowerTemplate()!.getID())
    } else {
      srcObj = theGroup.getCommandButtonSourceObject(commandButton.getCommandType())
    }

    if (!srcObj) return

    const f1 = new PartitionFilterPlayerAffiliation(team.getControllingPlayer(), AllowPlayerRelationship.ALLOW_ENEMIES, true)
    const f2 = new PartitionFilterValidCommandButtonTarget(srcObj, commandButton, true, CommandSourceType.CMD_FROM_SCRIPT)
    const filterMapStatus = new PartitionFilterSameMapStatus(srcObj)

    const pos = new Coord3D()
    theGroup.getCenter(pos)

    const filters = [f1, f2, filterMapStatus]
    const obj = G.ThePartitionManager!.getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(pos, REALLY_FAR, DistanceCalculationType.FROM_CENTER_2D, filters)
    if (!obj) return

    // already been checked for validity
    theGroup.groupDoCommandButtonAtObject(commandButton, obj, CommandSourceType.CMD_FROM_SCRIPT)
  }
  doTeamUseCommandButtonOnNearestGarrisonedBuilding(teamName: string, commandAbility: string): void {
    const team = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!team) return

    const theGroup = G.TheAI!.createGroup()!
    team.getTeamAsAIGroup(theGroup)

    const commandButton = G.TheControlBar!.findCommandButton(commandAbility)
    if (!commandButton) return

    let srcObj: Object | null = null
    if (commandButton.getSpecialPowerTemplate()) {
      srcObj = theGroup.getSpecialPowerSourceObject(commandButton.getSpecialPowerTemplate()!.getID())
    } else {
      srcObj = theGroup.getCommandButtonSourceObject(commandButton.getCommandType())
    }

    if (!srcObj) return

    const f1 = new PartitionFilterPlayerAffiliation(team.getControllingPlayer(), AllowPlayerRelationship.ALLOW_ENEMIES, true)
    const f2 = new PartitionFilterAcceptByKindOf(MAKE_KINDOF_MASK(KindOfType.KINDOF_STRUCTURE), KINDOFMASK_NONE)
    const f3 = new PartitionFilterGarrisonable(true)
    const f4 = new PartitionFilterValidCommandButtonTarget(srcObj, commandButton, true, CommandSourceType.CMD_FROM_SCRIPT)
    const filterMapStatus = new PartitionFilterSameMapStatus(srcObj)

    const pos = new Coord3D()
    theGroup.getCenter(pos)

    const filters = [f1, f2, f3, f4, filterMapStatus]
    const obj = G.ThePartitionManager!.getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(pos, REALLY_FAR, DistanceCalculationType.FROM_CENTER_2D, filters)
    if (!obj) return

    // already been checked for validity
    theGroup.groupDoCommandButtonAtObject(commandButton, obj, CommandSourceType.CMD_FROM_SCRIPT)
  }
  doTeamUseCommandButtonOnNearestKindof(teamName: string, commandAbility: string, kindofBit: number): void {
    const team = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!team) return

    const theGroup = G.TheAI!.createGroup()!
    team.getTeamAsAIGroup(theGroup)

    const commandButton = G.TheControlBar!.findCommandButton(commandAbility)
    if (!commandButton) return

    let srcObj: Object | null = null
    if (commandButton.getSpecialPowerTemplate()) {
      srcObj = theGroup.getSpecialPowerSourceObject(commandButton.getSpecialPowerTemplate()!.getID())
    } else {
      srcObj = theGroup.getCommandButtonSourceObject(commandButton.getCommandType())
    }

    if (!srcObj) return

    const f1 = new PartitionFilterPlayerAffiliation(team.getControllingPlayer(), AllowPlayerRelationship.ALLOW_ENEMIES, true)
    const f2 = new PartitionFilterAcceptByKindOf(MAKE_KINDOF_MASK(kindofBit as KindOfType), KINDOFMASK_NONE)
    const f3 = new PartitionFilterValidCommandButtonTarget(srcObj, commandButton, true, CommandSourceType.CMD_FROM_SCRIPT)
    const filterMapStatus = new PartitionFilterSameMapStatus(srcObj)

    const pos = new Coord3D()
    theGroup.getCenter(pos)

    const filters = [f1, f2, f3, filterMapStatus]
    const obj = G.ThePartitionManager!.getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(pos, REALLY_FAR, DistanceCalculationType.FROM_CENTER_2D, filters)
    if (!obj) return

    // already been checked for validity
    theGroup.groupDoCommandButtonAtObject(commandButton, obj, CommandSourceType.CMD_FROM_SCRIPT)
  }
  doTeamUseCommandButtonOnNearestBuilding(teamName: string, commandAbility: string): void {
    const team = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!team) return

    const theGroup = G.TheAI!.createGroup()!
    team.getTeamAsAIGroup(theGroup)

    const commandButton = G.TheControlBar!.findCommandButton(commandAbility)
    if (!commandButton) return

    let srcObj: Object | null = null
    if (commandButton.getSpecialPowerTemplate()) {
      srcObj = theGroup.getSpecialPowerSourceObject(commandButton.getSpecialPowerTemplate()!.getID())
    } else {
      srcObj = theGroup.getCommandButtonSourceObject(commandButton.getCommandType())
    }

    if (!srcObj) return

    const f1 = new PartitionFilterPlayerAffiliation(team.getControllingPlayer(), AllowPlayerRelationship.ALLOW_ENEMIES, true)
    const f2 = new PartitionFilterAcceptByKindOf(MAKE_KINDOF_MASK(KindOfType.KINDOF_STRUCTURE), KINDOFMASK_NONE)
    const f3 = new PartitionFilterValidCommandButtonTarget(srcObj, commandButton, true, CommandSourceType.CMD_FROM_SCRIPT)
    const filterMapStatus = new PartitionFilterSameMapStatus(srcObj)

    const pos = new Coord3D()
    theGroup.getCenter(pos)

    const filters = [f1, f2, f3, filterMapStatus]
    const obj = G.ThePartitionManager!.getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(pos, REALLY_FAR, DistanceCalculationType.FROM_CENTER_2D, filters)
    if (!obj) return

    // already been checked for validity
    theGroup.groupDoCommandButtonAtObject(commandButton, obj, CommandSourceType.CMD_FROM_SCRIPT)
  }
  doTeamUseCommandButtonOnNearestBuildingClass(teamName: string, commandAbility: string, kindofBit: number): void {
    const team = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!team) return

    const theGroup = G.TheAI!.createGroup()!
    team.getTeamAsAIGroup(theGroup)

    const commandButton = G.TheControlBar!.findCommandButton(commandAbility)
    if (!commandButton) return

    let srcObj: Object | null = null
    if (commandButton.getSpecialPowerTemplate()) {
      srcObj = theGroup.getSpecialPowerSourceObject(commandButton.getSpecialPowerTemplate()!.getID())
    } else {
      srcObj = theGroup.getCommandButtonSourceObject(commandButton.getCommandType())
    }

    if (!srcObj) return

    const f1 = new PartitionFilterPlayerAffiliation(team.getControllingPlayer(), AllowPlayerRelationship.ALLOW_ENEMIES, true)
    const f2 = new PartitionFilterAcceptByKindOf(MAKE_KINDOF_MASK(KindOfType.KINDOF_STRUCTURE), KINDOFMASK_NONE)
    const f3 = new PartitionFilterAcceptByKindOf(MAKE_KINDOF_MASK(kindofBit as KindOfType), KINDOFMASK_NONE)
    const f4 = new PartitionFilterValidCommandButtonTarget(srcObj, commandButton, true, CommandSourceType.CMD_FROM_SCRIPT)
    const filterMapStatus = new PartitionFilterSameMapStatus(srcObj)

    const pos = new Coord3D()
    theGroup.getCenter(pos)

    const filters = [f1, f2, f3, f4, filterMapStatus]
    const obj = G.ThePartitionManager!.getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(pos, REALLY_FAR, DistanceCalculationType.FROM_CENTER_2D, filters)
    if (!obj) return

    // already been checked for validity
    theGroup.groupDoCommandButtonAtObject(commandButton, obj, CommandSourceType.CMD_FROM_SCRIPT)
  }
  doTeamUseCommandButtonOnNearestObjectType(teamName: string, commandAbility: string, objectType: string): void {
    const team = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!team) return

    const theGroup = G.TheAI!.createGroup()!
    team.getTeamAsAIGroup(theGroup)

    const commandButton = G.TheControlBar!.findCommandButton(commandAbility)
    if (!commandButton) return

    let srcObj: Object | null = null
    if (commandButton.getSpecialPowerTemplate()) {
      srcObj = theGroup.getSpecialPowerSourceObject(commandButton.getSpecialPowerTemplate()!.getID())
    } else {
      srcObj = theGroup.getCommandButtonSourceObject(commandButton.getCommandType())
    }

    if (!srcObj) return

    let bestObj: Object | null = null

    // First look for a specific object type (object lists will fail)
    const thingTemplate = G.TheThingFactory!.findTemplate(objectType, false)
    if (thingTemplate) {
      const f1 = new PartitionFilterPlayerAffiliation(team.getControllingPlayer(), AllowPlayerRelationship.ALLOW_ENEMIES | AllowPlayerRelationship.ALLOW_NEUTRAL, true)
      const f2 = new PartitionFilterThing(thingTemplate, true)
      const f3 = new PartitionFilterValidCommandButtonTarget(srcObj, commandButton, true, CommandSourceType.CMD_FROM_SCRIPT)
      const filterMapStatus = new PartitionFilterSameMapStatus(srcObj)
      const filters = [f1, f2, f3, filterMapStatus]

      const pos = new Coord3D()
      theGroup.getCenter(pos)

      bestObj = G.ThePartitionManager!.getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(pos, REALLY_FAR, DistanceCalculationType.FROM_CENTER_2D, filters)
      if (!bestObj) return
    } else {
      const objectTypes = G.TheScriptEngine!.getObjectTypes(objectType)
      if (objectTypes) {
        const f1 = new PartitionFilterPlayerAffiliation(team.getControllingPlayer(), AllowPlayerRelationship.ALLOW_ENEMIES | AllowPlayerRelationship.ALLOW_NEUTRAL, true)
        const f3 = new PartitionFilterValidCommandButtonTarget(srcObj, commandButton, true, CommandSourceType.CMD_FROM_SCRIPT)
        const f4 = new PartitionFilterSameMapStatus(srcObj)

        const pos = new Coord3D()
        theGroup.getCenter(pos)
        let closestDist = 0
        const dist = { value: 0 }

        for (let typeIndex = 0; typeIndex < objectTypes.getListSize(); typeIndex++) {
          const thisTypeName = objectTypes.getNthInList(typeIndex)
          const thisType = G.TheThingFactory!.findTemplate(thisTypeName)
          if (thisType) {
            const f2 = new PartitionFilterThing(thisType, true)
            const filters = [f1, f2, f3, f4]

            const obj = G.ThePartitionManager!.getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(pos, REALLY_FAR, DistanceCalculationType.FROM_CENTER_2D, filters, dist)
            if (obj) {
              if (!bestObj || dist.value < closestDist) {
                bestObj = obj
                closestDist = dist.value
              }
            }
          }
        }
      }
    }

    // already been checked for validity; null when nothing of the list was found
    theGroup.groupDoCommandButtonAtObject(commandButton, bestObj, CommandSourceType.CMD_FROM_SCRIPT)
  }
  doTeamPartialUseCommandButton(percentage: number, teamName: string, commandAbility: string): void {
    const team = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!team) return

    const commandButton = G.TheControlBar!.findCommandButton(commandAbility)
    if (!commandButton) return

    const objList: (Object | null)[] = []
    for (const iter = team.iterate_TeamMemberList(); !iter.done(); iter.advance()) {
      const obj = iter.cur()
      if (commandButton.isValidToUseOn(obj, null, null, CommandSourceType.CMD_FROM_SCRIPT)) objList.push(obj)
    }

    const wanted = fround(fround(percentage / 100) * objList.length)
    const numObjs = RTS.GENERALS ? REAL_TO_INT_CEIL(wanted) : toInt(wanted)
    let count = 0
    for (const obj of objList) {
      if (count >= numObjs) return

      obj!.doCommandButton(commandButton, CommandSourceType.CMD_FROM_SCRIPT)
      ++count
    }
  }
  doTeamCaptureNearestUnownedFactionUnit(teamName: string): void {
    const team = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!team) return

    const theGroup = G.TheAI!.createGroup()!
    team.getTeamAsAIGroup(theGroup)

    const f1 = new PartitionFilterPlayerAffiliation(team.getControllingPlayer(), AllowPlayerRelationship.ALLOW_ENEMIES | AllowPlayerRelationship.ALLOW_NEUTRAL, true)
    const f2 = new PartitionFilterUnmannedObject(true)
    const filterMapStatus = new PartitionFilterOnMap()

    const pos = new Coord3D()
    theGroup.getCenter(pos)

    const filters = [f1, f2, filterMapStatus]
    const obj = G.ThePartitionManager!.getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(pos, REALLY_FAR, DistanceCalculationType.FROM_CENTER_2D, filters)
    if (!obj) return

    theGroup.groupEnter(obj, CommandSourceType.CMD_FROM_SCRIPT)
  }
  doCreateTeamFromCapturedUnits(playerName: string, teamName: string): void {
    // The C++ looks for the team and does nothing with it.
    G.TheScriptEngine!.getTeamNamed(teamName)
  }
  doPlayerAddSkillPoints(playerName: string, delta: number): void {
    const pPlayer = G.TheScriptEngine!.getPlayerFromAsciiString(playerName)
    if (!pPlayer) return
    pPlayer.addSkillPoints(delta)
  }
  doPlayerAddRankLevels(playerName: string, delta: number): void {
    const pPlayer = G.TheScriptEngine!.getPlayerFromAsciiString(playerName)
    if (!pPlayer) return
    pPlayer.setRankLevel((pPlayer.getRankLevel() + delta) | 0)
  }
  doPlayerSetRankLevel(playerName: string, level: number): void {
    const pPlayer = G.TheScriptEngine!.getPlayerFromAsciiString(playerName)
    if (!pPlayer) return
    pPlayer.setRankLevel(level)
  }
  doMapSetRankLevelLimit(level: number): void {
    if (G.TheGameLogic) G.TheGameLogic.setRankLevelLimit(level)
  }
  doPlayerGrantScience(playerName: string, scienceName: string): void {
    const pPlayer = G.TheScriptEngine!.getPlayerFromAsciiString(playerName)
    if (!pPlayer) return
    const science = G.TheScienceStore!.getScienceFromInternalName(scienceName)
    if (science === ScienceType.SCIENCE_INVALID) return
    pPlayer.grantScience(science)
  }
  doPlayerPurchaseScience(playerName: string, scienceName: string): void {
    const pPlayer = G.TheScriptEngine!.getPlayerFromAsciiString(playerName)
    if (!pPlayer) return
    const science = G.TheScienceStore!.getScienceFromInternalName(scienceName)
    if (science === ScienceType.SCIENCE_INVALID) return
    pPlayer.attemptToPurchaseScience(science)
  }
  doPlayerSetScienceAvailability(playerName: string, scienceName: string, scienceAvailability: string): void {
    const player = G.TheScriptEngine!.getPlayerFromAsciiString(playerName)
    if (player) {
      const saType = player.getScienceAvailabilityTypeFromString(scienceAvailability)
      if (saType !== ScienceAvailabilityType.SCIENCE_AVAILABILITY_INVALID) {
        const science = G.TheScienceStore!.getScienceFromInternalName(scienceName)
        if (science !== ScienceType.SCIENCE_INVALID) player.setScienceAvailability(science, saType)
      }
    }
  }
  doTeamEmoticon(teamName: string, emoticonName: string, duration: number): void {
    const theTeam = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!theTeam) return

    const theGroup = G.TheAI!.createGroup()
    if (!theGroup) return
    theTeam.getTeamAsAIGroup(theGroup)

    const frames = toInt(fround(duration * LOGICFRAMES_PER_SECOND))
    theGroup.groupSetEmoticon(emoticonName, frames)
  }
  doNamedEmoticon(unitName: string, emoticonName: string, duration: number): void {
    const obj = G.TheScriptEngine!.getUnitNamed(unitName)
    if (obj) {
      const draw = obj.getDrawable()
      if (draw) {
        const frames = toInt(fround(duration * LOGICFRAMES_PER_SECOND))
        draw.setEmoticon(emoticonName, frames)
      }
    }
  }
  doObjectTypeListMaintenance(objectList: string, objectType: string, addObject: boolean): void {
    G.TheScriptEngine!.doObjectTypeListMaintenance(objectList, objectType, addObject)
  }
  doRevealMapAtWaypointPermanent(waypointName: string, radiusToReveal: number, playerName: string, lookName: string): void {
    G.TheScriptEngine!.createNamedMapReveal(lookName, waypointName, radiusToReveal, playerName)
    G.TheScriptEngine!.doNamedMapReveal(lookName)
  }
  doUndoRevealMapAtWaypointPermanent(lookName: string): void {
    G.TheScriptEngine!.undoNamedMapReveal(lookName)
    G.TheScriptEngine!.removeNamedMapReveal(lookName)
  }
  doEvaEnabledDisabled(setEnabled: boolean): void {
    G.TheEva!.setEvaEnabled(setEnabled)
  }
  doSetOcclusionMode(setEnabled: boolean): void {
    G.TheGameLogic!.setShowBehindBuildingMarkers(setEnabled)
  }
  doC3CameraEnableSlaveMode(thingTemplateName: string, boneName: string): void {
    G.TheTacticalView!.cameraEnableSlaveMode(thingTemplateName, boneName)
  }
  doSetDrawIconUIMode(setEnabled: boolean): void {
    G.TheGameLogic!.setDrawIconUI(setEnabled)
  }
  doC3CameraDisableSlaveMode(): void {
    G.TheTacticalView!.cameraDisableSlaveMode()
  }
  doSetDynamicLODMode(setEnabled: boolean): void {
    G.TheGameLogic!.setShowDynamicLOD(setEnabled)
  }
  doAffectObjectPanelFlagsUnit(unitName: string, flagName: string, enable: boolean): void {
    const obj = G.TheScriptEngine!.getUnitNamed(unitName)
    if (!obj) return

    this.changeObjectPanelFlagForSingleObject(obj, flagName, enable)
  }
  doAffectObjectPanelFlagsTeam(teamName: string, flagName: string, enable: boolean): void {
    const team = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!team) return

    for (const iter = team.iterate_TeamMemberList(); !iter.done(); iter.advance()) {
      const obj = iter.cur()
      this.changeObjectPanelFlagForSingleObject(obj, flagName, enable)
    }
  }
  doGuardSupplyCenter(teamName: string, supplies: number): void {
    const team = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!team) return
    const player = team.getControllingPlayer()
    if (!player) return

    player.guardSupplyCenter(team, supplies)
  }
  doTeamGuardInTunnelNetwork(teamName: string): void {
    const team = G.TheScriptEngine!.getTeamNamed(teamName)
    if (!team) return
    // Have all the members of the team guard at a tunnel network.
    for (const iter = team.iterate_TeamMemberList(); !iter.done(); iter.advance()) {
      const obj = iter.cur()!
      const ai = obj.getAIUpdateInterface()
      if (!ai) continue
      ai.aiGuardTunnelNetwork(GuardMode.GUARDMODE_NORMAL, CommandSourceType.CMD_FROM_SCRIPT)
    }
  }
  doAffectPlayerSkillset(playerName: string, skillset: number): void {
    const player = G.TheScriptEngine!.getPlayerFromAsciiString(playerName)
    if (!player) return

    --skillset
    player.friend_setSkillset(skillset)
  }
  doC3CameraShake(waypointName: string, amplitude: number, duration_seconds: number, radius: number): void {
    const way = G.TheTerrainLogic!.getWaypointByName(waypointName)
    const pos = way!.getLocation()!.clone()

    G.TheTacticalView!.Add_Camera_Shake(pos, radius, duration_seconds, amplitude)
  }
  doOverrideHulkLifetime(seconds: number): void {
    if (seconds < 0) {
      // Turn it off.
      G.TheGameLogic!.setHulkMaxLifetimeOverride(-1)
    } else {
      // Convert real seconds into frames.
      const frames = toInt(fround(seconds * LOGICFRAMES_PER_SECOND))
      G.TheGameLogic!.setHulkMaxLifetimeOverride(frames)
    }
  }
  doNamedFaceNamed(unitName: string, faceUnitName: string): void {
    const obj = G.TheScriptEngine!.getUnitNamed(unitName)
    if (obj) {
      const faceObj = G.TheScriptEngine!.getUnitNamed(faceUnitName)
      if (faceObj) {
        const ai = obj.getAI()
        if (ai) {
          ai.clearWaypointQueue()
          obj.leaveGroup()
          ai.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_NORMAL)
          ai.aiFaceObject(faceObj, CommandSourceType.CMD_FROM_SCRIPT)
        }
      }
    }
  }
  doNamedFaceWaypoint(unitName: string, faceWaypointName: string): void {
    const obj = G.TheScriptEngine!.getUnitNamed(unitName)
    if (obj) {
      const way = G.TheTerrainLogic!.getWaypointByName(faceWaypointName)
      if (way) {
        const ai = obj.getAI()
        if (ai) {
          ai.clearWaypointQueue()
          obj.leaveGroup()
          ai.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_NORMAL)
          ai.aiFacePosition(way.getLocation(), CommandSourceType.CMD_FROM_SCRIPT)
        }
      }
    }
  }
  doTeamFaceNamed(teamName: string, faceUnitName: string): void {
    const team = G.TheScriptEngine!.getTeamNamed(teamName)
    if (team) {
      const faceObj = G.TheScriptEngine!.getUnitNamed(faceUnitName)
      if (faceObj) {
        for (const iter = team.iterate_TeamMemberList(); !iter.done(); iter.advance()) {
          const obj = iter.cur()
          if (obj) {
            const ai = obj.getAI()
            if (ai) {
              ai.clearWaypointQueue()
              obj.leaveGroup()
              ai.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_NORMAL)
              ai.aiFaceObject(faceObj, CommandSourceType.CMD_FROM_SCRIPT)
            }
          }
        }
      }
    }
  }
  doTeamFaceWaypoint(teamName: string, faceWaypointName: string): void {
    const team = G.TheScriptEngine!.getTeamNamed(teamName)
    if (team) {
      const way = G.TheTerrainLogic!.getWaypointByName(faceWaypointName)
      if (way) {
        for (const iter = team.iterate_TeamMemberList(); !iter.done(); iter.advance()) {
          const obj = iter.cur()
          if (obj) {
            const ai = obj.getAI()
            if (ai) {
              ai.clearWaypointQueue()
              obj.leaveGroup()
              ai.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_NORMAL)
              ai.aiFacePosition(way.getLocation(), CommandSourceType.CMD_FROM_SCRIPT)
            }
          }
        }
      }
    }
  }
  doRemoveCommandBarButton(commandBarButton: string, objectType: string): void {
    const templ = G.TheThingFactory!.findTemplate(objectType)
    if (!templ) return
    const cs = G.TheControlBar!.findCommandSet(templ.friend_getCommandSetString())
    if (!cs) return

    let slotNum = -1
    for (let i = 0; i < MAX_COMMANDS_PER_SET; ++i) {
      if (cs.getCommandButton(i) && cs.getCommandButton(i)!.getName() === commandBarButton) {
        slotNum = i
        break
      }
    }

    if (slotNum >= 0) G.TheGameLogic!.setControlBarOverride(templ.friend_getCommandSetString(), slotNum, null)
  }
  doAddCommandBarButton(commandBarButton: string, objectType: string, slotNum: number): void {
    const templ = G.TheThingFactory!.findTemplate(objectType)
    if (!templ) return

    const commandButton = G.TheControlBar!.findCommandButton(commandBarButton)
    // not here. use doRemoveCommandBarButton to remove one.
    if (commandButton === null) return

    // decrement it, so we can present it as 1-12 for the designers.
    --slotNum

    if (slotNum < 0 || slotNum >= MAX_COMMANDS_PER_SET) return

    G.TheGameLogic!.setControlBarOverride(templ.friend_getCommandSetString(), slotNum, commandButton)
  }
  doAffectSkillPointsModifier(playerName: string, newModifier: number): void {
    const playerDst = G.TheScriptEngine!.getPlayerFromAsciiString(playerName)
    if (!playerDst) return

    playerDst.setSkillPointsModifier(newModifier)
  }
  doResizeViewGuardband(gbx: number, gby: number): void {
    const newGuardBand = new Coord2D(gbx, gby)
    G.TheTacticalView!.setGuardBandBias(newGuardBand)
  }
  deleteAllUnmanned(): void {
    let obj = G.TheGameLogic!.getFirstObject()
    while (obj) {
      if (obj.isDisabledByType(DisabledType.DISABLED_UNMANNED)) G.TheGameLogic!.destroyObject(obj)
      obj = obj.getNextObject()
    }
  }
  doNamedSetTrainHeld(locoName: string, set: boolean): void {
    const obj = G.TheScriptEngine!.getUnitNamed(locoName)
    if (obj) {
      const rBehavior = obj.findUpdateModule(key_RailroadBehavior.key()) as RailroadBehavior | null
      if (rBehavior) rBehavior.setHeld(set)
    }
  }
  doEnableObjectSound(objectName: string, enable: boolean): void {
    const object = G.TheScriptEngine!.getUnitNamed(objectName)
    if (!object) return

    const drawable = object.getDrawable()
    if (!drawable) return

    drawable.enableAmbientSoundFromScript(enable)
  }
}

function findCave(obj: Object): CaveInterface | null {
  for (const i of obj.getBehaviorModules()) {
    const c = i.getCaveInterface()
    if (c !== null) return c
  }
  return null
}

const key_SupplyWarehouseDockUpdate = new StaticNameKey('SupplyWarehouseDockUpdate')
const key_RailroadBehavior = new StaticNameKey('RailroadBehavior')
