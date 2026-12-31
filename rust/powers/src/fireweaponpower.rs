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

//! Translated to Rust and changed: of FireWeaponPower.cpp and FireWeaponPower.h what a module has and what the original saves of it.

use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct FireWeaponPower : SpecialPowerModule, version 1 {

    }
}
class!(FireWeaponPower = classes::FIRE_WEAPON_POWER, private, is SpecialPowerModule BehaviorModule);

impl FireWeaponPower {
    pub const MODULE: ModuleClass = ModuleClass { loadPostProcess: Some(|_, _| notYet("FireWeaponPower.loadPostProcess")), ..ModuleClass::of::<Self>() };
}
