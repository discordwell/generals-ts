/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

// Translated to TypeScript and changed: mapper.cpp and mapper.h, and of WWLib's ini.cpp and random.cpp what they need.
//
// They say where on a texture each vertex lies: moving, turning, stepping through a grid of pictures, or as a mirror of what is around. Rewritten to use DX 8 texture matrices.
// A mapper is made from the lines in the file of the mesh; the constructors with numbers and
// Reset_All_Texture_Mappers, which nothing calls, are left out.

import {
  D3DTSS_BUMPENVMAT00, D3DTSS_BUMPENVMAT01, D3DTSS_BUMPENVMAT10, D3DTSS_BUMPENVMAT11, D3DTSS_TCI_CAMERASPACENORMAL, D3DTSS_TCI_CAMERASPACEPOSITION,
  D3DTSS_TCI_CAMERASPACEREFLECTIONVECTOR, D3DTSS_TCI_PASSTHRU, D3DTSS_TEXCOORDINDEX, D3DTSS_TEXTURETRANSFORMFLAGS, D3DTS_PROJECTION, D3DTS_TEXTURE0, D3DTS_VIEW, D3DTTFF_COUNT2,
  D3DTTFF_COUNT3, D3DTTFF_PROJECTED, FtoDW,
} from './d3d8.ts'
import { DX8Wrapper, WW3D } from './all.ts'
import { Matrix4x4 } from './matrix4.ts'
import { RefCountClass } from './refcount.ts'
import { Vector2 } from './vector2.ts'
import { Vector3 } from './vector3.ts'
import { WWMATH_PI, WWMath } from './wwmath.ts'

const fround = Math.fround
const TWO_PI = fround(2 * WWMATH_PI)

export const TextureMapperClass_MAPPER_ID_UNKNOWN = 0, TextureMapperClass_MAPPER_ID_LINEAR_OFFSET = 1, TextureMapperClass_MAPPER_ID_CLASSIC_ENVIRONMENT = 2,
  TextureMapperClass_MAPPER_ID_ENVIRONMENT = 3, TextureMapperClass_MAPPER_ID_SCREEN = 4, TextureMapperClass_MAPPER_ID_ANIMATING_1D = 5, TextureMapperClass_MAPPER_ID_AXIAL = 6,
  TextureMapperClass_MAPPER_ID_SILHOUETTE = 7, TextureMapperClass_MAPPER_ID_SCALE = 8, TextureMapperClass_MAPPER_ID_GRID = 9, TextureMapperClass_MAPPER_ID_ROTATE = 10,
  TextureMapperClass_MAPPER_ID_SINE_LINEAR_OFFSET = 11, TextureMapperClass_MAPPER_ID_STEP_LINEAR_OFFSET = 12, TextureMapperClass_MAPPER_ID_ZIGZAG_LINEAR_OFFSET = 13,
  TextureMapperClass_MAPPER_ID_WS_CLASSIC_ENVIRONMENT = 14, TextureMapperClass_MAPPER_ID_WS_ENVIRONMENT = 15, TextureMapperClass_MAPPER_ID_GRID_CLASSIC_ENVIRONMENT = 16,
  TextureMapperClass_MAPPER_ID_GRID_ENVIRONMENT = 17, TextureMapperClass_MAPPER_ID_RANDOM = 18, TextureMapperClass_MAPPER_ID_EDGE = 19, TextureMapperClass_MAPPER_ID_BUMPENV = 20,
  TextureMapperClass_MAPPER_ID_GRID_WS_CLASSIC_ENVIRONMENT = 21, TextureMapperClass_MAPPER_ID_GRID_WS_ENVIRONMENT = 22

/** The arguments of a mapper, in one section of WWLib's INIClass: lines such as `UPerSec=0.5`. */
export class INIClass {
  private readonly Entries = new Map<string, string>()

  constructor(arg_buffer: string | null) {
    for (const line of (arg_buffer ?? '').split('\n')) {
      const [name, value] = line.split(';')[0]!.split(/=(.*)/s).map(s => s.trim())
      if (name && value && !this.Entries.has(name)) this.Entries.set(name, value)
    }
  }
  Get_Float(entry: string, defvalue: number): number {
    const value = this.Entries.get(entry)
    if (value === undefined) return fround(defvalue)
    const val = parseFloat(value)
    const number = fround(Number.isNaN(val) ? defvalue : val)
    return value.includes('%') ? fround(number / 100) : number
  }
  Get_Int(entry: string, defvalue: number): number {
    const value = this.Entries.get(entry)
    if (value === undefined) return defvalue
    if (value.startsWith('$')) return parseInt(value.slice(1), 16) | 0
    return parseInt(value, /h$/i.test(value) ? 16 : 10) | 0
  }
  Get_Bool(entry: string, defvalue: boolean): boolean {
    switch (this.Entries.get(entry)?.charAt(0).toUpperCase()) {
      case 'Y':
      case 'T':
      case '1': return true
      case 'N':
      case 'F':
      case '0': return false
    }
    return defvalue
  }
  Get_String(entry: string, defvalue: string): string { return this.Entries.get(entry) ?? defvalue }
}
const No_Args = new INIClass(null)

/** Random4Class, the Mersenne twister. */
const rand4 = {
  mt: new Uint32Array(624),
  mti: 624,
  seed(seed: number): void {
    rand4.mt[0] = seed
    for (let i = 1; i < 624; i++) rand4.mt[i] = Math.imul(69069, rand4.mt[i - 1]!)
  },
  Get_Float(): number {
    const { mt } = rand4
    if (rand4.mti >= 624) {
      for (let kk = 0; kk < 624; kk++) {
        const y = (mt[kk]! & 0x80000000) | (mt[(kk + 1) % 624]! & 0x7fffffff)
        mt[kk] = mt[(kk + 397) % 624]! ^ (y >>> 1) ^ (y & 1 ? 0x9908b0df : 0)
      }
      rand4.mti = 0
    }
    let y = mt[rand4.mti++]!
    y ^= y >>> 11
    y ^= (y << 7) & 0x9d2c5680
    y ^= (y << 15) & 0xefc60000
    y ^= y >>> 18
    return fround(fround(y >>> 0) * fround(2.3283064370807973754314699618685e-10))
  },
}
rand4.seed(4357)

// Used again at each call
const texture_matrix = new Matrix4x4()
const view = new Matrix4x4()
const world_to_view = new Matrix4x4()
const product = new Matrix4x4()

/** Rows 0 and 1: scaled by scale, moved by u and v */
function Scale_And_Offset(tex_matrix: Matrix4x4, scale: Vector2, u: number, v: number): void {
  tex_matrix.Init(scale.X, 0, u, 0, 0, scale.Y, v, 0, 0, 0, 1, 0, 0, 0, 0, 1)
}
/** tex_matrix = tex_matrix * the inverse of the view transform, without its translation */
function Times_Inverse_View(tex_matrix: Matrix4x4): void {
  DX8Wrapper.Get_Transform(D3DTS_VIEW, view)
  const { Row } = view
  world_to_view.Init(Row[0]!, Row[4]!, Row[8]!, 0, Row[1]!, Row[5]!, Row[9]!, 0, Row[2]!, Row[6]!, Row[10]!, 0, 0, 0, 0, 1)
  Matrix4x4.Multiply(tex_matrix, world_to_view, product)
  tex_matrix.set(product)
}

export abstract class TextureMapperClass extends RefCountClass {
  private static Count = 0
  /** Stands for the address of the mapper in the checksum of a material. */
  readonly ID = ++TextureMapperClass.Count
  protected Stage: number

  constructor(stage: number = 0) {
    super()
    this.Stage = Math.min(stage, 1) // MeshMatDescClass::MAX_TEX_STAGES - 1
  }

  Mapper_ID(): number { return TextureMapperClass_MAPPER_ID_UNKNOWN }
  /** A new mapper with the same settings, which starts from the beginning. */
  Clone(): TextureMapperClass {
    const copy = new (this.constructor as new (ini: INIClass, stage: number) => this)(No_Args, this.Stage)
    copy.copy(this)
    return copy
  }
  /** What the copy constructor of the class copies */
  protected copy(_src: this): void {}
  Is_Time_Variant(): boolean { return false }
  abstract Apply(uv_array_index: number): void
  Reset(): void {}
  Needs_Normals(): boolean { return false }
  Set_Stage(stage: number): void { this.Stage = stage }
  Get_Stage(): number { return this.Stage }
  /** This is called by Apply(). It should not be called externally except in unusual circumstances. */
  abstract Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void

  /** Which coordinates the matrix gets, and what the rasterizer has to expect of it */
  protected Apply_Matrix(texcoordindex: number, transform_flags: number = D3DTTFF_COUNT2): void {
    this.Calculate_Texture_Matrix(texture_matrix)
    DX8Wrapper.Set_Transform(D3DTS_TEXTURE0 + this.Stage, texture_matrix)
    DX8Wrapper.Set_DX8_Texture_Stage_State(this.Stage, D3DTSS_TEXCOORDINDEX, texcoordindex)
    DX8Wrapper.Set_DX8_Texture_Stage_State(this.Stage, D3DTSS_TEXTURETRANSFORMFLAGS, transform_flags)
  }
}

/** Scales UV coordinates */
export class ScaleTextureMapperClass extends TextureMapperClass {
  protected readonly Scale = new Vector2()

  constructor(ini: INIClass, stage: number) {
    super(stage)
    this.Scale.Set(ini.Get_Float('UScale', 1), ini.Get_Float('VScale', 1))
  }
  protected override copy(src: this): void { this.Scale.set(src.Scale) }
  override Mapper_ID(): number { return TextureMapperClass_MAPPER_ID_SCALE }
  Apply(uv_array_index: number): void { this.Apply_Matrix(D3DTSS_TCI_PASSTHRU | uv_array_index) }
  Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void { Scale_And_Offset(tex_matrix, this.Scale, 0, 0) }
}

/** Modifies the UV coordinates by a linear offset */
export class LinearOffsetTextureMapperClass extends ScaleTextureMapperClass {
  /** Current UV offset */
  protected readonly CurrentUVOffset = new Vector2()
  /** Amount to increase offset each millisec */
  protected readonly UVOffsetDeltaPerMS = new Vector2()
  /** Sync time last used to update offset */
  protected LastUsedSyncTime = WW3D.Get_Sync_Time()
  /** Need to store this for copy constructors */
  private readonly StartingUVOffset = new Vector2()
  /** Restrict the offset in a correct manner for clamped textures */
  protected ClampFix: boolean

  constructor(ini: INIClass, stage: number) {
    super(ini, stage)
    this.UVOffsetDeltaPerMS.Set(fround(ini.Get_Float('UPerSec', 0) * fround(-0.001)), fround(ini.Get_Float('VPerSec', 0) * fround(-0.001)))
    this.StartingUVOffset.Set(ini.Get_Float('UOffset', 0), ini.Get_Float('VOffset', 0))
    this.CurrentUVOffset.set(this.StartingUVOffset)
    this.ClampFix = ini.Get_Bool('ClampFix', false)
  }
  protected override copy(src: this): void {
    super.copy(src)
    this.UVOffsetDeltaPerMS.set(src.UVOffsetDeltaPerMS)
    this.StartingUVOffset.set(src.StartingUVOffset)
    this.ClampFix = src.ClampFix
    this.CurrentUVOffset.set(this.StartingUVOffset) // Reset a mapper as it is created
  }
  override Mapper_ID(): number { return TextureMapperClass_MAPPER_ID_LINEAR_OFFSET }
  override Is_Time_Variant(): boolean { return true }
  override Reset(): void {
    this.CurrentUVOffset.Set(0, 0)
    this.LastUsedSyncTime = WW3D.Get_Sync_Time()
  }

  Set_Current_UV_Offset(cur: Vector2): void { this.CurrentUVOffset.set(cur) }
  Get_Current_UV_Offset(cur: Vector2): void { cur.set(this.CurrentUVOffset) }
  Set_UV_Offset_Delta(per_sec: Vector2): void { this.UVOffsetDeltaPerMS.set(per_sec).timesEquals(fround(-0.001)) }
  Set_LastUsedSyncTime(time: number): void { this.LastUsedSyncTime = time }
  Get_LastUsedSyncTime(): number { return this.LastUsedSyncTime }

  /**
   * Moves CurrentUVOffset on. We need to clamp these texture coordinates to a reasonable range so the hardware doesn't choke on them. We do this in one of two ways:
   * If ClampFix is not TRUE we use the fractional part of the offset, restricting it between 0 and 1 with wraparound. This works well for tiled textures.
   * If ClampFix is TRUE we clamp the offsets between -Scale and +Scale with no wraparound. This works well for clamped textures.
   */
  protected Update_Offset(): void {
    const { CurrentUVOffset, UVOffsetDeltaPerMS } = this
    const now = WW3D.Get_Sync_Time()
    const del = fround((now - this.LastUsedSyncTime) >>> 0)
    CurrentUVOffset.X = fround(CurrentUVOffset.X + fround(UVOffsetDeltaPerMS.X * del))
    CurrentUVOffset.Y = fround(CurrentUVOffset.Y + fround(UVOffsetDeltaPerMS.Y * del))
    Restrict(CurrentUVOffset, this.ClampFix, this.Scale)
    this.LastUsedSyncTime = now
  }
  override Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void {
    this.Update_Offset()
    // According to the docs this should work since its 2D otherwise change to translate
    Scale_And_Offset(tex_matrix, this.Scale, this.CurrentUVOffset.X, this.CurrentUVOffset.Y)
  }
}
function Restrict(offset: Vector2, clamp: boolean, scale: Vector2): void {
  if (clamp) offset.Set(WWMath.Clamp(offset.X, -scale.X, scale.X), WWMath.Clamp(offset.Y, -scale.Y, scale.Y))
  else offset.Set(fround(offset.X - WWMath.Floor(offset.X)), fround(offset.Y - WWMath.Floor(offset.Y)))
}

/** Animates a texture by divving it up into a grid and using those offsets */
export class GridTextureMapperClass extends TextureMapperClass {
  // Constant properties
  /** +1 if frame rate positive, -1 otherwise */
  private Sign = 0
  /** milliseconds per frame */
  private MSPerFrame = 1
  /** 1.0f / size of the side of the grid */
  protected OOGridWidth = 1
  /** log base 2 of size of the side of the grid */
  private GridWidthLog2 = 0
  /** Last frame to use */
  private LastFrame: number
  /** Only affects initialization, but need to store it for copy CTors to work */
  private Offset: number

  // Temporal state
  /** used for timing calculations */
  private Remainder = 0
  private CurrentFrame = 0
  /** Sync time last used to update offset */
  private LastUsedSyncTime = 0

  constructor(ini: INIClass, stage: number) {
    super(stage)
    this.LastFrame = ini.Get_Int('Last', 0) >>> 0
    this.Offset = ini.Get_Int('Offset', 0) >>> 0
    this.initialize(ini.Get_Float('FPS', 1), ini.Get_Int('Log2Width', 1))
  }
  protected override copy(src: this): void {
    this.Sign = src.Sign
    this.MSPerFrame = src.MSPerFrame
    this.OOGridWidth = src.OOGridWidth
    this.GridWidthLog2 = src.GridWidthLog2
    this.LastFrame = src.LastFrame
    this.Offset = src.Offset
    this.Reset()
  }
  override Mapper_ID(): number { return TextureMapperClass_MAPPER_ID_GRID }
  override Is_Time_Variant(): boolean { return true }
  Apply(uv_array_index: number): void { this.Apply_Matrix(D3DTSS_TCI_PASSTHRU | uv_array_index) }
  override Reset(): void {
    this.Remainder = 0
    this.CurrentFrame = this.Sign >= 0 ? this.Offset : (this.LastFrame - 1 - this.Offset) >>> 0
    this.LastUsedSyncTime = WW3D.Get_Sync_Time()
  }
  Set_Frame(frame: number): void { this.CurrentFrame = frame }
  Set_Frame_Per_Second(fps: number): void { this.initialize(fps, this.GridWidthLog2) }

  private initialize(fps: number, gridwidth_log2: number): void {
    const grid_width = 1 << gridwidth_log2
    if (this.LastFrame === 0) this.LastFrame = grid_width * grid_width
    this.Offset %= this.LastFrame
    this.GridWidthLog2 = gridwidth_log2
    this.OOGridWidth = fround(1 / grid_width)
    // Without frames per second the value of MSPerFrame does not matter as long as it is not 0 - sign will multiply results, zeroing them out.
    this.Sign = Math.sign(fps)
    this.MSPerFrame = fps === 0 ? 1 : Math.trunc(1000 / Math.abs(fps))
    GridTextureMapperClass.prototype.Reset.call(this)
  }
  protected update_temporal_state(): void {
    const now = WW3D.Get_Sync_Time()
    this.Remainder = (this.Remainder + now - this.LastUsedSyncTime) >>> 0
    this.LastUsedSyncTime = now
    const new_frame = this.CurrentFrame + Math.trunc(this.Remainder / this.MSPerFrame) * this.Sign
    this.CurrentFrame = (new_frame >>> 0) % this.LastFrame
    this.Remainder %= this.MSPerFrame
  }
  protected u_offset(): number { return fround((this.CurrentFrame & ((1 << this.GridWidthLog2) - 1)) * this.OOGridWidth) }
  protected v_offset(): number { return fround(((this.CurrentFrame >>> this.GridWidthLog2) & ((1 << this.GridWidthLog2) - 1)) * this.OOGridWidth) }
  Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void {
    this.update_temporal_state()
    // According to the docs this should work since its 2D otherwise change to translate
    tex_matrix.Init(1, 0, this.u_offset(), 0, 0, 1, this.v_offset(), 0, 0, 0, 1, 0, 0, 0, 0, 1)
  }
}

/** Turns the texture over time */
export class RotateTextureMapperClass extends ScaleTextureMapperClass {
  private CurrentAngle = 0
  private RadiansPerMilliSec: number
  private readonly Center = new Vector2()
  /** Sync time last used to update offset */
  private LastUsedSyncTime = WW3D.Get_Sync_Time()

  constructor(ini: INIClass, stage: number) {
    super(ini, stage)
    this.RadiansPerMilliSec = fround(fround(TWO_PI * ini.Get_Float('Speed', 0.1)) / 1000)
    this.Center.Set(ini.Get_Float('UCenter', 0), ini.Get_Float('VCenter', 0))
  }
  protected override copy(src: this): void {
    super.copy(src)
    this.RadiansPerMilliSec = src.RadiansPerMilliSec
    this.Center.set(src.Center)
  }
  override Mapper_ID(): number { return TextureMapperClass_MAPPER_ID_ROTATE }
  override Is_Time_Variant(): boolean { return true }
  override Reset(): void {
    this.CurrentAngle = 0
    this.LastUsedSyncTime = WW3D.Get_Sync_Time()
  }
  override Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void {
    const now = WW3D.Get_Sync_Time()
    const delta = (now - this.LastUsedSyncTime) >>> 0
    this.LastUsedSyncTime = now

    this.CurrentAngle = fround(fround(this.CurrentAngle + fround(this.RadiansPerMilliSec * delta)) % TWO_PI)
    if (this.CurrentAngle < 0) this.CurrentAngle = fround(this.CurrentAngle + TWO_PI)

    // subtract center, rotate, add center, then scale
    const c = WWMath.Cos(this.CurrentAngle)
    const s = WWMath.Sin(this.CurrentAngle)
    const { Scale, Center } = this
    tex_matrix.Init(
      fround(Scale.X * c), fround(-Scale.X * s), fround(-Scale.X * fround(fround(fround(c * Center.X) - fround(s * Center.Y)) - Center.X)), 0,
      fround(Scale.Y * s), fround(Scale.Y * c), fround(-Scale.Y * fround(fround(fround(s * Center.X) + fround(c * Center.Y)) - Center.Y)), 0,
      0, 0, 1, 0,
      0, 0, 0, 1,
    )
  }
}

/** Modifies the UV coodinates by a sine linear offset */
export class SineLinearOffsetTextureMapperClass extends ScaleTextureMapperClass {
  /** U Coordinate Amplitude frequency phase */
  private readonly UAFP = new Vector3()
  /** V Coordinate Amplitude frequency phase */
  private readonly VAFP = new Vector3()
  private CurrentAngle = 0
  /** Sync time last used to update offset */
  private LastUsedSyncTime = WW3D.Get_Sync_Time()

  constructor(ini: INIClass, stage: number) {
    super(ini, stage)
    this.UAFP.Set(ini.Get_Float('UAmp', 1), ini.Get_Float('UFreq', 1), ini.Get_Float('UPhase', 0))
    this.VAFP.Set(ini.Get_Float('VAmp', 1), ini.Get_Float('VFreq', 1), ini.Get_Float('VPhase', 0))
  }
  protected override copy(src: this): void {
    super.copy(src)
    this.UAFP.set(src.UAFP)
    this.VAFP.set(src.VAFP)
  }
  override Mapper_ID(): number { return TextureMapperClass_MAPPER_ID_SINE_LINEAR_OFFSET }
  override Is_Time_Variant(): boolean { return true }
  override Reset(): void {
    this.CurrentAngle = 0
    this.LastUsedSyncTime = WW3D.Get_Sync_Time()
  }
  override Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void {
    const now = WW3D.Get_Sync_Time()
    const delta = (now - this.LastUsedSyncTime) >>> 0
    this.LastUsedSyncTime = now
    this.CurrentAngle = fround(this.CurrentAngle + fround(delta * fround(TWO_PI / 1000)))
    Scale_And_Offset(tex_matrix, this.Scale, this.Wave(this.UAFP), this.Wave(this.VAFP))
  }
  private Wave({ X, Y, Z }: Vector3): number { return fround(X * WWMath.Sin_double(fround(fround(Y * this.CurrentAngle) + fround(Z * WWMATH_PI)))) }
}

/** Modifies the UV coodinates by a Step linear offset */
export class StepLinearOffsetTextureMapperClass extends ScaleTextureMapperClass {
  /** Size of step */
  private readonly Step = new Vector2()
  /** Steps per millisecond */
  private StepsPerMilliSec: number
  /** Current step */
  private readonly CurrentStep = new Vector2()
  /** Remainder time */
  private Remainder = 0
  /** Sync time last used to update offset */
  private LastUsedSyncTime = WW3D.Get_Sync_Time()
  /** Restrict the offset in a correct manner for clamped textures */
  private ClampFix: boolean

  constructor(ini: INIClass, stage: number) {
    super(ini, stage)
    this.Step.Set(ini.Get_Float('UStep', 0), ini.Get_Float('VStep', 0))
    this.StepsPerMilliSec = fround(ini.Get_Float('SPS', 0) / 1000)
    this.ClampFix = ini.Get_Bool('ClampFix', false)
  }
  protected override copy(src: this): void {
    super.copy(src)
    this.Step.set(src.Step)
    this.StepsPerMilliSec = src.StepsPerMilliSec
    this.ClampFix = src.ClampFix
  }
  override Mapper_ID(): number { return TextureMapperClass_MAPPER_ID_STEP_LINEAR_OFFSET }
  override Is_Time_Variant(): boolean { return true }
  override Reset(): void {
    this.LastUsedSyncTime = WW3D.Get_Sync_Time()
    this.CurrentStep.Set(0, 0)
    this.Remainder = 0
  }
  override Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void {
    const now = WW3D.Get_Sync_Time()
    this.Remainder = fround(this.Remainder + ((now - this.LastUsedSyncTime) >>> 0))
    this.LastUsedSyncTime = now

    const { CurrentStep, Step } = this
    const num_steps = Math.trunc(fround(this.StepsPerMilliSec * this.Remainder))
    if (num_steps !== 0) {
      CurrentStep.Set(fround(CurrentStep.X + fround(Step.X * num_steps)), fround(CurrentStep.Y + fround(Step.Y * num_steps)))
      this.Remainder = fround(this.Remainder - fround(num_steps / this.StepsPerMilliSec))
    }
    Restrict(CurrentStep, this.ClampFix, this.Scale)
    Scale_And_Offset(tex_matrix, this.Scale, CurrentStep.X, CurrentStep.Y)
  }
}

/** Modifies the UV coodinates by a ZigZag linear offset */
export class ZigZagLinearOffsetTextureMapperClass extends ScaleTextureMapperClass {
  /** Speed of zigzag in units per millisecond */
  private readonly Speed = new Vector2()
  /** Time taken for a period in milliseconds */
  private Period: number
  /** Remainder time in milliseconds */
  private Remainder = 0
  /** Sync time last used to update offset */
  private LastUsedSyncTime = WW3D.Get_Sync_Time()

  constructor(ini: INIClass, stage: number) {
    super(ini, stage)
    this.Speed.Set(fround(ini.Get_Float('UPerSec', 0) / 1000), fround(ini.Get_Float('VPerSec', 0) / 1000))
    // since we're zigzagging, a negative period is the same as a positive one
    this.Period = Math.abs(fround(ini.Get_Float('Period', 0) * 1000))
  }
  protected override copy(src: this): void {
    super.copy(src)
    this.Speed.set(src.Speed)
    this.Period = src.Period
  }
  override Mapper_ID(): number { return TextureMapperClass_MAPPER_ID_ZIGZAG_LINEAR_OFFSET }
  override Is_Time_Variant(): boolean { return true }
  override Reset(): void {
    this.LastUsedSyncTime = WW3D.Get_Sync_Time()
    this.Remainder = 0
  }
  override Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void {
    const now = WW3D.Get_Sync_Time()
    this.Remainder = fround(this.Remainder + ((now - this.LastUsedSyncTime) >>> 0))
    this.LastUsedSyncTime = now

    let time = 0
    if (this.Period > 0) {
      // figure out the fractional number of periods
      const num_periods = Math.trunc(fround(this.Remainder / this.Period))
      this.Remainder = fround(this.Remainder - fround(num_periods * this.Period))
      time = this.Remainder > fround(0.5 * this.Period) ? fround(this.Period - this.Remainder) : this.Remainder
    }
    Scale_And_Offset(tex_matrix, this.Scale, fround(this.Speed.X * time), fround(this.Speed.Y * time))
  }
}

/** The canonical environment map: scale the normal by (.5,.5) and add (.5,.5) to move it to (0,1) range */
const Environment_Matrix = (tex_matrix: Matrix4x4): void => tex_matrix.Init(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 1, 0, 0, 0, 0, 1)

/** Calculates the texture coordinates based on transformed normals */
export class ClassicEnvironmentMapperClass extends TextureMapperClass {
  constructor(_ini: INIClass, stage: number) { super(stage) }
  override Mapper_ID(): number { return TextureMapperClass_MAPPER_ID_CLASSIC_ENVIRONMENT }
  Apply(_uv_array_index: number): void { this.Apply_Matrix(D3DTSS_TCI_CAMERASPACENORMAL) }
  override Needs_Normals(): boolean { return true }
  Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void { Environment_Matrix(tex_matrix) }
}

export class EnvironmentMapperClass extends TextureMapperClass {
  constructor(_ini: INIClass, stage: number) { super(stage) }
  override Mapper_ID(): number { return TextureMapperClass_MAPPER_ID_ENVIRONMENT }
  Apply(_uv_array_index: number): void { this.Apply_Matrix(D3DTSS_TCI_CAMERASPACEREFLECTIONVECTOR) }
  override Needs_Normals(): boolean { return true }
  Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void { Environment_Matrix(tex_matrix) }
}

export class EdgeMapperClass extends TextureMapperClass {
  /** Sync time last used to update offset */
  private LastUsedSyncTime = WW3D.Get_Sync_Time()
  private VSpeed: number
  private VOffset: number
  private UseReflect: boolean

  constructor(ini: INIClass, stage: number) {
    super(stage)
    this.VSpeed = ini.Get_Float('VPerSec', 0)
    this.VOffset = ini.Get_Float('VStart', 0)
    this.UseReflect = ini.Get_Bool('UseReflect', false)
  }
  protected override copy(src: this): void {
    this.VSpeed = src.VSpeed
    this.UseReflect = src.UseReflect
    this.VOffset = src.VOffset
  }
  override Mapper_ID(): number { return TextureMapperClass_MAPPER_ID_EDGE }
  Apply(_uv_array_index: number): void { this.Apply_Matrix(this.UseReflect ? D3DTSS_TCI_CAMERASPACEREFLECTIONVECTOR : D3DTSS_TCI_CAMERASPACENORMAL) }
  override Reset(): void {
    this.LastUsedSyncTime = WW3D.Get_Sync_Time()
    this.VOffset = 0
  }
  override Is_Time_Variant(): boolean { return true }
  override Needs_Normals(): boolean { return true }
  Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void {
    const now = WW3D.Get_Sync_Time()
    const delta = fround(((now - this.LastUsedSyncTime) >>> 0) * fround(0.001))
    this.LastUsedSyncTime = now
    this.VOffset = fround(this.VOffset + fround(delta * this.VSpeed))
    this.VOffset = fround(this.VOffset - WWMath.Floor(this.VOffset))
    // takes the Z component and uses it to index the texture
    tex_matrix.Init(0, 0, 0.5, 0.5, 0, 0, 0, this.VOffset, 0, 0, 1, 0, 0, 0, 0, 1)
  }
}

/** WSEnvMapperClass::AxisType and GridWSEnvMapperClass::AxisType */
type AxisType = 'X' | 'Y' | 'Z'
function Axis_Of(ini: INIClass): AxisType {
  const axis = ini.Get_String('Axis', 'Z').charAt(0).toUpperCase()
  return axis === 'X' || axis === 'Y' ? axis : 'Z'
}
/** Takes the two other axes of the world, scaled by del and moved by u and v */
function World_Matrix(tex_matrix: Matrix4x4, axis: AxisType, del: number, u: number, v: number): void {
  if (axis === 'X') tex_matrix.Init(0, del, 0, u, 0, 0, del, v, 0, 0, 1, 0, 0, 0, 0, 1)
  else if (axis === 'Y') tex_matrix.Init(del, 0, 0, u, 0, 0, del, v, 0, 0, 1, 0, 0, 0, 0, 1)
  else tex_matrix.Init(del, 0, 0, u, 0, del, 0, v, 0, 0, 1, 0, 0, 0, 0, 1)
  Times_Inverse_View(tex_matrix)
}

export abstract class WSEnvMapperClass extends TextureMapperClass {
  private Axis: AxisType

  constructor(ini: INIClass, stage: number) {
    super(stage)
    this.Axis = Axis_Of(ini)
  }
  protected override copy(src: this): void { this.Axis = src.Axis }
  override Needs_Normals(): boolean { return true }
  Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void { World_Matrix(tex_matrix, this.Axis, 0.5, 0.5, 0.5) }
}

export class WSClassicEnvironmentMapperClass extends WSEnvMapperClass {
  override Mapper_ID(): number { return TextureMapperClass_MAPPER_ID_WS_CLASSIC_ENVIRONMENT }
  Apply(_uv_array_index: number): void { this.Apply_Matrix(D3DTSS_TCI_CAMERASPACENORMAL) }
}

export class WSEnvironmentMapperClass extends WSEnvMapperClass {
  override Mapper_ID(): number { return TextureMapperClass_MAPPER_ID_WS_ENVIRONMENT }
  Apply(_uv_array_index: number): void { this.Apply_Matrix(D3DTSS_TCI_CAMERASPACEREFLECTIONVECTOR) }
}

export class GridClassicEnvironmentMapperClass extends GridTextureMapperClass {
  override Mapper_ID(): number { return TextureMapperClass_MAPPER_ID_GRID_CLASSIC_ENVIRONMENT }
  override Apply(_uv_array_index: number): void { this.Apply_Matrix(D3DTSS_TCI_CAMERASPACENORMAL) }
  override Needs_Normals(): boolean { return true }
  override Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void {
    this.update_temporal_state()
    const del = fround(0.5 * this.OOGridWidth)
    tex_matrix.Init(del, 0, 0, fround(this.u_offset() + del), 0, del, 0, fround(this.v_offset() + del), 0, 0, 1, 0, 0, 0, 0, 1)
  }
}

export class GridEnvironmentMapperClass extends GridClassicEnvironmentMapperClass {
  override Mapper_ID(): number { return TextureMapperClass_MAPPER_ID_GRID_ENVIRONMENT }
  override Apply(_uv_array_index: number): void { this.Apply_Matrix(D3DTSS_TCI_CAMERASPACEREFLECTIONVECTOR) }
}

/** Calculates texture coordinates based on the projected screen coordinates of vertices */
export class ScreenMapperClass extends LinearOffsetTextureMapperClass {
  override Mapper_ID(): number { return TextureMapperClass_MAPPER_ID_SCREEN }
  override Apply(_uv_array_index: number): void { this.Apply_Matrix(D3DTSS_TCI_CAMERASPACEPOSITION, D3DTTFF_PROJECTED | D3DTTFF_COUNT3) }
  override Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void {
    this.Update_Offset()
    // multiply by projection matrix, followed by scale and translation
    DX8Wrapper.Get_Transform(D3DTS_PROJECTION, tex_matrix)
    const { Row } = tex_matrix
    for (let i = 0; i < 4; i++) {
      // The last row gets the w. Multiply by it because the projected flag will divide by w.
      Row[i] = fround(Row[i]! * this.Scale.X) + fround(Row[12 + i]! * this.CurrentUVOffset.X)
      Row[4 + i] = fround(Row[4 + i]! * this.Scale.Y) + fround(Row[12 + i]! * this.CurrentUVOffset.Y)
    }
  }
}

/** Turns and moves the texture anew with each frame */
export class RandomTextureMapperClass extends ScaleTextureMapperClass {
  /** frames per millisecond */
  private FPMS: number
  /** remaining time */
  private Remainder = 0
  private CurrentAngle = 0
  private readonly Center = new Vector2()
  private readonly Speed = new Vector2()
  /** Sync time last used to update offset */
  private LastUsedSyncTime = WW3D.Get_Sync_Time()

  constructor(ini: INIClass, stage: number) {
    super(ini, stage)
    this.FPMS = fround(ini.Get_Float('FPS', 0) / 1000)
    this.Speed.Set(fround(ini.Get_Float('UPerSec', 0) / 1000), fround(ini.Get_Float('VPerSec', 0) / 1000))
    this.randomize()
  }
  protected override copy(src: this): void {
    super.copy(src)
    this.FPMS = src.FPMS
    this.Speed.set(src.Speed)
  }
  override Mapper_ID(): number { return TextureMapperClass_MAPPER_ID_RANDOM }
  override Is_Time_Variant(): boolean { return true }
  private randomize(): void {
    this.CurrentAngle = fround(TWO_PI * rand4.Get_Float())
    this.Center.Set(rand4.Get_Float(), rand4.Get_Float())
  }
  override Reset(): void {
    this.LastUsedSyncTime = WW3D.Get_Sync_Time()
    this.Remainder = 0
  }
  override Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void {
    const now = WW3D.Get_Sync_Time()
    this.Remainder = fround(this.Remainder + ((now - this.LastUsedSyncTime) >>> 0))
    this.LastUsedSyncTime = now
    if (this.FPMS !== 0) {
      const num_frames = Math.trunc(fround(this.Remainder * this.FPMS))
      if (num_frames !== 0) {
        this.randomize()
        this.Remainder = fround(this.Remainder - fround(num_frames / this.FPMS))
      }
    }

    // Set up the random matrix - start with a rotation matrix of 'CurrentAngle' about the Z-axis. We apply the scale matrix to the right of the unscaled rotate/offset matrix, because we
    // don't want the scaling to affect the offset.
    const c = WWMath.Cosf(this.CurrentAngle)
    const s = WWMath.Sinf(this.CurrentAngle)
    const { Scale, Center, Speed, Remainder } = this
    const uoff = fround(Center.X + fround(Remainder * Speed.X)) % 1
    const voff = fround(Center.Y + fround(Remainder * Speed.Y)) % 1
    tex_matrix.Init(fround(c * Scale.X), fround(-s * Scale.Y), uoff, 0, fround(s * Scale.X), fround(c * Scale.Y), voff, 0, 0, 0, 1, 0, 0, 0, 0, 1)
  }
}

export class BumpEnvTextureMapperClass extends LinearOffsetTextureMapperClass {
  /** Sync time last used to update offset. The base class has one of the same name. */
  private LastUsedSyncTime_BumpEnvTextureMapperClass = WW3D.Get_Sync_Time()
  private CurrentAngle = 0
  private RadiansPerSecond: number
  private ScaleFactor: number

  constructor(ini: INIClass, stage: number) {
    super(ini, stage)
    this.RadiansPerSecond = fround(TWO_PI * ini.Get_Float('BumpRotation', 0))
    this.ScaleFactor = ini.Get_Float('BumpScale', 1)
  }
  protected override copy(src: this): void {
    super.copy(src)
    this.RadiansPerSecond = src.RadiansPerSecond
    this.ScaleFactor = src.ScaleFactor
  }
  override Mapper_ID(): number { return TextureMapperClass_MAPPER_ID_BUMPENV }
  override Apply(uv_array_index: number): void {
    super.Apply(uv_array_index)

    const now = WW3D.Get_Sync_Time()
    const delta = (now - this.LastUsedSyncTime_BumpEnvTextureMapperClass) >>> 0
    this.LastUsedSyncTime_BumpEnvTextureMapperClass = now
    this.CurrentAngle = fround(fround(this.CurrentAngle + fround(fround(this.RadiansPerSecond * delta) * fround(0.001))) % TWO_PI)

    // Compute the sine and cosine for the bump matrix
    const c = fround(this.ScaleFactor * WWMath.Fast_Cos(this.CurrentAngle))
    const s = fround(this.ScaleFactor * WWMath.Fast_Sin(this.CurrentAngle))
    // Set the Bump Environment Matrix
    DX8Wrapper.Set_DX8_Texture_Stage_State(this.Stage, D3DTSS_BUMPENVMAT00, FtoDW(c))
    DX8Wrapper.Set_DX8_Texture_Stage_State(this.Stage, D3DTSS_BUMPENVMAT01, FtoDW(-s))
    DX8Wrapper.Set_DX8_Texture_Stage_State(this.Stage, D3DTSS_BUMPENVMAT10, FtoDW(s))
    DX8Wrapper.Set_DX8_Texture_Stage_State(this.Stage, D3DTSS_BUMPENVMAT11, FtoDW(c))
  }
}

export abstract class GridWSEnvMapperClass extends GridTextureMapperClass {
  private Axis: AxisType

  constructor(ini: INIClass, stage: number) {
    super(ini, stage)
    this.Axis = Axis_Of(ini)
  }
  protected override copy(src: this): void {
    super.copy(src)
    this.Axis = src.Axis
  }
  override Needs_Normals(): boolean { return true }
  /** multiply by inverse of view transform, then change the world space reflection vector to a UV coordinate then offset by the grid coordinate */
  override Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void {
    this.update_temporal_state()
    const del = fround(0.5 * this.OOGridWidth)
    World_Matrix(tex_matrix, this.Axis, del, fround(this.u_offset() + del), fround(this.v_offset() + del))
  }
}

export class GridWSClassicEnvironmentMapperClass extends GridWSEnvMapperClass {
  override Mapper_ID(): number { return TextureMapperClass_MAPPER_ID_GRID_WS_CLASSIC_ENVIRONMENT }
  override Apply(_uv_array_index: number): void { this.Apply_Matrix(D3DTSS_TCI_CAMERASPACENORMAL) }
}

export class GridWSEnvironmentMapperClass extends GridWSEnvMapperClass {
  override Mapper_ID(): number { return TextureMapperClass_MAPPER_ID_GRID_WS_ENVIRONMENT }
  override Apply(_uv_array_index: number): void { this.Apply_Matrix(D3DTSS_TCI_CAMERASPACEREFLECTIONVECTOR) }
}
