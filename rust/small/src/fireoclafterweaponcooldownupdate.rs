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

//! Translated to Rust and changed: of FireOCLAfterWeaponCooldownUpdate.cpp and FireOCLAfterWeaponCooldownUpdate.h what a module has and what the original saves of it.

use fields::fields;
use object::*;

fields! {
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
        constructor: Some(|_, _| notYet("FireOCLAfterWeaponCooldownUpdate.FireOCLAfterWeaponCooldownUpdate")),
        update: Some(|_, _| later("FireOCLAfterWeaponCooldownUpdate.update")),
        ..ModuleClass::of::<Self>()
    };
}
