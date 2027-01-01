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

//! Translated to Rust and changed: RiderChangeContain.cpp: a bike. What it can do comes with who rides it, whoever gets on throws the one before him off, and without a rider it falls over and is gone.
//!
//! Open: who was selected on foot is selected on the bike, and the other way round: that is the player's view, which has to ask for it.

use crate::opencontain::{of, order, owner};
use crate::others::*;
use crate::*;
use ai::*;
use damage::*;
use enums::*;
use fields::fields;
use math::basetype::RTS;
use object::*;
use xfer::{Saved, Snapshot, Xfer, xferVersion};

use ContainModuleInterface as Contain;

fields! {
    #[derive(Clone)]
    pub struct RiderChangeContain : TransportContain, state {
        m_extraSlotsInUse_RiderChangeContain: i32, state;
        m_frameExitNotBusy_RiderChangeContain: u32, state;
        m_scuttledOnFrame: u32, state;
        m_containing: bool, state;
    }
}
impl Snapshot for RiderChangeContain {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        self.base.xfer(xfer)?;
        // Once more, in the C++ too
        self.base.m_payloadCreated.xfer(xfer)?;
        self.m_extraSlotsInUse_RiderChangeContain.xfer(xfer)?;
        self.m_frameExitNotBusy_RiderChangeContain.xfer(xfer)
    }
}
class!(RiderChangeContain = classes::RIDER_CHANGE_CONTAIN, shared, is TransportContain OpenContain UpdateModule BehaviorModule);

impl RiderChangeContain {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|w, this| Self::update(w, this.cast())),
        contain: Some(&Self::CONTAIN),
        exit: Some(&Self::EXIT),
        ..ModuleClass::of::<Self>()
    };
    const CONTAIN: Contain = Contain {
        isRiderChangeContain: |_, _| true,
        getExtraSlotsInUse: |w, this| w[of::<Self>(this)].m_extraSlotsInUse_RiderChangeContain,
        // Don't check capacity because our rider will kick the other rider out! Scuttled... too late! We can enter this bike... but now we need to extend the base functionality by limiting which infantry can enter.
        isValidContainerFor: |w, this, rider, _| {
            TransportContain::isValidContainerFor(w, this, rider, false)
                && w[of::<Self>(this)].m_scuttledOnFrame == 0
                && !isRiderForbidden(w, w[rider].m_template)
                && Self::infoOf(w, this, rider).is_some()
        },
        // Yes, this does assume that infantry never ride double on the bike
        friend_getRider: OpenContain::getFirstContained,
        onContaining: Self::onContaining,
        onRemoving: Self::onRemoving,
        ..TransportContain::CONTAIN
    };
    const EXIT: ExitInterface = ExitInterface { isExitBusy: |_, _| false, ..TransportContain::EXIT };

    /// What the bike becomes with him on it
    fn infoOf<'a>(w: &W<'a>, this: Idx<OpenContain>, rider: Obj) -> Option<&'a RiderInfo> {
        let isIt = |info: &&RiderInfo| findTemplate(w, &info.m_templateName).is_some_and(|thing| rules(w).isEquivalentTo(thing, w[rider].m_template));
        data::<RiderChangeContainModuleData>(w, this).m_riders.iter().find(isIt)
    }
    /// Who comes with it: where the pro rules forbid that one, another of its riders.
    pub(crate) fn orInstead(w: &W, this: Idx<OpenContain>, rider: ThingTemplateRef) -> Option<ThingTemplateRef> {
        if !isRiderForbidden(w, rider) {
            return Some(rider);
        }
        let riders = &data::<RiderChangeContainModuleData>(w, this).m_riders;
        findRiderInstead(w, &riders.iter().filter_map(|info| findTemplate(w, &info.m_templateName)).collect::<Vec<_>>())
    }
    fn onContaining(w: &mut Now, this: Idx<OpenContain>, rider: Obj) {
        let obj = owner(w, this);
        let me = of::<Self>(this);
        w[me].m_containing = true;
        // Remove our existing rider
        if w[me].m_payloadCreated {
            throwOut(w, this, Some(rider))
        }
        // Find the rider in the list and set the appropriate model condition, the correct weaponset flag and the object status
        if let Some(info) = Self::infoOf(w, this, rider) {
            w[obj].m_modelCondition.set(info.m_modelConditionFlagType, true);
            Object_setWeaponSetFlag(w, obj, info.m_weaponSetFlag, true);
            w[obj].setStatus(info.m_objectStatusType, true);
            // Set the new commandset override
            setCommandSetStringOverride(w, obj, &info.m_commandSet);
            // Change the locomotor.
            order(w, obj, |w, ai| {
                AIInterface::chooseLocomotorSet(w, ai, info.m_locomotorSetType);
            });
            if w[obj].testStatus(ObjectStatusTypes::OBJECT_STATUS_STEALTHED) {
                markAsDetected(w, obj)
            }
            // Transfer experience from the rider to the bike.
            handOverRank(w, rider, obj)
        }
        // Extend base class
        TransportContain::onContaining(w, this, rider);
        w[me].m_containing = false
    }
    fn onRemoving(w: &mut Now, this: Idx<OpenContain>, rider: Obj) {
        let (bike, me) = (owner(w, this), of::<Self>(this));
        // Note if the bike dies, the rider dies too.
        if w[bike].isEffectivelyDead() {
            return TheGameLogic_destroyObject(w, rider);
        }
        // Extend base class
        if w[me].m_payloadCreated {
            TransportContain::onRemoving(w, this, rider)
        }
        // Find the rider in the list and clear various data.
        if let Some(info) = Self::infoOf(w, this, rider) {
            let shown = &mut w[bike].m_modelCondition;
            shown.set(info.m_modelConditionFlagType, false);
            shown.set(ModelConditionFlagType::MODELCONDITION_DOOR_1_CLOSING, false);
            Object_setWeaponSetFlag(w, bike, info.m_weaponSetFlag, false);
            w[bike].setStatus(info.m_objectStatusType, false);
            // Wow, completely unforseeable game teardown order crash: without a player it is game teardown, so don't worry about transfering exp.
            if w[rider].m_team.is_some() {
                handOverRank(w, bike, rider)
            }
        }
        // If we're not replacing the rider, then scuttle the bike so nobody else can use it! <Design Spec>
        if !w[me].m_containing {
            w[me].m_scuttledOnFrame = w.getFrame();
            let scuttleState = data::<RiderChangeContainModuleData>(w, this).m_scuttleState;
            let isMoving = w[bike].m_ai.is_some_and(|ai| AIUpdateInterface::isMoving(w, ai));
            let it = &mut w[bike];
            it.setStatus(ObjectStatusTypes::OBJECT_STATUS_UNSELECTABLE, true);
            it.m_modelCondition.set(scuttleState, true);
            if !isMoving {
                it.setStatus(ObjectStatusTypes::OBJECT_STATUS_IMMOBILE, true)
            }
        }
    }
    fn update(w: &mut W, this: Mine<RiderChangeContain>) -> SleepTime {
        // Bike in the process of getting scuttled.
        let scuttledOn = w[this].m_scuttledOnFrame;
        if scuttledOn != 0 && scuttledOn + data::<RiderChangeContainModuleData>(w, this.idx()).m_scuttleFrames <= w.getFrame() {
            // We have scuttled the bike (at least as far as tipping it over via scuttle animation. Now kill the bike in a way that will cause it to sink into the ground without any real destruction.
            let me = w.me().idx();
            w.then(rank::DAMAGE, me, move |w| Object::killBy(w, me, DamageType::DAMAGE_UNRESISTABLE, DeathType::DEATH_TOPPLED)) // Sneaky, eh? Toppled heheh.
        }
        // extend base class
        let sleep = TransportContain::update(w, this.up());
        if scuttledOn != 0 { UPDATE_SLEEP_NONE } else { sleep }
    }
}

/// aiEvacuateInstantly: whoever sat on it is beside it at once.
fn throwOut(w: &mut Now, this: Idx<OpenContain>, newRider: Option<Obj>) {
    if w.isExact() {
        // All on its list are ordered off, and so is the new one, who stands on it already: he is put beside it too, and then he sits on it.
        let bike = owner(w, this);
        return order(w, bike, |w, ai| AIUpdateInterface::aiEvacuateInstantly(w, ai, true, CommandSourceType::CMD_FROM_AI));
    }
    let old: Vec<Obj> = w[this].m_containList.iter().copied().filter(|rider| Some(*rider) != newRider).collect();
    for rider in old {
        OpenContain::markAllPassengersDetected(w, this);
        ExitInterface::exitObjectViaDoor(w, this.up(), rider, ExitDoorType::DOOR_1)
    }
}
/// One has the rank of the other, and that one begins anew.
fn handOverRank(w: &mut Now, from: Obj, to: Obj) {
    let level = w[from].m_experienceTracker.m_currentLevel;
    ExperienceTracker::setVeterancyLevelUnseen(w, to, level);
    ExperienceTracker_setExperienceAndLevel(w, from, 0)
}

/// Of ActiveBody::attemptDamage DAMAGE_KILLPILOT: it doesn't actually damage the unit, but it does kill its pilot.
pub(crate) fn killPilot(w: &mut Now, vehicle: Obj, killer: Option<Obj>) {
    let score = |w: &mut Now, victim: Obj| {
        if let Some(killer) = killer {
            Object_scoreTheKill(w, killer, victim)
        }
    };
    // Handle special case for combat bike. We actually will kill the bike by forcing the rider to leave the bike. That way the bike will automatically scuttle and be unusable.
    if let Some(contain) = w[vehicle].m_contain.filter(|contain| Contain::isRiderChangeContain(w, *contain)) {
        if w[vehicle].m_ai.is_some_and(|ai| AIUpdateInterface::isMoving(w, ai)) {
            // Bike is moving, so just blow it up instead.
            score(w, vehicle);
            Object_kill(w, vehicle)
        } else if let Some(rider) = Contain::getContainedItemsList(w, contain).first().copied() {
            // Removing the rider will scuttle the bike. Kill the rider.
            throwOut(w, contain, None);
            score(w, rider);
            Object_kill(w, rider)
        }
        return;
    }
    // Make it unmanned, so units can easily check the ability to "take control of it"
    Object_setDisabledUntil(w, vehicle, DisabledType::DISABLED_UNMANNED, object::FOREVER);
    GameLogic_deselectObject(w, vehicle);
    if !RTS::GENERALS() {
        AIUpdateInterface_aiIdle(w, vehicle, CommandSourceType::CMD_FROM_AI)
    }
    // Convert it to the neutral team so it renders gray giving visual representation that it is unmanned.
    let nobodys = w[w.the::<PlayerList>().getNthPlayer(0)].m_defaultTeam;
    Object_setTeam(w, vehicle, nobodys)
}
