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

//! What a mesh of a file looks like, made ready for drawing. Translated to Rust and changed: meshmatdesc.cpp (Post_Load_Process), vertmaterial.cpp, w3d_util.cpp (Convert_Shader), mapper.cpp and mesh.cpp, as far as they load.

use crate::own_name_begins;
use draw::model::{
    CASTS, HOUSE_COLOUR, MAPPER_ENVIRONMENT, MAPPER_GRID, MAPPER_LINEAR_OFFSET, Material, MeshParts, Part, PassParts, SKIN, SORT, Shader, TREAD_LEFT,
    TREAD_RIGHT,
};
use formats::w3d::{W3dMesh, W3dTexture, W3dVertexMaterial};
use formats::w3d_file::*;

/// `ColorSourceType`
const MATERIAL: u32 = 0;
const COLOR1: u32 = 1;
const NONE: u32 = u32::MAX;
const MAX_PASSES: usize = 4;

/// Convert_Shader, as ShaderClass keeps it
fn shader(from: &W3dShaderStruct, is_two_sided: bool) -> Shader {
    let bits = [
        (from.DepthCompare, 0),
        (from.DepthMask, 3),
        (1, 4), // colours are written
        (from.DestBlend, 5),
        (from.PriGradient, 10),
        (from.SecGradient, 13),
        (from.SrcBlend, 14),
        (from.Texturing, 16),
        (from.AlphaTest, 18),
        (!is_two_sided as u8, 19),
        (from.DetailColorFunc, 20),
        (from.DetailAlphaFunc, 24),
    ];
    Shader(bits.iter().fold(0, |word, &(value, shift)| word | (value as u32) << shift))
}

/// VertexMaterialClass while a mesh is made ready: the same one can belong to several passes.
struct Making {
    material: Material,
    /// UScale and VScale of the mappers of both stages
    scales: [[f32; 2]; 2],
    /// Which coordinates each stage takes, by the number of the array of the mesh
    sources: [usize; 2],
}

/// The number that a line NAME=VALUE of the mapper's words has, INIClass::Get_Float
fn argument(words: &[u8], name: &str, otherwise: f32) -> f32 {
    let words = String::from_utf8_lossy(words);
    let value = words
        .lines()
        .map(|line| line.split(';').next().unwrap())
        .filter_map(|line| line.split_once('='))
        .find(|(own, value)| own.trim() == name && !value.trim().is_empty());
    let Some((_, value)) = value else { return otherwise };
    let value = value.trim();
    let digits = value.len() - value.trim_start_matches(|c: char| c.is_ascii_digit() || "+-.eE".contains(c)).len();
    let number = (0..=digits).rev().find_map(|end| value[..end].parse::<f64>().ok()).map_or(otherwise, |number| number as f32);
    if value.contains('%') { number / 100.0 } else { number }
}

impl Making {
    fn new(from: Option<&W3dVertexMaterial>) -> Making {
        let white = Material {
            diffuse: [1.0; 4],
            ambient: [1.0; 3],
            emissive: [0.0; 3],
            is_lit: false,
            sources: [MATERIAL; 3],
            mappers: [0; 2],
            motions: [[0.0; 2]; 2],
            starts: [[0.0; 2]; 2],
        };
        let mut making = Making { material: white, scales: [[1.0; 2]; 2], sources: [0, 1] };
        let Some(W3dVertexMaterial { Info, MapperArgs, .. }) = from else { return making };
        let colour = |from: &W3dRGBStruct| [from.R, from.G, from.B].map(|part| part as f32 / 255.0);
        let material = &mut making.material;
        let [r, g, b] = colour(&Info.Diffuse);
        (material.diffuse, material.ambient, material.emissive) = ([r, g, b, Info.Opacity], colour(&Info.Ambient), colour(&Info.Emissive));
        for (stage, shift) in [(0, 16), (1, 8)] {
            let words = MapperArgs[stage].as_ref().map_or(&b""[..], |words| words.as_bytes());
            let moved = |name| argument(words, name, 0.0) * -0.001;
            (material.mappers[stage], material.motions[stage]) = match Info.Attributes >> shift & 0xff {
                1 => (MAPPER_ENVIRONMENT, [0.0; 2]),
                4 => {
                    making.scales[stage] = [argument(words, "UScale", 1.0), argument(words, "VScale", 1.0)];
                    (MAPPER_LINEAR_OFFSET, [moved("UPerSec"), moved("VPerSec")])
                }
                7 => (MAPPER_GRID, [(1000.0 / argument(words, "FPS", 1.0)).trunc(), (1 << argument(words, "Log2Width", 1.0) as u32) as f32]),
                _ => (0, [0.0; 2]),
            };
        }
        making
    }
}

/// Convert_Color of DX8Wrapper there and back, with a factor for each part
fn scale_color(color: u32, [r, g, b]: [f32; 3], opacity: f32) -> u32 {
    let part = |shift: u32, factor: f32| ((color >> shift & 0xff) as f32 / 255.0 * factor * 255.0) as i32 as u32 & 0xff;
    part(24, opacity) << 24 | part(16, r) << 16 | part(8, g) << 8 | part(0, b)
}

fn is_black(colour: [f32; 3]) -> bool {
    colour == [0.0; 3]
}
fn rgb([r, g, b, _]: [f32; 4]) -> [f32; 3] {
    [r, g, b]
}

/// One number for all, or one for each
fn each(ids: &Option<Vec<u32>>, at: usize) -> u32 {
    ids.as_ref().map_or(NONE, |ids| if ids.len() == 1 { ids[0] } else { ids.get(at).copied().unwrap_or(NONE) })
}

pub fn parts(mesh: &W3dMesh, bone: u32, has_treads: bool, skin: &mut dyn FnMut(&W3dTexture) -> u32) -> MeshParts {
    let desc = &mesh.DefMatDesc;
    let (vertices, triangles) = (mesh.Vertex.len(), mesh.Poly.len());
    let count = (mesh.MatInfo.PassCount as usize).min(MAX_PASSES);
    let pass_of = |pass: usize| desc.Passes.get(pass);
    let is_two_sided = mesh.Flags & FlagsType::TWO_SIDED != 0;

    // Install_UV_Array: coordinates that are the same lie there once, and a stage without any takes the first ones.
    let mut arrays: Vec<&Vec<[f32; 2]>> = Vec::new();
    let mut sources = [[0; 2]; MAX_PASSES];
    for (pass, stages) in desc.Passes.iter().enumerate().take(count) {
        for (stage, coordinates) in stages.Stages.iter().enumerate().take(2).filter_map(|(stage, from)| Some((stage, from.UV.as_ref()?))) {
            sources[pass][stage] = arrays.iter().position(|array| *array == coordinates).unwrap_or(arrays.len());
            if sources[pass][stage] == arrays.len() {
                arrays.push(coordinates);
            }
        }
    }

    // Those of the file, then one for each pass that has none
    let mut makings: Vec<Making> = mesh.VertexMaterials.iter().map(|material| Making::new(Some(material))).collect();
    let mut made = [NONE; MAX_PASSES];
    let of_vertex = |made: &[u32; MAX_PASSES], pass: usize, vertex: usize| {
        if made[pass] != NONE { made[pass] } else { each(&pass_of(pass).unwrap().VertexMaterialIds, vertex) }
    };
    let mut colours = desc.ColorArray.clone();
    let has_colour = |pass: usize| pass_of(pass).is_some_and(|pass| pass.DCGSource);
    let mut only_emissive = [false; MAX_PASSES];
    let mut stays_lit = false;
    let mut used_in: Vec<Vec<usize>> = Vec::new();
    for pass in 0..count {
        if pass_of(pass).is_none_or(|pass| pass.VertexMaterialIds.is_none()) {
            made[pass] = makings.len() as u32;
            makings.push(Making::new(None));
        }
        let mut used: Vec<usize> = (0..vertices).map(|vertex| of_vertex(&made, pass, vertex) as usize).filter(|&number| number < makings.len()).collect();
        used.dedup();
        for &number in &used {
            let making = &mut makings[number];
            making.material.sources = [if has_colour(pass) { COLOR1 } else { MATERIAL }, making.material.sources[1], MATERIAL];
            making.material.is_lit = mesh.Flags & FlagsType::PRELIT_VERTEX == 0;
            making.sources = sources[pass];
        }
        let any = |part: fn(&Material) -> [f32; 3]| used.iter().any(|&number| !is_black(part(&makings[number].material)));
        let [diffuse, ambient, emissive] = [any(|material| rgb(material.diffuse)), any(|material| material.ambient), any(|material| material.emissive)];
        only_emissive[pass] = !diffuse && !ambient && emissive;
        if let Some(colours) = colours.as_mut().filter(|_| has_colour(pass)) {
            stays_lit |= !only_emissive[pass] && count != 1;
            if only_emissive[pass] || ((diffuse || ambient) && !emissive) {
                // The colour of the material goes into those of the vertices.
                for &number in &used {
                    let source = |is_used: bool| if is_used { COLOR1 } else { MATERIAL };
                    makings[number].material.sources = [source(diffuse || only_emissive[pass]), source(ambient), MATERIAL];
                }
                for (vertex, colour) in colours.iter_mut().enumerate() {
                    if let Some(Making { material, .. }) = makings.get(of_vertex(&made, pass, vertex) as usize) {
                        let factor = if diffuse {
                            rgb(material.diffuse)
                        } else if ambient {
                            material.ambient
                        } else {
                            material.emissive
                        };
                        *colour = scale_color(*colour, factor, material.diffuse[3]);
                    }
                }
            }
        }
        used_in.push(used);
    }
    // Where all passes glow and reflect nothing the light does not count.
    if !stays_lit && colours.is_some() {
        for pass in (0..count).filter(|&pass| only_emissive[pass] && has_colour(pass)) {
            used_in[pass].iter().for_each(|&number| makings[number].material.is_lit = false);
        }
    }

    let is_tread = has_treads && own_name_begins(&mesh.Name, b"TREADS") && makings.iter().any(|making| making.material.mappers[0] == MAPPER_LINEAR_OFFSET);
    let tread = if own_name_begins(&mesh.Name, b"TREADSR") { TREAD_RIGHT } else { TREAD_LEFT };
    let flags = [
        (mesh.Flags & FlagsType::SKIN != 0 && mesh.VertexBoneLink.is_some(), SKIN),
        (mesh.Flags & FlagsType::SORT != 0, SORT),
        (casts(mesh), CASTS),
        (own_name_begins(&mesh.Name, b"HOUSECOLOR"), HOUSE_COLOUR),
        (is_tread, tread),
    ];
    let flags = flags.iter().filter(|(has, _)| *has).fold(0, |flags, (_, flag)| flags | flag);

    let passes = (0..count).map(|pass| {
        // Materials by the order in which vertices ask for them
        let mut order: Vec<u32> = Vec::new();
        let at_place =
            |list: &mut Vec<u32>, number: u32| list.iter().position(|&known| known == number).unwrap_or_else(|| (list.push(number), list.len() - 1).1) as u32;
        let material_of: Vec<u32> = (0..vertices).map(|vertex| at_place(&mut order, of_vertex(&made, pass, vertex))).collect();
        let nothing = Making::new(None);
        let makings: Vec<&Making> = order.iter().map(|&number| makings.get(number as usize).unwrap_or(&nothing)).collect();
        let coordinates = |stage: usize| -> Vec<[f32; 2]> {
            let Some(first) = makings.first() else { return Vec::new() };
            let [u, v] = first.scales[stage];
            arrays.get(first.sources[stage]).map_or_else(|| vec![[0.0; 2]; vertices], |array| array.iter().map(|at| [at[0] * u, at[1] * v]).collect())
        };
        let mut parts: Vec<Part> = Vec::new();
        let part_of = (0..triangles).map(|triangle| {
            let ids = pass_of(pass);
            let texture =
                |stage: usize| ids.and_then(|pass| pass.Stages.get(stage)).and_then(|stage| mesh.Textures.get(each(&stage.TextureIds, triangle) as usize));
            let own = ids.and_then(|pass| mesh.Shaders.get(each(&pass.ShaderIds, triangle) as usize)).cloned().unwrap_or_default();
            let part = Part { shader: shader(&own, is_two_sided), texture: texture(0).map_or(0, &mut *skin), detail: texture(1).map_or(0, &mut *skin) };
            parts.iter().position(|known| *known == part).unwrap_or_else(|| (parts.push(part), parts.len() - 1).1) as u32
        });
        let part_of = part_of.collect();
        PassParts {
            coordinates: coordinates(0),
            detail: coordinates(1),
            materials: makings.iter().map(|making| making.material.clone()).collect(),
            material_of,
            colours: colours.clone().unwrap_or_else(|| vec![u32::MAX; vertices]),
            parts,
            part_of,
        }
    });
    let passes = passes.collect();
    let links = if flags & SKIN != 0 { mesh.VertexBoneLink.iter().flatten().map(|&bone| bone as u32).collect() } else { Vec::new() };
    MeshParts {
        bone: if flags & SKIN != 0 { 0 } else { bone },
        flags,
        level: mesh.SortLevel as u32,
        places: mesh.Vertex.clone(),
        normals: mesh.VertexNorm.clone(),
        links,
        corners: mesh.Poly.iter().flatten().map(|&corner| corner as u32).collect(),
        passes,
    }
}

/// MeshClass::Take_Attributes and castsVolume: what one sees through throws no shadow, unless the file says so.
fn casts(mesh: &W3dMesh) -> bool {
    let first = mesh.DefMatDesc.Passes.first().and_then(|pass| pass.ShaderIds.as_ref());
    let mut shaders = first.into_iter().flatten().filter_map(|&id| mesh.Shaders.get(id as usize));
    let lets_through = mesh.Flags & FlagsType::SORT != 0 || shaders.any(|shader| shader.AlphaTest == 1 || shader.DestBlend != 0 || shader.SrcBlend != 1);
    !lets_through || mesh.Flags & FlagsType::CAST_SHADOW != 0
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_words_of_a_mapper() {
        let words = b"UPerSec=-0.5 ; to the left\r\nVPerSec = 25%\r\nUScale=\r\nVScale=2x";
        assert_eq!(["UPerSec", "VPerSec", "UScale", "VScale", "UOffset"].map(|name| argument(words, name, 7.0)), [-0.5, 0.25, 7.0, 2.0, 7.0]);
    }

    #[test]
    fn colours_of_vertices_take_that_of_the_material() {
        assert_eq!(scale_color(0xff80_4020, [1.0, 0.5, 0.0], 1.0), 0xff80_2000);
    }

    /// Two triangles of one square, the second with another texture, whose colours lie on the corners: the light does not count, since the material only glows.
    #[test]
    fn a_mesh_that_only_glows() {
        let glowing = W3dVertexMaterialStruct { Emissive: W3dRGBStruct { R: 255, G: 255, B: 255 }, Opacity: 1.0, ..Default::default() };
        let mut mesh = W3dMesh {
            Name: "BOX.HouseColor01".into(),
            Vertex: vec![[0.0; 3]; 4],
            VertexNorm: vec![[0.0; 3]; 4],
            Poly: vec![[0, 1, 2], [0, 2, 3]],
            VertexMaterials: vec![W3dVertexMaterial { Info: glowing, ..Default::default() }],
            Shaders: vec![W3dShaderStruct { SrcBlend: 1, Texturing: 1, ..Default::default() }],
            Textures: ["a.tga", "b.tga"].map(|name| W3dTexture { Name: name.into(), Info: None }).to_vec(),
            ..Default::default()
        };
        mesh.MatInfo.PassCount = 1;
        let stage = formats::w3d::W3dTextureStage { TextureIds: Some(vec![0, 1]), UV: Some(vec![[0.5; 2]; 4]) };
        let pass = formats::w3d::W3dMaterialPass { VertexMaterialIds: Some(vec![0]), ShaderIds: Some(vec![0]), DCGSource: true, Stages: vec![stage] };
        mesh.DefMatDesc = formats::w3d::W3dMatDesc { Passes: vec![pass], ColorArray: Some(vec![0xff80_80ff; 4]) };
        let made = parts(&mesh, 0, false, &mut |texture| texture.Name[0] as u32);
        assert_eq!(made.flags, CASTS | HOUSE_COLOUR);
        let pass = &made.passes[0];
        assert_eq!(pass.parts.iter().map(|part| part.texture).collect::<Vec<_>>(), [b'a' as u32, b'b' as u32]);
        assert_eq!((pass.part_of.as_slice(), pass.materials.len(), pass.materials[0].is_lit), (&[0, 1][..], 1, false));
        // The second stage has no coordinates of its own and takes the first ones.
        assert_eq!((pass.detail[3], pass.colours[0]), ([0.5; 2], 0xff80_80ff));
    }
}
