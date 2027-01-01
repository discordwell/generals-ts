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

//! Translated to Rust and changed: JetAIUpdate.h and JetAIUpdate.cpp: who has a place on an airfield. A jet rolls to the runway, waits for it, takes off, comes back when it has no more ammunition, lands, rolls to its place and
//! loads there. A helicopter does the same without a runway.
//!
//! An airfield has one runway for several, and who gets it learns so at once. So whoever has to do with his airfield in the fast order has his whole turn as a deed of rank CLAIM, one after the other by lot, and an order that may
//! lead there is one too. Who flies and fights has his turn with all the others. `asksAirfield` and `orderAsksAirfield` say who is which, and `ask` is the only way from here to an airfield that changes it.

use crate::findThing;
use crate::parkingplacebehavior::isGone;
use ai::*;
use enums::*;
use fields::fields;
use math::basetype::{Coord3D, RTS, sqr};
use math::trig::{Cos, Sin};
use math::wwmath::WWMath;
use moving::{LocomotorMembers, PathMembers};
use object::{ParkingPlaceBehaviorInterface as Parking, *};
use weapons::WeaponMembers;
use xfer::{Saved, Snapshot, Xfer, xferVersion};

fields! {
    #[derive(Clone)]
    pub struct JetAIUpdate : AIUpdateInterface, state {
        /// remember this, so that if our producer dies, we have a place to circle aimlessly
        m_producerLocation: Coord3D, state;
        m_attackLocoExpireFrame: u32, state;
        m_attackersMissExpireFrame: u32, state;
        /// if nonzero, return to base at this frame when we are idle, even if not out of ammo
        m_returnToBaseFrame: u32, state;
        /// object(s) currently targeting us, if any
        m_targetedBy: Vec<ObjectID>, state;
        m_untargetableExpireFrame: u32, state;
        m_flags: i32, state;
        m_enginesOn: bool = true, state;
        m_mostRecentCommand: AICommandParmsStorage, state;
        /// The template of what is seen over whom it aims at
        m_lockonDrawable: ThingTemplateRef, state;
        m_landingPosForHelipadStuff: Coord3D, state;
    }
}
impl Snapshot for JetAIUpdate {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        let version = xferVersion(xfer, 2)?;
        self.base.xfer(xfer)?;
        self.m_producerLocation.xfer(xfer)?;
        self.m_mostRecentCommand.xfer(xfer)?;
        self.m_attackLocoExpireFrame.xfer(xfer)?;
        self.m_attackersMissExpireFrame.xfer(xfer)?;
        self.m_returnToBaseFrame.xfer(xfer)?;
        self.m_targetedBy.xfer(xfer)?;
        self.m_untargetableExpireFrame.xfer(xfer)?;
        self.m_lockonDrawable.xfer(xfer)?;
        self.m_flags.xfer(xfer)?;
        if version >= 2 { self.m_enginesOn.xfer(xfer) } else { Ok(()) }
    }
}
class!(JetAIUpdate = classes::JET_AI_UPDATE, shared, is AIUpdateInterface UpdateModule BehaviorModule);

use JetAIUpdate_FlagType as Flag;
/// What nobody can do without ammunition
const ATTACKS: [AICommandType; 11] = [
    AICommandType::AICMD_ATTACKMOVE_TO_POSITION,
    AICommandType::AICMD_ATTACK_AREA,
    AICommandType::AICMD_ATTACK_OBJECT,
    AICommandType::AICMD_ATTACK_POSITION,
    AICommandType::AICMD_ATTACK_TEAM,
    AICommandType::AICMD_FORCE_ATTACK_OBJECT,
    AICommandType::AICMD_GUARD_AREA,
    AICommandType::AICMD_GUARD_OBJECT,
    AICommandType::AICMD_GUARD_POSITION,
    AICommandType::AICMD_GUARD_RETALIATE,
    AICommandType::AICMD_HUNT,
];
type Jet = Mine<JetAIUpdate>;
const AI: CommandSourceType = CommandSourceType::CMD_FROM_AI;
const NOBODY: ObjectID = ObjectID::INVALID_ID;
const GROUND: PathfindLayerEnum = PathfindLayerEnum::LAYER_GROUND;
const PI: Real = std::f32::consts::PI;
/// As much lift as it wants
pub const BIGNUM: Real = 99999.0;

// JetAIStateType
const TAXI_FROM_HANGAR: u32 = 1001;
const TAKING_OFF_AWAIT_CLEARANCE: u32 = 1002;
const TAXI_TO_TAKEOFF: u32 = 1003;
const PAUSE_BEFORE_TAKEOFF: u32 = 1004;
const TAKING_OFF: u32 = 1005;
const LANDING_AWAIT_CLEARANCE: u32 = 1006;
const LANDING: u32 = 1007;
const TAXI_FROM_LANDING: u32 = 1008;
const ORIENT_FOR_PARKING_PLACE: u32 = 1009;
const RELOAD_AMMO: u32 = 1010;
const RETURNING_FOR_LANDING: u32 = 1011;
const RETURN_TO_DEAD_AIRFIELD: u32 = 1012;
const CIRCLING_DEAD_AIRFIELD: u32 = 1013;
const AI_IDLE: u32 = AIStateType::AI_IDLE.0 as u32;
const OWN_STATES: usize = 13;

fn jetOf(ai: Ai) -> Jet {
    ai.cast()
}
/// An airfield that still stands, and the module that has its places
fn getPP(w: &W, id: ObjectID) -> Option<(Obj, Idx<BehaviorModule>)> {
    let airfield = w.findObjectByID(id).filter(|it| {
        !w[*it].isEffectivelyDead() && Object::isKindOf(w, *it, KindOfType::KINDOF_FS_AIRFIELD) && !w[*it].testStatus(ObjectStatusTypes::OBJECT_STATUS_SOLD)
    })?;
    Some((airfield, Object::getParkingPlaceBehaviorInterface(w, airfield)?))
}
fn myPP(w: &W) -> Option<Idx<BehaviorModule>> {
    getPP(w, w[w.me()].m_producerID).map(|it| it.1)
}
/// He has no airfield any more. In the original he skips this step: so whose airfield goes while he comes home lands where it was, and falls to his death. Repaired, he is without one.
fn withoutAirfield(w: &W) -> StateReturn {
    if w.isOptimized() { Failure } else { Success }
}
/// A question that changes the airfield
fn ask<R>(w: &mut W, question: impl FnOnce(&mut Now, ObjectID) -> R) -> Option<R> {
    let id = w.getID(w.me().idx());
    let w = w.asDeed();
    debug_assert!(w.is_some(), "a jet asks its airfield in a turn and not in a deed");
    w.map(|w| question(w, id))
}
fn reserveSpace(w: &mut W, ai: Ai, pp: Idx<BehaviorModule>) -> Option<PPInfo> {
    let offset = JetAIUpdate::friend_getParkingOffset(w, jetOf(ai).idx());
    ask(w, |w, id| Parking::reserveSpace(w, pp, id, offset)).flatten()
}

/// A new airfield for somebody who has lost his: the nearest one that has a place for him. He has it then.
fn findSuitableAirfield(w: &mut W) -> Option<Obj> {
    let me = w.me().idx();
    let may = |it: Obj| {
        Object::isKindOf(w, it, KindOfType::KINDOF_FS_AIRFIELD)
            && !w[it].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION)
            && !w[it].testStatus(ObjectStatusTypes::OBJECT_STATUS_SOLD)
            && !w[it].isEffectivelyDead()
            && Object::getRelationship(w, me, it) == Relationship::ALLIES
    };
    const HUGE_DIST: Real = 1000000.0;
    let all = iterateObjectsNearToFar(w, Around::Thing(me), HUGE_DIST, DistanceCalculationType::FROM_CENTER_2D, may);
    all.into_iter().map(|it| it.0).find(|airfield| {
        let Some(pp) = Object::getParkingPlaceBehaviorInterface(w, *airfield) else { return false };
        ask(w, |w, id| Parking::reserveSpace(w, pp, id, 0.0)).flatten().is_some()
    })
}

/// On rails, so to speak: exactly to the point, and over ground where its wheels may not go
fn setPrecise(w: &mut W, ai: Ai, isPrecise: bool, mayGoAnywhere: bool) {
    AIUpdateInterface::withCurLocomotor(w, ai, |loco, _| {
        loco.setFlag(Locomotor_LocoFlag::PRECISE_Z_POS, isPrecise);
        loco.setFlag(Locomotor_LocoFlag::ULTRA_ACCURATE, isPrecise);
        if mayGoAnywhere {
            loco.setFlag(Locomotor_LocoFlag::ALLOW_INVALID_POSITION, isPrecise)
        }
    });
}
fn setMaxLift(w: &mut W, ai: Ai, lift: Real) {
    AIUpdateInterface::withCurLocomotor(w, ai, |loco, _| loco.m_maxLift = lift);
}
fn setProgress(w: &mut W, ai: Ai, isTakeoff: bool, isLanding: bool) {
    let jet = &mut w[jetOf(ai)];
    jet.setFlag(Flag::TAKEOFF_IN_PROGRESS, isTakeoff);
    jet.setFlag(Flag::LANDING_IN_PROGRESS, isLanding)
}
fn isDead(w: &W) -> bool {
    w[w.me()].isEffectivelyDead()
}
fn isOnDeck(w: &W) -> bool {
    w[w.me()].testStatus(ObjectStatusTypes::OBJECT_STATUS_DECK_HEIGHT_OFFSET)
}
fn isHelicopter(w: &W) -> bool {
    Object::isKindOf(w, w.me().idx(), KindOfType::KINDOF_PRODUCED_AT_HELIPAD)
}
fn ignoreAirfield(w: &mut W, ai: Ai) {
    w[ai].m_ignoreObstacleID = w[w.me()].m_producerID
}
/// From where it stands, straight over all these points
fn followPoints(w: &mut W, ai: Ai, points: &[Coord3D]) {
    let mut path = Path::newInstance();
    path.prependNode(w[w.me()].getPosition(), GROUND);
    path.m_isOptimized = true;
    points.iter().for_each(|point| path.appendNode(point, GROUND));
    AIUpdateInterface::friend_setPath(w, ai, Some(path));
    setPrecise(w, ai, true, true);
    ignoreAirfield(w, ai)
}

/// JetAwaitingRunwayState. Success: we have runway clearance
mod awaitingRunway {
    use super::*;

    pub fn onEnter(w: &mut W, ai: Ai, landing: bool) -> StateReturn {
        setProgress(w, ai, !landing, landing);
        w[jetOf(ai)].setFlag(Flag::ALLOW_CIRCLING, true);
        Continue
    }
    pub fn update(w: &mut W, ai: Ai, landing: bool) -> StateReturn {
        if isDead(w) {
            return Failure;
        }
        let Some(pp) = myPP(w) else { return withoutAirfield(w) };
        // gotta reserve a space in order to reserve a runway
        if reserveSpace(w, ai, pp).is_none() {
            return Failure;
        }
        if ask(w, |w, id| Parking::reserveRunway(w, pp, id, landing)) == Some(true) {
            return Success;
        }
        // If we're trying to take off an aircraft carrier and fail to reserve a runway, it's because we need to be at the front of the carrier queue. Therefore, we need to move forward whenever possible until we are in the front.
        if isOnDeck(w)
            && !landing
            && let Some(bestPos) = ask(w, |w, id| Parking::calcBestParkingAssignment(w, pp, id)).flatten()
        {
            let jet = &mut w[jetOf(ai)];
            jet.setFlag(Flag::TAXI_IN_PROGRESS, true);
            jet.setFlag(Flag::ALLOW_AIR_LOCO, false);
            AIInterface::chooseLocomotorSet(w, ai, LocomotorSetType::LOCOMOTORSET_TAXIING);
            followPoints(w, ai, &[bestPos])
        }
        // can't get a runway? gotta wait.
        AIInterface::setLocomotorGoalNone(w, ai);
        Continue
    }
    pub fn onExit(w: &mut W, ai: Ai, _: StateExitType) {
        setProgress(w, ai, false, false);
        w[jetOf(ai)].setFlag(Flag::ALLOW_CIRCLING, false)
    }
}

/// JetOrHeliCirclingDeadAirfieldState. Success: a new suitable airfield has appeared
mod circlingDeadAirfield {
    use super::*;
    const HOW_OFTEN_TO_CHECK: i32 = LOGICFRAMES_PER_SECOND;

    pub fn onEnter(w: &mut W, ai: Ai) -> StateReturn {
        // obscure case: if the jet wasn't spawned, but just placed directly on the map, it might not have an owning airfield, and it might be trying to return simply due to being idle, not out of ammo. so check and don't die in
        // that case, but just punt back out to idle.
        if !JetAIUpdate::isOutOfSpecialReloadAmmo(w, w.me().idx()) && w[w.me()].m_producerID == NOBODY {
            return Failure;
        }
        // just stay where we are.
        AIInterface::setLocomotorGoalNone(w, ai);
        checkLater(w, ai);
        // Play the "low fuel" voice whenever the craft is circling above the airfield.
        showUnitSound(w, b"VoiceLowFuel");
        Continue
    }
    fn checkLater(w: &mut W, ai: Ai) {
        let (states, time) = (AIStateMachine::states(w, ai), frames(w, HOW_OFTEN_TO_CHECK));
        w[states].m_checkAirfield = time as i32
    }
    pub fn update(w: &mut W, ai: Ai) -> StateReturn {
        AIInterface::setLocomotorGoalNone(w, ai);
        let me = w.me().idx();
        let damageRate = data::<JetAIUpdateModuleData>(w, ai.idx()).m_outOfAmmoDamagePerSecond;
        if damageRate > 0.0 {
            // since it's a percentage, multiply times the max health
            let m_amount = damageRate * secondsPerStep(w) * Object::getActiveBody(w, me).map_or(0.0, |body| w[body].m_maxHealth);
            let in_ = DamageInfoInput { m_damageType: DamageType::DAMAGE_UNRESISTABLE, m_deathType: DeathType::DEATH_NORMAL, m_amount, ..Default::default() };
            w.then(rank::DAMAGE, me, move |w| Object_attemptDamage(w, me, &mut DamageInfo { in_, ..Default::default() }))
        }
        let states = AIStateMachine::states(w, ai);
        w[states].m_checkAirfield -= 1;
        if w[states].m_checkAirfield <= 0 {
            checkLater(w, ai);
            if let Some(airfield) = findSuitableAirfield(w) {
                let (jet, airfield) = (w.me(), w.getID(airfield));
                w[jet].m_producerID = airfield;
                return Success;
            }
        }
        Continue
    }
}

/// JetOrHeliReturningToDeadAirfieldState. Success: we returned to the dead-airfield location
mod returningToDeadAirfield {
    use super::*;
    pub const CLASS: MoveTo = MoveTo { memory, computePath: internalMoveTo::computePath };

    pub fn onEnter(w: &mut W, ai: Ai) -> StateReturn {
        let goal = w[jetOf(ai)].m_producerLocation;
        let state = memory(w, ai);
        (state.m_goalPosition, state.m_adjustDestinations) = (goal, true);
        internalMoveTo::onEnter(w, ai, &CLASS)
    }
}

/// Where two lines cross that go on for ever. This solution uses the http://www.faqs.org/faqs/graphics/algorithms-faq/ Subject 1.03
fn intersectInfiniteLine2D((ax, ay, ao): (Real, Real, Real), (cx, cy, co): (Real, Real, Real)) -> Option<(Real, Real)> {
    let (bx, by) = (ax + Cos(ao), ay + Sin(ao));
    let (dx, dy) = (cx + Cos(co), cy + Sin(co));
    let denom = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
    if denom == 0.0 {
        return None; // the lines are parallel.
    }
    let r = ((ay - cy) * (dx - cx) - (ax - cx) * (dy - cy)) / denom;
    Some((ax + r * (bx - ax), ay + r * (by - ay)))
}
fn stdAngleDiff(a: Real, b: Real) -> Real {
    math::trig::normalizeAngle(a - b)
}

#[derive(Clone, Copy, PartialEq)]
enum Taxi {
    FromHangar,
    FromParking,
    ToParking,
}
/// JetOrHeliTaxiState: on the ground between hangar, parking place and runway
mod taxi {
    use super::*;
    const CLASS: MoveTo = MoveTo { memory, computePath: useExistingPath };

    /// AIMoveOutOfTheWayState::computePath
    fn useExistingPath(w: &mut W, ai: Ai, _: &MoveTo) -> bool {
        memory(w, ai).m_waitingForPath = true;
        if w[ai].m_isBlockedAndStuck {
            // don't repath, just stop.
            w[ai].setCanPathThroughUnits(true)
        }
        true
    }

    pub fn onEnter(w: &mut W, ai: Ai, mode: Taxi) -> StateReturn {
        w[ai].setCanPathThroughUnits(true);
        setProgress(w, ai, mode != Taxi::ToParking, mode == Taxi::ToParking);
        let jet = &mut w[jetOf(ai)];
        jet.setFlag(Flag::TAXI_IN_PROGRESS, true);
        jet.setFlag(Flag::ALLOW_AIR_LOCO, false);
        if mode == Taxi::ToParking {
            // Instantly reload flares.
            let me = w.me().idx();
            w.then(rank::ORDER, me, move |w| CountermeasuresBehavior_reloadCountermeasures(w, me))
        }
        AIInterface::chooseLocomotorSet(w, ai, LocomotorSetType::LOCOMOTORSET_TAXIING);
        let Some(pp) = myPP(w) else { return withoutAirfield(w) };
        let Some(info) = reserveSpace(w, ai, pp) else { return Failure }; // full?
        let Some(points) = points(w, mode, pp, &info) else { return Failure };
        memory(w, ai).m_waitingForPath = false;
        followPoints(w, ai, &points);
        // AIMoveOutOfTheWayState::onEnter: to the end of the way that it has
        let Some((goal, _)) = AIUpdateInterface::endOfPath(w, ai) else { return Failure };
        let state = memory(w, ai);
        (state.m_goalPosition, state.m_adjustDestinations) = (goal, !RTS::GENERALS());
        internalMoveTo::onEnter(w, ai, &CLASS)
    }
    /// Over which points it rolls. None if it has lost its place.
    fn points(w: &mut W, mode: Taxi, pp: Idx<BehaviorModule>, info: &PPInfo) -> Option<Vec<Coord3D>> {
        let (place, prep, angle) = (info.parkingSpace, info.runwayPrep, info.parkingOrientation);
        let id = w.getID(w.me().idx());
        // Straight out of its place first, and then to the runway
        let orient = WWMath::Atan2(prep.y - place.y, prep.x - place.x);
        let corner = if stdAngleDiff(orient, angle).abs() > PI / 128.0 {
            let crossing = intersectInfiniteLine2D((place.x, place.y, angle), (prep.x, prep.y, angle + PI / 2.0));
            crossing.map(|(x, y)| Coord3D { x, y, z: (place.z + prep.z) * 0.5 })
        } else {
            None
        };
        Some(match (mode, isOnDeck(w)) {
            (Taxi::ToParking, true) => {
                // We're on an aircraft carrier. We just landed... see if we can get a better space forward so we don't stop and pause at our initially assigned spot.
                let mut all = Parking::getTaxiLocations(w, pp, id);
                // A fault of the C++: when there is no better one it rolls on to the corner of the map at 0, 0, until it finds one on its way.
                all.push(ask(w, |w, id| Parking::calcBestParkingAssignment(w, pp, id)).flatten().unwrap_or(if w.isOptimized() {
                    prep
                } else {
                    Coord3D::default()
                }));
                all
            }
            (Taxi::ToParking, false) => [prep].into_iter().chain(corner).chain([place]).collect(),
            (Taxi::FromParking, true) => [info.runwayStart].into_iter().filter(|start| *start != prep).collect(),
            (Taxi::FromParking, false) => corner.into_iter().chain([prep, info.runwayStart]).collect(),
            (Taxi::FromHangar, true) => {
                let jet = w.me();
                if w[jet].testStatus(ObjectStatusTypes::OBJECT_STATUS_REASSIGN_PARKING) {
                    // This status means we are being reassigned a parking space. We're not actually moving from the hangar. So simply move to the new parking spot which was just switched from under us in FlightDeckBehavior::update()
                    w[jet].setStatus(ObjectStatusTypes::OBJECT_STATUS_REASSIGN_PARKING, false);
                    vec![prep]
                } else {
                    // Skip the first node because it's the creation location.
                    Parking::getCreationLocations(w, pp, id)?.into_iter().skip(1).chain([prep]).collect()
                }
            }
            (Taxi::FromHangar, false) => vec![place],
        })
    }
    pub fn update(w: &mut W, ai: Ai, mode: Taxi) -> StateReturn {
        if !RTS::GENERALS() && isDead(w) {
            return Failure;
        }
        // Keep checking to see if there is a better spot as it moves forward. If we find a better spot, then append the position to our move.
        // It is possible for your airfield to get destroyed while taxiing. jba [8/27/2003]
        if !RTS::GENERALS()
            && mode != Taxi::FromParking
            && let Some(pp) = myPP(w)
            && let Some(bestPos) = ask(w, |w, id| Parking::calcBestParkingAssignment(w, pp, id)).flatten()
            && let Some(path) = AIUpdateInterface::getPath(w, ai)
        {
            w[path].appendNode(&bestPos, GROUND)
        }
        internalMoveTo::update(w, ai, &CLASS)
    }
    pub fn onExit(w: &mut W, ai: Ai, status: StateExitType) {
        setPrecise(w, ai, false, true);
        setProgress(w, ai, false, false);
        w[jetOf(ai)].setFlag(Flag::TAXI_IN_PROGRESS, false);
        internalMoveTo::onExit(w, ai, status, &CLASS);
        AIUpdateInterface::destroyPath(w, ai);
        w[ai].setCanPathThroughUnits(false);
        w[ai].clearMoveOutOfWay()
    }
}

/// JetTakeoffOrLandingState: on the runway and off it, or down to it
mod takeoffOrLanding {
    use super::*;

    fn remembers(w: &W, ai: Ai) -> JetTakeoffOrLandingState {
        w[AIStateMachine::states(w, ai)].m_jetTakeoffOrLanding.clone()
    }
    pub fn onEnter(w: &mut W, ai: Ai, landing: bool) -> StateReturn {
        if isDead(w) {
            return Failure;
        }
        setProgress(w, ai, !landing, landing);
        w[jetOf(ai)].setFlag(Flag::ALLOW_AIR_LOCO, true);
        AIInterface::chooseLocomotorSet(w, ai, LocomotorSetType::LOCOMOTORSET_NORMAL);
        let damage = Object::getActiveBody(w, w.me().idx()).map_or(BodyDamageType::BODY_PRISTINE, |body| w[body].m_curDamageState);
        let had = AIUpdateInterface::withCurLocomotor(w, ai, |loco, w| {
            loco.m_maxLift = BIGNUM;
            let (m_maxLift, m_maxSpeed) = (loco.getMaxLift(w, damage), loco.getMaxSpeedForCondition(w, damage));
            if landing {
                loco.m_maxSpeed = loco.template(w).m_minSpeed
            } else {
                loco.m_maxLift = 0.0
            }
            JetTakeoffOrLandingState { m_maxLift, m_maxSpeed, m_landingSoundPlayed: false }
        });
        let states = AIStateMachine::states(w, ai);
        w[states].m_jetTakeoffOrLanding = had.unwrap_or_default();
        setPrecise(w, ai, true, false);
        ignoreAirfield(w, ai);
        let Some(pp) = myPP(w) else { return withoutAirfield(w) };
        let Some(info) = reserveSpace(w, ai, pp) else { return Failure }; // it's full.
        // only check this for landing; we might have already given up the reservation to the guy behind us for takeoff
        if landing && ask(w, |w, id| Parking::reserveRunway(w, pp, id, landing)) != Some(true) {
            return Failure;
        }
        let path = if !landing {
            vec![Coord3D { z: info.runwayApproach.z, ..info.runwayEnd }, info.runwayExit]
        } else if isOnDeck(w) {
            // Assigned to an aircraft carrier which has separate landing strips.
            vec![info.runwayApproach, info.runwayLandingStart, info.runwayLandingEnd]
        } else {
            // Assigned to an airstrip -- land the same way we took off but in reverse.
            vec![info.runwayApproach, info.runwayEnd, info.runwayStart]
        };
        w[states].m_goalPath = path;
        memory(w, ai).m_adjustDestinations = false;
        followPath::begin(w, ai)
    }

    pub fn update(w: &mut W, ai: Ai, landing: bool) -> StateReturn {
        if isDead(w) {
            return Failure;
        }
        let pp = myPP(w);
        if landing {
            setMaxLift(w, ai, BIGNUM);
            if !remembers(w, ai).m_landingSoundPlayed {
                const Z_SLOP: Real = 0.25;
                let at = *w[w.me()].getPosition();
                let mut groundZ = TerrainLogic_getLayerHeight(w, at.x, at.y, TerrainLogic_getHighestLayerForDestination(w, &at));
                if let Some(pp) = pp {
                    groundZ += Parking::getLandingDeckHeightOffset(w, pp)
                }
                if at.z - Z_SLOP <= groundZ {
                    let states = AIStateMachine::states(w, ai);
                    w[states].m_jetTakeoffOrLanding.m_landingSoundPlayed = true;
                    showMiscSound(w, b"AircraftWheelScreech")
                }
            }
            return followPath::update(w, ai);
        }
        if let Some(pp) = pp {
            ask(w, |w, id| Parking::transferRunwayReservationToNextInLineForTakeoff(w, pp, id));
        }
        let had = remembers(w, ai);
        // Calculate the distance of the jet from the end of the runway as a ratio from the start. As it approaches the end of the runway, the plane will gain more lift, even if it's already going quickly. Using speed for lift is bad
        // in the case of the aircraft carrier, because we don't want it to take off quickly.
        let ratio = if RTS::GENERALS() {
            let speed = w[w.me()].m_physics.map_or(0.0, |physics| {
                let physics = w.mine(physics);
                w[physics].getVelocityMagnitude()
            });
            speed / (had.m_maxSpeed * data::<JetAIUpdateModuleData>(w, ai.idx()).m_takeoffSpeedForMaxLift)
        } else {
            let id = w.getID(w.me().idx());
            // If the airfield has given our place away the C++ has no numbers here, and without an airfield it stops. Whoever has neither is in the air already.
            pp.and_then(|pp| Parking::calcPPInfo(w, pp, id)).map_or(1.0, |info| {
                let dist = (info.runwayEnd - *w[w.me()].getPosition()).length();
                // (A runway without a length is none.)
                let ratio = if info.runwayTakeoffDist > 0.0 { 1.0 - dist / info.runwayTakeoffDist } else { 1.0 };
                ratio * ratio
            })
        };
        let ratio = if ratio < 0.0 {
            0.0
        } else if ratio > 1.0 {
            1.0
        } else {
            ratio
        };
        setMaxLift(w, ai, had.m_maxLift * ratio);
        followPath::update(w, ai)
    }

    pub fn onExit(w: &mut W, ai: Ai, status: StateExitType, landing: bool) {
        followPath::onExit(w, ai, status);
        setProgress(w, ai, false, false);
        JetAIUpdate::friend_enableAfterburners(w, jetOf(ai), false);
        leaveRunway(w, ai);
        let pp = myPP(w);
        if !landing {
            releaseSpaceInTheAir(w, ai, pp)
        }
        if let Some(pp) = pp {
            ask(w, |w, id| Parking::releaseRunway(w, pp, id));
        }
    }
}
/// What both kinds have in common when they are in the air, or down
fn leaveRunway(w: &mut W, ai: Ai) {
    setPrecise(w, ai, false, false);
    // don't restore lift if dead -- this may fight with JetSlowDeathBehavior!
    if !isDead(w) {
        setMaxLift(w, ai, BIGNUM)
    }
    w[ai].m_ignoreObstacleID = NOBODY
}
fn releaseSpaceInTheAir(w: &mut W, ai: Ai, pp: Option<Idx<BehaviorModule>>) {
    if let Some(pp) = pp
        && !data::<JetAIUpdateModuleData>(w, ai.idx()).m_keepsParkingSpaceWhenAirborne
    {
        ask(w, |w, id| Parking::releaseSpace(w, pp, id));
    }
}

/// HeliTakeoffOrLandingState: straight up or down
mod heliTakeoffOrLanding {
    use super::*;

    pub fn onEnter(w: &mut W, ai: Ai, landing: bool) -> StateReturn {
        setProgress(w, ai, !landing, landing);
        w[jetOf(ai)].setFlag(Flag::ALLOW_AIR_LOCO, true);
        AIInterface::chooseLocomotorSet(w, ai, LocomotorSetType::LOCOMOTORSET_NORMAL);
        setPrecise(w, ai, true, false);
        ignoreAirfield(w, ai);
        let Some(pp) = myPP(w) else { return withoutAirfield(w) };
        let jet = w.me();
        let (m_parkingLoc, m_parkingOrientation, height) = if isHelicopter(w) {
            let place = if landing { w[jetOf(ai)].m_landingPosForHelipadStuff } else { *w[jet].getPosition() };
            (place, w[jet].getOrientation(), Parking::getApproachHeight(w, pp) + Parking::getLandingDeckHeightOffset(w, pp))
        } else {
            let Some(info) = reserveSpace(w, ai, pp) else { return Failure }; // full?
            (info.parkingSpace, info.parkingOrientation, info.runwayApproach.z - info.runwayEnd.z)
        };
        let landingApproach = Coord3D { z: m_parkingLoc.z + height, ..m_parkingLoc };
        let m_path = if landing { [landingApproach, m_parkingLoc] } else { [m_parkingLoc, landingApproach] };
        let states = AIStateMachine::states(w, ai);
        w[states].m_heliTakeoffOrLanding = HeliTakeoffOrLandingState { m_path, m_index: 0, m_parkingLoc, m_parkingOrientation };
        Continue
    }
    pub fn update(w: &mut W, ai: Ai, landing: bool) -> StateReturn {
        const THRESH: Real = 3.0;
        if isDead(w) {
            return Failure;
        }
        let states = AIStateMachine::states(w, ai);
        let index = w[states].m_heliTakeoffOrLanding.m_index as usize;
        let mut goal = w[states].m_heliTakeoffOrLanding.m_path[index];
        if isHelicopter(w) || !landing {
            let set = AIUpdateInterface::getLocomotorSet(w, ai);
            Pathfinder_adjustDestination(w, set, &mut goal, None);
            Pathfinder_updateGoal(w, &goal, GROUND);
            w[states].m_heliTakeoffOrLanding.m_path[index] = goal
        }
        w[ai].setLocomotorGoalPositionExplicit(&goal);
        let at = *w[w.me()].getPosition();
        if sqr(at.x - goal.x) + sqr(at.y - goal.y) + sqr(at.z - goal.z) <= THRESH * THRESH {
            w[states].m_heliTakeoffOrLanding.m_index += 1
        }
        if w[states].m_heliTakeoffOrLanding.m_index >= 2 { Success } else { Continue }
    }
    pub fn onExit(w: &mut W, ai: Ai, landing: bool) {
        setProgress(w, ai, false, false);
        leaveRunway(w, ai);
        if landing {
            w[jetOf(ai)].setFlag(Flag::ALLOW_AIR_LOCO, false);
            AIInterface::chooseLocomotorSet(w, ai, LocomotorSetType::LOCOMOTORSET_TAXIING);
        } else {
            let pp = myPP(w);
            releaseSpaceInTheAir(w, ai, pp)
        }
    }
}

/// JetOrHeliParkOrientState: it turns on its place
mod parkOrient {
    use super::*;

    pub fn onEnter(w: &mut W, ai: Ai) -> StateReturn {
        if isHelicopter(w) {
            return Success;
        }
        setProgress(w, ai, false, true);
        ignoreAirfield(w, ai);
        Continue
    }
    pub fn update(w: &mut W, ai: Ai) -> StateReturn {
        const THRESH: Real = 0.001;
        if isDead(w) {
            return Failure;
        }
        let Some(pp) = myPP(w) else { return Failure };
        let Some(info) = reserveSpace(w, ai, pp) else { return Failure };
        let jet = w.me();
        if stdAngleDiff(w[jet].getOrientation(), info.parkingOrientation).abs() <= THRESH {
            return Success;
        }
        // magically position it correctly.
        if let Some(physics) = w[jet].m_physics {
            let physics = w.mine(physics);
            w[physics].scrubVelocity2D(0.0)
        }
        let place = if isOnDeck(w) { info.runwayPrep } else { info.parkingSpace };
        let z = w[jet].getPosition().z;
        setPosition(w, &Coord3D { z, ..place });
        w[ai].setLocomotorGoalOrientation(info.parkingOrientation);
        Continue
    }
    pub fn onExit(w: &mut W, ai: Ai) {
        setProgress(w, ai, false, false);
        w[ai].m_ignoreObstacleID = NOBODY
    }
}

/// JetPauseBeforeTakeoffState: it turns to the runway, runs its engines up and waits for those on the runways beside it
mod pauseBeforeTakeoff {
    use super::*;

    /// Somebody of this airfield is still rolling to his runway: then all take off together.
    fn findWaiter(w: &mut W, ai: Ai) -> bool {
        let Some(pp) = myPP(w) else { return false };
        for i in 0..Parking::getRunwayCount(w, pp) {
            let other = ask(w, |w, _| Parking::getRunwayReservation(w, pp, i, RunwayReservationType::RESERVATION_TAKEOFF)).unwrap_or_default();
            let Some(otherJet) = w.findObjectByID(other).filter(|it| *it != w.me().idx()) else { continue };
            if w[otherJet].m_ai.is_some_and(|ai| w[ai].getCurrentStateID() == TAXI_TO_TAKEOFF) {
                let states = AIStateMachine::states(w, ai);
                let it = &mut w[states].m_pauseBeforeTakeoff;
                if it.m_waitedForTaxiID == NOBODY {
                    it.m_waitedForTaxiID = other
                }
                return true;
            }
        }
        false
    }
    pub fn onEnter(w: &mut W, ai: Ai) -> StateReturn {
        setProgress(w, ai, true, false);
        let states = AIStateMachine::states(w, ai);
        w[states].m_pauseBeforeTakeoff = JetPauseBeforeTakeoffState { m_waitedForTaxiID: NOBODY, ..Default::default() };
        let Some(pp) = myPP(w) else { return Success }; // no airfield? just skip this step.
        let Some(info) = reserveSpace(w, ai, pp) else { return Success }; // full?
        AIStateMachine::setGoalPosition(w, ai, &info.runwayEnd);
        face::onEnter(w, ai, false)
    }
    pub fn update(w: &mut W, ai: Ai) -> StateReturn {
        if isDead(w) {
            return Failure;
        }
        // always call this.
        let superStatus = face::update(w, ai, false);
        if findWaiter(w, ai) {
            return Continue;
        }
        let (now, states, id) = (w.getFrame(), AIStateMachine::states(w, ai), w.getID(w.me().idx()));
        if !w[states].m_pauseBeforeTakeoff.m_resetTimer {
            // we had to wait, but now everyone else is ready, so restart our countdown.
            let (pause, one, two) = (data::<JetAIUpdateModuleData>(w, ai.idx()).m_takeoffPause, frames(w, 1), frames(w, 2));
            let it = &mut w[states].m_pauseBeforeTakeoff;
            it.m_when = now + pause;
            if it.m_waitedForTaxiID == NOBODY {
                it.m_waitedForTaxiID = id; // just so we don't pick up anyone else
                it.m_whenTransfer = now + one
            } else {
                it.m_whenTransfer = now + two // 2 seems odd, but is correct
            }
            it.m_resetTimer = true
        }
        if !std::mem::replace(&mut w[states].m_pauseBeforeTakeoff.m_afterburners, true) {
            JetAIUpdate::friend_enableAfterburners(w, jetOf(ai), true)
        }
        // once we start the final wait, release the runways for guys behind us, so they can start taxiing
        if let Some(pp) = myPP(w)
            && now >= w[states].m_pauseBeforeTakeoff.m_whenTransfer
        {
            ask(w, |w, id| Parking::transferRunwayReservationToNextInLineForTakeoff(w, pp, id));
        }
        if now >= w[states].m_pauseBeforeTakeoff.m_when { superStatus } else { Continue }
    }
}

/// JetOrHeliReloadAmmoState
mod reloadAmmo {
    use super::*;

    fn guns(w: &W) -> Vec<Mine<Weapon>> {
        w[w.me()].m_weaponSet.m_weapons.iter().flatten().map(|weapon| w.mine(*weapon)).collect()
    }
    fn clipSize(w: &W, weapon: Mine<Weapon>) -> i32 {
        rules(w).TheWeaponStore[w[weapon].m_template].m_clipSize
    }
    pub fn onEnter(w: &mut W, ai: Ai) -> StateReturn {
        setProgress(w, ai, false, false);
        w[jetOf(ai)].setFlag(Flag::USE_SPECIAL_RETURN_LOCO, false);
        let me = w.me().idx();
        let mut m_reloadTime = 1;
        for weapon in guns(w) {
            let t = &rules(w).TheWeaponStore[w[weapon].m_template];
            let mut time = t.getClipReloadTime(&Weapon::computeBonus(w, t, me, 0));
            if t.m_clipSize > 0 {
                // bias by amount empty.
                let needed = t.m_clipSize - Weapon::getRemainingAmmo(w, weapon.idx()) as i32;
                time = time * needed / t.m_clipSize
            }
            m_reloadTime = m_reloadTime.max(time as u32)
        }
        let states = AIStateMachine::states(w, ai);
        w[states].m_reloadAmmo = JetOrHeliReloadAmmoState { m_reloadTime, m_reloadDoneFrame: m_reloadTime + w.getFrame() };
        Continue
    }
    pub fn update(w: &mut W, ai: Ai) -> StateReturn {
        if w.isOptimized() && myPP(w).is_none() {
            return Failure; // see HELI_REPAIRED
        }
        let now = w.getFrame();
        let it = w[AIStateMachine::states(w, ai)].m_reloadAmmo.clone();
        let percent =
            if now >= it.m_reloadDoneFrame { 1.0 } else { it.m_reloadTime.wrapping_sub(it.m_reloadDoneFrame - now) as Real / it.m_reloadTime as Real };
        let mut allDone = true;
        for weapon in guns(w) {
            Weapon::setClipPercentFull(w, weapon, percent, false);
            allDone &= Weapon::getRemainingAmmo(w, weapon.idx()) == clipSize(w, weapon) as u32
        }
        if allDone { Success } else { Continue }
    }
}

/// JetOrHeliReturnForLandingState. Success: we are close enough to a friendly airfield to land
mod returnForLanding {
    use super::*;
    pub const CLASS: MoveTo = MoveTo { memory, computePath: internalMoveTo::computePath };

    pub fn onEnter(w: &mut W, ai: Ai) -> StateReturn {
        let jet = w.me();
        let pp = match myPP(w) {
            Some(pp) => pp,
            None => {
                // nuke the producer id, since it's dead
                w[jet].m_producerID = NOBODY;
                let Some(airfield) = findSuitableAirfield(w) else { return Failure };
                let id = w.getID(airfield);
                let Some((_, pp)) = getPP(w, id) else { return Failure };
                w[jet].m_producerID = id;
                pp
            }
        };
        let goal = if isHelicopter(w) {
            w[jetOf(ai)].m_landingPosForHelipadStuff
        } else {
            let Some(info) = reserveSpace(w, ai, pp) else { return Failure }; // full?
            if data::<JetAIUpdateModuleData>(w, ai.idx()).m_needsRunway { info.runwayApproach } else { info.parkingSpace }
        };
        let state = memory(w, ai);
        (state.m_goalPosition, state.m_adjustDestinations) = (goal, false); // precision is necessary
        internalMoveTo::onEnter(w, ai, &CLASS)
    }
}

type Own = State<AIUpdateInterface>;
/// The states of every AI, and behind them those of its own. None of these can be entered by an order.
const fn withOwn(own: [Own; OWN_STATES]) -> [Own; AI_STATES.len() + OWN_STATES] {
    let mut all = [own[0]; AI_STATES.len() + OWN_STATES];
    let mut i = 0;
    while i < all.len() {
        all[i] = if i < AI_STATES.len() { AI_STATES[i] } else { own[i - AI_STATES.len()] };
        i += 1
    }
    all
}
const NOT_USED: Own = State::waits(u32::MAX, AI_IDLE, AI_IDLE);
const RETURNS: Own = State {
    onEnter: returnForLanding::onEnter,
    update: |w, ai| internalMoveTo::update(w, ai, &returnForLanding::CLASS),
    onExit: |w, ai, status| internalMoveTo::onExit(w, ai, status, &returnForLanding::CLASS),
    ..State::waits(RETURNING_FOR_LANDING, LANDING_AWAIT_CLEARANCE, RETURN_TO_DEAD_AIRFIELD)
};
const RETURNS_TO_DEAD: Own = State {
    onEnter: returningToDeadAirfield::onEnter,
    update: |w, ai| internalMoveTo::update(w, ai, &returningToDeadAirfield::CLASS),
    onExit: |w, ai, status| internalMoveTo::onExit(w, ai, status, &returningToDeadAirfield::CLASS),
    ..State::waits(RETURN_TO_DEAD_AIRFIELD, CIRCLING_DEAD_AIRFIELD, RETURN_TO_DEAD_AIRFIELD)
};
const CIRCLES: Own =
    State { onEnter: circlingDeadAirfield::onEnter, update: circlingDeadAirfield::update, ..State::waits(CIRCLING_DEAD_AIRFIELD, AI_IDLE, AI_IDLE) };
const RELOADS: Own = State {
    onEnter: reloadAmmo::onEnter,
    update: reloadAmmo::update,
    onExit: |w, ai, _| setProgress(w, ai, false, false),
    ..State::waits(RELOAD_AMMO, AI_IDLE, AI_IDLE)
};
const fn turnsOnItsPlace(next: u32) -> Own {
    State {
        onEnter: parkOrient::onEnter,
        update: parkOrient::update,
        onExit: |w, ai, _| parkOrient::onExit(w, ai),
        ..State::waits(ORIENT_FOR_PARKING_PLACE, next, AI_IDLE)
    }
}
const fn leavesHangar(next: u32) -> Own {
    State {
        onEnter: |w, ai| taxi::onEnter(w, ai, Taxi::FromHangar),
        update: |w, ai| taxi::update(w, ai, Taxi::FromHangar),
        onExit: taxi::onExit,
        ..State::waits(TAXI_FROM_HANGAR, next, AI_IDLE)
    }
}
/// JetAIStateMachine
static JET: [Own; AI_STATES.len() + OWN_STATES] = withOwn([
    leavesHangar(ORIENT_FOR_PARKING_PLACE),
    State {
        onEnter: |w, ai| awaitingRunway::onEnter(w, ai, false),
        update: |w, ai| awaitingRunway::update(w, ai, false),
        onExit: awaitingRunway::onExit,
        ..State::waits(TAKING_OFF_AWAIT_CLEARANCE, TAXI_TO_TAKEOFF, AI_IDLE)
    },
    State {
        onEnter: |w, ai| taxi::onEnter(w, ai, Taxi::FromParking),
        update: |w, ai| taxi::update(w, ai, Taxi::FromParking),
        onExit: taxi::onExit,
        ..State::waits(TAXI_TO_TAKEOFF, PAUSE_BEFORE_TAKEOFF, AI_IDLE)
    },
    State {
        onEnter: pauseBeforeTakeoff::onEnter,
        update: pauseBeforeTakeoff::update,
        onExit: |w, ai, _| setProgress(w, ai, false, false),
        ..State::waits(PAUSE_BEFORE_TAKEOFF, TAKING_OFF, AI_IDLE)
    },
    State {
        onEnter: |w, ai| takeoffOrLanding::onEnter(w, ai, false),
        update: |w, ai| takeoffOrLanding::update(w, ai, false),
        onExit: |w, ai, status| takeoffOrLanding::onExit(w, ai, status, false),
        ..State::waits(TAKING_OFF, AI_IDLE, AI_IDLE)
    },
    State {
        onEnter: |w, ai| awaitingRunway::onEnter(w, ai, true),
        update: |w, ai| awaitingRunway::update(w, ai, true),
        onExit: awaitingRunway::onExit,
        ..State::waits(LANDING_AWAIT_CLEARANCE, LANDING, AI_IDLE)
    },
    State {
        onEnter: |w, ai| takeoffOrLanding::onEnter(w, ai, true),
        update: |w, ai| takeoffOrLanding::update(w, ai, true),
        onExit: |w, ai, status| takeoffOrLanding::onExit(w, ai, status, true),
        ..State::waits(LANDING, TAXI_FROM_LANDING, AI_IDLE)
    },
    State {
        onEnter: |w, ai| taxi::onEnter(w, ai, Taxi::ToParking),
        update: |w, ai| taxi::update(w, ai, Taxi::ToParking),
        onExit: taxi::onExit,
        ..State::waits(TAXI_FROM_LANDING, ORIENT_FOR_PARKING_PLACE, AI_IDLE)
    },
    turnsOnItsPlace(RELOAD_AMMO),
    RELOADS,
    RETURNS,
    RETURNS_TO_DEAD,
    CIRCLES,
]);
/// SuccessState: a helicopter needs no clearance.
const fn succeeds(id: u32, next: u32) -> Own {
    State { onEnter: |_, _| Success, update: |_, _| Success, ..State::waits(id, next, AI_IDLE) }
}
/// HeliAIStateMachine. `without`: what it does when its airfield has gone while it was there
const fn heliStates(without: u32) -> [Own; AI_STATES.len() + OWN_STATES] {
    withOwn([
        leavesHangar(AI_IDLE),
        succeeds(TAKING_OFF_AWAIT_CLEARANCE, TAKING_OFF),
        NOT_USED,
        NOT_USED,
        State {
            onEnter: |w, ai| heliTakeoffOrLanding::onEnter(w, ai, false),
            update: |w, ai| heliTakeoffOrLanding::update(w, ai, false),
            onExit: |w, ai, _| heliTakeoffOrLanding::onExit(w, ai, false),
            ..State::waits(TAKING_OFF, AI_IDLE, AI_IDLE)
        },
        succeeds(LANDING_AWAIT_CLEARANCE, ORIENT_FOR_PARKING_PLACE),
        State {
            onEnter: |w, ai| heliTakeoffOrLanding::onEnter(w, ai, true),
            update: |w, ai| heliTakeoffOrLanding::update(w, ai, true),
            onExit: |w, ai, _| heliTakeoffOrLanding::onExit(w, ai, true),
            failure: without,
            ..State::waits(LANDING, RELOAD_AMMO, AI_IDLE)
        },
        NOT_USED,
        turnsOnItsPlace(LANDING),
        State { failure: without, ..RELOADS },
        RETURNS,
        RETURNS_TO_DEAD,
        CIRCLES,
    ])
}
static HELI: [Own; AI_STATES.len() + OWN_STATES] = heliStates(AI_IDLE);
/// A closed fault: it never takes off again by itself.
static HELI_REPAIRED: [Own; AI_STATES.len() + OWN_STATES] = heliStates(TAKING_OFF);
static JET_MACHINE: Machine<AIUpdateInterface> = Machine { states: &JET, ..AI_STATE_MACHINE };
static HELI_MACHINE: Machine<AIUpdateInterface> = Machine { states: &HELI, ..AI_STATE_MACHINE };
static HELI_MACHINE_REPAIRED: Machine<AIUpdateInterface> = Machine { states: &HELI_REPAIRED, ..AI_STATE_MACHINE };

fn isIdleForAll(w: &W, ai: Ai) -> bool {
    (AIUpdateInterface::AI.isIdle)(w, ai.idx())
}
fn setState(w: &mut W, ai: Ai, state: u32) {
    w[ai].m_lastCommandSource = AI;
    AIStateMachine::setState(w, ai, AIStateType(state as i32));
}

impl JetAIUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| Self::constructor(w, own(this))),
        update: Some(|w, this| Self::update(w, this.cast())),
        onObjectCreated: Some(|w, this| Self::onObjectCreated(w, own(this))),
        onDelete: Some(|w, this| Self::onDelete(w, own(this))),
        ai: Some(&Self::AI),
        ..ModuleClass::of::<Self>()
    };
    const AI: AIInterface = AIInterface {
        getMachine: |w, this| match (data::<JetAIUpdateModuleData>(w, this).m_needsRunway, w.isOptimized()) {
            (true, _) => &JET_MACHINE,
            (false, false) => &HELI_MACHINE,
            (false, true) => &HELI_MACHINE_REPAIRED,
        },
        aiDoCommand: Self::aiDoCommand,
        // we need to do this because we enter an idle state briefly between takeoff/landing in these cases, but scripting relies on us never claiming to be "idle"...
        isIdle: |w, this| !w[this.cast::<Self>()].getFlag(Flag::HAS_PENDING_COMMAND) && (AIUpdateInterface::AI.isIdle)(w, this),
        // parked (or landing) units don't get to do this.
        isAllowedToMoveAwayFromUnit: |w, this| {
            let jet = &w[this.cast::<Self>()];
            jet.getFlag(Flag::ALLOW_AIR_LOCO) && !jet.friend_isTakeoffOrLandingInProgress()
        },
        // srj per jba: Air units should never be doing ground movement, even when taxiing... (exception: see getTreatAsAircraftForLocoDistToGoal)
        isDoingGroundMovement: |_, _| false,
        // exception to isDoingGroundMovement: should never treat as aircraft for dist-to-goal when taxiing.
        getTreatAsAircraftForLocoDistToGoal: |w, this| {
            !w[jetOf(this)].getFlag(Flag::TAXI_IN_PROGRESS) && AIUpdateInterface::getTreatAsAircraftForLocoDistToGoal(w, this)
        },
        setLocomotorGoalNone: Self::setLocomotorGoalNone,
        chooseLocomotorSet: Self::chooseLocomotorSet,
        countsTargeters: |w, this| data::<JetAIUpdateModuleData>(w, this).m_lockonTime != 0,
        addTargeter: |w, this, id, add| Self::addTargeter(w, jetOf(this), id, add),
        isTemporarilyPreventingAimSuccess: |w, this| {
            let until = w[this.cast::<Self>()].m_untargetableExpireFrame;
            until != 0 && w.getFrame() < until
        },
        getSneakyTargetingOffset: |w, this| {
            let until = w[this.cast::<Self>()].m_attackersMissExpireFrame;
            let jet = w.owner::<_, Object>(this).filter(|_| until != 0 && w.getFrame() < until)?;
            let (dir, offset) = (w[jet].getUnitDirectionVector2D(), data::<JetAIUpdateModuleData>(w, this).m_sneakyOffsetWhenAttacking);
            Some(Coord3D { x: dir.x * offset, y: dir.y * offset, z: 0.0 })
        },
        notifyVictimIsDead: |w, this| {
            if data::<JetAIUpdateModuleData>(w, this.idx()).m_needsRunway {
                w[jetOf(this)].m_returnToBaseFrame = w.getFrame()
            }
        },
        ..AIUpdateInterface::AI
    };

    /// The one of an object, if it is a jet
    pub fn of(w: &W, jet: Obj) -> Option<Idx<Self>> {
        w[jet].m_ai.and_then(|ai| w.down(ai))
    }
    pub fn getFlag(&self, f: Flag) -> bool {
        self.m_flags & 1 << f.0 != 0
    }
    pub fn setFlag(&mut self, f: Flag, v: bool) {
        if v { self.m_flags |= 1 << f.0 } else { self.m_flags &= !(1 << f.0) }
    }
    pub fn friend_isTakeoffOrLandingInProgress(&self) -> bool {
        self.getFlag(Flag::TAKEOFF_IN_PROGRESS) || self.getFlag(Flag::LANDING_IN_PROGRESS)
    }
    pub fn friend_purgePendingCommand(&mut self) {
        self.setFlag(Flag::HAS_PENDING_COMMAND, false)
    }
    pub fn friend_getParkingOffset(w: &W, this: Idx<Self>) -> Real {
        data::<JetAIUpdateModuleData>(w, this).m_parkingOffset
    }
    fn friend_enableAfterburners(w: &mut W, _: Jet, v: bool) {
        let jet = w.me();
        w[jet].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_JETAFTERBURNER, v);
        if v {
            showUnitSound(w, b"Afterburner")
        }
    }

    /// True if it has at least one weapon that is loaded only at home, and all of these are empty. Of somebody else too: his weapons tell.
    pub fn isOutOfSpecialReloadAmmo(w: &W, jet: Obj) -> bool {
        let special = |weapon: &&Option<Idx<Weapon>>| {
            weapon.is_some_and(|it| rules(w).TheWeaponStore[w[it].m_template].m_reloadType == WeaponReloadType::RETURN_TO_BASE_TO_RELOAD)
        };
        let mut specials = w[jet].m_weaponSet.m_weapons.iter().filter(special).flatten().peekable();
        specials.peek().is_some() && specials.all(|it| Weapon::getStatus(w, *it) == WeaponStatus::OUT_OF_AMMO)
    }
    pub fn isReloading(w: &W, this: Idx<Self>) -> bool {
        w[this.up::<AIUpdateInterface>()].getCurrentStateID() == RELOAD_AMMO
    }
    /// only applies to jets interacting with runways.
    pub fn isTaxiingToParking(w: &W, this: Idx<Self>) -> bool {
        matches!(
            w[this.up::<AIUpdateInterface>()].getCurrentStateID(),
            TAXI_FROM_HANGAR
                | TAXI_FROM_LANDING
                | ORIENT_FOR_PARKING_PLACE
                | RELOAD_AMMO
                | TAKING_OFF_AWAIT_CLEARANCE
                | TAXI_TO_TAKEOFF
                | PAUSE_BEFORE_TAKEOFF
                | TAKING_OFF
        )
    }
    fn isParkedAt(w: &W, this: Jet, obj: Option<Obj>) -> bool {
        !w[this].getFlag(Flag::ALLOW_AIR_LOCO) && !isHelicopter(w) && obj.is_some() && getPP(w, w[w.me()].m_producerID).map(|it| it.0) == obj
    }

    // ---- it comes and goes

    fn constructor(w: &mut Now, this: Idx<Self>) {
        let m_class = if data::<JetAIUpdateModuleData>(w, this).m_needsRunway { aiMachine::JET } else { aiMachine::HELI };
        if let Some(states) = w[this].m_states {
            w[states].m_class = m_class
        }
    }
    fn onObjectCreated(w: &mut Now, this: Idx<Self>) {
        AIUpdateInterface::onObjectCreated(w, this.up());
        let Some(me) = w.owner::<_, Object>(this) else { return };
        let mut w = w.be(me);
        let ai = w.mine(this.up::<AIUpdateInterface>());
        w[this].setFlag(Flag::ALLOW_AIR_LOCO, false);
        AIInterface::chooseLocomotorSet(&mut w, ai, LocomotorSetType::LOCOMOTORSET_TAXIING);
    }
    fn onDelete(w: &mut Now, this: Idx<Self>) {
        let Some(me) = w.owner::<_, Object>(this) else { return };
        if let Some((_, pp)) = getPP(w, w[me].m_producerID) {
            let id = w.getID(me);
            Parking::releaseSpace(w, pp, id)
        }
    }

    fn getProducerLocation(w: &mut W, this: Jet) {
        if w[this].getFlag(Flag::HAS_PRODUCER_LOCATION) {
            return;
        }
        let jet = w.me();
        let home = w.findObjectByID(w[jet].m_producerID).unwrap_or(jet.idx());
        w[this].m_producerLocation = *w[home].getPosition();
        // if we aren't allowed to fly, then we should be parked (or at least taxiing), which implies we have a parking place reserved. If we don't, it's probably because we were directly spawned via script (or directly placed on
        // the map). So, check to see if we have no parking place, and if not, quietly enable flight.
        let id = w.getID(jet.idx());
        let mayFly = !myPP(w).is_some_and(|pp| Parking::hasReservedSpace(w, pp, id));
        w[this].setFlag(Flag::ALLOW_AIR_LOCO, mayFly);
        AIInterface::chooseLocomotorSet(w, this.up(), if mayFly { LocomotorSetType::LOCOMOTORSET_NORMAL } else { LocomotorSetType::LOCOMOTORSET_TAXIING });
        w[this].setFlag(Flag::HAS_PRODUCER_LOCATION, true)
    }

    // ---- its turn

    /// Whether this turn may change something at its airfield: it is there, or about to return, or still on the list of those who are repaired.
    fn asksAirfield(w: &W, this: Jet) -> bool {
        let (ai, jet) = (this.up::<AIUpdateInterface>(), &w[this]);
        if w[ai].getCurrentStateID() >= TAXI_FROM_HANGAR || !jet.getFlag(Flag::ALLOW_AIR_LOCO) || !jet.getFlag(Flag::HAS_PRODUCER_LOCATION) {
            return true;
        }
        let me = w.me().idx();
        let isIdle = isIdleForAll(w, ai);
        let isDue = isIdle && (jet.getFlag(Flag::HAS_PENDING_COMMAND) || jet.m_returnToBaseFrame != 0 && w.getFrame() >= jet.m_returnToBaseFrame);
        let id = w.getID(me);
        isDue
            || (isIdle || jet.getFlag(Flag::ALLOW_INTERRUPT_AND_RESUME_OF_CUR_STATE_FOR_RELOAD)) && Self::isOutOfSpecialReloadAmmo(w, me)
            || myPP(w).is_some_and(|pp| Parking::isHealee(w, pp, id))
    }
    fn update(w: &mut W, this: Jet) -> SleepTime {
        if w.asDeed().is_none() && Self::asksAirfield(w, this) {
            let me = w.me().idx();
            w.then(rank::CLAIM, me, move |w| {
                let this = w.mine(this.idx());
                Self::turn(w, this)
            })
        } else {
            Self::turn(w, this)
        }
        UPDATE_SLEEP_NONE // someday, make sleepy. for now, must not sleep.
    }
    fn setHealee(w: &mut W, pp: Idx<BehaviorModule>, add: bool) {
        let me = w.me().idx();
        if Parking::isHealee(w, pp, w.getID(me)) != add {
            ask(w, |w, _| Parking::setHealee(w, pp, me, add));
        }
    }
    fn goHome(w: &mut W, this: Jet, usesSpecialLoco: bool) {
        w[this].m_returnToBaseFrame = 0;
        w[this].setFlag(Flag::USE_SPECIAL_RETURN_LOCO, usesSpecialLoco);
        setState(w, this.up(), RETURNING_FOR_LANDING)
    }
    fn turn(w: &mut W, this: Jet) {
        let (ai, d) = (this.up::<AIUpdateInterface>(), data::<JetAIUpdateModuleData>(w, this.idx()));
        Self::getProducerLocation(w, this);
        let (jet, now, pp) = (w.me(), w.getFrame(), myPP(w));

        // If idle & out of ammo, return. Have to ask as all others do, because our own isIdle never says so when we have a pending command...
        // srj sez: not 100% sure on this. calling RELOAD_AMMO "idle" allows us to get healed while reloading, but might have other side effects we didn't want. if this does prove to cause a bug, be sure that jets (and ESPECIALLY
        // comanches) are still getting healed at airfields.
        if isIdleForAll(w, ai) || w[ai].getCurrentStateID() == RELOAD_AMMO {
            if let Some(pp) = pp {
                let isOnGround = !w[this].getFlag(Flag::ALLOW_AIR_LOCO);
                let isWhole = Object::getActiveBody(w, jet.idx()).is_none_or(|body| w[body].m_currentHealth == w[body].m_maxHealth);
                if isOnGround && !w[this].getFlag(Flag::HAS_PENDING_COMMAND) && isHelicopter(w) && isWhole {
                    // we're completely healed, so take off again
                    Self::setHealee(w, pp, false);
                    w[this].setFlag(Flag::ALLOW_AIR_LOCO, true);
                    AIStateMachine::clear(w, ai);
                    setState(w, ai, TAKING_OFF_AWAIT_CLEARANCE)
                } else {
                    Self::setHealee(w, pp, isOnGround)
                }
            }
            let mayFly = w[this].getFlag(Flag::ALLOW_AIR_LOCO);
            // note that we might still have weapons with ammo, but still be forced to return to reload.
            if mayFly && Self::isOutOfSpecialReloadAmmo(w, jet.idx()) {
                // this is really a "just-in-case" to ensure the targeter list doesn't spin out of control (srj)
                Self::pruneDeadTargeters(w, this);
                Self::goHome(w, this, true)
            } else if w[this].getFlag(Flag::HAS_PENDING_COMMAND) && w[ai].getCurrentStateID() != RELOAD_AMMO {
                w[this].m_returnToBaseFrame = 0;
                let parms = w[this].m_mostRecentCommand.reconstitute(w);
                w[this].setFlag(Flag::HAS_PENDING_COMMAND, false);
                Self::aiDoCommand(w, ai, &parms)
            } else if w[this].m_returnToBaseFrame != 0 && now >= w[this].m_returnToBaseFrame && mayFly {
                Self::goHome(w, this, false)
            } else if w[this].m_returnToBaseFrame == 0 && d.m_returnToBaseIdleTime > 0 && mayFly {
                w[this].m_returnToBaseFrame = now + d.m_returnToBaseIdleTime
            }
        } else {
            if let Some(pp) = pp {
                Self::setHealee(w, pp, false)
            }
            w[this].m_returnToBaseFrame = 0;
            let mayInterrupt = w[this].getFlag(Flag::ALLOW_INTERRUPT_AND_RESUME_OF_CUR_STATE_FOR_RELOAD);
            if mayInterrupt && w[this].getFlag(Flag::ALLOW_AIR_LOCO) && Self::isOutOfSpecialReloadAmmo(w, jet.idx()) {
                w[this].setFlag(Flag::HAS_PENDING_COMMAND, true);
                w[this].setFlag(Flag::ALLOW_INTERRUPT_AND_RESUME_OF_CUR_STATE_FOR_RELOAD, false);
                Self::goHome(w, this, true)
            }
        }

        let isMoving = w[jet].m_physics.is_some_and(|physics| {
            let physics = w.mine(physics);
            w[physics].getVelocityMagnitude() > 0.0
        });
        let isFlying = isMoving && w[this].getFlag(Flag::ALLOW_AIR_LOCO);
        w[jet].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_JETEXHAUST, isFlying);

        let isAttacking = w[jet].testStatus(ObjectStatusTypes::OBJECT_STATUS_IS_ATTACKING);
        let it = &mut w[this];
        if isAttacking {
            it.m_attackLocoExpireFrame = now + d.m_attackLocoPersistTime;
            it.m_attackersMissExpireFrame = now + d.m_attackersMissPersistTime
        } else {
            let isOver = it.m_attackLocoExpireFrame != 0 && now >= it.m_attackLocoExpireFrame;
            if isOver {
                it.m_attackLocoExpireFrame = 0
            }
            if now >= it.m_attackersMissExpireFrame {
                it.m_attackersMissExpireFrame = 0
            }
            if isOver && w.isOptimized() {
                // A closed fault: whose attack is called off flies on as fast as in an attack.
                AIInterface::chooseLocomotorSet(w, ai, LocomotorSetType::LOCOMOTORSET_NORMAL);
            }
        }
        if now >= w[this].m_untargetableExpireFrame {
            w[this].m_untargetableExpireFrame = 0
        }
        Self::positionLockon(w, this);

        if w[this].m_attackLocoExpireFrame != 0 {
            AIInterface::chooseLocomotorSet(w, ai, d.m_attackingLoco);
        } else if w[this].getFlag(Flag::USE_SPECIAL_RETURN_LOCO) {
            AIInterface::chooseLocomotorSet(w, ai, d.m_returningLoco);
        }

        if !isHelicopter(w) {
            let it = &w[this];
            let isOn = it.friend_isTakeoffOrLandingInProgress()
                || Object::isSignificantlyAboveTerrain(w, jet.idx())
                || AIUpdateInterface::isMoving(w, ai.idx())
                || w[ai].m_waitingForPath;
            w[this].m_enginesOn = isOn
        }
        AIUpdateInterface::update(w, ai);
    }

    // ---- how it moves

    fn chooseLocomotorSet(w: &mut W, ai: Ai, wst: LocomotorSetType) -> bool {
        let (d, jet) = (data::<JetAIUpdateModuleData>(w, ai.idx()), &w[jetOf(ai)]);
        let wst = if !jet.getFlag(Flag::ALLOW_AIR_LOCO) {
            LocomotorSetType::LOCOMOTORSET_TAXIING
        } else if jet.m_attackLocoExpireFrame != 0 {
            d.m_attackingLoco
        } else if jet.getFlag(Flag::USE_SPECIAL_RETURN_LOCO) {
            d.m_returningLoco
        } else {
            wst
        };
        AIUpdateInterface::chooseLocomotorSet(w, ai, wst)
    }
    /// On the runway it goes straight on, where others would stop or circle.
    fn setLocomotorGoalNone(w: &mut W, ai: Ai) {
        let it = &w[jetOf(ai)];
        if it.friend_isTakeoffOrLandingInProgress() && it.getFlag(Flag::ALLOW_AIR_LOCO) && !it.getFlag(Flag::ALLOW_CIRCLING) {
            let jet = w.me();
            let (pos, dir) = (*w[jet].getPosition(), w[jet].getUnitDirectionVector2D());
            w[ai].setLocomotorGoalPositionExplicit(&Coord3D { x: pos.x + dir.x * 1000.0, y: pos.y + dir.y * 1000.0, z: pos.z })
        } else {
            w[ai].setLocomotorGoalNone()
        }
    }

    // ---- who aims at it

    fn pruneDeadTargeters(w: &mut W, this: Jet) {
        let all = w[this].m_targetedBy.clone();
        let left: Vec<_> = all.iter().copied().filter(|id| w.findObjectByID(*id).is_some()).collect();
        if left.len() < all.len() {
            w[this].m_targetedBy = left
        }
    }
    fn addTargeter(w: &mut W, this: Jet, id: ObjectID, add: bool) {
        let (now, d) = (w.getFrame(), data::<JetAIUpdateModuleData>(w, this.idx()));
        let is = w[this].m_targetedBy.contains(&id);
        if d.m_lockonTime == 0 || is == add {
            return;
        }
        if add {
            w[this].m_targetedBy.push(id);
            if w[this].m_untargetableExpireFrame == 0 && w[this].m_targetedBy.len() == 1 {
                w[this].m_untargetableExpireFrame = now + d.m_lockonTime;
                let cursor = &d.m_lockonCursor;
                if !cursor.is_empty() && w[this].m_lockonDrawable.is_none() {
                    w[this].m_lockonDrawable = findThing(w, cursor)
                }
                Self::positionLockon(w, this)
            }
        } else {
            w[this].m_targetedBy.retain(|it| *it != id);
            if w[this].m_targetedBy.is_empty() {
                w[this].m_untargetableExpireFrame = 0
            }
        }
    }
    /// What the pilot hears of it. Where the sign of it is seen, the picture works out from m_untargetableExpireFrame.
    fn positionLockon(w: &mut W, this: Jet) {
        if w[this].m_lockonDrawable.is_none() {
            return;
        }
        let until = w[this].m_untargetableExpireFrame;
        if until == 0 {
            w[this].m_lockonDrawable = ThingTemplateRef::NONE;
            return;
        }
        let d = data::<JetAIUpdateModuleData>(w, this.idx());
        let elapsed = d.m_lockonTime.wrapping_sub(until - w.getFrame());
        // the Gaussian sum, to avoid keeping a running total: 1+2+3+...n = n*(n+1)/2
        let sumPrev = 0.5 * elapsed.wrapping_sub(1) as Real * elapsed as Real;
        let factor = d.m_lockonFreq / d.m_lockonTime as Real;
        let phase = |sum: Real| math::real::toInt(factor * sum) & 1 != 0;
        if phase(sumPrev) && !phase(sumPrev + elapsed as Real) {
            showMiscSound(w, b"LockonTickSound")
        }
    }

    // ---- orders

    fn orderAsksAirfield(w: &W, this: Jet, parms: &AICommandParms) -> bool {
        use AICommandType as C;
        let onGround = !w[this].getFlag(Flag::ALLOW_AIR_LOCO) || w[this.up::<AIUpdateInterface>()].getCurrentStateID() >= TAXI_FROM_HANGAR;
        onGround || [C::AICMD_IDLE, C::AICMD_ENTER, C::AICMD_GET_REPAIRED, C::AICMD_FOLLOW_EXITPRODUCTION_PATH].contains(&parms.m_cmd)
    }
    fn aiDoCommand(w: &mut W, ai: Ai, parms: &AICommandParms) {
        use AICommandType as C;
        let this = jetOf(ai);
        // call this from aiDoCommand as well as update, because this can be called before update ever is... if the unit is placed on a map, and a script tells it to do something with a condition of TRUE!
        Self::getProducerLocation(w, this);
        if w.asDeed().is_none() && Self::orderAsksAirfield(w, this, parms) {
            let (me, parms) = (w.me().idx(), parms.clone());
            return w.then(rank::CLAIM, me, move |w| {
                let ai = w.mine(ai.idx());
                Self::aiDoCommand(w, ai, &parms)
            });
        }
        if !AIInterface::isAllowedToRespondToAiCommands(w, ai.idx(), parms) {
            return;
        }
        // note that we always store this, even if nothing will be "pending".
        let stored = AICommandParmsStorage::store(w, parms);
        w[this].m_mostRecentCommand = stored;

        if w[this].friend_isTakeoffOrLandingInProgress() {
            // have to wait for takeoff or landing to complete, just store the sucker
            return w[this].setFlag(Flag::HAS_PENDING_COMMAND, true);
        }
        if parms.m_cmd == C::AICMD_IDLE && w[ai].getCurrentStateID() == RELOAD_AMMO {
            // uber-special-case... if we are told to idle, but are reloading ammo, ignore it for now, since we're already doing "nothing" and responding to this will cease our reload... don't just return, tho, in case we were (say)
            // reloading during a guard stint.
            return w[this].setFlag(Flag::HAS_PENDING_COMMAND, true);
        }
        if !RTS::GENERALS() && parms.m_cmd == C::AICMD_IDLE && w[w.me()].isAirborneTarget() && !isHelicopter(w) {
            AIStateMachine::clear(w, ai);
            return setState(w, ai, RETURNING_FOR_LANDING);
        }
        if !w[this].getFlag(Flag::ALLOW_AIR_LOCO) {
            match parms.m_cmd {
                // don't need (or want) to take off for these
                C::AICMD_IDLE | C::AICMD_BUSY | C::AICMD_FOLLOW_EXITPRODUCTION_PATH => {}
                // if we're already parked at the airfield in question, just ignore.
                C::AICMD_ENTER | C::AICMD_GET_REPAIRED if Self::isParkedAt(w, this, parms.m_obj) => return,
                _ => {
                    w[this].setFlag(Flag::HAS_PENDING_COMMAND, true);
                    // A closed fault: who has no ammunition takes off for an attack all the same, and comes back. Now he goes when he has it.
                    if w.isOptimized() && ATTACKS.contains(&parms.m_cmd) && Self::isOutOfSpecialReloadAmmo(w, w.me().idx()) {
                        return;
                    }
                    AIStateMachine::clear(w, ai);
                    return setState(w, ai, TAKING_OFF_AWAIT_CLEARANCE);
                }
            }
        }
        let guards = [C::AICMD_GUARD_POSITION, C::AICMD_GUARD_OBJECT, C::AICMD_GUARD_AREA, C::AICMD_HUNT, C::AICMD_GUARD_RETALIATE];
        w[this].setFlag(Flag::ALLOW_INTERRUPT_AND_RESUME_OF_CUR_STATE_FOR_RELOAD, guards.contains(&parms.m_cmd));
        w[this].setFlag(Flag::HAS_PENDING_COMMAND, false);
        match parms.m_cmd {
            C::AICMD_FOLLOW_EXITPRODUCTION_PATH => {
                AIStateMachine::clear(w, ai);
                if let Some(factory) = parms.m_obj {
                    w[ai].m_ignoreObstacleID = w.getID(factory)
                }
                w[ai].m_lastCommandSource = parms.m_cmdSource;
                let state = if isHelicopter(w) { TAKING_OFF_AWAIT_CLEARANCE } else { TAXI_FROM_HANGAR };
                AIStateMachine::setState(w, ai, AIStateType(state as i32));
            }
            C::AICMD_ENTER | C::AICMD_GET_REPAIRED => {
                let Some(airfield) = parms.m_obj else { return };
                let (isRepair, source) = (parms.m_cmd == C::AICMD_GET_REPAIRED, parms.m_cmdSource);
                if Self::mayLandAt(w, airfield, isRepair) {
                    ask(w, |w, _| Self::doLandingCommand(w, this, airfield, source));
                }
            }
            _ => AIUpdateInterface::aiDoCommand(w, ai, parms),
        }
    }
    /// What ActionManager::canEnterObject and canGetRepairedAt say of an aircraft and an airfield
    pub fn mayLandAt(w: &W, airfield: Obj, toBeRepaired: bool) -> bool {
        let (jet, me) = (w.me().idx(), &w[w.me()]);
        let isUnfinished = |it: Obj| w[it].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION);
        if isGone(w, w.getID(airfield))
            || isUnfinished(jet)
            || isUnfinished(airfield)
            || w[airfield].testStatus(ObjectStatusTypes::OBJECT_STATUS_SOLD)
            || !Object::isKindOf(w, airfield, KindOfType::KINDOF_FS_AIRFIELD)
            || !Object::isAboveTerrain(w, jet)
        {
            return false;
        }
        if toBeRepaired {
            let isWhole = Object::getActiveBody(w, jet).is_none_or(|body| w[body].m_currentHealth == w[body].m_maxHealth);
            return !isWhole && !me.isEffectivelyDead() && Object::isMobile(w, jet) && Object::getRelationship(w, jet, airfield) == Relationship::ALLIES;
        }
        if w[airfield].isDisabledByType(DisabledType::DISABLED_SUBDUED)
            || isOnDeck(w) && Object_getCarrierDeckHeight(w, jet) >= me.getPosition().z
            || Object::getControllingPlayer(w, jet) != Object::getControllingPlayer(w, airfield)
        {
            return false;
        }
        let (id, thing) = (w.getID(jet), me.m_template);
        Object::getParkingPlaceBehaviorInterface(w, airfield).is_some_and(|pp| {
            Parking::hasReservedSpace(w, pp, id) || Parking::shouldReserveDoorWhenQueued(w, pp, thing) && Parking::hasAvailableSpaceFor(w, pp, thing)
        })
    }
    fn doLandingCommand(w: &mut Now, this: Jet, airfield: Obj, cmdSource: CommandSourceType) {
        let (jet, id, airfieldID) = (w.me(), w.getID(w.me().idx()), w.getID(airfield));
        if isHelicopter(w) {
            // somewhere beside it
            let center = *w[airfield].getPosition();
            let options = FindPositionOptions { maxRadius: w[airfield].m_geometryInfo.m_boundingCircleRadius * 10.0, ..Default::default() };
            w[this].m_landingPosForHelipadStuff = PartitionManager_findPositionAround(w, &center, &options).unwrap_or(center)
        }
        let Some(pp) = Object::getParkingPlaceBehaviorInterface(w, airfield) else { return };
        let offset = Self::friend_getParkingOffset(w, this.idx());
        if !isHelicopter(w) && Parking::reserveSpace(w, pp, id, offset).is_none() {
            return;
        }
        // if we had a space at another airfield, release it
        if let Some(oldPP) = myPP(w).filter(|old| *old != pp) {
            Parking::releaseSpace(w, oldPP, id)
        }
        w[jet].m_producerID = airfieldID;
        w[this].setFlag(Flag::USE_SPECIAL_RETURN_LOCO, false);
        w[this].setFlag(Flag::ALLOW_INTERRUPT_AND_RESUME_OF_CUR_STATE_FOR_RELOAD, false);
        let ai = this.up::<AIUpdateInterface>();
        w[ai].m_lastCommandSource = cmdSource;
        AIStateMachine::setState(w, ai, AIStateType(RETURNING_FOR_LANDING as i32));
    }
}

/// A sound that the template of this unit has for an occasion of its own, UnitSpecificSounds
fn showUnitSound(w: &mut W, occasion: &[u8]) {
    let me = w.me();
    let Some(name) = Object::getTemplate(w, me.idx()).getPerUnitSound(occasion).cloned() else { return };
    let (who, pos) = (w.getID(me.idx()), *w[me].getPosition());
    show(w, Audience::Thing, Seen::Sound { name, who, pos })
}
/// One of MiscAudio's, by the name of its field there
fn showMiscSound(w: &mut W, field: &[u8]) {
    let me = w.me();
    let (who, pos) = (w.getID(me.idx()), *w[me].getPosition());
    show(w, Audience::Thing, Seen::Sound { name: [b"MiscAudio.", field].concat()[..].into(), who, pos })
}
