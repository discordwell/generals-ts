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

//! Translated to Rust and changed: meshmdlio.cpp, and what these files read: meshgeometry.cpp, aabtree.cpp, vertmaterial.cpp, texture.cpp, hlod.cpp, hmdldef.cpp, distlod.cpp, collect.cpp, snappts.cpp,
//! boxrobj.cpp, nullrobj.cpp, dazzle.cpp, ringobj.cpp, sphereobj.cpp, prim_anim.h, part_ldr.cpp, agg_def.cpp, and Load_3D_Assets of assetmgr.cpp.
//!
//! Each function reads what the C++ function of the same name reads, with the same ways to fail. What the engine makes of it (materials, textures, objects to draw) is not done here. Bones and their
//! animations are in `htree` and `hanim`.

use crate::canon::{Canon, Sink, canon};
use crate::chunkio::*;
use crate::structs::FromBytes;
use crate::w3d_file::*;
use text::AsciiString;

// ---- meshes

#[derive(Clone, Default, Debug)]
pub struct W3dVertexMaterial {
    pub Name: Option<AsciiString>,
    pub Info: W3dVertexMaterialStruct,
    /// For the stages 0 and 1: lines like those of an INI file.
    pub MapperArgs: [Option<AsciiString>; 2],
}
#[derive(Clone, Default, Debug)]
pub struct W3dTexture {
    pub Name: AsciiString,
    pub Info: Option<W3dTextureInfoStruct>,
}
#[derive(Clone, Default, Debug)]
pub struct W3dTextureStage {
    /// One number for the whole mesh, or one for each triangle; 0xffffffff is none.
    pub TextureIds: Option<Vec<u32>>,
    /// One for each vertex. V is turned already, as in the C++: 1 - V of the file.
    pub UV: Option<Vec<[f32; 2]>>,
}
#[derive(Clone, Default, Debug)]
pub struct W3dMaterialPass {
    /// One number for the whole mesh, or one for each vertex.
    pub VertexMaterialIds: Option<Vec<u32>>,
    /// One number for the whole mesh, or one for each triangle.
    pub ShaderIds: Option<Vec<u32>>,
    /// Whether the diffuse colour comes from ColorArray and not from the vertex material.
    pub DCGSource: bool,
    pub Stages: Vec<W3dTextureStage>,
}
/// MeshMatDescClass, as far as a file fills it.
#[derive(Clone, Default, Debug)]
pub struct W3dMatDesc {
    pub Passes: Vec<W3dMaterialPass>,
    /// Alpha, red, green and blue in one number for each vertex. All passes share it.
    pub ColorArray: Option<Vec<u32>>,
}
#[derive(Clone, Default, Debug)]
pub struct W3dMap3 {
    pub Filename: AsciiString,
    pub Info: W3dMap3Struct,
}
/// A material of a file older than version 4.
#[derive(Clone, Default, Debug)]
pub struct W3dMaterial3 {
    pub Name: AsciiString,
    pub Info: W3dMaterial3Struct,
    pub DCMap: Option<W3dMap3>,
    /// The engine takes it only where the diffuse colour is black.
    pub SIMap: Option<W3dMap3>,
}
#[derive(Clone, Default, Debug)]
pub struct W3dAABTree {
    /// Min, then Max.
    pub Bounds: Vec<[f32; 6]>,
    /// With the highest bit set the node is a leaf: number of its first entry in PolyIndices.
    pub FrontOrPoly0: Vec<u32>,
    pub BackOrPolyCount: Vec<u32>,
    pub PolyIndices: Vec<u32>,
}
#[derive(Clone, Default, Debug)]
pub struct W3dMesh {
    pub Name: AsciiString,
    pub Header: W3dMeshHeader3Struct,
    /// One byte in the engine.
    pub SortLevel: i8,
    /// Bits of FlagsType.
    pub Flags: u32,
    pub Vertex: Vec<[f32; 3]>,
    pub VertexNorm: Vec<[f32; 3]>,
    pub Poly: Vec<[u16; 3]>,
    pub PolySurfaceType: Vec<u8>,
    /// Normal and negative distance. The engine computes them anew from the vertices whenever it needs them.
    pub PlaneEq: Vec<[f32; 4]>,
    pub VertexShadeIdx: Option<Vec<u32>>,
    /// The bone of each vertex of a skin.
    pub VertexBoneLink: Option<Vec<u16>>,
    pub UserText: Option<AsciiString>,
    pub CullTree: Option<W3dAABTree>,
    pub MatInfo: W3dMaterialInfoStruct,
    pub Shaders: Vec<W3dShaderStruct>,
    pub VertexMaterials: Vec<W3dVertexMaterial>,
    pub Textures: Vec<W3dTexture>,
    pub DefMatDesc: W3dMatDesc,
    /// The second set of materials: what the file holds twice. What is missing here is taken from DefMatDesc.
    pub AlternateMatDesc: W3dMatDesc,
    /// Only in files older than version 4: materials, and the material of each triangle.
    pub Materials3: Vec<W3dMaterial3>,
    pub PerTriMaterials: Option<Vec<u16>>,
}
canon! {
    W3dVertexMaterial { Name, Info, MapperArgs }
    W3dTexture { Name, Info }
    W3dTextureStage { TextureIds, UV }
    W3dMaterialPass { VertexMaterialIds, ShaderIds, DCGSource, Stages }
    W3dMatDesc { Passes, ColorArray }
    W3dMap3 { Filename, Info }
    W3dMaterial3 { Name, Info, DCMap, SIMap }
    W3dAABTree { Bounds, FrontOrPoly0, BackOrPolyCount, PolyIndices }
    W3dMesh {
        Name, Header, SortLevel, Flags, Vertex, VertexNorm, Poly, PolySurfaceType, PlaneEq, VertexShadeIdx, VertexBoneLink, UserText, CullTree, MatInfo, Shaders, VertexMaterials, Textures, DefMatDesc,
        AlternateMatDesc, Materials3, PerTriMaterials,
    }
}

/// Stands for MeshLoadContextClass: what is known while a mesh is read.
struct Context {
    PrelitChunkID: u32,
    CurPass: usize,
    CurTexStage: usize,
    LoadedDIG: bool,
}

fn grown<T: Default>(list: &mut Vec<T>, index: usize) -> &mut T {
    if list.len() <= index {
        list.resize_with(index + 1, T::default)
    }
    &mut list[index]
}
impl W3dMatDesc {
    fn pass(&mut self, context: &Context) -> &mut W3dMaterialPass {
        grown(&mut self.Passes, context.CurPass)
    }
    fn stage(&mut self, context: &Context) -> &mut W3dTextureStage {
        grown(&mut self.pass(context).Stages, context.CurTexStage)
    }
}

/// DX8Wrapper::Convert_Color cuts off. A byte that only becomes a float and a byte again stays the same.
fn Convert_Color([r, g, b, a]: [f32; 4]) -> u32 {
    ((a * 255.0) as u32) << 24 | ((r * 255.0) as u32) << 16 | ((g * 255.0) as u32) << 8 | (b * 255.0) as u32
}
fn unit(byte: u32) -> f32 {
    (byte & 0xff) as f32 / 255.0
}

/// Not in the C++. No model has as many points or faces, objects or keys; the header of a damaged file can say so, and room is made for them before anybody reads.
const MOST_POINTS: u32 = 1 << 24;
const MOST_PARTS: u32 = 1 << 16;

impl W3dMesh {
    pub fn Load_W3D(chunk: &Chunk) -> Option<W3dMesh> {
        let mut chunks = chunk.chunks();
        let Header: W3dMeshHeader3Struct = chunks.expect(W3D_CHUNK_MESH_HEADER3)?.one()?;
        let mut Name = Header.ContainerName.clone();
        if !Name.is_empty() {
            Name.push(b'.')
        }
        Name.append(&Header.MeshName);

        let (vertices, triangles) = (Header.NumVertices as usize, Header.NumTris as usize);
        if vertices.max(triangles) > MOST_POINTS as usize {
            return None; // No such mesh: the header is damaged.
        }
        let mut mesh = W3dMesh {
            Name,
            SortLevel: Header.SortLevel as i8,
            Vertex: vec![[0.0; 3]; vertices],
            VertexNorm: vec![[0.0; 3]; vertices],
            Poly: vec![[0; 3]; triangles],
            PolySurfaceType: vec![0; triangles],
            PlaneEq: vec![[0.0; 4]; triangles],
            MatInfo: W3dMaterialInfoStruct { PassCount: 1, ..Default::default() },
            Header,
            ..Default::default()
        };
        let mut context = Context { PrelitChunkID: u32::MAX, CurPass: 0, CurTexStage: 0, LoadedDIG: false };

        let attributes = mesh.Header.Attributes;
        if mesh.Header.Version >= 0x40001 {
            mesh.Flags |= match attributes & W3D_MESH_FLAG_GEOMETRY_TYPE_MASK {
                W3D_MESH_FLAG_GEOMETRY_TYPE_CAMERA_ALIGNED => FlagsType::ALIGNED,
                W3D_MESH_FLAG_GEOMETRY_TYPE_CAMERA_ORIENTED => FlagsType::ORIENTED,
                W3D_MESH_FLAG_GEOMETRY_TYPE_SKIN => FlagsType::SKIN | FlagsType::ALLOW_NPATCHES,
                _ => 0,
            }
        }
        for (attribute, flag) in [
            (W3D_MESH_FLAG_TWO_SIDED, FlagsType::TWO_SIDED),
            (W3D_MESH_FLAG_CAST_SHADOW, FlagsType::CAST_SHADOW),
            (W3D_MESH_FLAG_NPATCHABLE, FlagsType::ALLOW_NPATCHES),
        ] {
            if attributes & attribute != 0 {
                mesh.Flags |= flag
            }
        }

        if attributes & W3D_MESH_FLAG_PRELIT_MASK != 0 {
            // The game sets WW3D::PRELIT_MODE_LIGHTMAP_MULTI_PASS and nothing else.
            if attributes & W3D_MESH_FLAG_PRELIT_LIGHTMAP_MULTI_PASS != 0 {
                context.PrelitChunkID = W3D_CHUNK_PRELIT_LIGHTMAP_MULTI_PASS;
                mesh.Flags |= FlagsType::PRELIT_LIGHTMAP_MULTI_PASS;
            } else if attributes & W3D_MESH_FLAG_PRELIT_VERTEX != 0 {
                context.PrelitChunkID = W3D_CHUNK_PRELIT_VERTEX;
                mesh.Flags |= FlagsType::PRELIT_VERTEX;
            } else {
                context.PrelitChunkID = W3D_CHUNK_PRELIT_UNLIT;
            }
        } else if attributes & OBSOLETE_W3D_MESH_FLAG_LIGHTMAPPED != 0 {
            mesh.Flags |= FlagsType::PRELIT_LIGHTMAP_MULTI_PASS;
        }

        // The C++ does not look at the result: a mesh whose chunks end too early is used as far as it was read.
        let _ = chunks.try_for_each(|chunk| mesh.read_chunk(&chunk, &mut context));

        if mesh.Flags & FlagsType::SKIN != 0 {
            // Files older than version 3 lack the root bone.
            if mesh.Header.Version < 0x30000 {
                mesh.VertexBoneLink.iter_mut().flatten().for_each(|bone| *bone = bone.wrapping_add(1));
            }
            // From post_process. A mesh that can be hit and has no tree gets one from Generate_Culling_Tree, which is not done here.
            mesh.CullTree = None;
        }
        Some(mesh)
    }

    /// None for WW3D_ERROR_LOAD_FAILED.
    fn read_chunk(&mut self, chunk: &Chunk, context: &mut Context) -> Option<()> {
        let (vertices, triangles) = (self.Vertex.len(), self.Poly.len());
        let all = |there, count| (there == count).then_some(());
        match chunk.id {
            W3D_CHUNK_VERTICES => {
                let there;
                (self.Vertex, there) = chunk.read().many(vertices);
                all(there, vertices)
            }
            W3D_CHUNK_SURRENDER_NORMALS | W3D_CHUNK_VERTEX_NORMALS => {
                let there;
                (self.VertexNorm, there) = chunk.read().many(vertices);
                all(there, vertices)
            }
            W3D_CHUNK_TEXCOORDS => {
                // Texture coordinates of a mesh older than version 4.
                let uv = chunk.read().all(vertices)?;
                self.DefMatDesc.stage(context).UV = Some(turned(uv));
                Some(())
            }
            W3D_CHUNK_MATERIALS3 => self.read_v3_materials(chunk),
            W3D_CHUNK_TRIANGLES => {
                let there = triangles.min(chunk.data.len() / W3dTriStruct::SIZE);
                for (i, bytes) in chunk.data.chunks_exact(W3dTriStruct::SIZE).take(there).enumerate() {
                    self.Poly[i] = <[u32; 3]>::from_bytes(bytes).map(|vertex| vertex as u16);
                    self.PolySurfaceType[i] = u32::from_bytes(&bytes[12..]) as u8;
                    let [x, y, z, distance] = <[f32; 4]>::from_bytes(&bytes[16..]);
                    self.PlaneEq[i] = [x, y, z, -distance];
                }
                all(there, triangles)
            }
            W3D_CHUNK_PER_TRI_MATERIALS => {
                if self.Header.NumMaterials == 1 {
                    return Some(());
                }
                let (materials, there) = chunk.read().many(triangles);
                self.PerTriMaterials = Some(materials);
                all(there, triangles)
            }
            W3D_CHUNK_MESH_USER_TEXT => {
                self.UserText.get_or_insert_with(|| chunk.string());
                Some(())
            }
            W3D_CHUNK_VERTEX_COLORS => {
                if self.DefMatDesc.ColorArray.is_none() {
                    let (colors, there) = chunk.read().many::<W3dRGBStruct>(vertices);
                    self.DefMatDesc.ColorArray =
                        Some(colors.iter().map(|c| Convert_Color([unit(c.R as u32), unit(c.G as u32), unit(c.B as u32), 1.0])).collect());
                    all(there, vertices)?;
                }
                self.DefMatDesc.pass(context).DCGSource = true;
                Some(())
            }
            W3D_CHUNK_VERTEX_INFLUENCES => {
                let (influences, there) = chunk.read().many::<[u16; W3dVertInfStruct::SIZE / 2]>(vertices);
                self.VertexBoneLink = Some(influences.iter().map(|bone| bone[0]).collect());
                all(there, vertices)?;
                self.Flags |= FlagsType::SKIN;
                Some(())
            }
            W3D_CHUNK_VERTEX_SHADE_INDICES => {
                let (indices, there) = chunk.read().many(vertices);
                self.VertexShadeIdx = Some(indices);
                all(there, vertices)
            }
            W3D_CHUNK_PRELIT_UNLIT | W3D_CHUNK_PRELIT_VERTEX | W3D_CHUNK_PRELIT_LIGHTMAP_MULTI_PASS | W3D_CHUNK_PRELIT_LIGHTMAP_MULTI_TEXTURE => {
                if chunk.id == context.PrelitChunkID {
                    // read_chunks of the C++ does not look at the result.
                    let _ = chunk.chunks().try_for_each(|chunk| self.read_material_chunk(&chunk, context));
                }
                Some(())
            }
            W3D_CHUNK_AABTREE => {
                self.CullTree = Some(read_aabtree(chunk));
                Some(())
            }
            _ => self.read_material_chunk(chunk, context),
        }
    }

    /// What stands in the mesh itself or in one of its chunks for light that is baked in.
    fn read_material_chunk(&mut self, chunk: &Chunk, context: &mut Context) -> Option<()> {
        match chunk.id {
            W3D_CHUNK_MATERIAL_INFO => self.MatInfo = chunk.one()?,
            W3D_CHUNK_VERTEX_MATERIALS => {
                for chunk in chunk.chunks() {
                    self.VertexMaterials.push(Load_Vertex_Material(&chunk)?)
                }
            }
            W3D_CHUNK_SHADERS => {
                let mut read = chunk.read();
                for _ in 0..self.MatInfo.ShaderCount {
                    self.Shaders.push(read.one()?)
                }
            }
            W3D_CHUNK_TEXTURES => self.Textures.extend(chunk.chunks().take_while(|chunk| chunk.id == W3D_CHUNK_TEXTURE).map(|chunk| Load_Texture(&chunk))),
            W3D_CHUNK_MATERIAL_PASS => {
                context.CurTexStage = 0;
                self.DefMatDesc.pass(context);
                for chunk in chunk.chunks() {
                    self.read_pass_chunk(&chunk, context)?
                }
                context.CurPass += 1;
            }
            _ => {}
        }
        Some(())
    }

    fn read_pass_chunk(&mut self, chunk: &Chunk, context: &mut Context) -> Option<()> {
        let (vertices, triangles) = (self.Vertex.len(), self.Poly.len());
        match chunk.id {
            W3D_CHUNK_VERTEX_MATERIAL_IDS => {
                let mut pass = self.DefMatDesc.pass(context);
                if pass.VertexMaterialIds.is_some() {
                    pass = self.AlternateMatDesc.pass(context)
                }
                pass.VertexMaterialIds = Some(read_ids(chunk, vertices));
            }
            W3D_CHUNK_SHADER_IDS => {
                let mut pass = self.DefMatDesc.pass(context);
                if pass.ShaderIds.is_some() {
                    pass = self.AlternateMatDesc.pass(context)
                }
                let ids = pass.ShaderIds.insert(read_ids(chunk, triangles));
                if context.CurPass == 0 && self.SortLevel as u32 == SORT_LEVEL_NONE {
                    let sorted = |shader: &W3dShaderStruct| {
                        shader.DestBlend as u32 != W3DSHADER_DESTBLENDFUNC_ZERO && shader.AlphaTest as u32 == W3DSHADER_ALPHATEST_DISABLE
                    };
                    if ids.iter().any(|&id| self.Shaders.get(id as usize).is_some_and(sorted)) {
                        self.Flags |= FlagsType::SORT
                    }
                }
            }
            W3D_CHUNK_DCG => {
                // Of several arrays of colours the first counts. Only where light is baked into the vertices, the alpha of the later ones replaces that of the first.
                let desc = if self.DefMatDesc.pass(context).DCGSource { &mut self.AlternateMatDesc } else { &mut self.DefMatDesc };
                let colors = || chunk.read().unchecked::<[u8; 4]>(vertices);
                match &mut desc.ColorArray {
                    None => desc.ColorArray = Some(colors().iter().map(|c| Convert_Color(c.map(|byte| unit(byte as u32)))).collect()),
                    Some(known) if context.PrelitChunkID == W3D_CHUNK_PRELIT_VERTEX => {
                        for (dcg, color) in known.iter_mut().zip(colors()) {
                            *dcg = Convert_Color([unit(*dcg >> 16), unit(*dcg >> 8), unit(*dcg), unit(color[3] as u32)])
                        }
                    }
                    Some(_) => {}
                }
                desc.pass(context).DCGSource = true;
            }
            W3D_CHUNK_DIG => {
                // Light for each vertex is multiplied into the colours.
                let desc = if context.LoadedDIG { &mut self.AlternateMatDesc } else { &mut self.DefMatDesc };
                context.LoadedDIG = true;
                let before = desc.ColorArray.take();
                let light = chunk.read().unchecked::<[u8; 4]>(vertices);
                let mixed = light.iter().enumerate().map(|(i, light)| {
                    let [r, g, b, _] = light.map(|byte| unit(byte as u32));
                    match &before {
                        None => Convert_Color([r, g, b, 1.0]),
                        Some(before) => Convert_Color([unit(before[i] >> 16) * r, unit(before[i] >> 8) * g, unit(before[i]) * b, unit(before[i] >> 24)]),
                    }
                });
                desc.ColorArray = Some(mixed.collect());
                desc.pass(context).DCGSource = true;
            }
            W3D_CHUNK_TEXTURE_STAGE => {
                for chunk in chunk.chunks() {
                    self.read_stage_chunk(&chunk, context)?
                }
                context.CurTexStage += 1;
            }
            _ => {}
        }
        Some(())
    }

    fn read_stage_chunk(&mut self, chunk: &Chunk, context: &Context) -> Option<()> {
        match chunk.id {
            W3D_CHUNK_TEXTURE_IDS => {
                let ids = read_ids(chunk, self.Poly.len());
                let mut stage = self.DefMatDesc.stage(context);
                if stage.TextureIds.is_some() {
                    stage = self.AlternateMatDesc.stage(context)
                }
                // Where no triangle has a texture, the C++ sets nothing, and a second list still finds the place free.
                if ids.iter().any(|&id| id != u32::MAX) {
                    stage.TextureIds = Some(ids)
                }
            }
            W3D_CHUNK_STAGE_TEXCOORDS | W3D_CHUNK_TEXCOORDS => {
                let mut stage = self.DefMatDesc.stage(context);
                if stage.UV.is_some() {
                    stage = self.AlternateMatDesc.stage(context)
                }
                stage.UV = Some(turned(chunk.read().unchecked(chunk.data.len() / 8)));
            }
            // The engine goes over them.
            W3D_CHUNK_PER_FACE_TEXCOORD_IDS if chunk.size != 12 * self.Poly.len() => return None,
            _ => {}
        }
        Some(())
    }

    fn read_v3_materials(&mut self, chunk: &Chunk) -> Option<()> {
        fn read_map(chunk: &Chunk) -> Option<W3dMap3> {
            let mut chunks = chunk.chunks();
            Some(W3dMap3 { Filename: chunks.expect(W3D_CHUNK_MAP3_FILENAME)?.string(), Info: chunks.expect(W3D_CHUNK_MAP3_INFO)?.one()? })
        }
        let mut chunks = chunk.chunks();
        for _ in 0..self.Header.NumMaterials {
            let mut chunks = chunks.expect(W3D_CHUNK_MATERIAL3)?.chunks();
            let mut material = W3dMaterial3 {
                Name: chunks.expect(W3D_CHUNK_MATERIAL3_NAME)?.string(),
                Info: chunks.expect(W3D_CHUNK_MATERIAL3_INFO)?.one()?,
                ..Default::default()
            };
            if material.Info.Attributes & W3DMATERIAL_USE_ALPHA != 0 {
                self.Flags |= FlagsType::SORT
            }
            for chunk in chunks {
                match chunk.id {
                    W3D_CHUNK_MATERIAL3_DC_MAP => material.DCMap = Some(read_map(&chunk)?),
                    W3D_CHUNK_MATERIAL3_SI_MAP => material.SIMap = Some(read_map(&chunk)?),
                    _ => {}
                }
            }
            self.Materials3.push(material);
        }
        Some(())
    }
}

fn read_aabtree(chunk: &Chunk) -> W3dAABTree {
    let mut chunks = chunk.chunks();
    let header: W3dMeshAABTreeHeader = chunks.next().and_then(|chunk| chunk.one()).unwrap_or_default();
    let (nodes, polys) = (header.NodeCount.min(MOST_POINTS) as usize, header.PolyCount.min(MOST_POINTS) as usize);
    let mut tree = W3dAABTree { Bounds: vec![[0.0; 6]; nodes], FrontOrPoly0: vec![0; nodes], BackOrPolyCount: vec![0; nodes], PolyIndices: vec![0; polys] };
    for chunk in chunks {
        match chunk.id {
            W3D_CHUNK_AABTREE_POLYINDICES => {
                if let Some(indices) = chunk.read().all(polys) {
                    tree.PolyIndices = indices
                }
            }
            W3D_CHUNK_AABTREE_NODES => {
                for (i, node) in chunk.read().unchecked::<[u32; W3dMeshAABTreeNode::SIZE / 4]>(nodes).iter().enumerate() {
                    tree.Bounds[i] = std::array::from_fn(|k| f32::from_bits(node[k]));
                    tree.FrontOrPoly0[i] = node[6];
                    tree.BackOrPolyCount[i] = node[7];
                }
            }
            _ => {}
        }
    }
    tree
}

/// The conversion of `1.0f - V`.
fn turned(mut uv: Vec<[f32; 2]>) -> Vec<[f32; 2]> {
    uv.iter_mut().for_each(|[_, v]| *v = 1.0 - *v);
    uv
}

/// One number for all, or one for each of count.
fn read_ids(chunk: &Chunk, count: usize) -> Vec<u32> {
    chunk.read().unchecked(if chunk.size == 4 { 1 } else { count })
}

/// VertexMaterialClass::Load_W3D.
fn Load_Vertex_Material(chunk: &Chunk) -> Option<W3dVertexMaterial> {
    let mut vmat = W3dVertexMaterial::default();
    for chunk in chunk.chunks() {
        match chunk.id {
            W3D_CHUNK_VERTEX_MATERIAL_NAME => vmat.Name = Some(chunk.string()),
            W3D_CHUNK_VERTEX_MATERIAL_INFO => vmat.Info = chunk.one()?,
            W3D_CHUNK_VERTEX_MAPPER_ARGS0 => vmat.MapperArgs[0] = Some(chunk.string()),
            W3D_CHUNK_VERTEX_MAPPER_ARGS1 => vmat.MapperArgs[1] = Some(chunk.string()),
            _ => {}
        }
    }
    Some(vmat)
}

fn Load_Texture(chunk: &Chunk) -> W3dTexture {
    let mut texture = W3dTexture::default();
    for chunk in chunk.chunks() {
        match chunk.id {
            W3D_CHUNK_TEXTURE_NAME => texture.Name = chunk.string(),
            W3D_CHUNK_TEXTURE_INFO => texture.Info = chunk.one(),
            _ => {}
        }
    }
    texture
}

// ---- models made of several objects

/// HLodDefClass::SubObjectArrayClass: objects and the bones they hang on.
#[derive(Clone, Debug)]
pub struct SubObjectArray {
    pub MaxScreenSize: f32,
    pub ModelName: Vec<AsciiString>,
    pub BoneIndex: Vec<i32>,
}
impl Default for SubObjectArray {
    fn default() -> Self {
        SubObjectArray { MaxScreenSize: f32::MAX, ModelName: Vec::new(), BoneIndex: Vec::new() }
    }
}
#[derive(Clone, Default, Debug)]
pub struct W3dHLodProxy {
    pub BoneIndex: i32,
    pub Name: AsciiString,
}
#[derive(Clone, Default, Debug)]
pub struct W3dHLod {
    pub Name: AsciiString,
    pub HierarchyTreeName: AsciiString,
    /// From the coarsest to the finest.
    pub Lod: Vec<SubObjectArray>,
    pub Aggregates: SubObjectArray,
    /// Names for bones, which the game looks up.
    pub ProxyArray: Option<Vec<W3dHLodProxy>>,
}

impl W3dHLod {
    /// HLodDefClass::Load_W3D.
    pub fn Load_W3D(chunk: &Chunk) -> Option<W3dHLod> {
        let mut chunks = chunk.chunks();
        let header: W3dHLodHeaderStruct = chunks.expect(W3D_CHUNK_HLOD_HEADER)?.one()?;
        let mut hlod = W3dHLod { Name: header.Name, HierarchyTreeName: header.HierarchyName, ..Default::default() };
        for _ in 0..header.LodCount {
            hlod.Lod.push(read_sub_objects(&chunks.expect(W3D_CHUNK_HLOD_LOD_ARRAY)?).unwrap_or_default());
        }
        for chunk in chunks {
            match chunk.id {
                W3D_CHUNK_HLOD_AGGREGATE_ARRAY => {
                    if let Some(aggregates) = read_sub_objects(&chunk) {
                        hlod.Aggregates = aggregates
                    }
                }
                W3D_CHUNK_HLOD_PROXY_ARRAY => hlod.ProxyArray = read_proxy_array(&chunk),
                _ => {}
            }
        }
        Some(hlod)
    }
}

/// HLodDefClass::SubObjectArrayClass::Load_W3D. As many as there are.
fn read_sub_objects(chunk: &Chunk) -> Option<SubObjectArray> {
    let mut chunks = chunk.chunks();
    let header: W3dHLodArrayHeaderStruct = chunks.expect(W3D_CHUNK_HLOD_SUB_OBJECT_ARRAY_HEADER)?.one()?;
    let mut lod = SubObjectArray { MaxScreenSize: header.MaxScreenSize, ..Default::default() };
    for subobjdef in (0..header.ModelCount).map_while(|_| chunks.expect(W3D_CHUNK_HLOD_SUB_OBJECT)?.one::<W3dHLodSubObjectStruct>()) {
        lod.ModelName.push(subobjdef.Name);
        lod.BoneIndex.push(subobjdef.BoneIndex as i32);
    }
    Some(lod)
}

fn read_proxy_array(chunk: &Chunk) -> Option<Vec<W3dHLodProxy>> {
    let mut chunks = chunk.chunks();
    let header: W3dHLodArrayHeaderStruct = chunks.expect(W3D_CHUNK_HLOD_SUB_OBJECT_ARRAY_HEADER)?.one()?;
    let mut proxies = vec![W3dHLodProxy::default(); header.ModelCount.min(MOST_PARTS) as usize];
    for proxy in &mut proxies {
        let Some(subobjdef) = chunks.expect(W3D_CHUNK_HLOD_SUB_OBJECT).and_then(|chunk| chunk.one::<W3dHLodSubObjectStruct>()) else { break };
        *proxy = W3dHLodProxy { BoneIndex: subobjdef.BoneIndex as i32, Name: subobjdef.Name };
    }
    Some(proxies)
}

#[derive(Clone, Default, Debug)]
pub struct W3dHModelNode {
    pub RenderObjName: AsciiString,
    pub PivotID: u32,
}
/// The older kind of model.
#[derive(Clone, Default, Debug)]
pub struct W3dHModel {
    pub Name: AsciiString,
    pub BasePoseName: AsciiString,
    pub SubObjects: Vec<W3dHModelNode>,
    pub SnapPoints: Option<Vec<[f32; 3]>>,
}
impl W3dHModel {
    /// HModelDefClass::Load_W3D.
    pub fn Load_W3D(chunk: &Chunk) -> Option<W3dHModel> {
        let mut chunks = chunk.chunks();
        let header: W3dHModelHeaderStruct = chunks.expect(W3D_CHUNK_HMODEL_HEADER)?.one()?;
        let mut hmodel = W3dHModel { Name: header.Name, BasePoseName: header.HierarchyName, ..Default::default() };
        let pre30 = header.Version < 0x30000;
        for chunk in chunks {
            match chunk.id {
                W3D_CHUNK_NODE | W3D_CHUNK_COLLISION_NODE | W3D_CHUNK_SKIN_NODE => {
                    let con: W3dHModelNodeStruct = chunk.one()?;
                    let mut RenderObjName = hmodel.Name.clone();
                    RenderObjName.push(b'.');
                    RenderObjName.append(&con.RenderObjName);
                    RenderObjName.truncate(2 * W3D_NAME_LEN as usize - 1);
                    let pivot = con.PivotIdx as u32;
                    hmodel.SubObjects.push(W3dHModelNode { RenderObjName, PivotID: if !pre30 { pivot } else { (pivot + 1) & 0xffff } });
                }
                W3D_CHUNK_POINTS => hmodel.SnapPoints = Some(read_points(&chunk)),
                _ => {}
            }
        }
        Some(hmodel)
    }
}

/// SnapPointsClass::Load_W3D.
fn read_points(chunk: &Chunk) -> Vec<[f32; 3]> {
    chunk.read().all(chunk.size / 12).unwrap_or_default()
}

#[derive(Clone, Default, Debug)]
pub struct W3dProxy {
    pub Name: AsciiString,
    /// Three rows of four, as in Matrix3D.
    pub Transform: [f32; 12],
}
#[derive(Clone, Default, Debug)]
pub struct W3dCollection {
    pub Name: AsciiString,
    pub ObjectNames: Vec<AsciiString>,
    pub ProxyList: Vec<W3dProxy>,
    pub SnapPoints: Option<Vec<[f32; 3]>>,
}
impl W3dCollection {
    /// CollectionDefClass::Load.
    pub fn Load_W3D(chunk: &Chunk) -> Option<W3dCollection> {
        let mut chunks = chunk.chunks();
        let header: W3dCollectionHeaderStruct = chunks.expect(W3D_CHUNK_COLLECTION_HEADER)?.one()?;
        let mut collection = W3dCollection { Name: header.Name, ..Default::default() };
        for chunk in chunks {
            match chunk.id {
                W3D_CHUNK_COLLECTION_OBJ_NAME => collection.ObjectNames.push(chunk.string()),
                W3D_CHUNK_PLACEHOLDER => {
                    let mut read = chunk.read();
                    let Some(info) = read.one::<W3dPlaceholderStruct>() else { continue };
                    let Name = read.bytes(info.name_len as usize).map(crate::structs::text).unwrap_or_default();
                    collection.ProxyList.push(W3dProxy { Name, Transform: std::array::from_fn(|i| info.transform[(i % 4) * 3 + (i >> 2)]) });
                }
                W3D_CHUNK_POINTS => collection.SnapPoints = Some(read_points(&chunk)),
                _ => {}
            }
        }
        Some(collection)
    }
}

#[derive(Clone, Default, Debug)]
pub struct W3dLod {
    pub Name: AsciiString,
    pub ResUpDist: f32,
    pub ResDownDist: f32,
}
#[derive(Clone, Default, Debug)]
pub struct W3dDistLOD {
    pub Name: AsciiString,
    pub Lods: Vec<W3dLod>,
}
impl W3dDistLOD {
    /// DistLODDefClass::Load_W3D.
    pub fn Load_W3D(chunk: &Chunk) -> Option<W3dDistLOD> {
        let mut chunks = chunk.chunks();
        let header: W3dLODModelHeaderStruct = chunks.expect(W3D_CHUNK_LODMODEL_HEADER)?.one()?;
        let mut distlod = W3dDistLOD { Name: header.Name, Lods: Vec::new() };
        for _ in 0..header.NumLODs {
            let lod: W3dLODStruct = chunks.expect(W3D_CHUNK_LOD)?.one()?;
            distlod.Lods.push(W3dLod { Name: lod.RenderObjName, ResUpDist: lod.LODMin, ResDownDist: lod.LODMax });
        }
        Some(distlod)
    }
}

/// RenderObjClass::CLASSID_HLOD
const CLASSID_HLOD: u32 = 25;

#[derive(Clone, Debug)]
pub struct W3dAggregate {
    pub Name: AsciiString,
    pub Version: u32,
    pub Info: W3dAggregateInfoStruct,
    pub Subobjects: Vec<W3dAggregateSubobjectStruct>,
    pub MiscInfo: W3dAggregateMiscInfo,
}
impl W3dAggregate {
    /// AggregateDefClass::Load_W3D. Textures that it wants replaced are obsolete, and the engine only counts them.
    pub fn Load_W3D(chunk: &Chunk) -> Option<W3dAggregate> {
        let mut aggregate = W3dAggregate {
            Name: AsciiString::new(),
            Version: 0,
            Info: Default::default(),
            Subobjects: Vec::new(),
            MiscInfo: W3dAggregateMiscInfo { OriginalClassID: CLASSID_HLOD, Flags: 0 },
        };
        for chunk in chunk.chunks() {
            match chunk.id {
                W3D_CHUNK_AGGREGATE_HEADER => {
                    let header: W3dAggregateHeaderStruct = chunk.one()?;
                    (aggregate.Name, aggregate.Version) = (header.Name, header.Version);
                }
                W3D_CHUNK_AGGREGATE_INFO => {
                    let mut read = chunk.read();
                    aggregate.Info = read.one()?;
                    for _ in 0..aggregate.Info.SubobjectCount {
                        aggregate.Subobjects.push(read.one()?)
                    }
                }
                W3D_CHUNK_AGGREGATE_CLASS_INFO => aggregate.MiscInfo = chunk.one()?,
                _ => {}
            }
        }
        Some(aggregate)
    }
}
canon! {
    SubObjectArray { MaxScreenSize, ModelName, BoneIndex }
    W3dHLodProxy { BoneIndex, Name }
    W3dHLod { Name, HierarchyTreeName, Lod, Aggregates, ProxyArray }
    W3dHModelNode { RenderObjName, PivotID }
    W3dHModel { Name, BasePoseName, SubObjects, SnapPoints }
    W3dProxy { Name, Transform }
    W3dCollection { Name, ObjectNames, ProxyList, SnapPoints }
    W3dLod { Name, ResUpDist, ResDownDist }
    W3dDistLOD { Name, Lods }
    W3dAggregate { Name, Version, Info, Subobjects, MiscInfo }
}

// ---- simple objects

/// A glare. TypeName stands in the game's own list of dazzles.
#[derive(Clone, Default, Debug)]
pub struct W3dDazzle {
    pub Name: AsciiString,
    pub TypeName: AsciiString,
}
impl W3dDazzle {
    /// DazzlePrototypeClass::Load_W3D.
    pub fn Load_W3D(chunk: &Chunk) -> W3dDazzle {
        let mut dazzle = W3dDazzle::default();
        for chunk in chunk.chunks() {
            match chunk.id {
                W3D_CHUNK_DAZZLE_NAME => dazzle.Name = chunk.string(),
                W3D_CHUNK_DAZZLE_TYPENAME => dazzle.TypeName = chunk.string(),
                _ => {}
            }
        }
        dazzle
    }
}

/// PrimitiveAnimationChannelClass: the keys of one value that changes with time.
#[derive(Clone, Debug)]
pub struct W3dChannel<const WIDTH: usize> {
    pub Time: Vec<f32>,
    pub Value: Vec<[f32; WIDTH]>,
}
impl<const WIDTH: usize> Default for W3dChannel<WIDTH> {
    fn default() -> Self {
        W3dChannel { Time: Vec::new(), Value: Vec::new() }
    }
}
impl<const WIDTH: usize> Canon for W3dChannel<WIDTH> {
    fn canon(&self, sink: &mut Sink) {
        sink.field("Time", &self.Time);
        sink.field("Value", &self.Value);
    }
}
impl<const WIDTH: usize> W3dChannel<WIDTH> {
    /// PrimitiveAnimationChannelClass::Load. A key is its value and then its time.
    fn Load(chunk: &Chunk) -> Self {
        const CHUNKID_VARIABLES: u32 = 0x03150809;
        const VARID_KEY: u8 = 1;
        let mut channel = Self::default();
        for (id, key) in chunk.chunks().filter(|chunk| chunk.id == CHUNKID_VARIABLES).flat_map(|chunk| MicroChunks(chunk.data)) {
            if id == VARID_KEY {
                let whole = key.len() >= (WIDTH + 1) * 4;
                channel.Value.push(if whole { FromBytes::from_bytes(key) } else { [0.0; WIDTH] });
                channel.Time.push(if whole { FromBytes::from_bytes(&key[WIDTH * 4..]) } else { 0.0 });
            }
        }
        channel
    }
}

#[derive(Clone, Default, Debug)]
pub struct W3dRing {
    pub Name: AsciiString,
    pub Definition: W3dRingStruct,
    pub ColorChannel: W3dChannel<3>,
    pub AlphaChannel: W3dChannel<1>,
    pub InnerScaleChannel: W3dChannel<2>,
    pub OuterScaleChannel: W3dChannel<2>,
}
impl W3dRing {
    /// RingPrototypeClass::Load.
    pub fn Load_W3D(chunk: &Chunk) -> W3dRing {
        let mut ring = W3dRing::default();
        for chunk in chunk.chunks() {
            match chunk.id {
                CHUNKID_RING::CHUNKID_RING_DEF => ring.Definition = chunk.one().unwrap_or(ring.Definition),
                CHUNKID_RING::CHUNKID_COLOR_CHANNEL => ring.ColorChannel = W3dChannel::Load(&chunk),
                CHUNKID_RING::CHUNKID_ALPHA_CHANNEL => ring.AlphaChannel = W3dChannel::Load(&chunk),
                CHUNKID_RING::CHUNKID_INNER_SCALE_CHANNEL => ring.InnerScaleChannel = W3dChannel::Load(&chunk),
                CHUNKID_RING::CHUNKID_OUTER_SCALE_CHANNEL => ring.OuterScaleChannel = W3dChannel::Load(&chunk),
                _ => {}
            }
        }
        ring.Name = ring.Definition.Name.clone();
        ring
    }
}

#[derive(Clone, Default, Debug)]
pub struct W3dSphere {
    pub Name: AsciiString,
    pub Definition: W3dSphereStruct,
    pub ColorChannel: W3dChannel<3>,
    pub AlphaChannel: W3dChannel<1>,
    pub ScaleChannel: W3dChannel<3>,
    /// X, Y, Z and W of a quaternion, then the intensity.
    pub VectorChannel: W3dChannel<5>,
}
impl W3dSphere {
    /// SpherePrototypeClass::Load.
    pub fn Load_W3D(chunk: &Chunk) -> W3dSphere {
        let mut sphere = W3dSphere::default();
        for chunk in chunk.chunks() {
            match chunk.id {
                CHUNKID_SPHERE::CHUNKID_SPHERE_DEF => sphere.Definition = chunk.one().unwrap_or(sphere.Definition),
                CHUNKID_SPHERE::CHUNKID_COLOR_CHANNEL => sphere.ColorChannel = W3dChannel::Load(&chunk),
                CHUNKID_SPHERE::CHUNKID_ALPHA_CHANNEL => sphere.AlphaChannel = W3dChannel::Load(&chunk),
                CHUNKID_SPHERE::CHUNKID_SCALE_CHANNEL => sphere.ScaleChannel = W3dChannel::Load(&chunk),
                CHUNKID_SPHERE::CHUNKID_VECTOR_CHANNEL => sphere.VectorChannel = W3dChannel::Load(&chunk),
                _ => {}
            }
        }
        sphere.Name = sphere.Definition.Name.clone();
        sphere
    }
}

/// The key at the start, and then as many as the header says.
#[derive(Clone, Default, Debug)]
pub struct Keyframes<H, K> {
    pub Header: H,
    pub Keys: Vec<K>,
}
impl<H: Canon, K: Canon> Canon for Keyframes<H, K> {
    fn canon(&self, sink: &mut Sink) {
        sink.field("Header", &self.Header);
        sink.field("Keys", &self.Keys);
    }
}
/// ParticleEmitterDefClass, with the numbers as they stand in the file: neither brought to version 2 nor made into colours and random generators.
#[derive(Clone, Default, Debug)]
pub struct W3dEmitter {
    pub Name: AsciiString,
    pub Version: u32,
    pub UserType: u32,
    pub UserString: AsciiString,
    pub Info: W3dEmitterInfoStruct,
    /// From here on none where the file is of version 1. In each list of keys the first is the value at the start.
    pub InfoV2: Option<W3dEmitterInfoStructV2>,
    pub Props: Option<W3dEmitterPropertyStruct>,
    pub ColorKeys: Vec<W3dEmitterColorKeyframeStruct>,
    pub OpacityKeys: Vec<W3dEmitterOpacityKeyframeStruct>,
    pub SizeKeys: Vec<W3dEmitterSizeKeyframeStruct>,
    pub LineProperties: Option<W3dEmitterLinePropertiesStruct>,
    pub Rotation: Option<Keyframes<W3dEmitterRotationHeaderStruct, W3dEmitterRotationKeyframeStruct>>,
    pub Frame: Option<Keyframes<W3dEmitterFrameHeaderStruct, W3dEmitterFrameKeyframeStruct>>,
    pub BlurTime: Option<Keyframes<W3dEmitterBlurTimeHeaderStruct, W3dEmitterBlurTimeKeyframeStruct>>,
    pub ExtraInfo: Option<W3dEmitterExtraInfoStruct>,
}
canon! {
    W3dDazzle { Name, TypeName }
    W3dRing { Name, Definition, ColorChannel, AlphaChannel, InnerScaleChannel, OuterScaleChannel }
    W3dSphere { Name, Definition, ColorChannel, AlphaChannel, ScaleChannel, VectorChannel }
    W3dEmitter { Name, Version, UserType, UserString, Info, InfoV2, Props, ColorKeys, OpacityKeys, SizeKeys, LineProperties, Rotation, Frame, BlurTime, ExtraInfo }
}
impl W3dEmitter {
    /// ParticleEmitterDefClass::Load_W3D.
    pub fn Load_W3D(chunk: &Chunk) -> Option<W3dEmitter> {
        let mut chunks = chunk.chunks();
        let header: W3dEmitterHeaderStruct = chunks.expect(W3D_CHUNK_EMITTER_HEADER)?.one()?;
        let mut user = chunks.expect(W3D_CHUNK_EMITTER_USER_DATA)?.read();
        let info: W3dEmitterUserInfoStruct = user.one()?;
        let mut emitter = W3dEmitter {
            Name: header.Name,
            Version: header.Version,
            UserType: info.Type,
            UserString: crate::structs::text(user.bytes(info.SizeofStringParam as usize)?),
            Info: chunks.expect(W3D_CHUNK_EMITTER_INFO)?.one()?,
            ..Default::default()
        };
        if emitter.Version > 0x10000 {
            emitter.InfoV2 = Some(chunks.expect(W3D_CHUNK_EMITTER_INFOV2)?.one()?);
            let mut read = chunks.expect(W3D_CHUNK_EMITTER_PROPS)?.read();
            let info: W3dEmitterPropertyStruct = read.one()?;
            emitter.ColorKeys = keys(&mut read, info.ColorKeyframes);
            emitter.OpacityKeys = keys(&mut read, info.OpacityKeyframes);
            emitter.SizeKeys = keys(&mut read, info.SizeKeyframes);
            emitter.Props = Some(info);
        }
        for chunk in chunks {
            match chunk.id {
                W3D_CHUNK_EMITTER_LINE_PROPERTIES => emitter.LineProperties = Some(chunk.one()?),
                W3D_CHUNK_EMITTER_ROTATION_KEYFRAMES => {
                    emitter.Rotation = Some(keyframes(&chunk, |header: &W3dEmitterRotationHeaderStruct| header.KeyframeCount)?)
                }
                W3D_CHUNK_EMITTER_FRAME_KEYFRAMES => emitter.Frame = Some(keyframes(&chunk, |header: &W3dEmitterFrameHeaderStruct| header.KeyframeCount)?),
                W3D_CHUNK_EMITTER_BLUR_TIME_KEYFRAMES => {
                    emitter.BlurTime = Some(keyframes(&chunk, |header: &W3dEmitterBlurTimeHeaderStruct| header.KeyframeCount)?)
                }
                W3D_CHUNK_EMITTER_EXTRA_INFO => emitter.ExtraInfo = Some(chunk.one()?),
                _ => {}
            }
        }
        Some(emitter)
    }
}

/// The first key is read in any case, and nobody looks whether a key was there.
fn keys<K: FromBytes + Clone + Default>(read: &mut Read, count: u32) -> Vec<K> {
    read.many(count.max(1) as usize).0
}
/// Read_Rotation_Keyframes and its like.
fn keyframes<H: FromBytes, K: FromBytes + Clone + Default>(chunk: &Chunk, count: impl Fn(&H) -> u32) -> Option<Keyframes<H, K>> {
    let mut read = chunk.read();
    let Header = read.one()?;
    let mut Keys = vec![read.one().unwrap_or_default()];
    for _ in 0..count(&Header) {
        Keys.push(read.one()?)
    }
    Some(Keyframes { Header, Keys })
}

// ---- files

#[derive(Clone, Debug)]
pub enum W3dPrototype {
    Mesh(Box<W3dMesh>),
    HModel(W3dHModel),
    Collection(W3dCollection),
    Box(W3dBoxStruct),
    HLod(W3dHLod),
    DistLOD(W3dDistLOD),
    Aggregate(W3dAggregate),
    Null(W3dNullObjectStruct),
    Dazzle(W3dDazzle),
    Ring(Box<W3dRing>),
    Sphere(Box<W3dSphere>),
    Emitter(Box<W3dEmitter>),
}
impl W3dPrototype {
    /// What WW3DAssetManager::Load_Prototype gets from the loader of a chunk: none if there is none for it, or if the chunk is broken.
    pub fn Load_W3D(chunk: &Chunk) -> Option<W3dPrototype> {
        Some(match chunk.id {
            W3D_CHUNK_MESH => Self::Mesh(Box::new(W3dMesh::Load_W3D(chunk)?)),
            W3D_CHUNK_HMODEL => Self::HModel(W3dHModel::Load_W3D(chunk)?),
            W3D_CHUNK_COLLECTION => Self::Collection(W3dCollection::Load_W3D(chunk)?),
            W3D_CHUNK_BOX => Self::Box(chunk.one()?),
            W3D_CHUNK_HLOD => Self::HLod(W3dHLod::Load_W3D(chunk)?),
            W3D_CHUNK_LODMODEL => Self::DistLOD(W3dDistLOD::Load_W3D(chunk)?),
            W3D_CHUNK_AGGREGATE => Self::Aggregate(W3dAggregate::Load_W3D(chunk)?),
            W3D_CHUNK_NULL_OBJECT => Self::Null(chunk.one()?),
            W3D_CHUNK_DAZZLE => Self::Dazzle(W3dDazzle::Load_W3D(chunk)),
            W3D_CHUNK_RING => Self::Ring(Box::new(W3dRing::Load_W3D(chunk))),
            W3D_CHUNK_SPHERE => Self::Sphere(Box::new(W3dSphere::Load_W3D(chunk))),
            W3D_CHUNK_EMITTER => Self::Emitter(Box::new(W3dEmitter::Load_W3D(chunk)?)),
            _ => return None,
        })
    }
    pub fn Get_Name(&self) -> &AsciiString {
        match self {
            Self::Mesh(it) => &it.Name,
            Self::HModel(it) => &it.Name,
            Self::Collection(it) => &it.Name,
            Self::Box(it) => &it.Name,
            Self::HLod(it) => &it.Name,
            Self::DistLOD(it) => &it.Name,
            Self::Aggregate(it) => &it.Name,
            Self::Null(it) => &it.Name,
            Self::Dazzle(it) => &it.Name,
            Self::Ring(it) => &it.Name,
            Self::Sphere(it) => &it.Name,
            Self::Emitter(it) => &it.Name,
        }
    }
}
impl Canon for W3dPrototype {
    fn canon(&self, sink: &mut Sink) {
        let mut one = |kind: &str, it: &dyn Fn(&mut Sink)| {
            kind.canon(sink);
            it(sink)
        };
        match self {
            Self::Mesh(it) => one("mesh", &|sink| it.canon(sink)),
            Self::HModel(it) => one("hmodel", &|sink| it.canon(sink)),
            Self::Collection(it) => one("collection", &|sink| it.canon(sink)),
            Self::Box(it) => one("box", &|sink| it.canon(sink)),
            Self::HLod(it) => one("hlod", &|sink| it.canon(sink)),
            Self::DistLOD(it) => one("distlod", &|sink| it.canon(sink)),
            Self::Aggregate(it) => one("aggregate", &|sink| it.canon(sink)),
            Self::Null(it) => one("null", &|sink| it.canon(sink)),
            Self::Dazzle(it) => one("dazzle", &|sink| it.canon(sink)),
            Self::Ring(it) => one("ring", &|sink| it.canon(sink)),
            Self::Sphere(it) => one("sphere", &|sink| it.canon(sink)),
            Self::Emitter(it) => one("emitter", &|sink| it.canon(sink)),
        }
    }
}
