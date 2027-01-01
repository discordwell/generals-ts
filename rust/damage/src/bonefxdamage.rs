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

//! Translated to Rust and changed: BoneFXDamage.cpp: it goes with BoneFXUpdate, and tells it in which state the building is.

use crate::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct BoneFXDamage : DamageModule, version 1 {

    }
}
class!(BoneFXDamage = classes::BONE_FX_DAMAGE, private, is DamageModule BehaviorModule);

impl BoneFXDamage {
    pub const MODULE: ModuleClass = ModuleClass {
        onBodyDamageStateChange: Some(|w, this, _, _, newState| {
            if let Some(me) = w.owner::<_, Object>(this) {
                BoneFXUpdate::changeBodyDamageState(w, me, newState)
            }
        }),
        ..ModuleClass::of::<Self>()
    };
}
