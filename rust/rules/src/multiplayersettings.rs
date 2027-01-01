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

//! Translated to Rust and changed: of MultiplayerSettings.h and MultiplayerSettings.cpp what the rules ask. Colours and sums to choose from are the page's.

use crate::*;
use fields::fields;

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
    }
}
impl Rules {
    pub fn parseMultiplayerSettingsDefinition(ini: &mut INI, rules: &mut Rules) -> Result<()> {
        let mut settings = rules.TheMultiplayerSettings.clone();
        ini.initFromINI(&mut settings, rules)?;
        rules.TheMultiplayerSettings = settings;
        Ok(())
    }
}
