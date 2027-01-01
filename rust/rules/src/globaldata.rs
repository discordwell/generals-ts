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

//! Translated to Rust and changed: of GlobalData.h and GlobalData.cpp what the rules ask. What only the picture, the sound and the network read is passed over.

use crate::*;
use enums::*;
use fields::fields;
use ini::{Fields, LOGICFRAMES_PER_SECOND};

const WATER_GRIDS: usize = 4;
const LEVELS: usize = VeterancyLevel::LEVEL_COUNT.0 as usize;
const DIFFICULTIES: usize = GameDifficulty::DIFFICULTY_COUNT.0 as usize;
const PLAYER_TYPES: usize = PlayerType::PLAYERTYPE_COUNT.0 as usize;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct GlobalData {
        m_framesPerSecondLimit: i32, "FramesPerSecondLimit": INI::parseInt;
        m_waterPositionX: Real, "WaterPositionX": INI::parseReal;
        m_waterPositionY: Real, "WaterPositionY": INI::parseReal;
        m_waterPositionZ: Real, "WaterPositionZ": INI::parseReal;
        m_waterExtentX: Real, "WaterExtentX": INI::parseReal;
        m_waterExtentY: Real, "WaterExtentY": INI::parseReal;
        m_vertexWaterAvailableMaps: [AsciiString; WATER_GRIDS], "VertexWaterAvailableMaps1": place(0, INI::parseAsciiString), "VertexWaterAvailableMaps2": place(1, INI::parseAsciiString), "VertexWaterAvailableMaps3": place(2, INI::parseAsciiString), "VertexWaterAvailableMaps4": place(3, INI::parseAsciiString);
        m_vertexWaterHeightClampLow: [Real; WATER_GRIDS], "VertexWaterHeightClampLow1": place(0, INI::parseReal), "VertexWaterHeightClampLow2": place(1, INI::parseReal), "VertexWaterHeightClampLow3": place(2, INI::parseReal), "VertexWaterHeightClampLow4": place(3, INI::parseReal);
        m_vertexWaterHeightClampHi: [Real; WATER_GRIDS], "VertexWaterHeightClampHi1": place(0, INI::parseReal), "VertexWaterHeightClampHi2": place(1, INI::parseReal), "VertexWaterHeightClampHi3": place(2, INI::parseReal), "VertexWaterHeightClampHi4": place(3, INI::parseReal);
        m_vertexWaterAngle: [Real; WATER_GRIDS], "VertexWaterAngle1": place(0, INI::parseAngleReal), "VertexWaterAngle2": place(1, INI::parseAngleReal), "VertexWaterAngle3": place(2, INI::parseAngleReal), "VertexWaterAngle4": place(3, INI::parseAngleReal);
        m_vertexWaterXPosition: [Real; WATER_GRIDS], "VertexWaterXPosition1": place(0, INI::parseReal), "VertexWaterXPosition2": place(1, INI::parseReal), "VertexWaterXPosition3": place(2, INI::parseReal), "VertexWaterXPosition4": place(3, INI::parseReal);
        m_vertexWaterYPosition: [Real; WATER_GRIDS], "VertexWaterYPosition1": place(0, INI::parseReal), "VertexWaterYPosition2": place(1, INI::parseReal), "VertexWaterYPosition3": place(2, INI::parseReal), "VertexWaterYPosition4": place(3, INI::parseReal);
        m_vertexWaterZPosition: [Real; WATER_GRIDS], "VertexWaterZPosition1": place(0, INI::parseReal), "VertexWaterZPosition2": place(1, INI::parseReal), "VertexWaterZPosition3": place(2, INI::parseReal), "VertexWaterZPosition4": place(3, INI::parseReal);
        m_vertexWaterXGridCells: [i32; WATER_GRIDS], "VertexWaterXGridCells1": place(0, INI::parseCount), "VertexWaterXGridCells2": place(1, INI::parseCount), "VertexWaterXGridCells3": place(2, INI::parseCount), "VertexWaterXGridCells4": place(3, INI::parseCount);
        m_vertexWaterYGridCells: [i32; WATER_GRIDS], "VertexWaterYGridCells1": place(0, INI::parseCount), "VertexWaterYGridCells2": place(1, INI::parseCount), "VertexWaterYGridCells3": place(2, INI::parseCount), "VertexWaterYGridCells4": place(3, INI::parseCount);
        m_vertexWaterGridSize: [Real; WATER_GRIDS], "VertexWaterGridSize1": place(0, INI::parseReal), "VertexWaterGridSize2": place(1, INI::parseReal), "VertexWaterGridSize3": place(2, INI::parseReal), "VertexWaterGridSize4": place(3, INI::parseReal);
        m_vertexWaterAttenuationA: [Real; WATER_GRIDS], "VertexWaterAttenuationA1": place(0, INI::parseReal), "VertexWaterAttenuationA2": place(1, INI::parseReal), "VertexWaterAttenuationA3": place(2, INI::parseReal), "VertexWaterAttenuationA4": place(3, INI::parseReal);
        m_vertexWaterAttenuationB: [Real; WATER_GRIDS], "VertexWaterAttenuationB1": place(0, INI::parseReal), "VertexWaterAttenuationB2": place(1, INI::parseReal), "VertexWaterAttenuationB3": place(2, INI::parseReal), "VertexWaterAttenuationB4": place(3, INI::parseReal);
        m_vertexWaterAttenuationC: [Real; WATER_GRIDS], "VertexWaterAttenuationC1": place(0, INI::parseReal), "VertexWaterAttenuationC2": place(1, INI::parseReal), "VertexWaterAttenuationC3": place(2, INI::parseReal), "VertexWaterAttenuationC4": place(3, INI::parseReal);
        m_vertexWaterAttenuationRange: [Real; WATER_GRIDS], "VertexWaterAttenuationRange1": place(0, INI::parseReal), "VertexWaterAttenuationRange2": place(1, INI::parseReal), "VertexWaterAttenuationRange3": place(2, INI::parseReal), "VertexWaterAttenuationRange4": place(3, INI::parseReal);
        m_unitDamagedThresh: Real = 0.5, "UnitDamagedThreshold": INI::parseReal;
        m_unitReallyDamagedThresh: Real = 0.1, "UnitReallyDamagedThreshold": INI::parseReal;
        m_groundStiffness: Real = 0.5, "GroundStiffness": INI::parseReal;
        m_structureStiffness: Real = 0.5, "StructureStiffness": INI::parseReal;
        /// acceleration due to gravity, in dist/frame^2
        m_gravity: Real = -1.0, "Gravity": INI::parseAccelerationReal;
        m_stealthFriendlyOpacity: Real = 0.5, "StealthFriendlyOpacity": INI::parsePercentToReal;
        m_defaultOcclusionDelay: u32 = LOGICFRAMES_PER_SECOND as u32 * 3, "DefaultOcclusionDelay": INI::parseDurationUnsignedInt;
        m_partitionCellSize: Real, "PartitionCellSize": INI::parseReal;
        m_historicDamageLimit: u32, "HistoricDamageLimit": INI::parseDurationUnsignedInt;
        m_timeOfDay: TimeOfDay = TimeOfDay::TIME_OF_DAY_AFTERNOON, "TimeOfDay": INI::parseIndexList(TimeOfDayNames);
        m_weather: Weather = Weather::WEATHER_NORMAL, "Weather": INI::parseIndexList(WeatherNames);
        m_forceModelsToFollowTimeOfDay: bool = true, "ForceModelsToFollowTimeOfDay": INI::parseBool;
        m_forceModelsToFollowWeather: bool = true, "ForceModelsToFollowWeather": INI::parseBool;
        m_soloPlayerHealthBonusForDifficulty: [[Real; DIFFICULTIES]; PLAYER_TYPES] = [[1.0; DIFFICULTIES]; PLAYER_TYPES], "HumanSoloPlayerHealthBonus_Easy": places(0, 0, INI::parsePercentToReal), "HumanSoloPlayerHealthBonus_Normal": places(0, 1, INI::parsePercentToReal), "HumanSoloPlayerHealthBonus_Hard": places(0, 2, INI::parsePercentToReal), "AISoloPlayerHealthBonus_Easy": places(1, 0, INI::parsePercentToReal), "AISoloPlayerHealthBonus_Normal": places(1, 1, INI::parsePercentToReal), "AISoloPlayerHealthBonus_Hard": places(1, 2, INI::parsePercentToReal);
        m_baseValuePerSupplyBox: i32 = 100, "ValuePerSupplyBox": INI::parseInt;
        m_BuildSpeed: Real, "BuildSpeed": INI::parseReal;
        m_MinDistFromEdgeOfMapForBuild: Real, "MinDistFromEdgeOfMapForBuild": INI::parseReal;
        m_SupplyBuildBorder: Real, "SupplyBuildBorder": INI::parseReal;
        m_allowedHeightVariationForBuilding: Real, "AllowedHeightVariationForBuilding": INI::parseReal;
        m_MinLowEnergyProductionSpeed: Real, "MinLowEnergyProductionSpeed": INI::parseReal;
        m_MaxLowEnergyProductionSpeed: Real, "MaxLowEnergyProductionSpeed": INI::parseReal;
        m_LowEnergyPenaltyModifier: Real, "LowEnergyPenaltyModifier": INI::parseReal;
        m_MultipleFactory: Real, "MultipleFactory": INI::parseReal;
        m_RefundPercent: Real, "RefundPercent": INI::parsePercentToReal;
        m_commandCenterHealRange: Real, "CommandCenterHealRange": INI::parseReal;
        m_commandCenterHealAmount: Real, "CommandCenterHealAmount": INI::parseReal;
        m_maxLineBuildObjects: i32, "MaxLineBuildObjects": INI::parseCount;
        m_maxTunnelCapacity: i32, "MaxTunnelCapacity": INI::parseInt;
        m_weaponBonusSet: WeaponBonusSet, "WeaponBonus": WeaponBonusSet::parseWeaponBonusSet;
        m_healthBonus: [Real; LEVELS] = [1.0; LEVELS], "HealthBonus_Veteran": place(1, INI::parsePercentToReal), "HealthBonus_Elite": place(2, INI::parsePercentToReal), "HealthBonus_Heroic": place(3, INI::parsePercentToReal);
        m_defaultStructureRubbleHeight: Real = 1.0, "DefaultStructureRubbleHeight": INI::parseReal;
        m_movementPenaltyDamageState: BodyDamageType = BodyDamageType::BODY_REALLYDAMAGED, "MovementPenaltyDamageState": INI::parseIndexList(TheBodyDamageTypeNames);
        m_groupMoveClickToGatherFactor: Real = 1.0, "GroupMoveClickToGatherAreaFactor": INI::parseReal;
        m_sellPercentage: Real = 1.0, "SellPercentage": INI::parsePercentToReal;
        m_baseRegenHealthPercentPerSecond: Real, "BaseRegenHealthPercentPerSecond": INI::parsePercentToReal;
        m_baseRegenDelay: u32, "BaseRegenDelay": INI::parseDurationUnsignedInt;
        m_specialPowerViewObjectName: AsciiString, "SpecialPowerViewObject": INI::parseAsciiString;
        m_standardPublicBones: Vec<AsciiString>, "StandardPublicBone": INI::parseAsciiStringVectorAppend;
        m_standardMinefieldDensity: Real = 0.01, "StandardMinefieldDensity": INI::parseReal;
        m_standardMinefieldDistance: Real = 40.0, "StandardMinefieldDistance": INI::parseReal;
        m_defaultStartingCash: u32, "DefaultStartingCash": INI::parseUnsignedInt;
        m_unlookPersistDuration: u32 = 30, "UnlookPersistDuration": INI::parseDurationUnsignedInt;
    }
}

/// All that GameData.ini may say, of which we keep a part.
struct WholeGlobalData(GlobalData);
impl Fields<Rules> for WholeGlobalData {
    fn field(&mut self, name: &str, ini: &mut INI, rules: &mut Rules) -> Result<bool> {
        self.0.field(name, ini, rules)?;
        Ok(true)
    }
}
impl Rules {
    /// GlobalData::parseGameDataDefinition. With a map it changes the data until the game ends: see `Rules::resetGlobalData`.
    pub fn parseGameDataDefinition(ini: &mut INI, rules: &mut Rules) -> Result<()> {
        if ini.getLoadType() == INILoadType::INI_LOAD_CREATE_OVERRIDES && rules.m_globalDataOfTheFiles.is_none() {
            rules.m_globalDataOfTheFiles = Some(Box::new(rules.TheGlobalData.clone()))
        }
        let mut data = WholeGlobalData(rules.TheGlobalData.clone());
        ini.initFromINI(&mut data, rules)?;
        rules.TheGlobalData = data.0;
        Ok(())
    }
    pub fn resetGlobalData(&mut self) {
        if let Some(data) = self.m_globalDataOfTheFiles.take() {
            self.TheGlobalData = *data
        }
    }
}
