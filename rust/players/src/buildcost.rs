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

//! Translated to Rust and changed: of ThingTemplate.cpp and ProductionPrerequisite.cpp what depends on who builds: the price, the time, and what he must have before.

use crate::*;
use enums::{BuildCompletionType, Handicap_HandicapType, ProductionPrerequisite_UNIT_OR_WITH_PREV};
use math::basetype::REAL_TO_INT;
use object::*;
use text::NameKeyType;
use world::{Idx, W};

/// What a side has for this thing in one of its lists: getProductionCostChangePercent and the like. They are few.
pub fn changeFor<T: Copy>(w: &W, player: &Player, list: fn(&PlayerTemplate) -> &[(NameKeyType, T)], thing: &ThingTemplate) -> Option<T> {
    let side = player.m_playerTemplate;
    let all = if side.is_some() { list(&rules(w).ThePlayerTemplateStore[side]) } else { &[] };
    if all.is_empty() {
        return None;
    }
    let key = rules(w).TheNameKeyGenerator.findKey(&thing.m_nameString)?;
    all.iter().find(|(name, _)| *name == key).map(|(_, change)| *change)
}

#[members::members(BuildCost)]
impl ThingTemplate {
    pub fn calcCostToBuild(w: &W, this: ThingTemplateRef, player: Option<Idx<Player>>) -> i32 {
        let Some(player) = player else { return 0 };
        let (template, player) = (&rules(w).TheThingFactory[this], &w[player]);
        // changePercent format is "-.2 equals 20% cheaper"
        let mut factionModifier = 1.0 + changeFor(w, player, |side| &side.m_productionCostChanges, template).unwrap_or(0.0);
        factionModifier *= Player::getProductionCostChangeBasedOnKindOf(player, template.m_kindof);
        REAL_TO_INT(template.m_buildCost as Real * factionModifier * player.m_handicap.getHandicap(Handicap_HandicapType::BUILDCOST, template))
    }

    /// calculate how long (in logic frames) it will take the given player to build this unit
    pub fn calcTimeToBuild(w: &W, this: ThingTemplateRef, owner: Idx<Player>) -> i32 {
        let (template, player, data) = (&rules(w).TheThingFactory[this], &w[owner], &rules(w).TheGlobalData);
        let mut buildTime = REAL_TO_INT(template.m_buildTime * stepsPerSecond(w) as Real);
        buildTime = REAL_TO_INT(buildTime as Real * player.m_handicap.getHandicap(Handicap_HandicapType::BUILDTIME, template));
        let factionModifier = 1.0 + changeFor(w, player, |side| &side.m_productionTimeChanges, template).unwrap_or(0.0);
        buildTime = REAL_TO_INT(buildTime as Real * factionModifier);

        // Adjust build time based on energy supply.
        let ratio = player.m_energy.getEnergySupplyRatio(w.getFrame()); // I'm at 80% Energy
        let EnergyPercent = if ratio > 1.0 { 1.0 } else { ratio }; // it is a true ratio, but we don't care about excess.
        let EnergyShort = (1.0 - EnergyPercent) * data.m_LowEnergyPenaltyModifier; // so I am 20% short, which is a 40% penalty, or a 10% penalty
        let mut penaltyRate = 1.0 - EnergyShort;
        if penaltyRate < data.m_MinLowEnergyProductionSpeed {
            penaltyRate = data.m_MinLowEnergyProductionSpeed // bind so 0% does not dead stop you
        }
        // and make 99% look like 80% (eg) since most of the time you are down only a little
        if EnergyPercent < 1.0 && penaltyRate > data.m_MaxLowEnergyProductionSpeed {
            penaltyRate = data.m_MaxLowEnergyProductionSpeed
        }
        if penaltyRate <= 0.0 {
            penaltyRate = 0.01 // Design won't make the minimum 0, they promise
        }
        buildTime = REAL_TO_INT(buildTime as Real / penaltyRate);

        // Multiple build facilities can have an added production bonus.
        if template.m_buildCompletion == BuildCompletionType::BC_APPEARS_AT_RALLY_POINT
            && data.m_MultipleFactory > 0.0
            && let Some(facility) = template.m_prereqInfo.first().and_then(|it| getExistingBuildFacilityTemplate(w, it, owner))
        {
            let count = Player::countObjectsByThingTemplate(w, owner, &[facility], false, true)[0];
            for _ in 1..count {
                buildTime = REAL_TO_INT(buildTime as Real * data.m_MultipleFactory)
            }
        }
        buildTime
    }
}

/// How many the player has of each of the things that are asked for, dead ones too, and none that is not finished.
fn calcNumPrereqUnitsOwned(w: &W, this: &ProductionPrerequisite, player: Idx<Player>) -> Vec<i32> {
    let things: Vec<ThingTemplateRef> = this.m_prereqUnits.iter().map(|it| it.unit).collect();
    Player::countObjectsByThingTemplate(w, player, &things, false, true)
}
/// The first of those that may make it which the player has
fn getExistingBuildFacilityTemplate(w: &W, this: &ProductionPrerequisite, player: Idx<Player>) -> Option<ThingTemplateRef> {
    let owned = calcNumPrereqUnitsOwned(w, this, player);
    this.getAllPossibleBuildFacilityTemplates().zip(owned).find(|(_, count)| *count > 0).map(|(it, _)| it)
}
/// ProductionPrerequisite::isSatisfied
pub fn isSatisfied(w: &W, this: &ProductionPrerequisite, player: Idx<Player>) -> bool {
    // gotta have all the prereq sciences.
    if !this.m_prereqSciences.iter().all(|it| w[player].hasScience(*it)) {
        return false;
    }
    // the player must have at least one instance of each prereq unit, or of one of those that may stand in its place.
    let owned = calcNumPrereqUnitsOwned(w, this, player);
    let mut isMissing = false;
    for (it, count) in this.m_prereqUnits.iter().zip(owned) {
        if it.flags & ProductionPrerequisite_UNIT_OR_WITH_PREV != 0 {
            isMissing &= count == 0
        } else if isMissing {
            return false;
        } else {
            isMissing = count == 0
        }
    }
    !isMissing
}
