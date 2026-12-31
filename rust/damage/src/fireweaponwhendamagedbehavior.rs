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

//! Translated to Rust and changed: of FireWeaponWhenDamagedBehavior.cpp and FireWeaponWhenDamagedBehavior.h what a module has and what the original saves of it.

use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct FireWeaponWhenDamagedBehavior : UpdateModule, state {
        m_upgradeMux: UpgradeMux, state;
        m_reactionWeaponPristine: Option<Idx<Weapon>>, state;
        m_reactionWeaponDamaged: Option<Idx<Weapon>>, state;
        m_reactionWeaponReallyDamaged: Option<Idx<Weapon>>, state;
        m_reactionWeaponRubble: Option<Idx<Weapon>>, state;
        m_continuousWeaponPristine: Option<Idx<Weapon>>, state;
        m_continuousWeaponDamaged: Option<Idx<Weapon>>, state;
        m_continuousWeaponReallyDamaged: Option<Idx<Weapon>>, state;
        m_continuousWeaponRubble: Option<Idx<Weapon>>, state;
    }
}
class!(FireWeaponWhenDamagedBehavior = classes::FIRE_WEAPON_WHEN_DAMAGED_BEHAVIOR, private, is UpdateModule BehaviorModule);
// XFER 1

impl FireWeaponWhenDamagedBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|_, _| notYet("FireWeaponWhenDamagedBehavior.FireWeaponWhenDamagedBehavior")),
        update: Some(|_, _| later("FireWeaponWhenDamagedBehavior.update")),
        onDamage: Some(|_, _, _| notYet("FireWeaponWhenDamagedBehavior.onDamage")),
        upgradeImplementation: Some(|_, _| notYet("FireWeaponWhenDamagedBehavior.upgradeImplementation")),
        ..ModuleClass::unsaved::<Self>()
    };
}
