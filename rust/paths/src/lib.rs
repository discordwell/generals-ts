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

//! The path finder: which cells the ground has and who is in them, and the ways through them. Translated to Rust and changed: AIPathfind.h and AIPathfind.cpp.
//!
//! - **What is there for all** is `Pathfinder`: cells (`cells.rs`), layers of bridges and walls (`layer.rs`), zones (`zones.rs`), what a building does to them (`pathfinder.rs`). In a turn it is only read. Who comes to a cell or leaves it says so with a deed (`goals.rs`).
//! - **A search** (`search.rs`, `find.rs`, `hierarchical.rs`, `groundpath.rs`) writes only into its `Field`, and each thread has one. So all who wait for a way in a frame can search at the same time (`queue.rs`).
//! - **For whom:** `Who` has what a search asks of its unit, and whose eyes it has: a search that is told a player shall one day show nothing that he does not know (docs/seen-only.md).

mod aircraft;
mod blocks;
mod cells;
mod field;
mod find;
mod footprint;
mod goals;
mod groundpath;
mod hierarchical;
mod known;
mod layer;
mod lines;
mod pathfinder;
mod places;
mod queue;
mod search;
mod seeker;
mod zones;
pub use cells::*;
pub use field::{Viewer, takeCellsExamined};
pub use footprint::Footprint;
pub use goals::{claimGoal, isFence, leaveGoal, leavesFootprint, lookForOtherWays, newMap};
pub use groundpath::Width;
pub use known::{Changed, Found, Knowledge, Seen};
pub use layer::*;
pub use pathfinder::*;
pub use seeker::*;
pub use zones::*;

use ai::AIUpdateInterfaceMembers;
use enums::*;
use ground::{Bridge, TerrainLogic};
use math::basetype::{Coord2D, Coord3D, REAL_TO_INT_FLOOR, RTS, Region2D};
use math::trig::{Cos, Sin};
use object::*;
use weapons::WeaponMembers;

/// Each corner leads to the next one.
pub fn chain(path: &mut Path) {
    for i in 1..path.m_nodes.len() {
        let next = path.m_nodes[i].m_pos;
        path.m_nodes[i - 1].m_nextOpti = Some(i as u32);
        path.m_nodes[i - 1].setNextOptimized(&next)
    }
    if let Some(last) = path.m_nodes.last_mut() {
        last.m_nextOpti = None
    }
    path.m_isOptimized = true;
    path.m_cpopValid = false
}

/// Whose way it is: his whose turn it is.
fn me(w: &W) -> Who {
    Who::of(w, w.me().idx())
}
fn with<R>(w: &W, who: &Who, does: impl FnOnce(Seeker) -> R) -> R {
    does(Seeker::new(w, who, ignored(w)))
}
/// What is in nobody's way: see `m_ignoreObstacleID`
fn ignored(w: &W) -> ObjectID {
    w.the::<Pathfinder>().m_ignoreObstacleID
}
fn isReady(w: &W) -> bool {
    w.the::<Pathfinder>().m_isMapReady
}
/// On what he drives. His set of locomotors is his own, but what is in it stands in his template.
fn surfacesOf(w: &W, who: Obj) -> u32 {
    let Some(ai) = w[who].m_ai else { return 0 };
    let sets = data::<AIUpdateModuleData>(w, ai).m_locomotorTemplates.iter().filter(|(set, _)| *set == w[ai].m_curLocomotorSet);
    sets.flat_map(|(_, all)| all).fold(0, |surfaces, it| surfaces | rules(w).TheLocomotorStore[*it].m_surfaces)
}
/// Of knownfaults.ts: see the slot.
fn knownGround(w: &W, unit: Obj) -> Option<Coord3D> {
    let at = *w[unit].getPosition();
    if !isReady(w) {
        return Some(at);
    }
    let (pf, surfaces) = (w.the::<Pathfinder>(), surfacesOf(w, unit));
    let isKnown = |cell| pf.m_zoneManager.getEffectiveZone(surfaces, false, pf.m_cells.getZone(cell)) != PathfindZoneManager_UNINITIALIZED_ZONE as u32;
    let Some(own) = pf.getClippedCell(w[unit].m_layer, &at).filter(|own| !isKnown(*own)) else { return Some(at) };
    let first = [REAL_TO_INT_FLOOR(at.x / PATHFIND_CELL_SIZE_F), REAL_TO_INT_FLOOR(at.y / PATHFIND_CELL_SIZE_F)];
    let (mut waiting, mut seen) = (std::collections::VecDeque::from([first]), std::collections::BTreeSet::from([own.0]));
    while let Some([x, y]) = waiting.pop_front() {
        for [i, j] in [[x + 1, y], [x, y + 1], [x - 1, y], [x, y - 1]] {
            let Some(cell) = pf.getCell(PathfindLayerEnum::LAYER_GROUND, i, j).filter(|cell| seen.insert(cell.0)) else { continue };
            let kind = pf.m_cells.getType(cell);
            let isFlat = kind == CELL_CLEAR || kind == CELL_RUBBLE;
            if !isKnown(cell) {
                if isFlat || kind == CELL_OBSTACLE {
                    waiting.push_back([i, j])
                }
            } else if isFlat {
                let (x, y) = ((i as Real + 0.5) * PATHFIND_CELL_SIZE_F, (j as Real + 0.5) * PATHFIND_CELL_SIZE_F);
                return Some(Coord3D { x, y, z: TerrainLogic_getLayerHeight(w, x, y, PathfindLayerEnum::LAYER_GROUND) });
            }
        }
    }
    None
}
/// Where there is no map, as in some tests, everybody drives in a straight line.
fn straight(w: &W, to: &Coord3D) -> Option<Path> {
    let node = |m_pos, m_layer| PathNode { m_pos, m_layer, ..Default::default() };
    let first = node(*w[w.me()].getPosition(), w[w.me()].m_layer);
    let mut path =
        Path { m_nodes: vec![first, node(*to, PathfindLayerEnum::LAYER_GROUND)], m_isOptimized: true, m_cpopCountdown: Path_MAX_CPOP, ..Default::default() };
    path.m_nodes[0].m_nextOpti = Some(1);
    path.m_nodes[0].setNextOptimized(to);
    Some(path)
}

/// Puts the functions that other areas call into their slots. After `moving::fill`, which has stand-ins there.
/// Farther than this only the last part of a way into a building is searched cell by cell.
fn isFar(from: &Coord3D, to: &Coord3D) -> bool {
    const FAR: Real = 50.0 * PATHFIND_CELL_SIZE_F;
    let (dx, dy) = (to.x - from.x, to.y - from.y);
    dx * dx + dy * dy > FAR * FAR
}
/// Into a building that he need not go around (he enters it, captures it, unloads there), or out of it, only the original's search finds a way, and that looks at cell after cell in all directions, up to 30,000 of them. So in a large battle whoever is
/// far away, or for whom that search has given up, has his way up to the wall read off the ground, and searches only from there on.
fn goUpAndIn(w: &mut W, set: Mine<LocomotorSet>, from: &Coord3D, to: &Coord3D, ignore: ObjectID) -> Option<Path> {
    let mut way = w.timed("largePath", |w| object::Large_findPath(w, set, from, to, 0.0)).flatten()?;
    let end = way.m_nodes.last()?.m_pos;
    // No way leads near it. He goes as far as he comes.
    if isFar(&end, to) {
        return Some(way);
    }
    // What has stood there for less than ten seconds has no zones yet, and only the closest way leads into it.
    let rest =
        find::search(w, &me(w).with(&w[set]), ignore, |search| search.findPath(&end, to).or_else(|| search.findClosestPath(&end, &mut to.clone(), false, 0.0)));
    if let Some(rest) = rest {
        let mut next = rest.m_nodes.first().and_then(|node| node.m_nextOpti);
        while let Some(node) = next.and_then(|at| rest.m_nodes.get(at as usize)) {
            way.m_nodes.push(node.clone());
            next = node.m_nextOpti
        }
        chain(&mut way)
    }
    Some(way)
}

pub fn fill() {
    use slots::*;
    Pathfinder_validMovementTerrain
        .fill(|w, layer, locomotor, pos| !isReady(w) || w.the::<Pathfinder>().validMovementTerrain(layer, legalSurfaces(w, locomotor), pos));
    Pathfinder_validMovementPosition.fill(|w, isCrusher, layer, surfaces, pos, ignore| {
        !isReady(w) || Seeker::new(w, &Who { isCrusher, ..me(w).on(surfaces) }, ignore).validMovementAt(layer, pos)
    });
    Pathfinder_isLinePassable.fill(|w, obj, surfaces, layer, from, to, blocked, allowPinched, ignore| {
        !isReady(w) || with(w, &Who::of(w, obj).on(surfaces), |s| Seeker { ignore, ..s }.isLinePassable(None, layer, from, to, blocked, allowPinched))
    });
    Pathfinder_chooseBestLocomotorForPosition.fill(|w, layer, set, pos| {
        let surfaces = if isReady(w) { w.the::<Pathfinder>().surfacesAt(layer, pos) } else { validLocomotorSurfacesForCellType(CELL_CLEAR) };
        w[set].m_locomotors.iter().position(|it| legalSurfaces(w, it) & surfaces != 0).map(|at| at as u32)
    });
    Pathfinder_getCellType.fill(|w, layer, pos| {
        let pf = w.the::<Pathfinder>();
        if !pf.m_isMapReady {
            return Some(PathfindCell_CellType::CELL_CLEAR);
        }
        pf.getCellAt(layer, pos).map(|cell| PathfindCell_CellType(pf.m_cells.getType(cell) as i32))
    });
    Pathfinder_getCellFlags.fill(|w, layer, pos| {
        let pf = w.the::<Pathfinder>();
        PathfindCell_CellFlags(pf.getCellAt(layer, pos).map_or(NO_UNITS, |cell| pf.m_cells.getFlags(cell)) as i32)
    });
    Pathfinder_isPinched.fill(|w, layer, pos| {
        let pf = w.the::<Pathfinder>();
        pf.getCellAt(layer, pos).is_some_and(|cell| pf.m_cells.getPinched(cell))
    });
    Pathfinder_clientSafeQuickDoesPathExist
        .fill(|w, set, from, to| !isReady(w) || w.the::<Pathfinder>().quickDoesPathExist(w, w[set].m_validLocomotorSurfaces as u32, from, to, ignored(w)));
    Pathfinder_doesPathExistOn
        .fill(|w, surfaces, from, to| !isReady(w) || w.the::<Pathfinder>().quickDoesPathExist(w, surfaces, from, to, ObjectID::INVALID_ID));
    Pathfinder_canReach.fill(|w, who, from, to| {
        w[who].m_ai.is_some() && (!isReady(w) || w.the::<Pathfinder>().quickDoesPathExist(w, surfacesOf(w, who), from, to, ignored(w)))
    });
    Pathfinder_knownGround.fill(knownGround);
    Pathfinder_isCutOff.fill(|w, who, place| {
        let Some(from) = knownGround(w, who) else { return true };
        from != *w[who].getPosition() && !w.the::<Pathfinder>().quickDoesPathExistForUI(w, surfacesOf(w, who), &from, place)
    });
    Pathfinder_isQuickPathAvailable.fill(|w, who, to| {
        let (from, surfaces, pf) = (w[who].getPosition(), surfacesOf(w, who), w.the::<Pathfinder>());
        let isThere =
            || if RTS::GENERALS() { pf.quickDoesPathExist(w, surfaces, from, to, ignored(w)) } else { pf.quickDoesPathExistForUI(w, surfaces, from, to) };
        w[who].m_ai.is_some() && (!isReady(w) || isThere())
    });
    Pathfinder_findBrokenBridge.fill(|w, surfaces, from, to| w.the::<Pathfinder>().findBrokenBridge(w, surfaces, from, to));
    Pathfinder_isAttackViewBlockedByObstacle.fill(isAttackViewBlockedByObstacle);
    Pathfinder_isViewBlockedByObstacle.fill(|w, obj, other| {
        // We don't check los to flying objects.  jba.
        !Object::isSignificantlyAboveTerrain(w, other) && isAttackViewBlockedByObstacle(w, obj, w[obj].getPosition(), Some(other), w[other].getPosition())
    });

    // ---- ways
    Pathfinder_ignoredObstacleID.fill(ignored);
    Pathfinder_setIgnoreObstacleID.fill(|w, id| {
        if w.isExact() && ignored(w) != id {
            let me = w.me().idx();
            w.then(rank::PLACE, me, move |w| w.the_mut::<Pathfinder>().m_ignoreObstacleID = id)
        }
    });
    Pathfinder_queueForPath.fill(queue::queueForPath);
    Pathfinder_sortQueue.fill(queue::sortQueue);
    Pathfinder_processPathfindQueue.fill(queue::processPathfindQueue);
    Pathfinder_findPath.fill(|w, set, from, to, ignore| {
        if !isReady(w) {
            return straight(w, to);
        }
        if w.isOptimized()
            && object::Large_isWay(w, to, ignore)
            && let Some(way) = w.timed("largePath", |w| object::Large_findPath(w, set, from, to, 0.0))
        {
            return way;
        }
        if w.isOptimized()
            && isFar(from, to)
            && let Some(way) = goUpAndIn(w, set, from, to, ignore)
        {
            return Some(way);
        }
        // Who cannot get there, or into what has stood there for less than ten seconds and has no zones yet, looks for the closest way: that one leads into it.
        if !w.the::<Pathfinder>().quickDoesPathExist(w, w[set].m_validLocomotorSurfaces as u32, from, to, ignore) {
            return None;
        }
        let path = w.timed("findPath", |w| find::search(w, &me(w).with(&w[set]), ignore, |search| search.findPath(from, to)));
        // It gives up after 30,000 cells: behind a long wall that is soon.
        if path.is_none() && w.isOptimized() { goUpAndIn(w, set, from, to, ignore) } else { path }
    });
    Pathfinder_findClosestPath.fill(|w, set, from, to, blocked, pathCostMultiplier, _, ignore| {
        if !isReady(w) {
            return straight(w, to);
        }
        if w.isOptimized()
            && object::Large_isWay(w, to, ignore)
            && let Some(way) = w.timed("largePath", |w| object::Large_findPath(w, set, from, to, pathCostMultiplier))
        {
            if let Some(end) = way.as_ref().and_then(|way| way.m_nodes.last()) {
                *to = end.m_pos
            }
            return way;
        }
        if w.isOptimized()
            && isFar(from, to)
            && let Some(way) = goUpAndIn(w, set, from, to, ignore)
        {
            *to = way.m_nodes.last()?.m_pos;
            return Some(way);
        }
        w.timed("findClosestPath", |w| find::search(w, &me(w).with(&w[set]), ignore, |search| search.findClosestPath(from, to, blocked, pathCostMultiplier)))
    });
    Pathfinder_patchPath.fill(|w, set, blocked, ignore| {
        let ai = w[w.me()].m_ai.map(|ai| w.mine(ai))?;
        let original = if w[ai].m_hasPath { w.mine(w[ai].m_path?) } else { return None };
        if !isReady(w) {
            return None;
        }
        if w.isOptimized() {
            let (from, end) = (*w[w.me()].getPosition(), w[original].m_nodes.last()?.m_pos);
            if object::Large_isWay(w, &end, ObjectID::INVALID_ID)
                && let Some(way) = w.timed("largePath", |w| object::Large_findPath(w, set, &from, &end, 0.0))
            {
                return way;
            }
        }
        w.timed("patchPath", |w| find::search(w, &me(w).with(&w[set]), ignore, |search| search.patchPath(&w[original], blocked)))
    });
    Pathfinder_findAttackPath.fill(|w, set, from, victim, victimPos, weapon, ignore| {
        if !isReady(w) {
            // Not into him, but as near as the weapon wants it
            let way = *victimPos - *from;
            let (far, range) = (Coord3D { z: 0.0, ..way }.length(), Weapon::getAttackDistance(w, weapon, w.me().idx(), victim) * 0.9);
            let part = if far > range { (far - range) / far } else { 0.0 };
            return straight(w, &Coord3D { x: from.x + way.x * part, y: from.y + way.y * part, z: victimPos.z });
        }
        w.timed("findAttackPath", |w| find::search(w, &me(w).with(&w[set]), ignore, |search| search.findAttackPath(from, victim, victimPos, weapon)))
    });
    Pathfinder_findSafePath.fill(|w, set, _, repulsorPos1, repulsorPos2, repulsorRadius| {
        if !isReady(w) {
            return None;
        }
        w.timed("findSafePath", |w| find::search(w, &me(w).with(&w[set]), ignored(w), |search| search.findSafePath(repulsorPos1, repulsorPos2, repulsorRadius)))
    });
    Pathfinder_getAircraftPath.fill(|w, to| if isReady(w) { Some(aircraft::getAircraftPath(w, to)) } else { straight(w, to) });
    Pathfinder_getMoveAwayFromPath.fill(|w, other, pathToAvoid, _, pathToAvoid2| {
        let set = w[w[w.me()].m_ai?].m_locomotorSet?;
        if !isReady(w) {
            return None;
        }
        let who = me(w).with(&w[set]);
        let room = Room::of(w[other].m_geometryInfo.m_boundingCircleRadius);
        find::search(w, &who, ignored(w), |search| search.getMoveAwayFromPath(room, &w[pathToAvoid], pathToAvoid2.map(|path| &w[path])))
    });
    Pathfinder_findGroundPath.fill(|w, from, to, diameter, crusher| {
        let who = Who::nobody().on(LocomotorSurfaceType::LOCOMOTORSURFACE_GROUND.0 as u32);
        find::search(w, &who, ignored(w), |search| search.findGroundPath(from, to, Width { diameter, crusher }))
    });

    // ---- places
    Pathfinder_adjustDestination.fill(|w, set, dest, groupDest| {
        // missiles can go wherever they want to. jba.
        !isReady(w)
            || Object::isKindOf(w, w.me().idx(), KindOfType::KINDOF_PROJECTILE)
            || with(w, &me(w).with(&w[set]), |s| s.adjustDestination(dest, groupDest))
    });
    Pathfinder_adjustToPossibleDestination.fill(|w, set, dest| !isReady(w) || with(w, &me(w).with(&w[set]), |s| s.adjustToPossibleDestination(dest)));
    Pathfinder_adjustToLandingDestination.fill(|w, dest| !isReady(w) || with(w, &me(w), |s| s.adjustToLandingDestination(dest)));
    Pathfinder_adjustTargetDestination.fill(|w, target, targetPos, weapon, dest| {
        let target = target.map_or(Target::Pos(*targetPos), Target::Object);
        !isReady(w) || with(w, &me(w), |s| s.adjustTargetDestination(target, weapon, dest))
    });
    Pathfinder_snapClosestGoalPosition.fill(|w, pos| {
        if isReady(w) {
            with(w, &me(w), |s| s.snapClosestGoalPosition(pos))
        }
    });
    Pathfinder_snapPosition.fill(|w, pos| {
        if isReady(w) {
            with(w, &me(w), |s| s.snapPosition(pos))
        }
    });

    // ---- who is where
    Pathfinder_goalPosition.fill(goals::goalPosition);
    Pathfinder_updateGoal.fill(goals::updateGoal);
    Pathfinder_removeGoal.fill(goals::removeGoal);
    Pathfinder_updatePos.fill(goals::updatePos);
    Pathfinder_removePos.fill(goals::removePos);
    Pathfinder_updateLayer.fill(goals::updateLayer);
    Object_setLayer.fill(goals::setLayer);
    Pathfinder_moveAllies.fill(goals::moveAllies);
    Pathfinder_wayChanges.fill(goals::wayChanges);
    Pathfinder_moveAlliesAwayFromDestination.fill(goals::moveAlliesAwayFromDestination);

    // ---- the map, and what stands on it
    Pathfinder_newMap.fill(newMap);
    Pathfinder_forceMapRecalculation.fill(|w| w.with(|pf: &mut Pathfinder, w| pf.forceMapRecalculation(w)));
    Pathfinder_addObjectToPathfindMap.fill(goals::addObject);
    Pathfinder_removeObjectFromPathfindMap.fill(goals::removeObject);
    Pathfinder_removeUnitFromPathfindMap.fill(goals::removeUnit);
    Pathfinder_createAWallFromMyFootprint.fill(|w, obj| w.with(|pf: &mut Pathfinder, w| pf.internal_classifyObjectFootprint(w, obj, true, true)));
    Pathfinder_removeWallFromMyFootprint.fill(|w, obj| w.with(|pf: &mut Pathfinder, w| pf.internal_classifyObjectFootprint(w, obj, false, true)));
    Pathfinder_addWallPiece.fill(|w, wallPiece| {
        let id = w.getID(wallPiece);
        let hasRoom = w.isOptimized() || w.the::<Pathfinder>().m_wallPieces.len() + 1 < MAX_WALL_PIECES as usize;
        if hasRoom {
            w.the_mut::<Pathfinder>().m_wallPieces.push(id)
        }
    });
    Pathfinder_removeWallPiece.fill(|w, wallPiece| {
        let id = w.getID(wallPiece);
        let pieces = &mut w.the_mut::<Pathfinder>().m_wallPieces;
        // The last one takes its place.
        if let Some(at) = pieces.iter().position(|piece| *piece == id) {
            pieces.swap_remove(at);
        }
    });
    Pathfinder_getWallHeight.fill(|w| w.the::<Pathfinder>().m_wallHeight);
    Pathfinder_isPointOnWall.fill(|w, pos| w.the::<Pathfinder>().isPointOnWall(pos));
    Pathfinder_addBridge.fill(|w| {
        let isOptimized = !w.isExact();
        w.the_mut::<Pathfinder>().addBridge(isOptimized)
    });
    Pathfinder_changeBridgeState.fill(|w, layer, repaired| w.with(|pf: &mut Pathfinder, w| pf.changeBridgeState(w, layer, repaired)))
}
fn isAttackViewBlockedByObstacle(w: &W, attacker: Obj, attackerPos: &Coord3D, victim: Option<Obj>, victimPos: &Coord3D) -> bool {
    isReady(w) && with(w, &Who::of(w, attacker), |s| s.isAttackViewBlockedByObstacle(attackerPos, victim, victimPos))
}

// ---- what other areas say, or will say

fn legalSurfaces(w: &W, locomotor: &Locomotor) -> u32 {
    locomotor.template(w).m_surfaces
}
/// Of the locomotor that he uses
fn appearance(w: &W, ai: Mine<AIUpdateInterface>) -> Option<LocomotorAppearance> {
    AIUpdateInterface::getCurLocomotor(w, ai).map(|it| it.template(w).m_appearance)
}
/// Hover adjusts, wings adjusts, thrust doesn't adjust.
fn isAircraftThatAdjustsDestination(w: &W, ai: Mine<AIUpdateInterface>) -> bool {
    matches!(appearance(w, ai), Some(LocomotorAppearance::LOCO_HOVER | LocomotorAppearance::LOCO_WINGS))
}
/// Whether he is at an attack, or his machine has no state at all
fn isAttacking(w: &W, ai: Idx<AIUpdateInterface>) -> bool {
    let isAt = || w.owner(ai).is_some_and(|it: Obj| w[it].testStatus(ObjectStatusTypes::OBJECT_STATUS_IS_ATTACKING));
    w[ai].getCurrentStateID() == object::INVALID_STATE_ID || !w[ai].hidesItsAttack() && isAt()
}
/// Packing or unpacking, for example
fn isBusy(w: &W, ai: Idx<AIUpdateInterface>) -> bool {
    w[ai].isInState(AIStateType::AI_BUSY)
}
/// computer gets to cheat: it may go where the map ends for others.
fn isComputers(w: &W, obj: Obj) -> bool {
    Object::getControllingPlayer(w, obj).is_some_and(|player| w[player].m_playerType == PlayerType::PLAYER_COMPUTER)
}
/// Asks the bridge of this layer. None if there is none.
fn withBridge<R>(w: &W, layer: PathfindLayerEnum, does: impl FnOnce(&Bridge) -> R) -> Option<R> {
    w.the::<TerrainLogic>().bridgeOf(layer).map(does)
}
pub const LAYER_Z_CLOSE_ENOUGH_F: Real = 10.0;
const HUGE_DAMAGE_AMOUNT: Real = 999999.0;

/// GeometryInfo::get2DBounds
pub fn get2DBounds(geometry: &GeometryInfo, center: &Coord3D, angle: Real) -> Region2D {
    boundsOf(geometry.m_type == GeometryType::GEOMETRY_BOX, (geometry.m_majorRadius, geometry.m_minorRadius), center, angle)
}
fn boundsOf(isBox: bool, (major, minor): (Real, Real), center: &Coord3D, angle: Real) -> Region2D {
    if !isBox {
        return Region2D { lo: Coord2D { x: center.x - major, y: center.y - major }, hi: Coord2D { x: center.x + major, y: center.y + major } };
    }
    let (c, s) = (Cos(angle), Sin(angle));
    let (exc, eyc, exs, eys) = (major * c, minor * c, major * s, minor * s);
    let corners = [
        Coord2D { x: center.x - exc - eys, y: center.y + eyc - exs },
        Coord2D { x: center.x + exc - eys, y: center.y + eyc + exs },
        Coord2D { x: center.x + exc + eys, y: center.y - eyc + exs },
        Coord2D { x: center.x - exc + eys, y: center.y - eyc - exs },
    ];
    let mut bounds = Region2D { lo: corners[0], hi: corners[0] };
    corners.iter().for_each(|corner| bounds.uniteWith(corner));
    bounds
}
