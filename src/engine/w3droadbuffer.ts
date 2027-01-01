/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

// Translated to TypeScript and changed: W3DRoadBuffer.cpp and W3DRoadBuffer.h.
//
// Only draws: a run without a screen has no W3DRoadBuffer. LOAD_TEST_ASSETS is defined, as in Electronic Arts' code: a road that the rules do not know takes its name for its texture.
// The reference makes room for as many types of roads as there are, and not only for MaxRoadTypes and four more.

import {
  Crate, D3DPOINTER, DX8IndexBufferClass, DX8VertexBufferClass, DX8Wrapper, DX8_FVF_XYZDUV1, FLAG_ROAD_CORNER_ANGLED, FLAG_ROAD_CORNER_TIGHT, FLAG_ROAD_JOIN, FLAG_ROAD_POINT1,
  FLAG_ROAD_POINT2, G, IRegion2D, IndexBufferClass_WriteLockClass, LineSegClass, MAP_HEIGHT_SCALE, MAP_XY_FACTOR, MIP_LEVELS_3, MapObject, PI, REAL_TO_INT, Region2D, SphereClass,
  TextureClass, TextureFilterClass_FILTER_TYPE_BEST, TextureFilterClass_TEXTURE_ADDRESS_REPEAT, Vector2, Vector3, VertexBufferClass_WriteLockClass, W3DShaderManager,
  W3DShaderManager_ShaderTypes, WW3DAssetManager, WWMath, WorldHeightMap, ref, type CameraClass, type LightClass,
} from './all.ts'

const fround = Math.fround
/** Words of 4 bytes in a vertex: x y z diffuse u v */
const VERTEX = 6
/** An Int out of a float or a double. */
const toInt = REAL_TO_INT

// corners of a piece of road
const bottomLeft = 0
const bottomRight = 1
const topLeft = 2
const topRight = 3

const DEFAULT_ROAD_SCALE = 8
const MIN_ROAD_SEGMENT = 0.25
const MAX_SEG_VERTEX = 500
const MAX_SEG_INDEX = 2000
const TEE_WIDTH_ADJUSTMENT = fround(1.03)

/** The radius of the center of the road is 1.5 - outer radius 2.0, inner radius 1.0. */
const CORNER_RADIUS = 1.5
/** The radius of the center of the road is 0.5 - outer radius 1.0, inner radius 0.0. */
const TIGHT_CORNER_RADIUS = 0.5

/** TCorner */
const SEGMENT = 0
const CURVE = 1
const TEE = 2
const FOUR_WAY = 3
const THREE_WAY_Y = 4
const THREE_WAY_H = 5
const THREE_WAY_H_FLIP = 6
const ALPHA_JOIN = 7
const NUM_JOINS = 8

/** Vector3::Cross_Product_Z of two vectors whose Z is 0 */
const crossZ = (v1: Vector2, v2: Vector2): number => fround(fround(v1.X * v2.Y) - fround(v1.Y * v2.X))

/**
 * Calculate the sign of the cross product.  If the tails of the vectors are both placed
 * at 0,0, then the cross product can be interpreted as -1 means v2 is to the right of v1,
 * 1 means v2 is to the left of v1, and 0 means v2 is parallel to v1.
 */
function xpSign(v1: Vector2, v2: Vector2): number {
  const xpdct = crossZ(v1, v2)
  if (xpdct < 0) return -1
  if (xpdct > 0) return 1
  return 0
}

const flat = (v: Vector2): Vector3 => new Vector3(v.X, v.Y, 0)
/** Perpendicular to v, to its left. */
const leftOf = (v: Vector2): Vector2 => new Vector2(-v.Y, v.X)

/** Of LineSegClass::Find_Intersection, not used. */
const nu = ref(0)

/** One end of a road. */
export class TRoadPt {
  readonly loc = new Vector2()
  readonly top = new Vector2()
  readonly bottom = new Vector2()
  count = 0
  last = false
  multi = false
  isAngled = false
  isJoin = false

  set(that: TRoadPt): this {
    this.loc.set(that.loc)
    this.top.set(that.top)
    this.bottom.set(that.bottom)
    this.count = that.count
    this.last = that.last
    this.multi = that.multi
    this.isAngled = that.isAngled
    this.isJoin = that.isJoin
    return this
  }
}

export class TRoadSegInfo {
  readonly loc = new Vector2()
  readonly roadNormal = new Vector2()
  readonly roadVector = new Vector2()
  readonly corners: readonly Vector2[] = [new Vector2(), new Vector2(), new Vector2(), new Vector2()]
  uOffset = 0
  vOffset = 0
  scale = 0

  set(that: TRoadSegInfo): this {
    this.loc.set(that.loc)
    this.roadNormal.set(that.roadNormal)
    this.roadVector.set(that.roadVector)
    this.corners.forEach((corner, i) => corner.set(that.corners[i]!))
    this.uOffset = that.uOffset
    this.vOffset = that.vOffset
    this.scale = that.scale
    return this
  }
}

/** The individual data for a road segment. */
export class RoadSegment {
  /** Drawing location pt1 to pt2. */
  m_pt1 = new TRoadPt()
  m_pt2 = new TRoadPt()
  /** Radius if it is a curve. */
  m_curveRadius = 0
  /** Segment, or curve, or intersection. */
  m_type = SEGMENT
  m_scale = 1
  /** Width of the road in the texture. */
  m_widthInTexture = 1
  /** Road type. */
  m_uniqueID = 0
  m_visible = false
  m_numVertex = 0
  /** VertexFormatXYZDUV1 */
  m_vb: D3DPOINTER | null = null
  m_numIndex = 0
  m_ib: Uint16Array | null = null
  readonly m_info = new TRoadSegInfo()
  readonly m_bounds = new SphereClass(new Vector3(0, 0, 0), 1)

  /** The copy shares the vertices and indices, as in the C++. */
  set(that: RoadSegment): this {
    this.m_pt1.set(that.m_pt1)
    this.m_pt2.set(that.m_pt2)
    this.m_curveRadius = that.m_curveRadius
    this.m_type = that.m_type
    this.m_scale = that.m_scale
    this.m_widthInTexture = that.m_widthInTexture
    this.m_uniqueID = that.m_uniqueID
    this.m_visible = that.m_visible
    this.m_numVertex = that.m_numVertex
    this.m_vb = that.m_vb
    this.m_numIndex = that.m_numIndex
    this.m_ib = that.m_ib
    this.m_info.set(that.m_info)
    this.m_bounds.set(that.m_bounds)
    return this
  }

  SetRoadSegInfo(pInfo: TRoadSegInfo): void { this.m_info.set(pInfo) }
  GetNumVertex(): number { return this.m_numVertex }
  GetNumIndex(): number { return this.m_numIndex }

  /** Allocates & sets the vertex entries. */
  SetVertexBuffer(vb: D3DPOINTER | null, numVertex: number): void {
    if (this.m_vb) {
      this.m_vb = null
      this.m_numVertex = 0
    }
    if (numVertex < 1 || numVertex > MAX_SEG_VERTEX) return
    this.m_vb = new D3DPOINTER().alloc(numVertex * VERTEX * 4)
    this.m_numVertex = numVertex
    this.m_vb.u32.set(vb!.u32.subarray(0, numVertex * VERTEX))
    const f = this.m_vb.f32
    const verts = Array.from({ length: numVertex }, (_, i) => new Vector3(f[i * VERTEX]!, f[i * VERTEX + 1]!, f[i * VERTEX + 2]!))
    this.m_bounds.set(SphereClass.of_Vector3_int(verts, numVertex))
  }

  /** Allocates & sets the index entries. */
  SetIndexBuffer(ib: Uint16Array | null, numIndex: number): void {
    if (this.m_ib) {
      this.m_ib = null
      this.m_numIndex = 0
    }
    if (numIndex < 1 || numIndex > MAX_SEG_INDEX) return
    this.m_ib = ib!.slice(0, numIndex)
    this.m_numIndex = numIndex
  }

  /** Copies vertex entries into destination_vb, from its vertex `at` on. */
  GetVertices(destination_vb: D3DPOINTER, at: number, numToCopy: number): number {
    if (this.m_vb === null || numToCopy < 1) return 0
    if (numToCopy > this.m_numVertex) return 0
    destination_vb.u32.set(this.m_vb.u32.subarray(0, numToCopy * VERTEX), (destination_vb.offset >> 2) + at * VERTEX)
    return numToCopy
  }

  /** Copies index entries into destination_ib, from its index `at` on. */
  GetIndices(destination_ib: D3DPOINTER, at: number, numToCopy: number, offset: number): number {
    if (this.m_ib === null || numToCopy < 1) return 0
    if (numToCopy > this.m_numIndex) return 0
    const to = (destination_ib.offset >> 1) + at
    for (let i = 0; i < numToCopy; i++) {
      destination_ib.u16[to + i] = this.m_ib[i]! + offset
    }
    return numToCopy
  }

  /** Updates the diffuse lighting in the vertex buffer. True if it has changed. */
  updateSegLighting(): boolean {
    let isOther = false
    const borderSizeInLine = G.TheTerrainRenderObject!.getMap()!.getBorderSizeInline()
    for (let i = 0; i < this.m_numVertex; i++) {
      const at = i * VERTEX
      let x = toInt(fround(this.m_vb!.f32[at]! / MAP_XY_FACTOR) + 0.5)
      let y = toInt(fround(this.m_vb!.f32[at + 1]! / MAP_XY_FACTOR) + 0.5)
      x += borderSizeInLine
      y += borderSizeInLine
      const diffuse = ((255 << 24) | G.TheTerrainRenderObject!.getStaticDiffuse(x, y)) >>> 0
      if (this.m_vb!.u32[at + 3] !== diffuse) isOther = true
      this.m_vb!.u32[at + 3] = diffuse
    }
    return isOther
  }
}

export class RoadType {
  /** Roads texture */
  m_roadTexture: TextureClass | null = null
  /** Road vertex buffer. */
  m_vertexRoad: DX8VertexBufferClass | null = null
  /** indices defining a triangles for the road drawing. */
  m_indexRoad: DX8IndexBufferClass | null = null
  /** Number of vertices used in m_vertexRoad. */
  m_numRoadVertices = 0
  /** Number of indices used in b_indexRoad; */
  m_numRoadIndices = 0
  /** ID of the road type in INI. */
  m_uniqueID = -1
  m_isAutoLoaded = false
  /** Order in the drawing.  0 drawn first, then 1 and so on. */
  m_stackingOrder = 0
  m_texturePath = ''

  getStacking(): number { return this.m_stackingOrder }
  setStacking(order: number): void { this.m_stackingOrder = order }
  getUniqueID(): number { return this.m_uniqueID }
  getVB(): DX8VertexBufferClass | null { return this.m_vertexRoad }
  getIB(): DX8IndexBufferClass | null { return this.m_indexRoad }
  getNumVertices(): number { return this.m_numRoadVertices }
  setNumIndices(num: number): void { this.m_numRoadIndices = num }
  setNumVertices(num: number): void { this.m_numRoadVertices = num }
  getNumIndices(): number { return this.m_numRoadIndices }
  isAutoLoaded(): boolean { return this.m_isAutoLoaded }
  getPath(): string { return this.m_texturePath }

  /** Sets the W3D texture. */
  applyTexture({ ib, vb }: { ib: DX8IndexBufferClass | null; vb: DX8VertexBufferClass | null } = { ib: this.m_indexRoad, vb: this.m_vertexRoad }): void {
    W3DShaderManager.setTexture(0, this.m_roadTexture)
    DX8Wrapper.Set_Index_Buffer(ib, 0)
    DX8Wrapper.Set_Vertex_Buffer(vb)
  }

  loadTexture(path: string, ID: number): void {
    /// @todo - delay loading textures and only load textures referenced by map.
    this.m_roadTexture = WW3DAssetManager.Get_Instance()!.Get_Texture(path, MIP_LEVELS_3)!
    this.setFilter()

    this.m_vertexRoad = new DX8VertexBufferClass(DX8_FVF_XYZDUV1, G.TheWritableGlobalData!.m_maxRoadVertex + 4)
    this.m_indexRoad = new DX8IndexBufferClass(G.TheWritableGlobalData!.m_maxRoadIndex + 4)
    this.m_numRoadVertices = 0
    this.m_numRoadIndices = 0

    this.m_texturePath = path
    this.m_uniqueID = ID
  }

  loadTestTexture(): void {
    if (this.m_isAutoLoaded && this.m_uniqueID > 0 && this.m_texturePath !== '') {
      /// @todo - delay loading textures and only load textures referenced by map.
      this.m_roadTexture = new TextureClass(this.m_texturePath, this.m_texturePath, MIP_LEVELS_3)
      this.setFilter()
    }
  }

  private setFilter(): void {
    const filter = this.m_roadTexture!.Get_Filter()
    filter.Set_Mip_Mapping(TextureFilterClass_FILTER_TYPE_BEST)
    filter.Set_U_Addr_Mode(TextureFilterClass_TEXTURE_ADDRESS_REPEAT)
    filter.Set_V_Addr_Mode(TextureFilterClass_TEXTURE_ADDRESS_REPEAT)
  }

  /** Frees index & vertex data. */
  destroy(): void {
    this.m_roadTexture?.Release_Ref()
    this.m_roadTexture = null
    this.m_vertexRoad?.Release_Ref()
    this.m_vertexRoad = null
    this.m_indexRoad?.Release_Ref()
    this.m_indexRoad = null
  }
}

/** The direction of a piece of road and what is perpendicular to it, both of length 1. */
function roadAxes(loc1: Vector2, loc2: Vector2): { roadVector: Vector2; roadNormal: Vector2 } {
  const roadVector = loc2.minus(loc1)
  const roadNormal = leftOf(roadVector)
  if (Math.abs(roadVector.X) < MIN_ROAD_SEGMENT && Math.abs(roadVector.Y) < MIN_ROAD_SEGMENT) {
    roadVector.Set(1, 0)
    roadNormal.Set(0, 1)
  } else {
    roadVector.Normalize()
    roadNormal.Normalize()
  }
  return { roadVector, roadNormal }
}

/** A row of vertices across the road. */
interface TColumn {
  /** Only its first and last vertex are used, in vtx[0] and vtx[1]. */
  collapsed: boolean
  deleted: boolean
  vtx: Vector3[]
  lightGradient: boolean
  vertexIndex: Int32Array
  uIndex: number
}

/** Where the vertices and triangles of a piece of road go. */
interface RoadMesh {
  vb: D3DPOINTER
  ib: D3DPOINTER
  numVertices: number
  numIndices: number
  maxVertices: number
  maxIndices: number
}

/** The arrays on the stack of loadFloat4PtSection. The C++ writes behind the end of its vertices when they are more than MAX_SEG_VERTEX. Then nothing is drawn. */
const segment: RoadMesh = {
  vb: new D3DPOINTER().alloc((MAX_SEG_INDEX + 1) * VERTEX * 4), ib: new D3DPOINTER().alloc((MAX_SEG_INDEX + 6) * 2), numVertices: 0, numIndices: 0, maxVertices: MAX_SEG_INDEX, maxIndices: MAX_SEG_INDEX,
}

/**
 * Loads a section of road using a mesh that floats a little above the terrain: the common part of loadFloat4PtSection and loadLit4PtSection.
 * `lights` is null in the first of them. In the second only the parts near a light are drawn, and `diffuseOf` gives the colour of a vertex.
 */
function loadColumns(
  info: TRoadSegInfo, vScale: number, uCount: number, vCount: number, mesh: RoadMesh, lights: readonly LightClass[] | null, diffuseOf: (vtx: Vector3) => number,
): void {
  const FLOAT_AMOUNT = MAP_HEIGHT_SCALE / 8
  const MAX_ERROR = fround(MAP_HEIGHT_SCALE * fround(1.1))
  const { loc, corners, uOffset, vOffset, scale: uScale } = info
  const roadNormal = info.roadNormal.clone()
  const roadVector = info.roadVector.clone()
  roadNormal.Normalize()
  roadVector.Normalize()

  const maxRows = 100
  if (vCount > maxRows) vCount = maxRows
  let prevColumn: TColumn = { collapsed: false, deleted: true, vtx: [], lightGradient: false, vertexIndex: new Int32Array(0), uIndex: 0 }
  let curColumn = prevColumn
  let nextColumn = prevColumn
  /** The columns that were left out since prevColumn */
  const leftOut: TColumn[] = []

  const origin = corners[bottomLeft]!
  const uVector1 = corners[bottomRight]!.minus(corners[bottomLeft]!)
  const uVector2 = corners[topRight]!.minus(corners[topLeft]!)
  const vVector1 = corners[topLeft]!.minus(corners[bottomLeft]!)
  const vVector2 = corners[topRight]!.minus(corners[bottomRight]!)
  uVector2.plusEquals(vVector1.minus(vVector2))
  for (let i = 0; i <= uCount; i++) {
    const iFactor = fround(fround(i) / fround(uCount - 1)) // corners that lie very far away give more pieces than a float can count
    const iBarFactor = fround(1 - iFactor)
    if (i < uCount) {
      nextColumn = { collapsed: false, deleted: false, vtx: [], lightGradient: false, vertexIndex: new Int32Array(vCount).fill(-1), uIndex: fround(i) }

      let maxHeight = WorldHeightMap.getMinHeightValue() * MAP_HEIGHT_SCALE
      for (let j = 0; j < vCount; j++) {
        const jFactor = fround(j / (vCount - 1))
        const jBarFactor = fround(1 - jFactor)
        const at = origin.plus(uVector1.times(jBarFactor).times(iFactor)).plus(uVector2.times(jFactor).times(iFactor))
          .plus(vVector1.times(iBarFactor).times(jFactor)).plus(vVector2.times(iFactor).times(jFactor))
        const z = G.TheTerrainRenderObject!.getMaxCellHeight(at.X, at.Y)
        if (z > maxHeight) maxHeight = z
        const vtx = new Vector3(at.X, at.Y, z)
        nextColumn.vtx.push(vtx)
        for (const light of lights ?? []) {
          const offset = vtx.minus(light.Get_Position())
          // for culling, expand one cell radius.
          const range = fround(light.Get_Attenuation_Range() + MAP_XY_FACTOR)
          if (offset.Length2() < fround(range * range)) {
            nextColumn.lightGradient = true
          }
        }
      }

      if (!nextColumn.lightGradient) {
        nextColumn.collapsed = true
        nextColumn.vtx[1] = nextColumn.vtx[vCount - 1]!.clone()
        nextColumn.vtx[0]!.Z = maxHeight
        nextColumn.vtx[1].Z = maxHeight
      } else {
        for (const vtx of nextColumn.vtx) vtx.Z = maxHeight
      }
      if (i < 2) {
        curColumn = nextColumn
      } else {
        if (prevColumn.collapsed && curColumn.collapsed && nextColumn.collapsed) {
          // The column between two others is left out where the straight line between them is near enough above it.
          const near = (side: number): boolean => {
            const before = fround(curColumn.uIndex - prevColumn.uIndex)
            const behind = fround(nextColumn.uIndex - curColumn.uIndex)
            let theZ = fround(fround(prevColumn.vtx[side]!.Z * before) + fround(nextColumn.vtx[side]!.Z * behind))
            theZ = fround(theZ / fround(nextColumn.uIndex - prevColumn.uIndex))
            return theZ >= curColumn.vtx[side]!.Z && theZ < fround(curColumn.vtx[side]!.Z + MAX_ERROR)
          }
          // A repair of ours, of the picture alone. The C++ weighs the two the wrong way round, and never looks again at columns that it has left out before. So on ground that falls gently the road went down between two far columns
          // through the ground, and had a hole there. What the C++ keeps is kept.
          const isAbove = ({ uIndex, vtx }: TColumn): boolean => [0, 1].every(side => {
            const from = prevColumn.vtx[side]!.Z, part = (uIndex - prevColumn.uIndex) / (nextColumn.uIndex - prevColumn.uIndex)
            return from + (nextColumn.vtx[side]!.Z - from) * part >= vtx[side]!.Z - FLOAT_AMOUNT / 2
          })
          if (near(0) && near(1) && isAbove(curColumn) && leftOut.every(isAbove)) {
            curColumn.deleted = true
            leftOut.push(curColumn)
          } else leftOut.length = 0
        }
      }
    }
    if (!curColumn.deleted && i !== 1) {
      // Write out the vertices.
      const { f32: f, u32: u, offset } = mesh.vb
      for (let j = 0; j < vCount; j++) {
        if (mesh.numVertices >= mesh.maxVertices) {
          break
        }
        const vtx = curColumn.vtx[j]!
        const curVector = new Vector2(fround(vtx.X - loc.X), fround(vtx.Y - loc.Y))
        const V = Vector2.Dot_Product(roadNormal, curVector)
        const U = Vector2.Dot_Product(roadVector, curVector)
        const vb = (offset >> 2) + mesh.numVertices * VERTEX
        f[vb] = vtx.X
        f[vb + 1] = vtx.Y
        f[vb + 2] = vtx.Z + FLOAT_AMOUNT
        u[vb + 3] = diffuseOf(vtx)
        f[vb + 4] = uOffset + fround(U / fround(uScale * 4))
        f[vb + 5] = vOffset - fround(V / fround(vScale * 4)) // Road is 1/16 texture height.
        curColumn.vertexIndex[j] = mesh.numVertices
        mesh.numVertices++
        if (j === 1 && curColumn.collapsed) {
          break
        }
      }
      if (mesh.numVertices >= MAX_SEG_INDEX) {
        break
      }
      if (i > 1 && (!lights || !prevColumn.collapsed || !curColumn.collapsed)) {
        // Write out the triangles.
        const { u16: ib, offset } = mesh.ib
        const first = offset >> 1
        let j = 0
        let k = 0
        while (j < vCount - 1 && k < vCount - 1) {
          if (mesh.numIndices >= mesh.maxIndices) {
            break
          }
          if (k === 0 || !prevColumn.collapsed) {
            ib[first + mesh.numIndices++] = prevColumn.vertexIndex[j + 1]!
            ib[first + mesh.numIndices++] = prevColumn.vertexIndex[j]!
            ib[first + mesh.numIndices++] = curColumn.vertexIndex[k]!
          }
          if (j === 0 || !curColumn.collapsed) {
            let offset = 1
            if (curColumn.collapsed && !prevColumn.collapsed) {
              offset = vCount - 1
            }
            ib[first + mesh.numIndices++] = prevColumn.vertexIndex[j + offset]!
            ib[first + mesh.numIndices++] = curColumn.vertexIndex[k]!
            ib[first + mesh.numIndices++] = curColumn.vertexIndex[k + 1]!
          }
          if (prevColumn.collapsed && curColumn.collapsed) {
            break
          }
          if (!prevColumn.collapsed) {
            j++
          }
          if (!curColumn.collapsed) {
            k++
          }
        }
        prevColumn = curColumn
      } else if (i === 0) {
        prevColumn = curColumn
      }
      if (mesh.numIndices >= MAX_SEG_INDEX) {
        break
      }
    }
    curColumn = nextColumn
  }
}

/** Pieces of road of one type in buffers that stay. */
interface WholeRoads { uniqueID: number; roads: RoadSegment[]; vb: DX8VertexBufferClass; ib: DX8IndexBufferClass; numVertices: number; numIndices: number }
/** So many vertices have a number of 16 bits. */
const MAX_WHOLE_VERTEX = 65000

/** Draw buffer for the roads. */
export class W3DRoadBuffer {
  m_roadTypes: RoadType[] = []
  /** The road buffer.  All roads are stored here. null after freeRoadBuffers. */
  m_roads: RoadSegment[] | null = null
  /** Number of roads used in m_roads. */
  m_numRoads = 0
  /** True if the subsystem initialized. */
  m_initialized = false
  m_map: WorldHeightMap | null = null
  /** Road type we are rendering at this pass. */
  m_curUniqueID = 0
  m_curRoadType = 0
  /** Maximum UID. */
  m_maxUID = 0
  /** First road type not used. */
  m_curOpenRoad = 0
  /** Size of m_roads. */
  m_maxRoadSegments = 500
  /** Size of m_vertexRoad. */
  m_maxRoadVertex = 1000
  /** Size of m_indexRoad. */
  m_maxRoadIndex = 2000
  /** Size of m_roadTypes. */
  m_maxRoadTypes = 8
  /** Number of vertices used in current road type. */
  m_curNumRoadVertices = 0
  /** Number of indices used in current road type */
  m_curNumRoadIndices = 0
  /** If true, update the vertex buffers. */
  m_updateBuffers = false
  /** If true, the pieces need their light anew before they go into the vertex buffers. */
  m_updateLight = false
  private m_visibleRoads: RoadSegment[] = []
  /** Not in the C++: with Crate.ground all roads of the map lie on the card, as its ground does, and nothing is loaded while the camera moves. null until they are asked for. */
  private m_wholeRoads: WholeRoads[] | null = null

  constructor() {
    this.allocateRoadBuffers()
  }
  destroy(): void {
    this.freeRoadBuffers()
    this.m_map?.Release_Ref()
    this.m_map = null
  }

  /** Loads a tee into the vertex buffer for a road join. */
  loadTee(pRoad: RoadSegment, loc1: Vector2, loc2: Vector2, is4Way: boolean, scale: number): void {
    let uOffset = fround(425 / 512)
    let vOffset = fround(255 / 512)
    if (is4Way) {
      uOffset = fround(425 / 512)
      vOffset = fround(425 / 512)
    }
    const teeFactor = fround(fround(scale * TEE_WIDTH_ADJUSTMENT) / 2)
    const left = fround(fround(pRoad.m_widthInTexture * scale) / 2)
    this.loadFloatSection(pRoad, loc1, loc2.minus(loc1), teeFactor, left, teeFactor, uOffset, vOffset, scale)
  }

  /** Loads an alpha join into the vertex buffer for a road join. */
  loadAlphaJoin(pRoad: RoadSegment, loc1: Vector2, loc2: Vector2, scale: number): void {
    const { roadVector, roadNormal } = roadAxes(loc1, loc2)

    const uOffset = fround(106 / 512)
    const vOffset = fround(425 / 512)

    const roadwidth = scale
    const uScale = pRoad.m_widthInTexture

    roadVector.timesEquals(fround(fround(roadwidth * 48) / 128)) // we just want 48 pixels.
    roadNormal.timesEquals(fround(uScale * (1 + 8 / 128))) // we want 8 extra pixels.

    const corners: Vector2[] = []
    corners[topLeft] = loc1.plus(roadNormal.times(0.5)).minus(roadVector.times(fround(0.65)))
    corners[bottomLeft] = corners[topLeft].minus(roadNormal)
    corners[bottomRight] = corners[bottomLeft].plus(roadVector)
    corners[topRight] = corners[topLeft].plus(roadVector)
    this.loadFloat4PtSection(pRoad, loc1, roadNormal, roadVector, corners, uOffset, vOffset, scale, uScale)
  }

  /** Loads a Y into the vertex buffer for a road join. */
  loadY(pRoad: RoadSegment, loc1: Vector2, loc2: Vector2, scale: number): void {
    const { roadVector, roadNormal } = roadAxes(loc1, loc2)

    const uOffset = fround(255 / 512)
    const vOffset = fround(226 / 512)

    const roadwidth = scale

    roadVector.timesEquals(roadwidth)
    roadNormal.timesEquals(roadwidth)

    const corners: Vector2[] = []
    roadVector.timesEquals(fround(1.59))
    corners[topLeft] = loc1.plus(roadNormal.times(fround(0.29))).minus(roadVector.times(0.5))
    corners[bottomLeft] = corners[topLeft].minus(roadNormal.times(fround(1.08)))
    corners[bottomRight] = corners[bottomLeft].plus(roadVector)
    corners[topRight] = corners[topLeft].plus(roadVector)
    this.loadFloat4PtSection(pRoad, loc1, roadNormal, roadVector, corners, uOffset, vOffset, scale, scale)
  }

  /** Loads a h shaped tee into the vertex buffer for a road join. */
  loadH(pRoad: RoadSegment, loc1: Vector2, loc2: Vector2, flip: boolean, scale: number): void {
    const { roadVector, roadNormal } = roadAxes(loc1, loc2)

    const uOffset = fround(202 / 512)
    const vOffset = fround(364 / 512)

    const roadwidth = scale

    roadVector.timesEquals(roadwidth)
    roadNormal.timesEquals(roadwidth)

    const corners: Vector2[] = []

    roadNormal.timesEquals(fround(1.35))
    const halfWidth = roadVector.times(pRoad.m_widthInTexture).dividedBy(2)
    corners[bottomLeft] = loc1.minus(roadNormal.times(fround(flip ? 0.2 : 0.8))).minus(halfWidth)
    const width = halfWidth.plus(roadVector.times(fround(1.2)))
    corners[bottomRight] = corners[bottomLeft].plus(width)
    corners[topRight] = corners[bottomRight].plus(roadNormal)
    corners[topLeft] = corners[bottomLeft].plus(roadNormal)
    this.loadFloat4PtSection(pRoad, loc1, flip ? roadNormal.negated() : roadNormal, roadVector, corners, uOffset, vOffset, scale, scale)
  }

  /** Loads a section of road using a mesh that floats a little above the terrain. */
  loadFloatSection(pRoad: RoadSegment, loc: Vector2, direction: Vector2, halfHeight: number, left: number, right: number, uOffset: number, vOffset: number, scale: number): void {
    if (this.m_map === null) {
      return
    }

    const roadVector = direction.clone()
    const roadNormal = leftOf(roadVector)
    roadVector.Normalize()
    roadVector.timesEquals(right)

    roadNormal.Normalize()
    if (halfHeight < 0) halfHeight = -halfHeight
    roadNormal.timesEquals(halfHeight)

    const roadLeft = roadVector.clone()
    roadLeft.Normalize()
    roadLeft.timesEquals(left)
    roadVector.plusEquals(roadLeft)
    const leftCenter = loc.minus(roadLeft)

    const corners: Vector2[] = []
    corners[bottomLeft] = leftCenter.minus(roadNormal)
    corners[bottomRight] = corners[bottomLeft].plus(roadVector)
    corners[topRight] = corners[bottomRight].plus(roadNormal.times(2))
    corners[topLeft] = corners[bottomLeft].plus(roadNormal.times(2))

    this.loadFloat4PtSection(pRoad, loc, roadNormal, roadVector, corners, uOffset, vOffset, scale, scale)
  }

  /**
   * Loads a section of road using a mesh that floats a little above the
   * terrain.  The road is loaded into the quadrilateral defined by the
   * 4 corners points.  loc specifies the point where u==uOffset && v==vOffset, and
   * the road vector gives the direction of the road, and the road normal is perpendicular
   * to the road normal.
   */
  loadFloat4PtSection(
    pRoad: RoadSegment, loc: Vector2, roadNormal: Vector2, roadVector: Vector2, cornersP: readonly Vector2[], uOffset: number, vOffset: number, uScale: number, vScale: number,
  ): void {
    const info = new TRoadSegInfo()
    info.loc.set(loc)
    info.roadNormal.set(roadNormal)
    info.roadVector.set(roadVector)
    info.corners.forEach((corner, i) => corner.set(cornersP[i]!))
    info.uOffset = uOffset
    info.vOffset = vOffset
    info.scale = uScale
    pRoad.SetRoadSegInfo(info)

    const roadLen = roadVector.Length()
    const halfHeight = roadNormal.Length()
    let uCount = toInt(fround(fround(roadLen / MAP_XY_FACTOR) + 1))
    if (uCount < 2) uCount = 2
    let vCount = toInt(fround(fround(fround(2 * halfHeight) / MAP_XY_FACTOR) + 1))
    if (vCount < 2) vCount = 2

    segment.numVertices = 0
    segment.numIndices = 0
    loadColumns(info, vScale, uCount, vCount, segment, null, () => 0)
    pRoad.SetVertexBuffer(segment.vb, segment.numVertices)
    pRoad.SetIndexBuffer(segment.ib.u16, segment.numIndices)
  }

  /** Loads a curve segment into the vertex buffer for a road end cap or join. */
  loadCurve(pRoad: RoadSegment, loc1: Vector2, loc2: Vector2, scale: number): void {
    const tight = pRoad.m_curveRadius === TIGHT_CORNER_RADIUS
    const uOffset = fround(4 / 512)
    let vOffset = fround(255 / 512) // CORNER_RADIUS radius 1.5 curve.
    if (tight) {
      vOffset = fround(425 / 512)
    }

    const roadVector = loc2.minus(loc1)
    const roadNormal = leftOf(roadVector)
    const roadLen = scale

    const curveHeight = fround(fround(pRoad.m_widthInTexture * scale) / 2)

    roadVector.Normalize()
    roadVector.timesEquals(roadLen)

    roadNormal.Normalize()
    roadNormal.timesEquals(Math.abs(curveHeight))

    const corners: Vector2[] = []
    corners[bottomLeft] = loc1.minus(roadNormal)
    corners[bottomRight] = corners[bottomLeft].plus(tight ? roadVector.times(0.5) : roadVector)
    corners[topRight] = corners[bottomRight].plus(roadNormal.times(2))
    corners[topLeft] = corners[bottomLeft].plus(roadNormal.times(2))

    // Tweak a little
    const wide = fround(tight ? 0.2 : 0.4)
    corners[bottomRight].plusEquals(roadVector.times(fround(0.1)))
    corners[bottomRight].plusEquals(roadNormal.times(wide))
    corners[bottomLeft].minusEquals(roadNormal.times(fround(tight ? 0.1 : 0.2)))
    corners[bottomLeft].minusEquals(roadVector.times(fround(0.02)))
    corners[topLeft].minusEquals(roadVector.times(fround(0.02)))

    corners[topRight].minusEquals(roadVector.times(fround(0.4)))
    corners[topRight].plusEquals(roadNormal.times(wide))

    this.loadFloat4PtSection(pRoad, loc1, roadNormal, roadVector, corners, uOffset, vOffset, scale, scale)
  }

  /** Loads a road segment into the vertex buffer for drawing. */
  preloadRoadSegment(pRoad: RoadSegment): void {
    const roadVector = pRoad.m_pt2.loc.minus(pRoad.m_pt1.loc)
    const roadNormal = leftOf(roadVector)

    const uOffset = 0
    const vOffset = fround(85 / 512)

    const roadHeight = fround(fround(pRoad.m_widthInTexture * pRoad.m_scale) / 2)
    roadNormal.Normalize()
    roadNormal.timesEquals(roadHeight)

    const corners: Vector2[] = []
    corners[bottomLeft] = pRoad.m_pt1.bottom
    corners[topLeft] = pRoad.m_pt1.top
    corners[bottomRight] = pRoad.m_pt2.bottom
    corners[topRight] = pRoad.m_pt2.top
    this.loadFloat4PtSection(pRoad, pRoad.m_pt1.loc, roadNormal, roadVector, corners, uOffset, vOffset, pRoad.m_scale, pRoad.m_scale)
  }

  /** Loads the roads into the vertex buffer for drawing. */
  preloadRoadsInVertexAndIndexBuffers(): void {
    if (!this.m_initialized) {
      return
    }

    // The C++ goes through all roads once for each type. Each road is loaded on its own, so the order does not matter.
    for (let curRoad = 0; curRoad < this.m_numRoads; curRoad++) {
      const road = this.m_roads![curRoad]!
      const { m_pt1: { loc: loc1 }, m_pt2: { loc: loc2 }, m_scale: scale } = road
      switch (road.m_type) {
        case SEGMENT: this.preloadRoadSegment(road); break
        case CURVE: this.loadCurve(road, loc1, loc2, scale); break
        case THREE_WAY_Y: this.loadY(road, loc1, loc2, scale); break
        case THREE_WAY_H: case THREE_WAY_H_FLIP: this.loadH(road, loc1, loc2, road.m_type === THREE_WAY_H_FLIP, scale); break
        case TEE: case FOUR_WAY: this.loadTee(road, loc1, loc2, road.m_type === FOUR_WAY, scale); break
        case ALPHA_JOIN: this.loadAlphaJoin(road, loc1, loc2, scale); break
      }
    }
    this.updateLighting()
  }

  /** Loads the roads of the current type into the vertex buffer for drawing. */
  loadRoadsInVertexAndIndexBuffers(): void {
    this.loadAllRoads((ib, vb, pRoad) => this.loadRoadSegment(ib, vb, pRoad))
  }

  /** The common part of loadRoadsInVertexAndIndexBuffers and loadLitRoadsInVertexAndIndexBuffers. */
  private loadAllRoads(load: (ib: D3DPOINTER, vb: D3DPOINTER, pRoad: RoadSegment) => void): void {
    if (!this.m_initialized) {
      return
    }
    if (this.m_updateLight) {
      for (let curRoad = 0; curRoad < this.m_numRoads; curRoad++) this.m_roads![curRoad]!.updateSegLighting()
      this.m_updateLight = false
    }
    this.m_curNumRoadVertices = 0
    this.m_curNumRoadIndices = 0
    const roadType = this.m_roadTypes[this.m_curRoadType]!
    if (roadType.getIB() && roadType.getVB()) {
      const lockIdxBuffer = new IndexBufferClass_WriteLockClass(roadType.getIB()!)
      const lockVtxBuffer = new VertexBufferClass_WriteLockClass(roadType.getVB()!)
      const ib = lockIdxBuffer.Get_Index_Array()
      const vb = lockVtxBuffer.Get_Vertex_Array()
      // Add to the index buffer & vertex buffer.
      for (const road of this.m_visibleRoads) load(ib, vb, road)
      lockVtxBuffer.destroy()
      lockIdxBuffer.destroy()
    }
    roadType.setNumVertices(this.m_curNumRoadVertices)
    roadType.setNumIndices(this.m_curNumRoadIndices)
  }

  private getWholeRoads(): WholeRoads[] {
    if (this.m_wholeRoads && !this.m_updateLight) return this.m_wholeRoads
    const roads = this.m_roads!.slice(0, this.m_numRoads)
    const changed = new Set(this.m_updateLight ? roads.filter(road => road.updateSegLighting()) : [])
    this.m_updateLight = false
    if (!this.m_wholeRoads) {
      this.m_wholeRoads = []
      // Segments come before the joins, and those of one kind in their order.
      const last = new Map<number, { roads: RoadSegment[]; numVertices: number; numIndices: number }>()
      const make = (uniqueID: number): void => {
        const { roads, numVertices, numIndices } = last.get(uniqueID)!
        this.m_wholeRoads!.push({ uniqueID, roads, numVertices, numIndices, vb: new DX8VertexBufferClass(DX8_FVF_XYZDUV1, numVertices), ib: new DX8IndexBufferClass(numIndices) })
      }
      for (const road of roads.filter(road => road.m_type >= SEGMENT && road.m_type < NUM_JOINS && road.GetNumVertex() > 0 && road.GetNumIndex() > 0).sort((a, b) => a.m_type - b.m_type)) {
        let piece = last.get(road.m_uniqueID)
        if (piece && piece.numVertices + road.GetNumVertex() > MAX_WHOLE_VERTEX) {
          make(road.m_uniqueID)
          piece = undefined
        }
        if (!piece) last.set(road.m_uniqueID, (piece = { roads: [], numVertices: 0, numIndices: 0 }))
        piece.roads.push(road)
        piece.numVertices += road.GetNumVertex()
        piece.numIndices += road.GetNumIndex()
      }
      for (const uniqueID of last.keys()) make(uniqueID)
      for (const whole of this.m_wholeRoads) {
        const lock = new IndexBufferClass_WriteLockClass(whole.ib)
        let vertices = 0, indices = 0
        for (const road of whole.roads) {
          indices += road.GetIndices(lock.Get_Index_Array(), indices, road.GetNumIndex(), vertices)
          vertices += road.GetNumVertex()
        }
        lock.destroy()
        for (const road of whole.roads) changed.add(road)
      }
    }
    for (const { roads, vb } of changed.size > 0 ? this.m_wholeRoads : []) {
      if (!roads.some(road => changed.has(road))) continue
      const lock = new VertexBufferClass_WriteLockClass(vb)
      let vertices = 0
      for (const road of roads) vertices += road.GetVertices(lock.Get_Vertex_Array(), vertices, road.GetNumVertex())
      lock.destroy()
    }
    return this.m_wholeRoads
  }
  private freeWholeRoads(): void {
    for (const { vb, ib } of this.m_wholeRoads ?? []) {
      vb.Release_Ref()
      ib.Release_Ref()
    }
    this.m_wholeRoads = null
  }

  /** Returns true if any road segment's visibility changed. */
  visibilityChanged(bounds: IRegion2D): boolean {
    if (!this.m_initialized) {
      return false
    }
    let visChanged = false
    // Do road segments.
    for (let curRoad = 0; curRoad < this.m_numRoads; curRoad++) {
      const road = this.m_roads![curRoad]!
      const { X: x1, Y: y1 } = road.m_pt1.loc
      const { X: x2, Y: y2 } = road.m_pt2.loc
      const halfScale = fround(road.m_scale / 2)
      // Throw out segs out of view.
      const newVis = !(
        (fround(x1 + halfScale) < bounds.lo.x && fround(x2 + halfScale) < bounds.lo.x) ||
        (fround(x1 - halfScale) > bounds.hi.x && fround(x2 - halfScale) > bounds.hi.x) ||
        (fround(y1 + halfScale) < bounds.lo.y && fround(y2 + halfScale) < bounds.lo.y) ||
        (fround(y1 - halfScale) > bounds.hi.y && fround(y2 - halfScale) > bounds.hi.y))
      if (newVis !== road.m_visible) {
        visChanged = true
      }
      road.m_visible = newVis
    }
    return visChanged
  }

  /** Loads a road segment into the vertex buffer for drawing. */
  loadRoadSegment(ib: D3DPOINTER, vb: D3DPOINTER, pRoad: RoadSegment): void {
    if (pRoad.m_uniqueID !== this.m_curUniqueID) {
      return
    }
    if (!pRoad.m_visible) {
      return
    }
    const curVertex = this.m_curNumRoadVertices
    if (curVertex + pRoad.GetNumVertex() >= this.m_maxRoadVertex) return
    if (this.m_curNumRoadIndices + pRoad.GetNumIndex() >= this.m_maxRoadIndex) return
    this.m_curNumRoadVertices += pRoad.GetVertices(vb, curVertex, pRoad.GetNumVertex())
    this.m_curNumRoadIndices += pRoad.GetIndices(ib, this.m_curNumRoadIndices, pRoad.GetNumIndex(), curVertex)
  }

  /** Moves a road segment. */
  moveRoadSegTo(fromNdx: number, toNdx: number): void {
    const { m_numRoads } = this
    const m_roads = this.m_roads!
    if (fromNdx < 0 || fromNdx >= m_numRoads || toNdx < 0 || toNdx >= m_numRoads) {
      return
    }
    if (fromNdx === toNdx) return
    // No two places hold the same object, so the objects can move instead of what is in them.
    m_roads.splice(toNdx, 0, m_roads.splice(fromNdx, 1)[0]!)
  }

  /** Flips the loc1 and loc2 info. */
  flipTheRoad(pRoad: RoadSegment): void {
    const tmp = pRoad.m_pt1
    pRoad.m_pt1 = pRoad.m_pt2
    pRoad.m_pt2 = tmp
  }

  /** Checks to see if any segments need to link before this one. */
  checkLinkBefore(ndx: number): void {
    const m_roads = this.m_roads!
    // Check for things whose loc == our loc2.
    if (m_roads[ndx]!.m_pt2.count !== 1) {
      return
    }

    let loc2 = m_roads[ndx]!.m_pt2.loc.clone()

    let endOfCurSeg = ndx + 1
    while (endOfCurSeg < this.m_numRoads - 1) {
      if (!m_roads[endOfCurSeg]!.m_pt1.loc.equals(m_roads[endOfCurSeg + 1]!.m_pt2.loc)) {
        break
      }
      endOfCurSeg++
    }
    let checkNdx = endOfCurSeg + 1
    while (checkNdx < this.m_numRoads) {
      const road = m_roads[checkNdx]!
      if (road.m_pt1.loc.equals(loc2) || road.m_pt2.loc.equals(loc2)) {
        if (!road.m_pt1.loc.equals(loc2)) this.flipTheRoad(road)
        this.moveRoadSegTo(checkNdx, ndx)
        loc2 = m_roads[ndx]!.m_pt2.loc.clone()
        if (m_roads[ndx]!.m_pt2.count !== 1) return
        endOfCurSeg++
      } else {
        checkNdx++
      }
      if (checkNdx <= endOfCurSeg) {
        checkNdx = endOfCurSeg + 1
      }
    }
  }

  /** Checks to see if any segments need to link after this one. */
  checkLinkAfter(ndx: number): void {
    const m_roads = this.m_roads!
    // Check for things whose loc == our loc1.
    if (m_roads[ndx]!.m_pt1.count !== 1) {
      return
    }
    if (ndx >= this.m_numRoads - 1) {
      return
    }

    let loc1 = m_roads[ndx]!.m_pt1.loc.clone()

    let checkNdx = ndx + 1
    while (checkNdx < this.m_numRoads && ndx < this.m_numRoads - 1) {
      const road = m_roads[checkNdx]!
      if (road.m_pt2.loc.equals(loc1) || road.m_pt1.loc.equals(loc1)) {
        if (!road.m_pt2.loc.equals(loc1)) this.flipTheRoad(road)
        ndx++
        this.moveRoadSegTo(checkNdx, ndx)
        loc1 = m_roads[ndx]!.m_pt1.loc.clone()
        if (m_roads[ndx]!.m_pt1.count !== 1) return
      } else {
        checkNdx++
      }
    }
  }

  /** Adds a road, beside one that it continues if there is one. */
  addMapObject(pRoad: RoadSegment, updateTheCounts: boolean): void {
    const m_roads = this.m_roads!
    const cur = new RoadSegment().set(pRoad)
    const loc1 = cur.m_pt1.loc.clone()
    const loc2 = cur.m_pt2.loc.clone()
    const roadNormal = leftOf(loc2.minus(loc1))
    roadNormal.Normalize()
    roadNormal.timesEquals(fround(fround(cur.m_scale * cur.m_widthInTexture) / 2))
    cur.m_pt1.top.set(loc1.plus(roadNormal))
    cur.m_pt1.bottom.set(loc1.minus(roadNormal))
    cur.m_pt2.top.set(loc2.plus(roadNormal))
    cur.m_pt2.bottom.set(loc2.minus(roadNormal))

    if (updateTheCounts) {
      this.updateCounts(cur)
    }

    if (this.m_numRoads >= this.m_maxRoadSegments) return
    let flip = false
    let addBefore = false
    let addAfter = false
    let i = 0
    for (; i < this.m_numRoads; i++) {
      const pt1 = m_roads[i]!.m_pt1.loc
      const pt2 = m_roads[i]!.m_pt2.loc
      if ((pt1.equals(loc1) && pt2.equals(loc2)) || (pt1.equals(loc2) && pt2.equals(loc1))) {
        return // identical segment, so discard.
      }
      if (cur.m_pt1.count === 1) {
        if (pt1.equals(loc1)) {
          flip = true
          addAfter = true
        }
        if (pt2.equals(loc1)) {
          flip = false
          addBefore = true
        }
      }
      if (cur.m_pt2.count === 1) {
        if (pt1.equals(loc2)) {
          flip = false
          addAfter = true
        }
        if (pt2.equals(loc2)) {
          flip = true
          addBefore = true
        }
      }
      if (addBefore || addAfter) {
        break
      }
    }
    let addIndex = i
    if (addAfter) {
      addIndex++
    }
    // The C++ copies each road behind it one place on. Here the free one behind them comes in between.
    if (addIndex < this.m_numRoads) m_roads.splice(addIndex, 0, m_roads.splice(this.m_numRoads, 1)[0]!)

    m_roads[addIndex]!.set(cur)
    if (flip) {
      this.flipTheRoad(m_roads[addIndex]!)
    }
    this.m_numRoads++
    if (addBefore) {
      this.checkLinkBefore(addIndex)
    } else if (addAfter) {
      this.checkLinkAfter(addIndex)
    }
  }

  /** Not in the C++, which leaves out what does not fit into MaxRoadSegments: a map of our own may have more roads. Corners and crossings are segments too. */
  private makeRoom(): void {
    let segments = 0
    for (let pMapObj = MapObject.getFirstMapObject(); pMapObj; pMapObj = pMapObj.getNext()) if (pMapObj.getFlag(FLAG_ROAD_POINT1)) segments += 3
    while (this.m_roads!.length < segments) this.m_roads!.push(new RoadSegment())
    this.m_maxRoadSegments = this.m_roads!.length
  }

  /** Loads the roads from the map objects. */
  addMapObjects(): void {
    for (let pMapObj = MapObject.getFirstMapObject(); pMapObj; pMapObj = pMapObj.getNext()) {
      if (this.m_numRoads >= this.m_maxRoadSegments) {
        break
      }
      if (pMapObj.getFlag(FLAG_ROAD_POINT1)) {
        const pMapObj2 = pMapObj.getNext()
        if (pMapObj2 === null) break
        if (!pMapObj2.getFlag(FLAG_ROAD_POINT2)) continue
        const loc1 = new Vector2(pMapObj.getLocation().x, pMapObj.getLocation().y)
        const loc2 = new Vector2(pMapObj2.getLocation().x, pMapObj2.getLocation().y)
        if (loc1.X === loc2.X && loc1.Y === loc2.Y) {
          loc2.X = fround(loc2.X + 0.25)
        }
        const curRoad = new RoadSegment()
        curRoad.m_scale = DEFAULT_ROAD_SCALE
        curRoad.m_widthInTexture = 1
        curRoad.m_uniqueID = 1
        let found = false
        const road = G.TheTerrainRoads!.findRoad(pMapObj.getName())
        if (road) {
          curRoad.m_widthInTexture = road.getRoadWidthInTexture()
          curRoad.m_scale = road.getRoadWidth()
          curRoad.m_uniqueID = road.getID()
          found = true
        }
        const DEFAULT_SCALE = 30
        if (!found) {
          for (let i = 0; i < this.m_maxRoadTypes; i++) {
            if (pMapObj.getName() === this.m_roadTypes[i]!.getPath()) {
              curRoad.m_scale = DEFAULT_SCALE
              curRoad.m_uniqueID = this.m_roadTypes[i]!.getUniqueID()
              found = true
            }
          }
        }
        if (!found && this.m_curOpenRoad < this.m_maxRoadTypes) {
          this.m_maxUID++
          curRoad.m_scale = DEFAULT_SCALE
          curRoad.m_uniqueID = this.m_maxUID
          this.m_roadTypes[this.m_curOpenRoad]!.loadTexture(pMapObj.getName(), this.m_maxUID)
          this.m_curOpenRoad++
        }
        curRoad.m_pt1.loc.set(loc1)
        curRoad.m_pt1.isAngled = pMapObj.getFlag(FLAG_ROAD_CORNER_ANGLED)
        curRoad.m_pt1.isJoin = pMapObj.getFlag(FLAG_ROAD_JOIN)
        curRoad.m_pt2.loc.set(loc2)
        curRoad.m_pt2.isAngled = pMapObj2.getFlag(FLAG_ROAD_CORNER_ANGLED)
        curRoad.m_pt2.isJoin = pMapObj2.getFlag(FLAG_ROAD_JOIN)
        curRoad.m_type = SEGMENT
        curRoad.m_curveRadius = pMapObj.getFlag(FLAG_ROAD_CORNER_TIGHT) ? TIGHT_CORNER_RADIUS : CORNER_RADIUS

        this.addMapObject(curRoad, true)
        pMapObj = pMapObj2
      }
    }
    const curCount = this.m_numRoads
    this.m_numRoads = 0
    for (let i = 0; i < curCount; i++) {
      this.addMapObject(new RoadSegment().set(this.m_roads![i]!), false)
    }
  }

  /** Updates the count and last fields. */
  updateCounts(pRoad: RoadSegment): void {
    const { m_pt1: pt1, m_pt2: pt2 } = pRoad
    pt1.last = true
    pt2.last = true
    pt1.multi = false
    pt2.multi = false
    pt1.count = 0
    pt2.count = 0
    for (let i = 0; i < this.m_numRoads; i++) {
      const road = this.m_roads![i]!
      // Only connect same type of road.
      if (road.m_uniqueID !== pRoad.m_uniqueID) {
        continue
      }
      if (road.m_pt1.loc.equals(pt1.loc)) {
        road.m_pt1.count++
        pt1.count++
      }
      if (road.m_pt1.loc.equals(pt2.loc)) {
        road.m_pt1.count++
        pt2.count++
      }
      if (road.m_pt2.loc.equals(pt1.loc)) {
        road.m_pt2.count++
        pt1.count++
      }
      if (road.m_pt2.loc.equals(pt2.loc)) {
        road.m_pt2.count++
        pt2.count++
      }
      road.m_pt1.multi = road.m_pt1.count > 1
      road.m_pt2.multi = road.m_pt2.count > 1
    }
    pt1.multi = pt1.count > 1
    pt2.multi = pt2.count > 1
  }

  /** Updates the count and last fields. */
  updateCountsAndFlags(): void {
    const m_roads = this.m_roads!
    for (let i = 0; i < this.m_numRoads; i++) {
      m_roads[i]!.m_pt1.last = true
      m_roads[i]!.m_pt2.last = true
      m_roads[i]!.m_pt1.count = 0
      m_roads[i]!.m_pt2.count = 0
    }
    const compare = (a: TRoadPt, b: TRoadPt): void => {
      if (a.loc.equals(b.loc)) {
        a.last = false
        a.count++
        b.count++
      }
    }
    for (let j = this.m_numRoads - 1; j > 0; j--) {
      const last = m_roads[j]!
      for (let i = 0; i < j; i++) {
        const road = m_roads[i]!
        if (road.m_uniqueID !== last.m_uniqueID) {
          continue
        }
        compare(road.m_pt1, last.m_pt1)
        compare(road.m_pt1, last.m_pt2)
        compare(road.m_pt2, last.m_pt1)
        compare(road.m_pt2, last.m_pt2)
      }
    }
  }

  /**
   * The `ways` roads that meet at loc, the first of them m_roads[index1]: pc are their ends at loc, and pr the other ends. null if there are fewer.
   * Of more than that the last one counts.
   */
  private roadsAt(loc: Vector2, index1: number, ways: number): { pr: TRoadPt[]; pc: TRoadPt[] } | null {
    const first = this.m_roads![index1]!
    const atPt1 = first.m_pt1.loc.equals(loc)
    const pr = [atPt1 ? first.m_pt2 : first.m_pt1]
    const pc = [atPt1 ? first.m_pt1 : first.m_pt2]
    const add = (center: TRoadPt, other: TRoadPt): void => {
      if (!center.loc.equals(loc)) return
      center.count = -2
      const at = Math.min(pr.length, ways - 1)
      pr[at] = other
      pc[at] = center
    }
    for (let i = index1 + 1; i < this.m_numRoads; i++) {
      const road = this.m_roads![i]!
      add(road.m_pt1, road.m_pt2)
      add(road.m_pt2, road.m_pt1)
    }
    return pr.length < ways ? null : { pr, pc }
  }

  /** Puts a new piece of road behind the others, with the width and type of m_roads[ndx]. The caller has looked that there is room. What is not set here stays as the place had it. */
  private addPiece(ndx: number, type: number, loc1: Vector2, loc2: Vector2): RoadSegment {
    const from = this.m_roads![ndx]!
    const road = this.m_roads![this.m_numRoads]!
    road.m_pt1.loc.set(loc1)
    road.m_pt2.loc.set(loc2)
    road.m_pt1.last = true // if not, that one will clear flag in prior loop.
    road.m_pt2.last = true // if not, that one will clear flag in prior loop.
    road.m_scale = from.m_scale
    road.m_widthInTexture = from.m_widthInTexture
    road.m_type = type
    road.m_uniqueID = from.m_uniqueID
    this.m_numRoads++
    return road
  }

  /** Inserts a Tee intersection. */
  insertTee(loc: Vector2, index1: number, scale: number): void {
    if (this.insertY(loc, index1, scale)) {
      return
    }

    const roads = this.roadsAt(loc, index1, 3)
    if (roads === null) return
    const [pc1, pc2, pc3] = roads.pc as [TRoadPt, TRoadPt, TRoadPt]
    const [v1, v2, v3] = roads.pr.map(pr => directionFrom(loc, pr)) as [Vector2, Vector2, Vector2]
    const dot12 = Vector2.Dot_Product(v1, v2)
    const dot13 = Vector2.Dot_Product(v1, v3)
    const dot32 = Vector2.Dot_Product(v3, v2)
    // The greatest negative dot product is the pair that is heading most opposite each other.
    const do12 = dot12 < dot13 && dot12 < dot32
    const do13 = !(dot12 < dot13) && dot13 < dot32

    // up goes from the first of the pair to the second, and the arm of the tee is the third.
    const [first, second, arm, upVector, decider] = do12 ? [pc1, pc2, pc3, v2.minus(v1), v3] as const : do13 ? [pc1, pc3, pc2, v3.minus(v1), v2] as const : [pc3, pc2, pc1, v2.minus(v3), v1] as const
    upVector.Normalize()

    // Check to see if the Tee side is slanted.
    const cos60 = 0.5
    const slanted = Math.abs(Vector2.Dot_Product(upVector, decider)) > cos60
    let angle = fround(PI / 2) // 90 degrees.
    const xpdct = crossZ(upVector, decider)
    let mirror = false
    if (xpdct < 0) {
      angle = -angle
      mirror = true
    }
    upVector.Normalize()
    upVector.timesEquals(0.5 * scale) // we are offseting one half road width.
    const teeVector = upVector.clone()
    teeVector.Rotate(angle)

    const { m_widthInTexture } = this.m_roads![index1]!
    let type = TEE
    if (slanted) {
      // The arm of the tee is slanted, so do a slant tee.
      const flip = xpSign(teeVector, decider) === 1
      this.offsetH(first, second, arm, loc, upVector, teeVector, flip, mirror, m_widthInTexture)
      type = flip ? THREE_WAY_H_FLIP : THREE_WAY_H
    } else {
      // Do a not slanted tee.
      this.offset3Way(first, second, arm, loc, upVector, teeVector, m_widthInTexture)
    }
    resetEnds(roads.pc)

    if (this.m_numRoads >= this.m_maxRoadSegments) return
    this.addPiece(index1, type, loc, loc.plus(teeVector)).m_pt1.count = -3
  }

  /** Inserts a Y intersection if the corner meets "Y" criteria. */
  insertY(loc: Vector2, index1: number, scale: number): boolean {
    const roads = this.roadsAt(loc, index1, 3)
    if (roads === null) return false
    const [pc1, pc2, pc3] = roads.pc as [TRoadPt, TRoadPt, TRoadPt]
    const [v1, v2, v3] = roads.pr.map(pr => directionFrom(loc, pr)) as [Vector2, Vector2, Vector2]

    let do12 = false
    let do13 = false
    let do32 = false

    const dot12 = Vector2.Dot_Product(v1, v2)
    const dot13 = Vector2.Dot_Product(v1, v3)
    const dot32 = Vector2.Dot_Product(v3, v2)
    let score12 = 2
    let score13 = 2
    let score32 = 2

    const cos30 = fround(0.866)
    const cos45 = fround(0.707)

    if (dot12 < -cos30) return false // Too close to a straigh line, do a straight side tee.
    if (dot13 < -cos30) return false // Too close to a straigh line, do a straight side tee.
    if (dot32 < -cos30) return false // Too close to a straigh line, to a straight side tee.

    const score = (dotA: number, dotB: number): number => fround(Math.abs(fround(dotA + cos45)) + Math.abs(fround(dotB + cos45)))

    if (areLegs(v1, v2, v3)) {
      // s2 & s3 could be Y legs.
      do32 = true
      score32 = score(dot12, dot13)
    }

    if (areLegs(v3, v1, v2)) {
      do12 = true
      score12 = score(dot13, dot32)
    }

    if (areLegs(v2, v1, v3)) {
      do13 = true
      score13 = score(dot12, dot32)
    }

    if (score12 < score13) {
      do13 = false
      if (score12 < score32) {
        do32 = false
      } else {
        do12 = false
      }
    } else {
      do12 = false
      if (score13 < score32) {
        do32 = false
      } else {
        do13 = false
      }
    }

    const upVector = new Vector2()
    if (do12) {
      upVector.set(v3)
    } else if (do13) {
      upVector.set(v2)
    } else if (do32) {
      upVector.set(v1)
    } else {
      return false
    }

    const angle = -fround(PI / 2) // -90 degrees.
    upVector.Normalize()
    upVector.timesEquals(0.5 * scale) // we are offseting one half road width.
    const teeVector = upVector.clone()
    teeVector.Rotate(angle)

    // Offset the ends of the road to meet the stumps of the y.
    const { m_widthInTexture } = this.m_roads![index1]!
    if (do12) {
      if (xpSign(v3, v1) === -1) {
        this.offsetY(pc1, pc2, pc3, loc, upVector, m_widthInTexture)
      } else {
        this.offsetY(pc2, pc1, pc3, loc, upVector, m_widthInTexture)
      }
    }
    if (do13) {
      if (xpSign(v2, v1) === -1) {
        this.offsetY(pc1, pc3, pc2, loc, upVector, m_widthInTexture)
      } else {
        this.offsetY(pc3, pc1, pc2, loc, upVector, m_widthInTexture)
      }
    }
    if (do32) {
      if (xpSign(v1, v3) === -1) {
        this.offsetY(pc3, pc2, pc1, loc, upVector, m_widthInTexture)
      } else {
        this.offsetY(pc2, pc3, pc1, loc, upVector, m_widthInTexture)
      }
    }

    resetEnds(roads.pc)

    if (this.m_numRoads >= this.m_maxRoadSegments) return false
    this.addPiece(index1, THREE_WAY_Y, loc, loc.plus(teeVector)).m_pt1.count = -3

    return true
  }

  /** Offsets the points coming into a 3 way intersection so that they move to the join points of the 3 way intersection. */
  offset3Way(pc1: TRoadPt, pc2: TRoadPt, pc3: TRoadPt, loc: Vector2, upVector: Vector2, teeVector: Vector2, widthInTexture: number): void {
    pc1.loc.set(loc.minus(upVector))
    pc2.loc.set(loc.plus(upVector))
    pc3.loc.set(loc.plus(teeVector))

    // Adjust the top & bottoms, so they merge smoothly into the tee.
    const rightTee = rightOf(upVector, teeVector, widthInTexture)
    setTopAndBottom(pc1, rightTee, crossZ(upVector, pc1.top.minus(pc1.loc)) > 0)
    setTopAndBottom(pc2, rightTee, crossZ(upVector, pc2.top.minus(pc2.loc)) > 0)
    setTopAndBottom(pc3, upVector.times(widthInTexture), crossZ(rightTee, pc3.top.minus(pc3.loc)) < 0)
  }

  /** The same for a slanted tee. */
  offsetH(pc1: TRoadPt, pc2: TRoadPt, pc3: TRoadPt, loc: Vector2, upVector: Vector2, teeVector: Vector2, flip: boolean, mirror: boolean, widthInTexture: number): void {
    if (flip !== mirror) {
      pc1.loc.set(loc.minus(upVector.times(fround(2.05))))
      pc2.loc.set(loc.plus(upVector.times(fround(0.46))))
    } else {
      pc1.loc.set(loc.minus(upVector.times(fround(0.46))))
      pc2.loc.set(loc.plus(upVector.times(fround(2.05))))
    }

    // Adjust the top & bottoms, so they merge smoothly into the tee.
    const rightTee = rightOf(upVector, teeVector, widthInTexture)
    setTopAndBottom(pc1, rightTee, crossZ(upVector, pc1.top.minus(pc1.loc)) > 0)
    setTopAndBottom(pc2, rightTee, crossZ(upVector, pc2.top.minus(pc2.loc)) > 0)

    const arm = teeVector.clone()
    if (flip) {
      arm.Rotate(fround(PI / 4))
    } else {
      arm.Rotate(fround(-PI / 4))
    }
    const armNormal = leftOf(arm)
    armNormal.timesEquals(widthInTexture)

    pc3.loc.plusEquals(arm.times(fround(2.1)))
    setTopAndBottom(pc3, armNormal, xpSign(arm, pc3.top.minus(loc)) === 1)
  }

  /** The same for a Y. */
  offsetY(pc1: TRoadPt, pc2: TRoadPt, pc3: TRoadPt, loc: Vector2, upVector: Vector2, widthInTexture: number): void {
    const up = upVector.times(fround(0.55))
    pc3.loc.plusEquals(up)
    pc3.top.plusEquals(up)
    pc3.bottom.plusEquals(up)

    // Adjust the bottom, so they merge smoothly into the tee.
    const leg = (pc: TRoadPt, angle: number): void => {
      const arm = upVector.clone()
      arm.Rotate(angle)
      const armNormal = leftOf(arm)
      armNormal.timesEquals(widthInTexture)
      pc.loc.plusEquals(arm.times(fround(1.1)))
      setTopAndBottom(pc, armNormal, xpSign(arm, pc.top.minus(loc)) === 1)
    }
    leg(pc2, fround(fround(3 * PI) / 4))
    leg(pc1, fround(fround(-3 * PI) / 4))
  }

  /** Offsets the points coming into a 4 way intersection so that they move to the join points of the 4 way intersection. */
  offset4Way(pc1: TRoadPt, pc2: TRoadPt, pc3: TRoadPt, pr3: TRoadPt, pc4: TRoadPt, loc: Vector2, alignVector: Vector2, widthInTexture: number): void {
    pc1.loc.set(loc.minus(alignVector))
    pc2.loc.set(loc.plus(alignVector))

    const v3 = pr3.loc.minus(loc)
    let angle = fround(PI / 2) // 90 degrees.
    if (crossZ(alignVector, v3) < 0) angle = -angle
    const teeVector = alignVector.clone()
    teeVector.Rotate(angle)
    pc3.loc.set(loc.plus(teeVector))
    pc4.loc.set(loc.minus(teeVector))

    const realTee = alignVector.clone()
    realTee.Rotate(fround(PI / 2))
    realTee.timesEquals(widthInTexture)

    // Fix up the top & bottom points.
    setTopAndBottom(pc1, realTee, crossZ(alignVector, pc1.top.minus(pc1.loc)) > 0)
    setTopAndBottom(pc2, realTee, crossZ(alignVector, pc2.top.minus(pc2.loc)) > 0)

    const align = alignVector.times(widthInTexture)
    setTopAndBottom(pc3, align, crossZ(realTee, pc3.top.minus(pc3.loc)) < 0)
    setTopAndBottom(pc4, align, crossZ(realTee, pc4.top.minus(pc4.loc)) < 0)

    resetEnds([pc1, pc2, pc3, pc4])
  }

  /** Inserts a 4 way intersection. */
  insert4Way(loc: Vector2, index1: number, scale: number): void {
    const roads = this.roadsAt(loc, index1, 4)
    if (roads === null) return
    const { pr, pc } = roads
    const v = pr.map(pr => directionFrom(loc, pr))

    // The most negative dot product is the pair that is heading most opposite each other.
    let curPair = [0, 1, 2, 3] as const as readonly [number, number, number, number]
    let curDot = Vector2.Dot_Product(v[0]!, v[1]!)
    // the pair, then the two others in the order in which offset4Way gets them
    for (const pair of [[0, 2, 1, 3], [0, 3, 2, 1], [1, 2, 0, 3], [1, 3, 0, 2], [2, 3, 0, 1]] as const) {
      const dot = Vector2.Dot_Product(v[pair[0]]!, v[pair[1]]!)
      if (dot < curDot) {
        curPair = pair
        curDot = dot
      }
    }
    const [a, b, c, d] = curPair

    const alignVector = v[b]!.minus(v[a]!)
    alignVector.Normalize()
    alignVector.timesEquals(0.5 * scale) // we are offseting one half road width.

    this.offset4Way(pc[a]!, pc[b]!, pc[c]!, pr[c]!, pc[d]!, loc, alignVector, this.m_roads![index1]!.m_widthInTexture)
    if (alignVector.X < 0) {
      // Since the 4 way intersection is symmetrical, make it go right (pos x)
      alignVector.X = -alignVector.X
      alignVector.Y = -alignVector.Y
    }
    if (this.m_numRoads >= this.m_maxRoadSegments) return
    const road = this.addPiece(index1, FOUR_WAY, loc, loc.plus(alignVector))
    road.m_widthInTexture = TEE_WIDTH_ADJUSTMENT // It is symmetrical.
    road.m_pt1.count = -4
  }

  /** Inserts Tee intersections at 3 way intersections. */
  insertTeeIntersections(): void {
    // Insert the tees.
    const numRoadSegments = this.m_numRoads
    for (let i = 0; i < numRoadSegments; i++) {
      const road = this.m_roads![i]!
      if (road.m_type !== SEGMENT) {
        continue
      }
      if (road.m_pt1.count === 2) {
        this.insertTee(road.m_pt1.loc.clone(), i, road.m_scale)
      }
      if (road.m_pt2.count === 2) {
        this.insertTee(road.m_pt2.loc.clone(), i, road.m_scale)
      }
      if (road.m_pt1.count === 3) {
        this.insert4Way(road.m_pt1.loc.clone(), i, road.m_scale)
      }
      if (road.m_pt2.count === 3) {
        this.insert4Way(road.m_pt2.loc.clone(), i, road.m_scale)
      }
    }
  }

  /** Inserts curved segments along connected segments. */
  insertCurveSegments(): void {
    const m_roads = this.m_roads!
    // Insert the curve segments.
    const numRoadSegments = this.m_numRoads
    let segmentStartIndex = -1
    for (let i = 0; i < numRoadSegments; i++) {
      if (i < numRoadSegments - 1 && m_roads[i]!.m_pt1.loc.equals(m_roads[i + 1]!.m_pt2.loc)) {
        if (m_roads[i + 1]!.m_pt2.count === 1 && m_roads[i]!.m_pt1.count === 1) {
          this.insertCurveSegmentAt(i, i + 1)
          if (segmentStartIndex < 0) {
            segmentStartIndex = i
          }
        }
      } else if (segmentStartIndex >= 0) {
        if (m_roads[i]!.m_pt1.loc.equals(m_roads[segmentStartIndex]!.m_pt2.loc)) {
          if (m_roads[segmentStartIndex]!.m_pt2.count === 1 && m_roads[i]!.m_pt1.count === 1) {
            this.insertCurveSegmentAt(i, segmentStartIndex)
          }
        }
        segmentStartIndex = -1
      }
    }
  }

  /** Finds a road segment of different type && sets the join vector. */
  findCrossTypeJoinVector(loc: Vector2, joinVector: Vector2, uniqueID: number): number {
    for (let i = 0; i < this.m_numRoads; i++) {
      const road = this.m_roads![i]!
      // we only want different road types.
      if (road.m_uniqueID === uniqueID) continue
      // Only join to straight line segments.
      if (road.m_type !== SEGMENT) continue
      const loc1 = road.m_pt1.loc
      const loc2 = road.m_pt2.loc
      const bounds = new Region2D()
      const half = fround(road.m_scale / 2)
      bounds.lo.x = fround(Math.min(loc1.X, loc2.X) - half)
      bounds.lo.y = fround(Math.min(loc1.Y, loc2.Y) - half)
      bounds.hi.x = fround(Math.max(loc1.X, loc2.X) + half)
      bounds.hi.y = fround(Math.max(loc1.Y, loc2.Y) + half)
      if (loc.X >= bounds.lo.x && loc.Y >= bounds.lo.y && loc.X <= bounds.hi.x && loc.Y <= bounds.hi.y) {
        const roadLine = new LineSegClass(flat(loc1), flat(loc2))
        const vLoc = flat(loc)
        const ptOnLine = roadLine.Find_Point_Closest_To(vLoc)
        const dist = Vector3.Distance(ptOnLine, vLoc)
        if (dist < fround(road.m_scale * fround(0.55))) {
          const roadVec = loc2.minus(loc1)
          if (xpSign(roadVec, joinVector) === 1) {
            roadVec.Rotate(fround(PI / 2))
          } else {
            roadVec.Rotate(fround(-PI / 2))
          }
          joinVector.set(roadVec)
          return road.m_uniqueID
        }
      }
    }
    return 0
  }

  /** Adjusts the stacking order. */
  adjustStacking(topUniqueID: number, bottomUniqueID: number): void {
    const top = this.m_roadTypes.find(road => road.getUniqueID() === topUniqueID)
    if (!top) return
    const bottom = this.m_roadTypes.find(road => road.getUniqueID() === bottomUniqueID)
    if (!bottom) return

    if (top.getStacking() > bottom.getStacking()) {
      return // It's already on top.
    }
    const newStacking = bottom.getStacking()
    for (const road of this.m_roadTypes) {
      if (road.getStacking() > newStacking) {
        road.setStacking(road.getStacking() + 1)
      }
    }
    top.setStacking(newStacking + 1)
  }

  /** Inserts alpha blend type joins at open ends. */
  insertCrossTypeJoins(): void {
    const numRoadSegments = this.m_numRoads
    for (let i = 0; i < numRoadSegments; i++) {
      const road = this.m_roads![i]!
      let loc1: Vector2
      let loc2: Vector2
      let isPt1 = false
      if (road.m_pt2.count === 0 && road.m_pt2.isJoin) {
        loc1 = road.m_pt2.loc.clone()
        loc2 = road.m_pt1.loc.clone()
      } else if (road.m_pt1.count === 0 && road.m_pt1.isJoin) {
        loc1 = road.m_pt1.loc.clone()
        loc2 = road.m_pt2.loc.clone()
        isPt1 = true
      } else {
        continue
      }

      const roadVector = loc2.minus(loc1)
      roadVector.Normalize()
      const joinVector = roadVector.clone()
      const otherID = this.findCrossTypeJoinVector(loc1, joinVector, road.m_uniqueID)
      if (!otherID) {
        joinVector.timesEquals(100)
      }
      const roadNormal = leftOf(roadVector)
      const joinNormal = leftOf(joinVector)

      const halfRoad = roadNormal.times(road.m_scale).times(road.m_widthInTexture).dividedBy(2)

      const roadLine = new LineSegClass(flat(loc1.plus(halfRoad)), flat(loc2.plus(halfRoad)))
      const vLoc1 = flat(loc1)
      const joinLine = new LineSegClass(vLoc1, flat(joinNormal).plus(vLoc1))
      const pInt1 = new Vector3()
      const pInt2 = new Vector3()

      // The far end of a road has its top and bottom the other way round.
      let top = road.m_pt1.top.clone()
      if (joinLine.Find_Intersection(roadLine, pInt1, nu, pInt2, nu)) {
        const end = isPt1 ? road.m_pt1.top : road.m_pt2.bottom
        end.Set(pInt1.X, pInt1.Y)
        top = end.clone()
      }
      roadLine.Set(flat(loc1.minus(halfRoad)), flat(loc2.minus(halfRoad)))
      let bottom = road.m_pt1.bottom.clone()
      if (joinLine.Find_Intersection(roadLine, pInt1, nu, pInt2, nu)) {
        const end = isPt1 ? road.m_pt1.bottom : road.m_pt2.top
        end.Set(pInt1.X, pInt1.Y)
        bottom = end.clone()
      }

      bottom = bottom.minus(top)
      const scaleAdjustment = fround(bottom.Length() / fround(road.m_scale * road.m_widthInTexture))
      if (otherID) {
        this.adjustStacking(road.m_uniqueID, otherID)
      }
      if (this.m_numRoads >= this.m_maxRoadSegments) return
      const join = this.addPiece(i, ALPHA_JOIN, loc1, loc1.plus(joinVector))
      join.m_widthInTexture = fround(road.m_scale * scaleAdjustment)
      join.m_pt1.count = 0
    }
  }

  /** Adjusts the end points to create a smooth miter join between road segments. */
  miter(ndx1: number, ndx2: number): void {
    // adjust a mitered join.  jba.
    const { m_pt1: from1, m_pt2: to1 } = this.m_roads![ndx1]!
    const { m_pt1: from2, m_pt2: to2 } = this.m_roads![ndx2]!
    const pInt1 = new Vector3()
    const pInt2 = new Vector3()
    for (const side of ['top', 'bottom'] as const) {
      const offsetLine1 = new LineSegClass(flat(from1[side]), flat(to1[side]))
      const offsetLine2 = new LineSegClass(flat(from2[side]), flat(to2[side]))
      if (offsetLine1.Find_Intersection(offsetLine2, pInt1, nu, pInt2, nu)) {
        to2[side].Set(pInt1.X, pInt1.Y)
        from1[side].Set(pInt1.X, pInt1.Y)
      }
    }
  }

  /** Insertes curves at the corner of 2 segments. */
  insertCurveSegmentAt(ndx1: number, ndx2: number): void {
    const road1 = this.m_roads![ndx1]!
    const road2 = this.m_roads![ndx2]!
    const DOT_LIMIT = 0.5 // If the dot product of the new line is less than this, abort.
    const radius = fround(road1.m_curveRadius * road1.m_scale)
    const originalPt = road1.m_pt1.loc.clone()
    // we got a segment.
    const line1 = new LineSegClass(flat(road1.m_pt1.loc), flat(road1.m_pt2.loc))
    const line2 = new LineSegClass(flat(road2.m_pt1.loc), flat(road2.m_pt2.loc))

    if (road1.m_uniqueID !== road2.m_uniqueID) {
      return
    }
    const curSin = Vector3.Dot_Product(line1.Get_Dir(), line2.Get_Dir())
    const xpdct = Vector3.Cross_Product_Z(line1.Get_Dir(), line2.Get_Dir())
    let pr1: Vector2, pr2: Vector2, pr3: Vector2, pr4: Vector2
    if (xpdct > 0) {
      pr1 = road1.m_pt1.loc
      pr2 = road1.m_pt2.loc
      pr3 = road2.m_pt1.loc
      pr4 = road2.m_pt2.loc
    } else {
      pr4 = road1.m_pt1.loc
      pr3 = road1.m_pt2.loc
      pr2 = road2.m_pt1.loc
      pr1 = road2.m_pt2.loc
      line1.Set(flat(pr1), flat(pr2))
      line2.Set(flat(pr3), flat(pr4))
    }
    const angle30 = fround(PI / 6)
    const count = fround(WWMath.Acos(curSin) / angle30) // number of 30 degree steps.
    if (count < 0.9 || road1.m_pt1.isAngled) {
      this.miter(ndx1, ndx2)
      return
    }

    const offset1 = line1.Get_Dir().times(radius)
    const offset2 = line2.Get_Dir().times(radius)
    offset1.Rotate_Z(fround(-PI / 2))
    offset2.Rotate_Z(fround(-PI / 2))

    const offsetLine1 = new LineSegClass(flat(pr1).plus(offset1), flat(pr2).plus(offset1))
    const offsetLine2 = new LineSegClass(flat(pr3).plus(offset2), flat(pr4).plus(offset2))
    const pInt1 = new Vector3()
    const pInt2 = new Vector3()
    const pInt3 = new Vector3()
    const pInt4 = new Vector3()
    if (!offsetLine1.Find_Intersection(offsetLine2, pInt1, nu, pInt2, nu)) return

    road2.m_pt2.last = true
    const cross1 = new LineSegClass(pInt1, pInt1.minus(offset2))
    const cross2 = new LineSegClass(pInt1, pInt1.minus(offset1))
    cross1.Find_Intersection(line2, pInt1, nu, pInt2, nu)
    cross2.Find_Intersection(line1, pInt3, nu, pInt4, nu)
    // Make sure the lines didn't clip out of existence.
    if (Vector3.Dot_Product(line2.Get_Dir(), pInt1.minus(flat(pr3))) < DOT_LIMIT || Vector3.Dot_Product(line1.Get_Dir(), flat(pr2).minus(pInt3)) < DOT_LIMIT) {
      pr1.set(originalPt)
      pr4.set(originalPt)
      this.miter(ndx1, ndx2)
      return
    }
    pr4.Set(pInt1.X, pInt1.Y)
    const angle = -angle30 // -30 degrees.
    const pt2 = pr4.clone()
    const direction = pr3.minus(pt2)
    // offset = normal of the vector from pt1 to pt2.
    const centerOfCurve = leftOf(direction)
    centerOfCurve.Normalize()
    centerOfCurve.timesEquals(radius)
    centerOfCurve.plusEquals(pt2)

    /** False if there is no more room. */
    const addCurve = (loc1: Vector2, loc2: Vector2): boolean => {
      if (this.m_numRoads >= this.m_maxRoadSegments) return false
      this.addPiece(ndx1, CURVE, loc1, loc2).m_curveRadius = road1.m_curveRadius
      return true
    }

    this.rotateAbout(pt2, centerOfCurve, angle)
    direction.Rotate(angle)
    if (!addCurve(pt2, pt2.plus(direction))) return
    if (count > 2) {
      for (let i = 2; i < count; i++) {
        // offset = normal of the vector from pt1 to pt2.
        direction.Rotate(angle)
        this.rotateAbout(pt2, centerOfCurve, angle)
        if (!addCurve(pt2, pt2.plus(direction))) return
      }
    }

    pr1.Set(pInt3.X, pInt3.Y)

    road1.m_pt1.last = true
    if (count > 1) {
      pt2.set(pr1)
      direction.set(pr1.plus(pr1).minus(pr2).minus(pt2))
      if (!addCurve(pt2, pt2.plus(direction))) return
    }

    // Recalculate top & bottom.
    const setEnd = (road: RoadSegment, end: TRoadPt): void => {
      const roadNormal = leftOf(road.m_pt2.loc.minus(road.m_pt1.loc))
      roadNormal.Normalize()
      roadNormal.timesEquals(fround(fround(road.m_scale * road.m_widthInTexture) / 2))
      setTopAndBottom(end, roadNormal, true)
    }
    setEnd(road1, road1.m_pt1)
    setEnd(road2, road2.m_pt2)
  }

  /** Rotates ptP about center. */
  rotateAbout(ptP: Vector2, center: Vector2, angle: number): void {
    const offset = ptP.minus(center)
    const orgOffset = offset.clone()
    offset.Rotate(angle)
    ptP.plusEquals(offset.minus(orgOffset))
  }

  /** Frees the index and vertex buffers. */
  freeRoadBuffers(): void {
    this.freeWholeRoads()
    this.m_roads = null
    for (const road of this.m_roadTypes) road.destroy()
    this.m_roadTypes = []
  }

  /** Allocates the index and vertex buffers. */
  allocateRoadBuffers(): void {
    const TheGlobalData = G.TheWritableGlobalData!

    // save data for max limits
    this.m_maxRoadSegments = TheGlobalData.m_maxRoadSegments
    this.m_maxRoadVertex = TheGlobalData.m_maxRoadVertex
    this.m_maxRoadIndex = TheGlobalData.m_maxRoadIndex
    let roads = 0
    for (let road = G.TheTerrainRoads!.firstRoad(); road; road = G.TheTerrainRoads!.nextRoad(road)) roads++
    this.m_maxRoadTypes = Math.max(TheGlobalData.m_maxRoadTypes, roads) + 4 // A mod can have more kinds than the C++ has room for, and some were not drawn.

    this.m_curNumRoadVertices = 0
    this.m_curNumRoadIndices = 0
    this.m_roads = Array.from({ length: this.m_maxRoadSegments }, () => new RoadSegment())
    this.m_roadTypes = Array.from({ length: this.m_maxRoadTypes }, () => new RoadType())

    // load roads from INI
    let i = 0
    for (let road = G.TheTerrainRoads!.firstRoad(); road; road = G.TheTerrainRoads!.nextRoad(road)) {
      // get a path to the texture file
      if (i < this.m_maxRoadTypes) {
        const id = road.getID()
        this.m_roadTypes[i++]!.loadTexture(road.getTexture(), id)
        if (this.m_maxUID < id) this.m_maxUID = id
      }
    }

    while (i < this.m_maxRoadTypes && this.m_roadTypes[i]!.isAutoLoaded()) {
      this.m_roadTypes[i++]!.loadTestTexture()
    }
    this.m_curOpenRoad = i

    this.m_initialized = true
  }

  /** Removes all roads. */
  clearAllRoads(): void {
    this.freeWholeRoads()
    if (this.m_roads) {
      for (let i = 0; i < this.m_numRoads; i++) {
        this.m_roads[i]!.SetIndexBuffer(null, 0)
        this.m_roads[i]!.SetVertexBuffer(null, 0)
      }
    }
    this.m_numRoads = 0
    for (const road of this.m_roadTypes) {
      road.setStacking(0) // Reset stacking orders
      road.setNumVertices(0)
      road.setNumIndices(0)
    }
  }

  /** Sets the height map. */
  setMap(pMap: WorldHeightMap | null): void {
    pMap?.Add_Ref()
    this.m_map?.Release_Ref()
    this.m_map = pMap
  }

  /** Loads the roads from the map objects. */
  loadRoads(): void {
    if (!this.m_initialized) {
      return
    }
    // Free any existing road segments.
    this.clearAllRoads()
    this.makeRoom()
    this.addMapObjects()
    this.updateCountsAndFlags()
    this.insertTeeIntersections()
    this.insertCurveSegments()
    this.insertCrossTypeJoins()
    this.preloadRoadsInVertexAndIndexBuffers()
    this.m_updateBuffers = true
  }

  /**
   * Updates the diffuse lighting in the buffers. The C++ does so at once, for each cell of the ground that a new building lowers. Here it waits until the buffers are loaded: before that nobody
   * looks at it.
   */
  updateLighting(): void {
    // m_roads is freed while the player is in another window, and then somebody may flatten the terrain.
    if (!this.m_roads) {
      return
    }
    this.m_updateLight = true
    this.m_updateBuffers = true
  }

  /** Notifies that the camera moved: sets the flag to reload the vertex buffer. */
  updateCenter(): void {
    this.m_updateBuffers = true
  }

  /** Draws the roads.  Uses terrain bounds for culling. */
  drawRoads(
    camera: CameraClass, cloudTexture: TextureClass | null, noiseTexture: TextureClass | null, wireframe: boolean, minX: number, maxX: number, minY: number, maxY: number,
    pDynamicLights: readonly LightClass[] | null,
  ): void {
    const bounds = new IRegion2D()
    bounds.lo.x = minX * MAP_XY_FACTOR
    bounds.hi.x = maxX * MAP_XY_FACTOR
    bounds.lo.y = minY * MAP_XY_FACTOR
    bounds.hi.y = maxY * MAP_XY_FACTOR

    let maxStacking = 0
    for (const road of this.m_roadTypes) {
      if (road.getStacking() > maxStacking) {
        maxStacking = road.getStacking()
      }
    }
    let st: W3DShaderManager_ShaderTypes = W3DShaderManager_ShaderTypes.ST_ROAD_BASE // set default shader
    if (cloudTexture) {
      st = W3DShaderManager_ShaderTypes.ST_ROAD_BASE_NOISE1
      if (noiseTexture) st = W3DShaderManager_ShaderTypes.ST_ROAD_BASE_NOISE12
    } else if (noiseTexture) st = W3DShaderManager_ShaderTypes.ST_ROAD_BASE_NOISE2

    // Find number of passes required to render current shader
    const devicePasses = W3DShaderManager.getShaderPasses(st)

    W3DShaderManager.setTexture(1, cloudTexture) // cloud
    W3DShaderManager.setTexture(2, noiseTexture) // noise/lightmap

    let loadBuffers = false
    const wholeRoads = Crate.ground ? this.getWholeRoads() : null
    if (this.m_updateBuffers && !wholeRoads) {
      if (this.visibilityChanged(bounds)) {
        loadBuffers = true
        // Segments come before the joins, and those of one kind in their order. The C++ walks through all roads for each kind of each type.
        this.m_visibleRoads = this.m_roads!.slice(0, this.m_numRoads).filter(road => road.m_visible && road.m_type >= SEGMENT && road.m_type < NUM_JOINS).sort((a, b) => a.m_type - b.m_type)
      }
    }
    this.m_updateBuffers = false

    for (let stacking = 0; stacking <= maxStacking; stacking++) {
      for (let i = 0; i < this.m_maxRoadTypes; i++) {
        const road = this.m_roadTypes[i]!
        if (stacking !== road.getStacking()) {
          continue
        }
        this.m_curUniqueID = road.getUniqueID()
        this.m_curRoadType = i
        if (loadBuffers) this.loadRoadsInVertexAndIndexBuffers()
        const pieces = wholeRoads ? wholeRoads.filter(whole => whole.uniqueID === road.getUniqueID()) : [{ vb: road.getVB(), ib: road.getIB(), numVertices: road.getNumVertices(), numIndices: road.getNumIndices() }]
        for (const piece of pieces) {
          if (piece.numIndices === 0) continue
          road.applyTexture(piece)
          if (wireframe) {
            DX8Wrapper.Set_Texture(0, null)
          }
          for (let pass = 0; pass < devicePasses; pass++) {
            if (!wireframe) W3DShaderManager.setShader(st, pass)
            // Draw all this road type.
            DX8Wrapper.Draw_Triangles_unsignedshort_unsignedshort_unsignedshort_unsignedshort(0, piece.numIndices / 3, 0, piece.numVertices)
          }

          if (!wireframe) W3DShaderManager.resetShader(st) // shader was applied at least once?
        }
      }
    }

    this.m_curRoadType = 0
  }
}

/** From loc to the end of a road, of length 1. */
function directionFrom(loc: Vector2, pr: TRoadPt): Vector2 {
  const v = pr.loc.minus(loc)
  v.Normalize()
  return v
}

/** The ends that an intersection has taken. */
function resetEnds(pcs: readonly TRoadPt[]): void {
  for (const pc of pcs) {
    pc.last = true
    pc.count = 0
  }
}

/** top = loc + normal, bottom = loc - normal, or the other way round. */
function setTopAndBottom(pc: TRoadPt, normal: Vector2, topIsPlus: boolean): void {
  const plus = pc.loc.plus(normal)
  const minus = pc.loc.minus(normal)
  pc.top.set(topIsPlus ? plus : minus)
  pc.bottom.set(topIsPlus ? minus : plus)
}

/** The arm of a tee, as wide as the road. Make sure the t vector goes right with respect to the up vector. */
function rightOf(upVector: Vector2, teeVector: Vector2, widthInTexture: number): Vector2 {
  const rightTee = crossZ(upVector, teeVector) < 0 ? teeVector.negated() : teeVector.clone()
  return rightTee.timesEquals(widthInTexture)
}

/** Whether b and c lie on both sides of a, and both behind it, so that they could be the legs of a Y. */
function areLegs(a: Vector2, b: Vector2, c: Vector2): boolean {
  const sb = xpSign(a, b)
  const sc = xpSign(a, c)
  if (sb === sc || sb + sc !== 0) return false
  const a_90 = leftOf(a)
  return xpSign(a_90, b) === 1 && xpSign(a_90, c) === 1
}
