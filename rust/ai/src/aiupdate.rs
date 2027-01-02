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
use math::basetype::{Coord2D, Coord3D, PI, RTS, sqr};
use math::trig::{Sqrt, normalizeAngle};
use math::wwmath::WWMath;
use members::members;
use moving::{LocomotorMembers, LocomotorSetMembers, PathMembers};
use object::{INVALID_STATE_ID, *};
use weapons::{ObjectWeapons, WeaponMembers};
use world::notYet;

/// Macro mode: so many steps long steps cost whoever docks, each time that he asks for a way
const WAITED: u32 = 4;

/// How high somebody is who glides along his way in macro mode
#[derive(Clone, Copy, PartialEq)]
pub enum Height {
    Ground,
    /// As high as the points of his way: a plane that takes off or lands
    OfTheWay,
    /// So far above the ground
    Above(Real),
}

pub fn damageState(w: &W, obj: Obj) -> BodyDamageType {
    Object::getActiveBody(w, obj).map_or(BodyDamageType::BODY_PRISTINE, |body| w[body].m_curDamageState)
}

/// The special power to which its weapon belongs, which fires it when its time has come
fn powerThatArms(w: &W, it: Obj) -> Option<SpecialPowerTemplateRef> {
    let attacks = |ocl: &ObjectCreationListRef| {
        ocl.is_some() && rules(w).TheObjectCreationListStore[*ocl].m_nuggets.iter().any(|nugget| matches!(nugget, ObjectCreationNugget::Attack(_)))
    };
    if !Object::isKindOf(w, it, KindOfType::KINDOF_STRUCTURE) {
        return None;
    }
    let mut powers =
        w[it].m_behaviors.iter().filter(|module| module.class() == classes::OCL_SPECIAL_POWER).map(|module| data::<OCLSpecialPowerModuleData>(w, *module));
    powers.find(|it| attacks(&it.m_defaultOCL) || it.m_upgradeOCL.iter().any(|upgrade| attacks(&upgrade.m_ocl))).map(|it| it.m_specialPowerTemplate)
}

/// What somebody else is told or does on a word: it reaches him when all have had their turn. All orders are deeds, since some of them look at the ways of others.
pub fn tellAI(w: &mut W, whom: Obj, does: impl FnOnce(&mut W, Ai) + Send + 'static) {
    w.then(rank::ORDER, whom, move |w| {
        let mut w = w.be(whom);
        if let Some(ai) = w[whom].m_ai.map(|ai| w.mine(ai)) {
            does(&mut w, ai)
        }
    })
}

#[members]
impl AIUpdateInterface {
    const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| Self::constructor(w, own(this))),
        destructor: Some(|w, this| Self::destructor(w, own(this))),
        // Of his states only this one has something outside that somebody else waits for.
        onEnd: Some(|w, this| {
            let Some(me) = w.owner::<_, Object>(this) else { return };
            let mut w = w.be(me);
            let this = w.mine(own::<Self>(this));
            crate::aidock::halt(&mut w, this)
        }),
        onObjectCreated: Some(|w, this| Self::onObjectCreated(w, own(this))),
        loadPostProcess: Some(|w, this| Self::loadPostProcess(w, own(this))),
        update: Some(|w, this| {
            let this = this.cast();
            let lay = Self::liesStill(w, this);
            let sleep = Self::update(w, this);
            // This turn has left him as he was, and so would each further one. In the first one after his death he still has to forget where he was going or turning.
            if lay && Self::liesStill(w, this) { w.dozes(UPDATE_SLEEP_FOREVER) } else { sleep }
        }),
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
        isTemporarilyPreventingAimSuccess: |_, _| false,
        getSneakyTargetingOffset: |_, _| None,
        isDoingGroundMovement: |w, this| Self::rollsOrWalks(w, this),
        setLocomotorGoalNone: |w, this| w[this].setLocomotorGoalNone(),
        notifyVictimIsDead: |_, _| {},
    };

    // ---- it comes and goes

    /// The rows that belong to it, so that nobody has to make one in his turn: what its states remember, an attack, its way and its locomotors.
    fn constructor(w: &mut Now, this: Idx<AIUpdateInterface>) {
        let Some(me) = w.owner::<_, Object>(this) else { return };
        let (attack, states) = (w.add(AIAttackState::default(), me), w.add(AIStates::default(), me));
        let (path, set) = (w.add(Path::newInstance(), me), w.add(LocomotorSet::default(), me));
        let isRider = Object::isKindOf(w, me, KindOfType::KINDOF_PORTABLE_STRUCTURE) && Object::isKindOf(w, me, KindOfType::KINDOF_CAN_ATTACK);
        w[attack].m_canApproach = !Object::isKindOf(w, me, KindOfType::KINDOF_IMMOBILE) && !isRider;
        let ai = &mut w[this];
        ai.m_stateMachine.m_defaultStateID = AIStateType::AI_IDLE.0 as u32;
        (ai.m_attackState, ai.m_states, ai.m_path, ai.m_locomotorSet) = (Some(attack), Some(states), Some(path), Some(set));
        TurretAI::makeAll(w, me, this);
        // A constructor of the C++ calls its own class's virtual functions, not those of the classes that inherit from it.
        let mut w = w.be(me);
        let this = w.mine(this);
        Self::chooseLocomotorSet(&mut w, this, LocomotorSetType::LOCOMOTORSET_NORMAL);
        // Not in the frame in which it is made
        setWakeFrame(&mut w, this, UPDATE_SLEEP_NONE)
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
        if w.isExact() {
            // The machines of three states that attack on their way begin idle too, each with a random number: AIAttackMoveToState, AIAttackFollowWaypointPathState for one and for a team.
            let delay = frames(&w, LOGICFRAMES_PER_SECOND * 2) as i32;
            (0..3).for_each(|_| _ = w.int(0, delay))
        }
        AIStateMachine::initDefaultState(&mut w, this);
    }

    /// A saved game has been loaded, and all are there.
    fn loadPostProcess(w: &mut Now, this: Idx<AIUpdateInterface>) {
        let Some(me) = w.owner::<_, Object>(this) else { return };
        let mut w = w.be(me);
        let this = w.mine(this);
        if w[this].m_fixLocoInPostProcess && w[this].m_curLocomotorSet != LocomotorSetType::LOCOMOTORSET_INVALID {
            w[this].m_fixLocoInPostProcess = false;
            let set = std::mem::replace(&mut w[this].m_curLocomotorSet, LocomotorSetType::LOCOMOTORSET_INVALID);
            AIInterface::chooseLocomotorSet(&mut w, this, set);
        }
        Self::tellSurfaces(&mut w, this);
        let states = AIStateMachine::states(&w, this);
        w[this].m_isMovingOutOfTheWay = w[states].m_temporaryState == AIStateType::AI_MOVE_OUT_OF_THE_WAY.0 as u32;
        // The cells that it stands on and goes to are taken anew.
        let (pos, layer) = (*w[me].getPosition(), w[me].m_layer);
        let goalCell = w[this].m_pathfindGoalCell;
        if !Self::isMoving(&w, this.idx()) {
            (w[this].m_pathfindGoalCell.x, w[this].m_pathfindGoalCell.y) = (-1, -1);
            Pathfinder_updateGoal(&mut w, &pos, layer);
            (w[this].m_pathfindCurCell.x, w[this].m_pathfindCurCell.y) = (-1, -1);
            Pathfinder_updatePos(&mut w, &pos)
        } else if goalCell.x >= 0 && goalCell.y >= 0 {
            let middle = |cell: i32| cell as Real * PATHFIND_CELL_SIZE_F + PATHFIND_CELL_SIZE_F * 0.5;
            (w[this].m_pathfindGoalCell.x, w[this].m_pathfindGoalCell.y) = (-1, -1);
            Pathfinder_updateGoal(&mut w, &Coord3D { x: middle(goalCell.x), y: middle(goalCell.y), z: 0.0 }, layer)
        }
        // The queue of the pathfinder is not saved. In the original a unit that waits for its path gets none after loading.
        if w[this].m_waitingForPath && w[this].m_queueForPathFrame == 0 {
            Pathfinder_queueForPath(&mut w)
        }
        if let Some(attack) = w[this].m_attackState {
            let attack = w.mine(attack);
            AIAttackState::loadPostProcess(&mut w, attack)
        }
        crate::aiguard::loadPostProcess(&mut w, this)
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
        Self::tellSurfaces(w, this);
        true
    }
    /// What others can see of its locomotors
    fn tellSurfaces(w: &mut W, this: Ai) {
        let all = w[Self::getLocomotorSet(w, this)].m_validLocomotorSurfaces as u32;
        let current = Self::getCurLocomotor(w, this).map_or(0, |loco| loco.template(w).m_surfaces);
        (w[this].m_surfaces, w[this].m_curSurfaces) = (all, current)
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
        Self::tellSurfaces(w, this);
        // turn off precision-z-pos anytime the loco changes, just in case, since it should only be enabled in very special cases. ditto for no-slow-down, and for ultra-accuracy.
        if let Some(loco) = newLoco.and_then(|at| w[set].m_locomotors.get_mut(at as usize)) {
            for flag in [Locomotor_LocoFlag::PRECISE_Z_POS, Locomotor_LocoFlag::NO_SLOW_DOWN_AS_APPROACHING_DEST, Locomotor_LocoFlag::ULTRA_ACCURATE] {
                loco.setFlag(flag, false)
            }
        }
    }

    // ---- questions

    /// Of anybody
    pub fn isDoingGroundMovement(w: &W, this: impl Into<Idx<AIUpdateInterface>>) -> bool {
        AIInterface::isDoingGroundMovement(w, this.into())
    }
    /// By its locomotors, which is how most of them say it
    pub fn rollsOrWalks(w: &W, this: Idx<AIUpdateInterface>) -> bool {
        const AIR: u32 = LocomotorSurfaceType::LOCOMOTORSURFACE_AIR.0 as u32;
        let Some(it) = w.owner::<_, Object>(this) else { return false };
        // an unmanned helicopter gets grounded, eventually.
        if !RTS::GENERALS() && w[it].isDisabledByType(DisabledType::DISABLED_UNMANNED) && Object::isKindOf(w, it, KindOfType::KINDOF_PRODUCED_AT_HELIPAD) {
            return true;
        }
        // Cur loco is air, so not ground. And we may be held, so not moving on ground.
        let ai = &w[this];
        if ai.m_surfaces == AIR || ai.m_curLocomotor.is_none() || ai.m_curSurfaces & AIR != 0 || w[it].isDisabledByType(DisabledType::DISABLED_HELD) {
            return false;
        }
        // if we're airborne and "allowed to fall", we are probably deliberately in midair due to rappel or accident...
        let mayFall = |physics: Idx<PhysicsBehavior>| w[physics].getFlag(PhysicsBehavior_PhysicsFlagsType::ALLOW_TO_FALL);
        // After all exceptions, we must be doing ground movement.
        !(w[it].m_physics.is_some_and(mayFall) && Object::isAboveTerrain(w, it))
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
        if w.isExact() && w[this].m_hasPath {
            Pathfinder_wayChanges(w, None)
        }
        Self::dropPath(w, this)
    }
    fn dropPath(w: &mut W, this: Ai) {
        if let Some(path) = Self::getPath(w, this) {
            w[path].reset()
        }
        let ai = &mut w[this];
        (ai.m_hasPath, ai.m_waitingForPath, ai.m_isAttackPath) = (false, false, false);
        AIInterface::setLocomotorGoalNone(w, this)
    }
    /// This is used by the jetai to set a specific path.
    pub fn friend_setPath(w: &mut W, this: Ai, path: Option<Path>) {
        if w.isExact() {
            Pathfinder_wayChanges(w, path.as_ref())
        }
        Self::dropPath(w, this);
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
        // It wakes him up, and never lets him sleep longer: on his old way he goes on.
        if frames >= UPDATE_SLEEP_NONE && !w[this].m_isInUpdate && w.nextCallFrame(this) > w.getFrame() + frames {
            w.awaken(this, w.getFrame() + frames)
        }
        w[this].m_queueForPathFrame = if frames != 0 { w.getFrame() + frames } else { 0 }
    }
    pub fn setIgnoreCollisionTime(w: &mut W, this: Ai, frames: u32) {
        w[this].m_ignoreCollisionsUntil = w.getFrame() + frames
    }
    /// Requesting path very quickly.  Can cause a spin. In macro mode: in the step after that in which it got its last way, and it has not gone anywhere on it. A worker who stands at pile and depot at once waits so in each round.
    fn isTooSoon(w: &W, this: Ai) -> bool {
        let ai = &w[this];
        // In steps and not in time: what lies between two ways is a number of states, a step each.
        ai.m_pathTimestamp > w.getFrame().wrapping_sub(frames(w, 3).clamp(2, 3)) && !(w.isMacro() && ai.m_glidedIn > ai.m_pathTimestamp)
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
            // In macro mode it has been waiting for some steps already: from the end of one way to the next there are as many states, a step each.
            let wait = if w.isMacro() { second.saturating_sub(WAITED).max(1) } else { second };
            Self::setQueueForPathTime(w, this, wait);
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
            if !RTS::GENERALS() {
                w[this].setLocomotorGoalNone()
            }
            return;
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
            let radius = w[me].m_visionRange + rules(w).TheAIData.m_repulsedDistance;
            let path = Pathfinder_findSafePath(w, set, &from, &pos1, &pos2, radius);
            return Self::friend_setPath(w, this, path);
        }
        if w[this].m_isApproachPath && !Self::isDoingGroundMovement(w, this) {
            w[this].m_isApproachPath = false
        }
        if w[this].m_isApproachPath {
            Self::destroyPath(w, this);
            let (mut goal, blocked) = (w[this].m_requestedDestination, w[this].m_isBlockedAndStuck);
            let ignore = Pathfinder_ignoredObstacleID(w);
            let path = Pathfinder_findClosestPath(w, set, &from, &mut goal, blocked, 0.2, false, ignore);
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
        let mut destination = w[this].m_requestedDestination;
        Self::computePath(w, this, &mut destination);
        w[this].m_requestedDestination = destination;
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

    /// Invoke the pathfinder to compute a path to the desired location. Where no way leads there `closest` is moved to where one does.
    fn computePath(w: &mut W, this: Ai, closest: &mut Coord3D) -> bool {
        let destination = &closest.clone();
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
        Pathfinder_setIgnoreObstacleID(w, ignore);
        // sanity check - if destination cell is invalid, don't bother pathing
        let surfaces = w[set].m_validLocomotorSurfaces as u32;
        if w.isExact() && !w[this].m_isFinalGoal && Pathfinder_isLinePassable(w, me.idx(), surfaces, layer, &pos, destination, false, true, ignore) {
            return Self::computeQuickPath(w, this, destination);
        }
        let destinationLayer = TerrainLogic_getLayerForDestination(w, destination);
        let isCrusher = Object::getTemplate(w, me.idx()).m_crusherLevel > 0;
        let isStuck = w[this].m_isBlockedAndStuck;
        let mut theNewPath = if !Pathfinder_validMovementPosition(w, isCrusher, destinationLayer, surfaces, destination, ignore) {
            None
        } else if isStuck {
            Pathfinder_patchPath(w, set, isStuck, ignore)
        } else {
            // compute a ground-based path
            Pathfinder_findPath(w, set, &pos, destination, ignore)
        };
        if theNewPath.is_none() && !w[this].m_hasPath {
            theNewPath = Pathfinder_findClosestPath(w, set, &pos, closest, isStuck, 0.0, false, ignore)
        }
        Pathfinder_setIgnoreObstacleID(w, ObjectID::INVALID_ID);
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
    /// Hover adjusts, wings adjusts, thrust doesn't adjust.
    fn isAircraftThatAdjustsDestination(w: &W, this: Ai) -> bool {
        let appearance = Self::getCurLocomotor(w, this).map(|loco| loco.template(w).m_appearance);
        matches!(appearance, Some(LocomotorAppearance::LOCO_HOVER | LocomotorAppearance::LOCO_WINGS))
    }
    /// A way to where he can shoot at the victim, or at the place. None when he can do so already.
    fn computeAttackPath(w: &mut W, this: Ai, victim: Option<Obj>, victimPos: &Coord3D) -> bool {
        let (me, set) = (w.me(), Self::getLocomotorSet(w, this));
        let source = me.idx();
        let pos = *w[me].getPosition();
        // See if it has been too soon.
        if w[this].m_pathTimestamp >= w.getFrame().wrapping_sub(frames(w, 2)) && w[this].m_hasPath && w[this].m_isBlockedAndStuck {
            let wait = frames(w, 2 * LOGICFRAMES_PER_SECOND);
            Self::setIgnoreCollisionTime(w, this, wait);
            w[this].setUnblocked();
            w[this].m_isBlocked = false;
            return true;
        }
        // Note - if a truck happens to pop into the air and gets a move to command, it still needs to pathfind.  So only skip pathfinding for airborne things that can fly... jba.
        let landBound = w[set].m_validLocomotorSurfaces & LocomotorSurfaceType::LOCOMOTORSURFACE_AIR.0 == 0;
        let Some(weapon) = w[me].getCurrentWeapon() else { return false };
        let target = victim.map_or(Target::Pos(*victimPos), Target::Object);

        // is our weapon within attack range? if so, just return TRUE with no path.
        if Weapon::isTargetWithinAttackRange(w, weapon, source, target) && !(Self::isDoingGroundMovement(w, this) && crate::aistates::isViewBlocked(w, target))
        {
            Self::destroyPath(w, this);
            return true;
        }
        if Weapon::isContactWeapon(w, weapon) {
            return Self::computeContactPath(w, this, victimPos);
        }

        let mut localVictimPos = match victim {
            Some(victim)
                if Object::isKindOf(w, victim, KindOfType::KINDOF_BRIDGE)
                    && let Some([one, two]) = TerrainLogic_getBridgeAttackPoints(w, victim) =>
            {
                let to = |pos: &Coord3D| getDistanceSquaredToPos(w, source, pos, DistanceCalculationType::FROM_BOUNDINGSPHERE_3D);
                if to(&two) < to(&one) { two } else { one }
            }
            _ => target.pos(w),
        };
        let victimLayer = victim.map_or(PathfindLayerEnum::LAYER_GROUND, |victim| w[victim].m_layer);
        localVictimPos.z = TerrainLogic_getLayerHeight(w, localVictimPos.x, localVictimPos.y, victimLayer);
        let target = victim.map_or(Target::Pos(localVictimPos), Target::Object);

        if Object::isAboveTerrain(w, source) && !landBound {
            // for now, airborne objects don't pathfind: build a trivial one-node path containing destination
            let (mut to, isInRange) = Weapon::computeApproachTarget(w, weapon, source, target, 0.0);
            if isInRange && Self::isAircraftThatAdjustsDestination(w, this) {
                // A fault of the original: who attacks a place on the ground takes the first free one near `to`, whether he reaches his goal from there or not.
                let goal = if w.isOptimized() { localVictimPos } else { to };
                Pathfinder_adjustTargetDestination(w, victim, &goal, weapon, &mut to);
            }
            // First, see if our path already goes to the destination.
            if let Some(path) = Self::getPath(w, this)
                && let Some(close) = w[path].getNextOptimized(0)
                && w[path].getNextOptimized(close).is_none()
            {
                let end = w[path].m_nodes[close as usize].m_pos;
                if sqr(to.x - end.x) + sqr(to.y - end.y) < 0.25 {
                    return true;
                }
            }
            let mut path = Path::newInstance();
            path.prependNode(&to, PathfindLayerEnum::LAYER_GROUND);
            path.prependNode(&Coord3D { z: to.z, ..pos }, PathfindLayerEnum::LAYER_GROUND);
            path.setNextOptimized(0, Some(1));
            Self::friend_setPath(w, this, Some(path))
        } else {
            let ignore = w[this].m_ignoreObstacleID;
            Pathfinder_setIgnoreObstacleID(w, ignore);
            // compute a ground-based path
            let way = if w.isOptimized() { w.timed("largeAttackPath", |w| Large_findAttackPath(w, set, &pos, victim, &localVictimPos, weapon)) } else { None };
            let path = match way {
                Some(LargeAttackWay::Way(path)) => Some(path),
                Some(LargeAttackWay::NoWay) => None,
                Some(LargeAttackWay::Stays) => {
                    // All places near the victim are taken. It waits where it is, and asks again after a while.
                    Self::destroyPath(w, this);
                    w[this].m_pathTimestamp = w.getFrame();
                    w[this].setUnblocked();
                    return true;
                }
                None => Pathfinder_findAttackPath(w, set, &pos, victim, &localVictimPos, weapon, ignore),
            };
            Self::friend_setPath(w, this, path);
            if let Some((mut goal, _)) = Self::endOfPath(w, this) {
                if !RTS::GENERALS() && !Weapon::isGoalPosWithinAttackRange(w, weapon, source, &goal, target) {
                    // We didn't actually find a path we can attack from. If the move is a short distance, just do a find closest path to our current position.  This will unstack us if we are on top of another unit. jba.
                    if (goal - pos).length() < 3.0 * PATHFIND_CELL_SIZE_F {
                        let mut to = pos;
                        Self::destroyPath(w, this);
                        Pathfinder_adjustDestination(w, set, &mut to, None);
                        let path = Pathfinder_findClosestPath(w, set, &pos, &mut to, false, 0.2, true, ignore);
                        Self::friend_setPath(w, this, path)
                    }
                    let Some((end, _)) = Self::endOfPath(w, this) else { return false };
                    goal = end
                }
                if !RTS::GENERALS() {
                    let layer = TerrainLogic_getLayerForDestination(w, &goal);
                    Pathfinder_updateGoal(w, &goal, layer)
                }
                // If I don't collide with things, I don't need to tell them to get out of the way
                if w[Self::pathRow(w, this)].m_blockedByAlly && !Object::isKindOf(w, source, KindOfType::KINDOF_NO_COLLIDE) {
                    Pathfinder_moveAllies(w, 1)
                }
            }
            Pathfinder_setIgnoreObstacleID(w, ObjectID::INVALID_ID)
        }
        // timestamp when the path was created
        w[this].m_pathTimestamp = w.getFrame();
        w[this].setUnblocked();
        w[this].m_hasPath
    }
    /// Weapon is basically a contact weapon, like a car bomb.  The approach target logic has been modified to let it approach the object, so just approach the target position. jba.
    fn computeContactPath(w: &mut W, this: Ai, victimPos: &Coord3D) -> bool {
        Self::destroyPath(w, this);
        Self::withCurLocomotor(w, this, |loco, _| loco.setFlag(Locomotor_LocoFlag::NO_SLOW_DOWN_AS_APPROACHING_DEST, true));
        let ok = Self::computePath(w, this, &mut victimPos.clone());
        let Some((mut end, _)) = Self::endOfPath(w, this) else { return false };
        let near = PATHFIND_CELL_SIZE_F * if RTS::GENERALS() { 2.0 } else { 3.0 };
        if sqr(victimPos.x - end.x) + sqr(victimPos.y - end.y) < sqr(near) {
            // jam in the coordinates of the target.
            let (path, layer) = (Self::pathRow(w, this), TerrainLogic_getLayerForDestination(w, victimPos));
            w[path].updateLastNode(victimPos, layer);
            end = *victimPos
        }
        let pos = *w[w.me()].getPosition();
        if sqr(pos.x - end.x) + sqr(pos.y - end.y) < sqr(PATHFIND_CELL_SIZE_F) {
            // Very short path - we can't get to the goal.
            Self::destroyPath(w, this);
            return false;
        }
        ok
    }

    // ---- its turn

    pub fn wakeUpNow(w: &mut W, this: Ai) {
        if !w[this].m_isInUpdate {
            w.awaken(this, w.getFrame() + UPDATE_SLEEP_NONE)
        }
    }
    /// Start moving along the waypoint path in the queue
    pub fn executeWaypointQueue(w: &mut Now, object: Obj) {
        // the dead don't listen very well
        if let Some(this) = w[object].m_ai
            && !w[this].m_isAiDead
            && w[this].m_waypointCount > 0
        {
            (w[this].m_waypointIndex, w[this].m_executingWaypointQueue) = (0, true)
        }
    }
    pub fn resetNextMoodCheckTime(w: &mut W, this: Ai) {
        w[this].m_nextMoodCheckTime = w.getFrame() + rules(w).TheAIData.m_forceIdleFramesCount;
        w[this].m_randomlyOffsetMoodCheck = true
    }
    pub fn setCurrentVictim(w: &mut W, this: Ai, nemesis: Option<Obj>) {
        if nemesis.is_none()
            && let Some(target) = w.findObjectByID(w[this].m_currentVictimID)
            && w[target].m_ai.is_some_and(|ai| AIInterface::countsTargeters(w, ai))
        {
            let me = w.getID(w.me().idx());
            tellAI(w, target, move |w, ai| AIInterface::addTargeter(w, ai, me, false))
        }
        // we don't add a targeter here, since we usually want to defer that until we are actually aiming (as opposed to, say, approaching) the victim.
        w[this].m_currentVictimID = nemesis.map_or(ObjectID::INVALID_ID, |it| w.getID(it))
    }
    pub fn markAsDead(w: &mut W, this: Ai) {
        w[this].m_isAiDead = true;
        Object::markEffectivelyDead(w, true);
        Self::wakeUpNow(w, this) // wake us up immediately so that our anim plays promptly!
    }

    /// The "main loop" of the AI subsystem
    pub fn update(w: &mut W, this: Ai) -> SleepTime {
        let me = w.me();
        w[this].m_isInUpdate = true;
        if haveScriptsLooked(w) {
            w[this].m_completedWaypoint = WaypointID::INVALID_WAYPOINT_ID
        }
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
            w[this].m_ignoreObstacleID = ObjectID::INVALID_ID;
            if w.isMacro()
                && w[this].m_glidedIn + 2 >= w.getFrame()
                && let Some(physics) = w[me].m_physics
            {
                let physics = w.mine(physics);
                w[physics].m_vel = Coord3D::default()
            }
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

    /// A repair, by the rules Original too, since nobody can play on without it (docs/repairs.md). In a mission, who follows the way of a script and has stood blocked on one spot for a minute
    /// goes through whoever bars it. The original has a way out after a second (`blockedBy`), but `processCollision` begins that second anew as long as somebody still has to turn, and who is barred does not get to turn.
    fn goesThroughWhoeverBarsIt(w: &mut W, this: Ai) {
        let first = AIStateType::AI_FOLLOW_WAYPOINT_PATH_AS_TEAM.0 as u32;
        let last = AIStateType::AI_FOLLOW_WAYPOINT_PATH_AS_INDIVIDUALS_EXACT.0 as u32;
        let isOnItsWay = w[this].m_isBlocked && (first..=last).contains(&w[this].m_stateMachine.m_currentState);
        if !isOnItsWay || !ScriptEngine_isInSinglePlayerGame(w) {
            w[this].m_wedgedFrames = 0;
            return;
        }
        let (pos, at) = (*w[w.me()].getPosition(), w[this].m_wedgedAt);
        let hasMoved = (pos.x - at.x).abs() > PATHFIND_CELL_SIZE_F / 2.0 || (pos.y - at.y).abs() > PATHFIND_CELL_SIZE_F / 2.0;
        if w[this].m_wedgedFrames == 0 || hasMoved {
            w[this].m_wedgedFrames = 1;
            w[this].m_wedgedAt = pos
        } else {
            w[this].m_wedgedFrames += 1
        }
        if w[this].m_wedgedFrames >= frames(w, 60 * LOGICFRAMES_PER_SECOND) {
            w[this].m_wedgedFrames = 0;
            w[this].m_ignoreCollisionsUntil = w.getFrame() + frames(w, 3 * LOGICFRAMES_PER_SECOND)
        }
    }

    /// Compute drive forces
    fn doLocomotor(w: &mut W, this: Ai) -> SleepTime {
        let me = w.me();
        if Object::isKindOf(w, me.idx(), KindOfType::KINDOF_IMMOBILE) {
            return UPDATE_SLEEP_FOREVER;
        }
        // In a large battle each unit looks four times in thirty frames, on what ground it stands.
        if w.isExact() || w[this].m_curLocomotor.is_none() || (w.getFrame() + w.number(me.idx())) % frames(w, 4) == 0 {
            Self::chooseGoodLocomotorFromCurrentSet(w, this)
        }

        w[this].m_blockedFrames = if w[this].m_isBlocked { w[this].m_blockedFrames + 1 } else { 0 };
        Self::goesThroughWhoeverBarsIt(w, this);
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
            if !blocked && w[this].m_blockedFrames > 1 && w.isExact() {
                w[this].m_blockedFrames = 1
            }
            // After our movement for the frame, update our AirborneTarget flag.
            Object::keepAltitude(w);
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
        // What glides has nothing to do until it goes on.
        let glides = w[this].m_glidedIn == w.getFrame() && w.isMacro();
        if rests {
            UPDATE_SLEEP_FOREVER
        } else if glides {
            stepsOfAMove(w)
        } else {
            UPDATE_SLEEP_NONE
        }
    }
    /// He is dead and has come to rest: each further turn would leave him as he is. What moves him once more wakes him (PhysicsBehavior::update).
    pub fn liesStill(w: &W, this: Ai) -> bool {
        let ai = &w[this];
        ai.m_isAiDead
            && ai.isInState(AIStateType::AI_DEAD)
            && ai.m_queueForPathFrame == 0
            && !ai.m_movementComplete
            && !ai.m_isBlocked
            && ai.m_blockedFrames == 0
            && w[w.me()].isEffectivelyDead()
            && w[AIStateMachine::states(w, this)].m_temporaryState == INVALID_STATE_ID
            && Self::isParalysedByDeath(w, this)
            && w[w.me()].m_physics.is_none_or(|physics| w[w.mine(physics)].m_vel == Coord3D::default())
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
                let isOnGround = Self::isDoingGroundMovement(w, this);
                let glides = isOnGround || matches!(loco.template(w).m_appearance, LocomotorAppearance::LOCO_HOVER | LocomotorAppearance::LOCO_WINGS);
                if w.isMacro() && glides {
                    let (speed, turnRate) = (mySpeed(w, loco), loco.getMaxTurnRate(w, damageState(w, me.idx())));
                    let height = if isOnGround {
                        Height::Ground
                    } else if loco.getFlag(Locomotor_LocoFlag::PRECISE_Z_POS) {
                        Height::OfTheWay
                    } else {
                        Height::Above(loco.m_preferredHeight)
                    };
                    Self::glide(w, this, path, speed, turnRate, height);
                    return true;
                }
                let (onPathDistToGoal, mut goalPos) = if !isOnGround {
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
                let inCrowd = if w.isOptimized() && isOnGround && !w[this].m_canPathThroughUnits {
                    Crowd_steer(w, this, &mut goalPos, onPathDistToGoal, speed)
                } else {
                    None
                };
                let ai = &mut w[this];
                if let Some(free) = inCrowd {
                    *blocked = free < speed;
                    // It counts as blocked when it hardly moves.
                    ai.m_isBlocked = free < speed * 0.1;
                    speed = free
                } else if *blocked && speed > ai.m_curMaxBlockedSpeed {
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
            _ => {
                if w.isExact() || !Crowd_isAside(w, this) {
                    return loco.locoUpdate_maintainCurrentPosition(w);
                }
                // It lets somebody pass.
                let maxSpeed = loco.getMaxSpeedForCondition(w, damageState(w, me.idx()));
                let way = Crowd_placeAside(w, this, maxSpeed);
                w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_MOVING, way.is_some());
                let Some((to, pace)) = way else { return loco.locoUpdate_maintainCurrentPosition(w) | Crowd_isAside(w, this) };
                *blocked = pace < maxSpeed;
                loco.locoUpdate_moveTowardsPosition(w, &to, 0.0, pace, blocked);
                true
            }
        }
    }

    /// Macro mode, in the place of locomotor, crowd and physics: it is put as far along its way as it has come since the last time. It turns on the spot, is as fast as it can be from the first step on, and nobody is in its way.
    fn glide(w: &mut W, this: Ai, path: Mine<Path>, speed: Real, turnRate: Real, height: Height) {
        let (me, now) = (w.me(), w.getFrame());
        let passed = now.wrapping_sub(w[this].m_glidedIn).clamp(1, stepsOfAMove(w));
        let from = *w[me].getPosition();
        let surfaces = w[Self::getLocomotorSet(w, this)].m_validLocomotorSurfaces as u32;
        let mut left = speed * passed as Real;
        // From corner to corner
        for _ in 0..4 {
            let pos = *w[me].getPosition();
            let to = if height != Height::Ground {
                w[path].computeFlightDistToGoal(&pos).1
            } else {
                let point = Path::computePointOnPath(w, path, surfaces, &pos);
                Pathfinder_updateLayer(w, point.layer);
                point.posOnPath
            };
            let (dx, dy) = (to.x - pos.x, to.y - pos.y);
            let far = Sqrt(dx * dx + dy * dy);
            if far < 0.1 {
                break;
            }
            // What it has for turning, in the way that it would have come meanwhile
            let (angle, rate) = (w[me].getOrientation(), if turnRate > 0.0 { turnRate } else { PI });
            let (turn, most) = (normalizeAngle(WWMath::Atan2(dy, dx) - angle), left / speed * rate);
            if turn.abs() > most {
                setOrientation(w, normalizeAngle(angle + if turn > 0.0 { most } else { -most }));
                break;
            }
            setOrientation(w, WWMath::Atan2(dy, dx));
            left -= turn.abs() / rate * speed;
            let part = if left < far { left / far } else { 1.0 };
            let (x, y, layer) = (pos.x + dx * part, pos.y + dy * part, w[me].m_layer);
            let ground = TerrainLogic_getLayerHeight(w, x, y, layer);
            let z = match height {
                Height::Ground => ground,
                Height::OfTheWay => pos.z + (to.z - pos.z) * part,
                // Up or down by half of what is left
                Height::Above(height) => (pos.z + ground + height) / 2.0,
            };
            setPosition(w, &Coord3D { x, y, z });
            left -= far * part;
            if left <= 0.0 {
                break;
            }
        }
        // Whoever was there already has not moved.
        if (*w[me].getPosition() - from).length() > 1.0 {
            w[this].m_glidedIn = now
        }
        // Nobody moves by it, but others ask whether and where he drives: who hides, and who is run over.
        if let Some(physics) = w[me].m_physics {
            let (dir, physics) = (w[me].getUnitDirectionVector2D(), w.mine(physics));
            w[physics].m_vel = Coord3D { x: dir.x * speed, y: dir.y * speed, z: 0.0 }
        }
    }

    // ---- somebody is in the way

    /// Is he making room for it already?
    fn isMovingAwayFrom(w: &W, this: Idx<AIUpdateInterface>, obj: Obj) -> bool {
        let (ai, id) = (&w[this], w.getID(obj));
        ai.m_isMovingOutOfTheWay && (ai.m_moveOutOfWay1 == id || ai.m_moveOutOfWay2 == id)
    }
    /// Returns TRUE if the physics collide should apply the force. Normally not.
    /// Also determines whether objects are blocked, and if so, if they are stuck. jba.
    pub fn processCollision(w: &mut W, this: Ai, other: Obj) -> bool {
        let me = w.me();
        if w[this].m_ignoreCollisionsUntil > w.getFrame() || w[this].m_canPathThroughUnits {
            return false;
        }
        let Some(aiOther) = w[other].m_ai else { return false };
        if w.isOptimized() && isInCrowd(w, other) && !w[this].m_isAiDead {
            return false; // Crowd_steer keeps them apart.
        }
        if !Self::isDoingGroundMovement(w, this) || !Self::isDoingGroundMovement(w, aiOther) {
            return false;
        }
        let (selfMoving, otherMoving) = (Self::isMoving(w, this.idx()), Self::isMoving(w, aiOther));
        let isInfantry = |w: &W, it: Obj| Object::isKindOf(w, it, KindOfType::KINDOF_INFANTRY);
        if !selfMoving {
            // Dead infantry get pushed around by crushers.
            if w[this].m_isAiDead && isInfantry(w, me.idx()) && Object::canCrushOrSquish(w, other, me.idx(), CrushSquishTestType::TEST_SQUISH_ONLY) {
                return true;
            }
            let (pos, otherPos) = (*w[me].getPosition(), *w[other].getPosition());
            let (dx, dy) = (pos.x - otherPos.x, pos.y - otherPos.y);
            let isOnSamePlace = dx * dx + dy * dy < PATHFIND_CELL_SIZE_F * PATHFIND_CELL_SIZE_F * 0.25;
            if otherMoving || !isOnSamePlace || w[this].isInState(AIStateType::AI_BUSY) || w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_IS_USING_ABILITY) {
                return false;
            }
            fn stepAside(w: &mut W, this: Ai) {
                if AIInterface::isIdle(w, this.idx()) {
                    let (mut safePosition, set) = (*w[w.me()].getPosition(), AIUpdateInterface::getLocomotorSet(w, this));
                    Pathfinder_adjustToPossibleDestination(w, set, &mut safePosition);
                    AIUpdateInterface::aiMoveToPosition(w, this, &safePosition, CommandSourceType::CMD_FROM_AI)
                }
            }
            stepAside(w, this);
            // The other one too, if he has not done so himself meanwhile.
            tellAI(w, other, stepAside);
            return false;
        }
        if !Self::blockedBy(w, this, other) {
            return false;
        }
        // Panic bounces around.
        if isInfantry(w, me.idx()) && w[this].isInState(AIStateType::AI_PANIC) {
            return true;
        }
        w[this].m_isBlocked = true;
        if otherMoving && w[aiOther].m_waitingForPath {
            return false;
        }
        let maxSpeed = Self::calculateMaxBlockedSpeed(w, this, other);
        if maxSpeed < w[this].m_curMaxBlockedSpeed {
            w[this].m_curMaxBlockedSpeed = maxSpeed
        }
        if isInfantry(w, other) && !isInfantry(w, me.idx()) && !Self::isMovingAwayFrom(w, aiOther, me.idx()) {
            // Kris: Patch 1.01 -- November 5, 2003. Prevent busy units from being told to move out of the way!
            let isBusy = w[other].testStatus(ObjectStatusTypes::OBJECT_STATUS_IS_USING_ABILITY) || w[aiOther].isInState(AIStateType::AI_BUSY);
            if RTS::GENERALS() || !isBusy {
                tellAI(w, other, move |w, ai| Self::aiMoveAwayFromUnit(w, ai, me.idx(), CommandSourceType::CMD_FROM_AI))
            }
            return false;
        }
        if Self::needToRotate(w, this) {
            // We are rotating, so don't accumulate blocked frames.
            w[this].m_blockedFrames = 1;
            return false;
        }
        if w[this].m_blockedFrames == 0 {
            w[this].m_blockedFrames = 1
        }
        // If we are already pointing in the right direction, we may be stuck.
        if !otherMoving {
            w[this].m_isBlockedAndStuck = true;
            return false;
        }
        // See if other is blocked by us. That looks at his way, so it is a deed.
        w.then(rank::ORDER, me.idx(), move |w| {
            let isDeadlock = {
                let mut w = w.be(other);
                let his = w.mine(aiOther);
                Self::blockedBy(&w, his, me.idx()) && !Self::needToRotate(&mut w, his)
            };
            if isDeadlock && !Self::hasHigherPathPriority(w, me.idx(), other) {
                // Deadlocked. get out of his way.
                Self::aiMoveAwayFromUnit(w, this, other, CommandSourceType::CMD_FROM_AI)
            }
        });
        false
    }

    /// Returns TRUE if we are blocked from moving by the other object.
    fn blockedBy(w: &W, this: Ai, other: Obj) -> bool {
        let me = w.me();
        let (pos, otherPos) = (*w[me].getPosition(), *w[other].getPosition());
        // If we are near our final goal, don't get stuck.
        let (goalPos, goalCell) = (w[this].m_stateMachine.m_goalPosition, w[this].m_pathfindGoalCell);
        if goalCell.x > 0 && goalCell.y > 0 && (goalPos.x - pos.x).abs() < PATHFIND_CELL_SIZE_F && (goalPos.y - pos.y).abs() < PATHFIND_CELL_SIZE_F {
            return false;
        }
        if Object::canCrushOrSquish(w, me.idx(), other, CrushSquishTestType::TEST_CRUSH_OR_SQUISH) {
            return false;
        }
        let Some(aiOther) = w[other].m_ai.filter(|ai| Self::isDoingGroundMovement(w, *ai)) else { return false };
        if Self::getCurLocomotor(w, this).is_some_and(|loco| loco.getFlag(Locomotor_LocoFlag::MOVING_BACKWARDS)) {
            return false;
        }
        // Infantry doesn't tend to impede other infantry...
        if Object::isKindOf(w, me.idx(), KindOfType::KINDOF_INFANTRY) && Object::isKindOf(w, other, KindOfType::KINDOF_INFANTRY) {
            return false;
        }
        let otherMoving = w[aiOther].m_locomotorGoalType != AIUpdateInterface_LocoGoalType::NONE;
        let (mut dx, mut dy) = (pos.x - otherPos.x, pos.y - otherPos.y);
        let curDSqr = dx * dx + dy * dy;
        if curDSqr < PATHFIND_CELL_SIZE_F * PATHFIND_CELL_SIZE_F * 0.0001 {
            // Somehow 2 units ended up on the same grid. Lowest path priority wins.
            return Self::hasHigherPathPriority(w, me.idx(), other);
        }
        // we've been blocked for a while.  If we're crossing, just move through.
        let (ourDir, theirDir) = (w[me].getUnitDirectionVector2D(), w[other].getUnitDirectionVector2D());
        // Dot product is our directions projected onto each other.
        let dotProduct = ourDir.x * theirDir.x + ourDir.y * theirDir.y;
        if w[this].m_blockedFrames as u32 > frames(w, LOGICFRAMES_PER_SECOND) && dotProduct <= 0.0 {
            return false;
        }
        let collisionAngle = getRelativeAngle2D(w, me.idx(), &otherPos);
        let otherAngle = getRelativeAngle2D(w, other, &pos);
        if collisionAngle > PI / 2.0 || collisionAngle < -PI / 2.0 {
            return false;
        }
        let angleLimit = if otherMoving { PI / 4.0 } else { PI / 4.0 * 0.75 };
        let isAside = |angle: Real| angle > angleLimit || angle < -angleLimit;
        if isAside(collisionAngle) {
            if dotProduct <= 0.0 || !otherMoving || !isAside(otherAngle) {
                return false;
            }
            // See if we're running into each other.
            dx += ourDir.x - theirDir.x;
            dy += ourDir.y - theirDir.y;
            if curDSqr <= dx * dx + dy * dy || Self::hasHigherPathPriority(w, me.idx(), other) {
                return false;
            }
        }
        !w[aiOther].m_isAiDead
    }
    /// Returns TRUE if we need to rotate to point in our path's direcion.
    fn needToRotate(w: &mut W, this: Ai) -> bool {
        if w[this].m_waitingForPath {
            return true;
        }
        if Self::getCurLocomotor(w, this).is_some_and(|loco| loco.template(w).m_wanderWidthFactor > 0.0) {
            return false;
        }
        let Some(path) = Self::getPath(w, this) else { return false };
        let (me, surfaces) = (w.me(), w[this].m_surfaces);
        let pos = *w[me].getPosition();
        let point = Path::computePointOnPath(w, path, surfaces, &pos);
        getRelativeAngle2D(w, me.idx(), &point.posOnPath).abs() > PI / 30.0
    }
    /// Returns max speed we can have and not run into unit that is blocking us.
    fn calculateMaxBlockedSpeed(w: &W, this: Ai, other: Obj) -> Real {
        let me = w.me();
        let limit = w[this].m_curMaxBlockedSpeed;
        let (ourDir, otherDir) = (w[me].getUnitDirectionVector2D(), w[other].getUnitDirectionVector2D());
        let (pos, otherPos) = (w[me].getPosition(), w[other].getPosition());
        let mut vectorToOther = Coord2D { x: otherPos.x - pos.x, y: otherPos.y - pos.y };
        vectorToOther.normalize();
        // Dot product is our directions projected onto each other.
        let speedFactor = vectorToOther.x * otherDir.x + vectorToOther.y * otherDir.y;
        if speedFactor < 0.0 {
            return 0.0;
        }
        let Some(otherPhysics) = w[other].m_physics else { return limit };
        // Calculate how fast other is moving away from us...
        let awaySpeed = Coord3D { z: 0.0, ..w[otherPhysics].m_vel }.length() * speedFactor;
        // Now calculate the amount we are moving relative to towards them...
        let dotProduct = vectorToOther.x * ourDir.x + vectorToOther.y * ourDir.y;
        if dotProduct <= 0.0 {
            // Unexpected - we are moving away.  Shouldn't be blocked...
            return limit;
        }
        let mut maxSpeed = awaySpeed / dotProduct;
        let formation = w[me].m_formationID;
        if formation != FormationID::NO_FORMATION_ID && formation == w[other].m_formationID {
            maxSpeed *= 0.55
        }
        if maxSpeed > limit { limit } else { maxSpeed }
    }
    /// Of two who stand in each other's way: does `this` go first?
    fn hasHigherPathPriority(w: &W, this: Obj, other: Obj) -> bool {
        // Dozers have highest priority. Vehicles always have higher priority than infantry.
        let is = |it: Obj, kind: KindOfType| Object::isKindOf(w, it, kind);
        let (mine, his) = (is(this, KindOfType::KINDOF_DOZER), is(other, KindOfType::KINDOF_DOZER));
        if !RTS::GENERALS() && mine != his {
            return mine;
        }
        if is(this, KindOfType::KINDOF_VEHICLE) && is(other, KindOfType::KINDOF_INFANTRY) {
            return true;
        }
        if is(this, KindOfType::KINDOF_INFANTRY) && is(other, KindOfType::KINDOF_VEHICLE) {
            return false;
        }
        // The paths aren't of the same group, so see which unit is in front.
        let (ourDir, otherDir) = (w[this].getUnitDirectionVector2D(), w[other].getUnitDirectionVector2D());
        let isOlder = w.number(this) < w.number(other);
        if ourDir.x * otherDir.x + ourDir.y * otherDir.y <= 0.0 {
            return isOlder;
        }
        let (combinedDirX, combinedDirY) = (ourDir.x + otherDir.x, ourDir.y + otherDir.y);
        let (pos, otherPos) = (w[this].getPosition(), w[other].getPosition());
        // Dot product is our directions projected onto each other.
        let dotProduct = combinedDirX * (otherPos.x - pos.x) + combinedDirY * (otherPos.y - pos.y);
        // other is ahead of us along our directional vector, or we are ahead of him. Exactly equal: use object id's to break the tie.
        dotProduct < 0.0 || dotProduct == 0.0 && isOlder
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
        let isOrdered = source == CommandSourceType::CMD_FROM_PLAYER;
        if isOrdered && powerThatArms(w, w.me().idx()).is_some_and(|power| w.isOptimized() || isPowerForbidden(w, w.me().idx(), power)) {
            return;
        }
        if w.isOptimized() && isOrdered {
            // He was let through a building for one errand, and this is another one. Whoever only lets his passengers out goes on with his own.
            if !matches!(parms.m_cmd, C::AICMD_EVACUATE | C::AICMD_EVACUATE_INSTANTLY) && !Object::isKindOf(w, w.me().idx(), KindOfType::KINDOF_AIRCRAFT) {
                w[this].m_ignoreObstacleID = ObjectID::INVALID_ID
            }
            // Whoever asks for a way again within three frames has to wait for a second or two, so that he does not ask forever. A new order of the player is no such case.
            w[this].m_pathTimestamp = 0;
            if w[this].m_queueForPathFrame != 0 {
                w[this].m_queueForPathFrame = 0;
                Pathfinder_queueForPath(w)
            }
        }
        // clearGuardRetaliate: who strikes back forgets what he guards when he ends that, so he ends it before he is told what to guard. Else he walks to the corner of the map.
        let isToGuard = matches!(parms.m_cmd, C::AICMD_GUARD_POSITION | C::AICMD_GUARD_OBJECT | C::AICMD_GUARD_AREA | C::AICMD_GUARD_TUNNEL_NETWORK);
        if isToGuard && w[this].isInState(AIStateType::AI_GUARD_RETALIATE) {
            AIStateMachine::clear(w, this)
        }
        match parms.m_cmd {
            C::AICMD_MOVE_TO_POSITION | C::AICMD_MOVE_TO_POSITION_EVEN_IF_SLEEPING => Self::privateMoveToPosition(w, this, pos, source),
            C::AICMD_MOVE_TO_OBJECT => Self::privateMoveToObject(w, this, obj, source),
            C::AICMD_TIGHTEN_TO_POSITION => Self::privateToPosition(w, this, pos, source, AIStateType::AI_MOVE_AND_TIGHTEN),
            C::AICMD_MOVE_TO_POSITION_AND_EVACUATE => Self::privateToPosition(w, this, pos, source, AIStateType::AI_MOVE_AND_EVACUATE),
            C::AICMD_MOVE_TO_POSITION_AND_EVACUATE_AND_EXIT => Self::privateMoveToAndEvacuateAndExit(w, this, pos, source),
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
            C::AICMD_RAPPEL_INTO => {
                Self::setGoalAnew(w, this, obj, pos, source);
                AIStateMachine::setState(w, this, AIStateType::AI_RAPPEL_INTO);
            }
            C::AICMD_COMBATDROP => {
                let me = w.me().idx();
                w.then(rank::CONTAIN, me, move |w| {
                    if let Some(contain) = w[me].m_contain {
                        ContainModuleInterface::removeAllContained(w, contain, false)
                    }
                })
            }
            C::AICMD_ENTER => Self::privateEnter(w, this, obj, source),
            // sanity, if we can't get healed or repaired from here get outta here
            C::AICMD_GET_HEALED => {
                if let Some(at) = obj.filter(|at| ActionManager_canGetHealedAt(w, w.me().idx(), *at, source)) {
                    Self::aiEnter(w, this, at, source)
                }
            }
            C::AICMD_GET_REPAIRED => {
                if let Some(at) = obj.filter(|at| ActionManager_canGetRepairedAt(w, w.me().idx(), *at, source)) {
                    // An order of its own, as in the original: a dozer has broken off what he was at, has taken up the next thing at once, and breaks that off too.
                    Self::aiDock(w, this, at, source)
                }
            }
            C::AICMD_EXIT => Self::privateExit(w, this, obj, source, AIStateType::AI_EXIT),
            C::AICMD_EXIT_INSTANTLY => Self::privateExit(w, this, obj, source, AIStateType::AI_EXIT_INSTANTLY),
            C::AICMD_EVACUATE => Self::privateEvacuate(w, parms.m_intValue != 0, source, false),
            C::AICMD_EVACUATE_INSTANTLY => Self::privateEvacuate(w, parms.m_intValue != 0, source, true),
            C::AICMD_DOCK => Self::privateToObject(w, this, obj, source, AIStateType::AI_DOCK),
            C::AICMD_HUNT => Self::privateState(w, this, source, AIStateType::AI_HUNT),
            C::AICMD_ATTACK_AREA => {
                if Object::isMobile(w, w.me().idx()) {
                    w[this].m_areaToGuard = parms.m_polygon
                }
                Self::privateState(w, this, source, AIStateType::AI_ATTACK_AREA)
            }
            C::AICMD_ATTACK_TEAM => {
                if let Some(team) = parms.m_team {
                    Self::privateAttackTeam(w, this, team, parms.m_intValue, source)
                }
            }
            C::AICMD_GUARD_POSITION => Self::privateGuardPosition(w, this, pos, GuardMode(parms.m_intValue), source),
            C::AICMD_GUARD_OBJECT => Self::privateGuardObject(w, this, obj, GuardMode(parms.m_intValue), source),
            C::AICMD_GUARD_TUNNEL_NETWORK => Self::privateGuardTunnelNetwork(w, this, GuardMode(parms.m_intValue), source),
            C::AICMD_GUARD_AREA => Self::privateGuardArea(w, this, parms.m_polygon, GuardMode(parms.m_intValue), source),
            C::AICMD_GUARD_RETALIATE => Self::privateGuardRetaliate(w, this, obj, pos, parms.m_intValue, source),
            C::AICMD_FOLLOW_WAYPOINT_PATH => {
                Self::privateFollowWaypoints(w, this, parms.m_waypoint, source, AIStateType::AI_FOLLOW_WAYPOINT_PATH_AS_INDIVIDUALS)
            }
            C::AICMD_FOLLOW_WAYPOINT_PATH_AS_TEAM => {
                Self::privateFollowWaypoints(w, this, parms.m_waypoint, source, AIStateType::AI_FOLLOW_WAYPOINT_PATH_AS_TEAM)
            }
            C::AICMD_FOLLOW_WAYPOINT_PATH_EXACT => {
                Self::privateFollowWaypoints(w, this, parms.m_waypoint, source, AIStateType::AI_FOLLOW_WAYPOINT_PATH_AS_INDIVIDUALS_EXACT)
            }
            C::AICMD_FOLLOW_WAYPOINT_PATH_AS_TEAM_EXACT => {
                Self::privateFollowWaypoints(w, this, parms.m_waypoint, source, AIStateType::AI_FOLLOW_WAYPOINT_PATH_AS_TEAM_EXACT)
            }
            C::AICMD_ATTACKFOLLOW_WAYPOINT_PATH | C::AICMD_ATTACKFOLLOW_WAYPOINT_PATH_AS_TEAM if !w[this].m_isAiDead => {
                let asTeam = parms.m_cmd == C::AICMD_ATTACKFOLLOW_WAYPOINT_PATH_AS_TEAM;
                let state = if asTeam { AIStateType::AI_ATTACKFOLLOW_WAYPOINT_PATH_AS_TEAM } else { AIStateType::AI_ATTACKFOLLOW_WAYPOINT_PATH_AS_INDIVIDUALS };
                Self::privateFollowWaypoints(w, this, parms.m_waypoint, source, state);
                Self::setMaxShotCount(w, parms.m_intValue)
            }
            C::AICMD_WANDER => Self::privateFollowWaypoints(w, this, parms.m_waypoint, source, AIStateType::AI_WANDER),
            C::AICMD_PANIC => Self::privateFollowWaypoints(w, this, parms.m_waypoint, source, AIStateType::AI_PANIC),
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
            C::AICMD_GO_PRONE => {
                let (me, info) = (w.me().idx(), parms.m_damage);
                w.then(rank::ORDER, me, move |w| ProneUpdate_goProne(w, me, &info))
            }
            // There is no "default" way for generic objects to do these, and nobody gives any other.
            C::AICMD_REPAIR | C::AICMD_RESUME_CONSTRUCTION | C::AICMD_EXECUTE_RAILED_TRANSPORT | C::AICMD_DEPLOY_ASSAULT_RETURN => {}
            // Whoever is selected together with hackers and is none stops.
            C::AICMD_HACK_INTERNET => {
                if !RTS::GENERALS() || Object::isMobile(w, w.me().idx()) {
                    AIStateMachine::clear(w, this);
                    w[this].m_lastCommandSource = source
                }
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
    pub fn aiBusy(w: &mut W, this: Ai, source: CommandSourceType) {
        AIInterface::aiDoCommand(w, this, &AICommandParms::new(AICommandType::AICMD_BUSY, source))
    }
    pub fn aiFaceObject(w: &mut W, this: Ai, obj: Obj, source: CommandSourceType) {
        AIInterface::aiDoCommand(w, this, &AICommandParms { m_obj: Some(obj), ..AICommandParms::new(AICommandType::AICMD_FACE_OBJECT, source) })
    }
    pub fn aiFacePosition(w: &mut W, this: Ai, pos: &Coord3D, source: CommandSourceType) {
        AIInterface::aiDoCommand(w, this, &AICommandParms { m_pos: *pos, ..AICommandParms::new(AICommandType::AICMD_FACE_POSITION, source) })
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
    pub fn aiTightenToPosition(w: &mut W, this: Ai, pos: &Coord3D, source: CommandSourceType) {
        AIInterface::aiDoCommand(w, this, &AICommandParms { m_pos: *pos, ..AICommandParms::new(AICommandType::AICMD_TIGHTEN_TO_POSITION, source) })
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
    pub fn aiEnter(w: &mut W, this: Ai, obj: Obj, source: CommandSourceType) {
        AIInterface::aiDoCommand(w, this, &AICommandParms { m_obj: Some(obj), ..AICommandParms::new(AICommandType::AICMD_ENTER, source) })
    }
    pub fn aiDock(w: &mut W, this: Ai, obj: Obj, source: CommandSourceType) {
        AIInterface::aiDoCommand(w, this, &AICommandParms { m_obj: Some(obj), ..AICommandParms::new(AICommandType::AICMD_DOCK, source) })
    }
    /// Out of what he is in, or out of this one
    pub fn aiExit(w: &mut W, this: Ai, objectToExit: Option<Obj>, source: CommandSourceType) {
        AIInterface::aiDoCommand(w, this, &AICommandParms { m_obj: objectToExit, ..AICommandParms::new(AICommandType::AICMD_EXIT, source) })
    }
    pub fn aiExitInstantly(w: &mut W, this: Ai, objectToExit: Option<Obj>, source: CommandSourceType) {
        AIInterface::aiDoCommand(w, this, &AICommandParms { m_obj: objectToExit, ..AICommandParms::new(AICommandType::AICMD_EXIT_INSTANTLY, source) })
    }
    /// All who are in it get out.
    pub fn aiEvacuate(w: &mut W, this: Ai, exposeStealthUnits: bool, source: CommandSourceType) {
        let order = AICommandParms::new(AICommandType::AICMD_EVACUATE, source);
        AIInterface::aiDoCommand(w, this, &AICommandParms { m_intValue: exposeStealthUnits as i32, ..order })
    }
    pub fn aiEvacuateInstantly(w: &mut W, this: Ai, exposeStealthUnits: bool, source: CommandSourceType) {
        let order = AICommandParms::new(AICommandType::AICMD_EVACUATE_INSTANTLY, source);
        AIInterface::aiDoCommand(w, this, &AICommandParms { m_intValue: exposeStealthUnits as i32, ..order })
    }
    /// `unit` wants to pass.
    pub fn aiMoveAwayFromUnit(w: &mut W, this: Ai, unit: Obj, source: CommandSourceType) {
        AIInterface::aiDoCommand(w, this, &AICommandParms { m_obj: Some(unit), ..AICommandParms::new(AICommandType::AICMD_MOVE_AWAY_FROM_UNIT, source) })
    }

    /// What orders with a thing and a place begin with: it forgets all that it was doing.
    pub fn setGoalAnew(w: &mut W, this: Ai, obj: Option<Obj>, pos: &Coord3D, cmdSource: CommandSourceType) {
        AIStateMachine::clear(w, this);
        AIStateMachine::setGoalObject(w, this, obj);
        Self::setGoalPositionClipped(w, this, pos, cmdSource);
        Self::setNotBlocked(w, this);
        w[this].m_lastCommandSource = cmdSource
    }
    /// Down a rope, to a place or into a building
    pub fn aiRappelInto(w: &mut W, this: Ai, obj: Option<Obj>, pos: &Coord3D, source: CommandSourceType) {
        AIInterface::aiDoCommand(w, this, &AICommandParms { m_obj: obj, m_pos: *pos, ..AICommandParms::new(AICommandType::AICMD_RAPPEL_INTO, source) })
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
        if !RTS::GENERALS() && !AIInterface::isIdle(w, this.idx()) && cmdSource == CommandSourceType::CMD_FROM_AI {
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
        if state != AIStateType::AI_MOVE_AND_TIGHTEN {
            Self::setNotBlocked(w, this)
        }
        w[this].m_lastCommandSource = cmdSource;
        AIStateMachine::setState(w, this, state);
    }
    fn privateMoveToAndEvacuateAndExit(w: &mut W, this: Ai, pos: &Coord3D, cmdSource: CommandSourceType) {
        if !Object::isMobile(w, w.me().idx()) {
            return;
        }
        Self::setGoalAnew(w, this, None, pos, cmdSource);
        if !DeliverPayloadAIUpdate_deliverPayloadViaModuleData(w, pos) {
            AIStateMachine::setState(w, this, AIStateType::AI_MOVE_AND_EVACUATE_AND_EXIT);
        }
    }
    fn privateToObject(w: &mut W, this: Ai, obj: Option<Obj>, cmdSource: CommandSourceType, state: AIStateType) {
        if !Object::isMobile(w, w.me().idx()) {
            return;
        }
        AIStateMachine::clear(w, this);
        AIStateMachine::setGoalObject(w, this, obj);
        // Whoever is sent into something stays blocked by who stands before him.
        if state != AIStateType::AI_DOCK && state != AIStateType::AI_ENTER {
            Self::setNotBlocked(w, this)
        }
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
    fn privateEnter(w: &mut W, this: Ai, obj: Option<Obj>, cmdSource: CommandSourceType) {
        let me = w.me().idx();
        if obj.is_some_and(|obj| ActionManager_canEnterObject(w, me, obj, cmdSource, CanEnterType::DONT_CHECK_CAPACITY)) {
            Self::privateToObject(w, this, obj, cmdSource, AIStateType::AI_ENTER)
        }
    }
    fn privateExit(w: &mut W, this: Ai, objectToExit: Option<Obj>, cmdSource: CommandSourceType, state: AIStateType) {
        let me = w.me().idx();
        let Some(objectToExit) = objectToExit.or(w[me].m_containedBy) else { return };
        // A closed fault: whoever leaves something that he is not in is put to its door.
        if w.isOptimized()
            && cmdSource == CommandSourceType::CMD_FROM_PLAYER
            && !w[objectToExit].m_contain.is_some_and(|contain| ContainModuleInterface::getContainedItemsList(w, contain).contains(&me))
        {
            return;
        }
        if w[objectToExit].isDisabledByType(DisabledType::DISABLED_SUBDUED) {
            return;
        }
        // we must go thru this state (rather than calling exitObjectViaDoor directly!), because a few containers might need to delay to allow
        // us to exit (eg, Chinooks must land), meaning we might have to wait a bit.
        AIStateMachine::clear(w, this);
        AIStateMachine::setGoalObject(w, this, Some(objectToExit));
        w[this].m_lastCommandSource = cmdSource;
        AIStateMachine::setState(w, this, state);
    }
    fn privateEvacuate(w: &mut W, exposeStealthUnits: bool, cmdSource: CommandSourceType, isInstant: bool) {
        let me = w.me().idx();
        if w[me].isDisabledByType(DisabledType::DISABLED_SUBDUED) || w[me].m_contain.is_none() {
            return;
        }
        w.then(rank::CONTAIN, me, move |w| {
            if exposeStealthUnits {
                Object_markAllPassengersDetected(w, me)
            }
            Object_orderAllPassengersToExit(w, me, cmdSource, isInstant)
        })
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
            for rider in ContainModuleInterface::getContainedItemsList(w, contain) {
                tellAI(w, rider, move |w, ai| Self::aiIdle(w, ai, cmdSource))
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

    pub fn setMaxShotCount(w: &mut W, maxShotsToFire: i32) {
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
    fn privateAttackPosition(w: &mut W, this: Ai, pos: &Coord3D, mut maxShotsToFire: i32, cmdSource: CommandSourceType) {
        let me = w.me();
        let mut localPos = *pos;
        if let Some(weapon) = w[me].getCurrentWeapon() {
            // hack for disarming stuff. if we attack a position, but have a "continue range" for the weapon, try to find a suitable object to attack first.
            let continueRange = Weapon::template(w, weapon).m_continueAttackRange;
            if continueRange > 0.0 {
                // set this bit so we can find the mine to go target, even if stealthed. (srj)
                w[me].setStatus(ObjectStatusTypes::OBJECT_STATUS_IGNORING_STEALTH, true);
                let isPossible = |it: Obj| {
                    let can = Object::getAbleToAttackSpecificObject(w, me.idx(), AbleToAttackType::ATTACK_NEW_TARGET, Some(it), cmdSource);
                    w[it].isOffMap() == w[me].isOffMap()
                        && (can == CanAttackResult::ATTACKRESULT_POSSIBLE || can == CanAttackResult::ATTACKRESULT_POSSIBLE_AFTER_MOVING)
                };
                let victim = getClosestObject(w, Around::Pos(localPos), continueRange, DistanceCalculationType::FROM_CENTER_2D, isPossible);
                w[me].setStatus(ObjectStatusTypes::OBJECT_STATUS_IGNORING_STEALTH, false);
                if let Some((victim, _)) = victim {
                    return Self::aiAttackObject(w, this, victim, maxShotsToFire, cmdSource);
                }
                // limit 'em to one shot, and fall thru.
                maxShotsToFire = 1
            }
            // if it's a contact weapon, we must be able to path to the target pos. if not, find a spot close by.
            // A closed fault: who is told to blow himself up at a wall looks for a better place first, although he stands there.
            let isThere = |w: &W| w.isOptimized() && Weapon::isPosWithinAttackRange(w, weapon, me.idx(), &localPos);
            if Weapon::isContactWeapon(w, weapon) && !isThere(w) && !Pathfinder_canReach(w, me.idx(), w[me].getPosition(), &localPos) {
                // This makes it find a place forWhom can get to.
                let options = FindPositionOptions { minRadius: 0.0, maxRadius: 100.0, sourceToPathToDest: Some(me.idx()), ..Default::default() };
                localPos = PartitionManager_findPositionAround(w, &localPos, &options).unwrap_or(localPos)
            }
        }
        AIStateMachine::clear(w, this);
        Self::destroyPath(w, this);
        Self::setGoalPositionClipped(w, this, &localPos, cmdSource);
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
