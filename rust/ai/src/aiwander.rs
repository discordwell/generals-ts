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

//! Translated to Rust and changed: of AIStates.cpp and AI.cpp how civilians go for a walk, and run from who frightens them.

use crate::*;
use bitflags::ObjectStatusMaskType;
use enums::*;
use object::*;
use weapons::ObjectWeapons;

/// AI::findClosestRepulsor: somebody near whom it runs away from
pub fn findClosestRepulsor(w: &W) -> Option<Obj> {
    if !rules(w).TheAIData.m_enableRepulsors {
        return None;
    }
    let me = w.me().idx();
    let stealthed = ObjectStatusMaskType::of([ObjectStatusTypes::OBJECT_STATUS_STEALTHED]);
    let visible = ObjectStatusMaskType::of([ObjectStatusTypes::OBJECT_STATUS_DETECTED, ObjectStatusTypes::OBJECT_STATUS_DISGUISED]);
    let isRepulsor = |it: Obj| {
        // don't repulse yourself. :)
        if it == me || w[it].m_status.testForAll(stealthed) && w[it].m_status.testForNone(visible) {
            return false;
        }
        // If it's flagged, it's a repulsor. Only enemies auto repulse, and no dead ones. Always pay attention to buildings that can attack.
        w[it].testStatus(ObjectStatusTypes::OBJECT_STATUS_REPULSOR)
            || !w[it].isEffectivelyDead()
                && Object::getRelationship(w, me, it) == Relationship::ENEMIES
                && (Object::isKindOf(w, it, KindOfType::KINDOF_STRUCTURE) || !Object::isKindOf(w, it, KindOfType::KINDOF_INERT))
                && Object::isAbleToAttack(w, it)
    };
    let range = w[me].m_visionRange;
    getClosestObject(w, Around::Thing(me), range, DistanceCalculationType::FROM_BOUNDINGSPHERE_2D, isRepulsor).map(|(it, _)| it)
}

/// AIWanderInPlaceState: wanders around a point.
pub mod wanderInPlace {
    use super::*;
    const CLASS: MoveTo = MoveTo { memory, computePath: internalMoveTo::computePath };

    /// Some other place around it
    fn chooseGoal(w: &mut W, ai: Ai) {
        let delta = AIUpdateInterface::getCurLocomotor(w, ai)
            .map_or(3, |loco| math::basetype::REAL_TO_INT_FLOOR(loco.template(w).m_wanderAboutPointRadius / PATHFIND_CELL_SIZE_F + 0.5));
        let offsetX = w.int(-delta, delta) as Real * PATHFIND_CELL_SIZE_F;
        let offsetY = w.int(-delta, delta) as Real * PATHFIND_CELL_SIZE_F;
        let mut goal = w[AIStateMachine::states(w, ai)].m_origin;
        goal.x += offsetX;
        goal.y += offsetY;
        memory(w, ai).m_goalPosition = goal
    }
    pub fn onEnter(w: &mut W, ai: Ai) -> StateReturn {
        let (me, states) = (w.me(), AIStateMachine::states(w, ai));
        w[states].m_origin = *w[me].getPosition();
        AIInterface::chooseLocomotorSet(w, ai, LocomotorSetType::LOCOMOTORSET_WANDER);
        // In the original this state has a memory of its own, and always goes to a place where one can stand. Here the states that walk share one, and whoever has just run away from somebody does not ask for such a place.
        *memory(w, ai) = AIInternalMoveToState::default();
        chooseGoal(w, ai);
        let wait = frames(w, 10 + (w.number(me.idx()) & 7) as i32) as i32;
        w[states].m_wander = AIWanderTimes { m_waitFrames: wait, m_timer: 0 };
        internalMoveTo::onEnter(w, ai, &CLASS)
    }
    pub fn update(w: &mut W, ai: Ai) -> StateReturn {
        // do movement
        let status = internalMoveTo::update(w, ai, &CLASS);
        if isFrightened(w, ai) {
            return Failure;
        }
        if status != Continue {
            chooseGoal(w, ai);
            internalMoveTo::onEnter(w, ai, &CLASS);
        }
        // Never leave this state until told to.
        Continue
    }
    pub fn onExit(w: &mut W, ai: Ai, status: StateExitType) {
        internalMoveTo::onExit(w, ai, status, &CLASS)
    }
}
/// AIWanderState, and AIPanicState, which is seen: along waypoints, now on this side of them and now on that.
pub mod wander {
    use super::*;
    use crate::aiwaypoints::followWaypoints;
    use math::basetype::{Coord2D, REAL_TO_INT_FLOOR};
    const CLASS: MoveTo = MoveTo { memory, computePath: internalMoveTo::computePath };

    /// So far beside the next waypoint
    fn goAside(w: &mut W, ai: Ai) {
        let width = AIUpdateInterface::getCurLocomotor(w, ai).map_or(0.0, |loco| loco.template(w).m_wanderWidthFactor);
        if width > 0.0 {
            let delta = REAL_TO_INT_FLOOR(width + 0.5).max(1);
            let x = w.int(-delta, delta) as Real * PATHFIND_CELL_SIZE_F;
            let y = w.int(-delta, delta) as Real * PATHFIND_CELL_SIZE_F;
            let this = AIStateMachine::states(w, ai);
            w[this].m_followWaypointPath.m_groupOffset = Coord2D { x, y }
        }
        followWaypoints::computeGoal(w, ai)
    }
    pub fn onEnter(w: &mut W, ai: Ai, isPanic: bool) -> StateReturn {
        let (me, this) = (w.me(), AIStateMachine::states(w, ai));
        let m_currentWaypoint = w[this].m_goalWaypointID;
        w[this].m_followWaypointPath = AIFollowWaypointPathState { m_currentWaypoint, ..Default::default() };
        let Some(way) = followWaypoints::current(w, this) else { return Failure };
        // set initial movement goal
        goAside(w, ai);
        let wait = frames(w, 10 + (w.number(me.idx()) & 7) as i32) as i32;
        w[this].m_wander = AIWanderTimes { m_waitFrames: wait, m_timer: 0 };
        let result = internalMoveTo::onEnter(w, ai, &CLASS);
        // Update the extra path distance.   AIInternalMoveToState::onEnter resets it.
        w[ai].m_pathExtraDistance = followWaypoints::calcExtraPathDistance(w, &way);
        if isPanic {
            w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_PANICKING, true)
        }
        result
    }
    pub fn update(w: &mut W, ai: Ai, isPanic: bool) -> StateReturn {
        // do movement
        let status = internalMoveTo::update(w, ai, &CLASS);
        if isFrightened(w, ai) {
            return Failure;
        }
        // if move to has finished, move to next point on waypoint path. Who panics tries on when he has failed.
        if status == Success || !isPanic && status != Continue {
            followWaypoints::getNextWaypoint(w, ai);
            let this = AIStateMachine::states(w, ai);
            // if there are no links from this waypoint, we're done
            if followWaypoints::current(w, this).is_none() {
                // Trigger "end of waypoint path" scripts (jba)
                w[ai].m_completedWaypoint = w[this].m_followWaypointPath.m_priorWaypoint;
                return Success;
            }
            goAside(w, ai);
            internalMoveTo::computePath(w, ai, &CLASS);
        }
        // Never leave this state until told to.
        Continue
    }
    pub fn onExit(w: &mut W, ai: Ai, status: StateExitType) {
        let me = w.me();
        w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_PANICKING, false);
        internalMoveTo::onExit(w, ai, status, &CLASS)
    }
}
/// Every now and then it looks around whether somebody is near whom it runs away from.
pub fn isFrightened(w: &mut W, ai: Ai) -> bool {
    if !Object::isKindOf(w, w.me().idx(), KindOfType::KINDOF_CAN_BE_REPULSED) {
        return false;
    }
    let states = AIStateMachine::states(w, ai);
    let times = &mut w[states].m_wander;
    times.m_timer -= 1;
    if times.m_timer >= 0 {
        return false;
    }
    times.m_timer = times.m_waitFrames;
    findClosestRepulsor(w).is_some()
}

/// AIMoveAwayFromRepulsorsState: moves toward goal pos to get away from an enemy.
pub mod moveAwayFromRepulsors {
    use super::*;
    const CLASS: MoveTo = MoveTo { memory, computePath };

    pub fn onEnter(w: &mut W, ai: Ai) -> StateReturn {
        memory(w, ai).m_adjustDestinations = false;
        let Some(enemy) = findClosestRepulsor(w) else { return Failure };
        AIInterface::chooseLocomotorSet(w, ai, LocomotorSetType::LOCOMOTORSET_PANIC);
        let (me, states) = (w.me(), AIStateMachine::states(w, ai));
        w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_PANICKING, true);
        w[states].m_moveAndTighten = AIMoveAndTightenState { m_okToRepathTimes: 1, m_checkForPath: true };
        Pathfinder_removeGoal(w);
        let id = w.getID(enemy);
        AIUpdateInterface::requestSafePath(w, ai, id);
        internalMoveTo::onEnter(w, ai, &CLASS)
    }
    pub fn update(w: &mut W, ai: Ai) -> StateReturn {
        let states = AIStateMachine::states(w, ai);
        if w[states].m_moveAndTighten.m_checkForPath
            && !w[ai].m_waitingForPath
            && let Some((end, _)) = AIUpdateInterface::endOfPath(w, ai)
        {
            w[states].m_moveAndTighten.m_checkForPath = false;
            let state = memory(w, ai);
            (state.m_goalPosition, state.m_adjustDestinations) = (end, false)
        }
        internalMoveTo::update(w, ai, &CLASS)
    }
    pub fn onExit(w: &mut W, ai: Ai, status: StateExitType) {
        internalMoveTo::onExit(w, ai, status, &CLASS);
        let me = w.me();
        w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_PANICKING, false)
    }
    fn computePath(w: &mut W, ai: Ai, _: &MoveTo) -> bool {
        let states = AIStateMachine::states(w, ai);
        let times = &mut w[states].m_moveAndTighten.m_okToRepathTimes;
        // don't recompute path, just stop moving.
        *times -= 1;
        *times >= 0
    }
}
