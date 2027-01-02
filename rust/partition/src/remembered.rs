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

//! Translated to Rust and changed: of W3DGhostObject.cpp and PartitionManager.cpp what is no picture: a building that a player does not see any more stands on his screen as he saw it last, until he sees its place again, also when it is long gone.
//!
//! The original has it with the picture, and for the player at this screen alone. Here it is part of the state, for all players at once: a host that tells each player only what he may know says what stands here (docs/seen-only.md). It is kept
//! only where somebody asks who sees each thing (`Sight::asksWhoSees`).

use crate::PartitionManager;
use crate::sight::Sight;
use bitflags::ModelConditionFlags;
use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;
use std::sync::atomic::{AtomicBool, Ordering::Relaxed};
use world::World;

fields! {
    /// A building as some players saw it last, all of them in the same frame. `Players` have it as long as its place is in the fog for them.
    #[derive(Clone, PartialEq)]
    pub struct Remembered, state {
        thing: ObjectID, state;
        template: ThingTemplateRef, state;
        /// Whose it seemed to be
        owner: u8, state;
        place: Coord3D, state;
        angle: Real, state;
        damageState: BodyDamageType, state;
        /// Of 1
        health: Real, state;
        /// How far it was built
        constructionPercent: Real, state;
        /// How it looked
        condition: ModelConditionFlags, state;
        by: Players, state;
        /// The cells that it touched
        cells: Vec<u32>, state;
    }
}
impl PartitionManager {
    /// What a player has in mind and does not see
    pub fn rememberedBy(&self, player: u8) -> impl Iterator<Item = &Remembered> {
        self.sight.remembered.iter().filter(move |it| it.by.has(player))
    }
    /// In the first frame of a game. The original shows the houses of the map from the start, beneath the fog: so each has them in mind as they stood then, until he comes by.
    pub(crate) fn knowTheMap(&mut self, w: &mut World, fixed: &[Obj]) {
        let all = w.the::<PlayerList>().everybody();
        for it in fixed {
            if self.canBeRemembered(w, *it) && w.ask(|w| isOfTheMap(w, *it)) {
                let cells = self.sight.cellsOfFixed(*it).to_vec();
                self.sight.remembered.push(w.ask(|w| look(w, *it, Object::getPlayerIndex(w, *it).unwrap_or(0), all, &cells)))
            }
        }
    }
    /// Behind `lookAtAll`: whoever has just lost a building from sight keeps it in mind, and whoever sees its place again has it before him, or sees that it is gone.
    pub(crate) fn remember(&mut self, w: &mut World, fixed: &[Obj]) {
        for it in fixed {
            let [now, before] = self.sight.seenBy(*it);
            let lost = Players(before.0 & !now.0);
            if !lost.isEmpty() && self.canBeRemembered(w, *it) {
                let cells = self.sight.cellsOfFixed(*it).to_vec();
                for (owner, by) in w.ask(|w| seemsToBelongTo(w, *it, lost)) {
                    let row = w.ask(|w| look(w, *it, owner, by, &cells));
                    self.sight.remembered.push(row)
                }
            }
        }
        // Late in a match of many there are some ten thousand.
        const PIECE: usize = 128;
        let Sight { clear, remembered, .. } = &mut self.sight;
        let isOver = AtomicBool::new(false);
        w.threads.each(&mut remembered[..], PIECE, |_, some| {
            for it in some {
                let seen = it.cells.iter().fold(Players::NONE, |all, cell| all | clear[*cell as usize]);
                it.by = Players(it.by.0 & !seen.0);
                if it.by.isEmpty() {
                    isOver.store(true, Relaxed)
                }
            }
        });
        if isOver.into_inner() {
            remembered.retain(|it| !it.by.isEmpty())
        }
    }
    /// What has nothing to draw leaves nothing behind, and a mine in the fog is not seen.
    fn canBeRemembered(&self, w: &World, it: Obj) -> bool {
        let template = w.rules::<Rules>().thing(w[it].m_template);
        self.isFixed(it) && !template.m_kindof.test(KindOfType::KINDOF_MINE) && !template.drawsNothing()
    }
}
/// It belongs to nobody who plays.
pub fn isOfTheMap(w: &W, it: Obj) -> bool {
    let list = w.the::<PlayerList>();
    let plays = |player: u8| w[list.getNthPlayer(player)].m_isPlayableSide && !w[list.getNthPlayer(player)].isPlayerObserver();
    let isNeutral =
        |owner| (0..list.getPlayerCount() as u8).filter(|player| plays(*player)).all(|player| list.getRelationship(player, owner) == Relationship::NEUTRAL);
    Object::getPlayerIndex(w, it).is_none_or(isNeutral)
}
/// A house in which only hidden soldiers sit seems to be nobody's to whoever does not know of them: each owner with those who take it for his.
fn seemsToBelongTo(w: &W, it: Obj, players: Players) -> Vec<(u8, Players)> {
    const NOBODY: u8 = 0;
    let owner = Object::getPlayerIndex(w, it).unwrap_or(NOBODY);
    let mut all: Vec<(u8, Players)> = Vec::new();
    for player in (0..w.the::<PlayerList>().getPlayerCount() as u8).filter(|player| players.has(*player)) {
        let owner = w[it].m_contain.and_then(|contain| ContainModuleInterface::getApparentControllingPlayer(w, contain, player)).unwrap_or(owner);
        match all.iter_mut().find(|row| row.0 == owner) {
            Some(row) => row.1.set(player, true),
            None => all.push((owner, Players::of(player))),
        }
    }
    all
}
fn look(w: &W, it: Obj, owner: u8, by: Players, cells: &[u32]) -> Remembered {
    let me = &w[it];
    Remembered {
        thing: w.getID(it),
        template: me.m_template,
        owner,
        place: *me.getPosition(),
        angle: me.getOrientation(),
        damageState: Object::getActiveBody(w, it).map_or(BodyDamageType::BODY_PRISTINE, |body| w[body].m_curDamageState),
        health: Object::getActiveBody(w, it)
            .map(|body| &w[body])
            .filter(|body| body.m_maxHealth > 0.0)
            .map_or(0.0, |body| body.m_currentHealth / body.m_maxHealth),
        constructionPercent: me.m_constructionPercent,
        condition: me.m_modelCondition,
        by,
        cells: cells.to_vec(),
    }
}
