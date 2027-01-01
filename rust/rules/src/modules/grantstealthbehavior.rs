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

//! Translated to Rust and changed: of GrantStealthBehavior.cpp and GrantStealthBehavior.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct GrantStealthBehaviorModuleData : UpdateModuleData {
        m_initiallyActive: bool;
        m_singleBurst: bool;
        m_healingAmount: i32;
        m_startRadius: Real, "StartRadius": INI::parseReal;
        m_finalRadius: Real = 200.0, "FinalRadius": INI::parseReal;
        m_radiusGrowRate: Real = 10.0, "RadiusGrowRate": perFrame(INI::parseReal);
        /// Only these types can heal -- defaults to everything.
        m_kindOf: KindOfMaskType = KindOfMaskType::ALL, "KindOf": KindOfMaskType::parseFromINI;
        /// Optional particle system meant to apply to entire effect for entire duration.
        m_radiusParticleSystemTmpl: ParticleSystemTemplateRef, "RadiusParticleSystemName": parseParticleSystemTemplate;
    }
}
module_data!(GrantStealthBehaviorModuleData: UpdateModuleData);
