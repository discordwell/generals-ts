// What the crate rust/draw gets anew for a frame: a row for each thing of the scene, how it looks beside its model (rust/draw/src/format.rs), and the light of the map (`Weather` of scene.rs).

import {
  answersOf, type Animatable3DObjClass, Animatable3DObjClass_SINGLE_ANIM, type Drawable, type DrawableInfo, G, type HAnimClass, type HTreeClass, KindOfType, looksOf, type LightClass, MAP_XY_FACTOR, type Matrix3D, ModelConditionFlags, ModelConditionFlagType, ObjectStatusTypes, PLAIN, PathfindLayerEnum, type RenderObjClass, RenderObjClass_Material_Override, type RTS3DScene, ShadowType, StealthLookType, TimeOfDay, Vector3, type W3DModelDraw, type W3DModelDrawModuleData,
  type W3DProjectedShadow, W3DVolumetricShadow, Weather,
} from '../engine/all.ts'
import { brightnessOf } from '../engine/manycolours.ts'
import { type CrateModels, HOUSES, type Known } from './cratemodels.ts'

/** `Unit::marks` */
export const MARK = { CASTS: 1, SHROUDED: 2, LIT: 4, GLOWS_ONLY: 8, HIDES: 16, SHINES_THROUGH: 32, STANDS: 64, CLEAN: 128 } as const
/** `Unit::lights` */
export const SET = { MAP: 0, INFANTRY: 1, REMEMBERED: 2 } as const
const TURN = 0, MOVE = 3, HIDE_MESH = 7
/** `Unit::hidden` */
const MESHES_WITH_A_BIT = 32
const HEAD_WORDS = 8, UNIT_WORDS = 20, CONTROL_WORDS = 2, LIGHT_WORDS = 12
const MAGIC = 0x64726102

/** What Direct3D's lights and the player's view say of it. Its shadow ends so far below it, and the sun stands so high for that at least, as a tangent. */
export interface Shown { set: number; marks: number; opacity: number; tint: readonly [number, number, number]; glow: number; reach: number; sun: number }
export interface Shine { place: readonly [number, number, number]; outer: number; diffuse: readonly [number, number, number]; inner: number; ambient: readonly [number, number, number]; number: number }

const none = [0, 0, 0] as const
/** No snow stays on what one has to find and is small, nor on what flies. Charges that somebody lays are mines too. Trees and bushes have as much as their makers have painted on them: green, yellow and red ones stand between the white. */
const CLEAN = [KindOfType.KINDOF_INFANTRY, KindOfType.KINDOF_MINE, KindOfType.KINDOF_DEMOTRAP, KindOfType.KINDOF_BOOBY_TRAP, KindOfType.KINDOF_CRATE, KindOfType.KINDOF_DRONE, KindOfType.KINDOF_AIRCRAFT, KindOfType.KINDOF_SHRUBBERY]

/** What a man does: `state` of rust/draw/src/men_play.rs, in the order of its bits */
const STATES: readonly (readonly string[])[] = [
  ['MOVING'], ['DYING'], ['EXPLODED_FLAILING'], ['EXPLODED_BOUNCING'], ['FREEFALL'], ['PARACHUTING'], ['ATTACKING'], ['PREATTACK_A', 'PREATTACK_B', 'PREATTACK_C'], ['FIRING_A', 'FIRING_B', 'FIRING_C'],
  ['BETWEEN_FIRING_SHOTS_A', 'BETWEEN_FIRING_SHOTS_B', 'BETWEEN_FIRING_SHOTS_C'], ['RELOADING_A', 'RELOADING_B', 'RELOADING_C'], ['USING_WEAPON_B'], ['USING_WEAPON_C'], [], ['RAISING_FLAG'], ['UNPACKING'], ['PACKING'], ['SPECIAL_CHEERING'],
  ['PANICKING'], ['AFLAME'], ['CLIMBING'], ['RAPPELLING'], ['REALLYDAMAGED'], ['SPLATTED'], ['CARRYING'], ['STUNNED'], ['STUNNED_FLAILING'], ['DEPLOYED'], ['ACTIVELY_CONSTRUCTING'], ['WEAPONSET_PLAYER_UPGRADE'],
]
/** Behind them: it is night on the map. */
const NIGHT = 1 << STATES.length
/** Whom the game lets stand and cheer (the crowds of its films, the angry mob now and then) has no state for it. His movement says it: each of theirs that is a cheer is called so. */
const CHEER = /_ch[a-z]$/i, CHEERS = 1 << STATES.findIndex(([name]) => name === 'SPECIAL_CHEERING')
/** Nor has it one for the parade and for who gives himself up, in the same films: their movements are called so too. */
const MARCH = /_mar$/i, MARCHES = NIGHT << 1, GIVE_UP = /_(sur|sst)$/i, GIVES_UP = 1 << STATES.findIndex(names => names.length === 0)
const toldBy = (movement: string): number => (CHEER.test(movement) ? CHEERS : MARCH.test(movement) ? MARCHES : GIVE_UP.test(movement) ? GIVES_UP : 0)
const bitsOf = STATES.map(names => names.map(name => ModelConditionFlags.getBitNames().indexOf(name)))
function statesOf(draw: Drawable): number {
  const flags = draw.getModelConditionFlags()
  return bitsOf.reduce((all, bits, state) => (bits.some(bit => flags.test(bit)) ? all | (1 << state) : all), G.TheWritableGlobalData!.m_timeOfDay === TimeOfDay.TIME_OF_DAY_NIGHT ? NIGHT : 0) >>> 0
}

const ARMED = 1 << STATES.findIndex(([name]) => name === 'WEAPONSET_PLAYER_UPGRADE')
/** What is so for all things that are drawn by the same data: asked once for each. */
function ofKind(ask: (state: W3DModelDrawModuleData['m_conditionStates'][number]) => boolean): (data: W3DModelDrawModuleData) => boolean {
  const known = new WeakMap<W3DModelDrawModuleData, boolean>()
  return data => {
    let is = known.get(data)
    if (is === undefined) known.set(data, (is = data.m_conditionStates.some(ask)))
    return is
  }
}
/** Whether the game's own picture of him is another one behind the upgrade. Some have the upgrade and go on with what they had, though others with the same model do not; and a machine that plays for all tells their enemies nothing of it. */
const showsArms = ofKind(state => state.m_conditionsYesVec.some(flags => flags.test(ModelConditionFlagType.MODELCONDITION_WEAPONSET_PLAYER_UPGRADE)))
/** Who is there for a parade wears what all wear, also while he stands. */
const goesOnParade = ofKind(state => state.m_animations.some(({ m_name }) => MARCH.test(m_name)))

/** What RTS3DScene.renderOneObject and queueForOcclusion ask a drawable for. Without one it is what a player remembers. `isShrouded`: some of the shroud lies on it. */
export function lookOf(robj: RenderObjClass, draw: Drawable | null, isShrouded: boolean): Shown {
  if (!draw) return { set: SET.REMEMBERED, marks: 0, opacity: 1, tint: none, glow: 0, reach: 0, sun: 0 }
  const tint = draw.getTintColor(), selection = draw.getSelectionColor(), opacity = draw.getEffectiveOpacity(), glow = draw.getSecondMaterialPassOpacity()
  const shadow = robj.Own_Shadow, volume = shadow instanceof W3DVolumetricShadow ? shadow : null
  const casts = shadow !== null && shadow.m_isEnabled && !shadow.m_isInvisibleEnabled && (volume !== null || takesSpot(shadow as W3DProjectedShadow, draw))
  let marks = casts ? MARK.CASTS : 0
  if (isShrouded) marks |= MARK.SHROUDED
  if (draw.getReceivesDynamicLights()) marks |= MARK.LIT
  if (glow !== 0 && draw.getStealthLook() === StealthLookType.STEALTHLOOK_VISIBLE_DETECTED) marks |= MARK.GLOWS_ONLY
  if (opacity === 1 && draw.isKindOf(KindOfType.KINDOF_STRUCTURE) && !draw.getObject()?.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) marks |= MARK.STANDS
  if (CLEAN.some(kind => draw.isKindOf(kind))) marks |= MARK.CLEAN
  const data = G.TheWritableGlobalData!
  if (data.m_enableBehindBuildingMarkers && G.TheGameLogic!.getShowBehindBuildingMarkers()) {
    if (draw.isKindOf(KindOfType.KINDOF_STRUCTURE)) marks |= opacity === 1 ? MARK.HIDES : 0
    // Whoever has just come out of a building is not seen through it.
    else if (isSeenBehind(draw) && (draw.getObject()?.getSafeOcclusionFrame() ?? Infinity) <= Math.max(G.TheGameLogic!.getFrame(), data.m_defaultOcclusionDelay + 1)) marks |= MARK.SHINES_THROUGH
  }
  return {
    set: draw.isKindOf(KindOfType.KINDOF_INFANTRY) ? SET.INFANTRY : SET.MAP, marks, opacity, glow, reach: casts ? volume?.getReach() ?? 0 : 0, sun: volume?.getShadowLengthScale() ?? 0,
    tint: tint || selection ? [(tint?.X ?? 0) + (selection?.X ?? 0), (tint?.Y ?? 0) + (selection?.Y ?? 0), (tint?.Z ?? 0) + (selection?.Z ?? 0)] : none,
  }
}
/** The crate lays the dark spot below a soldier onto the ground, but not onto a bridge, and it reaches over 5 cells at most (`SPOT_ACROSS` of shader.rs). */
function takesSpot(spot: W3DProjectedShadow, draw: Drawable): boolean {
  const { m_decalSizeX: long, m_decalSizeY: wide, m_decalOffsetU: along, m_decalOffsetV: across } = spot
  const reach = Math.sqrt(long * long + wide * wide) / 2 + Math.sqrt((long * along) ** 2 + (wide * across) ** 2)
  spot.m_isInCrate = G.TheWritableGlobalData!.m_useShadowDecals && draw.getTemplate()!.getShadowType() === ShadowType.SHADOW_DECAL && reach <= 2 * MAP_XY_FACTOR &&
    (draw.getObject()?.getLayer() ?? PathfindLayerEnum.LAYER_GROUND) === PathfindLayerEnum.LAYER_GROUND
  return spot.m_isInCrate
}

/** Whether it is seen through a building when it stands behind one. */
export const isSeenBehind = (draw: Drawable): boolean =>
  draw.isKindOf(KindOfType.KINDOF_SCORE) || draw.isKindOf(KindOfType.KINDOF_SCORE_CREATE) || draw.isKindOf(KindOfType.KINDOF_SCORE_DESTROY) || draw.isKindOf(KindOfType.KINDOF_MP_COUNT_FOR_VICTORY)

interface Moving { CurMotionMode: number; ModeAnim: { Motion: HAnimClass | null }; Compute_Current_Frame(): number }

/** Build_Quaternion of a matrix that makes larger too, four numbers of 16 bits. Thousands of these are written for a picture. */
function writeTurn(Row: Float32Array, scale: number, to: Int16Array, at: number): void {
  const k = 32767 / scale, a = Row[0]! * k, e = Row[5]! * k, i = Row[10]! * k, sum = a + e + i
  // Each sum is four squares times 32767; the largest of them is the safest to divide by.
  let x = 32767 + a - e - i, y = 32767 - a + e - i, z = 32767 - a - e + i, w = 32767 + sum
  const yz = (Row[9]! - Row[6]!) * k, xz = (Row[2]! - Row[8]!) * k, xy = (Row[4]! - Row[1]!) * k, most = Math.max(x, y, z, w)
  if (most === w) [x, y, z] = [yz, xz, xy]
  else if (most === x) [y, z, w] = [(Row[1]! + Row[4]!) * k, (Row[2]! + Row[8]!) * k, yz]
  else if (most === y) [x, z, w] = [(Row[1]! + Row[4]!) * k, (Row[6]! + Row[9]!) * k, xz]
  else [x, y, w] = [(Row[2]! + Row[8]!) * k, (Row[6]! + Row[9]!) * k, xy]
  const s = 0.5 * Math.sqrt(32767 / most)
  to[at] = x * s
  to[at + 1] = y * s
  to[at + 2] = z * s
  to[at + 3] = w * s
}

const NOTHING = new Uint32Array(0)
/** An array that is taken again and again, and only grows. A new one for each frame would bring the garbage collector, which goes over the whole game. */
export const roomFor = (words: Uint32Array, count: number): Uint32Array => (words.length >= count ? words : new Uint32Array(Math.ceil(1.5 * count)))

/** A list of words that grows. */
class List {
  f32 = new Float32Array(1 << 14)
  u32 = new Uint32Array(this.f32.buffer)
  i16 = new Int16Array(this.f32.buffer)
  length = 0
  room(words: number): number {
    const at = this.length
    this.length += words
    if (this.length > this.u32.length) {
      const more = new Uint32Array(2 * this.length)
      more.set(this.u32)
      this.u32 = more
      this.f32 = new Float32Array(more.buffer)
      this.i16 = new Int16Array(more.buffer)
    }
    return at
  }
}

const lightNumbers = new WeakMap<LightClass, number>()
let lightsSeen = 0
/** By it the crate knows a light again in the next frame, and it grows and fades in each picture. */
export function numberOfLight(light: LightClass): number {
  let number = lightNumbers.get(light)
  if (number === undefined) lightNumbers.set(light, (number = ++lightsSeen))
  return number
}

/** Writes one block for each frame. */
export class RowWriter {
  private readonly models: CrateModels
  private readonly units = new List()
  private readonly controls = new List()
  private readonly lights = new List()

  constructor(models: CrateModels) { this.models = models }

  begin(): void { this.units.length = this.controls.length = this.lights.length = 0 }

  /** `id` is a number that no other thing ever gets, and rows come in the order of these. */
  add(robj: RenderObjClass, known: Known, id: number, { set, marks, opacity, tint, glow, reach, sun }: Shown, draw: Drawable | null = null): void {
    const { models } = this, moving = robj as unknown as Moving, { tree } = known
    const at = this.units.room(UNIT_WORDS), { f32, u32, i16 } = this.units
    const { Row } = robj.Get_Transform()
    const scale = Math.sqrt(Row[0]! * Row[0]! + Row[4]! * Row[4]! + Row[8]! * Row[8]!) || 1
    const motion = tree && moving.CurMotionMode === Animatable3DObjClass_SINGLE_ANIM ? moving.ModeAnim.Motion : null
    f32[at] = Row[3]!
    f32[at + 1] = Row[7]!
    f32[at + 2] = Row[11]!
    f32[at + 3] = motion ? moving.Compute_Current_Frame() : 0
    writeTurn(Row, scale, i16, 2 * at + 8)
    u32[at + 6] = known.look! | (models.animation(known, motion) << 16)
    let hidden = known.others.length > 0 ? known.others[robj.Get_LOD_Level()]! : 0
    if (tree) hidden |= robj.Get_Hidden_Parts()
    u32[at + 7] = hidden
    for (let i = 0; i < 3; i++) i16[2 * at + 16 + i] = tint[i]! * 8192
    i16[2 * at + 19] = Math.round(opacity * 65535)
    for (let i = 0; i < 2; i++) {
      const part = known.treads[i]!, data = part < 0 ? null : (tree ? robj.Get_Sub_Object(part)! : robj).Get_User_Data()
      i16[2 * at + 20 + i] = data instanceof RenderObjClass_Material_Override ? Math.round(data.customUVOffset.X * 65536) : 0
    }
    u32[at + 11] = (models.house(robj.Get_ObjectColor()) | (set << 8) | (Math.round(glow * 255) << 16) | (marks << 24)) >>> 0
    u32[at + 12] = id
    u32[at + 13] = 0
    const first = this.controls.length / CONTROL_WORDS
    if (known.isControlled) this.hold((robj as Animatable3DObjClass).Get_HTree()!) // `tree` is that of the first one of its kind.
    if (tree) for (let i = MESHES_WITH_A_BIT; i < known.parts; i++) if (robj.Get_Sub_Object(i)!.Is_Hidden()) this.move(i, HIDE_MESH, 0)
    u32[at + 14] = ((first << 8) | (this.controls.length / CONTROL_WORDS - first)) >>> 0
    f32[at + 15] = scale
    f32[at + 16] = reach
    f32[at + 17] = sun
    const thing = draw?.getObject(), info = robj.Get_User_Data() as DrawableInfo | null
    if (thing && info) info.m_looks = looksOf(thing)
    u32[at + 18] = info?.m_looks ?? 0
    if (thing && info) info.m_answers = answersOf(thing, known.asks)
    u32[at + 19] = info?.m_answers ?? 0
    if (known.isMan && draw) this.did(at, robj, draw, motion)
  }
  /** What lies on the map and is no thing. It has the light of the map, and is not turned. Of its model in the crate nothing is seen but ours: all its parts are hidden. */
  lay(look: number, id: number, place: readonly [number, number, number], marks: number, reach: number): void {
    const at = this.units.room(UNIT_WORDS), { f32, u32, i16 } = this.units
    u32.fill(0, at, at + UNIT_WORDS)
    f32.set(place, at)
    i16[2 * at + 11] = 32767
    u32[at + 6] = look
    u32[at + 7] = 0xffffffff
    i16[2 * at + 19] = 65535
    u32[at + 11] = ((SET.MAP << 8) | (marks << 24)) >>> 0
    u32[at + 12] = id
    f32[at + 15] = 1
    f32[at + 16] = reach
  }
  /** What `add` has written last, and its controls */
  get last(): { row: Uint32Array; controls: Uint32Array } {
    const row = this.units.u32.subarray(this.units.length - UNIT_WORDS, this.units.length)
    return { row, controls: this.controls.u32.subarray(CONTROL_WORDS * (row[14]! >>> 8), this.controls.length) }
  }

  private hold(tree: HTreeClass): void {
    const pivots = this.models.pivots(tree)
    // The original never asks whether the root is held.
    for (const bone of tree.Held_Bones) this.control(bone, pivots[bone]!.CapTransform)
  }
  /** A bone is moved, then turned about z, y and x. Nearly always it is one of these. */
  private control(bone: number, { Row }: Matrix3D): void {
    for (let axis = 0; axis < 3; axis++) if (Row[4 * axis + 3] !== 0) this.move(bone, MOVE + axis, Row[4 * axis + 3]!)
    if (Row[4] !== 0 || Row[0]! < 0) this.move(bone, TURN + 2, Math.atan2(Row[4]!, Row[0]!))
    if (Row[8] !== 0) this.move(bone, TURN + 1, Math.asin(Math.max(-1, Math.min(1, -Row[8]!))))
    if (Row[9] !== 0 || Row[10]! < 0) this.move(bone, TURN, Math.atan2(Row[9]!, Row[10]!))
  }
  private move(bone: number, kind: number, amount: number): void {
    const at = this.controls.room(CONTROL_WORDS)
    this.controls.u32[at] = bone | (kind << 16)
    this.controls.f32[at + 1] = amount
  }

  light({ place, outer, diffuse, inner, ambient, number }: Shine): void {
    const at = this.lights.room(LIGHT_WORDS)
    this.lights.f32.set([...place, outer, ...diffuse, inner, ...ambient, number], at)
  }

  get count(): number { return this.units.length / UNIT_WORDS }

  /** For one of our own men other numbers stand in the places of tracks and of the shadow's volume, which he has not: `Unit::did` of format.rs. */
  private did(at: number, robj: RenderObjClass, draw: Drawable, motion: HAnimClass | null): void {
    const { u32, i16 } = this.units, pace = (robj as unknown as { ModeAnim?: { frameRateMultiplier: number } }).ModeAnim?.frameRateMultiplier ?? 1
    const model = draw.getDrawModules().find(module => (module as W3DModelDraw).getRenderObject?.() === robj) as W3DModelDraw | undefined
    i16[2 * at + 20] = ((model?.m_shots ?? 0) & 255) | ((draw.m_hits & 255) << 8)
    // How long the logic wants it to last, where it does not leave that to the movement
    i16[2 * at + 21] = motion && pace !== 1 ? Math.min(65535, Math.round((100 * motion.Get_Num_Frames()) / (motion.Get_Frame_Rate() * pace))) : 0
    const states = statesOf(draw), isArmed = (states & ARMED) !== 0 && model !== undefined && showsArms(model.getW3DModelDrawModuleData())
    u32[at + 16] = ((isArmed ? states : states & ~ARMED) | (motion ? toldBy(motion.Get_Name()) : 0)) >>> 0
    u32[at + 17] = draw.getID()
    if (model && goesOnParade(model.getW3DModelDrawModuleData())) u32[at + 18]! |= PLAIN
  }

  private block = NOTHING
  /** `others`: rows that somebody else has made, in the same order, and behind them their controls. `logic`: the frame of the logic. What comes out is good until the next block. */
  end(frame: number, clock = 0, others: { units: number; controls: number; words: Uint32Array } | null = null, logic = 0): Uint32Array {
    const { units, controls, lights } = this, more = others?.words ?? NOTHING
    const block = (this.block = roomFor(this.block, HEAD_WORDS + units.length + more.length + controls.length + lights.length)), count = units.length / UNIT_WORDS + (others?.units ?? 0)
    block.set([MAGIC, frame, count, controls.length / CONTROL_WORDS + (others?.controls ?? 0), lights.length / LIGHT_WORDS, clock, logic])
    const end = UNIT_WORDS * (others?.units ?? 0), behind = (controls.length / CONTROL_WORDS) << 8
    let at = HEAD_WORDS
    for (let own = 0, other = 0; own < units.length || other < end; at += UNIT_WORDS) {
      const isOwn = other === end || (own < units.length && units.u32[own + 12]! < more[other + 12]!), from = isOwn ? units.u32 : more, first = isOwn ? own : other
      for (let word = 0; word < UNIT_WORDS; word++) block[at + word] = from[first + word]!
      if (isOwn) own += UNIT_WORDS
      else {
        block[at + 14] = block[at + 14]! + behind
        other += UNIT_WORDS
      }
    }
    for (const words of [controls.u32.subarray(0, controls.length), more.subarray(end), lights.u32.subarray(0, lights.length)]) {
      block.set(words, at)
      at += words.length
    }
    return block.subarray(0, at)
  }
}

/** `Weather` of scene.rs: the lights of the map for all, for soldiers and for what is only remembered, and the colours of the players. */
/** With more than eight players the stripe of colour that a unit has is not enough to tell whose it is, so some of it lies softly on all of the unit: this much (`houses` of rust/draw/src/shader.rs). */
const WASH = 0.45
export function washNow(): number {
  // A mission has sides for what its scripts do, often more than eight, and its units have the colours of the files.
  if (G.TheGameLogic!.isInSinglePlayerGame() || G.TheGameLogic!.isInShellGame()) return 0
  const players = G.ThePlayerList!
  let playing = 0
  for (let i = 0; i < players.getPlayerCount(); i++) { const player = players.getNthPlayer(i)!; if (player.isPlayableSide() && !player.isPlayerObserver()) playing++ }
  return playing > 8 ? WASH : 0
}

export function weather(scene: RTS3DScene, palette: readonly number[], wash = 0): Float32Array {
  const words = new Float32Array(4 * (3 * 7 + HOUSES + 3))
  const inside = scene as unknown as { m_globalLight: (LightClass | null)[]; m_infantryLight: LightClass[]; m_numGlobalLights: number }
  const data = G.TheWritableGlobalData!
  const fogged = data.m_fogAlpha / data.m_clearAlpha
  const [colour, ray] = [new Vector3(), new Vector3()]
  const sets = [[inside.m_globalLight, 1], [inside.m_infantryLight, 1], [inside.m_globalLight, fogged]] as const
  sets.forEach(([lights, share], set) => {
    const at = 4 * 7 * set
    const ambient = scene.Get_Ambient_Light()
    const shine = [ambient.X * share, ambient.Y * share, ambient.Z * share]
    for (let i = 0; i < Math.min(3, inside.m_numGlobalLights); i++) {
      const light = lights[i]!
      light.Get_Diffuse(colour)
      light.Get_Transform().Get_Z_Vector(ray)
      ray.Normalize() // The files give it any length.
      const isBlack = Math.max(colour.X, colour.Y, colour.Z) * share < 0.05 // LightEnvironmentClass.Add_Light leaves it out, but for who has a tint, which comes on top of it (`shine` of frame.rs).
      words.set([-ray.X, -ray.Y, -ray.Z, 0], at + 4 * i)
      words.set([colour.X * share, colour.Y * share, colour.Z * share, isBlack ? 0 : 1], at + 4 * (3 + i))
      if (isBlack) continue
      light.Get_Ambient(colour)
      ;[colour.X, colour.Y, colour.Z].forEach((value, k) => (shine[k]! += value * share))
    }
    words.set([...shine, set === 1 ? data.m_timeOfDay : data.m_timeOfDay === TimeOfDay.TIME_OF_DAY_NIGHT ? 1 : 0], at + 4 * 6)
  })
  words[3] = data.m_weather === Weather.WEATHER_SNOWY ? 1 : 0
  palette.forEach((colour, i) => words.set([((colour >> 16) & 255) / 255, ((colour >> 8) & 255) / 255, (colour & 255) / 255, i === 0 ? wash : brightnessOf(colour)], 4 * (21 + i)))
  const shade = G.TheW3DShadowManager!.getShadowColor()
  words.set([((shade >> 16) & 255) / 255, ((shade >> 8) & 255) / 255, (shade & 255) / 255, 1], 4 * (21 + HOUSES))
  const sun = G.TheW3DShadowManager!.getLightPosWorld(0)
  words.set([sun.X, sun.Y, sun.Z, data.m_occludedLuminanceScale], 4 * (22 + HOUSES))
  const shroud = G.TheTerrainRenderObject!.getShroud()
  if (shroud) {
    // projectShroud of w3dshadermanager.ts: a point of it has no cell before the first one.
    const [wide, high] = [shroud.getCellWidth(), shroud.getCellHeight()]
    words.set([shroud.getDrawOriginX() - wide, shroud.getDrawOriginY() - high, 1 / (wide * shroud.getTextureWidth()), 1 / (high * shroud.getTextureHeight())], 4 * (23 + HOUSES))
  }
  return words
}
