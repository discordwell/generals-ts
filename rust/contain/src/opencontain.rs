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

//! Translated to Rust and changed: OpenContain.cpp, the base class of all that holds others: who goes in and out, where those inside sit, and what comes over them when it dies. Whoever goes in or out changes two at once, the
//! container and himself: that is a deed, and reads like the original.
//!
//! What is called with `ContainModuleInterface::` asks the class that it really is, what is called with the name of a class is the function of that one.

use crate::isGoing;
use crate::others::*;
use ai::*;
use damage::isDieApplicable;
use enums::*;
use math::basetype::{Coord3D, PI, RTS};
use math::matrix3d::Matrix3D;
use math::trig::{Cos, Sin};
use members::members;
use object::*;

use ContainModuleInterface as Contain;

/// The module as a row of a class derived from OpenContain
pub(crate) fn of<T: world::Class + world::Is<BehaviorModule>>(this: Idx<OpenContain>) -> Idx<T> {
    own::<T>(this.up())
}
/// Whose module it is
pub(crate) fn owner(w: &W, this: Idx<OpenContain>) -> Obj {
    w.owner(this).unwrap_or_else(|| unreachable!("a container without an object"))
}
/// The container that the object has beside all its modules: `getObject()->getContain()`. It is this one, unless somebody has two.
fn main(w: &W, this: Idx<OpenContain>) -> Idx<OpenContain> {
    w[owner(w, this)].m_contain.unwrap_or(this)
}
/// An order for one of those inside, from a deed
pub(crate) fn order(w: &mut Now, whom: Obj, does: impl FnOnce(&mut Now, Ai)) {
    if let Some(ai) = w[whom].m_ai {
        let mut w = w.be(whom);
        let ai = w.mine(ai);
        does(&mut w, ai)
    }
}

#[members]
impl OpenContain {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let this = own::<OpenContain>(this);
            w[this].m_passengerAllowedToFire = data::<OpenContainModuleData>(w, this).m_passengersAllowedToFire
        }),
        loadPostProcess: Some(|w, this| OpenContain::loadPostProcess(w, own(this))),
        update: Some(|w, this| OpenContain::update(w, this.cast())),
        onDie: Some(|w, this, damageInfo| OpenContain::onDie(w, own(this), damageInfo)),
        onDelete: Some(|w, this| OpenContain::onDelete(w, own(this))),
        onCollide: Some(|w, this, other, _, _| OpenContain::onCollide(w, this.cast(), other)),
        contain: Some(&Self::CONTAIN),
        exit: Some(&Self::EXIT),
        ..ModuleClass::of::<OpenContain>()
    };
    pub const CONTAIN: Contain = Contain {
        isGarrisonable: |_, _| false,
        isBustable: |_, _| false,
        isHealContain: |_, _| false,
        isTunnelContain: |_, _| false,
        isRiderChangeContain: |_, _| false,
        isSpecialZeroSlotContainer: |_, _| false,
        isSpecialOverlordStyleContainer: |_, _| false,
        isImmuneToClearBuildingAttacks: |_, _| true,
        isKickOutOnCapture: |_, _| true, // By default, yes, all contain modules kick passengers out on capture
        isEnclosingContainerFor: |_, _, _| true,
        isValidContainerFor: |w, this, rider, _| OpenContain::isValidContainerFor(w, this, rider),
        isPassengerAllowedToFire: |w, this, _| OpenContain::isPassengerAllowedToFire(w, this),
        getApparentControllingPlayer: |_, _, _| None,
        calcBestGarrisonPosition: |_, _, _| None,
        getContainedItemsList: |w, this| w[this].m_containList.clone(),
        getContainCount: |w, this| w[this].getContainCount(),
        getContainMax: |w, this| data::<OpenContainModuleData>(w, this).m_containMax,
        getExtraSlotsInUse: |_, _| 0,
        friend_getRider: |_, _| None,
        addToContain: OpenContain::addToContain,
        addToContainList: OpenContain::addToContainList,
        removeFromContain: OpenContain::removeFromContain,
        removeAllContained: OpenContain::removeAllContained,
        killAllContained: OpenContain::killAllContained,
        harmAndForceExitAllContained: OpenContain::harmAndForceExitAllContained,
        processDamageToContained: OpenContain::processDamageToContained,
        isSpecificRiderFreeToExit: |_, _, _| true,
        killRidersWhoAreNotFreeToExit: |_, _| {},
        onContaining: OpenContain::onContaining,
        onRemoving: OpenContain::onRemoving,
        onObjectWantsToEnterOrExit: OpenContain::onObjectWantsToEnterOrExit,
        orderAllPassengersToExit: OpenContain::orderAllPassengersToExit,
        // An OpenContain tells everyone to leave.
        onSelling: |w, this| Contain::orderAllPassengersToExit(w, this, CommandSourceType::CMD_FROM_AI, false),
        setEvacDisposition: |_, _, _| {},
        containReactToTransformChange: OpenContain::containReactToTransformChange,
        redeployOccupants: OpenContain::redeployOccupants,
        attemptBestFirePointPosition: |_, _, _, _| {},
        setOverrideDestination: |_, _, _| {},
    };
    pub const EXIT: ExitInterface = ExitInterface {
        exitObjectViaDoor: |w, this, rider, _| OpenContain::exitObjectViaDoor(w, own(this), rider),
        exitObjectByBudding: |_, _, _, _| {},
        setRallyPoint: |w, this, pos| {
            let it = &mut w[own::<OpenContain>(this)];
            (it.m_rallyPoint, it.m_rallyPointExists) = (*pos, true)
        },
        getRallyPoint: |w, this| {
            let it = &w[own::<OpenContain>(this)];
            it.m_rallyPointExists.then_some(it.m_rallyPoint)
        },
        getNaturalRallyPoint: |w, this, _| Some(OpenContain::getNaturalRallyPoint(w, own(this))),
        ..ExitInterface::ALWAYS
    };

    // ---- questions

    /// Of those who carry somebody on their back: the first one
    pub(crate) fn getFirstContained(w: &W, this: Idx<OpenContain>) -> Option<Obj> {
        w[this].m_containList.first().copied()
    }
    pub(crate) fn isPassengerAllowedToFire(w: &W, this: Idx<OpenContain>) -> bool {
        // this flag is owned by opencontain, now, so that the upgrade can override the template data. If we are ourselves contained, our passengers need to check with them if they get past us
        let around = w[owner(w, this)].m_containedBy.and_then(|it| w[it].m_contain);
        w[this].m_passengerAllowedToFire && around.is_none_or(|it| Contain::isPassengerAllowedToFire(w, it, None))
    }
    /// default OpenContain has unlimited capacity...!
    pub fn isValidContainerFor(w: &W, this: Idx<OpenContain>, rider: Obj) -> bool {
        let (us, d) = (owner(w, this), data::<OpenContainModuleData>(w, this));
        // if we have any kind of masks set then we must make that check
        if !Object::isAnyKindOf(w, rider, d.m_allowInsideKindOf) || Object::isAnyKindOf(w, rider, d.m_forbidInsideKindOf) {
            return false;
        }
        if isTruce(w, rider, us) {
            return false;
        }
        // check relationship, note that this behavior is defined as the relation between 'rider' and the container 'us', and not the reverse
        match Object::getRelationship(w, rider, us) {
            Relationship::ALLIES => d.m_allowAlliesInside,
            Relationship::ENEMIES => d.m_allowEnemiesInside,
            Relationship::NEUTRAL => d.m_allowNeutralInside,
            _ => false,
        }
    }

    // ---- its turn

    /// called once per frame. What it changes of itself it does at once, and whoever sits inside is moved by a deed.
    pub fn update(w: &mut W, this: Mine<OpenContain>) -> SleepTime {
        // Whoever writes here has a copy of the whole row made, and there are thousands of houses in which nothing happens.
        if !w[this].m_playerEnteredMask.isEmpty() && haveScriptsLooked(w) {
            w[this].m_playerEnteredMask = Players::NONE
        }
        // we need to monitor changes in the art and position
        Self::monitorConditionChanges(w, this);
        let me = w.me();
        let isDoorOpen = w[this].m_doorCloseCountdown != 0;
        if isDoorOpen {
            // for now, OpenContain assumes at most one door
            w[this].m_doorCloseCountdown -= 1;
            if w[this].m_doorCloseCountdown == 0 {
                let shown = &mut w[me].m_modelCondition;
                shown.set(ModelConditionFlagType::MODELCONDITION_DOOR_1_OPENING, false);
                shown.set(ModelConditionFlagType::MODELCONDITION_DOOR_1_CLOSING, true)
            }
        }
        // pruneDeadWanters
        if !w[this].m_objectEnterExitInfo.is_empty() {
            let gone = |w: &W, id: ObjectID| w.findObjectByID(id).is_none_or(|it| w[it].isEffectivelyDead());
            let ids: Vec<ObjectID> = w[this].m_objectEnterExitInfo.keys().copied().filter(|id| gone(w, *id)).collect();
            ids.iter().for_each(|id| {
                w[this].m_objectEnterExitInfo.remove(id);
            });
            return UPDATE_SLEEP_NONE;
        }
        // Nobody is inside or comes, no door is open, and the model is the one that it knows: that is so until somebody comes or its object looks another way. In the turn in which it shuts the door it does not know that yet.
        if !isDoorOpen && w[this].m_containList.is_empty() && w[this].m_playerEnteredMask.isEmpty() {
            w.dozesBeside(UPDATE_SLEEP_FOREVER)
        } else {
            UPDATE_SLEEP_NONE
        }
    }
    /// Check to see if our internal knowledge of the artwork matches the current state of the model being displayed. When changes occur (a new damage state) we will want to redeploy all our occupants to be at new fire points that
    /// are reflected in the new artwork
    fn monitorConditionChanges(w: &mut W, this: Mine<OpenContain>) {
        let mut currCondition = w[w.me()].m_modelCondition;
        // Whoever does not know that somebody hides in the building sees it empty: to the logic it is the same.
        if Contain::isGarrisonable(w, this.idx()) {
            currCondition.set(ModelConditionFlagType::MODELCONDITION_GARRISONED, Contain::getContainCount(w, this.idx()) > 0)
        }
        // on a state change we should redeploy our occupants
        if currCondition != w[this].m_conditionState {
            Self::redeploy(w, this);
            // record this as our current and up to date state
            w[this].m_conditionState = currCondition
        }
    }
    /// Our transform changed, which means our bones moved, and we keep people positioned on bones.
    pub(crate) fn containReactToTransformChange(w: &mut W, this: Mine<OpenContain>) {
        if w[this].m_containList.is_empty() {
            // Nobody is there who would have to be moved, as in nearly all of them.
            if w.isExact() {
                w[this].forgetPlaces()
            }
            return;
        }
        Self::redeploy(w, this)
    }
    /// redeployOccupants of whatever class, as its own turn
    fn redeploy(w: &mut W, this: Mine<OpenContain>) {
        let (me, this) = (w.me().idx(), this.idx());
        let hasOwnWay =
            w.is::<crate::GarrisonContain>(this) || w.is::<crate::HelixContain>(this) || data::<OpenContainModuleData>(w, this).m_passengersInTurret;
        if w.isExact() || hasOwnWay {
            return w.then(rank::CONTAIN, me, move |w| Contain::redeployOccupants(w, this));
        }
        // Hundreds of riders follow their bikes in each step: each goes to his place by himself, side by side with the others. It is what redeployOccupants below does.
        let (riders, center) = (w[this].m_containList.clone(), *w[me].getPosition());
        let bones = Object::getMultiLogicalBonePosition(w, me, b"FIREPOINT", riders.len().min(MAX_FIRE_POINTS), true);
        for (i, rider) in riders.into_iter().rev().enumerate() {
            let place = if bones.is_empty() { None } else { Some(bones[i % bones.len()]) };
            let isInside = Contain::isEnclosingContainerFor(w, this, rider);
            w.tell(rank::CONTAIN, rider, move |w| {
                // He may have got out in this very step, and stands at the door.
                if w[w.me()].m_containedBy != Some(me) {
                    return;
                }
                match place {
                    Some(matrix) if !isInside => setTransformMatrix(w, &matrix),
                    Some(matrix) => {
                        let at = matrix.Get_Translation();
                        setPosition(w, &Coord3D { x: at.X, y: at.Y, z: at.Z })
                    }
                    // if there are no fire points in the art we just put the object at the center of the object
                    None => setPosition(w, &center),
                }
            })
        }
    }

    // ---- in and out

    /// For the one who wants in: of two who want the last place the lot decides, since `isValidContainerFor` is asked when it is his turn to go in.
    pub fn enter(w: &mut W, this: Idx<OpenContain>) {
        let (rider, container) = (w.me().idx(), owner(w, this));
        w.then(rank::CONTAIN, container, move |w| {
            if Contain::isValidContainerFor(w, this, rider, true) {
                Contain::addToContain(w, this, rider)
            }
        })
    }
    fn onCollide(w: &mut W, this: Mine<OpenContain>, other: Option<Obj>) {
        // colliding with nothing? we don't care. ok, step two: only contain stuff that wants us to contain it: must be an AI object, and must be trying to enter our object. (huh huh, he said "enter")
        let (me, this) = (w.me().idx(), this.idx());
        let wantsIn = move |w: &W, other: Obj| w[other].m_ai.is_some_and(|ai| getEnterTarget(w, ai) == Some(me));
        let Some(other) = other.filter(|other| wantsIn(w, *other)) else { return };
        w.then(rank::CONTAIN, me, move |w| {
            if !wantsIn(w, other) {
                return;
            }
            // last-minute change: don't allow units from multiple (different) players to occupy the same unit. so eject everyone else if they aren't controlled by the same player. (srj)
            for rider in w[this].m_containList.clone() {
                if areTogether(w, Object::getPlayerIndex(w, rider), Object::getPlayerIndex(w, other)) || w[rider].m_containedBy != Some(me) {
                    continue;
                }
                if w[rider].m_ai.is_some() {
                    // aiExit is needed to walk away from the building well, but it doesn't take the Unstealth flag
                    Self::expose(w, rider);
                    order(w, rider, |w, ai| AIUpdateInterface::aiExit(w, ai, Some(me), CommandSourceType::CMD_FROM_AI))
                } else {
                    Contain::removeFromContain(w, this, rider, true)
                }
            }
            // finally, we must have space to contain it.
            if Contain::isValidContainerFor(w, this, other, true) {
                Contain::addToContain(w, this, other)
            }
        })
    }
    /// Who hides in there is seen now.
    fn expose(w: &mut Now, rider: Obj) {
        if Object::isKindOf(w, rider, KindOfType::KINDOF_STEALTH_GARRISON) {
            markAsDetected(w, rider)
        }
    }

    /// What those inside weigh has changed, and with it what somebody weighs who holds the one that holds them.
    fn weighContained(w: &mut Now, this: Idx<OpenContain>) {
        let mut mass = 0.0;
        for rider in &w[this].m_containList {
            if let Some(physics) = w[*rider].m_physics {
                mass += w[physics].m_mass + w[*rider].m_contain.map_or(0.0, |contain| w[contain].m_containedItemsMass)
            }
        }
        w[this].m_containedItemsMass = mass;
        let above = w.owner::<_, Object>(this).and_then(|me| w[me].m_containedBy).and_then(|above| w[above].m_contain);
        if let Some(above) = above {
            Self::weighContained(w, above)
        }
    }

    /// He is on the map again, or no more: found by nobody, seen by nobody, and in nobody's way.
    pub(crate) fn addOrRemoveObjFromWorld(w: &mut Now, obj: Obj, add: bool) {
        if add {
            PartitionManager_registerObject(w, obj);
            // add object to pathfind map
            Pathfinder_addObjectToPathfindMap(w, obj)
        } else {
            // remove object from its group (if any)
            Object_leaveGroup(w, obj);
            PartitionManager_unRegisterObject(w, obj);
            Pathfinder_removeObjectFromPathfindMap(w, obj)
        }
        // if we're a non-enclosing container (eg, parachute), and we're inside an enclosing container (eg, b52), we need to be able to show/hide the contained riders...
        if let Some(contain) = w[obj].m_contain {
            for rider in Contain::getContainedItemsList(w, contain) {
                if !Contain::isEnclosingContainerFor(w, contain, rider) {
                    Self::addOrRemoveObjFromWorld(w, rider, add)
                }
            }
        }
    }

    /// Add 'rider' to the m_containList of objects in this module. This will trigger an onContaining event for the object that this module is a part of and an onContainedBy event for the object being contained
    pub fn addToContain(w: &mut Now, this: Idx<OpenContain>, rider: Obj) {
        let me = owner(w, this);
        deed!(w, OpenContain.addToContain, me, rider);
        // Whoops, I was mined.  Cancel if I (or they) am now dead.
        if Object_checkAndDetonateBoobyTrap(w, me, Some(rider)) && (w[me].isEffectivelyDead() || w[rider].isEffectivelyDead()) {
            return;
        }
        // In the fast order whoever asked at his door saw it standing, and it may have fallen since in the same batch, or be taken away without dying: it has let all others out already.
        if w.isOptimized() && isGoing(w, me) {
            return;
        }
        // A crash in the original, repaired in the reference: a rider who was destroyed in this frame would stay in the list.
        // And this object cannot be contained by this module if it is already contained in something
        if w[rider].isDestroyed() || w[rider].m_containedBy.is_some() {
            return;
        }
        // Which list to physically add to needs to be overridable
        Contain::addToContainList(w, this, rider);
        Self::weighContained(w, this);
        w[this].m_playerEnteredMask = Object::getPlayerIndex(w, rider).map_or(Players::NONE, Players::of);
        if Contain::isEnclosingContainerFor(w, this, rider) {
            Self::addOrRemoveObjFromWorld(w, rider, false)
        }
        // ensure our contents are positions correctly.
        Contain::redeployOccupants(w, this);
        // trigger an onContaining event for the object that just "ate" something, and an onContainedBy event for the object that just got "eaten" by us
        Contain::onContaining(w, main(w, this), rider);
        Object::onContainedBy(w, rider, Some(me));
        // doLoadSound: not more than one per frame
        if w[this].m_loadSoundsEnabled && w[this].m_lastLoadSoundFrame != w.getFrame() {
            w[this].m_lastLoadSoundFrame = w.getFrame();
            soundOf(w, me, &data::<OpenContainModuleData>(w, this).m_enterSound)
        }
    }
    /// The part of AddToContain that inheritors can override (Can't do whole thing because of all the private stuff involved)
    pub(crate) fn addToContainList(w: &mut Now, this: Idx<OpenContain>, rider: Obj) {
        w[this].m_containList.push(rider);
        if Object::isKindOf(w, rider, KindOfType::KINDOF_STEALTH_GARRISON) {
            w[this].m_stealthUnitsContained += 1
        }
    }

    /// Remove 'rider' from the m_containList of objects in this module. This will trigger an onRemoving event for the object that this module is a part of and an onRemovedFrom event for the object being removed
    pub fn removeFromContain(w: &mut Now, this: Idx<OpenContain>, rider: Obj, exposeStealthUnits: bool) {
        // we can only remove this object from the contains list of this module if it is actually contained by this module
        if w[rider].m_containedBy == Some(owner(w, this))
            && let Some(it) = w[this].m_containList.iter().position(|o| *o == rider)
        {
            Self::removeFromContainViaIterator(w, this, it, exposeStealthUnits)
        }
    }
    pub fn removeAllContained(w: &mut Now, this: Idx<OpenContain>, exposeStealthUnits: bool) {
        while !w[this].m_containList.is_empty() {
            Self::removeFromContainViaIterator(w, this, 0, exposeStealthUnits)
        }
    }
    /// Kill all contained objects in the contained list. m_stealthUnitsContained is not counted down.
    pub fn killAllContained(w: &mut Now, this: Idx<OpenContain>) {
        // The original goes on with the next rider, whom the death of this one may have taken out of the list. The reference begins again at the front.
        while !w[this].m_containList.is_empty() {
            let rider = w[this].m_containList.remove(0);
            Self::weighContained(w, this);
            Contain::onRemoving(w, this, rider);
            Object::onRemovedFrom(w, rider);
            Object_kill(w, rider)
        }
    }
    /// Force all contained objects in the contained list to exit, and kick them in the pants on the way out
    fn harmAndForceExitAllContained(w: &mut Now, this: Idx<OpenContain>, info: &DamageInfo) {
        while let Some(rider) = w[this].m_containList.first().copied() {
            Contain::removeFromContain(w, this, rider, true);
            // The original would stand still here over somebody who does not say that he is in there.
            w[this].m_containList.retain(|it| *it != rider);
            Object_attemptDamage(w, rider, &mut info.clone())
        }
    }
    /// Remove an object from the containment of this module given the item to remove and trigger the proper callback events.
    fn removeFromContainViaIterator(w: &mut Now, this: Idx<OpenContain>, it: usize, exposeStealthUnits: bool) {
        let me = owner(w, this);
        // remove item from list
        let rider = w[this].m_containList.remove(it);
        Self::weighContained(w, this);
        if Object::isKindOf(w, rider, KindOfType::KINDOF_STEALTH_GARRISON) {
            w[this].m_stealthUnitsContained = w[this].m_stealthUnitsContained.wrapping_sub(1);
            if exposeStealthUnits {
                markAsDetected(w, rider)
            }
        }
        // place the object in the world at position of the container. if we are not enclosed, then just walk away from where we "are."
        let isEnclosing = Contain::isEnclosingContainerFor(w, this, rider);
        if isEnclosing {
            Self::addOrRemoveObjFromWorld(w, rider, true)
        }
        if isEnclosing || RTS::GENERALS() {
            let pos = *w[me].getPosition();
            setPosition(&mut w.be(rider), &pos)
        }
        let layer = w[me].m_layer;
        Object_setLayer(&mut w.be(rider), layer);
        Self::doUnloadSound(w, this);
        // trigger an onRemoving event for 'm_object' no longer containing 'itemToRemove->m_object', and an onRemovedFrom event for 'remove'
        Contain::onRemoving(w, main(w, this), rider);
        Object::onRemovedFrom(w, rider)
    }
    /// play a sound for unloading someone from a building ... but don't play more than one per frame (we can do meta unload all commands)
    pub(crate) fn doUnloadSound(w: &mut Now, this: Idx<OpenContain>) {
        if w[this].m_lastUnloadSoundFrame != w.getFrame() {
            w[this].m_lastUnloadSoundFrame = w.getFrame();
            soundOf(w, owner(w, this), &data::<OpenContainModuleData>(w, this).m_exitSound)
        }
    }
    pub fn onContaining(w: &mut Now, this: Idx<OpenContain>, _rider: Obj) {
        if w[this].m_loadSoundsEnabled {
            let me = owner(w, this);
            soundOf(w, me, &voice(w, me, ThingTemplateAudioType::TTAUDIO_soundEnter))
        }
    }
    pub fn onRemoving(w: &mut Now, this: Idx<OpenContain>, rider: Obj) {
        let me = owner(w, this);
        soundOf(w, me, &voice(w, me, ThingTemplateAudioType::TTAUDIO_soundExit));
        // This is a misnomer, but it makes it clearer for the user.
        soundOf(w, rider, &voice(w, rider, ThingTemplateAudioType::TTAUDIO_soundFalling))
    }
    fn onObjectWantsToEnterOrExit(w: &mut Now, this: Idx<OpenContain>, who: Obj, wants: ObjectEnterExitType) {
        let id = w.getID(who);
        if wants == ObjectEnterExitType::WANTS_NEITHER {
            w[this].m_objectEnterExitInfo.remove(&id);
        } else {
            w[this].m_objectEnterExitInfo.insert(id, wants);
        }
    }
    /// at a random angle away from our center out some distance
    pub(crate) fn scatterToNearbyPosition(w: &mut Now, this: Idx<OpenContain>, rider: Obj) {
        let theContainer = owner(w, this);
        let angle = w.real(0.0, 2.0 * PI);
        let minRadius = w[theContainer].m_geometryInfo.m_boundingCircleRadius;
        let maxRadius = minRadius + minRadius / 2.0;
        let containerPos = *w[theContainer].getPosition();
        let dist = w.real(minRadius, maxRadius);
        let (x, y) = (dist * Cos(angle) + containerPos.x, dist * Sin(angle) + containerPos.y);
        let pos = Coord3D { x, y, z: TerrainLogic_getLayerHeight(w, x, y, w[theContainer].m_layer) };
        let id = w.getID(theContainer);

        let mut w = w.be(rider);
        setOrientation(&mut w, angle);
        match w[rider].m_ai {
            Some(ai) => {
                // set position of the object at center of building and move them toward pos
                setPosition(&mut w, &containerPos);
                let ai = w.mine(ai);
                w[ai].m_ignoreObstacleID = id;
                // A closed fault: whoever was attacking from inside runs to his victim first, out of a burning car.
                if w.isOptimized() {
                    AIStateMachine::setGoalObject(&mut w, ai, None)
                }
                AIUpdateInterface::aiMoveToPosition(&mut w, ai, &pos, CommandSourceType::CMD_FROM_AI)
            }
            // no ai, just set position at the target pos
            None => setPosition(&mut w, &pos),
        }
    }

    // ---- through the door

    /// The bones ExitStart and ExitEnd that are next. exitObjectViaDoor and exitObjectInAHurry have this written out in the C++.
    fn getNextExitBones(w: &mut Now, this: Idx<OpenContain>, numberExits: i32) -> (Coord3D, Coord3D) {
        // We have ExitStart/End specified in art to use when we kick people out.  If >1, then we have many and we need to decide which one to use.
        let mut suffix = String::new();
        if numberExits > 1 {
            suffix = format!("{:02}", w[this].m_whichExitPath);
            w[this].m_whichExitPath = w[this].m_whichExitPath % numberExits + 1 // To cycle from 1 to n
        }
        let me = owner(w, this);
        let bone = |name: &str| Object::getSingleLogicalBonePosition(w, me, format!("{name}{suffix}").as_bytes()).pos;
        (bone("ExitStart"), bone("ExitEnd"))
    }
    fn openDoor(w: &mut Now, this: Idx<OpenContain>) {
        let doorOpenTime = data::<OpenContainModuleData>(w, this).m_doorOpenTime;
        w[this].m_doorCloseCountdown = doorOpenTime;
        // srj sez: only diddle the doors if this countdown is nonzero. this allows us to prevent this module from messing with the doors at all, which is required for DeliverPayloadAIUpdate.
        if doorOpenTime != 0 {
            let me = owner(w, this);
            let shown = &mut w[me].m_modelCondition;
            shown.set(ModelConditionFlagType::MODELCONDITION_DOOR_1_CLOSING, false);
            shown.set(ModelConditionFlagType::MODELCONDITION_DOOR_1_OPENING, true)
        }
    }
    /// This new call is going to replace all game callings of removeFromContain. Consider rFC a 'system' call, while this is a 'game' call.  rFC will pull from the contained list and just plop the guy in the world, this function will
    /// then override that location with cool game stuff. Exit and Evacuate can fail, removeAllContain and removeFromContain cannot.
    pub fn exitObjectViaDoor(w: &mut Now, this: Idx<OpenContain>, exitObj: Obj) {
        deed!(w, OpenContain.exitObjectViaDoor, owner(w, this), exitObj);
        Self::leave(w, this, exitObj, false)
    }
    /// This call is used to evacuate units from a tunnel network via a persistent state (guard tunnel networ). The main difference between this and exitObjectViaDoor is that this exit doesn't change the current ai state, so the guard
    /// state doesn't get blown away. jba.
    pub fn exitObjectInAHurry(w: &mut Now, this: Idx<OpenContain>, exitObj: Obj) {
        Self::leave(w, this, exitObj, true)
    }
    fn leave(w: &mut Now, this: Idx<OpenContain>, exitObj: Obj, isInAHurry: bool) {
        // In the fast order whoever chose this tunnel to come out by saw it standing, and it may have fallen since in the same batch: then he still sits in the others, and has to choose again.
        // Set down at its door he would have stayed in their list, also when he was gone, and a game with somebody in it who is not there can be saved and not loaded.
        // Whom a tunnel brings along to defend it has never sat inside.
        let isInside = w[exitObj].m_containedBy.is_some();
        if w.isOptimized() && isInside && Contain::isTunnelContain(w, this) && !Contain::getContainedItemsList(w, this).contains(&exitObj) {
            return;
        }
        Contain::removeFromContain(w, this, exitObj, false);
        Self::openDoor(w, this);
        let me = owner(w, this);
        let numberExits = data::<OpenContainModuleData>(w, this).m_numberOfExitPaths;
        if numberExits <= 0 {
            // tell the AI about it
            return Pathfinder_addObjectToPathfindMap(w, exitObj);
        }
        let (startPosition, mut endPosition) = Self::getNextExitBones(w, this, numberExits);
        // the bone itself, before it is adjusted, for whoever is in a hurry
        let mut exitPath = vec![endPosition];
        let exitAngle = w[me].getOrientation();
        {
            let mut him = w.be(exitObj);
            setPosition(&mut him, &startPosition);
            setOrientation(&mut him, exitAngle);
            // Per JohnA: We need to set our layer to match our transports layer, or we'll try to pick a spot on the ground.
            let layer = him[me].m_layer;
            Object_setLayer(&mut him, layer)
        }
        Pathfinder_addObjectToPathfindMap(w, exitObj);
        let Some(ai) = w[exitObj].m_ai else { return };
        // Who carries him stands still: his cells are where he is.
        if w[me].m_ai.is_some_and(|ai| AIInterface::isIdle(w, ai)) && Object::isKindOf(w, me, KindOfType::KINDOF_VEHICLE) {
            Pathfinder_removeUnitFromPathfindMap(w, me);
            let (pos, mut w) = (*w[me].getPosition(), w.be(me));
            Pathfinder_updatePos(&mut w, &pos);
            let layer = TerrainLogic_getLayerForDestination(&w, &pos);
            Pathfinder_updateGoal(&mut w, &pos, layer)
        }
        let mut rally = w[this].m_rallyPointExists.then_some(w[this].m_rallyPoint);
        // A closed fault: who was healed stayed at the door, for only whoever is made here knew of the building's rally point.
        if rally.is_none() && w.isOptimized() && Contain::isHealContain(w, this) {
            let exit = Object::getObjectExitInterface(w, me).filter(|exit| *exit != this.up());
            rally = exit.and_then(|exit| ExitInterface::getRallyPoint(w, exit))
        }

        let mut w = w.be(exitObj);
        let ai = w.mine(ai);
        w[ai].m_ignoreObstacleID = ObjectID::INVALID_ID;
        // The units often come out at the same position, and need to ignore collisions briefly as they move out.  jba.
        let second = w.steps();
        AIUpdateInterface::setIgnoreCollisionTime(&mut w, ai, second);
        let set = AIUpdateInterface::getLocomotorSet(&w, ai);
        Pathfinder_adjustToPossibleDestination(&mut w, set, &mut endPosition);
        if !isInAHurry {
            exitPath = vec![endPosition] // Do it twice, in case units stack up due to brief flying.  jba.
        }
        exitPath.push(endPosition);
        exitPath.extend(rally);
        if isInAHurry {
            doQuickExit(&mut w, ai, exitPath);
            let layer = TerrainLogic_getLayerForDestination(&w, &endPosition);
            Pathfinder_updateGoal(&mut w, &endPosition, layer)
        } else {
            // Can fall problem - When units exit from planes, they are airborne for a while as they drop. Airborne units dont' do pathfinding, and this is fine. However, amphibious transports unload 3 feet off the ground. This is enough
            // to trigger the airborne flag, and they don't pathfind. So they all unload at the same exact point, and life is ugly. So temporarily, we turn off the allowToFall flag, so they aren't considered airborne. Then we turn the
            // flag back, so if they are parachuting, they can fly down on their parachute.  jba.
            let physics = w[exitObj].m_physics.map(|physics| w.mine(physics));
            let canFall = physics.map(|physics| w[physics].getFlag(PhysicsBehavior_PhysicsFlagsType::ALLOW_TO_FALL));
            if let Some(physics) = physics {
                w[physics].setFlag(PhysicsBehavior_PhysicsFlagsType::ALLOW_TO_FALL, false)
            }
            AIUpdateInterface::aiFollowPath(&mut w, ai, exitPath, Some(me), CommandSourceType::CMD_FROM_AI);
            let layer = TerrainLogic_getLayerForDestination(&w, &endPosition);
            Pathfinder_updateGoal(&mut w, &endPosition, layer);
            if let (Some(physics), Some(canFall)) = (physics, canFall) {
                w[physics].setFlag(PhysicsBehavior_PhysicsFlagsType::ALLOW_TO_FALL, canFall)
            }
        }
    }
    /// get the natural "rally point" for units to move towards
    fn getNaturalRallyPoint(w: &W, this: Idx<OpenContain>) -> Coord3D {
        let me = owner(w, this);
        match data::<OpenContainModuleData>(w, this).m_numberOfExitPaths {
            ..=0 => *w[me].getPosition(),
            1 => Object::getSingleLogicalBonePosition(w, me, b"ExitEnd").pos,
            _ => Object::getSingleLogicalBonePosition(w, me, b"ExitEnd01").pos,
        }
    }
    /// All of the smarts of exiting are in the passenger's AIExit. removeAllFrommContain is a last ditch system call, this is the game Evacuate
    pub fn orderAllPassengersToExit(w: &mut Now, this: Idx<OpenContain>, commandSource: CommandSourceType, instantly: bool) {
        let me = owner(w, this);
        for rider in Contain::getContainedItemsList(w, this) {
            // Somebody's order may have let another one out already. By the rules Original he is ordered out all the same, as is who is just getting in.
            if w[rider].isDestroyed() || w.isOptimized() && w[rider].m_containedBy.is_none() {
                continue;
            }
            order(w, rider, |w, ai| {
                if instantly {
                    AIUpdateInterface::aiExitInstantly(w, ai, Some(me), commandSource)
                } else {
                    AIUpdateInterface::aiExit(w, ai, Some(me), commandSource)
                }
            })
        }
    }
    /// Cool game stuff got added to the system calls since this layer didn't exist, so this regains that functionality
    pub fn markAllPassengersDetected(w: &mut Now, this: Idx<OpenContain>) {
        w[this].m_containList.clone().into_iter().for_each(|rider| Self::expose(w, rider))
    }

    // ---- where they sit

    /// redeploy any objects at firepoints due to a model condition change
    pub(crate) fn redeployOccupants(w: &mut Now, this: Idx<OpenContain>) {
        w[this].forgetPlaces();
        // redeploy the occupants, note that we're starting at the last occupant and going backwards to the start
        for rider in w[this].m_containList.clone().into_iter().rev() {
            Self::putObjAtNextFirePoint(w, this, rider)
        }
    }
    /// Place the object at the 3D position of the next fire point to use
    fn putObjAtNextFirePoint(w: &mut Now, this: Idx<OpenContain>, obj: Obj) {
        let me = owner(w, this);
        // first, if we need to load the 3D point data from the art do so, if we've already determined there is no firepoints in the current art we will avoid searching for it all the time
        if w[this].m_firePointSize == 0 && !w[this].m_noFirePointsInArt {
            let bones = Object::getMultiLogicalBonePosition(w, me, b"FIREPOINT", MAX_FIRE_POINTS, true);
            let own = *w[me].getTransformMatrix();
            let it = &mut w[this];
            it.m_firePointSize = bones.len() as i32;
            it.m_firePoints[..bones.len()].copy_from_slice(&bones);
            if let Some(behind) = it.m_firePoints.get_mut(bones.len()) {
                *behind = own // as the original leaves it: where its search for bones stops it writes the thing's own place
            }
            it.m_noFirePointsInArt = bones.is_empty()
        }
        // if there are no fire points in the art we just put the object at the center of the object
        if w[this].m_noFirePointsInArt {
            let pos = *w[me].getPosition();
            return setPosition(&mut w.be(obj), &pos);
        }
        let next = w[this].m_firePointNext;
        let matrix = if data::<OpenContainModuleData>(w, this).m_passengersInTurret {
            // If our passengers are in our turret, we need to recompute the Matrix. The tenth is FIREPOINT010, as in the C++: it compares the index and not the number.
            let firepoint = format!("FIREPOINT{}{}", if next < 10 { "0" } else { "" }, next + 1);
            Object::getSingleLogicalBonePositionOnTurret(w, me, WhichTurretType::TURRET_MAIN, firepoint.as_bytes()).unwrap_or(Matrix3D { Row: [[0.0; 4]; 3] })
        } else {
            w[this].m_firePoints[next as usize]
        };
        // set the object position. Only do everything if it matters
        if Contain::isEnclosingContainerFor(w, this, obj) {
            let at = matrix.Get_Translation();
            setPosition(&mut w.be(obj), &Coord3D { x: at.X, y: at.Y, z: at.Z })
        } else {
            setTransformMatrix(&mut w.be(obj), &matrix)
        }
        // increment the next firepoint to use ... make sure to wrap if we need to
        let it = &mut w[this];
        it.m_firePointNext += 1;
        if it.m_firePointNext >= it.m_firePointSize {
            it.m_firePointNext = 0
        }
    }

    // ---- its end

    /// Last possible moment cleanup. This uses my literal list, and not the gettor, because we don't want to get redirected some place fancy.
    pub fn onDelete(w: &mut Now, this: Idx<OpenContain>) {
        w[this].m_containList.clone().into_iter().for_each(|rider| TheGameLogic_destroyObject(w, rider))
    }
    /// The die callback.
    pub fn onDie(w: &mut Now, this: Idx<OpenContain>, damageInfo: &DamageInfo) {
        let d = data::<OpenContainModuleData>(w, this);
        if !isDieApplicable(w, &d.m_dieMuxData, owner(w, this), damageInfo) {
            return;
        }
        // A closed fault: whoever cannot leave is killed before the damage of the fall is dealt, or he lives on.
        if w.isOptimized() {
            Contain::killRidersWhoAreNotFreeToExit(w, this)
        }
        // Check to see if we are going to inflict damage on contained units.
        if d.m_damagePercentageToUnits > 0.0 {
            Contain::processDamageToContained(w, this, d.m_damagePercentageToUnits)
        }
        if !w.isOptimized() {
            Contain::killRidersWhoAreNotFreeToExit(w, this)
        }
        // We are about to die, so they will have zero chance to hit an exitState::Update.  At least we would clean them up in onDelete.
        Contain::removeAllContained(w, this, false)
    }
    fn processDamageToContained(w: &mut Now, this: Idx<OpenContain>, percentDamage: Real) {
        let d = data::<OpenContainModuleData>(w, this);
        let m_sourceID = w.getID(owner(w, this));
        // The death of one may take others out of the list, and the original walks through freed memory then. As in the reference all who were in here get their share.
        for object in Contain::getContainedItemsList(w, this) {
            // Calculate the damage to be inflicted on each unit.
            let Some(body) = Object::getActiveBody(w, object) else { continue };
            let m_deathType = if d.m_isBurnedDeathToUnits { DeathType::DEATH_BURNED } else { DeathType::DEATH_NORMAL };
            let m_amount = w[body].m_maxHealth * percentDamage;
            let in_ = DamageInfoInput { m_damageType: DamageType::DAMAGE_UNRESISTABLE, m_deathType, m_sourceID, m_amount, ..Default::default() };
            Object_attemptDamage(w, object, &mut DamageInfo { in_, ..Default::default() });
            // in case we are carrying flame proof troops we have been asked to kill
            if !w[object].isEffectivelyDead() && percentDamage == 1.0 {
                Object_kill(w, object)
            }
        }
    }
    /// Who is inside knows by whom, and is not on the map.
    fn loadPostProcess(w: &mut Now, this: Idx<OpenContain>) {
        let me = owner(w, this);
        for rider in w[this].m_containList.clone() {
            // remove this object from the world if we need to
            if Contain::isEnclosingContainerFor(w, this, rider) {
                Self::addOrRemoveObjFromWorld(w, rider, false)
            }
            // record in the object who we are contained by
            w[rider].m_containedBy = Some(me)
        }
        Self::weighContained(w, this)
    }
}
