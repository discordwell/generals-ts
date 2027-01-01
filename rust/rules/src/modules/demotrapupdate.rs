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

//! Translated to Rust and changed: of DemoTrapUpdate.cpp and DemoTrapUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct DemoTrapUpdateModuleData : BehaviorModuleData {
        m_detonationWeaponTemplate: WeaponTemplateRef, "DetonationWeapon": parseWeaponTemplate;
        m_ignoreKindOf: KindOfMaskType, "IgnoreTargetTypes": KindOfMaskType::parseFromINI;
        m_manualModeWeaponSlot: WeaponSlotType = WeaponSlotType::PRIMARY_WEAPON, "ManualModeWeaponSlot": INI::parseLookupList(TheWeaponSlotTypeNamesLookupList);
        m_detonationWeaponSlot: WeaponSlotType = WeaponSlotType::PRIMARY_WEAPON, "DetonationWeaponSlot": INI::parseLookupList(TheWeaponSlotTypeNamesLookupList);
        m_proximityModeWeaponSlot: WeaponSlotType = WeaponSlotType::PRIMARY_WEAPON, "ProximityModeWeaponSlot": INI::parseLookupList(TheWeaponSlotTypeNamesLookupList);
        m_triggerDetonationRange: Real, "TriggerDetonationRange": INI::parseReal;
        m_scanFrames: u32, "ScanRate": INI::parseDurationUnsignedInt;
        m_defaultsToProximityMode: bool, "DefaultProximityMode": INI::parseBool;
        m_friendlyDetonation: bool, "AutoDetonationWithFriendsInvolved": INI::parseBool;
        m_detonateWhenKilled: bool, "DetonateWhenKilled": INI::parseBool;
    }
}
module_data!(DemoTrapUpdateModuleData: BehaviorModuleData);
