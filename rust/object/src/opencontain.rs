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

//! Translated to Rust and changed: OpenContain.h: what everybody has who holds others. What it does is in the crate `contain`.

use crate::*;
use bitflags::{KindOfMaskType, ModelConditionFlags};
use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use math::matrix3d::Matrix3D;
use std::collections::BTreeMap;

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
        m_passengersAllowedToFire: bool, "PassengersAllowedToFire": INI::parseBool;
        m_weaponBonusPassedToPassengers: bool, "WeaponBonusPassedToPassengers": INI::parseBool;
    }
}
module_data!(OpenContainModuleData: UpdateModuleData);

pub const MAX_FIRE_POINTS: usize = OpenContain_MAX_FIRE_POINTS as usize;
fields! {
    /// An open container can actually contain other objects
    #[derive(Clone)]
    pub struct OpenContain : UpdateModule, version 2 {
        /// the list of contained objects. Its length is the C++'s m_containListSize.
        m_containList: Vec<Obj>, save(with xfer::counted::<u32, _>);
        /// Mask of player that entered last, if any.
        m_playerEnteredMask: u16, save;
        /// last frame we did an un-loading sound
        m_lastUnloadSoundFrame: u32, save;
        m_lastLoadSoundFrame: u32, save;
        /// number of stealth units that can't be seen by enemy players.
        m_stealthUnitsContained: u32, save;
        /// When should I shut my door.
        m_doorCloseCountdown: u32, save;
        /// The Drawables current behavior state
        m_conditionState: ModelConditionFlags, save;
        m_firePoints: [Matrix3D; MAX_FIRE_POINTS] = [identity(); MAX_FIRE_POINTS], save(with xfer::rawAll);
        /// start firepoint index to use when building becomes occupied
        m_firePointStart: i32 = -1, save;
        /// next index to place objects at
        m_firePointNext: i32, save;
        /// how many entries in m_firePoint are valid
        m_firePointSize: i32, save;
        /// TRUE when no fire point bones exist in the art
        m_noFirePointsInArt: bool, save;
        /// Where units should move to after they have reached the "natural" rally point
        m_rallyPoint: Coord3D, save;
        /// Only move to the rally point if this is true
        m_rallyPointExists: bool, save;
        m_objectEnterExitInfo: BTreeMap<ObjectID, ObjectEnterExitType>, save(with xfer::countedMap::<u16, _, _>);
        /// Cycles from 1 to n and is used only in modules whose data has numberOfExitPaths > 1.
        m_whichExitPath: i32 = 1, save;
        /// promoted from the template data to the module for upgrade overriding access
        m_passengerAllowedToFire: bool, save(since 2);
        /// Don't serialize -- used for disabling sounds during payload creation.
        m_loadSoundsEnabled: bool = true, state;
    }
}
class!(OpenContain = classes::OPEN_CONTAIN, shared, open, is UpdateModule BehaviorModule);

impl OpenContain {
    pub fn getContainCount(&self) -> u32 {
        self.m_containList.len() as u32
    }
}
