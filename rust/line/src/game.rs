//! A game with what the others have to know of it, and what it needs to come back to them when its machine has gone another way.
//!
//! **Sums.** Behind each step one share of the state is summed up, and behind every 20th what has come together goes to the others as one word, with the places and the health of all things as they stand then. So whatever is seen on the map differs in the next word, and
//! whatever else after SHARES steps.
//!
//! **Healing.** When the words of a step differ, more than half of the machines are right. Whoever is not among them, and everybody where nobody has the most, plays the last seconds again from a copy of his own: a bit that has
//! flipped does not flip again. Where that does not help he takes the state of somebody else. Meanwhile the others play on.

use crate::began::knowPage;
use crate::copies::Copies;
use crate::rate::{MSG_STEPS, RulesByRate, goOnWith};
use crate::{Handed, Start, recording};
use enums::GameMessage_Type;
use fields::fields;
use files::Disk;
use object::*;
use orders::{Argument, Message};
use scripts::ScriptEngine;
use std::sync::Arc;
use std::time::{Duration, Instant};
use threads::Threads;
use world::{Difference, World};
use xfer::{Error, Result, State};

/// So many steps lie between two words.
pub const WORDS: u32 = 20;
/// After so many steps all of the state has been summed up once.
const SHARES: u32 = 6 * WORDS;
/// From one copy to the next, in steps.
const EVERY: u32 = 300;
/// So late somebody may say that he differs: the slowest has to have sent his word.
const LATE: u32 = 300;
/// Bytes before the world in a state: the step, how many have gone on, what has come together for the next word, and how many steps a second the world has
const HEAD: usize = 20;
/// So long a step may take longer while the last seconds are played again.
const ROUND: Duration = Duration::from_millis(50);

/// The page and the line to the others have 30 steps a second, and their clocks count them. A world with 60 frames a second has two in each: here a step is one of the line, so that nothing is another when the world changes (rate.rs).
pub fn stepsInFrame(w: &World) -> u32 {
    w.steps() / 30
}

fields! {
    /// What is needed to play a game again.
    #[derive(Clone)]
    pub struct History, state {
        began: Start, state;
        /// The steps that had some, from 0 on, and the orders as the page writes them. A step is a frame, but for those in which a script lets time stand still: the line brings its frames all the same.
        orders: Vec<(u32, Vec<u8>)>, state;
        /// What was said behind so many steps
        words: Vec<(u32, u32)>, state;
        steps: u32, state;
        /// Behind these steps somebody gives his state, and the word of all is the sum of the whole of it: also when such a step is played again.
        asked: Vec<u32>, state;
    }
}
impl History {
    /// What `Game::history` has written, or a recording of the original's form
    pub fn read(mut bytes: &[u8]) -> Result<History> {
        if bytes.starts_with(recording::BEGINS) {
            return recording::read(bytes);
        }
        let mut history = History::default();
        history.began.take(&mut bytes)?;
        history.orders.take(&mut bytes)?;
        history.words.take(&mut bytes)?;
        history.steps.take(&mut bytes)?;
        // The file of a fault, and what was kept before there was such a list, ends here.
        if !bytes.is_empty() {
            history.asked.take(&mut bytes)?
        }
        Ok(history)
    }
    fn say(&mut self, step: u32, word: u32) {
        match self.words.binary_search_by_key(&step, |(at, _)| *at) {
            Ok(at) => self.words[at].1 = word,
            Err(at) => self.words.insert(at, (step, word)),
        }
    }
    fn orders_of(&self, step: u32) -> Option<&[u8]> {
        self.orders.binary_search_by_key(&step, |(at, _)| *at).ok().map(|at| &self.orders[at].1[..])
    }
}

/// While the last seconds are played again.
struct Again {
    /// Behind how many steps the words differ, and the word of the most, if there is one
    step: u32,
    wanted: Option<u32>,
    /// What this machine has said then
    said: u32,
    /// The state from which it turns back, behind `until` steps
    wrong: Vec<u8>,
    until: u32,
    isGood: Option<bool>,
}
/// How it ended.
#[derive(Clone, Debug, PartialEq)]
pub enum Healed {
    /// This machine had gone another way, and is back.
    Back,
    /// The same has come out as before: this machine makes no mistake that it can find by itself.
    AsBefore,
    /// The most have something else, and it does not come out here: it needs the state of somebody.
    NeedsState,
}

/// The orders of a frame one by one, as the page writes them: each has its kind, its player (and above his eight bits the seat of whoever has given it, where several lead one army), how many arguments it has, and these with four words each.
fn eachOf(mut orders: &[u8]) -> impl Iterator<Item = &[u8]> {
    std::iter::from_fn(move || {
        let count = u32::from_le_bytes(*orders.get(8..)?.first_chunk()?) as usize;
        let (one, next) = orders.split_at_checked(12 + 16 * count)?;
        orders = next;
        Some(one)
    })
}
/// The other way round
pub fn bytesOf(it: &Message) -> Vec<u8> {
    let words = [it.kind.0 as u32, it.player as u32, it.arguments.len() as u32].into_iter().chain(it.arguments.iter().flat_map(|argument| argument.0));
    words.flat_map(u32::to_le_bytes).collect()
}
fn messageOf(one: &[u8]) -> (Message, u8) {
    let words: Vec<u32> = one.as_chunks::<4>().0.iter().map(|word| u32::from_le_bytes(*word)).collect();
    let arguments = words[3..].as_chunks::<4>().0.iter().map(|it| Argument(*it)).collect();
    (Message { kind: GameMessage_Type(words[0] as i32), player: words[1] as u8, arguments }, (words[1] >> 8) as u8)
}

pub struct Game {
    pub world: World,
    /// As they are now
    pub rules: Arc<Rules>,
    allRules: RulesByRate,
    history: History,
    /// So many frames of a game that begins here the page has had already, with all that is seen and heard in them.
    first: u32,
    /// Orders that came while a script had stopped the time, as the page writes them. They wait until it goes on.
    waiting: Vec<u8>,
    /// The step that the world is at: that of `history`, but while the last seconds are played again
    step: u32,
    /// How many of them have gone on: in the others time has stood still.
    went: u32,
    sum: u64,
    copies: Copies,
    again: Option<Again>,
    healed: Option<(Healed, u32)>,
    /// What the others have to hear: the step and its word. Behind a healing those since the step that differed once more.
    said: Vec<(u32, u32)>,
    /// Time has stood still in the last step.
    stood: bool,
    /// What differed when this machine was last healed
    pub differences: Vec<Difference>,
}

/// A slot of the settings
#[derive(Clone, Copy, Debug)]
pub struct Seat {
    /// In the engine. None: nobody plays there.
    pub number: Option<u8>,
    pub isHuman: bool,
}

/// Of a whole world
pub fn sumOf(w: &World) -> u32 {
    xfer::shorter(w.sums().iter().fold(0, |sum: u64, (_, it)| sum.rotate_left(7) ^ it))
}

impl Game {
    pub fn begin(folders: &[Arc<dyn Disk>; 2], began: Start, threads: usize) -> std::result::Result<Game, String> {
        let mut game = Game::beforeItsFirstFrame(folders, began, threads)?;
        // One that was loaded, or stands at the page already
        let goesOn = game.first == 0 && matches!(game.history.began, Start::Handed(_));
        game.passFirstFrames();
        if goesOn {
            logic::showAgain(&mut game.world)
        }
        Ok(game)
    }
    /// Of a world that stands already. `first`: so many frames it has to run before anybody sees it.
    pub fn of(folders: &[Arc<dyn Disk>; 2], world: World, rules: Arc<Rules>, began: Start, first: u32) -> Game {
        let history = History { began, ..Default::default() };
        Game {
            world,
            allRules: RulesByRate::new(folders, rules.clone()),
            rules,
            history,
            first,
            waiting: Vec::new(),
            step: 0,
            went: 0,
            sum: 0,
            copies: Copies::new(EVERY, SHARES + WORDS + LATE),
            again: None,
            healed: None,
            said: Vec::new(),
            stood: false,
            differences: Vec::new(),
        }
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
    pub fn beforeItsFirstFrame(folders: &[Arc<dyn Disk>; 2], began: Start, threads: usize) -> std::result::Result<Game, String> {
        let (world, rules, first) = began.world(folders, Arc::new(Threads::new(threads)))?;
        Ok(Game::of(folders, world, rules, began, first))
    }

    /// Of a game that stands before its first frame, and has begun while the page was still loading the map: what the page hands over when it has loaded it. False if it is another game.
    pub fn hearPage(&mut self, handed: &[u8]) -> std::result::Result<bool, String> {
        let (isIt, whole) =
            (matches!(&self.history.began, Start::Handed(early) if Handed::read(early).beginning() == Handed::read(handed).beginning()), Handed::read(handed));
        if !isIt {
            return Ok(false);
        }
        knowPage(&mut self.world, &whole)?;
        self.first = whole.frame.max(1);
        self.history.began = Start::Handed(handed.into());
        Ok(true)
    }
    /// Who sits in each slot of its settings. Not by their names: that of a computer is another one than that of a person in his slot.
    pub fn seats(&self) -> Vec<Seat> {
        let (Start::Settings { text, .. } | Start::Room(text)) = &self.history.began else { return Vec::new() };
        let Some(game) = start::GameInfo::parse(text, &self.rules) else { return Vec::new() };
        let mut all = self.world.the::<players::VictoryConditions>().m_players.iter();
        let number = |slot: &start::GameSlot| if slot.isOccupied() && !slot.isObserver() { all.next() } else { None };
        game.m_slot.iter().map(|slot| slot.isHuman()).zip(game.m_slot.iter().map(number)).map(|(isHuman, number)| Seat { number, isHuman }).collect()
    }
    /// A step of the game with the orders that came for it: see `eachOf`. Whether time has stood still.
    pub fn frame(&mut self, orders: &[u8]) -> bool {
        let step = self.history.steps;
        if !orders.is_empty() {
            self.history.orders.push((step, orders.into()))
        }
        self.history.steps += 1;
        if self.again.is_some() {
            self.catch_up(ROUND);
            return false;
        }
        self.keep_copy();
        if let Some(word) = self.play(orders) {
            self.history.words.push((self.step, word));
            self.said.push((self.step, word))
        }
        self.stood
    }
    /// The line asks for the sum of the whole state behind this step, which may be one that is still to come while the last seconds are played again. From now on that is the word of this step, as it is with all others.
    pub fn asks(&mut self, step: u32) {
        if let Err(at) = self.history.asked.binary_search(&step) {
            self.history.asked.insert(at, step)
        }
        if self.step == step {
            let word = self.sum();
            self.history.say(step, word)
        }
    }
    /// What the others have to hear since the last call: behind how many steps, and the word.
    pub fn said(&mut self) -> Vec<(u32, u32)> {
        std::mem::take(&mut self.said)
    }

    /// The world goes a step on. What it says behind it, if it is time for a word.
    fn play(&mut self, orders: &[u8]) -> Option<u32> {
        for one in eachOf(orders) {
            let (message, _) = messageOf(one);
            if message.kind == MSG_STEPS {
                let steps = message.arguments.first().map_or(0, |it| it.0[0]);
                self.goOnWith(steps);
                continue;
            }
            // What the scripts wait for they hear before their turn, also while the time stands still.
            if orders::isAnswer(&message) { orders::dispatch(&mut self.world, &message) } else { self.waiting.extend(one) }
        }
        let mut isStill = true;
        for _ in 0..stepsInFrame(&self.world) {
            let waiting = &mut self.waiting;
            isStill &= !logic::updateWith(&mut self.world, |w| {
                eachOf(&std::mem::take(waiting)).for_each(|one| {
                    let (message, seat) = messageOf(one);
                    orders::dispatchOf(w, &message, seat)
                })
            })
        }
        self.stood = isStill;
        self.step += 1;
        self.went += !isStill as u32;
        self.sum = self.sum.rotate_left(7) ^ self.world.sum_of_share((self.step % SHARES) as usize, SHARES as usize);
        self.step.is_multiple_of(WORDS).then(|| {
            let sum = std::mem::take(&mut self.sum).rotate_left(7) ^ self.sum_of_what_is_seen();
            xfer::shorter(sum)
        })
    }
    /// While the map loads nobody minds a tenth of a second. Without it the rules for the other number of steps are read when they are needed first, and the game stands still for as long.
    pub fn readRulesForBothRates(&mut self) {
        if !self.world.isExact() {
            [30, 60].into_iter().for_each(|steps| drop(self.allRules.of(&self.history.began, steps)))
        }
    }
    /// Nothing happens when it has as many already, or goes by the original's rules.
    fn goOnWith(&mut self, steps: u32) {
        if (steps != 30 && steps != 60) || steps == self.world.steps() || self.world.isExact() {
            return;
        }
        self.rules = self.allRules.of(&self.history.began, steps);
        goOnWith(&mut self.world, self.rules.clone())
    }
    /// Places, health and money
    fn sum_of_what_is_seen(&self) -> u64 {
        let w = &self.world;
        let mut bytes = Vec::with_capacity(64);
        let things = w.the::<GameLogic>().objects.iter().fold(0u64, |sum, object| {
            bytes.clear();
            (w.number(*object), *w[*object].getTransformMatrix()).put(&mut bytes);
            let body = w[*object].m_body.and_then(|body| w.down::<BodyModule, ActiveBody>(body));
            body.map_or(0.0, |body| w[body].m_currentHealth).put(&mut bytes);
            sum.wrapping_add(xfer::sum(&bytes))
        });
        let things = things ^ xfer::sum(&self.waiting);
        w.the::<PlayerList>().m_players.iter().fold(things, |sum, player| sum.rotate_left(7) ^ w[*player].m_money.m_money as u64)
    }
    /// The whole state in one number: what whoever gives a state and whoever takes it compare.
    pub fn sum(&self) -> u32 {
        sumOf(&self.world)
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

    /// The whole state behind the last step, for somebody who has the same start.
    pub fn state(&self) -> Vec<u8> {
        let mut bytes = Vec::new();
        self.write(&mut bytes);
        bytes
    }
    fn write(&self, bytes: &mut Vec<u8>) {
        ((self.step, self.went), self.sum).put(bytes);
        self.world.steps().put(bytes);
        self.world.put_state(bytes);
        self.waiting.put(bytes)
    }
    /// What the state of another machine behind the same step has otherwise, here first
    pub fn differences_to(&self, state: &[u8]) -> Vec<Difference> {
        state.get(HEAD..).and_then(|state| self.world.differences(state, 3).ok()).unwrap_or_default()
    }
    fn set(&mut self, mut state: &[u8]) -> Result<()> {
        self.step.take(&mut state)?;
        self.went.take(&mut state)?;
        self.sum.take(&mut state)?;
        let mut steps = 0u32;
        steps.take(&mut state)?;
        if steps != self.world.steps() {
            if (steps != 30 && steps != 60) || self.world.isExact() {
                return Err(Error("STATE_STEPS"));
            }
            self.rules = self.allRules.of(&self.history.began, steps);
            self.world.readFor(steps, self.rules.clone())
        }
        self.world.take_state(&mut state)?;
        self.waiting.take(&mut state)?;
        if state.is_empty() { Ok(()) } else { Err(Error("STATE_LONGER")) }
    }
    /// Goes on from the state of another machine, which may be from before or from later. The orders behind it come once more.
    pub fn take(&mut self, state: &[u8]) -> Result<()> {
        (self.again, self.healed) = (None, None);
        self.differences.clear();
        self.copies.clear();
        self.said.clear();
        self.set(state)?;
        self.history.steps = self.step;
        self.history.orders.retain(|(step, _)| *step < self.step);
        self.history.words.retain(|(step, _)| *step <= self.step);
        Ok(())
    }
    /// How many steps of the line it has had
    pub fn steps(&self) -> u32 {
        self.history.steps
    }
    /// How many frames the page has to be farther than at the start.
    pub fn went(&self) -> u32 {
        self.went
    }

    // ---- to play the last seconds again

    fn keep_copy(&mut self) {
        // In a skirmish or a mission that one plays alone nobody is there to say that something differs, and a copy of a large map is a halt that one sees.
        let scripts = self.world.the::<ScriptEngine>();
        if scripts.m_hasPage && !scripts.m_isCrew {
            return;
        }
        let mut copies = std::mem::replace(&mut self.copies, Copies::new(EVERY, SHARES + WORDS + LATE));
        copies.keep(self.step, |bytes| self.write(bytes));
        self.copies = copies
    }
    /// Behind this step the words are not the same for all: `words` has those of everybody, this machine's too. Nothing happens when the most have what this one has.
    pub fn differs(&mut self, step: u32, words: &[u32]) {
        let said = self.history.words.binary_search_by_key(&step, |(at, _)| *at).ok().map(|at| self.history.words[at].1);
        let wanted = words.iter().copied().find(|word| words.iter().filter(|it| *it == word).count() * 2 > words.len());
        if self.again.is_some() {
            return;
        }
        if said.is_some() && wanted == said {
            // It is right, or right again, and the others may not know it yet. Its line hears of no later difference before this one has an answer.
            return self.say_since(step);
        }
        let state = said.and_then(|_| self.copies.take_before(step, SHARES + WORDS));
        let (Some(said), Some(state)) = (said, state) else {
            // It has taken the state of another one only a moment ago, and has no copy from before.
            self.healed = Some((if wanted.is_some() { Healed::NeedsState } else { Healed::AsBefore }, step));
            return;
        };
        let wrong = self.state();
        let until = self.step;
        self.set(&state).expect("it is a copy of this very world");
        self.again = Some(Again { step, wanted, said, wrong, until, isGood: None });
        self.catch_up(ROUND)
    }
    pub fn is_healing(&self) -> bool {
        self.again.is_some()
    }
    /// How the last healing has ended, and of which step it was: once.
    pub fn healed(&mut self) -> Option<(Healed, u32)> {
        self.healed.take()
    }
    fn catch_up(&mut self, time: Duration) {
        let begins = Instant::now();
        while self.step < self.history.steps {
            let orders = self.history.orders_of(self.step).unwrap_or_default().to_vec();
            self.keep_copy();
            let word = self.play(&orders);
            let isAsked = self.history.asked.binary_search(&self.step).is_ok();
            if let Some(word) = if isAsked { Some(self.sum()) } else { word } {
                let step = self.step;
                self.history.say(step, word);
                if let Some(again) = self.again.as_mut().filter(|again| again.step == step && again.isGood.is_none()) {
                    again.isGood = Some(again.wanted.map_or(word != again.said, |wanted| word == wanted))
                }
            }
            // Shots and sounds of these steps were seen and heard already.
            if self.again.as_ref().is_some_and(|again| self.step <= again.until) {
                self.world.the_mut::<Shown>().0.clear()
            }
            if self.again.as_ref().is_some_and(|again| again.until == self.step && !again.wrong.is_empty()) {
                let wrong = self.again.as_mut().map(|again| std::mem::take(&mut again.wrong)).unwrap_or_default();
                self.differences = self.differences_to(&wrong)
            }
            if begins.elapsed() > time {
                break;
            }
        }
        if self.step == self.history.steps
            && let Some(again) = self.again.take()
        {
            let how = match (again.isGood, again.wanted) {
                (Some(true), _) => Healed::Back,
                (_, Some(_)) => Healed::NeedsState,
                (_, None) => Healed::AsBefore,
            };
            self.healed = Some((how, again.step));
            self.say_since(again.step)
        }
    }
    fn say_since(&mut self, step: u32) {
        let first = self.history.words.partition_point(|(at, _)| *at < step);
        self.said = self.history.words[first..].to_vec()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use threads::Threads;
    use world::Order;

    /// A world with two players and nothing in it
    fn game() -> Game {
        let rules = Arc::new(Rules::default());
        let world = logic::begin(Order::Fast(1), 1, rules.clone(), 2, Arc::new(Threads::new(1)));
        let nothing = || files::Folder::new("");
        Game::of(&[nothing(), nothing()], world, rules, Start::default(), 0)
    }
    /// Plays on until it has said a word. Behind which step, and the word
    fn word(game: &mut Game) -> (u32, u32) {
        loop {
            game.frame(&[]);
            if let Some(said) = game.said().pop() {
                return said;
            }
        }
    }

    /// The page says what it is going to load, and comes back with its scripts when it has. If that is another game this one is of no use.
    #[test]
    fn a_game_that_began_early_hears_the_page_if_it_has_loaded_the_same() {
        let handed = |settings: &str, isLoaded: bool| {
            let mut handed = Handed { settings: settings.into(), steps: 60, ..Default::default() };
            if isLoaded {
                (handed.frame, handed.randomWords, handed.game) = (1, [7; 6], b"\x06SG_EOF".to_vec());
                scripts::Begin { hasPage: true, ..Default::default() }.put(&mut handed.scripts)
            }
            let mut bytes = Vec::new();
            handed.put(&mut bytes);
            bytes
        };
        let mut game = game();
        game.world.put(saves::Kept::default());
        game.history.began = Start::Handed(handed("one", false));
        assert_eq!(game.hearPage(&handed("another", true)), Ok(false));
        assert!(!game.world.the::<ScriptEngine>().m_hasPage);
        let whole = handed("one", true);
        assert_eq!(game.hearPage(&whole), Ok(true));
        assert!(game.world.the::<ScriptEngine>().m_hasPage && game.first == 1);
        assert!(matches!(&game.history.began, Start::Handed(bytes) if *bytes == whole), "whoever plays it again begins with all of it")
    }

    /// Somebody takes the army of a computer in the middle, and by his name the referee did not find it: from then on he was the only one for whom the computer played on.
    #[test]
    fn the_army_of_a_computer_is_found_by_its_slot() {
        let mut game = game();
        game.history.began = Start::Room(
            "US=1;M=07maps/small;MC=0;MS=0;SD=3;C=100;SR=0;SC=0;O=N;S=X:HP,1,0,TT,-1,-1,-1,-1,1:HWatches,2,0,TT,-1,-2,-1,-1,1:O:CE,-1,-1,-1,-1:X:X:X:;".into(),
        );
        game.world.the_mut::<players::VictoryConditions>().m_players = Players(0b110);
        let seats = game.seats();
        assert_eq!(seats.iter().map(|it| it.number).collect::<Vec<_>>(), [None, Some(1), None, None, Some(2), None, None, None]);
        assert_eq!(seats.iter().position(|it| it.isHuman), Some(1));
        assert!(seats[2].isHuman && !seats[4].isHuman)
    }

    #[test]
    fn whoever_has_no_copy_from_before_says_so_and_does_not_stay_apart() {
        let (mut giver, mut game) = (game(), game());
        (0..500).for_each(|_| _ = giver.frame(&[]));
        game.take(&giver.state()).unwrap();
        let (step, own) = word(&mut game);
        game.differs(step, &[own ^ 1, own ^ 1, own]);
        assert!(matches!(game.healed(), Some((Healed::NeedsState, at)) if at == step));
        game.differs(step, &[own ^ 1, own]);
        assert!(matches!(game.healed(), Some((Healed::AsBefore, at)) if at == step));
        // The most have what this one has.
        game.differs(step, &[own ^ 1, own, own]);
        assert!(game.healed().is_none())
    }

    #[test]
    fn a_bit_that_has_flipped_is_right_again_when_the_last_seconds_are_played_again() {
        let (mut truth, mut game) = (game(), game());
        for _ in 0..400 {
            truth.frame(&[]);
            game.frame(&[]);
        }
        game.said();
        truth.said();
        (7..1000).find_map(|number| game.world.spoil(number)).expect("something can flip");
        assert_ne!(game.sum(), truth.sum());
        let (step, own) = loop {
            let (said, right) = (word(&mut game), word(&mut truth));
            if said != right {
                break said;
            }
        };
        let right = truth.history.words.iter().find(|(at, _)| *at == step).unwrap().1;
        game.differs(step, &[right, right, own]);
        while game.is_healing() {
            truth.frame(&[]);
            game.frame(&[]);
        }
        assert!(matches!(game.healed(), Some((Healed::Back, at)) if at == step));
        assert_eq!(game.sum(), truth.sum());
        // The relay has heard another one in between, and says the same once more: without an answer this machine heard of no later difference.
        game.said();
        game.differs(step, &[right, right, own]);
        assert!(!game.is_healing() && game.healed().is_none());
        assert_eq!(game.said().first(), Some(&(step, right)))
    }

    /// Behind such a step all say the sum of the whole state and not their usual word. Whoever had a flipped bit then played the last seconds again and again, and stayed apart for twenty seconds.
    #[test]
    fn a_bit_that_has_flipped_just_before_a_state_is_given_is_right_again_at_once() {
        let (mut truth, mut game) = (game(), game());
        let go = |truth: &mut Game, game: &mut Game, until: u32| {
            while game.step < until {
                truth.frame(&[]);
                game.frame(&[]);
            }
        };
        go(&mut truth, &mut game, 415);
        (7..1000).find_map(|number| game.world.spoil(number)).expect("something can flip");
        go(&mut truth, &mut game, 420);
        let said = [&mut truth, &mut game].map(|it| {
            it.asks(420);
            it.history.words.last().copied().unwrap()
        });
        assert_eq!(said, [(420, truth.sum()), (420, game.sum())]);
        go(&mut truth, &mut game, 433);
        game.differs(420, &[said[0].1, said[0].1, said[1].1]);
        while game.is_healing() {
            truth.frame(&[]);
            game.frame(&[]);
        }
        assert!(matches!(game.healed(), Some((Healed::Back, 420))));
        assert!(game.said().contains(&said[0]), "the others hear it");
        assert_eq!(game.sum(), truth.sum())
    }
}
