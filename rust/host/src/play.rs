//! The match: its clock, the orders of all, and a letter for each. Nobody waits for whoever is slow: he gets less. What becomes of whoever is gone the host of the room says (gone.rs), and where more than eight play the clock goes on meanwhile.

use crate::form::*;
use crate::game::Game;
use crate::gone::{Gone, One, Round, Verdict};
use crate::hand::Hand;
use crate::late::{Late, Reading, Readings, Turn as LateTurn};
use crate::letters::{Becomes, Done, Letters, Made, Moment, Shared, Turn};
use crate::log::{Entry, Log, NOW, Stand};
use crate::net::{Event, Net, Number};
use crate::ours::{Heard, How, Next, Ours, Record, Stands, Wish};
use crate::people::{Due, People, Person, Said};
use crate::rate::{Behind, FEW, Load};
use crate::setup::{self, Setup, Then};
use crate::watch::{Part, Watch};
use door::{Door, Limit, Outfits, Viewer, Who};
use enums::GameMessage_Type;
use orders::{Argument, Message};
use scripts::{MSG_HAND_BACK, MSG_TAKE_OVER};
use std::collections::{BTreeMap, VecDeque};
use std::path::Path;
use std::sync::mpsc::RecvTimeoutError;
use std::sync::{Arc, RwLock};
use std::thread::{Builder, JoinHandle};
use std::time::{Duration, Instant};
use world::World;

/// No player can give orders from this one on: MSG_TAKE_OVER and MSG_HAND_BACK are the host's.
pub const FIRST_OF_OURS: i32 = MSG_TAKE_OVER.0;

/// A host that was held up makes up for as much as this, as fast as it can: a single long step costs the match no time, and those who look on see it go quicker for a moment. For more it does not hurry: nobody could have given orders meanwhile.
const BEHIND: Duration = Duration::from_secs(1);
/// Whose line is back sooner has only stumbled, and nobody is told. Where the clock stands still for him all see it at once.
const STUMBLES: Duration = Duration::from_secs(3);
/// A pause ends so long after the first one has taken it back.
const PAUSE_ENDS: Duration = Duration::from_secs(30);
/// With more people than this in a match the host alone can have a pause: of this length at most, and so often.
const SMALL: usize = 8;
const LONGEST_PAUSE: Duration = Duration::from_secs(180);
const PAUSES: u32 = 2;
/// So often all hear how long the beginning still waits.
const WAITS_AGAIN: Duration = Duration::from_secs(10);
/// And so often how long somebody still has for whom the clock stands still. The pages count it down themselves.
const AWAY_AGAIN: Duration = Duration::from_secs(5);
/// For so long the match is still there when it is over, for those whose line has just broken off.
const LINGERS: Duration = Duration::from_secs(60);
/// So long after its end the relay hears how it went, when all have their score, and as often again: its line may just have broken off.
const RECORDS: Duration = Duration::from_secs(1);
const RECORDS_AGAIN: Duration = Duration::from_secs(10);
/// With nobody there it ends after so long: a house may have no line for a while, or no power.
pub const ALONE: Duration = Duration::from_secs(1800);
/// Lines of chat at once, and seconds until there is one more
const LINES: f64 = 5.0;
const LINE: f64 = 2.0;
/// So often the relay hears what the computers have.
const ARMIES: Duration = Duration::from_secs(5);
/// With a second machine beside it this one keeps its own state only so often, in seconds, and lets the other one make it: when both have ended, and only this one comes again, it has so much to play again and not the whole match.
const FETCHES: u32 = 120;
/// When the states of the second machine do not come, this one keeps one itself after so many seconds. To a page they never come, since they lie at the relay, and without its own the match could not go back.
const OWN: u32 = if cfg!(target_family = "wasm") { SAVES } else { 2 * FETCHES };
/// For so long it says what happens to a stream when the relay has asked for it.
const STREAMS: Duration = Duration::from_secs(10);
/// So many steps lie between two sums that the second machine compares. Each is of one share of the state (`Game::shareOf`): all of it at once takes as long as some steps, and the clock would stand still for it.
pub const SUMS: u32 = 10;
/// Seconds between two states that are kept
pub const SAVES: u32 = 60;
/// A page that plays and has none beside it: each goes to the relay, and who goes on from there has to play everything behind the last one again.
const SAVES_ALONE: u32 = if cfg!(target_family = "wasm") { 30 } else { SAVES };
/// So often in a second it is written down how far the match has come when nobody has ordered anything. The second machine takes the first one for dead when it hears nothing. Of a page the relay knows that without it, and keeps what is written.
const RAN: u32 = if cfg!(target_family = "wasm") { 5 } else { 30 };

/// Nobody looks at less than some of the map.
pub fn viewOf(View { x, y, across, up }: View) -> seen::View {
    seen::View { x: f64::from(x), y: f64::from(y), across: f64::from(across.max(50)), up: f64::from(up.max(50)) }
}
/// What the engine has to hear of somebody who is gone. `strength`: of the computer that plays for him
fn orderOf(then: Then, player: u8, strength: u32) -> Option<Message> {
    let (kind, word) = match then {
        Then::Computer => (MSG_TAKE_OVER, strength),
        Then::Lost => (GameMessage_Type::MSG_SELF_DESTRUCT, 0),
        Then::Allies => (GameMessage_Type::MSG_SELF_DESTRUCT, 1),
        Then::Stands => return None,
    };
    Some(Message { kind, player, arguments: vec![Argument([word, 0, 0, 0])] })
}
/// Letters a second and the bytes of each, by how many they are for: the heads of more than thirty a second cost more than they bring.
fn pace(people: usize) -> (u32, usize) {
    if people <= 16 { (30, 1200) } else { (15, 2400) }
}

#[derive(Clone, Copy, PartialEq)]
enum Phase {
    /// Those who are there see the map, and the clock waits for the others.
    Gathering {
        since: Instant,
    },
    Playing,
    Over {
        since: Instant,
    },
}
/// What the match knows of somebody, beside his line
struct Seat {
    /// His number in the engine
    player: Option<u8>,
    /// He watches, later than the match.
    isLate: bool,
    is: Is,
    viewer: Shared,
    /// His orders, each with the letter that he had: they count as soon as nobody writes a letter for him.
    given: Vec<(u32, Vec<u8>)>,
    hand: Hand,
    /// His orders have stopped the match too often: a computer plays for him to the end (faults.rs).
    isNotHeard: bool,
    /// The series of letters that the viewer is in
    series: u32,
    /// He gets none: `Becomes::Asleep`
    isAsleep: bool,
    asksPause: bool,
    lines: f64,
    linesAt: Instant,
}
impl Seat {
    /// `secret`: a number that no guest hears of (`seen::Settings`)
    fn new(player: Option<u8>, secret: u32) -> Seat {
        Seat {
            player,
            isLate: false,
            is: Is::Here,
            viewer: Shared::new(Viewer::new(player.map_or(Who::Watcher, Who::Player), secret, Limit::default())),
            given: Vec::new(),
            hand: Hand::new(Instant::now()),
            isNotHeard: false,
            series: 0,
            isAsleep: false,
            asksPause: false,
            lines: LINES,
            linesAt: Instant::now(),
        }
    }
}
/// For whoever begins in the middle of a match: he knows what his player has seen before.
pub fn newViewer(player: Option<u8>, secret: u32, door: &Door, world: &World) -> Viewer {
    let mut viewer = Viewer::new(player.map_or(Who::Watcher, Who::Player), secret, Limit::default());
    if let Some(player) = player {
        viewer.remember(&door.memories(world, player))
    }
    viewer
}
/// What those see who watch later
struct Later {
    late: Late,
    /// What the door has read since a while before `target`
    readings: Readings,
    /// The steps of the last reading that was wanted, and of the last whole one
    readAt: Option<u32>,
    wholeAt: Option<u32>,
    /// What the second machine has still to get of those before it came, and whether it has had a whole one since: with that it begins.
    gives: VecDeque<Reading>,
    hasBegun: bool,
    /// So many steps behind the match
    delay: u32,
    /// So far it shall come, and so far it has
    target: u32,
    step: u32,
    /// Since when they have seen the end
    overAt: Option<Instant>,
    /// What is told to all of them when it has come to this step
    news: VecDeque<(u32, Vec<u8>)>,
}
/// So many of the older readings go to the second machine with each new one: three minutes of them in less than half a minute.
const GIVES: usize = 8;
/// So many seconds lie between two readings that have everything in them: whoever goes on with them on another machine begins with one, and whoever has fallen behind goes on with one.
const WHOLE: u32 = 10;
impl Later {
    /// Whether the door's reading before this step is wanted, and as a whole one. While the match stands still one is enough.
    fn wants(&mut self, step: u32, steps: u32) -> Option<bool> {
        if self.readAt.replace(step) == Some(step) && self.wholeAt.is_some() {
            return None;
        }
        let isWhole = self.wholeAt.is_none_or(|at| step >= at + WHOLE * steps);
        if isWhole {
            self.wholeAt = Some(step)
        }
        Some(isWhole)
    }
}
pub struct Play {
    net: Net,
    ours: Ours,
    setup: Setup,
    game: Game,
    /// What was read of the engine last, for the letters that are being written and for the orders
    door: Arc<RwLock<Door>>,
    letters: Letters,
    people: People,
    seats: Vec<Seat>,
    log: Option<Log>,
    secret: u32,
    /// So many steps have run.
    step: u32,
    /// What of everybody stands in the log
    told: Vec<Option<Stand>>,
    orders: Vec<Message>,
    phase: Phase,
    /// The relay has ended it.
    isEnded: bool,
    next: Option<Next>,
    /// The host wants it to go on from this state. It lies here, or `wants`: the second machine has it, and sends it.
    back: Option<u32>,
    wants: Option<u32>,
    /// The states that the second machine has kept
    friendKeeps: Vec<u32>,
    /// The one of these that is on its way here, to be kept here too
    fetches: Option<u32>,
    /// When the second machine has last got something
    toldFriendAt: Instant,
    toldArmiesAt: Option<Instant>,
    /// Whether there is room for all steps, and with how many it shall go on
    load: Load,
    behind: Behind,
    nextRate: Option<u32>,
    /// A state is being written, the one before this step.
    saving: Option<(u32, JoinHandle<std::io::Result<()>>)>,
    pausedSince: Option<Instant>,
    /// So many pauses the host of a large match still has.
    pauses: u32,
    /// The letters of this beat could not begin yet.
    isDue: bool,
    /// For whom the clock waits, as all have been told it, and since when more than half are gone
    waits: Waits,
    waitsAt: Instant,
    mostSince: Option<Instant>,
    /// The rules for who is gone, when they have been asked last, and for whom the clock stands still, as all have been told it
    gone: Gone,
    sawAt: Instant,
    away: Vec<Away>,
    awayAt: Instant,
    /// A match that is over is played again: its entries, and whoever is here only watches.
    script: Option<VecDeque<Entry>>,
    aloneSince: Option<Instant>,
    later: Option<Later>,
    other: Option<String>,
    /// A war that does not end, for trials (start::keepAlive)
    isLasting: bool,
    /// When it has been asked last whether it leads
    askedAt: Instant,
    /// Who is out, by his slot, and since which step
    fell: BTreeMap<u8, u32>,
    /// How it ended, until the relay has been told, and what that was
    owes: Option<How>,
    record: Option<Record>,
    saidAt: Instant,
    /// Until then the relay wants to hear each second, for the window of a stream.
    streamsUntil: Option<Instant>,
    pub watch: Watch,
}
/// Why this machine plays no more
pub enum End {
    /// And perhaps the next one of the room has to begin already.
    Over(Option<Next>),
    /// The other machine has gone on with it.
    Led,
    /// The host has it go on from an earlier state.
    Back(Box<Leads>),
}
/// A match that goes on here
pub struct Leads {
    pub setup: Setup,
    pub game: Game,
    pub before: Before,
    pub log: Option<Log>,
}
/// Where a match is played
pub struct Place<'a> {
    /// Where it lies on the disk
    pub folder: &'a Path,
    /// Where the second machine is
    pub other: Option<String>,
    pub isLasting: bool,
    /// For a trial: computers go on leading the armies in whose places guests sit, who only look. In a match an army is his who has come.
    pub isLed: bool,
}
/// A match that another machine, or this program before it ended, has brought so far
#[derive(Default)]
pub struct Before {
    pub step: u32,
    pub stands: Vec<Stand>,
    /// Who was out already, by his slot, and since which step
    pub fell: BTreeMap<u8, u32>,
    /// It was saved, and begins on another day: these slots are of people who have not come, and all others are waited for as at the beginning of any match.
    pub absent: Option<Vec<u8>>,
    /// Its people are on the way from their own engines: the clock waits for more than half of them and no longer.
    pub isAlong: bool,
    /// What those who watch later have not seen yet
    pub readings: Readings,
}

impl Play {
    pub fn new(net: Net, ours: Ours, setup: Setup, mut game: Game, mut before: Option<Before>, log: Option<Log>, place: Place) -> Play {
        let now = Instant::now();
        let readings = before.as_mut().map_or_else(|| Readings::begin(setup.steps), |it| std::mem::take(&mut it.readings));
        let (letters, most) = pace(setup.seats.len());
        let bears = f64::from(letters) * (most + crate::flow::HEADS) as f64;
        let mut people = People::new(&setup.seats, bears);
        let secret = u32::from_le_bytes(crate::chance());
        let seat = |person: &Person| Seat::new(game.players.get(usize::from(person.slot)).copied().flatten(), secret);
        let mut seats: Vec<Seat> = people.all.iter().map(seat).collect();
        // It plays until whoever has its place is seen here.
        for (person, seat) in people.all.iter().zip(&mut seats) {
            if !place.isLed && game.isLed(usize::from(person.slot)) {
                seat.is = Is::Computer
            }
        }
        let mut orders = Vec::new();
        let absent = before.as_ref().and_then(|it| it.absent.as_deref()).unwrap_or_default();
        for (_, seat) in people.all.iter().zip(&mut seats).filter(|(person, seat)| absent.contains(&person.slot) && seat.is == Is::Here) {
            orders.extend(seat.player.and_then(|player| orderOf(Then::Computer, player, setup.strength)));
            seat.is = Is::Computer
        }
        let mut told = vec![None; seats.len()];
        let fell = before.as_ref().map_or_else(BTreeMap::new, |it| it.fell.clone());
        let isNew = before.is_none();
        let (step, gathers) = before.as_ref().map_or((0, true), |it| (it.step, it.absent.is_some() && !it.isAlong));
        for stand in before.into_iter().flat_map(|it| it.stands) {
            let who = usize::from(stand.who);
            let (Some(person), Some(seat)) = (people.all.get_mut(who), seats.get_mut(who)) else { continue };
            (person.life, person.heard, seat.is, told[who]) = (Some(stand.life), stand.heard, stand.is, Some(stand))
        }
        // What was written down of somebody while the clock stood still, and the other machine has gone before the next step.
        for (who, (person, seat)) in people.all.iter().zip(&seats).enumerate() {
            let Some(player) = seat.player.filter(|_| told[who].is_some() && !place.isLed) else { continue };
            let then = match seat.is {
                Is::Computer if !game.isLed(usize::from(person.slot)) => Then::Computer,
                Is::Out if !game.isDefeated(player) => Then::Lost,
                Is::Allies if !game.isDefeated(player) => Then::Allies,
                _ => continue,
            };
            orders.extend(orderOf(then, player, setup.strength))
        }
        // The first step makes what every map has from its beginning.
        if isNew {
            game.step(&[])
        } else {
            let all = crate::faults::notHeard(place.folder);
            for seat in seats.iter_mut().filter(|it| it.player.is_some_and(|player| all.contains(&player))) {
                println!(
                    "the player with the number {} has stopped this match by his orders more than once: a computer plays for him",
                    seat.player.unwrap_or_default()
                );
                seat.isNotHeard = true
            }
        }
        let mut door = Door::new(&mut game.world);
        door.outfits = Outfits::of(&setup.settings);
        door.look(&mut game.world);
        if !isNew {
            seats.iter_mut().for_each(|it| it.viewer = Shared::new(newViewer(it.player, secret, &door, &game.world)))
        }
        let door = Arc::new(RwLock::new(door));
        let letters = Letters::new(door.clone(), game.world.threads.count().div_ceil(2), net.waker()).expect("a thread for the letters");
        net.leads(true);
        let delay = setup.watchDelay * setup.steps;
        let later = (delay > 0).then(|| {
            let target = step.saturating_sub(delay);
            let late = Late::begin(game.world.threads.count().div_ceil(2));
            Later {
                late,
                readings,
                readAt: None,
                wholeAt: None,
                gives: VecDeque::new(),
                hasBegun: false,
                delay,
                target,
                step: target,
                overAt: None,
                news: VecDeque::new(),
            }
        });
        if later.is_some() {
            seats.iter_mut().filter(|it| it.player.is_none()).for_each(|it| it.isLate = true)
        }
        let isMine = |it: &&Person| it.slot != WATCHER;
        let usedUp = told.iter().zip(&setup.seats).map(|(told, seat)| told.map_or(seat.away, |it| it.away));
        let gone = Gone::new(setup.wait, people.all.iter().filter(isMine).count(), SMALL, usedUp, !isNew);
        let phase = if gathers { Phase::Gathering { since: now } } else { Phase::Playing };
        Play {
            watch: Watch::new(setup.steps, &net),
            fell,
            owes: None,
            record: None,
            saidAt: now,
            streamsUntil: None,
            net,
            ours,
            setup,
            game,
            letters,
            door,
            people,
            seats,
            log,
            secret,
            step,
            told,
            orders,
            phase,
            isEnded: false,
            next: None,
            back: None,
            wants: None,
            friendKeeps: Vec::new(),
            fetches: None,
            toldFriendAt: now,
            toldArmiesAt: None,
            load: Load::default(),
            behind: Behind::default(),
            nextRate: None,
            saving: None,
            pausedSince: None,
            pauses: PAUSES,
            isDue: false,
            waits: Waits::default(),
            waitsAt: now,
            mostSince: None,
            gone,
            sawAt: now,
            away: Vec::new(),
            awayAt: now,
            script: None,
            aloneSince: None,
            later,
            other: place.other,
            isLasting: place.isLasting,
            askedAt: now,
        }
    }

    /// A match of the past goes as it went, out of what was written down of it: whoever comes only watches.
    pub fn again(mut self, script: Vec<Entry>) -> Play {
        self.seats.iter_mut().for_each(|it| it.player = None);
        self.script = Some(script.into());
        self
    }
    /// Until it is over, or the other machine leads. Gives back the line, for the next match.
    pub fn run(mut self) -> (Net, Ours, End) {
        let period = Duration::from_secs_f64(1.0 / f64::from(self.setup.steps));
        let mut next = Instant::now();
        loop {
            loop {
                let left = next.saturating_duration_since(Instant::now());
                match if left.is_zero() { self.net.events.try_recv().map_err(|_| RecvTimeoutError::Timeout) } else { self.net.events.recv_timeout(left) } {
                    Ok(event) => {
                        let began = Instant::now();
                        self.hear(event);
                        self.watch.waited(Part::Hears, began)
                    }
                    Err(_) => break,
                }
            }
            let (began, before) = (Instant::now(), self.step);
            let goes = self.seeWhoIsHere(began);
            self.watch.waited(Part::Orders, began);
            if goes {
                self.advance()
            } else if self.toldFriendAt.elapsed() > Duration::from_secs(1) {
                // The clock stands still, and this machine does not.
                self.toldFriendAt = began;
                let stands = self.changed();
                if stands.is_empty() {
                    self.ours.send(&self.net, &Entry::Ran(self.step).write())
                } else {
                    self.write(&Entry::Stands { step: self.step, stands })
                }
            }
            let ran = Instant::now();
            // As many in a second with thirty steps as with sixty
            self.ours.goOnGiving(&self.net, self.setup.steps / self.game.rate());
            self.letters(goes, ran);
            self.lateLetters(ran);
            // The clock goes on by as much as the step has counted, which is two when there are half as many.
            let counted = self.step - before;
            if goes && let Some(rate) = self.load.made(self.game.rate(), self.setup.steps, ran - began, ran.elapsed()) {
                self.nextRate = Some(rate)
            }
            self.watch.step(counted, self.game.rate(), began, ran, &self.net);
            // Also when a computer plays for each of them already, so that the clock goes again: they may all have gone on at the other machine.
            if (!goes || self.aloneSince.is_some()) && self.hasLostThem() {
                self.watch.say("the other machine leads now");
                (0..self.people.all.len()).for_each(|who| self.people.end(&self.net, who, Closed::Later));
                return (self.net, self.ours, End::Led);
            }
            if let Phase::Over { since } = self.phase
                && since.elapsed() > LINGERS
                && self.later.as_ref().is_none_or(|it| {
                    it.overAt.is_some_and(|at| at.elapsed() > LINGERS) || since.elapsed() > LINGERS * 3 + Duration::from_secs(u64::from(self.setup.watchDelay))
                })
            {
                break;
            }
            if let Phase::Over { since } = self.phase
                && since.elapsed() > RECORDS
                && (self.owes.is_some() || self.saidAt.elapsed() > RECORDS_AGAIN)
            {
                self.sayRecord()
            }
            if let Some(step) = self.back.take() {
                match self.goesBack(step) {
                    Ok(Some(before)) => {
                        let leads = Leads { setup: self.setup, game: self.game, before, log: self.log };
                        return (self.net, self.ours, End::Back(Box::new(leads)));
                    }
                    Ok(None) => self.watch.say("there is no such state to go back to"),
                    Err(error) => self.watch.say(&format!("it cannot go back: {error}")),
                }
            }
            if self.isEnded {
                break;
            }
            if self.aloneSince.is_some_and(|since| since.elapsed() > ALONE) {
                if self.phase == Phase::Playing {
                    self.owes = Some(How::Left)
                }
                break;
            }
            let here = self.people.all.iter().filter(|it| it.isHere()).count() as u32;
            let isOver = matches!(self.phase, Phase::Over { .. });
            let steps = self.setup.steps;
            let back = self.step.checked_sub(60 * steps).and_then(|step| self.stateBefore(step)).map_or(0, |step| step / steps);
            if self.toldArmiesAt.is_none_or(|at| at.elapsed() > ARMIES) && !isOver {
                self.toldArmiesAt = Some(Instant::now());
                let all: Vec<_> = self.game.armies().into_iter().filter(|it| self.nameOf(usize::from(it.slot)).is_none()).collect();
                self.ours.armies(&self.net, &self.setup.name, &all)
            }
            self.ours.tell(&self.net, Stands { of: self.setup.name.clone(), seconds: self.step / steps, here, isOver, back: if isOver { 0 } else { back } });
            next += period * counted.max(1);
            let late = Instant::now().saturating_duration_since(next);
            let lost = if late > BEHIND { late } else { Duration::ZERO };
            next += lost;
            if goes && self.behind.round(f64::from(counted) / f64::from(steps), lost.as_secs_f64()) && self.game.rate() == FEW {
                self.watch.say("this machine is too slow for the match");
                // A page that has played it along may be quicker.
                #[cfg(target_family = "wasm")]
                page::say("slow", &[])
            }
        }
        self.finishSaving();
        if self.owes.is_some() {
            self.sayRecord()
        }
        self.write(&Entry::End);
        for who in 0..self.people.all.len() {
            self.people.end(&self.net, who, Closed::Over)
        }
        (self.net, self.ours, End::Over(self.next))
    }
    /// More than half of them are gone at once: have they gone to the other machine, because nothing came through from here?
    fn hasLostThem(&mut self) -> bool {
        let Some(other) = self.other.as_ref().filter(|_| self.phase == Phase::Playing && self.askedAt.elapsed() > Duration::from_secs(1)) else { return false };
        let leads = crate::stand::leads(other);
        self.askedAt = Instant::now();
        leads
    }

    pub fn hear(&mut self, event: Event) {
        let event = match self.ours.hear(&self.net, event) {
            Heard::Nothing => return,
            Heard::Friend(link) => return self.friend(link),
            Heard::OfFriend(bytes) => return self.ofFriend(bytes),
            Heard::Wish(wish) => return self.wish(wish),
            Heard::Other(Event::Woken) => return self.sendLetters(),
            Heard::Other(event) => event,
        };
        for said in self.people.hear(&self.net, event, true) {
            match said {
                Said::Came { who, isNew } => self.came(who, isNew),
                Said::Block { who, block } => self.block(who, block),
            }
        }
    }
    /// The second machine gets the whole match.
    fn friend(&mut self, link: Number) {
        self.friendKeeps.clear();
        self.fetches = None;
        let mut all = vec![(link, Entry::Begin(self.setup.clone()).write())];
        if self.step > 0 {
            all.push((link, self.now().write()));
            all.extend(self.fell.iter().map(|(slot, step)| (link, Entry::Fell { step: *step, slot: *slot }.write())))
        }
        self.net.send(all);
        if let Some(later) = &mut self.later {
            // The next one has everything in it.
            (later.wholeAt, later.hasBegun, later.gives) = (None, false, later.readings.all())
        }
        self.watch.say("the second machine is here")
    }
    fn now(&self) -> Entry {
        Entry::State { step: self.step, rate: self.game.rate(), stands: self.told.iter().flatten().copied().collect(), bytes: self.game.state() }
    }
    fn ofFriend(&mut self, bytes: Vec<u8>) {
        // A state is large, and is not taken apart here.
        if let Some(step) = Entry::stepOfState(&bytes) {
            if self.wants.take_if(|it| *it == step).is_some() {
                let isKept = self.log.as_mut().map(|log| log.keep(step, &bytes));
                self.back = isKept.is_some_and(|it| it.is_ok()).then_some(step)
            } else if self.fetches.take_if(|it| *it == step).is_some() {
                self.writes(step, bytes)
            }
        } else if let Ok(Entry::Wants(NOW)) = Entry::read(&bytes) {
            self.watch.say("the second machine has fallen behind, and gets the state of now");
            self.ours.send(&self.net, &self.now().write())
        } else if let Ok(Entry::Kept(step)) = Entry::read(&bytes) {
            // It keeps four, and says of each only that it is there.
            self.friendKeeps.push(step);
            let many = self.friendKeeps.len();
            self.friendKeeps.drain(..many.saturating_sub(4));
            let own = self.log.as_ref().and_then(|log| log.stateBefore(u32::MAX)).unwrap_or(0);
            if step >= own + FETCHES * self.setup.steps && self.wants.is_none() {
                self.fetches = Some(step);
                self.ours.send(&self.net, &Entry::Wants(step).write())
            }
        }
    }
    /// Beside the match
    fn writes(&mut self, step: u32, entry: Vec<u8>) {
        let Some(folder) = self.log.as_ref().filter(|_| self.saving.is_none()).map(|log| log.folder().to_path_buf()) else { return };
        let writes = Builder::new().name("writes a state".into()).spawn(move || {
            threads::stand_behind();
            Log::writeState(&folder, step, &entry)
        });
        self.saving = writes.ok().map(|it| (step, it))
    }
    /// The last state that is not behind this step: here, or with the second machine
    fn stateBefore(&self, step: u32) -> Option<u32> {
        let theirs = self.friendKeeps.iter().copied().filter(|it| *it <= step && self.ours.hasFriends()).max();
        self.log.as_ref()?.stateBefore(step).max(theirs)
    }
    fn wish(&mut self, wish: Wish) {
        match wish {
            Wish::End { of } if of == self.setup.name => self.isEnded = true,
            Wish::Over { of } if of == self.setup.name && self.phase == Phase::Playing => self.ends(),
            Wish::Back { of, seconds } if of == self.setup.name && self.phase == Phase::Playing => {
                let end = seconds.saturating_add(1).saturating_mul(self.setup.steps) - 1;
                let Some(step) = self.stateBefore(end) else { return };
                if self.log.as_ref().is_some_and(|log| log.stateBefore(step) == Some(step)) {
                    self.back = Some(step)
                } else {
                    self.wants = Some(step);
                    self.ours.send(&self.net, &Entry::Wants(step).write())
                }
            }
            Wish::Host { of, ticket } if of == self.setup.name => self.setup.host = ticket,
            Wish::Name { of, ticket, name } if of == self.setup.name => {
                let Some(who) = self.setup.rename(&ticket, &name) else { return };
                let seat = self.setup.seats[who].clone();
                if seat.slot != WATCHER {
                    self.tellAll(&News::Name { slot: seat.slot, name: &name })
                }
                self.write(&Entry::Name(seat))
            }
            // Who still looks at the end of this one is told that it is over, and comes to the next. A program that has ended meanwhile may not know that it was over.
            Wish::Begin(next) if matches!(self.phase, Phase::Over { .. }) || self.setup.isBefore(&next.setup) => (self.isEnded, self.next) = (true, Some(next)),
            Wish::Order { of, slot, bytes } if of == self.setup.name => {
                let order = self.game.players.get(usize::from(slot)).copied().flatten().and_then(|player| orders::fromBytes(&self.game.rules, player, &bytes));
                self.orders.extend(order)
            }
            // Another process of the relay has not heard yet that one is played here. Said twice it is the same one.
            Wish::Begin(next) if next.setup.name != self.setup.name => self.ours.busy(&self.net, &next.setup.name),
            Wish::Along { of, .. } if of != self.setup.name => self.ours.busy(&self.net, &of),
            Wish::Save { of } if of == self.setup.name && self.phase == Phase::Playing => {
                let bytes = crate::log::forAnotherDay(&self.setup, self.step, self.game.rate(), self.game.state());
                self.ours.give(&of, self.step / self.setup.steps, crate::log::withFallen(bytes, &self.fell))
            }
            Wish::Seat { of, ticket, name } if of == self.setup.name => self.sit(setup::Seat { ticket, slot: WATCHER, name, away: 0 }),
            Wish::Sit { of, ticket, name, slot } if of == self.setup.name => {
                let isFree = self.game.isComputers(usize::from(slot)) && self.nameOf(usize::from(slot)).is_none();
                self.sit(setup::Seat { ticket, slot: if isFree { slot } else { WATCHER }, name, away: 0 })
            }
            Wish::Again { of, was, ticket } if of == self.setup.name => {
                // It is said more than once.
                let Some(who) = self.setup.again(&was, ticket) else { return };
                self.write(&Entry::Again { was, ticket });
                self.people.again(&self.net, who, ticket)
            }
            Wish::Stream { of, wantsGround } if of == self.setup.name => {
                self.streamsUntil = Some(Instant::now() + STREAMS);
                if wantsGround {
                    self.ours.ground(&self.net, &of, &self.game.ground)
                }
            }
            Wish::Unseat { of, ticket } if of == self.setup.name => {
                self.write(&Entry::Unseat(ticket));
                if let Some(who) = self.setup.unseat(&ticket) {
                    self.people.unseat(&self.net, who)
                }
            }
            _ => {}
        }
    }
    /// Somebody more who watches, or has the army of a computer from now on. The same ticket twice is the same person.
    fn sit(&mut self, seat: setup::Seat) {
        self.write(&Entry::Seat(seat.clone()));
        let Some(who) = self.setup.sit(seat) else { return };
        self.people.sit(who, &self.setup.seats[who]);
        self.gone.sits(who);
        let isLate = self.later.is_some();
        let (slot, name) = (self.setup.seats[who].slot, self.setup.seats[who].name.clone());
        let player = self.game.players.get(usize::from(slot)).copied().flatten();
        let series = self.people.all[who].series;
        let own = if player.is_some() {
            // The computer goes on until he sees what is his.
            let viewer = Shared::new(
                self.door
                    .read()
                    .map_or_else(|_| Viewer::new(Who::Watcher, self.secret, Limit::default()), |door| newViewer(player, self.secret, &door, &self.game.world)),
            );
            Seat { is: Is::Computer, series, viewer, ..Seat::new(player, self.secret) }
        } else {
            Seat { isLate, series, ..Seat::new(None, self.secret) }
        };
        if who < self.seats.len() {
            (self.seats[who], self.told[who]) = (own, None)
        } else {
            self.seats.push(own);
            self.told.push(None)
        }
        if player.is_some() {
            self.tellAll(&News::Name { slot, name: &name });
            self.tellAll(&News::Seat { slot, is: Is::Computer })
        }
    }
    fn write(&mut self, entry: &Entry) {
        let bytes = entry.write();
        self.ours.send(&self.net, &bytes);
        if let Some(log) = &mut self.log
            && let Err(error) = log.add(&bytes)
        {
            self.watch.say(&format!("this match is no longer written down: {error}"));
            self.log = None
        }
    }

    fn came(&mut self, who: usize, isNew: bool) {
        if !isNew {
            return;
        }
        let names: Vec<Option<String>> = (0..self.game.players.len()).map(|slot| self.nameOf(slot)).collect();
        // Whoever has lost watches from then on.
        let slot = if self.seats[who].player.is_some() { self.people.all[who].slot } else { WATCHER };
        let players = self.game.playersFor(&self.setup.settings, (slot != WATCHER).then_some(usize::from(slot)), &names);
        let (letters, _) = pace(self.seats.len());
        let settings = self.setup.openSettings();
        let setup = News::Setup {
            number: self.setup.number,
            me: slot,
            steps: self.setup.steps,
            letters,
            settings: &settings,
            players: &players,
            ground: self.ground(),
        };
        let isLate = self.seats[who].isLate;
        let outAt = self.outAt();
        let person = &mut self.people.all[who];
        // Whoever has lost in the last moment before the other program went watches from now on.
        person.tellSetup(&setup, person.goesOn && self.seats[who].is != Is::Out);
        // His own army's: that of others is told at the end.
        if self.seats[who].is == Is::Out
            && let Some(score) = self.game.scores(&outAt).iter().find(|it| it.slot == person.slot)
        {
            person.tell(&News::Score(score))
        }
        if isLate {
            // What is told at a step that they have all passed nobody tells once more.
            if self.later.as_ref().is_some_and(|it| it.overAt.is_some()) {
                self.tellScore(who)
            }
            return;
        }
        // A page that has been here before knows who was gone then, and has to hear that he is back.
        let knows = person.hasHeard();
        for (seat, other) in self.seats.iter().zip(&self.setup.seats) {
            if other.slot != WATCHER && (knows || seat.is != Is::Here) {
                person.tell(&News::Seat { slot: other.slot, is: seat.is })
            }
        }
        if let Some(since) = self.pausedSince {
            let name = if self.isLarge() { self.host().map_or("", |who| &self.setup.seats[who].name) } else { "" };
            let seconds = if self.isLarge() { LONGEST_PAUSE.saturating_sub(since.elapsed()).as_secs() as u32 } else { 0 };
            self.people.all[who].tell(&News::Pause { is: true, name, seconds })
        }
        if self.waits.why != Why::Nobody {
            self.people.all[who].tell(&News::Waits(&self.waits))
        }
        if !self.away.is_empty() {
            self.awayAt = Instant::now() - AWAY_AGAIN
        }
        if let Phase::Over { .. } = self.phase {
            self.tellScore(who)
        }
    }
    fn tellScore(&mut self, who: usize) {
        let news = News::Over { seconds: self.step / self.setup.steps, scores: &self.game.scores(&self.outAt()) };
        self.people.all[who].tell(&news)
    }
    fn ground(&self) -> Ground {
        let door = self.door.read().expect("nobody breaks off while he changes it");
        let world = &door.world;
        Ground { across: world.across as u32, wide: world.cellsWide, high: world.cellsHigh }
    }
    fn nameOf(&self, slot: usize) -> Option<String> {
        self.setup.seats.iter().find(|it| usize::from(it.slot) == slot).map(|it| it.name.clone())
    }
    fn tellAll(&mut self, news: &News) {
        let all = self.people.all.iter_mut().zip(&self.seats);
        all.filter(|(person, seat)| person.life.is_some() && !seat.isLate).for_each(|(person, _)| person.tell(news));
        self.tellLater(news)
    }
    fn tellLater(&mut self, news: &News) {
        if let Some(later) = &mut self.later {
            later.news.push_back((self.step, news.write()))
        }
    }
    /// He has lost, and sees from now on what those see who watch.
    fn looksOn(&mut self, who: usize) {
        let isLate = self.later.is_some();
        let (lines, linesAt) = (self.seats[who].lines, self.seats[who].linesAt);
        self.seats[who] = Seat { isLate, lines, linesAt, is: Is::Out, ..Seat::new(None, self.secret) };
        if self.people.all[who].life.is_some() {
            self.people.all[who].restart();
            self.came(who, true)
        }
    }
    fn becomes(&mut self, who: usize, is: Is) {
        if self.seats[who].is == is {
            return;
        }
        self.seats[who].is = is;
        let slot = self.people.all[who].slot;
        if slot != WATCHER {
            self.tellAll(&News::Seat { slot, is })
        }
    }
    fn block(&mut self, who: usize, block: UpBlock) {
        match block {
            UpBlock::Order { series, letter, bytes } => {
                // Of letters that are over the names mean nobody any more.
                let seat = &mut self.seats[who];
                if seat.is == Is::Here && !seat.isNotHeard && series == seat.series {
                    seat.given.push((letter, bytes))
                }
            }
            UpBlock::Chat { isForAllies, text } => self.chat(who, isForAllies, &text),
            UpBlock::Pause(is) => self.seats[who].asksPause = is && (self.seats[who].player.is_some() || self.host() == Some(who)),
            UpBlock::Without(slot) => {
                if let Some(other) = self.people.all.iter().position(|it| it.slot == slot).filter(|_| slot != WATCHER && self.plays(who)) {
                    self.gone.votes(who, other)
                }
            }
            UpBlock::Leave => {
                self.people.all[who].hasLeft = true;
                self.people.end(&self.net, who, Closed::Over)
            }
        }
    }
    fn plays(&self, who: usize) -> bool {
        self.seats[who].player.is_some_and(|player| !self.game.isDefeated(player)) && !matches!(self.phase, Phase::Over { .. })
    }
    /// What somebody says who watches or has lost is not heard by those who still play.
    fn chat(&mut self, who: usize, isForAllies: bool, text: &str) {
        let now = Instant::now();
        let seat = &mut self.seats[who];
        seat.lines += now.duration_since(seat.linesAt).as_secs_f64() / LINE;
        seat.linesAt = now;
        if seat.lines > LINES {
            seat.lines = LINES
        }
        let text: String = text.chars().filter(|it| !it.is_control()).collect();
        if seat.lines < 1.0 || text.trim().is_empty() {
            return;
        }
        seat.lines -= 1.0;
        let (slot, own, isPlaying) = (self.people.all[who].slot, self.seats[who].player, self.plays(who));
        let list = self.game.world.the::<object::PlayerList>();
        let isAlly = |other: Option<u8>| own.zip(other).is_some_and(|(own, other)| list.getRelationship(own, other) == enums::Relationship::ALLIES);
        let hears =
            |other: usize| !(isPlaying && self.seats[other].isLate) && (!isForAllies || isAlly(self.seats[other].player)) && (isPlaying || !self.plays(other));
        let all: Vec<usize> = (0..self.seats.len()).filter(|other| *other == who || self.people.all[*other].life.is_some() && hears(*other)).collect();
        let name = if slot == WATCHER { self.setup.seats[who].name.clone() } else { String::new() };
        let news = News::Chat { slot, name: &name, isForAllies, text: &text };
        all.into_iter().for_each(|other| self.people.all[other].tell(&news));
        if isPlaying && !isForAllies {
            self.tellLater(&news)
        }
    }

    /// None: he does not play, or not any more.
    fn seeWhoThatIs(&mut self, who: usize, now: Instant, isPlaying: bool) -> Option<One> {
        let (person, seat) = (&mut self.people.all[who], &mut self.seats[who]);
        let isReady = person.sees() && !seat.isNotHeard;
        if isReady {
            person.goneAt = now
        }
        // Also whoever is here and sees nothing: his page stands still, or is being loaded again.
        let away = now.duration_since(person.goneAt);
        let Some(player) = seat.player else {
            if person.slot == WATCHER {
                seat.is = if person.isHere() { Is::Here } else { Is::Gone }
            }
            return None;
        };
        // Nobody waits for whoever has gone for good.
        let (is, isForGood, isNotHeard) = (seat.is, person.hasLeft || seat.isNotHeard, seat.isNotHeard);
        if self.game.isDefeated(player) {
            self.becomes(who, Is::Out);
            self.looksOn(who);
            return None;
        }
        if isForGood && isPlaying {
            self.goes(who, player, if isNotHeard { Then::Computer } else { self.setup.wait.then })
        } else if isReady && !isPlaying {
            self.isBack(who, player)
        } else if is == Is::Here && isPlaying && away > STUMBLES {
            self.becomes(who, Is::Gone)
        } else if is == Is::Gone && isReady {
            self.becomes(who, Is::Here)
        }
        let is = self.seats[who].is;
        (!isForGood && !matches!(is, Is::Out | Is::Allies)).then_some(One { is, isReady, away })
    }
    /// Who is there, what becomes of whoever is gone for too long, and whether the clock goes.
    fn seeWhoIsHere(&mut self, now: Instant) -> bool {
        let isPlaying = self.phase == Phase::Playing;
        let passed = now.duration_since(std::mem::replace(&mut self.sawAt, now));
        let mut all: Vec<Option<One>> = (0..self.seats.len()).map(|who| self.seeWhoThatIs(who, now, isPlaying)).collect();
        if self.people.all.iter().any(Person::isHere) {
            self.aloneSince = None
        } else {
            self.aloneSince.get_or_insert(now);
        }
        if isPlaying {
            let isWatched = self.people.all.iter().zip(&self.seats).any(|(person, seat)| seat.player.is_none() && person.isHere());
            let (here, counted) = self.count(&all);
            let round = Round { passed: passed.min(BEHIND), isPaused: self.pausedSince.is_some(), isMost: self.isLarge() && here * 2 < counted, isWatched };
            for (who, verdict) in self.gone.round(round, &all) {
                let Some(player) = self.seats[who].player else { continue };
                match verdict {
                    Verdict::Back => self.isBack(who, player),
                    Verdict::LetGo(then) | Verdict::Lost(then) => self.goes(who, player, then),
                }
                if let Verdict::Lost(_) = verdict {
                    all[who] = None
                }
            }
        }
        let (here, counted) = self.count(&all);
        match self.phase {
            Phase::Gathering { since } => {
                let left = Duration::from_secs(u64::from(self.setup.gathering)).saturating_sub(now.duration_since(since));
                if here < counted && !left.is_zero() || here == 0 && counted > 0 {
                    self.tellWhoIsMissing(now, left);
                    return false;
                }
                self.tellWaits(now, Waits::default());
                // Whoever is not there yet has his time from now on.
                self.people.all.iter_mut().for_each(|it| it.goneAt = now);
                self.watch.say(&format!("the match begins with {here} of {counted}"));
                self.phase = Phase::Playing
            }
            Phase::Over { .. } => return false,
            Phase::Playing => {}
        }
        // Not one is gone but the line of nearly all: then they are all waited for.
        if self.isLarge() && here * 2 < counted || self.aloneSince.is_some() && counted > 0 {
            // When the match has only changed machines they are all back within a second.
            if now.duration_since(*self.mostSince.get_or_insert(now)) > STUMBLES {
                self.tellWaits(now, Waits { why: Why::Most, ..Default::default() })
            }
            return false;
        }
        self.mostSince = None;
        self.tellWaits(now, Waits::default());
        // A match of the past stands still while nobody looks.
        if self.script.is_some() && self.aloneSince.is_some() {
            return false;
        }
        let isPaused = if self.isLarge() { self.isPausedByHost(now) } else { self.isPaused(now) };
        let isWaiting = self.waitsForSomebody(now, here);
        !isPaused && !isWaiting
    }
    /// How many of those are here whose army is theirs
    fn count(&self, all: &[Option<One>]) -> (usize, usize) {
        let own = all.iter().zip(&self.seats).filter(|(_, seat)| !matches!(seat.is, Is::Computer | Is::Stands)).filter_map(|(one, _)| one.as_ref());
        own.fold((0, 0), |(here, counted), one| (here + usize::from(one.isReady), counted + 1))
    }
    /// His army is in other hands, for good or until he is back.
    fn goes(&mut self, who: usize, player: u8, then: Then) {
        let is = match then {
            Then::Computer => Is::Computer,
            Then::Stands => Is::Stands,
            Then::Lost => Is::Out,
            Then::Allies => Is::Allies,
        };
        let was = self.seats[who].is;
        // Whoever has lost in this step or the one before is out before the engine says so.
        if was == is || matches!(was, Is::Out | Is::Allies) {
            return;
        }
        self.orders.extend(orderOf(then, player, self.setup.strength));
        self.seats[who].given.clear();
        self.becomes(who, is)
    }
    fn isBack(&mut self, who: usize, player: u8) {
        match self.seats[who].is {
            Is::Computer => self.orders.push(Message { kind: MSG_HAND_BACK, player, arguments: vec![Argument([self.setup.strength, 0, 0, 0])] }),
            Is::Gone | Is::Stands => {}
            Is::Here | Is::Out | Is::Allies => return,
        }
        self.becomes(who, Is::Here)
    }
    /// Where few play the clock stands still for whoever is gone, and all see for whom, and how long yet.
    fn waitsForSomebody(&mut self, now: Instant, here: usize) -> bool {
        let of = |(who, seconds, votes): (usize, u32, u32)| Away { slot: self.people.all[who].slot, isHere: self.people.all[who].isHere(), seconds, votes };
        let all: Vec<Away> = self.gone.waited().into_iter().map(of).collect();
        let isSame = all.len() == self.away.len() && all.iter().zip(&self.away).all(|(it, was)| Away { seconds: 0, ..*it } == Away { seconds: 0, ..*was });
        if !isSame || !all.is_empty() && now.duration_since(self.awayAt) > AWAY_AGAIN {
            self.tellAll(&News::Away { all: &all, others: here as u32 });
            self.awayAt = now
        }
        self.away = all;
        !self.away.is_empty()
    }
    /// At the beginning: the first one who is not there yet, and how many others.
    fn tellWhoIsMissing(&mut self, now: Instant, left: Duration) {
        let isMissing = |who: &usize| self.seats[*who].player.is_some() && !self.people.all[*who].sees();
        let mut missing = (0..self.seats.len()).filter(isMissing);
        let Some(first) = missing.next() else { return };
        let waits = Waits { why: Why::Loading, name: self.setup.seats[first].name.clone(), more: missing.count() as u32, seconds: left.as_secs() as u32 };
        self.tellWaits(now, waits)
    }
    /// When it is another one, and now and then how long it still lasts.
    fn tellWaits(&mut self, now: Instant, waits: Waits) {
        let isSame = Waits { seconds: 0, ..waits.clone() } == Waits { seconds: 0, ..self.waits.clone() };
        if isSame && (waits.why != Why::Loading || now.duration_since(self.waitsAt) < WAITS_AGAIN) {
            return;
        }
        (self.waits, self.waitsAt) = (waits.clone(), now);
        self.tellAll(&News::Waits(&waits))
    }
    /// So many people play that they never all ask for a pause.
    fn isLarge(&self) -> bool {
        self.setup.seats.iter().filter(|it| it.slot != WATCHER).count() > SMALL
    }
    /// Where the host of the room sits
    fn host(&self) -> Option<usize> {
        self.setup.find(&self.setup.host)
    }
    /// The host of a large match has a pause when he asks for it, until he takes it back, for three minutes at most, and not often.
    fn isPausedByHost(&mut self, now: Instant) -> bool {
        let host = self.host().filter(|who| self.seats[*who].asksPause);
        match (self.pausedSince, host) {
            (None, Some(who)) if self.pauses > 0 => {
                (self.pausedSince, self.pauses) = (Some(now), self.pauses - 1);
                let name = self.setup.seats[who].name.clone();
                self.tellAll(&News::Pause { is: true, name: &name, seconds: LONGEST_PAUSE.as_secs() as u32 })
            }
            // He has none left, and his page has to know that it goes on.
            (None, Some(who)) => {
                self.seats[who].asksPause = false;
                self.people.all[who].tell(&News::Pause { is: false, name: "", seconds: 0 })
            }
            (Some(since), host) if host.is_none() || now.duration_since(since) > LONGEST_PAUSE => {
                self.pausedSince = None;
                self.seats.iter_mut().for_each(|it| it.asksPause = false);
                self.tellAll(&News::Pause { is: false, name: "", seconds: 0 })
            }
            _ => {}
        }
        self.pausedSince.is_some()
    }
    /// When all who are here ask for it, and until all have taken it back or half a minute after the first one has.
    fn isPaused(&mut self, now: Instant) -> bool {
        let asks: Vec<bool> = self.seats.iter().filter(|it| it.is == Is::Here && it.player.is_some()).map(|it| it.asksPause).collect();
        let (all, any) = (asks.iter().all(|it| *it) && !asks.is_empty(), asks.contains(&true));
        match self.pausedSince {
            None if all => {
                self.pausedSince = Some(now);
                self.tellAll(&News::Pause { is: true, name: "", seconds: 0 })
            }
            // As long as all ask for it its time does not run.
            Some(_) if all => self.pausedSince = Some(now),
            Some(since) if !any || now.duration_since(since) > PAUSE_ENDS => {
                self.pausedSince = None;
                self.seats.iter_mut().for_each(|it| it.asksPause = false);
                self.tellAll(&News::Pause { is: false, name: "", seconds: 0 })
            }
            _ => {}
        }
        self.pausedSince.is_some()
    }

    fn advance(&mut self) {
        let (step, began) = (self.step, Instant::now());
        let hasFriends = self.ours.hasFriends();
        if step.is_multiple_of(SUMS) && hasFriends {
            let sum = self.game.shareOf(step / SUMS);
            self.write(&Entry::Sum { step, sum })
        }
        self.seeWhatIsSaved();
        // The second machine does it where there is one, as long as its states come here, and the clock here waits for nothing.
        if step.is_multiple_of(SAVES_ALONE * self.setup.steps)
            && step > 0
            && self.log.as_ref().is_some_and(|log| !hasFriends || log.stateBefore(step).unwrap_or(0) + OWN * self.setup.steps < step)
        {
            self.save()
        }
        // At a moment that both can count in.
        if let Some(rate) = self.nextRate.take_if(|_| step.is_multiple_of(4)) {
            self.changeRate(rate)
        }
        self.watch.waited(Part::Keeps, began);
        let began = Instant::now();
        let mut orders = std::mem::take(&mut self.orders);
        if self.isLasting && step.is_multiple_of(self.setup.steps) {
            orders.push(crate::hours::order(start::KEEP_ALIVE))
        }
        if let Some(script) = &mut self.script {
            while script.front().is_some_and(|it| it.step().is_none_or(|it| it <= step)) {
                match script.pop_front() {
                    Some(Entry::Step { orders: all, step: at, .. }) if at == step => orders.extend(all),
                    Some(Entry::Rate { step: at, rate }) if at == step => self.game.goOnWith(rate),
                    _ => {}
                }
            }
            if script.is_empty() {
                self.ends()
            }
        }
        let now = Instant::now();
        // When somebody is at work on what was read, or on the letter of one of them, his orders come in the next step.
        if let Ok(door) = self.door.try_read() {
            for seat in &mut self.seats {
                let Some(mut viewer) = seat.viewer.ifFree() else { continue };
                seat.given.drain(..).for_each(|(letter, bytes)| viewer.order(&door, &self.game.rules, letter as i32, &bytes));
                let Some(player) = seat.player else { continue };
                let his = viewer.due(&door).into_iter().filter(|it| it.player == player && it.kind.0 < FIRST_OF_OURS);
                orders.extend(seat.hand.gives(his, self.game.chosen(player), now))
            }
        }
        let stands = self.changed();
        if !orders.is_empty() || !stands.is_empty() {
            self.write(&Entry::Step { step, stands, orders: orders.clone() })
        } else if step.is_multiple_of(self.setup.steps / RAN) {
            self.write(&Entry::Ran(step))
        }
        self.watch.waited(Part::Orders, began);
        let began = Instant::now();
        crate::faults::step(&mut self.game, self.log.as_ref().map(Log::folder), step, &orders);
        self.watch.waited(Part::Rules, began);
        self.step += self.setup.steps / self.game.rate();
        let second = self.game.second.take().filter(|_| self.streamsUntil.is_some_and(|until| until > now));
        if let Some(second) = second {
            let names: Vec<_> = self.setup.seats.iter().filter(|it| it.slot != WATCHER).map(|it| (it.slot, it.name.clone())).collect();
            self.ours.second(&self.net, &self.setup.name, &names, &second)
        }
        self.noteFallen(step);
        if self.game.isOver() && self.phase == Phase::Playing {
            self.ends()
        }
    }
    /// When this machine cannot make all steps they are half as many for everybody, and on the second machine from the same one on. A match of the past has its own.
    fn changeRate(&mut self, rate: u32) {
        if self.script.is_some() {
            return;
        }
        self.write(&Entry::Rate { step: self.step, rate });
        let began = Instant::now();
        self.game.goOnWith(rate);
        self.watch.say(&format!(
            "{rate} steps a second from second {} on, and as fast as before. To change it took {:.0} ms",
            self.step / self.setup.steps,
            began.elapsed().as_secs_f64() * 1000.0
        ))
    }
    /// Somebody has won, or the host ends it.
    fn ends(&mut self) {
        self.phase = Phase::Over { since: Instant::now() };
        self.watch.say("the match is over");
        let scores = self.game.scores(&self.outAt());
        self.tellAll(&News::Over { seconds: self.step / self.setup.steps, scores: &scores });
        self.owes = Some(if self.game.isOver() { How::Won } else { How::Ended })
    }
    /// Who is out since this step
    fn noteFallen(&mut self, step: u32) {
        let isNew = |(slot, player): (usize, &Option<u8>)| {
            let slot = slot as u8;
            (player.is_some_and(|it| self.game.isDefeated(it)) && !self.fell.contains_key(&slot)).then_some(slot)
        };
        let all: Vec<u8> = self.game.players.iter().enumerate().filter_map(isNew).collect();
        for slot in all {
            self.fell.insert(slot, step);
            self.write(&Entry::Fell { step, slot })
        }
    }
    /// Of each slot the second in which he was out
    fn outAt(&self) -> Vec<Option<u32>> {
        (0..self.game.players.len()).map(|slot| self.fell.get(&(slot as u8)).map(|step| step / self.setup.steps)).collect()
    }
    /// What stays of the match goes to the relay. Nobody's name is in it: who sat where the relay knows.
    fn sayRecord(&mut self) {
        if self.script.is_some() {
            return;
        }
        if let Some(how) = self.owes.take() {
            let past = self.log.as_ref().and_then(|log| match Log::keepPast(log.folder()) {
                Ok(past) => past,
                Err(error) => {
                    self.watch.say(&format!("nothing stays of this match: {error}"));
                    None
                }
            });
            let players = self.game.rows(&self.outAt());
            self.record = Some(Record { seconds: self.step / self.setup.steps, how, settings: self.setup.openSettings(), players, past })
        }
        self.saidAt = Instant::now();
        if let Some(record) = &self.record {
            self.ours.record(&self.net, &self.setup.name, record)
        }
    }
    /// The game as it was before this step, and everybody as he is now: his page has said what it has said. They come again, as when the other machine has gone on with the match.
    fn goesBack(&mut self, step: u32) -> Result<Option<Before>, String> {
        self.finishSaving();
        let Some(log) = &mut self.log else { return Ok(None) };
        let Some(Entry::State { step, rate, stands: then, bytes }) = log.back(step).map_err(|error| error.to_string())? else { return Ok(None) };
        self.game.take(&bytes, rate)?;
        self.fell.retain(|_, at| *at < step);
        self.changed();
        let isComputers = |who: u16| self.setup.seats.get(usize::from(who)).is_some_and(|it| self.game.isComputers(usize::from(it.slot)));
        let isThen = |who: u16| then.iter().find(|it| it.who == who).map_or((if isComputers(who) { Is::Computer } else { Is::Here }, 0), |it| (it.is, it.away));
        let stands = self.told.iter().flatten().map(|it| (isThen(it.who), it)).map(|((is, away), it)| Stand { is, away, ..*it }).collect();
        self.ours.sendAway(&self.net);
        let readings = self.later.take().map_or_else(Readings::default, |it| it.readings.from(step));
        (0..self.people.all.len()).for_each(|who| self.people.end(&self.net, who, Closed::Later));
        self.watch.say(&format!("goes back to second {}", step / self.setup.steps));
        Ok(Some(Before { step, stands, fell: std::mem::take(&mut self.fell), readings, ..Default::default() }))
    }
    /// Of whom something has changed since the log has heard of him last
    fn changed(&mut self) -> Vec<Stand> {
        let mut all = Vec::new();
        for (who, (person, seat)) in self.people.all.iter().zip(&self.seats).enumerate() {
            let Some(life) = person.life else { continue };
            let stand = Stand { who: who as u16, life, heard: person.heard, is: seat.is, away: self.gone.usedUp(who) };
            if self.told[who] != Some(stand) {
                self.told[who] = Some(stand);
                all.push(stand)
            }
        }
        all
    }
    /// The clock waits only until the state is in memory. It is written beside the match.
    fn save(&mut self) {
        if self.log.is_none() || self.saving.is_some() {
            return;
        }
        let (began, step) = (Instant::now(), self.step);
        let stands = self.told.iter().flatten().copied().collect();
        let entry = Entry::State { step, rate: self.game.rate(), stands, bytes: self.game.state() }.write();
        self.watch.saved(entry.len(), began);
        self.writes(step, entry)
    }
    fn seeWhatIsSaved(&mut self) {
        if self.saving.as_ref().is_some_and(|(_, writes)| writes.is_finished()) {
            self.finishSaving()
        }
    }
    fn finishSaving(&mut self) {
        let Some((step, writes)) = self.saving.take() else { return };
        let isWritten = writes.join().unwrap_or_else(|_| Err(std::io::Error::other("its thread has broken off")));
        if let Err(error) = isWritten.and_then(|()| self.log.as_mut().map_or(Ok(()), |log| log.isKept(step))) {
            self.watch.say(&format!("this state is not kept: {error}"))
        }
    }

    /// At each beat the door reads the engine, and a letter is written for each whose line takes one, beside the next steps of the match. What else there is to say goes at once.
    fn letters(&mut self, goes: bool, now: Instant) {
        let (rate, most) = pace(self.seats.len());
        // Who stands still has a beat of his own.
        let count = if goes { self.step } else { self.watch.beats };
        self.isDue |= count.is_multiple_of(self.setup.steps / rate);
        // To read the engine costs more than the letters themselves, so all of them are of the same moment.
        let mut began = Instant::now();
        if self.isDue && self.letters.isFree() {
            self.isDue = false;
            if let Ok(mut door) = self.door.write() {
                door.stands = self.game.stands();
                door.read(&mut self.game.world)
            }
            self.watch.looked(now);
            self.watch.waited(Part::Reads, began);
            began = Instant::now();
            let mut turns = Vec::with_capacity(self.seats.len());
            for (who, (seat, person)) in self.seats.iter_mut().zip(&mut self.people.all).enumerate().filter(|(_, (seat, _))| !seat.isLate) {
                let listens = person.listens(now);
                let becomes = match listens {
                    false if !seat.isAsleep || seat.series != person.series => Some(Becomes::Asleep),
                    true if seat.isAsleep || seat.series != person.series => Some(Becomes::Anew),
                    _ => None,
                };
                (seat.series, seat.isAsleep) = (person.series, !listens);
                let room = if listens { person.room(now, f64::from(rate)).map(|room| if room < most { room } else { most }) } else { None };
                let (series, confirmed, view) = (seat.series, std::mem::take(&mut person.confirmed), person.view);
                turns.push(Turn { who, viewer: seat.viewer.clone(), series, becomes, confirmed, view, room })
            }
            let at = (f64::from(self.step) * 1000.0 / f64::from(self.setup.steps)) as u32;
            let keeps = self.later.as_mut().and_then(|it| it.wants(self.step, self.setup.steps));
            self.letters.begin(Moment { at, step: self.step, speed: if goes { self.watch.speed() } else { 0 } }, keeps, turns)
        }
        let packets: Vec<_> =
            self.people.all.iter_mut().zip(&self.seats).filter_map(|(person, seat)| if seat.isLate { None } else { person.packet(None, now) }).collect();
        self.net.send(packets);
        self.watch.waited(Part::Turns, began)
    }
    /// The letters that are ready
    fn sendLetters(&mut self) {
        let Some(Done { moment: Moment { at, speed, .. }, reading, made, took }) = self.letters.take() else { return };
        self.watch.letters(took);
        if let (Some(later), Some(reading)) = (&mut self.later, reading) {
            later.hasBegun |= reading.isWhole;
            if later.hasBegun && self.ours.hasFriends() {
                let older = later.gives.drain(..GIVES.min(later.gives.len())).filter(|it| it.step < reading.step);
                [reading.clone()].into_iter().chain(older).for_each(|it| self.ours.send(&self.net, &Entry::Reading(it).write()))
            }
            later.readings.push(reading)
        }
        let (now, mut packets, mut broken) = (Instant::now(), Vec::new(), 0);
        for Made { who, series, room, letter, isBroken } in made {
            let (person, seat) = (&mut self.people.all[who], &mut self.seats[who]);
            if isBroken {
                // He begins anew with what the engine knows that he has seen.
                if let Ok(door) = self.door.read() {
                    seat.viewer = Shared::new(newViewer(seat.player, self.secret, &door, &self.game.world))
                }
                person.restart();
                broken += 1;
                continue;
            }
            // Meanwhile he may have come anew, or somebody else has got his place.
            let Some(room) = room.filter(|_| series == person.series && person.isHere()) else { continue };
            self.watch.letter(letter.len());
            packets.extend(person.packet(Some(Due { at, speed, bytes: &letter, room }), now))
        }
        self.net.send(packets);
        if broken > 0 {
            self.watch.say(&format!("the letters of {broken} have broken off and begin anew"))
        }
    }

    /// The same for those who watch later, out of what was read then. They have a clock of their own, which goes on when the match stands still.
    fn lateLetters(&mut self, now: Instant) {
        let (rate, most) = pace(self.seats.len());
        let steps = self.setup.steps;
        let isOver = matches!(self.phase, Phase::Over { .. });
        let Some(later) = &mut self.later else { return };
        let end = if isOver { self.step } else { self.step.saturating_sub(later.delay) };
        // Behind by more than that it catches up: after the other machine has gone on with the match, and when it is over, since then there is nobody left whom they could tell anything and all others wait for them.
        let goes = if end > later.target + 2 * steps { 2 } else { 1 };
        let stands = later.target >= end;
        later.target = end.min(later.target + goes * self.setup.steps / self.game.rate());
        let mut packets = Vec::new();
        if let Some(done) = later.late.take() {
            later.step = done.step;
            if isOver && later.step >= self.step {
                later.overAt.get_or_insert(now);
            }
            while later.news.front().is_some_and(|(step, _)| *step <= done.step) {
                let Some((_, news)) = later.news.pop_front() else { break };
                let all = self.people.all.iter_mut().zip(&self.seats).filter(|(person, seat)| seat.isLate && person.life.is_some());
                all.for_each(|(person, _)| person.tellBytes(news.clone()))
            }
            let (at, speed) = ((f64::from(done.step) * 1000.0 / f64::from(steps)) as u32, if stands { 0 } else { 100 });
            for made in &done.made {
                let person = &mut self.people.all[made.who];
                if person.series == made.series {
                    self.watch.letter(made.letter.len());
                    packets.extend(person.packet(Some(Due { at, speed, bytes: &made.letter, room: made.room }), now))
                }
            }
        }
        if later.late.isFree() && self.watch.isBeat(steps / rate) {
            let mut turns = Vec::new();
            for (who, (person, seat)) in self.people.all.iter_mut().zip(&self.seats).enumerate() {
                if !seat.isLate {
                    continue;
                }
                // Before he knows who he is now he gets no letter, and that is just what he is told here.
                let room = if person.listens(now) { person.room(now, f64::from(rate)) } else { None };
                // Nor is there one while nothing is old enough for him, as on a machine that has begun again. Without an answer his page would look for another machine.
                packets.extend(person.packet(None, now));
                let Some(room) = room else { continue };
                turns.push(LateTurn { who, series: person.series, confirmed: std::mem::take(&mut person.confirmed), view: person.view, room: room.min(most) })
            }
            later.late.beat(&mut later.readings, later.target, turns)
        }
        self.net.send(packets)
    }
}
