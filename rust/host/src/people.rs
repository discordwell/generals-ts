//! Who sits at the other end: each has a ticket, three lines side by side as src/net/abreast.ts opens them, and two rows of numbered blocks, what he says and what he is told. Nothing of the game is here.

use crate::flow::Flow;
use crate::form::*;
use crate::net::{Event, Link, Net, Number};
use crate::setup::Seat;
use std::collections::BTreeMap;
use std::sync::atomic::Ordering::Relaxed;
use std::time::{Duration, Instant};

/// Blocks that may have come before one that is missing
const EARLY: u32 = 64;
/// What is not confirmed goes again after the way there and back and so much more, in milliseconds.
const AGAIN: f64 = 250.0;
/// Something has to be answered after so long when no letter goes.
const ANSWERS: Duration = Duration::from_millis(60);
/// Blocks of news that go together, in bytes
const TOGETHER: usize = 6000;
/// Nobody says more: blocks at once, and a second for long. So many bytes of an order count as one block more.
const TALK: f64 = 400.0;
const TALKS: f64 = 60.0;
const LONG: f64 = 200.0;
/// To tell somebody everything anew takes as long as many letters. So often at once, and a second for long: a line that stumbles again and again needs less.
const ANEW: f64 = 8.0;
const ANEWS: f64 = 0.5;
/// So many blocks of news are kept for somebody who does not say that they have come. Behind that he is told the match from its setup on when he comes again.
const KEPT: usize = 1000;
/// Confirmations that nobody has taken yet. Each names the 64 letters before it, so the last of them say it all.
const CONFIRMED: usize = 64;
/// A block that does not come although later ones do, for so long and in so many packets: his page no longer sends it, since the machine that has led before had it and could not tell this one any more. Else he would never be heard again.
const MISSING: Duration = Duration::from_secs(3);
const MISSED: u32 = 4;
/// Milliseconds after which a page that has not said of a letter that it came counts as one that hears nothing.
const SILENT: f64 = 5000.0;

/// So much at once, and so much more in a second
pub struct Measure {
    left: f64,
    at: Instant,
    most: f64,
    grows: f64,
}
impl Measure {
    pub fn new(most: f64, grows: f64, at: Instant) -> Measure {
        Measure { left: most, at, most, grows }
    }
    /// Whether he may have so much now. Then it is his.
    pub fn takes(&mut self, much: f64, now: Instant) -> bool {
        let more = self.left + now.saturating_duration_since(self.at).as_secs_f64() * self.grows;
        (self.left, self.at) = (if more > self.most { self.most } else { more }, self.at.max(now));
        let has = self.left >= much;
        if has {
            self.left -= much
        }
        has
    }
}

pub struct Person {
    pub ticket: Ticket,
    /// His place, or WATCHER
    pub slot: u8,
    /// The page that he has open. None: he has never been here.
    pub life: Option<u32>,
    /// This program has told that page what match this is.
    isMet: bool,
    /// Until now the same page has shown the match out of the letters of another program, which has gone. So he knows who he is and reads letters, and need not say so first: for somebody far away that is twice the way there and back in which all would stand still.
    pub goesOn: bool,
    lines: BTreeMap<u8, Link>,
    turn: u8,
    /// When he was here last, with letters that came
    pub goneAt: Instant,
    /// He has gone for good.
    pub hasLeft: bool,
    /// When he has come last while this machine did not lead
    pub knockedAt: Option<Instant>,

    /// The letters that begin anew count this up, and so many times his page has asked for it
    pub series: u32,
    again: u32,
    anew: Measure,
    letters: u32,
    pub view: View,
    /// What his page has confirmed since somebody took it: the newest letter, and the 64 before it
    pub confirmed: Vec<(u32, u64)>,
    /// He has had a letter of this series on his screen.
    pub isReady: bool,
    /// Something has come from him since his letters began anew because nothing came.
    isHeard: bool,
    pub flow: Flow,

    /// From `newsFirst` on, each with when it was sent
    news: Vec<(Vec<u8>, Option<Instant>)>,
    newsFirst: u32,
    /// Which of them says what match this is, and whom he plays in it
    setupAt: Option<u32>,
    /// They were too many, and he is told all of it when he comes.
    isForgotten: bool,
    /// So many of his blocks are here, and those that came too early
    pub heard: u32,
    early: BTreeMap<u32, UpBlock>,
    /// Since when one is missing, and in how many packets there were later ones
    gap: Option<(Instant, u32)>,
    talk: Measure,
    owes: Option<Instant>,
    ping: Option<(u32, Instant)>,
}
impl Person {
    fn new(ticket: Ticket, slot: u8, most: f64, now: Instant) -> Person {
        Person {
            ticket,
            slot,
            life: None,
            isMet: false,
            goesOn: false,
            lines: BTreeMap::new(),
            turn: 0,
            goneAt: now,
            hasLeft: ticket == NOBODY,
            knockedAt: None,
            series: 0,
            again: 0,
            anew: Measure::new(ANEW, ANEWS, now),
            letters: 0,
            view: View::default(),
            confirmed: Vec::new(),
            isReady: false,
            isHeard: false,
            flow: Flow::new(now, most),
            news: Vec::new(),
            newsFirst: 0,
            setupAt: None,
            isForgotten: false,
            heard: 0,
            early: BTreeMap::new(),
            gap: None,
            talk: Measure::new(TALK, TALKS, now),
            owes: None,
            ping: None,
        }
    }
    pub fn isHere(&self) -> bool {
        !self.lines.is_empty()
    }
    /// Letters that come are for him to read, and he reads them.
    pub fn sees(&self) -> bool {
        self.isHere() && self.isReady
    }
    /// Whether a letter for him makes sense now. A page that stands still, or behind a line that is stuck, gets none until something comes from it again, and then all anew: else whatever comes and goes in the match would pile up for it here.
    pub fn listens(&mut self, now: Instant) -> bool {
        if self.isHeard && self.flow.waits(now) > SILENT {
            self.restart();
            self.isHeard = false
        }
        // Whoever has lost gets letters for somebody else. One that came before he knows that he could not read.
        let knowsWhom = self.setupAt.is_none_or(|at| self.newsFirst > at);
        self.isHere() && self.isHeard && knowsWhom
    }
    /// His page has had news of this match already, from this program or from another one.
    pub fn hasHeard(&self) -> bool {
        self.newsFirst > 0
    }
    /// `knows`: it is no news for him who he is, and his letters need not wait until he has read it.
    pub fn tellSetup(&mut self, setup: &News, knows: bool) {
        self.tell(setup);
        self.setupAt = if knows { None } else { Some(self.newsFirst + self.news.len() as u32 - 1) }
    }
    pub fn tell(&mut self, news: &News) {
        self.tellBytes(news.write())
    }
    pub fn tellBytes(&mut self, news: Vec<u8>) {
        if self.news.len() >= KEPT {
            self.news.clear();
            self.newsFirst = 0;
            self.isMet = false;
            self.isForgotten = true
        }
        if !self.isForgotten {
            self.news.push((news, None))
        }
    }
    /// All letters begin anew. The one who makes them has to do the same.
    pub fn restart(&mut self) {
        self.series += 1;
        self.letters = 0;
        self.confirmed.clear();
        self.isReady = false;
        self.flow.restart()
    }
    /// The line that is the emptiest, each in its turn
    fn line(&mut self) -> Option<&Link> {
        self.turn = (self.turn + 1) % 3;
        let turn = self.turn;
        self.lines.iter().min_by_key(|(number, link)| (link.waiting.load(Relaxed), (**number + 3 - turn) % 3)).map(|(_, link)| link)
    }
    /// How many bytes a letter may have now. None: his line takes none.
    pub fn room(&mut self, now: Instant, lettersPerSecond: f64) -> Option<usize> {
        // What a line has not even taken yet says more than any answer.
        if self.line()?.waiting.load(Relaxed) > 0 { None } else { self.flow.room(now, lettersPerSecond) }
    }
    /// A packet with this letter, or without one when something else is due.
    pub fn packet(&mut self, letter: Option<Due>, now: Instant) -> Option<(Number, Vec<u8>)> {
        let isDue = |sent: &Option<Instant>, roundTrip: f64| sent.is_none_or(|at| now.duration_since(at).as_secs_f64() * 1000.0 > roundTrip + AGAIN);
        let roundTrip = self.flow.roundTrip;
        let from = self.news.iter().position(|(_, sent)| isDue(sent, roundTrip));
        if letter.is_none() && from.is_none() && self.owes.is_none_or(|since| now.duration_since(since) < ANSWERS) {
            return None;
        }
        let link = self.line()?.number;
        let (mut first, mut blocks) = (0, Vec::new());
        if let Some(from) = from {
            first = self.newsFirst + from as u32;
            let mut size = 0;
            for (bytes, sent) in self.news[from..].iter_mut().take(64) {
                size += bytes.len();
                if size > TOGETHER && !blocks.is_empty() {
                    break;
                }
                *sent = Some(now);
                blocks.push(bytes.clone())
            }
        }
        let pong = self.ping.take().map(|(id, at)| (id, now.duration_since(at).as_millis() as u32));
        let down = Down {
            letter: letter.map(|Due { at, speed, bytes, .. }| Letter { series: self.series, at, speed, bytes }),
            heard: Some(self.heard).filter(|heard| *heard > 0),
            news: from.map(|_| (first, &blocks[..])),
            pong,
            ..Default::default()
        };
        let bytes = down.write();
        self.owes = None;
        if let Some(Due { room, .. }) = letter {
            self.flow.isSent(self.letters, bytes.len(), room, now);
            self.letters += 1
        }
        Some((link, bytes))
    }
    fn hear(&mut self, up: Up, at: Instant) -> Vec<UpBlock> {
        self.owes.get_or_insert(at);
        self.isHeard = true;
        if let Some(view) = up.view {
            self.view = view
        }
        if let Some(ping) = up.ping {
            self.ping = Some((ping, at))
        }
        if let Some(news) = up.news {
            let here = news.saturating_sub(self.newsFirst).min(self.news.len() as u32);
            self.news.drain(..here as usize);
            self.newsFirst += here
        }
        if let Some(again) = up.again
            && again > self.again
            && self.anew.takes(1.0, at)
        {
            self.again = again;
            self.restart()
        } else if let Some(it) = up.letters
            && it.series == self.series
            && it.newest < self.letters
        {
            self.flow.arrived(it.newest, it.held, at);
            if self.confirmed.len() == CONFIRMED {
                self.confirmed.remove(0);
            }
            self.confirmed.push((it.newest, it.before));
            self.isReady = true
        }
        if let Some((first, blocks)) = up.blocks {
            if !blocks.is_empty() {
                self.seeWhatIsMissing(first, at)
            }
            for (number, block) in (first..).zip(blocks) {
                if number >= self.heard && number - self.heard < EARLY {
                    self.early.insert(number, block);
                }
            }
        }
        // Whoever says too much is heard more slowly, and nobody else notices.
        let mut said = Vec::new();
        while let Some(block) = self.early.get(&self.heard)
            && self.talk.takes(1.0 + if let UpBlock::Order { bytes, .. } = block { bytes.len() as f64 / LONG } else { 0.0 }, at)
        {
            said.extend(self.early.remove(&self.heard));
            self.heard += 1
        }
        said
    }
    /// `first`: the first block of a packet. What a page has not been told to be here it sends again and again, the oldest first.
    fn seeWhatIsMissing(&mut self, first: u32, at: Instant) {
        let next = self.early.first_key_value().map_or(first, |(early, _)| first.min(*early));
        if next <= self.heard {
            return self.gap = None;
        }
        let (since, count) = self.gap.unwrap_or((at, 0));
        self.gap = Some((since, count + 1));
        if count + 1 >= MISSED && at.saturating_duration_since(since) > MISSING {
            (self.heard, self.gap) = (next, None)
        }
    }
}

/// A letter that goes out now: when it was due, how fast the clock goes, and how many bytes it could have had
#[derive(Clone, Copy)]
pub struct Due<'a> {
    pub at: u32,
    pub speed: u32,
    pub bytes: &'a [u8],
    pub room: usize,
}
/// What others have to know of somebody
pub enum Said {
    /// He is here, with a page that is new to this program or not. Then he has to be told of the match.
    Came {
        who: usize,
        isNew: bool,
    },
    Block {
        who: usize,
        block: UpBlock,
    },
}
/// Three lines of one page
#[derive(Default)]
struct Bundle {
    who: Option<usize>,
}
#[derive(Default)]
pub struct People {
    pub all: Vec<Person>,
    most: f64,
    bundles: BTreeMap<String, Bundle>,
    /// Of each link the name of its bundle, and which of the three it is
    links: BTreeMap<Number, (String, u8, Link)>,
}
impl People {
    /// `most`: bytes a second that are ever of use to one of them
    pub fn new(seats: &[Seat], most: f64) -> People {
        let mut people = People { most, ..Default::default() };
        seats.iter().enumerate().for_each(|(who, it)| people.sit(who, it));
        people
    }
    /// At the place that Setup::placeFor says
    pub fn sit(&mut self, who: usize, seat: &Seat) {
        let mut person = Person::new(seat.ticket, seat.slot, self.most, Instant::now());
        let Some(old) = self.all.get_mut(who) else { return self.all.push(person) };
        person.series = old.series + 1; // The letters of who sat there before are none of his.
        *old = person
    }
    /// He has been sent away, and his ticket is good for nothing any more.
    pub fn unseat(&mut self, net: &Net, who: usize) {
        let person = &mut self.all[who];
        (person.ticket, person.hasLeft) = (NOBODY, true);
        self.end(net, who, Closed::Over);
        self.bundles.values_mut().filter(|it| it.who == Some(who)).for_each(|it| it.who = None)
    }
    /// He comes from another computer, with this ticket. Until then he is gone, and the page that had the old one is nobody's.
    pub fn again(&mut self, net: &Net, who: usize, ticket: Ticket) {
        self.all[who].ticket = ticket;
        self.end(net, who, Closed::Elsewhere);
        self.bundles.values_mut().filter(|it| it.who == Some(who)).for_each(|it| it.who = None)
    }
    /// What comes from a guest. `leads`: whether this program plays the match. If not he is only counted.
    pub fn hear(&mut self, net: &Net, event: Event, leads: bool) -> Vec<Said> {
        match event {
            Event::Opened { link, path } => {
                let name = path.rsplit('/').next().unwrap_or_default();
                let Some((name, number)) = name.split_at_checked(32) else { return Vec::new() };
                let bundle = self.bundles.entry(name.into()).or_default();
                let number = number.parse::<u8>().unwrap_or(0) % 3;
                if let Some(who) = bundle.who {
                    link.know();
                    self.all[who].lines.insert(number, link.clone());
                }
                // There is one of each: whoever opens it again has lost the one before.
                let old = self.links.iter().find(|(_, (other, at, _))| other == name && *at == number).map(|(old, _)| *old);
                self.links.insert(link.number, (name.into(), number, link));
                if let Some(old) = old {
                    self.close(net, old)
                }
                Vec::new()
            }
            Event::Closed { link } => {
                self.closed(link);
                Vec::new()
            }
            Event::Woken => Vec::new(),
            Event::Message { link, bytes, at } => self.message(net, link, &bytes, at, leads),
        }
    }
    fn closed(&mut self, link: Number) {
        let Some((name, number, _)) = self.links.remove(&link) else { return };
        let who = self.bundles.get(&name).and_then(|it| it.who);
        if !self.links.values().any(|(other, ..)| *other == name) {
            self.bundles.remove(&name);
        }
        let Some(person) = who.map(|who| &mut self.all[who]) else { return };
        if person.lines.get(&number).is_some_and(|it| it.number == link) {
            person.lines.remove(&number);
        }
    }
    /// He is not heard over this one any more.
    fn close(&mut self, net: &Net, link: Number) {
        net.close(link);
        self.closed(link)
    }
    fn refuse(&self, net: &Net, link: Number, why: Closed) {
        net.send([(link, Down { closed: Some(why), ..Default::default() }.write())]);
        net.close(link)
    }
    fn message(&mut self, net: &Net, link: Number, bytes: &[u8], at: Instant, leads: bool) -> Vec<Said> {
        let Some((name, ..)) = self.links.get(&link) else { return Vec::new() };
        let name = name.clone();
        let Ok(up) = Up::read(bytes) else {
            self.refuse(net, link, Closed::Malformed);
            return Vec::new();
        };
        let mut all = Vec::new();
        let mut who = self.bundles.get(&name).and_then(|it| it.who);
        if who.is_none() {
            // One of three lines that was opened again after the others had been forgotten here, or the relay has led him here from a machine that is gone: he says anew who he is.
            let Some(hello) = up.hello else {
                if leads {
                    net.send([(link, Down { anew: true, ..Default::default() }.write())])
                }
                return Vec::new();
            };
            let Some(found) = self.find(&hello.ticket) else {
                self.refuse(net, link, Closed::Ticket);
                return Vec::new();
            };
            if self.all[found].hasLeft {
                self.refuse(net, link, Closed::Over);
                return Vec::new();
            }
            // Whoever follows keeps what he says, for when it leads: `Stand::follow`.
            if !leads {
                self.all[found].knockedAt = Some(at);
                if let Some((.., line)) = self.links.get(&link) {
                    line.know()
                }
                return Vec::new();
            }
            // Without a word he comes again a little later.
            if !self.all[found].anew.takes(1.0, at) {
                self.close(net, link);
                return Vec::new();
            }
            all.push(self.comes(net, found, &name, hello));
            who = Some(found)
        }
        let Some(who) = who else { return all };
        all.extend(self.all[who].hear(up, at).into_iter().map(|block| Said::Block { who, block }));
        all
    }
    /// Compares all of them, so that the time it takes says nothing.
    fn find(&self, ticket: &Ticket) -> Option<usize> {
        let differs = |other: &Ticket| ticket.iter().zip(other).fold(0, |all, (a, b)| all | (a ^ b));
        self.all.iter().enumerate().fold(None, |found, (who, person)| if differs(&person.ticket) == 0 { Some(who) } else { found })
    }
    fn comes(&mut self, net: &Net, who: usize, name: &str, hello: Hello) -> Said {
        let old: Vec<Link> = std::mem::take(&mut self.all[who].lines).into_values().collect();
        // Of the same page an older connection may come through last. Any other page of his has to hear that he sits elsewhere now.
        for link in old {
            if self.all[who].life != Some(hello.life) {
                net.send([(link.number, Down { closed: Some(Closed::Elsewhere), ..Default::default() }.write())])
            }
            self.close(net, link.number)
        }
        self.bundles.values_mut().filter(|it| it.who == Some(who)).for_each(|it| it.who = None);
        let person = &mut self.all[who];
        self.bundles.entry(name.into()).or_default().who = Some(who);
        for (_, number, link) in self.links.values().filter(|(it, ..)| it == name) {
            link.know();
            person.lines.insert(*number, link.clone());
        }
        // Of a page that this program has never seen, `heard` is what the log says when it is of another program: see play.rs. What others have been told before he came is not news for him: all of it is told him now.
        let isNew = person.life != Some(hello.life) || !person.isMet;
        person.goesOn = person.life == Some(hello.life) && !person.isMet;
        if isNew {
            if person.life != Some(hello.life) {
                person.heard = 0
            }
            person.life = Some(hello.life);
            person.isMet = true;
            person.early.clear();
            person.gap = None;
            person.news.clear();
            person.newsFirst = hello.news;
            person.isForgotten = false;
            person.again = 0
        }
        // What was on its way over the old lines is lost, so he gets everything anew.
        person.series = person.series.max(hello.series);
        person.restart();
        person.isReady = person.goesOn;
        for (_, sent) in &mut person.news {
            *sent = None
        }
        Said::Came { who, isNew }
    }
    /// The match is over for him, or for all.
    pub fn end(&mut self, net: &Net, who: usize, why: Closed) {
        for link in std::mem::take(&mut self.all[who].lines).into_values() {
            self.refuse(net, link.number, why)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn of_somebody_who_confirms_nothing_not_everything_is_kept() {
        let now = Instant::now();
        let mut person = Person::new([1; 16], 0, 40_000.0, now);
        person.life = Some(1);
        (0..50 * KEPT).for_each(|_| person.tell(&News::Seat { slot: 1, is: Is::Here }));
        assert!(person.news.len() <= KEPT && person.isForgotten && person.newsFirst == 0);
        (0..1000).for_each(|before| {
            person.letters = 1;
            person.hear(Up { letters: Some(Confirmed { series: 0, newest: 0, before, held: 0 }), ..Default::default() }, now);
        });
        assert_eq!((person.confirmed.len(), person.confirmed.last()), (CONFIRMED, Some(&(0, 999))))
    }
}
