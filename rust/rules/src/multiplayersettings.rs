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

//! Translated to Rust and changed: of MultiplayerSettings.h and MultiplayerSettings.cpp what the rules ask. The sums to choose from are the page's.

use crate::*;
use fields::fields;
use math::basetype::RGBColor;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct MultiplayerSettings {
        m_initialCreditsMin: i32, "InitialCreditsMin": INI::parseInt;
        m_initialCreditsMax: i32, "InitialCreditsMax": INI::parseInt;
        m_startCountdownTimerSeconds: i32, "StartCountdownTimer": INI::parseInt;
        m_maxBeaconsPerPlayer: i32 = 3, "MaxBeaconsPerPlayer": INI::parseInt;
        m_isShroudInMultiplayer: bool = true, "UseShroud": INI::parseBool;
        m_showRandomPlayerTemplate: bool = true, "ShowRandomPlayerTemplate": INI::parseBool;
        m_showRandomStartPos: bool = true, "ShowRandomStartPos": INI::parseBool;
        m_showRandomColor: bool = true, "ShowRandomColor": INI::parseBool;
        m_colorList: Vec<MultiplayerColor>;
    }
}
fields! {
    in Rules;
    /// MultiplayerColorDefinition: what a player can choose
    #[derive(Clone)]
    pub struct MultiplayerColor {
        m_tooltipName: AsciiString, "TooltipName": INI::parseAsciiString;
        m_rgbValue: RGBColor = WHITE, "RGBColor": INI::parseRGBColor;
        m_rgbValueNight: RGBColor = WHITE, "RGBNightColor": INI::parseRGBColor;
    }
}
const WHITE: RGBColor = RGBColor { red: 1.0, green: 1.0, blue: 1.0 };
impl MultiplayerColor {
    pub fn getColor(&self) -> i32 {
        self.m_rgbValue.getAsInt() | 0xff00_0000_u32 as i32
    }
    pub fn getNightColor(&self) -> i32 {
        self.m_rgbValueNight.getAsInt() | 0xff00_0000_u32 as i32
    }
}
/// Behind the game's own eight those for up to 64 who play, chosen as src/engine/manycolours.ts says. test/manycolours.test.ts holds both lists together.
#[rustfmt::skip]
const MORE_COLORS: [i32; 56] = [
    0x00_0066, 0x00_8026, 0x80_001a, 0xf2_ffff, 0xe6_40bf, 0xa6_8c8c, 0x1a_408c, 0xb3_0080, 0x00_99bf, 0x00_00d9, 0x59_5973, 0x73_ffa6, 0x99_a61a, 0xff_cc8c,
    0x4d_b38c, 0x33_b3ff, 0x73_00ff, 0xe6_1a73, 0x99_80e6, 0xa6_40ff, 0x40_0080, 0x73_0059, 0xff_1aff, 0x00_ff00, 0xff_7380, 0x00_66a6, 0x80_338c, 0x8c_59bf,
    0xbf_0040, 0xe6_7326, 0x00_d999, 0x40_40cc, 0x8c_ffff, 0x66_0da6, 0xa6_a6ff, 0x00_9973, 0x8c_334d, 0x80_8c33, 0x00_40ff, 0xff_66bf, 0xd9_5959, 0xff_ffa6,
    0xbf_26bf, 0xb3_cc73, 0x40_8cf2, 0xff_99b3, 0x1a_b34d, 0x80_b3bf, 0xcc_9966, 0x00_9900, 0xbf_6699, 0x00_1a99, 0xd9_66ff, 0x1a_7373, 0x59_73b3, 0x73_8080,
];
impl MultiplayerSettings {
    /// The colors of a game with so many slots. With eight there are only those of the files, or chance would give out others.
    pub fn colorsFor(&self, slots: usize) -> Vec<MultiplayerColor> {
        let more = if slots > 8 { &MORE_COLORS[..] } else { &[] };
        let made = more.iter().map(|&color| {
            let mut own = MultiplayerColor::default();
            own.m_rgbValue.setFromInt(color);
            own.m_rgbValueNight = own.m_rgbValue;
            own
        });
        self.m_colorList.iter().cloned().chain(made).collect()
    }
}
impl Rules {
    /// INI::parseMultiplayerColorDefinition: in the order of the file. Its first word is a name for the files alone.
    pub fn parseMultiplayerColorDefinition(ini: &mut INI, rules: &mut Rules) -> Result<()> {
        let _name = ini.getNextToken()?;
        let mut color = MultiplayerColor::default();
        ini.initFromINI(&mut color, rules)?;
        rules.TheMultiplayerSettings.m_colorList.push(color);
        Ok(())
    }
    pub fn parseMultiplayerSettingsDefinition(ini: &mut INI, rules: &mut Rules) -> Result<()> {
        let mut settings = rules.TheMultiplayerSettings.clone();
        ini.initFromINI(&mut settings, rules)?;
        rules.TheMultiplayerSettings = settings;
        Ok(())
    }
}
