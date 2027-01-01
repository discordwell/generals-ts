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

//! Translated to Rust and changed: of CreateModule.cpp and CreateModule.h what a module has and what the original saves of it.

use crate::*;
use fields::fields;

fields! {
    #[derive(Clone)]
    pub struct CreateModule : BehaviorModule, version 1 {
        /// Prevent the multiple calling of onBuildComplete
        m_needToRunOnBuildComplete: bool = true, save;
    }
}
class!(CreateModule = classes::CREATE_MODULE, private, open, is BehaviorModule);

impl CreateModule {
    pub const MODULE: ModuleClass =
        ModuleClass { onBuildComplete: Some(|w, this| w[own::<Self>(this)].m_needToRunOnBuildComplete = false), ..ModuleClass::of::<Self>() };
}
