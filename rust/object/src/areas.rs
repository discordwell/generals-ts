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

//! Translated to Rust and changed: ActiveBody.h, OpenContain.h, AIUpdate.h and Weapon.h, as far as others look into these classes: their fields, and what a row knows of itself. The pieces of these areas make them whole.

use crate::*;
use bitflags::KindOfMaskType;
use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use world::{Idx, UpdateModule};

fields! {
    #[derive(Clone)]
    pub struct ActiveBodyModuleData : UpdateModuleData {
        m_maxHealth: Real, "MaxHealth": INI::parseReal;
        m_initialHealth: Real, "InitialHealth": INI::parseReal;
        /// Until an object has its ArmorSet
        m_armor: ArmorTemplateRef;
    }
}
module_data!(ActiveBodyModuleData: UpdateModuleData);
fields! {
    /// BodyModule and ActiveBody. What of it a saved game holds is written by hand, since a list stands in the middle: that comes with the piece `damage`.
    #[derive(Clone)]
    pub struct ActiveBody : BehaviorModule, state {
        m_damageScalar: Real = 1.0, state;
        m_currentHealth: Real, state;
        /// previous health value before current health change op
        m_prevHealth: Real, state;
        m_maxHealth: Real, state;
        m_initialHealth: Real, state;
        m_curDamageState: BodyDamageType, state;
        /// store the last DamageInfo object that we received
        m_lastDamageInfo: DamageInfo, state;
        /// So we don't think we just got damaged on the first frame
        m_lastDamageTimestamp: u32 = 0xffffffff, state;
        m_lastHealingTimestamp: u32 = 0xffffffff, state;
        m_lastDamageCleared: bool, state;
        m_indestructible: bool, state;
    }
}
impl ActiveBody {
    pub fn new(data: &ActiveBodyModuleData) -> Self {
        ActiveBody {
            m_currentHealth: data.m_initialHealth,
            m_prevHealth: data.m_initialHealth,
            m_maxHealth: data.m_maxHealth,
            m_initialHealth: data.m_initialHealth,
            ..Default::default()
        }
    }
}

fields! {
    /// What the first containers ask for: the whole declaration comes out of tools/rustfields.ts.
    #[derive(Clone)]
    pub struct OpenContainModuleData : UpdateModuleData {
        /// how many things we can have inside (-1 = "I don't care")
        m_containMax: i32 = -1, "ContainMax": INI::parseInt;
        m_damagePercentageToUnits: Real, "DamagePercentToUnits": INI::parsePercentToReal;
        /// Turn off the hardcoded burn death when killing guys in transport
        m_isBurnedDeathToUnits: bool = true, "BurnedDeathToUnits": INI::parseBool;
        /// objects must have at least one of these kind of bits set to be contained by us
        m_allowInsideKindOf: KindOfMaskType = KindOfMaskType::ALL, "AllowInsideKindOf": KindOfMaskType::parseFromINI;
        /// objects must have NONE of these kind of bits set to be contained by us
        m_forbidInsideKindOf: KindOfMaskType, "ForbidInsideKindOf": KindOfMaskType::parseFromINI;
    }
}
module_data!(OpenContainModuleData: UpdateModuleData);
fields! {
    /// An open container can actually contain other objects
    #[derive(Clone)]
    pub struct OpenContain : UpdateModule, state {
        m_containList: Vec<Obj>, state;
        m_stealthUnitsContained: u32, state;
        m_playerEnteredMask: u16, state;
        m_lastUnloadSoundFrame: u32, state;
        m_lastLoadSoundFrame: u32, state;
        m_rallyPoint: Coord3D, state;
        m_rallyPointExists: bool, state;
        m_whichExitPath: i32 = 1, state;
        m_passengerAllowedToFire: bool, state;
    }
}
impl OpenContain {
    pub fn getContainCount(&self) -> u32 {
        self.m_containList.len() as u32
    }
}

fields! {
    #[derive(Clone)]
    pub struct AIUpdateInterface : UpdateModule, state {
        m_currentVictimID: ObjectID, state;
        /// m_stateMachine's goal
        m_goalObjectID: ObjectID, state;
        m_ignoreObstacleID: ObjectID, state;
        m_attitude: AttitudeType = AttitudeType::AI_NORMAL, state;
        m_locomotorGoalAngle: Option<Real>, state;
        m_locomotorGoalPosition: Option<Coord3D>, state;
        m_canTurnInPlace: bool, state;
        m_targeters: u32, state;
        /// What it does now, while there are no states but these
        m_attackState: Option<Idx<AIAttackState>>, state;
    }
}
fields! {
    /// AIAttackState: a state that encloses a machine of its own. The original makes the machine when an attack begins and deletes it when it ends; here a unit keeps the rows, so no turn has to make one.
    #[derive(Clone)]
    pub struct AIAttackState, state {
        /// The machine is there, for the C++.
        m_isActive: bool, state;
        m_attackMachine: StateMachine, state;
        m_victimTeam: Option<Idx<Team>>, state;
        m_originalVictimPos: Coord3D, state;
        m_isAttackingObject: bool = true, state;
        m_isForceAttacking: bool, state;
        /// AIAttackAimAtTargetState's
        m_canTurnInPlace: bool, state;
        m_setLocomotor: bool, state;
    }
}
pub const INVALID_STATE_ID: u32 = 999999;
fields! {
    /// A finite state machine: plain numbers in the row of whoever has it. What its states do and where they lead stands in a table that all machines of a class share.
    #[derive(Clone)]
    pub struct StateMachine, state {
        /// If nonzero, we are sleeping 'till this frame.
        m_sleepTill: u32, state;
        m_defaultStateID: u32 = INVALID_STATE_ID, state;
        m_currentState: u32 = INVALID_STATE_ID, state;
        m_goalObjectID: ObjectID, state;
        m_goalPosition: Coord3D, state;
        m_locked: bool, state;
        /// If initDefaultState has been called.
        m_defaultStateInited: bool, state;
    }
}

fields! {
    #[derive(Clone)]
    pub struct Weapon, state {
        m_template: WeaponTemplateRef, state;
        m_wslot: WeaponSlotType, state;
        m_status: WeaponStatus = WeaponStatus::OUT_OF_AMMO, state;
        m_ammoInClip: u32, state;
        m_whenWeCanFireAgain: u32, state;
        m_whenPreAttackFinished: u32, state;
        m_whenLastReloadStarted: u32, state;
        m_lastFireFrame: u32, state;
        m_maxShotCount: i32 = 0x7fffffff, state;
    }
}

class!(PhysicsBehavior = classes::PHYSICS_BEHAVIOR, shared, is UpdateModule BehaviorModule);
class!(ActiveBody = classes::ACTIVE_BODY, shared, is BehaviorModule);
class!(OpenContain = classes::OPEN_CONTAIN, shared, open, is UpdateModule BehaviorModule);
class!(AIUpdateInterface = classes::AI_UPDATE_INTERFACE, shared, open, is UpdateModule BehaviorModule);
