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
    0x00_0d66, 0x00_8000, 0x80_001a, 0x00_5980, 0xbf_5999, 0x1a_8c99, 0x00_00ff, 0x80_991a, 0xbf_f2bf, 0xff_9999, 0x66_0099, 0x73_4d99, 0x00_a6ff, 0xb3_0080,
    0xff_268c, 0x73_00ff, 0xb3_66ff, 0x00_cc99, 0x00_ff00, 0xd9_0d59, 0x80_2666, 0x0d_40b3, 0xff_ff80, 0xb3_cc59, 0xff_6673, 0xbf_26bf, 0x66_80d9, 0x99_99ff,
    0xf2_00cc, 0xe6_6600, 0xe6_73bf, 0x66_004d, 0xb3_0026, 0x8c_4de6, 0x59_26cc, 0x00_73b3, 0x99_b300, 0x00_0099, 0x33_e68c, 0x00_9966, 0xff_cc80, 0xe6_26ff,
    0x8c_d9b3, 0x40_0073, 0x4d_bfff, 0xcc_5959, 0x66_ffa6, 0xff_66ff, 0x40_b366, 0x0d_59d9, 0x73_fff2, 0xa6_4066, 0x00_b3b3, 0x4d_4080, 0x00_a60d, 0x99_ff59,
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
