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

//! Translated to Rust and changed: of MobMemberSlavedUpdate.cpp and MobMemberSlavedUpdate.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use math::basetype::RGBColor;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct MobMemberSlavedUpdate : UpdateModule, version 1 {
        /// To whom we are enslaved
        m_slaver: ObjectID = ObjectID::INVALID_ID, save;
        m_framesToWait: i32, save;
        m_mobState: MobStates = MobStates::MOB_STATE_NONE, save;
        m_personalColor: RGBColor, save;
        m_primaryVictimID: ObjectID = ObjectID::INVALID_ID, save;
        m_squirrellinessRatio: Real, save;
        m_isSelfTasking: bool, save;
        ///  how many consecutive times have I remained far outside the catchup radius. This is a failsafe to make sure that an individual mobmember does not get isolated from his buddies, thus causing the mob to become invincible, since they will continue to bud around the nexus

        m_catchUpCrisisTimer: u32, save;
    }
}
class!(MobMemberSlavedUpdate = classes::MOB_MEMBER_SLAVED_UPDATE, private, is UpdateModule BehaviorModule);

impl MobMemberSlavedUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let me = own::<Self>(this);
            let wait = w.int(0, 20);
            let mut shade = || w.real(0.2, 0.4);
            let (red, green, blue) = (shade(), shade(), shade());
            w[me].m_framesToWait = frames(w, wait) as i32;
            w[me].m_personalColor = RGBColor { red, green, blue }
        }),
        update: Some(|_, _| later("MobMemberSlavedUpdate.update")),
        onObjectCreated: Some(|_, _| notYet("MobMemberSlavedUpdate.onObjectCreated")),
        ..ModuleClass::of::<Self>()
    };
}
