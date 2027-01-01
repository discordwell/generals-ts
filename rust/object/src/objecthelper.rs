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

//! Translated to Rust and changed: of ObjectHelper.cpp and ObjectHelper.h what a module has and what the original saves of it.

use crate::*;
use enums::{ModelConditionFlagType, ObjectStatusTypes};
use fields::fields;

fields! {
    #[derive(Clone)]
    pub struct ObjectHelper : UpdateModule, version 1 {

    }
}
class!(ObjectHelper = classes::OBJECT_HELPER, private, open, is UpdateModule BehaviorModule);

impl ObjectHelper {
    pub const MODULE: ModuleClass = ModuleClass { constructor: Some(|w, this| constructAsleep(w, this, UPDATE_SLEEP_FOREVER)), ..ModuleClass::of::<Self>() };
}

/// Nothing ends at this frame.
const NEVER: u32 = 0;
/// How long a damaged civilian frightens others
const REPULSOR_FRAMES: i32 = 2 * 30;

/// ObjectHelper::sleepUntil
fn sleepUntil(w: &mut Now, helper: Option<Idx<BehaviorModule>>, when: u32) {
    let Some(helper) = helper else { return };
    let (Some(me), now) = (w.owner::<_, Object>(helper), w.getFrame()) else { return };
    let mut w = w.be(me);
    let helper = w.mine(helper).cast::<UpdateModule>();
    setWakeFrame(&mut w, helper, when.wrapping_sub(now).clamp(1, UPDATE_SLEEP_FOREVER))
}
impl Object {
    /// This allows all special condition states to reset after a specified delay. Only one works at a time: it clears any others.
    pub fn setSpecialModelConditionState(w: &mut Now, this: Obj, set: ModelConditionFlagType, frames: u32) {
        Self::clearSpecialModelConditionStates(&mut w.be(this), this);
        w[this].m_modelCondition.set(set, true);
        let until = w.getFrame().wrapping_add(frames.max(1));
        w[this].m_smcUntil = until;
        let helper = w[this].m_more.and_then(|more| w[more].m_smcHelper);
        sleepUntil(w, helper, until)
    }
    /// Of whose turn it is, too.
    pub fn clearSpecialModelConditionStates(w: &mut W, this: Obj) {
        let me = w.mine(this);
        w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_SPECIAL_CHEERING, false);
        w[me].m_smcUntil = NEVER
    }
    /// Damaged repulsable civilians scare (repulse) other civs, but only for a short amount of time... use the repulsor helper to turn off repulsion shortly.
    pub fn setRepulsor(w: &mut Now, this: Obj, set: bool) {
        if w[this].testStatus(ObjectStatusTypes::OBJECT_STATUS_REPULSOR) == set {
            return;
        }
        w[this].setStatus(ObjectStatusTypes::OBJECT_STATUS_REPULSOR, set);
        if set {
            let until = w.getFrame().wrapping_add(frames(w, REPULSOR_FRAMES));
            let helper = w[this].m_more.and_then(|more| w[more].m_repulsorHelper);
            sleepUntil(w, helper, until)
        }
    }
}
