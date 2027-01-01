//! The ground of large battles, on which `trace.rs` searches. docs/large-battles.md has the whole, and src/engine/largeground.ts is the same in TypeScript: both come to the same numbers.
//!
//! Everything here is a function of the cells of the path finder alone. It is made anew where they have changed, by `LargeMap::renew`, at moments of the frame that are the same everywhere; in between everybody reads it. What a tile knows of
//! its gates is worked out when somebody asks for the first time, on whatever thread: it comes to the same.

use crate::gates::Memory;
use crate::tile::{Fields, Known, TileFields};
use enums::*;
use fields::fields;
use math::basetype::IRegion2D;
use paths::{CELL_CLEAR, CELL_CLIFF, CELL_OBSTACLE, Cell, Cells, Pathfinder, validLocomotorSurfacesForCellType};
use std::sync::atomic::{AtomicU32, Ordering::Relaxed};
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
    fn tile(&self, x: i32, y: i32) -> (u32, u8) {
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
#[derive(Clone, Default, PartialEq)]
pub struct Shape {
    pub sheets: Vec<Sheet>,
    tiles: Vec<Tile>,
}
impl Shape {
    fn of(pf: &Pathfinder) -> Shape {
        let mut shape = Shape::default();
        let extent = pf.m_cells.m_extent;
        shape.add(PathfindLayerEnum::LAYER_GROUND, 0, (extent.lo.x, extent.lo.y), (extent.hi.x - extent.lo.x + 1, extent.hi.y - extent.lo.y + 1));
        for layer in &pf.m_layers[PathfindLayerEnum::LAYER_GROUND.0 as usize + 1..PathfindLayerEnum::LAYER_LAST.0 as usize] {
            if !layer.isUnused() && layer.m_width * layer.m_height > 0 {
                shape.add(layer.m_layer, layer.m_first, (layer.m_xOrigin, layer.m_yOrigin), (layer.m_width, layer.m_height))
            }
        }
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
    /// The next one along x and the next one along y, if there are
    fn nextTiles(&self, tile: u32) -> [Option<u32>; 2] {
        let (at, sheet) = (self.tiles[tile as usize], self.sheetOfTile(tile));
        [((at.x >> SHIFT) + 1 < sheet.tilesX).then_some(tile + sheet.tilesY as u32), ((at.y >> SHIFT) + 1 < sheet.tilesY).then_some(tile + 1)]
    }
}

fields! {
    /// What moves over it
    #[derive(Clone, Copy, PartialEq, Eq)]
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

/// The ground for one kind of mover
pub struct Ground {
    pub kind: Kind,
    /// For each cell 0 if it is closed, otherwise 1 and what a step onto it costs more
    pub cells: Vec<u8>,
    /// What is made anew after each change gets another number.
    pub version: u32,
    /// The version in which the cells of each tile have changed last
    changedIn: Vec<u32>,
    fields: Vec<Fields>,
    kinds: Vec<u8>,
    // The gates of the border to the tile with the next x, and of the one with the next y
    gatesX: Vec<Border>,
    gatesY: Vec<Border>,
    links: Vec<Link>,

    // All gates. A gate has two sides, 0 and 1: a place each in two tiles.
    pub gateCount: usize,
    /// gate << 1 | side
    pub gateTile: Vec<u32>,
    pub gateSlot: Vec<u8>,
    /// How many cells wide each gate is
    pub gateWidth: Vec<u8>,
    /// Gates between which a way exists have the same number.
    gatePart: Vec<u32>,
    /// The gates of a tile in the order of their slots, from tileFirst[tile] on
    pub tileFirst: Vec<u32>,
    pub tileGates: Vec<u32>,
    pub memory: Memory,
}

/// For the cells of a tile and those around it: 0 if one can go there, otherwise what a step right beside it costs more
type Beside = [u8; ((TILE + 2 * MOST_RADIUS) * (TILE + 2 * MOST_RADIUS)) as usize];
/// MAX_RADIUS of `paths::Room`
const MOST_RADIUS: i32 = 2;

/// What `renew` reads: the cells, and what stands on them
pub struct Source<'a> {
    pub cells: &'a Cells,
    pub inside: IRegion2D,
    /// Buildings of which nothing stands yet
    sites: &'a [ObjectID],
    /// Of each tile: has it and have those around it nothing but clear cells?
    clear: &'a [u8],
    known: &'a Known,
}

impl Ground {
    fn new(shape: &Shape, kind: Kind, cellCount: usize) -> Ground {
        let tiles = shape.tileCount();
        Ground {
            kind,
            cells: vec![0; cellCount],
            version: 0,
            changedIn: vec![0; tiles],
            fields: (0..tiles).map(|_| Fields::Unknown).collect(),
            kinds: vec![0; tiles],
            gatesX: vec![Border::default(); tiles],
            gatesY: vec![Border::default(); tiles],
            links: Vec::new(),
            gateCount: 0,
            gateTile: Vec::new(),
            gateSlot: Vec::new(),
            gateWidth: Vec::new(),
            gatePart: Vec::new(),
            tileFirst: vec![0; tiles + 1],
            tileGates: Vec::new(),
            memory: Memory::default(),
        }
    }
    #[inline(always)]
    pub fn fields(&self, tile: u32) -> &TileFields {
        self.fields[tile as usize].get()
    }
    #[inline(always)]
    pub fn gatesOf(&self, tile: u32) -> &[u32] {
        &self.tileGates[self.tileFirst[tile as usize] as usize..self.tileFirst[tile as usize + 1] as usize]
    }
    #[inline(always)]
    pub fn partOfGate(&self, gate: u32) -> u32 {
        self.gatePart[gate as usize]
    }

    // ---- made anew

    /// Reads the cells of the path finder again where they have changed: `around` are the tiles with such cells and those beside them. `version` is what it gets if that makes a difference.
    fn renew(&mut self, shape: &Shape, from: &Source, around: &[bool], version: u32) {
        let mut changed = around.to_vec();
        let mut isSame = true;
        for (tile, changed) in changed.iter_mut().enumerate().filter(|(_, changed)| **changed) {
            *changed = self.readCells(shape, from, tile as u32);
            isSame &= !*changed
        }
        // Which tiles lead onto a bridge depends on more than the cells that a mover sees.
        if self.findLinks(shape, from.cells, &mut changed) || !isSame {
            self.renewTiles(shape, &changed, version, from.known)
        }
    }
    /// The same for a crowd, out of the ground for one alone. How wide a place is depends on what is up to NARROW cells away, which is less than a tile.
    fn renewFromBase(&mut self, shape: &Shape, base: &Ground, cells: &Cells, known: &Known) {
        if self.version == base.version {
            return;
        }
        let mut changed = vec![false; shape.tileCount()];
        for tile in 0..shape.tileCount() {
            if base.changedIn[tile] > self.version {
                shape.around(tile as u32, |tile| changed[tile as usize] = true)
            }
        }
        for (tile, changed) in changed.iter_mut().enumerate().filter(|(_, changed)| **changed) {
            *changed = self.readWidths(shape, tile as u32, base) || self.version == 0
        }
        self.findLinks(shape, cells, &mut changed);
        self.renewTiles(shape, &changed, base.version, known)
    }

    /// Writes `cells` for a tile. Returns false if they were like that already.
    fn readCells(&mut self, shape: &Shape, from: &Source, tile: u32) -> bool {
        let Kind { surfaces, radius, .. } = self.kind;
        let (at, sheet) = (shape.tiles[tile as usize], shape.sheetOfTile(tile));
        let (_, height, countX, countY) = shape.cellsOf(tile);
        let isClear = surfaces & GROUND != 0 && from.clear[tile as usize] >= if radius == 0 { CLEAR } else { CLEAR_AROUND };
        let size = TILE + 2 * radius;
        let mut beside: Beside = [0; _];
        if !isClear {
            // What lies `radius` cells beside the tile counts too.
            for x in (at.x - radius).max(0)..(at.x + countX + radius).min(sheet.width) {
                for y in (at.y - radius).max(0)..(at.y + countY + radius).min(height) {
                    let cell = Cell(sheet.cell(x, y));
                    let kind = from.cells.getType(cell);
                    let isOpen =
                        self.goesOn(kind) || kind == CELL_OBSTACLE && (self.kind.isCrusher && from.cells.isObstacleFence(cell) || self.isSite(from, cell));
                    let closed = if kind == CELL_OBSTACLE { EXTRA_AT_BUILDING } else { EXTRA_TIGHT };
                    beside[((x - at.x + radius) * size + y - at.y + radius) as usize] = if isOpen { 0 } else { closed as u8 }
                }
            }
        }
        let mut isNew = matches!(self.fields[tile as usize], Fields::Unknown);
        let mut kinds = PLAIN | OPEN;
        for x in at.x..at.x + countX {
            for y in at.y..at.y + countY {
                let cell = Cell(sheet.cell(x, y));
                let mut cost = 1;
                if !isClear {
                    let here = (x - at.x + radius) * size + y - at.y + radius;
                    let kind = from.cells.getType(cell);
                    if beside[here as usize] != 0 {
                        cost = 0
                    } else if kind == CELL_OBSTACLE && self.isSite(from, cell) {
                        cost = SITE
                    } else {
                        let mut extra = match kind {
                            CELL_CLIFF => EXTRA_CLIFF,
                            _ if from.cells.getPinched(cell) => EXTRA_PINCHED,
                            _ => 0,
                        };
                        for i in (x - radius).max(0)..=(x + radius).min(sheet.width - 1) {
                            for j in (y - radius).max(0)..=(y + radius).min(height - 1) {
                                let wall = beside[(here + (i - x) * size + j - y) as usize] as i32;
                                if wall != 0 {
                                    extra = extra.max((radius + 1 - (i - x).abs().max((j - y).abs())) * wall)
                                }
                            }
                        }
                        cost = 1 + extra as u8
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
                isNew |= std::mem::replace(&mut self.cells[cell.0 as usize], cost) != cost
            }
        }
        self.kinds[tile as usize] = kinds;
        isNew
    }
    fn goesOn(&self, cellType: u8) -> bool {
        validLocomotorSurfacesForCellType(cellType) & self.kind.surfaces & !AIR != 0
    }
    fn isSite(&self, from: &Source, cell: Cell) -> bool {
        self.kind.surfaces & GROUND != 0 && from.sites.contains(&from.cells.getObstacleID(cell))
    }

    /// Writes `cells` for a tile of a crowd's ground. Returns false if they were like that already.
    fn readWidths(&mut self, shape: &Shape, tile: u32, base: &Ground) -> bool {
        let (at, sheet) = (shape.tiles[tile as usize], shape.sheetOfTile(tile));
        let (first, height, countX, countY) = shape.cellsOf(tile);
        // For the cells of the tile: how many cells it is open there, along x or along y, whichever is less. No more than NARROW counts.
        let mut across = [NARROW as u8; TILE_CELLS];
        let isOpenAround = base.isOpenAround(shape, tile);
        if !isOpenAround {
            for x in 0..countX {
                readStretches(&base.cells, (sheet.cell(at.x + x, 0), 1, height), at.y, &mut across[(x << SHIFT) as usize..], 1)
            }
            for y in 0..countY {
                readStretches(&base.cells, (sheet.cell(0, at.y + y), height, sheet.width), at.x, &mut across[y as usize..], TILE as usize)
            }
        }
        let (mut isNew, mut kinds) = (false, PLAIN | OPEN);
        for x in 0..countX {
            for y in 0..countY {
                let cell = (first as i32 + x * height + y) as usize;
                let (cost, wide) = (base.cells[cell] as i32, across[(x << SHIFT | y) as usize] as i32);
                let dearer = if cost != 0 && wide < NARROW { roundDiv(EXTRA_NARROW * (NARROW - wide), NARROW - 1) } else { 0 };
                let now = (cost + dearer) as u8;
                kinds &= match now {
                    1 => PLAIN | OPEN,
                    0 => 0,
                    _ => OPEN,
                };
                isNew |= std::mem::replace(&mut self.cells[cell], now) != now
            }
        }
        self.kinds[tile as usize] = if isOpenAround { base.kinds[tile as usize] } else { kinds };
        isNew
    }
    /// Is no cell closed from which a row or a column of the tile could be narrow?
    fn isOpenAround(&self, shape: &Shape, tile: u32) -> bool {
        let (at, sheet) = (shape.tiles[tile as usize], shape.sheetOfTile(tile));
        // The last tile may have fewer cells, and behind them the map ends.
        if at.x == 0 || at.y == 0 || at.x + 2 * TILE > sheet.width || at.y + 2 * TILE > sheet.height {
            return false;
        }
        let (tile, next) = (tile as usize, sheet.tilesY as usize);
        self.kinds[tile] & self.kinds[tile - 1] & self.kinds[tile + 1] & self.kinds[tile - next] & self.kinds[tile + next] & OPEN != 0
    }

    fn renewTiles(&mut self, shape: &Shape, changed: &[bool], version: u32, known: &Known) {
        let mut again = changed.to_vec();
        for tile in 0..shape.tileCount() {
            for (isNextY, next) in shape.nextTiles(tile as u32).into_iter().enumerate() {
                let Some(next) = next.filter(|next| changed[tile] || changed[*next as usize]) else { continue };
                let gates = self.findGates(shape, tile as u32, next, isNextY == 0);
                let old = if isNextY == 0 { &mut self.gatesX[tile] } else { &mut self.gatesY[tile] };
                if *old != gates {
                    *old = gates;
                    (again[tile], again[next as usize]) = (true, true)
                }
            }
        }
        self.countGates(shape);
        for tile in (0..shape.tileCount()).filter(|tile| again[*tile]) {
            self.fields[tile] = self.makeFields(shape, tile as u32, known)
        }
        self.connectGates();
        self.version = version;
        self.memory = Memory::default();
        for tile in (0..shape.tileCount()).filter(|tile| changed[*tile]) {
            self.changedIn[tile] = version
        }
    }

    /// Where the map's cells lead onto a bridge. Returns true if that has changed, and marks the tiles.
    fn findLinks(&mut self, shape: &Shape, cells: &Cells, changed: &mut [bool]) -> bool {
        let mut all = Vec::new();
        let map = &shape.sheets[0];
        for bridge in &shape.sheets[1..] {
            let mut links = Vec::new();
            for x in 0..bridge.width {
                for y in 0..bridge.height {
                    let cell = bridge.cell(x, y);
                    let (mapX, mapY) = (x + bridge.x - map.x, y + bridge.y - map.y);
                    let mapCell = map.cell(mapX, mapY);
                    let leads = |from: u32, to: PathfindLayerEnum| cells.getConnectLayer(Cell(from)) as i32 == to.0 && self.cells[from as usize] != 0;
                    if leads(cell, PathfindLayerEnum::LAYER_GROUND) && leads(mapCell, bridge.layer) {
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
        if all == self.links {
            return false;
        }
        for link in self.links.iter().chain(&all) {
            (changed[link.tile as usize], changed[link.otherTile as usize]) = (true, true)
        }
        self.links = all;
        true
    }
    fn findGates(&self, shape: &Shape, tile: u32, other: u32, isNextX: bool) -> Border {
        let (_, height, countX, countY) = shape.cellsOf(tile);
        let length = if isNextX { countY } else { countX };
        if length == TILE && self.kinds[tile as usize] & self.kinds[other as usize] & PLAIN != 0 {
            return OPEN_BORDER;
        }
        // What the step onto both cells costs, or 0
        let mut cost = [0i32; TILE as usize + 1];
        let step = if isNextX { 1 } else { height };
        let (here, there) = (shape.cellOf(tile, if isNextX { 15 << 4 } else { 15 }) as i32, shape.cellOf(other, 0) as i32);
        for at in 0..length {
            let (a, b) = (self.cells[(here + at * step) as usize] as i32, self.cells[(there + at * step) as usize] as i32);
            cost[at as usize] = if a != 0 && b != 0 { a + b } else { 0 }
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
    fn countGates(&mut self, shape: &Shape) {
        let tiles = shape.tileCount();
        let (mut firstX, mut firstY) = (vec![0u32; tiles], vec![0u32; tiles]);
        self.gateWidth.clear();
        for tile in 0..tiles {
            firstX[tile] = self.gateWidth.len() as u32;
            self.gateWidth.extend(self.gatesX[tile].all().iter().map(|gate| gate >> 4));
            firstY[tile] = self.gateWidth.len() as u32;
            self.gateWidth.extend(self.gatesY[tile].all().iter().map(|gate| gate >> 4))
        }
        let count = self.gateWidth.len() as u32;
        self.gateCount = count as usize + self.links.len();
        self.gateWidth.resize(self.gateCount, GATE_CELLS as u8);
        self.gateTile = vec![0; self.gateCount * 2];
        self.gateSlot = vec![0; self.gateCount * 2];
        self.tileGates.clear();
        self.tileGates.reserve(self.gateCount * 2);
        for tile in 0..tiles {
            let first = self.tileGates.len() as u32;
            self.tileFirst[tile] = first;
            let mut add = |from: u32, many: u8, side: u32| {
                for gate in from..from + many as u32 {
                    self.gateTile[(gate << 1 | side) as usize] = tile as u32;
                    self.gateSlot[(gate << 1 | side) as usize] = (self.tileGates.len() as u32 - first) as u8;
                    self.tileGates.push(gate)
                }
            };
            let (at, tilesY) = (shape.tiles[tile], shape.sheetOfTile(tile as u32).tilesY as usize);
            if at.x > 0 {
                add(firstX[tile - tilesY], self.gatesX[tile - tilesY].count, 1)
            }
            add(firstX[tile], self.gatesX[tile].count, 0);
            if at.y > 0 {
                add(firstY[tile - 1], self.gatesY[tile - 1].count, 1)
            }
            add(firstY[tile], self.gatesY[tile].count, 0);
            for (i, link) in self.links.iter().enumerate() {
                if link.tile == tile as u32 || link.otherTile == tile as u32 {
                    add(count + i as u32, 1, (link.tile != tile as u32) as u32)
                }
            }
        }
        self.tileFirst[tiles] = self.tileGates.len() as u32
    }
    /// The places of the gates of a tile, in the order in which `countGates` gives them their slots
    fn placesOf(&self, shape: &Shape, tile: u32) -> Vec<u8> {
        let (at, tilesY, t) = (shape.tiles[tile as usize], shape.sheetOfTile(tile).tilesY as usize, tile as usize);
        let mut places = Vec::new();
        if at.x > 0 {
            places.extend(self.gatesX[t - tilesY].all().iter().map(|gate| gate & 15))
        }
        places.extend(self.gatesX[t].all().iter().map(|gate| 15 << 4 | gate & 15));
        if at.y > 0 {
            places.extend(self.gatesY[t - 1].all().iter().map(|gate| (gate & 15) << 4))
        }
        places.extend(self.gatesY[t].all().iter().map(|gate| (gate & 15) << 4 | 15));
        for link in &self.links {
            if link.tile == tile {
                places.push(link.place)
            } else if link.otherTile == tile {
                places.push(link.otherPlace)
            }
        }
        places
    }
    fn makeFields(&self, shape: &Shape, tile: u32, known: &Known) -> Fields {
        let gates = self.placesOf(shape, tile);
        // Most tiles have nothing in them and nothing beside them, and are all the same.
        if gates.is_empty() {
            Fields::Closed
        } else if self.kinds[tile as usize] & PLAIN != 0 && gates == OPEN_GATES {
            Fields::Open
        } else {
            Fields::Own(known.fields(gates, &self.pad(shape, tile)))
        }
    }
    /// The cells of a tile, with a closed border around them
    pub fn pad(&self, shape: &Shape, tile: u32) -> Padded {
        let (first, height, countX, countY) = shape.cellsOf(tile);
        let mut padded = [0; _];
        for x in 0..countX {
            let (from, to) = ((first as i32 + x * height) as usize, (x as usize + 1) * PADDED + 1);
            padded[to..to + countY as usize].copy_from_slice(&self.cells[from..from + countY as usize])
        }
        padded
    }
    /// Finds out which gates hang together.
    fn connectGates(&mut self) {
        let mut part: Vec<u32> = (0..self.gateCount as u32).collect();
        fn root(part: &mut [u32], mut gate: u32) -> u32 {
            while part[gate as usize] != gate {
                part[gate as usize] = part[part[gate as usize] as usize];
                gate = part[gate as usize]
            }
            gate
        }
        for (tile, fields) in self.fields.iter().enumerate() {
            let first = self.tileFirst[tile] as usize;
            for (slot, with) in fields.get().part.iter().enumerate().skip(1) {
                if *with as usize != slot {
                    let a = root(&mut part, self.tileGates[first + slot]);
                    let b = root(&mut part, self.tileGates[first + *with as usize]);
                    part[a.max(b) as usize] = a.min(b)
                }
            }
        }
        for gate in 0..self.gateCount as u32 {
            part[gate as usize] = root(&mut part, gate)
        }
        self.gatePart = part
    }
}

/// The cells of a tile with a closed border around them
pub const PADDED: usize = TILE as usize + 2;
pub type Padded = [u8; PADDED * PADDED];

/// To the nearest whole number, half upwards
fn roundDiv(a: i32, b: i32) -> i32 {
    (2 * a + b) / (2 * b)
}
/// Goes along a row or a column of a sheet, which begins with the cell `first`, goes on in steps of `step` and has `count` cells. Writes how long the open stretches are in which the TILE cells from `from` on lie.
fn readStretches(cells: &[u8], (first, step, count): (u32, i32, i32), from: i32, to: &mut [u8], toStep: usize) {
    let isOpen = |at: i32| cells[(first as i32 + at * step) as usize] != 0;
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

/// The ground for one alone, and the one for a crowd, to which a narrow place is dearer than a way around it
pub struct Pair {
    pub alone: Ground,
    pub crowd: Ground,
}

/// The cells of the path finder as tiles, and the grounds of all kinds of movers that somebody has asked for
#[derive(Default)]
pub struct LargeMap {
    pub shape: Shape,
    grounds: Vec<Pair>,
    /// Of each tile whether all its cells are clear, as most are, and all around it
    clear: Vec<u8>,
    /// The part of the map where one plays
    inside: IRegion2D,
    /// Buildings of which nothing stands yet, and where they are: when something does, the ground is another one.
    sites: Vec<(ObjectID, Vec<u32>)>,
    known: Known,
    /// How far `prepare` has come
    prepared: usize,
}
impl LargeMap {
    /// The ground as this kind of mover sees it, if it is there.
    pub fn find(&self, kind: Kind) -> Option<usize> {
        self.grounds.iter().position(|pair| pair.alone.kind == kind)
    }
    pub fn at(&self, ground: usize) -> &Pair {
        &self.grounds[ground]
    }
    /// Has it to be told apart whether somebody may leave the part of the map where one plays?
    pub fn hasOutside(&self, pf: &Pathfinder) -> bool {
        let (inside, all) = (&self.inside, &pf.m_cells.m_extent);
        inside.lo.x > all.lo.x || inside.lo.y > all.lo.y || inside.hi.x < all.hi.x || inside.hi.y < all.hi.y
    }
    pub fn count(&self) -> usize {
        self.grounds.len()
    }
    pub fn kinds(&self) -> Vec<(Kind, u32)> {
        self.grounds.iter().map(|pair| (pair.alone.kind, pair.alone.version)).collect()
    }

    /// Makes everything anew that is another than it was, and the grounds that are wanted beside it. `touched` are the cells that have changed, a bit for each sixteen of them. Returns whether any ground is another one.
    pub fn renew(&mut self, pf: &Pathfinder, threads: &Threads, touched: &mut [u64], version: u32, wanted: &[Kind], isSite: impl Fn(ObjectID) -> bool) -> bool {
        let cells = &pf.m_cells;
        // As in most frames. Of a new map every cell is another one.
        let isSame = touched.iter().all(|bits| *bits == 0) && self.sites.iter().all(|(id, _)| isSite(*id)) && self.inside == pf.m_logicalExtent;
        if isSame && self.shape.tileCount() > 0 && wanted.iter().all(|kind| self.find(*kind).is_some()) {
            return false;
        }
        let shape = Shape::of(pf);
        let isNewMap = shape != self.shape;
        if isNewMap {
            *self = LargeMap { shape, ..Default::default() }
        }
        let tiles = self.shape.tileCount();
        let mut changed = vec![isNewMap; tiles];
        self.clear.resize(tiles, 0);
        for (word, bits) in touched.iter_mut().enumerate() {
            let mut left = std::mem::take(bits);
            while left != 0 {
                let first = ((word * 64) as u32 + left.trailing_zeros()) << 4;
                left &= left - 1;
                // They may lie in two tiles, or those of a bridge's in more.
                for cell in (first..first + 16).filter(|cell| (*cell as usize) < cells.len()) {
                    if self.shape.isIn(cell) {
                        changed[self.shape.tileOf(cell).0 as usize] = true
                    }
                }
            }
        }
        self.sites.retain(|(id, at)| {
            let isStill = isSite(*id);
            if !isStill {
                at.iter().for_each(|tile| changed[*tile as usize] = true)
            }
            isStill
        });
        if self.inside != pf.m_logicalExtent {
            self.inside = pf.m_logicalExtent;
            self.grounds.retain(|pair| !pair.alone.kind.isInside)
        }
        let before = self.grounds.len();
        for kind in wanted {
            if self.find(*kind).is_none() {
                let new = || Ground::new(&self.shape, *kind, cells.len());
                self.grounds.push(Pair { alone: new(), crowd: new() })
            }
        }
        let hasChanged = changed.contains(&true);
        if !hasChanged && before == self.grounds.len() {
            return false;
        }
        self.prepared = 0;
        self.known.forget();
        for tile in (0..tiles).filter(|tile| changed[*tile]) {
            self.noteSites(cells, tile as u32, &isSite);
            self.clear[tile] = if self.isTileClear(cells, tile as u32) { CLEAR } else { NOT_CLEAR }
        }
        // A wall makes the cells near it dear, in the next tile too.
        let mut around = vec![false; tiles];
        for tile in (0..tiles).filter(|tile| changed[*tile]) {
            self.shape.around(tile as u32, |tile| around[tile as usize] = true)
        }
        for (tile, isAround) in around.iter().enumerate() {
            if !isAround || self.clear[tile] == NOT_CLEAR {
                continue;
            }
            let mut isClear = true;
            self.shape.around(tile as u32, |tile| isClear &= self.clear[tile as usize] != NOT_CLEAR);
            self.clear[tile] = if isClear { CLEAR_AROUND } else { CLEAR }
        }
        let all = vec![true; tiles];
        let sites: Vec<ObjectID> = self.sites.iter().map(|(id, _)| *id).collect();
        let (shape, from) = (&self.shape, Source { cells, inside: self.inside, sites: &sites, clear: &self.clear, known: &self.known });
        let known = &self.known;
        threads.each(&mut self.grounds[..], 1, |i, pair| {
            let Pair { alone, crowd } = &mut pair[0];
            alone.renew(shape, &from, if i < before { &around } else { &all }, version);
            crowd.renewFromBase(shape, alone, cells, known)
        });
        true
    }
    /// For whoever comes later and has made the same grounds anew: they get the numbers that they had.
    pub fn setVersions(&mut self, kinds: &[(Kind, u32)]) {
        for (kind, version) in kinds {
            if let Some(at) = self.find(*kind) {
                (self.grounds[at].alone.version, self.grounds[at].crowd.version) = (*version, *version)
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
        let tiles = self.shape.tileCount();
        let count = self.grounds.len() * 2 * tiles;
        let at = |i: usize| {
            let pair = &self.grounds[i / (2 * tiles)];
            (if i / tiles % 2 == 0 { &pair.alone } else { &pair.crowd }, (i % tiles) as u32)
        };
        let mut next = Vec::new();
        while self.prepared < count && next.len() < most {
            let (ground, tile) = at(self.prepared);
            if !ground.isReady(tile) {
                next.push(self.prepared)
            }
            self.prepared += 1
        }
        threads.run(next.len(), |i| {
            let (ground, tile) = at(next[i]);
            ground.between(&self.shape, tile);
        })
    }
    /// What may be forgotten since nobody has asked for it for a while: it is worked out again when somebody does.
    pub fn forget(&mut self) {
        for pair in &mut self.grounds {
            for ground in [&mut pair.alone, &mut pair.crowd] {
                let gates = ground.gateCount;
                ground.memory.forget(gates)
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
