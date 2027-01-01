//! The ground of large battles, on which `trace.rs` searches. docs/large-battles.md has the whole, and src/engine/largeground.ts is the same in TypeScript: both come to the same numbers.
//!
//! Everything here is a function of the cells of the path finder alone. It is made anew where they have changed, by `LargeMap::renew`, at moments of the frame that are the same everywhere; in between everybody reads it. What a tile knows of
//! its gates is worked out when somebody asks for the first time, on whatever thread: it comes to the same.

use crate::gates::{Memory, Rect};
use crate::tile::{Fields, Known, TileFields};
use enums::*;
use fields::fields;
use math::basetype::IRegion2D;
use paths::{CELL_CLEAR, CELL_CLIFF, CELL_OBSTACLE, Cell, Cells, Changed, Pathfinder, Seen, Touched, Viewer, validLocomotorSurfacesForCellType};
use std::collections::{BTreeMap, BTreeSet, VecDeque};
use std::sync::atomic::{AtomicU32, Ordering::Relaxed};
use std::sync::{Arc, OnceLock};
use threads::Threads;

pub const TILE: i32 = 16;
pub const SHIFT: i32 = 4;
pub const TILE_CELLS: usize = (TILE * TILE) as usize;
/// Where two tiles touch, an open stretch of the border has a gate for each so many cells.
const GATE_CELLS: i32 = 8;

pub const STEP_STRAIGHT: i32 = 10;
pub const STEP_DIAGONAL: i32 = 14;
/// Beside a wall a wide unit would scrape along it. It goes there only if the way around is longer than this.
const EXTRA_TIGHT: i32 = 20;
/// The same beside a building. There is always one beside whoever builds, unloads or comes out, and he should not go around his own base.
const EXTRA_AT_BUILDING: i32 = 6;
const EXTRA_PINCHED: i32 = 10;
const EXTRA_CLIFF: i32 = 20;
/// From here on a cell belongs to a building of which nothing stands yet. New ways go around it, but who is on his way already goes on, as in the original.
pub const SITE: u8 = 121;
/// For a crowd each cell of a place that is less than NARROW cells wide is dear, the most where it is one cell wide.
const NARROW: i32 = 14;
const EXTRA_NARROW: i32 = 90;

/// The eight steps: x, y
pub const STEP_X: [i32; 8] = [1, -1, 0, 0, 1, 1, -1, -1];
pub const STEP_Y: [i32; 8] = [0, 0, 1, -1, 1, -1, 1, -1];

/// What is known of the cells of a tile: none is closed and none costs more; none is closed
const PLAIN: u8 = 1;
const OPEN: u8 = 2;

const GROUND: u32 = LocomotorSurfaceType::LOCOMOTORSURFACE_GROUND.0 as u32;
const AIR: u32 = LocomotorSurfaceType::LOCOMOTORSURFACE_AIR.0 as u32;

/// The cells of one layer: the ground or a bridge. They have the numbers of the path finder's cells, column by column, and its tiles are numbered behind those of the sheets before it.
#[derive(Clone, PartialEq)]
pub struct Sheet {
    pub layer: PathfindLayerEnum,
    pub x: i32,
    pub y: i32,
    pub width: i32,
    pub height: i32,
    pub firstCell: u32,
    firstTile: u32,
    tilesX: i32,
    tilesY: i32,
}
impl Sheet {
    /// The place of a cell in its sheet
    #[inline(always)]
    pub fn xy(&self, cell: u32) -> (i32, i32) {
        let at = (cell - self.firstCell) as i32;
        (at / self.height, at % self.height)
    }
    #[inline(always)]
    pub fn cell(&self, x: i32, y: i32) -> u32 {
        self.firstCell + (x * self.height + y) as u32
    }
    /// Is this place of the map one of its?
    pub fn has(&self, mapX: i32, mapY: i32) -> bool {
        mapX >= self.x && mapY >= self.y && mapX < self.x + self.width && mapY < self.y + self.height
    }
    /// The tile of a cell, and its place in there: x << 4 | y
    #[inline(always)]
    pub fn tile(&self, x: i32, y: i32) -> (u32, u8) {
        (self.firstTile + ((x >> SHIFT) * self.tilesY + (y >> SHIFT)) as u32, ((x & 15) << 4 | y & 15) as u8)
    }
}
/// Where the first cell of a tile lies in its sheet
#[derive(Clone, Copy, PartialEq)]
struct Tile {
    x: i32,
    y: i32,
    sheet: u8,
}

/// How the sheets and their tiles lie: the same as long as the map does.
#[derive(Default)]
pub struct Shape {
    pub sheets: Vec<Sheet>,
    tiles: Vec<Tile>,
    /// Tiles of a bridge, and those of the map below it
    atBridge: Vec<bool>,
    /// Of each gate that has its number from its border the two tiles
    gateTiles: Arc<Vec<[u32; 2]>>,
    lies: Vec<Lie>,
}
/// A layer of the path finder: its first cell, where it lies on the map and how large it is
type Lie = (PathfindLayerEnum, u32, (i32, i32), (i32, i32));
fn liesOf(pf: &Pathfinder) -> Vec<Lie> {
    let extent = pf.m_cells.m_extent;
    let map = (PathfindLayerEnum::LAYER_GROUND, 0, (extent.lo.x, extent.lo.y), (extent.hi.x - extent.lo.x + 1, extent.hi.y - extent.lo.y + 1));
    let layers = &pf.m_layers[PathfindLayerEnum::LAYER_GROUND.0 as usize + 1..];
    let bridges = layers.iter().filter(|layer| layer.m_layer != PathfindLayerEnum::LAYER_WALL && !layer.isUnused() && layer.m_width * layer.m_height > 0);
    std::iter::once(map)
        .chain(bridges.map(|layer| (layer.m_layer, layer.m_first, (layer.m_xOrigin, layer.m_yOrigin), (layer.m_width, layer.m_height))))
        .collect()
}
impl Shape {
    fn of(lies: Vec<Lie>) -> Shape {
        let mut shape = Shape::default();
        lies.iter().for_each(|(layer, first, at, size)| shape.add(*layer, *first, *at, *size));
        let map = &shape.sheets[0];
        let isBelow = |tile: &Tile, bridge: &Sheet| {
            let (x, y) = (tile.x + map.x, tile.y + map.y);
            x < bridge.x + bridge.width && x + TILE > bridge.x && y < bridge.y + bridge.height && y + TILE > bridge.y
        };
        shape.atBridge = shape.tiles.iter().map(|tile| tile.sheet != 0 || shape.sheets[1..].iter().any(|bridge| isBelow(tile, bridge))).collect();
        let gates = |tile| shape.nextTiles(tile).map(|next| [[tile, next.unwrap_or(tile)]; GATES]);
        shape.gateTiles = Arc::new((0..shape.tiles.len() as u32).flat_map(gates).flatten().collect());
        shape.lies = lies;
        shape
    }
    fn add(&mut self, layer: PathfindLayerEnum, firstCell: u32, (x, y): (i32, i32), (width, height): (i32, i32)) {
        let (tilesX, tilesY) = ((width + TILE - 1) >> SHIFT, (height + TILE - 1) >> SHIFT);
        let (sheet, firstTile) = (self.sheets.len() as u8, self.tiles.len() as u32);
        self.sheets.push(Sheet { layer, x, y, width, height, firstCell, firstTile, tilesX, tilesY });
        for i in 0..tilesX {
            self.tiles.extend((0..tilesY).map(|j| Tile { x: i << SHIFT, y: j << SHIFT, sheet }))
        }
    }
    pub fn tileCount(&self) -> usize {
        self.tiles.len()
    }
    #[inline(always)]
    pub fn sheetOf(&self, cell: u32) -> &Sheet {
        // Nearly always the ground
        if self.sheets.get(1).is_none_or(|bridge| cell < bridge.firstCell) {
            return &self.sheets[0];
        }
        self.sheets.iter().rfind(|sheet| cell >= sheet.firstCell).unwrap_or(&self.sheets[0])
    }
    pub fn sheetOfLayer(&self, layer: PathfindLayerEnum) -> &Sheet {
        self.sheets.iter().find(|sheet| sheet.layer == layer).unwrap_or(&self.sheets[0])
    }
    #[inline(always)]
    fn sheetOfTile(&self, tile: u32) -> &Sheet {
        &self.sheets[self.tiles[tile as usize].sheet as usize]
    }
    /// How the cells of a tile lie: the number of its first one, how far it is from one x to the next, and how many it has along x and y
    fn cellsOf(&self, tile: u32) -> (u32, i32, i32, i32) {
        let (at, sheet) = (self.tiles[tile as usize], self.sheetOfTile(tile));
        (sheet.cell(at.x, at.y), sheet.height, TILE.min(sheet.width - at.x), TILE.min(sheet.height - at.y))
    }
    #[inline(always)]
    pub fn tileOf(&self, cell: u32) -> (u32, u8) {
        let sheet = self.sheetOf(cell);
        let (x, y) = sheet.xy(cell);
        sheet.tile(x, y)
    }
    /// The number of a cell of a tile among all cells
    #[inline(always)]
    pub fn cellOf(&self, tile: u32, place: u8) -> u32 {
        let (at, sheet) = (self.tiles[tile as usize], self.sheetOfTile(tile));
        sheet.cell(at.x + (place >> 4) as i32, at.y + (place & 15) as i32)
    }
    #[inline(always)]
    pub fn heightAt(&self, tile: u32) -> i32 {
        self.sheetOfTile(tile).height
    }
    /// The place of a cell on the map, in halves of a cell
    fn atPlace(&self, tile: u32, place: u8) -> [u16; 2] {
        let (at, sheet) = (self.tiles[tile as usize], self.sheetOfTile(tile));
        [(2 * (at.x + sheet.x + (place >> 4) as i32)) as u16, (2 * (at.y + sheet.y + (place & 15) as i32)) as u16]
    }
    /// Of a gate of a border: between the last cell of the tile and the first one of the next
    fn atBorder(&self, border: u32, gate: u8) -> [u16; 2] {
        let along = gate & 15;
        let [x, y] = self.atPlace(border >> 1, if border & 1 == 0 { 15 << 4 | along } else { along << 4 | 15 });
        if border & 1 == 0 { [x + 1, y] } else { [x, y + 1] }
    }
    pub fn rectOf(&self, tile: u32) -> Rect {
        let place = |place| self.atPlace(tile, place).map(i32::from);
        Rect(place(0), place(u8::MAX))
    }
    /// A tile and those that touch it
    fn around(&self, tile: u32, mut each: impl FnMut(u32)) {
        let (at, sheet) = (self.tiles[tile as usize], self.sheetOfTile(tile));
        let (x, y) = (at.x >> SHIFT, at.y >> SHIFT);
        for i in (x - 1).max(0)..=(x + 1).min(sheet.tilesX - 1) {
            for j in (y - 1).max(0)..=(y + 1).min(sheet.tilesY - 1) {
                each(sheet.firstTile + (i * sheet.tilesY + j) as u32)
            }
        }
    }
    /// The one before it along x and the one before it along y, if there are
    fn tilesBefore(&self, tile: u32) -> [Option<u32>; 2] {
        let (at, sheet) = (self.tiles[tile as usize], self.sheetOfTile(tile));
        [(at.x > 0).then(|| tile - sheet.tilesY as u32), (at.y > 0).then(|| tile - 1)]
    }
    /// The next one along x and the next one along y, if there are
    fn nextTiles(&self, tile: u32) -> [Option<u32>; 2] {
        let (at, sheet) = (self.tiles[tile as usize], self.sheetOfTile(tile));
        [((at.x >> SHIFT) + 1 < sheet.tilesX).then_some(tile + sheet.tilesY as u32), ((at.y >> SHIFT) + 1 < sheet.tilesY).then_some(tile + 1)]
    }
}

fields! {
    /// What moves over it
    #[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
    pub struct Kind, state {
        /// Of all its locomotors
        surfaces: u32, state;
        /// It runs over fences.
        isCrusher: bool, state;
        /// So many cells to each side of its own one it is wide.
        radius: i32, state;
        /// It has to stay inside the part of the map that the player sees.
        isInside: bool, state;
    }
}

/// Of a border between two tiles: for each gate where it lies on it, and << 4 how many cells of it are the gate's
#[derive(Clone, Copy, Default, PartialEq)]
struct Border {
    gates: [u8; 8],
    count: u8,
}
impl Border {
    fn all(&self) -> &[u8] {
        &self.gates[..self.count as usize]
    }
}
/// The gates of a border in the open, as `findGates` puts them, and of a tile with four such borders
const OPEN_BORDER: Border = Border { gates: [8 << 4 | 3, 8 << 4 | 11, 0, 0, 0, 0, 0, 0], count: 2 };
pub const OPEN_GATES: [u8; 8] = [3, 11, 15 << 4 | 3, 15 << 4 | 11, 3 << 4, 11 << 4, 3 << 4 | 15, 11 << 4 | 15];

/// A cell of the ground and one of a bridge at the same place, where one changes from one to the other
#[derive(Clone, Copy, PartialEq)]
struct Link {
    tile: u32,
    place: u8,
    otherTile: u32,
    otherPlace: u8,
}

/// What a tile is for one kind of mover, and what is numbered by it. Two grounds that are the same here have it together.
#[derive(Clone)]
pub struct Plot {
    /// For each cell of the tile, x << 4 | y, 0 if it is closed, otherwise 1 and what a step onto it costs more
    pub cells: [u8; TILE_CELLS],
    kinds: u8,
    /// To the tile with the next x, and to the one with the next y
    borders: [Border; 2],
    // Of the gates of these two borders, GATES for each
    /// The slots that a gate has in its two tiles
    slots: [[u8; 2]; PLOT_GATES],
    /// Where it lies on the map, in halves of a cell: between its two sides
    at: [[u16; 2]; PLOT_GATES],
    /// The gates of the tile in the order of their slots. The few with more than ROW have theirs in `longRows`.
    row: [u32; ROW],
    rowLength: u8,
    fields: Fields,
}
impl Plot {
    fn isSame(&self, other: &Plot) -> bool {
        let count = self.rowLength as usize;
        self.cells == other.cells
            && self.borders == other.borders
            && count == other.rowLength as usize
            && (count > ROW || self.row[..count] == other.row[..count])
            && (self.slots, self.at, self.kinds) == (other.slots, other.at, other.kinds)
            && self.fields.isSame(&other.fields)
    }
}
/// A gate of a bridge, or one that a ragged border has more than others
#[derive(Clone)]
struct TailGate {
    tiles: [u32; 2],
    slots: [u8; 2],
    width: u8,
    at: [u16; 2],
}

/// The ground for one kind of mover
pub struct Ground {
    pub kind: Kind,
    plots: Vec<Arc<Plot>>,
    /// What is made anew after each change gets another number.
    pub version: u32,
    /// The tiles whose cells have changed when it was made anew last
    changed: Vec<u32>,
    links: Vec<Link>,
    hasNewLinks: bool,
    /// Were they others when it was made anew last?
    haveLinksChanged: bool,

    // All gates. A gate has two sides, 0 and 1: a place each in two tiles. Its number is a function of the cells alone: that of its border * GATES and which one of the border's it is, so what changes in one tile leaves the numbers of all
    // others as they are. Behind them stand those of bridges, and then what the few ragged borders have more, one after the other.
    pub gateCount: usize,
    /// The two tiles of each gate that has its number from its border: the same in all grounds
    gateTiles: Arc<Vec<[u32; 2]>>,
    tail: Vec<TailGate>,
    /// Borders with more than GATES gates, in their order
    ragged: Vec<u32>,
    longRows: BTreeMap<u32, Vec<u32>>,
    /// Gates between which a way exists have the same number. It is worked out when somebody asks, and kept where a change of the map leaves them together: see `reconnect`. A crowd's ground is open
    /// where the one for one alone is and has the same gates, if at other places: so both have this together.
    parts: Arc<OnceLock<Vec<u32>>>,
    /// Numbers for parts that come later: no gate has them.
    nextPart: u32,
    pub memory: Memory,
    /// Those that got new fields when it was made anew last
    newTiles: Vec<u32>,
}
const GATES: usize = 3;
const PLOT_GATES: usize = 2 * GATES;
const ROW: usize = 12;

/// For the cells of a tile and those around it: 0 if one can go there, otherwise what a step right beside it costs more
type Beside = [u8; ((TILE + 2 * MOST_RADIUS) * (TILE + 2 * MOST_RADIUS)) as usize];
/// MAX_RADIUS of `paths::Room`
const MOST_RADIUS: i32 = 2;

/// What `renew` reads: the cells, and what stands on them
pub struct Source<'a> {
    pub cells: &'a Cells,
    /// The same as the player takes them to be whose ground it is
    seen: Seen<'a>,
    pub inside: IRegion2D,
    /// Buildings of which nothing stands yet
    sites: &'a [ObjectID],
    /// Of each tile: has it and have those around it nothing but clear cells?
    clear: &'a [u8],
    known: &'a Known,
}

impl Source<'_> {
    fn isOwnAround(&self, shape: &Shape, tile: u32) -> bool {
        let mut isOwn = false;
        shape.around(tile, |tile| isOwn |= self.seen.isOwn(tile));
        isOwn
    }
}

impl Ground {
    fn new(kind: Kind, tiles: usize, gateTiles: Arc<Vec<[u32; 2]>>) -> Ground {
        let nothing = Arc::new(Plot {
            cells: [0; _],
            kinds: 0,
            borders: Default::default(),
            slots: Default::default(),
            at: Default::default(),
            row: [0; _],
            rowLength: 0,
            fields: Fields::Unknown,
        });
        Ground {
            kind,
            plots: vec![nothing; tiles],
            version: 0,
            changed: Vec::new(),
            links: Vec::new(),
            hasNewLinks: false,
            haveLinksChanged: false,
            gateCount: gateTiles.len(),
            gateTiles,
            tail: Vec::new(),
            ragged: Vec::new(),
            longRows: BTreeMap::new(),
            parts: Arc::default(),
            nextPart: 0,
            memory: Memory::default(),
            newTiles: Vec::new(),
        }
    }
    /// The same, to be made anew where somebody takes it to be otherwise
    fn copy(&self) -> Ground {
        Ground {
            kind: self.kind,
            plots: self.plots.clone(),
            version: self.version,
            changed: Vec::new(),
            links: self.links.clone(),
            hasNewLinks: false,
            haveLinksChanged: false,
            gateCount: self.gateCount,
            gateTiles: self.gateTiles.clone(),
            tail: self.tail.clone(),
            ragged: self.ragged.clone(),
            longRows: self.longRows.clone(),
            parts: self.parts.clone(),
            nextPart: self.nextPart,
            memory: Memory::default(),
            newTiles: Vec::new(),
        }
    }
    /// What is as it is in the other ground it has together with that one.
    fn share(&mut self, other: &Ground) {
        for tile in &self.newTiles {
            let (mine, his) = (&mut self.plots[*tile as usize], &other.plots[*tile as usize]);
            if !Arc::ptr_eq(mine, his) && mine.isSame(his) {
                *mine = his.clone()
            }
        }
    }
    #[inline(always)]
    pub fn plot(&self, tile: u32) -> &Plot {
        &self.plots[tile as usize]
    }
    /// 0 if a cell is closed, otherwise 1 and what a step onto it costs more: by its place in its sheet
    #[inline(always)]
    pub fn costAt(&self, sheet: &Sheet, x: i32, y: i32) -> u8 {
        let (tile, place) = sheet.tile(x, y);
        self.plot(tile).cells[place as usize]
    }
    /// By its number
    #[inline(always)]
    pub fn costOf(&self, shape: &Shape, cell: u32) -> u8 {
        let (tile, place) = shape.tileOf(cell);
        self.plot(tile).cells[place as usize]
    }
    /// Is every step between these two cells as cheap as can be, as far as one sees it from the few tiles in which they lie? False too where there are more of them.
    #[inline]
    pub fn isPlainBetween(&self, sheet: &Sheet, a: (i32, i32), b: (i32, i32)) -> bool {
        let (loX, hiX) = (a.0.min(b.0) >> SHIFT, a.0.max(b.0) >> SHIFT);
        let (loY, hiY) = (a.1.min(b.1) >> SHIFT, a.1.max(b.1) >> SHIFT);
        let isPlain = |x: i32, y: i32| self.plots[(sheet.firstTile + (x * sheet.tilesY + y) as u32) as usize].kinds & PLAIN != 0;
        hiX - loX <= 1 && hiY - loY <= 1 && (loX..=hiX).all(|x| (loY..=hiY).all(|y| isPlain(x, y)))
    }
    /// The cells of a rectangle, column by column, `height` from one column to the next
    pub fn copyCells(&self, sheet: &Sheet, (fromX, fromY): (i32, i32), (wide, high): (i32, i32), to: &mut [u8], height: usize) {
        let mut y = fromY;
        while y < fromY + high {
            let end = ((y | (TILE - 1)) + 1).min(fromY + high);
            for x in fromX..fromX + wide {
                let (tile, place) = sheet.tile(x, y);
                let (at, place, count) = ((x - fromX) as usize * height + (y - fromY) as usize, place as usize, (end - y) as usize);
                to[at..at + count].copy_from_slice(&self.plot(tile).cells[place..place + count])
            }
            y = end
        }
    }
    #[inline(always)]
    pub fn fields(&self, tile: u32) -> &TileFields {
        self.plot(tile).fields.get()
    }
    #[inline(always)]
    pub fn gatesOf(&self, tile: u32) -> &[u32] {
        let plot = self.plot(tile);
        if plot.rowLength as usize <= ROW { &plot.row[..plot.rowLength as usize] } else { &self.longRows[&tile] }
    }
    /// The tile on this side of a gate
    #[inline(always)]
    pub fn gateTile(&self, gate: u32, side: u32) -> u32 {
        match self.gateTiles.get(gate as usize) {
            Some(tiles) => tiles[side as usize],
            None => self.tail[gate as usize - self.gateTiles.len()].tiles[side as usize],
        }
    }
    /// The slot that a gate has there
    #[inline(always)]
    pub fn gateSlot(&self, gate: u32, side: u32) -> u8 {
        let gate = gate as usize;
        let slots =
            if gate < self.gateTiles.len() { &self.plots[gate / PLOT_GATES].slots[gate % PLOT_GATES] } else { &self.tail[gate - self.gateTiles.len()].slots };
        slots[side as usize]
    }
    #[inline(always)]
    pub fn gateAt(&self, gate: u32) -> [u16; 2] {
        let gate = gate as usize;
        if gate < self.gateTiles.len() { self.plots[gate / PLOT_GATES].at[gate % PLOT_GATES] } else { self.tail[gate - self.gateTiles.len()].at }
    }
    /// How many cells wide a gate is, 0 if there is none with this number
    pub fn gateWidth(&self, gate: u32) -> u8 {
        let gate = gate as usize;
        if gate < self.gateTiles.len() {
            self.plots[gate / PLOT_GATES].borders[gate / GATES % 2].gates[gate % GATES] >> 4
        } else {
            self.tail[gate - self.gateTiles.len()].width
        }
    }
    pub fn partOfGate(&self, gate: u32) -> u32 {
        self.parts.get_or_init(|| self.connectGates())[gate as usize]
    }

    /// For a test: has nobody to work out what hangs together?
    #[cfg(test)]
    pub fn isConnected(&self) -> bool {
        self.parts.get().is_some()
    }

    // ---- made anew

    /// Reads the cells of the path finder again where they have changed: `around` are the tiles with such cells and those beside them, in their order. `version` is what it gets if that makes a difference.
    /// `truth`: for a player's own ground the true one, which is made anew already. Far from his own tiles his ground is the same.
    fn renew(&mut self, shape: &Shape, from: &Source, truth: Option<&Ground>, around: &[u32], version: u32) {
        self.changed.clear();
        let mut changed = around.to_vec();
        changed.retain(|tile| match truth.filter(|_| !from.isOwnAround(shape, *tile)) {
            Some(truth) => self.write(*tile, truth.plot(*tile).cells, truth.plot(*tile).kinds),
            None => self.readCells(shape, from, *tile),
        });
        // Which tiles lead onto a bridge depends on more than the cells that a mover sees.
        let isAtBridge = |tiles: &[u32]| tiles.iter().any(|tile| shape.atBridge[*tile as usize]);
        let mayLead = match truth {
            Some(truth) => truth.haveLinksChanged || isAtBridge(&changed),
            None => isAtBridge(around),
        };
        self.haveLinksChanged = mayLead && self.takeLinks(self.findLinks(shape, from), &mut changed);
        if !changed.is_empty() {
            self.renewTiles(shape, &changed, version, from.known, None)
        }
    }
    /// The same for a crowd, out of the ground for one alone. How wide a place is depends on what is up to NARROW cells away, which is less than a tile.
    fn renewFromBase(&mut self, shape: &Shape, base: &Ground, from: &Source, truth: Option<&Pair>) {
        self.changed.clear();
        self.parts = base.parts.clone();
        if base.changed.is_empty() {
            return;
        }
        let mut changed = Vec::new();
        base.changed.iter().for_each(|tile| shape.around(*tile, |tile| changed.push(tile)));
        inOrder(&mut changed);
        let isNew = self.version == 0;
        // Where the ground around is the true one
        let isTrue = |truth: &Pair, tile: u32| {
            let mut isTrue = true;
            shape.around(tile, |tile| isTrue &= Arc::ptr_eq(&base.plots[tile as usize], &truth.alone.plots[tile as usize]));
            isTrue
        };
        changed.retain(|tile| {
            let isOther = match truth.filter(|truth| isTrue(truth, *tile)) {
                Some(truth) => self.write(*tile, truth.crowd.plot(*tile).cells, truth.crowd.plot(*tile).kinds),
                None => self.readWidths(shape, *tile, base),
            };
            isOther || isNew
        });
        // Open is the same for both.
        self.takeLinks(base.links.clone(), &mut changed);
        self.renewTiles(shape, &changed, base.version, from.known, Some(base))
    }

    /// Writes the cells of a tile. Returns false if they were like that already.
    fn readCells(&mut self, shape: &Shape, from: &Source, tile: u32) -> bool {
        let Kind { surfaces, radius, .. } = self.kind;
        let (at, sheet) = (shape.tiles[tile as usize], shape.sheetOfTile(tile));
        let (_, height, countX, countY) = shape.cellsOf(tile);
        let isClear = surfaces & GROUND != 0 && from.clear[tile as usize] >= if radius == 0 { CLEAR } else { CLEAR_AROUND } && !from.isOwnAround(shape, tile);
        let size = TILE + 2 * radius;
        let mut beside: Beside = [0; _];
        // How much dearer a cell is for a wall near it: most cells have none, so each wall tells those around it.
        let mut nearWall = [0u8; TILE_CELLS];
        if !isClear {
            // What lies `radius` cells beside the tile counts too.
            for x in (at.x - radius).max(0)..(at.x + countX + radius).min(sheet.width) {
                for y in (at.y - radius).max(0)..(at.y + countY + radius).min(height) {
                    let cell = Cell(sheet.cell(x, y));
                    let kind = from.seen.getType(cell);
                    let isOpen =
                        self.goesOn(kind) || kind == CELL_OBSTACLE && (self.kind.isCrusher && from.seen.isObstacleFence(cell) || self.isSite(from, cell));
                    if isOpen {
                        continue;
                    }
                    let (wall, here) = (if kind == CELL_OBSTACLE { EXTRA_AT_BUILDING } else { EXTRA_TIGHT }, (x - at.x, y - at.y));
                    beside[((here.0 + radius) * size + here.1 + radius) as usize] = wall as u8;
                    for i in (here.0 - radius).max(0)..=(here.0 + radius).min(countX - 1) {
                        for j in (here.1 - radius).max(0)..=(here.1 + radius).min(countY - 1) {
                            let extra = (radius + 1 - (i - here.0).abs().max((j - here.1).abs())) * wall;
                            let most = &mut nearWall[(i << SHIFT | j) as usize];
                            *most = (*most).max(extra as u8)
                        }
                    }
                }
            }
        }
        let (mut cells, mut kinds) = ([0; TILE_CELLS], PLAIN | OPEN);
        for x in at.x..at.x + countX {
            for y in at.y..at.y + countY {
                let cell = Cell(sheet.cell(x, y));
                let mut cost = 1;
                if !isClear {
                    let here = (x - at.x + radius) * size + y - at.y + radius;
                    let kind = from.seen.getType(cell);
                    if beside[here as usize] != 0 {
                        cost = 0
                    } else if kind == CELL_OBSTACLE && self.isSite(from, cell) {
                        cost = SITE
                    } else {
                        let extra = match kind {
                            CELL_CLIFF => EXTRA_CLIFF,
                            _ if from.seen.getPinched(cell) => EXTRA_PINCHED,
                            _ => 0,
                        };
                        cost = 1 + extra.max(nearWall[((x - at.x) << SHIFT | (y - at.y)) as usize] as i32) as u8
                    }
                }
                let (mapX, mapY) = (x + sheet.x, y + sheet.y);
                if self.kind.isInside && !(mapX >= from.inside.lo.x && mapY >= from.inside.lo.y && mapX <= from.inside.hi.x && mapY <= from.inside.hi.y) {
                    cost = 0
                }
                kinds &= match cost {
                    1 => PLAIN | OPEN,
                    0 => 0,
                    _ => OPEN,
                };
                cells[((x - at.x) << SHIFT | (y - at.y)) as usize] = cost
            }
        }
        self.write(tile, cells, kinds)
    }
    fn write(&mut self, tile: u32, cells: [u8; TILE_CELLS], kinds: u8) -> bool {
        let plot = &mut self.plots[tile as usize];
        let isNew = plot.cells != cells || matches!(plot.fields, Fields::Unknown);
        if isNew {
            let plot = Arc::make_mut(plot);
            (plot.cells, plot.kinds) = (cells, kinds)
        }
        isNew
    }
    fn goesOn(&self, cellType: u8) -> bool {
        validLocomotorSurfacesForCellType(cellType) & self.kind.surfaces & !AIR != 0
    }
    fn isSite(&self, from: &Source, cell: Cell) -> bool {
        self.kind.surfaces & GROUND != 0 && from.sites.contains(&from.seen.getObstacleID(cell))
    }

    /// Writes the cells of a tile of a crowd's ground. Returns false if they were like that already.
    fn readWidths(&mut self, shape: &Shape, tile: u32, base: &Ground) -> bool {
        let (at, sheet) = (shape.tiles[tile as usize], shape.sheetOfTile(tile));
        let (_, _, countX, countY) = shape.cellsOf(tile);
        // For the cells of the tile: how many cells it is open there, along x or along y, whichever is less. No more than NARROW counts.
        let mut across = [NARROW as u8; TILE_CELLS];
        let isOpenAround = base.isOpenAround(shape, tile);
        if !isOpenAround {
            for x in 0..countX {
                readStretches(|y| base.costAt(sheet, at.x + x, y) != 0, sheet.height, at.y, &mut across[(x << SHIFT) as usize..], 1)
            }
            for y in 0..countY {
                readStretches(|x| base.costAt(sheet, x, at.y + y) != 0, sheet.width, at.x, &mut across[y as usize..], TILE as usize)
            }
        }
        let (mut cells, mut kinds) = ([0; TILE_CELLS], PLAIN | OPEN);
        for x in 0..countX {
            for y in 0..countY {
                let place = (x << SHIFT | y) as usize;
                let (cost, wide) = (base.plot(tile).cells[place] as i32, across[place] as i32);
                let dearer = if cost != 0 && wide < NARROW { roundDiv(EXTRA_NARROW * (NARROW - wide), NARROW - 1) } else { 0 };
                let now = (cost + dearer) as u8;
                kinds &= match now {
                    1 => PLAIN | OPEN,
                    0 => 0,
                    _ => OPEN,
                };
                cells[place] = now
            }
        }
        self.write(tile, cells, kinds)
    }
    /// Is no cell closed from which a row or a column of the tile could be narrow?
    fn isOpenAround(&self, shape: &Shape, tile: u32) -> bool {
        let (at, sheet) = (shape.tiles[tile as usize], shape.sheetOfTile(tile));
        // The last tile may have fewer cells, and behind them the map ends.
        if at.x == 0 || at.y == 0 || at.x + 2 * TILE > sheet.width || at.y + 2 * TILE > sheet.height {
            return false;
        }
        let next = sheet.tilesY as u32;
        [tile, tile - 1, tile + 1, tile - next, tile + next].iter().all(|tile| self.plot(*tile).kinds & OPEN != 0)
    }

    /// `changed`: the tiles with other cells or other links, in their order. `base`: of a crowd's ground the other one
    fn renewTiles(&mut self, shape: &Shape, changed: &[u32], version: u32, known: &Known, base: Option<&Ground>) {
        let mut borders = Vec::new();
        for &tile in changed {
            borders.extend([tile << 1, tile << 1 | 1]);
            borders.extend(shape.tilesBefore(tile).into_iter().enumerate().filter_map(|(isNextY, before)| Some(before? << 1 | isNextY as u32)))
        }
        inOrder(&mut borders);
        let (mut again, mut isTailNew) = (changed.to_vec(), std::mem::take(&mut self.hasNewLinks) || self.version == 0);
        for border in borders {
            let (tile, isNextY) = (border >> 1, border & 1);
            let Some(next) = shape.nextTiles(tile)[isNextY as usize] else { continue };
            let gates = self.findGates(shape, tile, next, isNextY == 0);
            let old = self.border(border);
            if old != gates {
                isTailNew |= old.count as usize > GATES || gates.count as usize > GATES;
                again.extend([tile, next]);
                let plot = Arc::make_mut(&mut self.plots[tile as usize]);
                plot.borders[isNextY as usize] = gates;
                for i in 0..GATES {
                    plot.at[isNextY as usize * GATES + i] = shape.atBorder(border, gates.gates[i])
                }
            }
        }
        inOrder(&mut again);
        let before: Vec<Vec<u32>> = again.iter().map(|tile| self.gatesOf(*tile).to_vec()).collect();
        // Most buildings stand in the open, and around them everything still hangs together.
        let parts = std::mem::take(&mut self.parts);
        let parts = if isTailNew || base.is_some() { None } else { Arc::try_unwrap(parts).map_or_else(|parts| parts.get().cloned(), OnceLock::into_inner) };
        let parts = parts.map(|parts| {
            let mut near = Vec::new();
            again.iter().for_each(|tile| shape.around(*tile, |tile| near.push(tile)));
            inOrder(&mut near);
            let together = self.partsWithin(&near);
            (parts, near, together)
        });
        if isTailNew {
            self.renewTail(shape)
        }
        again.iter().for_each(|tile| self.renewRow(shape, *tile));
        for &tile in &again {
            let fields = self.makeFields(shape, tile, known);
            Arc::make_mut(&mut self.plots[tile as usize]).fields = fields
        }
        if let Some(parts) = parts.and_then(|(parts, near, together)| self.reconnect(parts, &near, &together)) {
            self.parts = Arc::new(OnceLock::from(parts))
        }
        if let Some(base) = base {
            self.parts = base.parts.clone()
        }
        self.version = version;
        if isTailNew {
            self.memory = Memory::default()
        } else {
            let mut memory = std::mem::take(&mut self.memory);
            memory.keep(self, &again, before.iter().map(|gates| &gates[..]).chain(again.iter().map(|tile| self.gatesOf(*tile))));
            self.memory = memory
        }
        self.changed = changed.to_vec();
        self.newTiles = again
    }
    fn border(&self, border: u32) -> Border {
        self.plot(border >> 1).borders[border as usize & 1]
    }
    /// The gates of bridges, and those that ragged borders have more than others. All tiles with such gates get their rows anew.
    fn renewTail(&mut self, shape: &Shape) {
        let before = std::mem::take(&mut self.ragged);
        self.ragged = (0..2 * self.plots.len() as u32).filter(|border| self.border(*border).count as usize > GATES).collect();
        self.tail.clear();
        for link in &self.links {
            self.tail.push(TailGate { tiles: [link.tile, link.otherTile], slots: [0; 2], width: GATE_CELLS as u8, at: shape.atPlace(link.tile, link.place) })
        }
        for &border in &self.ragged {
            let next = shape.nextTiles(border >> 1)[border as usize & 1].unwrap_or_default();
            for gate in &self.border(border).all()[GATES..] {
                self.tail.push(TailGate { tiles: [border >> 1, next], slots: [0; 2], width: gate >> 4, at: shape.atBorder(border, *gate) })
            }
        }
        self.gateCount = self.gateTiles.len() + self.tail.len();
        let mut tiles: Vec<u32> = self.links.iter().flat_map(|link| [link.tile, link.otherTile]).collect();
        for border in before.iter().chain(&self.ragged) {
            tiles.extend([Some(border >> 1), shape.nextTiles(border >> 1)[*border as usize & 1]].into_iter().flatten())
        }
        inOrder(&mut tiles);
        tiles.into_iter().for_each(|tile| self.renewRow(shape, tile))
    }
    /// The gates of a tile, in the order that gives them their slots, and on which side of each it lies
    fn eachGate(&self, shape: &Shape, tile: u32, mut each: impl FnMut(u32, u32, u8)) {
        let mut ofBorder = |border: u32, side: u32, place: fn(u8) -> u8| {
            for (i, gate) in self.border(border).all().iter().enumerate() {
                let number = if i < GATES { border as usize * GATES + i } else { self.raggedFirst(border) + i - GATES };
                each(number as u32, side, place(gate & 15))
            }
        };
        let [beforeX, beforeY] = shape.tilesBefore(tile);
        if let Some(before) = beforeX {
            ofBorder(before << 1, 1, |at| at)
        }
        ofBorder(tile << 1, 0, |at| 15 << 4 | at);
        if let Some(before) = beforeY {
            ofBorder(before << 1 | 1, 1, |at| at << 4)
        }
        ofBorder(tile << 1 | 1, 0, |at| at << 4 | 15);
        for (i, link) in self.links.iter().enumerate() {
            let number = (self.gateTiles.len() + i) as u32;
            if link.tile == tile {
                each(number, 0, link.place)
            } else if link.otherTile == tile {
                each(number, 1, link.otherPlace)
            }
        }
    }
    /// The number of the first gate behind GATES of a ragged border
    fn raggedFirst(&self, border: u32) -> usize {
        let before = self.ragged.iter().take_while(|other| **other < border);
        self.gateTiles.len() + self.links.len() + before.map(|border| self.border(*border).count as usize - GATES).sum::<usize>()
    }
    fn renewRow(&mut self, shape: &Shape, tile: u32) {
        let mut row = Vec::with_capacity(ROW);
        self.eachGate(shape, tile, |gate, side, _| row.push(gate << 1 | side));
        for (slot, side) in row.iter_mut().enumerate() {
            let (gate, at) = ((*side >> 1) as usize, *side as usize & 1);
            let slots = match gate.checked_sub(self.gateTiles.len()) {
                Some(gate) => &mut self.tail[gate].slots,
                None => &mut Arc::make_mut(&mut self.plots[gate / PLOT_GATES]).slots[gate % PLOT_GATES],
            };
            slots[at] = slot as u8;
            *side >>= 1
        }
        let plot = Arc::make_mut(&mut self.plots[tile as usize]);
        plot.rowLength = row.len() as u8;
        if row.len() <= ROW {
            plot.row[..row.len()].copy_from_slice(&row);
            self.longRows.remove(&tile);
        } else {
            self.longRows.insert(tile, row);
        }
    }

    /// Where the map's cells lead onto a bridge
    fn findLinks(&self, shape: &Shape, from: &Source) -> Vec<Link> {
        let cells = from.cells;
        let mut all = Vec::new();
        let map = &shape.sheets[0];
        for bridge in &shape.sheets[1..] {
            let mut links = Vec::new();
            for x in 0..bridge.width {
                for y in 0..bridge.height {
                    let cell = bridge.cell(x, y);
                    let (mapX, mapY) = (x + bridge.x - map.x, y + bridge.y - map.y);
                    let mapCell = map.cell(mapX, mapY);
                    let leads = |from: u32, to: PathfindLayerEnum| cells.getConnectLayer(Cell(from)) as i32 == to.0;
                    if leads(cell, PathfindLayerEnum::LAYER_GROUND)
                        && leads(mapCell, bridge.layer)
                        && self.costAt(bridge, x, y) != 0
                        && self.costAt(map, mapX, mapY) != 0
                    {
                        let ((tile, place), (otherTile, otherPlace)) = (map.tile(mapX, mapY), bridge.tile(x, y));
                        links.push(Link { tile, place, otherTile, otherPlace })
                    }
                }
            }
            // Those between the same two tiles are one stretch.
            while let Some(&Link { tile, otherTile, .. }) = links.first() {
                let (same, others): (Vec<Link>, _) = links.into_iter().partition(|link| link.tile == tile && link.otherTile == otherTile);
                all.extend((0..same.len()).step_by(GATE_CELLS as usize).map(|i| same[(i + GATE_CELLS as usize / 2).min((i + same.len()) / 2)]));
                links = others
            }
        }
        all
    }
    /// Returns true if they are others than before, and puts the tiles into `changed`.
    fn takeLinks(&mut self, all: Vec<Link>, changed: &mut Vec<u32>) -> bool {
        if all == self.links {
            return false;
        }
        changed.extend(self.links.iter().chain(&all).flat_map(|link| [link.tile, link.otherTile]));
        inOrder(changed);
        (self.links, self.hasNewLinks) = (all, true);
        true
    }
    fn findGates(&self, shape: &Shape, tile: u32, other: u32, isNextX: bool) -> Border {
        let (_, _, countX, countY) = shape.cellsOf(tile);
        let (length, here, there) = (if isNextX { countY } else { countX }, self.plot(tile), self.plot(other));
        if length == TILE && here.kinds & there.kinds & PLAIN != 0 {
            return OPEN_BORDER;
        }
        // What the step onto both cells costs, or 0
        let mut cost = [0i32; TILE as usize + 1];
        for (at, cost) in cost.iter_mut().enumerate().take(length as usize) {
            let (last, first) = if isNextX { (15 << SHIFT | at, at) } else { (at << SHIFT | 15, at << SHIFT) };
            let (a, b) = (here.cells[last] as i32, there.cells[first] as i32);
            *cost = if a != 0 && b != 0 { a + b } else { 0 }
        }
        let mut border = Border::default();
        let mut from = 0;
        while from < length {
            if cost[from as usize] == 0 {
                from += 1;
                continue;
            }
            let mut end = from;
            while cost[end as usize] != 0 {
                end += 1
            }
            let count = (end - from + GATE_CELLS - 1) / GATE_CELLS;
            for i in 0..count {
                // The middle of the stretch, unless a wall makes it dear
                let (first, last) = (from + (end - from) * i / count, from + (end - from) * (i + 1) / count - 1);
                let middle = (first + last) >> 1;
                let mut best = middle;
                for at in first..=last {
                    let (here, there) = (cost[at as usize], cost[best as usize]);
                    if here < there || here == there && (at - middle).abs() < (best - middle).abs() {
                        best = at
                    }
                }
                border.gates[border.count as usize] = ((last - first + 1) << 4 | best) as u8;
                border.count += 1
            }
            from = end
        }
        border
    }
    fn makeFields(&self, shape: &Shape, tile: u32, known: &Known) -> Fields {
        let mut gates = Vec::with_capacity(ROW);
        self.eachGate(shape, tile, |_, _, place| gates.push(place));
        // Most tiles have nothing in them and nothing beside them, and are all the same.
        if gates.is_empty() {
            Fields::Closed
        } else if self.plot(tile).kinds & PLAIN != 0 && gates == OPEN_GATES {
            Fields::Open
        } else {
            Fields::Own(known.fields(gates, &self.pad(tile)))
        }
    }
    /// The cells of a tile, with a closed border around them
    pub fn pad(&self, tile: u32) -> Padded {
        let mut padded = [0; _];
        for (x, row) in self.plot(tile).cells.as_chunks::<{ TILE as usize }>().0.iter().enumerate() {
            padded[(x + 1) * PADDED + 1..][..TILE as usize].copy_from_slice(row)
        }
        padded
    }
    /// The gates of these tiles, in their order, and for each of them the place of the first one to which a way leads that stays inside of these tiles
    fn partsWithin(&self, tiles: &[u32]) -> (Vec<u32>, Vec<usize>) {
        let mut gates: Vec<u32> = tiles.iter().flat_map(|tile| self.gatesOf(*tile)).copied().collect();
        inOrder(&mut gates);
        let mut part: Vec<usize> = (0..gates.len()).collect();
        let root = |part: &[usize], mut at: usize| {
            while part[at] != at {
                at = part[at]
            }
            at
        };
        for tile in tiles {
            let row = self.gatesOf(*tile);
            for (slot, with) in self.fields(*tile).part.iter().enumerate().filter(|(slot, with)| **with as usize != *slot) {
                let [a, b] = [row[slot], row[*with as usize]].map(|gate| root(&part, gates.partition_point(|it| *it < gate)));
                part[a.max(b)] = a.min(b)
            }
        }
        (0..gates.len()).for_each(|at| part[at] = root(&part, at));
        (gates, part)
    }
    /// What hangs together after something has changed in the middle of the tiles `near`, out of what did before: `parts` of all gates, and `before` of those within. Only gates through which one leaves these tiles matter to the rest of the map. As long as
    /// those that hung together within still do, nothing has come apart anywhere. Else None, and it is worked out anew for the whole map.
    fn reconnect(&mut self, mut parts: Vec<u32>, near: &[u32], before: &(Vec<u32>, Vec<usize>)) -> Option<Vec<u32>> {
        let (gates, now) = self.partsWithin(near);
        let leadsOut = |gate: u32| [0, 1].iter().any(|side| near.binary_search(&self.gateTile(gate, *side)).is_err());
        let mut became = vec![None; before.0.len()];
        for (at, gate) in gates.iter().enumerate().filter(|(_, gate)| leadsOut(**gate)) {
            let was = before.1[before.0.binary_search(gate).ok()?];
            if *became[was].get_or_insert(now[at]) != now[at] {
                return None;
            }
        }
        // The first one of each part comes before the others.
        let mut numbers: Vec<Option<u32>> = vec![None; gates.len()];
        for (at, gate) in gates.iter().enumerate().filter(|(_, gate)| leadsOut(**gate)) {
            let mine = parts[*gate as usize];
            let number = *numbers[now[at]].get_or_insert(mine);
            if number != mine {
                // Two parts of the map have become one.
                parts.iter_mut().filter(|it| **it == mine).for_each(|it| *it = number);
                numbers.iter_mut().filter(|it| **it == Some(mine)).for_each(|it| *it = Some(number))
            }
        }
        self.nextPart = self.nextPart.max(self.gateCount as u32);
        for (at, gate) in gates.iter().enumerate() {
            parts[*gate as usize] = *numbers[now[at]].get_or_insert_with(|| {
                self.nextPart += 1;
                self.nextPart
            })
        }
        Some(parts)
    }
    /// Finds out which gates hang together.
    fn connectGates(&self) -> Vec<u32> {
        let mut part: Vec<u32> = (0..self.gateCount as u32).collect();
        fn root(part: &mut [u32], mut gate: u32) -> u32 {
            while part[gate as usize] != gate {
                part[gate as usize] = part[part[gate as usize] as usize];
                gate = part[gate as usize]
            }
            gate
        }
        for tile in 0..self.plots.len() as u32 {
            let gates = self.gatesOf(tile);
            for (slot, with) in self.fields(tile).part.iter().enumerate().skip(1) {
                if *with as usize != slot {
                    let (a, b) = (root(&mut part, gates[slot]), root(&mut part, gates[*with as usize]));
                    part[a.max(b) as usize] = a.min(b)
                }
            }
        }
        for gate in 0..self.gateCount as u32 {
            part[gate as usize] = root(&mut part, gate)
        }
        part
    }
}

/// Each once, the lowest first
fn inOrder(tiles: &mut Vec<u32>) {
    tiles.sort_unstable();
    tiles.dedup()
}
/// The cells of a tile with a closed border around them
pub const PADDED: usize = TILE as usize + 2;
pub type Padded = [u8; PADDED * PADDED];

/// To the nearest whole number, half upwards
fn roundDiv(a: i32, b: i32) -> i32 {
    (2 * a + b) / (2 * b)
}
/// Goes along a row or a column of a sheet with `count` cells. Writes how long the open stretches are in which the TILE cells from `from` on lie.
fn readStretches(isOpen: impl Fn(i32) -> bool, count: i32, from: i32, to: &mut [u8], toStep: usize) {
    let end = (from + TILE).min(count);
    let last = (end + NARROW).min(count);
    let mut at = (from - NARROW).max(0);
    while at < last {
        let begin = at;
        while at < last && isOpen(at) {
            at += 1
        }
        let length = (at - begin).min(NARROW) as u8;
        for i in begin.max(from)..at.min(end) {
            let wide = &mut to[(i - from) as usize * toStep];
            *wide = length.min(*wide)
        }
        at += 1
    }
}

// Of `LargeMap::clear`
const NOT_CLEAR: u8 = 1;
const CLEAR: u8 = 2;
const CLEAR_AROUND: u8 = 3;

/// What `LargeMap::renew` goes by
pub struct News<'a> {
    /// The cells that have changed
    pub touched: &'a mut Touched,
    /// Kinds whose ground shall be there
    pub wanted: &'a [Kind],
    /// Who goes by what he sees, and with which of his units: `View`
    pub asked: &'a [Asked],
    /// Tiles that are others for some players
    pub known: Changed,
}
/// A player and a kind of his units, and the version of his ground: a number that changes with what he knows of it, and with nothing else. 0: nobody has asked for it yet.
pub type Asked = ((u8, Kind), u32);

/// The ground for one alone, and the one for a crowd, to which a narrow place is dearer than a way around it
pub struct Pair {
    pub alone: Ground,
    pub crowd: Ground,
}
impl Pair {
    fn copy(&self) -> Pair {
        Pair { alone: self.alone.copy(), crowd: self.crowd.copy() }
    }
}

/// The ground of a player who goes by what he sees, for a kind of his units
struct View {
    asked: Asked,
    /// His own, as long as he takes anything to be otherwise than it is. Without one the true ground is his.
    own: Option<Pair>,
}
/// Of the number of a ground in `LargeMap::unprepared`
const IS_VIEW: u32 = 1 << 31;

/// The cells of the path finder as tiles, and the grounds of all kinds of movers that somebody has asked for
#[derive(Default)]
pub struct LargeMap {
    pub shape: Shape,
    grounds: Vec<Pair>,
    /// Behind all others, in the order of the players' numbers
    views: Vec<View>,
    /// Of each tile whether all its cells are clear, as most are, and all around it
    clear: Vec<u8>,
    /// The part of the map where one plays
    inside: IRegion2D,
    /// Buildings of which nothing stands yet, and where they are: when something does, the ground is another one.
    sites: Vec<(ObjectID, Vec<u32>)>,
    known: Known,
    /// What `prepare` has still to look at: the number of a ground << 1 | 1 for the one of a crowd, and a tile
    unprepared: VecDeque<(u32, u32)>,
}
impl LargeMap {
    /// The ground as this kind of mover sees it, if it is there, and its version: his player's, or the true one.
    pub fn find(&self, kind: Kind, viewer: Viewer) -> Option<(usize, u32)> {
        let his = if let Viewer::Player(player) = viewer { self.findView((player, kind)) } else { None };
        match his {
            Some(at) => Some((self.grounds.len() + at, self.views[at].asked.1)),
            None => self.findTrue(kind).map(|at| (at, self.grounds[at].alone.version)),
        }
    }
    fn findTrue(&self, kind: Kind) -> Option<usize> {
        self.grounds.iter().position(|pair| pair.alone.kind == kind)
    }
    fn findView(&self, (player, kind): (u8, Kind)) -> Option<usize> {
        let first = self.views.partition_point(|view| view.asked.0.0 < player);
        self.views[first..].iter().take_while(|view| view.asked.0.0 == player).position(|view| view.asked.0.1 == kind).map(|at| first + at)
    }
    pub fn at(&self, ground: usize) -> &Pair {
        match ground.checked_sub(self.grounds.len()).map(|at| &self.views[at]) {
            None => &self.grounds[ground],
            Some(View { own: Some(pair), .. }) => pair,
            // Nobody asks for it whose kind has no ground.
            Some(view) => &self.grounds[self.findTrue(view.asked.0.1).unwrap_or(0)],
        }
    }
    pub fn count(&self) -> usize {
        self.grounds.len() + self.views.len()
    }
    pub fn kinds(&self) -> Vec<(Kind, u32)> {
        self.grounds.iter().map(|pair| (pair.alone.kind, pair.alone.version)).collect()
    }
    pub fn asked(&self) -> Vec<Asked> {
        self.views.iter().map(|view| view.asked).collect()
    }

    /// Makes everything anew that is another than it was, and the grounds that are wanted beside it. Returns whether any ground is another one.
    pub fn renew(&mut self, pf: &Pathfinder, threads: &Threads, news: News, version: u32, isSite: impl Fn(ObjectID) -> bool) -> bool {
        let News { touched, wanted, asked, known: Changed { forThem, same } } = news;
        let cells = &pf.m_cells;
        // As in most frames. Of a new map every cell is another one.
        let isSame = touched.isEmpty() && self.sites.iter().all(|(id, _)| isSite(*id)) && self.inside == pf.m_logicalExtent;
        let hasOwn = |player: u8| pf.m_known.hasOwn(player);
        let isThere = || wanted.iter().all(|kind| self.findTrue(*kind).is_some());
        let isSameForThem = || {
            let isHis = |(it, _): &Asked| self.findView(*it).is_some_and(|at| !hasOwn(it.0) || self.views[at].own.is_some());
            forThem.is_empty() && asked.iter().all(isHis)
        };
        if isSame && self.shape.tileCount() > 0 && isThere() && isSameForThem() {
            return false;
        }
        let lies = liesOf(pf);
        let isNewMap = lies != self.shape.lies;
        if isNewMap {
            *self = LargeMap { shape: Shape::of(lies), ..Default::default() }
        }
        let tiles = self.shape.tileCount();
        let mut changed = vec![isNewMap; tiles];
        self.clear.resize(tiles, 0);
        let shape = &self.shape;
        touched.drain(|Cell(cell)| {
            if !isNewMap && (cell as usize) < cells.len() && shape.isIn(cell) {
                changed[shape.tileOf(cell).0 as usize] = true
            }
        });
        // What has come and gone again at once, or changed hands.
        same.iter().filter(|tile| !self.shape.atBridge[**tile as usize]).for_each(|tile| changed[*tile as usize] = isNewMap);
        // Where something begins to stand, which is so also for who has a tile of his own there, if he knows of it
        let mut risen: Vec<(ObjectID, u32)> = Vec::new();
        self.sites.retain(|(id, at)| {
            let isStill = isSite(*id);
            if !isStill {
                risen.extend(at.iter().map(|tile| (*id, *tile)));
                at.iter().for_each(|tile| changed[*tile as usize] = true)
            }
            isStill
        });
        if self.inside != pf.m_logicalExtent {
            self.inside = pf.m_logicalExtent;
            self.grounds.retain(|pair| !pair.alone.kind.isInside);
            self.views.retain(|view| !view.asked.0.1.isInside);
            self.unprepared = (0..2 * self.grounds.len() as u32).flat_map(|ground| (0..tiles as u32).map(move |tile| (ground, tile))).collect()
        }
        // Whoever has taken all to be as it was until now, and does not any more, has as his own what the true ground has been.
        for view in self.views.iter_mut().filter(|view| view.own.is_none() && hasOwn(view.asked.0.0)) {
            view.own = self.grounds.iter().find(|pair| pair.alone.kind == view.asked.0.1).map(Pair::copy)
        }
        let before = self.grounds.len();
        for kind in wanted {
            if self.findTrue(*kind).is_none() {
                let new = || Ground::new(*kind, tiles, self.shape.gateTiles.clone());
                self.grounds.push(Pair { alone: new(), crowd: new() })
            }
        }
        let changed: Vec<u32> = (0..tiles as u32).filter(|tile| changed[*tile as usize]).collect();
        let begin: Vec<Asked> = asked.iter().filter(|(it, _)| self.findView(*it).is_none()).copied().collect();
        if changed.is_empty() && before == self.grounds.len() && forThem.is_empty() && begin.is_empty() {
            return false;
        }
        self.known.forget();
        for &tile in &changed {
            self.noteSites(cells, tile, &isSite);
            self.clear[tile as usize] = if self.isTileClear(cells, tile) { CLEAR } else { NOT_CLEAR }
        }
        // A wall makes the cells near it dear, in the next tile too.
        let mut around = Vec::new();
        changed.iter().for_each(|tile| self.shape.around(*tile, |tile| around.push(tile)));
        inOrder(&mut around);
        for &tile in around.iter().filter(|tile| self.clear[**tile as usize] != NOT_CLEAR).collect::<Vec<_>>() {
            let mut isClear = true;
            self.shape.around(tile, |tile| isClear &= self.clear[tile as usize] != NOT_CLEAR);
            self.clear[tile as usize] = if isClear { CLEAR_AROUND } else { CLEAR }
        }
        let all: Vec<u32> = (0..tiles as u32).collect();
        let sites: Vec<ObjectID> = self.sites.iter().map(|(id, _)| *id).collect();
        let shape = &self.shape;
        let from = Source { cells, seen: Seen::truth(cells), inside: self.inside, sites: &sites, clear: &self.clear, known: &self.known };
        threads.each(&mut self.grounds[..], 1, |i, pair| {
            let Pair { alone, crowd } = &mut pair[0];
            // `alone` has them for itself while it is made anew.
            crowd.parts = Arc::default();
            let around = if i < before { &around } else { &all };
            alone.renew(shape, &from, None, around, version);
            crowd.renewFromBase(shape, alone, &from, None)
        });
        let (grounds, nobody) = (&self.grounds, BTreeSet::new());
        let truthOf = |kind: Kind| grounds.iter().find(|pair| pair.alone.kind == kind);
        // `where_`: the tiles that may be others for him than in `own`
        let renewOwn = |player: u8, own: &mut Pair, truth: &Pair, where_: &mut dyn Iterator<Item = u32>| {
            let from = Source { seen: pf.m_known.of(cells, Viewer::Player(player)), ..from };
            let mut around = Vec::new();
            where_.for_each(|tile| shape.around(tile, |tile| around.push(tile)));
            inOrder(&mut around);
            own.crowd.parts = Arc::default();
            own.alone.renew(shape, &from, Some(&truth.alone), &around, version);
            own.alone.share(&truth.alone);
            own.crowd.renewFromBase(shape, &own.alone, &from, Some(truth));
            own.crowd.share(&truth.crowd)
        };
        threads.each(&mut self.views[..], 1, |_, view| {
            let View { asked: ((player, kind), number), own } = &mut view[0];
            let Some(truth) = truthOf(*kind) else { return };
            let changes = match own {
                Some(own) => {
                    // Where he has a tile of his own it is only another one for him when he has come to know of something.
                    let seen = pf.m_known.of(cells, Viewer::Player(*player));
                    let his = forThem.get(player).unwrap_or(&nobody);
                    let risen = risen.iter().filter(|(id, _)| pf.m_known.knows(*player, *id)).map(|(_, tile)| tile);
                    renewOwn(*player, own, truth, &mut changed.iter().filter(|tile| !seen.isOwn(**tile)).chain(his).chain(risen).copied());
                    &own.alone.changed
                }
                None => &truth.alone.changed,
            };
            if !changes.is_empty() {
                *number = version
            }
        });
        // Whoever asks for the first time begins with what somebody else has who knows nearly the same.
        if !begin.is_empty() {
            self.unprepared.retain(|(ground, _)| ground & IS_VIEW == 0)
        }
        let mut made: Vec<(Asked, Option<Pair>)> = begin.into_iter().map(|(it, number)| ((it, if number == 0 { version } else { number }), None)).collect();
        let views = &self.views;
        threads.each(&mut made[..], 1, |_, made| {
            let (((player, kind), _), own) = &mut made[0];
            let Some(truth) = truthOf(*kind).filter(|_| hasOwn(*player)) else { return };
            let likeHim = views.iter().find_map(|view| view.own.as_ref().filter(|_| view.asked.0.1 == *kind).map(|own| (view.asked.0.0, own)));
            let (other, pair) = likeHim.map_or((Viewer::Nobody, truth), |(other, own)| (Viewer::Player(other), own));
            let mut pair = pair.copy();
            renewOwn(*player, &mut pair, truth, &mut pf.m_known.apart(*player, other).into_iter());
            *own = Some(pair)
        });
        for (asked, own) in made {
            let at = self.views.partition_point(|view| view.asked.0.0 <= asked.0.0);
            self.views.insert(at, View { asked, own })
        }
        let views = self.views.iter_mut().enumerate().filter_map(|(i, view)| Some((IS_VIEW + 2 * i as u32, view.own.as_mut()?)));
        for (number, pair) in self.grounds.iter_mut().enumerate().map(|(i, pair)| (2 * i as u32, pair)).chain(views) {
            for (ground, number) in [(&mut pair.alone, number), (&mut pair.crowd, number + 1)] {
                self.unprepared.extend(ground.newTiles.drain(..).map(|tile| (number, tile)))
            }
        }
        true
    }
    /// Only these views stay, and only these players need grounds of their own.
    pub fn keepViews(&mut self, isKept: impl Fn(u8, Kind) -> bool, hasOwn: impl Fn(u8) -> bool) {
        self.views.retain(|view| isKept(view.asked.0.0, view.asked.0.1));
        self.views.iter_mut().filter(|view| !hasOwn(view.asked.0.0)).for_each(|view| view.own = None);
        self.unprepared.retain(|(ground, _)| ground & IS_VIEW == 0)
    }
    /// Where the memory is: what, and how many bytes
    pub fn room(&self) -> Vec<(&'static str, usize)> {
        let own = self.views.iter().filter_map(|view| view.own.as_ref());
        let grounds: Vec<&Ground> = self.grounds.iter().chain(own).flat_map(|pair| [&pair.alone, &pair.crowd]).collect();
        let plots: BTreeSet<*const Plot> = grounds.iter().flat_map(|ground| &ground.plots).map(Arc::as_ptr).collect();
        let parts: BTreeSet<*const Vec<u32>> = grounds.iter().filter_map(|ground| ground.parts.get()).map(std::ptr::from_ref).collect();
        let tiles: usize = grounds.iter().map(|ground| ground.plots.len()).sum();
        let bytes = plots.len() * size_of::<Plot>() + tiles * size_of::<usize>() + parts.len() * 4 * self.shape.gateTiles.len();
        let mut room = vec![("grounds", bytes), ("searches over gates", grounds.iter().map(|ground| ground.memory.room()).sum())];
        room.extend(self.known.room());
        room
    }
    /// For whoever comes later and has made the same grounds anew: they get the numbers that they had.
    pub fn setVersions(&mut self, kinds: &[(Kind, u32)]) {
        for (kind, version) in kinds {
            if let Some(pair) = self.grounds.iter_mut().find(|pair| pair.alone.kind == *kind) {
                (pair.alone.version, pair.crowd.version) = (*version, *version)
            }
        }
    }
    fn isTileClear(&self, cells: &Cells, tile: u32) -> bool {
        let (first, height, countX, countY) = self.shape.cellsOf(tile);
        (0..countX).all(|x| {
            (0..countY).all(|y| {
                let cell = Cell((first as i32 + x * height + y) as u32);
                cells.getType(cell) == CELL_CLEAR && !cells.getPinched(cell)
            })
        })
    }
    fn noteSites(&mut self, cells: &Cells, tile: u32, isSite: &impl Fn(ObjectID) -> bool) {
        let (first, height, countX, countY) = self.shape.cellsOf(tile);
        let mut last = ObjectID::INVALID_ID;
        for cell in (0..countX).flat_map(|x| (0..countY).map(move |y| Cell((first as i32 + x * height + y) as u32))) {
            let id = cells.getObstacleID(cell);
            if cells.getType(cell) != CELL_OBSTACLE || id == last {
                continue;
            }
            last = id;
            if !isSite(id) {
                continue;
            }
            match self.sites.iter_mut().find(|site| site.0 == id) {
                Some((_, at)) if at.contains(&tile) => {}
                Some((_, at)) => at.push(tile),
                None => self.sites.push((id, vec![tile])),
            }
        }
    }
    /// Works out what somebody will ask for, in the time that a frame leaves over: so the first order after a building does not wait for it. At most so many tiles; what comes of it is the same.
    pub fn prepare(&mut self, threads: &Threads, most: usize) {
        let of = |ground: u32| {
            let at = (ground & !IS_VIEW) as usize >> 1;
            let pair = if ground & IS_VIEW == 0 { Some(&self.grounds[at]) } else { self.views[at].own.as_ref() };
            pair.map(|pair| if ground & 1 == 0 { &pair.alone } else { &pair.crowd })
        };
        let mut next = Vec::new();
        while next.len() < most
            && let Some((ground, tile)) = self.unprepared.pop_front()
        {
            if let Some(ground) = of(ground).filter(|ground| !ground.isReady(tile)) {
                next.push((ground, tile))
            }
        }
        threads.run(next.len(), |i| {
            next[i].0.between(&self.shape, next[i].1);
        })
    }
    /// What may be forgotten since nobody has asked for it for a while: it is worked out again when somebody does.
    pub fn forget(&mut self) {
        let views = self.views.iter_mut().filter_map(|view| view.own.as_mut());
        for pair in self.grounds.iter_mut().chain(views) {
            for ground in [&mut pair.alone, &mut pair.crowd] {
                ground.memory.forget()
            }
        }
    }
}
impl Shape {
    /// Not one of a wall, which has no sheet
    fn isIn(&self, cell: u32) -> bool {
        self.sheetOf(cell).firstCell + (self.sheetOf(cell).width * self.sheetOf(cell).height) as u32 > cell
    }
}
/// A mark that somebody has asked, for what may be forgotten
pub fn note(asked: &AtomicU32, frame: u32) {
    if asked.load(Relaxed) != frame {
        asked.store(frame, Relaxed)
    }
}
