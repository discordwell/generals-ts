// Direct3D 8 for a picture that another worker draws: this device draws nothing and writes each call with its arguments onto a tape, and Present hands the tape over. d3d8play.ts plays it.
//
// A tape is words, 32 bits each, and beside them pieces of memory with vertices and pictures. A command begins with its number and, from bit 8 on, how many words it has. Each tape begins with all states, so that it can be
// played again from its start. What is locked in a dynamic buffer lies in the tape's memory from the start and is copied by nobody here.

import {
  type BOOL, D3D8, D3DCUBEMAP_FACE_POSITIVE_X, D3DERR_DEVICELOST, D3DERR_INVALIDCALL, D3DERR_NOTAVAILABLE, D3DFMT_A8R8G8B8, D3DFMT_INDEX32, D3DFMT_X8R8G8B8, D3DLIGHT8, D3DLOCKED_BOX, D3DLOCKED_RECT, D3DLOCK_DISCARD, D3DLOCK_NO_DIRTY_UPDATE,
  D3DLOCK_READONLY, D3DMATERIAL8, D3DPOINTER, D3DPOOL_DEFAULT, D3DPOOL_SCRATCH, D3DPOOL_SYSTEMMEM, D3DRTYPE_CUBETEXTURE, D3DRTYPE_INDEXBUFFER, D3DRTYPE_SURFACE, D3DRTYPE_TEXTURE, D3DRTYPE_VERTEXBUFFER,
  D3DRTYPE_VOLUMETEXTURE, D3DTS_PROJECTION, D3DTS_TEXTURE0, D3DTS_VIEW, D3DTS_WORLD, D3DUSAGE_DEPTHSTENCIL, D3DUSAGE_DYNAMIC, D3DUSAGE_RENDERTARGET, D3DVIEWPORT8, D3D_OK, D3DPT_LINELIST, D3DPT_LINESTRIP, D3DPT_POINTLIST,
  D3DPT_TRIANGLELIST, type D3DBOX, type D3DCAPS8, type D3DDISPLAYMODE, type D3DFORMAT, type D3DGAMMARAMP, type D3DMATRIX, type D3DPRESENT_PARAMETERS, type D3DRECT, type D3DSURFACE_DESC, type HRESULT,
  type IDirect3DBaseTexture8, type IDirect3DCubeTexture8, type IDirect3DDevice8, type IDirect3DIndexBuffer8, type IDirect3DSurface8, type IDirect3DTexture8, type IDirect3DVertexBuffer8, type IDirect3DVolumeTexture8,
  type POINT, type RECT,
} from '../engine/d3d8.ts'
import { giveBack } from '../engine/giveback.ts'
import { type FormatInfo, formatInfo, formatPitch, formatRows } from '../engine/d3dformat.ts'
import type { Ref } from '../engine/ref.ts'
import { checksum } from './checksum.ts'
import { defaultStates, Direct3D8, type Screen, usable } from './d3d8.ts'
import { type Card, type Look, OP, type PictureTime, type Tape, type ToEngine } from './d3d8tape.ts'
import { Places } from './places.ts'
import { Rest } from './rest.ts'

const PIECE = 1 << 20
/** So many tapes are on their way at once, and pieces for these stay, as many as the largest of the last ones had. A battle has 2 to 6 in each. While a map loads there are many more, which go. */
const AWAY = 4, MOST_SPARE = 24
/** A larger one that comes back, such as the picture of a film or the corners of a whole ground, waits so many tapes for whoever needs as much again. */
const WAITS = 60
/** More than this waits for no Present: a map loads. Then the other worker takes it in while this one goes on, and it does not lie here as a whole. */
const MOST = 16 << 20
/** Up to so many bytes a tape goes as large as it is, and the memory in which it was written stays here. Browsers copy what goes from one worker to another, Firefox by way of another process, and a game at rest fills a thirtieth of it. */
const SMALL = 1 << 18
const NOWHERE = 1 << 30

const viewsOf = (memory: ArrayBuffer): D3DPOINTER => {
  const pointer = new D3DPOINTER()
  pointer.u8 = new Uint8Array(memory)
  pointer.u16 = new Uint16Array(memory)
  pointer.u32 = new Uint32Array(memory)
  pointer.f32 = new Float32Array(memory)
  return pointer
}

export class Recorder {
  w = new Int32Array(1 << 18)
  f = new Float32Array(this.w.buffer)
  count = 0
  pieces: D3DPOINTER[] = []
  bytes = 0
  /** Where `space` has found room. */
  piece = 0
  at = 0
  /** What the other worker says of its card. */
  cooperative: HRESULT = D3D_OK
  /** Whether a tape would show anything new. */
  readonly rest = new Rest()
  private used = PIECE
  private readonly freeWords: ArrayBuffer[] = []
  private readonly freePieces: ArrayBuffer[] = []
  private readonly freeLarge: { memory: ArrayBuffer; since: number }[] = []
  private tapes = 0
  /** How many pieces the largest of the last tapes had: one of a hundred tapes ago counts half. */
  private usual = 1

  /** A command of so many words, the first included. Returns the place of its first argument. */
  op(code: number, length: number): number {
    if (this.count + length > this.w.length) {
      const more = new Int32Array(Math.max(this.w.length * 2, this.count + length))
      more.set(this.w)
      this.w = more
      this.f = new Float32Array(more.buffer)
    }
    const at = this.count
    this.w[at] = code | (length << 8)
    this.count = at + length
    return at + 1
  }
  space(bytes: number): D3DPOINTER {
    bytes = (bytes + 3) & ~3
    this.bytes += bytes
    if (this.used + bytes > PIECE) {
      this.pieces.push(viewsOf(bytes > PIECE ? this.large(bytes) : this.freePieces.pop() ?? new ArrayBuffer(PIECE)))
      this.used = 0
    }
    this.piece = this.pieces.length - 1
    this.at = this.used
    this.used += bytes
    const piece = this.pieces[this.piece]!
    if (this.rest.isClean) piece.u8.fill(0, this.at, this.at + bytes)
    return piece
  }
  private large(bytes: number): ArrayBuffer {
    const at = this.freeLarge.findIndex(({ memory: { byteLength } }) => byteLength >= bytes && byteLength <= 2 * bytes)
    return at < 0 ? new ArrayBuffer(bytes) : this.freeLarge.splice(at, 1)[0]!.memory
  }
  take(time: PictureTime | null): Tape {
    const { w, count, pieces, bytes } = this
    if (4 * count + bytes <= SMALL && pieces.length <= 1) {
      this.tapes++
      const small = { words: w.slice(0, count).buffer, count, pieces: pieces.map(({ u8 }) => u8.slice(0, this.used).buffer as ArrayBuffer), bytes, time, sent: performance.now() }
      this.again()
      return small
    }
    const tape = { words: this.w.buffer as ArrayBuffer, count: this.count, pieces: this.pieces.map(({ u8 }) => u8.buffer as ArrayBuffer), bytes: this.bytes, time, sent: performance.now() }
    if (time) this.usual = Math.max(this.pieces.length, this.usual * 0.993)
    const words = this.freeWords.pop() ?? new ArrayBuffer(tape.words.byteLength)
    this.w = new Int32Array(words)
    this.f = new Float32Array(words)
    this.count = this.bytes = 0
    this.pieces = []
    this.used = PIECE
    this.tapes++
    while (this.freeLarge.length > 0 && this.freeLarge[0]!.since + WAITS < this.tapes) giveBack(this.freeLarge.shift()!.memory)
    return tape
  }
  /** Nobody needs to see what is on it, and it begins anew. */
  again(): void {
    for (const { u8 } of this.pieces) if (u8.byteLength === PIECE) this.freePieces.push(u8.buffer as ArrayBuffer)
    this.count = this.bytes = 0
    this.pieces = []
    this.used = PIECE
  }
  /** More than MOST is on the tape, and no picture is being drawn: then what there is may go. */
  onFull = (): void => {}
  /** What the crate gets to know: one of TELL, and what its function takes. */
  tellCrate(what: number, number: number, ...parts: (Uint32Array | Float32Array | Uint8Array)[]): void {
    if (this.bytes > MOST) this.onFull()
    const size = parts.reduce((sum, { byteLength }) => sum + byteLength, 0)
    const { u8 } = this.space(size || 4)
    let to = this.at
    for (const { buffer, byteOffset, byteLength } of parts) {
      u8.set(new Uint8Array(buffer, byteOffset, byteLength), to)
      to += byteLength
    }
    const at = this.op(OP.CRATE, 6), { w } = this
    w[at] = what
    w[at + 1] = number
    w[at + 2] = size
    w[at + 3] = this.piece
    w[at + 4] = this.at
  }
  /** Pictures for the crate: SKIN in d3d8tape.ts. */
  tellSkin(number: number, [min, mag, wrapU, wrapV]: readonly number[], isFlat: boolean, textures: readonly Texture[], isBody = false): void {
    for (const texture of textures) {
      // The layers of an array are made of all bytes, also of those that the other worker has had already.
      if (!isFlat) for (const surface of texture.surfaces) surface.touch(0, 0, surface.width, surface.height)
      texture.send()
      texture.device.changed.delete(texture)
    }
    const at = this.op(OP.SKIN, 8 + textures.length), { w } = this
    ;[number, min!, mag!, wrapU!, wrapV!, isFlat ? 1 : isBody ? 2 : 0, textures.length, ...textures.map(texture => texture.number)].forEach((value, i) => void (w[at + i] = value))
  }
  /** The crate draws here. */
  turn(stage: number, time: number): void {
    const at = this.op(OP.WORLD, 3)
    this.w[at] = stage
    this.f[at + 1] = time
  }
  /** The better light darkens here in place of the next draw: OP.DARKEN. */
  darken(color: number, mask: number): void {
    const at = this.op(OP.DARKEN, 3)
    this.w[at] = color
    this.w[at + 1] = mask
  }
  /** Water is drawn from here on, or until here: then the time of the game's clock. */
  water(time: number | null): void {
    const at = this.op(OP.WATER, 3)
    this.w[at] = time === null ? 1 : 0
    this.f[at + 1] = time ?? 0
  }
  /** What lies on the ground, in the light of the map, is drawn from here on, or until here: PAINTED. */
  painted(what: 0 | 1 | 2 | 3): void { this.w[this.op(OP.PAINTED, 2)] = what }
  /** The original's tracks of vehicles are drawn from here on, or until here. */
  tracks(isBegin: boolean, time: number): void {
    const at = this.op(OP.TRACKS, 3)
    this.w[at] = isBegin ? 1 : 0
    this.f[at + 1] = time
  }
  /** What is drawn from here on the crate may have a model of ours for, by its number there, and it has drawn that already. Null: for nothing, or until here. */
  instead(model: number | null): void {
    const number = model === null ? 0 : model + 1
    if (number !== this.isInstead) this.w[this.op(OP.INSTEAD, 2)] = this.isInstead = number
  }
  private isInstead = 0
  /** The world is drawn. */
  done(): void { this.op(OP.DONE, 1) }
  /** The other worker needs it no more. */
  back({ words, pieces }: ToEngine['returned']): void {
    if (words.byteLength <= SMALL) return // See SMALL: nobody can write another one into that.
    if (this.freeWords.length < 4) this.freeWords.push(words)
    else giveBack(words)
    for (const piece of pieces) {
      if (piece.byteLength === PIECE) this.freePieces.push(piece)
      else if (this.freeLarge.length < AWAY) this.freeLarge.push({ memory: piece, since: this.tapes })
      else giveBack(piece)
    }
    for (const most = Math.min(MOST_SPARE, Math.ceil(AWAY * this.usual)); this.freePieces.length > most;) giveBack(this.freePieces.pop())
  }
}

let lastNumber = 0

abstract class Resource {
  refs = 1
  readonly number = ++lastNumber
  declare readonly device: RecordingDevice
  constructor(device: RecordingDevice) { this.device = device }
  AddRef(): number { return ++this.refs }
  Release(): number {
    if (--this.refs === 0) {
      this.device.changed.delete(this as never)
      const { tape } = this.device
      tape.w[tape.op(OP.FREE, 2)] = this.number
    }
    return this.refs
  }
  PreLoad(): void {}
}

class Buffer extends Resource {
  private memory: D3DPOINTER | null = null
  declare readonly size: number
  declare readonly isDynamic: boolean
  declare readonly isIndices: boolean
  private from = NOWHERE
  private to = 0
  constructor(device: RecordingDevice, size: number, usage: number, kind: number, pool: number, isIndices: boolean) {
    super(device)
    this.size = size
    this.isDynamic = (usage & D3DUSAGE_DYNAMIC) !== 0
    this.isIndices = isIndices
    const { tape } = device, at = tape.op(isIndices ? OP.INDEXBUFFER : OP.VERTEXBUFFER, 6)
    tape.w[at] = this.number
    tape.w[at + 1] = size
    tape.w[at + 2] = usage
    tape.w[at + 3] = kind
    tape.w[at + 4] = pool
  }
  GetType(): number { return this.isIndices ? D3DRTYPE_INDEXBUFFER : D3DRTYPE_VERTEXBUFFER }
  Lock(OffsetToLock: number, SizeToLock: number, ppbData: D3DPOINTER, Flags: number): HRESULT {
    const size = SizeToLock || this.size - OffsetToLock
    if (OffsetToLock + size > this.size) return D3DERR_INVALIDCALL
    if (this.isDynamic) {
      const { tape } = this.device
      const piece = tape.space(size)
      ppbData.set(piece, tape.at)
      const at = tape.op(OP.WRITEDYNAMIC, 9), { w } = tape
      w[at] = this.number
      w[at + 1] = OffsetToLock
      w[at + 2] = size
      w[at + 3] = tape.piece
      w[at + 4] = tape.at
      w[at + 5] = Flags
      w[at + 6] = this.device.stride > 0 && !this.isIndices ? this.device.who : 0
      w[at + 7] = this.device.stride
      return D3D_OK
    }
    this.memory ??= new D3DPOINTER().alloc(this.size)
    ppbData.set(this.memory, OffsetToLock)
    if (Flags & D3DLOCK_READONLY) return D3D_OK
    this.from = Math.min(this.from, OffsetToLock & ~3)
    this.to = Math.max(this.to, OffsetToLock + size)
    this.device.changed.add(this)
    return D3D_OK
  }
  Unlock(): HRESULT { return D3D_OK }
  send(): void {
    const { tape } = this.device, size = this.to - this.from
    tape.space(size).u8.set(this.memory!.u8.subarray(this.from, this.to), tape.at)
    const at = tape.op(OP.WRITE, 6), { w } = tape
    w[at] = this.number
    w[at + 1] = this.from
    w[at + 2] = size
    w[at + 3] = tape.piece
    w[at + 4] = tape.at
    this.from = NOWHERE
    this.to = 0
  }
}

let hasWarned = false
function warn(what: string): void {
  if (!hasWarned) console.warn(`The picture is drawn elsewhere: ${what}`)
  hasWarned = true
}

class Surface implements IDirect3DSurface8 {
  declare readonly device: RecordingDevice
  /** Null is the screen, its depth buffer, or a picture in memory. */
  declare readonly container: Texture | null
  declare readonly index: number
  declare readonly width: number
  declare readonly height: number
  declare readonly depth: number
  declare readonly format: D3DFORMAT
  declare readonly info: FormatInfo
  declare readonly usage: number
  declare readonly pool: number
  declare readonly pitch: number
  private refs = 1
  private memory: D3DPOINTER | null = null
  private left = NOWHERE
  private top = NOWHERE
  private right = 0
  private bottom = 0
  constructor(device: RecordingDevice, container: Texture | null, index: number, width: number, height: number, depth: number, format: D3DFORMAT, usage: number, pool: number) {
    this.device = device
    this.container = container
    this.index = index
    this.width = width
    this.height = height
    this.depth = depth
    this.format = format
    this.info = formatInfo(format)
    this.usage = usage
    this.pool = pool
    this.pitch = formatPitch(this.info, width)
  }
  AddRef(): number { return this.container ? this.container.AddRef() : ++this.refs }
  Release(): number { return this.container ? this.container.Release() : --this.refs }
  get isTarget(): boolean { return (this.usage & D3DUSAGE_RENDERTARGET) !== 0 }
  get rows(): number { return formatRows(this.info, this.height) }
  GetDesc(pDesc: D3DSURFACE_DESC): HRESULT {
    pDesc.Format = this.format
    pDesc.Type = D3DRTYPE_SURFACE
    pDesc.Usage = this.usage
    pDesc.Pool = this.pool
    pDesc.Size = this.pitch * this.rows * this.depth
    pDesc.MultiSampleType = 0
    pDesc.Width = this.width
    pDesc.Height = this.height
    return D3D_OK
  }
  get hasBytes(): boolean { return this.memory !== null }
  bytes(): D3DPOINTER { return (this.memory ??= new D3DPOINTER().alloc(this.pitch * this.rows * this.depth)) }
  letGo(): void {
    giveBack(this.memory?.u8.buffer)
    this.memory = null
  }
  LockRect(pLockedRect: D3DLOCKED_RECT, pRect: RECT | null, Flags: number): HRESULT {
    if (this.usage & D3DUSAGE_DEPTHSTENCIL) return D3DERR_INVALIDCALL
    if (this.isTarget) warn('what is drawn cannot be read')
    pLockedRect.Pitch = this.pitch
    const { left, top, right, bottom } = pRect ?? { left: 0, top: 0, right: this.width, bottom: this.height }
    if (left < 0 || top < 0 || right > this.width || bottom > this.height) return D3DERR_INVALIDCALL
    const unit = this.info.block ? 4 : 1
    pLockedRect.set(this.bytes(), Math.trunc(top / unit) * this.pitch + Math.trunc(left / unit) * this.info.bytes)
    if (!(Flags & (D3DLOCK_READONLY | D3DLOCK_NO_DIRTY_UPDATE))) this.touch(left, top, right, bottom)
    return D3D_OK
  }
  UnlockRect(): HRESULT { return D3D_OK }
  lockBox(pLockedVolume: D3DLOCKED_BOX, pBox: D3DBOX | null, Flags: number): HRESULT {
    pLockedVolume.RowPitch = this.pitch
    pLockedVolume.SlicePitch = this.pitch * this.rows
    pLockedVolume.set(this.bytes(), pBox ? pBox.Front * this.pitch * this.rows + pBox.Top * this.pitch + pBox.Left * this.info.bytes : 0)
    if (!(Flags & D3DLOCK_READONLY)) this.touch(0, 0, this.width, this.height)
    return D3D_OK
  }
  touch(left: number, top: number, right: number, bottom: number): void {
    if (!this.container || this.pool === D3DPOOL_SYSTEMMEM || this.pool === D3DPOOL_SCRATCH) return
    if (left < this.left) this.left = left
    if (top < this.top) this.top = top
    if (right > this.right) this.right = right
    if (bottom > this.bottom) this.bottom = bottom
    this.device.changed.add(this.container)
  }
  send(): void {
    if (this.right <= this.left || !this.memory) return
    const { tape } = this.device, unit = this.info.block ? 4 : 1
    const left = this.left & -unit, top = this.top & -unit
    const right = Math.min(this.width, (this.right + unit - 1) & -unit), bottom = Math.min(this.height, (this.bottom + unit - 1) & -unit)
    const bytes = Math.ceil((right - left) / unit) * this.info.bytes, rows = Math.ceil((bottom - top) / unit), slice = this.pitch * this.rows
    const to = tape.space(bytes * rows * this.depth).u8, { u8 } = this.memory
    for (let z = 0, o = tape.at; z < this.depth; z++) {
      for (let y = 0; y < rows; y++, o += bytes) {
        const from = z * slice + (top / unit + y) * this.pitch + (left / unit) * this.info.bytes
        to.set(u8.subarray(from, from + bytes), o)
      }
    }
    const at = tape.op(OP.PIXELS, 9), { w } = tape
    w[at] = this.container!.number
    w[at + 1] = this.index
    w[at + 2] = left
    w[at + 3] = top
    w[at + 4] = right
    w[at + 5] = bottom
    w[at + 6] = tape.piece
    w[at + 7] = tape.at
    this.left = this.top = NOWHERE
    this.right = this.bottom = 0
  }
}

export class Texture extends Resource {
  declare readonly kind: 1 | 2 | 3
  declare readonly levels: number
  readonly surfaces: Surface[] = []
  /** Of the file that it is from: D3D8.Shows. */
  sum: [number, number] | null = null
  private lod = 0
  constructor(device: RecordingDevice, kind: 1 | 2 | 3, width: number, height: number, depth: number, levels: number, usage: number, format: D3DFORMAT, pool: number) {
    super(device)
    const all = Math.floor(Math.log2(Math.max(width, height, depth))) + 1
    this.kind = kind
    this.levels = levels ? Math.min(levels, all) : all
    const { tape } = device, at = tape.op(OP.TEXTURE, 10), { w } = tape
    ;[this.number, kind, width, height, depth, this.levels, usage, format, pool].forEach((value, i) => void (w[at + i] = value))
    for (let face = 0; face < (kind === 2 ? 6 : 1); face++) {
      for (let level = 0; level < this.levels; level++) {
        const part = (n: number): number => Math.max(1, n >> level)
        this.surfaces.push(new Surface(device, this, this.surfaces.length, part(width), part(height), part(depth), format, usage, pool))
      }
    }
  }
  GetType(): number { return this.kind === 1 ? D3DRTYPE_TEXTURE : this.kind === 2 ? D3DRTYPE_CUBETEXTURE : D3DRTYPE_VOLUMETEXTURE }
  SetLOD(LODNew: number): number {
    const old = this.lod
    this.lod = Math.min(LODNew, this.levels - 1)
    if (this.lod !== old) {
      const { tape } = this.device, at = tape.op(OP.SETLOD, 3)
      tape.w[at] = this.number
      tape.w[at + 1] = this.lod
    }
    return old
  }
  GetLevelCount(): number { return this.levels }
  /** Whether what was written into it is still here. */
  get hasBytes(): boolean { return this.surfaces.every(surface => surface.hasBytes) }
  send(): void { for (const surface of this.surfaces) surface.send() }
  override PreLoad(): void {
    this.send()
    this.device.changed.delete(this)
    const { tape } = this.device
    tape.w[tape.op(OP.PRELOAD, 2)] = this.number
    for (const surface of this.surfaces) surface.letGo()
  }
  GetLevelDesc(Level: number, pDesc: D3DSURFACE_DESC): HRESULT { return this.surfaces[Level]?.GetDesc(pDesc) ?? D3DERR_INVALIDCALL }
  GetSurfaceLevel(Level: number, pp: Ref<IDirect3DSurface8 | null>): HRESULT {
    const surface = this.surfaces[Level]
    if (!surface) return D3DERR_INVALIDCALL
    surface.AddRef()
    pp.value = surface
    return D3D_OK
  }
}
class PlaneTexture extends Texture implements IDirect3DTexture8 {
  LockRect(Level: number, pLockedRect: D3DLOCKED_RECT, pRect: RECT | null, Flags: number): HRESULT { return this.surfaces[Level]?.LockRect(pLockedRect, pRect, Flags) ?? D3DERR_INVALIDCALL }
  UnlockRect(_Level: number): HRESULT { return D3D_OK }
}
class CubeTexture extends Texture implements IDirect3DCubeTexture8 {
  LockRect(FaceType: number, Level: number, pLockedRect: D3DLOCKED_RECT, pRect: RECT | null, Flags: number): HRESULT {
    return this.surfaces[(FaceType - D3DCUBEMAP_FACE_POSITIVE_X) * this.levels + Level]?.LockRect(pLockedRect, pRect, Flags) ?? D3DERR_INVALIDCALL
  }
  UnlockRect(_FaceType: number, _Level: number): HRESULT { return D3D_OK }
}
class VolumeTexture extends Texture implements IDirect3DVolumeTexture8 {
  LockBox(Level: number, pLockedVolume: D3DLOCKED_BOX, pBox: D3DBOX | null, Flags: number): HRESULT { return this.surfaces[Level]?.lockBox(pLockedVolume, pBox, Flags) ?? D3DERR_INVALIDCALL }
  UnlockBox(_Level: number): HRESULT { return D3D_OK }
}

const STAGES = 8
const identity = (): Float32Array => {
  const m = new Float32Array(16)
  m[0] = m[5] = m[10] = m[15] = 1
  return m
}
const verticesOf = (type: number, primitives: number): number =>
  type === D3DPT_POINTLIST ? primitives : type === D3DPT_LINELIST ? 2 * primitives : type === D3DPT_LINESTRIP ? primitives + 1 : type === D3DPT_TRIANGLELIST ? 3 * primitives : primitives + 2

/** Tells where the camera stands whenever it has moved. */
function tellLooks(tell: (look: Look) => void): void {
  const last = new Float32Array(12)
  let since = 0
  D3D8.Looks = (view, at) => {
    if (last.some((value, i) => value !== view[i])) {
      const matrix = identity()
      for (let row = 0; row < 3; row++) for (let k = 0; k < 4; k++) matrix[4 * k + row] = view[4 * row + k]!
      last.set(view)
      tell({ view: matrix, at, since, sent: performance.now() })
    }
    since = at
  }
}

/** `hand` gets each tape, `tell` where the camera stands between them, and `time` says what the picture shows that is done now. The desktop and the modes are those of `screen`, and nobody draws into its canvas. */
export function installRecorder(screen: Screen, card: Card, time: () => PictureTime, hand: (tape: Tape) => void, tell: (look: Look) => void): Recorder {
  const tape = new Recorder()
  tellLooks(tell)
  class Recording3D extends Direct3D8 {
    override GetDeviceCaps(_Adapter: number, _DeviceType: number, pCaps: D3DCAPS8): HRESULT {
      Object.assign(pCaps, card.caps)
      return D3D_OK
    }
    override CreateDevice(_Adapter: number, _DeviceType: number, _hFocusWindow: unknown, _BehaviorFlags: number, parameters: D3DPRESENT_PARAMETERS, pp: Ref<IDirect3DDevice8 | null>): HRESULT {
      pp.value = new RecordingDevice(this, tape, time, hand, parameters)
      return D3D_OK
    }
  }
  D3D8.Direct3DCreate8 = () => new Recording3D(screen, null)
  return tape
}

export class RecordingDevice implements IDirect3DDevice8 {
  declare readonly d3d: Direct3D8
  declare readonly tape: Recorder
  private declare readonly time: () => PictureTime
  private declare readonly hand: (tape: Tape) => void
  /** What was written into memory and is not on the tape yet. */
  readonly changed = new Set<Buffer | Texture>()
  who = 0
  stride = 0
  private toldWho = 0
  private readonly placed = new Places()
  private readonly rs = new Uint32Array(256)
  private readonly tss = new Uint32Array(32 * STAGES)
  private readonly textures: (Texture | null)[] = Array.from({ length: STAGES }, () => null)
  private readonly matrices = new Map<number, Float32Array>()
  private readonly material = new D3DMATERIAL8()
  private readonly lights: { light: D3DLIGHT8; on: boolean }[] = []
  private readonly viewport = new D3DVIEWPORT8()
  private readonly constants = new Float32Array(96 * 4)
  private readonly pixelConstants = new Float32Array(8 * 4)
  private shader = 0
  private pixel = 0
  private readonly streams: { buffer: Buffer | null; stride: number }[] = Array.from({ length: 16 }, () => ({ buffer: null, stride: 0 }))
  private indices: Buffer | null = null
  private baseVertex = 0
  private declare backBuffer: Surface
  private backDepth: Surface | null = null
  private declare target: Surface
  private depth: Surface | null = null
  private lastShader = 1

  constructor(d3d: Direct3D8, tape: Recorder, time: () => PictureTime, hand: (tape: Tape) => void, parameters: D3DPRESENT_PARAMETERS) {
    this.d3d = d3d
    this.tape = tape
    this.time = time
    this.hand = hand
    this.setUp(parameters)
    D3D8.Shows = (texture, from, colour = 0, places = []) => {
      const own = texture as unknown as Texture
      own.sum = from instanceof Uint8Array ? checksum(from) : (from as unknown as Texture).sum
      if (!own.sum) return
      const { width, height } = own.surfaces[0]!, size = [width, height, width, height]
      const at = this.tape.op(OP.SHOWS, 6 + 4 * places.length), { w } = this.tape
      w[at] = own.number
      w[at + 1] = own.sum[0]
      w[at + 2] = own.sum[1]
      w[at + 3] = colour
      w[at + 4] = places.length
      places.forEach((place, i) => w.set(place.map((part, side) => Math.round(part * size[side]!)), at + 5 + 4 * i))
    }
    D3D8.ShowsPieces = (texture, pieces) => {
      const own = texture as unknown as Texture
      own.send() // What is said of a texture is said behind its bytes.
      own.device.changed.delete(own)
      const at = this.tape.op(OP.PIECES, 3 + 5 * pieces.length), { w } = this.tape
      w[at] = own.number
      w[at + 1] = pieces.length
      pieces.forEach(({ from, x, y, size }, i) => w.set([...(from ? checksum(from) : [0, 0]), x, y, size], at + 2 + 5 * i))
    }
    D3D8.Moves = (who, place, stride) => {
      this.who = D3D8.Who = who
      this.stride = stride ?? 0
      if (place === null || !this.placed.add(who, 1)) return
      const at = this.tape.op(OP.PLACE, 14), { f } = this.tape
      this.tape.w[at] = who
      for (let i = 0; i < 12; i++) f[at + 1 + i] = place[i]!
    }
  }
  AddRef(): number { return 1 }
  Release(): number { return 0 }

  private setUp(parameters: D3DPRESENT_PARAMETERS): void {
    const { canvas } = this.d3d.screen
    const width = (parameters.BackBufferWidth ||= canvas.width), height = (parameters.BackBufferHeight ||= canvas.height)
    if (canvas.width !== width) canvas.width = width
    if (canvas.height !== height) canvas.height = height
    parameters.BackBufferFormat ||= D3DFMT_X8R8G8B8
    this.backBuffer = this.target = new Surface(this, null, 0, width, height, 1, parameters.BackBufferFormat, D3DUSAGE_RENDERTARGET, D3DPOOL_DEFAULT)
    this.backDepth = this.depth = parameters.EnableAutoDepthStencil ? new Surface(this, null, 0, width, height, 1, parameters.AutoDepthStencilFormat, D3DUSAGE_DEPTHSTENCIL, D3DPOOL_DEFAULT) : null
    for (let i = 0; i < STAGES; i++) this.SetTexture(i, null)
    for (let i = 0; i < 16; i++) this.SetStreamSource(i, null, 0)
    this.SetIndices(null, 0)
    defaultStates(this.rs, this.tss, parameters)
    this.shader = this.pixel = 0
    this.constants.fill(0)
    this.pixelConstants.fill(0)
    this.lights.length = 0
    this.matrices.clear()
    this.whole()
    const at = this.tape.op(OP.RESET, 6), { w } = this.tape
    w[at] = width
    w[at + 1] = height
    w[at + 2] = parameters.BackBufferFormat
    w[at + 3] = this.backDepth ? 1 : 0
    w[at + 4] = parameters.AutoDepthStencilFormat
    this.begin()
    this.tape.onFull = () => { if (!this.isInScene) this.handOver() }
  }
  private whole(): void {
    const { viewport, target } = this
    viewport.X = viewport.Y = viewport.MinZ = 0
    viewport.Width = target.width
    viewport.Height = target.height
    viewport.MaxZ = 1
  }

  /** All states at the start of a tape. */
  private begin(): void {
    const { tape } = this
    this.placed.clear()
    this.toldWho = 0
    this.tellTarget()
    this.tellViewport()
    const at = tape.op(OP.STATES, 1 + 256 + 32 * STAGES)
    tape.w.set(this.rs, at)
    tape.w.set(this.tss, at + 256)
    for (let i = 0; i < STAGES; i++) this.tellTexture(i)
    for (const state of [D3DTS_WORLD, D3DTS_VIEW, D3DTS_PROJECTION, ...Array.from({ length: STAGES }, (_, i) => D3DTS_TEXTURE0 + i)]) this.tellTransform(state, this.matrix(state))
    this.tellMaterial()
    this.lights.forEach((_, i) => this.tellLight(i))
    this.tell(OP.SETSHADER, this.shader)
    this.tell(OP.SETPIXELSHADER, this.pixel)
    this.tellConstants(OP.CONSTANTS, 0, this.constants, 96)
    this.tellConstants(OP.PIXELCONSTANTS, 0, this.pixelConstants, 8)
    this.streams.forEach((_, i) => i < 2 && this.tellStream(i))
    this.tellIndices()
  }
  private tell(code: number, value: number): void { this.tape.w[this.tape.op(code, 2)] = value }

  TestCooperativeLevel(): HRESULT { return this.tape.cooperative }
  ResourceManagerDiscardBytes(_Bytes: number): HRESULT { return D3D_OK }
  GetDeviceCaps(pCaps: D3DCAPS8): HRESULT { return this.d3d.GetDeviceCaps(0, 1, pCaps) }
  GetDisplayMode(pMode: D3DDISPLAYMODE): HRESULT {
    this.d3d.GetAdapterDisplayMode(0, pMode)
    pMode.Width = this.backBuffer.width
    pMode.Height = this.backBuffer.height
    return D3D_OK
  }
  SetCursorProperties(_XHotSpot: number, _YHotSpot: number, _pCursorBitmap: IDirect3DSurface8 | null): HRESULT { return D3D_OK }
  SetCursorPosition(_X: number, _Y: number, _Flags: number): void {}
  ShowCursor(_bShow: BOOL): BOOL { return false }
  Reset(parameters: D3DPRESENT_PARAMETERS): HRESULT {
    if (this.tape.cooperative === D3DERR_DEVICELOST) return D3DERR_DEVICELOST
    this.tape.cooperative = D3D_OK
    this.setUp(parameters)
    return D3D_OK
  }
  Present(): HRESULT {
    this.flush()
    const { tape } = this, time = this.time(), news = time.isAtOnce || time.isRehearsal ? 'much' : tape.rest.look(tape, performance.now())
    if (news === 'none') tape.again()
    else this.hand(tape.take({ ...time, isCalm: news === 'calm' }))
    this.begin()
    this.d3d.screen.present()
    return D3D_OK
  }
  SetGammaRamp(_Flags: number, { red, green, blue }: D3DGAMMARAMP): void {
    const at = this.tape.op(OP.GAMMA, 1 + 768), { w } = this.tape
    w.set(red, at)
    w.set(green, at + 256)
    w.set(blue, at + 512)
  }

  /** What was written goes onto the tape before something is drawn with it. */
  /** What there is so far, and the tape begins anew. */
  private handOver(): void {
    this.flush()
    this.hand(this.tape.take(null))
    this.begin()
  }
  private flush(): void {
    if (this.changed.size === 0) return
    for (const thing of this.changed) thing.send()
    this.changed.clear()
  }

  CreateTexture(Width: number, Height: number, Levels: number, Usage: number, Format: D3DFORMAT, Pool: number, pp: Ref<IDirect3DTexture8 | null>): HRESULT {
    if (!usable(Format, Usage)) return D3DERR_NOTAVAILABLE
    if (this.tape.bytes > MOST) this.handOver()
    pp.value = new PlaneTexture(this, 1, Width, Height, 1, Levels, Usage, Format, Pool)
    return D3D_OK
  }
  CreateVolumeTexture(Width: number, Height: number, Depth: number, Levels: number, Usage: number, Format: D3DFORMAT, Pool: number, pp: Ref<IDirect3DVolumeTexture8 | null>): HRESULT {
    if (!usable(Format, Usage) || formatInfo(Format).block) return D3DERR_NOTAVAILABLE
    pp.value = new VolumeTexture(this, 3, Width, Height, Depth, Levels, Usage, Format, Pool)
    return D3D_OK
  }
  CreateCubeTexture(EdgeLength: number, Levels: number, Usage: number, Format: D3DFORMAT, Pool: number, pp: Ref<IDirect3DCubeTexture8 | null>): HRESULT {
    if (!usable(Format, Usage)) return D3DERR_NOTAVAILABLE
    pp.value = new CubeTexture(this, 2, EdgeLength, EdgeLength, 1, Levels, Usage, Format, Pool)
    return D3D_OK
  }
  CreateVertexBuffer(Length: number, Usage: number, FVF: number, Pool: number, pp: Ref<IDirect3DVertexBuffer8 | null>): HRESULT {
    pp.value = new Buffer(this, Length, Usage, FVF, Pool, false)
    return D3D_OK
  }
  CreateIndexBuffer(Length: number, Usage: number, Format: D3DFORMAT, Pool: number, pp: Ref<IDirect3DIndexBuffer8 | null>): HRESULT {
    pp.value = new Buffer(this, Length, Usage, Format, Pool, true)
    return D3D_OK
  }
  CreateImageSurface(Width: number, Height: number, Format: D3DFORMAT, pp: Ref<IDirect3DSurface8 | null>): HRESULT {
    pp.value = new Surface(this, null, 0, Width, Height, 1, Format, 0, D3DPOOL_SYSTEMMEM)
    return D3D_OK
  }
  CopyRects(pSource: IDirect3DSurface8, pRects: readonly RECT[] | null, cRects: number, pDestination: IDirect3DSurface8, pPoints: readonly POINT[] | null): HRESULT {
    const from = pSource as Surface, to = pDestination as Surface
    if (from.format !== to.format && !(from.isTarget && to.isTarget)) return D3DERR_INVALIDCALL
    for (let i = 0; i < Math.max(1, pRects ? cRects : 1); i++) {
      const rect = pRects?.[i], point = pPoints?.[i]
      const left = rect?.left ?? 0, top = rect?.top ?? 0, width = (rect?.right ?? from.width) - left, height = (rect?.bottom ?? from.height) - top
      const x = point?.x ?? left, y = point?.y ?? top
      if (width <= 0 || height <= 0 || x + width > to.width || y + height > to.height) return D3DERR_INVALIDCALL
      if (from.isTarget) {
        this.flush()
        const at = this.tape.op(OP.COPY, 11), { w } = this.tape
        ;[from.container?.number ?? 0, from.index, to.container?.number ?? 0, to.index, left, top, width, height, x, y].forEach((value, k) => void (w[at + k] = value))
        continue
      }
      const { info } = from, unit = info.block ? 4 : 1, bytes = Math.ceil(width / unit) * info.bytes
      const source = from.bytes(), goal = to.bytes()
      for (let row = 0; row < height; row += unit) {
        const at = ((top + row) / unit) * from.pitch + (left / unit) * info.bytes
        goal.u8.set(source.u8.subarray(at, at + bytes), ((y + row) / unit) * to.pitch + (x / unit) * info.bytes)
      }
      to.touch(x, y, x + width, y + height)
    }
    return D3D_OK
  }
  GetFrontBuffer(pDestSurface: IDirect3DSurface8): HRESULT {
    warn('no picture of the screen')
    return (pDestSurface as Surface).format === D3DFMT_A8R8G8B8 ? D3D_OK : D3DERR_INVALIDCALL
  }

  GetRenderTarget(pp: Ref<IDirect3DSurface8 | null>): HRESULT {
    this.target.AddRef()
    pp.value = this.target
    return D3D_OK
  }
  GetDepthStencilSurface(pp: Ref<IDirect3DSurface8 | null>): HRESULT {
    if (!this.depth) return D3DERR_INVALIDCALL
    this.depth.AddRef()
    pp.value = this.depth
    return D3D_OK
  }
  SetRenderTarget(pRenderTarget: IDirect3DSurface8 | null, pNewZStencil: IDirect3DSurface8 | null): HRESULT {
    const target = pRenderTarget as Surface | null
    if (target && !target.isTarget) return D3DERR_INVALIDCALL
    this.depth = pNewZStencil as Surface | null
    if (target && target !== this.target) {
      target.AddRef()
      this.target.Release()
      this.target = target
    }
    this.whole()
    this.tellTarget()
    return D3D_OK
  }
  private tellTarget(): void {
    const at = this.tape.op(OP.TARGET, 4), { w } = this.tape
    w[at] = this.target.container?.number ?? 0
    w[at + 1] = this.target.index
    w[at + 2] = this.depth ? 1 : 0
  }
  private isInScene = false
  BeginScene(): HRESULT {
    this.isInScene = true
    return D3D_OK
  }
  EndScene(): HRESULT {
    this.isInScene = false
    return D3D_OK
  }
  SetViewport(pViewport: { X: number; Y: number; Width: number; Height: number; MinZ: number; MaxZ: number }): HRESULT {
    if (pViewport.X + pViewport.Width > this.target.width || pViewport.Y + pViewport.Height > this.target.height) return D3DERR_INVALIDCALL
    Object.assign(this.viewport, pViewport)
    this.tellViewport()
    return D3D_OK
  }
  private tellViewport(): void {
    const at = this.tape.op(OP.VIEWPORT, 7), { w, f } = this.tape, { X, Y, Width, Height, MinZ, MaxZ } = this.viewport
    w[at] = X
    w[at + 1] = Y
    w[at + 2] = Width
    w[at + 3] = Height
    f[at + 4] = MinZ
    f[at + 5] = MaxZ
  }
  Clear(Count: number, pRects: readonly D3DRECT[] | null, Flags: number, Color: number, Z: number, Stencil: number): HRESULT {
    const rects = pRects ? Count : 0
    const at = this.tape.op(OP.CLEAR, 6 + 4 * rects), { w, f } = this.tape
    w[at] = Flags
    w[at + 1] = Color
    f[at + 2] = Z
    w[at + 3] = Stencil
    w[at + 4] = rects
    for (let i = 0; i < rects; i++) {
      const { x1, y1, x2, y2 } = pRects![i]!
      w.set([x1, y1, x2, y2], at + 5 + 4 * i)
    }
    return D3D_OK
  }

  private matrix(State: number): Float32Array {
    let matrix = this.matrices.get(State)
    if (!matrix) this.matrices.set(State, (matrix = identity()))
    return matrix
  }
  SetTransform(State: number, pMatrix: D3DMATRIX): HRESULT {
    const matrix = this.matrix(State)
    let isSame = true
    for (let i = 0; i < 16; i++) {
      if (matrix[i] === pMatrix[i]) continue
      isSame = false
      matrix[i] = pMatrix[i]!
    }
    if (!isSame) this.tellTransform(State, matrix)
    return D3D_OK
  }
  private tellTransform(State: number, matrix: Float32Array): void {
    const at = this.tape.op(OP.TRANSFORM, 18), { w, f } = this.tape
    w[at] = State
    for (let i = 0; i < 16; i++) f[at + 1 + i] = matrix[i]!
  }
  GetTransform(State: number, pMatrix: D3DMATRIX): HRESULT {
    pMatrix.set(this.matrix(State))
    return D3D_OK
  }
  SetMaterial(pMaterial: D3DMATERIAL8): HRESULT {
    this.material.set(pMaterial)
    this.tellMaterial()
    return D3D_OK
  }
  private tellMaterial(): void {
    let at = this.tape.op(OP.MATERIAL, 18)
    const { f } = this.tape, { Diffuse, Ambient, Specular, Emissive, Power } = this.material
    for (const { r, g, b, a } of [Diffuse, Ambient, Specular, Emissive]) {
      f[at++] = r
      f[at++] = g
      f[at++] = b
      f[at++] = a
    }
    f[at] = Power
  }
  private light(index: number): { light: D3DLIGHT8; on: boolean } {
    while (this.lights.length <= index) {
      const light = new D3DLIGHT8()
      light.Type = 3
      light.Diffuse.init(1, 1, 1, 0)
      light.Direction.init(0, 0, 1)
      this.lights.push({ light, on: false })
    }
    return this.lights[index]!
  }
  SetLight(Index: number, pLight: D3DLIGHT8): HRESULT {
    this.light(Index).light.set(pLight)
    this.tellLight(Index)
    return D3D_OK
  }
  private tellLight(index: number): void {
    const { light, on } = this.lights[index]!
    let at = this.tape.op(OP.LIGHT, 29)
    const { w, f } = this.tape
    w[at++] = index
    w[at++] = on ? 1 : 0
    w[at++] = light.Type
    for (const { r, g, b, a } of [light.Diffuse, light.Specular, light.Ambient]) {
      f[at++] = r
      f[at++] = g
      f[at++] = b
      f[at++] = a
    }
    for (const { x, y, z } of [light.Position, light.Direction]) {
      f[at++] = x
      f[at++] = y
      f[at++] = z
    }
    for (const value of [light.Range, light.Falloff, light.Attenuation0, light.Attenuation1, light.Attenuation2, light.Theta, light.Phi]) f[at++] = value
  }
  LightEnable(Index: number, Enable: BOOL): HRESULT {
    const entry = this.light(Index), on = !!Enable
    if (entry.on === on) return D3D_OK
    entry.on = on
    const at = this.tape.op(OP.LIGHTENABLE, 3)
    this.tape.w[at] = Index
    this.tape.w[at + 1] = on ? 1 : 0
    return D3D_OK
  }
  SetRenderState(State: number, Value: number): HRESULT {
    Value = Value >>> 0
    if (this.rs[State] === Value) return D3D_OK
    this.rs[State] = Value
    const at = this.tape.op(OP.RENDERSTATE, 3)
    this.tape.w[at] = State
    this.tape.w[at + 1] = Value
    return D3D_OK
  }
  GetRenderState(State: number, pValue: Ref<number>): HRESULT {
    pValue.value = this.rs[State]!
    return D3D_OK
  }
  SetTexture(Stage: number, pTexture: IDirect3DBaseTexture8 | null): HRESULT {
    if (Stage >= STAGES) return D3D_OK
    const texture = pTexture as unknown as Texture | null, old = this.textures[Stage]
    if (texture === old) return D3D_OK
    texture?.AddRef()
    this.textures[Stage] = texture
    this.tellTexture(Stage)
    old?.Release()
    return D3D_OK
  }
  private tellTexture(stage: number): void {
    const at = this.tape.op(OP.SETTEXTURE, 3)
    this.tape.w[at] = stage
    this.tape.w[at + 1] = this.textures[stage]?.number ?? 0
  }
  SetTextureStageState(Stage: number, Type: number, Value: number): HRESULT {
    if (Stage >= STAGES) return D3D_OK
    const index = 32 * Stage + Type
    Value = Value >>> 0
    if (this.tss[index] === Value) return D3D_OK
    this.tss[index] = Value
    const at = this.tape.op(OP.STAGESTATE, 4), { w } = this.tape
    w[at] = Stage
    w[at + 1] = Type
    w[at + 2] = Value
    return D3D_OK
  }

  CreateVertexShader(pDeclaration: ArrayLike<number>, pFunction: Uint32Array | null, pHandle: Ref<number>, _Usage: number): HRESULT {
    if (!pFunction) return D3DERR_NOTAVAILABLE
    pHandle.value = this.lastShader += 2
    const at = this.tape.op(OP.SHADER, 4 + pDeclaration.length + pFunction.length), { w } = this.tape
    w[at] = pHandle.value
    w[at + 1] = pDeclaration.length
    w[at + 2] = pFunction.length
    w.set(Array.from(pDeclaration), at + 3)
    w.set(pFunction, at + 3 + pDeclaration.length)
    return D3D_OK
  }
  SetVertexShader(Handle: number): HRESULT {
    if (Handle === this.shader) return D3D_OK
    this.shader = Handle
    this.tell(OP.SETSHADER, Handle)
    return D3D_OK
  }
  DeleteVertexShader(Handle: number): HRESULT {
    this.tell(OP.DELETESHADER, Handle)
    return D3D_OK
  }
  SetVertexShaderConstant(Register: number, pConstantData: Float32Array, ConstantCount: number): HRESULT {
    for (let i = 0; i < 4 * ConstantCount; i++) this.constants[4 * Register + i] = pConstantData[i]!
    this.tellConstants(ConstantCount === 4 && this.isThroughCamera(pConstantData) ? OP.THROUGH : OP.CONSTANTS, Register, pConstantData, ConstantCount)
    return D3D_OK
  }
  /** Whether these are world, view and projection as they are now, in one matrix whose rows are columns. */
  private isThroughCamera(data: Float32Array): boolean {
    const [world, view, projection] = [this.matrix(D3DTS_WORLD), this.matrix(D3DTS_VIEW), this.matrix(D3DTS_PROJECTION)]
    if (projection[11] === 0) return false
    for (let row = 0; row < 4; row++) {
      let x = 0, y = 0, z = 0, w = 0
      for (let k = 0; k < 4; k++) {
        const by = world[4 * row]! * view[k]! + world[4 * row + 1]! * view[4 + k]! + world[4 * row + 2]! * view[8 + k]! + world[4 * row + 3]! * view[12 + k]!
        x += by * projection[4 * k]!
        y += by * projection[4 * k + 1]!
        z += by * projection[4 * k + 2]!
        w += by * projection[4 * k + 3]!
      }
      const isNear = (is: number, given: number): boolean => Math.abs(is - given) <= 1e-4 * (1 + Math.abs(is))
      if (!isNear(x, data[row]!) || !isNear(y, data[4 + row]!) || !isNear(z, data[8 + row]!) || !isNear(w, data[12 + row]!)) return false
    }
    return true
  }
  private tellConstants(code: number, register: number, data: Float32Array, count: number): void {
    const at = this.tape.op(code, 3 + 4 * count), { w, f } = this.tape
    w[at] = register
    w[at + 1] = count
    for (let i = 0; i < 4 * count; i++) f[at + 2 + i] = data[i]!
  }
  CreatePixelShader(pFunction: Uint32Array, pHandle: Ref<number>): HRESULT {
    pHandle.value = this.lastShader += 2
    const at = this.tape.op(OP.PIXELSHADER, 3 + pFunction.length), { w } = this.tape
    w[at] = pHandle.value
    w[at + 1] = pFunction.length
    w.set(pFunction, at + 2)
    return D3D_OK
  }
  SetPixelShader(Handle: number): HRESULT {
    if (Handle === this.pixel) return D3D_OK
    this.pixel = Handle
    this.tell(OP.SETPIXELSHADER, Handle)
    return D3D_OK
  }
  GetPixelShader(pHandle: Ref<number>): HRESULT {
    pHandle.value = this.pixel
    return D3D_OK
  }
  DeletePixelShader(Handle: number): HRESULT { return this.DeleteVertexShader(Handle) }
  SetPixelShaderConstant(Register: number, pConstantData: Float32Array, ConstantCount: number): HRESULT {
    for (let i = 0; i < 4 * ConstantCount; i++) this.pixelConstants[4 * Register + i] = pConstantData[i]!
    this.tellConstants(OP.PIXELCONSTANTS, Register, pConstantData, ConstantCount)
    return D3D_OK
  }
  SetStreamSource(StreamNumber: number, pStreamData: IDirect3DVertexBuffer8 | null, Stride: number): HRESULT {
    const stream = this.streams[StreamNumber]!, buffer = pStreamData as Buffer | null, old = stream.buffer
    if (old === buffer && stream.stride === Stride) return D3D_OK
    if (old !== buffer) buffer?.AddRef()
    stream.buffer = buffer
    stream.stride = Stride
    this.tellStream(StreamNumber)
    if (old !== buffer) old?.Release()
    return D3D_OK
  }
  private tellStream(number: number): void {
    const at = this.tape.op(OP.STREAM, 4), { w } = this.tape, { buffer, stride } = this.streams[number]!
    w[at] = number
    w[at + 1] = buffer?.number ?? 0
    w[at + 2] = stride
  }
  SetIndices(pIndexData: IDirect3DIndexBuffer8 | null, BaseVertexIndex: number): HRESULT {
    const buffer = pIndexData as Buffer | null, old = this.indices
    if (old === buffer && this.baseVertex === BaseVertexIndex) return D3D_OK
    if (old !== buffer) buffer?.AddRef()
    this.indices = buffer
    this.baseVertex = BaseVertexIndex
    this.tellIndices()
    if (old !== buffer) old?.Release()
    return D3D_OK
  }
  private tellIndices(): void {
    const at = this.tape.op(OP.INDICES, 3)
    this.tape.w[at] = this.indices?.number ?? 0
    this.tape.w[at + 1] = this.baseVertex
  }

  private beforeDraw(): void {
    if (this.changed.size > 0) this.flush()
    // Above 0 the number is only for what is written.
    const who = this.stride === 0 ? this.who : this.stride < 0 ? -this.who : 0
    if (who === this.toldWho) return
    this.toldWho = who
    if (who < 0) this.tell(OP.BESIDE, -who)
    else this.tell(OP.WHO, who)
  }
  DrawPrimitive(PrimitiveType: number, StartVertex: number, PrimitiveCount: number): HRESULT {
    if (!PrimitiveCount) return D3D_OK
    this.beforeDraw()
    const at = this.tape.op(OP.DRAW, 4), { w } = this.tape
    w[at] = PrimitiveType
    w[at + 1] = StartVertex
    w[at + 2] = PrimitiveCount
    return D3D_OK
  }
  DrawIndexedPrimitive(PrimitiveType: number, minIndex: number, NumVertices: number, startIndex: number, primCount: number): HRESULT {
    if (!primCount) return D3D_OK
    this.beforeDraw()
    const at = this.tape.op(OP.DRAWINDEXED, 6), { w } = this.tape
    w[at] = PrimitiveType
    w[at + 1] = minIndex
    w[at + 2] = NumVertices
    w[at + 3] = startIndex
    w[at + 4] = primCount
    return D3D_OK
  }
  /** Not of Direct3D: GROUND in d3d8tape.ts. */
  drawGround(part: number, own: number, thrown: number, isMirror: boolean, numbers: Float32Array): void {
    this.beforeDraw()
    const at = this.tape.op(OP.GROUND, 6 + numbers.length), { w, f } = this.tape
    w[at] = part
    w[at + 1] = own
    w[at + 2] = thrown
    w[at + 3] = isMirror ? 1 : 0
    w[at + 4] = numbers.length
    f.set(numbers, at + 5)
  }
  DrawPrimitiveUP(PrimitiveType: number, PrimitiveCount: number, { u8, offset }: D3DPOINTER, stride: number): HRESULT {
    if (!PrimitiveCount) return D3D_OK
    this.beforeDraw()
    const { tape } = this, bytes = verticesOf(PrimitiveType, PrimitiveCount) * stride
    tape.space(bytes).u8.set(u8.subarray(offset, offset + bytes), tape.at)
    const at = tape.op(OP.DRAWUP, 6), { w } = tape
    w[at] = PrimitiveType
    w[at + 1] = PrimitiveCount
    w[at + 2] = tape.piece
    w[at + 3] = tape.at
    w[at + 4] = stride
    this.streams[0]!.buffer?.Release()
    this.streams[0]!.buffer = null
    this.streams[0]!.stride = stride
    return D3D_OK
  }
}
void [D3DFMT_INDEX32, D3DLOCK_DISCARD]
