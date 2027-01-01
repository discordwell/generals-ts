// What vehicles press into the ground with "Graphics: Upscaled" (trail.ts): with which treads, and on what. All of it follows from where a vehicle stands and which way it looks, so it is the same whichever engine has the logic.

import {
  AABoxClass, G, MAP_XY_FACTOR, Matrix3D, PathfindLayerEnum, type RenderObjClass, type TrackRows, Vector3, type W3DModelDraw, type W3DRoadBuffer, WW3D,
} from '../engine/all.ts'
import type { OwnTread } from '../formats/ownmodel.ts'
import type { OwnAddress } from './cratemodels.ts'
import type { Recorder } from './d3d8record.ts'
import { TELL } from './d3d8tape.ts'
import { WetGround } from './ground.ts'
import { Lies, Trail, Trails, type Tread, WORDS } from './trail.ts'

/** By its picture in the game */
const BY_PICTURE: [RegExp, Tread['pattern']][] = [[/tire.*3/i, 'bike'], [/tire.*2/i, 'large tyre'], [/tire/i, 'tyre'], [/./, 'bars']]

const box = new AABoxClass(), middle = new Vector3(), extent = new Vector3(), inverse = new Matrix3D(), there = new Matrix3D()

/** By the treads or wheels of the model itself, or as far apart as the original has them. What a model of our own says of its treads counts more: it may have several, as a half-track has. */
function treadsOf(model: RenderObjClass | null, picture: string, own: readonly OwnTread[]): Tread[] {
  const pattern = BY_PICTURE.find(([words]) => words.test(picture))![1], found = { tread: [] as [side: number, wide: number, from: number, to: number][], wheel: [] as [number, number, number, number][] }
  if (model) model.Get_Transform().Get_Orthogonal_Inverse(inverse)
  for (let i = 0; model && i < model.Get_Num_Sub_Objects(); i++) {
    const part = model.Get_Sub_Object(i)!, name = /\.(tread|tire|wheel)/i.exec(part.Get_Name())?.[1]!.toLowerCase()
    if (!name) continue
    part.Get_Obj_Space_Bounding_Box(box)
    Matrix3D.Multiply(inverse, model.Get_Bone_Transform_int(model.Get_Sub_Object_Bone_Index(part)), there)
    there.Transform_Center_Extent_AABox(box.Center, box.Extent, middle, extent)
    found[name === 'tread' ? 'tread' : 'wheel'].push([middle.Y, extent.Y, middle.X - extent.X, middle.X + extent.X])
  }
  const parts = found.tread.length ? found.tread : found.wheel, sides = parts.map(([side]) => Math.abs(side)), half = (values: number[]): number => values.sort((a, b) => a - b)[values.length >> 1]!
  const aside = sides.length ? half(sides) : 0.7 * MAP_XY_FACTOR - 2, wide = parts.length ? half(parts.map(part => part[1])) : pattern === 'bars' ? 1.8 : 1.2
  const long = parts.length ? (Math.max(...parts.map(part => part[3])) - Math.min(...parts.map(part => part[2]))) / 2 : 10
  if (own.length > 0) return own.map(({ width, apart, link, pattern }) => ({ aside: apart / 2, wide: width / 2, long: Math.min(30, 0.9 * long), pitch: link, pattern }))
  // Both wheels of a bike run in one line.
  return [{ aside: aside < 0.6 * wide ? 0 : aside, wide: Math.min(4, Math.max(0.5, wide)), long: Math.min(30, 0.9 * long), pitch: pattern === 'bars' ? 1.5 : pattern === 'large tyre' ? 2.6 : 1.3, pattern }]
}

/** Which squares of the map have a road on them */
class Roads {
  private static readonly SQUARE = 5
  private readonly left: number
  private readonly below: number
  private readonly columns: number
  private readonly kinds: Uint8Array
  constructor(roads: W3DRoadBuffer) {
    const { SQUARE } = Roads, map = G.TheTerrainRenderObject!.getMap()!, border = map.getBorderSizeInline() * MAP_XY_FACTOR
    this.left = this.below = -border
    this.columns = Math.ceil((map.getXExtent() * MAP_XY_FACTOR) / SQUARE)
    this.kinds = new Uint8Array(this.columns * Math.ceil((map.getYExtent() * MAP_XY_FACTOR) / SQUARE))
    for (const { m_vb, m_ib, m_numVertex, m_uniqueID } of roads.m_roads?.slice(0, roads.m_numRoads) ?? []) {
      if (!m_vb || !m_ib) continue
      const path = roads.m_roadTypes.find(road => road.getUniqueID() === m_uniqueID)?.getPath() ?? '', kind = /dirt|mud|sand|snow|gravel|path|trail/i.test(path) ? Lies.DIRT_ROAD : Lies.ROAD, step = m_vb.f32.length / m_numVertex
      for (let i = 0; i < m_ib.length; i += 3) this.fill([0, 1, 2].map(k => [m_vb.f32[m_ib[i + k]! * step]!, m_vb.f32[m_ib[i + k]! * step + 1]!] as const), kind)
    }
  }
  /** All squares whose middle lies in this triangle */
  private fill(corners: (readonly [number, number])[], kind: number): void {
    const { SQUARE } = Roads, [[ax, ay], [bx, by], [cx, cy]] = corners as [readonly [number, number], readonly [number, number], readonly [number, number]]
    const first = (k: 0 | 1, from: number): number => Math.max(0, Math.ceil((Math.min(...corners.map(corner => corner[k])) - from) / SQUARE - 0.5))
    const last = (k: 0 | 1, from: number): number => Math.floor((Math.max(...corners.map(corner => corner[k])) - from) / SQUARE - 0.5)
    for (let row = first(1, this.below); row <= last(1, this.below); row++) for (let column = first(0, this.left); column <= Math.min(this.columns - 1, last(0, this.left)); column++) {
      const x = this.left + (column + 0.5) * SQUARE, y = this.below + (row + 0.5) * SQUARE
      const sides = [(bx - ax) * (y - ay) - (by - ay) * (x - ax), (cx - bx) * (y - by) - (cy - by) * (x - bx), (ax - cx) * (y - cy) - (ay - cy) * (x - cx)]
      if (sides.every(side => side >= -0.01) || sides.every(side => side <= 0.01)) this.kinds[row * this.columns + column] = kind
    }
  }
  at(x: number, y: number): number {
    const column = Math.floor((x - this.left) / Roads.SQUARE), row = Math.floor((y - this.below) / Roads.SQUARE)
    return column >= 0 && column < this.columns ? this.kinds[row * this.columns + column] ?? Lies.GROUND : Lies.GROUND
  }
}

export class CrateTracks implements TrackRows {
  private readonly tape: Recorder
  /** By the names of the game's models: docs/own-models.md */
  private readonly ours: ReadonlyMap<string, OwnAddress>
  private readonly trails = new Trails()
  private readonly byModule = new WeakMap<W3DModelDraw, Trail[]>()
  private readonly treads = new Map<string, Tread[]>()
  /** What lies where on this map */
  private lies: { roads: Roads; water: WetGround } | null = null

  constructor(tape: Recorder, ours: ReadonlyMap<string, OwnAddress> = new Map()) {
    this.tape = tape
    this.ours = ours
  }

  lift(whose: W3DModelDraw): void { for (const trail of this.byModule.get(whose) ?? []) this.trails.lift(trail) }

  leave(whose: W3DModelDraw, picture: string): void {
    const draw = whose.getDrawable()!, { x, y, z } = draw.getPosition(), angle = draw.getOrientation()
    let own = this.byModule.get(whose)
    if (!own) this.byModule.set(whose, (own = this.treadsOf(whose, picture).map(tread => new Trail(tread))))
    const [first] = own as [Trail]
    if (!first.hasMoved(x, y, angle)) return
    let lies: number = Lies.GROUND
    if (first.isThere) { // Else it only stands there, perhaps on a map that has not its roads yet.
      if (!this.lies) {
        const ground = G.TheTerrainRenderObject!
        this.lies = { roads: new Roads(ground.m_roadBuffer!), water: new WetGround(ground.getMap()!) }
        this.tape.tellCrate(TELL.GROUND, 0, this.lies.water.words) // What flies up there is spray and no dust.
      }
      const isOnBridge = (draw.getObject()?.getLayer() ?? PathfindLayerEnum.LAYER_GROUND) !== PathfindLayerEnum.LAYER_GROUND
      if (!isOnBridge && this.lies.water.at(x, y)) return this.lift(whose)
      lies = isOnBridge ? Lies.BRIDGE : this.lies.roads.at(x, y)
    }
    for (const trail of own) this.trails.go(trail, x, y, z, angle, lies, WW3D.Get_Sync_Time())
  }

  private treadsOf(whose: W3DModelDraw, picture: string): Tread[] {
    const model = whose.m_renderObject, name = `${model?.Get_Name()} ${whose.getDrawable()!.getScale()} ${picture}`
    let treads = this.treads.get(name)
    if (!treads) this.treads.set(name, (treads = treadsOf(model, picture, this.ours.get(model?.Get_Name().toLowerCase() ?? '')?.treads ?? [])))
    return treads
  }

  turn(isBegin: boolean): void {
    if (isBegin) {
      const words = this.trails.take()
      if (words.length > 0) this.tape.tellCrate(TELL.TRACKS, words.length / WORDS, words)
    }
    this.tape.tracks(isBegin, WW3D.Get_Sync_Time())
  }
}
