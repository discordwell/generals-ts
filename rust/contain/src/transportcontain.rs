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

//! Translated to Rust and changed: of TransportContain.cpp and TransportContain.h what a module has and what the original saves of it.

use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct TransportContain : OpenContain, version 1 {
        m_payloadCreated: bool, save;
        m_extraSlotsInUse: i32, save;
        m_frameExitNotBusy: u32, save;
    }
}
class!(TransportContain = classes::TRANSPORT_CONTAIN, shared, open, is OpenContain UpdateModule BehaviorModule);

impl TransportContain {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|_, _| later("TransportContain.update")),
        onCapture: Some(|_, _, _, _| notYet("TransportContain.onCapture")),
        ..ModuleClass::of::<Self>()
    };
}
