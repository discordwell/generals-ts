//! How a unit of a large battle follows its path. docs/large-battles.md has the whole, and src/engine/largefollow.ts is the same in TypeScript.

use crate::gates::GOAL_SHIFT;
use crate::trace::{Search, goneAfter};
use crate::way::Mover;
use enums::*;
use math::basetype::Coord3D;
use moving::PathMembers;
use object::*;
use paths::{CELL_OBSTACLE, Cell, Pathfinder, Viewer, Who, chain};

/// So many cells ahead a unit looks for walls.
const LOOK: i32 = 12;
const CELL: f64 = PATHFIND_CELL_SIZE_F as f64;
/// So far ahead on its path a unit looks before a corner, and goes when it was pushed aside.
const AHEAD: f64 = 4.0 * CELL;
/// Whoever is no farther from the line of his path is on it.
const ON_PATH: f64 = 0.75 * CELL;
/// So many frames of 30 a second pass before a path is made anew once more.
const RENEW: i32 = 30;
/// When the ground has changed, all look over their paths within so many.
const LOOK_AGAIN: i32 = 15;

/// What the first LOOK cells of a line are
#[derive(Clone, Copy, PartialEq, PartialOrd)]
enum Ahead {
    Clear,
    BesideWall,
    Closed,
}
fn lookAhead(me: &Mover, search: &Search, cell: u32, pos: &Coord3D, to: &Coord3D) -> Ahead {
    let sheet = me.shape.sheetOf(cell);
    let half = if me.isCenter() { 0.0 } else { CELL / 2.0 };
    let cellOf = |at: Real| ((at as f64 + half) / CELL).floor() as i32;
    let (dx, dy) = (cellOf(to.x) - cellOf(pos.x), cellOf(to.y) - cellOf(pos.y));
    let long = dx.abs().max(dy.abs());
    let (x, y) = sheet.xy(cell);
    let (endX, endY) = (x + goneAfter(LOOK.min(long), dx, long), y + goneAfter(LOOK.min(long), dy, long));
    if endX < 0 || endY < 0 || endX >= sheet.width || endY >= sheet.height {
        Ahead::Closed
    } else if search.isClear(sheet, (x, y), (dx, dy), LOOK) {
        Ahead::Clear
    } else if search.isOpenBetween(sheet, (x, y), (dx, dy), LOOK) {
        Ahead::BesideWall
    } else {
        Ahead::Closed
    }
}

/// What has to be done with the path, beside the answer
enum Then {
    Nothing,
    /// A new path from here, and if there is none the way by the ground alone
    Renew,
}

/// Path::computePointOnPath for a large battle: where the unit should head for now, and how far it still has to go. The way lies free from corner to corner, so there is little to look at.
/// Corners that lie behind the unit are taken from the path: it never turns back to one, and the path that is saved says by itself how far the unit has come. None if there is no ground for him.
pub fn pointOnPath(w: &mut W, this: Mine<Path>, pos: &Coord3D) -> Option<ClosestPointOnPathInfo> {
    let (now, me) = (w.getFrame(), w.me().idx());
    // What was found in this frame for the same place holds.
    let inFrame = -1 - now as i32;
    let path = &w[this];
    if path.m_cpopValid && path.m_cpopIn == *pos && path.m_cpopCountdown == inFrame {
        return Some(path.m_cpopOut.clone());
    }
    let set = w[w[me].m_ai?].m_locomotorSet.map(|set| w.mine(set))?;
    let who = Who::of(w, me).with(&w[set]);
    feel(w, &who, pos);
    let version = Mover::of(w, &who)?.version;
    // The original's search has just made it: into a building, for instance.
    if w[this].m_groundVersion == 0 {
        w[this].m_groundVersion = version
    }
    if w[this].m_groundVersion != version && (now + w.number(me)) % frames(w, LOOK_AGAIN) == 0 {
        w[this].m_groundVersion = version;
        let isOpen = Mover::of(w, &who).is_none_or(|mover| mover.search(|search| isPathOpen(&mover, search, &w[this])));
        if !isOpen {
            renewPath(w, this, set, pos);
        }
    }
    let look = |w: &mut W| {
        let mover = Mover::of(w, &who)?;
        let (passed, point, then) = mover.search(|search| follow(&mover, search, &w[this], pos));
        if passed > 0 {
            dropFirst(&mut w[this], passed)
        }
        Some((point, then))
    };
    let (mut point, mut then) = look(w)?;
    // Something was built there, or the unit was pushed around a corner. A new path from here, or if that has just been tried by the ground alone.
    if let Then::Renew = then
        && now >= w[this].m_renewedIn + frames(w, RENEW)
        && renewPath(w, this, set, pos)
    {
        (point, then) = look(w)?
    }
    if let Then::Renew = then
        && let Some(to) = Mover::of(w, &who).and_then(|mover| mover.search(|search| direction(&mover, search, &w[this], pos)))
    {
        point.posOnPath = to
    }
    let path = &mut w[this];
    (path.m_cpopValid, path.m_cpopIn, path.m_cpopOut, path.m_cpopCountdown) = (true, *pos, point.clone(), inFrame);
    Some(point)
}
/// His player has found something of which he did not know when one of his is about to walk into it: who hides in full sight, or what nobody has seen in time. From then on his ways go around it.
fn feel(w: &mut W, who: &Who, pos: &Coord3D) {
    let (me, pf) = (w.me().idx(), w.the::<Pathfinder>());
    let Viewer::Player(player) = who.viewer else { return };
    let (cells, seen, extent) = (&pf.m_cells, pf.m_known.of(&pf.m_cells, who.viewer), pf.m_cells.m_extent);
    if !pf.m_known.hasOwn(player) || w[me].m_layer != PathfindLayerEnum::LAYER_GROUND {
        return;
    }
    let (at, far) = (who.room.cellOf(pos), who.room.radius + 1);
    let (xs, ys) = ((at.x - far).max(0)..=(at.x + far).min(extent.hi.x), (at.y - far).max(0)..=(at.y + far).min(extent.hi.y));
    if [xs.start(), xs.end()].iter().all(|x| [ys.start(), ys.end()].iter().all(|y| !seen.isOwnAt(**x, **y))) {
        return;
    }
    let isMet = |cell: &Cell| cells.getType(*cell) == CELL_OBSTACLE && seen.getObstacleID(*cell) != cells.getObstacleID(*cell);
    let met = xs.flat_map(|x| ys.clone().map(move |y| (x, y))).map(|(x, y)| cells.ground(x, y)).find(isMet).map(|cell| cells.getObstacleID(cell));
    if let Some(id) = met {
        let side = w.the::<PlayerList>().alliesOf(player) | Players::of(player);
        w.then(rank::COUNT, me, move |w| w.the_mut::<Pathfinder>().m_known.meet(side, id))
    }
}

/// The unit has passed so many corners.
pub(crate) fn dropFirst(path: &mut Path, count: usize) {
    if count == 0 {
        return;
    }
    path.m_nodes.drain(..count);
    // Whoever counts on from the corner where he was last begins at the first one that is left.
    path.m_cpopRecentStart = None;
    path.m_nodes.iter_mut().for_each(|node| node.m_nextOpti = node.m_nextOpti.map(|next| next - count as u32))
}

/// How many corners it has passed, and where it goes
fn follow(me: &Mover, search: &mut Search, path: &Path, pos: &Coord3D) -> (usize, ClosestPointOnPathInfo, Then) {
    let cell = me.cellAt(me.layer, pos);
    let isOpen = search.isOpen(cell);
    let nodes = &path.m_nodes[..];
    let next = |at: usize| nodes[at].m_nextOpti.map(|next| next as usize);
    /// How far it has come on the line from a node to its next one
    fn along(node: &PathNode, pos: &Coord3D) -> f64 {
        (pos.x - node.m_pos.x) as f64 * node.m_nextOptiDirNorm2D.x as f64 + (pos.y - node.m_pos.y) as f64 * node.m_nextOptiDirNorm2D.y as f64
    }
    let on = |node: &PathNode, at: f64, z: Real| {
        let way = |from: Real, dir: Real| (from as f64 + dir as f64 * at) as Real;
        Coord3D { x: way(node.m_pos.x, node.m_nextOptiDirNorm2D.x), y: way(node.m_pos.y, node.m_nextOptiDirNorm2D.y), z }
    };
    let (mut at, mut turning) = (0, None);
    while let Some(to) = next(at) {
        let Some(after) = next(to) else { break };
        let (node, corner) = (&nodes[at], &nodes[to]);
        let left = node.m_nextOptiDist2D as f64 - along(node, pos);
        if left > CELL / 2.0 {
            if left > AHEAD || corner.m_layer != nodes[after].m_layer || corner.m_layer != node.m_layer {
                break;
            }
            // So near to the corner the unit already heads for a place behind it.
            let passed = along(corner, pos);
            let behind = (if passed > 0.0 { passed } else { 0.0 }) + AHEAD - left;
            let most = corner.m_nextOptiDist2D as f64;
            let way = on(corner, if behind < most { behind } else { most }, corner.m_pos.z);
            let isFree = isOpen && lookAhead(me, search, cell, pos, &way) == Ahead::Clear;
            // Around the corner on the inner side
            if !isFree || passed < 0.0 {
                turning = isFree.then_some(way);
                break;
            }
        }
        at = to
    }
    let node = &nodes[at];
    let Some(to) = next(at) else {
        let point = ClosestPointOnPathInfo { distAlongPath: 0.0, posOnPath: node.m_pos, layer: node.m_layer };
        return (at, point, Then::Nothing);
    };
    let goal = nodes[to].m_pos;
    let layer = if nodes[to].m_layer.0 > PathfindLayerEnum::LAYER_GROUND.0 { nodes[to].m_layer } else { node.m_layer };
    let (dx, dy) = ((goal.x - pos.x) as f64, (goal.y - pos.y) as f64);
    let mut left = (dx * dx + dy * dy).sqrt();
    let mut from = to;
    while let Some(to) = next(from) {
        left += nodes[from].m_nextOptiDist2D as f64;
        from = to
    }
    let mut point = ClosestPointOnPathInfo { distAlongPath: left as Real, posOnPath: turning.unwrap_or(goal), layer };
    if turning.is_some() || !isOpen {
        return (at, point, Then::Nothing);
    }
    let straight = lookAhead(me, search, cell, pos, &goal);
    if straight == Ahead::Clear {
        return (at, point, Then::Nothing);
    }
    // It was pushed aside, or the way itself is narrow: back to the path, some steps ahead.
    let gone = along(node, pos);
    let gone = if gone > 0.0 { gone } else { 0.0 };
    let dir = node.m_nextOptiDirNorm2D;
    let aside = ((pos.x - node.m_pos.x) as f64 * dir.y as f64 - (pos.y - node.m_pos.y) as f64 * dir.x as f64).abs();
    let length = node.m_nextOptiDist2D as f64;
    if straight == Ahead::Closed && aside < ON_PATH {
        // The path is open, and the line from the cell beside it meets the wall that it passes. So first onto the path.
        let (near, far) = (AHEAD / 8.0, AHEAD / 2.0 - 5.0 * aside);
        let to = gone + if far > near { far } else { near };
        point.posOnPath = on(node, if to < length { to } else { length }, goal.z);
        return (at, point, Then::Nothing);
    }
    let mut best = straight;
    // Back to the path itself, and not ahead on it, only if there is a wall between.
    for ahead in [AHEAD, AHEAD / 2.0, 0.0] {
        if gone + ahead > length || ahead == 0.0 && straight != Ahead::Closed {
            continue;
        }
        let way = on(node, gone + ahead, goal.z);
        let (dx, dy) = ((way.x - pos.x) as f64, (way.y - pos.y) as f64);
        if dx * dx + dy * dy < 1.0 {
            break;
        }
        let here = lookAhead(me, search, cell, pos, &way);
        if here < best {
            best = here;
            point.posOnPath = way
        }
        if here == Ahead::Clear {
            break;
        }
    }
    (at, point, if best == Ahead::Closed { Then::Renew } else { Then::Nothing })
}

/// Is everything behind the next corner still open?
fn isPathOpen(me: &Mover, search: &Search, path: &Path) -> bool {
    let nodes = &path.m_nodes[..];
    for (i, pair) in nodes.windows(2).enumerate().skip(1) {
        let [node, next] = pair else { break };
        let layer = if node.m_layer.0 < next.m_layer.0 { node.m_layer } else { next.m_layer };
        let (from, to) = (me.cellAt(layer, &node.m_pos), me.cellAt(layer, &next.m_pos));
        // Who shoots or wants to get in somewhere may end where it is closed.
        if i + 2 == nodes.len() && (path.m_hasExactEnd || !search.isOpen(to)) {
            return true;
        }
        let (sheet, other) = (me.shape.sheetOf(from), me.shape.sheetOf(to));
        if sheet.firstCell != other.firstCell {
            return false;
        }
        let ((x, y), (toX, toY)) = (sheet.xy(from), sheet.xy(to));
        if !search.isOpen(from) || !search.isOpenBetween(sheet, (x, y), (toX - x, toY - y), i32::MAX) {
            return false;
        }
    }
    true
}

/// The path goes on from here to where it ended, by another way.
fn renewPath(w: &mut W, this: Mine<Path>, set: Mine<LocomotorSet>, pos: &Coord3D) -> bool {
    w[this].m_renewedIn = w.getFrame();
    let Some(end) = w[this].getLastNode().map(|node| node.m_pos) else { return false };
    // As in AIUpdateInterface::computePath: a building into which it wants to go is no obstacle.
    let ignore = w[w.me()].m_ai.map_or(ObjectID::INVALID_ID, |ai| w[ai].m_ignoreObstacleID);
    let fresh = Pathfinder_findPath(w, set, pos, &end, ignore).or_else(|| Pathfinder_findClosestPath(w, set, pos, &mut end.clone(), false, 0.0, false, ignore));
    let Some(mut fresh) = fresh else { return false };
    let hasExactEnd = w[this].m_hasExactEnd;
    if hasExactEnd && let Some(last) = fresh.getLastNode() {
        // As far as AIUpdateInterface::computeAttackPath moves an end
        let (dx, dy, layer) = (last.m_pos.x - end.x, last.m_pos.y - end.y, last.m_layer);
        if dx * dx + dy * dy < 9.0 * PATHFIND_CELL_SIZE_F * PATHFIND_CELL_SIZE_F {
            fresh.updateLastNode(&end, layer)
        }
    }
    let path = &mut w[this];
    path.m_nodes = fresh.m_nodes;
    path.m_cpopRecentStart = None;
    path.m_groundVersion = fresh.m_groundVersion;
    path.m_hasExactEnd = fresh.m_hasExactEnd;
    chain(path);
    true
}

/// The way to a unit's goal from any place, by the ground alone: a place two cells further on that way. None if there is none.
fn direction(me: &Mover, search: &mut Search, path: &Path, pos: &Coord3D) -> Option<Coord3D> {
    let end = path.getLastNode()?;
    let (cell, goal) = (me.cellAt(me.layer, pos), me.cellAt(end.m_layer, &end.m_pos));
    if !search.isOpen(cell) {
        return search.nearestOpen(cell, search.partOf(goal), 16).map(|cell| me.placeOfCell(cell));
    }
    if !search.isOpen(goal) {
        return None;
    }
    if !search.areInOneTile(cell, goal) {
        return search.stepsOn(cell, goal).map(|cell| me.placeOfCell(cell));
    }
    if !search.findTrace(cell, goal, GOAL_SHIFT, None) {
        return None;
    }
    // Not around a corner
    let trace = &search.desk.trace.cells;
    let second = trace[2.min(trace.len() - 1)];
    let sheet = me.shape.sheetOf(cell);
    let ((x, y), (toX, toY)) = (sheet.xy(cell), sheet.xy(second));
    Some(me.placeOfCell(if search.isOpenBetween(sheet, (x, y), (toX - x, toY - y), i32::MAX) { second } else { trace[1.min(trace.len() - 1)] }))
}
