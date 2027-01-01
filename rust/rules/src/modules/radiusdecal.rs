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

//! Translated to Rust and changed: of RadiusDecal.h and RadiusDecal.cpp what INI files say.

use super::*;
use xfer::{Saved, Xfer, xferVersion};

fields! {
    in Rules;
    #[derive(Clone, PartialEq)]
    pub struct RadiusDecalTemplate, state {
        m_name: AsciiString, state, "Texture": INI::parseAsciiString;
        m_shadowType: u32 = ShadowType::SHADOW_ALPHA_DECAL.0 as u32, state, "Style": INI::parseBitString32(TheShadowNames);
        m_minOpacity: Real = 1.0, state, "OpacityMin": INI::parsePercentToReal;
        m_maxOpacity: Real = 1.0, state, "OpacityMax": INI::parsePercentToReal;
        m_opacityThrobTime: u32 = LOGICFRAMES_PER_SECOND as u32, state, "OpacityThrobTime": INI::parseDurationUnsignedInt;
        m_color: i32, state, "Color": INI::parseColorInt;
        m_onlyVisibleToOwningPlayer: bool = true, state, "OnlyVisibleToOwningPlayer": INI::parseBool;
    }
}

pub fn parseRadiusDecalTemplate(ini: &mut INI, decal: &mut RadiusDecalTemplate, rules: &mut Rules) -> Result<()> {
    ini.initFromINI(decal, rules)
}
impl Saved for RadiusDecalTemplate {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        self.m_name.xfer(xfer)?;
        self.m_shadowType.xfer(xfer)?;
        self.m_minOpacity.xfer(xfer)?;
        self.m_maxOpacity.xfer(xfer)?;
        self.m_opacityThrobTime.xfer(xfer)?;
        self.m_color.xfer(xfer)?;
        self.m_onlyVisibleToOwningPlayer.xfer(xfer)
    }
}
