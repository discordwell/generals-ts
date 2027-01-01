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

//! Translated to Rust and changed: DeletionUpdate.cpp: it lives for so long, and then it is gone, without dying.

use crate::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct DeletionUpdate : UpdateModule, version 1 {
        /// frame we die on
        m_dieFrame: u32, save;
    }
}
class!(DeletionUpdate = classes::DELETION_UPDATE, private, is UpdateModule BehaviorModule);

impl DeletionUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<DeletionUpdateModuleData>(w, this);
            let me = own::<Self>(this);
            let delay = w.int(data.m_minFrames as i32, data.m_maxFrames as i32).max(1) as u32;
            w[me].m_dieFrame = w.getFrame() + delay;
            constructAsleep(w, this, delay)
        }),
        update: Some(|w, _| {
            destroyMyself(w);
            UPDATE_SLEEP_FOREVER
        }),
        ..ModuleClass::of::<Self>()
    };
    /// It is to live for so long from now on.
    pub fn setLifetimeRange(w: &mut Now, this: Idx<Self>, minFrames: u32, maxFrames: u32) {
        let Some(me) = w.owner::<_, Object>(this) else { return };
        let mut w = w.be(me);
        let delay = w.int(minFrames as i32, maxFrames as i32).max(1) as u32;
        w[this].m_dieFrame = w.getFrame().wrapping_add(delay);
        let this = w.mine(this);
        setWakeFrame(&mut w, this, delay)
    }
}
