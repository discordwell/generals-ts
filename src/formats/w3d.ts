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

// Translated to TypeScript and changed: meshmdlio.cpp, and what these files read: meshgeometry.cpp, aabtree.cpp, vertmaterial.cpp, texture.cpp, hlod.cpp,
// hmdldef.cpp, distlod.cpp, collect.cpp, snappts.cpp, boxrobj.cpp, nullrobj.cpp, dazzle.cpp, ringobj.cpp, sphereobj.cpp, prim_anim.h, part_ldr.cpp, agg_def.cpp,
// and Load_3D_Assets of assetmgr.cpp.
//
// Each function reads what the C++ function of the same name reads, in the same order and with the same ways to fail, into plain objects and typed arrays.
// What the engine makes of it (materials, textures, objects to draw) is not done here. Bones and their animations read themselves: src/engine/htree.ts and
// hrawanim.ts, hcanim.ts, hmorphanim.ts beside it.

import type { ChunkLoadClass } from './chunkio.ts'
import { numbers, readStruct, text, type Struct, type StructOf } from './struct.ts'
import * as F from './w3d_file.ts'

const fround = Math.fround

/** Reads count elements of size bytes. `read` says how many the chunk held. The rest is zero. */
function elements(cload: ChunkLoadClass, size: number, count: number): { bytes: Uint8Array; read: number } {
  const all = cload.Read(size * count)
  if (all) return { bytes: all.slice(), read: count }
  const bytes = new Uint8Array(size * count)
  for (let i = 0; i < count; i++) {
    const one = cload.Read(size)
    if (!one) return { bytes, read: i }
    bytes.set(one, i * size)
  }
  return { bytes, read: count }
}

/** The same where the C++ does not look whether an element was there: it then takes the one before again. */
function unchecked(cload: ChunkLoadClass, size: number, count: number): Uint8Array {
  const { bytes, read } = elements(cload, size, count)
  if (read > 0) for (let i = read; i < count; i++) bytes.copyWithin(i * size, (read - 1) * size, read * size)
  return bytes
}

const string = (cload: ChunkLoadClass, length = cload.Cur_Chunk_Length()): string => text(cload.Read(length) ?? new Uint8Array(0))

// ---- meshes

export interface W3dVertexMaterial {
  Name: string | null
  Info: F.W3dVertexMaterialStruct
  /** For the stages 0 and 1: lines like those of an INI file. */
  MapperArgs: [string | null, string | null]
}
export interface W3dTexture {
  Name: string
  Info: F.W3dTextureInfoStruct | null
}
export interface W3dTextureStage {
  /** One number for the whole mesh, or one for each triangle; 0xffffffff is none. */
  TextureIds: Uint32Array | null
  /** Two for each vertex. V is turned already, as in the C++: 1 - V of the file. */
  UV: Float32Array | null
}
export interface W3dMaterialPass {
  /** One number for the whole mesh, or one for each vertex. */
  VertexMaterialIds: Uint32Array | null
  /** One number for the whole mesh, or one for each triangle. */
  ShaderIds: Uint32Array | null
  /** Whether the diffuse colour comes from ColorArray and not from the vertex material. */
  DCGSource: boolean
  Stages: W3dTextureStage[]
}
/** MeshMatDescClass, as far as a file fills it. */
export interface W3dMatDesc {
  Passes: W3dMaterialPass[]
  /** Alpha, red, green and blue in one number for each vertex. All passes share it. */
  ColorArray: Uint32Array | null
}
export interface W3dMap3 {
  Filename: string
  Info: F.W3dMap3Struct
}
/** A material of a file older than version 4. */
export interface W3dMaterial3 {
  Name: string
  Info: F.W3dMaterial3Struct
  DCMap: W3dMap3 | null
  SIMap: W3dMap3 | null
}
export interface W3dAABTree {
  /** Six for each node: Min, then Max. */
  Bounds: Float32Array
  /** With the highest bit set the node is a leaf: number of its first entry in PolyIndices. */
  FrontOrPoly0: Uint32Array
  BackOrPolyCount: Uint32Array
  PolyIndices: Uint32Array
}
export interface W3dMesh {
  kind: 'mesh'
  Name: string
  Header: F.W3dMeshHeader3Struct
  /** One byte in the engine. */
  SortLevel: number
  /** Bits of FlagsType. */
  Flags: number
  /** Three for each vertex, as VertexNorm. */
  Vertex: Float32Array
  VertexNorm: Float32Array
  /** Three for each triangle. */
  Poly: Uint16Array
  PolySurfaceType: Uint8Array
  /** Normal and negative distance. The engine computes them anew from the vertices whenever it needs them. */
  PlaneEq: Float32Array
  VertexShadeIdx: Uint32Array | null
  /** The bone of each vertex of a skin. */
  VertexBoneLink: Uint16Array | null
  UserText: string | null
  CullTree: W3dAABTree | null
  MatInfo: F.W3dMaterialInfoStruct
  Shaders: F.W3dShaderStruct[]
  VertexMaterials: W3dVertexMaterial[]
  Textures: W3dTexture[]
  DefMatDesc: W3dMatDesc
  /** The second set of materials: what the file holds twice. What is missing here is taken from DefMatDesc. */
  AlternateMatDesc: W3dMatDesc
  /** Only in files older than version 4: materials, and the material of each triangle. */
  Materials3: W3dMaterial3[]
  PerTriMaterials: Uint16Array | null
}

/** Stands for MeshLoadContextClass: what is known while a mesh is read. */
interface Context {
  PrelitChunkID: number
  CurPass: number
  CurTexStage: number
  LoadedDIG: boolean
}

function passOf(desc: W3dMatDesc, pass: number): W3dMaterialPass {
  while (desc.Passes.length <= pass) desc.Passes.push({ VertexMaterialIds: null, ShaderIds: null, DCGSource: false, Stages: [] })
  return desc.Passes[pass]!
}
function stageOf(desc: W3dMatDesc, { CurPass, CurTexStage }: Context): W3dTextureStage {
  const pass = passOf(desc, CurPass)
  while (pass.Stages.length <= CurTexStage) pass.Stages.push({ TextureIds: null, UV: null })
  return pass.Stages[CurTexStage]!
}

/** DX8Wrapper::Convert_Color cuts off. A byte that only becomes a float and a byte again stays the same. */
const Convert_Color = (r: number, g: number, b: number, a: number): number =>
  ((fround(a * 255) << 24) | ((fround(r * 255) & 0xff) << 16) | ((fround(g * 255) & 0xff) << 8) | (fround(b * 255) & 0xff)) >>> 0
const unit = (byte: number): number => fround((byte & 0xff) / 255)

export function Load_Mesh(cload: ChunkLoadClass): W3dMesh | null {
  cload.Open_Chunk()
  if (cload.Cur_Chunk_ID() !== F.W3D_CHUNK_MESH_HEADER3) return null
  const Header = cload.Read_Struct(F.W3dMeshHeader3Struct)
  if (!Header) return null
  cload.Close_Chunk()

  const mesh: W3dMesh = {
    kind: 'mesh', Name: (Header.ContainerName ? `${Header.ContainerName}.` : '') + Header.MeshName, Header, SortLevel: (Header.SortLevel << 24) >> 24, Flags: 0,
    Vertex: new Float32Array(Header.NumVertices * 3), VertexNorm: new Float32Array(Header.NumVertices * 3),
    Poly: new Uint16Array(Header.NumTris * 3), PolySurfaceType: new Uint8Array(Header.NumTris), PlaneEq: new Float32Array(Header.NumTris * 4),
    VertexShadeIdx: null, VertexBoneLink: null, UserText: null, CullTree: null,
    MatInfo: { PassCount: 1, VertexMaterialCount: 0, ShaderCount: 0, TextureCount: 0 },
    Shaders: [], VertexMaterials: [], Textures: [], DefMatDesc: { Passes: [], ColorArray: null }, AlternateMatDesc: { Passes: [], ColorArray: null },
    Materials3: [], PerTriMaterials: null,
  }
  const context: Context = { PrelitChunkID: 0xffffffff, CurPass: 0, CurTexStage: 0, LoadedDIG: false }

  if (Header.Version >= 0x40001) {
    switch (Header.Attributes & F.W3D_MESH_FLAG_GEOMETRY_TYPE_MASK) {
      case F.W3D_MESH_FLAG_GEOMETRY_TYPE_CAMERA_ALIGNED:
        mesh.Flags |= F.FlagsType.ALIGNED
        break
      case F.W3D_MESH_FLAG_GEOMETRY_TYPE_CAMERA_ORIENTED:
        mesh.Flags |= F.FlagsType.ORIENTED
        break
      case F.W3D_MESH_FLAG_GEOMETRY_TYPE_SKIN:
        mesh.Flags |= F.FlagsType.SKIN | F.FlagsType.ALLOW_NPATCHES
        break
    }
  }
  if (Header.Attributes & F.W3D_MESH_FLAG_TWO_SIDED) mesh.Flags |= F.FlagsType.TWO_SIDED
  if (Header.Attributes & F.W3D_MESH_FLAG_CAST_SHADOW) mesh.Flags |= F.FlagsType.CAST_SHADOW
  if (Header.Attributes & F.W3D_MESH_FLAG_NPATCHABLE) mesh.Flags |= F.FlagsType.ALLOW_NPATCHES

  if (Header.Attributes & F.W3D_MESH_FLAG_PRELIT_MASK) {
    // The game sets WW3D::PRELIT_MODE_LIGHTMAP_MULTI_PASS and nothing else.
    if (Header.Attributes & F.W3D_MESH_FLAG_PRELIT_LIGHTMAP_MULTI_PASS) {
      context.PrelitChunkID = F.W3D_CHUNK_PRELIT_LIGHTMAP_MULTI_PASS
      mesh.Flags |= F.FlagsType.PRELIT_LIGHTMAP_MULTI_PASS
    } else if (Header.Attributes & F.W3D_MESH_FLAG_PRELIT_VERTEX) {
      context.PrelitChunkID = F.W3D_CHUNK_PRELIT_VERTEX
      mesh.Flags |= F.FlagsType.PRELIT_VERTEX
    } else context.PrelitChunkID = F.W3D_CHUNK_PRELIT_UNLIT
  } else if (Header.Attributes & F.OBSOLETE_W3D_MESH_FLAG_LIGHTMAPPED) mesh.Flags |= F.FlagsType.PRELIT_LIGHTMAP_MULTI_PASS

  // The C++ does not look at the result: a mesh whose chunks end too early is used as far as it was read.
  read_chunks(cload, mesh, context)

  // Files older than version 3 lack the root bone.
  if (Header.Version < 0x30000 && mesh.Flags & F.FlagsType.SKIN && mesh.VertexBoneLink) for (let bi = 0; bi < mesh.VertexBoneLink.length; bi++) mesh.VertexBoneLink[bi]! += 1
  // From post_process. A mesh that can be hit and has no tree gets one from Generate_Culling_Tree, which is not done here.
  if (mesh.Flags & F.FlagsType.SKIN) mesh.CullTree = null
  return mesh
}

/** These functions return false for WW3D_ERROR_LOAD_FAILED. */
type Reader = (cload: ChunkLoadClass, mesh: W3dMesh, context: Context) => boolean

const read_chunks: Reader = (cload, mesh, context) => {
  while (cload.Open_Chunk()) {
    const read = mesh_readers[cload.Cur_Chunk_ID()]
    const ok = read ? read(cload, mesh, context) : true
    cload.Close_Chunk()
    if (!ok) return false
  }
  return true
}

const read_vertices: Reader = (cload, mesh) => {
  const { bytes, read } = elements(cload, 12, mesh.Header.NumVertices)
  mesh.Vertex = numbers('f32', bytes)
  return read === mesh.Header.NumVertices
}

const read_vertex_normals: Reader = (cload, mesh) => {
  const { bytes, read } = elements(cload, 12, mesh.Header.NumVertices)
  mesh.VertexNorm = numbers('f32', bytes)
  return read === mesh.Header.NumVertices
}

const read_triangles: Reader = (cload, mesh) => {
  const { bytes, read } = elements(cload, F.W3dTriStruct.size, mesh.Header.NumTris)
  const words = numbers('u32', bytes)
  const floats = new Float32Array(words.buffer)
  for (let i = 0; i < read; i++) {
    for (let k = 0; k < 3; k++) {
      mesh.Poly[i * 3 + k] = words[i * 8 + k]!
      mesh.PlaneEq[i * 4 + k] = floats[i * 8 + 4 + k]!
    }
    mesh.PlaneEq[i * 4 + 3] = -floats[i * 8 + 7]!
    mesh.PolySurfaceType[i] = words[i * 8 + 3]!
  }
  return read === mesh.Header.NumTris
}

const read_user_text: Reader = (cload, mesh) => {
  if (mesh.UserText !== null) return true
  mesh.UserText = string(cload)
  return true
}

const read_vertex_influences: Reader = (cload, mesh) => {
  const { bytes, read } = elements(cload, F.W3dVertInfStruct.size, mesh.Header.NumVertices)
  const halves = numbers('u16', bytes)
  mesh.VertexBoneLink = Uint16Array.from({ length: mesh.Header.NumVertices }, (_, i) => halves[i * 4]!)
  if (read !== mesh.Header.NumVertices) return false
  mesh.Flags |= F.FlagsType.SKIN
  return true
}

const read_vertex_shade_indices: Reader = (cload, mesh) => {
  const { bytes, read } = elements(cload, 4, mesh.Header.NumVertices)
  mesh.VertexShadeIdx = numbers('u32', bytes)
  return read === mesh.Header.NumVertices
}

const read_aabtree: Reader = (cload, mesh) => {
  cload.Open_Chunk()
  const header = cload.Read_Struct(F.W3dMeshAABTreeHeader) ?? { NodeCount: 0, PolyCount: 0 }
  cload.Close_Chunk()
  const tree: W3dAABTree = {
    Bounds: new Float32Array(header.NodeCount * 6), FrontOrPoly0: new Uint32Array(header.NodeCount), BackOrPolyCount: new Uint32Array(header.NodeCount),
    PolyIndices: new Uint32Array(header.PolyCount),
  }
  while (cload.Open_Chunk()) {
    switch (cload.Cur_Chunk_ID()) {
      case F.W3D_CHUNK_AABTREE_POLYINDICES: {
        const bytes = cload.Read(4 * header.PolyCount)
        if (bytes) tree.PolyIndices = numbers('u32', bytes)
        break
      }
      case F.W3D_CHUNK_AABTREE_NODES: {
        const words = numbers('u32', unchecked(cload, F.W3dMeshAABTreeNode.size, header.NodeCount))
        const floats = new Float32Array(words.buffer)
        for (let i = 0; i < header.NodeCount; i++) {
          tree.Bounds.set(floats.subarray(i * 8, i * 8 + 6), i * 6)
          tree.FrontOrPoly0[i] = words[i * 8 + 6]!
          tree.BackOrPolyCount[i] = words[i * 8 + 7]!
        }
        break
      }
    }
    cload.Close_Chunk()
  }
  mesh.CullTree = tree
  return true
}

/** Texture coordinates of a mesh older than version 4. */
const read_texcoords: Reader = (cload, mesh, context) => {
  const { bytes, read } = elements(cload, 8, mesh.Header.NumVertices)
  if (read !== mesh.Header.NumVertices) return false
  stageOf(mesh.DefMatDesc, context).UV = turned(numbers('f32', bytes))
  return true
}

/** The conversion of `1.0f - V`. */
function turned(uv: Float32Array): Float32Array {
  for (let i = 1; i < uv.length; i += 2) uv[i] = 1 - uv[i]!
  return uv
}

const read_v3_materials: Reader = (cload, mesh) => {
  const read_map = (): W3dMap3 | null => {
    if (!cload.Open_Chunk() || cload.Cur_Chunk_ID() !== F.W3D_CHUNK_MAP3_FILENAME) return null
    const Filename = string(cload)
    cload.Close_Chunk()
    if (!cload.Open_Chunk() || cload.Cur_Chunk_ID() !== F.W3D_CHUNK_MAP3_INFO) return null
    const Info = cload.Read_Struct(F.W3dMap3Struct)
    if (!Info) return null
    cload.Close_Chunk()
    return { Filename, Info }
  }
  for (let mi = 0; mi < mesh.Header.NumMaterials; mi++) {
    if (!cload.Open_Chunk() || cload.Cur_Chunk_ID() !== F.W3D_CHUNK_MATERIAL3) return false
    if (!cload.Open_Chunk() || cload.Cur_Chunk_ID() !== F.W3D_CHUNK_MATERIAL3_NAME) return false
    const Name = string(cload)
    cload.Close_Chunk()
    if (!cload.Open_Chunk() || cload.Cur_Chunk_ID() !== F.W3D_CHUNK_MATERIAL3_INFO) return false
    const Info = cload.Read_Struct(F.W3dMaterial3Struct)
    if (!Info) return false
    if (Info.Attributes & F.W3DMATERIAL_USE_ALPHA) mesh.Flags |= F.FlagsType.SORT
    cload.Close_Chunk()
    const material: W3dMaterial3 = { Name, Info, DCMap: null, SIMap: null }
    while (cload.Open_Chunk()) {
      const id = cload.Cur_Chunk_ID()
      if (id === F.W3D_CHUNK_MATERIAL3_DC_MAP) {
        if (!(material.DCMap = read_map())) return false
      } else if (id === F.W3D_CHUNK_MATERIAL3_SI_MAP) {
        // The engine takes it only where the diffuse colour is black.
        if (!(material.SIMap = read_map())) return false
      }
      cload.Close_Chunk()
    }
    mesh.Materials3.push(material)
    cload.Close_Chunk()
  }
  return true
}

const read_per_tri_materials: Reader = (cload, mesh) => {
  if (mesh.Header.NumMaterials === 1) return true
  const { bytes, read } = elements(cload, 2, mesh.Header.NumTris)
  mesh.PerTriMaterials = numbers('u16', bytes)
  return read === mesh.Header.NumTris
}

const read_vertex_colors: Reader = (cload, mesh, context) => {
  if (!mesh.DefMatDesc.ColorArray) {
    const { bytes, read } = elements(cload, F.W3dRGBStruct.size, mesh.Header.NumVertices)
    mesh.DefMatDesc.ColorArray = Uint32Array.from({ length: mesh.Header.NumVertices }, (_, i) =>
      Convert_Color(unit(bytes[i * 4]!), unit(bytes[i * 4 + 1]!), unit(bytes[i * 4 + 2]!), 1))
    if (read !== mesh.Header.NumVertices) return false
  }
  passOf(mesh.DefMatDesc, context.CurPass).DCGSource = true
  return true
}

const read_material_info: Reader = (cload, mesh) => {
  const info = cload.Read_Struct(F.W3dMaterialInfoStruct)
  if (!info) return false
  mesh.MatInfo = info
  return true
}

const read_shaders: Reader = (cload, mesh) => {
  for (let i = 0; i < mesh.MatInfo.ShaderCount; i++) {
    const shader = cload.Read_Struct(F.W3dShaderStruct)
    if (!shader) return false
    mesh.Shaders.push(shader)
  }
  return true
}

const read_vertex_materials: Reader = (cload, mesh) => {
  while (cload.Open_Chunk()) {
    const vmat = Load_Vertex_Material(cload)
    if (!vmat) return false
    mesh.VertexMaterials.push(vmat)
    cload.Close_Chunk()
  }
  return true
}

/** VertexMaterialClass::Load_W3D. */
function Load_Vertex_Material(cload: ChunkLoadClass): W3dVertexMaterial | null {
  const vmat: W3dVertexMaterial = { Name: null, Info: readStruct(F.W3dVertexMaterialStruct, new Uint8Array(F.W3dVertexMaterialStruct.size)), MapperArgs: [null, null] }
  while (cload.Open_Chunk()) {
    const id = cload.Cur_Chunk_ID()
    if (id === F.W3D_CHUNK_VERTEX_MATERIAL_NAME) vmat.Name = string(cload)
    else if (id === F.W3D_CHUNK_VERTEX_MATERIAL_INFO) {
      const info = cload.Read_Struct(F.W3dVertexMaterialStruct)
      if (!info) return null
      vmat.Info = info
    } else if (id === F.W3D_CHUNK_VERTEX_MAPPER_ARGS0) vmat.MapperArgs[0] = string(cload)
    else if (id === F.W3D_CHUNK_VERTEX_MAPPER_ARGS1) vmat.MapperArgs[1] = string(cload)
    cload.Close_Chunk()
  }
  return vmat
}

const read_textures: Reader = (cload, mesh) => {
  for (let newtex = Load_Texture(cload); newtex; newtex = Load_Texture(cload)) mesh.Textures.push(newtex)
  return true
}

function Load_Texture(cload: ChunkLoadClass): W3dTexture | null {
  if (!cload.Open_Chunk() || cload.Cur_Chunk_ID() !== F.W3D_CHUNK_TEXTURE) return null
  const texture: W3dTexture = { Name: '', Info: null }
  while (cload.Open_Chunk()) {
    const id = cload.Cur_Chunk_ID()
    if (id === F.W3D_CHUNK_TEXTURE_NAME) texture.Name = string(cload)
    else if (id === F.W3D_CHUNK_TEXTURE_INFO) texture.Info = cload.Read_Struct(F.W3dTextureInfoStruct)
    cload.Close_Chunk()
  }
  cload.Close_Chunk()
  return texture
}

const read_material_pass: Reader = (cload, mesh, context) => {
  context.CurTexStage = 0
  passOf(mesh.DefMatDesc, context.CurPass)
  while (cload.Open_Chunk()) {
    const read = pass_readers[cload.Cur_Chunk_ID()]
    if (read && !read(cload, mesh, context)) return false
    cload.Close_Chunk()
  }
  context.CurPass++
  return true
}

/** One number for all, or one for each of count. */
const read_ids = (cload: ChunkLoadClass, count: number): Uint32Array => numbers('u32', unchecked(cload, 4, cload.Cur_Chunk_Length() === 4 ? 1 : count))

const read_vertex_material_ids: Reader = (cload, mesh, context) => {
  let pass = passOf(mesh.DefMatDesc, context.CurPass)
  if (pass.VertexMaterialIds) pass = passOf(mesh.AlternateMatDesc, context.CurPass)
  pass.VertexMaterialIds = read_ids(cload, mesh.Header.NumVertices)
  return true
}

const read_shader_ids: Reader = (cload, mesh, context) => {
  let pass = passOf(mesh.DefMatDesc, context.CurPass)
  if (pass.ShaderIds) pass = passOf(mesh.AlternateMatDesc, context.CurPass)
  pass.ShaderIds = read_ids(cload, mesh.Header.NumTris)
  if (context.CurPass === 0 && mesh.SortLevel === F.SORT_LEVEL_NONE) {
    for (const id of pass.ShaderIds) {
      const shader = mesh.Shaders[id]
      if (shader && shader.DestBlend !== F.W3DSHADER_DESTBLENDFUNC_ZERO && shader.AlphaTest === F.W3DSHADER_ALPHATEST_DISABLE) mesh.Flags |= F.FlagsType.SORT
    }
  }
  return true
}

/** Of several arrays of colours the first counts. Only where light is baked into the vertices, the alpha of the later ones replaces that of the first. */
const read_dcg: Reader = (cload, mesh, context) => {
  const matdesc = passOf(mesh.DefMatDesc, context.CurPass).DCGSource ? mesh.AlternateMatDesc : mesh.DefMatDesc
  const { NumVertices } = mesh.Header
  if (!matdesc.ColorArray) {
    const color = unchecked(cload, F.W3dRGBAStruct.size, NumVertices)
    matdesc.ColorArray = Uint32Array.from({ length: NumVertices }, (_, i) =>
      Convert_Color(unit(color[i * 4]!), unit(color[i * 4 + 1]!), unit(color[i * 4 + 2]!), unit(color[i * 4 + 3]!)))
  } else if (context.PrelitChunkID === F.W3D_CHUNK_PRELIT_VERTEX) {
    const color = unchecked(cload, F.W3dRGBAStruct.size, NumVertices)
    matdesc.ColorArray.forEach((dcg, i, array) => { array[i] = Convert_Color(unit(dcg >> 16), unit(dcg >> 8), unit(dcg), unit(color[i * 4 + 3]!)) })
  }
  passOf(matdesc, context.CurPass).DCGSource = true
  return true
}

/** Light for each vertex is multiplied into the colours. */
const read_dig: Reader = (cload, mesh, context) => {
  const matdesc = context.LoadedDIG ? mesh.AlternateMatDesc : mesh.DefMatDesc
  context.LoadedDIG = true
  const { NumVertices } = mesh.Header
  const color = unchecked(cload, F.W3dRGBAStruct.size, NumVertices)
  const before = matdesc.ColorArray
  matdesc.ColorArray = Uint32Array.from({ length: NumVertices }, (_, i) => {
    const [r, g, b] = [unit(color[i * 4]!), unit(color[i * 4 + 1]!), unit(color[i * 4 + 2]!)]
    if (!before) return Convert_Color(r, g, b, 1)
    const dcg = before[i]!
    return Convert_Color(fround(unit(dcg >> 16) * r), fround(unit(dcg >> 8) * g), fround(unit(dcg) * b), unit(dcg >> 24))
  })
  passOf(matdesc, context.CurPass).DCGSource = true
  return true
}

const read_texture_stage: Reader = (cload, mesh, context) => {
  while (cload.Open_Chunk()) {
    const read = stage_readers[cload.Cur_Chunk_ID()]
    if (read && !read(cload, mesh, context)) return false
    cload.Close_Chunk()
  }
  context.CurTexStage++
  return true
}

const read_texture_ids: Reader = (cload, mesh, context) => {
  let stage = stageOf(mesh.DefMatDesc, context)
  if (stage.TextureIds) stage = stageOf(mesh.AlternateMatDesc, context)
  const ids = read_ids(cload, mesh.Header.NumTris)
  // Where no triangle has a texture, the C++ sets nothing, and a second list still finds the place free.
  if (ids.some(id => id !== 0xffffffff)) stage.TextureIds = ids
  return true
}

const read_stage_texcoords: Reader = (cload, mesh, context) => {
  let stage = stageOf(mesh.DefMatDesc, context)
  if (stage.UV) stage = stageOf(mesh.AlternateMatDesc, context)
  stage.UV = turned(numbers('f32', unchecked(cload, 8, Math.trunc(cload.Cur_Chunk_Length() / 8))))
  return true
}

/** The engine goes over them. */
const read_per_face_texcoord_ids: Reader = (cload, mesh) => {
  const size = 12 * mesh.Header.NumTris
  if (cload.Cur_Chunk_Length() !== size) return false
  cload.Seek(size)
  return true
}

const read_prelit_material: Reader = (cload, mesh, context) => {
  if (cload.Cur_Chunk_ID() !== context.PrelitChunkID) return true
  while (cload.Open_Chunk()) {
    const read = material_readers[cload.Cur_Chunk_ID()]
    const ok = read ? read(cload, mesh, context) : true
    cload.Close_Chunk()
    if (!ok) break // read_chunks of the C++ does not look at the result
  }
  return true
}

const material_readers: Record<number, Reader | undefined> = {
  [F.W3D_CHUNK_MATERIAL_INFO]: read_material_info,
  [F.W3D_CHUNK_VERTEX_MATERIALS]: read_vertex_materials,
  [F.W3D_CHUNK_SHADERS]: read_shaders,
  [F.W3D_CHUNK_TEXTURES]: read_textures,
  [F.W3D_CHUNK_MATERIAL_PASS]: read_material_pass,
}
const mesh_readers: Record<number, Reader | undefined> = {
  ...material_readers,
  [F.W3D_CHUNK_VERTICES]: read_vertices,
  [F.W3D_CHUNK_SURRENDER_NORMALS]: read_vertex_normals,
  [F.W3D_CHUNK_VERTEX_NORMALS]: read_vertex_normals,
  [F.W3D_CHUNK_TEXCOORDS]: read_texcoords,
  [F.W3D_CHUNK_MATERIALS3]: read_v3_materials,
  [F.W3D_CHUNK_TRIANGLES]: read_triangles,
  [F.W3D_CHUNK_PER_TRI_MATERIALS]: read_per_tri_materials,
  [F.W3D_CHUNK_MESH_USER_TEXT]: read_user_text,
  [F.W3D_CHUNK_VERTEX_COLORS]: read_vertex_colors,
  [F.W3D_CHUNK_VERTEX_INFLUENCES]: read_vertex_influences,
  [F.W3D_CHUNK_VERTEX_SHADE_INDICES]: read_vertex_shade_indices,
  [F.W3D_CHUNK_PRELIT_UNLIT]: read_prelit_material,
  [F.W3D_CHUNK_PRELIT_VERTEX]: read_prelit_material,
  [F.W3D_CHUNK_PRELIT_LIGHTMAP_MULTI_PASS]: read_prelit_material,
  [F.W3D_CHUNK_PRELIT_LIGHTMAP_MULTI_TEXTURE]: read_prelit_material,
  [F.W3D_CHUNK_AABTREE]: read_aabtree,
}
const pass_readers: Record<number, Reader | undefined> = {
  [F.W3D_CHUNK_VERTEX_MATERIAL_IDS]: read_vertex_material_ids,
  [F.W3D_CHUNK_SHADER_IDS]: read_shader_ids,
  [F.W3D_CHUNK_DCG]: read_dcg,
  [F.W3D_CHUNK_DIG]: read_dig,
  [F.W3D_CHUNK_TEXTURE_STAGE]: read_texture_stage,
}
const stage_readers: Record<number, Reader | undefined> = {
  [F.W3D_CHUNK_TEXTURE_IDS]: read_texture_ids,
  [F.W3D_CHUNK_STAGE_TEXCOORDS]: read_stage_texcoords,
  [F.W3D_CHUNK_TEXCOORDS]: read_stage_texcoords,
  [F.W3D_CHUNK_PER_FACE_TEXCOORD_IDS]: read_per_face_texcoord_ids,
}

// ---- models made of several objects

/** HLodDefClass::SubObjectArrayClass: objects and the bones they hang on. */
export interface SubObjectArray {
  MaxScreenSize: number
  ModelName: string[]
  BoneIndex: number[]
}
export interface W3dHLod {
  kind: 'hlod'
  Name: string
  HierarchyTreeName: string
  /** From the coarsest to the finest. */
  Lod: SubObjectArray[]
  Aggregates: SubObjectArray
  /** Names for bones, which the game looks up. */
  ProxyArray: { BoneIndex: number; Name: string }[] | null
}
const FLT_MAX = 3.4028234663852886e38
const SubObjects = (): SubObjectArray => ({ MaxScreenSize: FLT_MAX, ModelName: [], BoneIndex: [] })

/** HLodDefClass::Load_W3D. */
export function Load_HLod(cload: ChunkLoadClass): W3dHLod | null {
  if (!cload.Open_Chunk() || cload.Cur_Chunk_ID() !== F.W3D_CHUNK_HLOD_HEADER) return null
  const header = cload.Read_Struct(F.W3dHLodHeaderStruct)
  if (!header) return null
  cload.Close_Chunk()
  const hlod: W3dHLod = {
    kind: 'hlod', Name: header.Name, HierarchyTreeName: header.HierarchyName, Lod: Array.from({ length: header.LodCount }, SubObjects), Aggregates: SubObjects(),
    ProxyArray: null,
  }
  for (const lod of hlod.Lod) {
    if (!cload.Open_Chunk() || cload.Cur_Chunk_ID() !== F.W3D_CHUNK_HLOD_LOD_ARRAY) return null
    read_sub_objects(cload, lod)
    cload.Close_Chunk()
  }
  while (cload.Open_Chunk()) {
    const id = cload.Cur_Chunk_ID()
    if (id === F.W3D_CHUNK_HLOD_AGGREGATE_ARRAY) read_sub_objects(cload, hlod.Aggregates)
    else if (id === F.W3D_CHUNK_HLOD_PROXY_ARRAY) read_proxy_array(cload, hlod)
    cload.Close_Chunk()
  }
  return hlod
}

/** HLodDefClass::SubObjectArrayClass::Load_W3D. */
function read_sub_objects(cload: ChunkLoadClass, lod: SubObjectArray): void {
  if (!cload.Open_Chunk() || cload.Cur_Chunk_ID() !== F.W3D_CHUNK_HLOD_SUB_OBJECT_ARRAY_HEADER) return
  const header = cload.Read_Struct(F.W3dHLodArrayHeaderStruct)
  if (!header) return
  cload.Close_Chunk()
  Object.assign(lod, { MaxScreenSize: header.MaxScreenSize, ModelName: [], BoneIndex: [] })
  for (let imodel = 0; imodel < header.ModelCount; imodel++) {
    const subobjdef = read_sub_object(cload)
    if (!subobjdef) return
    lod.ModelName.push(subobjdef.Name)
    lod.BoneIndex.push(subobjdef.BoneIndex | 0)
  }
}

function read_sub_object(cload: ChunkLoadClass): F.W3dHLodSubObjectStruct | null {
  if (!cload.Open_Chunk() || cload.Cur_Chunk_ID() !== F.W3D_CHUNK_HLOD_SUB_OBJECT) return null
  const subobjdef = cload.Read_Struct(F.W3dHLodSubObjectStruct)
  if (subobjdef) cload.Close_Chunk()
  return subobjdef
}

function read_proxy_array(cload: ChunkLoadClass, hlod: W3dHLod): void {
  hlod.ProxyArray = null
  if (!cload.Open_Chunk() || cload.Cur_Chunk_ID() !== F.W3D_CHUNK_HLOD_SUB_OBJECT_ARRAY_HEADER) return
  const header = cload.Read_Struct(F.W3dHLodArrayHeaderStruct)
  if (!header) return
  cload.Close_Chunk()
  hlod.ProxyArray = Array.from({ length: header.ModelCount }, () => ({ BoneIndex: 0, Name: '' }))
  for (const proxy of hlod.ProxyArray) {
    const subobjdef = read_sub_object(cload)
    if (!subobjdef) return
    proxy.BoneIndex = subobjdef.BoneIndex | 0
    proxy.Name = subobjdef.Name
  }
}

/** The older kind of model. */
export interface W3dHModel {
  kind: 'hmodel'
  Name: string
  BasePoseName: string
  SubObjects: { RenderObjName: string; PivotID: number }[]
  SnapPoints: Float32Array | null
}

/** HModelDefClass::Load_W3D. */
export function Load_HModel(cload: ChunkLoadClass): W3dHModel | null {
  if (!cload.Open_Chunk() || cload.Cur_Chunk_ID() !== F.W3D_CHUNK_HMODEL_HEADER) return null
  const header = cload.Read_Struct(F.W3dHModelHeaderStruct)
  if (!header) return null
  cload.Close_Chunk()
  const hmodel: W3dHModel = { kind: 'hmodel', Name: header.Name, BasePoseName: header.HierarchyName, SubObjects: [], SnapPoints: null }
  const pre30 = header.Version < 0x30000
  while (cload.Open_Chunk()) {
    switch (cload.Cur_Chunk_ID()) {
      case F.W3D_CHUNK_NODE:
      case F.W3D_CHUNK_COLLISION_NODE:
      case F.W3D_CHUNK_SKIN_NODE: {
        const con = cload.Read_Struct(F.W3dHModelNodeStruct)
        if (!con) return null
        const RenderObjName = `${header.Name}.${con.RenderObjName}`.slice(0, 2 * F.W3D_NAME_LEN - 1)
        hmodel.SubObjects.push({ RenderObjName, PivotID: !pre30 ? con.PivotIdx : con.PivotIdx === 65535 ? 0 : con.PivotIdx + 1 })
        break
      }
      case F.W3D_CHUNK_POINTS:
        hmodel.SnapPoints = read_points(cload)
        break
    }
    cload.Close_Chunk()
  }
  return hmodel
}

/** SnapPointsClass::Load_W3D: three numbers for each point. */
function read_points(cload: ChunkLoadClass): Float32Array {
  return numbers('f32', cload.Read(Math.trunc(cload.Cur_Chunk_Length() / 12) * 12) ?? new Uint8Array(0))
}

export interface W3dCollection {
  kind: 'collection'
  Name: string
  ObjectNames: string[]
  /** Transform: three rows of four, as in Matrix3D. */
  ProxyList: { Name: string; Transform: Float32Array }[]
  SnapPoints: Float32Array | null
}

/** CollectionDefClass::Load. */
export function Load_Collection(cload: ChunkLoadClass): W3dCollection | null {
  if (!cload.Open_Chunk() || cload.Cur_Chunk_ID() !== F.W3D_CHUNK_COLLECTION_HEADER) return null
  const header = cload.Read_Struct(F.W3dCollectionHeaderStruct)
  if (!header) return null
  cload.Close_Chunk()
  const collection: W3dCollection = { kind: 'collection', Name: header.Name, ObjectNames: [], ProxyList: [], SnapPoints: null }
  while (cload.Open_Chunk()) {
    switch (cload.Cur_Chunk_ID()) {
      case F.W3D_CHUNK_COLLECTION_OBJ_NAME:
        collection.ObjectNames.push(string(cload))
        break
      case F.W3D_CHUNK_PLACEHOLDER: {
        const info = cload.Read_Struct(F.W3dPlaceholderStruct)
        if (!info) break
        const Name = string(cload, info.name_len)
        collection.ProxyList.push({ Name, Transform: info.transform.map((_, i) => info.transform[(i % 4) * 3 + (i >> 2)]!) })
        break
      }
      case F.W3D_CHUNK_POINTS:
        collection.SnapPoints = read_points(cload)
        break
    }
    cload.Close_Chunk()
  }
  return collection
}

export interface W3dDistLOD {
  kind: 'distlod'
  Name: string
  Lods: { Name: string; ResUpDist: number; ResDownDist: number }[]
}

/** DistLODDefClass::Load_W3D. */
export function Load_DistLOD(cload: ChunkLoadClass): W3dDistLOD | null {
  if (!cload.Open_Chunk() || cload.Cur_Chunk_ID() !== F.W3D_CHUNK_LODMODEL_HEADER) return null
  const header = cload.Read_Struct(F.W3dLODModelHeaderStruct)
  if (!header) return null
  cload.Close_Chunk()
  const distlod: W3dDistLOD = { kind: 'distlod', Name: header.Name, Lods: [] }
  for (let iLOD = 0; iLOD < header.NumLODs; iLOD++) {
    if (!cload.Open_Chunk() || cload.Cur_Chunk_ID() !== F.W3D_CHUNK_LOD) return null
    const lod = cload.Read_Struct(F.W3dLODStruct)
    if (!lod) return null
    distlod.Lods.push({ Name: lod.RenderObjName, ResUpDist: lod.LODMin, ResDownDist: lod.LODMax })
    cload.Close_Chunk()
  }
  return distlod
}

export interface W3dAggregate {
  kind: 'aggregate'
  Name: string
  Version: number
  Info: F.W3dAggregateInfoStruct
  Subobjects: F.W3dAggregateSubobjectStruct[]
  MiscInfo: F.W3dAggregateMiscInfo
}

/** RenderObjClass::CLASSID_HLOD */
const CLASSID_HLOD = 25

/** AggregateDefClass::Load_W3D. Textures that it wants replaced are obsolete, and the engine only counts them. */
export function Load_Aggregate(cload: ChunkLoadClass): W3dAggregate | null {
  const aggregate: W3dAggregate = {
    kind: 'aggregate', Name: '', Version: 0, Info: { BaseModelName: '', SubobjectCount: 0 }, Subobjects: [], MiscInfo: { OriginalClassID: CLASSID_HLOD, Flags: 0 },
  }
  while (cload.Open_Chunk()) {
    let ok = true
    switch (cload.Cur_Chunk_ID()) {
      case F.W3D_CHUNK_AGGREGATE_HEADER: {
        const header = cload.Read_Struct(F.W3dAggregateHeaderStruct)
        if (header) Object.assign(aggregate, header)
        ok = header !== null
        break
      }
      case F.W3D_CHUNK_AGGREGATE_INFO: {
        const info = cload.Read_Struct(F.W3dAggregateInfoStruct)
        ok = info !== null
        if (info) aggregate.Info = info
        for (let i = 0; info && ok && i < info.SubobjectCount; i++) {
          const subobj = cload.Read_Struct(F.W3dAggregateSubobjectStruct)
          if (subobj) aggregate.Subobjects.push(subobj)
          ok = subobj !== null
        }
        break
      }
      case F.W3D_CHUNK_TEXTURE_REPLACER_INFO:
        cload.Read_Struct(F.W3dTextureReplacerHeaderStruct)
        break
      case F.W3D_CHUNK_AGGREGATE_CLASS_INFO: {
        const info = cload.Read_Struct(F.W3dAggregateMiscInfo)
        if (info) aggregate.MiscInfo = info
        ok = info !== null
        break
      }
    }
    cload.Close_Chunk()
    if (!ok) return null
  }
  return aggregate
}

// ---- simple objects

export interface W3dBox extends F.W3dBoxStruct {
  kind: 'box'
}
export interface W3dNullObject extends F.W3dNullObjectStruct {
  kind: 'null'
}

/** BoxLoaderClass::Load_W3D. */
export function Load_Box(cload: ChunkLoadClass): W3dBox | null {
  const box = cload.Read_Struct(F.W3dBoxStruct)
  return box && { kind: 'box', ...box }
}

/** NullLoaderClass::Load_W3D. */
export function Load_Null(cload: ChunkLoadClass): W3dNullObject | null {
  const object = cload.Read_Struct(F.W3dNullObjectStruct)
  return object && { kind: 'null', ...object }
}

/** A glare. TypeName stands in the game's own list of dazzles. */
export interface W3dDazzle {
  kind: 'dazzle'
  Name: string
  TypeName: string
}

/** DazzlePrototypeClass::Load_W3D. */
export function Load_Dazzle(cload: ChunkLoadClass): W3dDazzle {
  const dazzle: W3dDazzle = { kind: 'dazzle', Name: '', TypeName: '' }
  while (cload.Open_Chunk()) {
    const id = cload.Cur_Chunk_ID()
    if (id === F.W3D_CHUNK_DAZZLE_NAME) dazzle.Name = string(cload)
    else if (id === F.W3D_CHUNK_DAZZLE_TYPENAME) dazzle.TypeName = string(cload)
    cload.Close_Chunk()
  }
  return dazzle
}

/** PrimitiveAnimationChannelClass: the keys of one value that changes with time. */
export interface W3dChannel {
  Time: number[]
  /** As many numbers for each key as the value has. */
  Value: number[]
}
export interface W3dRing {
  kind: 'ring'
  Name: string
  Definition: F.W3dRingStruct
  ColorChannel: W3dChannel
  AlphaChannel: W3dChannel
  InnerScaleChannel: W3dChannel
  OuterScaleChannel: W3dChannel
}
export interface W3dSphere {
  kind: 'sphere'
  Name: string
  Definition: F.W3dSphereStruct
  ColorChannel: W3dChannel
  AlphaChannel: W3dChannel
  ScaleChannel: W3dChannel
  /** X, Y, Z and W of a quaternion, then the intensity. */
  VectorChannel: W3dChannel
}
const CHUNKID_VARIABLES = 0x03150809
const VARID_KEY = 1

/** PrimitiveAnimationChannelClass::Load. A key is its value and then its time. */
function read_channel(cload: ChunkLoadClass, width: number): W3dChannel {
  const channel: W3dChannel = { Time: [], Value: [] }
  while (cload.Open_Chunk()) {
    if (cload.Cur_Chunk_ID() === CHUNKID_VARIABLES) {
      while (cload.Open_Micro_Chunk()) {
        if (cload.Cur_Micro_Chunk_ID() === VARID_KEY) {
          const key = numbers('f32', cload.Read((width + 1) * 4) ?? new Uint8Array((width + 1) * 4))
          channel.Value.push(...key.subarray(0, width))
          channel.Time.push(key[width]!)
        }
        cload.Close_Micro_Chunk()
      }
    }
    cload.Close_Chunk()
  }
  return channel
}
const none = (): W3dChannel => ({ Time: [], Value: [] })
const zeros = <S extends Struct>(s: S): StructOf<S> => readStruct(s, new Uint8Array(s.size))

/** RingPrototypeClass::Load. */
export function Load_Ring(cload: ChunkLoadClass): W3dRing {
  const ring: W3dRing = {
    kind: 'ring', Name: '', Definition: zeros(F.W3dRingStruct), ColorChannel: none(), AlphaChannel: none(), InnerScaleChannel: none(), OuterScaleChannel: none(),
  }
  while (cload.Open_Chunk()) {
    switch (cload.Cur_Chunk_ID()) {
      case F.CHUNKID_RING.CHUNKID_RING_DEF:
        ring.Definition = cload.Read_Struct(F.W3dRingStruct) ?? ring.Definition
        break
      case F.CHUNKID_RING.CHUNKID_COLOR_CHANNEL:
        ring.ColorChannel = read_channel(cload, 3)
        break
      case F.CHUNKID_RING.CHUNKID_ALPHA_CHANNEL:
        ring.AlphaChannel = read_channel(cload, 1)
        break
      case F.CHUNKID_RING.CHUNKID_INNER_SCALE_CHANNEL:
        ring.InnerScaleChannel = read_channel(cload, 2)
        break
      case F.CHUNKID_RING.CHUNKID_OUTER_SCALE_CHANNEL:
        ring.OuterScaleChannel = read_channel(cload, 2)
        break
    }
    cload.Close_Chunk()
  }
  ring.Name = ring.Definition.Name
  return ring
}

/** SpherePrototypeClass::Load. */
export function Load_Sphere(cload: ChunkLoadClass): W3dSphere {
  const sphere: W3dSphere = {
    kind: 'sphere', Name: '', Definition: zeros(F.W3dSphereStruct), ColorChannel: none(), AlphaChannel: none(), ScaleChannel: none(), VectorChannel: none(),
  }
  while (cload.Open_Chunk()) {
    switch (cload.Cur_Chunk_ID()) {
      case F.CHUNKID_SPHERE.CHUNKID_SPHERE_DEF:
        sphere.Definition = cload.Read_Struct(F.W3dSphereStruct) ?? sphere.Definition
        break
      case F.CHUNKID_SPHERE.CHUNKID_COLOR_CHANNEL:
        sphere.ColorChannel = read_channel(cload, 3)
        break
      case F.CHUNKID_SPHERE.CHUNKID_ALPHA_CHANNEL:
        sphere.AlphaChannel = read_channel(cload, 1)
        break
      case F.CHUNKID_SPHERE.CHUNKID_SCALE_CHANNEL:
        sphere.ScaleChannel = read_channel(cload, 3)
        break
      case F.CHUNKID_SPHERE.CHUNKID_VECTOR_CHANNEL:
        sphere.VectorChannel = read_channel(cload, 5)
        break
    }
    cload.Close_Chunk()
  }
  sphere.Name = sphere.Definition.Name
  return sphere
}

/** ParticleEmitterDefClass, with the numbers as they stand in the file: neither brought to version 2 nor made into colours and random generators. */
export interface W3dEmitter {
  kind: 'emitter'
  Name: string
  Version: number
  UserType: number
  UserString: string
  Info: F.W3dEmitterInfoStruct
  /** From here on null where the file is of version 1. In each list of keys the first is the value at the start. */
  InfoV2: F.W3dEmitterInfoStructV2 | null
  Props: F.W3dEmitterPropertyStruct | null
  ColorKeys: F.W3dEmitterColorKeyframeStruct[]
  OpacityKeys: F.W3dEmitterOpacityKeyframeStruct[]
  SizeKeys: F.W3dEmitterSizeKeyframeStruct[]
  LineProperties: F.W3dEmitterLinePropertiesStruct | null
  Rotation: { Header: F.W3dEmitterRotationHeaderStruct; Keys: F.W3dEmitterRotationKeyframeStruct[] } | null
  Frame: { Header: F.W3dEmitterFrameHeaderStruct; Keys: F.W3dEmitterFrameKeyframeStruct[] } | null
  BlurTime: { Header: F.W3dEmitterBlurTimeHeaderStruct; Keys: F.W3dEmitterBlurTimeKeyframeStruct[] } | null
  ExtraInfo: F.W3dEmitterExtraInfoStruct | null
}

/** Opens the next chunk, which has to be this one, and closes it again. */
function expected<T>(cload: ChunkLoadClass, id: number, read: () => T | null): T | null {
  if (!cload.Open_Chunk() || cload.Cur_Chunk_ID() !== id) return null
  const result = read()
  cload.Close_Chunk()
  return result
}

/** ParticleEmitterDefClass::Load_W3D. */
export function Load_Emitter(cload: ChunkLoadClass): W3dEmitter | null {
  const emitter = read_emitter(cload)
  if (!emitter) cload.Open_Chunk() // the C++ opens one more chunk before it looks whether the last one failed
  return emitter
}

function read_emitter(cload: ChunkLoadClass): W3dEmitter | null {
  const header = expected(cload, F.W3D_CHUNK_EMITTER_HEADER, () => cload.Read_Struct(F.W3dEmitterHeaderStruct))
  if (!header) return null
  const user = expected(cload, F.W3D_CHUNK_EMITTER_USER_DATA, () => {
    const info = cload.Read_Struct(F.W3dEmitterUserInfoStruct)
    if (!info) return null
    const param = info.SizeofStringParam > 0 ? cload.Read(info.SizeofStringParam) : new Uint8Array(0)
    return param && { UserType: info.Type, UserString: text(param) }
  })
  if (!user) return null
  const Info = expected(cload, F.W3D_CHUNK_EMITTER_INFO, () => cload.Read_Struct(F.W3dEmitterInfoStruct))
  if (!Info) return null
  const emitter: W3dEmitter = {
    kind: 'emitter', Name: header.Name, Version: header.Version, ...user, Info, InfoV2: null, Props: null, ColorKeys: [], OpacityKeys: [], SizeKeys: [],
    LineProperties: null, Rotation: null, Frame: null, BlurTime: null, ExtraInfo: null,
  }
  if (header.Version > 0x10000) {
    emitter.InfoV2 = expected(cload, F.W3D_CHUNK_EMITTER_INFOV2, () => cload.Read_Struct(F.W3dEmitterInfoStructV2))
    if (!emitter.InfoV2) return null
    emitter.Props = expected(cload, F.W3D_CHUNK_EMITTER_PROPS, () => {
      const info = cload.Read_Struct(F.W3dEmitterPropertyStruct)
      if (!info) return null
      emitter.ColorKeys = keys(cload, F.W3dEmitterColorKeyframeStruct, info.ColorKeyframes)
      emitter.OpacityKeys = keys(cload, F.W3dEmitterOpacityKeyframeStruct, info.OpacityKeyframes)
      emitter.SizeKeys = keys(cload, F.W3dEmitterSizeKeyframeStruct, info.SizeKeyframes)
      return info
    })
    if (!emitter.Props) return null
  }
  while (cload.Open_Chunk()) {
    let ok = true
    switch (cload.Cur_Chunk_ID()) {
      case F.W3D_CHUNK_EMITTER_LINE_PROPERTIES:
        ok = (emitter.LineProperties = cload.Read_Struct(F.W3dEmitterLinePropertiesStruct)) !== null
        break
      case F.W3D_CHUNK_EMITTER_ROTATION_KEYFRAMES:
        ok = (emitter.Rotation = keyframes(cload, F.W3dEmitterRotationHeaderStruct, F.W3dEmitterRotationKeyframeStruct)) !== null
        break
      case F.W3D_CHUNK_EMITTER_FRAME_KEYFRAMES:
        ok = (emitter.Frame = keyframes(cload, F.W3dEmitterFrameHeaderStruct, F.W3dEmitterFrameKeyframeStruct)) !== null
        break
      case F.W3D_CHUNK_EMITTER_BLUR_TIME_KEYFRAMES:
        ok = (emitter.BlurTime = keyframes(cload, F.W3dEmitterBlurTimeHeaderStruct, F.W3dEmitterBlurTimeKeyframeStruct)) !== null
        break
      case F.W3D_CHUNK_EMITTER_EXTRA_INFO:
        ok = (emitter.ExtraInfo = cload.Read_Struct(F.W3dEmitterExtraInfoStruct)) !== null
        break
    }
    cload.Close_Chunk()
    if (!ok) return null
  }
  return emitter
}

/** The first key is read in any case, and nobody looks whether a key was there. */
function keys<S extends Struct>(cload: ChunkLoadClass, s: S, count: number): StructOf<S>[] {
  return Array.from({ length: Math.max(count, 1) }, () => cload.Read_Struct(s) ?? zeros(s))
}

/** Read_Rotation_Keyframes and its like: the key at the start, then as many as the header says. */
function keyframes<H extends Struct, K extends Struct>(cload: ChunkLoadClass, header: H, key: K): { Header: StructOf<H>; Keys: StructOf<K>[] } | null {
  const Header = cload.Read_Struct(header)
  if (!Header) return null
  const Keys = [cload.Read_Struct(key) ?? zeros(key)]
  for (let i = 0; i < (Header as { KeyframeCount: number }).KeyframeCount; i++) {
    const next = cload.Read_Struct(key)
    if (!next) return null
    Keys.push(next)
  }
  return { Header, Keys }
}

// ---- files

export type W3dPrototype =
  | W3dMesh | W3dHLod | W3dHModel | W3dCollection | W3dDistLOD | W3dAggregate | W3dBox | W3dNullObject | W3dDazzle | W3dRing | W3dSphere | W3dEmitter

/** The loaders that the engine registers, by the chunk that each is for. */
const loaders: Record<number, ((cload: ChunkLoadClass) => W3dPrototype | null) | undefined> = {
  [F.W3D_CHUNK_MESH]: Load_Mesh,
  [F.W3D_CHUNK_HMODEL]: Load_HModel,
  [F.W3D_CHUNK_COLLECTION]: Load_Collection,
  [F.W3D_CHUNK_BOX]: Load_Box,
  [F.W3D_CHUNK_HLOD]: Load_HLod,
  [F.W3D_CHUNK_LODMODEL]: Load_DistLOD,
  [F.W3D_CHUNK_AGGREGATE]: Load_Aggregate,
  [F.W3D_CHUNK_NULL_OBJECT]: Load_Null,
  [F.W3D_CHUNK_DAZZLE]: Load_Dazzle,
  [F.W3D_CHUNK_RING]: Load_Ring,
  [F.W3D_CHUNK_SPHERE]: Load_Sphere,
  [F.W3D_CHUNK_EMITTER]: Load_Emitter,
}

/** What WW3DAssetManager::Load_Prototype gets from the loader of a chunk: null if there is none for it, or if the chunk is broken. */
export function Load_Prototype(cload: ChunkLoadClass): W3dPrototype | null {
  return loaders[cload.Cur_Chunk_ID()]?.(cload) ?? null
}

/** Who takes what a file holds. In the engine that is WW3DAssetManager. */
export interface W3dTaker {
  Load_Tree(cload: ChunkLoadClass): void
  Load_Anim(cload: ChunkLoadClass): void
  Load_Prototype(cload: ChunkLoadClass): void
}

/** WW3DAssetManager::Load_3D_Assets. */
export function Load_3D_Assets(cload: ChunkLoadClass, taker: W3dTaker): void {
  while (cload.Open_Chunk()) {
    switch (cload.Cur_Chunk_ID()) {
      case F.W3D_CHUNK_HIERARCHY:
        taker.Load_Tree(cload)
        break
      case F.W3D_CHUNK_ANIMATION:
      case F.W3D_CHUNK_COMPRESSED_ANIMATION:
      case F.W3D_CHUNK_MORPH_ANIMATION:
        taker.Load_Anim(cload)
        break
      default:
        taker.Load_Prototype(cload)
        break
    }
    cload.Close_Chunk()
  }
}

const names = new Map<number, string>()
for (const [name, id] of Object.entries(F)) if (/^(O_|OBSOLETE_)?W3D_CHUNK_/.test(name)) names.set(id as number, name)
const inner = (ids: Record<string, number>): Map<number, string> => new Map(Object.entries(ids).map(([name, id]) => [id, name]))
/** Rings and spheres count their chunks anew. */
const own = new Map([[F.W3D_CHUNK_RING, inner(F.CHUNKID_RING)], [F.W3D_CHUNK_SPHERE, inner(F.CHUNKID_SPHERE)]])

/** The name of a chunk, given by its id and those of the chunks around it, the outermost first. Without a name it is its number. */
export function Chunk_Name(ids: readonly number[]): string {
  const id = ids.at(-1)!
  const name = ids.length > 1 ? own.get(ids[0]!)?.get(id) ?? names.get(id) : names.get(id)
  return id === CHUNKID_VARIABLES ? 'CHUNKID_VARIABLES' : name ?? `0x${id.toString(16)}`
}
