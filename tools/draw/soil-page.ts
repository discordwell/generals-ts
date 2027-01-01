// The page of soil.ts: a square of the map that is all of one ground, drawn by rust/draw, with the player's own tiles.

import { Drawing, TILES } from '../../src/rust/drawing.ts'

/** One of the game's grounds: where its tile lies in the texture with all of them, and how large it is, in points */
export interface Tile { x: number; y: number; size: number }
/** What the crate is told of them (src/browser/owngrounds.ts), and that texture */
export interface Atlas { words: number[]; picture: string; tiles: Tile[] }
export interface Look {
  /** Which of them, by its number, and with what of the better graphics */
  which: number
  enhance: number
  /** How far the camera is, 1 where one plays. 0: from straight above, and 400 units of the map fill the picture. */
  zoom: number
  /** Seconds, for the wind */
  time: number
}
export interface Soil {
  start(wasm: string, kinds: number, width: number, height: number): Promise<void>
  take(atlas: Atlas): void
  draw(look: Look): void
  picture(): string
  /** How much the picture from above is like itself moved by some way, at most, and by which */
  repeats(): { most: number; by: [x: number, y: number] }
}

const WIDE = 2048, CELLS = 96, CELL = 10, STEP = 0.625, HEIGHT = 20
/** Units of the map across the picture from above, and how far one looks for what comes again */
const ACROSS = 400, FARTHEST = 130, NEAREST = 12
/** Points on a side of the pictures that we have drawn ourselves */
const SIZE = 1024
/** From everywhere, then the way towards a low sun and its light */
const LIGHT = [0.35, 0.34, 0.35, 0.79, -0.29, 0.54, 1, 0.95, 0.84] as const

const bytesOf = (text: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(text), letter => letter.charCodeAt(0))
type Vector = [number, number, number]
const dot = (a: readonly number[], b: readonly number[]): number => a.reduce((sum, k, i) => sum + k * b[i]!, 0)
const unit = (a: Vector): Vector => a.map(k => k / Math.hypot(...a)) as Vector
const cross = ([a, b, c]: Vector, [x, y, z]: Vector): Vector => [b * z - c * y, c * x - a * z, a * y - b * x]

let drawing: Drawing, gl: WebGL2RenderingContext, kinds = 0, tiles: Tile[] = [], head: Uint32Array, texture: WebGLTexture | null = null, painted = 0

function layGround(which: number): void {
  drawing.setGround(head)
  const sun = new Uint32Array(1 + 3 + 18 + 4 + 1)
  sun[0] = 1
  new Float32Array(sun.buffer).set(LIGHT, 1)
  drawing.setGround(sun)
  const corners = Math.ceil((CELLS + 1) ** 2 / 4), cells = new Uint32Array(5 + corners + 4 * CELLS * CELLS), { x, y, size } = tiles[which]!, across = size / 32
  cells.set([2, 0, 0, CELLS, CELLS])
  new Uint8Array(cells.buffer, 20, 4 * corners).fill(HEIGHT)
  for (let row = 0, at = 5 + corners; row < CELLS; row++) for (let column = 0; column < CELLS; column++, at += 4) cells[at] = cells[at + 1] = (x + (column % across) * 32) | ((y + (across - 1 - row % across) * 32) << 16)
  drawing.setGround(cells)
  paint(drawing.ownGrounds())
}

/** As src/browser/ownpaint.ts, but at once */
function paint(wanted: number): void {
  if (!wanted || wanted === painted) return
  painted = wanted
  const list = Array.from({ length: kinds }, (_, kind) => kind).filter(kind => wanted >> kind & 1), target = gl.TEXTURE_2D_ARRAY, layers = new Int32Array(kinds).fill(-1), sharp = gl.getExtension('EXT_texture_filter_anisotropic')
  gl.activeTexture(gl.TEXTURE0 + 10)
  const [looks, slopes] = [gl.RGBA8, gl.RG8].map(format => {
    const made = gl.createTexture()!
    gl.bindTexture(target, made)
    gl.texStorage3D(target, Math.log2(SIZE) + 1, format, SIZE, SIZE, list.length)
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    if (sharp) gl.texParameteri(target, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4)
    return made
  }) as [WebGLTexture, WebGLTexture]
  list.forEach((kind, layer) => {
    const [look, slope] = drawing.paintGround(kind, SIZE)
    layers[kind] = layer
    for (const [made, format, points] of [[looks, gl.RGBA, look], [slopes, gl.RG, slope]] as const) {
      gl.bindTexture(target, made)
      gl.texSubImage3D(target, 0, 0, 0, layer, SIZE, SIZE, 1, format, gl.UNSIGNED_BYTE, new Uint8Array(points))
      if (layer === list.length - 1) gl.generateMipmap(target)
    }
  })
  drawing.setOwnGrounds(looks, slopes, layers)
}

/** `View` of scene.rs, which looks at the middle */
function viewOf(zoom: number, time: number): Float32Array {
  const { drawingBufferWidth: width, drawingBufferHeight: height } = gl, middle: Vector = [CELLS * CELL / 2, CELLS * CELL / 2, HEIGHT * STEP]
  const [pitch, wide, far] = zoom > 0 ? [0.66, 2.1445, 430 * zoom] : [Math.PI / 2 - 1e-4, 200, 100 * ACROSS], eye: Vector = [middle[0], middle[1] - far * Math.cos(pitch), middle[2] + far * Math.sin(pitch)]
  const ahead = unit(middle.map((k, i) => k - eye[i]!) as Vector), right = unit(cross(ahead, [0, 0, 1])), up = cross(right, ahead), [near, end] = zoom > 0 ? [10, 5000] : [far / 2, 2 * far]
  const row = (axis: Vector, k: number): number[] => [...axis.map(part => part * k), -dot(axis, eye) * k], depth = row(ahead, end / (end - near))
  depth[3]! -= end * near / (end - near)
  const view = new Float32Array(36)
  view.set([...row(right, wide), ...row(up, wide * width / height), ...depth, ...row(ahead, 1), ...eye, 1, ...right, 1000 * time, ...up, 0, 0, 0, 0, 1])
  new Int32Array(view.buffer).set([0, 0, width, height], 32)
  return view
}

/** In place, and the same again for the way back, but for the order */
function fourier(re: Float64Array, im: Float64Array, size: number, from: number, step: number): void {
  for (let i = 1, j = 0; i < size; i++) {
    let bit = size >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) for (const list of [re, im]) [list[from + i * step], list[from + j * step]] = [list[from + j * step]!, list[from + i * step]!]
  }
  for (let wide = 2; wide <= size; wide <<= 1) {
    for (let k = 0; k < wide >> 1; k++) {
      const c = Math.cos(-2 * Math.PI * k / wide), s = Math.sin(-2 * Math.PI * k / wide)
      for (let first = k; first < size; first += wide) {
        const p = from + first * step, q = p + (wide >> 1) * step, x = re[q]! * c - im[q]! * s, y = re[q]! * s + im[q]! * c
        re[q] = re[p]! - x
        im[q] = im[p]! - y
        re[p]! += x
        im[p]! += y
      }
    }
  }
}
function repeats(): { most: number; by: [number, number] } {
  const size = gl.drawingBufferWidth, points = new Uint8Array(4 * size * size), re = new Float64Array(size * size), im = new Float64Array(size * size), unit = size / ACROSS
  gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, points)
  for (let i = 0; i < re.length; i++) re[i] = 0.3 * points[4 * i]! + 0.59 * points[4 * i + 1]! + 0.11 * points[4 * i + 2]!
  const both = (): void => {
    for (let i = 0; i < size; i++) fourier(re, im, size, i * size, 1)
    for (let i = 0; i < size; i++) fourier(re, im, size, i, size)
  }
  both()
  // How strong each wave is, without those that are longer than the largest tile: a ground may be lighter here than there.
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x
    re[i] = Math.hypot(Math.min(x, size - x), Math.min(y, size - y)) < ACROSS / 70 ? 0 : re[i]! ** 2 + im[i]! ** 2
    im[i] = 0
  }
  both()
  // Now each point says how much the picture is like itself moved that far. One that comes again stands out from those around it.
  const at = (x: number, y: number): number => re[((y + size) % size) * size + (x + size) % size]! / re[0]!, beside = Math.round(3 * unit), reach = Math.round(FARTHEST * unit)
  const around = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]] as const
  let most = 0, by: [number, number] = [0, 0]
  for (let y = 0; y <= reach; y++) for (let x = -reach; x <= reach; x++) {
    if (Math.hypot(x, y) < NEAREST * unit || at(x, y) <= most) continue
    const more = at(x, y) - around.map(([a, b]) => at(x + a * beside, y + b * beside)).sort((a, b) => a - b)[5]!
    if (more > most) [most, by] = [more, [x / unit, y / unit]]
  }
  return { most, by }
}

Object.assign(window, {
  async start(wasm, count, width, height) {
    const canvas = Object.assign(document.createElement('canvas'), { width, height })
    document.body.append(canvas)
    gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: true, stencil: true, preserveDrawingBuffer: true })!
    drawing = new Drawing(gl, await WebAssembly.compile(bytesOf(wasm)))
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    kinds = count
  },
  take({ words, picture, tiles: own }) {
    gl.deleteTexture(texture)
    texture = gl.createTexture()!
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texStorage2D(gl.TEXTURE_2D, 4, gl.RGBA8, WIDE, WIDE)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, WIDE, WIDE, gl.RGBA, gl.UNSIGNED_BYTE, bytesOf(picture))
    gl.generateMipmap(gl.TEXTURE_2D)
    drawing.addTexture(TILES, texture, 0, [gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE])
    tiles = own
    head = new Uint32Array(10 + words.length)
    head.set([0, CELLS + 1, CELLS + 1, 0])
    new Float32Array(head.buffer).set([CELL, STEP, 1 / WIDE, 1 / WIDE], 4)
    head.set([5, words.length / 12, ...words], 8)
  },
  draw({ which, enhance, zoom, time }) {
    layGround(which)
    drawing.setEnhance(enhance)
    const view = viewOf(zoom, time)
    drawing.pressTracks(view)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.colorMask(true, true, true, true)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT)
    gl.enable(gl.DEPTH_TEST)
    gl.frontFace(gl.CCW)
    drawing.draw(view)
  },
  picture: () => gl.canvas instanceof HTMLCanvasElement ? gl.canvas.toDataURL('image/png').slice('data:image/png;base64,'.length) : '',
  repeats,
} satisfies Soil)
