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

//! Translated to Rust and changed: UnpauseSpecialPowerUpgrade.cpp and UnpauseSpecialPowerUpgrade.h: an upgrade that starts the timer on a Special Power module, so you can have them dependent on upgrades on the logic side.

use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct UnpauseSpecialPowerUpgrade : UpgradeModule, version 1 {

    }
}
class!(UnpauseSpecialPowerUpgrade = classes::UNPAUSE_SPECIAL_POWER_UPGRADE, private, is UpgradeModule BehaviorModule);

impl UnpauseSpecialPowerUpgrade {
    pub const MODULE: ModuleClass = ModuleClass {
        upgradeImplementation: Some(|w, this| {
            let which = data::<UnpauseSpecialPowerUpgradeModuleData>(w, this).m_specialPower;
            for module in w[w.me()].m_behaviors.clone().iter() {
                if let Some(power) = w.down::<_, SpecialPowerModule>(*module)
                    && data::<SpecialPowerModuleData>(w, power).m_specialPowerTemplate == which
                {
                    SpecialPowerModule::pauseCountdown(w, power, false)
                }
            }
        }),
        ..ModuleClass::of::<Self>()
    };
}
