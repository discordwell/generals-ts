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

//! Translated to Rust and changed: of BridgeBehavior.cpp and BridgeBehavior.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use object::*;
use xfer::{Saved, Snapshot, Xfer, xferVersion};

const BRIDGE_MAX_TOWERS: usize = BridgeTowerType::BRIDGE_MAX_TOWERS.0 as usize;
const BODYDAMAGETYPE_COUNT: usize = BodyDamageType::BODYDAMAGETYPE_COUNT.0 as usize;

fields! {
    #[derive(Clone)]
    pub struct BridgeBehavior : UpdateModule, state {
        /// TRUE when we have repair scaffolding visible
        m_scaffoldPresent: bool, state;
        /// frame we died on
        m_deathFrame: u32, state;
        /// the towers that are a part of us
        m_towerID: [ObjectID; BRIDGE_MAX_TOWERS], state;
        m_damageToOCL: [[ObjectCreationListRef; MAX_BRIDGE_BODY_FX as usize]; BODYDAMAGETYPE_COUNT], state;
        m_damageToFX: [[FXListRef; MAX_BRIDGE_BODY_FX as usize]; BODYDAMAGETYPE_COUNT], state;
        m_repairToOCL: [[ObjectCreationListRef; MAX_BRIDGE_BODY_FX as usize]; BODYDAMAGETYPE_COUNT], state;
        m_repairToFX: [[FXListRef; MAX_BRIDGE_BODY_FX as usize]; BODYDAMAGETYPE_COUNT], state;
        /// FALSE until we've loaded our fx pointers and sounds
        m_fxResolved: bool, state;
        /// list of scaffold object IDs
        m_scaffoldObjectIDList: Vec<ObjectID>, state;
    }
}
impl Snapshot for BridgeBehavior {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        self.base.xfer(xfer)?;
        // The ground keeps the numbers of the bridge and its towers too: whoever loads it tells it.
        xfer::each(&mut self.m_towerID, xfer)?;
        self.m_scaffoldPresent.xfer(xfer)?;
        xfer::counted::<u16, _>(&mut self.m_scaffoldObjectIDList, xfer)?;
        self.m_deathFrame.xfer(xfer)
    }
}
class!(BridgeBehavior = classes::BRIDGE_BEHAVIOR, private, is UpdateModule BehaviorModule);

impl BridgeBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|_, _| later("BridgeBehavior.update")),
        onDelete: Some(|_, _| notYet("BridgeBehavior.onDelete")),
        onDie: Some(|_, _, _| notYet("BridgeBehavior.onDie")),
        onDamage: Some(|_, _, _| notYet("BridgeBehavior.onDamage")),
        onHealing: Some(|_, _, _| notYet("BridgeBehavior.onHealing")),
        onBodyDamageStateChange: Some(|_, _, _, _, _| notYet("BridgeBehavior.onBodyDamageStateChange")),
        ..ModuleClass::of::<Self>()
    };
}
