//! The ground: two pictures for each cell with an edge between them, a third one where three kinds of ground meet, the light of the sun on each corner, clouds and unevenness over all of it, as in `HeightMapRenderObjClass`.
//! All of a map lies on the card once, in pieces of 16 by 16 cells, and a picture takes one call for each row of pieces in sight.

use std::ops::Range;

use crate::format::Plain;
use crate::gl;
use crate::model::Words;
use crate::pose::{Vector, cross, dot};
use crate::shader::{self, Program, Traits, VEILED};

const PIECE: usize = 16;

/// What the page hands over, before the heights and the cells
#[repr(C)]
#[derive(Clone, Copy, Default)]
pub struct GroundHead {
    pub columns: u32,
    pub rows: u32,
    pub border: u32,
    /// The numbers of the pictures: all kinds of ground in one, the clouds, the unevenness. 0 is white.
    pub tiles: u32,
    pub clouds: u32,
    pub noise: u32,
    /// How many cells have a third picture
    pub thirds: u32,
    pub cell: f32,
    pub step: f32,
    /// Of the first sun alone, as in the original
    pub ambient: Vector,
    /// Towards the light, and its colour
    pub suns: [[Vector; 2]; 3],
}
impl Plain for GroundHead {}

/// The pictures of a cell: the corners are below left, below right, above right, above left.
#[repr(C)]
#[derive(Clone, Copy, Default)]
struct Cell {
    first: [[f32; 2]; 4],
    second: [[f32; 2]; 4],
    /// How much of the second one there is at each corner
    alpha: [u8; 4],
    is_flipped: u32,
}
impl Plain for Cell {}

#[repr(C)]
#[derive(Clone, Copy, Default)]
struct Third {
    column: u32,
    row: u32,
    picture: [[f32; 2]; 4],
    alpha: [u8; 4],
    is_flipped: u32,
}
impl Plain for Third {}

#[repr(C)]
#[derive(Clone, Copy, Default)]
struct Corner {
    /// Column, row and height as the map has them
    place: [u16; 3],
    spare: u16,
    first: [u16; 2],
    second: [u16; 2],
    /// The light of the sun, and how much of the second picture there is
    colour: [u8; 4],
    normal: [i8; 4],
}

const CORNERS: [[usize; 2]; 4] = [[0, 0], [1, 0], [1, 1], [0, 1]];

struct Piece {
    /// In the world
    bounds: [Vector; 2],
    triangles: Range<u32>,
}

/// What goes to the card
struct Soil {
    corners: Vec<Corner>,
    triangles: Vec<u32>,
}

impl Soil {
    fn add(&mut self, corners: [Corner; 4], first: &[[f32; 2]; 4], second: &[[f32; 2]; 4], alpha: &[u8; 4], is_flipped: bool) {
        let at = self.corners.len() as u32;
        let sixteen = |[u, v]: [f32; 2]| [u, v].map(|k| (k * 65535.0 + 0.5) as u16);
        self.corners.extend(corners.iter().enumerate().map(|(k, corner)| {
            let [r, g, b, _] = corner.colour;
            Corner { first: sixteen(first[k]), second: sixteen(second[k]), colour: [r, g, b, alpha[k]], ..*corner }
        }));
        // The cut goes from below left to above right, or across that.
        self.triangles.extend(if is_flipped { [1, 3, 0, 1, 2, 3] } else { [0, 2, 3, 0, 1, 2] }.map(|k| at + k));
    }
}

pub struct Ground {
    pub head: GroundHead,
    array: u32,
    pieces: Vec<Piece>,
    pieces_across: usize,
    thirds: Range<u32>,
    /// For all cells, and for the third pictures
    programs: [Program; 2],
    /// The height of each corner, and whether the cell above and to the right of it is cut the other way
    pub height_map: u32,
    /// The highest and the lowest ground
    pub heights: [f32; 2],
}

impl Ground {
    pub fn read(from: &mut Words) -> Option<Ground> {
        let head = from.rows::<GroundHead>(1)?[0];
        let (columns, rows) = (head.columns as usize, head.rows as usize);
        let heights = from.words(columns * rows)?;
        let cells = from.rows::<Cell>((columns - 1) * (rows - 1))?;
        let thirds = from.rows::<Third>(head.thirds as usize)?;

        let height = |column: usize, row: usize| heights[row.min(rows - 1) * columns + column.min(columns - 1)];
        let corner_at = |column: usize, row: usize| {
            let apart = |a: u32, b: u32| head.step * (a as f32 - b as f32);
            // The slope over two cells
            let across = [2.0 * head.cell, 0.0, apart(height(column + 1, row), height(column.saturating_sub(1), row))];
            let along = [0.0, 2.0 * head.cell, apart(height(column, row + 1), height(column, row.saturating_sub(1)))];
            let normal = cross(across, along);
            let length = dot(normal, normal).sqrt();
            let normal = normal.map(|k| k / length);
            let mut light = head.ambient;
            for [way, colour] in head.suns {
                let shade = dot(way, normal);
                let shade = if shade < 0.0 { 0.0 } else { shade };
                light = std::array::from_fn(|k| light[k] + shade * colour[k]);
            }
            let byte = |k: f32| if k > 1.0 { 255 } else { (k * 255.0) as u8 };
            let [r, g, b] = light.map(byte);
            Corner {
                place: [column as u16, row as u16, height(column, row) as u16],
                colour: [r, g, b, 0],
                normal: [normal[0], normal[1], normal[2], 0.0].map(|k| (k * 127.0) as i8),
                ..Corner::default()
            }
        };
        let mut soil = Soil { corners: Vec::with_capacity(cells.len() * 4), triangles: Vec::with_capacity(cells.len() * 6) };
        let mut pieces = Vec::new();
        for top in (0..rows - 1).step_by(PIECE) {
            for left in (0..columns - 1).step_by(PIECE) {
                let first = soil.triangles.len() as u32;
                let (bottom, right) = ((top + PIECE).min(rows - 1), (left + PIECE).min(columns - 1));
                for (row, column) in (top..bottom).flat_map(|row| (left..right).map(move |column| (row, column))) {
                    let Cell { first, second, alpha, is_flipped } = &cells[row * (columns - 1) + column];
                    soil.add(CORNERS.map(|[right, up]| corner_at(column + right, row + up)), first, second, alpha, *is_flipped != 0);
                }
                let heights = (top..=bottom).flat_map(|row| (left..=right).map(move |column| height(column, row)));
                let [least, most] = heights.fold([u32::MAX, 0], |[least, most], z| [least.min(z), most.max(z)]);
                let at = |column: usize, row: usize, z: u32| {
                    [(column as f32 - head.border as f32) * head.cell, (row as f32 - head.border as f32) * head.cell, z as f32 * head.step]
                };
                pieces.push(Piece { bounds: [at(left, top, least), at(right, bottom, most)], triangles: first..soil.triangles.len() as u32 });
            }
        }
        let first = soil.triangles.len() as u32;
        for Third { column, row, picture, alpha, is_flipped } in thirds {
            let (column, row) = (*column as usize, *row as usize);
            soil.add(CORNERS.map(|[right, up]| corner_at(column + right, row + up)), picture, picture, alpha, *is_flipped != 0);
        }
        let thirds = first..soil.triangles.len() as u32;
        let Soil { corners, triangles } = soil;

        let array = gl::create_vertex_array();
        gl::bind_vertex_array(array);
        gl::buffer(gl::ARRAY_BUFFER, &corners);
        gl::buffer(gl::ELEMENT_ARRAY_BUFFER, &triangles);
        let size = size_of::<Corner>() as u32;
        for (index, count, kind, normalized, offset) in
            [(0, 3, gl::UNSIGNED_SHORT, 0, 0), (1, 4, gl::UNSIGNED_SHORT, 1, 8), (2, 4, gl::UNSIGNED_BYTE, 1, 16), (3, 3, gl::BYTE, 1, 20)]
        {
            gl::enable_vertex_attrib_array(index);
            gl::vertex_attrib_pointer(index, count, kind, normalized, size, offset);
        }
        gl::bind_vertex_array(0);

        let points: Vec<[u8; 4]> = (0..rows * columns)
            .map(|at| {
                let (column, row) = (at % columns, at / columns);
                let is_flipped = column < columns - 1 && row < rows - 1 && cells[row * (columns - 1) + column].is_flipped != 0;
                [heights[at] as u8, is_flipped as u8 * 255, 0, 0]
            })
            .collect();
        let height_map = gl::create_texture();
        gl::bind_texture(gl::TEXTURE_2D, height_map);
        gl::tex_storage_2d(gl::TEXTURE_2D, 1, gl::RGBA8, head.columns, head.rows);
        gl::tex_parameteri(gl::TEXTURE_2D, gl::TEXTURE_MIN_FILTER, gl::NEAREST);
        gl::tex_parameteri(gl::TEXTURE_2D, gl::TEXTURE_MAG_FILTER, gl::NEAREST);
        gl::fill_texture(gl::TEXTURE_2D, 0, 0, 0, 0, head.columns, head.rows, gl::RGBA, gl::UNSIGNED_BYTE, points.as_ptr().cast(), size_of_val(&points[..]));

        let programs = [0, VEILED].map(|traits| {
            let between = |way: &str| BETWEEN.replace("VARYING", way);
            shader::build(Traits(traits), &format!("{}{VERTEX}", between("out")), &format!("{}{}{PIXEL}", between("in"), shader::SHROUD_AT))
        });
        let least = pieces.iter().map(|piece| piece.bounds[0][2]).fold(f32::MAX, |a, b| if b < a { b } else { a });
        let most = pieces.iter().map(|piece| piece.bounds[1][2]).fold(f32::MIN, |a, b| if b > a { b } else { a });
        Some(Ground { head, array, pieces, pieces_across: (columns - 1).div_ceil(PIECE), thirds, programs, height_map, heights: [least, most] })
    }

    /// Four numbers of `shader::Picture`
    pub fn scale(&self, lights: usize) -> [f32; 4] {
        [self.head.border as f32, self.head.cell, self.head.step, lights as f32]
    }

    /// Before everything else. The pictures are bound already: its own as skin, the clouds as detail, the unevenness as noise.
    pub fn draw(&self, planes: &[[f32; 4]; 6]) {
        gl::bind_vertex_array(self.array);
        gl::use_program(self.programs[0].number);
        gl::blend_func(gl::ONE, gl::ZERO);
        gl::depth_mask(1);
        gl::enable(gl::CULL_FACE);
        let draw = |Range { start, end }: Range<u32>| gl::draw_elements(gl::TRIANGLES, end - start, gl::UNSIGNED_INT, start * 4);
        for row in self.pieces.chunks(self.pieces_across) {
            let is_seen = |piece: &Piece| planes.iter().all(|plane| touches(plane, &piece.bounds));
            if let (Some(from), Some(to)) = (row.iter().position(is_seen), row.iter().rposition(is_seen)) {
                draw(row[from].triangles.start..row[to].triangles.end);
            }
        }
        if !self.thirds.is_empty() {
            gl::use_program(self.programs[1].number);
            gl::blend_func(gl::SRC_ALPHA, gl::ONE_MINUS_SRC_ALPHA);
            gl::depth_mask(0);
            draw(self.thirds.clone());
        }
    }
}

/// Whether anything of the box lies on the inner side.
fn touches(plane: &[f32; 4], bounds: &[Vector; 2]) -> bool {
    let farthest: Vector = std::array::from_fn(|k| if plane[k] > 0.0 { bounds[1][k] } else { bounds[0][k] });
    dot([plane[0], plane[1], plane[2]], farthest) + plane[3] > 0.0
}

const BETWEEN: &str = "
VARYING vec4 pictures;
VARYING vec4 colour;
VARYING vec3 world;
";

const VERTEX: &str = "
layout(location=0) in vec3 place;
layout(location=1) in vec4 coordinates;
layout(location=2) in vec4 light;
layout(location=3) in vec3 normal;
void main() {
  world = vec3((place.xy - ground.x) * ground.y, place.z * ground.z);
  pictures = coordinates;
  colour = light;
  for (int i = 0; i < int(ground.w); i++) {
    // HeightMapRenderObjClass::doTheDynamicLight
    vec4 source = lights[3 * i], hue = lights[3 * i + 1];
    vec3 way = source.xyz - world;
    float distance = length(way), inner = lights[3 * i + 2].w;
    if (distance >= source.w) continue;
    float strength = clamp(1. - (distance - inner) / (source.w - inner), 0., 1.);
    colour.rgb += strength * (hue.rgb * clamp(dot(way / max(distance, .0001), normal), 0., 1.) + lights[3 * i + 2].rgb);
  }
  colour.rgb = min(colour.rgb, 1.);
  gl_Position = seen(camera, world);
}
";

const PIXEL: &str = "
uniform sampler2DArray skin;
uniform sampler2DArray detail;
uniform sampler2DArray noise;
out vec4 pixel;
void main() {
#ifdef VEILED
  vec4 c = vec4(texture(skin, vec3(pictures.xy, 0.)).rgb, 1.);
#else
  vec4 c = mix(texture(skin, vec3(pictures.xy, 0.)), texture(skin, vec3(pictures.zw, 0.)), colour.a);
#endif
  // Clouds and unevenness lie over 31.5 cells. The clouds go by.
  vec2 over = world.xy / (31.5 * ground.y);
  c.rgb *= colour.rgb * texture(detail, vec3(over - vec2(.02, .03) * right.w, 0.)).rgb * texture(noise, vec3(over, 0.)).rgb;
  c.rgb *= shroudAt(world);
  pixel = vec4(c.rgb, colour.a);
}
";
