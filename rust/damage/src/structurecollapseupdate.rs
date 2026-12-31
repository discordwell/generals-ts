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

//! Translated to Rust and changed: of StructureCollapseUpdate.cpp and StructureCollapseUpdate.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct StructureCollapseUpdate : UpdateModule, version 1 {
        m_collapseFrame: u32, save;
        m_burstFrame: u32, save;
        m_collapseState: StructureCollapseUpdate_StructureCollapseStateType = StructureCollapseUpdate_StructureCollapseStateType::COLLAPSESTATE_STANDING, save;
        m_collapseVelocity: Real, save;
        m_currentHeight: Real, save;
    }
}
class!(StructureCollapseUpdate = classes::STRUCTURE_COLLAPSE_UPDATE, private, is UpdateModule BehaviorModule);

impl StructureCollapseUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|_, _| notYet("StructureCollapseUpdate.StructureCollapseUpdate")),
        update: Some(|_, _| later("StructureCollapseUpdate.update")),
        onDie: Some(|_, _, _| notYet("StructureCollapseUpdate.onDie")),
        ..ModuleClass::of::<Self>()
    };
}
