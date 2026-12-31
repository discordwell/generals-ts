// Not in the C++, which reads all models of a kind of object when the first one is made, in the middle of a frame. Here the models of what the players of a game can build, and of what the scripts of the map
// can make, are read before that, in time that is left over. No result can tell when a file was read.

import { G, MAX_COMMANDS_PER_SET, Parameter_ParameterType, type Script, type ThingTemplate, TimeOfDay, Weather } from './all.ts'

let files: Generator<void> | null = null

/** At the start of a game. */
export function startReadingAhead(): void {
  files = readFiles()
}

/** Reads one model. False when all are there, or the game is over. */
export function readAhead(): boolean {
  if (!G.TheGameLogic!.isInGame() || G.TheGameLogic!.isInShellGame() || files?.next().done) files = null
  return files !== null
}

/** What the first drawable of this kind makes ready: W3DModelDrawModuleData.validateStuffForTimeAndWeather. */
function* readModels(thing: ThingTemplate): Generator<void> {
  const { m_timeOfDay, m_weather } = G.TheWritableGlobalData!
  const info = thing.getDrawModuleInfo()
  for (let i = 0; i < info.getCount(); i++) {
    const data = info.getNthData(i)!.getAsW3DModelDrawModuleData()
    for (const state of data?.getStatesForTimeAndWeather(m_timeOfDay === TimeOfDay.TIME_OF_DAY_NIGHT, m_weather === Weather.WEATHER_SNOWY) ?? []) {
      state.readFiles(thing.getAssetScale())
      yield
    }
  }
}

function* scripts(): Generator<Script> {
  for (let i = 0; i < G.TheSidesList!.getNumSides(); i++) {
    const list = G.TheSidesList!.getSideInfo(i)!.getScriptList()
    for (let script = list?.getScript(); script; script = script.getNext()) yield script
    for (let group = list?.getScriptGroup(); group; group = group.getNext()) for (let script = group.getScript(); script; script = script.getNext()) yield script
  }
}

/** The names of what the scripts put on the map: alone or as a team. */
function* namesInScripts(): Generator<string> {
  for (const team of G.TheTeamFactory!.m_prototypes.values()) {
    const { m_unitsInfo, m_transportUnitType } = team.getTemplateInfo()
    for (const unit of m_unitsInfo) yield unit.unitThingName
    yield m_transportUnitType
  }
  for (const script of scripts()) for (const first of [script.getAction(), script.getFalseAction()]) for (let action = first; action; action = action.getNext()) {
    for (let i = 0; i < action.getNumParameters(); i++) {
      const parameter = action.getParameter(i)!
      if (parameter.getParameterType() === Parameter_ParameterType.OBJECT_TYPE) yield parameter.getString()
    }
  }
}

/** The nearest first: what the first objects of the players can build, then what that can build, and so on. */
function* readFiles(): Generator<void> {
  const things = new Set<ThingTemplate>()
  const add = (thing: ThingTemplate | null): void => {
    if (!thing || things.has(thing)) return
    things.add(thing)
    for (const name of thing.getBuildVariations()) add(G.TheThingFactory!.findTemplate(name))
  }
  for (let obj = G.TheGameLogic!.getFirstObject(); obj; obj = obj.getNextObject()) if (obj.getControllingPlayer()?.isPlayableSide()) add(obj.getTemplate())
  for (const name of namesInScripts()) add(G.TheThingFactory!.findTemplate(name))
  for (const thing of things) {
    yield* readModels(thing)
    const commandSet = G.TheControlBar!.findCommandSet(thing.friend_getCommandSetString())
    for (let i = 0; commandSet && i < MAX_COMMANDS_PER_SET; i++) add(commandSet.getCommandButton(i)?.getThingTemplate() ?? null)
  }
}
