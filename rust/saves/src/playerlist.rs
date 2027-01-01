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

//! Translated to Rust and changed: of PlayerList.cpp, Player.cpp and what belongs to a player their xfer.
//!
//! Who the players are the original takes from the map and from the room, and builds them before it reads the file. Until this engine does that itself it comes in a block of our own, CHUNK_Sides, that src/rust/beside.ts writes.

use crate::*;
use enums::*;
use math::basetype::RTS;
use object::*;
use players::Side;
use std::collections::BTreeMap;
use teams::TeamFactoryMembers;
use text::AsciiString;
use world::{Idx, Now, World};
use xfer::{Error, Saved, Snapshot, Xfer, XferLoad, XferMode, XferSave, counted, countedMap, ofGame, xferVersion};

type Done = xfer::Result<()>;
pub(crate) const PLAYERS: &[u8] = b"CHUNK_Players";
const SIDES: &[u8] = b"CHUNK_Sides";

/// The players as they begin, each with the computer that plays him.
pub(crate) fn loadSides(w: &mut World, rules: &Rules, game: &SavedGame) -> Done {
    let Some(bytes) = game.block(SIDES) else { return Ok(()) };
    let xfer = &mut XferLoad::new(bytes);
    let mut count = 0u32;
    count.xfer(xfer)?;
    let (mut sides, mut computers) = (Vec::new(), Vec::new());
    for _ in 0..count {
        let (mut side, mut template, mut hasAI) = (Side::default(), AsciiString::default(), false);
        side.name.xfer(xfer)?;
        side.displayName.xfer(xfer)?;
        template.xfer(xfer)?;
        side.template = rules.TheNameKeyGenerator.findKey(&template).map_or(PlayerTemplateRef::NONE, |key| rules.ThePlayerTemplateStore.find(key));
        side.playerType.xfer(xfer)?;
        side.isSkirmishAI.xfer(xfer)?;
        hasAI.xfer(xfer)?;
        side.color.xfer(xfer)?;
        side.nightColor.xfer(xfer)?;
        side.mpStartIndex.xfer(xfer)?;
        let mut handicap = Handicap::default();
        handicap.m_handicaps.iter_mut().flatten().try_for_each(|it| it.xfer(xfer))?;
        side.handicap = Some(handicap);
        computers.push((hasAI, side.isSkirmishAI));
        sides.push(side)
    }
    if xfer.position() != bytes.len() {
        return Err(Error("the page writes other players than this engine reads"));
    }
    players::newGame(w, &sides);
    w.now_nobody(|w| {
        for (player, (hasAI, isSkirmish)) in w.the::<PlayerList>().m_players.clone().into_iter().zip(computers) {
            let ai = AIPlayer { m_player: player, m_playerIndex: w[player].m_playerIndex, ..Default::default() };
            w[player].m_ai = match (hasAI, isSkirmish) {
                (false, _) => None,
                (_, false) => Some(w.add_free(ai)),
                _ => Some(w.add_free(AISkirmishPlayer { base: ai, ..Default::default() }).up()),
            }
        }
    });
    Ok(())
}
/// The block of a saved game. The teams have to be there.
pub(crate) fn loadPlayers(w: &mut World, names: &mut Names, game: &SavedGame) -> Done {
    let (Some(_), Some(bytes)) = (game.block(SIDES), game.block(PLAYERS)) else { return Ok(()) };
    let mut xfer = XferLoad::new(bytes);
    w.now_nobody(|w| xferPlayers(w, &mut Linked { xfer: &mut xfer, names }))
        .inspect_err(|_| eprintln!("the block of players, at byte {} of {}", xfer.position(), bytes.len()))?;
    if xfer.position() == bytes.len() { Ok(()) } else { Err(Error("a block of players of which not all was read")) }
}
pub(crate) fn savePlayers(w: &mut World, names: &mut Names) -> xfer::Result<Vec<u8>> {
    let mut xfer = XferSave::default();
    w.now_nobody(|w| xferPlayers(w, &mut Linked { xfer: &mut xfer, names }))?;
    Ok(xfer.data)
}

fn xferPlayers(w: &mut Now, xfer: &mut Linked) -> Done {
    xferVersion(xfer, 1)?;
    let players = w.the::<PlayerList>().m_players.clone();
    // The player count read from the file should match our player count that was setup from the bare bones map load since that data can't change during run time
    let mut playerCount = players.len() as i32;
    playerCount.xfer(xfer)?;
    if playerCount != players.len() as i32 {
        return Err(Error("SC_INVALID_DATA"));
    }
    players.into_iter().try_for_each(|player| xferPlayer(w, player, xfer))
}

/// Everything of these fields, one after the other
macro_rules! all {
    ($xfer:ident $row:expr => $($field:ident)*) => { { let row = $row; $(row.$field.xfer($xfer)?;)* } };
}
fn xferPlayer(w: &mut Now, this: Idx<Player>, xfer: &mut Linked) -> Done {
    let isLoading = xfer.getXferMode() == XferMode::XFER_LOAD;
    if xferVersion(xfer, 8)? < 8 {
        return Err(Error("a saved game of an old version of the original"));
    }
    let player = &mut w[this];
    Snapshot::xfer(&mut player.m_money, xfer)?;
    // The original's list is turned around each time that it is loaded. Nobody asks for its order.
    let mut upgradeCount = player.m_upgradeList.len() as u16;
    upgradeCount.xfer(xfer)?;
    player.m_isPreorder.xfer(xfer)?;
    sciences(&mut player.m_sciencesDisabled, xfer)?;
    sciences(&mut player.m_sciencesHidden, xfer)?;
    player.m_upgradeList.resize(upgradeCount as usize, Upgrade::default());
    for upgrade in &mut player.m_upgradeList {
        upgrade.m_template.xfer(xfer)?;
        xferVersion(xfer, 1)?;
        upgrade.m_status.xfer(xfer)?
    }
    all!(xfer &mut *player => m_radarCount m_isPlayerDead m_disableProofRadarCount m_radarDisabled);
    xfer.xferUpgradeMask(&mut player.m_upgradesInProgress.0)?;
    xfer.xferUpgradeMask(&mut player.m_upgradesCompleted.0)?;

    // Energy: the buildings give theirs anew when they are loaded.
    xferVersion(xfer, ofGame(3, 2))?;
    let mut owningPlayerIndex = player.m_playerIndex as i32;
    owningPlayerIndex.xfer(xfer)?;
    if !RTS::GENERALS() {
        player.m_energy.m_powerSabotagedTillFrame.xfer(xfer)?
    }

    // team prototypes: this is only the fact that they are on this player, not the data itself
    let mut prototypes: Vec<u32> = player.m_playerTeamPrototypes.clone().into_iter().map(|it| w[it].m_id).collect();
    counted::<u16, _>(&mut prototypes, xfer)?;
    if isLoading {
        let found: Option<Vec<_>> = prototypes.into_iter().map(|id| TeamFactory::findTeamPrototypeByID(w, id)).collect();
        w[this].m_playerTeamPrototypes = found.ok_or(Error("SC_INVALID_DATA"))?
    }
    let mut buildListInfoCount = w[this].m_pBuildList.len() as u16;
    buildListInfoCount.xfer(xfer)?;
    if isLoading {
        w[this].m_pBuildList = vec![BuildListInfo::default(); buildListInfoCount as usize]
    }
    w[this].m_pBuildList.iter_mut().try_for_each(|info| Snapshot::xfer(info, xfer))?;

    let ai = w[this].m_ai;
    xferPresent(ai.is_some(), xfer)?;
    if let Some(ai) = ai {
        match w.down::<_, AISkirmishPlayer>(ai) {
            Some(skirmish) => w[skirmish].xfer(xfer)?,
            None => w[ai].xfer(xfer)?,
        }
    }
    let player = &mut w[this];
    // ResourceGatheringManager and TunnelTracker: only the neutral one is without them, whom no map describes. In missions there are others without a side.
    let isDescribed = player.m_playerIndex != 0;
    xferPresent(isDescribed, xfer)?;
    if isDescribed {
        xferVersion(xfer, 1)?;
        all!(xfer &mut *player => m_supplyWarehouses m_supplyCenters)
    }
    xferPresent(isDescribed, xfer)?;
    if isDescribed {
        Snapshot::xfer(&mut player.m_tunnelSystem, xfer)?
    }
    player.m_defaultTeam.xfer(xfer)?;
    sciences(&mut player.m_sciences, xfer)?;
    all!(xfer &mut *player => m_rankLevel m_skillPoints m_sciencePurchasePoints m_levelUp m_levelDown);
    // The original never shows it. It is a text in the language of this player's copy, so it has no place in the state, which is the same for all in a room.
    let mut m_generalName = rules(w).TheGameText.fetch(b"SCIENCE:GeneralName");
    m_generalName.xfer(xfer)?;

    relations(w.the_mut::<PlayerList>(), owningPlayerIndex as u8, xfer)?;
    let player = &mut w[this];
    all!(xfer &mut *player => m_canBuildUnits m_canBuildBase m_observer m_skillPointsModifier m_listInScoreScreen);
    for i in 0..xfer.getPlayerCount() as u8 {
        let mut attacked = player.m_attackedBy.has(i);
        attacked.xfer(xfer)?;
        player.m_attackedBy.set(i, attacked)
    }
    if RTS::GENERALS() {
        player.m_visionSpiedBy.xfer(xfer)?;
        player.m_visionSpiedMask.xfer(xfer)?
    }
    player.m_cashBountyPercent.xfer(xfer)?;
    score(&mut player.m_scoreKeeper, player.m_playerIndex, xfer)?;
    let mut changes = player.m_kindOfPercentProductionChangeList.len() as u16;
    changes.xfer(xfer)?;
    player.m_kindOfPercentProductionChangeList.resize(changes as usize, Default::default());
    for change in &mut player.m_kindOfPercentProductionChangeList {
        all!(xfer &mut *change => m_kindOf m_percent m_ref)
    }
    counted::<u16, _>(&mut player.m_specialPowerReadyTimerList, xfer)?;

    let mut squadCount = NUM_HOTKEY_SQUADS as u16;
    squadCount.xfer(xfer)?;
    if squadCount != NUM_HOTKEY_SQUADS as u16 {
        return Err(Error("SC_INVALID_DATA"));
    }
    player.m_squads.iter_mut().try_for_each(|group| squad(group, xfer))?;
    let mut currentSelectionPresent = true;
    currentSelectionPresent.xfer(xfer)?;
    if currentSelectionPresent {
        squad(&mut player.m_currentSelection, xfer)?
    }
    let mut battlePlanBonus = player.m_battlePlanBonuses.is_some();
    battlePlanBonus.xfer(xfer)?;
    player.m_battlePlanBonuses = battlePlanBonus.then(|| player.m_battlePlanBonuses.take().unwrap_or_default());
    if let Some(bonuses) = &mut player.m_battlePlanBonuses {
        // In another order than BattlePlanUpdate saves them
        all!(xfer bonuses => m_armorScalar m_sightRangeScalar m_bombardment m_holdTheLine m_searchAndDestroy m_validKindOf m_invalidKindOf)
    }
    all!(xfer &mut *player => m_bombardBattlePlans m_holdTheLineBattlePlans m_searchAndDestroyBattlePlans m_unitsShouldHunt);
    Ok(())
}
/// Whether there is one has to agree with what was saved.
fn xferPresent(isThere: bool, xfer: &mut dyn Xfer) -> Done {
    let mut present = isThere;
    present.xfer(xfer)?;
    if present == isThere { Ok(()) } else { Err(Error("SC_INVALID_DATA")) }
}
/// Xfer::xferScienceVec: by their names
fn sciences(all: &mut Vec<ScienceType>, xfer: &mut Linked) -> Done {
    xferVersion(xfer, 1)?;
    let rules = xfer.names.rules.clone();
    let mut names: Vec<AsciiString> = all.iter().map(|it| rules.TheNameKeyGenerator.keyToName(text::NameKeyType(it.0)).clone()).collect();
    counted::<u16, _>(&mut names, xfer)?;
    if xfer.getXferMode() == XferMode::XFER_LOAD {
        let find = |name: &AsciiString| {
            rules.TheNameKeyGenerator.findKey(name).map(|key| ScienceType(key.0)).filter(|it| rules.TheScienceStore.findScienceInfo(*it).is_some())
        };
        *all = names.iter().map(find).collect::<Option<_>>().ok_or(Error("XFER_UNKNOWN_STRING"))?
    }
    Ok(())
}
/// PlayerRelationMap and TeamRelationMap
fn relations(list: &mut PlayerList, this: u8, xfer: &mut dyn Xfer) -> Done {
    let i = this as usize;
    let mut players = BTreeMap::new();
    for (r, all) in [(Relationship::ALLIES, &list.m_allies), (Relationship::ENEMIES, &list.m_enemies), (Relationship::NEUTRAL, &list.m_neutrals)] {
        players.extend(all[i].iter().map(|that| (that as i32, r)))
    }
    xferVersion(xfer, 1)?;
    countedMap::<u16, i32, Relationship>(&mut players, xfer)?;
    if xfer.getXferMode() == XferMode::XFER_LOAD {
        (list.m_allies[i], list.m_enemies[i], list.m_neutrals[i]) = Default::default();
        players.into_iter().for_each(|(that, r)| list.setPlayerRelationship(this, that as u8, r))
    }
    xferVersion(xfer, 1)?;
    countedMap::<u16, _, _>(&mut list.m_teamRelations[i], xfer)?;
    list.m_hasTeamRelations |= !list.m_teamRelations[i].is_empty();
    Ok(())
}
fn squad(squad: &mut Squad, xfer: &mut dyn Xfer) -> Done {
    xferVersion(xfer, 1)?;
    counted::<u16, _>(squad, xfer)
}

/// ScoreKeeper
fn score(this: &mut ScoreKeeper, playerIndex: u8, xfer: &mut Linked) -> Done {
    fn byPlayer(all: &mut BTreeMap<u8, i32>, xfer: &mut dyn Xfer) -> Done {
        for player in 0..xfer.getPlayerCount() as u8 {
            let mut count = all.get(&player).copied().unwrap_or(0);
            count.xfer(xfer)?;
            if count != 0 {
                all.insert(player, count);
            }
        }
        Ok(())
    }
    xferVersion(xfer, 1)?;
    all!(xfer &mut *this => m_totalMoneyEarned m_totalMoneySpent);
    byPlayer(&mut this.m_totalUnitsDestroyed, xfer)?;
    all!(xfer &mut *this => m_totalUnitsBuilt m_totalUnitsLost);
    byPlayer(&mut this.m_totalBuildingsDestroyed, xfer)?;
    all!(xfer &mut *this => m_totalBuildingsBuilt m_totalBuildingsLost m_totalTechBuildingsCaptured m_totalFactionBuildingsCaptured m_currentScore);
    let mut myPlayerIdx = playerIndex as i32;
    myPlayerIdx.xfer(xfer)?;
    objectCountMap(&mut this.m_objectsBuilt, xfer)?;
    let most = xfer.getPlayerCount() as u8;
    let mut destroyed: Vec<ObjectCountMap> = (0..most).map(|player| this.m_objectsDestroyed.remove(&player).unwrap_or_default()).collect();
    let mut size = most as u16;
    size.xfer(xfer)?;
    if size != most as u16 {
        return Err(Error("SC_INVALID_DATA"));
    }
    destroyed.iter_mut().try_for_each(|map| objectCountMap(map, xfer))?;
    this.m_objectsDestroyed = (0..).zip(destroyed).filter(|(_, map)| !map.is_empty()).collect();
    objectCountMap(&mut this.m_objectsLost, xfer)?;
    objectCountMap(&mut this.m_objectsCaptured, xfer)
}
/// By the names of the templates. Where a map has changed one both of its forms are in the list.
fn objectCountMap(map: &mut ObjectCountMap, xfer: &mut Linked) -> Done {
    xferVersion(xfer, 1)?;
    let rules = xfer.names.rules.clone();
    let mut byName: Vec<(AsciiString, i32)> =
        map.iter().map(|(at, count)| (rules.TheThingFactory[ThingTemplateRef::new(*at as usize)].m_nameString.clone(), *count)).collect();
    byName.sort();
    let mut mapSize = byName.len() as u16;
    mapSize.xfer(xfer)?;
    byName.resize(mapSize as usize, Default::default());
    for (name, count) in &mut byName {
        name.xfer(xfer)?;
        count.xfer(xfer)?
    }
    if xfer.getXferMode() == XferMode::XFER_LOAD {
        let find = |(name, count): (AsciiString, i32)| {
            let key = rules.TheNameKeyGenerator.findKey(&name)?;
            Some(rules.TheThingFactory.find(key)).filter(|it| it.is_some()).map(|it| (it.index() as u32, count))
        };
        *map = byName.into_iter().map(find).collect::<Option<_>>().ok_or(Error("SC_INVALID_DATA"))?
    }
    Ok(())
}
