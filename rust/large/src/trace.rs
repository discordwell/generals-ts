//! Searches over the ground of `ground.rs`, from cell to cell. docs/large-battles.md has the whole, and src/engine/largetrace.ts is the same in TypeScript.

use crate::flow::Waits;
use crate::gates::{ENDLESS, GOAL_SHIFT, GateWays, Goal};
use crate::ground::{Ground, SHIFT, SITE, STEP_DIAGONAL, STEP_STRAIGHT, STEP_X, STEP_Y, Shape, Sheet, TILE};
use crate::tile::{FAR, HERE};
use enums::ObjectID;
use paths::{Cell, Cells, UNIT_PRESENT_FIXED};
use std::cell::RefCell;
use std::sync::Arc;

/// Up to here a way is searched cell by cell, in the square around both ends and so many cells more.
pub const NEAR: i32 = 24;
const MARGIN: i32 = 16;
const WINDOW: i32 = NEAR + 2 * MARGIN + 1;
const WINDOW_CELLS: usize = (WINDOW * WINDOW) as usize;
/// More than one step can cost
const RING: usize = 256;
const NONE: u32 = u32::MAX;
/// What a cell costs more where somebody stands
pub const EXTRA_UNIT: u8 = 40;
/// No step
const TO_THE_END: i32 = i32::MAX;

/// The cells of the way that was found last, and what it costs up to each of them
#[derive(Default)]
pub struct Trace {
    pub cells: Vec<u32>,
    pub costs: Vec<i32>,
    // A part of it while another one is searched
    aside: Vec<u32>,
    asideCosts: Vec<i32>,
}
impl Trace {
    pub fn len(&self) -> usize {
        self.cells.len()
    }
    pub fn clear(&mut self) {
        self.cells.clear();
        self.costs.clear()
    }
    pub fn truncate(&mut self, count: usize) {
        self.cells.truncate(count);
        self.costs.truncate(count)
    }
    pub fn end(&self) -> u32 {
        self.cells[self.cells.len() - 1]
    }
    #[inline(always)]
    fn put(&mut self, cell: u32, cost: i32) {
        self.cells.push(cell);
        self.costs.push(cost)
    }
    pub fn putAside(&mut self, first: usize, end: usize) {
        self.aside.clear();
        self.asideCosts.clear();
        self.aside.extend_from_slice(&self.cells[first..end]);
        self.asideCosts.extend_from_slice(&self.costs[first..end])
    }
    /// Puts the part that lies aside in front of the trace, which begins with its last cell, or behind it, where its first cell is the last of the trace.
    pub fn join(&mut self, isInFront: bool) {
        if isInFront {
            let more = self.aside.len() - 1;
            let cost = self.asideCosts[more];
            self.costs.iter_mut().for_each(|it| *it += cost);
            self.cells.splice(0..0, self.aside[..more].iter().copied());
            self.costs.splice(0..0, self.asideCosts[..more].iter().copied());
        } else {
            let cost = self.costs[self.costs.len() - 1] - self.asideCosts[0];
            self.cells.extend_from_slice(&self.aside[1..]);
            self.costs.extend(self.asideCosts[1..].iter().map(|it| it + cost))
        }
    }
}

/// Cells that are dearer for one search, since somebody stands there: a bit for each
#[derive(Default)]
struct Noted {
    bits: Vec<u64>,
    words: Vec<u32>,
}
impl Noted {
    #[inline(always)]
    fn has(&self, cell: u32) -> bool {
        self.bits[(cell >> 6) as usize] >> (cell & 63) & 1 != 0
    }
    /// So many cells, one after the other, fewer than 64
    fn add(&mut self, first: u32, count: u32) {
        let bits = ((1u128 << count) - 1) << (first & 63);
        for (at, bits) in [(first >> 6, bits as u64), ((first >> 6) + 1, (bits >> 64) as u64)] {
            if bits != 0 {
                let word = &mut self.bits[at as usize];
                if *word == 0 {
                    self.words.push(at)
                }
                *word |= bits
            }
        }
    }
    fn clear(&mut self) {
        self.words.drain(..).for_each(|word| self.bits[word as usize] = 0)
    }
}

/// What one thread needs to search. It keeps its memory.
pub struct Desk {
    pub trace: Trace,
    noted: Noted,
    back: Vec<u32>,
    // The window of the search cell by cell
    windowCost: Box<[i32; WINDOW_CELLS]>,
    windowStep: Box<[u8; WINDOW_CELLS]>,
    windowDone: Box<[bool; WINDOW_CELLS]>,
    /// What lies there: the ground's own cells, side by side
    windowGround: Box<[u8; WINDOW_CELLS]>,
    ringFirst: Box<[u32; RING]>,
    /// The place in the window, and the next one in its list
    entries: Vec<(u32, u32)>,
    /// The corners of the way that is pulled taut: places of one sheet
    pub corners: Vec<(i32, i32)>,
    /// The gates through which the last way goes, when it was asked to be counted
    pub gates: Vec<u32>,
    /// How many cells such searches have looked at, for the queue: a function of the game alone, unlike what is remembered already
    pub work: u32,
}
impl Default for Desk {
    fn default() -> Desk {
        Desk {
            trace: Trace::default(),
            noted: Noted::default(),
            back: Vec::new(),
            windowCost: Box::new([0; WINDOW_CELLS]),
            windowStep: Box::new([0; WINDOW_CELLS]),
            windowDone: Box::new([false; WINDOW_CELLS]),
            windowGround: Box::new([0; WINDOW_CELLS]),
            ringFirst: Box::new([NONE; RING]),
            entries: Vec::new(),
            corners: Vec::new(),
            gates: Vec::new(),
            work: 0,
        }
    }
}
thread_local! {
    static DESK: RefCell<Desk> = RefCell::default();
}
/// With the desk of this thread
pub fn withDesk<R>(does: impl FnOnce(&mut Desk) -> R) -> R {
    DESK.with_borrow_mut(does)
}

/// A ground, and the desk on which one searches over it
pub struct Search<'a> {
    pub shape: &'a Shape,
    pub ground: &'a Ground,
    pub frame: u32,
    pub desk: &'a mut Desk,
}

pub fn isOpenForNew(cost: u8) -> bool {
    cost != 0 && cost < SITE
}
/// What a step between two cells costs without what they are
fn stepsOf(dx: i32, dy: i32) -> i32 {
    let (dx, dy) = (dx.abs(), dy.abs());
    STEP_STRAIGHT * dx.max(dy) + (STEP_DIAGONAL - STEP_STRAIGHT) * dx.min(dy)
}

impl<'a> Search<'a> {
    /// The same on another ground
    pub fn on<'b>(&'b mut self, ground: &'b Ground) -> Search<'b> {
        Search { shape: self.shape, ground, frame: self.frame, desk: &mut *self.desk }
    }
    /// What a step onto a cell costs more, and 1; 0 if it is closed. With those who stand there, while they are noted.
    #[inline(always)]
    pub fn costOf(&self, cell: u32) -> u8 {
        self.withUnits(cell, self.ground.costOf(self.shape, cell))
    }
    #[inline(always)]
    fn withUnits(&self, cell: u32, cost: u8) -> u8 {
        if self.desk.noted.words.is_empty() { cost } else { self.withNoted(cell, cost) }
    }
    /// What is closed stays so, and what is very dear already gets no dearer.
    #[inline(always)]
    fn withNoted(&self, cell: u32, cost: u8) -> u8 {
        if cost != 0 && cost <= EXTRA_UNIT + 1 && self.desk.noted.has(cell) { cost + EXTRA_UNIT + 1 } else { cost }
    }
    #[inline(always)]
    pub fn isOpen(&self, cell: u32) -> bool {
        self.ground.costOf(self.shape, cell) != 0
    }
    /// Open also for who is not on his way yet
    pub fn isOpenForNew(&self, cell: u32) -> bool {
        isOpenForNew(self.ground.costOf(self.shape, cell))
    }

    /// The first slot whose gate can be reached from a place in the tile
    fn slotFrom(&self, tile: u32, place: u8) -> Option<u8> {
        let cost = &self.ground.ways(tile).cost;
        (0..cost.len() >> 8).find(|slot| cost[slot << 8 | place as usize] != FAR).map(|slot| slot as u8)
    }
    /// Two cells have the same number here if a way leads from one to the other. None: no way leads out of the tile.
    pub fn partOf(&self, cell: u32) -> Option<u32> {
        if !self.isOpen(cell) {
            return None;
        }
        let (tile, place) = self.shape.tileOf(cell);
        self.slotFrom(tile, place).map(|slot| self.ground.partOfGate(self.ground.gatesOf(tile)[slot as usize]))
    }

    /// The square of goals to which this one belongs. None if no way leads out of its tile.
    fn goalOf(&self, goal: u32, shift: u8) -> Option<Goal> {
        let (tile, place) = self.shape.tileOf(goal);
        let slot = self.slotFrom(tile, place)?;
        let (x, y) = (place as u32 >> 4, place as u32 & 15);
        let square = ((x >> shift) * 2 + (y >> shift)) as u8;
        Some(Goal { tile, square, shift, slot, middle: self.middleOf(tile, place, slot, shift) })
    }
    /// For all goals of the square around `place`: the cell nearest to its middle that hangs together with them
    fn middleOf(&self, tile: u32, place: u8, slot: u8, shift: u8) -> u8 {
        let size = 1i32 << shift;
        let (fromX, fromY) = ((place >> 4) as i32 & !(size - 1), (place & 15) as i32 & !(size - 1));
        let cost = &self.ground.ways(tile).cost;
        let (mut best, mut bestDistance) = (place, ENDLESS);
        for x in fromX..fromX + size {
            for y in fromY..fromY + size {
                let (dx, dy) = (2 * (x - fromX) + 1 - size, 2 * (y - fromY) + 1 - size);
                let at = (x << 4 | y) as u8;
                if dx * dx + dy * dy < bestDistance && cost[(slot as usize) << 8 | at as usize] != FAR && self.slotFrom(tile, at) == Some(slot) {
                    (best, bestDistance) = (at, dx * dx + dy * dy)
                }
            }
        }
        best
    }
    /// The ways of the gates to the part of the map where the goal lies, at least from those of the tile `from`
    fn gateWays(&self, goal: Goal, from: u32, waits: Option<&Waits>) -> Arc<GateWays> {
        match waits {
            Some(waits) => waits.memory.ways(self.ground, self.shape, goal, from, self.frame, Some(&waits.waits)),
            None => self.ground.memory.ways(self.ground, self.shape, goal, from, self.frame, None),
        }
    }
    /// The gate through which a way leaves the tile, as a slot, and what it costs from here
    fn firstGate(&self, ways: &GateWays, tile: u32, place: u8) -> Option<(u8, i32)> {
        let cost = &self.ground.ways(tile).cost;
        let (mut best, mut bestCost) = (None, ENDLESS);
        for (slot, gate) in self.ground.gatesOf(tile).iter().enumerate() {
            let (here, there) = (cost[slot << 8 | place as usize], ways.cost(*gate));
            if here != FAR && there != ENDLESS && here as i32 + there < bestCost {
                bestCost = here as i32 + there;
                best = Some((slot as u8, bestCost))
            }
        }
        best
    }

    /// Goes from a place of a tile to one of its gates and writes the cells into the trace, without the first one. Returns what the trace costs then.
    fn follow(&mut self, tile: u32, slot: u8, mut place: u8, mut all: i32) -> i32 {
        let (ground, height) = (self.ground, self.shape.heightAt(tile));
        let (step, cells) = (&ground.ways(tile).step, &ground.plot(tile).cells);
        let mut cell = self.shape.cellOf(tile, place) as i32;
        loop {
            let i = step[(slot as usize) << 8 | place as usize];
            if i == HERE {
                return all;
            }
            let (x, y) = (STEP_X[i as usize], STEP_Y[i as usize]);
            place = (place as i32 + (x << 4) + y) as u8;
            cell += x * height + y;
            all += if i < 4 { STEP_STRAIGHT } else { STEP_DIAGONAL } + cells[place as usize] as i32 - 1;
            self.desk.trace.put(cell as u32, all)
        }
    }
    /// Writes the way over the gates into the trace, and into `gates` through which ones it goes.
    fn traceGates(&mut self, start: u32, goal: u32, shift: u8, waits: Option<&Waits>) -> bool {
        let (ground, shape) = (self.ground, self.shape);
        let Some(square) = self.goalOf(goal, shift) else { return false };
        let (mut tile, mut place) = shape.tileOf(start);
        let ways = self.gateWays(square, tile, waits);
        let Some((mut slot, _)) = self.firstGate(&ways, tile, place) else { return false };
        self.desk.trace.clear();
        self.desk.trace.put(start, 0);
        let mut all = 0;
        loop {
            all = self.follow(tile, slot, place, all);
            let gate = ground.gatesOf(tile)[slot as usize];
            self.desk.gates.push(gate);
            let side = ways.side(gate);
            if ground.gateTile(gate, side) != tile {
                // To the other side
                (tile, slot) = (ground.gateTile(gate, side), ground.gateSlot(gate, side));
                let place = ground.fields(tile).gate[slot as usize];
                all += STEP_STRAIGHT + ground.plot(tile).cells[place as usize] as i32 - 1;
                self.desk.trace.put(shape.cellOf(tile, place), all)
            }
            place = ground.fields(tile).gate[slot as usize];
            let Some(next) = ways.next(gate) else { break };
            slot = ground.gateSlot(next, (ground.gateTile(next, 0) != tile) as u32)
        }
        // The last part is the way from the goal to this gate, backwards.
        let first = self.desk.trace.len();
        self.follow(tile, slot, shape.tileOf(goal).1, 0);
        if self.desk.trace.len() > first {
            // Without the cell of the gate, which stands there already, and with the goal
            let Desk { trace, back, .. } = &mut *self.desk;
            back.clear();
            back.push(goal);
            back.extend_from_slice(&trace.cells[first..trace.len() - 1]);
            trace.truncate(first);
            let height = shape.heightAt(tile) as u32;
            let mut last = trace.end();
            for &cell in back.iter().rev() {
                let step = cell.abs_diff(last);
                all += if step == 1 || step == height { STEP_STRAIGHT } else { STEP_DIAGONAL } + ground.costOf(shape, cell) as i32 - 1;
                trace.put(cell, all);
                last = cell
            }
        }
        true
    }

    /// Writes the shortest way between two cells of a sheet that are not further apart than NEAR into the trace, if one lies in the window around them.
    pub fn traceNear(&mut self, start: u32, goal: u32) -> bool {
        let sheet = self.shape.sheetOf(start);
        let ((startX, startY), (goalX, goalY)) = (sheet.xy(start), sheet.xy(goal));
        let lo = (startX.min(goalX) - MARGIN, startY.min(goalY) - MARGIN);
        let hi = (startX.max(goalX) + MARGIN, startY.max(goalY) + MARGIN);
        let chosen = self.searchWindow(sheet, start, lo, hi, Some((goalX, goalY)), |_, cell, _| cell.is_some_and(|(cell, _)| cell == goal).then_some(goal));
        chosen.is_some_and(|chosen| self.traceBack(sheet, start, chosen, lo))
    }
    /// Writes the way to a cell in the window around the start into the trace, if one is chosen. `choose` is asked for each cell in the order of what it costs to get there, and at last with None when there are no more. It answers with the cell
    /// where the way should end, one that it was asked for, and is told the cell's place in the sheet too.
    pub fn traceTo(&mut self, start: u32, choose: impl FnMut(&Search, Option<(u32, (i32, i32))>, i32) -> Option<u32>) -> bool {
        let sheet = self.shape.sheetOf(start);
        let (x, y) = sheet.xy(start);
        let (lo, hi) = ((x - (WINDOW >> 1), y - (WINDOW >> 1)), (x + (WINDOW >> 1), y + (WINDOW >> 1)));
        let chosen = self.searchWindow(sheet, start, lo, hi, None, choose);
        chosen.is_some_and(|chosen| self.traceBack(sheet, start, chosen, lo))
    }
    /// From a cell to the goal, or if there is none to the one that is chosen, inside of these places of the sheet
    fn searchWindow(
        &mut self,
        sheet: &Sheet,
        start: u32,
        lo: (i32, i32),
        hi: (i32, i32),
        goal: Option<(i32, i32)>,
        mut choose: impl FnMut(&Search, Option<(u32, (i32, i32))>, i32) -> Option<u32>,
    ) -> Option<u32> {
        let height = sheet.height;
        let (loX, loY) = (lo.0.max(0), lo.1.max(0));
        let (sizeX, sizeY) = (hi.0.min(sheet.width - 1) - loX + 1, hi.1.min(height - 1) - loY + 1);
        let used = (sizeX * WINDOW) as usize;
        self.desk.windowCost[..used].fill(ENDLESS);
        self.desk.windowDone[..used].fill(false);
        self.ground.copyCells(sheet, (loX, loY), (sizeX, sizeY), &mut self.desk.windowGround[..], WINDOW as usize);
        self.desk.entries.clear();
        let mut waiting = 0;
        let toGoal = |x: i32, y: i32| goal.map_or(0, |(goalX, goalY)| stepsOf(x + loX - goalX, y + loY - goalY));
        let push = |desk: &mut Desk, x: i32, y: i32, cost: i32| {
            let list = &mut desk.ringFirst[(cost + toGoal(x, y)) as usize % RING];
            desk.entries.push(((x * WINDOW + y) as u32, std::mem::replace(list, desk.entries.len() as u32)))
        };
        let (startX, startY) = sheet.xy(start);
        self.desk.windowCost[((startX - loX) * WINDOW + startY - loY) as usize] = 0;
        push(self.desk, startX - loX, startY - loY, 0);
        waiting += 1;
        let (mut chosen, mut now) = (None, 0);
        'all: while waiting > 0 {
            while self.desk.ringFirst[now as usize % RING] != NONE {
                let (at, next) = self.desk.entries[self.desk.ringFirst[now as usize % RING] as usize];
                self.desk.ringFirst[now as usize % RING] = next;
                waiting -= 1;
                let at = at as usize;
                if std::mem::replace(&mut self.desk.windowDone[at], true) {
                    continue;
                }
                let (x, y) = (at as i32 / WINDOW, at as i32 % WINDOW);
                let cell = sheet.cell(loX + x, loY + y) as i32;
                self.desk.work += 1;
                chosen = choose(self, Some((cell as u32, (loX + x, loY + y))), now);
                if chosen.is_some() {
                    break 'all;
                }
                let here = self.desk.windowCost[at];
                for i in 0..8 {
                    let (toX, toY) = (x + STEP_X[i], y + STEP_Y[i]);
                    if toX < 0 || toY < 0 || toX >= sizeX || toY >= sizeY {
                        continue;
                    }
                    let to = (toX * WINDOW + toY) as usize;
                    let ground = self.desk.windowGround[to];
                    if self.desk.windowDone[to] || ground == 0 {
                        continue;
                    }
                    let extra = self.withUnits((cell + STEP_X[i] * height + STEP_Y[i]) as u32, ground);
                    let isOpen = |x: i32, y: i32| self.desk.windowGround[(x * WINDOW + y) as usize] != 0;
                    if i >= 4 && !(isOpen(toX, y) && isOpen(x, toY)) {
                        continue;
                    }
                    let all = here + if i < 4 { STEP_STRAIGHT } else { STEP_DIAGONAL } + extra as i32 - 1;
                    if all < self.desk.windowCost[to] {
                        self.desk.windowCost[to] = all;
                        self.desk.windowStep[to] = i as u8;
                        push(self.desk, toX, toY, all);
                        waiting += 1
                    }
                }
            }
            now += 1
        }
        self.desk.ringFirst.fill(NONE);
        chosen.or_else(|| choose(self, None, 0))
    }
    /// Backwards from the end of a search in a window that begins at `lo`, and then turned around
    fn traceBack(&mut self, sheet: &Sheet, start: u32, end: u32, lo: (i32, i32)) -> bool {
        let Desk { trace, windowCost, windowStep, .. } = &mut *self.desk;
        let (loX, loY) = (lo.0.max(0), lo.1.max(0));
        trace.clear();
        let (mut x, mut y) = sheet.xy(end);
        loop {
            let (at, cell) = (((x - loX) * WINDOW + y - loY) as usize, sheet.cell(x, y));
            trace.put(cell, windowCost[at]);
            if cell == start {
                break;
            }
            let i = windowStep[at] as usize;
            (x, y) = (x - STEP_X[i], y - STEP_Y[i])
        }
        trace.cells.reverse();
        trace.costs.reverse();
        true
    }

    // ---- straight lines

    /// What the straight line between two cells of a sheet costs, or None if it meets a closed cell or costs more than `most`. Only its first `steps` cells are looked at.
    pub fn lineCost(&self, sheet: &Sheet, from: (i32, i32), by: (i32, i32), most: i32, steps: i32) -> Option<i32> {
        if self.desk.noted.words.is_empty() {
            // In the open there is nothing to look at.
            let end = (from.0 + by.0.clamp(-steps, steps), from.1 + by.1.clamp(-steps, steps));
            if self.ground.isPlainBetween(sheet, from, end) {
                return Some(stepsOf(by.0, by.1)).filter(|cost| *cost <= most);
            }
            self.lineCostIn::<false>(sheet, from, by, most, steps)
        } else {
            self.lineCostIn::<true>(sheet, from, by, most, steps)
        }
    }
    fn lineCostIn<const NOTED: bool>(&self, sheet: &Sheet, (mut x, mut y): (i32, i32), (dx, dy): (i32, i32), most: i32, steps: i32) -> Option<i32> {
        let mut cost = stepsOf(dx, dy);
        if cost > most {
            return None;
        }
        let costAt = |x: i32, y: i32| self.ground.costAt(sheet, x, y);
        let (stepX, stepY) = (if dx < 0 { -1 } else { 1 }, if dy < 0 { -1 } else { 1 });
        let (dx, dy) = (dx.abs(), dy.abs());
        let (long, short, isWide) = (dx.max(dy), dx.min(dy), dx >= dy);
        let mut part = long >> 1;
        for _ in 0..steps.min(long) {
            part += short;
            if part >= long {
                part -= long;
                if costAt(x + stepX, y) == 0 || costAt(x, y + stepY) == 0 {
                    return None;
                }
                (x, y) = (x + stepX, y + stepY)
            } else if isWide {
                x += stepX
            } else {
                y += stepY
            }
            let mut here = costAt(x, y);
            if NOTED {
                here = self.withNoted(sheet.cell(x, y), here)
            }
            if here == 1 {
                continue;
            }
            if here == 0 {
                return None;
            }
            cost += here as i32 - 1;
            if cost > most {
                return None;
            }
        }
        Some(cost)
    }
    /// No wall on the line, and none so near that the unit would touch it
    pub fn isClear(&self, sheet: &Sheet, from: (i32, i32), (dx, dy): (i32, i32), steps: i32) -> bool {
        self.lineCost(sheet, from, (dx, dy), stepsOf(dx, dy), steps).is_some()
    }
    /// Can one go straight from this cell to another of its sheet?
    pub fn isOpenBetween(&self, sheet: &Sheet, from: (i32, i32), by: (i32, i32), steps: i32) -> bool {
        self.lineCost(sheet, from, by, ENDLESS - 1, steps).is_some()
    }
    /// The cells of a straight line that `lineCost` has found free, into the trace
    fn traceLine(&mut self, height: i32, start: u32, dx: i32, dy: i32) {
        let (stepX, stepY) = (if dx < 0 { -height } else { height }, if dy < 0 { -1 } else { 1 });
        let (dx, dy) = (dx.abs(), dy.abs());
        let (long, short) = (dx.max(dy), dx.min(dy));
        let (stepLong, stepShort) = if dx >= dy { (stepX, stepY) } else { (stepY, stepX) };
        let (mut cell, mut cost, mut part) = (start as i32, 0, long >> 1);
        let trace = &mut self.desk.trace;
        trace.clear();
        trace.put(start, 0);
        for _ in 0..long {
            part += short;
            cost += STEP_STRAIGHT;
            if part >= long {
                part -= long;
                cell += stepShort;
                cost += STEP_DIAGONAL - STEP_STRAIGHT
            }
            cell += stepLong;
            trace.put(cell as u32, cost)
        }
    }

    /// The way from one cell to another, into the trace. With `waits` it looks at who goes where already. `gates` has afterwards through which gates it goes.
    pub fn findTrace(&mut self, start: u32, goal: u32, shift: u8, waits: Option<&Waits>) -> bool {
        self.desk.gates.clear();
        let sheet = self.shape.sheetOf(start);
        if sheet.firstCell == self.shape.sheetOf(goal).firstCell {
            let ((x, y), (goalX, goalY)) = (sheet.xy(start), sheet.xy(goal));
            let (dx, dy) = (goalX - x, goalY - y);
            if self.isClear(sheet, (x, y), (dx, dy), TO_THE_END) {
                self.traceLine(sheet.height, start, dx, dy);
                return true;
            }
            if dx.abs() <= NEAR && dy.abs() <= NEAR && self.traceNear(start, goal) {
                return true;
            }
        }
        self.traceGates(start, goal, shift, waits)
    }

    // ---- the nearest

    /// The cell nearest to this one for which `is` says yes, at most `most` away in both directions. It is asked with the cell's place in the sheet too.
    pub fn nearestWhere(&self, cell: u32, most: i32, mut is: impl FnMut(u32, (i32, i32)) -> bool) -> Option<u32> {
        let sheet = self.shape.sheetOf(cell);
        let (x, y) = sheet.xy(cell);
        let (mut best, mut bestDistance) = (None, ENDLESS);
        let mut ring = 0;
        while ring <= most && ring * ring < bestDistance {
            for i in (x - ring).max(0)..=(x + ring).min(sheet.width - 1) {
                let isEdge = i == x - ring || i == x + ring;
                let mut j = y - ring;
                while j <= y + ring {
                    if j >= 0 && j < sheet.height {
                        let distance = (i - x) * (i - x) + (j - y) * (j - y);
                        let at = sheet.cell(i, j);
                        if distance < bestDistance && is(at, (i, j)) {
                            (best, bestDistance) = (Some(at), distance)
                        }
                    }
                    j += if isEdge || ring == 0 { 1 } else { 2 * ring }
                }
            }
            ring += 1
        }
        best
    }
    /// The open cell nearest to this one from which a way leads to `part` (or anywhere if None), at most `most` cells away
    pub fn nearestOpen(&self, cell: u32, part: Option<u32>, most: i32) -> Option<u32> {
        let sheet = self.shape.sheetOf(cell);
        self.nearestWhere(cell, most, |at, (x, y)| isOpenForNew(self.ground.costAt(sheet, x, y)) && (part.is_none() || self.partOf(at) == part))
    }
    /// The same on the whole sheet, for a cell that is closed or lies in another part. Many units ask for the same one.
    pub fn nearestOfAll(&self, cell: u32, part: Option<u32>) -> Option<u32> {
        self.ground.memory.nearest(cell, part, || self.nearestByTiles(cell, part))
    }
    /// What `nearestOpen` finds when it goes over the whole sheet, tile by tile: most of a part that is far away, or of none, lies in tiles of which one knows at once that they have nothing of it.
    pub fn nearestByTiles(&self, cell: u32, part: Option<u32>) -> Option<u32> {
        let (ground, shape, sheet) = (self.ground, self.shape, self.shape.sheetOf(cell));
        let (x, y) = sheet.xy(cell);
        // Of equally near ones that which `nearestWhere` meets first: in the inner ring, and there the one with the lower x
        let mut best: Option<((i32, i32, i32, i32), u32)> = None;
        let (tileX, tileY) = (x >> SHIFT, y >> SHIFT);
        let away = |from: i32, at: i32| (from - at).max(at - from - TILE + 1).max(0);
        for ring in 0..=(sheet.width.max(sheet.height) >> SHIFT) + 1 {
            let least = ((ring - 1) * TILE + 1).max(0);
            if best.is_some_and(|best| least * least > best.0.0) {
                break;
            }
            for i in tileX - ring..=tileX + ring {
                let step = if ring == 0 || (i - tileX).abs() == ring { 1 } else { 2 * ring };
                for j in (tileY - ring..=tileY + ring).step_by(step as usize) {
                    let (fromX, fromY) = (i << SHIFT, j << SHIFT);
                    if i < 0 || j < 0 || fromX >= sheet.width || fromY >= sheet.height {
                        continue;
                    }
                    let (dx, dy) = (away(fromX, x), away(fromY, y));
                    let tile = shape.tileOf(sheet.cell(fromX, fromY)).0;
                    let isIn = part.is_none_or(|part| ground.gatesOf(tile).iter().any(|gate| ground.partOfGate(*gate) == part));
                    if !isIn || best.is_some_and(|best| dx * dx + dy * dy > best.0.0) {
                        continue;
                    }
                    for atX in fromX..(fromX + TILE).min(sheet.width) {
                        for atY in fromY..(fromY + TILE).min(sheet.height) {
                            let (dx, dy, at) = (atX - x, atY - y, sheet.cell(atX, atY));
                            let order = (dx * dx + dy * dy, dx.abs().max(dy.abs()), atX, atY);
                            if best.is_none_or(|best| order < best.0)
                                && isOpenForNew(ground.costAt(sheet, atX, atY))
                                && (part.is_none() || self.partOf(at) == part)
                            {
                                best = Some((order, at))
                            }
                        }
                    }
                }
            }
        }
        best.map(|best| best.1)
    }

    /// How far two cells are from each other, in cells
    pub fn apart(&self, a: u32, b: u32) -> f64 {
        apart(self.shape, a, b)
    }
    /// About what the way between two cells costs
    pub fn wayCost(&self, cell: u32, goal: u32) -> i32 {
        let straight = round(STEP_STRAIGHT as f64 * self.apart(cell, goal));
        if straight <= STEP_STRAIGHT * NEAR || !self.isOpen(goal) {
            return straight;
        }
        let Some(square) = self.goalOf(goal, GOAL_SHIFT) else { return straight };
        let (tile, place) = self.shape.tileOf(cell);
        self.firstGate(&self.gateWays(square, tile, None), tile, place).map_or(straight, |(_, cost)| cost)
    }
    /// From a cell two cells on, on the way over the gates to this goal
    pub fn stepsOn(&self, cell: u32, goal: u32) -> Option<u32> {
        let (ground, shape) = (self.ground, self.shape);
        let (tile, here) = shape.tileOf(cell);
        let ways = self.gateWays(self.goalOf(goal, GOAL_SHIFT)?, tile, None);
        let (slot, _) = self.firstGate(&ways, tile, here)?;
        let step = &ground.ways(tile).step;
        let mut place = here;
        for _ in 0..2 {
            let i = step[(slot as usize) << 8 | place as usize];
            if i < HERE {
                place = (place as i32 + (STEP_X[i as usize] << 4) + STEP_Y[i as usize]) as u8
            }
        }
        if place == ground.fields(tile).gate[slot as usize] && place == here {
            // It stands in the gate: to the other side
            let gate = ground.gatesOf(tile)[slot as usize];
            let side = (ground.gateTile(gate, 0) == tile) as u32;
            let other = ground.gateTile(gate, side);
            return Some(shape.cellOf(other, ground.fields(other).gate[ground.gateSlot(gate, side) as usize]));
        }
        Some(shape.cellOf(tile, place))
    }
    pub fn areInOneTile(&self, a: u32, b: u32) -> bool {
        self.shape.tileOf(a).0 == self.shape.tileOf(b).0
    }

    // ---- who stands there

    /// Makes the cells around one dear where a unit of this size would touch another one that stands still, for one search. `forgetUnits` takes it back.
    /// The ways themselves know no units, since those move. But near the start and near the end they are who they are. `isNone`: who does not count, as those who have got an order together and all stand while the first of them looks for his way.
    pub fn noteUnits(&mut self, cells: &Cells, middle: u32, me: ObjectID, isNone: impl Fn(ObjectID) -> bool) {
        let (ground, sheet) = (self.ground, self.shape.sheetOf(middle));
        let (middleX, middleY) = sheet.xy(middle);
        let (half, radius) = (WINDOW >> 1, ground.kind.radius);
        let noted = &mut self.desk.noted;
        noted.bits.resize((cells.len() >> 6) + 1, 0);
        let (fromY, toY) = ((middleY - half).max(0), (middleY + half).min(sheet.height - 1));
        // Each stands in several cells, one beside the other.
        let mut last = (me, true);
        for x in (middleX - half).max(0)..=(middleX + half).min(sheet.width - 1) {
            cells.eachOccupied(Cell(sheet.cell(x, fromY)), (toY - fromY + 1) as usize, |cell| {
                if cells.getFlags(cell) != UNIT_PRESENT_FIXED {
                    return;
                }
                let other = cells.getPosUnit(cell);
                if other != last.0 {
                    last = (other, other == me || isNone(other))
                }
                if last.1 {
                    return;
                }
                let y = (cell.0 - sheet.cell(x, 0)) as i32;
                let (lo, hi) = ((y - radius).max(0), (y + radius).min(sheet.height - 1));
                for i in (x - radius).max(0)..=(x + radius).min(sheet.width - 1) {
                    noted.add(sheet.cell(i, lo), (hi - lo + 1) as u32)
                }
            })
        }
    }
    pub fn forgetUnits(&mut self) {
        self.desk.noted.clear()
    }
}
pub fn apart(shape: &Shape, a: u32, b: u32) -> f64 {
    let (from, to) = (shape.sheetOf(a), shape.sheetOf(b));
    let ((ax, ay), (bx, by)) = (from.xy(a), to.xy(b));
    let (x, y) = ((ax + from.x - bx - to.x) as f64, (ay + from.y - by - to.y) as f64);
    (x * x + y * y).sqrt()
}
/// Math.round: half upwards
/// How far a straight line that goes `all` cells this way has come after so many of its `long` steps: as `lineCost` goes it, which makes the half between two cells the farther one, to the left as to the right.
pub fn goneAfter(steps: i32, all: i32, long: i32) -> i32 {
    let gone = (steps * all.abs() + (long >> 1)) / long.max(1);
    if all < 0 { -gone } else { gone }
}
pub fn round(x: f64) -> i32 {
    (x + 0.5).floor() as i32
}
const _: () = assert!(SHIFT == 4);
