// A battle that is nobody's, for what it costs the graphics card: so many armies out of boxes and wheels on hills of our own, who flatten the ground in all corners at once, get new kinds of things by and by and drive, with a camera that
// flies over them. It goes through the same crate and the same way for the ground as a game, and needs no file of one.

import { type BaseHeightMapRenderObjClass, G, type GlobalData, W3DDisplay } from '../src/engine/all.ts'
import { MARK } from '../src/browser/cratelook.ts'
import { GroundTeller } from '../src/browser/ground.ts'
import { Drawing } from '../src/rust/drawing.ts'

export interface Size {
  armies: number
  /** Of the map, in cells */
  cells: number
  /** Things of each army */
  things: number
  width: number
  height: number
  /** src/rust/enhance.ts */
  enhance: number
  /** Kinds of things, 48 if it is not said */
  kinds?: number
  /** The camera looks at the first army and never at another. */
  isStill?: boolean
  /** One in three is a house, and one in three can be seen through. */
  hasHouses?: boolean
}
const KINDS = 48, CELL = 10, SKIN = 256

/** A hull with four round wheels, in the words of ModelParts::read (rust/draw/src/model.rs). Each kind has other measures. */
function thing(kind: number): Uint32Array<ArrayBuffer> {
  const words: number[] = [], word = (...all: number[]): void => void words.push(...all), bits = new Uint32Array(1), float = new Float32Array(bits.buffer)
  const numbers = (...all: number[]): void => { for (const value of all) { float[0] = value; words.push(bits[0]!) } }
  const long = 7 + kind % 7, wide = 3 + kind % 5
  const mesh = (places: number[][], normals: number[][], corners: number[]): void => {
    const count = places.length, triangles = corners.length / 3
    word(0, 4, 0, count, triangles, 1)
    for (const place of places) numbers(...place)
    for (const normal of normals) numbers(...normal)
    word(...corners)
    for (const [x, , z] of places) numbers(x! / 20, z! / 20)
    numbers(...new Array<number>(2 * count).fill(0))
    word(1)
    numbers(1, 1, 1, 1, 1, 1, 1, 0, 0, 0)
    word(1, 0, 0, 0, 0, 0)
    numbers(...new Array<number>(8).fill(0))
    word(...new Array<number>(count).fill(0), ...new Array<number>(count).fill(0xffffffff))
    word(1, 3 | 1 << 3 | 1 << 10 | 1 << 14 | 1 << 16 | 1 << 19, 1 + kind, 0, ...new Array<number>(triangles).fill(0))
  }
  word(1, 0xffffffff, 0, 0, 0, 0, 0, 0)
  numbers(0, 0, 0, 1, 0, 0, 0, 1)
  word(5)
  const box: [places: number[][], normals: number[][], corners: number[]] = [[], [], []]
  for (let axis = 0; axis < 3; axis++) for (const side of [-1, 1]) {
    const at = box[0].length, [b, c] = [(axis + 1) % 3, (axis + 2) % 3], half = [long, wide, 2]
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const place = [0, 0, 5], normal = [0, 0, 0]
      place[axis]! += side * half[axis]!
      place[b]! += u! * half[b]!
      place[c]! += v! * half[c]!
      normal[axis] = side
      box[0].push(place)
      box[1].push(normal)
    }
    box[2].push(...(side > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map(i => at + i))
  }
  mesh(...box)
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const places: number[][] = [], normals: number[][] = [], corners: number[] = [], round = 10
    for (let i = 0; i < round; i++) for (const side of [-1, 1]) {
      const angle = 2 * Math.PI * i / round
      places.push([x! * long * 0.7 + 2.5 * Math.cos(angle), y! * wide + side, 2.5 + 2.5 * Math.sin(angle)])
      normals.push([Math.cos(angle), 0, Math.sin(angle)])
    }
    for (let i = 0; i < 2 * round; i += 2) corners.push(i, i + 1, (i + 3) % (2 * round), i, (i + 3) % (2 * round), (i + 2) % (2 * round))
    mesh(places, normals, corners)
  }
  return Uint32Array.from(words)
}

/** Hills with cliffs, as far as a teller of the ground asks for them: where a cell is steep its picture lies stretched, as the engine has it. */
class Hills {
  readonly heights: Uint8Array
  private readonly side: number
  readonly m_terrainTexHeight = 2048
  readonly m_extraBlendTileNdxes = null
  readonly m_textureClasses = []
  readonly m_numTextureClasses = 0
  readonly m_tileNdxes: Int16Array
  readonly m_blendTileNdxes: Int16Array
  constructor(side: number) {
    this.side = side
    this.heights = new Uint8Array(side * side)
    // Soft ground, and each thirty cells a step of a cliff, so that four of a hundred cells are steep.
    for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) this.heights[y * side + x] = 60 + 5 * Math.sin(x / 9) * Math.cos(y / 11) + 12 * (Math.floor((x + 6 * Math.sin(y / 20)) / 30) % 8)
    this.m_tileNdxes = new Int16Array(side * side)
    this.m_blendTileNdxes = new Int16Array(side * side)
  }
  getDataPtr(): Uint8Array { return this.heights }
  getXExtent(): number { return this.side }
  getYExtent(): number { return this.side }
  getBorderSizeInline(): number { return 0 }
  getTerrainTexture(): null { return null }
  getDrawOrgX(): number { return 0 }
  getDrawOrgY(): number { return 0 }
  private steepness(at: number): number { return Math.abs(this.heights[at]! - this.heights[at + this.side + 1]!) }
  isFlatCell(at: number): boolean { return this.steepness(at) < 6 }
  getUVData(x: number, y: number, U: Float32Array, V: Float32Array): void {
    const at = y * this.side + x, one = 32 / 2048, more = this.isFlatCell(at) ? 0 : this.steepness(at) / 2048, u = (x % 4) * one, v = (y % 4) * one
    U.set([u, u + one, u + one, u])
    V.set([v + one + more, v + one + more, v, v])
  }
  getAlphaUVData(x: number, y: number, U: Float32Array, V: Float32Array): void { this.getUVData(x, y, U, V) }
  /** Somebody builds there. What was flat already goes up or down by `step`, so that the ground changes as long as the battle lasts. */
  flatten(x: number, y: number, size: number, step: number): void {
    const height = this.heights[y * this.side + x]! + step
    for (let row = y; row < y + size; row++) this.heights.fill(height, row * this.side + x, row * this.side + x + size)
  }
}

export class Battle {
  readonly drawing: Drawing
  private readonly size: Size
  private readonly hills: Hills
  private readonly teller: GroundTeller
  private readonly terrain: BaseHeightMapRenderObjClass
  private readonly units: Float32Array
  private known = 0
  private frame = 0

  /** The map is loaded. */
  constructor(gl: WebGL2RenderingContext, module: WebAssembly.Module, size: Size) {
    this.size = size
    this.drawing = new Drawing(gl, module)
    this.drawing.setShadows('volumes')
    this.drawing.setEnhance(size.enhance)
    this.hills = new Hills(size.cells + 1)
    this.teller = new GroundTeller(block => this.drawing.setGround(block))
    this.terrain = { getMap: () => this.hills, m_depthFade: { X: 1, Y: 1, Z: 1 }, m_useDepthFade: false } as unknown as BaseHeightMapRenderObjClass
    this.units = new Float32Array(2 * size.armies * size.things)
    this.tellGround()
  }
  private tellGround(): void {
    const before = [G.TheWritableGlobalData, W3DDisplay.m_3DScene, G.TheTerrainLogic] as const, white = { red: 0.8, green: 0.8, blue: 0.8 }
    G.TheTerrainLogic = { areCornersUnderwater: (_x: number, _y: number, width: number, height: number) => new Uint8Array(width * height) } as unknown as typeof G.TheTerrainLogic
    G.TheWritableGlobalData = { m_use3WayTerrainBlends: false, m_terrainAmbient: [white], m_terrainDiffuse: [white], m_terrainLightPos: [{ x: 0.5, y: 0.3, z: -0.8 }], m_numGlobalLights: 1, m_waterPositionZ: 0 } as unknown as GlobalData
    W3DDisplay.m_3DScene = null
    try {
      this.teller.tell(this.terrain)
    } finally {
      ;[G.TheWritableGlobalData, W3DDisplay.m_3DScene, G.TheTerrainLogic] = before
    }
  }
  private placeOf(army: number): [x: number, y: number] {
    const across = Math.ceil(Math.sqrt(this.size.armies)), each = this.size.cells / across
    return [(army % across + 0.5) * each, (Math.floor(army / across) + 0.5) * each]
  }

  /** A picture of the battle, and all that came since the last one. */
  step(): void {
    const { drawing, size, hills, frame } = this, { armies, things, width, height } = size
    if (this.known < (size.kinds ?? KINDS) && frame % 2 === 0) {
      const number = 1 + this.known, points = new Uint8Array(SKIN * SKIN * 4).fill(40 + number)
      drawing.addSkin(number, { width: SKIN, height: SKIN, levels: 1, layers: 1, internal: 0x8058, format: 0x1908, type: 0x1401, minFilter: 0x2601, magFilter: 0x2601, wrapU: 0x2901, wrapV: 0x2901, bytes: points })
      drawing.addModel(thing(this.known++))
    }
    // Everybody builds his first houses in the same picture, and then here and there.
    for (let army = 0; army < armies; army++) if (frame === 1 || (frame + army) % 20 === 0) {
      const [x, y] = this.placeOf(army)
      hills.flatten(Math.floor(x) + (frame % 7) * 8 - 24, Math.floor(y) + (Math.floor(frame / 7) % 5) * 8 - 16, 7, Math.floor(frame / 20) % 2 === 0 ? 2 : -2)
    }
    this.tellGround()
    drawing.takeFrame(this.rows(armies, things))
    const [x, y] = this.placeOf(size.isStill ? 0 : Math.floor(frame / 15) % armies), { gl } = drawing
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT)
    drawing.draw(viewAt(CELL * x, CELL * y, 500, width, height, 33 * frame))
    this.frame++
  }

  /** A frame of rust/draw/src/format.rs: everybody drives around his own base. */
  private rows(armies: number, things: number): Uint32Array {
    const words = new Uint32Array(8 + 20 * armies * things), floats = new Float32Array(words.buffer), half = new Int16Array(words.buffer), bytes = new Uint8Array(words.buffer)
    words.set([0x64726102, this.frame, armies * things, 0, 0, 33 * this.frame])
    for (let army = 0, at = 8, number = 0; army < armies; army++) {
      const [x, y] = this.placeOf(army)
      for (let i = 0; i < things; i++, at += 20, number++) {
        const angle = i * 2.4 + this.frame / 60, far = 30 + 12 * Math.sqrt(i) * 2
        floats.set([CELL * x + far * Math.cos(angle), CELL * y + far * Math.sin(angle), 60], at)
        half.set([0, 0, Math.round(32767 * Math.sin(angle / 2)), Math.round(32767 * Math.cos(angle / 2)), (number * 7) % this.known], 2 * at + 8)
        const isHouse = this.size.hasHouses && number % 3 === 0
        half[2 * at + 19] = this.size.hasHouses && number % 3 === 1 ? 0x4000 : -1
        bytes.set([army % 63 + 1, 0, 0, MARK.CASTS | (!this.size.hasHouses ? 0 : isHouse ? MARK.HIDES : MARK.SHINES_THROUGH)], 4 * at + 44)
        words.set([number + 1, number], at + 12)
        floats.set([1, 60], at + 15)
        floats[at + 17] = 0.3
      }
    }
    return words
  }

  /** The player has chosen other graphics, and when they are the original's has kept them for a while (src/browser/crateplay.ts). */
  choose(enhance: number): void {
    this.drawing.setEnhance(enhance)
    if (enhance === 0) this.drawing.giveBack()
  }

  /** Nobody draws it any more. */
  end(): void { this.drawing.destroy() }
}

/** `View` of scene.rs: from the south down to this place */
function viewAt(x: number, y: number, far: number, width: number, height: number, time: number): Float32Array {
  const pitch = 0.66, near = 10, farthest = 12000, wide = 1 / Math.tan(25 * Math.PI / 180), eye = [x, y - far * Math.cos(pitch), 55 + far * Math.sin(pitch)]
  const row = (axis: number[], k: number): number[] => [...axis.map(value => value * k), -k * axis.reduce((sum, value, i) => sum + value * eye[i]!, 0)]
  const right = [1, 0, 0], up = [0, Math.sin(pitch), Math.cos(pitch)], depth = row([0, -Math.cos(pitch), Math.sin(pitch)], -1), words = new Float32Array(36)
  words.set([...row(right, wide), ...row(up, wide * width / height), ...depth.map((value, i) => value * farthest / (farthest - near) - (i === 3 ? farthest * near / (farthest - near) : 0)), ...depth, ...eye, 1, ...right, time, ...up, 0, 0, 0, 0, 1])
  new Int32Array(words.buffer).set([0, 0, width, height], 32)
  return words
}
