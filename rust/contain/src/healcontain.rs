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

//! Translated to Rust and changed: HealContain.cpp: a place in which one gets well, and which one leaves then.

use crate::opencontain::owner;
use crate::*;
use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct HealContain : OpenContain, version 1 {

    }
}
class!(HealContain = classes::HEAL_CONTAIN, shared, is OpenContain UpdateModule BehaviorModule);

impl HealContain {
    pub const MODULE: ModuleClass =
        ModuleClass { update: Some(|w, this| Self::update(w, this.cast())), contain: Some(&Self::CONTAIN), ..ModuleClass::of::<Self>() };
    const CONTAIN: ContainModuleInterface = ContainModuleInterface { isHealContain: |_, _| true, ..OpenContain::CONTAIN };

    /// for each of our objects, we give them a little health each frame so that when the the TimeTillHealed is up, the object will exit and be fully healed
    fn update(w: &mut W, this: Mine<HealContain>) -> SleepTime {
        let sleep = OpenContain::update(w, this.up());
        if w[this].getContainCount() > 0 {
            let me = w.me().idx();
            w.then(rank::DAMAGE, me, move |w| Self::healAll(w, this.idx()));
            return UPDATE_SLEEP_NONE;
        }
        sleep
    }
    fn healAll(w: &mut Now, this: Idx<HealContain>) {
        let (me, frames) = (owner(w, this.up()), data::<HealContainModuleData>(w, this).m_framesForFullHeal as Real);
        for obj in w[this].m_containList.clone() {
            // if we're done healing, we need to remove us from the healing container
            if w[obj].m_containedBy == Some(me) && healOne(w, obj, frames, Some(me)) {
                let template = w[obj].m_template;
                let exitDoor = ExitInterface::reserveDoorForExit(w, this.up(), template, Some(obj));
                if exitDoor != ExitDoorType::DOOR_NONE_AVAILABLE {
                    ExitInterface::exitObjectViaDoor(w, this.up(), obj, exitDoor)
                }
            }
        }
    }
}
