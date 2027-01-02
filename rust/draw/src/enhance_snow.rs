//! "Upscaled", pictures from step 2 on: what snow is. The ground below is calm and of one white on a whole map, and all that one sees of it is light on its form: blue where it is turned away from the sun, a soft shine where the wind has
//! packed it, and while the camera moves a few sparks. What lies on it is worked out once from the heights of the map and from its houses: soft hills over tens of units, and drifts at the walls that the wind has made, which comes from
//! the same side everywhere.

use std::collections::{BTreeMap, BTreeSet};

use paint::field::{Field, smooth};

use crate::enhance_desert;
use crate::enhance_ground;
use crate::enhance_holes;
use crate::enhance_wind;
use crate::gl;
use crate::ground::{Head, PIECE};
use crate::model::{Geometry, Model};
use crate::pose::{Vector, add, cross, dot, rotate};

/// How far the colour of the light on a map with snow goes by day from what the map says to that of clear air: 0 is the map's. Many have a violet one, which no sky has: in clear air green lies between red and blue. By night it stays the map's,
/// for there its maker wanted it so.
const CLEAR: f32 = 0.8;
/// The snow is so much brighter than the player's own tile at most, and as bright as this on level ground in the sun: what looks towards it is brighter still, and has to show it.
const BRIGHT: f32 = 1.2;
const LEVEL: f32 = 0.88;
/// Shadows are blue where snow lies, by so much, and as dark as the map says.
const BLUE: f32 = 0.75;
const BLUE_SHADE: Vector = [0.86, 1.0, 1.28];
/// How loud the tracks of vehicles are in it: quiet, as players have it, and as loud as they were on the first day. For whoever compares `Enhance::lively` chooses, as for the other grounds.
const TRACKS: [f32; 3] = [0.3, 0.5, 1.0];
/// And on all other grounds from where one plays, beside what they are near by
const ELSEWHERE: [f32; 3] = [0.35, 0.55, 1.0];
/// The sun stands so much lower for whoever throws a shadow: they are longer than the map says by a quarter, but for those that the game keeps short itself.
pub const LOW: f32 = 0.8;
/// The dark spot at the feet of a soldier is darker where snow lies, which is brighter around him than it was: red by the most, so it becomes as blue as the other shadows there.
/// The game's picture is not quite white at its rim but a little pink, which one sees where several men stand on snow.
pub const DEEPER: &str = "pixel.rgb = pow(vec3(min(dot(pixel.rgb, vec3(.3, .59, .11)) / .96, 1.)), vec3(1.9, 1.58, 1.3));";
/// Maps with less snow than this, of all cells, have no winter.
const LEAST: f32 = 0.15;
/// Whether it lies on a thing say the cells around it, so many each way: a base stands on paving and trodden earth, and the snow begins beside it.
pub const BESIDE: u32 = 8;
/// Where these say nothing, as in a paved town, those do that lie farther out: a cell there counts for so much of one near by.
pub const BEYOND: u32 = 24;
pub const FAINT: f32 = 0.01;
/// A few cells with snow behind a town do not make it winter there: against so many cells it has to hold.
const DOUBT: f32 = 6.0;
/// On a map that calls its weather snowy it has snowed on all that stands there, also on a lawn: only where there is no snow so far around, none lies.
pub const IN_SIGHT: u32 = 32;

/// Behind those of enhance_ground.rs
pub const LIES: u32 = 13;
/// How much of the ground the powder hides that the wind carries over it, where it is thickest
const VEIL: f32 = 0.34;
/// Towards where the wind blows: so the drifts behind houses lie where the usual camera sees them.
pub const WIND: [f32; 2] = enhance_wind::OVER_SAND;
/// A tile of the map of what lies, in texels: that much is worked out at once.
const TILE: usize = 64;
/// Each takes a quarter of a millisecond. So many for each picture, or as many as the camera sees that are wanted.
const TILES_A_PICTURE: usize = 8;
/// The slope that the largest byte stands for
pub const STEEPEST: f32 = 0.6;

/// Rows of the table of enhance_ground.rs for a kind with snow. `is_on`: the snow lies on a picture of the game's that stays.
pub fn row(layer: u32, number: usize, white: Vector, is_on: bool) -> [[f32; 4]; 4] {
    let [r, g, b] = white;
    let layer = if is_on { -2.0 - layer as f32 } else { layer as f32 };
    [[layer, 1.0 / paint::ground::Kind::Snow.extent(), number as f32, 0.035], [r, g, b, 0.025], [0.0, 0.0, 0.0, 1.0], [0.0, 1.0, 0.0, 0.0]]
}

fn bright([r, g, b]: Vector) -> f32 {
    0.3 * r + 0.59 * g + 0.11 * b
}

/// How much of the snow on the ground lies on things too where so many cells around them say that there is some, and so many that there is none
pub fn lies(snow: f32, none: f32) -> f32 {
    smooth(0.12, 0.5, snow / (snow + none + DOUBT))
}

/// The same on a map that calls its weather snowy, where so much of all in sight is snow
pub fn lies_in_winter(snow: f32) -> f32 {
    smooth(0.0, 0.03, snow)
}

/// Where snow lies on things, for the water of enhance_light.rs: a texel for each `STEP` by `STEP` corners of the map
#[derive(Default)]
pub struct Cold {
    pub texture: u32,
    /// What a place of the map is multiplied by, and what is added to that, for where it lies in the texture
    pub place: [f32; 4],
}
impl Cold {
    /// `snowy`: of each corner, of 255
    pub fn of(snowy: &[u8], &Head { columns, rows, border, cell, .. }: &Head) -> Cold {
        const STEP: usize = 4;
        let size = [columns, rows].map(|count| (count as usize).div_ceil(STEP));
        let points: Vec<[u8; 4]> = (0..size[0] * size[1]).map(|at| [snowy[STEP * (at / size[0]) * columns as usize + STEP * (at % size[0])]; 4]).collect();
        let texture = gl::create_texture();
        gl::bind_texture(gl::TEXTURE_2D, texture);
        gl::tex_storage_2d(gl::TEXTURE_2D, 1, gl::RGBA8, size[0] as u32, size[1] as u32);
        gl::fill_texture(
            gl::TEXTURE_2D,
            0,
            0,
            0,
            0,
            size[0] as u32,
            size[1] as u32,
            gl::RGBA,
            gl::UNSIGNED_BYTE,
            points.as_ptr().cast(),
            size_of_val(&points[..]),
        );
        for (name, value) in [
            (gl::TEXTURE_MIN_FILTER, gl::LINEAR),
            (gl::TEXTURE_MAG_FILTER, gl::LINEAR),
            (gl::TEXTURE_WRAP_S, gl::CLAMP_TO_EDGE),
            (gl::TEXTURE_WRAP_T, gl::CLAMP_TO_EDGE),
        ] {
            gl::tex_parameteri(gl::TEXTURE_2D, name, value);
        }
        // The first corner lies in the middle of the first texel.
        let [wide, high] = size.map(|size| 1.0 / (STEP * size) as f32);
        let first = border as f32 + 0.5 * STEP as f32;
        Cold { texture, place: [wide / cell, high / cell, first * wide, first * high] }
    }
    pub fn free(&mut self) {
        gl::delete_texture(std::mem::take(&mut self.texture));
    }
}

/// A light, as bright as it was, in clear air
pub fn clear(light: Vector) -> Vector {
    let [r, g, b] = light;
    // The light of a low sun is warm, and that is as it should be: there green only has to be above blue.
    let least = if b < r { b } else { 0.5 * (r + b) };
    let clear = [r, g + CLEAR * (least - g).max(0.0), b];
    let k = bright(light) / bright(clear).max(1e-4);
    if k > 0.0 { clear.map(|colour| colour * k) } else { light }
}

/// Where a house stands: its middle, the way along it, half its length and width, its height
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Foot {
    pub middle: [f32; 2],
    pub ground: f32,
    pub along: [f32; 2],
    pub half: [f32; 2],
    pub high: f32,
}

/// The rectangle below a model, in its own steps: least and most of what lies near the ground, how high it is, and how far anything of it reaches forward, such as a tube
pub fn foot_of(model: &Model, geometry: &Geometry) -> Option<[f32; 6]> {
    let rest = &model.poses;
    let places = model.batches.iter().filter(|batch| batch.look.writes_depth).flat_map(|batch| {
        geometry.indices[batch.first as usize..][..batch.count as usize].iter().filter_map(|&index| {
            let vertex = geometry.vertices.get(index as usize)?;
            let bone = rest.get(*model.seen.get(vertex.bone as usize)? as usize)?;
            Some(add(bone.place, rotate(bone.turn, vertex.place)))
        })
    });
    let mut foot = [f32::MAX, f32::MAX, f32::MIN, f32::MIN, 0.0, 0.0];
    for [x, y, z] in places {
        foot[4] = f32::max(foot[4], z);
        foot[5] = f32::max(foot[5], x);
        if z < 5.0 {
            foot = [foot[0].min(x), foot[1].min(y), foot[2].max(x), foot[3].max(y), foot[4], foot[5]];
        }
    }
    (foot[2] - foot[0] > 1.0 && foot[3] - foot[1] > 1.0).then_some(foot)
}

/// The map of what lies: the slope of the snow, how deep it is, and how hard
struct Lies {
    texture: u32,
    size: [usize; 2],
    /// Texels for each cell, each way
    fine: usize,
    /// For each cell how far it lies above what is around it, in units
    above: Vec<f32>,
    form: Form,
    /// Tiles that have to be worked out
    wanted: Vec<[usize; 2]>,
}

/// What the wind has made of it over a whole map: soft hills of snow, or of sand what enhance_desert.rs says
enum Form {
    Snow([Field; 2]),
    Sand(enhance_desert::Form),
}
fn snow_hills() -> Form {
    Form::Snow([(301, 4), (302, 9)].map(|(seed, across)| Field::clouds(256, across, 2, 0.35, seed).levelled()))
}

#[derive(Default)]
pub struct Winter {
    /// How much of the map has snow
    pub much: f32,
    /// It is night on the map.
    pub is_night: bool,
    lies: Option<Lies>,
    feet: BTreeMap<(u32, u32), Foot>,
    rectangles: BTreeMap<u16, Option<[f32; 6]>>,
    /// How far each barrel has gone back
    recoils: BTreeMap<(u32, u32), f32>,
    /// Milliseconds
    pub clock: f32,
    before: f32,
    eye: Vector,
    /// How much the sparks are there: while the camera moves
    sparks: f32,
}

impl Winter {
    /// Another map, or other heights. So much of it has snow. `sand`: the wind carries sand here.
    pub fn begin(&mut self, head: &Head, heights: &[u8], sand: Option<enhance_desert::Form>, much: f32) {
        self.much = much;
        self.feet.clear();
        self.recoils.clear();
        if let Some(old) = self.lies.take() {
            gl::delete_texture(old.texture);
        }
        if much > 0.0 || sand.is_some() {
            self.lies = Some(Lies::new(head, heights, sand.map_or_else(snow_hills, Form::Sand)));
        }
    }

    pub fn is_there(&self) -> bool {
        self.lies.is_some()
    }

    /// So much snow that it is winter on the whole map
    pub fn is_cold(&self) -> bool {
        self.much > LEAST
    }

    /// The light of the map is as in clear air.
    pub fn is_clear(&self) -> bool {
        self.is_cold() && !self.is_night
    }

    /// A light of this map, as it falls there
    pub fn clear(&self, light: Vector) -> Vector {
        if self.is_clear() { clear(light) } else { light }
    }

    /// So much of a light is left.
    pub fn air(&self, light: Vector) -> Vector {
        let clear = self.clear(light);
        std::array::from_fn(|k| clear[k] / light[k].max(0.05))
    }

    /// The colour of shadows
    pub fn shade(&self, [r, g, b]: Vector) -> Vector {
        let part = if self.is_night { 0.0 } else { BLUE * smooth(LEAST, 0.5, self.much) };
        let k = bright([r, g, b]) / bright(BLUE_SHADE);
        let blue = BLUE_SHADE.map(|colour| colour * k);
        [r + (blue[0] - r) * part, g + (blue[1] - g) * part, b + (blue[2] - b) * part]
    }

    /// A house has come into sight, or is another one than before. None: it is gone.
    pub fn stands(&mut self, head: &Head, name: (u32, u32), foot: Option<Foot>) {
        let old = self.feet.get(&name).copied();
        if old == foot {
            return;
        }
        match foot {
            Some(foot) => self.feet.insert(name, foot),
            None => self.feet.remove(&name),
        };
        if let Some(lies) = &mut self.lies {
            [old, foot].into_iter().flatten().for_each(|foot| lies.want(head, &foot));
        }
    }
    /// What of the houses that it knows nobody has seen in a frame of the logic, though the camera looks at their place, is gone.
    pub fn forget(&mut self, head: &Head, seen: &BTreeSet<(u32, u32)>, is_looked_at: impl Fn(Vector) -> bool) {
        let gone: Vec<(u32, u32)> = self
            .feet
            .iter()
            .filter(|(name, foot)| !seen.contains(name) && is_looked_at([foot.middle[0], foot.middle[1], foot.ground]))
            .map(|(name, _)| *name)
            .collect();
        gone.into_iter().for_each(|name| self.stands(head, name, None));
    }

    /// Whether somebody fires now: his barrel goes back, and it had not.
    pub fn fires(&mut self, name: (u32, u32), back: f32) -> bool {
        if back < 0.3 {
            self.recoils.remove(&name);
            return false;
        }
        self.recoils.insert(name, back).is_none_or(|before| back > before + 0.3)
    }

    /// The rectangle below a model: `foot_of`, asked once
    pub fn foot(&mut self, look: u16, model: &Model, geometry: &Geometry) -> Option<[f32; 6]> {
        *self.rectangles.entry(look).or_insert_with(|| foot_of(model, geometry))
    }

    /// For each picture, before the ground is drawn: what the shader is told. `seen` are the pieces of it that are drawn, `level` is the light on level ground.
    pub fn say(&mut self, head: &Head, camera: &[[f32; 4]; 4], seen: &[[u16; 2]], level: Vector, layer: Option<u32>, asked: u32) -> [[f32; 4]; 4] {
        if let Some(lies) = &mut self.lies {
            lies.work(head, &self.feet, seen);
            gl::active_texture(gl::TEXTURE0 + LIES);
            gl::bind_texture(gl::TEXTURE_2D, lies.texture);
        }
        let eye = eye_of(camera);
        let [x, y, z]: Vector = std::array::from_fn(|k| eye[k] - self.eye[k]);
        let passed = (self.clock - self.before).clamp(0.0, 100.0) * 0.001;
        let moves = dot([x, y, z], [x, y, z]) > 0.01;
        self.sparks += (if moves { 1.0 } else { 0.0 } - self.sparks) * (passed * if moves { 9.0 } else { 4.0 }).min(1.0);
        (self.eye, self.before) = (eye, self.clock);

        // For whoever has no light for each point: there it is what the corners have.
        let tint = self.air(level);
        // By night it is no brighter than the player's own tile.
        let shown = if self.is_night { 1.0 } else { (LEVEL / (0.92 * bright(level)).max(0.1)).clamp(0.9, BRIGHT) };
        let across = self.lies.as_ref().map_or([1.0; 2], |lies| lies.size.map(|size| lies.fine as f32 / (size as f32 * head.cell)));
        let border = head.border as f32 * head.cell;
        [
            [
                layer.map_or(-9.0, |layer| layer as f32),
                if self.sparks < 0.02 { 0.0 } else { self.sparks },
                self.clock * 0.001 % 600.0,
                TRACKS[if asked == 0 { 1 } else { asked as usize - 1 }],
            ],
            [eye[0], eye[1], eye[2], ELSEWHERE[if asked == 0 { 1 } else { asked as usize - 1 }]],
            [tint[0], tint[1], tint[2], shown],
            [across[0], across[1], border * across[0], border * across[1]],
        ]
    }
}

/// From where a camera sees: there its first, second and last row are 0.
fn eye_of(camera: &[[f32; 4]; 4]) -> Vector {
    let [a, b, _, c] = camera.map(|row| [row[0], row[1], row[2]]);
    let size = dot(a, cross(b, c));
    if size == 0.0 {
        return [0.0; 3];
    }
    let parts = [cross(b, c), cross(c, a), cross(a, b)];
    std::array::from_fn(|k| -(camera[0][3] * parts[0][k] + camera[1][3] * parts[1][k] + camera[3][3] * parts[2][k]) / size)
}

impl Lies {
    fn new(head: &Head, heights: &[u8], form: Form) -> Lies {
        let cells = [head.columns as usize - 1, head.rows as usize - 1];
        let fine = match cells[0].max(cells[1]) {
            0..=680 => 3,
            681..=1700 => 2,
            _ => 1,
        };
        let size = cells.map(|cells| cells * fine);
        let texture = gl::create_texture();
        gl::active_texture(gl::TEXTURE0 + LIES);
        gl::bind_texture(gl::TEXTURE_2D, texture);
        gl::tex_storage_2d(gl::TEXTURE_2D, 1, gl::RGBA8, size[0] as u32, size[1] as u32);
        for (name, value) in [
            (gl::TEXTURE_MIN_FILTER, gl::LINEAR),
            (gl::TEXTURE_MAG_FILTER, gl::LINEAR),
            (gl::TEXTURE_WRAP_S, gl::CLAMP_TO_EDGE),
            (gl::TEXTURE_WRAP_T, gl::CLAMP_TO_EDGE),
        ] {
            gl::tex_parameteri(gl::TEXTURE_2D, name, value);
        }
        Lies { texture, size, fine, above: above(head, heights, cells), form, wanted: Lies::tiles(size) }
    }

    /// All of them. The middle of the map comes last, and is taken first.
    fn tiles(size: [usize; 2]) -> Vec<[usize; 2]> {
        let [across, up] = size.map(|size| size.div_ceil(TILE));
        let mut all: Vec<[usize; 2]> = (0..across * up).map(|at| [at % across, at / across]).collect();
        all.sort_by_key(|&[x, y]| std::cmp::Reverse((2 * x).abs_diff(across) + (2 * y).abs_diff(up)));
        all
    }

    /// The tiles in which a house changes something
    fn want(&mut self, head: &Head, foot: &Foot) {
        let reach = foot.half[0] + foot.half[1] + REACH;
        let at = |place: f32, k: usize| {
            let texel = (place / head.cell + head.border as f32) * self.fine as f32;
            (texel.max(0.0) as usize / TILE).min((self.size[k] - 1) / TILE)
        };
        for y in at(foot.middle[1] - reach, 1)..=at(foot.middle[1] + reach, 1) {
            for x in at(foot.middle[0] - reach, 0)..=at(foot.middle[0] + reach, 0) {
                self.wanted.retain(|tile| *tile != [x, y]);
                self.wanted.push([x, y]);
            }
        }
    }

    /// The tiles that are worked out for this picture: all that lie under what is drawn of the ground, however many they are, or whole squares of it would lean one way and have another colour; and of the others as many as there is
    /// time for.
    fn next(&mut self, seen: &[[u16; 2]]) -> Vec<[usize; 2]> {
        let wide = PIECE as usize * self.fine;
        // At its edge a piece has something of the texel beside it.
        let tiles = |piece: u16, size: usize| (piece as usize * wide).saturating_sub(1) / TILE..=((piece as usize + 1) * wide).min(size - 1) / TILE;
        let mut under = BTreeSet::new();
        for &[x, y] in seen {
            for row in tiles(y, self.size[1]) {
                under.extend(tiles(x, self.size[0]).map(|column| [column, row]));
            }
        }
        self.wanted.sort_by_key(|tile| under.contains(tile));
        let others = self.wanted.partition_point(|tile| !under.contains(tile));
        self.wanted.split_off(others.min(self.wanted.len().saturating_sub(TILES_A_PICTURE)))
    }

    fn work(&mut self, head: &Head, feet: &BTreeMap<(u32, u32), Foot>, seen: &[[u16; 2]]) {
        if self.wanted.is_empty() {
            return;
        }
        gl::active_texture(gl::TEXTURE0 + LIES);
        gl::bind_texture(gl::TEXTURE_2D, self.texture);
        for [left, below] in self.next(seen).into_iter().map(|tile| tile.map(|k| k * TILE)) {
            let [wide, high] = [(self.size[0] - left).min(TILE), (self.size[1] - below).min(TILE)];
            let texels = self.tile(head, feet, [left, below], [wide, high]);
            gl::fill_texture(
                gl::TEXTURE_2D,
                0,
                left as u32,
                below as u32,
                0,
                wide as u32,
                high as u32,
                gl::RGBA,
                gl::UNSIGNED_BYTE,
                texels.as_ptr().cast(),
                size_of_val(&texels[..]),
            );
        }
    }

    fn tile(&self, head: &Head, feet: &BTreeMap<(u32, u32), Foot>, [left, below]: [usize; 2], [wide, high]: [usize; 2]) -> Vec<[u8; 4]> {
        let step = head.cell / self.fine as f32;
        let place = |texel: usize, k: isize| (texel as isize + k) as f32 * step + 0.5 * step - head.border as f32 * head.cell;
        let middle = [place(left, wide as isize / 2), place(below, high as isize / 2)];
        let near: Vec<Foot> = feet
            .values()
            .filter(|foot| (0..2).all(|k| (foot.middle[k] - middle[k]).abs() < foot.half[0] + foot.half[1] + REACH + 0.5 * TILE as f32 * step))
            .copied()
            .collect();
        let (columns, rows) = (wide + 2, high + 2);
        let mut deep = Vec::with_capacity(columns * rows);
        for row in 0..rows {
            let y = place(below, row as isize - 1);
            for column in 0..columns {
                let x = place(left, column as isize - 1);
                let (high, heaped, flown) = match &self.form {
                    Form::Sand(form) => {
                        let (high, wild, flown) = form.high([x, y], head);
                        (high, form.much * heap(&near, [x, y], wild, enhance_desert::HEAPED), flown)
                    }
                    Form::Snow(hills) => {
                        let hill =
                            |k: usize, size: f32, turn: [f32; 2]| hills[k].sample((x * turn[0] + y * turn[1]) / size, (y * turn[0] - x * turn[1]) / size);
                        let small = hill(1, 0.9, [0.8, 0.6]);
                        (0.42 * hill(0, 1.3, [0.28, 0.96]) + 0.13 * small, heap(&near, [x, y], small, HEAPED), 0.0)
                    }
                };
                deep.push((high, heaped, flown));
            }
        }
        let mut texels = Vec::with_capacity(wide * high);
        for row in 0..high {
            for column in 0..wide {
                let at = (row + 1) * columns + column + 1;
                let all = |at: usize| deep[at].0 + deep[at].1 + 0.8 * deep[at].2;
                let slope = [all(at + 1) - all(at - 1), all(at + columns) - all(at - columns)].map(|rise| rise / (2.0 * step));
                let cell = ((below + row) / self.fine * (head.columns as usize - 1)) + (left + column) / self.fine;
                let hard = (0.5 + 0.35 * self.above[cell] + 0.25 * deep[at].0 - 0.3 * deep[at].1).clamp(0.0, 1.0);
                let byte = |k: f32| (127.5 + 127.5 * (k / STEEPEST).clamp(-1.0, 1.0) + 0.5) as u8;
                texels.push([byte(slope[0]), byte(slope[1]), (deep[at].1.max(2.4 * deep[at].2).clamp(0.0, 4.0) * 63.0) as u8, (hard * 255.0) as u8]);
            }
        }
        texels
    }
}

/// From the lee wall of a house a heap reaches so far out at most, in units, and with all that is added so far from the house.
const LEE: f32 = 26.0;
const REACH: f32 = 34.0;
/// So high snow is heaped behind a house at most
const HEAPED: f32 = 2.4;

/// How high the wind has heaped it behind the houses here, `most` at the most: one soft heap in the lee of each, highest at the wall, that runs out with the wind and to both sides. Nothing lies before a house or beside it, and no edge of it goes
/// with a wall: players took what is straight and as long as the house for a trench, or for something that one can build. `wild`, about from -2 to 2, makes each a little different.
fn heap(feet: &[Foot], [x, y]: [f32; 2], wild: f32, most: f32) -> f32 {
    let mut highest = 0.0f32;
    for foot in feet {
        let [u, v] = [x - foot.middle[0], y - foot.middle[1]];
        let (with, across) = (u * WIND[0] + v * WIND[1], v * WIND[0] - u * WIND[1]);
        // How far the house reaches with the wind and across it
        let [cos, sin] = [foot.along[0] * WIND[0] + foot.along[1] * WIND[1], foot.along[1] * WIND[0] - foot.along[0] * WIND[1]].map(f32::abs);
        let [deep, wide] = [foot.half[0] * cos + foot.half[1] * sin, foot.half[0] * sin + foot.half[1] * cos];
        let long = (6.0 + 0.8 * wide.min(foot.high)).min(LEE) * (1.0 + 0.15 * wild);
        let (out, aside) = ((with - 0.7 * deep) / (0.3 * deep + long), across / (0.75 * wide) + 0.18 * wild);
        let left = 1.0 - out.max(0.0).powi(2) - aside * aside;
        if left > 0.0 && with > 0.0 {
            highest = highest.max(most * (foot.high / 14.0).min(1.0) * left * left * smooth(0.0, 0.7 * deep, with));
        }
    }
    highest
}

/// For each cell how far it lies above the middle of those around it, in units
fn above(head: &Head, heights: &[u8], [columns, rows]: [usize; 2]) -> Vec<f32> {
    const AROUND: usize = 4;
    let wide = head.columns as usize;
    // Sums of all below and left of a corner
    let mut sums = vec![0u32; (wide + 1) * (head.rows as usize + 1)];
    for (row, line) in heights.chunks_exact(wide).enumerate() {
        let mut sum = 0;
        for (column, &height) in line.iter().enumerate() {
            sum += height as u32;
            sums[(row + 1) * (wide + 1) + column + 1] = sums[row * (wide + 1) + column + 1] + sum;
        }
    }
    let range = |at: usize, most: usize| [at.saturating_sub(AROUND), (at + AROUND + 1).min(most)];
    (0..columns * rows)
        .map(|at| {
            let (column, row) = (at % columns, at / columns);
            let ([left, right], [low, top]) = (range(column, wide), range(row, head.rows as usize));
            let sum = |x: usize, y: usize| sums[y * (wide + 1) + x];
            let all = sum(right, top) + sum(left, low) - sum(left, top) - sum(right, low);
            (heights[row * wide + column] as f32 - all as f32 / ((right - left) * (top - low)) as f32) * head.step
        })
        .collect()
}

/// For enhance_ground.rs: `snowOf` makes snow of our own picture of it, `snowOn` lays it where a picture of the game's is white, and `snowLit` puts the light on both.
pub const PIXEL: &str = "
uniform sampler2D lies; // which way it goes up, how deep, how hard
float packed = 0.;

void snowOf(inout Soil soil, float tone) {
  vec4 here = texture(lies, world.xy * winter[3].xy + winter[3].zw);
  // A low sun shows each step that the wind has cut, a high one hardly any.
  soil.lean.xy *= clamp(2.4 * sun.z / max(length(sun.xy), .01), 1.1, 2.8);
  soil.lean.xy -= (here.xy * 255. - 127.5) / 127.5 * STEEPEST;
  soil.snow = 1.;
  soil.height += here.z;
  packed = smoothstep(.45, .8, tone) * smoothstep(.25, .7, here.w);
}

/// For `press`: a track is a soft shadow, a little grey, and what is blue in it comes from the side that lies away from the sun. Near by it is finer than from where one plays: there thirty tanks would else draw a net of lines, and the
/// eye would go there and not to the tanks. A low sun does not reach the bed, and its walls stand out by as much as it makes of them.
float loud() { return mix(min(1., 1.6 * winter[0].w), pow(winter[0].w, 1.4), farFrom()); }
vec4 bedOfSnow() {
  float low = clamp(1.25 - 1.1 * sun.z, .25, 1.), much = loud();
  vec3 grey = mix(vec3(.90, .91, .935), vec3(.82, .85, .895), low), deep = mix(vec3(.84, .88, .94), vec3(.67, .76, .91), low);
  return vec4(mix(mix(vec3(1.), grey, .4 + 1.2 * min(much, .5)), deep, max(2. * much - 1., 0.)), much * 1.25 * clamp(2.4 * sun.z / max(length(sun.xy), .01), 1., 1.8));
}
/// Here and there the earth comes through where it is pressed the deepest.
void earthIn(inout Soil soil, float bed) {
  float much = .55 * loud() * soil.snow * smoothstep(.55, 1., bed) * smoothstep(-.02, .3, ragged + .5 * (wideNear.w - .5) + .3 * (fract(soil.height * 7.) - .5));
  soil.colour = mix(soil.colour, vec3(.33, .28, .24), much);
  soil.snow *= 1. - .6 * much;
}

Soil snowOn(Soil theirs, vec3 around, Soil snow) {
  vec3 c = theirs.colour;
  // Seen through half closed eyes too: single white points are no snow, and single dark ones in it lie under it.
  float fine = min(c.r, min(c.g, c.b)), wide = min(around.r, min(around.g, around.b));
  float much = mix(fine, wide, .45) + .5 * max(snow.height - 1., 0.), white = smoothstep(.42, .8, much);
  if (NIGHTLY) {
    // By night snow is as bright as his, and where that is grey, earth lies close below and comes through: in one even blue it was a painted floor.
    white = smoothstep(.5, .92, much);
    snow.colour *= clamp(dot(mix(c, around, .6), vec3(.3, .59, .11)) / max(dot(snow.colour, vec3(.3, .59, .11)), .01), .6, 1.);
  }
  return Soil(mix(c, snow.colour, white), mix(.6 * theirs.lean, snow.lean, white), mix(.3, snow.height, white), white);
}

#ifdef FINE
/// Snow on level ground, in the light that is there
vec3 clearSnow() {
  vec3 light = suns[0].rgb;
  for (int i = 0; i < 3; i++) light += suns[2 * i + 2].rgb * clamp(suns[2 * i + 1].z, 0., 1.);
  return .93 * min(light, 1.);
}
#endif
#ifdef FINE
/// On a slope towards the sun all of the light is more than white. It was cut off colour by colour, and orange light of a morning became green there: this brings its colour back.
vec3 lightOf(vec3 n) {
  vec3 light = suns[0].rgb;
  for (int i = 0; i < 3; i++) light += suns[2 * i + 2].rgb * clamp(dot(suns[2 * i + 1].xyz, n), 0., 1.);
  return light / max(max(light.r, max(light.g, light.b)), 1.) / max(min(light, 1.), .01);
}
#endif
/// The game's pictures of clouds and of what makes a whole map uneven are pink in some places and green in others. On snow they are only light and dark, and the shadow of a cloud is blue as all others are.
vec3 cloudOn(vec3 cloud, float snow) { return mix(cloud, pow(vec3(mix(1., dot(cloud, vec3(.3, .59, .11)), .85)), vec3(1.15, 1., .72)), snow); }
vec3 spotsOn(vec3 spots, float snow) { return mix(spots, vec3(dot(spots, vec3(.3, .59, .11))), snow); }
vec3 snowLit(vec3 c, vec3 lean) {
  vec3 n = normalize(up + lean);
  float turned = max(dot(n, sun.xyz), 0.) / max(dot(up, sun.xyz), .2) - 1.;
  c *= winter[2].w * mix(vec3(1.), NIGHTLY ? vec3(.93, .95, .96) : vec3(.90, .975, 1.06), clamp(-1.3 * turned, 0., 1.)) * mix(vec3(1.), vec3(1.03, 1., .97), clamp(turned, 0., 1.));
#ifndef FINE
  c *= winter[2].rgb;
#else
  // The light of a night is blue enough: with more of it snow is a floor painted blue.
  c *= NIGHTLY ? vec3(1., .97, .96) : lightOf(up);
  vec3 sight = normalize(winter[1].xyz - world), hue = suns[2].rgb;
  c += max(1. - c, 0.) * hue * pow(max(dot(n, normalize(sight + sun.xyz)), 0.), 40.) * (.05 + .22 * packed);
  c = mix(c, winter[2].w * clearSnow(), VEIL * veilAt(0.)); // Powder that the wind carries
  if (winter[0].y > 0.) {
    // Single flakes that lie so that they throw the sun to the eye, for as long as that is so. A mesh is three to six points of the picture wide, whatever the distance.
    float point = max(length(right.xy), length(down.xy)), mesh = 3. * exp2(ceil(log2(point)));
    vec2 at = world.xy / mesh, whole = floor(at);
    uvec2 k = uvec2(ivec2(whole));
    uint chance = (k.x * 0x8da6b343u) ^ (k.y * 0xd8163841u);
    chance = (chance ^ (chance >> 15)) * 0x2c1b3c6du;
    chance ^= chance >> 13;
    vec3 flake = vec3(uvec3(chance, chance >> 8, chance >> 16) & 255u) / 255.;
    float turn = fract(flake.z + dot(sight, vec3(4.1, 3.3, 5.2))), far = length((at - whole - .2 - .6 * flake.xy) * mesh / point);
    c += winter[0].y * ((chance >> 24) < 9u ? 1. : 0.) * smoothstep(.14, 0., abs(turn - .5)) * clamp(1.4 - far, 0., 1.) * hue;
  }
#endif
  // Its brightest places keep their form.
  return mix(c, .86 + .14 * (1. - exp((.86 - c) / .14)), step(.86, c));
}
";

/// For the water of enhance_light.rs: ice at shores on which snow lies, white and thick at the land, clear farther out, in plates with cracks between them, and ending in floes
pub const ICE: &str = "
vec2 random2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
float soft2(vec2 p) {
  vec2 whole = floor(p), part = p - whole;
  part *= part * (3. - 2. * part);
  return mix(mix(random2(whole).x, random2(whole + vec2(1., 0.)).x, part.x), mix(random2(whole + vec2(0., 1.)).x, random2(whole + 1.).x, part.x), part.y);
}
vec4 iceOver(vec4 water, vec3 place, float deep, vec3 glint) {
  float here = smoothstep(.5, .9, texture(cold, place.xy * said[12].xy + said[12].zw).r), reach = here * (2.2 + 3.4 * soft2(place.xy * .035) + 1.2 * soft2(place.xy * .13));
  if (here == 0. || deep > reach) return water;
  // To which plate it belongs, and how far the next one is
  vec2 at = place.xy * .085 + .5 * vec2(soft2(place.xy * .11), soft2(place.yx * .11 + 7.)), whole = floor(at);
  float near = 9., next = 9., whose = 0.;
  for (int k = 0; k < 9; k++) {
    vec2 cell = whole + vec2(k % 3, k / 3) - 1., seed = random2(cell);
    float far = length(at - cell - seed);
    if (far < near) { next = near; near = far; whose = random2(cell + 31.).x; } else if (far < next) next = far;
  }
  float out2 = clamp(deep / reach, 0., 1.), gap = mix(.015, .2, out2 * out2);
  float there = smoothstep(gap, gap + .03, next - near) * step(out2 * out2 * .8, whose + .15);
  float snow = smoothstep(.75, .15, out2 + .5 * (soft2(place.xy * .3) - .5));
  vec3 c = said[11].rgb * mix(vec3(.50, .63, .71) + .07 * whose, vec3(.90, .94, .98), snow) * texture(fourth, (place.xy - said[8].xy) * said[8].zw).rgb + .5 * glint * (1. - snow);
  return mix(water, vec4(c, 1.), there * mix(.55, .96, max(snow, .6 * whose)));
}
";

pub fn pixel() -> String {
    format!("{PIXEL}{}", enhance_holes::READ)
        .replace("STEEPEST", &format!("{STEEPEST:.2}"))
        .replace("VEIL", &format!("{VEIL:.2}"))
        .replace("NIGHTLY", &format!("(lively[{}].z > 0.)", enhance_ground::MOODS - 1))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn what_the_wind_heaps_up_lies_behind_a_house_and_goes_with_no_wall() {
        let high = 20.0;
        for turned in [0.0f32, 0.4, 0.8, 1.6] {
            let house = [Foot { middle: [0.0; 2], ground: 0.0, along: [turned.cos(), turned.sin()], half: [30.0, 22.0], high }];
            let at = |with: f32, across: f32| heap(&house, [with * WIND[0] - across * WIND[1], with * WIND[1] + across * WIND[0]], 0.0, 1.0);
            assert!(at(36.0, 0.0) > 0.3 && at(36.0, 12.0) < at(36.0, 0.0), "{}", at(36.0, 0.0));
            // Nothing before it and beside it, and none of it steep
            assert!((-20..20).all(|k| at(-36.0, 4.0 * k as f32) == 0.0 && at(4.0 * k as f32, 44.0) == 0.0 && at(4.0 * k as f32, -44.0) == 0.0));
            assert!((0..90 * 60).all(|k| {
                let (with, across) = ((k % 90) as f32, (k / 90) as f32 - 30.0);
                (at(with + 1.0, across) - at(with, across)).abs() < 0.12 && (at(with, across + 1.0) - at(with, across)).abs() < 0.12
            }));
        }
    }

    /// Where players begin, at the rim of a map, whole squares were bright blue in the first pictures.
    #[test]
    fn no_ground_is_drawn_before_its_snow_is_there() {
        let size = [339 * 3; 2];
        let mut lies = Lies { texture: 0, size, fine: 3, above: Vec::new(), form: snow_hills(), wanted: Lies::tiles(size) };
        let now = lies.next(&[[5, 0], [6, 0], [5, 1], [6, 1]]);
        assert_eq!(now.len(), TILES_A_PICTURE);
        assert!([[3, 0], [4, 0], [5, 0], [3, 1], [4, 1], [5, 1]].iter().all(|tile| now.contains(tile)), "{now:?}");
        // From high above one sees all of it.
        let all: Vec<[u16; 2]> = (0..22 * 22).map(|at| [at % 22, at / 22]).collect();
        lies.next(&all);
        assert!(lies.wanted.is_empty());
    }

    #[test]
    fn shadows_stay_as_dark_as_they_were() {
        let winter = |much: f32, is_night: bool| Winter { much, is_night, ..Winter::default() };
        let [r, g, b] = winter(1.0, false).shade([0.627; 3]);
        assert!((0.3 * r + 0.59 * g + 0.11 * b - 0.627).abs() < 0.002 && b > 1.2 * r);
        assert_eq!(winter(0.0, false).shade([0.5, 0.6, 0.7]), [0.5, 0.6, 0.7]);
    }

    #[test]
    fn a_night_stays_violet_and_a_morning_orange() {
        let violet = [0.4, 0.4, 0.9];
        let night = Winter { much: 1.0, is_night: true, ..Winter::default() };
        assert_eq!((night.clear(violet), night.air(violet), night.shade([0.66, 0.63, 0.75])), (violet, [1.0; 3], [0.66, 0.63, 0.75]));
        let [r, g, _] = Winter { is_night: false, ..night }.clear(violet);
        assert!(g > 1.2 * r);
        // And so does an orange morning.
        assert_eq!(clear([0.9, 0.71, 0.6]), [0.9, 0.71, 0.6]);
    }
}
