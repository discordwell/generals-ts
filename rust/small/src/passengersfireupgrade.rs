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

//! Translated to Rust and changed: PassengersFireUpgrade.cpp and PassengersFireUpgrade.h: those who sit inside may shoot out of it.

use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct PassengersFireUpgrade : UpgradeModule, version 1 {

    }
}
class!(PassengersFireUpgrade = classes::PASSENGERS_FIRE_UPGRADE, private, is UpgradeModule BehaviorModule);

impl PassengersFireUpgrade {
    pub const MODULE: ModuleClass = ModuleClass {
        upgradeImplementation: Some(|w, _| {
            if let Some(contain) = w[w.me()].m_contain {
                w[contain].m_passengerAllowedToFire = true
            }
        }),
        ..ModuleClass::of::<Self>()
    };
}
