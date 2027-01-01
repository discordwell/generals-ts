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

//! Translated to Rust and changed: SpecialPowerCreate.cpp and SpecialPowerCreate.h: a building's special powers begin to wait when it is finished.

use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct SpecialPowerCreate : CreateModule, version 1 {

    }
}
class!(SpecialPowerCreate = classes::SPECIAL_POWER_CREATE, private, is CreateModule BehaviorModule);

impl SpecialPowerCreate {
    /// When a building is created, tell special powers to start counting down
    pub const MODULE: ModuleClass = ModuleClass {
        onBuildComplete: Some(|w, this| {
            if !std::mem::take(&mut w[own::<Self>(this)].m_needToRunOnBuildComplete) {
                return;
            }
            let Some(me) = w.owner::<_, Object>(this) else { return };
            for module in w[me].m_behaviors.clone().iter().copied() {
                if moduleClass(w, module).specialPower.is_some() {
                    SpecialPowerModuleInterface::onSpecialPowerCreation(&mut w.be(me), module.cast())
                }
            }
        }),
        ..ModuleClass::of::<Self>()
    };
}
