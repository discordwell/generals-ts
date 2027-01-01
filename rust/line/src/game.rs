use crate::Handed;
use crate::shelf::Shelf;
use enums::GameMessage_Type;
use fields::fields;
use files::{Disk, FileSystem};
use ground::TerrainLogic;
use object::*;
use orders::{Argument, Message, Selections};
use players::VictoryConditions;
use scripts::{Begin, ScriptEngine};
use std::sync::Arc;
use threads::Threads;
use world::{Order, World};
use xfer::{Error, Result, State};

/// So many steps lie between two sums that are kept.
const SUMS: u32 = 100;
/// The page has 30 frames a second, and its clocks count them. A game with 60 steps has two in each.
pub fn stepsInFrame(w: &World) -> u32 {
    w.steps() / 30
}

fields! {
    /// What is needed to play a game again.
    #[derive(Clone)]
    pub struct History, state {
        /// As it was handed over at the start: `Handed`
        began: Vec<u8>, state;
        /// The steps that had some, from 0 on, and the orders as the page writes them. A step is a frame, but for those in which a script lets time stand still: the line brings its frames all the same.
        orders: Vec<(u32, Vec<u8>)>, state;
        /// Before every hundredth step: `Game::sum`
        sums: Vec<(u32, u32)>, state;
        steps: u32, state;
    }
}
impl History {
    pub fn read(mut bytes: &[u8]) -> Result<History> {
        let mut history = History::default();
        history.take(&mut bytes)?;
        Ok(history)
    }
}

pub struct Game {
    pub world: World,
    rules: Arc<Rules>,
    history: History,
}

/// A game that stands at the page already
fn goOn(mut rules: Rules, handed: Handed, order: Order, threads: Arc<Threads>) -> (World, Arc<Rules>) {
    for text in handed.rulesOfMap {
        rules.loadMapText(b"map.ini", text).unwrap_or_else(|e| panic!("{e}"))
    }
    let rules = Arc::new(rules.finish(handed.steps as u32));
    let prepare = |w: &mut World| w.the_mut::<TerrainLogic>().m_map.m_data = handed.heights;
    let mut world = saves::loadOn(&handed.game, rules.clone(), order, handed.seed, threads, prepare)
        .unwrap_or_else(|e| panic!("the game that the page hands over: {}", e.0));
    let isPlaying = |(at, takesPart): (usize, &bool)| if *takesPart { Players::of(at as u8) } else { Players::NONE };
    let victory = world.the_mut::<VictoryConditions>();
    victory.m_victoryConditions = handed.victoryConditions;
    victory.m_players = handed.takesPart.iter().enumerate().map(isPlaying).fold(Players::NONE, |all, it| all | it);
    (world, rules)
}
/// A skirmish from its beginning
fn beginHere(rules: Rules, files: &FileSystem, handed: Handed, order: Order, threads: Arc<Threads>) -> (World, Arc<Rules>) {
    let settings = text::shown(&handed.settings);
    let mut game = start::GameInfo::parse(&settings, &rules).unwrap_or_else(|| panic!("these settings are not understood: {settings}"));
    let (mut world, rules) = start::startNewGame(rules, files, &mut game, order, handed.steps as u32, threads).unwrap_or_else(|e| panic!("{e}"));
    world.the_mut::<saves::Kept>().know(saves::SavedGame::read(&handed.game).expect("the page writes what this engine reads"));
    let mut page = Begin::default();
    page.take(&mut &handed.scripts[..]).expect("the page writes what this engine reads");
    let scripts = world.the_mut::<ScriptEngine>();
    (scripts.m_hasPage, scripts.m_audioLengths, scripts.m_localPlayer) = (page.hasPage, page.audioLengths, page.localPlayer);
    (world, rules)
}

impl Game {
    pub fn begin(folders: &[Arc<dyn Disk>; 2], began: &[u8], threads: usize) -> Game {
        let mut handed = Handed::read(began);
        let mut files = FileSystem::default();
        files.mount(b"", folders[0].clone());
        files.mount(b"C:\\Generals\\", folders[1].clone());
        if !handed.mapFiles.is_empty() {
            files.mount(&[b"Maps\\", &handed.mapFiles[0].0[..]].concat(), Arc::new(Shelf(handed.mapFiles.split_off(1))))
        }
        files.init(b"C:\\Generals\\");
        let files = Arc::new(files);
        let mut rules = Rules::load(&files).unwrap_or_else(|e| panic!("{e}"));
        if handed.isRepaired {
            rules.repairFiles()
        }
        orders::fill();
        let (order, threads) = (if handed.isRepaired { Order::Fast(1) } else { Order::Exact }, Arc::new(Threads::new(threads)));
        let isNew = !handed.settings.is_empty();
        let frames = handed.frame;
        let (mut world, rules) = if isNew { beginHere(rules, &files, handed, order, threads) } else { goOn(rules, handed, order, threads) };
        world.put(Selections::new(world.the::<PlayerList>().getPlayerCount()));
        while isNew && world.frame < frames * stepsInFrame(&world) {
            logic::update(&mut world)
        }
        Game { world, rules, history: History { began: began.into(), ..Default::default() } }
    }

    /// `orders`: for each its kind, its player, how many arguments it has, and these with four words each. Whether time has stood still.
    pub fn frame(&mut self, orders: &[u8]) -> bool {
        let step = self.history.steps;
        if step.is_multiple_of(SUMS) {
            self.history.sums.push((step, self.sum()))
        }
        if !orders.is_empty() {
            self.history.orders.push((step, orders.into()))
        }
        self.history.steps += 1;
        let words: Vec<u32> = orders.as_chunks::<4>().0.iter().map(|word| u32::from_le_bytes(*word)).collect();
        let mut rest = &words[..];
        while let [kind, player, count, behind @ ..] = rest {
            let (arguments, next) = behind.split_at(*count as usize * 4);
            let arguments = arguments.as_chunks::<4>().0.iter().map(|it| Argument(*it)).collect();
            orders::dispatch(&mut self.world, &Message { kind: GameMessage_Type(*kind as i32), player: *player as u8, arguments });
            rest = next
        }
        let frame = self.world.frame;
        for _ in 0..stepsInFrame(&self.world) {
            logic::update(&mut self.world)
        }
        self.world.frame == frame
    }

    /// The whole state in one number, for whoever compares.
    pub fn sum(&self) -> u32 {
        let all = self.world.sums().iter().fold(0, |sum: u64, (_, it)| sum.rotate_left(7) ^ it);
        (all ^ all >> 32) as u32
    }

    /// All that is needed to play it again up to here.
    pub fn history(&self) -> Vec<u8> {
        let mut bytes = Vec::new();
        self.history.put(&mut bytes);
        bytes
    }

    /// A saved game of the original's form
    pub fn save(&mut self) -> Result<Vec<u8>> {
        saves::save(&mut self.world, self.rules.clone())
    }

    /// The whole state behind the last frame, for somebody who has the same start.
    pub fn state(&self) -> Vec<u8> {
        let mut bytes = Vec::new();
        self.world.put_state(&mut bytes);
        bytes
    }
    /// Goes on from the state of another machine.
    pub fn take(&mut self, mut state: &[u8]) -> Result<()> {
        self.world.take_state(&mut state)?;
        if state.is_empty() { Ok(()) } else { Err(Error("STATE_LONGER")) }
    }
}
