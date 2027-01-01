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

//! Translated to Rust and changed: DefectorSpecialPower.cpp and DefectorSpecialPower.h: talks an enemy over.

use crate::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct DefectorSpecialPower : SpecialPowerModule, version 1 {

    }
}
class!(DefectorSpecialPower = classes::DEFECTOR_SPECIAL_POWER, shared, is SpecialPowerModule BehaviorModule);

impl DefectorSpecialPower {
    pub const MODULE: ModuleClass = ModuleClass {
        specialPower: Some(&SpecialPowerModuleInterface {
            // only allowed at objects
            doSpecialPowerAtLocation: |_, _, _, _, _| {},
            doSpecialPowerAtObject: |w, this, obj, commandOptions| {
                let Some((_, player)) = SpecialPowerModule::who(w, this).filter(|(me, _)| !w[*me].isDisabled()) else { return };
                SpecialPowerModule::doSpecialPowerAtObject(w, this, obj, commandOptions);
                let time = SpecialPowerModule::getSpecialPowerTemplate(w, this).map_or(0, |power| power.m_detectionTime);
                let team = w[player].m_defaultTeam;
                Object::defect(w, obj, team, time)
            },
            ..SpecialPowerModule::SPECIAL_POWER
        }),
        ..ModuleClass::of::<Self>()
    };
}
