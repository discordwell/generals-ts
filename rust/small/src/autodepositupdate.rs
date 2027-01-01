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

//! Translated to Rust and changed: of AutoDepositUpdate.cpp and AutoDepositUpdate.h what a module has and what the original saves of it.

use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct AutoDepositUpdate : UpdateModule, version 2 {
        m_depositOnFrame: u32, save;
        m_awardInitialCaptureBonus: bool, save;
        m_initialized: bool, save(since 2);
    }
}
class!(AutoDepositUpdate = classes::AUTO_DEPOSIT_UPDATE, private, is UpdateModule BehaviorModule);

impl AutoDepositUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<AutoDepositUpdateModuleData>(w, this);
            let me = own::<Self>(this);
            w[me].m_depositOnFrame = w.getFrame().wrapping_add(data.m_depositFrame)
        }),
        update: Some(|_, _| later("AutoDepositUpdate.update")),
        loadPostProcess: Some(|_, _| notYet("AutoDepositUpdate.loadPostProcess")),
        ..ModuleClass::of::<Self>()
    };
}
