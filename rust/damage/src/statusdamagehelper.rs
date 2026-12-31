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

//! Translated to Rust and changed: StatusDamageHelper.cpp: a status that somebody has for a while, such as being marked.

use bitflags::DisabledMaskType;
use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct StatusDamageHelper : ObjectHelper, version 1 {
        m_statusToHeal: ObjectStatusTypes = ObjectStatusTypes::OBJECT_STATUS_NONE, save;
        m_frameToHeal: u32, save;
    }
}
class!(StatusDamageHelper = classes::STATUS_DAMAGE_HELPER, private, is ObjectHelper UpdateModule BehaviorModule);

impl StatusDamageHelper {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| w[own::<Self>(this)].setFirstFrame(UPDATE_SLEEP_FOREVER)),
        // We are sleep driven, so seeing an update means our timer is ready implicitly
        update: Some(|w, this| {
            Self::clearStatusCondition(w, this.cast());
            UPDATE_SLEEP_FOREVER
        }),
        disabledTypesToProcess: Some(|_, _| DisabledMaskType::ALL),
        ..ModuleClass::of::<Self>()
    };

    fn clearStatusCondition(w: &mut W, this: Mine<StatusDamageHelper>) {
        let (me, status) = (w.me(), w[this].m_statusToHeal);
        if status != ObjectStatusTypes::OBJECT_STATUS_NONE {
            w[me].setStatus(status, false);
            (w[this].m_statusToHeal, w[this].m_frameToHeal) = (ObjectStatusTypes::OBJECT_STATUS_NONE, 0)
        }
    }
    /// Object::doStatusDamage: he has this status for so many frames.
    pub fn doStatusDamage(w: &mut Now, obj: Obj, status: ObjectStatusTypes, duration: u32) {
        let Some(this) = of(w, obj) else { return };
        let until = w.getFrame() + duration;
        let mut w = w.be(obj);
        let this = w.mine(this);
        // Clear any different status we may have.  Re-getting the same status will just reset the timer
        if w[this].m_statusToHeal != status {
            Self::clearStatusCondition(&mut w, this)
        }
        w[obj].setStatus(status, true);
        (w[this].m_statusToHeal, w[this].m_frameToHeal) = (status, until);
        w.awaken(this, until)
    }
}

/// The helper of an object, if it has one
fn of(w: &Now, obj: Obj) -> Option<Idx<StatusDamageHelper>> {
    w[obj].m_more.and_then(|more| w[more].m_statusDamageHelper).and_then(|module| w.down(module))
}
