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

//! Translated to Rust and changed: RankInfo.cpp: what a player's rank costs and brings.

use crate::*;
use enums::*;
use fields::fields;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct RankInfo {
        m_rankName: UnicodeString, "RankName": parseAndTranslateLabel;
        m_skillPointsNeeded: i32, "SkillPointsNeeded": INI::parseInt;
        m_sciencePurchasePointsGranted: i32, "SciencePurchasePointsGranted": INI::parseInt;
        m_sciencesGranted: Vec<ScienceType>, "SciencesGranted": parseScienceVector;
    }
}
/// By rank: the first one is 1.
pub type RankInfoStore = Overridables<RankInfo>;

impl RankInfoStore {
    pub fn getRankLevelCount(&self) -> i32 {
        (1..).find(|rank| self.find(NameKeyType(*rank)).is_none()).unwrap_or(1) - 1
    }
    /// note that level is 1...n, NOT 0...n-1
    pub fn getRankInfo(&self, level: i32) -> Option<&RankInfo> {
        let at = self.find(NameKeyType(level));
        at.is_some().then(|| &self[self.getFinalOverride(at)])
    }
    pub fn friend_parseRankDefinition(ini: &mut INI, rules: &mut Rules) -> Result<()> {
        let rank = INI::scanInt(ini.getNextToken()?)?;
        let isOverride = ini.getLoadType() == INILoadType::INI_LOAD_CREATE_OVERRIDES;
        let count = rules.TheRankInfoStore.getRankLevelCount();
        // we aren't allowed to add ranks in overrides, only to override existing ones.
        if isOverride && !(1..=count).contains(&rank) {
            return error("INI_INVALID_DATA", "Rank not found in map.ini");
        }
        if !isOverride && rank != count + 1 {
            return error("INI_INVALID_DATA", "Ranks must increase monotonically");
        }
        let mut info = rules.TheRankInfoStore.getRankInfo(rank).cloned().unwrap_or_default();
        ini.initFromINI(&mut info, rules)?;
        rules.TheRankInfoStore.put(NameKeyType(rank), info, isOverride);
        Ok(())
    }
}
