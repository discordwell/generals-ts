//! The places of a group in a large battle. docs/large-battles.md has the whole, and src/engine/largegroup.ts is the same in TypeScript.

use crate::gates::{ENDLESS, GOAL_SHIFT};
use crate::ground::{SITE, STEP_STRAIGHT, STEP_X, STEP_Y};
use crate::paged::Paged;
use crate::trace::{Search, round};
use crate::way::Mover;
use crate::*;
use ai::AIUpdateInterfaceMembers;
use math::basetype::Coord3D;
use object::*;
use paths::{Who, claimGoal, leaveGoal};
use std::cmp::Reverse;
use std::collections::{BTreeMap, BinaryHeap};

/// The block is so much wider than deep: WIDE to DEEP
const WIDE: f64 = 3.0;
const DEEP: f64 = 2.0;
/// From so many units on each one takes its own way, and the lanes are as wide as the block.
const CROWDED: usize = 40;
/// So many columns side by side a group that is not crowded forms on its way. From so many units on it shuns narrow places, as in the original.
const COLUMNS: usize = 3;
const WIDE_WAY: usize = 5;
/// Whose ways end no more cells apart than this go together.
const TOGETHER: f64 = 8.0;
/// So many of them make a piece for a thread.
const PIECE: usize = 16;
/// So many cells wide is the front of a group that attacks one victim.
const FRONT: i32 = 24;
const ALL: i32 = i32::MAX;

pub fn whoOf(w: &Now, it: Obj) -> Who {
    let who = Who::of(w, it);
    match w[it].m_ai.and_then(|ai| w[ai].m_locomotorSet) {
        Some(set) => who.with(&w[set]),
        None => who,
    }
}

/// Somebody or some place in the block: how far in front, how far to the left, and his number, which decides between equals
#[derive(Clone, Copy)]
struct At {
    along: f64,
    across: f64,
    number: usize,
}
/// Rows from front to back, and in each row from one side to the other
fn inRows(list: &mut [At], inRow: usize) {
    list.sort_by(|a, b| b.along.total_cmp(&a.along).then(a.number.cmp(&b.number)));
    for row in list.chunks_mut(inRow) {
        row.sort_by(|a, b| a.across.total_cmp(&b.across).then(a.number.cmp(&b.number)))
    }
}
/// Changes two places as long as the ways get shorter by it (the sum of their squares): so a small group arrives in the order in which it stands, wherever it goes.
fn keepOrder(units: &[At], places: &mut [At]) {
    loop {
        let mut isBetter = false;
        for i in 1..places.len() {
            for j in 0..i {
                let gain = (units[j].along - units[i].along) * (places[i].along - places[j].along)
                    + (units[j].across - units[i].across) * (places[i].across - places[j].across);
                if gain > 1.0 {
                    places.swap(i, j);
                    isBetter = true
                }
            }
        }
        if !isBetter {
            return;
        }
    }
}

/// A place of its own for each of these units around `goal`, in a block that looks the way they come, over open ground that hangs together. Who comes first gets one of those that lie deepest, by the way, so nobody
/// stands where the others have to pass. Who is on the left gets one on the left.
/// They come in the order in which they should set off, the front first. Each gets his `LargeOrder` with it.
pub fn groupPlaces(w: &mut Now, units: &[Obj], goal: &Coord3D) -> Vec<(Obj, Coord3D)> {
    renewNow(w, units);
    units.iter().for_each(|unit| leaveGoal(w, *unit));
    let flow = if units.len() >= CROWDED { Some(newFlow(w)) } else { None };
    let mut all = Vec::new();
    for some in byReach(w, units, goal) {
        placesOf(w, &some, goal, units.len(), flow, &mut all)
    }
    all
}

/// Those who come equally near to the goal go together. Who climbs over cliffs or crosses water does not stay behind with who cannot.
fn byReach(w: &Now, units: &[Obj], goal: &Coord3D) -> Vec<Vec<Obj>> {
    let layer = TerrainLogic_getLayerForDestination(w, goal);
    let shape = &w.the::<Large>().map.shape;
    let all: Vec<Who> = units.iter().map(|unit| whoOf(w, *unit)).collect();
    let endOf = |w: &W, who: &Who| {
        let me = Mover::of(w, who)?;
        me.search(|search| {
            let start = me.cellNear(search, me.layer, &me.pos, None)?;
            me.cellNear(search, layer, goal, search.partOf(start))
        })
    };
    // A thousand may get one order, and each has to look where his way ends.
    let ends = w.ask_each(all.len().div_ceil(PIECE), |w, i| all[i * PIECE..].iter().take(PIECE).map(|who| endOf(w, who)).collect::<Vec<_>>());
    let mut all: Vec<(Option<u32>, Vec<Obj>)> = Vec::new();
    for (&unit, end) in units.iter().zip(ends.into_iter().flatten()) {
        let isSame = |other: Option<u32>| other == end || other.zip(end).is_some_and(|(a, b)| trace::apart(shape, a, b) <= TOGETHER);
        match all.iter_mut().find(|(other, _)| isSame(*other)) {
            Some((_, units)) => units.push(unit),
            None => all.push((end, vec![unit])),
        }
    }
    all.into_iter().map(|(_, units)| units).collect()
}

/// How a group comes to its goal
struct Approach {
    /// The one in its middle
    unit: Obj,
    /// His cell, and that of the goal
    start: u32,
    goal: u32,
    /// Where its way begins, and where it ends
    out: (f64, f64),
    into: (f64, f64),
}
fn approachOf(w: &Now, units: &[Obj], goal: &Coord3D) -> Option<Approach> {
    let count = units.len() as f64;
    let (mut x, mut y) = (0.0, 0.0);
    for unit in units {
        let pos = w[*unit].getPosition();
        x += pos.x as f64 / count;
        y += pos.y as f64 / count
    }
    let far = |unit: Obj| {
        let pos = w[unit].getPosition();
        let (dx, dy) = (pos.x as f64 - x, pos.y as f64 - y);
        dx * dx + dy * dy
    };
    let unit = units.iter().copied().reduce(|best, unit| if far(unit) < far(best) { unit } else { best })?;
    let who = whoOf(w, unit);
    let me = Mover::of(w, &who)?;
    me.search(|search| {
        let start = me.cellNear(search, me.layer, &me.pos, None)?;
        let goal = me.cellNear(search, TerrainLogic_getLayerForDestination(w, goal), goal, search.partOf(start))?;
        let [out, into] = if search.findTrace(start, goal, GOAL_SHIFT, None) { search.endsOfWay() } else { [(1.0, 0.0); 2] };
        Some(Approach { unit, start, goal, out, into })
    })
}

/// The places of those who go together, `count` with all others who have the same order
fn placesOf(w: &mut Now, units: &[Obj], goal: &Coord3D, count: usize, flow: Option<u32>, all: &mut Vec<(Obj, Coord3D)>) {
    let isCrowded = flow.is_some();
    // The widest ones first: the others find room around them.
    let mut widths: BTreeMap<Reverse<i32>, Vec<Obj>> = BTreeMap::new();
    for &unit in units {
        let room = Who::of(w, unit).room;
        let wide = 2 * room.radius + room.center as i32;
        // A crowd stands as close as the original's units do, so that it finds room.
        let most = if isCrowded { 0 } else { (roomFor(w, unit) / PATHFIND_CELL_SIZE_F).ceil() as i32 };
        widths.entry(Reverse(wide.max(most))).or_default().push(unit)
    }
    // In a small group each place is good for all, so that whoever is there first can go through to the last one.
    for (Reverse(width), widest) in widths.iter().take(if isCrowded { usize::MAX } else { 1 }) {
        let (width, same) = (*width, if isCrowded { &widest[..] } else { units });
        let approach = approachOf(w, widest, goal);
        let (positions, mut places) = match &approach {
            Some(approach) => findPlaces(w, widest[0], same.len(), if same.len() > 1 { width } else { 1 }, approach),
            None => (Vec::new(), Vec::new()),
        };
        let inRow = (round((same.len() as f64 * WIDE / DEEP).sqrt()) as usize).max(1);
        let speeds: Vec<f64> = same.iter().map(|unit| speedOf(w, *unit)).collect();
        let mut movers = moversOf(w, same, &speeds, approach.as_ref());
        let columns = COLUMNS.min(same.len());
        let mut bySide = movers.clone();
        bySide.sort_by(|a, b| a.across.total_cmp(&b.across).then(a.number.cmp(&b.number)));
        let (mut ranks, mut lanes) = (vec![0; same.len()], vec![0; same.len()]);
        for (i, mover) in bySide.iter().enumerate() {
            let share = |part: usize, of: usize| round(255.0 * part as f64 / of as f64);
            ranks[mover.number] = if columns < 2 { 0 } else { share(i * columns / same.len(), columns - 1) };
            lanes[mover.number] = share(i, (same.len() - 1).max(1))
        }
        inRows(&mut movers, inRow);
        inRows(&mut places, inRow);
        if !isCrowded {
            keepOrder(&movers[..places.len()], &mut places)
        }
        for (i, mover) in movers.iter().enumerate() {
            let unit = same[mover.number];
            let pos = places.get(i).map(|place| positions[place.number]);
            let to = pos.unwrap_or(*goal);
            let block = (inRow.min(same.len()) as i32 - 1) * width;
            let order = LargeOrder {
                x: to.x,
                y: to.y,
                groupX: goal.x,
                groupY: goal.y,
                block,
                width: if isCrowded { block } else { (columns as i32 - 1) * width },
                rank: if isCrowded { -1 } else { ranks[mover.number] },
                lane: lanes[mover.number],
                isWide: count >= WIDE_WAY,
                flow: flow.unwrap_or(0),
                ..Default::default()
            };
            if let Some(ai) = w[unit].m_ai {
                w[ai].m_largeOrder = (count > 1).then_some(order)
            }
            if let Some(pos) = pos {
                let layer = TerrainLogic_getLayerForDestination(w, &pos);
                claimGoal(w, unit, &pos, layer)
            }
            all.push((unit, to))
        }
    }
}
/// How fast somebody is at best, in one of thirty steps a second
fn speedOf(w: &mut Now, unit: Obj) -> f64 {
    let speed = w[unit].m_ai.map_or(0.0, |ai| {
        let w = w.be(unit);
        AIUpdateInterface::getCurLocomotorSpeed(&w, w.mine(ai))
    });
    let speed = speed as f64 * w.steps() as f64 / 30.0;
    if speed > 0.1 { speed } else { 0.1 }
}
/// Where the units are, as seen from the way
fn moversOf(w: &Now, units: &[Obj], speeds: &[f64], approach: Option<&Approach>) -> Vec<At> {
    let slowest = speeds.iter().copied().fold(f64::INFINITY, |a, b| if b < a { b } else { a });
    let who = approach.map(|approach| whoOf(w, approach.unit));
    let ground = approach.zip(who.as_ref()).filter(|(_, who)| Mover::of(w, who).is_some());
    let Some((approach, who)) = ground else { return (0..units.len()).map(|number| At { along: 0.0, across: 0.0, number }).collect() };
    let costs = w.ask_each(units.len().div_ceil(PIECE), |w, i| {
        let Some(middle) = Mover::of(w, who) else { return Vec::new() };
        let costOf = |search: &mut Search, unit: Obj| search.wayCost(middle.cellAt(w[unit].m_layer, w[unit].getPosition()), approach.goal);
        middle.search(|search| units[i * PIECE..].iter().take(PIECE).map(|unit| costOf(search, *unit)).collect::<Vec<_>>())
    });
    let of = |(number, (unit, cost)): (usize, (&Obj, _))| {
        let pos = w[*unit].getPosition();
        // Who is faster comes as from a place that is nearer.
        At { along: -(cost as f64) * slowest / speeds[number], across: pos.y as f64 * approach.out.0 - pos.x as f64 * approach.out.1, number }
    };
    units.iter().zip(costs.into_iter().flatten()).enumerate().map(of).collect()
}

/// Goes outward from the goal in steps as wide as a unit, by the shortest way, and takes what is free.
fn findPlaces(w: &Now, first: Obj, count: usize, width: i32, approach: &Approach) -> (Vec<Coord3D>, Vec<At>) {
    let inMiddle = whoOf(w, approach.unit);
    let Some(ground) = Mover::of(w, &inMiddle) else { return Default::default() };
    // Places are free for the first of them, on the ground of the one in the middle.
    let first = Who { room: ground.who.room, ..whoOf(w, first) };
    let me = Mover { who: &first, ..ground };
    let (middle, (aheadX, aheadY)) = (approach.goal, approach.into);
    let sheet = me.shape.sheetOf(middle);
    let (middleX, middleY) = sheet.xy(middle);
    // A step ahead is dearer than one to the side, and so the block is wider than deep.
    let steps: [i32; 8] = std::array::from_fn(|i| {
        let (x, y) = (STEP_X[i] as f64, STEP_Y[i] as f64);
        let (along, across) = ((x * aheadX + y * aheadY) * WIDE, (y * aheadX - x * aheadY) * DEEP);
        round(100.0 * (along * along + across * across).sqrt())
    });
    let (positions, mut places, cells) = me.search(|search: &mut Search| {
        let (mut positions, mut places, mut cells) = (Vec::new(), Vec::new(), Vec::new());
        // By the cell's number in the sheet: thirty more who find a thousand places taken go through many thousands of cells.
        let base = sheet.firstCell;
        let mut distances = Paged::new((sheet.width * sheet.height) as usize, ENDLESS);
        distances.set(middle - base, 0);
        // The lowest distance first and among equals the one that was found first. A cell stands in it again each time that a shorter way to it is found.
        let mut heap = BinaryHeap::from([Reverse((0, 0, middle))]);
        let mut number = 0;
        while places.len() < count
            && let Some(Reverse((distance, _, cell))) = heap.pop()
        {
            if distances.get(cell - base) != distance {
                continue;
            }
            let (x, y) = sheet.xy(cell);
            let cost = search.ground.costAt(sheet, x, y);
            // Beside a wall only who was sent right there, or goes alone
            if (if cell == middle || count == 1 { cost < SITE } else { cost == 1 }) && me.isFree(cell) {
                let across = STEP_STRAIGHT as f64 * ((y - middleY) as f64 * aheadX - (x - middleX) as f64 * aheadY);
                places.push(At { along: 0.0, across, number: places.len() });
                positions.push(me.placeOfCell(cell));
                cells.push(cell)
            }
            for i in 0..8 {
                let (dx, dy) = (STEP_X[i] * width, STEP_Y[i] * width);
                if x + dx < 0 || y + dy < 0 || x + dx >= sheet.width || y + dy >= sheet.height {
                    continue;
                }
                let (to, all) = (sheet.cell(x + dx, y + dy), distance + steps[i]);
                if all < distances.get(to - base) && search.isOpenBetween(sheet, (x, y), (dx, dy), ALL) {
                    distances.set(to - base, all);
                    number += 1;
                    heap.push(Reverse((all, number, to)))
                }
            }
        }
        (positions, places, cells)
    });
    // How deep each lies, by the way to where they come from
    let costs = w.ask_each(cells.len().div_ceil(PIECE), |w, i| {
        let Some(ground) = Mover::of(w, &inMiddle) else { return Vec::new() };
        ground.search(|search| cells[i * PIECE..].iter().take(PIECE).map(|cell| search.wayCost(*cell, approach.start)).collect::<Vec<_>>())
    });
    places.iter_mut().zip(costs.into_iter().flatten()).for_each(|(place, cost)| place.along = cost as f64);
    (positions, places)
}

/// Who attacks a victim together stops row behind row: the nearest go in so far that all rows behind them come into range too.
pub fn placeAttackers(w: &mut Now, units: &[Obj], victim: Obj) {
    let target = *w[victim].getPosition();
    let mut list: Vec<(Real, usize)> = units
        .iter()
        .enumerate()
        .map(|(number, unit)| {
            let pos = w[*unit].getPosition();
            let (dx, dy) = (pos.x - target.x, pos.y - target.y);
            (dx * dx + dy * dy, number)
        })
        .collect();
    list.sort_by(|a, b| b.0.total_cmp(&a.0).then(b.1.cmp(&a.1)));
    let (mut depth, mut left) = (0, FRONT);
    for (_, number) in list {
        let room = Who::of(w, units[number]).room;
        let width = 2 * room.radius + room.center as i32;
        if left < width {
            depth += width;
            left = FRONT
        }
        left -= width;
        let order = LargeOrder { victim: w.getID(victim), depth, ..Default::default() };
        if let Some(ai) = w[units[number]].m_ai {
            w[ai].m_largeOrder = Some(order)
        }
    }
}
