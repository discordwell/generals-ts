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

//! Translated to Rust and changed: DestroyDie.cpp: whoever dies is gone at once.

use crate::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct DestroyDie : DieModule, version 1 {

    }
}
class!(DestroyDie = classes::DESTROY_DIE, private, is DieModule BehaviorModule);

impl DestroyDie {
    pub const MODULE: ModuleClass = ModuleClass {
        onDie: Some(|w, this, damageInfo| {
            if let Some(obj) = whoDies(w, this, damageInfo) {
                TheGameLogic_destroyObject(w, obj)
            }
        }),
        ..ModuleClass::of::<Self>()
    };
}
