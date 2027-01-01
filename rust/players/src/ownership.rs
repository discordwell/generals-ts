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

//! Translated to Rust and changed: of Object.cpp and Player.cpp to whom something belongs, and what changes with that: power, and who is paid for it.

use crate::*;
use enums::*;
use object::*;
use world::{Idx, Now, W};

pub fn getNthPlayer(w: &W, player: u8) -> Idx<Player> {
    w.the::<PlayerList>().getNthPlayer(player)
}

#[members::members(ObjectOwner)]
impl Object {
    /// Without a team when it goes for good.
    pub fn setTeam(w: &mut Now, this: Obj, team: Option<Idx<Team>>) {
        // In order to prevent spawning useful units for a player after he dies, we just assign objects to the neutral player if we try to misbehave.
        let isFree = team.is_none_or(|team| w[Team::getControllingPlayer(w, team)].isPlayerActive());
        let team = if isFree { team } else { w[getNthPlayer(w, 0)].m_defaultTeam };
        Self::setTemporaryTeam(w, this, team);
        let name = team.map(|team| Team::getName(w, team).clone()).unwrap_or_default();
        if let Some(more) = w[this].m_more {
            w[more].m_originalTeamName = name
        }
    }
    pub fn setTemporaryTeam(w: &mut Now, this: Obj, team: Option<Idx<Team>>) {
        Self::setOrRestoreTeam(w, this, team, false)
    }
    pub fn setOrRestoreTeam(w: &mut Now, this: Obj, team: Option<Idx<Team>>, restoring: bool) {
        let oldTeam = w[this].m_team;
        // don't do anything if the team hasn't changed
        if oldTeam == team {
            return;
        }
        if !Object::isKindOf(w, this, KindOfType::KINDOF_PROJECTILE) {
            [oldTeam, team].into_iter().flatten().for_each(|team| forgetCounts(w, Some(w[team].m_player)))
        }
        if let Some(old) = oldTeam
            && let Some(at) = w[old].m_members.iter().rposition(|it| *it == this)
        {
            w[old].m_members.remove(at);
            Self::becomingTeamMember(w, this, old, false, false);
            joinBattlePlans(w, this, old, false, restoring)
        }
        w[this].m_team = team;
        PartitionManager_updatePlayer(w, this);
        if let Some(new) = team {
            w[new].m_members.push(this);
            Self::becomingTeamMember(w, this, new, true, restoring);
            joinBattlePlans(w, this, new, true, restoring);
            // now, adjust the attitude of the unit to its new team.
            thinkAsTeam(w, this)
        }
        // This can't just go in ::defect, because some things just do setTeam.  The act of setting a new team needs to tell the modules and do other important stuff.
        // And it needs to happen after the switch.
        if let (Some(old), Some(new), false) = (oldTeam, team, restoring) {
            let (old, new) = (w[old].m_player, w[new].m_player);
            Self::onCapture(w, this, old, new)
        }
    }
    /// Player::becomingTeamMember
    fn becomingTeamMember(w: &mut Now, this: Obj, team: Idx<Team>, yes: bool, restoring: bool) {
        // energy production/consumption hooks, note we ignore things that are UNDER_CONSTRUCTION
        if !w[this].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) {
            let player = Team::getControllingPlayer(w, team);
            Self::adjustPowerFor(w, this, player, yes)
        }
        // A closed fault: who is spied upon is so with what he gets later too.
        for spy in w[Team::getControllingPlayer(w, team)].m_spies.clone().into_iter().filter(|_| !restoring) {
            if Object::isAnyKindOf(w, this, spy.m_whichUnits) {
                Object_setVisionSpied(w, this, yes, spy.m_byWhom)
            }
        }
        // when we capture a building, we need to see if there's an AutoDepositUpdate hooked to it, if so, award the cash bonus
        if yes && w[team].m_player != NEUTRAL_PLAYER && w[this].m_behaviors.iter().any(|module| module.class() == classes::AUTO_DEPOSIT_UPDATE) {
            let player = Team::getControllingPlayer(w, team);
            AutoDepositUpdate_awardInitialCaptureBonus(w, this, player)
        }
    }
    fn onCapture(w: &mut Now, this: Obj, oldOwner: u8, newOwner: u8) {
        // A closed fault: whoever gets the units of an ally who gives up gets them all idle, hackers too.
        let isGiven = w.isOptimized() && w.the::<PlayerList>().getRelationship(oldOwner, newOwner) == Relationship::ALLIES;
        // Everybody dhills when they captured so they don't keep doing something the new player might not want him to be doing
        if w[this].m_ai.is_some() && oldOwner != newOwner && !isGiven {
            AIUpdateInterface_aiIdle(w, this, CommandSourceType::CMD_FROM_AI)
        }
        let player = getNthPlayer(w, newOwner);
        ScoreKeeper::addObjectCaptured(w, player, this);
        for module in w[this].m_behaviors.clone().iter().copied() {
            if let Some(onCapture) = moduleClass(w, module).onCapture {
                onCapture(&mut w.be(this), module, oldOwner, newOwner)
            }
        }
        // We have to undo our look for the old team and redo it for the new.
        Object_handlePartitionCellMaintenance(w, this);
        w[this].m_scriptStatus &= !(ObjectScriptStatusBit::OBJECT_STATUS_SCRIPT_UNSELLABLE.0 as u8);
        // The skirmish ai doesn't know what to do with captured faction buildings except sell them.
        if oldOwner != newOwner && w[player].m_isSkirmishAI && isFactionStructure(w, this) {
            BuildAssistant_sellObject(w, this)
        }
    }

    // ---- power

    pub fn friend_adjustPowerForPlayer(w: &mut Now, this: Obj, incoming: bool) {
        if let Some(player) = Object::getControllingPlayer(w, this) {
            Self::adjustPowerFor(w, this, player, incoming)
        }
    }
    /// We can't affect something that consumes, or else we go low power which removes the consumption which makes us not low power so we add the consumption so we go low power...
    pub fn adjustPowerOnDisabledEdge(w: &mut Now, this: Obj, becomingDisabled: bool) {
        let template = Object::getTemplate(w, this);
        let mut power = template.m_energyProduction;
        // A closed fault: an unfinished power plant has given nothing that could be taken away.
        let hasGivenNothing = w.isOptimized() && w[this].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION);
        let Some(player) = Object::getControllingPlayer(w, this).filter(|_| power > 0 && !hasGivenNothing) else { return };
        for module in w[this].m_behaviors.clone().iter().copied() {
            if module.class() == classes::POWER_PLANT_UPGRADE && moduleClass(w, module).upgradeMux.is_some_and(|mux| (mux.mux)(w, module).m_upgradeExecuted) {
                power += template.m_energyBonus
            }
        }
        if OverchargeBehavior_isOverchargeActive(w, this) {
            power += template.m_energyBonus
        }
        Energy::adjustPower(w, player, power, !becomingDisabled)
    }
    fn adjustPowerFor(w: &mut Now, this: Obj, player: Idx<Player>, incoming: bool) {
        let energy = Object::getTemplate(w, this).m_energyProduction;
        // Disabledness only affects Producers, not Consumers.
        if !(w[this].isDisabled() && energy > 0) {
            Energy::adjustPower(w, player, energy, incoming)
        }
    }
}

/// Of Player::becomingTeamMember: who enters a team with active battle plans gets its bonuses, and who leaves it loses them. Who is being made gets them when he is whole, and out of a saved game he has them already.
fn joinBattlePlans(w: &mut Now, this: Obj, team: Idx<Team>, yes: bool, restoring: bool) {
    let player = Team::getControllingPlayer(w, team);
    if !restoring && w[this].m_modulesReady && w[player].getNumBattlePlansActive() > 0 {
        Player_joinBattlePlans(w, player, this, yes)
    }
}

/// KINDOFMASK_FS: what a side builds itself
pub fn isFactionStructure(w: &W, this: Obj) -> bool {
    use KindOfType as K;
    let kinds = [
        K::KINDOF_FS_FACTORY,
        K::KINDOF_FS_BASE_DEFENSE,
        K::KINDOF_FS_TECHNOLOGY,
        K::KINDOF_FS_SUPPLY_DROPZONE,
        K::KINDOF_FS_SUPERWEAPON,
        K::KINDOF_FS_BLACK_MARKET,
        K::KINDOF_FS_SUPPLY_CENTER,
        K::KINDOF_FS_STRATEGY_CENTER,
        K::KINDOF_FS_FAKE,
        K::KINDOF_FS_INTERNET_CENTER,
        K::KINDOF_FS_ADVANCED_TECH,
        K::KINDOF_FS_BARRACKS,
        K::KINDOF_FS_WARFACTORY,
        K::KINDOF_FS_AIRFIELD,
    ];
    Object::isAnyKindOf(w, this, bitflags::KindOfMaskType::of(kinds))
}

/// How it stands to others and whom it prefers to attack is given by its team: when it changes teams, and when its AI has been made.
pub fn thinkAsTeam(w: &mut Now, this: Obj) {
    let Some((ai, team)) = w[this].m_ai.zip(w[this].m_team) else { return };
    w[ai].m_attitude = Team::getTemplateInfo(w, team).m_initialTeamAttitude;
    let info = ScriptEngine_getAttackInfo(w, &w[w[team].m_proto].m_attackPriorityName);
    // The first one is that without a name.
    if info.is_some() && info.index() != 0 {
        w[ai].m_attackInfo = info
    }
}
