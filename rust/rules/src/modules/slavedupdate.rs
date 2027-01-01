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

//! Translated to Rust and changed: of SlavedUpdate.cpp and SlavedUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct SlavedUpdateModuleData : UpdateModuleData {
        /// Distance from master I'm allowed when he's idle. If I go too far away, I'll come back.
        m_guardMaxRange: i32, "GuardMaxRange": INI::parseInt;
        /// Allowable wander distance from master while guarding master.
        m_guardWanderRange: i32, "GuardWanderRange": INI::parseInt;
        /// When master attacks a target, I'll go to the target -- how far am I allowed to go in this case.
        m_attackRange: i32, "AttackRange": INI::parseInt;
        /// If I'm at the target point, how far can I wander from it.
        m_attackWanderRange: i32, "AttackWanderRange": INI::parseInt;
        /// If master is moving somewhere, I'll scout ahead -- how far am I allowed to go?
        m_scoutRange: i32, "ScoutRange": INI::parseInt;
        /// If I'm at the scout point, how far can I wander from it.
        m_scoutWanderRange: i32, "ScoutWanderRange": INI::parseInt;
        /// How close I have to be to the master's target in order to grant master a range bonus.
        m_distToTargetToGrantRangeBonus: i32, "DistToTargetToGrantRangeBonus": INI::parseInt;
        /// The C++'s constructor forgets this one, but new memory is 0 there.
        m_repairRange: i32, "RepairRange": INI::parseInt;
        m_repairMinAltitude: Real, "RepairMinAltitude": INI::parseReal;
        m_repairMaxAltitude: Real, "RepairMaxAltitude": INI::parseReal;
        /// How fast I can repair
        m_repairRatePerSecond: Real, "RepairRatePerSecond": INI::parseReal;
        /// When should I prioritize repairing my master.
        m_repairWhenHealthBelowPercentage: i32, "RepairWhenBelowHealth%": INI::parseInt;
        m_minReadyFrames: i32, "RepairMinReadyTime": signed(INI::parseDurationUnsignedInt);
        m_maxReadyFrames: i32, "RepairMaxReadyTime": signed(INI::parseDurationUnsignedInt);
        m_minWeldFrames: i32, "RepairMinWeldTime": signed(INI::parseDurationUnsignedInt);
        m_maxWeldFrames: i32, "RepairMaxWeldTime": signed(INI::parseDurationUnsignedInt);
        m_weldingSysName: AsciiString, "RepairWeldingSys": INI::parseAsciiString;
        m_weldingFXBone: AsciiString, "RepairWeldingFXBone": INI::parseAsciiString;
        m_stayOnSameLayerAsMaster: bool, "StayOnSameLayerAsMaster": INI::parseBool;
    }
}
module_data!(SlavedUpdateModuleData: UpdateModuleData);
