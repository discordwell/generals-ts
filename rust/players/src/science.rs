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

//! Translated to Rust and changed: of Science.cpp what one asks before a science is bought.

use enums::{KindOfType, ScienceType};
use object::*;
use std::collections::BTreeSet;
use world::W;

pub fn getSciencePurchaseCost(w: &W, science: ScienceType) -> i32 {
    rules(w).TheScienceStore.findScienceInfo(science).map_or(0, |it| it.m_sciencePurchasePointCost)
}
pub fn isScienceGrantable(w: &W, science: ScienceType) -> bool {
    rules(w).TheScienceStore.findScienceInfo(science).is_some_and(|it| it.m_grantable)
}
pub fn playerHasPrereqsForScience(w: &W, player: &Player, science: ScienceType) -> bool {
    rules(w).TheScienceStore.findScienceInfo(science).is_some_and(|it| it.m_prereqSciences.iter().all(|before| player.hasScience(*before)))
}
/// A closed fault: whoever captures the factory of a sister general cannot build there what he builds at home without a promotion. So he has each science that somebody else's unit with the same picture asks for, when his own asks
/// for none.
pub fn sciencesOfOwnUnits(w: &W, side: &[u8]) -> Vec<ScienceType> {
    let all = rules(w).TheThingFactory.iter().map(|(_, it)| it);
    let units = Vec::from_iter(all.filter(|it| !it.m_buttonImageName.is_empty() && !it.m_kindof.test(KindOfType::KINDOF_STRUCTURE) && it.m_buildCost != 0));
    let sciences = |it: &ThingTemplate| Vec::from_iter(it.m_prereqInfo.iter().flat_map(|it| &it.m_prereqSciences).copied());
    let own: BTreeSet<_> = units.iter().filter(|it| it.m_defaultOwningSide[..] == *side && sciences(it).is_empty()).map(|it| &it.m_buttonImageName).collect();
    let mut all = Vec::from_iter(units.iter().filter(|it| own.contains(&it.m_buttonImageName)).flat_map(|it| sciences(it)));
    all.sort_by_key(|science| science.0);
    all.dedup();
    all
}
