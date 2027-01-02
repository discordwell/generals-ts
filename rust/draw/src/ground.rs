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

use std::collections::BTreeSet;
use std::ops::Range;
use std::rc::Rc;

use crate::enhance::{Enhance, Without};
use crate::enhance_below::{self, Below};
use crate::enhance_desert;
use crate::enhance_green::{self, Land};
use crate::enhance_ground::{self, Dust, Evidence, Own};
use crate::enhance_holes::{self, Hole, Holes};
use crate::enhance_lain::Here;
use crate::enhance_light::{self, FINE};
use crate::enhance_roads::Roads;
use crate::enhance_shore;
use crate::enhance_snow::{self, Winter};
use crate::enhance_tracks::Pressed;
use crate::format::{Light, Plain, words};
use crate::gl;
use crate::model::Words;
use crate::pose::{Vector, cross, dot};
use crate::store::{Table, round_up};

pub(crate) const PIECE: u32 = 16;
/// Each way, into so many a cell is cut whose ground is smooth: far away, and near by.
const CUTS: [u32; 2] = [2, 4];
/// Of `Ground::programs`: not cut, and those
const CUTTINGS: [u32; 3] = [1, CUTS[0], CUTS[1]];
/// Near is where a cell is larger than this part of half the picture.
const NEAR: f32 = 0.025;
/// Differences of height within a cell, in steps: from the first one on nobody can stand there (`PATHFIND_CLIFF_SLOPE_LIMIT_F`), from the second one on the ground lies wherever the smooth surface does.
const STEEP: [f32; 2] = [16.0, 26.0];
/// So many steps a corner has to stand out of the smooth surface until the ground begins to follow it there, and until it does all the way.
const EDGED: [f32; 2] = [0.6, 1.2];
/// Where somebody can stand the ground never lies higher than the triangles of the original, or it would cover roads, and so many steps lower at most.
const LOWER: f32 = 3.0;
/// How many of them one row of their table has
const STRETCHED_A_ROW: usize = 512;
/// So high above the ground what flies is still its dust.
const DUSTY: f32 = 40.0;
const SPRAY: Vector = [0.86, 0.91, 0.93];
/// As many as `HeightMapRenderObjClass` looks at
const LIGHTS: usize = 20;

/// What a page says of the ground, in blocks of any number of these. The word comes first, behind it what stands here.
const NEW: u32 = 0; // a Head. What was there is gone.
const SUN: u32 = 1; // a Sun and the lamps of the map, Lights
const CELLS: u32 = 2; // the first column and row, how many of them; the heights of all their corners, a byte each, filled up to whole words; the cells
const STRETCHED: u32 = 3; // the first one, how many; four places in the texture for each
const THIRDS: u32 = 4; // how many; a Third for each, by rows. The old ones are gone.
const ROADS: u32 = 8; // how many; for each cell of the map with road on it what enhance_roads.rs says
const BURNT: u32 = 7; // how many, and whether they have just happened; a Hole of enhance_holes.rs for each
const OWN: u32 = 5; // how many tiles the map has; a Class of enhance_ground.rs for each. Before the cells
const WET: u32 = 6; // for each corner a byte, filled up to whole words: how high the water above it stands, in steps, or 0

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
impl Sun {
    /// The way to the first sun, and how much of the light on level ground is its own
    fn towards(&self) -> [f32; 4] {
        let [way, colour] = self.suns[0];
        let long = dot(way, way).sqrt();
        if long == 0.0 {
            return [0.0, 0.0, 1.0, 0.0];
        }
        let [x, y, z] = way.map(|k| k / long);
        let bright = |colour: Vector| colour[0] + colour[1] + colour[2];
        let (own, all) =
            (bright(colour) * clamp(way[2]), self.suns.iter().map(|[way, colour]| bright(*colour) * clamp(way[2])).sum::<f32>() + bright(self.ambient));
        [x, y, z, if all > 0.0 { own / all } else { 0.0 }]
    }
    /// The light on level ground
    fn level(&self) -> Vector {
        self.suns.iter().fold(self.ambient, |light, [way, colour]| std::array::from_fn(|k| light[k] + clamp(way[2]) * colour[k])).map(clamp)
    }
}

/// A picture is a place in the texture of the ground: 15 bits for the column and, 16 further up, for the row of the point above left in a square of 32 points. With the highest bit it is the number of a stretched one.
type Picture = u32;

/// `first`, `second`, how much of the second one there is at each corner (below left, below right, above right, above left), and whether the cell is cut from below right to above left. Behind that bit, from the 8th and the
/// 16th on, the classes of both in enhance_ground.rs, and around them what its `join` adds.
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
impl Plain for [u32; 2] {}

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
    /// Of `Said`, of the lights, of the suns in enhance_light.rs, of the sun in enhance_ground.rs and of `winter` in enhance_snow.rs, of the suns in clear air, of `lively` in enhance_ground.rs, and of the ways to the tracks in enhance_tracks.rs and to the holes in enhance_holes.rs
    places: [i32; 11],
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

/// What has changed in different corners of a map stays apart, or all that lies between would go to the card too.
const RECTS: usize = 128;
fn add(all: &mut Vec<Rect>, new: Rect) {
    if all.contains(&new) {
        return;
    }
    all.push(new);
    if all.len() > RECTS {
        let whole = all.iter().fold(new, |a, b| [a[0].min(b[0]), a[1].min(b[1]), a[2].max(b[2]), a[3].max(b[3])]);
        *all = vec![whole];
    }
}

/// The class of what covers more than half of a cell
fn upper_class([_, _, covers, last]: &[u32; 4]) -> u32 {
    let is_second = (0..4).map(|corner| covers >> (8 * corner) & 255).sum::<u32>() > 510;
    last >> if is_second { 16 } else { 8 } & 255
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Loose {
    No,
    Snow,
    Sand,
}

pub struct Ground {
    pub head: Head,
    heights: Vec<u8>,
    /// How high water stands above each corner, in steps, 0 if there is none. Empty: nobody has said it yet.
    wet: Vec<u8>,
    /// What enhance_shore.rs has made of it
    shore: u32,
    sun: Sun,
    lamps: Vec<Light>,
    /// Corners whose light the card has to get anew
    changed: Vec<Rect>,
    /// The light on each corner, and in its fourth place its height
    pub corners: u32,
    /// `Cell`s
    pub cells: u32,
    /// The same for `enhance_ground::join`, all third pictures, and which cells it has not seen yet as they are
    own_cells: Vec<Cell>,
    own_thirds: Vec<Third>,
    apart: Vec<Rect>,
    stretched: Table,
    /// The rows of their table that the card has to get
    stretched_new: BTreeSet<usize>,
    /// What is in it
    places: Vec<[f32; 4]>,
    /// The lowest and the highest corner of each piece, and whether the smooth surface lies anywhere else in it than the triangles do, as soon as somebody has asked
    pieces: Vec<([u8; 2], Option<bool>)>,
    /// Of each corner in pieces of which that is known: whether the ground follows the smooth surface there. Empty until somebody wants it.
    follows: Vec<bool>,
    /// Hills lie on a smooth surface through many heights and not on two triangles for each cell: what the choice says of the shapes.
    pub is_smooth: bool,
    /// The first third picture of each row of cells, and the end of all
    thirds: Vec<u32>,
    thirds_buffer: u32,
    list_buffer: u32,
    /// For the pieces, and for the third pictures
    arrays: [u32; 2],
    /// What the camera sees: pieces, those with smooth hills behind the others if these are smooth, how many of these there are, and which rows of cells they have
    list: Vec<[u16; 2]>,
    round: usize,
    /// Which of `CUTS`
    cuts: usize,
    rows_seen: Range<u32>,
    seen_by: Option<([[f32; 4]; 4], bool)>,
    /// By into how many a cell is cut (not, or `CUTS`), `Part`, how many are thrown, whether each point has its light (enhance_light.rs), and whether what we have drawn ourselves is in it (enhance_ground.rs)
    programs: [[[[[Option<Program>; 3]; 2]; 3]; 3]; 3],
    pub own: Own,
    pub winter: Winter,
    pub below: Below,
    /// The colour of this map's sand, if it has any
    pub sand: Option<Vector>,
    /// `enhance_desert::desert`
    pub desert: f32,
    /// `sand_around`
    sandy: Rc<[u8]>,
    /// For each corner how much snow lies on what stands there, of 255: `snow_around`. Empty if there is none on this map.
    snowy: Vec<u8>,
    /// The map calls its weather snowy.
    is_winter: bool,
    /// For each corner until when it is bare since something has burnt there, in milliseconds of the game's clock. Empty until then.
    bare: Vec<f32>,
    pub holes: Holes,
    pub roads: Roads,
    /// The picture of those in sight
    pub hollow: Pressed,
    /// What the trees in this picture throw onto the ground: enhance_green.rs
    pub grown: Pressed,
    pub land: Land,
    /// Those that have just happened, until somebody has thrown up what flies
    pub blasts: Vec<Hole>,
    /// What lies on this map has not been looked at yet.
    is_unknown: bool,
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
                    ground.changed = vec![[0, 0, ground.head.columns, ground.head.rows]];
                }
                CELLS => ground.take_cells(&mut from)?,
                STRETCHED => ground.take_stretched(&mut from)?,
                THIRDS => ground.take_thirds(&mut from)?,
                OWN => ground.own.take(&mut from)?,
                BURNT => {
                    let (count, is_new) = (from.word()? as usize, from.word()?);
                    for &hole in from.rows::<Hole>(count)? {
                        ground.holes.add(hole);
                        ground.lay_bare(&hole);
                        if is_new != 0 {
                            ground.blasts.push(hole);
                        }
                    }
                }
                ROADS => {
                    let count = from.word()? as usize;
                    ground.roads.tell(from.rows::<[u32; 2]>(count)?);
                }
                WET => {
                    ground.wet = from.words(ground.heights.len().div_ceil(4))?.iter().flat_map(|word| word.to_le_bytes()).collect();
                    gl::delete_texture(ground.shore);
                    ground.below.free();
                    ground.shore = enhance_shore::on_card(&ground.wet[..ground.heights.len()], &ground.heights, [ground.head.columns, ground.head.rows]);
                }
                _ => return None,
            }
        }
        if let Some(ground) = ground {
            ground.send_stretched();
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
        let (arrays, [list_buffer, thirds_buffer], programs, own, winter, holes, roads) = match old {
            Some(mut old) => {
                old.holes.clear();
                old.below.free();
                for texture in [old.corners, old.cells, old.stretched.texture, old.shore] {
                    gl::delete_texture(texture);
                }
                (old.arrays, [old.list_buffer, old.thirds_buffer], old.programs, old.own.next(), old.winter, old.holes, old.roads.next())
            }
            None => {
                let (arrays, buffers) = arrays();
                (arrays, buffers, Default::default(), Own::default(), Winter::default(), Holes::default(), Roads::default())
            }
        };

        Some(Ground {
            head,
            heights: vec![0; (columns * rows) as usize],
            wet: Vec::new(),
            shore: enhance_shore::dry(),
            sun: Sun::default(),
            lamps: Vec::new(),
            changed: Vec::new(),
            corners,
            cells,
            own_cells: vec![[0; 4]; ((columns - 1) * (rows - 1)) as usize],
            own_thirds: Vec::new(),
            apart: Vec::new(),
            stretched,
            stretched_new: BTreeSet::new(),
            places: Vec::new(),
            pieces: vec![([0; 2], None); ((columns - 1).div_ceil(PIECE) * (rows - 1).div_ceil(PIECE)) as usize],
            thirds: vec![0; rows as usize],
            thirds_buffer,
            list_buffer,
            arrays,
            list: Vec::new(),
            round: 0,
            cuts: 0,
            rows_seen: 0..0,
            seen_by: None,
            follows: Vec::new(),
            is_smooth: false,
            programs,
            own,
            winter,
            below: Below::default(),
            sand: None,
            desert: 0.0,
            sandy: Rc::default(),
            snowy: Vec::new(),
            is_winter: false,
            bare: Vec::new(),
            holes,
            roads,
            hollow: Pressed::default(),
            grown: Pressed::default(),
            land: Land::default(),
            blasts: Vec::new(),
            is_unknown: true,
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
        let mut cells = from.rows::<Cell>((width * height) as usize)?.to_vec();
        for cell in &mut cells {
            cell[3] = cell[3] & 1 | self.class_of(cell[0]) << 8 | self.class_of(cell[1]) << 16;
        }
        for (row, cells) in (below..above).zip(cells.chunks_exact(width as usize)) {
            let at = (row * (columns - 1) + left) as usize;
            self.own_cells[at..at + width as usize].copy_from_slice(cells);
        }
        add(&mut self.apart, [left.saturating_sub(1), below.saturating_sub(1), (right + 1).min(columns - 1), (above + 1).min(rows - 1)]);
        gl::bind_texture(gl::TEXTURE_2D, self.cells);
        gl::fill_texture(gl::TEXTURE_2D, 0, left, below, 0, width, height, gl::RGBA_INTEGER, gl::UNSIGNED_INT, cells.as_ptr().cast(), size_of_val(&cells[..]));

        let pieces_across = (columns - 1).div_ceil(PIECE);
        // A corner on the side of a piece belongs to the one before it too, and says how round the ground is at its neighbours.
        for piece_row in below.saturating_sub(2) / PIECE..=(above + 1).min(rows - 2) / PIECE {
            for piece in left.saturating_sub(2) / PIECE..=(right + 1).min(columns - 2) / PIECE {
                let [mut least, mut most] = [u8::MAX, 0];
                for row in piece_row * PIECE..=(piece_row * PIECE + PIECE).min(rows - 1) {
                    let at = (row * columns) as usize;
                    for &height in &self.heights[at + (piece * PIECE) as usize..=at + (piece * PIECE + PIECE).min(columns - 1) as usize] {
                        (least, most) = (least.min(height), most.max(height));
                    }
                }
                self.pieces[(piece_row * pieces_across + piece) as usize] = ([least, most], None);
            }
        }
        add(&mut self.changed, [left.saturating_sub(1), below.saturating_sub(1), (right + 2).min(columns), (above + 2).min(rows)]);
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
        self.stretched_new.extend(first / STRETCHED_A_ROW..(end / 2).div_ceil(STRETCHED_A_ROW));
        Some(())
    }

    /// Once for all that was said of them: when a map changes in all its corners there are tens of thousands, each in a block of its own.
    fn send_stretched(&mut self) {
        let mut new = std::mem::take(&mut self.stretched_new);
        if new.is_empty() {
            return;
        }
        let (count, a_row) = (self.places.len(), STRETCHED_A_ROW * 2);
        round_up(&mut self.places, a_row);
        let all = self.places.len() / a_row;
        if self.stretched.grow(all as u32) {
            new.extend(0..all);
        }
        // Rows that follow each other go at once.
        while let Some(first) = new.pop_first() {
            let mut end = first + 1;
            while new.remove(&end) {
                end += 1;
            }
            self.stretched.put(first as u32, &self.places[first * a_row..end * a_row]);
        }
        self.places.truncate(count);
    }

    fn take_thirds(&mut self, from: &mut Words) -> Option<()> {
        let count = from.word()? as usize;
        let mut thirds = from.rows::<Third>(count)?.to_vec();
        for third in &mut thirds {
            third.is_flipped = third.is_flipped & 1 | self.class_of(third.picture) << 8;
        }
        let mut at = 0;
        for (row, first) in self.thirds.iter_mut().enumerate() {
            while at < count && ((thirds[at].place >> 16) as usize) < row {
                at += 1;
            }
            *first = at as u32;
        }
        gl::bind_buffer(gl::ARRAY_BUFFER, self.thirds_buffer);
        gl::buffer_size(gl::ARRAY_BUFFER, size_of_val(&thirds[..]) as u32, gl::STATIC_DRAW);
        gl::buffer_sub_data(gl::ARRAY_BUFFER, 0, &thirds);
        let kinds = |thirds: &[Third]| thirds.iter().map(|third| [third.place, third.alpha, third.is_flipped >> 8]).collect::<Vec<_>>();
        if kinds(&thirds) != kinds(&self.own_thirds) {
            self.apart = vec![[0, 0, self.head.columns - 1, self.head.rows - 1]];
        }
        self.own_thirds = thirds;
        Some(())
    }

    /// Lets kinds of ground go over into each other where the map has them side by side: `enhance_ground::join`.
    fn join_kinds(&mut self) {
        let columns = self.head.columns - 1;
        let (starts, thirds) = (&self.thirds, &self.own_thirds);
        let third = |column: u32, row: u32| {
            let own = &thirds[starts[row as usize] as usize..starts[row as usize + 1] as usize];
            let at = own.binary_search_by_key(&column, |third| third.place & 0xffff).ok()?;
            Some([own[at].is_flipped >> 8, own[at].alpha])
        };
        for [left, below, right, above] in std::mem::take(&mut self.apart) {
            enhance_ground::join(&mut self.own_cells, third, &self.own, [columns, self.head.rows - 1], [left, below, right, above]);
            gl::bind_texture(gl::TEXTURE_2D, self.cells);
            for row in below..above {
                let cells = &self.own_cells[(row * columns + left) as usize..(row * columns + right) as usize];
                gl::fill_texture(
                    gl::TEXTURE_2D,
                    0,
                    left,
                    row,
                    0,
                    right - left,
                    1,
                    gl::RGBA_INTEGER,
                    gl::UNSIGNED_INT,
                    cells.as_ptr().cast(),
                    size_of_val(cells),
                );
            }
        }
    }

    /// How much snow and how much sand lies on this map, and where
    fn look_at_kinds(&mut self) {
        if std::mem::take(&mut self.is_unknown) {
            let mut counts = [0; 256];
            self.own_cells.iter().for_each(|cell| counts[(cell[3] >> 8 & 255) as usize] += 1);
            let part = |is: fn(&Own, u32) -> bool| {
                (0..256).filter(|&class| is(&self.own, class)).map(|class| counts[class as usize]).sum::<usize>() as f32 / self.own_cells.len() as f32
            };
            let (snow, dry, sand) = (part(Own::is_snow), part(Own::is_dry), part(Own::is_sand));
            self.own.set_cells(&counts);
            // Where there is more snow the wind carries that.
            self.sand = self.own.sand(|class| counts[class as usize]).filter(|_| dry > snow);
            self.desert = self.sand.map_or(0.0, |_| enhance_desert::desert(sand));
            self.sandy = self.sand_around(enhance_desert::BESIDE).into();
            self.snowy = if snow > 0.0 { self.snow_around() } else { Vec::new() };
            self.winter.begin(&self.head, &self.heights, self.sand.map(|_| enhance_desert::Form::new(self.sandy.clone(), self.desert)), snow);
            self.roads.look_again();
            self.below.free();
        }
        if self.below.texture == 0 {
            self.below = self.look_below();
        }
    }

    fn look_below(&self) -> Below {
        let wide = self.head.columns as usize - 1;
        let is_wet = |cell: usize| self.wet.get(cell + cell / wide).is_some_and(|&wet| wet != 0);
        Below::of(|cell| if is_wet(cell) { Some(enhance_below::WATER) } else { self.own.colour(upper_class(&self.own_cells[cell])) }, &self.head)
    }

    /// Between four corners, at a place of the map
    pub fn height_at(&self, x: f32, y: f32) -> f32 {
        let Head { columns, rows, border, cell, step, .. } = self.head;
        let [x, y] = [(x, columns), (y, rows)].map(|(k, size)| (k / cell + border as f32).clamp(0.0, (size - 1) as f32));
        let (column, row, right, up) = (x as u32, y as u32, x.fract(), y.fract());
        let between = |row: u32| self.height(column, row) * (1.0 - right) + self.height(column + 1, row) * right;
        (between(row) * (1.0 - up) + between(row + 1) * up) * step
    }

    /// For each corner what the cells around it have together, so many each way, and how many they are. Of each class it is as much as `much` says.
    fn around_corners(&self, beside: u32, much: impl Fn(u32) -> u32) -> impl Iterator<Item = (u32, u32)> {
        let Head { columns, rows, .. } = self.head;
        let wide = columns as usize;
        let of_class: [u32; 256] = std::array::from_fn(|class| much(class as u32));
        // What lies below and left of each corner: so a square is counted at once.
        let mut sums = vec![0u32; wide * rows as usize];
        for row in 1..rows as usize {
            let mut line = 0;
            for column in 1..wide {
                line += of_class[upper_class(&self.own_cells[(row - 1) * (wide - 1) + column - 1]) as usize];
                sums[row * wide + column] = sums[(row - 1) * wide + column] + line;
            }
        }
        let range = move |at: u32, most: u32| [at.saturating_sub(beside) as usize, (at + beside).min(most - 1) as usize];
        (0..columns * rows).map(move |at| {
            let ([left, right], [low, top]) = (range(at % columns, columns), range(at / columns, rows));
            let sum = |column: usize, row: usize| sums[row * wide + column];
            (sum(right, top) + sum(left, low) - sum(left, top) - sum(right, low), ((right - left) * (top - low)) as u32)
        })
    }

    /// For each corner how many of the cells around it, so many each way, have sand: of 255
    pub fn sand_around(&self, beside: u32) -> Vec<u8> {
        self.around_corners(beside, |class| self.own.is_sand(class) as u32).map(|(sandy, _)| (sandy * 255 / (4 * beside * beside)) as u8).collect()
    }

    /// `snowy`
    fn snow_around(&self) -> Vec<u8> {
        let of = |beside: u32, which: fn(Evidence) -> f32| self.around_corners(beside, move |class| (256.0 * which(self.own.evidence(class))) as u32);
        let snow = |beside: u32| of(beside, |evidence| evidence.snow);
        if self.is_winter {
            return snow(enhance_snow::IN_SIGHT)
                .map(|(snow, cells)| (255.0 * enhance_snow::lies_in_winter(snow as f32 / (256 * cells) as f32)) as u8)
                .collect();
        }
        let none = |beside: u32| of(beside, |evidence| evidence.none);
        let (near, far) = (snow(enhance_snow::BESIDE).zip(none(enhance_snow::BESIDE)), snow(enhance_snow::BEYOND).zip(none(enhance_snow::BEYOND)));
        near.zip(far)
            .map(|(((snow, _), (none, _)), ((far_snow, _), (far_none, _)))| {
                let with = |near: u32, far: u32| (near as f32 + enhance_snow::FAINT * far as f32) / 256.0;
                (255.0 * enhance_snow::lies(with(snow, far_snow), with(none, far_none))) as u8
            })
            .collect()
    }

    /// What the map calls its weather
    pub fn set_winter(&mut self, is_winter: bool) {
        if std::mem::replace(&mut self.is_winter, is_winter) != is_winter {
            self.is_unknown = true;
        }
    }

    /// Something has burnt here.
    fn lay_bare(&mut self, hole: &Hole) {
        let Head { columns, rows, border, cell, .. } = self.head;
        let until = hole.time + enhance_holes::BARE;
        if until <= 0.0 {
            return; // Nobody knows when it was: a saved game has it.
        }
        self.bare.resize((columns * rows) as usize, 0.0);
        let [x, y] = [hole.place[0], hole.place[1]].map(|k| k / cell + border as f32);
        let reach = hole.size / cell + 0.7;
        let range = |middle: f32, most: u32| (middle - reach).ceil().max(0.0) as u32..((middle + reach).floor() + 1.0).clamp(0.0, most as f32) as u32;
        for row in range(y, rows) {
            for column in range(x, columns).filter(|&column| (column as f32 - x).hypot(row as f32 - y) <= reach) {
                let bare = &mut self.bare[(row * columns + column) as usize];
                *bare = bare.max(until);
            }
        }
    }

    /// What hangs in the air for a while where somebody drives or shoots: None if nothing does, and in it None for snow, or the colour of dust and how much there is of it
    pub fn hangs(&self, place: Vector) -> Option<Option<(Vector, f32)>> {
        match self.dust_at(place)? {
            Dust { much: None, .. } => Some(None),
            Dust { colour, hangs, .. } => (hangs > 0.0).then_some(Some((colour, hangs))),
        }
    }

    /// What lies so loose at this place of the map that the wind moves it
    pub fn loose(&self, place: [f32; 2]) -> Loose {
        let class = self.class_here(place);
        if self.own.is_snow(class) {
            Loose::Snow
        } else if self.own.is_sand(class) {
            Loose::Sand
        } else {
            Loose::No
        }
    }

    /// How fresh the grass is that grows at this place of the map, 0 where none does
    pub fn fresh(&self, place: [f32; 2]) -> f32 {
        self.own.fresh(self.class_here(place))
    }

    /// The class of what one sees at this place of the map, 0 if there is none
    fn class_here(&self, [x, y]: [f32; 2]) -> u32 {
        let Head { columns, rows, border, cell, .. } = self.head;
        let [x, y] = [x, y].map(|k| k / cell + border as f32);
        if !(x >= 0.0 && y >= 0.0 && x < (columns - 1) as f32 && y < (rows - 1) as f32) {
            return 0;
        }
        upper_class(&self.own_cells[(y as u32 * (columns - 1) + x as u32) as usize])
    }

    /// Whether snow or sand lies on things anywhere on this map
    pub fn has_lying(&self) -> bool {
        !self.snowy.is_empty() || self.sand.is_some()
    }

    /// The corner that is nearest to a place, by its number
    fn corner_at(&self, [x, y, _]: Vector) -> usize {
        let Head { columns, rows, border, cell, .. } = self.head;
        let [column, row] = [(x, columns), (y, rows)].map(|(k, most)| (k / cell + border as f32).round().clamp(0.0, (most - 1) as f32) as u32);
        (row * columns + column) as usize
    }

    /// How much of the snow on the ground lies on things at this place too, from 0 to 1
    pub fn snow_at(&self, place: Vector) -> f32 {
        self.snowy.get(self.corner_at(place)).map_or(0.0, |&snow| snow as f32 / 255.0)
    }

    /// What lies on a thing at this place, and whether it is in the air. `stands`: it is a house, which may stand in deep water on its piles. `now` is the game's clock.
    pub fn here(&self, place: Vector, stands: bool, now: f32) -> Here {
        /// Who drives over a bridge is as high as this too, and there the wind takes all of it.
        const HANGS: f32 = 6.0;
        let at = self.corner_at(place);
        let is_wet = self.wet.get(at).is_some_and(|&wet| wet != 0);
        let has_sand = || enhance_desert::comes_to(self.own.kind_of(self.class_here([place[0], place[1]])), self.sandy.get(at).copied().unwrap_or(0));
        Here {
            snow: self.snow_at(place),
            sand: (self.sand.is_some() && !is_wet && has_sand()) as u32 as f32,
            flies: !stands && place[2] - self.height_at(place[0], place[1]) > HANGS,
            is_burnt: self.bare.get(at).is_some_and(|&until| now < until),
        }
    }

    /// The light on level ground
    pub fn light(&self) -> Vector {
        self.sun.level()
    }

    /// Of which tile it is a part
    fn class_of(&self, picture: Picture) -> u32 {
        if picture < 1 << 31 {
            return self.own.class_at(picture & 0xffff, picture >> 16);
        }
        let at = (picture & 0x7fff_ffff) as usize * 2;
        let Some([one, two]) = self.places.get(at..at + 2) else { return 0 };
        let [u, v] = [0, 1].map(|k| 0.25 * (one[k] + one[k + 2] + two[k] + two[k + 2]) / self.head.texel[k]);
        self.own.class_at(u as u32, v as u32)
    }

    fn height(&self, column: u32, row: u32) -> f32 {
        self.heights[(row.min(self.head.rows - 1) * self.head.columns + column.min(self.head.columns - 1)) as usize] as f32
    }

    /// The heights of 4 by 4 corners, in steps: those of the cell above right of this corner, and one more on each side
    fn around(&self, column: u32, row: u32) -> [f32; 16] {
        std::array::from_fn(|i| self.height((column + i as u32 % 4).saturating_sub(1), (row + i as u32 / 4).saturating_sub(1)))
    }

    /// How far the ground follows the smooth surface at a corner of this cell, and whether it does so upwards too: `followsAt` in the shader says the same.
    fn follow(&self, around: &[f32; 16], x: usize, y: usize) -> (f32, f32) {
        let steepest = |k: usize| {
            let corners = [around[k], around[k + 1], around[k + 4], around[k + 5]];
            corners.iter().fold(0.0, |a: f32, &b| a.max(b)) - corners.iter().fold(255.0, |a: f32, &b| a.min(b))
        };
        let least = (0..4).map(|i| steepest(x + (i & 1) + 4 * (y + (i >> 1)))).fold(255.0, f32::min);
        let steep = clamp((least - STEEP[0]) / (STEEP[1] - STEEP[0]));
        let smooth: f32 = (0..9).map(|i| [1.0, 4.0, 1.0][i % 3] * [1.0, 4.0, 1.0][i / 3] * around[x + i % 3 + 4 * (y + i / 3)]).sum();
        let edged = clamp((around[x + 1 + 4 * (y + 1)] - smooth / 36.0 - EDGED[0]) / (EDGED[1] - EDGED[0]));
        (edged.max(clamp(4.0 * steep)), steep)
    }

    /// Whether the smooth surface lies anywhere else in this piece than the triangles do. It is noted for each corner.
    fn find_round(&mut self, [piece, piece_row]: [u32; 2]) -> bool {
        let Head { columns, rows, .. } = self.head;
        self.follows.resize((columns * rows) as usize, false);
        let mut is_round = false;
        for row in piece_row * PIECE..=(piece_row * PIECE + PIECE).min(rows - 1) {
            for column in piece * PIECE..=(piece * PIECE + PIECE).min(columns - 1) {
                let follows = self.follow(&self.around(column, row), 0, 0).0 > 0.0;
                self.follows[(row * columns + column) as usize] = follows;
                is_round |= follows;
            }
        }
        is_round
    }

    /// Where the feet of somebody belong who stands where the logic has the ground, which is no more than two triangles for each cell: on the smooth one.
    pub fn settle(&self, place: Vector) -> f32 {
        let Head { columns, rows, border, cell, step, .. } = self.head;
        let [x, y] = [place[0], place[1]].map(|k| k / cell + border as f32);
        if !self.is_smooth || !(x >= 0.0 && y >= 0.0 && x < (columns - 1) as f32 && y < (rows - 1) as f32) {
            return place[2];
        }
        let (column, row) = (x as u32, y as u32);
        let at = (row * columns + column) as usize;
        if ![at, at + 1, at + columns as usize, at + columns as usize + 1].iter().any(|&at| self.follows.get(at).is_some_and(|&follows| follows)) {
            return place[2];
        }
        let (tx, ty) = (x - column as f32, y - row as f32);
        let around = self.around(column, row);
        let mut follows = [0.0; 2];
        for (corner, part) in [(1.0 - tx) * (1.0 - ty), tx * (1.0 - ty), (1.0 - tx) * ty, tx * ty].into_iter().enumerate() {
            let (all, up) = self.follow(&around, corner & 1, corner >> 1);
            follows = [follows[0] + part * all, follows[1] + part * up];
        }
        let flat = (around[5] * (1.0 - tx) + around[6] * tx) * (1.0 - ty) + (around[9] * (1.0 - tx) + around[10] * tx) * ty;
        // Who flies, or stands on a bridge, stays there. Which way a cell is cut only the card knows: between both ways there are less than so many steps wherever somebody stands.
        if (place[2] / step - flat).abs() > 4.0 {
            return place[2];
        }
        let spline = |t: f32| {
            let s = 1.0 - t;
            [s * s * s, 4.0 + 3.0 * t * t * (t - 2.0), 4.0 + 3.0 * s * s * (s - 2.0), t * t * t].map(|k| k / 6.0)
        };
        let (across, along) = (spline(tx), spline(ty));
        let round: f32 = (0..16).map(|i| across[i % 4] * along[i / 4] * around[i]).sum();
        let off = round - flat;
        let down = if off > 0.0 { 0.0 } else { off.max(-LOWER) };
        place[2] + follows[0] * (down + (off - down) * follows[1]) * step
    }

    /// How high water stands at this place
    pub fn water_at(&self, [x, y]: [f32; 2]) -> Option<f32> {
        let Head { columns, rows, border, cell, step, .. } = self.head;
        let [column, row] = [x, y].map(|k| (k / cell + border as f32 + 0.5) as i32);
        if column < 0 || row < 0 || column >= columns as i32 || row >= rows as i32 {
            return None;
        }
        let level = *self.wet.get((row as u32 * columns + column as u32) as usize)?;
        (level > 0).then_some(level as f32 * step)
    }

    /// Of the ground below this place, if it is ours and lies no deeper than dust rises: `Own::dust`. Water sprays.
    pub fn dust_at(&self, [x, y, z]: Vector) -> Option<Dust> {
        let Head { columns, rows, border, cell, .. } = self.head;
        let [column, row] = [x, y].map(|k| (k / cell + border as f32) as i32);
        if column < 0 || row < 0 || column >= columns as i32 - 1 || row >= rows as i32 - 1 || z - self.height_at(x, y) > DUSTY {
            return None;
        }
        if self.wet.get((row as u32 * columns + column as u32) as usize).is_some_and(|&wet| wet != 0) {
            return Some(Dust { colour: SPRAY, much: Some(1.0), lumps: 1.0, hangs: 0.0 });
        }
        let [_, _, covers, last] = self.own_cells[(row as u32 * (columns - 1) + column as u32) as usize];
        let first = self.own.dust(last >> 8 & 255);
        // Where two kinds meet the one that covers more counts.
        let upper = (0..4).map(|k| covers >> (8 * k) & 255).sum::<u32>();
        if upper > 2 * 255 { self.own.dust(last >> 16 & 255).or(first) } else { first }
    }
    pub(crate) fn towards_sun(&self) -> [f32; 4] {
        self.sun.towards()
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
        for [left, below, right, above] in std::mem::take(&mut self.changed) {
            gl::bind_texture(gl::TEXTURE_2D, self.corners);
            let width = right - left;
            // Some at a time, so that a large map needs no memory of its own for them
            for first in (below..above).step_by(256) {
                let rows = (above - first).min(256);
                let corners: Vec<[u8; 4]> = (first..first + rows)
                    .flat_map(|row| (left..right).map(move |column| (column, row)))
                    .map(|(column, row)| self.light_on(column, row))
                    .collect();
                gl::fill_texture(
                    gl::TEXTURE_2D,
                    0,
                    left,
                    first,
                    0,
                    width,
                    rows,
                    gl::RGBA,
                    gl::UNSIGNED_BYTE,
                    corners.as_ptr().cast(),
                    size_of_val(&corners[..]),
                );
            }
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
        if self.seen_by.as_ref() == Some(&(*camera, self.is_smooth)) {
            return;
        }
        self.seen_by = Some((*camera, self.is_smooth));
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
                    .filter(|&piece| sees(edge(piece, columns), edge(piece + 1, columns), pieces[piece as usize].0))
                    .map(|piece| [piece as u16, row as u16]),
            );
        }
        let first = self.list.first().map_or(0, |piece| piece[1] as u32 * PIECE);
        self.rows_seen = first..self.list.last().map_or(0, |piece| (piece[1] as u32 * PIECE + PIECE).min(rows - 1));
        self.round = 0;
        if self.is_smooth {
            let at = |piece: &[u16; 2]| piece[1] as usize * across as usize + piece[0] as usize;
            for number in 0..self.list.len() {
                let piece = self.list[number];
                if self.pieces[at(&piece)].1.is_none() {
                    self.pieces[at(&piece)].1 = Some(self.find_round(piece.map(u32::from)));
                }
            }
            self.list.sort_by_key(|piece| self.pieces[at(piece)].1);
            // How far the pieces are on average says how large a cell is.
            let far = |piece: &[u16; 2]| {
                let middle = [0, 1].map(|k| (piece[k] as u32 * PIECE + PIECE / 2) as f32 - border as f32);
                camera[3][0] * middle[0] * cell + camera[3][1] * middle[1] * cell + camera[3][3]
            };
            let distance = self.list.iter().map(far).sum::<f32>() / self.list.len().max(1) as f32;
            let wide = dot([camera[0][0], camera[0][1], camera[0][2]], [camera[0][0], camera[0][1], camera[0][2]]).sqrt();
            self.cuts = (wide * cell > NEAR * distance) as usize;
            self.round = self.list.iter().filter(|piece| self.pieces[at(piece)].1 == Some(true)).count();
        }
        gl::bind_buffer(gl::ARRAY_BUFFER, self.list_buffer);
        gl::buffer_size(gl::ARRAY_BUFFER, size_of_val(&self.list[..]) as u32, gl::STREAM_DRAW);
        gl::buffer_sub_data(gl::ARRAY_BUFFER, 0, &self.list);
    }

    /// Has the programs built that this needs, for all that has been drawn so far, from near by and from far away. Those of our own ground are the largest of all: it is shown when they are there (src/browser/ownpaint.ts).
    pub fn prepare(&mut self, enhance: Enhance) {
        let (is_smooth, is_own) = (enhance.shapes > 1, enhance.pictures >= 2 && self.own.has_kinds());
        for (at, part) in [Part::Cells, Part::Thirds, Part::Bare].into_iter().enumerate() {
            let is_fine = enhance.has(FINE, Without::Ground) && part != Part::Bare;
            // On smooth ground all cells with a third picture are cut.
            let cuttings = if !is_smooth { 0..1 } else { (part == Part::Thirds) as usize..CUTTINGS.len() };
            for thrown in 0..3 {
                if !self.programs.iter().any(|programs| programs[at][thrown].iter().flatten().any(Option::is_some)) {
                    continue;
                }
                for whose in [Whose::Games, Whose::with(enhance)].into_iter().take(if is_own && part != Part::Bare { 2 } else { 1 }) {
                    for (&cuts, programs) in CUTTINGS[cuttings.clone()].iter().zip(&mut self.programs[cuttings.clone()]) {
                        programs[at][thrown][is_fine as usize][whose as usize].get_or_insert_with(|| build(part, thrown as u32, cuts, is_fine, whose));
                    }
                }
            }
        }
        if is_own {
            self.holes.prepare();
            self.roads.prepare();
        }
    }

    pub fn draw(&mut self, part: Part, turn: &Turn, lights: &[Light], enhance: Enhance) {
        gl::active_texture(gl::TEXTURE0 + CORNERS);
        self.send_changed();
        // Once for a picture, and before all else: the shroud comes behind bridges of our own, and lies on this same form of the ground.
        if part == Part::Cells {
            self.is_smooth = enhance.shapes > 1;
        }
        let is_own = part != Part::Bare && self.own.is_on(enhance);
        if is_own {
            self.join_kinds();
            self.look_at_kinds();
        }
        self.look(&turn.camera);
        let winter = if is_own {
            let snow = self.own.snow_layer().filter(|_| enhance.has(0, Without::Snow));
            self.winter.say(&self.head, &turn.camera, &self.list, self.sun.level(), snow, enhance.lively)
        } else {
            [[0.0; 4]; 4]
        };
        let thirds = self.thirds[self.rows_seen.start as usize]..self.thirds[self.rows_seen.end as usize];
        let count = if part == Part::Thirds { thirds.len() } else { self.list.len() } as u32;
        if count == 0 {
            return;
        }
        self.bind_tables();
        let thrown = turn.count.min(2);
        let is_fine = enhance.has(FINE, Without::Ground) && part != Part::Bare;
        if is_own {
            self.own.bind();
            gl::active_texture(gl::TEXTURE0 + enhance_holes::UNIT);
            gl::bind_texture(gl::TEXTURE_2D, self.hollow.texture);
            gl::active_texture(gl::TEXTURE0 + enhance_green::UNIT);
            gl::bind_texture(gl::TEXTURE_2D, self.grown.texture);
            gl::active_texture(gl::TEXTURE0 + enhance_shore::UNIT);
            gl::bind_texture(gl::TEXTURE_2D, self.shore);
        }
        let lights = enhance_light::fires(&lights[..lights.len().min(LIGHTS)], is_fine && self.winter.is_night);
        let Head { border, cell, step, texel, .. } = self.head;
        let said = Said {
            camera: turn.camera,
            half: turn.half,
            thrown: turn.thrown,
            land: [border as f32, cell, step, lights.len() as f32],
            texel: [texel[0], texel[1], 0.0, 0.0],
        };
        let is_thirds = part == Part::Thirds;
        gl::bind_vertex_array(self.arrays[is_thirds as usize]);
        gl::bind_buffer(gl::ARRAY_BUFFER, if is_thirds { self.thirds_buffer } else { self.list_buffer });
        // Smooth ground has more triangles in each cell. A third picture lies on any kind of cell, so all of them are cut.
        let flat = self.list.len() - self.round;
        let turns =
            if is_thirds { [(self.is_smooth, thirds.clone()), (false, 0..0)] } else { [(false, 0..flat as u32), (true, flat as u32..self.list.len() as u32)] };
        for (is_smooth, range) in turns.into_iter().filter(|(_, range)| !range.is_empty()) {
            let cuts = if is_smooth { CUTS[self.cuts] } else { 1 };
            let programs = &mut self.programs[if is_smooth { 1 + self.cuts } else { 0 }][part as usize][thrown as usize][is_fine as usize];
            if is_own {
                // So that they are there when the step goes away.
                programs[Whose::Games as usize].get_or_insert_with(|| build(part, thrown, cuts, is_fine, Whose::Games));
                programs[Whose::Lean as usize].get_or_insert_with(|| build(part, thrown, cuts, is_fine, Whose::Lean));
            }
            let whose = if is_own { Whose::with(enhance) } else { Whose::Games };
            let program = programs[whose as usize].get_or_insert_with(|| build(part, thrown, cuts, is_fine, whose));
            gl::use_program(program.number);
            // SAFETY: a `Said` is nothing but rows of four numbers.
            gl::uniform4fv(program.places[0], unsafe { &*(&raw const said).cast::<[[f32; 4]; SAID]>() });
            if is_fine {
                let four = |[x, y, z]: Vector| [x, y, z, 0.0];
                let suns = |air: &dyn Fn(Vector) -> Vector| {
                    let [a, b, c] = self.sun.suns.map(|[way, colour]| [four(way), four(air(colour))]);
                    let [x, y, z] = air(self.sun.ambient);
                    [[x, y, z, self.winter.is_night as u32 as f32], a[0], a[1], b[0], b[1], c[0], c[1]]
                };
                gl::uniform4fv(program.places[2], &suns(&|light| light));
                if program.places[5] >= 0 {
                    gl::uniform4fv(program.places[5], &suns(&|light| self.winter.clear(light)));
                }
            }
            if program.places[3] >= 0 {
                gl::uniform4fv(program.places[3], &[self.sun.towards()]);
            }
            if program.places[4] >= 0 {
                gl::uniform4fv(program.places[4], &winter);
            }
            if program.places[6] >= 0 {
                gl::uniform4fv(program.places[6], &enhance_ground::lively(enhance.lively, self.winter.is_night));
            }
            if program.places[7] >= 0 {
                gl::uniform4fv(program.places[7], &self.own.pressed.way);
            }
            if program.places[8] >= 0 {
                let [across, up, [x, y, z, _]] = self.hollow.way;
                gl::uniform4fv(
                    program.places[8],
                    &[
                        across,
                        up,
                        [
                            x,
                            y,
                            z,
                            if self.hollow.texture == 0 { 0.0 } else { 1.0 + (self.winter.is_clear() || self.land.on_roads() != [0.0; 3]) as u32 as f32 },
                        ],
                    ],
                );
            }
            if program.places[9] >= 0 {
                let [across, up, [x, y, z, _]] = self.grown.way;
                let [a, b, c] = if enhance.has(0, Without::Green) {
                    self.land.said(&self.heights, step, &self.own, enhance.lively, self.sun.level(), self.sun.towards()[2])
                } else {
                    [[0.0; 4]; 3]
                };
                gl::uniform4fv(program.places[9], &[across, up, [x, y, z, (self.grown.texture != 0) as u32 as f32], a, b, c]);
            }
            if program.places[10] >= 0 {
                gl::uniform4fv(program.places[10], &enhance_desert::say(self.sand, self.own.sand_picture(), enhance.lively));
            }
            if !lights.is_empty() && program.places[1] >= 0 {
                let lights: Vec<[f32; 4]> = lights
                    .iter()
                    .flat_map(|light| words(std::slice::from_ref(light)).chunks_exact(4).map(|four| [0, 1, 2, 3].map(|k| f32::from_bits(four[k]))))
                    .collect();
                gl::uniform4fv(program.places[1], &lights);
            }
            if is_thirds {
                gl::vertex_attrib_i_pointer(0, 4, gl::UNSIGNED_INT, size_of::<Third>() as u32, range.start * size_of::<Third>() as u32);
            } else {
                gl::vertex_attrib_i_pointer(0, 2, gl::UNSIGNED_SHORT, 4, range.start * 4);
            }
            let cells = if is_thirds { 1 } else { PIECE * PIECE } * cuts * cuts;
            gl::draw_elements_instanced(gl::TRIANGLES, 6 * cells, gl::UNSIGNED_SHORT, 0, range.end - range.start);
        }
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
        enhance: Enhance,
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
        self.draw(Part::Cells, &turn, lights, enhance);
        gl::blend_func(gl::SRC_ALPHA, gl::ONE_MINUS_SRC_ALPHA);
        gl::depth_mask(0);
        bind(&[tiles, clouds, noise]);
        self.draw(Part::Thirds, &turn, &[], enhance);
        turn.thrown[0] = [shroud[2], 0.0, 0.0, -shroud[0] * shroud[2]];
        turn.thrown[1] = [0.0, shroud[3], 0.0, -shroud[1] * shroud[3]];
        turn.count = 1;
        gl::blend_func(gl::ZERO, gl::SRC_COLOR);
        gl::depth_func(gl::EQUAL);
        bind(&[veil]);
        self.draw(Part::Bare, &turn, &[], enhance);
        gl::depth_func(gl::LEQUAL);
    }
}

/// Of the pieces and of the third pictures. Both go on by one with each instance, and share their triangles.
fn arrays() -> ([u32; 2], [u32; 2]) {
    let triangles: Vec<u16> = (0..(PIECE * PIECE * CUTS[1] * CUTS[1]) as u16).flat_map(|cell| [0, 2, 3, 0, 1, 2].map(|corner| 4 * cell + corner)).collect();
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
pub(crate) fn touches(plane: &[f32; 4], bounds: &[Vector; 2]) -> bool {
    let farthest: Vector = std::array::from_fn(|k| if plane[k] > 0.0 { bounds[1][k] } else { bounds[0][k] });
    dot([plane[0], plane[1], plane[2]], farthest) + plane[3] > 0.0
}

/// Behind those that the caller has bound
pub(crate) const CORNERS: u32 = 4;
pub(crate) const CELLS_UNIT: u32 = 5;
const STRETCHED_UNIT: u32 = 6;
/// Where the pictures of the ground's program lie that are not the tape's, which has 0 to 3. More stand in `Own::UNITS`.
const OURS: [(&str, u32); 7] = [
    ("corners", CORNERS),
    ("cells", CELLS_UNIT),
    ("stretched", STRETCHED_UNIT),
    ("lies", enhance_snow::LIES),
    ("holes", enhance_holes::UNIT),
    ("shore", enhance_shore::UNIT),
    ("grown", enhance_green::UNIT),
];

/// Who has drawn the ground that one sees
#[derive(Clone, Copy, PartialEq)]
enum Whose {
    Games,
    Ours,
    /// Ours too, with no more than a weak card can do: `Without::Rich`
    Lean,
}
impl Whose {
    /// Which of ours
    fn with(enhance: Enhance) -> Whose {
        if enhance.has(0, Without::Rich) { Whose::Ours } else { Whose::Lean }
    }
}

/// `cuts`: into so many each cell is cut each way
fn build(part: Part, thrown: u32, cuts: u32, is_fine: bool, whose: Whose) -> Program {
    let is_own = whose != Whose::Games;
    let pictures = match part {
        Part::Cells => 2,
        Part::Thirds => 1,
        Part::Bare => 0,
    };
    let head = format!(
        "#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D; precision highp usampler2D;\n#define PICTURES {pictures}\n#define THROWN {thrown}\n{}{}{}{}{}",
        if part == Part::Thirds { "#define THIRDS\n" } else { "" },
        if is_fine { "#define FINE\n" } else { "" },
        match whose {
            Whose::Games => "",
            Whose::Ours => "#define OWN\n",
            Whose::Lean => "#define OWN\n#define LEAN\n",
        },
        if is_fine || is_own { "#define LEANS\n" } else { "" },
        if cuts > 1 {
            format!(
                "#define SMOOTH\n#define CUTS {cuts}\n#define STEEP vec2({:.1}, {:.1})\n#define EDGED vec2({:.1}, {:.1})\n#define LOWER {LOWER:.1}\n",
                STEEP[0], STEEP[1], EDGED[0], EDGED[1]
            )
        } else {
            String::new()
        }
    );
    let between = |way: &str| format!("{BETWEEN}{}", enhance_ground::BETWEEN).replace("VARYING", way);
    let vertex = VERTEX.replace("OURS", enhance_ground::VERTEX).replace("SAID", &SAID.to_string()).replace("LIGHTS", &LIGHTS.to_string());
    let vertex = format!("{head}invariant gl_Position;\n{}{}{vertex}", between("out"), enhance_ground::vertex_head());
    let pixel = PIXEL
        .replace("OURS_HEAD", &enhance_ground::pixel().replace("SNOW", &enhance_snow::pixel()))
        .replace("OURS", if whose == Whose::Lean { enhance_ground::LEAN_COLOUR } else { enhance_ground::PIXEL_COLOUR });
    let pixel = format!("{}{pixel}", if is_fine { enhance_light::on_ground(LIGHTS) } else { String::new() });
    // The corners have the light of the map, a point has it in clear air where there is snow.
    let pixel = if is_own { pixel.replace("suns", "clearSuns") } else { pixel };
    let number = gl::program(&vertex, &format!("{head}{}{pixel}", between("in")));
    gl::use_program(number);
    let theirs = [("first", 0), ("second", 1), ("clouds", pictures), ("noise", pictures + 1)];
    for (name, unit) in theirs.into_iter().chain(OURS).chain(Own::UNITS) {
        let place = gl::uniform(number, name);
        if place >= 0 {
            gl::uniform1i(place, unit as i32);
        }
    }
    Program {
        number,
        places: ["said", "lights", "suns", "sun", "winter", "clearSuns", "lively", "pressedWay", "holesWay", "green", "desert"]
            .map(|name| gl::uniform(number, name)),
    }
}

const BETWEEN: &str = "
VARYING vec4 pictures;
VARYING vec4 colour;
VARYING vec4 thrown;
#ifdef LEANS
VARYING vec4 worldAndWet; // No card has to bring more than fifteen of these.
#define world worldAndWet.xyz
VARYING vec3 upward;
#endif
#ifdef FINE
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

#ifdef SMOOTH
// The heights of 4 by 4 corners around a cell, in steps
float heights[16];
// How far the ground follows the smooth surface at the corner that so many cells go before in this block, and whether it does so upwards too: Ground::follow
vec2 followsAt(ivec2 at) {
  float least = 255.;
  for (int i = 0; i < 4; i++) {
    int k = at.x + (i & 1) + 4 * (at.y + (i >> 1));
    vec4 h = vec4(heights[k], heights[k + 1], heights[k + 4], heights[k + 5]);
    least = min(least, max(max(h.x, h.y), max(h.z, h.w)) - min(min(h.x, h.y), min(h.z, h.w)));
  }
  float steep = clamp((least - STEEP.x) / (STEEP.y - STEEP.x), 0., 1.), smoothed = 0.;
  for (int i = 0; i < 9; i++) smoothed += (i % 3 == 1 ? 4. : 1.) * (i / 3 == 1 ? 4. : 1.) * heights[at.x + i % 3 + 4 * (at.y + i / 3)];
  float edged = clamp((heights[at.x + 1 + 4 * (at.y + 1)] - smoothed / 36. - EDGED.x) / (EDGED.y - EDGED.x), 0., 1.);
  return vec2(max(edged, clamp(4. * steep, 0., 1.)), steep);
}
vec4 spline(float t) { float s = 1. - t; return vec4(s * s * s, 4. + 3. * t * t * (t - 2.), 4. + 3. * s * s * (s - 2.), t * t * t) / 6.; }
#endif

/// How a corner is lit
struct Lit {
  vec3 colour;
#ifdef FINE
  vec3 shone;
#endif
#ifdef LEANS
  vec3 upward;
#endif
};
Lit litAt(ivec2 at, vec3 place) {
  vec4 land = said[9];
  Lit lit;
  lit.colour = texelFetch(corners, at, 0).rgb;
#ifdef LEANS
  // The slope of a smooth surface through the heights, a B-spline
  vec2 smoothSlope = vec2(0.);
  for (int i = -1; i <= 1; i++) {
    float weight = i == 0 ? .6666667 : .1666667;
    smoothSlope += weight * vec2(heightAt(at + ivec2(1, i)) - heightAt(at + ivec2(-1, i)), heightAt(at + ivec2(i, 1)) - heightAt(at + ivec2(i, -1)));
  }
  lit.upward = vec3(-smoothSlope * land.z, 2. * land.y);
#endif
#ifdef FINE
  lit.shone = suns[0].rgb;
  vec3 usual = normalize(vec3(land.z * vec2(heightAt(at - ivec2(1, 0)) - heightAt(at + ivec2(1, 0)), heightAt(at - ivec2(0, 1)) - heightAt(at + ivec2(0, 1))), 2. * land.y));
  for (int i = 0; i < 3; i++) lit.shone += suns[2 * i + 2].rgb * clamp(dot(suns[2 * i + 1].xyz, usual), 0., 1.);
#else
  if (land.w > 0.) {
    // HeightMapRenderObjClass::doTheDynamicLight
    vec2 slope = land.z * vec2(heightAt(at + ivec2(1, 0)) - heightAt(at - ivec2(1, 0)), heightAt(at + ivec2(0, 1)) - heightAt(at - ivec2(0, 1)));
    vec3 normal = normalize(vec3(-slope, 2. * land.y)), more = vec3(0.);
    for (int i = 0; i < int(land.w); i++) {
      vec4 source = lights[3 * i], hue = lights[3 * i + 1], shine = lights[3 * i + 2];
      vec3 way = source.xyz - place;
      float distance = length(way);
      if (distance >= source.w) continue;
      float strength = clamp(1. - (distance - hue.w) / (source.w - hue.w), 0., 1.);
      more += strength * (hue.rgb * clamp(dot(way / max(distance, .0001), normal), 0., 1.) + shine.rgb);
    }
    lit.colour = floor(min(lit.colour + more, 1.) * 255. + .001) / 255.;
  }
#endif
  return lit;
}

void main() {
  int number = gl_VertexID >> 2;
#ifdef SMOOTH
  int part = number % (CUTS * CUTS);
  number /= CUTS * CUTS;
#endif
#ifdef THIRDS
  ivec2 cell = ivec2(third.x & 65535u, third.x >> 16);
  uvec4 look = third.yyzw;
#else
  ivec2 cell = ivec2(piece) * 16 + ivec2(number & 15, number >> 4);
  if (any(greaterThanEqual(cell, textureSize(cells, 0)))) { gl_Position = vec4(0., 0., 2., 1.); return; } // behind the last cell of the map
  uvec4 look = texelFetch(cells, cell, 0);
#endif
  // The two triangles lie around the cut from corner 0 to corner 2. For the other cut all go on by one.
  bool isFlipped = (look.w & 1u) != 0u;
  int corner = (gl_VertexID + int(isFlipped)) & 3;
  bvec2 above = bvec2(corner == 1 || corner == 2, corner >= 2);
  vec4 land = said[9];
#ifdef SMOOTH
  for (int i = 0; i < 16; i++) heights[i] = heightAt(cell + ivec2(i & 3, i >> 2) - 1);
  vec2 follow[4] = vec2[4](followsAt(ivec2(0)), followsAt(ivec2(1, 0)), followsAt(ivec2(1)), followsAt(ivec2(0, 1))); // by the number of the corner
  vec4 smoothness = vec4(follow[0].x, follow[1].x, follow[2].x, follow[3].x);
  // An edge with cells beside it that are not cut is not cut either.
  vec2 t = (vec2(part % CUTS, part / CUTS) + vec2(above)) / float(CUTS), whole = step(.5, t);
  bvec4 isPlain = lessThanEqual(max(smoothness, smoothness.yzwx), vec4(0.)); // the edges below, right, above, left
  if (all(isPlain)) t = whole;
  if ((t.y == 0. && isPlain.x) || (t.y == 1. && isPlain.z)) t.x = whole.x;
  if ((t.x == 1. && isPlain.y) || (t.x == 0. && isPlain.w)) t.y = whole.y;
  // How much of each corner there is in the triangle where it lies
  vec4 parts = isFlipped ? (t.x + t.y <= 1. ? vec4(1. - t.x - t.y, t.x, 0., t.y) : vec4(0., 1. - t.y, t.x + t.y - 1., 1. - t.x))
    : (t.x >= t.y ? vec4(1. - t.x, t.x - t.y, t.y, 0.) : vec4(1. - t.y, 0., t.x, t.y - t.x));
  vec4 even = vec4((1. - t.x) * (1. - t.y), t.x * (1. - t.y), t.x * t.y, (1. - t.x) * t.y);
  float isSmooth = dot(even, smoothness), high = dot(parts, vec4(heights[5], heights[6], heights[10], heights[9])), round = 0.;
  vec4 across = spline(t.x), along = spline(t.y);
  for (int j = 0; j < 4; j++) round += along[j] * dot(across, vec4(heights[4 * j], heights[4 * j + 1], heights[4 * j + 2], heights[4 * j + 3]));
  float off = round - high, isSteep = dot(even, vec4(follow[0].y, follow[1].y, follow[2].y, follow[3].y));
  vec3 where = vec3((vec2(cell) + t - land.x) * land.y, (high + isSmooth * mix(clamp(off, -LOWER, 0.), off, isSteep)) * land.z);
#else
  ivec2 at = cell + ivec2(above);
  vec3 where = vec3((vec2(at) - land.x) * land.y, floor(texelFetch(corners, at, 0).a * 255. + .5) * land.z);
#endif
#ifdef LEANS
  world = where;
#endif
  vec4 o = vec4(where, 1.), P = vec4(dot(o, said[0]), dot(o, said[1]), dot(o, said[2]), dot(o, said[3])), V = said[4];
  P.xy = vec2(P.x + V.x * P.w, V.w * (P.y - V.y * P.w));
  P.z = 2. * P.z - P.w - V.z * P.w;
  gl_Position = P;
  thrown = vec4(dot(o, said[5]), dot(o, said[6]), dot(o, said[7]), dot(o, said[8]));
#if PICTURES > 0
#ifdef FINE
  near = int(land.w);
#endif
#ifdef SMOOTH
  pictures = vec4(0.);
  colour = vec4(0.);
#ifdef FINE
  shone = vec3(0.);
#endif
#ifdef LEANS
  upward = vec3(0.);
#endif
  for (int k = 0; k < 4; k++) {
    bvec2 there = bvec2(k == 1 || k == 2, k >= 2);
    ivec2 at = cell + ivec2(there);
    Lit lit = litAt(at, vec3((vec2(at) - land.x) * land.y, heightAt(at) * land.z));
    float share = mix(parts[k], even[k], isSmooth);
    colour += vec4(share * lit.colour, parts[k] * shareAt(look, k));
#ifdef FINE
    shone += share * lit.shone;
#endif
#ifdef LEANS
    upward += share * lit.upward;
#endif
    if (parts[k] > 0.) pictures += parts[k] * vec4(pictureAt(look.x, k, there), pictureAt(look.y, k, there));
  }
#else
  pictures = vec4(pictureAt(look.x, corner, above), pictureAt(look.y, corner, above));
  Lit lit = litAt(at, where);
  colour = vec4(lit.colour, shareAt(look, corner));
#ifdef FINE
  shone = lit.shone;
#endif
#ifdef LEANS
  upward = lit.upward;
#endif
#endif
#endif
OURS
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
OURS_HEAD
void main() {
#ifdef OWN
OURS
#elif PICTURES > 0 && defined(FINE)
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
  vec3 cloud = texture(clouds, thrown.xy).rgb;
#ifdef OWN
  cloud = cloudOn(cloud, soil.snow);
#endif
  c.rgb *= cloud;
#endif
#if THROWN > 1
  vec3 spots = texture(noise, thrown.zw).rgb;
#ifdef OWN
  spots = spotsOn(spots, soil.snow);
#endif
  c.rgb *= spots;
#endif
  pixel = c;
}
";

#[cfg(test)]
mod tests {
    use paint::ground::Kind;

    use super::*;

    #[test]
    fn no_two_pictures_of_the_ground_lie_in_one_place() {
        let mut units: Vec<u32> = OURS.into_iter().chain(Own::UNITS).map(|(_, unit)| unit).collect();
        units.sort_unstable();
        assert!(units[0] > 3 && units.windows(2).all(|two| two[0] < two[1]), "{units:?}");
    }

    /// Eighty cells by forty, level, so many from the left of the first kind and the others of the second
    fn two(kinds: [Kind; 2], first: u32) -> Ground {
        let head = Head { columns: 81, rows: 41, cell: 10.0, step: 0.625, ..Head::default() };
        let mut ground = Ground::new(head, None).unwrap();
        ground.own = Own::of(&kinds);
        ground.own_cells = (0..80 * 40).map(|at| [0, 0, 0, 1 | if at % 80 < first { 1 } else { 2 } << 8]).collect();
        ground.look_at_kinds();
        ground
    }
    const HOUSE: bool = true;

    /// Where more than 15 of 100 cells had snow it lay on all roofs of the map, also in a village among trees in autumn.
    #[test]
    fn what_lies_on_a_house_lies_on_the_ground_around_it() {
        let valley = two([Kind::Grass, Kind::Snow], 40);
        let snow = |x: f32| valley.here([x, 200.0, 0.0], HOUSE, 0.0).snow;
        assert_eq!((snow(200.0), snow(310.0), snow(600.0)), (0.0, 0.0, 1.0));
        assert!(snow(400.0) > 0.5 && snow(360.0) < 0.5);
        // A base stands on concrete and trodden earth in the middle of the snow.
        assert!(two([Kind::Concrete, Kind::Snow], 40).snow_at([350.0, 200.0, 0.0]) > 0.5);
        assert_eq!(two([Kind::Grass, Kind::Sand], 40).here([200.0, 200.0, 0.0], HOUSE, 0.0), Here::default());
    }

    /// A fifth of the houses of a snowy mission were dry, since each stands on its own lawn and paving.
    #[test]
    fn on_a_snowy_map_a_house_on_a_lawn_has_snow_too() {
        let mut town = two([Kind::Grass, Kind::Snow], 40);
        town.set_winter(true);
        town.look_at_kinds();
        let snow = |x: f32| town.here([x, 200.0, 0.0], HOUSE, 0.0).snow;
        assert_eq!((snow(600.0), snow(300.0), snow(200.0), snow(20.0)), (1.0, 1.0, 1.0, 0.0));
    }

    /// What a house brings with it says nothing of the weather, on any map.
    #[test]
    fn in_the_middle_of_paving_the_land_around_it_says_whether_snow_lies() {
        let town = two([Kind::Concrete, Kind::Snow], 40);
        assert!(town.snow_at([290.0, 200.0, 0.0]) > 0.8 && town.snow_at([170.0, 200.0, 0.0]) < 0.1);
        assert_eq!(two([Kind::Concrete, Kind::Grass], 40).snow_at([200.0, 200.0, 0.0]), 0.0);
    }

    #[test]
    fn nothing_comes_to_rest_where_it_has_just_burnt_nor_in_the_air() {
        let mut field = two([Kind::Snow, Kind::Snow], 40);
        field.lay_bare(&Hole { place: [300.0, 200.0, 0.0], size: 30.0, time: 1000.0 });
        let is_burnt = |x: f32, now: f32| field.here([x, 200.0, 0.0], HOUSE, now).is_burnt;
        assert!(is_burnt(325.0, 2000.0) && !is_burnt(350.0, 2000.0) && !is_burnt(300.0, 2000.0 + enhance_holes::BARE));
        let flies = |high: f32, stands: bool| field.here([100.0, 100.0, high], stands, 0.0).flies;
        assert!(flies(40.0, !HOUSE) && !flies(1.0, !HOUSE) && !flies(40.0, HOUSE));
    }
}
