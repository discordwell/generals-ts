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

//! Translated to Rust and changed: HighlanderBody.cpp: whatever it gets, one hitpoint is left.

use crate::*;
use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct HighlanderBody : ActiveBody, version 1 {

    }
}
class!(HighlanderBody = classes::HIGHLANDER_BODY, shared, is ActiveBody BodyModule BehaviorModule);

impl HighlanderBody {
    pub const MODULE: ModuleClass = ModuleClass { ..ModuleClass::of::<Self>() };

    pub fn attemptDamage(w: &mut Now, obj: Obj, this: Idx<HighlanderBody>, damageInfo: &mut DamageInfo) {
        // Bind to one hitpoint remaining afterwards, unless it is Unresistable damage
        if damageInfo.in_.m_damageType != DamageType::DAMAGE_UNRESISTABLE {
            damageInfo.in_.m_amount = atMostAllButOne(w, this.up(), damageInfo.in_.m_amount)
        }
        ActiveBody::attemptDamage(w, obj, this.up(), damageInfo)
    }
}
/// What leaves one hitpoint
pub(crate) fn atMostAllButOne(w: &W, body: Idx<ActiveBody>, amount: Real) -> Real {
    let most = w[body].m_currentHealth - 1.0;
    if amount < most { amount } else { most }
}
