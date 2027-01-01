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

//! Translated to Rust and changed: of StickyBombUpdate.cpp and StickyBombUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct StickyBombUpdateModuleData : UpdateModuleData {
        m_attachToBone: AsciiString, "AttachToTargetBone": INI::parseAsciiString;
        m_offsetZ: Real = 10.0, "OffsetZ": INI::parseReal;
        m_geometryBasedDamageWeaponTemplate: WeaponTemplateRef, "GeometryBasedDamageWeapon": parseWeaponTemplate;
        m_geometryBasedDamageFX: FXListRef, "GeometryBasedDamageFX": parseFXList;
    }
}
module_data!(StickyBombUpdateModuleData: UpdateModuleData);
