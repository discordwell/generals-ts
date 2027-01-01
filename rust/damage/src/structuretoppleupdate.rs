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

//! Translated to Rust and changed: of StructureToppleUpdate.cpp and StructureToppleUpdate.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use math::basetype::Coord2D;
use math::basetype::Coord3D;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct StructureToppleUpdate : UpdateModule, version 1 {
        m_toppleFrame: u32, save;
        m_toppleDirection: Coord2D, save;
        m_toppleState: StructureToppleUpdate_StructureToppleStateType = StructureToppleUpdate_StructureToppleStateType::TOPPLESTATE_STANDING, save;
        m_toppleVelocity: Real, save;
        /// Need to give it a little nudge in the right direction
        m_accumulatedAngle: Real = 0.001, save;
        m_structuralIntegrity: Real, save;
        m_lastCrushedLocation: Real, save;
        /// An Int in the C++, which is compared with the frame as an UnsignedInt.
        m_nextBurstFrame: i32 = -1, save;
        m_delayBurstLocation: Coord3D, save;
        m_buildingHeight: Real, state;
    }
}
class!(StructureToppleUpdate = classes::STRUCTURE_TOPPLE_UPDATE, private, is UpdateModule BehaviorModule);

impl StructureToppleUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let me = own::<Self>(this);
            w[me].m_buildingHeight = w[w.me()].m_geometryInfo.getMaxHeightAbovePosition();
            constructAsleep(w, this, UPDATE_SLEEP_FOREVER)
        }),
        update: Some(|_, _| later("StructureToppleUpdate.update")),
        onDie: Some(|_, _, _| notYet("StructureToppleUpdate.onDie")),
        ..ModuleClass::of::<Self>()
    };
}
