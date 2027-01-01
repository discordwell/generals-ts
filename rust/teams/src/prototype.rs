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

//! Translated to Rust and changed: classes TeamPrototype and TeamFactory of Team.cpp: the kinds of teams, and how one of them is made.

use crate::{TeamStates, scriptNumber};
use enums::*;
use object::*;
use text::AsciiString;
use world::{Idx, Now, W};

#[members::members]
impl TeamPrototype {
    pub fn setControllingPlayer(w: &mut Now, this: Idx<TeamPrototype>, newController: Idx<Player>) {
        let old = w.the::<PlayerList>().getNthPlayer(w[this].m_owningPlayer);
        // removeTeamFromList and addTeamToList: it is his last one now, also when it was his before.
        w[old].m_playerTeamPrototypes.retain(|it| *it != this);
        w[newController].m_playerTeamPrototypes.push(this);
        let player = w[newController].m_playerIndex;
        [w[old].m_playerIndex, player].into_iter().for_each(|player| forgetCounts(w, Some(player)));
        w[this].m_owningPlayer = player;
        for team in w[this].m_teamInstances.clone() {
            w[team].m_player = player;
            for obj in w[team].m_members.clone() {
                PartitionManager_updatePlayer(w, obj)
            }
        }
    }
    /// Count the number of teams that have been instanced by this prototype
    pub fn countTeamInstances(w: &W, this: Idx<TeamPrototype>) -> i32 {
        w[this].m_teamInstances.len() as i32
    }
    /// Make a team more likely to be selected by the ai for building due to success.
    pub fn increaseAIPriorityForSuccess(w: &mut Now, this: Idx<TeamPrototype>) {
        let info = &mut w[this].m_teamTemplate;
        info.m_productionPriority = info.m_productionPriority.wrapping_add(info.m_productionPrioritySuccessIncrease)
    }
    /// Make a team less likely to be selected by the ai for building due to failure.
    pub fn decreaseAIPriorityForFailure(w: &mut Now, this: Idx<TeamPrototype>) {
        let info = &mut w[this].m_teamTemplate;
        info.m_productionPriority = info.m_productionPriority.wrapping_sub(info.m_productionPriorityFailureDecrease)
    }

    /// Whether the map or the skirmish's scripts say that it is time for such a team: the conditions of the script m_productionCondition.
    pub fn evaluateProductionCondition(w: &mut Now, this: Idx<TeamPrototype>) -> bool {
        if w[this].m_productionConditionAlwaysFalse {
            return false;
        }
        let player = w.the::<PlayerList>().getNthPlayer(w[this].m_owningPlayer);
        let number = w[this].m_productionScript.unwrap_or_else(|| scriptNumber(w, &w[this].m_teamTemplate.m_productionCondition));
        w[this].m_productionScript = Some(number);
        let script = (number != NO_SCRIPT).then(|| ScriptEngine_getScript(w, number));
        if w[this].m_hasProductionConditionScript {
            // If we are doing periodic evaluation, check the frame.
            let now = w.getFrame();
            if now < w[this].m_frameToEvaluateAt {
                return false;
            }
            let delaySeconds = script.map_or(0, |script| script.m_delayEvaluationSeconds);
            if delaySeconds > 0 {
                w[this].m_frameToEvaluateAt = now.wrapping_add(delaySeconds.wrapping_mul(w.steps() as i32) as u32)
            }
            return script.is_some() && ScriptEngine_evaluateConditions(w, number, None, Some(player));
        }
        // We haven't looked for the script yet. Is there one, and for how hard he plays?
        let difficulty = Player_getPlayerDifficulty(w, player);
        let isForHim = script.is_some_and(|script| match difficulty {
            GameDifficulty::DIFFICULTY_EASY => script.m_easy,
            GameDifficulty::DIFFICULTY_NORMAL => script.m_normal,
            GameDifficulty::DIFFICULTY_HARD => script.m_hard,
            GameDifficulty::DIFFICULTY_BRUTAL => script.m_hard && hasLargePlans(w),
            _ => true,
        });
        w[this].m_hasProductionConditionScript = isForHim;
        w[this].m_productionConditionAlwaysFalse = !isForHim;
        isForHim && ScriptEngine_evaluateConditions(w, number, None, Some(player))
    }

    /// This kind of team is no more, and who is in one of them is his player's own from now on.
    pub fn deletePrototype(w: &mut Now, this: Idx<TeamPrototype>) {
        let player = w.the::<PlayerList>().getNthPlayer(w[this].m_owningPlayer);
        for team in w[this].m_teamInstances.clone() {
            if let Some(own) = w[player].m_defaultTeam {
                Team::transferUnitsTo(w, team, own)
            }
            Team::deleteInstance(w, team)
        }
        TeamFactory::removePrototype(w, this)
    }

    /// What has happened to its teams, and those without members go.
    pub fn updateState(w: &mut Now, this: Idx<TeamPrototype>) {
        // A script may end one of them, and one that it makes has its turn in the next frame.
        for team in w[this].m_teamInstances.clone() {
            if w[this].m_teamInstances.contains(&team) {
                Team::updateState(w, team)
            }
        }
        // Don't delete singleton teams, even if they are empty.
        if w[this].m_isSingleton {
            return;
        }
        let isOver = |w: &W, team: &Idx<Team>| {
            // don't delete inactive teams - they are under construction, nor the player's default team
            let isDefault = w[Team::getControllingPlayer(w, *team)].m_defaultTeam == Some(*team);
            w[*team].m_members.is_empty() && w[*team].m_active && !isDefault
        };
        while let Some(team) = w[this].m_teamInstances.iter().copied().find(|team| isOver(w, team)) {
            Team::deleteInstance(w, team)
        }
    }
}

#[members::members]
impl TeamFactory {
    pub fn findTeamPrototypeByID(w: &W, id: u32) -> Option<Idx<TeamPrototype>> {
        w.the::<TeamFactory>().m_prototypes.iter().copied().find(|it| w[*it].m_id == id)
    }
    pub fn findTeamByID(w: &W, teamID: u32) -> Option<Idx<Team>> {
        let all = w.the::<TeamFactory>().m_prototypes.iter().flat_map(|proto| w[*proto].m_teamInstances.iter().copied());
        all.into_iter().find(|team| w[*team].m_id == teamID)
    }
    /// An inactive team, suitable for adding members to as they are built. Call Team::setActive when all members are added. None when there is no prototype of that name.
    pub fn createInactiveTeam(w: &mut Now, name: &AsciiString) -> Option<Idx<Team>> {
        let proto = TeamFactory::findTeamPrototype(w, name)?;
        let only = w[proto].m_teamInstances.first().copied().filter(|_| w[proto].m_isSingleton);
        let team = only.unwrap_or_else(|| TeamFactory::addTeam(w, proto, None));
        if w[proto].m_teamTemplate.m_executeActions {
            let script = w[proto].m_teamTemplate.m_productionCondition.clone();
            ScriptEngine_executeActionsOf(w, &script, None)
        }
        Some(team)
    }
    pub fn createTeam(w: &mut Now, name: &AsciiString) -> Option<Idx<Team>> {
        let team = Self::createInactiveTeam(w, name)?;
        Team::setActive(w, team);
        Some(team)
    }
    /// create a team given an explicit team prototype rather than a prototype name
    pub fn createTeamOnPrototype(w: &mut Now, prototype: Idx<TeamPrototype>) -> Idx<Team> {
        if let Some(only) = w[prototype].m_teamInstances.first().copied().filter(|_| w[prototype].m_isSingleton) {
            return only;
        }
        let team = TeamFactory::addTeam(w, prototype, None);
        Team::setActive(w, team);
        team
    }
    /// The team with the given name, or none if there is none of that name. If multiple instances exist, it is the newest; if there is no instance yet, one is made.
    pub fn findTeam(w: &mut Now, name: &AsciiString) -> Option<Idx<Team>> {
        let proto = TeamFactory::findTeamPrototype(w, name)?;
        let newest = w[proto].m_teamInstances.first().copied();
        if newest.is_none() && !w[proto].m_isSingleton { Self::createInactiveTeam(w, name) } else { newest }
    }
}
