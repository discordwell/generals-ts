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

//! Translated to Rust and changed: of PropagandaTowerBehavior.cpp and PropagandaTowerBehavior.h what a module has and what the original saves of it.

use bitflags::DisabledMaskType;
use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct PropagandaTowerBehavior : UpdateModule, version 1 {
        /// last frame we did a scan on
        m_lastScanFrame: u32, save;
        /// objects that are inside our area of influence, the last one first
        m_insideList: Vec<ObjectID>, save(with xfer::countedBackwards::<u16, _>);
        /// Upgrade required to use the upgraded pulse FX
        m_upgradeRequired: UpgradeTemplateRef, state;
    }
}
class!(PropagandaTowerBehavior = classes::PROPAGANDA_TOWER_BEHAVIOR, private, is UpdateModule BehaviorModule);

impl PropagandaTowerBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|_, _| notYet("PropagandaTowerBehavior.PropagandaTowerBehavior")),
        update: Some(|_, _| later("PropagandaTowerBehavior.update")),
        disabledTypesToProcess: Some(|_, _| DisabledMaskType::ALL),
        onObjectCreated: Some(|_, _| notYet("PropagandaTowerBehavior.onObjectCreated")),
        onDelete: Some(|_, _| notYet("PropagandaTowerBehavior.onDelete")),
        onDie: Some(|_, _, _| notYet("PropagandaTowerBehavior.onDie")),
        onCapture: Some(|_, _, _, _| notYet("PropagandaTowerBehavior.onCapture")),
        ..ModuleClass::of::<Self>()
    };
}
