// Not in the C++, which reads all models of a kind of object when the first one is made, in the middle of a frame, and their textures when they are first drawn. Here the models of what the players of a
// game can build, and of what the scripts of the map can make, are read before that, in the colours of the players and with their textures, in time that is left over. No result can tell when a file was read.

import {
  Clock, Crate, G, MAX_COMMANDS_PER_SET, type ModelConditionInfo, ModuleData, NameKeyType, ObjectCreationList, ObjectCreationNugget, Parameter_ParameterType, type Player, type RenderObjClass, type Script, ThingTemplate, TimeOfDay, W3DDisplay, WeaponTemplate,
  WeaponTemplateSet, Weather, WW3D,
} from './all.ts'

/** Each step says whether what it has read is needed at once. */
let files: Generator<boolean> | null = null

/** At the start of a game. */
export function startReadingAhead(): void {
  files = readFiles()
}

/** Reads one model or texture. False when all are there, or the game is over. */
export function readAhead(): boolean {
  if (!G.TheGameLogic!.isInGame() || G.TheGameLogic!.isInShellGame() || files?.next().done) files = null
  return files !== null
}

/** Milliseconds that the loading screen may stay longer. */
const LONGER = 2000
/** While the loading screen is still there: the first objects of the players, and what those can build. */
export function readFirst(): void {
  if (G.TheGameLogic!.isInShellGame()) return
  const begun = Clock.timeGetTime()
  while (files?.next().value === true && Clock.timeGetTime() - begun < LONGER);
}

function* readTextures(model: RenderObjClass): Generator<void> {
  const material = model.Get_Material_Info()
  for (let i = 0; material && i < material.Texture_Count(); i++) {
    const texture = material.Peek_Texture(i)
    if (texture.Is_Initialized()) continue
    texture.Init()
    yield
  }
  for (let i = 0; i < model.Get_Num_Sub_Objects(); i++) yield* readTextures(model.Get_Sub_Object(i)!)
}

/** Whether the engine will turn or move bones of this model itself: turrets, barrels and wheels. */
function willHold(model: RenderObjClass, data: ModuleData, state: ModelConditionInfo): boolean {
  if (state.m_turrets.some(turret => turret.m_turretAngleNameKey !== NameKeyType.NAMEKEY_INVALID || turret.m_turretPitchNameKey !== NameKeyType.NAMEKEY_INVALID) || state.m_weaponRecoilBoneName.some(name => name !== '')) return true
  return Object.entries(data).some(([name, bone]) => name.endsWith('BoneName') && typeof bone === 'string' && bone !== '' && model.Get_Bone_Index(bone) > 0)
}

/** What the first drawable of this kind makes ready: W3DModelDrawModuleData.validateStuffForTimeAndWeather, and then what W3DModelDraw.setModelState creates in the colour of its player, if that is known.
 * `known` has what was read already, `learnt` what of it the crate draws. */
function* readModels(thing: ThingTemplate, playerColor: number | null, known: Set<string>, learnt: Set<string>): Generator<void> {
  const { m_timeOfDay, m_weather } = G.TheWritableGlobalData!
  const info = thing.getDrawModuleInfo()
  const scale = thing.getAssetScale()
  for (let i = 0; i < info.getCount(); i++) {
    const data = info.getNthData(i)!.getAsW3DModelDrawModuleData()
    if (!data) continue
    const color = data.m_okToChangeModelColor && playerColor ? playerColor | 0xff000000 : 0
    for (const state of data.getStatesForTimeAndWeather(m_timeOfDay === TimeOfDay.TIME_OF_DAY_NIGHT, m_weather === Weather.WEATHER_SNOWY)) {
      const files = `${state.m_modelName} ${scale} ${state.m_animations[0]?.getName()}`
      if (!known.has(files)) {
        known.add(files)
        // With small pictures for the time being, textures are not read together with the model that has them, but one by one.
        WW3D.Set_Thumbnail_Enabled(true)
        const model = state.readFiles(scale)
        WW3D.Set_Thumbnail_Enabled(false)
        yield
        if (model && Crate.rows?.learn(model, thing, willHold(model, data, state))) {
          learnt.add(files)
          yield
          for (const animation of state.m_animations) {
            const handle = animation.getAnimHandle()
            if (handle) Crate.rows?.learnAnimation(model, handle)
            yield
          }
        } else if (model) yield* readTextures(model)
      }
      const colored = `${state.m_modelName} ${scale} ${color} in colour`
      if (playerColor === null || state.m_modelName === '' || known.has(colored)) continue
      known.add(colored)
      const model = W3DDisplay.m_assetManager!.Create_Render_Obj_char_float_int_char_char(state.m_modelName, scale, color)
      yield
      if (model && !learnt.has(files)) yield* readTextures(model)
    }
  }
}

/** Every kind of object that a definition names: what a building sends out, a weapon fires, a special power brings and a wreck leaves. */
function* namedIn(value: unknown, seen: Set<unknown>): Generator<ThingTemplate> {
  if (typeof value === 'string') {
    const thing = G.TheThingFactory!.findTemplate(value, false)
    if (thing) yield thing
  } else if (typeof value === 'object' && value !== null && !seen.has(value)) {
    seen.add(value)
    if (value instanceof ThingTemplate) yield value
    else if ([Array, ModuleData, ObjectCreationList, ObjectCreationNugget, WeaponTemplateSet, WeaponTemplate].some(kind => value instanceof kind)) for (const part of Object.values(value)) yield* namedIn(part, seen)
  }
}

function* scripts(): Generator<Script> {
  for (let i = 0; i < G.TheSidesList!.getNumSides(); i++) {
    const list = G.TheSidesList!.getSideInfo(i)!.getScriptList()
    for (let script = list?.getScript(); script; script = script.getNext()) yield script
    for (let group = list?.getScriptGroup(); group; group = group.getNext()) for (let script = group.getScript(); script; script = script.getNext()) yield script
  }
}

/** The names of what the scripts put on the map, and for whom: alone, where nobody knows for whom, or as a team. */
function* namesInScripts(): Generator<[string, Player | null]> {
  for (const team of G.TheTeamFactory!.m_prototypes.values()) {
    const { m_unitsInfo, m_transportUnitType } = team.getTemplateInfo()
    for (const unit of m_unitsInfo) yield [unit.unitThingName, team.getControllingPlayer()]
    yield [m_transportUnitType, team.getControllingPlayer()]
  }
  for (const script of scripts()) for (const first of [script.getAction(), script.getFalseAction()]) for (let action = first; action; action = action.getNext()) {
    for (let i = 0; i < action.getNumParameters(); i++) {
      const parameter = action.getParameter(i)!
      if (parameter.getParameterType() === Parameter_ParameterType.OBJECT_TYPE) yield [parameter.getString(), null]
    }
  }
}

/** The nearest first: what the first objects of the players can build, then what that can build, and so on; then what the scripts bring, and last what all of these name. */
function* readFiles(): Generator<boolean> {
  const isNight = G.TheWritableGlobalData!.m_timeOfDay === TimeOfDay.TIME_OF_DAY_NIGHT
  const things: { thing: ThingTemplate; color: number | null }[] = []
  const known = new Set<string>(), learnt = new Set<string>()
  const add = (thing: ThingTemplate | null, color: number | null): void => {
    const key = `${color} ${thing?.getName()}`
    if (!thing || known.has(key)) return
    known.add(key)
    things.push({ thing, color })
    for (const name of thing.getBuildVariations()) add(G.TheThingFactory!.findTemplate(name), color)
  }
  const colorOf = (player: Player | null): number | null => player && (isNight ? player.getPlayerNightColor() : player.getPlayerColor())
  for (let obj = G.TheGameLogic!.getFirstObject(); obj; obj = obj.getNextObject()) {
    const player = obj.getControllingPlayer()
    if (player?.isPlayableSide()) add(obj.getTemplate(), colorOf(player))
  }
  const objects = things.length
  let first = objects
  let at = 0
  function* readThings(): Generator<boolean> {
    for (; at < things.length; at++) {
      if (at === objects) first = things.length
      const { thing, color } = things[at]!
      for (const _ of readModels(thing, color, known, learnt)) yield at < first
      const commandSet = G.TheControlBar!.findCommandSet(thing.friend_getCommandSetString())
      for (let i = 0; commandSet && i < MAX_COMMANDS_PER_SET; i++) add(commandSet.getCommandButton(i)?.getThingTemplate() ?? null, color)
    }
  }
  yield* readThings()
  for (const [name, player] of namesInScripts()) add(G.TheThingFactory!.findTemplate(name), colorOf(player))
  yield* readThings()
  // The list grows on the way.
  for (const { thing, color } of things) {
    const behaviors = thing.getBehaviorModuleInfo()
    const definition = Array.from({ length: behaviors.getCount() }, (_, i) => behaviors.getNthData(i))
    for (const other of namedIn([definition, thing.m_weaponTemplateSets], new Set())) add(other, color)
    yield* readThings()
  }
}
