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

//! Translated to Rust and changed: of RiderChangeContain.cpp and RiderChangeContain.h what INI files say.

use super::*;

pub const MAX_RIDERS: i32 = 8;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct RiderInfo {
        m_templateName: AsciiString;
        m_weaponSetFlag: WeaponSetType = WeaponSetType::WEAPONSET_VETERAN;
        m_modelConditionFlagType: ModelConditionFlagType;
        m_objectStatusType: ObjectStatusTypes = ObjectStatusTypes::OBJECT_STATUS_NONE;
        m_commandSet: AsciiString;
        m_locomotorSetType: LocomotorSetType;
    }
}

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct RiderChangeContainModuleData : TransportContainModuleData {
        m_riders: [RiderInfo; MAX_RIDERS as usize], "Rider1": place(0, parseRiderInfo), "Rider2": place(1, parseRiderInfo), "Rider3": place(2, parseRiderInfo), "Rider4": place(3, parseRiderInfo), "Rider5": place(4, parseRiderInfo), "Rider6": place(5, parseRiderInfo), "Rider7": place(6, parseRiderInfo), "Rider8": place(7, parseRiderInfo);
        m_scuttleFrames: u32, "ScuttleDelay": INI::parseDurationUnsignedInt;
        m_scuttleState: ModelConditionFlagType = ModelConditionFlagType::MODELCONDITION_TOPPLED, "ScuttleStatus": INI::parseIndexList(ModelConditionFlags::getBitNames());
    }
}
module_data!(RiderChangeContainModuleData: TransportContainModuleData);

fn parseRiderInfo(ini: &mut INI) -> Result<RiderInfo> {
    Ok(RiderInfo {
        m_templateName: ini.getNextToken()?.into(),
        m_modelConditionFlagType: INI::parseIndexList(ModelConditionFlags::getBitNames())(ini)?,
        m_weaponSetFlag: INI::parseIndexList(WeaponSetFlags::getBitNames())(ini)?,
        m_objectStatusType: INI::parseIndexList(ObjectStatusMaskType::getBitNames())(ini)?,
        m_commandSet: ini.getNextToken()?.into(),
        m_locomotorSetType: INI::parseIndexList(TheLocomotorSetNames)(ini)?,
    })
}
