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

//! Translated to Rust and changed: of SpectreGunshipDeploymentUpdate.cpp and SpectreGunshipDeploymentUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct SpectreGunshipDeploymentUpdateModuleData : BehaviorModuleData {
        m_specialPowerTemplate: SpecialPowerTemplateRef, "SpecialPowerTemplate": parseSpecialPowerTemplate;
        /// science required (if any) to actually execute this power
        m_extraRequiredScience: ScienceType = ScienceType::SCIENCE_INVALID, "RequiredScience": parseScience;
        m_howitzerWeaponTemplate: WeaponTemplateRef;
        m_gunshipTemplateName: AsciiString, "GunshipTemplateName": INI::parseAsciiString;
        m_gattlingTemplateName: AsciiString;
        m_attackAreaDecalTemplate: RadiusDecalTemplate;
        m_targetingReticleDecalTemplate: RadiusDecalTemplate;
        m_orbitFrames: u32;
        m_attackAreaRadius: Real = 200.0, "AttackAreaRadius": INI::parseReal;
        m_targetingReticleRadius: Real;
        /// Neither the constructor nor a line of the INI sets it, so it is 0.
        m_gunshipOrbitRadius: Real;
        m_createLoc: GunshipCreateLocType = GunshipCreateLocType::CREATE_GUNSHIP_AT_EDGE_FARTHEST_FROM_TARGET, "CreateLocation": INI::parseIndexList(TheGunshipCreateLocTypeNames);
        m_gattlingStrafeFXParticleSystem: ParticleSystemTemplateRef;
    }
}
module_data!(SpectreGunshipDeploymentUpdateModuleData: BehaviorModuleData);
