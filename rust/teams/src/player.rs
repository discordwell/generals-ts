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

//! Translated to Rust and changed: of Player.cpp and PlayerList.cpp what a player has to do with his teams.

use crate::{TeamPrototypeMembers, TeamStates};
use enums::*;
use object::*;
use world::{Idx, Now};

#[members::members(Teams)]
impl Player {
    /// Of Player::update: the teams this player owns update themselves. It comes behind what his AIPlayer does.
    pub fn updateGenericScripts(w: &mut Now, this: Idx<Player>) {
        // So often as scripts have their turn: 30 times a second, at 60 steps in every second one.
        if !w.getFrame().is_multiple_of(frames(w, 1)) {
            return;
        }
        for proto in w[this].m_playerTeamPrototypes.clone() {
            for team in w[proto].m_teamInstances.clone() {
                if w[proto].m_teamInstances.contains(&team) {
                    Team::updateGenericScripts(w, team)
                }
            }
        }
    }
    pub fn updateTeamStates(w: &mut Now, this: Idx<Player>) {
        let me = w[this].m_playerIndex;
        // A computer player has some hundred kinds of teams, and of most of them there is none.
        for proto in w[this].m_playerTeamPrototypes.clone() {
            // A script may have given it to somebody else meanwhile.
            if !w[proto].m_teamInstances.is_empty() && w[proto].m_owningPlayer == me {
                TeamPrototype::updateState(w, proto)
            }
        }
    }
    /// What the player thinks of one team, whatever he thinks of its player
    pub fn setTeamRelationship(w: &mut Now, this: Idx<Player>, that: Idx<Team>, r: Relationship) {
        let (player, id) = (w[this].m_playerIndex as usize, w[that].m_id);
        let list = w.the_mut::<PlayerList>();
        list.m_teamRelations[player].insert(id, r);
        list.m_hasTeamRelations = true
    }
    /// Without a team all of them.
    pub fn removeTeamRelationship(w: &mut Now, this: Idx<Player>, that: Option<Idx<Team>>) -> bool {
        let (player, id) = (w[this].m_playerIndex as usize, that.map(|that| w[that].m_id));
        let all = &mut w.the_mut::<PlayerList>().m_teamRelations[player];
        match id {
            Some(id) => all.remove(&id).is_some(),
            None => !std::mem::take(all).is_empty(),
        }
    }
}

#[members::members(Teams)]
impl PlayerList {
    /// At the end of each turn of the scripts: teams that have just been made, that see an enemy, are idle, have lost units.
    pub fn updateTeamStates(w: &mut Now) {
        for player in w.the::<PlayerList>().m_players.clone() {
            Player::updateTeamStates(w, player)
        }
    }
}
