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

//! Translated to Rust and changed: of ParticleUplinkCannonUpdate.cpp and ParticleUplinkCannonUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct ParticleUplinkCannonUpdateModuleData : BehaviorModuleData {
        m_beginChargeFrames: u32, "BeginChargeTime": INI::parseDurationUnsignedInt;
        m_raiseAntennaFrames: u32, "RaiseAntennaTime": INI::parseDurationUnsignedInt;
        m_readyDelayFrames: u32, "ReadyDelayTime": INI::parseDurationUnsignedInt;
        m_widthGrowFrames: u32, "WidthGrowTime": INI::parseDurationUnsignedInt;
        m_beamTravelFrames: u32, "BeamTravelTime": INI::parseDurationUnsignedInt;
        m_totalFiringFrames: u32, "TotalFiringTime": INI::parseDurationUnsignedInt;
        m_framesBetweenLaunchFXRefresh: u32 = 30, "DelayBetweenLaunchFX": INI::parseDurationUnsignedInt;
        m_outerEffectBaseBoneName: AsciiString, "OuterEffectBoneName": INI::parseAsciiString;
        m_outerEffectNumBones: u32, "OuterEffectNumBones": INI::parseUnsignedCount;
        m_outerNodesLightFlareParticleSystemName: AsciiString, "OuterNodesLightFlareParticleSystem": INI::parseAsciiString;
        m_outerNodesMediumFlareParticleSystemName: AsciiString, "OuterNodesMediumFlareParticleSystem": INI::parseAsciiString;
        m_outerNodesIntenseFlareParticleSystemName: AsciiString, "OuterNodesIntenseFlareParticleSystem": INI::parseAsciiString;
        m_connectorBoneName: AsciiString, "ConnectorBoneName": INI::parseAsciiString;
        m_connectorMediumLaserNameName: AsciiString, "ConnectorMediumLaserName": INI::parseAsciiString;
        m_connectorIntenseLaserNameName: AsciiString, "ConnectorIntenseLaserName": INI::parseAsciiString;
        m_connectorMediumFlareParticleSystemName: AsciiString, "ConnectorMediumFlare": INI::parseAsciiString;
        m_connectorIntenseFlareParticleSystemName: AsciiString, "ConnectorIntenseFlare": INI::parseAsciiString;
        m_laserBaseLightFlareParticleSystemName: AsciiString, "LaserBaseLightFlareParticleSystemName": INI::parseAsciiString;
        m_laserBaseMediumFlareParticleSystemName: AsciiString, "LaserBaseMediumFlareParticleSystemName": INI::parseAsciiString;
        m_laserBaseIntenseFlareParticleSystemName: AsciiString, "LaserBaseIntenseFlareParticleSystemName": INI::parseAsciiString;
        m_fireBoneName: AsciiString, "FireBoneName": INI::parseAsciiString;
        m_particleBeamLaserName: AsciiString, "ParticleBeamLaserName": INI::parseAsciiString;
        m_groundHitFX: FXListRef, "GroundHitFX": parseFXList;
        m_beamLaunchFX: FXListRef, "BeamLaunchFX": parseFXList;
        m_swathOfDeathDistance: Real, "SwathOfDeathDistance": INI::parseReal;
        m_swathOfDeathAmplitude: Real, "SwathOfDeathAmplitude": INI::parseReal;
        m_totalScorchMarks: u32, "TotalScorchMarks": INI::parseUnsignedInt;
        m_scorchMarkScalar: Real = 1.0, "ScorchMarkScalar": INI::parseReal;
        m_totalDamagePulses: u32, "TotalDamagePulses": INI::parseUnsignedInt;
        m_damagePerSecond: Real, "DamagePerSecond": INI::parseReal;
        m_damageType: DamageType = DamageType::DAMAGE_LASER, "DamageType": DamageTypeFlags::parseSingleBitFromINI;
        m_deathType: DeathType = DeathType::DEATH_LASERED, "DeathType": INI::parseIndexList(TheDeathNames);
        m_damageRadiusScalar: Real = 1.0, "DamageRadiusScalar": INI::parseReal;
        m_revealRange: Real, "RevealRange": INI::parseReal;
        m_specialPowerTemplate: SpecialPowerTemplateRef, "SpecialPowerTemplate": parseSpecialPowerTemplate;
        m_powerupSoundName: AsciiString, "PoweringUpSoundLoop": INI::parseAsciiString;
        m_unpackToReadySoundName: AsciiString, "UnpackToIdleSoundLoop": INI::parseAsciiString;
        m_firingToIdleSoundName: AsciiString, "FiringToPackSoundLoop": INI::parseAsciiString;
        m_annihilationSoundName: AsciiString, "GroundAnnihilationSoundLoop": INI::parseAsciiString;
        m_damagePulseRemnantObjectName: AsciiString, "DamagePulseRemnantObjectName": INI::parseAsciiString;
        m_manualDrivingSpeed: Real, "ManualDrivingSpeed": INI::parseReal;
        m_manualFastDrivingSpeed: Real, "ManualFastDrivingSpeed": INI::parseReal;
        m_doubleClickToFastDriveDelay: u32 = 500, "DoubleClickToFastDriveDelay": INI::parseDurationUnsignedInt;
    }
}
module_data!(ParticleUplinkCannonUpdateModuleData: BehaviorModuleData);
