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

//! Translated to Rust and changed: of ExperienceScalarUpgrade.cpp and ExperienceScalarUpgrade.h what a module has and what the original saves of it.

use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct ExperienceScalarUpgrade : UpgradeModule, version 1 {

    }
}
class!(ExperienceScalarUpgrade = classes::EXPERIENCE_SCALAR_UPGRADE, private, is UpgradeModule BehaviorModule);

impl ExperienceScalarUpgrade {
    pub const MODULE: ModuleClass =
        ModuleClass { upgradeImplementation: Some(|_, _| notYet("ExperienceScalarUpgrade.upgradeImplementation")), ..ModuleClass::of::<Self>() };
}
