// The worker that stands for the logic on the page of the field: takes ten kinds of units and the ground from the TypeScript engine, hands them to the worker that draws, and then lets them march.

import { IdleCard } from '../idlecard.ts'
import type { Skin } from '../../src/rust/drawing.ts'
import { Engine, objectsOf, put, round, start, tenKinds, type Place, weather } from './engine.ts'
import { ground, shroud } from './ground.ts'
import { Intake, KeptTextures, type UnitRow, UNIT_CASTS } from './intake.ts'
import { March, type Pattern } from './march.ts'

export type ToDrawing =
  | { kind: 'model' | 'ground' | 'frame'; words: Uint32Array } | { kind: 'animation'; model: number; poses: Float32Array } | { kind: 'skin'; number: number; skin: Skin } | { kind: 'weather'; words: Float32Array }
  | { kind: 'ready'; middle: { x: number; y: number }; heights: { columns: number; border: number; heights: Float32Array } }
/** So many frames from this number on, for so many units */
export interface ToModels { from: number; frames: number; units: number }

const { G } = Engine
let march: March

function load(place: Place, send: (letter: ToDrawing) => void): void {
  const card = new IdleCard()
  // The bytes of the pictures are wanted, so their formats have to have WebGL's own numbers.
  Object.assign(card.gl, { getExtension: (name: string) => (name === 'WEBGL_compressed_texture_s3tc' ? { COMPRESSED_RGBA_S3TC_DXT1_EXT: 0x83f1, COMPRESSED_RGBA_S3TC_DXT3_EXT: 0x83f2, COMPRESSED_RGBA_S3TC_DXT5_EXT: 0x83f3 } : null) }, GL_NUMBERS)
  const textures = new KeptTextures(card.gl)
  start({ width: place.width, height: place.height, getContext: () => card.gl, addEventListener() {}, removeEventListener() {} } as unknown as OffscreenCanvas, place)

  const scene = Engine.W3DDisplay.m_3DScene as Engine.RTS3DScene
  const map = G.TheTerrainRenderObject!.getMap()!
  const [columns, rows, border] = [map.getXExtent(), map.getYExtent(), map.getBorderSizeInline()]
  const [x, y] = [(columns / 2 - border) * 10, (rows / 2 - border) * 10]
  const objects = put(tenKinds(), x, y, 40, { x: x + 600, y: y + 300 })
  G.TheTacticalView!.lookAt(new Engine.Coord3D(x, y, 0))
  for (let i = 0; i < 40; i++) round()

  const palette = Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, i) => G.ThePlayerList!.getNthPlayer(i)!.getPlayerColor()).filter(colour => (colour & 0xffffff) !== 0)
  let models = 0
  const animations: number[] = []
  const intake = new Intake(Engine, textures, palette, {
    addModel(words) {
      send({ kind: 'model', words })
      animations.push(0)
      return models++
    },
    addAnimation(model, poses) {
      send({ kind: 'animation', model, poses })
      return ++animations[model]!
    },
    addSkin(number, skin) { send({ kind: 'skin', number, skin }) },
  })
  const look = (): { robj: Engine.RenderObjClass; row: UnitRow }[][] => {
    const all = objectsOf(scene)
    return objects.map(object => {
      const own = new Set<unknown>(object.getDrawable()!.getDrawModules().map(module => (module as Engine.W3DModelDraw).getRenderObject?.()))
      return all.filter(robj => own.has(robj)).flatMap(robj => {
        const row = intake.row(robj)
        return row ? [{ robj, row }] : []
      })
    })
  }
  const before = look()
  round()
  const kinds = look().map((models, kind) => models.map(({ robj, row }, i): Pattern => ({
    now: row, before: before[kind]![i]?.row.look === row.look ? before[kind]![i]!.row : row, frames: intake.framesOf(robj),
    look: { set: objects[kind]!.isKindOf(Engine.KindOfType.KINDOF_INFANTRY) ? 1 : 0, marks: intake.casts(robj) ? UNIT_CASTS : 0 },
  }))).filter(models => models.length > 0)

  send({ kind: 'ground', words: ground(Engine, intake) })
  shroud(Engine, intake)
  send({ kind: 'weather', words: weather(scene, intake.palette) })
  const heights = Float32Array.from(map.getDataPtr()!.subarray(0, columns * rows), height => height * Engine.MAP_HEIGHT_SCALE)
  march = new March({ kinds, columns, rows, border, heights, houses: intake.palette.length })
  send({ kind: 'ready', middle: march.middle, heights: { columns, border, heights } })
}

const GL_NUMBERS = { TEXTURE_2D: 0x0de1, UNSIGNED_BYTE: 0x1401, RGBA: 0x1908, RGB: 0x1907, RGBA8: 0x8058, RGB565: 0x8d62, RGB5_A1: 0x8057, RGBA4: 0x8056, UNSIGNED_SHORT_5_6_5: 0x8363, UNSIGNED_SHORT_5_5_5_1: 0x8034, UNSIGNED_SHORT_4_4_4_4: 0x8033 }

self.onmessage = ({ data }: MessageEvent<{ place: Place; port: MessagePort }>) => {
  const { place, port } = data
  const send = (letter: ToDrawing): void => port.postMessage(letter)
  try {
    load(place, send)
  } catch (error) {
    self.postMessage({ error: String((error as Error).stack) })
  }
  port.onmessage = ({ data: { from, frames, units } }: MessageEvent<ToModels>) => {
    for (let i = 0; i < frames; i++) {
      const words = march.frame(from + i, units)
      port.postMessage({ kind: 'frame', words } satisfies ToDrawing, [words.buffer])
    }
  }
}
