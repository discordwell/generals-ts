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

//! The ground: two pictures for each cell with an edge between them, a third one where three kinds of ground meet, the light of the sun on each corner, clouds and unevenness over all of it, as in `HeightMapRenderObjClass`.
//!
//! Translated to Rust and changed: how a corner is lit, from BaseHeightMap.cpp and HeightMap.cpp. The rest is new.
//!
//! All of a map lies on the card once, in textures: a texel for each corner, with its height and the light on it, and one for each cell, which pictures it has. There are no vertices. A picture draws the pieces of 16 by 16
//! cells in sight with one call, and the vertex shader finds out by numbers alone where it is. So a crater costs a few texels, and a map of 2,000 by 2,000 cells 80 MB.

use std::ops::Range;

use crate::enhance_light;
use crate::format::{Light, Plain, words};
use crate::gl;
use crate::model::Words;
use crate::pose::{Vector, cross, dot};
use crate::store::{Table, round_up};

const PIECE: u32 = 16;
/// How many of them one row of their table has
const STRETCHED_A_ROW: usize = 512;
/// As many as `HeightMapRenderObjClass` looks at
const LIGHTS: usize = 20;

/// What a page says of the ground, in blocks of any number of these. The word comes first, behind it what stands here.
const NEW: u32 = 0; // a Head. What was there is gone.
const SUN: u32 = 1; // a Sun and the lamps of the map, Lights
const CELLS: u32 = 2; // the first column and row, how many of them; the heights of all their corners, a byte each, filled up to whole words; the cells
const STRETCHED: u32 = 3; // the first one, how many; four places in the texture for each
const THIRDS: u32 = 4; // how many; a Third for each, by rows. The old ones are gone.

#[repr(C)]
#[derive(Clone, Copy, Default)]
pub struct Head {
    /// Of corners
    pub columns: u32,
    pub rows: u32,
    /// So many cells lie before what is played on.
    pub border: u32,
    /// How large a cell is, and how high a step
    pub cell: f32,
    pub step: f32,
    /// One over the size of the texture with all kinds of ground
    pub texel: [f32; 2],
}
impl Plain for Head {}

#[repr(C)]
#[derive(Clone, Copy, Default)]
struct Sun {
    /// Of the first sun alone, as in the original
    ambient: Vector,
    /// Towards the light, and its colour
    suns: [[Vector; 2]; 3],
    /// Ground below this height gets darker with its depth. 0 and below: none does
    water: f32,
    /// How much of a colour is left there
    left: Vector,
    lamps: u32,
}
impl Plain for Sun {}

/// A picture is a place in the texture of the ground: 15 bits for the column and, 16 further up, for the row of the point above left in a square of 32 points. With the highest bit it is the number of a stretched one.
type Picture = u32;

/// `first`, `second`, how much of the second one there is at each corner (below left, below right, above right, above left), and whether the cell is cut from below right to above left
type Cell = [u32; 4];

#[repr(C)]
#[derive(Clone, Copy, Default)]
struct Third {
    /// Its column, and 16 bits further up its row
    place: u32,
    picture: Picture,
    alpha: u32,
    is_flipped: u32,
}
impl Plain for Third {}
impl Plain for [u32; 4] {}

/// Which of the ground
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Part {
    /// All of it, with two pictures for each cell
    Cells,
    /// The third pictures
    Thirds,
    /// All of it once more, with nothing but what is thrown on it: the shroud
    Bare,
}

/// How it is drawn: textures and states are bound already. The first units have the pictures of the ground, those behind them what is thrown on it.
#[repr(C)]
#[derive(Clone, Copy, Default)]
pub struct Turn {
    /// `T` and `V` of src/browser/d3d8shaders.ts: the shader computes a place as that of the fixed functions does, so that what lies in the same plane has the same depth to the last bit. In the fourth place of `half` the
    /// height of the picture, -1 if it is upside down.
    pub camera: [[f32; 4]; 4],
    pub half: [f32; 4],
    /// Which part of a thrown picture a place of the world has: two rows for each
    pub thrown: [[f32; 4]; 4],
    /// How many are thrown
    pub count: u32,
    /// So many numbers stand behind it: twelve for each `Light`, or how trees sway
    pub numbers: u32,
    /// From the last picture of the page, 0, to this one, 1
    pub phase: f32,
}
impl Plain for Turn {}

struct Program {
    number: u32,
    /// Of `Said`, of the lights and of the suns in enhance_light.rs
    places: [i32; 3],
}

/// What a program is told: `said` in the shader
#[repr(C)]
#[derive(Clone, Copy)]
struct Said {
    camera: [[f32; 4]; 4],
    half: [f32; 4],
    thrown: [[f32; 4]; 4],
    /// Border, cell, step, how many lights
    land: [f32; 4],
    texel: [f32; 4],
}
const SAID: usize = size_of::<Said>() / 16;

/// Columns and rows from the first two to the last two
type Rect = [u32; 4];

fn join(a: Option<Rect>, b: Rect) -> Option<Rect> {
    let a = a.unwrap_or(b);
    Some([a[0].min(b[0]), a[1].min(b[1]), a[2].max(b[2]), a[3].max(b[3])])
}

pub struct Ground {
    pub head: Head,
    heights: Vec<u8>,
    sun: Sun,
    lamps: Vec<Light>,
    /// Corners whose light the card has to get anew
    changed: Option<Rect>,
    /// The light on each corner, and in its fourth place its height
    pub corners: u32,
    /// `Cell`s
    pub cells: u32,
    stretched: Table,
    /// What is in it
    places: Vec<[f32; 4]>,
    /// The lowest and the highest corner of each piece
    pieces: Vec<[u8; 2]>,
    /// The first third picture of each row of cells, and the end of all
    thirds: Vec<u32>,
    thirds_buffer: u32,
    list_buffer: u32,
    /// For the pieces, and for the third pictures
    arrays: [u32; 2],
    /// What the camera sees: pieces, and which rows of cells they have
    list: Vec<[u16; 2]>,
    rows_seen: Range<u32>,
    seen_by: Option<[[f32; 4]; 4]>,
    /// By `Part`, how many are thrown and `is_fine`
    programs: [[[Option<Program>; 2]; 3]; 3],
    /// Light for each point: enhance_light.rs
    pub is_fine: bool,
}

impl Ground {
    /// Takes in a block of a page. None if it is none.
    pub fn tell(ground: &mut Option<Ground>, block: &[u32]) -> Option<()> {
        let mut from = Words(block);
        while let Some(what) = from.word() {
            if what == NEW {
                let head = from.rows::<Head>(1)?[0];
                *ground = Some(Ground::new(head, ground.take())?);
                continue;
            }
            let ground = ground.as_mut()?;
            match what {
                SUN => {
                    ground.sun = from.rows::<Sun>(1)?[0];
                    ground.lamps = from.rows::<Light>(ground.sun.lamps as usize)?.to_vec();
                    ground.changed = Some([0, 0, ground.head.columns, ground.head.rows]);
                }
                CELLS => ground.take_cells(&mut from)?,
                STRETCHED => ground.take_stretched(&mut from)?,
                THIRDS => ground.take_thirds(&mut from)?,
                _ => return None,
            }
        }
        Some(())
    }

    /// What does not hang on the map stays from the old one.
    fn new(head: Head, old: Option<Ground>) -> Option<Ground> {
        let Head { columns, rows, .. } = head;
        if columns < 2 || rows < 2 || columns > 1 << 15 || rows > 1 << 15 {
            return None;
        }
        let texture = |format, width, height| {
            let texture = gl::create_texture();
            gl::bind_texture(gl::TEXTURE_2D, texture);
            gl::tex_storage_2d(gl::TEXTURE_2D, 1, format, width, height);
            gl::tex_parameteri(gl::TEXTURE_2D, gl::TEXTURE_MIN_FILTER, gl::NEAREST);
            gl::tex_parameteri(gl::TEXTURE_2D, gl::TEXTURE_MAG_FILTER, gl::NEAREST);
            texture
        };
        let (corners, cells) = (texture(gl::RGBA8, columns, rows), texture(gl::RGBA32UI, columns - 1, rows - 1));
        let mut stretched = Table::new(STRETCHED_A_ROW as u32 * 2, gl::RGBA32F);
        stretched.grow(1);
        let (arrays, [list_buffer, thirds_buffer], programs) = match old {
            Some(old) => {
                for texture in [old.corners, old.cells, old.stretched.texture] {
                    gl::delete_texture(texture);
                }
                (old.arrays, [old.list_buffer, old.thirds_buffer], old.programs)
            }
            None => {
                let (arrays, buffers) = arrays();
                (arrays, buffers, Default::default())
            }
        };

        Some(Ground {
            head,
            heights: vec![0; (columns * rows) as usize],
            sun: Sun::default(),
            lamps: Vec::new(),
            changed: None,
            corners,
            cells,
            stretched,
            places: Vec::new(),
            pieces: vec![[0; 2]; ((columns - 1).div_ceil(PIECE) * (rows - 1).div_ceil(PIECE)) as usize],
            thirds: vec![0; rows as usize],
            thirds_buffer,
            list_buffer,
            arrays,
            list: Vec::new(),
            rows_seen: 0..0,
            seen_by: None,
            programs,
            is_fine: false,
        })
    }

    fn take_cells(&mut self, from: &mut Words) -> Option<()> {
        let Head { columns, rows, .. } = self.head;
        let &[left, below, width, height] = from.words(4)? else { return None };
        let (right, above) = (left.checked_add(width)?, below.checked_add(height)?);
        if width == 0 || height == 0 || right >= columns || above >= rows {
            return None;
        }
        let across = (width + 1) as usize;
        let heights = from.words((across * (height + 1) as usize).div_ceil(4))?;
        // SAFETY: any words are bytes.
        let heights = unsafe { std::slice::from_raw_parts(heights.as_ptr().cast::<u8>(), size_of_val(heights)) };
        for (row, heights) in (below..=above).zip(heights.chunks_exact(across)) {
            let at = (row * columns + left) as usize;
            self.heights[at..at + across].copy_from_slice(heights);
        }
        let cells = from.rows::<Cell>((width * height) as usize)?;
        gl::bind_texture(gl::TEXTURE_2D, self.cells);
        gl::fill_texture(gl::TEXTURE_2D, 0, left, below, 0, width, height, gl::RGBA_INTEGER, gl::UNSIGNED_INT, cells.as_ptr().cast(), size_of_val(cells));

        let pieces_across = (columns - 1).div_ceil(PIECE);
        // A corner on the side of a piece belongs to the one before it too, and turns the light on its neighbours.
        for piece_row in below.saturating_sub(1) / PIECE..=above.min(rows - 2) / PIECE {
            for piece in left.saturating_sub(1) / PIECE..=right.min(columns - 2) / PIECE {
                let [mut least, mut most] = [u8::MAX, 0];
                for row in piece_row * PIECE..=(piece_row * PIECE + PIECE).min(rows - 1) {
                    let at = (row * columns) as usize;
                    for &height in &self.heights[at + (piece * PIECE) as usize..=at + (piece * PIECE + PIECE).min(columns - 1) as usize] {
                        (least, most) = (least.min(height), most.max(height));
                    }
                }
                self.pieces[(piece_row * pieces_across + piece) as usize] = [least, most];
            }
        }
        self.changed = join(self.changed, [left.saturating_sub(1), below.saturating_sub(1), (right + 2).min(columns), (above + 2).min(rows)]);
        self.seen_by = None;
        Some(())
    }

    fn take_stretched(&mut self, from: &mut Words) -> Option<()> {
        let [first, count] = [from.word()? as usize, from.word()? as usize];
        let new = from.rows::<[f32; 4]>(count.checked_mul(2)?)?;
        if first * 2 > self.places.len() {
            return None;
        }
        let end = first * 2 + new.len();
        if end > self.places.len() {
            self.places.resize(end, [0.0; 4]);
        }
        self.places[first * 2..end].copy_from_slice(new);
        let count = self.places.len();
        round_up(&mut self.places, STRETCHED_A_ROW * 2);
        let start = if self.stretched.grow((self.places.len() / (STRETCHED_A_ROW * 2)) as u32) { 0 } else { first / STRETCHED_A_ROW };
        self.stretched.put(start as u32, &self.places[start * STRETCHED_A_ROW * 2..]);
        self.places.truncate(count);
        Some(())
    }

    fn take_thirds(&mut self, from: &mut Words) -> Option<()> {
        let count = from.word()? as usize;
        let thirds = from.rows::<Third>(count)?;
        let mut at = 0;
        for (row, first) in self.thirds.iter_mut().enumerate() {
            while at < count && ((thirds[at].place >> 16) as usize) < row {
                at += 1;
            }
            *first = at as u32;
        }
        gl::bind_buffer(gl::ARRAY_BUFFER, self.thirds_buffer);
        gl::buffer_size(gl::ARRAY_BUFFER, size_of_val(thirds) as u32, gl::STATIC_DRAW);
        gl::buffer_sub_data(gl::ARRAY_BUFFER, 0, thirds);
        Some(())
    }

    fn height(&self, column: u32, row: u32) -> f32 {
        self.heights[(row.min(self.head.rows - 1) * self.head.columns + column.min(self.head.columns - 1)) as usize] as f32
    }

    /// The slope over two cells
    fn normal(&self, column: u32, row: u32) -> Vector {
        let Head { cell, step, .. } = self.head;
        let across = [2.0 * cell, 0.0, step * (self.height(column + 1, row) - self.height(column.saturating_sub(1), row))];
        let along = [0.0, 2.0 * cell, step * (self.height(column, row + 1) - self.height(column, row.saturating_sub(1)))];
        let normal = cross(across, along);
        let length = dot(normal, normal).sqrt();
        normal.map(|k| k / length)
    }

    fn place(&self, column: u32, row: u32) -> Vector {
        let Head { border, cell, step, .. } = self.head;
        [(column as f32 - border as f32) * cell, (row as f32 - border as f32) * cell, self.height(column, row) * step]
    }

    /// `BaseHeightMapRenderObjClass::doTheLight`
    fn light_on(&self, column: u32, row: u32) -> [u8; 4] {
        let normal = self.normal(column, row);
        let place = self.place(column, row);
        let mut light = self.sun.ambient;
        let mut shine = |way: Vector, factor: f32, colour: Vector, ambient: Vector| {
            let shade = clamp(dot(way, normal) * factor);
            light = std::array::from_fn(|k| light[k] + shade * colour[k] + factor * ambient[k]);
        };
        for lamp in &self.lamps {
            // A lamp without a size shines from far away, and its place says from where.
            if lamp.outer <= 0.0 {
                shine(lamp.place, 1.0, lamp.diffuse, lamp.ambient);
                continue;
            }
            let way: Vector = std::array::from_fn(|k| lamp.place[k] - place[k]);
            let distance = dot(way, way).sqrt();
            if distance < lamp.outer {
                let factor = clamp(1.0 - (distance - lamp.inner) / (lamp.outer - lamp.inner));
                shine(way.map(|k| k / distance.max(0.0001)), factor, lamp.diffuse, lamp.ambient);
            }
        }
        for [way, colour] in self.sun.suns {
            shine(way, 1.0, colour, [0.0; 3]);
        }
        let mut light = light.map(clamp);
        if self.sun.water > 0.0 && place[2] <= self.sun.water {
            let depth = (1.4 - place[2]) / self.sun.water;
            light = std::array::from_fn(|k| clamp(light[k] * (1.0 - depth * (1.0 - self.sun.left[k]))));
        }
        let [r, g, b] = light.map(|k| (k * 255.0) as u8);
        [r, g, b, self.height(column, row) as u8]
    }

    /// The card gets what has changed since the last picture.
    fn send_changed(&mut self) {
        let Some([left, below, right, above]) = self.changed.take() else { return };
        gl::bind_texture(gl::TEXTURE_2D, self.corners);
        let width = right - left;
        // Some at a time, so that a large map needs no memory of its own for them
        for first in (below..above).step_by(256) {
            let rows = (above - first).min(256);
            let corners: Vec<[u8; 4]> =
                (first..first + rows).flat_map(|row| (left..right).map(move |column| (column, row))).map(|(column, row)| self.light_on(column, row)).collect();
            gl::fill_texture(gl::TEXTURE_2D, 0, left, first, 0, width, rows, gl::RGBA, gl::UNSIGNED_BYTE, corners.as_ptr().cast(), size_of_val(&corners[..]));
        }
    }

    /// For whoever lays something on it
    pub(crate) fn bind_tables(&self) {
        for (unit, texture) in [(CELLS_UNIT, self.cells), (STRETCHED_UNIT, self.stretched.texture), (CORNERS, self.corners)] {
            gl::active_texture(gl::TEXTURE0 + unit);
            gl::bind_texture(gl::TEXTURE_2D, texture);
        }
    }

    /// Finds the pieces that this camera sees.
    fn look(&mut self, camera: &[[f32; 4]; 4]) {
        if self.seen_by.as_ref() == Some(camera) {
            return;
        }
        self.seen_by = Some(*camera);
        self.list.clear();
        let planes = sides(camera);
        let Head { columns, rows, border, cell, step, .. } = self.head;
        let edge = |piece: u32, size: u32| ((piece * PIECE).min(size - 1) as f32 - border as f32) * cell;
        let across = (columns - 1).div_ceil(PIECE);
        for (row, pieces) in self.pieces.chunks_exact(across as usize).enumerate() {
            let row = row as u32;
            let sees = |left: f32, right: f32, [least, most]: [u8; 2]| {
                let bounds = [[left, edge(row, rows), least as f32 * step], [right, edge(row + 1, rows), most as f32 * step]];
                planes.iter().all(|plane| touches(plane, &bounds))
            };
            if !sees(edge(0, columns), edge(across, columns), [0, u8::MAX]) {
                continue;
            }
            self.list.extend(
                (0..across)
                    .filter(|&piece| sees(edge(piece, columns), edge(piece + 1, columns), pieces[piece as usize]))
                    .map(|piece| [piece as u16, row as u16]),
            );
        }
        let first = self.list.first().map_or(0, |piece| piece[1] as u32 * PIECE);
        self.rows_seen = first..self.list.last().map_or(0, |piece| (piece[1] as u32 * PIECE + PIECE).min(rows - 1));
        gl::bind_buffer(gl::ARRAY_BUFFER, self.list_buffer);
        gl::buffer_size(gl::ARRAY_BUFFER, size_of_val(&self.list[..]) as u32, gl::STREAM_DRAW);
        gl::buffer_sub_data(gl::ARRAY_BUFFER, 0, &self.list);
    }

    pub fn draw(&mut self, part: Part, turn: &Turn, lights: &[Light]) {
        gl::active_texture(gl::TEXTURE0 + CORNERS);
        self.send_changed();
        self.look(&turn.camera);
        let thirds = self.thirds[self.rows_seen.start as usize]..self.thirds[self.rows_seen.end as usize];
        let count = if part == Part::Thirds { thirds.len() } else { self.list.len() } as u32;
        if count == 0 {
            return;
        }
        self.bind_tables();
        let thrown = turn.count.min(2);
        let is_fine = self.is_fine && part != Part::Bare;
        let program = self.programs[part as usize][thrown as usize][is_fine as usize].get_or_insert_with(|| build(part, thrown, is_fine));
        let lights = &lights[..lights.len().min(LIGHTS)];
        let Head { border, cell, step, texel, .. } = self.head;
        let said = Said {
            camera: turn.camera,
            half: turn.half,
            thrown: turn.thrown,
            land: [border as f32, cell, step, lights.len() as f32],
            texel: [texel[0], texel[1], 0.0, 0.0],
        };
        gl::use_program(program.number);
        // SAFETY: a `Said` is nothing but rows of four numbers.
        gl::uniform4fv(program.places[0], unsafe { &*(&raw const said).cast::<[[f32; 4]; SAID]>() });
        if is_fine {
            let four = |[x, y, z]: Vector| [x, y, z, 0.0];
            let [a, b, c] = self.sun.suns.map(|sun| sun.map(four));
            gl::uniform4fv(program.places[2], &[four(self.sun.ambient), a[0], a[1], b[0], b[1], c[0], c[1]]);
        }
        if !lights.is_empty() && program.places[1] >= 0 {
            let lights: Vec<[f32; 4]> = lights
                .iter()
                .flat_map(|light| words(std::slice::from_ref(light)).chunks_exact(4).map(|four| [0, 1, 2, 3].map(|k| f32::from_bits(four[k]))))
                .collect();
            gl::uniform4fv(program.places[1], &lights);
        }
        let is_thirds = part == Part::Thirds;
        gl::bind_vertex_array(self.arrays[is_thirds as usize]);
        gl::bind_buffer(gl::ARRAY_BUFFER, if is_thirds { self.thirds_buffer } else { self.list_buffer });
        if is_thirds {
            gl::vertex_attrib_i_pointer(0, 4, gl::UNSIGNED_INT, size_of::<Third>() as u32, thirds.start * size_of::<Third>() as u32);
        } else {
            gl::vertex_attrib_i_pointer(0, 2, gl::UNSIGNED_SHORT, 4, 0);
        }
        gl::draw_elements_instanced(gl::TRIANGLES, if is_thirds { 6 } else { 6 * PIECE * PIECE }, gl::UNSIGNED_SHORT, 0, count);
        gl::bind_vertex_array(0);
    }

    /// The whole ground where nobody else draws: `camera` and `place` are those of `View`, `shroud` that of `Weather`, `seconds` those by which the clouds have gone, and the textures are the kinds of ground, clouds,
    /// unevenness, shroud.
    pub fn draw_alone(
        &mut self,
        camera: [[f32; 4]; 4],
        place: [f32; 4],
        shroud: [f32; 4],
        seconds: f32,
        [tiles, clouds, noise, veil]: [u32; 4],
        lights: &[Light],
    ) {
        let bind = |textures: &[u32]| {
            for (unit, &texture) in textures.iter().enumerate() {
                gl::active_texture(gl::TEXTURE0 + unit as u32);
                gl::bind_texture(gl::TEXTURE_2D, texture);
            }
        };
        let mut turn = Turn { camera, half: place, ..Turn::default() };
        let scale = 1.0 / (31.5 * self.head.cell);
        turn.thrown = [[scale, 0.0, 0.0, -0.02 * seconds], [0.0, scale, 0.0, -0.03 * seconds], [scale, 0.0, 0.0, 0.0], [0.0, scale, 0.0, 0.0]];
        turn.count = 2;
        gl::enable(gl::CULL_FACE);
        gl::blend_func(gl::ONE, gl::ZERO);
        gl::depth_mask(1);
        bind(&[tiles, tiles, clouds, noise]);
        self.draw(Part::Cells, &turn, lights);
        gl::blend_func(gl::SRC_ALPHA, gl::ONE_MINUS_SRC_ALPHA);
        gl::depth_mask(0);
        bind(&[tiles, clouds, noise]);
        self.draw(Part::Thirds, &turn, &[]);
        turn.thrown[0] = [shroud[2], 0.0, 0.0, -shroud[0] * shroud[2]];
        turn.thrown[1] = [0.0, shroud[3], 0.0, -shroud[1] * shroud[3]];
        turn.count = 1;
        gl::blend_func(gl::ZERO, gl::SRC_COLOR);
        gl::depth_func(gl::EQUAL);
        bind(&[veil]);
        self.draw(Part::Bare, &turn, &[]);
        gl::depth_func(gl::LEQUAL);
    }
}

/// Of the pieces and of the third pictures. Both go on by one with each instance, and share their triangles.
fn arrays() -> ([u32; 2], [u32; 2]) {
    let triangles: Vec<u16> = (0..(PIECE * PIECE) as u16).flat_map(|cell| [0, 2, 3, 0, 1, 2].map(|corner| 4 * cell + corner)).collect();
    let indices = gl::create_buffer();
    let arrays = [gl::create_vertex_array(), gl::create_vertex_array()];
    let buffers = [gl::create_buffer(), gl::create_buffer()];
    for (array, buffer) in arrays.into_iter().zip(buffers) {
        gl::bind_vertex_array(array);
        gl::bind_buffer(gl::ELEMENT_ARRAY_BUFFER, indices);
        gl::bind_buffer(gl::ARRAY_BUFFER, buffer);
        gl::enable_vertex_attrib_array(0);
        gl::vertex_attrib_divisor(0, 1);
    }
    gl::buffer_size(gl::ELEMENT_ARRAY_BUFFER, size_of_val(&triangles[..]) as u32, gl::STATIC_DRAW);
    gl::buffer_sub_data(gl::ELEMENT_ARRAY_BUFFER, 0, &triangles);
    gl::bind_vertex_array(0);
    (arrays, buffers)
}

fn clamp(k: f32) -> f32 {
    if k > 1.0 {
        1.0
    } else if k > 0.0 {
        k
    } else {
        0.0
    }
}

/// The six sides of what a camera of Direct3D sees, whose depth goes from 0 to 1.
pub(crate) fn sides(camera: &[[f32; 4]; 4]) -> [[f32; 4]; 6] {
    let [x, y, z, w] = camera;
    let with = |a: &[f32; 4], sign: f32| std::array::from_fn(|k| w[k] + sign * a[k]);
    [with(x, 1.0), with(x, -1.0), with(y, 1.0), with(y, -1.0), *z, with(z, -1.0)]
}

/// Whether anything of the box lies on the inner side.
fn touches(plane: &[f32; 4], bounds: &[Vector; 2]) -> bool {
    let farthest: Vector = std::array::from_fn(|k| if plane[k] > 0.0 { bounds[1][k] } else { bounds[0][k] });
    dot([plane[0], plane[1], plane[2]], farthest) + plane[3] > 0.0
}

/// Behind those that the caller has bound
pub(crate) const CORNERS: u32 = 4;
pub(crate) const CELLS_UNIT: u32 = 5;
const STRETCHED_UNIT: u32 = 6;

fn build(part: Part, thrown: u32, is_fine: bool) -> Program {
    let pictures = match part {
        Part::Cells => 2,
        Part::Thirds => 1,
        Part::Bare => 0,
    };
    let head = format!(
        "#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D; precision highp usampler2D;\n#define PICTURES {pictures}\n#define THROWN {thrown}\n{}{}",
        if part == Part::Thirds { "#define THIRDS\n" } else { "" },
        if is_fine { "#define FINE\n" } else { "" }
    );
    let between = |way: &str| BETWEEN.replace("VARYING", way);
    let vertex =
        format!("{head}invariant gl_Position;\n{}{}", between("out"), VERTEX.replace("SAID", &SAID.to_string()).replace("LIGHTS", &LIGHTS.to_string()));
    let number = gl::program(&vertex, &format!("{head}{}{}{PIXEL}", between("in"), if is_fine { enhance_light::on_ground(LIGHTS) } else { String::new() }));
    gl::use_program(number);
    for (name, unit) in
        [("first", 0), ("second", 1), ("clouds", pictures), ("noise", pictures + 1), ("corners", CORNERS), ("cells", CELLS_UNIT), ("stretched", STRETCHED_UNIT)]
    {
        let place = gl::uniform(number, name);
        if place >= 0 {
            gl::uniform1i(place, unit as i32);
        }
    }
    Program { number, places: [gl::uniform(number, "said"), gl::uniform(number, "lights"), gl::uniform(number, "suns")] }
}

const BETWEEN: &str = "
VARYING vec4 pictures;
VARYING vec4 colour;
VARYING vec4 thrown;
#ifdef FINE
VARYING vec3 world;
VARYING vec3 upward;
VARYING vec3 shone;
flat VARYING int near;
#endif
";

const VERTEX: &str = "
uniform vec4 said[SAID]; // Said
uniform vec4 lights[3 * LIGHTS];
uniform sampler2D corners;
uniform usampler2D cells;
uniform sampler2D stretched;
#ifdef FINE
uniform vec4 suns[7]; // from everywhere; then the way to each and its colour
#endif
#ifdef THIRDS
layout(location=0) in uvec4 third;
#else
layout(location=0) in uvec2 piece;
#endif

float heightAt(ivec2 at) { return floor(texelFetch(corners, clamp(at, ivec2(0), textureSize(corners, 0) - 1), 0).a * 255. + .5); }

vec2 pictureAt(uint picture, int corner, bvec2 above) {
  if (picture < 0x80000000u) return (vec2(picture & 65535u, picture >> 16) + 32. * vec2(above.x, !above.y)) * said[10].xy;
  int at = int(picture & 0x7fffffffu);
  vec4 two = texelFetch(stretched, ivec2(((at & 511) << 1) + (corner >> 1), at >> 9), 0);
  return (corner & 1) == 0 ? two.xy : two.zw;
}

void main() {
#ifdef THIRDS
  ivec2 cell = ivec2(third.x & 65535u, third.x >> 16);
  uvec4 look = third.yyzw;
#else
  ivec2 cell = ivec2(piece) * 16 + ivec2((gl_VertexID >> 2) & 15, gl_VertexID >> 6);
  if (any(greaterThanEqual(cell, textureSize(cells, 0)))) { gl_Position = vec4(0., 0., 2., 1.); return; } // behind the last cell of the map
  uvec4 look = texelFetch(cells, cell, 0);
#endif
  // The two triangles lie around the cut from corner 0 to corner 2. For the other cut all go on by one.
  int corner = (gl_VertexID + int(look.w & 1u)) & 3;
  bvec2 above = bvec2(corner == 1 || corner == 2, corner >= 2);
  ivec2 at = cell + ivec2(above);
  vec4 land = said[9], known = texelFetch(corners, at, 0);
#ifndef FINE
  vec3 world;
#endif
  world = vec3((vec2(at) - land.x) * land.y, floor(known.a * 255. + .5) * land.z);
  vec4 o = vec4(world, 1.), P = vec4(dot(o, said[0]), dot(o, said[1]), dot(o, said[2]), dot(o, said[3])), V = said[4];
  P.xy = vec2(P.x, P.y * V.w) + V.xy * P.w;
  P.z = 2. * P.z - P.w - V.z * P.w;
  gl_Position = P;
  thrown = vec4(dot(o, said[5]), dot(o, said[6]), dot(o, said[7]), dot(o, said[8]));
#if PICTURES > 0
  pictures = vec4(pictureAt(look.x, corner, above), pictureAt(look.y, corner, above));
  colour = vec4(known.rgb, float((look.z >> (8 * corner)) & 255u) / 255.);
#ifdef FINE
  near = int(land.w);
  shone = suns[0].rgb;
  vec3 usual = normalize(vec3(land.z * vec2(heightAt(at - ivec2(1, 0)) - heightAt(at + ivec2(1, 0)), heightAt(at - ivec2(0, 1)) - heightAt(at + ivec2(0, 1))), 2. * land.y));
  for (int i = 0; i < 3; i++) shone += suns[2 * i + 2].rgb * clamp(dot(suns[2 * i + 1].xyz, usual), 0., 1.);
  // The slope of a smooth surface through the heights, a B-spline
  vec2 slope = vec2(0.);
  for (int i = -1; i <= 1; i++) {
    float weight = i == 0 ? .6666667 : .1666667;
    slope += weight * vec2(heightAt(at + ivec2(1, i)) - heightAt(at + ivec2(-1, i)), heightAt(at + ivec2(i, 1)) - heightAt(at + ivec2(i, -1)));
  }
  upward = vec3(-slope * land.z, 2. * land.y);
#else
  if (land.w > 0.) {
    // HeightMapRenderObjClass::doTheDynamicLight
    vec2 slope = land.z * vec2(heightAt(at + ivec2(1, 0)) - heightAt(at - ivec2(1, 0)), heightAt(at + ivec2(0, 1)) - heightAt(at - ivec2(0, 1)));
    vec3 normal = normalize(vec3(-slope, 2. * land.y)), more = vec3(0.);
    for (int i = 0; i < int(land.w); i++) {
      vec4 source = lights[3 * i], hue = lights[3 * i + 1], shine = lights[3 * i + 2];
      vec3 way = source.xyz - world;
      float distance = length(way);
      if (distance >= source.w) continue;
      float strength = clamp(1. - (distance - hue.w) / (source.w - hue.w), 0., 1.);
      more += strength * (hue.rgb * clamp(dot(way / max(distance, .0001), normal), 0., 1.) + shine.rgb);
    }
    colour.rgb = floor(min(colour.rgb + more, 1.) * 255. + .001) / 255.;
  }
#endif
#endif
}
";

const PIXEL: &str = "
uniform sampler2D first;
uniform sampler2D second;
uniform sampler2D clouds;
uniform sampler2D noise;
out vec4 pixel;
#ifdef FINE
#if PICTURES == 2
vec3 pictureAt() { return mix(texture(first, pictures.xy).rgb, texture(second, pictures.zw).rgb, colour.a); }
float brightAt(vec2 beside, float level) { return brightOf(mix(textureLod(first, pictures.xy + beside, level).rgb, textureLod(second, pictures.zw + beside, level).rgb, colour.a)); }
#else
vec3 pictureAt() { return texture(first, pictures.xy).rgb; }
float brightAt(vec2 beside, float level) { return brightOf(textureLod(first, pictures.xy + beside, level).rgb); }
#endif
#endif
void main() {
#if PICTURES > 0 && defined(FINE)
  vec2 size = vec2(textureSize(first, 0)), across = dFdx(pictures.xy), up = dFdy(pictures.xy);
  float level = softLevel(across * size, up * size);
  vec2 half2 = exp2(level - 1.) / size, x = vec2(half2.x, 0.), y = vec2(0., half2.y);
  vec2 slope = vec2(brightAt(x, level) - brightAt(-x, level), brightAt(y, level) - brightAt(-y, level)) / (2. * half2);
  vec4 c = vec4(pictureAt() * onGround(colour.rgb, dot(slope, across), dot(slope, up)), PICTURES == 2 ? 1. : colour.a);
#elif PICTURES == 2
  vec4 c = vec4(mix(texture(first, pictures.xy).rgb, texture(second, pictures.zw).rgb, colour.a) * colour.rgb, 1.);
#elif PICTURES == 1
  vec4 c = texture(first, pictures.xy) * colour;
#else
  vec4 c = vec4(1.);
#endif
#if THROWN > 0
  c.rgb *= texture(clouds, thrown.xy).rgb;
#endif
#if THROWN > 1
  c.rgb *= texture(noise, thrown.zw).rgb;
#endif
  pixel = c;
}
";
