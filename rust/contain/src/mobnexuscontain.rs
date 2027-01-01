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

//! Translated to Rust and changed: MobNexusContain.cpp: the middle of an angry mob, which carries nobody but begins with its people.

use crate::opencontain::{of, owner};
use crate::others::*;
use crate::*;
use enums::*;
use fields::fields;
use object::*;

use ContainModuleInterface as Contain;

fields! {
    #[derive(Clone)]
    pub struct MobNexusContain : OpenContain, version 1 {
        m_extraSlotsInUse: i32, save;
    }
}
class!(MobNexusContain = classes::MOB_NEXUS_CONTAIN, shared, is OpenContain UpdateModule BehaviorModule);

impl MobNexusContain {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|w, this| Self::update(w, this.cast())),
        onObjectCreated: Some(|w, this| {
            let payload = &data::<MobNexusContainModuleData>(w, this).m_initialPayload;
            load(w, own(this), &payload.name, payload.count)
        }),
        contain: Some(&Self::CONTAIN),
        exit: Some(&Self::EXIT),
        ..ModuleClass::of::<Self>()
    };
    const CONTAIN: Contain = Contain {
        isValidContainerFor: Self::isValidContainerFor,
        getContainMax: |w, this| data::<MobNexusContainModuleData>(w, this).m_slotCapacity,
        getExtraSlotsInUse: |w, this| w[of::<Self>(this)].m_extraSlotsInUse,
        isSpecificRiderFreeToExit: Self::isSpecificRiderFreeToExit,
        onContaining: Self::onContaining,
        onRemoving: Self::onRemoving,
        ..OpenContain::CONTAIN
    };
    const EXIT: ExitInterface = ExitInterface { isExitBusy: |_, _| false, ..TransportContain::EXIT };

    fn isValidContainerFor(w: &W, this: Idx<OpenContain>, rider: Obj, checkCapacity: bool) -> bool {
        // Check if we are a fake container, and if so, get an object inside it to see what kind this object *is*.
        let fake = w[rider].m_contain.filter(|contain| Contain::isSpecialZeroSlotContainer(w, *contain));
        let rider = fake.and_then(|contain| Contain::getContainedItemsList(w, contain).first().copied()).unwrap_or(rider);
        // extend functionality. only allied objects can be MobNexused. order matters: we want to know if IT considers ME to be an ally (a reversal of the usual situation)
        if !OpenContain::isValidContainerFor(w, this, rider) || Object::getRelationship(w, rider, owner(w, this)) != Relationship::ALLIES {
            return false;
        }
        // if 0, this object isn't MobNexusable.
        let slotCount = Object::getTransportSlotCount(w, rider);
        // getContainCount() is unsigned, and so are the sum and the comparison.
        let sum = || (w[of::<Self>(this)].m_extraSlotsInUse + w[this].getContainCount() as i32 + slotCount) as u32;
        slotCount != 0 && (!checkCapacity || sum() <= Contain::getContainMax(w, this) as u32)
    }
    fn isSpecificRiderFreeToExit(w: &mut Now, this: Idx<OpenContain>, specificObject: Obj) -> bool {
        let me = owner(w, this);
        // this is present solely for some MobNexuss to override, so that they can land before allowing people to exit...
        if w[me].m_ai.is_some_and(|ai| AIInterface::getAiFreeToExit(w, ai, me) != AIFreeToExitType::FREE_TO_EXIT) {
            return false;
        }
        // I can always kick people out if I am in the air, I know what I'm doing
        isUsingAirborneLocomotor(w, me) || couldBeThere(w, me, specificObject)
    }
    fn update(w: &mut W, this: Mine<MobNexusContain>) -> SleepTime {
        let (me, healthRegen) = (w.me().idx(), data::<MobNexusContainModuleData>(w, this.idx()).m_healthRegen);
        if healthRegen != 0.0 && w[this].getContainCount() > 0 {
            w.then(rank::DAMAGE, me, move |w| regenerate(w, me, w[this.idx()].m_containList.clone(), healthRegen))
        }
        OpenContain::update(w, this.up()) // extend
    }
    fn onContaining(w: &mut Now, this: Idx<OpenContain>, rider: Obj) {
        OpenContain::onContaining(w, this, rider);
        // objects inside a MobNexus are held
        hold(w, rider);
        w[of::<Self>(this)].m_extraSlotsInUse += Object::getTransportSlotCount(w, rider) - 1;
        // when we go from holding nothing to holding something we have a model condition to visually show the change
        if w[this].getContainCount() == 1 {
            let me = owner(w, this);
            w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_LOADED, true)
        }
    }
    fn onRemoving(w: &mut Now, this: Idx<OpenContain>, rider: Obj) {
        OpenContain::onRemoving(w, this, rider);
        // object is no longer held inside a MobNexus
        Object_clearDisabled(w, rider, DisabledType::DISABLED_HELD);
        let (me, d) = (owner(w, this), data::<MobNexusContainModuleData>(w, this));
        putOut(w, me, rider, &d.m_exitBone, d.m_orientLikeContainerOnExit, d.m_keepContainerVelocityOnExit.then_some(d.m_exitPitchRate));
        if d.m_scatterNearbyOnExit {
            OpenContain::scatterToNearbyPosition(w, this, rider)
        }
        w[of::<Self>(this)].m_extraSlotsInUse -= Object::getTransportSlotCount(w, rider) - 1;
        // when we are empty again, clear the model condition for loaded
        if w[this].getContainCount() == 0 {
            w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_LOADED, false)
        }
        if Object::isAboveTerrain(w, me)
            && let Some(physics) = w[rider].m_physics
        {
            // temporarily mark the guy as being allowed to fall (overriding his locomotor's stick-to-ground attribute). this will be reset (by PhysicsBehavior) when he touches the ground.
            w[physics].setFlag(PhysicsBehavior_PhysicsFlagsType::ALLOW_TO_FALL, true)
        }
    }
}
