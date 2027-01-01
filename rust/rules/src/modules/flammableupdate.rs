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

//! Translated to Rust and changed: of FlammableUpdate.cpp and FlammableUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct FlammableUpdateModuleData : UpdateModuleData {
        /// How long before I am ::Burned.  0 means never
        m_burnedDelay: u32, "BurnedDelay": INI::parseDurationUnsignedInt;
        /// How long I stay ::Aflame.  Independent of Burned. When aflame wears out is when I check to be normal or burned, so my model can change to burned while I am still aflame.
        m_aflameDuration: u32, "AflameDuration": INI::parseDurationUnsignedInt;
        /// While ::Aflame, I take damage this often.  If 0, never.
        m_aflameDamageDelay: u32, "AflameDamageDelay": INI::parseDurationUnsignedInt;
        m_aflameDamageAmount: i32, "AflameDamageAmount": INI::parseInt;
        m_burningSoundName: AsciiString, "BurningSoundName": INI::parseAsciiString;
        m_flameDamageLimitData: Real = 20.0, "FlameDamageLimit": INI::parseReal;
        m_flameDamageExpirationDelay: u32 = LOGICFRAMES_PER_SECOND as u32 * 2, "FlameDamageExpiration": INI::parseDurationUnsignedInt;
    }
}
module_data!(FlammableUpdateModuleData: UpdateModuleData);
