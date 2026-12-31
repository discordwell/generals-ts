// What the crate rust/draw gets anew for a frame: a row for each thing of the scene, how it looks beside its model (rust/draw/src/format.rs), and the light of the map (`Weather` of scene.rs).

import {
  Animatable3DObjClass_SINGLE_ANIM, Build_Quaternion, G, type HAnimClass, type HTreeClass, type LightClass, Matrix3D, type RenderObjClass, RenderObjClass_Material_Override, type RTS3DScene, Vector3,
} from '../engine/all.ts'
import type { CrateModels, Known } from './cratemodels.ts'

/** `Unit::marks` */
export const MARK = { CASTS: 1, SHROUDED: 2, LIT: 4 } as const
/** `Unit::lights` */
export const SET = { MAP: 0, INFANTRY: 1, REMEMBERED: 2 } as const
const TURN = 0, MOVE = 3
const HEAD_WORDS = 8, UNIT_WORDS = 20, CONTROL_WORDS = 2, LIGHT_WORDS = 12
const MAGIC = 0x64726102

/** What Direct3D's lights and the player's view say of it. Its shadow ends so far below it, and the sun stands so high for that at least, as a tangent. */
export interface Shown { set: number; marks: number; opacity: number; tint: readonly [number, number, number]; glow: number; reach: number; sun: number }
export interface Shine { place: readonly [number, number, number]; outer: number; diffuse: readonly [number, number, number]; inner: number; ambient: readonly [number, number, number] }

interface Moving { CurMotionMode: number; ModeAnim: { Motion: HAnimClass | null }; Compute_Current_Frame(): number }

const unscaled = new Matrix3D(true)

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

/** Writes one block for each frame. */
export class RowWriter {
  private readonly models: CrateModels
  private readonly units = new List()
  private readonly controls = new List()
  private readonly lights = new List()

  constructor(models: CrateModels) { this.models = models }

  begin(): void { this.units.length = this.controls.length = this.lights.length = 0 }

  /** `id` is a number that no other thing ever gets, and rows come in the order of these. */
  add(robj: RenderObjClass, known: Known, id: number, { set, marks, opacity, tint, glow, reach, sun }: Shown): void {
    const { models } = this, moving = robj as unknown as Moving, { tree } = known
    const at = this.units.room(UNIT_WORDS), { f32, u32, i16 } = this.units
    const { Row } = robj.Get_Transform()
    const scale = Math.hypot(Row[0]!, Row[4]!, Row[8]!) || 1
    for (let i = 0; i < 12; i++) unscaled.Row[i] = i % 4 === 3 ? 0 : Row[i]! / scale
    const { X, Y, Z, W } = Build_Quaternion(unscaled)
    const motion = tree && moving.CurMotionMode === Animatable3DObjClass_SINGLE_ANIM ? moving.ModeAnim.Motion : null
    f32[at] = Row[3]!
    f32[at + 1] = Row[7]!
    f32[at + 2] = Row[11]!
    f32[at + 3] = motion ? moving.Compute_Current_Frame() : 0
    i16[2 * at + 8] = X * 32767
    i16[2 * at + 9] = Y * 32767
    i16[2 * at + 10] = Z * 32767
    i16[2 * at + 11] = W * 32767
    u32[at + 6] = known.look! | (models.animation(known, motion) << 16)
    let hidden = known.others.length > 0 ? known.others[robj.Get_LOD_Level()]! : 0
    if (tree) for (let i = 0; i < known.parts && i < 32; i++) if (robj.Get_Sub_Object(i)!.Is_Hidden()) hidden |= 1 << i
    u32[at + 7] = hidden
    for (let i = 0; i < 3; i++) i16[2 * at + 16 + i] = tint[i]! * 8192
    i16[2 * at + 19] = Math.round(opacity * 65535)
    for (let i = 0; i < 2; i++) {
      const part = known.treads[i]!, data = part < 0 ? null : (tree ? robj.Get_Sub_Object(part)! : robj).Get_User_Data()
      i16[2 * at + 20 + i] = data instanceof RenderObjClass_Material_Override ? Math.round(data.customUVOffset.X * 65536) : 0
    }
    u32[at + 11] = (Math.max(0, models.house(robj.Get_ObjectColor())) | (set << 8) | (Math.round(glow * 255) << 16) | (marks << 24)) >>> 0
    u32[at + 12] = id
    u32[at + 13] = 0
    const first = this.controls.length / CONTROL_WORDS
    if (known.isControlled) this.hold(tree!)
    u32[at + 14] = ((first << 8) | (this.controls.length / CONTROL_WORDS - first)) >>> 0
    f32[at + 15] = scale
    f32[at + 16] = reach
    f32[at + 17] = sun
  }

  private hold(tree: HTreeClass): void {
    const pivots = this.models.pivots(tree)
    // The original never asks whether the root is held.
    for (let bone = 1; bone < pivots.length; bone++) if (pivots[bone]!.IsCaptured) this.control(bone, pivots[bone]!.CapTransform)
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

  light({ place, outer, diffuse, inner, ambient }: Shine): void {
    const at = this.lights.room(LIGHT_WORDS)
    this.lights.f32.set([...place, outer, ...diffuse, inner, ...ambient, 0], at)
  }

  get count(): number { return this.units.length / UNIT_WORDS }

  end(frame: number): Uint32Array {
    const { units, controls, lights } = this
    const block = new Uint32Array(HEAD_WORDS + units.length + controls.length + lights.length)
    block.set([MAGIC, frame, units.length / UNIT_WORDS, controls.length / CONTROL_WORDS, lights.length / LIGHT_WORDS])
    let at = HEAD_WORDS
    for (const { u32, length } of [units, controls, lights]) {
      block.set(u32.subarray(0, length), at)
      at += length
    }
    return block
  }
}

/** `Weather` of scene.rs: the lights of the map for all, for soldiers and for what is only remembered, and the colours of the players. */
export function weather(scene: RTS3DScene, palette: readonly number[]): Float32Array {
  const words = new Float32Array(4 * (3 * 7 + 16 + 3))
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
      if (Math.max(colour.X, colour.Y, colour.Z) * share < 0.05) continue // LightEnvironmentClass.Add_Light
      light.Get_Transform().Get_Z_Vector(ray)
      ray.Normalize() // The files give it any length.
      words.set([-ray.X, -ray.Y, -ray.Z, 0], at + 4 * i)
      words.set([colour.X * share, colour.Y * share, colour.Z * share, 1], at + 4 * (3 + i))
      light.Get_Ambient(colour)
      ;[colour.X, colour.Y, colour.Z].forEach((value, k) => (shine[k]! += value * share))
    }
    words.set(shine, at + 4 * 6)
  })
  palette.forEach((colour, i) => words.set([((colour >> 16) & 255) / 255, ((colour >> 8) & 255) / 255, (colour & 255) / 255, 1], 4 * (21 + i)))
  const shade = G.TheW3DShadowManager!.getShadowColor()
  words.set([((shade >> 16) & 255) / 255, ((shade >> 8) & 255) / 255, (shade & 255) / 255, 1], 4 * 37)
  const sun = G.TheW3DShadowManager!.getLightPosWorld(0)
  words.set([sun.X, sun.Y, sun.Z, 0], 4 * 38)
  const shroud = G.TheTerrainRenderObject!.getShroud()
  if (shroud) {
    // projectShroud of w3dshadermanager.ts: a point of it has no cell before the first one.
    const [wide, high] = [shroud.getCellWidth(), shroud.getCellHeight()]
    words.set([shroud.getDrawOriginX() - wide, shroud.getDrawOriginY() - high, 1 / (wide * shroud.getTextureWidth()), 1 / (high * shroud.getTextureHeight())], 4 * 39)
  }
  return words
}
