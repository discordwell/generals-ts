//! A letter from the host to one player, written down once for both sides. It says what has changed since what this player is known to have, so a letter that is lost harms nobody and is never sent again.
//!
//! Both sides keep of each name the rows that were sent, with the numbers of their letters. The head of a letter says which letters have been confirmed, and the newest row out of one of these is what a change is said from.

use crate::bits::{Coded, Coder, Guesses, NUMBER, WIDE, oneOf, signed, whole, wide};
use crate::row::{F, FIELDS, KIND, LISTED, REST, Row, sayRow};
use std::collections::BTreeMap;

/// So many letters back a confirmation counts. Two seconds: whoever hears nothing for longer begins anew.
pub const WINDOW: i32 = 64;
/// A letter that comes so many letters later than a newer one is not read.
pub const LATEST_BY: i32 = 32;

/// The letter cannot be read, or the two sides no longer have the same: whoever reads has to ask for everything anew.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Spoilt;

#[derive(Clone)]
pub struct Version<T> {
    letter: i32,
    frame: i32,
    /// None: gone
    row: Option<T>,
    /// The letter from which on a newer one was confirmed.
    until: Option<i32>,
}
/// How a name is listed.
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Listed {
    /// Something has changed since a row that he has.
    Changed(Row),
    New(Row),
    Gone,
}
impl Listed {
    /// The place of its kind in `Letter::took`
    pub(crate) fn kind(&self) -> usize {
        match self {
            Listed::Gone => 0,
            Listed::Changed(_) => 1,
            Listed::New(_) => 2,
        }
    }
    pub fn row(&self) -> Option<&Row> {
        match self {
            Listed::Changed(row) | Listed::New(row) => Some(row),
            Listed::Gone => None,
        }
    }
}
#[derive(Clone, Default, Debug, PartialEq)]
pub struct Heard {
    pub kind: u8,
    pub number: u16,
    /// Names, or -1. When the first one has a name, the place is his and is not said.
    pub things: Vec<i32>,
    pub at: [i32; 3],
    pub end: Option<[i32; 3]>,
    pub more: Vec<i32>,
    /// Of what must not get lost: the same number is the same event, told again.
    pub serial: Option<u16>,
}
/// Of which thing or player a note is, and of which kind. In the order in which notes stand in a letter.
#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Debug)]
pub struct Key {
    pub kind: u8,
    pub isOfThing: bool,
    /// A name of a thing, or the number of a player
    pub about: u16,
}
#[derive(Default)]
pub struct Letter {
    pub number: i32,
    pub frame: i32,
    /// The newest letter that is confirmed, and of the WINDOW before it which ones: a bit for each, the one just before it is the lowest. -1 when there is none
    pub base: i32,
    pub confirmed: u64,
    /// Names go up to here.
    pub names: i32,
    /// By name
    pub listed: Vec<(u16, Listed)>,
    /// A cell and what it is now: 0 never seen, 1 seen once, 2 in sight. By cell.
    pub cells: Vec<(u32, u8)>,
    pub facts: Vec<i32>,
    pub events: Vec<Heard>,
    /// None: it is no longer there.
    pub notes: Vec<(Key, Option<Vec<i32>>)>,
    /// Of a writer: bytes that those who are gone, have changed and are new have taken (`Listed::kind`), the notes and the events
    pub(crate) took: [usize; 5],
}
/// The places of notes and events in it
pub(crate) const NOTE_KIND: usize = 3;
pub(crate) const EVENT_KIND: usize = 4;

const KINDS: u32 = 6;
const NUMBERS: u32 = 15;
const NOTES: u32 = 4;
const LATEST: usize = 31;
/// Marks of an event: it comes from a thing that has a name, is not on the ground, goes somewhere, has more things, more words, must not get lost
const MARKS: usize = 6;
mod G {
    use super::{KINDS, LATEST, MARKS, NOTES, NUMBER, REST, WIDE};
    pub const CONFIRMED: usize = REST;
    pub const FRAME: usize = CONFIRMED + 2;
    pub const NAMES: usize = FRAME + NUMBER;
    pub const FACTS: usize = NAMES + NUMBER;
    pub const FACT: usize = FACTS + NUMBER;
    pub const CELLS: usize = FACT + NUMBER;
    pub const CELL: usize = CELLS + NUMBER;
    pub const STATE: usize = CELL + NUMBER;
    pub const EVENTS: usize = STATE + 4;
    pub const EVENT: usize = EVENTS + NUMBER;
    pub const MARK: usize = EVENT + (1 << 5);
    pub const HIGH: usize = MARK + (MARKS << KINDS);
    pub const THINGS: usize = HIGH + NUMBER;
    pub const HAS_THING: usize = THINGS + NUMBER;
    pub const WORDS: usize = HAS_THING + 1;
    pub const WORD: usize = WORDS + NUMBER;
    pub const NOTES_: usize = WORD + 4 * WIDE;
    pub const NOTE: usize = NOTES_ + NUMBER;
    pub const ABOUT: usize = NOTE + (1 << (NOTES + 1));
    pub const IS_GONE: usize = ABOUT + 2 * NUMBER;
    pub const IS_AS_LONG: usize = IS_GONE + 1;
    pub const LONG: usize = IS_AS_LONG + (1 << NOTES);
    pub const HAS_TURNED: usize = LONG + NUMBER;
    pub const TO: usize = HAS_TURNED + (16 << NOTES);
    /// No guesses, but the 31 kinds of events that came last
    pub const LATEST_: usize = TO + (WIDE << NOTES);
    pub const ALL: usize = LATEST_ + LATEST;
}
pub const GUESSES: usize = G::ALL;

/// What one side has kept of the letters.
#[derive(Clone, Default)]
pub struct Memory {
    /// Of each name
    pub(crate) versions: Vec<Vec<Version<Box<Row>>>>,
    /// Of each name 1 + what `stateOf` says, when that stays so until another row is sent: the only one that he has is older than the window. Or 0
    quiet: Vec<u8>,
    facts: Vec<Version<Vec<i32>>>,
    pub(crate) notes: BTreeMap<Key, Vec<Version<Vec<i32>>>>,
    pub(crate) guesses: BTreeMap<i32, Guesses>,
    frames: BTreeMap<i32, i32>,
    /// Of each letter what it has said, and whether it has been confirmed by now.
    written: BTreeMap<i32, Written>,
}
#[derive(Clone)]
struct Written {
    names: Vec<u16>,
    notes: Vec<Key>,
    isSettled: bool,
}

/// The newest that both sides have when this letter is made. What lies before it is forgotten when no letter can come any more that goes on from there.
pub(crate) fn confirmed<'a, T>(versions: &'a mut Vec<Version<T>>, letter: &Head) -> Option<&'a Version<T>> {
    let found = versions.iter().rposition(|it| letter.isConfirmed(it.letter))?;
    // What is older than one that has been replaced was replaced before it. Of somebody who moves there are forty, and every letter asks.
    versions[..found].iter_mut().rev().take_while(|it| it.until.is_none()).for_each(|it| it.until = Some(letter.number));
    let over = versions[..found].iter().take_while(|it| it.until.is_some_and(|until| letter.number > until + LATEST_BY)).count();
    versions.drain(..over);
    versions.get(found - over)
}
impl<T> Version<T> {
    /// Its row and its letter, when it is there
    pub(crate) fn there(&self) -> Option<(&T, i32)> {
        self.row.as_ref().map(|row| (row, self.letter))
    }
}
impl Memory {
    /// What he has of this name: 0 nothing, 1 somebody who stands, 2 somebody who moves. Every letter asks for all names.
    fn stateOf(&mut self, name: usize, head: &Head) -> usize {
        if head.base >= 0 && self.quiet[name] > 0 {
            return self.quiet[name] as usize - 1;
        }
        let Some(versions) = self.versions.get_mut(name) else { return 0 };
        let Some(last) = confirmed(versions, head) else { return 0 };
        let isOld = head.base - last.letter > WINDOW;
        let state = last.row.as_ref().map_or(0, |row| if row[F::SPEED] == 0 { 1 } else { 2 });
        if isOld && versions.len() == 1 {
            self.quiet[name] = 1 + state as u8
        }
        state
    }
    /// Who reads and who writes may hold different letters for lost. So what a letter has said that was not confirmed while this could still be said goes on both sides, and what is older than the window was confirmed.
    pub(crate) fn settle(&mut self, head: &Head) {
        if head.base < 0 {
            return;
        }
        let (versions, notes) = (&mut self.versions, &mut self.notes);
        self.written.retain(|number, written| {
            if head.base - number <= WINDOW {
                written.isSettled |= head.isConfirmed(*number);
                return true;
            }
            if !written.isSettled {
                written.names.iter().for_each(|name| versions[*name as usize].retain(|it| it.letter != *number));
                written.notes.iter().filter_map(|key| notes.get_mut(key).map(|it| it.retain(|it| it.letter != *number))).for_each(drop)
            }
            false
        })
    }
    pub(crate) fn keep(&mut self, letter: &Letter, guesses: Guesses) {
        let (number, frame) = (letter.number, letter.frame);
        let version = |row| Version { letter: number, frame, row, until: None };
        for (name, listed) in &letter.listed {
            let name = *name as usize;
            if self.versions.len() <= name {
                self.versions.resize_with(name + 1, Vec::new)
            }
            if let Some(quiet) = self.quiet.get_mut(name) {
                *quiet = 0
            }
            put(&mut self.versions[name], version(listed.row().map(|row| Box::new(*row))))
        }
        put(&mut self.facts, Version { letter: number, frame, row: Some(letter.facts.clone()), until: None });
        for (key, words) in &letter.notes {
            put(self.notes.entry(*key).or_default(), Version { letter: number, frame, row: words.clone(), until: None })
        }
        let (names, notes) = (letter.listed.iter().map(|it| it.0).collect(), letter.notes.iter().map(|it| it.0).collect());
        self.written.insert(number, Written { names, notes, isSettled: false });
        self.guesses.insert(number, guesses);
        self.frames.insert(number, frame);
        self.guesses.remove(&(number - 2 * WINDOW));
        self.frames.remove(&(number - 2 * WINDOW));
    }
}

/// By their letters: one may have overtaken another.
fn put<T>(versions: &mut Vec<Version<T>>, version: Version<T>) {
    let at = versions.iter().rposition(|it| it.letter <= version.letter).map_or(0, |at| at + 1);
    let until = versions.get(at).and_then(|newer| newer.until);
    versions.insert(at, Version { until, ..version })
}

/// Which letters count as confirmed when this one is made. What is still kept of older ones than the window was confirmed: `Memory::settle`.
pub(crate) struct Head {
    pub number: i32,
    pub base: i32,
    pub confirmed: u64,
}
impl Head {
    pub fn isConfirmed(&self, number: i32) -> bool {
        let back = self.base - number;
        self.base >= 0 && back >= 0 && (back == 0 || back > WINDOW || self.confirmed >> (back - 1) & 1 != 0)
    }
}

/// More than a letter can have is spoilt, and would keep its reader busy for long.
mod most {
    pub const NAMES: i32 = 65535;
    pub const FACTS: i32 = 64;
    pub const CELLS: i32 = 1 << 22;
    pub const EVENTS: i32 = 4096;
    pub const THINGS: i32 = 256;
    pub const MORE: i32 = 64;
    pub const NOTES: i32 = 65535;
    pub const WORDS: i32 = 4096;
}
fn upTo<C: Coder>(c: &mut C, at: usize, value: i32, most: i32) -> Coded<i32> {
    let number = whole(c, at, value)?;
    if number > most { Err(Spoilt) } else { Ok(number) }
}

/// All that stands in a letter behind its head of three bytes. `player` is the one to whom it goes. `across`: so many bits has a place on this map.
pub(crate) fn sayLetter<C: Coder>(c: &mut C, letter: &mut Letter, memory: &mut Memory, player: u8, across: u32) -> Coded<()> {
    if letter.base >= 0 {
        for i in 0..WINDOW {
            let is = c.bit(G::CONFIRMED, letter.confirmed >> i & 1 != 0);
            letter.confirmed = letter.confirmed & !(1 << i) | (is as u64) << i
        }
    }
    let head = Head { number: letter.number, base: letter.base, confirmed: letter.confirmed };
    memory.settle(&head);
    let baseFrame = if letter.base >= 0 { *memory.frames.get(&letter.base).ok_or(Spoilt)? } else { 0 };
    letter.frame = baseFrame + whole(c, G::FRAME, letter.frame - baseFrame)?;
    letter.names = upTo(c, G::NAMES, letter.names, most::NAMES)?;

    memory.quiet.resize(memory.quiet.len().max(letter.names as usize), 0);
    let mut next = 0;
    for name in 0..letter.names as u16 {
        let isListed = letter.listed.get(next).is_some_and(|listed| listed.0 == name);
        let state = memory.stateOf(name as usize, &head);
        if !c.bit(LISTED + state, isListed) {
            continue;
        }
        let last = memory.versions.get_mut(name as usize).and_then(|versions| confirmed(versions, &head));
        let was = last.and_then(|last| last.row.as_ref().map(|row| (row, last.frame)));
        if C::IS_READER {
            letter.listed.push((name, Listed::Changed([0; FIELDS])))
        }
        let (listed, from) = (&mut letter.listed[next].1, c.size());
        next += 1;
        if c.bit(KIND + state, matches!(listed, Listed::Gone)) {
            *listed = Listed::Gone;
            letter.took[0] += c.size() - from;
            continue;
        }
        let isNew = was.is_none() || c.bit(KIND + 4, matches!(listed, Listed::New(_)));
        let mut row = *listed.row().ok_or(Spoilt)?;
        match was.filter(|_| !isNew) {
            None => sayRow(c, &mut row, None, 0, player, across)?,
            Some((was, frame)) => sayRow(c, &mut row, Some(&**was), letter.frame.wrapping_sub(frame), player, across)?,
        }
        *listed = if isNew { Listed::New(row) } else { Listed::Changed(row) };
        letter.took[listed.kind()] += c.size() - from
    }

    let facts = confirmed(&mut memory.facts, &head).and_then(|it| it.row.as_deref()).unwrap_or(&[]);
    let count = upTo(c, G::FACTS, letter.facts.len() as i32, most::FACTS)?;
    letter.facts.resize(count as usize, 0);
    for (i, fact) in letter.facts.iter_mut().enumerate() {
        let was = facts.get(i).copied().unwrap_or(0);
        *fact = was.wrapping_add(signed(c, G::FACT, fact.wrapping_sub(was))?)
    }

    let count = upTo(c, G::CELLS, letter.cells.len() as i32, most::CELLS)?;
    let (mut last, mut before) = (-1, 0);
    for i in 0..count as usize {
        let (cell, state) = letter.cells.get(i).copied().unwrap_or_default();
        last += 1 + whole(c, G::CELL, (cell as i32).wrapping_sub(last + 1))?;
        if last > most::CELLS {
            return Err(Spoilt);
        }
        before = if c.bit(G::STATE + before as usize, state == 2) {
            2
        } else if c.bit(G::STATE + 3, state == 0) {
            0
        } else {
            1
        };
        if C::IS_READER {
            letter.cells.push((last as u32, before))
        }
    }
    let from = c.size();
    sayEvents(c, letter, across)?;
    letter.took[EVENT_KIND] = c.size() - from;
    let from = c.size();
    sayNotes(c, letter, memory, &head)?;
    letter.took[NOTE_KIND] = c.size() - from;

    let mix = |sum: u32, value: i32| (sum ^ value as u32).wrapping_mul(0x0100_0193);
    let mut sum = letter.listed.len() as u32;
    for (name, listed) in &letter.listed {
        let row = listed.row().copied().unwrap_or([*name as i32; FIELDS]);
        sum = row.into_iter().fold(sum, mix)
    }
    sum = letter.facts.iter().copied().fold(sum, mix);
    sum = letter.notes.iter().filter_map(|(_, words)| words.as_ref()).flatten().copied().fold(sum, mix);
    sum = (sum ^ sum >> 16) & 0xff;
    if c.plain(8, sum) == sum { Ok(()) } else { Err(Spoilt) }
}

fn sayEvents<C: Coder>(c: &mut C, letter: &mut Letter, across: u32) -> Coded<()> {
    let names = 32 - (letter.names as u32).leading_zeros();
    let count = upTo(c, G::EVENTS, letter.events.len() as i32, most::EVENTS)?;
    letter.events.resize_with(count as usize, Heard::default);
    for event in &mut letter.events {
        let what = (event.kind as u32) << NUMBERS | event.number as u32;
        let latest = &c.guesses()[G::LATEST_..G::LATEST_ + LATEST];
        let place = latest.iter().position(|it| *it == what).unwrap_or(LATEST);
        let place = oneOf(c, G::EVENT, 5, place as u32) as usize;
        let what = if place == LATEST { c.plain(KINDS + NUMBERS, what) } else { c.guesses()[G::LATEST_ + place] };
        let latest = &mut c.guesses()[G::LATEST_..G::LATEST_ + LATEST];
        latest.copy_within(0..place.min(LATEST - 1), 1);
        latest[0] = what;
        event.kind = (what >> NUMBERS) as u8;
        event.number = (what & ((1 << NUMBERS) - 1)) as u16;

        let mark = G::MARK + event.kind as usize * MARKS;
        let placeOn = |c: &mut C, value: i32| c.plain(across - 1, value.max(0).min((1 << (across - 1)) - 1) as u32) as i32;
        let first = event.things.first().copied().unwrap_or(-1);
        let hasName = c.bit(mark, first >= 0);
        if hasName {
            let name = c.plain(names, first as u32) as i32;
            if event.things.is_empty() {
                event.things.push(name)
            }
            event.things[0] = name
        } else {
            if let Some(first) = event.things.first_mut() {
                *first = -1
            }
            event.at[0] = placeOn(c, event.at[0]);
            event.at[1] = placeOn(c, event.at[1])
        }
        event.at[2] = if !hasName && c.bit(mark + 1, event.at[2] != 0) { signed(c, G::HIGH, event.at[2])? } else { 0 };
        event.end = if c.bit(mark + 2, event.end.is_some()) {
            let [x, y, high] = event.end.unwrap_or_default();
            Some([placeOn(c, x), placeOn(c, y), signed(c, G::HIGH, high)?])
        } else {
            None
        };
        if c.bit(mark + 3, event.things.len() > 1) {
            let others = 1 + upTo(c, G::THINGS, event.things.len() as i32 - 2, most::THINGS)?;
            event.things.resize(1 + others as usize, -1);
            for thing in &mut event.things[1..] {
                *thing = if c.bit(G::HAS_THING, *thing >= 0) { c.plain(names, *thing as u32) as i32 } else { -1 }
            }
        }
        if c.bit(mark + 4, !event.more.is_empty()) {
            let words = 1 + upTo(c, G::WORDS, event.more.len() as i32 - 1, most::MORE)?;
            event.more.resize(words as usize, 0);
            for (n, word) in event.more.iter_mut().enumerate() {
                *word = wide(c, G::WORD + n.min(3) * WIDE, *word)?
            }
        }
        event.serial = c.bit(mark + 5, event.serial.is_some()).then(|| c.plain(16, event.serial.unwrap_or(0) as u32) as u16)
    }
    Ok(())
}

fn sayNotes<C: Coder>(c: &mut C, letter: &mut Letter, memory: &mut Memory, head: &Head) -> Coded<()> {
    let count = upTo(c, G::NOTES_, letter.notes.len() as i32, most::NOTES)?;
    let (mut next, mut before) = (0, u32::MAX);
    for i in 0..count as usize {
        let told = letter.notes.get(i).map(|(key, words)| (*key, words.as_deref()));
        let (key, words) = told.unwrap_or((Key { kind: 0, isOfThing: false, about: 0 }, None));
        let group = oneOf(c, G::NOTE, NOTES + 1, (key.kind as u32) << 1 | key.isOfThing as u32);
        if group != before {
            next = 0
        }
        before = group;
        let isOfThing = group & 1 != 0;
        let about = next + upTo(c, G::ABOUT + if isOfThing { NUMBER } else { 0 }, key.about as i32 - next, most::NAMES)?;
        next = about + 1;
        let key = Key { kind: (group >> 1) as u8, isOfThing, about: u16::try_from(about).map_err(|_| Spoilt)? };
        if c.bit(G::IS_GONE, words.is_none()) {
            if C::IS_READER {
                letter.notes.push((key, None))
            }
            continue;
        }
        let was = memory.notes.get_mut(&key).and_then(|versions| confirmed(versions, head)).and_then(|it| it.row.as_deref()).unwrap_or(&[]);
        let (kind, words) = (key.kind as usize, words.unwrap_or(&[]));
        let long = if c.bit(G::IS_AS_LONG + kind, words.len() == was.len()) { was.len() } else { upTo(c, G::LONG, words.len() as i32, most::WORDS)? as usize };
        let mut row = Vec::with_capacity(if C::IS_READER { long } else { 0 });
        for n in 0..long {
            let (word, old) = (words.get(n).copied().unwrap_or(0), was.get(n).copied().unwrap_or(0));
            let is = c.bit(G::HAS_TURNED + kind * 16 + n.min(15), word != old);
            let word = if is { old.wrapping_add(wide(c, G::TO + kind * WIDE, word.wrapping_sub(old))?) } else { old };
            if C::IS_READER {
                row.push(word)
            }
        }
        if C::IS_READER {
            letter.notes.push((key, Some(row)))
        }
    }
    Ok(())
}
