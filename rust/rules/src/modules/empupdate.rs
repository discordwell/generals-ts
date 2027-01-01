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

//! Translated to Rust and changed: of EMPUpdate.cpp and EMPUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct EMPUpdateModuleData : UpdateModuleData {
        m_lifeFrames: u32 = 1, "Lifetime": INI::parseDurationUnsignedInt;
        m_startFadeFrame: u32, "StartFadeTime": INI::parseDurationUnsignedInt;
        m_disabledDuration: u32, "DisabledDuration": INI::parseDurationUnsignedInt;
        /// how big I start drawing
        m_startScale: Real = 1.0, "StartScale": INI::parseReal;
        /// how big I change to by the time I'm done
        m_targetScaleMin: Real = 1.0, "TargetScaleMin": INI::parseReal;
        m_targetScaleMax: Real = 1.0, "TargetScaleMax": INI::parseReal;
        m_startColor: RGBColor = RGBColor { red: 1.0, green: 1.0, blue: 1.0 }, "StartColor": INI::parseRGBColor;
        m_endColor: RGBColor, "EndColor": INI::parseRGBColor;
        m_disableFXParticleSystem: ParticleSystemTemplateRef, "DisableFXParticleSystem": parseParticleSystemTemplate;
        m_sparksPerCubicFoot: Real = 0.001, "SparksPerCubicFoot": INI::parseReal;
        m_effectRadius: Real = 200.0, "EffectRadius": INI::parseReal;
        m_rejectMask: u32, "DoesNotAffect": INI::parseBitString32(TheWeaponAffectsMaskNames);
        /// Read from the INI, but nobody asks for these two.
        m_victimKindOf: KindOfMaskType, "VictimRequiredKindOf": KindOfMaskType::parseFromINI;
        m_victimKindOfNot: KindOfMaskType, "VictimForbiddenKindOf": KindOfMaskType::parseFromINI;
        m_doesNotAffectMyOwnBuildings: bool, "DoesNotAffectMyOwnBuildings": INI::parseBool;
    }
}
module_data!(EMPUpdateModuleData: UpdateModuleData);

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct LeafletDropBehaviorModuleData : UpdateModuleData {
        m_delayFrames: u32 = 1, "Delay": INI::parseDurationUnsignedInt;
        m_disabledDuration: u32, "DisabledDuration": INI::parseDurationUnsignedInt;
        m_radius: Real = 60.0, "AffectRadius": INI::parseReal;
        m_leafletFXParticleSystem: ParticleSystemTemplateRef, "LeafletFXParticleSystem": parseParticleSystemTemplate;
    }
}
module_data!(LeafletDropBehaviorModuleData: UpdateModuleData);
