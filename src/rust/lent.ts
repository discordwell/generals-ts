// Whom the engine in Rust draws by itself (rust/engine/src/lent.rs). Of all that is in the picture hardly anything has something new in a frame but its place, its turn and the next moment of its movement, and houses and rocks not even that.
// So whatever was drawn once by the client, and is of a kind that Rust can draw, is lent: its rows stay as the client has written them, and only those numbers are made anew, in Rust. In each frame a look at it says whether that is still true. If
// not, the client has it back before it draws, and nobody sees a difference.
//
// A twin that is lent goes on being asked: it stands where its thing stands, and its model is as far in its movement.

import {
  Animatable3DObjClass_SINGLE_ANIM, answersOf, Build_Matrix3D, Crate, type Drawable, G, IN_SIGHT, type HAnimClass, type HLodClass, KindOfType, Large, type Lender, type Locomotor, Matrix3D, type ModelConditionFlags, type ModelConditionInfo, type Object as Thing, ObjectShroudStatus, Quaternion, RenderObjClass_AnimMode,
  type RenderObjClass, shroudStatusOf, type VeterancyLevel, W3DModelDraw, W3DProjectedShadow, W3DScienceModelDraw, W3DTankDraw, W3DTankTruckDraw, W3DTruckDraw,
} from '../engine/all.ts'
import { BARREL, DRIVE_WORDS, type DriveLooks, driveOf, isDriven, type Joint, jointsOf, leans, looksOfDrive, takeBack } from './drive.ts'
import { isSeenBehind, roomFor } from '../browser/cratelook.ts'
import type { Known } from '../browser/cratemodels.ts'
import { findLayer } from './layer.ts'
import { ofThisGame } from './thisgame.ts'
import type { Words } from './words.ts'

/** So often, in frames, all of it is looked at anew, and not only what changes at once. */
export const LOOKS = 8
const UNIT_WORDS = 20, MATRIX = 12, HEAD = 2, MOTION = 8
/** In the second word of the head: one of our own men; it stands still for good; it drives, or has turrets; it has other models too. */
const IS_MAN = 1, STANDS = 2, DRIVES = 4, IS_ONE_OF_MANY = 8
/** Where these words are in a row. `Unit` of rust/draw/src/format.rs */
const FRAME = 3, TREADS = 10, ID = 12, CONTROLS = 14, SCALE = 15
/** `Unit::hidden` */
const PARTS_WITH_A_BIT = 32
const turn = new Quaternion()
/** Place, turn, treads and how far the shadow reaches */
const LEANING: ReadonlySet<number> = new Set([0, 1, 2, 4, 5, 10, 16])

interface ModeAnim { Motion: HAnimClass | null; Frame: number; AnimMode: number; LastSyncTime: number; animDirection: number; frameRateMultiplier: number }
const modeOf = (robj: RenderObjClass): ModeAnim | undefined => (robj as unknown as { ModeAnim?: ModeAnim }).ModeAnim
const motionModeOf = (robj: RenderObjClass): number => (robj as unknown as { CurMotionMode?: number }).CurMotionMode ?? 0

/** A model of somebody who is lent: most have one. */
interface Part {
  lease: Lease
  module: W3DModelDraw
  robj: RenderObjClass
  number: number
  /** As Rust has it: another one is told before the next picture. */
  state: ModelConditionInfo
  motion: HAnimClass | null
  pace: number
  frame: number
  time: number
  hidden: number
  /** One of our own men shows each shot of his, and each blow that hits him. */
  shots: number
  hits: number
  /** Behind the end of its movement comes another one. */
  goesOn: boolean
  /** What lookOf said of it */
  look: string
  isMan: boolean
  /** What its traits wait for, and what was answered last */
  asks: Known['asks']
  answers: number
  /** Of what drives or has turrets, as driveOf has said it, and its joints */
  drive: Uint32Array | null
  driveLooks: DriveLooks
  joints: readonly Joint[]
  /** Something of it is to be told. */
  isOther: boolean
}
interface Lease {
  /** Its number in the logic */
  id: number
  draw: Drawable
  thing: Thing
  stands: boolean
  loco: Locomotor | null
  /** What of it cannot be made of its place alone, and is the client's all the same */
  raisesDust: boolean
  /** For tests: in so many pictures, one after the other, he has been seen. */
  seen: number
  /** His twin stands where he was some frames ago. */
  isBehind: boolean
  parts: Part[]
  /** What is added to the light on it, how far one sees through it, and its heat */
  tint: [number, number, number]
  opacity: number
  glow: number
  /** Its rank, by which its look goes too */
  level: VeterancyLevel
  /** One of our own men shows by himself what his conditions say. */
  conditions: ModelConditionFlags | null
  isShrouded: boolean
}
interface Offer { robj: RenderObjClass; row: Uint32Array; others: Uint32Array; isMan: boolean; isShrouded: boolean }

/** What of the program in Rust is called here. What `back` and `draw` give is good until the next call. */
export interface LenderCalls { lend(words: Uint32Array): boolean; patch(words: Uint32Array): void; back(id: number): Uint32Array; draw(time: number): Uint32Array }

const matrix = new Matrix3D()

export class Lent implements Lender {
  private readonly calls: LenderCalls
  private readonly of = ofThisGame(new Map<number, Lease>())
  /** In the order in which Rust has them, that of their rows. */
  private readonly order: Part[] = []
  /** How many of them belong to somebody who goes */
  private moving = 0
  private readonly offers = new Map<Drawable, Offer[]>()
  private readonly others: Part[] = []
  /** The rows of the last picture, and what was said of them */
  private drawn = new Uint32Array(0)
  private said = new Uint32Array(0)
  /** For tests: the client draws everybody, and the picture has to be the same. */
  isOff = false

  constructor(calls: LenderCalls) { this.calls = calls }

  get count(): number { return this.of.size }

  /** Behind the words of all things: where those stand now who go. */
  read(words: Words, frame: number): void {
    const count = words.int, { shown } = G.TheGameClient!.m_table
    let known = 0
    for (let left = count; left > 0; left--) {
      const id = words.int, lease = this.of.get(id), turn = (id + frame) % LOOKS
      // So near that he may come into the picture, and not yet in it: a step of some frames at once is seen by nobody.
      if (lease && turn % 4 !== 0 && shown[lease.draw.m_row] !== IN_SIGHT) {
        known++
        lease.isBehind = true
        words.skip(MATRIX + 1)
        continue
      }
      for (let at = 0; at < MATRIX; at++) matrix.Row[at] = words.real
      const framesAirborne = words.int
      if (!lease) {
        // The client has him back since this frame, and hears of his place with the next one.
        G.TheGameLogic!.findObjectByID(id)?.setTransformMatrix(matrix)
        continue
      }
      known++
      lease.isBehind = false
      findLayer(lease.thing, matrix)
      // Cells, riders and whoever else goes by his place may be some frames behind.
      if (turn === 0) lease.thing.setTransformMatrix(matrix)
      else lease.thing.standAt(matrix)
      lease.draw.lag()
      if (lease.raisesDust) raiseDust(lease, framesAirborne)
    }
    if (known !== this.moving) this.endAll() // Another state has come, in which these are others.
  }

  /** Whether the client has nothing to do for it in this frame. */
  goesOn(draw: Drawable, isDue: boolean): boolean {
    const lease = draw.m_lease as Lease | null
    if (lease && this.isKept(lease, isDue)) return true
    this.end(draw)
    return false
  }

  end(draw: Drawable): void {
    const lease = draw.m_lease as Lease | null
    draw.m_lease = null
    draw.setLent(false)
    if (!lease) return
    this.of.delete(lease.id)
    if (!lease.stands) this.moving -= lease.parts.length
    for (const part of lease.parts) this.order.splice(this.order.indexOf(part), 1)
    const words = this.calls.back(lease.id)
    let at = 0
    for (const { drive, module } of lease.parts.filter(({ drive }) => drive).sort((a, b) => a.number - b.number)) if (drive) takeBack(words.subarray(at, (at += DRIVE_WORDS)), draw, module)
  }
  endAll(): void { for (const { draw } of [...this.of.values()]) this.end(draw) }

  /** Does what the client would do for it, which mostly is nothing, and notes what has to be told of it. False: it is one now that only the client can draw. */
  private isKept(lease: Lease, isDue: boolean): boolean {
    const { draw, thing, loco, tint, conditions } = lease
    if (draw.m_isModelDirty) draw.getDrawModules() // Its conditions may have given it another model.
    if (draw.isRestless()) {
      if (!isDue) draw.updateDrawable()
      if (draw.m_row < 0 || !draw.adjustLook()) return false
    }
    if (draw.m_hidden || draw.m_hiddenByStealth || draw.getFullyObscuredByShroud() || !draw.m_instanceIsIdentity || (loco && thing.getAIUpdateInterface()?.getCurLocomotor() !== loco)) return false
    let isOther = false
    const color = draw.getTintColor(), chosen = draw.getSelectionColor(), red = (color?.X ?? 0) + (chosen?.X ?? 0), green = (color?.Y ?? 0) + (chosen?.Y ?? 0), blue = (color?.Z ?? 0) + (chosen?.Z ?? 0), opacity = draw.getEffectiveOpacity()
    if (red !== tint[0] || green !== tint[1] || blue !== tint[2] || opacity !== lease.opacity || draw.m_secondMaterialPassOpacity !== lease.glow) {
      tint[0] = red
      tint[1] = green
      tint[2] = blue
      lease.opacity = opacity
      lease.glow = draw.m_secondMaterialPassOpacity
      isOther = true
    }
    if (thing.getVeterancyLevel() !== lease.level) {
      lease.level = thing.getVeterancyLevel()
      isOther = true
    }
    if (conditions && !conditions.equals(draw.getModelConditionFlags())) {
      conditions.assign(draw.getModelConditionFlags())
      isOther = true
    }
    if (isDue) {
      if (!canBeLent(draw, thing)) return false
      const isShrouded = isUnderShroud(lease.parts[0]!.robj, draw)
      if (isShrouded !== lease.isShrouded) {
        lease.isShrouded = isShrouded
        isOther = true
      }
    }
    let isGoing = draw.isRestless()
    for (let at = 0; at < lease.parts.length; at++) {
      const part = lease.parts[at]!
      if (!this.isPartKept(part, isOther, isDue)) return false
      isGoing ||= part.module.isRecoiling()
    }
    if (!isGoing) G.TheGameClient!.m_table.touched[draw.m_row] = 0
    return true
  }
  private isPartKept(part: Part, isOther: boolean, isDue: boolean): boolean {
    const { lease: { draw, thing, isShrouded }, module, robj, goesOn } = part
    if (module.m_renderObject !== robj || robj.Is_Hidden()) return false
    if (module.m_needRecalcBoneParticleSystems) module.recalcBonesForClientParticleSystems()
    if (goesOn && (robj as HLodClass).Is_Animation_Complete()) {
      module.goOn()
      if (module.m_renderObject !== robj) return false
    }
    const state = module.m_curState
    if (state !== part.state) {
      // Another state of the same model may hold other bones, and what is hidden behind the first 32 parts has no bit in the row.
      if (!state || !module.movesAlone() || robj.Get_Num_Sub_Objects() > PARTS_WITH_A_BIT || !hasSameJoints(part, jointsOf(module, robj))) return false
      part.state = state
      isOther = true
    }
    if (module.isRecoiling()) {
      module.handleClientRecoil()
      isOther = true
    }
    const mode = modeOf(robj), hidden = robj.Get_Hidden_Parts()
    if (mode && (mode.Motion !== part.motion || mode.frameRateMultiplier !== part.pace || mode.Frame !== part.frame || mode.LastSyncTime !== part.time)) {
      if (!canPlay(robj)) return false
      part.motion = mode.Motion
      part.pace = mode.frameRateMultiplier
      part.frame = mode.Frame
      part.time = mode.LastSyncTime
      isOther = true
    }
    if (hidden !== part.hidden || (part.isMan && (module.m_shots !== part.shots || draw.m_hits !== part.hits))) {
      part.hidden = hidden
      part.shots = module.m_shots
      part.hits = draw.m_hits
      isOther = true
    }
    if (part.asks.length > 0) {
      const answers = answersOf(thing, part.asks)
      isOther ||= answers !== part.answers
      part.answers = answers
    }
    if (isDue) {
      const look = lookOfPart(robj, draw, isShrouded)
      if (!module.movesAlone() || (part.drive && !looksOfDrive(thing, module, robj, part.driveLooks))) return false
      restSpot(module, robj)
      if (look !== part.look) {
        if (robj.Get_Num_Sub_Objects() > PARTS_WITH_A_BIT) return false
        part.look = look
        isOther = true
      }
    }
    if (isOther) {
      part.goesOn = module.hasMoreToShow()
      if (!part.isOther) this.others.push(part)
      part.isOther = true
    }
    return true
  }

  /** The client has drawn this model of it, and this is its row. */
  offer(robj: RenderObjClass, draw: Drawable, row: Uint32Array, others: Uint32Array, isMan: boolean, isShrouded: boolean): void {
    if (this.isOff || !Large.on || draw.m_lease || draw.m_hidden || draw.m_hiddenByStealth || !draw.m_instanceIsIdentity || draw.getFullyObscuredByShroud() || !canPlay(robj)) return
    const thing = draw.getObject()
    if (!thing || !canBeLent(draw, thing)) return
    const offer = { robj, row: row.slice(), others: others.slice(), isMan, isShrouded }, all = this.offers.get(draw)
    if (all) all.push(offer)
    else this.offers.set(draw, [offer])
  }
  /** Behind the last row of a picture: whoever was drawn whole may be lent. */
  settle(): void {
    for (const [draw, offers] of this.offers) this.lend(draw, offers)
    this.offers.clear()
  }

  private lend(draw: Drawable, offers: readonly Offer[]): void {
    const modules = draw.getDrawModules() as W3DModelDraw[], thing = draw.getObject()!, [{ isShrouded }] = offers as [Offer]
    if (modules.reduce((count, module) => count + (module.m_renderObject ? 1 : 0), 0) !== offers.length || !modules.every(module => !module.m_renderObject || module.movesAlone())) return
    const stands = thing.isKindOf(KindOfType.KINDOF_IMMOBILE), isMan = offers.some(offer => offer.isMan)
    // Whoever has just come out of a building is not seen through it for a moment.
    if (isSeenBehind(draw) && thing.getSafeOcclusionFrame() > Math.max(G.TheGameLogic!.getFrame(), G.TheWritableGlobalData!.m_defaultOcclusionDelay + 1)) return
    const loco = thing.getAIUpdateInterface()?.getCurLocomotor() ?? null, raisesDust = !stands && modules.some(module => module instanceof W3DTankDraw || module instanceof W3DTruckDraw || module instanceof W3DTankTruckDraw)
    const color = draw.getTintColor(), chosen = draw.getSelectionColor()
    const lease: Lease = {
      id: thing.getID(), draw, thing, stands, loco, raisesDust, seen: 0, isBehind: false, parts: [], opacity: draw.getEffectiveOpacity(), glow: draw.m_secondMaterialPassOpacity, tint: [(color?.X ?? 0) + (chosen?.X ?? 0), (color?.Y ?? 0) + (chosen?.Y ?? 0), (color?.Z ?? 0) + (chosen?.Z ?? 0)],
      conditions: isMan ? draw.getModelConditionFlags().clone() : null, isShrouded, level: thing.getVeterancyLevel(),
    }
    for (const { robj, isMan } of offers) {
      const module = modules.find(module => module.m_renderObject === robj), mode = modeOf(robj), joints = module && jointsOf(module, robj)
      if (!module || !joints) return
      const needsDrive = raisesDust || joints.length > 0 || (!stands && ((loco !== null && leans(loco.getAppearance())) || module.getW3DModelDrawModuleData().m_attachToDrawableBone !== '')), drive = needsDrive ? driveOf(draw, thing, module, robj) : null
      if (needsDrive && !drive) return
      const { asks } = robj.Crate_Model as Known
      const driveLooks: DriveLooks = { maxSpeed: 0, treads: 0, canSlide: false, hasVolume: false }
      if (drive) looksOfDrive(thing, module, robj, driveLooks)
      lease.parts.push({
        lease, module, robj, number: robj.Get_Number(), state: module.m_curState!, motion: mode?.Motion ?? null, pace: mode?.frameRateMultiplier ?? 1, frame: mode?.Frame ?? 0, time: mode?.LastSyncTime ?? 0, hidden: robj.Get_Hidden_Parts(), shots: module.m_shots, hits: draw.m_hits,
        goesOn: module.hasMoreToShow(), look: lookOfPart(robj, draw, isShrouded), isMan, asks, answers: answersOf(thing, asks), drive, driveLooks, joints, isOther: false,
      })
    }
    if (!lease.parts.every((part, at) => this.calls.lend(wordsOf(part, offers[at]!)))) {
      this.calls.back(lease.id)
      return
    }
    for (const part of lease.parts) {
      restSpot(part.module, part.robj)
      const behind = this.order.findIndex(({ number }) => number > part.number)
      this.order.splice(behind < 0 ? this.order.length : behind, 0, part)
    }
    this.of.set(lease.id, lease)
    if (!stands) this.moving += lease.parts.length
    draw.m_lease = lease
    draw.setLent(true, stands)
  }

  /** What has become of them since the last picture: `Lent::patch` of rust/engine/src/lent.rs */
  private patch(): void {
    const { others } = this, words = (this.said = roomFor(this.said, others.reduce((sum, { joints }) => sum + 2 + MOTION + UNIT_WORDS + 2 * joints.length, 0))), reals = new Float32Array(words.buffer)
    let to = 0
    for (const part of others) {
      part.isOther = false
      const { lease: { draw, isShrouded }, module, robj, number, joints } = part
      if (draw.m_lease !== part.lease) continue // It was taken back meanwhile.
      words[to] = number
      putMotion(module, robj, words, reals, to + 1)
      words.set(Crate.rows!.rowOf(robj, draw, isShrouded), to + 1 + MOTION)
      const count = (to += 1 + MOTION + UNIT_WORDS)
      to++
      words[count] = 0
      if (!joints.some(({ part }) => part === BARREL)) continue
      for (let at = 0; at < joints.length; at++) {
        if (joints[at]!.part !== BARREL) continue
        words[count]!++
        words[to++] = at
        reals[to++] = -(module.getRecoil(joints[at]!.bone) ?? 0)
      }
    }
    others.length = 0
    if (to > 0) this.calls.patch(words.subarray(0, to))
  }

  /** The rows of all of them for a picture of this moment: how many, how many controls they have, and both. */
  draw(time: number): { units: number; controls: number; words: Uint32Array } | null {
    if (this.others.length > 0) this.patch()
    if (this.of.size === 0) return null
    const fresh = this.calls.draw(time), words = (this.drawn = roomFor(this.drawn, fresh.length)), units = fresh[0]!, reals = new Float32Array(words.buffer, words.byteOffset, words.length)
    words.set(fresh)
    if (units !== this.order.length) {
      // A fault of ours. The client draws all of them from the next picture on.
      console.error(`Rust draws ${units} models, and ${this.order.length} are lent.`)
      this.endAll()
      return null
    }
    for (let at = 0; at < this.order.length; at++) {
      const part = this.order[at]!
      if (!part.motion) continue
      const mode = modeOf(part.robj)!
      part.frame = mode.Frame = reals[HEAD + UNIT_WORDS * at + FRAME]!
      part.time = mode.LastSyncTime = time
    }
    if (this.isWatched) this.compare(words)
    return { units, controls: words[1]!, words: words.subarray(HEAD, fresh.length) }
  }

  /** Its models go to where they were seen last, with their turrets: somebody asks for a place on them. */
  bring(draw: Drawable): void {
    const lease = draw.m_lease as Lease | null
    if (!lease) return
    draw.catchUp()
    const reals = new Float32Array(this.drawn.buffer, this.drawn.byteOffset, this.drawn.length), halves = new Int16Array(this.drawn.buffer, this.drawn.byteOffset)
    for (const part of lease.parts) {
      const first = HEAD + UNIT_WORDS * this.order.indexOf(part)
      part.module.handleClientTurretPositioning()
      if (lease.stands || this.drawn[first + ID] !== part.number) continue // It was lent with the last picture.
      turn.Set(halves[2 * first + 8]! / 32767, halves[2 * first + 9]! / 32767, halves[2 * first + 10]! / 32767, halves[2 * first + 11]! / 32767)
      const stands = Build_Matrix3D(turn, matrix)
      stands.Scale(reals[first + SCALE]!)
      stands.Row[3] = reals[first]!
      stands.Row[7] = reals[first + 1]!
      stands.Row[11] = reals[first + 2]!
      part.robj.Set_Transform(stands)
    }
  }

  /** For whoever measures: why the client draws this one. */
  why(draw: Drawable): string {
    const thing = draw.getObject(), why = whyNot(draw, thing)
    if (why) return why
    const modules = (draw.getDrawModules() as W3DModelDraw[]).filter(module => module.m_renderObject)
    if (!modules.every(module => module.movesAlone())) return 'something of it is moving'
    if (isSeenBehind(draw) && thing!.getSafeOcclusionFrame() > G.TheGameLogic!.getFrame()) return 'it has just come out of a building'
    if (!modules.every(module => jointsOf(module, module.m_renderObject!))) return 'one of its bones moves otherwise'
    if (!modules.every(module => canPlay(module.m_renderObject!))) return 'it plays several movements, or one there and back'
    return 'it has just come'
  }

  /** For tests: each row is held against the one that the client would write now. */
  private isWatched = false
  private found: string[] = []
  differences(): string[] {
    this.isWatched = true
    return this.found.splice(0)
  }
  /** For tests: whoever is not in the picture, or has just come into it, is asked now and then only. */
  isBehind(draw: Drawable): boolean { return draw.isLent() && ((draw.m_lease as Lease).seen < 2 || (draw.m_lease as Lease).isBehind) }
  private compare(words: Uint32Array): void {
    const halves = new Int16Array(words.buffer, words.byteOffset), reals = new Float32Array(words.buffer, words.byteOffset)
    const { shown } = G.TheGameClient!.m_table
    for (const lease of this.of.values()) lease.seen = shown[lease.draw.m_row] === IN_SIGHT ? lease.seen + 1 : 0
    for (const [at, { module, robj, drive, isMan, lease: { id, thing, draw, isShrouded, stands, seen, isBehind } }] of this.order.entries()) {
      if (seen < 2 || isBehind) continue
      const first = HEAD + UNIT_WORDS * at
      const differing = (): string[] => {
        const own = Crate.rows!.rowOf(robj, draw, isShrouded), ownHalves = new Int16Array(own.buffer, own.byteOffset, 2 * UNIT_WORDS), ownReals = new Float32Array(own.buffer, own.byteOffset, UNIT_WORDS)
        const others: string[] = []
        for (let word = 0; word < UNIT_WORDS; word++) {
          if (words[first + word] === own[word] || word === CONTROLS) continue // Where the controls are is for the whole block.
          if (drive && !stands && LEANING.has(word)) continue // The client leans it when it draws it, and not before.
          if (word === TREADS && isMan && halves[2 * (first + word)] === ownHalves[2 * word] && module.getCurAnimDistanceCovered() > 0) continue // How long a step of his takes goes by his speed.
          // The places are numbers, the movement too, and turns are whole ones that may be rounded the other way.
          const isNear = word <= FRAME || word === SCALE ? Math.abs(reals[first + word]! - ownReals[word]!) < 1e-3 : word === 4 || word === 5 || word === TREADS ? [0, 1].every(half => Math.abs(halves[2 * (first + word) + half]! - ownHalves[2 * word + half]!) <= 1) : false
          if (!isNear) others.push(`${word}: ${words[first + word]} (${reals[first + word]}), by the client ${own[word]} (${ownReals[word]})`)
        }
        return others
      }
      let others = differing()
      if (others.length > 0) {
        // The client's own model may be a step behind in its turn, and nobody sees it while Rust draws: what counts is how he stands now.
        draw.catchUp()
        others = differing()
      }
      if (others.length > 0 && this.found.length < 20) this.found.push(`the row of ${id}, ${thing.getTemplate()!.getName()}, is another: ${others.join('; ')}`)
    }
  }
}

/** What `Lent::lend` of rust/engine/src/lent.rs reads. */
function wordsOf({ lease, module, robj, isMan, drive }: Part, { row, others }: Offer): Uint32Array {
  const behind = HEAD + UNIT_WORDS + MOTION, words = new Uint32Array(behind + (drive?.length ?? 0) + others.length)
  words[0] = lease.id
  words[1] = (isMan ? IS_MAN : 0) | (lease.stands ? STANDS : 0) | (drive ? DRIVES : 0) | (lease.parts.length > 1 ? IS_ONE_OF_MANY : 0)
  words.set(row, HEAD)
  putMotion(module, robj, words, new Float32Array(words.buffer), HEAD + UNIT_WORDS)
  if (drive) words.set(drive, behind)
  words.set(others, behind + (drive?.length ?? 0))
  return words
}
/** `Motion` there */
function putMotion(module: W3DModelDraw, robj: RenderObjClass, words: Uint32Array, reals: Float32Array, at: number): void {
  const mode = modeOf(robj), motion = mode?.Motion
  if (!motion) return void words.fill(0, at, at + MOTION)
  reals[at] = mode.Frame
  words[at + 1] = mode.LastSyncTime
  reals[at + 2] = motion.Get_Num_Frames()
  reals[at + 3] = motion.Get_Frame_Rate()
  reals[at + 4] = mode.frameRateMultiplier
  reals[at + 5] = mode.animDirection
  words[at + 6] = mode.AnimMode
  reals[at + 7] = module.getCurAnimDistanceCovered()
}
/** The dark spot below a soldier the crate lays onto the ground, if it can: then nobody else has to ask for it. */
const restSpot = (module: W3DModelDraw, robj: RenderObjClass): void => module.restShadows(robj.Own_Shadow instanceof W3DProjectedShadow && robj.Own_Shadow.m_isInCrate, false)
/** One movement at a time, and none there and back */
const canPlay = (robj: RenderObjClass): boolean => motionModeOf(robj) <= Animatable3DObjClass_SINGLE_ANIM && modeOf(robj)?.AnimMode !== RenderObjClass_AnimMode.ANIM_MODE_LOOP_PINGPONG
const hasSameJoints = ({ joints }: Part, now: readonly Joint[] | null): boolean => now !== null && joints.length === now.length && joints.every(({ bone, part, art }, at) => bone === now[at]!.bone && part === now[at]!.part && (part === BARREL || art === now[at]!.art))
/** What lookOf says of it, and which parts are hidden that have no bit in its row */
function lookOfPart(robj: RenderObjClass, draw: Drawable, isShrouded: boolean): string {
  let look = Crate.rows!.lookAgain(robj, draw, isShrouded)
  for (let at = PARTS_WITH_A_BIT; at < robj.Get_Num_Sub_Objects(); at++) if (robj.Get_Sub_Object(at)!.Is_Hidden()) look += ` ${at}`
  return look
}

function raiseDust({ thing, parts, loco }: Lease, framesAirborne: number): void {
  const physics = thing.getPhysics()
  if (!physics) return
  for (const { module } of parts) {
    if (module instanceof W3DTankDraw) module.raiseDust(physics)
    else if (module instanceof W3DTankTruckDraw) module.raiseDust(thing, physics, physics.getVelocityMagnitude(), framesAirborne)
    else if (module instanceof W3DTruckDraw) module.raiseDust(thing, physics, loco?.isMovingBackwards() && (module.m_frontLeftTireBone || module.m_rearLeftTireBone) ? -physics.getVelocityMagnitude() : physics.getVelocityMagnitude(), framesAirborne)
  }
}

/** A crate that only whoever has a science sees: once he sees it it is like any other. */
const isPlain = (module: W3DModelDraw): boolean => module instanceof W3DScienceModelDraw
/** What keeps Rust from drawing it, or null: one that goes by itself, or stands for good, with nothing on it that the client moves and Rust does not. */
function whyNot(draw: Drawable, thing: Thing | null): string | null {
  if (!thing) return 'it has no thing'
  if (draw.getClientUpdateModules() !== null) return 'the client has turns for it'
  if (draw.getInstanceScale() !== 1) return 'its size is its own'
  const modules = draw.getDrawModules(), stands = thing.isKindOf(KindOfType.KINDOF_IMMOBILE)
  const other = modules.find(module => !(module instanceof W3DModelDraw && (isPlain(module) || (stands ? module.doDrawModule === W3DModelDraw.prototype.doDrawModule : isDriven(module)))))
  if (other) return `its module ${other.constructor.name}`
  if (stands) return null
  // Who has no AI flies as he was thrown, and leans by nothing.
  const ai = thing.getAIUpdateInterface()
  return ai && !ai.getCurLocomotor() ? 'it has no locomotor' : null
}
const canBeLent = (draw: Drawable, thing: Thing): boolean => whyNot(draw, thing) === null
const isUnderShroud = (robj: RenderObjClass, draw: Drawable): boolean =>
  shroudStatusOf(robj, draw.getDrawableInfo(), draw, G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex()) > ObjectShroudStatus.OBJECTSHROUD_CLEAR
