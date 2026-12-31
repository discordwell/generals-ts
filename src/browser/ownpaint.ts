// "Enhanced": the grounds that we have drawn ourselves, on the card of the worker that draws. Those that a map has are drawn once by the crate, in workers beside this one, and come by and by.

import { Drawing } from '../rust/drawing.ts'
import { linkTo } from './link.ts'
import { KINDS } from './owngrounds.ts'

/** Points on a side */
const SIZE = 1024
const LEVELS = Math.log2(SIZE) + 1
const WORKERS = 2
/** One that enhance_ground.rs binds anew for each draw */
const UNIT = 10

interface Painted { kind: number; look: ArrayBuffer; slope: ArrayBuffer }

/** In a worker of its own, which runs the same script. */
export async function paintHere(link: ReturnType<typeof linkTo>, module: WebAssembly.Module, kinds: number[]): Promise<void> {
  const drawing = new Drawing(null, module)
  for (const kind of kinds) {
    const [look, slope] = drawing.paintGround(kind, SIZE)
    link.send('painted', { kind, look, slope } satisfies Painted, [look, slope])
  }
}

export class OwnGrounds {
  private readonly gl: WebGL2RenderingContext
  /** Bits by kind: what the textures have a place for */
  private wanted = 0
  private readonly layers = new Int32Array(KINDS.length).fill(-1)
  private looks: WebGLTexture | null = null
  private slopes: WebGLTexture | null = null
  private come: Painted[] = []
  private toldTo: Drawing | null = null
  private workers: Worker[] = []
  /** How many still have to come */
  waiting = 0

  constructor(gl: WebGL2RenderingContext) { this.gl = gl }

  /** Before the ground is drawn, whose textures are bound already: only the unit UNIT is free. */
  look(drawing: Drawing): void {
    this.gl.activeTexture(this.gl.TEXTURE0 + UNIT)
    const wanted = drawing.ownGrounds()
    if (wanted & ~this.wanted || (wanted && this.looks && !this.gl.isTexture(this.looks))) this.order(wanted)
    const next = this.come.shift() // One for a picture, so that none is held up.
    if (next) this.put(next)
    if (wanted && this.looks && (next || this.toldTo !== drawing || this.told !== wanted)) {
      drawing.setOwnGrounds(this.looks, this.slopes!, this.layers)
      this.toldTo = drawing
      this.told = wanted
    }
  }
  private told = 0

  private order(wanted: number): void {
    const { gl } = this
    for (const worker of this.workers) worker.terminate()
    gl.deleteTexture(this.looks)
    gl.deleteTexture(this.slopes)
    this.wanted = wanted
    this.come = []
    this.layers.fill(-1)
    const kinds = KINDS.flatMap((_, kind) => (wanted >> kind & 1 ? [kind] : []))
    this.waiting = kinds.length
    this.looks = this.make(gl.RGBA8, kinds.length)
    this.slopes = this.make(gl.RG8_SNORM, kinds.length)
    this.workers = Array.from({ length: Math.min(WORKERS, kinds.length) }, (_, i) => {
      const worker = new Worker(self.location.href, { type: 'module' }), link = linkTo(worker)
      let left = kinds.filter((_, k) => k % WORKERS === i).length
      link.on<Painted>('painted', painted => {
        this.come.push(painted)
        if (--left === 0) worker.terminate()
      })
      link.send('paint', kinds.filter((_, k) => k % WORKERS === i))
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

  private put({ kind, look, slope }: Painted): void {
    const { gl } = this, target = gl.TEXTURE_2D_ARRAY
    let bits = this.wanted & ((1 << kind) - 1), layer = 0
    for (; bits; bits &= bits - 1) layer++
    gl.bindTexture(target, this.looks)
    gl.texSubImage3D(target, 0, 0, 0, layer, SIZE, SIZE, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(look))
    gl.generateMipmap(target)
    gl.bindTexture(target, this.slopes)
    gl.texSubImage3D(target, 0, 0, 0, layer, SIZE, SIZE, 1, gl.RG, gl.BYTE, new Int8Array(slope))
    gl.generateMipmap(target)
    this.layers[kind] = layer
    this.waiting--
  }
}
