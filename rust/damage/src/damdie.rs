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

//! Translated to Rust and changed: DamDie.cpp: the dam breaks, and the water behind it begins to flow.

use crate::*;
use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct DamDie : DieModule, version 1 {

    }
}
class!(DamDie = classes::DAM_DIE, private, is DieModule BehaviorModule);

impl DamDie {
    pub const MODULE: ModuleClass = ModuleClass { onDie: Some(Self::onDie), ..ModuleClass::of::<Self>() };

    fn onDie(w: &mut Now, this: Idx<BehaviorModule>, damageInfo: &DamageInfo) {
        if whoDies(w, this, damageInfo).is_none() {
            return;
        }
        // enable all the water wave objects on the map
        let mut waves: Vec<Obj> = w.all::<Object>().filter(|it| Object::isKindOf(w, *it, KindOfType::KINDOF_WAVEGUIDE)).collect();
        waves.sort_by_key(|it| std::cmp::Reverse(w.number(*it)));
        for wave in waves {
            Object_clearDisabled(w, wave, DisabledType::DISABLED_DEFAULT);
        }
    }
}
