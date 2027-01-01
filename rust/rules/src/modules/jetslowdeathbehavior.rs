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

//! Translated to Rust and changed: of JetSlowDeathBehavior.cpp and JetSlowDeathBehavior.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct JetSlowDeathBehaviorModuleData : SlowDeathBehaviorModuleData {
        /// fx list executed on death when destoyed on ground
        m_fxOnGroundDeath: FXListRef, "FXOnGroundDeath": parseFXList;
        /// ocl list executed on death when destroyed on ground
        m_oclOnGroundDeath: ObjectCreationListRef, "OCLOnGroundDeath": parseObjectCreationList;
        m_fxInitialDeath: FXListRef, "FXInitialDeath": parseFXList;
        m_oclInitialDeath: ObjectCreationListRef, "OCLInitialDeath": parseObjectCreationList;
        /// delay (in frames) from initial death, to the secondary event
        m_delaySecondaryFromInitialDeath: u32, "DelaySecondaryFromInitialDeath": INI::parseDurationUnsignedInt;
        m_fxSecondary: FXListRef, "FXSecondary": parseFXList;
        m_oclSecondary: ObjectCreationListRef, "OCLSecondary": parseObjectCreationList;
        m_fxHitGround: FXListRef, "FXHitGround": parseFXList;
        m_oclHitGround: ObjectCreationListRef, "OCLHitGround": parseObjectCreationList;
        /// delay (in frames) from hit ground, to final explosion
        m_delayFinalBlowUpFromHitGround: u32, "DelayFinalBlowUpFromHitGround": INI::parseDurationUnsignedInt;
        m_fxFinalBlowUp: FXListRef, "FXFinalBlowUp": parseFXList;
        m_oclFinalBlowUp: ObjectCreationListRef, "OCLFinalBlowUp": parseObjectCreationList;
        /// our initial roll rate
        m_rollRate: Real, "RollRate": perFrame(INI::parseReal);
        /// how our roll rate changes over time
        m_rollRateDelta: Real = 1.0, "RollRateDelta": INI::parsePercentToReal;
        /// spin speed on another axis after hitting the ground
        m_pitchRate: Real, "PitchRate": perFrame(INI::parseReal);
        /// a fraction of gravity we use to modify the jet locmotor lift
        m_fallHowFast: Real, "FallHowFast": INI::parsePercentToReal;
        m_deathLoopSound: AsciiString, "DeathLoopSound": parseAudioEventRTS;
    }
}
module_data!(JetSlowDeathBehaviorModuleData: SlowDeathBehaviorModuleData);
