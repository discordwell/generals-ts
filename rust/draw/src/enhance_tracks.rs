//! "Upscaled", pictures from step 2 on: the tracks of vehicles, pressed into our own ground and not laid upon it.
//!
//! src/browser/tracks.ts says for each vehicle the stretches that it drives or turns (`Row`). They stay for minutes, and where there are too many the oldest go first, softly. For each picture those in sight are drawn into a
//! picture of their own: how the ground leans there, and how deep it is pressed. The pixel of the ground (enhance_ground.rs) reads it and does with it what its kind of ground does, so colour, grain and light are those of the
//! ground that is there. Where a place of the map lies in that picture follows from its column and row alone (`Pressed::way`), as if the ground were flat: nothing can lie a little beside, and nothing shines through a hill.
//!
//! On roads and bridges, which the ground does not draw, a little dust is laid over them.

use std::collections::{BTreeMap, VecDeque};

use crate::enhance_feet::Feet;
use crate::enhance_flat;
use crate::enhance_light::Sheet;
use crate::format::Plain;
use crate::gl;
use crate::ground::{Ground, Loose, sides, touches};
use crate::model::Words;
use crate::pose::Vector;
use crate::scene::View;
use crate::store::Table;

/// So many there are at once, MOST in tracks.ts.
const ROWS: usize = 1 << 16;
/// So many lie in one row of the table, and have so many texels each.
const ACROSS: usize = 128;
const TEXELS: usize = 3;
/// The map in squares of this side, and so many of them in each, the newest. It is what keeps a picture from costing more, however many drive.
const SQUARE: f32 = 160.0;
const MOST: usize = 700;
/// Beside how much of it is there: of somebody who turned on the spot this is the arc
const ARC: u32 = 1 << 16;
/// Milliseconds: until when a track is as it was, when half of it is left, and when none. The original's have as long at most. Loose ground fills them up with the wind, and their walls slide first (`SLIDES`).
const LASTS: [f32; 3] = [20_000.0, 70_000.0, 200_000.0];
const FILLS: [f32; 3] = [25_000.0, 90_000.0, 270_000.0];
const SLIDES: [f32; 3] = [15_000.0, 60_000.0, 200_000.0];
/// How much is left of what is so old
pub(crate) fn left(age: f32, [fresh, half, gone]: [f32; 3]) -> f32 {
    if age < half { (1.0 - 0.5 * (age - fresh) / (half - fresh)).min(1.0) } else { (0.5 * (gone - age) / (gone - half)).max(0.0) }
}
/// Where many have driven over the same place, in so many of them each way of a square, the older ones are no lines any more: so many newer ones leave one as it is, and behind so many more it is gone. What all of them have
/// left there is one trodden place (`What::Count`), and not a net.
const LANES: usize = 8;
const LINES: [f32; 2] = [2.0, 7.0];
/// How much is left of its edges, in 8 bits, beside how much of it is there
const EDGES: u32 = 24;
/// From so many newer ones in its square on a track loses its edges, with so many more it has the fewest, and that is so much: one or two are fine from near by, and twenty would be the rails of a station. The newest one counts
/// so much of all that are fresh, or it would be a rail among soft ones.
const CROWD: [f32; 3] = [8.0, 28.0, 0.15];
const FRESHLY: f32 = 0.8;
/// That is so for a camera as low as the first, and from the height of the second on, from where one plays, all stay as they are: there they are a soft shade already.
const LOW: [f32; 2] = [180.0, 320.0];
/// On fresh grass a single one is darker than elsewhere (`trodden_green` in enhance_ground.rs), and in a crowd, which begins later there, each has so much less that it is none.
const GREEN: [f32; 3] = [20.0, 75.0, 0.5];
/// How far beside the place where it begins somebody's stretch may still reach
const REACH: f32 = 45.0;
/// Milliseconds for which a place stays as trodden as it is, and until it has recovered. That is longer than one sees each track.
const FRESH: f32 = 150_000.0;
const GONE: f32 = 600_000.0;
/// Pieces into which a stretch is cut for its bend
const CUTS: u32 = 8;
/// A bit of the stencil buffer for whoever lays dust, which is empty before and behind that
const ONCE: u32 = 0x10;

/// A stretch: from where to where a vehicle has gone, or how it has turned.
#[repr(C)]
#[derive(Clone, Copy, Default, Debug, PartialEq)]
pub struct Row {
    from: Vector,
    /// Milliseconds of the game's clock, at its end
    time: u32,
    to: Vector,
    /// So far the vehicle had driven before, for the links to go on
    along: f32,
    /// Which way it looked at the beginning, with all whole turns that it has made, and how far it has turned since
    angle: f32,
    turned: f32,
    /// How far a tread lies to the side (8 to a unit of the map), half its width (32), half its length (8), and from link to link (32)
    tread: [u8; 4],
    /// How much of it is there at the beginning and at the end, how much it slips sideways there, 4 bits each, and then 3 bits for the pattern, 2 for `Lies`, 1 if it turned on the spot, and 1 if it had stood before
    how: [u8; 4],
}
impl Plain for Row {}
const _: () = assert!(size_of::<Row>() == TEXELS * 16);

impl Row {
    fn lies(&self) -> u8 {
        self.how[3] >> 3 & 3
    }
    fn is_smear(&self) -> bool {
        self.how[3] >> 5 & 1 != 0
    }
    fn starts(&self) -> bool {
        self.how[3] >> 6 & 1 != 0
    }

    /// Earth that the treads throw up behind them when they start: where each lump is so many seconds later, how large it is, and its number. It lies on the ground again within a second.
    fn lumps(&self, seconds: f32) -> impl Iterator<Item = (Vector, f32, u32)> {
        let way = [self.to[0] - self.from[0], self.to[1] - self.from[1]];
        let far = way[0].hypot(way[1]).max(0.1);
        let ahead = way.map(|k| k / far);
        let [aside, wide, long, _] = self.tread;
        let (aside, wide, long) = (aside as f32 / 8.0, wide as f32 / 32.0, long as f32 / 8.0);
        let seed = self.time ^ self.from[0].to_bits() ^ self.from[1].to_bits().rotate_left(13);
        let chance =
            move |lump: u32, which: u32| ((seed ^ (lump * 16 + which).wrapping_mul(0x9e37_79b1)).wrapping_mul(0x85eb_ca77) >> 12) as f32 / (1 << 20) as f32;
        let from = self.from;
        (0..LUMPS).filter_map(move |lump| {
            let age = seconds - 0.35 * chance(lump, 0);
            let (up, back, side) = (9.0 + 13.0 * chance(lump, 1), -(5.0 + 14.0 * chance(lump, 2)), 8.0 * (chance(lump, 3) - 0.5));
            let height = (up - 0.5 * FALLS * age) * age;
            if age < 0.0 || height < 0.0 {
                return None;
            }
            let along = -0.8 * long + back * age;
            let across = if lump % 2 == 0 { aside } else { -aside } + wide * (2.0 * chance(lump, 4) - 1.0) + side * age;
            let place = [from[0] + ahead[0] * along - ahead[1] * across, from[1] + ahead[1] * along + ahead[0] * across, from[2] + 0.4 + height];
            Some((place, 0.9 + 1.5 * chance(lump, 5) + 1.2 * age, seed.wrapping_add(lump)))
        })
    }
}
/// So many lumps of earth, and how fast they fall
const LUMPS: u32 = 16;
const FALLS: f32 = 42.0;
/// What lies there, by `Row::lies`: the ground, a road, a road of earth, a bridge
const BRIDGE: u8 = 3;

/// The picture of all tracks in sight, and the rows that lead from a place of the map into it: x, y and by what both are divided, for its column, its row and 1
#[derive(Clone, Copy, Default)]
pub struct Pressed {
    pub texture: u32,
    pub way: [[f32; 4]; 3],
}

struct Programs {
    press: Program,
    dust: Program,
    count: Program,
    array: u32,
    list: u32,
}
struct Program {
    number: u32,
    said: i32,
}
const SAID: usize = 7;

/// What a part of the map has of them, the newest last, and how they look: worked out when something in it changes, and now and then, since they wear off. Most of it stays as it is while the camera goes over it.
#[derive(Default)]
struct Square {
    rows: VecDeque<u32>,
    /// When it was worked out, for whom, and which track was the newest then
    worn: Option<(f32, bool, u32)>,
    /// As in `Tracks`, the newest first
    seen: Vec<[u32; 2]>,
    laid: Vec<[u32; 2]>,
    trodden: Vec<[u32; 2]>,
}
/// So many milliseconds later a track looks a little older, and so many newer ones later it makes more room.
const WEARS: f32 = 500.0;
const ROOM: u32 = ROWS as u32 / 64;

#[derive(Default)]
pub struct Tracks {
    rows: Vec<Row>,
    /// Which one it is of all that there ever were
    numbers: Vec<u32>,
    newest: u32,
    table: Option<Table>,
    /// Rows of the table that the card has not got yet
    changed: Vec<bool>,
    squares: BTreeMap<[i16; 2], Square>,
    programs: Option<Programs>,
    sheet: Option<Sheet>,
    /// Who has started within the last second or so, for the earth that flies
    starts: Vec<Row>,
    /// Of this picture: a row's place and how much of it is still there, those on roads and bridges, and all that have trodden the ground
    seen: Vec<[u32; 2]>,
    laid: Vec<[u32; 2]>,
    trodden: Vec<[u32; 2]>,
    /// Nothing has changed since the picture was drawn with this way, at this time.
    drawn: Option<([[f32; 4]; 3], f32, bool)>,
    /// How often it has been drawn
    times: u32,
    /// Of men in snow
    pub feet: Feet,
}

/// What is drawn with the stretches: how they press the ground, the dust that they leave on a road, and how many have gone over a place
#[derive(Clone, Copy, PartialEq, Eq)]
enum What {
    Press,
    Dust,
    Count,
}

fn square_of(row: &Row) -> [i16; 2] {
    [0, 1].map(|k| (row.from[k] / SQUARE).floor() as i16)
}

impl Square {
    /// How much is left of each. `near`: how low the camera is, from 0 to 1
    fn wear(&mut self, rows: &[Row], numbers: &[u32], newest: u32, now: f32, (is_loud, near): (bool, f32), lies: &impl Fn([f32; 2]) -> (Loose, f32)) {
        self.seen.clear();
        self.laid.clear();
        self.trodden.clear();
        let mut newer = [0u32; LANES * LANES];
        let fresh = FRESHLY * self.rows.iter().filter(|&&at| now - (rows[at as usize].time as f32) < FILLS[1]).count() as f32;
        for (rank, &at) in self.rows.iter().rev().enumerate() {
            let row = &rows[at as usize];
            let age = now - row.time as f32;
            let old = (newest - numbers[at as usize]) as f32 / ROWS as f32;
            // The oldest make room, softly.
            let room = ((MOST - rank) as f32 / 100.0).min((1.0 - old) * 8.0).min(1.0);
            let trod = ((GONE - age) / (GONE - FRESH)).min(room);
            if trod > 0.0 && row.lies() != BRIDGE {
                self.trodden.push([at, (trod * 65535.0) as u32]);
            }
            let [column, line] = [0, 1].map(|k| ((0.5 * (row.from[k] + row.to[k])).rem_euclid(SQUARE) / SQUARE * LANES as f32) as usize % LANES);
            let crossed = &mut newer[line * LANES + column];
            let over = *crossed as f32;
            *crossed += 1;
            let (loose, green) = lies([row.from[0], row.from[1]]);
            let (lasts, slides) = match loose {
                _ if is_loud => ([FRESH, (FRESH + GONE) / 2.0, GONE], None),
                Loose::No => (LASTS, None),
                _ => (FILLS, Some(SLIDES)),
            };
            let line = if is_loud { 1.0 } else { 1.0 - ((over - LINES[0]) / LINES[1]).clamp(0.0, 1.0) };
            let crowd = |[from, more, _]: [f32; 3]| if is_loud { 0.0 } else { ((fresh.max(rank as f32) - from) / more).clamp(0.0, 1.0) };
            let edges = slides.map_or(1.0, |slides| self::left(age, slides).max(0.3)) * line * (1.0 - (1.0 - CROWD[2]) * near * crowd(CROWD));
            let left = self::left(age, lasts).min(room) * line * (1.0 - GREEN[2] * green * crowd(GREEN));
            if left <= 0.0 {
                continue;
            }
            let entry = [at, (left * 65535.0) as u32 | ((edges * 255.0) as u32) << EDGES];
            // Who turns on the spot sweeps the ground with the ends of his treads, and below that their middles go on in an arc, so that what he drove before and behind it has no gap between.
            for entry in [[at, entry[1] | ARC], entry].into_iter().skip(!row.is_smear() as usize) {
                if row.lies() != BRIDGE {
                    self.seen.push(entry);
                }
                if row.lies() != 0 {
                    self.laid.push(entry);
                }
            }
        }
    }
}

impl Tracks {
    /// New stretches, and those that go on: a number and a `Row` for each
    pub fn tell(&mut self, from: &mut Words, count: usize) -> Option<()> {
        for _ in 0..count {
            let number = from.word()?;
            let row = from.rows::<Row>(1)?[0];
            self.take(number, row);
        }
        self.drawn = None;
        Some(())
    }

    fn take(&mut self, number: u32, row: Row) {
        if self.rows.is_empty() {
            self.rows = vec![Row::default(); ROWS];
            self.numbers = vec![u32::MAX; ROWS];
            self.changed = vec![false; ROWS / ACROSS];
        }
        if self.newest.saturating_sub(number) as usize >= ROWS {
            return;
        }
        self.newest = self.newest.max(number);
        let at = number as usize % ROWS;
        if self.numbers[at] != number {
            if row.starts() && self.starts.len() < 64 {
                self.starts.push(row);
            }
            if self.numbers[at] != u32::MAX
                && let Some(square) = self.squares.get_mut(&square_of(&self.rows[at]))
            {
                square.rows.retain(|&other| other as usize != at);
                square.worn = None;
            }
            self.numbers[at] = number;
            let square = self.squares.entry(square_of(&row)).or_default();
            square.rows.push_back(at as u32);
            if square.rows.len() > MOST
                && let Some(oldest) = square.rows.pop_front()
            {
                self.numbers[oldest as usize] = u32::MAX;
            }
        }
        if let Some(square) = self.squares.get_mut(&square_of(&row)) {
            square.worn = None;
        }
        self.rows[at] = row;
        self.changed[at / ACROSS] = true;
    }

    pub fn prepare(&mut self) {
        self.programs.get_or_insert_with(build);
        self.feet.prepare();
    }

    /// Which are in sight, and how much of each is there by now
    fn look(&mut self, camera: &[[f32; 4]; 4], now: f32, (is_loud, near): (bool, f32), lies: impl Fn([f32; 2]) -> (Loose, f32)) {
        self.seen.clear();
        self.laid.clear();
        self.trodden.clear();
        let planes = sides(camera);
        let Tracks { squares, rows, numbers, newest, .. } = self;
        for (place, square) in squares.iter_mut() {
            let low = place.map(|k| k as f32 * SQUARE - REACH);
            let bounds = [[low[0], low[1], -50.0], [low[0] + SQUARE + 2.0 * REACH, low[1] + SQUARE + 2.0 * REACH, 260.0]];
            if !planes.iter().all(|plane| touches(plane, &bounds)) {
                continue;
            }
            if square.worn.is_none_or(|(time, was_loud, last)| (now - time).abs() > WEARS || was_loud != is_loud || *newest - last > ROOM) {
                square.worn = Some((now, is_loud, *newest));
                square.wear(rows, numbers, *newest, now, (is_loud, near), &lies);
            }
            self.seen.extend_from_slice(&square.seen);
            self.laid.extend_from_slice(&square.laid);
            self.trodden.extend_from_slice(&square.trodden);
        }
        // The newest lie on top. Of dust the first one counts.
        self.seen.reverse();
    }

    /// Before anything of a picture is drawn into the world: the tracks in sight, as seen by this camera. Whoever has bound a framebuffer binds it again.
    /// `is_loud`: each stays for ten minutes, however many there are, for whoever compares.
    pub fn press(&mut self, view: &View, way: [[f32; 4]; 3], now: f32, ground: &Ground, is_loud: bool) -> Pressed {
        let has_feet = self.feet.look(view.eye, now);
        if self.rows.is_empty() && !has_feet {
            return Pressed::default();
        }
        if (has_feet && self.feet.has_new) || self.drawn.is_none_or(|(was, time, was_loud)| was != way || (now - time).abs() > WEARS || was_loud != is_loud) {
            self.drawn = Some((way, now, is_loud));
            let high = view.eye[2] - ground.height_at(view.eye[0], view.eye[1]);
            self.look(&view.camera, now, (is_loud, ((LOW[1] - high) / (LOW[1] - LOW[0])).clamp(0.0, 1.0)), |place| (ground.loose(place), ground.fresh(place)));
            self.send();
            self.times += 1;
            if !self.seen.is_empty() || has_feet {
                self.draw_pressed(way, view);
            }
        }
        // Where nothing leads into it nobody looks.
        self.sheet.as_ref().filter(|_| !self.seen.is_empty() || has_feet).map_or_else(Pressed::default, |sheet| Pressed { texture: sheet.texture, way })
    }

    /// The card has the room of their picture again. The tracks stay.
    pub fn give_back(&mut self) {
        self.sheet.take().into_iter().for_each(Sheet::free);
        self.drawn = None;
    }

    /// For enhance_green.rs: another number whenever what is pressed has changed, and 0 where nothing is
    pub fn pressed(&self) -> u32 {
        if self.trodden.is_empty() { 0 } else { self.times }
    }
    /// Adds to the fourth number of what is bound how many have gone over each place. 1 is some ten of them.
    pub fn count_over(&mut self, way: [[f32; 4]; 3]) {
        if !self.trodden.is_empty() {
            self.run(What::Count, &[way[0], way[1], way[2], [0.0; 4], [0.0; 4], [0.0; 4], [0.0; 4]]);
        }
    }

    fn send(&mut self) {
        gl::active_texture(gl::TEXTURE0);
        let table = self.table.get_or_insert_with(|| Table::new((ACROSS * TEXELS) as u32, gl::RGBA32UI));
        if table.grow((ROWS / ACROSS) as u32) {
            self.changed.fill(true);
        }
        let mut at = 0;
        while at < self.changed.len() {
            let count = self.changed[at..].iter().take_while(|&&changed| changed).count();
            if count > 0 {
                table.put(at as u32, &self.rows[at * ACROSS..(at + count) * ACROSS]);
                self.changed[at..at + count].fill(false);
            }
            at += count.max(1);
        }
    }

    fn draw_pressed(&mut self, way: [[f32; 4]; 3], view: &View) {
        let size = [view.viewport[2].max(1), view.viewport[3].max(1)];
        if self.sheet.as_ref().is_none_or(|sheet| sheet.size != size) {
            if let Some(old) = self.sheet.replace(Sheet::new(gl::RGBA8, gl::COLOR_ATTACHMENT0, size)) {
                old.free();
            }
        }
        let Some(sheet) = &self.sheet else { return };
        enhance_flat::begin(sheet);
        gl::blend_func(gl::ONE, gl::ONE_MINUS_SRC_ALPHA);
        let said = [way[0], way[1], way[2], [0.0; 4], [0.0; 4], [0.0; 4], [0.0; 4]];
        self.run(What::Press, &said);
        self.feet.draw(&way);
        enhance_flat::end();
    }

    /// What flies now, for the effects
    pub fn lumps(&mut self, now: f32) -> Vec<(Vector, f32, u32)> {
        self.starts.retain(|row| now - (row.time as f32) < 1500.0);
        self.starts.iter().flat_map(|row| row.lumps((now - row.time as f32) / 1000.0)).collect()
    }

    /// Over the roads and bridges that are drawn
    pub fn lay_dust(&mut self, view: &View, ground: &Ground) {
        if self.laid.is_empty() || self.table.is_none() {
            return;
        }
        let [x, y, width, height] = view.viewport;
        gl::viewport(x, y, width, height);
        gl::enable(gl::DEPTH_TEST);
        gl::depth_func(gl::LEQUAL);
        gl::depth_mask(0);
        gl::enable(gl::BLEND);
        gl::blend_func(gl::DST_COLOR, gl::SRC_COLOR);
        // Each point once, by the newest track there: a road over which a thousand have driven would else become black.
        gl::enable(gl::STENCIL_TEST);
        gl::stencil_mask(ONCE);
        gl::stencil_func(gl::NOTEQUAL, ONCE as i32, ONCE);
        gl::stencil_op_separate(gl::FRONT_AND_BACK, gl::KEEP, gl::KEEP, gl::REPLACE);
        gl::active_texture(gl::TEXTURE0 + 1);
        gl::bind_texture(gl::TEXTURE_2D, ground.corners);
        let head = ground.head;
        let mut said = [[0.0; 4]; SAID];
        said[..4].copy_from_slice(&view.camera);
        said[4] = view.place;
        said[5] = [head.border as f32, head.cell, head.step, 0.0];
        said[6] = ground.towards_sun();
        self.run(What::Dust, &said);
        // The marks go as they have come.
        gl::color_mask(0);
        gl::stencil_func(gl::ALWAYS, 0, ONCE);
        self.run(What::Dust, &said);
        gl::color_mask(gl::COLOUR);
        gl::stencil_op_separate(gl::FRONT_AND_BACK, gl::KEEP, gl::KEEP, gl::KEEP);
        gl::stencil_mask(255);
        gl::disable(gl::STENCIL_TEST);
        gl::depth_mask(1);
        gl::disable(gl::BLEND);
    }

    fn run(&mut self, what: What, said: &[[f32; 4]; SAID]) {
        let Some(table) = &self.table else { return };
        let programs = self.programs.get_or_insert_with(build);
        let (program, list) = match what {
            What::Press => (&programs.press, &self.seen),
            What::Dust => (&programs.dust, &self.laid),
            What::Count => (&programs.count, &self.trodden),
        };
        gl::active_texture(gl::TEXTURE0);
        gl::bind_texture(gl::TEXTURE_2D, table.texture);
        gl::use_program(program.number);
        gl::uniform4fv(program.said, said);
        gl::bind_vertex_array(programs.array);
        gl::bind_buffer(gl::ARRAY_BUFFER, programs.list);
        gl::buffer_size(gl::ARRAY_BUFFER, size_of_val(&list[..]) as u32, gl::STREAM_DRAW);
        gl::buffer_sub_data(gl::ARRAY_BUFFER, 0, list);
        gl::draw_elements_instanced(gl::TRIANGLES, 12 * CUTS, gl::UNSIGNED_SHORT, 0, list.len() as u32);
        gl::bind_vertex_array(0);
    }
}

fn build() -> Programs {
    let program = |what: What| {
        let head = format!(
            "#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D; precision highp usampler2D;\n{}",
            match what {
                What::Press => "",
                What::Dust => "#define DUST\n",
                What::Count => "#define COUNT\n",
            }
        );
        let vertex = VERTEX
            .replace("SAID", &SAID.to_string())
            .replace("CUTS", &CUTS.to_string())
            .replace("ACROSS", &ACROSS.to_string())
            .replace("BRIDGE", &BRIDGE.to_string());
        let number = gl::program(&format!("{head}{vertex}"), &format!("{head}{}", PIXEL.replace("SAID", &SAID.to_string())));
        gl::use_program(number);
        for (name, unit) in [("rows", 0), ("corners", 1)] {
            let place = gl::uniform(number, name);
            if place >= 0 {
                gl::uniform1i(place, unit);
            }
        }
        Program { number, said: gl::uniform(number, "said") }
    };
    let array = gl::create_vertex_array();
    gl::bind_vertex_array(array);
    let corners: Vec<u16> = (0..2u16)
        .flat_map(|side| (0..CUTS as u16).map(move |cut| 2 * (side * (CUTS as u16 + 1) + cut)))
        .flat_map(|first| [0, 1, 2, 2, 1, 3].map(|corner| first + corner))
        .collect();
    gl::buffer(gl::ELEMENT_ARRAY_BUFFER, &corners);
    let list = gl::create_buffer();
    gl::bind_buffer(gl::ARRAY_BUFFER, list);
    gl::enable_vertex_attrib_array(0);
    gl::vertex_attrib_i_pointer(0, 2, gl::UNSIGNED_INT, 8, 0);
    gl::vertex_attrib_divisor(0, 1);
    gl::bind_vertex_array(0);
    Programs { press: program(What::Press), dust: program(What::Dust), count: program(What::Count), array, list }
}

const VERTEX: &str = "
uniform highp usampler2D rows; // Row
uniform vec4 said[SAID]; // the way into the picture; or the camera, the place of the picture, the ground, the sun
uniform sampler2D corners;
layout(location=0) in uvec2 which; // its place, and how much of it is there, with ARC
out vec2 at; // across the tread, and along it, in units of the map
out vec3 there; // how much of it is there, how much it slips, and how much is left of its edges
out vec2 world;
out vec2 ahead;
flat out vec4 tread; // half its width, half its length, from link to link, the pattern
flat out ivec2 how; // whether it turned on the spot, what lies there

float heightAt(vec2 place) {
  vec2 cell = clamp(place / said[5].y + said[5].x, vec2(0.), vec2(textureSize(corners, 0) - 1) - .001), part = fract(cell);
  ivec2 corner = ivec2(cell);
  vec4 heights = vec4(texelFetch(corners, corner, 0).a, texelFetch(corners, corner + ivec2(1, 0), 0).a, texelFetch(corners, corner + ivec2(0, 1), 0).a, texelFetch(corners, corner + ivec2(1), 0).a);
  return 255. * said[5].z * mix(mix(heights.x, heights.y, part.x), mix(heights.z, heights.w, part.x), part.y);
}

void main() {
  ivec2 texel = ivec2(3 * (int(which.x) % ACROSS), int(which.x) / ACROSS);
  uvec4 a = texelFetch(rows, texel, 0), b = texelFetch(rows, texel + ivec2(1, 0), 0), c = texelFetch(rows, texel + ivec2(2, 0), 0);
  vec3 from = uintBitsToFloat(a.xyz), to = uintBitsToFloat(b.xyz);
  float along = uintBitsToFloat(b.w), angle = uintBitsToFloat(c.x), turned = uintBitsToFloat(c.y);
  vec4 size = vec4(c.zzzz >> uvec4(0, 8, 16, 24) & 255u) / vec4(8., 32., 8., 32.);
  vec2 ends = vec2(c.ww >> uvec2(0, 8) & 255u) / 255., slips = vec2(c.ww >> uvec2(16, 20) & 15u) / 15.;
  bool isSmear = (c.w >> 29 & 1u) != 0u && (which.y >> 16 & 1u) == 0u;
  tread = vec4(size.yzw, float(c.w >> 24 & 7u));
  how = ivec2(isSmear, c.w >> 27 & 3u);

  // Two strips, one for each tread, along which a vertex is to the left and then to the right
  int vertex = gl_VertexID % (2 * CUTS + 2);
  float side = gl_VertexID < 2 * CUTS + 2 ? -1. : 1., t = float(vertex >> 1) / float(CUTS), edge = float(vertex & 1) * 2. - 1.;
  vec2 way = to.xy - from.xy, place;
  float far = length(way), slip = mix(slips.x, slips.y, t), much = mix(ends.x, ends.y, t) * float(which.y & 65535u) / 65535.;
  if (isSmear) {
    // As wide as the tread is long. It is there before and behind the turn too, half as wide as it is.
    float beyond = .7 * size.y / size.z;
    angle += turned * t + (2. * t - 1.) * beyond * (turned < 0. ? -1. : 1.);
    place = mix(from.xy, to.xy, t);
    // Who has hardly turned has only gone round a corner, and his treads have swept nothing.
    much *= smoothstep(0., .1, min(t, 1. - t)) * smoothstep(.25, .7, abs(turned));
  } else {
    vec2 begins = vec2(cos(angle), sin(angle)), ends = vec2(cos(angle + turned), sin(angle + turned));
    float s = 1. - t, back = dot(way, begins + ends) < 0. ? -far : far;
    place = from.xy * s * s * (1. + 2. * t) + to.xy * t * t * (3. - 2. * t) + back * s * t * (s * begins - t * ends);
    angle += turned * t;
  }
  ahead = vec2(cos(angle), sin(angle));
  vec2 left = vec2(-ahead.y, ahead.x);
  place += left * side * size.x;
  if (isSmear) {
    at = vec2(edge * 1.25 * size.z, angle);
    place += ahead * at.x;
  } else {
    float reach = size.y * (1.6 + .5 * slip);
#ifdef COUNT
    slip = reach = .8 * size.x + 3. * size.y; // Trodden is also what lies between both treads and beside them.
#endif
    // The inner side of a bend goes less far.
    at = vec2(edge * reach, along + t * far - side * size.x * angle);
    place += left * at.x;
  }
  there = vec3(much, slip, float(which.y >> 24) / 255.);
  world = place;
  // A single track is no two.
  if (size.x == 0. && side > 0.) { gl_Position = vec4(0., 0., 2., 1.); return; }
#ifdef DUST
  float height = how.y == BRIDGE ? mix(from.z, to.z, t) + .3 : heightAt(place) + .5;
  vec4 o = vec4(place, height, 1.), P = vec4(dot(o, said[0]), dot(o, said[1]), dot(o, said[2]), dot(o, said[3])), V = said[4];
  P.xy = vec2(P.x + V.x * P.w, V.w * (P.y - V.y * P.w));
  P.z = 2. * P.z - P.w - V.z * P.w - .0004 * P.w;
  gl_Position = P;
#else
  vec3 o = vec3(place, 1.);
  gl_Position = vec4(dot(o, said[0].xyz), dot(o, said[1].xyz), 0., dot(o, said[2].xyz));
#endif
}
";

/// Heights are in parts of how deep a tread goes: -1 is its bed.
const PIXEL: &str = "
uniform vec4 said[SAID];
in vec2 at;
in vec3 there;
in vec2 world;
in vec2 ahead;
flat in vec4 tread;
flat in ivec2 how;
out vec4 pixel;

float chance(vec2 cell) { return fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 cell = floor(p), part = p - cell;
  part *= part * (3. - 2. * part);
  return mix(mix(chance(cell), chance(cell + vec2(1., 0.)), part.x), mix(chance(cell + vec2(0., 1.)), chance(cell + 1.), part.x), part.y);
}
/// From 0 to 1 and back with each link, flat above and below. `soft`: how much of one a point of the picture is
float links(float l, float much, float soft) {
  float k = abs(fract(l) - .5) * 2.;
  return smoothstep(1. - much - soft, 1. - much + soft, k);
}
/// What a tread leaves in its bed, 1 where it goes deepest, by the numbers of PATTERNS in tracks.ts
float pattern(vec2 p, float soft) {
  float across = abs(p.x), l = p.y / tread.z, other = .5 * step(0., p.x), middle = smoothstep(.16, .06, across), end = smoothstep(1., .9, across);
  if (tread.w == 0.) return max(links(l, .34, soft) * end, .5 * middle); // bars, and the teeth between them
  if (tread.w == 1.) return links(l, .72, soft) * end * (1. - middle); // two pads on each link
  if (tread.w == 2.) return links(l + .55 * across, .42, soft) * end;
  if (tread.w == 5.) return links(l + other, .5, soft); // a bike
  return links(l + .8 * across + other, .5, soft) * (1. - middle); // blocks of a tyre on both sides
}

float fine; // how much of the pattern can be seen from here
float rough;
/// A bed with steep walls, and beside it what was pushed out of it
float heightAt(vec2 p, float wide, float soft, float link) {
  float across = abs(p.x) / wide;
  float bed = 1. - smoothstep(.8 - soft, 1.12 + soft, across), rim = smoothstep(.98, 1.18, across) * (1. - smoothstep(1.18, 1.58 + .5 * there.y, across));
  return -bed * (.72 + .28 * mix(.4, pattern(vec2(p.x / wide, p.y), link), fine)) + rim * (.28 + .35 * there.y) * rough;
}
/// The same where it turned on the spot: across is along the tread here, whose ends go farthest and push the ground before them.
float smearedAt(vec2 p, float soft) {
  float across = p.x / tread.y, end = abs(across);
  float bed = (1. - smoothstep(.95 - soft, 1.08 + soft, end)) * (.25 + .75 * smoothstep(.0, .7, end)), rim = smoothstep(.97, 1.08, end) * (1. - smoothstep(1.1, 1.25, end));
  float streaks = noise(vec2(p.x * 1.9, p.y * 3.)) * .6 + .4 * noise(vec2(p.x * 4.3, p.y * 5.));
  return -bed * (.45 + .5 * streaks) + rim * .4 * rough;
}

void main() {
  bool isSmear = how.x != 0;
#ifdef COUNT
  float aside = at.x / (isSmear ? 1.25 * tread.y : there.y);
  pixel = vec4(0., 0., 0., .09 * there.x * (1. - aside * aside) * (1. - aside * aside));
  return;
#endif
  float wide = tread.x * (1. + .3 * there.y);
  // No edge is drawn with a ruler, and what was pushed out lies in crumbs.
  rough = .25 + 1.1 * noise(world * .6) * (.6 + .8 * noise(world * 2.3));
  vec2 crumbled = at + vec2((noise(world * 1.7 + 3.) - .5) * .22 * tread.x, 0.);
  vec2 left = vec2(-ahead.y, ahead.x), slope;
  float height, much = there.x;
  if (isSmear) {
    float point = fwidth(at.x), soft = min(.3, point / tread.y), e = max(.12, .5 * point);
    height = smearedAt(crumbled, soft);
    // Along the sweep its height hardly changes.
    slope = ahead * (smearedAt(crumbled + vec2(e, 0.), soft) - smearedAt(crumbled - vec2(e, 0.), soft)) / (2. * e);
    // In its middle a tread hardly goes sideways.
    height = mix(-.5 * (1. - smoothstep(.7, 1.15, abs(at.x) / tread.y)), height, there.z);
    much *= smoothstep(0., .4, abs(at.x) / tread.y) * (1. - smoothstep(1.1, 1.25, abs(at.x) / tread.y));
  } else {
    vec2 point = fwidth(at);
    float soft = min(.3, .7 * point.x / wide), link = clamp(point.y / tread.z, .14, .5), e = max(.1, .5 * point.x), f = max(.08, .5 * point.y);
    fine = (1. - smoothstep(.3, .75, point.y / tread.z)) * (1. - .8 * there.y) * (.35 + .8 * noise(world * .21 + 7.)) * much;
    height = heightAt(crumbled, wide, soft, link);
    slope = left * (heightAt(crumbled + vec2(e, 0.), wide, soft, link) - heightAt(crumbled - vec2(e, 0.), wide, soft, link)) / (2. * e)
      + ahead * (heightAt(crumbled + vec2(0., f), wide, soft, link) - heightAt(crumbled - vec2(0., f), wide, soft, link)) / (2. * f);
    height = mix(-.6 * (1. - smoothstep(.7, 1.3, abs(at.x) / wide)), height, there.z);
    much *= 1. - smoothstep(1.2, 1.58 + .5 * there.y, abs(at.x) / wide);
  }
  // From far away all edges of a battlefield would glitter, and hide who stands there.
  slope *= there.z * mix(1., .65, smoothstep(.08, .3, fwidth(world.x) + fwidth(world.y)));
#ifdef DUST
  if (much < .3) discard; // Who comes first has the point.
  // A road hardly gives way: it gets a little darker, and one of earth has an edge too.
  float deep = how.y == 2 ? 1. : .35;
  float light = 1. - deep * dot(slope, said[6].xy) / max(.3, said[6].z) * said[6].w * .28;
  light *= 1. + .15 * min(height, 0.) * (.45 + .8 * noise(world * .3));
  pixel = vec4(mix(vec3(.5), .5 * vec3(clamp(light, .6, 1.3)), much), 0.);
#else
  // Both the lean and the height go from -1 to 1. Multiplied with how much there is of it, so that the newer one covers the older one.
  pixel = vec4(vec3(clamp(-slope * .5, -1., 1.), clamp(height, -1., 1.)) * .5 + .5, 1.) * much;
#endif
}
";

/// For the pixel of the ground: enhance_ground.rs
pub const READ: &str = "
uniform sampler2D pressed; // how the ground leans, how high it is, and how much of both there is
uniform vec4 pressedWay[3];
/// The lean of the ground and its height, 0 where no track is, and in the last number how much of a track there is. Each times that.
vec4 pressedAt(vec2 place) {
  vec3 o = vec3(place, 1.), P = vec3(dot(o, pressedWay[0].xyz), dot(o, pressedWay[1].xyz), dot(o, pressedWay[2].xyz));
  if (P.z <= 0. || max(abs(P.x), abs(P.y)) > P.z) return vec4(0.);
  vec4 k = texture(pressed, P.xy / P.z * .5 + .5);
  return vec4(vec2(2.) * (2. * k.xy - k.a), 2. * k.z - k.a, k.a);
}
";

#[cfg(test)]
mod tests {
    use super::*;

    fn at(x: f32, time: u32) -> Row {
        Row { from: [x, 5.0, 0.0], to: [x + 9.0, 5.0, 0.0], time, ..Row::default() }
    }

    const CAMERA: [[f32; 4]; 4] = [[0.001, 0.0, 0.0, 0.0], [0.0, 0.001, 0.0, 0.0], [0.0, 0.0, 0.0, 0.5], [0.0, 0.0, 0.0, 1.0]];
    fn much(of: &[[u32; 2]]) -> Vec<u32> {
        of.iter().map(|one| one[1] & 65535).collect()
    }

    #[test]
    fn a_track_fades_and_leaves_trodden_ground_for_a_while() {
        let mut tracks = Tracks::default();
        // One that goes on is the same one.
        tracks.take(0, at(10.0, 0));
        tracks.take(0, at(10.0, 1000));
        tracks.look(&CAMERA, 1000.0, (false, 1.0), |_| (Loose::No, 0.0));
        assert_eq!(tracks.seen, [[0, 65535 | 255 << EDGES]]);
        tracks.look(&CAMERA, 1000.0 + LASTS[1], (false, 1.0), |_| (Loose::No, 0.0));
        assert!((32000..33000).contains(&much(&tracks.seen)[0]));
        tracks.look(&CAMERA, 2000.0 + LASTS[2], (false, 1.0), |_| (Loose::No, 0.0));
        assert!(tracks.seen.is_empty() && tracks.trodden.len() == 1);
        tracks.look(&CAMERA, 2000.0 + GONE, (false, 1.0), |_| (Loose::No, 0.0));
        assert!(tracks.trodden.is_empty());
    }

    #[test]
    fn where_many_drive_there_is_one_trodden_place_and_no_net_of_lines() {
        for loose in [Loose::No, Loose::Sand, Loose::Snow] {
            let mut tracks = Tracks::default();
            (0..20).for_each(|number| tracks.take(number, at(10.0, 1000)));
            tracks.take(20, at(50.0, 1000));
            tracks.look(&CAMERA, 1000.0, (false, 1.0), |_| (loose, 0.0));
            let [here, beside]: [Vec<_>; 2] = [0..20, 20..21].map(|range| tracks.seen.iter().copied().filter(|seen| range.contains(&seen[0])).collect());
            assert!(here.len() < 10 && much(&here).is_sorted() && much(&here)[here.len() - 1] == 65535);
            assert_eq!((much(&beside), tracks.trodden.len()), (vec![65535], 21));
        }
    }

    #[test]
    fn the_oldest_make_room() {
        let mut tracks = Tracks::default();
        (0..2000).for_each(|number| tracks.take(number, at(10.0, 1000)));
        tracks.take(2000, at(-900.0, 1000));
        tracks.look(&CAMERA, 1000.0, (false, 1.0), |_| (Loose::No, 0.0));
        let left = much(&tracks.trodden.iter().copied().filter(|one| one[0] != 2000).collect::<Vec<_>>());
        assert!(left.len() == MOST && left[MOST - 1] < 1000 && left[MOST / 2] == 65535);
        // And when all places are taken: the one that stands alone is the last of its time.
        (2001..ROWS as u32 + 1990).for_each(|number| tracks.take(number, at(10.0, 1000)));
        tracks.look(&CAMERA, 1000.0, (false, 1.0), |_| (Loose::No, 0.0));
        assert!(tracks.seen.iter().any(|seen| seen[0] == 2000 && seen[1] & 65535 < 1000));
        (0..20).for_each(|number| tracks.take(ROWS as u32 + 1990 + number, at(10.0, 1000)));
        tracks.look(&CAMERA, 1000.0, (false, 1.0), |_| (Loose::No, 0.0));
        assert!(tracks.trodden.len() == MOST && tracks.squares.values().map(|square| square.rows.len()).sum::<usize>() == MOST);
    }
}
