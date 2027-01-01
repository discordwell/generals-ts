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

//! Translated to Rust and changed: of BattleBusSlowDeathBehavior.cpp and BattleBusSlowDeathBehavior.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct BattleBusSlowDeathBehaviorModuleData : SlowDeathBehaviorModuleData {
        /// fx list executed on start of throw
        m_fxStartUndeath: FXListRef, "FXStartUndeath": parseFXList;
        /// ocl list executed on start of throw
        m_oclStartUndeath: ObjectCreationListRef, "OCLStartUndeath": parseObjectCreationList;
        /// FXList for when we land
        m_fxHitGround: FXListRef, "FXHitGround": parseFXList;
        /// OCL for when we land
        m_oclHitGround: ObjectCreationListRef, "OCLHitGround": parseObjectCreationList;
        /// How hard we are thrown in to the air
        m_throwForce: Real = 1.0, "ThrowForce": perFrame(INI::parseReal);
        /// At the moment we throw up, how hard the people inside are hit
        m_percentDamageToPassengers: Real, "PercentDamageToPassengers": INI::parsePercentToReal;
        /// Another reason this is a BattleBus module, and not a generic two stage death.  If non-zero, time empty before we kill ourselves.
        m_emptyHulkDestructionDelay: u32, "EmptyHulkDestructionDelay": INI::parseDurationUnsignedInt;
    }
}
module_data!(BattleBusSlowDeathBehaviorModuleData: SlowDeathBehaviorModuleData);
