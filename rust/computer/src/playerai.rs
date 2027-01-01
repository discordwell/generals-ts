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

//! Translated to Rust and changed: what Player.cpp hands on to whoever plays for him: the scripts of a map and of a side call it. A player who sits at a screen does none of it.

use crate::*;
use members::members;
use text::AsciiString;

fn skirmish(w: &W, this: Idx<Player>) -> Option<Idx<AISkirmishPlayer>> {
    w.down(w[this].m_ai?)
}

#[members(PlayerAI)]
impl Player {
    /// Find any things that build stuff & add them to the build list.  Then build any initially built buildings.
    pub fn newMap(w: &mut Now, this: Idx<Player>) {
        with(w, this, AIPlayer::newMap)
    }
    /// Do a priority build.
    pub fn buildSpecificTeam(w: &mut Now, this: Idx<Player>, teamProto: Idx<TeamPrototype>) {
        with(w, this, |w, ai| AIPlayer::buildSpecificAITeam(w, ai, teamProto, true))
    }
    pub fn recruitSpecificTeam(w: &mut Now, this: Idx<Player>, teamProto: Idx<TeamPrototype>, recruitRadius: Real) {
        with(w, this, |w, ai| AIPlayer::recruitSpecificAITeam(w, ai, teamProto, recruitRadius))
    }
    /// Towards the middle of the map, or on the flanks
    pub fn buildBaseDefense(w: &mut Now, this: Idx<Player>, flank: bool) {
        if let Some(ai) = skirmish(w, this) {
            AISkirmishPlayer::buildAIBaseDefense(w, ai, flank)
        }
    }
    pub fn buildBaseDefenseStructure(w: &mut Now, this: Idx<Player>, thingName: &AsciiString, flank: bool) {
        if let Some(ai) = skirmish(w, this) {
            AISkirmishPlayer::buildAIBaseDefenseStructure(w, ai, thingName, flank)
        }
    }
    pub fn buildSpecificBuilding(w: &mut Now, this: Idx<Player>, thingName: &AsciiString) {
        if let Some(ai) = skirmish(w, this).filter(|ai| !StandInPlayer::hasMore(w, ai.up(), thingName)) {
            AISkirmishPlayer::buildSpecificAIBuilding(w, ai, thingName)
        }
    }
    pub fn buildBySupplies(w: &mut Now, this: Idx<Player>, minimumCash: i32, thingName: &AsciiString) {
        with(w, this, |w, ai| {
            if !StandInPlayer::hasMore(w, ai, thingName) {
                AIPlayer::buildBySupplies(w, ai, minimumCash, thingName)
            }
        })
    }
    pub fn buildSpecificBuildingNearestTeam(w: &mut Now, this: Idx<Player>, thingName: &AsciiString, team: Idx<Team>) {
        with(w, this, |w, ai| AIPlayer::buildSpecificBuildingNearestTeam(w, ai, thingName, team))
    }
    pub fn buildUpgrade(w: &mut Now, this: Idx<Player>, upgrade: &AsciiString) {
        with(w, this, |w, ai| AIPlayer::buildUpgrade(w, ai, upgrade))
    }
    /// None: there is no such place, and the C++ gives 0, 0, 0.
    pub fn calcClosestConstructionZoneLocation(w: &Now, this: Idx<Player>, constructTemplate: ThingTemplateRef, location: &Coord3D) -> Option<Coord3D> {
        AIPlayer::calcClosestConstructionZoneLocation(w, w[this].m_ai?, constructTemplate, location)
    }
    pub fn isSupplySourceSafe(w: &mut Now, this: Idx<Player>, minSupplies: i32) -> bool {
        w[this].m_ai.is_none_or(|ai| AIPlayer::isSupplySourceSafe(w, ai, minSupplies))
    }
    pub fn isSupplySourceAttacked(w: &mut Now, this: Idx<Player>) -> bool {
        w[this].m_ai.is_some_and(|ai| AIPlayer::isSupplySourceAttacked(w, ai))
    }
    pub fn guardSupplyCenter(w: &mut Now, this: Idx<Player>, team: Idx<Team>, minSupplies: i32) {
        with(w, this, |w, ai| AIPlayer::guardSupplyCenter(w, ai, team, minSupplies))
    }
    pub fn setTeamDelaySeconds(w: &mut Now, this: Idx<Player>, delay: i32) {
        with(w, this, |w, ai| w[ai].m_teamSeconds = delay)
    }
    pub fn repairStructure(w: &mut Now, this: Idx<Player>, structureID: ObjectID) {
        with(w, this, |w, ai| AIPlayer::repairStructure(w, ai, structureID))
    }
    /// `way`: a way through the map, from waypoint to waypoint. True: a bridge on it is broken, and a dozer goes there.
    pub fn checkBridges(w: &mut Now, this: Idx<Player>, unit: Obj, way: &[Coord3D]) -> bool {
        skirmish(w, this).is_some_and(|ai| AISkirmishPlayer::checkBridges(w, ai, unit, way))
    }
    pub fn computeSuperweaponTarget(
        w: &mut Now,
        this: Idx<Player>,
        power: SpecialPowerTemplateRef,
        player: Idx<Player>,
        weaponRadius: Real,
    ) -> Option<Coord3D> {
        let ai = w[this].m_ai?;
        AIPlayer::computeSuperweaponTarget(w, ai, power, player, weaponRadius)
    }
    pub fn getCurrentEnemy(w: &mut Now, this: Idx<Player>) -> Option<Idx<Player>> {
        let ai = w[this].m_ai?;
        AIPlayer::getAiEnemy(w, ai)
    }
    pub fn getAiBaseCenter(w: &W, this: Idx<Player>) -> Option<Coord3D> {
        AIPlayer::getBaseCenter(w, w[this].m_ai?)
    }
    pub fn getPlayerDifficulty(w: &W, this: Idx<Player>) -> GameDifficulty {
        w[this].m_ai.map_or_else(|| ScriptEngine_getGlobalDifficulty(w), |ai| w[ai].m_difficulty)
    }
    pub fn friend_setSkillset(w: &mut Now, this: Idx<Player>, skillSet: i32) {
        with(w, this, |w, ai| w[ai].m_skillsetSelector = skillSet)
    }
}
