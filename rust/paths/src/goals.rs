/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

//! Translated to Rust and changed: of AIPathfind.cpp who stands in which cells and who is on his way to them, and whom he asks to let him pass.

use crate::blocks::Blocks;
use crate::cells::*;
use crate::layer::{WallPiece, isPointOnWall};
use crate::seeker::*;
use crate::*;
use ai::AIUpdateInterfaceMembers;
use math::basetype::{Coord3D, ICoord2D, RTS};
use world::World;

const NO_CELL: ICoord2D = ICoord2D { x: -1, y: -1 };
const GROUND: PathfindLayerEnum = PathfindLayerEnum::LAYER_GROUND;

/// The cells of somebody: he has them, or goes to them. On a layer, on the ground, or on both where the two overlap.
#[derive(Clone, Copy)]
pub struct Place {
    cell: ICoord2D,
    room: Room,
    layer: PathfindLayerEnum,
    isOnGround: bool,
}
impl Place {
    /// Where somebody goes, if he goes anywhere
    pub fn goalOf(w: &W, it: Obj) -> Option<(Idx<AIUpdateInterface>, Place)> {
        let ai = w[it].m_ai?;
        let (cell, layer) = (w[ai].m_pathfindGoalCell, w[it].m_destinationLayer);
        let room = Room::of(w[it].m_geometryInfo.m_boundingCircleRadius);
        (cell.x >= 0 && cell.y >= 0).then_some((ai, Place { cell, room, layer, isOnGround: layer == GROUND }))
    }
    pub fn each(self, w: &mut Now, mut does: impl FnMut(&mut Cells, Cell)) {
        let pf = w.the_mut::<Pathfinder>();
        for (i, j) in self.room.around(self.cell) {
            for layer in [(self.layer != GROUND).then_some(self.layer), self.isOnGround.then_some(GROUND)].into_iter().flatten() {
                if let Some(cell) = pf.getCell(layer, i, j) {
                    does(&mut pf.m_cells, cell)
                }
            }
        }
    }
}

/// Only consider mobile, and only ai objects.
fn mobileAI(w: &W) -> Option<Mine<AIUpdateInterface>> {
    let me = w.me();
    if !isReady(w) || Object::isKindOf(w, me.idx(), KindOfType::KINDOF_IMMOBILE) { None } else { w[me].m_ai.map(|ai| w.mine(ai)) }
}
fn roomOf(w: &W) -> Room {
    Room::of(w[w.me()].m_geometryInfo.m_boundingCircleRadius)
}

/// In a deed a goal is taken at once: of ten who leave a house one after the other each sees where those before him go. In a turn it waits for the end of the batch.
fn claim(w: &mut W, deed: impl FnOnce(&mut Now) + Send + 'static) {
    let (me, isExact) = (w.me().idx(), w.isExact());
    match w.asDeed().filter(|_| !isExact) {
        Some(w) => deed(w),
        None => w.then(rank::CLAIM, me, deed),
    }
}
/// The cells to which the unit goes: nobody else shall take them.
pub fn updateGoal(w: &mut W, newGoalPos: &Coord3D, layer: PathfindLayerEnum) {
    let Some(ai) = mobileAI(w) else { return };
    let me = w.me();
    if !AIUpdateInterface::isDoingGroundMovement(w, ai) {
        // exception:sniped choppers are on ground
        let isUnmannedHelicopter =
            Object::isKindOf(w, me.idx(), KindOfType::KINDOF_PRODUCED_AT_HELIPAD) && w[me].isDisabledByType(DisabledType::DISABLED_UNMANNED);
        if RTS::GENERALS() || !isUnmannedHelicopter {
            return updateAircraftGoal(w, ai, newGoalPos);
        }
    }
    let room = roomOf(w);
    let cell = room.cellOf(newGoalPos);
    if w[me].m_destinationLayer == layer && cell == w[ai].m_pathfindGoalCell {
        return;
    }
    removeGoal(w);
    let isOnGround = layer == GROUND || TerrainLogic_objectInteractsWithBridgeEnd(w, me.idx(), layer);
    w[me].m_destinationLayer = layer;
    w[ai].m_pathfindGoalCell = cell;
    let id = w.getID(me.idx());
    let place = Place { cell, room, layer, isOnGround };
    claim(w, move |w| place.each(w, |cells, cell| cells.setGoalUnit(cell, id)))
}
fn updateAircraftGoal(w: &mut W, ai: Mine<AIUpdateInterface>, newGoalPos: &Coord3D) {
    removeGoal(w);
    // For now, we are only doing HOVER, and WINGS.
    if !isAircraftThatAdjustsDestination(w, ai) {
        return;
    }
    let me = w.me();
    let room = roomOf(w);
    let cell = room.cellOf(newGoalPos);
    if cell == w[ai].m_pathfindGoalCell {
        return;
    }
    w[ai].m_pathfindGoalCell = cell;
    let id = w.getID(me.idx());
    let place = Place { cell, room, layer: GROUND, isOnGround: true };
    claim(w, move |w| place.each(w, |cells, cell| cells.setGoalAircraft(cell, id)))
}
pub fn removeGoal(w: &mut W) {
    let Some(ai) = mobileAI(w) else { return };
    let me = w.me();
    let cell = std::mem::replace(&mut w[ai].m_pathfindGoalCell, NO_CELL);
    if cell.x < 0 || cell.y < 0 {
        return;
    }
    let mut room = roomOf(w);
    room.radius = room.radius.max(1);
    let id = w.getID(me.idx());
    let place = Place { cell, room, layer: w[me].m_destinationLayer, isOnGround: true };
    claim(w, move |w| {
        place.each(w, |cells, cell| {
            if cells.getGoalUnit(cell) == id {
                cells.setGoalUnit(cell, ObjectID::INVALID_ID)
            }
            if cells.getGoalAircraft(cell) == id {
                cells.setGoalAircraft(cell, ObjectID::INVALID_ID)
            }
        })
    })
}

/// While nobody else is at work: somebody gives up the cells to which he goes, and gets others at once. Whoever is asked next sees it.
pub fn leaveGoal(w: &mut Now, it: Obj) {
    let Some((ai, mut place)) = Place::goalOf(w, it) else { return };
    (place.room.radius, place.isOnGround) = (place.room.radius.max(1), true);
    w[ai].m_pathfindGoalCell = NO_CELL;
    let id = w.getID(it);
    place.each(w, |cells, cell| {
        if cells.getGoalUnit(cell) == id {
            cells.setGoalUnit(cell, ObjectID::INVALID_ID)
        }
    })
}
pub fn claimGoal(w: &mut Now, it: Obj, pos: &Coord3D, layer: PathfindLayerEnum) {
    leaveGoal(w, it);
    let Some(ai) = w[it].m_ai else { return };
    let room = Room::of(w[it].m_geometryInfo.m_boundingCircleRadius);
    let cell = room.cellOf(pos);
    w[it].m_destinationLayer = layer;
    w[ai].m_pathfindGoalCell = cell;
    let (id, isOnGround) = (w.getID(it), layer == GROUND || TerrainLogic_objectInteractsWithBridgeEnd(w, it, layer));
    Place { cell, room, layer, isOnGround }.each(w, |cells, cell| cells.setGoalUnit(cell, id))
}

/// The cells in which the unit is
pub fn updatePos(w: &mut W, newPos: &Coord3D) {
    let Some(ai) = mobileAI(w) else { return };
    let me = w.me();
    let old = w[ai].m_pathfindCurCell;
    if !AIUpdateInterface::isDoingGroundMovement(w, ai) {
        if old.x >= 0 && old.y >= 0 {
            removePos(w)
        }
        return;
    }
    // A fault of the original: to know that he walks it works out how high he stands, and keeps that until he moves. Who is put onto a wall hears only behind it that he is not on the ground: he counts as high in the air.
    Object::keepAltitude(w);
    let room = roomOf(w);
    let cell = room.cellOf(newPos);
    if cell == old {
        return;
    }
    let layer = w[me].m_layer;
    // On a bridge, have to both layer & ground, where they overlap.
    let isOnGround = layer == GROUND || TerrainLogic_objectInteractsWithBridgeEnd(w, me.idx(), layer);
    w[ai].m_pathfindCurCell = cell;
    let id = w.getID(me.idx());
    w.then(rank::COUNT, me.idx(), move |w| {
        if layer == GROUND {
            return w.the_mut::<Pathfinder>().m_cells.moveUnit(id, room, old, cell);
        }
        leave(w, id, Place { cell: old, room, layer, isOnGround: true });
        Place { cell, room, layer, isOnGround }.each(w, |cells, cell| cells.setPosUnit(cell, id))
    })
}
pub fn removePos(w: &mut W) {
    let Some(ai) = mobileAI(w) else { return };
    let me = w.me();
    let cell = std::mem::replace(&mut w[ai].m_pathfindCurCell, NO_CELL);
    let (id, place) = (w.getID(me.idx()), Place { cell, room: roomOf(w), layer: w[me].m_layer, isOnGround: true });
    w.then(rank::COUNT, me.idx(), move |w| leave(w, id, place))
}
/// clearPosUnit: takes the unit from the cells where it was.
fn leave(w: &mut Now, id: ObjectID, place: Place) {
    if place.cell.x >= 0 && place.cell.y >= 0 {
        place.each(w, |cells, cell| {
            if cells.getPosUnit(cell) == id {
                cells.setPosUnit(cell, ObjectID::INVALID_ID)
            }
        })
    }
}
/// Updates an object's layer, making sure the object is actually on the bridge first.
pub fn updateLayer(w: &mut W, layer: PathfindLayerEnum) {
    let me = w.me();
    let isThere = layer == GROUND || TerrainLogic_objectInteractsWithBridgeLayer(w, me.idx(), layer, true);
    setLayer(w, if isThere { layer } else { GROUND })
}
/// Object::setLayer
pub fn setLayer(w: &mut W, layer: PathfindLayerEnum) {
    let me = w.me();
    if layer != w[me].m_layer {
        removePos(w);
        w[me].m_layer = layer;
        let pos = *w[me].getPosition();
        updatePos(w, &pos)
    }
}
/// The middle of the cells to which it goes
pub fn goalPosition(w: &W) -> Option<Coord3D> {
    let cell = w[w[w.me()].m_ai.filter(|_| isReady(w))?].m_pathfindGoalCell;
    (cell.x >= 0 && cell.y >= 0).then(|| coordOfCell(w, cell.x, cell.y, roomOf(w).center, GROUND))
}

// ---- who comes and goes

/// addObjectToPathfindMap
pub fn addObject(w: &mut Now, obj: Obj) {
    let isObstacle = w.with(|pf: &mut Pathfinder, w| !pf.m_cells.is_empty() && pf.classifyObjectFootprint(w, obj, true));
    if isObstacle && w.isOptimized() && w.getFrame() > 0 {
        // Whoever goes by what he sees does so when he knows of it, which `large` finds out (known.rs).
        let who = w.the::<Pathfinder>().m_known.whoSees();
        lookForOtherWays(w, obj, |player| !player.is_some_and(|player| who.has(player)))
    }
}
/// A fault that is repaired: a building stands now where others have their way. They ask for another one. `isAsked`: the units of this player
pub fn lookForOtherWays(w: &mut Now, building: Obj, isAsked: impl Fn(Option<u8>) -> bool + Sync) {
    let (id, place) = (w.getID(building), *w[building].getPosition());
    let radius = w[building].m_geometryInfo.m_boundingCircleRadius + PATHFIND_CELL_SIZE_F;
    let isBarred = |w: &Now, unit: Obj| {
        let Some(ai) = w[unit].m_ai.filter(|ai| w[*ai].m_hasPath && w[*ai].m_ignoreObstacleID != id) else { return false };
        // lookForWayAgain: who moves on the ground has no quick path.
        let isLooking = w[ai].m_waitingForPath || w[ai].m_isMovingOutOfTheWay;
        // Whom a script leads from point to point, whatever is there, has not asked for his way. He got one to wherever he had wanted to go last, or to the corner of the map.
        let [asTeam, alone] = [AIStateType::AI_FOLLOW_WAYPOINT_PATH_AS_TEAM_EXACT, AIStateType::AI_FOLLOW_WAYPOINT_PATH_AS_INDIVIDUALS_EXACT];
        let isLed = w.repairs() >= 10 && (w[ai].isInState(asTeam) || w[ai].isInState(alone));
        !isLooking
            && !isLed
            && isAsked(Object::getPlayerIndex(w, unit))
            && w[ai].m_path.is_some_and(|path| leadsThrough(&w[path], &place, radius))
            && AIUpdateInterface::isDoingGroundMovement(w, ai)
    };
    // Each building that is begun asks all who are on their way: whoever computers play among has thousands of them, and looks at them side by side.
    const PIECE: usize = 256;
    let all = &w.the::<GameLogic>().objects;
    let units = w.ask_each(all.len().div_ceil(PIECE), |w, i| all[i * PIECE..].iter().take(PIECE).copied().filter(|it| isBarred(w, *it)).collect::<Vec<_>>());
    let mut units: Vec<Obj> = units.into_iter().flatten().collect();
    units.sort_unstable_by_key(|it| w.number(*it));
    for unit in units {
        let w = &mut w.be(unit);
        let Some(ai) = w[unit].m_ai.map(|ai| w.mine(ai)) else { continue };
        w[ai].m_waitingForPath = true;
        crate::queue::queueForPath(w)
    }
}
/// Does the way, corner to corner, come so near to the place?
fn leadsThrough(path: &Path, place: &Coord3D, radius: Real) -> bool {
    let mut at = path.m_nodes.first();
    while let Some(node) = at {
        let Some(next) = node.m_nextOpti.map(|next| &path.m_nodes[next as usize]) else { return false };
        let (from, to) = (&node.m_pos, &next.m_pos);
        let (x, y) = (to.x - from.x, to.y - from.y);
        let length = x * x + y * y;
        let along = ((place.x - from.x) * x + (place.y - from.y) * y) / length;
        let part = if length == 0.0 || along <= 0.0 {
            0.0
        } else if along > 1.0 {
            1.0
        } else {
            along
        };
        let (dx, dy) = (from.x + part * x - place.x, from.y + part * y - place.y);
        if dx * dx + dy * dy < radius * radius {
            return true;
        }
        at = Some(next)
    }
    false
}
/// removeObjectFromPathfindMap. Just in case, by the time some units "die", they've become
/// lifeless immobile husks of debris, but we still need to remove them.  jba.
pub fn removeObject(w: &mut Now, obj: Obj) {
    if w.the::<Pathfinder>().m_cells.is_empty() || !leavesFootprint(w, obj) || Object::isKindOf(w, obj, KindOfType::KINDOF_BLAST_CRATER) {
        return; // since the footprints of craters are permanent, never remove them
    }
    if !isFence(w, obj) {
        removeUnit(w, obj);
        if Object::isKindOf(w, obj, KindOfType::KINDOF_WALK_ON_TOP_OF_WALL) {
            removeFromWall(w, obj)
        }
    }
    w.with(|pf: &mut Pathfinder, w| pf.classifyObjectFootprint(w, obj, false));
}
/// removeUnitFromPathfindMap
pub fn removeUnit(w: &mut Now, obj: Obj) {
    let mut w = w.be(obj);
    removePos(&mut w);
    removeGoal(&mut w)
}
/// don't pathfind around mines, don't care about projectiles, and it is important to not abuse bridge towers.
pub fn leavesFootprint(w: &W, obj: Obj) -> bool {
    let kinds = Object::getTemplate(w, obj).m_kindof;
    ![KindOfType::KINDOF_MINE, KindOfType::KINDOF_PROJECTILE, KindOfType::KINDOF_BRIDGE_TOWER].into_iter().any(|kind| kinds.test(kind))
}
pub fn isFence(w: &W, obj: Obj) -> bool {
    let template = Object::getTemplate(w, obj);
    template.m_fenceWidth > 0.0 && !template.m_kindof.test(KindOfType::KINDOF_DEFENSIVE_WALL)
}
fn removeFromWall(w: &mut Now, piece: Obj) {
    if w.the::<Pathfinder>().m_layers[LAYER_WALL as usize].isUnused() {
        return;
    }
    let id = w.getID(piece);
    w.the_mut::<Pathfinder>().m_wallPieces.iter_mut().filter(|it| **it == id).for_each(|it| *it = ObjectID::INVALID_ID);
    // Kill anybody on the wall: the object fell off it.
    let gone = [WallPiece::of(w, piece)];
    let mut fallen: Vec<Obj> =
        w.all::<Object>().filter(|it| w[*it].m_layer == PathfindLayerEnum::LAYER_WALL && isPointOnWall(&gone, w[*it].getPosition())).collect();
    fallen.sort_unstable_by_key(|it| w.number(*it));
    for it in fallen {
        let mut info = DamageInfo::default();
        info.in_.m_damageType = DamageType::DAMAGE_FALLING;
        info.in_.m_deathType = DeathType::DEATH_SPLATTED;
        info.in_.m_sourceID = w.getID(it);
        info.in_.m_amount = HUGE_DAMAGE_AMOUNT;
        Object_attemptDamage(w, it, &mut info)
    }
    // recalc the wall.
    w.with(|pf: &mut Pathfinder, w| pf.classifyWall(w))
}

/// Set up for a new map, with all that stands on it. Whoever moves takes his cells himself, when he comes or is loaded. Bridges that come later are taken in when it is called once more.
pub fn newMap(w: &mut World) {
    // So wide says a ground that is not there.
    const NO_GROUND: Real = 100000.0;
    if w.now_nobody(|w| TerrainLogic_getMaximumPathfindExtent(w).hi.x) > NO_GROUND {
        return;
    }
    // Walls stand there already when a game begins, and where two of them overlap the first one has the cells: who sees past them hangs on that. The original goes through its list.
    let isExact = w.isExact();
    let mut all: Vec<Obj> = if isExact { w.now_nobody(|w| allObjects(w).collect()) } else { w.all::<Object>().collect() };
    if !isExact {
        all.sort_unstable_by_key(|it| w.number(*it))
    }
    w.now_nobody(|w| {
        w.with(|pf: &mut Pathfinder, w| {
            pf.newMap(w);
            // Add existing objects.
            all.iter().for_each(|obj| _ = pf.classifyObjectFootprint(w, *obj, true));
            pf.m_isMapReady = true
        })
    });
}

// ---- who lets whom pass

/// aiMoveAwayFromUnit for somebody of the same side who stands in the way. `depth`: he asks others in his turn, and they ask nobody.
fn askToMoveAway(w: &mut W, other: Obj, depth: i32) {
    let me = w.me().idx();
    w.then(rank::ORDER, other, move |w| {
        let Some(ai) = w[w.me()].m_ai.map(|ai| w.mine(ai)) else { return };
        let parms = AICommandParms::new(AICommandType::AICMD_MOVE_AWAY_FROM_UNIT, CommandSourceType::CMD_FROM_AI);
        AIInterface::aiDoCommand(w, ai, &AICommandParms { m_obj: Some(me), m_intValue: depth, ..parms })
    })
}
/// Who stands in this cell, if he is an ally who can be asked at all, and has not been
fn allyAt(w: &W, cell: Option<Cell>, asked: &[Obj], isAlsoWhileAttacking: bool) -> Option<Obj> {
    let me = w.me().idx();
    let posUnit = cell.map_or(ObjectID::INVALID_ID, |cell| w.the::<Pathfinder>().m_cells.getPosUnit(cell));
    let ignored = w[me].m_ai.map_or(ObjectID::INVALID_ID, |ai| w[ai].m_ignoreObstacleID);
    if posUnit == ObjectID::INVALID_ID || posUnit == w.getID(me) || posUnit == ignored {
        return None; // Nobody, us, or the one we are ignoring.
    }
    let other = w.findObjectByID(posUnit).filter(|other| !asked.contains(other))?;
    let ai = w[other].m_ai?;
    // Only move allies.
    if Object::getRelationship(w, me, other) != Relationship::ALLIES || AIUpdateInterface::isMoving(w, ai) {
        return None;
    }
    // Don't move units that are attacking. [8/14/2003]
    //Kris: Patch 1.01 November 3, 2003
    //Black Lotus exploit fix -- moving while hacking. Packing or unpacking objects for example
    let isBusy = !isAlsoWhileAttacking && isAttacking(w, ai) || w[other].testStatus(ObjectStatusTypes::OBJECT_STATUS_IS_USING_ABILITY) || isBusy(w, ai);
    (RTS::GENERALS() || !isBusy).then_some(other)
}

/// Whoever stands on the way of the unit is told to let it pass. `depth` is 1 for one who wants to go somewhere, and more for one who makes way himself.
pub fn moveAllies(w: &mut W, depth: i32) {
    // In a large battle the crowd asks those who stand in the way.
    if w.isOptimized() {
        return;
    }
    let me = w.me();
    let Some(ai) = w[me].m_ai.map(|ai| w.mine(ai)).filter(|ai| w[*ai].m_hasPath) else { return };
    let Some(path) = w[ai].m_path.map(|path| w.mine(path)) else { return };
    let is = |kind| Object::isKindOf(w, me.idx(), kind);
    let blockedByAlly = w[path].m_blockedByAlly;
    // Harvesters & dozers want a clear path. For the others only move units if it is required.
    if !isReady(w) || depth > 2 || !blockedByAlly && !is(KindOfType::KINDOF_DOZER) && !is(KindOfType::KINDOF_HARVESTER) {
        return;
    }
    let (room, isInfantry, way, unit) = (roomOf(w), is(KindOfType::KINDOF_INFANTRY), w[path].clone(), w.getID(me.idx()).0 as u32);
    let isFirst = w.the::<Pathfinder>().m_blocks.is_none();
    let mut walk = blocks(w).get_or_insert_default().walk(unit, &way);
    // He may get another way meanwhile, and goes on along that one then: src/blocks.rs.
    while let Some((pos, layer)) = walk.here(known(w)) {
        for (i, j) in room.around(w.the::<Pathfinder>().worldToCell(&pos).0) {
            let Some(other) = allyAt(w, w.the::<Pathfinder>().getCell(layer, i, j), &[], false) else { continue };
            // Infantry can walk through other infantry, so just let them, and if this is a general clear operation, don't let infantry push vehicles.
            if !isInfantry || walk.isBlockedByAlly(known(w)) && !Object::isKindOf(w, other, KindOfType::KINDOF_INFANTRY) {
                // The original says it anew at each cell, and the second time ends what the first has begun.
                askToMoveAway(w, other, depth)
            }
        }
        walk.goOn(known(w))
    }
    if isFirst {
        *blocks(w) = None
    }
}
fn blocks<'a>(w: &'a mut W<'_>) -> &'a mut Option<Blocks> {
    &mut w.asDeed().expect("only in the exact order").the_mut::<Pathfinder>().m_blocks
}
fn known<'a>(w: &'a W<'_>) -> &'a Blocks {
    w.the::<Pathfinder>().m_blocks.as_ref().expect("as long as somebody walks")
}
/// Before the unit gives its way back, or gets `new` in its place
pub fn wayChanges(w: &mut W, new: Option<&Path>) {
    if w.the::<Pathfinder>().m_blocks.is_none() {
        return;
    }
    let me = w.me();
    let old = w[me].m_ai.filter(|ai| w[*ai].m_hasPath).and_then(|ai| w[ai].m_path).map(|path| w[w.mine(path)].clone());
    let unit = w.getID(me.idx()).0 as u32;
    let Some(blocks) = blocks(w) else { return };
    match (new, old) {
        (Some(new), old) => blocks.replace(unit, old.as_ref(), new),
        (None, Some(old)) => blocks.giveBack(unit, &old),
        (None, None) => {}
    }
}
pub fn moveAlliesAwayFromDestination(w: &mut W, destination: &Coord3D) {
    let me = w.me();
    if !isReady(w) {
        return;
    }
    let mut layer = w[me].m_layer;
    if layer == GROUND {
        layer = TerrainLogic_getLayerForDestination(w, destination)
    }
    let mut cells = Vec::new();
    w.the::<Pathfinder>().iterateCellsAlongLine(w[me].getPosition(), destination, layer, |_, to, _, _| {
        cells.push(to);
        false
    });
    let mut asked = Vec::new();
    for cell in cells {
        if let Some(other) = allyAt(w, Some(cell), &asked, true) {
            if !w.isExact() {
                asked.push(other)
            }
            askToMoveAway(w, other, 0)
        }
    }
}
