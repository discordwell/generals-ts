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

//! Translated to Rust and changed: AIUpdate.cpp: what every unit does that thinks: it runs its machine of states, looks for a way, and drives.

use crate::*;
use enums::*;
use math::basetype::{Coord3D, sqr};
use math::trig::Sqrt;
use members::members;
use moving::{LocomotorMembers, LocomotorSetMembers, PathMembers};
use object::{INVALID_STATE_ID, *};
use world::notYet;

fn damageState(w: &W, obj: Obj) -> BodyDamageType {
    Object::getActiveBody(w, obj).map_or(BodyDamageType::BODY_PRISTINE, |body| w[body].m_curDamageState)
}

#[members]
impl AIUpdateInterface {
    const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| Self::constructor(w, own(this))),
        destructor: Some(|w, this| Self::destructor(w, own(this))),
        onObjectCreated: Some(|w, this| Self::onObjectCreated(w, own(this))),
        update: Some(|w, this| Self::update(w, this.cast())),
        phase: Some(world::PHASE_INITIAL),
        // who is held in a building goes on
        disabledTypesToProcess: Some(|_, _| bitflags::DisabledMaskType::bit(DisabledType::DISABLED_HELD.0)),
        rows: Some(|w, this, isIn| AIUpdateInterface::rows(w, own(this), isIn)),
        ai: Some(&<AIUpdateInterface as AIUpdateInterfaceMembers>::AI),
        ..ModuleClass::of::<AIUpdateInterface>()
    };
    /// What all do. A class that is derived writes its own and `..AIUpdateInterface::AI`.
    const AI: AIInterface = AIInterface {
        getMachine: |_, _| &AI_STATE_MACHINE,
        aiDoCommand: |w, this, parms| Self::aiDoCommand(w, this, parms),
        isIdle: |w, this| w[this].isInState(AIStateType::AI_IDLE) || w[this].getCurrentStateID() == INVALID_STATE_ID,
        isAllowedToRespondToAiCommands: |w, this, parms| Self::isAllowedToRespondToAiCommands(w, this, parms),
        isAllowedToAdjustDestination: |_, _| true,
        isAllowedToMoveAwayFromUnit: |_, _| true,
        getTreatAsAircraftForLocoDistToGoal: |w, this| Self::getTreatAsAircraftForLocoDistToGoal(w, this),
        getBuildingToNotPathAround: |_, _| ObjectID::INVALID_ID,
        chooseLocomotorSet: |w, this, wst| Self::chooseLocomotorSet(w, this, wst),
        countsTargeters: |_, _| false,
        addTargeter: |_, _, _, _| {},
        getAiFreeToExit: |_, _, _| AIFreeToExitType::FREE_TO_EXIT,
    };

    // ---- it comes and goes

    /// The rows that belong to it, so that nobody has to make one in his turn: what its states remember, an attack, its way and its locomotors.
    fn constructor(w: &mut Now, this: Idx<AIUpdateInterface>) {
        let Some(me) = w.owner::<_, Object>(this) else { return };
        let (attack, states) = (w.add(AIAttackState::default(), me), w.add(AIStates::default(), me));
        let (path, set) = (w.add(Path::newInstance(), me), w.add(LocomotorSet::default(), me));
        let isRider = Object::isKindOf(w, me, KindOfType::KINDOF_PORTABLE_STRUCTURE) && Object::isKindOf(w, me, KindOfType::KINDOF_CAN_ATTACK);
        w[attack].m_canApproach = !Object::isKindOf(w, me, KindOfType::KINDOF_IMMOBILE) && !isRider;
        for (i, turret) in data::<AIUpdateModuleData>(w, this).m_turretData.iter().enumerate() {
            let turret = turret.as_ref().map(|data| TurretAI::new(WhichTurretType(i as i32), data));
            let turret = turret.map(|turret| w.add(turret, me));
            w[this].m_turretAI[i] = turret
        }
        let ai = &mut w[this];
        ai.m_stateMachine.m_defaultStateID = AIStateType::AI_IDLE.0 as u32;
        (ai.m_attackState, ai.m_states, ai.m_path, ai.m_locomotorSet) = (Some(attack), Some(states), Some(path), Some(set));
        // A constructor of the C++ calls its own class's virtual functions, not those of the classes that inherit from it.
        let mut w = w.be(me);
        let this = w.mine(this);
        Self::chooseLocomotorSet(&mut w, this, LocomotorSetType::LOCOMOTORSET_NORMAL);
    }
    fn destructor(w: &mut world::World, this: Idx<AIUpdateInterface>) {
        let ai = &mut w[this];
        let rows = (ai.m_attackState.take(), ai.m_states.take(), ai.m_path.take(), ai.m_locomotorSet.take(), std::mem::take(&mut ai.m_turretAI));
        rows.0.into_iter().for_each(|row| w.give_back(row));
        rows.1.into_iter().for_each(|row| w.give_back(row));
        rows.2.into_iter().for_each(|row| w.give_back(row));
        rows.3.into_iter().for_each(|row| w.give_back(row));
        rows.4.into_iter().flatten().for_each(|row| w.give_back(row))
    }
    fn onObjectCreated(w: &mut Now, this: Idx<AIUpdateInterface>) {
        let Some(me) = w.owner::<_, Object>(this) else { return };
        let mut w = w.be(me);
        let this = w.mine(this);
        AIStateMachine::initDefaultState(&mut w, this);
    }

    // ---- its locomotors

    pub fn getLocomotorSet(w: &W, this: Ai) -> Mine<LocomotorSet> {
        w.mine(w[this].m_locomotorSet.expect("a unit gets them when it is made"))
    }
    pub fn getCurLocomotor<'a>(w: &'a W, this: Ai) -> Option<&'a Locomotor> {
        w[Self::getLocomotorSet(w, this)].m_locomotors.get(w[this].m_curLocomotor? as usize)
    }
    /// For whoever changes it, or lets it change the unit. Meanwhile nobody else sees what it changes in itself.
    pub fn withCurLocomotor<'a, R>(w: &mut W<'a>, this: Ai, does: impl FnOnce(&mut Locomotor, &mut W<'a>) -> R) -> Option<R> {
        let mut loco = Self::getCurLocomotor(w, this)?.clone();
        let (set, at) = (Self::getLocomotorSet(w, this), w[this].m_curLocomotor);
        let result = does(&mut loco, w);
        if let Some(place) = at.and_then(|at| w[set].m_locomotors.get_mut(at as usize)) {
            *place = loco
        }
        Some(result)
    }
    pub fn getCurLocomotorSpeed(w: &W, this: Ai) -> Real {
        Self::getCurLocomotor(w, this).map_or(0.0, |loco| loco.getMaxSpeedForCondition(w, damageState(w, w.me().idx())))
    }
    pub fn hasLocomotorForSurface(w: &W, this: Ai, surfaceType: LocomotorSurfaceType) -> bool {
        LocomotorSet::findLocomotor(w, Self::getLocomotorSet(w, this), surfaceType).is_some()
    }

    pub fn chooseLocomotorSet(w: &mut W, this: Ai, mut wst: LocomotorSetType) -> bool {
        if wst == LocomotorSetType::LOCOMOTORSET_NORMAL && w[this].m_upgradedLocomotors {
            wst = LocomotorSetType::LOCOMOTORSET_NORMAL_UPGRADED
        }
        if wst == w[this].m_curLocomotorSet {
            return true;
        }
        if Self::chooseLocomotorSetExplicit(w, this, wst) {
            Self::chooseGoodLocomotorFromCurrentSet(w, this);
            return true;
        }
        false
    }
    /// this should only be called by load/save, or by chooseLocomotorSet. it does no sanity checking; it just jams it in.
    pub fn chooseLocomotorSetExplicit(w: &mut W, this: Ai, wst: LocomotorSetType) -> bool {
        let Some(templates) = data::<AIUpdateModuleData>(w, this.idx()).getLocomotorSet(wst) else { return false };
        let set = Self::getLocomotorSet(w, this);
        w[set].clear();
        for template in templates {
            LocomotorSet::addLocomotor(w, set, *template)
        }
        (w[this].m_curLocomotor, w[this].m_curLocomotorSet) = (None, wst);
        true
    }
    pub fn chooseGoodLocomotorFromCurrentSet(w: &mut W, this: Ai) {
        let set = Self::getLocomotorSet(w, this);
        let (me, prevLoco) = (w.me(), w[this].m_curLocomotor);
        let best = if w[set].m_locomotors.is_empty() { None } else { Pathfinder_chooseBestLocomotorForPosition(w, w[me].m_layer, set, w[me].getPosition()) };
        // due to physics, we might slight into a cell for which we have no loco (eg, cliff) and get stuck. this is bad. as a solution, we do this.
        // this may look a little funny, but as a practical matter, it works well, since the pathfinder will prevent us from doing any significant "wrong" terrain.
        // this can happen for a newly-created object, which might come into being in the middle of an obstacle. for now, we just fake it and choose a ground locomotor.
        let newLoco = best.or(prevLoco).or_else(|| LocomotorSet::findLocomotor(w, set, LocomotorSurfaceType::LOCOMOTORSURFACE_GROUND));
        if newLoco == prevLoco {
            return;
        }
        w[this].m_curLocomotor = newLoco;
        // turn off precision-z-pos anytime the loco changes, just in case, since it should only be enabled in very special cases. ditto for no-slow-down, and for ultra-accuracy.
        if let Some(loco) = newLoco.and_then(|at| w[set].m_locomotors.get_mut(at as usize)) {
            for flag in [Locomotor_LocoFlag::PRECISE_Z_POS, Locomotor_LocoFlag::NO_SLOW_DOWN_AS_APPROACHING_DEST, Locomotor_LocoFlag::ULTRA_ACCURATE] {
                loco.setFlag(flag, false)
            }
        }
    }

    // ---- questions

    pub fn isDoingGroundMovement(w: &W, this: Ai) -> bool {
        const AIR: u32 = LocomotorSurfaceType::LOCOMOTORSURFACE_AIR.0 as u32;
        let me = w.me();
        if w[me].isDisabledByType(DisabledType::DISABLED_UNMANNED) && Object::isKindOf(w, me.idx(), KindOfType::KINDOF_PRODUCED_AT_HELIPAD) {
            return true;
        }
        if w[Self::getLocomotorSet(w, this)].m_validLocomotorSurfaces as u32 == AIR {
            return false;
        }
        // Cur loco is air, so not ground.
        if Self::getCurLocomotor(w, this).is_none_or(|loco| loco.template(w).m_surfaces & AIR != 0) {
            return false;
        }
        // We are held, so not moving on ground.
        if w[me].isDisabledByType(DisabledType::DISABLED_HELD) {
            return false;
        }
        // if we're airborne and "allowed to fall", we are probably deliberately in midair due to rappel or accident...
        let mayFall = |physics: Idx<PhysicsBehavior>| w[w.mine(physics)].getFlag(PhysicsBehavior_PhysicsFlagsType::ALLOW_TO_FALL);
        // After all exceptions, we must be doing ground movement.
        !(w[me].m_physics.is_some_and(mayFall) && Object::isAboveTerrain(w, me.idx()))
    }
    pub fn getTreatAsAircraftForLocoDistToGoal(w: &W, this: Ai) -> bool {
        // We are following a waypoint or other multiple point path, so use the "easy" success criteria.
        // Hovercrafts are very sloppy.  So use aircraft tests for distance to goal.  jba.
        !Self::isDoingGroundMovement(w, this)
            || w[this].m_pathExtraDistance > PATHFIND_CLOSE_ENOUGH
            || Self::getCurLocomotor(w, this).is_some_and(|loco| loco.template(w).m_appearance == LocomotorAppearance::LOCO_HOVER)
    }
    pub fn isMoving(w: &W, this: Idx<AIUpdateInterface>) -> bool {
        !AIInterface::isIdle(w, this) && (w[this].m_locomotorGoalType != AIUpdateInterface_LocoGoalType::NONE || w[this].m_isMoving)
    }
    pub fn getLocomotorDistanceToGoal(w: &mut W, this: Ai) -> Real {
        // If it isn't a positional goal, we are there already.
        if w[this].m_locomotorGoalType != AIUpdateInterface_LocoGoalType::POSITION_ON_PATH || !w[this].m_hasPath {
            return 0.0;
        }
        let me = w.me();
        let Some(loco) = Self::getCurLocomotor(w, this) else { return 0.0 };
        let is3D = loco.getFlag(Locomotor_LocoFlag::IS_CLOSE_ENOUGH_DIST_3D) || Object::isKindOf(w, me.idx(), KindOfType::KINDOF_PROJECTILE);
        let (pos, end) = (*w[me].getPosition(), Self::endOfPath(w, this).map(|(pos, _)| pos));
        if is3D {
            let dest = end.unwrap_or(w[this].m_stateMachine.m_goalPosition);
            return Sqrt((dest - pos).lengthSqr());
        }
        let path = Self::pathRow(w, this);
        let treatAsAircraft = AIInterface::getTreatAsAircraftForLocoDistToGoal(w, this);
        let (dist, mut goalPos) = if treatAsAircraft {
            // airborne locomotor.  Get the goal and distance direct to the goal, don't consider obstacles.
            w[path].computeFlightDistToGoal(&pos)
        } else {
            // Ground based locomotor.
            let surfaces = w[Self::getLocomotorSet(w, this)].m_validLocomotorSurfaces as u32;
            let point = Path::computePointOnPath(w, path, surfaces, &pos);
            (point.distAlongPath, point.posOnPath)
        };
        if let Some(end) = end {
            goalPos = end
        }
        // We are trying to get to goal.  So, If the actual distance is farther, then use the actual distance so we get there.
        let (dx, dy) = (goalPos.x - pos.x, goalPos.y - pos.y);
        let distSqr = dx * dx + dy * dy;
        if treatAsAircraft {
            return if sqr(dist) > distSqr { Sqrt(distSqr) } else { dist };
        }
        if dist < PATHFIND_CELL_SIZE_F || sqr(dist) < distSqr { Sqrt(distSqr) } else { dist }
    }

    // ---- its way

    fn pathRow(w: &W, this: Ai) -> Mine<Path> {
        w.mine(w[this].m_path.expect("a unit gets it when it is made"))
    }
    /// Its way, if it has one.
    pub fn getPath(w: &W, this: Ai) -> Option<Mine<Path>> {
        w[this].m_hasPath.then(|| Self::pathRow(w, this))
    }
    pub fn endOfPath(w: &W, this: Ai) -> Option<(Coord3D, PathfindLayerEnum)> {
        Self::getPath(w, this).and_then(|path| w[path].getLastNode().map(|node| (node.m_pos, node.m_layer)))
    }
    /// Destroy the current path, and set it to null
    pub fn destroyPath(w: &mut W, this: Ai) {
        if let Some(path) = Self::getPath(w, this) {
            w[path].reset()
        }
        let ai = &mut w[this];
        (ai.m_hasPath, ai.m_waitingForPath, ai.m_isAttackPath) = (false, false, false);
        ai.setLocomotorGoalNone()
    }
    /// This is used by the jetai to set a specific path.
    pub fn friend_setPath(w: &mut W, this: Ai, path: Option<Path>) {
        Self::destroyPath(w, this);
        if let Some(path) = path {
            let row = Self::pathRow(w, this);
            w[row] = path;
            w[this].m_hasPath = true
        }
    }

    /// See if we can do a quick path without pathfinding.
    pub fn canComputeQuickPath(w: &W, this: Ai) -> bool {
        // Basically, if a unit is moving through the air, we can quick path.  jba.
        // Note - if a truck happens to pop into the air and gets a move to command, it still needs to pathfind.  So only skip pathfinding for airborne things that can fly... jba.
        let surfaces = w[Self::getLocomotorSet(w, this)].m_validLocomotorSurfaces;
        surfaces & LocomotorSurfaceType::LOCOMOTORSURFACE_AIR.0 != 0 && !Self::isDoingGroundMovement(w, this)
    }
    /// Create a quick path. (Just places the start & end point as the path). jba.
    pub fn computeQuickPath(w: &mut W, this: Ai, destination: &Coord3D) -> bool {
        // First, see if our path already goes to the destination.
        if let Some((end, _)) = Self::endOfPath(w, this)
            && (*destination - end).lengthSqr() < 0.25
        {
            return true;
        }
        let me = w.me();
        let mut path = None;
        if Object::isKindOf(w, me.idx(), KindOfType::KINDOF_AIRCRAFT) && !Object::isKindOf(w, me.idx(), KindOfType::KINDOF_PROJECTILE) {
            path = Pathfinder_getAircraftPath(w, destination)
        }
        let path = path.unwrap_or_else(|| {
            let mut path = Path::newInstance();
            path.prependNode(destination, PathfindLayerEnum::LAYER_GROUND);
            path.prependNode(&Coord3D { z: destination.z, ..*w[me].getPosition() }, w[me].m_layer);
            path.setNextOptimized(0, Some(1));
            path
        });
        Self::friend_setPath(w, this, Some(path));
        // timestamp when the path was created
        w[this].m_pathTimestamp = w.getFrame();
        w[this].setUnblocked();
        true
    }

    pub fn setQueueForPathTime(w: &mut W, this: Ai, frames: u32) {
        if frames >= UPDATE_SLEEP_NONE && !w[this].m_isInUpdate {
            w.awaken(this, w.getFrame() + frames)
        }
        w[this].m_queueForPathFrame = if frames != 0 { w.getFrame() + frames } else { 0 }
    }
    pub fn setIgnoreCollisionTime(w: &mut W, this: Ai, frames: u32) {
        w[this].m_ignoreCollisionsUntil = w.getFrame() + frames
    }
    /// Requesting path very quickly.  Can cause a spin.
    fn isTooSoon(w: &W, this: Ai) -> bool {
        w[this].m_pathTimestamp > w.getFrame().wrapping_sub(frames(w, 3))
    }

    /// Requests a path to be found. Note that if it is possible to do it without having to use the
    /// pathfinder (air units just move point to point) it generates the path immediately. Otherwise the path
    /// will be processed when we get to the front of the pathfind queue. jba
    pub fn requestPath(w: &mut W, this: Ai, destination: &Coord3D, isFinalGoal: bool) {
        let ai = &mut w[this];
        ai.m_requestedDestination = *destination;
        ai.m_isFinalGoal = isFinalGoal;
        ai.m_requestedVictimID = ObjectID::INVALID_ID;
        (ai.m_isAttackPath, ai.m_isApproachPath, ai.m_isSafePath) = (false, false, false);
        if Self::canComputeQuickPath(w, this) {
            Self::computeQuickPath(w, this, destination);
            return;
        }
        w[this].m_waitingForPath = true;
        if Self::isTooSoon(w, this) {
            let second = frames(w, LOGICFRAMES_PER_SECOND);
            Self::setQueueForPathTime(w, this, second);
            // See if it has been too soon.
            if w[this].m_hasPath && w[this].m_isBlockedAndStuck {
                Self::setIgnoreCollisionTime(w, this, 2 * second);
                w[this].m_isBlocked = false;
                w[this].setUnblocked()
            }
            return;
        }
        Pathfinder_queueForPath(w)
    }
    pub fn requestAttackPath(w: &mut W, this: Ai, victimID: ObjectID, victimPos: &Coord3D) {
        let ai = &mut w[this];
        ai.m_requestedDestination = *victimPos;
        ai.m_requestedVictimID = victimID;
        (ai.m_isAttackPath, ai.m_isApproachPath, ai.m_isSafePath, ai.m_waitingForPath) = (true, false, false, true);
        if Self::isTooSoon(w, this) {
            let wait = frames(w, 2 * LOGICFRAMES_PER_SECOND);
            Self::setQueueForPathTime(w, this, wait);
            return w[this].setLocomotorGoalNone();
        }
        Pathfinder_queueForPath(w)
    }
    pub fn requestApproachPath(w: &mut W, this: Ai, destination: &Coord3D) {
        let ai = &mut w[this];
        ai.m_requestedDestination = *destination;
        ai.m_isFinalGoal = true;
        ai.m_requestedVictimID = ObjectID::INVALID_ID;
        (ai.m_isAttackPath, ai.m_isApproachPath, ai.m_isSafePath, ai.m_waitingForPath) = (false, true, false, true);
        Self::queueOrWait(w, this)
    }
    /// Requests a safe path away from the repulsor.
    pub fn requestSafePath(w: &mut W, this: Ai, repulsor: ObjectID) {
        let ai = &mut w[this];
        if repulsor != ai.m_repulsor1 {
            ai.m_repulsor2 = ai.m_repulsor1
        }
        ai.m_repulsor1 = repulsor;
        ai.m_isFinalGoal = false;
        ai.m_requestedVictimID = ObjectID::INVALID_ID;
        (ai.m_isAttackPath, ai.m_isApproachPath, ai.m_isSafePath, ai.m_waitingForPath) = (false, false, true, true);
        Self::queueOrWait(w, this)
    }
    fn queueOrWait(w: &mut W, this: Ai) {
        if Self::isTooSoon(w, this) {
            let wait = frames(w, 2 * LOGICFRAMES_PER_SECOND);
            return Self::setQueueForPathTime(w, this, wait);
        }
        Pathfinder_queueForPath(w)
    }

    /// Called by the pathfinder when it processes the pathfind queue. This shouldn't be called except by the pathfinder during pathfind queue processing. jba
    pub fn doPathfind(w: &mut W, this: Ai) {
        if !std::mem::replace(&mut w[this].m_waitingForPath, false) {
            return;
        }
        let (me, set) = (w.me(), Self::getLocomotorSet(w, this));
        let from = *w[me].getPosition();
        if w[this].m_isSafePath {
            let place = |id| w.findObjectByID(id).map(|it| *w[it].getPosition());
            let pos1 = place(w[this].m_repulsor1).unwrap_or(Coord3D { x: -1000.0, y: -1000.0, z: 0.0 });
            let pos2 = place(w[this].m_repulsor2).unwrap_or(pos1);
            notYet("how far a repulsor is seen");
            let path = Pathfinder_findSafePath(w, set, &from, &pos1, &pos2, 100.0);
            return Self::friend_setPath(w, this, path);
        }
        if w[this].m_isApproachPath && !Self::isDoingGroundMovement(w, this) {
            w[this].m_isApproachPath = false
        }
        if w[this].m_isApproachPath {
            Self::destroyPath(w, this);
            let (mut goal, blocked) = (w[this].m_requestedDestination, w[this].m_isBlockedAndStuck);
            let path = Pathfinder_findClosestPath(w, set, &from, &mut goal, blocked, 0.2, false, ObjectID::INVALID_ID);
            w[this].m_requestedDestination = goal;
            Self::friend_setPath(w, this, path);
            return Self::updateGoalToEnd(w, this);
        }
        if w[this].m_isAttackPath {
            let victim = w.findObjectByID(w[this].m_requestedVictimID);
            let goal = w[this].m_requestedDestination;
            if Self::computeAttackPath(w, this, victim, &goal) {
                Self::updateGoalToEnd(w, this);
                w[this].m_isAttackPath = true;
                return;
            }
            w[this].m_isAttackPath = false;
            if let Some(victim) = victim {
                // find a pathable destination near the victim.
                let mut goal = *w[victim].getPosition();
                Pathfinder_adjustToPossibleDestination(w, set, &mut goal);
                (w[this].m_requestedDestination, w[this].m_ignoreObstacleID) = (goal, w.getID(victim))
            }
        }
        let destination = w[this].m_requestedDestination;
        Self::computePath(w, this, &destination);
        if w[this].m_isFinalGoal && Self::isDoingGroundMovement(w, this) {
            Self::updateGoalToEnd(w, this)
        }
        if w[this].m_queueForPathFrame > w.getFrame() {
            w[this].m_waitingForPath = true
        } else {
            // if we're no longer waiting for a path, make sure we wake up right away!
            Self::wakeUpNow(w, this)
        }
    }
    fn updateGoalToEnd(w: &mut W, this: Ai) {
        if let Some((pos, layer)) = Self::endOfPath(w, this) {
            Pathfinder_updateGoal(w, &pos, layer)
        }
    }

    /// Invoke the pathfinder to compute a path to the desired location.
    fn computePath(w: &mut W, this: Ai, destination: &Coord3D) -> bool {
        let (me, set) = (w.me(), Self::getLocomotorSet(w, this));
        let pos = *w[me].getPosition();
        if !w[this].m_isBlockedAndStuck {
            Self::destroyPath(w, this)
        }
        if Self::canComputeQuickPath(w, this) {
            return Self::computeQuickPath(w, this, destination);
        }
        let extent = TerrainLogic_getMaximumPathfindExtent(w);
        if !extent.isInRegionNoZ(destination) && !extent.isInRegionNoZ(&pos) {
            // We're going off the map, and we're starting off the map.  Since we're off the map, we can't pathfind so just build a path.
            return Self::computeQuickPath(w, this, destination);
        }
        // Special case of exit factory. jba.
        if w[this].isInState(AIStateType::AI_FOLLOW_EXITPRODUCTION_PATH) && w[this].m_canPathThroughUnits && Self::computeQuickPath(w, this, destination) {
            Pathfinder_moveAlliesAwayFromDestination(w, destination);
            w[this].setCanPathThroughUnits(false);
            Self::setGoalPositionClipped(w, this, destination, CommandSourceType::CMD_FROM_AI);
            return true;
        }

        let (ignore, layer) = (w[this].m_ignoreObstacleID, w[me].m_layer);
        // sanity check - if destination cell is invalid, don't bother pathing
        let surfaces = w[set].m_validLocomotorSurfaces as u32;
        if !w[this].m_isFinalGoal && Pathfinder_isLinePassable(w, me.idx(), surfaces, layer, &pos, destination, false, true) {
            return Self::computeQuickPath(w, this, destination);
        }
        let destinationLayer = TerrainLogic_getLayerForDestination(w, destination);
        let isCrusher = Object::getTemplate(w, me.idx()).m_crusherLevel > 0;
        let isStuck = w[this].m_isBlockedAndStuck;
        let mut theNewPath = if !Pathfinder_validMovementPosition(w, isCrusher, destinationLayer, surfaces, destination) {
            None
        } else if isStuck {
            Pathfinder_patchPath(w, set, isStuck, ignore)
        } else {
            // compute a ground-based path
            Pathfinder_findPath(w, set, &pos, destination, ignore)
        };
        let mut closest = *destination;
        if theNewPath.is_none() && !w[this].m_hasPath {
            theNewPath = Pathfinder_findClosestPath(w, set, &pos, &mut closest, isStuck, 0.0, false, ignore)
        }
        if let Some(theNewPath) = theNewPath {
            Self::friend_setPath(w, this, Some(theNewPath));
            if Self::getCurLocomotor(w, this).is_some_and(|loco| loco.getFlag(Locomotor_LocoFlag::ULTRA_ACCURATE)) {
                // Move exactly to the destination.  Normal ground pathfinding moves to a gridded location.
                let path = Self::pathRow(w, this);
                w[path].updateLastNode(destination, destinationLayer)
            }
            w[this].setLocomotorGoalPositionOnPath();
            // If I don't collide with things, I don't need to tell them to get out of the way
            if !Object::isKindOf(w, me.idx(), KindOfType::KINDOF_NO_COLLIDE) {
                Pathfinder_moveAllies(w, 1)
            }
        } else if w[this].m_hasPath && isStuck {
            // Keep using the old path: stop and wait one second.
            Self::destroyPath(w, this);
            let second = frames(w, LOGICFRAMES_PER_SECOND);
            Self::setQueueForPathTime(w, this, second);
            let mut goalPos = pos;
            Pathfinder_snapPosition(w, &mut goalPos);
            w[this].setFinalPosition(&goalPos);
            w[this].setLocomotorGoalNone();
            w[this].m_isBlocked = false
        }
        // timestamp when the path was created
        w[this].m_pathTimestamp = w.getFrame();
        w[this].setUnblocked();
        w[this].m_hasPath
    }
    /// Invoke the pathfinder to compute a path to attack the current victim.
    fn computeAttackPath(w: &mut W, this: Ai, victim: Option<Obj>, victimPos: &Coord3D) -> bool {
        let me = w.me();
        let Some(weapon) = w[me].getCurrentWeapon() else { return false };
        let (from, set) = (*w[me].getPosition(), Self::getLocomotorSet(w, this));
        let path = Pathfinder_findAttackPath(w, set, &from, victim, victimPos, weapon);
        Self::friend_setPath(w, this, path);
        w[this].m_pathTimestamp = w.getFrame();
        w[this].setUnblocked();
        w[this].m_hasPath
    }

    // ---- its turn

    pub fn wakeUpNow(w: &mut W, this: Ai) {
        if !w[this].m_isInUpdate {
            w.awaken(this, w.getFrame() + UPDATE_SLEEP_NONE)
        }
    }
    pub fn resetNextMoodCheckTime(w: &mut W, this: Ai) {
        // AIData's ForceIdleMSEC comes with the rules of the computer players
        w[this].m_nextMoodCheckTime = w.getFrame() + frames(w, 2 * LOGICFRAMES_PER_SECOND);
        w[this].m_randomlyOffsetMoodCheck = true
    }
    pub fn setCurrentVictim(w: &mut W, this: Ai, nemesis: Option<Obj>) {
        // we don't add a targeter here, since we usually want to defer that until we are actually aiming (as opposed to, say, approaching) the victim.
        w[this].m_currentVictimID = nemesis.map_or(ObjectID::INVALID_ID, |it| w.getID(it))
    }
    pub fn markAsDead(w: &mut W, this: Ai) {
        let me = w.me();
        w[this].m_isAiDead = true;
        w[me].setEffectivelyDead(true);
        Self::wakeUpNow(w, this) // wake us up immediately so that our anim plays promptly!
    }

    /// The "main loop" of the AI subsystem
    pub fn update(w: &mut W, this: Ai) -> SleepTime {
        let me = w.me();
        w[this].m_isInUpdate = true;
        // The modules of dying call markAsDead. Until they are there it looks for itself.
        if w[me].isEffectivelyDead() {
            w[this].m_isAiDead = true
        }
        w[this].m_completedWaypoint = WaypointID::INVALID_WAYPOINT_ID;
        // assume we can sleep forever, unless the state machine (or turret, etc) demand otherwise
        let mut subMachineSleep = match AIStateMachine::updateStateMachine(w, this) {
            Sleep(frames) => frames.min(UPDATE_SLEEP_FOREVER),
            // it's STATE_CONTINUE, STATE_SUCCESS, or STATE_FAILURE, any of which will probably require next frame
            _ => UPDATE_SLEEP_NONE,
        };

        // note that this is all OK with sleepiness, since m_movementComplete can only be set via our statemachine (via friend_startingMove or friend_endMove), which we just called. thus we should
        // never have worry about waking ourselves up when this changes, since if it changes the code will always flow thru here anyway. (srj)
        if w[this].m_movementComplete {
            Self::setQueueForPathTime(w, this, 0);
            Self::destroyPath(w, this);
            w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_MOVING, false);
            if let Some(mut goalPos) = Pathfinder_goalPosition(w) {
                // Pop to goal - This shouldn't happen (often), but make sure we got to where we're going.
                let pos = *w[me].getPosition();
                let (dx, dy) = (goalPos.x - pos.x, goalPos.y - pos.y);
                if dx * dx + dy * dy >= PATHFIND_CELL_SIZE_F * PATHFIND_CELL_SIZE_F {
                    // Too far, so just grid current pos.
                    goalPos = pos;
                    Pathfinder_snapPosition(w, &mut goalPos)
                }
                w[this].setFinalPosition(&goalPos);
                let layer = w[me].m_layer;
                Pathfinder_updateGoal(w, &goalPos, layer)
            }
            w[this].m_movementComplete = false;
            w[this].m_ignoreObstacleID = ObjectID::INVALID_ID
        }

        let (now, queueFrame) = (w.getFrame(), w[this].m_queueForPathFrame);
        if queueFrame != 0 {
            if now >= queueFrame {
                Pathfinder_queueForPath(w);
                Self::setQueueForPathTime(w, this, 0)
            } else {
                subMachineSleep = subMachineSleep.min(queueFrame - now)
            }
        }

        let isOut = [
            DisabledType::DISABLED_PARALYZED,
            DisabledType::DISABLED_UNMANNED,
            DisabledType::DISABLED_EMP,
            DisabledType::DISABLED_SUBDUED,
            DisabledType::DISABLED_HACKED,
        ];
        // If we are dead, don't let the turrets do anything anymore, or else they will keep attacking
        if !w[me].isEffectivelyDead() && !isOut.iter().any(|kind| w[me].isDisabledByType(*kind)) {
            for turret in w[this].m_turretAI.into_iter().flatten() {
                let turret = w.mine(turret);
                subMachineSleep = subMachineSleep.min(TurretAI_updateTurretAI(w, turret))
            }
        }

        // must do death check outside of the state machine update, to avoid corruption
        if w[this].m_isAiDead && !w[this].isInState(AIStateType::AI_DEAD) {
            AIStateMachine::clear(w, this);
            AIStateMachine::setState(w, this, AIStateType::AI_DEAD);
            w[this].m_stateMachine.m_locked = true;
            // strangely, dead things need to NOT sleep at all. (but they don't stay dead for long, so this is not too bad.)
            subMachineSleep = UPDATE_SLEEP_NONE
        }

        // do this objects movement
        subMachineSleep = subMachineSleep.min(Self::doLocomotor(w, this));
        w[this].m_isInUpdate = false;
        // sleep NONE here so that it will get reset next frame. this happen infrequently, so it shouldn't be an issue.
        if w[this].m_completedWaypoint != WaypointID::INVALID_WAYPOINT_ID { UPDATE_SLEEP_NONE } else { subMachineSleep }
    }

    /// Compute drive forces
    fn doLocomotor(w: &mut W, this: Ai) -> SleepTime {
        let me = w.me();
        if Object::isKindOf(w, me.idx(), KindOfType::KINDOF_IMMOBILE) {
            return UPDATE_SLEEP_FOREVER;
        }
        Self::chooseGoodLocomotorFromCurrentSet(w, this);

        w[this].m_blockedFrames = if w[this].m_isBlocked { w[this].m_blockedFrames + 1 } else { 0 };
        w[this].m_isBlocked = false;
        let mut blocked = w[this].m_blockedFrames > 0;
        // Whoever waits for his way lets his locomotor alone.
        if w[this].m_locomotorGoalType == AIUpdateInterface_LocoGoalType::POSITION_ON_PATH && !w[this].m_hasPath && w[this].m_waitingForPath {
            Self::withCurLocomotor(w, this, |loco, w| loco.setPhysicsOptions(w));
            if w[this].m_curLocomotor.is_some() && !Self::isParalysedByDeath(w, this) {
                return UPDATE_SLEEP_FOREVER;
            }
        }
        let requiresConstantCalling = Self::withCurLocomotor(w, this, |loco, w| {
            loco.setPhysicsOptions(w);
            let isDead = w[this].m_isAiDead && !loco.template(w).m_locomotorWorksWhenDead;
            let result = isDead || Self::drive(w, this, loco, &mut blocked);
            if !blocked && w[this].m_blockedFrames > 1 {
                w[this].m_blockedFrames = 1
            }
            // After our movement for the frame, update our AirborneTarget flag.
            let isAirborne = Object::getHeightAboveTerrain(w, me.idx()) as f64 > loco.template(w).m_airborneTargetingHeight as f64;
            w[me].setStatus(ObjectStatusTypes::OBJECT_STATUS_AIRBORNE_TARGET, isAirborne);
            w[this].m_curMaxBlockedSpeed = FAST_AS_POSSIBLE;
            result
        });
        let ai = &w[this];
        let rests = requiresConstantCalling == Some(false)
            && ai.m_locomotorGoalType == AIUpdateInterface_LocoGoalType::NONE
            && !ai.m_doFinalPosition
            && !ai.m_isBlocked;
        if rests { UPDATE_SLEEP_FOREVER } else { UPDATE_SLEEP_NONE }
    }
    fn isParalysedByDeath(w: &W, this: Ai) -> bool {
        w[this].m_isAiDead && !Self::getCurLocomotor(w, this).is_some_and(|loco| loco.template(w).m_locomotorWorksWhenDead)
    }
    /// The part of doLocomotor in which it goes somewhere: whether it has to be called in each step.
    fn drive(w: &mut W, this: Ai, loco: &mut Locomotor, blocked: &mut bool) -> bool {
        let me = w.me();
        let mySpeed = |w: &W, loco: &Locomotor| {
            let (speed, myMaxSpeed) = (w[this].m_desiredSpeed, loco.getMaxSpeedForCondition(w, damageState(w, me.idx())));
            if speed == FAST_AS_POSSIBLE || speed > myMaxSpeed { myMaxSpeed } else { speed }
        };
        let goal = w[this].m_locomotorGoalData;
        match w[this].m_locomotorGoalType {
            AIUpdateInterface_LocoGoalType::POSITION_EXPLICIT => {
                let speed = mySpeed(w, loco);
                loco.locoUpdate_moveTowardsPosition(w, &goal, 0.0, speed, blocked);
                w[this].m_doFinalPosition = false;
                true
            }
            AIUpdateInterface_LocoGoalType::POSITION_ON_PATH => {
                let Some(path) = Self::getPath(w, this) else { return true };
                let pos = *w[me].getPosition();
                let (onPathDistToGoal, goalPos) = if !Self::isDoingGroundMovement(w, this) {
                    // airborne locomotor.  Get the goal and distance direct to the goal, don't consider obstacles.
                    w[path].computeFlightDistToGoal(&pos)
                } else {
                    // Compute the actual goal position along the path to move towards.  Consider obstacles, and follow the intermediate path points.
                    let surfaces = w[Self::getLocomotorSet(w, this)].m_validLocomotorSurfaces as u32;
                    let point = Path::computePointOnPath(w, path, surfaces, &pos);
                    // layer is a possible bridge in the path.  Check & set the layer if applicable.
                    Pathfinder_updateLayer(w, point.layer);
                    (point.distAlongPath, point.posOnPath)
                };
                let mut speed = mySpeed(w, loco);
                let (slower, faster) = (eachStep(w, 0.95), eachStep(w, 1.05));
                let ai = &mut w[this];
                if *blocked && speed > ai.m_curMaxBlockedSpeed {
                    speed = ai.m_curMaxBlockedSpeed;
                    if ai.m_bumpSpeedLimit > speed {
                        ai.m_bumpSpeedLimit = speed
                    }
                    ai.m_bumpSpeedLimit *= slower;
                    speed = ai.m_bumpSpeedLimit
                } else {
                    *blocked = false;
                    if ai.m_bumpSpeedLimit < FAST_AS_POSSIBLE {
                        if ai.m_bumpSpeedLimit < speed * 0.2 {
                            ai.m_bumpSpeedLimit = speed * 0.2
                        }
                        ai.m_bumpSpeedLimit *= faster
                    }
                    if speed > ai.m_bumpSpeedLimit {
                        speed = ai.m_bumpSpeedLimit
                    }
                }
                let dist = onPathDistToGoal + w[this].m_pathExtraDistance;
                loco.locoUpdate_moveTowardsPosition(w, &goalPos, dist, speed, blocked);
                w[this].m_doFinalPosition = false;
                true
            }
            AIUpdateInterface_LocoGoalType::ANGLE => {
                loco.locoUpdate_moveTowardsAngle(w, goal.x);
                w[this].m_doFinalPosition = false;
                true
            }
            _ => loco.locoUpdate_maintainCurrentPosition(w),
        }
    }

    // ---- orders

    pub fn isAllowedToRespondToAiCommands(w: &W, this: Idx<AIUpdateInterface>, parms: &AICommandParms) -> bool {
        // the dead don't listen very well (unless they are seeking to feed on the brains of the living)
        if w[w.me()].isEffectivelyDead() {
            return false;
        }
        // We're catching the sleep mood here. AI Units that are asleep actually ignore all commands.
        let mood = AIUpdateInterface_getMoodMatrixValue(w, this);
        let isAsleep = mood & MoodMatrixParameters::MM_Controller_AI.0 as u32 != 0 && mood & MoodMatrixParameters::MM_Mood_Sleep.0 as u32 != 0;
        if isAsleep && parms.m_cmd != AICommandType::AICMD_MOVE_TO_POSITION_EVEN_IF_SLEEPING {
            return false;
        }
        !(parms.m_cmdSource == CommandSourceType::CMD_FROM_PLAYER && data::<AIUpdateModuleData>(w, this).m_forbidPlayerCommands)
    }

    pub fn aiDoCommand(w: &mut W, this: Ai, parms: &AICommandParms) {
        use AICommandType as C;
        if !AIInterface::isAllowedToRespondToAiCommands(w, this.idx(), parms) {
            return;
        }
        let (pos, obj, source) = (&parms.m_pos, parms.m_obj, parms.m_cmdSource);
        match parms.m_cmd {
            C::AICMD_MOVE_TO_POSITION | C::AICMD_MOVE_TO_POSITION_EVEN_IF_SLEEPING => Self::privateMoveToPosition(w, this, pos, source),
            C::AICMD_MOVE_TO_OBJECT => Self::privateMoveToObject(w, this, obj, source),
            C::AICMD_TIGHTEN_TO_POSITION => Self::privateToPosition(w, this, pos, source, AIStateType::AI_MOVE_AND_TIGHTEN),
            C::AICMD_MOVE_TO_POSITION_AND_EVACUATE => Self::privateToPosition(w, this, pos, source, AIStateType::AI_MOVE_AND_EVACUATE),
            C::AICMD_MOVE_TO_POSITION_AND_EVACUATE_AND_EXIT => Self::privateToPosition(w, this, pos, source, AIStateType::AI_MOVE_AND_EVACUATE_AND_EXIT),
            C::AICMD_IDLE => Self::privateIdle(w, this, source),
            C::AICMD_FOLLOW_PATH => Self::privateFollowPath(w, this, &parms.m_coords, obj, source, false),
            C::AICMD_FOLLOW_PATH_APPEND => Self::privateFollowPathAppend(w, this, pos, source),
            C::AICMD_FOLLOW_EXITPRODUCTION_PATH => Self::privateFollowPath(w, this, &parms.m_coords, obj, source, true),
            C::AICMD_ATTACK_OBJECT => Self::privateAttack(w, this, obj, parms.m_intValue, source, AIStateType::AI_ATTACK_OBJECT),
            C::AICMD_FORCE_ATTACK_OBJECT => Self::privateAttack(w, this, obj, parms.m_intValue, source, AIStateType::AI_FORCE_ATTACK_OBJECT),
            C::AICMD_ATTACK_POSITION => Self::privateAttackPosition(w, this, pos, parms.m_intValue, source),
            C::AICMD_ATTACKMOVE_TO_POSITION => Self::privateAttackMoveToPosition(w, this, pos, parms.m_intValue, source),
            C::AICMD_FACE_OBJECT => Self::privateToObject(w, this, obj, source, AIStateType::AI_FACE_OBJECT),
            C::AICMD_FACE_POSITION => Self::privateToPosition(w, this, pos, source, AIStateType::AI_FACE_POSITION),
            C::AICMD_ENTER => Self::privateToObject(w, this, obj, source, AIStateType::AI_ENTER),
            C::AICMD_DOCK => Self::privateToObject(w, this, obj, source, AIStateType::AI_DOCK),
            C::AICMD_HUNT => Self::privateState(w, this, source, AIStateType::AI_HUNT),
            C::AICMD_WANDER_IN_PLACE => Self::privateState(w, this, source, AIStateType::AI_WANDER_IN_PLACE),
            C::AICMD_BUSY => {
                AIStateMachine::clear(w, this);
                w[this].m_lastCommandSource = source;
                AIStateMachine::setState(w, this, AIStateType::AI_BUSY);
            }
            C::AICMD_MOVE_AWAY_FROM_UNIT => {
                let Some(unit) = obj else { return };
                let me = w.me().idx();
                let depth = parms.m_intValue;
                w.then(rank::ORDER, me, move |w| Self::privateMoveAwayFromUnit(w, unit, depth))
            }
            _ => notYet("this order to an AI"),
        }
    }

    /// An order as somebody gives it to himself or, in a deed, to another one.
    pub fn aiMoveToPosition(w: &mut W, this: Ai, pos: &Coord3D, source: CommandSourceType) {
        AIInterface::aiDoCommand(w, this, &AICommandParms { m_pos: *pos, ..AICommandParms::new(AICommandType::AICMD_MOVE_TO_POSITION, source) })
    }
    pub fn aiMoveToObject(w: &mut W, this: Ai, obj: Obj, source: CommandSourceType) {
        AIInterface::aiDoCommand(w, this, &AICommandParms { m_obj: Some(obj), ..AICommandParms::new(AICommandType::AICMD_MOVE_TO_OBJECT, source) })
    }
    pub fn aiIdle(w: &mut W, this: Ai, source: CommandSourceType) {
        AIInterface::aiDoCommand(w, this, &AICommandParms::new(AICommandType::AICMD_IDLE, source))
    }
    pub fn aiFollowPath(w: &mut W, this: Ai, path: Vec<Coord3D>, ignoreObject: Option<Obj>, source: CommandSourceType) {
        let order = AICommandParms::new(AICommandType::AICMD_FOLLOW_PATH, source);
        AIInterface::aiDoCommand(w, this, &AICommandParms { m_coords: path, m_obj: ignoreObject, ..order })
    }
    /// Out of a factory: nobody is in the way, and nobody waits.
    pub fn aiFollowExitProductionPath(w: &mut W, this: Ai, path: Vec<Coord3D>, ignoreObject: Option<Obj>, source: CommandSourceType) {
        let order = AICommandParms::new(AICommandType::AICMD_FOLLOW_EXITPRODUCTION_PATH, source);
        AIInterface::aiDoCommand(w, this, &AICommandParms { m_coords: path, m_obj: ignoreObject, ..order })
    }
    pub fn aiFollowPathAppend(w: &mut W, this: Ai, pos: &Coord3D, source: CommandSourceType) {
        AIInterface::aiDoCommand(w, this, &AICommandParms { m_pos: *pos, ..AICommandParms::new(AICommandType::AICMD_FOLLOW_PATH_APPEND, source) })
    }
    pub fn aiAttackObject(w: &mut W, this: Ai, victim: Obj, maxShotsToFire: i32, source: CommandSourceType) {
        let order = AICommandParms::new(AICommandType::AICMD_ATTACK_OBJECT, source);
        AIInterface::aiDoCommand(w, this, &AICommandParms { m_obj: Some(victim), m_intValue: maxShotsToFire, ..order })
    }
    pub fn aiForceAttackObject(w: &mut W, this: Ai, victim: Obj, maxShotsToFire: i32, source: CommandSourceType) {
        let order = AICommandParms::new(AICommandType::AICMD_FORCE_ATTACK_OBJECT, source);
        AIInterface::aiDoCommand(w, this, &AICommandParms { m_obj: Some(victim), m_intValue: maxShotsToFire, ..order })
    }
    pub fn aiAttackPosition(w: &mut W, this: Ai, pos: &Coord3D, maxShotsToFire: i32, source: CommandSourceType) {
        let order = AICommandParms::new(AICommandType::AICMD_ATTACK_POSITION, source);
        AIInterface::aiDoCommand(w, this, &AICommandParms { m_pos: *pos, m_intValue: maxShotsToFire, ..order })
    }
    pub fn aiAttackMoveToPosition(w: &mut W, this: Ai, pos: &Coord3D, maxShotsToFire: i32, source: CommandSourceType) {
        let order = AICommandParms::new(AICommandType::AICMD_ATTACKMOVE_TO_POSITION, source);
        AIInterface::aiDoCommand(w, this, &AICommandParms { m_pos: *pos, m_intValue: maxShotsToFire, ..order })
    }
    /// `unit` wants to pass.
    pub fn aiMoveAwayFromUnit(w: &mut W, this: Ai, unit: Obj, source: CommandSourceType) {
        AIInterface::aiDoCommand(w, this, &AICommandParms { m_obj: Some(unit), ..AICommandParms::new(AICommandType::AICMD_MOVE_AWAY_FROM_UNIT, source) })
    }

    pub fn setGoalPositionClipped(w: &mut W, this: Ai, pos: &Coord3D, cmdSource: CommandSourceType) {
        let mut tmp = *pos;
        if cmdSource == CommandSourceType::CMD_FROM_PLAYER {
            let me = w.me().idx();
            const HALF_A_PARTITION_CELL: Real = 40.0 * 0.5;
            let mut fudge = HALF_A_PARTITION_CELL;
            if Object::isKindOf(w, me, KindOfType::KINDOF_AIRCRAFT)
                && Object::isSignificantlyAboveTerrain(w, me)
                && let Some(loco) = Self::getCurLocomotor(w, this)
                && loco.m_preferredHeight > fudge
            {
                // aircraft must stay further away from the map edges, to prevent getting "lost"
                fudge = loco.m_preferredHeight
            }
            let mapRegion = TerrainLogic_getExtent(w);
            let within = |x: Real, lo: Real, hi: Real| {
                let x = if x < lo + fudge { lo + fudge } else { x };
                if x > hi - fudge { hi - fudge } else { x }
            };
            tmp.x = within(tmp.x, mapRegion.lo.x, mapRegion.hi.x);
            tmp.y = within(tmp.y, mapRegion.lo.y, mapRegion.hi.y)
        }
        AIStateMachine::setGoalPosition(w, this, &tmp)
    }
    fn setNotBlocked(w: &mut W, this: Ai) {
        w[this].m_isBlocked = false;
        w[this].setUnblocked()
    }
    fn privateMoveToPosition(w: &mut W, this: Ai, pos: &Coord3D, cmdSource: CommandSourceType) {
        if !Object::isMobile(w, w.me().idx()) {
            return;
        }
        if !AIInterface::isIdle(w, this.idx()) && cmdSource == CommandSourceType::CMD_FROM_AI {
            // Our state could be the source of this command, so move for 20 seconds.
            Self::setGoalPositionClipped(w, this, pos, cmdSource);
            Self::setNotBlocked(w, this);
            let time = frames(w, LOGICFRAMES_PER_SECOND * 20);
            AIStateMachine::setTemporaryState(w, this, AIStateType::AI_MOVE_TO, time);
        } else {
            Self::privateToPosition(w, this, pos, cmdSource, AIStateType::AI_MOVE_TO)
        }
    }
    /// What most orders to a place have in common.
    fn privateToPosition(w: &mut W, this: Ai, pos: &Coord3D, cmdSource: CommandSourceType, state: AIStateType) {
        if !Object::isMobile(w, w.me().idx()) {
            return;
        }
        AIStateMachine::clear(w, this);
        Self::setGoalPositionClipped(w, this, pos, cmdSource);
        Self::setNotBlocked(w, this);
        w[this].m_lastCommandSource = cmdSource;
        AIStateMachine::setState(w, this, state);
    }
    fn privateToObject(w: &mut W, this: Ai, obj: Option<Obj>, cmdSource: CommandSourceType, state: AIStateType) {
        if !Object::isMobile(w, w.me().idx()) {
            return;
        }
        AIStateMachine::clear(w, this);
        AIStateMachine::setGoalObject(w, this, obj);
        Self::setNotBlocked(w, this);
        w[this].m_lastCommandSource = cmdSource;
        AIStateMachine::setState(w, this, state);
    }
    fn privateState(w: &mut W, this: Ai, cmdSource: CommandSourceType, state: AIStateType) {
        let me = w.me().idx();
        if !Object::isMobile(w, me) || Object::isKindOf(w, me, KindOfType::KINDOF_PROJECTILE) {
            return;
        }
        AIStateMachine::clear(w, this);
        w[this].m_lastCommandSource = cmdSource;
        AIStateMachine::setState(w, this, state);
    }
    fn privateMoveToObject(w: &mut W, this: Ai, obj: Option<Obj>, cmdSource: CommandSourceType) {
        if !w[this].m_isAiDead {
            Self::privateToObject(w, this, obj, cmdSource, AIStateType::AI_MOVE_TO)
        }
    }
    fn privateIdle(w: &mut W, this: Ai, cmdSource: CommandSourceType) {
        let me = w.me();
        if Object::isKindOf(w, me.idx(), KindOfType::KINDOF_PROJECTILE) {
            return;
        }
        AIStateMachine::clear(w, this);
        AIStateMachine::setState(w, this, AIStateType::AI_IDLE);
        w[this].m_lastCommandSource = cmdSource;
        if let Some(contain) = w[me].m_contain {
            for rider in w[contain].m_containList.clone() {
                w.tell(rank::ORDER, rider, move |w| {
                    if let Some(ai) = w[w.me()].m_ai.map(|ai| w.mine(ai)) {
                        Self::aiIdle(w, ai, cmdSource)
                    }
                })
            }
        }
    }
    fn privateFollowPath(w: &mut W, this: Ai, path: &[Coord3D], ignoreObject: Option<Obj>, cmdSource: CommandSourceType, exitProduction: bool) {
        if !Object::isMobile(w, w.me().idx()) {
            return;
        }
        AIStateMachine::clear(w, this);
        if let Some(goal) = path.last() {
            AIStateMachine::setGoalPosition(w, this, goal)
        }
        let states = AIStateMachine::states(w, this);
        w[states].m_goalPath = path.to_vec();
        w[this].m_lastCommandSource = cmdSource;
        w[this].m_ignoreObstacleID = ignoreObject.map_or(ObjectID::INVALID_ID, |it| w.getID(it));
        AIStateMachine::setState(w, this, if exitProduction { AIStateType::AI_FOLLOW_EXITPRODUCTION_PATH } else { AIStateType::AI_FOLLOW_PATH });
    }
    fn privateFollowPathAppend(w: &mut W, this: Ai, pos: &Coord3D, cmdSource: CommandSourceType) {
        // We're adding a dynamic waypoint!
        let effectivelyMoving = Self::isMoving(w, this.idx()) || w[this].m_waitingForPath;
        let states = AIStateMachine::states(w, this);
        if w[this].isInState(AIStateType::AI_FOLLOW_PATH) && !w[states].m_goalPath.is_empty() && effectivelyMoving {
            // We already have a path, so simply add the point to the end of it!
            if w[states].m_goalPath.last() != Some(pos) {
                w[states].m_goalPath.push(*pos)
            }
        } else if effectivelyMoving {
            // Our unit is moving to a point already so simply add our waypoint after that point and convert it to a waypoint command!
            let first = w[this].m_stateMachine.m_goalPosition;
            Self::privateFollowPath(w, this, &[first, *pos], None, cmdSource, false)
        } else {
            // Hopefully we're idle or doing something that doesn't require movement.
            Self::privateFollowPath(w, this, &[*pos], None, cmdSource, false)
        }
    }

    fn setMaxShotCount(w: &mut W, maxShotsToFire: i32) {
        if let Some(weapon) = w[w.me()].getCurrentWeapon() {
            let weapon = w.mine(weapon);
            w[weapon].m_maxShotCount = maxShotsToFire
        }
    }
    fn privateAttack(w: &mut W, this: Ai, victim: Option<Obj>, maxShotsToFire: i32, cmdSource: CommandSourceType, state: AIStateType) {
        // Hard to kill em if they're already dead.  jba
        let Some(victim) = victim else { return };
        AIStateMachine::clear(w, this);
        AIStateMachine::setGoalObject(w, this, Some(victim));
        w[this].m_lastCommandSource = cmdSource;
        AIStateMachine::setState(w, this, state);
        // do this after setting it as the current state, as the max-shots-to-fire is reset in AttackState::onEnter()
        Self::setMaxShotCount(w, maxShotsToFire)
    }
    fn privateAttackPosition(w: &mut W, this: Ai, pos: &Coord3D, maxShotsToFire: i32, cmdSource: CommandSourceType) {
        AIStateMachine::clear(w, this);
        Self::destroyPath(w, this);
        Self::setGoalPositionClipped(w, this, pos, cmdSource);
        w[this].m_lastCommandSource = cmdSource;
        AIStateMachine::setState(w, this, AIStateType::AI_ATTACK_POSITION);
        // If we are attacking a location, we need to be able to move up to it properly.
        // When this isn't set, the move aborts before getting into firing range, thus deadlocks.
        AIStateMachine::setGoalObject(w, this, None);
        Self::setMaxShotCount(w, maxShotsToFire)
    }
    fn privateAttackMoveToPosition(w: &mut W, this: Ai, pos: &Coord3D, maxShotsToFire: i32, cmdSource: CommandSourceType) {
        if w[this].m_isAiDead || !Object::isMobile(w, w.me().idx()) {
            return;
        }
        AIStateMachine::clear(w, this);
        Self::setGoalPositionClipped(w, this, pos, cmdSource);
        w[this].m_lastCommandSource = cmdSource;
        AIStateMachine::setState(w, this, AIStateType::AI_ATTACK_MOVE_TO);
        Self::setMaxShotCount(w, maxShotsToFire)
    }
    /// He looks at the ways of both, so it is a deed.
    fn privateMoveAwayFromUnit(w: &mut Now, unit: Obj, depth: i32) {
        let me = w.me();
        let Some(this) = w[me].m_ai.map(|ai| w.mine(ai)) else { return };
        if w[this].m_isAiDead || !Object::isMobile(w, me.idx()) || !AIInterface::isAllowedToMoveAwayFromUnit(w, this.idx()) {
            return;
        }
        let id = w.getID(unit);
        let states = AIStateMachine::states(w, this);
        if w[states].m_temporaryState == AIStateType::AI_MOVE_OUT_OF_THE_WAY.0 as u32 && (w[this].m_moveOutOfWay1 == id || w[this].m_moveOutOfWay2 == id) {
            if w[this].m_isBlocked {
                let time = frames(w, LOGICFRAMES_PER_SECOND * 2); // cheat for 2 seconds.
                Self::setIgnoreCollisionTime(w, this, time)
            }
            return;
        }
        w[this].m_moveOutOfWay2 = w[this].m_moveOutOfWay1;
        w[this].m_moveOutOfWay1 = id;
        let pathOf = |w: &Now, it: Obj| w[it].m_ai.and_then(|ai| if w[ai].m_hasPath { w[ai].m_path } else { None });
        let obj2 = w.findObjectByID(w[this].m_moveOutOfWay2);
        let path2 = obj2.and_then(|it| pathOf(w, it));
        let Some(unitPath) = pathOf(w, unit) else { return };
        let mut newPath = Pathfinder_getMoveAwayFromPath(w, unit, unitPath, obj2, path2);
        if newPath.is_none() && !w[this].m_canPathThroughUnits {
            w[this].setCanPathThroughUnits(true);
            newPath = Pathfinder_getMoveAwayFromPath(w, unit, unitPath, obj2, path2)
        }
        if newPath.is_some() {
            Self::friend_setPath(w, this, newPath);
            Self::wakeUpNow(w, this);
            let time = frames(w, 10 * LOGICFRAMES_PER_SECOND);
            AIStateMachine::setTemporaryState(w, this, AIStateType::AI_MOVE_OUT_OF_THE_WAY, time);
            // If I don't collide with things, I don't need to tell them to get out of the way
            if w[this].m_hasPath && !Object::isKindOf(w, me.idx(), KindOfType::KINDOF_NO_COLLIDE) {
                Pathfinder_moveAllies(w, depth + 1)
            }
        }
    }
}
