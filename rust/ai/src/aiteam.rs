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

//! Translated to Rust and changed: of AIUpdate.cpp what an AI does when somebody takes the place of its victim, and when it comes to a team.

use crate::*;
use enums::*;
use math::basetype::RTS;
use object::*;
use world::{Mine, Now, W};

#[members::members(AITeam)]
impl AIUpdateInterface {
    /// Whoever attacks the one attacks the other from now on: a building and its hole.
    pub fn transferAttacks(w: &mut Now, from: ObjectID, to: Obj) {
        let id = w.getID(to);
        for other in allObjects(w).collect::<Vec<_>>() {
            let Some(ai) = w[other].m_ai else { continue };
            if w[ai].m_currentVictimID == from {
                w[ai].m_currentVictimID = id
            }
            let mut w = w.be(other);
            let ai = w.mine(ai);
            if w[ai].m_stateMachine.m_goalObjectID == from {
                AIStateMachine::setGoalObject(&mut w, ai, Some(to))
            }
            // Transfer the turrets too this frame.
            if !RTS::GENERALS() {
                for tur in [WhichTurretType::TURRET_MAIN, WhichTurretType::TURRET_ALT] {
                    let turret = AIUpdateInterface::turret(&w, ai, tur);
                    let isAtIt =
                        |turret: Mine<TurretAI>| w[turret].m_target == TurretTargetType::TARGET_OBJECT && w[turret].m_turretStateMachine.m_goalObjectID == from;
                    if turret.is_some_and(isAtIt) {
                        AIUpdateInterface::setTurretTarget(&mut w, ai, tur, Some(Target::Object(to)), true)
                    }
                }
            }
        }
    }
    /// He goes where the others of his team are and does what they do.
    pub fn joinTeam(w: &mut W, ai: Mine<AIUpdateInterface>) {
        let me = w.me();
        // the dead don't listen very well
        if w[ai].m_isAiDead || w[me].isDisabled() || Object::isKindOf(w, me.idx(), KindOfType::KINDOF_IMMOBILE) {
            return;
        }
        AIInterface::chooseLocomotorSet(w, ai, LocomotorSetType::LOCOMOTORSET_NORMAL);
        AIStateMachine::clear(w, ai);
        let Some(team) = w[me].m_team else { return };
        let isOther = |it: &Obj| *it != me.idx() && !w[*it].isDisabledByType(DisabledType::DISABLED_HELD);
        let Some(other) = Team::members(w, team).filter(isOther).find_map(|it| w[it].m_ai) else { return };
        if AIInterface::isIdle(w, other) {
            let pos = w.owner::<_, Object>(other).map(|it| *w[it].getPosition()).unwrap_or_default();
            return Self::aiMoveToPosition(w, ai, &pos, CommandSourceType::CMD_FROM_AI);
        }
        match AIStateMachine::getGoalObject(w, other) {
            Some(goal) => AIStateMachine::setGoalObject(w, ai, Some(goal)),
            None => {
                let goal = w[other].m_stateMachine.m_goalPosition;
                AIStateMachine::setGoalPosition(w, ai, &goal)
            }
        }
        // A fault of the original: "match the state" takes our own state, which clear() has just ended, and not the other's.
        w[ai].m_lastCommandSource = CommandSourceType::CMD_FROM_AI;
        AIStateMachine::setState(w, ai, AIStateType::AI_IDLE);
    }
}
