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
use math::basetype::RTS;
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
    /// None: what the template has, or what everybody gets. A game may begin with nothing.
    pub money: Option<u32>,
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
        let money = side.money.unwrap_or(if template.m_money != 0 { template.m_money } else { defaultMoney });
        let hasColor = |color: i32| if color != 0 { color } else { template.m_preferredColor.getAsInt() | 0xff00_0000_u32 as i32 };
        let player = Player {
            m_playerIndex: index,
            m_playerName: side.name.clone(),
            m_playerDisplayName: side.displayName.clone(),
            m_playerTemplate: side.template,
            m_side: template.m_side.clone(),
            m_baseSide: if RTS::GENERALS() { template.m_side.clone() } else { template.m_baseSide.clone() },
            m_playerType: side.playerType,
            m_isSkirmishAI: side.isSkirmishAI,
            // Without any template it is a test, or nobody.
            m_isPlayableSide: template.m_playableSide || side.template.is_none() && i != 0,
            m_mpStartIndex: side.mpStartIndex,
            m_color: hasColor(side.color),
            m_nightColor: hasColor(side.nightColor),
            m_money: Money { m_money: if i == 0 { 0 } else { money } },
            m_handicap: side.handicap.clone().unwrap_or(template.m_handicap.clone()),
            m_observer: template.m_observer,
            m_isPlayerDead: template.m_observer, // observers are dead
            ..Default::default()
        };
        list.m_players.push(w.add_free(player));
        list.m_allies.push(Players::of(index));
        let others = Players(((1 << sides.len()) - 1) & !1 & !Players::of(index).0);
        list.m_enemies.push(if i == 0 { Players::NONE } else { others });
        list.m_neutrals.push(Players::NONE);
        list.m_teamRelations.push(Default::default())
    }
    let players = list.m_players.clone();
    w.put(list);
    w.put(TeamFactory::default());
    for player in players {
        w.now(player, |w| {
            let name = [b"team", &w[player].m_playerName[..]].concat();
            let team = addTeam(w, None, name[..].into(), w[player].m_playerIndex);
            w[player].m_defaultTeam = Some(team);
            Player::resetRank(w, player)
        })
    }
}
/// One more team for a player, the only one of its kind.
pub fn addTeam(w: &mut Now, id: Option<u32>, name: AsciiString, player: u8) -> Idx<Team> {
    let kind = TeamPrototype {
        m_id: w.the::<TeamFactory>().m_uniqueTeamPrototypeID + 1,
        m_name: name,
        m_isSingleton: true,
        m_owningPlayer: player,
        ..Default::default()
    };
    let kind = TeamFactory::addPrototype(w, kind);
    let team = TeamFactory::addTeam(w, kind, id);
    (w[team].m_active, w[team].m_created) = (true, true);
    team
}

/// What AcademyStats::update finds in this step: whether he has become poor, whether he has power, and whether that is new. None for an unknown side: don't provide ANY advice. Simplicity reasons.
fn lookAtAcademy(w: &W, player: Idx<Player>) -> Option<(bool, bool, bool)> {
    // A fault of the original: it looks for what a supply center costs in a set of buttons that it never finds, so it always takes this.
    const SUPPLY_CENTER_COST: u32 = 1000;
    let me = &w[player];
    if !["USA", "China", "GLA"].iter().any(|side| me.m_baseSide.eq_ignore_ascii_case(side.as_bytes())) {
        return None;
    }
    let it = &me.m_academyStats;
    let isPoor = it.m_supplyCentersBuilt == 0 && !it.m_spentCashBeforeBuildingSupplyCenter && me.m_money.countMoney() < SUPPLY_CENTER_COST;
    let hasPower = me.m_energy.hasSufficientPower(w.getFrame());
    Some((isPoor, hasPower, hasPower != it.m_hadPowerLastCheck))
}
/// AcademyStats::update
fn updateAcademy(w: &mut Now, player: Idx<Player>) {
    let Some((isPoor, hasPower, hasChanged)) = lookAtAcademy(w, player) else { return };
    if w[player].m_academyStats.m_firstUpdate {
        for obj in Player::objects(w, player).collect::<Vec<_>>() {
            AcademyStats::recordProduction(w, player, obj)
        }
        w[player].m_academyStats.m_firstUpdate = false
    }
    if isPoor || hasChanged {
        let now = w.getFrame();
        let it = &mut w[player].m_academyStats;
        it.m_spentCashBeforeBuildingSupplyCenter |= isPoor;
        if hasChanged && !hasPower {
            it.m_oldestPowerOutFrame = now
        } else if hasChanged {
            it.m_powerOutMaxFrames = it.m_powerOutMaxFrames.max(now.wrapping_sub(it.m_oldestPowerOutFrame))
        }
        it.m_hadPowerLastCheck = hasPower
    }
}

/// PlayerList::update: PLAYERS, behind the turns of all things
pub fn updatePlayers(w: &mut World) {
    countMany(w);
    w.the_mut::<GameLogic>().m_isStill = true;
    thinkInTurns(w);
    w.the_mut::<GameLogic>().m_isStill = false
}
fn thinkInTurns(w: &mut World) {
    let isTurn = w.ask(|w| w.getFrame().is_multiple_of(stepsOfATurn(w)));
    for player in w.the::<PlayerList>().m_players.clone() {
        if !isTurn {
            // A building that has trained somebody does not stand idle until its player thinks again.
            if w[player].m_ai.is_some_and(|ai| w[ai].m_teamDelay == 0) {
                w.now(player, |w| AIPlayer_trainOn(w, player))
            }
            continue;
        }
        if !w.isThorough && w.ask(|w| hasNoNews(w, player) && Player_isQuiet(w, player)) {
            w.nothing();
            Player_letTimePass(w, player)
        } else {
            w.now(player, |w| {
                updateAcademy(w, player);
                Player_update(w, player)
            })
        }
        if w[player].m_energy.m_powerSabotagedTillFrame != 0 {
            w.now(player, |w| Energy::checkSabotage(w, player))
        }
    }
}
/// `updateAcademy` would do nothing.
fn hasNoNews(w: &W, player: Idx<Player>) -> bool {
    !w[player].m_academyStats.m_firstUpdate && lookAtAcademy(w, player).is_none_or(|(isPoor, _, hasChanged)| !isPoor && !hasChanged)
}
