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

//! Translated to Rust and changed: of OverlordContain.cpp and OverlordContain.h what a module has and what the original saves of it.

use crate::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct OverlordContain : TransportContain, version 1 {
        m_redirectionActivated: bool, save;
    }
}
class!(OverlordContain = classes::OVERLORD_CONTAIN, shared, is TransportContain OpenContain UpdateModule BehaviorModule);

impl OverlordContain {
    pub const MODULE: ModuleClass = ModuleClass {
        onObjectCreated: Some(|_, _| notYet("OverlordContain.onObjectCreated")),
        onDelete: Some(|_, _| notYet("OverlordContain.onDelete")),
        onDie: Some(|_, _, _| notYet("OverlordContain.onDie")),
        onBodyDamageStateChange: Some(|_, _, _, _, _| notYet("OverlordContain.onBodyDamageStateChange")),
        onCapture: Some(|_, _, _, _| notYet("OverlordContain.onCapture")),
        contain: Some(&ContainModuleInterface { friend_getRider: OpenContain::getFirstContained, ..OpenContain::CONTAIN }),
        ..ModuleClass::of::<Self>()
    };
}
