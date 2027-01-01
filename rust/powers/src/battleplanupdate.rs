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

//! Translated to Rust and changed: of BattlePlanUpdate.cpp and BattlePlanUpdate.h what a module has and what the original saves of it.

use bitflags::KindOfMaskType;
use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct BattlePlanBonuses, state {
        m_armorScalar: Real, state;
        /// Represents having weapon bonuses for bombardment plan
        m_bombardment: i32, state;
        /// Represents having weapon bonuses for searchAndDestroy plan
        m_searchAndDestroy: i32, state;
        /// Represents having weapon bonuses for holdTheLine plan
        m_holdTheLine: i32, state;
        m_sightRangeScalar: Real, state;
        m_validKindOf: KindOfMaskType, state;
        m_invalidKindOf: KindOfMaskType, state;
    }
}

xfer::saved_fields!(BattlePlanBonuses { m_armorScalar m_bombardment m_searchAndDestroy m_holdTheLine m_sightRangeScalar m_validKindOf m_invalidKindOf });
fields! {
    #[derive(Clone)]
    pub struct BattlePlanUpdate : SpecialPowerUpdateModule, version 1 {
        /// The current battle plan displayed by the building (includes packing & unpacking)
        m_currentPlan: BattlePlanStatus = BattlePlanStatus::PLANSTATUS_NONE, save;
        /// The user desired battle plan
        m_desiredPlan: BattlePlanStatus = BattlePlanStatus::PLANSTATUS_NONE, save;
        /// The current battle plan that is affecting troops!
        m_planAffectingArmy: BattlePlanStatus = BattlePlanStatus::PLANSTATUS_NONE, save;
        m_status: TransitionStatus = TransitionStatus::TRANSITIONSTATUS_IDLE, save;
        m_nextReadyFrame: u32, save;
        m_invalidSettings: bool, save;
        m_centeringTurret: bool, save;
        m_bonuses: BattlePlanBonuses, save;
        /// vision object - hang on to this so we can delete it on destruction
        m_visionObjectID: ObjectID = ObjectID::INVALID_ID, save;
        m_specialPowerModule: Option<Idx<SpecialPowerModule>>, state;
    }
}
class!(BattlePlanUpdate = classes::BATTLE_PLAN_UPDATE, private, is SpecialPowerUpdateModule UpdateModule BehaviorModule);

impl BattlePlanUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<BattlePlanUpdateModuleData>(w, this);
            let me = own::<Self>(this);
            let bonuses = &mut w[me].m_bonuses;
            (bonuses.m_armorScalar, bonuses.m_sightRangeScalar) = (1.0, 1.0);
            (bonuses.m_validKindOf, bonuses.m_invalidKindOf) = (data.m_validMemberKindOf, data.m_invalidMemberKindOf)
        }),
        update: Some(|_, _| later("BattlePlanUpdate.update")),
        onObjectCreated: Some(|_, _| notYet("BattlePlanUpdate.onObjectCreated")),
        onDelete: Some(|_, _| notYet("BattlePlanUpdate.onDelete")),
        onCapture: Some(|_, _, _, _| notYet("BattlePlanUpdate.onCapture")),
        loadPostProcess: Some(|_, _| notYet("BattlePlanUpdate.loadPostProcess")),
        ..ModuleClass::of::<Self>()
    };
}
