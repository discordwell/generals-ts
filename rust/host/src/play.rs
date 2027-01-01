//! The match: its clock, the orders of all, and a letter for each. Nobody waits for anybody here: who is slow gets less, who is gone is played by a computer, and the clock goes on.

use crate::form::*;
use crate::game::Game;
use crate::late::{Late, Turn as LateTurn};
use crate::log::{Entry, Log, Stand};
use crate::net::{Event, Net, Number};
use crate::ours::{Heard, Ours, Stands, Wish};
use crate::people::{Due, People, Person, Said};
use crate::setup::{self, Setup};
use crate::watch::Watch;
use door::{Door, Limit, Viewer, Who};
use files::FileSystem;
use orders::{Argument, Message};
use scripts::{MSG_HAND_BACK, MSG_TAKE_OVER};
use std::collections::VecDeque;
use std::panic::{AssertUnwindSafe, catch_unwind};
use std::path::Path;
use std::sync::Arc;
use std::sync::mpsc::RecvTimeoutError;
use std::time::{Duration, Instant};
use world::World;

/// No player can give orders from this one on: MSG_TAKE_OVER and MSG_HAND_BACK are the host's.
const FIRST_OF_OURS: i32 = MSG_TAKE_OVER.0;

/// A host that was held up does not hurry: nobody could have given orders meanwhile.
const BEHIND: Duration = Duration::from_millis(250);
/// Whose line is back sooner has only stumbled, and nobody is told.
const STUMBLES: Duration = Duration::from_secs(3);
/// A pause ends so long after the first one has taken it back.
const PAUSE_ENDS: Duration = Duration::from_secs(30);
/// For so long the match is still there when it is over, for those whose line has just broken off.
const LINGERS: Duration = Duration::from_secs(60);
/// With nobody there it ends after so long.
const ALONE: Duration = Duration::from_secs(900);
/// Lines of chat at once, and seconds until there is one more
const LINES: f64 = 5.0;
const LINE: f64 = 2.0;
/// So many steps lie between two sums that the second machine compares, and seconds between two states that are kept.
const SUMS: u32 = 600;
pub const SAVES: u32 = 60;

/// Nobody looks at less than some of the map.
pub fn viewOf(View { x, y, across, up }: View) -> seen::View {
    seen::View { x: f64::from(x), y: f64::from(y), across: f64::from(across.max(50)), up: f64::from(up.max(50)) }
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
    viewer: Viewer,
    /// Since the last time that somebody has looked
    hasBroken: bool,
    /// The series of letters that the viewer is in
    series: u32,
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
            viewer: Viewer::new(player.map_or(Who::Watcher, Who::Player), secret, Limit::default()),
            hasBroken: false,
            series: 0,
            asksPause: false,
            lines: LINES,
            linesAt: Instant::now(),
        }
    }
}
/// For whoever begins in the middle of a match: he knows what his player has seen before.
fn newViewer(player: Option<u8>, secret: u32, door: &Door, world: &World) -> Viewer {
    let mut viewer = Viewer::new(player.map_or(Who::Watcher, Who::Player), secret, Limit::default());
    if let Some(player) = player {
        viewer.remember(&door.memories(world, player))
    }
    viewer
}
/// What those see who watch later
struct Later {
    late: Late,
    /// So many steps behind the match
    delay: u32,
    /// So far it shall come, and so far it has
    target: u32,
    step: u32,
    /// What is told to all of them when it has come to this step
    news: VecDeque<(u32, Vec<u8>)>,
}
pub struct Play {
    net: Net,
    ours: Ours,
    setup: Setup,
    game: Game,
    door: Door,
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
    next: Option<Setup>,
    pausedSince: Option<Instant>,
    aloneSince: Option<Instant>,
    later: Option<Later>,
    other: Option<String>,
    /// When it has been asked last whether it leads
    askedAt: Instant,
    /// Of each slot the second in which he was out
    outAt: Vec<Option<u32>>,
    pub watch: Watch,
}
/// Why this machine plays no more
pub enum End {
    /// And perhaps the next one of the room has to begin already.
    Over(Option<Setup>),
    /// The other machine has gone on with it.
    Led,
}
/// Where a match is played
pub struct Place<'a> {
    pub files: &'a Arc<FileSystem>,
    /// Where it lies on the disk
    pub folder: &'a Path,
    /// Where the second machine is
    pub other: Option<String>,
}
/// A match that another machine, or this program before it ended, has brought so far
pub struct Before {
    pub step: u32,
    pub stands: Vec<Stand>,
}

impl Play {
    pub fn new(net: Net, ours: Ours, setup: Setup, mut game: Game, before: Option<Before>, log: Option<Log>, place: Place) -> Play {
        let now = Instant::now();
        let (letters, most) = pace(setup.seats.len());
        let bears = f64::from(letters) * (most + crate::flow::HEADS) as f64;
        let mut people = People::new(&setup.seats, bears);
        let secret = u32::from_le_bytes(crate::chance());
        let seat = |person: &Person| Seat::new(game.players.get(usize::from(person.slot)).copied().flatten(), secret);
        let mut seats: Vec<Seat> = people.all.iter().map(seat).collect();
        let mut told = vec![None; seats.len()];
        let isNew = before.is_none();
        let step = before.as_ref().map_or(0, |it| it.step);
        for stand in before.into_iter().flat_map(|it| it.stands) {
            let who = usize::from(stand.who);
            let (Some(person), Some(seat)) = (people.all.get_mut(who), seats.get_mut(who)) else { continue };
            (person.life, person.heard, seat.is, told[who]) = (Some(stand.life), stand.heard, stand.is, Some(stand))
        }
        // The first step makes what every map has from its beginning.
        if isNew {
            game.step(&[])
        }
        let mut door = Door::new(&mut game.world);
        door.look(&mut game.world);
        if !isNew {
            seats.iter_mut().for_each(|it| it.viewer = newViewer(it.player, secret, &door, &game.world))
        }
        net.leads(true);
        let delay = setup.watchDelay * setup.steps;
        let later = (delay > 0).then(|| {
            let target = step.saturating_sub(delay);
            // They are few, and a moment later is no matter to them.
            let threads = (game.world.threads.count() / 4).max(1);
            let before = (!isNew).then(|| (place.folder.into(), target));
            Later { late: Late::begin(place.files.clone(), setup.clone(), threads, before), delay, target, step: target, news: VecDeque::new() }
        });
        if later.is_some() {
            seats.iter_mut().filter(|it| it.player.is_none()).for_each(|it| it.isLate = true)
        }
        let phase = if isNew { Phase::Gathering { since: now } } else { Phase::Playing };
        Play {
            watch: Watch::new(setup.steps, &net),
            outAt: vec![None; game.players.len()],
            net,
            ours,
            setup,
            game,
            door,
            people,
            seats,
            log,
            secret,
            step,
            told,
            orders: Vec::new(),
            phase,
            isEnded: false,
            next: None,
            pausedSince: None,
            aloneSince: None,
            later,
            other: place.other,
            askedAt: now,
        }
    }

    /// Until it is over, or the other machine leads. Gives back the line, for the next match.
    pub fn run(mut self) -> (Net, Ours, End) {
        let period = Duration::from_secs_f64(1.0 / f64::from(self.setup.steps));
        let mut next = Instant::now();
        loop {
            loop {
                let left = next.saturating_duration_since(Instant::now());
                match if left.is_zero() { self.net.events.try_recv().map_err(|_| RecvTimeoutError::Timeout) } else { self.net.events.recv_timeout(left) } {
                    Ok(event) => self.hear(event),
                    Err(_) => break,
                }
            }
            let began = Instant::now();
            let goes = self.seeWhoIsHere(began);
            if goes {
                self.advance()
            }
            let ran = Instant::now();
            self.letters(goes, ran);
            self.lateLetters(ran);
            self.watch.step(goes, began, ran, &self.net);
            if !goes && self.hasLostThem() {
                self.watch.say("the other machine leads now");
                (0..self.people.all.len()).for_each(|who| self.people.end(&self.net, who, Closed::Later));
                return (self.net, self.ours, End::Led);
            }
            if let Phase::Over { since } = self.phase
                && since.elapsed() > LINGERS
                && self
                    .later
                    .as_ref()
                    .is_none_or(|it| it.step >= self.step || since.elapsed() > LINGERS * 2 + Duration::from_secs(u64::from(self.setup.watchDelay)))
            {
                break;
            }
            if self.isEnded || self.aloneSince.is_some_and(|since| since.elapsed() > ALONE) {
                break;
            }
            let here = self.people.all.iter().filter(|it| it.isHere()).count() as u32;
            let isOver = matches!(self.phase, Phase::Over { .. });
            self.ours.tell(&self.net, Stands { of: self.setup.name.clone(), seconds: self.step / self.setup.steps, here, isOver });
            next += period;
            if next + BEHIND < Instant::now() {
                next = Instant::now()
            }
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

    fn hear(&mut self, event: Event) {
        let event = match self.ours.hear(&self.net, event) {
            Heard::Nothing => return,
            Heard::Friend(link) => return self.friend(link),
            Heard::Wish(wish) => return self.wish(wish),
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
        let mut all = vec![(link, Entry::Begin(self.setup.clone()).write())];
        if self.step > 0 {
            let stands = self.told.iter().flatten().copied().collect();
            all.push((link, Entry::State { step: self.step, stands, bytes: self.game.state() }.write()))
        }
        self.net.send(all);
        self.watch.say("the second machine is here")
    }
    fn wish(&mut self, wish: Wish) {
        match wish {
            Wish::End { of } if of == self.setup.name => self.isEnded = true,
            // Who still looks at the end of this one is told that it is over, and comes to the next.
            Wish::Begin(setup) if matches!(self.phase, Phase::Over { .. }) => (self.isEnded, self.next) = (true, Some(setup)),
            Wish::Seat { of, ticket, name } if of == self.setup.name => self.sit(setup::Seat { ticket, slot: WATCHER, name }),
            Wish::Unseat { of, ticket } if of == self.setup.name => {
                self.write(&Entry::Unseat(ticket));
                if let Some(who) = self.setup.unseat(&ticket) {
                    self.people.unseat(&self.net, who)
                }
            }
            _ => {}
        }
    }
    /// Somebody more who watches. The same ticket twice is the same person.
    fn sit(&mut self, seat: setup::Seat) {
        self.write(&Entry::Seat(seat.clone()));
        let Some(who) = self.setup.sit(seat) else { return };
        self.people.sit(who, &self.setup.seats[who]);
        let isLate = self.later.is_some();
        let own = Seat { isLate, series: self.people.all[who].series, ..Seat::new(None, self.secret) };
        if who < self.seats.len() {
            (self.seats[who], self.told[who]) = (own, None)
        } else {
            self.seats.push(own);
            self.told.push(None)
        }
    }
    fn write(&mut self, entry: &Entry) {
        let bytes = entry.write();
        self.ours.send(&self.net, &bytes);
        if let Some(later) = &self.later {
            later.late.tell(entry.clone())
        }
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
        let person = &mut self.people.all[who];
        person.tell(&setup);
        if isLate {
            return;
        }
        for (seat, other) in self.seats.iter().zip(&self.setup.seats) {
            if other.slot != WATCHER && seat.is != Is::Here {
                person.tell(&News::Seat { slot: other.slot, is: seat.is })
            }
        }
        if self.pausedSince.is_some() {
            person.tell(&News::Pause(true))
        }
        if let Phase::Over { .. } = self.phase {
            person.tell(&News::Over { seconds: self.step / self.setup.steps, scores: &self.game.scores(&self.outAt) })
        }
    }
    fn ground(&self) -> Ground {
        let world = &self.door.world;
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
                if seat.is == Is::Here && series == seat.series {
                    seat.viewer.order(&self.door, &self.game.rules, letter as i32, &bytes)
                }
            }
            UpBlock::Chat { isForAllies, text } => self.chat(who, isForAllies, &text),
            UpBlock::Pause(is) => self.seats[who].asksPause = is && self.seats[who].player.is_some(),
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
        let news = News::Chat { slot, isForAllies, text: &text };
        all.into_iter().for_each(|other| self.people.all[other].tell(&news));
        if isPlaying && !isForAllies {
            self.tellLater(&news)
        }
    }

    /// Who is there, who is gone for so long that a computer plays for him, and whether the clock goes.
    fn seeWhoIsHere(&mut self, now: Instant) -> bool {
        let patience = Duration::from_secs(u64::from(self.setup.patience));
        let (mut here, mut counted) = (0, 0);
        for who in 0..self.seats.len() {
            let (person, seat) = (&mut self.people.all[who], &self.seats[who]);
            let (isHere, isReady) = (person.isHere(), person.sees());
            if isReady {
                person.goneAt = now
            }
            // Also whoever is here and sees nothing: his page stands still, or is being loaded again.
            let away = now.duration_since(person.goneAt);
            let isGone = person.hasLeft || away > patience;
            let Some(player) = seat.player else {
                if person.slot == WATCHER {
                    self.seats[who].is = if isHere { Is::Here } else { Is::Gone }
                }
                continue;
            };
            if self.game.isDefeated(player) {
                let slot = usize::from(self.people.all[who].slot);
                self.outAt[slot].get_or_insert(self.step / self.setup.steps);
                self.becomes(who, Is::Out);
                self.looksOn(who);
                continue;
            }
            let strength = Argument([self.setup.strength, 0, 0, 0]);
            let order = |kind| Message { kind, player, arguments: vec![strength] };
            match seat.is {
                Is::Computer if isReady => {
                    self.orders.push(order(MSG_HAND_BACK));
                    self.becomes(who, Is::Here)
                }
                Is::Here | Is::Gone if isReady => self.becomes(who, Is::Here),
                Is::Here | Is::Gone if isGone && self.phase == Phase::Playing => {
                    self.orders.push(order(MSG_TAKE_OVER));
                    self.becomes(who, Is::Computer)
                }
                Is::Here if self.phase == Phase::Playing && away > STUMBLES => self.becomes(who, Is::Gone),
                _ => {}
            }
            if self.seats[who].is != Is::Computer {
                counted += 1;
                here += usize::from(isReady)
            }
        }
        if self.people.all.iter().any(Person::isHere) {
            self.aloneSince = None
        } else {
            self.aloneSince.get_or_insert(now);
        }
        match self.phase {
            Phase::Gathering { since } => {
                if here < counted && now.duration_since(since) < Duration::from_secs(u64::from(self.setup.gathering)) || here == 0 && counted > 0 {
                    return false;
                }
                // Whoever is not there yet has his time from now on.
                self.people.all.iter_mut().for_each(|it| it.goneAt = now);
                self.watch.say(&format!("the match begins with {here} of {counted}"));
                self.phase = Phase::Playing
            }
            Phase::Over { .. } => return false,
            Phase::Playing => {}
        }
        // Not one is gone but the line of nearly all: then they are all waited for, as long as for one.
        if here * 2 < counted || self.aloneSince.is_some() && counted > 0 {
            return false;
        }
        !self.isPaused(now)
    }
    /// When all who are here ask for it, and until all have taken it back or half a minute after the first one has.
    fn isPaused(&mut self, now: Instant) -> bool {
        let asks: Vec<bool> = self.seats.iter().filter(|it| it.is == Is::Here && it.player.is_some()).map(|it| it.asksPause).collect();
        let (all, any) = (asks.iter().all(|it| *it) && !asks.is_empty(), asks.contains(&true));
        match self.pausedSince {
            None if all => {
                self.pausedSince = Some(now);
                self.tellAll(&News::Pause(true))
            }
            // As long as all ask for it its time does not run.
            Some(_) if all => self.pausedSince = Some(now),
            Some(since) if !any || now.duration_since(since) > PAUSE_ENDS => {
                self.pausedSince = None;
                self.seats.iter_mut().for_each(|it| it.asksPause = false);
                self.tellAll(&News::Pause(false))
            }
            _ => {}
        }
        self.pausedSince.is_some()
    }

    fn advance(&mut self) {
        let step = self.step;
        let hasFriends = self.ours.hasFriends();
        if step.is_multiple_of(SUMS) && hasFriends {
            let sum = self.game.sum();
            self.write(&Entry::Sum { step, sum })
        }
        if step.is_multiple_of(SAVES * self.setup.steps) && step > 0 && !hasFriends && self.log.is_some() {
            self.save()
        }
        let mut orders = std::mem::take(&mut self.orders);
        for seat in &mut self.seats {
            orders.extend(seat.viewer.due(&self.door).into_iter().filter(|it| Some(it.player) == seat.player && it.kind.0 < FIRST_OF_OURS))
        }
        let stands = self.changed();
        if !orders.is_empty() || !stands.is_empty() {
            self.write(&Entry::Step { step, stands, orders: orders.clone() })
        } else if step.is_multiple_of(self.setup.steps / 30) {
            self.write(&Entry::Ran(step))
        }
        self.game.step(&orders);
        self.step += 1;
        if self.game.isOver() && self.phase == Phase::Playing {
            self.phase = Phase::Over { since: Instant::now() };
            self.watch.say("the match is over");
            let scores = self.game.scores(&self.outAt);
            self.tellAll(&News::Over { seconds: self.step / self.setup.steps, scores: &scores })
        }
    }
    /// Of whom something has changed since the log has heard of him last
    fn changed(&mut self) -> Vec<Stand> {
        let mut all = Vec::new();
        for (who, (person, seat)) in self.people.all.iter().zip(&self.seats).enumerate() {
            let Some(life) = person.life else { continue };
            let stand = Stand { who: who as u16, life, heard: person.heard, is: seat.is };
            if self.told[who] != Some(stand) {
                self.told[who] = Some(stand);
                all.push(stand)
            }
        }
        all
    }
    fn save(&mut self) {
        let stands = self.told.iter().flatten().copied().collect();
        let entry = Entry::State { step: self.step, stands, bytes: self.game.state() };
        if let Some(log) = &mut self.log
            && let Err(error) = log.keep(self.step, &entry.write())
        {
            self.watch.say(&format!("this state is not kept: {error}"))
        }
    }

    /// A letter for each whose turn it is and whose line takes one, all of them side by side.
    fn letters(&mut self, goes: bool, now: Instant) {
        let (rate, most) = pace(self.seats.len());
        let beat = self.setup.steps / rate;
        // Who stands still has a beat of his own.
        let count = if goes { self.step } else { self.watch.beats };
        // To read the engine costs more than the letters themselves, so all of them are of the same moment.
        let isLook = count.is_multiple_of(beat);
        if isLook {
            self.door.look(&mut self.game.world);
            self.watch.looked(now)
        }
        let (at, speed) = ((f64::from(self.step) * 1000.0 / f64::from(self.setup.steps)) as u32, if goes { self.watch.speed() } else { 0 });
        struct Turn<'a> {
            viewer: &'a mut Viewer,
            person: &'a mut Person,
            room: Option<usize>,
            letter: Vec<u8>,
            player: Option<u8>,
            hasBroken: &'a mut bool,
        }
        let mut turns = Vec::with_capacity(self.seats.len());
        for (seat, person) in self.seats.iter_mut().zip(&mut self.people.all).filter(|(seat, _)| !seat.isLate) {
            let listens = person.listens(now);
            if seat.series != person.series || listens && seat.viewer.isAsleep() {
                seat.series = person.series;
                seat.viewer.again()
            }
            if !listens && !seat.viewer.isAsleep() {
                seat.viewer.sleep()
            }
            let isTurn = isLook && listens;
            let room = if isTurn { person.room(now, f64::from(rate)).map(|room| if room < most { room } else { most }) } else { None };
            turns.push(Turn { viewer: &mut seat.viewer, person, room, letter: Vec::new(), player: seat.player, hasBroken: &mut seat.hasBroken })
        }
        let threads = self.game.world.threads.clone();
        let (door, world, secret) = (&self.door, &self.game.world, self.secret);
        if isLook {
            threads.each(&mut turns[..], 1, |_, turns| {
                for Turn { viewer, person, room, letter, player, hasBroken } in turns {
                    let confirmed = std::mem::take(&mut person.confirmed);
                    // A fault in the letters of one ends neither those of the others nor the match. He begins anew with what the engine knows that he has seen.
                    let made = catch_unwind(AssertUnwindSafe(|| {
                        confirmed.into_iter().for_each(|(newest, before)| viewer.confirm(newest as i32, before));
                        viewer.look(door);
                        room.map_or(Vec::new(), |room| viewer.letter(door, &viewOf(person.view), room))
                    }));
                    *letter = made.unwrap_or_else(|_| {
                        **viewer = newViewer(*player, secret, door, world);
                        person.restart();
                        (*room, **hasBroken) = (None, true);
                        Vec::new()
                    })
                }
            })
        }
        let made = Instant::now();
        let packets = turns.into_iter().filter_map(|Turn { person, room, letter, .. }| {
            if room.is_some() {
                self.watch.letter(letter.len())
            }
            person.packet(room.map(|room| Due { at, speed, bytes: &letter, room }), made)
        });
        self.net.send(packets.collect::<Vec<_>>());
        self.watch.letters(now, made);
        let broken = self.seats.iter_mut().filter_map(|it| std::mem::take(&mut it.hasBroken).then_some(())).count();
        if broken > 0 {
            self.watch.say(&format!("the letters of {broken} have broken off and begin anew"))
        }
    }

    /// The same for those who watch later. Their match has a clock of its own, which goes on when the other one stands still.
    fn lateLetters(&mut self, now: Instant) {
        let (rate, most) = pace(self.seats.len());
        let steps = self.setup.steps;
        let isOver = matches!(self.phase, Phase::Over { .. });
        let Some(later) = &mut self.later else { return };
        let end = if isOver { self.step } else { self.step.saturating_sub(later.delay) };
        // Behind by more than that, after the other machine has gone on with the match, it catches up.
        let goes = if end > later.target + 2 * steps { 2 } else { 1 };
        let stands = later.target >= end;
        later.target = end.min(later.target + goes);
        let mut packets = Vec::new();
        if let Some(done) = later.late.take() {
            later.step = done.step;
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
        if later.late.isFree() && self.watch.beats.is_multiple_of(steps / rate) {
            let mut turns = Vec::new();
            for (who, (person, seat)) in self.people.all.iter_mut().zip(&self.seats).enumerate() {
                if !seat.isLate || !person.listens(now) {
                    continue;
                }
                match person.room(now, f64::from(rate)) {
                    Some(room) => turns.push(LateTurn {
                        who,
                        series: person.series,
                        confirmed: std::mem::take(&mut person.confirmed),
                        view: person.view,
                        room: room.min(most),
                    }),
                    None => packets.extend(person.packet(None, now)),
                }
            }
            later.late.beat(later.target, turns)
        }
        self.net.send(packets)
    }
}
