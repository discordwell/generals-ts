//! "Upscaled", pictures from step 2 on: ground that we have drawn ourselves (rust/paint) in the place of the game's tiles, for the kinds of ground that have one. The others stay what they are.
//!
//! What a cell is made of the map says, as before. Ours lies by its place in the world and not by the tile, shifted here and there, so nothing repeats before the eye. It takes the middle colour of the player's own tile, how
//! far that goes from it and to which other colour, so that a map looks as its makers meant and units stand out from it as before. Where two kinds meet, the one that lies higher comes through first.

use paint::field::Field;
use paint::ground::{KINDS, Kind};

use crate::enhance::Enhance;
use crate::enhance_desert;
use crate::enhance_grass;
use crate::enhance_green;
use crate::enhance_shore;
use crate::enhance_snow;
use crate::enhance_tiles;
use crate::enhance_tracks::{Pressed, READ};
use crate::enhance_wind;
use crate::format::Plain;
use crate::gl;
use crate::model::Words;
use crate::pose::Vector;
use crate::store::Table;

/// Of the texture with all tiles, in squares of 4 by 4 points: no tile begins or ends inside of one.
const SQUARE: u32 = 4;
/// So many points of it lie on a cell.
const CELL: u32 = 32;
const ACROSS: u32 = 2048 / SQUARE;
/// Texels for each class
const ROW: u32 = 8;

/// Behind those of ground.rs
const CLASSES: u32 = 7;
const LOOKS: u32 = 8;
const WIDE: u32 = 10;
const TURF: u32 = 15;
/// enhance_snow.rs has 13.
const PRESSED: u32 = 14;

/// Ours has larger grains than a tile of the game, so they are seen from farther away, and have to be fainter. Measured with tools/draw/outline.ts, so that units stand out as before. What grass has says enhance_grass.rs.
fn grain(kind: Kind) -> f32 {
    if kind == Kind::Grass { 1.0 } else { 0.68 }
}

/// How lively the grounds are that the eye stays on. A row for each of three ways, the first one nearly as calm as the game's own: how far a point goes from the middle in brightness and in colour, how bright the whole is, and how steep.
const LIVELY: [(Kind, [[f32; 4]; 3]); 7] = [
    (Kind::Grass, [[0.38, 0.6, 0.97, 0.28], [0.6, 1.0, 1.02, 0.45], [0.95, 1.5, 1.07, 0.7]]),
    (Kind::Gravel, [[0.1, 0.3, 1.0, 0.1], [0.3, 0.55, 1.0, 0.35], [1.0, 1.0, 1.0, 1.0]]),
    (Kind::Earth, [[0.55, 0.25, 1.0, 0.35], [0.75, 0.45, 1.0, 0.5], [1.0, 0.9, 1.0, 0.8]]),
    (Kind::Sand, [[0.6, 0.25, 1.0, 0.6], [0.8, 0.45, 1.0, 0.8], [1.0, 0.9, 1.0, 1.0]]),
    (Kind::Concrete, [[0.5, 0.4, 1.0, 0.5], [0.75, 0.6, 1.0, 0.8], [1.0, 1.0, 1.0, 1.0]]),
    (Kind::Asphalt, [[0.5, 0.4, 1.0, 0.5], [0.75, 0.6, 1.0, 0.8], [1.0, 1.0, 1.0, 1.0]]),
    (Kind::Dunes, [[0.6, 0.25, 1.0, 0.7], [0.8, 0.45, 1.0, 1.0], [1.0, 0.9, 1.0, 1.4]]),
];
/// Which of them players get: 1, 2 or 3
const USUAL: usize = 2;
/// Of the player's own picture so much stays in each way, as a part of what owngrounds.ts says.
const KEPT: [f32; 3] = [1.0, 1.0, 0.35];
/// How strong the wind is over sand and grass.
const WIND: [f32; 3] = [0.0, 1.0, 1.8];
pub const MOODS: usize = LIVELY.len() + 2;

/// The mean of these colours, each with how much of it there is. None where there is nothing.
fn middle(colours: impl Iterator<Item = ([f32; 3], f32)>) -> Option<[f32; 3]> {
    let (sum, all) = colours.fold(([0.0; 3], 0.0), |(sum, all), (colour, much)| (std::array::from_fn(|k| sum[k] + much * colour[k]), all + much));
    (all > 0.0).then(|| sum.map(|k| k / all))
}

/// For the shader: as they are, each of `LIVELY`, and then that of `KEPT` and `WIND`, and whether it is night. `asked` is `Enhance::lively`, 0 for the usual one.
pub fn lively(asked: u32, is_night: bool) -> [[f32; 4]; MOODS] {
    let way = if asked == 0 { USUAL } else { asked as usize } - 1;
    std::array::from_fn(|mood| match mood {
        0 => [1.0; 4],
        mood if mood == MOODS - 1 => [KEPT[way], WIND[way], is_night as u32 as f32, 0.0],
        mood => LIVELY[mood - 1].1[way],
    })
}
pub fn mood(kind: Kind) -> usize {
    LIVELY.iter().position(|own| own.0 == kind).map_or(0, |at| at + 1)
}

/// How far what stands out of a ground is lit: in full where the player's own tile has strong grain, less where that is nearly smooth, as on sand.
fn uneven(fine: f32) -> f32 {
    (0.25 + 5.0 * fine).min(1.0)
}

/// The colour of the earth below a meadow
const BELOW: Vector = [0.52, 0.41, 0.28];

/// What flies up from a ground: its colour; how much dust there is, as a part of what the rules say, or None where enhance_snow.rs says it; and how many lumps, as a part of all
pub struct Dust {
    pub colour: Vector,
    pub much: Option<f32>,
    pub lumps: f32,
    /// How much of it hangs behind who drives there, and goes with the wind (enhance_powder.rs)
    pub hangs: f32,
}

/// What a vehicle does to it: what is left of its colour where it is pressed down, and how deep that goes. Above .6 it is so loose that an edge of it stands beside the track (`press`).
fn pressed(kind: Option<Kind>, is_laid: bool) -> [f32; 4] {
    match kind {
        Some(Kind::Sand) => [0.87, 0.85, 0.83, 0.64],
        Some(Kind::Dunes) => [0.88, 0.86, 0.84, 0.68],
        Some(Kind::Earth) => [0.77, 0.75, 0.73, 0.55],
        Some(Kind::Gravel) => [0.84, 0.82, 0.81, 0.42],
        // Blades lie flat, and some of the earth below is seen.
        Some(Kind::Grass | Kind::Litter) => [0.82, 0.80, 0.73, 0.4],
        // What is blue in it comes from how it leans: enhance_snow.rs
        Some(Kind::Snow) => [0.88, 0.88, 0.89, 0.7],
        Some(Kind::Concrete | Kind::Asphalt) => [0.95, 0.94, 0.93, 0.05],
        None if is_laid => [0.95, 0.94, 0.93, 0.05],
        None => [0.84, 0.82, 0.8, 0.5],
    }
}

/// On fresh green a single track is a dark band that says at once that somebody has driven there. How quiet a crowd of them is there says `Square::wear`.
fn trodden_green(track: [f32; 4], fresh: f32) -> [f32; 4] {
    const DARK: Vector = [0.56, 0.54, 0.51];
    std::array::from_fn(|k| DARK.get(k).map_or(track[k], |dark| track[k] + fresh * (dark - track[k])))
}

/// For enhance_green.rs: how much of what falls from trees stays on it; how far it drinks and turns to mud; how well water stands on it; how much it is a meadow
fn likes(kind: Option<Kind>, laid: u32) -> [f32; 4] {
    match kind {
        Some(Kind::Grass | Kind::Litter) => [1.0, 0.8, 0.6, 1.0],
        Some(Kind::Earth) => [1.0, 1.0, 0.95, 0.0],
        Some(Kind::Gravel) => [0.6, 0.45, 0.6, 0.0],
        Some(Kind::Sand) => [0.3, 0.55, 0.3, 0.0],
        Some(Kind::Dunes) => [0.0, 0.5, 0.0, 0.0],
        Some(Kind::Snow) => [0.0; 4],
        Some(Kind::Concrete | Kind::Asphalt) => [0.15, 0.25, 0.85, 0.0],
        None if laid == LAID => [0.15, 0.2, 0.75, 0.0],
        None if laid == SNOWED => [0.0; 4],
        None => [0.85, 0.6, 0.55, 0.3],
    }
}

/// How much a ground says that snow lies there, and how much that none does
#[derive(Clone, Copy)]
pub struct Evidence {
    pub snow: f32,
    pub none: f32,
}

/// One of the map's tiles, as the page has seen it
#[repr(C)]
#[derive(Clone, Copy, Default)]
struct Class {
    /// Where it lies in the texture with all of them, and how large it is
    place: [u32; 2],
    size: u32,
    /// `Kind` by its number, or more than there are: we have none like it. `LAID` if men have laid it. In the second eight bits how much of the player's own picture stays, of 255, and for `SNOWED` how much of it is snow, in the third ones how many rows of plants or
    /// stones are on it, `PATCHED` or `WHOLE`
    kind: u32,
    middle: [f32; 3],
    /// How far its grain usually goes from the middle, as a part of it
    fine: f32,
    /// To which other colour it goes, usually so far
    tone: [f32; 3],
    /// The same for its worlds
    broad: f32,
}
impl Plain for Class {}
impl Class {
    /// How green the grass on it is, from 0, where it is olive or dry, to 1
    fn fresh(&self) -> f32 {
        let [r, g, _] = self.middle;
        if self.kind() == Some(Kind::Grass) { ((g / r.max(0.01) - 1.04) / 0.12).clamp(0.0, 1.0) } else { 0.0 }
    }
    fn is(&self, other: u32) -> bool {
        self.kind & 255 == other
    }
    fn kind(&self) -> Option<Kind> {
        KINDS.get((self.kind & 255) as usize).copied()
    }
    /// How far it goes by night to the colour of the meadows around it (enhance_grass.rs). Below 0 where it does so only on level ground: a stony place in the grass is made of the same tiles as a cliff.
    fn nightly(&self) -> f32 {
        match self.kind() {
            Some(Kind::Grass) => 0.7,
            Some(Kind::Gravel) => 0.65,
            Some(Kind::Earth | Kind::Litter) => 0.5,
            _ if self.is(THEIRS) && matches!(self.kind >> 16, 0 | WHOLE) => -0.65,
            _ => 0.0,
        }
    }
    /// For enhance_tiles.rs: where its tile lies, how large it is if it may lie in patches, and how many rows go on through them, or -1 for `WHOLE`
    fn place(&self) -> [f32; 4] {
        let ([left, top], rows) = (self.place.map(|k| k as f32), self.kind >> 16);
        [
            left,
            top,
            if self.is(LAID) && rows == 0 { 0.0 } else { self.size as f32 },
            match rows {
                PATCHED => 0.0,
                WHOLE => -1.0,
                rows => rows as f32,
            },
        ]
    }
}

/// src/browser/owngrounds.ts says it of those that are not ours: men have laid it, or there is snow on it.
const LAID: u32 = 0xff;
const SNOWED: u32 = 0xfd;
/// We have none like it: cliffs, rocks, a meadow with more stones than grass
const THEIRS: u32 = 0xfe;
/// Men have laid it without an order that one could see.
const PATCHED: u32 = 255;
/// A cliff
const WHOLE: u32 = 254;

/// A cell of ground.rs. Maps have cells of two kinds beside each other that do not go over into each other: in the game's tiles nobody sees it, in ours it is a cut. So a cell that has one kind gets a second one from its
/// neighbours, unless men have laid one of them, which ends where it ends; and for each corner how many quarters of it, in bits of its last number that are free: from these on, three for each.
const QUARTERS: [u32; 4] = [1, 4, 24, 27];
type Cell = [u32; 4];
/// One and two of `classes` in a cell's last number
const FIRST: u32 = 8;
const SECOND: u32 = 16;
/// How far a corner of a cell lies from the corner below left, by its number
const AWAY: [[u32; 2]; 4] = [[0, 0], [1, 0], [1, 1], [0, 1]];

/// How much of each class there is somewhere. Three for each of four cells at most
type Shares = [(u32, f32); 12];
fn add(shares: &mut Shares, class: u32, much: f32) {
    if much > 0.0
        && let Some(own) = shares.iter_mut().find(|own| own.0 == class || own.1 == 0.0)
    {
        *own = (class, own.1 + much);
    }
}
fn share_of(shares: &Shares, class: u32) -> f32 {
    shares.iter().filter(|own| own.0 == class).map(|own| own.1).sum()
}

/// What the cells have at the corner below left of the cell `column`, `row`: on average those that go over into another kind, for they are as the map's maker wanted them, and only where there are none, all.
fn shares_at(cells: &[Cell], third: &impl Fn(u32, u32) -> Option<[u32; 2]>, [columns, rows]: [u32; 2], [column, row]: [u32; 2]) -> Shares {
    let mut both = [Shares::default(); 2];
    for (corner, [right, up]) in AWAY.into_iter().enumerate() {
        let (Some(x), Some(y)) = (column.checked_sub(right), row.checked_sub(up)) else { continue };
        if x >= columns || y >= rows {
            continue;
        }
        let [_, _, covers, last] = cells[(y * columns + x) as usize];
        let much = |covers: u32| (covers >> (8 * corner) & 255) as f32 / 255.0;
        let third = third(x, y);
        let [upper, top] = [much(covers), third.map_or(0.0, |[_, covers]| much(covers))];
        let to = &mut both[(covers != 0 || third.is_some()) as usize];
        add(to, last >> FIRST & 255, (1.0 - upper) * (1.0 - top));
        add(to, last >> SECOND & 255, upper * (1.0 - top));
        add(to, third.map_or(0, |[class, _]| class), top);
    }
    both[(share_of(&both[1], 0) < both[1].iter().map(|own| own.1).sum()) as usize]
}

/// Gives the cells from `left`, `below` up to `right`, `above`, without these, their second kind. `third` says of a cell with a third picture its class and how much of it there is at each corner.
pub fn join(cells: &mut [Cell], third: impl Fn(u32, u32) -> Option<[u32; 2]>, own: &Own, size: [u32; 2], [left, below, right, above]: [u32; 4]) {
    for row in below..above {
        for column in left..right {
            let at = (row * size[0] + column) as usize;
            let [_, _, covers, last] = cells[at];
            let first = last >> FIRST & 255;
            if covers != 0 || !own.goes_over(first) || third(column, row).is_some() {
                continue;
            }
            let is_as_this = |cell: &Cell| cell[2] == 0 && cell[3] >> FIRST & 255 == first;
            let around = |from: u32, size: u32| from.saturating_sub(1) as usize..(from + 2).min(size) as usize;
            if around(row, size[1]).all(|row| cells[row * size[0] as usize..][around(column, size[0])].iter().all(is_as_this)) {
                continue;
            }
            let corners = AWAY.map(|[right, up]| shares_at(cells, &third, size, [column + right, row + up]));
            let mut all = Shares::default();
            corners.iter().flatten().filter(|share| share.0 != first && own.goes_over(share.0)).for_each(|share| add(&mut all, share.0, share.1));
            let second = all.iter().fold((0, 0.0), |most, own| if own.1 > most.1 { *own } else { most }).0;
            let mut now = last & (1 | 255 << FIRST);
            if second != 0 {
                cells[at][1] = own.tile_at(second, column, row);
                now |= second << SECOND;
                for (shares, bit) in corners.iter().zip(QUARTERS) {
                    let [one, two] = [first, second].map(|class| share_of(shares, class));
                    now |= if two > 0.0 { (4.0 * two / (one + two)).round() as u32 } else { 0 } << bit;
                }
            }
            cells[at][3] = now;
        }
    }
}

#[derive(Default)]
pub struct Own {
    /// For each square of the texture with all tiles: 1 and more is a class
    whose: Vec<u8>,
    classes: Vec<Class>,
    table: Option<Table>,
    /// All kinds that are there, three layers for each, soft hills for what goes over a whole map, and for meadows `enhance_grass::on_card`
    textures: [u32; 3],
    /// Where in them a kind lies
    layers: Vec<Option<u32>>,
    /// The tracks in this picture
    pub pressed: Pressed,
    is_night: bool,
    /// How many cells of the map each class has
    cells: Vec<usize>,
}

impl Own {
    /// A class of each of these kinds
    #[cfg(test)]
    pub fn of(kinds: &[Kind]) -> Own {
        let class = |&kind: &Kind| Class { place: [4, 4], size: 128, kind: kind as u32, middle: [0.8, 0.7, 0.5], ..Class::default() };
        Own { classes: kinds.iter().map(class).collect(), ..Own::default() }
    }

    /// Another map: the pictures stay.
    pub fn next(self) -> Own {
        Own { whose: Vec::new(), classes: Vec::new(), ..self }
    }

    pub fn take(&mut self, from: &mut Words) -> Option<()> {
        let count = from.word()? as usize;
        self.classes = from.rows::<Class>(count.min(255))?.to_vec();
        self.whose = vec![0; (ACROSS * ACROSS * 2) as usize];
        for (number, class) in self.classes.iter().enumerate().filter(|(_, class)| class.size > 0) {
            let [column, row] = class.place.map(|k| k / SQUARE);
            let size = class.size / SQUARE;
            for row in row..row + size {
                let at = (row * ACROSS + column) as usize;
                self.whose.get_mut(at..at + size as usize)?.fill(number as u8 + 1);
            }
        }
        if self.textures[1] == 0 {
            self.textures[1] = wide();
        }
        self.fill_table();
        Some(())
    }

    fn class(&self, number: u32) -> Option<&Class> {
        self.classes.get((number as usize).checked_sub(1)?)
    }

    /// Whether it has no edge of its own where it ends. 0 is no class.
    fn goes_over(&self, number: u32) -> bool {
        self.class(number).is_some_and(|class| !class.is(LAID) && !matches!(class.kind(), Some(Kind::Concrete | Kind::Asphalt)))
    }

    /// Which part of its tile lies on a cell: its place in the texture, as a `Picture` of ground.rs. A tile goes on over several cells, from left to right and from below.
    fn tile_at(&self, number: u32, column: u32, row: u32) -> u32 {
        let Some(Class { place: [left, top], size, .. }) = self.class(number) else { return 0 };
        (left + column * CELL % size) | (top + size - CELL - row * CELL % size) << 16
    }

    /// The middle of all its points, if the page has said it
    pub fn colour(&self, number: u32) -> Option<[f32; 3]> {
        self.class(number).map(|class| class.middle).filter(|&middle| middle != [0.0; 3])
    }

    /// The class of the tile that lies at this point of the texture, 0 if it is none
    pub fn class_at(&self, column: u32, row: u32) -> u32 {
        self.whose.get((row / SQUARE * ACROSS + column / SQUARE) as usize).map_or(0, |&class| class as u32)
    }

    /// A bit for each kind that this map has
    pub fn wanted(&self) -> u32 {
        let kinds = self.classes.iter().filter_map(|class| if class.is(SNOWED) { Some(Kind::Snow) } else { class.kind() });
        // Under grass there is earth, and on both lies what falls from trees.
        kinds.fold(0, |all, kind| {
            all | 1 << kind as u32
                | match kind {
                    Kind::Grass => 1 << Kind::Earth as u32 | 1 << Kind::Litter as u32,
                    Kind::Earth => 1 << Kind::Litter as u32,
                    _ => 0,
                }
        })
    }

    pub fn set_cells(&mut self, cells: &[usize]) {
        self.cells = cells.to_vec();
        if self.is_night {
            self.fill_table();
        }
    }

    pub fn set_night(&mut self, is_night: bool) {
        if std::mem::replace(&mut self.is_night, is_night) != is_night {
            self.fill_table();
        }
    }

    /// Soft fields for a whole map: `wide`
    pub fn wide(&self) -> u32 {
        self.textures[1]
    }

    /// Whether the class has snow on it
    pub fn is_snow(&self, number: u32) -> bool {
        self.class(number).is_some_and(|class| class.is(SNOWED) || class.kind() == Some(Kind::Snow))
    }

    /// What a cell with it says of whether snow lies on what stands there
    pub fn evidence(&self, number: u32) -> Evidence {
        let Some(class) = self.class(number) else { return Evidence { snow: 0.0, none: 0.0 } };
        let snow = match class.kind() {
            Some(Kind::Snow) => 1.0,
            _ if class.is(SNOWED) => (class.kind >> 8 & 255) as f32 / 255.0,
            _ => 0.0,
        };
        // What grows would not be seen below snow. Rock and earth are steep or trodden, and say little. What men have paved they sweep, and a house brings it with it: it says nothing.
        let none = match class.kind() {
            Some(Kind::Grass | Kind::Litter) => 1.0,
            Some(Kind::Concrete | Kind::Asphalt) => 0.0,
            _ if class.is(LAID) => 0.0,
            _ => 0.25,
        };
        Evidence { snow, none: none * (1.0 - snow) }
    }

    /// Sand or bare earth, which the wind carries away and heaps up
    pub fn is_dry(&self, number: u32) -> bool {
        self.is_sand(number) || self.kind_of(number) == Some(Kind::Earth)
    }

    pub fn kind_of(&self, number: u32) -> Option<Kind> {
        self.class(number)?.kind()
    }

    /// `Class::fresh` of this one
    pub fn fresh(&self, number: u32) -> f32 {
        self.class(number).map_or(0.0, Class::fresh)
    }

    /// What is called sand and is bluer than red is the bed of a river or a sea, and a green map may have more of it than of anything else.
    pub fn is_sand(&self, number: u32) -> bool {
        self.class(number).is_some_and(|class| matches!(class.kind(), Some(Kind::Sand | Kind::Dunes)) && class.middle[0] > class.middle[2])
    }

    /// Where the picture of sand lies among the others, and one over its extent
    pub fn sand_picture(&self) -> [f32; 2] {
        [Kind::Sand, Kind::Dunes].into_iter().find_map(|kind| Some([self.layer(kind)? as f32, 1.0 / kind.extent()])).unwrap_or([-1.0, 0.0])
    }

    /// The colour of the sand of this map, if there is any: of each class as much as `count` says
    pub fn sand(&self, count: impl Fn(u32) -> usize) -> Option<[f32; 3]> {
        let all = (1..=self.classes.len() as u32)
            .filter(|&number| self.is_sand(number))
            .filter_map(|number| Some((self.class(number)?.middle, count(number) as f32)));
        let [r, g, b, much] = all.fold([0.0; 4], |sum, ([r, g, b], much)| [sum[0] + much * r, sum[1] + much * g, sum[2] + much * b, sum[3] + much]);
        (much > 0.0).then(|| [r / much, g / much, b / much])
    }

    /// Where the snow lies in the pictures
    pub fn snow_layer(&self) -> Option<u32> {
        self.layer(Kind::Snow).filter(|_| self.wanted() & 1 << Kind::Snow as u32 != 0)
    }

    /// The colour of all snow of this map: one white, whatever lies in it. By night it is that of most of it, for then it is no brighter than in the original.
    fn white(&self) -> [f32; 3] {
        let snow = self.classes.iter().zip(1..).filter(|(class, _)| class.kind() == Some(Kind::Snow));
        let much = |number: usize| if self.is_night { self.cells.get(number).map_or(0.0, |&cells| cells as f32) } else { 1.0 };
        middle(snow.map(|(class, number)| (class.middle, much(number)))).unwrap_or([0.91; 3])
    }

    /// The kinds have come onto the card. `layers` says for each which one of them it is, or -1.
    pub fn set_pictures(&mut self, pictures: u32, layers: &[u32]) {
        self.textures[0] = pictures;
        self.layers = layers.iter().map(|&layer| (layer < 256).then_some(layer)).collect();
        if self.textures[2] == 0 && self.layer(Kind::Grass).is_some() {
            self.textures[2] = enhance_grass::on_card();
        }
        self.fill_table();
    }

    pub fn layer(&self, kind: Kind) -> Option<u32> {
        *self.layers.get(kind as usize)?
    }

    fn fill_table(&mut self) {
        if self.classes.is_empty() {
            return;
        }
        let white = self.white();
        let meadows = self.classes.iter().zip(1..).filter(|(class, _)| class.kind() == Some(Kind::Grass));
        let cells = |number: usize| self.cells.get(number).map_or(0.0, |&cells| cells as f32);
        // On a map with few meadows what lies beside them is none of theirs.
        let green = (6.0 * meadows.clone().map(|(_, number)| cells(number)).sum::<f32>() / self.cells.iter().sum::<usize>().max(1) as f32).min(1.0);
        let meadow = middle(meadows.map(|(class, number)| (class.middle, cells(number)))).filter(|_| self.is_night);
        let rows: Vec<[f32; 4]> = self
            .classes
            .iter()
            .enumerate()
            .flat_map(|(number, class)| {
                let place = class.place();
                let nightly = meadow.map_or([0.0; 4], |meadow| enhance_grass::nightly(meadow, class.nightly() * green));
                let [r, g, b] = match meadow {
                    Some(meadow) if class.kind() == Some(Kind::Grass) => enhance_grass::by_night(class.middle, meadow),
                    _ => enhance_grass::toned(class.middle, nightly),
                };
                let [u, v, w] = class.tone;
                if class.kind() == Some(Kind::Snow) || class.is(SNOWED) {
                    let [a, b, c, d] = match self.layer(Kind::Snow) {
                        Some(layer) => enhance_snow::row(layer, number, white, class.is(SNOWED)),
                        None => [[-1.0, 0.0, number as f32, 0.0], [-1.0; 4], [-1.0; 4], [0.0; 4]],
                    };
                    return [a, b, c, d, pressed(Some(Kind::Snow), false), place, likes(Some(Kind::Snow), class.kind), nightly];
                }
                let Some((kind, layer)) = class.kind().and_then(|kind| Some((kind, self.layer(kind)?))) else {
                    return [
                        [-1.0, 0.0, number as f32, 0.0],
                        [-1.0; 4],
                        [-1.0; 4],
                        [if class.is(LAID) { mood(Kind::Concrete) as f32 } else { 0.0 }, 0.0, 0.0, 0.0],
                        pressed(None, class.is(LAID)),
                        place,
                        likes(None, class.kind),
                        nightly,
                    ];
                };
                // They go only a little way away from the other colour.
                let back = if kind == Kind::Grass { -1.0 - self.layer(Kind::Earth).unwrap_or(layer) as f32 } else { 0.35 };
                [
                    [layer as f32, 1.0 / kind.extent(), number as f32, grain(kind) * class.fine],
                    [r, g, b, class.broad],
                    [u, v, w, back],
                    [mood(kind) as f32, uneven(class.fine), (class.kind >> 8 & 255) as f32 / 255.0, (kind == Kind::Gravel) as u32 as f32],
                    trodden_green(pressed(Some(kind), false), class.fresh()),
                    place,
                    likes(Some(kind), class.kind),
                    nightly,
                ]
            })
            .collect();
        let table = self.table.get_or_insert_with(|| Table::new(ROW, gl::RGBA32F));
        table.grow(self.classes.len() as u32);
        table.put(0, &rows);
    }

    /// None: nobody knows what flies up from this class.
    pub fn dust(&self, number: u32) -> Option<Dust> {
        let class = self.class(number)?;
        let (much, lumps, pale, hangs) = match class.kind()? {
            Kind::Sand | Kind::Dunes => (1.45, 0.8, 0.3, 1.0),
            Kind::Earth => (1.0, 1.0, 0.2, 0.75),
            Kind::Gravel => (0.8, 0.6, 0.3, 0.4),
            Kind::Grass | Kind::Litter => (0.85, 0.6, 0.15, 0.0),
            Kind::Concrete | Kind::Asphalt => (0.6, 0.25, 0.4, 0.0),
            Kind::Snow => return Some(Dust { colour: [0.95; 3], much: None, lumps: 0.9, hangs: 0.0 }),
        };
        // What flies up from a meadow is the earth below it: green on green nobody would see who comes there.
        let [r, g, b] = class.middle;
        let middle = if matches!(class.kind(), Some(Kind::Grass | Kind::Litter)) {
            [0.3 * r + 0.7 * BELOW[0], 0.3 * g + 0.7 * BELOW[1], 0.3 * b + 0.7 * BELOW[2]]
        } else {
            class.middle
        };
        Some(Dust { colour: middle.map(|k| k + (1.0 - k) * pale), much: Some(much), lumps, hangs })
    }

    /// The page has said of which kinds the tiles of this map are.
    pub fn has_kinds(&self) -> bool {
        !self.classes.is_empty()
    }

    pub fn is_on(&self, enhance: Enhance) -> bool {
        enhance.pictures >= 2 && self.has_kinds() && (self.wanted() == 0 || self.layers.iter().any(Option::is_some))
    }

    pub fn bind(&self) {
        let Some(table) = &self.table else { return };
        let [pictures, wide, turf] = self.textures;
        for (unit, target, texture) in [
            (CLASSES, gl::TEXTURE_2D, table.texture),
            (LOOKS, gl::TEXTURE_2D_ARRAY, pictures),
            (WIDE, gl::TEXTURE_2D, wide),
            (TURF, gl::TEXTURE_2D, turf),
            (PRESSED, gl::TEXTURE_2D, self.pressed.texture),
        ] {
            gl::active_texture(gl::TEXTURE0 + unit);
            gl::bind_texture(target, texture);
        }
    }

    pub const UNITS: [(&str, u32); 5] = [("classes", CLASSES), ("looks", LOOKS), ("wide", WIDE), ("turf", TURF), ("pressed", PRESSED)];
}

/// Four fields of soft hills, none like the other
fn wide() -> u32 {
    let size = 256;
    let fields = [201, 202, 203, 204].map(|seed| Field::clouds(size, 4, 5, 0.5, seed).levelled());
    let points: Vec<[u8; 4]> = (0..size * size).map(|at| std::array::from_fn(|k| (127.5 + 127.5 * (0.6 * fields[k].points[at]).tanh()) as u8)).collect();
    gl::fields(size, &points)
}

pub const BETWEEN: &str = "
#ifdef OWN
flat VARYING vec4 firstClass[4];
flat VARYING vec4 secondClass[4];
#endif
";

const VERTEX_HEAD: &str = "
#ifdef OWN
uniform sampler2D classes;
SHORE#endif
/// How much of its second kind a cell has at a corner
float shareAt(uvec4 look, int corner) {
#if defined(OWN) && !defined(THIRDS)
  uint quarters = look.w >> uint[4](QUARTERS)[corner] & 7u; // `join`
  if (quarters != 0u) return float(quarters) * .25;
#endif
  return float((look.z >> (8 * corner)) & 255u) / 255.;
}
";
pub fn vertex_head() -> String {
    VERTEX_HEAD.replace("SHORE", enhance_shore::VERTEX_HEAD).replace("QUARTERS", &QUARTERS.map(|bit| format!("{bit}u")).join(", "))
}
/// `look` is the cell's row.
pub const VERTEX: &str = "
#ifdef OWN
  int one = int(look.w >> 8 & 255u) - 1, two = int(look.w >> 16 & 255u) - 1;
  for (int k = 0; k < 4; k++) {
    firstClass[k] = one < 0 ? vec4(-1.) : texelFetch(classes, ivec2(k, one), 0);
    secondClass[k] = two < 0 ? vec4(-1.) : texelFetch(classes, ivec2(k, two), 0);
  }
#ifdef SMOOTH
  worldAndWet.w = 0.;
  for (int k = 0; k < 4; k++) worldAndWet.w += even[k] * wetAt(cell + ivec2(k == 1 || k == 2, k >= 2));
#else
  worldAndWet.w = wetAt(at);
#endif
#endif
";

/// A class is eight texels: layer, one over its extent, its number, grain; the middle colour and the spots; the other one and how far it goes away from that, for grass what
/// enhance_grass.rs says; its place in `lively`, `uneven`, how much of the player's own picture stays, and whether that is
/// uneven itself and single stones of ours lie on it; `pressed`; where its tile lies, how large it is unless men have laid it, and how many rows of plants are on it; `likes`; `enhance_grass::nightly`.
const PIXEL: &str = "
#ifdef OWN
uniform sampler2D classes;
uniform highp sampler2DArray looks; // of each kind grain and tone, height and worlds, and its slopes
uniform sampler2D wide;
uniform vec4 sun; // towards it, and how much of the light on level ground is its own
uniform vec4 lively[MOODS]; // `LIVELY`
uniform vec4 winter[4]; // the layer of snow, sparks, seconds, how loud tracks are in it; the eye, how loud they are elsewhere; what clear air makes of the light, and how bright snow is; one over the size of `lies` and its border

struct Soil { vec3 colour; vec3 lean; float height; float snow; };
vec3 up, right, down;
vec4 tileRight, tileDown;
vec4 wideFar, wideNear;
float ragged;

void lay(vec3 at, vec2 dx, vec2 dy, out vec4 look, out vec2 slope) {
  float first = 3. * at.z;
  look = vec4(textureGrad(looks, vec3(at.xy, first), dx, dy).xy, textureGrad(looks, vec3(at.xy, first + 1.), dx, dy).xy);
  slope = (textureGrad(looks, vec3(at.xy, first + 2.), dx, dy).xy * 255. - 128.) / 127.;
}
vec2 anywhere(vec2 patch2) {
  uvec2 k = uvec2(ivec2(patch2)) * uvec2(1597334677u, 3812015801u);
  uint n = (k.x ^ k.y) * 1597334677u;
  n ^= n >> 15;
  return vec2(n & 0xffffu, n >> 16) / 65536.;
}
vec2 shift(float k) { return anywhere(vec2(k, 7.)); }
/// 1 where the camera is as near as it gets, 0 from where one plays. `lookAround`
float close;
float closeBy() { return 1. - smoothstep(190., 380., distance(winter[1].xyz, world)); }
/// 0 near by, 1 from where one plays
float farFrom() { return smoothstep(150., 290., distance(winter[1].xyz, world)); }

WIND
GRASS

SNOW
GREEN
DESERT
Soil ours(vec4 kind[4], float layer, Soil theirs, float kept) {
  vec4 look, other; vec2 slope, turn;
  float scale = kind[0].y;
  vec2 at = world.xy * scale, dx = right.xy * scale, dy = down.xy * scale;
  float k = wideNear.x * 9. + wideFar.y * 14., whole = floor(k);
  lay(vec3(at + shift(whole), layer), dx, dy, look, slope);
  lay(vec3(at + shift(whole + 1.), layer), dx, dy, other, turn);
  float part = smoothstep(.3, .7, k - whole + .5 * (other.z - look.z));
  look = mix(look, other, part);
  slope = mix(slope, turn, part);
  vec4 live = lively[int(kind[3].x)];
  Soil soil;
  if (kind[2].w < 0.) soil = grassOf(kind, live, at, dx, dy, look, slope);
  else {
  float value = 2.9 * (live.x * kind[0].w * (look.x * 2. - 1.) + (.4 + .6 * live.y) * kind[1].w * (look.w * 2. - 1. + .5 * (wideFar.y + wideNear.y - 1.)));
  float tone = 2.6 * (look.y * 2. - 1.) + 1.6 * (wideFar.z + wideNear.z - 1.);
  tone = (tone > 0. ? tone : kind[2].w * tone) - .4 * (1. - kind[2].w);
  vec3 colour = (kind[1].rgb + kind[2].rgb * live.y * tone) * max(.15, 1. + value) * live.z;
  soil = Soil(max(colour, 0.), vec3(-slope * live.w * kind[3].y * (dryOf(kind).x > 0. ? rippled() : 1.), 0.), look.z, 0.);
  }
  if (kept > 0.) {
    // Its colours and spots are in the player's picture already. Ours has what that is too coarse for, and on gravel its single stones lie on it.
    float stone = kind[3].w * smoothstep(.74, .8, look.z);
    soil.colour = mix(soil.colour, kind[1].rgb * clamp(1. + 1.5 * (look.x * 2. - 1.) * kind[0].w, .8, 1.12), stone);
    kept *= 1. - .75 * stone;
    vec3 colour = theirs.colour * max(.15, 1. + 1.7 * live.x * kind[0].w * (look.x * 2. - 1.)) * live.z;
    // By night the tufts of its neighbours go on between the flowers of a meadow.
    if (kind[2].w < 0.) kept *= 1. - .5 * lively[MOODS - 1].z;
    soil.colour = mix(soil.colour, colour, kept);
    soil.lean = soil.lean * (1. + stone) + kept * theirs.lean;
  }
  if (dryOf(kind).y > 0.) crack(soil, look.x);
  if (layer == winter[0].x) snowOf(soil, look.y);
  return soil;
}
TILES
/// What stays of the player's own picture takes the tone of a meadow by night, and each of its points is about as bright as it was. Else what has stones or earth in it would be a bright blue patch there, with an edge.
vec3 toned(vec3 colour, vec4 kind[4]) {
  if (lively[MOODS - 1].z == 0. || kind[0].z < 0.) return colour;
  vec4 tone = texelFetch(classes, ivec2(7, int(kind[0].z)), 0);
  return mix(colour, tone.rgb * dot(colour, vec3(.3, .59, .11)), tone.a < 0. ? -tone.a * smoothstep(.85, .97, up.z) : tone.a);
}
// The game's stays where there is none of ours.
Soil soilOf(vec4 kind[4], sampler2D tiles, vec2 tile, vec2 tileRight, vec2 tileDown) {
  float kept = kind[3].z * lively[MOODS - 1].x;
  vec3 around;
  Soil theirs;
  if (kind[0].x < 0. || kept > 0.) theirs = theirsAt(tiles, tile, tileRight, tileDown, kind[0].z < 0. ? vec4(0.) : texelFetch(classes, ivec2(5, int(kind[0].z)), 0), kind[0].x < 0. || kind[3].w == 1., around);
  theirs.colour = toned(theirs.colour, kind);
  if (kind[0].x >= 0.) return ours(kind, kind[0].x, theirs, kept);
  if (kind[0].x > -2.) return theirs;
  return snowOn(theirs, around, ours(kind, -2. - kind[0].x, theirs, 0.));
}

/// A vehicle has driven here (enhance_tracks.rs). What lies high crumbles at the edge of its track, in the bed the grains are pressed flat, and beside it lies loose what was pushed out.
/// Near by a track is as fine as that. From where one plays a battlefield full of them is a net, and the eye would go there and not to the tanks: there they are a soft shade. Least of all they have a light edge beside the dark
/// bed, which draws the eye the most: only snow and sand show one, a soft one. `many`: what is trodden already takes up less.
void press(inout Soil soil, vec4 track, float whose, float many) {
  vec4 how = whose < 0. ? vec4(.84, .82, .8, .5) : texelFetch(classes, ivec2(4, int(whose)), 0);
  float far = farFrom(), loose = max(step(.6, how.a), soil.snow), loud = mix(mix(1., winter[1].w, far), 1., soil.snow) * (1. - .6 * min(many, 1.));
  if (soil.snow > 0.) how = mix(how, bedOfSnow(), soil.snow);
  float height = track.z + .35 * (soil.height - .5) * min(1., 4. * abs(track.z)) * how.a, bed = clamp(-height * 1.3, 0., 1.) * loud, rim = clamp(height * 1.4, 0., 1.) * loud * loose;
  vec2 lean = track.xy * how.a * loud * mix(1., mix(.5, 1., soil.snow), far);
  lean *= dot(lean, sun.xy) > 0. ? mix(mix(.5, 1., loose), mix(.15, .6, loose), far) : 1.;
  soil.lean = soil.lean * (1. - .75 * bed * min(how.a, 1.)) + vec3(lean, 0.);
  // Where its form is no longer seen its colour says more.
  soil.colour *= mix(vec3(1.), how.rgb * mix(vec3(1.), how.rgb, far * (1. - soil.snow)), bed) * (1. + .1 * rim * min(how.a, 1.));
  if (soil.snow > 0.) earthIn(soil, bed);
}

/// How much of the upper one there is, by the cell's own blend: at 0 and 1 as that says, and between them what lies high goes first and the edge is ragged. `way` is 1 or -1, so that it goes on in a cell where the two kinds lie
/// the other way round. Seen from near by such an edge is torn paper: there one goes over into the other along the whole of the blend, as in the original (`softly`).
float edge(float share, float below, float above, float way, float soft) {
  float between = 4. * share * (1. - share);
  vec3 how = mix(vec3(.2, .45, .5), vec3(0., .15, .14), soft);
  return smoothstep(how.x, 1. - how.x, share + between * (how.y * (above - below) + how.z * way * ragged));
}
/// What men have laid ends where it ends. Snow beside something dark is torn paper from afar too: `snow` says how much more of it one of the two has.
float softly(bool isLaid, float snow) { return isLaid ? 0. : max(close, min(2. * snow, 1.)); }
/// Men have laid it.
bool laid(vec4 kind[4]) { return kind[3].x == LAID_ONE || kind[3].x == LAID_TWO; }

SHORE
float relief(vec3 lean) {
  float flatly = max(dot(up, sun.xyz), 0.), leaning = max(dot(normalize(up + lean), sun.xyz), 0.);
  return mix(1., clamp((leaning + .1) / (flatly + .1), .3, 1.8), sun.w);
}

#ifdef LEAN
Soil leanOurs(vec4 kind[4], float layer, vec3 theirs, float kept) {
  vec4 look; vec2 slope;
  lay(vec3(world.xy * kind[0].y, layer), right.xy * kind[0].y, down.xy * kind[0].y, look, slope);
  vec4 live = lively[int(kind[3].x)];
  float grain = live.x * kind[0].w * (look.x * 2. - 1.), far = 2. * wideFar.y - 1.;
  float value = 2.9 * (grain + (.4 + .6 * live.y) * kind[1].w * (look.w * 2. - 1. + .5 * far)), tone = 2.6 * (look.y * 2. - 1.) + 1.6 * (2. * wideFar.z - 1.);
  // A meadow says by a number below 0 which earth is below it, and the others how far they go to the other side.
  tone = kind[2].w < 0. ? tone : (tone > 0. ? tone : kind[2].w * tone) - .4 * (1. - kind[2].w);
  vec3 colour = (kind[1].rgb + kind[2].rgb * live.y * tone) * max(.15, 1. + value) * live.z;
  if (kept > 0.) colour = mix(colour, theirs * max(.15, 1. + 1.7 * grain) * live.z, kept);
  // Without the second look the ripples of sand would lie all over it.
  float ripples = dryOf(kind).x > 0. ? .35 : 1.;
  Soil soil = Soil(max(colour, 0.), vec3(-slope * live.w * kind[3].y * ripples, 0.), look.z, 0.);
  if (layer == winter[0].x) snowOf(soil, look.y);
  return soil;
}
Soil leanSoilOf(vec4 kind[4], sampler2D tiles, vec2 tile, vec2 dx, vec2 dy) {
  float kept = kind[3].z * lively[MOODS - 1].x;
  vec3 theirs = kind[0].x < 0. || kept > 0. ? toned(textureGrad(tiles, tile, dx, dy).rgb, kind) : vec3(0.);
  if (kind[0].x >= 0.) return leanOurs(kind, kind[0].x, theirs, kept);
  Soil all = Soil(theirs, vec3(0.), .5, 0.);
  if (kind[0].x > -2.) return all;
  return snowOn(all, theirs, leanOurs(kind, -2. - kind[0].x, theirs, 0.));
}
#endif

void lookAround() {
  up = normalize(upward);
  right = dFdx(world);
  down = dFdy(world);
  tileRight = dFdx(pictures);
  tileDown = dFdy(pictures);
  wideFar = texture(wide, world.xy * .0011);
  wideNear = texture(wide, world.yx * vec2(.0043, -.0043) + .31);
  ragged = texture(wide, world.xy * .043).w - .5;
  if (desert[0].w > 0.) ragged = streaked(ragged);
  close = closeBy();
}
#endif
";

pub fn pixel() -> String {
    format!("#ifdef OWN\n{READ}#endif\n{PIXEL}")
        .replace("GRASS", &enhance_grass::pixel())
        .replace("GREEN", &enhance_green::pixel())
        .replace("TILES", &enhance_tiles::pixel())
        .replace("SHORE", enhance_shore::PIXEL)
        .replace("WIND\n", &enhance_wind::pixel())
        .replace("DESERT", &enhance_desert::pixel())
        .replace("MOODS", &MOODS.to_string())
        .replace("LAID_ONE", &format!("{}.", mood(Kind::Concrete)))
        .replace("LAID_TWO", &format!("{}.", mood(Kind::Asphalt)))
}

/// The colour of a point, in the place of what ground.rs does without this
pub const PIXEL_COLOUR: &str = "
  lookAround();
  Soil soil = soilOf(firstClass, first, pictures.xy, tileRight.xy, tileDown.xy);
  vec4 over = grownAt(world.xy);
  if (over.g > 0.) strew(soil, firstClass[0].z, over.g);
  if (over.a > .05) churn(soil, firstClass, over.a);
  float wet = worldAndWet.w;
  if (wet > 0.) soak(soil, firstClass[0].z, wet);
  vec4 track = pressedAt(world.xy);
  if (track.a > 0.) press(soil, track, firstClass[0].z, over.a);
  float share = 1.;
  vec4 likes = likesOf(firstClass[0].z);
  vec3 dry = dryOf(firstClass);
#if PICTURES == 2
  if (colour.a > 0.) {
    Soil upper = soilOf(secondClass, second, pictures.zw, tileRight.zw, tileDown.zw);
    if (over.g > 0.) strew(upper, secondClass[0].z, over.g);
    if (over.a > .05) churn(upper, secondClass, over.a);
    if (wet > 0.) soak(upper, secondClass[0].z, wet);
    if (track.a > 0.) press(upper, track, secondClass[0].z, over.a);
    float k = firstClass[0].x < 0. && secondClass[0].x < 0. ? colour.a : edge(colour.a, soil.height, upper.height, firstClass[0].z < secondClass[0].z ? 1. : -1., softly(laid(firstClass) || laid(secondClass), abs(soil.snow - upper.snow)));
    vec4 others = likesOf(secondClass[0].z);
    // One meadow goes over into another without an edge.
    k = mix(k, smoothstep(0., 1., colour.a + 1.6 * colour.a * (1. - colour.a) * ragged), likes.w * others.w);
    soil = Soil(mix(soil.colour, upper.colour, k), mix(soil.lean, upper.lean, k), mix(soil.height, upper.height, k), mix(soil.snow, upper.snow, k));
    likes = mix(likes, others, k);
    dry = mix(dry, dryOf(secondClass), k);
  }
#else
  share = firstClass[0].x < 0. ? colour.a : edge(colour.a, .5, soil.height, 1., softly(laid(firstClass), soil.snow));
#endif
  soil.colour = moonOn(soil.colour, likes.w);
  dry *= 1. - min(1.4 * wet, 1.);
  if (desert[0].w > 0.) windOn(soil, dry, likes.y);
  if (holesWay[2].w > 0.) burn(soil, (dry.x + dry.y) * (1. - soil.snow));
  bloom(soil, likes, over, track.a);
  float pool = green[3].z > 0. ? rainOn(soil, likes, clamp(-track.z, 0., 1.), over.a) : 0.;
#ifdef FINE
  vec4 c = vec4(soil.colour * lightAt(colour.rgb, up, up + soil.lean), share);
#else
  vec4 c = vec4(soil.colour * colour.rgb * relief(soil.lean), share);
#endif
  if (soil.snow > 0.) c.rgb = mix(c.rgb, snowLit(c.rgb, soil.lean), soil.snow);
  if (over.b > 0.) c.rgb = lightUp(c.rgb, soil.colour, over.b);
  shineOn(c.rgb, soil, likes, pool);
";

/// The same for a card that has little time (`Without::Rich`): each kind is read once, where the other reads up to eighteen textures for it. So it has our grain, the spots that are large, the unevenness, tracks, holes, wet shores and snow. It has no
/// second look that hides where ours begins again, no thin places in a meadow, and nothing that grows, blows or rains.
pub const LEAN_COLOUR: &str = "
  up = normalize(upward);
  right = dFdx(world);
  down = dFdy(world);
  tileRight = dFdx(pictures);
  tileDown = dFdy(pictures);
  wideFar = texture(wide, world.xy * .0023);
  close = closeBy();
  Soil soil = leanSoilOf(firstClass, first, pictures.xy, tileRight.xy, tileDown.xy);
  float whose = firstClass[0].z, share = 1.;
#if PICTURES == 2
  if (colour.a > 0.) {
    Soil upper = leanSoilOf(secondClass, second, pictures.zw, tileRight.zw, tileDown.zw);
    float k = firstClass[0].x < 0. && secondClass[0].x < 0. ? colour.a : edge(colour.a, soil.height, upper.height, 1., softly(laid(firstClass) || laid(secondClass), abs(soil.snow - upper.snow)));
    soil = Soil(mix(soil.colour, upper.colour, k), mix(soil.lean, upper.lean, k), mix(soil.height, upper.height, k), mix(soil.snow, upper.snow, k));
    if (k > .5) whose = secondClass[0].z;
  }
#else
  share = firstClass[0].x < 0. ? colour.a : edge(colour.a, .5, soil.height, 1., softly(laid(firstClass), soil.snow));
#endif
  if (worldAndWet.w > 0.) soak(soil, whose, worldAndWet.w);
  vec4 track = pressedAt(world.xy);
  if (track.a > 0.) press(soil, track, whose, 0.);
  if (holesWay[2].w > 0.) burn(soil, 0.);
#ifdef FINE
  vec4 c = vec4(soil.colour * lightAt(colour.rgb, up, up + soil.lean), share);
#else
  vec4 c = vec4(soil.colour * colour.rgb * relief(soil.lean), share);
#endif
  if (soil.snow > 0.) c.rgb = mix(c.rgb, snowLit(c.rgb, soil.lean), soil.snow);
";

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_what_men_have_laid_in_lines_lies_tile_by_tile() {
        let size = |kind| Class { place: [4, 140], size: 128, kind, ..Class::default() }.place();
        assert_eq!(size(THEIRS), [4.0, 140.0, 128.0, 0.0]);
        assert_eq!(size(LAID), [4.0, 140.0, 0.0, 0.0]);
        assert_eq!(size(LAID | PATCHED << 16), [4.0, 140.0, 128.0, 0.0]);
        assert_eq!(size(THEIRS | 5 << 16), [4.0, 140.0, 128.0, 5.0]);
        assert_eq!(size(THEIRS | WHOLE << 16), [4.0, 140.0, 128.0, -1.0]);
    }

    /// How many quarters of its second kind a cell has at each corner, and which one that is
    fn joined(cell: Cell) -> ([u32; 4], u32) {
        (QUARTERS.map(|bit| cell[3] >> bit & 7), cell[3] >> SECOND & 255)
    }

    #[test]
    fn two_kinds_beside_each_other_meet_halfway() {
        // Two rows of five cells, sand and then grass. The last one of the lower row goes over into earth by itself.
        let [sand, grass, earth, paving] = [1, 2, 3, 4];
        let kinds = [Kind::Sand as u32, Kind::Grass as u32, Kind::Earth as u32, LAID];
        let own = Own { classes: kinds.map(|kind| Class { place: [4, 4], size: 128, kind, ..Class::default() }).to_vec(), ..Own::default() };
        let plain = |class: u32| [0, 0, 0, 1 | class << FIRST];
        let row = [plain(sand), plain(sand), plain(grass), plain(grass), plain(grass)];
        let mut cells = [row, row].concat();
        cells[4] = [0, 0, 0xffffff00, grass << FIRST | earth << SECOND];
        let (was, size, all) = (cells.clone(), [5, 2], [0, 0, 5, 2]);
        join(&mut cells, |_, _| None, &own, size, all);
        assert_eq!([cells[0], cells[4]], [was[0], was[4]]);
        assert_eq!(cells[1][3] & 1, 1);
        assert_eq!([joined(cells[1]), joined(cells[2])], [([0, 2, 2, 0], grass), ([2, 0, 0, 2], sand)]);
        // Beside one that goes over by itself a cell is as that one.
        assert_eq!(joined(cells[3]), ([0, 0, 4, 0], earth));
        assert_eq!(cells[1][1], 36 | 100 << 16);
        let again = cells.clone();
        join(&mut cells, |_, _| None, &own, size, all);
        assert_eq!(cells, again);

        let mut laid = [plain(sand), plain(paving)];
        join(&mut laid, |_, _| None, &own, [2, 1], [0, 0, 2, 1]);
        assert_eq!(laid, [plain(sand), plain(paving)]);
    }

    #[test]
    fn a_blue_river_bed_is_no_sand() {
        let class = |middle: [f32; 3]| Class { place: [4, 4], size: 128, kind: Kind::Sand as u32, middle, ..Class::default() };
        let own = Own { classes: vec![class([0.43, 0.6, 0.68]), class([0.81, 0.69, 0.48])], ..Own::default() };
        assert_eq!([own.is_sand(1), own.is_dry(1), own.is_sand(2), own.is_dry(2)], [false, false, true, true]);
        assert!(own.sand(|number| [0, 900, 10][number as usize]).is_some_and(|[r, _, b]| r > b));
    }
}
