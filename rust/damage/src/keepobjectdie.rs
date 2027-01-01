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

//! Translated to Rust and changed: KeepObjectDie.cpp: what is left of who dies stays.

use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct KeepObjectDie : DieModule, version 1 {

    }
}
class!(KeepObjectDie = classes::KEEP_OBJECT_DIE, private, is DieModule BehaviorModule);

impl KeepObjectDie {
    /// It has this module only so that no other one takes it away.
    pub const MODULE: ModuleClass = ModuleClass { onDie: Some(|_, _, _| {}), ..ModuleClass::of::<Self>() };
}
