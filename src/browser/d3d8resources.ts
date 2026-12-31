// The memory of Direct3D 8: buffers of vertices and indices, surfaces and textures. Each keeps its bytes in an ArrayBuffer, which a Lock gives away, and sends what has
// changed to the graphics card when something is drawn with it. Only what was drawn into and what PreLoad has sent live on the card alone; a Lock reads them back.

import {
  type BOOL, D3DCUBEMAP_FACE_POSITIVE_X, D3DERR_INVALIDCALL, D3DERR_NOTAVAILABLE, D3DFMT_A1R5G5B5, D3DFMT_A4R4G4B4, D3DFMT_A8R8G8B8, D3DFMT_DXT1, D3DFMT_INDEX32, D3DFMT_L6V5U5,
  D3DFMT_Q8W8V8U8, D3DFMT_R5G6B5, D3DFMT_V8U8, D3DFMT_VERTEXDATA, D3DFMT_X1R5G5B5, D3DFMT_X4R4G4B4, D3DFMT_X8L8V8U8, D3DFMT_X8R8G8B8, type D3DFORMAT, type D3DINDEXBUFFER_DESC,
  type D3DLOCKED_BOX, type D3DLOCKED_RECT, D3DLOCK_DISCARD, D3DLOCK_NO_DIRTY_UPDATE, D3DLOCK_READONLY, D3DPOINTER, type D3DPOOL, D3DPOOL_SCRATCH, D3DPOOL_SYSTEMMEM,
  type D3DRESOURCETYPE, D3DRTYPE_CUBETEXTURE, D3DRTYPE_INDEXBUFFER, D3DRTYPE_SURFACE, D3DRTYPE_TEXTURE, D3DRTYPE_VERTEXBUFFER, D3DRTYPE_VOLUME, D3DRTYPE_VOLUMETEXTURE,
  type D3DSURFACE_DESC, D3DUSAGE_DEPTHSTENCIL, D3DUSAGE_DYNAMIC, D3DUSAGE_RENDERTARGET, type D3DVERTEXBUFFER_DESC, type D3DVOLUME_DESC, D3D_OK, type D3DBOX, type HRESULT,
  type IDirect3DBaseTexture8, type IDirect3DCubeTexture8, type IDirect3DIndexBuffer8, type IDirect3DResource8, type IDirect3DSurface8, type IDirect3DTexture8,
  type IDirect3DVertexBuffer8, type IDirect3DVolume8, type IDirect3DVolumeTexture8, type RECT,
} from '../engine/d3d8.ts'
import { type FormatInfo, formatInfo, formatPitch, formatRows, packRow, unpackDXT, unpackRow } from '../engine/d3dformat.ts'
import type { Ref } from '../engine/ref.ts'

export type GL = WebGL2RenderingContext

/** What all of them share: the context, and scratch memory on the way to it. */
export class Card {
  readonly gl: GL
  s3tc: WEBGL_compressed_texture_s3tc | null = null
  /** everything that has something on it */
  readonly live = new Set<{ forget(): void }>()
  /** the palette of the formats with one, as D3DCOLOR */
  palette = new Uint32Array(256).fill(0xffffffff)
  private bytes = new D3DPOINTER().alloc(1 << 16)
  private floats = new Float32Array(1 << 14)
  private reader: WebGLFramebuffer | null = null

  constructor(gl: GL) {
    this.gl = gl
    this.extensions()
  }

  /** At the start, and after the card has lost everything */
  extensions(): void {
    this.reader = null
    this.s3tc = this.gl.getExtension('WEBGL_compressed_texture_s3tc')
    this.gl.getExtension('EXT_color_buffer_float')
  }

  scratch(bytes: number): D3DPOINTER {
    if (this.bytes.u8.length < bytes) this.bytes.alloc(Math.max(bytes, this.bytes.u8.length * 2))
    return this.bytes
  }
  scratchFloats(count: number): Float32Array {
    if (this.floats.length < count) this.floats = new Float32Array(count)
    return this.floats
  }

  /** Makes `surface` what the card reads from. */
  readFrom(surface: Surface): void {
    const { gl } = this
    this.reader ??= gl.createFramebuffer()
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.reader)
    surface.attach(gl.READ_FRAMEBUFFER)
  }

  /** Somebody bound a texture of its own, or a vertex array: the device has to look at its bindings again. */
  bindings: () => void = () => {}
  arrays: () => void = () => {}

  /** A new buffer of so many bytes, or with these. What a buffer is bound to first says for ever whether it holds indices; later it is filled as COPY_WRITE_BUFFER. */
  buffer(indices: boolean, data: number | Uint8Array, usage: number): WebGLBuffer {
    const { gl } = this, buffer = gl.createBuffer(), target = indices ? gl.ELEMENT_ARRAY_BUFFER : gl.ARRAY_BUFFER
    if (indices) {
      gl.bindVertexArray(null)
      this.arrays()
    }
    gl.bindBuffer(target, buffer)
    if (typeof data === 'number') gl.bufferData(target, data, usage)
    else gl.bufferData(target, data, usage)
    return buffer
  }
}

export abstract class Resource implements IDirect3DResource8 {
  readonly card: Card
  refs = 1
  priority = 0
  constructor(card: Card) {
    this.card = card
    card.live.add(this)
  }
  AddRef(): number { return ++this.refs }
  Release(): number {
    if (--this.refs === 0) {
      this.card.live.delete(this)
      this.free()
    }
    return this.refs
  }
  SetPriority(PriorityNew: number): number {
    const old = this.priority
    this.priority = PriorityNew
    return old
  }
  GetPriority(): number { return this.priority }
  PreLoad(): void {}
  abstract GetType(): D3DRESOURCETYPE
  /** Gives back what it holds on the card. */
  abstract free(): void
  /** The card has lost everything: what it held is made again from memory. */
  abstract forget(): void
}

// ---- buffers

/** Pointers to the attributes of a vertex as the card keeps them: the byte where vertex 0 lies, and the indices that go with them */
export class VertexArray {
  readonly vao: WebGLVertexArrayObject
  base = -1
  indices: WebGLBuffer | null = null
  constructor(gl: GL) { this.vao = gl.createVertexArray() }
}

/**
 * A static buffer is one buffer of the card, and what has changed in it is sent before the next draw.
 *
 * Of a dynamic one the card has only the part that is drawn. It is sent with bufferData, which gives the buffer new memory while the card still draws from the old:
 * nothing waits, whether the C++ said D3DLOCK_DISCARD or D3DLOCK_NOOVERWRITE, and the attributes keep pointing to its start.
 */
abstract class Buffer extends Resource {
  readonly memory = new D3DPOINTER()
  readonly size: number
  readonly usage: number
  readonly pool: D3DPOOL
  readonly dynamic: boolean
  name: WebGLBuffer | null = null
  /** the bytes that were locked since the last draw */
  private from = 0
  private to: number
  /** the bytes of a dynamic buffer that the card has */
  private first = 0
  private last = 0

  constructor(card: Card, size: number, usage: number, pool: D3DPOOL) {
    super(card)
    this.size = this.to = size
    this.usage = usage
    this.pool = pool
    this.dynamic = (usage & D3DUSAGE_DYNAMIC) !== 0
    this.memory.alloc(size)
  }

  Lock(OffsetToLock: number, SizeToLock: number, ppbData: D3DPOINTER, Flags: number): HRESULT {
    let from = OffsetToLock, to = SizeToLock ? OffsetToLock + SizeToLock : this.size
    if (to > this.size) return D3DERR_INVALIDCALL
    ppbData.set(this.memory, OffsetToLock)
    if (Flags & D3DLOCK_READONLY) return D3D_OK
    if (this.from < this.to && !(this.dynamic && Flags & D3DLOCK_DISCARD)) {
      from = Math.min(from, this.from)
      to = Math.max(to, this.to)
    }
    this.from = from
    this.to = to
    return D3D_OK
  }
  Unlock(): HRESULT { return D3D_OK }

  /** Sees to it that the card has the bytes from `from` to `to`, and returns where byte 0 of the whole lies in its buffer: 0, or before its start. */
  ready(from: number, to: number): number {
    const { gl } = this.card
    const indices = this.GetType() === D3DRTYPE_INDEXBUFFER, bytes = this.memory.u8
    const changed = this.from < this.to
    if (this.dynamic) {
      if (this.name && !changed && from >= this.first && to <= this.last) return -this.first
      this.name ??= this.card.buffer(indices, 0, gl.STREAM_DRAW)
      // All that was locked goes at once: the next draws take other parts of it.
      this.first = (changed ? Math.min(from, this.from) : from) & ~3
      this.last = Math.min(((changed ? Math.max(to, this.to) : to) + 3) & ~3, bytes.length)
      gl.bindBuffer(gl.COPY_WRITE_BUFFER, this.name)
      gl.bufferData(gl.COPY_WRITE_BUFFER, bytes, gl.STREAM_DRAW, this.first, this.last - this.first)
      this.from = this.to = 0
      return -this.first
    }
    if (!this.name) this.name = this.card.buffer(indices, bytes, gl.STATIC_DRAW)
    else if (changed) {
      const start = this.from & ~3
      gl.bindBuffer(gl.COPY_WRITE_BUFFER, this.name)
      gl.bufferSubData(gl.COPY_WRITE_BUFFER, start, bytes, start, ((this.to + 3) & ~3) - start)
    }
    this.from = this.to = 0
    return 0
  }

  free(): void {
    if (this.name) this.card.gl.deleteBuffer(this.name)
    this.forget()
  }
  forget(): void {
    this.name = null
    this.from = this.first = this.last = 0
    this.to = this.size
  }
}

export class VertexBuffer extends Buffer implements IDirect3DVertexBuffer8 {
  readonly FVF: number
  /** A vertex array for each layout and, in a static buffer, each first vertex that was drawn with, so that a mesh costs one call and not one for each attribute. */
  readonly arrays = new Map<number, VertexArray>()
  constructor(card: Card, size: number, usage: number, FVF: number, pool: D3DPOOL) {
    super(card, size, usage, pool)
    this.FVF = FVF
  }
  GetType(): D3DRESOURCETYPE { return D3DRTYPE_VERTEXBUFFER }
  GetDesc(pDesc: D3DVERTEXBUFFER_DESC): HRESULT {
    pDesc.Format = D3DFMT_VERTEXDATA
    pDesc.Type = D3DRTYPE_VERTEXBUFFER
    pDesc.Usage = this.usage
    pDesc.Pool = this.pool
    pDesc.Size = this.size
    pDesc.FVF = this.FVF
    return D3D_OK
  }
  override free(): void {
    for (const { vao } of this.arrays.values()) this.card.gl.deleteVertexArray(vao)
    super.free()
  }
  override forget(): void {
    this.arrays.clear()
    super.forget()
  }
}

export class IndexBuffer extends Buffer implements IDirect3DIndexBuffer8 {
  readonly format: D3DFORMAT
  readonly bytes: number
  constructor(card: Card, size: number, usage: number, format: D3DFORMAT, pool: D3DPOOL) {
    super(card, size, usage, pool)
    this.format = format
    this.bytes = format === D3DFMT_INDEX32 ? 4 : 2
  }
  GetType(): D3DRESOURCETYPE { return D3DRTYPE_INDEXBUFFER }
  GetDesc(pDesc: D3DINDEXBUFFER_DESC): HRESULT {
    pDesc.Format = this.format
    pDesc.Type = D3DRTYPE_INDEXBUFFER
    pDesc.Usage = this.usage
    pDesc.Pool = this.pool
    pDesc.Size = this.size
    return D3D_OK
  }
}

/** What DrawPrimitiveUP is given, sent as a dynamic buffer is */
export class Stream {
  readonly card: Card
  name: WebGLBuffer | null = null
  private readonly indices: boolean

  constructor(card: Card, indices: boolean) {
    this.card = card
    this.indices = indices
  }
  put(from: Uint8Array, offset: number, bytes: number): void {
    const { gl } = this.card
    this.name ??= this.card.buffer(this.indices, 0, gl.STREAM_DRAW)
    gl.bindBuffer(gl.COPY_WRITE_BUFFER, this.name)
    gl.bufferData(gl.COPY_WRITE_BUFFER, from, gl.STREAM_DRAW, offset, bytes)
  }
}

// ---- pictures

/** How the card keeps a format, and how its bytes get there */
interface CardFormat {
  internal: number
  format: number
  type: number
  way: 'same16' | 'swap32' | 'opaque32' | 'turn5551' | 'turn1555x' | 'turn4444' | 'turn4444x' | 'block' | 'unblock' | 'signs' | 'unpack'
}

function cardFormat(card: Card, format: D3DFORMAT, whole: boolean): CardFormat {
  const { gl, s3tc } = card
  const rgba = (way: CardFormat['way']): CardFormat => ({ internal: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, way })
  switch (format) {
    case D3DFMT_A8R8G8B8: return rgba('swap32')
    case D3DFMT_X8R8G8B8: return rgba('opaque32')
    case D3DFMT_R5G6B5: return { internal: gl.RGB565, format: gl.RGB, type: gl.UNSIGNED_SHORT_5_6_5, way: 'same16' }
    case D3DFMT_A1R5G5B5: return { internal: gl.RGB5_A1, format: gl.RGBA, type: gl.UNSIGNED_SHORT_5_5_5_1, way: 'turn5551' }
    case D3DFMT_X1R5G5B5: return { internal: gl.RGB5_A1, format: gl.RGBA, type: gl.UNSIGNED_SHORT_5_5_5_1, way: 'turn1555x' }
    case D3DFMT_A4R4G4B4: return { internal: gl.RGBA4, format: gl.RGBA, type: gl.UNSIGNED_SHORT_4_4_4_4, way: 'turn4444' }
    case D3DFMT_X4R4G4B4: return { internal: gl.RGBA4, format: gl.RGBA, type: gl.UNSIGNED_SHORT_4_4_4_4, way: 'turn4444x' }
    case D3DFMT_V8U8: case D3DFMT_L6V5U5: case D3DFMT_X8L8V8U8: case D3DFMT_Q8W8V8U8: return { internal: gl.RGBA16F, format: gl.RGBA, type: gl.FLOAT, way: 'signs' }
  }
  if (!formatInfo(format).block) return rgba('unpack')
  if (!s3tc || !whole) return rgba('unblock')
  const internal = format === D3DFMT_DXT1 ? s3tc.COMPRESSED_RGBA_S3TC_DXT1_EXT : formatInfo(format).bytes === 16 && isDXT3(format) ? s3tc.COMPRESSED_RGBA_S3TC_DXT3_EXT : s3tc.COMPRESSED_RGBA_S3TC_DXT5_EXT
  return { internal, format: 0, type: 0, way: 'block' }
}
/** DXT2 and DXT3: the last letter of the code */
const isDXT3 = (format: D3DFORMAT): boolean => format >>> 24 === 0x32 || format >>> 24 === 0x33

const signed = (value: number, bits: number): number => Math.max(-1, ((value << (32 - bits)) >> (32 - bits)) / ((1 << (bits - 1)) - 1))

/** Displacements of a bump map: u and v from -1 to 1, a brightness from 0 to 1 */
function unpackSigns(format: D3DFORMAT, from: Uint8Array, o: number, count: number, to: Float32Array, t: number): void {
  for (let i = 0; i < count; i++, t += 4) {
    to[t + 2] = to[t + 3] = 1
    if (format === D3DFMT_L6V5U5) {
      const v = from[o]! | (from[o + 1]! << 8)
      to[t] = signed(v, 5)
      to[t + 1] = signed(v >> 5, 5)
      to[t + 2] = (v >> 10) / 63
      o += 2
      continue
    }
    to[t] = signed(from[o]!, 8)
    to[t + 1] = signed(from[o + 1]!, 8)
    if (format === D3DFMT_V8U8) {
      o += 2
      continue
    }
    if (format === D3DFMT_X8L8V8U8) to[t + 2] = from[o + 2]! / 255
    else {
      to[t + 2] = signed(from[o + 2]!, 8)
      to[t + 3] = signed(from[o + 3]!, 8)
    }
    o += 4
  }
}

const NOWHERE = 1 << 30

/** One level of a texture or of a face of it, or a picture of its own. */
export class Surface implements IDirect3DSurface8 {
  readonly card: Card
  readonly container: Texture | null
  /** GL_TEXTURE_2D or a face of a cube */
  readonly face: number
  readonly level: number
  readonly width: number
  readonly height: number
  readonly depth: number
  readonly format: D3DFORMAT
  readonly info: FormatInfo
  readonly usage: number
  readonly pool: D3DPOOL
  readonly pitch: number
  private refs = 1
  private memory: D3DPOINTER | null = null
  /** what of the memory the card does not have yet */
  private left = NOWHERE
  private top = NOWHERE
  private right = 0
  private bottom = 0
  /** what was drawn into it is newer than the memory */
  drawn = false
  /** a depth buffer, or a target that is no texture */
  private store: WebGLRenderbuffer | null = null
  /** the framebuffers in which it is the picture, with the depth buffer of each */
  readonly framebuffers: { depth: Surface | null; framebuffer: WebGLFramebuffer }[] = []
  /** a depth buffer of its own size, for when it is drawn into with one of another size */
  ownDepth: Surface | null = null

  constructor(card: Card, container: Texture | null, face: number, level: number, width: number, height: number, depth: number, format: D3DFORMAT, usage: number, pool: D3DPOOL) {
    this.card = card
    this.container = container
    this.face = face
    this.level = level
    this.width = width
    this.height = height
    this.depth = depth
    this.format = format
    this.info = formatInfo(format)
    this.usage = usage
    this.pool = pool
    this.pitch = formatPitch(this.info, width)
    if (!container && this.isDepth) card.live.add(this)
  }

  /** A level lives and dies with its texture. */
  AddRef(): number { return this.container ? this.container.AddRef() : ++this.refs }
  Release(): number {
    if (this.container) return this.container.Release()
    if (--this.refs === 0) this.free()
    return this.refs
  }

  get rows(): number { return formatRows(this.info, this.height) }
  get size(): number { return this.pitch * this.rows * this.depth }
  get isTarget(): boolean { return (this.usage & D3DUSAGE_RENDERTARGET) !== 0 }
  get isDepth(): boolean { return (this.usage & D3DUSAGE_DEPTHSTENCIL) !== 0 }
  get dirty(): boolean { return this.right > this.left }

  GetDesc(pDesc: D3DSURFACE_DESC): HRESULT {
    pDesc.Format = this.format
    pDesc.Type = D3DRTYPE_SURFACE
    pDesc.Usage = this.usage
    pDesc.Pool = this.pool
    pDesc.Size = this.size
    pDesc.MultiSampleType = 0
    pDesc.Width = this.width
    pDesc.Height = this.height
    return D3D_OK
  }

  /** The bytes, as new as what was drawn */
  bytes(): D3DPOINTER {
    this.memory ??= new D3DPOINTER().alloc(this.size)
    if (this.drawn) {
      this.drawn = false
      this.readBack(this.memory.u8)
    }
    return this.memory
  }

  LockRect(pLockedRect: D3DLOCKED_RECT, pRect: RECT | null, Flags: number): HRESULT {
    if (this.isDepth) return D3DERR_INVALIDCALL
    if (Flags & D3DLOCK_DISCARD) this.drawn = false
    const memory = this.bytes()
    pLockedRect.Pitch = this.pitch
    if (!pRect) {
      pLockedRect.set(memory, 0)
      if (!(Flags & (D3DLOCK_READONLY | D3DLOCK_NO_DIRTY_UPDATE))) this.touch(0, 0, this.width, this.height)
      return D3D_OK
    }
    if (pRect.left < 0 || pRect.top < 0 || pRect.right > this.width || pRect.bottom > this.height) return D3DERR_INVALIDCALL
    const unit = this.info.block ? 4 : 1
    pLockedRect.set(memory, Math.trunc(pRect.top / unit) * this.pitch + Math.trunc(pRect.left / unit) * this.info.bytes)
    if (!(Flags & (D3DLOCK_READONLY | D3DLOCK_NO_DIRTY_UPDATE))) this.touch(pRect.left, pRect.top, pRect.right, pRect.bottom)
    return D3D_OK
  }
  UnlockRect(): HRESULT { return D3D_OK }
  /** Black, unless somebody has written into it already. */
  blank(): void {
    if (this.dirty) return
    this.bytes()
    this.touch(0, 0, this.width, this.height)
  }
  /** The card has everything: a later Lock reads it back, which a picture in blocks does not allow. */
  letGo(): void {
    if (!this.memory || this.dirty) return
    this.memory = null
    this.drawn = true
  }

  /** This part of the memory has to go to the card. */
  touch(left: number, top: number, right: number, bottom: number): void {
    if (this.pool === D3DPOOL_SYSTEMMEM || this.pool === D3DPOOL_SCRATCH) return
    if (left < this.left) this.left = left
    if (top < this.top) this.top = top
    if (right > this.right) this.right = right
    if (bottom > this.bottom) this.bottom = bottom
    if (this.container) this.container.stale = true
  }
  private clean(): void {
    this.left = this.top = NOWHERE
    this.right = this.bottom = 0
  }

  /** Sends what has changed. The texture is bound to the active unit. */
  send(how: CardFormat): void {
    if (!this.dirty) return
    const { gl } = this.card
    const { memory, format, info, face, level } = this
    let { left, top, right, bottom } = this
    this.clean()
    if (!memory) return
    if (info.block) {
      left &= ~3
      top &= ~3
      right = Math.min(this.width, (right + 3) & ~3)
      bottom = Math.min(this.height, (bottom + 3) & ~3)
      if (how.way === 'unblock') {
        // Rows of blocks as they are, all across: the decoder wants no gaps.
        left = 0
        right = this.width
      }
    }
    const width = right - left, height = bottom - top, count = width * height * this.depth
    const { u8, u16, u32 } = memory
    const { pitch } = this
    const put = (pixels: ArrayBufferView): void => {
      if (this.container?.volume) gl.texSubImage3D(gl.TEXTURE_3D, level, left, top, 0, width, height, this.depth, how.format, how.type, pixels)
      else gl.texSubImage2D(face, level, left, top, width, height, how.format, how.type, pixels)
    }
    const slices = (each: (row: number, at: number) => void): void => {
      for (let z = 0, at = 0; z < this.depth; z++) for (let y = top; y < bottom; y++, at += width) each((z * this.height + y) * pitch + left * info.bytes, at)
    }
    switch (how.way) {
      case 'block': {
        const across = (width + 3) >> 2, down = (height + 3) >> 2, bytes = across * info.bytes
        let from = (top >> 2) * pitch + (left >> 2) * info.bytes, pixels = u8
        if (bytes !== pitch) {
          pixels = this.card.scratch(bytes * down).u8
          for (let y = 0; y < down; y++) pixels.set(u8.subarray(from + y * pitch, from + y * pitch + bytes), y * bytes)
          from = 0
        }
        gl.compressedTexSubImage2D(face, level, left, top, width, height, how.internal, pixels, from, bytes * down)
        return
      }
      case 'unblock': {
        const to = this.card.scratch(count * 4).u8
        unpackDXT(format, u8, (top >> 2) * pitch, width, height, to)
        put(to)
        return
      }
      case 'same16': case 'turn5551': case 'turn1555x': case 'turn4444': case 'turn4444x': {
        const to = this.card.scratch(count * 2).u16
        slices((row, at) => {
          let o = row >> 1
          const end = at + width
          switch (how.way) {
            case 'same16': for (; at < end; at++) to[at] = u16[o++]!; break
            case 'turn5551': for (; at < end; at++) { const v = u16[o++]!; to[at] = (v << 1) | (v >> 15) } break
            case 'turn1555x': for (; at < end; at++) to[at] = (u16[o++]! << 1) | 1; break
            case 'turn4444': for (; at < end; at++) { const v = u16[o++]!; to[at] = (v << 4) | (v >> 12) } break
            case 'turn4444x': for (; at < end; at++) to[at] = (u16[o++]! << 4) | 15; break
          }
        })
        put(to)
        return
      }
      case 'swap32': case 'opaque32': {
        const to = this.card.scratch(count * 4)
        const { u32: out } = to, opaque = how.way === 'opaque32' ? 0xff000000 : 0
        slices((row, at) => {
          for (let o = row >> 2, end = at + width; at < end; at++) {
            const v = u32[o++]! | opaque
            out[at] = (v & 0xff00ff00) | ((v >>> 16) & 0xff) | ((v & 0xff) << 16)
          }
        })
        put(to.u8)
        return
      }
      case 'signs': {
        const to = this.card.scratchFloats(count * 4)
        slices((row, at) => unpackSigns(format, u8, row, width, to, at * 4))
        put(to)
        return
      }
      case 'unpack': {
        const to = this.card.scratch(count * 4).u8
        slices((row, at) => unpackRow(format, u8, row, width, to, at * 4, this.card.palette))
        put(to)
      }
    }
  }

  /** What was drawn, in the bytes of the format. Row 0 of the card's picture is the upper one, as everywhere here. */
  private readBack(to: Uint8Array): void {
    const { gl } = this.card
    const { width, height } = this
    const pixels = this.card.scratch(width * height * 4)
    this.card.readFrom(this)
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels.u8)
    for (let y = 0; y < height; y++) packRow(this.format, pixels.u8, y * width * 4, width, to, y * this.pitch)
    this.card.bindings()
  }

  /** Hangs it into the framebuffer that is bound to `target`. */
  attach(target: number): void {
    const { gl } = this.card
    if (this.isDepth) {
      const { internal, stencil } = depthFormat(gl, this.format)
      if (!this.store) {
        this.store = gl.createRenderbuffer()
        gl.bindRenderbuffer(gl.RENDERBUFFER, this.store)
        gl.renderbufferStorage(gl.RENDERBUFFER, internal, this.width, this.height)
      }
      gl.framebufferRenderbuffer(target, stencil ? gl.DEPTH_STENCIL_ATTACHMENT : gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.store)
    } else {
      this.container!.ready()
      gl.framebufferTexture2D(target, gl.COLOR_ATTACHMENT0, this.face, this.container!.name, this.level)
    }
  }

  free(): void {
    const { gl } = this.card
    for (const { framebuffer } of this.framebuffers) gl.deleteFramebuffer(framebuffer)
    if (this.store) gl.deleteRenderbuffer(this.store)
    this.ownDepth?.free()
    this.card.live.delete(this)
    this.forget()
  }
  forget(): void {
    this.framebuffers.length = 0
    this.store = this.ownDepth = null
    this.drawn = false
    this.clean()
    if (this.memory) this.touch(0, 0, this.width, this.height)
  }

  // A level of a volume
  boxDesc(pDesc: D3DVOLUME_DESC): HRESULT {
    pDesc.Format = this.format
    pDesc.Type = D3DRTYPE_VOLUME
    pDesc.Usage = this.usage
    pDesc.Pool = this.pool
    pDesc.Size = this.size
    pDesc.Width = this.width
    pDesc.Height = this.height
    pDesc.Depth = this.depth
    return D3D_OK
  }
  lockBox(pLockedVolume: D3DLOCKED_BOX, pBox: D3DBOX | null, Flags: number): HRESULT {
    pLockedVolume.RowPitch = this.pitch
    pLockedVolume.SlicePitch = this.pitch * this.rows
    pLockedVolume.set(this.bytes(), pBox ? pBox.Front * this.pitch * this.rows + pBox.Top * this.pitch + pBox.Left * this.info.bytes : 0)
    if (!(Flags & D3DLOCK_READONLY)) this.touch(0, 0, this.width, this.height)
    return D3D_OK
  }
}

export function depthFormat(gl: GL, format: D3DFORMAT): { internal: number; stencil: boolean } {
  const { bytes } = formatInfo(format)
  // 73 D15S1, 75 D24S8, 79 D24X4S4
  if (format === 73 || format === 75 || format === 79) return { internal: gl.DEPTH24_STENCIL8, stencil: true }
  return { internal: bytes === 2 ? gl.DEPTH_COMPONENT16 : gl.DEPTH_COMPONENT24, stencil: false }
}

export abstract class Texture extends Resource implements IDirect3DBaseTexture8 {
  readonly width: number
  readonly height: number
  readonly depth: number
  readonly levels: number
  readonly faces: number
  readonly format: D3DFORMAT
  readonly usage: number
  readonly pool: D3DPOOL
  readonly surfaces: Surface[] = []
  /** a level has something that the card lacks */
  stale = false
  name: WebGLTexture | null = null
  private how: CardFormat | null = null
  private lod = 0
  /** 1 a plane, 2 a cube, 3 a volume, as in the key of a program */
  abstract readonly kind: 1 | 2 | 3

  constructor(card: Card, width: number, height: number, depth: number, levels: number, faces: number, format: D3DFORMAT, usage: number, pool: D3DPOOL) {
    super(card)
    const all = Math.floor(Math.log2(Math.max(width, height, depth))) + 1
    this.width = width
    this.height = height
    this.depth = depth
    this.levels = levels ? Math.min(levels, all) : all
    this.faces = faces
    this.format = format
    this.usage = usage
    this.pool = pool
    const { gl } = card
    for (let face = 0; face < faces; face++) {
      for (let level = 0; level < this.levels; level++) {
        const part = (n: number): number => Math.max(1, n >> level)
        const target = faces === 6 ? gl.TEXTURE_CUBE_MAP_POSITIVE_X + face : gl.TEXTURE_2D
        this.surfaces.push(new Surface(card, this, target, level, part(width), part(height), part(depth), format, usage, pool))
      }
    }
  }

  get volume(): boolean { return this.kind === 3 }
  get target(): number {
    const { gl } = this.card
    return this.kind === 1 ? gl.TEXTURE_2D : this.kind === 2 ? gl.TEXTURE_CUBE_MAP : gl.TEXTURE_3D
  }

  SetLOD(LODNew: number): number {
    const old = this.lod
    this.lod = Math.min(LODNew, this.levels - 1)
    if (this.lod !== old && this.name) {
      const { gl } = this.card
      gl.bindTexture(this.target, this.name)
      gl.texParameteri(this.target, gl.TEXTURE_BASE_LEVEL, this.lod)
      this.card.bindings()
    }
    return old
  }
  GetLOD(): number { return this.lod }
  GetLevelCount(): number { return this.levels }

  /** The texture on the card with everything in it. If it was not ready it is bound to the active unit afterwards, and `card.bindings` has been told. */
  ready(): WebGLTexture {
    if (this.name && !this.stale) return this.name
    const { gl } = this.card
    const { target } = this
    if (!this.name) {
      this.how = cardFormat(this.card, this.format, this.width % 4 === 0 && this.height % 4 === 0 && this.kind !== 3)
      this.name = gl.createTexture()
      gl.bindTexture(target, this.name)
      if (this.kind === 3) gl.texStorage3D(target, this.levels, this.how.internal, this.width, this.height, this.depth)
      else gl.texStorage2D(target, this.levels, this.how.internal, this.width, this.height)
      if (this.lod) gl.texParameteri(target, gl.TEXTURE_BASE_LEVEL, this.lod)
      // What is drawn into without having been cleared reads as 1 where its format has no alpha.
      if (this.usage & D3DUSAGE_RENDERTARGET && !this.surfaces[0]!.info.channels![3][1]) for (const surface of this.surfaces) surface.blank()
    } else gl.bindTexture(target, this.name)
    this.stale = false
    for (const surface of this.surfaces) surface.send(this.how!)
    this.card.bindings()
    return this.name
  }

  /** For pictures that are written once: they go to the card now, and their bytes are let go. When the card loses them whoever made them has to make them again. */
  override PreLoad(): void {
    this.ready()
    for (const surface of this.surfaces) surface.letGo()
  }
  free(): void {
    for (const surface of this.surfaces) surface.free()
    if (this.name) this.card.gl.deleteTexture(this.name)
    this.name = null
  }
  forget(): void {
    this.name = null
    for (const surface of this.surfaces) surface.forget()
  }
}

export class PlaneTexture extends Texture implements IDirect3DTexture8 {
  readonly kind = 1
  constructor(card: Card, width: number, height: number, levels: number, usage: number, format: D3DFORMAT, pool: D3DPOOL) { super(card, width, height, 1, levels, 1, format, usage, pool) }
  GetType(): D3DRESOURCETYPE { return D3DRTYPE_TEXTURE }
  GetLevelDesc(Level: number, pDesc: D3DSURFACE_DESC): HRESULT { return this.surfaces[Level]?.GetDesc(pDesc) ?? D3DERR_INVALIDCALL }
  GetSurfaceLevel(Level: number, ppSurfaceLevel: Ref<IDirect3DSurface8 | null>): HRESULT { return give(this.surfaces[Level], ppSurfaceLevel) }
  LockRect(Level: number, pLockedRect: D3DLOCKED_RECT, pRect: RECT | null, Flags: number): HRESULT { return this.surfaces[Level]?.LockRect(pLockedRect, pRect, Flags) ?? D3DERR_INVALIDCALL }
  UnlockRect(_Level: number): HRESULT { return D3D_OK }
  AddDirtyRect(pDirtyRect: RECT | null): HRESULT { return dirty(this.surfaces[0]!, pDirtyRect) }
}

export class CubeTexture extends Texture implements IDirect3DCubeTexture8 {
  readonly kind = 2
  constructor(card: Card, edge: number, levels: number, usage: number, format: D3DFORMAT, pool: D3DPOOL) { super(card, edge, edge, 1, levels, 6, format, usage, pool) }
  private at(face: number, level: number): Surface | undefined { return level < this.levels ? this.surfaces[(face - D3DCUBEMAP_FACE_POSITIVE_X) * this.levels + level] : undefined }
  GetType(): D3DRESOURCETYPE { return D3DRTYPE_CUBETEXTURE }
  GetLevelDesc(Level: number, pDesc: D3DSURFACE_DESC): HRESULT { return this.at(0, Level)?.GetDesc(pDesc) ?? D3DERR_INVALIDCALL }
  GetCubeMapSurface(FaceType: number, Level: number, ppCubeMapSurface: Ref<IDirect3DSurface8 | null>): HRESULT { return give(this.at(FaceType, Level), ppCubeMapSurface) }
  LockRect(FaceType: number, Level: number, pLockedRect: D3DLOCKED_RECT, pRect: RECT | null, Flags: number): HRESULT { return this.at(FaceType, Level)?.LockRect(pLockedRect, pRect, Flags) ?? D3DERR_INVALIDCALL }
  UnlockRect(_FaceType: number, _Level: number): HRESULT { return D3D_OK }
  AddDirtyRect(FaceType: number, pDirtyRect: RECT | null): HRESULT { return dirty(this.at(FaceType, 0)!, pDirtyRect) }
}

export class VolumeTexture extends Texture implements IDirect3DVolumeTexture8 {
  readonly kind = 3
  constructor(card: Card, width: number, height: number, depth: number, levels: number, usage: number, format: D3DFORMAT, pool: D3DPOOL) { super(card, width, height, depth, levels, 1, format, usage, pool) }
  GetType(): D3DRESOURCETYPE { return D3DRTYPE_VOLUMETEXTURE }
  GetLevelDesc(Level: number, pDesc: D3DVOLUME_DESC): HRESULT { return this.surfaces[Level]?.boxDesc(pDesc) ?? D3DERR_INVALIDCALL }
  /** Nothing asks for one. */
  GetVolumeLevel(_Level: number, _ppVolumeLevel: Ref<IDirect3DVolume8 | null>): HRESULT { return D3DERR_NOTAVAILABLE }
  LockBox(Level: number, pLockedVolume: D3DLOCKED_BOX, pBox: D3DBOX | null, Flags: number): HRESULT { return this.surfaces[Level]?.lockBox(pLockedVolume, pBox, Flags) ?? D3DERR_INVALIDCALL }
  UnlockBox(_Level: number): HRESULT { return D3D_OK }
  AddDirtyBox(_pDirtyBox: D3DBOX | null): HRESULT {
    this.surfaces[0]!.touch(0, 0, this.width, this.height)
    return D3D_OK
  }
}

function give(surface: Surface | undefined, pp: Ref<IDirect3DSurface8 | null>): HRESULT {
  if (!surface) return D3DERR_INVALIDCALL
  surface.AddRef()
  pp.value = surface
  return D3D_OK
}

function dirty(surface: Surface, rect: RECT | null): HRESULT {
  surface.touch(rect?.left ?? 0, rect?.top ?? 0, rect?.right ?? surface.width, rect?.bottom ?? surface.height)
  return D3D_OK
}

/** Whether the C++ says yes: a BOOL is a number or a boolean. */
export const yes = (b: BOOL): boolean => !!b
