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

//! Translated to Rust and changed: of DeliverPayloadAIUpdate.cpp and DeliverPayloadAIUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct DeliverPayloadAIUpdateModuleData : AIUpdateModuleData {
        m_doorDelay: u32, "DoorDelay": INI::parseDurationUnsignedInt;
        /// How far away from target I can unload, plus how far after target I need to turn around at
        m_maxDistanceToTarget: Real, "DeliveryDistance": INI::parseReal;
        /// How many times I can re-approach
        m_maxNumberAttempts: i32, "MaxAttempts": INI::parseInt;
        /// How long to wait after entering Deliver state (to allow for doors opening)
        m_dropDelay: u32, "DropDelay": INI::parseDurationUnsignedInt;
        /// where to disgorge the guys, relative to me
        m_dropOffset: Coord3D, "DropOffset": INI::parseCoord3D;
        /// variance in dropping position among guys that I am dropping
        m_dropVariance: Coord3D, "DropVariance": INI::parseCoord3D;
        m_putInContainerName: AsciiString, "PutInContainer": INI::parseAsciiString;
        m_deliveryDecalTemplate: RadiusDecalTemplate, "DeliveryDecal": parseRadiusDecalTemplate;
        m_deliveryDecalRadius: Real, "DeliveryDecalRadius": INI::parseReal;
    }
}
module_data!(DeliverPayloadAIUpdateModuleData: AIUpdateModuleData);

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct DeliverPayloadData {
        /// Where the payload is created (offset by current bone number 01-xx)
        m_visibleDropBoneName: AsciiString, "VisibleDropBoneBaseName": INI::parseAsciiString;
        /// Visible subobject to show or hide (offset by current drop number 01-xx)
        m_visibleSubObjectName: AsciiString, "VisibleSubObjectBaseName": INI::parseAsciiString;
        m_visiblePayloadTemplateName: AsciiString, "VisiblePayloadTemplateName": INI::parseAsciiString;
        m_distToTarget: Real, "DeliveryDistance": INI::parseReal;
        m_preOpenDistance: Real, "PreOpenDistance": INI::parseReal;
        m_maxAttempts: i32 = 1, "MaxAttempts": INI::parseInt;
        m_dropOffset: Coord3D, "DropOffset": INI::parseCoord3D;
        m_dropVariance: Coord3D, "DropVariance": INI::parseCoord3D;
        m_dropDelay: u32, "DropDelay": INI::parseDurationUnsignedInt;
        m_fireWeapon: bool, "FireWeapon": INI::parseBool;
        m_selfDestructObject: bool, "SelfDestructObject": INI::parseBool;
        /// The number of visible bones to process.
        m_visibleNumBones: i32, "VisibleNumBones": INI::parseCount;
        m_diveStartDistance: Real, "DiveStartDistance": INI::parseReal;
        m_diveEndDistance: Real, "DiveEndDistance": INI::parseReal;
        m_strafingWeaponSlot: WeaponSlotType = WeaponSlotType(-1), "StrafingWeaponSlot": INI::parseLookupList(TheWeaponSlotTypeNamesLookupList);
        m_visibleItemsDroppedPerInterval: i32, "VisibleItemsDroppedPerInterval": INI::parseInt;
        m_inheritTransportVelocity: bool, "InheritTransportVelocity": INI::parseBool;
        /// Instead of parachuting to below the point of exit, go ahead and bunch up on the target
        m_isParachuteDirectly: bool, "ParachuteDirectly": INI::parseBool;
        m_exitPitchRate: Real, "ExitPitchRate": INI::parseAngularVelocityReal;
        m_strafeFX: FXListRef, "StrafeWeaponFX": parseFXList;
        m_strafeLength: Real, "StrafeLength": INI::parseReal;
        m_visiblePayloadWeaponTemplate: WeaponTemplateRef, "VisiblePayloadWeaponTemplate": parseWeaponTemplate;
        m_deliveryDecalTemplate: RadiusDecalTemplate, "DeliveryDecal": parseRadiusDecalTemplate;
        m_deliveryDecalRadius: Real, "DeliveryDecalRadius": INI::parseReal;
    }
}
