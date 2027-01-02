//! Where the page and the rules meet. The rules have a thread of their own where there are several, with a clock of their own: a frame is carried out when it is due, whatever the page does, and the page never waits for one. Behind a frame they lay down what has become of whom,
//! if the page has taken away what lay there; if not, they go on, and what it has missed it finds the next time, whole (`Play::frame`). What the page has to say, orders and where it looks, counts from the next frame on.
//!
//! Only whoever asks for something that happens seldom, as a saved game, waits for the end of the frame that is at work. Where there is one thread, and in films and whatever else counts pictures, the page calls for each frame and has it when the call returns.

use crate::lean::Stand;
use crate::lent::{Lent, STANDS};
use crate::play::Play;
use line::{Game, Start};
use std::collections::VecDeque;
use std::sync::mpsc::{Receiver, RecvTimeoutError, Sender, channel};
use std::sync::{Arc, Mutex};
use std::thread::{Builder, JoinHandle, sleep, yield_now};
use std::time::Duration;
use threads::NAP;

/// So many milliseconds of the game are made up for at most: LONGEST_CATCH_UP of src/engine/framepacer.ts.
const LONGEST_CATCH_UP: f64 = 1000.0;
/// A frame that is due so soon tells of those before it too.
const SOON: Duration = Duration::from_millis(40);
/// What is asked again and again is told with each frame, as long as somebody has asked within so many of them.
const ASKED_AGAIN: u32 = 90;

/// What the page asks again and again. It gets the answer of the last frame that it was told of.
#[derive(Clone, PartialEq)]
pub enum Question {
    Far,
    Strengths,
    Counter(Vec<u8>),
}
impl Question {
    fn ask(&self, play: &mut Play) -> Vec<u32> {
        match self {
            Question::Far => play.far(),
            Question::Strengths => play.strengths(),
            Question::Counter(name) => return vec![play.counter(name) as u32],
        }
        play.take_rows()
    }
}

/// What the rules lay down for the page. `rows`: how many frames, and of each whether it was one (0: what was left over at the end), how many times somebody had said orders for it, how many microseconds the rules took and how many it took to tell of it, how many it began late, when it was due (hundredths of a millisecond of the page's clock, as many
/// as a word holds), the sum of the whole state behind it if somebody had asked for that, in a room the frame of the line that it was, and its head (`Play::frame`). Behind the last head stands what has become of whom.
struct Told {
    rows: Vec<u32>,
    stands: Option<Vec<Stand>>,
    isHealing: bool,
    answers: Vec<(Question, Vec<u32>)>,
    /// Packed, for the one of the others who needs them
    states: Vec<Vec<u8>>,
}

/// The rules go by their own clock.
struct Run {
    /// Milliseconds from one frame to the next
    period: f64,
    due: f64,
    /// The page has to say again and again that it is there, or the game stands still: nobody plays on whose page hangs.
    until: f64,
}

/// In a room the line says when each frame is due, and it comes before that. `asks`: the others want to know the sum of the whole state behind it (1), or one of them the state too (2).
struct Ahead {
    orders: Vec<u8>,
    due: f64,
    /// It was late already when it came.
    came: f64,
    frame: u32,
    asks: u32,
}

/// On the thread of the rules
#[derive(Default)]
struct Rules {
    play: Option<Play>,
    /// See `Desk::expect`.
    early: Option<Game>,
    run: Option<Run>,
    ahead: VecDeque<Ahead>,
    orders: Vec<u8>,
    said: u32,
    /// The heads of the frames that nobody was told of, and how many
    heads: Vec<u32>,
    frames: u32,
    asked: Vec<(Question, u32)>,
    states: Vec<Vec<u8>>,
}

type Table = Arc<Mutex<Option<Told>>>;
type Order = Box<dyn FnOnce(&mut Rules) + Send>;

impl Rules {
    fn play(&mut self) -> &mut Play {
        self.play.as_mut().expect("the game was begun")
    }
    fn wait(&self) -> Option<Duration> {
        let now = page::now();
        let due = self.ahead.front().map(|it| it.due).or_else(|| self.run.as_ref().filter(|run| now < run.until).map(|run| run.due))?;
        Some(Duration::from_secs_f64(if due > now { due - now } else { 0.0 } / 1000.0))
    }
    fn head(&mut self, isFrame: bool, took: f64, late: f64, due: f64, sum: u32, of: u32) {
        let (said, told) = (if isFrame { std::mem::take(&mut self.said) } else { 0 }, self.play().toldIn);
        self.heads.extend([isFrame as u32, said, (took * 1000.0) as u32, (told * 1000.0) as u32, (late * 1000.0) as u32, (due * 100.0) as u64 as u32, sum, of]);
        self.frames += 1;
        let rows = self.play().take_rows();
        self.heads.extend(rows)
    }
    fn frame(&mut self, table: &Table) {
        let (orders, due, came, of, asks) = match self.ahead.pop_front() {
            Some(Ahead { orders, due, came, frame, asks }) => {
                self.said = 1;
                (orders, due, came, frame, asks)
            }
            None => {
                let Some(due) = self.run.as_ref().map(|run| run.due) else { return };
                (std::mem::take(&mut self.orders), due, due, 0, 0)
            }
        };
        let begun = page::now();
        let isStill = self.play().step(&orders);
        let now = page::now();
        let mut sum = 0;
        if asks > 0 {
            self.play().asks(of);
            sum = self.play().sum();
            if asks == 2 {
                self.play().state();
                let state = self.play().take_bytes();
                self.states.push(state)
            }
        }
        let isTold = table.lock().expect("nobody fails with it in hand").is_none();
        self.play().tell(isStill, isTold);
        self.head(true, now - begun, begun - if came > due { came } else { due }, due, sum, of);
        if let Some(run) = &mut self.run {
            let (next, latest) = (run.due + run.period, now - LONGEST_CATCH_UP);
            run.due = if next > latest { next } else { latest }
        }
        if isTold {
            self.lay(table);
            page::say("told", &[])
        }
    }
    /// What has been left untold, when nothing comes soon behind which it would be told. Whether there was something. Not over a letter that still lies there: the page would never hear of those frames, and count fewer than the rules from then on. Whoever takes that one away asks again.
    fn rest(&mut self, table: &Table) -> bool {
        let isRead = table.lock().expect("nobody fails with it in hand").is_none();
        if !isRead || self.frames == 0 && self.play().untold() == 0 {
            return false;
        }
        self.play().catch_up();
        self.head(false, 0.0, 0.0, 0.0, 0, 0);
        self.lay(table);
        true
    }
    fn lay(&mut self, table: &Table) {
        let mut rows = vec![std::mem::take(&mut self.frames)];
        rows.append(&mut self.heads);
        let (isHealing, stands) = (self.play().is_healing(), self.play().stands());
        self.asked.retain_mut(|(_, left)| {
            *left = left.saturating_sub(1);
            *left > 0
        });
        let play = self.play.as_mut().expect("the game was begun");
        let answers = self.asked.iter().map(|(question, _)| (question.clone(), question.ask(play))).collect();
        let told = Told { rows, stands, isHealing, answers, states: std::mem::take(&mut self.states) };
        let unread = table.lock().expect("nobody fails with it in hand").replace(told);
        debug_assert!(unread.is_none(), "the page has not read what lay there")
    }
}

fn serve(orders: Receiver<Order>, table: Table) {
    let mut rules = Rules::default();
    loop {
        let wait = rules.wait();
        match orders.recv_timeout(wait.unwrap_or(NAP)) {
            Ok(order) => order(&mut rules),
            Err(RecvTimeoutError::Timeout) if wait.is_some() => rules.frame(&table),
            Err(RecvTimeoutError::Timeout) => yield_now(),
            Err(RecvTimeoutError::Disconnected) => return,
        }
    }
}

enum Place {
    Here(Box<Rules>),
    There(Sender<Order>, Option<JoinHandle<()>>),
}
impl Drop for Place {
    /// The next game needs the thread.
    fn drop(&mut self) {
        if let Place::There(orders, thread) = self {
            drop(std::mem::replace(orders, channel().0));
            thread.take().map(JoinHandle::join);
        }
    }
}
/// The worker of the last game may not wait for a thread again yet.
fn spawn(table: &Table) -> Option<Place> {
    /// A search for a way goes deep.
    const STACK: usize = 4 << 20;
    (0..200).find_map(|_| {
        let ((say, hear), table) = (channel(), table.clone());
        let thread = Builder::new().name("rules".into()).stack_size(STACK).spawn(move || serve(hear, table));
        if thread.is_err() {
            sleep(Duration::from_millis(1))
        }
        thread.ok().map(|thread| Place::There(say, Some(thread)))
    })
}

/// On the thread of the page, one for each game
pub struct Desk {
    rules: Place,
    table: Table,
    /// It expects a game that has not begun for the page.
    pub isEarly: bool,
    /// The names, as soon as the game has begun
    begun: Arc<Mutex<Option<Vec<u32>>>>,
    /// The rules go by their own clock now.
    isFree: bool,
    lent: Lent,
    /// Who was lent and given back since the rules have heard of it
    lentSince: Vec<(u32, bool)>,
    isHealing: bool,
    answers: Vec<(Question, Vec<u32>)>,
    states: VecDeque<Vec<u8>>,
    rows: Vec<u32>,
    bytes: Vec<u8>,
    /// For whoever measures: how many milliseconds the last frame has taken to say what has become of whom
    pub toldIn: f64,
}

impl Desk {
    /// `isApart`: the rules get a thread of their own, if there is one for them, and what takes long returns at once.
    pub fn new(isApart: bool) -> Desk {
        let table = Table::default();
        let rules = if isApart { spawn(&table) } else { None }.unwrap_or_else(|| Place::Here(Box::default()));
        Desk {
            rules,
            table,
            isEarly: false,
            begun: Arc::default(),
            isFree: false,
            lent: Lent::default(),
            lentSince: Vec::new(),
            isHealing: false,
            answers: Vec::new(),
            states: VecDeque::new(),
            rows: Vec::new(),
            bytes: Vec::new(),
            toldIn: 0.0,
        }
    }
    /// A game is going to begin, and the page is loading its map. What is handed over has all that it begins with, and no scripts yet.
    pub fn expect(&mut self, handed: Vec<u8>, threads: usize) {
        self.isEarly = true;
        // Whoever cannot begin it says why in `begin`.
        self.tell(move |rules| rules.early = page::rereading(|| Game::beforeItsFirstFrame(&page::folders(), Start::Handed(handed), threads)).ok())
    }
    /// See `Play::begin`.
    pub fn begin(&mut self, handed: Vec<u8>, threads: usize, areForMany: bool) {
        self.isEarly = false;
        let begun = self.begun.clone();
        self.tell(move |rules| {
            let early = rules.early.take();
            let play = page::rereading(|| Play::begin(&page::folders(), handed, threads, areForMany, early));
            let names = rules.play.insert(play).take_rows();
            *begun.lock().expect("nobody fails with it in hand") = Some(names)
        });
    }
    pub fn has_begun(&self) -> bool {
        let has = self.begun.lock().expect("nobody fails with it in hand").is_some();
        if !has {
            yield_now() // Whoever yields hears of a thread that has failed: see `ask`.
        }
        has
    }
    /// Into the rows
    pub fn names(&mut self) {
        while !self.has_begun() {
            sleep(Duration::from_millis(1))
        }
        self.rows = self.begun.lock().expect("nobody fails with it in hand").take().unwrap_or_default()
    }

    fn tell(&mut self, order: impl FnOnce(&mut Rules) + Send + 'static) {
        match &mut self.rules {
            Place::Here(rules) => order(rules),
            Place::There(orders, _) => orders.send(Box::new(order)).expect("the rules have failed"),
        }
    }
    fn ask<T: Send + 'static>(&mut self, question: impl FnOnce(&mut Rules) -> T + Send + 'static) -> T {
        match &mut self.rules {
            Place::Here(rules) => question(rules),
            Place::There(orders, _) => {
                let (say, hear) = channel();
                let order = move |rules: &mut Rules| say.send(question(rules)).expect("somebody waits");
                orders.send(Box::new(order)).expect("the rules have failed");
                loop {
                    match hear.recv_timeout(Duration::from_millis(100)) {
                        Ok(answer) => return answer,
                        // In WebAssembly a thread that fails hangs up on nobody. Whoever yields hears of it (src/rust/waiting.ts).
                        Err(RecvTimeoutError::Timeout) => yield_now(),
                        Err(RecvTimeoutError::Disconnected) => panic!("the rules have failed"),
                    }
                }
            }
        }
    }
    /// The same of what is laid into the rows or the bytes
    fn fetch<T: Send + 'static>(&mut self, question: impl FnOnce(&mut Play) -> T + Send + 'static) -> T {
        let (answer, rows, bytes) = self.ask(move |rules| {
            let play = rules.play();
            (question(play), play.take_rows(), play.take_bytes())
        });
        (self.rows, self.bytes) = (rows, bytes);
        answer
    }
    fn tellLent(&mut self) {
        let all = std::mem::take(&mut self.lentSince);
        if !all.is_empty() {
            self.tell(move |rules| rules.play().lent(&all))
        }
    }

    // ---- the page calls for each frame

    pub fn sit(&mut self, player: u8) {
        self.tell(move |rules| rules.play().sit(player))
    }
    pub fn look_at(&mut self, words: &[u8]) {
        let words = words.to_vec();
        self.tell(move |rules| rules.play().look_at(&words))
    }
    /// What `act` lays into the rows is about all things: behind it the picture knows how they stand.
    fn hear<T: Send + 'static>(&mut self, act: impl FnOnce(&mut Play) -> (T, bool) + Send + 'static) -> T {
        self.tellLent();
        let (answer, stands, isHealing, toldIn) = self.fetch(|play| {
            let (answer, isTold) = act(play);
            let rows = play.take_rows();
            let stands = if isTold { play.stands() } else { None };
            play.put_rows(rows);
            (answer, stands, play.is_healing(), play.toldIn)
        });
        (self.isHealing, self.toldIn) = (isHealing, toldIn);
        if let Some(stands) = stands {
            self.lent.hear(stands)
        }
        answer
    }
    pub fn frame(&mut self, orders: &[u8], isTold: bool) {
        let orders = orders.to_vec();
        self.hear(move |play| (play.frame(&orders, isTold), isTold))
    }
    pub fn catch_up(&mut self) {
        self.hear(|play| (play.catch_up(), true))
    }
    pub fn near(&mut self) {
        self.hear(|play| (play.near(), true))
    }
    pub fn differs(&mut self, step: u32, words: &[u8]) {
        let words = words.to_vec();
        self.hear(move |play| (play.differs(step, &words), true))
    }
    pub fn take(&mut self, packed: &[u8]) -> bool {
        let packed = packed.to_vec();
        self.hear(move |play| (play.take(&packed), true))
    }

    // ---- the rules go by their own clock

    /// From now on, or still: a frame each `period` milliseconds, for so many milliseconds if nobody says it again. False: there is no thread for it.
    pub fn go(&mut self, period: f64, long: f64) -> bool {
        if matches!(self.rules, Place::Here(_)) {
            return false;
        }
        self.tellLent();
        self.isFree = true;
        self.tell(move |rules| {
            let now = page::now();
            let due = match &rules.run {
                Some(run) if now < run.until => run.due,
                _ => now,
            };
            rules.run = Some(Run { period, due, until: now + long })
        });
        true
    }
    /// The next frame has these orders. The page hears in which one they were.
    pub fn say(&mut self, orders: &[u8]) {
        let orders = orders.to_vec();
        self.tell(move |rules| {
            rules.orders.extend(orders);
            rules.said += 1
        })
    }
    /// In a room: a frame that has come over the line, and is due in so many milliseconds.
    pub fn ahead(&mut self, orders: &[u8], wait: f64, frame: u32, asks: u32) {
        let (orders, came) = (orders.to_vec(), page::now());
        self.tellLent();
        self.isFree = true;
        self.tell(move |rules| rules.ahead.push_back(Ahead { orders, due: came + wait, came, frame, asks }))
    }
    /// The state behind the first of those frames for which somebody has asked for it, into the bytes
    pub fn given(&mut self) -> usize {
        self.bytes = self.states.pop_front().unwrap_or_default();
        self.bytes.len()
    }
    /// What the rules have laid down since the last time, in the place of the rows. Whether there is something.
    pub fn news(&mut self) -> bool {
        let mut told = self.table.lock().expect("nobody fails with it in hand").take();
        if told.is_none() && !self.isFree {
            let table = self.table.clone();
            // What was not told any more when it came to rest
            self.ask(move |rules| rules.rest(&table));
            told = self.table.lock().expect("nobody fails with it in hand").take()
        }
        let Some(Told { rows, stands, isHealing, answers, states }) = told else { return false };
        self.states.extend(states);
        if self.isFree {
            // While it lay there others may have run, as when many come over the line at once, and now they wait for the next one.
            let table = self.table.clone();
            self.tell(move |rules| {
                let isSoon = rules.wait().is_some_and(|left| left < SOON);
                if !isSoon && rules.rest(&table) {
                    page::say("told", &[])
                }
            })
        }
        (self.rows, self.isHealing, self.answers) = (rows, isHealing, answers);
        if let Some(stands) = stands {
            self.lent.hear(stands)
        }
        true
    }
    /// The world stands still when this returns, and the page reads the last news. Orders that have not had their frame yet are said again by whoever has said them.
    pub fn rest(&mut self) {
        if self.isFree {
            self.isFree = false;
            self.ask(|rules| {
                rules.run = None;
                rules.ahead.clear();
                rules.orders.clear();
                rules.said = 0
            })
        }
    }

    // ---- the picture, without a wait

    pub fn lend(&mut self, words: &[u32]) -> bool {
        let isLent = self.lent.lend(words);
        if isLent && words[1] & STANDS == 0 {
            self.lentSince.push((words[0], true))
        }
        isLent
    }
    pub fn patch(&mut self, words: &[u32]) {
        self.lent.patch(words)
    }
    pub fn back(&mut self, number: u32) {
        self.rows.clear();
        self.lent.back(number, &mut self.rows);
        self.lentSince.push((number, false))
    }
    pub fn draw(&mut self, now: u32) {
        self.rows.clear();
        self.lent.draw(now, self.isHealing, &mut self.rows)
    }
    pub fn lent(&mut self) {
        self.rows.clear();
        self.lent.tell(&mut self.rows)
    }

    // ---- what is asked

    fn ask_again(&mut self, question: Question) {
        if !self.isFree {
            self.rows = self.ask(move |rules| question.ask(rules.play()));
            return;
        }
        let known = self.answers.iter().find(|(it, _)| *it == question).map(|(_, answer)| answer.clone());
        let isKnown = known.is_some();
        let note = question.clone();
        self.tell(move |rules| match rules.asked.iter_mut().find(|(it, _)| *it == note) {
            Some((_, left)) => *left = ASKED_AGAIN,
            None => rules.asked.push((note, ASKED_AGAIN)),
        });
        self.rows = known.unwrap_or_default();
        if !isKnown {
            let asked = question.clone();
            self.rows = self.ask(move |rules| asked.ask(rules.play()));
            self.answers.push((question, self.rows.clone()))
        }
    }
    pub fn far(&mut self) {
        self.ask_again(Question::Far)
    }
    pub fn strengths(&mut self) {
        self.ask_again(Question::Strengths)
    }
    pub fn counter(&mut self, name: &[u8]) -> i32 {
        self.ask_again(Question::Counter(name.to_vec()));
        self.rows.first().map_or(0, |it| *it as i32)
    }
    /// Anything else of `Play`, between two frames. What it lays into the rows or the bytes stands here.
    pub fn of<T: Send + 'static>(&mut self, question: impl FnOnce(&mut Play) -> T + Send + 'static) -> T {
        self.fetch(question)
    }
    pub fn rows(&self) -> &[u32] {
        &self.rows
    }
    pub fn bytes(&self) -> &[u8] {
        &self.bytes
    }
}

#[cfg(test)]
mod tests {
    #![allow(clippy::unwrap_used)]
    use super::*;
    use line::{Game, Start};
    use object::Rules as RulesOfGame;
    use threads::Threads;
    use world::Order as OrderOfTurns;

    /// A world with two players and nothing in it, on the thread of this test
    fn rules() -> Rules {
        let (rules, nothing) = (Arc::new(RulesOfGame::default()), || files::Folder::new(""));
        let world = logic::begin(OrderOfTurns::Fast(1), 1, rules.clone(), 2, Arc::new(Threads::new(1)));
        Rules { play: Some(Play::of(Game::of(&[nothing(), nothing()], world, rules, Start::default(), 0), false)), ..Default::default() }
    }
    fn come(rules: &mut Rules, frames: std::ops::RangeInclusive<u32>) {
        rules.ahead.extend(frames.map(|frame| Ahead { orders: Vec::new(), due: 0.0, came: 0.0, frame, asks: (frame == 3) as u32 }))
    }
    /// As the page reads it (src/rust/logic.ts, `news`): of each frame how many times orders were said for it, whether the sum is there that somebody has asked for, which one of the line it is, and how many frames the game is farther. What has become of whom stands behind the last one.
    fn read(table: &Table) -> Vec<(u32, bool, u32, u32)> {
        let Some(Told { rows, .. }) = table.lock().unwrap().take() else { return Vec::new() };
        let (mut frames, mut at) = (Vec::new(), 1);
        for _ in 0..rows[0] {
            let (row, head) = rows[at..].split_at(8);
            if row[0] == 1 {
                frames.push((row[1], row[6] != 0, row[7], head[1]))
            }
            at += 8 + 7 + 2 * head[6] as usize
        }
        frames
    }

    /// The page had taken a letter away and was held up before it could ask for the rest, on a machine that was too full. Two frames ran meanwhile, and what was left of the second one was laid over the first. From then on the page was a frame behind its rules:
    /// its sums belonged to no frame any more, and at each full minute it said 0 (an evening of eight, 1 January 2027).
    #[test]
    fn no_letter_is_laid_over_one_that_the_page_has_not_read() {
        let (mut rules, table) = (rules(), Table::default());
        come(&mut rules, 1..=3);
        rules.frame(&table);
        let first = read(&table);
        rules.frame(&table);
        rules.frame(&table);
        assert!(!rules.rest(&table));
        let second = read(&table);
        assert!(rules.rest(&table));
        let third = read(&table);
        assert_eq!([first, second, third], [[(1, false, 1, 1)], [(1, false, 2, 2)], [(1, true, 3, 3)]])
    }
}
