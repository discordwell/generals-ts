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

//! Translated to Rust and changed: of PointDefenseLaserUpdate.cpp and PointDefenseLaserUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct PointDefenseLaserUpdateModuleData : BehaviorModuleData {
        m_weaponTemplate: WeaponTemplateRef, "WeaponTemplate": parseWeaponTemplate;
        m_primaryTargetKindOf: KindOfMaskType, "PrimaryTargetTypes": KindOfMaskType::parseFromINI;
        m_secondaryTargetKindOf: KindOfMaskType, "SecondaryTargetTypes": KindOfMaskType::parseFromINI;
        m_scanFrames: u32, "ScanRate": INI::parseDurationUnsignedInt;
        m_scanRange: Real, "ScanRange": INI::parseReal;
        m_velocityFactor: Real, "PredictTargetVelocityFactor": INI::parseReal;
    }
}
module_data!(PointDefenseLaserUpdateModuleData: BehaviorModuleData);
