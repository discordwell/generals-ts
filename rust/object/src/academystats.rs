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

//! Translated to Rust and changed: AcademyStats.cpp and AcademyStats.h: what a player has done and not done, for the advice that the score screen gives him at the end. Nobody in the game asks for it. What the page counts itself (chosen
//! by a frame, groups by numbers, attacks by a double click) is not here, and it writes the advice too (src/engine/academystats.ts).

use crate::*;
use enums::*;
use fields::fields;

fields! {
    #[derive(Clone, PartialEq)]
    pub struct AcademyStats, state {
        /// It has not looked yet at what its player has from the beginning.
        m_firstUpdate: bool = true, state;
        m_spentCashBeforeBuildingSupplyCenter: bool, state;
        m_supplyCentersBuilt: u32, state;
        m_researchedRadar: bool, state;
        m_peonsBuilt: u32, state;
        m_structuresCaptured: u32, state;
        m_generalsPointsSpent: u32, state;
        m_specialPowersUsed: u32, state;
        m_structuresGarrisoned: u32, state;
        m_idleBuildingUnitsMaxFrames: u32, state;
        m_lastUnitBuiltFrame: u32, state;
        m_upgradesPurchased: u32, state;
        m_powerOutMaxFrames: u32, state;
        m_oldestPowerOutFrame: u32, state;
        m_hadPowerLastCheck: bool, state;
        m_gatherersBuilt: u32, state;
        m_heroesBuilt: u32, state;
        m_hadAStrategyCenter: bool, state;
        m_choseAStrategyForCenter: bool, state;
        m_unitsEnteredTunnelNetwork: u32, state;
        m_hadATunnelNetwork: bool, state;
        m_secondaryIncomeUnitsBuilt: u32, state;
        m_clearedGarrisonedBuildings: u32, state;
        m_salvageCollected: u32, state;
        m_builtBarracksWithinFiveMinutes: bool, state;
        m_builtWarFactoryWithinTenMinutes: bool, state;
        m_builtTechStructureWithinFifteenMinutes: bool, state;
        m_lastIncomeFrame: u32, state;
        m_maxFramesBetweenIncome: u32, state;
        /// Counted for the neutral player
        m_mines: u32, state;
        m_minesCleared: u32, state;
        /// Counted for the neutral player
        m_vehiclesSniped: u32, state;
        m_disguisableVehiclesBuilt: u32, state;
        m_vehiclesDisguised: u32, state;
        m_firestormsCreated: u32, state;
    }
}

/// Player::getAcademyStats of whose this is
pub fn academyOf(w: &mut Now, whose: Obj, record: impl FnOnce(&mut AcademyStats)) {
    if let Some(player) = Object::getControllingPlayer(w, whose) {
        record(&mut w[player].m_academyStats)
    }
}
/// That of the neutral player, for what the original counts without asking who did it
pub fn academyOfNobody(w: &mut Now, record: impl FnOnce(&mut AcademyStats)) {
    let nobody = w.the::<PlayerList>().getNthPlayer(0);
    record(&mut w[nobody].m_academyStats)
}

impl AcademyStats {
    /// `obj` is made, or it was there from the beginning.
    pub fn recordProduction(w: &mut Now, player: Idx<Player>, obj: Obj) {
        let is = |kind: KindOfType| Object::isKindOf(w, obj, kind);
        let (now, minutes) = (w.getFrame(), |minutes: i32| frames(w, minutes * 60 * LOGICFRAMES_PER_SECOND));
        let isTunnel = w[obj].m_contain.is_some_and(|contain| ContainModuleInterface::isTunnelContain(w, contain));
        let mut it = w[player].m_academyStats.clone();
        it.m_supplyCentersBuilt += is(KindOfType::KINDOF_FS_SUPPLY_CENTER) as u32;
        it.m_peonsBuilt += is(KindOfType::KINDOF_DOZER) as u32;
        let isUnit = is(KindOfType::KINDOF_INFANTRY) || is(KindOfType::KINDOF_VEHICLE);
        if isUnit && !is(KindOfType::KINDOF_DOZER) && !is(KindOfType::KINDOF_HARVESTER) {
            // How long has it been since we built our last unit? If it was longer than our max time... then record it.
            it.m_idleBuildingUnitsMaxFrames = it.m_idleBuildingUnitsMaxFrames.max(now.wrapping_sub(it.m_lastUnitBuiltFrame));
            it.m_lastUnitBuiltFrame = now
        }
        it.m_gatherersBuilt += is(KindOfType::KINDOF_HARVESTER) as u32;
        it.m_heroesBuilt += is(KindOfType::KINDOF_HERO) as u32;
        it.m_hadAStrategyCenter |= is(KindOfType::KINDOF_FS_STRATEGY_CENTER);
        it.m_hadATunnelNetwork |= isTunnel;
        let earns = is(KindOfType::KINDOF_MONEY_HACKER) || is(KindOfType::KINDOF_FS_BLACK_MARKET) || is(KindOfType::KINDOF_FS_SUPPLY_DROPZONE);
        it.m_secondaryIncomeUnitsBuilt += earns as u32;
        it.m_builtBarracksWithinFiveMinutes |= is(KindOfType::KINDOF_FS_BARRACKS) && now <= minutes(5);
        it.m_builtWarFactoryWithinTenMinutes |= is(KindOfType::KINDOF_FS_WARFACTORY) && now <= minutes(10);
        it.m_builtTechStructureWithinFifteenMinutes |= is(KindOfType::KINDOF_FS_ADVANCED_TECH) && now <= minutes(15);
        it.m_disguisableVehiclesBuilt += is(KindOfType::KINDOF_DISGUISER) as u32;
        w[player].m_academyStats = it
    }
    pub fn recordUpgrade(w: &mut Now, player: Idx<Player>, upgrade: &UpgradeTemplate, granted: bool) {
        let it = &mut w[player].m_academyStats;
        it.m_researchedRadar |= upgrade.m_academyClassificationType == AcademyClassificationType::ACT_UPGRADE_RADAR;
        it.m_upgradesPurchased += !granted as u32
    }
    pub fn recordIncome(w: &mut Now, player: Idx<Player>) {
        let now = w.getFrame();
        let it = &mut w[player].m_academyStats;
        // The wrong way round, as in the original: any income in a later frame than the last gives a huge number.
        it.m_maxFramesBetweenIncome = it.m_maxFramesBetweenIncome.max(it.m_lastIncomeFrame.wrapping_sub(now));
        it.m_lastIncomeFrame = now
    }
}
