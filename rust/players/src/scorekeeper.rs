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

//! Translated to Rust and changed: ScoreKeeper.cpp. While nobody has said that points do not count, they do (GameLogic::isScoringEnabled is a script's).

use bitflags::KindOfMaskType;
use enums::{KindOfType, ObjectStatusTypes};
use object::*;
use world::{Idx, Now, W};

/// Which of the counters an object belongs to
#[derive(PartialEq)]
enum Counts {
    Building,
    Unit,
    Nothing,
}
/// `kind`: KINDOF_SCORE_CREATE for what is built, KINDOF_SCORE_DESTROY for what is lost
fn counts(w: &W, obj: Obj, kind: KindOfType) -> Counts {
    let is = |kinds: &[KindOfType]| Object::getTemplate(w, obj).m_kindof.testForAll(KindOfMaskType::of(kinds.iter().copied()));
    let counts = is(&[KindOfType::KINDOF_SCORE]) || is(&[kind]);
    match counts {
        true if is(&[KindOfType::KINDOF_STRUCTURE]) => Counts::Building,
        true if is(&[KindOfType::KINDOF_INFANTRY]) || is(&[KindOfType::KINDOF_VEHICLE]) => Counts::Unit,
        _ => Counts::Nothing,
    }
}
fn addToMap(map: &mut ObjectCountMap, thing: ThingTemplateRef, number: i32) {
    *map.entry(thing.index() as u32).or_default() += number
}

#[members::members]
impl ScoreKeeper {
    pub fn addMoneySpent(w: &mut Now, player: Idx<Player>, money: i32) {
        w[player].m_scoreKeeper.m_totalMoneySpent += money
    }
    pub fn addMoneyEarned(w: &mut Now, player: Idx<Player>, money: i32) {
        w[player].m_scoreKeeper.m_totalMoneyEarned += money
    }
    pub fn addObjectBuilt(w: &mut Now, player: Idx<Player>, o: Obj) {
        Self::built(w, player, o, 1)
    }
    pub fn removeObjectBuilt(w: &mut Now, player: Idx<Player>, o: Obj) {
        Self::built(w, player, o, -1)
    }
    fn built(w: &mut Now, player: Idx<Player>, o: Obj, number: i32) {
        let (counts, thing) = (counts(w, o, KindOfType::KINDOF_SCORE_CREATE), w[o].m_template);
        let score = &mut w[player].m_scoreKeeper;
        match counts {
            Counts::Building => score.m_totalBuildingsBuilt += number,
            Counts::Unit => score.m_totalUnitsBuilt += number,
            Counts::Nothing => return,
        }
        addToMap(&mut score.m_objectsBuilt, thing, number)
    }
    pub fn addObjectCaptured(w: &mut Now, player: Idx<Player>, o: Obj) {
        if !Object::isKindOf(w, o, KindOfType::KINDOF_STRUCTURE) {
            return;
        }
        let (isFaction, thing) = (Object::isKindOf(w, o, KindOfType::KINDOF_SCORE), w[o].m_template);
        let score = &mut w[player].m_scoreKeeper;
        if isFaction {
            score.m_totalFactionBuildingsCaptured += 1
        } else {
            score.m_totalTechBuildingsCaptured += 1
        }
        addToMap(&mut score.m_objectsCaptured, thing, 1)
    }
    /// `player` has destroyed it. Whose it was counts too.
    pub fn addObjectDestroyed(w: &mut Now, player: Idx<Player>, o: Obj) {
        let (counts, thing) = (counts(w, o, KindOfType::KINDOF_SCORE_DESTROY), w[o].m_template);
        let Some(whose) = Object::getPlayerIndex(w, o) else { return };
        if counts == Counts::Nothing || w[o].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) {
            return;
        }
        let score = &mut w[player].m_scoreKeeper;
        *if counts == Counts::Building { &mut score.m_totalBuildingsDestroyed } else { &mut score.m_totalUnitsDestroyed }.entry(whose).or_default() += 1;
        addToMap(score.m_objectsDestroyed.entry(whose).or_default(), thing, 1)
    }
    pub fn addObjectLost(w: &mut Now, player: Idx<Player>, o: Obj) {
        let (counts, thing) = (counts(w, o, KindOfType::KINDOF_SCORE_DESTROY), w[o].m_template);
        if counts == Counts::Nothing || w[o].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) {
            return;
        }
        let score = &mut w[player].m_scoreKeeper;
        if counts == Counts::Building {
            score.m_totalBuildingsLost += 1
        } else {
            score.m_totalUnitsLost += 1
        }
        addToMap(&mut score.m_objectsLost, thing, 1)
    }
    /// Performs the equation to calculate the score
    pub fn calculateScore(w: &mut Now, player: Idx<Player>) -> i32 {
        let (me, score) = (w[player].m_playerIndex, &mut w[player].m_scoreKeeper);
        let others = |of: &std::collections::BTreeMap<u8, i32>| of.iter().filter(|(whose, _)| **whose != me).map(|(_, count)| count * 100).sum::<i32>();
        score.m_currentScore = score.m_totalUnitsBuilt * 100
            + score.m_totalMoneyEarned
            + score.m_totalBuildingsBuilt * 100
            + others(&score.m_totalUnitsDestroyed)
            + others(&score.m_totalBuildingsDestroyed);
        score.m_currentScore
    }
}
