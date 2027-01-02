// The ground of the map as the engine has it, in the words that rust/draw/src/ground.rs takes: heights, the pictures of each cell and the light of the sun. Told once whole, and then what has changed.

import {
  type BaseHeightMapRenderObjClass, DX8Wrapper, G, GroundPart, type GroundRows, type LightClass, LightClass_LightType, MAP_HEIGHT_SCALE, MAP_XY_FACTOR, type RTS3DScene, ShaderClass, TEXTURE_WIDTH, Vector3, W3DDisplay, type WorldHeightMap, ref, waterAtCorners, WW3D,
} from '../engine/all.ts'
import { giveBack } from '../engine/giveback.ts'
import { numberOfLight } from './cratelook.ts'
import type { Recorder, RecordingDevice } from './d3d8record.ts'
import { TELL } from './d3d8tape.ts'
import { isLoose, ownGrounds } from './owngrounds.ts'
import { Roads } from './roads.ts'

const NEW = 0, SUN = 1, CELLS = 2, STRETCHED = 3, THIRDS = 4, OWN = 5, WET = 6, BURNT = 7, ROADS = 8
/** Rows of cells in one block, so that a large map needs no large piece of memory for its way. */
const STRIP = 64
/** On a side of a square of cells that is looked at for itself when heights change */
const SQUARE_CELLS = 32
const SQUARE = 32
/** From here on it is the number of a stretched one. */
const STRETCHED_PICTURE = 0x80000000
/** When a mark came of which nobody knows it: enhance_holes.rs */
const LONG_AGO = -1e9

/** A list of words that grows. Whoever knows how many they will be says so: of a map of 1,800 by 1,800 cells they are 15 million. */
class Words {
  u32: Uint32Array
  f32: Float32Array
  length = 0
  constructor(count = 1 << 12) {
    this.u32 = new Uint32Array(count)
    this.f32 = new Float32Array(this.u32.buffer)
  }
  /** Room for so many. Where they begin. */
  room(count: number): number {
    const at = this.length
    this.length += count
    if (this.length > this.u32.length) {
      const more = new Uint32Array(2 * this.length)
      more.set(this.u32.subarray(0, at))
      giveBack(this.u32.buffer)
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
  f32[at + 11] = isDirection ? 0 : numberOfLight(from)
  return true
}

/** Which corners of the map lie below water, in the words that the crate takes: `bytes` has for each of them how high the water stands, in steps of the map's heights, and 0 where there is none. */
export class WetGround {
  readonly words: Uint32Array
  private readonly bytes: Uint8Array
  private readonly border: number
  private readonly columns: number
  constructor(map: WorldHeightMap) {
    const rows = map.getYExtent()
    this.border = map.getBorderSizeInline()
    this.columns = map.getXExtent()
    this.words = new Uint32Array(1 + Math.ceil((this.columns * rows) / 4))
    this.words[0] = WET
    this.bytes = new Uint8Array(this.words.buffer, 4)
    this.bytes.set(G.TheTerrainLogic!.areCornersUnderwater(-this.border, -this.border, this.columns, rows))
    const { heights, corners } = waterAtCorners(-this.border, -this.border, this.columns, rows, MAP_XY_FACTOR), steps = heights.map(height => Math.min(255, Math.max(1, Math.round(height / MAP_HEIGHT_SCALE))))
    for (let at = 0; at < corners.length; at++) if (this.bytes[at]) this.bytes[at] = steps[corners[at]!]!
  }
  at(x: number, y: number): boolean { return this.bytes[(Math.round(y / MAP_XY_FACTOR) + this.border) * this.columns + Math.round(x / MAP_XY_FACTOR) + this.border] !== 0 }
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
  /** By these numbers, eight for each: where in the texture their corners lie */
  private places = new Float32Array(1 << 12)
  /** Of cells that are nearly flat: the picture of a tile, and of each blend its picture, its edge and its cut. They are the same wherever they lie. */
  private readonly tiles = new Map<number, number>()
  private readonly blends = new Map<number, readonly [picture: number, alpha: number, isFlipped: number]>()
  /** The cells with a third picture, and what the crate knows of them */
  private thirds: number[] = []
  private thirdWords = new Uint32Array(0)
  private readonly send: (block: Uint32Array) => void

  constructor(send: (block: Uint32Array) => void) { this.send = send }

  /** Some of it is snow, sand or bare earth, which fly up and have holes. */
  isLoose = false

  /** So many pictures until water and roads are told: when the first one of a map is drawn not all of it has been read yet. */
  private untilMade = 0

  /** The crate begins anew. */
  forget(): void { this.map = null }

  tell(terrain: BaseHeightMapRenderObjClass): void {
    const map = terrain.getMap()
    if (!map?.getDataPtr()) return
    map.getTerrainTexture() // Only with it the pictures have their places.
    if (this.map !== map || this.height !== map.m_terrainTexHeight || this.heights.length !== map.getXExtent() * map.getYExtent()) {
      this.tellAll(map)
      this.burn(terrain.m_scorches, false)
      this.untilMade = 3
    } else {
      this.tellHeights(map)
      if (map.m_repainted) this.tellRepainted(map, map.m_repainted)
    }
    map.m_repainted = null
    this.tellSun(terrain)
  }

  /** In the editor: other pictures lie on these cells now. What is known of blends goes by their numbers, and those may mean others. */
  private tellRepainted(map: WorldHeightMap, [left, low, right, high]: readonly [number, number, number, number]): void {
    const columns = map.getXExtent(), rows = map.getYExtent()
    this.blends.clear()
    this.tellCells(map, left, low, Math.min(columns - 1, right + 1), Math.min(rows - 1, high + 1))
    this.findThirds(map)
    if (this.thirds.length === 0) this.send(this.thirdWords)
    this.tellThirds(map, () => true)
  }

  /** With each picture: the ground itself is told only when it changes. */
  tellMade({ m_roadBuffer }: BaseHeightMapRenderObjClass): void {
    const { map } = this
    if (!map || this.untilMade === 0 || --this.untilMade > 0) return
    this.send(new WetGround(map).words)
    const roads = m_roadBuffer && new Roads(m_roadBuffer).words(ROADS)
    if (roads?.[1]) this.send(roads)
  }

  madeNow(terrain: BaseHeightMapRenderObjClass): void {
    this.untilMade = Math.min(this.untilMade, 1)
    this.tellMade(terrain)
  }

  /** `isNew`: it happens now, and has not been there when the crate heard of this map. */
  burn(marks: readonly { location: Vector3; radius: number; time?: number }[], isNew: boolean): void {
    if (!this.map || !this.isLoose || !marks.length) return
    const words = new Words()
    words.words([BURNT, marks.length, isNew ? 1 : 0])
    for (const { location, radius, time = LONG_AGO } of marks) words.numbers([location.X, location.Y, location.Z, radius, time])
    this.pass(words)
  }
  /** Nobody needs them behind it. */
  private pass(words: Words): void {
    this.send(words.take())
    giveBack(words.u32.buffer)
  }

  private tellAll(map: WorldHeightMap): void {
    const [columns, rows] = [map.getXExtent(), map.getYExtent()]
    this.map = map
    this.height = map.m_terrainTexHeight
    this.heights = map.getDataPtr()!.slice(0, columns * rows)
    this.sun = new Uint32Array(0)
    this.stretched.clear()
    this.tiles.clear()
    this.blends.clear()
    this.findThirds(map)
    const head = new Words()
    head.words([NEW, columns, rows, map.getBorderSizeInline()])
    head.numbers([MAP_XY_FACTOR, MAP_HEIGHT_SCALE, 1 / TEXTURE_WIDTH, 1 / map.m_terrainTexHeight])
    const own = ownGrounds(map)
    this.isLoose = isLoose(own)
    head.words([OWN, own.length / 12])
    head.words(own)
    this.pass(head)
    for (let y = 0; y < rows - 1; y += STRIP) this.tellCells(map, 0, y, columns - 1, Math.min(rows - 1, y + STRIP))
    this.tellThirds(map, () => true)
  }

  private findThirds(map: WorldHeightMap): void {
    const [columns, rows] = [map.getXExtent(), map.getYExtent()]
    this.thirds = []
    const { m_extraBlendTileNdxes } = map
    if (m_extraBlendTileNdxes && G.TheWritableGlobalData!.m_use3WayTerrainBlends) for (let at = 0; at < columns * (rows - 1); at++) if (m_extraBlendTileNdxes[at] !== 0 && at % columns < columns - 1) this.thirds.push(at)
    this.thirdWords = new Uint32Array(2 + 4 * this.thirds.length)
    this.thirdWords.set([THIRDS, this.thirds.length])
  }

  /**
   * What is lower than it was, and the cells around it: how steep they are says how their pictures lie. By squares, since on a map with many armies houses are built in all its corners at once, and the cells between them are
   * millions.
   */
  private tellHeights(map: WorldHeightMap): void {
    const { heights } = this, now = map.getDataPtr()!, columns = map.getXExtent(), rows = map.getYExtent(), across = Math.ceil(columns / SQUARE_CELLS)
    const changed = new Map<number, [left: number, below: number, right: number, above: number]>()
    const fours = now.byteOffset % 4 === 0 ? heights.length >> 2 : 0, known = new Uint32Array(heights.buffer, 0, fours), all = new Uint32Array(now.buffer, now.byteOffset, fours)
    for (let at = 0; at < heights.length; at++) {
      if (at % 4 === 0) while (at >> 2 < fours && known[at >> 2] === all[at >> 2]) at += 4
      if (at >= heights.length || heights[at] === now[at]) continue
      heights[at] = now[at]!
      const x = at % columns, y = (at - x) / columns, square = Math.floor(y / SQUARE_CELLS) * across + Math.floor(x / SQUARE_CELLS), box = changed.get(square)
      if (!box) changed.set(square, [x, y, x, y])
      else {
        box[0] = Math.min(box[0], x)
        box[2] = Math.max(box[2], x)
        box[3] = y
      }
    }
    if (changed.size === 0) return
    const isNear = new Uint8Array(across * Math.ceil(rows / SQUARE_CELLS))
    for (const [left, below, right, above] of changed.values()) {
      const [x0, y0, x1, y1] = [Math.max(0, left - 1), Math.max(0, below - 1), Math.min(columns - 1, right + 1), Math.min(rows - 1, above + 1)]
      this.tellCells(map, x0, y0, x1, y1)
      for (let y = Math.floor(y0 / SQUARE_CELLS); y <= Math.floor(y1 / SQUARE_CELLS); y++) isNear.fill(1, y * across + Math.floor(x0 / SQUARE_CELLS), y * across + Math.floor(x1 / SQUARE_CELLS) + 1)
    }
    this.tellThirds(map, (x, y) => isNear[Math.floor(y / SQUARE_CELLS) * across + Math.floor(x / SQUARE_CELLS)] === 1)
  }

  /** The cells from the first column and row up to the last ones, which do not belong to them any more. */
  private tellCells(map: WorldHeightMap, x0: number, y0: number, x1: number, y1: number): void {
    const { m_tileNdxes, m_blendTileNdxes } = map
    if (!m_tileNdxes || x0 >= x1 || y0 >= y1) return
    const columns = map.getXExtent(), data = map.getDataPtr()!, orgX = map.getDrawOrgX(), orgY = map.getDrawOrgY()
    const across = x1 - x0 + 1, corners = Math.ceil((across * (y1 - y0 + 1)) / 4), cells = (x1 - x0) * (y1 - y0)
    const words = new Words(5 + corners + 4 * cells), more = new Words(), first = this.stretched.size
    words.words([CELLS, x0, y0, x1 - x0, y1 - y0])
    const at = words.room(corners)
    const bytes = new Uint8Array(words.u32.buffer, 4 * at)
    for (let y = y0; y <= y1; y++) bytes.set(data.subarray(y * columns + x0, y * columns + x0 + across), (y - y0) * across)
    let to = words.room(4 * cells)
    const { u32 } = words
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++, to += 4) {
        const at = y * columns + x, blendNdx = m_blendTileNdxes![at]!, isFlat = map.isFlatCell(at)
        let base = isFlat ? this.tiles.get(m_tileNdxes[at]!) : undefined
        if (base === undefined) {
          map.getUVData(x - orgX, y - orgY, U, V, false)
          base = this.picture(U, V, 3 * at, more)
          if (isFlat && base < STRETCHED_PICTURE) this.tiles.set(m_tileNdxes[at]!, base)
        }
        let blend: readonly [number, number, number] | undefined = isFlat ? (blendNdx === 0 ? [base, 0, 0] : this.blends.get(blendNdx)) : undefined
        if (!blend) {
          map.getAlphaUVData(x - orgX, y - orgY, UA, VA, alpha, flip, false)
          blend = [this.picture(UA, VA, 3 * at + 1, more), four(), flip.value ? 1 : 0]
          if (isFlat && blend[0] < STRETCHED_PICTURE) this.blends.set(blendNdx, blend)
        }
        u32[to] = base
        u32[to + 1] = blend[0]
        u32[to + 2] = blend[1]
        u32[to + 3] = blend[2]
      }
    }
    this.sendStretched(more, first)
    giveBack(more.u32.buffer)
    this.pass(words)
  }

  /** A square of the texture as it is, or four places in it that were drawn over a cliff. */
  private picture(u: Float32Array, v: Float32Array, whose: number, more: Words): number {
    const column = u[0]! * TEXTURE_WIDTH, row = v[2]! * this.height
    if (u[1] === u[2] && u[0] === u[3] && v[0] === v[1] && v[2] === v[3] && u[1]! * TEXTURE_WIDTH - column === SQUARE && Math.abs(v[0]! * this.height - row - SQUARE) < 0.01 && Number.isInteger(column)) {
      return column | (Math.round(row) << 16)
    }
    const places = [u[0]!, v[0]!, u[1]!, v[1]!, u[2]!, v[2]!, u[3]!, v[3]!]
    let number = this.stretched.get(whose)
    // Most lie as they did, and only the height beside them is another one.
    if (number !== undefined && places.every((place, i) => place === this.places[8 * number! + i])) return STRETCHED_PICTURE + number
    if (number === undefined) this.stretched.set(whose, (number = this.stretched.size))
    if (8 * number >= this.places.length) {
      const larger = new Float32Array(2 * this.places.length)
      larger.set(this.places)
      this.places = larger
    }
    this.places.set(places, 8 * number)
    more.words([number])
    more.numbers(places)
    return STRETCHED_PICTURE + number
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
    this.pass(words)
  }

  /** Of those in these cells what has changed, and then all of them. */
  private tellThirds(map: WorldHeightMap, isNear: (x: number, y: number) => boolean): void {
    const more = new Words(), first = this.stretched.size, columns = map.getXExtent(), { heights, thirds, thirdWords } = this
    let isOther = false
    for (let i = 0; i < thirds.length; i++) {
      const at = thirds[i]!, x = at % columns, y = (at - x) / columns
      if (!isNear(x, y)) continue
      isOther = true
      map.getExtraAlphaUVData(x, y, U, V, alpha, flip, cliff)
      const isSteeper = Math.abs(heights[at]! - heights[at + columns + 1]!) > Math.abs(heights[at + 1]! - heights[at + columns]!), to = 2 + 4 * i
      thirdWords[to] = x | (y << 16)
      thirdWords[to + 1] = this.picture(U, V, 3 * at + 2, more)
      thirdWords[to + 2] = four()
      thirdWords[to + 3] = flip.value || (cliff.value && isSteeper) ? 1 : 0
    }
    if (!isOther) return
    this.sendStretched(more, first)
    this.send(thirdWords)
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
  get isLoose(): boolean { return this.teller.isLoose }
  burn(location: Vector3, radius: number): void { this.teller.burn([{ location, radius, time: WW3D.Get_Sync_Time() }], true) }
  tell(terrain: BaseHeightMapRenderObjClass): void { this.teller.tell(terrain) }
  madeNow(): void { this.teller.madeNow(G.TheTerrainRenderObject!) }
  draw(part: GroundPart, thrown: number): void {
    if (part === GroundPart.CELLS) this.teller.tellMade(G.TheTerrainRenderObject!)
    DX8Wrapper.Apply_Render_State_Changes()
    const own = part === GroundPart.CELLS ? 2 : part === GroundPart.THIRDS ? 1 : 0
    ;(DX8Wrapper._Get_D3D_Device8() as unknown as RecordingDevice).drawGround(part, own, thrown, ShaderClass.Is_Backface_Culling_Inverted(), part === GroundPart.CELLS ? groundLights(W3DDisplay.m_3DScene!) : NO_LIGHTS)
  }
}
