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

//! Translated to Rust and changed: of TensileFormationUpdate.cpp and TensileFormationUpdate.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct TensileFormationUpdate_TensileLink, state {
        id: ObjectID = ObjectID::INVALID_ID, state;
        tensor: Coord3D, state;
    }
}

fields! {
    #[derive(Clone)]
    pub struct TensileFormationUpdate : UpdateModule, version 1 {
        m_enabled: bool, save;
        /// standard textile algorithm
        m_links: [TensileFormationUpdate_TensileLink; 4], state;
        m_inertia: Coord3D, state;
        m_linksInited: bool, state;
        m_life: u32, state;
        m_lowestSlideElevation: Real = 255.0, state;
    }
}
class!(TensileFormationUpdate = classes::TENSILE_FORMATION_UPDATE, private, is UpdateModule BehaviorModule);

impl TensileFormationUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<TensileFormationUpdateModuleData>(w, this);
            let me = own::<Self>(this);
            w[me].m_enabled = data.m_enabled;
            notYet("Pathfinder.createAWallFromMyFootprint")
        }),
        update: Some(|_, _| later("TensileFormationUpdate.update")),
        ..ModuleClass::of::<Self>()
    };
}
