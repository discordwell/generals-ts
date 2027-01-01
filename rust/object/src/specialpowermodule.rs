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

//! Translated to Rust and changed: of SpecialPowerModule.cpp and SpecialPowerModule.h when a special power is ready, and what the classes derived from it do each in their own way. What happens when it is used stands in the
//! crate `powers`.

use crate::*;
use enums::{ObjectStatusTypes, WaypointID};
use fields::fields;
use math::basetype::{Coord3D, RTS};

/// Of a power that nobody has turned
pub const INVALID_ANGLE: Real = -100.0;

fields! {
    #[derive(Clone)]
    pub struct SpecialPowerModule : BehaviorModule, version 1 {
        /// on this frame, this special power is available
        m_availableOnFrame: u32, save;
        /// Reference count of sources pausing me
        m_pausedCount: i32, save;
        m_pausedOnFrame: u32, save;
        m_pausedPercent: Real, save;
    }
}
class!(SpecialPowerModule = classes::SPECIAL_POWER_MODULE, shared, open, is BehaviorModule);

const PERCENT_WHILE_PAUSED: Real = 0.99999;

fn specialPowerClass(w: &W, this: Idx<SpecialPowerModule>) -> &'static SpecialPowerModuleInterface {
    w.the::<ModuleClasses>().get(this.class()).specialPower.unwrap_or_else(|| panic!("{this:?} is no special power"))
}
virtuals! {
    /// Of SpecialPowerModuleInterface what the classes do each in their own way. What is the same for all are functions of `SpecialPowerModule`.
    pub struct SpecialPowerModuleInterface by specialPowerClass;
    fn doSpecialPower(w: &mut Now, this: Idx<SpecialPowerModule>, commandOptions: u32);
    fn doSpecialPowerAtObject(w: &mut Now, this: Idx<SpecialPowerModule>, obj: Obj, commandOptions: u32);
    fn doSpecialPowerAtLocation(w: &mut Now, this: Idx<SpecialPowerModule>, loc: &Coord3D, angle: Real, commandOptions: u32);
    fn doSpecialPowerUsingWaypoints(w: &mut Now, this: Idx<SpecialPowerModule>, way: WaypointID, commandOptions: u32);
    /// The general has purchased this power, or the building that has it is finished.
    fn onSpecialPowerCreation(w: &mut Now, this: Idx<SpecialPowerModule>);
    /// If the special power launches a construction site, we need to know the final product for placement purposes.
    fn getReferenceThingTemplate(w: &W, this: Idx<SpecialPowerModule>) -> ThingTemplateRef;
}

impl SpecialPowerModule {
    /// What a class does not say itself when its rows are made: `constructor` of `SpecialPowerModule::MODULE`.
    pub fn construct(w: &mut Now, this: Idx<SpecialPowerModule>) {
        // if we're pre-built, start counting down. A sharedNSync special only startPowerRecharges when first scienced or when executed, since a new module with same SPTemplates may construct at any time.
        let isBuilt = w.owner::<_, Object>(this).is_some_and(|me| !w[me].m_status.test(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION));
        if isBuilt && Self::getSpecialPowerTemplate(w, this).is_some_and(|it| !it.m_sharedNSync) {
            Self::startPowerRecharge(w, this)
        }
        // Some Special powers need to be activated by an Upgrade, so prevent the timer from going until then
        if data::<SpecialPowerModuleData>(w, this).m_startsPaused {
            Self::pauseCountdown(w, this, true)
        }
    }

    pub fn getSpecialPowerTemplate<'a>(w: &W<'a>, this: Idx<SpecialPowerModule>) -> Option<&'a SpecialPowerTemplate> {
        let template = data::<SpecialPowerModuleData>(w, this).m_specialPowerTemplate;
        template.is_some().then(|| &rules(w).TheSpecialPowerStore[template])
    }
    /// The frame in which it is ready. A power that is shared between all of a player's command centers has it from the player.
    fn readyFrame(w: &W, this: Idx<SpecialPowerModule>) -> u32 {
        let shared = Self::getSpecialPowerTemplate(w, this).filter(|it| it.m_sharedNSync);
        let shared = shared.zip(w.owner::<_, Object>(this)).and_then(|(power, me)| Player_getSpecialPowerReadyFrame(w, me, power));
        shared.unwrap_or(w[this].m_availableOnFrame)
    }
    /// By the pro rules its owner may not use it. A closed fault: until the building is finished 0 stands for the frame in which its power is ready.
    fn isForbidden(w: &W, this: Idx<SpecialPowerModule>) -> bool {
        let Some(me) = w.owner::<_, Object>(this) else { return false };
        isPowerForbidden(w, me, data::<SpecialPowerModuleData>(w, this).m_specialPowerTemplate)
            || w.isOptimized() && w[me].m_status.test(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION)
    }
    /// Is this special power ready to use
    pub fn isReady(w: &W, this: Idx<SpecialPowerModule>) -> bool {
        let isShared = || Self::getSpecialPowerTemplate(w, this).is_some_and(|it| it.m_sharedNSync);
        !Self::isForbidden(w, this) && (w[this].m_pausedCount == 0 || isShared()) && w.getFrame() >= Self::readyFrame(w, this)
    }
    /// Get the percentage ready a special power is to use: 1 is ready now, 0.5 is 50% ready
    pub fn getPercentReady(w: &W, this: Idx<SpecialPowerModule>) -> Real {
        let it = &w[this];
        if Self::isForbidden(w, this) {
            return 0.0;
        }
        if it.m_pausedCount > 0 && it.m_pausedPercent == 1.0 && !RTS::GENERALS() {
            return PERCENT_WHILE_PAUSED; // Don't consider it ready if paused.
        }
        if Self::isReady(w, this) {
            return 1.0;
        }
        if it.m_pausedCount > 0 {
            return it.m_pausedPercent;
        }
        let Some(power) = Self::getSpecialPowerTemplate(w, this) else { return 0.0 };
        1.0 - Self::readyFrame(w, this).wrapping_sub(w.getFrame()) as Real / power.m_reloadTime as Real
    }
    /// The same for the windows: as long as it is paused, the frame goes away from us.
    pub fn getReadyFrame(w: &W, this: Idx<SpecialPowerModule>) -> u32 {
        if Self::isForbidden(w, this) {
            return u32::MAX;
        }
        let (it, isShared) = (&w[this], Self::getSpecialPowerTemplate(w, this).is_some_and(|it| it.m_sharedNSync));
        let isPaused = it.m_pausedCount > 0 || w.owner::<_, Object>(this).is_some_and(|me| w[me].isDisabled());
        if isPaused && !isShared { it.m_availableOnFrame.wrapping_add(w.getFrame().wrapping_sub(it.m_pausedOnFrame)) } else { Self::readyFrame(w, this) }
    }
    pub fn setReadyFrame(w: &mut Now, this: Idx<SpecialPowerModule>, frame: u32) {
        let now = w.getFrame();
        w[this].m_availableOnFrame = frame;
        // If a script should change the ready frame, we need to update the paused frame. This value isn't used directly to determine if paused or not... it uses m_pausedCount.
        if !RTS::GENERALS() {
            w[this].m_pausedOnFrame = now
        }
    }
    /// Nobody may use it: its object is disabled, or not finished yet.
    pub fn isLocked(w: &W, this: Idx<SpecialPowerModule>) -> bool {
        Self::isForbidden(w, this) || w.owner::<_, Object>(this).is_some_and(|me| w[me].isDisabled())
    }
    /// A special power has been used: start recharging
    pub fn startPowerRecharge(w: &mut Now, this: Idx<SpecialPowerModule>) {
        let (Some(power), Some(me)) = (Self::getSpecialPowerTemplate(w, this), w.owner::<_, Object>(this)) else { return };
        // Here, we make sure that general specials work as one between command centers
        if power.m_sharedNSync {
            Player_resetOrStartSpecialPowerReadyFrame(w, me, power)
        } else if w[me].m_team.is_some() {
            w[this].m_availableOnFrame = w.getFrame().wrapping_add(power.m_reloadTime)
        }
    }
    /// The same when it has been used. In the original whoever asks whether a power is ready starts the clock that command centers share (getOrStartSpecialPowerReadyFrame). Here a question changes nothing, so the use does it.
    pub fn rechargeAfterUse(w: &mut Now, this: Idx<SpecialPowerModule>) {
        if let (Some(power), Some(me)) = (Self::getSpecialPowerTemplate(w, this), w.owner::<_, Object>(this))
            && power.m_sharedNSync
            && Player_getSpecialPowerReadyFrame(w, me, power).is_none()
        {
            Player_resetOrStartSpecialPowerReadyFrame(w, me, power)
        }
        Self::startPowerRecharge(w, this)
    }
    pub fn pauseCountdown(w: &mut Now, this: Idx<SpecialPowerModule>, pause: bool) {
        let (now, count) = (w.getFrame(), w[this].m_pausedCount);
        if pause {
            if count == 0 {
                // Only record this with the first pausing, otherwise upon final unpausing you would get credited the time between pauses as time served.
                w[this].m_pausedOnFrame = now;
                w[this].m_pausedPercent = Self::getPercentReady(w, this)
            }
            w[this].m_pausedCount += 1
        } else if count > 0 {
            // Only if I am in fact paused, so multiple unpauses don't break. And only update the ready time if we are fully unpaused now.
            let it = &mut w[this];
            it.m_pausedCount -= 1;
            if it.m_pausedCount == 0 {
                it.m_availableOnFrame = it.m_availableOnFrame.wrapping_add(now - it.m_pausedOnFrame)
            }
        }
    }
}
