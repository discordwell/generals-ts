// The ground of the map as the engine has it, in the words that rust/draw/src/ground.rs takes: heights, the pictures of each cell and the light of the sun. Told once whole, and then what has changed.

import {
  type BaseHeightMapRenderObjClass, DX8Wrapper, G, GroundPart, type GroundRows, type LightClass, LightClass_LightType, MAP_HEIGHT_SCALE, MAP_XY_FACTOR, type RTS3DScene, ShaderClass, TEXTURE_WIDTH, Vector3, W3DDisplay, type WorldHeightMap, ref,
} from '../engine/all.ts'
import type { Recorder, RecordingDevice } from './d3d8record.ts'
import { TELL } from './d3d8tape.ts'

const NEW = 0, SUN = 1, CELLS = 2, STRETCHED = 3, THIRDS = 4
/** Rows of cells in one block, so that a large map needs no large piece of memory for its way. */
const STRIP = 64
const SQUARE = 32

/** A list of words that grows. */
class Words {
  u32 = new Uint32Array(1 << 12)
  f32 = new Float32Array(this.u32.buffer)
  length = 0
  /** Room for so many. Where they begin. */
  room(count: number): number {
    const at = this.length
    this.length += count
    if (this.length > this.u32.length) {
      const more = new Uint32Array(2 * this.length)
      more.set(this.u32.subarray(0, at))
      this.u32 = more
      this.f32 = new Float32Array(more.buffer)
    }
    return at
  }
  words(from: ArrayLike<number>): void {
    const at = this.room(from.length) // It may take another array.
    this.u32.set(from, at)
  }
  numbers(from: ArrayLike<number>): void {
    const at = this.room(from.length)
    this.f32.set(from, at)
  }
  take(): Uint32Array { return this.u32.subarray(0, this.length) }
}

const U = new Float32Array(4), V = new Float32Array(4), UA = new Float32Array(4), VA = new Float32Array(4), alpha = new Uint8Array(4)
const flip = ref(false), cliff = ref(false)
const place = new Vector3(), colour = new Vector3(), inner = ref(0), outer = ref(0)
const four = (): number => (alpha[0]! | (alpha[1]! << 8) | (alpha[2]! << 16) | (alpha[3]! << 24)) >>> 0

/** Twelve numbers of a light, `Light` of format.rs. One that shines from far away has the size 0, and the way towards it for a place. False if it has no middle that is fully lit. */
function light(to: Words, from: LightClass): boolean {
  const isDirection = from.Get_Type() === LightClass_LightType.DIRECTIONAL
  from.Get_Far_Attenuation_Range(inner, outer)
  if (!isDirection && inner.value < 0.1) return false
  if (isDirection) from.Get_Transform().Get_Z_Vector(place)
  else from.Get_Position(place)
  const at = to.room(12), { f32 } = to
  const sign = isDirection ? -1 : 1
  f32[at] = sign * place.X
  f32[at + 1] = sign * place.Y
  f32[at + 2] = sign * place.Z
  f32[at + 3] = isDirection ? 0 : outer.value
  from.Get_Diffuse(colour)
  f32[at + 4] = colour.X
  f32[at + 5] = colour.Y
  f32[at + 6] = colour.Z
  f32[at + 7] = inner.value
  from.Get_Ambient(colour)
  f32[at + 8] = colour.X
  f32[at + 9] = colour.Y
  f32[at + 10] = colour.Z
  f32[at + 11] = 0
  return true
}

const dynamic = new Words()
/** The lights of shots and explosions that shine on the ground now, twelve numbers for each. */
function groundLights(scene: RTS3DScene): Float32Array {
  dynamic.length = 0
  for (const each of scene.getDynamicLights()) if (each.isEnabled() && each.Get_Type() !== LightClass_LightType.DIRECTIONAL) light(dynamic, each)
  return dynamic.f32.subarray(0, dynamic.length)
}

export class GroundTeller {
  /** What the crate knows already */
  private map: WorldHeightMap | null = null
  private height = 0
  private heights = new Uint8Array(0)
  private sun = new Uint32Array(0)
  /** The numbers of stretched pictures, by cell and which of its three it is */
  private readonly stretched = new Map<number, number>()
  private readonly send: (block: Uint32Array) => void

  constructor(send: (block: Uint32Array) => void) { this.send = send }

  /** The crate begins anew. */
  forget(): void { this.map = null }

  tell(terrain: BaseHeightMapRenderObjClass): void {
    const map = terrain.getMap()
    if (!map?.getDataPtr()) return
    map.getTerrainTexture() // Only with it the pictures have their places.
    if (this.map !== map || this.height !== map.m_terrainTexHeight || this.heights.length !== map.getXExtent() * map.getYExtent()) this.tellAll(map)
    else this.tellHeights(map)
    this.tellSun(terrain)
  }

  private tellAll(map: WorldHeightMap): void {
    const [columns, rows] = [map.getXExtent(), map.getYExtent()]
    this.map = map
    this.height = map.m_terrainTexHeight
    this.heights = map.getDataPtr()!.slice(0, columns * rows)
    this.sun = new Uint32Array(0)
    this.stretched.clear()
    const head = new Words()
    head.words([NEW, columns, rows, map.getBorderSizeInline()])
    head.numbers([MAP_XY_FACTOR, MAP_HEIGHT_SCALE, 1 / TEXTURE_WIDTH, 1 / map.m_terrainTexHeight])
    this.send(head.take())
    for (let y = 0; y < rows - 1; y += STRIP) this.tellCells(map, 0, y, columns - 1, Math.min(rows - 1, y + STRIP))
    this.tellThirds(map)
  }

  /** What is lower than it was, and the cells around it: how steep they are says how their pictures lie. */
  private tellHeights(map: WorldHeightMap): void {
    const { heights } = this, now = map.getDataPtr()!, columns = map.getXExtent(), rows = map.getYExtent()
    let left = columns, below = rows, right = -1, above = -1
    for (let y = 0, at = 0; y < rows; y++, at += columns) {
      for (let x = 0; x < columns; x++) {
        if (heights[at + x] === now[at + x]) continue
        heights[at + x] = now[at + x]!
        left = Math.min(left, x)
        right = Math.max(right, x)
        below = Math.min(below, y)
        above = y
      }
    }
    if (right < 0) return
    this.tellCells(map, Math.max(0, left - 1), Math.max(0, below - 1), Math.min(columns - 1, right + 1), Math.min(rows - 1, above + 1))
    this.tellThirds(map)
  }

  /** The cells from the first column and row up to the last ones, which do not belong to them any more. */
  private tellCells(map: WorldHeightMap, x0: number, y0: number, x1: number, y1: number): void {
    const { m_tileNdxes } = map
    if (!m_tileNdxes || x0 >= x1 || y0 >= y1) return
    const columns = map.getXExtent(), data = map.getDataPtr()!, orgX = map.getDrawOrgX(), orgY = map.getDrawOrgY()
    const words = new Words(), more = new Words(), first = this.stretched.size
    words.words([CELLS, x0, y0, x1 - x0, y1 - y0])
    const across = x1 - x0 + 1
    const at = words.room(Math.ceil((across * (y1 - y0 + 1)) / 4))
    const bytes = new Uint8Array(words.u32.buffer, 4 * at)
    for (let y = y0; y <= y1; y++) bytes.set(data.subarray(y * columns + x0, y * columns + x0 + across), (y - y0) * across)
    let to = words.room(4 * (x1 - x0) * (y1 - y0))
    const { u32 } = words
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++, to += 4) {
        const cell = 3 * (y * columns + x)
        map.getUVData(x - orgX, y - orgY, U, V, false)
        map.getAlphaUVData(x - orgX, y - orgY, UA, VA, alpha, flip, false)
        u32[to] = this.picture(U, V, cell, more)
        u32[to + 1] = this.picture(UA, VA, cell + 1, more)
        u32[to + 2] = four()
        u32[to + 3] = flip.value ? 1 : 0
      }
    }
    this.sendStretched(more, first)
    this.send(words.take())
  }

  /** A square of the texture as it is, or four places in it that were drawn over a cliff. */
  private picture(u: Float32Array, v: Float32Array, whose: number, more: Words): number {
    const column = u[0]! * TEXTURE_WIDTH, row = v[2]! * this.height
    if (u[1] === u[2] && u[0] === u[3] && v[0] === v[1] && v[2] === v[3] && u[1]! * TEXTURE_WIDTH - column === SQUARE && Math.abs(v[0]! * this.height - row - SQUARE) < 0.01 && Number.isInteger(column)) {
      return column | (Math.round(row) << 16)
    }
    let number = this.stretched.get(whose)
    if (number === undefined) this.stretched.set(whose, (number = this.stretched.size))
    more.words([number])
    more.numbers([u[0]!, v[0]!, u[1]!, v[1]!, u[2]!, v[2]!, u[3]!, v[3]!])
    return (0x80000000 | number) >>> 0
  }
  /** `first`: from this number on they are new and follow each other. */
  private sendStretched(more: Words, first: number): void {
    const count = more.length / 9
    if (!count) return
    const { u32 } = more, words = new Words()
    let from = 0
    while (from < count && u32[9 * from]! < first) words.words([STRETCHED, u32[9 * from]!, 1, ...u32.subarray(9 * from + 1, 9 * ++from)])
    const isNew = (i: number): boolean => u32[9 * i]! >= first
    let news = 0
    for (let i = from; i < count; i++) if (isNew(i)) news++
      else words.words([STRETCHED, u32[9 * i]!, 1, ...u32.subarray(9 * i + 1, 9 * i + 9)])
    if (news) {
      words.words([STRETCHED, first, news])
      for (let i = from; i < count; i++) if (isNew(i)) words.words(u32.subarray(9 * i + 1, 9 * i + 9))
    }
    this.send(words.take())
  }

  private tellThirds(map: WorldHeightMap): void {
    const { m_extraBlendTileNdxes } = map, words = new Words(), more = new Words(), first = this.stretched.size
    const columns = map.getXExtent(), rows = map.getYExtent(), heights = this.heights
    words.words([THIRDS, 0])
    if (m_extraBlendTileNdxes && G.TheWritableGlobalData!.m_use3WayTerrainBlends) {
      for (let y = 0; y < rows - 1; y++) for (let x = 0; x < columns - 1; x++) {
        const at = y * columns + x
        if (m_extraBlendTileNdxes[at] === 0 || !map.getExtraAlphaUVData(x, y, U, V, alpha, flip, cliff)) continue
        const isSteeper = Math.abs(heights[at]! - heights[at + columns + 1]!) > Math.abs(heights[at + 1]! - heights[at + columns]!)
        words.words([x | (y << 16), this.picture(U, V, 3 * at + 2, more), four(), flip.value || (cliff.value && isSteeper) ? 1 : 0])
      }
    }
    words.u32[1] = (words.length - 2) / 4
    this.sendStretched(more, first)
    this.send(words.take())
  }

  private tellSun(terrain: BaseHeightMapRenderObjClass): void {
    const data = G.TheWritableGlobalData!, words = new Words()
    words.words([SUN])
    const { red, green, blue } = data.m_terrainAmbient[0]!
    words.numbers([red, green, blue])
    for (let i = 0; i < 3; i++) {
      const [way, shine] = [data.m_terrainLightPos[i]!, data.m_terrainDiffuse[i]!]
      words.numbers(i < data.m_numGlobalLights ? [-way.x, -way.y, -way.z, shine.red, shine.green, shine.blue] : [0, 0, 0, 0, 0, 0])
    }
    const { X, Y, Z } = terrain.m_depthFade
    words.numbers([terrain.m_useDepthFade ? data.m_waterPositionZ : 0, X, Y, Z])
    const count = words.room(1)
    let lamps = 0
    for (const lamp of W3DDisplay.m_3DScene?.createLightsIterator() ?? []) if (light(words, lamp)) lamps++
    words.u32[count] = lamps
    const sun = words.take()
    if (sun.length === this.sun.length && sun.every((word, i) => word === this.sun[i])) return
    this.sun = sun.slice()
    this.send(sun)
  }
}

const NO_LIGHTS = new Float32Array(0)

/** What heightmap.ts asks in place of drawing the ground itself. */
export class CrateGround implements GroundRows {
  private readonly teller: GroundTeller
  constructor(tape: Recorder) { this.teller = new GroundTeller(block => tape.tellCrate(TELL.GROUND, 0, block)) }
  tell(terrain: BaseHeightMapRenderObjClass): void { this.teller.tell(terrain) }
  draw(part: GroundPart, thrown: number): void {
    DX8Wrapper.Apply_Render_State_Changes()
    const own = part === GroundPart.CELLS ? 2 : part === GroundPart.THIRDS ? 1 : 0
    ;(DX8Wrapper._Get_D3D_Device8() as unknown as RecordingDevice).drawGround(part, own, thrown, ShaderClass.Is_Backface_Culling_Inverted(), part === GroundPart.CELLS ? groundLights(W3DDisplay.m_3DScene!) : NO_LIGHTS)
  }
}
