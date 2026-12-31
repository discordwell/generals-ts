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
use xfer::{Saved, Snapshot, Xfer, xferVersion};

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
    pub struct DeliverPayloadStateMachine : StateMachine, state {
        /// DeliveringState's
        m_dropDelayLeft: u32, state;
        m_didOpen: bool, state;
        /// ConsiderNewApproachState's
        m_numberEntriesToState: i32, state;
        /// RecoverFromOffMapState's
        m_reEntryFrame: u32, state;
    }
}
impl Snapshot for DeliverPayloadStateMachine {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        let (dropDelayLeft, didOpen, entries, reEntryFrame) =
            (&mut self.m_dropDelayLeft, &mut self.m_didOpen, &mut self.m_numberEntriesToState, &mut self.m_reEntryFrame);
        self.base.xferWith(xfer, |state, xfer| {
            xferVersion(xfer, 1)?;
            match state as i32 {
                DELIVERING => {
                    dropDelayLeft.xfer(xfer)?;
                    didOpen.xfer(xfer)
                }
                CONSIDER_NEW_APPROACH => entries.xfer(xfer),
                RECOVER_FROM_OFF_MAP => reEntryFrame.xfer(xfer),
                _ => Ok(()),
            }
        })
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
        m_deliverPayloadStateMachine: Option<DeliverPayloadStateMachine>, state;
        m_data: DeliverPayloadData, state;
    }
}
impl Snapshot for DeliverPayloadAIUpdate {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        let version = xferVersion(xfer, 5)?;
        self.base.xfer(xfer)?;
        self.m_targetPos.xfer(xfer)?;
        self.m_moveToPos.xfer(xfer)?;
        self.m_visibleItemsDelivered.xfer(xfer)?;
        self.m_diveState.xfer(xfer)?;
        let data = &mut self.m_data;
        data.m_visibleDropBoneName.xfer(xfer)?;
        data.m_visibleSubObjectName.xfer(xfer)?;
        data.m_visiblePayloadTemplateName.xfer(xfer)?;
        data.m_distToTarget.xfer(xfer)?;
        if version >= 5 {
            data.m_preOpenDistance.xfer(xfer)?
        }
        data.m_maxAttempts.xfer(xfer)?;
        data.m_dropOffset.xfer(xfer)?;
        data.m_dropVariance.xfer(xfer)?;
        data.m_dropDelay.xfer(xfer)?;
        data.m_fireWeapon.xfer(xfer)?;
        data.m_selfDestructObject.xfer(xfer)?;
        data.m_visibleNumBones.xfer(xfer)?;
        data.m_diveStartDistance.xfer(xfer)?;
        data.m_diveEndDistance.xfer(xfer)?;
        data.m_strafingWeaponSlot.xfer(xfer)?;
        data.m_visibleItemsDroppedPerInterval.xfer(xfer)?;
        data.m_inheritTransportVelocity.xfer(xfer)?;
        data.m_isParachuteDirectly.xfer(xfer)?;
        data.m_exitPitchRate.xfer(xfer)?;
        data.m_strafeLength.xfer(xfer)?;
        data.m_visiblePayloadWeaponTemplate.xfer(xfer)?;
        data.m_deliveryDecalTemplate.xfer(xfer)?;
        data.m_deliveryDecalRadius.xfer(xfer)?;
        xfer::present(&mut self.m_deliverPayloadStateMachine, xfer)?;
        Snapshot::xfer(&mut self.m_deliveryDecal, xfer)?;
        if version >= 2 {
            self.m_freeToExit.xfer(xfer)?
        }
        if version >= 3 {
            self.m_acceptingCommands.xfer(xfer)?
        }
        if version >= 4 { self.m_previousDistanceSqr.xfer(xfer) } else { Ok(()) }
    }
}
class!(DeliverPayloadAIUpdate = classes::DELIVER_PAYLOAD_AI_UPDATE, shared, is AIUpdateInterface UpdateModule BehaviorModule);

impl DeliverPayloadAIUpdate {
    pub const MODULE: ModuleClass = ModuleClass { update: Some(|_, _| later("DeliverPayloadAIUpdate.update")), ..ModuleClass::of::<Self>() };
}
