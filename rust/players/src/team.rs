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

//! Translated to Rust and changed: of Team.cpp who is in a team, what of it is left, and how it ends.
//!
//! The original asks each team of a player for each question. Here the player has a list of his teams, and `Player::objects` goes over all that is his in the original's order.

use bitflags::KindOfMaskType;
use enums::KindOfType;
use object::*;
use world::{Idx, Now, W};

/// Alive, and not about to go
pub fn isStanding(w: &W, obj: Obj) -> bool {
    !w[obj].isEffectivelyDead() && !w[obj].isDestroyed()
}

#[members::members]
impl Team {
    /// Dead things have been a unit, and shots and mines are none.
    pub fn isUnit(w: &W, obj: Obj) -> bool {
        let none = [KindOfType::KINDOF_STRUCTURE, KindOfType::KINDOF_PROJECTILE, KindOfType::KINDOF_MINE];
        isStanding(w, obj) && !Object::isAnyKindOf(w, obj, KindOfMaskType::of(none))
    }
    /// Shells and missiles don't count, mines don't, and inert stuff doesn't: this is for radiation fields, which are living so they can be attacked by ambulances.
    pub fn countsAsObject(w: &W, obj: Obj) -> bool {
        let none = [KindOfType::KINDOF_PROJECTILE, KindOfType::KINDOF_INERT, KindOfType::KINDOF_MINE];
        isStanding(w, obj) && !Object::isAnyKindOf(w, obj, KindOfMaskType::of(none))
    }

    /// Whoever is inside of something that is in the team gets out.
    pub fn evacuateTeam(w: &mut Now, this: Idx<Team>) {
        let full: Vec<Obj> = w[this].m_members.iter().rev().copied().filter(|obj| isStanding(w, *obj)).collect();
        for obj in full {
            if let Some(contain) = w[obj].m_contain
                && ContainModuleInterface::getContainCount(w, contain) > 0
            {
                ContainModuleInterface::removeAllContained(w, contain, false)
            }
        }
    }
    pub fn killTeam(w: &mut Now, this: Idx<Team>) {
        Self::evacuateTeam(w, this);
        let player = Team::getControllingPlayer(w, this);
        // beacons are effectively dead from the start
        let isOne = |obj: &Obj| isStanding(w, *obj) || !w[*obj].isDestroyed() && crate::isBeaconOf(w, player, *obj);
        let all: Vec<Obj> = w[this].m_members.iter().rev().copied().filter(isOne).collect();
        let nobodys = w[w.the::<PlayerList>().getNthPlayer(0)].m_defaultTeam;
        for obj in all {
            if Object::isKindOf(w, obj, KindOfType::KINDOF_TECH_BUILDING) { Object_setTeam(w, obj, nobodys) } else { Object_kill(w, obj) }
        }
    }
}
