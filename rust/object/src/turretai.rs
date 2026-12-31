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
    }
}
class!(TurretAI = classes::TURRET_AI, private);
