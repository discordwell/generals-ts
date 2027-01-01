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

//! Translated to Rust and changed: of SpectreGunshipUpdate.cpp and SpectreGunshipUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct SpectreGunshipUpdateModuleData : BehaviorModuleData {
        m_specialPowerTemplate: SpecialPowerTemplateRef, "SpecialPowerTemplate": parseSpecialPowerTemplate;
        m_howitzerWeaponTemplate: WeaponTemplateRef, "HowitzerWeaponTemplate": parseWeaponTemplate;
        m_gattlingTemplateName: AsciiString, "GattlingTemplateName": INI::parseAsciiString;
        m_attackAreaDecalTemplate: RadiusDecalTemplate, "AttackAreaDecal": parseRadiusDecalTemplate;
        m_targetingReticleDecalTemplate: RadiusDecalTemplate, "TargetingReticleDecal": parseRadiusDecalTemplate;
        m_orbitFrames: u32, "OrbitTime": INI::parseDurationUnsignedInt;
        m_howitzerFiringRate: u32 = 10, "HowitzerFiringRate": INI::parseDurationUnsignedInt;
        m_howitzerFollowLag: u32, "HowitzerFollowLag": INI::parseDurationUnsignedInt;
        m_attackAreaRadius: Real = 200.0, "AttackAreaRadius": INI::parseReal;
        m_targetingReticleRadius: Real = 25.0, "TargetingReticleRadius": INI::parseReal;
        m_gunshipOrbitRadius: Real = 250.0, "GunshipOrbitRadius": INI::parseReal;
        m_strafingIncrement: Real = 20.0, "StrafingIncrement": INI::parseReal;
        m_orbitInsertionSlope: Real = 0.7, "OrbitInsertionSlope": INI::parseReal;
        m_randomOffsetForHowitzer: Real = 20.0, "RandomOffsetForHowitzer": INI::parseReal;
        m_gattlingStrafeFXParticleSystem: ParticleSystemTemplateRef, "GattlingStrafeFXParticleSystem": parseParticleSystemTemplate;
    }
}
module_data!(SpectreGunshipUpdateModuleData: BehaviorModuleData);
