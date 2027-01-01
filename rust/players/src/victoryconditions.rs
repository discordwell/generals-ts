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

//! Translated to Rust and changed: VictoryConditions.cpp: who has lost, and who has won. For whoever sits at this screen the page asks with his number.

use crate::*;
use bitflags::KindOfMaskType;
use enums::{KindOfType, VictoryType};
use object::*;
use world::{Idx, One, W, World};
use xfer::State;

/// Bits of VictoryType: what a player has to have lost
const NOTHING_LEFT: i32 = VictoryType::VICTORY_NOBUILDINGS.0 | VictoryType::VICTORY_NOUNITS.0;

/// Not in the original: nobody has lost before a script has beaten him.
pub const VICTORY_BY_EVENTS: i32 = 4;

pub struct VictoryConditions {
    pub m_victoryConditions: i32,
    /// Who takes part: neither the neutral player nor civilians, and nobody who watches
    pub m_players: Players,
    pub m_isDefeated: Players,
    pub m_singleAllianceRemaining: bool,
}
impl Default for VictoryConditions {
    fn default() -> Self {
        VictoryConditions { m_victoryConditions: NOTHING_LEFT, m_players: Players::NONE, m_isDefeated: Players::NONE, m_singleAllianceRemaining: false }
    }
}
impl One for VictoryConditions {
    const NUMBER: usize = ones::VICTORY_CONDITIONS;
}
impl State for VictoryConditions {
    fn put(&self, to: &mut Vec<u8>) {
        self.m_victoryConditions.put(to);
        self.m_players.put(to);
        self.m_isDefeated.put(to);
        self.m_singleAllianceRemaining.put(to)
    }
    fn take(&mut self, from: &mut &[u8]) -> xfer::Result<()> {
        self.m_victoryConditions.take(from)?;
        self.m_players.take(from)?;
        self.m_isDefeated.take(from)?;
        self.m_singleAllianceRemaining.take(from)
    }
}

fn areAllies(w: &W, p1: u8, p2: u8) -> bool {
    let list = w.the::<PlayerList>();
    p1 != p2 && list.m_allies[p1 as usize].has(p2) && list.m_allies[p2 as usize].has(p1)
}

impl VictoryConditions {
    /// players have been created - cache the ones of interest
    pub fn cachePlayerPtrs(w: &mut World) {
        let civilians = w.rules::<Rules>().TheNameKeyGenerator.findKey(b"FactionCivilian").map(|key| w.rules::<Rules>().ThePlayerTemplateStore.find(key));
        let takesPart = |player: &&Player| {
            let side = player.m_playerTemplate;
            player.m_playerIndex != NEUTRAL_PLAYER && side.is_some() && Some(side) != civilians && !player.m_observer
        };
        let players = w.the::<PlayerList>().m_players.iter().map(|player| &w[*player]).filter(takesPart);
        let all = players.fold(Players::NONE, |all, player| all | Players::of(player.m_playerIndex));
        w.the_mut::<VictoryConditions>().m_players = all
    }
    /// In a mission nobody takes part: there the scripts say who has won.
    pub fn update(w: &mut World) {
        let all = w.the::<VictoryConditions>().m_players;
        if all.isEmpty() {
            return;
        }
        let beaten = w.now(Idx::<Player>::default(), |w| {
            if w.the::<VictoryConditions>().m_victoryConditions == VictoryType::VICTORY_NOBUILDINGS.0 {
                for player in all.iter() {
                    let player = w.the::<PlayerList>().getNthPlayer(player);
                    Player::rememberBuilding(w, player, KindOfMaskType::of([KindOfType::KINDOF_MP_COUNT_FOR_VICTORY]))
                }
            }
            let mut beaten = Players::NONE;
            all.iter().for_each(|player| beaten.set(player, Self::hasSinglePlayerBeenDefeated(w, player)));
            // Check for a single winning alliance
            let mut alive = all.iter().filter(|player| !beaten.has(*player));
            let first = alive.next();
            if !alive.any(|player| first.is_some_and(|first| !areAllies(w, first, player))) {
                w.the_mut::<VictoryConditions>().m_singleAllianceRemaining = true
            }
            beaten
        });
        // check for player eliminations
        for player in beaten.iter() {
            if !w.the::<VictoryConditions>().m_isDefeated.has(player) {
                w.the_mut::<VictoryConditions>().m_isDefeated.set(player, true);
                w.now_nobody(|w| {
                    if w.getFrame() > frames(w, 1) {
                        PartitionManager_revealMapForPlayerPermanently(w, player)
                    }
                });
                let player = w.the::<PlayerList>().getNthPlayer(player);
                // destroy any remaining units (infantry if its a short game, for example)
                w.now(player, |w| Player::killPlayer(w, player))
            }
        }
    }
    /// has a specific player lost?
    pub fn hasSinglePlayerBeenDefeated(w: &W, player: u8) -> bool {
        let player = w.the::<PlayerList>().getNthPlayer(player);
        match w.the::<VictoryConditions>().m_victoryConditions {
            NOTHING_LEFT => !Player::hasAnyObjects(w, player),
            it if it == VictoryType::VICTORY_NOUNITS.0 => !Player::hasAnyUnits(w, player),
            it if it == VictoryType::VICTORY_NOBUILDINGS.0 => {
                !Player::hasAnyBuildings(w, player, KindOfMaskType::of([KindOfType::KINDOF_MP_COUNT_FOR_VICTORY]))
            }
            VICTORY_BY_EVENTS => w[player].m_isPlayerDead,
            _ => false,
        }
    }
    /// has a specific player and his allies won?
    pub fn hasAchievedVictory(w: &W, player: u8) -> bool {
        let this = w.the::<VictoryConditions>();
        this.m_singleAllianceRemaining
            && this.m_players.iter().any(|other| !Self::hasSinglePlayerBeenDefeated(w, other) && (player == other || areAllies(w, other, player)))
    }
    /// has a specific player and his allies lost?
    pub fn hasBeenDefeated(w: &W, player: u8) -> bool {
        w.the::<VictoryConditions>().m_singleAllianceRemaining && !Self::hasAchievedVictory(w, player)
    }
}
