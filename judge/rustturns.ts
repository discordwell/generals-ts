/**
 * What happens in each frame of a game, turn by turn, for judge/rustjudge.ts: who has his turn in which order, each random number with who draws it, and the sums of all objects when the frame is over. The Rust engine writes the
 * same lines (rust/saves/src/judge.rs), so the first line that differs says where the two part.
 *
 *   node judge/rustturns.ts <folder of Zero Hour> --start "load FILE.sav" --last 6060 --log OUT [--beside OUT] [--want FILE] [--save 100,500 --to FOLDER] [--every 1]
 *
 * The lines of a frame:
 *   frame 6001 DRAWS SEED...         it begins; its number is the one that it has when it is over, as in the judge's dump
 *   t Class#ID SLEEP                 somebody has had his turn. 0: he would have, if he were not disabled
 *   p paths                          a part of the frame is over (judge/holes.ts has their names)
 *   d i32 LO HI VALUE PLACE          a random number
 *   c ID OTHER                       two have touched each other
 *   w ID AUTHOR|FIELD|OLD|NEW|...    an object that is wanted in this frame has changed, and in whose turn. When it has another number of fields now: AUTHOR|:COUNT|FIELD|OLD|... for so many, and then |FIELD|NEW|...
 *   end 6001 DRAWS SEED
 *   o ID TEMPLATE SUM, b BLOCK SUM   how all stands then
 *   m TEAM KIND ID...                who is in a team, in the order of its list
 *   f ID FIELD|VALUE|...             one that is wanted, field by field
 *   h Class#ID FRAME                 when a game has been loaded: who waits for his turn, as the heap lies
 * --turns, --parts and --holes leave parts of the engine out: judge/holes.ts.
 * --from 6000: what comes before that frame is played and not told. --brief OUT: nothing but a line for each frame, x FRAME DRAWS SEED, and with each 30th one sum for all objects.
 * --view gives the game a camera, which its scripts move: judge/view.ts. --orders FILE gives the player of a mission his orders.
 * --stack 8 says of each random number who has called whom.
 * --upgrades OUT: the numbers of the names of all upgrades, by which the orders of a recording call them. In Rust they are others.
 * --want: a line for each frame, with the numbers of the objects that are wanted in it.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { AIInternalMoveToState, Coord3D, G, type GameLogic, GarrisonContain, GlobalDataFile, HeadlessGameEngine, HelixContain, ModelConditionFlags, ModelConditionFlagType, mountFolder, Object as Thing, OpenContain, OverlordContain, ParticleUplinkCannonUpdate, PhysicsBehavior, RandomValue, setStringInRegistry, type SleepyUpdate, StateMachine, StealthUpdate, StructureToppleUpdate, Version, Weapon, WeaponStatus, playGenerals } from '../src/engine/all.ts'
import { BESIDE, written } from '../src/rust/beside.ts'
import { nodeFolder, textFile } from './disk.ts'
import { where, XferJudge } from './dump.ts'
import { makeHoles, PARTS } from './holes.ts'
import { savedGame } from './saved.ts'
import { giveOrders, start as begin } from './start.ts'
import { giveView, updateView } from './view.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: {
  start: { type: 'string' }, last: { type: 'string' }, log: { type: 'string' }, beside: { type: 'string' }, want: { type: 'string' }, save: { type: 'string' }, to: { type: 'string' }, orders: { type: 'string' },
  turns: { type: 'string' }, parts: { type: 'string' }, holes: { type: 'string' }, stack: { type: 'string' }, from: { type: 'string' }, brief: { type: 'string' }, view: { type: 'boolean' }, upgrades: { type: 'string' },
} })
const game = positionals[0]
if (!game || !values.start) throw new Error('usage: node judge/rustturns.ts <folder of Zero Hour> --start "load FILE.sav" --last 6060 --log OUT')
const last = Number(values.last ?? Infinity)

const bits = (n: number): string => {
  const view = new DataView(new ArrayBuffer(4))
  view.setFloat32(0, n)
  return view.getUint32(0).toString(16).padStart(8, '0')
}

/** Alone at a machine the original moves those in a house to its windows in another frame when they hide from who sits there. In a room, and always in Rust, whoever sits there makes no difference. */
function hideAsInRooms(): void {
  const houses = OpenContain.prototype, { monitorConditionChanges } = houses
  houses.monitorConditionChanges = function () {
    const draw = this.getObject()?.getDrawable()
    if (!draw || !this.isGarrisonable()) return monitorConditionChanges.call(this)
    const looks = new ModelConditionFlags()
    looks.assign(draw.getModelConditionFlags())
    looks.set(ModelConditionFlagType.MODELCONDITION_GARRISONED, this.getContainCount() > 0)
    draw.getModelConditionFlags = () => looks
    monitorConditionChanges.call(this)
    delete (draw as Partial<typeof draw>).getModelConditionFlags
  }
}

/** Leaves out what no rule asks, as XferJudge in rust/xfer does: how a hidden unit glimmers, when somebody at a window has shot, where somebody went the last time that he was in this state, and whether somebody has asked a weapon if it has loaded. */
function leaveOut(): void {
  // Object::xfer sets its transform anew, and rounds its angle with that: whoever only looks at a game would change it.
  const { xfer: xferThing } = Thing.prototype
  Thing.prototype.xfer = function (xfer) {
    if (xfer instanceof XferJudge) this.setTransformMatrix = () => {}
    xferThing.call(this, xfer)
    if (xfer instanceof XferJudge) delete (this as Partial<Thing>).setTransformMatrix
  }
  // When a recording begins each empty house notes its team, since the player at the screen changes.
  const house = GarrisonContain.prototype, xferHouse = house.xfer
  house.xfer = function (xfer) {
    const { m_originalTeam } = this
    if (xfer instanceof XferJudge && this.getContainCount() === 0) this.m_originalTeam = null
    xferHouse.call(this, xfer)
    this.m_originalTeam = xfer instanceof XferJudge ? m_originalTeam : this.m_originalTeam
  }
  // Who is in no state is in the first one when he is written. The judge only looks.
  const machine = StateMachine.prototype, xferMachine = machine.xfer
  machine.xfer = function (xfer) {
    const { m_currentState } = this
    xferMachine.call(this, xfer)
    if (xfer instanceof XferJudge) this.m_currentState = m_currentState
  }
  const moving = AIInternalMoveToState.prototype, hiding = StealthUpdate.prototype, xferMoving = moving.xfer, xferHiding = hiding.xfer, nowhere = new Coord3D()
  moving.xfer = function (xfer) {
    const { m_pathGoalPosition, m_pathTimestamp, m_blockedRepathTimestamp } = this
    if (xfer instanceof XferJudge) Object.assign(this, { m_blockedRepathTimestamp: 0 }, this.m_waitingForPath ? { m_pathGoalPosition: nowhere, m_pathTimestamp: 0 } : {})
    xferMoving.call(this, xfer)
    if (xfer instanceof XferJudge) Object.assign(this, { m_pathGoalPosition, m_pathTimestamp, m_blockedRepathTimestamp })
  }
  const flying = PhysicsBehavior.prototype, xferFlying = flying.xfer
  flying.xfer = function (xfer) {
    const { m_velMag } = this
    if (xfer instanceof XferJudge) this.m_velMag = 0
    xferFlying.call(this, xfer)
    if (xfer instanceof XferJudge) this.m_velMag = m_velMag
  }
  const falling = StructureToppleUpdate.prototype, xferFalling = falling.xfer
  falling.xfer = function (xfer) {
    const { m_nextBurstFrame } = this
    if (xfer instanceof XferJudge) this.m_nextBurstFrame = 0
    xferFalling.call(this, xfer)
    if (xfer instanceof XferJudge) this.m_nextBurstFrame = m_nextBurstFrame
  }
  // The numbers of its beams and flares are the picture's.
  const cannon = ParticleUplinkCannonUpdate.prototype, xferCannon = cannon.xfer, none = new Int32Array(16)
  cannon.xfer = function (xfer) {
    const { m_outerSystemIDs, m_laserBeamIDs, m_groundToOrbitBeamID, m_orbitToTargetBeamID, m_connectorSystemID, m_laserBaseSystemID, m_connectorNodePosition, m_laserOriginPosition } = this
    if (xfer instanceof XferJudge) Object.assign(this, { m_outerSystemIDs: none, m_laserBeamIDs: none, m_groundToOrbitBeamID: 0, m_orbitToTargetBeamID: 0, m_connectorSystemID: 0, m_laserBaseSystemID: 0, m_connectorNodePosition: nowhere, m_laserOriginPosition: nowhere })
    xferCannon.call(this, xfer)
    if (xfer instanceof XferJudge) Object.assign(this, { m_outerSystemIDs, m_laserBeamIDs, m_groundToOrbitBeamID, m_orbitToTargetBeamID, m_connectorSystemID, m_laserBaseSystemID, m_connectorNodePosition, m_laserOriginPosition })
  }
  const garrison = GarrisonContain.prototype, xferGarrison = garrison.xfer
  garrison.xfer = function (xfer) {
    const points = this.m_garrisonPointData, flashes = points.map(point => point.lastEffectFrame)
    if (xfer instanceof XferJudge) for (const point of points) point.lastEffectFrame = 0
    xferGarrison.call(this, xfer)
    if (xfer instanceof XferJudge) points.forEach((point, i) => { point.lastEffectFrame = flashes[i]! })
  }
  // Also those that a module has beside the three of its thing. Who is asked notes it, and that is no business of the judge's: it can shoot sooner or later for it.
  const shooting = Weapon.prototype, xferShooting = shooting.xfer
  shooting.xfer = function (xfer) {
    const { m_status } = this, status = xfer instanceof XferJudge ? this.getStatus() : WeaponStatus.PRE_ATTACK
    if (status !== WeaponStatus.PRE_ATTACK) this.m_status = status
    xferShooting.call(this, xfer)
    if (xfer instanceof XferJudge) this.m_status = m_status
  }
  hiding.xfer = function (xfer) {
    const { m_pulsePhase } = this
    if (xfer instanceof XferJudge) this.m_pulsePhase = 0
    xferHiding.call(this, xfer)
    if (xfer instanceof XferJudge) this.m_pulsePhase = m_pulsePhase
  }
}

/** Who draws a number, and with --stack also those who have called him */
function caller(): string {
  if (!values.stack) return where()
  Error.stackTraceLimit = 30
  const lines = new Error().stack!.split('\n').flatMap(line => /at (\S+) .*\/(\w+\.ts:\d+)/.exec(line)?.slice(1).join('@') ?? [])
  return lines.filter(line => !/rustturns|randomvalue/.test(line)).slice(0, Number(values.stack)).join('<')
}

/** All bytes of an object as the judge's dump has them, and the pieces in which they came; with their names when somebody asks. */
class Pieces extends XferJudge {
  names: string[] | null = null
  pieces: string[] = []
  constructor() { super(() => {}, undefined) }
  protected override xferImplementation(data: Uint8Array, dataSize: number): void {
    this.names?.push(where())
    this.pieces.push(Buffer.from(data.buffer, data.byteOffset, dataSize).toString('hex'))
  }
  static of(it: Thing, isNamed: boolean): { names: string[]; pieces: string[] } {
    const xfer = new Pieces()
    if (isNamed) xfer.names = []
    it.xfer(xfer)
    return { names: xfer.names ?? [], pieces: xfer.pieces }
  }
}
const authorOf = (u: SleepyUpdate): string => `${u.m_module.constructor.name}#${u.m_object?.getID()}`

/** Who waits for his turn, and for which frame, as the heap lies */
function* heap(logic: GameLogic): Generator<string> {
  const { m_sleepyHeap, m_sleepyUpdates, m_sleepyCount } = logic as unknown as { m_sleepyHeap: Int32Array; m_sleepyUpdates: (SleepyUpdate | null)[]; m_sleepyCount: number }
  for (const number of m_sleepyHeap.subarray(0, m_sleepyCount)) {
    const u = m_sleepyUpdates[number]!
    yield `${authorOf(u)} ${u.friend_getNextCallFrame()}`
  }
}

class Log {
  private text: string[] = []
  private readonly out: (text: string) => void
  private readonly want = new Map<number, number[]>()
  private watched = new Map<number, string[]>()
  private readonly watchedNames = new Map<number, string[]>()
  /** Who has just been told that he touches whom */
  private heard: [Thing, Thing] | null = null
  private next: SleepyUpdate | null = null
  private isInTurns = false
  private readonly logic: GameLogic
  constructor(path: string, want: string | undefined) {
    this.out = textFile(path)
    if (want) for (const line of readFileSync(want, 'utf8').split('\n')) {
      const [frame, ...ids] = line.split(' ').map(Number)
      if (frame) this.want.set(frame, ids)
    }
    const logic = this.logic = G.TheGameLogic!
    RandomValue.TheJudgeDrawLog = (kind, lo, hi, value) => {
      if (kind === 'i32') this.write(`d i32 ${lo} ${hi} ${value} ${caller()}`)
      else if (kind === 'f32') this.write(`d f32 ${bits(lo)} ${bits(hi)} ${bits(value)} ${caller()}`)
    }
    const log = this, { onCollide } = Thing.prototype
    Thing.prototype.onCollide = function (other, loc, normal) {
      // Both hear of it, and the first is the one who was asked. Whoever has gone by then hears nothing.
      if (other && log.heard?.[0] === other && log.heard[1] === this) log.heard = null
      else if (other) {
        log.write(`c ${this.getID()} ${other.getID()}`)
        log.heard = [this, other]
      }
      onCollide.call(this, other, loc, normal)
    }
    // GameLogic::update puts the one whose turn is over back into the heap by these two, in this order.
    type Inner = { setNextCallFrame(u: SleepyUpdate, frame: number): void; rebalanceSleepyUpdate(place: number): void }
    const inner = logic as unknown as Inner
    const { setNextCallFrame, rebalanceSleepyUpdate } = inner
    let sleep = 0
    // 0 is the turn of somebody who is disabled: it waits for the next frame.
    let current: SleepyUpdate | null = null, hasRun = false
    Object.defineProperty(logic, 'm_curUpdateModule', { get: () => current, set(u: SleepyUpdate | null) { if ((current = u)) hasRun = true } })
    inner.setNextCallFrame = (u, frame) => {
      this.next = u
      sleep = frame - logic.getFrame()
      setNextCallFrame.call(logic, u, frame)
    }
    inner.rebalanceSleepyUpdate = place => {
      rebalanceSleepyUpdate.call(logic, place)
      if (place !== 0 || !this.isInTurns || logic.m_curUpdateModule) return
      const author = authorOf(this.next!)
      this.write(`t ${author} ${hasRun ? Math.min(sleep, 0x3fffffff) : 0}`)
      hasRun = false
      this.look(author)
    }
    for (const [name, [{ prototype }, method]] of Object.entries(PARTS)) {
      const methods = prototype as Record<string, (...args: unknown[]) => unknown>, old = methods[method]!
      methods[method] = function (...args) {
        if (name === 'paths') log.isInTurns = false
        const result = old.apply(this, args)
        log.write(`p ${name}`)
        log.look(name)
        if (name === 'orders') log.isInTurns = true
        return result
      }
    }
  }
  private write(line: string): void {
    this.text.push(line)
    if (this.text.length > 1 << 14) this.flush()
  }
  flush(): void {
    if (this.text.length) this.out(`${this.text.join('\n')}\n`)
    this.text = []
  }
  private look(author: string): void {
    for (const [id, before] of this.watched) {
      const it = this.logic.findObjectByID(id)
      if (!it) continue
      const { pieces } = Pieces.of(it, false)
      if (pieces.length === before.length && pieces.every((piece, i) => piece === before[i])) continue
      const { names } = Pieces.of(it, true)
      const old = this.watchedNames.get(id) ?? []
      const all = (names: string[], pieces: string[]): string => names.map((name, i) => `${name}|${pieces[i]}`).join('|')
      const changes = pieces.length === before.length ? names.flatMap((name, i) => pieces[i] === before[i] ? [] : [name, before[i]!, pieces[i]!]).join('|') : `:${before.length}|${all(old, before)}|${all(names, pieces)}`
      if (before.length) this.write(`w ${id} ${author}|${changes}`)
      this.watched.set(id, pieces)
      this.watchedNames.set(id, names)
    }
  }
  /** A saved game begins with the state in which it was loaded. */
  loaded(): void {
    this.watch(this.logic.getFrame())
    this.end()
    for (const waits of heap(this.logic)) this.write(`h ${waits}`)
  }
  private watch(frame: number): void {
    this.watched = new Map((this.want.get(frame) ?? []).map(id => [id, []]))
    this.look('begin')
  }
  begin(): void {
    const frame = this.logic.getFrame() + 1
    this.write(`frame ${frame} ${RandomValue.TheJudgeLogicDraws} ${seed()}`)
    this.watch(frame)
  }
  end(): void {
    const frame = this.logic.getFrame()
    this.look('disabled')
    this.write(`end ${frame} ${RandomValue.TheJudgeLogicDraws} ${seed()}`)
    const sums = new XferJudge(text => { for (const line of text.split('\n')) if (/^(object|block) /.test(line)) this.write(line[0] + line.slice(line.indexOf(' '))) }, undefined)
    sums.frame()
    sums.finish()
    for (const kind of G.TheTeamFactory!.m_prototypes.values()) {
      for (let team = kind.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
        const members: number[] = []
        for (let it = team.getFirstItemIn_TeamMemberList(); it; it = it.dlink_next_TeamMemberList()) members.push(it.getID())
        if (members.length) this.write(`m ${team.getID()} ${kind.getID()} ${members.join(' ')}`)
      }
    }
    for (const id of this.watched.keys()) {
      const it = this.logic.findObjectByID(id)
      if (!it) continue
      const { names, pieces } = Pieces.of(it, true)
      this.write(`f ${id} ${names.map((name, i) => `${name}|${pieces[i]}`).join('|')}`)
    }
    this.flush()
  }
}

GlobalDataFile.SHGetSpecialFolderPath = () => 'C:\\Documents'
mountFolder('', nodeFolder(resolve(game)))
// A folder without the first game in it is the first game, as for the Rust engine.
const isGenerals = !existsSync(resolve(game, 'ZH_Generals'))
if (isGenerals) playGenerals()
else {
  mountFolder('ZH_Generals', nodeFolder(resolve(game, 'ZH_Generals')))
  setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
}
G.TheVersion = new Version()
G.TheVersion.setVersion(1, isGenerals ? 8 : 4, 0, 0, '', '', '', '')
if (values.view) giveView()
const engine = new HeadlessGameEngine()
G.TheGameEngine = engine
engine.init_int_char(2, ['port', '-headless'])
// The original makes what rides on top of a vehicle also when a game is loaded, beside the one that the file has: it belongs to nobody. The Rust engine does not (docs/rust.md), and nothing could be compared behind it.
const carriers = values.start.startsWith('load ') ? [OverlordContain.prototype, HelixContain.prototype] : [], payloads = carriers.map(carrier => carrier.createPayload)
for (const carrier of carriers) carrier.createPayload = function () { this.m_payloadCreated = true }
begin(values.start)
carriers.forEach((carrier, i) => { carrier.createPayload = payloads[i]! })
G.TheMessageStream!.propagateMessages()
if (values.orders) giveOrders(values.orders)
if (values.beside) {
  writeFileSync(values.beside, written(BESIDE))
  // No saved game has it, and the Rust engine has nobody here who orders it anew. A mission from its beginning has that order in its history.
  if (!values.start.startsWith('mission ')) G.TheWritableGlobalData!.m_clientRetaliationModeEnabled = false
}
if (values.upgrades) {
  const lines: string[] = []
  for (let upgrade = G.TheUpgradeCenter!.firstUpgradeTemplate(); upgrade; upgrade = upgrade.friend_getNext()) lines.push(`${upgrade.getUpgradeNameKey()} ${upgrade.getUpgradeName()}`)
  writeFileSync(values.upgrades, lines.join('\n'))
}

const isLoaded = values.start.startsWith('load '), isReplay = values.start.startsWith('replay ')
if (values.turns || values.parts || values.holes) makeHoles(values, () => true)
leaveOut()
hideAsInRooms()
const seed = (): string => Array.from(RandomValue.theGameLogicSeed, word => word.toString(16)).join(' ')
/** One number for all objects: of each its number and the sum of its fields, in the order of the list. And one for the heap of those who wait for their turns. Rust: `brief` in rust/saves/src/judge.rs */
function sumOfAll(): string {
  let sum = 2166136261 | 0
  const judge = new XferJudge(text => {
    for (const line of text.split('\n')) {
      if (!line.startsWith('object ')) continue
      const words = line.split(' ')
      for (const word of [Number(words[1]), parseInt(words.at(-1)!, 16)]) sum = Math.imul(sum ^ word, 16777619)
    }
  }, undefined)
  judge.frame()
  judge.finish()
  let waiting = 2166136261 | 0
  for (const line of heap(G.TheGameLogic as GameLogic)) for (let i = 0; i < line.length; i++) waiting = Math.imul(waiting ^ line.charCodeAt(i), 16777619)
  return `${(sum >>> 0).toString(16)}.${(waiting >>> 0).toString(16)}`
}
const brief = values.brief ? textFile(values.brief) : null, EVERY = 30
const tell = (): void => {
  const frame = G.TheGameLogic!.getFrame()
  brief?.(`x ${frame} ${RandomValue.TheJudgeLogicDraws} ${seed()}${frame % EVERY === 0 ? ` ${sumOfAll()}` : ''}\n`)
}
const from = Number(values.from ?? 0)
function listen(old: Log | null): Log | null {
  if (!values.log || old || G.TheGameLogic!.getFrame() < from) return old
  const log = new Log(values.log, values.want)
  if (isLoaded || from > 0) log.loaded()
  return log
}
let log = listen(null)
tell()
const saves = new Set((values.save ?? '').split(',').filter(Boolean).map(Number))
if (values.to) mkdirSync(values.to, { recursive: true })
for (let frames = 0; (frames === 0 || G.TheGameLogic!.isInGame()) && G.TheGameLogic!.getFrame() < last && (!values.save || saves.size); frames++) {
  G.TheGameClient!.updateHeadless()
  if (values.view && G.TheGameLogic!.isInGame() && G.TheGameLogic!.getFrame() > 0) updateView()
  if (!isReplay) G.TheMessageStream!.propagateMessages()
  log?.begin()
  G.TheGameLogic!.UPDATE()
  log?.end()
  tell()
  log = listen(log)
  const frame = G.TheGameLogic!.getFrame()
  if (!saves.delete(frame)) continue
  writeFileSync(join(values.to ?? '.', `${frame}.sav`), savedGame(`${frame}.sav`))
  writeFileSync(join(values.to ?? '.', `${frame}.beside`), written(BESIDE))
}
log?.flush()
