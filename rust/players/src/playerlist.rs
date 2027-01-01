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

//! Translated to Rust and changed: of PlayerList.cpp and Player.cpp how a game's players begin, and what is done for each of them once a frame.

use crate::*;
use enums::*;
use object::*;
use text::{AsciiString, UnicodeString};
use world::{Idx, Now, World};

/// How a player begins: what the original finds in the map and in the room. The rest stands in the template of his side.
#[derive(Clone, Default)]
pub struct Side {
    pub name: AsciiString,
    pub displayName: UnicodeString,
    pub template: PlayerTemplateRef,
    pub playerType: PlayerType,
    pub isSkirmishAI: bool,
    /// 0 for what the template has, or for what everybody gets
    pub color: i32,
    pub nightColor: i32,
    pub mpStartIndex: i32,
    pub money: u32,
    /// What map and room change of the template's
    pub handicap: Option<Handicap>,
}

/// The players of a game, each with his default team. The first one is the neutral one, who has nothing to do with anybody. All others are enemies until somebody says something else.
///
/// Number and name of the team are the original's where somebody gives them (`Team::m_id`): else the team of player 3 has number 4.
pub fn newGame(w: &mut World, sides: &[Side]) {
    let mut list = PlayerList::default();
    let rules = w.rules::<Rules>();
    let templates: Vec<PlayerTemplate> = sides
        .iter()
        .map(|side| if side.template.is_some() { rules.ThePlayerTemplateStore[side.template].clone() } else { PlayerTemplate::default() })
        .collect();
    let defaultMoney = rules.TheGlobalData.m_defaultStartingCash;
    for (i, (side, template)) in sides.iter().zip(templates).enumerate() {
        let index = i as u8;
        let money = [side.money, template.m_money, defaultMoney].into_iter().find(|money| *money != 0).unwrap_or(0);
        let hasColor = |color: i32| if color != 0 { color } else { template.m_preferredColor.getAsInt() | 0xff00_0000_u32 as i32 };
        let name = [b"team", &side.name[..]].concat();
        let team = Team { m_id: i as u32 + 1, m_player: index, m_name: name[..].into(), ..Default::default() };
        let team = w.add_free(team);
        let player = Player {
            m_playerIndex: index,
            m_playerName: side.name.clone(),
            m_playerDisplayName: side.displayName.clone(),
            m_playerTemplate: side.template,
            m_side: template.m_side.clone(),
            m_baseSide: template.m_baseSide.clone(),
            m_playerType: side.playerType,
            m_isSkirmishAI: side.isSkirmishAI,
            // Without any template it is a test, or nobody.
            m_isPlayableSide: template.m_playableSide || side.template.is_none() && i != 0,
            m_mpStartIndex: side.mpStartIndex,
            m_color: hasColor(side.color),
            m_nightColor: hasColor(side.nightColor),
            m_money: Money { m_money: if i == 0 { 0 } else { money } },
            m_handicap: side.handicap.clone().unwrap_or(template.m_handicap.clone()),
            m_defaultTeam: Some(team),
            m_teams: vec![team],
            m_observer: template.m_observer,
            m_isPlayerDead: template.m_observer, // observers are dead
            ..Default::default()
        };
        list.m_players.push(w.add_free(player));
        list.m_allies.push(Players::of(index));
        let others = Players(((1 << sides.len()) - 1) & !1 & !Players::of(index).0);
        list.m_enemies.push(if i == 0 { Players::NONE } else { others });
        list.m_teamRelations.push(Default::default())
    }
    let players = list.m_players.clone();
    w.put(list);
    for player in players {
        w.now(player, |w| Player::resetRank(w, player))
    }
}
/// One more team for a player: a map has them, and a saved game.
pub fn addTeam(w: &mut Now, id: u32, name: AsciiString, player: u8) -> Idx<Team> {
    let team = w.add_free(Team { m_id: id, m_player: player, m_name: name, ..Default::default() });
    let player = getNthPlayer(w, player);
    w[player].m_teams.push(team);
    team
}

/// PlayerList::update: PLAYERS, behind the turns of all things
pub fn updatePlayers(w: &mut World) {
    for player in w.the::<PlayerList>().m_players.clone() {
        if w[player].m_energy.m_powerSabotagedTillFrame != 0 {
            w.now(player, |w| Energy::checkSabotage(w, player))
        }
    }
}

/// Behind a loaded game, and whenever somebody has said anew to whom the teams belong: who is in which team, which teams are whose, and the power that their buildings give, which no saved game has either.
pub fn settleTeams(w: &mut World) {
    let (teams, mut objects): (Vec<Idx<Team>>, Vec<Obj>) = (w.all().collect(), w.all().collect());
    let players = w.the::<PlayerList>().m_players.clone();
    for player in &players {
        w[*player].m_teams.clear();
        (w[*player].m_energy.m_energyProduction, w[*player].m_energy.m_energyConsumption) = (0, 0)
    }
    let mut teams: Vec<(u32, Idx<Team>)> = teams.into_iter().map(|team| (w[team].m_id, team)).collect();
    teams.sort_by_key(|(id, _)| *id);
    for (_, team) in teams {
        w[team].m_members.clear();
        let player = players[w[team].m_player as usize];
        w[player].m_teams.push(team)
    }
    // Who came first is the first: by their numbers.
    objects.sort_by_key(|object| w.number(*object));
    for object in objects {
        if let Some(team) = w[object].m_team {
            w[team].m_members.push(object);
            w.now(object, |w| {
                if !w[object].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) {
                    Object::friend_adjustPowerForPlayer(w, object, true)
                }
            })
        }
    }
}
