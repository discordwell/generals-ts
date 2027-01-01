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

//! Translated to Rust and changed: of StealthDetectorUpdate.cpp and StealthDetectorUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct StealthDetectorUpdateModuleData : UpdateModuleData {
        m_updateRate: u32 = 1, "DetectionRate": INI::parseDurationUnsignedInt;
        m_detectionRange: Real, "DetectionRange": INI::parseReal;
        m_initiallyDisabled: bool, "InitiallyDisabled": INI::parseBool;
        m_pingSound: AsciiString, "PingSound": parseAudioEventRTS;
        m_loudPingSound: AsciiString, "LoudPingSound": parseAudioEventRTS;
        m_IRBeaconParticleSysTmpl: ParticleSystemTemplateRef, "IRBeaconParticleSysName": parseParticleSystemTemplate;
        m_IRParticleSysTmpl: ParticleSystemTemplateRef, "IRParticleSysName": parseParticleSystemTemplate;
        m_IRBrightParticleSysTmpl: ParticleSystemTemplateRef, "IRBrightParticleSysName": parseParticleSystemTemplate;
        m_IRGridParticleSysTmpl: ParticleSystemTemplateRef, "IRGridParticleSysName": parseParticleSystemTemplate;
        m_IRParticleSysBone: AsciiString, "IRParticleSysBone": INI::parseAsciiString;
        /// units must match any kindof bits set here, in order to be detected
        m_extraDetectKindof: KindOfMaskType, "ExtraRequiredKindOf": KindOfMaskType::parseFromINI;
        /// units must NOT match any kindof bits set here, in order to be detected
        m_extraDetectKindofNot: KindOfMaskType, "ExtraForbiddenKindOf": KindOfMaskType::parseFromINI;
        m_canDetectWhileGarrisoned: bool, "CanDetectWhileGarrisoned": INI::parseBool;
        m_canDetectWhileTransported: bool, "CanDetectWhileContained": INI::parseBool;
    }
}
module_data!(StealthDetectorUpdateModuleData: UpdateModuleData);
