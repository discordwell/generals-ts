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

//! Translated to Rust and changed: LockWeaponCreate.cpp and LockWeaponCreate.h: locks the weapon choice to the slot specified on creation.

use enums::WeaponLockType;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct LockWeaponCreate : CreateModule, version 1 {

    }
}
class!(LockWeaponCreate = classes::LOCK_WEAPON_CREATE, private, is CreateModule BehaviorModule);

impl LockWeaponCreate {
    pub const MODULE: ModuleClass = ModuleClass {
        onBuildComplete: Some(|w, this| {
            w[own::<Self>(this)].m_needToRunOnBuildComplete = false;
            if let Some(me) = w.owner::<_, Object>(this) {
                let slot = data::<LockWeaponCreateModuleData>(w, this).m_slotToLock;
                w[me].m_weaponSet.setWeaponLock(slot, WeaponLockType::LOCKED_PERMANENTLY);
            }
        }),
        ..ModuleClass::of::<Self>()
    };
}
