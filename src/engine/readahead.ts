// Not in the C++, which reads all models of a kind of object when the first one is made, in the middle of a frame, and their textures with them. Here the loading screen reads the models of what stands on the
// map, all their files at once, and the textures of what is in sight when the game begins. All others, and the models of what the players of a game can build and of what the scripts of the map can make, are read in time
// that is left over, in the colours of the players. No result can tell when a file was read.

import {
  CachedFileInputStream, Clock, Coord3D, Crate, DataChunkInput, type Drawable, G, type GameInfo, Large, MAX_COMMANDS_PER_SET, MAX_MP_STARTING_UNITS, MAX_SLOTS, MapObject, ModelConditionFlags, ModelConditionFlagType, type ModelConditionInfo, ModuleData, NameKeyType, ObjectCreationList, ObjectCreationNugget, Parameter_ParameterType, type Player, type RenderObjClass, type Script, type TextureClass, ThingTemplate, TimeOfDay, W3DDisplay, W3DModelDraw, type W3DModelDrawModuleData, W3DPropDrawModuleData, W3DTreeDrawModuleData, WeaponTemplate,
  WeaponTemplateSet, Weather, endReading, expectFiles, largeMap, pathOfArt, pathOfTexture, toLower,
} from './all.ts'

let files: Generator<void> | null = null
/** What the crate that draws learns of it, as long as the game goes: true when there was something. */
let lessons: Generator<boolean> | null = null

/** The same for the ways of large battles. What they say is the same whenever it is worked out. */
let ways: Generator<void> | null = null
let isWaysTurn = false

/** Nobody had time yet since the game was loaded, so its first picture belongs to that. */
let isLoaded = true

/** The map of large battles is made when the game's own is ready. */
function* workAhead(): Generator<void> { yield* largeMap().workAhead() }

/** At the start of a game. */
export function startReadingAhead(): void {
  isLoaded = false
  const isRead = new Set<ThingTemplate>()
  files = readFiles(isRead)
  lessons = Crate.rows ? teach(isRead) : null
  // Where another engine has the turns nobody here looks for a way, and on the largest maps what is made for it takes 104 MB. Whoever asks all the same gets it then.
  ways = Large.on && !G.TheGameEngine?.m_logicElsewhere ? workAhead() : null
}

/** Reads one model or texture, or works out some ways. False when all is there, the game is over, or there is no time for it. */
export function readAhead(): boolean {
  if (!G.TheGameLogic!.isInGame() || G.TheGameLogic!.isInShellGame() || G.TheGameLogic!.m_startNewGame) return readChosen()
  if (!isLoaded) {
    endReading()
    CachedFileInputStream.forgetLarge()
  }
  isLoaded = true
  if (G.TheNetwork?.isCatchingUp()) return false // All of the time is for the frames that are missing.
  if (files === null && lessons?.next().value === true) return true
  isWaysTurn = ways !== null && (files === null || !isWaysTurn)
  if (isWaysTurn) {
    if (ways!.next().done) ways = null
  } else if (files?.next().done) files = null
  return files !== null || ways !== null
}

const isThere = (model: string): boolean => W3DDisplay.m_assetManager!.Render_Obj_Exists(model)
function newStates(model: W3DModelDrawModuleData): ModelConditionInfo[] {
  const { m_timeOfDay, m_weather } = G.TheWritableGlobalData!
  const first = new ModelConditionFlags(), then = new ModelConditionFlags()
  if (m_timeOfDay === TimeOfDay.TIME_OF_DAY_NIGHT) then.set(ModelConditionFlagType.MODELCONDITION_NIGHT, true)
  if (m_weather === Weather.WEATHER_SNOWY) then.set(ModelConditionFlagType.MODELCONDITION_SNOW, true)
  return [...new Set([model.findBestInfo(first), model.findBestInfo(then)])].filter(state => state !== null)
}
/** The model of a state and its movements, as far as they are not there yet */
function* filesOfState(state: ModelConditionInfo): Generator<string> {
  if (state.m_modelName !== '' && !isThere(state.m_modelName)) yield toLower(`${state.m_modelName}.w3d`)
  for (const animation of state.m_animations) {
    const name = animation.getName()
    if (W3DDisplay.m_assetManager!.Waits_For_HAnim(name)) yield toLower(`${name.slice(name.indexOf('.') + 1)}.w3d`)
  }
}
/** The files of the models of such a thing that are not there yet, as it looks when it is new: at this time of day and in this weather, and as any is made first. */
function* modelFiles(thing: ThingTemplate): Generator<string> {
  const info = thing.getDrawModuleInfo()
  for (let i = 0; i < info.getCount(); i++) {
    const data = info.getNthData(i)!, model = data.getAsW3DModelDrawModuleData()
    for (const state of model ? newStates(model) : []) {
      if (state.m_modelName !== '' && !isThere(state.m_modelName)) yield `${state.m_modelName}.w3d`
      const animation = state.m_animations[0]?.getName() ?? ''
      if (animation.includes('.')) yield `${animation.slice(animation.indexOf('.') + 1)}.w3d`
    }
    // Trees and what lies around
    if (data instanceof W3DTreeDrawModuleData || data instanceof W3DPropDrawModuleData) if (data.m_modelName !== '' && !isThere(data.m_modelName)) yield `${data.m_modelName}.w3d`
  }
}

/** Before the first object of a map is made */
export function readModelsOfMap(game: GameInfo | null): void {
  chosen = null
  const things = firstOfPlayers(game)
  for (let obj = MapObject.getFirstMapObject(); obj; obj = obj.getNext()) {
    const thing = obj.getThingTemplate()
    if (thing) things.add(thing)
  }
  expectModels(things)
}
function expectModels(things: Iterable<ThingTemplate>): void {
  const names = new Set<string>()
  for (const thing of things) for (const name of modelFiles(thing)) names.add(toLower(name))
  expectArt(names, pathOfArt)
}
/** With what the players begin */
function firstOfPlayers(game: GameInfo | null): Set<ThingTemplate> {
  const things = new Set<ThingTemplate>()
  for (let i = 0; game && i < MAX_SLOTS; i++) {
    const slot = game.getSlot(i)!, side = slot.isOccupied() ? G.ThePlayerTemplateStore!.getNthPlayerTemplate(slot.getPlayerTemplate()) : null
    for (const name of side ? [side.getStartingBuilding(), ...Array.from({ length: MAX_MP_STARTING_UNITS }, (_, unit) => side.getStartingUnit(unit))] : []) {
      const thing = name === '' ? null : G.TheThingFactory!.findTemplate(name, false)
      if (thing) things.add(thing)
    }
  }
  return things
}
function expectArt(names: Iterable<string>, pathOf: (name: string) => string | null): void {
  const paths: string[] = []
  for (const name of names) {
    const path = pathOf(name)
    if (path !== null) paths.push(path)
  }
  expectFiles(paths)
}

/** The map that the player has chosen in a menu, or that comes behind the film of its mission: the work on it, and when that begins. */
let chosen: { key: string; work: Generator<void>; from: number } | null = null
/** So long somebody has to stay with one while he goes through the list. */
const STAYS = 400
/** In each round of a menu. Its models are read while he still thinks. */
export function chooseMap(map: string, game: GameInfo | null): void {
  const key = `${map} ${game ? Array.from({ length: MAX_SLOTS }, (_, i) => game.getSlot(i)!).map(slot => (slot.isOccupied() ? slot.getPlayerTemplate() : '')).join() : ''}`
  if (chosen?.key !== key) chosen = { key, work: readBefore(map, game), from: Clock.timeGetTime() + STAYS }
}
function readChosen(): boolean {
  files = ways = lessons = null
  return chosen !== null && Clock.timeGetTime() >= chosen.from && !chosen.work.next().done
}
function* readBefore(map: string, game: GameInfo | null): Generator<void> {
  const stream = new CachedFileInputStream()
  if (map === '' || !stream.open(map)) return
  yield
  const things = firstOfPlayers(game), players = [...things]
  const file = new DataChunkInput(stream)
  file.registerParser('ObjectsList', '', (file, info) => {
    file.registerParser('Object', info.label, file => {
      for (let i = 0; i < 5; i++) file.readInt() // where it stands, its angle and flags
      const thing = G.TheThingFactory!.findTemplate(file.readAsciiString(), false)
      if (thing) things.add(thing)
      return true
    })
    return file.parse()
  })
  file.parse()
  yield
  expectModels(things)
  yield
  for (const thing of things) yield* readStates(thing, true)
  for (const thing of players) for (const one of [thing, ...builtBy(thing)]) yield* readStates(one)
}
function* builtBy(thing: ThingTemplate): Generator<ThingTemplate> {
  const commandSet = G.TheControlBar!.findCommandSet(thing.friend_getCommandSetString())
  for (let i = 0; commandSet && i < MAX_COMMANDS_PER_SET; i++) {
    const other = commandSet.getCommandButton(i)?.getThingTemplate()
    if (other) yield other
  }
}

/** In units of the world around the middle of the picture */
const IN_SIGHT = 600
let middle = new Coord3D()
/** The textures of what is around the place where the game begins. */
export function readInSight(place: Coord3D): void {
  middle = place
  const waiting: TextureClass[] = []
  for (const drawable of byDistance(IN_SIGHT)) for (const model of modelsOf(drawable)) waiting.push(...waitingTextures(model))
  expectArt(new Set(waiting.map(texture => texture.Get_Full_Path())), pathOfTexture)
  // Where the crate draws it asks for those that it needs.
  if (!Crate.rows) for (const texture of waiting) if (!texture.Is_Initialized()) texture.Init()
}
function byDistance(most: number): Drawable[] {
  const near: { drawable: Drawable; distance: number }[] = []
  for (let drawable = G.TheGameClient!.firstDrawable(); drawable; drawable = drawable.getNextDrawable()) {
    const { x, y } = (drawable.getObject() ?? drawable).getPosition()!, distance = Math.hypot(x - middle.x, y - middle.y)
    if (distance <= most) near.push({ drawable, distance })
  }
  return near.sort((a, b) => a.distance - b.distance).map(({ drawable }) => drawable)
}
function* modelsOf(drawable: Drawable): Generator<RenderObjClass> {
  if (drawable.m_row < 0) return // It is gone since somebody listed it.
  for (const module of drawable.getDrawModules()) {
    const model = module instanceof W3DModelDraw ? module.getRenderObject() : null
    if (model) yield model
  }
}
function* waitingTextures(model: RenderObjClass): Generator<TextureClass> {
  const material = model.Get_Material_Info()
  for (let i = 0; material && i < material.Texture_Count(); i++) if (!material.Peek_Texture(i).Is_Initialized()) yield material.Peek_Texture(i)
  for (let i = 0; i < model.Get_Num_Sub_Objects(); i++) yield* waitingTextures(model.Get_Sub_Object(i)!)
}

function* readTextures(model: RenderObjClass): Generator<void> {
  for (const texture of waitingTextures(model)) {
    if (texture.Is_Initialized()) continue
    texture.Init()
    yield
  }
}

/** Whether the engine will turn or move bones of this model itself: turrets, barrels and wheels. */
function willHold(model: RenderObjClass, data: ModuleData, state: ModelConditionInfo): boolean {
  if (state.m_turrets.some(turret => turret.m_turretAngleNameKey !== NameKeyType.NAMEKEY_INVALID || turret.m_turretPitchNameKey !== NameKeyType.NAMEKEY_INVALID) || state.m_weaponRecoilBoneName.some(name => name !== '')) return true
  return Object.entries(data).some(([name, bone]) => name.endsWith('BoneName') && typeof bone === 'string' && bone !== '' && model.Get_Bone_Index(bone) > 0)
}

const filesOf = (state: ModelConditionInfo, scale: number): string => `${state.m_modelName} ${scale} ${state.m_animations[0]?.getName()}`
/** All states of a thing at this time of day and in this weather */
function statesOf(data: W3DModelDrawModuleData): ModelConditionInfo[] {
  const { m_timeOfDay, m_weather } = G.TheWritableGlobalData!
  return data.getStatesForTimeAndWeather(m_timeOfDay === TimeOfDay.TIME_OF_DAY_NIGHT, m_weather === Weather.WEATHER_SNOWY)
}
function modelsIn(thing: ThingTemplate): W3DModelDrawModuleData[] {
  const info = thing.getDrawModuleInfo()
  return Array.from({ length: info.getCount() }, (_, i) => info.getNthData(i)!.getAsW3DModelDrawModuleData()).filter(data => data !== null)
}

/** What the first drawable of this kind makes ready: W3DModelDrawModuleData.validateStuffForTimeAndWeather, and then what W3DModelDraw.setModelState creates in the colour of its player, if that is known.
 * `known` has what was read already, `drawn` what of it the crate draws. */
function* readModels(thing: ThingTemplate, playerColor: number | null, known: Set<string>, drawn: Set<string>): Generator<void> {
  const scale = thing.getAssetScale(), all = modelsIn(thing)
  // The files of all its states come from the disk together, and then their textures.
  const isNew = (file: string): boolean => !known.has(file) && !!known.add(file)
  const fresh = new Map(all.flatMap(statesOf).map(state => [filesOf(state, scale), state])), models = new Map<string, RenderObjClass | null>()
  for (const files of fresh.keys()) if (known.has(files)) fresh.delete(files)
  const names = [...fresh.values()].flatMap(state => [...filesOfState(state)]).filter(isNew)
  if (names.length > 0) expectArt(names, pathOfArt)
  for (const [files, state] of fresh) {
    models.set(files, state.readFiles(scale))
    yield
  }
  const textures = [...models.values()].flatMap(model => (model ? [...waitingTextures(model)] : [])).map(texture => texture.Get_Full_Path()).filter(isNew)
  if (textures.length > 0) expectArt(textures, pathOfTexture)
  for (const data of all) {
    const color = data.m_okToChangeModelColor && playerColor ? playerColor | 0xff000000 : 0
    for (const state of statesOf(data)) {
      const files = filesOf(state, scale)
      if (!known.has(files)) {
        known.add(files)
        const model = models.get(files) ?? null
        if (model && Crate.rows?.putsColorIn(model)) drawn.add(files)
        else if (model) yield* readTextures(model)
      }
      const colored = `${state.m_modelName} ${scale} ${color} in colour`
      if (playerColor === null || state.m_modelName === '' || known.has(colored)) continue
      known.add(colored)
      const model = W3DDisplay.m_assetManager!.Create_Render_Obj_char_float_int_char_char(state.m_modelName, scale, color)
      yield
      if (model && !drawn.has(files)) yield* readTextures(model)
    }
  }
}

/** The crate learns how such a thing looks: in all its states, or only as it does when it is new. Between two steps it may have gone, and the engine draws by itself again. */
function* teachModels(thing: ThingTemplate, isNew: boolean, known: Set<string>): Generator<true> {
  const scale = thing.getAssetScale(), models: { model: RenderObjClass; data: W3DModelDrawModuleData; state: ModelConditionInfo }[] = []
  for (const data of modelsIn(thing)) for (const state of isNew ? newStates(data) : statesOf(data)) {
    const key = `${filesOf(state, scale)} ${state.m_animations.length}`
    if (known.has(key)) continue
    known.add(key)
    const model = state.readFiles(scale)
    if (model && Crate.rows?.putsColorIn(model)) models.push({ model, data, state })
  }
  if (models.length === 0) return
  expectArt(new Set(models.flatMap(({ model }) => [...waitingTextures(model)]).map(texture => texture.Get_Full_Path())), pathOfTexture)
  for (const { model, data, state } of models) {
    if (!Crate.rows?.learn(model, thing, willHold(model, data, state))) continue
    yield true
    for (const animation of state.m_animations) {
      const handle = animation.getAnimHandle()
      if (!handle) continue
      Crate.rows?.learnAnimation(model, handle)
      yield true
    }
  }
}

/**
 * What the crate has learnt lies on the graphics card: shapes, shadows and each picture of each movement. Of all that the players of a game can come to have nine parts in ten are never seen. So it learns a thing in all its states when
 * somebody has one, and what that can build, shoot, send out or leave behind as it looks when it is new. Whatever comes otherwise it learns in the picture in which it is seen. `isRead`: the files of these are there.
 */
function* teach(isRead: ReadonlySet<ThingTemplate>): Generator<boolean> {
  const met = new Set<ThingTemplate>(), known = new Set<string>()
  /** Those that somebody has, and those that he can come to have next */
  const here: ThingTemplate[] = [], next: ThingTemplate[] = []
  const take = (from: ThingTemplate[]): ThingTemplate | undefined => {
    const at = from.findIndex(thing => files === null || isRead.has(thing))
    return at < 0 ? undefined : from.splice(at, 1)[0]
  }
  for (let last = 0; ;) {
    // Whoever came last is the first in the list.
    let newest = last
    for (let obj = G.TheGameLogic!.getFirstObject(); obj && obj.getID() > last; obj = obj.getNextObject()) {
      newest = Math.max(newest, obj.getID())
      const thing = obj.getTemplate()!
      if (met.has(thing) || !obj.getControllingPlayer()?.isPlayableSide()) continue
      met.add(thing)
      here.push(thing)
    }
    last = newest
    const thing = take(here), coming = thing ? undefined : take(next)
    if (coming && !met.has(coming)) yield* teachModels(coming, true, known)
    if (thing) {
      yield* teachModels(thing, false, known)
      Crate.rows?.expect([...deadModels(thing), ...modelsBehind(thing)])
      for (const other of [...builtBy(thing), ...namedBy(thing)]) for (const one of [other, ...other.getBuildVariations().map(name => G.TheThingFactory!.findTemplate(name))]) if (one && !met.has(one) && !next.includes(one)) next.push(one)
    }
    if (!thing && !coming) yield false
  }
}

/** The files of all states of a thing, or of those in which it is new, without their textures */
function* readStates(thing: ThingTemplate, isNew = false): Generator<void> {
  const { m_timeOfDay, m_weather } = G.TheWritableGlobalData!
  const info = thing.getDrawModuleInfo()
  const states = Array.from({ length: info.getCount() }, (_, i) => info.getNthData(i)!.getAsW3DModelDrawModuleData()).flatMap(data => (data ? isNew ? newStates(data) : data.getStatesForTimeAndWeather(m_timeOfDay === TimeOfDay.TIME_OF_DAY_NIGHT, m_weather === Weather.WEATHER_SNOWY) : []))
  const waits = (state: ModelConditionInfo): boolean => state.m_modelName !== '' && !isThere(state.m_modelName), first = states.filter(waits)
  // `readBefore` has asked for those of new ones already.
  if (!isNew && first.length > 0) expectArt(new Set(first.flatMap(state => [...filesOfState(state)])), pathOfArt)
  for (const state of first) {
    if (!waits(state)) continue
    state.readFiles(thing.getAssetScale())
    yield
  }
}

/** Every name in a definition, and every kind of object that stands there by itself. */
function* namesIn(value: unknown, seen: Set<unknown>): Generator<string | ThingTemplate> {
  if (typeof value === 'string') yield value
  else if (typeof value === 'object' && value !== null && !seen.has(value)) {
    seen.add(value)
    if (value instanceof ThingTemplate) yield value
    else if ([Array, ModuleData, ObjectCreationList, ObjectCreationNugget, WeaponTemplateSet, WeaponTemplate].some(kind => value instanceof kind)) for (const part of Object.values(value)) yield* namesIn(part, seen)
  }
}

/** The same of a thing: what it does and what it shoots with */
function namesOf(thing: ThingTemplate): Generator<string | ThingTemplate> {
  const behaviors = thing.getBehaviorModuleInfo()
  return namesIn([Array.from({ length: behaviors.getCount() }, (_, i) => behaviors.getNthData(i)), thing.m_weaponTemplateSets], new Set())
}
const thingOf = (name: string | ThingTemplate): ThingTemplate | null => (typeof name === 'string' ? G.TheThingFactory!.findTemplate(name, false) : name)
/** What a building sends out, a weapon fires, a special power brings and a wreck leaves. */
function* namedBy(thing: ThingTemplate): Generator<ThingTemplate> {
  for (const name of namesOf(thing)) {
    const other = thingOf(name)
    if (other) yield other
  }
}
/** The models that it has only when it is dead: its heap or its hulk */
function deadModels(thing: ThingTemplate): string[] {
  const isHeap = (flags: ModelConditionFlags): boolean => flags.test(ModelConditionFlagType.MODELCONDITION_RUBBLE) && !flags.test(ModelConditionFlagType.MODELCONDITION_REALLY_DAMAGED)
  const names = (ofHeaps: boolean) => new Set(modelsIn(thing).flatMap(statesOf).filter(state => state.m_conditionsYesVec.some(flags => isHeap(flags) === ofHeaps)).map(state => toLower(state.m_modelName))), alive = names(false)
  return [...names(true)].filter(name => !alive.has(name))
}
/** The models of what it fires, sends and leaves behind, and of what these leave behind, but not of what somebody builds. A piece of debris is no kind of thing: its model alone has a name. */
function* modelsBehind(thing: ThingTemplate, seen = new Set([thing])): Generator<string> {
  for (const name of namesOf(thing)) {
    if (typeof name === 'string') yield name
    const other = thingOf(name)
    if (!other || seen.has(other) || other.isBuildableItem()) continue
    seen.add(other)
    for (const state of modelsIn(other).flatMap(newStates)) yield state.m_modelName
    yield* modelsBehind(other, seen)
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

/** What stands on the map, the nearest first. Then what the first objects of the players can build, then what that can build, and so on; then what the scripts bring, and last what all of these name. */
function* readFiles(isRead: Set<ThingTemplate>): Generator<void> {
  const isNight = G.TheWritableGlobalData!.m_timeOfDay === TimeOfDay.TIME_OF_DAY_NIGHT
  const things: { thing: ThingTemplate; color: number | null }[] = []
  const known = new Set<string>(), drawn = new Set<string>()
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
  let at = 0
  function* readThings(): Generator<void> {
    for (; at < things.length; at++) {
      const { thing, color } = things[at]!
      yield* readModels(thing, color, known, drawn)
      isRead.add(thing)
      while (lessons?.next().value === true) yield
      for (const other of builtBy(thing)) add(other, color)
    }
  }
  yield* readThings()
  if (!Crate.rows) for (const drawable of byDistance(Infinity)) for (const model of modelsOf(drawable)) yield* readTextures(model)
  // How everything else on the map looks when it is hit
  const rest = new Set(things.map(({ thing }) => thing))
  for (let obj = G.TheGameLogic!.getFirstObject(); obj; obj = obj.getNextObject()) {
    const thing = obj.getTemplate()!
    if (rest.has(thing)) continue
    rest.add(thing)
    yield* readStates(thing)
  }
  for (const [name, player] of namesInScripts()) add(G.TheThingFactory!.findTemplate(name), colorOf(player))
  yield* readThings()
  // The list grows on the way.
  for (const { thing, color } of things) {
    for (const other of namedBy(thing)) add(other, color)
    yield* readThings()
  }
  expectFiles([])
}
