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

//! The scripts of maps and of computer players: ScriptEngine.cpp, Scripts.cpp, ScriptConditions.cpp, ScriptActions.cpp and ObjectTypes.cpp.
//!
//! A script is a list of conditions and a list of actions. The scripts themselves (`scripts.rs`) never change; what does is in the one row of the engine (`engine.rs`). `templates.rs` has the list of all conditions and actions, with the
//! types of their arguments and the function of each: whoever writes a new one puts it there. This crate lies above all areas and calls them directly. They call it by slots, and know a script by its name.

mod actions;
mod buttons;
mod conditions;
mod engine;
mod local;
mod page;
mod party;
mod scripts;
mod standin;
mod templates;
pub use actions::{referenceThing, setReceivingDifficultyBonus, setScriptStatus};
pub use engine::*;
pub use page::{ActionRef, Answer};
pub use party::{Asks, EACH_SECOND, Goes, MOST_MEMBERS, asks, goes, leaveTo, peopleOf};
pub use scripts::*;
pub use standin::*;
pub use templates::*;

use engine::of;
use object::*;

/// Puts the functions of this crate into the slots of those who lie below it.
pub fn fill() {
    slots::ScriptEngine_update.fill(ScriptEngine::update);
    slots::ScriptEngine_runScript.fill(ScriptEngine::runScript);
    slots::ScriptEngine_runObjectScript.fill(ScriptEngine::runObjectScript);
    slots::ScriptEngine_executeActionsOf.fill(ScriptEngine::executeActionsOf);
    slots::ScriptEngine_findScript.fill(|w, name| engine(w).m_scripts.findScript(name));
    slots::ScriptEngine_evaluateConditions.fill(|w, script, team, player| {
        let all = &engine(w).m_scripts;
        // Hundreds of teams ask in each turn, and most of them wait for a flag.
        if engine(w).isShut(all.gate(script as usize)) {
            return false;
        }
        let all = all.clone();
        ScriptEngine::evaluateConditions(w, &all.scripts[script as usize], team, player)
    });
    slots::ScriptEngine_getScript.fill(|w, script| {
        let Script { m_isOneShot, m_easy, m_normal, m_hard, m_delayEvaluationSeconds, .. } = engine(w).m_scripts.scripts[script as usize];
        ScriptHead { m_isOneShot, m_easy, m_normal, m_hard, m_delayEvaluationSeconds }
    });
    slots::ScriptEngine_hasAction.fill(|w, name| {
        let all = &engine(w).m_scripts;
        all.findScript(name).is_some_and(|script| !all.scripts[script as usize].m_action.is_empty())
    });
    slots::ScriptEngine_notifyOfTeamDestruction.fill(ScriptEngine::notifyOfTeamDestruction);
    slots::ScriptEngine_removeAllSequentialScripts_Team.fill(ScriptEngine::notifyOfTeamDestruction);
    slots::ScriptEngine_removeAllSequentialScripts.fill(ScriptEngine::removeAllSequentialScripts);
    slots::ScriptEngine_clearTeamFlags.fill(ScriptEngine::clearTeamFlags);
    slots::ScriptEngine_windClock.fill(windClock);
    slots::ScriptEngine_beginStandIn.fill(beginStandIn);
    slots::ScriptEngine_getGlobalDifficulty.fill(|w| engine(w).m_gameDifficulty);
    slots::ScriptEngine_getParty.fill(|w, player| {
        let party = &engine(w).m_party;
        party.contains(&player).then(|| (party[0], party.len() as u8))
    });
    slots::ScriptEngine_isInSinglePlayerGame.fill(|w| engine(w).m_isSinglePlayerGame);
    slots::ScriptEngine_getSkirmishEnemyPlayer.fill(ScriptEngine::getSkirmishEnemyPlayer);
    slots::ScriptEngine_addObjectToCache.fill(ScriptEngine::addObjectToCache);
    slots::ScriptEngine_notifyOfObjectDestruction.fill(ScriptEngine::notifyOfObjectDestruction);
    slots::ScriptEngine_notifyOfObjectCreationOrDestruction.fill(|w| {
        let now = w.getFrame();
        w.the_mut::<ScriptEngine>().m_frameObjectCountChanged = now
    });
    slots::ScriptEngine_objectChangedTriggerAreas.fill(|w, team| {
        let now = w.getFrame();
        w.the_mut::<GameLogic>().m_frameObjectsChangedTriggerAreas = now;
        if let Some(team) = team {
            w[team].m_enteredOrExited = true
        }
    });
    slots::AttackPriorityInfo_getPriority.fill(|w, info, victim| ScriptEngine_getAttackPriority(w, info, w[victim].m_template));
    slots::ScriptEngine_transferObjectName.fill(|w, from, to| {
        let name = getName(w, from);
        ScriptEngine::transferObjectName(w, &name, to)
    });
    slots::ScriptEngine_notifyOfTriggeredSpecialPower
        .fill(|w, player, name, source| of(&mut w.the_mut::<ScriptEngine>().m_triggeredSpecialPowers, player).push((name.clone(), source)));
    slots::ScriptEngine_notifyOfCompletedSpecialPower
        .fill(|w, player, name, source| of(&mut w.the_mut::<ScriptEngine>().m_finishedSpecialPowers, player).push((name.clone(), source)));
    slots::ScriptEngine_notifyOfCompletedUpgrade
        .fill(|w, player, name, source| of(&mut w.the_mut::<ScriptEngine>().m_completedUpgrades, player).push((name.clone(), source)));
    slots::ScriptEngine_notifyOfAcquiredScience.fill(|w, player, science| of(&mut w.the_mut::<ScriptEngine>().m_acquiredSciences, player).push(science));
    slots::ScriptEngine_getObjectsShouldReceiveDifficultyBonus.fill(|w| engine(w).m_objectsShouldReceiveDifficultyBonus);
    slots::ScriptEngine_getChooseVictimAlwaysUsesNormal.fill(|w| engine(w).m_ChooseVictimAlwaysUsesNormal);
    slots::ScriptEngine_getAttackInfo.fill(|w, name| engine(w).getAttackInfo(name));
    fn attackInfo<'a>(w: &'a W, info: AttackPriorityInfoRef) -> &'a engine::AttackPriorityInfo {
        let all = &engine(w).m_attackPriorityInfo;
        let info = if info.is_some() { info.index() } else { 0 };
        &all[info.min(all.len() - 1)]
    }
    slots::ScriptEngine_getAttackPriority.fill(|w, info, thing| attackInfo(w, info).getPriority(rules(w).TheThingFactory.getFinalOverride(thing)));
    slots::AttackPriorityInfo_getHighest.fill(|w, info| attackInfo(w, info).getHighest());
    slots::ScriptEngine_adjustToppleDirection.fill(|w, object, direction| {
        let name = getName(w, object);
        if let Some(it) = engine(w).m_toppleDirections.iter().find(|it| !name.is_empty() && it.0 == name) {
            *direction = it.1;
            direction.normalize()
        }
    });
    slots::ScriptEngine_isTimeFrozen.fill(|w| engine(w).isTimeFrozen());
    slots::ScriptEngine_isGameEnding.fill(|w| engine(w).isGameEnding())
}
