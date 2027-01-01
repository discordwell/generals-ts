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

//! Translated to Rust and changed: SpecialPowerModule.cpp and SpecialPowerModule.h: when a special power is ready. What it does when it is used is not here yet.

use crate::*;
use enums::ObjectStatusTypes;
use fields::fields;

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

impl SpecialPowerModule {
    pub const MODULE: ModuleClass = ModuleClass { constructor: Some(|w, this| SpecialPowerModule::constructor(w, own(this))), ..ModuleClass::of::<Self>() };

    fn constructor(w: &mut Now, this: Idx<SpecialPowerModule>) {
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
    fn getReadyFrame(w: &W, this: Idx<SpecialPowerModule>) -> u32 {
        let shared = Self::getSpecialPowerTemplate(w, this).filter(|it| it.m_sharedNSync);
        let shared = shared.zip(w.owner::<_, Object>(this)).and_then(|(power, me)| Player_getSpecialPowerReadyFrame(w, me, power));
        shared.unwrap_or(w[this].m_availableOnFrame)
    }
    /// Until the building is finished 0 stands for the frame in which its power is ready: a fault of the original, closed in the reference too.
    fn isForbidden(w: &W, this: Idx<SpecialPowerModule>) -> bool {
        w.owner::<_, Object>(this).is_some_and(|me| w[me].m_status.test(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION))
    }
    /// Is this special power ready to use
    pub fn isReady(w: &W, this: Idx<SpecialPowerModule>) -> bool {
        let isShared = || Self::getSpecialPowerTemplate(w, this).is_some_and(|it| it.m_sharedNSync);
        !Self::isForbidden(w, this) && (w[this].m_pausedCount == 0 || isShared()) && w.getFrame() >= Self::getReadyFrame(w, this)
    }
    /// Get the percentage ready a special power is to use: 1 is ready now, 0.5 is 50% ready
    pub fn getPercentReady(w: &W, this: Idx<SpecialPowerModule>) -> Real {
        let it = &w[this];
        if Self::isForbidden(w, this) {
            return 0.0;
        }
        if it.m_pausedCount > 0 && it.m_pausedPercent == 1.0 {
            return PERCENT_WHILE_PAUSED; // Don't consider it ready if paused.
        }
        if Self::isReady(w, this) {
            return 1.0;
        }
        if it.m_pausedCount > 0 {
            return it.m_pausedPercent;
        }
        let Some(power) = Self::getSpecialPowerTemplate(w, this) else { return 0.0 };
        1.0 - Self::getReadyFrame(w, this).wrapping_sub(w.getFrame()) as Real / power.m_reloadTime as Real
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
