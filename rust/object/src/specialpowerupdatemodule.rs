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

//! Translated to Rust and changed: of SpecialPowerUpdateModule.cpp and SpecialPowerUpdateModule.h what a module has and what the original saves of it.

use crate::*;
use fields::fields;

fields! {
    #[derive(Clone)]
    pub struct SpecialPowerUpdateModule : UpdateModule, state {

    }
}
impl xfer::Snapshot for SpecialPowerUpdateModule {
    /// It has none of its own, so it is that of UpdateModule, without a version more.
    fn xfer(&mut self, xfer: &mut dyn xfer::Xfer) -> xfer::Result<()> {
        self.base.xfer(xfer)
    }
}
class!(SpecialPowerUpdateModule = classes::SPECIAL_POWER_UPDATE_MODULE, private, open, is UpdateModule BehaviorModule);

impl SpecialPowerUpdateModule {
    pub const MODULE: ModuleClass = ModuleClass { ..ModuleClass::of::<Self>() };
}
