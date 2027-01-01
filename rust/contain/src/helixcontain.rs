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

//! Translated to Rust and changed: of HelixContain.cpp and HelixContain.h what a module has and what the original saves of it.

use crate::*;
use enums::*;
use fields::fields;
use object::*;
use xfer::{Saved, Snapshot, Xfer, xferVersion};

fields! {
    #[derive(Clone)]
    pub struct HelixContain : TransportContain, state {
        m_portableStructureID: ObjectID = ObjectID::INVALID_ID, state;
    }
}
impl Snapshot for HelixContain {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        // Before its base, in the C++ too
        if xferVersion(xfer, 2)? >= 2 {
            self.m_portableStructureID.xfer(xfer)?
        }
        self.base.xfer(xfer)
    }
}
class!(HelixContain = classes::HELIX_CONTAIN, shared, is TransportContain OpenContain UpdateModule BehaviorModule);

impl HelixContain {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|_, _| later("HelixContain.update")),
        onObjectCreated: Some(|_, _| notYet("HelixContain.onObjectCreated")),
        onDelete: Some(|_, _| notYet("HelixContain.onDelete")),
        onDie: Some(|_, _, _| notYet("HelixContain.onDie")),
        onBodyDamageStateChange: Some(|_, _, _, _, _| notYet("HelixContain.onBodyDamageStateChange")),
        onCapture: Some(|_, _, _, _| notYet("HelixContain.onCapture")),
        contain: Some(&ContainModuleInterface {
            friend_getRider: |w, this| w.down::<_, HelixContain>(this).and_then(|this| w.findObjectByID(w[this].m_portableStructureID)),
            ..OpenContain::CONTAIN
        }),
        ..ModuleClass::of::<Self>()
    };
}
