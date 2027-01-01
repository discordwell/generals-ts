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

//! Translated to Rust and changed: of AIGroup.cpp how many go together: infantry in three columns and five at the goal, vehicles in two and three, a formation each at his place in it. One way is looked for, for all of them. In a large battle it is the crate `large` that says who goes where.

use crate::aigroup::*;
use crate::*;
use enums::*;
use math::basetype::{Coord2D, Coord3D, RTS, sqr};
use math::real::toInt;
use moving::PathMembers;
use object::*;
use std::iter::successors;

const PATH_DIAMETER_IN_CELLS: i32 = 6;
/// Corners of the way that are nearer to each other than this say nothing about where it goes.
const FAR_ENOUGH: Real = PATH_DIAMETER_IN_CELLS as Real * PATHFIND_CELL_SIZE_F;

fn isFar(a: &Coord3D, b: &Coord3D) -> bool {
    sqr(a.x - b.x) + sqr(a.y - b.y) > sqr(FAR_ENOUGH)
}
fn direction(from: &Coord3D, to: &Coord3D) -> Coord2D {
    let mut way = Coord2D { x: to.x - from.x, y: to.y - from.y };
    way.normalize();
    way
}
fn leftOf(way: &Coord2D) -> Coord2D {
    let mut normal = Coord2D { x: -way.y, y: way.x };
    normal.normalize();
    normal
}
fn dot(a: &Coord2D, b: &Coord2D) -> Real {
    a.x * b.x + a.y * b.y
}
/// The corners of a way from this one on
fn corners(path: &Path, from: u32) -> impl Iterator<Item = u32> + '_ {
    successors(Some(from), |at| path.getNextOptimized(*at))
}
/// The first corner that is far enough from the start, and the last one that is from the end
fn startAndEnd(path: &Path) -> Option<(u32, u32)> {
    let (first, last) = (path.getFirstNode()?.m_pos, path.getLastNode()?.m_pos);
    let pos = |node: u32| &path.m_nodes[node as usize].m_pos;
    Some((corners(path, 0).find(|node| isFar(pos(*node), &first))?, corners(path, 0).filter(|node| isFar(pos(*node), &last)).last()?))
}

/// AIGroup::friend_computeGroundPath: one way for all, if they are many or have a long way, and stand together. Who stands nearest to their middle has it looked for.
pub fn computeGroundPath(w: &mut Now, group: &[Obj], pos: &Coord3D) -> Option<Path> {
    let ai = &rules(w).TheAIData;
    let around = getMinMaxAndCenter(w, group);
    let mut distSqr = 4.0 * sqr(ai.m_distanceRequiresGroup);
    let (mut numInfantry, mut numVehicles) = (0, 0);
    let (mut centerVehicle, mut distSqrCenterVeh) = (None, distSqr * 10.0);
    each(w, group, |w, _| Pathfinder_removeGoal(w));
    for &it in group.iter().filter(|&&it| !isHeld(w, it) && w[it].m_ai.is_some()) {
        if Object::isKindOf(w, it, KindOfType::KINDOF_INFANTRY) {
            numInfantry += 1
        } else if Object::isKindOf(w, it, KindOfType::KINDOF_VEHICLE) && !Object::isKindOf(w, it, KindOfType::KINDOF_AIRCRAFT) {
            numVehicles += 1
        } else {
            continue;
        }
        // Note - we are getting the closest of ANY type of unit for later testing intentionally. jba.
        let unitPos = *w[it].getPosition();
        let dist = sqr(unitPos.x - pos.x) + sqr(unitPos.y - pos.y);
        if dist < distSqr {
            distSqr = dist
        }
        // find object closest to the center.
        let dist = sqr(unitPos.x - around.center.x) + sqr(unitPos.y - around.center.y);
        if centerVehicle.is_none() || dist < distSqrCenterVeh {
            (centerVehicle, distSqrCenterVeh) = (Some(unitPos), dist)
        }
    }
    let center = centerVehicle?;
    let spread = sqr(around.max.x - around.min.x) + sqr(around.max.y - around.min.y);
    if spread > sqr(ai.m_distanceRequiresGroup) {
        distSqr = spread
    }
    if distSqr < sqr(ai.m_minDistanceForGroup) {
        return None;
    }
    // See if all units have an unobstructed path to the center. If so, then they are close enough.
    let hasFreeWay = |it: Obj| {
        let (layer, from) = (w[it].m_layer, *w[it].getPosition());
        let Some(ai) = w[it].m_ai.filter(|_| Object::isKindOf(w, it, KindOfType::KINDOF_INFANTRY)) else { return true };
        Pathfinder_isLinePassable(w, it, w[ai].m_surfaces, layer, &from, &center, false, true, Pathfinder_ignoredObstacleID(w))
    };
    if distSqr > sqr(ai.m_distanceRequiresGroup) || numInfantry > 6 || numVehicles > 4 || group.iter().all(|it| hasFreeWay(*it)) {
        Pathfinder_findGroundPath(w, &center, pos, PATH_DIAMETER_IN_CELLS, false)
    } else {
        None
    }
}

/// What infantry and vehicles do differently in columns
pub struct Columns {
    kind: KindOfType,
    /// So many at least
    least: fn(&TAiData) -> i32,
    /// The columns on the way and those at the goal: how many steps to the left of the middle each one is. With fewer than `few` units those at the goal are as on the way.
    narrow: &'static [i32],
    wide: &'static [i32],
    few: i32,
    /// What is added to the number of units before it is divided by that of the columns at the goal
    round: i32,
    /// From one column to the next: on the way, at the goal, and there with few of them
    apart: Real,
    apartAtGoal: Real,
    apartWithFew: Real,
    /// Who has the GroupMovementPriority FRONT goes before those with MIDDLE and BACK, and each of the three fills the columns by itself.
    isByPriority: bool,
}
pub const INFANTRY: Columns = Columns {
    kind: KindOfType::KINDOF_INFANTRY,
    least: |ai| ai.m_minInfantryForGroup,
    narrow: &[1, 0, -1],
    wide: &[2, 1, 0, -1, -2],
    few: 16,
    round: 3,
    apart: PATHFIND_CELL_SIZE_F * 2.1,
    apartAtGoal: PATHFIND_CELL_SIZE_F * 2.2,
    apartWithFew: PATHFIND_CELL_SIZE_F * 2.2,
    isByPriority: true,
};
pub const VEHICLES: Columns = Columns {
    kind: KindOfType::KINDOF_VEHICLE,
    least: |ai| ai.m_minVehiclesForGroup,
    narrow: &[1, -1],
    wide: &[1, 0, -1],
    few: 5,
    round: 1,
    apart: PATHFIND_CELL_SIZE_F * 1.5,
    apartAtGoal: PATHFIND_CELL_SIZE_F * 3.2,
    apartWithFew: PATHFIND_CELL_SIZE_F * 1.5,
    isByPriority: false,
};

/// One of them with his column on the way and at the goal
struct Marcher {
    it: Obj,
    narrow: i32,
    wide: i32,
    priority: LocomotorPriority,
}
/// Into the emptiest of these columns, and of several into the nearest
fn intoColumn(counts: &mut [i32; 5], columns: &[i32], mine: i32) -> i32 {
    let at = |column: i32| (column + 2) as usize;
    let least = columns.iter().map(|it| counts[at(*it)]).min().unwrap_or(0);
    let best = columns.iter().rev().copied().filter(|it| counts[at(*it)] == least).min_by_key(|it| (mine - it).abs()).unwrap_or(mine);
    counts[at(best)] += 1;
    best
}

/// AIGroup::friend_moveInfantryToPos and friend_moveVehicleToPos: false if they are too few, or the way too short. Then each goes for himself.
pub fn moveInColumns(w: &mut Now, group: &[Obj], path: &Path, pos: &Coord3D, cmdSource: CommandSourceType, kind: &Columns) -> bool {
    const CELL: Real = PATHFIND_CELL_SIZE_F;
    let center = getCenter(w, group);
    let Some((startNode, endNode)) = startAndEnd(path) else { return false };
    if !kind.isByPriority && endNode == 0 {
        return false;
    }
    let corner = |node: u32| path.m_nodes[node as usize].m_pos;
    let (startPoint, endPoint) = (corner(0), path.getLastNode().map_or(*pos, |last| last.m_pos));
    let endVector = direction(&corner(endNode), &endPoint);
    let endVectorNormal = leftOf(&endVector);

    let isOne = |w: &Now, it: Obj| {
        let Some(ai) = w[it].m_ai.filter(|_| !isHeld(w, it) && Object::isKindOf(w, it, kind.kind)) else { return false };
        kind.kind != KindOfType::KINDOF_VEHICLE || AIUpdateInterface::isDoingGroundMovement(w, ai)
    };
    let units: Vec<Obj> = group.iter().copied().filter(|it| isOne(w, *it)).collect();
    // So the nexus will have a far-away goal position for the mobsters to aim at.
    let hasNexus = kind.isByPriority && units.iter().any(|it| Object::isKindOf(w, *it, KindOfType::KINDOF_MOB_NEXUS));
    let count = units.len() as i32;
    if hasNexus || count < (kind.least)(&rules(w).TheAIData) || count == 0 {
        return false;
    }
    let isOfComputer = units.iter().rev().find_map(|it| Object::getPlayerIndex(w, *it)).is_none_or(|player| Player_isComputer(w, player));

    // If units are closer to the end vector than the start vector, use the end vector.
    let dist = |a: &Coord3D, b: &Coord3D| sqr(a.x - b.x) + sqr(a.y - b.y);
    let isNearEnd = |it: &Obj| dist(w[*it].getPosition(), &startPoint) > dist(w[*it].getPosition(), &endPoint);
    let startVector = if units.iter().any(isNearEnd) { endVector } else { direction(&startPoint, &corner(startNode)) };
    let startVectorNormal = leftOf(&startVector);
    let fromCenter = |w: &Now, it: Obj| {
        let at = w[it].getPosition();
        Coord2D { x: at.x - center.x, y: at.y - center.y }
    };

    // From left to right across column. jba.
    let leftToRight = farToNear(units.iter().map(|it| (dot(&fromCenter(w, *it), &startVectorNormal), *it)).collect());
    let mut marchers = Vec::new();
    for (i, it) in leftToRight.into_iter().enumerate() {
        let share = |columns: &[i32], round: i32| {
            let inEach = ((count + round) / columns.len() as i32).max(1);
            columns[(i as i32 / inEach).min(columns.len() as i32 - 1) as usize]
        };
        let narrow = share(kind.narrow, 1);
        let wide = if count < kind.few { narrow } else { share(kind.wide, kind.round) };
        let priority = w[it].m_ai.filter(|_| kind.isByPriority).and_then(|ai| movePriority(&mut w.be(it), ai));
        let adjust = match priority {
            Some(LocomotorPriority::LOCO_MOVES_MIDDLE) => toInt(-100.0 * CELL),
            Some(LocomotorPriority::LOCO_MOVES_BACK) => toInt(-200.0 * CELL),
            _ => 0,
        };
        let priority = priority.unwrap_or(LocomotorPriority::LOCO_MOVES_MIDDLE);
        // Sort next pass by the dot product of start vector.
        let d = fromCenter(w, it);
        marchers.push((adjust as Real + d.x * startVector.x + d.y * startVector.y, Marcher { it, narrow, wide, priority }))
    }
    let mut marchers = farToNear(marchers);

    // Even out columns by priority. The C++ no longer asks for it with vehicles, so each round counts every unit again.
    let (mut inNarrow, mut inWide) = ([0; 5], [0; 5]);
    for priority in [LocomotorPriority::LOCO_MOVES_FRONT, LocomotorPriority::LOCO_MOVES_MIDDLE, LocomotorPriority::LOCO_MOVES_BACK] {
        for one in marchers.iter_mut().filter(|one| !kind.isByPriority || one.priority == priority) {
            one.narrow = intoColumn(&mut inNarrow, kind.narrow, one.narrow);
            one.wide = intoColumn(&mut inWide, kind.wide, one.wide);
            if count < kind.few {
                one.wide = one.narrow
            }
        }
    }

    let mut columnFactor = [0; 5];
    let layer = TerrainLogic_getLayerForDestination(w, pos);
    let order = GroupOrder::of(w, group);
    for Marcher { it, narrow, wide, priority } in marchers {
        let factor = columnFactor[(wide + 2) as usize];
        columnFactor[(wide + 2) as usize] += 1;
        let side = if factor & 1 != 0 { 0.5 * CELL } else { -0.5 * CELL };

        let mut way: Vec<Coord3D> = Vec::new();
        let (mut node, mut previousNode) = (startNode, 0);
        let mut prevPos = *w[it].getPosition();
        while let Some(nextNode) = corners(path, node).skip(1).find(|next| isFar(&corner(*next), &corner(node))) {
            let mut dest = corner(node);
            let (from, to) = (corner(previousNode), corner(nextNode));
            let cornerVector = Coord2D { x: to.x - from.x, y: to.y - from.y };
            let cornerVectorNormal = leftOf(&cornerVector);
            dest.x += kind.apart * narrow as Real * cornerVectorNormal.x;
            dest.y += kind.apart * narrow as Real * cornerVectorNormal.y;
            dest.x += side * cornerVectorNormal.x;
            dest.y += side * cornerVectorNormal.y;
            let curVector = Coord2D { x: dest.x - prevPos.x, y: dest.y - prevPos.y };
            clampToMap(w, &mut dest, isOfComputer);
            // Make sure that this dest is going in the same direction as the vector.
            if dot(&cornerVector, &curVector) > 0.0 {
                way.push(dest);
                prevPos = dest
            }
            let Some(next) = path.getNextOptimized(node) else { break };
            node = next;
            for it in corners(path, previousNode).skip(1).take_while(|it| *it != node) {
                if isFar(&corner(it), &corner(node)) {
                    previousNode = it
                }
            }
        }

        let mut dest = *pos;
        let offset = if count < kind.few { kind.apartWithFew } else { kind.apartAtGoal };
        dest.x += offset * wide as Real * endVectorNormal.x;
        dest.y += offset * wide as Real * endVectorNormal.y;
        if factor & 1 != 0 {
            dest.x += CELL * endVectorNormal.x;
            dest.y += CELL * endVectorNormal.y
        }
        if kind.isByPriority {
            let delta = (priority.0 - LocomotorPriority::LOCO_MOVES_FRONT.0) as Real;
            dest.x += delta * CELL * endVector.x;
            dest.y += delta * CELL * endVector.y
        }
        dest.x -= factor as Real * offset * endVector.x;
        dest.y -= factor as Real * offset * endVector.y;
        dest.z = TerrainLogic_getLayerHeight(w, dest.x, dest.y, layer);

        // Make sure that this dest is going in the same direction as the vector.
        while way.last().is_some_and(|last| dot(&endVector, &Coord2D { x: dest.x - last.x, y: dest.y - last.y }) <= 0.0) {
            way.pop();
        }
        clampToMap(w, &mut dest, isOfComputer);
        // Whoever still has his place in a formation keeps to the pace of the slowest in a column too.
        order.give(w, it, |w, it| followTo(w, it, way, dest, cmdSource))
    }
    true
}
fn movePriority(w: &mut W, ai: Idx<AIUpdateInterface>) -> Option<LocomotorPriority> {
    let ai = w.mine(ai);
    AIUpdateInterface::getCurLocomotor(w, ai).map(|loco| loco.template(w).m_movePriority)
}
/// Along `way` and then to `dest`, or as near to it as he finds a place
fn followTo(w: &mut Now, it: Obj, way: Vec<Coord3D>, mut dest: Coord3D, cmdSource: CommandSourceType) {
    let Some(ai) = w[it].m_ai else { return };
    let mut w = w.be(it);
    let ai = w.mine(ai);
    let (set, mut way) = (AIUpdateInterface::getLocomotorSet(&w, ai), way);
    Pathfinder_adjustDestination(&mut w, set, &mut dest, None);
    Pathfinder_updateGoal(&mut w, &dest, PathfindLayerEnum::LAYER_GROUND);
    way.push(dest);
    AIUpdateInterface::aiFollowPath(&mut w, ai, way, None, cmdSource)
}
/// Clamps to the player's current visible map area. A computer gets to operate inside the pathable shrouded area.
fn clampToMap(w: &W, dest: &mut Coord3D, isOfComputer: bool) {
    if !RTS::GENERALS() {
        let extent = if isOfComputer { TerrainLogic_getMaximumPathfindExtent(w) } else { TerrainLogic_getExtent(w) };
        into(dest, extent, PATHFIND_CELL_SIZE_F);
    }
}

/// AIGroup::friend_moveFormationToPos
pub fn moveFormation(w: &mut Now, group: &[Obj], pos: &Coord3D, addWaypoint: bool, cmdSource: CommandSourceType) {
    let mut endPoint = *pos;
    let mut way: Option<Vec<Coord3D>> = None;
    if let Some(path) = if w.isExact() { computeGroundPath(w, group, pos) } else { None } {
        endPoint = path.getLastNode().map_or(endPoint, |last| last.m_pos);
        // In the way of who begins behind the last corner nothing is left.
        way = startAndEnd(&path).filter(|(start, end)| corners(&path, *end).all(|it| it != *start)).map(|(start, end)| {
            let mut way: Vec<Coord3D> = corners(&path, start).take_while(|it| *it != end).map(|it| path.m_nodes[it as usize].m_pos).collect();
            way.push(path.m_nodes[end as usize].m_pos);
            way
        })
    }
    let order = GroupOrder::of(w, group);
    for &it in group {
        if isHeld(w, it) {
            continue;
        }
        let offset = w[it].m_more.map_or(Coord2D::default(), |more| w[more].m_formationOffset);
        let at = |pos: &Coord3D| Coord3D { x: pos.x + offset.x, y: pos.y + offset.y, z: pos.z };
        let dest = at(&endPoint);
        order.give(w, it, |w, it| match &way {
            Some(way) => followTo(w, it, way.iter().map(at).collect(), dest, cmdSource),
            None if addWaypoint => each(w, &[it], |w, ai| {
                let mut dest = dest;
                if AIUpdateInterface::isDoingGroundMovement(w, ai) {
                    let set = AIUpdateInterface::getLocomotorSet(w, ai);
                    Pathfinder_adjustDestination(w, set, &mut dest, None);
                }
                AIUpdateInterface::aiFollowPathAppend(w, ai, &dest, cmdSource)
            }),
            None => each(w, &[it], |w, ai| AIUpdateInterface::aiMoveToPosition(w, ai, &dest, cmdSource)),
        })
    }
}

/// What of the AI is there once. A saved game does not have it, and neither has the original's.
#[derive(Default)]
pub struct TheAI {
    m_lastFormationID: i32,
}
impl world::One for TheAI {
    const NUMBER: usize = ones::THE_AI;
}
impl xfer::State for TheAI {
    fn put(&self, to: &mut Vec<u8>) {
        self.m_lastFormationID.put(to)
    }
    fn take(&mut self, from: &mut &[u8]) -> xfer::Result<()> {
        self.m_lastFormationID.take(from)
    }
}

/// Create a formation: each one's place in it is the one where he stands. A second time it is none any more.
pub fn groupCreateFormation(w: &mut Now, group: &[Obj], _: CommandSourceType) {
    let around = getMinMaxAndCenter(w, group);
    let ai = w.the_mut::<TheAI>();
    ai.m_lastFormationID += 1;
    let mut id = FormationID(ai.m_lastFormationID);
    if around.isFormation || group.len() == 1 && w[group[0]].m_formationID != FormationID::NO_FORMATION_ID {
        id = FormationID::NO_FORMATION_ID
    }
    for &it in group {
        let Some(more) = w[it].m_more.filter(|_| w[it].m_ai.is_some()) else { continue };
        let pos = *w[it].getPosition();
        w[it].m_formationID = id;
        w[more].m_formationOffset = Coord2D { x: pos.x - around.center.x, y: pos.y - around.center.y }
    }
}

/// Helicopters do tighten when in groups but do not reserve ground when they pathfind: each gets a place of his own, in rings.
fn getHelicopterOffset(posOut: &mut Coord3D, idx: i32) {
    const CIRCLE: Real = 2.0 * math::basetype::PI;
    const HELI_DIAMETER: Real = 70.0;
    if idx == 0 {
        return;
    }
    let angleBetween = |radius: Real| HELI_DIAMETER / (radius * CIRCLE) * CIRCLE;
    let (mut radius, mut angle) = (HELI_DIAMETER, 0.0);
    let mut angleBetweenEachChopper = angleBetween(radius);
    for _ in 1..idx {
        angle += angleBetweenEachChopper;
        if angle > CIRCLE {
            radius += HELI_DIAMETER;
            angleBetweenEachChopper = angleBetween(radius);
            angle -= CIRCLE
        }
    }
    posOut.x += math::wwmath::WWMath::Sin(angle) * radius;
    posOut.y += math::wwmath::WWMath::Cos(angle) * radius
}
/// Move to given position, tightening the formation
pub fn groupTightenToPosition(w: &mut Now, group: &[Obj], pos: &Coord3D, cmdSource: CommandSourceType) {
    // Works better if you let the near units get the first paths... jba.
    let sorted = nearToFar(w, movers(w, group), pos);
    let mut heliIdx = 0;
    for &it in &sorted {
        let (mut place, mut source) = (*pos, cmdSource);
        if !RTS::GENERALS() && Object::isKindOf(w, it, KindOfType::KINDOF_PRODUCED_AT_HELIPAD) {
            getHelicopterOffset(&mut place, heliIdx);
            (heliIdx, source) = (heliIdx + 1, CommandSourceType::CMD_FROM_AI)
        }
        each(w, &[it], |w, ai| AIUpdateInterface::aiTightenToPosition(w, ai, &place, source))
    }
    each(w, &sorted, |w, _| {
        let pos = *w[w.me()].getPosition();
        Pathfinder_updatePos(w, &pos)
    })
}
