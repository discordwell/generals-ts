//! Lines of our own: the second machine, which follows the match, and the relay, which says what shall be played. Both have to say the key before anything else.

use crate::along::{Came, There};
use crate::bytes::*;
use crate::form::Ticket;
use crate::log::Past;
use crate::net::{Event, Link, Net, Number};
use crate::setup::{MOST_MAP, MOST_TEXT, Setup};
use crate::{SPARE, STEER};
use std::collections::BTreeMap;
use std::time::{Duration, Instant};

/// So often the relay hears how the match stands.
const TELLS: Duration = Duration::from_secs(1);

/// Bytes of a match that go to the relay at once, and as often: then nothing else waits behind them.
const PIECE: usize = 1 << 16;
/// So large may one be that was saved.
const MOST_SAVED: usize = 1 << 28;

/// A match that shall begin
#[derive(Debug, Default, PartialEq)]
pub struct Next {
    pub setup: Setup,
    /// The slots of those who have a place in it and are not there. Only where it goes on with one that was saved.
    pub absent: Vec<u8>,
    /// That one, as `log::forAnotherDay` has made it, or nothing
    pub saved: Vec<u8>,
    /// This machine has played it along, and leads it from here on.
    pub there: Option<Box<There>>,
}
/// What the relay wants: src/net/machines.ts has the same forms.
#[derive(Debug, PartialEq)]
pub enum Wish {
    Begin(Next),
    Seat {
        of: String,
        ticket: Ticket,
        name: String,
    },
    End {
        of: String,
    },
    /// He has been sent away.
    Unseat {
        of: String,
        ticket: Ticket,
    },
    /// The host ends it: all see the score.
    Over {
        of: String,
    },
    /// It goes on from the last state that is kept of this second of it, or of an earlier one.
    Back {
        of: String,
        seconds: u32,
    },
    /// Somebody else is the host of the room.
    Host {
        of: String,
        ticket: Ticket,
    },
    /// He is called so from now on.
    Name {
        of: String,
        ticket: Ticket,
        name: String,
    },
    /// Somebody who has come late takes the army of the computer in this slot.
    Sit {
        of: String,
        ticket: Ticket,
        name: String,
        slot: u8,
    },
    /// Who had the ticket `was` comes from another computer, and has this one from now on.
    Again {
        of: String,
        was: Ticket,
        ticket: Ticket,
    },
    /// The host wants to go on another day.
    Save {
        of: String,
    },
    /// A piece of a match that begins soon, from this place on
    Saved {
        of: String,
        at: usize,
        bytes: Vec<u8>,
    },
    /// For a while it says each second of the match, for the window of a stream: with the ground first when the relay has none of this match.
    Stream {
        of: String,
        wantsGround: bool,
    },
    /// The pages of a room work this match out. This machine shall play it along, from the state that has come in pieces before.
    Along {
        of: String,
        settings: String,
        /// As in `Setup`
        map: Vec<u8>,
        state: Vec<u8>,
    },
    /// What the room has in its next frames: along.rs
    Frames {
        of: String,
        bytes: Vec<u8>,
    },
    /// It leads it, from behind the last of these.
    Leads(Setup),
    /// An order that somebody gave when his page did not know it yet
    Order {
        of: String,
        slot: u8,
        bytes: Vec<u8>,
    },
}
/// So much may come at once of the frames of a room, and so large is an order at most.
const MOST_FRAMES: u32 = 1 << 22;
impl Wish {
    fn read(mut bytes: &[u8]) -> Read<Wish> {
        let from = &mut bytes;
        let wish = match byte(from)? {
            0 => {
                let (setup, count) = (Setup::read(from)?, upTo(from, 64)?);
                let absent = (0..count).map(|_| Ok(upTo(from, 63)? as u8)).collect::<Read<_>>()?;
                Wish::Begin(Next { setup, absent, ..Default::default() })
            }
            1 => Wish::Seat { of: text(from, 40)?, ticket: exactly(from)?, name: text(from, 60)? },
            2 => Wish::End { of: text(from, 40)? },
            3 => Wish::Unseat { of: text(from, 40)?, ticket: exactly(from)? },
            4 => Wish::Over { of: text(from, 40)? },
            5 => Wish::Back { of: text(from, 40)?, seconds: uint(from)? },
            6 => Wish::Host { of: text(from, 40)?, ticket: exactly(from)? },
            7 => Wish::Name { of: text(from, 40)?, ticket: exactly(from)?, name: text(from, 60)? },
            8 => Wish::Sit { of: text(from, 40)?, ticket: exactly(from)?, name: text(from, 60)?, slot: upTo(from, 63)? as u8 },
            9 => Wish::Again { of: text(from, 40)?, was: exactly(from)?, ticket: exactly(from)? },
            10 => Wish::Save { of: text(from, 40)? },
            11 => Wish::Saved { of: text(from, 40)?, at: uint(from)? as usize, bytes: blob(from, PIECE as u32)?.to_vec() },
            12 => Wish::Stream { of: text(from, 40)?, wantsGround: upTo(from, 1)? == 1 },
            13 => Wish::Along { of: text(from, 40)?, settings: text(from, MOST_TEXT)?, map: blob(from, MOST_MAP)?.to_vec(), state: Vec::new() },
            14 => Wish::Frames { of: text(from, 40)?, bytes: blob(from, MOST_FRAMES)?.to_vec() },
            15 => Wish::Leads(Setup::read(from)?),
            16 => Wish::Order { of: text(from, 40)?, slot: upTo(from, 63)? as u8, bytes: blob(from, MOST_FRAMES)?.to_vec() },
            _ => return Err(Malformed),
        };
        if from.is_empty() { Ok(wish) } else { Err(Malformed) }
    }
}
/// How this machine stands
#[derive(Clone, Default, PartialEq)]
pub struct Stands {
    /// The match that it leads, or nothing
    pub of: String,
    pub seconds: u32,
    pub here: u32,
    pub isOver: bool,
    /// The second of the last state from at least a minute ago, to which it can go back, or 0
    pub back: u32,
}
impl Stands {
    fn write(&self) -> Vec<u8> {
        let to = &mut Writer::default();
        to.byte(0);
        to.text(&self.of);
        to.uint(self.seconds);
        to.uint(self.here);
        to.flag(self.isOver);
        to.uint(self.back);
        std::mem::take(&mut to.0)
    }
}

/// What a computer has, whose army somebody can take who comes late
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Army {
    pub slot: u8,
    /// The number of its army in the files
    pub side: u32,
    pub units: u32,
    pub buildings: u32,
}
fn armies(of: &str, all: &[Army]) -> Vec<u8> {
    let to = &mut Writer::default();
    to.byte(2);
    to.text(of);
    to.uint(all.len() as u32);
    for Army { slot, side, units, buildings } in all {
        [u32::from(*slot), *side, *units, *buildings].into_iter().for_each(|it| to.uint(it))
    }
    std::mem::take(&mut to.0)
}

/// For the window of a stream: the ground and who takes part, as rust/warmap writes them
fn ground(of: &str, bytes: &[u8]) -> Vec<u8> {
    let to = &mut Writer::default();
    to.byte(4);
    to.text(of);
    to.blob(bytes);
    std::mem::take(&mut to.0)
}
/// And a second of the match. `names`: of the people who play, by their slots
fn second(of: &str, names: &[(u8, String)], bytes: &[u8]) -> Vec<u8> {
    let to = &mut Writer::default();
    to.byte(5);
    to.text(of);
    to.uint(names.len() as u32);
    for (slot, name) in names {
        to.uint(u32::from(*slot));
        to.text(name)
    }
    to.blob(bytes);
    std::mem::take(&mut to.0)
}

fn cameTo(of: &str, Came { frame, words }: &Came) -> Vec<u8> {
    let to = &mut Writer::default();
    to.byte(6);
    to.text(of);
    to.uint(*frame);
    to.uint(words.len() as u32);
    for (frame, word) in words {
        to.uint(*frame);
        to.word(*word)
    }
    std::mem::take(&mut to.0)
}

/// How a match has ended
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum How {
    /// One side is left.
    Won,
    /// The host has ended it.
    Ended,
    /// Nobody was there any more.
    Left,
}
/// One who took part in it, by his slot and not by his name
#[derive(Clone, Debug, PartialEq)]
pub struct Row {
    pub slot: u8,
    /// His army, as the files call it
    pub side: String,
    /// At the end a computer led it.
    pub isLed: bool,
    pub hasWon: bool,
    /// The second in which he was out
    pub out: Option<u32>,
    /// Units built, lost and destroyed, the same of buildings, and what he has earned
    pub numbers: [u32; 7],
}
/// What stays of a match that is over: src/net/record.ts has the same form.
pub struct Record {
    pub seconds: u32,
    pub how: How,
    /// Without the seed
    pub settings: String,
    pub players: Vec<Row>,
    /// What was ordered in it lies on this machine.
    pub past: Option<Past>,
}
impl Record {
    fn write(&self, of: &str) -> Vec<u8> {
        let to = &mut Writer::default();
        to.byte(7);
        to.text(of);
        to.text(&self.settings);
        to.uint(self.seconds);
        to.byte(self.how as u8);
        to.uint(self.players.len() as u32);
        for Row { slot, side, isLed, hasWon, out, numbers } in &self.players {
            to.uint(u32::from(*slot));
            to.text(side);
            to.flag(*isLed);
            to.flag(*hasWon);
            to.uint(out.map_or(0, |it| it + 1));
            numbers.iter().for_each(|it| to.uint(*it))
        }
        to.uint(u32::from(self.past.is_some()));
        if let Some(Past { name, sum, size }) = &self.past {
            to.text(name);
            to.put(sum);
            to.uint(*size)
        }
        std::mem::take(&mut to.0)
    }
}
/// This one does not begin here: another one is played.
fn busy(of: &str) -> Vec<u8> {
    let to = &mut Writer::default();
    to.byte(8);
    to.text(of);
    std::mem::take(&mut to.0)
}

/// This match does not begin: its map is broken, or asks for something that the rules do not have.
fn cannot(of: &str) -> Vec<u8> {
    let to = &mut Writer::default();
    to.byte(1);
    to.text(of);
    std::mem::take(&mut to.0)
}

#[derive(PartialEq, Clone, Copy)]
enum Kind {
    Friend,
    Relay,
}
struct One {
    kind: Kind,
    link: Link,
    isKnown: bool,
}
pub enum Heard {
    /// The second machine is here, and needs the whole match.
    Friend(Number),
    /// It says something of what it has kept.
    OfFriend(Vec<u8>),
    Wish(Wish),
    /// It was something of ours, and is done.
    Nothing,
    /// It comes from a guest.
    Other(Event),
}
pub struct Ours {
    key: Vec<u8>,
    all: BTreeMap<Number, One>,
    told: Option<(Stands, Instant)>,
    /// What has come of a match that was saved, and which one it is
    saved: (String, Vec<u8>),
    /// What goes to the relay of this one: its name, the second of it, all of it, and how much has gone
    /// To the relay that has asked last, and not to the others, which have other rooms
    gives: Option<(Number, String, u32, Vec<u8>, usize)>,
    asked: Option<Number>,
}
impl Ours {
    pub fn new(key: &str) -> Ours {
        Ours { key: key.into(), all: BTreeMap::new(), told: None, saved: Default::default(), gives: None, asked: None }
    }
    pub fn hear(&mut self, net: &Net, event: Event) -> Heard {
        match event {
            Event::Opened { link, path } if path == SPARE || path == STEER => {
                let kind = if path == SPARE { Kind::Friend } else { Kind::Relay };
                self.all.insert(link.number, One { kind, link, isKnown: false });
                Heard::Nothing
            }
            Event::Closed { link } if self.all.contains_key(&link) => {
                self.all.remove(&link);
                Heard::Nothing
            }
            Event::Message { link, bytes, .. } if self.all.contains_key(&link) => {
                let Some(one) = self.all.get_mut(&link) else { return Heard::Nothing };
                if !one.isKnown {
                    let isRight = bytes.len() == self.key.len() && bytes.iter().zip(&self.key).fold(0, |all, (a, b)| all | (a ^ b)) == 0;
                    if !isRight {
                        self.all.remove(&link);
                        net.close(link);
                        return Heard::Nothing;
                    }
                    one.isKnown = true;
                    one.link.know();
                    self.told = None;
                    return if one.kind == Kind::Friend { Heard::Friend(link) } else { Heard::Nothing };
                }
                if one.kind == Kind::Friend {
                    return Heard::OfFriend(bytes);
                }
                match Wish::read(&bytes) {
                    Ok(Wish::Saved { of, at, bytes }) => {
                        if at == 0 {
                            self.saved = (of.clone(), Vec::new())
                        }
                        if self.saved.0 == of && self.saved.1.len() == at && at + bytes.len() <= MOST_SAVED {
                            self.saved.1.extend(bytes)
                        }
                        Heard::Nothing
                    }
                    Ok(Wish::Begin(next)) => {
                        let (of, saved) = std::mem::take(&mut self.saved);
                        Heard::Wish(Wish::Begin(Next { saved: if of == next.setup.name { saved } else { Vec::new() }, ..next }))
                    }
                    Ok(Wish::Along { of, settings, map, .. }) => {
                        let (whose, state) = std::mem::take(&mut self.saved);
                        Heard::Wish(Wish::Along { state: if whose == of { state } else { Vec::new() }, of, settings, map })
                    }
                    Ok(wish) => {
                        self.asked = Some(link);
                        Heard::Wish(wish)
                    }
                    Err(_) => {
                        net.close(link);
                        Heard::Nothing
                    }
                }
            }
            other => Heard::Other(other),
        }
    }
    fn known(&self, kind: Kind) -> impl Iterator<Item = Number> {
        self.all.iter().filter(move |(_, it)| it.isKnown && it.kind == kind).map(|(link, _)| *link)
    }
    /// Somebody plays the match along, keeps its states and compares the sums.
    pub fn hasFriends(&self) -> bool {
        #[cfg(target_family = "wasm")]
        if crate::net::isFollowed() {
            return true;
        }
        self.known(Kind::Friend).next().is_some()
    }
    /// For the second machine
    pub fn send(&self, net: &Net, bytes: &[u8]) {
        net.send(self.known(Kind::Friend).map(|link| (link, bytes.to_vec())))
    }
    /// For the relay: each second, and at once when something else is played.
    pub fn tell(&mut self, net: &Net, stands: Stands) {
        let isNew =
            self.told.as_ref().is_none_or(|(last, at)| at.elapsed() > TELLS || (&last.of, last.isOver, last.back) != (&stands.of, stands.isOver, stands.back));
        if isNew {
            let bytes = stands.write();
            net.send(self.known(Kind::Relay).map(|link| (link, bytes.clone())));
            self.told = Some((stands, Instant::now()))
        }
    }
    /// The match as it was at this second, for another day. It goes in pieces, one with each call of `goOnGiving`.
    pub fn give(&mut self, of: &str, seconds: u32, bytes: Vec<u8>) {
        if cfg!(target_family = "wasm") {
            // Over the line of a player it has to go packed, and slowly beside the letters: the page does both.
            page::say("save", &[&seconds.to_le_bytes()[..], &bytes].concat())
        } else {
            self.gives = self.asked.map(|link| (link, of.into(), seconds, bytes, 0))
        }
    }
    /// The next one
    fn piece(&self) -> Option<(Number, Vec<u8>)> {
        let (link, of, seconds, all, at) = self.gives.as_ref()?;
        let to = &mut Writer::default();
        to.byte(3);
        to.text(of);
        [*seconds, all.len() as u32, *at as u32].into_iter().for_each(|it| to.uint(it));
        to.blob(&all[*at..all.len().min(*at + PIECE)]);
        Some((*link, std::mem::take(&mut to.0)))
    }
    /// `count` of them at once
    pub fn goOnGiving(&mut self, net: &Net, count: u32) {
        for _ in 0..count {
            let Some(piece) = self.piece() else { return };
            net.send([piece]);
            self.gives = self.gives.take().map(|(link, of, seconds, all, at)| (link, of, seconds, all, at + PIECE)).filter(|(.., all, at)| *at < all.len())
        }
    }
    pub fn armies(&self, net: &Net, of: &str, all: &[Army]) {
        net.send(self.known(Kind::Relay).map(|link| (link, armies(of, all))))
    }
    pub fn ground(&self, net: &Net, of: &str, bytes: &[u8]) {
        net.send(self.known(Kind::Relay).map(|link| (link, ground(of, bytes))))
    }
    pub fn second(&self, net: &Net, of: &str, names: &[(u8, String)], bytes: &[u8]) {
        net.send(self.known(Kind::Relay).map(|link| (link, second(of, names, bytes))))
    }
    /// How far this machine has played it along
    pub fn came(&self, net: &Net, of: &str, came: &Came) {
        net.send(self.known(Kind::Relay).map(|link| (link, cameTo(of, came))))
    }
    pub fn record(&self, net: &Net, of: &str, record: &Record) {
        net.send(self.known(Kind::Relay).map(|link| (link, record.write(of))))
    }
    pub fn busy(&self, net: &Net, of: &str) {
        net.send(self.known(Kind::Relay).map(|link| (link, busy(of))))
    }
    pub fn cannot(&self, net: &Net, of: &str) {
        net.send(self.known(Kind::Relay).map(|link| (link, cannot(of))))
    }
    /// This machine does not lead any more, or not yet: whoever follows it has to look elsewhere.
    pub fn sendAway(&mut self, net: &Net) {
        let friends: Vec<Number> = self.all.iter().filter(|(_, it)| it.kind == Kind::Friend).map(|(link, _)| *link).collect();
        for link in friends {
            self.all.remove(&link);
            net.close(link)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::setup::Seat;

    /// The lines that test/machines.test.ts writes of the same values
    fn line(number: usize) -> Vec<u8> {
        let hex = include_str!("wishes.txt").lines().nth(number).expect("so many lines");
        (0..hex.len() / 2).map(|i| u8::from_str_radix(&hex[2 * i..2 * i + 2], 16).expect("hexadecimal digits")).collect()
    }
    #[test]
    fn the_relay_and_this_program_mean_the_same() {
        let seat =
            |slot: u8, name: &str| Seat { ticket: std::array::from_fn(|i| (i as u8).wrapping_add(slot)), slot, name: name.into(), away: u32::from(slot) / 5 };
        let setup = Setup {
            name: "abc-2".into(),
            number: 2,
            settings: "US=1;S=HP1:;".into(),
            steps: 60,
            wait: crate::setup::Waiting { each: 20, inAll: 300, then: crate::setup::Then::Lost },
            strength: 1,
            watchDelay: 180,
            gathering: 120,
            seats: vec![seat(0, "Änne"), seat(255, "W")],
            host: std::array::from_fn(|i| i as u8),
            map: vec![80, 75, 5, 6],
        };
        let all = [
            Wish::Begin(Next { setup: setup.clone(), absent: vec![3], ..Default::default() }),
            Wish::Seat { of: "abc-2".into(), ticket: [7; 16], name: "Zoë".into() },
            Wish::End { of: "abc-2".into() },
        ];
        all.iter().enumerate().for_each(|(i, wish)| assert_eq!(Wish::read(&line(i)).as_ref(), Ok(wish)));
        assert_eq!(Stands { of: "abc-2".into(), seconds: 300, here: 8, isOver: true, back: 240 }.write(), line(3));
        assert_eq!(cannot("abc-2"), line(4));
        assert_eq!(Wish::read(&line(5)), Ok(Wish::Unseat { of: "abc-2".into(), ticket: [7; 16] }));
        let of = || "abc-2".to_string();
        let more = [
            Wish::Over { of: of() },
            Wish::Back { of: of(), seconds: 240 },
            Wish::Host { of: of(), ticket: std::array::from_fn(|i| (i as u8).wrapping_add(255)) },
            Wish::Name { of: of(), ticket: std::array::from_fn(|i| i as u8), name: "Player 12".into() },
            Wish::Sit { of: of(), ticket: [7; 16], name: "Zoë".into(), slot: 12 },
        ];
        more.iter().enumerate().for_each(|(i, wish)| assert_eq!(Wish::read(&line(6 + i)).as_ref(), Ok(wish)));
        assert_eq!(armies("abc-2", &[Army { slot: 12, side: 4, units: 300, buildings: 9 }]), line(11));
        assert_eq!(Wish::read(&line(12)), Ok(Wish::Again { of: of(), was: [7; 16], ticket: [8; 16] }));
        assert_eq!(Wish::read(&line(13)), Ok(Wish::Save { of: of() }));
        assert_eq!(Wish::read(&line(14)), Ok(Wish::Saved { of: of(), at: 300, bytes: vec![1, 2, 3] }));
        let net = crate::tests::Table::new().net;
        let mut ours = Ours::new("key");
        ours.asked = Some(5);
        ours.give("abc-2", 7200, vec![1, 2, 3]);
        assert_eq!(ours.piece(), Some((5, line(15))));
        ours.goOnGiving(&net, 1);
        assert_eq!(ours.piece(), None);
        assert_eq!(Wish::read(&line(16)), Ok(Wish::Stream { of: of(), wantsGround: true }));
        assert_eq!(ground("abc-2", &[1, 2, 3]), line(17));
        assert_eq!(second("abc-2", &[(7, "Zoë".into())], &[4, 5]), line(18));
        let along = [
            Wish::Along { of: of(), settings: "S=HP1:;".into(), map: vec![80, 75], state: Vec::new() },
            Wish::Frames { of: of(), bytes: vec![2, 0, 0, 0, 1, 4] },
            Wish::Leads(setup),
            Wish::Order { of: of(), slot: 3, bytes: vec![9] },
        ];
        along.iter().enumerate().for_each(|(i, wish)| assert_eq!(Wish::read(&line(19 + i)).as_ref(), Ok(wish)));
        assert_eq!(cameTo("abc-2", &Came { frame: 300, words: vec![(280, 0xfedc_ba98), (300, 1)] }), line(23));
        let players = vec![
            Row { slot: 0, side: "America".into(), isLed: false, hasWon: true, out: None, numbers: [1, 2, 3, 4, 5, 6, 70000] },
            Row { slot: 12, side: "GLA".into(), isLed: true, hasWon: false, out: Some(0), numbers: [0; 7] },
        ];
        let past = Past { name: "1798801234".into(), sum: std::array::from_fn(|i| i as u8), size: 300 };
        let record = Record { seconds: 900, how: How::Ended, settings: "US=1;SD=0;S=HP1:;".into(), players, past: Some(past) };
        assert_eq!(record.write("abc-2"), line(24));
        assert_eq!(busy("abc-2"), line(25));
        assert_eq!(Wish::read(&line(3)), Err(Malformed))
    }
}
