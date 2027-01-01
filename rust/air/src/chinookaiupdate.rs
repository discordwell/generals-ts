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

//! Translated to Rust and changed: ChinookAIUpdate.cpp and ChinookAIUpdate.h: a helicopter that fetches supplies, carries people, and lets them down on ropes.
//!
//! Who goes down a rope leaves it by its door, and it counts him on that rope. So while it does that in the fast order it has its whole turn as a deed of rank CONTAIN, and at all other times as all others.

use crate::jetaiupdate::{BIGNUM, isWhole};
use ai::*;
use economy::{SupplyTruckAIUpdate, truckInterface};
use enums::*;
use fields::fields;
use math::basetype::{Coord3D, RTS, sqr};
use math::matrix3d::Matrix3D;
use object::{ParkingPlaceBehaviorInterface as Parking, *};
use xfer::{Saved, Snapshot, Xfer, ofGame, xferVersion};

fields! {
    #[derive(Clone)]
    pub struct ChinookAIUpdate : SupplyTruckAIUpdate, state {
        m_hasPendingCommand: bool, state;
        /// yep, that's right, even if we start "on ground"
        m_flightStatus: ChinookFlightStatus = ChinookFlightStatus::CHINOOK_FLYING, state;
        m_airfieldForHealing: ObjectID = ObjectID::INVALID_ID, state;
        m_originalPos: Coord3D, state;
        m_pendingCommand: AICommandParmsStorage, state;
    }
}
impl Snapshot for ChinookAIUpdate {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        let version = xferVersion(xfer, ofGame(2, 1))?;
        self.base.xfer(xfer)?;
        self.m_hasPendingCommand.xfer(xfer)?;
        if self.m_hasPendingCommand {
            self.m_pendingCommand.xfer(xfer)?
        }
        self.m_flightStatus.xfer(xfer)?;
        self.m_airfieldForHealing.xfer(xfer)?;
        if version >= 2 { self.m_originalPos.xfer(xfer) } else { Ok(()) }
    }
}
class!(ChinookAIUpdate = classes::CHINOOK_AI_UPDATE, shared, is SupplyTruckAIUpdate AIUpdateInterface UpdateModule BehaviorModule);

use ChinookFlightStatus as Flight;
type Chinook = Mine<ChinookAIUpdate>;
const AI: CommandSourceType = CommandSourceType::CMD_FROM_AI;
const NOBODY: ObjectID = ObjectID::INVALID_ID;
const GROUND: PathfindLayerEnum = PathfindLayerEnum::LAYER_GROUND;
const AI_IDLE: u32 = AIStateType::AI_IDLE.0 as u32;
/// Nearer than this it is there.
const THRESH: Real = 3.0;

// ChinookAIStateType
const TAKING_OFF: u32 = 1001;
const LANDING: u32 = 1002;
const MOVE_TO_AND_LAND: u32 = 1003;
const MOVE_TO_AND_EVAC: u32 = 1004;
const LAND_AND_EVAC: u32 = 1005;
const EVAC_AND_TAKEOFF: u32 = 1006;
const MOVE_TO_AND_EVAC_AND_EXIT: u32 = 1007;
const LAND_AND_EVAC_AND_EXIT: u32 = 1008;
const EVAC_AND_EXIT: u32 = 1009;
const TAKEOFF_AND_EXIT: u32 = 1010;
const HEAD_OFF_MAP: u32 = 1011;
const MOVE_TO_COMBAT_DROP: u32 = 1012;
const DO_COMBAT_DROP: u32 = 1013;
const MOVE_TO_AND_EVAC_AND_EXIT_INIT: u32 = 1014;
const OWN_STATES: usize = 14;

fn chinookOf(ai: Ai) -> Chinook {
    ai.cast()
}
fn isNear(a: &Coord3D, b: &Coord3D) -> bool {
    sqr(a.x - b.x) + sqr(a.y - b.y) + sqr(a.z - b.z) <= THRESH * THRESH
}
fn getPP(w: &W, id: ObjectID) -> Option<Idx<BehaviorModule>> {
    let airfield = w.findObjectByID(id).filter(|it| !w[*it].isEffectivelyDead() && Object::isKindOf(w, *it, KindOfType::KINDOF_FS_AIRFIELD))?;
    Object::getParkingPlaceBehaviorInterface(w, airfield)
}
fn itemsIn(w: &W, helicopter: Obj) -> Vec<Obj> {
    w[helicopter].m_contain.map_or(Vec::new(), |contain| ContainModuleInterface::getContainedItemsList(w, contain))
}
fn getPotentialRappeller(w: &W, helicopter: Obj) -> Option<Obj> {
    itemsIn(w, helicopter).into_iter().find(|rider| Object::isKindOf(w, *rider, KindOfType::KINDOF_CAN_RAPPEL))
}
fn isWaitedFor(w: &W, helicopter: Obj) -> bool {
    w[helicopter].m_contain.is_some_and(|contain| ContainModuleInterface::hasObjectsWantingToEnterOrExit(w, contain))
}
/// A chinook given transport duty loses his supplies.
fn loseSupplies(w: &mut W, ai: Ai) {
    let me = w.me();
    w[ai.cast::<SupplyTruckAIUpdate>()].m_numberBoxes = 0;
    w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_CARRYING, false)
}
fn setPrecise(w: &mut W, ai: Ai, isPrecise: bool) {
    AIUpdateInterface::withCurLocomotor(w, ai, |loco, _| {
        loco.setFlag(Locomotor_LocoFlag::PRECISE_Z_POS, isPrecise);
        loco.setFlag(Locomotor_LocoFlag::ULTRA_ACCURATE, isPrecise)
    });
}
/// A free place near to this one
fn placeNear(w: &mut W, center: &Coord3D, radius: Real) -> Coord3D {
    PartitionManager_findPositionAround(w, center, &FindPositionOptions { maxRadius: radius, ..Default::default() }).unwrap_or(*center)
}

/// ChinookEvacuateState
fn evacuate(w: &mut W, _: Ai) -> StateReturn {
    let me = w.me().idx();
    w.then(rank::CONTAIN, me, move |w| {
        if let Some(contain) = w[me].m_contain {
            ContainModuleInterface::removeAllContained(w, contain, false)
        }
        if let Some(team) = w[me].m_team {
            Team_setActive(w, team)
        }
    });
    Success
}

/// ChinookHeadOffMapState: I'm outta here.
/// The C++ has a function onExit() here that clears OBJECT_STATUS_RIDER8. It lacks the parameter of State::onExit, so it overrides nothing, nobody calls it, and the status stays.
mod headOffMap {
    use super::*;

    /// Give move order out of town
    pub fn onEnter(w: &mut W, ai: Ai) -> StateReturn {
        let me = w.me();
        let goal = if RTS::GENERALS() {
            // just keep moving straight ahead till we exit the map.
            let (pos, dir, extent) = (*w[me].getPosition(), w[me].getUnitDirectionVector2D(), TerrainLogic_getExtent(w));
            let distance = 1.2 * math::trig::Sqrt(sqr(extent.hi.x - extent.lo.x) + sqr(extent.hi.y - extent.lo.y));
            Coord3D { x: pos.x + dir.x * distance, y: pos.y + dir.y * distance, z: pos.z }
        } else {
            w[me].setStatus(ObjectStatusTypes::OBJECT_STATUS_RIDER8, true);
            w[chinookOf(ai)].m_originalPos
        };
        AIUpdateInterface::aiMoveToPosition(w, ai, &goal, AI);
        AIUpdateInterface::withCurLocomotor(w, ai, |loco, _| loco.setFlag(Locomotor_LocoFlag::ALLOW_INVALID_POSITION, true));
        Continue
    }
    pub fn update(w: &mut W, _: Ai) -> StateReturn {
        let me = w.me().idx();
        if TerrainLogic_getExtentIncludingBorder(w).isInRegionNoZ(w[me].getPosition()) {
            return Continue;
        }
        w.then(rank::DAMAGE, me, move |w| TheGameLogic_destroyObject(w, me));
        Success
    }
}

/// ChinookTakeoffOrLandingState
mod takeoffOrLanding {
    use super::*;

    /// The ground there, or the bridge
    fn surface(w: &W, at: &Coord3D) -> (PathfindLayerEnum, Real) {
        let layer = TerrainLogic_getHighestLayerForDestination(w, at);
        (layer, TerrainLogic_getLayerHeight(w, at.x, at.y, layer))
    }
    pub fn onEnter(w: &mut W, ai: Ai, landing: bool) -> StateReturn {
        let me = w.me();
        w[chinookOf(ai)].m_flightStatus = if landing { Flight::CHINOOK_LANDING } else { Flight::CHINOOK_TAKING_OFF };
        if landing {
            loseSupplies(w, ai)
        }
        // kill any drift...
        if let Some(physics) = w[me].m_physics.map(|it| w.mine(it)) {
            w[physics].scrubVelocity2D(0.0)
        }
        AIInterface::chooseLocomotorSet(w, ai, LocomotorSetType::LOCOMOTORSET_NORMAL);
        setPrecise(w, ai, true);

        let pos = *w[me].getPosition();
        let mut destLoc = Coord3D { z: surface(w, &pos).1, ..pos };
        if landing {
            let radius = w[me].m_geometryInfo.m_boundingCircleRadius * 100.0;
            if let Some(place) = PartitionManager_findPositionAround(w, &destLoc, &FindPositionOptions { maxRadius: radius, ..Default::default() }) {
                destLoc = place;
                Pathfinder_adjustToLandingDestination(w, &mut destLoc);
            }
            // recalc, since it may have changed. note that findPositionAround() will ALWAYS return a position on the ground proper, so if our initial search start pos was above a bridge, this will put us below the bridge, which would be
            // unfortunate. so recheck to be sure.
            let (layer, z) = surface(w, &Coord3D { z: pos.z, ..destLoc });
            destLoc.z = z;
            Object_setLayer(w, layer)
        } else {
            destLoc.z += AIUpdateInterface::getCurLocomotor(w, ai).map_or(0.0, |loco| loco.m_preferredHeight);
            Object_setLayer(w, GROUND)
        }
        let states = AIStateMachine::states(w, ai);
        w[states].m_chinookTakeoffOrLanding = ChinookTakeoffOrLandingState { m_destLoc: destLoc, m_landing: landing };
        Continue
    }
    pub fn update(w: &mut W, ai: Ai) -> StateReturn {
        let me = w.me();
        if w[me].isEffectivelyDead() {
            return Failure;
        }
        let goal = w[AIStateMachine::states(w, ai)].m_chinookTakeoffOrLanding.m_destLoc;
        w[ai].setLocomotorGoalPositionExplicit(&goal);
        if isNear(w[me].getPosition(), &goal) { Success } else { Continue }
    }
    pub fn onExit(w: &mut W, ai: Ai, landing: bool) {
        w[chinookOf(ai)].m_flightStatus = if landing { Flight::CHINOOK_LANDED } else { Flight::CHINOOK_FLYING };
        setPrecise(w, ai, false);
        // don't restore lift if dead -- this may fight with JetSlowDeathBehavior!
        if !w[w.me()].isEffectivelyDead() {
            AIUpdateInterface::withCurLocomotor(w, ai, |loco, _| loco.m_maxLift = BIGNUM);
        }
        if landing {
            AIInterface::chooseLocomotorSet(w, ai, LocomotorSetType::LOCOMOTORSET_TAXIING);
        } else {
            // when takeoff is complete, always go back to layer-ground, rather than some bridge layer.
            Object_setLayer(w, GROUND)
        }
    }
}

/// ChinookCombatDropState
mod combatDrop {
    use super::*;
    const MAX_BONES: usize = 32;

    fn inWorld(w: &W, me: Obj, bone: &Matrix3D) -> Matrix3D {
        Matrix3D::Multiply(w[me].getTransformMatrix(), bone)
    }
    /// Where each of them hangs and how far it has come down
    fn showRopes(w: &mut W, ropes: &[RopeInfo]) {
        let me = w.me().idx();
        let (who, starts) = (w.getID(me), Object::getPristineBonePositions(w, me, b"RopeStart", 1, MAX_BONES));
        for (number, (rope, start)) in ropes.iter().zip(&starts).enumerate().filter(|(_, (rope, _))| rope.ropeLen > 0.0) {
            let at = inWorld(w, me, start).Get_Translation();
            let pos = Coord3D { x: at.X, y: at.Y, z: at.Z };
            show(w, Audience::Thing, Seen::Rope { who, number: number as u8, pos, length: rope.ropeLen, most: rope.ropeLenMax })
        }
    }
    pub fn onEnter(w: &mut W, ai: Ai) -> StateReturn {
        let (me, d) = (w.me().idx(), data::<ChinookAIUpdateModuleData>(w, ai.idx()));
        w.then(rank::ORDER, me, move |w| Object_setDisabledUntil(w, me, DisabledType::DISABLED_HELD, object::FOREVER));
        w[chinookOf(ai)].m_flightStatus = Flight::CHINOOK_DOING_COMBAT_DROP;
        loseSupplies(w, ai);
        let now = w.getFrame();
        let starts = Object::getPristineBonePositions(w, me, b"RopeStart", 1, MAX_BONES);
        let ends = Object::getPristineBonePositions(w, me, b"RopeEnd", 1, MAX_BONES);
        let hasRopes = crate::findThing(w, &d.m_ropeName).is_some();
        let mut ropes = Vec::new();
        for (start, end) in starts.iter().zip(&ends).take(d.m_numRopes as usize) {
            let at = inWorld(w, me, start).Get_Translation();
            let pos = Coord3D { x: at.X, y: at.Y, z: at.Z };
            let ground = TerrainLogic_getLayerHeight(w, pos.x, pos.y, TerrainLogic_getHighestLayerForDestination(w, &pos));
            let wait = w.int(d.m_perRopeDelayMin as i32, d.m_perRopeDelayMax as i32) as u32;
            ropes.push(RopeInfo {
                dropStartMtx: inWorld(w, me, end),
                ropeSpeed: 0.0,
                // Without a picture of a rope the C++ leaves speed and lengths of it unset; here they are 0.
                ropeLen: if hasRopes { 1.0 } else { 0.0 },
                ropeLenMax: if hasRopes { pos.z - ground - d.m_ropeFinalHeight } else { 0.0 },
                nextDropTime: now.wrapping_add(wait).wrapping_sub(d.m_perRopeDelayMin),
                ..Default::default()
            })
        }
        let isReady = !ropes.is_empty();
        showRopes(w, &ropes);
        let states = AIStateMachine::states(w, ai);
        w[states].m_ropes = ropes;
        if isReady { Continue } else { Failure }
    }
    /// Who is not on his rope any more. A closed fault: whoever was let into a high building is still above the ground, and was waited for for ever.
    fn isDone(w: &W, id: ObjectID) -> bool {
        w.findObjectByID(id).is_none_or(|it| w[it].isEffectivelyDead() || !Object::isAboveTerrain(w, it) || w.isOptimized() && w[it].m_containedBy.is_some())
    }
    pub fn update(w: &mut W, ai: Ai) -> StateReturn {
        let (me, now, d) = (w.me().idx(), w.getFrame(), data::<ChinookAIUpdateModuleData>(w, ai.idx()));
        if w[me].isEffectivelyDead() {
            return Failure;
        }
        let states = AIStateMachine::states(w, ai);
        let mut ropes = std::mem::take(&mut w[states].m_ropes);
        for rope in &mut ropes {
            rope.rappellerIDs.retain(|id| !isDone(w, *id))
        }
        let isComingDown = ropes.iter().any(|rope| rope.ropeLen < rope.ropeLenMax);
        // ok, now check each rope: if it's empty, or we're at the next drop time, spawn a new rappeller
        for rope in &mut ropes {
            if rope.ropeLen < rope.ropeLenMax {
                rope.ropeSpeed += rules(w).TheGlobalData.m_gravity.abs();
                if rope.ropeSpeed > d.m_ropeDropSpeed {
                    rope.ropeSpeed = d.m_ropeDropSpeed
                }
                rope.ropeLen += rope.ropeSpeed;
                if d.m_waitForRopesToDrop {
                    // can't use this rope till it's dropped all the way
                    rope.nextDropTime += 1;
                    continue;
                }
            }
            if now >= rope.nextDropTime
                && let Some(rappeller) = getPotentialRappeller(w, me)
            {
                let (goal, pos) = (AIStateMachine::getGoalObject(w, ai.idx()), w[ai].m_stateMachine.m_goalPosition);
                let Some(w) = w.asDeed() else { continue };
                letDown(w, me, rappeller, &rope.dropStartMtx, d.m_rappelSpeed, goal, &pos);
                rope.rappellerIDs.push(w.getID(rappeller));
                rope.nextDropTime = now + w.int(d.m_perRopeDelayMin as i32, d.m_perRopeDelayMax as i32) as u32
            }
        }
        if isComingDown {
            showRopes(w, &ropes)
        }
        let isInUse = ropes.iter().any(|rope| !rope.rappellerIDs.is_empty());
        w[states].m_ropes = ropes;
        if !isInUse && getPotentialRappeller(w, me).is_none() {
            return Success; // we're done!
        }
        Continue
    }
    fn letDown(w: &mut Now, me: Obj, rappeller: Obj, at: &Matrix3D, rappelSpeed: Real, goal: Option<Obj>, pos: &Coord3D) {
        if let Some(exit) = Object::getObjectExitInterface(w, me) {
            let kind = w[rappeller].m_template;
            // A closed fault: who is let down needs no door that somebody else may hold.
            let door = if w.isOptimized() { ExitDoorType::DOOR_1 } else { ExitInterface::reserveDoorForExit(w, exit, kind, Some(rappeller)) };
            if door != ExitDoorType::DOOR_NONE_AVAILABLE {
                ExitInterface::exitObjectViaDoor(w, exit, rappeller, door)
            }
        }
        let mut w = w.be(rappeller);
        setTransformMatrix(&mut w, at);
        if let Some(ai) = w[rappeller].m_ai.map(|ai| w.mine(ai)) {
            w[ai].m_desiredSpeed = rappelSpeed;
            AIUpdateInterface::aiRappelInto(&mut w, ai, goal, pos, AI)
        }
    }
    pub fn onExit(w: &mut W, ai: Ai) {
        let me = w.me().idx();
        w.then(rank::ORDER, me, move |w| {
            Object_clearDisabled(w, me, DisabledType::DISABLED_HELD);
        });
        w[chinookOf(ai)].m_flightStatus = Flight::CHINOOK_FLYING;
        let states = AIStateMachine::states(w, ai);
        let ropes = std::mem::take(&mut w[states].m_ropes);
        // They fall for so long until they are gone.
        let (who, time) = (w.getID(me), frames(w, 5 * LOGICFRAMES_PER_SECOND));
        show(w, Audience::Place, Seen::RopesFall { who, frames: time });
        if w[me].isEffectivelyDead() {
            // oops. drop the rangers.
            for rappeller in ropes.iter().flat_map(|rope| &rope.rappellerIDs).filter_map(|id| w.findObjectByID(*id)).collect::<Vec<_>>() {
                tellAI(w, rappeller, |w, ai| AIUpdateInterface::aiIdle(w, ai, AI))
            }
        }
    }
}

/// ChinookMoveToBldgState: to the place above which the ropes come down, as high as the building wants it
mod moveToBldg {
    use super::*;

    fn setPreferredHeight(w: &mut W, ai: Ai, height: Real, isAccurate: bool) {
        AIUpdateInterface::withCurLocomotor(w, ai, |loco, _| {
            loco.m_preferredHeight = height;
            loco.setFlag(Locomotor_LocoFlag::ULTRA_ACCURATE, isAccurate)
        });
    }
    pub fn onEnter(w: &mut W, ai: Ai) -> StateReturn {
        let d = data::<ChinookAIUpdateModuleData>(w, ai.idx());
        let m_oldPreferredHeight = AIUpdateInterface::getCurLocomotor(w, ai).map_or(0.0, |loco| loco.m_preferredHeight);
        let building =
            AIStateMachine::getGoalObject(w, ai.idx()).filter(|it| !w[*it].isEffectivelyDead() && Object::isKindOf(w, *it, KindOfType::KINDOF_STRUCTURE));
        let (at, above) = match building {
            Some(it) => (*w[it].getPosition(), w[it].m_geometryInfo.getMaxHeightAbovePosition() + d.m_minDropHeight),
            None => (w[ai].m_stateMachine.m_goalPosition, m_oldPreferredHeight),
        };
        let m_newPreferredHeight = if above < m_oldPreferredHeight { m_oldPreferredHeight } else { above };
        setPreferredHeight(w, ai, m_newPreferredHeight, true);
        let m_destZ = TerrainLogic_getLayerHeight(w, at.x, at.y, GROUND) + m_newPreferredHeight;
        let states = AIStateMachine::states(w, ai);
        w[states].m_chinookMoveToBldg = ChinookMoveToBldgState { m_oldPreferredHeight, m_newPreferredHeight, m_destZ };
        moveTo::enter(w, ai, &MOVES)
    }
    pub fn update(w: &mut W, ai: Ai) -> StateReturn {
        // the normal moveto state will bail when 2d pos matches; we need z, too
        let status = moveTo::go(w, ai, &MOVES);
        let destZ = w[AIStateMachine::states(w, ai)].m_chinookMoveToBldg.m_destZ;
        if status != Continue && (w[w.me()].getPosition().z - destZ).abs() > THRESH { Continue } else { status }
    }
    pub fn onExit(w: &mut W, ai: Ai, status: StateExitType) {
        let old = w[AIStateMachine::states(w, ai)].m_chinookMoveToBldg.m_oldPreferredHeight;
        setPreferredHeight(w, ai, old, false);
        internalMoveTo::onExit(w, ai, status, &MOVES)
    }
}

/// AIMoveToState in this machine: an order of AI_MOVE_TO may come between.
const MOVES: MoveTo = MoveTo { memory, computePath: internalMoveTo::computePath };
type Own = State<AIUpdateInterface>;
const fn moves(id: u32, next: u32) -> Own {
    State {
        onEnter: |w, ai| moveTo::enter(w, ai, &MOVES),
        update: |w, ai| moveTo::go(w, ai, &MOVES),
        onExit: |w, ai, status| internalMoveTo::onExit(w, ai, status, &MOVES),
        ..State::waits(id, next, AI_IDLE)
    }
}
const fn lands(id: u32, next: u32) -> Own {
    State {
        onEnter: |w, ai| takeoffOrLanding::onEnter(w, ai, true),
        update: takeoffOrLanding::update,
        onExit: |w, ai, _| takeoffOrLanding::onExit(w, ai, true),
        ..State::waits(id, next, AI_IDLE)
    }
}
const fn takesOff(id: u32, next: u32) -> Own {
    State {
        onEnter: |w, ai| takeoffOrLanding::onEnter(w, ai, false),
        update: takeoffOrLanding::update,
        onExit: |w, ai, _| takeoffOrLanding::onExit(w, ai, false),
        ..State::waits(id, next, AI_IDLE)
    }
}
const fn evacuates(id: u32, next: u32) -> Own {
    State { onEnter: evacuate, update: |_, _| Success, ..State::waits(id, next, AI_IDLE) }
}
/// ChinookAIStateMachine
static CHINOOK: [Own; AI_STATES.len() + OWN_STATES] = withOwn([
    takesOff(TAKING_OFF, AI_IDLE),
    lands(LANDING, AI_IDLE),
    moves(MOVE_TO_AND_LAND, LANDING),
    moves(MOVE_TO_AND_EVAC, LAND_AND_EVAC),
    lands(LAND_AND_EVAC, EVAC_AND_TAKEOFF),
    evacuates(EVAC_AND_TAKEOFF, TAKING_OFF),
    moves(MOVE_TO_AND_EVAC_AND_EXIT, LAND_AND_EVAC_AND_EXIT),
    lands(LAND_AND_EVAC_AND_EXIT, EVAC_AND_EXIT),
    evacuates(EVAC_AND_EXIT, TAKEOFF_AND_EXIT),
    takesOff(TAKEOFF_AND_EXIT, HEAD_OFF_MAP),
    State { onEnter: headOffMap::onEnter, update: headOffMap::update, ..State::waits(HEAD_OFF_MAP, AI_IDLE, AI_IDLE) },
    State {
        onEnter: moveToBldg::onEnter,
        update: moveToBldg::update,
        onExit: moveToBldg::onExit,
        ..State::waits(MOVE_TO_COMBAT_DROP, DO_COMBAT_DROP, AI_IDLE)
    },
    State {
        onEnter: combatDrop::onEnter,
        update: combatDrop::update,
        onExit: |w, ai, _| combatDrop::onExit(w, ai),
        ..State::waits(DO_COMBAT_DROP, AI_IDLE, AI_IDLE)
    },
    // ChinookRecordCreationState: Store the original position we are assigned to for exit.
    State {
        onEnter: |w, ai| {
            let pos = *w[w.me()].getPosition();
            w[chinookOf(ai)].m_originalPos = pos;
            Success
        },
        update: |_, _| Success,
        ..State::waits(MOVE_TO_AND_EVAC_AND_EXIT_INIT, MOVE_TO_AND_EVAC_AND_EXIT, AI_IDLE)
    },
]);
/// The states of every AI, and behind them those of its own
const fn withOwn(own: [Own; OWN_STATES]) -> [Own; AI_STATES.len() + OWN_STATES] {
    let mut all = [own[0]; AI_STATES.len() + OWN_STATES];
    let mut i = 0;
    while i < all.len() {
        all[i] = if i < AI_STATES.len() { AI_STATES[i] } else { own[i - AI_STATES.len()] };
        i += 1
    }
    all
}
static MACHINE: Machine<AIUpdateInterface> = Machine { states: &CHINOOK, ..AI_STATE_MACHINE };

fn isIdleForAll(w: &W, ai: Ai) -> bool {
    (AIUpdateInterface::AI.isIdle)(w, ai.idx())
}

impl ChinookAIUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            if let Some(states) = w[own::<Self>(this)].m_states {
                w[states].m_class = aiMachine::CHINOOK
            }
        }),
        update: Some(|w, this| Self::update(w, this.cast())),
        ai: Some(&Self::AI),
        truck: Some(&SupplyTruckInterface {
            isAvailableForSupplying: |w, this| {
                let Some(contain) = w.owner::<_, Object>(this).and_then(|me| w[me].m_contain) else { return false };
                !ContainModuleInterface::hasObjectsWantingToEnterOrExit(w, contain)
                    && ContainModuleInterface::getContainCount(w, contain) == 0
                    && (RTS::GENERALS() || !ContainModuleInterface::isSpecialOverlordStyleContainer(w, contain))
            },
            getUpgradedSupplyBoost: |w, this| {
                let player = w.owner::<_, Object>(this).and_then(|owner| Object::getControllingPlayer(w, owner));
                let lines = rules(w).TheUpgradeCenter.iter().find(|(_, it)| it.m_name[..] == *b"Upgrade_AmericaSupplyLines");
                let has = player.zip(lines).is_some_and(|(player, (_, lines))| w[player].hasUpgradeComplete(lines.m_upgradeMask));
                if has { data::<ChinookAIUpdateModuleData>(w, this).m_upgradedSupplyBoost } else { 0 }
            },
            ..truckInterface::<SupplyTruckAIUpdate>()
        }),
        ..ModuleClass::of::<Self>()
    };
    const AI: AIInterface = AIInterface {
        getMachine: |_, _| &MACHINE,
        aiDoCommand: Self::aiDoCommand,
        isIdle: |w, this| {
            // we need to do this because we enter an idle state briefly between takeoff/landing in these cases, but scripting relies on us never claiming to be "idle"...
            let it = &w[this.cast::<Self>()];
            !it.m_hasPendingCommand
                && (AIUpdateInterface::AI.isIdle)(w, this)
                // ditto: if we are waiting to disgorge some folks, we aren't 'idle'
                && !(it.m_flightStatus == Flight::CHINOOK_LANDED && w.owner::<_, Object>(this).is_some_and(|me| isWaitedFor(w, me)))
        },
        isAllowedToAdjustDestination: |w, this| {
            let it = &w[this.cast::<Self>()];
            it.m_flightStatus != Flight::CHINOOK_LANDED
                && (RTS::GENERALS() || !Self::mayGoAnywhere(w, this))
                && (AIUpdateInterface::AI.isAllowedToAdjustDestination)(w, this)
        },
        getBuildingToNotPathAround: |w, this| {
            let isDropping = [MOVE_TO_COMBAT_DROP, DO_COMBAT_DROP].contains(&w[this].getCurrentStateID());
            if isDropping { w[this].m_stateMachine.m_goalObjectID } else { NOBODY }
        },
        getAiFreeToExit: |w, this, exiter| {
            let status = w[this.cast::<Self>()].m_flightStatus;
            // A closed fault: whoever is told to get out while others go down the ropes jumps, and lives.
            let isRope = !w.isOptimized() && status == Flight::CHINOOK_DOING_COMBAT_DROP && Object::isKindOf(w, exiter, KindOfType::KINDOF_CAN_RAPPEL);
            if status == Flight::CHINOOK_LANDED || isRope { AIFreeToExitType::FREE_TO_EXIT } else { AIFreeToExitType::WAIT_TO_EXIT }
        },
        chooseLocomotorSet: |w, this, wst| {
            let isLanded = w[chinookOf(this)].m_flightStatus == Flight::CHINOOK_LANDED;
            AIUpdateInterface::chooseLocomotorSet(w, this, if isLanded { LocomotorSetType::LOCOMOTORSET_TAXIING } else { wst })
        },
        ..AIUpdateInterface::AI
    };
    /// Only its owner sees its locomotor: it is he who asks.
    fn mayGoAnywhere(w: &W, this: Idx<AIUpdateInterface>) -> bool {
        AIUpdateInterface::getCurLocomotor(w, w.mine(this)).is_some_and(|loco| loco.getFlag(Locomotor_LocoFlag::ALLOW_INVALID_POSITION))
    }

    fn setHealee(w: &mut W, pp: Idx<BehaviorModule>, add: bool) {
        let me = w.me().idx();
        if Parking::isHealee(w, pp, w.getID(me)) != add {
            w.then(rank::CLAIM, me, move |w| Parking::setHealee(w, pp, me, add))
        }
    }
    fn setAirfieldForHealing(w: &mut W, this: Chinook, id: ObjectID) {
        // make sure we de-register with current one, if any
        let old = w[this].m_airfieldForHealing;
        if old == id {
            return;
        }
        if let Some(pp) = getPP(w, old) {
            Self::setHealee(w, pp, false)
        }
        w[this].m_airfieldForHealing = id
    }

    fn setMyState(w: &mut W, ai: Ai, state: u32, target: Option<Obj>, pos: Option<&Coord3D>, source: CommandSourceType) {
        AIStateMachine::clear(w, ai);
        AIStateMachine::setGoalObject(w, ai, target);
        if let Some(pos) = pos {
            AIUpdateInterface::setGoalPositionClipped(w, ai, pos, source)
        }
        w[ai].m_lastCommandSource = source;
        AIStateMachine::setState(w, ai, AIStateType(state as i32));
    }

    // ---- its turn

    fn update(w: &mut W, this: Chinook) -> SleepTime {
        let state = w[this.up::<AIUpdateInterface>()].getCurrentStateID();
        if w.asDeed().is_none() && [MOVE_TO_COMBAT_DROP, DO_COMBAT_DROP].contains(&state) {
            let me = w.me().idx();
            w.then(rank::CONTAIN, me, move |w| {
                let this = w.mine(this.idx());
                Self::turn(w, this);
            });
            return UPDATE_SLEEP_NONE;
        }
        Self::turn(w, this)
    }
    fn turn(w: &mut W, this: Chinook) -> SleepTime {
        let (ai, me) = (this.up::<AIUpdateInterface>(), w.me().idx());
        let isLanded = |w: &W| w[this].m_flightStatus == Flight::CHINOOK_LANDED;
        match getPP(w, w[this].m_airfieldForHealing) {
            Some(pp) => {
                // A closed fault: it takes off in front of those who are about to get in.
                let isWaiting = w.isOptimized() && isWaitedFor(w, me);
                if isLanded(w) && !w[this].m_hasPendingCommand && isWhole(w, me) && !isWaiting {
                    // we're completely healed, so take off again
                    Self::setHealee(w, pp, false);
                    Self::setMyState(w, ai, TAKING_OFF, None, None, AI)
                } else {
                    let isThere = isLanded(w);
                    Self::setHealee(w, pp, isThere)
                }
            }
            None => w[this].m_airfieldForHealing = NOBODY,
        }

        // have to ask as all others do, because our own isIdle never says so when we have a pending command...
        if let Some(contain) = w[me].m_contain {
            let waitingToEnterOrExit = isWaitedFor(w, me);
            let isRepaired = w.isOptimized() && waitingToEnterOrExit;
            if isRepaired && w[this].m_flightStatus == Flight::CHINOOK_FLYING && AIStateMachine::isInGuardIdleState(w, ai) {
                // A closed fault: nobody gets into a helicopter that is on guard. It lands for him, and guards the same again.
                let victim = w.findObjectByID(w[ai].m_objectToGuard);
                let isObject = victim.is_some() && w[ai].m_guardTargetType[0] == GuardTargetType::GUARDTARGET_OBJECT;
                let guard = AICommandParms {
                    m_obj: victim,
                    m_pos: w[ai].m_locationToGuard,
                    m_intValue: w[ai].m_guardMode.0,
                    ..AICommandParms::new(if isObject { AICommandType::AICMD_GUARD_OBJECT } else { AICommandType::AICMD_GUARD_POSITION }, AI)
                };
                let stored = AICommandParmsStorage::store(w, &guard);
                (w[this].m_pendingCommand, w[this].m_hasPendingCommand) = (stored, true);
                Self::setMyState(w, ai, LANDING, None, None, AI)
            } else if isIdleForAll(w, ai) {
                let isForLater = isRepaired && isLanded(w) && w[this].m_pendingCommand.m_cmdSource == AI;
                if w[this].m_hasPendingCommand && !isForLater {
                    w[this].m_hasPendingCommand = false;
                    let parms = w[this].m_pendingCommand.reconstitute(w);
                    Self::aiDoCommand(w, ai, &parms)
                } else if waitingToEnterOrExit && !isLanded(w) {
                    Self::setMyState(w, ai, LANDING, None, None, AI)
                } else if !waitingToEnterOrExit && isLanded(w) && w[this].m_airfieldForHealing == NOBODY {
                    Self::setMyState(w, ai, TAKING_OFF, None, None, AI)
                }
            }
            // If we are attacking something, lets make sure our passengers follow suit
            if !RTS::GENERALS()
                && w.getFrame() % frames(w, 10) == 1
                && let Some(victim) = w.findObjectByID(w[ai].m_currentVictimID)
                && ContainModuleInterface::isPassengerAllowedToFire(w, contain, None)
            {
                for passenger in itemsIn(w, me) {
                    if w[passenger].m_ai.is_some_and(|ai| w.findObjectByID(w[ai].m_currentVictimID).is_none()) {
                        tellAI(w, passenger, move |w, ai| AIUpdateInterface::aiAttackObject(w, ai, victim, 999, AI))
                    }
                }
            }
        }
        SupplyTruckAIUpdate::update(w, this.up())
    }

    // ---- orders

    fn aiDoCommand(w: &mut W, ai: Ai, parms: &AICommandParms) {
        use AICommandType as C;
        let (this, me, cmd) = (chinookOf(ai), w.me().idx(), parms.m_cmd);
        // A closed fault: it flies off when it, or whoever is chosen with it, is told to get into something that it cannot get into.
        let mayEnter = |w: &W| parms.m_obj.is_some_and(|it| ActionManager_canEnterObject(w, me, it, parms.m_cmdSource, CanEnterType::DONT_CHECK_CAPACITY));
        if w.isOptimized() && cmd == C::AICMD_ENTER && !mayEnter(w) {
            return;
        }
        // A closed fault: who is being repaired flies off unhealed when another one lands on him, or when he is told once more to do what he does.
        let airfield = w[this].m_airfieldForHealing;
        let isOnGround = [Flight::CHINOOK_LANDING, Flight::CHINOOK_LANDED].contains(&w[this].m_flightStatus);
        let isTheSame = match cmd {
            C::AICMD_GET_REPAIRED => parms.m_obj.is_some_and(|it| w.getID(it) == airfield),
            _ => cmd == C::AICMD_MOVE_TO_POSITION && parms.m_cmdSource == AI,
        };
        if w.isOptimized() && airfield != NOBODY && isOnGround && isTheSame {
            return;
        }
        // this gets reset every time a command is issued. A closed fault: also by letting somebody out, and then nobody repairs it.
        if !w.isOptimized() || ![C::AICMD_EVACUATE, C::AICMD_EXIT].contains(&cmd) {
            Self::setAirfieldForHealing(w, this, NOBODY)
        }
        if !AIInterface::isAllowedToRespondToAiCommands(w, ai.idx(), parms) {
            return;
        }
        let waits = |w: &mut W| {
            let stored = AICommandParmsStorage::store(w, parms);
            (w[this].m_pendingCommand, w[this].m_hasPendingCommand) = (stored, true)
        };
        let status = w[this].m_flightStatus;
        if [Flight::CHINOOK_TAKING_OFF, Flight::CHINOOK_LANDING, Flight::CHINOOK_DOING_COMBAT_DROP].contains(&status) {
            // have to wait for takeoff or landing (or rappel) to complete, just store the sucker.
            return waits(w);
        }
        match cmd {
            // don't need (or want) to take off for these... just pass it thru.
            C::AICMD_IDLE | C::AICMD_BUSY | C::AICMD_FOLLOW_EXITPRODUCTION_PATH => {}
            C::AICMD_MOVE_TO_POSITION_AND_EVACUATE | C::AICMD_MOVE_TO_POSITION_AND_EVACUATE_AND_EXIT => {
                if status == Flight::CHINOOK_LANDED && !isNear(w[me].getPosition(), &parms.m_pos) {
                    // gotta take off first!
                    waits(w);
                    return Self::setMyState(w, ai, TAKING_OFF, None, None, AI);
                }
                // do this INSTEAD of the standard stuff
                let state = if cmd == C::AICMD_MOVE_TO_POSITION_AND_EVACUATE {
                    MOVE_TO_AND_EVAC
                } else if RTS::GENERALS() {
                    MOVE_TO_AND_EVAC_AND_EXIT
                } else {
                    MOVE_TO_AND_EVAC_AND_EXIT_INIT
                };
                return Self::setMyState(w, ai, state, None, Some(&parms.m_pos), AI);
            }
            C::AICMD_EXIT | C::AICMD_EVACUATE => {
                if status != Flight::CHINOOK_LANDED {
                    // gotta land first!
                    waits(w);
                    return Self::setMyState(w, ai, LANDING, None, None, AI);
                }
            }
            _ => {
                if status != Flight::CHINOOK_FLYING {
                    // gotta take off first!
                    waits(w);
                    return Self::setMyState(w, ai, TAKING_OFF, None, None, AI);
                }
            }
        }
        w[this].m_hasPendingCommand = false;
        match cmd {
            C::AICMD_GET_REPAIRED => Self::privateGetRepaired(w, ai, parms),
            C::AICMD_COMBATDROP => Self::privateCombatDrop(w, ai, parms),
            C::AICMD_IDLE | C::AICMD_ATTACK_OBJECT | C::AICMD_FORCE_ATTACK_OBJECT | C::AICMD_ATTACK_POSITION if !RTS::GENERALS() => {
                if cmd != C::AICMD_IDLE && !Object::isKindOf(w, me, KindOfType::KINDOF_CAN_ATTACK) {
                    return;
                }
                Self::tellPassengers(w, me, parms);
                SupplyTruckAIUpdate::aiDoCommand(w, ai, parms)
            }
            _ => SupplyTruckAIUpdate::aiDoCommand(w, ai, parms),
        }
    }
    /// What it is told is told to those who shoot out of it too, and to the gun that it carries.
    fn tellPassengers(w: &mut W, me: Obj, parms: &AICommandParms) {
        use AICommandType as C;
        let Some(contain) = w[me].m_contain else { return };
        let isDisabled = |w: &W, it: Obj| {
            let kinds = [DisabledType::DISABLED_HACKED, DisabledType::DISABLED_EMP, DisabledType::DISABLED_SUBDUED, DisabledType::DISABLED_PARALYZED];
            kinds.iter().any(|kind| w[it].isDisabledByType(*kind))
        };
        let rider = ContainModuleInterface::friend_getRider(w, contain);
        let mut whom = Vec::new();
        if parms.m_cmd == C::AICMD_IDLE {
            whom.extend(rider)
        } else if [CommandSourceType::CMD_FROM_PLAYER, CommandSourceType::CMD_FROM_SCRIPT].contains(&parms.m_cmdSource) {
            // As an extension of the normal attack, I may want to tell my passengers to attack too, but only if this is a direct command.  (As opposed to a passive aquire)
            whom.extend(
                itemsIn(w, me).into_iter().filter(|it| {
                    ContainModuleInterface::isPassengerAllowedToFire(w, contain, Some(*it)) && Object::isKindOf(w, *it, KindOfType::KINDOF_INFANTRY)
                }),
            );
            // The gattling upgrade or the guys in the bunker_not_a_bunker
            whom.extend(rider.filter(|it| Object::isKindOf(w, *it, KindOfType::KINDOF_PORTABLE_STRUCTURE) && !isDisabled(w, *it)))
        }
        for passenger in whom {
            let order = parms.clone();
            tellAI(w, passenger, move |w, ai| AIInterface::aiDoCommand(w, ai, &order))
        }
    }
    fn privateGetRepaired(w: &mut W, ai: Ai, parms: &AICommandParms) {
        // (If it is landing already, it has not come here.)
        let Some(depot) = parms.m_obj else { return };
        if !ActionManager_canGetRepairedAt(w, w.me().idx(), depot, parms.m_cmdSource) {
            return;
        }
        let id = w.getID(depot);
        Self::setAirfieldForHealing(w, chinookOf(ai), id);
        let (at, radius) = (*w[depot].getPosition(), w[depot].m_geometryInfo.m_boundingCircleRadius * 100.0);
        let pos = placeNear(w, &at, radius);
        Self::setMyState(w, ai, MOVE_TO_AND_LAND, None, Some(&pos), parms.m_cmdSource)
    }
    fn privateCombatDrop(w: &mut W, ai: Ai, parms: &AICommandParms) {
        let (me, target, source) = (w.me().idx(), parms.m_obj, parms.m_cmdSource);
        // when there is a target present, we must verify that we can logically do the action when we get commands from players (we'll assume AI knows what its doing)
        if source == CommandSourceType::CMD_FROM_PLAYER
            && target.is_some_and(|it| !ActionManager_canEnterObject(w, me, it, source, CanEnterType::COMBATDROP_INTO))
        {
            return;
        }
        let pos = match target {
            Some(_) => parms.m_pos,
            // if target is null, we are dropping at a pos, not into a bldg. in this case, ensure there is no structure at the pos... this can happen if you combat-drop into a spot in the fog-of-war.
            None => {
                let radius = w[me].m_geometryInfo.m_boundingCircleRadius * 100.0;
                placeNear(w, &parms.m_pos, radius)
            }
        };
        Self::setMyState(w, ai, MOVE_TO_COMBAT_DROP, target, Some(&pos), source)
    }
}
