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

//! Translated to Rust and changed: SpecialAbility.cpp and SpecialAbility.h: a power of a unit that has to go somewhere and do something: SpecialAbilityUpdate does it.

use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct SpecialAbility : SpecialPowerModule, version 1 {

    }
}
class!(SpecialAbility = classes::SPECIAL_ABILITY, shared, is SpecialPowerModule BehaviorModule);

impl SpecialAbility {
    pub const MODULE: ModuleClass = ModuleClass { ..ModuleClass::of::<Self>() };
}
