// ?rust: a game whose logic is the engine in Rust (rust/engine/src/play.rs), under the client of this engine. This one starts the map and has its first frame. From then on its objects are twins: windows, pointer and picture ask them,
// but none of them has a turn. In each frame the orders of the players go over, and what comes back is set on the twins (rust/engine/src/twins.rs).
//
// The same holds for whatever else begins or changes a game, such as a saved one that is loaded: whenever the frame is not the one that Rust has left, what stands here is handed over anew.

import type { GameFile } from '../browser/page/folders.ts'
import { filesFolder } from '../browser/disk.ts'
import {
  ActiveBody, ActiveBodyModuleData, type ArmorTemplate, type BitFlags, Coord3D, FXList, FXListDieModuleData, G, GameLogic, GameMessage_Type, LocomotorSetType, Matrix3D, ModelConditionFlags, type Object as Thing, ObjectStatusMaskType, type ScriptActions, ScriptEngine_TFade, SlowDeathBehaviorModuleData, type Team,
  type EvaMessage, type ExitDoorType, ProductionEntry, type ProductionID, ProductionType, type ProductionUpdate, type ThingTemplate, VeterancyLevel, WWMath, WeaponSetFlags, type WeaponSlotType, type WeaponTemplate,
} from '../engine/all.ts'
import { pageFunctions } from './functions.ts'
import { helperFrom, mayShare } from './helper.ts'
import { initialize, isThreaded, load, type Program } from './program.ts'

/** Where tools/page.ts has put the program for one thread, the one for several, and the script of a helper. */
export interface Built { one: string; several: string; helper: string }

interface Exports {
  room(size: number): number
  play_begin(threads: number): void
  play_frame(): void
  play_look(): void
  play_rows(): number
  play_words(): number
}

/** Bits of a thing's words: `has` in twins.rs. */
const NEW = 1, PLACE = 2, SPEED = 4, HEALTH = 8, STATUS = 16, CONDITION = 32, TEAM = 64, LEVEL = 128, BUILT = 256, DISABLED = 512, PRODUCTION = 1024
/** `kind` there. */
const SHOT = 1, BURST = 2, HIT = 3, DIED = 4, EFFECT = 5, SOUND = 6, MESSAGE = 7, EVA = 8, MISSING = 9

/** Those that change nothing in the world, or only what the windows of this client ask for. They count here too. */
const HERE_TOO: ReadonlySet<GameMessage_Type> = new Set([
  GameMessage_Type.MSG_NEW_GAME, GameMessage_Type.MSG_CLEAR_GAME_DATA, GameMessage_Type.MSG_CREATE_SELECTED_GROUP, GameMessage_Type.MSG_CREATE_SELECTED_GROUP_NO_SOUND, GameMessage_Type.MSG_REMOVE_FROM_SELECTED_GROUP,
  GameMessage_Type.MSG_DESTROY_SELECTED_GROUP, GameMessage_Type.MSG_CLEAR_INGAME_POPUP_MESSAGE, GameMessage_Type.MSG_SET_REPLAY_CAMERA, GameMessage_Type.MSG_SET_BEACON_TEXT,
])
const isHereToo = (type: GameMessage_Type): boolean =>
  HERE_TOO.has(type) || (type >= GameMessage_Type.MSG_CREATE_TEAM0 && type <= GameMessage_Type.MSG_CREATE_TEAM9) || (type >= GameMessage_Type.MSG_SELECT_TEAM0 && type <= GameMessage_Type.MSG_SELECT_TEAM9) ||
  (type >= GameMessage_Type.MSG_ADD_TEAM0 && type <= GameMessage_Type.MSG_ADD_TEAM9)

/** Writes what `xfer::State` reads. */
class Bytes {
  private data = new Uint8Array(1 << 20)
  private view = new DataView(this.data.buffer)
  private at = 0
  private room(size: number): number {
    if (this.at + size > this.data.length) {
      const larger = new Uint8Array((this.at + size) * 2)
      larger.set(this.data)
      this.data = larger
      this.view = new DataView(larger.buffer)
    }
    const at = this.at
    this.at += size
    return at
  }
  int(...values: number[]): void {
    for (const value of values) {
      const at = this.room(4)
      this.view.setInt32(at, value, true)
    }
  }
  real(...values: number[]): void {
    for (const value of values) {
      const at = this.room(4)
      this.view.setFloat32(at, value, true)
    }
  }
  boolean(value: boolean): void {
    const at = this.room(1)
    this.view.setUint8(at, value ? 1 : 0)
  }
  bytes(values: Uint8Array): void {
    const at = this.room(values.length) // It may move the data.
    this.data.set(values, at)
  }
  ascii(text: string): void {
    this.int(text.length)
    this.bytes(Uint8Array.from(text, letter => letter.charCodeAt(0)))
  }
  bits(flags: BitFlags): void {
    const words = flags.m_bits
    for (let at = 0; at < 4; at++) this.int(words[at] ?? 0)
  }
  list<T>(items: readonly T[], write: (item: T) => void): void {
    this.int(items.length)
    items.forEach(write)
  }
  done(): Uint8Array { return this.data.subarray(0, this.at) }
}

/** Reads the words of twins.rs. */
class Words {
  private readonly ints: Int32Array
  private readonly reals: Float32Array
  private at = 0
  constructor(memory: ArrayBufferLike, from: number, count: number) {
    this.ints = new Int32Array(memory, from, count).slice()
    this.reals = new Float32Array(this.ints.buffer)
  }
  get int(): number { return this.ints[this.at++]! }
  get real(): number { return this.reals[this.at++]! }
  get isAtEnd(): boolean { return this.at >= this.ints.length }
  get text(): string {
    const length = this.int, bytes = new Uint8Array(this.ints.buffer, this.at * 4, length)
    this.at += (length + 3) >> 2
    return String.fromCharCode(...bytes)
  }
  coord(into = new Coord3D()): Coord3D {
    into.x = this.real
    into.y = this.real
    into.z = this.real
    return into
  }
  bits<T extends BitFlags>(flags: T): T {
    flags.clear()
    for (let at = 0; at < 128; at += 32) for (let word = this.int, bit = at; word !== 0; word >>>= 1, bit++) if (word & 1) flags.set(bit)
    return flags
  }
}

const matrix = new Matrix3D()
const status = new ObjectStatusMaskType()
const gone = new ModelConditionFlags()
const come = new ModelConditionFlags()

export class RustLogic {
  /** Begins the program, before the engine does: from then on it is called without a wait. */
  static async load(built: Built, share: GameFile[][], threads: number, tellMissing: (names: string[]) => void): Promise<RustLogic> {
    const count = mayShare() ? Math.max(1, threads) : 1
    const module = await WebAssembly.compileStreaming(fetch(new URL(count > 1 ? built.several : built.one, self.location.href)))
    const helpers = isThreaded(module) ? Array.from({ length: count }, () => helperFrom(new URL(built.helper, self.location.href).href)) : []
    const complaints: string[] = []
    const print = (line: string, isError: boolean): void => {
      ;(isError ? console.error : console.log)(line)
      if (isError) complaints.push(line)
    }
    const program = await load(module, { words: ['engine'], print }, helpers, {
      share, functions: memory => pageFunctions(share.map(filesFolder), memory, ([kind, data]) => console.log(`${kind}: ${new TextDecoder().decode(data)}`)),
    })
    initialize(program)
    return new RustLogic(program, count, complaints, tellMissing)
  }

  private readonly exports: Exports
  /** The frame that comes next, as Rust has left it. */
  private frame = -1
  /** As Rust numbers them. */
  private templates: ThingTemplate[] = []
  private weapons: (WeaponTemplate | null)[] = []

  private readonly program: Program
  private readonly threads: number
  private readonly complaints: string[]
  private readonly tellMissing: (names: string[]) => void

  private constructor(program: Program, threads: number, complaints: string[], tellMissing: (names: string[]) => void) {
    this.program = program
    this.threads = threads
    this.complaints = complaints
    this.tellMissing = tellMissing
    this.exports = program.exports as unknown as Exports
  }

  /** In the place of GameLogic.UPDATE. */
  UPDATE(): void {
    const logic = G.TheGameLogic!
    if (logic.isInGame() && !logic.m_startNewGame && logic.getFrame() === this.frame) return this.update(logic)
    logic.UPDATE()
    if (this.frame !== -1) this.tellMissing([])
    this.frame = -1
    const isGame = logic.isInGame() && !logic.isInShellGame() && !logic.isInMultiplayerGame() && !logic.isInReplayGame()
    if (isGame && !logic.m_startNewGame) this.begin(logic)
  }

  /** For tests: what stands here has been changed around Rust, and is handed over anew. */
  again(): void { this.frame = -1 }

  /** For tests: where a twin is another than the thing in Rust. */
  differences(): string[] {
    if (this.frame === -1) return []
    const logic = G.TheGameLogic!, all = this.call(() => this.exports.play_look()), found: string[] = [], seen = new Set<number>()
    while (!all.isAtEnd) {
      const id = all.int, template = this.templates[all.int]!, twin = logic.findObjectByID(id), place = Array.from({ length: 12 }, () => all.real), health = all.real, most = all.real
      seen.add(id)
      if (!twin) found.push(`${id}, ${template.getName()}, is not here`)
      else if (place.some((it, at) => it !== twin.getTransformMatrix().Row[at])) found.push(`${id} stands elsewhere: ${place[3]},${place[7]},${place[11]} and here ${twin.getPosition()!.x},${twin.getPosition()!.y},${twin.getPosition()!.z}`)
      else if (most !== 0 && twin.getBodyModule()!.getHealth() !== health) found.push(`${id} has the health ${health} and here ${twin.getBodyModule()!.getHealth()}`)
    }
    for (let it = logic.getFirstObject(); it; it = it.getNextObject()) if (!seen.has(it.getID())) found.push(`${it.getID()} is only here`)
    return found
  }

  private call(act: () => void): Words {
    try {
      act()
    } catch (error) {
      throw this.complaints.length === 0 ? error : new Error(this.complaints.splice(0).join('\n'), { cause: error })
    }
    return new Words(this.program.memory.buffer, this.exports.play_rows(), this.exports.play_words())
  }
  private put(bytes: Uint8Array): void {
    const at = this.exports.room(bytes.length)
    new Uint8Array(this.program.memory.buffer).set(bytes, at)
  }

  private begin(logic: GameLogic): void {
    this.put(this.handedOver(logic))
    const names = this.call(() => this.exports.play_begin(this.threads))
    this.weapons = Array.from({ length: names.int }, () => G.TheWeaponStore!.findWeaponTemplate(names.text))
    this.frame = logic.getFrame()
    this.isDecided = false
    for (let at = 0; at < G.ThePlayerList!.getPlayerCount(); at++) G.ThePlayerList!.getNthPlayer(at)!.killPlayer = () => void this.beaten.push(at)
    this.tellMissing([])
  }

  /** As rust/engine/src/handed.rs reads it. */
  private handedOver(logic: GameLogic): Uint8Array {
    const to = new Bytes()
    to.int(G.TheGameInfo?.getSeed() ?? 0, logic.getFrame(), logic.getObjectIDCounter())
    const map = G.TheTerrainVisual!.getLogicHeightMap()!
    to.int(map.getXExtent(), map.getYExtent(), map.getBorderSize(), map.getXExtent() * map.getYExtent())
    to.bytes(map.getDataPtr()!.subarray(0, map.getXExtent() * map.getYExtent()))
    const all = G.TheWritableGlobalData!
    to.real(all.m_groundStiffness, all.m_unitDamagedThresh, all.m_unitReallyDamagedThresh)
    to.int(all.m_historicDamageLimit)

    this.templates = []
    for (let it = G.TheThingFactory!.firstTemplate(); it; it = it.friend_getNextTemplate()) this.templates.push(it.getFinalOverride() as ThingTemplate)
    this.templates.reverse() // Now in the order in which they were made.
    const armors = new Map([...G.TheArmorStore!.m_armorTemplates].map(([key, armor]) => [armor as ArmorTemplate | null, G.TheNameKeyGenerator!.keyToName(key)]))
    to.list(this.templates, it => handTemplate(to, it, armors))

    const players = Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, at) => G.ThePlayerList!.getNthPlayer(at)!)
    to.list(players, player => to.list(players, that => to.int(player.getRelationship(that.getDefaultTeam()))))

    const things = logic.m_objVector.filter((it): it is Thing => it !== null && !it.isDestroyed())
    const teams = new Set<Team>()
    for (const player of players) teams.add(player.getDefaultTeam()!)
    for (const thing of things) if (thing.getTeam()) teams.add(thing.getTeam()!)
    to.list([...teams], team => to.int(team.getID(), team.getControllingPlayer()!.getPlayerIndex()))
    const numbers = new Map(this.templates.map((it, at) => [it.getName(), at]))
    to.list(things, thing => handThing(to, thing, numbers.get(thing.getTemplate()!.getName())!))
    return to.done()
  }

  /** GameLogic::update, with Rust in the place of all that has turns. */
  private update(logic: GameLogic): void {
    logic.m_isInUpdate = true
    G.TheGameClient!.setFrame(logic.getFrame())
    this.countDown()
    G.TheTerrainLogic!.UPDATE()

    const orders = new Bytes()
    for (const player of this.beaten.splice(0)) orders.int(GameMessage_Type.MSG_SELF_DESTRUCT, player, 1, 0, 0, 0, 0)
    for (let msg = G.TheCommandList!.getFirstMessage(); msg; msg = msg.next()) {
      const isOver = !logic.isInGame() || logic.m_startNewGame
      if (isOver || isHereToo(msg.getType())) logic.logicMessageDispatcher(msg, null)
      if (isOver) continue
      orders.int(msg.getType(), msg.getPlayerIndex(), msg.getArgumentCount())
      for (let at = 0; at < msg.getArgumentCount(); at++) orders.int(...msg.getArgument(at).ints)
    }
    if (logic.isInGame() && !logic.m_startNewGame) {
      this.put(orders.done())
      this.read(this.call(() => this.exports.play_frame()), logic)

      this.lookAround()
      G.TheAI!.pathfinder()!.processPathfindQueue() // Nobody waits there. It is for the zones, by which a building place is allowed or not.
      logic.processDestroyList()
      this.decide()
      for (const thing of logic.m_movedObjects) thing.bringWhatFollows()
      logic.m_movedObjects.length = 0
      logic.m_frame++
      this.frame = logic.getFrame()
    } else this.frame = -1
    G.TheCommandList!.reset()
    logic.m_isInUpdate = false
  }

  /** Of ScriptEngine::update what is no script: the picture comes out of the dark, and a game that is decided ends. */
  private countDown(): void {
    const scripts = G.TheScriptEngine!
    if (scripts.m_closeWindowTimer > 0 && --scripts.m_closeWindowTimer < 1) G.TheScriptActions!.closeWindows(false)
    if (scripts.m_endGameTimer > 0 && --scripts.m_endGameTimer < 1) G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CLEAR_GAME_DATA)
    if (scripts.m_fade !== ScriptEngine_TFade.FADE_NONE) scripts.updateFades()
  }

  /** Whom the conditions of victory have found beaten. What they do to him then is an order to Rust. */
  private readonly beaten: number[] = []
  private isDecided = false
  /** What the scripts of every skirmish do when it is decided: the words on the screen, and a little later the score. */
  private decide(): void {
    const victory = G.TheVictoryConditions!
    victory.UPDATE()
    if (this.isDecided) return
    if (victory.isLocalAlliedVictory()) (G.TheScriptActions as ScriptActions).doVictory()
    else if (victory.isLocalAlliedDefeat()) (G.TheScriptActions as ScriptActions).doDefeat()
    else return
    this.isDecided = true
  }

  /** PartitionManager::update without what those do to each other who touch: here it is for the fog, the radar and the pointer. */
  private lookAround(): void {
    const manager = G.ThePartitionManager!
    for (let dirty = manager.m_dirtyModules; dirty; dirty = manager.m_dirtyModules) {
      const isMoved = dirty.isInNeedOfUpdatingCells()
      manager.removeFromDirtyModules(dirty)
      if (dirty.m_place >= 0) manager.m_crowd!.moved(dirty.m_place)
      if (isMoved) dirty.friend_updateCellsTouched()
    }
    manager.m_crowd?.settle()
    manager.processPendingUndoShroudRevealQueue()
  }

  private read(words: Words, logic: GameLogic): void {
    for (let left = words.int; left > 0; left--) {
      const thing = logic.findObjectByID(words.int)
      if (!thing) continue
      if (thing.isEffectivelyDead()) seeDeath(thing)
      logic.destroyObject(thing)
    }
    for (let left = words.int; left > 0; left--) this.readThing(words, logic)
    for (let left = words.int; left > 0; left--) this.readSeen(words, logic)
  }

  private readThing(words: Words, logic: GameLogic): void {
    const id = words.int, mask = words.int
    let thing = logic.findObjectByID(id)
    if (mask & NEW) {
      const template = this.templates[words.int]!, team = G.TheTeamFactory!.findTeamByID(words.int), maker = words.int
      logic.setObjectIDCounter(id)
      thing = G.TheThingFactory!.newObject(template, team)
      thing.setProducer(logic.findObjectByID(maker))
      // What modules make of themselves when something is made comes from Rust, if at all.
      for (let extra = id + 1; extra < logic.getObjectIDCounter(); extra++) logic.destroyObject(logic.findObjectByID(extra))
    }
    if (!thing) throw new Error(`Rust knows a thing ${id} that is not here.`)
    if (mask & PLACE) {
      for (let at = 0; at < 12; at++) matrix.Row[at] = words.real
      thing.setTransformMatrix(matrix)
    }
    if (mask & SPEED) {
      const speed = words.coord()
      thing.getPhysics()?.m_vel.set(speed)
    }
    const [health, most] = mask & HEALTH ? [words.real, words.real] : [0, 0]
    if (mask & STATUS) {
      thing.setStatus(words.bits(status), false)
      thing.setStatus(words.bits(status), true)
    }
    if (mask & CONDITION) {
      words.bits(gone)
      words.bits(come)
      thing.clearAndSetModelConditionFlags(gone, come)
    }
    if (mask & TEAM) thing.setTeam(G.TheTeamFactory!.findTeamByID(words.int))
    if (mask & LEVEL) thing.getExperienceTracker()?.setVeterancyLevel(words.int as VeterancyLevel, true)
    if (mask & BUILT) {
      thing.setConstructionPercent(words.real)
      thing.m_builderID = words.int
    }
    if (mask & DISABLED) {
      words.bits(thing.m_disabledMask)
      thing.m_isDisabled = thing.m_disabledMask.any()
    }
    if (mask & PRODUCTION) this.readProduction(words, thing)
    // Behind the level, which gives a twin more health by itself.
    const body = thing.getBodyModule()
    if (mask & HEALTH && body instanceof ActiveBody) {
      body.m_maxHealth = most
      body.internalChangeHealth(Math.fround(health - body.m_currentHealth))
      body.m_currentHealth = health
    }
  }

  private readProduction(words: Words, thing: Thing): void {
    const queue = thing.getProductionUpdateInterface() as ProductionUpdate
    queue.m_productionQueue = queue.m_productionQueueTail = null
    queue.m_productionCount = words.int
    for (let left = queue.m_productionCount; left > 0; left--) {
      const entry = new ProductionEntry()
      entry.m_type = words.int as ProductionType
      const what = words.int
      // TODO: upgrades, as soon as Rust has them.
      entry.m_objectOrUpgrade = entry.m_type === ProductionType.PRODUCTION_UNIT ? this.templates[what]! : null
      entry.m_productionID = words.int as ProductionID
      entry.m_percentComplete = words.real
      entry.m_framesUnderConstruction = words.int
      entry.m_productionQuantityTotal = words.int
      entry.m_productionQuantityProduced = words.int
      entry.m_exitDoor = words.int as ExitDoorType
      entry.m_prev = queue.m_productionQueueTail
      if (entry.m_prev) entry.m_prev.m_next = entry
      else queue.m_productionQueue = entry
      queue.m_productionQueueTail = entry
    }
  }

  /** TODO: for whom it is stands there already, and nobody asks yet: all is for the one who sits here. */
  private readSeen(words: Words, logic: GameLogic): void {
    const kind = words.int
    words.int, words.int
    switch (kind) {
      case SHOT: {
        const who = logic.findObjectByID(words.int), weapon = this.weapons[words.int], slot = words.int as WeaponSlotType, victim = logic.findObjectByID(words.int), pos = words.coord()
        if (who && weapon) seeShot(who, weapon, slot, victim, pos)
        break
      }
      case BURST: {
        const who = logic.findObjectByID(words.int), weapon = this.weapons[words.int], pos = words.coord()
        if (weapon) FXList.doFXPos(weapon.getProjectileDetonateFX(who?.getVeterancyLevel() ?? VeterancyLevel.LEVEL_REGULAR), pos, null, weapon.getWeaponSpeed(), pos, weapon.m_primaryDamageRadius)
        break
      }
      case HIT:
        words.int, words.int, words.int, words.real
        break
      case DIED:
        words.int, words.int, words.int, words.int
        break
      case EFFECT: {
        const who = logic.findObjectByID(words.int), pos = words.coord(), effect = G.TheFXListStore!.findFXList(words.text)
        if (who) FXList.doFXObj(effect, who)
        else FXList.doFXPos(effect, pos)
        break
      }
      case SOUND: {
        words.int, words.coord(), words.text
        break
      }
      case MESSAGE: {
        G.TheInGameUI!.message(G.TheGameText!.fetch(words.text))
        break
      }
      case EVA: {
        G.TheEva!.setShouldPlay(words.int as EvaMessage)
        break
      }
      case MISSING: {
        this.tellMissing(words.text.split('\n'))
        break
      }
      default: throw new Error(`Rust says something of a kind ${kind} that nobody knows here.`)
    }
  }
}

const noFlags = new WeaponSetFlags()
const nothing = new ModelConditionFlags()

function handTemplate(to: Bytes, it: ThingTemplate, armors: ReadonlyMap<ArmorTemplate | null, string>): void {
  to.ascii(it.getName())
  to.int(it.getTemplateID())
  to.bits(it.m_kindof)
  handGeometry(to, it.getTemplateGeometryInfo())
  const infos = it.getBehaviorModuleInfo(), datas = Array.from({ length: infos.getCount() }, (_, at) => infos.getNthData(at))
  const body = datas.find(data => data instanceof ActiveBodyModuleData)
  to.boolean(body !== undefined)
  to.real(body?.m_maxHealth ?? 0, body?.m_initialHealth ?? 0)
  to.ascii(armors.get(it.m_armorTemplateSets[0]?.m_template ?? null) ?? '')
  const weapons = it.findWeaponTemplateSet(noFlags)
  for (let slot = 0; slot < 3; slot++) to.ascii(weapons?.m_template[slot]?.getName() ?? '')
  const ai = it.friend_getAIModuleInfo()
  to.boolean(ai !== null)
  to.ascii(ai?.findLocomotorTemplateVector(LocomotorSetType.LOCOMOTORSET_NORMAL)?.[0]?.m_name ?? '')
  to.boolean(it.isTrainable())
  for (let level = 0; level < 4; level++) to.int(it.getExperienceValue(level))
  for (let level = 0; level < 4; level++) to.int(it.getExperienceRequired(level))
  to.int(it.getOcclusionDelay())
}
function handGeometry(to: Bytes, { m_type, m_isSmall, m_height, m_majorRadius, m_minorRadius, m_boundingCircleRadius, m_boundingSphereRadius }: ReturnType<Thing['getGeometryInfo']>): void {
  to.int(m_type)
  to.boolean(m_isSmall)
  to.real(m_height, m_majorRadius, m_minorRadius, m_boundingCircleRadius, m_boundingSphereRadius)
}
function handThing(to: Bytes, thing: Thing, template: number): void {
  to.int(thing.getID(), template, thing.getTeam()?.getID() ?? 0, thing.getProducerID())
  to.real(...thing.getTransformMatrix().Row)
  handGeometry(to, thing.getGeometryInfo())
  to.bits(thing.getStatusBits())
  to.bits(thing.getDisabledFlags())
  to.bits(thing.getDrawable()?.getModelConditionFlags() ?? nothing)
  to.real(thing.getBodyModule()?.getMaxHealth() ?? 0, thing.getBodyModule()?.getHealth() ?? 0)
}

/** What WeaponTemplate::fireWeaponTemplate has for the eye and the ear. */
function seeShot(who: Thing, weapon: WeaponTemplate, slot: WeaponSlotType, victim: Thing | null, pos: Coord3D): void {
  const drawable = who.getDrawable()
  if (!drawable) return
  const to = pos.clone(), from = who.getPosition()!
  if (victim) victim.getGeometryInfo().getCenterPosition(victim.getPosition()!, to)
  const recoil = weapon.getWeaponRecoilAmount(), direction = recoil !== 0 ? WWMath.Atan2(Math.fround(pos.y - from.y), Math.fround(pos.x - from.x)) : 0
  const effect = weapon.getFireFX(who.getVeterancyLevel())
  if (!drawable.handleWeaponFireFX(slot, 0, effect, weapon.getWeaponSpeed(), recoil, direction, to, weapon.m_primaryDamageRadius) && effect) {
    FXList.doFXPos(effect, weapon.isContactWeapon() ? to : drawable.getPosition(), drawable.getTransformMatrix(), weapon.getWeaponSpeed(), to, weapon.m_primaryDamageRadius)
  }
}

/** Until the modules of dying are there: their effects, all at once. */
function seeDeath(thing: Thing): void {
  const infos = thing.getTemplate()!.getBehaviorModuleInfo()
  for (let at = 0; at < infos.getCount(); at++) {
    const data = infos.getNthData(at)
    if (data instanceof FXListDieModuleData) FXList.doFXObj(data.m_defaultDeathFX, thing)
    if (data instanceof SlowDeathBehaviorModuleData) for (const [effect] of data.m_fx) if (effect) FXList.doFXPos(effect, thing.getPosition(), thing.getTransformMatrix())
  }
}
