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

//! Translated to Rust and changed: of LaserUpdate.cpp and LaserUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct LaserUpdateModuleData : BehaviorModuleData {
        /// Used for the muzzle flare while laser active.
        m_particleSystemName: AsciiString, "MuzzleParticleSystem": INI::parseAsciiString;
        /// Used for the target effect while laser active.
        m_targetParticleSystemName: AsciiString, "TargetParticleSystem": INI::parseAsciiString;
        /// If non-zero, length modifier when we used to have a target object and now don't
        m_punchThroughScalar: Real, "PunchThroughScalar": INI::parseReal;
        /// The bone of whoever fires that the beam comes from. Zero Hour has it in the weapon.
        m_parentFireBoneName: AsciiString, "ParentFireBoneName": INI::parseAsciiString;
        /// The C++ reads a text into this flag and then asks whether its first byte is 0. So it holds whenever the data names it, also with No.
        m_parentFireBoneOnTurret: AsciiString, "ParentFireBoneOnTurret": INI::parseAsciiString;
    }
}
module_data!(LaserUpdateModuleData: BehaviorModuleData);
