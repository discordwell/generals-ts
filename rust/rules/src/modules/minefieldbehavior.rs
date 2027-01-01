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

//! Translated to Rust and changed: of MinefieldBehavior.cpp and MinefieldBehavior.h what INI files say.

use super::*;

/// They go off one after the other in one step. The game has 8 at most.
const MOST_VIRTUAL_MINES: u32 = 1000;
fn parseVirtualMines(ini: &mut INI) -> Result<u32> {
    Ok(INI::parseUnsignedInt(ini)?.min(MOST_VIRTUAL_MINES))
}

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct MinefieldBehaviorModuleData : UpdateModuleData {
        /// what happens when we detonate
        m_detonationWeapon: WeaponTemplateRef, "DetonationWeapon": parseWeaponTemplate;
        /// can we be triggered by allies, etc?
        m_detonatedBy: u32 = 1 << Relationship::ENEMIES.0 | 1 << Relationship::NEUTRAL.0, "DetonatedBy": INI::parseBitString32(TheRelationshipNames);
        m_stopsRegenAfterCreatorDies: bool = true, "StopsRegenAfterCreatorDies": INI::parseBool;
        /// if t, can't be killed normally
        m_regenerates: bool, "Regenerates": INI::parseBool;
        /// if f, workers don't detonate mines
        m_workersDetonate: bool, "WorkersDetonate": INI::parseBool;
        /// if above is true, how often to check
        m_creatorDeathCheckRate: u32 = LOGICFRAMES_PER_SECOND as u32, "CreatorDeathCheckRate": INI::parseDurationUnsignedInt;
        /// if nonzero, gradually scoot to dest pt
        m_scootFromStartingPointTime: u32, "ScootFromStartingPointTime": INI::parseDurationUnsignedInt;
        /// num of "virtual" mines we have
        m_numVirtualMines: u32 = 1, "NumVirtualMines": parseVirtualMines;
        m_repeatDetonateMoveThresh: Real = 1.0, "RepeatDetonateMoveThresh": INI::parseReal;
        m_healthPercentToDrainPerSecond: Real, "DegenPercentPerSecondAfterCreatorDies": INI::parsePercentToReal;
        /// object creaton list to make
        m_ocl: ObjectCreationListRef, "CreationList": parseObjectCreationList;
    }
}
module_data!(MinefieldBehaviorModuleData: UpdateModuleData);
