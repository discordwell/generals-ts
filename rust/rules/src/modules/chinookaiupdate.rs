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

//! Translated to Rust and changed: of ChinookAIUpdate.cpp and ChinookAIUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct ChinookAIUpdateModuleData : SupplyTruckAIUpdateModuleData {
        m_ropeName: AsciiString = "GenericRope".into(), "RopeName": INI::parseAsciiString;
        m_rotorWashParticleSystem: AsciiString, "RotorWashParticleSystem": INI::parseAsciiString;
        m_rappelSpeed: Real, "RappelSpeed": INI::parseVelocityReal;
        /// um, fast.
        m_ropeDropSpeed: Real = 1e10, "RopeDropSpeed": INI::parseVelocityReal;
        m_ropeWidth: Real = 0.5, "RopeWidth": INI::parseReal;
        m_ropeFinalHeight: Real, "RopeFinalHeight": INI::parseReal;
        m_ropeWobbleLen: Real = 10.0, "RopeWobbleLen": INI::parseReal;
        m_ropeWobbleAmp: Real = 1.0, "RopeWobbleAmplitude": INI::parseReal;
        m_ropeWobbleRate: Real = 0.1, "RopeWobbleRate": INI::parseAngularVelocityReal;
        m_ropeColor: RGBColor = RGBColor { red: 0.9, green: 0.8, blue: 0.7 }, "RopeColor": INI::parseRGBColor;
        m_numRopes: u32 = 4, "NumRopes": INI::parseUnsignedInt;
        m_perRopeDelayMin: u32 = 0x7fffffff, "PerRopeDelayMin": INI::parseDurationUnsignedInt;
        m_perRopeDelayMax: u32 = 0x7fffffff, "PerRopeDelayMax": INI::parseDurationUnsignedInt;
        m_minDropHeight: Real = 30.0, "MinDropHeight": INI::parseReal;
        m_waitForRopesToDrop: bool = true, "WaitForRopesToDrop": INI::parseBool;
        m_upgradedSupplyBoost: i32, "UpgradedSupplyBoost": INI::parseInt;
    }
}
module_data!(ChinookAIUpdateModuleData: SupplyTruckAIUpdateModuleData, set);
impl ChinookAIUpdateModuleData {
    fn set(&mut self, rules: &mut Rules) {
        self.m_rappelSpeed = (rules.TheGlobalData.m_gravity.abs() * LOGICFRAMES_PER_SECOND as Real) * 0.5
    }
}
