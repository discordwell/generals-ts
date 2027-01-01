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

//! Translated to Rust and changed: of Team.cpp what a saved game has of teams, the block CHUNK_TeamFactory.
//!
//! It only has what a game has changed. The kinds of teams themselves the original takes from the map, which it loads before it reads the file. Until this engine does that itself they come in a block of our own, CHUNK_Teams, that
//! src/rust/beside.ts writes. Without it all teams stay what the objects say: a number.

use crate::*;
use enums::*;
use object::*;
use std::collections::BTreeMap;
use teams::{TeamFactoryMembers, TeamPrototypeMembers};
use world::{Idx, Now, World};
use xfer::{Error, Saved, Xfer, XferLoad, XferMode, XferSave, xferVersion};

type Done = xfer::Result<()>;

/// Everything of these fields, one after the other
macro_rules! all {
    ($xfer:ident $row:expr => $($field:ident)*) => { { let row = $row; $(row.$field.xfer($xfer)?;)* } };
}

/// The block that src/rust/beside.ts writes: the kinds of teams in the order of the original's map. Gives the number of each player's default team.
fn loadKinds(w: &mut Now, bytes: &[u8]) -> xfer::Result<Vec<u32>> {
    TeamFactory::clear(w);
    let xfer = &mut XferLoad::new(bytes);
    let mut count = 0u32;
    count.xfer(xfer)?;
    for _ in 0..count {
        let (mut kind, mut player) = (TeamPrototype::default(), 0i32);
        all!(xfer &mut kind => m_id m_name m_isSingleton);
        player.xfer(xfer)?;
        kind.m_owningPlayer = player as u8;
        let info = &mut kind.m_teamTemplate;
        info.m_productionPriority.xfer(xfer)?;
        let mut units = 0i32;
        units.xfer(xfer)?;
        for _ in 0..units {
            let mut unit = TCreateUnitsInfo::default();
            all!(xfer &mut unit => minUnits maxUnits unitThingName);
            info.m_unitsInfo.push(unit)
        }
        all!(xfer &mut *info => m_homeLocation m_hasHomeLocation m_scriptOnCreate m_scriptOnIdle m_initialIdleFrames m_scriptOnEnemySighted m_scriptOnAllClear m_scriptOnUnitDestroyed
            m_scriptOnDestroyed m_destroyedThreshold m_isAIRecruitable m_isBaseDefense m_isPerimeterDefense m_automaticallyReinforce m_transportsReturn m_avoidThreats m_attackCommonTarget m_maxInstances
            m_productionPrioritySuccessIncrease m_productionPriorityFailureDecrease m_initialTeamAttitude m_transportUnitType m_startReinforceWaypoint m_teamStartsFull m_transportsExit m_veterancy
            m_productionCondition m_executeActions);
        info.m_teamGenericScripts.iter_mut().try_for_each(|script| script.xfer(xfer))?;
        TeamFactory::addPrototype(w, kind);
    }
    // To each player they came in the order of the map.
    for player in w.the::<PlayerList>().m_players.clone() {
        let mut kinds = std::mem::take(&mut w[player].m_playerTeamPrototypes);
        kinds.sort_by_key(|kind| w[*kind].m_id);
        w[player].m_playerTeamPrototypes = kinds
    }
    let mut defaults = Vec::new();
    xfer::counted::<u32, _>(&mut defaults, xfer)?;
    if xfer.position() == bytes.len() { Ok(defaults) } else { Err(Error("the page writes other teams than this engine reads")) }
}

/// The kinds of teams and, out of the saved game, the teams that there are. From here on a pointer to a team finds it.
pub(crate) fn loadTeams(w: &mut World, names: &mut Names, game: &SavedGame) -> Done {
    let (Some(kinds), Some(teams)) = (game.block(b"CHUNK_Teams"), game.block(TEAM_FACTORY)) else { return Ok(()) };
    w.now_nobody(|w| {
        let defaults = loadKinds(w, kinds)?;
        let mut xfer = XferLoad::new(teams);
        xferTeamFactory(w, &mut Linked { xfer: &mut xfer, names })?;
        if xfer.position() != teams.len() {
            return Err(Error("a block of teams of which not all was read"));
        }
        for (player, team) in w.the::<PlayerList>().m_players.clone().into_iter().zip(defaults) {
            w[player].m_defaultTeam = TeamFactory::findTeamByID(w, team)
        }
        // TeamFactory::loadPostProcess: set the next unique team and prototype ID to just over the highest one in use
        let after = |all: &mut dyn Iterator<Item = u32>| all.max().map_or(0, |most| most + 1);
        let prototypes = w.the::<TeamFactory>().m_prototypes.clone();
        let team = after(&mut prototypes.iter().flat_map(|it| w[*it].m_teamInstances.iter()).map(|team| w[*team].m_id));
        let prototype = after(&mut prototypes.iter().map(|it| w[*it].m_id));
        let factory = w.the_mut::<TeamFactory>();
        (factory.m_uniqueTeamID, factory.m_uniqueTeamPrototypeID) = (team, prototype);
        Ok(())
    })
}
/// The block anew
pub(crate) fn saveTeams(w: &mut World, names: &mut Names) -> xfer::Result<Vec<u8>> {
    let mut xfer = XferSave::default();
    w.now_nobody(|w| xferTeamFactory(w, &mut Linked { xfer: &mut xfer, names }))?;
    Ok(xfer.data)
}
pub(crate) const TEAM_FACTORY: &[u8] = b"CHUNK_TeamFactory";

pub(crate) fn xferTeamFactory(w: &mut Now, xfer: &mut Linked) -> Done {
    xferVersion(xfer, 1)?;
    w.the_mut::<TeamFactory>().m_uniqueTeamID.xfer(xfer)?;
    let prototypes = w.the::<TeamFactory>().m_prototypes.clone();
    // prototypes cannot change in number during run time so the count should be the same as that already loaded into us from a map load
    let mut prototypeCount = prototypes.len() as u16;
    prototypeCount.xfer(xfer)?;
    if prototypeCount != prototypes.len() as u16 {
        return Err(Error("SC_INVALID_DATA"));
    }
    for prototype in prototypes {
        let mut id = w[prototype].m_id;
        id.xfer(xfer)?;
        // They stand in the order of their names' numbers, and another evening gives names other numbers.
        let prototype = TeamFactory::findTeamPrototypeByID(w, id).ok_or(Error("SC_INVALID_DATA"))?;
        xferPrototype(w, prototype, xfer)?
    }
    Ok(())
}
fn xferPrototype(w: &mut Now, this: Idx<TeamPrototype>, xfer: &mut Linked) -> Done {
    let isLoading = xfer.getXferMode() == XferMode::XFER_LOAD;
    let version = xferVersion(xfer, 2)?;
    let mut owningPlayerIndex = w[this].m_owningPlayer as i32;
    owningPlayerIndex.xfer(xfer)?;
    if isLoading && owningPlayerIndex != w[this].m_owningPlayer as i32 {
        let player = *w.the::<PlayerList>().m_players.get(owningPlayerIndex as usize).ok_or(Error("SC_INVALID_DATA"))?;
        TeamPrototype::setControllingPlayer(w, this, player)
    }
    if version >= 2 {
        w[this].m_attackPriorityName.xfer(xfer)?
    }
    w[this].m_productionConditionAlwaysFalse.xfer(xfer)?;
    xferVersion(xfer, 1)?;
    w[this].m_teamTemplate.m_productionPriority.xfer(xfer)?;
    let instances = w[this].m_teamInstances.clone();
    let mut teamInstanceCount = instances.len() as u16;
    teamInstanceCount.xfer(xfer)?;
    for i in 0..teamInstanceCount as usize {
        let mut teamID = if isLoading { 0 } else { w[instances[i]].m_id };
        teamID.xfer(xfer)?;
        let team = if isLoading { TeamFactory::addTeam(w, this, Some(teamID)) } else { instances[i] };
        if isLoading {
            xfer.names.addTeam(team, teamID)
        }
        xferTeam(w, team, xfer)?
    }
    Ok(())
}
fn xferTeam(w: &mut Now, this: Idx<Team>, xfer: &mut Linked) -> Done {
    xferVersion(xfer, 1)?;
    let mut teamID = w[this].m_id;
    teamID.xfer(xfer)?;
    if teamID != w[this].m_id {
        return Err(Error("SC_INVALID_DATA"));
    }
    // Who is in it. When they are read each of them says it himself: he goes in when his own block is read.
    let mut members: Vec<ObjectID> = Team::members(w, this).map(|it| w.getID(it)).collect();
    xfer::counted::<u16, _>(&mut members, xfer)?;
    all!(xfer &mut w[this] => m_state m_enteredOrExited m_active m_created m_checkEnemySighted m_seeEnemy m_prevSeeEnemy m_wasIdle m_destroyThreshold m_curUnits m_currentWaypoint);
    let mut scripts = GENERIC_SCRIPTS as u16;
    scripts.xfer(xfer)?;
    if scripts != GENERIC_SCRIPTS as u16 {
        return Err(Error("SC_INVALID_DATA"));
    }
    w[this].m_shouldAttemptGenericScript.iter_mut().try_for_each(|it| it.xfer(xfer))?;
    all!(xfer &mut w[this] => m_isRecruitablitySet m_isRecruitable m_commonAttackTarget);
    // TeamRelationMap and PlayerRelationMap
    xferVersion(xfer, 1)?;
    xfer::countedMap::<u16, _, _>(&mut w[this].m_teamRelations, xfer)?;
    xferVersion(xfer, 1)?;
    let mut players: BTreeMap<i32, Relationship> = w[this].m_playerRelations.iter().map(|(player, r)| (*player as i32, *r)).collect();
    xfer::countedMap::<u16, _, _>(&mut players, xfer)?;
    w[this].m_playerRelations = players.into_iter().map(|(player, r)| (player as u8, r)).collect();
    if !w[this].m_teamRelations.is_empty() || !w[this].m_playerRelations.is_empty() {
        w.the_mut::<PlayerList>().m_hasTeamRelations = true
    }
    Ok(())
}
