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

//! Translated to Rust and changed: of FXListDie.cpp and FXListDie.h what a module has and what the original saves of it.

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
        onDie: Some(|_, _, _| notYet("FXListDie.onDie")),
        ..ModuleClass::of::<Self>()
    };
}
