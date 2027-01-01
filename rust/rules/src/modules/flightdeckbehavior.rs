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

//! Translated to Rust and changed: of FlightDeckBehavior.h and FlightDeckBehavior.cpp what INI files say.

use super::*;

pub const MAX_RUNWAYS: i32 = 2;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct RunwayDefinition {
        m_spacesBoneNames: Vec<AsciiString>;
        m_taxiBoneNames: Vec<AsciiString>;
        m_creationBoneNames: Vec<AsciiString>;
        m_takeoffBoneNames: [AsciiString; NUM_RUNWAY_BONES as usize];
        m_landingBoneNames: [AsciiString; NUM_RUNWAY_BONES as usize];
        m_catapultParticleSystem: ParticleSystemTemplateRef;
    }
}

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct FlightDeckBehaviorModuleData : AIUpdateModuleData {
        m_runwayInfo: [RunwayDefinition; MAX_RUNWAYS as usize], "Runway1Spaces": part(0, |it: &mut RunwayDefinition| &mut it.m_spacesBoneNames, INI::parseAsciiStringVector), "Runway1Takeoff": part(0, |it: &mut RunwayDefinition| &mut it.m_takeoffBoneNames, parseRunwayStrip), "Runway1Landing": part(0, |it: &mut RunwayDefinition| &mut it.m_landingBoneNames, parseRunwayStrip), "Runway1Taxi": part(0, |it: &mut RunwayDefinition| &mut it.m_taxiBoneNames, INI::parseAsciiStringVector), "Runway1Creation": part(0, |it: &mut RunwayDefinition| &mut it.m_creationBoneNames, INI::parseAsciiStringVector), "Runway1CatapultSystem": part(0, |it: &mut RunwayDefinition| &mut it.m_catapultParticleSystem, parseParticleSystemTemplate), "Runway2Spaces": part(1, |it: &mut RunwayDefinition| &mut it.m_spacesBoneNames, INI::parseAsciiStringVector), "Runway2Takeoff": part(1, |it: &mut RunwayDefinition| &mut it.m_takeoffBoneNames, parseRunwayStrip), "Runway2Landing": part(1, |it: &mut RunwayDefinition| &mut it.m_landingBoneNames, parseRunwayStrip), "Runway2Taxi": part(1, |it: &mut RunwayDefinition| &mut it.m_taxiBoneNames, INI::parseAsciiStringVector), "Runway2Creation": part(1, |it: &mut RunwayDefinition| &mut it.m_creationBoneNames, INI::parseAsciiStringVector), "Runway2CatapultSystem": part(1, |it: &mut RunwayDefinition| &mut it.m_catapultParticleSystem, parseParticleSystemTemplate);
        m_thingTemplateName: AsciiString, "PayloadTemplate": INI::parseAsciiString;
        m_healAmount: Real, "HealAmountPerSecond": INI::parseReal;
        m_approachHeight: Real, "ApproachHeight": INI::parseReal;
        m_landingDeckHeightOffset: Real, "LandingDeckHeightOffset": INI::parseReal;
        m_numRows: i32, "NumSpacesPerRunway": INI::parseCount;
        m_numCols: i32, "NumRunways": INI::parseInt;
        m_cleanupFrames: u32, "ParkingCleanupPeriod": INI::parseDurationUnsignedInt;
        m_humanFollowFrames: u32, "HumanFollowPeriod": INI::parseDurationUnsignedInt;
        m_replacementFrames: u32, "ReplacementDelay": INI::parseDurationUnsignedInt;
        m_dockAnimationFrames: u32, "DockAnimationDelay": INI::parseDurationUnsignedInt;
        m_launchWaveFrames: u32, "LaunchWaveDelay": INI::parseDurationUnsignedInt;
        m_launchRampFrames: u32, "LaunchRampDelay": INI::parseDurationUnsignedInt;
        m_lowerRampFrames: u32, "LowerRampDelay": INI::parseDurationUnsignedInt;
        m_catapultFireFrames: u32, "CatapultFireDelay": INI::parseDurationUnsignedInt;
    }
}
module_data!(FlightDeckBehaviorModuleData: AIUpdateModuleData);

fn parseRunwayStrip(ini: &mut INI, runwayNames: &mut [AsciiString; NUM_RUNWAY_BONES as usize]) -> Result<()> {
    if let Some(token) = ini.getNextTokenOrNull() {
        runwayNames[RUNWAY_START_BONE as usize] = token.into();
        if let Some(token) = ini.getNextTokenOrNull() {
            runwayNames[RUNWAY_END_BONE as usize] = token.into()
        }
    }
    Ok(())
}
