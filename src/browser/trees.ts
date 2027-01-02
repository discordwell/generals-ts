// Trees, bushes and high grass as the engine has them, in the words that rust/draw/src/trees.rs takes. Which kinds there are and where they stand is told once, and then only what falls, is pushed aside or goes.

import {
  DX8Wrapper, G, GroundPart, MAX_GLOBAL_LIGHTS, Matrix3D, ShaderClass, type TTree, type TTreeType, TextureClass, TILE_PIXEL_EXTENT, type TreeRows, Vector3, type W3DTreeBuffer, W3DToppleState,
} from '../engine/all.ts'
import type { OwnAddress } from './cratemodels.ts'
import type { Recorder, RecordingDevice } from './d3d8record.ts'
import { TELL } from './d3d8tape.ts'
import type { TreeWish } from './ownmodels.ts'

const KINDS = 0, LIGHT = 1, ROWS = 2
/** Words of a Tree */
const ROW = 22
const NONE = 0xffff
/** So many in one block */
const MOST = 4096

const clamp = (value: number): number => (value > 1 ? 1 : value < 0 ? 0 : value)
const emissive = new Vector3(), way = new Vector3()
const lying = new Matrix3D(true), stands = new Matrix3D(true)

/** A kind of tree: its mesh, and which part of the common texture it has. */
function kindOf(trees: W3DTreeBuffer, type: TTreeType): Uint32Array {
  const model = type.m_mesh?.Peek_Model()
  if (!model) return new Uint32Array(6)
  const corners = model.Get_Vertex_Count(), triangles = model.Get_Polygon_Count()
  const words = new Uint32Array(6 + 9 * corners + 3 * triangles), numbers = new Float32Array(words.buffer)
  emissive.Set(0, 0, 0)
  type.m_mesh!.Get_Material_Info()?.Peek_Vertex_Material(0)?.Get_Emissive(emissive)
  words.set([corners, triangles])
  numbers.set([emissive.X, emissive.Y, emissive.Z, type.m_doShadow ? type.m_shadowSize : 0], 2)
  // As in W3DTreeBuffer.loadTreesInVertexAndIndexBuffers
  const size = type.m_tileWidth * TILE_PIXEL_EXTENT * (type.m_halfTile ? 0.5 : 1)
  const [u0, v0] = [type.m_textureOrigin.x, type.m_textureOrigin.y + (type.m_halfTile ? TILE_PIXEL_EXTENT / 2 : 0)]
  const places = model.Get_Vertex_Array(), normals = model.Get_Vertex_Normal_Array(), uvs = model.Get_UV_Array_By_Index(0)!, colours = model.Get_Color_Array(0, false)
  for (let i = 0, at = 6; i < corners; i++, at += 9) {
    for (let k = 0; k < 3; k++) {
      numbers[at + k] = places[3 * i + k]!
      numbers[at + 3 + k] = normals[3 * i + k]!
    }
    numbers[at + 6] = (clamp(uvs[2 * i]!) * size + u0) / trees.m_textureWidth
    numbers[at + 7] = (clamp(uvs[2 * i + 1]!) * size + v0) / trees.m_textureHeight
    const colour = colours ? colours[i]! : 0xffffffff
    words[at + 8] = ((colour >>> 16) & 255) | (colour & 0xff00) | ((colour & 255) << 16) | 0xff000000
  }
  words.set(model.Get_Polygon_Array().subarray(0, 3 * triangles), 6 + 9 * corners)
  return words
}

/**
 * How high the foot of a tree is, from which on it sways. A tree that lies there sinks into the ground, and its foot stays where it was: W3DTreeBuffer.updateVertexBuffer leaves it alone. `feet`: of each tree, by its number
 */
export function footOf(feet: number[], number: number, { m_toppleState, location }: Pick<TTree, 'm_toppleState' | 'location'>): number {
  if (m_toppleState !== W3DToppleState.TOPPLE_DOWN || feet[number] === undefined) feet[number] = location.Z
  return feet[number]!
}

function writeTree(trees: W3DTreeBuffer, tree: TTree, foot: number, words: Uint32Array, numbers: Float32Array, at: number): void {
  if (tree.treeType < 0 || !trees.m_treeTypes[tree.treeType]!.m_mesh) {
    words.fill(0, at, at + ROW)
    words[at + ROW - 1] = NONE << 16
    return
  }
  const type = trees.m_treeTypes[tree.treeType]!, { m_offset } = type, { m_maxOutwardMovement, m_darkening } = type.m_data
  const { scale, sin, cos, location, pushAside, m_toppleState, bounds } = tree
  // As in W3DTreeBuffer.loadPositions: the offset, the size and the turn, then the fall, or the push, which grows with the height
  const x = scale * m_offset.X, y = scale * m_offset.Y
  let { Row } = stands
  Row.set([scale * cos, -scale * sin, 0, x * cos - y * sin, scale * sin, scale * cos, 0, y * cos + x * sin, 0, 0, scale, m_offset.Z])
  if (m_toppleState !== W3DToppleState.TOPPLE_UPRIGHT) {
    Matrix3D.Multiply(tree.m_mtx, stands, lying)
    ;({ Row } = lying)
  } else {
    if (pushAside > 0) {
      Row[2] = pushAside * tree.pushAsideCos * m_maxOutwardMovement
      Row[6] = pushAside * tree.pushAsideSin * m_maxOutwardMovement
    }
    Row[3]! += location.X
    Row[7]! += location.Y
    Row[11]! += location.Z
  }
  numbers.set(Row, at)
  numbers[at + 12] = location.X
  numbers[at + 13] = location.Y
  numbers[at + 14] = foot
  numbers[at + 15] = 1 - m_darkening * pushAside
  numbers[at + 16] = bounds.Center.X
  numbers[at + 17] = bounds.Center.Y
  numbers[at + 18] = bounds.Center.Z
  numbers[at + 19] = bounds.Radius
  words[at + 20] = (Math.round(cos * 32767) & 0xffff) | (Math.round(sin * 32767) << 16)
  const hasSpot = m_toppleState !== W3DToppleState.TOPPLE_FALLING && m_toppleState !== W3DToppleState.TOPPLE_DOWN
  words[at + 21] = tree.swayType | (hasSpot ? 256 : 0) | (tree.treeType << 16)
}

/** What w3dtreebuffer.ts asks in place of drawing them itself. */
export class CrateTrees implements TreeRows {
  private readonly tape: Recorder
  /** The addresses of our own trees, by the names of the game's models: docs/own-models.md */
  private readonly ours: ReadonlyMap<string, OwnAddress>
  /** What the crate knows already */
  private texture: TextureClass | null = null
  private version = -1
  private kinds = 0
  /** Of each tree, by its number */
  private told: number[] = []
  private feet: number[] = []
  /** The wind has given them other ways to sway. */
  private breeze = -1
  private light = new Float32Array(0)

  constructor(tape: Recorder, ours: ReadonlyMap<string, OwnAddress> = new Map()) {
    this.tape = tape
    this.ours = ours
  }

  tell(trees: W3DTreeBuffer): void {
    const isNew = trees.m_version !== this.version || trees.m_treeTexture !== this.texture || trees.m_numTreeTypes !== this.kinds
    if (isNew) {
      this.version = trees.m_version
      this.texture = trees.m_treeTexture
      this.kinds = trees.m_numTreeTypes
      this.told.length = this.feet.length = 0
      this.tape.tellCrate(TELL.TREES, 0, Uint32Array.of(KINDS, this.kinds), ...trees.m_treeTypes.slice(0, this.kinds).map(type => kindOf(trees, type)))
      const own = trees.m_treeTypes.slice(0, this.kinds).map((type): TreeWish | null => this.ownOf(type))
      if (own.some(wish => wish !== null)) this.tape.tellCrate(TELL.OWN_TREES, 0, new TextEncoder().encode(JSON.stringify(own)))
    }
    this.tellLight()
    if (this.breeze !== trees.m_curSwayVersion) {
      this.breeze = trees.m_curSwayVersion
      this.told.length = 0
    }
    const { told } = this, count = trees.m_numTrees
    if (told.length < count) this.tellTrees(trees, told.length, count)
    if (trees.m_anythingChanged && !isNew) for (let i = 0; i < count; i++) if (told[i] !== trees.m_trees[i]!.treeType) this.tellTrees(trees, i, i + 1)
    for (const i of trees.m_movingTrees) this.tellTrees(trees, i, i + 1)
  }

  /** Where a tree of ours lies that takes the place of this kind, and how far the game moves its own: `m_offset` */
  private ownOf({ m_data, m_mesh, m_offset }: TTreeType): TreeWish | null {
    const own = m_mesh ? this.ours.get(m_data.m_modelName.toLowerCase()) : undefined
    return own?.isTree ? { address: own.address, pictures: own.pictures ?? {}, offset: [m_offset.X, m_offset.Y, m_offset.Z] } : null
  }

  private tellTrees(trees: W3DTreeBuffer, from: number, to: number): void {
    for (let first = from; first < to; first += MOST) {
      const count = Math.min(MOST, to - first), words = new Uint32Array(3 + ROW * count), numbers = new Float32Array(words.buffer)
      words.set([ROWS, first, count])
      for (let i = 0; i < count; i++) {
        const tree = trees.m_trees[first + i]!
        writeTree(trees, tree, footOf(this.feet, first + i, tree), words, numbers, 3 + ROW * i)
        this.told[first + i] = tree.treeType
      }
      this.tape.tellCrate(TELL.TREES, 0, words)
    }
  }

  private tellLight(): void {
    const data = G.TheWritableGlobalData!, lights = data.m_terrainObjectsLighting[data.m_timeOfDay]!, { ambient } = lights[0]!
    const light = new Float32Array(3 + 6 * MAX_GLOBAL_LIGHTS)
    light.set([ambient.red, ambient.green, ambient.blue])
    for (let i = 0; i < MAX_GLOBAL_LIGHTS; i++) {
      const { lightPos, diffuse } = lights[i]!
      way.Set(-lightPos.x, -lightPos.y, -lightPos.z)
      way.Normalize()
      light.set([way.X, way.Y, way.Z, diffuse.red, diffuse.green, diffuse.blue], 3 + 6 * i)
    }
    if (light.length === this.light.length && light.every((value, i) => value === this.light[i])) return
    this.light = light
    this.tape.tellCrate(TELL.TREES, 0, Uint32Array.of(LIGHT), light)
  }

  draw(sways: Float32Array): void { this.say(GroundPart.TREES, 1, sways) }
  drawSpots(): void { this.say(GroundPart.TREE_SPOTS, 0, new Float32Array(0)) }
  private say(part: GroundPart, thrown: number, numbers: Float32Array): void {
    ;(DX8Wrapper._Get_D3D_Device8() as unknown as RecordingDevice).drawGround(part, 1, thrown, ShaderClass.Is_Backface_Culling_Inverted(), numbers)
  }
}
