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

//! Translated to Rust and changed: FXListDie.cpp: what is seen when somebody dies.

use crate::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct FXListDie : DieModule, version 1 {
        m_upgradeMux: UpgradeMux, state;
    }
}
class!(FXListDie = classes::FX_LIST_DIE, private, is DieModule BehaviorModule);

impl FXListDie {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<FXListDieModuleData>(w, this);
            let me = own::<Self>(this);
            if data.m_initiallyActive {
                giveSelfUpgrade(w, this);
                w[me].m_upgradeMux.m_upgradeExecuted = true
            }
        }),
        upgradeMux: Some(upgradeMux!(FXListDie, FXListDieModuleData)),
        onDie: Some(Self::onDie),
        ..ModuleClass::of::<Self>()
    };

    fn onDie(w: &mut Now, this: Idx<BehaviorModule>, damageInfo: &DamageInfo) {
        let Some(obj) = whoDies(w, this, damageInfo) else { return };
        let d = data::<FXListDieModuleData>(w, this);
        if !w[own::<Self>(this)].m_upgradeMux.m_upgradeExecuted || isInConflict(w, obj, &d.m_upgradeMuxData) {
            return;
        }
        if d.m_orientToObject {
            effectOn(&mut w.be(obj), d.m_defaultDeathFX, obj)
        } else {
            let pos = *w[obj].getPosition();
            effectAt(&mut w.be(obj), d.m_defaultDeathFX, &pos)
        }
    }
}
