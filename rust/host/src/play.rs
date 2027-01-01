//! The match: its clock, the orders of all, and a letter for each. Nobody waits for anybody here: who is slow gets less, who is gone is played by a computer, and the clock goes on.

use crate::form::*;
use crate::game::Game;
use crate::log::{Entry, Log, Stand};
use crate::net::{Event, Net, Number};
use crate::ours::{Heard, Ours, Stands, Wish};
use crate::people::{Due, People, Person, Said};
use crate::setup::{self, MOST_SEATS, Setup};
use crate::watch::Watch;
use door::{Door, Limit, Viewer, Who};
use enums::GameMessage_Type;
use orders::{Argument, Message};
use std::sync::mpsc::RecvTimeoutError;
use std::time::{Duration, Instant};

/// src/engine/takeover.ts: no player can give these two.
const MSG_TAKE_OVER: GameMessage_Type = GameMessage_Type(1800);
const MSG_HAND_BACK: GameMessage_Type = GameMessage_Type(1801);
const FIRST_OF_OURS: i32 = 1800;

/// A host that was held up does not hurry: nobody could have given orders meanwhile.
const BEHIND: Duration = Duration::from_millis(250);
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
fn viewOf(View { x, y, across, up }: View) -> seen::View {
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
    is: Is,
    viewer: Viewer,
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
            is: Is::Gone,
            viewer: Viewer::new(player.map_or(Who::Watcher, Who::Player), secret, Limit::default()),
            series: 0,
            asksPause: false,
            lines: LINES,
            linesAt: Instant::now(),
        }
    }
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
    pausedSince: Option<Instant>,
    aloneSince: Option<Instant>,
    other: Option<String>,
    /// When it has been asked last whether it leads
    askedAt: Instant,
    /// Of each slot the second in which he was out
    outAt: Vec<Option<u32>>,
    pub watch: Watch,
}
/// Why this machine plays no more
#[derive(Clone, Copy, PartialEq)]
pub enum End {
    Over,
    /// The other machine has gone on with it.
    Led,
}
/// A match that another machine, or this program before it ended, has brought so far
pub struct Before {
    pub step: u32,
    pub stands: Vec<Stand>,
}

impl Play {
    /// `other`: where the second machine is.
    pub fn new(net: Net, ours: Ours, setup: Setup, mut game: Game, before: Option<Before>, log: Option<Log>, other: Option<String>) -> Play {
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
        net.leads(true);
        let phase = if isNew { Phase::Gathering { since: now } } else { Phase::Playing };
        Play {
            watch: Watch::new(setup.steps),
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
            pausedSince: None,
            aloneSince: None,
            other,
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
            self.watch.step(goes, began, ran, &self.net);
            if !goes && self.hasLostThem() {
                self.watch.say("the other machine leads now");
                (0..self.people.all.len()).for_each(|who| self.people.end(&self.net, who, Closed::Later));
                return (self.net, self.ours, End::Led);
            }
            if let Phase::Over { since } = self.phase
                && since.elapsed() > LINGERS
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
        (self.net, self.ours, End::Over)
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
            Wish::Seat { of, ticket, name } if of == self.setup.name && self.seats.len() < MOST_SEATS as usize => {
                self.write(&Entry::Seat(setup::Seat { ticket, slot: WATCHER, name: name.clone() }));
                self.sit(setup::Seat { ticket, slot: WATCHER, name })
            }
            _ => {}
        }
    }
    /// Somebody more who watches. The same ticket twice is the same person.
    fn sit(&mut self, seat: setup::Seat) {
        if self.setup.seats.iter().any(|it| it.ticket == seat.ticket) {
            return;
        }
        self.people.sit(&seat);
        self.seats.push(Seat::new(None, self.secret));
        self.told.push(None);
        self.setup.seats.push(seat)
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
        let slot = self.people.all[who].slot;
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
        let person = &mut self.people.all[who];
        person.tell(&setup);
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
        self.people.all.iter_mut().filter(|it| it.life.is_some()).for_each(|it| it.tell(news))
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
        let hears = |other: usize| (!isForAllies || isAlly(self.seats[other].player)) && (isPlaying || !self.plays(other));
        let all: Vec<usize> = (0..self.seats.len()).filter(|other| *other == who || self.people.all[*other].life.is_some() && hears(*other)).collect();
        for other in all {
            self.people.all[other].tell(&News::Chat { slot, isForAllies, text: &text })
        }
    }

    /// Who is there, who is gone for so long that a computer plays for him, and whether the clock goes.
    fn seeWhoIsHere(&mut self, now: Instant) -> bool {
        let patience = Duration::from_secs(u64::from(self.setup.patience));
        let (mut here, mut counted) = (0, 0);
        for who in 0..self.seats.len() {
            let (person, seat) = (&self.people.all[who], &self.seats[who]);
            let (isHere, isReady) = (person.isHere(), person.isHere() && person.isReady);
            let isGone = person.hasLeft || !isHere && now.duration_since(person.goneAt) > patience;
            let Some(player) = seat.player else {
                self.seats[who].is = if isHere { Is::Here } else { Is::Gone };
                continue;
            };
            if self.game.isDefeated(player) {
                let slot = usize::from(self.people.all[who].slot);
                self.outAt[slot].get_or_insert(self.step / self.setup.steps);
                self.becomes(who, Is::Out);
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
                Is::Here if !isHere => self.becomes(who, Is::Gone),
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
                self.people.all.iter_mut().filter(|it| !it.isHere()).for_each(|it| it.goneAt = now);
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
        let half = if beat > 2 { 2 } else { beat };
        let isLook = count.is_multiple_of(half);
        if isLook {
            self.door.look(&mut self.game.world)
        }
        let (at, speed) = ((f64::from(self.step) * 1000.0 / f64::from(self.setup.steps)) as u32, if goes { self.watch.speed() } else { 0 });
        struct Turn<'a> {
            viewer: &'a mut Viewer,
            person: &'a mut Person,
            room: Option<usize>,
            letter: Vec<u8>,
        }
        let mut turns = Vec::with_capacity(self.seats.len());
        for (who, (seat, person)) in self.seats.iter_mut().zip(&mut self.people.all).enumerate() {
            if seat.series != person.series {
                seat.series = person.series;
                seat.viewer.again()
            }
            let isTurn = isLook && (count / half + who as u32).is_multiple_of(beat / half) && person.isHere();
            let room = if isTurn { person.room(now, f64::from(rate)).map(|room| if room < most { room } else { most }) } else { None };
            turns.push(Turn { viewer: &mut seat.viewer, person, room, letter: Vec::new() })
        }
        let threads = self.game.world.threads.clone();
        let door = &self.door;
        if isLook {
            threads.each(&mut turns[..], 1, |_, turns| {
                for Turn { viewer, person, room, letter } in turns {
                    for (newest, before) in person.confirmed.drain(..) {
                        viewer.confirm(newest as i32, before)
                    }
                    viewer.look(door);
                    if let Some(room) = room {
                        *letter = viewer.letter(door, &viewOf(person.view), *room)
                    }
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
        self.watch.letters(now, made)
    }
}
