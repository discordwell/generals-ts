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

//! Translated to Rust and changed: TransportContain.cpp: who rides in something that drives or flies, how many, and how he gets out.

use crate::opencontain::{of, order, owner};
use crate::others::*;
use crate::*;
use enums::*;
use fields::fields;
use math::basetype::RTS;
use object::*;
use weapons::*;

use ContainModuleInterface as Contain;

fields! {
    #[derive(Clone)]
    pub struct TransportContain : OpenContain, version 1 {
        m_payloadCreated: bool, save;
        m_extraSlotsInUse: i32, save;
        m_frameExitNotBusy: u32, save;
    }
}
class!(TransportContain = classes::TRANSPORT_CONTAIN, shared, open, is OpenContain UpdateModule BehaviorModule);

impl TransportContain {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|w, this| Self::update(w, this.cast())),
        onCapture: Some(|w, this, oldOwner, newOwner| Self::onCapture(w, own(this), oldOwner, newOwner)),
        contain: Some(&Self::CONTAIN),
        exit: Some(&Self::EXIT),
        ..ModuleClass::of::<Self>()
    };
    pub(crate) const CONTAIN: Contain = Contain {
        isValidContainerFor: Self::isValidContainerFor,
        isPassengerAllowedToFire: Self::isPassengerAllowedToFire,
        getContainMax: |w, this| data::<TransportContainModuleData>(w, this).m_slotCapacity,
        getExtraSlotsInUse: |w, this| w[of::<Self>(this)].m_extraSlotsInUse,
        isSpecificRiderFreeToExit: Self::isSpecificRiderFreeToExit,
        killRidersWhoAreNotFreeToExit: Self::killRidersWhoAreNotFreeToExit,
        onContaining: Self::onContaining,
        onRemoving: Self::onRemoving,
        ..OpenContain::CONTAIN
    };
    pub(crate) const EXIT: ExitInterface = ExitInterface {
        // Contain style exiters are getting the ability to space out exits, so ask this before reserveDoor as a kind of no-commitment check.
        isExitBusy: |w, this| {
            let (me, this) = (owner(w, this.cast()), own::<Self>(this));
            data::<TransportContainModuleData>(w, this).m_isDelayExitInAir && Object::isAboveTerrain(w, me) || w.getFrame() < w[this].m_frameExitNotBusy
        },
        reserveDoorForExit: |w, this, _, specificObject| {
            let isFree = specificObject.is_none_or(|it| Contain::isSpecificRiderFreeToExit(w, this.cast(), it));
            if isFree { ExitDoorType::DOOR_1 } else { ExitDoorType::DOOR_NONE_AVAILABLE }
        },
        ..OpenContain::EXIT
    };

    // ---- questions

    pub(crate) fn isValidContainerFor(w: &W, this: Idx<OpenContain>, rider: Obj, checkCapacity: bool) -> bool {
        // The point of this new code is to determine when something is a "fake" container, to look at the object inside of it to use that as the valid check. There is a case, when a paratrooper (an infantry contained in a parachute). In
        // this case, when we pass this object to contain in a transport plane, we want to check the infantry, not the parachute.
        let fake = w[rider].m_contain.filter(|contain| Contain::isSpecialZeroSlotContainer(w, *contain));
        // Replace the object we are checking with the *first* object contained within it.
        let rider = fake.and_then(|contain| Contain::getContainedItemsList(w, contain).first().copied()).unwrap_or(rider);
        // extend functionality. no... actually, only OUR OWN units can be transported.
        if !OpenContain::isValidContainerFor(w, this, rider) || !areTogether(w, Object::getPlayerIndex(w, rider), Object::getPlayerIndex(w, owner(w, this))) {
            return false;
        }
        // if 0, this object isn't transportable.
        let transportSlotCount = Object::getTransportSlotCount(w, rider);
        let inUse = || w[of::<Self>(this)].m_extraSlotsInUse + Contain::getContainCount(w, this) as i32;
        transportSlotCount != 0 && (!checkCapacity || inUse() + transportSlotCount <= Contain::getContainMax(w, this))
    }
    pub(crate) fn isPassengerAllowedToFire(w: &W, this: Idx<OpenContain>, who: Option<Obj>) -> bool {
        if !RTS::GENERALS() {
            // only allow infantry, and turrets and such.  no vehicles.
            if who.is_some_and(|who| !Object::isKindOf(w, who, KindOfType::KINDOF_INFANTRY)) {
                return false;
            }
            // but wait! I may be riding on an Overlord. This code detects the case of whether the contained passenger is in a bunker riding on an overlord, inside a helix! Oh  my  God.
            let hisContain = w[owner(w, this)].m_containedBy.and_then(|it| w[it].m_contain);
            if let Some(hisContain) = hisContain.filter(|it| Contain::isSpecialOverlordStyleContainer(w, *it)) {
                return Contain::isPassengerAllowedToFire(w, hisContain, who);
            }
        }
        OpenContain::isPassengerAllowedToFire(w, this)
    }
    /// This is a override, not an extend.  I will check for game legality for okaying the call to exitObjectViaDoor.
    fn isSpecificRiderFreeToExit(w: &mut Now, this: Idx<OpenContain>, specificObject: Obj) -> bool {
        let me = owner(w, this);
        // this is present solely for some transports to override, so that they can land before allowing people to exit...
        if w[me].m_ai.is_some_and(|ai| AIInterface::getAiFreeToExit(w, ai, specificObject) != AIFreeToExitType::FREE_TO_EXIT) {
            return false;
        }
        // A closed fault: whoever sits in a car in a helicopter gets out of both at once, in the air, and lives on when both fall. Out of a bunker that stands on a tank he may get.
        if w.isOptimized() && Object::isShutUp(w, me) {
            return false;
        }
        // I can always kick people out if I am in the air, I know what I'm doing
        if isUsingAirborneLocomotor(w, me) {
            return true;
        }
        // He can't get to this spot naturally, so I can't force him there.  (amphib transport)
        couldBeThere(w, me, specificObject)
    }

    // ---- its turn

    pub fn update(w: &mut W, this: Mine<TransportContain>) -> SleepTime {
        let me = w.me().idx();
        if !w[this].m_payloadCreated {
            w.then(rank::MAKE, me, move |w| Self::createPayload(w, this.idx()))
        }
        // An empty one leaves no deed, which would do nothing and still give whoever does something behind it other random numbers: when it dozes there is none.
        let heals = data::<TransportContainModuleData>(w, this.idx()).m_healthRegen != 0.0;
        if heals && !Contain::getContainedItemsList(w, this.up().idx()).is_empty() {
            w.then(rank::DAMAGE, me, move |w| Self::healRiders(w, this.idx()))
        }
        OpenContain::update(w, this.up()) // extend
    }
    /// This transport has a health regeneration value, so go through and heal all inside.
    fn healRiders(w: &mut Now, this: Idx<TransportContain>) {
        let (me, regen) = (owner(w, this.up()), data::<TransportContainModuleData>(w, this).m_healthRegen);
        regenerate(w, me, Contain::getContainedItemsList(w, this.up()), regen)
    }
    /// We are creating a transport that comes with a initial payload, so add it now!
    pub(crate) fn createPayload(w: &mut Now, this: Idx<TransportContain>) {
        // What goes in the same step gets nobody any more: he would stand there without it.
        if w[this].m_payloadCreated || w.isOptimized() && isGoing(w, owner(w, this.up())) {
            return;
        }
        let payload = &data::<TransportContainModuleData>(w, this).m_initialPayload;
        if let Some(contain) = w[owner(w, this.up())].m_contain {
            let bike = w.down::<_, RiderChangeContain>(contain);
            let rider =
                findTemplate(w, &payload.name).and_then(|rider| if bike.is_some() { RiderChangeContain::orInstead(w, contain, rider) } else { Some(rider) });
            if let Some(rider) = rider {
                loadAll(w, contain, (0..payload.count).map(|_| rider), defaultTeamOf(w, owner(w, contain)))
            }
        }
        w[this].m_payloadCreated = true
    }

    // ---- in and out

    /// Of a bus: with somebody in it who can shoot it shoots better itself.
    fn letRidersUpgradeWeaponSet(w: &mut Now, this: Idx<OpenContain>) {
        if !data::<TransportContainModuleData>(w, this).m_armedRidersUpgradeWeaponSet {
            return;
        }
        let isArmed = |w: &Now, rider: Obj| {
            w[rider].m_weaponSet.m_weapons.iter().flatten().any(|weapon| {
                let weapon = &rules(w).TheWeaponStore[w[*weapon].m_template];
                !weapon.isContactWeapon() && Weapon::isDamageWeapon(weapon)
            })
        };
        let riders = Contain::getContainedItemsList(w, this);
        let anyRiderHasViableWeapon = riders.iter().any(|rider| Object::isKindOf(w, *rider, KindOfType::KINDOF_INFANTRY) && isArmed(w, *rider));
        Object_setWeaponSetFlag(w, owner(w, this), WeaponSetType::WEAPONSET_PLAYER_UPGRADE, anyRiderHasViableWeapon)
    }
    /// The hero on his bike has one rifle: whoever has it is loaded as it was before.
    fn handOverRifle(w: &mut Now, this: Idx<OpenContain>, rider: Obj, isToBike: bool) {
        let me = owner(w, this);
        let isHero = |kind| Object::isKindOf(w, rider, kind);
        if !Object::isKindOf(w, me, KindOfType::KINDOF_CLIFF_JUMPER) || !isHero(KindOfType::KINDOF_HERO) || !isHero(KindOfType::KINDOF_SALVAGER) {
            return;
        }
        let secondary = |it: Obj| w[it].m_weaponSet.m_weapons[WeaponSlotType::SECONDARY_WEAPON.0 as usize];
        if let (Some(bikeWeapon), Some(riderWeapon)) = (secondary(me), secondary(rider)) {
            let (to, from) = if isToBike { (bikeWeapon, riderWeapon) } else { (riderWeapon, bikeWeapon) };
            Weapon::transferNextShotStatsFrom(w, to, from)
        }
    }
    pub(crate) fn onContaining(w: &mut Now, this: Idx<OpenContain>, rider: Obj) {
        OpenContain::onContaining(w, this, rider);
        // objects inside a transport are held
        hold(w, rider);
        w[of::<Self>(this)].m_extraSlotsInUse += Object::getTransportSlotCount(w, rider) - 1;
        // when we go from holding nothing to holding something we have a model condition to visually show the change
        if Contain::getContainCount(w, this) == 1 {
            let me = owner(w, this);
            w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_LOADED, true)
        }
        Self::letRidersUpgradeWeaponSet(w, this);
        Self::handOverRifle(w, this, rider, true)
    }
    pub(crate) fn onRemoving(w: &mut Now, this: Idx<OpenContain>, rider: Obj) {
        OpenContain::onRemoving(w, this, rider);
        // object is no longer held inside a transport
        Object_clearDisabled(w, rider, DisabledType::DISABLED_HELD);

        let (me, d) = (owner(w, this), data::<TransportContainModuleData>(w, this));
        putOut(w, me, rider, &d.m_exitBone, d.m_orientLikeContainerOnExit, d.m_keepContainerVelocityOnExit.then_some(d.m_exitPitchRate));
        w[of::<Self>(this)].m_extraSlotsInUse -= Object::getTransportSlotCount(w, rider) - 1;
        // when we are empty again, clear the model condition for loaded
        if Contain::getContainCount(w, this) == 0 {
            w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_LOADED, false)
        }
        if Object::isAboveTerrain(w, me)
            && let Some(physics) = w[rider].m_physics
        {
            // temporarily mark the guy as being allowed to fall (overriding his locomotor's stick-to-ground attribute). this will be reset (by PhysicsBehavior) when he touches the ground.
            w[physics].setFlag(PhysicsBehavior_PhysicsFlagsType::ALLOW_TO_FALL, true)
        }
        // AI might need help using this transport in a good way.  Make the passengers aggressive. There is no computer player check since Aggressive only means something for computer players anyway
        if d.m_goAggressiveOnExit
            && let Some(ai) = w[rider].m_ai
        {
            w[ai].m_attitude = AttitudeType::AI_AGGRESSIVE
        }
        if w[me].isEffectivelyDead() {
            OpenContain::scatterToNearbyPosition(w, this, rider)
        }
        if d.m_resetMoodCheckTimeOnExit {
            order(w, rider, wakeUpAndAttemptToTarget)
        }
        w[of::<Self>(this)].m_frameExitNotBusy = w.getFrame() + d.m_exitDelay;
        Self::letRidersUpgradeWeaponSet(w, this);
        Self::handOverRifle(w, this, rider, false)
    }
    /// only TransportContain has a meaningful failure for isFreeToExit
    pub(crate) fn killRidersWhoAreNotFreeToExit(w: &mut Now, this: Idx<OpenContain>) {
        for obj in w[this].m_containList.clone() {
            // If we cannot exit this guy legally, kill the bastard before removeAllContained forces him out.
            if w[obj].m_containedBy.is_none() || Contain::isSpecificRiderFreeToExit(w, this, obj) {
                continue;
            }
            if data::<TransportContainModuleData>(w, this).m_destroyRidersWhoAreNotFreeToExit {
                TheGameLogic_destroyObject(w, obj)
            } else {
                Object_kill(w, obj)
            }
        }
    }
    fn onCapture(w: &mut Now, this: Idx<TransportContain>, oldOwner: u8, newOwner: u8) {
        if oldOwner == newOwner {
            return;
        }
        // If this vehicle was sniped, then instantly eject everyone (otherwise, the next guy to eject will recapture it).
        if w[owner(w, this.up())].isDisabledByType(DisabledType::DISABLED_UNMANNED) {
            Contain::removeAllContained(w, this.up(), false)
        } else {
            // Use standard. A closed fault: whoever gets it from an ally keeps the ally's people in it. So do those who play a mission together, by all rules.
            if w.isOptimized() && isAlly(w, oldOwner, newOwner) || areTogether(w, Some(oldOwner), Some(newOwner)) {
                return;
            }
            Contain::orderAllPassengersToExit(w, this.up(), CommandSourceType::CMD_FROM_AI, false)
        }
    }
}
