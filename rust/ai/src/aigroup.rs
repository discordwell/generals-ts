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

//! Translated to Rust and changed: AIGroup.cpp: an order to all that a player has selected, or that belong together. Here a group is the list of its members for one order. Each of these is a deed.

use crate::*;
use enums::*;
use math::basetype::{Coord2D, Coord3D};
use math::real::toInt;
use object::*;

fn isHeld(w: &W, it: Obj) -> bool {
    w[it].isDisabledByType(DisabledType::DISABLED_HELD)
}
/// What each of them does, as the one whose turn it is. Who has no AI is left out.
fn each(w: &mut Now, group: &[Obj], order: impl Fn(&mut W, Ai)) {
    for &it in group {
        if let Some(ai) = w[it].m_ai {
            let mut w = w.be(it);
            let ai = w.mine(ai);
            order(&mut w, ai)
        }
    }
}
/// SimpleObjectIterator: the nearest first. Of two that are as far the one that stands first in the group.
fn nearToFar(w: &W, group: impl Iterator<Item = Obj>, pos: &Coord3D) -> Vec<Obj> {
    let mut all: Vec<(Real, Obj)> = group
        .map(|it| {
            let at = w[it].getPosition();
            let (dx, dy) = (at.x - pos.x, at.y - pos.y);
            (dx * dx + dy * dy, it)
        })
        .collect();
    all.sort_by(|a, b| a.0.total_cmp(&b.0));
    all.into_iter().map(|(_, it)| it).collect()
}
/// Those who can be sent somewhere.
fn movers<'a>(w: &'a W, group: &'a [Obj]) -> impl Iterator<Item = Obj> + 'a {
    group.iter().copied().filter(|&it| !isHeld(w, it) && !Object::isKindOf(w, it, KindOfType::KINDOF_IMMOBILE) && w[it].m_ai.is_some())
}
fn getCenter(w: &W, group: &[Obj]) -> Coord3D {
    let (mut center, mut count) = (Coord3D::default(), 0);
    // don't bother counting riders in the center calculation.
    for &it in group.iter().filter(|&&it| !isHeld(w, it) && w[it].m_ai.is_some()) {
        center += *w[it].getPosition();
        count += 1
    }
    let count = count as Real;
    Coord3D { x: center.x / count, y: center.y / count, z: center.z / count }
}

/// Clamps to the map, `margin` away from its edge.
fn clampWaypointPosition(w: &W, position: &mut Coord3D, margin: i32) {
    let mut mapExtent = TerrainLogic_getExtent(w);
    let margin = margin as Real;
    mapExtent.hi.x -= margin;
    mapExtent.hi.y -= margin;
    mapExtent.lo.x += margin;
    mapExtent.lo.y += margin;
    if !mapExtent.isInRegionNoZ(position) {
        let within = |x: Real, lo: Real, hi: Real| {
            if x > hi {
                hi
            } else if x < lo {
                lo
            } else {
                x
            }
        };
        position.x = within(position.x, mapExtent.lo.x, mapExtent.hi.x);
        position.y = within(position.y, mapExtent.lo.y, mapExtent.hi.y);
        position.z = TerrainLogic_getLayerHeight(w, position.x, position.y, PathfindLayerEnum::LAYER_GROUND)
    }
}

/// Given a destination location, compute the destination position for this object such that it keeps its relative position with the group.
fn computeIndividualDestination(w: &mut W, ai: Ai, groupDest: &Coord3D, center: &Coord3D) -> Coord3D {
    let me = w.me();
    // compute vector from "group center" to self
    let (pos, farthest) = (*w[me].getPosition(), 6.0 * w[me].m_geometryInfo.m_boundingCircleRadius);
    let mut v = Coord2D { x: pos.x - center.x, y: pos.y - center.y };
    let mut length = v.length();
    if length > farthest {
        length = farthest
    }
    v.normalize();
    // move to same offset at destination
    let layer = TerrainLogic_getLayerForDestination(w, groupDest);
    let (x, y) = (groupDest.x + v.x * length, groupDest.y + v.y * length);
    let mut dest = Coord3D { x, y, z: TerrainLogic_getLayerHeight(w, x, y, layer) };
    if AIUpdateInterface::isDoingGroundMovement(w, ai) {
        let set = AIUpdateInterface::getLocomotorSet(w, ai);
        Pathfinder_adjustDestination(w, set, &mut dest, Some(groupDest));
        Pathfinder_updateGoal(w, &dest, PathfindLayerEnum::LAYER_GROUND)
    }
    dest
}

/// In a large battle each unit on the ground gets a place of its own in a block around the goal: these, in the order in which they set off, and all others.
fn placeLargeGroup(w: &mut Now, group: &[Obj], pos: &Coord3D) -> (Vec<(Obj, Coord3D)>, Vec<Obj>) {
    if w.isExact() {
        return (Vec::new(), group.to_vec());
    }
    let isOnGround = |w: &mut Now, it: Obj| {
        let Some(ai) = w[it].m_ai else { return false };
        let canGo = !isHeld(w, it) && !Object::isKindOf(w, it, KindOfType::KINDOF_IMMOBILE);
        canGo && AIUpdateInterface::isDoingGroundMovement(&w.be(it), ai)
    };
    let (units, mut others): (Vec<Obj>, Vec<Obj>) = group.iter().partition(|it| isOnGround(w, **it));
    let mut goal = *pos;
    clampWaypointPosition(w, &mut goal, toInt(PATHFIND_CELL_SIZE_F * 4.0));
    let placed = if units.is_empty() { Vec::new() } else { Large_groupPlaces(w, &units, &goal) };
    if placed.is_empty() {
        others = group.to_vec()
    }
    (placed, others)
}

/// Move to given position(s)
pub fn groupMoveToPosition(w: &mut Now, group: &[Obj], pos: &Coord3D, addWaypoint: bool, cmdSource: CommandSourceType) {
    const STD_WAYPOINT_CLAMP_MARGIN: Real = PATHFIND_CELL_SIZE_F * 4.0;
    const STD_AIRCRAFT_EXTRA_MARGIN: Real = PATHFIND_CELL_SIZE_F * 10.0;
    let mut extraMargin = 0.0;
    for &it in group {
        let margin = if Object::isKindOf(w, it, KindOfType::KINDOF_PRODUCED_AT_HELIPAD) {
            w[it].m_geometryInfo.m_majorRadius // helicopter
        } else if Object::isKindOf(w, it, KindOfType::KINDOF_AIRCRAFT) {
            STD_AIRCRAFT_EXTRA_MARGIN
        } else {
            0.0
        };
        if margin > extraMargin {
            extraMargin = margin
        }
    }
    let mut goalPos = *pos;
    clampWaypointPosition(w, &mut goalPos, toInt(STD_WAYPOINT_CLAMP_MARGIN + extraMargin));
    let (placed, others) = placeLargeGroup(w, group, pos);
    for (it, pos) in placed {
        each(w, &[it], |w, ai| {
            let me = w.me();
            w[me].m_formationID = FormationID::NO_FORMATION_ID;
            if addWaypoint {
                AIUpdateInterface::aiFollowPathAppend(w, ai, &pos, cmdSource)
            } else {
                AIUpdateInterface::aiMoveToPosition(w, ai, &pos, cmdSource)
            }
        })
    }
    let group = &others[..];

    let sorted = nearToFar(w, movers(w, group), &goalPos);
    // Works better if you let the near units get the first paths... jba. Reduces collision problems later.
    let Some(&first) = sorted.first() else { return };
    let center = *w[first].getPosition();
    each(w, &sorted, |w, _| Pathfinder_removeGoal(w));
    each(w, &sorted, |w, ai| {
        let me = w.me();
        w[me].m_formationID = FormationID::NO_FORMATION_ID;
        let dest = computeIndividualDestination(w, ai, &goalPos, &center);
        if addWaypoint { AIUpdateInterface::aiFollowPathAppend(w, ai, &dest, cmdSource) } else { AIUpdateInterface::aiMoveToPosition(w, ai, &dest, cmdSource) }
    })
}

pub fn groupScatter(w: &mut Now, group: &[Obj], cmdSource: CommandSourceType) {
    let mut center = getCenter(w, group);
    let sorted = nearToFar(w, movers(w, group), &center);
    each(w, &sorted, |w, _| Pathfinder_removeGoal(w));
    for &it in sorted.iter().rev() {
        center.x -= 0.01;
        each(w, &[it], |w, ai| {
            let me = w.me();
            let (mut dest, radius) = (*w[me].getPosition(), w[me].m_geometryInfo.m_boundingCircleRadius);
            let mut delta = Coord2D { x: dest.x - center.x, y: dest.y - center.y };
            delta.normalize();
            dest.x += delta.x * 4.0 * radius;
            dest.y += delta.y * 4.0 * radius;
            AIUpdateInterface::aiMoveToPosition(w, ai, &dest, cmdSource)
        })
    }
}

/// Everybody inside of `it`, for a building that is garrisoned.
fn inside(w: &W, it: Obj) -> Vec<Obj> {
    w[it].m_contain.map_or(Vec::new(), |contain| w[contain].m_containList.clone())
}

pub fn groupIdle(w: &mut Now, group: &[Obj], cmdSource: CommandSourceType) {
    for &it in group {
        if w[it].m_ai.is_some() {
            each(w, &[it], |w, ai| AIUpdateInterface::aiIdle(w, ai, cmdSource))
        } else {
            // Handle garrisoned buildings.
            let riders = inside(w, it);
            each(w, &riders, |w, ai| AIUpdateInterface::aiIdle(w, ai, cmdSource))
        }
    }
}
pub fn isIdle(w: &W, group: &[Obj]) -> bool {
    group.iter().all(|&it| w[it].m_ai.is_none_or(|ai| AIInterface::isIdle(w, ai) || w[it].isEffectivelyDead()))
}

pub fn groupAttackObject(w: &mut Now, group: &[Obj], forced: bool, victim: Obj, maxShotsToFire: i32, cmdSource: CommandSourceType) {
    let order = |w: &mut W, ai: Ai| {
        if forced {
            AIUpdateInterface::aiForceAttackObject(w, ai, victim, maxShotsToFire, cmdSource)
        } else {
            AIUpdateInterface::aiAttackObject(w, ai, victim, maxShotsToFire, cmdSource)
        }
    };
    if w.isOptimized() {
        let onGround: Vec<Obj> = movers(w, group).collect();
        Large_placeAttackers(w, &onGround, victim)
    }
    let pos = *w[victim].getPosition();
    for it in nearToFar(w, group.iter().copied().filter(|&it| !isHeld(w, it)), &pos) {
        // Determine if this object is a garrisoned container capable of firing! If so, order everyone inside to attack as well!
        if w[it].m_contain.is_some_and(|contain| w[contain].m_passengerAllowedToFire) {
            let riders = inside(w, it);
            each(w, &riders, order)
        }
        if it != victim {
            each(w, &[it], order)
        }
    }
}
/// Without a position each attacks his own location.
pub fn groupAttackPosition(w: &mut Now, group: &[Obj], pos: Option<Coord3D>, maxShotsToFire: i32, cmdSource: CommandSourceType) {
    for &it in group {
        let attackPos = pos.unwrap_or(*w[it].getPosition());
        let order = |w: &mut W, ai: Ai| AIUpdateInterface::aiAttackPosition(w, ai, &attackPos, maxShotsToFire, cmdSource);
        if w[it].m_contain.is_some_and(|contain| w[contain].m_passengerAllowedToFire) {
            let riders = inside(w, it);
            each(w, &riders, order)
        }
        each(w, &[it], order)
    }
}
pub fn groupAttackMoveToPosition(w: &mut Now, group: &[Obj], pos: &Coord3D, maxShotsToFire: i32, cmdSource: CommandSourceType) {
    let (placed, others) = placeLargeGroup(w, group, pos);
    for (it, pos) in placed.into_iter().chain(others.into_iter().map(|it| (it, *pos))) {
        each(w, &[it], |w, ai| {
            // isAbleToAttack
            if w[w.me()].getCurrentWeapon().is_some() {
                AIUpdateInterface::aiAttackMoveToPosition(w, ai, &pos, maxShotsToFire, cmdSource)
            } else {
                AIUpdateInterface::aiMoveToPosition(w, ai, &pos, cmdSource)
            }
        })
    }
}
