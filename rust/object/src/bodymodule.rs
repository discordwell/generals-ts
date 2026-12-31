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

//! Translated to Rust and changed: of BodyModule.cpp and BodyModule.h what a module has and what the original saves of it.

use crate::*;
use fields::fields;

fields! {
    #[derive(Clone)]
    pub struct BodyModule : BehaviorModule, version 1 {
        m_damageScalar: Real = 1.0, save;
    }
}
class!(BodyModule = classes::BODY_MODULE, shared, open, is BehaviorModule);

impl BodyModule {
    pub const MODULE: ModuleClass = ModuleClass { ..ModuleClass::of::<Self>() };
}
