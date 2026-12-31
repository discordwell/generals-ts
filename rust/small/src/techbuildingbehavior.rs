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

//! Translated to Rust and changed: of TechBuildingBehavior.h and TechBuildingBehavior.cpp what a module has and what the original saves of it.

use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct TechBuildingBehavior : UpdateModule, version 1 {

    }
}
class!(TechBuildingBehavior = classes::TECH_BUILDING_BEHAVIOR, private, is UpdateModule BehaviorModule);

impl TechBuildingBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|_, _| notYet("TechBuildingBehavior.TechBuildingBehavior")),
        update: Some(|_, _| later("TechBuildingBehavior.update")),
        onDie: Some(|_, _, _| notYet("TechBuildingBehavior.onDie")),
        onCapture: Some(|_, _, _, _| notYet("TechBuildingBehavior.onCapture")),
        loadPostProcess: Some(|_, _| notYet("TechBuildingBehavior.loadPostProcess")),
        ..ModuleClass::of::<Self>()
    };
}
