// "Upscaled": the grounds and puffs that we have drawn ourselves, on the card of the worker that draws. What a map needs is drawn once by the crate, in workers beside this one, and comes by and by.

import { Drawing } from '../rust/drawing.ts'
import { linkTo } from './link.ts'
import { hasLittleMemory } from './littlememory.ts'
import { KINDS, PUFFS } from './ownkinds.ts'

/** Points on a side */
export const SIZE = 1024
const LEVELS = Math.log2(SIZE) + 1
/** Each has up to 95 MB while it paints, in the moment in which a game that is loaded takes the most. */
const WORKERS = hasLittleMemory ? 1 : 2
/** One that enhance_ground.rs binds anew for each draw */
const UNIT = 10

interface Painted { kind: number; bytes: Uint8Array<ArrayBuffer> }

/** Variants of each puff, and points on a side */
const VARIANTS = 4, PUFF_SIZE = 512
/** Behind all puffs comes the relief of large clouds. */
const PUFF_LAYERS = PUFFS.length * VARIANTS + 1
/** Of each kind: which part of its points has each of 256 brightnesses, and how far they lie from the middle in half sides */
const SHAPE = 257

/** `inBlocks`: the card takes blocks of BC5. `form`: how it takes the puffs, as `packed_puff` of rust/drawpage/src/larger.rs says it. */
export interface Order { grounds?: number[]; inBlocks?: boolean; arePuffsWanted?: boolean; form?: number }
interface Puffs { looks: Uint8Array<ArrayBuffer>[]; shapes: Float32Array<ArrayBuffer> }

/** WebGL's number for blocks of BC5, or null where the card has none. */
const blocksOf = (gl: WebGL2RenderingContext): number | null => gl.getExtension('EXT_texture_compression_rgtc')?.COMPRESSED_RED_GREEN_RGTC2_EXT ?? null
/** For our grounds, three layers each: `lay` of enhance_ground.rs. It is bound then. */
export function makeGrounds(gl: WebGL2RenderingContext, count: number): WebGLTexture {
  const texture = gl.createTexture(), target = gl.TEXTURE_2D_ARRAY, sharp = gl.getExtension('EXT_texture_filter_anisotropic')
  gl.bindTexture(target, texture)
  gl.texStorage3D(target, LEVELS, blocksOf(gl) ?? gl.RG8, SIZE, SIZE, 3 * count)
  gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  if (sharp) gl.texParameteri(target, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4)
  return texture
}
/** Puts one of them, as `paintGround` has it, into the array that is bound. */
export function putGround(gl: WebGL2RenderingContext, number: number, bytes: Uint8Array): void {
  const target = gl.TEXTURE_2D_ARRAY, blocks = blocksOf(gl)
  for (let level = 0, at = 0; level < LEVELS; level++) for (let layer = 3 * number; layer < 3 * number + 3; layer++) {
    const size = SIZE >> level, length = blocks === null ? 2 * size * size : 16 * Math.ceil(size / 4) ** 2, part = bytes.subarray(at, at += length)
    if (blocks === null) gl.texSubImage3D(target, level, 0, 0, layer, size, size, 1, gl.RG, gl.UNSIGNED_BYTE, part)
    else gl.compressedTexSubImage3D(target, level, 0, 0, layer, size, size, 1, blocks, part)
  }
}

/** In a worker of its own, which runs the same script. */
export async function paintHere(link: ReturnType<typeof linkTo>, module: WebAssembly.Module, { grounds: kinds = [], inBlocks = false, arePuffsWanted = false, form = 2 }: Order): Promise<void> {
  const drawing = new Drawing(null, module)
  if (arePuffsWanted) {
    const looks: Uint8Array<ArrayBuffer>[] = [], shapes = new Float32Array(SHAPE * PUFFS.length)
    PUFFS.forEach((_, kind) => {
      const shape = shapes.subarray(SHAPE * kind, SHAPE * (kind + 1))
      let [all, wide] = [0, 0]
      for (let variant = 0; variant < VARIANTS; variant++) {
        const points = drawing.paintPuff(kind, variant, PUFF_SIZE)
        looks.push(drawing.packPuff(PUFF_SIZE, form))
        for (let y = 0, at = 0; y < PUFF_SIZE; y++) for (let x = 0; x < PUFF_SIZE; x++, at += 4) {
          const much = points[at]!, across = (2 * x + 1) / PUFF_SIZE - 1, up = (2 * y + 1) / PUFF_SIZE - 1
          shape[much]! += 1 / (VARIANTS * PUFF_SIZE * PUFF_SIZE)
          all += much
          wide += much * (across * across + up * up)
        }
      }
      shape[SHAPE - 1] = Math.sqrt(wide / all)
    })
    drawing.paintPuff(PUFFS.length, 0, PUFF_SIZE)
    looks.push(drawing.packPuff(PUFF_SIZE, form))
    link.send('puffs', { looks, shapes } satisfies Puffs, [...looks.map(({ buffer }) => buffer), shapes.buffer])
  }
  for (const kind of kinds) {
    const bytes = drawing.paintGround(kind, SIZE, inBlocks)
    link.send('painted', { kind, bytes } satisfies Painted, [bytes.buffer])
  }
}

export class OwnGrounds {
  private readonly gl: WebGL2RenderingContext
  /** Bits by kind: what the textures have a place for */
  private wanted = 0
  private readonly layers = new Int32Array(KINDS.length).fill(-1)
  private pictures: WebGLTexture | null = null
  private come: Painted[] = []
  private toldTo: Drawing | null = null
  private workers: Worker[] = []
  /** How many still have to come */
  waiting = 0

  /** With the card its textures are lost. To ask `isTexture` in each picture would wait for the card each time. */
  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl
    gl.canvas.addEventListener('webglcontextlost', () => void (this.wanted = 0))
  }

  /** When a map has come, and before its ground is drawn, whose textures are bound already: only the unit UNIT is free. */
  look(drawing: Drawing, enhance: number): void {
    this.gl.activeTexture(this.gl.TEXTURE0 + UNIT)
    const wanted = drawing.ownGrounds()
    if (wanted & ~this.wanted) {
      this.giveBack(drawing) // Until the new ones are there the crate would draw with those of the map before, and they are gone.
      this.order(wanted)
    }
    const next = this.come.shift() // One for a picture, so that none is held up.
    if (next) this.put(next)
    // The ground changes once, when all of them are there, and its programs too: they are the largest of all, and whoever draws with one that is still being built waits for it.
    if (wanted && this.pictures && (this.toldTo !== drawing || this.told !== wanted) && drawing.prepare(enhance) === 0 && this.waiting === 0) {
      drawing.setOwnGrounds(this.pictures, this.layers)
      this.toldTo = drawing
      this.told = wanted
    }
  }
  private told = 0

  /** Nobody draws with them any more: the card has its room again, and what has come meanwhile goes. */
  giveBack(drawing: Drawing): void {
    if (!this.pictures) return
    this.layers.fill(-1)
    drawing.setOwnGrounds(this.pictures, this.layers)
    this.clear()
  }
  private clear(): void {
    const { gl } = this
    for (const worker of this.workers) worker.terminate()
    gl.deleteTexture(this.pictures)
    this.pictures = null
    this.wanted = this.told = this.waiting = 0
    this.come = []
    this.layers.fill(-1)
  }

  private order(wanted: number): void {
    const { gl } = this
    this.clear()
    this.wanted = wanted
    const kinds = KINDS.flatMap((_, kind) => (wanted >> kind & 1 ? [kind] : []))
    this.waiting = kinds.length
    this.pictures = makeGrounds(gl, kinds.length)
    this.workers = Array.from({ length: Math.min(WORKERS, kinds.length) }, (_, i) => {
      const worker = new Worker(self.location.href, { type: 'module' }), link = linkTo(worker)
      let left = kinds.filter((_, k) => k % WORKERS === i).length
      link.on<Painted>('painted', painted => {
        this.come.push(painted)
        if (--left === 0) worker.terminate()
      })
      link.send('paint', { grounds: kinds.filter((_, k) => k % WORKERS === i), inBlocks: blocksOf(gl) !== null } satisfies Order)
      return worker
    })
  }

  private put({ kind, bytes }: Painted): void {
    const { gl } = this
    let bits = this.wanted & ((1 << kind) - 1), number = 0
    for (; bits; bits &= bits - 1) number++
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.pictures)
    putGround(gl, number, bytes)
    this.layers[kind] = number
    this.waiting--
  }
}

export class OwnPuffs {
  private readonly gl: WebGL2RenderingContext
  private texture: WebGLTexture | null = null
  private worker: Worker | null = null
  private puffs: Puffs | null = null
  /** So many are on the card. */
  private done = 0
  private toldTo: Drawing | null = null

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl
    gl.canvas.addEventListener('webglcontextlost', () => void (this.texture = null)) // As above
  }
  get waiting(): number { return this.texture ? PUFF_LAYERS - this.done : 0 }

  /** Before effects are drawn. */
  look(drawing: Drawing): void {
    const { gl } = this
    if (!this.texture) this.order()
    const look = this.puffs?.looks[this.done]
    gl.activeTexture(gl.TEXTURE0 + UNIT)
    if (look) {
      const target = gl.TEXTURE_2D_ARRAY
      gl.bindTexture(target, this.texture)
      const { format, form } = this.packing()
      for (let level = 0, at = 0; at < look.length; level++) {
        const size = PUFF_SIZE >> level, part = look.subarray(at, at += form === 2 ? 4 * size * size : 16 * Math.ceil(size / 4) ** 2)
        if (form === 2) gl.texSubImage3D(target, level, 0, 0, this.done, size, size, 1, gl.RGBA, gl.UNSIGNED_BYTE, part)
        else gl.compressedTexSubImage3D(target, level, 0, 0, this.done, size, size, 1, format, part)
      }
      this.done++
    }
    if (this.waiting === 0 && this.toldTo !== drawing) {
      drawing.setOwnPuffs(this.texture!, this.puffs!.shapes)
      this.puffs!.looks.length = 0
      this.toldTo = drawing
    }
  }

  /** As above */
  giveBack(drawing: Drawing): void {
    if (!this.texture) return
    this.worker?.terminate()
    drawing.setOwnPuffs(null, this.puffs?.shapes ?? new Float32Array(0))
    this.gl.deleteTexture(this.texture)
    this.texture = this.puffs = this.toldTo = null
  }

  private packing(): { format: number; form: number } {
    const { gl } = this, blocks = gl.getExtension('EXT_texture_compression_bptc')?.COMPRESSED_RGBA_BPTC_UNORM_EXT
    if (blocks) return { format: blocks, form: 0 }
    const others = gl.getExtension('WEBGL_compressed_texture_astc')?.COMPRESSED_RGBA_ASTC_4x4_KHR
    return others ? { format: others, form: 1 } : { format: gl.RGBA8, form: 2 }
  }

  private order(): void {
    const { gl } = this, texture = gl.createTexture()!, target = gl.TEXTURE_2D_ARRAY, { format, form } = this.packing()
    this.worker?.terminate()
    this.texture = texture
    this.puffs = this.toldTo = null
    this.done = 0
    gl.activeTexture(gl.TEXTURE0 + UNIT)
    gl.bindTexture(target, texture)
    gl.texStorage3D(target, Math.log2(PUFF_SIZE) + 1, format, PUFF_SIZE, PUFF_SIZE, PUFF_LAYERS)
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    const worker = this.worker = new Worker(self.location.href, { type: 'module' }), link = linkTo(worker)
    link.on<Puffs>('puffs', puffs => {
      this.puffs = puffs
      worker.terminate()
    })
    link.send('paint', { arePuffsWanted: true, form } satisfies Order)
  }
}
