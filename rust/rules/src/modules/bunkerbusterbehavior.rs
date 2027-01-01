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

//! Translated to Rust and changed: of BunkerBusterBehavior.cpp and BunkerBusterBehavior.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct BunkerBusterBehaviorModuleData : BehaviorModuleData {
        /// Upgrade required to kill garrisoned units
        m_upgradeRequired: AsciiString, "UpgradeRequired": INI::parseAsciiString;
        /// FXList to play upon detonation
        m_detonationFX: FXListRef, "DetonationFX": parseFXList;
        /// FXList to play as the bomb goes smashing through the bunker
        m_crashThroughBunkerFX: FXListRef, "CrashThroughBunkerFX": parseFXList;
        /// How often to play the above FX
        m_crashThroughBunkerFXFrequency: u32 = 4, "CrashThroughBunkerFXFrequency": INI::parseDurationUnsignedInt;
        /// Read from the INI and not used: DO_SEISMIC_SIMULATIONS is defined nowhere.
        m_seismicEffectRadius: Real = 140.0, "SeismicEffectRadius": INI::parseReal;
        m_seismicEffectMagnitude: Real = 6.0, "SeismicEffectMagnitude": INI::parseReal;
        /// a weapon that gets fired when the buster gets busted, intended to generate a shockwave effect only
        m_shockwaveWeaponTemplate: WeaponTemplateRef, "ShockwaveWeaponTemplate": parseWeaponTemplate;
        /// a weapon that gives the damage for each occupant of the container struck as they are getting kicked out
        m_occupantDamageWeaponTemplate: WeaponTemplateRef, "OccupantDamageWeaponTemplate": parseWeaponTemplate;
    }
}
module_data!(BunkerBusterBehaviorModuleData: BehaviorModuleData);
