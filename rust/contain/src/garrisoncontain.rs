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
//!
//! Open: the barrel that looks out of a window, and its flash, are the picture's. Nobody draws them yet.

use crate::opencontain::{of, order, owner};
use crate::*;
use ai::*;
use bitflags::ModelConditionFlags;
use enums::*;
use fields::fields;
use math::basetype::{Coord2D, Coord3D, RTS};
use math::matrix3d::Matrix3D;
use math::trig::{Cos, Sin};
use math::vector3::Vector3;
use object::*;
use weapons::*;
use xfer::{Saved, Xfer};

use ContainModuleInterface as Contain;

pub const MAX_GARRISON_POINTS: usize = GarrisonContain_MAX_GARRISON_POINTS as usize;
pub const MAX_GARRISON_POINT_CONDITIONS: usize = 3;
const HUGE_FRAME_IN_FUTURE: i32 = LOGICFRAMES_PER_SECOND * 1000;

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
        /// The guns at its windows as they were shown last
        m_gunsShown: Vec<GunSeen>, state;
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

const GARRISON_POINTS: [(usize, &[ModelConditionFlagType], Option<ModelConditionFlagType>); MAX_GARRISON_POINT_CONDITIONS] = {
    use ModelConditionFlagType as M;
    const BROKEN: [M; 4] = [M::MODELCONDITION_REALLY_DAMAGED, M::MODELCONDITION_RUBBLE, M::MODELCONDITION_SPECIAL_DAMAGED, M::MODELCONDITION_DAMAGED];
    [
        (GarrisonContain_GARRISON_POINT_PRISTINE as usize, &BROKEN, None),
        (GarrisonContain_GARRISON_POINT_DAMAGED as usize, &BROKEN, Some(M::MODELCONDITION_DAMAGED)),
        (GarrisonContain_GARRISON_POINT_REALLY_DAMAGED as usize, &BROKEN, Some(M::MODELCONDITION_REALLY_DAMAGED)),
    ]
};

impl GarrisonContain {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|w, this| Self::update(w, this.cast())),
        onBodyDamageStateChange: Some(|w, this, _, _, newState| Self::onBodyDamageStateChange(w, own(this), newState)),
        onObjectCreated: Some(|w, this| Self::onObjectCreated(w, own(this))),
        onCapture: Some(|w, this, oldOwner, newOwner| Self::onCapture(w, own(this), oldOwner, newOwner)),
        contain: Some(&Self::CONTAIN),
        exit: Some(&Self::EXIT),
        ..ModuleClass::of::<Self>()
    };
    const CONTAIN: Contain = Contain {
        isGarrisonable: |_, _| true,
        isBustable: |_, _| true,
        isImmuneToClearBuildingAttacks: |w, this| data::<GarrisonContainModuleData>(w, this).m_immuneToClearBuildingAttacks,
        isEnclosingContainerFor: |w, this, _| data::<GarrisonContainModuleData>(w, this).m_isEnclosingContainer,
        isValidContainerFor: Self::isValidContainerFor,
        // A GarrisonContain always lets people shoot out
        isPassengerAllowedToFire: |w, this, _| !w[owner(w, this)].isDisabledByType(DisabledType::DISABLED_SUBDUED),
        getApparentControllingPlayer: |w, this, observingPlayer| {
            let mine = Object::getPlayerIndex(w, owner(w, this))?;
            let garrison = &w[of::<Self>(this)];
            match garrison.m_originalTeam {
                Some(team) if garrison.m_hideGarrisonedStateFromNonallies && !isAlly(w, mine, observingPlayer) => Some(w[team].m_player),
                _ => Some(mine),
            }
        },
        calcBestGarrisonPosition: |w, this, targetPos| {
            let this = of::<Self>(this);
            let conditionIndex = Self::findConditionIndex(w, this);
            w[this].findClosestFreeGarrisonPointIndex(conditionIndex, targetPos).map(|index| w[this].m_garrisonPoint[conditionIndex][index])
        },
        removeAllContained: |w, this, exposeStealthUnits| {
            // only even bother doing this if we have contents inside us just cause it's a waste
            if Contain::getContainCount(w, this) > 0 {
                // validate the current rally point is still a good one, or pick a new one
                Self::validateRallyPoint(w, of(this))
            }
            OpenContain::removeAllContained(w, this, exposeStealthUnits);
            Self::recalcApparentControllingPlayer(w, of(this))
        },
        onSelling: |w, this| {
            if !RTS::GENERALS() {
                Contain::removeAllContained(w, this, false)
            }
            (OpenContain::CONTAIN.onSelling)(w, this)
        },
        setEvacDisposition: |w, this, disp| w[of::<Self>(this)].m_evacDisposition = disp,
        onContaining: |w, this, rider| Self::onContaining(w, of(this), rider),
        onRemoving: |w, this, rider| Self::onRemoving(w, of(this), rider),
        redeployOccupants: |w, this| Self::redeployOccupants(w, of(this)),
        attemptBestFirePointPosition: |w, this, source, target| Self::attemptBestFirePointPosition(w, of(this), source, target),
        ..OpenContain::CONTAIN
    };
    const EXIT: ExitInterface = ExitInterface { exitObjectViaDoor: |w, this, rider, _| Self::exitObjectViaDoor(w, own(this), rider), ..OpenContain::EXIT };

    fn isValidContainerFor(w: &W, this: Idx<OpenContain>, rider: Obj, checkCapacity: bool) -> bool {
        // extend functionality: this just tests kindof masks
        if !OpenContain::isValidContainerFor(w, this, rider) {
            return false;
        }
        // zero-health buildings are not garrisonable. ReallyDamaged buildings are not garrisonable as well.
        let me = owner(w, this);
        let Some(body) = Object::getActiveBody(w, me) else { return false };
        let isBroken =
            w[body].m_curDamageState == BodyDamageType::BODY_REALLYDAMAGED && !Object::isKindOf(w, me, KindOfType::KINDOF_GARRISONABLE_UNTIL_DESTROYED);
        w[body].m_currentHealth > 0.0
            && !isBroken
            && !Object::isKindOf(w, rider, KindOfType::KINDOF_NO_GARRISON)
            && (!checkCapacity || (Contain::getContainCount(w, this) as i32) < Contain::getContainMax(w, this))
    }

    // ---- its turn

    /// Whoever is inside is moved about by the house: one deed. An empty one has nothing to do.
    pub fn update(w: &mut W, this: Mine<GarrisonContain>) -> SleepTime {
        let sleep = OpenContain::update(w, this.up());
        if w[this].getContainCount() > 0 || w[this].m_garrisonPointsInUse > 0 || !w[this].m_gunsShown.is_empty() {
            let me = w.me().idx();
            w.then(rank::CONTAIN, me, move |w| Self::updateThoseInside(w, this.idx()));
            return UPDATE_SLEEP_NONE;
        }
        sleep
    }
    fn updateThoseInside(w: &mut Now, this: Idx<GarrisonContain>) {
        // remove effectively dead objects from this garrison container
        for contained in w[this].m_containList.clone() {
            if w[contained].isEffectivelyDead() {
                // remove from container
                Contain::removeFromContain(w, this.up(), contained, false);
                // set the safe occlusion frame to way way way in the future so we never see it during death
                w[contained].m_safeOcclusionFrame = w.getFrame() + frames(w, HUGE_FRAME_IN_FUTURE)
            }
        }
        Self::matchObjectsToGarrisonPoints(w, this);
        let (d, me) = (data::<GarrisonContainModuleData>(w, this), owner(w, this.up()));
        if d.m_doIHealObjects {
            healInside(w, w[this].m_containList.clone(), d.m_framesForFullHeal)
        }
        // A Mobile garrison keeps its occupants with it when it moves
        if d.m_mobileGarrison && Object::isMobile(w, me) {
            let pos = *w[me].getPosition();
            w[this].m_containList.clone().into_iter().for_each(|rider| setPosition(&mut w.be(rider), &pos))
        }
    }
    /// Every frame, and whenever anyone enters or leaves
    fn matchObjectsToGarrisonPoints(w: &mut Now, this: Idx<GarrisonContain>) {
        if !data::<GarrisonContainModuleData>(w, this).m_isEnclosingContainer {
            // enforce that everybody stays at their pre-assigned space
            return Self::positionObjectsAtStationGarrisonPoints(w, this);
        }
        // are there any objects at the garrison points who now need to go back to the center of the structure
        Self::removeInvalidObjectsFromGarrisonPoints(w, this);
        // are there any objects in the center that have now obtained targets and need to move to a garrison point
        for obj in w[this].m_containList.clone() {
            if let Some(target) = Self::victimOf(w, obj) {
                Self::putObjectAtBestGarrisonPoint(w, this, obj, target)
            }
        }
        // any units that have just fired need to have a muzzle flash display out of the fire point
        Self::updateEffects(w, this);
        // given all the objects that are at the garrison points shooting at something, if their target moves around the structure and closer to another open garrison point we want to shuffle our object to the new closest garrison point.
        Self::trackTargets(w, this);
        Self::showGuns(w, this)
    }
    /// A gun barrel shows that there is somebody ready to shoot. It is told as often as it is seen to change.
    fn showGuns(w: &mut Now, this: Idx<GarrisonContain>) {
        const TURNS: Real = 0.05;
        let old = &w[this].m_gunsShown;
        let gun = |place: usize| {
            let it = &w[this].m_garrisonPointData[place];
            let (obj, before) = (it.object?, old.iter().find(|gun| gun.place as usize == place).map_or(0.0, |gun| gun.angle));
            let pos = *w[obj].getPosition();
            let to = Self::victimOf(w, obj).map(|victim| victim.pos(w) - pos);
            let angle = to.map_or(before, |to| Coord2D { x: to.x, y: to.y }.toAngle());
            Some(GunSeen { place: place as u8, pos, angle, isFiring: it.lastEffectFrame != 0 })
        };
        let guns: Vec<GunSeen> = (0..MAX_GARRISON_POINTS).filter_map(gun).collect();
        let isSame = |(new, old): (&GunSeen, &GunSeen)| {
            (new.place, new.isFiring, new.pos) == (old.place, old.isFiring, old.pos) && (new.angle - old.angle).abs() < TURNS
        };
        if guns.len() != old.len() || !guns.iter().zip(old).all(isSame) {
            w[this].m_gunsShown = guns.clone();
            let me = owner(w, this.up());
            let who = w.getID(me);
            show(&mut w.be(me), Audience::Thing, Seen::Guns { who, guns })
        }
    }
    pub fn showAllAgain(w: &mut world::World) {
        sayAgain(
            w,
            |it: &Self| !it.m_gunsShown.is_empty(),
            |w, this| {
                let (who, guns) = (w.getID(w.me().idx()), w[this].m_gunsShown.clone());
                show(w, Audience::Thing, Seen::Guns { who, guns })
            },
        )
    }
    /// When somebody has shot last from his window, for as long as the flash is to be seen there.
    fn updateEffects(w: &mut Now, this: Idx<GarrisonContain>) {
        const MUZZLE_FLASH_LIFETIME: i32 = LOGICFRAMES_PER_SECOND / 7;
        let (now, lifetime) = (w.getFrame(), frames(w, MUZZLE_FLASH_LIFETIME));
        for obj in w[this].m_containList.clone() {
            // did the object fire last frame, if so make a muzzle flash if needed at the garrison point
            if Object::getLastShotFiredFrame(w, obj) != now.wrapping_sub(1) {
                continue;
            }
            let Some(index) = w[this].getObjectGarrisonPointIndex(obj) else { continue };
            // No muzzle flash with poison weapon
            if w[obj].getCurrentWeapon().is_some_and(|weapon| Weapon::template(w, weapon).m_damageType != DamageType::DAMAGE_POISON) {
                w[this].m_garrisonPointData[index].lastEffectFrame = now
            }
        }
        for data in &mut w[this].m_garrisonPointData {
            if data.object.is_some() && data.lastEffectFrame != 0 && now.wrapping_sub(data.lastEffectFrame) > lifetime {
                data.lastEffectFrame = 0
            }
        }
    }
    /// getCurrentVictim, or getCurrentVictimPos
    fn victimOf(w: &Now, obj: Obj) -> Option<Target> {
        let ai = w[obj].m_ai?;
        let victim = w.findObjectByID(w[ai].m_currentVictimID);
        let isAtPlace = w[obj].testStatus(ObjectStatusTypes::OBJECT_STATUS_IS_ATTACKING) && w[ai].m_currentVictimID == ObjectID::INVALID_ID;
        victim.map(Target::Object).or(isAtPlace.then(|| Target::Pos(w[ai].m_stateMachine.m_goalPosition)))
    }

    // ---- places at the windows

    /// Given the object, return the garrison point index the object is placed at ... if any
    pub fn getObjectGarrisonPointIndex(&self, obj: Obj) -> Option<usize> {
        self.m_garrisonPointData.iter().position(|it| it.object == Some(obj))
    }
    /// Based on the damage state, the index that we should use for the garrison points
    fn findConditionIndex(w: &W, this: Idx<GarrisonContain>) -> usize {
        let body = Object::getActiveBody(w, owner(w, this.up()));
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
    fn putObjectAtBestGarrisonPoint(w: &mut Now, this: Idx<GarrisonContain>, obj: Obj, target: Target) {
        // if this object is already at a garrison point do nothing
        if w[this].getObjectGarrisonPointIndex(obj).is_some() {
            return;
        }
        let conditionIndex = Self::findConditionIndex(w, this);
        if let Some(index) = w[this].findClosestFreeGarrisonPointIndex(conditionIndex, &target.pos(w)) {
            Self::putObjectAtGarrisonPoint(w, this, obj, target, conditionIndex, index)
        }
    }
    fn putObjectAtGarrisonPoint(w: &mut Now, this: Idx<GarrisonContain>, obj: Obj, target: Target, conditionIndex: usize, pointIndex: usize) {
        let pos = w[this].m_garrisonPoint[conditionIndex][pointIndex];
        setPosition(&mut w.be(obj), &pos);
        let (targetID, placeFrame) = (target.object().map_or(ObjectID::INVALID_ID, |it| w.getID(it)), w.getFrame());
        let garrison = &mut w[this];
        garrison.m_garrisonPointData[pointIndex] = GarrisonPointData { object: Some(obj), targetID, placeFrame, ..Default::default() };
        garrison.m_garrisonPointsInUse += 1
    }
    /// Remove the object from the garrison point position and replace at the center of the building
    fn removeObjectFromGarrisonPoint(w: &mut Now, this: Idx<GarrisonContain>, obj: Obj) {
        // it is not an error, if a search was ordered, we may very well not find the object at a garrison point and therefore can't remove it
        let Some(index) = w[this].getObjectGarrisonPointIndex(obj) else { return };
        let garrison = &mut w[this];
        garrison.m_garrisonPointData[index] = GarrisonPointData::default();
        garrison.m_garrisonPointsInUse -= 1;
        // set the position of the object to back to the center of the garrisoned building
        let pos = *w[owner(w, this.up())].getPosition();
        setPosition(&mut w.be(obj), &pos)
    }
    /// Any objects that are sitting at the garrison points which no longer have targets need to be moved to the center of the building and taken off the garrison point
    fn removeInvalidObjectsFromGarrisonPoints(w: &mut Now, this: Idx<GarrisonContain>) {
        if w[this].m_garrisonPointsInUse == 0 {
            return; // my, that was easy
        }
        for i in 0..MAX_GARRISON_POINTS {
            let Some(obj) = w[this].m_garrisonPointData[i].object else { continue };
            // As a garrisoned member, if our target is out of range, then get out of the space, because someone else might be able to shoot it.
            let goalObject = w[obj].m_ai.and_then(|ai| AIStateMachine::getGoalObject(w, ai));
            let inRange = |goal: Obj| w[obj].getCurrentWeapon().is_some_and(|weapon| Weapon::isWithinAttackRange(w, weapon, obj, goal));
            let targetIsValid = goalObject.is_none_or(inRange);
            // note that we can be attacking a position, rather than an object...
            if !w[obj].testStatus(ObjectStatusTypes::OBJECT_STATUS_IS_ATTACKING) || !targetIsValid {
                Self::removeObjectFromGarrisonPoint(w, this, obj)
            }
        }
    }
    /// It keeps any of the attacking units at any of the fire points closest to their active target and shuffles them around to any open garrison points that are available if they are closer.
    fn trackTargets(w: &mut Now, this: Idx<GarrisonContain>) {
        let conditionIndex = Self::findConditionIndex(w, this);
        for obj in w[this].m_containList.clone() {
            // only consider objects that are actually at garrison points for re-shuffling
            if w[this].getObjectGarrisonPointIndex(obj).is_none() {
                continue;
            }
            // does this object have a target?
            let Some(target) = Self::victimOf(w, obj) else { continue };
            // find the closest free (of all remaining) garrison points to our target
            let victimPos = target.pos(w);
            let Some(newIndex) = w[this].findClosestFreeGarrisonPointIndex(conditionIndex, &victimPos) else { continue };
            // if the newly chosen index is closer than our current index, switch
            let currentDistSq = (victimPos - *w[obj].getPosition()).lengthSqr();
            let newDistSq = (victimPos - w[this].m_garrisonPoint[conditionIndex][newIndex]).lengthSqr();
            if newDistSq < currentDistSq {
                Self::removeObjectFromGarrisonPoint(w, this, obj);
                Self::putObjectAtGarrisonPoint(w, this, obj, target, conditionIndex, newIndex)
            }
        }
    }
    /// The AI is entering the aim state and would like to move the unit to the best position, perform a range check, and if it succeeds, leave him there -- otherwise, remove him immediately.
    fn attemptBestFirePointPosition(w: &mut Now, this: Idx<GarrisonContain>, source: Obj, target: Target) {
        // His turn has left this, and since then he may have been killed or let out.
        if w[source].m_containedBy != Some(owner(w, this.up())) {
            return;
        }
        let Some(weapon) = w[source].getCurrentWeapon() else { return };
        // If this object is already at a garrison point, remove him.
        Self::removeObjectFromGarrisonPoint(w, this, source);
        Self::putObjectAtBestGarrisonPoint(w, this, source, target);
        // Okay, now we have positioned the object in the best position for the victim. Now check if we are able to fire on our victim.
        if !Weapon::isTargetWithinAttackRange(w, weapon, source, target) {
            // Crap, we failed... so remove the object from the garrison point.
            Self::removeObjectFromGarrisonPoint(w, this, source)
        }
    }
    /// Remove all the objects at garrison points back to the center and redeploy them among the garrison points. NOTE that we are preserving the frame in which the object was put at the garrison point originally as this method is
    /// used when the model condition changes which could shuffle the garrison point positions but that shouldn't logically change when an object was placed at the point
    fn redeployOccupants(w: &mut Now, this: Idx<GarrisonContain>) {
        let before = w[this].m_garrisonPointData.clone();
        // ATTENTION... setting this false allows each redeployOccupants() call to create fresh station points, based on the new transform
        w[this].m_stationGarrisonPointsInitialized = false;
        Self::matchObjectsToGarrisonPoints(w, this);
        // restore the frame markers that things were recorded as entering their point
        for it in before {
            if let Some(index) = it.object.and_then(|obj| w[this].getObjectGarrisonPointIndex(obj)) {
                w[this].m_garrisonPointData[index].placeFrame = it.placeFrame
            }
        }
    }
    /// The places of this name in the world, as the house looks with somebody in it, however broken it is now
    fn placesOf(
        w: &W,
        this: Idx<GarrisonContain>,
        clear: &[ModelConditionFlagType],
        set: Option<ModelConditionFlagType>,
        bone: &[u8],
        most: usize,
    ) -> Vec<Coord3D> {
        let structure = owner(w, this.up());
        let mut condition: ModelConditionFlags = w[structure].m_modelCondition;
        clear.iter().for_each(|flag| condition.set(*flag, false));
        condition.set(ModelConditionFlagType::MODELCONDITION_GARRISONED, true);
        if let Some(flag) = set {
            condition.set(flag, true)
        }
        let bones = rules(w).getPristineBonePositions(Object::getTemplate(w, structure), &condition, bone, 1, most);
        let place = |bone: &Matrix3D| {
            let at = Matrix3D::Transform_Vector(w[structure].getTransformMatrix(), &bone.Get_Translation());
            Coord3D { x: at.X, y: at.Y, z: at.Z }
        };
        bones.iter().map(place).collect()
    }
    /// Load the garrison point position data and save for use later. By caching all the bone positions once we will have access to any of the points for any condition state at any time
    fn loadGarrisonPoints(w: &mut Now, this: Idx<GarrisonContain>) {
        // initialize all the garrison points to the center of the object, this assumes that we will never move (these points are cached)
        let center = *w[owner(w, this.up())].getPosition();
        for (index, clear, set) in GARRISON_POINTS {
            let places = Self::placesOf(w, this, clear, set, b"FIREPOINT", MAX_GARRISON_POINTS);
            let points = &mut w[this].m_garrisonPoint[index];
            points.fill(center);
            points[..places.len()].copy_from_slice(&places)
        }
        w[this].m_garrisonPointsInitialized = true
    }

    // ---- places on top of it, for a house that does not enclose

    fn loadStationGarrisonPoints(w: &mut Now, this: Idx<GarrisonContain>) {
        let most = data::<GarrisonContainModuleData>(w, this).m_containMax.max(0) as usize;
        let places = Self::placesOf(w, this, GARRISON_POINTS[0].1, None, b"STATION", most);
        let free = |position| GarrisonContain_StationPointData { occupantID: ObjectID::INVALID_ID, position };
        w[this].m_stationPointList = places.into_iter().map(free).collect(); // we are starting over... forget everything
        w[this].m_stationGarrisonPointsInitialized = true
    }
    /// enforce that everybody stays at their pre-assigned space
    fn positionObjectsAtStationGarrisonPoints(w: &mut Now, this: Idx<GarrisonContain>) {
        if !w[this].m_stationGarrisonPointsInitialized {
            Self::loadStationGarrisonPoints(w, this)
        }
        for contained in w[this].m_containList.clone() {
            let id = w.getID(contained);
            // now lets find him in our station point list, and make sure he stays put there.
            if let Some(at) = w[this].m_stationPointList.iter().position(|it| it.occupantID == id) {
                let pos = w[this].m_stationPointList[at].position;
                setPosition(&mut w.be(contained), &pos)
            } else if let Some(free) = w[this].m_stationPointList.iter_mut().find(|it| it.occupantID == ObjectID::INVALID_ID) {
                // When a new guy enters a non-enclosing garrison container: found a vacancy
                free.occupantID = id
            }
        }
    }

    // ---- in and out

    /// Validate any exit rally point that has been chosen (if any).  If it's not valid, try to find a new one
    fn validateRallyPoint(w: &mut Now, this: Idx<GarrisonContain>) {
        let me = owner(w, this.up());
        let mut options = FindPositionOptions {
            flags: FindPositionFlags::FPF_IGNORE_ALLY_OR_NEUTRAL_UNITS.0 as u32,
            ignoreObject: Some(me),
            relationshipObject: Some(me),
            ..Default::default()
        };
        // if we have a rally point already picked, make sure it's valid
        if w[this].m_rallyValid {
            // ask for a valid position exactly at the rally point
            (options.minRadius, options.maxRadius) = (0.0, 0.0);
            let at = w[this].m_exitRallyPoint;
            w[this].m_rallyValid = PartitionManager_findPositionAround(&mut w.be(me), &at, &options).is_some()
        }
        // if no rally point is present, try to find one
        if !w[this].m_rallyValid {
            // pick a location for everybody to rally at. arbitrary max distance away, change as needed
            options.minRadius = w[me].m_geometryInfo.m_boundingCircleRadius;
            options.maxRadius = options.minRadius * 1.8;
            let at = *w[me].getPosition();
            let found = PartitionManager_findPositionAround(&mut w.be(me), &at, &options);
            w[this].m_rallyValid = found.is_some();
            if let Some(found) = found {
                w[this].m_exitRallyPoint = found
            }
        }
    }
    /// 'exitObj' is one of the things we contain, it needs to 'exit' us. We don't use the ExitPath system of the general OpenContain, we just send people out.
    fn exitObjectViaDoor(w: &mut Now, this: Idx<GarrisonContain>, exitObj: Obj) {
        let me = owner(w, this.up());
        deed!(w, GarrisonContain.exitObjectViaDoor, me, exitObj);
        Contain::removeFromContain(w, this.up(), exitObj, false);

        let exitAngle = w[me].getOrientation();
        let center = *w[me].getPosition();
        let mut startPosition = center;
        // In the case of cliff bunkers, the units start in a cliff.  So we want to adjust.
        {
            let him = w.be(exitObj);
            let loco = him[exitObj].m_ai.and_then(|ai| AIUpdateInterface::getCurLocomotor(&him, him.mine(ai)).cloned());
            if let Some(loco) = loco {
                let isGood = |pos: &Coord3D| Pathfinder_validMovementTerrain(&him, PathfindLayerEnum::LAYER_GROUND, &loco, pos);
                if !isGood(&startPosition) {
                    // try front & back.
                    let offset = him[me].m_geometryInfo.m_majorRadius;
                    startPosition.x -= offset * Cos(exitAngle);
                    startPosition.y -= offset * Sin(exitAngle);
                    if !isGood(&startPosition) {
                        startPosition.x += 2.0 * offset * Cos(exitAngle);
                        startPosition.y += 2.0 * offset * Sin(exitAngle);
                        if !isGood(&startPosition) {
                            startPosition = center
                        }
                    }
                }
            }
        }

        let disposition = w[this].m_evacDisposition;
        let mut endPosition;
        if matches!(disposition, EvacDisposition::EVAC_TO_LEFT | EvacDisposition::EVAC_TO_RIGHT) {
            let side = if disposition == EvacDisposition::EVAC_TO_LEFT { 1.0 } else { -1.0 };
            let (halfLength, halfWidth) = (w[me].m_geometryInfo.m_majorRadius, w[me].m_geometryInfo.m_minorRadius);
            // a rectangular pocket to act as the "doorway"
            let doorPosition = Vector3 { X: w.real(-halfLength / 4.0, halfLength / 4.0), Y: w.real(halfWidth / 2.0, halfWidth * 2.0) * side, Z: 0.0 };
            // spread-out!
            let walkToPosition = Vector3 { X: w.real(-halfLength, halfLength), Y: halfWidth * 10.0 * side, Z: 0.0 };
            let mtx = *w[me].getTransformMatrix();
            let place = |at: &Vector3| {
                let at = Matrix3D::Transform_Vector(&mtx, at);
                Coord3D { x: at.X, y: at.Y, z: at.Z }
            };
            (startPosition, endPosition) = (place(&doorPosition), place(&walkToPosition));
            setPosition(&mut w.be(exitObj), &startPosition)
        } else {
            // must be EVAC_BURST_FROM_CENTER. then! if we are not enclosed, then just walk away from where we "are."
            endPosition = startPosition;
            if Contain::isEnclosingContainerFor(w, this.up(), exitObj) {
                // correct for non-ground-level station points
                let mut at = startPosition;
                if !RTS::GENERALS() {
                    at.z = TerrainLogic_getLayerHeight(w, at.x, at.y, PathfindLayerEnum::LAYER_GROUND)
                }
                let mut him = w.be(exitObj);
                setPosition(&mut him, &startPosition);
                setPosition(&mut him, &at)
            }
        }
        setOrientation(&mut w.be(exitObj), exitAngle);
        // tell the AI about it
        Pathfinder_addObjectToPathfindMap(w, exitObj);
        order(w, exitObj, |w, ai| {
            let set = AIUpdateInterface::getLocomotorSet(w, ai);
            Pathfinder_adjustToPossibleDestination(w, set, &mut endPosition);
            AIUpdateInterface::aiFollowPath(w, ai, vec![endPosition], Some(me), CommandSourceType::CMD_FROM_AI);
            let layer = TerrainLogic_getLayerForDestination(w, &endPosition);
            Pathfinder_updateGoal(w, &endPosition, layer)
        });
        Self::recalcApparentControllingPlayer(w, this)
    }

    fn onContaining(w: &mut Now, this: Idx<GarrisonContain>, obj: Obj) {
        // extend base class
        OpenContain::onContaining(w, this.up(), obj);
        let structure = owner(w, this.up());
        // objects inside a building are held
        hold(w, obj);
        // the building can now attack, since it has soldiers inside of it
        w[structure].setStatus(ObjectStatusTypes::OBJECT_STATUS_CAN_ATTACK, true);
        // give the object a garrisoned version of its weapon
        Object_setWeaponBonusCondition(w, obj, WeaponBonusConditionType::WEAPONBONUSCONDITION_GARRISONED, true);
        // put the object in the center of the building
        if Contain::isEnclosingContainerFor(w, this.up(), obj) {
            let pos = *w[structure].getPosition();
            setPosition(&mut w.be(obj), &pos)
        }
        academyOf(w, obj, |it| it.m_structuresGarrisoned += 1);
        // the team of the building is now the same as those that have garrisoned it, be sure to save our original team tho so that we can revert back to it when all the occupants are gone
        Self::recalcApparentControllingPlayer(w, this)
    }
    fn onRemoving(w: &mut Now, this: Idx<GarrisonContain>, obj: Obj) {
        // extend base class
        OpenContain::onRemoving(w, this.up(), obj);
        let structure = owner(w, this.up());
        if w[this].m_originalTeam.is_some_and(|team| !w[Team::getControllingPlayer(w, team)].m_isPlayableSide) {
            Stories::mark(w, obj, told::HOUSED)
        }
        if Contain::isEnclosingContainerFor(w, this.up(), obj) {
            // first remove the object from any garrison fire point if it's at one
            Self::removeObjectFromGarrisonPoint(w, this, obj)
        } else {
            let id = w.getID(obj);
            if let Some(his) = w[this].m_stationPointList.iter_mut().find(|it| it.occupantID == id) {
                his.occupantID = ObjectID::INVALID_ID // give up your space
            }
            let mut pos = *w[obj].getPosition();
            pos.z = TerrainLogic_getLayerHeight(w, pos.x, pos.y, PathfindLayerEnum::LAYER_GROUND);
            setPosition(&mut w.be(obj), &pos)
        }
        // give the object back a regular weapon
        Object_setWeaponBonusCondition(w, obj, WeaponBonusConditionType::WEAPONBONUSCONDITION_GARRISONED, false);
        // object is no longer held inside a garrisoned building
        Object_clearDisabled(w, obj, DisabledType::DISABLED_HELD);

        let count = Contain::getContainCount(w, this.up());
        // if we have nothing left inside of us then we are once again back to our original team
        if count == 0 {
            // (hokey exception: if our team is null, don't bother -- this usually means we are being called during game-teardown and the teams are no longer valid...)
            if w[structure].m_team.is_some() {
                let team = w[this].m_originalTeam.take();
                Object_setTeam(w, structure, team)
            }
            // we also lose our transient attack ability
            w[structure].setStatus(ObjectStatusTypes::OBJECT_STATUS_CAN_ATTACK, false);
            w[this].m_hideGarrisonedStateFromNonallies = false;
            // change the state back from garrisoned
            w[structure].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_GARRISONED, false)
        } else if w[this].m_stealthUnitsContained != count {
            w[this].m_hideGarrisonedStateFromNonallies = false
        }
        // disable occlusion while the unit walks out of the building
        w[obj].m_safeOcclusionFrame = w.getFrame() + Object::getTemplate(w, obj).m_occlusionDelay;
        Self::recalcApparentControllingPlayer(w, this)
    }
    /// Whose house it is follows from who is inside.
    pub fn recalcApparentControllingPlayer(w: &mut Now, this: Idx<GarrisonContain>) {
        let structure = owner(w, this.up());
        // Record original team first time through. (hokey trick: if our team is null, nuke originalTeam)
        if w[this].m_originalTeam.is_none() || w[structure].m_team.is_none() {
            w[this].m_originalTeam = w[structure].m_team
        }
        // Check to see if we have any units contained in our object
        match w[this].m_containList.first().copied() {
            Some(rider) => {
                // Check to see if all the contained units are stealthy.  Need to set this flag before the capture, since the Radar refresh in setTeam will want to use it to decide our color.
                let detected = w[rider].testStatus(ObjectStatusTypes::OBJECT_STATUS_DETECTED);
                w[this].m_hideGarrisonedStateFromNonallies = !detected && w[this].m_stealthUnitsContained == w[this].getContainCount();
                // Who play a mission together sit in each other's palaces and bunkers, and what one of them has built stays his.
                let isFriends = |w: &W, team: Idx<Team>| {
                    let (his, riders) = (Some(w[team].m_player), Object::getPlayerIndex(w, rider));
                    his != riders && areTogether(w, his, riders)
                };
                let team = w[this].m_originalTeam.filter(|team| isFriends(w, *team)).or_else(|| defaultTeamOf(w, rider));
                if team.is_some() {
                    Object_setTeam(w, structure, team)
                }
            }
            // Nothing in object, so set team to original team.
            None => {
                let team = w[this].m_originalTeam;
                Object_setTeam(w, structure, team);
                w[this].m_hideGarrisonedStateFromNonallies = false
            }
        }
        Self::showApparentControllingPlayer(w, this)
    }
    /// One of those who play a mission together leaves it to another with whoever is in it: it is his also when they have come out.
    fn onCapture(w: &mut Now, this: Idx<GarrisonContain>, oldOwner: u8, newOwner: u8) {
        let [old, new] = [oldOwner, newOwner].map(|player| w[w.the::<PlayerList>().getNthPlayer(player)].m_defaultTeam);
        if oldOwner != newOwner && w[this].m_originalTeam.is_some() && w[this].m_originalTeam == old && areTogether(w, Some(oldOwner), Some(newOwner)) {
            w[this].m_originalTeam = new
        }
    }
    /// Whoever does not know that somebody hides in it sees an empty house. What a player knows says getApparentControllingPlayer: here it is what all see.
    fn showApparentControllingPlayer(w: &mut Now, this: Idx<GarrisonContain>) {
        let structure = owner(w, this.up());
        let isGarrisoned = w[this].getContainCount() > 0;
        let isSeen = isGarrisoned && !w[this].m_hideGarrisonedStateFromNonallies;
        w[structure].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_GARRISONED, isSeen);
        // now that we have an object inside us, we need to get all the garrison point positions if we don't already have them.
        if isGarrisoned {
            if data::<GarrisonContainModuleData>(w, this).m_isEnclosingContainer {
                if !w[this].m_garrisonPointsInitialized {
                    Self::loadGarrisonPoints(w, this)
                }
            } else if !w[this].m_stationGarrisonPointsInitialized {
                // must need station points instead
                Self::loadStationGarrisonPoints(w, this)
            }
        }
    }
    /// A Garrison Contain must eject all passengers when it crosses the ReallyDamaged threshold. This is an event triggered on edge, so we just need to look at the newState. And we don't need to check Rubble, since death exiting is
    /// already handled.
    fn onBodyDamageStateChange(w: &mut Now, this: Idx<GarrisonContain>, newState: BodyDamageType) {
        let me = owner(w, this.up());
        if newState == BodyDamageType::BODY_REALLYDAMAGED
            && !Object::isKindOf(w, me, KindOfType::KINDOF_GARRISONABLE_UNTIL_DESTROYED)
            && Contain::getContainCount(w, this.up()) > 0
        {
            Contain::orderAllPassengersToExit(w, this.up(), CommandSourceType::CMD_FROM_AI, false)
        }
    }
    /// A garrison that comes with an initial roster
    fn onObjectCreated(w: &mut Now, this: Idx<GarrisonContain>) {
        let roster = &data::<GarrisonContainModuleData>(w, this).m_initialRoster;
        load(w, this.up(), &roster.templateName, roster.count)
    }
}
