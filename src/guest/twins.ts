// What a guest's page has in the place of the program in Rust. src/rust/logic.ts calls it by the same names and reads the same words (rust/engine/src/twins.rs), but they are made out of the letters of the host (src/seen): so the
// windows, the pointer and the picture stand over them as in any game, and no rule of the game runs here. docs/seen-only.md

import {
  ActiveBodyModuleData, CONSTRUCTION_COMPLETE, Coord3D, DisabledType, G, KindOfType, Locomotor_LocoFlag, Matrix3D, ModelConditionFlagType, type Object as Thing, ObjectStatusTypes, PhysicsTurningType, type Player, ProductionType, Relationship, type ThingTemplate,
} from '../engine/all.ts'
import { fogWord } from '../rust/fog.ts'
import type { Exports } from '../rust/logic.ts'
import type { Program } from '../rust/program.ts'
import { levelGround } from '../rust/twins.ts'
import { FACT, KIND, NAMED, NOTE, textOf } from '../seen/kinds.ts'
import { type Heard, keyOf } from '../seen/letter.ts'
import { ahead, DRIFT, F, PLACE, TURN } from '../seen/row.ts'
import type { Shown } from '../seen/guest.ts'
import { M, NOBODY } from '../seen/world.ts'
import type { Letters } from './letters.ts'
import { Lists } from './lists.ts'
import { Out } from './out.ts'

/** `has` in twins.rs */
const NEW = 1, AT = 2, SPEED = 4, HEALTH = 8, STATUS = 16, CONDITION = 32, TEAM = 64, LEVEL = 128, BUILT = 256, DISABLED = 512, PRODUCTION = 1024, UPGRADES = 2048, DEEDS = 4096, INSIDE = 8192, POWERS = 1 << 20, BONUS = 1 << 21,
  DISGUISE = 1 << 22, WEAPONS = 1 << 23, COMMANDS = 1 << 24, PARKING = 1 << 25
/** `Says` there */
const SAY = {
  SHOT: 1, BURST: 2, HIT: 3, EFFECT: 5, SOUND: 6, MESSAGE: 7, EVA: 8, FLOATING: 10, LASER: 11, PARTICLES: 12, LOOP: 13, ANIMATION: 14, FLASH: 15, SCRIPT: 16, UPLINK: 17, RADAR: 18, STREAM: 19, GRID: 21, ANIMATION_AT: 22, MISC_SOUND: 23, HEALED: 24, DETECTED: 25, PING: 26,
  ICON: 27, SUB_OBJECTS: 28, SMOKE: 30, SMOKE_ENDS: 31, SCORCH: 32, TINT: 33, OFFSET: 34, DESELECTED: 35, DEBRIS: 36, FADE: 37, DONE: 40, HIDDEN: 50, ONCE: 51, DECAL: 60, DECAL_ENDS: 61, DECAL_MOVES: 62, SELECTED: 63, STRAFED: 64, PARTICLES_AT: 65, WAVE: 66,
} as const
/** Places in NOTE.STATE, NOTE.SEEMS and NOTE.DISGUISE */
const STATE = { STATUS: 0, DISABLED: 4, UPGRADES: 8, DEEDS: 12, BONUS: 13, WEAPON_SET: 14, MOST: 15, MAKER: 16, BUILDER: 17, COMMANDS: 18 } as const
const SEEMS = { STATUS: 0, DISABLED: 4, BONUS: 8, TURRET: 9, PITCH: 10 } as const
/** The notes of a thing that its twin is told. */
const OF_THINGS = [NOTE.STATE, NOTE.PRODUCTION, NOTE.POWERS, NOTE.WEAPONS, NOTE.SEEMS, NOTE.DISGUISE, NOTE.PARKING]
/** Steps of a turn in which the barrel of a gun goes up */
const PITCHES = 64

const SPEEDS = 32, CLIMBS = 8, TURNS = 2 * Math.PI
/** The bar over somebody else's has so many steps (src/seen/row.ts). */
const BAR = 32, WHOLE = 255
/** What was shown wrong is put right over some frames: so much of it is left behind each. What is farther off than LEAP is put there. */
const LEFT = 0.66, LEAP = 50, SMALL = 0.05
/** For so many frames something waits that is said of somebody who is not here yet. */
const WAITS = 30
/** For so many frames somebody is seen yet who has gone into the dark. */
const LEAVES = 60
/** As much of a turn as is made in a frame of what is still missing. */
const TURNED = 0.55

/** Of a thing that is shown: what its twin has been told. */
export interface Puppet {
  readonly id: number
  readonly name: number
  readonly look: number
  owner: number
  shown: Shown | null
  /** Units of the map, and how far off the truth it is shown. */
  x: number; y: number; z: number
  offX: number; offY: number; offZ: number
  angle: number
  /** How fast it went each way a frame ago, and where it looked then. `goes`: that is another now. */
  went: [x: number, y: number, angle: number]
  goes: boolean
  /** Of both turrets where they look and how far up */
  guns: number[]
  /** It had the same place in the map's own file, and stands there already. */
  isSet: boolean
  isMoving: boolean
  /** Of each kind the list that it was told, or null. */
  notes: (Int32Array | null)[]
  inside: number
}

const S = ObjectStatusTypes
/** Of a mask with so many bits those that each of its words has. */
const wordsFor = (count: number): number[] => [0, 1, 2, 3].map(word => (count >= 32 * (word + 1) ? -1 : count <= 32 * word ? 0 : (1 << (count - 32 * word)) - 1))
const NOBODYS = 0x40000000
const CONDITIONS = wordsFor(ModelConditionFlagType.MODELCONDITION_COUNT), STATUSES = wordsFor(S.OBJECT_STATUS_COUNT), DISABLEDS = wordsFor(DisabledType.DISABLED_COUNT)
const settled = (off: number): number => (Math.abs(off) < SMALL ? 0 : off * LEFT)
const short = (angle: number): number => angle - TURNS * Math.round(angle / TURNS)
const isSame = (a: Int32Array | null, b: Int32Array | null): boolean => a === b || (a !== null && b !== null && a.length === b.length && a.every((word, i) => word === b[i]))

export class LetterTwins {
  /** Of the match that runs. */
  letters!: Letters
  private readonly out = new Out()
  lists: Lists | null = null
  /** The places of the templates in the list that RustLogic has. */
  private readonly placeOf = new Map<number, number>()
  private readonly byName = new Map<number, Puppet>()
  private readonly byId = new Map<number, Puppet>()
  private early: { event: Heard; until: number }[] = []
  private series = -1
  private nextId = 0
  /** What the map has brought by itself, by what it is and where it stands. */
  private readonly fromMap = new Map<string, Thing>()
  private beganAt = 0
  /** Of each kind of thing the most health that it has by its description. */
  private readonly most = new Map<number, number>()
  readonly program: Program
  /** A superweapon stands: the player whose it is, and the number of its template. */
  onSuperweapon: (owner: number, look: number) => void = () => {}

  constructor() {
    const { out } = this, nothing = (): number => 0, noWords = (): void => out.clear()
    const exports: Exports & { _initialize(): void } = {
      _initialize() {}, play_sit() {},
      // Nobody reads what logic.ts puts there.
      room: size => (out.holds(size), 0),
      play_reads: () => 1, play_begin: () => this.begin(), play_frame: () => this.frame(), play_rows: nothing, play_words: () => out.length,
      play_anew: () => 0xffffffff, play_counter: nothing, play_flag: nothing, play_sum: nothing, play_look: noWords, play_random: noWords, play_sums: noWords, play_squads: noWords,
      // Nothing is saved here, and nobody can part from the others.
      play_save: nothing, play_history: nothing, play_state: nothing, play_bytes: nothing, play_differs: noWords, play_take: nothing, play_parted: nothing, play_spoil: nothing,
    }
    this.program = { end() {}, get memory() { return { buffer: out.buffer } as WebAssembly.Memory }, exports: exports as unknown as WebAssembly.Exports }
  }

  /** Of nobody, and of whoever is not here: 0 */
  private idOf(name: number): number { return this.byName.get(name)?.id ?? 0 }
  nameOf(id: number): number { return this.byId.get(id)?.name ?? -1 }
  get count(): number { return this.byName.size }

  /** Buildings that came with this frame, and nobody has seen how they were begun. */
  private finished: Puppet[] = []
  /** Behind each frame, when the twins stand there: the ground beneath them is flat, as a dozer has made it. */
  ground(): void {
    for (const { id } of this.finished.splice(0)) {
      const thing = G.TheGameLogic!.findObjectByID(id)
      if (thing?.isKindOf(KindOfType.KINDOF_STRUCTURE) && thing.getControllingPlayer()?.isPlayableSide()) levelGround(thing)
    }
  }
  /** The same: what wheels, treads and springs make of the way they go, and where their guns look. */
  parts(): void {
    for (const puppet of this.byId.values()) {
      if (puppet.goes) this.drive(puppet)
      const { row } = puppet.shown!, seems = puppet.notes[NOTE.SEEMS] ?? null, steps = [row[F.TURRET]!, row[F.PITCH]!, this.words(seems, SEEMS.TURRET), this.words(seems, SEEMS.PITCH)]
      if (steps.every((step, n) => step === 0 && puppet.guns[n] === 0)) continue
      const guns = G.TheGameLogic!.findObjectByID(puppet.id)?.getAI()?.m_turretAI
      for (let n = 0; n < 4; n++) {
        const wanted = steps[n]! * TURNS / (n & 1 ? PITCHES : TURN), left = short(wanted - puppet.guns[n]!)
        puppet.guns[n] = Math.abs(left) < 0.01 ? wanted : puppet.guns[n]! + left * TURNED
        const gun = guns?.[n >> 1]
        if (gun) gun[n & 1 ? 'm_pitch' : 'm_angle'] = short(puppet.guns[n]!)
      }
    }
  }

  private drive(puppet: Puppet): void {
    const thing = G.TheGameLogic!.findObjectByID(puppet.id), physics = thing?.getPhysics(), { row } = puppet.shown!, way = row[F.ANGLE]! * TURNS / TURN + row[F.DRIFT]! * TURNS / DRIFT, speed = row[F.SPEED]! / SPEEDS
    const [x, y, angle] = [Math.cos(way) * speed, Math.sin(way) * speed, puppet.angle], [oldX, oldY, oldAngle] = puppet.went, turned = short(angle - oldAngle)
    puppet.went = [x, y, angle]
    // Once more when it has stopped: then it swings back.
    puppet.goes = puppet.isMoving || x !== oldX || y !== oldY || turned !== 0
    if (!physics) return
    physics.m_turning = Math.abs(turned) < 0.005 ? PhysicsTurningType.TURN_NONE : turned > 0 ? PhysicsTurningType.TURN_POSITIVE : PhysicsTurningType.TURN_NEGATIVE
    physics.m_motiveForceExpires = speed > 0 ? 0xffffffff : 0
    physics.m_prevAccel.set_Real_Real_Real(x - oldX, y - oldY, 0)
    thing!.getAIUpdateInterface()?.getCurLocomotor()?.setFlag(Locomotor_LocoFlag.MOVING_BACKWARDS, speed > 0 && Math.cos(row[F.DRIFT]! * TURNS / DRIFT) < -0.7)
  }

  /** `Twins::names`. This engine has started the map, and what stands on it goes when the first letter does not know it. */
  private begin(): void {
    const { out } = this, lists = this.lists ??= new Lists(), logic = G.TheGameLogic!
    out.clear()
    out.int(lists.things.size)
    let place = 0
    for (const [id, template] of lists.things) {
      this.placeOf.set(id, place++)
      out.int(id)
      out.text(template.getName())
    }
    out.int(lists.weapons.length)
    for (const weapon of lists.weapons) out.text(weapon.getName())
    // The numbers of upgrades, sciences and powers are for orders to Rust, and here orders go by names.
    out.int(lists.upgrades.length)
    for (const upgrade of lists.upgrades) {
      out.int(0)
      out.text(upgrade.getUpgradeName())
    }
    out.int(0)
    out.int(0)

    this.byName.clear()
    this.byId.clear()
    this.leaving = []
    this.early = []
    this.beganAt = logic.getFrame()
    this.series = this.letters.series
    this.nextId = logic.m_objVector.length
    this.fromMap.clear()
    for (let it = logic.getFirstObject(); it; it = it.getNextObject()) {
      const at = it.getPosition()!
      this.fromMap.set(this.keyAt(it.getTemplate()!.getTemplateID(), at.x, at.y), it)
    }
  }
  private keyAt(look: number, x: number, y: number): string { return `${look} ${Math.round(x)} ${Math.round(y)}` }

  private frame(): void {
    const { out, letters } = this, logic = G.TheGameLogic!, guest = letters.guest!, now = letters.next()
    out.clear()
    // It goes on, and stands so many frames behind the one in which it began here: the clocks of weapons and powers are those of the host.
    out.all([0, now - this.beganAt, 0, 0, 0])
    if (this.series !== letters.series) {
      // Names begin anew. What is still there gets its twin back by what it is and where.
      this.series = letters.series
      this.fromMap.clear()
      for (const { id, look, x, y } of this.byName.values()) {
        const it = logic.findObjectByID(id)
        if (it) this.fromMap.set(this.keyAt(look, x, y), it)
      }
    }

    const gone = out.later(), ended = letters.takeEnded()
    let count = 0
    for (const [name, puppet] of this.byName) {
      const shown = guest.shown.get(name)
      if (shown && !ended.has(name) && puppet.look === shown.row[F.LOOK]) continue
      this.byName.delete(name)
      this.byId.delete(puppet.id)
      if (!shown && this.hasLeft(puppet)) {
        this.leaving.push({ puppet, until: now + LEAVES })
        continue
      }
      out.int(puppet.id)
      count++
    }
    for (const { puppet } of this.leaving.filter(({ until }) => until <= now)) {
      out.int(puppet.id)
      count++
    }
    this.leaving = this.leaving.filter(({ until }) => until > now)
    gone(count)

    const things = out.later(), local = G.ThePlayerList!.getLocalPlayer()!
    count = 0
    const riders: Puppet[] = []
    for (const shown of guest.shown.values()) {
      const before = this.byName.get(shown.name), puppet = before ?? this.meet(shown)
      if (this.tell(puppet, shown, now, !before, local)) count++
      const inside = shown.row[F.HOLDER]!
      if (inside !== puppet.inside) riders.push(puppet)
    }
    for (const { puppet } of this.leaving) if (puppet.isMoving) {
      const at = out.length
      out.int(puppet.id)
      const bits = out.later(), mask = this.place(puppet, puppet.shown!, now, false)
      bits(mask)
      if (mask === 0) out.length = at
      else count++
    }
    for (const puppet of riders) {
      const holder = this.byName.get(puppet.shown!.row[F.HOLDER]! - 1)
      if (!holder && puppet.shown!.row[F.HOLDER]! !== 0) continue // He comes with a later letter.
      puppet.inside = puppet.shown!.row[F.HOLDER]!
      out.int(puppet.id)
      out.int(INSIDE)
      out.int(holder?.id ?? 0)
      count++
    }
    things(count)
    this.fromMap.clear()

    this.players()
    const events = out.later()
    count = 0
    const heard = [...this.early.splice(0), ...letters.takeEvents().map(event => ({ event, until: now + WAITS }))]
    for (const { event, until } of heard) {
      // What must not get lost may come before those of whom it is.
      if (event.serial >= 0 && until > now && event.things.some(name => name >= 0 && !this.byName.has(name))) {
        this.early.push({ event, until })
        continue
      }
      const at = out.length, size = out.later()
      if (this.say(event)) {
        size(out.length - at - 1)
        count++
      } else out.length = at
    }
    events(count)
    this.fog()
  }

  /** Who goes into the dark is seen for a moment yet, on the way that he had, as in the original. Whoever ends where somebody looks is gone: he is dead, or sits in something. */
  private leaving: { puppet: Puppet; until: number }[] = []
  private hasLeft({ x, y, shown }: Puppet): boolean {
    const { m_cellSize: size, m_cellCountX: wide } = G.ThePartitionManager!, cell = Math.floor(y / size) * wide + Math.floor(x / size)
    return !(shown!.row[F.MARKS]! & (M.DEAD | M.SHOT | M.BUILDING)) && this.letters.guest!.cells[cell] !== 2
  }

  private meet(shown: Shown): Puppet {
    const { row, name } = shown, x = row[F.X]! / PLACE, y = row[F.Y]! / PLACE, look = row[F.LOOK]!
    let known: Thing | undefined
    if (this.fromMap.size > 0) for (let dx = -1; dx <= 1 && !known; dx++) for (let dy = -1; dy <= 1 && !known; dy++) {
      const key = this.keyAt(look, x + dx, y + dy)
      known = this.fromMap.get(key)
      if (known) this.fromMap.delete(key)
    }
    const at = known?.getPosition()
    const puppet: Puppet = {
      id: known?.getID() ?? this.nextId++, name, look, owner: -1, shown: null, x: at?.x ?? x, y: at?.y ?? y, z: at?.z ?? 0, offX: 0, offY: 0, offZ: 0, angle: row[F.ANGLE]! * TURNS / TURN, went: [0, 0, row[F.ANGLE]! * TURNS / TURN], goes: false, guns: [0, 0, 0, 0],
      isSet: at !== undefined && at !== null && (row[F.MARKS]! & M.BUILDING) !== 0, isMoving: false, notes: [], inside: 0,
    }
    this.byName.set(name, puppet)
    this.byId.set(puppet.id, puppet)
    if (row[F.MARKS]! & M.BUILDING && !puppet.isSet && row[F.BUILT]! > 100) this.finished.push(puppet)
    return puppet
  }

  private playerOf(owner: number): Player {
    const players = G.ThePlayerList!
    return (owner === NOBODY || owner >= players.getPlayerCount() ? null : players.getNthPlayer(owner)) ?? players.getNeutralPlayer()!
  }
  private team(owner: number): void {
    const team = this.playerOf(owner).getDefaultTeam()!
    this.out.int(team.getID())
    this.out.int(team.getPrototype()!.getID())
  }

  /** False: there is nothing new about it. */
  private tell(puppet: Puppet, shown: Shown, now: number, isNew: boolean, local: Player): boolean {
    const { out } = this, { row } = shown, was = puppet.shown, isTold = was !== null && was.letter === shown.letter, from = out.length
    let isNoted = false
    for (const kind of OF_THINGS) {
      const words = this.letters.guest!.notes.get(keyOf({ kind, about: puppet.name, isOfThing: true }))?.words ?? null
      if ((puppet.notes[kind] ?? null) !== words) isNoted = true
    }
    if (isTold && !puppet.isMoving && !isNoted) return false
    const before = was?.row ?? null, owner = row[F.OWNER]!, isOwn = this.isOnHisSide(owner, local)
    let mask = 0
    out.int(puppet.id)
    const bits = out.later()
    if (isNew) {
      mask |= NEW
      out.int(this.placeOf.get(row[F.LOOK]!) ?? 0)
      this.team(owner)
      out.int(0)
    }
    if (!puppet.isSet) mask |= this.place(puppet, shown, now, isNew)
    if (!isTold || isNoted || isNew) {
      const state = this.note(puppet, NOTE.STATE), seems = this.note(puppet, NOTE.SEEMS), known = state ?? puppet.notes[NOTE.STATE] ?? null
      if (isNew || row[F.HEALTH] !== before![F.HEALTH] || row[F.LEVEL] !== before![F.LEVEL] || state) {
        mask |= HEALTH
        const most = this.words(known, STATE.MOST) || this.mostOf(row[F.LOOK]!)
        out.real(row[F.HEALTH]! / (isOwn ? WHOLE : BAR) * most)
        out.real(most)
      }
      if (isNew || state || seems || row[F.MARKS] !== before![F.MARKS] || row[F.BUILT] !== before![F.BUILT] || row[F.HIGH] !== before![F.HIGH]) {
        mask |= STATUS
        const status = this.statusOf(row, known, seems ?? puppet.notes[NOTE.SEEMS] ?? null)
        for (let n = 0; n < 4; n++) out.int(~status[n]! & STATUSES[n]!)
        for (let n = 0; n < 4; n++) out.int(status[n]! & STATUSES[n]!)
      }
      if (isNew || [0, 1, 2, 3].some(n => row[F.C0 + n] !== before![F.C0 + n])) {
        mask |= CONDITION
        for (let n = 0; n < 4; n++) out.int((isNew ? ~row[F.C0 + n]! : before![F.C0 + n]! & ~row[F.C0 + n]!) & CONDITIONS[n]!)
        for (let n = 0; n < 4; n++) out.int((isNew ? row[F.C0 + n]! : row[F.C0 + n]! & ~before![F.C0 + n]!) & CONDITIONS[n]!)
      }
      if (!isNew && owner !== puppet.owner) {
        mask |= TEAM
        this.team(owner)
      }
      if (isNew || row[F.LEVEL] !== before![F.LEVEL]) {
        mask |= LEVEL
        out.int(row[F.LEVEL]!)
      }
      if (isNew || state || row[F.BUILT] !== before![F.BUILT]) {
        mask |= BUILT
        out.real(row[F.BUILT]! > 100 ? CONSTRUCTION_COMPLETE : row[F.BUILT]!)
        out.int(this.idOf(this.words(known, STATE.BUILDER) - 1))
      }
      if (state || seems || isNew || ((row[F.MARKS]! ^ before![F.MARKS]!) & M.OFF)) {
        const words = known ?? seems ?? puppet.notes[NOTE.SEEMS] ?? null // Both have it at the same place.
        mask |= DISABLED
        if (words) for (let n = 0; n < 4; n++) out.int(words[STATE.DISABLED + n]! & DISABLEDS[n]!)
        else out.all([row[F.MARKS]! & M.OFF ? 1 : 0, 0, 0, 0])
      }
      const queue = this.note(puppet, NOTE.PRODUCTION)
      if (queue) {
        mask |= PRODUCTION
        this.queue(queue)
      }
      if (state) {
        mask |= UPGRADES | DEEDS
        out.all(state.subarray(STATE.UPGRADES, STATE.UPGRADES + 4))
        out.int(state[STATE.DEEDS]!)
      }
      const powers = this.note(puppet, NOTE.POWERS)
      if (powers) {
        mask |= POWERS
        out.int(Math.floor(powers.length / 6))
        out.all(powers.subarray(0, 6 * Math.floor(powers.length / 6)))
      }
      if (state || (seems && !known)) {
        mask |= BONUS
        out.int(state ? state[STATE.BONUS]! : seems![SEEMS.BONUS]!)
        out.int(state ? state[STATE.WEAPON_SET]! : 0)
      }
      const disguise = this.note(puppet, NOTE.DISGUISE)
      if (disguise) {
        mask |= DISGUISE
        out.int(disguise.length === 0 ? -1 : this.placeOf.get(disguise[0]!) ?? -1)
        out.int(disguise.length === 0 ? -1 : disguise[1]!)
      }
      const weapons = this.note(puppet, NOTE.WEAPONS)
      if (weapons?.length === 16) {
        mask |= WEAPONS
        out.all(weapons)
      }
      if (state) {
        mask |= COMMANDS
        out.text(state.length > STATE.COMMANDS ? this.letters.guest!.text(state[STATE.COMMANDS]!) : '')
      }
      const places = this.note(puppet, NOTE.PARKING)
      if (places) {
        const many = places.length / 2
        mask |= PARKING
        out.int(many)
        for (let n = 0; n < many; n++) out.int(places[n] ? -1 : this.idOf(places[many + n]! - 1))
      }
      for (const kind of OF_THINGS) puppet.notes[kind] = this.letters.guest!.notes.get(keyOf({ kind, about: puppet.name, isOfThing: true }))?.words ?? null
      puppet.owner = owner
    }
    puppet.shown = shown
    if (mask === 0) {
      out.length = from
      return false
    }
    bits(mask)
    return true
  }

  /** The list as it is now, or null when it has been told. What is no longer there comes as an empty one. */
  private note(puppet: Puppet, kind: number): Int32Array | null {
    const words = this.letters.guest!.notes.get(keyOf({ kind, about: puppet.name, isOfThing: true }))?.words ?? null, before = puppet.notes[kind] ?? null
    if (isSame(words, before)) return null
    return words ?? (kind === NOTE.STATE ? null : new Int32Array(0))
  }
  private words(list: Int32Array | null, at: number): number { return list?.[at] ?? 0 }

  private isOnHisSide(owner: number, local: Player): boolean {
    const player = this.playerOf(owner)
    return player === local || local.isPlayerObserver() || (owner !== NOBODY && player.getRelationship(local.getDefaultTeam()) === Relationship.ALLIES)
  }

  private mostOf(look: number): number {
    let most = this.most.get(look)
    if (most !== undefined) return most
    const info = this.lists!.things.get(look)?.getBehaviorModuleInfo()
    most = 0
    for (let i = 0; i < (info?.getCount() ?? 0); i++) {
      const data = info!.getNthData(i)
      if (data instanceof ActiveBodyModuleData) most = data.m_maxHealth
    }
    this.most.set(look, most)
    return most
  }

  /** All of it for what is his own. Of somebody else what can be seen, and of what hides its marks say it. */
  private statusOf(row: Int32Array, state: Int32Array | null, seems: Int32Array | null): number[] {
    if (state) return [...state.subarray(STATE.STATUS, STATE.STATUS + 4)]
    const status = seems ? [...seems.subarray(SEEMS.STATUS, SEEMS.STATUS + 4)] : [0, 0, 0, 0], marks = row[F.MARKS]!
    const set = (bit: number): void => { status[bit >> 5]! |= 1 << (bit & 31) }
    if (row[F.BUILT]! <= 100) set(S.OBJECT_STATUS_UNDER_CONSTRUCTION)
    if (marks & (M.HIDDEN | M.FOUND)) set(S.OBJECT_STATUS_STEALTHED)
    if (marks & M.FOUND) set(S.OBJECT_STATUS_DETECTED)
    return status
  }

  private readonly matrix = new Matrix3D()
  /** Where it is in this frame: on from what was told last, and what was shown wrong is put right little by little. */
  private place(puppet: Puppet, shown: Shown, now: number, isNew: boolean): number {
    const { out } = this, { row } = shown, was = puppet.shown, terrain = G.TheTerrainLogic!
    const x = ahead(row, now - shown.frame, 0) / PLACE, y = ahead(row, now - shown.frame, 1) / PLACE, high = ahead(row, now - shown.frame, 2)
    if (!isNew && was !== null && was !== shown) {
      // Where he would be seen now if nothing had come.
      const after = now - was.frame
      puppet.offX += ahead(was.row, after, 0) / PLACE - x
      puppet.offY += ahead(was.row, after, 1) / PLACE - y
      puppet.offZ += ahead(was.row, after, 2) - high
      if (Math.abs(puppet.offX) + Math.abs(puppet.offY) > LEAP || Math.abs(puppet.offZ) > LEAP) puppet.offX = puppet.offY = puppet.offZ = 0
    }
    puppet.offX = settled(puppet.offX)
    puppet.offY = settled(puppet.offY)
    puppet.offZ = settled(puppet.offZ)
    const toX = x + puppet.offX, toY = y + puppet.offY, angle = row[F.ANGLE]! * TURNS / TURN, left = isNew ? 0 : short(angle - puppet.angle), isTurned = Math.abs(left) < 0.01
    const isShot = (row[F.MARKS]! & M.SHOT) !== 0
    puppet.angle = isTurned || isNew || isShot ? angle : puppet.angle + left * TURNED
    const toZ = terrain.getGroundHeight(toX, toY) + Math.max(0, high + puppet.offZ)
    const isMoved = isNew || toX !== puppet.x || toY !== puppet.y || toZ !== puppet.z || !isTurned || (was !== null && was.row[F.ANGLE] !== row[F.ANGLE])
    puppet.x = toX
    puppet.y = toY
    puppet.z = toZ
    puppet.isMoving = row[F.SPEED] !== 0 || row[F.CLIMB] !== 0 || puppet.offX !== 0 || puppet.offY !== 0 || puppet.offZ !== 0 || !isTurned
    puppet.goes ||= puppet.isMoving
    if (!isMoved) return 0

    const way = angle + row[F.DRIFT]! * TURNS / DRIFT, speed = row[F.SPEED]! / SPEEDS, climb = row[F.CLIMB]! / CLIMBS, { matrix } = this
    matrix.Make_Identity()
    matrix.Row[3] = toX
    matrix.Row[7] = toY
    matrix.Row[11] = toZ
    if (isNew && !isShot && this.lists!.things.get(puppet.look)!.isKindOf(KindOfType.KINDOF_STICK_TO_TERRAIN_SLOPE)) {
      terrain.alignOnTerrain(puppet.angle, new Coord3D(toX, toY, toZ), true, matrix)
    } else {
      matrix.Rotate_Z(puppet.angle)
      if (isShot && (climb !== 0 || speed !== 0)) matrix.Rotate_Y(-Math.atan2(climb, speed))
    }
    for (let i = 0; i < 12; i++) out.real(matrix.Row[i]!)
    out.place(Math.cos(way) * speed, Math.sin(way) * speed, climb)
    return AT | SPEED
  }

  /** `production` in twins.rs. */
  private queue(words: Int32Array): void {
    const { out } = this, count = Math.floor(words.length / 8)
    out.int(count)
    for (let i = 0; i < 8 * count; i += 8) {
      out.int(words[i]!)
      out.int(words[i] === ProductionType.PRODUCTION_UNIT ? this.placeOf.get(words[i + 1]!) ?? 0 : words[i + 1]!)
      out.int(words[i + 2]!)
      out.real(words[i + 3]!)
      out.all(words.subarray(i + 4, i + 8))
    }
  }

  /** Of himself a player has money and power in each frame, the rest is own.ts's. Of the others he knows nothing. */
  private players(): void {
    const { out } = this, { facts } = this.letters.guest!, all = G.ThePlayerList!, count = all.getPlayerCount(), local = all.getLocalPlayer()!.getPlayerIndex()
    out.int(count)
    for (let index = 0; index < count; index++) {
      for (const at of [FACT.MONEY, FACT.PRODUCTION, FACT.CONSUMPTION]) out.int(index === local ? facts[at] ?? 0 : 0)
      out.int(0)
      out.int(0)
    }
  }

  /** As `readFog` reads it. In a letter a cell is 0 when he never saw it, 1 when he knows it, and 2 when he looks at it. */
  private fog(): void {
    const { out } = this, cells = this.letters.takeCells()
    out.int(G.TheTerrainLogic!.m_activeBoundary)
    out.int(cells.length / 2)
    for (let i = 0; i < cells.length; i += 2) out.int(fogWord(cells[i]!, cells[i + 1] === 2, cells[i + 1]! > 0))
  }

  private begins(kind: number): void {
    this.out.int(kind)
    this.out.int(0)
    this.out.int(0)
  }
  /** What can be seen or heard and is no thing. False: this page does not know it. */
  private say(event: Heard): boolean {
    const { out } = this, { kind, number, things, more, end } = event, text = NAMED.has(kind) ? this.letters.guest!.text(number) : '', terrain = G.TheTerrainLogic!
    const id = (at: number): number => (things[at] === undefined || things[at]! < 0 ? 0 : this.byName.get(things[at]!)?.id ?? 0), who = id(0)
    const at = (place: readonly [number, number, number]): void => out.place(place[0], place[1], terrain.getGroundHeight(place[0], place[1]) + place[2])
    const his = who ? this.byId.get(who)! : null
    const here = (): void => { if (his) out.place(his.x, his.y, his.z); else at([event.x, event.y, event.high]) }
    const there = (): void => { if (end) at(end); else here() }
    // A circle on the ground of somebody who is not seen is known by where it lies.
    const whose = (): number => id(1) || NOBODYS + Math.round(event.x) * 0x1000 + Math.round(event.y)
    const ints = (...from: number[]): void => { for (const n of from) out.int(more[n] ?? 0) }
    // Of somebody who is not here any more there is nothing to show.
    const needsHim = things.length > 0 && things[0]! >= 0 && !who
    if (needsHim || (NAMED.has(kind) && text === '' && kind !== KIND.LASER)) return false
    switch (kind) {
      case KIND.EFFECT: case KIND.SOUND:
        this.begins(kind === KIND.EFFECT ? SAY.EFFECT : SAY.SOUND)
        out.int(who)
        here()
        out.text(text)
        return true
      case KIND.SHOT:
        this.begins(SAY.SHOT)
        out.int(who)
        out.int(this.lists!.weaponOf.get(text) ?? 0)
        ints(0, 1)
        out.int(id(1))
        there()
        return true
      case KIND.BURST:
        this.begins(SAY.BURST)
        out.int(id(1))
        out.int(this.lists!.weaponOf.get(text) ?? 0)
        here()
        return true
      case KIND.HIT:
        this.begins(SAY.HIT)
        out.int(who)
        out.int(id(1))
        out.int(number)
        out.real(1)
        return true
      case KIND.MESSAGE:
        this.begins(SAY.MESSAGE)
        out.text(text)
        return true
      case KIND.FLOATING:
        this.begins(SAY.FLOATING)
        ints(0, 1)
        here()
        out.text(text)
        return true
      case KIND.MISC_SOUND:
        this.begins(SAY.MISC_SOUND)
        out.int(who)
        out.text(text)
        return true
      case KIND.ICON:
        this.begins(SAY.ICON)
        here()
        out.real((more[0] ?? 0) / 64)
        out.real((more[1] ?? 0) / 64)
        out.text(text)
        return true
      case KIND.DECAL:
        this.begins(SAY.DECAL)
        out.int(whose())
        ints(0, 1)
        here()
        out.real(more[2] ?? 0)
        out.real((more[3] ?? 0) / 1024)
        out.real((more[4] ?? 0) / 1024)
        ints(5, 6, 7, 8)
        out.text(text)
        return true
      case KIND.GRID:
        this.begins(SAY.GRID)
        out.int(who)
        ints(0)
        out.real(more[1] ?? 0)
        out.real(more[2] ?? 0)
        ints(3)
        return true
      case KIND.PARTICLES_AT:
        this.begins(SAY.PARTICLES_AT)
        for (let n = 0; n < 12; n++) out.real(n % 4 === 3 ? [event.x, event.y, terrain.getGroundHeight(event.x, event.y) + event.high][n >> 2]! : (more[n - (n >> 2)] ?? 0) / 1024)
        out.text(text)
        return true
      case KIND.SUB_OBJECTS: {
        // How many are shown, and then the names, those that are hidden too.
        const names: string[] = [], shown = more[0] ?? 0
        for (let at = 1; at < more.length; at += 1 + Math.ceil(more[at]! / 4)) names.push(textOf(more, at))
        this.begins(SAY.SUB_OBJECTS)
        out.int(who)
        for (const list of [names.slice(0, shown), names.slice(shown)]) {
          out.int(list.length)
          for (const name of list) out.text(name)
        }
        return true
      }
      case KIND.DEBRIS:
        this.begins(SAY.DEBRIS)
        out.int(who)
        ints(0, 1)
        for (let at = 2; at < more.length; at += 1 + Math.ceil(more[at]! / 4)) out.text(textOf(more, at))
        return true
      case KIND.FADE:
        this.begins(SAY.FADE)
        out.int(who)
        ints(0, 1)
        return true
      case KIND.SCRIPT:
        this.begins(SAY.SCRIPT)
        out.int(number)
        ints(0, 1)
        for (let n = 0; n < 3; n++) out.int(0)
        ints(2)
        return true
      case KIND.WAVE: case KIND.ANIMATION_AT:
        this.begins(kind === KIND.WAVE ? SAY.WAVE : SAY.ANIMATION_AT)
        out.int(who)
        ints(0)
        return true
      case KIND.EVA:
        this.begins(SAY.EVA)
        out.int(number)
        return true
      case KIND.LASER:
        this.begins(SAY.LASER)
        for (let n = 1; n < 4; n++) out.int(id(n))
        here()
        there()
        out.text(text)
        return true
      case KIND.STREAM:
        this.begins(SAY.STREAM)
        for (let n = 0; n < 4; n++) out.int(id(n))
        there()
        return true
      case KIND.PARTICLES:
        this.begins(SAY.PARTICLES)
        out.int(who)
        ints(0)
        out.place((more[1] ?? 0) / 64, (more[2] ?? 0) / 64, (more[3] ?? 0) / 64)
        out.text(text)
        return true
      case KIND.LOOP: case KIND.ONCE:
        this.begins(kind === KIND.LOOP ? SAY.LOOP : SAY.ONCE)
        out.int(who)
        if (kind === KIND.LOOP) ints(0)
        out.text(text)
        return true
      case KIND.ANIMATION:
        this.begins(SAY.ANIMATION)
        out.int(who)
        ints(0, 1)
        return true
      case KIND.FLASH:
        this.begins(SAY.FLASH)
        out.int(who)
        out.int(id(1))
        return true
      case KIND.UPLINK:
        this.begins(SAY.UPLINK)
        out.int(who)
        out.int(number)
        ints(0, 1)
        there()
        return true
      case KIND.SMOKE:
        this.begins(SAY.SMOKE)
        out.int(who)
        ints(0)
        out.place((more[1] ?? 0) / 64, (more[2] ?? 0) / 64, (more[3] ?? 0) / 64)
        out.text(text)
        return true
      case KIND.SMOKE_ENDS:
        this.begins(SAY.SMOKE_ENDS)
        out.int(who)
        ints(0, 1)
        return true
      case KIND.DECAL_ENDS:
        this.begins(SAY.DECAL_ENDS)
        out.int(whose())
        ints(0)
        return true
      case KIND.DECAL_MOVES:
        this.begins(SAY.DECAL_MOVES)
        out.int(id(1))
        ints(0)
        here()
        return true
      case KIND.STRAFED:
        this.begins(SAY.STRAFED)
        here()
        out.text(text)
        return true
      case KIND.SCORCH:
        this.begins(SAY.SCORCH)
        here()
        out.real(more[0] ?? 0)
        return true
      case KIND.TINT:
        this.begins(SAY.TINT)
        out.int(who)
        out.int(number)
        ints(0)
        return true
      case KIND.SELECTED: case KIND.DESELECTED: case KIND.HEALED:
        this.begins(kind === KIND.SELECTED ? SAY.SELECTED : kind === KIND.HEALED ? SAY.HEALED : SAY.DESELECTED)
        out.int(who)
        return true
      case KIND.OFFSET:
        this.begins(SAY.OFFSET)
        out.int(who)
        out.place((more[0] ?? 0) / 64, (more[1] ?? 0) / 64, (more[2] ?? 0) / 64)
        return true
      case KIND.HIDDEN:
        this.begins(SAY.HIDDEN)
        out.int(who)
        ints(0)
        return true
      case KIND.RADAR:
        this.begins(SAY.RADAR)
        out.int(number)
        out.int(id(1))
        here()
        return true
      case KIND.DONE:
        // A superweapon stands: whose, and which kind. Where it is nobody is told.
        if (things.length === 0) {
          this.onSuperweapon(more[0] ?? 0, more[1] ?? 0)
          return false
        }
        this.begins(SAY.DONE)
        out.int(number)
        out.int(who)
        out.int(id(1))
        ints(0)
        return true
      case KIND.DETECTED:
        this.begins(SAY.DETECTED)
        out.int(who)
        out.int(number)
        return true
      case KIND.PING:
        this.begins(SAY.PING)
        out.int(who)
        out.int(things.length - 1)
        for (let n = 1; n < things.length; n++) out.int(id(n))
        return true
      default: return false
    }
  }
}
