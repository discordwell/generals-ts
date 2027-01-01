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

//! Translated to Rust and changed: ParkingPlaceBehaviorInterface of ParkingPlaceBehavior.h: what an airfield or a carrier says and does for those who land on it.

use crate::*;
use enums::*;
use math::basetype::Coord3D;
use world::{Idx, Now, W};

/// ParkingPlaceBehaviorInterface::PPInfo: where somebody goes who has a place there
#[derive(Clone, Copy, Default, Debug)]
pub struct PPInfo {
    pub parkingSpace: Coord3D,
    pub parkingOrientation: Real,
    pub runwayPrep: Coord3D,
    pub runwayStart: Coord3D,
    pub runwayEnd: Coord3D,
    pub runwayExit: Coord3D,
    pub runwayApproach: Coord3D,
    pub runwayLandingStart: Coord3D,
    pub runwayLandingEnd: Coord3D,
    pub runwayTakeoffDist: Real,
    pub hangarInternal: Coord3D,
    pub hangarInternalOrient: Real,
}

fn parkingClass(w: &W, this: Idx<BehaviorModule>) -> &'static ParkingPlaceBehaviorInterface {
    moduleClass(w, this).parking.unwrap_or_else(|| panic!("{this:?} has no parking places"))
}
virtuals! {
    /// Who gets a place or a runway is settled at once: only a deed can ask for one. A class has it in `ModuleClass::parking`.
    pub struct ParkingPlaceBehaviorInterface by parkingClass;
    fn shouldReserveDoorWhenQueued(w: &W, this: Idx<BehaviorModule>, thing: ThingTemplateRef) -> bool;
    fn hasAvailableSpaceFor(w: &W, this: Idx<BehaviorModule>, thing: ThingTemplateRef) -> bool;
    fn hasReservedSpace(w: &W, this: Idx<BehaviorModule>, id: ObjectID) -> bool;
    /// A place for him, or the one that he has already, and where it is. None if all are taken.
    fn reserveSpace(w: &mut Now, this: Idx<BehaviorModule>, id: ObjectID, parkingOffset: Real) -> Option<PPInfo>;
    fn releaseSpace(w: &mut Now, this: Idx<BehaviorModule>, id: ObjectID);
    fn reserveRunway(w: &mut Now, this: Idx<BehaviorModule>, id: ObjectID, forLanding: bool) -> bool;
    /// None if he has no place.
    fn calcPPInfo(w: &W, this: Idx<BehaviorModule>, id: ObjectID) -> Option<PPInfo>;
    fn releaseRunway(w: &mut Now, this: Idx<BehaviorModule>, id: ObjectID);
    fn getRunwayCount(w: &W, this: Idx<BehaviorModule>) -> i32;
    fn getRunwayReservation(w: &mut Now, this: Idx<BehaviorModule>, runway: i32, kind: RunwayReservationType) -> ObjectID;
    fn transferRunwayReservationToNextInLineForTakeoff(w: &mut Now, this: Idx<BehaviorModule>, id: ObjectID);
    fn getApproachHeight(w: &W, this: Idx<BehaviorModule>) -> Real;
    fn getLandingDeckHeightOffset(w: &W, this: Idx<BehaviorModule>) -> Real;
    /// Whether he is on the list of those who are healed
    fn isHealee(w: &W, this: Idx<BehaviorModule>, id: ObjectID) -> bool;
    fn setHealee(w: &mut Now, this: Idx<BehaviorModule>, healee: Obj, add: bool);
    fn killAllParkedUnits(w: &mut Now, this: Idx<BehaviorModule>);
    fn defectAllParkedUnits(w: &mut Now, this: Idx<BehaviorModule>, newTeam: Idx<Team>, detectionTime: u32);
    /// Of a carrier: a place nearer to the front than his own. He has it then.
    fn calcBestParkingAssignment(w: &mut Now, this: Idx<BehaviorModule>, id: ObjectID) -> Option<Coord3D>;
    /// Of a carrier: the way from the landing strip
    fn getTaxiLocations(w: &W, this: Idx<BehaviorModule>, id: ObjectID) -> Vec<Coord3D>;
    /// Of a carrier: where he comes up, and the way from there. None if he has no place.
    fn getCreationLocations(w: &W, this: Idx<BehaviorModule>, id: ObjectID) -> Option<Vec<Coord3D>>;
}

impl Object {
    /// The module that has its parking places, if it is an airfield or a carrier, or whatever else has some
    pub fn getParkingPlaceBehaviorInterface(w: &W, this: Obj) -> Option<Idx<BehaviorModule>> {
        w[this].m_behaviors.iter().copied().find(|module| moduleClass(w, *module).parking.is_some())
    }
}
