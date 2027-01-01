use crate::Handed;
use crate::shelf::Shelf;
use enums::GameMessage_Type;
use fields::fields;
use files::{Disk, FileSystem};
use ground::TerrainLogic;
use math::basetype::RTS;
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

/// The orders of a frame one by one, as the page writes them: each has its kind, its player, how many arguments it has, and these with four words each.
fn eachOf(mut orders: &[u8]) -> impl Iterator<Item = &[u8]> {
    std::iter::from_fn(move || {
        let count = u32::from_le_bytes(*orders.get(8..)?.first_chunk()?) as usize;
        let (one, next) = orders.split_at_checked(12 + 16 * count)?;
        orders = next;
        Some(one)
    })
}
fn messageOf(one: &[u8]) -> Message {
    let words: Vec<u32> = one.as_chunks::<4>().0.iter().map(|word| u32::from_le_bytes(*word)).collect();
    let arguments = words[3..].as_chunks::<4>().0.iter().map(|it| Argument(*it)).collect();
    Message { kind: GameMessage_Type(words[0] as i32), player: words[1] as u8, arguments }
}

pub struct Game {
    pub world: World,
    pub rules: Arc<Rules>,
    history: History,
    /// So many frames of a game that begins here the page has had already, with all that is seen and heard in them.
    first: u32,
    /// Orders that came while a script had stopped the time, as the page writes them. They wait until it goes on.
    waiting: Vec<u8>,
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
    world.random.words = handed.randomWords;
    (world, rules)
}
/// A skirmish or a mission from its beginning
fn beginHere(rules: Rules, files: &FileSystem, handed: Handed, order: Order, threads: Arc<Threads>) -> (World, Arc<Rules>) {
    let settings = text::shown(&handed.settings);
    let mut game = match handed.mission {
        Some(mission) => mission.info(),
        None => start::GameInfo::parse(&settings, &rules).unwrap_or_else(|| panic!("these settings are not understood: {settings}")),
    };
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
        let mut game = Game::beforeItsFirstFrame(folders, began, threads);
        game.passFirstFrames();
        game
    }
    pub fn passFirstFrames(&mut self) {
        while self.first > 0 {
            self.first -= 1;
            (0..stepsInFrame(&self.world)).for_each(|_| logic::update(&mut self.world))
        }
        self.world.the_mut::<Shown>().0.clear();
        // Whether the camera is on its way the page says before the next frame.
        let scripts = self.world.the_mut::<ScriptEngine>();
        scripts.m_cameraMoves = scripts.m_hasPage
    }
    /// A game that begins here as its map has it, in frame 0. Any other stands in the frame in which the page has handed it over.
    pub fn beforeItsFirstFrame(folders: &[Arc<dyn Disk>; 2], began: &[u8], threads: usize) -> Game {
        // The first game has no other one beside it.
        RTS::setGenerals(folders[1].list("").is_empty());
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
        if handed.isOptimized {
            rules.repairFiles()
        }
        orders::fill();
        let (order, threads) = (if handed.isOptimized { Order::Fast(1) } else { Order::Exact }, Arc::new(Threads::new(threads)));
        let isNew = !handed.settings.is_empty() || handed.mission.is_some();
        // Also when a script has stopped the time in the first of them.
        let first = if isNew { handed.frame.max(1) } else { 0 };
        let (mut world, rules) = if isNew { beginHere(rules, &files, handed, order, threads) } else { goOn(rules, handed, order, threads) };
        world.put(Selections::new(world.the::<PlayerList>().getPlayerCount()));
        Game { world, rules, history: History { began: began.into(), ..Default::default() }, first, waiting: Vec::new() }
    }

    /// Whether time has stood still. `orders`: see `eachOf`.
    pub fn frame(&mut self, orders: &[u8]) -> bool {
        let step = self.history.steps;
        if step.is_multiple_of(SUMS) {
            self.history.sums.push((step, self.sum()))
        }
        if !orders.is_empty() {
            self.history.orders.push((step, orders.into()))
        }
        self.history.steps += 1;
        for one in eachOf(orders) {
            let message = messageOf(one);
            // What the scripts wait for they hear before their turn, also while the time stands still.
            if orders::isAnswer(&message) { orders::dispatch(&mut self.world, &message) } else { self.waiting.extend(one) }
        }
        let mut isStill = true;
        for _ in 0..stepsInFrame(&self.world) {
            let waiting = &mut self.waiting;
            isStill &= !logic::updateWith(&mut self.world, |w| eachOf(&std::mem::take(waiting)).for_each(|one| orders::dispatch(w, &messageOf(one))))
        }
        isStill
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
        self.waiting.put(&mut bytes);
        bytes
    }
    /// Goes on from the state of another machine.
    pub fn take(&mut self, mut state: &[u8]) -> Result<()> {
        self.world.take_state(&mut state)?;
        self.waiting.take(&mut state)?;
        if state.is_empty() { Ok(()) } else { Err(Error("STATE_LONGER")) }
    }
}
