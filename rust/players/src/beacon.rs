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

//! Translated to Rust and changed: of Player.cpp what one player leaves to another, and of GameLogicDispatch.cpp beacons and giving up.

use crate::*;
use enums::*;
use math::basetype::Coord3D;
use object::*;
use world::{Idx, Now, W};

/// What his side has for a beacon
fn getBeaconTemplate(w: &W, player: Idx<Player>) -> Option<ThingTemplateRef> {
    let side = Some(w[player].m_playerTemplate).filter(|side| side.is_some())?;
    let rules = rules(w);
    let beacon = rules.TheThingFactory.find(rules.TheNameKeyGenerator.findKey(&rules.ThePlayerTemplateStore[side].m_beaconTemplate)?);
    beacon.is_some().then_some(beacon)
}
pub(crate) fn isBeaconOf(w: &W, player: Idx<Player>, it: Obj) -> bool {
    getBeaconTemplate(w, player).is_some_and(|beacon| rules(w).isEquivalentTo(beacon, w[it].m_template))
}

#[members::members(PlayerAssets)]
impl Player {
    /// All his units and his money, but let's not transfer beacons
    pub fn transferAssetsFromThat(w: &mut Now, this: Idx<Player>, that: Idx<Player>) {
        let Some(defaultTeam) = w[this].m_defaultTeam else { return };
        let all: Vec<Obj> = Player::objects(w, that).filter(|it| !isBeaconOf(w, that, *it)).collect();
        for it in all {
            Object::setTeam(w, it, Some(defaultTeam))
        }
        let allMoney = w[that].m_money.countMoney();
        Money::withdraw(w, that, allMoney);
        Money::deposit(w, this, allMoney)
    }
}

/// transfer control to any living ally
pub fn selfDestruct(w: &mut Now, player: u8, transfersToAlly: bool) {
    let list = w.the::<PlayerList>();
    let isLivingAlly = |that: &u8| {
        let areAllies = list.getRelationship(player, *that) == Relationship::ALLIES && list.getRelationship(*that, player) == Relationship::ALLIES;
        *that != player && areAllies && !VictoryConditions::hasSinglePlayerBeenDefeated(w, *that)
    };
    let ally = (0..list.getPlayerCount() as u8).filter(|_| transfersToAlly).find(isLivingAlly);
    let (this, ally) = (getNthPlayer(w, player), ally.map(|ally| getNthPlayer(w, ally)));
    if let Some(ally) = ally {
        Player::transferAssetsFromThat(w, ally, this)
    }
    // just to be safe (and to kill beacons etc that don't transfer)
    Player::killPlayer(w, this)
}

/// What is heard and said of it is the page's.
pub fn placeBeacon(w: &mut Now, player: u8, pos: &Coord3D) {
    let this = getNthPlayer(w, player);
    let extent = TerrainLogic_getExtent(w);
    let edge = |x: Real, lo: Real, hi: Real| {
        if x < lo {
            lo
        } else if x > hi {
            hi
        } else {
            x
        }
    };
    let pos =
        if extent.isInRegionNoZ(pos) { *pos } else { Coord3D { x: edge(pos.x, extent.lo.x, extent.hi.x), y: edge(pos.y, extent.lo.y, extent.hi.y), ..*pos } };
    let fails = |w: &mut Now, what: Done| {
        show(w, Audience::Player(player), Seen::Done { what, who: ObjectID::INVALID_ID, by: ObjectID::INVALID_ID, number: player as i32 })
    };
    let Some(beacon) = getBeaconTemplate(w, this).filter(|_| !VictoryConditions::hasSinglePlayerBeenDefeated(w, player)) else {
        return fails(w, Done::BeaconFailed);
    };
    // how many does this player have active?
    if Player::countObjectsByThingTemplate(w, this, &[beacon], false, false)[0] >= rules(w).TheMultiplayerSettings.m_maxBeaconsPerPlayer {
        return fails(w, Done::TooManyBeacons);
    }
    let team = w[this].m_defaultTeam;
    let object = TheThingFactory_newObject(w, beacon, team);
    setPosition(&mut w.be(object), &pos);
    showDone(w, Done::BeaconPlaced, object, None, player as i32)
}
/// the owner is telling it to go away.  such is life.
pub fn removeBeacons(w: &mut Now, player: u8, selected: &[Obj]) {
    let this = getNthPlayer(w, player);
    for it in selected {
        if Object::getControllingPlayer(w, *it) == Some(this) && isBeaconOf(w, this, *it) {
            TheGameLogic_destroyObject(w, *it)
        }
    }
}
