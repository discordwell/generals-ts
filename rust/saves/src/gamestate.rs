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

//! Translated to Rust and changed: GameState.cpp: the blocks of a saved game.

use crate::gamelogic::*;
use crate::playerlist::{PLAYERS, loadPlayers, loadSides, savePlayers};
use crate::scriptengine::{findNamedObjects, loadScripts, saveScripts};
use crate::teamfactory::{TEAM_FACTORY, loadTeams, saveTeams};
use crate::*;
use enums::ObjectID;
use ground::TerrainLogic;
use object::{ProRules, Stories, enforceProRules, ones};
use rules::Rules;
use std::sync::Arc;
use text::{AsciiString, equalNoCase};
use threads::Threads;
use world::{One, Order, World};
use xfer::{Error, Result, Saved, State, Xfer, XferLoad, XferSave, xferVersion};

const SAVE_FILE_EOF: &[u8] = b"SG_EOF";

/// A saved game, block by block
#[derive(Clone, Default)]
pub struct SavedGame {
    pub blocks: Vec<(AsciiString, Vec<u8>)>,
}
impl SavedGame {
    pub fn read(bytes: &[u8]) -> Result<SavedGame> {
        let mut xfer = XferLoad::new(bytes);
        let mut blocks = Vec::new();
        loop {
            let mut token = AsciiString::default();
            xfer.xferAsciiString(&mut token)?;
            if equalNoCase(&token, SAVE_FILE_EOF) {
                return Ok(SavedGame { blocks });
            }
            let size = xfer.beginBlock()?;
            let start = xfer.position();
            let data = usize::try_from(size).ok().and_then(|size| bytes.get(start..start + size)).ok_or(Error("XFER_READ_ERROR"))?;
            blocks.push((token, data.to_vec()));
            xfer.skip(size)?;
            xfer.endBlock()?
        }
    }
    /// How many of the repairs it began with: for `Rules::repairFiles`, before it is loaded
    pub fn repairs(&self) -> Result<i32> {
        self.block(PRO_RULES).map_or(Ok(0), |block| Ok(readProRules(block)?.1))
    }
    pub fn write(&self) -> Result<Vec<u8>> {
        let mut xfer = XferSave::default();
        for (name, data) in &self.blocks {
            xfer.xferAsciiString(&mut name.clone())?;
            xfer.beginBlock()?;
            if !data.is_empty() {
                xfer.xferImplementation(&mut data.clone())?
            }
            xfer.endBlock()?
        }
        xfer.xferAsciiString(&mut SAVE_FILE_EOF.into())?;
        Ok(xfer.data)
    }
    /// By the block that only a game with such rules has: its version, and the number of the rules. 1 are those for large battles.
    pub fn isLargeBattle(&self) -> bool {
        self.block(b"CHUNK_Rules").is_some_and(|data| data.get(1) == Some(&1))
    }
    /// The map as the game found it: its path among the game's files
    pub fn mapName(&self) -> Result<Option<AsciiString>> {
        let Some(block) = self.block(b"CHUNK_GameStateMap") else { return Ok(None) };
        let mut xfer = XferLoad::new(block);
        xferVersion(&mut xfer, 2)?;
        let mut name = AsciiString::default();
        xfer.xferAsciiString(&mut name)?;
        xfer.xferAsciiString(&mut name)?;
        Ok(Some(name))
    }
    /// For how many players its blocks have room
    pub fn players(&self) -> usize {
        let count = self.block(MANY_PLAYERS).and_then(|data| data.get(1..5)?.try_into().ok()).map_or(0, u32::from_le_bytes);
        (count as usize).clamp(xfer::ORIGINAL_PLAYERS, object::MOST_PLAYERS)
    }
    /// It says so itself, where that is more than the original's have.
    fn setPlayers(&mut self, players: usize) {
        self.blocks.retain(|(name, _)| !equalNoCase(name, MANY_PLAYERS));
        if players > xfer::ORIGINAL_PLAYERS {
            let data = [&[1][..], &(players as u32).to_le_bytes()].concat();
            self.blocks.insert(0, (MANY_PLAYERS.into(), data))
        }
    }
    /// The ground of the game: the map's file lies in the block of GameStateMap. What the game has dug lies with the picture of the terrain, which a game without one does not save.
    pub fn ground(&self, rules: &Rules, isExact: bool) -> Result<Option<TerrainLogic>> {
        let Some(block) = self.block(b"CHUNK_GameStateMap") else { return Ok(None) };
        let mut xfer = XferLoad::new(block);
        xferVersion(&mut xfer, 2)?;
        let mut name = AsciiString::default();
        xfer.xferAsciiString(&mut name)?;
        xfer.xferAsciiString(&mut name)?;
        let mut mode = 0i32;
        mode.xfer(&mut xfer)?;
        let size = xfer.beginBlock()?;
        let map = usize::try_from(size).ok().and_then(|size| block.get(xfer.position()..xfer.position() + size)).ok_or(Error("XFER_READ_ERROR"))?;
        let bytes = files::decompressData(map.to_vec()).ok_or(Error("the map is broken"))?;
        let extent = (rules.TheGlobalData.m_waterExtentX, rules.TheGlobalData.m_waterExtentY);
        let mut ground = TerrainLogic::loadMap(&bytes, rules.TheNameKeyGenerator.clone(), extent, !isExact).map_err(|_| Error("the map is broken"))?;
        ground.addEventPlaces(&rules.TheEvents, !isExact);
        if let Some(block) = self.block(b"CHUNK_TerrainLogic") {
            // W3DTerrainLogic, TerrainLogic
            let mut xfer = XferLoad::new(block);
            xferVersion(&mut xfer, 1)?;
            xferVersion(&mut xfer, 2)?;
            let mut boundary = 0i32;
            boundary.xfer(&mut xfer)?;
            ground.m_activeBoundary = boundary as usize
        }
        Ok(Some(ground))
    }
    /// With the blocks of another file before its own: what src/rust/beside.ts has written of the same game.
    pub fn beside(mut self, other: SavedGame) -> SavedGame {
        self.blocks.splice(0..0, other.blocks);
        self
    }
    /// What the players of this game have changed in its numbers, as its settings say it: `rules::Changes`. None where nothing is.
    pub fn balance(&self) -> Result<Option<AsciiString>> {
        let Some(block) = self.block(BALANCE) else { return Ok(None) };
        let xfer = &mut XferLoad::new(block);
        xferVersion(xfer, 1)?;
        let mut size = 0i32;
        size.xfer(xfer)?;
        let list = block.get(xfer.position()..).filter(|list| list.len() == size as usize).ok_or(Error("SC_INVALID_DATA"))?;
        Ok((size != 0).then(|| list.into()))
    }
    pub fn block(&self, name: &[u8]) -> Option<&[u8]> {
        self.blocks.iter().find(|(it, _)| equalNoCase(it, name)).map(|(_, data)| &data[..])
    }
}

/// What a loaded game has that no crate knows yet. The next saved one has it again as it was.
#[derive(Clone, Default)]
pub struct Kept {
    pub game: SavedGame,
    /// Of the block of GameLogic the areas of the map. In a game only the height of water changes.
    pub areas: Vec<u8>,
    pub unknown: Unknown,
    /// The frame in which the game was loaded: as long as it is that one, what it sees stands in the file as it was.
    pub frame: u32,
}
impl Kept {
    /// Of a game that has begun in this engine: nothing, but the blocks that it writes itself.
    pub fn ofNewGame(w: &World) -> Kept {
        let own = [
            &b"CHUNK_Sides"[..],
            b"CHUNK_Teams",
            b"CHUNK_Scripts",
            crate::scriptengine::SCRIPT_ENGINE,
            crate::scriptengine::SIDES_LIST,
            PLAYERS,
            TEAM_FACTORY,
            GAME_LOGIC,
            PARTITION,
        ];
        Kept {
            game: SavedGame { blocks: own.iter().map(|name| (AsciiString::from(*name), vec![0])).collect() },
            areas: crate::gamelogic::areasOfMap(w),
            ..Default::default()
        }
    }
    /// What the page knows of a game that has begun here: by which rules it is played, and which campaign it belongs to.
    pub fn know(&mut self, page: SavedGame) {
        self.game = page.beside(std::mem::take(&mut self.game))
    }
}
impl One for Kept {
    const NUMBER: usize = ones::KEPT;
}
/// None of it is part of a game's state: the file has the day on which it was written, and what stood in the windows of one player. Who takes the state of another one keeps his own.
impl State for Kept {
    fn put(&self, _: &mut Vec<u8>) {}
    fn take(&mut self, _: &mut &[u8]) -> Result<()> {
        Ok(())
    }
}

const GAME_LOGIC: &[u8] = b"CHUNK_GameLogic";
const PARTITION: &[u8] = b"CHUNK_Partition";
/// Not the original's: what is seen of what a thing has been through (src/engine/stories.ts)
const STORIES: &[u8] = b"CHUNK_Stories";
/// Not the original's: only a game of more than 16 players has it. For how many of them the other blocks have room.
const MANY_PLAYERS: &[u8] = b"CHUNK_ManyPlayers";
/// Not the original's: only a game with pro rules or repairs has it.
const PRO_RULES: &[u8] = b"CHUNK_ProRules";
/// The same: only a game with other numbers has it.
const BALANCE: &[u8] = b"CHUNK_Balance";
fn proRulesOf(block: &[u8], rules: &Rules) -> Result<ProRules> {
    ProRules::read(&text::shown(&readProRules(block)?.0), rules).ok_or(Error("SC_INVALID_DATA"))
}
/// The names of the rules, and the number of the repairs
fn readProRules(block: &[u8]) -> Result<(AsciiString, i32)> {
    let xfer = &mut XferLoad::new(block);
    let version = xferVersion(xfer, 2)?;
    let (mut text, mut repairs) = (AsciiString::default(), 0);
    text.xfer(xfer)?;
    if version >= 2 {
        repairs.xfer(xfer)?
    }
    Ok((text, repairs))
}

/// GameState::loadGame: a world that goes on where the file ends. `seed` is that of the random numbers: no file of the original has them.
pub fn load(bytes: &[u8], rules: Arc<Rules>, order: Order, seed: u32, threads: Arc<Threads>) -> Result<World> {
    loadOn(bytes, rules, order, seed, threads, |_| {})
}
/// The same for whoever knows more of the ground than the file says: what has been dug. `prepare` has the world with the map, before anything stands on it.
pub fn loadOn(bytes: &[u8], rules: Arc<Rules>, order: Order, seed: u32, threads: Arc<Threads>, prepare: impl FnOnce(&mut World)) -> Result<World> {
    let mut w = read(bytes, rules, order, seed, threads, prepare)?;
    loadPostProcess(&mut w);
    // What each player sees, since those who have just come onto the map have looked around
    let players = w.the::<Kept>().game.players();
    if let Some(block) = w.the::<Kept>().game.block(PARTITION).map(<[u8]>::to_vec) {
        partition::xferPartition(&mut w, &mut XferLoad::new(&block).forPlayers(players))?
    }
    if w.isExact() {
        // evil... must ensure this is updated prior to the script engine running the first time.
        object::PartitionManager_update(&mut w)
    } else {
        logic::settle(&mut w)
    }
    ground::settleBridges(&mut w);
    Ok(w)
}
/// Everything as it stands in the file. Only good to be written again: units have to find their cells, and who is near.
pub fn read(bytes: &[u8], rules: Arc<Rules>, order: Order, seed: u32, threads: Arc<Threads>, prepare: impl FnOnce(&mut World)) -> Result<World> {
    let mut game = SavedGame::read(bytes)?;
    let mut w = logic::begin(order, seed, rules.clone(), game.players(), threads);
    if let Some(ground) = game.ground(&rules, order == Order::Exact)? {
        logic::newMap(&mut w, ground);
        ground::loadBridges(&mut w)
    }
    prepare(&mut w);
    let mut names = Names::new(rules);
    names.isLargeBattle = game.isLargeBattle();
    names.players = game.players();
    names.areas = areasOf(&w);
    loadSides(&mut w, &names.rules.clone(), &game)?;
    loadTeams(&mut w, &mut names, &game)?;
    loadPlayers(&mut w, &mut names, &game)?;
    let namedObjects = loadScripts(&mut w, &mut names, &game)?;
    let areas = loadGameLogic(&mut w, &mut names, &game, game.block(GAME_LOGIC).ok_or(Error("a saved game without a game"))?)?;
    findNamedObjects(&mut w, namedObjects)?;
    if let Some(client) = game.block(b"CHUNK_GameClient") {
        gameclient::loadConditions(&mut w, client)?
    }
    if let Some(block) = game.block(PARTITION) {
        partition::xferPartition(&mut w, &mut XferLoad::new(block).forPlayers(names.players))?
    }
    if let Some(block) = game.block(b"CHUNK_GhostObject") {
        crate::ghostobjects::loadGhostObjects(&mut w, block, names.players)?
    }
    if let Some(block) = game.block(STORIES) {
        loadStories(&mut w, block)?
    }
    logic::settle(&mut w);
    let logic = w.the_mut::<object::GameLogic>();
    logic.isInLoadGame = false;
    // Things got their status out of the file after somebody had looked what each player has.
    logic.m_belongings.clear();
    if let Some(rules) = game.block(PRO_RULES) {
        enforceProRules(&mut w, proRulesOf(rules, &names.rules)?)
    } else if !names.rules.TheBans.isEmpty() {
        enforceProRules(&mut w, ProRules::read("", &names.rules).unwrap_or_default())
    }
    // It is written anew each time.
    game.blocks.iter_mut().filter(|(name, _)| equalNoCase(name, GAME_LOGIC)).for_each(|(_, data)| data.clear());
    let frame = w.frame;
    w.put(Kept { game, areas, unknown: names.unknown, frame });
    Ok(w)
}
fn loadStories(w: &mut World, block: &[u8]) -> Result<()> {
    let xfer = &mut XferLoad::new(block);
    xferVersion(xfer, 1)?;
    let mut count = 0i32;
    count.xfer(xfer)?;
    for _ in 0..xfer::room(count, 10, xfer)? {
        let (mut id, mut shot, mut told, mut seconds) = (0i32, 0u8, 0u8, 0i32);
        id.xfer(xfer)?;
        shot.xfer(xfer)?;
        told.xfer(xfer)?;
        seconds.xfer(xfer)?;
        w.now_nobody(|w| Stories::restore(w, (ObjectID(id), shot, told, seconds.max(0) as u32)))
    }
    Ok(())
}
fn saveStories(w: &mut World, game: &mut SavedGame) -> Result<()> {
    game.blocks.retain(|(name, _)| !equalNoCase(name, STORIES));
    let all = w.ask(Stories::all);
    if all.is_empty() {
        return Ok(());
    }
    let mut xfer = XferSave::default();
    xferVersion(&mut xfer, 1)?;
    (all.len() as i32).xfer(&mut xfer)?;
    for (mut id, mut shot, mut told, seconds) in all {
        id.0.xfer(&mut xfer)?;
        shot.xfer(&mut xfer)?;
        told.xfer(&mut xfer)?;
        (seconds as i32).xfer(&mut xfer)?
    }
    game.blocks.push((STORIES.into(), xfer.data));
    Ok(())
}
/// GameState::saveGame. So far of a game that was loaded, since the other blocks come from there.
pub fn save(w: &mut World, rules: Arc<Rules>) -> Result<Vec<u8>> {
    let kept = w.the::<Kept>().clone();
    let mut names = namesOf(w, rules);
    let mut game = kept.game;
    game.setPlayers(names.players);
    let logic = saveGameLogic(w, &mut names, &game, kept.areas)?;
    game.blocks.iter_mut().filter(|(name, _)| equalNoCase(name, GAME_LOGIC)).for_each(|(_, data)| *data = logic.clone());
    if game.block(b"CHUNK_Sides").is_some() {
        let players = savePlayers(w, &mut names)?;
        game.blocks.iter_mut().filter(|(name, _)| equalNoCase(name, PLAYERS)).for_each(|(_, data)| *data = players.clone())
    }
    if game.block(b"CHUNK_Teams").is_some() {
        let teams = saveTeams(w, &mut names)?;
        game.blocks.iter_mut().filter(|(name, _)| equalNoCase(name, TEAM_FACTORY)).for_each(|(_, data)| *data = teams.clone())
    }
    if w.frame != kept.frame && game.block(PARTITION).is_some() {
        let mut sight = XferSave::forPlayers(names.players);
        partition::xferPartition(w, &mut sight)?;
        game.blocks.iter_mut().filter(|(name, _)| equalNoCase(name, PARTITION)).for_each(|(_, data)| *data = sight.data.clone())
    }
    saveScripts(w, &mut names, &mut game)?;
    saveStories(w, &mut game)?;
    game.write()
}
