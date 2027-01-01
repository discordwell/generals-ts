//! How the cells of a way become a path with few corners. docs/large-battles.md has the whole, and src/engine/largepath.ts is the same in TypeScript.

use crate::gates::ENDLESS;
use crate::ground::{STEP_DIAGONAL, STEP_STRAIGHT, STEP_X, STEP_Y, Sheet};
use crate::trace::{Search, round};
use enums::*;
use paths::{Cell, Cells};

/// So far from a corner nobody passes for the sake of a lane.
const WIDEST: i32 = 20;
/// Twice the sine of half of a turn that keeps to the corner
const SHARP: f64 = 1.9;
const MOST_CROSSING: usize = 40;
const ALL: i32 = i32::MAX;
/// As much as it may cost
const ANY: i32 = ENDLESS - 1;

/// How somebody goes side by side with the others of his order
#[derive(Clone, Copy)]
pub struct Lane {
    /// So many cells wide are the lanes.
    pub width: i32,
    /// Of 255, from right to left. -1 in a crowd, where the turn itself says who passes where.
    pub rank: i32,
    /// In a crowd too: his place side by side with all the others, of 255 from right to left, for the mouth of a bridge
    pub lane: i32,
}
/// The corners of a way on one sheet: places in it
pub struct Stretch<'a> {
    pub sheet: &'a Sheet,
    pub corners: Vec<(i32, i32)>,
}

fn least(a: f64, b: f64) -> f64 {
    if b < a { b } else { a }
}
fn length((x, y): (f64, f64)) -> f64 {
    (x * x + y * y).sqrt()
}
/// The largest power of two that is not larger, or 0
fn powerBelow(x: i32) -> i32 {
    if x < 1 { 0 } else { 1 << (31 - x.leading_zeros()) }
}

impl Search<'_> {
    fn lineBetween(&self, sheet: &Sheet, from: (i32, i32), to: (i32, i32), most: i32) -> Option<i32> {
        self.lineCost(sheet.height, sheet.cell(from.0, from.1), (to.0 - from.0, to.1 - from.1), most, ALL)
    }

    /// Moves the corners outward to the lane of a unit, so that a group does not graze the same corner one behind the other: up to `width` cells, or as far as the ground is open there.
    /// In a crowd (`rank` -1) who turns sharply comes from the inner side and passes close to the corner, and who turns little passes further out, so the ways lie side by side and do not cross.
    /// A small group forms columns: rank is the unit's from right (0) to left (255).
    fn takeLane(&self, sheet: &Sheet, corners: &mut [(i32, i32)], Lane { width, rank, .. }: Lane) {
        for i in 1..corners.len().saturating_sub(1) {
            let (before, here, after) = (corners[i - 1], corners[i], corners[i + 1]);
            let (inX, inY) = ((here.0 - before.0) as f64, (here.1 - before.1) as f64);
            let (outX, outY) = ((after.0 - here.0) as f64, (after.1 - here.1) as f64);
            let (inLength, outLength) = (length((inX, inY)), length((outX, outY)));
            // Twice the sine of half the turn, and the way out of it
            let (awayX, awayY) = (inX / inLength - outX / outLength, inY / inLength - outY / outLength);
            let turn = length((awayX, awayY));
            if !(turn >= 0.01) {
                continue;
            }
            let away = |to: i32| (round(awayX * to as f64 / turn), round(awayY * to as f64 / turn));
            let most = least(least(width as f64, inLength / 2.0), outLength / 2.0).floor() as i32;
            let (mut room, mut step) = (0, powerBelow(most));
            while step >= 1 {
                let to = room + step;
                let (x, y) = away(to);
                let isInside = here.0 + x >= 0 && here.0 + x < sheet.width && here.1 + y >= 0 && here.1 + y < sheet.height;
                if to <= most && isInside && self.isClear(sheet.height, sheet.cell(here.0, here.1), (x, y), ALL) {
                    room = to
                }
                step >>= 1
            }
            let isLeft = inX * outY - inY * outX > 0.0;
            let share = if rank < 0 {
                let share = 1.0 - turn / SHARP;
                if share > 0.0 { share } else { 0.0 }
            } else {
                (if isLeft { 255 - rank } else { rank }) as f64 / 255.0
            };
            let mut offset = round(room as f64 * share);
            while offset > 0 {
                let (x, y) = away(offset);
                let to = (here.0 + x, here.1 + y);
                if self.lineBetween(sheet, before, to, ANY).is_some() && self.lineBetween(sheet, to, after, ANY).is_some() {
                    corners[i] = to;
                    break;
                }
                offset >>= 1
            }
        }
    }

    /// Pulls the part of the trace between two of its cells taut. All of them lie in one sheet. The corners are left in `desk.corners`, with both ends.
    fn pullTaut(&mut self, sheet: &Sheet, first: usize, last: usize) {
        let mut corners = std::mem::take(&mut self.desk.corners);
        corners.clear();
        let trace = &self.desk.trace;
        let place = |i: usize| sheet.xy(trace.cells[i]);
        let isStraight = |from: usize, to: usize| self.lineBetween(sheet, place(from), place(to), trace.costs[to] - trace.costs[from]).is_some();
        corners.push(place(first));
        let mut at = first;
        while at < last {
            let mut to = last;
            if at + 1 < last && !isStraight(at, last) {
                // As far as it goes, in steps twice as long each time and then half as long
                to = at + 1;
                let mut step = 8;
                while to + step < last && isStraight(at, to + step) {
                    to += step;
                    step *= 2
                }
                while step >= 1 {
                    if to + step < last && isStraight(at, to + step) {
                        to += step
                    }
                    step >>= 1
                }
            }
            corners.push(place(to));
            at = to
        }
        // The trace goes through the middle of the gates. So a corner may stand in the open: move it along the way for as long as the cut is free.
        for round in 0..4 {
            if corners.len() <= 2 {
                break;
            }
            let (mut isMoved, isBack) = (false, round & 1 == 1);
            for i in 1..corners.len() - 1 {
                isMoved |= if isBack {
                    let at = corners.len() - 1 - i;
                    self.moveCorner(sheet, &mut corners, at, at + 1, at - 1)
                } else {
                    self.moveCorner(sheet, &mut corners, i, i - 1, i + 1)
                }
            }
            for i in (1..corners.len() - 1).rev() {
                // Gone where it stands on a neighbour, or where the way goes straight on
                let (before, here, after) = (corners[i - 1], corners[i], corners[i + 1]);
                let isNeeded = || {
                    let sum = self.lineBetween(sheet, before, here, ANY).unwrap_or(ENDLESS) as i64
                        + self.lineBetween(sheet, here, after, ANY).unwrap_or(ENDLESS) as i64;
                    self.lineBetween(sheet, before, after, sum.min(ENDLESS as i64) as i32).is_none()
                };
                if here == before || here == after || !isNeeded() {
                    corners.remove(i);
                }
            }
            if !isMoved && isBack {
                break;
            }
        }
        self.desk.corners = corners
    }
    /// Moves a corner along the line to the neighbour `to`, as long as the line to the other one, `from`, stays free and the way gets no dearer.
    fn moveCorner(&self, sheet: &Sheet, corners: &mut [(i32, i32)], at: usize, from: usize, to: usize) -> bool {
        let (here, from) = (corners[at], corners[from]);
        let (dx, dy) = (corners[to].0 - here.0, corners[to].1 - here.1);
        let Some(before) = self.lineBetween(sheet, from, here, ANY) else { return false };
        let length = dx.abs().max(dy.abs());
        let along = |far: i32| (here.0 + round(dx as f64 * far as f64 / length as f64), here.1 + round(dy as f64 * far as f64 / length as f64));
        let (mut good, mut step) = (0, powerBelow(length));
        while step >= 1 {
            let far = good + step;
            step >>= 1;
            if far > length {
                continue;
            }
            let there = along(far);
            let Some(cost) = self.lineBetween(sheet, here, there, ANY) else { continue };
            if self.lineBetween(sheet, from, there, before + cost).is_some() {
                good = far
            }
        }
        if good == 0 {
            return false;
        }
        corners[at] = along(good);
        true
    }

    /// The directions in which the way in the trace begins and ends, each of the length 1
    pub fn endsOfWay(&mut self) -> [(f64, f64); 2] {
        let count = self.desk.trace.len();
        let shape = self.shape;
        let sheetOf = |search: &Search, at: usize| shape.sheetOf(search.desk.trace.cells[at]);
        let (begin, end) = (sheetOf(self, 0), sheetOf(self, count - 1));
        let isOn = |search: &Search, at: usize, sheet: &Sheet| sheetOf(search, at).firstCell == sheet.firstCell;
        let mut last = 0;
        while last + 1 < count && isOn(self, last + 1, begin) {
            last += 1
        }
        self.pullTaut(begin, 0, last);
        let out = direction(self.desk.corners.iter());
        let mut first = count - 1;
        while first > 0 && isOn(self, first - 1, end) {
            first -= 1
        }
        if first > 0 {
            self.pullTaut(end, first, count - 1)
        }
        let back = direction(self.desk.corners.iter().rev());
        [out, (-back.0, -back.1)]
    }

    /// The trace as corners, pulled taut, a stretch for each sheet
    pub fn stretches(&mut self, cells: &Cells, lane: Option<Lane>) -> Vec<Stretch<'_>> {
        let shape = self.shape;
        let lane = lane.filter(|lane| lane.width > 0);
        let mut all: Vec<Stretch> = Vec::new();
        let mut first = 0;
        while first < self.desk.trace.len() {
            let sheet = shape.sheetOf(self.desk.trace.cells[first]);
            let mut last = first;
            while last + 1 < self.desk.trace.len() && shape.sheetOf(self.desk.trace.cells[last + 1]).firstCell == sheet.firstCell {
                last += 1
            }
            self.pullTaut(sheet, first, last);
            let mut corners = self.desk.corners.clone();
            if let Some(lane) = lane {
                self.takeLane(sheet, &mut corners, Lane { width: lane.width.min(WIDEST), ..lane })
            }
            all.push(Stretch { sheet, corners });
            first = last + 1
        }
        for i in 1..all.len() {
            let (before, after) = all.split_at_mut(i);
            self.crossOver(cells, &mut before[i - 1], &mut after[0], lane.filter(|lane| lane.rank < 0).map(|lane| lane.lane))
        }
        all
    }

    /// The gate at the end of a bridge is one cell. The unit crosses where its way is shortest, over the whole width of the end. A crowd uses all of that width, or it would stand still around one corner: `lane` says where, of 255 from
    /// right to left. It is None for all others.
    fn crossOver(&self, cells: &Cells, before: &mut Stretch, after: &mut Stretch, lane: Option<i32>) {
        let map = &self.shape.sheets[0];
        let bridge = if before.sheet.layer == PathfindLayerEnum::LAYER_GROUND { after.sheet } else { before.sheet };
        let last = before.corners.len() - 1;
        if last == 0 || after.corners.len() == 1 {
            return;
        }
        // All places are those on the map here.
        let lineTo = |stretch: &Stretch, corner: usize, (mapX, mapY): (i32, i32)| {
            let (sheet, from) = (stretch.sheet, stretch.corners[corner]);
            let (dx, dy) = (mapX - sheet.x - from.0, mapY - sheet.y - from.1);
            let cost = self.lineCost(sheet.height, sheet.cell(from.0, from.1), (dx, dy), ANY, ALL)?;
            let (ax, ay) = (dx.abs(), dy.abs());
            let more = cost - STEP_STRAIGHT * ax.max(ay) - (STEP_DIAGONAL - STEP_STRAIGHT) * ax.min(ay);
            Some(STEP_STRAIGHT as f64 * length((dx as f64, dy as f64)) + more as f64)
        };
        let end = before.corners[last];
        let mut crossing = vec![(end.0 + before.sheet.x, end.1 + before.sheet.y)];
        let (mut best, mut bestCost) = (crossing[0], ENDLESS as f64);
        // Those with the least cost of their own: not beside the railing
        let (mut free, mut least) = (Vec::new(), u8::MAX);
        let mut i = 0;
        while i < crossing.len() && i < MOST_CROSSING {
            let (x, y) = crossing[i];
            i += 1;
            let onBridge = |x: i32, y: i32| bridge.cell(x - bridge.x, y - bridge.y);
            if let (Some(here), Some(there)) = (lineTo(before, last - 1, (x, y)), lineTo(after, 1, (x, y))) {
                let cost = here + there;
                if cost < bestCost {
                    (best, bestCost) = ((x, y), cost)
                }
                let own = self.costOf(onBridge(x, y));
                if lane.is_some() && cost < ENDLESS as f64 && own <= least {
                    if own < least {
                        free.clear()
                    }
                    least = own;
                    free.push((x, y))
                }
            }
            for step in 0..8 {
                let (x, y) = (x + STEP_X[step], y + STEP_Y[step]);
                if !bridge.has(x, y) {
                    continue;
                }
                let (onBridge, onMap) = (onBridge(x, y), map.cell(x - map.x, y - map.y));
                let leads = |from: u32, to: PathfindLayerEnum| cells.getConnectLayer(Cell(from)) as i32 == to.0 && self.isOpen(from);
                if leads(onBridge, PathfindLayerEnum::LAYER_GROUND) && leads(onMap, bridge.layer) && !crossing.contains(&(x, y)) {
                    crossing.push((x, y))
                }
            }
        }
        if let Some(lane) = lane
            && free.len() > 1
        {
            let (from, to) = (before.corners[last - 1], after.corners[1]);
            let (aheadX, aheadY) = (to.0 + after.sheet.x - from.0 - before.sheet.x, to.1 + after.sheet.y - from.1 - before.sheet.y);
            free.sort_by_key(|(x, y)| (y * aheadX - x * aheadY, *x, *y));
            best = free[round(lane as f64 * (free.len() - 1) as f64 / 255.0) as usize]
        }
        before.corners[last] = (best.0 - before.sheet.x, best.1 - before.sheet.y);
        after.corners[0] = (best.0 - after.sheet.x, best.1 - after.sheet.y)
    }
}
/// From the first corner to the first one that is some cells away
fn direction<'a>(mut corners: impl Iterator<Item = &'a (i32, i32)>) -> (f64, f64) {
    let Some(from) = corners.next() else { return (1.0, 0.0) };
    let (mut way, mut far) = ((1.0, 0.0), 1.0);
    for to in corners {
        way = ((to.0 - from.0) as f64, (to.1 - from.1) as f64);
        far = length(way);
        if far > 12.0 {
            break;
        }
    }
    if far > 0.0 { (way.0 / far, way.1 / far) } else { (1.0, 0.0) }
}
