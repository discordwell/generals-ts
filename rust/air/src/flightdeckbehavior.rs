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

//! Translated to Rust and changed: FlightDeckBehavior.h and FlightDeckBehavior.cpp: an aircraft carrier. It has its jets from the beginning and makes those anew that it loses, moves them up on its deck, and sends them out in waves
//! against what it is told to attack.
//!
//! Like an airfield it changes when it is asked for a place, so its whole turn is a deed of rank CLAIM.

use crate::parkingplacebehavior::{changeHealing, defectAll, healAll, isGone, killAll, nextHealFrame, setOnDeck};
use crate::*;
use ai::{AIUpdateInterfaceMembers, tellAI};
use economy::{ProductionUpdate, buildingOf, putInto};
use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use math::matrix3d::Matrix3D;
use math::trig::{Cos, Sin};
use object::*;
use xfer::{Saved, Snapshot, Xfer, saved_fields, xferVersion};

pub const MAX_RUNWAYS: usize = 2;

fields! {
    #[derive(Clone)]
    pub struct FlightDeckBehavior_RunwayInfo, state {
        m_start: Coord3D, state;
        m_startTransform: Matrix3D, state;
        m_end: Coord3D, state;
        m_landingStart: Coord3D, state;
        m_landingEnd: Coord3D, state;
        m_taxi: Vec<Coord3D>, state;
        m_creation: Vec<Coord3D>, state;
        m_startOrient: Real, state;
        m_inUseByForTakeoff: ObjectID = ObjectID::INVALID_ID, state;
        m_inUseByForLanding: ObjectID = ObjectID::INVALID_ID, state;
    }
}

fields! {
    #[derive(Clone)]
    pub struct FlightDeckBehavior_FlightDeckInfo, state {
        m_prep: Coord3D, state;
        m_orientation: Real, state;
        m_runway: i32, state;
        m_objectInSpace: ObjectID = ObjectID::INVALID_ID, state;
    }
}

saved_fields! {
    FlightDeckBehavior_FlightDeckInfo { m_objectInSpace }
    FlightDeckBehavior_RunwayInfo { m_inUseByForTakeoff m_inUseByForLanding }
}
fields! {
    #[derive(Clone)]
    pub struct FlightDeckBehavior : AIUpdateInterface, state {
        m_nextHealFrame: u32 = 1073741823, state;
        m_nextCleanupFrame: u32, state;
        m_startedProductionFrame: u32 = 1073741823, state;
        m_nextAllowedProductionFrame: u32, state;
        m_designatedTarget: ObjectID = ObjectID::INVALID_ID, state;
        m_designatedPosition: Coord3D, state;
        m_thingTemplate: ThingTemplateRef, state;
        m_spaces: Vec<FlightDeckBehavior_FlightDeckInfo>, state;
        m_runways: Vec<FlightDeckBehavior_RunwayInfo>, state;
        /// note, this list can vary in size, and be larger than the parking space count
        m_healing: Vec<ParkingPlaceBehavior_HealingInfo>, state;
        m_nextLaunchWaveFrame: [u32; MAX_RUNWAYS], state;
        /// The frame the ramp has completed raising.
        m_rampUpFrame: [u32; MAX_RUNWAYS], state;
        /// The frame the catapult effect created.
        m_catapultSystemFrame: [u32; MAX_RUNWAYS], state;
        /// The frame the ramp begins to lower.
        m_lowerRampFrame: [u32; MAX_RUNWAYS], state;
        m_designatedCommand: AICommandType = AICommandType::AICMD_NO_COMMAND, state;
        m_gotInfo: bool, state;
        m_rampUp: [bool; MAX_RUNWAYS], state;
    }
}
impl Snapshot for FlightDeckBehavior {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        self.base.xfer(xfer)?;
        // How many there are says its data, and where they are its model.
        xfer::resized::<u8, _>(&mut self.m_spaces, xfer)?;
        xfer::resized::<u8, _>(&mut self.m_runways, xfer)?;
        xfer::counted::<u8, _>(&mut self.m_healing, xfer)?;
        self.m_nextHealFrame.xfer(xfer)?;
        self.m_nextCleanupFrame.xfer(xfer)?;
        self.m_startedProductionFrame.xfer(xfer)?;
        self.m_nextAllowedProductionFrame.xfer(xfer)?;
        self.m_designatedTarget.xfer(xfer)?;
        self.m_designatedCommand.xfer(xfer)?;
        self.m_designatedPosition.xfer(xfer)?;
        let mut maxRunways = MAX_RUNWAYS as u32;
        maxRunways.xfer(xfer)?;
        for i in 0..MAX_RUNWAYS {
            self.m_nextLaunchWaveFrame[i].xfer(xfer)?;
            self.m_rampUpFrame[i].xfer(xfer)?;
            self.m_catapultSystemFrame[i].xfer(xfer)?;
            self.m_lowerRampFrame[i].xfer(xfer)?;
            self.m_rampUp[i].xfer(xfer)?
        }
        Ok(())
    }
}
class!(FlightDeckBehavior = classes::FLIGHT_DECK_BEHAVIOR, shared, is AIUpdateInterface UpdateModule BehaviorModule);

type Deck = Idx<FlightDeckBehavior>;
const NEVER: u32 = 0x3fffffff;
const NOBODY: ObjectID = ObjectID::INVALID_ID;
const AI: CommandSourceType = CommandSourceType::CMD_FROM_AI;

/// Its part of a module that is asked as a part of something else
fn deck(this: Idx<BehaviorModule>) -> Deck {
    own::<FlightDeckBehavior>(this)
}

impl FlightDeckBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| constructAsleep(w, this, UPDATE_SLEEP_NONE)),
        update: Some(|w, this| {
            let (me, this) = (w.me().idx(), this.cast::<Self>().idx());
            w.then(rank::CLAIM, me, move |w| Self::turn(w, me, this));
            UPDATE_SLEEP_NONE
        }),
        onDie: Some(|w, this, _| Self::killAllParkedUnits(w, deck(this))),
        // The planes are going to save themselves. We don't re-create them.
        loadPostProcess: Some(|w, this| Self::buildInfo(w, deck(this), false)),
        ai: Some(&AIInterface { aiDoCommand: |w, this, parms| Self::aiDoCommand(w, this.cast(), parms), ..AIUpdateInterface::AI }),
        exit: Some(&ExitInterface {
            // It uses the same door for all production.
            reserveDoorForExit: |_, _, _, _| ExitDoorType::DOOR_1,
            exitObjectViaDoor: |w, this, newObj, exitDoor| Self::exitObjectViaDoor(w, deck(this), newObj, exitDoor),
            exitObjectByBudding: |_, _, _, _| {},
            unreserveDoorForExit: |_, _, _| {},
            setRallyPoint: |_, _, _| {},
            getRallyPoint: |_, _| None,
            getNaturalRallyPoint: |_, _, _| None,
            getExitPosition: |_, _| None,
            ..ExitInterface::ALWAYS
        }),
        parking: Some(&Self::PARKING),
        ..ModuleClass::of::<Self>()
    };
    const PARKING: ParkingPlaceBehaviorInterface = ParkingPlaceBehaviorInterface {
        shouldReserveDoorWhenQueued: |_, _, _| true,
        // since this is const, and we can't purge the dead safely, just peek and see if we have a dead thing.
        hasAvailableSpaceFor: |w, this, _| w[deck(this)].m_spaces.iter().any(|it| it.m_objectInSpace == NOBODY || isGone(w, it.m_objectInSpace)),
        hasReservedSpace: |w, this, id| Self::findPPI(w, deck(this), id).is_some(),
        reserveSpace: |w, this, id, parkingOffset| Self::reserveSpace(w, deck(this), id, parkingOffset),
        releaseSpace: |w, this, id| Self::releaseSpace(w, deck(this), id),
        reserveRunway: |w, this, id, forLanding| Self::reserveRunway(w, deck(this), id, forLanding),
        calcPPInfo: |w, this, id| Self::calcPPInfo(w, deck(this), id),
        releaseRunway: |w, this, id| {
            let this = deck(this);
            Self::purgeDead(w, this);
            for used in w[this].m_runways.iter_mut().flat_map(|it| [&mut it.m_inUseByForTakeoff, &mut it.m_inUseByForLanding]) {
                if *used == id {
                    *used = NOBODY
                }
            }
        },
        getRunwayCount: |w, this| w[deck(this)].m_runways.len() as i32,
        getRunwayReservation: |w, this, runway, kind| {
            let this = deck(this);
            Self::purgeDead(w, this);
            w[this].m_runways.get(runway as usize).map_or(NOBODY, |it| match kind {
                RunwayReservationType::RESERVATION_TAKEOFF => it.m_inUseByForTakeoff,
                RunwayReservationType::RESERVATION_LANDING => it.m_inUseByForLanding,
                _ => NOBODY,
            })
        },
        // Aircraft carrier controls this functionality with an iron fist.
        transferRunwayReservationToNextInLineForTakeoff: |_, _, _| {},
        getApproachHeight: |w, this| data::<FlightDeckBehaviorModuleData>(w, this).m_approachHeight,
        getLandingDeckHeightOffset: |w, this| data::<FlightDeckBehaviorModuleData>(w, this).m_landingDeckHeightOffset,
        isHealee: |w, this, id| w[deck(this)].m_healing.iter().any(|it| it.m_gettingHealedID == id),
        setHealee: |w, this, healee, add| {
            let this = deck(this);
            let mut healing = std::mem::take(&mut w[this].m_healing);
            if changeHealing(w, &mut healing, healee, add) {
                w[this].m_nextHealFrame = nextHealFrame(w, &healing)
            }
            w[this].m_healing = healing
        },
        killAllParkedUnits: |w, this| Self::killAllParkedUnits(w, deck(this)),
        defectAllParkedUnits: |w, this, newTeam, detectionTime| {
            let (me, this) = (buildingOf(w, this), deck(this));
            let parked = Self::parked(w, this);
            defectAll(w, me, parked, newTeam, detectionTime, |w, id| Self::releaseSpace(w, this, id));
            Self::purgeDead(w, this)
        },
        calcBestParkingAssignment: |w, this, id| Self::calcBestParkingAssignment(w, deck(this), id),
        getTaxiLocations: |w, this, id| Self::runwayOf(w, deck(this), id).map_or(Vec::new(), |it| it.m_taxi.clone()),
        getCreationLocations: |w, this, id| Self::runwayOf(w, deck(this), id).map(|it| it.m_creation.clone()),
    };

    // ---- its places

    /// Where everything is, and with `createUnits` a plane on each place. Whoever comes out of a saved game has his places already, and learns here where they are.
    fn buildInfo(w: &mut Now, this: Deck, createUnits: bool) {
        let me = buildingOf(w, this.up());
        if w[this].m_gotInfo {
            return;
        }
        let d = data::<FlightDeckBehaviorModuleData>(w, this);
        w[this].m_thingTemplate = findThing(w, &d.m_thingTemplateName);
        if w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) || w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_SOLD) {
            return;
        }
        let bone = |w: &W, name: &AsciiString| Object::getSingleLogicalBonePosition(w, me, name);
        let (oldSpaces, oldRunways) = (std::mem::take(&mut w[this].m_spaces), std::mem::take(&mut w[this].m_runways));
        // We want to sort the spaces so that we have runway 1 space 1, runway 2 space 1, R1S2, R2S2, R1S3...
        for row in 0..d.m_numRows as usize {
            for col in 0..d.m_numCols as usize {
                // With fewer names than NumSpacesPerRunway the C++ reads behind the end of the list.
                let name = d.m_runwayInfo[col].m_spacesBoneNames.get(row).cloned().unwrap_or_default();
                let prep = bone(w, &name);
                let old = oldSpaces.get(w[this].m_spaces.len()).map_or(NOBODY, |it| it.m_objectInSpace);
                let mut space = FlightDeckBehavior_FlightDeckInfo {
                    m_prep: prep.pos,
                    m_orientation: prep.mtx.Get_Z_Rotation(),
                    m_runway: col as i32,
                    m_objectInSpace: old,
                };
                if createUnits && w[this].m_thingTemplate.is_some() {
                    let team = Object::getControllingPlayer(w, me).and_then(|player| w[player].m_defaultTeam);
                    let jet = TheThingFactory_newObject(w, w[this].m_thingTemplate, team);
                    w[jet].m_producerID = w.getID(me);
                    w[jet].setStatus(ObjectStatusTypes::OBJECT_STATUS_DECK_HEIGHT_OFFSET, true);
                    space.m_objectInSpace = w.getID(jet);
                    let mut w = w.be(jet);
                    setPosition(&mut w, &space.m_prep);
                    setOrientation(&mut w, space.m_orientation)
                }
                w[this].m_spaces.push(space)
            }
        }
        for col in 0..d.m_numCols as usize {
            let (it, old) = (&d.m_runwayInfo[col], oldRunways.get(col).cloned().unwrap_or_default());
            let first = it.m_creationBoneNames.first().map(|name| bone(w, name).mtx);
            let places = |w: &W, names: &[AsciiString]| names.iter().map(|name| bone(w, name).pos).collect::<Vec<_>>();
            let (taxi, creation) = (places(w, &it.m_taxiBoneNames), places(w, &it.m_creationBoneNames));
            let [start, end, landingStart, landingEnd] =
                [&it.m_takeoffBoneNames[0], &it.m_takeoffBoneNames[1], &it.m_landingBoneNames[0], &it.m_landingBoneNames[1]].map(|name| bone(w, name).pos);
            w[this].m_runways.push(FlightDeckBehavior_RunwayInfo {
                m_start: start,
                m_end: end,
                m_landingStart: landingStart,
                m_landingEnd: landingEnd,
                m_taxi: taxi,
                m_creation: creation,
                m_startOrient: first.as_ref().map_or(0.0, |it| it.Get_Z_Rotation()),
                m_startTransform: first.unwrap_or_default(),
                m_inUseByForTakeoff: old.m_inUseByForTakeoff,
                m_inUseByForLanding: old.m_inUseByForLanding,
            })
        }
        w[this].m_gotInfo = true
    }
    fn purgeDead(w: &mut Now, this: Deck) {
        Self::buildInfo(w, this, true);
        let gone = |w: &W, id: ObjectID| id != NOBODY && isGone(w, id);
        for i in 0..w[this].m_spaces.len() {
            if gone(w, w[this].m_spaces[i].m_objectInSpace) {
                w[this].m_spaces[i].m_objectInSpace = NOBODY
            }
        }
        for i in 0..w[this].m_runways.len() {
            if gone(w, w[this].m_runways[i].m_inUseByForTakeoff) {
                w[this].m_runways[i].m_inUseByForTakeoff = NOBODY
            }
            if gone(w, w[this].m_runways[i].m_inUseByForLanding) {
                w[this].m_runways[i].m_inUseByForLanding = NOBODY
            }
        }
        if w[this].m_healing.iter().any(|it| gone(w, it.m_gettingHealedID)) {
            let mut healing = std::mem::take(&mut w[this].m_healing);
            healing.retain(|it| !gone(w, it.m_gettingHealedID));
            w[this].m_nextHealFrame = nextHealFrame(w, &healing);
            w[this].m_healing = healing
        }
    }

    fn findPPI(w: &W, this: Deck, id: ObjectID) -> Option<usize> {
        // INVALID_ID: shouldn't call this way, but Weapon mistakenly does sometimes, so check for it
        if id == NOBODY { None } else { w[this].m_spaces.iter().position(|it| it.m_objectInSpace == id) }
    }
    fn runwayOf<'a>(w: &'a W, this: Deck, id: ObjectID) -> Option<&'a FlightDeckBehavior_RunwayInfo> {
        w[this].m_runways.get(w[this].m_spaces[Self::findPPI(w, this, id)?].m_runway as usize)
    }
    fn reserveSpace(w: &mut Now, this: Deck, id: ObjectID, parkingOffset: Real) -> Option<PPInfo> {
        Self::purgeDead(w, this);
        let at = Self::findPPI(w, this, id).or_else(|| w[this].m_spaces.iter().position(|it| it.m_objectInSpace == NOBODY))?;
        w[this].m_spaces[at].m_objectInSpace = id;
        if data::<FlightDeckBehaviorModuleData>(w, this).m_landingDeckHeightOffset != 0.0 {
            setOnDeck(w, id, true)
        }
        let (mut info, orientation) = (Self::calcPPInfo(w, this, id)?, w[this].m_spaces[at].m_orientation);
        if parkingOffset != 0.0 {
            info.parkingSpace.x += parkingOffset * Cos(orientation);
            info.parkingSpace.y += parkingOffset * Sin(orientation)
        }
        Some(info)
    }
    fn calcPPInfo(w: &W, this: Deck, id: ObjectID) -> Option<PPInfo> {
        const APPROACH_DIST: Real = 0.75;
        let (it, rr) = (&w[this].m_spaces[Self::findPPI(w, this, id)?], Self::runwayOf(w, this, id)?);
        let d = data::<FlightDeckBehaviorModuleData>(w, this);
        // So far beyond the one end of it, seen from the other, and in the air
        let beyond = |near: &Coord3D, far: &Coord3D| Coord3D {
            x: near.x + (near.x - far.x) * APPROACH_DIST,
            y: near.y + (near.y - far.y) * APPROACH_DIST,
            z: near.z + d.m_approachHeight + d.m_landingDeckHeightOffset,
        };
        let isTakingOff = w[this].m_runways.iter().any(|it| it.m_inUseByForTakeoff == id);
        Some(PPInfo {
            parkingSpace: it.m_prep,
            runwayPrep: it.m_prep,
            parkingOrientation: it.m_orientation,
            runwayStart: if isTakingOff { it.m_prep } else { rr.m_start },
            runwayEnd: rr.m_end,
            runwayExit: beyond(&rr.m_end, &rr.m_start),
            runwayLandingStart: rr.m_landingStart,
            runwayLandingEnd: rr.m_landingEnd,
            runwayApproach: beyond(&rr.m_landingStart, &rr.m_landingEnd),
            // the runway's takeoff distance used by JetAIUpdate for calculating lift
            runwayTakeoffDist: (rr.m_start - rr.m_end).length(),
            ..Default::default()
        })
    }
    fn releaseSpace(w: &mut Now, this: Deck, id: ObjectID) {
        Self::purgeDead(w, this);
        for it in w[this].m_spaces.iter_mut().filter(|it| it.m_objectInSpace == id) {
            it.m_objectInSpace = NOBODY
        }
        setOnDeck(w, id, false)
    }
    fn reserveRunway(w: &mut Now, this: Deck, id: ObjectID, forLanding: bool) -> bool {
        Self::purgeDead(w, this);
        // Only look at the front spaces for takeoff. You can't take off from the back!
        let numCols = data::<FlightDeckBehaviorModuleData>(w, this).m_numCols as usize;
        let Some(at) = Self::findPPI(w, this, id).filter(|at| forLanding || *at < numCols) else { return false };
        let runway = w[this].m_spaces[at].m_runway as usize;
        let it = &mut w[this].m_runways[runway];
        let used = if forLanding { &mut it.m_inUseByForLanding } else { &mut it.m_inUseByForTakeoff };
        if *used == NOBODY {
            *used = id
        }
        *used == id
    }
    fn parked(w: &mut Now, this: Deck) -> Vec<Obj> {
        Self::purgeDead(w, this);
        w[this].m_spaces.iter().filter_map(|it| w.findObjectByID(it.m_objectInSpace)).collect()
    }
    fn killAllParkedUnits(w: &mut Now, this: Deck) {
        let parked = Self::parked(w, this);
        killAll(w, parked);
        Self::purgeDead(w, this)
    }

    // ---- who stands where

    fn isIdle(w: &W, jet: Obj) -> bool {
        w[jet].m_ai.is_some_and(|ai| AIInterface::isIdle(w, ai))
    }
    fn isAbleToGiveUpParkingSpace(w: &mut Now, this: Deck, jet: Option<Obj>) -> bool {
        // If we're airborne or non-existant, someone else can have my spot if they need it.
        let Some(jet) = jet.filter(|it| !w[*it].isAirborneTarget()) else { return true };
        // If I'm not idle, I'm certainly not parked. But I could be on route to park in my space!
        let Some(ai) = JetAIUpdate::of(w, jet).filter(|ai| !Self::isIdle(w, jet) && !JetAIUpdate::isTaxiingToParking(w, *ai)) else { return false };
        // We're definitely not airborne, so if our pending command is to land at the carrier, nuke the pending command.
        if w[ai].friend_getPendingCommandType() == AICommandType::AICMD_ENTER || w[this].m_designatedCommand == AICommandType::AICMD_IDLE {
            w[ai].friend_purgePendingCommand();
            return false;
        }
        // But make sure we're not waiting to takeoff!
        let id = w.getID(jet);
        !w[this].m_runways.iter().any(|it| it.m_inUseByForTakeoff == id)
    }
    /// There is a one frame lag between the time a jet gets assigned to the front spot, and the time it's AI is able to order it to taxi into the position. When this happens, the ramp triggers its animation, and the jet drives through it.
    /// So to counter that, simply check the distance between the jet and the space.
    fn isInPositionToTakeoff(w: &W, this: Deck, jet: Obj, front: usize) -> bool {
        Self::findPPI(w, this, w.getID(jet)).filter(|at| *at < front).is_some_and(|at| {
            let prep = w[this].m_spaces[at].m_prep;
            getDistanceSquaredToPos(w, jet, &prep, DistanceCalculationType::FROM_CENTER_2D) < 10.0
        })
    }
    fn isAbleToMoveForward(w: &W, jet: Obj) -> bool {
        // We might be rearming... if so, allow it.
        !w[jet].isAirborneTarget() && JetAIUpdate::of(w, jet).is_some_and(|ai| Self::isIdle(w, jet) || JetAIUpdate::isReloading(w, ai))
    }
    /// The front-most available space on his runway that doesn't have any planes blocking it. He has it from now on, and whoever had it and is not there has his.
    fn calcBestParkingAssignment(w: &mut Now, this: Deck, id: ObjectID) -> Option<Coord3D> {
        let mine = Self::findPPI(w, this, id)?;
        let runway = w[this].m_spaces[mine].m_runway;
        let mut best: Option<(usize, Option<Obj>)> = None;
        for index in 0..mine {
            if w[this].m_spaces[index].m_runway != runway {
                continue;
            }
            let nonIdleJet = w.findObjectByID(w[this].m_spaces[index].m_objectInSpace);
            if !Self::isAbleToGiveUpParkingSpace(w, this, nonIdleJet) {
                best = None // Ugh, there's a plane parked between us and the best spot!
            } else if best.is_none() {
                best = Some((index, nonIdleJet))
            }
        }
        let (index, jet) = best?;
        w[this].m_spaces[mine].m_objectInSpace = jet.map_or(NOBODY, |it| w.getID(it));
        w[this].m_spaces[index].m_objectInSpace = id;
        Some(w[this].m_spaces[index].m_prep)
    }

    // ---- its turn

    fn turn(w: &mut Now, me: Obj, this: Deck) {
        Self::purgeDead(w, this);
        // One that is still being built, or is sold before it knows its places, has none. The C++ reads behind the end of the empty list.
        if !w[this].m_gotInfo {
            return;
        }
        let (d, now) = (data::<FlightDeckBehaviorModuleData>(w, this), w.getFrame());
        if now >= w[this].m_nextHealFrame {
            let healing = w[this].m_healing.clone();
            w[this].m_nextHealFrame = nextHealFrame(w, &healing);
            healAll(&mut w.be(me), &healing, d.m_healAmount)
        }
        if now >= w[this].m_nextCleanupFrame {
            Self::moveUp(w, me, this, d)
        }
        Self::replaceLost(w, me, this, d);
        // If the carrier has at least one aircraft, then allow it to attack.
        let hasAircraft = w[this].m_spaces.iter().any(|it| it.m_objectInSpace != NOBODY);
        w[me].setStatus(ObjectStatusTypes::OBJECT_STATUS_NO_ATTACK, !hasAircraft);
        for i in 0..d.m_numCols as usize {
            Self::launch(w, me, this, d, i)
        }
    }
    /// Periodically, we want to look at all the aircraft assignments and keep them near the front of the carrier at all times. We do this with the following steps:
    ///   1) Detect non-idle plane assigned to frontmost spaces (implying spot is empty)
    ///   2) Promote next idle plane behind it to move up and take it's spot. The original plane will get assigned to it's old spot (thus bubblesorted eventually to the rear).
    fn moveUp(w: &mut Now, me: Obj, this: Deck, d: &FlightDeckBehaviorModuleData) {
        let now = w.getFrame();
        w[this].m_nextCleanupFrame = now + d.m_cleanupFrames;
        let mut complete = [false; MAX_RUNWAYS];
        for spaceID in 0..w[this].m_spaces.len() {
            let it = w[this].m_spaces[spaceID].clone();
            let nonIdleJet = w.findObjectByID(it.m_objectInSpace);
            // Either we don't have a jet, or the jet is busy (meaning it's not parked there). When a jet isn't in his spot, we will look for jets behind him to move up to take up his spot: the spaces are sorted Runway 1 Space 1, R2S1, R1S2...
            let isFree = Self::isAbleToGiveUpParkingSpace(w, this, nonIdleJet);
            // The C++ asks after the runway whether it is complete, and then goes on along the other runways' places. Nobody there is asked for, since that runway stays complete.
            if !isFree || complete[it.m_runway as usize] {
                continue;
            }
            let behind = spaceID + d.m_numCols as usize;
            let Some(parkedJet) =
                w[this].m_spaces.get(behind).and_then(|it| w.findObjectByID(it.m_objectInSpace)).filter(|it| Self::isAbleToMoveForward(w, *it))
            else {
                continue;
            };
            // We have found the best candidate to replace our empty space. Now handle assignment swap.
            w[this].m_spaces[spaceID].m_objectInSpace = w.getID(parkedJet);
            w[this].m_spaces[behind].m_objectInSpace = nonIdleJet.map_or(NOBODY, |it| w.getID(it));
            // Give the parkedJet a move order to taxi over to the new spot. However, we need to set a status bit to tell the AI the difference between taxiing from a hangar and reassigning a parking space.
            w[parkedJet].setStatus(ObjectStatusTypes::OBJECT_STATUS_REASSIGN_PARKING, true);
            // Doesn't matter what we push in now, the JetOrHeliTaxiState::onEnter() will nuke it and calculate the taxi point to move through.
            tellAI(w, parkedJet, move |w, ai| AIUpdateInterface::aiFollowExitProductionPath(w, ai, vec![it.m_prep], Some(me), AI));
            // Determine if the first plane in each row has completed a move. We want to lag the additional planes instead of moving them all simultaneously. So this is the exit condition if one plane per runway has been bumped.
            complete[it.m_runway as usize] = true;
            w[this].m_nextCleanupFrame = now + d.m_humanFollowFrames
        }
    }
    /// Handle automatic production of lost aircraft.
    fn replaceLost(w: &mut Now, me: Obj, this: Deck, d: &FlightDeckBehaviorModuleData) {
        let now = w.getFrame();
        // Reset timer if we just finished building an aircraft.
        if w[this].m_nextAllowedProductionFrame <= now {
            w[this].m_startedProductionFrame = NEVER
        }
        // Unassigned space?... so we can build a replacement. But are we already building one?
        let Some(production) = ProductionUpdate::of(w, me).filter(|_| w[this].m_spaces.iter().any(|it| it.m_objectInSpace == NOBODY)) else { return };
        let template = w[this].m_thingTemplate;
        if w[production].m_productionQueue.is_empty() && now >= w[this].m_nextAllowedProductionFrame && template.is_some() {
            let number = ProductionUpdate::requestUniqueUnitID(w, production);
            ProductionUpdate::queueCreateUnit(w, production, template, number);
            w[this].m_startedProductionFrame = now;
            w[this].m_nextAllowedProductionFrame = now + d.m_replacementFrames + d.m_dockAnimationFrames
        }
    }
    /// The ramps are the doors 2 and 3 of the model.
    fn setRamp(w: &mut Now, me: Obj, i: usize, isOpening: bool) {
        use ModelConditionFlagType as M;
        let at = i as i32 * (M::MODELCONDITION_DOOR_3_OPENING.0 - M::MODELCONDITION_DOOR_2_OPENING.0);
        let shown = &mut w[me].m_modelCondition;
        shown.set(M(M::MODELCONDITION_DOOR_2_OPENING.0 + at), isOpening);
        shown.set(M(M::MODELCONDITION_DOOR_2_CLOSING.0 + at), !isOpening)
    }
    /// The next one of this runway, if it is time: first its ramp goes up, and when it is up he flies.
    fn launch(w: &mut Now, me: Obj, this: Deck, d: &FlightDeckBehaviorModuleData, i: usize) {
        let now = w.getFrame();
        let jet = w.findObjectByID(w[this].m_spaces[i].m_objectInSpace);
        if let Some(jet) = jet
            && !Self::isAbleToGiveUpParkingSpace(w, this, Some(jet))
            && Self::isInPositionToTakeoff(w, this, jet, d.m_numCols as usize)
            && Self::hasTakeoffOrders(w, this)
            && w[this].m_nextLaunchWaveFrame[i] <= now
        {
            // Handle making the ramp going up and holding the launch until it's completely up.
            if !w[this].m_rampUp[i] {
                w[this].m_rampUp[i] = true;
                w[this].m_rampUpFrame[i] = now + d.m_launchRampFrames;
                w[this].m_lowerRampFrame[i] = NEVER;
                Self::setRamp(w, me, i, true)
            }
            // Handle launching the wave of fighters.
            if w[this].m_rampUpFrame[i] <= now {
                Self::propagateOrderToSpecificPlane(w, me, this, jet);
                w[this].m_nextLaunchWaveFrame[i] = now + d.m_launchWaveFrames;
                w[this].m_catapultSystemFrame[i] = now + d.m_catapultFireFrames;
                w[this].m_lowerRampFrame[i] = now + d.m_lowerRampFrames
            }
        }
        // Handle firing of the catapult steam effect upon launching planes.
        let steam = d.m_runwayInfo[i].m_catapultParticleSystem;
        if w[this].m_catapultSystemFrame[i] <= now && steam.is_some() {
            w[this].m_catapultSystemFrame[i] = NEVER;
            let runway = &w[this].m_runways[i];
            let (mut at, start) = (runway.m_startTransform, runway.m_start);
            at.Set_Translation(&math::vector3::Vector3::new(start.x, start.y, start.z));
            let system = rules(w).TheParticleSystemManager.keyOf(steam);
            show(&mut w.be(me), Audience::Thing, Seen::ParticlesAt { system, at })
        }
        // Handle lowering the ramp after the fighter has been launched.
        if w[this].m_rampUp[i] && w[this].m_lowerRampFrame[i] <= now {
            w[this].m_rampUp[i] = false;
            Self::setRamp(w, me, i, false)
        }
    }

    /// Here is the thing I want you to exit
    fn exitObjectViaDoor(w: &mut Now, this: Deck, newObj: Obj, exitDoor: ExitDoorType) {
        let (me, id) = (buildingOf(w, this.up()), w.getID(newObj));
        // Electronic Arts' code asks for a space only with a door, and without one reads through NULL below. This is the reference's repair.
        let free = w[this].m_spaces.iter().position(|it| it.m_objectInSpace == NOBODY);
        let Some(at) = free.filter(|_| exitDoor != ExitDoorType::DOOR_NONE_NEEDED) else { return };
        w[this].m_spaces[at].m_objectInSpace = id;
        let offset = JetAIUpdate::of(w, newObj).map_or(0.0, |jet| JetAIUpdate::friend_getParkingOffset(w, jet));
        Self::reserveSpace(w, this, id, offset);
        let prep = w[this].m_spaces[at].m_prep;
        let Some((from, angle)) = Self::runwayOf(w, this, id).and_then(|it| Some((*it.m_creation.first()?, it.m_startOrient))) else { return };
        putInto(w, newObj, &from, angle);
        // Doesn't matter what we push in now, the JetOrHeliTaxiState::onEnter() will nuke it and calculate the taxi points to move through.
        tellAI(w, newObj, move |w, ai| AIUpdateInterface::aiFollowExitProductionPath(w, ai, vec![prep], Some(me), AI))
    }

    // ---- its orders

    /// Do NOT extend the base class AI. The carrier is a dumb stump that only propagates orders to it's aircraft.
    fn aiDoCommand(w: &mut W, this: Mine<Self>, parms: &AICommandParms) {
        use AICommandType as C;
        if parms.m_cmdSource == AI {
            return;
        }
        // Now the only time we care about anything is if we were ordered to attack something or attack move.
        let (target, pos) = match parms.m_cmd {
            C::AICMD_GUARD_POSITION | C::AICMD_ATTACK_POSITION | C::AICMD_ATTACKMOVE_TO_POSITION => (None, parms.m_pos),
            C::AICMD_FORCE_ATTACK_OBJECT | C::AICMD_ATTACK_OBJECT => (parms.m_obj, Coord3D::default()),
            C::AICMD_IDLE => (None, Coord3D::default()),
            _ => return w[this].m_designatedCommand = C::AICMD_NO_COMMAND,
        };
        let id = target.map_or(NOBODY, |it| w.getID(it));
        let it = &mut w[this];
        (it.m_designatedTarget, it.m_designatedPosition, it.m_designatedCommand) = (id, pos, parms.m_cmd);
        let (me, this) = (w.me().idx(), this.idx());
        w.then(rank::CLAIM, me, move |w| {
            for at in 0..w[this].m_spaces.len() {
                if let Some(jet) = w.findObjectByID(w[this].m_spaces[at].m_objectInSpace)
                    && Self::isAbleToGiveUpParkingSpace(w, this, Some(jet))
                {
                    Self::propagateOrderToSpecificPlane(w, me, this, jet)
                }
            }
        })
    }
    fn hasTakeoffOrders(w: &mut Now, this: Deck) -> bool {
        use AICommandType as C;
        match w[this].m_designatedCommand {
            C::AICMD_GUARD_POSITION | C::AICMD_ATTACK_POSITION | C::AICMD_ATTACKMOVE_TO_POSITION => true,
            C::AICMD_FORCE_ATTACK_OBJECT | C::AICMD_ATTACK_OBJECT => {
                let isThere = w.findObjectByID(w[this].m_designatedTarget).is_some();
                if !isThere {
                    (w[this].m_designatedCommand, w[this].m_designatedTarget) = (C::AICMD_NO_COMMAND, NOBODY)
                }
                isThere
            }
            _ => false,
        }
    }
    fn propagateOrderToSpecificPlane(w: &mut Now, me: Obj, this: Deck, jet: Obj) {
        use AICommandType as C;
        let (command, target, m_pos) = (w[this].m_designatedCommand, w.findObjectByID(w[this].m_designatedTarget), w[this].m_designatedPosition);
        let (kind, m_obj, source) = match command {
            C::AICMD_GUARD_POSITION | C::AICMD_ATTACK_POSITION | C::AICMD_ATTACKMOVE_TO_POSITION => (command, None, AI),
            C::AICMD_FORCE_ATTACK_OBJECT | C::AICMD_ATTACK_OBJECT => (C::AICMD_FORCE_ATTACK_OBJECT, target, CommandSourceType::CMD_FROM_PLAYER),
            C::AICMD_IDLE => (C::AICMD_ENTER, Some(me), AI),
            _ => return,
        };
        let m_intValue = if command == C::AICMD_GUARD_POSITION { GuardMode::GUARDMODE_NORMAL.0 } else { NO_MAX_SHOTS_LIMIT };
        tellAI(w, jet, move |w, ai| AIInterface::aiDoCommand(w, ai, &AICommandParms { m_pos, m_obj, m_intValue, ..AICommandParms::new(kind, source) }))
    }
}
