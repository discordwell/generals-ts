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

//! Computer players: AIPlayer.cpp and AISkirmishPlayer.cpp. What they remember stands in object/src/aiplayer.rs.
//!
//! A computer player gives the same orders as a player and uses the same functions: it builds with its dozers, pays, and trains in its buildings. It has its turn in PLAYERS, behind the turns of all things, one player after
//! the other, so everything here has the whole world (`w: &mut Now`). What it wants to build stands in `Player::m_pBuildList`, which teams it can make in `Player::m_playerTeamPrototypes`, and the scripts of its side say when.

mod aiming;
mod aiplayer;
mod aiskirmishplayer;
mod base;
mod brutal;
mod crews;
mod finders;
mod growth;
mod idle;
mod income;
mod known;
mod many;
mod playerai;
mod quiet;
mod raids;
mod rides;
mod search;
mod sites;
mod standin;
mod strikes;
mod superweapon;
mod supplies;
mod troops;
mod unseen;
mod war;
mod ways;
mod wealth;
mod worth;
pub use aiming::*;
pub use aiplayer::*;
pub use aiskirmishplayer::*;
pub use base::*;
pub use brutal::*;
pub use crews::*;
pub use finders::*;
pub use growth::*;
pub use idle::*;
pub use income::*;
pub use known::*;
pub use many::*;
pub use playerai::*;
pub use quiet::*;
pub use raids::*;
pub use rides::*;
pub use search::*;
pub use sites::*;
pub use standin::*;
pub use strikes::*;
pub use superweapon::*;
pub use supplies::*;
pub use troops::*;
pub use unseen::*;
pub use war::*;
use ways::askEach;
pub use ways::{Manner, tryWays, tryWaysOf};
pub use wealth::*;
pub use worth::exchangeOf;
use worth::*;

use ai::AIUpdateInterfaceMembers as _;
use enums::*;
use math::basetype::{Coord3D, Region2D};
use object::*;
use players::*;
use teams::*;
use world::{Idx, Now, W};

/// Puts the functions of this crate into the slots of those who lie below it.
pub fn fill() {
    slots::Player_update.fill(|w, player| {
        with(w, player, AIPlayer::update);
        let holds = StandInPlayer::of(w, player).is_some_and(|it| w[it].onlyHolds());
        if let Some(ai) = w[player].m_ai.and_then(|ai| w.down::<AIPlayer, AISkirmishPlayer>(ai)).filter(|_| !holds && isManyPlayers(w)) {
            with(w, player, |w, _| w.timed("wageWar", |w| AISkirmishPlayer::wageWar(w, ai)))
        }
        w.timed("updateGenericScripts", |w| Player::updateGenericScripts(w, player))
    });
    slots::Player_isQuiet.fill(isQuiet);
    slots::Player_letTimePass.fill(letTimePass);
    slots::AIPlayer_trainOn.fill(|w, player| {
        if StandInPlayer::of(w, player).is_none() {
            with(w, player, |w, this| {
                AIPlayer::queueUnits(w, this);
                w[this].m_teamDelay = 1
            })
        }
    });
    slots::Player_getPlayerDifficulty.fill(Player::getPlayerDifficulty);
    slots::Player_getAiBaseCenter.fill(|w, whose| Player::getAiBaseCenter(w, Object::getControllingPlayer(w, whose)?));
    slots::AIPlayer_onUnitProduced.fill(|w, player, factory, unit| with(w, player, |w, this| AIPlayer::onUnitProduced(w, this, factory, unit)));
    slots::AIPlayer_onStructureProduced.fill(|w, player, building| with(w, player, |w, this| AIPlayer::onStructureProduced(w, this, building)));
    slots::AIPlayer_aiPreTeamDestroy.fill(|w, player, team| with(w, player, |w, this| AIPlayer::aiPreTeamDestroy(w, this, team)));
}
/// Whoever is no computer player leaves it.
fn with(w: &mut Now, player: Idx<Player>, does: impl FnOnce(&mut Now, Idx<AIPlayer>)) {
    if let Some(this) = w[player].m_ai {
        let brutal = w.down::<AIPlayer, AISkirmishPlayer>(this);
        let manner = brutal.map_or(Manner::Brutal, |brutal| Manner::ALL[w[brutal].m_brutal.m_manner as usize]);
        let nation = ways::Nation::of(&w[player].m_baseSide);
        ways::inTurnOf((manner, nation, isManyPlayers(w)), || does(w, this))
    }
}

/// So many seconds, in steps of this game
fn seconds(w: &W, seconds: i32) -> i32 {
    seconds * stepsPerSecond(w) as i32
}
/// ThingFactory::findTemplate
fn findTemplate(w: &W, name: &[u8]) -> Option<ThingTemplateRef> {
    let key = rules(w).TheNameKeyGenerator.findKey(name)?;
    Some(rules(w).TheThingFactory.find(key)).filter(|it| it.is_some())
}
fn hasStatus(w: &W, obj: Obj, status: ObjectStatusTypes) -> bool {
    w[obj].testStatus(status)
}
/// An order to a unit, if it has an AI
fn order(w: &mut Now, unit: Obj, parms: AICommandParms) {
    if let Some(ai) = w[unit].m_ai {
        let mut w = w.be(unit);
        let ai = w.mine(ai);
        AIInterface::aiDoCommand(&mut w, ai, &parms)
    }
}
fn orderTo(w: &mut Now, unit: Obj, cmd: AICommandType, it: Obj, source: CommandSourceType) {
    order(w, unit, AICommandParms { m_obj: Some(it), ..AICommandParms::new(cmd, source) })
}
fn moveTo(w: &mut Now, unit: Obj, pos: &Coord3D) {
    order(w, unit, AICommandParms { m_pos: *pos, ..AICommandParms::new(AICommandType::AICMD_MOVE_TO_POSITION, CommandSourceType::CMD_FROM_AI) })
}
fn isIdle(w: &W, unit: Obj) -> bool {
    w[unit].m_ai.is_some_and(|ai| AIInterface::isIdle(w, ai))
}
fn distSqr(a: &Coord3D, b: &Coord3D) -> Real {
    let (dx, dy) = (a.x - b.x, a.y - b.y);
    dx * dx + dy * dy
}

/// What a player thinks of the team of this thing
fn getRelationship(w: &W, player: Idx<Player>, that: Obj) -> Relationship {
    Player::getRelationship(w, player, w[that].m_team)
}
fn isOffMap(w: &W, obj: Obj) -> bool {
    w[obj].m_privateStatus as i32 & Object_ObjectPrivateStatusBits::OFF_MAP.0 != 0
}

/// Get the bounds for a player's structure. Without buildings they are all 0: the C++ means to take those of his units then, and never has them.
pub fn getPlayerStructureBounds(w: &W, player: Idx<Player>) -> Region2D {
    let mut all = Player::structures(w, player).map(|obj| w[obj].getPosition().asCoord2D());
    let Some(first) = all.next() else { return Region2D::default() };
    all.fold(Region2D::new(first, first), |mut bounds, pos| {
        bounds.lo.x = if bounds.lo.x > pos.x { pos.x } else { bounds.lo.x };
        bounds.lo.y = if bounds.lo.y > pos.y { pos.y } else { bounds.lo.y };
        bounds.hi.x = if bounds.hi.x < pos.x { pos.x } else { bounds.hi.x };
        bounds.hi.y = if bounds.hi.y < pos.y { pos.y } else { bounds.hi.y };
        bounds
    })
}
fn middle(bounds: &Region2D) -> Coord3D {
    Coord3D { x: (bounds.lo.x + bounds.hi.x) * 0.5, y: (bounds.lo.y + bounds.hi.y) * 0.5, z: 0.0 }
}
