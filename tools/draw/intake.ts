// Models, their pictures and what is seen of a unit out of the TypeScript engine, for a trial and for comparing pictures: src/browser/cratemodels.ts without the tape of the game.

import type { Animatable3DObjClass, HAnimClass, HTreeClass, Matrix3D, RenderObjClass, TextureClass } from '../../src/engine/all.ts'
import { CrateModels, type Known, type OwnAddress } from '../../src/browser/cratemodels.ts'
import type { Skin } from '../../src/rust/drawing.ts'
import { IdleCard } from '../idlecard.ts'

type EngineType = typeof import('../../src/engine/all.ts')

/** Of a unit: src/format.rs */
const TURN = 0, MOVE = 3, HIDE_MESH = 7
export const UNIT_WORDS = 20
export const UNIT_CASTS = 1
const MESHES_WITH_A_BIT = 32

/** Numbers of a row, for whoever writes a frame. */
export interface UnitRow {
  place: [number, number, number]
  turn: [number, number, number, number]
  scale: number
  look: number
  animation: number
  frame: number
  hidden: number
  treads: [number, number]
  house: number
  controls: { bone: number; kind: number; amount: number }[]
}

/** How a unit is seen at the moment, whatever its model. */
export interface UnitLook {
  set?: number
  marks?: number
  opacity?: number
  tint?: readonly number[]
  glow?: number
  /** How far below it its shadow ends, and how high the sun stands for that at least */
  reach?: number
  sun?: number
  /** What one of our own men does, `Did` of format.rs: it stands in the places of his tracks and of those two. */
  did?: { states: number; shots: number; lasts: number; number: number }
  /** By which it differs from others of its kind (src/formats/traits.ts), and above its bits the rank */
  outfit?: number
  /** `Unit::answers` of rust/draw/src/format.rs */
  answers?: number
}

/** `Light` of format.rs */
export interface ShotLight {
  place: readonly number[]
  outer: number
  diffuse: readonly number[]
  inner: number
  ambient: readonly number[]
}

/** What went into the textures of WebGL. The engine lets its own copy go as soon as the card has it, so this has to watch from the beginning. */
export class KeptTextures {
  private readonly kept = new Map<WebGLTexture, { internal: number; width: number; height: number; levels: { format: number; type: number; bytes: Uint8Array }[] }>()

  constructor(gl: WebGL2RenderingContext) {
    const functions = gl as unknown as Record<string, (...words: any[]) => unknown>
    const watch = (name: string, look: (...words: any[]) => void): void => {
      const own = functions[name]!
      functions[name] = function (this: unknown, ...words) {
        look(...words)
        return own.apply(gl, words)
      }
    }
    let bound: WebGLTexture | null = null
    const put = (level: number, format: number, type: number, x: number, y: number, width: number, height: number, data: ArrayBufferView | null, whole: Uint8Array | null): void => {
      const texture = bound && this.kept.get(bound)
      if (!texture || !data) return
      const from = new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
      const [full, high] = [Math.max(1, texture.width >> level), Math.max(1, texture.height >> level)]
      if (whole) return void (texture.levels[level] = { format, type, bytes: from.slice() })
      const size = type === gl.UNSIGNED_BYTE ? 4 : 2
      const kept = (texture.levels[level] ??= { format, type, bytes: new Uint8Array(full * high * size) })
      for (let row = 0; row < height; row++) kept.bytes.set(from.subarray(row * width * size, (row + 1) * width * size), ((y + row) * full + x) * size)
    }
    watch('bindTexture', (target, texture) => { if (target === gl.TEXTURE_2D) bound = texture })
    watch('texStorage2D', (target, _levels, internal, width, height) => { if (target === gl.TEXTURE_2D && bound) this.kept.set(bound, { internal, width, height, levels: [] }) })
    watch('texSubImage2D', (target, level, x, y, width, height, format, type, data) => { if (target === gl.TEXTURE_2D && ArrayBuffer.isView(data)) put(level, format, type, x, y, width, height, data, null) })
    watch('compressedTexSubImage2D', (target, level, x, y, width, height, _format, data) => { if (target === gl.TEXTURE_2D) put(level, 0, 0, x, y, width, height, data, data) })
  }
  of(texture: WebGLTexture) { return this.kept.get(texture) ?? null }
}

/** A canvas that nobody sees, for an engine of which only the models and their pictures are wanted. */
export function keepingCard(width: number, height: number): { canvas: OffscreenCanvas; textures: KeptTextures } {
  const { gl } = new IdleCard()
  // The bytes of the pictures are wanted, so their formats have to have WebGL's own numbers.
  Object.assign(gl, {
    TEXTURE_2D: 0x0de1, UNSIGNED_BYTE: 0x1401, RGBA: 0x1908, RGB: 0x1907, RGBA8: 0x8058, RGB565: 0x8d62, RGB5_A1: 0x8057, RGBA4: 0x8056, UNSIGNED_SHORT_5_6_5: 0x8363, UNSIGNED_SHORT_5_5_5_1: 0x8034,
    UNSIGNED_SHORT_4_4_4_4: 0x8033,
    getExtension: (name: string) => (name === 'WEBGL_compressed_texture_s3tc' ? { COMPRESSED_RGBA_S3TC_DXT1_EXT: 0x83f1, COMPRESSED_RGBA_S3TC_DXT3_EXT: 0x83f2, COMPRESSED_RGBA_S3TC_DXT5_EXT: 0x83f3 } : null),
  })
  const textures = new KeptTextures(gl)
  return { canvas: { width, height, getContext: () => gl, addEventListener() {}, removeEventListener() {} } as unknown as OffscreenCanvas, textures }
}

export interface SkinSink {
  addModel(words: Uint32Array): number
  addAnimation(model: number, poses: Float32Array): number
  addSkin(number: number, skin: Skin): void
}

export class Intake extends CrateModels {
  protected readonly Engine: EngineType
  private readonly textures: KeptTextures

  constructor(Engine: EngineType, textures: KeptTextures, palette: readonly number[], sink: SkinSink, ours?: ReadonlyMap<string, OwnAddress>) {
    super(palette, {
      addModel: words => sink.addModel(words), addAnimation: (model, poses) => sink.addAnimation(model, poses),
      addSkin: (number, layers, filters) => {
        const skin = this.pack(layers, filters)
        if (skin) sink.addSkin(number, skin)
        return skin !== null
      },
    }, ours)
    this.Engine = Engine
    this.textures = textures
  }

  private drawable(robj: RenderObjClass) { return (robj.Get_User_Data() as import('../../src/engine/all.ts').DrawableInfo | null)?.m_drawable ?? null }
  /** Whether it throws a shadow, or has a dark spot below it instead. */
  casts(robj: RenderObjClass): boolean {
    const { SHADOW_DECAL, SHADOW_VOLUME } = this.Engine.ShadowType
    const type = this.drawable(robj)?.getTemplate()?.getShadowType()
    return type === SHADOW_VOLUME || type === SHADOW_DECAL
  }

  protected pack(layers: TextureClass[], filters: readonly number[]): Skin | null {
    const pictures = layers.map(texture => {
      const plane = texture.Peek_D3D_Texture() as unknown as { ready(): WebGLTexture } | null
      return plane && this.textures.of(plane.ready())
    })
    const first = pictures[0]
    if (!first || pictures.some(picture => !picture || picture.internal !== first.internal || picture.levels.length !== first.levels.length)) return null
    const pieces = first.levels.flatMap((_, level) => pictures.map(picture => picture!.levels[level]!.bytes))
    const bytes = new Uint8Array(pieces.reduce((sum, piece) => sum + piece.length, 0))
    pieces.reduce((at, piece) => (bytes.set(piece, at), at + piece.length), 0)
    const [minFilter, magFilter, wrapU, wrapV] = filters as [number, number, number, number]
    return {
      width: first.width, height: first.height, levels: first.levels.length, layers: layers.length, internal: first.internal, format: first.levels[0]!.format, type: first.levels[0]!.type, bytes, minFilter, magFilter, wrapU, wrapV,
    }
  }

  framesOf(robj: RenderObjClass): number { return robj.Peek_Animation()?.Get_Num_Frames() ?? 1 }

  /** All that is seen of an object of the scene. Null for what is no model. */
  row(robj: RenderObjClass): UnitRow | null {
    const { Engine } = this
    const known = this.know(robj, this.drawable(robj)?.getTemplate() ?? null)
    if (known.look === null) return null
    const { Row } = robj.Get_Transform()
    const scale = Math.hypot(Row[0]!, Row[4]!, Row[8]!) || 1
    const unscaled = new Engine.Matrix3D(true)
    for (let i = 0; i < 12; i++) unscaled.Row[i] = i % 4 === 3 ? 0 : Row[i]! / scale
    const { X, Y, Z, W } = Engine.Build_Quaternion(unscaled)
    const { CurMotionMode, ModeAnim } = robj as unknown as { CurMotionMode?: number; ModeAnim?: { Motion: HAnimClass | null } }
    const motion = CurMotionMode === Engine.Animatable3DObjClass_SINGLE_ANIM ? ModeAnim!.Motion : null
    const frame = motion ? (robj as unknown as { Compute_Current_Frame(): number }).Compute_Current_Frame() : 0
    const controls: UnitRow['controls'] = []
    const tree = (robj as Animatable3DObjClass).Get_HTree?.() ?? null
    // The original never asks whether the root is held.
    if (tree && known.isControlled) this.pivots(tree).forEach((pivot, bone) => { if (bone > 0 && pivot.IsCaptured) this.control(controls, bone, pivot.CapTransform) })
    let hidden = 0
    if (tree) {
      for (let i = 0; i < robj.Get_Num_Sub_Objects(); i++) {
        if (!robj.Get_Sub_Object(i)!.Is_Hidden()) continue
        if (i < MESHES_WITH_A_BIT) hidden |= 1 << i
        else controls.push({ bone: i, kind: HIDE_MESH, amount: 0 })
      }
    }
    const treadOf = (number: number): number => {
      const data = number < 0 ? null : robj.Get_Sub_Object(number)?.Get_User_Data()
      return data instanceof Engine.RenderObjClass_Material_Override ? data.customUVOffset.X : 0
    }
    return {
      place: [Row[3]!, Row[7]!, Row[11]!], turn: [X, Y, Z, W], scale, look: known.look, animation: this.animation(known, motion), frame, hidden: hidden >>> 0,
      treads: [treadOf(known.treads[0]), treadOf(known.treads[1])], house: this.house(robj.Get_ObjectColor()), controls,
    }
  }

  /** A bone is moved, then turned about z, y and x. Nearly always it is one of these. */
  private control(controls: UnitRow['controls'], bone: number, { Row }: Matrix3D): void {
    const add = (kind: number, amount: number): void => { if (Math.abs(amount) > 1e-6) controls.push({ bone, kind, amount }) }
    for (let axis = 0; axis < 3; axis++) add(MOVE + axis, Row[4 * axis + 3]!)
    add(TURN + 2, Math.atan2(Row[4]!, Row[0]!))
    add(TURN + 1, Math.asin(Math.max(-1, Math.min(1, -Row[8]!))))
    add(TURN, Math.atan2(Row[9]!, Row[10]!))
  }
}

/** Writes frames of src/format.rs. The rows have to come in the order of their slots. */
export class FrameWriter {
  private readonly HEAD = 8
  private units = 0
  private readonly lights: ShotLight[] = []
  private readonly controls: UnitRow['controls'] = []
  private f32 = new Float32Array(1 << 16)
  private u32 = new Uint32Array(this.f32.buffer)
  private i16 = new Int16Array(this.f32.buffer)

  begin(): void {
    this.units = 0
    this.controls.length = 0
    this.lights.length = 0
  }
  unit(row: UnitRow, id: number, slot: number, { set = 0, marks = 1, opacity = 1, tint = [0, 0, 0], glow = 0, reach = 0.1, sun = 0, did, outfit = 0, answers = 0 }: UnitLook = {}): void {
    const at = this.HEAD + this.units++ * UNIT_WORDS
    if (at + UNIT_WORDS > this.u32.length) {
      const more = new Float32Array(2 * this.f32.length)
      more.set(this.f32)
      this.f32 = more
      this.u32 = new Uint32Array(more.buffer)
      this.i16 = new Int16Array(more.buffer)
    }
    const { f32, u32, i16 } = this
    f32.set(row.place, at)
    f32[at + 3] = row.frame
    for (let i = 0; i < 4; i++) i16[2 * at + 8 + i] = Math.round(row.turn[i]! * 32767)
    u32[at + 6] = row.look | (row.animation << 16)
    u32[at + 7] = row.hidden
    for (let i = 0; i < 3; i++) i16[2 * at + 16 + i] = Math.round(tint[i]! * 8192)
    i16[2 * at + 19] = Math.round(opacity * 65535)
    for (let i = 0; i < 2; i++) i16[2 * at + 20 + i] = Math.round(row.treads[i]! * 65536)
    u32[at + 11] = (row.house | (set << 8) | (Math.round(glow * 255) << 16) | (marks << 24)) >>> 0
    u32[at + 12] = id
    u32[at + 13] = slot
    u32[at + 14] = ((this.controls.length << 8) | row.controls.length) >>> 0
    f32[at + 15] = row.scale
    f32[at + 16] = reach
    f32[at + 17] = sun
    u32[at + 18] = outfit
    u32[at + 19] = answers
    if (did) {
      i16[2 * at + 20] = did.shots
      i16[2 * at + 21] = 100 * did.lasts
      u32[at + 16] = did.states
      u32[at + 17] = did.number
    }
    this.controls.push(...row.controls)
  }
  light(light: ShotLight): void { this.lights.push(light) }
  end(frame: number, clock = 0): Uint32Array {
    const from = this.HEAD + this.units * UNIT_WORDS
    const block = new Uint32Array(from + 2 * this.controls.length + 12 * this.lights.length)
    block.set(this.u32.subarray(0, from))
    block.set([0x64726102, frame, this.units, this.controls.length, this.lights.length, clock, 0, 0])
    const numbers = new Float32Array(block.buffer)
    this.controls.forEach(({ bone, kind, amount }, i) => {
      block[from + 2 * i] = bone | (kind << 16)
      numbers[from + 2 * i + 1] = amount
    })
    this.lights.forEach(({ place, outer, diffuse, inner, ambient }, i) => numbers.set([...place, outer, ...diffuse, inner, ...ambient, 0], from + 2 * this.controls.length + 12 * i))
    return block
  }
}
