/**
 * What in the scripts of all maps goes by the clock: timers, waits, delays, and counters that count turns. By kinds, and how each has to be read in a game with 60 steps in a second, where the scripts go on having 30 turns (docs/seconds.md).
 *
 *   node judge/seconds/scripts.ts <folder of Zero Hour, with Generals in ZH_Generals> [--generals] [--names]
 *
 * The table names no map and has no number of a map's. --names says where each stands.
 */
import { parseArgs } from 'node:util'
import {
  CachedFileInputStream, type Condition, Condition_ConditionType as C, DataChunkInput, G, MAX_PLAYER_COUNT, Parameter_ParameterType as P, type Script, type ScriptAction, ScriptAction_ScriptActionType as A, ScriptList, WorldHeightMap,
} from '../../src/engine/all.ts'
import { openEngine } from './typescript.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: { generals: { type: 'boolean', default: false }, names: { type: 'boolean', default: false } } })
if (!positionals[0]) throw new Error('usage: node judge/seconds/scripts.ts <folder of Zero Hour> [--generals] [--names]')
openEngine(positionals[0], values.generals, [])

const named = (table: Record<string, number>): Map<number, string> => new Map(Object.entries(table).map(([name, number]) => [number, name]))
const ACTIONS = named(A), CONDITIONS = named(C)

/** What an action or a condition means by its numbers. Nothing of it changes when the scripts have 30 turns in a second, whatever the steps of the game are. */
const KINDS: [kind: string, is: (name: string) => boolean, at60: string][] = [
  ['Timer in seconds', name => /^(SET_MILLISECOND_TIMER|SET_RANDOM_MSEC_TIMER|ADD_TO_MSEC_TIMER|SUB_FROM_MSEC_TIMER)$/.test(name), '30 for each second, rounded up, and one less in each turn of the scripts'],
  ['Timer in turns', name => /^(SET_TIMER|SET_RANDOM_TIMER)$/.test(name), 'the number as it stands: turns of the scripts, 30 in a second'],
  ['Guard, wait or turn around for so many turns', name => /_FOR_FRAMECOUNT$/.test(name), 'the number as it stands, counted in turns of the scripts. What the unit does meanwhile goes in steps of the game'],
  ['Countdown of a special power, in seconds', name => /SPECIAL_POWER_COUNTDOWN$/.test(name) && /SET|ADD/.test(name), 'seconds times the steps of the game: it lies with the power and not with the scripts'],
  ['Flash of a unit or a button, in seconds', name => /FLASH/.test(name), 'seconds times the steps of the game'],
  ['Camera: moves and turns, in seconds', name => /CAMERA/.test(name) && !/FADE|FREEZE|HOME|FOLLOW|LETTER|MOD_|STOP|SELECTION|TETHER|SETUP|DEFAULT|AUDIBLE|ENABLE|DISABLE/.test(name), 'seconds, in the picture'],
  ['Fading in and out, in turns', name => /FADE/.test(name) && /CAMERA/.test(name), 'the number as it stands: turns of the scripts'],
  ['Shaking the screen, uncovering a place, captions for a while', name => /(SHAKER|RADIUS|EMOTICON|CINEMATIC_TEXT|MILITARY_CAPTION)/.test(name), 'seconds or milliseconds times the steps of the game'],
  ['Speed of the game and of the picture', name => /(SET_FPS_LIMIT|VISUAL_SPEED|TIME_|FREEZE)/.test(name), 'a number of steps in a second means those of 30: doubled at 60'],
  ['Has a timer run out?', name => name === 'TIMER_EXPIRED', 'asked in each turn of the scripts'],
  ['Has somebody come in, gone out, been seen, been hit? Only true for a moment', name => /(ENTERED|EXITED|DISCOVERED|DESTROYED_BY|ATTACKED_BY|JUST|REACHED_WAYPOINTS_END|FINISHED|COMPLETED|TRIGGERED|MIDWAY|CHANGED)/.test(name), 'whatever happened in the two steps since the last turn: a short visit must not be missed'],
]

interface Found { count: number; maps: Set<string>; where: string[] }
const found = new Map<string, Found>(), note = (kind: string, map: string, where: string): void => {
  const one = found.get(kind) ?? found.set(kind, { count: 0, maps: new Set(), where: [] }).get(kind)!
  one.count++
  one.maps.add(map)
  one.where.push(`${map}: ${where}`)
}
/** What is not there once more when it is done twice: in a script that runs in each turn it goes by the turns. */
const ADDS = /^(INCREMENT_COUNTER|DECREMENT_COUNTER|PLAYER_GIVE_MONEY|NAMED_DAMAGE|TEAM_DAMAGE.*|PLAYER_ADD_SKILLPOINTS|PLAYER_ADD_RANKLEVEL|CREATE_.*|TEAM_(IN|DE)CREASE_PRIORITY|NAMED_ADD_SPECIAL_POWER_COUNTDOWN|ADD_TO_MSEC_TIMER|SUB_FROM_MSEC_TIMER)$/
const EACH_TURN = 'Runs in each turn and adds something', DELAYED = 'Looked at only each so many seconds'

const actionsOf = (first: ScriptAction | null): ScriptAction[] => {
  const all: ScriptAction[] = []
  for (let action = first; action; action = action.getNext()) all.push(action)
  return all
}
function look(script: Script, map: string, isCalled: boolean): void {
  const conditions: Condition[] = []
  for (let or = script.getOrCondition(); or; or = or.getNextOrCondition()) for (let condition = or.getFirstAndCondition(); condition; condition = condition.getNext()) conditions.push(condition)
  const actions = [...actionsOf(script.getAction()), ...actionsOf(script.getFalseAction())], names = [...actions.map(action => ACTIONS.get(action.getActionType()) ?? '?'), ...conditions.map(condition => CONDITIONS.get(condition.getConditionType()) ?? '?')]
  for (const name of names) for (const [kind, is] of KINDS) if (is(name)) note(kind, map, `${script.getName()}: ${name}`)
  if (script.getDelayEvalSeconds() > 0) note(DELAYED, map, `${script.getName()}: ${script.getDelayEvalSeconds()} s`)
  // It goes by the turns only if what it does does not end it: it asks nothing that it changes itself.
  else if (!script.isOneShot() && !isCalled && !script.isSubroutine()) {
    const said = (one: ScriptAction | Condition): string[] => Array.from({ length: one.getNumParameters() }, (_, i) => one.getParameter(i)!).filter(parameter => ([P.COUNTER, P.FLAG, P.SCRIPT, P.SCRIPT_SUBROUTINE] as number[]).includes(parameter.getParameterType())).map(parameter => parameter.getString())
    const changes = new Set(actions.flatMap(said)), adds = actions.filter(action => ADDS.test(ACTIONS.get(action.getActionType()) ?? ''))
    if (adds.length && !changes.has(script.getName()) && !conditions.some(condition => said(condition).some(name => changes.has(name)))) note(EACH_TURN, map, `${script.getName()}: ${adds.map(action => ACTIONS.get(action.getActionType())).join(', ')}, when ${conditions.map(condition => CONDITIONS.get(condition.getConditionType())).join(', ')}`)
  }
}
function all(list: ScriptList | null, map: string): void {
  if (!list) return
  for (let script = list.getScript(); script; script = script.getNext()) look(script, map, false)
  for (let group = list.getScriptGroup(); group; group = group.getNext()) for (let script = group.getScript(); script; script = script.getNext()) look(script, map, group.isSubroutine())
}

const files: string[] = []
G.TheFileSystem!.getFileListInDirectory('Maps\\', '*.map', files, true)
let maps = 0
for (const path of [...files].sort()) {
  const stream = new CachedFileInputStream()
  if (!stream.open(path)) continue
  new WorldHeightMap(stream, true)
  maps++
  for (let side = 0; side < G.TheSidesList!.getNumSides(); side++) all(G.TheSidesList!.getSideInfo(side).getScriptList(), path.split('\\').at(-1)!)
}
for (const path of ['Data\\Scripts\\SkirmishScripts.scb', 'Data\\Scripts\\MultiplayerScripts.scb']) {
  const stream = new CachedFileInputStream()
  if (!stream.open(path)) continue
  const file = new DataChunkInput(stream), lists = new Array<ScriptList | null>(MAX_PLAYER_COUNT).fill(null)
  file.registerParser('PlayerScriptsList', '', ScriptList.ParseScriptsDataChunk)
  if (!file.parse(null)) continue
  ScriptList.getReadScripts(lists)
  maps++
  for (const list of lists) all(list, path.split('\\').at(-1)!)
}

console.log(`${maps} maps and sets of scripts\n\n| What | How often | On how many | With 60 steps in a second |\n|---|---:|---:|---|`)
for (const [kind, , at60] of [...KINDS, [DELAYED, null, 'each so many seconds of 30 turns, the first time after up to two seconds by chance'] as const, [EACH_TURN, null, 'right as long as the scripts have 30 turns; with 60 it would go twice as fast'] as const]) {
  const one = found.get(kind)
  if (!one) continue
  console.log(`| ${kind} | ${one.count.toLocaleString('en')} | ${one.maps.size} | ${at60} |`)
}
if (values.names) for (const [kind, { where }] of found) console.log(`\n${kind}\n${[...new Set(where)].sort().join('\n')}`)
process.exit()
