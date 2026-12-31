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

//! Translated to Rust and changed: of GenerateMinefieldBehavior.cpp and GenerateMinefieldBehavior.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;
use xfer::{Saved, Snapshot, Xfer, xferVersion};

fields! {
    #[derive(Clone)]
    pub struct GenerateMinefieldBehavior : UpdateModule, state {
        m_upgradeMux: UpgradeMux, state;
        m_generated: bool, state;
        m_hasTarget: bool, state;
        m_upgraded: bool, state;
        m_target: Coord3D, state;
        m_mineList: Vec<ObjectID>, state;
    }
}
impl Snapshot for GenerateMinefieldBehavior {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        // Past UpdateModule, in the C++ too
        self.base.base.xfer(xfer)?;
        self.m_upgradeMux.xfer(xfer)?;
        self.m_generated.xfer(xfer)?;
        self.m_hasTarget.xfer(xfer)?;
        self.m_upgraded.xfer(xfer)?;
        self.m_target.xfer(xfer)?;
        xfer::counted::<u8, _>(&mut self.m_mineList, xfer)
    }
}
class!(GenerateMinefieldBehavior = classes::GENERATE_MINEFIELD_BEHAVIOR, private, is UpdateModule BehaviorModule);

impl GenerateMinefieldBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|_, _| later("GenerateMinefieldBehavior.update")),
        onDie: Some(|_, _, _| notYet("GenerateMinefieldBehavior.onDie")),
        upgradeImplementation: Some(|_, _| notYet("GenerateMinefieldBehavior.upgradeImplementation")),
        ..ModuleClass::of::<Self>()
    };
}
