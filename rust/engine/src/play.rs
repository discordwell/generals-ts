//! A game under the client of the engine in TypeScript: that one starts the map, then this one has every frame, and says behind each what has become of whom (twins.rs).

use crate::eyes::Eyes;
use crate::lean::Stand;
use crate::twins::{Twins, text};
use damage::ObjectDamage;
use files::Disk;
use ground::TerrainLogic;
use line::{Game, Start};
use logic::GameLogic;
use object::{Object, Player, PlayerList};
use std::sync::Arc;
use std::sync::atomic::Ordering::Relaxed;
use std::time::Instant;

/// With fewer things that have an AI one thread does all. In the page, two armies at each other, one thread and four, on workers that were busy with something else too: with 150 units it is the same, with 300 four are a tenth faster, with 600 a quarter.
const MANY: usize = 400;
/// It is asked anew each time so many frames have gone by.
const FRAMES: u32 = 30;

pub struct Play {
    game: Game,
    areForMany: bool,
    twins: Twins,
    /// So many frames the page has not been told of.
    untold: u32,
    /// For the page, until the next frame
    rows: Vec<u32>,
    /// The same, of what is no words
    bytes: Vec<u8>,
    /// For whoever measures: how many milliseconds the last frame has taken to say what has become of whom
    pub toldIn: f64,
}

/// Whether the rules in the player's files can be read, and else why not: a mod may have what nobody has seen yet. The page asks before it says in a room that it has this engine.
pub fn reads(folders: &[Arc<dyn Disk>; 2]) -> Result<(), String> {
    line::rulesOf(folders).map(|_| ())
}

impl Play {
    /// `early`: this game, begun before the page had its map. `areForMany`: the threads work only where there are `MANY`. What comes out is the same with any number of them.
    pub fn begin(folders: &[Arc<dyn Disk>; 2], handed: Vec<u8>, threads: usize, areForMany: bool, early: Option<Game>) -> Play {
        let begun = early.and_then(|mut game| {
            let isIt = game.hearPage(&handed).unwrap_or_else(|error| panic!("{error}"));
            if !isIt {
                eprintln!("the page has loaded another game than it has said")
            }
            isIt.then_some(game)
        });
        let whole = || Game::beforeItsFirstFrame(folders, Start::Handed(handed), threads).unwrap_or_else(|error| panic!("{error}"));
        let mut game = begun.unwrap_or_else(whole);
        game.passFirstFrames();
        game.readRulesForBothRates();
        Play::of(game, areForMany)
    }
    pub fn of(game: Game, areForMany: bool) -> Play {
        // Behind the first frame the page hears of all that is there.
        let twins = Twins::default();
        let rows = twins.names(&game.world);
        Play { game, areForMany, twins, untold: 0, rows, bytes: Vec::new(), toldIn: 0.0 }
    }

    /// The player whose eyes the page shows the map with. He may be another one in the middle of a game.
    pub fn sit(&mut self, player: u8) {
        if self.twins.sit(player) {
            self.game.world.the_mut::<partition::PartitionManager>().sight.tellAllAgain()
        }
    }

    /// `orders`: for each its kind, its player, how many arguments it has, and these with four words each. Without `isTold` the page hears the head alone: it has no time for more, and the next frame comes at once. Whatever it has missed it hears with the next one that is told.
    pub fn frame(&mut self, orders: &[u8], isTold: bool) {
        let isStill = self.step(orders);
        self.tell(isStill, isTold)
    }
    /// The rules alone. Whether time has stood still
    pub fn step(&mut self, orders: &[u8]) -> bool {
        let world = &self.game.world;
        if self.areForMany && world.frame.is_multiple_of(FRAMES) {
            let moving = world.the::<GameLogic>().objects.iter().filter(|it| world[**it].m_ai.is_some()).count();
            world.threads.is_alone.store(moving < MANY, Relaxed)
        }
        // The page has taken them. A state may have a hundred megabytes.
        self.bytes = Vec::new();
        self.untold += 1;
        self.game.frame(orders)
    }
    /// The frames of which nobody was told, if there are any: no other one comes for now.
    pub fn catch_up(&mut self) {
        self.tell(false, true)
    }
    /// First what has become of the game: 1 when time has stood still, so that the page's frame is the same once more, and 2 while the last seconds are played again, when nothing follows but the head. Then how many frames it is farther than at the start, how many steps a second it has, how
    /// the last healing has ended (1 back, 2 as before, 3 needs a state) and of which step it was, of how many frames the rest tells (none: nothing follows), and what the others have to hear: how many words, and of each behind how many steps, and the word.
    pub fn tell(&mut self, isStill: bool, isTold: bool) {
        let begun = Instant::now();
        let isHealing = self.game.is_healing();
        let (how, step) = self.game.healed().map_or((0, 0), |(how, step)| (how as u32 + 1, step));
        let said = self.game.said();
        self.rows.clear();
        let frames = if isTold && !isHealing { std::mem::take(&mut self.untold).max(1) } else { 0 };
        self.rows.extend([if isHealing { 2 } else { isStill as u32 }, self.game.went(), self.game.world.steps(), how, step, frames, said.len() as u32]);
        self.rows.extend(said.into_iter().flat_map(|(step, word)| [step, word]));
        if frames > 0 {
            self.twins.write(&mut self.game.world, &mut self.rows, frames)
        } else if !isHealing {
            self.twins.keep(&mut self.game.world)
        }
        self.toldIn = begun.elapsed().as_secs_f64() * 1000.0
    }

    // ---- what has to do with the others

    /// The words of everybody behind this step are not the same.
    pub fn differs(&mut self, step: u32, words: &[u8]) {
        let words: Vec<u32> = words.as_chunks::<4>().0.iter().map(|word| u32::from_le_bytes(*word)).collect();
        self.game.differs(step, &words);
        self.tell(false, true)
    }
    /// The state of another machine, as `state` gives it. Whether it could be read.
    pub fn take(&mut self, packed: &[u8]) -> bool {
        // Never so much as there is memory, whoever has sent it
        const MOST: usize = 1 << 29;
        let done = line::unpack(packed, MOST).and_then(|state| self.game.take(&state));
        if let Err(error) = &done {
            eprintln!("the state of another machine: {}", error.0)
        } else {
            logic::showAgain(&mut self.game.world)
        }
        self.tell(false, true);
        done.is_ok()
    }
    /// For a test: a bit of the state is another one from now on. What it was, as text
    pub fn spoil(&mut self, number: u32) -> usize {
        self.bytes = (0..100).find_map(|at| self.game.world.spoil((number as u64) << 8 | at)).unwrap_or_default().into_bytes();
        self.bytes.len()
    }
    /// In the place of the rows: of each player his ten groups on the number keys, each with how many are in it and their numbers. A page that has come in the middle has heard none of the orders that made them.
    /// In a mission of several then of each who leads an army with somebody: which army among theirs, the how many-th he is there, whom he has chosen and his groups, and how many times the scripts have sent the camera somewhere and stopped the time for a window, which one still does, and `ScriptEngine::m_shown`.
    pub fn squads(&mut self) {
        let w = &self.game.world;
        let all = w.the::<PlayerList>().m_players.iter().flat_map(|player| &w[*player].m_squads);
        let list = |squad: &object::Squad| std::iter::once(squad.len() as u32).chain(squad.iter().map(|id| id.0 as u32)).collect::<Vec<_>>();
        self.rows = all.flat_map(list).collect();
        let scripts = w.the::<scripts::ScriptEngine>();
        if !scripts.m_isCrew || scripts.m_localPlayer.is_none() {
            return;
        }
        // Each his own army, or all the one of the map
        let armies = if scripts.m_party.is_empty() { scripts.m_localPlayer.as_slice() } else { &scripts.m_party[..] };
        let handsOf = |army: &u8| w[w.the::<PlayerList>().getNthPlayer(*army)].m_hands.iter().enumerate();
        self.rows.push(armies.iter().map(|army| handsOf(army).len() as u32).sum());
        for (army, (at, hand)) in armies.iter().enumerate().flat_map(|(at, army)| handsOf(army).map(move |it| (at, it))) {
            self.rows.extend([army as u32, at as u32 + 1]);
            self.rows.extend(std::iter::once(&hand.m_currentSelection).chain(&hand.m_squads).flat_map(list))
        }
        self.rows.extend([scripts.m_cameraSent, scripts.m_popups, scripts.m_popup, scripts.m_shown.len() as u32]);
        self.rows.extend(scripts.m_shown.iter().flatten().map(|word| *word as u32))
    }
    /// The same: of each player how many units and buildings he has. The page does not have all things of those whom its player does not see.
    pub fn strengths(&mut self) {
        let all = self.game.world.the::<PlayerList>().m_players.clone();
        let of = |w: &world::W| all.iter().map(|it| Player::strength(w, *it)).flat_map(|(units, buildings)| [units, buildings]).collect();
        self.rows = self.game.world.ask(of)
    }
    /// What differed when this machine was last healed, a line each: for the file of a fault
    pub fn parted(&mut self) -> usize {
        let line = |it: &world::Difference| format!("{} {}: {}: {} here, {} there\n", it.part, it.whose, it.field, it.its, it.mine);
        self.bytes = self.game.differences.iter().map(line).collect::<String>().into_bytes();
        self.bytes.len()
    }

    /// How a counter of the scripts stands
    pub fn counter(&self, name: &[u8]) -> i32 {
        self.game.world.the::<scripts::ScriptEngine>().getCounter(name).map_or(0, |it| it.value)
    }
    /// For a robot that plays a mission: whether a flag of the scripts is set
    pub fn flag(&self, name: &[u8]) -> bool {
        self.game.world.the::<scripts::ScriptEngine>().isFlagSet(name)
    }
    /// What the page reads: see twins.rs. It is the page's from now on.
    pub fn take_rows(&mut self) -> Vec<u32> {
        std::mem::take(&mut self.rows)
    }
    pub fn put_rows(&mut self, rows: Vec<u32>) {
        self.rows = rows
    }
    pub fn take_bytes(&mut self) -> Vec<u8> {
        std::mem::take(&mut self.bytes)
    }
    /// So many frames the page has not been told of.
    pub fn untold(&self) -> u32 {
        self.untold
    }

    /// Where the page looks (`Eyes::read`), before a frame or between two. Nothing: it sees all of them.
    pub fn look_at(&mut self, words: &[u8]) {
        let words: Vec<u32> = words.as_chunks::<4>().0.iter().map(|word| u32::from_le_bytes(*word)).collect();
        self.twins.look_at(Eyes::read(&words))
    }
    /// Who has slept and is near there now, in the place of the rows: how many, and of each what stands in a frame.
    pub fn near(&mut self) {
        self.rows.clear();
        // While the last seconds are played again the world is an older one.
        if self.game.is_healing() { self.rows.extend([0, 0]) } else { self.twins.near(&mut self.game.world, &mut self.rows) }
    }
    /// `Twins::far`, in the place of the rows
    pub fn far(&mut self) {
        self.rows.clear();
        if self.game.is_healing() { self.rows.push(0) } else { self.twins.far(&self.game.world, &mut self.rows) }
    }
    /// For a picture: see `Twins::stands` and `Twins::lent`. While the last seconds are played again nobody stands elsewhere for the page.
    pub fn stands(&mut self) -> Option<Vec<Stand>> {
        (!self.game.is_healing()).then(|| self.twins.stands(&mut self.game.world))
    }
    pub fn lent(&mut self, all: &[(u32, bool)]) {
        for (number, isLent) in all {
            self.twins.lent(&self.game.world, *number, *isLent)
        }
    }
    pub fn is_healing(&self) -> bool {
        self.game.is_healing()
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

    /// For a test of a mission: this thing dies. Whether there is one.
    pub fn kill(&mut self, id: u32) -> bool {
        let Some(thing) = self.game.world.find::<Object>(id) else { return false };
        self.game.world.now(thing, |w| Object::kill(w, thing));
        true
    }
    /// The same: what an action of a script does, as it stands in `scripts::ScriptEngine::act`.
    pub fn act(&mut self, words: &[u8]) -> bool {
        self.game.world.now_nobody(|w| scripts::ScriptEngine::act(w, words)).is_ok()
    }

    /// For a test, in the place of the rows: the six words of the random numbers in the original's order.
    pub fn random(&mut self) {
        self.rows = self.game.world.random.words.to_vec()
    }

    /// See `Game::asks`.
    pub fn asks(&mut self, step: u32) {
        self.game.asks(step)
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
    /// The whole state as it is now, packed.
    pub fn state(&mut self) -> usize {
        self.bytes = line::pack(&self.game.state());
        self.bytes.len()
    }
    /// The height of each point of the ground. No row tells of it.
    pub fn ground(&mut self) -> usize {
        self.bytes = self.game.world.the::<TerrainLogic>().m_map.m_data.clone();
        self.bytes.len()
    }
}
