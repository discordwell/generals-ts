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

// Translated to TypeScript and changed: ScriptEngine.cpp and ScriptEngine.h.

import {
  ActionTemplate, AudioEventRTS, COMBAT_ZONE, Condition, ConditionTemplate, Condition_ConditionType, ConvertDurationFromMsecsToFrames, Coord2D, Coord3D, Cos, ENEMY_INNER_PERIMETER,
  ENEMY_OUTER_PERIMETER, type FieldParse, G, GameDifficulty, GameLogicRandomValue, GameMessage_Type, INI, INNER_PERIMETER, KindOfType, LOCAL_PLAYER, LOGICFRAMES_PER_SECOND, Large,
  MAX_PLAYER_COUNT, MAX_SCRIPT_NAMES, MOST_SKIRMISH_SIDES, MSEC_PER_LOGICFRAME_REAL, MY_INNER_PERIMETER, MY_OUTER_PERIMETER, NAMEKEY, OUTER_PERIMETER, Object, ObjectID, ObjectTypes, PI, Parameter_EQUAL,
  Parameter_GREATER, Parameter_GREATER_EQUAL, Parameter_LESS_EQUAL, Parameter_LESS_THAN, Parameter_NOT_EQUAL, Parameter_ParameterType, Player, PlayerType, PolygonTrigger,
  REAL_TO_INT, REAL_TO_INT_CEIL, REAL_TO_UNSIGNEDINT, RTS, ScienceType, Script, ScriptAction, ScriptAction_ScriptActionType,
  ScriptEngine_TFade, ScriptGroup, ScriptList, SequentialScript_START_INSTRUCTION, Sin, Snapshot, SubsystemInterface,
  type ScriptedParty, partyOfMission, together, TEAM_ID_INVALID, TEAM_THE_PLAYER, THE_PLAYER, THIS_OBJECT, THIS_PLAYER, THIS_PLAYER_ENEMY, THIS_TEAM, Team, TeamPrototype, Template, ThingTemplate, Xfer, XferMode, XferType,
  ref, isNetworkGame, refTo, theTypeTable, doScriptsWait, lengthForScript,
} from './all.ts'

const MAX_SPIN_COUNT = 20
const FRAMES_TO_FADE_IN_AT_START = 33
const NONE_STRING = '<none>'
const FRAMES_TO_SHOW_WIN_LOSE_MESSAGE = 120

const fround = Math.fround
const ATTACK_PRIORITY_DEFAULT = 1

export class BreezeInfo {
  m_direction: number = 0
  m_directionVec: Coord2D = new Coord2D()
  m_intensity: number = 0
  m_lean: number = 0
  m_randomness: number = 0
  m_breezePeriod: number = 0
  m_breezeVersion: number = 0
}

export class NamedReveal {
  m_revealName: string = ''
  m_waypointName: string = ''
  m_radiusToReveal: number = 0
  m_playerName: string = ''
}

export class TScriptListReadInfo {
  numLists: number = 0
  readLists: (ScriptList | null)[] = Array.from({ length: MOST_SKIRMISH_SIDES }, () => null)
}

export class TCounter {
  value: number = 0
  name: string = ''
  isCountdownTimer: boolean = false
}

export class TFlag {
  value: boolean = false
  name: string = ''
}

export class AttackPriorityInfo extends Snapshot {
  m_name: string = ''
  m_defaultPriority: number = ATTACK_PRIORITY_DEFAULT
  m_priorityMap: Map<ThingTemplate, number> | null = null
  override destroy(): void {
    this.m_priorityMap = null
    super.destroy()
  }
  /** set a priority for a thing template. */
  setPriority(tThing: ThingTemplate | null, priority: number): void {
    if (tThing === null) return
    if (this.m_priorityMap === null) {
      this.m_priorityMap = new Map()
    }
    tThing = tThing.getFinalOverride() as ThingTemplate
    this.m_priorityMap.set(tThing, priority)
  }
  getPriority(tThing: ThingTemplate | null): number {
    let priority = this.m_defaultPriority
    if (tThing === null) return priority
    tThing = tThing.getFinalOverride() as ThingTemplate
    if (this.m_priorityMap && this.m_priorityMap.size !== 0) {
      const it = this.m_priorityMap.get(tThing)
      if (it !== undefined) {
        priority = it
      }
    }
    return priority
  }
  getName(): string { return this.m_name }
  friend_setName(n: string): void { this.m_name = n }
  friend_setDefaultPriority(n: number): void { this.m_defaultPriority = n }
  /** Reset to default state */
  reset(): void {
    // clear name just to be clean
    this.m_name = ''

    // go back to default priority
    this.m_defaultPriority = ATTACK_PRIORITY_DEFAULT

    // delete the priority map if present
    this.m_priorityMap = null
  }
  override crc(xfer: Xfer): void {}
  /**
   * Version Info:
   * 1: Initial version
   */
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // name
    xfer.xferAsciiString(refTo(this, 'm_name'))

    xfer.xferInt(refTo(this, 'm_defaultPriority'))

    const priorityMapCount = ref(this.m_priorityMap ? this.m_priorityMap.size & 0xffff : 0)
    xfer.xferUnsignedShort(priorityMapCount)

    // priority map
    const thingTemplateName = ref('')
    let thingTemplate: ThingTemplate | null
    const priority = ref(0)
    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      if (this.m_priorityMap) {
        // The C++ walks the map by the addresses of the templates. Here and in the reference it is by their names, and by the numbers where a map has changed a template: docs/order.md.
        const byName = Array.from(this.m_priorityMap, ([thing, value]) => ({ name: thing.getName(), value }))
        byName.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : a.value - b.value))
        for (const it of byName) {
          // write thing template name
          thingTemplateName.value = it.name
          xfer.xferAsciiString(thingTemplateName)

          // write priority
          priority.value = it.value
          xfer.xferInt(priority)
        }
      }
    } else {
      // read all entries
      for (let i = 0; i < priorityMapCount.value; ++i) {
        // read thing template name, and get template
        xfer.xferAsciiString(thingTemplateName)
        thingTemplate = G.TheThingFactory!.findTemplate(thingTemplateName.value)
        if (thingTemplate === null) {
          throw new Error('SC_INVALID_DATA')
        }

        // read priority
        xfer.xferInt(priority)

        // set priority (this will allocate the map on the first call as well)
        this.setPriority(thingTemplate, priority.value)
      }
    }
  }
  override loadPostProcess(): void {}
}

export class SequentialScript extends Snapshot {
  m_teamToExecOn: Team | null = null
  m_objectID: ObjectID = ObjectID.INVALID_ID
  m_scriptToExecuteSequentially: Script | null = null
  m_currentInstruction: number = SequentialScript_START_INSTRUCTION
  m_timesToLoop: number = 0
  m_framesToWait: number = -1
  m_dontAdvanceInstruction: boolean = false
  m_nextScriptInSequence: SequentialScript | null = null
  override crc(xfer: Xfer): void {}
  /**
   * Version Info:
   * 1: Initial version
   */
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // team
    const teamID = ref(this.m_teamToExecOn ? this.m_teamToExecOn.getID() : TEAM_ID_INVALID)
    xfer.xferUser_Ref(teamID, XferType.UnsignedInt)
    if (xfer.getXferMode() === XferMode.XFER_LOAD) {
      // tie up pointer
      this.m_teamToExecOn = G.TheTeamFactory!.findTeamByID(teamID.value)

      // sanity
      if (teamID.value !== TEAM_ID_INVALID && this.m_teamToExecOn === null) {
        throw new Error('SC_INVALID_DATA')
      }
    }

    // object id
    xfer.xferObjectID(refTo(this, 'm_objectID'))

    // saving
    const scriptName = ref('')
    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      // write script name
      scriptName.value = this.m_scriptToExecuteSequentially!.getName()
      xfer.xferAsciiString(scriptName)
    } else {
      // read script name
      xfer.xferAsciiString(scriptName)

      // find script
      this.m_scriptToExecuteSequentially = G.TheScriptEngine!.findScriptByName(scriptName.value)
    }

    // current instruction
    xfer.xferInt(refTo(this, 'm_currentInstruction'))

    // times to loop
    xfer.xferInt(refTo(this, 'm_timesToLoop'))

    // frames to wait
    xfer.xferInt(refTo(this, 'm_framesToWait'))

    // dont advance instruction
    xfer.xferBool(refTo(this, 'm_dontAdvanceInstruction'))
  }
  override loadPostProcess(): void {}
}

/** m_internalName and m_parameters of each template. What WorldBuilder shows of them is left out. */
type Templates<Item extends string> = { readonly [item in Item]?: readonly (keyof typeof Parameter_ParameterType)[] }

// Written by a script from ScriptEngine::init. The first parameter of CAMERA_BW_MODE_END and of CAMERA_MOTION_BLUR_FOLLOW is not set in the C++, and so 0, INT.
// TEAM_ALL_USE_COMMANDBUTTON_ON_NAMED sets three and counts two. What has no template cannot stand in a map: seven conditions.
const actionTemplates: Templates<keyof typeof ScriptAction_ScriptActionType> = {
  DEBUG_MESSAGE_BOX: ['TEXT_STRING'],
  DEBUG_STRING: ['TEXT_STRING'],
  DEBUG_CRASH_BOX: ['TEXT_STRING'],
  SET_FLAG: ['FLAG', 'BOOLEAN'],
  SET_COUNTER: ['COUNTER', 'INT'],
  SET_TREE_SWAY: ['ANGLE', 'ANGLE', 'ANGLE', 'INT', 'REAL'],
  SET_INFANTRY_LIGHTING_OVERRIDE: ['REAL'],
  RESET_INFANTRY_LIGHTING_OVERRIDE: [],
  QUICKVICTORY: [],
  VICTORY: [],
  DEFEAT: [],
  NO_OP: [],
  SET_TIMER: ['COUNTER', 'INT'],
  SET_RANDOM_TIMER: ['COUNTER', 'INT', 'INT'],
  STOP_TIMER: ['COUNTER'],
  RESTART_TIMER: ['COUNTER'],
  PLAY_SOUND_EFFECT: ['SOUND'],
  ENABLE_SCRIPT: ['SCRIPT'],
  DISABLE_SCRIPT: ['SCRIPT'],
  CALL_SUBROUTINE: ['SCRIPT_SUBROUTINE'],
  PLAY_SOUND_EFFECT_AT: ['SOUND', 'WAYPOINT'],
  DAMAGE_MEMBERS_OF_TEAM: ['TEAM', 'REAL'],
  MOVE_TEAM_TO: ['TEAM', 'WAYPOINT'],
  TEAM_FOLLOW_WAYPOINTS: ['TEAM', 'WAYPOINT_PATH', 'BOOLEAN'],
  TEAM_FOLLOW_WAYPOINTS_EXACT: ['TEAM', 'WAYPOINT_PATH', 'BOOLEAN'],
  TEAM_WANDER_IN_PLACE: ['TEAM'],
  TEAM_INCREASE_PRIORITY: ['TEAM'],
  TEAM_DECREASE_PRIORITY: ['TEAM'],
  TEAM_WANDER: ['TEAM', 'WAYPOINT_PATH'],
  TEAM_PANIC: ['TEAM', 'WAYPOINT_PATH'],
  MOVE_NAMED_UNIT_TO: ['UNIT', 'WAYPOINT'],
  TEAM_SET_STATE: ['TEAM', 'TEAM_STATE'],
  CREATE_REINFORCEMENT_TEAM: ['TEAM', 'WAYPOINT'],
  SKIRMISH_BUILD_BUILDING: ['OBJECT_TYPE'],
  AI_PLAYER_BUILD_SUPPLY_CENTER: ['SIDE', 'OBJECT_TYPE', 'INT'],
  AI_PLAYER_BUILD_TYPE_NEAREST_TEAM: ['SIDE', 'OBJECT_TYPE', 'TEAM'],
  TEAM_GUARD_SUPPLY_CENTER: ['TEAM', 'INT'],
  AI_PLAYER_BUILD_UPGRADE: ['SIDE', 'UPGRADE'],
  SKIRMISH_FOLLOW_APPROACH_PATH: ['TEAM', 'SKIRMISH_WAYPOINT_PATH', 'BOOLEAN'],
  SKIRMISH_MOVE_TO_APPROACH_PATH: ['TEAM', 'SKIRMISH_WAYPOINT_PATH'],
  SKIRMISH_BUILD_BASE_DEFENSE_FRONT: [],
  SKIRMISH_BUILD_BASE_DEFENSE_FLANK: [],
  SKIRMISH_BUILD_STRUCTURE_FRONT: ['OBJECT_TYPE'],
  SKIRMISH_BUILD_STRUCTURE_FLANK: ['OBJECT_TYPE'],
  RECRUIT_TEAM: ['TEAM', 'REAL'],
  MOVE_CAMERA_TO: ['WAYPOINT', 'REAL', 'REAL', 'REAL', 'REAL'],
  ZOOM_CAMERA: ['REAL', 'REAL', 'REAL', 'REAL'],
  CAMERA_FADE_ADD: ['REAL', 'REAL', 'INT', 'INT', 'INT'],
  CAMERA_FADE_SUBTRACT: ['REAL', 'REAL', 'INT', 'INT', 'INT'],
  CAMERA_FADE_MULTIPLY: ['REAL', 'REAL', 'INT', 'INT', 'INT'],
  CAMERA_FADE_SATURATE: ['REAL', 'REAL', 'INT', 'INT', 'INT'],
  PITCH_CAMERA: ['REAL', 'REAL', 'REAL', 'REAL'],
  CAMERA_FOLLOW_NAMED: ['UNIT', 'BOOLEAN'],
  CAMERA_STOP_FOLLOW: [],
  SETUP_CAMERA: ['WAYPOINT', 'REAL', 'REAL', 'WAYPOINT'],
  INCREMENT_COUNTER: ['INT', 'COUNTER'],
  DECREMENT_COUNTER: ['INT', 'COUNTER'],
  MOVE_CAMERA_ALONG_WAYPOINT_PATH: ['WAYPOINT', 'REAL', 'REAL', 'REAL', 'REAL'],
  ROTATE_CAMERA: ['REAL', 'REAL', 'REAL', 'REAL'],
  RESET_CAMERA: ['WAYPOINT', 'REAL', 'REAL', 'REAL'],
  MOVE_CAMERA_TO_SELECTION: [],
  SET_MILLISECOND_TIMER: ['COUNTER', 'REAL'],
  SET_RANDOM_MSEC_TIMER: ['COUNTER', 'REAL', 'REAL'],
  ADD_TO_MSEC_TIMER: ['REAL', 'COUNTER'],
  SUB_FROM_MSEC_TIMER: ['REAL', 'COUNTER'],
  CAMERA_MOD_FREEZE_TIME: [],
  CAMERA_MOD_FREEZE_ANGLE: [],
  SUSPEND_BACKGROUND_SOUNDS: [],
  RESUME_BACKGROUND_SOUNDS: [],
  CAMERA_MOD_SET_FINAL_ZOOM: ['REAL', 'PERCENT', 'PERCENT'],
  CAMERA_MOD_SET_FINAL_PITCH: ['REAL', 'PERCENT', 'PERCENT'],
  SET_VISUAL_SPEED_MULTIPLIER: ['INT'],
  CAMERA_MOD_SET_FINAL_SPEED_MULTIPLIER: ['INT'],
  CAMERA_MOD_SET_ROLLING_AVERAGE: ['INT'],
  CAMERA_MOD_FINAL_LOOK_TOWARD: ['WAYPOINT'],
  CAMERA_MOD_LOOK_TOWARD: ['WAYPOINT'],
  CREATE_OBJECT: ['OBJECT_TYPE', 'TEAM', 'COORD3D', 'ANGLE'],
  TEAM_ATTACK_TEAM: ['TEAM', 'TEAM'],
  NAMED_ATTACK_NAMED: ['UNIT', 'UNIT'],
  CREATE_NAMED_ON_TEAM_AT_WAYPOINT: ['UNIT', 'OBJECT_TYPE', 'TEAM', 'WAYPOINT'],
  CREATE_UNNAMED_ON_TEAM_AT_WAYPOINT: ['OBJECT_TYPE', 'TEAM', 'WAYPOINT'],
  NAMED_APPLY_ATTACK_PRIORITY_SET: ['UNIT', 'ATTACK_PRIORITY_SET'],
  TEAM_APPLY_ATTACK_PRIORITY_SET: ['TEAM', 'ATTACK_PRIORITY_SET'],
  SET_ATTACK_PRIORITY_THING: ['ATTACK_PRIORITY_SET', 'OBJECT_TYPE', 'INT'],
  SET_ATTACK_PRIORITY_KIND_OF: ['ATTACK_PRIORITY_SET', 'KIND_OF_PARAM', 'INT'],
  SET_DEFAULT_ATTACK_PRIORITY: ['ATTACK_PRIORITY_SET', 'INT'],
  PLAYER_ADD_SKILLPOINTS: ['SIDE', 'INT'],
  PLAYER_ADD_RANKLEVEL: ['SIDE', 'INT'],
  PLAYER_SET_RANKLEVEL: ['SIDE', 'INT'],
  PLAYER_SET_RANKLEVELLIMIT: ['INT'],
  PLAYER_GRANT_SCIENCE: ['SIDE', 'SCIENCE'],
  PLAYER_RECEIVE_UPGRADE: ['SIDE', 'UPGRADE'], // Ours, for the events of packs. In the original a unit's would have this number, and no map can have it, since it has no template there.
  PLAYER_PURCHASE_SCIENCE: ['SIDE', 'SCIENCE'],
  PLAYER_SCIENCE_AVAILABILITY: ['SIDE', 'SCIENCE', 'SCIENCE_AVAILABILITY'],
  SET_BASE_CONSTRUCTION_SPEED: ['SIDE', 'INT'],
  NAMED_SET_ATTITUDE: ['UNIT', 'AI_MOOD'],
  TEAM_SET_ATTITUDE: ['TEAM', 'AI_MOOD'],
  NAMED_SET_REPULSOR: ['UNIT', 'BOOLEAN'],
  TEAM_SET_REPULSOR: ['TEAM', 'BOOLEAN'],
  NAMED_ATTACK_AREA: ['UNIT', 'TRIGGER_AREA'],
  NAMED_ATTACK_TEAM: ['UNIT', 'TEAM'],
  TEAM_ATTACK_AREA: ['TEAM', 'TRIGGER_AREA'],
  TEAM_ATTACK_NAMED: ['TEAM', 'UNIT'],
  TEAM_LOAD_TRANSPORTS: ['TEAM'],
  NAMED_ENTER_NAMED: ['UNIT', 'UNIT'],
  TEAM_ENTER_NAMED: ['TEAM', 'UNIT'],
  NAMED_EXIT_ALL: ['UNIT'],
  TEAM_EXIT_ALL: ['TEAM'],
  NAMED_FOLLOW_WAYPOINTS: ['UNIT', 'WAYPOINT_PATH'],
  NAMED_FOLLOW_WAYPOINTS_EXACT: ['UNIT', 'WAYPOINT_PATH'],
  NAMED_GUARD: ['UNIT'],
  TEAM_GUARD: ['TEAM'],
  TEAM_GUARD_POSITION: ['TEAM', 'WAYPOINT'],
  TEAM_GUARD_OBJECT: ['TEAM', 'UNIT'],
  TEAM_GUARD_AREA: ['TEAM', 'TRIGGER_AREA'],
  NAMED_HUNT: ['UNIT'],
  TEAM_HUNT_WITH_COMMAND_BUTTON: ['TEAM', 'COMMANDBUTTON_ALL_ABILITIES'],
  TEAM_HUNT: ['TEAM'],
  PLAYER_HUNT: ['SIDE'],
  PLAYER_SELL_EVERYTHING: ['SIDE'],
  PLAYER_DISABLE_BASE_CONSTRUCTION: ['SIDE'],
  PLAYER_DISABLE_FACTORIES: ['SIDE', 'OBJECT_TYPE'],
  PLAYER_DISABLE_UNIT_CONSTRUCTION: ['SIDE'],
  PLAYER_ENABLE_BASE_CONSTRUCTION: ['SIDE'],
  PLAYER_ENABLE_FACTORIES: ['SIDE', 'OBJECT_TYPE'],
  PLAYER_ENABLE_UNIT_CONSTRUCTION: ['SIDE'],
  CAMERA_MOVE_HOME: [],
  OVERSIZE_TERRAIN: ['INT'],
  BUILD_TEAM: ['TEAM'],
  NAMED_DAMAGE: ['UNIT', 'INT'],
  NAMED_DELETE: ['UNIT'],
  TEAM_DELETE: ['TEAM'],
  TEAM_DELETE_LIVING: ['TEAM'],
  NAMED_KILL: ['UNIT'],
  TEAM_KILL: ['TEAM'],
  PLAYER_KILL: ['SIDE'],
  DISPLAY_TEXT: ['LOCALIZED_TEXT'],
  DISPLAY_CINEMATIC_TEXT: ['LOCALIZED_TEXT', 'FONT_NAME', 'INT'],
  CAMEO_FLASH: ['COMMAND_BUTTON', 'INT'],
  NAMED_FLASH: ['UNIT', 'INT'],
  TEAM_FLASH: ['TEAM', 'INT'],
  NAMED_CUSTOM_COLOR: ['UNIT', 'COLOR'],
  NAMED_FLASH_WHITE: ['UNIT', 'INT'],
  TEAM_FLASH_WHITE: ['TEAM', 'INT'],
  INGAME_POPUP_MESSAGE: ['LOCALIZED_TEXT', 'INT', 'INT', 'INT', 'BOOLEAN'],
  MOVIE_PLAY_FULLSCREEN: ['MOVIE'],
  MOVIE_PLAY_RADAR: ['MOVIE'],
  SOUND_PLAY_NAMED: ['TEXT_STRING', 'UNIT'],
  SPEECH_PLAY: ['DIALOG', 'BOOLEAN'],
  PLAYER_TRANSFER_OWNERSHIP_PLAYER: ['SIDE', 'SIDE'],
  NAMED_TRANSFER_OWNERSHIP_PLAYER: ['UNIT', 'SIDE'],
  PLAYER_EXCLUDE_FROM_SCORE_SCREEN: ['SIDE'],
  ENABLE_SCORING: [],
  DISABLE_SCORING: [],
  PLAYER_RELATES_PLAYER: ['SIDE', 'SIDE', 'RELATION'],
  RADAR_CREATE_EVENT: ['COORD3D', 'RADAR_EVENT_TYPE'],
  OBJECT_CREATE_RADAR_EVENT: ['UNIT', 'RADAR_EVENT_TYPE'],
  TEAM_CREATE_RADAR_EVENT: ['TEAM', 'RADAR_EVENT_TYPE'],
  RADAR_DISABLE: [],
  RADAR_ENABLE: [],
  NAMED_SET_STEALTH_ENABLED: ['UNIT', 'BOOLEAN'],
  TEAM_SET_STEALTH_ENABLED: ['TEAM', 'BOOLEAN'],
  NAMED_SET_UNMANNED_STATUS: ['UNIT'],
  TEAM_SET_UNMANNED_STATUS: ['TEAM'],
  NAMED_SET_BOOBYTRAPPED: ['OBJECT_TYPE', 'UNIT'],
  TEAM_SET_BOOBYTRAPPED: ['OBJECT_TYPE', 'TEAM'],
  MAP_REVEAL_AT_WAYPOINT: ['WAYPOINT', 'REAL', 'SIDE'],
  MAP_SHROUD_AT_WAYPOINT: ['WAYPOINT', 'REAL', 'SIDE'],
  MAP_REVEAL_ALL: ['SIDE'],
  MAP_REVEAL_ALL_PERM: ['SIDE'],
  MAP_REVEAL_ALL_UNDO_PERM: ['SIDE'],
  MAP_SHROUD_ALL: ['SIDE'],
  DISABLE_BORDER_SHROUD: [],
  ENABLE_BORDER_SHROUD: [],
  TEAM_GARRISON_SPECIFIC_BUILDING: ['TEAM', 'UNIT'],
  EXIT_SPECIFIC_BUILDING: ['UNIT'],
  TEAM_GARRISON_NEAREST_BUILDING: ['TEAM'],
  TEAM_EXIT_ALL_BUILDINGS: ['TEAM'],
  NAMED_GARRISON_SPECIFIC_BUILDING: ['UNIT', 'UNIT'],
  NAMED_GARRISON_NEAREST_BUILDING: ['UNIT'],
  NAMED_EXIT_BUILDING: ['UNIT'],
  PLAYER_GARRISON_ALL_BUILDINGS: ['SIDE'],
  PLAYER_EXIT_ALL_BUILDINGS: ['SIDE'],
  TEAM_AVAILABLE_FOR_RECRUITMENT: ['TEAM', 'BOOLEAN'],
  TEAM_COLLECT_NEARBY_FOR_TEAM: ['TEAM'],
  TEAM_MERGE_INTO_TEAM: ['TEAM', 'TEAM'],
  IDLE_ALL_UNITS: [],
  RESUME_SUPPLY_TRUCKING: [],
  DISABLE_INPUT: [],
  ENABLE_INPUT: [],
  SOUND_AMBIENT_PAUSE: [],
  SOUND_AMBIENT_RESUME: [],
  MUSIC_SET_TRACK: ['MUSIC', 'BOOLEAN', 'BOOLEAN'],
  CAMERA_LETTERBOX_BEGIN: [],
  CAMERA_LETTERBOX_END: [],
  CAMERA_BW_MODE_BEGIN: ['INT'],
  CAMERA_BW_MODE_END: ['INT'],
  CAMERA_MOTION_BLUR: ['BOOLEAN', 'BOOLEAN'],
  CAMERA_MOTION_BLUR_JUMP: ['WAYPOINT', 'BOOLEAN'],
  CAMERA_MOTION_BLUR_FOLLOW: ['INT'],
  CAMERA_MOTION_BLUR_END_FOLLOW: [],
  DRAW_SKYBOX_BEGIN: [],
  DRAW_SKYBOX_END: [],
  FREEZE_TIME: [],
  UNFREEZE_TIME: [],
  SHOW_MILITARY_CAPTION: ['TEXT_STRING', 'INT'],
  CAMERA_SET_AUDIBLE_DISTANCE: ['REAL'],
  NAMED_SET_HELD: ['UNIT', 'BOOLEAN'],
  NAMED_SET_STOPPING_DISTANCE: ['UNIT', 'REAL'],
  SET_STOPPING_DISTANCE: ['TEAM', 'REAL'],
  SET_FPS_LIMIT: ['INT'],
  DISABLE_SPECIAL_POWER_DISPLAY: [],
  ENABLE_SPECIAL_POWER_DISPLAY: [],
  NAMED_HIDE_SPECIAL_POWER_DISPLAY: ['UNIT'],
  NAMED_SHOW_SPECIAL_POWER_DISPLAY: ['UNIT'],
  MUSIC_SET_VOLUME: ['REAL'],
  TEAM_TRANSFER_TO_PLAYER: ['TEAM', 'SIDE'],
  PLAYER_SET_MONEY: ['SIDE', 'INT'],
  PLAYER_GIVE_MONEY: ['SIDE', 'INT'],
  DISPLAY_COUNTER: ['COUNTER', 'LOCALIZED_TEXT'],
  HIDE_COUNTER: ['COUNTER'],
  DISPLAY_COUNTDOWN_TIMER: ['COUNTER', 'LOCALIZED_TEXT'],
  HIDE_COUNTDOWN_TIMER: ['COUNTER'],
  DISABLE_COUNTDOWN_TIMER_DISPLAY: [],
  ENABLE_COUNTDOWN_TIMER_DISPLAY: [],
  NAMED_STOP_SPECIAL_POWER_COUNTDOWN: ['UNIT', 'SPECIAL_POWER'],
  NAMED_START_SPECIAL_POWER_COUNTDOWN: ['UNIT', 'SPECIAL_POWER'],
  NAMED_SET_SPECIAL_POWER_COUNTDOWN: ['UNIT', 'SPECIAL_POWER', 'INT'],
  NAMED_ADD_SPECIAL_POWER_COUNTDOWN: ['UNIT', 'SPECIAL_POWER', 'INT'],
  SKIRMISH_FIRE_SPECIAL_POWER_AT_MOST_COST: ['SIDE', 'SPECIAL_POWER'],
  PLAYER_REPAIR_NAMED_STRUCTURE: ['SIDE', 'UNIT'],
  NAMED_FIRE_SPECIAL_POWER_AT_WAYPOINT: ['UNIT', 'SPECIAL_POWER', 'WAYPOINT'],
  NAMED_FIRE_SPECIAL_POWER_AT_NAMED: ['UNIT', 'SPECIAL_POWER', 'UNIT'],
  REFRESH_RADAR: [],
  NAMED_STOP: ['UNIT'],
  TEAM_STOP: ['TEAM'],
  TEAM_STOP_AND_DISBAND: ['TEAM'],
  TEAM_SET_OVERRIDE_RELATION_TO_TEAM: ['TEAM', 'TEAM', 'RELATION'],
  TEAM_REMOVE_OVERRIDE_RELATION_TO_TEAM: ['TEAM', 'TEAM'],
  TEAM_REMOVE_ALL_OVERRIDE_RELATIONS: ['TEAM'],
  CAMERA_TETHER_NAMED: ['UNIT', 'BOOLEAN', 'REAL'],
  CAMERA_STOP_TETHER_NAMED: [],
  CAMERA_SET_DEFAULT: ['REAL', 'REAL', 'REAL'],
  CAMERA_LOOK_TOWARD_OBJECT: ['UNIT', 'REAL', 'REAL', 'REAL', 'REAL'],
  CAMERA_LOOK_TOWARD_WAYPOINT: ['WAYPOINT', 'REAL', 'REAL', 'REAL', 'BOOLEAN'],
  UNIT_DESTROY_ALL_CONTAINED: ['UNIT'],
  NAMED_FIRE_WEAPON_FOLLOWING_WAYPOINT_PATH: ['UNIT', 'WAYPOINT_PATH'],
  TEAM_SET_OVERRIDE_RELATION_TO_PLAYER: ['TEAM', 'SIDE', 'RELATION'],
  TEAM_REMOVE_OVERRIDE_RELATION_TO_PLAYER: ['TEAM', 'SIDE'],
  PLAYER_SET_OVERRIDE_RELATION_TO_TEAM: ['SIDE', 'TEAM', 'RELATION'],
  PLAYER_REMOVE_OVERRIDE_RELATION_TO_TEAM: ['SIDE', 'TEAM'],
  UNIT_EXECUTE_SEQUENTIAL_SCRIPT: ['UNIT', 'SCRIPT'],
  UNIT_EXECUTE_SEQUENTIAL_SCRIPT_LOOPING: ['UNIT', 'SCRIPT', 'INT'],
  TEAM_EXECUTE_SEQUENTIAL_SCRIPT: ['TEAM', 'SCRIPT'],
  TEAM_EXECUTE_SEQUENTIAL_SCRIPT_LOOPING: ['TEAM', 'SCRIPT', 'INT'],
  UNIT_STOP_SEQUENTIAL_SCRIPT: ['UNIT'],
  TEAM_STOP_SEQUENTIAL_SCRIPT: ['TEAM'],
  UNIT_GUARD_FOR_FRAMECOUNT: ['UNIT', 'INT'],
  UNIT_IDLE_FOR_FRAMECOUNT: ['UNIT', 'INT'],
  TEAM_GUARD_FOR_FRAMECOUNT: ['TEAM', 'INT'],
  TEAM_IDLE_FOR_FRAMECOUNT: ['TEAM', 'INT'],
  WATER_CHANGE_HEIGHT: ['TRIGGER_AREA', 'REAL'],
  WATER_CHANGE_HEIGHT_OVER_TIME: ['TRIGGER_AREA', 'REAL', 'REAL', 'REAL'],
  NAMED_USE_COMMANDBUTTON_ABILITY: ['UNIT', 'COMMANDBUTTON_ABILITY'],
  NAMED_USE_COMMANDBUTTON_ABILITY_ON_NAMED: ['UNIT', 'COMMANDBUTTON_ABILITY', 'UNIT'],
  NAMED_USE_COMMANDBUTTON_ABILITY_AT_WAYPOINT: ['UNIT', 'COMMANDBUTTON_ABILITY', 'WAYPOINT'],
  NAMED_USE_COMMANDBUTTON_ABILITY_USING_WAYPOINT_PATH: ['UNIT', 'COMMANDBUTTON_ABILITY', 'WAYPOINT_PATH'],
  TEAM_USE_COMMANDBUTTON_ABILITY: ['TEAM', 'COMMANDBUTTON_ALL_ABILITIES'],
  TEAM_USE_COMMANDBUTTON_ABILITY_ON_NAMED: ['TEAM', 'COMMANDBUTTON_ALL_ABILITIES', 'UNIT'],
  TEAM_USE_COMMANDBUTTON_ABILITY_AT_WAYPOINT: ['TEAM', 'COMMANDBUTTON_ALL_ABILITIES', 'WAYPOINT'],
  MAP_SWITCH_BORDER: ['BOUNDARY'],
  OBJECT_FORCE_SELECT: ['TEAM', 'OBJECT_TYPE', 'BOOLEAN', 'DIALOG'],
  RADAR_FORCE_ENABLE: [],
  RADAR_REVERT_TO_NORMAL: [],
  SCREEN_SHAKE: ['SHAKE_INTENSITY'],
  TECHTREE_MODIFY_BUILDABILITY_OBJECT: ['OBJECT_TYPE', 'BUILDABLE'],
  SET_CAVE_INDEX: ['UNIT', 'INT'],
  WAREHOUSE_SET_VALUE: ['UNIT', 'INT'],
  SOUND_DISABLE_TYPE: ['SOUND'],
  SOUND_ENABLE_TYPE: ['SOUND'],
  SOUND_REMOVE_TYPE: ['SOUND'],
  SOUND_REMOVE_ALL_DISABLED: [],
  SOUND_ENABLE_ALL: [],
  AUDIO_OVERRIDE_VOLUME_TYPE: ['SOUND', 'REAL'],
  AUDIO_RESTORE_VOLUME_TYPE: ['SOUND'],
  AUDIO_RESTORE_VOLUME_ALL_TYPE: [],
  NAMED_SET_TOPPLE_DIRECTION: ['UNIT', 'COORD3D'],
  UNIT_MOVE_TOWARDS_NEAREST_OBJECT_TYPE: ['UNIT', 'OBJECT_TYPE', 'TRIGGER_AREA'],
  TEAM_MOVE_TOWARDS_NEAREST_OBJECT_TYPE: ['TEAM', 'OBJECT_TYPE', 'TRIGGER_AREA'],
  SKIRMISH_ATTACK_NEAREST_GROUP_WITH_VALUE: ['TEAM', 'COMPARISON', 'INT'],
  SKIRMISH_PERFORM_COMMANDBUTTON_ON_MOST_VALUABLE_OBJECT: ['TEAM', 'COMMANDBUTTON_ALL_ABILITIES', 'REAL', 'BOOLEAN'],
  SKIRMISH_WAIT_FOR_COMMANDBUTTON_AVAILABLE_ALL: ['SIDE', 'TEAM', 'COMMANDBUTTON_ALL_ABILITIES'],
  SKIRMISH_WAIT_FOR_COMMANDBUTTON_AVAILABLE_PARTIAL: ['SIDE', 'TEAM', 'COMMANDBUTTON_ALL_ABILITIES'],
  TEAM_SPIN_FOR_FRAMECOUNT: ['TEAM', 'INT'],
  CAMERA_ENABLE_SLAVE_MODE: ['TEXT_STRING', 'TEXT_STRING'],
  CAMERA_DISABLE_SLAVE_MODE: [],
  CAMERA_ADD_SHAKER_AT: ['WAYPOINT', 'REAL', 'REAL', 'REAL'],
  TEAM_ALL_USE_COMMANDBUTTON_ON_NAMED: ['TEAM', 'COMMANDBUTTON_ALL_ABILITIES'],
  TEAM_ALL_USE_COMMANDBUTTON_ON_NEAREST_ENEMY_UNIT: ['TEAM', 'COMMANDBUTTON_ALL_ABILITIES'],
  TEAM_ALL_USE_COMMANDBUTTON_ON_NEAREST_GARRISONED_BUILDING: ['TEAM', 'COMMANDBUTTON_ALL_ABILITIES'],
  TEAM_ALL_USE_COMMANDBUTTON_ON_NEAREST_KINDOF: ['TEAM', 'COMMANDBUTTON_ALL_ABILITIES', 'KIND_OF_PARAM'],
  TEAM_ALL_USE_COMMANDBUTTON_ON_NEAREST_ENEMY_BUILDING: ['TEAM', 'COMMANDBUTTON_ALL_ABILITIES'],
  TEAM_ALL_USE_COMMANDBUTTON_ON_NEAREST_ENEMY_BUILDING_CLASS: ['TEAM', 'COMMANDBUTTON_ALL_ABILITIES', 'KIND_OF_PARAM'],
  TEAM_ALL_USE_COMMANDBUTTON_ON_NEAREST_OBJECTTYPE: ['TEAM', 'COMMANDBUTTON_ALL_ABILITIES', 'OBJECT_TYPE'],
  TEAM_PARTIAL_USE_COMMANDBUTTON: ['REAL', 'TEAM', 'COMMANDBUTTON_ALL_ABILITIES'],
  TEAM_CAPTURE_NEAREST_UNOWNED_FACTION_UNIT: ['TEAM'],
  PLAYER_CREATE_TEAM_FROM_CAPTURED_UNITS: ['SIDE', 'TEAM'],
  TEAM_WAIT_FOR_NOT_CONTAINED_ALL: ['TEAM'],
  TEAM_WAIT_FOR_NOT_CONTAINED_PARTIAL: ['TEAM'],
  TEAM_SET_EMOTICON: ['TEAM', 'EMOTICON', 'REAL'],
  NAMED_SET_EMOTICON: ['UNIT', 'EMOTICON', 'REAL'],
  OBJECTLIST_ADDOBJECTTYPE: ['OBJECT_TYPE_LIST', 'OBJECT_TYPE'],
  OBJECTLIST_REMOVEOBJECTTYPE: ['OBJECT_TYPE_LIST', 'OBJECT_TYPE'],
  MAP_REVEAL_PERMANENTLY_AT_WAYPOINT: ['WAYPOINT', 'REAL', 'SIDE', 'REVEALNAME'],
  MAP_UNDO_REVEAL_PERMANENTLY_AT_WAYPOINT: ['REVEALNAME'],
  EVA_SET_ENABLED_DISABLED: ['BOOLEAN'],
  OPTIONS_SET_OCCLUSION_MODE: ['BOOLEAN'],
  OPTIONS_SET_DRAWICON_UI_MODE: ['BOOLEAN'],
  OPTIONS_SET_PARTICLE_CAP_MODE: ['BOOLEAN'],
  UNIT_AFFECT_OBJECT_PANEL_FLAGS: ['UNIT', 'OBJECT_PANEL_FLAG', 'BOOLEAN'],
  TEAM_AFFECT_OBJECT_PANEL_FLAGS: ['TEAM', 'OBJECT_PANEL_FLAG', 'BOOLEAN'],
  PLAYER_SELECT_SKILLSET: ['SIDE', 'INT'],
  SCRIPTING_OVERRIDE_HULK_LIFETIME: ['REAL'],
  NAMED_FACE_NAMED: ['UNIT', 'UNIT'],
  NAMED_FACE_WAYPOINT: ['UNIT', 'WAYPOINT'],
  TEAM_FACE_NAMED: ['TEAM', 'UNIT'],
  TEAM_FACE_WAYPOINT: ['TEAM', 'WAYPOINT'],
  COMMANDBAR_REMOVE_BUTTON_OBJECTTYPE: ['COMMAND_BUTTON', 'OBJECT_TYPE'],
  COMMANDBAR_ADD_BUTTON_OBJECTTYPE_SLOT: ['COMMAND_BUTTON', 'OBJECT_TYPE', 'INT'],
  UNIT_SPAWN_NAMED_LOCATION_ORIENTATION: ['UNIT', 'OBJECT_TYPE', 'TEAM', 'COORD3D', 'ANGLE'],
  PLAYER_AFFECT_RECEIVING_EXPERIENCE: ['SIDE', 'REAL'],
  SOUND_SET_VOLUME: ['REAL'],
  SPEECH_SET_VOLUME: ['REAL'],
  OBJECT_ALLOW_BONUSES: ['BOOLEAN'],
  TEAM_GUARD_IN_TUNNEL_NETWORK: ['TEAM'],
  LOCALDEFEAT: [],
  RESIZE_VIEW_GUARDBAND: ['REAL', 'REAL'],
  DELETE_ALL_UNMANNED: [],
  CHOOSE_VICTIM_ALWAYS_USES_NORMAL: ['BOOLEAN'],
  SET_TRAIN_HELD: ['UNIT', 'BOOLEAN'],
  NAMED_SET_EVAC_LEFT_OR_RIGHT: ['UNIT', 'LEFT_OR_RIGHT'],
  ENABLE_OBJECT_SOUND: ['UNIT'],
  DISABLE_OBJECT_SOUND: ['UNIT'],
  SHOW_WEATHER: ['BOOLEAN'],
}

const conditionTemplates: Templates<keyof typeof Condition_ConditionType> = {
  CONDITION_FALSE: [],
  COUNTER: ['COUNTER', 'COMPARISON', 'INT'],
  UNIT_HEALTH: ['UNIT', 'COMPARISON', 'INT'],
  FLAG: ['FLAG', 'BOOLEAN'],
  TEAM_STATE_IS: ['TEAM', 'TEAM_STATE'],
  TEAM_STATE_IS_NOT: ['TEAM', 'TEAM_STATE'],
  CONDITION_TRUE: [],
  TIMER_EXPIRED: ['COUNTER'],
  PLAYER_ALL_DESTROYED: ['SIDE'],
  PLAYER_ALL_BUILDFACILITIES_DESTROYED: ['SIDE'],
  TEAM_INSIDE_AREA_PARTIALLY: ['TEAM', 'TRIGGER_AREA', 'SURFACES_ALLOWED'],
  NAMED_INSIDE_AREA: ['UNIT', 'TRIGGER_AREA'],
  TEAM_DESTROYED: ['TEAM'],
  NAMED_DESTROYED: ['UNIT'],
  NAMED_DYING: ['UNIT'],
  NAMED_TOTALLY_DEAD: ['UNIT'],
  BRIDGE_BROKEN: ['BRIDGE'],
  BRIDGE_REPAIRED: ['BRIDGE'],
  NAMED_NOT_DESTROYED: ['UNIT'],
  TEAM_HAS_UNITS: ['TEAM'],
  CAMERA_MOVEMENT_FINISHED: [],
  NAMED_OUTSIDE_AREA: ['UNIT', 'TRIGGER_AREA'],
  TEAM_INSIDE_AREA_ENTIRELY: ['TEAM', 'TRIGGER_AREA', 'SURFACES_ALLOWED'],
  TEAM_OUTSIDE_AREA_ENTIRELY: ['TEAM', 'TRIGGER_AREA', 'SURFACES_ALLOWED'],
  NAMED_ATTACKED_BY_OBJECTTYPE: ['UNIT', 'OBJECT_TYPE'],
  TEAM_ATTACKED_BY_OBJECTTYPE: ['TEAM', 'OBJECT_TYPE'],
  NAMED_ATTACKED_BY_PLAYER: ['UNIT', 'SIDE'],
  TEAM_ATTACKED_BY_PLAYER: ['TEAM', 'SIDE'],
  BUILT_BY_PLAYER: ['OBJECT_TYPE', 'SIDE'],
  NAMED_CREATED: ['UNIT'],
  TEAM_CREATED: ['TEAM'],
  PLAYER_HAS_CREDITS: ['INT', 'COMPARISON', 'SIDE'],
  NAMED_DISCOVERED: ['UNIT', 'SIDE'],
  NAMED_BUILDING_IS_EMPTY: ['UNIT'],
  BUILDING_ENTERED_BY_PLAYER: ['SIDE', 'UNIT'],
  ENEMY_SIGHTED: ['UNIT', 'RELATION', 'SIDE'],
  TYPE_SIGHTED: ['UNIT', 'OBJECT_TYPE', 'SIDE'],
  TEAM_DISCOVERED: ['TEAM', 'SIDE'],
  MISSION_ATTEMPTS: ['SIDE', 'COMPARISON', 'INT'],
  NAMED_OWNED_BY_PLAYER: ['UNIT', 'SIDE'],
  TEAM_OWNED_BY_PLAYER: ['TEAM', 'SIDE'],
  PLAYER_HAS_N_OR_FEWER_BUILDINGS: ['SIDE', 'INT'],
  PLAYER_HAS_N_OR_FEWER_FACTION_BUILDINGS: ['SIDE', 'INT'],
  PLAYER_HAS_POWER: ['SIDE'],
  PLAYER_HAS_NO_POWER: ['SIDE'],
  NAMED_REACHED_WAYPOINTS_END: ['UNIT', 'WAYPOINT_PATH'],
  TEAM_REACHED_WAYPOINTS_END: ['TEAM', 'WAYPOINT_PATH'],
  NAMED_SELECTED: ['UNIT'],
  NAMED_ENTERED_AREA: ['UNIT', 'TRIGGER_AREA'],
  NAMED_EXITED_AREA: ['UNIT', 'TRIGGER_AREA'],
  TEAM_ENTERED_AREA_ENTIRELY: ['TEAM', 'TRIGGER_AREA', 'SURFACES_ALLOWED'],
  TEAM_ENTERED_AREA_PARTIALLY: ['TEAM', 'TRIGGER_AREA', 'SURFACES_ALLOWED'],
  TEAM_EXITED_AREA_ENTIRELY: ['TEAM', 'TRIGGER_AREA', 'SURFACES_ALLOWED'],
  TEAM_EXITED_AREA_PARTIALLY: ['TEAM', 'TRIGGER_AREA', 'SURFACES_ALLOWED'],
  MULTIPLAYER_ALLIED_VICTORY: [],
  MULTIPLAYER_ALLIED_DEFEAT: [],
  MULTIPLAYER_PLAYER_DEFEAT: [],
  HAS_FINISHED_VIDEO: ['MOVIE'],
  HAS_FINISHED_SPEECH: ['DIALOG'],
  HAS_FINISHED_AUDIO: ['SOUND'],
  PLAYER_TRIGGERED_SPECIAL_POWER: ['SIDE', 'SPECIAL_POWER'],
  PLAYER_TRIGGERED_SPECIAL_POWER_FROM_NAMED: ['SIDE', 'SPECIAL_POWER', 'UNIT'],
  PLAYER_MIDWAY_SPECIAL_POWER: ['SIDE', 'SPECIAL_POWER'],
  PLAYER_MIDWAY_SPECIAL_POWER_FROM_NAMED: ['SIDE', 'SPECIAL_POWER', 'UNIT'],
  PLAYER_COMPLETED_SPECIAL_POWER: ['SIDE', 'SPECIAL_POWER'],
  PLAYER_COMPLETED_SPECIAL_POWER_FROM_NAMED: ['SIDE', 'SPECIAL_POWER', 'UNIT'],
  PLAYER_ACQUIRED_SCIENCE: ['SIDE', 'SCIENCE'],
  PLAYER_CAN_PURCHASE_SCIENCE: ['SIDE', 'SCIENCE'],
  PLAYER_HAS_SCIENCEPURCHASEPOINTS: ['SIDE', 'INT'],
  NAMED_HAS_FREE_CONTAINER_SLOTS: ['UNIT'],
  PLAYER_BUILT_UPGRADE: ['SIDE', 'UPGRADE'],
  PLAYER_BUILT_UPGRADE_FROM_NAMED: ['SIDE', 'UPGRADE', 'UNIT'],
  PLAYER_DESTROYED_N_BUILDINGS_PLAYER: ['SIDE', 'INT', 'SIDE'],
  PLAYER_HAS_OBJECT_COMPARISON: ['SIDE', 'COMPARISON', 'INT', 'OBJECT_TYPE'],
  PLAYER_HAS_COMPARISON_UNIT_TYPE_IN_TRIGGER_AREA: ['SIDE', 'COMPARISON', 'INT', 'OBJECT_TYPE', 'TRIGGER_AREA'],
  PLAYER_HAS_COMPARISON_UNIT_KIND_IN_TRIGGER_AREA: ['SIDE', 'COMPARISON', 'INT', 'KIND_OF_PARAM', 'TRIGGER_AREA'],
  PLAYER_POWER_COMPARE_PERCENT: ['SIDE', 'COMPARISON', 'INT'],
  PLAYER_EXCESS_POWER_COMPARE_VALUE: ['SIDE', 'COMPARISON', 'INT'],
  UNIT_EMPTIED: ['UNIT'],
  SKIRMISH_SPECIAL_POWER_READY: ['SIDE', 'SPECIAL_POWER'],
  UNIT_HAS_OBJECT_STATUS: ['UNIT', 'OBJECT_STATUS'],
  TEAM_ALL_HAS_OBJECT_STATUS: ['TEAM', 'OBJECT_STATUS'],
  TEAM_SOME_HAVE_OBJECT_STATUS: ['TEAM', 'OBJECT_STATUS'],
  SKIRMISH_VALUE_IN_AREA: ['SIDE', 'COMPARISON', 'INT', 'TRIGGER_AREA'],
  SKIRMISH_PLAYER_FACTION: ['SIDE', 'FACTION_NAME'],
  SKIRMISH_SUPPLIES_VALUE_WITHIN_DISTANCE: ['SIDE', 'REAL', 'TRIGGER_AREA', 'REAL'],
  SKIRMISH_TECH_BUILDING_WITHIN_DISTANCE: ['SIDE', 'REAL', 'TRIGGER_AREA'],
  SKIRMISH_COMMAND_BUTTON_READY_ALL: ['SIDE', 'TEAM', 'COMMANDBUTTON_ALL_ABILITIES'],
  SKIRMISH_COMMAND_BUTTON_READY_PARTIAL: ['SIDE', 'TEAM', 'COMMANDBUTTON_ALL_ABILITIES'],
  SKIRMISH_UNOWNED_FACTION_UNIT_EXISTS: ['SIDE', 'COMPARISON', 'INT'],
  SKIRMISH_PLAYER_HAS_PREREQUISITE_TO_BUILD: ['SIDE', 'OBJECT_TYPE'],
  SKIRMISH_PLAYER_HAS_COMPARISON_GARRISONED: ['SIDE', 'COMPARISON', 'INT'],
  SKIRMISH_PLAYER_HAS_COMPARISON_CAPTURED_UNITS: ['SIDE', 'COMPARISON', 'INT'],
  SKIRMISH_NAMED_AREA_EXIST: ['SIDE', 'TRIGGER_AREA'],
  SKIRMISH_PLAYER_HAS_UNITS_IN_AREA: ['SIDE', 'TRIGGER_AREA'],
  SKIRMISH_PLAYER_HAS_BEEN_ATTACKED_BY_PLAYER: ['SIDE', 'SIDE'],
  SKIRMISH_PLAYER_IS_OUTSIDE_AREA: ['SIDE', 'TRIGGER_AREA'],
  SKIRMISH_PLAYER_HAS_DISCOVERED_PLAYER: ['SIDE', 'SIDE'],
  MUSIC_TRACK_HAS_COMPLETED: ['MUSIC', 'INT'],
  SUPPLY_SOURCE_SAFE: ['SIDE', 'INT'],
  SUPPLY_SOURCE_ATTACKED: ['SIDE'],
  START_POSITION_IS: ['SIDE', 'INT'],
  PLAYER_LOST_OBJECT_TYPE: ['SIDE', 'OBJECT_TYPE'],
}

function fillTemplates(templates: Template[], items: Record<string, number>, rows: Templates<string>): void {
  for (const internalName in rows) {
    const curTemplate = templates[items[internalName]!]!, parameters = rows[internalName]!
    curTemplate.m_internalName = internalName
    curTemplate.m_numParameters = parameters.length
    parameters.forEach((parameter, i) => { curTemplate.m_parameters[i] = Parameter_ParameterType[parameter] })
  }
  // The first game knows actions and conditions by their numbers only.
  if (!RTS.GENERALS) for (const curTemplate of templates) curTemplate.m_internalNameKey = NAMEKEY(curTemplate.m_internalName)
}

/** What isSpecialPowerTriggered, isSpecialPowerMidway, isSpecialPowerComplete and isUpgradeComplete do, each with its own list. */
function isInList(specialList: [string, ObjectID][], name: string, removeFromList: boolean, sourceObj: ObjectID): boolean {
  for (let findIt = 0; findIt !== specialList.length; ++findIt) {
    const pair = specialList[findIt]!
    if (pair[0] === name && (sourceObj === ObjectID.INVALID_ID || sourceObj === pair[1])) {
      if (removeFromList) {
        specialList.splice(findIt, 1)
      }
      return true
    }
  }

  return false
}

export class ScriptEngine extends SubsystemInterface implements Snapshot {
  m_sequentialScripts: (SequentialScript | null)[] = []
  m_actionTemplates: (ActionTemplate)[] = Array.from({ length: 344 }, () => new ActionTemplate())
  m_conditionTemplates: (ConditionTemplate)[] = Array.from({ length: 109 }, () => new ConditionTemplate())
  m_counters: (TCounter)[] = Array.from({ length: 256 }, () => new TCounter())
  m_numCounters: number = 0
  m_flags: (TFlag)[] = Array.from({ length: 256 }, () => new TFlag())
  m_numFlags: number = 0
  m_attackPriorityInfo: (AttackPriorityInfo)[] = Array.from({ length: 256 }, () => new AttackPriorityInfo())
  m_numAttackInfo: number = 0
  m_endGameTimer: number = 0
  m_closeWindowTimer: number = 0
  m_callingTeam: Team | null = null
  m_callingObject: Object | null = null
  m_conditionTeam: Team | null = null
  m_conditionObject: Object | null = null
  m_namedObjects: ([string, Object | null])[] = []
  m_firstUpdate: boolean = true
  m_currentPlayer: Player | null = null
  m_currentTrackName: string = ''
  m_fade: ScriptEngine_TFade = ScriptEngine_TFade.FADE_NONE
  m_minFade: number = 0
  m_maxFade: number = 0
  m_curFadeValue: number = 0
  m_curFadeFrame: number = 0
  m_fadeFramesIncrease: number = 0
  m_fadeFramesHold: number = 0
  m_fadeFramesDecrease: number = 0
  m_frameObjectCountChanged: number = 0
  m_objectCounts: (Map<string, number>)[] = Array.from({ length: MAX_PLAYER_COUNT }, () => new Map())
  m_completedVideo: (string)[] = []
  m_testingSpeech: ([string, number])[] = []
  m_testingAudio: ([string, number])[] = []
  m_uiInteractions: (string)[] = []
  m_triggeredSpecialPowers: (([string, ObjectID])[])[] = Array.from({ length: MAX_PLAYER_COUNT }, () => [])
  m_midwaySpecialPowers: (([string, ObjectID])[])[] = Array.from({ length: MAX_PLAYER_COUNT }, () => [])
  m_finishedSpecialPowers: (([string, ObjectID])[])[] = Array.from({ length: MAX_PLAYER_COUNT }, () => [])
  m_completedUpgrades: (([string, ObjectID])[])[] = Array.from({ length: MAX_PLAYER_COUNT }, () => [])
  m_acquiredSciences: ((ScienceType)[])[] = Array.from({ length: MAX_PLAYER_COUNT }, () => [])
  m_toppleDirections: ([string, Coord3D])[] = []
  m_namedReveals: (NamedReveal)[] = []
  /** Not in the C++: who plays a mission together, each with an army of his own (party.ts). Nobody where one plays alone. */
  m_party: ScriptedParty | null = null
  m_breezeInfo: BreezeInfo = new BreezeInfo()
  m_gameDifficulty: GameDifficulty = 0 as GameDifficulty
  m_freezeByScript: boolean = false
  m_allObjectTypeLists: (ObjectTypes | null)[] = []
  m_objectsShouldReceiveDifficultyBonus: boolean = true
  m_ChooseVictimAlwaysUsesNormal: boolean = false
  m_shownMPLocalDefeatWindow: boolean = false
  constructor() {
    super()
    // By default, difficulty should be normal.
    this.setGlobalDifficulty(GameDifficulty.DIFFICULTY_NORMAL)
  }
  override init(): void {
    // DebugWindow.dll and ParticleEditor.dll, which -scriptDebug and -particleEdit ask for, are left out, and so are the messages for them.
    if (G.TheScriptActions) G.TheScriptActions.init()
    if (G.TheScriptConditions) G.TheScriptConditions.init()

    // The names of the conditions get their numbers first, as in the C++.
    fillTemplates(this.m_conditionTemplates, Condition_ConditionType, conditionTemplates)
    fillTemplates(this.m_actionTemplates, ScriptAction_ScriptActionType, actionTemplates)

    this.reset()
  }
  override reset(): void {
    // setting FPS limit in case a script had changed it
    if (G.TheGameEngine && G.TheWritableGlobalData) {
      G.TheGameEngine.setFramesPerSecondLimit(G.TheWritableGlobalData.m_framesPerSecondLimit)
    }

    if (G.TheScriptActions) {
      G.TheScriptActions.reset()
    }
    if (G.TheScriptConditions) {
      G.TheScriptConditions.reset()
    }
    this.m_numCounters = 1
    this.m_numAttackInfo = 1
    this.m_numFlags = 1
    this.m_endGameTimer = -1
    this.m_closeWindowTimer = -1

    this.m_callingTeam = null
    this.m_callingObject = null
    this.m_conditionTeam = null
    this.m_conditionObject = null
    this.m_currentPlayer = null
    this.m_frameObjectCountChanged = 0

    this.m_shownMPLocalDefeatWindow = false

    for (const counter of this.m_counters) {
      counter.value = 0
      counter.isCountdownTimer = false
      counter.name = ''
    }
    for (const flag of this.m_flags) {
      flag.value = false
      flag.name = ''
    }

    this.m_breezeInfo.m_direction = fround(PI / 3)
    this.m_breezeInfo.m_directionVec.x = Sin(this.m_breezeInfo.m_direction)
    this.m_breezeInfo.m_directionVec.y = Cos(this.m_breezeInfo.m_direction)
    this.m_breezeInfo.m_intensity = fround(fround(fround(0.07) * PI) / 4)
    this.m_breezeInfo.m_lean = fround(fround(fround(0.07) * PI) / 4)
    this.m_breezeInfo.m_breezePeriod = LOGICFRAMES_PER_SECOND * 5
    this.m_breezeInfo.m_randomness = fround(0.2)
    this.m_breezeInfo.m_breezeVersion = 0

    this.m_freezeByScript = false
    this.m_objectsShouldReceiveDifficultyBonus = true
    this.m_ChooseVictimAlwaysUsesNormal = false


    // As in the reference: Electronic Arts' loop never ends when an entry is NULL.
    for (let seqScript of this.m_sequentialScripts) {
      while (seqScript) {
        const scriptToDelete: SequentialScript = seqScript
        seqScript = seqScript.m_nextScriptInSequence
        scriptToDelete.destroy()
      }
    }
    this.m_sequentialScripts.length = 0

    // clear out all the lists of object types that were in the old map.
    while (this.m_allObjectTypeLists.length !== 0) {
      const it = this.m_allObjectTypeLists[0]!
      if (it) {
        this.removeObjectTypes(it)
      } else {
        this.m_allObjectTypeLists.shift()
      }
    }

    // reset all the reveals that have taken place.
    this.m_namedReveals.length = 0

    // Clear the named objects list.
    this.m_namedObjects.length = 0

    this.m_completedVideo.length = 0
    this.m_testingSpeech.length = 0
    this.m_testingAudio.length = 0
    this.m_uiInteractions.length = 0
    for (let i = 0; i < MAX_PLAYER_COUNT; ++i) {
      this.m_triggeredSpecialPowers[i]!.length = 0
      this.m_midwaySpecialPowers[i]!.length = 0
      this.m_finishedSpecialPowers[i]!.length = 0
      this.m_acquiredSciences[i]!.length = 0
      this.m_completedUpgrades[i]!.length = 0
    }

    ScriptList.reset() // Deletes scripts loaded when the map was loaded.

    // reset the attack priority data
    for (const info of this.m_attackPriorityInfo) info.reset()

    // clear out all of our object counts.
    for (let i = 0; i < MAX_PLAYER_COUNT; ++i) this.m_objectCounts[i]!.clear()

    // clear topple directions
    this.m_toppleDirections.length = 0
  }
  override update(): void {
    if (this.m_firstUpdate) {
      this.createNamedCache()
      this.m_firstUpdate = false
    }

    if (this.m_closeWindowTimer > 0) {
      this.m_closeWindowTimer--
      if (this.m_closeWindowTimer < 1) {
        G.TheScriptActions!.closeWindows(false) // Close victory or defeat windows.
      }
    }
    if (this.m_endGameTimer > 0) {
      this.m_endGameTimer--
      if (this.m_endGameTimer < 1) {
        // clear out all the game data
        G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CLEAR_GAME_DATA)
      }
    }
    if (this.m_fade !== ScriptEngine_TFade.FADE_NONE) {
      this.updateFades()
    }

    // In a game over a network each machine finds out by scripts of its own player that the game is won, and not always in the same frame. So there those of the computer players go on for all until the end.
    if (this.m_endGameTimer >= 0 && doScriptsWait()) {
      return // we are just timing down
    }

    if (G.TheScriptActions) {
      G.TheScriptActions.update()
    }
    if (G.TheScriptConditions) {
      G.TheScriptConditions.update()
    }
    // Update any countdown timers.
    // Note - counters start at 1.  0 means not assigned.
    for (let i = 1; i < this.m_numCounters; i++) {
      if (this.m_counters[i]!.isCountdownTimer) {
        // If counter has any time left, decrement.  Counters go to -1 and stop.
        if (this.m_counters[i]!.value >= 0) {
          this.m_counters[i]!.value--
        }
      }
    }

    // Evaluate the scripts.
    for (let i = 0; i < G.TheSidesList!.getNumSides(); i++) {
      this.m_currentPlayer = G.ThePlayerList!.getNthPlayer(i)
      const pSL = G.TheSidesList!.getSideInfo(i)!.getScriptList()
      if (!pSL) continue // m_currentPlayer keeps this player, as in the C++
      this.executeScripts(pSL.getScript())
      for (let pGroup = pSL.getScriptGroup(); pGroup; pGroup = pGroup.getNext()) {
        if (!pGroup.isActive()) {
          continue // Don't execute inactive groups.
        }
        if (pGroup.isSubroutine()) {
          continue // Don't execute subroutine groups.
        }
        this.executeScripts(pGroup.getScript())
      }
      this.m_currentPlayer = null
    }

    // Reset the entered/exited flag in teams, so the next update sets them
    // correctly.  Also, execute any team created scripts.
    G.ThePlayerList!.updateTeamStates()

    // Clear the UI Interaction flags.
    this.m_uiInteractions.length = 0

    // update all sequential stuff.
    this.evaluateAndProgressAllSequentialScripts()

  }
  appendSequentialScript(scriptToSequence: SequentialScript): void {
    const newSequentialScript = new SequentialScript()
    newSequentialScript.m_teamToExecOn = scriptToSequence.m_teamToExecOn
    newSequentialScript.m_objectID = scriptToSequence.m_objectID
    newSequentialScript.m_scriptToExecuteSequentially = scriptToSequence.m_scriptToExecuteSequentially
    newSequentialScript.m_timesToLoop = scriptToSequence.m_timesToLoop
    newSequentialScript.m_framesToWait = scriptToSequence.m_framesToWait
    newSequentialScript.m_dontAdvanceInstruction = scriptToSequence.m_dontAdvanceInstruction

    // Must set this to NULL, as we don't want an infinite loop.
    newSequentialScript.m_nextScriptInSequence = null

    // reset the instruction pointer
    newSequentialScript.m_currentInstruction = -1

    let found = false
    for (let seqScript of this.m_sequentialScripts) {
      if (!seqScript) {
        continue
      }

      if (
        (scriptToSequence.m_objectID && scriptToSequence.m_objectID === seqScript.m_objectID) ||
        (scriptToSequence.m_teamToExecOn && scriptToSequence.m_teamToExecOn === seqScript.m_teamToExecOn)
      ) {
        found = true
        while (seqScript.m_nextScriptInSequence) {
          seqScript = seqScript.m_nextScriptInSequence
        }

        seqScript.m_nextScriptInSequence = newSequentialScript
        break
      }
    }

    if (!found) {
      this.m_sequentialScripts.push(newSequentialScript)
    }
  }
  notifyOfTeamDestruction(teamDestroyed: Team | null): void {
    if (!teamDestroyed) {
      return
    }

    let it: number
    for (it = 0; it < this.m_sequentialScripts.length; /* empty */) {
      const seqScript = this.m_sequentialScripts[it]!
      if (!seqScript) {
        // The C++ stays here for ever. No entry is null: cleanupSequentialScript takes it out.
        continue
      }

      if (seqScript.m_teamToExecOn === teamDestroyed) {
        it = this.cleanupSequentialScript(it, true)
        continue
      }
      ++it
    }

    if (this.m_callingTeam === teamDestroyed) this.m_callingTeam = null
    if (this.m_conditionTeam === teamDestroyed) this.m_conditionTeam = null
  }
  notifyOfObjectCreationOrDestruction(): void {
    this.m_frameObjectCountChanged = G.TheGameLogic!.getFrame()
  }
  getFrameObjectCountChanged(): number { return this.m_frameObjectCountChanged }
  setSequentialTimer(obj: Object | null, frameCount: number): void {
    if (!obj) {
      return
    }

    const id = obj.getID()
    for (let it = 0; it < this.m_sequentialScripts.length; ++it) {
      const seqScript = this.m_sequentialScripts[it]!
      if (!seqScript) {
        continue
      }

      if (seqScript.m_objectID === id) {
        // this is it.
        seqScript.m_framesToWait = frameCount
        return
      }
    }
  }
  setSequentialTimer_Team_Int(team: Team | null, frameCount: number): void {
    if (!team) {
      return
    }

    for (let it = 0; it < this.m_sequentialScripts.length; ++it) {
      const seqScript = this.m_sequentialScripts[it]!
      if (!seqScript) {
        continue
      }

      if (seqScript.m_teamToExecOn === team) {
        // this is it.
        seqScript.m_framesToWait = frameCount
        return
      }
    }
  }
  removeAllSequentialScripts(obj: Object | null): void {
    if (!obj) {
      return
    }

    const id = obj.getID()
    let it: number
    for (it = 0; it < this.m_sequentialScripts.length; /* empty */) {
      const seqScript = this.m_sequentialScripts[it]!
      if (!seqScript) {
        ++it
        continue
      }
      if (seqScript.m_objectID === id) {
        it = this.cleanupSequentialScript(it, true)
        if (RTS.GENERALS) ++it
      } else ++it
    }
  }
  removeAllSequentialScripts_Team(team: Team | null): void {
    // this function will remove all pending scripts for this team, so just call it.
    this.notifyOfTeamDestruction(team)
  }
  newMap(): void {
    this.m_party = partyOfMission()
    this.m_numCounters = 1
    for (const counter of this.m_counters) {
      counter.value = 0
      counter.isCountdownTimer = false
      counter.name = ''
    }
    this.m_numFlags = 1
    for (const flag of this.m_flags) {
      flag.value = false
      flag.name = ''
    }
    this.m_endGameTimer = -1
    this.m_closeWindowTimer = -1

    this.m_completedVideo.length = 0
    this.m_testingSpeech.length = 0
    this.m_testingAudio.length = 0
    this.m_uiInteractions.length = 0
    for (let i = 0; i < MAX_PLAYER_COUNT; ++i) {
      this.m_triggeredSpecialPowers[i]!.length = 0
      this.m_midwaySpecialPowers[i]!.length = 0
      this.m_finishedSpecialPowers[i]!.length = 0
      this.m_acquiredSciences[i]!.length = 0
      this.m_completedUpgrades[i]!.length = 0
    }

    /* Run through scripts & set condition team names. */
    for (let i = 0; i < G.TheSidesList!.getNumSides(); i++) {
      const pSL = G.TheSidesList!.getSideInfo(i)!.getScriptList()
      if (!pSL) continue
      for (let pScr = pSL.getScript(); pScr; pScr = pScr.getNext()) {
        this.checkConditionsForTeamNames(pScr)
      }
      for (let pGroup = pSL.getScriptGroup(); pGroup; pGroup = pGroup.getNext()) {
        for (let pScr = pGroup.getScript(); pScr; pScr = pScr.getNext()) {
          this.checkConditionsForTeamNames(pScr)
        }
      }
    }
    this.m_firstUpdate = true

    this.m_fade = ScriptEngine_TFade.FADE_MULTIPLY // default to a fade in from black.
    this.m_curFadeFrame = 0
    this.m_minFade = 1
    this.m_maxFade = 0
    this.m_fadeFramesIncrease = 0
    this.m_fadeFramesHold = 0
    this.m_fadeFramesDecrease = FRAMES_TO_FADE_IN_AT_START
    this.m_curFadeValue = 0
  }
  /** Gets the ui and parameter template for a script action */
  getActionTemplate(ndx: number): ActionTemplate {
    if (ndx < 0 || ndx >= ScriptAction_ScriptActionType.NUM_ITEMS) ndx = 0
    return this.m_actionTemplates[ndx]!
  }
  /** Gets the ui and parameter template for a script condition */
  getConditionTemplate(ndx: number): ConditionTemplate {
    if (ndx < 0 || ndx >= Condition_ConditionType.NUM_ITEMS) ndx = 0
    return this.m_conditionTemplates[ndx]!
  }
  startEndGameTimer(): void {
    this.m_endGameTimer = FRAMES_TO_SHOW_WIN_LOSE_MESSAGE
  }
  isGameEnding(): boolean { return this.m_endGameTimer >= 0 }
  startQuickEndGameTimer(): void {
    this.m_endGameTimer = 1
  }
  startCloseWindowTimer(): void {
    this.m_closeWindowTimer = FRAMES_TO_SHOW_WIN_LOSE_MESSAGE
  }
  /** runScript - Executes a subroutine script, or script group - tests conditions, and executes actions or false actions. */
  runScript(scriptName: string, pThisTeam: Team | null = null): void {
    if (scriptName === '') {
      return // no script, just return.
    }
    if (scriptName === NONE_STRING) {
      return // no script
    }

    const savPlayer = this.m_currentPlayer
    const latch = this.m_callingTeam
    this.m_callingTeam = pThisTeam

    this.m_conditionTeam = null
    this.m_currentPlayer = null
    if (this.m_callingTeam) {
      this.m_currentPlayer = this.m_callingTeam.getControllingPlayer()
    }
    const pGroup = this.findGroup(scriptName)
    if (pGroup) {
      if (pGroup.isSubroutine()) {
        if (pGroup.isActive()) {
          this.executeScripts(pGroup.getScript())
        }
      }
    } else {
      const pScript = this.findScript(scriptName)
      if (pScript !== null) {
        if (pScript.isSubroutine()) {
          this.executeScript(pScript)
        }
      }
    }
    // The C++ assigns m_conditionTeam to itself here: the caller's is lost.
    this.m_currentPlayer = savPlayer
    this.m_callingTeam = latch
  }
  /** runScript - Executes a subroutine script, or script group - tests conditions, and executes actions or false actions. */
  runObjectScript(scriptName: string, pThisObject: Object | null = null): void {
    if (scriptName === '') {
      return // no script, just return.
    }
    if (scriptName === NONE_STRING) {
      return // no script
    }
    const pSavCallingObject = this.m_callingObject
    this.m_callingObject = pThisObject
    const pGroup = this.findGroup(scriptName)
    if (pGroup) {
      if (pGroup.isSubroutine()) {
        if (pGroup.isActive()) {
          this.executeScripts(pGroup.getScript())
        }
      }
    } else {
      const pScript = this.findScript(scriptName)
      if (pScript !== null) {
        if (pScript.isSubroutine()) {
          this.executeScript(pScript)
        }
      }
    }
    this.m_callingObject = pSavCallingObject
  }
  getTeamNamed(teamName: string): Team | null {
    const is_GeneralsChallengeContext = G.TheCampaignManager!.getCurrentCampaign()?.m_isChallengeCampaign ?? false
    if (teamName === TEAM_THE_PLAYER && is_GeneralsChallengeContext) {
      // Designers have built their Generals' Challenge maps, referencing "teamThePlayer" meaning the local player's default (parent) team.
      // However, they've also built many of their single player maps with this string, where "teamThePlayer" is not intended as an alias.
      return this.memberFor(this.missionPlayer())!.getDefaultTeam()
    }
    if (teamName === THIS_TEAM) {
      if (this.m_callingTeam) return this.m_callingTeam
      return this.m_conditionTeam
    }
    if (this.m_callingTeam && this.m_callingTeam.getName() === teamName) {
      return this.m_callingTeam
    }
    if (this.m_conditionTeam && this.m_conditionTeam.getName() === teamName) {
      return this.m_conditionTeam
    }
    const theTeamProto = G.TheTeamFactory!.findTeamPrototype(teamName)
    if (theTeamProto === null) return null
    if (theTeamProto.getIsSingleton()) {
      let theTeam = theTeamProto.getFirstItemIn_TeamInstanceList()
      if (this.m_party && theTeam === theTeamProto.getControllingPlayer()?.getDefaultTeam()) theTeam = this.memberFor(theTeamProto.getControllingPlayer())!.getDefaultTeam()
      if (theTeam && theTeam.isActive()) {
        return theTeam
      }
      return null // team wasn't active.
    }
    return theTeamProto.getFirstItemIn_TeamInstanceList()
  }
  getSkirmishEnemyPlayer(): Player | null {
    const is_GeneralsChallengeContext = G.TheCampaignManager!.getCurrentCampaign()?.m_isChallengeCampaign ?? false
    if (this.m_currentPlayer) {
      let enemy = this.m_currentPlayer.getCurrentEnemy()
      if (enemy === null) {
        // get the human player.
        for (let i = 0; i < G.ThePlayerList!.getPlayerCount(); i++) {
          enemy = G.ThePlayerList!.getNthPlayer(i)!
          if (enemy.getPlayerType() === PlayerType.PLAYER_HUMAN) {
            if (is_GeneralsChallengeContext && enemy.getPlayerNameKey() === NAMEKEY(THE_PLAYER)) {
              continue // In generals challenge, ThePlayer is a dummy player. jba. [8/15/2003]
            }

            return enemy
          }
          enemy = null
        }
      }
      return enemy
    }
    return null
  }
  getCurrentPlayer(): Player | null {
    return this.m_currentPlayer
  }
  getPlayerFromAsciiString(playerString: string): Player | null {
    const is_GeneralsChallengeContext = G.TheCampaignManager!.getCurrentCampaign()?.m_isChallengeCampaign ?? false
    if (playerString === LOCAL_PLAYER || (playerString === THE_PLAYER && is_GeneralsChallengeContext)) {
      // Designers have built their Generals' Challenge maps, referencing "ThePlayer" meaning the local player.
      // However, they've also built many of their single player maps with this string, where "ThePlayer" is not intended as an alias.
      return this.memberFor(this.missionPlayer())
    }
    if (playerString === THIS_PLAYER) return this.getCurrentPlayer()
    else if (playerString === THIS_PLAYER_ENEMY) {
      return this.getSkirmishEnemyPlayer()
    } else {
      const key = NAMEKEY(playerString)
      const pPlayer = G.ThePlayerList!.findPlayerWithNameKey(key)
      if (pPlayer !== null) {
        return this.memberFor(pPlayer)
      }
    }

    return null
  }
  /** Not in the C++: whom a mission means by the one at the screen. Of several who play it together another one sits at each screen. */
  private missionPlayer(): Player | null { return this.m_party?.members[0] ?? G.ThePlayerList!.getLocalPlayer() }
  private memberFor(player: Player | null): Player | null { return this.m_party ? this.m_party.memberFor(player) : player }
  setObjectsShouldReceiveDifficultyBonus(receive: boolean): void { this.m_objectsShouldReceiveDifficultyBonus = receive }
  getObjectsShouldReceiveDifficultyBonus(): boolean { return this.m_objectsShouldReceiveDifficultyBonus }
  setChooseVictimAlwaysUsesNormal(receive: boolean): void { this.m_ChooseVictimAlwaysUsesNormal = receive }
  getChooseVictimAlwaysUsesNormal(): boolean { return this.m_ChooseVictimAlwaysUsesNormal }
  hasShownMPLocalDefeatWindow(): boolean {
    return this.m_shownMPLocalDefeatWindow
  }
  markMPLocalDefeatWindowShown(): void {
    this.m_shownMPLocalDefeatWindow = true
  }
  getObjectTypes(objectTypeList: string): ObjectTypes | null {
    for (const it of this.m_allObjectTypeLists) {
      if (it === null) {
        continue
      }

      if (it.getListName() === objectTypeList) {
        return it
      }
    }

    return null
  }
  /**
   * If addObject is false, remove the object. If it is true, add the object.
   * If the object removed is the last object, then the list is removed as well.
   */
  doObjectTypeListMaintenance(objectTypeList: string, objectType: string, addObject: boolean): void {
    let currentObjectTypeVec = this.getObjectTypes(objectTypeList)

    if (!currentObjectTypeVec) {
      const newVec = new ObjectTypes(objectTypeList)
      this.m_allObjectTypeLists.push(newVec)
      currentObjectTypeVec = newVec
    }

    if (addObject) {
      currentObjectTypeVec.addObjectType(objectType)
    } else {
      currentObjectTypeVec.removeObjectType(objectType)
    }

    // Remove it. Its dead Jim.
    if (currentObjectTypeVec.getListSize() === 0) {
      this.removeObjectTypes(currentObjectTypeVec)
    }
  }
  /**
   * Given a name, return the associated trigger area, or NULL if one doesn't exist.
   * Handles skirmish name qualification.
   */
  getQualifiedTriggerAreaByName(name: string): PolygonTrigger | null {
    if (name === MY_INNER_PERIMETER || name === MY_OUTER_PERIMETER) {
      if (this.m_currentPlayer) {
        const ndx = this.m_currentPlayer.getMpStartIndex() + 1
        if (name === MY_INNER_PERIMETER) {
          name = `${INNER_PERIMETER}${ndx}`
        } else {
          name = `${OUTER_PERIMETER}${ndx}`
        }
      } else {
        return null
      }
    } else if (name === ENEMY_INNER_PERIMETER || name === ENEMY_OUTER_PERIMETER) {
      let mpNdx = -1
      if (this.m_currentPlayer) {
        const enemy = this.getCurrentPlayer()!.getCurrentEnemy()
        if (enemy) {
          mpNdx = enemy.getMpStartIndex() + 1
        }
      }
      if (name === ENEMY_INNER_PERIMETER) {
        name = `${INNER_PERIMETER}${mpNdx}`
      } else {
        name = `${OUTER_PERIMETER}${mpNdx}`
      }
    } else if (name === COMBAT_ZONE && Large.on && this.m_currentPlayer) {
      // The original's maps have one for all, those of this repository one for each start, with its number behind the name. By the rules Original nobody knows of those, as in 2003.
      const mine = G.TheTerrainLogic!.getTriggerAreaByName(`${name}${this.m_currentPlayer.getMpStartIndex() + 1}`)
      if (mine) return mine
    }
    return G.TheTerrainLogic!.getTriggerAreaByName(name)
  }
  /** Evaluates a list of conditions */
  evaluateConditions(pScript: Script | null, thisTeam: Team | null = null, player: Player | null = null): boolean {
    const latch = this.m_callingTeam
    this.m_callingTeam = thisTeam
    if (thisTeam) player = thisTeam.getControllingPlayer()
    if (player === null) player = this.m_currentPlayer
    const latch2 = this.m_currentPlayer
    this.m_currentPlayer = player
    let testValue = false

    for (let pCurCondition = pScript!.getOrCondition(); pCurCondition; pCurCondition = pCurCondition.getNextOrCondition()) {
      let pCondition = pCurCondition.getFirstAndCondition()
      if (!pCondition) continue // No conditions, so go to the next or.
      let andTerm = true
      while (pCondition && andTerm) {
        if (!this.evaluateCondition(pCondition)) {
          andTerm = false
          break // Short circuit the and evauation - after the first false, we can quit.
        }
        pCondition = pCondition.getNext()
      }
      if (andTerm) {
        // The outer list is OR'ed - so any true inner means we are true.
        testValue = true
        break
      }
    }

    this.m_currentPlayer = latch2
    this.m_callingTeam = latch
    return testValue // If none of the or's fired, then it is false.
  }
  /** Execute an action specified by pActionHead */
  friend_executeAction(pActionHead: ScriptAction | null, pThisTeam: Team | null = null): void {
    const pSavCallingTeam = this.m_callingTeam
    const pSavPlayer = this.m_currentPlayer
    this.m_callingTeam = pThisTeam
    this.m_currentPlayer = null
    if (pThisTeam) {
      this.m_currentPlayer = pThisTeam.getControllingPlayer()
    }
    this.executeActions(pActionHead)
    this.m_callingTeam = pSavCallingTeam
    this.m_currentPlayer = pSavPlayer
  }
  getUnitNamed(unitName: string): Object | null {
    if (unitName === THIS_OBJECT) {
      if (this.m_callingObject) {
        return this.m_callingObject
      }
      return this.m_conditionObject
    }

    for (const it of this.m_namedObjects) {
      if (unitName === it[0]) {
        return it[1]
      }
    }
    return null
  }
  didUnitExist(unitName: string): boolean {
    for (const it of this.m_namedObjects) {
      if (unitName === it[0]) {
        return it[1] === null
      }
    }
    return false
  }
  /** adds an object to the cache, allowing it to be looked up by name */
  addObjectToCache(pNewObject: Object | null): void {
    if (!pNewObject) {
      return
    }

    const objName = pNewObject.getName()

    if (objName === '') {
      return
    }

    for (const it of this.m_namedObjects) {
      if (it[0] === objName) {
        if (it[1] === null) {
          it[1] = pNewObject
          return
        } else {
          return
        }
      }

      if (pNewObject === it[1]) {
        it[0] = objName
        return
      }
    }

    this.m_namedObjects.push([objName, pNewObject])
  }
  /** removes a dead object from the cache, to prevent "Bad Stuff"(r) */
  removeObjectFromCache(pDeadObject: Object | null): void {
    for (const it of this.m_namedObjects) {
      if (pDeadObject === it[1]) {
        it[1] = null // Don't remove it, cause we want to check whether we ever knew a name later
        break
      }
    }
  }
  /**
   * Kris:
   * Looks for existing cached object with same name and replaces that object point with the supplied one.
   * This is an important feature for units that change into something else. Good examples include terrorists
   * entering a vehicle to convert it to a carbomb, pilots adding veterancy to vehicles, hijackers stealing
   * vehicles, and infantry taking over disabled vehicles.
   */
  transferObjectName(unitName: string, pNewObject: Object | null): void {
    // Sanity checks
    if (!pNewObject || !unitName.length) {
      return
    }

    // John Ahlquist: When transferring an object name, make sure the new object isn't already in
    // the vector. If so, remove it, or it'll end up there twice and cause a crash.
    if (pNewObject.getName() !== '') {
      this.removeObjectFromCache(pNewObject)
    }

    pNewObject.setName(unitName) // make sure it's named the name.

    // Loop through the cached list and find the string entry. If found, change the object
    // so it's pointing to the new one.
    for (const it of this.m_namedObjects) {
      if (unitName === it[0]) {
        const pOldObj = it[1]
        if (pOldObj) {
          // if you are transferring your name, you should also transfer any custom indicator color you have.
          if (pOldObj.hasCustomIndicatorColor()) pNewObject.setCustomIndicatorColor(pOldObj.getIndicatorColor())
          else pNewObject.removeCustomIndicatorColor()
        }

        it[1] = pNewObject

        return
      }
    }
  }
  notifyOfObjectDestruction(pDeadObject: Object | null): void {
    if (pDeadObject!.getName() !== '') {
      this.removeObjectFromCache(pDeadObject)
    }

    if (this.m_conditionObject === pDeadObject) {
      this.m_conditionObject = null
    }

    if (this.m_callingObject === pDeadObject) {
      this.m_callingObject = null
    }
  }
  /** Notify the script engine that a special power fired */
  notifyOfTriggeredSpecialPower(playerIndex: number, completedPower: string, sourceObj: ObjectID): void {
    this.m_triggeredSpecialPowers[playerIndex]!.push([completedPower, sourceObj])
  }
  /** Notify the script engine that a special power fired */
  notifyOfCompletedSpecialPower(playerIndex: number, completedPower: string, sourceObj: ObjectID): void {
    this.m_finishedSpecialPowers[playerIndex]!.push([completedPower, sourceObj])
  }
  /** Notify the script engine that an upgrade finished */
  notifyOfCompletedUpgrade(playerIndex: number, upgrade: string, sourceObj: ObjectID): void {
    this.m_completedUpgrades[playerIndex]!.push([upgrade, sourceObj])
  }
  /** Notify the script engine that a general was chosen fired */
  notifyOfAcquiredScience(playerIndex: number, science: ScienceType): void {
    this.m_acquiredSciences[playerIndex]!.push(science)
  }
  /** Notify that a UI button was pressed and some flag should go true, for one frame only. */
  signalUIInteract(hookName: string): void {
    if (isNetworkGame()) return
    this.m_uiInteractions.unshift(hookName)
  }
  /** Determine whether a video has completed. In a game over a network nobody waits for the films, speeches and sounds of a script, since they do not end at the same time everywhere. */
  isVideoComplete(completedVideo: string, removeFromList: boolean): boolean {
    if (!doScriptsWait()) return true
    const findIt = this.m_completedVideo.indexOf(completedVideo)
    if (findIt !== -1) {
      if (removeFromList) {
        this.m_completedVideo.splice(findIt, 1)
      }
      return true
    }
    return false
  }
  /** Determine whether a speech has completed */
  isSpeechComplete(testSpeech: string, removeFromList: boolean): boolean {
    let findIt = 0
    for (; findIt !== this.m_testingSpeech.length; ++findIt) {
      if (this.m_testingSpeech[findIt]![0] === testSpeech) {
        break
      }
    }

    if (findIt === this.m_testingSpeech.length) {
      const audioLength = lengthForScript(testSpeech)
      if (audioLength === null) return false
      const frameCount = REAL_TO_UNSIGNEDINT(fround(audioLength / MSEC_PER_LOGICFRAME_REAL))

      this.m_testingSpeech.unshift([testSpeech, (frameCount + G.TheGameLogic!.getFrame()) >>> 0])
      findIt = 0
    }

    if (G.TheGameLogic!.getFrame() >= this.m_testingSpeech[findIt]![1]) {
      // This audio is completed
      if (removeFromList) {
        this.m_testingSpeech.splice(findIt, 1)
      }
      return true
    }

    return false
  }
  /** Determine whether a sound has completed */
  isAudioComplete(testAudio: string, removeFromList: boolean): boolean {
    let findIt = 0
    for (; findIt !== this.m_testingAudio.length; ++findIt) {
      if (this.m_testingAudio[findIt]![0] === testAudio) {
        break
      }
    }

    if (findIt === this.m_testingAudio.length) {
      const audioLength = lengthForScript(testAudio)
      if (audioLength === null) return false
      const frameCount = REAL_TO_UNSIGNEDINT(fround(audioLength / MSEC_PER_LOGICFRAME_REAL))

      this.m_testingAudio.unshift([testAudio, (frameCount + G.TheGameLogic!.getFrame()) >>> 0])
      findIt = 0
    }

    if (G.TheGameLogic!.getFrame() >= this.m_testingAudio[findIt]![1]) {
      // This audio is completed
      if (removeFromList) {
        this.m_testingAudio.splice(findIt, 1)
      }
      return true
    }

    return false
  }
  /** Determine whether a special power has been started */
  isSpecialPowerTriggered(playerIndex: number, completedPower: string, removeFromList: boolean, sourceObj: ObjectID): boolean {
    if (playerIndex < 0 || playerIndex >= MAX_PLAYER_COUNT) return false

    return isInList(this.m_triggeredSpecialPowers[playerIndex]!, completedPower, removeFromList, sourceObj)
  }
  /** Determine whether a special power has reached a midpoint (not required for all special powers!) */
  isSpecialPowerMidway(playerIndex: number, completedPower: string, removeFromList: boolean, sourceObj: ObjectID): boolean {
    if (playerIndex < 0 || playerIndex >= MAX_PLAYER_COUNT) return false

    return isInList(this.m_midwaySpecialPowers[playerIndex]!, completedPower, removeFromList, sourceObj)
  }
  /** Determine whether a special power has been finished */
  isSpecialPowerComplete(playerIndex: number, completedPower: string, removeFromList: boolean, sourceObj: ObjectID): boolean {
    if (playerIndex < 0 || playerIndex >= MAX_PLAYER_COUNT) return false

    return isInList(this.m_finishedSpecialPowers[playerIndex]!, completedPower, removeFromList, sourceObj)
  }
  /** Determine whether an upgrade has been completed */
  isUpgradeComplete(playerIndex: number, upgrade: string, removeFromList: boolean, sourceObj: ObjectID): boolean {
    if (playerIndex < 0 || playerIndex >= MAX_PLAYER_COUNT) return false

    return isInList(this.m_completedUpgrades[playerIndex]!, upgrade, removeFromList, sourceObj)
  }
  /** Determine whether a science has been chosen */
  isScienceAcquired(playerIndex: number, science: ScienceType, removeFromList: boolean): boolean {
    if (playerIndex < 0 || playerIndex >= MAX_PLAYER_COUNT) return false

    const specialList = this.m_acquiredSciences[playerIndex]!
    const it = specialList.indexOf(science)
    if (it !== -1) {
      if (removeFromList) {
        specialList.splice(it, 1)
      }
      return true
    }

    return false
  }
  /** if the object has a specified topple direction, change it to direction. Otherwise add it to the list. */
  setToppleDirection(objectName: string, direction: Coord3D | null): void {
    if (objectName === '') {
      return
    }

    const it = this.m_toppleDirections.findIndex(pair => pair[0] === objectName)
    if (it !== -1) {
      if (direction) {
        this.m_toppleDirections[it]![1].set(direction)
      } else {
        this.m_toppleDirections.splice(it, 1)
      }
      return
    }

    this.m_toppleDirections.unshift([objectName, direction!.clone()])
  }
  /** if the object is named and has a specified topple direction, topple adjust direction to reflect it. */
  adjustToppleDirection(object: Object | null, direction: Coord2D | null): void {
    if (!(object && direction)) {
      return
    }

    const dir = new Coord3D()
    dir.x = direction.x
    dir.y = direction.y
    this.adjustToppleDirection_Object_Coord3D(object, dir)
    direction.x = dir.x
    direction.y = dir.y
  }
  /** if the object is named and has a specified topple direction, topple adjust direction to reflect it. */
  adjustToppleDirection_Object_Coord3D(object: Object | null, direction: Coord3D | null): void {
    const objName = object!.getName()
    if (objName === '' || !direction) {
      return
    }

    // this one *MAY* have a specified topple direction
    for (const it of this.m_toppleDirections) {
      if (it[0] === objName) {
        direction.set(it[1])
        direction.normalize()
        return
      }
    }
  }
  findScriptByName(scriptName: string): Script | null { return this.findScript(scriptName) }
  getBreezeInfo(): BreezeInfo { return this.m_breezeInfo }
  isTimeFrozenScript(): boolean {
    return this.m_freezeByScript
  }
  doFreezeTime(): void {
    this.m_freezeByScript = true
  }
  doUnfreezeTime(): void {
    this.m_freezeByScript = false
  }
  clearTeamFlags(): void {
    this.clearFlag('USA Team is Building')
    this.clearFlag('USA Air Team Is Building')
    this.clearFlag('USA Inf Team Is Building')
    this.clearFlag('China Team is Building')
    this.clearFlag('China Air Team Is Building')
    this.clearFlag('China Inf Team Is Building')
    this.clearFlag('GLA Team is Building')
    this.clearFlag('GLA Inf Team is Building')
  }
  clearFlag(name: string): void {
    for (let j = 0; j < MAX_PLAYER_COUNT; j++) {
      const modName = `${name}${j}`
      // Note - flags start at 1.  0 means not assigned.
      for (let i = 1; i < this.m_numFlags; i++) {
        if (modName === this.m_flags[i]!.name) {
          this.m_flags[i]!.value = false
        }
      }
    }
  }
  getFade(): ScriptEngine_TFade { return this.m_fade }
  getFadeValue(): number { return this.m_curFadeValue }
  setCurrentTrackName(a: string): void { this.m_currentTrackName = a }
  getGlobalDifficulty(): GameDifficulty { return this.m_gameDifficulty }
  setGlobalDifficulty(difficulty: GameDifficulty): void {
    this.m_gameDifficulty = difficulty
  }
  /** Returns the default attack priority info.  Never returns null. */
  getDefaultAttackInfo(): AttackPriorityInfo {
    // Note - m_attackPriorityInfo[0] is the default info, with an empty name.
    return this.m_attackPriorityInfo[0]!
  }
  /** Returns the named attack info, if non-existent returns default attack priority info. Never returns null. */
  getAttackInfo(name: string): AttackPriorityInfo {
    for (let i = 1; i < this.m_numAttackInfo; i++) {
      if (this.m_attackPriorityInfo[i]!.getName() === name) {
        return this.m_attackPriorityInfo[i]!
      }
    }
    // Note - m_attackPriorityInfo[0] is the default info, with an empty name.
    return this.m_attackPriorityInfo[0]!
  }
  /** Gets a counter */
  getCounter(counterName: string): TCounter | null {
    for (let i = 1; i < this.m_numCounters; i++) {
      if (counterName === this.m_counters[i]!.name) {
        return this.m_counters[i]!
      }
    }
    return null
  }
  createNamedMapReveal(revealName: string, waypointName: string, radiusToReveal: number, playerName: string): void {
    // Will fail if there's already one in existence of the same name.
    for (const it of this.m_namedReveals) {
      if (it.m_revealName === revealName) {
        return
      }
    }

    const reveal = new NamedReveal()
    reveal.m_playerName = playerName
    reveal.m_radiusToReveal = radiusToReveal
    reveal.m_revealName = revealName
    reveal.m_waypointName = waypointName

    this.m_namedReveals.push(reveal)
  }
  doNamedMapReveal(revealName: string): void {
    const reveal = this.m_namedReveals.find(it => it.m_revealName === revealName)

    if (!reveal) {
      return
    }

    const way = G.TheTerrainLogic!.getWaypointByName(reveal.m_waypointName)
    if (!way) {
      return
    }

    const player = this.getPlayerFromAsciiString(reveal.m_playerName)
    if (!player) {
      return
    }

    const pos = way.getLocation()!

    for (const each of together(player)) G.ThePartitionManager!.doShroudReveal(pos.x, pos.y, reveal.m_radiusToReveal, each.getPlayerMask())
  }
  undoNamedMapReveal(revealName: string): void {
    const reveal = this.m_namedReveals.find(it => it.m_revealName === revealName)

    if (!reveal) {
      return
    }

    const way = G.TheTerrainLogic!.getWaypointByName(reveal.m_waypointName)
    if (!way) {
      return
    }

    const player = this.getPlayerFromAsciiString(reveal.m_playerName)
    if (!player) {
      return
    }

    const pos = way.getLocation()!

    for (const each of together(player)) G.ThePartitionManager!.undoShroudReveal(pos.x, pos.y, reveal.m_radiusToReveal, each.getPlayerMask())
  }
  removeNamedMapReveal(revealName: string): void {
    const it = this.m_namedReveals.findIndex(reveal => reveal.m_revealName === revealName)
    if (it !== -1) {
      this.m_namedReveals.splice(it, 1)
    }
  }
  getObjectCount(playerIndex: number, objectTypeName: string): number {
    if (!together(G.ThePlayerList!.getNthPlayer(playerIndex)!).some(it => it.isPlayerActive())) {
      // Inactive players should always pretend they have 0 objects.
      return 0
    }

    return this.m_objectCounts[playerIndex]!.get(objectTypeName) ?? 0
  }
  setObjectCount(playerIndex: number, objectTypeName: string, newCount: number): void {
    // Don't really need inactive player checks here.

    this.m_objectCounts[playerIndex]!.set(objectTypeName, newCount)
  }
  /** Fills the named object cache initally. */
  createNamedCache(): void {
    this.m_namedObjects.length = 0

    if (!G.TheGameLogic) {
      return
    }
    let pObj = G.TheGameLogic.getFirstObject()

    while (pObj) {
      if (pObj.getName() !== '') {
        this.m_namedObjects.push([pObj.getName(), pObj])
      }
      pObj = pObj.getNextObject()
    }
  }
  crc(xfer: Xfer): void {}
  /**
   * Version Info:
   * 1: Initial version
   * 2: Added m_namedReveals and m_allObjectTypeLists (CBD)
   * 3: Added m_objectsShouldReceiveDifficultyBonus (JKMCD)
   * 4: current music track info
   * 5: add ChooseVictimAlwaysUsesNormal
   */
  xfer(xfer: Xfer): void {
    let i: number

    // version
    const currentVersion = 5
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // sequential script count and data
    const sequentialScriptCount = ref(this.m_sequentialScripts.length & 0xffff)
    xfer.xferUnsignedShort(sequentialScriptCount)
    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      // save each element
      for (const sequentialScript of this.m_sequentialScripts) {
        // xfer data
        xfer.xferSnapshot(sequentialScript)
      }
    } else {
      // this list should be empty on loading
      if (this.m_sequentialScripts.length !== 0) {
        throw new Error('SC_INVALID_DATA')
      }

      // read each entry
      for (let i = 0; i < sequentialScriptCount.value; ++i) {
        // allocate new sequential script and put on our list
        const sequentialScript = new SequentialScript()

        // tie to our list
        this.m_sequentialScripts.push(sequentialScript)

        // xfer data
        xfer.xferSnapshot(sequentialScript)
      }
    }

    // counters
    const countersSize = ref(this.m_numCounters & 0xffff)
    xfer.xferUnsignedShort(countersSize)
    if (countersSize.value > MAX_SCRIPT_NAMES) {
      throw new Error('SC_INVALID_DATA')
    }
    for (i = 0; i < countersSize.value; ++i) {
      // value
      xfer.xferInt(refTo(this.m_counters[i] ??= new TCounter(), 'value'))

      // name
      xfer.xferAsciiString(refTo(this.m_counters[i]!, 'name'))

      // countdown timer
      xfer.xferBool(refTo(this.m_counters[i]!, 'isCountdownTimer'))
    }

    // num counters
    xfer.xferInt(refTo(this, 'm_numCounters'))

    // flags
    const flagsSize = ref(this.m_numFlags & 0xffff)
    xfer.xferUnsignedShort(flagsSize)
    if (flagsSize.value > MAX_SCRIPT_NAMES) {
      throw new Error('SC_INVALID_DATA')
    }
    for (i = 0; i < flagsSize.value; ++i) {
      // value
      xfer.xferBool(refTo(this.m_flags[i] ??= new TFlag(), 'value'))

      // name
      xfer.xferAsciiString(refTo(this.m_flags[i]!, 'name'))
    }

    // num flags
    xfer.xferInt(refTo(this, 'm_numFlags'))

    // attack priority info
    const attackPriorityInfoSize = ref(this.m_numAttackInfo & 0xffff)
    xfer.xferUnsignedShort(attackPriorityInfoSize)
    if (attackPriorityInfoSize.value > MAX_SCRIPT_NAMES) {
      throw new Error('SC_INVALID_DATA')
    }
    for (i = 0; i < attackPriorityInfoSize.value; ++i) {
      // xfer each data
      xfer.xferSnapshot(this.m_attackPriorityInfo[i] ??= new AttackPriorityInfo())
    }

    // num attack info
    xfer.xferInt(refTo(this, 'm_numAttackInfo'))

    // end game timers
    xfer.xferInt(refTo(this, 'm_endGameTimer'))
    xfer.xferInt(refTo(this, 'm_closeWindowTimer'))

    // named objects
    const namedObjectsCount = ref(this.m_namedObjects.length & 0xffff)
    xfer.xferUnsignedShort(namedObjectsCount)
    const namedObjectName = ref('')
    let obj: Object | null
    const objectID = ref<number>(0)
    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      // iterate elemnts
      for (const it of this.m_namedObjects) {
        // write name
        namedObjectName.value = it[0]
        xfer.xferAsciiString(namedObjectName)

        // write object id (note that object may be NULL)
        obj = it[1]
        objectID.value = obj ? obj.getID() : ObjectID.INVALID_ID
        xfer.xferObjectID(objectID)
      }
    } else {
      //
      // list should be empty, it is legal for it to not be empty at this point
      // according to John M., so we're clearing it now
      //
      this.m_namedObjects.length = 0

      // read each element
      for (let i = 0; i < namedObjectsCount.value; ++i) {
        // read name
        xfer.xferAsciiString(namedObjectName)

        // read object id and turn into object pointer
        xfer.xferObjectID(objectID)
        obj = G.TheGameLogic!.findObjectByID(objectID.value)
        if (obj === null && objectID.value !== ObjectID.INVALID_ID) {
          throw new Error('SC_INVALID_DATA')
        }

        // assign
        this.m_namedObjects.push([namedObjectName.value, obj])
      }
    }

    // first update
    xfer.xferBool(refTo(this, 'm_firstUpdate'))

    // trade (this needs a better descriptive name (CBD)
    xfer.xferUser_Ref(refTo(this, 'm_fade'), XferType.Enum)

    // min fade
    xfer.xferReal(refTo(this, 'm_minFade'))

    // max fade
    xfer.xferReal(refTo(this, 'm_maxFade'))

    // curr fade value
    xfer.xferReal(refTo(this, 'm_curFadeValue'))

    // current fade frame
    xfer.xferInt(refTo(this, 'm_curFadeFrame'))

    // fade frames increase
    xfer.xferInt(refTo(this, 'm_fadeFramesIncrease'))

    // fade frames hold
    xfer.xferInt(refTo(this, 'm_fadeFramesHold'))

    // fade frames decrease
    xfer.xferInt(refTo(this, 'm_fadeFramesDecrease'))

    // complete video
    xferListAsciiString(xfer, this.m_completedVideo)

    // testing speech
    xferListAsciiStringUINT(xfer, this.m_testingSpeech)

    // testing audio
    xferListAsciiStringUINT(xfer, this.m_testingAudio)

    // ui interactions
    xferListAsciiString(xfer, this.m_uiInteractions)

    // triggered special powers
    const triggeredSpecialPowersSize = ref<number>(xfer.m_players)
    xfer.xferUnsignedShort(triggeredSpecialPowersSize)
    if (triggeredSpecialPowersSize.value !== xfer.m_players) {
      throw new Error('SC_INVALID_DATA')
    }
    for (i = 0; i < triggeredSpecialPowersSize.value; ++i) xferListAsciiStringObjectID(xfer, this.m_triggeredSpecialPowers[i]!)

    // midway special powers
    const midwaySpecialPowersSize = ref<number>(xfer.m_players)
    xfer.xferUnsignedShort(midwaySpecialPowersSize)
    if (midwaySpecialPowersSize.value !== xfer.m_players) {
      throw new Error('SC_INVALID_DATA')
    }
    for (i = 0; i < midwaySpecialPowersSize.value; ++i) xferListAsciiStringObjectID(xfer, this.m_midwaySpecialPowers[i]!)

    // finished special powers
    const finishedSpecialPowersSize = ref<number>(xfer.m_players)
    xfer.xferUnsignedShort(finishedSpecialPowersSize)
    if (finishedSpecialPowersSize.value !== xfer.m_players) {
      throw new Error('SC_INVALID_DATA')
    }
    for (i = 0; i < finishedSpecialPowersSize.value; ++i) xferListAsciiStringObjectID(xfer, this.m_finishedSpecialPowers[i]!)

    // completed upgrades
    const completedUpgradesSize = ref<number>(xfer.m_players)
    xfer.xferUnsignedShort(completedUpgradesSize)
    if (completedUpgradesSize.value !== xfer.m_players) {
      throw new Error('SC_INVALID_DATA')
    }
    for (i = 0; i < completedUpgradesSize.value; ++i) xferListAsciiStringObjectID(xfer, this.m_completedUpgrades[i]!)

    // acquired sciences
    const acquiredSciencesSize = ref<number>(xfer.m_players)
    xfer.xferUnsignedShort(acquiredSciencesSize)
    if (acquiredSciencesSize.value !== xfer.m_players) {
      throw new Error('SC_INVALID_DATA')
    }
    for (i = 0; i < acquiredSciencesSize.value; ++i) xfer.xferScienceVec(this.m_acquiredSciences[i]!)

    // topple directions
    xferListAsciiStringCoord3D(xfer, this.m_toppleDirections)

    // breeze info
    xfer.xferReal(refTo(this.m_breezeInfo, 'm_direction'))
    xfer.xferReal(refTo(this.m_breezeInfo.m_directionVec, 'x'))
    xfer.xferReal(refTo(this.m_breezeInfo.m_directionVec, 'y'))
    xfer.xferReal(refTo(this.m_breezeInfo, 'm_intensity'))
    xfer.xferReal(refTo(this.m_breezeInfo, 'm_lean'))
    xfer.xferReal(refTo(this.m_breezeInfo, 'm_randomness'))
    xfer.xferShort(refTo(this.m_breezeInfo, 'm_breezePeriod'))
    xfer.xferShort(refTo(this.m_breezeInfo, 'm_breezeVersion'))

    // game difficulty
    xfer.xferUser_Ref(refTo(this, 'm_gameDifficulty'), XferType.Enum)

    // freeze by script
    xfer.xferBool(refTo(this, 'm_freezeByScript'))

    // version 2
    if (version.value >= 2) {
      // number of entries in named reveals
      const namedRevealCount = ref(this.m_namedReveals.length & 0xffff)
      xfer.xferUnsignedShort(namedRevealCount)

      // named reveal data
      if (xfer.getXferMode() === XferMode.XFER_SAVE) {
        // iterate vector
        for (const it of this.m_namedReveals) {
          // name
          xfer.xferAsciiString(refTo(it, 'm_revealName'))

          // waypoint name
          xfer.xferAsciiString(refTo(it, 'm_waypointName'))

          // radius
          xfer.xferReal(refTo(it, 'm_radiusToReveal'))

          // player name
          xfer.xferAsciiString(refTo(it, 'm_playerName'))
        }
      } else {
        // the vector should be emtpy now
        if (this.m_namedReveals.length !== 0) {
          throw new Error('SC_INVALID_DATA')
        }

        // read all entries
        for (let i = 0; i < namedRevealCount.value; ++i) {
          const reveal = new NamedReveal()

          // read name
          xfer.xferAsciiString(refTo(reveal, 'm_revealName'))

          // read waypoint name
          xfer.xferAsciiString(refTo(reveal, 'm_waypointName'))

          // read radius
          xfer.xferReal(refTo(reveal, 'm_radiusToReveal'))

          // read player name
          xfer.xferAsciiString(refTo(reveal, 'm_playerName'))

          // put on list
          this.m_namedReveals.push(reveal)
        }
      }

      // all object type lists size
      const allObjectTypesCount = ref(this.m_allObjectTypeLists.length & 0xffff)
      xfer.xferUnsignedShort(allObjectTypesCount)

      // all object type lists data
      if (xfer.getXferMode() === XferMode.XFER_SAVE) {
        // iterate list
        for (const objectTypes of this.m_allObjectTypeLists) {
          // save object types
          xfer.xferSnapshot(objectTypes)
        }
      } else {
        // sanity, the list should be empty now
        if (this.m_allObjectTypeLists.length !== 0) {
          throw new Error('SC_INVALID_DATA')
        }

        // read all data
        for (let i = 0; i < allObjectTypesCount.value; ++i) {
          // allocate a new object types
          const objectTypes = new ObjectTypes()

          // xfer object types data
          xfer.xferSnapshot(objectTypes)

          // put on list
          this.m_allObjectTypeLists.push(objectTypes)
        }
      }
    }

    if (version.value >= 3) {
      xfer.xferBool(refTo(this, 'm_objectsShouldReceiveDifficultyBonus'))
    } else {
      this.m_objectsShouldReceiveDifficultyBonus = true
    }

    if (version.value >= 4) {
      xfer.xferAsciiString(refTo(this, 'm_currentTrackName'))
    }

    if (version.value >= 5) {
      xfer.xferBool(refTo(this, 'm_ChooseVictimAlwaysUsesNormal'))
    } else {
      this.m_ChooseVictimAlwaysUsesNormal = false
    }

    if (xfer.getXferMode() === XferMode.XFER_LOAD) {
      // We are doing a load.  If there is no fade active, do a black fade in to start.
      if (this.m_fade === ScriptEngine_TFade.FADE_NONE) {
        this.m_fade = ScriptEngine_TFade.FADE_MULTIPLY // default to a fade in from black.
        this.m_curFadeFrame = 0
        this.m_minFade = 1
        this.m_maxFade = 0
        this.m_fadeFramesIncrease = 0
        this.m_fadeFramesHold = 0
        this.m_fadeFramesDecrease = FRAMES_TO_FADE_IN_AT_START
        this.m_curFadeValue = 0
      }
    }
  }
  loadPostProcess(): void {
    // Now that we've loaded everything, go through and set them all back in sync with what we
    // currently think they should be.
    G.TheScriptActions!.doEnableOrDisableObjectDifficultyBonuses(this.m_objectsShouldReceiveDifficultyBonus)

    if (this.m_currentTrackName !== '') {
      const event = new AudioEventRTS(this.m_currentTrackName)
      event.setPlayerIndex(G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex())
      G.TheAudio!.addAudioEvent(event)
    }
  }
  /** Allocates a counter, if this name doesn't exist. */
  allocateCounter(name: string): number {
    // Note - counters start at 1.  0 means not assigned.
    for (let i = 1; i < this.m_numCounters; i++) {
      if (name === this.m_counters[i]!.name) {
        return i
      }
    }
    if (this.m_numCounters < MAX_SCRIPT_NAMES) {
      ;(this.m_counters[this.m_numCounters] ??= new TCounter()).name = name
      const i = this.m_numCounters
      this.m_numCounters++
      return i
    }
    return 0 // Shouldn't ever happen.
  }
  /** Allocates a flag, if this name doesn't exist. */
  allocateFlag(name: string): number {
    // Note - flags start at 1.  0 means not assigned.
    for (let i = 1; i < this.m_numFlags; i++) {
      if (name === this.m_flags[i]!.name) {
        return i
      }
    }
    if (this.m_numFlags < MAX_SCRIPT_NAMES) {
      ;(this.m_flags[this.m_numFlags] ??= new TFlag()).name = name
      const i = this.m_numFlags
      this.m_numFlags++
      return i
    }
    return 0 // Shouldn't ever happen.
  }
  /** Execute a linked list of scripts */
  executeScripts(pScriptHead: Script | null): void {
    // Evaluate the scripts.
    for (let pCurScript = pScriptHead; pCurScript; pCurScript = pCurScript.getNext()) {
      if (pCurScript.isSubroutine()) {
        continue // Don't execute subroutines, except when called by other scripts.
      }
      this.executeScript(pCurScript)
    }
  }
  /** Executes a script. */
  executeScript(pScript: Script): void {
    // If script is not active, return.
    if (!pScript.isActive()) {
      return
    }
    let difficulty = this.getGlobalDifficulty()
    if (this.m_currentPlayer) {
      difficulty = this.m_currentPlayer.getPlayerDifficulty()
    }
    // If script doesn't match difficulty level, return.
    switch (difficulty) {
      case GameDifficulty.DIFFICULTY_EASY: if (!pScript.isEasy()) return; break
      case GameDifficulty.DIFFICULTY_NORMAL: if (!pScript.isNormal()) return; break
      case GameDifficulty.DIFFICULTY_HARD: if (!pScript.isHard()) return; break
    }
    // If we are doing peridic evaluation, check the frame.
    if (G.TheGameLogic!.getFrame() < pScript.getFrameToEvaluate()) {
      return
    }
    const delaySeconds = pScript.getDelayEvalSeconds()

    if (delaySeconds > 0) {
      pScript.setFrameToEvaluate((G.TheGameLogic!.getFrame() + Math.imul(delaySeconds, LOGICFRAMES_PER_SECOND)) >>> 0)
    }

    const pSavConditionTeam = this.m_conditionTeam
    let pProto: TeamPrototype | null = null

    if (pScript.getConditionTeamName() !== '') {
      pProto = G.TheTeamFactory!.findTeamPrototype(pScript.getConditionTeamName())
    }

    if (pProto && pProto.countTeamInstances() > 0) {
      // We have a team referred to in the conditions.  Iterate over the instances of the team,
      // applying the script conditions (and possibly actions) to each instance of the team.
      for (let iter = pProto.getFirstItemIn_TeamInstanceList(); iter; iter = iter.dlink_next_TeamInstanceList()) {
        this.m_conditionTeam = iter
        // If conditions evaluate to true, execute actions.
        if (this.evaluateConditions(pScript)) {
          if (pScript.getAction()) {
            this.executeActions(pScript.getAction())
          }

          if (pScript.isOneShot()) {
            pScript.setActive(false)
          }
        } else if (pScript.getFalseAction()) {

          // Only do this is there are actually false actions.
          this.executeActions(pScript.getFalseAction())
        }
      }
    } else {
      this.m_conditionTeam = null
      // If conditions evaluate to true, execute actions.
      if (this.evaluateConditions(pScript)) {
        if (pScript.getAction()) {
          this.executeActions(pScript.getAction())
        }

        if (pScript.isOneShot()) {
          pScript.setActive(false)
        }
      } else if (pScript.getFalseAction()) {

        // Only do this is there are actually false actions.
        this.executeActions(pScript.getFalseAction())
        if (pScript.isOneShot()) {
          pScript.setActive(false)
        }
      }
    }

    this.m_conditionTeam = pSavConditionTeam
  }
  /** Locates a script by name. */
  findScript(name: string): Script | null {
    for (let i = 0; i < G.TheSidesList!.getNumSides(); i++) {
      const pSL = G.TheSidesList!.getSideInfo(i)!.getScriptList()
      if (pSL === null) continue
      for (let pScr = pSL.getScript(); pScr; pScr = pScr.getNext()) {
        if (name === pScr.getName()) {
          return pScr
        }
      }
      for (let pGroup = pSL.getScriptGroup(); pGroup; pGroup = pGroup.getNext()) {
        for (let pScr = pGroup.getScript(); pScr; pScr = pScr.getNext()) {
          if (name === pScr.getName()) {
            return pScr
          }
        }
      }
    }
    return null // Shouldn't ever happen.
  }
  /** Locates a group by name. */
  findGroup(name: string): ScriptGroup | null {
    for (let i = 0; i < G.TheSidesList!.getNumSides(); i++) {
      const pSL = G.TheSidesList!.getSideInfo(i)!.getScriptList()
      if (pSL === null) continue
      for (let pGroup = pSL.getScriptGroup(); pGroup; pGroup = pGroup.getNext()) {
        if (pGroup.getName() === name) {
          return pGroup
        }
      }
    }
    return null // Shouldn't ever happen.
  }
  setSway(pAction: ScriptAction): void {
    this.m_breezeInfo.m_breezeVersion = ((this.m_breezeInfo.m_breezeVersion + 1) << 16) >> 16
    this.m_breezeInfo.m_direction = pAction.getParameter(0)!.getReal()
    this.m_breezeInfo.m_directionVec.x = Sin(this.m_breezeInfo.m_direction)
    this.m_breezeInfo.m_directionVec.y = Cos(this.m_breezeInfo.m_direction)
    this.m_breezeInfo.m_intensity = pAction.getParameter(1)!.getReal()
    this.m_breezeInfo.m_lean = pAction.getParameter(2)!.getReal()
    this.m_breezeInfo.m_breezePeriod = (pAction.getParameter(3)!.getInt() << 16) >> 16
    if (this.m_breezeInfo.m_breezePeriod < 1) this.m_breezeInfo.m_breezePeriod = 1
    this.m_breezeInfo.m_randomness = pAction.getParameter(4)!.getReal()
  }
  /** Sets a counter. */
  setCounter(pAction: ScriptAction): void {
    let counterNdx = pAction.getParameter(0)!.getInt()
    if (counterNdx === 0) {
      counterNdx = this.allocateCounter(pAction.getParameter(0)!.getString())
      pAction.getParameter(0)!.friend_setInt(counterNdx)
    }
    const value = pAction.getParameter(1)!.getInt()
    this.m_counters[counterNdx]!.value = value
  }
  /** Adds to a counter. */
  addCounter(pAction: ScriptAction): void {
    const value = pAction.getParameter(0)!.getInt()
    let counterNdx = pAction.getParameter(1)!.getInt()
    if (counterNdx === 0) {
      counterNdx = this.allocateCounter(pAction.getParameter(1)!.getString())
      pAction.getParameter(1)!.friend_setInt(counterNdx)
    }
    this.m_counters[counterNdx]!.value = (this.m_counters[counterNdx]!.value + value) | 0
  }
  /** Subtracts from a counter. */
  subCounter(pAction: ScriptAction): void {
    const value = pAction.getParameter(0)!.getInt()
    let counterNdx = pAction.getParameter(1)!.getInt()
    if (counterNdx === 0) {
      counterNdx = this.allocateCounter(pAction.getParameter(1)!.getString())
      pAction.getParameter(1)!.friend_setInt(counterNdx)
    }
    this.m_counters[counterNdx]!.value = (this.m_counters[counterNdx]!.value - value) | 0
  }
  /** Sets a fade. */
  setFade(pAction: ScriptAction): void {
    switch (pAction.getActionType()) {
      default: this.m_fade = ScriptEngine_TFade.FADE_NONE; return
      case ScriptAction_ScriptActionType.CAMERA_FADE_ADD: this.m_fade = ScriptEngine_TFade.FADE_ADD; break
      case ScriptAction_ScriptActionType.CAMERA_FADE_SUBTRACT: this.m_fade = ScriptEngine_TFade.FADE_SUBTRACT; break
      case ScriptAction_ScriptActionType.CAMERA_FADE_SATURATE: this.m_fade = ScriptEngine_TFade.FADE_SATURATE; break
      case ScriptAction_ScriptActionType.CAMERA_FADE_MULTIPLY: this.m_fade = ScriptEngine_TFade.FADE_MULTIPLY; break
    }
    this.m_curFadeFrame = 0
    this.m_minFade = pAction.getParameter(0)!.getReal()
    this.m_maxFade = pAction.getParameter(1)!.getReal()
    this.m_fadeFramesIncrease = pAction.getParameter(2)!.getInt()
    this.m_fadeFramesHold = pAction.getParameter(3)!.getInt()
    this.m_fadeFramesDecrease = pAction.getParameter(4)!.getInt()
    this.m_curFadeValue = this.m_minFade
    if (this.m_fadeFramesIncrease === 0) {
      this.updateFades()
    }
  }
  /** Sets a flag */
  setFlag(pAction: ScriptAction): void {
    let flagNdx = pAction.getParameter(0)!.getInt()
    if (flagNdx === 0) {
      flagNdx = this.allocateFlag(pAction.getParameter(0)!.getString())
      pAction.getParameter(0)!.friend_setInt(flagNdx)
    }
    const value = pAction.getParameter(1)!.getInt() !== 0
    this.m_flags[flagNdx]!.value = value
  }
  /** Stops a timer. */
  pauseTimer(pAction: ScriptAction): void {
    let counterNdx = pAction.getParameter(0)!.getInt()
    if (counterNdx === 0) {
      counterNdx = this.allocateCounter(pAction.getParameter(0)!.getString())
      pAction.getParameter(0)!.friend_setInt(counterNdx)
    }
    this.m_counters[counterNdx]!.isCountdownTimer = false
  }
  /** Restarts a timer. */
  restartTimer(pAction: ScriptAction): void {
    let counterNdx = pAction.getParameter(0)!.getInt()
    if (counterNdx === 0) {
      counterNdx = this.allocateCounter(pAction.getParameter(0)!.getString())
      pAction.getParameter(0)!.friend_setInt(counterNdx)
    }
    if (this.m_counters[counterNdx]!.value > 0) {
      this.m_counters[counterNdx]!.isCountdownTimer = true
    }
  }
  /** Starts a timer. */
  setTimer(pAction: ScriptAction, millisecondTimer: boolean, random: boolean): void {
    let counterNdx = pAction.getParameter(0)!.getInt()
    if (counterNdx === 0) {
      counterNdx = this.allocateCounter(pAction.getParameter(0)!.getString())
      pAction.getParameter(0)!.friend_setInt(counterNdx)
    }
    if (millisecondTimer) {
      let value = pAction.getParameter(1)!.getReal()
      if (random) {
        const randomValue = pAction.getParameter(2)!.getReal()
        // The integer generator, also here: the fractions of both seconds are cut off.
        value = fround(GameLogicRandomValue(REAL_TO_INT(value), REAL_TO_INT(randomValue)))
      }
      this.m_counters[counterNdx]!.value = REAL_TO_INT_CEIL(ConvertDurationFromMsecsToFrames(fround(value * 1000)))
    } else {
      let value = pAction.getParameter(1)!.getInt()
      if (random) {
        const randomValue = pAction.getParameter(2)!.getInt()
        value = GameLogicRandomValue(value, randomValue)
      }
      this.m_counters[counterNdx]!.value = value
    }
    this.m_counters[counterNdx]!.isCountdownTimer = true
  }
  /** adjusts a timer. */
  adjustTimer(pAction: ScriptAction, millisecondTimer: boolean, add: boolean): void {
    let counterNdx = pAction.getParameter(1)!.getInt()
    if (counterNdx === 0) {
      counterNdx = this.allocateCounter(pAction.getParameter(1)!.getString())
      pAction.getParameter(1)!.friend_setInt(counterNdx)
    }
    if (millisecondTimer) {
      let value = pAction.getParameter(0)!.getReal()
      if (!add) value = -value
      this.m_counters[counterNdx]!.value = (this.m_counters[counterNdx]!.value + REAL_TO_INT_CEIL(ConvertDurationFromMsecsToFrames(fround(value * 1000)))) | 0
    } else {
      let value = pAction.getParameter(0)!.getInt()
      if (!add) value = -value | 0
      this.m_counters[counterNdx]!.value = (this.m_counters[counterNdx]!.value + value) | 0
    }
  }
  /** Enables a script or group. */
  enableScript(pAction: ScriptAction): void {
    const pGroup = this.findGroup(pAction.getParameter(0)!.getString())
    if (pGroup) {
      pGroup.setActive(true)
    }
    const pScript = this.findScript(pAction.getParameter(0)!.getString())
    if (pScript) {
      pScript.setActive(true)
    }
  }
  /** Enables a script or group. */
  disableScript(pAction: ScriptAction): void {
    const pScript = this.findScript(pAction.getParameter(0)!.getString())
    if (pScript) {
      pScript.setActive(false)
    }
    const pGroup = this.findGroup(pAction.getParameter(0)!.getString())
    if (pGroup) {
      pGroup.setActive(false)
    }
  }
  /** Executes a script subroutine. */
  callSubroutine(pAction: ScriptAction): void {
    const scriptName = pAction.getParameter(0)!.getString()
    const pGroup = this.findGroup(scriptName)
    if (pGroup) {
      if (pGroup.isSubroutine()) {
        if (pGroup.isActive()) {
          this.executeScripts(pGroup.getScript())
        }
      }
    } else {
      const pScript = this.findScript(scriptName)
      if (pScript !== null) {
        if (pScript.isSubroutine()) {
          this.executeScript(pScript)
        }
      }
    }
  }
  /**
   * Checks to see if any teams are referenced in the conditions, so we can properly
   * iterate over multiple teams.
   */
  checkConditionsForTeamNames(pScript: Script): void {
    let singletonTeamName = ''
    let multiTeamName = ''

    if (pScript.getDelayEvalSeconds() > 0) {
      // Offset by a random number of frames
      pScript.setFrameToEvaluate(GameLogicRandomValue(0, 2 * LOGICFRAMES_PER_SECOND))
    } else {
      pScript.setFrameToEvaluate(0)
    }

    for (let pOr = pScript.getOrCondition(); pOr; pOr = pOr.getNextOrCondition()) {
      for (let pCondition = pOr.getFirstAndCondition(); pCondition; pCondition = pCondition.getNext()) {
        for (let i = 0; i < pCondition.getNumParameters(); i++) {
          if (Parameter_ParameterType.TEAM === pCondition.getParameter(i)!.getParameterType()) {
            const teamName = pCondition.getParameter(i)!.getString()
            const proto = G.TheTeamFactory!.findTeamPrototype(teamName)
            if (proto === null) continue // Undefined team - don't bother.
            let singleton = proto.getIsSingleton()
            if (proto.getTemplateInfo()!.m_maxInstances < 2) {
              singleton = true
            }
            if (singleton) {
              singletonTeamName = teamName // Singleton team - use if it is the only one, but can have multiple of these.
            } else {
              if (multiTeamName === '') {
                multiTeamName = teamName // Use one multiply defined team.  Good.
              } else if (multiTeamName !== teamName) {
                // More than one multiply defined team - bad.
              }
            }
          }
        }
      }
    }
    if (multiTeamName === '') {
      if (singletonTeamName !== '') {
        pScript.setConditionTeamName(singletonTeamName)
      }
    } else {
      pScript.setConditionTeamName(multiTeamName)
    }
  }
  /** Evaluates a counter condition */
  evaluateCounter(pCondition: Condition): boolean {
    let counterNdx = pCondition.getParameter(0)!.getInt()
    if (counterNdx === 0) {
      counterNdx = this.allocateCounter(pCondition.getParameter(0)!.getString())
      pCondition.getParameter(0)!.friend_setInt(counterNdx)
    }
    const value = pCondition.getParameter(2)!.getInt()
    switch (pCondition.getParameter(1)!.getInt()) {
      case Parameter_LESS_THAN: return this.m_counters[counterNdx]!.value < value
      case Parameter_LESS_EQUAL: return this.m_counters[counterNdx]!.value <= value
      case Parameter_EQUAL: return this.m_counters[counterNdx]!.value === value
      case Parameter_GREATER_EQUAL: return this.m_counters[counterNdx]!.value >= value
      case Parameter_GREATER: return this.m_counters[counterNdx]!.value > value
      case Parameter_NOT_EQUAL: return this.m_counters[counterNdx]!.value !== value
    }
    return false
  }
  /** Evaluates a flag */
  evaluateFlag(pCondition: Condition): boolean {
    let flagNdx = pCondition.getParameter(0)!.getInt()
    if (flagNdx === 0) {
      flagNdx = this.allocateFlag(pCondition.getParameter(0)!.getString())
      pCondition.getParameter(0)!.friend_setInt(flagNdx)
    }
    const value = pCondition.getParameter(1)!.getInt()
    const boolVal = value !== 0
    const boolFlag = this.m_flags[flagNdx]!.value

    if (boolVal === boolFlag) {
      return true
    }

    for (const it of this.m_uiInteractions) {
      if (it === pCondition.getParameter(0)!.getString()) {
        // just return. This flag will be cleared up at the end of the ScriptEngine::update() call
        return true
      }
    }
    return false
  }
  /** Evaluates a timer */
  evaluateTimer(pCondition: Condition): boolean {
    let counterNdx = pCondition.getParameter(0)!.getInt()
    if (counterNdx === 0) {
      counterNdx = this.allocateCounter(pCondition.getParameter(0)!.getString())
      pCondition.getParameter(0)!.friend_setInt(counterNdx)
    }
    if (!this.m_counters[counterNdx]!.isCountdownTimer) {
      return false // Timer hasn't been started yet.
    }
    const value = this.m_counters[counterNdx]!.value
    // Timers decrement down to -1.
    return value < 1
  }
  /** Evaluates a condition */
  evaluateCondition(pCondition: Condition): boolean {
    switch (pCondition.getConditionType()) {
      default:
        return this.m_party ? this.m_party.evaluate(pCondition, () => G.TheScriptConditions!.evaluateCondition(pCondition)) : G.TheScriptConditions!.evaluateCondition(pCondition)
      case Condition_ConditionType.CONDITION_FALSE: return false
      case Condition_ConditionType.CONDITION_TRUE: return true
      case Condition_ConditionType.COUNTER: return this.evaluateCounter(pCondition)
      case Condition_ConditionType.FLAG: return this.evaluateFlag(pCondition)
      case Condition_ConditionType.TIMER_EXPIRED: return this.evaluateTimer(pCondition)
    }
  }
  /** Execute a linked list of actions */
  executeActions(pActionHead: ScriptAction | null): void {
    for (let pCurAction = pActionHead; pCurAction; pCurAction = pCurAction.getNext()) {
      switch (pCurAction.getActionType()) {
        default:
          if (this.m_party) this.m_party.act(pCurAction, () => G.TheScriptActions?.executeAction(pCurAction))
          else G.TheScriptActions?.executeAction(pCurAction)
          break
        case ScriptAction_ScriptActionType.SET_COUNTER: this.setCounter(pCurAction); break
        case ScriptAction_ScriptActionType.SET_TREE_SWAY: this.setSway(pCurAction); break
        case ScriptAction_ScriptActionType.INCREMENT_COUNTER: this.addCounter(pCurAction); break
        case ScriptAction_ScriptActionType.DECREMENT_COUNTER: this.subCounter(pCurAction); break
        case ScriptAction_ScriptActionType.SET_FLAG: this.setFlag(pCurAction); break
        case ScriptAction_ScriptActionType.STOP_TIMER: this.pauseTimer(pCurAction); break
        case ScriptAction_ScriptActionType.RESTART_TIMER: this.restartTimer(pCurAction); break
        case ScriptAction_ScriptActionType.SET_TIMER: this.setTimer(pCurAction, false, false); break
        case ScriptAction_ScriptActionType.SET_MILLISECOND_TIMER: this.setTimer(pCurAction, true, false); break
        case ScriptAction_ScriptActionType.SET_RANDOM_TIMER: this.setTimer(pCurAction, false, true); break
        case ScriptAction_ScriptActionType.SET_RANDOM_MSEC_TIMER: this.setTimer(pCurAction, true, true); break
        case ScriptAction_ScriptActionType.ADD_TO_MSEC_TIMER: this.adjustTimer(pCurAction, true, true); break
        case ScriptAction_ScriptActionType.SUB_FROM_MSEC_TIMER: this.adjustTimer(pCurAction, true, false); break
        case ScriptAction_ScriptActionType.ENABLE_SCRIPT: this.enableScript(pCurAction); break
        case ScriptAction_ScriptActionType.DISABLE_SCRIPT: this.disableScript(pCurAction); break
        case ScriptAction_ScriptActionType.CALL_SUBROUTINE: this.callSubroutine(pCurAction); break

        // Fade operations.
        case ScriptAction_ScriptActionType.CAMERA_FADE_ADD:
        case ScriptAction_ScriptActionType.CAMERA_FADE_SUBTRACT:
        case ScriptAction_ScriptActionType.CAMERA_FADE_SATURATE:
        case ScriptAction_ScriptActionType.CAMERA_FADE_MULTIPLY:
          this.setFade(pCurAction); break

        // Attack priority set operations.
        case ScriptAction_ScriptActionType.SET_ATTACK_PRIORITY_THING: this.setPriorityThing(pCurAction); break
        case ScriptAction_ScriptActionType.SET_ATTACK_PRIORITY_KIND_OF: this.setPriorityKind(pCurAction); break
        case ScriptAction_ScriptActionType.SET_DEFAULT_ATTACK_PRIORITY: this.setPriorityDefault(pCurAction); break

        case ScriptAction_ScriptActionType.NO_OP: /* just break. */ break
      }
    }
  }
  /** Sets an Attack Priority Set value for a thing */
  setPriorityThing(pAction: ScriptAction): void {
    const typeArgument = pAction.getParameter(1)!.getString()

    // Our argument could be an individual type, or a list name.
    const types = this.getObjectTypes(typeArgument)
    if (!types) {
      // Lookup failed, so it is just a single type

      // get thing template based from map object name
      const thingTemplate = G.TheThingFactory!.findTemplate(typeArgument)
      if (thingTemplate === null) {
        return
      }
      const info = this.findAttackInfo(pAction.getParameter(0)!.getString(), true)
      if (info === null) {
        return
      }
      info.setPriority(thingTemplate, pAction.getParameter(2)!.getInt())

      return
    } else {
      // Found a list by this name, so we have a bunch of things

      for (let typeIndex = 0; typeIndex < types.getListSize(); typeIndex++) {
        const thisTypeName = types.getNthInList(typeIndex)
        const thisType = G.TheThingFactory!.findTemplate(thisTypeName)
        if (thisType === null) {
          return
        }
        const info = this.findAttackInfo(pAction.getParameter(0)!.getString(), true)
        if (info === null) {
          return
        }
        info.setPriority(thisType, pAction.getParameter(2)!.getInt())
      }

      return
    }
  }
  /** Sets an Attack Priority Set value for all things of a particular kind. */
  setPriorityKind(pAction: ScriptAction): void {
    const info = this.findAttackInfo(pAction.getParameter(0)!.getString(), true)
    if (info === null) {
      return
    }
    const kind = pAction.getParameter(1)!.getInt() as KindOfType
    const priority = pAction.getParameter(2)!.getInt()
    for (let tTemplate = G.TheThingFactory!.firstTemplate(); tTemplate; tTemplate = tTemplate.friend_getNextTemplate()) {
      if (tTemplate.isKindOf(kind)) {
        info.setPriority(tTemplate, priority)
      }
    }
  }
  /** Sets an Attack Priority Set default value. */
  setPriorityDefault(pAction: ScriptAction): void {
    const info = this.findAttackInfo(pAction.getParameter(0)!.getString(), true)
    if (info === null) {
      return
    }
    info.friend_setDefaultPriority(pAction.getParameter(1)!.getInt())
  }
  /**
   * Removes an object types list from the list owned by the script engine, and then deletes the
   * associated item.
   */
  removeObjectTypes(typesToRemove: ObjectTypes | null): void {
    if (typesToRemove === null) {
      return
    }

    const it = this.m_allObjectTypeLists.indexOf(typesToRemove)

    if (it === -1) {
      return
    }

    // delete it.
    typesToRemove.destroy()

    // remove it from the main array of stuff
    this.m_allObjectTypeLists.splice(it, 1)
  }
  updateFades(): void {
    this.m_curFadeFrame++
    let fade = this.m_curFadeFrame
    let factor: number
    if (fade <= this.m_fadeFramesIncrease) {
      factor = fround(fround(this.m_curFadeFrame) / fround(this.m_fadeFramesIncrease))
      this.m_curFadeValue = fround(this.m_minFade + fround(factor * fround(this.m_maxFade - this.m_minFade)))
      return
    }
    fade = (fade - this.m_fadeFramesIncrease) | 0
    if (fade <= this.m_fadeFramesHold) {
      this.m_curFadeValue = this.m_maxFade
      return
    }
    fade = (fade - this.m_fadeFramesHold) | 0
    if (fade <= this.m_fadeFramesDecrease) {
      let divisor = (this.m_fadeFramesDecrease + 1) | 0
      if (divisor === 0) divisor = 1
      factor = fround(fround(fade) / fround(divisor))
      this.m_curFadeValue = fround(this.m_maxFade + fround(factor * fround(this.m_minFade - this.m_maxFade)))
      return
    }
    // time is up.
    this.m_fade = ScriptEngine_TFade.FADE_NONE
  }
  /** Finds a named attack info.  Note - may return null. */
  findAttackInfo(name: string, addIfNotFound: boolean): AttackPriorityInfo | null {
    // Note - m_attackPriorityInfo[0] is the default info, with an empty name.
    for (let i = 1; i < this.m_numAttackInfo; i++) {
      if (this.m_attackPriorityInfo[i]!.getName() === name) {
        return this.m_attackPriorityInfo[i]!
      }
    }
    if (addIfNotFound && this.m_numAttackInfo < MAX_SCRIPT_NAMES) {
      ;(this.m_attackPriorityInfo[this.m_numAttackInfo] ??= new AttackPriorityInfo()).friend_setName(name)
      this.m_numAttackInfo++
      return this.m_attackPriorityInfo[this.m_numAttackInfo - 1]!
    }
    return null
  }
  evaluateAndProgressAllSequentialScripts(): void {
    // The iterators of the C++ are places in the vector here. An action can take scripts out of it or append some while we walk: then `it` stands on another
    // script, as in the C++, or behind the end, where the C++ would read on.
    let it: number
    let lastIt = this.m_sequentialScripts.length

    let spinCount = 0
    for (it = 0; it < this.m_sequentialScripts.length; /* empty */) {
      if (it === lastIt) {
        ++spinCount
      } else {
        spinCount = 0
      }

      if (spinCount > MAX_SPIN_COUNT) {
        ++it
        continue
      }

      lastIt = it

      let itAdvanced = false

      const seqScript = this.m_sequentialScripts[it]!
      if (seqScript === null) {
        it = this.cleanupSequentialScript(it, false)
        continue
      }

      const team = seqScript.m_teamToExecOn
      const obj = G.TheGameLogic!.findObjectByID(seqScript.m_objectID)
      if (!(obj || team)) {
        it = this.cleanupSequentialScript(it, false)
        itAdvanced = true
        continue
      }
      this.m_currentPlayer = null
      if (obj) {
        this.m_currentPlayer = obj.getControllingPlayer()
      } else if (team) {
        this.m_currentPlayer = team.getControllingPlayer()
      }
      if (this.m_currentPlayer && !this.m_currentPlayer.isSkirmishAIPlayer()) {
        this.m_currentPlayer = null
      }

      const ai = obj ? obj.getAIUpdateInterface() : null
      let aigroup = team ? G.TheAI!.createGroup() : null
      if (aigroup) {
        team!.getTeamAsAIGroup(aigroup)
      }

      if (ai || aigroup) {
        if ((((ai && ai.isIdle()) || (aigroup && aigroup.isIdle())) && seqScript.m_framesToWait < 1) || seqScript.m_framesToWait === 0) {
          // Time to progress to the next task.
          if (seqScript.m_dontAdvanceInstruction) {
            seqScript.m_dontAdvanceInstruction = false
          } else {
            ++seqScript.m_currentInstruction
          }

          let instruction = seqScript.m_currentInstruction
          let action = seqScript.m_scriptToExecuteSequentially!.getAction()
          while (action && instruction) {
            --instruction
            action = action.getNext()
          }

          if (action) {
            this.m_conditionTeam = team
            this.m_conditionObject = obj
            seqScript.m_framesToWait = -1

            // Save off the next action
            const nextAction = action.getNext()
            action.setNextAction(null)
            if (action.getActionType() === ScriptAction_ScriptActionType.SKIRMISH_WAIT_FOR_COMMANDBUTTON_AVAILABLE_ALL) {
              if (!G.TheScriptConditions!.evaluateSkirmishCommandButtonIsReady(null, action.getParameter(1), action.getParameter(2), true)) {
                seqScript.m_dontAdvanceInstruction = true
              }
            } else if (action.getActionType() === ScriptAction_ScriptActionType.SKIRMISH_WAIT_FOR_COMMANDBUTTON_AVAILABLE_PARTIAL) {
              if (!G.TheScriptConditions!.evaluateSkirmishCommandButtonIsReady(null, action.getParameter(1), action.getParameter(2), false)) {
                seqScript.m_dontAdvanceInstruction = true
              }
            } else if (action.getActionType() === ScriptAction_ScriptActionType.TEAM_WAIT_FOR_NOT_CONTAINED_ALL) {
              if (G.TheScriptConditions!.evaluateTeamIsContained(action.getParameter(0), true)) {
                seqScript.m_dontAdvanceInstruction = true
              }
            } else if (action.getActionType() === ScriptAction_ScriptActionType.TEAM_WAIT_FOR_NOT_CONTAINED_PARTIAL) {
              if (G.TheScriptConditions!.evaluateTeamIsContained(action.getParameter(0), false)) {
                seqScript.m_dontAdvanceInstruction = true
              }
            } else {
              this.executeActions(action)
            }

            action.setNextAction(nextAction)

            // Check to see if executing our action told us to wait. If so, skip to the next Sequential script
            if (seqScript.m_dontAdvanceInstruction) {
              ++it
              itAdvanced = true
              continue
            }

            if (ai && ai.isIdle()) {
              // pretend like we've already advanced to allow multiple checks on this object this frame.
              itAdvanced = true
            } else if (team) {
              // attempt to rebuild the aigroup, as it probably expired during the action execution
              aigroup = team ? G.TheAI!.createGroup() : null
              team.getTeamAsAIGroup(aigroup)
            }

            if (aigroup && aigroup.isIdle()) {
              // pretend like we've already advanced to allow multiple checks on this object this frame.
              itAdvanced = true
            }

            if (itAdvanced) {
              // check to make sure they aren't dead.
              if (obj && obj.isEffectivelyDead()) {
                it = this.cleanupSequentialScript(it, true)
                continue
              }

              if (aigroup && aigroup.isGroupAiDead()) {
                it = this.cleanupSequentialScript(it, true)
                continue
              }
            }
          } else {
            if (seqScript.m_timesToLoop !== 0) {
              if (seqScript.m_timesToLoop !== -1) {
                --seqScript.m_timesToLoop
              }

              seqScript.m_framesToWait = -1
              this.appendSequentialScript(seqScript)
            }

            it = this.cleanupSequentialScript(it, false)
            itAdvanced = true
          }
        } else if (seqScript.m_framesToWait > 0) {
          --seqScript.m_framesToWait
        }
      }

      if (!itAdvanced) {
        ++it
      }
    }
    this.m_currentPlayer = null
  }
  cleanupSequentialScript(it: number, cleanDanglers: boolean): number {
    let seqScript = this.m_sequentialScripts[it] ?? null
    if (!seqScript) {
      return it
    }

    let scriptToDelete = seqScript
    if (cleanDanglers) {
      while (seqScript) {
        scriptToDelete = seqScript
        seqScript = seqScript.m_nextScriptInSequence
        scriptToDelete.destroy()
      }
      this.m_sequentialScripts[it] = null
    } else {
      // we want to make sure to not delete any dangling scripts.
      this.m_sequentialScripts[it] = scriptToDelete.m_nextScriptInSequence
      scriptToDelete.destroy()
    }

    if (this.m_sequentialScripts[it] === null) {
      this.m_sequentialScripts.splice(it, 1)
      return it
    }

    return it
  }
}

/**
 * Version Info:
 * 1: Initial version
 */
function xferListAsciiString(xfer: Xfer, list: string[]): void {
  // version
  const currentVersion = 1
  const version = ref<number>(currentVersion)
  xfer.xferVersion(version, currentVersion)

  // size of list
  const count = ref(list.length & 0xffff)
  xfer.xferUnsignedShort(count)

  // list data
  const string = ref('')
  if (xfer.getXferMode() === XferMode.XFER_SAVE) {
    // write each string
    for (const it of list) {
      string.value = it
      xfer.xferAsciiString(string)
    }
  } else {
    // this list should be empty upon loading
    if (list.length !== 0) {
      throw new Error('SC_INVALID_DATA')
    }

    // read each string
    for (let i = 0; i < count.value; ++i) {
      // read string
      xfer.xferAsciiString(string)

      // put on list
      list.push(string.value)
    }
  }
}

/**
 * Version Info:
 * 1: Initial version
 */
function xferListAsciiStringUINT(xfer: Xfer, list: [string, number][]): void {
  // version
  const currentVersion = 1
  const version = ref<number>(currentVersion)
  xfer.xferVersion(version, currentVersion)

  // size of list
  const count = ref(list.length & 0xffff)
  xfer.xferUnsignedShort(count)

  // list data
  const string = ref('')
  const unsignedIntData = ref(0)
  if (xfer.getXferMode() === XferMode.XFER_SAVE) {
    // write each string
    for (const it of list) {
      // string
      string.value = it[0]
      xfer.xferAsciiString(string)

      // unsigned int data
      unsignedIntData.value = it[1]
      xfer.xferUnsignedInt(unsignedIntData)
    }
  } else {
    // this list should be empty upon loading
    if (list.length !== 0) {
      throw new Error('SC_INVALID_DATA')
    }

    // read each string
    for (let i = 0; i < count.value; ++i) {
      // read string
      xfer.xferAsciiString(string)

      // read unsigned int data
      xfer.xferUnsignedInt(unsignedIntData)

      // put on list
      list.push([string.value, unsignedIntData.value])
    }
  }
}

/**
 * Version Info:
 * 1: Initial version
 */
function xferListAsciiStringObjectID(xfer: Xfer, list: [string, ObjectID][]): void {
  // version
  const currentVersion = 1
  const version = ref<number>(currentVersion)
  xfer.xferVersion(version, currentVersion)

  // size of list
  const count = ref(list.length & 0xffff)
  xfer.xferUnsignedShort(count)

  // list data
  const string = ref('')
  const objectID = ref<number>(0)
  if (xfer.getXferMode() === XferMode.XFER_SAVE) {
    // write each string
    for (const it of list) {
      // string
      string.value = it[0]
      xfer.xferAsciiString(string)

      // object id
      objectID.value = it[1]
      xfer.xferObjectID(objectID)
    }
  } else {
    // this list should be empty upon loading
    if (list.length !== 0) {
      throw new Error('SC_INVALID_DATA')
    }

    // read each string
    for (let i = 0; i < count.value; ++i) {
      // read string
      xfer.xferAsciiString(string)

      // read object id data
      xfer.xferObjectID(objectID)

      // put on list
      list.push([string.value, objectID.value])
    }
  }
}

/**
 * Version Info:
 * 1: Initial version
 */
function xferListAsciiStringCoord3D(xfer: Xfer, list: [string, Coord3D][]): void {
  // version
  const currentVersion = 1
  const version = ref<number>(currentVersion)
  xfer.xferVersion(version, currentVersion)

  // size of list
  const count = ref(list.length & 0xffff)
  xfer.xferUnsignedShort(count)

  // list data
  const string = ref('')
  const coord = new Coord3D()
  if (xfer.getXferMode() === XferMode.XFER_SAVE) {
    // write each string
    for (const it of list) {
      // string
      string.value = it[0]
      xfer.xferAsciiString(string)

      // coord
      coord.set(it[1])
      xfer.xferCoord3D(coord)
    }
  } else {
    // this list should be empty upon loading
    if (list.length !== 0) {
      throw new Error('SC_INVALID_DATA')
    }

    // read each string
    for (let i = 0; i < count.value; ++i) {
      // read string
      xfer.xferAsciiString(string)

      // read coord
      xfer.xferCoord3D(coord)

      // put on list
      list.push([string.value, coord.clone()])
    }
  }
}



/** What WorldBuilder shows of the actions and conditions, for which the game has no use. */
const TheTemplateFieldParseTable: readonly FieldParse<{ m_text: string }>[] = [
  ['InternalName', INI.parseAsciiString, null, 'm_text'],
  ['UIName', INI.parseAsciiString, null, 'm_text'],
  ['UIName2', INI.parseAsciiString, null, 'm_text'],
  ['HelpText', INI.parseAsciiString, null, 'm_text'],
  [null, null, null, 0], // keep this last
]
theTypeTable.ScriptAction = theTypeTable.ScriptCondition = ini => ini.initFromINI({ m_text: '' }, TheTemplateFieldParseTable)
