//! The ways that the units of a large battle ask for. docs/large-battles.md has the whole, and src/engine/largeway.ts is the same in TypeScript.

use crate::flow::{AllWaits, Waits};
use crate::gates::{ENDLESS, GOAL_SHIFT, GROUP_SHIFT};
use crate::ground::{Ground, Kind, Pair, STEP_STRAIGHT, Shape, Sheet};
use crate::taut::Lane;
use crate::trace::{EXTRA_UNIT, NEAR, Search, Trace, apart, isOpenForNew, round, withDesk};
use crate::*;
use enums::*;
use math::basetype::{Coord3D, REAL_TO_INT_FLOOR};
use moving::PathMembers;
use object::*;
use paths::{CELL_IMPASSABLE, Cell, Cells, Pathfinder, Seeker, Seen, Who, chain, coordOfCell};
use weapons::WeaponMembers;

/// So far a unit that stands where nothing is open looks for a way out.
pub const OUT: i32 = 16;
/// So many cells before the first place in range an attacker begins to look for its own.
const BEFORE: usize = 16;
/// So far around that place it looks for one behind those who shoot already. It has to bring the unit nearer by so many cells, or it waits where it is.
const BEHIND: i32 = 48;
/// What a way to a place as near to the victim as it should be may cost more than one to that place, or to the first in range
const LONGER: i32 = 150;
const WORTH_IT: f64 = 3.0;
const GROUND: PathfindLayerEnum = PathfindLayerEnum::LAYER_GROUND;

/// Somebody who wants to go somewhere: his ground, and what is asked of himself again and again
#[derive(Clone, Copy)]
pub struct Mover<'a> {
    pub w: &'a W<'a>,
    pub large: &'a Large,
    pub pf: &'a Pathfinder,
    pub cells: &'a Cells,
    /// The same as his player takes them to be
    pub seen: Seen<'a>,
    pub shape: &'a Shape,
    /// The place of his ground among all
    pub at: usize,
    pub version: u32,
    pub pair: &'a Pair,
    pub who: &'a Who,
    pub pos: Coord3D,
    pub layer: PathfindLayerEnum,
    pub isStuck: bool,
}

/// What somebody asks for, and what comes of it
pub struct Found {
    pub path: Path,
    /// Through these gates he goes, if his order counts them and he was not counted yet, and the version of their ground.
    pub counted: Option<(Vec<u32>, u32)>,
}
pub enum Attack {
    Way(Path),
    /// There is no place that is nearer than where he is: he should ask again after a while.
    Stays,
}

pub fn kindOf(w: &W, who: &Who) -> Kind {
    Kind::of(who, hasOutside(w.the::<Pathfinder>()))
}
/// Has it to be told apart whether somebody may leave the part of the map where one plays? It is asked of the path finder, and not of the grounds: whoever has just taken a state has none yet, and would take every map for one with a part.
pub fn hasOutside(pf: &Pathfinder) -> bool {
    let (inside, all) = (&pf.m_logicalExtent, &pf.m_cells.m_extent);
    inside.lo.x > all.lo.x || inside.lo.y > all.lo.y || inside.hi.x < all.hi.x || inside.hi.y < all.hi.y
}
impl Kind {
    pub fn of(who: &Who, hasOutside: bool) -> Kind {
        Kind { surfaces: who.surfaces, isCrusher: who.isCrusher, radius: who.room.radius, isInside: who.isHuman && hasOutside }
    }
}

impl<'a> Mover<'a> {
    /// None if nobody like him has ever asked for his ground: it is made before the next batch.
    pub fn of(w: &'a W<'a>, who: &'a Who) -> Option<Mover<'a>> {
        let large = w.the::<Large>();
        let (at, version) = large.map.find(kindOf(w, who), who.viewer)?;
        let obj = who.obj?;
        let isStuck = w[obj].m_ai.is_some_and(|ai| w[ai].m_isBlockedAndStuck);
        let (pos, layer) = (*w[obj].getPosition(), w[obj].m_layer);
        let pf = w.the::<Pathfinder>();
        let seen = pf.m_known.of(&pf.m_cells, who.viewer);
        Some(Mover { w, large, pf, cells: &pf.m_cells, seen, shape: &large.map.shape, at, version, pair: large.map.at(at), who, pos, layer, isStuck })
    }
    pub fn ground(&self) -> &'a Ground {
        &self.pair.alone
    }
    pub fn crowd(&self) -> &'a Ground {
        &self.pair.crowd
    }
    pub fn isCenter(&self) -> bool {
        self.who.room.center
    }
    /// On the desk of this thread, over his ground
    pub fn search<R>(&self, does: impl FnOnce(&mut Search) -> R) -> R {
        withDesk(|desk| does(&mut Search { shape: self.shape, ground: self.ground(), frame: self.w.getFrame(), desk }))
    }

    /// The number of the cell at a place in the world, inside the map
    pub fn cellAt(&self, layer: PathfindLayerEnum, pos: &Coord3D) -> u32 {
        let half = if self.isCenter() { 0.0 } else { PATHFIND_CELL_SIZE_F / 2.0 };
        let (x, y) = (REAL_TO_INT_FLOOR((pos.x + half) / PATHFIND_CELL_SIZE_F), REAL_TO_INT_FLOOR((pos.y + half) / PATHFIND_CELL_SIZE_F));
        let mut sheet = self.shape.sheetOfLayer(layer);
        // Beside the bridge and at its end the ground counts, as in Pathfinder::getCell.
        if !sheet.has(x, y) || self.cells.getType(Cell(sheet.cell(x - sheet.x, y - sheet.y))) == CELL_IMPASSABLE {
            sheet = &self.shape.sheets[0]
        }
        sheet.cell((x - sheet.x).clamp(0, sheet.width - 1), (y - sheet.y).clamp(0, sheet.height - 1))
    }
    /// Where he stands when he has this cell
    pub fn placeOfCell(&self, cell: u32) -> Coord3D {
        let sheet = self.shape.sheetOf(cell);
        let (x, y) = sheet.xy(cell);
        coordOfCell(self.w, x + sheet.x, y + sheet.y, self.isCenter(), sheet.layer)
    }
    /// The cell at a place, or the open one nearest to it: of this part, or of any
    pub fn cellNear(&self, search: &Search, layer: PathfindLayerEnum, pos: &Coord3D, part: Option<u32>) -> Option<u32> {
        let cell = self.cellAt(layer, pos);
        if search.isOpenForNew(cell) && (part.is_none() || search.partOf(cell) == part) { Some(cell) } else { search.nearestOfAll(cell, part) }
    }
    /// The cell where a way from `start` to this place ends: there, or as near to it as one can get
    fn goalFrom(&self, search: &mut Search, start: u32, layer: PathfindLayerEnum, pos: &Coord3D) -> Option<u32> {
        let part = search.partOf(start);
        if part.is_some() {
            return self.cellNear(search, layer, pos, part);
        }
        // No way leads out of the tile.
        let place = self.cellAt(layer, pos);
        let mut best = start;
        search.traceTo(start, |search, cell, _| {
            let Some((cell, _)) = cell else { return Some(best) };
            if search.apart(cell, place) < search.apart(best, place) {
                best = cell
            }
            None
        });
        Some(best)
    }
    /// His cell, or if that is closed, as in a building where he unloads, the open one through which he comes out with the shortest way to the goal. None if there is none near.
    fn startCell(&self, search: &Search, from: &Coord3D, goal: u32) -> Option<u32> {
        let cell = self.cellAt(self.layer, from);
        if search.isOpen(cell) {
            return Some(cell);
        }
        let open = search.nearestOpen(cell, search.partOf(goal), OUT).or_else(|| search.nearestOpen(cell, None, OUT))?;
        if self.shape.sheetOf(cell).firstCell != self.shape.sheetOf(goal).firstCell {
            return Some(open);
        }
        let most = search.apart(cell, open) + 4.0;
        let (mut best, mut bestCost) = (open, ENDLESS);
        let openPart = search.partOf(open);
        search.nearestWhere(cell, most.ceil() as i32, |at, _| {
            let distance = search.apart(at, cell);
            if search.isOpen(at) && distance <= most && search.partOf(at) == openPart {
                let cost = round((2 * STEP_STRAIGHT) as f64 * distance) + search.wayCost(at, goal);
                if cost < bestCost {
                    (best, bestCost) = (at, cost)
                }
            }
            false
        });
        Some(best)
    }
    /// Is this cell nobody else's goal?
    pub fn isFree(&self, cell: u32) -> bool {
        let sheet = self.shape.sheetOf(cell);
        self.isFreeAt(sheet, sheet.xy(cell))
    }
    fn isFreeAt(&self, sheet: &Sheet, (x, y): (i32, i32)) -> bool {
        Seeker { w: self.w, pf: self.pf, seen: self.seen, who: self.who, ignore: ObjectID::INVALID_ID }.checkDestination(x + sheet.x, y + sheet.y, sheet.layer)
    }
    fn isPinched(&self, cell: u32) -> bool {
        self.seen.getPinched(Cell(cell))
    }
    fn noteUnits(&self, search: &mut Search, middle: u32) {
        // Those who have got an order together all stand while the first of them looks for his way.
        let w = self.w;
        let leaves = |it: Obj| w[it].m_ai.is_some_and(|ai| w[ai].m_waitingForPath || w[ai].m_hasPath);
        // Whom he can drive over is not in his way, as in the original (Seeker::checkForMovement), so he does not turn aside for him. Since the repairs of number 6.
        let isCrushed = |it: Obj| {
            let Some(me) = self.who.obj.filter(|_| w.repairs() >= 6) else { return false };
            Object::getRelationship(w, me, it) == Relationship::ENEMIES && Object::canCrushOrSquish(w, me, it, CrushSquishTestType::TEST_CRUSH_OR_SQUISH)
        };
        search.noteUnits(self.cells, middle, self.who.id, |id| w.findObjectByID(id).is_some_and(|it| leaves(it) || isCrushed(it) || !self.who.knows(w, it)))
    }

    /// The trace as a path
    fn makePath(&self, search: &mut Search, from: &Coord3D, lane: Option<Lane>) -> Path {
        let (first, goal) = (search.desk.trace.cells[0], search.desk.trace.end());
        let isInOpen = first == self.cellAt(self.layer, from);
        let stretches = search.stretches(self.cells, lane);
        let mut path = Path::newInstance();
        let node = |m_pos, m_layer| PathNode { m_pos, m_layer, ..Default::default() };
        path.m_nodes.push(node(*from, self.layer));
        for (i, stretch) in stretches.iter().enumerate() {
            // Where a bridge begins and ends two corners lie at the same place, and the one of the bridge counts.
            let (sheet, isMap) = (stretch.sheet, stretch.sheet.layer == GROUND);
            let begin = if i == 0 { isInOpen } else { isMap } as usize;
            let end = stretch.corners.len() - (isMap && i + 1 < stretches.len()) as usize;
            for (x, y) in stretch.corners.iter().take(end).skip(begin) {
                let pos = coordOfCell(self.w, x + sheet.x, y + sheet.y, self.isCenter(), sheet.layer);
                if path.m_nodes.last().is_none_or(|last| last.m_pos.x != pos.x || last.m_pos.y != pos.y) {
                    path.m_nodes.push(node(pos, sheet.layer))
                }
            }
        }
        // It is there already.
        if path.m_nodes.len() == 1 {
            path.m_nodes.push(node(self.placeOfCell(goal), self.shape.sheetOf(goal).layer))
        }
        chain(&mut path);
        path.m_groundVersion = self.version;
        path
    }

    /// The way of a unit to a place, as a path like the original's, but with corners only. Where no way leads there it ends at the open cell nearest to the place, and None is for a unit that stands where nothing is open.
    /// It looks at the ground. Only who goes alone or is stuck also goes around those who stand near the start or near the end.
    /// With `lazy`, the pathCostMultiplier of Pathfinder::findClosestPath, a unit whose place is taken does not go all the way there, the less the higher it is.
    pub fn findPath(&self, from: &Coord3D, to: &Coord3D, order: Option<&LargeOrder>, lazy: f64) -> Option<Found> {
        self.search(|search| {
            let found = self.findPathOn(search, from, to, order, lazy);
            search.forgetUnits();
            found
        })
    }
    fn findPathOn(&self, search: &mut Search, from: &Coord3D, to: &Coord3D, order: Option<&LargeOrder>, lazy: f64) -> Option<Found> {
        let layer = TerrainLogic_getLayerForDestination(self.w, to);
        let place = self.cellAt(layer, to);
        let start = self.startCell(search, from, place)?;
        let goal = self.goalFrom(search, start, layer, to)?;
        let order = order.filter(|order| order.x == to.x && order.y == to.y);
        // A gap that lets one through at a time is no way for a group, unless there is no other.
        let isWide = order.is_some_and(|order| order.isWide) && !self.isStuck;
        let mine = if isWide { self.crowd() } else { self.ground() };
        let waits = order.filter(|_| isWide).and_then(|order| self.waitsOf(order.flow));
        let mut on = search.on(mine);
        let isWithGroup = order.is_some_and(|order| order.rank >= 0 && self.traceWithGroup(&mut on, start, goal, order));
        if !isWithGroup && !on.findTrace(start, goal, if order.is_some() { GROUP_SHIFT } else { GOAL_SHIFT }, waits) {
            return None;
        }
        let isNew = order.is_some_and(|order| isWide && order.countedIn != self.version);
        let counted = isNew.then(|| (if isWithGroup || waits.is_none() { Vec::new() } else { on.desk.gates.clone() }, self.version));
        if lazy > 0.0 && (goal != place || !self.isFree(goal)) {
            self.stopEarly(&mut search.desk.trace, place, lazy)
        }
        // As in Pathfinder::buildActualPath: who goes to a building stops a step before the cell that lies against it.
        let trace = &mut search.desk.trace;
        if let [.., before, last] = trace.cells[..]
            && self.isPinched(last)
            && !self.isPinched(before)
        {
            trace.truncate(trace.len() - 1)
        }
        // In macro mode nobody is in another one's way.
        if (order.is_none() || self.isStuck) && !self.w.isMacro() {
            self.aroundUnits(search, true);
            self.aroundUnits(search, false)
        }
        let lane = order.map(|order| Lane { width: order.width, rank: order.rank, lane: order.lane });
        Some(Found { path: self.makePath(&mut search.on(mine), from, lane), counted })
    }
    fn waitsOf(&self, flow: u32) -> Option<&'a Waits> {
        let at = self.large.flows.iter().position(|it| it.number == flow)?;
        let waits: &AllWaits = self.large.waits.get(at)?;
        Some(waits.of((self.at, self.version), self.crowd(), &self.large.flows[at], self.w.getFrame(), self.w.steps()))
    }
    /// Not all the way to a place that is taken
    fn stopEarly(&self, trace: &mut Trace, place: u32, lazy: f64) {
        let (mut best, mut bestCost) = (0, f64::INFINITY);
        let sheet = self.shape.sheetOf(place).firstCell;
        for (i, (cell, cost)) in trace.cells.iter().zip(&trace.costs).enumerate() {
            if self.shape.sheetOf(*cell).firstCell != sheet {
                continue;
            }
            let (far, gone) = (apart(self.shape, *cell, place), *cost as f64 / STEP_STRAIGHT as f64);
            let cost = far * far + lazy * gone * gone;
            if cost < bestCost && self.isFree(*cell) {
                (best, bestCost) = (i, cost)
            }
        }
        trace.truncate(best + 1)
    }
    /// A small group stays together: the way to where the group goes, and only the last part to the unit's own place
    fn traceWithGroup(&self, search: &mut Search, start: u32, goal: u32, order: &LargeOrder) -> bool {
        let sheet = self.shape.sheetOf(goal);
        let group = Coord3D { x: order.groupX, y: order.groupY, z: 0.0 };
        let Some(middle) = self.cellNear(search, sheet.layer, &group, search.partOf(start)) else { return false };
        if search.apart(start, goal) <= NEAR as f64 || !search.findTrace(start, middle, GOAL_SHIFT, None) {
            return false;
        }
        let isNear = |cell: &u32| self.shape.sheetOf(*cell).firstCell == sheet.firstCell && apart(self.shape, *cell, goal) <= NEAR as f64;
        let Some(last) = search.desk.trace.cells.iter().position(isNear) else { return false };
        let from = search.desk.trace.cells[last];
        search.desk.trace.putAside(0, last + 1);
        if !search.traceNear(from, goal) {
            return false;
        }
        search.desk.trace.join(true);
        true
    }
    /// If the trace leads through somebody who stands near its start (or its end), that part goes around him. The cells around those who stand stay dear until `forgetUnits`.
    fn aroundUnits(&self, search: &mut Search, isStart: bool) {
        let count = search.desk.trace.len();
        // Seen from this end
        let at = |i: usize| if isStart { i } else { count - 1 - i };
        let end = search.desk.trace.cells[at(0)];
        let sheet = self.shape.sheetOf(end);
        let (x, y) = sheet.xy(end);
        self.noteUnits(search, end);
        let (mut near, mut isBlocked) = (1, false);
        while near < count {
            let cell = search.desk.trace.cells[at(near)];
            if self.shape.sheetOf(cell).firstCell != sheet.firstCell {
                break;
            }
            let (cellX, cellY) = sheet.xy(cell);
            if (cellX - x).abs() > NEAR || (cellY - y).abs() > NEAR {
                break;
            }
            isBlocked |= search.costOf(cell) > EXTRA_UNIT;
            near += 1
        }
        if !isBlocked {
            return;
        }
        let (from, to) = if isStart { (0, near - 1) } else { (count - near, count - 1) };
        let (start, goal) = (search.desk.trace.cells[from], search.desk.trace.cells[to]);
        if isStart {
            search.desk.trace.putAside(to, count)
        } else {
            search.desk.trace.putAside(0, from + 1)
        }
        // If there is no other one it stays as it was.
        if search.traceNear(start, goal) {
            search.desk.trace.join(!isStart)
        }
    }

    /// The way to a place from which the weapon reaches the victim (or the position): along the way to it until it comes into range, and from there to the free place in range and in sight that is reached first, around those who
    /// stand there. Where all of them are taken it ends behind them. None if no way leads nearer to the victim at all.
    pub fn findAttackPath(&self, from: &Coord3D, victim: Option<Obj>, victimPos: &Coord3D, weapon: Idx<Weapon>, order: Option<&LargeOrder>) -> Option<Attack> {
        let behind = self.search(|search| {
            let found = self.findAttackPathOn(search, from, victim, victimPos, weapon, order);
            search.forgetUnits();
            found
        })?;
        match behind {
            Behind::Way(path) => Some(Attack::Way(path)),
            Behind::Stays => Some(Attack::Stays),
            Behind::At(cell) => self.findPath(from, &self.placeOfCell(cell), None, 0.0).map(|found| Attack::Way(found.path)),
        }
    }
    fn findAttackPathOn(
        &self,
        search: &mut Search,
        from: &Coord3D,
        victim: Option<Obj>,
        victimPos: &Coord3D,
        weapon: Idx<Weapon>,
        order: Option<&LargeOrder>,
    ) -> Option<Behind> {
        let (w, me) = (self.w, self.who.obj?);
        let target = victim.map_or(*victimPos, |victim| *w[victim].getPosition());
        let start = self.startCell(search, from, self.cellAt(GROUND, &target))?;
        let goal = self.goalFrom(search, start, GROUND, &target)?;
        if !search.findTrace(start, goal, GOAL_SHIFT, None) {
            return None;
        }
        // Far off there is nothing to ask.
        let aim = victim.map_or(Target::Pos(*victimPos), Target::Object);
        let reach = Weapon::getAttackDistance(w, weapon, me, victim) as f64 + 3.0 * PATHFIND_CELL_SIZE_F as f64;
        let looks = victim.is_none_or(|victim| !Object::isSignificantlyAboveTerrain(w, victim));
        let half = if self.isCenter() { PATHFIND_CELL_SIZE_F as f64 / 2.0 } else { 0.0 };
        // From the victim, squared
        let distanceAt = |sheet: &Sheet, (x, y): (i32, i32)| {
            let to = |at: i32, target: Real| at as f64 * PATHFIND_CELL_SIZE_F as f64 + half - target as f64;
            let (dx, dy) = (to(x + sheet.x, target.x), to(y + sheet.y, target.y));
            dx * dx + dy * dy
        };
        let distanceOf = |cell: u32| {
            let sheet = self.shape.sheetOf(cell);
            distanceAt(sheet, sheet.xy(cell))
        };
        let reachesFrom = |cell: u32, distance: f64| {
            if cell == start || distance > reach * reach {
                return false;
            }
            let pos = self.placeOfCell(cell);
            Weapon::isGoalPosWithinAttackRange(w, weapon, me, &pos, aim) && !(looks && Pathfinder_isAttackViewBlockedByObstacle(w, me, &pos, victim, victimPos))
        };
        let reaches = |cell: u32| reachesFrom(cell, distanceOf(cell));
        let onWay = search.desk.trace.cells.iter().position(|cell| reaches(*cell));
        // Nothing on the way: it stands too near, or no place near the victim is in sight. Look around where it stands or where it would come to.
        let mut first = onWay.unwrap_or_else(|| {
            let (dx, dy) = ((target.x - from.x) as f64, (target.y - from.y) as f64);
            if dx * dx + dy * dy < reach * reach { 0 } else { search.desk.trace.len() - 1 }
        });
        // With a group behind it goes in deeper.
        let order = order.filter(|order| onWay.is_some() && victim.is_some_and(|victim| order.victim == w.getID(victim)));
        for _ in 0..order.map_or(0, |order| order.depth) {
            if first + 1 >= search.desk.trace.len() || !reaches(search.desk.trace.cells[first + 1]) {
                break;
            }
            first += 1
        }
        let place = search.desk.trace.cells[first];
        // The search does not leave its sheet: for a place on a bridge, or right behind one, it begins where the way comes onto it.
        let isHere = |cell: &u32| self.shape.sheetOf(*cell).firstCell == self.shape.sheetOf(place).firstCell;
        let turn = first - search.desk.trace.cells[first.saturating_sub(BEFORE)..first].iter().rev().take_while(|cell| isHere(cell)).count();
        let (turnCell, placeCost) = (search.desk.trace.cells[turn], search.desk.trace.costs[first] - search.desk.trace.costs[turn]);
        search.desk.trace.putAside(0, turn + 1);
        self.noteUnits(search, turnCell);
        let far = distanceOf(place).sqrt() + PATHFIND_CELL_SIZE_F as f64;
        let near = if onWay.is_some() { far * far } else { ENDLESS as f64 };
        // The first that is as near to the victim as the place on the way. If that takes long, the first at all, but in rows the nearest to the victim: at the edge of the range it would stand in the way of those behind it.
        let (mut any, mut anyCost, mut anyDistance) = (None, 0, f64::INFINITY);
        let sheet = self.shape.sheetOf(turnCell);
        let isFound = search.traceTo(turnCell, |_, cell, cost| {
            let Some((cell, at)) = cell.filter(|_| any.is_none() || cost <= anyCost.max(placeCost) + LONGER) else { return any };
            let distance = distanceAt(sheet, at);
            if distance > reach * reach || distance > near && distance >= anyDistance || !self.isFreeAt(sheet, at) || !reachesFrom(cell, distance) {
                return None;
            }
            if distance <= near {
                return Some(cell);
            }
            if any.is_none() {
                anyCost = cost
            }
            any = Some(cell);
            anyDistance = if order.is_some() { distance } else { 0.0 };
            None
        });
        if isFound {
            search.desk.trace.join(true);
            return Some(Behind::Way(self.makePath(search, from, None)));
        }
        search.forgetUnits();
        onWay?;
        let part = search.partOf(start);
        let sheet = self.shape.sheetOf(place);
        let isOpen = |(x, y): (i32, i32)| isOpenForNew(search.ground.costAt(sheet, x, y));
        let behind = search.nearestWhere(place, BEHIND, |cell, at| isOpen(at) && self.isFreeAt(sheet, at) && search.partOf(cell) == part);
        let isWorthIt = |behind: &u32| search.apart(*behind, place) + WORTH_IT <= search.apart(start, place);
        Some(behind.filter(isWorthIt).map_or(Behind::Stays, Behind::At))
    }
}
enum Behind {
    Way(Path),
    Stays,
    /// To this cell, as to any other place
    At(u32),
}

/// Is this a way for `findPath`? The original's search has those into a building that is no obstacle to the unit, and on walls.
pub fn isLargeWay(w: &W, to: &Coord3D, ignore: ObjectID) -> bool {
    let me = w.me();
    if w[me].m_layer == PathfindLayerEnum::LAYER_WALL {
        return false;
    }
    if ignore == ObjectID::INVALID_ID {
        return true;
    }
    let pf = w.the::<Pathfinder>();
    let isThere = |layer, pos| pf.getClippedCell(layer, pos).is_some_and(|cell| pf.m_cells.isObstaclePresent(cell, ignore));
    !isThere(TerrainLogic_getLayerForDestination(w, to), to) && !isThere(w[me].m_layer, w[me].getPosition())
}
