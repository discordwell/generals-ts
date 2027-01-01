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

//! Translated to Rust and changed: BaikonurLaunchPower.cpp and BaikonurLaunchPower.h: the gate of the rocket opens, or the rocket bursts somewhere.

use crate::*;
use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct BaikonurLaunchPower : SpecialPowerModule, version 1 {

    }
}
class!(BaikonurLaunchPower = classes::BAIKONUR_LAUNCH_POWER, shared, is SpecialPowerModule BehaviorModule);

impl BaikonurLaunchPower {
    pub const MODULE: ModuleClass = ModuleClass { specialPower: Some(&Self::SPECIAL_POWER), ..ModuleClass::of::<Self>() };
    const SPECIAL_POWER: SpecialPowerModuleInterface = SpecialPowerModuleInterface {
        doSpecialPower: |w, this, commandOptions| {
            let Some(me) = w.owner::<_, Object>(this).filter(|me| !w[*me].isDisabled()) else { return };
            SpecialPowerModule::doSpecialPower(w, this, commandOptions);
            w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_DOOR_1_OPENING, true)
        },
        doSpecialPowerAtLocation: |w, this, loc, angle, commandOptions| {
            let Some(me) = w.owner::<_, Object>(this).filter(|me| !w[*me].isDisabled()) else { return };
            SpecialPowerModule::doSpecialPowerAtLocation(w, this, loc, angle, commandOptions);
            // Create the detonation
            let what = findTemplate(w, &data::<BaikonurLaunchPowerModuleData>(w, this).m_detonationObject);
            if what.is_some() {
                let team = w[me].m_team;
                let detonation = TheThingFactory_newObject(w, what, team);
                setPosition(&mut w.be(detonation), loc)
            }
        },
        ..SpecialPowerModule::SPECIAL_POWER
    };
}
