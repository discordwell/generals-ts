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

//! Translated to Rust and changed: of TurretAI.h and TurretAI.cpp what INI files say.

use super::*;

const DEFAULT_TURN_RATE: Real = 0.01;
const DEFAULT_PITCH_RATE: Real = 0.01;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct TurretAIData {
        m_turnRate: Real = DEFAULT_TURN_RATE, "TurretTurnRate": INI::parseAngularVelocityReal;
        m_pitchRate: Real = DEFAULT_PITCH_RATE, "TurretPitchRate": INI::parseAngularVelocityReal;
        m_naturalTurretAngle: Real, "NaturalTurretAngle": INI::parseAngleReal;
        m_naturalTurretPitch: Real, "NaturalTurretPitch": INI::parseAngleReal;
        /// If nonzero, sweep within +/- this angle range while firing.
        m_turretFireAngleSweep: [Real; WeaponSlotType::WEAPONSLOT_COUNT.0 as usize];
        /// While sweeping, change your speed by this.
        m_turretSweepSpeedModifier: [Real; WeaponSlotType::WEAPONSLOT_COUNT.0 as usize] = [1.0; WeaponSlotType::WEAPONSLOT_COUNT.0 as usize];
        /// If nonzero, I am on target at this fixed pitch, not when pointing at target.
        m_firePitch: Real, "FirePitch": INI::parseAngleReal;
        /// Dependent on allowspitch. The lowest pitch allowed (negative to allow pointing down of a high turret).
        m_minPitch: Real, "MinPhysicalPitch": INI::parseAngleReal;
        /// Dependent on allowspitch. The lowest pitch allowed when firing at ground units to give the weapon an arc.
        m_groundUnitPitch: Real, "GroundUnitPitch": INI::parseAngleReal;
        /// Which WeaponSlots are controlled by this turret.
        m_turretWeaponSlots: u32, "ControlledWeaponSlots": parseTWS;
        /// Min and max angle the turret can turn while idling.
        m_minIdleScanAngle: Real, "MinIdleScanAngle": INI::parseAngleReal;
        m_maxIdleScanAngle: Real, "MaxIdleScanAngle": INI::parseAngleReal;
        /// Min and max interval between idle scans.
        m_minIdleScanInterval: u32 = 9999999, "MinIdleScanInterval": INI::parseDurationUnsignedInt;
        m_maxIdleScanInterval: u32 = 9999999, "MaxIdleScanInterval": INI::parseDurationUnsignedInt;
        /// Time to wait before recentering turret.
        m_recenterTime: u32 = 2 * LOGICFRAMES_PER_SECOND as u32, "RecenterTime": INI::parseDurationUnsignedInt;
        /// Manually controlled and disabled.
        m_initiallyDisabled: bool, "InitiallyDisabled": INI::parseBool;
        /// So the firing state does not instantly expire the turning state.
        m_firesWhileTurning: bool, "FiresWhileTurning": INI::parseBool;
        /// This type of turret can pitch up and down as well as spin.
        m_isAllowsPitch: bool, "AllowsPitch": INI::parseBool;
        "TurretFireAngleSweep": parseTurretSweep;
        "TurretSweepSpeedModifier": parseTurretSweepSpeed;
    }
}

fn parseTurretSweep(ini: &mut INI, data: &mut TurretAIData) -> Result<()> {
    let wslot = INI::scanIndexList(ini.getNextToken()?, TheWeaponSlotTypeNames)? as usize;
    data.m_turretFireAngleSweep[wslot] = INI::parseAngleReal(ini)?;
    Ok(())
}
fn parseTurretSweepSpeed(ini: &mut INI, data: &mut TurretAIData) -> Result<()> {
    let wslot = INI::scanIndexList(ini.getNextToken()?, TheWeaponSlotTypeNames)? as usize;
    data.m_turretSweepSpeedModifier[wslot] = INI::parseReal(ini)?;
    Ok(())
}
fn parseTWS(ini: &mut INI, slots: &mut u32) -> Result<()> {
    eachToken(ini, |token| {
        *slots |= 1 << INI::scanIndexList(token, TheWeaponSlotTypeNames)?;
        Ok(())
    })
}
