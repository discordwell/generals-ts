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

//! Translated to Rust and changed: TurretAI.h: what a turret has. What it does is in the crate `ai`.

use crate::*;
use enums::*;
use fields::fields;
use xfer::{Saved, Snapshot, Xfer, xferVersion};

fields! {
    #[derive(Clone)]
    pub struct TurretAI, state {
        m_whichTurret: WhichTurretType, state;
        m_turretStateMachine: StateMachine, state;
        /// Angle of the turret.
        m_angle: Real, state;
        /// Pitch angle, if this supports it.
        m_pitch: Real, state;
        m_enableSweepUntil: u32, state;
        m_target: TurretTargetType, state;
        m_continuousFireExpirationFrame: u32 = 0xffffffff, state;
        m_playRotSound: bool, state;
        m_playPitchSound: bool, state;
        m_positiveSweep: bool = true, state;
        m_didFire: bool, state;
        m_enabled: bool, state;
        m_firesWhileTurning: bool, state;
        m_targetWasSetByIdleMood: bool, state;
        m_sleepUntil: u32, state;
        /// The team of the victim at the BEGINNING of the attack. If it changes, we may need to stop the attack.
        m_victimInitialTeam: Option<Idx<Team>>, state;
        m_isForceAttacking: bool, state;
        /// What the states of its machine remember: TurretAIIdleState, TurretAIIdleScanState and TurretAIHoldTurretState
        m_nextIdleScan: u32, state;
        m_desiredAngle: Real, state;
        m_timestamp: u32, state;
    }
}
class!(TurretAI = classes::TURRET_AI, private);
impl Snapshot for TurretAI {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        let version = xferVersion(xfer, 2)?;
        // Of its machine only the version: after loading a turret begins with its first state.
        xferVersion(xfer, 1)?;
        self.m_angle.xfer(xfer)?;
        self.m_pitch.xfer(xfer)?;
        self.m_enableSweepUntil.xfer(xfer)?;
        self.m_target.xfer(xfer)?;
        self.m_continuousFireExpirationFrame.xfer(xfer)?;
        self.m_playRotSound.xfer(xfer)?;
        self.m_playPitchSound.xfer(xfer)?;
        self.m_positiveSweep.xfer(xfer)?;
        self.m_didFire.xfer(xfer)?;
        self.m_enabled.xfer(xfer)?;
        self.m_firesWhileTurning.xfer(xfer)?;
        self.m_targetWasSetByIdleMood.xfer(xfer)?;
        if version >= 2 { self.m_sleepUntil.xfer(xfer) } else { Ok(()) }
    }
}

/// What others ask of the turrets of an AI
impl AIUpdateInterface {
    pub fn getWhichTurretForWeaponSlot(_: &W, _: Idx<AIUpdateInterface>, _: WeaponSlotType) -> Option<WhichTurretType> {
        None
    }
    pub fn isTurretEnabled(_: &W, _: Idx<AIUpdateInterface>, _: WhichTurretType) -> bool {
        true
    }
}
impl TurretAI {
    /// A turret MUST specify controlled weapon slots: the reader of the files has seen to it.
    pub fn new(m_whichTurret: WhichTurretType, data: &TurretAIData) -> Self {
        TurretAI {
            m_whichTurret,
            m_enabled: !data.m_initiallyDisabled,
            m_firesWhileTurning: data.m_firesWhileTurning,
            m_angle: data.m_naturalTurretAngle,
            m_pitch: data.m_naturalTurretPitch,
            ..Default::default()
        }
    }
}
