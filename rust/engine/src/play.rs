//! A game under the client of the engine in TypeScript: that one starts the map, then this one has every frame, and says behind each what has become of whom (twins.rs).

use crate::twins::{Twins, text};
use files::Disk;
use line::Game;
use std::sync::Arc;

pub struct Play {
    game: Game,
    twins: Twins,
    /// For the page, until the next frame
    rows: Vec<u32>,
    /// The same, of what is no words
    bytes: Vec<u8>,
}

impl Play {
    pub fn begin(folders: &[Arc<dyn Disk>; 2], handed: &[u8], threads: usize) -> Play {
        let game = Game::begin(folders, handed, threads);
        // Behind the first frame the page hears of all that is there.
        let twins = Twins::default();
        let rows = twins.names(&game.world);
        Play { game, twins, rows, bytes: Vec::new() }
    }

    /// `orders`: for each its kind, its player, how many arguments it has, and these with four words each.
    pub fn frame(&mut self, orders: &[u8]) {
        let isStill = self.game.frame(orders);
        self.rows.clear();
        // Then the page's frame is the same once more.
        self.rows.push(isStill as u32);
        self.twins.write(&mut self.game.world, &mut self.rows)
    }

    /// How a counter of the scripts stands
    pub fn counter(&self, name: &[u8]) -> i32 {
        self.game.world.the::<scripts::ScriptEngine>().getCounter(name).map_or(0, |it| it.value)
    }
    /// What the page reads: see twins.rs.
    pub fn rows(&self) -> &[u32] {
        &self.rows
    }
    pub fn bytes(&self) -> &[u8] {
        &self.bytes
    }

    /// See `Twins::anew`.
    pub fn anew(&mut self, id: u32) -> Option<u32> {
        self.twins.anew(&self.game.world, id)
    }
    /// For a test, in the place of the rows: of all that is there the number, the template, the matrix and the health.
    pub fn look(&mut self) {
        self.rows.clear();
        self.twins.look(&self.game.world, &mut self.rows)
    }

    /// For a test, in the place of the rows: the six words of the random numbers in the original's order.
    pub fn random(&mut self) {
        self.rows = self.game.world.random.words.to_vec()
    }

    pub fn sum(&self) -> u32 {
        self.game.sum()
    }
    /// For a test, in the place of the rows: of each part of the state its name and the two halves of its sum.
    pub fn sums(&mut self) {
        self.rows.clear();
        for (name, sum) in self.game.world.sums() {
            text(&mut self.rows, name.as_bytes());
            self.rows.extend([(sum >> 32) as u32, sum as u32])
        }
    }
    // Into `bytes`, and how many they are:

    /// A saved game of the original's form. Nothing when it cannot be made: then the console says why, and the game goes on.
    pub fn save(&mut self) -> usize {
        self.bytes = self.game.save().unwrap_or_else(|error| {
            eprintln!("this game cannot be saved: {}", error.0);
            Vec::new()
        });
        self.bytes.len()
    }
    /// All that is needed to play the game again.
    pub fn history(&mut self) -> usize {
        self.bytes = self.game.history();
        self.bytes.len()
    }
    /// The whole state as it is now.
    pub fn state(&mut self) -> usize {
        self.bytes = self.game.state();
        self.bytes.len()
    }
}
