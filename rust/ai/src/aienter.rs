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

//! Translated to Rust and changed: of AIStates.cpp the states that go somewhere to get in, that get out, and those of a transport that brings somebody and leaves.

use crate::aistates::{friend_setGoalObject, outerGoal};
use crate::*;
use enums::*;
use math::basetype::{Coord3D, sqr};
use moving::PathMembers;
use object::*;

const CLASS: MoveTo = MoveTo { memory, computePath: internalMoveTo::computePath };

fn setAllowInvalidPosition(w: &mut W, ai: Ai, allow: bool) {
    AIUpdateInterface::withCurLocomotor(w, ai, |loco, _| loco.setFlag(Locomotor_LocoFlag::ALLOW_INVALID_POSITION, allow));
}
/// ContainModuleInterface::onObjectWantsToEnterOrExit: a house or a transport hears that somebody is on his way, and opens its doors.
fn tellContainer(w: &mut W, container: Obj, wants: ObjectEnterExitType) {
    let me = w.me().idx();
    if w[container].m_contain.is_some() {
        w.then(rank::CONTAIN, container, move |w| Object_onObjectWantsToEnterOrExit(w, container, me, wants))
    }
}
fn areAtOneHeight(w: &W, a: Obj, b: Obj) -> bool {
    let (low, high) = (w[a].getPosition().z, w[b].getPosition().z);
    let height = |it: Obj| w[it].getGeometryInfo().getMaxHeightAbovePosition();
    low + height(a) >= high && low <= high + height(b)
}
/// The one that has heard it hears also that it is over, in case the goal is killed while we were waiting...
fn clearEntry(w: &mut W, ai: Ai) {
    let states = AIStateMachine::states(w, ai);
    if let Some(goal) = w.findObjectByID(w[states].m_entryToClear) {
        tellContainer(w, goal, ObjectEnterExitType::WANTS_NEITHER)
    }
}
fn wants(w: &mut W, ai: Ai, goal: Obj, wants: ObjectEnterExitType) {
    let (states, id) = (AIStateMachine::states(w, ai), w.getID(goal));
    if w[goal].m_contain.is_some() {
        w[states].m_entryToClear = id;
        tellContainer(w, goal, wants)
    }
}

/// AIEnterState: a state of the AI's own machine, or of the one inside a guard
pub mod enter {
    use super::*;

    pub fn onEnter(w: &mut W, ai: Ai) -> StateReturn {
        let states = AIStateMachine::states(w, ai);
        w[states].m_entryToClear = ObjectID::INVALID_ID;
        let (me, source) = (w.me().idx(), w[ai].m_lastCommandSource);
        let Some(goal) = w.findObjectByID(outerGoal(w, ai).0) else { return Failure };
        if !ActionManager_canEnterObject(w, me, goal, source, CanEnterType::CHECK_CAPACITY) {
            return Failure;
        }
        wants(w, ai, goal, ObjectEnterExitType::WANTS_TO_ENTER);
        // tell the pathfinder to ignore the enterable object
        w[ai].m_ignoreObstacleID = w.getID(goal);
        setAllowInvalidPosition(w, ai, true);
        let pos = *w[goal].getPosition();
        let state = memory(w, ai);
        (state.m_goalPosition, state.m_adjustDestinations) = (pos, false);
        internalMoveTo::onEnter(w, ai, &CLASS)
    }

    pub fn update(w: &mut W, ai: Ai) -> StateReturn {
        let (me, source) = (w.me().idx(), w[ai].m_lastCommandSource);
        let Some(goal) = w.findObjectByID(outerGoal(w, ai).0) else { return Failure };
        // if our goal is contained by something else, give up. this is for the following bug:
        // -- tell some rangers to enter a humvee
        // -- tell the humvee to enter a chinook
        // -- fly the chinook around; the rangers follow the chinook like dopes
        let isAbove = |w: &W, it: Obj| Object::isAboveTerrain(w, it);
        if w[goal].m_containedBy.is_some() && isAbove(w, goal) && !isAbove(w, me) {
            return Failure;
        }
        // update the goal position to coincide with the GoalObject
        memory(w, ai).m_goalPosition = *w[goal].getPosition();
        friend_setGoalObject(w, ai, Some(goal));
        if !ActionManager_canEnterObject(w, me, goal, source, CanEnterType::CHECK_CAPACITY) {
            // special-case: if it's an enemy, try attacking it instead: units stopped if the building they were trying to garrison was taken by enemy units first. (srj)
            if Object::getRelationship(w, me, goal) == Relationship::ENEMIES
                && ActionManager_canAttackObject(w, me, goal, source, AbleToAttackType::ATTACK_NEW_TARGET)
            {
                AIUpdateInterface::aiAttackObject(w, ai, goal, NO_MAX_SHOTS_LIMIT, source);
                // since we just changed the state, it doesn't really matter what we return here.
                return Continue;
            }
            return Failure;
        }
        // If we are held, then we must have entered the goal.
        if w[me].isDisabledByType(DisabledType::DISABLED_HELD) {
            return Success;
        }

        let code = internalMoveTo::update(w, ai, &CLASS);
        if code != Success {
            return code;
        }
        // if it's airborne, wait for it to land
        // A closed fault: whoever has just been let out counts as in the air himself for a while and gets back in at any height. A script may send somebody from a roof into something that hovers beside it.
        let isOrdered = w.isOptimized() && w[ai].m_lastCommandSource == CommandSourceType::CMD_FROM_PLAYER;
        if isAbove(w, goal) && (!isAbove(w, me) || isOrdered && !areAtOneHeight(w, goal, me)) {
            return Continue;
        }
        // we didn't enter.  See if we're close.
        let (pos, at, geometry) = (w[me].getPosition(), w[goal].getPosition(), w[goal].getGeometryInfo());
        let (dx, dy) = (pos.x - at.x, pos.y - at.y);
        let radius = if geometry.m_type == GeometryType::GEOMETRY_BOX { geometry.m_minorRadius } else { geometry.m_majorRadius };
        if dx * dx + dy * dy < sqr(radius) && w[goal].m_contain.is_some() {
            // Grab the container and force ourselves into it.
            // This case is primarily to handle transports on the map border for scripted setup.
            // The partition manager doesn't generate collisions in the border area, so we have to add ourselves.  jba.
            w.then(rank::CONTAIN, goal, move |w| Object_addToContain(w, goal, me))
        }
        code
    }

    pub fn onExit(w: &mut W, ai: Ai, status: StateExitType) {
        internalMoveTo::onExit(w, ai, status, &CLASS);
        // tell the pathfinder to stop ignoring the object
        w[ai].m_ignoreObstacleID = ObjectID::INVALID_ID;
        setAllowInvalidPosition(w, ai, false);
        clearEntry(w, ai)
    }
}

/// AIExitState and AIExitInstantlyState
pub mod exit {
    use super::*;

    pub fn onEnter(w: &mut W, ai: Ai, isInstant: bool) -> StateReturn {
        let states = AIStateMachine::states(w, ai);
        w[states].m_entryToClear = ObjectID::INVALID_ID;
        let Some(goal) = AIStateMachine::getGoalObject(w, ai.idx()) else { return Failure };
        wants(w, ai, goal, ObjectEnterExitType::WANTS_TO_EXIT);
        if isInstant {
            leave(w, goal, true)
        }
        Continue
    }
    pub fn update(w: &mut W, ai: Ai) -> StateReturn {
        let me = w.me().idx();
        let Some(goal) = AIStateMachine::getGoalObject(w, ai.idx()) else { return Failure };
        // A closed fault: who is thrown out of what dies goes on leaving it.
        if w.isOptimized() && w[goal].isEffectivelyDead() {
            return Failure;
        }
        if w[goal].m_ai.is_some_and(|his| AIInterface::getAiFreeToExit(w, his, me) == AIFreeToExitType::WAIT_TO_EXIT) {
            return Continue;
        }
        leave(w, goal, false);
        Continue
    }
    pub fn updateInstantly(_: &mut W, _: Ai) -> StateReturn {
        // `leave` has sent us on our way, or has found no door.
        Success
    }
    /// Through a door, if there is one that is free: a deed, and with it comes what follows from it. Who got out drives already and is in another state; who cannot get out gives up; who has to wait asks again.
    fn leave(w: &mut W, goal: Obj, isInstant: bool) {
        let (me, state) = (w.me().idx(), if isInstant { AIStateType::AI_EXIT_INSTANTLY } else { AIStateType::AI_EXIT });
        w.then(rank::CONTAIN, goal, move |w| {
            let result = Object_exitViaDoor(w, goal, me, isInstant);
            // Whoever gets out at once ends this state himself, in his next turn.
            if result == ExitResult::Waits || isInstant && result == ExitResult::Out {
                return;
            }
            let mut w = w.be(me);
            if let Some(ai) = w[me].m_ai.map(|ai| w.mine(ai)).filter(|ai| w[*ai].isInState(state)) {
                AIStateMachine::leaveState(&mut w, ai, AIStateType::AI_IDLE)
            }
        })
    }
    pub fn onExit(w: &mut W, ai: Ai, _: StateExitType) {
        clearEntry(w, ai)
    }
}

/// To the goal object, or the goal position
fn goal(w: &W, ai: Ai) -> Coord3D {
    AIStateMachine::getGoalObject(w, ai.idx()).map_or(w[ai].m_stateMachine.m_goalPosition, |goal| *w[goal].getPosition())
}

/// AIMoveAndEvacuateState: move to and unload transport.
pub mod moveAndEvacuate {
    use super::*;

    pub fn onEnter(w: &mut W, ai: Ai) -> StateReturn {
        w[ai].m_stateMachine.m_locked = true; // This state is not user interruptable.
        let states = AIStateMachine::states(w, ai);
        w[states].m_origin = *w[w.me()].getPosition();
        let goal = goal(w, ai);
        let state = memory(w, ai);
        (state.m_goalPosition, state.m_adjustDestinations) = (goal, true);
        internalMoveTo::onEnter(w, ai, &CLASS)
    }
    pub fn update(w: &mut W, ai: Ai) -> StateReturn {
        let me = w.me();
        if w[me].isEffectivelyDead() {
            return Failure;
        }
        // do movement
        let status = internalMoveTo::update(w, ai, &CLASS);
        if status != Continue {
            AIUpdateInterface::aiEvacuate(w, ai, false, CommandSourceType::CMD_FROM_AI);
            if let Some(team) = w[me].m_team {
                w.then(rank::ORDER, me.idx(), move |w| Team_setActive(w, team))
            }
        }
        status
    }
    pub fn onExit(w: &mut W, ai: Ai, status: StateExitType) {
        w[ai].m_stateMachine.m_locked = false;
        let origin = w[AIStateMachine::states(w, ai)].m_origin;
        AIStateMachine::setGoalPosition(w, ai, &origin); // In case we follow with a AIMoveAndDeleteState.
        internalMoveTo::onExit(w, ai, status, &CLASS)
    }
}

/// AIMoveAndDeleteState: move to and delete self.  Used for removing reinforcement transports.
pub mod moveAndDelete {
    use super::*;

    pub fn onEnter(w: &mut W, ai: Ai) -> StateReturn {
        w[ai].m_stateMachine.m_locked = true;
        let (goal, states) = (goal(w, ai), AIStateMachine::states(w, ai));
        w[states].m_appendGoalPosition = true; // We may be moving off the map.
        let state = memory(w, ai);
        (state.m_goalPosition, state.m_adjustDestinations) = (goal, false);
        internalMoveTo::onEnter(w, ai, &CLASS)
    }
    pub fn update(w: &mut W, ai: Ai) -> StateReturn {
        let me = w.me().idx();
        if w[me].isEffectivelyDead() {
            return Failure;
        }
        setAllowInvalidPosition(w, ai, true);
        let states = AIStateMachine::states(w, ai);
        if w[states].m_appendGoalPosition
            && !w[ai].m_waitingForPath
            && let Some(path) = AIUpdateInterface::getPath(w, ai)
        {
            let mut goal = memory(w, ai).m_goalPosition;
            goal.z = TerrainLogic_getLayerHeight(w, goal.x, goal.y, PathfindLayerEnum::LAYER_GROUND);
            memory(w, ai).m_goalPosition = goal;
            w[path].appendNode(&goal, PathfindLayerEnum::LAYER_GROUND);
            w[states].m_appendGoalPosition = false // just did it.
        }
        let status = internalMoveTo::update(w, ai, &CLASS);
        if status != Continue {
            w.then(rank::DAMAGE, me, move |w| TheGameLogic_destroyObject(w, me))
        }
        status
    }
    pub fn onExit(w: &mut W, ai: Ai, status: StateExitType) {
        w[ai].m_stateMachine.m_locked = false;
        internalMoveTo::onExit(w, ai, status, &CLASS)
    }
}
