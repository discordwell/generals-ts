// What a guest's page has in the place of the program in Rust. src/rust/logic.ts calls it by the same names and reads the same words (rust/engine/src/twins.rs), but they are made out of the letters of the host (src/seen): so the
// windows, the pointer and the picture stand over them as in any game, and no rule of the game runs here. docs/seen-only.md

import {
  ActiveBodyModuleData, CONSTRUCTION_COMPLETE, Coord3D, DisabledType, G, KindOfType, Locomotor_LocoFlag, Matrix3D, ModelConditionFlagType, type Object as Thing, ObjectStatusTypes, PhysicsTurningType, type Player, ProductionType, Relationship, type ThingTemplate, TOLD,
} from '../engine/all.ts'
import { Eyes } from '../rust/eyes.ts'
import { fogWord } from '../rust/fog.ts'
import { scriptsOf } from '../rust/localscripts.ts'
import { type Counted, countedBy } from '../rust/scripts.ts'
import type { Exports } from '../rust/logic.ts'
import type { Program } from '../rust/program.ts'
import { AWAKE, fillPile, levelGround, wordsOfTeam } from '../rust/twins.ts'
import { wordsOfHead } from '../rust/words.ts'
import { FACT, NOTE } from '../seen/kinds.ts'
import { type Heard, keyOf } from '../seen/letter.ts'
import { ahead, DRIFT, F, PLACE, TURN } from '../seen/row.ts'
import type { Shown } from '../seen/guest.ts'
import { M, NOBODY } from '../seen/world.ts'
import { type Scene, sayHeard } from './heard.ts'
import { type Letters, WATCHER } from './letters.ts'
import { Lists } from './lists.ts'
import { Out } from './out.ts'

/** `has` in twins.rs */
const NEW = 1, AT = 2, SPEED = 4, HEALTH = 8, STATUS = 16, CONDITION = 32, TEAM = 64, LEVEL = 128, BUILT = 256, DISABLED = 512, PRODUCTION = 1024, UPGRADES = 2048, DEEDS = 4096, INSIDE = 8192, POWERS = 1 << 20, BONUS = 1 << 21,
  DISGUISE = 1 << 22, WEAPONS = 1 << 23, COMMANDS = 1 << 24, PARKING = 1 << 25, BOXES = 1 << 29, HOLE = 1 << 30, MORE = 1 << 31
/** Bits and places in NOTE.MORE: `more` in twins.rs */
const TASK = 1, SPAWNED = 2, SLAVER = 4, EXECUTED = 16, LANDS = 32, HUNTED = 64, WAY = 256, BOMB = 512, TIMER = 1024, FORMATION = 2048, STORY = 4096, AT_TASK = 1, AT_LANDS = 2, AT_HUNTED = 3, AT_EXECUTED = 4, AT_DIES = 5, AT_TIMER = 6, AT_FORMATION = 8, AT_WAY = 9
/** Behind the words of his way */
const OF_TASK = 10, OF_SLAVER = 11, OF_BOMBED = 12, OF_SPAWNED = 13
/** Places in NOTE.STATE, NOTE.SEEMS and NOTE.DISGUISE */
const STATE = { STATUS: 0, DISABLED: 4, UPGRADES: 8, DEEDS: 12, BONUS: 13, WEAPON_SET: 14, MOST: 15, MAKER: 16, BUILDER: 17, COMMANDS: 18 } as const
const SEEMS = { STATUS: 0, DISABLED: 4, BONUS: 8, TURRET: 9, PITCH: 10 } as const
/** The notes of a thing that its twin is told. */
const OF_THINGS = [NOTE.STATE, NOTE.PRODUCTION, NOTE.POWERS, NOTE.WEAPONS, NOTE.SEEMS, NOTE.DISGUISE, NOTE.PARKING, NOTE.BOXES, NOTE.HOLE, NOTE.MORE]
/** Those of them that name others. */
const OF_OTHERS = [NOTE.STATE, NOTE.PARKING, NOTE.HOLE, NOTE.MORE]
/** Steps of a turn in which the barrel of a gun goes up */
const PITCHES = 64

/** What part of its health a thing has: a host tells it in finer steps to those on its side, and to whoever watches. `reader`: for whom the letters are, a player's number or WATCHER. */
export const healthOf = (row: Int32Array, reader: number, isOnHisSide: boolean): number => row[F.HEALTH]! / (isOnHisSide || reader === WATCHER ? WHOLE : BAR)

/** F.LEVEL has the rank in these bits, and above them what is seen of what it has been through. What his own side alone may know of that stands in the marks. */
const RANK = 3
const storyIn = (row: Int32Array): number => (row[F.LEVEL]! >> 2) | (row[F.MARKS]! & M.TUNNEL ? TOLD.TUNNEL : 0) | (row[F.MARKS]! & M.ORDERED ? TOLD.ORDERED : 0)
const NO_MORE = new Int32Array(0)

const SPEEDS = 32, CLIMBS = 8, TURNS = 2 * Math.PI
/** The bar over somebody else's has so many steps (src/seen/row.ts). */
const BAR = 32, WHOLE = 255
/** What was shown wrong is put right over some frames: so much of it is left behind each. What is farther off than LEAP is put there. */
const LEFT = 0.66, LEAP = 50, SMALL = 0.05
/** For so many frames something waits that is said of somebody who is not here yet. */
const WAITS = 30
/** For so many frames somebody is seen yet who has gone into the dark. */
const LEAVES = 60
/** In the middle of a match so many new ones come in a frame: whoever has lost sees the whole map from one moment to the next, and the picture shall not stand still for it. */
const MADE = 60
/** So near to its old place somebody is the same one when all names are new. */
const BESIDE = 30
/** Whoever is far from all that the camera sees is brought to where he is in each sixteenth frame only. */
const SLEEPS = 16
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
  /** Near what the camera sees, or chosen. Who is not sleeps, and the client leaves him out. */
  isAwake: boolean
  /** Something was told of it while it slept. */
  isStale: boolean
  /** Of each kind the list that it was told, or null. */
  notes: (Int32Array | null)[]
  /** The name of whom it sits in, and 1 more. 0: nobody */
  inside: number
}

/** As PageOfScripts counts them. Here computers have none, so those behind them have other numbers than with the host. */
function scriptOf(side: number, number: number): number {
  const sides = G.TheSidesList!, countOf = (side: number): number => (side < sides.getNumSides() ? scriptsOf(sides.getSideInfo(side)!.getScriptList()).length : 0)
  if (number >= countOf(side)) return -1
  for (let before = 0; before < side; before++) number += countOf(before)
  return number
}

const S = ObjectStatusTypes
/** Of a mask with so many bits those that each of its words has. */
const wordsFor = (count: number): number[] => [0, 1, 2, 3].map(word => (count >= 32 * (word + 1) ? -1 : count <= 32 * word ? 0 : (1 << (count - 32 * word)) - 1))
const CONDITIONS = wordsFor(ModelConditionFlagType.MODELCONDITION_COUNT), STATUSES = wordsFor(S.OBJECT_STATUS_COUNT), DISABLEDS = wordsFor(DisabledType.DISABLED_COUNT)
const settled = (off: number): number => (Math.abs(off) < SMALL ? 0 : off * LEFT)
const short = (angle: number): number => angle - TURNS * Math.round(angle / TURNS)
const isSame = (a: Int32Array | null, b: Int32Array | null): boolean => a === b || (a !== null && b !== null && a.length === b.length && a.every((word, i) => word === b[i]))

/** What nobody has told of a thing that stands here already */
const NOBODY_YET = { name: -1, shown: null, offX: 0, offY: 0, offZ: 0, goes: false, isMoving: false, isAwake: true, isStale: false, inside: 0 } as const

export class LetterTwins {
  /** Of the match that runs, and none until it begins here. */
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
  /** Counters of events that stand on the screen. Nobody else is known here. */
  private readonly counters = new Map<string, Counted>()
  private counter(): number {
    const name = new TextDecoder('latin1').decode(new Uint8Array(this.out.buffer, 0, this.asked)), it = this.counters.get(name)
    return !it ? 0 : it.isTimer ? Math.max(0, it.value - Math.round(G.TheGameLogic!.getFrame() - it.frame)) : it.value
  }
  /** So many bytes logic.ts has put there. */
  private asked = 0

  constructor() {
    const { out } = this, nothing = (): number => 0, noWords = (): void => out.clear()
    const exports: Exports & { _initialize(): void } = {
      _initialize() {}, play_sit() {},
      room: size => (out.holds(size), this.asked = size, 0),
      play_reads: () => 1, play_expect: nothing, play_begin: nothing, play_begun: () => 1, play_names: () => this.begin(), play_frame: isTold => this.frame(isTold), play_rows: nothing, play_words: () => out.length,
      play_anew: () => 0xffffffff, play_counter: () => this.counter(), play_flag: nothing, play_sum: nothing, play_asks: nothing, play_look: noWords, play_random: noWords, play_sums: noWords, play_squads: noWords, play_strengths: noWords,
      // Nothing is saved here, and nobody can part from the others.
      play_save: nothing, play_history: nothing, play_state: nothing, play_ground: nothing, play_bytes: nothing, play_differs: noWords, play_take: nothing, play_parted: nothing, play_spoil: nothing,
    }
    this.program = { end() {}, get memory() { return { buffer: out.buffer } as WebAssembly.Memory }, exports: exports as unknown as WebAssembly.Exports }
  }

  /** Of nobody, and of whoever is not here: 0 */
  private idOf(name: number): number { return this.byName.get(name)?.id ?? 0 }
  /** Of somebody whom a note names: 1 + his name. Who comes with this letter too, or with one of the next frames since many come at once, is not here yet, and then the note is told once more. */
  private whom(word: number): number {
    const id = this.idOf(word - 1)
    this.misses ||= id === 0 && this.letters.guest!.shown.has(word - 1)
    return id
  }
  private misses = false
  /** What the letters say of it: outfit.ts. Also while it goes on a little when it has left his sight */
  outfitOf(id: number): number | undefined { return this.outfits.get(id) }
  private readonly outfits = new Map<number, number>()
  nameOf(id: number): number { return this.byId.get(id)?.name ?? -1 }
  get count(): number { return this.byName.size }

  /** Buildings that came with this frame, and nobody has seen how they were begun. */
  private finished: Puppet[] = []
  /** Piles of supplies that are new here, and the letters do not say yet what lies there. */
  private piles: Puppet[] = []
  /** Of his own by their numbers the name of who has made them, until both are here. A mob is chosen by it as one, and a swarm with its nest. */
  private readonly makers = new Map<number, number>()
  /** Behind each frame, when the twins stand there: who has made whom, the ground beneath them is flat, as a dozer has made it, and a pile is full until something else is said. */
  ground(): void {
    const logic = G.TheGameLogic!
    for (const [id, name] of this.makers) {
      const thing = logic.findObjectByID(id), maker = name < 0 ? null : logic.findObjectByID(this.idOf(name))
      if (thing && name >= 0 && !maker) continue
      thing?.setProducer(maker)
      this.makers.delete(id)
    }
    for (const { id } of this.piles.splice(0)) {
      const thing = G.TheGameLogic!.findObjectByID(id)
      if (thing) fillPile(thing)
    }
    for (const { id } of this.finished.splice(0)) {
      const thing = G.TheGameLogic!.findObjectByID(id)
      if (thing?.isKindOf(KindOfType.KINDOF_STRUCTURE) && thing.getControllingPlayer()?.isPlayableSide()) levelGround(thing)
    }
  }
  /** The same: what wheels, treads and springs make of the way they go, and where their guns look. */
  parts(): void {
    for (const puppet of this.turning) {
      if (!puppet.isAwake) continue
      if (puppet.goes) this.drive(puppet)
      if (!this.aim(puppet) && !puppet.goes) this.turning.delete(puppet)
    }
  }
  /** Those whose parts are not yet as they were told. */
  private readonly turning = new Set<Puppet>()
  /** Whether its guns still turn. */
  private aim({ id, shown, notes, guns }: Puppet): boolean {
    const { row } = shown!, seems = notes[NOTE.SEEMS] ?? null, turrets = G.TheGameLogic!.findObjectByID(id)?.getAI()?.m_turretAI
    let isTurning = false
    for (let n = 0; n < 4; n++) {
      const step = n < 2 ? row[F.TURRET + n]! : this.words(seems, SEEMS.TURRET + n - 2), wanted = step * TURNS / (n & 1 ? PITCHES : TURN), left = short(wanted - guns[n]!), isThere = Math.abs(left) < 0.01
      if (isThere && guns[n] === wanted) continue
      guns[n] = isThere ? wanted : guns[n]! + left * TURNED
      isTurning ||= !isThere
      const turret = turrets?.[n >> 1]
      if (turret) turret[n & 1 ? 'm_pitch' : 'm_angle'] = short(guns[n]!)
    }
    return isTurning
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
    const { out } = this, lists = this.lists ??= new Lists()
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
    this.turning.clear()
    this.moving.clear()
    this.riders.clear()
    this.makers.clear()
    this.outfits.clear()
    this.late = []
    this.leaving.length = this.orphans.length = 0
    this.early = []
    this.series = -1
  }
  /** The match runs here already, worked out by this page itself: whoever stands here is the twin of whom the letters name there, and goes when they name nobody. */
  isUnderWay = false
  /** Before the first frame: what this engine has put onto the map. */
  private start(): void {
    const logic = G.TheGameLogic!, { isUnderWay } = this
    this.beganAt = logic.getFrame()
    this.series = this.letters.series
    this.nextId = logic.m_objVector.length
    this.fromMap.clear()
    this.isUnderWay = false
    if (isUnderWay) {
      const until = this.letters.before + this.letters.ran + LEAVES
      for (let it = logic.getFirstObject(); it; it = it.getNextObject()) {
        const at = it.getPosition()!, owner = it.getControllingPlayer()?.getPlayerIndex() ?? 0
        this.orphans.push({ puppet: { ...NOBODY_YET, guns: [0, 0, 0, 0], went: [0, 0, 0], notes: [], id: it.getID(), look: it.getTemplate()!.getTemplateID(), owner, x: at.x, y: at.y, z: at.z, angle: it.getOrientation(), isSet: it.isKindOf(KindOfType.KINDOF_STRUCTURE) }, until })
      }
      return
    }
    for (let it = logic.getFirstObject(); it; it = it.getNextObject()) {
      const at = it.getPosition()!
      this.fromMap.set(this.keyAt(it.getTemplate()!.getTemplateID(), at.x, at.y), it)
    }
  }
  private keyAt(look: number, x: number, y: number): string { return `${look} ${Math.round(x)} ${Math.round(y)}` }

  /** What the page has no time to hear now stays with the letters until it has. */
  private frame(isTold: boolean): void {
    const { out, letters } = this, logic = G.TheGameLogic!, guest = letters.guest!, now = letters.next(), lists = this.lists!
    if (this.series < 0) this.start()
    out.clear()
    // It goes on, and stands so many frames behind the one in which it began here: the clocks of weapons and powers are those of the host.
    out.all(wordsOfHead({ how: 0, frame: now - this.beganAt, steps: 60, healing: 0, healedFrom: 0, told: isTold ? 1 : 0, sums: [] }))
    if (!isTold) return
    const ended = letters.takeEnded(), isAnew = this.series !== letters.series, told = letters.takeTold(), hasBegun = this.byName.size > 0
    if (isAnew) {
      // Names begin anew. Whoever is still there gets his twin back by what it is and where, and the others go a little later.
      this.series = letters.series
      this.late = []
      this.early = []
      this.orphans.push(...[...this.byName.values()].map(puppet => ({ puppet, until: now + LEAVES })))
      for (const all of [this.byName, this.byId, this.moving, this.turning, this.riders, this.makers]) all.clear()
    }

    const gone = out.later()
    let count = 0
    const forget = (puppet: Puppet): void => {
      for (const all of [this.moving, this.turning, this.riders]) all.delete(puppet)
      this.outfits.delete(puppet.id)
      out.int(puppet.id)
      count++
    }
    for (const name of new Set([...ended, ...told])) {
      const puppet = this.byName.get(name), shown = guest.shown.get(name)
      if (!puppet || (shown && !ended.has(name) && puppet.look === shown.row[F.LOOK])) continue
      this.byName.delete(name)
      this.byId.delete(puppet.id)
      if (!shown && this.hasLeft(puppet)) this.leaving.push({ puppet, until: now + LEAVES })
      else forget(puppet)
    }
    for (const list of [this.leaving, this.orphans]) {
      for (const { puppet } of list.filter(({ until }) => until <= now)) forget(puppet)
      if (list.length > 0) list.splice(0, list.length, ...list.filter(({ until }) => until > now))
    }
    gone(count)

    const things = out.later(), local = G.ThePlayerList!.getLocalPlayer()!
    count = 0
    // Only of whom something was told, and who is on his way: whoever has lost has five thousand here, and most of them stand.
    const names = new Set([...this.late.splice(0), ...told]), isNear = this.eyes.near(), turned: Puppet[] = [], chosen = new Set(G.TheInGameUI!.getAllSelectedDrawables().map(draw => draw.getObject()?.getID()))
    const isItsTurn = (puppet: Puppet): boolean => puppet.isAwake || (now + puppet.id) % SLEEPS === 0
    for (const puppet of this.byId.values()) {
      const isAwake = isNear(puppet.x, puppet.y) || chosen.has(puppet.id)
      if (isAwake === puppet.isAwake) continue
      puppet.isAwake = isAwake
      turned.push(puppet)
      if (isAwake && puppet.isStale) names.add(puppet.name)
    }
    for (const puppet of this.moving) if (isItsTurn(puppet)) names.add(puppet.name)
    let made = 0
    for (const name of names) {
      const shown = guest.shown.get(name)
      if (!shown) continue
      const before = this.byName.get(name)
      if (!before && hasBegun && ++made > MADE) {
        this.late.push(name)
        continue
      }
      const puppet = before ?? this.meet(shown), isNews = !before || puppet.isStale || told.has(name)
      if (before && !isItsTurn(puppet)) {
        puppet.isStale = isNews
        this.moving.add(puppet)
        continue
      }
      puppet.isStale = false
      this.outfits.set(puppet.id, shown.row[F.OUTFIT]!)
      if (this.tell(puppet, shown, now, !before, local, isNews)) count++
      if (puppet.isMoving) this.moving.add(puppet)
      else this.moving.delete(puppet)
      if (shown.row[F.HOLDER]! !== puppet.inside) this.riders.add(puppet)
    }
    for (const { id, isAwake } of turned) {
      out.all([id, AWAKE, isAwake ? 1 : 0])
      count++
    }
    for (const { puppet } of this.leaving) if (puppet.isMoving) {
      const at = out.length
      out.int(puppet.id)
      const bits = out.later(), mask = this.place(puppet, puppet.shown!, now, false)
      bits(mask)
      if (mask === 0) out.length = at
      else count++
    }
    for (const puppet of this.riders) {
      const inside = puppet.shown!.row[F.HOLDER]!, holder = this.byName.get(inside - 1)
      if (!holder && inside !== 0) continue // He comes with a later letter.
      this.riders.delete(puppet)
      if (inside === puppet.inside) continue
      puppet.inside = inside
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
    const scene: Scene = {
      idOf: name => this.idOf(name), placeOf: id => this.byId.get(id) ?? null, text: number => guest.text(number), weaponOf: name => lists.weaponOf.get(name) ?? 0, onSuperweapon: (owner, look) => this.onSuperweapon(owner, look), scriptOf,
      counted: (...which) => { for (const [name, counted] of countedBy(...which)) this.counters.set(name, counted) },
    }
    const heard = [...this.early.splice(0), ...letters.takeEvents().map(event => ({ event, until: now + WAITS }))]
    for (const { event, until } of heard) {
      // What must not get lost may come before those of whom it is.
      if (event.serial >= 0 && until > now && event.things.some(name => name >= 0 && !this.byName.has(name))) {
        this.early.push({ event, until })
        continue
      }
      const at = out.length, size = out.later()
      let isSaid = false
      try {
        isSaid = sayHeard(event, out, scene)
      } catch (error) {
        // One thing that is not seen or heard is better than a match that ends here.
        console.error(`What a letter tells of kind ${event.kind} cannot be shown: ${String(error)}`)
      }
      if (isSaid) {
        size(out.length - at - 1)
        count++
      } else out.length = at
    }
    events(count)
    this.fog()
    out.int(0) // Nobody goes behind what was seen of him: who has ended may do so a little later here (LEAVES).
  }

  private readonly eyes = new Eyes()
  /** For a tool that looks at all of them: nobody sleeps. */
  set allAwake(is: boolean) { this.eyes.isOff = is }

  /** Who is not in his place yet, and who sits elsewhere than his twin does. */
  private readonly moving = new Set<Puppet>()
  private readonly riders = new Set<Puppet>()
  /** Names that wait for their twins. */
  private late: number[] = []

  /** Who goes into the dark is seen for a moment yet, on the way that he had, as in the original. Whoever ends where somebody looks is gone: he is dead, or sits in something. */
  private readonly leaving: { puppet: Puppet; until: number }[] = []
  /** Twins whose names are no longer good. */
  private readonly orphans: { puppet: Puppet; until: number }[] = []
  private adopt(look: number, owner: number, x: number, y: number): Puppet | null {
    const player = this.playerOf(owner)
    let best = -1, far = BESIDE
    for (const [at, { puppet }] of this.orphans.entries()) {
      const off = puppet.look === look && this.playerOf(puppet.owner) === player ? Math.hypot(puppet.x - x, puppet.y - y) : Infinity
      if (off < far) [best, far] = [at, off]
    }
    return best < 0 ? null : this.orphans.splice(best, 1)[0]!.puppet
  }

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
    const at = known?.getPosition(), old = this.orphans.length > 0 ? this.adopt(look, row[F.OWNER]!, x, y) : null
    const puppet: Puppet = {
      id: old?.id ?? known?.getID() ?? this.nextId++, name, look, owner: -1, shown: null, x: at?.x ?? x, y: at?.y ?? y, z: at?.z ?? 0, offX: old ? old.x - x : 0, offY: old ? old.y - y : 0, offZ: 0, angle: row[F.ANGLE]! * TURNS / TURN, went: [0, 0, row[F.ANGLE]! * TURNS / TURN],
      goes: false, guns: old?.guns ?? [0, 0, 0, 0], isSet: old?.isSet ?? (at !== undefined && at !== null && (row[F.MARKS]! & M.BUILDING) !== 0), isMoving: false, isAwake: true, isStale: false, notes: [], inside: old ? -1 : 0,
    }
    this.byName.set(name, puppet)
    this.byId.set(puppet.id, puppet)
    if (row[F.MARKS]! & M.BUILDING && !old && !puppet.isSet && row[F.BUILT]! > 100) this.finished.push(puppet)
    return puppet
  }

  private playerOf(owner: number): Player {
    const players = G.ThePlayerList!
    return (owner === NOBODY || owner >= players.getPlayerCount() ? null : players.getNthPlayer(owner)) ?? players.getNeutralPlayer()!
  }
  private team(owner: number): void {
    const player = this.playerOf(owner)
    this.out.all(wordsOfTeam(player.getDefaultTeam()!, player))
  }

  /** False: there is nothing new about it. */
  private tell(puppet: Puppet, shown: Shown, now: number, isNew: boolean, local: Player, isNews: boolean): boolean {
    const { out } = this, { row } = shown, was = puppet.shown, isTold = was !== null && was.letter === shown.letter, from = out.length
    let isNoted = false
    if (isNews) {
      this.turning.add(puppet)
      for (const kind of OF_THINGS) {
        const words = this.letters.guest!.notes.get(keyOf({ kind, about: puppet.name, isOfThing: true }))?.words ?? null
        if ((puppet.notes[kind] ?? null) !== words) isNoted = true
      }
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
        out.real(healthOf(row, this.letters.player, isOwn) * most)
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
      if (isNew || (row[F.LEVEL]! ^ before![F.LEVEL]!) & RANK) {
        mask |= LEVEL
        out.int(row[F.LEVEL]! & RANK)
      }
      if (isNew || state || row[F.BUILT] !== before![F.BUILT]) {
        mask |= BUILT
        out.real(row[F.BUILT]! > 100 ? CONSTRUCTION_COMPLETE : row[F.BUILT]!)
        out.int(this.whom(this.words(known, STATE.BUILDER)))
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
        this.makers.set(puppet.id, state[STATE.MAKER]! - 1)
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
      const few = this.note(puppet, NOTE.MORE), more = few ?? puppet.notes[NOTE.MORE] ?? null, isWhole = more !== null && more.length >= OF_SPAWNED + more[AT_WAY]!, story = storyIn(row)
      if ((few && isWhole) || story !== (isNew ? 0 : storyIn(before!))) {
        mask |= MORE
        this.more(isWhole ? more : NO_MORE, story)
      }
      const boxes = this.note(puppet, NOTE.BOXES)
      if (boxes) {
        mask |= BOXES
        out.int(this.words(boxes, 0))
      } else if (isNew && this.lists!.things.get(puppet.look)!.isKindOf(KindOfType.KINDOF_SUPPLY_SOURCE)) this.piles.push(puppet)
      if (state) {
        mask |= COMMANDS
        out.text(state.length > STATE.COMMANDS ? this.letters.guest!.text(state[STATE.COMMANDS]!) : '')
      }
      const places = this.note(puppet, NOTE.PARKING)
      if (places) {
        const many = places.length >> 1
        mask |= PARKING
        out.int(many)
        for (let n = 0; n < many; n++) out.int(places[n] ? -1 : this.whom(places[many + n]!))
      }
      const hole = this.note(puppet, NOTE.HOLE)
      if (hole) {
        mask |= HOLE
        out.int(this.placeOf.get(this.words(hole, 0)) ?? -1)
        out.int(this.whom(this.words(hole, 1)))
      }
      for (const kind of OF_THINGS) puppet.notes[kind] = this.letters.guest!.notes.get(keyOf({ kind, about: puppet.name, isOfThing: true }))?.words ?? null
      if (this.misses) {
        for (const kind of OF_OTHERS) puppet.notes[kind] = null
        puppet.isStale = true
        this.late.push(puppet.name)
        this.misses = false
      }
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
    // Of the first of them others read on from fixed places.
    if (isSame(words, before) || (kind === NOTE.STATE && words && words.length < STATE.COMMANDS)) return null
    return words ?? (kind === NOTE.STATE ? null : new Int32Array(0))
  }
  private words(list: Int32Array | null, at: number): number { return list?.[at] ?? 0 }

  private isOnHisSide(owner: number, local: Player): boolean {
    const player = this.playerOf(owner)
    return player === local || (owner !== NOBODY && player.getRelationship(local.getDefaultTeam()) === Relationship.ALLIES)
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
    const to = this.letters.known(now), x = ahead(row, to - shown.frame, 0) / PLACE, y = ahead(row, to - shown.frame, 1) / PLACE, high = ahead(row, to - shown.frame, 2)
    if (!isNew && was !== null && was !== shown) {
      // Where he would be seen now if nothing had come.
      const after = to - was.frame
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
    if (puppet.goes) this.turning.add(puppet)
    if (!isMoved) return 0

    const way = angle + row[F.DRIFT]! * TURNS / DRIFT, speed = row[F.SPEED]! / SPEEDS, climb = row[F.CLIMB]! / CLIMBS, { matrix } = this
    matrix.Make_Identity()
    matrix.Row[3] = toX
    matrix.Row[7] = toY
    matrix.Row[11] = toZ
    if (isNew && !isShot && this.lists!.things.get(puppet.look)?.isKindOf(KindOfType.KINDOF_STICK_TO_TERRAIN_SLOPE)) {
      terrain.alignOnTerrain(puppet.angle, new Coord3D(toX, toY, toZ), true, matrix)
    } else {
      matrix.Rotate_Z(puppet.angle)
      if (isShot && (climb !== 0 || speed !== 0)) matrix.Rotate_Y(-Math.atan2(climb, speed))
    }
    for (let i = 0; i < 12; i++) out.real(matrix.Row[i]!)
    out.place(Math.cos(way) * speed, Math.sin(way) * speed, climb)
    return AT | SPEED
  }

  /** `more` in twins.rs. */
  private more(words: Int32Array, story: number): void {
    const { out } = this, has = (words[0] ?? 0) | (story === 0 ? 0 : STORY), way = words[AT_WAY] ?? 0, who = (at: number): void => out.int(this.whom(words[at + way]!))
    out.int(has)
    if (has & TASK) {
      out.int(words[AT_TASK]!)
      who(OF_TASK)
    }
    if (has & SPAWNED) {
      out.int(words.length - way - OF_SPAWNED)
      for (let at = OF_SPAWNED; at + way < words.length; at++) who(at)
    }
    if (has & SLAVER) who(OF_SLAVER)
    for (const [bit, at] of [[LANDS, AT_LANDS], [HUNTED, AT_HUNTED], [EXECUTED, AT_EXECUTED]] as const) if (has & bit) out.int(words[at]!)
    if (has & BOMB) {
      who(OF_BOMBED)
      out.int(words[AT_DIES]!)
    }
    if (has & TIMER) out.all(words.subarray(AT_TIMER, AT_TIMER + 2))
    if (has & FORMATION) out.int(words[AT_FORMATION]!)
    if (has & STORY) out.int(story)
    if (has & WAY) {
      out.all([1, way / 2])
      for (let at = AT_WAY + 1; at < OF_TASK + way; at += 2) out.place(words[at]!, words[at + 1]!, G.TheTerrainLogic!.getGroundHeight(words[at]!, words[at + 1]!))
    }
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
    out.int(0) // No map of a match gets another border.
  }
}
