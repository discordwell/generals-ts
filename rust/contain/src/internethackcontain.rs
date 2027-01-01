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

//! Translated to Rust and changed: InternetHackContain.cpp: a house in which hackers go on with their work.

use crate::opencontain::order;
use crate::others::*;
use crate::*;
use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct InternetHackContain : TransportContain, version 1 {

    }
}
class!(InternetHackContain = classes::INTERNET_HACK_CONTAIN, shared, is TransportContain OpenContain UpdateModule BehaviorModule);

impl InternetHackContain {
    pub const MODULE: ModuleClass = ModuleClass { contain: Some(&Self::CONTAIN), ..ModuleClass::of::<Self>() };
    const CONTAIN: ContainModuleInterface = ContainModuleInterface {
        onContaining: |w, this, rider| {
            TransportContain::onContaining(w, this, rider);
            order(w, rider, |w, ai| aiHackInternet(w, ai, CommandSourceType::CMD_FROM_AI))
        },
        ..TransportContain::CONTAIN
    };
}
