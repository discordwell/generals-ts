/**
 * Which scripts of a loaded game follow the player at this machine: they ask for <Local Player>, for his victory, or whether his music is over. What they set, and whom they switch on, follows him, too. In a game over a network
 * they may show and play something, and no more. What they do beyond that makes two machines differ, and is named.
 */
import { Condition_ConditionType, G, LOCAL_PLAYER, Parameter_ParameterType, type Script, type ScriptAction, ScriptAction_ScriptActionType, type ScriptList } from '../src/engine/all.ts'

const C = Condition_ConditionType, A = ScriptAction_ScriptActionType, P = Parameter_ParameterType
const LOCAL_CONDITIONS = new Set<number>([C.MULTIPLAYER_ALLIED_VICTORY, C.MULTIPLAYER_ALLIED_DEFEAT, C.MULTIPLAYER_PLAYER_DEFEAT, C.MUSIC_TRACK_HAS_COMPLETED, C.NAMED_SELECTED])
/** Only seen and heard, or the end of the game, which everybody sees at the same time. */
const HARMLESS = /^(NO_OP|DEBUG_|PLAY_SOUND|SOUND_|SPEECH_|MUSIC_|AUDIO_|EVA_|DISPLAY_|HIDE_|SHOW_|CAMERA_|MOVE_CAMERA|ZOOM_CAMERA|PITCH_CAMERA|ROTATE_CAMERA|RESET_CAMERA|SETUP_CAMERA|CAMEO_|NAMED_FLASH|TEAM_FLASH|MOVIE_|RADAR_|REFRESH_RADAR|SUSPEND_BACKGROUND|RESUME_BACKGROUND|VICTORY$|DEFEAT$|LOCALDEFEAT$|QUICKVICTORY$|OPTIONS_|SCREEN_SHAKE|SET_TREE_SWAY|SET_FPS|DRAW_SKYBOX|(EN|DIS)ABLE_(INPUT|COUNTDOWN_TIMER_DISPLAY|SPECIAL_POWER_DISPLAY|BORDER_SHROUD|OBJECT_SOUND))/
const VARIABLES = new Set<number>([A.SET_FLAG, A.SET_COUNTER, A.INCREMENT_COUNTER, A.DECREMENT_COUNTER, A.SET_TIMER, A.SET_MILLISECOND_TIMER, A.STOP_TIMER, A.RESTART_TIMER, A.ADD_TO_MSEC_TIMER, A.SUB_FROM_MSEC_TIMER])
const SWITCHES = new Set<number>([A.ENABLE_SCRIPT, A.DISABLE_SCRIPT, A.CALL_SUBROUTINE])
const nameOf = new Map(Object.entries(A).map(([name, type]) => [type as number, name]))

export const scriptsOf = (list: ScriptList | null): Script[] => {
  const all: Script[] = []
  for (let script = list?.getScript() ?? null; script; script = script.getNext()) all.push(script)
  for (let group = list?.getScriptGroup() ?? null; group; group = group.getNext()) for (let script = group.getScript(); script; script = script.getNext()) all.push(script)
  return all
}
export const allScripts = (): Script[] => Array.from({ length: G.TheSidesList!.getNumSides() }, (_, i) => scriptsOf(G.TheSidesList!.getSideInfo(i)!.getScriptList())).flat()

function actionsOf(script: Script): ScriptAction[] {
  const all: ScriptAction[] = []
  for (const first of [script.getAction(), script.getFalseAction()]) for (let action = first; action; action = action.getNext()) all.push(action)
  return all
}

export interface LocalScripts { scripts: Set<Script>; variables: Set<string>; harmful: string[] }

export function localScripts(): LocalScripts {
  const all = allScripts(), scripts = new Set<Script>(), variables = new Set<string>(), switched = new Set<string>()
  const isLocal = (script: Script): boolean => {
    if (switched.has(script.getName())) return true
    for (let or = script.getOrCondition(); or; or = or.getNextOrCondition()) {
      for (let condition = or.getFirstAndCondition(); condition; condition = condition.getNext()) {
        if (LOCAL_CONDITIONS.has(condition.getConditionType())) return true
        for (let i = 0; i < condition.getNumParameters(); i++) {
          const parameter = condition.getParameter(i)!
          if (parameter.getString() === LOCAL_PLAYER || ((parameter.getParameterType() === P.COUNTER || parameter.getParameterType() === P.FLAG) && variables.has(parameter.getString()))) return true
        }
      }
    }
    return false
  }
  for (let before = -1; before !== scripts.size + variables.size + switched.size;) {
    before = scripts.size + variables.size + switched.size
    for (const script of all) {
      if (!scripts.has(script) && !isLocal(script)) continue
      scripts.add(script)
      for (const action of actionsOf(script)) {
        if (SWITCHES.has(action.getActionType())) switched.add(action.getParameter(0)!.getString())
        else if (VARIABLES.has(action.getActionType()) || action.getActionType() === A.SET_RANDOM_TIMER || action.getActionType() === A.SET_RANDOM_MSEC_TIMER) variables.add(action.getParameter(0)!.getString())
      }
    }
  }
  const harmful: string[] = []
  for (const script of all) {
    for (const action of actionsOf(script)) {
      const type = action.getActionType(), name = nameOf.get(type)!
      const isForLocal = Array.from({ length: action.getNumParameters() }, (_, i) => action.getParameter(i)!.getString()).includes(LOCAL_PLAYER)
      if ((scripts.has(script) || isForLocal) && !VARIABLES.has(type) && !SWITCHES.has(type) && !HARMLESS.test(name)) harmful.push(`${script.getName()}: ${name}${isForLocal ? ' for the local player' : ''}`)
    }
  }
  return { scripts, variables, harmful }
}
