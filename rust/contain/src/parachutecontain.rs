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

//! Translated to Rust and changed: of ParachuteContain.cpp and ParachuteContain.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct ParachuteContain : OpenContain, version 1 {
        m_pitch: Real, save;
        m_roll: Real, save;
        m_pitchRate: Real, save;
        m_rollRate: Real, save;
        m_startZ: Real = 1e10, save;
        m_isLandingOverrideSet: bool, save;
        m_landingOverride: Coord3D, save;
        m_riderAttachBone: Coord3D, save;
        m_riderSwayBone: Coord3D, save;
        m_paraAttachBone: Coord3D, save;
        m_paraSwayBone: Coord3D, save;
        m_riderAttachOffset: Coord3D, save;
        m_riderSwayOffset: Coord3D, save;
        m_paraAttachOffset: Coord3D, save;
        m_paraSwayOffset: Coord3D, save;
        m_needToUpdateRiderBones: bool = true, save;
        m_needToUpdateParaBones: bool = true, save;
        m_opened: bool, save;
    }
}
class!(ParachuteContain = classes::PARACHUTE_CONTAIN, shared, is OpenContain UpdateModule BehaviorModule);

impl ParachuteContain {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<ParachuteContainModuleData>(w, this);
            let me = own::<Self>(this);
            let (pitchRate, rollRate) = (w.real(-data.m_pitchRateMax, data.m_pitchRateMax), w.real(-data.m_rollRateMax, data.m_rollRateMax));
            (w[me].m_pitchRate, w[me].m_rollRate) = (pitchRate, rollRate);
            let object = w.me();
            w[object].setStatus(ObjectStatusTypes::OBJECT_STATUS_PARACHUTING, true)
        }),
        update: Some(|_, _| later("ParachuteContain.update")),
        onDie: Some(|_, _, _| notYet("ParachuteContain.onDie")),
        onCollide: Some(|_, _, _, _, _| notYet("ParachuteContain.onCollide")),
        ..ModuleClass::of::<Self>()
    };
}
