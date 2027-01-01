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

//! Translated to Rust and changed: of BridgeBehavior.cpp and BridgeBehavior.h what INI files say.

use super::*;

fields! {
    #[derive(Clone)]
    pub struct TimeAndLocationInfo {
        /// how long to wait to execute this
        delay: u32;
        /// which bone to execute at
        boneName: AsciiString;
    }
}

fields! {
    #[derive(Clone)]
    pub struct BridgeFXInfo {
        fx: FXListRef;
        timeAndLocationInfo: TimeAndLocationInfo;
    }
}

fields! {
    #[derive(Clone)]
    pub struct BridgeOCLInfo {
        ocl: ObjectCreationListRef;
        timeAndLocationInfo: TimeAndLocationInfo;
    }
}

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct BridgeBehaviorModuleData : BehaviorModuleData {
        m_lateralScaffoldSpeed: Real = 1.0, "LateralScaffoldSpeed": INI::parseVelocityReal;
        m_verticalScaffoldSpeed: Real = 1.0, "VerticalScaffoldSpeed": INI::parseVelocityReal;
        /// list of FX lists to execute
        m_fx: Vec<BridgeFXInfo>, "BridgeDieFX": parseFX;
        /// list of OCL to execute
        m_ocl: Vec<BridgeOCLInfo>, "BridgeDieOCL": parseOCL;
    }
}
module_data!(BridgeBehaviorModuleData: BehaviorModuleData);

fn parseFX(ini: &mut INI, bridgeFXList: &mut Vec<BridgeFXInfo>, rules: &mut Rules) -> Result<()> {
    let mut item = BridgeFXInfo { fx: rules.findFXList(ini.getNextSubToken("FX")?), ..Default::default() };
    parseTimeAndLocationInfo(ini, &mut item.timeAndLocationInfo)?;
    bridgeFXList.push(item);
    Ok(())
}
fn parseOCL(ini: &mut INI, bridgeOCLList: &mut Vec<BridgeOCLInfo>, rules: &mut Rules) -> Result<()> {
    let mut item = BridgeOCLInfo { ocl: rules.findObjectCreationList(ini.getNextSubToken("OCL")?), ..Default::default() };
    parseTimeAndLocationInfo(ini, &mut item.timeAndLocationInfo)?;
    bridgeOCLList.push(item);
    Ok(())
}
/// Parse time and location info in the form of: Delay:#### <Bone:BoneName>
fn parseTimeAndLocationInfo(ini: &mut INI, info: &mut TimeAndLocationInfo) -> Result<()> {
    if !equalNoCase(ini.getNextTokenBy(Seps::COLON)?, b"Delay") {
        return error("INI_INVALID_DATA", "Expected 'Delay' token");
    }
    info.delay = INI::parseDurationUnsignedInt(ini)?;
    // get optional bone label
    if let Some(token) = ini.getNextTokenOrNullBy(Seps::COLON) {
        if !equalNoCase(token, b"Bone") {
            return error("INI_INVALID_DATA", "Expected 'Bone' token");
        }
        info.boneName = ini.getNextAsciiString()
    }
    Ok(())
}
impl Rated for BridgeFXInfo {
    fn rate(&mut self, steps: u32, _: &str) {
        self.timeAndLocationInfo.delay.rate(steps, "parseDuration")
    }
}
impl Rated for BridgeOCLInfo {
    fn rate(&mut self, steps: u32, _: &str) {
        self.timeAndLocationInfo.delay.rate(steps, "parseDuration")
    }
}
