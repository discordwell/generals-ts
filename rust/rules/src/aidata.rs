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

//! Translated to Rust and changed: of AI.h and AI.cpp the block AIData: how far units look and when, what computer players do and what they build.

use crate::*;
use enums::*;
use fields::fields;
use ini::LOGICFRAMES_PER_SECOND;
use math::basetype::{Coord2D, Coord3D};

fields! {
    in Rules;
    /// Number of gatherers and the sciences that a computer player of this side takes
    #[derive(Clone)]
    pub struct AISideInfo {
        m_side: AsciiString;
        m_easy: i32, "ResourceGatherersEasy": INI::parseInt;
        m_normal: i32 = 1, "ResourceGatherersNormal": INI::parseInt;
        m_hard: i32 = 2, "ResourceGatherersHard": INI::parseInt;
        m_baseDefenseStructure1: AsciiString, "BaseDefenseStructure1": INI::parseAsciiString;
        m_skillSets: [TSkillSet; 5], "SkillSet1": skillSet(0), "SkillSet2": skillSet(1), "SkillSet3": skillSet(2), "SkillSet4": skillSet(3), "SkillSet5": skillSet(4);
    }
}
fields! {
    in Rules;
    #[derive(Clone)]
    pub struct TSkillSet {
        m_skills: Vec<ScienceType>;
        "Science": parseSkill;
    }
}
fields! {
    in Rules;
    /// Of BuildListInfo what the files say of a building that a computer player builds
    #[derive(Clone)]
    pub struct AIBuildInfo {
        m_templateName: AsciiString;
        m_buildingName: AsciiString, "Name": INI::parseAsciiString;
        m_location: Coord3D;
        m_numRebuilds: u32, "Rebuilds": INI::parseUnsignedInt;
        m_angle: Real, "Angle": INI::parseAngleReal;
        m_isInitiallyBuilt: bool, "InitiallyBuilt": INI::parseBool;
        m_rallyPointOffset: Coord2D, "RallyPointOffset": INI::parseCoord2D;
        m_automaticallyBuild: bool = true, "AutomaticallyBuild": INI::parseBool;
        "Location": |ini: &mut INI, it: &mut AIBuildInfo| {
            let at: Coord2D = INI::parseCoord2D(ini)?;
            it.m_location = Coord3D { x: at.x, y: at.y, z: 0.0 };
            Ok(())
        };
    }
}
fields! {
    in Rules;
    #[derive(Clone)]
    pub struct AISideBuildList {
        m_side: AsciiString;
        m_buildList: Vec<AIBuildInfo>;
        "Structure": |ini: &mut INI, list: &mut AISideBuildList, rules: &mut Rules| {
            let mut info = AIBuildInfo { m_templateName: ini.getNextToken()?.into(), ..Default::default() };
            ini.initFromINI(&mut info, rules)?;
            list.m_buildList.push(info);
            Ok(())
        };
    }
}

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct TAiData {
        /// Try to build a structure every N seconds.
        m_structureSeconds: Real, "StructureSeconds": INI::parseReal;
        /// Try to build a team every N seconds.
        m_teamSeconds: Real, "TeamSeconds": INI::parseReal;
        /// How many resources to be wealthy.
        m_resourcesWealthy: i32, "Wealthy": INI::parseInt;
        /// How few resources to be poor.
        m_resourcesPoor: i32, "Poor": INI::parseInt;
        /// How many frames does a unit need to be Idle before it can begin looking for enemies?
        m_forceIdleFramesCount: u32 = 1, "ForceIdleMSEC": INI::parseDurationUnsignedInt;
        m_structuresWealthyMod: Real, "StructuresWealthyRate": INI::parseReal;
        m_teamWealthyMod: Real, "TeamsWealthyRate": INI::parseReal;
        m_structuresPoorMod: Real, "StructuresPoorRate": INI::parseReal;
        m_teamPoorMod: Real, "TeamsPoorRate": INI::parseReal;
        /// Amount of the resources needed to build a team required before we start.
        m_teamResourcesToBuild: Real, "TeamResourcesToStart": INI::parseReal;
        // Multiply the unit's vision by this much == guard inner or outer circle
        m_guardInnerModifierAI: Real, "GuardInnerModifierAI": INI::parseReal;
        m_guardOuterModifierAI: Real, "GuardOuterModifierAI": INI::parseReal;
        m_guardInnerModifierHuman: Real, "GuardInnerModifierHuman": INI::parseReal;
        m_guardOuterModifierHuman: Real, "GuardOuterModifierHuman": INI::parseReal;
        m_guardChaseUnitFrames: u32, "GuardChaseUnitsDuration": INI::parseDurationUnsignedInt;
        /// rate to scan for enemies while guarding
        m_guardEnemyScanRate: u32 = LOGICFRAMES_PER_SECOND as u32 / 2, "GuardEnemyScanRate": INI::parseDurationUnsignedInt;
        /// rate to scan for enemies while guarding but returning
        m_guardEnemyReturnScanRate: u32 = LOGICFRAMES_PER_SECOND as u32, "GuardEnemyReturnScanRate": INI::parseDurationUnsignedInt;
        /// How close to a waypoint a group has to be to be at it: this, times the number of its units.
        m_skirmishGroupFudgeValue: Real, "SkirmishGroupFudgeDistance": INI::parseReal;
        /// How far a repulsed unit will run past vision range before stopping.
        m_repulsedDistance: Real, "RepulsedDistance": INI::parseReal;
        m_enableRepulsors: bool, "EnableRepulsors": INI::parseBool;
        m_alertRangeModifier: Real, "AlertRangeModifier": INI::parseReal;
        m_aggressiveRangeModifier: Real, "AggressiveRangeModifier": INI::parseReal;
        m_forceSkirmishAI: bool, "ForceSkirmishAI": INI::parseBool;
        m_rotateSkirmishBases: bool, "RotateSkirmishBases": INI::parseBool;
        m_attackUsesLineOfSight: bool = true, "AttackUsesLineOfSight": INI::parseBool;
        m_attackIgnoreInsignificantBuildings: bool, "AttackIgnoreInsignificantBuildings": INI::parseBool;
        /// Distance to reduce a relative AttackPriority by 1.
        m_attackPriorityDistanceModifier: Real, "AttackPriorityDistanceModifier": INI::parseReal;
        /// Maximum distance away that units can be recruited.
        m_maxRecruitDistance: Real, "MaxRecruitRadius": INI::parseReal;
        /// instead of building base defenses right on the template bounding circle, push them out this much.
        m_skirmishBaseDefenseExtraDistance: Real, "SkirmishBaseDefenseExtraDistance": INI::parseReal;
        /// Height of special wall units can walk on top of.
        m_wallHeight: Real, "WallHeight": INI::parseReal;
        // Group pathfind info.
        m_minInfantryForGroup: i32 = 3, "MinInfantryForGroup": INI::parseInt;
        m_minVehiclesForGroup: i32 = 4, "MinVehiclesForGroup": INI::parseInt;
        /// We need to move at least this far to do it.
        m_minDistanceForGroup: Real = 100.0, "MinDistanceForGroup": INI::parseReal;
        /// If we are moving this far or farther, force group moving.
        m_distanceRequiresGroup: Real, "DistanceRequiresGroup": INI::parseReal;
        /// .5 means units occupying 1/2 of their bounding area.
        m_minClumpDensity: Real = 0.5, "MinClumpDensity": INI::parseReal;
        /// Diameter of path in cells for infantry.
        m_infantryPathfindDiameter: i32 = 6, "InfantryPathfindDiameter": INI::parseInt;
        m_vehiclePathfindDiameter: i32 = 6, "VehiclePathfindDiameter": INI::parseInt;
        /// Seconds to delay rebuilding after a base building is destroyed or captured.
        m_rebuildDelaySeconds: i32 = 10, "RebuildDelayTimeSeconds": INI::parseInt;
        /// Radius to scan for enemies to determine safety.
        m_supplyCenterSafeRadius: Real = 250.0, "SupplyCenterSafeRadius": INI::parseReal;
        m_aiDozerBoredRadiusModifier: Real = 2.0, "AIDozerBoredRadiusModifier": INI::parseReal;
        m_aiCrushesInfantry: bool = true, "AICrushesInfantry": INI::parseBool;
        /// If attacker is > this distance, don't retaliate.
        m_maxRetaliateDistance: Real = 210.0, "MaxRetaliationDistance": INI::parseReal;
        /// If we have friends within this radius, get them to help retaliate.
        m_retaliateFriendsRadius: Real = 120.0, "RetaliationFriendsRadius": INI::parseReal;
        m_sideInfo: Vec<AISideInfo>;
        m_sideBuildLists: Vec<AISideBuildList>;
        "SideInfo": parseSideInfo;
        "SkirmishBuildList": parseSkirmishBuildList;
    }
}

fn skillSet(i: usize) -> impl Fn(&mut INI, &mut [TSkillSet; 5], &mut Rules) -> Result<()> {
    move |ini, sets, rules| {
        sets[i] = TSkillSet::default();
        ini.initFromINI(&mut sets[i], rules)
    }
}
fn parseSkill(ini: &mut INI, set: &mut TSkillSet, rules: &mut Rules) -> Result<()> {
    if set.m_skills.len() < MAX_AI_UPGRADES as usize {
        let science = parseScience(ini, rules)?;
        if science != ScienceType::SCIENCE_INVALID && rules.TheScienceStore.findScienceInfo(science).is_some_and(|it| it.m_sciencePurchasePointCost != 0) {
            set.m_skills.push(science)
        }
    }
    Ok(())
}
fn parseSideInfo(ini: &mut INI, data: &mut TAiData, rules: &mut Rules) -> Result<()> {
    let side = ini.getNextToken()?;
    let known = data.m_sideInfo.iter().position(|it| &it.m_side[..] == side);
    let at = known.unwrap_or_else(|| {
        data.m_sideInfo.push(AISideInfo { m_side: side.into(), ..Default::default() });
        data.m_sideInfo.len() - 1
    });
    ini.initFromINI(&mut data.m_sideInfo[at], rules)
}
fn parseSkirmishBuildList(ini: &mut INI, data: &mut TAiData, rules: &mut Rules) -> Result<()> {
    let mut build = AISideBuildList { m_side: ini.getNextToken()?.into(), ..Default::default() };
    ini.initFromINI(&mut build, rules)?;
    data.m_sideBuildLists.retain(|it| it.m_side != build.m_side);
    data.m_sideBuildLists.push(build);
    Ok(())
}
impl TAiData {
    /// AI::parseAiDataDefinition. With a map it changes the data until the game ends: see `Rules::resetAIData`.
    pub fn parseAiDataDefinition(ini: &mut INI, rules: &mut Rules) -> Result<()> {
        let mut data = std::mem::take(&mut rules.TheAIData);
        if ini.getLoadType() == INILoadType::INI_LOAD_CREATE_OVERRIDES && rules.m_aiDataOfTheFiles.is_none() {
            rules.m_aiDataOfTheFiles = Some(Box::new(data.clone()))
        }
        let result = ini.initFromINI(&mut data, rules);
        rules.TheAIData = data;
        result
    }
}
impl Rules {
    pub fn resetAIData(&mut self) {
        if let Some(data) = self.m_aiDataOfTheFiles.take() {
            self.TheAIData = *data
        }
    }
}
