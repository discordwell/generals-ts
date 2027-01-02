// The World of a frame, out of the running engine: what a host would hand on. It only reads, and asks no function that remembers that it was asked (PartitionData.getShroudedStatus does).

import {
  Coord3D, type FXList, FXList as FXLists, G, type GameMessage, GameMessage_Type, GameMessageArgumentDataType, JetAIUpdate, KindOfType, MAX_PLAYER_COUNT, ModelConditionFlagType, type Object as Thing, ObjectStatusTypes, outfitOf, type Player, ref, Relationship, SoundType, storyOf, type ThingTemplate, TOLD, W3DModelDrawModuleData, WhichTurretType,
} from '../../src/engine/all.ts'
import type { View } from '../../src/seen/host.ts'
import { KIND } from '../../src/seen/kinds.ts'
import { add, type Event, FOR, M, NOBODY, SET, World } from '../../src/seen/world.ts'

interface Last { x: number; y: number; high: number; dx: number; dy: number; beforeX: number; beforeY: number }
const C = ModelConditionFlagType
/** As ASKED in rust/door/src/capture.rs: what a page asks of anybody's thing beside the conditions that its model names. */
const ASKED = [C.MODELCONDITION_DAMAGED, C.MODELCONDITION_REALLY_DAMAGED, C.MODELCONDITION_RUBBLE, C.MODELCONDITION_BURNED, C.MODELCONDITION_PARACHUTING, C.MODELCONDITION_POST_COLLAPSE, C.MODELCONDITION_NIGHT, C.MODELCONDITION_SNOW]
/** The conditions by which the picture of this can be another one. All others say only what somebody is at or has, and go to his own side alone. */
function pictureOf(template: ThingTemplate): Uint32Array {
  const all = new Uint32Array(4), info = template.getDrawModuleInfo()
  for (const bit of ASKED) all[bit >> 5]! |= 1 << (bit & 31)
  for (let i = 0; i < info.getCount(); i++) {
    const data = info.getNthData(i)
    if (data instanceof W3DModelDrawModuleData) for (const state of data.m_conditionStates) for (const { m_bits } of state.m_conditionsYesVec) for (let n = 0; n < 4; n++) all[n]! |= m_bits[n] ?? 0
  }
  all[C.MODELCONDITION_DISGUISED >> 5]! &= ~(1 << (C.MODELCONDITION_DISGUISED & 31))
  return all
}
const middle = (a: number, b: number, c: number): number => Math.max(Math.min(a, b), Math.min(Math.max(a, b), c))

export class Capture {
  readonly world = new World()
  /** The players who sit in the slots, and of each player of the engine his number here. */
  readonly players: Player[]
  private readonly numberOf: Uint8Array
  private readonly looks = new Map<ThingTemplate, number>()
  private readonly fronts = new Map<ThingTemplate, ThingTemplate>()
  private readonly pictures = new Map<ThingTemplate, Uint32Array>()
  private readonly effects = new Map<FXList, string>()
  private readonly names = new Map<string, number>()
  private last = new Map<number, Last>()
  private heard: { kind: number; number: number; at: Coord3D | null; thing: Thing | null; for: number; player: number }[] = []
  isFirst = true
  readonly rowOf = new Map<number, number>()
  readonly things: Thing[] = []
  readonly views: View[]

  constructor() {
    const everybody = Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, i) => G.ThePlayerList!.getNthPlayer(i)!)
    this.players = everybody.filter(player => player.isPlayableSide() && !player.isPlayerObserver())
    this.numberOf = new Uint8Array(256).fill(NOBODY)
    this.players.forEach((player, i) => { this.numberOf[player.getPlayerIndex()] = i })
    for (let template = G.TheThingFactory!.firstTemplate(); template; template = template.friend_getNextTemplate()) this.looks.set(template, this.looks.size)
    // A front has the name of what it pretends to be, and is of the same side. All that have these two get one number for others, or the rarer one of two real ones would tell.
    const kindOf = (one: ThingTemplate): string => one.isKindOf(KindOfType.KINDOF_STRUCTURE) ? `${one.getDefaultOwningSide()} ${one.getDisplayName()}` : ''
    const all = [...this.looks.keys()], pretended = new Set(all.filter(one => one.isKindOf(KindOfType.KINDOF_FS_FAKE)).map(kindOf))
    for (const one of all) if (pretended.has(kindOf(one))) this.fronts.set(one, all.find(real => !real.isKindOf(KindOfType.KINDOF_FS_FAKE) && kindOf(real) === kindOf(one)) ?? one)
    this.listen()
    this.views = this.players.map(player => ({ ...viewSize(), ...placeOf(firstOf(player)) }))
    this.watch()
  }

  frame(): World {
    const { world } = this, partition = G.ThePartitionManager!, cells = partition.m_cells
    world.frame = G.TheGameLogic!.getFrame()
    world.cellsWide = partition.getCellCountX()
    world.cellsHigh = partition.getCellCountY()
    world.across = Math.max(world.cellsWide, world.cellsHigh) * partition.m_cellSize
    this.sight(cells)

    world.allies.fill(0)
    this.players.forEach((owner, i) => this.players.forEach((player, j) => { if (i === j || owner.getRelationship(player.getDefaultTeam()) === Relationship.ALLIES) add(world.allies, j, i) }))
    world.facts = this.players.map(player => Int32Array.of(player.getMoney().countMoney(), player.getEnergy()!.getProduction(), player.getEnergy()!.getConsumption(), player.getSkillPoints(), player.getSciencePurchasePoints(), player.getRankLevel()))

    this.things.length = 0
    this.rowOf.clear()
    for (let thing = G.TheGameLogic!.getFirstObject(); thing; thing = thing.getNextObject()) {
      if (thing.isDestroyed() || !thing.getDrawable() || thing.getTemplate()!.getDrawModuleInfo().getCount() === 0) continue
      this.rowOf.set(thing.getID(), this.things.length)
      this.things.push(thing)
    }
    world.count = this.things.length
    world.room(world.count, 0)
    const last = new Map<number, Last>()
    let count = 0
    this.things.forEach((thing, i) => { count = this.row(thing, i, count, last) })
    world.cellsFrom[world.count] = count
    this.last = last
    this.isFirst = false

    world.events = this.heard.map(({ kind, number, at, thing, for: who, player }): Event => {
      const place = at ?? thing?.getPosition() ?? null
      return { kind, number, x: place?.x ?? 0, y: place?.y ?? 0, high: 0, cell: place ? world.cellOf(place.x, place.y, partition.m_cellSize) : -1, things: [thing ? this.rowOf.get(thing.getID()) ?? -1 : -1], end: null, more: [], for: who, player, isSure: false }
    })
    this.heard = []
    world.see()
    return world
  }

  private row(thing: Thing, i: number, count: number, last: Map<number, Last>): number {
    const { world } = this, template = thing.getTemplate()!, place = thing.getPosition()!, id = thing.getID(), draw = thing.getDrawable()!, holder = thing.getContainedBy(), status = thing.getStatusBits()
    const isDead = thing.isEffectivelyDead(), stealth = thing.getStealth(), isDisguised = stealth?.isDisguised() ?? false
    const isStealthy = status.test(ObjectStatusTypes.OBJECT_STATUS_STEALTHED) && !isDead && !isDisguised, isFound = status.test(ObjectStatusTypes.OBJECT_STATUS_DETECTED)
    const player = this.numberOf[thing.getControllingPlayer()?.getPlayerIndex() ?? NOBODY]!
    world.id[i] = id
    world.owner[i] = player
    world.look[i] = this.looks.get(template)!
    world.seemsOwner[i] = isDisguised ? this.numberOf[stealth!.getDisguisedPlayerIndex()] ?? NOBODY : player
    const seems = isDisguised ? stealth!.getDisguisedTemplate()! : this.fronts.get(template) ?? template
    world.seemsLook[i] = this.looks.get(seems)!
    world.outfit[i] = world.seemsOutfit[i] = outfitOf(thing)
    world.marks[i] = (thing.isKindOf(KindOfType.KINDOF_IMMOBILE) && !thing.isKindOf(KindOfType.KINDOF_MINE) ? M.BUILDING : 0) | (isStealthy ? isFound ? M.FOUND : M.HIDDEN : 0) | (isDead ? M.DEAD : 0) | (thing.isKindOf(KindOfType.KINDOF_PROJECTILE) ? M.SHOT : 0) |
      (template.isKindOf(KindOfType.KINDOF_ALWAYS_VISIBLE) || this.isFromTheMap(thing) ? M.ALWAYS : 0) | (thing.isDisabled() ? M.OFF : 0) | (holder ? holder.getContain()!.isEnclosingContainerFor(thing) ? M.INSIDE : M.RIDES : 0) | ((draw as unknown as { m_hidden: boolean }).m_hidden ? M.INSIDE : 0)
    world.holder[i] = holder ? this.rowOf.get(holder.getID()) ?? -1 : -1
    world.x[i] = place.x
    world.y[i] = place.y
    const high = thing.getHeightAboveTerrain()
    world.high[i] = Math.abs(high) < 2 || (high < 15 && !thing.isKindOf(KindOfType.KINDOF_PROJECTILE) && !thing.isKindOf(KindOfType.KINDOF_AIRCRAFT)) ? 0 : high
    world.angle[i] = thing.getOrientation()
    const before = this.last.get(id)
    // The middle one of three frames each way, or one push would send it off.
    const dx = before ? place.x - before.x : 0, dy = before ? place.y - before.y : 0, goesX = before ? middle(dx, before.dx, before.beforeX) : 0, goesY = before ? middle(dy, before.dy, before.beforeY) : 0
    const speed = Math.hypot(goesX, goesY), drift = Math.atan2(goesY, goesX) - world.angle[i]!
    world.speed[i] = speed < 1 / 64 ? 0 : speed
    world.drift[i] = Math.abs(Math.sin(drift)) < 0.05 ? Math.cos(drift) > 0 ? 0 : Math.PI : drift
    // What stands or drives on the ground has the ground for its height, though it hops on a slope.
    world.climb[i] = world.high[i] && before ? world.high[i]! - before.high : 0
    last.set(id, { x: place.x, y: place.y, high: world.high[i]!, dx, dy, beforeX: before?.dx ?? dx, beforeY: before?.dy ?? dy })
    const ai = thing.getAI(), turret = ref(0)
    const pitch = ref(0)
    ai?.getTurretRotAndPitch(WhichTurretType.TURRET_MAIN, turret, pitch)
    world.turret[i] = turret.value
    world.pitch[i] = pitch.value
    const body = thing.getBodyModule(), most = body?.getMaxHealth() ?? 0
    world.health[i] = most > 0 ? Math.max(0, Math.min(1, body!.getHealth() / most)) : 0
    const story = isDisguised ? 0 : storyOf(thing)
    world.level[i] = thing.getVeterancyLevel() | ((story & 63) << 2)
    if (story & TOLD.TUNNEL) world.marks[i]! |= M.TUNNEL
    if (ai instanceof JetAIUpdate && !ai.isIdle()) world.marks[i]! |= M.ORDERED
    world.built[i] = status.test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION) ? Math.max(0, Math.min(100, Math.floor(thing.getConstructionPercent()))) : 101
    const conditions = draw.getModelConditionFlags().m_bits
    world.conditions.set(conditions, 4 * i)
    // Whom does it seem to belong to? The drawable answers for the player at this machine, so ask for one who is not on its side.
    const contain = thing.getContain(), stranger = contain?.isGarrisonable() && !isDisguised ? this.players.find((_, n) => !world.isAlly(n, player)) : undefined
    if (stranger && contain!.getContainCount() > 0) {
      const apparent = contain!.getApparentControllingPlayer(stranger), bit = ModelConditionFlagType.MODELCONDITION_GARRISONED
      const isSecret = apparent !== thing.getControllingPlayer()
      if (apparent) world.seemsOwner[i] = this.numberOf[apparent.getPlayerIndex()]!
      world.conditions[4 * i + (bit >> 5)]! |= 1 << (bit & 31)
      if (isSecret) conditions[bit >> 5]! &= ~(1 << (bit & 31))
      else conditions[bit >> 5]! |= 1 << (bit & 31)
    }
    let picture = this.pictures.get(seems)
    if (!picture) this.pictures.set(seems, picture = pictureOf(seems))
    for (let n = 0; n < 4; n++) world.seemsConditions[4 * i + n] = conditions[n]! & picture[n]!
    world.seemsTask[i] = world.speed[i] === 0 ? 0 : 1
    world.seemsLoad[i] = 0xff
    world.task[i] = ai ? ai.getCurrentStateID() & 0xffff : 0
    world.load[i] = (thing.getCurrentWeapon()?.getRemainingAmmo() ?? 0) & 0xff | (thing.getContain()?.getContainCount() ?? 0) << 8
    const queue = thing.getProductionUpdateInterface()?.firstProduction()
    world.progress[i] = queue ? 1 + Math.floor(queue.getPercentComplete()) : 0

    world.cellsFrom[i] = count
    const data = thing.friend_getPartitionData()
    if (data) {
      world.room(0, count + data.m_coiInUseCount)
      for (let n = 0; n < data.m_coiInUseCount; n++) world.cells[count++] = data.m_coiArray[n]!.getCell()!.m_index
    }
    return count
  }

  /** In the first frame everybody sees the houses of the map, as in the original, which shows them beneath the fog from the start: their places are in the map's file. From then on he remembers them. */
  private isFromTheMap(thing: Thing): boolean { return this.isFirst && thing.isKindOf(KindOfType.KINDOF_IMMOBILE) && this.players.every(player => player.getRelationship(thing.getTeam()) === Relationship.NEUTRAL) }

  private sight(cells: typeof G.ThePartitionManager extends infer P ? P extends { m_cells: infer C } ? C : never : never): void {
    const { world } = this
    if (world.clear.length !== SET * cells.length) {
      world.clear = new Uint32Array(SET * cells.length)
      world.explored = new Uint32Array(SET * cells.length)
    }
    world.turned = []
    const at = this.players.map(player => 2 * player.getPlayerIndex())
    for (let cell = 0; cell < cells.length; cell++) {
      const { m_shroudLevels: levels } = cells[cell]!, first = 2 * MAX_PLAYER_COUNT * cell
      let clear = 0, explored = 0
      for (let i = 0; i < at.length; i++) {
        const level = levels[first + at[i]!]!
        if (level < 0) clear |= 1 << i
        if (level < 1) explored |= 1 << i
      }
      clear >>>= 0
      explored >>>= 0
      if (world.clear[SET * cell] === clear && world.explored[SET * cell] === explored) continue
      world.clear[SET * cell] = clear
      world.explored[SET * cell] = explored
      world.turned.push(cell)
    }
  }

  private nameOf(name: string): number {
    const number = this.names.get(name) ?? this.world.names.push(name) - 1
    this.names.set(name, number)
    return number
  }
  /** Everything that is to be seen or heard and is no thing, before anybody asks whether the player at this machine sees it. */
  private listen(): void {
    const { heard } = this, capture = this
    for (const [key, list] of G.TheFXListStore!.m_fxmap) this.effects.set(list, G.TheNameKeyGenerator!.keyToName(key))
    const effect = (list: FXList): number => this.nameOf(this.effects.get(list) ?? '')
    const { doFXPos_Coord3D_Matrix3D_Real_Coord3D_Real: atPlace, doFXObj_Object_Object: atThing } = FXLists.prototype
    void heard
    FXLists.prototype.doFXPos_Coord3D_Matrix3D_Real_Coord3D_Real = function (primary, ...rest) {
      if (primary) capture.heard.push({ kind: KIND.EFFECT, number: effect(this), at: primary.clone(), thing: null, for: FOR.PLACE, player: NOBODY })
      atPlace.call(this, primary, ...rest)
    }
    FXLists.prototype.doFXObj_Object_Object = function (primary, secondary) {
      if (primary) capture.heard.push({ kind: KIND.EFFECT, number: effect(this), at: primary.getPosition()!.clone(), thing: primary, for: FOR.THING, player: NOBODY })
      atThing.call(this, primary, secondary)
    }
    const audio = G.TheAudio!, play = audio.addAudioEvent.bind(audio)
    audio.addAudioEvent = event => {
      if (event && event.getEventName() !== '' && event.getEventName() !== 'NoSound') {
        audio.getInfoForAudioEvent(event)
        const type = event.getAudioEventInfo()?.m_type ?? 0, name = event.getEventName(), thing = event.m_objectID ? G.TheGameLogic!.findObjectByID(event.m_objectID) : null
        const who = type & SoundType.ST_GLOBAL && type & SoundType.ST_EVERYONE ? FOR.ALL : type & SoundType.ST_PLAYER ? FOR.ONE : type & SoundType.ST_ALLIES ? FOR.SIDE : thing ? FOR.THING : FOR.PLACE
        const at = event.m_positionOfAudio
        heardSound(this.nameOf(name), at && (at.x || at.y) ? at.clone() : null, thing, who, this.numberOf[event.getPlayerIndex()] ?? NOBODY)
      }
      return play(event)
    }
    const heardSound = (number: number, at: Coord3D | null, thing: Thing | null, who: number, player: number): void => {
      if (at || thing || who !== FOR.PLACE) this.heard.push({ kind: KIND.SOUND, number, at, thing, for: who, player })
    }
  }

  /** Of the things that orders have named so many were not there: many, when a recording was made with other rules and has parted from this game. */
  named = 0
  missing = 0
  /** Where each of them looks: at what he has last chosen or ordered. A recording does not say more. */
  private watch(): void {
    const logic = G.TheGameLogic!, dispatch = logic.logicMessageDispatcher.bind(logic), T = GameMessage_Type, A = GameMessageArgumentDataType
    logic.logicMessageDispatcher = (msg: GameMessage, data: unknown) => {
      const view = this.views[this.numberOf[msg.getPlayerIndex()] ?? NOBODY]
      if (view && msg.getType() !== T.MSG_LOGIC_CRC) {
        const places: { x: number; y: number }[] = []
        for (let i = 0; i < msg.getArgumentCount(); i++) {
          const kind = msg.getArgumentDataType(i), argument = msg.getArgument(i)!
          if (kind === A.ARGUMENTDATATYPE_LOCATION) places.push(argument.location.clone())
          else if (kind === A.ARGUMENTDATATYPE_OBJECTID) {
            const place = G.TheGameLogic!.findObjectByID(argument.objectID)?.getPosition()
            this.named++
            if (place) places.push(place)
            else this.missing++
          }
        }
        if (places.length) Object.assign(view, { x: places.reduce((sum, { x }) => sum + x, 0) / places.length, y: places.reduce((sum, { y }) => sum + y, 0) / places.length })
      }
      dispatch(msg, data)
    }
  }
  /** Whom nobody plays looks at one of his that is near an enemy, and at another one each five seconds. */
  look(player: number, random: () => number): void {
    const { world } = this, own: number[] = [], near: number[] = []
    for (let i = 0; i < world.count; i++) {
      if (world.owner[i] !== player || world.marks[i]! & (M.INSIDE | M.SHOT)) continue
      own.push(i)
      for (let at = world.cellsFrom[i]!; at < world.cellsFrom[i + 1]!; at++) if (this.fight.has(world.cells[at]!)) {
        near.push(i)
        break
      }
    }
    const list = near.length ? near : own, i = list[Math.floor(random() * list.length)]
    if (i !== undefined) Object.assign(this.views[player]!, { x: world.x[i]!, y: world.y[i]! })
  }
  /** Cells in which something has gone off lately. */
  readonly fight = new Set<number>()
}

function firstOf(player: Player): Thing | null {
  let found: Thing | null = null
  player.iterateObjects((thing: Thing | null) => { found ??= thing }, null)
  return found
}
const placeOf = (thing: Thing | null): { x: number; y: number } => ({ x: thing?.getPosition()?.x ?? 0, y: thing?.getPosition()?.y ?? 0 })

/** What the camera shows of the ground from as high as it goes, as a rectangle around the place it looks at. The screen is 16 by 10. */
export function viewSize(): { across: number; up: number } {
  const { m_maxCameraHeight: high, m_cameraPitch } = G.TheWritableGlobalData!, pitch = m_cameraPitch * Math.PI / 180, half = 25 * Math.PI / 180, halfUp = Math.atan(Math.tan(half) * 10 / 16)
  return { across: high / Math.sin(pitch - halfUp / 2) * Math.tan(half), up: (high / Math.tan(pitch - halfUp) - high / Math.tan(pitch + halfUp)) / 2 }
}
