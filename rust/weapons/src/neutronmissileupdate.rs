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

//! Translated to Rust and changed: of NeutronMissileUpdate.cpp and NeutronMissileUpdate.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct NeutronMissileUpdate : UpdateModule, version 1 {
        m_state: NeutronMissileUpdate_MissileStateType = NeutronMissileUpdate_MissileStateType::PRELAUNCH, save;
        m_targetPos: Coord3D, save;
        m_intermedPos: Coord3D, save;
        /// ID of object that launched us (zero if not yet launched)
        m_launcherID: ObjectID = ObjectID::INVALID_ID, save;
        /// where to fire the missile from
        m_attach_wslot: WeaponSlotType = WeaponSlotType::PRIMARY_WEAPON, save;
        m_attach_specificBarrelToUse: i32, save;
        m_accel: Coord3D, save;
        m_vel: Coord3D, save;
        /// time of state change
        m_stateTimestamp: u32, save;
        m_isLaunched: bool, save;
        /// if true, missile will explode on contact
        m_isArmed: bool, save;
        /// when zero, ok to start turning
        m_noTurnDistLeft: Real, save;
        m_reachedIntermediatePos: bool = true, save;
        m_frameAtLaunch: u32, save;
        m_heightAtLaunch: Real, save;
        m_deliveryDecal: RadiusDecal, save(snapshot);
        m_exhaustSysTmpl: ParticleSystemTemplateRef, save;
    }
}
class!(NeutronMissileUpdate = classes::NEUTRON_MISSILE_UPDATE, private, is UpdateModule BehaviorModule);

impl NeutronMissileUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<NeutronMissileUpdateModuleData>(w, this);
            let me = own::<Self>(this);
            (w[me].m_noTurnDistLeft, w[me].m_stateTimestamp) = (data.m_initialDist, w.getFrame())
        }),
        update: Some(|_, _| later("NeutronMissileUpdate.update")),
        onDie: Some(|_, _, _| notYet("NeutronMissileUpdate.onDie")),
        ..ModuleClass::of::<Self>()
    };
}
