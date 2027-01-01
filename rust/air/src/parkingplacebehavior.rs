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

//! Translated to Rust and changed: ParkingPlaceBehavior.h and ParkingPlaceBehavior.cpp: an airfield. Who has which hangar and which runway, who waits for one, and who is repaired there.
//!
//! Where its hangars, parking places and runways are say the bones of its model. Who gets a place is a question to one who changes with the answer: only deeds ask it, those of rank CLAIM.

use crate::*;
use ai::AIUpdateInterfaceMembers;
use damage::ObjectDamage;
use economy::{ProductionUpdate, buildingOf};
use enums::*;
use fields::fields;
use math::basetype::{Coord3D, RTS};
use math::trig::{Cos, Sin};
use object::*;
use xfer::{Saved, Snapshot, Xfer, saved_fields, xferVersion};

fields! {
    #[derive(Clone)]
    pub struct ParkingPlaceBehavior_HealingInfo, state {
        m_gettingHealedID: ObjectID = ObjectID::INVALID_ID, state;
        m_healStartFrame: u32, state;
    }
}

fields! {
    #[derive(Clone)]
    pub struct ParkingPlaceBehavior_RunwayInfo, state {
        m_start: Coord3D, state;
        m_end: Coord3D, state;
        m_inUseBy: ObjectID = ObjectID::INVALID_ID, state;
        m_nextInLineForTakeoff: ObjectID = ObjectID::INVALID_ID, state;
        m_wasInLine: bool, state;
    }
}

fields! {
    #[derive(Clone)]
    pub struct ParkingPlaceBehavior_ParkingPlaceInfo, state {
        m_hangarStart: Coord3D, state;
        m_hangarStartOrient: Real, state;
        m_location: Coord3D, state;
        m_prep: Coord3D, state;
        m_orientation: Real, state;
        m_runway: i32, state;
        m_door: ExitDoorType = ExitDoorType::DOOR_NONE_AVAILABLE, state;
        m_objectInSpace: ObjectID = ObjectID::INVALID_ID, state;
        m_reservedForExit: bool, state;
    }
}

saved_fields! {
    ParkingPlaceBehavior_ParkingPlaceInfo { m_objectInSpace m_reservedForExit }
    ParkingPlaceBehavior_RunwayInfo { m_inUseBy m_nextInLineForTakeoff m_wasInLine }
    ParkingPlaceBehavior_HealingInfo { m_gettingHealedID m_healStartFrame }
}
fields! {
    #[derive(Clone)]
    pub struct ParkingPlaceBehavior : UpdateModule, state {
        m_heliRallyPoint: Coord3D, state;
        /// Only move to the rally point if this is true
        m_heliRallyPointExists: bool, state;
        m_nextHealFrame: u32 = FOREVER, state;
        m_spaces: Vec<ParkingPlaceBehavior_ParkingPlaceInfo>, state;
        m_runways: Vec<ParkingPlaceBehavior_RunwayInfo>, state;
        /// note, this list can vary in size, and be larger than the parking space count
        m_healing: Vec<ParkingPlaceBehavior_HealingInfo>, state;
        m_gotInfo: bool, state;
    }
}
impl Snapshot for ParkingPlaceBehavior {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        let version = xferVersion(xfer, 3)?;
        self.base.xfer(xfer)?;
        // How many there are says its data, and where they are its model.
        xfer::resized::<u8, _>(&mut self.m_spaces, xfer)?;
        xfer::resized::<u8, _>(&mut self.m_runways, xfer)?;
        xfer::counted::<u8, _>(&mut self.m_healing, xfer)?;
        if version >= 2 {
            self.m_heliRallyPoint.xfer(xfer)?;
            self.m_heliRallyPointExists.xfer(xfer)?
        }
        if version >= 3 { self.m_nextHealFrame.xfer(xfer) } else { Ok(()) }
    }
}
class!(ParkingPlaceBehavior = classes::PARKING_PLACE_BEHAVIOR, shared, is UpdateModule BehaviorModule);

const FOREVER: u32 = 0x3fffffff;
/// Five times a second
const HEAL_RATE_FRAMES: i32 = LOGICFRAMES_PER_SECOND / 5;
const NOBODY: ObjectID = ObjectID::INVALID_ID;
const HELIPAD: &[u8] = b"HeliPark01";

/// Nobody is there any more who could have this place.
pub(crate) fn isGone(w: &W, id: ObjectID) -> bool {
    w.findObjectByID(id).is_none_or(|it| w[it].isEffectivelyDead())
}
fn holdDoor(w: &mut Now, building: Obj, door: ExitDoorType, isOpen: bool) {
    if let Some(production) = ProductionUpdate::of(w, building) {
        ProductionUpdate::setHoldDoorOpen(w, production, door, isOpen)
    }
}
fn landsOnHelipad(w: &W, thing: ThingTemplateRef) -> bool {
    rules(w).TheThingFactory[thing].m_kindof.test(KindOfType::KINDOF_PRODUCED_AT_HELIPAD)
}
/// He stands on a deck, and not on the ground below it.
pub(crate) fn setOnDeck(w: &mut Now, id: ObjectID, isOn: bool) {
    if let Some(it) = w.findObjectByID(id) {
        w[it].setStatus(ObjectStatusTypes::OBJECT_STATUS_DECK_HEIGHT_OFFSET, isOn)
    }
}
/// Whoever parks has to go with the airfield: who flies above it does not, unless he is about to land or has just left the ground.
fn isInTheAir(w: &W, who: Obj) -> bool {
    Object::isAboveTerrain(w, who) && !JetAIUpdate::of(w, who).is_some_and(|jet| w[jet].friend_isTakeoffOrLandingInProgress())
}

// ---- what an airfield and a carrier have in common

type Healing = Vec<ParkingPlaceBehavior_HealingInfo>;
/// When somebody of them gets something next
pub(crate) fn nextHealFrame(w: &W, healing: &Healing) -> u32 {
    if healing.is_empty() { FOREVER } else { w.getFrame() + frames(w, HEAL_RATE_FRAMES) }
}
/// Whether that changes anything
pub(crate) fn changeHealing(w: &W, healing: &mut Healing, healee: Obj, add: bool) -> bool {
    let (m_gettingHealedID, m_healStartFrame) = (w.getID(healee), w.getFrame());
    let isHealed = |it: &ParkingPlaceBehavior_HealingInfo| it.m_gettingHealedID == m_gettingHealedID;
    if healing.iter().any(isHealed) == add {
        return false;
    }
    if add {
        healing.push(ParkingPlaceBehavior_HealingInfo { m_gettingHealedID, m_healStartFrame })
    } else {
        healing.retain(|it| !isHealed(it))
    }
    true
}
pub(crate) fn healAll(w: &mut W, healing: &Healing, healAmount: Real) {
    let me = w.me().idx();
    let amount = HEAL_RATE_FRAMES as Real * healAmount * (1.0 / LOGICFRAMES_PER_SECOND as Real);
    for it in healing {
        if let Some(healee) = w.findObjectByID(it.m_gettingHealedID).filter(|it| !w[*it].isEffectivelyDead()) {
            w.then(rank::DAMAGE, healee, move |w| Object::attemptHealing(w, healee, amount, Some(me)))
        }
    }
}
/// It changes hands, and with it all who stand there. Who is in the air loses his place, if he does not go to the same player.
pub(crate) fn defectAll(w: &mut Now, me: Obj, parked: Vec<Obj>, newTeam: Idx<Team>, detectionTime: u32, releaseSpace: impl Fn(&mut Now, ObjectID)) {
    for it in parked {
        if w[it].isEffectivelyDead() {
            continue;
        }
        if !isInTheAir(w, it) {
            Object_defect(w, it, Some(newTeam), detectionTime)
        } else if Some(Team::getControllingPlayer(w, newTeam)) != Object::getControllingPlayer(w, it) {
            let id = w.getID(it);
            releaseSpace(w, id);
            if w[it].m_producerID == w.getID(me) {
                w[it].m_producerID = NOBODY
            }
        }
    }
}
pub(crate) fn killAll(w: &mut Now, parked: Vec<Obj>) {
    for it in parked {
        if !w[it].isEffectivelyDead() && !isInTheAir(w, it) {
            Object_kill(w, it)
        }
    }
}

impl ParkingPlaceBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| constructAsleep(w, this, UPDATE_SLEEP_NONE)),
        update: Some(|w, this| Self::update(w, this.cast())),
        onDie: Some(|w, this, _| Self::killAllParkedUnits(w, own(this))),
        loadPostProcess: Some(|w, this| Self::buildInfo(w, own(this))),
        exit: Some(&Self::EXIT),
        parking: Some(&Self::PARKING),
        ..ModuleClass::of::<Self>()
    };
    const PARKING: ParkingPlaceBehaviorInterface = ParkingPlaceBehaviorInterface {
        shouldReserveDoorWhenQueued: |w, _, thing| !landsOnHelipad(w, thing),
        hasAvailableSpaceFor: |w, this, thing| Self::hasAvailableSpaceFor(w, own(this), thing),
        hasReservedSpace: |w, this, id| Self::findPPI(w, own(this), id).is_some(),
        reserveSpace: |w, this, id, parkingOffset| Self::reserveSpace(w, own(this), id, parkingOffset),
        releaseSpace: |w, this, id| Self::releaseSpace(w, own(this), id),
        reserveRunway: |w, this, id, forLanding| Self::reserveRunway(w, own(this), id, forLanding),
        calcPPInfo: |w, this, id| Self::calcPPInfo(w, own(this), id),
        releaseRunway: |w, this, id| Self::releaseRunway(w, own(this), id),
        getRunwayCount: |w, this| w[own::<Self>(this)].m_runways.len() as i32,
        // We don't care about type because these runways share the runway for taking off and landing.
        getRunwayReservation: |w, this, runway, _| {
            let this = own::<Self>(this);
            Self::purgeDead(w, this);
            w[this].m_runways.get(runway as usize).map_or(NOBODY, |it| it.m_inUseBy)
        },
        transferRunwayReservationToNextInLineForTakeoff: |w, this, id| Self::transferRunwayReservationToNextInLineForTakeoff(w, own(this), id),
        getApproachHeight: |w, this| data::<ParkingPlaceBehaviorModuleData>(w, this).m_approachHeight,
        getLandingDeckHeightOffset: |w, this| data::<ParkingPlaceBehaviorModuleData>(w, this).m_landingDeckHeightOffset,
        isHealee: |w, this, id| w[own::<Self>(this)].m_healing.iter().any(|it| it.m_gettingHealedID == id),
        setHealee: |w, this, healee, add| Self::setHealee(w, own(this), healee, add),
        killAllParkedUnits: |w, this| Self::killAllParkedUnits(w, own(this)),
        defectAllParkedUnits: |w, this, newTeam, detectionTime| Self::defectAllParkedUnits(w, own(this), newTeam, detectionTime),
        calcBestParkingAssignment: |_, _, _| None,
        getTaxiLocations: |_, _, _| Vec::new(),
        getCreationLocations: |_, _, _| None,
    };
    const EXIT: ExitInterface = ExitInterface {
        reserveDoorForExit: |w, this, objType, _| Self::reserveDoorForExit(w, own(this), objType),
        exitObjectViaDoor: |w, this, newObj, exitDoor| Self::exitObjectViaDoor(w, own(this), newObj, exitDoor),
        exitObjectByBudding: |_, _, _, _| {},
        unreserveDoorForExit: |w, this, exitDoor| {
            if exitDoor != ExitDoorType::DOOR_NONE_NEEDED
                && let Some(it) = w[own::<Self>(this)].m_spaces.iter_mut().find(|it| it.m_door == exitDoor)
            {
                (it.m_objectInSpace, it.m_reservedForExit) = (NOBODY, false)
            }
        },
        setRallyPoint: |w, this, pos| {
            let this = &mut w[own::<Self>(this)];
            (this.m_heliRallyPointExists, this.m_heliRallyPoint) = (true, *pos)
        },
        getRallyPoint: |w, this| {
            let this = &w[own::<Self>(this)];
            this.m_heliRallyPointExists.then_some(this.m_heliRallyPoint)
        },
        // Only for the helipad: therefore the exit position is where a helicopter is made.
        getNaturalRallyPoint: |w, this, _| Self::helipad(w, this),
        getExitPosition: |w, this| Self::helipad(w, this),
        ..ExitInterface::ALWAYS
    };
    fn helipad(w: &W, this: Idx<BehaviorModule>) -> Option<Coord3D> {
        let bone = Object::getSingleLogicalBonePosition(w, buildingOf(w, this), HELIPAD);
        bone.found.then_some(bone.pos)
    }

    // ---- its places

    /// Where everything is, once it stands. Whoever comes out of a saved game has his places already, and learns here where they are.
    fn buildInfo(w: &mut Now, this: Idx<Self>) {
        let me = buildingOf(w, this.up());
        if w[this].m_gotInfo || w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) || w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_SOLD)
        {
            return;
        }
        let d = data::<ParkingPlaceBehaviorModuleData>(w, this);
        let bone = |w: &W, name: String| Object::getSingleLogicalBonePosition(w, me, name.as_bytes());
        let (oldSpaces, oldRunways) = (std::mem::take(&mut w[this].m_spaces), std::mem::take(&mut w[this].m_runways));
        for row in 1..=d.m_numRows {
            for col in 1..=d.m_numCols {
                let at = w[this].m_spaces.len();
                let (hangar, parking) = (bone(w, format!("Runway{col}Park{row}Han")), bone(w, format!("Runway{col}Parking{row}")));
                let prep = bone(w, format!("Runway{col}Prep{row}"));
                let old = oldSpaces.get(at);
                let m_door = ExitDoorType(at as i32);
                if old.is_none() {
                    holdDoor(w, me, m_door, false)
                }
                w[this].m_spaces.push(ParkingPlaceBehavior_ParkingPlaceInfo {
                    m_hangarStart: hangar.pos,
                    m_hangarStartOrient: hangar.mtx.Get_Z_Rotation(),
                    m_location: parking.pos,
                    m_orientation: parking.mtx.Get_Z_Rotation(),
                    m_prep: prep.pos,
                    m_runway: col - 1,
                    m_door,
                    m_objectInSpace: old.map_or(NOBODY, |it| it.m_objectInSpace),
                    m_reservedForExit: old.is_some_and(|it| it.m_reservedForExit),
                })
            }
        }
        for col in 1..=if d.m_hasRunways { d.m_numCols } else { 0 } {
            let (m_start, m_end) = (bone(w, format!("RunwayStart{col}")).pos, bone(w, format!("RunwayEnd{col}")).pos);
            let old = oldRunways.get(col as usize - 1).cloned().unwrap_or_default();
            w[this].m_runways.push(ParkingPlaceBehavior_RunwayInfo { m_start, m_end, ..old })
        }
        w[this].m_gotInfo = true
    }

    /// Whether purgeDead would change anything
    fn hasDead(w: &W, this: Idx<Self>) -> bool {
        let it = &w[this];
        let gone = |id: ObjectID| id != NOBODY && isGone(w, id);
        it.m_spaces.iter().any(|it| gone(it.m_objectInSpace))
            || it.m_runways.iter().any(|it| gone(it.m_inUseBy) || gone(it.m_nextInLineForTakeoff))
            || it.m_healing.iter().any(|it| gone(it.m_gettingHealedID))
    }
    fn purgeDead(w: &mut Now, this: Idx<Self>) {
        Self::buildInfo(w, this);
        if !Self::hasDead(w, this) {
            return;
        }
        let me = buildingOf(w, this.up());
        let gone = |w: &W, id: ObjectID| id != NOBODY && isGone(w, id);
        for i in 0..w[this].m_spaces.len() {
            if gone(w, w[this].m_spaces[i].m_objectInSpace) {
                Self::vacate(w, this, me, i)
            }
        }
        for i in 0..w[this].m_runways.len() {
            let it = w[this].m_runways[i].clone();
            if gone(w, it.m_inUseBy) {
                (w[this].m_runways[i].m_inUseBy, w[this].m_runways[i].m_wasInLine) = (NOBODY, false)
            }
            if gone(w, it.m_nextInLineForTakeoff) {
                w[this].m_runways[i].m_nextInLineForTakeoff = NOBODY
            }
        }
        let all = w[this].m_healing.clone();
        let left: Vec<_> = all.iter().filter(|it| !gone(w, it.m_gettingHealedID)).cloned().collect();
        if left.len() < all.len() {
            w[this].m_healing = left;
            Self::resetWakeFrame(w, this)
        }
    }
    fn vacate(w: &mut Now, this: Idx<Self>, me: Obj, at: usize) {
        let it = &mut w[this].m_spaces[at];
        (it.m_objectInSpace, it.m_reservedForExit) = (NOBODY, false);
        let door = it.m_door;
        holdDoor(w, me, door, false)
    }

    fn findPPI(w: &W, this: Idx<Self>, id: ObjectID) -> Option<usize> {
        // INVALID_ID: shouldn't call this way, but Weapon mistakenly does sometimes, so check for it
        if !w[this].m_gotInfo || id == NOBODY { None } else { w[this].m_spaces.iter().position(|it| it.m_objectInSpace == id) }
    }
    fn findEmptyPPI(w: &W, this: Idx<Self>) -> Option<usize> {
        w[this].m_spaces.iter().position(|it| it.m_objectInSpace == NOBODY && !it.m_reservedForExit)
    }
    fn hasAvailableSpaceFor(w: &W, this: Idx<Self>, thing: ThingTemplateRef) -> bool {
        // degenerate case, shouldn't happen, but just in case...
        if !w[this].m_gotInfo {
            return false;
        }
        // since this is const, and we can't purge the dead safely, just peek and see if we have a dead thing.
        landsOnHelipad(w, thing) || w[this].m_spaces.iter().any(|it| (it.m_objectInSpace == NOBODY || isGone(w, it.m_objectInSpace)) && !it.m_reservedForExit)
    }

    fn reserveSpace(w: &mut Now, this: Idx<Self>, id: ObjectID, parkingOffset: Real) -> Option<PPInfo> {
        Self::purgeDead(w, this);
        let d = data::<ParkingPlaceBehaviorModuleData>(w, this);
        let at = Self::findPPI(w, this, id).or_else(|| Self::findEmptyPPI(w, this))?;
        let it = &mut w[this].m_spaces[at];
        (it.m_objectInSpace, it.m_reservedForExit) = (id, false);
        let (door, orientation) = (it.m_door, it.m_orientation);
        if d.m_landingDeckHeightOffset != 0.0 {
            setOnDeck(w, id, true)
        }
        let mut info = Self::calcPPInfo(w, this, id)?;
        if parkingOffset != 0.0 {
            info.parkingSpace.x += parkingOffset * Cos(orientation);
            info.parkingSpace.y += parkingOffset * Sin(orientation)
        }
        let me = buildingOf(w, this.up());
        holdDoor(w, me, door, true);
        Some(info)
    }
    fn calcPPInfo(w: &W, this: Idx<Self>, id: ObjectID) -> Option<PPInfo> {
        const APPROACH_DIST: Real = 0.75;
        let it = &w[this].m_spaces[Self::findPPI(w, this, id)?];
        let d = data::<ParkingPlaceBehaviorModuleData>(w, this);
        // Without runways the C++ reads through a null pointer here. Whoever needs none gets his place.
        let runway = w[this].m_runways.get(it.m_runway as usize).cloned().unwrap_or(ParkingPlaceBehavior_RunwayInfo {
            m_start: it.m_prep,
            m_end: it.m_prep,
            ..Default::default()
        });
        let (start, end) = (runway.m_start, runway.m_end);
        let runwayApproach = Coord3D {
            x: end.x + (end.x - start.x) * APPROACH_DIST,
            y: end.y + (end.y - start.y) * APPROACH_DIST,
            z: end.z + d.m_approachHeight + d.m_landingDeckHeightOffset,
        };
        let hasWaited = w[this].m_runways.iter().any(|it| it.m_inUseBy == id && it.m_wasInLine);
        Some(PPInfo {
            parkingSpace: if d.m_parkInHangars { it.m_hangarStart } else { it.m_location },
            parkingOrientation: if d.m_parkInHangars { it.m_hangarStartOrient } else { it.m_orientation },
            runwayPrep: it.m_prep,
            runwayStart: if hasWaited { it.m_prep } else { start },
            runwayEnd: end,
            runwayApproach,
            runwayExit: runwayApproach,
            hangarInternal: it.m_hangarStart,
            hangarInternalOrient: it.m_hangarStartOrient,
            // the runway's takeoff distance used by JetAIUpdate for calculating lift
            runwayTakeoffDist: (start - end).length(),
            ..Default::default()
        })
    }
    fn releaseSpace(w: &mut Now, this: Idx<Self>, id: ObjectID) {
        Self::purgeDead(w, this);
        let me = buildingOf(w, this.up());
        for at in 0..w[this].m_spaces.len() {
            if w[this].m_spaces[at].m_objectInSpace == id {
                Self::vacate(w, this, me, at)
            }
        }
        setOnDeck(w, id, false)
    }

    // ---- its runways

    fn transferRunwayReservationToNextInLineForTakeoff(w: &mut Now, this: Idx<Self>, id: ObjectID) {
        Self::purgeDead(w, this);
        for it in &mut w[this].m_runways {
            if it.m_inUseBy == id && it.m_nextInLineForTakeoff != NOBODY {
                it.m_inUseBy = it.m_nextInLineForTakeoff;
                it.m_wasInLine = true;
                it.m_nextInLineForTakeoff = NOBODY
            }
        }
    }
    fn reserveRunway(w: &mut Now, this: Idx<Self>, id: ObjectID, forLanding: bool) -> bool {
        Self::purgeDead(w, this);
        // only planes with reserved spaces can reserve runways
        let Some(at) = Self::findPPI(w, this, id) else { return false };
        let runway = w[this].m_spaces[at].m_runway;
        let Some(it) = w[this].m_runways.get_mut(runway as usize) else { return true };
        if it.m_inUseBy == NOBODY {
            it.m_inUseBy = id;
            it.m_wasInLine = it.m_nextInLineForTakeoff == id;
            if it.m_wasInLine {
                it.m_nextInLineForTakeoff = NOBODY
            }
        } else if it.m_inUseBy != id && !forLanding && it.m_nextInLineForTakeoff == NOBODY {
            it.m_nextInLineForTakeoff = id
        }
        it.m_inUseBy == id
    }
    fn releaseRunway(w: &mut Now, this: Idx<Self>, id: ObjectID) {
        Self::purgeDead(w, this);
        for it in &mut w[this].m_runways {
            if it.m_inUseBy == id {
                (it.m_inUseBy, it.m_wasInLine) = (NOBODY, false)
            }
            if it.m_nextInLineForTakeoff == id {
                it.m_nextInLineForTakeoff = NOBODY
            }
        }
    }

    // ---- who is repaired

    fn resetWakeFrame(w: &mut Now, this: Idx<Self>) {
        w[this].m_nextHealFrame = nextHealFrame(w, &w[this].m_healing)
    }
    fn setHealee(w: &mut Now, this: Idx<Self>, healee: Obj, add: bool) {
        let mut healing = std::mem::take(&mut w[this].m_healing);
        let isNew = changeHealing(w, &mut healing, healee, add);
        w[this].m_healing = healing;
        if isNew {
            Self::resetWakeFrame(w, this)
        }
    }

    // ---- when it changes hands or falls

    fn parked(w: &mut Now, this: Idx<Self>) -> Vec<Obj> {
        Self::purgeDead(w, this);
        w[this].m_spaces.iter().filter_map(|it| w.findObjectByID(it.m_objectInSpace)).collect()
    }
    fn defectAllParkedUnits(w: &mut Now, this: Idx<Self>, newTeam: Idx<Team>, detectionTime: u32) {
        let (me, parked) = (buildingOf(w, this.up()), Self::parked(w, this));
        defectAll(w, me, parked, newTeam, detectionTime, |w, id| Self::releaseSpace(w, this, id));
        Self::purgeDead(w, this)
    }
    fn killAllParkedUnits(w: &mut Now, this: Idx<Self>) {
        let parked = Self::parked(w, this);
        killAll(w, parked);
        Self::purgeDead(w, this)
    }

    /// The original looks for the dead in each of its turns, since windows ask how many places are free.
    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        let me = w.me().idx();
        if !w[this].m_gotInfo || Self::hasDead(w, this.idx()) {
            w.then(rank::CLAIM, me, move |w| Self::purgeDead(w, this.idx()))
        }
        let now = w.getFrame();
        if now >= w[this].m_nextHealFrame {
            w[this].m_nextHealFrame = now + frames(w, HEAL_RATE_FRAMES);
            let (healing, healAmount) = (w[this].m_healing.clone(), data::<ParkingPlaceBehaviorModuleData>(w, this.idx()).m_healAmount);
            healAll(w, &healing, healAmount)
        }
        UPDATE_SLEEP_NONE
    }

    // ---- who comes out

    /// It never takes a place for somebody, even if he is known already: exitObjectViaDoor counts on that.
    fn reserveDoorForExit(w: &mut Now, this: Idx<Self>, objType: ThingTemplateRef) -> ExitDoorType {
        Self::purgeDead(w, this);
        if landsOnHelipad(w, objType) {
            return ExitDoorType::DOOR_NONE_NEEDED;
        }
        let Some(at) = Self::findEmptyPPI(w, this) else { return ExitDoorType::DOOR_NONE_AVAILABLE };
        let it = &mut w[this].m_spaces[at];
        it.m_reservedForExit = true;
        it.m_door
    }
    fn exitObjectViaDoor(w: &mut Now, this: Idx<Self>, newObj: Obj, exitDoor: ExitDoorType) {
        let (me, id) = (buildingOf(w, this.up()), w.getID(newObj));
        if exitDoor != ExitDoorType::DOOR_NONE_NEEDED {
            let Some(it) = w[this].m_spaces.iter_mut().find(|it| it.m_objectInSpace == NOBODY && it.m_reservedForExit && it.m_door == exitDoor) else {
                return;
            };
            (it.m_objectInSpace, it.m_reservedForExit) = (id, false)
        }
        let isHelicopter = Object::isKindOf(w, newObj, KindOfType::KINDOF_PRODUCED_AT_HELIPAD);
        let (at, angle, parkingSpace) = if isHelicopter {
            let bone = Object::getSingleLogicalBonePosition(w, me, HELIPAD);
            (bone.pos, bone.mtx.Get_Z_Rotation(), bone.pos)
        } else {
            let offset = JetAIUpdate::of(w, newObj).map_or(0.0, |jet| JetAIUpdate::friend_getParkingOffset(w, jet));
            match Self::reserveSpace(w, this, id, offset) {
                Some(info) => (info.hangarInternal, info.hangarInternalOrient, info.parkingSpace),
                // Without a free space the C++ sets hangarInternal nowhere: docs/order.md.
                None => (Coord3D::default(), 0.0, *w[me].getPosition()),
            }
        };
        economy::putInto(w, newObj, &at, angle);

        let rallyPoint = w[this].m_heliRallyPointExists.then_some(w[this].m_heliRallyPoint);
        let mut him = w.be(newObj);
        let Some(ai) = him[newObj].m_ai.map(|ai| him.mine(ai)) else { return };
        const AI: CommandSourceType = CommandSourceType::CMD_FROM_AI;
        if isHelicopter && let Some(to) = rallyPoint {
            AIUpdateInterface::aiMoveToPosition(&mut him, ai, &to, AI)
        } else if isHelicopter && !RTS::GENERALS() {
            // Lorenzen sez: aiMoveToPosition has an added benefit. It invokes the pathfinder to find a vacant destination.
            AIUpdateInterface::aiMoveToPosition(&mut him, ai, &parkingSpace, AI)
        } else {
            AIUpdateInterface::aiFollowExitProductionPath(&mut him, ai, vec![parkingSpace], Some(me), AI)
        }
    }
}
