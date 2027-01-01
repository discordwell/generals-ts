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

//! Translated to Rust and changed: SpyVisionSpecialPower.cpp and SpyVisionSpecialPower.h: its player sees what an enemy sees. The more prisoners, the longer.

use crate::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct SpyVisionSpecialPower : SpecialPowerModule, version 1 {

    }
}
class!(SpyVisionSpecialPower = classes::SPY_VISION_SPECIAL_POWER, shared, is SpecialPowerModule BehaviorModule);

impl SpyVisionSpecialPower {
    pub const MODULE: ModuleClass = ModuleClass {
        specialPower: Some(&SpecialPowerModuleInterface {
            doSpecialPower: |w, this, commandOptions| {
                let Some(me) = w.owner::<_, Object>(this).filter(|me| !w[*me].isDisabled()) else { return };
                SpecialPowerModule::doSpecialPower(w, this, commandOptions);
                let data = data::<SpyVisionSpecialPowerModuleData>(w, this);
                let mut duration = data.m_baseDurationInFrames;
                if let Some(contain) = w[me].m_contain {
                    // for every captured unit we get a bonus, and cap at the max
                    let prisoners = ContainModuleInterface::getContainCount(w, contain);
                    duration = duration.wrapping_add(prisoners.wrapping_mul(data.m_bonusDurationPerCapturedInFrames)).min(data.m_maxDurationInFrames)
                }
                if let Some(update) = Object::findModule::<SpyVisionUpdate>(w, me) {
                    SpyVisionUpdate::activateSpyVision(w, update, duration)
                }
            },
            ..SpecialPowerModule::SPECIAL_POWER
        }),
        ..ModuleClass::of::<Self>()
    };
}
