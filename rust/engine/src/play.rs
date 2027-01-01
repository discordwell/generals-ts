//! A game under the client of the engine in TypeScript: that one starts the map, then this one has every frame, and says behind each what has become of whom (twins.rs).

use crate::handed::Handed;
use crate::twins::Twins;
use enums::*;
use files::{Disk, FileSystem};
use ground::TerrainLogic;
use object::*;
use orders::{Argument, Message, Selections};
use players::VictoryConditions;
use std::sync::Arc;
use threads::Threads;
use world::{Order, World};

pub struct Play {
    world: World,
    twins: Twins,
    /// For the page, until the next frame
    rows: Vec<u32>,
    rules: Arc<Rules>,
    /// A saved game of this moment
    saved: Vec<u8>,
}

impl Play {
    pub fn begin(folders: &[Arc<dyn Disk>; 2], handed: &[u8], threads: usize) -> Play {
        let handed = Handed::read(handed);
        let mut files = FileSystem::default();
        files.mount(b"", folders[0].clone());
        files.mount(b"C:\\Generals\\", folders[1].clone());
        files.init(b"C:\\Generals\\");
        let mut rules = Rules::load(&Arc::new(files)).unwrap_or_else(|e| panic!("{e}"));
        if handed.isRepaired {
            rules.repairFiles()
        }
        for text in handed.rulesOfMap {
            rules.loadMapText(b"map.ini", text).unwrap_or_else(|e| panic!("{e}"))
        }
        let rules = rules.finish(30);
        let threads = Arc::new(Threads::new(threads));
        let prepare = |w: &mut World| w.the_mut::<TerrainLogic>().m_map.m_data = handed.heights;
        let rules = Arc::new(rules);
        let mut w = saves::loadOn(&handed.game, rules.clone(), Order::Fast(1), handed.seed, threads, prepare)
            .unwrap_or_else(|e| panic!("the game that the page hands over: {}", e.0));
        orders::fill();
        w.put(Selections::new(handed.takesPart.len()));
        let isPlaying = |(at, takesPart): (usize, &bool)| if *takesPart { Players::of(at as u8) } else { Players::NONE };
        let victory = w.the_mut::<VictoryConditions>();
        victory.m_victoryConditions = handed.victoryConditions;
        victory.m_players = handed.takesPart.iter().enumerate().map(isPlaying).fold(Players::NONE, |all, it| all | it);
        let mut twins = Twins::default();
        twins.begin(&w);
        let mut play = Play { world: w, twins, rows: Vec::new(), rules, saved: Vec::new() };
        play.rows = play.twins.names(&play.world);
        play
    }

    /// `orders`: for each its kind, its player, how many arguments it has, and these with four words each.
    pub fn frame(&mut self, orders: &[u8]) {
        let words: Vec<u32> = orders.as_chunks::<4>().0.iter().map(|word| u32::from_le_bytes(*word)).collect();
        let mut rest = &words[..];
        while let [kind, player, count, behind @ ..] = rest {
            let (arguments, next) = behind.split_at(*count as usize * 4);
            let arguments = arguments.as_chunks::<4>().0.iter().map(|it| Argument(*it)).collect();
            orders::dispatch(&mut self.world, &Message { kind: GameMessage_Type(*kind as i32), player: *player as u8, arguments });
            rest = next
        }
        let before = self.world.frame;
        logic::update(&mut self.world);
        self.rows.clear();
        // Whether time stands still: then the page's frame is the same once more.
        self.rows.push((self.world.frame == before) as u32);
        self.twins.write(&mut self.world, &mut self.rows)
    }

    pub fn saved(&self) -> &[u8] {
        &self.saved
    }

    /// What the page reads: see twins.rs.
    pub fn rows(&self) -> &[u32] {
        &self.rows
    }

    /// For a test, in the place of the rows: of all that is there the number, the template, the matrix and the health.
    pub fn look(&mut self) {
        self.rows.clear();
        self.twins.look(&self.world, &mut self.rows)
    }

    /// A saved game of the original's form. Nothing when it cannot be made: then the console says why, and the game goes on.
    pub fn save(&mut self) -> &[u8] {
        self.saved = saves::save(&mut self.world, self.rules.clone()).unwrap_or_else(|error| {
            eprintln!("this game cannot be saved: {}", error.0);
            Vec::new()
        });
        &self.saved
    }

    /// The whole state in one number, for whoever compares.
    pub fn sum(&self) -> u64 {
        self.world.sums().iter().fold(0, |sum: u64, (_, it)| sum.rotate_left(7) ^ it)
    }
}
