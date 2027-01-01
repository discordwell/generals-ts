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

//! Translated to Rust and changed: of FirestormDynamicGeometryInfoUpdate.cpp and FirestormDynamicGeometryInfoUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct FirestormDynamicGeometryInfoUpdateModuleData : DynamicGeometryInfoUpdateModuleData {
        m_fxList: FXListRef, "FXList": parseFXList;
        m_particleSystem: [ParticleSystemTemplateRef; MAX_FIRESTORM_SYSTEMS as usize], "ParticleSystem1": place(0, parseParticleSystemTemplate), "ParticleSystem2": place(1, parseParticleSystemTemplate), "ParticleSystem3": place(2, parseParticleSystemTemplate), "ParticleSystem4": place(3, parseParticleSystemTemplate), "ParticleSystem5": place(4, parseParticleSystemTemplate), "ParticleSystem6": place(5, parseParticleSystemTemplate), "ParticleSystem7": place(6, parseParticleSystemTemplate), "ParticleSystem8": place(7, parseParticleSystemTemplate), "ParticleSystem9": place(8, parseParticleSystemTemplate), "ParticleSystem10": place(9, parseParticleSystemTemplate), "ParticleSystem11": place(10, parseParticleSystemTemplate), "ParticleSystem12": place(11, parseParticleSystemTemplate), "ParticleSystem13": place(12, parseParticleSystemTemplate), "ParticleSystem14": place(13, parseParticleSystemTemplate), "ParticleSystem15": place(14, parseParticleSystemTemplate), "ParticleSystem16": place(15, parseParticleSystemTemplate);
        m_particleOffsetZ: Real, "ParticleOffsetZ": INI::parseReal;
        m_scorchSize: Real, "ScorchSize": INI::parseReal;
        m_delayBetweenDamageFrames: Real, "DelayBetweenDamageFrames": INI::parseDurationReal;
        m_damageAmount: Real, "DamageAmount": INI::parseReal;
        /// things higher than this above us take no damage
        m_maxHeightForDamage: Real = 20.0, "MaxHeightForDamage": INI::parseReal;
    }
}
module_data!(FirestormDynamicGeometryInfoUpdateModuleData: DynamicGeometryInfoUpdateModuleData);
