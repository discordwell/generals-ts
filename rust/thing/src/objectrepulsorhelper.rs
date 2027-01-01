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

//! Translated to Rust and changed: ObjectRepulsorHelper.cpp: a civilian who was hurt frightens others for a while (Object::setRepulsor), and then no more.

use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct ObjectRepulsorHelper : ObjectHelper, version 1 {

    }
}
class!(ObjectRepulsorHelper = classes::OBJECT_REPULSOR_HELPER, private, is ObjectHelper UpdateModule BehaviorModule);

impl ObjectRepulsorHelper {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|w, _| {
            let me = w.me();
            w[me].setStatus(ObjectStatusTypes::OBJECT_STATUS_REPULSOR, false);
            // then go back to sleep until we are forcibly awakened.
            UPDATE_SLEEP_FOREVER
        }),
        ..ModuleClass::of::<Self>()
    };
}
