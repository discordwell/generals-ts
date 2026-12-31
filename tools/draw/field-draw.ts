// The worker that draws the field: rust/draw on a canvas of its own. It shows the march as it goes, or measures a number of pictures one after the other.

import { IdleCard } from '../idlecard.ts'
import { Drawing, SHADOWS } from '../../src/rust/drawing.ts'
import type { ToDrawing, ToModels } from './field-models.ts'

export interface ToDraw { canvas: OffscreenCanvas; wasm: ArrayBuffer; port: MessagePort; isCardIdle: boolean; enhance: number }
export interface Scene {
  units: number
  shadows: (typeof SHADOWS)[number]
  /** All units, or as many as a player sees from his usual height */
  view: 'all' | 'near'
  /** How many are measured */
  pictures: number
}
export interface Measured extends Scene {
  drawn: number
  /** Milliseconds: taking in a frame of the logic, saying what a picture shows, and until the card has drawn it. In the middle and for 95 of 100 */
  take: [number, number]
  say: [number, number]
  card: [number, number]
  /** Of a picture: calls of WebGL and draws among them, triangles and kilobytes. Only on the idle card, which draws nothing and counts */
  counts: { calls: number; draws: number; triangles: number; kilobytes: number } | null
  /** Kilobytes that the logic hands over for a frame */
  handed: number
}
export interface Live { pictures: number; say: number; units: number }

const FRAME = 1000 / 30
let drawing: Drawing
let idle: IdleCard | null = null
let port: MessagePort
let canvas: OffscreenCanvas
let ground: Extract<ToDrawing, { kind: 'ready' }>
let frames: Uint32Array[] = []
let isReady: () => void
const ready = new Promise<void>(resolve => (isReady = resolve))
let onFrame = (): void => {}

const middleOf = (list: number[]): [number, number] => {
  const sorted = list.toSorted((a, b) => a - b)
  return [sorted[Math.floor(0.5 * sorted.length)] ?? 0, sorted[Math.floor(0.95 * sorted.length)] ?? 0]
}

function hear({ data }: MessageEvent<ToDrawing>): void {
  if (data.kind === 'model') drawing.addModel(data.words)
  else if (data.kind === 'animation') drawing.addAnimation(data.model, data.poses)
  else if (data.kind === 'skin') drawing.addSkin(data.number, data.skin)
  else if (data.kind === 'weather') drawing.setWeather(data.words)
  else if (data.kind === 'ground') drawing.setGround(data.words)
  else if (data.kind === 'frame') {
    frames.push(data.words)
    onFrame()
  } else if (data.kind === 'ready') {
    ground = data
    isReady()
  }
}

const askFrames = async (from: number, count: number, units: number): Promise<void> => {
  port.postMessage({ from, frames: count, units } satisfies ToModels)
  const wanted = frames.length + count
  await new Promise<void>(resolve => (onFrame = () => { if (frames.length >= wanted) resolve() }))
}

/** `View` of scene.rs: from the south, down to the middle of the march */
function look({ view, units }: Scene, phase: number, time: number): Float32Array {
  const { width, height } = canvas
  const size = Math.sqrt(units) * 26 + 600
  const [distance, pitch] = view === 'all' ? [size * 0.95, 0.95] : [420, 0.66]
  const { columns, heights } = ground.heights
  const target = [ground.middle.x, ground.middle.y, heights[Math.floor(heights.length / columns / 2) * columns + (columns >> 1)]!]
  const eye = [target[0]!, target[1]! - distance * Math.cos(pitch), target[2]! + distance * Math.sin(pitch)]
  const [right, up, back] = [[1, 0, 0], [0, Math.sin(pitch), Math.cos(pitch)], [0, -Math.cos(pitch), Math.sin(pitch)]]
  const row = (axis: number[], k: number): number[] => [...axis.map(value => value * k), -k * axis.reduce((sum, value, i) => sum + value * eye[i]!, 0)]
  const wide = 1 / Math.tan((25 * Math.PI) / 180)
  const [near, far] = [10, 12000]
  const words = new Float32Array(32)
  const depth = row(back!, -1)
  words.set(row(right!, wide), 0)
  words.set(row(up!, (wide * width) / height), 4)
  words.set(depth.map((value, i) => (value * (far + near)) / (far - near) - (i === 3 ? (2 * far * near) / (far - near) : 0)), 8)
  words.set(depth, 12)
  words.set([...eye, phase, ...right!, time, ...up!, 0], 16)
  new Int32Array(words.buffer).set([0, 0, width, height], 28)
  return words
}

const point = new Uint8Array(4)
function picture(scene: Scene, phase: number, time: number): number {
  const { gl } = drawing
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT)
  return drawing.draw(look(scene, phase, time))
}

async function measure(scene: Scene): Promise<Measured> {
  await ready
  live = null
  frames = []
  drawing.setShadows(scene.shadows)
  await askFrames(1000, Math.ceil(scene.pictures / 2) + 10, scene.units)
  const [take, say, card]: number[][] = [[], [], []]
  let drawn = 0
  const { gl } = drawing
  const wait = (): void => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, point) // Answers when all is drawn.
  // The first ones make programs and textures.
  for (let i = 0; i < scene.pictures + 20; i++) {
    if (i === 20) {
      for (const list of [take, say, card]) list!.length = 0
      if (idle) idle.pictures.length = 0
    }
    const begun = performance.now()
    if (i % 2 === 0) drawing.takeFrame(frames[i / 2]!)
    const taken = performance.now()
    drawn = picture(scene, i % 2 === 0 ? 0.5 : 1, i * FRAME / 2)
    const said = performance.now()
    wait()
    if (i % 2 === 0) take!.push(taken - begun)
    say!.push(said - taken)
    card!.push(performance.now() - begun)
    idle?.present()
  }
  const error = gl.getError()
  if (error) throw new Error(`WebGL says ${error}`)
  const of = (name: 'calls' | 'draws' | 'triangles' | 'kilobytes' | 'uploadKilobytes'): number => middleOf(idle!.pictures.map(counts => counts[name]))[0]
  const uploads = idle ? middleOf(idle.pictures.map(counts => counts.uploadKilobytes))[1] : 0
  return {
    ...scene, drawn, take: middleOf(take!), say: middleOf(say!), card: middleOf(card!), handed: frames[0]!.byteLength / 1024,
    counts: idle && { calls: of('calls'), draws: of('draws'), triangles: of('triangles'), kilobytes: of('kilobytes') + uploads / 2 },
  }
}

/** What is shown until something is measured. */
let live: Scene | null = null
async function show(scene: Scene): Promise<void> {
  await ready
  live = scene
  frames = []
  drawing.setShadows(scene.shadows)
  let next = 1012
  await askFrames(1000, 12, scene.units)
  let [begun, taken] = [performance.now(), -1]
  let [pictures, spent, since] = [0, 0, begun]
  let isAsked = false
  const step = (): void => {
    if (live !== scene) return
    const now = performance.now()
    const at = (now - begun) / FRAME
    const wanted = Math.floor(at)
    if (frames.length < 8 && !isAsked) {
      isAsked = true
      void askFrames(next, 12, scene.units).then(() => (isAsked = false))
      next += 12
    }
    const start = performance.now()
    for (let due = wanted - taken; due > 0 && frames.length > 0; due--) {
      drawing.takeFrame(frames.shift()!)
      taken++
    }
    if (taken < wanted) begun = now - (taken + (at % 1)) * FRAME // The frames were not there in time.
    if (taken >= 0) picture(scene, at % 1, now)
    spent += performance.now() - start
    pictures++
    if (now - since > 1000) {
      self.postMessage({ pictures: (pictures * 1000) / (now - since), say: spent / pictures, units: scene.units } satisfies Live)
      ;[pictures, spent, since] = [0, 0, now]
    }
    requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}

export type Order = { kind: 'measure' | 'show'; scene: Scene }

self.onmessage = async ({ data }: MessageEvent<ToDraw | Order>) => {
  try {
    if ('kind' in data) {
      if (data.kind === 'show') await show(data.scene)
      else self.postMessage(await measure(data.scene))
      return
    }
    ;({ canvas, port } = data)
    if (data.isCardIdle) {
      idle = new IdleCard()
      Object.assign(idle.gl, { TRIANGLES: 4, ARRAY_BUFFER: 0x8892, ELEMENT_ARRAY_BUFFER: 0x8893, FLOAT: 0x1406, UNSIGNED_INT: 0x1405, TEXTURE_2D: 0x0de1 }) // The crate has WebGL's own numbers.
    }
    const gl = idle?.gl ?? canvas.getContext('webgl2', { alpha: false, antialias: false, stencil: true, powerPreference: 'high-performance' })
    if (!gl) throw new Error('There is no WebGL 2 in a worker.')
    drawing = new Drawing(gl, new WebAssembly.Module(data.wasm))
    drawing.setEnhance(data.enhance)
    port.onmessage = hear
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    await ready
    self.postMessage({ renderer: idle ? 'the idle card' : String(gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)) })
  } catch (error) {
    self.postMessage({ error: String((error as Error).stack) })
  }
}
