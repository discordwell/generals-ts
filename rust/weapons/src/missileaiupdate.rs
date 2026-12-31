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

//! Translated to Rust and changed: of MissileAIUpdate.cpp and MissileAIUpdate.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct MissileAIUpdate : AIUpdateInterface, version 6 {
        /// When firing uphill, we aim high to clear the brow of the hill.
        m_originalTargetPos: Coord3D, save(since 2);
        /// the behavior state of the missile
        m_state: MissileAIUpdate_MissileStateType = MissileAIUpdate_MissileStateType::PRELAUNCH, save;
        /// time of state change
        m_stateTimestamp: u32, save;
        /// if nonzero, how often we update our target pos
        m_nextTargetTrackTime: u32 = 0x7fffffff, save;
        /// ID of object that launched us (INVALID_ID if not yet launched)
        m_launcherID: ObjectID = ObjectID::INVALID_ID, save;
        /// ID of object that I am rocketing towards (INVALID_ID if not yet launched)
        m_victimID: ObjectID = ObjectID::INVALID_ID, save;
        /// if true, missile will explode on contact
        m_isArmed: bool, save;
        /// how long 'til we run out of fuel
        m_fuelExpirationDate: u32, save;
        /// when zero, ok to start turning
        m_noTurnDistLeft: Real, save;
        m_maxAccel: Real = 99999.0, save;
        /// weapon to fire at end (or null)
        m_detonationWeaponTmpl: WeaponTemplateRef, save;
        m_exhaustSysTmpl: ParticleSystemTemplateRef, save;
        /// Was I originally shot at a moving object?
        m_isTrackingTarget: bool, save;
        m_prevPos: Coord3D, save(since 3);
        m_extraBonusFlags: u32, save(since 4);
        /// our exhaust particle system (if any)
        m_exhaustID: ParticleSystemID = ParticleSystemID::INVALID_PARTICLE_SYSTEM_ID, save(since 4);
        /// The frame in which the missile will get distracted by decoy countermeasures.
        m_framesTillDecoyed: u32, save(since 5);
        /// if true, missile will not cause damage when it detonates. (Used for flares).
        m_noDamage: bool, save(since 5);
        /// No target, just shooting at a scattered position. Nobody sets it, also in the original, so a missile can be jammed more than once.
        m_isJammed: bool, save(since 6);
    }
}
class!(MissileAIUpdate = classes::MISSILE_AI_UPDATE, shared, is AIUpdateInterface UpdateModule BehaviorModule);

impl MissileAIUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|_, _| later("MissileAIUpdate.update")),
        onDelete: Some(|_, _| notYet("MissileAIUpdate.onDelete")),
        ..ModuleClass::of::<Self>()
    };
}
