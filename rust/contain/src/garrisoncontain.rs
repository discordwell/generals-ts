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

//! Translated to Rust and changed: GarrisonContain.cpp: soldiers in a house, their places at its windows, and whose house it is.

use crate::OpenContainMembers;
use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;
use xfer::{Saved, Xfer};

pub const MAX_GARRISON_POINTS: usize = GarrisonContain_MAX_GARRISON_POINTS as usize;
pub const MAX_GARRISON_POINT_CONDITIONS: usize = 3;
const HUGE_FRAME_IN_FUTURE: u32 = 0x00ff_ffff;

fields! {
    #[derive(Clone)]
    pub struct GarrisonContainModuleData : OpenContainModuleData {
        /// if T, then I heal objects that are inside of me
        m_doIHealObjects: bool, "HealObjects": INI::parseBool;
        /// the number of frames something inside of me takes to heal
        m_framesForFullHeal: Real = 1.0, "TimeForFullHeal": INI::parseDurationReal;
        /// a sensible default for a garrison container... few exceptions, firebase is one
        m_isEnclosingContainer: bool = true, "IsEnclosingContainer": INI::parseBool;
        m_immuneToClearBuildingAttacks: bool, "ImmuneToClearBuildingAttacks": INI::parseBool;
    }
}
module_data!(GarrisonContainModuleData: OpenContainModuleData);

fields! {
    #[derive(Clone)]
    pub struct GarrisonPointData, state {
        /// object at this garrison point
        object: Option<Obj>, state;
        /// object ID that is our current target
        targetID: ObjectID, state;
        /// frame we were placed at this garrison point
        placeFrame: u32, state;
        /// last frame we fired our effects on
        lastEffectFrame: u32, state;
        /// The drawable with the muzzle flash: the picture's
        effectID: DrawableID, state;
    }
}
xfer::saved_fields!(GarrisonPointData { object targetID placeFrame lastEffectFrame effectID });
fields! {
    #[derive(Clone)]
    pub struct GarrisonContain_StationPointData, state {
        occupantID: ObjectID, state;
        position: Coord3D, state;
    }
}
fields! {
    #[derive(Clone)]
    pub struct GarrisonContain : OpenContain, version 1 {
        /// our original team before we were garrisoned
        m_originalTeam: Option<Idx<Team>>, save;
        /// if T, don't appear to be garrisoned (all stealthy)
        m_hideGarrisonedStateFromNonallies: bool, save;
        m_garrisonPointData: [GarrisonPointData; MAX_GARRISON_POINTS] = std::array::from_fn(|_| GarrisonPointData::default()), save(with xferPointData);
        m_garrisonPointsInUse: i32, save;
        /// the garrison point positions (in world coords) for pristine, damaged, and really damaged, from the bones of its model
        m_garrisonPoint: [[Coord3D; MAX_GARRISON_POINTS]; MAX_GARRISON_POINT_CONDITIONS] = [[Coord3D::default(); MAX_GARRISON_POINTS]; MAX_GARRISON_POINT_CONDITIONS], save(with xferPoints);
        /// TRUE once we have loaded the garrison point positions from the art
        m_garrisonPointsInitialized: bool, save;
        /// TRUE when m_exitRallyPoint is valid
        m_rallyValid: bool, save;
        /// Point to rally at when exiting structure (if possible)
        m_exitRallyPoint: Coord3D, save;
        m_stationPointList: Vec<GarrisonContain_StationPointData>, state;
        /// The original does not save it, so the points come from the art once more after loading.
        m_stationGarrisonPointsInitialized: bool, state;
        m_evacDisposition: EvacDisposition = EvacDisposition::EVAC_BURST_FROM_CENTER, state;
    }
}
class!(GarrisonContain = classes::GARRISON_CONTAIN, shared, is OpenContain UpdateModule BehaviorModule);

fn xferPointData(all: &mut [GarrisonPointData; MAX_GARRISON_POINTS], xfer: &mut dyn Xfer) -> xfer::Result<()> {
    let mut pointDataCount = MAX_GARRISON_POINTS as u16;
    pointDataCount.xfer(xfer)?;
    for i in 0..pointDataCount as usize {
        // More than there is room for are read and dropped.
        all.get_mut(i).unwrap_or(&mut GarrisonPointData::default()).xfer(xfer)?
    }
    Ok(())
}
fn xferPoints(all: &mut [[Coord3D; MAX_GARRISON_POINTS]; MAX_GARRISON_POINT_CONDITIONS], xfer: &mut dyn Xfer) -> xfer::Result<()> {
    xfer::pieceOf(all.as_flattened_mut(), xfer)
}

/// WEAPONBONUSCONDITION_GARRISONED
const GARRISONED: u32 = 1 << WeaponBonusConditionType::WEAPONBONUSCONDITION_GARRISONED.0;

impl GarrisonContain {
    pub const MODULE: ModuleClass =
        ModuleClass { update: Some(|w, this| Self::update(w, this.cast())), contain: Some(&Self::CONTAIN), ..ModuleClass::of::<Self>() };
    const CONTAIN: ContainModuleInterface = ContainModuleInterface {
        isGarrisonable: |_, _| true,
        isEnclosingContainerFor: |w, this, _| data::<GarrisonContainModuleData>(w, this).m_isEnclosingContainer,
        isValidContainerFor: Self::isValidContainerFor,
        onContaining: |w, this, rider| {
            if let Some(this) = this.down() {
                Self::onContaining(w, this, rider)
            }
        },
        onRemoving: |w, this, rider| {
            if let Some(this) = this.down() {
                Self::onRemoving(w, this, rider)
            }
        },
        attemptBestFirePointPosition: |w, this, source, victim| {
            if let Some(this) = this.down() {
                Self::attemptBestFirePointPosition(w, this, source, victim)
            }
        },
        isImmuneToClearBuildingAttacks: |w, this| data::<GarrisonContainModuleData>(w, this).m_immuneToClearBuildingAttacks,
        // A GarrisonContain always lets people shoot out
        isPassengerAllowedToFire: |w, this, _| w.owner::<_, Object>(this).is_none_or(|me| !w[me].isDisabledByType(DisabledType::DISABLED_SUBDUED)),
        getApparentControllingPlayer: |w, this, observingPlayer| {
            let mine = w.owner::<_, Object>(this).and_then(|me| Object::getPlayerIndex(w, me))?;
            let garrison = this.down::<GarrisonContain>().map(|it| &w[it])?;
            match garrison.m_originalTeam {
                Some(team)
                    if garrison.m_hideGarrisonedStateFromNonallies && w.the::<PlayerList>().getRelationship(mine, observingPlayer) != Relationship::ALLIES =>
                {
                    Some(w[team].m_player)
                }
                _ => Some(mine),
            }
        },
        calcBestGarrisonPosition: |w, this, targetPos| {
            let this = this.down::<GarrisonContain>()?;
            let conditionIndex = Self::findConditionIndex(w, this);
            w[this].findClosestFreeGarrisonPointIndex(conditionIndex, targetPos).map(|index| w[this].m_garrisonPoint[conditionIndex][index])
        },
        ..OpenContain::CONTAIN
    };

    fn isValidContainerFor(w: &W, this: Idx<OpenContain>, rider: Obj, checkCapacity: bool) -> bool {
        // zero-health buildings are not garrisonable. ReallyDamaged buildings are not garrisonable as well.
        let Some(body) = w.owner(this).and_then(|me: Obj| Object::getActiveBody(w, me)) else { return false };
        let isBroken = w[body].m_currentHealth <= 0.0 || w[body].m_curDamageState == BodyDamageType::BODY_REALLYDAMAGED;
        !isBroken && !Object::isKindOf(w, rider, KindOfType::KINDOF_NO_GARRISON) && OpenContain::isValidContainerFor(w, this, rider, checkCapacity)
    }

    /// Whoever is inside is moved about by the house: one deed. An empty one has nothing to do.
    pub fn update(w: &mut W, this: Mine<GarrisonContain>) -> SleepTime {
        if w[this].getContainCount() > 0 {
            let me = w.me().idx();
            w.then(rank::CONTAIN, me, move |w| Self::updateThoseInside(w, this.idx()))
        }
        UPDATE_SLEEP_NONE
    }
    fn updateThoseInside(w: &mut Now, this: Idx<GarrisonContain>) {
        // remove effectively dead objects from this garrison container
        for contained in w[this].m_containList.clone() {
            if w[contained].isEffectivelyDead() {
                // remove from container
                OpenContain::removeFromContain(w, this.up(), contained);
                // set the safe occlusion frame to way way way in the future so we never see it during death
                w[contained].m_safeOcclusionFrame = w.getFrame() + HUGE_FRAME_IN_FUTURE
            }
        }
        // matchObjectsToGarrisonPoints
        let d = data::<GarrisonContainModuleData>(w, this);
        if d.m_isEnclosingContainer {
            Self::removeInvalidObjectsFromGarrisonPoints(w, this);
            for obj in w[this].m_containList.clone() {
                // are there any objects in the center that have now obtained targets and need to move to a garrison point
                if let Some(target) = Self::victimOf(w, obj) {
                    Self::putObjectAtBestGarrisonPoint(w, this, obj, target)
                }
            }
        }
        if d.m_doIHealObjects {
            Self::healObjects(w, this, d.m_framesForFullHeal)
        }
    }
    fn victimOf(w: &W, obj: Obj) -> Option<Obj> {
        w[obj].m_ai.and_then(|ai| w.findObjectByID(w[ai].m_currentVictimID))
    }
    fn healObjects(w: &mut Now, this: Idx<GarrisonContain>, framesForFullHeal: Real) {
        for obj in w[this].m_containList.clone() {
            let Some(body) = Object::getActiveBody(w, obj) else { continue };
            // if we've been in here long enough ... set our health to max. Else, given the *whole* time it would take to heal this object, lets pretend that the object is at zero health ...
            // and give it a sliver of health as if it were at 0 health and would be fully healed at 'framesForFullHeal'
            let (most, inside) = (w[body].m_maxHealth, w.getFrame() - w[obj].m_containedByFrame);
            let m_amount = if inside as Real >= framesForFullHeal { most } else { most / framesForFullHeal };
            let mut healInfo = DamageInfo {
                in_: DamageInfoInput { m_damageType: DamageType::DAMAGE_HEALING, m_deathType: DeathType::DEATH_NONE, m_amount, ..Default::default() },
                ..Default::default()
            };
            Object_attemptDamage(w, obj, &mut healInfo)
        }
    }

    // ---- places at the windows

    /// Given the object, return the garrison point index the object is placed at ... if any
    pub fn getObjectGarrisonPointIndex(&self, obj: Obj) -> Option<usize> {
        self.m_garrisonPointData.iter().position(|it| it.object == Some(obj))
    }
    /// Based on the damage state, the index that we should use for the garrison points
    fn findConditionIndex(w: &W, this: Idx<GarrisonContain>) -> usize {
        let body = w.owner(this).and_then(|me: Obj| Object::getActiveBody(w, me));
        match body.map(|body| w[body].m_curDamageState) {
            Some(BodyDamageType::BODY_DAMAGED) => GarrisonContain_GARRISON_POINT_DAMAGED as usize,
            Some(BodyDamageType::BODY_REALLYDAMAGED | BodyDamageType::BODY_RUBBLE) => GarrisonContain_GARRISON_POINT_REALLY_DAMAGED as usize,
            _ => GarrisonContain_GARRISON_POINT_PRISTINE as usize,
        }
    }
    /// Given the target position, find the garrison point that is closest to it. only consider free garrison points
    fn findClosestFreeGarrisonPointIndex(&self, conditionIndex: usize, targetPos: &Coord3D) -> Option<usize> {
        let mut closest: Option<(usize, Real)> = None;
        for (i, it) in self.m_garrisonPointData.iter().enumerate() {
            let distSq = (*targetPos - self.m_garrisonPoint[conditionIndex][i]).lengthSqr();
            if it.object.is_none() && closest.is_none_or(|(_, best)| distSq < best) {
                closest = Some((i, distSq))
            }
        }
        closest.map(|(i, _)| i)
    }
    /// Place the object at the "best" garrison point position so it's on the same "side" of the structure that its target is
    fn putObjectAtBestGarrisonPoint(w: &mut Now, this: Idx<GarrisonContain>, obj: Obj, target: Obj) {
        // if this object is already at a garrison point do nothing
        if w[this].getObjectGarrisonPointIndex(obj).is_some() {
            return;
        }
        let targetPos = *w[target].getPosition();
        let conditionIndex = Self::findConditionIndex(w, this);
        let Some(index) = w[this].findClosestFreeGarrisonPointIndex(conditionIndex, &targetPos) else { return };
        let (targetID, placeFrame) = (w.getID(target), w.getFrame());
        let garrison = &mut w[this];
        garrison.m_garrisonPointData[index] = GarrisonPointData { object: Some(obj), targetID, placeFrame, ..Default::default() };
        garrison.m_garrisonPointsInUse += 1;
        let pos = garrison.m_garrisonPoint[conditionIndex][index];
        setPosition(&mut w.be(obj), &pos)
    }
    /// Remove the object from the garrison point position and replace at the center of the building
    fn removeObjectFromGarrisonPoint(w: &mut Now, this: Idx<GarrisonContain>, obj: Obj) {
        // it is not an error, if a search was ordered, we may very well not find the object at a garrison point and therefore can't remove it
        let Some(index) = w[this].getObjectGarrisonPointIndex(obj) else { return };
        let garrison = &mut w[this];
        garrison.m_garrisonPointData[index] = GarrisonPointData::default();
        garrison.m_garrisonPointsInUse -= 1;
        // set the position of the object to back to the center of the garrisoned building
        if let Some(me) = w.owner::<_, Object>(this) {
            let pos = *w[me].getPosition();
            setPosition(&mut w.be(obj), &pos)
        }
    }
    /// Any objects that are sitting at the garrison points which no longer have targets need to be moved to the center of the building and taken off the garrison point
    fn removeInvalidObjectsFromGarrisonPoints(w: &mut Now, this: Idx<GarrisonContain>) {
        for i in 0..MAX_GARRISON_POINTS {
            if w[this].m_garrisonPointsInUse == 0 {
                return; // my, that was easy
            }
            if let Some(obj) = w[this].m_garrisonPointData[i].object
                && !w[obj].testStatus(ObjectStatusTypes::OBJECT_STATUS_IS_ATTACKING)
            {
                Self::removeObjectFromGarrisonPoint(w, this, obj)
            }
        }
    }
    /// The AI is entering the aim state and would like to move the unit to the best position, perform a range check, and if it succeeds, leave him there -- otherwise, remove him immediately.
    fn attemptBestFirePointPosition(w: &mut Now, this: Idx<GarrisonContain>, source: Obj, victim: Obj) {
        // If this object is already at a garrison point, remove him.
        Self::removeObjectFromGarrisonPoint(w, this, source);
        Self::putObjectAtBestGarrisonPoint(w, this, source, victim)
        // Whether he reaches his victim from there, he asks in his next step: who does not goes back when he no longer attacks.
    }

    // ---- in and out

    fn onContaining(w: &mut Now, this: Idx<GarrisonContain>, obj: Obj) {
        // extend base class
        OpenContain::onContaining(w, this.up(), obj);
        let Some(structure) = w.owner::<_, Object>(this) else { return };
        // objects inside a building are held
        w[obj].m_disabledMask.set(DisabledType::DISABLED_HELD, true);
        // the building can now attack, since it has soldiers inside of it
        w[structure].setStatus(ObjectStatusTypes::OBJECT_STATUS_CAN_ATTACK, true);
        // give the object a garrisoned version of its weapon
        w[obj].m_weaponBonusCondition |= GARRISONED;
        // put the object in the center of the building
        if ContainModuleInterface::isEnclosingContainerFor(w, this.up(), obj) {
            let pos = *w[structure].getPosition();
            setPosition(&mut w.be(obj), &pos)
        }
        // the team of the building is now the same as those that have garrisoned it, be sure to save our original team tho so that we can revert back to it when all the occupants are gone
        Self::recalcApparentControllingPlayer(w, this, structure)
    }
    fn onRemoving(w: &mut Now, this: Idx<GarrisonContain>, obj: Obj) {
        // extend base class
        OpenContain::onRemoving(w, this.up(), obj);
        let Some(structure) = w.owner::<_, Object>(this) else { return };
        // first remove the object from any garrison fire point if it's at one
        Self::removeObjectFromGarrisonPoint(w, this, obj);
        // give the object back a regular weapon
        w[obj].m_weaponBonusCondition &= !GARRISONED;
        // object is no longer held inside a garrisoned building
        w[obj].m_disabledMask.set(DisabledType::DISABLED_HELD, false);

        // if we have nothing left inside of us then we also lose our transient attack ability
        if w[this].getContainCount() == 0 {
            w[structure].setStatus(ObjectStatusTypes::OBJECT_STATUS_CAN_ATTACK, false);
            w[this].m_hideGarrisonedStateFromNonallies = false
        } else if w[this].m_stealthUnitsContained != w[this].getContainCount() {
            w[this].m_hideGarrisonedStateFromNonallies = false
        }
        // disable occlusion while the unit walks out of the building
        w[obj].m_safeOcclusionFrame = w.getFrame() + Object::getTemplate(w, obj).m_occlusionDelay;
        Self::recalcApparentControllingPlayer(w, this, structure)
    }
    /// Whose house it is follows from who is inside.
    fn recalcApparentControllingPlayer(w: &mut Now, this: Idx<GarrisonContain>, structure: Obj) {
        // Record original team first time through.
        if w[this].m_originalTeam.is_none() {
            w[this].m_originalTeam = w[structure].m_team
        }
        // Check to see if we have any units contained in our object
        match w[this].m_containList.first().copied() {
            Some(rider) => {
                // Check to see if all the contained units are stealthy.  Need to set this flag before the capture, since the Radar refresh in setTeam will want to use it to decide our color.
                let detected = w[rider].testStatus(ObjectStatusTypes::OBJECT_STATUS_DETECTED);
                w[this].m_hideGarrisonedStateFromNonallies = !detected && w[this].m_stealthUnitsContained == w[this].getContainCount();
                w[structure].m_team = w[rider].m_team
            }
            // Nothing in object, so set team to original team.
            None => {
                w[structure].m_team = w[this].m_originalTeam.take();
                w[this].m_hideGarrisonedStateFromNonallies = false
            }
        }
    }
}
