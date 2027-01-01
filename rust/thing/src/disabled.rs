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

//! Translated to Rust and changed: of Object.cpp what cannot act, why and until when.

use bitflags::{DisabledMaskType, WeaponSetFlags};
use enums::*;
use math::basetype::RTS;
use members::members;
use object::*;

const FOREVER: u32 = 0x3fff_ffff;
const NEVER: u32 = 0;
/// These four sound and look alike.
const POWERLESS: [DisabledType; 4] =
    [DisabledType::DISABLED_UNDERPOWERED, DisabledType::DISABLED_EMP, DisabledType::DISABLED_SUBDUED, DisabledType::DISABLED_HACKED];

#[members(Disabled)]
impl Object {
    pub fn setDisabledUntil(w: &mut Now, this: Obj, kind: DisabledType, frame: u32) {
        if kind.0 < 0 || kind.0 as usize >= DISABLED_COUNT {
            return;
        }
        let edgeCase = !w[this].m_disabledMask.any();
        if w[this].m_disabledTillFrame[kind.0 as usize] != frame {
            // an edge-test for disabledness, for type. This INCREMENTS m_pauseCount. srj sez: HELD nevers disables special powers.
            if kind != DisabledType::DISABLED_HELD && !w[this].isDisabledByType(kind) {
                Self::pauseAllSpecialPowers(w, this, true)
            }
            let (isDisabled, before) = (frame > w.getFrame(), w[this].m_disabledMask);
            w[this].m_disabledTillFrame[kind.0 as usize] = frame;
            w[this].m_disabledMask.set(kind, isDisabled);
            noteDisabled(w, this);
            Self::endTurns(w, this, before);
            if let Some(rider) = Self::friend_getRider(w, this) {
                Self::setDisabledUntil(w, rider, kind, frame)
            }
            if !RTS::GENERALS() && Self::isKindOf(w, this, KindOfType::KINDOF_SPAWNS_ARE_THE_WEAPONS) {
                SpawnBehavior_orderSlavesDisabledUntil(w, this, kind, frame)
            }
        }
        if kind == DisabledType::DISABLED_UNMANNED && !Self::isKindOf(w, this, KindOfType::KINDOF_DRONE) {
            Self::losePilot(w, this)
        }
        // This will only be called if we were NOT disabled before coming into this function.
        if edgeCase {
            Self::onDisabledEdge(w, this, true)
        }
    }
    pub fn setDisabled(w: &mut Now, this: Obj, kind: DisabledType) {
        Self::setDisabledUntil(w, this, kind, FOREVER)
    }
    fn losePilot(w: &mut Now, this: Obj) {
        // strange but true: If I am a carbomb, my driver actually has a dead-man's trigger for my dynamite... If he gets sniped, I blow up! Wheeee!
        let template = Self::getTemplate(w, this);
        let set = template.findWeaponTemplateSet(WeaponSetFlags::bit(WeaponSetType::WEAPONSET_CARBOMB.0));
        if set.is_some_and(|set| template.m_weaponTemplateSets[set as usize].m_types.test(WeaponSetType::WEAPONSET_CARBOMB)) {
            let sniper = Self::getActiveBody(w, this).and_then(|body| w.findObjectByID(w[body].m_lastDamageInfo.in_.m_sourceID));
            if let Some(sniper) = sniper {
                Object_scoreTheKill(w, sniper, this)
            }
            Object_kill(w, this)
        } else {
            // This vehicle's pilot has been sniped, so we want to clear the veterancy rating (if any). Not only that, but it also loses any healing bonuses it may have earned in its prior life
            ExperienceTracker_setExperienceAndLevel(w, this, 0);
            AutoHealBehavior_undoUpgrade(w, this)
        }
    }

    pub fn clearDisabled(w: &mut Now, this: Obj, kind: DisabledType) -> bool {
        if kind.0 < 0 || kind.0 as usize >= DISABLED_COUNT || !w[this].isDisabledByType(kind) {
            return false;
        }
        // an edge-test for disabledness, for type. This DECREMENTS m_pauseCount
        if kind != DisabledType::DISABLED_HELD {
            Self::pauseAllSpecialPowers(w, this, false)
        }
        // We explicitly pass stuff in up in the set, so we need to turn it off if it is a forever type
        if w[this].m_disabledTillFrame[kind.0 as usize] == FOREVER
            && let Some(rider) = Self::friend_getRider(w, this)
        {
            Self::clearDisabled(w, rider, kind);
        }
        if !RTS::GENERALS() && Self::isKindOf(w, this, KindOfType::KINDOF_SPAWNS_ARE_THE_WEAPONS) {
            SpawnBehavior_orderSlavesToClearDisabled(w, this, kind)
        }
        w[this].m_disabledTillFrame[kind.0 as usize] = NEVER;
        w[this].m_disabledMask.set(kind, false);
        let isMoreThanOne = w[this].m_disabledMask.any();
        Self::checkDisabledStatus(w, this); // in case we just edged
        // if we're no longer disabled by anything, then call the edge function. A closed fault: of two that end in the same step each did, and the building's power and radar came back twice.
        if !w[this].m_disabledMask.any() && !(isMoreThanOne && w.repairs() >= 7) {
            Self::onDisabledEdge(w, this, false)
        }
        true
    }
    /// Whatever is over by now
    pub fn checkDisabledStatus(w: &mut Now, this: Obj) {
        for i in 0..DISABLED_COUNT {
            let kind = DisabledType(i as i32);
            if w[this].isDisabledByType(kind) && w.getFrame() >= w[this].m_disabledTillFrame[i] {
                Self::clearDisabled(w, this, kind);
            }
        }
    }
    /// `before`: in which ways it was disabled before
    fn endTurns(w: &mut Now, this: Obj, before: DisabledMaskType) {
        if w.isExact() {
            return;
        }
        for module in w[this].m_behaviors.clone().iter() {
            let class = moduleClass(w, *module);
            if let Some(onTurnsEnd) = class.onTurnsEnd
                && class.hasTurns(w, *module, before)
                && !class.hasTurns(w, *module, w[this].m_disabledMask)
            {
                onTurnsEnd(&mut w.be(this), *module)
            }
        }
    }
    fn onDisabledEdge(w: &mut Now, this: Obj, becomingDisabled: bool) {
        // rip through the behavior modules and call the onDisabledEdge for any modules that care
        for module in w[this].m_behaviors.clone().iter() {
            if let Some(onDisabledEdge) = moduleClass(w, *module).onDisabledEdge {
                onDisabledEdge(&mut w.be(this), *module, becomingDisabled)
            }
        }
        Player_onDisabledEdge(w, this, becomingDisabled)
    }
    fn pauseAllSpecialPowers(w: &mut Now, this: Obj, disabling: bool) {
        for module in w[this].m_behaviors.clone().iter() {
            if let Some(power) = w.down::<_, SpecialPowerModule>(*module) {
                SpecialPowerModule::pauseCountdown(w, power, disabling)
            }
        }
    }
    /// OverlordContain and HelixContain have somebody who rides on them.
    fn friend_getRider(w: &W, this: Obj) -> Option<Obj> {
        w[this].m_contain.and_then(|contain| ContainModuleInterface::friend_getRider(w, contain))
    }
}
/// Whether two sets of these four have one in common: for whoever lets it be heard and seen
pub fn isPowerless(mask: DisabledMaskType) -> bool {
    mask.testForAny(DisabledMaskType::of(POWERLESS))
}
