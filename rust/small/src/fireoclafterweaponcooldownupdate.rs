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

//! Translated to Rust and changed: FireOCLAfterWeaponCooldownUpdate.cpp and its head: follows the firing of the object. When it stops and all the conditions are met, it creates the specified OCL: the fire that a dragon tank leaves where it has swept.

use bitflags::UpgradeMaskType;
use fields::fields;
use math::real::toInt;
use object::*;
use players::*;
use text::AsciiString;

fields! {
    /// Of UpgradeMux only the conditions are used: this module does not say that it is an upgrade, so nobody ever gives it one, in the original either.
    #[derive(Clone)]
    pub struct FireOCLAfterWeaponCooldownUpdate : UpdateModule, version 1 {
        m_upgradeMux: UpgradeMux, save(snapshot);
        m_valid: bool, save;
        m_consecutiveShots: u32, save;
        m_startFrame: u32, save;
    }
}
class!(FireOCLAfterWeaponCooldownUpdate = classes::FIRE_OCL_AFTER_WEAPON_COOLDOWN_UPDATE, private, is UpdateModule BehaviorModule);

impl FireOCLAfterWeaponCooldownUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|w, this| {
            Self::update(w, this.cast());
            UPDATE_SLEEP_NONE
        }),
        ..ModuleClass::of::<Self>()
    };

    fn update(w: &mut W, this: Mine<Self>) {
        let (me, d, now) = (w.me().idx(), data::<FireOCLAfterWeaponCooldownUpdateModuleData>(w, this.idx()), w.getFrame());
        // Not the right weapon slot -- it's possible we switched weapons in which case it's possible to fire the OCL. No weapon selected -- possible to switch off weapons, possible to have just finished firing our weapon.
        let weapon = w[me].getCurrentWeapon().filter(|weapon| w[*weapon].m_wslot == d.m_weaponSlot);
        // Can't use this period if this object doesn't have any of the upgrades
        let isAllowed = Self::testUpgradeConditions(w, &d.m_upgradeMuxData, Object::upgradesThatCount(w, me));
        let validThisFrame = weapon.is_some() && isAllowed;
        let hasShotEnough = d.m_minShotsRequired <= w[this].m_consecutiveShots;
        if let Some(weapon) = weapon.filter(|_| isAllowed) {
            if w[weapon].m_lastFireFrame == now.wrapping_sub(1) {
                w[this].m_consecutiveShots += 1;
                // Our first shot -- so record the frame number so we can easily calculate the time we've been firing!
                if w[this].m_consecutiveShots == 1 {
                    w[this].m_startFrame = now
                }
            } else if w[weapon].m_whenWeCanFireAgain < now && hasShotEnough {
                // Means we could have shot but didn't!
                Self::fireOCL(w, this, d)
            }
        } else if weapon.is_none() && w[me].m_weaponSet.getWeaponInWeaponSlot(d.m_weaponSlot).is_some() && hasShotEnough {
            // We've stopped being valid -- which means we may have stopped firing our weapon: we switched weapons! Fire OCL!
            Self::fireOCL(w, this, d)
        }
        if validThisFrame != w[this].m_valid {
            // There has been a validity change, so reset all values!
            w[this].m_valid = validThisFrame;
            Self::resetStats(w, this)
        }
    }
    /// UpgradeMux::testUpgradeConditions: without a name this *upgrade* is relying only on not having conflicts.
    fn testUpgradeConditions(w: &W, data: &UpgradeMuxData, keyMask: UpgradeMaskType) -> bool {
        let mask = |names: &[AsciiString]| {
            let mut mask = UpgradeMaskType::default();
            names.iter().filter_map(|name| findUpgrade(w, name)).for_each(|(_, it)| mask.set_BitFlags(it.m_upgradeMask));
            mask
        };
        let activation = mask(&data.m_activationUpgradeNames);
        let isTriggered = if data.m_requiresAllTriggers { keyMask.testForAll(activation) } else { keyMask.testForAny(activation) };
        !keyMask.testForAny(mask(&data.m_conflictingUpgradeNames)) && (!activation.any() || isTriggered)
    }
    fn resetStats(w: &mut W, this: Mine<Self>) {
        (w[this].m_consecutiveShots, w[this].m_startFrame) = (0, 0)
    }
    fn fireOCL(w: &mut W, this: Mine<Self>, d: &FireOCLAfterWeaponCooldownUpdateModuleData) {
        let me = w.me().idx();
        // Calculate the lifetime of the OCL.
        let steps = stepsPerSecond(w) as Real;
        let seconds = w.getFrame().wrapping_sub(w[this].m_startFrame) as Real * (1.0 / steps) * (d.m_oclLifetimePerSecond as Real * 0.001);
        let oclFrames = (toInt(seconds * steps) as u32).min(d.m_oclMaxFrames);
        let ocl = d.m_ocl;
        w.then(rank::MAKE, me, move |w| {
            damage::createForObject(w, ocl, me, Some(me), oclFrames);
        });
        Self::resetStats(w, this)
    }
}
