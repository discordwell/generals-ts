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
use crate::*;
use object::ones;
use rules::Rules;
use std::sync::Arc;
use text::{AsciiString, equalNoCase};
use threads::Threads;
use world::{One, Order, World};
use xfer::{Error, Result, State, Xfer, XferLoad, XferSave};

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
    pub fn block(&self, name: &[u8]) -> Option<&[u8]> {
        self.blocks.iter().find(|(it, _)| equalNoCase(it, name)).map(|(_, data)| &data[..])
    }
}

/// What a loaded game has that no crate knows yet. The next saved one has it again as it was.
#[derive(Clone, Default)]
pub struct Kept {
    pub game: SavedGame,
    /// Of the block of GameLogic what stands behind the objects
    pub behindObjects: Vec<u8>,
    pub unknown: Unknown,
    pub upgrades: Vec<(u32, AsciiString)>,
}
impl One for Kept {
    const NUMBER: usize = ones::KEPT;
}
impl State for Kept {
    fn put(&self, to: &mut Vec<u8>) {
        self.game.blocks.put(to);
        self.behindObjects.put(to);
        self.unknown.put(to);
        self.upgrades.put(to)
    }
    fn take(&mut self, from: &mut &[u8]) -> Result<()> {
        self.game.blocks.take(from)?;
        self.behindObjects.take(from)?;
        self.unknown.take(from)?;
        self.upgrades.take(from)
    }
}

const GAME_LOGIC: &[u8] = b"CHUNK_GameLogic";

/// GameState::loadGame: a world that goes on where the file ends. `seed` is that of the random numbers: no file of the original has them.
pub fn load(bytes: &[u8], rules: Arc<Rules>, upgrades: Vec<(u32, AsciiString)>, order: Order, seed: u32, threads: Arc<Threads>) -> Result<World> {
    let mut game = SavedGame::read(bytes)?;
    let mut w = logic::begin(order, seed, rules.clone(), enums::MAX_PLAYER_COUNT as usize, threads);
    let mut names = Names::new(rules);
    names.isLargeBattle = game.isLargeBattle();
    names.upgrades = upgrades;
    let behindObjects = loadGameLogic(&mut w, &mut names, game.block(GAME_LOGIC).ok_or(Error("a saved game without a game"))?)?;
    // It is written anew each time.
    game.blocks.iter_mut().filter(|(name, _)| equalNoCase(name, GAME_LOGIC)).for_each(|(_, data)| data.clear());
    w.put(Kept { game, behindObjects, unknown: names.unknown, upgrades: names.upgrades });
    Ok(w)
}
/// GameState::saveGame. So far of a game that was loaded, since the other blocks come from there.
pub fn save(w: &mut World, rules: Arc<Rules>) -> Result<Vec<u8>> {
    let kept = w.the::<Kept>().clone();
    let mut names = namesOf(w, rules);
    let mut game = kept.game;
    let logic = saveGameLogic(w, &mut names, &kept.behindObjects)?;
    game.blocks.iter_mut().filter(|(name, _)| equalNoCase(name, GAME_LOGIC)).for_each(|(_, data)| *data = logic.clone());
    game.write()
}
