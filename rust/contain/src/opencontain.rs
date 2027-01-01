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

//! Translated to Rust and changed: OpenContain.cpp, the base class of all that holds others. Whoever goes in or out changes two at once, the container and himself: that is a deed, and reads like the original.

use bitflags::DisabledMaskType;
use enums::*;
use members::members;
use object::*;

#[members]
impl OpenContain {
    const MODULE: ModuleClass = ModuleClass {
        loadPostProcess: Some(|w, this| OpenContain::weighContained(w, own(this))),
        onDie: Some(|w, this, damageInfo| {
            if let Some(this) = w.down(this) {
                OpenContain::onDie(w, this, damageInfo)
            }
        }),
        contain: Some(&Self::CONTAIN),
        disabledTypesToProcess: Some(|_, _| DisabledMaskType::ALL),
        ..ModuleClass::of::<OpenContain>()
    };
    const CONTAIN: ContainModuleInterface = ContainModuleInterface {
        isGarrisonable: |_, _| false,
        isEnclosingContainerFor: |_, _, _| true,
        isValidContainerFor: OpenContain::isValidContainerFor,
        friend_getRider: |_, _| None,
        onContaining: OpenContain::onContaining,
        onRemoving: OpenContain::onRemoving,
        attemptBestFirePointPosition: |_, _, _, _| {},
        isImmuneToClearBuildingAttacks: |_, _| true,
        isPassengerAllowedToFire: OpenContain::isPassengerAllowedToFire,
        getApparentControllingPlayer: |_, _, _| None,
        calcBestGarrisonPosition: |_, _, _| None,
    };

    /// Of those who carry somebody on their back: the first one
    pub(crate) fn getFirstContained(w: &W, this: Idx<OpenContain>) -> Option<Obj> {
        w[this].m_containList.first().copied()
    }
    fn isPassengerAllowedToFire(w: &W, this: Idx<OpenContain>, _: Option<Obj>) -> bool {
        // this flag is owned by opencontain, now, so that the upgrade can override the template data. If we are ourselves contained, our passengers need to check with them if they get past us
        let around = w.owner::<_, Object>(this).and_then(|me| w[me].m_containedBy).and_then(|it| w[it].m_contain);
        w[this].m_passengerAllowedToFire && around.is_none_or(|it| ContainModuleInterface::isPassengerAllowedToFire(w, it, None))
    }

    pub fn isValidContainerFor(w: &W, this: Idx<OpenContain>, rider: Obj, checkCapacity: bool) -> bool {
        let d = data::<OpenContainModuleData>(w, this);
        if Object::getTemplate(w, rider).m_kindof.testForNone(d.m_allowInsideKindOf) || Object::isAnyKindOf(w, rider, d.m_forbidInsideKindOf) {
            return false;
        }
        !checkCapacity || d.m_containMax < 0 || (w[this].getContainCount() as i32) < d.m_containMax
    }

    /// For the one who wants in: of two who want the last place the lot decides, since `isValidContainerFor` is asked when it is his turn to go in.
    pub fn enter(w: &mut W, this: Idx<OpenContain>) {
        let rider = w.me().idx();
        let Some(container) = w.owner::<_, Object>(this) else { return };
        w.then(rank::CONTAIN, container, move |w| {
            if ContainModuleInterface::isValidContainerFor(w, this, rider, true) {
                Self::addToContain(w, this, rider)
            }
        })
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

    /// Add 'rider' to the m_containList of objects in this module. This will trigger an onContaining event for the object that this module is a part of and an onContainedBy event for the object being contained
    pub fn addToContain(w: &mut Now, this: Idx<OpenContain>, rider: Obj) {
        // A crash in the original, repaired in the reference: a rider who was destroyed in this frame would stay in the list.
        // And this object cannot be contained by this module if it is already contained in something
        if w[rider].isDestroyed() || w[rider].m_containedBy.is_some() {
            return;
        }
        let Some(me) = w.owner::<_, Object>(this) else { return };
        w[this].m_containList.push(rider);
        Self::weighContained(w, this);
        if Object::isKindOf(w, rider, KindOfType::KINDOF_STEALTH_GARRISON) {
            w[this].m_stealthUnitsContained += 1
        }
        w[this].m_playerEnteredMask = w[rider].m_team.map_or(0, |team| 1 << w[team].m_player);
        if ContainModuleInterface::isEnclosingContainerFor(w, this, rider) {
            PartitionManager_unRegisterObject(w, rider)
        }

        // trigger an onContaining event for the object that just "ate" something
        ContainModuleInterface::onContaining(w, this, rider);
        // trigger an onContainedBy event for the object that just got "eaten" by us: Object::onContainedBy
        let (isEnclosing, now) = (ContainModuleInterface::isEnclosingContainerFor(w, this, rider), w.getFrame());
        let it = &mut w[rider];
        it.setStatus(ObjectStatusTypes::OBJECT_STATUS_UNSELECTABLE, true);
        it.setStatus(ObjectStatusTypes::OBJECT_STATUS_MASKED, isEnclosing);
        (it.m_containedBy, it.m_containedByFrame) = (Some(me), now)
    }

    /// Remove 'rider' from the m_containList of objects in this module. This will trigger an onRemoving event for the object that this module is a part of and an onRemovedFrom event for the object being removed
    pub fn removeFromContain(w: &mut Now, this: Idx<OpenContain>, rider: Obj) {
        // we can only remove this object from the contains list of this module if it is actually contained by this module
        if let Some(it) = w[this].m_containList.iter().position(|o| *o == rider) {
            Self::removeFromContainViaIterator(w, this, it)
        }
    }
    pub fn removeAllContained(w: &mut Now, this: Idx<OpenContain>) {
        while !w[this].m_containList.is_empty() {
            Self::removeFromContainViaIterator(w, this, 0)
        }
    }
    fn removeFromContainViaIterator(w: &mut Now, this: Idx<OpenContain>, it: usize) {
        // remove item from list
        let rider = w[this].m_containList.remove(it);
        Self::weighContained(w, this);
        if Object::isKindOf(w, rider, KindOfType::KINDOF_STEALTH_GARRISON) {
            w[this].m_stealthUnitsContained -= 1
        }
        let Some(me) = w.owner::<_, Object>(this) else { return };
        if ContainModuleInterface::isEnclosingContainerFor(w, this, rider) {
            // place the object in the world at position of the container m_object
            PartitionManager_registerObject(w, rider);
            let (pos, layer) = (*w[me].getPosition(), w[me].m_layer);
            w[rider].m_layer = layer;
            setPosition(&mut w.be(rider), &pos)
        }
        // trigger an onRemoving event for 'm_object' no longer containing 'itemToRemove->m_object'
        ContainModuleInterface::onRemoving(w, this, rider);
        // trigger an onRemovedFrom event for 'remove': Object::onRemovedFrom
        let it = &mut w[rider];
        it.setStatus(ObjectStatusTypes::OBJECT_STATUS_MASKED, false);
        it.setStatus(ObjectStatusTypes::OBJECT_STATUS_UNSELECTABLE, false);
        (it.m_containedBy, it.m_containedByFrame) = (None, 0)
    }

    pub fn onContaining(w: &mut Now, this: Idx<OpenContain>, _rider: Obj) {
        w[this].m_lastLoadSoundFrame = w.getFrame()
    }
    pub fn onRemoving(w: &mut Now, this: Idx<OpenContain>, _rider: Obj) {
        w[this].m_lastUnloadSoundFrame = w.getFrame()
    }

    /// The die callback.
    pub fn onDie(w: &mut Now, this: Idx<OpenContain>, _damageInfo: &DamageInfo) {
        // Check to see if we are going to inflict damage on contained units.
        let d = data::<OpenContainModuleData>(w, this);
        if d.m_damagePercentageToUnits > 0.0 {
            Self::processDamageToContained(w, this, d.m_damagePercentageToUnits)
        }
        Self::removeAllContained(w, this)
    }
    fn processDamageToContained(w: &mut Now, this: Idx<OpenContain>, percentDamage: Real) {
        let d = data::<OpenContainModuleData>(w, this);
        let m_sourceID = w.owner::<_, Object>(this).map_or(ObjectID::INVALID_ID, |me| w.getID(me));
        // The death of one may take others out of the list, and the original walks through freed memory then. As in the reference all who were in here get their share.
        for object in w[this].m_containList.clone() {
            // Calculate the damage to be inflicted on each unit.
            let Some(body) = Object::getActiveBody(w, object) else { continue };
            let m_deathType = if d.m_isBurnedDeathToUnits { DeathType::DEATH_BURNED } else { DeathType::DEATH_NORMAL };
            let mut damageInfo = DamageInfo {
                in_: DamageInfoInput {
                    m_damageType: DamageType::DAMAGE_UNRESISTABLE,
                    m_deathType,
                    m_sourceID,
                    m_amount: w[body].m_maxHealth * percentDamage,
                    ..Default::default()
                },
                ..Default::default()
            };
            Object_attemptDamage(w, object, &mut damageInfo);
            // in case we are carrying flame proof troops we have been asked to kill
            if !w[object].isEffectivelyDead() && percentDamage == 1.0 {
                Object_kill(w, object)
            }
        }
    }
}
