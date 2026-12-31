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

//! Translated to Rust and changed: of DeliverPayloadAIUpdate.cpp and DeliverPayloadAIUpdate.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;
use text::AsciiString;

fields! {
    #[derive(Clone)]
    pub struct DeliverPayloadData, state {
        /// Where the payload is created (offset by current bone number 01-xx)
        m_visibleDropBoneName: AsciiString, state;
        /// Visible subobject to show or hide (offset by current drop number 01-xx)
        m_visibleSubObjectName: AsciiString, state;
        m_visiblePayloadTemplateName: AsciiString, state;
        m_distToTarget: Real, state;
        m_preOpenDistance: Real, state;
        m_maxAttempts: i32 = 1, state;
        m_dropOffset: Coord3D, state;
        m_dropVariance: Coord3D, state;
        m_dropDelay: u32, state;
        m_fireWeapon: bool, state;
        m_selfDestructObject: bool, state;
        /// The number of visible bones to process.
        m_visibleNumBones: i32, state;
        m_diveStartDistance: Real, state;
        m_diveEndDistance: Real, state;
        m_strafingWeaponSlot: WeaponSlotType = WeaponSlotType(-1), state;
        m_visibleItemsDroppedPerInterval: i32, state;
        m_inheritTransportVelocity: bool, state;
        /// Instead of parachuting to below the point of exit, go ahead and bunch up on the target
        m_isParachuteDirectly: bool, state;
        m_exitPitchRate: Real, state;
        m_strafeFX: FXListRef, state;
        m_strafeLength: Real, state;
        m_visiblePayloadWeaponTemplate: WeaponTemplateRef, state;
        m_deliveryDecalTemplate: RadiusDecalTemplate, state;
        m_deliveryDecalRadius: Real, state;
    }
}

fields! {
    #[derive(Clone)]
    pub struct DeliverPayloadAIUpdate : AIUpdateInterface, state {
        /// Where I plan to deliver my little friends, if obj is null
        m_targetPos: Coord3D, state;
        /// Where I am moving to.
        m_moveToPos: Coord3D, state;
        m_visibleItemsDelivered: i32, state;
        m_diveState: DeliverPayloadAIUpdate_DiveState = DeliverPayloadAIUpdate_DiveState::DIVESTATE_PREDIVE, state;
        m_deliveryDecal: RadiusDecal, state;
        m_freeToExit: bool, state;
        m_acceptingCommands: bool = true, state;
        m_previousDistanceSqr: Real, state;
        /// Controls my special logic
        m_deliverPayloadStateMachine: Option<StateMachine>, state;
        m_data: DeliverPayloadData, state;
    }
}
class!(DeliverPayloadAIUpdate = classes::DELIVER_PAYLOAD_AI_UPDATE, shared, is AIUpdateInterface UpdateModule BehaviorModule);
// XFER 5

impl DeliverPayloadAIUpdate {
    pub const MODULE: ModuleClass = ModuleClass { update: Some(|_, _| later("DeliverPayloadAIUpdate.update")), ..ModuleClass::unsaved::<Self>() };
}
