// In a page: a model of the game and ours in its place, drawn by the crate beside each other in the same poses. check.ts starts it.

import { OwnModels, type OwnWish } from '../../src/browser/ownmodels.ts'
import { Drawing, type Skin } from '../../src/rust/drawing.ts'

/** Bytes as text */
type Bytes = string
export interface ShowOrder {
  wasm: Bytes
  /** As the crate takes them: src/browser/cratemodels.ts */
  model: Bytes
  animations: Bytes[]
  skins: (Omit<Skin, 'bytes'> & { number: number; bytes: Bytes })[]
  weather: Bytes
  night: Bytes
  file: Bytes
  /** The movements of our men, if it is one of them */
  men: Bytes | null
  wish: Omit<OwnWish, 'address' | 'men'>
  enhance: number
  /** How high the even ground lies on which the shadows fall. Without it just below 0. */
  ground?: number
  background: [number, number, number]
  /** Of one cell, in points of the screen */
  size: number
  /** One below the other, each with its cells beside each other */
  rows: Cell[][]
  /** What stands over each column, and beside each row */
  heads: string[]
  names: string[]
  /** PNG: this sheet with all but ours, which was drawn before. Then only ours are drawn, and the cells of the others come back empty. Without it `half` comes back. */
  kept?: Bytes | null
}
/** What stays of a sheet. null: nobody has drawn this cell, for it is ours. */
export interface Drawn { picture: Bytes; cells: (Shown['cells'][number][number] | null)[][]; said: string[] }
export interface Cell {
  isOurs: boolean
  isNight: boolean
  /** With which graphics, if not with those of the order */
  enhance?: number
  /** Also where his points are counted he stands on the ground, which darkens what touches it. */
  onGround?: boolean
  /** At its foot */
  says?: string
  /** Frames of the logic, one after the other. The last one is shown. */
  frames: Bytes[]
  view: Bytes
}
export interface Shown {
  /** PNG */
  picture: Bytes
  /** Of each cell how many of its points the model covers, and the colours of all its points: red, green, blue */
  cells: { covered: number; points: Bytes }[][]
  said: string[]
}

const bytesOf = (text: Bytes): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(text), letter => letter.charCodeAt(0))
const pngOf = async (sheet: OffscreenCanvas): Promise<Bytes> => textOf(new Uint8Array(await (await sheet.convertToBlob()).arrayBuffer()))
const wordsOf = (text: Bytes): Uint32Array => new Uint32Array(bytesOf(text).buffer)
const textOf = (bytes: Uint8Array): Bytes => {
  let all = ''
  for (let at = 0; at < bytes.length; at += 0x8000) all += String.fromCharCode(...bytes.subarray(at, at + 0x8000))
  return btoa(all)
}

/** Puts an even ground at this height into the depth of each picture, for the shadows to lie on, and nobody sees it. Without one the shadow of each part hangs in the air, as far below it as the top of the model is above the
 * ground: a wheel's lies beside that of the plate over it. The crate clears pictures of its own, so the ground comes with the clearing. Out: who is told how one looks at it, or null: there is none. */
function layGround(gl: WebGL2RenderingContext, height: number): (view: Float32Array | null) => void {
  const program = gl.createProgram(), nothing = gl.createVertexArray(), clear = gl.clear.bind(gl)
  const add = (kind: number, text: string): void => {
    const shader = gl.createShader(kind)!
    gl.shaderSource(shader, `#version 300 es\n${text}`)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  add(gl.VERTEX_SHADER, `uniform vec4 rows[4];
    void main() {
      vec4 at = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 400. - 200., ${height.toFixed(3)}, 1.), p = vec4(dot(rows[0], at), dot(rows[1], at), dot(rows[2], at), dot(rows[3], at));
      gl_Position = vec4(p.xy, 2. * p.z - p.w, p.w);
    }`)
  add(gl.FRAGMENT_SHADER, 'void main() {}')
  gl.linkProgram(program)
  const rows = gl.getUniformLocation(program, 'rows')
  let camera: Float32Array | null = null
  gl.clear = bits => {
    clear(bits)
    if (!camera || !(bits & gl.DEPTH_BUFFER_BIT)) return
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
    gl.useProgram(program)
    gl.uniform4fv(rows, camera)
    gl.bindVertexArray(nothing)
    gl.disable(gl.CULL_FACE)
    gl.disable(gl.STENCIL_TEST)
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)
    gl.depthMask(true)
    gl.colorMask(false, false, false, false)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    gl.colorMask(true, true, true, true)
    gl.bindVertexArray(null)
  }
  return view => { camera = view && view.slice(0, 16) }
}

/** Our model and the game's, as the crate has them. Several sheets may follow each other with the same ones. */
interface Stage { key: string; canvas: OffscreenCanvas; gl: WebGL2RenderingContext; look: ReturnType<typeof layGround>; drawing: Drawing; said: string[]; isWarm: boolean }
let stage: Stage | null = null
async function stageOf({ wasm, model, animations, skins, file, men, wish, size, ground = -0.05 }: ShowOrder): Promise<Stage> {
  const key = JSON.stringify([wasm, model, animations, skins, file, men, wish, ground])
  if (stage?.key === key) return stage
  const said: string[] = [], canvas = new OffscreenCanvas(size, size), gl = canvas.getContext('webgl2', { alpha: false, antialias: false, stencil: true })!
  console.warn = (...words: unknown[]) => said.push(words.join(' '))
  const look = layGround(gl, ground), drawing = new Drawing(gl, new WebAssembly.Module(bytesOf(wasm)))
  for (const { number, bytes, ...skin } of skins) drawing.addSkin(number, { ...skin, bytes: bytesOf(bytes) })
  // Theirs, ours, and one more of theirs that stands before them
  for (let i = 0; i < 3; i++) {
    const number = drawing.addModel(wordsOf(model))
    for (const poses of animations) drawing.addAnimation(number, new Float32Array(bytesOf(poses).buffer))
  }
  drawing.setShadows('volumes')
  const own = new OwnModels(gl), address = URL.createObjectURL(new Blob([bytesOf(file)]))
  own.want(1, { address, men: men && URL.createObjectURL(new Blob([bytesOf(men)])), ...wish })
  do {
    own.look(drawing)
    await new Promise(resolve => setTimeout(resolve, 20))
  } while (own.waiting > 0)
  while (own.look(drawing)) {} // One model in each picture
  return (stage = { key, canvas, gl, look, drawing, said, isWarm: false })
}

/** Until the programs of the card are there with which the models are drawn. Before that the crate shows the game's own in the place of ours, and the first cells of a sheet had it in both columns. */
export async function allBuilt(drawing: Drawing, enhance: number): Promise<void> {
  while (drawing.prepare(enhance) > 0) await new Promise(resolve => setTimeout(resolve, 5))
}

async function show(order: ShowOrder): Promise<Shown & { half: Drawn | null }> {
  const { weather, night, enhance, background, size, rows, heads, names, kept = null } = order
  const own = await stageOf(order), { canvas, gl, look, drawing, said } = own, saidOfTheirs: string[] = []
  await allBuilt(drawing, enhance)
  if (canvas.width !== size) canvas.width = canvas.height = size
  drawing.setWeather(new Float32Array(bytesOf(weather).buffer))

  const HEAD = 24, sheet = new OffscreenCanvas(size * heads.length, size * rows.length + HEAD), paper = sheet.getContext('2d')!
  paper.fillRect(0, 0, sheet.width, sheet.height)
  paper.font = '16px sans-serif'
  const write = (text: string, x: number, y: number): void => {
    paper.fillStyle = '#000'
    paper.fillText(text, x + 1, y + 1)
    paper.fillStyle = '#fff'
    paper.fillText(text, x, y)
  }
  // Its text is in it.
  if (kept) paper.drawImage(await createImageBitmap(new Blob([bytesOf(kept)]), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), 0, 0)
  else heads.forEach((head, x) => write(head, x * size + 6, 17))
  const cells = rows.map((cells, y) => cells.map(({ isOurs, isNight, enhance: step = enhance, onGround = false, says = '', frames, view }, x) => {
    if (kept && !isOurs) return { covered: 0, points: '' }
    drawing.setWeather(new Float32Array(bytesOf(isNight ? night : weather).buffer))
    drawing.setEnhance(step)
    for (const frame of frames) drawing.takeFrame(wordsOf(frame))
    const pixels = new Uint8Array(4 * size * size)
    const draw = (): void => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.clearColor(...background, 1)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT)
      drawing.draw(new Float32Array(bytesOf(view).buffer))
    }
    look(new Float32Array(bytesOf(view).buffer))
    // What takes long to make comes picture by picture.
    for (let i = 0; i < (own.isWarm ? 1 : 6); i++) draw()
    own.isWarm = true
    paper.drawImage(canvas, x * size, y * size + HEAD)
    // What is too long for one line goes on above it.
    const lines = says.split(', ').reduce<string[]>(([last, ...rest], word) => (last === undefined ? [word] : paper.measureText(`${last}, ${word}`).width < size - 12 ? [`${last}, ${word}`, ...rest] : [word, `${last},`, ...rest]), [])
    lines.forEach((line, up) => write(line, x * size + 6, (y + 1) * size + HEAD - 6 - 17 * up))
    // Once more for counting: the shadow on the ground is no part of the model.
    if (!onGround) look(null)
    drawing.setShadows('none')
    draw()
    drawing.setShadows('volumes')
    const error = gl.getError()
    if (error) (isOurs ? said : saidOfTheirs).push(`WebGL says ${error} (${isOurs ? 'ours' : 'theirs'})`)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    if (x === 0) write(names[y]!, 6, y * size + HEAD + 18)
    const points = new Uint8Array(3 * size * size)
    let covered = 0
    for (let i = 0; i < size * size; i++) {
      points.set(pixels.subarray(4 * i, 4 * i + 3), 3 * i)
      if (background.some((value, k) => Math.abs(value * 255 - pixels[4 * i + k]!) > 3)) covered++
    }
    return { covered, points: textOf(points) }
  }))
  const picture = await pngOf(sheet)
  if (kept) return { picture, cells, said, half: null }
  paper.fillStyle = '#000'
  rows.forEach((cells, y) => cells.forEach(({ isOurs }, x) => { if (isOurs) paper.fillRect(x * size, y * size + HEAD, size, size) }))
  return { picture, cells, said: [...said, ...saidOfTheirs], half: { picture: await pngOf(sheet), cells: [], said: saidOfTheirs } }
}
Object.assign(globalThis, { show })
