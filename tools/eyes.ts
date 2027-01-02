// What the robot of tools/robot.ts sees of the game. makeEyes() runs in the worker, where the engine is: it reads and changes nothing.

type EngineType = typeof import('../src/engine/all.ts')
type Window = import('../src/engine/all.ts').GameWindow
type Template = import('../src/engine/all.ts').ThingTemplate
type GameObject = import('../src/engine/all.ts').Object
type Command = import('../src/engine/all.ts').CommandButton
/** What the worker of a served page has in its global object. */
declare const Engine: EngineType
/** Milliseconds of the last rounds, src/browser/page/worker.ts. */
declare const times: import('../src/browser/page/worker.ts').Times

export type Role =
  | 'center' | 'fake' | 'power' | 'supply' | 'barracks' | 'factory' | 'airfield' | 'superweapon' | 'tech' | 'money' | 'defense' | 'building' | 'dozer' | 'harvester' | 'aircraft' | 'fighter' | 'other'

export interface Thing {
  id: number
  name: string
  role: Role
  x: number
  y: number
  z: number
  isBuilding: boolean
  isInfantry: boolean
  isReady: boolean
  isIdle: boolean
  isInside: boolean
  isSelectable: boolean
  isSelected: boolean
  /** The keys that select all units leave it out. */
  isLeftOut: boolean
  isStealthed: boolean
  health: number
  /** How much of a building stands, of 100: somebody who shoots at it takes only from its health. */
  built: number
  /** Who builds it, or has made it. */
  builder: number
  /** What it makes at this moment. */
  queue: number
  /** How many are inside. */
  load: number
  hasRallyPoint: boolean
}

export interface Button {
  /** The name of the window. */
  window: string
  row: 'bar' | 'shortcut' | 'science'
  command: string
  options: number
  thing: string
  role: Role
  cost: number
  upgrade: string
  power: string
  x: number
  y: number
  isEnabled: boolean
  /** Is the clock on it at its end? */
  isCharged: boolean
}

export interface Look {
  frame: number
  isInGame: boolean
  isShell: boolean
  isPaused: boolean
  isLoading: boolean
  hasWon: boolean
  hasLost: boolean
  money: number
  /** Everything that has come in since the game began. */
  earned: number
  /** Units of ours that came out of a door or were lost, and those of others that we have destroyed. */
  trained: number
  lost: number
  killed: number
  power: number
  rank: number
  sciencePoints: number
  hasRadar: boolean
  hasIdleWorker: boolean
  camera: { x: number; y: number; zoom: number; angle: number }
  /** What waits for a place, and which command for a target. */
  pendingPlace: string
  pendingCommand: string
  mine: Thing[]
  enemies: Thing[]
  buttons: Button[]
}

export function makeEyes() {
  const { G, KindOfType: K, GUICommandType, KeyDefType, GameMessage_Type, Relationship, ObjectStatusTypes, Coord3D, ICoord2D, LegalBuildCode, BuildAssistant_LocalLegalToBuildOptions: L, ref, GadgetButtonGetData, MAX_COMMANDS_PER_SET } = Engine
  const commandNames = new Map<number, string>(Object.entries(GUICommandType).map(([name, value]) => [value, name.replace(/^GUI_?COMMAND(MODE)?_/, '')]))
  const keyNames = new Map<number, string>(Object.entries(KeyDefType).map(([name, value]) => [value, name.slice(4)]))
  const me = () => G.ThePlayerList!.getLocalPlayer()!
  /** What is changed here around the engine in Rust has to be handed over to it. */
  const tellRust = (): void => (self as unknown as { rust?: import('../src/rust/logic.ts').RustLogic }).rust?.again()

  function hasModule(template: Template, ...names: string[]): boolean {
    const modules = template.getBehaviorModuleInfo()
    return Array.from({ length: modules.getCount() }, (_, i) => modules.getNthName(i)).some(name => names.includes(name))
  }

  /** The first game does not say of its buildings what they are for, so what they make tells it. */
  function whatItMakes(template: Template): Role | null {
    const set = G.TheControlBar!.findCommandSet(template.friend_getCommandSetString())
    const makes = (kind: number): boolean => Array.from({ length: set ? MAX_COMMANDS_PER_SET : 0 }, (_, i) => set!.getCommandButton(i))
      .some(command => command?.getCommandType() === GUICommandType.GUI_COMMAND_UNIT_BUILD && command.getThingTemplate()?.isKindOf(kind as 0))
    return makes(K.KINDOF_INFANTRY) ? 'barracks' : makes(K.KINDOF_VEHICLE) ? 'factory' : makes(K.KINDOF_AIRCRAFT) ? 'airfield' : null
  }

  const roles = new Map<string, Role>()
  function roleOf(template: Template | null): Role {
    if (template === null) return 'other'
    const known = roles.get(template.getName())
    if (known) return known
    const is = (...kinds: number[]): boolean => kinds.some(kind => template.isKindOf(kind as 0))
    const role: Role =
      is(K.KINDOF_PROJECTILE, K.KINDOF_MINE, K.KINDOF_DRAWABLE_ONLY) ? 'other' :
      is(K.KINDOF_COMMANDCENTER) ? 'center' :
      is(K.KINDOF_FS_FAKE) ? 'fake' :
      is(K.KINDOF_FS_SUPPLY_CENTER) || hasModule(template, 'SupplyCenterDockUpdate') ? 'supply' : // Before the next one: in the first game it is said to be of that kind too.
      is(K.KINDOF_FS_POWER) ? 'power' :
      is(K.KINDOF_FS_BARRACKS) ? 'barracks' :
      is(K.KINDOF_FS_WARFACTORY) ? 'factory' :
      is(K.KINDOF_FS_AIRFIELD) ? 'airfield' :
      is(K.KINDOF_FS_SUPERWEAPON) ? 'superweapon' :
      is(K.KINDOF_FS_STRATEGY_CENTER, K.KINDOF_FS_ADVANCED_TECH) ? 'tech' :
      is(K.KINDOF_FS_SUPPLY_DROPZONE, K.KINDOF_FS_BLACK_MARKET, K.KINDOF_FS_INTERNET_CENTER) ? 'money' :
      is(K.KINDOF_FS_BASE_DEFENSE) ? 'defense' :
      is(K.KINDOF_STRUCTURE) ? (whatItMakes(template) ?? 'building') :
      is(K.KINDOF_DOZER) ? 'dozer' :
      is(K.KINDOF_HARVESTER) || hasModule(template, 'SupplyTruckAIUpdate', 'ChinookAIUpdate') ? 'harvester' :
      is(K.KINDOF_AIRCRAFT) ? 'aircraft' :
      is(K.KINDOF_CAN_ATTACK, K.KINDOF_SPAWNS_ARE_THE_WEAPONS) && is(K.KINDOF_INFANTRY, K.KINDOF_VEHICLE) ? 'fighter' : 'other'
    roles.set(template.getName(), role)
    return role
  }

  const isShown = (window: Window | null): boolean => {
    for (let at = window; at; at = at.winGetParent()) if (at.winIsHidden()) return false
    return window !== null
  }
  function middleOf(window: Window): { x: number; y: number; width: number; height: number } {
    const [x, y, width, height] = [ref(0), ref(0), ref(0), ref(0)]
    window.winGetScreenPosition(x, y)
    window.winGetSize(width, height)
    return { x: Math.round(x.value + width.value / 2), y: Math.round(y.value + height.value / 2), width: width.value, height: height.value }
  }

  const textOf = (window: Window): string => ((window.winGetStyle() & Engine.GWS_STATIC_TEXT) !== 0 ? Engine.GadgetStaticTextGetText(window) : window.winGetText())

  function thingOf(object: GameObject): Thing {
    const at = object.getPosition()!
    const ai = object.getAIUpdateInterface()
    const dozer = ai?.getDozerAIInterface() ?? null // While he builds he stands still, and his AI says that it is idle.
    const production = object.getProductionUpdateInterface()
    const drawable = object.getDrawable()
    const body = object.getBodyModule()
    return {
      id: object.getID(), name: object.getTemplate()!.getName(), role: roleOf(object.getTemplate()), x: at.x, y: at.y, z: at.z,
      isBuilding: object.isKindOf(K.KINDOF_STRUCTURE), isInfantry: object.isKindOf(K.KINDOF_INFANTRY),
      isReady: !object.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION) && !object.testStatus(ObjectStatusTypes.OBJECT_STATUS_SOLD),
      isIdle: ai === null || (ai.isIdle() && dozer?.isAnyTaskPending() !== true), isInside: object.getContainedBy() !== null,
      isSelectable: object.isSelectable(), isSelected: drawable !== null && drawable.isSelected(), isLeftOut: object.isKindOf(K.KINDOF_IGNORES_SELECT_ALL) || object.isKindOf(K.KINDOF_IGNORED_IN_GUI),
      isStealthed: object.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED),
      health: body ? body.getHealth() / Math.max(1, body.getMaxHealth()) : 0,
      built: object.getConstructionPercent(), builder: object.getBuilderID(),
      queue: production ? production.getProductionCount() : 0,
      load: object.getContain()?.getContainCount() ?? 0,
      hasRallyPoint: (object.getObjectExitInterface()?.getRallyPoint() ?? null) !== null,
    }
  }

  function buttonOf(window: Window | null | undefined, row: Button['row']): Button | null {
    if (!window || !isShown(window)) return null
    const command = GadgetButtonGetData(window) as Command | null
    if (!command || typeof command !== 'object' || !('getCommandType' in command)) return null
    const thing = command.getThingTemplate()
    const { x, y } = middleOf(window)
    return {
      window: window.winGetInstanceData()!.m_decoratedNameString, row, command: commandNames.get(command.getCommandType()) ?? '', options: command.getOptions(),
      thing: thing?.getName() ?? '', role: roleOf(thing), cost: thing?.calcCostToBuild(me()) ?? command.getUpgradeTemplate()?.calcCostToBuild(me()) ?? 0, upgrade: command.getUpgradeTemplate()?.getUpgradeName() ?? '', power: command.getSpecialPowerTemplate()?.getName() ?? '', x, y,
      isEnabled: window.winGetEnabled(), isCharged: (window.winGetStatus() & Engine.WIN_STATUS_NOT_READY) === 0,
    }
  }

  const isRadarOn = (): boolean => G.TheRadar!.isRadarForced() || (!G.TheRadar!.isRadarHidden() && me().hasRadar())

  /** Where a place in the world is in the picture. `isFree` says that no window lies over it. */
  function project(x: number, y: number, z: number | null = null): { x: number; y: number; isInside: boolean; isFree: boolean } {
    const at = new Coord3D(x, y, z ?? G.TheTerrainLogic!.getGroundHeight(x, y))
    const screen = new ICoord2D()
    const isInside = G.TheTacticalView!.worldToScreen(at, screen)
    return { x: screen.x, y: screen.y, isInside, isFree: isInside && windowAt(screen.x, screen.y) === '' }
  }

  /** The window that takes a click at this pixel, as GameWindowManager::winProcessMouseEvent finds it. */
  function windowAt(x: number, y: number): string {
    const manager = G.TheWindowManager!
    const { WIN_STATUS_ABOVE: above, WIN_STATUS_BELOW: below, WIN_STATUS_NO_INPUT: noInput, WIN_STATUS_ENABLED: enabled } = Engine
    let found: Window | null = manager.m_modalHead?.window?.winPointInChild(x, y) ?? null
    for (const layer of [above, 0, below]) {
      for (let window = manager.winGetWindowList(); window && !found; window = window.winGetNext()) {
        const { lo, hi } = window.m_region
        if ((window.winGetStatus() & (above | below)) !== layer || window.winIsHidden() || x < lo.x || x > hi.x || y < lo.y || y > hi.y) continue
        if ((window.winGetStatus() & enabled) !== 0) found = window.winPointInChild(x, y)
      }
    }
    if (found === null || (found.winGetStatus() & noInput) !== 0) return ''
    return found.winGetInstanceData()!.m_decoratedNameString || '(no name)'
  }

  /** What there was for eyes and ears since the last question, by name, with how often: a sound of whoever it was, a word of the base, an effect, smoke and fire, a mark on the radar, a number that rises. */
  const witnessed: Record<'heard' | 'said' | 'shown' | 'smokes' | 'marked', Map<string, number>> = { heard: new Map(), said: new Map(), shown: new Map(), smokes: new Map(), marked: new Map() }
  /** What came in lately by keys and mouse, and what the game made of it: letters of its stream, but for where the mouse goes. */
  const letters: { frame: number; at: number; name: string }[] = [], letterNames = new Map<number, string>(Object.entries(Engine.GameMessage_Type).map(([name, value]) => [Number(value), name.replace(/^MSG_/, '')]))
  const stream = G.TheMessageStream!, append = stream.appendMessage_GameMessage_Type
  stream.appendMessage_GameMessage_Type = type => {
    const name = letterNames.get(type) ?? String(type)
    if (!/POSITION|FRAME_TICK|_HINT$|REPLAY_CAMERA/.test(name)) letters.push({ frame: G.TheGameLogic!.getFrame(), at: performance.now(), name })
    if (letters.length > 100) letters.shift()
    return append.call(stream, type)
  }
  const witness = (kind: keyof typeof witnessed, name: string): void => void witnessed[kind].set(name, (witnessed[kind].get(name) ?? 0) + 1)
  /** Before each call of a function that does it. */
  const beside = <T extends object, K extends keyof T>(owner: T, name: K, look: (...given: T[K] extends (...given: infer A) => unknown ? A : never) => void): void => {
    const act = owner[name] as (...given: unknown[]) => unknown, first = look as (...given: unknown[]) => void
    owner[name] = function (this: unknown, ...given: unknown[]) {
      first(...given)
      return act.apply(this, given)
    } as T[K]
  }
  const nameIn = (list: Record<string, number>, value: number): string => Object.entries(list).find(([, it]) => it === value)?.[0] ?? String(value)
  const names = new Map([...G.TheFXListStore!.m_fxmap].map(([key, list]) => [list, G.TheNameKeyGenerator!.keyToName(key)]))
  const place = (at: InstanceType<typeof Coord3D> | null): boolean => at !== null && G.ThePartitionManager!.getShroudStatusForPlayer_Int_Coord3D(me().getPlayerIndex(), at) === Engine.CellShroudStatus.CELLSHROUD_CLEAR
  const thingSeen = (it: GameObject | null): boolean => it !== null && it.getShroudedStatus(me().getPlayerIndex()) <= Engine.ObjectShroudStatus.OBJECTSHROUD_PARTIAL_CLEAR
  beside(Engine.FXList, 'doFXPos', (list, at) => { if (list && place(at)) witness('shown', names.get(list) ?? '?') })
  beside(Engine.FXList, 'doFXObj', (list, it) => { if (list && thingSeen(it)) witness('shown', names.get(list) ?? '?') })
  beside(G.TheParticleSystemManager!, 'createParticleSystem', system => { if (system) witness('smokes', system.getName()) })
  beside(G.TheEva!, 'setShouldPlay', message => witness('said', nameIn(Engine.EvaMessage, message)))
  beside(G.TheRadar!, 'createEvent', (_, type) => witness('marked', nameIn(Engine.RadarEventType, type)))
  beside(G.TheInGameUI!, 'addFloatingText', () => witness('marked', 'a number that rises'))

  /** More enemies than these are not told of one by one. */
  const MANY = 300
  const sounds: string[] = []
  const audio = G.TheAudio!
  const add = audio.addAudioEvent
  audio.addAudioEvent = event => {
    const handle = add.call(audio, event)
    if (event) witness('heard', event.getEventName())
    const owner = event && event.getObjectID() !== 0 ? G.TheGameLogic!.findObjectByID(event.getObjectID()) : null
    if (event && handle >= Engine.AudioHandleSpecialValues.AHSV_FirstHandle && event.m_ownerType !== Engine.OwnerType.OT_Drawable && (!owner || owner.getControllingPlayer() === me()) && sounds.length < 1000) sounds.push(event.getEventName())
    return handle
  }

  /** Pictures since the robot is here, also while the game is paused. */
  let rounds = 0
  let every = 1
  let isHeld = false
  /** Of the wait() that is on: whether it is over. The game stops with that picture, however many a fast engine would show until the robot has heard of it. */
  let isEnough: (() => boolean) | null = null
  const waited = { asked: 0, came: 0 }
  const display = G.TheDisplay!
  const draw = display.DRAW
  /** The rounds of this game whose logic took the longest, the longest first. */
  let slow: { took: number; frame: number }[] = []
  display.DRAW = () => {
    const took = times.logic.at(-1) ?? 0, frame = G.TheGameLogic!.getFrame()
    if (took > (slow[4]?.took ?? 0) && frame > 5 && slow.every(other => other.took !== took)) slow = [...slow, { took, frame }].sort((a, b) => b.took - a.took).slice(0, 5)
    G.TheWritableGlobalData!.m_disableRender = ++rounds % every !== 0
    if (every > 1) G.TheWritableGlobalData!.m_useFpsLimit = false
    draw.call(display)
    if (isHeld && isEnough?.()) Engine.WinMainFile.IsIconic = true
  }

  const eyes = {
    look(): Look {
      const logic = G.TheGameLogic!
      const isInGame = logic.isInGame()
      const place = new Coord3D()
      if (isInGame) G.TheTacticalView!.getPosition(place)
      const seen: Look = {
        frame: logic.getFrame(), isInGame, isShell: logic.isInShellGame(), isPaused: logic.isGamePaused(), isLoading: logic.isLoadingMap?.() ?? false, hasWon: isInGame && (G.TheVictoryConditions?.isLocalAlliedVictory() ?? false), hasLost: isInGame && (G.TheVictoryConditions?.isLocalDefeat() ?? false),
        money: 0, earned: 0, trained: 0, lost: 0, killed: 0, power: 0, rank: 0, sciencePoints: 0, hasRadar: false, hasIdleWorker: false, camera: { x: place.x, y: place.y, zoom: G.TheTacticalView?.getZoom() ?? 0, angle: G.TheTacticalView?.getAngle() ?? 0 },
        pendingPlace: G.TheInGameUI!.getPendingPlaceType()?.getName() ?? '', pendingCommand: commandNames.get(G.TheInGameUI!.getGUICommand()?.getCommandType() ?? -1) ?? '', mine: [], enemies: [], buttons: [],
      }
      const player = G.ThePlayerList!.getLocalPlayer()
      if (!isInGame || !player) return seen
      Object.assign(seen, {
        money: player.getMoney().countMoney(), earned: player.getScoreKeeper().getTotalMoneyEarned(), trained: player.getScoreKeeper().getTotalUnitsBuilt(), lost: player.getScoreKeeper().getTotalUnitsLost(), killed: player.getScoreKeeper().getTotalUnitsDestroyed(), power: player.getEnergy().getProduction() - player.getEnergy().getConsumption(), rank: player.getRankLevel(), sciencePoints: player.getSciencePurchasePoints(), hasRadar: isRadarOn(),
        hasIdleWorker: eyes.window('ControlBar.wnd:ButtonIdleWorker')?.isEnabled ?? false,
      })
      const foes: GameObject[] = []
      for (let object = logic.getFirstObject(); object; object = object.getNextObject()) {
        if (object.isEffectivelyDead() || roleOf(object.getTemplate()) === 'other') continue
        if (object.getControllingPlayer() === player) seen.mine.push(thingOf(object))
        else if (object.getTeam() && player.getRelationship(object.getTeam()) === Relationship.ENEMIES) foes.push(object)
      }
      // Of thousands nobody looks at all: the nearest to one's own base do.
      const home = seen.mine.find(({ isBuilding }) => isBuilding) ?? seen.mine[0], far = (foe: GameObject): number => Math.hypot(foe.getPosition()!.x - home!.x, foe.getPosition()!.y - home!.y)
      seen.enemies = (foes.length > MANY && home ? foes.map(foe => ({ foe, away: far(foe) })).sort((a, b) => a.away - b.away).slice(0, MANY).map(({ foe }) => foe) : foes).map(thingOf)
      const bar = G.TheControlBar!
      const add = (windows: readonly (Window | null)[], row: Button['row']): void => {
        for (const window of windows) {
          const button = buttonOf(window, row)
          if (button) seen.buttons.push(button)
        }
      }
      add(bar.m_commandWindows.slice(0, MAX_COMMANDS_PER_SET), 'bar')
      add(bar.m_specialPowerShortcutButtons, 'shortcut')
      for (const list of [bar.m_sciencePurchaseWindowsRank1, bar.m_sciencePurchaseWindowsRank3, bar.m_sciencePurchaseWindowsRank8]) add(list, 'science')
      return seen
    },

    /** A window by its name, or by its name without the file. null if it cannot be seen. */
    window(name: string): { x: number; y: number; width: number; height: number; isEnabled: boolean; text: string } | null {
      const find = (first: Window | null): Window | null => {
        for (let window = first; window; window = window.winGetNext()) {
          if (window.winIsHidden()) continue
          const own = window.winGetInstanceData()!.m_decoratedNameString
          if (own === name || own.endsWith(`:${name}`)) return window
          const inside = find(window.winGetChild())
          if (inside) return inside
        }
        return null
      }
      const window = find(G.TheWindowManager!.winGetWindowList())
      return window && { ...middleOf(window), isEnabled: window.winGetEnabled(), text: textOf(window) }
    },

    witnessed(): Record<string, string> {
      const all = Object.fromEntries(Object.entries(witnessed).map(([kind, names]) => [kind, [...names].sort(([a], [b]) => (a < b ? -1 : 1)).map(([name, count]) => `${count} ${name}`).join(', ')]))
      for (const names of Object.values(witnessed)) names.clear()
      return all
    },
    /** The sounds that were begun since the last question, without those of the map and of the others. */
    sounds(): string[] {
      return sounds.splice(0)
    },
    /** The music and the voices that play at this moment. */
    streams(): string[] {
      return (G.TheAudio as import('../src/engine/all.ts').MilesAudioManager).m_playingStreams.map(({ m_audioEventRTS }) => m_audioEventRTS?.getEventName() ?? '')
    },

    /** The files of the layouts that can be seen, each once. */
    layouts(): string[] {
      const names = new Set<string>()
      for (let window = G.TheWindowManager!.winGetWindowList(); window; window = window.winGetNext()) {
        if (!window.winIsHidden()) names.add(window.winGetInstanceData()!.m_decoratedNameString.split(':')[0]!)
      }
      return [...names].sort()
    },

    /** What the game has said last at the upper left. */
    message(): string {
      return G.TheInGameUI!.m_uiMessages[0]?.fullText ?? ''
    },

    /** The texts of all windows that a player would call broken. */
    brokenTexts(): string[] {
      const broken: string[] = []
      const walk = (first: Window | null): void => {
        for (let window = first; window; window = window.winGetNext()) {
          if (window.winIsHidden()) continue
          const text = `${textOf(window)} ${window.winGetInstanceData()!.getTooltipText()}`
          if (/MISSING|undefined|NaN|\[object|%[a-z]|null/.test(text)) broken.push(`${window.winGetInstanceData()!.m_decoratedNameString}: ${text}`)
          walk(window.winGetChild())
        }
      }
      walk(G.TheWindowManager!.winGetWindowList())
      return broken
    },

    /** The rows of a list box, or of the list that a combo box has dropped, with the pixel of each. `x` is 0 for a row that has to be scrolled to. */
    rows(name: string): { text: string; x: number; y: number }[] {
      const window = G.TheWindowManager!.winGetWindowFromId(null, Engine.NAMEKEY(name))
      if (!window) return []
      const combo = window.winGetInputFunc() === Engine.GadgetComboBoxInput
      const box = combo ? (window.winGetUserData() as import('../src/engine/all.ts')._ComboBoxData).listBox! : window
      const data = box.winGetUserData() as import('../src/engine/all.ts')._ListboxData
      const { x, y, height } = middleOf(box)
      const rows: { text: string; x: number; y: number }[] = []
      let top = 0
      for (let i = 0; i < data.endPos; i++) {
        const bottom = data.listData![i]!.listHeight // of all rows up to this one
        const middle = (top + bottom) / 2 - data.displayPos
        const isThere = isShown(box) && middle > 0 && middle < data.displayHeight
        rows.push({ text: Engine.GadgetListBoxGetText(box, i, data.columns > 1 ? 1 : 0) || Engine.GadgetListBoxGetText(box, i, 0), x: isThere ? x - 10 : 0, y: Math.round(y - height / 2 + (height - data.displayHeight) + middle) })
        top = bottom
      }
      return rows
    },

    project,
    roleOf,
    windowAt,
    picture(): [number, number] {
      return [G.TheDisplay!.getWidth(), G.TheDisplay!.getHeight()]
    },

    /** The pixel of the radar that shows this place, or null if there is no radar. */
    onRadar(x: number, y: number): { x: number; y: number } | null {
      const radar = G.TheRadar!
      const window = radar.m_radarWindow
      if (!window || !isShown(window) || !isRadarOn()) return null
      const { x: middleX, y: middleY, width, height } = middleOf(window)
      const upperLeft = new ICoord2D(), lowerRight = new ICoord2D()
      radar.findDrawPositions(0, 0, width, height, upperLeft, lowerRight)
      const { lo, hi } = radar.m_mapExtent
      const at = (value: number, from: number, to: number): number => Math.min(0.99, Math.max(0.01, (value - from) / (to - from)))
      return {
        x: Math.round(middleX - width / 2 + upperLeft.x + at(x, lo.x, hi.x) * (lowerRight.x - upperLeft.x)),
        y: Math.round(middleY - height / 2 + upperLeft.y + (1 - at(y, lo.y, hi.y)) * (lowerRight.y - upperLeft.y)),
      }
    },

    /** A place for a building that is allowed, as near to `x`, `y` as can be, with room to drive around it. */
    site(builder: number, thing: string, x: number, y: number): { x: number; y: number } | null {
      const object = G.TheGameLogic!.findObjectByID(builder as 0)
      const template = G.TheThingFactory!.findTemplate(thing)
      if (!object || !template) return null
      const size = template.getTemplateGeometryInfo().getBoundingCircleRadius()
      const others: { x: number; y: number; size: number }[] = []
      for (let other = G.TheGameLogic!.getFirstObject(); other; other = other.getNextObject()) {
        if (other.isKindOf(K.KINDOF_STRUCTURE)) others.push({ x: other.getPosition()!.x, y: other.getPosition()!.y, size: other.getGeometryInfo().getBoundingCircleRadius() })
      }
      const at = new Coord3D()
      let found: { x: number; y: number } | null = null
      for (let radius = 0; radius < 900 && !found; radius += 30) {
        const steps = Math.max(1, Math.round((radius * 2 * Math.PI) / 60))
        for (let step = 0; step < steps && !found; step++) {
          at.x = x + radius * Math.cos((step * 2 * Math.PI) / steps)
          at.y = y + radius * Math.sin((step * 2 * Math.PI) / steps)
          at.z = G.TheTerrainLogic!.getGroundHeight(at.x, at.y)
          if (others.some(other => Math.hypot(other.x - at.x, other.y - at.y) < size + other.size + 25)) continue
          const legal = G.TheBuildAssistant!.isLocationLegalToBuild(at, template, template.getPlacementViewAngle(), L.USE_QUICK_PATHFIND | L.TERRAIN_RESTRICTIONS | L.CLEAR_PATH | L.NO_OBJECT_OVERLAP | L.SHROUD_REVEALED | L.IGNORE_STEALTHED, object, null)
          if (legal === LegalBuildCode.LBC_OK) found = { x: at.x, y: at.y }
        }
      }
      G.TheTerrainVisual!.removeAllBibs()
      return found
    },

    /** The place nearest to `x`, `y` to which somebody can walk from `from`. */
    reachable(from: { x: number; y: number }, x: number, y: number): { x: number; y: number } {
      const { theGameLogicSeed } = Engine.RandomValue
      const seed = theGameLogicSeed.slice()
      const legs = new Engine.LocomotorSet()
      legs.addLocomotor(G.TheLocomotorStore!.findLocomotorTemplate(Engine.NAMEKEY('BasicHumanLocomotor')))
      theGameLogicSeed.set(seed) // A locomotor draws random numbers when it is made. The game must not notice that somebody looks.
      const start = new Coord3D(from.x, from.y, 0)
      const at = new Coord3D()
      for (let radius = 0; radius < 400; radius += 40) {
        for (let step = 0; step < 8; step++) {
          at.x = x + radius * Math.cos((step * Math.PI) / 4)
          at.y = y + radius * Math.sin((step * Math.PI) / 4)
          if (G.TheAI!.pathfinder()!.clientSafeQuickDoesPathExist(legs, start, at)) return { x: at.x, y: at.y }
        }
      }
      return { x, y }
    },

    /** What everybody who plays has left, for whoever looks on. */
    standing(): string {
      const all = Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, i) => ({ player: G.ThePlayerList!.getNthPlayer(i)!, buildings: 0, units: 0 }))
      for (let object = G.TheGameLogic!.getFirstObject(); object; object = object.getNextObject()) {
        const his = all.find(({ player }) => player === object!.getControllingPlayer())
        if (!his || object.isEffectivelyDead() || roleOf(object.getTemplate()) === 'other') continue
        if (object.isKindOf(K.KINDOF_STRUCTURE)) his.buildings++
        else his.units++
      }
      return all.filter(({ player }) => player.isPlayableSide()).map(({ player, buildings, units }) => `${player.getSide()} ${buildings} buildings ${units} units ${player.getMoney().countMoney()} dollars`).join(', ')
    },

    /** What each harvester does, and with how many boxes. */
    harvesters(): string {
      const list: string[] = []
      for (let object = G.TheGameLogic!.getFirstObject(); object; object = object.getNextObject()) {
        const truck = object.getControllingPlayer() === me() ? object.getAIUpdateInterface()?.getSupplyTruckAIInterface() : null
        if (truck) list.push(`${object.getID()} ${truck.getNumberBoxes()} boxes ${(truck as unknown as { m_supplyTruckStateMachine?: { getCurrentStateID(): number } }).m_supplyTruckStateMachine?.getCurrentStateID() ?? ''}${object.getAI()!.isIdle() ? ' idle' : ''}`)
      }
      return list.join(', ')
    },

    /** Whom a click at this pixel meets: 0 for the ground. */
    pick(x: number, y: number): number {
      const drawable = G.TheTacticalView!.pickDrawable(new ICoord2D(Math.round(x), Math.round(y)), false, Engine.PickType.PICK_TYPE_SELECTABLE)
      return drawable?.getObject()?.getID() ?? 0
    },

    /** A pixel with nothing but ground, to which somebody can walk from `from`, as near to the middle as can be. */
    ground(from: { x: number; y: number }): { x: number; y: number } | null {
      const [width, height] = eyes.picture()
      const at = new Coord3D()
      for (let radius = 60; radius < width / 2; radius += 30) {
        for (let step = 0; step < 12; step++) {
          const x = Math.round(width / 2 + radius * Math.cos((step * Math.PI) / 6)), y = Math.round(height * 0.4 + radius * 0.6 * Math.sin((step * Math.PI) / 6))
          if (y < 40 || windowAt(x, y) !== '' || [-14, 0, 14].some(aside => eyes.pick(x + aside, y) !== 0)) continue
          G.TheTacticalView!.screenToTerrain(new ICoord2D(x, y), at)
          const place = eyes.reachable(from, at.x, at.y)
          if (place.x === at.x && place.y === at.y) return { x, y }
        }
      }
      return null
    },

    /** Where supplies lie, the nearest to `x`, `y` first. */
    supplies(x: number, y: number): { x: number; y: number }[] {
      const places: { x: number; y: number }[] = []
      for (let object = G.TheGameLogic!.getFirstObject(); object; object = object.getNextObject()) {
        if (object.isKindOf(K.KINDOF_SUPPLY_SOURCE) && object.isKindOf(K.KINDOF_STRUCTURE)) places.push({ x: object.getPosition()!.x, y: object.getPosition()!.y })
      }
      return places.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))
    },

    /** What lies about for whoever comes first, the nearest to `x`, `y` first: crates in sight, and buildings of nobody's that one can take. */
    treasures(x: number, y: number): { id: number; name: string; isCrate: boolean; isSeen: boolean; x: number; y: number; z: number }[] {
      const player = me(), found: { id: number; name: string; isCrate: boolean; isSeen: boolean; x: number; y: number; z: number }[] = []
      for (let object = G.TheGameLogic!.getFirstObject(); object; object = object.getNextObject()) {
        const isCrate = object.isKindOf(K.KINDOF_CRATE), at = object.getPosition()!
        if (!isCrate && !(object.isKindOf(K.KINDOF_CAPTURABLE) && object.isKindOf(K.KINDOF_STRUCTURE) && player.getRelationship(object.getTeam()!) === Relationship.NEUTRAL)) continue
        const shroud = G.ThePartitionManager!.getShroudStatusForPlayer_Int_Coord3D(player.getPlayerIndex(), at)
        if (object.isEffectivelyDead() || (isCrate && shroud !== Engine.CellShroudStatus.CELLSHROUD_CLEAR)) continue
        found.push({ id: object.getID(), name: object.getTemplate()!.getName(), isCrate, isSeen: shroud === Engine.CellShroudStatus.CELLSHROUD_CLEAR, x: at.x, y: at.y, z: at.z })
      }
      return found.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))
    },

    /** Buildings and vehicles that `id` may enter, the nearest first. */
    doors(id: number): { id: number; name: string; x: number; y: number; z: number; isMine: boolean }[] {
      const who = G.TheGameLogic!.findObjectByID(id as 0)
      const doors: { id: number; name: string; x: number; y: number; z: number; isMine: boolean }[] = []
      if (!who) return doors
      const { x, y } = who.getPosition()!
      for (let object = G.TheGameLogic!.getFirstObject(); object; object = object.getNextObject()) {
        if (object === who || !G.TheActionManager!.canEnterObject(who, object, Engine.CommandSourceType.CMD_FROM_PLAYER, Engine.CanEnterType.CHECK_CAPACITY)) continue
        const at = object.getPosition()!
        doors.push({ id: object.getID(), name: object.getTemplate()!.getName(), x: at.x, y: at.y, z: at.z, isMine: object.getControllingPlayer() === me() })
      }
      return doors.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))
    },

    /** The text that hangs at the mouse, and the description of the button below it. */
    tooltip(): { text: string; description: string } {
      const mouse = G.TheMouse!
      return { text: mouse.m_displayTooltip && !mouse.m_isTooltipEmpty ? mouse.m_tooltipDisplayString!.getText() : '', description: eyes.window('ControlBarPopupDescription.wnd:StaticTextName')?.text ?? '' }
    },

    /** The key for a command, as the player's own list of keys has it, in Playwright's words. */
    key(message: keyof typeof GameMessage_Type): string | null {
      for (let map = G.TheMetaMap!.getFirstMetaMapRec(); map; map = map.m_next) {
        if (map.m_meta !== GameMessage_Type[message]) continue
        const name = keyNames.get(map.m_key) ?? ''
        const others: Record<string, string> = { ESC: 'Escape', SPACE: 'Space', TAB: 'Tab', ENTER: 'Enter', DEL: 'Delete', INS: 'Insert', HOME: 'Home', END: 'End', BACKSPACE: 'Backspace', COMMA: 'Comma', PERIOD: 'Period', UP: 'ArrowUp', DOWN: 'ArrowDown', LEFT: 'ArrowLeft', RIGHT: 'ArrowRight' }
        const code = /^[A-Z]$/.test(name) ? `Key${name}` : /^[0-9]$/.test(name) ? `Digit${name}` : /^F[0-9]+$/.test(name) ? name : /^KP[0-9]$/.test(name) ? `Numpad${name[2]}` : others[name]
        if (!code) continue
        return `${map.m_modState & 4 ? 'Control+' : ''}${map.m_modState & 16 ? 'Shift+' : ''}${map.m_modState & 64 ? 'Alt+' : ''}${code}`
      }
      return null
    },

    /**
     * Resolves when there have been so many pictures more and so many milliseconds have passed, or when the condition holds.
     * A game that is held goes on only meanwhile, so that a robot on a busy machine gives as many orders in a minute of the game as on an idle one.
     */
    async wait(pictures: number, milliseconds = 0, until?: () => boolean): Promise<boolean> {
      await new Promise(resolve => setTimeout(resolve, 6)) // The page's events need a moment until they are here.
      const begun = rounds
      const end = performance.now() + milliseconds
      let holds = false
      const isOver = (): boolean => (holds ||= until?.() ?? false) || (rounds >= begun + pictures && performance.now() >= end)
      isEnough = isOver
      Engine.WinMainFile.IsIconic = false
      // Two can wait at a time: a key is still held while something else is looked for.
      while (!isOver()) await new Promise(resolve => setTimeout(resolve, 1))
      if (isEnough === isOver) isEnough = null
      Engine.WinMainFile.IsIconic = isHeld
      if (!until && milliseconds === 0) {
        waited.asked += pictures
        waited.came += rounds - begun
      }
      return holds
    },

    /** What the relay says of somebody who has gone: a computer takes his place, with this strength, or gives it back. */
    away(level: number | null): void {
      const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(level === null ? Engine.MSG_HAND_BACK : Engine.MSG_TAKE_OVER)
      if (level !== null) msg.appendIntegerArgument(level)
    },

    /** Resolves when the engine has the mouse at this pixel. */
    mouseAt({ x, y }: { x: number; y: number }): Promise<boolean> {
      const { pos } = G.TheMouse!.getMouseStatus()!
      return eyes.wait(2, 5000, () => Math.abs(pos.x - x) <= 2 && Math.abs(pos.y - y) <= 2) // A picture that is made smaller has pixels between those of the page.
    },

    /** What the engine keeps, for a comparison from game to game. */
    size(): Record<string, number> {
      const count = (first: { getNextDrawable(): unknown } | null): number => {
        let n = 0
        for (let at = first; at; at = at.getNextDrawable() as typeof first) n++
        return n
      }
      let windows = 0
      const walk = (first: Window | null): void => {
        for (let window = first; window; window = window.winGetNext()) {
          windows++
          walk(window.winGetChild())
        }
      }
      walk(G.TheWindowManager!.winGetWindowList())
      return { drawables: count(G.TheGameClient!.firstDrawable()), windows,
        particles: G.TheParticleSystemManager!.getParticleSystemCount(),
        // Private fields, which only a count of what is kept looks at.
        textures: (Engine.WW3DAssetManager.Get_Instance() as unknown as { TextureHash: Map<string, unknown> }).TextureHash.size,
        models: (Engine.WW3DAssetManager.Get_Instance() as unknown as { Prototypes: unknown[] }).Prototypes.length,
      }
    },

    /** The one thing that is no player's doing: the highest rank, points for all sciences, money, and special powers without a wait, to see everything in one game. */
    indulge(): void {
      const player = me()
      player.setRankLevel(G.TheRankInfoStore!.getRankLevelCount())
      player.addSciencePurchasePoints(40)
      player.getMoney().deposit(200000, false)
      tellRust()
    },
    /** All that things of ours have a button for, to build, to train or to research: who has the button, what comes of it, and whether we have it. */
    wishes(): { maker: number; command: string; thing: string; upgrade: string; isDone: boolean }[] {
      const all: { maker: number; command: string; thing: string; upgrade: string; isDone: boolean }[] = [], mine: GameObject[] = []
      for (let object = G.TheGameLogic!.getFirstObject(); object; object = object.getNextObject()) {
        if (object.getControllingPlayer() === me() && !object.isEffectivelyDead() && !object.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) mine.push(object)
      }
      for (const object of mine) {
        const set = G.TheControlBar!.findCommandSet(object.getCommandSetString())
        for (let i = 0; set && i < MAX_COMMANDS_PER_SET; i++) {
          const button = set.getCommandButton(i), command = commandNames.get(button?.getCommandType() ?? -1) ?? '', thing = button?.getThingTemplate(), upgrade = button?.getUpgradeTemplate() ?? null
          const makes = (command === 'UNIT_BUILD' || command === 'DOZER_CONSTRUCT') && thing, learns = (command === 'PLAYER_UPGRADE' || command === 'OBJECT_UPGRADE') && upgrade
          if (!makes && !learns) continue
          const isDone = makes ? mine.some(it => it.getTemplate()!.getName() === thing!.getName()) : command === 'PLAYER_UPGRADE' ? me().hasUpgradeComplete(upgrade) : mine.some(it => it.hasUpgrade(upgrade))
          all.push({ maker: object.getID(), command, thing: makes ? thing!.getName() : '', upgrade: learns ? upgrade!.getUpgradeName() : '', isDone })
        }
      }
      return all
    },
    charge(): void {
      for (let object = G.TheGameLogic!.getFirstObject(); object; object = object.getNextObject()) {
        if (object.getControllingPlayer() !== me()) continue
        for (const module of object.getBehaviorModules()) {
          const power = module.getSpecialPower()
          if (!power) continue
          me().expressSpecialPowerReadyFrame(power.getSpecialPowerTemplate(), G.TheGameLogic!.getFrame())
          power.setReadyFrame(G.TheGameLogic!.getFrame())
        }
      }
      tellRust()
    },

    /** Of which models there are the most copies, each with a colour and a size of its own. */
    copies(): string {
      const counts = new Map<string, number>()
      for (const prototype of (Engine.WW3DAssetManager.Get_Instance() as unknown as { Prototypes: { Get_Name(): string }[] }).Prototypes) {
        const name = prototype.Get_Name()
        const own = name.slice(name.lastIndexOf('#') + 1).toLowerCase()
        counts.set(own, (counts.get(own) ?? 0) + 1)
      }
      return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, count]) => `${count} ${name}`).join(', ')
    },

    /** The five longest rounds of the logic since the last question, each with its frame. */
    slowest(): string {
      const all = slow.map(({ took, frame }) => `${took.toFixed(0)} ms at ${frame}`).join(', ')
      slow = []
      return all
    },

    /** Draws only every nth picture, for a robot that is in a hurry, and holds the game while the robot thinks. 1 draws all of them. */
    drawEvery(n: number): void {
      every = n
    },
    hold(): void {
      isHeld = true
      // One frame of the game for each picture, and the camera goes as far in it, however long engine and machine take for them. Else an engine whose frames take longer than 33 ms has more of the game go by between two orders, and
      // one whose frames take 3 ms scrolls for ten times as many of them: two engines that are held beside each other would not have met the same player.
      G.TheFramePacer!.isCoupled = () => true
    },
    /** The letters of the last seconds, each with its frame, as `letters` has them. */
    letters: (seconds: number): string => letters.filter(({ at }) => at > performance.now() - 1000 * seconds).map(({ frame, name }) => `${frame} ${name}`).join(', '),
    /** How many pictures the robot has waited for, and how many there were. */
    waited: () => waited,
  }
  return eyes
}

export type Eyes = ReturnType<typeof makeEyes>
