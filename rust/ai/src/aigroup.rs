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
use math::basetype::{Coord2D, Coord3D, RTS, Region3D, sqr};
use math::real::toInt;
use object::*;
use std::cmp::Ordering;
use weapons::{ObjectWeapons, isPossible};

pub(crate) fn isHeld(w: &W, it: Obj) -> bool {
    w[it].isDisabledByType(DisabledType::DISABLED_HELD)
}
/// What each of them does, as the one whose turn it is. Who has no AI is left out.
pub(crate) fn each(w: &mut Now, group: &[Obj], order: impl Fn(&mut W, Ai)) {
    for &it in group {
        if let Some(ai) = w[it].m_ai {
            let mut w = w.be(it);
            let ai = w.mine(ai);
            order(&mut w, ai)
        }
    }
}
/// SimpleObjectIterator: sorted by a number. Of two with the same one the one who was put in last comes first.
fn sorted<T>(mut all: Vec<(Real, T)>, before: impl Fn(&Real, &Real) -> Option<Ordering>) -> Vec<T> {
    all.reverse();
    all.sort_by(|a, b| before(&a.0, &b.0).unwrap_or(Ordering::Equal));
    all.into_iter().map(|(_, it)| it).collect()
}
pub(crate) fn farToNear<T>(all: Vec<(Real, T)>) -> Vec<T> {
    sorted(all, |a, b| b.partial_cmp(a))
}
fn distances(w: &W, group: impl Iterator<Item = Obj>, pos: &Coord3D) -> Vec<(Real, Obj)> {
    group
        .map(|it| {
            let at = w[it].getPosition();
            (sqr(at.x - pos.x) + sqr(at.y - pos.y), it)
        })
        .collect()
}
pub(crate) fn nearToFar(w: &W, group: impl Iterator<Item = Obj>, pos: &Coord3D) -> Vec<Obj> {
    sorted(distances(w, group, pos), |a, b| a.partial_cmp(b))
}
/// Those who can be sent somewhere.
pub(crate) fn movers<'a>(w: &'a W, group: &'a [Obj]) -> impl Iterator<Item = Obj> + 'a {
    group.iter().copied().filter(|&it| !isHeld(w, it) && !Object::isKindOf(w, it, KindOfType::KINDOF_IMMOBILE) && w[it].m_ai.is_some())
}
pub(crate) fn getCenter(w: &W, group: &[Obj]) -> Coord3D {
    let (mut center, mut count) = (Coord3D::default(), 0);
    // don't bother counting riders in the center calculation.
    for &it in group.iter().filter(|&&it| !isHeld(w, it) && w[it].m_ai.is_some()) {
        center += *w[it].getPosition();
        count += 1
    }
    let count = count as Real;
    Coord3D { x: center.x / count, y: center.y / count, z: center.z / count }
}

/// Between whom a group stands, and whether the first one has a place in a formation: then all keep theirs. A closed fault: whoever is chosen together with a formation has no place in it, so it is none.
pub(crate) struct Around {
    pub min: Coord2D,
    pub max: Coord2D,
    pub center: Coord3D,
    pub isFormation: bool,
}
/// AIGroup::getMinMaxAndCenter
pub(crate) fn getMinMaxAndCenter(w: &W, group: &[Obj]) -> Around {
    let (mut min, mut max) = (Coord2D { x: 1e10, y: 1e10 }, Coord2D { x: -1e10, y: -1e10 });
    let mut counted = group.iter().copied().filter(|&it| !isHeld(w, it) && w[it].m_ai.is_some()).peekable();
    let id = counted.peek().map_or(FormationID::NO_FORMATION_ID, |it| w[*it].m_formationID);
    let (mut count, mut isOne) = (0, true);
    for it in counted {
        isOne &= w[it].m_formationID == id;
        let pos = w[it].getPosition();
        min = Coord2D { x: if min.x > pos.x { pos.x } else { min.x }, y: if min.y > pos.y { pos.y } else { min.y } };
        max = Coord2D { x: if max.x < pos.x { pos.x } else { max.x }, y: if max.y < pos.y { pos.y } else { max.y } };
        count += 1
    }
    Around { min, max, center: getCenter(w, group), isFormation: count > 1 && id != FormationID::NO_FORMATION_ID && (isOne || !w.isOptimized()) }
}
pub(crate) trait InGroup: Sized {
    fn of(w: &mut Now, group: &[Obj]) -> Self;
    fn give(&self, w: &mut Now, it: Obj, order: impl FnOnce(&mut Now, Obj));
}
impl InGroup for GroupOrder {
    /// AIGroup::recompute: whoever is slow since he is damaged does not hold up the others.
    fn of(w: &mut Now, group: &[Obj]) -> GroupOrder {
        let penalty = rules(w).TheGlobalData.m_movementPenaltyDamageState;
        let mut m_speed = 9999999999.9;
        for it in movers(w, group).collect::<Vec<_>>() {
            let isWhole = Object::getActiveBody(w, it).is_none_or(|body| w[body].m_curDamageState.0 < penalty.0);
            let Some(ai) = w[it].m_ai.filter(|_| isWhole) else { continue };
            let w = w.be(it);
            let speed = AIUpdateInterface::getCurLocomotorSpeed(&w, w.mine(ai));
            if m_speed > speed {
                m_speed = speed
            }
        }
        GroupOrder { m_speed, m_center: getCenter(w, group), m_dirty: false }
    }
    /// An order to one of them. His states ask for the group while they begin.
    fn give(&self, w: &mut Now, it: Obj, order: impl FnOnce(&mut Now, Obj)) {
        let Some(ai) = w[it].m_ai else { return };
        let before = w[ai].m_group.replace(*self);
        order(w, it);
        w[ai].m_group = before
    }
}
/// Only who has his place in a formation asks for it.
pub fn give(w: &mut Now, group: &[Obj], order: &dyn Fn(&mut Now)) {
    let asks = |it: &Obj| w[*it].m_formationID != FormationID::NO_FORMATION_ID;
    let asking: Vec<Idx<AIUpdateInterface>> = group.iter().copied().filter(asks).filter_map(|it| w[it].m_ai).collect();
    let all = if asking.is_empty() { None } else { Some(GroupOrder::of(w, group)) };
    asking.iter().for_each(|ai| w[*ai].m_group = all);
    order(w);
    asking.iter().for_each(|ai| w[*ai].m_group = None)
}

/// Into this part of the map, `margin` away from its edge: true if it was outside.
pub(crate) fn into(position: &mut Coord3D, mut extent: Region3D, margin: Real) -> bool {
    extent.hi.x -= margin;
    extent.hi.y -= margin;
    extent.lo.x += margin;
    extent.lo.y += margin;
    let isOutside = !extent.isInRegionNoZ(position);
    if isOutside {
        let within = |x: Real, lo: Real, hi: Real| {
            if x > hi {
                hi
            } else if x < lo {
                lo
            } else {
                x
            }
        };
        position.x = within(position.x, extent.lo.x, extent.hi.x);
        position.y = within(position.y, extent.lo.y, extent.hi.y)
    }
    isOutside
}
fn clampWaypointPosition(w: &W, position: &mut Coord3D, margin: i32) {
    if into(position, TerrainLogic_getExtent(w), margin as Real) {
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

/// When ordering a combat stealth unit to move or to stop, there is a single special case we want to handle: it is not stealthed and does not look for enemies while it is.
/// Then, when the player specifically orders the unit, we want to not autoacquire until it is able to stealth again. Of course, if it's detected, then don't bother trying.
fn delayMoodCheck(w: &mut W, ai: Ai, cmdSource: CommandSourceType) {
    use ObjectStatusTypes as Status;
    let me = w.me();
    let is = |status: Status| w[me].testStatus(status);
    if cmdSource != CommandSourceType::CMD_FROM_PLAYER
        || !is(Status::OBJECT_STATUS_CAN_STEALTH)
        || is(Status::OBJECT_STATUS_STEALTHED)
        || is(Status::OBJECT_STATUS_DETECTED)
    {
        return;
    }
    let autoAcquires = data::<AIUpdateModuleData>(w, ai.idx()).m_autoAcquireEnemiesWhenIdle;
    let Some(stealth) = w[me].m_stealth.map(|stealth| data::<StealthUpdateModuleData>(w, stealth)) else { return };
    if autoAcquires != 0 && !stealth.m_grantedBySpecialPower && autoAcquires & AutoAcquireStates::AAS_Idle_Stealthed.0 as u32 == 0 {
        // Delay the mood check time (for autoacquire) until after the unit can stealth again. Skew it a little due to having a large group selected.
        let skew = frames(w, LOGICFRAMES_PER_SECOND) as i32;
        let wait = stealth.m_stealthDelay.wrapping_add(w.int(0, skew) as u32);
        w[ai].m_nextMoodCheckTime = w.getFrame().wrapping_add(wait);
        w[ai].m_randomlyOffsetMoodCheck = false
    }
}

/// Move to given position(s)
pub fn groupMoveToPosition(w: &mut Now, group: &[Obj], pos: &Coord3D, addWaypoint: bool, cmdSource: CommandSourceType) {
    const STD_WAYPOINT_CLAMP_MARGIN: Real = PATHFIND_CELL_SIZE_F * 4.0;
    const STD_AIRCRAFT_EXTRA_MARGIN: Real = PATHFIND_CELL_SIZE_F * 10.0;
    let Around { mut min, mut max, mut isFormation, .. } = getMinMaxAndCenter(w, group);
    // A closed fault, here and for helicopters below: a formation that is sent along waypoints, or has a helicopter in it, moves as a heap and is none any more.
    isFormation &= !addWaypoint || w.isOptimized();
    let order = |w: &mut W, ai: Ai, dest: &Coord3D| {
        delayMoodCheck(w, ai, cmdSource);
        if addWaypoint { AIUpdateInterface::aiFollowPathAppend(w, ai, dest, cmdSource) } else { AIUpdateInterface::aiMoveToPosition(w, ai, dest, cmdSource) }
    };
    let (placed, others) = if isFormation { (Vec::new(), group.to_vec()) } else { placeLargeGroup(w, group, pos) };
    for (it, place) in &placed {
        w[*it].m_formationID = FormationID::NO_FORMATION_ID;
        each(w, &[*it], |w, ai| order(w, ai, place))
    }
    Pathfinder_sortQueue(w, placed.into_iter().map(|(it, _)| it).collect());

    // In a large battle nobody goes in columns, and nobody tightens.
    let (mut didInfantry, mut didVehicles) = (false, false);
    if w.isExact()
        && !addWaypoint
        && !isFormation
        && let Some(path) = columns::computeGroundPath(w, group, pos)
    {
        didInfantry = columns::moveInColumns(w, group, &path, pos, cmdSource, &columns::INFANTRY);
        didVehicles = columns::moveInColumns(w, group, &path, pos, cmdSource, &columns::VEHICLES)
    }
    let gather = rules(w).TheGlobalData.m_groupMoveClickToGatherFactor;
    let mut tightenGroup = false;
    if w.isExact() && !isFormation && cmdSource == CommandSourceType::CMD_FROM_PLAYER && gather > 0.0 {
        // ScaleRect2D
        let (deltaWidth, deltaHeight) = ((max.x - min.x) * (gather - 1.0) * 0.5, (max.y - min.y) * (gather - 1.0) * 0.5);
        (min.x, min.y) = (min.x - deltaWidth, min.y - deltaHeight);
        (max.x, max.y) = (max.x + deltaWidth, max.y + deltaHeight);
        tightenGroup = pos.x >= min.x && pos.x <= max.x && pos.y >= min.y && pos.y <= max.y
    }

    let mut extraMargin = 0.0;
    for &it in group {
        // Don't tighten aircraft. It is a bad idea. jba. And they keep spread formation after move.
        let isAirborne = w[it].m_ai.is_some_and(|ai| !AIUpdateInterface::isDoingGroundMovement(w, ai));
        let margin = if RTS::GENERALS() {
            tightenGroup &= !isAirborne;
            isFormation &= !isAirborne;
            0.0
        } else if Object::isKindOf(w, it, KindOfType::KINDOF_PRODUCED_AT_HELIPAD) {
            isFormation &= w.isOptimized();
            w[it].m_geometryInfo.m_majorRadius // helicopter
        } else if Object::isKindOf(w, it, KindOfType::KINDOF_AIRCRAFT) {
            tightenGroup &= !isAirborne;
            isFormation &= !isAirborne;
            STD_AIRCRAFT_EXTRA_MARGIN
        } else {
            0.0
        };
        if margin > extraMargin {
            extraMargin = margin
        }
    }
    let mut goalPos = *pos;
    if !RTS::GENERALS() {
        clampWaypointPosition(w, &mut goalPos, toInt(STD_WAYPOINT_CLAMP_MARGIN + extraMargin))
    }

    if tightenGroup {
        // A fault of the C++: the width twice, and not the height.
        let cells = toInt((max.x - min.x) / PATHFIND_CELL_SIZE_F);
        if !addWaypoint && cells.wrapping_mul(cells) < 2000 {
            return columns::groupTightenToPosition(w, group, &goalPos, cmdSource);
        }
    } else if isFormation {
        return columns::moveFormation(w, group, &goalPos, addWaypoint, cmdSource);
    }

    let isOnItsWay = |it: &Obj| {
        let goes = |ai: Idx<AIUpdateInterface>| AIUpdateInterface::isDoingGroundMovement(w, ai) && !Object::isKindOf(w, *it, KindOfType::KINDOF_CLIFF_JUMPER);
        didInfantry && Object::isKindOf(w, *it, KindOfType::KINDOF_INFANTRY)
            || didVehicles && Object::isKindOf(w, *it, KindOfType::KINDOF_VEHICLE) && w[*it].m_ai.is_some_and(goes)
    };
    let sorted = nearToFar(w, movers(w, &others).filter(|it| !isOnItsWay(it)), &goalPos);
    // Works better if you let the near units get the first paths... jba. Reduces collision problems later.
    let Some(&first) = sorted.first() else { return };
    let center = *w[first].getPosition();
    each(w, &sorted, |w, _| Pathfinder_removeGoal(w));
    each(w, &sorted, |w, ai| {
        let me = w.me();
        w[me].m_formationID = FormationID::NO_FORMATION_ID;
        let dest = computeIndividualDestination(w, ai, &goalPos, &center);
        order(w, ai, &dest)
    })
}

pub fn groupScatter(w: &mut Now, group: &[Obj], cmdSource: CommandSourceType) {
    let order = GroupOrder::of(w, group);
    let mut center = getCenter(w, group);
    let sorted = farToNear(distances(w, movers(w, group), &center));
    each(w, &sorted, |w, _| Pathfinder_removeGoal(w));
    for it in sorted {
        center.x -= 0.01;
        let (mut dest, radius) = (*w[it].getPosition(), w[it].m_geometryInfo.m_boundingCircleRadius);
        let mut delta = Coord2D { x: dest.x - center.x, y: dest.y - center.y };
        delta.normalize();
        dest.x += delta.x * 4.0 * radius;
        dest.y += delta.y * 4.0 * radius;
        // Of a formation nobody is faster than the slowest here too.
        order.give(w, it, |w, it| each(w, &[it], |w, ai| AIUpdateInterface::aiMoveToPosition(w, ai, &dest, cmdSource)))
    }
}

/// Everybody inside of `it`, for a building that is garrisoned.
fn inside(w: &W, it: Obj) -> Vec<Obj> {
    w[it].m_contain.map_or(Vec::new(), |contain| ContainModuleInterface::getContainedItemsList(w, contain))
}

pub fn groupIdle(w: &mut Now, group: &[Obj], cmdSource: CommandSourceType) {
    for &it in group {
        each(w, &[it], |w, ai| {
            AIUpdateInterface::aiIdle(w, ai, cmdSource);
            delayMoodCheck(w, ai, cmdSource)
        });
        // Handle garrisoned buildings.
        let mut who = if w[it].m_ai.is_some() { Vec::new() } else { inside(w, it) };
        // Also handle slaves. If we have slaves, then order them to stop too!
        who.extend(SpawnBehavior_slaves(w, it, true));
        each(w, &who, |w, ai| AIUpdateInterface::aiIdle(w, ai, cmdSource))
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
    // A closed fault: whoever sits in a bus on its second life does not hear of it.
    let hears = |it: &Obj| w.isOptimized() || !isHeld(w, *it);
    for it in nearToFar(w, group.iter().copied().filter(hears), &pos) {
        // Determine if this object is a garrisoned container capable of firing! If so, order everyone inside to attack as well!
        if w[it].m_contain.is_some_and(|contain| ContainModuleInterface::isPassengerAllowedToFire(w, contain, None)) {
            let riders = inside(w, it).into_iter();
            let kind = if forced { AbleToAttackType::ATTACK_NEW_TARGET_FORCED } else { AbleToAttackType::ATTACK_NEW_TARGET };
            let can = |it: &Obj| isPossible(Object::getAbleToAttackSpecificObject(w, *it, kind, Some(victim), cmdSource));
            let riders: Vec<Obj> = riders.filter(can).collect();
            each(w, &riders, order)
        }
        // Do a check to see if we have a hive object that has slaved objects.
        let slaves = SpawnBehavior_slaves(w, it, false);
        each(w, &slaves, |w, ai| AIUpdateInterface::aiForceAttackObject(w, ai, victim, maxShotsToFire, cmdSource));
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
        if w[it].m_contain.is_some_and(|contain| ContainModuleInterface::isPassengerAllowedToFire(w, contain, None)) {
            let (kind, target) = (AbleToAttackType::ATTACK_NEW_TARGET, Target::Pos(attackPos));
            let can = |it: &Obj| isPossible(Object::getAbleToUseWeaponAgainstTarget(w, *it, kind, target, cmdSource, None));
            let riders: Vec<Obj> = inside(w, it).into_iter().filter(can).collect();
            each(w, &riders, order)
        }
        let slaves = SpawnBehavior_slaves(w, it, false);
        each(w, &slaves, order);
        each(w, &[it], order)
    }
}
pub fn groupAttackMoveToPosition(w: &mut Now, group: &[Obj], pos: &Coord3D, maxShotsToFire: i32, cmdSource: CommandSourceType) {
    let order = GroupOrder::of(w, group);
    let (placed, others) = placeLargeGroup(w, group, pos);
    let inOrder = placed.iter().map(|(it, _)| *it).collect();
    for (it, pos) in placed.into_iter().chain(others.into_iter().map(|it| (it, *pos))) {
        order.give(w, it, |w, it| {
            each(w, &[it], |w, ai| {
                if Object::isAbleToAttack(w, w.me().idx()) {
                    AIUpdateInterface::aiAttackMoveToPosition(w, ai, &pos, maxShotsToFire, cmdSource)
                } else {
                    AIUpdateInterface::aiMoveToPosition(w, ai, &pos, cmdSource)
                }
            })
        })
    }
    Pathfinder_sortQueue(w, inOrder)
}

/// The same order for each of them who has an AI: groupHunt, groupGuardPosition, groupFollowWaypointPath and all others that do nothing else.
pub fn groupDo(w: &mut Now, group: &[Obj], parms: &AICommandParms) {
    each(w, group, |w, ai| AIInterface::aiDoCommand(w, ai, parms))
}
/// The same for a whole team, and while his states begin each can ask how fast the slowest of them is and where their middle lies: groupFollowWaypointPathAsTeam. The first who asks works it out for all.
pub fn teamDo(w: &mut Now, team: &[Obj], parms: &AICommandParms) {
    let mut order = GroupOrder { m_speed: 0.0, m_center: Coord3D::default(), m_dirty: true };
    for &it in team {
        let Some(ai) = w[it].m_ai else { continue };
        w[ai].m_group = Some(order);
        groupDo(w, &[it], parms);
        order = w[ai].m_group.take().unwrap_or(order)
    }
}
/// AIGroup::getSpeed and getCenter of the group whose order he has just been given
pub(crate) fn groupOrder(w: &mut W, ai: Ai) -> Option<GroupOrder> {
    let order = w[ai].m_group?;
    if order.m_dirty {
        let team: Vec<_> = Team::members(w, w[w.me()].m_team?).collect();
        w[ai].m_group = w.asDeed().map(|w| GroupOrder::of(w, &team))
    }
    w[ai].m_group
}
pub fn groupGuardPosition(w: &mut Now, group: &[Obj], pos: &Coord3D, guardMode: GuardMode, cmdSource: CommandSourceType) {
    groupDo(w, group, &AICommandParms { m_pos: *pos, m_intValue: guardMode.0, ..AICommandParms::new(AICommandType::AICMD_GUARD_POSITION, cmdSource) })
}
pub fn groupGuardObject(w: &mut Now, group: &[Obj], objToGuard: Obj, guardMode: GuardMode, cmdSource: CommandSourceType) {
    groupDo(w, group, &AICommandParms { m_obj: Some(objToGuard), m_intValue: guardMode.0, ..AICommandParms::new(AICommandType::AICMD_GUARD_OBJECT, cmdSource) })
}

// ---- their weapons

/// Whether anybody could lock it.
pub fn setWeaponLockForGroup(w: &mut Now, group: &[Obj], weaponSlot: WeaponSlotType, lockType: WeaponLockType) -> bool {
    // All of them, and not only until one could.
    group.iter().filter(|it| w[**it].m_weaponSet.setWeaponLock(weaponSlot, lockType)).count() > 0
}
/// Clear each guys weapon choice
pub fn releaseWeaponLockForGroup(w: &mut Now, group: &[Obj], lockType: WeaponLockType) {
    group.iter().for_each(|&it| w[it].m_weaponSet.releaseWeaponLock(lockType))
}
pub fn setMineClearingDetail(w: &mut Now, group: &[Obj], set: bool) {
    group.iter().for_each(|&it| Object::setWeaponSetFlag(w, it, WeaponSetType::WEAPONSET_MINE_CLEARING_DETAIL, set))
}
