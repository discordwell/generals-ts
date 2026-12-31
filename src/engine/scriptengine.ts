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
  ActionTemplate, AudioEventRTS, Condition, ConditionTemplate, Condition_ConditionType, ConvertDurationFromMsecsToFrames, Coord2D, Coord3D, Cos, ENEMY_INNER_PERIMETER,
  ENEMY_OUTER_PERIMETER, EmissionVelocityTypeNames, EmissionVolumeTypeNames, type FieldParse, File, File_access, G, GameClientRandomVariable, GameDifficulty, GameLogicRandomValue,
  GameMessage_Type, INI, INILoadType, INI_MAX_CHARS_PER_LINE, INNER_PERIMETER, KindOfType, LOCAL_PLAYER, LOGICFRAMES_PER_SECOND, MAP_XY_FACTOR, MAX_KEYFRAMES, MAX_PLAYER_COUNT,
  MSEC_PER_LOGICFRAME_REAL, MY_INNER_PERIMETER, MY_OUTER_PERIMETER, NAMEKEY, OUTER_PERIMETER, Object, ObjectID, ObjectTypes, PI, Parameter_EQUAL, Parameter_GREATER,
  Parameter_GREATER_EQUAL, Parameter_LESS_EQUAL, Parameter_LESS_THAN, Parameter_NOT_EQUAL, Parameter_ParameterType, ParticlePriorityNames, ParticleShaderTypeNames, ParticleSystem,
  ParticleSystemInfo_EmissionVelocityType, ParticleSystemInfo_EmissionVolumeType, ParticleSystemTemplate, ParticleTypeNames, Player, PlayerType, PolygonTrigger, REAL_TO_INT,
  REAL_TO_INT_CEIL, REAL_TO_UNSIGNEDINT, RTS, type Ref, ScienceType, Script, ScriptAction, ScriptAction_ScriptActionType, ScriptEngine_MAX_ATTACK_PRIORITIES,
  ScriptEngine_MAX_COUNTERS, ScriptEngine_MAX_FLAGS, ScriptEngine_TFade, ScriptGroup, ScriptList, SequentialScript_START_INSTRUCTION, Sin, Snapshot, SubsystemInterface,
  TEAM_ID_INVALID, TEAM_THE_PLAYER, THE_PLAYER, THIS_OBJECT, THIS_PLAYER, THIS_PLAYER_ENEMY, THIS_TEAM, Team, TeamPrototype, Template, ThingTemplate, WindMotionNames, Xfer,
  XferMode, XferType, asciiBytes, format, ref, refTo, theTypeTable,
} from './all.ts'

/** What Windows gives a program that loads a library: its functions by name. */
export type HMODULE = { readonly [name: string]: ((...args: any[]) => any) | undefined }
/** The game has no debug window and no particle editor. Whoever has one gives it here. */
const LoadLibrary = (_name: string): HMODULE | null => null
const FreeLibrary = (_library: HMODULE): void => {}
const GetProcAddress = (library: HMODULE, name: string): ((...args: any[]) => any) | null => library[name] ?? null

/** The variables of the file. */
export const ScriptEngineFile = {
  // These are for debugger window
  st_LastCurrentFrame: 0,
  st_CurrentFrame: 0,
  st_CanAppCont: false,
  st_AppIsFast: false,
  st_DebugDLL: null as HMODULE | null,
  // These are for particle editor
  st_ParticleDLL: null as HMODULE | null,
  st_particleSystem: null as ParticleSystem | null,
  st_particleSystemNeedsStopping: false, // Set along with st_particleSystem if the particle system has infinite life
}

const MAX_SPIN_COUNT = 20
const FRAMES_TO_FADE_IN_AT_START = 33
const FORMAT_STRING = '%.2f'
const FORMAT_STRING_LEADING_STRING = '%s%.2f'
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
  readLists: (ScriptList | null)[] = Array.from({ length: 16 }, () => null)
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

const TheTemplateFieldParseTable: readonly FieldParse<Template>[] = [
  ['InternalName', INI.parseAsciiString, null, 'm_internalName'],
  ['UIName', INI.parseAsciiString, null, 'm_uiName'],
  ['UIName2', INI.parseAsciiString, null, 'm_uiName2'],
  ['HelpText', INI.parseAsciiString, null, 'm_helpText'],
  [null, null, null, 0], // keep this last
]

export class SequentialScript extends Snapshot {
  m_teamToExecOn: Team | null = null
  m_objectID: ObjectID = ObjectID.INVALID_ID
  m_scriptToExecuteSequentially: Script | null = null
  m_currentInstruction: number = SequentialScript_START_INSTRUCTION
  m_timesToLoop: number = 0
  m_framesToWait: number = -1
  m_dontAdvanceInstruction: boolean = false
  m_nextScriptInSequence: SequentialScript | null = null
  override destroy(): void { super.destroy() }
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

/** m_internalName, m_uiName, m_parameters and m_uiStrings, and behind them m_numParameters and m_numUiStrings where the C++ gives other numbers than there are. */
type TemplateRow<Item> = [item: Item, uiName: string, parameters?: (keyof typeof Parameter_ParameterType)[], uiStrings?: string[], numParameters?: number, numUiStrings?: number]

// Written by a script from ScriptEngine::init, in its order: some templates are filled twice. The first parameter of CAMERA_MOTION_BLUR_FOLLOW is not set in the C++, and so 0, INT.
const actionTemplates: TemplateRow<keyof typeof ScriptAction_ScriptActionType>[] = [
  ['DEBUG_MESSAGE_BOX', 'Scripting_/Debug/Display message and pause', ['TEXT_STRING'], ['Show debug string and pause: ']],
  ['DEBUG_STRING', 'Scripting_/Debug/Display string', ['TEXT_STRING'], ['Show debug string without pausing: ']],
  ['DEBUG_CRASH_BOX', '{INTERNAL}_/Debug/Display a crash box (debug/internal builds only).', ['TEXT_STRING'], ['Display a crash box with the text: ']],
  ['SET_FLAG', 'Scripting_/Flags/Set flag to value', ['FLAG', 'BOOLEAN'], ['Set ', ' to ']],
  ['SET_COUNTER', 'Scripting_/Counters/Set counter to a value', ['COUNTER', 'INT'], ['Set ', ' to ']],
  ['SET_TREE_SWAY', 'Map_/Environment/Set wind sway amount and direction.', ['ANGLE', 'ANGLE', 'ANGLE', 'INT', 'REAL'], ['Set wind direction to ', ', amount to sway ', ', amount to lean with the wind ', ', frames to take to sway once ', ', randomness ', '(0=lock step, 1=large random variation).']],
  ['SET_INFANTRY_LIGHTING_OVERRIDE', 'Map_/Environment/Infantry Lighting - Set.', ['REAL'], ['Set lighting percent on infantry to ', ' (0.0==min, 1.0==normal day, 2.0==max (which is normal night).)']],
  ['RESET_INFANTRY_LIGHTING_OVERRIDE', 'Map_/Environment/Infantry Lighting - Reset.', [], ['Reset infantry lighting to the normal setting. 1.0 for the two day states, 2.0 for the two night states. (Look in GamesData.ini)']],
  ['QUICKVICTORY', 'User_/ Announce quick win', [], ['End game in victory immediately.']],
  ['VICTORY', 'User_/ Announce win', [], ['Announce win.']],
  ['DEFEAT', 'User_/ Announce lose', [], ['Announce lose.']],
  ['NO_OP', 'Scripting_/Debug/Null operation.', [], ['Null operation. (Does nothing.)']],
  ['SET_TIMER', 'Scripting_/Timer/Frame countdown timer -- set.', ['COUNTER', 'INT'], ['Set timer ', ' to expire in ', ' frames.']],
  ['SET_RANDOM_TIMER', 'Scripting_/Timer/Frame countdown timer -- set random.', ['COUNTER', 'INT', 'INT'], ['Set timer ', ' to expire between ', ' and ', ' frames.']],
  ['STOP_TIMER', 'Scripting_/Timer/Timer -- stop.', ['COUNTER'], ['Stop timer ']],
  ['RESTART_TIMER', 'Scripting_/Timer/Timer -- restart stopped.', ['COUNTER'], ['Restart timer ']],
  ['PLAY_SOUND_EFFECT', 'Multimedia_/Sound Effect/Play sound effect.', ['SOUND'], ['Play ', '.']],
  ['ENABLE_SCRIPT', 'Scripting_/Script/Enable Script.', ['SCRIPT'], ['Enable ', '.']],
  ['DISABLE_SCRIPT', 'Scripting_/Script/Disable script.', ['SCRIPT'], ['Disable ', '.']],
  ['CALL_SUBROUTINE', 'Scripting_/Script/Run subroutine script.', ['SCRIPT_SUBROUTINE'], ['Run ', '.']],
  ['PLAY_SOUND_EFFECT_AT', 'Multimedia_/Sound Effect/Play sound effect at waypoint.', ['SOUND', 'WAYPOINT'], ['Play ', ' at ', '.']],
  ['DAMAGE_MEMBERS_OF_TEAM', 'Team_/Damage/Damage the members of a team.', ['TEAM', 'REAL'], ['Damage ', ', amount=', ' (-1==kill).']],
  ['MOVE_TEAM_TO', 'Team_/Move/Set to move to a location.', ['TEAM', 'WAYPOINT'], ['Move ', ' to ', '.']],
  ['TEAM_FOLLOW_WAYPOINTS', 'Team_/Move/Set to follow a waypoint path.', ['TEAM', 'WAYPOINT_PATH', 'BOOLEAN'], ['Have ', ' follow ', ' , as a team is ']],
  ['TEAM_FOLLOW_WAYPOINTS_EXACT', 'Team_/Move/Set to EXACTLY follow a waypoint path.', ['TEAM', 'WAYPOINT_PATH', 'BOOLEAN'], ['Have ', ' EXACTLY follow ', ' , as a team is ']],
  ['TEAM_WANDER_IN_PLACE', 'Team_/Move/Set to wander around current location.', ['TEAM'], ['Have ', ' wander around it\'s current location.']],
  ['TEAM_INCREASE_PRIORITY', 'Team_/AI/Increase priority by Success Priority Increase amount.', ['TEAM'], ['Increase the AI priority for', '  by its Success Priority Increase amount.']],
  ['TEAM_DECREASE_PRIORITY', 'Team_/AI/Reduce priority by Failure Priority Decrease amount.', ['TEAM'], ['Reduce the AI priority for', '  by its Failure Priority Decrease amount.']],
  ['TEAM_WANDER', 'Team_/Move/Set to follow a waypoint path -- wander.', ['TEAM', 'WAYPOINT_PATH'], ['Have ', ' wander along ']],
  ['TEAM_PANIC', 'Team_/Move/Set to follow a waypoint path -- panic.', ['TEAM', 'WAYPOINT_PATH'], ['Have ', ' move in panic along ']],
  ['MOVE_NAMED_UNIT_TO', 'Unit_/Move/Move a specific unit to a location.', ['UNIT', 'WAYPOINT'], ['Move ', ' to ', '.']],
  ['TEAM_SET_STATE', 'Team_/Misc/Team custom state - set state.', ['TEAM', 'TEAM_STATE'], ['Set ', ' to ', '.']],
  ['CREATE_REINFORCEMENT_TEAM', 'Team_/ Spawn a reinforcement team.', ['TEAM', 'WAYPOINT'], ['Spawn an instance of ', ' at ', '.']],
  ['SKIRMISH_BUILD_BUILDING', 'Skirmish Only_/ Build a building.', ['OBJECT_TYPE'], ['Build a building of type ', '.'], 1, 1],
  ['AI_PLAYER_BUILD_SUPPLY_CENTER', 'Player_/AI/AI player build near a supply source.', ['SIDE', 'OBJECT_TYPE', 'INT'], ['Have AI ', ' build a ', ' near a supply src with at least ', ' available resources.']],
  ['AI_PLAYER_BUILD_TYPE_NEAREST_TEAM', 'Player_/AI/AI player build nearest specified team.', ['SIDE', 'OBJECT_TYPE', 'TEAM'], ['Have AI ', ' build a ', ' nearest team ', '.']],
  ['TEAM_GUARD_SUPPLY_CENTER', 'Team_/Guard/Set to guard a supply source.', ['TEAM', 'INT'], ['Have Team ', ' guard attacked or closest supply src with at least ', ' available resources']],
  ['AI_PLAYER_BUILD_UPGRADE', 'Player_/AI/AI player build an upgrade.', ['SIDE', 'UPGRADE'], ['Have AI ', ' build this upgrade: ']],
  ['SKIRMISH_FOLLOW_APPROACH_PATH', 'Skirmish Only_/Move/Team follow approach path.', ['TEAM', 'SKIRMISH_WAYPOINT_PATH', 'BOOLEAN'], ['Have ', ' approach the enemy using path ', ', as a team is ']],
  ['SKIRMISH_MOVE_TO_APPROACH_PATH', 'Skirmish Only_/Move/Team move to approach path.', ['TEAM', 'SKIRMISH_WAYPOINT_PATH'], ['Have ', ' move to the start of enemy path ', '.']],
  ['SKIRMISH_BUILD_BASE_DEFENSE_FRONT', 'Skirmish Only_/Build/Build base defense on front perimeter.', [], ['Build one additional perimeter base defenses, on the front.']],
  ['SKIRMISH_BUILD_BASE_DEFENSE_FLANK', 'Skirmish Only_/Build/Build base defense on flank perimeter.', [], ['Build one additional perimeter base defenses, on the flank.']],
  ['SKIRMISH_BUILD_STRUCTURE_FRONT', 'Skirmish Only_/Build/Build structure on front perimeter.', ['OBJECT_TYPE'], ['Build one additional ', ', on the front.']],
  ['SKIRMISH_BUILD_STRUCTURE_FLANK', 'Skirmish Only_/Build/Build structure on flank perimeter.', ['OBJECT_TYPE'], ['Build one additional ', ', on the flank.']],
  ['RECRUIT_TEAM', 'Team_/Create/Recruit a team.', ['TEAM', 'REAL'], ['Recruit an instance of ', ', maximum recruiting distance (feet):', '.']],
  ['MOVE_CAMERA_TO', 'Camera_/Move/Move the camera to a location.', ['WAYPOINT', 'REAL', 'REAL', 'REAL', 'REAL'], ['Move camera to ', ' in ', ' seconds, camera shutter ', ' seconds, ease-in ', ' seconds, ease-out ', ' seconds.']],
  ['ZOOM_CAMERA', 'Camera_/Adjust/Change the camera zoom.', ['REAL', 'REAL', 'REAL', 'REAL'], ['Change camera zoom to ', ' in ', ' seconds, ease-in ', ' seconds, ease-out ', ' seconds.']],
  ['CAMERA_FADE_ADD', 'Camera_/Fade Effects/Fade using an add blend to white.', ['REAL', 'REAL', 'INT', 'INT', 'INT'], ['Fade (0-1) from ', ' to ', ' adding toward white. Take ', ' frames to increase, hold for ', ' fames, and decrease ', ' frames.']],
  ['CAMERA_FADE_SUBTRACT', 'Camera_/Fade Effects/Fade using a subtractive blend to black.', ['REAL', 'REAL', 'INT', 'INT', 'INT'], ['Fade (0-1) from ', ' to ', ' subtracting toward black. Take ', ' frames to increase, hold for ', ' fames, and decrease ', ' frames.']],
  ['CAMERA_FADE_MULTIPLY', 'Camera_/Fade Effects/Fade using a multiply blend to black.', ['REAL', 'REAL', 'INT', 'INT', 'INT'], ['Fade (1-0) from ', ' to ', ' multiplying toward black. Take ', ' frames to increase, hold for ', ' fames, and decrease ', ' frames.']],
  ['CAMERA_FADE_SATURATE', 'Camera_/Fade Effects/Fade using a saturate blend.', ['REAL', 'REAL', 'INT', 'INT', 'INT'], ['Fade (0.5-1) from ', ' to ', ' increasing saturation. Take ', ' frames to increase, hold for ', ' fames, and decrease ', ' frames.']],
  ['PITCH_CAMERA', 'Camera_/Adjust/Change the camera pitch.', ['REAL', 'REAL', 'REAL', 'REAL'], ['Change camera pitch to ', ' in ', ' seconds, ease-in ', ' seconds, ease-out ', ' seconds.']],
  ['CAMERA_FOLLOW_NAMED', 'Camera_/Move/Follow a specific unit.', ['UNIT', 'BOOLEAN'], ['Have the camera follow ', '.  Snap camera to object is ', '.']],
  ['CAMERA_STOP_FOLLOW', 'Camera_/Move/Stop following any units.', [], ['Stop following any units.']],
  ['SETUP_CAMERA', 'Camera_/Adjust/Set up the camera.', ['WAYPOINT', 'REAL', 'REAL', 'WAYPOINT'], ['Position camera at ', ', zoom = ', '(0.0 to 1.0), pitch = ', '(1.0==default), looking towards ', '.']],
  ['INCREMENT_COUNTER', 'Scripting_/Counters/Increment counter.', ['INT', 'COUNTER'], ['Add ', ' to counter ']],
  ['DECREMENT_COUNTER', 'Scripting_/Counters/Decrement counter.', ['INT', 'COUNTER'], ['Subtract ', ' from counter ']],
  ['MOVE_CAMERA_ALONG_WAYPOINT_PATH', 'Camera_/Move/Move along a waypoint path.', ['WAYPOINT', 'REAL', 'REAL', 'REAL', 'REAL'], ['Move along path starting with ', ' in ', ' seconds, camera shutter ', ' seconds, ease-in ', ' seconds, ease-out ', ' seconds.']],
  ['ROTATE_CAMERA', 'Camera_/Rotate/ Rotate around the current viewpoint.', ['REAL', 'REAL', 'REAL', 'REAL'], ['Rotate ', ' times, taking ', ' seconds, ease-in ', ' seconds, ease-out ', ' seconds.']],
  ['RESET_CAMERA', 'Camera_/Move/ Reset to the default view.', ['WAYPOINT', 'REAL', 'REAL', 'REAL'], ['Reset to ', ', taking ', ' seconds, ease-in ', ' seconds, ease-out ', ' seconds.']],
  ['MOVE_CAMERA_TO_SELECTION', 'Camera_/Move/Modify/ End movement at selected unit.', [], ['End movement at selected unit.']],
  ['SET_MILLISECOND_TIMER', 'Scripting_/Timer/Seconds countdown timer -- set.', ['COUNTER', 'REAL'], ['Set timer ', ' to expire in ', ' seconds.']],
  ['SET_RANDOM_MSEC_TIMER', 'Scripting_/Timer/Seconds countdown timer -- set random.', ['COUNTER', 'REAL', 'REAL'], ['Set timer ', ' to expire between ', ' and ', ' seconds.']],
  ['ADD_TO_MSEC_TIMER', 'Scripting_/Timer/Seconds countdown timer -- add seconds.', ['REAL', 'COUNTER'], ['Add ', ' seconds to timer ', ' .']],
  ['SUB_FROM_MSEC_TIMER', 'Scripting_/Timer/Seconds countdown timer -- subtract seconds.', ['REAL', 'COUNTER'], ['Subtract ', ' seconds from timer ', ' .']],
  ['CAMERA_MOD_FREEZE_TIME', 'Camera_/Move/Modify/ Freeze time during the camera movement.', [], ['Freeze time during the camera movement.']],
  ['CAMERA_MOD_FREEZE_ANGLE', 'Camera_/Move/Modify/ Freeze camera angle during the camera movement.', [], ['Freeze camera angle during the camera movement.']],
  ['SUSPEND_BACKGROUND_SOUNDS', 'Multimedia_/All Sounds/Suspend all sounds.', [], ['Suspend background sounds.']],
  ['RESUME_BACKGROUND_SOUNDS', 'Multimedia_/All Sounds/Resume all sounds.', [], ['Resume background sounds.']],
  ['CAMERA_MOD_SET_FINAL_ZOOM', 'Camera_/Move/Modify/Set Final zoom for camera movement.', ['REAL', 'PERCENT', 'PERCENT'], ['Adjust zoom to ', ' (1.0==max height, 0.0==in the ground) ', ' ease-in ', ' ease-out.']],
  ['CAMERA_MOD_SET_FINAL_PITCH', 'Camera_/Move/Modify/Set Final pitch for camera movement.', ['REAL', 'PERCENT', 'PERCENT'], ['Adjust pitch to ', ' (1.0==default, 0.0==toward horizon, >1 = toward ground) ', ' ease-in ', ' ease-out.']],
  ['SET_VISUAL_SPEED_MULTIPLIER', '{Compatibility}_/Multimedia/Modify visual game time.', ['INT'], ['Make visual time ', ' time normal (1=normal, 2 = twice as fast, ...).']],
  ['CAMERA_MOD_SET_FINAL_SPEED_MULTIPLIER', '{Compatibility}_/Camera/Modify/Final visual game time for camera movement.', ['INT'], ['Adjust game time to', ' times normal (1=normal, 2 = twice as fast, ...).']],
  ['CAMERA_MOD_SET_ROLLING_AVERAGE', 'Camera_/Move/Modify/ Number of frames to average movements.', ['INT'], ['Average position and angle changes over', ' frames. (1=no smoothing, 5 = very smooth)']],
  ['CAMERA_MOD_FINAL_LOOK_TOWARD', '{Compatibility}_/Camera/Modify/Move/ Final camera look toward point.', ['WAYPOINT'], ['Look toward', ' at the end of the camera movement.']],
  ['CAMERA_MOD_LOOK_TOWARD', 'Camera_/Modify/Move/Camera look toward point while moving.', ['WAYPOINT'], ['Look toward', ' during the camera movement.']],
  ['CREATE_OBJECT', 'Unit_/Spawn/Spawn object.', ['OBJECT_TYPE', 'TEAM', 'COORD3D', 'ANGLE'], ['Spawn object ', ' in ', ' at position (', '), rotated ', ' .']],
  ['TEAM_ATTACK_TEAM', 'Team_/Attack/Set to attack -- another team.', ['TEAM', 'TEAM'], [' ', ' begin attack on ']],
  ['NAMED_ATTACK_NAMED', 'Unit_/Attack/Set unit to attack another unit.', ['UNIT', 'UNIT'], [' ', ' begin attack on ']],
  ['CREATE_NAMED_ON_TEAM_AT_WAYPOINT', 'Unit_/Spawn/Spawn -- named unit on a team at a waypoint.', ['UNIT', 'OBJECT_TYPE', 'TEAM', 'WAYPOINT'], ['Spawn ', ' of type ', ' on ', ' at waypoint ']],
  ['CREATE_UNNAMED_ON_TEAM_AT_WAYPOINT', 'Unit_/Spawn/Spawn -- unnamed unit on a team at a waypoint.', ['OBJECT_TYPE', 'TEAM', 'WAYPOINT'], ['Spawn unit of type ', ' on ', ' at waypoint ']],
  ['NAMED_APPLY_ATTACK_PRIORITY_SET', 'AttackPrioritySet_/Apply/Unit/Apply unit\'s attack priority set.', ['UNIT', 'ATTACK_PRIORITY_SET'], ['Have ', ' use ', '.']],
  ['TEAM_APPLY_ATTACK_PRIORITY_SET', 'AttackPrioritySet_/Apply/Team/Apply a team\'s attack priority set.', ['TEAM', 'ATTACK_PRIORITY_SET'], ['Have ', ' use ', '.']],
  ['SET_ATTACK_PRIORITY_THING', 'AttackPrioritySet_/Set/Modify a set\'s priority for a single unit type.', ['ATTACK_PRIORITY_SET', 'OBJECT_TYPE', 'INT'], ['For ', ' set the priority of object type ', ' to ']],
  ['SET_ATTACK_PRIORITY_KIND_OF', 'AttackPrioritySet_/Set/Modify a set\'s priorities for all of a kind.', ['ATTACK_PRIORITY_SET', 'KIND_OF_PARAM', 'INT'], ['For ', ' set the priority of object type ', ' to ']],
  ['SET_DEFAULT_ATTACK_PRIORITY', 'AttackPrioritySet_/Set/Specify the set\'s default priority.', ['ATTACK_PRIORITY_SET', 'INT'], ['For ', ' set the default priority to ']],
  ['PLAYER_ADD_SKILLPOINTS', 'Player_/Experience/Add or Subtract Skill Points.', ['SIDE', 'INT'], [' ', ' is given ', ' Skill Points.']],
  ['PLAYER_ADD_RANKLEVEL', 'Player_/Experience/Add or Subtract Rank Levels.', ['SIDE', 'INT'], [' ', ' is given ', ' Rank Levels.']],
  ['PLAYER_SET_RANKLEVEL', 'Player_/Experience/Set Rank Level.', ['SIDE', 'INT'], [' ', ' is given a Rank Level of ', '.']],
  ['PLAYER_SET_RANKLEVELLIMIT', 'Map_/Experience/Set Rank Level Limit for current Map.', ['INT'], ['The current map is given a Rank Level Limit of ', '.']],
  ['PLAYER_GRANT_SCIENCE', 'Player_/Science/Grant a Science to a given Player (ignoring prerequisites).', ['SIDE', 'SCIENCE'], [' ', ' is granted ', '.']],
  ['PLAYER_PURCHASE_SCIENCE', 'Player_/Science/Player attempts to purchase a Science.', ['SIDE', 'SCIENCE'], [' ', ' attempts to purchase Science ', '.']],
  ['PLAYER_SCIENCE_AVAILABILITY', 'Player_/Science/Set science availability.', ['SIDE', 'SCIENCE', 'SCIENCE_AVAILABILITY'], [' ', ' set ', ' availability to ', '.']],
  ['SET_BASE_CONSTRUCTION_SPEED', 'Player_/AI/Set the delay between building teams.', ['SIDE', 'INT'], [' ', ' seconds between building teams.'], 2, 3],
  ['NAMED_SET_ATTITUDE', 'Unit_/Mood/Set the general attitude of a specific unit.', ['UNIT', 'AI_MOOD'], [' ', ' changes his attitude to ']],
  ['TEAM_SET_ATTITUDE', 'Team_/Mood/Set the general attitude of a team.', ['TEAM', 'AI_MOOD'], [' ', ' change their attitude to ']],
  ['NAMED_SET_REPULSOR', 'Unit_/Internal/Repulsor/Set the REPULSOR flag of a specific unit.', ['UNIT', 'BOOLEAN'], [' ', ' REPULSOR flag is ']],
  ['TEAM_SET_REPULSOR', 'Team_/Internal/Repulsor/Set the REPULSOR flag of a team.', ['TEAM', 'BOOLEAN'], [' ', ' REPULSOR flag is ']],
  ['NAMED_ATTACK_AREA', 'Unit_/Attack/Set a specific unit to attack a specific trigger area.', ['UNIT', 'TRIGGER_AREA'], [' ', ' attacks anything in ']],
  ['NAMED_ATTACK_TEAM', 'Unit_/Attack/Set a specific unit to attack a team.', ['UNIT', 'TEAM'], [' ', ' attacks ']],
  ['TEAM_ATTACK_AREA', 'Team_/Attack/Set to attack -- trigger area.', ['TEAM', 'TRIGGER_AREA'], [' ', ' attack anything in ']],
  ['TEAM_ATTACK_NAMED', 'Team_/Attack/Set to attack -- specific unit.', ['TEAM', 'UNIT'], [' ', ' attacks ']],
  ['TEAM_LOAD_TRANSPORTS', 'Team_/Transport/Transport -- automatically load.', ['TEAM'], [' ', ' load into transports.']],
  ['NAMED_ENTER_NAMED', 'Unit_/Transport/Transport -- load unit into specific.', ['UNIT', 'UNIT'], [' ', ' loads into ']],
  ['TEAM_ENTER_NAMED', 'Team_/Transport/Transport -- load team into specific.', ['TEAM', 'UNIT'], [' ', ' attempt to load into ']],
  ['NAMED_EXIT_ALL', 'Unit_/Transport/Transport -- unload units from specific.', ['UNIT'], [' ', ' unloads.']],
  ['TEAM_EXIT_ALL', 'Team_/Transport/Transport -- unload team from all.', ['TEAM'], [' ', ' unload.']],
  ['NAMED_FOLLOW_WAYPOINTS', 'Unit_/Move/Set a specific unit to follow a waypoint path.', ['UNIT', 'WAYPOINT_PATH'], [' ', ' follows waypoints, beginning at ']],
  ['NAMED_FOLLOW_WAYPOINTS_EXACT', 'Unit_/Move/Set a specific unit to EXACTLY follow a waypoint path.', ['UNIT', 'WAYPOINT_PATH'], [' ', ' EXACTLY follows waypoints, beginning at ']],
  ['NAMED_GUARD', 'Unit_/Move/Set to guard.', ['UNIT'], [' ', ' begins guarding.']],
  ['TEAM_GUARD', 'Team_/Guard/Set to guard -- current location.', ['TEAM'], [' ', ' begins guarding.']],
  ['TEAM_GUARD_POSITION', 'Team_/Guard/Set to guard -- location.', ['TEAM', 'WAYPOINT'], [' ', ' begins guarding at ']],
  ['TEAM_GUARD_OBJECT', 'Team_/Guard/Set to guard -- specific unit.', ['TEAM', 'UNIT'], [' ', ' begins guarding ']],
  ['TEAM_GUARD_AREA', 'Team_/Guard/Set to guard -- area.', ['TEAM', 'TRIGGER_AREA'], [' ', ' begins guarding ']],
  ['NAMED_HUNT', 'Unit_/Hunt/Set a specific unit to hunt.', ['UNIT'], [' ', ' begins hunting.']],
  ['TEAM_HUNT_WITH_COMMAND_BUTTON', 'Team_/Hunt/Set to hunt using commandbutton ability.', ['TEAM', 'COMMANDBUTTON_ALL_ABILITIES'], [' ', ' begins hunting using ', '.']],
  ['TEAM_HUNT', 'Team_/Hunt/Set to hunt.', ['TEAM'], [' ', ' begins hunting.']],
  ['PLAYER_HUNT', 'Player_/Hunt/Set all of a player\'s units to hunt.', ['SIDE'], [' ', ' begins hunting.']],
  ['PLAYER_SELL_EVERYTHING', 'Player_/Set/Set a player to sell everything.', ['SIDE'], [' ', ' sells everything.']],
  ['PLAYER_DISABLE_BASE_CONSTRUCTION', 'Player_/Build/Set a player to be unable to build buildings.', ['SIDE'], [' ', ' is unable to build buildings.']],
  ['PLAYER_DISABLE_FACTORIES', 'Player_/Build/Set a player to be unable to build from a specific building.', ['SIDE', 'OBJECT_TYPE'], [' ', ' is unable to build from ']],
  ['PLAYER_DISABLE_UNIT_CONSTRUCTION', 'Player_/Build/Set a player to be unable to build units.', ['SIDE'], [' ', ' is unable to build units.']],
  ['PLAYER_ENABLE_BASE_CONSTRUCTION', 'Player_/Build/Set a player to be able to build buildings.', ['SIDE'], [' ', ' is able to build buildings.']],
  ['PLAYER_ENABLE_FACTORIES', 'Player_/Build/Set a player to be able to build from a specific building.', ['SIDE', 'OBJECT_TYPE'], [' ', ' is able to build from ']],
  ['PLAYER_ENABLE_UNIT_CONSTRUCTION', 'Player_/Build/Set a player to be able to build units.', ['SIDE'], [' ', ' is able to build units.']],
  ['CAMERA_MOVE_HOME', 'Camera_/Move/Move the camera to the home position.', [], ['The camera moves to the home base.']],
  ['OVERSIZE_TERRAIN', 'Camera_/Terrain/Oversize the terrain.', ['INT'], ['Oversize the terrain ', ' tiles on each side [0 = reset to normal].']],
  ['BUILD_TEAM', 'Team_/AI/Start building a team.', ['TEAM'], ['Start building team ']],
  ['NAMED_DAMAGE', 'Unit_/Damage/Deal damage to a specific unit.', ['UNIT', 'INT'], [' ', ' takes ', ' points of damage.']],
  ['NAMED_DELETE', 'Unit_/Damage or Remove/Delete a specific unit.', ['UNIT'], [' ', ' is removed from the world.']],
  ['TEAM_DELETE', 'Team_/Damage or Remove/Delete a team.', ['TEAM'], [' ', ' is removed from the world.']],
  ['TEAM_DELETE_LIVING', 'Team_/Damage or Remove/Delete a team, but ignore dead guys.', ['TEAM'], ['Each living member of team ', ' is removed from the world.']],
  ['NAMED_KILL', 'Unit_/Damage or Remove/Kill a specific unit.', ['UNIT'], [' ', 'is dealt a lethal amount of damage.']],
  ['TEAM_KILL', 'Team_/Damage or Remove/Kill an entire team.', ['TEAM'], [' ', ' is dealt a lethal amount of damage.']],
  ['PLAYER_KILL', 'Player_/Damage or Remove/Kill a player.', ['SIDE'], ['All of ', '\'s buildings and units are dealt a lethal amount of damage.']],
  ['DISPLAY_TEXT', 'User_/String/Display a string.', ['LOCALIZED_TEXT'], ['Displays ', ' in the text log and message area.']],
  ['DISPLAY_CINEMATIC_TEXT', 'User_/String/Display a cinematic string.', ['LOCALIZED_TEXT', 'FONT_NAME', 'INT'], ['Displays ', ' with font type ', ' in the bottom letterbox for ', ' seconds.']],
  ['CAMEO_FLASH', 'User_/Flash/Flash a cameo for a specified amount of time.', ['COMMAND_BUTTON', 'INT'], [' ', ' flashes for ', ' seconds.']],
  ['NAMED_FLASH', 'User_/Flash/Flash a specific unit for a specified amount of time.', ['UNIT', 'INT'], [' ', ' flashes for ', ' seconds.']],
  ['TEAM_FLASH', 'User_/Flash/Flash a team for a specified amount of time.', ['TEAM', 'INT'], [' ', ' flashes for ', ' seconds.']],
  ['NAMED_CUSTOM_COLOR', 'User_/Flash/Set a specific unit to use a special indicator color.', ['UNIT', 'COLOR'], [' ', ' uses the color ', ' .']],
  ['NAMED_FLASH_WHITE', 'User_/Flash/Flash a specific unit white for a specified amount of time.', ['UNIT', 'INT'], [' ', ' flashes white for ', ' seconds.']],
  ['TEAM_FLASH_WHITE', 'User_/Flash/Flash a team white for a specified amount of time.', ['TEAM', 'INT'], [' ', ' flashes white for ', ' seconds.']],
  ['INGAME_POPUP_MESSAGE', 'User_/String/Display Popup Message Box.', ['LOCALIZED_TEXT', 'INT', 'INT', 'INT', 'BOOLEAN'], ['Displays ', ' at ', ' percent of the screen Width ', ' percent of the screen Height and a width of ', ' pixels and pauses the game (', ' )']],
  ['MOVIE_PLAY_FULLSCREEN', 'Multimedia_/Movie/Play a movie in fullscreen mode.', ['MOVIE'], [' ', ' plays fullscreen.']],
  ['MOVIE_PLAY_RADAR', 'Multimedia_/Movie/Play a movie in the radar.', ['MOVIE'], [' ', ' plays in the radar window.']],
  ['SOUND_PLAY_NAMED', 'Multimedia_/Sound Effects/Play a sound as though coming from a specific unit.', ['TEXT_STRING', 'UNIT'], [' ', ' plays as though coming from ']],
  ['SPEECH_PLAY', 'Multimedia_/Sound Effects/Play a speech file.', ['DIALOG', 'BOOLEAN'], [' ', ' plays, allowing overlap ', ' (true to allow, false to disallow).']],
  ['PLAYER_TRANSFER_OWNERSHIP_PLAYER', 'Player_/Transfer/Transfer assets from one player to another player.', ['SIDE', 'SIDE'], ['All assets of ', ' are transferred to ']],
  ['NAMED_TRANSFER_OWNERSHIP_PLAYER', 'Player_/Transfer/Transfer a specific unit to the control of a player.', ['UNIT', 'SIDE'], [' ', ' is transferred to the command of ']],
  ['PLAYER_EXCLUDE_FROM_SCORE_SCREEN', 'Player_/Score/Exclude this player from the score screen.', ['SIDE'], ['Exclude ', ' from the score screen.']],
  ['ENABLE_SCORING', 'Player_/Score/Turn on scoring.', [], ['Turn on scoring.']],
  ['DISABLE_SCORING', 'Player_/Score/Turn off scoring.', [], ['Turn off scoring.']],
  ['PLAYER_RELATES_PLAYER', 'Player_/Alliances/Change how a player relates to another player.', ['SIDE', 'SIDE', 'RELATION'], [' ', ' considers ', ' to be ']],
  ['RADAR_CREATE_EVENT', 'Radar_/Create Event/Create a radar event at a specified location.', ['COORD3D', 'RADAR_EVENT_TYPE'], ['A radar event occurs at ', ' of type ']],
  ['OBJECT_CREATE_RADAR_EVENT', 'Radar_/Create Event/Create  a radar event at a specific object.', ['UNIT', 'RADAR_EVENT_TYPE'], ['A radar event occurs at ', ' of type ']],
  ['TEAM_CREATE_RADAR_EVENT', 'Radar_/Create Event/Create  a radar event at a specific team.', ['TEAM', 'RADAR_EVENT_TYPE'], ['A radar event occurs at ', ' of type ']],
  ['RADAR_DISABLE', 'Radar_/Control/Disable the radar.', [], ['The radar is disabled.']],
  ['RADAR_ENABLE', 'Radar_/Control/Enable the radar.', [], ['The radar is enabled.']],
  ['NAMED_SET_STEALTH_ENABLED', 'Unit_/Status/Stealth set enabled or disabled.', ['UNIT', 'BOOLEAN'], ['Set ', ' stealth ability to ', '.']],
  ['TEAM_SET_STEALTH_ENABLED', 'Team_/Status/Stealth set enabled or disabled.', ['TEAM', 'BOOLEAN'], ['Set ', ' stealth ability to ', '.']],
  ['NAMED_SET_UNMANNED_STATUS', 'Unit_/Status/Make unmanned.', ['UNIT'], ['Make ', ' unmanned.']],
  ['TEAM_SET_UNMANNED_STATUS', 'Team_/Status/Make unmanned.', ['TEAM'], ['Make ', ' unmanned.']],
  ['NAMED_SET_BOOBYTRAPPED', 'Unit_/Status/Add boobytrap.', ['OBJECT_TYPE', 'UNIT'], ['Add boobytrap of type ', ' to ', '.']],
  ['TEAM_SET_BOOBYTRAPPED', 'Team_/Status/Add boobytrap.', ['OBJECT_TYPE', 'TEAM'], ['Add boobytrap of type ', ' to team ', '.']],
  ['MAP_REVEAL_AT_WAYPOINT', 'Map_/Shroud or Reveal/Reveal map at waypoint -- fog.', ['WAYPOINT', 'REAL', 'SIDE'], ['The map is revealed at ', ' with a radius of ', ' feet for ', '.']],
  ['MAP_SHROUD_AT_WAYPOINT', 'Map_/Shroud or Reveal/Shroud map at waypoint -- add fog.', ['WAYPOINT', 'REAL', 'SIDE'], ['The map is shrouded at ', ' with a radius of ', ' feet for ', '.']],
  ['MAP_REVEAL_ALL', 'Map_/Shroud or Reveal/Reveal the entire map for a player.', ['SIDE'], ['The world is revealed for ', '.']],
  ['MAP_REVEAL_ALL_PERM', 'Map_/Shroud or Reveal/Reveal the entire map permanently for a player.', ['SIDE'], ['The world is revealed permanently for ', '.']],
  ['MAP_REVEAL_ALL_UNDO_PERM', 'Map_/Shroud or Reveal/Un-Reveal the entire map permanently for a player.', ['SIDE'], ['Undo the permanent reveal for ', '.  This will mess things up badly if called when there has been no permanent reveal.']],
  ['MAP_SHROUD_ALL', 'Map_/Shroud or Reveal/Shroud the entire map for a player.', ['SIDE'], ['The world is shrouded for ', '.']],
  ['DISABLE_BORDER_SHROUD', 'Map_/Shroud or Reveal/Border Shroud is turned off.', [], ['Shroud off the map edges is turned off.']],
  ['ENABLE_BORDER_SHROUD', 'Map_/Shroud or Reveal/Border Shroud is turned on.', [], ['Shroud off the map edges is turned on.']],
  ['TEAM_GARRISON_SPECIFIC_BUILDING', 'Team_/Garrison/Garrison a specific building with a team.', ['TEAM', 'UNIT'], [' ', ' enters into building named ']],
  ['EXIT_SPECIFIC_BUILDING', 'Unit_/Garrison/Empty a specific building.', ['UNIT'], [' ', ' empties.']],
  ['TEAM_GARRISON_NEAREST_BUILDING', 'Team_/Garrison/Garrison a nearby building with a team.', ['TEAM'], [' ', ' garrison a nearby building.']],
  ['TEAM_EXIT_ALL_BUILDINGS', 'Team_/Garrison/Exit all buildings a team is in.', ['TEAM'], [' ', ' exits all buildings.']],
  ['NAMED_GARRISON_SPECIFIC_BUILDING', 'Unit_/Garrison/Garrison a specific building with a specific unit.', ['UNIT', 'UNIT'], [' ', ' garrison building ']],
  ['NAMED_GARRISON_NEAREST_BUILDING', 'Unit_/Garrison/Garrison a nearby building with a specific unit.', ['UNIT'], [' ', ' garrison a nearby building.']],
  ['NAMED_EXIT_BUILDING', 'Unit_/Garrison/Exit the building the unit is in.', ['UNIT'], [' ', ' leaves the building.']],
  ['PLAYER_GARRISON_ALL_BUILDINGS', 'Player_/Garrison/Garrison as many buildings as player has units for.', ['SIDE'], [' ', ' garrison buildings.']],
  ['PLAYER_EXIT_ALL_BUILDINGS', 'Player_/Garrison/All units leave their garrisons.', ['SIDE'], [' ', ' evacuate.']],
  ['TEAM_AVAILABLE_FOR_RECRUITMENT', 'Team_/AI/Set whether members of a team can be recruited into another team.', ['TEAM', 'BOOLEAN'], [' ', ' sets their willingness to join teams to ']],
  ['TEAM_COLLECT_NEARBY_FOR_TEAM', 'Team_/AI/Set to collect nearby units.', ['TEAM'], [' ', ' attempts to collect nearby units for a team.']],
  ['TEAM_MERGE_INTO_TEAM', 'Team_/Merge/Merge a team into another team.', ['TEAM', 'TEAM'], [' ', ' merges onto ']],
  ['IDLE_ALL_UNITS', 'Scripting_/Idle or Restart/Idle all units for all players.', [], ['Idle all units for all players.']],
  ['RESUME_SUPPLY_TRUCKING', 'Scripting_/Idle or Restart/All idle Supply Trucks attempt to resume supply routes.', [], ['All idle Supply Trucks attempt to resume supply routes.']],
  ['DISABLE_INPUT', 'User_/Input/User input -- disable.', [], ['Disable mouse and keyboard input.']],
  ['ENABLE_INPUT', 'User_/Input/User input -- enable.', [], ['Enable mouse and keyboard input.']],
  ['SOUND_AMBIENT_PAUSE', 'Multimedia_/SoundEffects/Pause the ambient sounds.', [], ['Pause the ambient sounds.']],
  ['SOUND_AMBIENT_RESUME', 'Multimedia_/SoundEffects/Resume the ambient sounds.', [], ['Resume the ambient sounds.']],
  ['MUSIC_SET_TRACK', 'Multimedia_/Music/Play a music track.', ['MUSIC', 'BOOLEAN', 'BOOLEAN'], ['Play ', ' using fadeout (', ') and fadein (', ').']],
  ['CAMERA_LETTERBOX_BEGIN', 'Camera_/Letterbox/Start letterbox mode.', [], ['Start letterbox mode (hide UI, add border).']],
  ['CAMERA_LETTERBOX_END', 'Camera_/ End letterbox mode.', [], ['End letterbox mode (show UI, remove border).']],
  ['CAMERA_BW_MODE_BEGIN', 'Camera_/Fade Effects/Start black & white mode.', ['INT'], ['Frames to fade into black & white mode = ']],
  ['CAMERA_BW_MODE_END', 'Camera_/Fade Effects/End black & white mode.', [], ['Frames to fade into color mode = '], 1, 1],
  ['CAMERA_MOTION_BLUR', 'Camera_/Fade Effects/Motion blur zoom.', ['BOOLEAN', 'BOOLEAN'], ['Blur zoom, zoom in = ', ' (true=zoom in, false = zoom out), saturate colors = ']],
  ['CAMERA_MOTION_BLUR_JUMP', 'Camera_/Fade Effects/Motion blur zoom with jump cut.', ['WAYPOINT', 'BOOLEAN'], ['Blur zoom, zoom in at current location, zoom out at ', ', saturate colors = ']],
  ['CAMERA_MOTION_BLUR_FOLLOW', 'Camera_/Fade Effects/Start motion blur as the camera moves.', ['INT', 'INT'], ['Start motion blur as the camera moves, amount= ', ' (start with 30 and adjust up or down). '], 1, 2],
  ['CAMERA_MOTION_BLUR_END_FOLLOW', 'Camera_/Fade Effects/End motion blur as the camera moves.', [], ['End motion blur as the camera moves.']],
  ['DRAW_SKYBOX_BEGIN', 'Camera_/Skybox/Start skybox mode.', [], ['Start skybox mode (draw sky background).']],
  ['DRAW_SKYBOX_END', 'Camera_/Skybox/End skybox mode.', [], ['End skybox mode (draw black background).']],
  ['FREEZE_TIME', 'Scripting_/Time/Freeze time.', [], ['Freeze time.']],
  ['UNFREEZE_TIME', 'Scripting_/Time/Unfreeze time.', [], ['Unfreeze time.']],
  ['SHOW_MILITARY_CAPTION', 'Scripting_/Briefing/Show military briefing caption.', ['TEXT_STRING', 'INT'], ['Show military briefing ', ' for ', ' milliseconds.']],
  ['CAMERA_SET_AUDIBLE_DISTANCE', 'Camera_/Sounds/Set the audible distance for camera-up shots.', ['REAL'], ['Set the audible range during camera-up shots to '], 1, 2],
  ['NAMED_SET_HELD', 'Unit_/Move/Set unit to be held in place, ignoring Physics, Locomotors, etc.', ['UNIT', 'BOOLEAN'], ['Set Held status for ', ' to ', '.']],
  ['NAMED_SET_STOPPING_DISTANCE', 'Unit_/Move/Set stopping distance for current locomotor.', ['UNIT', 'REAL'], ['Set stopping distance for ', ' to ', '.']],
  ['SET_STOPPING_DISTANCE', 'Team_/Move/Set stopping distance for each unit\'s current locomotor.', ['TEAM', 'REAL'], ['Set stopping distances for ', ' to ', '.']],
  ['SET_FPS_LIMIT', 'Scripting_/ Set max frames per second.', ['INT'], ['Set max FPS to ', '.  (0 sets to default.)']],
  ['DISABLE_SPECIAL_POWER_DISPLAY', 'Scripting_/ Special power countdown display -- disable.', [], ['Disables special power countdown display.']],
  ['ENABLE_SPECIAL_POWER_DISPLAY', 'Scripting_/ Special power countdown display -- enable.', [], ['Enables special power countdown display.']],
  ['NAMED_HIDE_SPECIAL_POWER_DISPLAY', 'Unit_/ Special power countdown timer -- hide.', ['UNIT'], ['Hides special power countdowns for ', '.']],
  ['NAMED_SHOW_SPECIAL_POWER_DISPLAY', 'Unit_/ Special power countdown timer -- display.', ['UNIT'], ['Shows special power countdowns for ', '.']],
  ['MUSIC_SET_VOLUME', 'Multimedia_/ Set the current music volume.', ['REAL'], ['Set the desired music volume to ', '%. (0-100)']],
  ['TEAM_TRANSFER_TO_PLAYER', 'Team_/ Transfer control of a team to a player.', ['TEAM', 'SIDE'], ['Control of ', ' transfers to ']],
  ['PLAYER_SET_MONEY', 'Player_/ Set player\'s money.', ['SIDE', 'INT'], ['Set ', '\'s money to $']],
  ['PLAYER_GIVE_MONEY', 'Player_/ Gives/takes from player\'s money.', ['SIDE', 'INT'], [' ', ' gets $']],
  ['DISPLAY_COUNTER', 'Scripting_/ Counter -- display an individual counter to the user.', ['COUNTER', 'LOCALIZED_TEXT'], ['Show ', ' with text ']],
  ['HIDE_COUNTER', 'Scripting_/ Counter -- hides an individual counter from the user.', ['COUNTER'], ['Hide ']],
  ['DISPLAY_COUNTDOWN_TIMER', 'Scripting_/ Timer -- display an individual timer to the user.', ['COUNTER', 'LOCALIZED_TEXT'], ['Show ', ' with text ']],
  ['HIDE_COUNTDOWN_TIMER', 'Scripting_/ Timer -- hides an individual timer from the user.', ['COUNTER'], ['Hide ']],
  ['DISABLE_COUNTDOWN_TIMER_DISPLAY', 'Scripting_/ Timer -- hide all timers from the user.', [], ['Disables timer display.']],
  ['ENABLE_COUNTDOWN_TIMER_DISPLAY', 'Scripting_/ Timer -- display all timers to the user.', [], ['Enables timer display.']],
  ['NAMED_STOP_SPECIAL_POWER_COUNTDOWN', 'Unit_/ Special power countdown timer -- pause.', ['UNIT', 'SPECIAL_POWER'], ['Pause ', '\'s ', ' countdown.']],
  ['NAMED_START_SPECIAL_POWER_COUNTDOWN', 'Unit_/ Special power countdown timer -- resume.', ['UNIT', 'SPECIAL_POWER'], ['Resume ', '\'s ', ' countdown.']],
  ['NAMED_SET_SPECIAL_POWER_COUNTDOWN', 'Unit_/ Special power countdown timer -- set.', ['UNIT', 'SPECIAL_POWER', 'INT'], ['Set ', '\'s ', ' to ', ' seconds.']],
  ['NAMED_ADD_SPECIAL_POWER_COUNTDOWN', 'Unit_/ Special power countdown timer -- add seconds.', ['UNIT', 'SPECIAL_POWER', 'INT'], [' ', '\'s ', ' has ', ' seconds added to it.']],
  ['SKIRMISH_FIRE_SPECIAL_POWER_AT_MOST_COST', 'Skirmish_/ Special power -- fire at enemy\'s highest cost area.', ['SIDE', 'SPECIAL_POWER'], [' ', ' fire ', ' at enemy\'s most costly area.'], 2, 2],
  ['PLAYER_REPAIR_NAMED_STRUCTURE', 'Player_/ Repair named bridge or structure.', ['SIDE', 'UNIT'], ['Have ', ' repair ', '.']],
  ['NAMED_FIRE_SPECIAL_POWER_AT_WAYPOINT', 'Unit_/ Special power -- fire at location.', ['UNIT', 'SPECIAL_POWER', 'WAYPOINT'], [' ', ' fires ', ' at ', '.']],
  ['NAMED_FIRE_SPECIAL_POWER_AT_NAMED', 'Unit_/ Special power -- fire at unit.', ['UNIT', 'SPECIAL_POWER', 'UNIT'], [' ', ' fires ', ' at ', '.']],
  ['REFRESH_RADAR', 'Scripting_/ Refresh radar terrain.', [], ['Refresh radar terrain.']],
  ['NAMED_STOP', 'Unit_/ Set a specific unit to stop.', ['UNIT'], [' ', ' stops.']],
  ['TEAM_STOP', 'Team_/ Set to stop.', ['TEAM'], [' ', ' stops.']],
  ['TEAM_STOP_AND_DISBAND', 'Team_/ Set to stop, then disband.', ['TEAM'], [' ', ' stops, then disbands.']],
  ['TEAM_SET_OVERRIDE_RELATION_TO_TEAM', 'Team_/ Override a team\'s relationship to another team.', ['TEAM', 'TEAM', 'RELATION'], [' ', ' considers ', ' to be ', ' (rather than using the the player relationship).']],
  ['TEAM_REMOVE_OVERRIDE_RELATION_TO_TEAM', 'Team_/ Remove an override to a team\'s relationship to another team.', ['TEAM', 'TEAM'], [' ', ' uses the player relationship to ']],
  ['TEAM_REMOVE_ALL_OVERRIDE_RELATIONS', 'Team_/ Remove all overrides to team\'s relationship to teams and/or players.', ['TEAM'], [' ', ' uses the player relationship to all other teams and players.']],
  ['CAMERA_TETHER_NAMED', 'Camera_/ Tether camera to a specific unit.', ['UNIT', 'BOOLEAN', 'REAL'], ['Have the camera tethered to ', '.  Snap camera to object is ', '.  Amount of play is ', '.']],
  ['CAMERA_STOP_TETHER_NAMED', 'Camera_/ Stop tether to any units.', [], ['Stop tether to any units.']],
  ['CAMERA_SET_DEFAULT', 'Camera_/ Set default camera.', ['REAL', 'REAL', 'REAL'], ['Camera Pitch = ', '(0.0==default), angle = ', '(0.0 is N, 90.0 is W, etc), height = ', '(1.0==default).']],
  ['CAMERA_LOOK_TOWARD_OBJECT', 'Camera (R)_/ Rotate toward unit.', ['UNIT', 'REAL', 'REAL', 'REAL', 'REAL'], ['Rotate toward ', ', taking ', ' seconds and holding ', ' seconds, ease-in ', ' seconds, ease-out ', ' seconds.']],
  ['CAMERA_LOOK_TOWARD_WAYPOINT', 'Camera (R)_/ Rotate to look at a waypoint.', ['WAYPOINT', 'REAL', 'REAL', 'REAL', 'BOOLEAN'], ['Rotate to look at ', ', taking ', ' seconds, ease-in ', ' seconds, ease-out ', ' seconds, reverse rotation ', '.']],
  ['UNIT_DESTROY_ALL_CONTAINED', 'Unit_/ Kill all units contained within a specific transport or structure.', ['UNIT'], ['All units inside ', ' are killed.']],
  ['NAMED_FIRE_WEAPON_FOLLOWING_WAYPOINT_PATH', 'Unit_/ Fire waypoint-weapon following waypoint path.', ['UNIT', 'WAYPOINT_PATH'], [' ', ' fire waypoint-weapon following waypoints starting at ', '.']],
  ['TEAM_SET_OVERRIDE_RELATION_TO_PLAYER', 'Team_/ Override a team\'s relationship to another player.', ['TEAM', 'SIDE', 'RELATION'], [' ', ' considers ', ' to be ', ' (rather than using the the player relationship).']],
  ['TEAM_REMOVE_OVERRIDE_RELATION_TO_PLAYER', 'Team_/ Remove an override to a team\'s relationship to another player.', ['TEAM', 'SIDE'], [' ', ' uses the player relationship to ']],
  ['PLAYER_SET_OVERRIDE_RELATION_TO_TEAM', 'Player_/ Override a player\'s relationship to another team.', ['SIDE', 'TEAM', 'RELATION'], [' ', ' considers ', ' to be ', ' (rather than using the the player relationship).']],
  ['PLAYER_REMOVE_OVERRIDE_RELATION_TO_TEAM', 'Player_/ Remove an override to a player\'s relationship to another team.', ['SIDE', 'TEAM'], [' ', ' uses the player relationship to ']],
  ['UNIT_EXECUTE_SEQUENTIAL_SCRIPT', 'Unit_/ Set a specific unit to execute a script sequentially.', ['UNIT', 'SCRIPT'], [' ', ' executes ', ' sequentially.']],
  ['UNIT_EXECUTE_SEQUENTIAL_SCRIPT_LOOPING', 'Unit_/ Set a specific unit to execute a looping sequential script.', ['UNIT', 'SCRIPT', 'INT'], [' ', ' executes ', ' sequentially, ', ' times. (0=forever)']],
  ['TEAM_EXECUTE_SEQUENTIAL_SCRIPT', 'Team_/ Execute script sequentially -- start.', ['TEAM', 'SCRIPT'], [' ', ' executes ', ' sequentially.']],
  ['TEAM_EXECUTE_SEQUENTIAL_SCRIPT_LOOPING', 'Team_/ Execute script sequentially -- looping.', ['TEAM', 'SCRIPT', 'INT'], [' ', ' executes ', ' sequentially, ', ' times. (0=forever)']],
  ['UNIT_STOP_SEQUENTIAL_SCRIPT', 'Unit_/ Set a specific unit to stop executing a sequential script.', ['UNIT'], [' ', ' stops executing.']],
  ['TEAM_STOP_SEQUENTIAL_SCRIPT', 'Team_/ Execute script sequentially -- stop.', ['TEAM'], [' ', ' stops executing.']],
  ['UNIT_GUARD_FOR_FRAMECOUNT', 'Unit_/ Set to guard for some number of frames.', ['UNIT', 'INT'], [' ', ' guards for ', ' frames.']],
  ['UNIT_IDLE_FOR_FRAMECOUNT', 'Unit_/ Set to idle for some number of frames.', ['UNIT', 'INT'], [' ', ' idles for ', ' frames.']],
  ['TEAM_GUARD_FOR_FRAMECOUNT', 'Team_/ Set to guard -- number of frames.', ['TEAM', 'INT'], [' ', ' guards for ', ' frames.']],
  ['TEAM_IDLE_FOR_FRAMECOUNT', 'Team_/ Set to idle for some number of frames.', ['TEAM', 'INT'], [' ', ' idles for ', ' frames.']],
  ['WATER_CHANGE_HEIGHT', 'Map_/ Adjust water height to a new level', ['TRIGGER_AREA', 'REAL'], [' ', ' changes altitude to ']],
  ['WATER_CHANGE_HEIGHT_OVER_TIME', 'Map_/ Adjust water height to a new level with damage over time', ['TRIGGER_AREA', 'REAL', 'REAL', 'REAL'], [' ', ' changes altitude to ', ' in ', ' seconds doing ', ' dam_/sec.']],
  ['NAMED_USE_COMMANDBUTTON_ABILITY', 'Unit_/ Use commandbutton ability.', ['UNIT', 'COMMANDBUTTON_ABILITY'], [' ', ' use ', '.']],
  ['NAMED_USE_COMMANDBUTTON_ABILITY_ON_NAMED', 'Unit_/ Use commandbutton ability on an object.', ['UNIT', 'COMMANDBUTTON_ABILITY', 'UNIT'], [' ', ' use ', ' on ', '.']],
  ['NAMED_USE_COMMANDBUTTON_ABILITY_AT_WAYPOINT', 'Unit_/ Use commandbutton ability at a waypoint.', ['UNIT', 'COMMANDBUTTON_ABILITY', 'WAYPOINT'], [' ', ' use ', ' at ', '.']],
  ['NAMED_USE_COMMANDBUTTON_ABILITY_USING_WAYPOINT_PATH', 'Unit_/ Use commandbutton ability using a waypoint path.', ['UNIT', 'COMMANDBUTTON_ABILITY', 'WAYPOINT_PATH'], [' ', ' use ', ' to follow ', ' path.']],
  ['TEAM_USE_COMMANDBUTTON_ABILITY', 'Team_/ Use commandbutton ability.', ['TEAM', 'COMMANDBUTTON_ALL_ABILITIES'], [' ', ' use ', '.']],
  ['TEAM_USE_COMMANDBUTTON_ABILITY_ON_NAMED', 'Team_/ Use commandbutton ability on an object.', ['TEAM', 'COMMANDBUTTON_ALL_ABILITIES', 'UNIT'], [' ', ' use ', ' on ', '.']],
  ['TEAM_USE_COMMANDBUTTON_ABILITY_AT_WAYPOINT', 'Team_/ Use commandbutton ability at a waypoint.', ['TEAM', 'COMMANDBUTTON_ALL_ABILITIES', 'WAYPOINT'], [' ', ' use ', ' at ', '.']],
  ['MAP_SWITCH_BORDER', 'Map_/ Change the active boundary.', ['BOUNDARY'], [' ', ' becomes the active border.']],
  ['OBJECT_FORCE_SELECT', 'Scripting_/ Select the first object type on a team.', ['TEAM', 'OBJECT_TYPE', 'BOOLEAN', 'DIALOG'], [' ', ' \'s first ', ', centers in view (', ') while playing ']],
  ['RADAR_FORCE_ENABLE', 'Radar_/ Force enable the radar.', [], ['The radar is now forced to be enabled.']],
  ['RADAR_REVERT_TO_NORMAL', 'Radar_/ Revert radar to normal behavior.', [], ['The radar is now reverting to its normal behavior.']],
  ['SCREEN_SHAKE', 'Camera_/ Shake Screen.', ['SHAKE_INTENSITY'], ['The screen will shake with ']],
  ['TECHTREE_MODIFY_BUILDABILITY_OBJECT', 'Map_/ Adjust the tech tree for a specific object type.', ['OBJECT_TYPE', 'BUILDABLE'], [' ', ' becomes ']],
  ['SET_CAVE_INDEX', 'Unit_/ Set Cave connectivity index.', ['UNIT', 'INT'], ['Cave named ', ' is set to being connected to all caves of index ', ', but only if both Cave listings have no occupants. ']],
  ['WAREHOUSE_SET_VALUE', 'Unit_/ Set cash value of Warehouse.', ['UNIT', 'INT'], ['Warehouse named ', ' is set to having ', ' dollars worth of boxes. ']],
  ['SOUND_DISABLE_TYPE', 'Multimedia_/ Sound Events -- disable type.', ['SOUND'], [' ', ' is disabled.']],
  ['SOUND_ENABLE_TYPE', 'Multimedia_/ Sound Events -- enable type.', ['SOUND'], [' ', ' is enabled.']],
  ['SOUND_REMOVE_TYPE', 'Multimedia_/ Sound Events -- remove type.', ['SOUND'], [' ', ' is removed.']],
  ['SOUND_REMOVE_ALL_DISABLED', 'Multimedia_/ Sound Events -- remove all disabled.', [], ['Remove all disabled sound events.']],
  ['SOUND_ENABLE_ALL', 'Multimedia_/ Sound Events -- enable all.', [], ['Enable all sound events.']],
  ['AUDIO_OVERRIDE_VOLUME_TYPE', 'Multimedia_/ Sound Events -- override volume -- type.', ['SOUND', 'REAL'], [' ', ' play at ', '% of full volume.']],
  ['AUDIO_RESTORE_VOLUME_TYPE', 'Multimedia_/ Sound Events -- restore volume -- type.', ['SOUND'], [' ', ' play at normal volume.'], 1, 3],
  ['AUDIO_RESTORE_VOLUME_ALL_TYPE', 'Multimedia_/ Sound Events -- restore volume -- all.', [], ['All sound events play at normal volume.']],
  ['NAMED_SET_TOPPLE_DIRECTION', 'Unit_/ Set topple direction.', ['UNIT', 'COORD3D'], [' ', ' will topple towards ', ' if destroyed.']],
  ['UNIT_MOVE_TOWARDS_NEAREST_OBJECT_TYPE', 'Unit_/ Move unit towards the nearest object of a specific type.', ['UNIT', 'OBJECT_TYPE', 'TRIGGER_AREA'], [' ', ' will move towards the nearest ', ' within ']],
  ['TEAM_MOVE_TOWARDS_NEAREST_OBJECT_TYPE', 'Team_/ Move team towards the nearest object of a specific type.', ['TEAM', 'OBJECT_TYPE', 'TRIGGER_AREA'], [' ', ' will move towards the nearest ', ' within ']],
  ['SKIRMISH_ATTACK_NEAREST_GROUP_WITH_VALUE', 'Skirmish_/ Team attacks nearest group matching value comparison.', ['TEAM', 'COMPARISON', 'INT'], [' ', ' attacks nearest group worth ', ' ']],
  ['SKIRMISH_PERFORM_COMMANDBUTTON_ON_MOST_VALUABLE_OBJECT', 'Skirmish_/ Team performs command ability on most valuable object.', ['TEAM', 'COMMANDBUTTON_ALL_ABILITIES', 'REAL', 'BOOLEAN'], [' ', ' performs ', ' on most expensive object within ', ' ', ' (true = all valid sources, false = first valid source).']],
  ['SKIRMISH_WAIT_FOR_COMMANDBUTTON_AVAILABLE_ALL', 'Skirmish_/ Delay a sequential script until the specified command ability is ready - all.', ['SIDE', 'TEAM', 'COMMANDBUTTON_ALL_ABILITIES'], [' ', ' \'s ', ' all wait until ', ' is ready.']],
  ['SKIRMISH_WAIT_FOR_COMMANDBUTTON_AVAILABLE_PARTIAL', 'Skirmish_/ Delay a sequential script until the specified command ability is ready - partial.', ['SIDE', 'TEAM', 'COMMANDBUTTON_ALL_ABILITIES'], [' ', ' \'s ', ' wait until at least one member is ', ' ready.']],
  ['TEAM_SPIN_FOR_FRAMECOUNT', 'Team_/ Set to continue current action for some number of frames.', ['TEAM', 'INT'], [' ', ' continue their current action for at least ', ' frames.']],
  ['CAMERA_FADE_MULTIPLY', 'Camera_/Fade Effects/Fade using a multiply blend to black.'],
  ['CAMERA_ENABLE_SLAVE_MODE', 'Camera_/Enable 3DSMax Camera Animation Playback mode.', ['TEXT_STRING', 'TEXT_STRING'], ['Enable 3DSMax Camera playback of animation with thing name ', ' containing bone name ']],
  ['CAMERA_DISABLE_SLAVE_MODE', 'Camera_/Disable 3DSMax Camera Animation Playback mode.', [], ['Disable camera playback mode.']],
  ['CAMERA_ADD_SHAKER_AT', 'Camera_/Add Camera Shaker Effect at.', ['WAYPOINT', 'REAL', 'REAL', 'REAL'], ['Add Camera Shaker Effect at waypoint ', ' with Amplitude ', ' Duration (seconds) ', ' Radius.']],
  ['TEAM_ALL_USE_COMMANDBUTTON_ON_NAMED', 'Team_/ Use command ability -- all -- named enemy', ['TEAM', 'COMMANDBUTTON_ALL_ABILITIES', 'UNIT'], [' ', ' use ', '  on '], 2, 3],
  ['TEAM_ALL_USE_COMMANDBUTTON_ON_NEAREST_ENEMY_UNIT', 'Team_/ Use command ability -- all -- nearest enemy unit', ['TEAM', 'COMMANDBUTTON_ALL_ABILITIES'], [' ', ' use ', '  on nearest enemy unit.']],
  ['TEAM_ALL_USE_COMMANDBUTTON_ON_NEAREST_GARRISONED_BUILDING', 'Team_/ Use command ability -- all -- nearest enemy garrisoned building.', ['TEAM', 'COMMANDBUTTON_ALL_ABILITIES'], [' ', ' use ', '  on nearest enemy garrisoned building.']],
  ['TEAM_ALL_USE_COMMANDBUTTON_ON_NEAREST_KINDOF', 'Team_/ Use command ability -- all -- nearest enemy object with kind of.', ['TEAM', 'COMMANDBUTTON_ALL_ABILITIES', 'KIND_OF_PARAM'], [' ', ' use ', '  on nearest enemy with ', '', '.'], 3, 4],
  ['TEAM_ALL_USE_COMMANDBUTTON_ON_NEAREST_ENEMY_BUILDING', 'Team_/ Use command ability -- all -- nearest enemy building.', ['TEAM', 'COMMANDBUTTON_ALL_ABILITIES'], [' ', ' use ', '  on nearest enemy building.']],
  ['TEAM_ALL_USE_COMMANDBUTTON_ON_NEAREST_ENEMY_BUILDING_CLASS', 'Team_/ Use command ability -- all -- nearest enemy building kindof.', ['TEAM', 'COMMANDBUTTON_ALL_ABILITIES', 'KIND_OF_PARAM'], [' ', ' use ', '  on nearest enemy building with ']],
  ['TEAM_ALL_USE_COMMANDBUTTON_ON_NEAREST_OBJECTTYPE', 'Team_/ Use command ability -- all -- nearest object type.', ['TEAM', 'COMMANDBUTTON_ALL_ABILITIES', 'OBJECT_TYPE'], [' ', ' use ', ' on nearest object of type ', '.']],
  ['TEAM_PARTIAL_USE_COMMANDBUTTON', 'Team_/ Use command ability -- partial -- self.', ['REAL', 'TEAM', 'COMMANDBUTTON_ALL_ABILITIES'], [' ', '% of ', ' perform ', '.']],
  ['TEAM_CAPTURE_NEAREST_UNOWNED_FACTION_UNIT', 'Team_/ Capture unowned faction unit -- nearest.', ['TEAM'], [' ', ' capture the nearest unowned faction unit.']],
  ['PLAYER_CREATE_TEAM_FROM_CAPTURED_UNITS', 'Player_/ Create team from all captured units.', ['SIDE', 'TEAM'], [' ', ' creates a new ', ' from units it has captured. (There\'s nothing quite like being assaulted by your own captured units!)']],
  ['TEAM_WAIT_FOR_NOT_CONTAINED_ALL', 'Team_/ Delay a sequential script until the team is no longer contained - all', ['TEAM'], [' ', ' all delay until they are no longer contained.']],
  ['TEAM_WAIT_FOR_NOT_CONTAINED_PARTIAL', 'Team_/ Delay a sequential script until the team is no longer contained - partial', ['TEAM'], [' ', ' delay until at least one of them is no longer contained.']],
  ['TEAM_SET_EMOTICON', 'Team_/ Set emoticon for duration (-1.0 permanent, otherwise duration in sec).', ['TEAM', 'EMOTICON', 'REAL'], [' ', ' use ', ' emoticon for ', ' seconds.']],
  ['NAMED_SET_EMOTICON', 'Unit_/ Set emoticon for duration (-1.0 permanent, otherwise duration in sec).', ['UNIT', 'EMOTICON', 'REAL'], [' ', ' use ', ' emoticon for ', ' seconds.']],
  ['OBJECTLIST_ADDOBJECTTYPE', 'Scripting_/ Object Type List -- Add Object Type.', ['OBJECT_TYPE_LIST', 'OBJECT_TYPE'], [' ', ' : add ']],
  ['OBJECTLIST_REMOVEOBJECTTYPE', 'Scripting_/ Object Type List -- Remove Object Type.', ['OBJECT_TYPE_LIST', 'OBJECT_TYPE'], [' ', ' : remove ']],
  ['MAP_REVEAL_PERMANENTLY_AT_WAYPOINT', 'Map_/ Reveal map at waypoint -- permanently.', ['WAYPOINT', 'REAL', 'SIDE', 'REVEALNAME'], ['The map is permanently revealed at ', ' with a radius of ', ' for ', '. (Afterwards referred to as ', ').']],
  ['MAP_UNDO_REVEAL_PERMANENTLY_AT_WAYPOINT', 'Map_/ Reveal map at waypoint -- undo permanently.', ['REVEALNAME'], [' ', ' is undone.']],
  ['EVA_SET_ENABLED_DISABLED', 'Scripting_/ Enable or Disable EVA.', ['BOOLEAN'], ['Set EVA to be enabled ', ' (False to disable.)']],
  ['OPTIONS_SET_OCCLUSION_MODE', 'Scripting_/ Enable or Disable Occlusion (Drawing Behind Buildings).', ['BOOLEAN'], ['Set Occlusion to be enabled ', ' (False to disable.)']],
  ['OPTIONS_SET_DRAWICON_UI_MODE', 'Scripting_/ Enable or Disable Draw-icon UI.', ['BOOLEAN'], ['Set Draw-icon UI to be enabled ', ' (False to disable.)']],
  ['OPTIONS_SET_PARTICLE_CAP_MODE', 'Scripting_/ Enable or Disable Particle Cap.', ['BOOLEAN'], ['Set Particle Cap to be enabled ', ' (False to disable.)']],
  ['UNIT_AFFECT_OBJECT_PANEL_FLAGS', 'Unit_/ Affect flags set on object panel.', ['UNIT', 'OBJECT_PANEL_FLAG', 'BOOLEAN'], [' ', ' changes the value of flag ', ' to ', '.']],
  ['TEAM_AFFECT_OBJECT_PANEL_FLAGS', 'Team_/ Affect flags set on object panel - all.', ['TEAM', 'OBJECT_PANEL_FLAG', 'BOOLEAN'], [' ', ' change the value of flag ', ' to ', '.']],
  ['PLAYER_SELECT_SKILLSET', 'Player_/ Set the skillset for a computer player.', ['SIDE', 'INT'], [' ', ' uses skillset number ', ' (1-5).']],
  ['SCRIPTING_OVERRIDE_HULK_LIFETIME', 'Scripting_/ Hulk set override lifetime.', ['REAL'], ['Override hulk lifetime to ', ' seconds. Negative value reverts to normal behavior.']],
  ['NAMED_FACE_NAMED', 'Unit_/ Set unit to face another unit.', ['UNIT', 'UNIT'], [' ', ' begin facing ']],
  ['NAMED_FACE_WAYPOINT', 'Unit_/ Set unit to face a waypoint.', ['UNIT', 'WAYPOINT'], [' ', ' begin facing ']],
  ['TEAM_FACE_NAMED', 'Team_/ Set team to face another unit.', ['TEAM', 'UNIT'], [' ', ' begin facing ']],
  ['TEAM_FACE_WAYPOINT', 'Team_/ Set team to face a waypoint.', ['TEAM', 'WAYPOINT'], [' ', ' begin facing ']],
  ['COMMANDBAR_REMOVE_BUTTON_OBJECTTYPE', 'Scripting_/ Remove a command button from an object type.', ['COMMAND_BUTTON', 'OBJECT_TYPE'], [' ', ' is removed from all objects of type ', '.']],
  ['COMMANDBAR_ADD_BUTTON_OBJECTTYPE_SLOT', 'Scripting_/ Add a command button to an object type.', ['COMMAND_BUTTON', 'OBJECT_TYPE', 'INT'], [' ', ' is added to all objects of type ', ' in slot number ', ' (1-12).']],
  ['UNIT_SPAWN_NAMED_LOCATION_ORIENTATION', 'Unit_/ Spawn -- named unit on a team at a position with an orientation.', ['UNIT', 'OBJECT_TYPE', 'TEAM', 'COORD3D', 'ANGLE'], ['Spawn ', ' of type ', ' on team ', ' at position (', '), rotated ', ' .']],
  ['PLAYER_AFFECT_RECEIVING_EXPERIENCE', 'Player_/ Change the modifier to generals experience that a player receives.', ['SIDE', 'REAL'], [' ', ' gains experience at ', ' times the usual rate (0.0 for no gain, 1.0 for normal rate)']],
  ['SOUND_SET_VOLUME', 'Multimedia_/ Set the current sound volume.', ['REAL'], ['Set the desired sound volume to ', '%. (0-100)']],
  ['SPEECH_SET_VOLUME', 'Multimedia_/ Set the current speech volume.', ['REAL'], ['Set the desired speech volume to ', '%. (0-100)']],
  ['OBJECT_ALLOW_BONUSES', 'Map_/ Adjust Object Bonuses based on difficulty.', ['BOOLEAN'], ['Enable Object Bonuses based on difficulty ', ' (true to enable, false to disable).']],
  ['TEAM_GUARD_IN_TUNNEL_NETWORK', 'Team_/ Set to guard - from inside tunnel network.', ['TEAM'], [' ', ' Enter and guard from tunnel network.']],
  ['LOCALDEFEAT', 'Multiplayer_/ Announce local defeat.', [], ['Show \'Game Over\' window']],
  ['VICTORY', 'Multiplayer_/ Announce victory.', [], ['Show \'Victorious\' window and end game']],
  ['DEFEAT', 'Multiplayer_/ Announce defeat.', [], ['Show \'Defeated\' window and end game']],
  ['RESIZE_VIEW_GUARDBAND', 'Map_/ Resize view guardband.', ['REAL', 'REAL'], ['Allow bigger objects to be perceived as onscreen near the edge (', ',', ') Width then height, in world units.']],
  ['DELETE_ALL_UNMANNED', 'Scripting_/ Delete all unmanned (sniped) vehicles.', [], ['Delete all unmanned (sniped) vehicles.']],
  ['CHOOSE_VICTIM_ALWAYS_USES_NORMAL', 'Map_/ Force ChooseVictim to ignore game difficulty and always use Normal setting.', ['BOOLEAN'], ['Force ChooseVictim to ignore game difficulty and always use Normal setting ', ' (true to enable, false to disable).']],
  ['SET_TRAIN_HELD', 'Unit/ Set a train to stay at a station. TRUE = stay. FALSE = go-ahead.', ['UNIT', 'BOOLEAN'], [' ', ' sets its held status to ']],
  ['NAMED_SET_EVAC_LEFT_OR_RIGHT', 'Unit/ Set which side of a container (likely a train) you want the riders to exit on.', ['UNIT', 'LEFT_OR_RIGHT'], [' ', ' will exit its riders on its ']],
  ['ENABLE_OBJECT_SOUND', 'Multimedia_/Sound Effect/Enable object\'s ambient sound', ['UNIT'], ['Enable (or trigger) ', '\'s ambient sound.']],
  ['DISABLE_OBJECT_SOUND', 'Multimedia_/Sound Effect/Disable object\'s ambient sound', ['UNIT'], ['Disable ', '\'s ambient sound.']],
  ['SHOW_WEATHER', 'Map/Environment/Show Weather.', ['BOOLEAN'], ['Show Weather = ']],
]

const conditionTemplates: TemplateRow<keyof typeof Condition_ConditionType>[] = [
  ['CONDITION_FALSE', 'Scripting_/ False.', [], ['False.']],
  ['COUNTER', 'Scripting_/ Counter compared to a value.', ['COUNTER', 'COMPARISON', 'INT'], ['Counter ', ' IS ', ' ']],
  ['UNIT_HEALTH', 'Unit_/ Unit health % compared to a value.', ['UNIT', 'COMPARISON', 'INT'], [' ', ' Health IS ', ' ', ' percent.']],
  ['FLAG', 'Scripting_/ Flag compared to a value.', ['FLAG', 'BOOLEAN'], [' ', ' IS ']],
  ['TEAM_STATE_IS', 'Team_/ Team state is.', ['TEAM', 'TEAM_STATE'], [' ', ' state IS ']],
  ['TEAM_STATE_IS_NOT', 'Team_/ Team state is not.', ['TEAM', 'TEAM_STATE'], [' ', ' state IS NOT ']],
  ['CONDITION_TRUE', 'Scripting_/ True.', [], ['True.']],
  ['TIMER_EXPIRED', 'Scripting_/ Timer expired.', ['COUNTER'], ['Timer ', ' has expired.']],
  ['PLAYER_ALL_DESTROYED', 'Player_/ All destroyed.', ['SIDE'], ['Everything belonging to  ', ' has been destroyed.']],
  ['PLAYER_ALL_BUILDFACILITIES_DESTROYED', 'Player_/ All factories destroyed.', ['SIDE'], ['All factories belonging to  ', ' have been destroyed.']],
  ['TEAM_INSIDE_AREA_PARTIALLY', 'Team_/ Team has units in an area.', ['TEAM', 'TRIGGER_AREA', 'SURFACES_ALLOWED'], [' ', ' has one or more units in ', ' (', ').']],
  ['NAMED_INSIDE_AREA', 'Unit_/ Unit entered area.', ['UNIT', 'TRIGGER_AREA'], [' ', ' is in ', ' (', ').']],
  ['TEAM_DESTROYED', 'Team_/ Team is destroyed.', ['TEAM'], [' ', ' has been destroyed.']],
  ['NAMED_DESTROYED', 'Unit_/ Unit is destroyed.', ['UNIT'], [' ', ' has been destroyed.']],
  ['NAMED_DYING', 'Unit_/ Unit is dying.', ['UNIT'], [' ', ' has been killed, but still on screen.']],
  ['NAMED_TOTALLY_DEAD', 'Unit_/ Unit is finished dying.', ['UNIT'], [' ', ' has been killed, and is finished dying.']],
  ['BRIDGE_BROKEN', 'Unit_/ Bridge is broken.', ['BRIDGE'], [' ', ' has been broken.']],
  ['BRIDGE_REPAIRED', 'Unit_/ Bridge is repaired.', ['BRIDGE'], [' ', ' has been repaired.']],
  ['NAMED_NOT_DESTROYED', 'Unit_/ Unit exists and is alive.', ['UNIT'], [' ', ' exists and is alive.']],
  ['TEAM_HAS_UNITS', 'Team_/ Team has units.', ['TEAM'], [' ', ' has one or more units.']],
  ['CAMERA_MOVEMENT_FINISHED', 'Camera_/ Camera movement finished.', [], ['The camera movement has finished.']],
  ['NAMED_INSIDE_AREA', 'Unit_/ Unit inside an area.', ['UNIT', 'TRIGGER_AREA'], [' ', ' is inside ']],
  ['NAMED_OUTSIDE_AREA', 'Unit_/ Unit outside an area.', ['UNIT', 'TRIGGER_AREA'], [' ', ' is outside ']],
  ['TEAM_INSIDE_AREA_ENTIRELY', 'Team_/ Team completely inside an area.', ['TEAM', 'TRIGGER_AREA', 'SURFACES_ALLOWED'], [' ', ' is all inside ', ' (', ').']],
  ['TEAM_OUTSIDE_AREA_ENTIRELY', 'Team_/ Team is completely outside an area.', ['TEAM', 'TRIGGER_AREA', 'SURFACES_ALLOWED'], [' ', ' is completely outside ', ' (', ').']],
  ['NAMED_ATTACKED_BY_OBJECTTYPE', 'Unit_/ Unit is attacked by a specific unit type.', ['UNIT', 'OBJECT_TYPE'], [' ', ' has been attacked by a(n) ']],
  ['TEAM_ATTACKED_BY_OBJECTTYPE', 'Team_/ Team is attacked by a specific unit type.', ['TEAM', 'OBJECT_TYPE'], [' ', ' has been attacked by a(n) ']],
  ['NAMED_ATTACKED_BY_PLAYER', 'Unit_/ Unit has been attacked by a player.', ['UNIT', 'SIDE'], [' ', ' has been attacked by ']],
  ['TEAM_ATTACKED_BY_PLAYER', 'Team_/ Team has been attacked by a player.', ['TEAM', 'SIDE'], [' ', ' has been attacked by ']],
  ['BUILT_BY_PLAYER', 'Player_/ Player has built an object type.', ['OBJECT_TYPE', 'SIDE'], [' ', ' has been built by ']],
  ['NAMED_CREATED', 'Unit_/ Unit has been created.', ['UNIT'], [' ', ' has been created.']],
  ['TEAM_CREATED', 'Team_/ Team has been created.', ['TEAM'], [' ', ' has been created.']],
  ['PLAYER_HAS_CREDITS', 'Player_/ Player has (comparison) to a number of credits.', ['INT', 'COMPARISON', 'SIDE'], [' ', ' is ', ' the number of credits possessed by ']],
  ['NAMED_DISCOVERED', 'Player_/ Player has discovered a specific unit.', ['UNIT', 'SIDE'], [' ', ' has been discovered by ']],
  ['NAMED_BUILDING_IS_EMPTY', 'Unit_/ A specific building is empty.', ['UNIT'], [' ', ' is empty.']],
  ['BUILDING_ENTERED_BY_PLAYER', 'Player_/ Player has entered a specific building.', ['SIDE', 'UNIT'], [' ', ' has entered building named ']],
  ['ENEMY_SIGHTED', 'Unit_/ Unit has sighted a(n) friendly/neutral/enemy unit belonging to a side.', ['UNIT', 'RELATION', 'SIDE'], [' ', ' sees a(n) ', ' unit belonging to ', '.']],
  ['TYPE_SIGHTED', 'Unit_/ Unit has sighted a type of unit belonging to a side.', ['UNIT', 'OBJECT_TYPE', 'SIDE'], [' ', ' sees a(n) ', ' belonging to ', '.']],
  ['TEAM_DISCOVERED', 'Player_/ Player has discovered a team.', ['TEAM', 'SIDE'], [' ', ' has been discovered by ']],
  ['MISSION_ATTEMPTS', 'Player_/ Player has attempted the mission a number of times.', ['SIDE', 'COMPARISON', 'INT'], [' ', ' has attempted the mission ', ' ', ' times.']],
  ['NAMED_OWNED_BY_PLAYER', 'Player_/ Player owns the specific Unit.', ['UNIT', 'SIDE'], [' ', ' is owned by ']],
  ['TEAM_OWNED_BY_PLAYER', 'Player_/ Player owns a specific team.', ['TEAM', 'SIDE'], [' ', ' is owned by ']],
  ['PLAYER_HAS_N_OR_FEWER_BUILDINGS', 'Player_/ Player currently owns N or fewer buildings.', ['SIDE', 'INT'], [' ', ' currently owns ', ' or fewer buildings.']],
  ['PLAYER_HAS_N_OR_FEWER_FACTION_BUILDINGS', 'Player_/ Player currently owns N or fewer faction buildings.', ['SIDE', 'INT'], [' ', ' currently owns ', ' or fewer faction buildings.']],
  ['PLAYER_HAS_POWER', 'Player_/ Player\'s base currently has power.', ['SIDE'], [' ', ' buildings are powered.']],
  ['PLAYER_HAS_NO_POWER', 'Player_/ Player\'s base currently has no power.', ['SIDE'], [' ', ' buildings are not powered.']],
  ['NAMED_REACHED_WAYPOINTS_END', 'Unit_/ Unit has reached the end of a specific waypoint path.', ['UNIT', 'WAYPOINT_PATH'], [' ', ' has reached the end of ']],
  ['TEAM_REACHED_WAYPOINTS_END', 'Team_/ Team has reached the end of a specific waypoint path.', ['TEAM', 'WAYPOINT_PATH'], [' ', ' has reached the end of ']],
  ['NAMED_SELECTED', 'Unit_/ Unit currently selected.', ['UNIT'], [' ', ' is currently selected.']],
  ['NAMED_ENTERED_AREA', 'Unit_/ Unit enters an area.', ['UNIT', 'TRIGGER_AREA'], [' ', ' enters ']],
  ['NAMED_EXITED_AREA', 'Unit_/ Unit exits an area.', ['UNIT', 'TRIGGER_AREA'], [' ', ' exits ']],
  ['TEAM_ENTERED_AREA_ENTIRELY', 'Team_/ Team entirely enters an area.', ['TEAM', 'TRIGGER_AREA', 'SURFACES_ALLOWED'], [' ', ' all enter ', ' (', ').']],
  ['TEAM_ENTERED_AREA_PARTIALLY', 'Team_/ One unit enters an area.', ['TEAM', 'TRIGGER_AREA', 'SURFACES_ALLOWED'], ['One unit from ', ' enters ', ' (', ').']],
  ['TEAM_EXITED_AREA_ENTIRELY', 'Team_/ Team entirely exits an area.', ['TEAM', 'TRIGGER_AREA', 'SURFACES_ALLOWED'], [' ', ' all exit ', ' (', ').']],
  ['TEAM_EXITED_AREA_PARTIALLY', 'Team_/ One unit exits an area.', ['TEAM', 'TRIGGER_AREA', 'SURFACES_ALLOWED'], ['One unit from ', ' exits ', ' (', ').']],
  ['MULTIPLAYER_ALLIED_VICTORY', 'Multiplayer_/ Multiplayer allied victory.', [], ['The multiplayer game has ended in victory for the local player and his allies.']],
  ['MULTIPLAYER_ALLIED_DEFEAT', 'Multiplayer_/ Multiplayer allied defeat.', [], ['The multiplayer game has ended in defeat for the local player and his allies.']],
  ['MULTIPLAYER_PLAYER_DEFEAT', 'Multiplayer_/ Multiplayer local player defeat check.', [], ['Everything belonging to the local player has been destroyed, but his allies may or may not have been defeated.']],
  ['HAS_FINISHED_VIDEO', 'Multimedia_/ Video has completed playing.', ['MOVIE'], [' ', ' has completed playing.']],
  ['HAS_FINISHED_SPEECH', 'Multimedia_/ Speech has completed playing.', ['DIALOG'], [' ', ' has completed playing.']],
  ['HAS_FINISHED_AUDIO', 'Multimedia_/ Sound has completed playing.', ['SOUND'], [' ', ' has completed playing.']],
  ['PLAYER_TRIGGERED_SPECIAL_POWER', 'Player_/ Player starts using a special power.', ['SIDE', 'SPECIAL_POWER'], ['Player ', ' starts using ', '.']],
  ['PLAYER_TRIGGERED_SPECIAL_POWER_FROM_NAMED', 'Player_/ Player start using a special power from a named unit.', ['SIDE', 'SPECIAL_POWER', 'UNIT'], ['Player ', ' starts using ', ' from ', '.']],
  ['PLAYER_MIDWAY_SPECIAL_POWER', 'Player_/ Player is midway through using a special power.', ['SIDE', 'SPECIAL_POWER'], ['Player ', ' is midway using ', '.']],
  ['PLAYER_MIDWAY_SPECIAL_POWER_FROM_NAMED', 'Player_/ Player is midway through using a special power from a named unit.', ['SIDE', 'SPECIAL_POWER', 'UNIT'], ['Player ', ' is midway using ', ' from ', '.']],
  ['PLAYER_COMPLETED_SPECIAL_POWER', 'Player_/ Player completed using a special power.', ['SIDE', 'SPECIAL_POWER'], ['Player ', ' completed using ', '.']],
  ['PLAYER_COMPLETED_SPECIAL_POWER_FROM_NAMED', 'Player_/ Player completed using a special power from a named unit.', ['SIDE', 'SPECIAL_POWER', 'UNIT'], ['Player ', ' completed using ', ' from ', '.']],
  ['PLAYER_ACQUIRED_SCIENCE', 'Player_/ Player acquired a Science.', ['SIDE', 'SCIENCE'], ['Player ', ' acquired ', '.']],
  ['PLAYER_CAN_PURCHASE_SCIENCE', 'Player_/ Player can purchase a particular Science (has all prereqs & points).', ['SIDE', 'SCIENCE'], ['Player ', ' can purchase ', '.']],
  ['PLAYER_HAS_SCIENCEPURCHASEPOINTS', 'Player_/ Player has a certain number of Science Purchase Points available.', ['SIDE', 'INT'], ['Player ', ' has at least ', ' Science Purchase Points available.']],
  ['NAMED_HAS_FREE_CONTAINER_SLOTS', 'Unit_/ Unit has free container slots.', ['UNIT'], [' ', ' has free container slots.']],
  ['PLAYER_BUILT_UPGRADE', 'Player_/ Player built an upgrade.', ['SIDE', 'UPGRADE'], ['Player ', ' built ', '.']],
  ['PLAYER_BUILT_UPGRADE_FROM_NAMED', 'Player_/ Player built an upgrade from a named unit.', ['SIDE', 'UPGRADE', 'UNIT'], ['Player ', ' built ', ' from ', '.']],
  ['PLAYER_DESTROYED_N_BUILDINGS_PLAYER', 'Player_/ Player destroyed N or more of an opponent\'s buildings.', ['SIDE', 'INT', 'SIDE'], ['Player ', ' destroyed ', ' or more buildings owned by ', '.']],
  ['PLAYER_HAS_OBJECT_COMPARISON', 'Player_/ Player has (comparison) unit type.', ['SIDE', 'COMPARISON', 'INT', 'OBJECT_TYPE'], [' ', ' has ', ' ', ' unit or structure of type ']],
  ['PLAYER_HAS_COMPARISON_UNIT_TYPE_IN_TRIGGER_AREA', 'Player_/ Player has (comparison) unit type in an area.', ['SIDE', 'COMPARISON', 'INT', 'OBJECT_TYPE', 'TRIGGER_AREA'], [' ', ' has ', ' ', ' unit or structure of type ', ' in the ']],
  ['PLAYER_HAS_COMPARISON_UNIT_KIND_IN_TRIGGER_AREA', 'Player_/ Player has (comparison) kind of unit or structure in an area.', ['SIDE', 'COMPARISON', 'INT', 'KIND_OF_PARAM', 'TRIGGER_AREA'], [' ', ' has ', ' ', ' unit or structure with ', ' in the ']],
  ['PLAYER_POWER_COMPARE_PERCENT', 'Player_/ Player has (comparison) percent power supply to consumption.', ['SIDE', 'COMPARISON', 'INT'], [' ', ' has ', ' ', ' percent power supply ratio.']],
  ['PLAYER_EXCESS_POWER_COMPARE_VALUE', 'Player_/ Player has (comparison) kilowatts excess power supply.', ['SIDE', 'COMPARISON', 'INT'], [' ', ' has ', ' ', ' excess kilowatts power supply.']],
  ['UNIT_EMPTIED', 'Unit_/ Unit has emptied its contents.', ['UNIT'], [' ', ' emptied its contents.']],
  ['SKIRMISH_SPECIAL_POWER_READY', 'Skirmish_/ Player\'s special power is ready to fire.', ['SIDE', 'SPECIAL_POWER'], [' ', ' is ready to fire ', '.']],
  ['UNIT_HAS_OBJECT_STATUS', 'Unit_/ Unit has object status.', ['UNIT', 'OBJECT_STATUS'], [' ', ' has ']],
  ['TEAM_ALL_HAS_OBJECT_STATUS', 'Team_/ Team has object status - all.', ['TEAM', 'OBJECT_STATUS'], [' ', ' has ']],
  ['TEAM_SOME_HAVE_OBJECT_STATUS', 'Team_/ Team has object status - partial.', ['TEAM', 'OBJECT_STATUS'], [' ', ' has ']],
  ['SKIRMISH_VALUE_IN_AREA', 'Skirmish Only_/ Player has total value in area.', ['SIDE', 'COMPARISON', 'INT', 'TRIGGER_AREA'], [' ', ' has ', ' ', ' within area ']],
  ['SKIRMISH_PLAYER_FACTION', 'Skirmish_/ Player is faction. - untested', ['SIDE', 'FACTION_NAME'], [' ', ' is ']],
  ['SKIRMISH_SUPPLIES_VALUE_WITHIN_DISTANCE', 'Skirmish Only_/ Supplies are within specified distance.', ['SIDE', 'REAL', 'TRIGGER_AREA', 'REAL'], [' ', ' has supplies within ', ' of ', ' worth at least ']],
  ['SKIRMISH_TECH_BUILDING_WITHIN_DISTANCE', 'Skirmish Only_/ Tech building is within specified distance.', ['SIDE', 'REAL', 'TRIGGER_AREA'], [' ', ' has a tech building within ', ' of ']],
  ['SKIRMISH_COMMAND_BUTTON_READY_ALL', 'Skirmish_/ Command Ability is ready - all.', ['SIDE', 'TEAM', 'COMMANDBUTTON_ALL_ABILITIES'], [' ', '\'s ', ' are ready to use ', ' (all applicable members).']],
  ['SKIRMISH_COMMAND_BUTTON_READY_PARTIAL', 'Skirmish_/ Command Ability is ready - partial', ['SIDE', 'TEAM', 'COMMANDBUTTON_ALL_ABILITIES'], [' ', '\'s ', ' are ready to use ', ' (at least one member).']],
  ['SKIRMISH_UNOWNED_FACTION_UNIT_EXISTS', 'Skirmish_/ Unowned faction unit -- comparison.', ['SIDE', 'COMPARISON', 'INT'], [' ', '. There are ', ' ', ' unowned faction units.']],
  ['SKIRMISH_PLAYER_HAS_PREREQUISITE_TO_BUILD', 'Skirmish_/ Player has prerequisites to build an object type.', ['SIDE', 'OBJECT_TYPE'], [' ', ' can build ', '.']],
  ['SKIRMISH_PLAYER_HAS_COMPARISON_GARRISONED', 'Skirmish_/ Player has garrisoned buildings -- comparison.', ['SIDE', 'COMPARISON', 'INT'], [' ', ' has ', ' ', ' garrisoned buildings.']],
  ['SKIRMISH_PLAYER_HAS_COMPARISON_CAPTURED_UNITS', 'Skirmish_/ Player has captured units -- comparison', ['SIDE', 'COMPARISON', 'INT'], [' ', ' has captured ', ' ', ' units.']],
  ['SKIRMISH_NAMED_AREA_EXIST', 'Skirmish_/ Area exists.', ['SIDE', 'TRIGGER_AREA'], [' ', '. ', ' exists.']],
  ['SKIRMISH_PLAYER_HAS_UNITS_IN_AREA', 'Skirmish_/ Player has units in an area', ['SIDE', 'TRIGGER_AREA'], [' ', ' has units in ', '.']],
  ['SKIRMISH_PLAYER_HAS_BEEN_ATTACKED_BY_PLAYER', 'Skirmish_/ Player has been attacked by player.', ['SIDE', 'SIDE'], [' ', ' has been attacked by ', '.']],
  ['SKIRMISH_PLAYER_IS_OUTSIDE_AREA', 'Skirmish_/ Player doesn\'t have units in an area.', ['SIDE', 'TRIGGER_AREA'], [' ', ' has doesn\'t have units in ', '.']],
  ['SKIRMISH_PLAYER_HAS_DISCOVERED_PLAYER', 'Skirmish_/ Player has discovered another player.', ['SIDE', 'SIDE'], [' ', ' has discovered ', '.']],
  ['MUSIC_TRACK_HAS_COMPLETED', 'Multimedia_/ Music track has completed some number of times.', ['MUSIC', 'INT'], [' ', ' has completed at least ', ' times. (NOTE: This can only be used to start other music. USING THIS SCRIPT IN ANY OTHER WAY WILL CAUSE REPLAYS TO NOT WORK.)']],
  ['SUPPLY_SOURCE_SAFE', 'Skirmish_/ Supply source is safe.', ['SIDE', 'INT'], [' ', ' closest supply src with at least ', ' available resources is SAFE from enemy influence.']],
  ['SUPPLY_SOURCE_ATTACKED', 'Skirmish_/ Supply source is attacked.', ['SIDE'], [' ', ' supply source is under attack.']],
  ['START_POSITION_IS', 'Skirmish_/ Start position.', ['SIDE', 'INT'], [' ', ' starting position is ', ' .']],
  ['PLAYER_LOST_OBJECT_TYPE', 'Player_/ Player has lost an object of type.', ['SIDE', 'OBJECT_TYPE'], [' ', ' has lost an object of type ', ' (can be an object type list).']],
]

function fillTemplate(curTemplate: Template, [internalName, uiName, parameters, uiStrings, numParameters, numUiStrings]: TemplateRow<string>): void {
  curTemplate.m_internalName = internalName
  curTemplate.m_uiName = uiName
  if (!parameters || !uiStrings) return
  curTemplate.m_numParameters = numParameters ?? parameters.length
  parameters.forEach((parameter, i) => { curTemplate.m_parameters[i] = Parameter_ParameterType[parameter] })
  curTemplate.m_numUiStrings = numUiStrings ?? uiStrings.length
  uiStrings.forEach((uiString, i) => { curTemplate.m_uiStrings[i] = uiString })
}

/** The function's static variable. */
export const ScriptEngine_getTeamNamed = { warnCount: 0 }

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
  m_skirmishHumanPlayer: Player | null = null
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
  m_objectCounts: (Map<string, number>)[] = Array.from({ length: 16 }, () => new Map())
  m_completedVideo: (string)[] = []
  m_testingSpeech: ([string, number])[] = []
  m_testingAudio: ([string, number])[] = []
  m_uiInteractions: (string)[] = []
  m_triggeredSpecialPowers: (([string, ObjectID])[])[] = Array.from({ length: 16 }, () => [])
  m_midwaySpecialPowers: (([string, ObjectID])[])[] = Array.from({ length: 16 }, () => [])
  m_finishedSpecialPowers: (([string, ObjectID])[])[] = Array.from({ length: 16 }, () => [])
  m_completedUpgrades: (([string, ObjectID])[])[] = Array.from({ length: 16 }, () => [])
  m_acquiredSciences: ((ScienceType)[])[] = Array.from({ length: 16 }, () => [])
  m_toppleDirections: ([string, Coord3D])[] = []
  m_namedReveals: (NamedReveal)[] = []
  m_breezeInfo: BreezeInfo = new BreezeInfo()
  m_gameDifficulty: GameDifficulty = 0 as GameDifficulty
  m_freezeByScript: boolean = false
  m_allObjectTypeLists: (ObjectTypes | null)[] = []
  m_objectsShouldReceiveDifficultyBonus: boolean = true
  m_ChooseVictimAlwaysUsesNormal: boolean = false
  m_shownMPLocalDefeatWindow: boolean = false
  constructor() {
    super()
    ScriptEngineFile.st_CanAppCont = true
    ScriptEngineFile.st_LastCurrentFrame = ScriptEngineFile.st_CurrentFrame = 0
    // By default, difficulty should be normal.
    this.setGlobalDifficulty(GameDifficulty.DIFFICULTY_NORMAL)
  }
  override destroy(): void {
    if (ScriptEngineFile.st_DebugDLL) {
      const proc = GetProcAddress(ScriptEngineFile.st_DebugDLL, 'DestroyDebugDialog')
      if (proc) {
        proc()
      }

      FreeLibrary(ScriptEngineFile.st_DebugDLL)
      ScriptEngineFile.st_DebugDLL = null
    }

    if (ScriptEngineFile.st_ParticleDLL) {
      const proc = GetProcAddress(ScriptEngineFile.st_ParticleDLL, 'DestroyParticleSystemDialog')
      if (proc) {
        proc()
      }

      FreeLibrary(ScriptEngineFile.st_ParticleDLL)
      ScriptEngineFile.st_ParticleDLL = null
    }

    this.reset() // just in case.
    super.destroy()
  }
  override init(): void {
    // DebugWindow.dll and ParticleEditor.dll, which -scriptDebug and -particleEdit ask for, are not loaded: st_DebugDLL and st_ParticleDLL stay null.
    if (G.TheScriptActions) G.TheScriptActions.init()
    if (G.TheScriptConditions) G.TheScriptConditions.init()

    for (const row of actionTemplates) fillTemplate(this.m_actionTemplates[ScriptAction_ScriptActionType[row[0]]]!, row)
    for (const row of conditionTemplates) fillTemplate(this.m_conditionTemplates[Condition_ConditionType[row[0]]]!, row)

    for (let i = 0; i < Condition_ConditionType.NUM_ITEMS; i++) {
      const curTemplate = this.m_conditionTemplates[i]!
      curTemplate.m_uiName += `[${i}]`
      curTemplate.m_internalNameKey = NAMEKEY(curTemplate.m_internalName)
    }
    for (let i = 0; i < ScriptAction_ScriptActionType.NUM_ITEMS; i++) {
      const curTemplate = this.m_actionTemplates[i]!
      curTemplate.m_uiName += `[${i}]`
      curTemplate.m_internalNameKey = NAMEKEY(curTemplate.m_internalName)
    }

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
    this.m_skirmishHumanPlayer = null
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

    _updateCurrentParticleCap()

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
    for (let i = 0; i < ScriptEngine_MAX_ATTACK_PRIORITIES; ++i) this.m_attackPriorityInfo[i]!.reset()

    // clear out all of our object counts.
    for (let i = 0; i < MAX_PLAYER_COUNT; ++i) this.m_objectCounts[i]!.clear()

    // clear topple directions
    this.m_toppleDirections.length = 0
  }
  override update(): void {
    if (this.m_firstUpdate) {
      this.createNamedCache()
      this.particleEditorUpdate()
      this.m_firstUpdate = false
    } else {
      this.particleEditorUpdate()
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
    _updateFrameNumber()
    if (this.isTimeFrozenDebug()) {
      ScriptEngineFile.st_LastCurrentFrame = ScriptEngineFile.st_CurrentFrame - 1 // Force us to get clean result from CanAppContinue
      return
    }

    if (this.m_fade !== ScriptEngine_TFade.FADE_NONE) {
      this.updateFades()
    }

    if (this.m_endGameTimer >= 0) {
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

    // Script debugger stuff
    ScriptEngineFile.st_CurrentFrame++
    if (ScriptEngineFile.st_DebugDLL) {
      for (let j = 1; j < this.m_numCounters; ++j) {
        _adjustVariable(this.m_counters[j]!.name, this.m_counters[j]!.value)
      }

      for (let k = 1; k < this.m_numFlags; ++k) {
        _adjustVariable(this.m_flags[k]!.name, this.m_flags[k]!.value ? 1 : 0)
      }
    }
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
  removeSequentialScript(scriptToRemove: SequentialScript | null): void {}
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
  getStats(curTime: Ref<number> | null, script1Time: Ref<number> | null, script2Time: Ref<number> | null): string {
    curTime!.value = 0
    script1Time!.value = 0
    script2Time!.value = 0
    return 'Script Engine Profiling disabled.'
  }
  newMap(): void {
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
      } else {
        this.AppendDebugMessage('***Attempting to call script that is not a subroutine:***', false)
        this.AppendDebugMessage(scriptName, false)
      }
    } else {
      const pScript = this.findScript(scriptName)
      if (pScript !== null) {
        if (pScript.isSubroutine()) {
          this.executeScript(pScript)
        } else {
          this.AppendDebugMessage('***Attempting to call script that is not a subroutine:***', false)
          this.AppendDebugMessage(scriptName, false)
        }
      } else {
        this.AppendDebugMessage('***Script not defined:***', false)
        this.AppendDebugMessage(scriptName, false)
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
      } else {
        this.AppendDebugMessage('***Attempting to call script that is not a subroutine:***', false)
        this.AppendDebugMessage(scriptName, false)
      }
    } else {
      const pScript = this.findScript(scriptName)
      if (pScript !== null) {
        if (pScript.isSubroutine()) {
          this.executeScript(pScript)
        } else {
          this.AppendDebugMessage('***Attempting to call script that is not a subroutine:***', false)
          this.AppendDebugMessage(scriptName, false)
        }
      } else {
        this.AppendDebugMessage('***Script not defined:***', false)
        this.AppendDebugMessage(scriptName, false)
      }
    }
    this.m_callingObject = pSavCallingObject
  }
  getTeamNamed(teamName: string): Team | null {
    const is_GeneralsChallengeContext = G.TheCampaignManager!.getCurrentCampaign()?.m_isChallengeCampaign ?? false
    if (teamName === TEAM_THE_PLAYER && is_GeneralsChallengeContext) {
      // Designers have built their Generals' Challenge maps, referencing "teamThePlayer" meaning the local player's default (parent) team.
      // However, they've also built many of their single player maps with this string, where "teamThePlayer" is not intended as an alias.
      return G.ThePlayerList!.getLocalPlayer()!.getDefaultTeam()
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
      const theTeam = theTeamProto.getFirstItemIn_TeamInstanceList()
      if (theTeam && theTeam.isActive()) {
        return theTeam
      }
      return null // team wasn't active.
    }

    if (theTeamProto.countTeamInstances() > 1) {
      if (ScriptEngine_getTeamNamed.warnCount < 10) {
        ScriptEngine_getTeamNamed.warnCount++
        this.AppendDebugMessage('***Referencing multiple team by unspecific instance:***', false)
        this.AppendDebugMessage(teamName, false)
      }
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
    if (this.m_currentPlayer === null) this.AppendDebugMessage('***Unexpected NULL player:***', false)
    return this.m_currentPlayer
  }
  getPlayerFromAsciiString(playerString: string): Player | null {
    const is_GeneralsChallengeContext = G.TheCampaignManager!.getCurrentCampaign()?.m_isChallengeCampaign ?? false
    if (playerString === LOCAL_PLAYER || (playerString === THE_PLAYER && is_GeneralsChallengeContext)) {
      // Designers have built their Generals' Challenge maps, referencing "ThePlayer" meaning the local player.
      // However, they've also built many of their single player maps with this string, where "ThePlayer" is not intended as an alias.
      return G.ThePlayerList!.getLocalPlayer()
    }
    if (playerString === THIS_PLAYER) return this.getCurrentPlayer()
    else if (playerString === THIS_PLAYER_ENEMY) {
      return this.getSkirmishEnemyPlayer()
    } else {
      const key = NAMEKEY(playerString)
      const pPlayer = G.ThePlayerList!.findPlayerWithNameKey(key)
      if (pPlayer !== null) {
        return pPlayer
      }
    }

    this.AppendDebugMessage('***Invalid Player name:***', false)

    return null
  }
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
    }
    const trig = G.TheTerrainLogic!.getTriggerAreaByName(name)
    if (trig === null) {
      this.AppendDebugMessage(`!!!WARNING!!! Trigger area '${name}' not found.`, true)
    }

    return trig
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
          const newNameForDead = `Reassigning dead object's name '${objName}' to object (${pNewObject.getID()}) of type '${pNewObject.getTemplate()!.getName()}'\n`
          this.AppendDebugMessage(newNameForDead, false)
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
  /** Notify the script engine that a video has completed */
  notifyOfCompletedVideo(completedVideo: string): void {
    this.m_completedVideo.push(completedVideo)
  }
  /** Notify the script engine that a special power fired */
  notifyOfTriggeredSpecialPower(playerIndex: number, completedPower: string, sourceObj: ObjectID): void {
    this.m_triggeredSpecialPowers[playerIndex]!.push([completedPower, sourceObj])
  }
  /** Notify the script engine that a special power fired */
  notifyOfMidwaySpecialPower(playerIndex: number, completedPower: string, sourceObj: ObjectID): void {
    this.m_midwaySpecialPowers[playerIndex]!.push([completedPower, sourceObj])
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
    this.m_uiInteractions.unshift(hookName)
  }
  /** Determine whether a video has completed */
  isVideoComplete(completedVideo: string, removeFromList: boolean): boolean {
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
      const event = new AudioEventRTS(testSpeech)
      const audioLength = G.TheAudio!.getAudioLengthMS(event)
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
      const event = new AudioEventRTS(testAudio)
      const audioLength = G.TheAudio!.getAudioLengthMS(event)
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
  turnBreezeOff(): void { this.m_breezeInfo.m_intensity = 0 }
  isTimeFrozenScript(): boolean {
    return this.m_freezeByScript
  }
  doFreezeTime(): void {
    this.m_freezeByScript = true
  }
  doUnfreezeTime(): void {
    this.m_freezeByScript = false
  }
  isTimeFrozenDebug(): boolean {
    if (ScriptEngineFile.st_DebugDLL) {
      if (ScriptEngineFile.st_LastCurrentFrame !== ScriptEngineFile.st_CurrentFrame) {
        ScriptEngineFile.st_LastCurrentFrame = ScriptEngineFile.st_CurrentFrame

        const proc = GetProcAddress(ScriptEngineFile.st_DebugDLL, 'CanAppContinue')
        if (proc) {
          ScriptEngineFile.st_CanAppCont = proc()
        }
      }
      return !ScriptEngineFile.st_CanAppCont
    }
    return false
  }
  isTimeFast(): boolean {
    if (ScriptEngineFile.st_DebugDLL) {
      const proc = GetProcAddress(ScriptEngineFile.st_DebugDLL, 'RunAppFast')
      if (proc && proc()) {
        ScriptEngineFile.st_AppIsFast = true
      } else {
        if (ScriptEngineFile.st_AppIsFast) {
          ScriptEngineFile.st_AppIsFast = false
        }
      }
      if (ScriptEngineFile.st_AppIsFast) {
        if (G.TheGameLogic!.getFrame() % 10 === 0) {
          return false
        }
        return true
      } else {
        return false
      }
    }
    return false
  }
  forceUnfreezeTime(): void {
    if (ScriptEngineFile.st_DebugDLL) {
      const proc = GetProcAddress(ScriptEngineFile.st_DebugDLL, 'ForceAppContinue')
      if (proc) {
        proc()
      }
    }
  }
  AppendDebugMessage(strToAdd: string, forcePause: boolean): void {
    if (!ScriptEngineFile.st_DebugDLL) {
      return
    }
    const proc = GetProcAddress(ScriptEngineFile.st_DebugDLL, forcePause ? 'AppendMessageAndPause' : 'AppendMessage')

    if (!proc) {
      return
    }
    proc(format('%d ', G.TheGameLogic!.getFrame()) + strToAdd)
  }
  AdjustDebugVariableData(variableName: string, value: number, forcePause: boolean): void {
    _adjustVariable(variableName, value, forcePause)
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
  getCurrentTrackName(): string { return this.m_currentTrackName }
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

    G.ThePartitionManager!.doShroudReveal(pos.x, pos.y, reveal.m_radiusToReveal, player.getPlayerMask())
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

    G.ThePartitionManager!.undoShroudReveal(pos.x, pos.y, reveal.m_radiusToReveal, player.getPlayerMask())
  }
  removeNamedMapReveal(revealName: string): void {
    const it = this.m_namedReveals.findIndex(reveal => reveal.m_revealName === revealName)
    if (it !== -1) {
      this.m_namedReveals.splice(it, 1)
    }
  }
  getObjectCount(playerIndex: number, objectTypeName: string): number {
    if (!G.ThePlayerList!.getNthPlayer(playerIndex)!.isPlayerActive()) {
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
  setEnableVTune(value: boolean): void {}
  getEnableVTune(): boolean {
    return false
  }
  debugVictory(): void {
    const action = new ScriptAction(ScriptAction_ScriptActionType.VICTORY)
    G.TheScriptActions!.executeAction(action)
  }
  /**
   * Parse script action entry.  The InternalName has to match the action's internal name, and then it
   * overrides the ui name and help text.  If no entry is present in the ini file, the default code
   * initialized value in ScriptEngine::init() is used.
   */
  static parseScriptAction(ini: INI): void {
    const scriptTemplate = new ActionTemplate()
    ini.initFromINI(scriptTemplate, TheTemplateFieldParseTable)
    if (G.TheScriptEngine) {
      G.TheScriptEngine.addActionTemplateInfo(scriptTemplate)
    }
  }
  /**
   * Parse script condition entry.  The InternalName has to match the condition's internal name, and then it
   * overrides the ui name and help text.  If no entry is present in the ini file, the default code
   * initialized value in ScriptEngine::init() is used.
   */
  static parseScriptCondition(ini: INI): void {
    const scriptTemplate = new ActionTemplate()
    ini.initFromINI(scriptTemplate, TheTemplateFieldParseTable)
    if (G.TheScriptEngine) {
      G.TheScriptEngine.addConditionTemplateInfo(scriptTemplate)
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
    if (countersSize.value > ScriptEngine_MAX_COUNTERS) {
      throw new Error('SC_INVALID_DATA')
    }
    for (i = 0; i < countersSize.value; ++i) {
      // value
      xfer.xferInt(refTo(this.m_counters[i]!, 'value'))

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
    if (flagsSize.value > ScriptEngine_MAX_FLAGS) {
      throw new Error('SC_INVALID_DATA')
    }
    for (i = 0; i < flagsSize.value; ++i) {
      // value
      xfer.xferBool(refTo(this.m_flags[i]!, 'value'))

      // name
      xfer.xferAsciiString(refTo(this.m_flags[i]!, 'name'))
    }

    // num flags
    xfer.xferInt(refTo(this, 'm_numFlags'))

    // attack priority info
    const attackPriorityInfoSize = ref(this.m_numAttackInfo & 0xffff)
    xfer.xferUnsignedShort(attackPriorityInfoSize)
    if (attackPriorityInfoSize.value > ScriptEngine_MAX_ATTACK_PRIORITIES) {
      throw new Error('SC_INVALID_DATA')
    }
    for (i = 0; i < attackPriorityInfoSize.value; ++i) {
      // xfer each data
      xfer.xferSnapshot(this.m_attackPriorityInfo[i]!)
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
    const triggeredSpecialPowersSize = ref<number>(MAX_PLAYER_COUNT)
    xfer.xferUnsignedShort(triggeredSpecialPowersSize)
    if (triggeredSpecialPowersSize.value !== MAX_PLAYER_COUNT) {
      throw new Error('SC_INVALID_DATA')
    }
    for (i = 0; i < triggeredSpecialPowersSize.value; ++i) xferListAsciiStringObjectID(xfer, this.m_triggeredSpecialPowers[i]!)

    // midway special powers
    const midwaySpecialPowersSize = ref<number>(MAX_PLAYER_COUNT)
    xfer.xferUnsignedShort(midwaySpecialPowersSize)
    if (midwaySpecialPowersSize.value !== MAX_PLAYER_COUNT) {
      throw new Error('SC_INVALID_DATA')
    }
    for (i = 0; i < midwaySpecialPowersSize.value; ++i) xferListAsciiStringObjectID(xfer, this.m_midwaySpecialPowers[i]!)

    // finished special powers
    const finishedSpecialPowersSize = ref<number>(MAX_PLAYER_COUNT)
    xfer.xferUnsignedShort(finishedSpecialPowersSize)
    if (finishedSpecialPowersSize.value !== MAX_PLAYER_COUNT) {
      throw new Error('SC_INVALID_DATA')
    }
    for (i = 0; i < finishedSpecialPowersSize.value; ++i) xferListAsciiStringObjectID(xfer, this.m_finishedSpecialPowers[i]!)

    // completed upgrades
    const completedUpgradesSize = ref<number>(MAX_PLAYER_COUNT)
    xfer.xferUnsignedShort(completedUpgradesSize)
    if (completedUpgradesSize.value !== MAX_PLAYER_COUNT) {
      throw new Error('SC_INVALID_DATA')
    }
    for (i = 0; i < completedUpgradesSize.value; ++i) xferListAsciiStringObjectID(xfer, this.m_completedUpgrades[i]!)

    // acquired sciences
    const acquiredSciencesSize = ref<number>(MAX_PLAYER_COUNT)
    xfer.xferUnsignedShort(acquiredSciencesSize)
    if (acquiredSciencesSize.value !== MAX_PLAYER_COUNT) {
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
  addActionTemplateInfo(actionTemplate: Template): void {
    for (let i = 0; i < ScriptAction_ScriptActionType.NUM_ITEMS; i++) {
      if (this.m_actionTemplates[i].m_internalName === actionTemplate.m_internalName) {
        this.m_actionTemplates[i].m_uiName = actionTemplate.m_uiName
        this.m_actionTemplates[i].m_uiName2 = actionTemplate.m_uiName2
        this.m_actionTemplates[i].m_helpText = actionTemplate.m_helpText
        return
      }
    }
  }
  addConditionTemplateInfo(actionTemplate: Template): void {
    for (let i = 0; i < Condition_ConditionType.NUM_ITEMS; i++) {
      if (this.m_conditionTemplates[i].m_internalName === actionTemplate.m_internalName) {
        this.m_conditionTemplates[i].m_uiName = actionTemplate.m_uiName
        this.m_conditionTemplates[i].m_uiName2 = actionTemplate.m_uiName2
        this.m_conditionTemplates[i].m_helpText = actionTemplate.m_helpText
        return
      }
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
    if (this.m_numCounters < ScriptEngine_MAX_COUNTERS) {
      this.m_counters[this.m_numCounters]!.name = name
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
    if (this.m_numFlags < ScriptEngine_MAX_FLAGS) {
      this.m_flags[this.m_numFlags]!.name = name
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
    pScript.setCurTime(0)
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
          // Script Debug window
          if (pScript.getAction()) {
            _appendMessage(pScript.getName())
            this.executeActions(pScript.getAction())
          }

          if (pScript.isOneShot()) {
            pScript.setActive(false)
          }
        } else if (pScript.getFalseAction()) {
          // Script Debug window
          _appendMessage(pScript.getName(), false)

          // Only do this is there are actually false actions.
          this.executeActions(pScript.getFalseAction())
        }
      }
    } else {
      this.m_conditionTeam = null
      // If conditions evaluate to true, execute actions.
      if (this.evaluateConditions(pScript)) {
        if (pScript.getAction()) {
          // Script Debug window
          _appendMessage(pScript.getName())
          this.executeActions(pScript.getAction())
        }

        if (pScript.isOneShot()) {
          pScript.setActive(false)
        }
      } else if (pScript.getFalseAction()) {
        // Script Debug window
        _appendMessage(pScript.getName(), false)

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
      } else {
        this.AppendDebugMessage('***Attempting to call script that is not a subroutine:***', false)
        this.AppendDebugMessage(scriptName, false)
      }
    } else {
      const pScript = this.findScript(scriptName)
      if (pScript !== null) {
        if (pScript.isSubroutine()) {
          this.executeScript(pScript)
        } else {
          this.AppendDebugMessage('***Attempting to call script that is not a subroutine:***', false)
          this.AppendDebugMessage(scriptName, false)
        }
      } else {
        this.AppendDebugMessage('***Script not defined:***', false)
        this.AppendDebugMessage(scriptName, false)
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

    const scriptName = pScript.getName()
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
                this.AppendDebugMessage('***WARNING: Script contains multiple non-singleton team conditions::***', false)
                this.AppendDebugMessage(scriptName, false)
                this.AppendDebugMessage(multiTeamName, false)
                this.AppendDebugMessage(teamName, false)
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
        return G.TheScriptConditions!.evaluateCondition(pCondition)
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
        default: if (G.TheScriptActions) G.TheScriptActions.executeAction(pCurAction); break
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
        this.AppendDebugMessage('***Attempting to set attack priority on an invalid thing:***', false)
        this.AppendDebugMessage(pAction.getParameter(0)!.getString(), false)
        return
      }
      const info = this.findAttackInfo(pAction.getParameter(0)!.getString(), true)
      if (info === null) {
        this.AppendDebugMessage('***Error allocating attack priority set - fix or raise limit. ***', false)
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
          this.AppendDebugMessage('***Attempting to set attack priority on an invalid thing:***', false)
          this.AppendDebugMessage(pAction.getParameter(0)!.getString(), false)
          return
        }
        const info = this.findAttackInfo(pAction.getParameter(0)!.getString(), true)
        if (info === null) {
          this.AppendDebugMessage('***Error allocating attack priority set - fix or raise limit. ***', false)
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
      this.AppendDebugMessage('***Error allocating attack priority set - fix or raise limit. ***', false)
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
      this.AppendDebugMessage('***Error allocating attack priority set - fix or raise limit. ***', false)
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
  particleEditorUpdate(): void {
    if (!ScriptEngineFile.st_ParticleDLL) {
      return
    }

    _updateCurrentParticleCount()

    let busyWait = false
    do {
      if (this.m_firstUpdate) {
        _appendAllParticleSystems()
        _appendAllThingTemplates()
      } else {
        switch (_getEditorBehavior()) {
          case 0x00: {
            busyWait = false
            return
          }

          case 0x01:
          case 0x02: {
            _updateAndSetCurrentSystem()
            busyWait = false
            break
          }

          case 0x03: {
            const particleSystemName = _getParticleSystemName()
            _addUpdatedParticleSystem(particleSystemName)
            const pTemp = G.TheParticleSystemManager!.findTemplate(particleSystemName)
            if (pTemp) {
              // make sure that this system is fully up to date.
              _updateAsciiStringParmsToSystem(pTemp)
            }
            _writeOutINI()
            busyWait = false
            break
          }

          case 0x04: {
            const particleSystemName = _getParticleSystemName()
            _reloadParticleSystemFromINI(particleSystemName)
            busyWait = false
            return
          }

          // The C++ has no break behind 0x05 and 0x07.
          case 0x05: {
            const newCap = _getNewCurrentParticleCap()
            if (newCap >= 0) {
              G.TheWritableGlobalData!.m_maxParticleCount = newCap
            }
            busyWait = false
          }

          case 0x06: {
            _reloadTextures()
            busyWait = false
            break
          }

          // destroy all particle systems
          case 0x07: {
            G.TheParticleSystemManager!.reset()

            _updateCurrentParticleCount() // probably don't need this...
          }

          case 0xfe: {
            busyWait = true
            break
          }

          case 0xff: {
            busyWait = false
            break
          }
        }
      }
    } while (busyWait)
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
    if (addIfNotFound && this.m_numAttackInfo < ScriptEngine_MAX_ATTACK_PRIORITIES) {
      this.m_attackPriorityInfo[this.m_numAttackInfo]!.friend_setName(name)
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
          // We want to supress messages if we're repeatedly waiting for an event to occur, cause
          // it KILLS our debug framerate.
          let displayMessage = true

          // Time to progress to the next task.
          if (seqScript.m_dontAdvanceInstruction) {
            seqScript.m_dontAdvanceInstruction = false
            displayMessage = false
          } else {
            ++seqScript.m_currentInstruction
          }

          let msg = "Advancing SeqScript '"
          msg += seqScript.m_scriptToExecuteSequentially!.getName()
          msg += "' on "
          let name = ''
          if (team) name = team.getName()
          if (obj) name = obj.getName()
          msg += name
          msg += ' -- '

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

            if (displayMessage) {
              msg += action.getUiText()
              this.AppendDebugMessage(msg, false)
            } else {
              msg = ''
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
  hasUnitCompletedSequentialScript(object: Object | null, sequentialScriptName: string): boolean {
    return false
  }
  hasTeamCompletedSequentialScript(team: Team | null, sequentialScriptName: string): boolean {
    return false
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

/* Misc helper functions (ParticleEdit, etc) */

function _appendMessage(str: string, isTrueMessage = true, shouldPause = false): void {
  let msg = format('%d ', G.TheGameLogic!.getFrame())
  if (isTrueMessage) {
    msg += 'Run script - '
  } else {
    msg += 'Run script false -'
  }
  msg += str

  if (!ScriptEngineFile.st_DebugDLL) {
    return
  }

  const proc = GetProcAddress(ScriptEngineFile.st_DebugDLL, shouldPause ? 'AppendMessageAndPause' : 'AppendMessage')
  if (!proc) {
    return
  }

  proc(msg)
}

function _adjustVariable(str: string, value: number, shouldPause = false): void {
  if (!ScriptEngineFile.st_DebugDLL) {
    return
  }

  const proc = GetProcAddress(ScriptEngineFile.st_DebugDLL, shouldPause ? 'AdjustVariableAndPause' : 'AdjustVariable')
  if (!proc) {
    return
  }

  proc(str, format('%d', value))
}

function _updateFrameNumber(): void {
  if (G.TheScriptEngine!.isTimeFast()) return
  if (!ScriptEngineFile.st_DebugDLL) {
    return
  }

  const proc = GetProcAddress(ScriptEngineFile.st_DebugDLL, 'SetFrameNumber')
  if (!proc) {
    return
  }

  proc(G.TheGameLogic!.getFrame())
}

function _appendAllParticleSystems(): void {
  if (!ScriptEngineFile.st_ParticleDLL) {
    return
  }

  let proc = GetProcAddress(ScriptEngineFile.st_ParticleDLL, 'RemoveAllParticleSystems')
  if (proc) {
    proc()
  } else {
    return
  }

  proc = GetProcAddress(ScriptEngineFile.st_ParticleDLL, 'AppendParticleSystem')
  if (!proc) {
    return
  }

  // Copy just the names for the list of particle system templates
  for (const [name] of G.TheParticleSystemManager!.beginParticleSystemTemplate()) {
    proc(name)
  }
}

// all ThingTemplates can be thrown with a particle system, so...
function _appendAllThingTemplates(): void {
  if (!ScriptEngineFile.st_ParticleDLL) {
    return
  }

  let proc = GetProcAddress(ScriptEngineFile.st_ParticleDLL, 'RemoveAllThingTemplates')
  if (proc) {
    proc()
  } else {
    return
  }

  proc = GetProcAddress(ScriptEngineFile.st_ParticleDLL, 'AppendThingTemplate')
  if (!proc) {
    return
  }

  let pTemplate = G.TheThingFactory!.firstTemplate()
  while (pTemplate) {
    proc(pTemplate.getName())
    pTemplate = pTemplate.friend_getNextTemplate()
  }
}

function _addUpdatedParticleSystem(particleSystemName: string): void {
  if (!ScriptEngineFile.st_ParticleDLL) {
    return
  }

  if (G.TheParticleSystemManager!.findTemplate(particleSystemName)) {
    return
  }

  const proc = GetProcAddress(ScriptEngineFile.st_ParticleDLL, 'AppendParticleSystem')
  if (!proc) {
    return
  }

  const proc2 = GetProcAddress(ScriptEngineFile.st_ParticleDLL, 'UpdateSystemUseParameters')
  if (!proc2) {
    return
  }

  const pTemplate = G.TheParticleSystemManager!.newTemplate(particleSystemName)
  if (!pTemplate) {
    return
  }

  proc(pTemplate.getName())
  proc2(pTemplate)
}

function _getParticleSystemName(): string {
  if (!ScriptEngineFile.st_ParticleDLL) {
    return ''
  }

  const proc = GetProcAddress(ScriptEngineFile.st_ParticleDLL, 'GetSelectedParticleSystemName')
  if (!proc) {
    return ''
  }

  const buff = ref('')
  proc(buff)
  return buff.value
}

function _updatePanelParameters(particleTemplate: ParticleSystemTemplate | null): void {
  if (!ScriptEngineFile.st_ParticleDLL) {
    return
  }

  const proc = GetProcAddress(ScriptEngineFile.st_ParticleDLL, 'UpdateCurrentParticleSystem')
  if (!proc) {
    return
  }

  proc(particleTemplate)
}

export function _updateAsciiStringParmsToSystem(particleTemplate: ParticleSystemTemplate | null): void {
  if (!ScriptEngineFile.st_ParticleDLL || !particleTemplate) {
    return
  }

  const proc = GetProcAddress(ScriptEngineFile.st_ParticleDLL, 'GetSelectedParticleAsciiStringParm')

  if (!proc) {
    return
  }

  const buff = ref('')
  const otherTemp = ref<ParticleSystemTemplate | null>(null)

  proc(0, buff, otherTemp) // PARM_ParticleTypeName
  if (otherTemp.value === particleTemplate) {
    particleTemplate.m_particleTypeName = buff.value
  }

  proc(1, buff, otherTemp) // PARM_SlaveSystemName
  if (otherTemp.value === particleTemplate) {
    particleTemplate.m_slaveSystemName = buff.value
  }

  proc(2, buff, otherTemp) // PARM_AttachedSystemName
  if (otherTemp.value === particleTemplate) {
    particleTemplate.m_attachedSystemName = buff.value
  }
}

export function _updateAsciiStringParmsFromSystem(particleTemplate: ParticleSystemTemplate | null): void {
  if (!ScriptEngineFile.st_ParticleDLL || !particleTemplate) {
    return
  }

  const proc = GetProcAddress(ScriptEngineFile.st_ParticleDLL, 'UpdateParticleAsciiStringParm')

  if (!proc) {
    return
  }

  proc(0, particleTemplate.m_particleTypeName, null) // PARM_ParticleTypeName
  proc(1, particleTemplate.m_slaveSystemName, null) // PARM_SlaveSystemName
  proc(2, particleTemplate.m_attachedSystemName, null) // PARM_AttachedSystemName
}

const BACKUP_FILE_NAME = 'Data\\INI\\ParticleSystem'
const BACKUP_EXT = 'BAK'
function _writeOutINI(): void {
  // currently, this uses NO intelligence. It blindly iterates through all of the
  // particle system templates and writes out every field that it thinks it should.
  let buff: string

  let saveFile: File | null = null

  let i = 0
  do {
    if (saveFile) {
      saveFile.close()
      saveFile = null
    }
    buff = format('%s%d.%s', BACKUP_FILE_NAME, i, BACKUP_EXT)
    saveFile = G.TheFileSystem!.openFile(buff, File_access.READ | File_access.TEXT)
    ++i
  } while (saveFile)

  saveFile = G.TheFileSystem!.openFile(buff, File_access.WRITE | File_access.TEXT)
  if (!saveFile) {
    return
  }

  // save the old file
  const oldINI = G.TheFileSystem!.openFile('Data\\INI\\ParticleSystem.ini', File_access.READ | File_access.TEXT)

  if (oldINI) {
    const singleChar = new Uint8Array(1)
    while (oldINI.position() !== oldINI.size()) {
      oldINI.read(singleChar, 1)
      saveFile.write(singleChar, 1)
    }
    oldINI.close()
    saveFile.close()
    saveFile = null
  }

  // open the .ini file for writing, truncate.
  const newINI = G.TheFileSystem!.openFile('Data\\INI\\ParticleSystem.ini', File_access.WRITE | File_access.TEXT)

  if (!newINI) {
    return
  }

  for (const [, templ] of G.TheParticleSystemManager!.beginParticleSystemTemplate()) {
    _writeSingleParticleSystem(newINI, templ)
  }

  newINI.close()
}

export function _writeSingleParticleSystem(out: File | null, templ: ParticleSystemTemplate | null): void {
  if (!templ || !out || templ.getName() === '') {
    // sanity
    return
  }

  let thisEntry = ''
  const field = (name: string, ...values: string[]): void => {
    thisEntry += '  ' + name + ' = ' + values.join(' ') + '\n'
  }
  const real = (value: number): string => format(FORMAT_STRING, value)
  const range = (value: GameClientRandomVariable): string[] => [real(value.getMinimumValue()), real(value.getMaximumValue())]
  const xyz = (value: Coord3D): string[] => [format(FORMAT_STRING_LEADING_STRING, 'X:', value.x), format(FORMAT_STRING_LEADING_STRING, 'Y:', value.y), format(FORMAT_STRING_LEADING_STRING, 'Z:', value.z)]
  const color = (leading: string, value: number): string => format('%s%d', leading, value)
  const yesNo = (value: boolean): string => (value ? 'Yes' : 'No')

  thisEntry += 'ParticleSystem ' + templ.getName() + '\n'
  field('Priority', ParticlePriorityNames[templ.m_priority]!)
  field('IsOneShot', yesNo(templ.m_isOneShot))
  field('Shader', ParticleShaderTypeNames[templ.m_shaderType]!)
  field('Type', ParticleTypeNames[templ.m_particleType]!)
  field('ParticleName', templ.m_particleTypeName)
  field('AngleZ', ...range(templ.m_angleZ))
  field('AngularRateZ', ...range(templ.m_angularRateZ))
  field('AngularDamping', ...range(templ.m_angularDamping))
  field('VelocityDamping', ...range(templ.m_velDamping))
  field('Gravity', real(templ.m_gravity))
  if (templ.m_slaveSystemName !== '') {
    field('SlaveSystem', templ.m_slaveSystemName)
    field('SlavePosOffset', ...xyz(templ.m_slavePosOffset))
  }
  if (templ.m_attachedSystemName !== '') {
    field('PerParticleAttachedSystem', templ.m_attachedSystemName)
  }
  field('Lifetime', ...range(templ.m_lifetime))
  field('SystemLifetime', format('%d', templ.m_systemLifetime))
  field('Size', ...range(templ.m_startSize))
  field('StartSizeRate', ...range(templ.m_startSizeRate))
  field('SizeRate', ...range(templ.m_sizeRate))
  field('SizeRateDamping', ...range(templ.m_sizeRateDamping))
  for (let i = 0; i < MAX_KEYFRAMES; ++i) {
    field(`Alpha${i + 1}`, ...range(templ.m_alphaKey[i]!.var), format('%d', templ.m_alphaKey[i]!.frame))
  }
  for (let i = 0; i < MAX_KEYFRAMES; ++i) {
    field(`Color${i + 1}`, color('R:', REAL_TO_INT(Math.fround(templ.m_colorKey[i]!.color.red * 255) + 0.5)), color('G:', REAL_TO_INT(Math.fround(templ.m_colorKey[i]!.color.green * 255) + 0.5)), color('B:', REAL_TO_INT(Math.fround(templ.m_colorKey[i]!.color.blue * 255) + 0.5)), format('%d', templ.m_colorKey[i]!.frame))
  }
  field('ColorScale', ...range(templ.m_colorScale))
  field('BurstDelay', ...range(templ.m_burstDelay))
  field('BurstCount', ...range(templ.m_burstCount))
  field('InitialDelay', ...range(templ.m_initialDelay))
  field('DriftVelocity', ...xyz(templ.m_driftVelocity))
  field('VelocityType', EmissionVelocityTypeNames[templ.m_emissionVelocityType]!)
  if (templ.m_emissionVelocityType === ParticleSystemInfo_EmissionVelocityType.ORTHO) {
    field('VelOrthoX', ...range(templ.m_emissionVelocity.ortho.x))
    field('VelOrthoY', ...range(templ.m_emissionVelocity.ortho.y))
    field('VelOrthoZ', ...range(templ.m_emissionVelocity.ortho.z))
  } else if (templ.m_emissionVelocityType === ParticleSystemInfo_EmissionVelocityType.SPHERICAL) {
    field('VelSpherical', ...range(templ.m_emissionVelocity.spherical.speed))
  } else if (templ.m_emissionVelocityType === ParticleSystemInfo_EmissionVelocityType.HEMISPHERICAL) {
    field('VelHemispherical', ...range(templ.m_emissionVelocity.hemispherical.speed))
  } else if (templ.m_emissionVelocityType === ParticleSystemInfo_EmissionVelocityType.CYLINDRICAL) {
    field('VelCylindricalRadial', ...range(templ.m_emissionVelocity.cylindrical.radial))
    field('VelCylindricalNormal', ...range(templ.m_emissionVelocity.cylindrical.normal))
  } else if (templ.m_emissionVelocityType === ParticleSystemInfo_EmissionVelocityType.OUTWARD) {
    field('VelOutward', ...range(templ.m_emissionVelocity.outward.speed))
    field('VelOutwardOther', ...range(templ.m_emissionVelocity.outward.otherSpeed))
  }
  field('VolumeType', EmissionVolumeTypeNames[templ.m_emissionVolumeType]!)
  if (templ.m_emissionVolumeType === ParticleSystemInfo_EmissionVolumeType.POINT) {
    // nothing to output here for lines
  } else if (templ.m_emissionVolumeType === ParticleSystemInfo_EmissionVolumeType.LINE) {
    field('VolLineStart', ...xyz(templ.m_emissionVolume.line.start))
    field('VolLineEnd', ...xyz(templ.m_emissionVolume.line.end))
  } else if (templ.m_emissionVolumeType === ParticleSystemInfo_EmissionVolumeType.BOX) {
    field('VolBoxHalfSize', ...xyz(templ.m_emissionVolume.box.halfSize))
  } else if (templ.m_emissionVolumeType === ParticleSystemInfo_EmissionVolumeType.SPHERE) {
    field('VolSphereRadius', real(templ.m_emissionVolume.sphere.radius))
  } else if (templ.m_emissionVolumeType === ParticleSystemInfo_EmissionVolumeType.CYLINDER) {
    field('VolCylinderRadius', real(templ.m_emissionVolume.cylinder.radius))
    field('VolCylinderLength', real(templ.m_emissionVolume.cylinder.length))
  }
  field('IsHollow', yesNo(templ.m_isEmissionVolumeHollow))
  field('IsGroundAligned', yesNo(templ.m_isGroundAligned))
  field('IsEmitAboveGroundOnly', yesNo(templ.m_isEmitAboveGroundOnly))
  field('IsParticleUpTowardsEmitter', yesNo(templ.m_isParticleUpTowardsEmitter))
  // wind angle and stuff
  field('WindMotion', WindMotionNames[templ.m_windMotion]!)
  field('WindAngleChangeMin', format('%f', templ.m_windAngleChangeMin))
  field('WindAngleChangeMax', format('%f', templ.m_windAngleChangeMax))
  field('WindPingPongStartAngleMin', format('%f', templ.m_windMotionStartAngleMin))
  field('WindPingPongStartAngleMax', format('%f', templ.m_windMotionStartAngleMax))
  field('WindPingPongEndAngleMin', format('%f', templ.m_windMotionEndAngleMin))
  field('WindPingPongEndAngleMax', format('%f', templ.m_windMotionEndAngleMax))
  thisEntry += 'End\n\n'
  out.write(asciiBytes(thisEntry), thisEntry.length)
}

function _getEditorBehavior(): number {
  if (!ScriptEngineFile.st_ParticleDLL) {
    return 0x00
  }

  const proc = GetProcAddress(ScriptEngineFile.st_ParticleDLL, 'NextParticleEditorBehavior')

  if (!proc) {
    return 0x00
  }

  return proc()
}

function _updateAndSetCurrentSystem(): void {
  const particleSystemName = _getParticleSystemName()
  _addUpdatedParticleSystem(particleSystemName)
  const pTemp = G.TheParticleSystemManager!.findTemplate(particleSystemName)
  if (pTemp) {
    _updateAsciiStringParmsToSystem(pTemp)
    _updateAsciiStringParmsFromSystem(pTemp)
    _updatePanelParameters(pTemp)

    if (ScriptEngineFile.st_particleSystemNeedsStopping) {
      ScriptEngineFile.st_particleSystem!.stop()
      ScriptEngineFile.st_particleSystem!.destroy_ParticleSystem()
      ScriptEngineFile.st_particleSystemNeedsStopping = false
    }
    ScriptEngineFile.st_particleSystem = G.TheParticleSystemManager!.createParticleSystem(pTemp)
    if (ScriptEngineFile.st_particleSystem) {
      if (ScriptEngineFile.st_particleSystem.isSystemForever()) ScriptEngineFile.st_particleSystemNeedsStopping = true // Only infinite lifetime systems need to be stopped.
      // You can't stop others, because you can't know if they have deleted themselves.  That used
      // to be a tiny memory overwrite, now it is a crash since destroy() now has a function call.

      const parentTemp = G.TheParticleSystemManager!.findParentTemplate(pTemp.getName(), 0)
      if (parentTemp) {
        const parentSystem = G.TheParticleSystemManager!.createParticleSystem(parentTemp)

        if (parentSystem) {
          ParticleSystem.mergeRelatedParticleSystems(parentSystem, ScriptEngineFile.st_particleSystem, true)
          parentSystem.stop()
          parentSystem.destroy_ParticleSystem()
        }
      }

      const pos = new Coord3D()
      pos.x = pos.y = Math.fround(50 * MAP_XY_FACTOR)
      pos.z = Math.fround(G.TheTerrainLogic!.getGroundHeight(pos.x, pos.y) + Math.fround(5 * MAP_XY_FACTOR))
      ScriptEngineFile.st_particleSystem.setPosition(pos)
    }
  }
}

function _reloadParticleSystemFromINI(particleSystemName: string): void {
  if (!ScriptEngineFile.st_ParticleDLL || particleSystemName === '') {
    return
  }

  // Here's what we're doing
  // Find the entry in Data\\INI\\ParticleSystem.ini
  // put that whole entry into a temp file
  // force the INI to reload with INI_LOAD_OVERWRITE
  // force the particle system editor to recognize that the system has changed without its consent.

  const linebuff = ref('')

  // save the old file
  const iniFile = G.TheFileSystem!.openFile('Data\\INI\\ParticleSystem.ini', File_access.READ | File_access.TEXT)
  let outTempINI: File | null = null

  if (!iniFile) {
    return
  }

  try {
    // find the entry
    while (!(iniFile.eof() || INI.isDeclarationOfType('ParticleSystem', particleSystemName, linebuff.value))) {
      iniFile.nextLine(linebuff, INI_MAX_CHARS_PER_LINE)
    }

    {
      // copy it to a temp file
      if (iniFile.eof()) {
        throw 0
      }

      outTempINI = G.TheFileSystem!.openFile('temporary.ini', File_access.WRITE | File_access.TEXT)
      if (!outTempINI) {
        throw 0
      }

      while (!(iniFile.eof() || INI.isEndOfBlock(linebuff.value))) {
        outTempINI.write(asciiBytes(linebuff.value), linebuff.value.length)
        iniFile.nextLine(linebuff, INI_MAX_CHARS_PER_LINE)
      }

      if (iniFile.eof()) {
        throw 1
      }

      // write out the closing "END"
      outTempINI.write(asciiBytes(linebuff.value), linebuff.value.length)
      outTempINI.close()
      outTempINI = null
    }

    // force the current system to stop.
    if (ScriptEngineFile.st_particleSystemNeedsStopping) {
      ScriptEngineFile.st_particleSystem!.stop()
      ScriptEngineFile.st_particleSystem!.destroy_ParticleSystem()
      ScriptEngineFile.st_particleSystemNeedsStopping = false
    }
    // reload that entry
    const ini = new INI()
    ini.load('temporary.ini', INILoadType.INI_LOAD_OVERWRITE, null)

    // force the particle system to update itself
    const pTemp = G.TheParticleSystemManager!.findTemplate(particleSystemName)
    _updateAsciiStringParmsFromSystem(pTemp)
    _updatePanelParameters(pTemp)
  } catch (why) {
    switch (why) {
      case 2:
      case 1: if (outTempINI) { outTempINI.close() }
      case 0: if (iniFile) { iniFile.close() }
        break
      default: throw why // no int, so the C++ does not catch it
    }
  }
}

function _getNewCurrentParticleCap(): number {
  if (!ScriptEngineFile.st_ParticleDLL) {
    return -1
  }

  const proc = GetProcAddress(ScriptEngineFile.st_ParticleDLL, 'GetNewParticleCap')

  if (!proc) {
    return -1
  }

  return proc()
}

function _updateCurrentParticleCap(): void {
  if (!ScriptEngineFile.st_ParticleDLL) {
    return
  }

  const proc = GetProcAddress(ScriptEngineFile.st_ParticleDLL, 'UpdateCurrentParticleCap')

  if (!proc) {
    return
  }

  proc(G.TheWritableGlobalData!.m_maxParticleCount)
}

function _updateCurrentParticleCount(): void {
  if (!ScriptEngineFile.st_ParticleDLL) {
    return
  }

  const proc = GetProcAddress(ScriptEngineFile.st_ParticleDLL, 'UpdateCurrentNumParticles')

  if (!proc) {
    return
  }

  proc(G.TheParticleSystemManager!.getParticleCount())
}

function _reloadTextures(): void {
  // Need no interaction with the particle editor now.
  // The C++ calls ReloadAllTextures() of W3DDevice. Textures belong to the drawing, which the engine does not call.
}

theTypeTable.ScriptAction = ScriptEngine.parseScriptAction
theTypeTable.ScriptCondition = ScriptEngine.parseScriptCondition

theTypeTable.ScriptAction = ScriptEngine.parseScriptAction
theTypeTable.ScriptCondition = ScriptEngine.parseScriptCondition
