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

//! Translated to Rust and changed: of SupplyWarehouseCripplingBehavior.h and SupplyWarehouseCripplingBehavior.cpp what a module has and what the original saves of it.

use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct SupplyWarehouseCripplingBehavior : UpdateModule, version 1 {
        m_healingSupressedUntilFrame: u32, save;
        m_nextHealingFrame: u32, save;
    }
}
class!(SupplyWarehouseCripplingBehavior = classes::SUPPLY_WAREHOUSE_CRIPPLING_BEHAVIOR, private, is UpdateModule BehaviorModule);

impl SupplyWarehouseCripplingBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|_, _| notYet("SupplyWarehouseCripplingBehavior.SupplyWarehouseCripplingBehavior")),
        update: Some(|_, _| later("SupplyWarehouseCripplingBehavior.update")),
        onDamage: Some(|_, _, _| notYet("SupplyWarehouseCripplingBehavior.onDamage")),
        onBodyDamageStateChange: Some(|_, _, _, _, _| notYet("SupplyWarehouseCripplingBehavior.onBodyDamageStateChange")),
        loadPostProcess: Some(|_, _| notYet("SupplyWarehouseCripplingBehavior.loadPostProcess")),
        ..ModuleClass::of::<Self>()
    };
}
