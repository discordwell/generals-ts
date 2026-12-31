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

// Translated to TypeScript and changed: W3DVolumetricShadow.cpp and W3DVolumetricShadow.h. TheW3DVolumetricShadowManager is in G.
//
// What is done in another way than in Electronic Arts' code, with the same shadows:
// - A silhouette is needed only until its volume is built, so all share one. It has room for every edge of the mesh, as in the reference: the original writes behind its end.
// - constructVolume and constructVolumeVB build the volume with the same lines (buildVolume). As in the reference the edges that follow each other are found through a list
//   for each vertex, and not by a search through all edges.
// - The volumes of meshes that turn are drawn together, in world space, as in the reference. In the original each has two draws.
// - The neighbors of a polygon are looked for among the polygons that share a vertex with it, and not among all.
// - A volume that has no room in the static buffers is drawn with the moving ones. In the original it has no shadow.
// - What a shadow keeps for each mesh it has for as many meshes as there are, and not for 160.
// Left out: shadows of the terrain (DO_TERRAIN_SHADOW_VOLUMES), of ShdMeshClass, which the game does not load, and what only debug builds draw and count.

import {
  AABoxClass, type Bool, CastResultStruct, CollisionMath, CollisionMath_OverlapType, D3D_OK, D3DBLEND_DESTCOLOR, D3DBLEND_ONE, D3DBLEND_ZERO, D3DCMP_ALWAYS,
  D3DCMP_GREATEREQUAL, D3DCMP_LESSEQUAL, D3DCMP_NOTEQUAL, D3DCULL_CCW, D3DCULL_CW, D3DFMT_INDEX16, D3DFVF_DIFFUSE, D3DFVF_XYZ, D3DFVF_XYZRHW, D3DLOCK_DISCARD,
  D3DLOCK_NOOVERWRITE, D3DPMISCCAPS_COLORWRITEENABLE, D3DPOINTER, D3DPOOL_DEFAULT, D3DPT_TRIANGLELIST, D3DPT_TRIANGLESTRIP, D3DRS_ALPHABLENDENABLE, D3DRS_ALPHATESTENABLE,
  D3DRS_COLORWRITEENABLE, D3DRS_CULLMODE, D3DRS_DESTBLEND, D3DRS_FOGENABLE, D3DRS_LIGHTING, D3DRS_SHADEMODE, D3DRS_SRCBLEND, D3DRS_STENCILENABLE, D3DRS_STENCILFAIL,
  D3DRS_STENCILFUNC, D3DRS_STENCILMASK, D3DRS_STENCILPASS, D3DRS_STENCILREF, D3DRS_STENCILWRITEMASK, D3DRS_STENCILZFAIL, D3DRS_ZENABLE, D3DRS_ZFUNC, D3DRS_ZWRITEENABLE,
  D3DSHADE_FLAT, D3DSHADE_GOURAUD, D3DSTENCILOP_DECRSAT, D3DSTENCILOP_INCR, D3DSTENCILOP_KEEP, D3DTA_DIFFUSE, D3DTA_TEXTURE, D3DTOP_DISABLE, D3DTOP_SELECTARG2, D3DTS_WORLD,
  D3DTSS_ALPHAOP, D3DTSS_COLORARG1, D3DTSS_COLORARG2, D3DTSS_COLOROP, D3DTSS_TEXCOORDINDEX, D3DUSAGE_DYNAMIC, D3DUSAGE_WRITEONLY, type Drawable, DX8Wrapper, FAILED, G,
  type HLodClass, type IDirect3DDevice8, type IDirect3DIndexBuffer8, type IDirect3DVertexBuffer8, IndexBufferClass_AppendLockClass, type Int, KindOfType, LineSegClass,
  MAP_XY_FACTOR, Matrix4x4, type Matrix3D, MAX_SHADOW_LIGHTS, type MeshClass, PI, projectBoxCorners, RayCollisionTestClass, type Real, REAL_TO_INT_CEIL, ref, RefCountClass,
  type RenderObjClass, RenderObjClass_CLASSID_HLOD, RenderObjClass_CLASSID_MESH, ShaderClass, Shadow, type Shadow_ShadowTypeInfo, SphereClass, toLower, Vector3,
  VertexBufferClass_AppendLockClass, VertexMaterialClass, VertexMaterialClass_PresetType, W3DBufferManager, W3DBufferManager_VBM_FVF_TYPES,
  type W3DBufferManager_W3DIndexBufferSlot, W3DBufferManager_W3DRenderTask, type W3DBufferManager_W3DVertexBufferSlot, W3DShadowFile,
} from './all.ts'
import { FlagsType } from '../formats/w3d_file.ts'
import { gm_asin, gm_cos, gm_tan } from './gamemath.ts'

const fround = Math.fround

/** number of meshes allowed in animated hierarchy (must be <256 since index is a byte). */
const MAX_SHADOW_CASTER_MESHES = 160
/** flag indicating a dynamic shadow caster (animated mesh). */
const SHADOW_DYNAMIC = 0x1
const MAX_SHADOW_VOLUME_VERTS = 16384

// when the change in angle from the object to the light source
// (represented in degrees in the first number below)
// is large enough the shadow info will be reconstructed
const cosAngleToCare = fround(gm_cos((0.2 * PI) / 180))
/** amount to extend shadow volume beyond what's required to hit ground. */
const SHADOW_EXTRUSION_BUFFER = fround(0.1)
const AIRBORNE_UNIT_GROUND_DELTA = 2
/** amount shadow can extend beyond the objects normal bounding sphere */
const MAX_SHADOW_LENGTH_SCALE_FACTOR = 1
/** scales MAX_SHADOW_LENGTH_SCALE_FACTOR a little more for flying units */
const MAX_SHADOW_LENGTH_EXTRA_AIRBORNE_SCALE_FACTOR = 1.5
/** maximum length of a shadow extrusion - assumed as 512x512 cell map for now. */
const MAX_EXTRUSION_LENGTH = 512 * MAP_XY_FACTOR
/** maximum amount that shadow can reach below object base (z-position) before we clamp it's length to reduce artifacts. */
const MAX_SHADOW_EXTRUSION_UNDER_OBJECT_BEFORE_CLAMP = 5
/** stepsize along ray used to find lowest point on terrain within shadow's reach. */
const SHADOW_SAMPLING_INTERVAL = MAP_XY_FACTOR * 2
/** for objects that are right on a cliff edge, clamp light angle to cast a nearly vertical shadow. */
const OVERHANGING_OBJECT_CLAMP_ANGLE = fround(fround(80 / 180) * PI)

/** sizeof(SHADOW_DYNAMIC_VOLUME_VERTEX): x,y,z */
const SHADOW_DYNAMIC_VOLUME_VERTEX = 12
const SHADOW_DYNAMIC_VOLUME_FVF = D3DFVF_XYZ
// As large as indices of 16 bits allow, as in the reference: the original has 4096 and 8192, and a volume that is larger has no shadow.
const SHADOW_VERTEX_SIZE = 65532
const SHADOW_INDEX_SIZE = 196608

/** Projected shadows on the ground use the same two buffers. */
export const W3DVolumetricShadowFile = {
  shadowVertexBufferD3D: null as IDirect3DVertexBuffer8 | null,
  shadowIndexBufferD3D: null as IDirect3DIndexBuffer8 | null,
  nShadowVertsInBuf: 0, // model vetices in vertex buffer
  nShadowStartBatchVertex: 0,
  nShadowIndicesInBuf: 0, // model vetices in vertex buffer
  nShadowStartBatchIndex: 0,

  // Rough bounding box around visible portion of the terrain
  // useful for quick culling
  visibleBox: new AABoxClass(),

  lastActiveVertexBuffer: null as IDirect3DVertexBuffer8 | null,

  /** Room for so many vertices behind those in the buffer, or at the start of a new one. */
  lockShadowVertices(numVerts: Int, pvVertices: D3DPOINTER): Bool {
    if (this.nShadowVertsInBuf > SHADOW_VERTEX_SIZE - numVerts) {
      if (this.shadowVertexBufferD3D!.Lock(0, numVerts * SHADOW_DYNAMIC_VOLUME_VERTEX, pvVertices, D3DLOCK_DISCARD) !== D3D_OK) return false
      this.nShadowVertsInBuf = 0
      this.nShadowStartBatchVertex = 0
      return true
    }
    return this.shadowVertexBufferD3D!.Lock(
      this.nShadowVertsInBuf * SHADOW_DYNAMIC_VOLUME_VERTEX, numVerts * SHADOW_DYNAMIC_VOLUME_VERTEX, pvVertices, D3DLOCK_NOOVERWRITE) === D3D_OK
  },
  lockShadowIndices(numIndex: Int, pvIndices: D3DPOINTER): Bool {
    if (this.nShadowIndicesInBuf > SHADOW_INDEX_SIZE - numIndex) {
      if (this.shadowIndexBufferD3D!.Lock(0, numIndex * 2, pvIndices, D3DLOCK_DISCARD) !== D3D_OK) return false
      this.nShadowIndicesInBuf = 0
      this.nShadowStartBatchIndex = 0
      return true
    }
    return this.shadowIndexBufferD3D!.Lock(this.nShadowIndicesInBuf * 2, numIndex * 2, pvIndices, D3DLOCK_NOOVERWRITE) === D3D_OK
  },
}
const V = W3DVolumetricShadowFile

const Geometry_VisibleState = {
  STATE_UNKNOWN: CollisionMath_OverlapType.BOTH, STATE_VISIBLE: CollisionMath_OverlapType.INSIDE, STATE_INVISIBLE: CollisionMath_OverlapType.OUTSIDE,
} as const

/** A simple structure to hold random geometry (vertices, polygons, etc.).  We'll use this to store shadow volumes. */
class Geometry {
  /** x,y,z of each vertex and three indices of each polygon, for dynamic volumes only. The arrays are kept while the next volume fits. */
  m_verts: Float32Array | null = null
  m_indices: Uint16Array | null = null
  /** number of polygons filled with valid data */
  m_numActivePolygon: Int = 0
  /** number of vertices filled with valid data */
  m_numActiveVertex: Int = 0
  /** geometry attribute flags - static vs. dynamic, etc. */
  m_flags: Int = 0
  /** object space bounding box of shadow volume */
  readonly m_boundingBox = new AABoxClass()
  /** object space bounding sphere of shadow volume */
  readonly m_boundingSphere = new SphereClass()
  /** flag if this geometry was visible in this frame. */
  m_visibleState: number = Geometry_VisibleState.STATE_UNKNOWN

  Create(numVertices: Int, numPolygons: Int): void {
    if (!this.m_verts || this.m_verts.length < numVertices * 3) this.m_verts = new Float32Array(((numVertices * 5) >> 2) * 3)
    if (!this.m_indices || this.m_indices.length < numPolygons * 3) this.m_indices = new Uint16Array(((numPolygons * 5) >> 2) * 3)
  }
}

/** we use nothing but triangles for geometry polygons so we have at most 3 neighbors */
const MAX_POLYGON_NEIGHBORS = 3
/** entry value for neighbor when there isn't one */
const NO_NEIGHBOR = -1

/** polygon is visible from light */
const POLY_VISIBLE = 0x01
/** this poly has been processed */
const POLY_PROCESSED = 0x02

/** NeighborEdge: index of polygon who is our neighbor, or NO_NEIGHBOR, and the two vertex indices that represent the shared edge */
const NEIGHBOR_EDGE = 3
/** PolyNeighbor: one NeighborEdge behind the other */
const POLY_NEIGHBOR = MAX_POLYGON_NEIGHBORS * NEIGHBOR_EDGE

/** The sign of a step from one corner of a triangle to another: from the first to the last it is one step back. */
const direction = (diff: Int): Int => (diff & 0x80000000) ^ ((Math.abs(diff) & 2) << 30)

const v0 = new Vector3()
const v1 = new Vector3()
const v2 = new Vector3()
const edge1 = new Vector3()
const edge2 = new Vector3()

/**
 * This class holds original mesh specific data and geometry.  The meshes stored in this class have been cleaned to remove replicated vertices and also cache mesh data
 * needed for faster silhouette computation.  A model can contain many meshes for which we need to store separate data so they can move relative to each other.
 */
class W3DShadowGeometryMesh {
  /** index of this mesh within hlod robj, or -1 if the robj is the mesh */
  readonly m_meshRobjIndex: Int
  /** array of vertices, of the mesh */
  readonly m_verts: Float32Array
  /** array of 3 vertex indices per face, of the mesh */
  readonly m_polygons: Uint16Array
  /** number of polygons in source geometry */
  readonly m_numPolygons: Int
  /** array of parent vertex indices for each vertex. */
  readonly m_parentVerts: Uint16Array
  /** array of face normals: x,y,z of each */
  m_polygonNormals: Float32Array | null = null
  /** the neighbor info indexed by polygon id: a PolyNeighbor of each */
  m_polyNeighbors: Int32Array | null = null

  constructor(mesh: MeshClass, meshRobjIndex: Int) {
    const mm = mesh.Peek_Model()
    this.m_meshRobjIndex = meshRobjIndex
    this.m_verts = mm.Get_Vertex_Array()
    this.m_polygons = mm.Get_Polygon_Array()
    this.m_numPolygons = mm.Get_Polygon_Count()

    // Find all duplicated vertices.
    const verts = this.m_verts
    const count = mm.Get_Vertex_Count()
    this.m_parentVerts = new Uint16Array(count)
    const bits = new Int32Array(verts.buffer, verts.byteOffset, verts.length)
    const mask = (4 << (32 - Math.clz32(count))) - 1
    /** The first instance of each vertex, at a place that its coordinates give or behind it. */
    const first = new Int32Array(mask + 1).fill(-1)
    for (let j = 0; j < count; j++) {
      let place = 0
      for (let c = 3 * j; c < 3 * j + 3; c++) place = Math.imul(place ^ (verts[c] === 0 ? 0 : bits[c]!), 0x9e3779b1) // 0 and -0 are the same
      place = (place ^ (place >>> 15)) & mask
      let at = first[place]!
      while (at >= 0 && !(verts[3 * at] === verts[3 * j] && verts[3 * at + 1] === verts[3 * j + 1] && verts[3 * at + 2] === verts[3 * j + 2])) {
        place = (place + 1) & mask
        at = first[place]!
      }
      if (at < 0) at = first[place] = j // first instance of new vertex
      this.m_parentVerts[j] = at
    }
  }

  GetPolygonIndex(dwPolyId: Int, corner: Int): Int { return this.m_parentVerts[this.m_polygons[3 * dwPolyId + corner]!]! }
  GetVertex(dwVertId: Int, out: Vector3): void { out.Set(this.m_verts[3 * dwVertId]!, this.m_verts[3 * dwVertId + 1]!, this.m_verts[3 * dwVertId + 2]!) }

  buildPolygonNormals(): Float32Array {
    if (this.m_polygonNormals) return this.m_polygonNormals
    const normals = new Float32Array(3 * this.m_numPolygons)
    for (let i = 0; i < this.m_numPolygons; i++) {
      // get the vertices
      this.GetVertex(this.GetPolygonIndex(i, 0), v0)
      this.GetVertex(this.GetPolygonIndex(i, 1), v1)
      this.GetVertex(this.GetPolygonIndex(i, 2), v2)

      // compute triangle normal by crossing 2 edges
      Vector3.Subtract(v1, v0, edge1)
      Vector3.Subtract(v1, v2, edge2)
      Vector3.Normalized_Cross_Product(edge2, edge1, v0)
      normals[3 * i] = v0.X
      normals[3 * i + 1] = v0.Y
      normals[3 * i + 2] = v0.Z
    }
    return this.m_polygonNormals = normals
  }

  /**
   * Whenever we set a new geometry we want to build some information about the faces in the new geometry so that we can efficienty traverse across the surface to
   * neighboring polygons
   */
  buildPolygonNeighbors(): Int32Array {
    if (this.m_polyNeighbors) return this.m_polyNeighbors
    const numPolys = this.m_numPolygons
    const normals = this.buildPolygonNormals()
    const neighbors = new Int32Array(numPolys * POLY_NEIGHBOR).fill(NO_NEIGHBOR)

    // The polygons at each vertex in their order: those at v are from[v] to from[v + 1].
    const from = new Int32Array(this.m_parentVerts.length + 2)
    const polys = new Int32Array(numPolys * 3)
    for (let i = 0; i < numPolys; i++) for (let a = 0; a < 3; a++) from[this.GetPolygonIndex(i, a) + 2]!++
    for (let v = 2; v < from.length; v++) from[v]! += from[v - 1]!
    for (let i = 0; i < numPolys; i++) for (let a = 0; a < 3; a++) polys[from[this.GetPolygonIndex(i, a) + 1]!++] = i
    /** The last polygon that has met this one. */
    const metBy = new Int32Array(numPolys).fill(-1)
    const others: Int[] = []

    const poly = [0, 0, 0] // vertex indices for this polygon
    const otherPoly = [0, 0, 0] // vertex indices for other polygon
    for (let i = 0; i < numPolys; i++) {
      // ignore our own polygon
      metBy[i] = i
      others.length = 0
      // get the indices of the three triangle points for this polygon
      for (let a = 0; a < 3; a++) {
        const v = poly[a] = this.GetPolygonIndex(i, a)
        for (let n = from[v]!; n < from[v + 1]!; n++) {
          const j = polys[n]!
          if (metBy[j] === i) continue
          metBy[j] = i
          // in their order
          let place = others.length
          for (; place > 0 && others[place - 1]! > j; place--) others[place] = others[place - 1]!
          others[place] = j
        }
      }

      // find the neighbors of this polygon
      for (const j of others) {
        // get the vertex index information for this other polygon
        for (let b = 0; b < 3; b++) otherPoly[b] = this.GetPolygonIndex(j, b)

        //
        // if 2 of the 3 vertex indices are the same then these polygons
        // are neighbors
        //
        // Also check if winding order of vertices on edge is opposite.
        // If vertices are in same order as our polygon, then it's
        // not a valid edge because the neighbor is flipped.
        let index1 = -1
        let index2 = -1
        let index1PosA = 0, index1PosB = 0 // positions of shared edge vertices in triangle list. (0,1 or 2)
        for (let a = 0; a < 3; a++) {
          for (let b = 0; b < 3; b++) {
            if (poly[a] !== otherPoly[b]) continue
            if (index1 === -1) {
              index1 = poly[a]! // record matching index1
              index1PosA = a
              index1PosB = b
            } else if (index2 === -1) {
              // Check direction of edge in each polygon.  If they are same direction skip it.
              if (direction(a - index1PosA) === direction(b - index1PosB)) continue

              // Check if the 2 polygons face in exactly opposite directions - don't allow this type of neighbor.
              const dot = normals[3 * j]! * normals[3 * i]! + normals[3 * j + 1]! * normals[3 * i + 1]! + normals[3 * j + 2]! * normals[3 * i + 2]!
              if (Math.abs(dot + 1) <= 0.01) continue

              index2 = poly[a]! // record matching index2
            } else {
              // This is the same poly facing opposite direction.
              index1 = index2 = -1
            }
          }
        }
        if (index1 === -1 || index2 === -1) continue

        //
        // the polygon j is a neighbor of our polygon i, put the j
        // index into the first free neighbor slot for polygon i
        //
        for (let slot = i * POLY_NEIGHBOR; slot < (i + 1) * POLY_NEIGHBOR; slot += NEIGHBOR_EDGE) {
          if (neighbors[slot] !== NO_NEIGHBOR) continue
          // record the neighbor index
          neighbors[slot] = j
          // record the sharded edge vertex indices
          neighbors[slot + 1] = index1
          neighbors[slot + 2] = index2
          break
        }
      }
    }
    return this.m_polyNeighbors = neighbors
  }
}

/**
 * This class will wrap any shadow casting geometry with additional data needed for efficient shadow volume generation.  The W3DVolumetricShadowManager will allocate
 * these structures and hash them for quick re-use on other models sharing the same geometry.
 */
class W3DShadowGeometry extends RefCountClass {
  /** name of model hierarchy */
  private m_namebuf = ''
  /** collection of meshes for this geometry. */
  private readonly m_meshList: W3DShadowGeometryMesh[] = []

  Get_Name(): string { return this.m_namebuf }
  Set_Name(name: string): void { this.m_namebuf = name }
  getMeshCount(): Int { return this.m_meshList.length }
  getMesh(index: Int): W3DShadowGeometryMesh { return this.m_meshList[index]! }

  /** initialize the geometry from a W3D HLOD object. */
  initFromHLOD(robj: RenderObjClass): Bool {
    const hlod = robj as HLodClass
    const top = hlod.Get_LOD_Count() - 1

    for (let i = 0; i < hlod.Get_Lod_Model_Count(top); i++) {
      const model = hlod.Peek_Lod_Model(top, i)
      if (model?.Class_ID() !== RenderObjClass_CLASSID_MESH) continue
      const mesh = model as MeshClass

      if (!castsVolume(mesh)) continue
      // CNC3 (gth) skin meshes should never cast a volumetric shadow
      if (mesh.Peek_Model().Get_Flag(FlagsType.SKIN)) continue

      if (mesh.Peek_Model().Get_Vertex_Count() > MAX_SHADOW_VOLUME_VERTS) return false // too many vertices to process
      if (this.m_meshList.length === MAX_SHADOW_CASTER_MESHES) break

      this.m_meshList.push(new W3DShadowGeometryMesh(mesh, i))
    }

    return this.m_meshList.length !== 0
  }

  /** initialize the geometry from a W3D Mesh object. */
  initFromMesh(robj: RenderObjClass): Bool {
    const mesh = robj as MeshClass
    if (!castsVolume(mesh)) return false
    if (mesh.Peek_Model().Get_Vertex_Count() > MAX_SHADOW_VOLUME_VERTS) return false // too many vertices to process
    this.m_meshList.push(new W3DShadowGeometryMesh(mesh, -1)) // robj is the mesh so no index needed.
    return true
  }
}

/** transparent meshes that don't have forced shadows will not cast volumetric shadows */
const castsVolume = (mesh: MeshClass): Bool => !(mesh.Is_Alpha() || mesh.Is_Translucent()) || mesh.Peek_Model().Get_Flag(FlagsType.CAST_SHADOW) !== 0

// ---- the silhouette and the volume that are being built

/** total number of edge indices in m_silhouetteIndex, these are pairs and therefore always a multiple of two */
let numSilhouetteIndices: Int = 0
/** silhouette vertex index list, edges occur as disjoint pairs. */
let m_silhouetteIndex = new Uint16Array(4096)
/** status flags used when processing neighbors */
let polyStatus = new Uint8Array(1024)
/** For each vertex the first edge that begins there, for each edge the next one that begins at the same vertex. */
const vertexEdge = new Int32Array(MAX_SHADOW_VOLUME_VERTS)
let nextEdge = new Int32Array(2048)
let edgeUsed = new Uint8Array(2048)

let volumeVerts = new Float32Array(3 * 8192)
let volumeIndices = new Uint16Array(6 * 2048)
let vertexCount: Int = 0
let polygonCount: Int = 0

// of buildVolume
let builtMesh: W3DShadowGeometryMesh
let lightX = 0, lightY = 0, lightZ = 0
let extrudeDistance: Real = 0

/** Adds a vertex of the silhouette and the same one moved away from the light. The result is the index of the first. */
function addExtruded(vertex: Int): Int {
  const { m_verts } = builtMesh
  const x = m_verts[3 * vertex]!, y = m_verts[3 * vertex + 1]!, z = m_verts[3 * vertex + 2]!
  const out = 3 * vertexCount
  volumeVerts[out] = x
  volumeVerts[out + 1] = y
  volumeVerts[out + 2] = z
  // take one edge point and extrude away from the light
  volumeVerts[out + 3] = fround(fround(x - lightX) * extrudeDistance) + x
  volumeVerts[out + 4] = fround(fround(y - lightY) * extrudeDistance) + y
  volumeVerts[out + 5] = fround(fround(z - lightZ) * extrudeDistance) + z
  vertexCount += 2
  return vertexCount - 2
}

/** An edge that begins at the vertex and is not in the volume yet, or -1. */
function popNextEdge(vertex: Int): Int {
  let edge = vertexEdge[vertex]!
  while (edge >= 0 && edgeUsed[edge]) edge = nextEdge[edge]!
  vertexEdge[vertex] = edge >= 0 ? nextEdge[edge]! : -1
  if (edge >= 0) edgeUsed[edge] = 1
  return edge
}

/**
 * Creates the shadow volume polygons given the information in the current silhouette and the light source position, both in object space.
 *
 * The polygon we will create for a given edge will be that edge extruded out in the direction away from the light source.  This conceptual 4 sided polygon is however
 * broken up into two triangles for storage. Edges that follow each other share their vertices.
 */
function buildVolume(geomMesh: W3DShadowGeometryMesh, lightPosObject: Vector3, shadowExtrudeDistance: Real): void {
  vertexCount = 0
  polygonCount = 0
  const numEdges = numSilhouetteIndices >> 1
  if (!numEdges) return // nothing to draw

  builtMesh = geomMesh
  lightX = lightPosObject.X
  lightY = lightPosObject.Y
  lightZ = lightPosObject.Z
  extrudeDistance = shadowExtrudeDistance
  if (volumeVerts.length < numEdges * 12) volumeVerts = new Float32Array(numEdges * 24)
  if (volumeIndices.length < numEdges * 6) volumeIndices = new Uint16Array(numEdges * 12)
  if (nextEdge.length < numEdges) {
    nextEdge = new Int32Array(numEdges * 2)
    edgeUsed = new Uint8Array(numEdges * 2)
  }
  edgeUsed.fill(0, 0, numEdges)
  for (let i = 0; i < numSilhouetteIndices; i++) vertexEdge[m_silhouetteIndex[i]!] = -1
  for (let e = numEdges - 1; e >= 0; e--) {
    const start = m_silhouetteIndex[2 * e]!
    nextEdge[e] = vertexEdge[start]!
    vertexEdge[start] = e
  }

  let edge = 0
  let firstUnused = 1
  edgeUsed[0] = 1
  // Insert the first vertex and extrusion into strip.
  let stripStartIndex = m_silhouetteIndex[0]!
  let stripStartVertex = addExtruded(stripStartIndex)
  let lastEdgeVertex2Index = stripStartVertex

  for (;;) {
    const currentEdgeEnd = m_silhouetteIndex[2 * edge + 1]!
    const connected = popNextEdge(currentEdgeEnd)
    // The last edge of a strip can wrap around to its start (forming closed cylinder/shape)
    const edgeVertex2 = connected < 0 && currentEdgeEnd === stripStartIndex ? stripStartVertex : addExtruded(currentEdgeEnd)

    // the polygon consisting of the two edge vertices and the first extruded point, and the one with the second extruded point
    const ib = 3 * polygonCount
    volumeIndices[ib] = lastEdgeVertex2Index
    volumeIndices[ib + 1] = lastEdgeVertex2Index + 1
    volumeIndices[ib + 2] = edgeVertex2
    volumeIndices[ib + 3] = edgeVertex2
    volumeIndices[ib + 4] = lastEdgeVertex2Index + 1
    volumeIndices[ib + 5] = edgeVertex2 + 1
    polygonCount += 2

    if (connected >= 0) {
      edge = connected
      lastEdgeVertex2Index = edgeVertex2
      continue
    }

    // Start a new strip with an edge that is left
    while (firstUnused < numEdges && edgeUsed[firstUnused]) firstUnused++
    if (firstUnused === numEdges) return // finished with all silhouette edges
    edge = firstUnused++
    edgeUsed[edge] = 1
    stripStartIndex = m_silhouetteIndex[2 * edge]!
    lastEdgeVertex2Index = stripStartVertex = addExtruded(stripStartIndex)
  }
}

function addSilhouetteIndices(edgeStart: Int, edgeEnd: Int): void {
  m_silhouetteIndex[numSilhouetteIndices++] = edgeStart
  m_silhouetteIndex[numSilhouetteIndices++] = edgeEnd
}

/**
 * It has been determined that the edge between "visible" and its neighbor "hidden" needs to be added to the silhouette.  We will add those two vertex indices to the
 * silhouette in the order they were specified in "visible" to assure that the constructed edge is in counter clockwise order
 */
function addSilhouetteEdge(geomMesh: W3DShadowGeometryMesh, visible: Int, hidden: Int): void {
  const neighbors = geomMesh.m_polyNeighbors!
  // which entry in the neighbor list of "visible" refers to the
  // polygon "hidden"
  let slot = visible * POLY_NEIGHBOR
  for (let i = 0; i < MAX_POLYGON_NEIGHBORS; i++) {
    if (neighbors[visible * POLY_NEIGHBOR + i * NEIGHBOR_EDGE] === hidden) {
      slot += i * NEIGHBOR_EDGE
      break
    }
  }
  const shared0 = neighbors[slot + 1]!
  const shared1 = neighbors[slot + 2]!

  // get the three vertex indices of "visible"
  const index0 = geomMesh.GetPolygonIndex(visible, 0)
  const index1 = geomMesh.GetPolygonIndex(visible, 1)
  const index2 = geomMesh.GetPolygonIndex(visible, 2)

  //
  // we know that 2 of the 3 vertex indices will be present in the edge.
  // will construct the edge as follows to ensure we have counter
  // clockwise order.  note that this assumes the vertices of the
  // polygons specified in the geometry are in counter clockwise order,
  // which they are
  //
  // 1) [ v1  Absent, v2 Present, v3 Present ] -> edge = (v2, v3)
  // 2) [ v1 Present, v2  Absent, v3 Present ] -> edge = (v3, v1)
  // 3) [ v1 Present, v2 Present, v3 Absent  ] -> edge = (v1, v2)
  //
  if (index0 !== shared0 && index0 !== shared1) addSilhouetteIndices(index1, index2)
  else if (index1 !== shared0 && index1 !== shared1) addSilhouetteIndices(index2, index0)
  else addSilhouetteIndices(index0, index1)
}

/**
 * This polygon is visible and has edges which are not connected to other polygons, these edges need to be added to the silhouette.  The edge(s) must be added in such an
 * order that we create silhouette edges in a counter clockwise order.
 */
function addNeighborlessEdges(geomMesh: W3DShadowGeometryMesh, us: Int): void {
  const neighbors = geomMesh.m_polyNeighbors!
  //
  // go through each edge, if these indices to NOT appear TOGETHER in
  // neighbor list then we must add it.
  //
  for (let i = 0; i < 3; i++) {
    // get the edge start and end vertex indices
    const edgeStart = geomMesh.GetPolygonIndex(us, i)
    const edgeEnd = geomMesh.GetPolygonIndex(us, i === 2 ? 0 : i + 1) // wraps to begging of list

    // do these two vertices appear in a neighbor list of the poly?
    let addEdge = true
    for (let slot = us * POLY_NEIGHBOR; slot < (us + 1) * POLY_NEIGHBOR && addEdge; slot += NEIGHBOR_EDGE) {
      if (neighbors[slot] === NO_NEIGHBOR) continue
      const shared0 = neighbors[slot + 1]
      const shared1 = neighbors[slot + 2]
      if ((shared0 === edgeStart && shared1 === edgeEnd) || (shared1 === edgeStart && shared0 === edgeEnd)) addEdge = false
    }

    // add the edge if no neighbors have that edge
    if (addEdge) addSilhouetteIndices(edgeStart, edgeEnd)
  }
}

/** Given a light position, and our polygon neighbor information this will build the silhouette of the object edges from the given light position */
function buildSilhouette(geomMesh: W3DShadowGeometryMesh, lightPosObject: Vector3): void {
  numSilhouetteIndices = 0
  const numPolys = geomMesh.m_numPolygons
  const neighbors = geomMesh.buildPolygonNeighbors()
  const normals = geomMesh.buildPolygonNormals()
  const { m_verts } = geomMesh
  if (m_silhouetteIndex.length < numPolys * 6) m_silhouetteIndex = new Uint16Array(numPolys * 12)
  if (polyStatus.length < numPolys) polyStatus = new Uint8Array(numPolys * 2)

  //
  // go through each of our shadow geometry polygon info and find out
  // which polys are visible from this light source and which ones are not
  //
  for (let i = 0; i < numPolys; i++) {
    //
    // find out "lightVector" to this polygon
    //
    // since our light source could be very close to the object and that
    // would change the shadow we are going to say that the light vector
    // is from the light position to one of the vertices in the polygon.
    // To be more correct we should use the center of the polygon but
    // this is a good approximation ... an ever broader approximation that
    // we could use would be the object center
    //
    const vertex = 3 * geomMesh.GetPolygonIndex(i, 0)
    const x = fround(m_verts[vertex]! - lightPosObject.X)
    const y = fround(m_verts[vertex + 1]! - lightPosObject.Y)
    const z = fround(m_verts[vertex + 2]! - lightPosObject.Z)

    //
    // dot the light vector with the normal of the polygon to see if the
    // poly is visible from this location
    //
    const dot = fround(fround(fround(x * normals[3 * i]!) + fround(y * normals[3 * i + 1]!)) + fround(z * normals[3 * i + 2]!))
    polyStatus[i] = dot < 0 ? POLY_VISIBLE : 0
  }

  //
  // check all our polys using our poly neighbors, where one poly neighbor
  // is not the same visible status as a neighbor that represents a
  // silhouette edge
  //
  for (let i = 0; i < numPolys; i++) {
    const visible = (polyStatus[i]! & POLY_VISIBLE) !== 0
    let visibleNeighborless = false

    // check our 3 potential neighbors
    for (let slot = i * POLY_NEIGHBOR; slot < (i + 1) * POLY_NEIGHBOR; slot += NEIGHBOR_EDGE) {
      const other = neighbors[slot]!
      if (other === NO_NEIGHBOR) {
        // a visible polygon that has
        // no neighbor automatically makes a silhouette edge.  Note that
        // if we have no neighbor we just record the fact that we have
        // real model end edges to add after this inner j loop;
        if (visible) visibleNeighborless = true
        continue
      }

      //
      // ignore neighbors that are marked as processed as those
      // onces have already detected edges if present
      //
      const status = polyStatus[other]!
      if (status & POLY_PROCESSED) continue

      //
      // finally, if our own visible status is different from our
      // neighbor visible status then that defines an edge we must
      // add to the silhouette.
      //
      const otherVisible = (status & POLY_VISIBLE) !== 0
      if (visible && !otherVisible) addSilhouetteEdge(geomMesh, i, other)
      else if (!visible && otherVisible) addSilhouetteEdge(geomMesh, other, i)
    }

    //
    // if this polygon is visible, add any edges that are not
    // neighbors of adjacent polygons.
    //
    if (visibleNeighborless) addNeighborlessEdges(geomMesh, i)

    //
    // this polyNeighbor is now considered "processed", any other
    // polygons that reference back to this one can ignore their
    // processing cause any edges were already detected
    //
    polyStatus[i]! |= POLY_PROCESSED
  }
}

export class W3DVolumetricShadowRenderTask extends W3DBufferManager_W3DRenderTask {
  /** main casting object to which this volume belongs. */
  readonly m_parentShadow: W3DVolumetricShadow
  /** mesh index of volume within parent to render. */
  readonly m_meshIndex: Int
  /** light index of volume within parent to render. */
  readonly m_lightIndex: Int

  constructor(parentShadow: W3DVolumetricShadow, meshIndex: Int, lightIndex: Int) {
    super()
    this.m_parentShadow = parentShadow
    this.m_meshIndex = meshIndex
    this.m_lightIndex = lightIndex
  }
}

const pvVertices = new D3DPOINTER()
const pvIndices = new D3DPOINTER()
const mWorld = new Matrix4x4(true)
const identity = new Matrix4x4(true)

// of Update, updateVolumes and updateMeshVolume
const pos = new Vector3()
const meshPos = new Vector3()
const aaBox = new AABoxClass()
const sphere = new SphereClass()
const box = new AABoxClass()
const Corners = Array.from({ length: 8 }, () => new Vector3())
const lightPosWorld = new Vector3()
const lightPosObject = new Vector3()
const objectCenter = new Vector3()
const toLight = new Vector3()
const toPrevLight = new Vector3()
const objectToWorld = new Matrix4x4()
const worldToObject = new Matrix4x4()

/** The cosine of the angle between the same row of both matrices is below cosAngleToCare. The rows can have any length: the original takes it for 1. */
function rowTurned(a: Float32Array, b: Float32Array, row: Int): Bool {
  const aX = a[row]!, aY = a[row + 1]!, aZ = a[row + 2]!
  const bX = b[row]!, bY = b[row + 1]!, bZ = b[row + 2]!
  const dot = aX * bX + aY * bY + aZ * bZ
  return dot * dot < cosAngleToCare * cosAngleToCare * (aX * aX + aY * aY + aZ * aZ) * (bX * bX + bY * bY + bZ * bZ)
}

/** check if object has a limit/clamp on shadow length and adjust light position of necessary. */
function getClampedLightPos(lightIndex: Int, shadowLengthScale: Real, out: Vector3): void {
  out.set(G.TheW3DShadowManager!.getLightPosWorld(lightIndex))
  if (!shadowLengthScale) return
  // Find light's distance from origin in xy plane
  const lightXYDistance = fround(Math.sqrt(fround(fround(out.X * out.X) + fround(out.Y * out.Y))))
  // clamped z component is higher than actual light position allows so adjust it.
  out.Z = Math.max(out.Z, fround(lightXYDistance * shadowLengthScale))
}

/** The shadow of one object: a volume for each of its meshes and each light. */
export class W3DVolumetricShadow extends Shadow {
  /** for the shadow manager list */
  m_next: W3DVolumetricShadow | null = null
  /** this is our current geometry we will derive the shadow from */
  private m_geometry: W3DShadowGeometry | null = null
  /** render object belonging to model casting shadow */
  private m_robj: RenderObjClass | null = null
  /** scale factor used to reduce/clamp shadow length */
  private m_shadowLengthScale: Real = 0
  /** maximum possible horizontal reach of shadow from center of object. */
  private m_robjExtent: Real = 0
  /** amount to extrude shadow beyond where it would normally stop (ground level below object). */
  private m_extraExtrusionPadding: Real = 0

  // this geometry is our actual shadow volume data, we have an array of them so we can have separate shadow volume for each light source casting shadows. Behind the
  // light comes the mesh.
  private readonly m_shadowVolume: (Geometry | null)[][] = []
  private readonly m_shadowVolumeVB: (W3DBufferManager_W3DVertexBufferSlot | null)[][] = []
  private readonly m_shadowVolumeIB: (W3DBufferManager_W3DIndexBufferSlot | null)[][] = []
  private readonly m_shadowVolumeRenderTask: W3DVolumetricShadowRenderTask[][] = []
  private readonly m_lightPosHistory: Vector3[][] = []
  private readonly m_objectXformHistory: Matrix4x4[][] = []

  constructor() {
    super()
    this.m_isEnabled = true
  }

  destroy(): void {
    // free any shadow volume data
    for (let i = 0; i < MAX_SHADOW_LIGHTS; i++) for (let j = 0; j < this.m_geometry!.getMeshCount(); j++) this.resetShadowVolume(i, j)

    this.m_geometry!.Release_Ref()
    this.m_geometry = null
    this.m_robj = null
  }

  /** release shadow from manager */
  override release(): void { G.TheW3DVolumetricShadowManager!.removeShadow(this) }

  /** tie in geometry and transformation for this shadow. It is called once. */
  SetGeometry(geometry: W3DShadowGeometry): void {
    this.m_geometry = geometry
    const count = geometry.getMeshCount()
    for (let i = 0; i < MAX_SHADOW_LIGHTS; i++) {
      this.m_shadowVolume[i] = Array.from({ length: count }, () => null)
      this.m_shadowVolumeVB[i] = Array.from({ length: count }, () => null)
      this.m_shadowVolumeIB[i] = Array.from({ length: count }, () => null)
      this.m_shadowVolumeRenderTask[i] = Array.from({ length: count }, (_, j) => new W3DVolumetricShadowRenderTask(this, j, i))
      this.m_lightPosHistory[i] = Array.from({ length: count }, () => new Vector3(0, 0, 0))
      this.m_objectXformHistory[i] = Array.from({ length: count }, () => new Matrix4x4(true))
    }
  }
  setShadowLengthScale(value: Real): void { this.m_shadowLengthScale = value }
  setOptimalExtrusionPadding(value: Real): void { this.m_extraExtrusionPadding = value }
  setRenderObject(robj: RenderObjClass): void { this.m_robj = robj }
  setRenderObjExtent(extent: Real): void { this.m_robjExtent = extent }
  /** Forgets where the light was. */
  invalidateLightPosHistory(): void {
    for (const meshes of this.m_lightPosHistory) for (const history of meshes) history.Set(0, 0, 0)
  }

  /** The mesh of the render object, which can have changed its model since. */
  private Peek_Mesh(meshIndex: Int): MeshClass | null {
    const meshRobjIndex = this.m_geometry!.getMesh(meshIndex).m_meshRobjIndex
    return (meshRobjIndex >= 0 ? (this.m_robj as HLodClass).Peek_Lod_Model(0, meshRobjIndex) : this.m_robj) as MeshClass | null
  }

  /**
   * for immobile objects, figure out the length of extrusion needed to hit ground - expensive!
   * Use raycasting to figure out a shadow extrusion length that guarantees that the highest point of the object is extruded long enough to hit some ground. This is a very
   * slow operation so only do once for static non-moving objects.
   */
  updateOptimalExtrusionPadding(): void {
    const TheTerrainRenderObject = G.TheTerrainRenderObject!
    // get the light
    const light = new Vector3()
    getClampedLightPos(0, this.m_shadowLengthScale, light)

    // find maximum shadow length which will not cause any corners of the object's bounding box
    // to cast shadows that drop significantly below the object's base.  This will help avoid
    // artifacts when we have an object on a cliff/hill casting shadows onto the ground below.
    // We need this hack because the terrain does not cast shadows and looks weird when objects
    // sitting on an incline cast shadows down below.
    const objPos = this.m_robj!.Get_Position()
    const lastValidTerrainPoint = objPos.clone()
    let baseGroundHeight = objPos.Z
    const lineseg = new LineSegClass()
    const result = new CastResultStruct()
    const raytest = new RayCollisionTestClass(lineseg, result)
    // vertices of top of bounding box since they will generate the longest shadow
    projectBoxCorners(this.m_robj!.Get_Bounding_Box(), light, objPos.Z, Corners)

    // find the corner that causes the longest shadow projection
    // and clamp light position to make sure it falls on even ground about
    // the same height as the object's base.
    for (let i = 0; i < 4; i++) {
      const corner = Corners[i]!
      // Cast ray from top volume corners onto ground plane
      const lightRay = corner.minus(light) // vector light to corner
      lightRay.Normalize()

      lineseg.Set(corner, corner.plus(lightRay.times(MAX_EXTRUSION_LENGTH)))
      result.Reset()

      // find out where this ray intersects terrain.
      if (!TheTerrainRenderObject.Cast_Ray(raytest) || result.StartBad) continue
      // Found intersection point where shadow has its maximum length.  Do a quick
      // search to see if terrain falls significantly below the height of the object
      // anywhere between the base and the intersection point.  If so, we either need
      // to extend shadow extrusion or make the light angle more vertical.

      const shadowRay = result.ContactPoint.minus(corner) // vector from object corner to terrain intersection.
      shadowRay.Z = 0 // remove z-component since we'll be sampling along the xy plane.

      // walk along the shadow/light direction vector looking for large dips - indicating object
      // is on hill or cliff.
      const len = shadowRay.Length()
      const numSteps = REAL_TO_INT_CEIL(fround(len / SHADOW_SAMPLING_INTERVAL))
      const stepSize = fround(1 / numSteps)

      let t = stepSize
      for (let j = 0; j < numSteps; j++) {
        const terrainPoint = corner.plus(shadowRay.times(t))
        const terrainHeight = TheTerrainRenderObject.getHeightMapHeight(terrainPoint.X, terrainPoint.Y, null)
        // check if terrain dips more than 10 units under object.
        if (terrainHeight < fround(objPos.Z - MAX_SHADOW_EXTRUSION_UNDER_OBJECT_BEFORE_CLAMP)) {
          if (j === 0) {
            // this is the initial point so object must be right on the edge of a cliff.
            baseGroundHeight = terrainHeight // force extrusion all the way down cliff.
            this.setShadowLengthScale(fround(gm_tan(OVERHANGING_OBJECT_CLAMP_ANGLE))) // clamp to about 89 degrees or close to vertical lightpos.
            break
          }

          // Find ray from last valid terrain contact point to object box corner.
          const clampRay = corner.minus(lastValidTerrainPoint)
          let clampAngle = fround(gm_asin(fround(clampRay.Z / clampRay.Length())))
          if (clampAngle >= fround(PI / 2) || clampAngle <= 0) clampAngle = OVERHANGING_OBJECT_CLAMP_ANGLE // clamp to about 89 degrees or close to vertical lightpos.
          const tanAngle = fround(gm_tan(clampAngle))
          if (tanAngle > this.m_shadowLengthScale) this.setShadowLengthScale(tanAngle) // update the clamp angle to shorted shadow enough so this corner on flat ground.
          break
        }

        if (terrainHeight < baseGroundHeight) {
          baseGroundHeight = terrainHeight // point was below object but within safety margin so record it's position.
          lastValidTerrainPoint.Set(terrainPoint.X, terrainPoint.Y, baseGroundHeight)
        }

        t = fround(t + stepSize)
      }
    }

    this.m_extraExtrusionPadding = fround(fround(objPos.Z - baseGroundHeight) + SHADOW_EXTRUSION_BUFFER)
  }

  /** renders a specifc volume from the model hierarchy */
  RenderVolume(m_pDev: IDirect3DDevice8, meshIndex: Int, lightIndex: Int): void {
    const mesh = this.Peek_Mesh(meshIndex)
    if (!mesh) return
    if (this.m_shadowVolume[lightIndex]![meshIndex]!.m_flags & SHADOW_DYNAMIC) this.RenderDynamicMeshVolume(m_pDev, meshIndex, lightIndex, mesh.Get_Transform())
    else this.RenderMeshVolume(m_pDev, meshIndex, lightIndex, mesh.Get_Transform())
  }

  /** render single mesh which could belong to a larger hierarchy (optimized for static meshes). */
  RenderMeshVolume(m_pDev: IDirect3DDevice8, meshIndex: Int, lightIndex: Int, meshXform: Matrix3D): void {
    const geometry = this.m_shadowVolume[lightIndex]![meshIndex]!

    // get geometry requirements
    const numVerts = geometry.m_numActiveVertex
    const numPolys = geometry.m_numActivePolygon

    // reject shadows with no data
    if (numVerts === 0 || numPolys === 0) return

    const vbSlot = this.m_shadowVolumeVB[lightIndex]![meshIndex]
    const ibSlot = this.m_shadowVolumeIB[lightIndex]![meshIndex]
    if (!vbSlot || !ibSlot) return

    /// @todo: W3D always does transpose on all of matrix sets.  Slow???  Better to hack view matrix.
    m_pDev.SetTransform(D3DTS_WORLD, transposed(meshXform.Row, mWorld.Row))

    const vertexBuffer = vbSlot.m_VB!.m_DX8VertexBuffer!
    if (vertexBuffer.Get_DX8_Vertex_Buffer() !== V.lastActiveVertexBuffer) {
      V.lastActiveVertexBuffer = vertexBuffer.Get_DX8_Vertex_Buffer()
      m_pDev.SetStreamSource(0, V.lastActiveVertexBuffer, vertexBuffer.FVF_Info().Get_FVF_Size()) // 12 bytes per vertex.
    }

    m_pDev.SetIndices(ibSlot.m_IB!.m_DX8IndexBuffer!.Get_DX8_Index_Buffer(), vbSlot.m_start)

    if (DX8Wrapper._Is_Triangle_Draw_Enabled()) m_pDev.DrawIndexedPrimitive(D3DPT_TRIANGLELIST, 0, numVerts, ibSlot.m_start, numPolys)
  }

  /** add single mesh which could belong to a larger hierarchy to the moving ones (optimized for animated meshes): drawDynamicVolumes draws them. */
  RenderDynamicMeshVolume(m_pDev: IDirect3DDevice8, meshIndex: Int, lightIndex: Int, meshXform: Matrix3D): void {
    const geometry = this.m_shadowVolume[lightIndex]![meshIndex]!

    // get geometry requirements
    const numVerts = geometry.m_numActiveVertex
    const numIndex = geometry.m_numActivePolygon * 3

    // reject shadows with no data
    if (numVerts === 0 || numIndex === 0) return

    // check if room for model verts
    if (V.nShadowVertsInBuf > SHADOW_VERTEX_SIZE - numVerts || V.nShadowIndicesInBuf > SHADOW_INDEX_SIZE - numIndex) {
      // Those so far are drawn from both sides at once, and both buffers begin anew.
      drawDynamicVolumes(m_pDev)
      setStencilPass(m_pDev, false)
      drawDynamicVolumes(m_pDev)
      setStencilPass(m_pDev, true)
      forceDiscard()
    }

    if (!V.lockShadowVertices(numVerts, pvVertices)) return
    const verts = geometry.m_verts!
    const { f32 } = pvVertices
    const m = meshXform.Row
    const m00 = m[0]!, m01 = m[1]!, m02 = m[2]!, m03 = m[3]!
    const m10 = m[4]!, m11 = m[5]!, m12 = m[6]!, m13 = m[7]!
    const m20 = m[8]!, m21 = m[9]!, m22 = m[10]!, m23 = m[11]!
    for (let i = 0, o = pvVertices.offset >> 2; i < numVerts * 3; i += 3, o += 3) {
      const x = verts[i]!, y = verts[i + 1]!, z = verts[i + 2]!
      f32[o] = m00 * x + m01 * y + m02 * z + m03
      f32[o + 1] = m10 * x + m11 * y + m12 * z + m13
      f32[o + 2] = m20 * x + m21 * y + m22 * z + m23
    }
    V.shadowVertexBufferD3D!.Unlock()

    if (!V.lockShadowIndices(numIndex, pvIndices)) return
    const indices = geometry.m_indices!
    const { u16 } = pvIndices
    const first = V.nShadowVertsInBuf
    for (let i = 0, o = pvIndices.offset >> 1; i < numIndex; i++, o++) u16[o] = indices[i]! + first
    V.shadowIndexBufferD3D!.Unlock()

    V.nShadowVertsInBuf += numVerts
    V.nShadowIndicesInBuf += numIndex
  }

  /**
   * Called once per frame for each object, when necessary it will reconstruct the shadow volume for this shadow from the silhouette of the geometry and any light sources
   */
  Update(): void {
    const TheTerrainRenderObject = G.TheTerrainRenderObject!
    this.m_robj!.Get_Position(pos)
    // the transform on this object was never set so we can't make any determination
    // if it's visible or what the shadow looks like.
    if (pos.X === 0 && pos.Y === 0 && pos.Z === 0) return

    // Check if this is a "flying" unit.  Flying units are defined as anything that moves more than
    // AIRBORNE_UNIT_GROUND_DELTA world units above ground.  This will allow "jumping" units like rocket
    // buggies from being flagged as "flying".  We minimize the number of flying units because their shadow
    // volumes are extruded longer to reach the lowest point on the map.  Regular shadows only extend far
    // enough to reach the base of the model (presumes base is already touching the ground).
    const groundHeight = G.TheTerrainLogic
      ? G.TheTerrainLogic.getGroundHeight(pos.X, pos.Y) // logic knows about bridges so use if available.
      : TheTerrainRenderObject.getHeightMapHeight(pos.X, pos.Y, null)
    if (Math.abs(fround(pos.Z - groundHeight)) >= AIRBORNE_UNIT_GROUND_DELTA) {
      if (!this.canBeVisible(fround(MAX_SHADOW_LENGTH_EXTRA_AIRBORNE_SCALE_FACTOR * this.m_robjExtent))) return // shadow can't be visible so no point in updating.

      // this unit is above ground, extend shadow volume to reach lowest point on the terrain plus extra bit to make
      // sure shadow goes under ground.
      this.updateVolumes(fround(Math.abs(fround(pos.Z - TheTerrainRenderObject.getMinHeight())) + SHADOW_EXTRUSION_BUFFER))
    } else {
      // normal object that is not floating above ground so we don't need to extend the shadow lower than the object's
      // base since it should be sitting directly at ground level.
      if (!this.canBeVisible(this.m_robjExtent)) return // shadow can't be visible so no point in updating.

      // check if this object has never had it's extrusion length updated.  Will only be true for
      // immobile objects because finding an optimal extrusion length is expensive.
      if (!this.m_extraExtrusionPadding) this.updateOptimalExtrusionPadding()

      this.updateVolumes(this.m_extraExtrusionPadding)
    }
  }
  /** `pos` is within the reach of what can be seen. */
  private canBeVisible(extent: Real): Bool {
    const { Center, Extent } = V.visibleBox
    return Math.abs(pos.X - Center.X) <= Extent.X + extent && Math.abs(pos.Y - Center.Y) <= Extent.Y + extent && Math.abs(pos.Z - Center.Z) <= Extent.Z + extent
  }

  /** Update shadow volumes belonging to all meshes of this shadow caster. Use zoffset to extend shadows below object's base by given amount. */
  updateVolumes(zoffset: Real): void {
    const { STATE_UNKNOWN, STATE_VISIBLE, STATE_INVISIBLE } = Geometry_VisibleState
    const { OUTSIDE, OVERLAPPED } = CollisionMath_OverlapType
    const shadowCameraFrustum = W3DShadowFile.shadowCameraFrustum!
    const parentVis = this.m_robj!.Is_Really_Visible()
    // Extend floor of model by 'zoffset' to compensate for flying units.
    const floorZ = fround(this.m_robj!.Get_Position(pos).Z - zoffset)

    for (let i = 0; i < MAX_SHADOW_LIGHTS; i++) {
      for (let j = 0; j < this.m_geometry!.getMeshCount(); j++) {
        const mesh = this.Peek_Mesh(j)
        if (!mesh?.Is_Not_Hidden_At_All()) continue

        /** @todo: Getting the transform of the mesh may be forcing a full hierarchy evaluation. Expensive for off-screen models... do we really need this? */
        const meshXform = mesh.Get_Transform()
        this.updateMeshVolume(j, i, meshXform, mesh.Get_Bounding_Box(), floorZ)
        // update visibility if not set yet
        const volume = this.m_shadowVolume[i]![j]
        if (!volume) continue

        if (volume.m_visibleState === STATE_UNKNOWN) {
          // Updating the mesh volume didn't update the visibility, must do it here.
          // First check against bounding sphere
          if (parentVis) {
            // parent is visible so most likely all sub_objects are also visible so probably all shadows also visible.
            // skip additional visibility tests
            volume.m_visibleState = STATE_VISIBLE
          } else {
            meshXform.Get_Translation(meshPos)
            sphere.set(volume.m_boundingSphere)
            sphere.Center.plusEquals(meshPos)
            const result = CollisionMath.Overlap_Test_FrustumClass_SphereClass(shadowCameraFrustum, sphere)
            if (result === OVERLAPPED) {
              // do a more accurate test against bounding box.
              aaBox.set(volume.m_boundingBox)
              aaBox.Translate(meshPos) // translate bounding box to world space.
              volume.m_visibleState = CollisionMath.Overlap_Test_FrustumClass_AABoxClass(shadowCameraFrustum, aaBox) !== OUTSIDE ? STATE_VISIBLE : STATE_INVISIBLE
            } else volume.m_visibleState = result
          }
        }
        if (volume.m_visibleState === STATE_VISIBLE) {
          // shadow volume is visible.  Add it to list of rendertasks.
          const vbSlot = this.m_shadowVolumeVB[i]![j]
          const task = this.m_shadowVolumeRenderTask[i]![j]!
          if (vbSlot) {
            // add to static mesh volume list.
            task.m_nextTask = vbSlot.m_VB!.m_renderTaskList
            vbSlot.m_VB!.m_renderTaskList = task
          } else G.TheW3DVolumetricShadowManager!.addDynamicShadowTask(task)
        }
      }
    }
  }

  /**
   * update shadow volume of this mesh.
   * floorZ is the assumed ground height below the model.  The code will try to extrude shadows just long enough to hit this point in order to reduce fill rate usage.
   */
  updateMeshVolume(meshIndex: Int, lightIndex: Int, meshXform: Matrix3D, meshBox: AABoxClass, floorZ: Real): void {
    // Figuring out if mesh has rotated is cheaper (no normalization) than figuring out if light angle has changed.
    // So we divide the 2 tests.  Also, our light (sun) almost never moves so no second test needed at all.
    let isLightMoving = false // flag if light has moved since last update.

    objectToWorld.Row.set(meshXform.Row)
    objectToWorld.Row[15] = 1
    const prevXForm = this.m_objectXformHistory[lightIndex]![meshIndex]!
    const lightPosHistory = this.m_lightPosHistory[lightIndex]![meshIndex]!

    // When dealing with infinite light sources, we can assume that the shadow doesn't
    // change much based on object position.  Only the orientation to light matters.
    const isMeshRotating = rowTurned(prevXForm.Row, objectToWorld.Row, 0) || rowTurned(prevXForm.Row, objectToWorld.Row, 4) || rowTurned(prevXForm.Row, objectToWorld.Row, 8)

    // get the light
    getClampedLightPos(lightIndex, this.m_shadowLengthScale, lightPosWorld)

    // get the object
    meshXform.Get_Translation(objectCenter) // current mesh position

    if (!lightPosWorld.equals(lightPosHistory)) {
      // Light position has moved, see if enough to matter

      // compute vector from the light to the current object position
      Vector3.Subtract(objectCenter, lightPosWorld, toLight)
      toLight.Normalize()

      // compute vector from the previous light to the object position
      Vector3.Subtract(objectCenter, lightPosHistory, toPrevLight)
      toPrevLight.Normalize()

      if (Math.abs(Vector3.Dot_Product(toLight, toPrevLight)) < cosAngleToCare) isLightMoving = true
    } else if (Math.abs(fround(objectCenter.Z - prevXForm.Row[11]!)) > SHADOW_EXTRUSION_BUFFER) {
      /// @todo: Find a better way to deal with this - use maximum extrusion once!  Also avoid hit for units climbing hills.
      isLightMoving = true // treat model rising just like rotation since volume needs update for longer extrusion.
    }

    // reconstruct if needed
    let volume = this.m_shadowVolume[lightIndex]![meshIndex]!
    if (!isLightMoving && !isMeshRotating) {
      // not reconstructing volume, so don't know if visible or not.
      if (volume) volume.m_visibleState = Geometry_VisibleState.STATE_UNKNOWN
      return
    }

    // Updating shadow volumes is expensive, so verify that this volume is even visible.

    // Generate bounding box around shadow volume by extruding AABB corners
    const vectorScaleMax = projectBoxCorners(meshBox, lightPosWorld, floorZ, Corners)

    box.Init_Vector3_int(Corners, 8) // generate a new bounding box
    sphere.Init(box.Center, box.Extent.Length()) // generate object space bounding sphere containing box.

    const { OUTSIDE, OVERLAPPED } = CollisionMath_OverlapType
    const shadowCameraFrustum = W3DShadowFile.shadowCameraFrustum!
    let result = CollisionMath.Overlap_Test_FrustumClass_SphereClass(shadowCameraFrustum, sphere)
    if (result === OVERLAPPED) result = CollisionMath.Overlap_Test_FrustumClass_AABoxClass(shadowCameraFrustum, box) // do a more accurate test

    if (result !== OUTSIDE) {
      //
      // transform the light in the world to object space, we
      // care only about the rotation of components for the coordinate
      // system change, not the translations
      //
      Matrix4x4.Inverse(worldToObject, null, objectToWorld)

      // find out light position in object space
      Matrix4x4.Transform_Vector(worldToObject, lightPosWorld, lightPosObject)

      //
      // build a new silhouette from this light
      // source perspective
      //
      const geomMesh = this.m_geometry!.getMesh(meshIndex)
      buildSilhouette(geomMesh, lightPosObject)

      volume ??= this.m_shadowVolume[lightIndex]![meshIndex] = new Geometry()
      if (this.m_shadowVolumeVB[lightIndex]![meshIndex]) {
        // Updating an existing vertex buffer shadow volume.  This means we're
        // probably dealing with an animated mesh.  Update flags to reflect this fact.
        // rotating meshes will most likely need updates each frame, so stop using static vertex buffers.
        if (isMeshRotating) volume.m_flags |= SHADOW_DYNAMIC
        // release memory used to store vertices/polygons
        this.resetShadowVolume(lightIndex, meshIndex)
      }

      //
      // construct the shadow volume at this light position in the
      // passed shadow volume geometry index
      //
      buildVolume(geomMesh, lightPosObject, vectorScaleMax)
      volume.m_numActiveVertex = vertexCount
      volume.m_numActivePolygon = polygonCount
      if (polygonCount) {
        if (!(volume.m_flags & SHADOW_DYNAMIC) && !this.constructVolumeVB(lightIndex, meshIndex)) volume.m_flags |= SHADOW_DYNAMIC
        if (volume.m_flags & SHADOW_DYNAMIC) this.constructVolume(volume)
      }

      //
      // store the current light position and orientation that
      // we constructed shadow info at
      //
      prevXForm.set(objectToWorld)
      lightPosHistory.set(lightPosWorld)
    }
    if (volume) {
      Vector3.Subtract(box.Center, objectCenter, box.Center) // translate box to object space.
      volume.m_boundingBox.set(box)
      sphere.Center.minusEquals(objectCenter)
      volume.m_boundingSphere.set(sphere)
      // this volume needs rendering, or: outside view frustum, shadow wasn't updated.
      volume.m_visibleState = result !== OUTSIDE ? Geometry_VisibleState.STATE_VISIBLE : Geometry_VisibleState.STATE_INVISIBLE
    }
  }

  /** Keeps the volume that was built inside a system memory buffer - to be rendered via a dynamic vertex buffer. */
  private constructVolume(shadowVolume: Geometry): void {
    shadowVolume.Create(vertexCount, polygonCount)
    const verts = shadowVolume.m_verts!
    const indices = shadowVolume.m_indices!
    for (let i = 0; i < vertexCount * 3; i++) verts[i] = volumeVerts[i]!
    for (let i = 0; i < polygonCount * 3; i++) indices[i] = volumeIndices[i]!
  }

  /** Keeps the volume that was built inside a vertex buffer so it's optimal for static geometry. False if there is no room. */
  private constructVolumeVB(volumeIndex: Int, meshIndex: Int): Bool {
    const TheW3DBufferManager = G.TheW3DBufferManager!
    const vbSlot = TheW3DBufferManager.getSlot(W3DBufferManager_VBM_FVF_TYPES.VBM_FVF_XYZ, vertexCount)
    const ibSlot = TheW3DBufferManager.getSlot_Int(polygonCount * 3)
    if (!ibSlot || !vbSlot) {
      // could not allocate storage to hold buffers
      if (ibSlot) TheW3DBufferManager.releaseSlot_W3DIndexBufferSlot(ibSlot)
      if (vbSlot) TheW3DBufferManager.releaseSlot(vbSlot)
      return false
    }
    this.m_shadowVolumeVB[volumeIndex]![meshIndex] = vbSlot
    this.m_shadowVolumeIB[volumeIndex]![meshIndex] = ibSlot

    const lockVtxBuffer = new VertexBufferClass_AppendLockClass(vbSlot.m_VB!.m_DX8VertexBuffer!, vbSlot.m_start, vertexCount)
    const vb = lockVtxBuffer.Get_Vertex_Array()
    vb.f32.set(volumeVerts.subarray(0, vertexCount * 3), vb.offset >> 2)
    lockVtxBuffer.destroy()

    const lockIdxBuffer = new IndexBufferClass_AppendLockClass(ibSlot.m_IB!.m_DX8IndexBuffer!, ibSlot.m_start, polygonCount * 3)
    const ib = lockIdxBuffer.Get_Index_Array()
    ib.u16.set(volumeIndices.subarray(0, polygonCount * 3), ib.offset >> 1)
    lockIdxBuffer.destroy()
    return true
  }

  /** Release buffers used to hold shadow volume geometry */
  private resetShadowVolume(volumeIndex: Int, meshIndex: Int): void {
    const vbSlot = this.m_shadowVolumeVB[volumeIndex]![meshIndex]
    if (vbSlot) G.TheW3DBufferManager!.releaseSlot(vbSlot)
    this.m_shadowVolumeVB[volumeIndex]![meshIndex] = null

    const ibSlot = this.m_shadowVolumeIB[volumeIndex]![meshIndex]
    if (ibSlot) G.TheW3DBufferManager!.releaseSlot_W3DIndexBufferSlot(ibSlot)
    this.m_shadowVolumeIB[volumeIndex]![meshIndex] = null
  }
}

/** Matrix4x4(meshXform).Transpose(), as Direct3D wants it */
function transposed(m: Float32Array, out: Float32Array): Float32Array {
  for (let i = 0; i < 4; i++) {
    out[4 * i] = m[i]!
    out[4 * i + 1] = m[4 + i]!
    out[4 * i + 2] = m[8 + i]!
  }
  return out // the last column stays 0, 0, 0, 1
}

/** The next volume begins a new buffer. */
function forceDiscard(): void {
  V.nShadowIndicesInBuf = SHADOW_INDEX_SIZE
  V.nShadowVertsInBuf = SHADOW_VERTEX_SIZE
}

/** Front sides count the shadows of a pixel up, then back sides count them down. */
function setStencilPass(m_pDev: IDirect3DDevice8, front: Bool): void {
  m_pDev.SetRenderState(D3DRS_STENCILPASS, front ? D3DSTENCILOP_INCR : D3DSTENCILOP_DECRSAT)
  m_pDev.SetRenderState(D3DRS_CULLMODE, front ? D3DCULL_CW : D3DCULL_CCW)
}

/** Draws all volumes that RenderDynamicMeshVolume has put into the buffer. */
function drawDynamicVolumes(m_pDev: IDirect3DDevice8): void {
  if (V.nShadowIndicesInBuf === SHADOW_INDEX_SIZE && V.nShadowVertsInBuf === SHADOW_VERTEX_SIZE) return // none yet
  m_pDev.SetTransform(D3DTS_WORLD, identity.Row)
  if (V.shadowVertexBufferD3D !== V.lastActiveVertexBuffer) {
    m_pDev.SetStreamSource(0, V.shadowVertexBufferD3D, SHADOW_DYNAMIC_VOLUME_VERTEX)
    V.lastActiveVertexBuffer = V.shadowVertexBufferD3D
  }
  m_pDev.SetIndices(V.shadowIndexBufferD3D, 0)
  if (DX8Wrapper._Is_Triangle_Draw_Enabled()) m_pDev.DrawIndexedPrimitive(D3DPT_TRIANGLELIST, 0, V.nShadowVertsInBuf, 0, V.nShadowIndicesInBuf / 3)
}

/** _TRANSLITVERTEX: D3DXVECTOR4 p and the color. Four of them */
const TRANSLITVERTEX = 20
const quad = new D3DPOINTER().alloc(4 * TRANSLITVERTEX)

const { VBM_FVF_XYZ } = W3DBufferManager_VBM_FVF_TYPES

export class W3DVolumetricShadowManager {
  m_shadowList: W3DVolumetricShadow | null = null
  m_dynamicShadowVolumesToRender: W3DVolumetricShadowRenderTask | null = null
  readonly m_W3DShadowGeometryManager = new W3DShadowGeometryManager()

  constructor() {
    G.TheW3DBufferManager = new W3DBufferManager()
  }

  destroy(): void {
    this.ReleaseResources()
    this.m_W3DShadowGeometryManager.Free_All_Geoms()
    G.TheW3DBufferManager?.destroy()
    G.TheW3DBufferManager = null
  }

  init(): Bool { return true }

  /** Reset our list of shadows to empty */
  reset(): void {
    this.m_W3DShadowGeometryManager.Free_All_Geoms()
    G.TheW3DBufferManager!.freeAllBuffers()
  }

  /** queues up a dynamic shadow caster for rendering - only used internally by shadow system. */
  addDynamicShadowTask(task: W3DVolumetricShadowRenderTask): void {
    task.m_nextTask = this.m_dynamicShadowVolumesToRender
    this.m_dynamicShadowVolumesToRender = task
  }

  /** to render the stencil buffer polygon to the screen: a big transparent rectangle, wherever there is data in the stencil buffer */
  private renderStencilShadows(m_pDev: IDirect3DDevice8): void {
    const TheTacticalView = G.TheTacticalView!
    const xpos = ref(0)
    const ypos = ref(0)
    TheTacticalView.getOrigin(xpos, ypos)
    const width = TheTacticalView.getWidth()
    const height = TheTacticalView.getHeight()
    const color = G.TheW3DShadowManager!.getShadowColor()

    for (let i = 0; i < 4; i++) {
      const v = (i * TRANSLITVERTEX) >> 2
      quad.f32[v] = i < 2 ? xpos.value + width : xpos.value
      quad.f32[v + 1] = i & 1 ? 0 : ypos.value + height
      quad.f32[v + 2] = 0
      quad.f32[v + 3] = 1
      quad.u32[v + 4] = color
    }

    // draw polygons like this is very inefficient but for only 2 triangles, it's
    // not worth bothering with index/vertex buffers.
    m_pDev.SetVertexShader(D3DFVF_XYZRHW | D3DFVF_DIFFUSE)

    // Use alpha blending to draw the transparent shadow
    m_pDev.SetRenderState(D3DRS_ALPHABLENDENABLE, 1)
    m_pDev.SetRenderState(D3DRS_SRCBLEND, D3DBLEND_DESTCOLOR)
    m_pDev.SetRenderState(D3DRS_DESTBLEND, D3DBLEND_ZERO)

    // Set stencil states
    m_pDev.SetRenderState(D3DRS_ZENABLE, 1)
    m_pDev.SetRenderState(D3DRS_ZFUNC, D3DCMP_ALWAYS)

    // Only write where stencil val >= 1 (count indicates # of shadows that
    // overlap that pixel)
    m_pDev.SetRenderState(D3DRS_STENCILENABLE, 1)
    m_pDev.SetRenderState(D3DRS_STENCILFUNC, D3DCMP_LESSEQUAL) // reference value is less or equal to stencil
    m_pDev.SetRenderState(D3DRS_STENCILPASS, D3DSTENCILOP_KEEP)
    // Upper bits of stencil could be used for storing occluded models which are player colored.  So we mask out those
    // pixels and only use the lower bits for shadow calculations.
    m_pDev.SetRenderState(D3DRS_STENCILMASK, ~G.TheW3DShadowManager!.getStencilShadowMask() >>> 0)
    m_pDev.SetRenderState(D3DRS_STENCILREF, 0x1)

    m_pDev.SetRenderState(D3DRS_SHADEMODE, D3DSHADE_FLAT)

    if (DX8Wrapper._Is_Triangle_Draw_Enabled()) m_pDev.DrawPrimitiveUP(D3DPT_TRIANGLESTRIP, 2, quad, TRANSLITVERTEX)

    m_pDev.SetRenderState(D3DRS_SHADEMODE, D3DSHADE_GOURAUD)
    m_pDev.SetRenderState(D3DRS_ALPHABLENDENABLE, 0)
    // turn off the stencil buffer
    m_pDev.SetRenderState(D3DRS_STENCILENABLE, 0)
    // From the reference: what draws next finds the depth test as it was.
    m_pDev.SetRenderState(D3DRS_ZFUNC, D3DCMP_LESSEQUAL)
    m_pDev.SetRenderState(D3DRS_ZWRITEENABLE, 1)
  }

  renderShadows(forceStencilFill: Bool): void {
    // Get a bounding box around our visible universe.  Bounded by terrain and the sky
    // so much tighter fitting volume than what's actually visible.  This will cull
    // particles falling under the ground.
    G.TheTerrainRenderObject!.getMaximumVisibleBox(W3DShadowFile.shadowCameraFrustum!, V.visibleBox, true)

    const m_pDev = DX8Wrapper._Get_D3D_Device8()
    if (!m_pDev) return // need device to render anything.

    if (this.m_shadowList && G.TheWritableGlobalData!.m_useShadowVolumes) {
      // According to Nvidia there's a D3D bug that happens if you don't start with a
      // new dynamic VB each frame - so we force a DISCARD by overflowing the counter.
      forceDiscard()

      setKnownState()

      // turn off z writing
      m_pDev.SetRenderState(D3DRS_ZFUNC, D3DCMP_LESSEQUAL)
      m_pDev.SetRenderState(D3DRS_ZENABLE, 1)
      m_pDev.SetRenderState(D3DRS_ZWRITEENABLE, 0)
      m_pDev.SetRenderState(D3DRS_ALPHATESTENABLE, 0)
      m_pDev.SetRenderState(D3DRS_FOGENABLE, 0)

      // setup the TMU to default
      m_pDev.SetRenderState(D3DRS_SHADEMODE, D3DSHADE_FLAT)
      m_pDev.SetRenderState(D3DRS_LIGHTING, 0)
      m_pDev.SetTextureStageState(0, D3DTSS_COLORARG1, D3DTA_TEXTURE)
      m_pDev.SetTextureStageState(0, D3DTSS_COLORARG2, D3DTA_DIFFUSE)
      m_pDev.SetTextureStageState(0, D3DTSS_COLOROP, D3DTOP_SELECTARG2)
      m_pDev.SetTextureStageState(0, D3DTSS_ALPHAOP, D3DTOP_DISABLE)
      m_pDev.SetTextureStageState(0, D3DTSS_TEXCOORDINDEX, 0)

      m_pDev.SetTextureStageState(1, D3DTSS_COLOROP, D3DTOP_DISABLE)
      m_pDev.SetTextureStageState(1, D3DTSS_ALPHAOP, D3DTOP_DISABLE)
      m_pDev.SetTextureStageState(1, D3DTSS_TEXCOORDINDEX, 1)
      m_pDev.SetTexture(0, null)
      m_pDev.SetTexture(1, null)

      // disable writes to color buffer
      const oldColorWriteEnable = ref(0x12345678)
      if (DX8Wrapper.Get_Current_Caps()!.Get_DX8_Caps().PrimitiveMiscCaps & D3DPMISCCAPS_COLORWRITEENABLE) {
        m_pDev.GetRenderState(D3DRS_COLORWRITEENABLE, oldColorWriteEnable)
        DX8Wrapper.Set_DX8_Render_State(D3DRS_COLORWRITEENABLE, 0)
      } else {
        // device does not support disabling writes to color buffer so fake it through alpha blending
        m_pDev.SetRenderState(D3DRS_SRCBLEND, D3DBLEND_ZERO)
        m_pDev.SetRenderState(D3DRS_DESTBLEND, D3DBLEND_ONE)
        m_pDev.SetRenderState(D3DRS_ALPHABLENDENABLE, 1)
      }
      m_pDev.SetRenderState(D3DRS_STENCILENABLE, 1)
      // Any pixels with stencil already set to 128 contains a potential occluder.  If this pixels also has any of the player
      // color stencil bits also set, it means that it's an occluded player color and we need to NOT render shadows here.  We
      // do this determination by comparing the value in the combined bits against a value containing only a potential occluder.
      // If the value of just the potential occluder bit is >= than the combined bits, then we know none of the player color
      // bits were set and it's okay to render shadow.
      const stencilShadowMask = G.TheW3DShadowManager!.getStencilShadowMask() >>> 0
      if (stencilShadowMask === 0x80808080) m_pDev.SetRenderState(D3DRS_STENCILFUNC, D3DCMP_NOTEQUAL) // in this mode, MSB indicates occluded player pixels.
      else m_pDev.SetRenderState(D3DRS_STENCILFUNC, D3DCMP_GREATEREQUAL) // in this mode, multiple bits indicate occluded player pixels.
      m_pDev.SetRenderState(D3DRS_STENCILREF, 0x80808080) // isolate MSB, it's used to indicate pixels containing potential occluders.
      m_pDev.SetRenderState(D3DRS_STENCILMASK, stencilShadowMask) // isolate upper bits containing PotentialOccluderBit|PlayerColorBits
      m_pDev.SetRenderState(D3DRS_STENCILWRITEMASK, 0xffffffff)
      m_pDev.SetRenderState(D3DRS_STENCILZFAIL, D3DSTENCILOP_KEEP)
      m_pDev.SetRenderState(D3DRS_STENCILFAIL, D3DSTENCILOP_KEEP)
      setStencilPass(m_pDev, true)

      // The volumes that move and those that do not have the same vertices.
      m_pDev.SetVertexShader(SHADOW_DYNAMIC_VOLUME_FVF)

      V.lastActiveVertexBuffer = null // reset

      this.m_dynamicShadowVolumesToRender = null // clear list of pending dynamic shadows

      // step through each of our shadows and render
      for (let shadow: W3DVolumetricShadow | null = this.m_shadowList; shadow; shadow = shadow.m_next) {
        if (!shadow.m_isEnabled || shadow.m_isInvisibleEnabled) continue
        // Record last added task
        const shadowDynamicTasksStart = this.m_dynamicShadowVolumesToRender
        shadow.Update()
        let shadowDynamicTask: W3DVolumetricShadowRenderTask | null = this.m_dynamicShadowVolumesToRender
        while (shadowDynamicTask && shadowDynamicTask !== shadowDynamicTasksStart) {
          // update() added a dynamic shadow
          shadow.RenderVolume(m_pDev, shadowDynamicTask.m_meshIndex, shadowDynamicTask.m_lightIndex)
          // move to next dynamic task
          shadowDynamicTask = shadowDynamicTask.m_nextTask as W3DVolumetricShadowRenderTask | null
        }
      }
      drawDynamicVolumes(m_pDev)

      // static shadow volumes
      this.renderStaticVolumes(m_pDev)

      // change the stencil op to decrement
      //
      // invert normals of shadow volumes so we can decrement in the
      // stencil buffer and render
      //
      setStencilPass(m_pDev, false)

      this.renderStaticVolumes(m_pDev)
      drawDynamicVolumes(m_pDev)

      // Reset all render tasks for next frame.
      const TheW3DBufferManager = G.TheW3DBufferManager!
      for (let vb = TheW3DBufferManager.getNextVertexBuffer(null, VBM_FVF_XYZ); vb; vb = TheW3DBufferManager.getNextVertexBuffer(vb, VBM_FVF_XYZ)) vb.m_renderTaskList = null

      m_pDev.SetRenderState(D3DRS_CULLMODE, D3DCULL_CW)

      if (oldColorWriteEnable.value !== 0x12345678) DX8Wrapper.Set_DX8_Render_State(D3DRS_COLORWRITEENABLE, oldColorWriteEnable.value)

      //
      // render the big transparent square of shadows in the stencil buffer
      // to the screen
      //
      /// @todo: Put this check back in after water is fixed so it doesn't require shadow rendering to fix alpha.
      this.renderStencilShadows(m_pDev)

      m_pDev.SetRenderState(D3DRS_SHADEMODE, D3DSHADE_GOURAUD)
      m_pDev.SetRenderState(D3DRS_ALPHABLENDENABLE, 0)
      m_pDev.SetRenderState(D3DRS_LIGHTING, 0)

      DX8Wrapper.Invalidate_Cached_Render_States()
    } else if (forceStencilFill) {
      // no shadows to render, but still need to fill stencil buffer
      // for other effects.
      setKnownState()
      this.renderStencilShadows(m_pDev)

      DX8Wrapper.Invalidate_Cached_Render_States()
    }
  }

  /** Those that updateVolumes has put into the list of their vertex buffer. */
  private renderStaticVolumes(m_pDev: IDirect3DDevice8): void {
    const TheW3DBufferManager = G.TheW3DBufferManager!
    for (let vb = TheW3DBufferManager.getNextVertexBuffer(null, VBM_FVF_XYZ); vb; vb = TheW3DBufferManager.getNextVertexBuffer(vb, VBM_FVF_XYZ)) {
      for (let task = vb.m_renderTaskList as W3DVolumetricShadowRenderTask | null; task; task = task.m_nextTask as W3DVolumetricShadowRenderTask | null) {
        task.m_parentShadow.RenderVolume(m_pDev, task.m_meshIndex, task.m_lightIndex)
      }
    }
  }

  /** forces shadow volumes to update regardless of last lightposition */
  invalidateCachedLightPositions(): void {
    // step through each of our shadows and update previous light position.
    for (let shadow = this.m_shadowList; shadow; shadow = shadow.m_next) shadow.invalidateLightPosHistory()
  }

  /** Releases all W3D/D3D assets before a reset.. */
  ReleaseResources(): void {
    V.shadowIndexBufferD3D?.Release()
    V.shadowVertexBufferD3D?.Release()
    V.shadowIndexBufferD3D = null
    V.shadowVertexBufferD3D = null
    if (G.TheW3DBufferManager) {
      G.TheW3DBufferManager.ReleaseResources()
      this.invalidateCachedLightPositions() // vertex buffers need to be refilled.
    }
  }

  /** (Re)allocates all W3D/D3D assets after a reset.. */
  ReAcquireResources(): Bool {
    this.ReleaseResources()

    const m_pDev = DX8Wrapper._Get_D3D_Device8()
    if (!m_pDev) return false

    const indexBuffer = ref<IDirect3DIndexBuffer8 | null>(null)
    if (FAILED(m_pDev.CreateIndexBuffer(SHADOW_INDEX_SIZE * 2, D3DUSAGE_WRITEONLY | D3DUSAGE_DYNAMIC, D3DFMT_INDEX16, D3DPOOL_DEFAULT, indexBuffer))) return false
    V.shadowIndexBufferD3D = indexBuffer.value

    // Create vertex buffer
    const vertexBuffer = ref<IDirect3DVertexBuffer8 | null>(null)
    if (FAILED(m_pDev.CreateVertexBuffer(SHADOW_VERTEX_SIZE * SHADOW_DYNAMIC_VOLUME_VERTEX, D3DUSAGE_WRITEONLY | D3DUSAGE_DYNAMIC, 0, D3DPOOL_DEFAULT, vertexBuffer))) return false
    V.shadowVertexBufferD3D = vertexBuffer.value

    return G.TheW3DBufferManager?.ReAcquireResources() ?? true
  }

  /** adds shadow caster to rendering system. */
  addShadow(robj: RenderObjClass | null, shadowInfo: Shadow_ShadowTypeInfo | null, draw: Drawable | null): W3DVolumetricShadow | null {
    if (!DX8Wrapper.Has_Stencil() || !robj || !G.TheWritableGlobalData!.m_useShadowVolumes) return null // right now we require a stencil buffer

    const name = robj.Get_Name()
    if (!name) return null

    let sg = this.m_W3DShadowGeometryManager.Get_Geom(name)
    if (sg === null) {
      // did not find a cached copy of the shadow geometry, create a new one
      this.m_W3DShadowGeometryManager.Load_Geom(robj, name)
      // try loading again
      sg = this.m_W3DShadowGeometryManager.Get_Geom(name)
      if (sg === null) return null // could not create the shadow geometry
    }

    const shadow = new W3DVolumetricShadow()

    shadow.setRenderObject(robj)
    shadow.SetGeometry(sg)
    const sphere = new SphereClass()
    robj.Get_Obj_Space_Bounding_Sphere(sphere)
    shadow.setRenderObjExtent(fround(sphere.Radius * MAX_SHADOW_LENGTH_SCALE_FACTOR))

    let sunElevationAngleTan = 0
    // need to adjust sun elevation for this model in order to limit shadow length
    if (shadowInfo?.m_sizeX) sunElevationAngleTan = fround(gm_tan(fround(fround(shadowInfo.m_sizeX / 180) * PI)))
    shadow.setShadowLengthScale(sunElevationAngleTan)

    if (!draw?.isKindOf(KindOfType.KINDOF_IMMOBILE)) shadow.setOptimalExtrusionPadding(SHADOW_EXTRUSION_BUFFER)

    // add to our shadow list through the shadow next links
    shadow.m_next = this.m_shadowList
    this.m_shadowList = shadow
    return shadow
  }

  /** Removes the shadows for this hierarchy from the shadow manger.  No further shadows from this caster will be rendered. */
  removeShadow(shadow: W3DVolumetricShadow): void {
    // search for this shadow
    let prev_shadow: W3DVolumetricShadow | null = null
    for (let next_shadow = this.m_shadowList; next_shadow; prev_shadow = next_shadow, next_shadow = next_shadow.m_next) {
      if (next_shadow !== shadow) continue
      if (prev_shadow) prev_shadow.m_next = shadow.m_next
      else this.m_shadowList = shadow.m_next

      shadow.destroy()
      break
    }
  }

  /** Removes all shadows from the shadow manger.  No further shadows will be rendered. */
  removeAllShadows(): void {
    let cur_shadow = this.m_shadowList
    this.m_shadowList = null

    while (cur_shadow) {
      const next_shadow: W3DVolumetricShadow | null = cur_shadow.m_next
      cur_shadow.m_next = null
      cur_shadow.destroy()
      cur_shadow = next_shadow
    }
  }
}

/** Set W3D to some known state */
function setKnownState(): void {
  const vmat = VertexMaterialClass.Get_Preset(VertexMaterialClass_PresetType.PRELIT_DIFFUSE)!
  DX8Wrapper.Set_Material(vmat)
  vmat.Release_Ref()
  DX8Wrapper.Set_Shader(ShaderClass._PresetOpaqueShader)
  DX8Wrapper.Set_Texture(0, null) // turn off textures
  DX8Wrapper.Set_Texture(1, null) // turn off textures
  DX8Wrapper.Apply_Render_State_Changes() // force update of view and projection matrices
}

/**
 * This class will manage shadow geometry for each render object.  Shadow geometry may be the same as render geometry but doesn't need to be.  This allows lower LOD
 * versions of the geometry to be used in shadow calculations.  Shadow geometry also keeps extended vertex connectivity information that's not used during rendering.
 */
class W3DShadowGeometryManager {
  /** by the name in lower case */
  private readonly GeomPtrTable = new Map<string, W3DShadowGeometry>()

  /** Release all loaded animations */
  Free_All_Geoms(): void {
    for (const geom of this.GeomPtrTable.values()) geom.Release_Ref()

    // Then clear the table
    this.GeomPtrTable.clear()
  }

  /** Find animation in cache */
  Peek_Geom(name: string): W3DShadowGeometry | null { return this.GeomPtrTable.get(toLower(name)) ?? null }

  /** Get animation from cache and increment its reference count */
  Get_Geom(name: string): W3DShadowGeometry | null {
    const geom = this.Peek_Geom(name)
    geom?.Add_Ref()
    return geom
  }

  /** Add animation to cache */
  Add_Geom(new_geom: W3DShadowGeometry): Bool {
    // Increment the refcount on the new animation and add it to our table.
    new_geom.Add_Ref()
    this.GeomPtrTable.set(toLower(new_geom.Get_Name()), new_geom)
    return true
  }

  /** Create shadow geometry from a reference W3D RenderObject. 0 is success. */
  Load_Geom(robj: RenderObjClass, name: string): Int {
    const newgeom = new W3DShadowGeometry()
    newgeom.Set_Name(name)

    let res = false
    switch (robj.Class_ID()) {
      case RenderObjClass_CLASSID_HLOD:
        res = newgeom.initFromHLOD(robj)
        break
      case RenderObjClass_CLASSID_MESH:
        res = newgeom.initFromMesh(robj)
        break
    }

    // load failed, or duplicate exists!
    const good = res && this.Peek_Geom(newgeom.Get_Name()) === null
    if (good) this.Add_Geom(newgeom)
    newgeom.Release_Ref()
    return good ? 0 : 1
  }
}
