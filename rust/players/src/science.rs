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

use enums::ScienceType;
use object::*;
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
