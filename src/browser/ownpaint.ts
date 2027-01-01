// "Upscaled": the grounds and puffs that we have drawn ourselves, on the card of the worker that draws. What a map needs is drawn once by the crate, in workers beside this one, and comes by and by.

import { Drawing } from '../rust/drawing.ts'
import { linkTo } from './link.ts'
import { KINDS } from './owngrounds.ts'
import { PUFFS } from './ownpuffs.ts'

/** Points on a side */
const SIZE = 1024
const LEVELS = Math.log2(SIZE) + 1
const WORKERS = 2
/** One that enhance_ground.rs binds anew for each draw */
const UNIT = 10

/** `share`: how much of it has its other colour, if it is a ground in patches: as enhance_ground.rs tells the two apart. */
interface Painted { kind: number; look: ArrayBuffer; slope: ArrayBuffer; share: number }
const IS_OTHER = [0.42 * 255, 0.58 * 255] as const

/** Variants of each puff, and points on a side */
const VARIANTS = 4, PUFF_SIZE = 512
/** Of each kind: which part of its points has each of 256 brightnesses, and how far they lie from the middle in half sides */
const SHAPE = 257

export interface Order { grounds?: number[]; arePuffsWanted?: boolean }
interface Puffs { looks: ArrayBuffer[]; shapes: Float32Array<ArrayBuffer> }

/** In a worker of its own, which runs the same script. */
export async function paintHere(link: ReturnType<typeof linkTo>, module: WebAssembly.Module, { grounds: kinds = [], arePuffsWanted = false }: Order): Promise<void> {
  const drawing = new Drawing(null, module)
  if (arePuffsWanted) {
    const looks = PUFFS.flatMap((_, kind) => Array.from({ length: VARIANTS }, (_, variant) => drawing.paintPuff(kind, variant, PUFF_SIZE)))
    const shapes = new Float32Array(SHAPE * PUFFS.length)
    PUFFS.forEach((_, kind) => {
      const shape = shapes.subarray(SHAPE * kind, SHAPE * (kind + 1))
      let [all, wide] = [0, 0]
      for (const look of looks.slice(VARIANTS * kind, VARIANTS * (kind + 1))) {
        const points = new Uint8Array(look)
        for (let y = 0, at = 0; y < PUFF_SIZE; y++) for (let x = 0; x < PUFF_SIZE; x++, at += 4) {
          const much = points[at]!, across = (2 * x + 1) / PUFF_SIZE - 1, up = (2 * y + 1) / PUFF_SIZE - 1
          shape[much]! += 1 / (VARIANTS * PUFF_SIZE * PUFF_SIZE)
          all += much
          wide += much * (across * across + up * up)
        }
      }
      shape[SHAPE - 1] = Math.sqrt(wide / all)
    })
    link.send('puffs', { looks, shapes } satisfies Puffs, [...looks, shapes.buffer])
  }
  for (const kind of kinds) {
    const [look, slope] = drawing.paintGround(kind, SIZE)
    const points = new Uint8Array(look)
    let share = 0
    for (let at = 1; at < points.length; at += 4) {
      const k = Math.min(1, Math.max(0, (points[at]! - IS_OTHER[0]) / (IS_OTHER[1] - IS_OTHER[0])))
      share += k * k * (3 - 2 * k) / (SIZE * SIZE)
    }
    link.send('painted', { kind, look, slope, share } satisfies Painted, [look, slope])
  }
}

export class OwnGrounds {
  private readonly gl: WebGL2RenderingContext
  /** Bits by kind: what the textures have a place for */
  private wanted = 0
  private readonly layers = new Int32Array(KINDS.length).fill(-1)
  private readonly shares = new Float32Array(KINDS.length)
  private looks: WebGLTexture | null = null
  private slopes: WebGLTexture | null = null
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
  look(drawing: Drawing): void {
    this.gl.activeTexture(this.gl.TEXTURE0 + UNIT)
    const wanted = drawing.ownGrounds()
    if (wanted & ~this.wanted) this.order(wanted)
    const next = this.come.shift() // One for a picture, so that none is held up.
    if (next) this.put(next)
    // The ground changes once, when all of them are there.
    if (wanted && this.looks && this.waiting === 0 && (this.toldTo !== drawing || this.told !== wanted)) {
      drawing.setOwnGrounds(this.looks, this.slopes!, this.layers, this.shares)
      this.toldTo = drawing
      this.told = wanted
    }
  }
  private told = 0

  /** Nobody draws with them any more: the card has its room again, and what has come meanwhile goes. */
  giveBack(drawing: Drawing): void {
    if (!this.looks) return
    this.layers.fill(-1)
    drawing.setOwnGrounds(this.looks, this.slopes!, this.layers, this.shares)
    this.clear()
  }
  private clear(): void {
    const { gl } = this
    for (const worker of this.workers) worker.terminate()
    gl.deleteTexture(this.looks)
    gl.deleteTexture(this.slopes)
    this.looks = this.slopes = null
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
    this.looks = this.make(gl.RGBA8, kinds.length)
    this.slopes = this.make(gl.RG8, kinds.length)
    this.workers = Array.from({ length: Math.min(WORKERS, kinds.length) }, (_, i) => {
      const worker = new Worker(self.location.href, { type: 'module' }), link = linkTo(worker)
      let left = kinds.filter((_, k) => k % WORKERS === i).length
      link.on<Painted>('painted', painted => {
        this.come.push(painted)
        if (--left === 0) worker.terminate()
      })
      link.send('paint', { grounds: kinds.filter((_, k) => k % WORKERS === i) } satisfies Order)
      return worker
    })
  }

  private make(format: number, layers: number): WebGLTexture {
    const { gl } = this, texture = gl.createTexture()!, target = gl.TEXTURE_2D_ARRAY, sharp = gl.getExtension('EXT_texture_filter_anisotropic')
    gl.bindTexture(target, texture)
    gl.texStorage3D(target, LEVELS, format, SIZE, SIZE, layers)
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    if (sharp) gl.texParameteri(target, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4)
    return texture
  }

  private put({ kind, look, slope, share }: Painted): void {
    const { gl } = this, target = gl.TEXTURE_2D_ARRAY
    let bits = this.wanted & ((1 << kind) - 1), layer = 0
    for (; bits; bits &= bits - 1) layer++
    gl.bindTexture(target, this.looks)
    gl.texSubImage3D(target, 0, 0, 0, layer, SIZE, SIZE, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(look))
    if (this.waiting === 1) gl.generateMipmap(target)
    gl.bindTexture(target, this.slopes)
    gl.texSubImage3D(target, 0, 0, 0, layer, SIZE, SIZE, 1, gl.RG, gl.UNSIGNED_BYTE, new Uint8Array(slope))
    if (this.waiting === 1) gl.generateMipmap(target)
    this.layers[kind] = layer
    this.shares[kind] = share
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
  get waiting(): number { return this.texture ? PUFFS.length * VARIANTS - this.done : 0 }

  /** Before effects are drawn. */
  look(drawing: Drawing): void {
    const { gl } = this
    if (!this.texture) this.order()
    const look = this.puffs?.looks[this.done]
    gl.activeTexture(gl.TEXTURE0 + UNIT)
    if (look) {
      const target = gl.TEXTURE_2D_ARRAY
      gl.bindTexture(target, this.texture)
      gl.texSubImage3D(target, 0, 0, 0, this.done++, PUFF_SIZE, PUFF_SIZE, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(look))
      if (this.waiting === 0) gl.generateMipmap(target)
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

  private order(): void {
    const { gl } = this, texture = gl.createTexture()!, target = gl.TEXTURE_2D_ARRAY
    this.worker?.terminate()
    this.texture = texture
    this.puffs = this.toldTo = null
    this.done = 0
    gl.activeTexture(gl.TEXTURE0 + UNIT)
    gl.bindTexture(target, texture)
    gl.texStorage3D(target, Math.log2(PUFF_SIZE) + 1, gl.RGBA8, PUFF_SIZE, PUFF_SIZE, PUFFS.length * VARIANTS)
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    const worker = this.worker = new Worker(self.location.href, { type: 'module' }), link = linkTo(worker)
    link.on<Puffs>('puffs', puffs => {
      this.puffs = puffs
      worker.terminate()
    })
    link.send('paint', { arePuffsWanted: true } satisfies Order)
  }
}
