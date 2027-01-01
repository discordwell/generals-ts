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

//! Translated to Rust and changed: of SpawnBehavior.cpp and SpawnBehavior.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct SpawnBehaviorModuleData : BehaviorModuleData {
        /// How many spawn I maintain
        m_spawnNumberData: i32, "SpawnNumber": INI::parseCount;
        /// After this many frames, I can replace one
        m_spawnReplaceDelayData: i32, "SpawnReplaceDelay": signed(INI::parseDurationUnsignedInt);
        /// How many should I make immediately, ignoring the delay?
        m_initialBurst: i32, "InitialBurst": INI::parseCount;
        /// Do I just spawn once and go dormant?
        m_isOneShotData: bool, "OneShot": INI::parseBool;
        /// Can I reclaim orphans for purposes of spawning
        m_canReclaimOrphans: bool, "CanReclaimOrphans": INI::parseBool;
        /// should I calc an offset for the healthbox, averaging all my spawn
        m_aggregateHealth: bool, "AggregateHealth": INI::parseBool;
        /// do I create each new spawn atop an existing one?
        m_exitByBudding: bool, "ExitByBudding": INI::parseBool;
        /// Spawned objects can only exist while the spawner (us) is alive and present
        m_spawnedRequireSpawner: bool, "SpawnedRequireSpawner": INI::parseBool;
        /// Slaves with free will don't attack when parent attacks.
        m_slavesHaveFreeWill: bool, "SlavesHaveFreeWill": INI::parseBool;
        m_damageTypesToPropagateToSlaves: DamageTypeFlags, "PropagateDamageTypesToSlavesWhenExisting": DamageTypeFlags::parseFlags;
        m_spawnTemplateNameData: Vec<AsciiString>, "SpawnTemplateName": INI::parseAsciiStringVectorAppend;
        m_dieMuxData: DieMuxData, fields;
    }
}
module_data!(SpawnBehaviorModuleData: BehaviorModuleData);
