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

//! Translated to Rust and changed: of CrateCollide.cpp and CrateCollide.h what a module has and what the original saves of it.

use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct CrateCollide : CollideModule, version 1 {

    }
}
class!(CrateCollide = classes::CRATE_COLLIDE, private, open, is CollideModule BehaviorModule);

impl CrateCollide {
    pub const MODULE: ModuleClass = ModuleClass { onCollide: Some(|_, _, _, _, _| notYet("CrateCollide.onCollide")), ..ModuleClass::of::<Self>() };
}
