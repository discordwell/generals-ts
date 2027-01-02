//! A match as it is written down: how it began, the orders of each step, and now and then its whole state. Whoever has it can go on with the match, this program when it has ended in the middle, or another machine, which gets the same entries over a line.

use crate::bytes::*;
use crate::disk::{self, File};
use crate::form::{Is, NOBODY, Ticket};
use crate::late::Reading;
use crate::setup::{Seat, Setup};
use crate::sum::sha256;
use orders::{Argument, Message};
use std::collections::BTreeMap;
use std::path::{Path, PathBuf};

/// The longest entry: a state
const MOST: u32 = 1 << 30;

/// What has become of somebody since the entry before: which page he has open and how many of his blocks have been taken, so that none counts twice on another machine.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Stand {
    pub who: u16,
    pub life: u32,
    pub heard: u32,
    pub is: Is,
    /// So many seconds of the time are used up that he may be gone in the whole match.
    pub away: u32,
}
#[derive(Clone, Debug, PartialEq)]
pub enum Entry {
    Begin(Setup),
    /// The orders before this step, which is the so manieth from 0 on. Steps that have none are only counted.
    Step {
        step: u32,
        stands: Vec<Stand>,
        orders: Vec<Message>,
    },
    /// So many steps have run.
    Ran(u32),
    /// The clock stands still before this step, and meanwhile something has changed of these.
    Stands {
        step: u32,
        stands: Vec<Stand>,
    },
    /// The sum of the state before this step
    Sum {
        step: u32,
        sum: u64,
    },
    /// The state before this step, and how everybody stands
    State {
        step: u32,
        /// How many steps a second it has: everything in it is counted in them.
        rate: u32,
        stands: Vec<Stand>,
        bytes: Vec<u8>,
    },
    End,
    /// Somebody more who watches
    Seat(Seat),
    /// Somebody has been sent away.
    Unseat(Ticket),
    /// Whoever has this ticket is called so from now on.
    Name(Seat),
    /// The match has gone back to before this step: whatever stands here of this step and of later ones has not been.
    Back(u32),
    /// Who had the first ticket has the second one from now on.
    Again {
        was: Ticket,
        ticket: Ticket,
    },
    /// From this step on the engine makes so many steps a second. Steps are counted here as if it always made as many as at the beginning: with half as many each of them counts two.
    Rate {
        step: u32,
        rate: u32,
    },
    /// Whoever plays in this slot is out since this step.
    Fell {
        step: u32,
        slot: u8,
    },
    /// Only between two machines: what the door has read, for those who watch later on whichever of the two
    Reading(Reading),
    /// Only between two machines: the second one has kept the state before this step
    Kept(u32),
    /// and the first one wants it. Or the second one has fallen behind and wants the state of `NOW`.
    Wants(u32),
}
pub const NOW: u32 = u32::MAX;
impl Entry {
    /// Of one in its bytes: whether it is a state, and of which step, without reading it
    pub fn stepOfState(bytes: &[u8]) -> Option<u32> {
        let (4, mut rest) = bytes.split_first()? else { return None };
        uint(&mut rest).ok()
    }
    /// The step before which it is, for those that have one
    pub fn step(&self) -> Option<u32> {
        match self {
            Entry::Step { step, .. }
            | Entry::Ran(step)
            | Entry::Stands { step, .. }
            | Entry::Sum { step, .. }
            | Entry::State { step, .. }
            | Entry::Rate { step, .. } => Some(*step),
            Entry::Begin(_)
            | Entry::End
            | Entry::Seat(_)
            | Entry::Unseat(_)
            | Entry::Name(_)
            | Entry::Back(_)
            | Entry::Again { .. }
            | Entry::Fell { .. }
            | Entry::Reading(_)
            | Entry::Kept(_)
            | Entry::Wants(_) => None,
        }
    }
}
impl Entry {
    /// Whether it is still so when the match goes back to before this step
    pub fn isBefore(&self, step: u32) -> bool {
        if let Entry::Fell { step: at, .. } = self { *at < step } else { self.step().is_none_or(|it| it < step) }
    }
}
fn rate(from: &mut &[u8]) -> Read<u32> {
    uint(from).and_then(|rate| if rate == 30 || rate == 60 { Ok(rate) } else { Err(Malformed) })
}
fn stands(from: &mut &[u8]) -> Read<Vec<Stand>> {
    let count = upTo(from, 1000)?;
    let is = |from: &mut &[u8]| [Is::Here, Is::Gone, Is::Computer, Is::Out, Is::Stands, Is::Allies].get(usize::from(byte(from)?)).copied().ok_or(Malformed);
    (0..count).map(|_| Ok(Stand { who: upTo(from, 0xffff)? as u16, life: word(from)?, heard: uint(from)?, is: is(from)?, away: uint(from)? })).collect()
}
fn writeStands(stands: &[Stand], to: &mut Writer) {
    to.uint(stands.len() as u32);
    for Stand { who, life, heard, is, away } in stands {
        to.uint(u32::from(*who));
        to.word(*life);
        to.uint(*heard);
        to.byte(*is as u8);
        to.uint(*away)
    }
}
impl Entry {
    pub fn write(&self) -> Vec<u8> {
        let to = &mut Writer::default();
        match self {
            Entry::Begin(setup) => {
                to.byte(0);
                setup.write(to)
            }
            Entry::Step { step, stands, orders } => {
                to.byte(1);
                to.uint(*step);
                writeStands(stands, to);
                to.uint(orders.len() as u32);
                for Message { kind, player, arguments } in orders {
                    to.word(kind.0 as u32);
                    to.byte(*player);
                    to.uint(arguments.len() as u32);
                    arguments.iter().flat_map(|it| it.0).for_each(|it| to.word(it))
                }
            }
            Entry::Ran(step) => {
                to.byte(2);
                to.uint(*step)
            }
            Entry::Sum { step, sum } => {
                to.byte(3);
                to.uint(*step);
                to.put(&sum.to_le_bytes())
            }
            Entry::State { step, rate, stands, bytes } => {
                to.byte(4);
                to.uint(*step);
                to.uint(*rate);
                writeStands(stands, to);
                to.put(bytes)
            }
            Entry::End => to.byte(5),
            Entry::Seat(seat) => {
                to.byte(6);
                seat.write(to)
            }
            Entry::Unseat(ticket) => {
                to.byte(7);
                to.put(ticket)
            }
            Entry::Name(seat) => {
                to.byte(8);
                seat.write(to)
            }
            Entry::Back(step) => {
                to.byte(9);
                to.uint(*step)
            }
            Entry::Kept(step) => {
                to.byte(10);
                to.uint(*step)
            }
            Entry::Wants(step) => {
                to.byte(11);
                to.uint(*step)
            }
            Entry::Again { was, ticket } => {
                to.byte(12);
                to.put(was);
                to.put(ticket)
            }
            Entry::Rate { step, rate } => {
                to.byte(13);
                to.uint(*step);
                to.uint(*rate)
            }
            Entry::Reading(Reading { step, isWhole, bytes }) => {
                to.byte(15);
                to.uint(*step);
                to.flag(*isWhole);
                to.put(bytes)
            }
            Entry::Fell { step, slot } => {
                to.byte(14);
                to.uint(*step);
                to.byte(*slot)
            }
            Entry::Stands { step, stands } => {
                to.byte(16);
                to.uint(*step);
                writeStands(stands, to)
            }
        }
        std::mem::take(&mut to.0)
    }
    pub fn read(mut bytes: &[u8]) -> Read<Entry> {
        let from = &mut bytes;
        let entry = match byte(from)? {
            0 => Entry::Begin(Setup::read(from)?),
            1 => {
                let (step, stands, count) = (uint(from)?, stands(from)?, uint(from)?);
                let order = |from: &mut &[u8]| {
                    let (kind, player, count) = (word(from)? as i32, byte(from)?, uint(from)?);
                    let arguments = (0..count).map(|_| Ok(Argument([word(from)?, word(from)?, word(from)?, word(from)?]))).collect::<Read<_>>()?;
                    Ok(Message { kind: enums::GameMessage_Type(kind), player, arguments })
                };
                Entry::Step { step, stands, orders: (0..count).map(|_| order(from)).collect::<Read<_>>()? }
            }
            2 => Entry::Ran(uint(from)?),
            3 => Entry::Sum { step: uint(from)?, sum: u64::from_le_bytes(exactly(from)?) },
            4 => Entry::State { step: uint(from)?, rate: rate(from)?, stands: stands(from)?, bytes: std::mem::take(from).into() },
            5 => Entry::End,
            6 => Entry::Seat(Seat::read(from)?),
            7 => Entry::Unseat(exactly(from)?),
            8 => Entry::Name(Seat::read(from)?),
            9 => Entry::Back(uint(from)?),
            10 => Entry::Kept(uint(from)?),
            11 => Entry::Wants(uint(from)?),
            12 => Entry::Again { was: exactly(from)?, ticket: exactly(from)? },
            13 => Entry::Rate { step: uint(from)?, rate: rate(from)? },
            14 => Entry::Fell { step: uint(from)?, slot: byte(from)? },
            16 => Entry::Stands { step: uint(from)?, stands: stands(from)? },
            15 => Entry::Reading(Reading { step: uint(from)?, isWhole: flag(from)?, bytes: std::mem::take(from).into() }),
            _ => return Err(Malformed),
        };
        if from.is_empty() { Ok(entry) } else { Err(Malformed) }
    }
}

/// A match on the disk: `match` has all entries but the states, each with its length and a sum in front, and `state-STEP` a state each, of which the last few are kept.
pub struct Log {
    folder: PathBuf,
    file: File,
    states: Vec<u32>,
}
/// So many states stay.
const KEPT: usize = 4;

impl Log {
    /// Of a match that begins
    pub fn begin(folder: &Path, setup: &Setup) -> std::io::Result<Log> {
        Log::remove(folder)?;
        disk::create_dir_all(folder)?;
        let mut log = Log { folder: folder.into(), file: File::open(&folder.join("match"))?, states: Vec::new() };
        log.add(&Entry::Begin(setup.clone()).write())?;
        Ok(log)
    }
    pub fn add(&mut self, entry: &[u8]) -> std::io::Result<()> {
        self.file.add(&framed(entry))
    }
    /// Is whole on the disk before the oldest one goes.
    pub fn keep(&mut self, step: u32, entry: &[u8]) -> std::io::Result<()> {
        Log::writeState(&self.folder, step, entry)?;
        self.isKept(step)
    }
    /// The longer part of `keep`, for a thread of its own. When it is done the log has to hear it: `isKept`.
    pub fn writeState(folder: &Path, step: u32, entry: &[u8]) -> std::io::Result<()> {
        let to = folder.join("new");
        disk::write(&to, framed(entry))?;
        disk::rename(to, folder.join(format!("state-{step}")))
    }
    pub fn folder(&self) -> &Path {
        &self.folder
    }
    /// The last state that is not behind this step
    pub fn stateBefore(&self, step: u32) -> Option<u32> {
        self.states.iter().rev().find(|it| **it <= step).copied()
    }
    /// The match goes on from this state. None when it cannot be read: then nothing has changed.
    pub fn back(&mut self, step: u32) -> std::io::Result<Option<Entry>> {
        let Some(state) = Log::state(&self.folder, step) else { return Ok(None) };
        self.forget(step)?;
        Ok(Some(state))
    }
    /// What has been from this step on goes on otherwise.
    pub fn forget(&mut self, step: u32) -> std::io::Result<()> {
        for later in self.states.iter().filter(|it| **it > step) {
            disk::remove_file(self.folder.join(format!("state-{later}")))?
        }
        self.states.retain(|it| *it <= step);
        disk::goesBack(&self.folder, step);
        self.add(&Entry::Back(step).write())
    }
    /// The last state that is not behind this step and can be read
    pub fn lastState(&self, step: u32) -> Option<Entry> {
        self.states.iter().rev().filter(|it| **it <= step).find_map(|step| Log::state(&self.folder, *step))
    }
    pub fn isKept(&mut self, step: u32) -> std::io::Result<()> {
        self.states.retain(|it| *it != step);
        self.states.push(step);
        while self.states.len() > KEPT {
            disk::remove_file(self.folder.join(format!("state-{}", self.states.remove(0))))?
        }
        Ok(())
    }
    pub fn remove(folder: &Path) -> std::io::Result<()> {
        disk::remove(folder)
    }
    /// The match is over, and nobody needs what lies here any more.
    pub fn shelve(folder: &Path) -> std::io::Result<()> {
        Log::keepPast(folder)?;
        Log::remove(folder)
    }
    /// It stays beside the folder, among the last ten, for whoever wants to see it again (`host again`): without the names of people, their tickets and that of their room. Nothing but the orders has to lie there, unless this machine has come to the match in its
    /// middle: then also the first state that it has. None: it was too short. Asked for again it is the same one, also by a program that has ended meanwhile and has played the last seconds once more.
    pub fn keepPast(folder: &Path) -> std::io::Result<Option<Past>> {
        // A page has no disk on which it could stay.
        if cfg!(target_family = "wasm") {
            return Ok(None);
        }
        let (past, mark) = (past(folder), folder.join("past"));
        let before = disk::read(&mark).ok().and_then(|name| String::from_utf8(name).ok());
        if let Some(name) = before
            && let Ok(bytes) = disk::read(past.join(&name).join("match"))
        {
            return Ok(Some(Past::new(name, &bytes)));
        }
        let mut kept = None;
        if let Ok((mut entries, _, states)) = Log::found(folder)
            && let Some(Entry::Begin(setup)) = entries.first_mut()
        {
            *setup = Setup { name: "past".into(), host: NOBODY, ..std::mem::take(setup) };
            setup.seats.iter_mut().for_each(hide);
            let (steps, first) = (setup.steps, entries.iter().find_map(Entry::step).unwrap_or(0));
            let last = entries.iter().filter_map(Entry::step).max().unwrap_or(0);
            if last > 60 * steps {
                let time = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |it| it.as_secs());
                let name = time.to_string();
                let to = past.join(&name);
                disk::create_dir_all(&to)?;
                entries.iter_mut().for_each(|it| match it {
                    Entry::Seat(seat) | Entry::Name(seat) => hide(seat),
                    Entry::Unseat(ticket) => *ticket = NOBODY,
                    Entry::Again { was, ticket } => (*was, *ticket) = (NOBODY, NOBODY),
                    _ => {}
                });
                let bytes: Vec<u8> = entries.iter().flat_map(|it| framed(&it.write())).collect();
                disk::write(to.join("match"), &bytes[..])?;
                if let Some(step) = states.first().filter(|_| first > 2 * steps) {
                    let name = format!("state-{step}");
                    disk::write(to.join(&name), disk::read(folder.join(&name))?)?
                }
                disk::write(mark, name.as_bytes())?;
                kept = Some(Past::new(name, &bytes));
                let mut all: Vec<PathBuf> = disk::names(&past)?.into_iter().map(|it| past.join(it)).collect();
                all.sort();
                for old in all.iter().rev().skip(PAST) {
                    disk::remove(old)?
                }
            }
        }
        Ok(kept)
    }
    /// The entries that lie here as far as they are whole, so many bytes, and the steps of the states, the oldest first
    fn found(folder: &Path) -> std::io::Result<(Vec<Entry>, u64, Vec<u32>)> {
        let bytes = disk::read(folder.join("match"))?;
        let (mut entries, mut from) = (Vec::new(), &bytes[..]);
        while let Some(entry) = unframed(&mut from).and_then(|it| Entry::read(it).ok()) {
            if let Entry::Back(step) = entry { entries.retain(|it: &Entry| it.isBefore(step)) } else { entries.push(entry) }
        }
        let mut states: Vec<u32> = disk::names(folder)?.iter().filter_map(|it| it.strip_prefix("state-")?.parse().ok()).collect();
        states.sort();
        Ok((entries, (bytes.len() - from.len()) as u64, states))
    }
    pub fn state(folder: &Path, step: u32) -> Option<Entry> {
        Log::stateIn(&disk::read(folder.join(format!("state-{step}"))).ok()?)
    }
    /// In the bytes of such a file
    pub fn stateIn(mut bytes: &[u8]) -> Option<Entry> {
        Entry::read(unframed(&mut bytes)?).ok()
    }
    /// The match that lies here, and whoever goes on writing it: its entries. None: there is none, or it was over.
    pub fn again(folder: &Path) -> std::io::Result<Option<(Log, Vec<Entry>)>> {
        if !disk::exists(&folder.join("match")) {
            return Ok(None);
        }
        let (entries, size, states) = Log::found(folder)?;
        let Some(Entry::Begin(_)) = entries.first().filter(|_| !entries.contains(&Entry::End)) else { return Ok(None) };
        let mut file = File::open(&folder.join("match"))?;
        // What was written by half goes, or nobody could read what comes behind it.
        file.cut(size)?;
        Ok(Some((Log { folder: folder.into(), file, states }, entries)))
    }
    /// For whoever reads a match that another one may go on writing: its entries, and the last state.
    pub fn read(folder: &Path) -> std::io::Result<(Vec<Entry>, Option<Entry>)> {
        let (entries, _, states) = Log::found(folder)?;
        let state = states.iter().rev().find_map(|step| Log::state(folder, *step));
        Ok((entries, state))
    }
}
/// What stays of a match that is over: a folder of this name in `past`, and the checksum and the size of the file `match` in it
#[derive(Clone, Debug, PartialEq)]
pub struct Past {
    pub name: String,
    pub sum: [u8; 32],
    pub size: u32,
}
impl Past {
    fn new(name: String, bytes: &[u8]) -> Past {
        Past { name, sum: sha256(bytes), size: bytes.len() as u32 }
    }
}
/// So many matches that are over stay.
const PAST: usize = 10;
/// Where they lie: beside the folder of the match that is played
pub fn past(folder: &Path) -> PathBuf {
    let name = folder.file_name().map_or("match".into(), |it| it.to_string_lossy().into_owned());
    folder.with_file_name(format!("{name}-past"))
}
/// A match for another day, as one piece: how it began and its state, without a ticket.
pub fn forAnotherDay(setup: &Setup, step: u32, rate: u32, bytes: Vec<u8>) -> Vec<u8> {
    let mut setup = Setup { name: "saved".into(), host: NOBODY, ..setup.clone() };
    setup.seats.iter_mut().for_each(|seat| seat.ticket = NOBODY);
    [framed(&Entry::Begin(setup).write()), framed(&Entry::State { step, rate, stands: Vec::new(), bytes }.write())].concat()
}
/// How it began, and the state before this step, with so many of them in a second
pub fn ofAnotherDay(saved: &[u8]) -> Option<(Setup, u32, u32, Vec<u8>)> {
    let from = &mut &saved[..];
    let Ok(Entry::Begin(setup)) = Entry::read(unframed(from)?) else { return None };
    let Ok(Entry::State { step, rate, bytes, .. }) = Entry::read(unframed(from)?) else { return None };
    Some((setup, step, rate, bytes))
}
/// And behind it who was out already, by his slot, and since which step
pub fn withFallen(mut saved: Vec<u8>, fell: &BTreeMap<u8, u32>) -> Vec<u8> {
    fell.iter().for_each(|(slot, step)| saved.extend(framed(&Entry::Fell { step: *step, slot: *slot }.write())));
    saved
}
pub fn fallenIn(mut saved: &[u8]) -> BTreeMap<u8, u32> {
    let mut fell = BTreeMap::new();
    while let Some(entry) = unframed(&mut saved) {
        if let Ok(Entry::Fell { step, slot }) = Entry::read(entry) {
            fell.insert(slot, step);
        }
    }
    fell
}
fn hide(seat: &mut Seat) {
    (seat.ticket, seat.name) = (NOBODY, if seat.slot == crate::form::WATCHER { "Watcher".into() } else { format!("Player {}", seat.slot + 1) })
}
fn framed(entry: &[u8]) -> Vec<u8> {
    [&(entry.len() as u32).to_le_bytes(), &(xfer::sum(entry) as u32).to_le_bytes(), entry].concat()
}
pub fn unframed<'a>(from: &mut &'a [u8]) -> Option<&'a [u8]> {
    let mut rest = *from;
    let (size, sum) = (word(&mut rest).ok()?, word(&mut rest).ok()?);
    let entry = take(&mut rest, size as usize).ok().filter(|entry| size < MOST && xfer::sum(entry) as u32 == sum)?;
    *from = rest;
    Some(entry)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn entries() -> Vec<Entry> {
        let stands = vec![Stand { who: 3, life: 77, heard: 5, is: Is::Computer, away: 41 }];
        let orders = vec![Message { kind: enums::GameMessage_Type(1068), player: 4, arguments: vec![Argument([1, 2, 3, 4]), Argument([5, 0, 0, 0])] }];
        vec![
            Entry::Step { step: 7, stands, orders },
            Entry::Unseat([9; 16]),
            Entry::Again { was: [8; 16], ticket: [7; 16] },
            Entry::Fell { step: 80, slot: 63 },
            Entry::Ran(90),
            Entry::Stands { step: 90, stands: vec![Stand { who: 3, life: 77, heard: 5, is: Is::Stands, away: 42 }] },
            Entry::Sum { step: 100, sum: 1 << 60 },
        ]
    }
    #[test]
    fn what_was_read_comes_to_the_second_machine_as_it_was() {
        let entry = Entry::Reading(Reading { step: 70, isWhole: true, bytes: [1, 0, 255].into() });
        assert_eq!(Entry::read(&entry.write()), Ok(entry))
    }
    #[test]
    fn a_match_that_was_cut_off_goes_on_from_what_is_whole() {
        let folder = std::env::temp_dir().join(format!("host-log-{}", std::process::id()));
        let setup = Setup { number: 1, steps: 60, settings: "S=H:;".into(), ..Default::default() };
        let mut log = Log::begin(&folder, &setup).expect("there is room");
        entries().iter().for_each(|it| log.add(&it.write()).expect("there is room"));
        for step in [10, 20, 30, 40, 50, 60] {
            let state = Entry::State { step, rate: 30, stands: Vec::new(), bytes: vec![step as u8; 1000] };
            log.keep(step, &state.write()).expect("there is room")
        }
        drop(log);
        let all: Vec<Entry> = [vec![Entry::Begin(setup)], entries()].concat();
        let path = folder.join("match");
        let whole = std::fs::read(&path).expect("it is there");
        // Cut off in the middle of its last entry, and the newest state is spoilt.
        std::fs::write(&path, &whole[..whole.len() - 1]).expect("there is room");
        std::fs::write(folder.join("state-60"), b"nonsense").expect("there is room");
        let (mut log, found) = Log::again(&folder).expect("it can be read").expect("it goes on");
        let state = log.lastState(u32::MAX);
        assert_eq!(found, all[..all.len() - 1]);
        assert!(matches!(state, Some(Entry::State { step: 50, .. })));
        log.add(&all[all.len() - 1].write()).expect("there is room");
        let (mut log, found) = Log::again(&folder).expect("it can be read").expect("it goes on");
        let state = log.lastState(49);
        assert_eq!(found, all);
        assert!(matches!(state, Some(Entry::State { step: 40, .. })));
        log.add(&Entry::End.write()).expect("there is room");
        assert!(Log::again(&folder).expect("it can be read").is_none());
        Log::remove(&folder).expect("it is ours")
    }
    #[test]
    fn a_match_for_another_day_has_everything_but_the_tickets() {
        let seat = |ticket, slot| Seat { ticket: [ticket; 16], slot, name: format!("P{slot}"), away: 0 };
        let setup =
            Setup { name: "room-3".into(), steps: 60, settings: "S=H:H:;".into(), seats: vec![seat(4, 2), seat(5, 0)], host: [4; 16], ..Default::default() };
        let saved = forAnotherDay(&setup, 7200, 30, vec![1, 2, 3]);
        assert!(!saved.windows(16).any(|it| it == [4; 16] || it == [5; 16]));
        let (then, step, rate, bytes) = ofAnotherDay(&saved).expect("it is whole");
        assert_eq!((&then.settings, then.steps, then.seats.len(), step, rate, &bytes[..]), (&setup.settings, 60, 2, 7200, 30, &[1, 2, 3][..]));
        assert!(ofAnotherDay(&saved[..saved.len() - 1]).is_none() && ofAnotherDay(&[]).is_none());
        let fell = BTreeMap::from([(1, 600), (5, 7199)]);
        let more = withFallen(saved.clone(), &fell);
        assert_eq!((ofAnotherDay(&more).map(|it| it.3), fallenIn(&more), fallenIn(&saved)), (Some(vec![1, 2, 3]), fell, BTreeMap::new()))
    }
    #[test]
    fn a_match_that_went_back_is_read_as_it_went_on_and_stays_without_names_when_it_is_over() {
        let folder = std::env::temp_dir().join(format!("host-back-{}", std::process::id()));
        let seat = Seat { ticket: [7; 16], slot: 2, name: "Zoë".into(), away: 0 };
        let setup = Setup { name: "room-1".into(), steps: 60, settings: "S=H:;".into(), seats: vec![seat.clone()], host: [7; 16], ..Default::default() };
        let order = |step| Entry::Step { step, stands: Vec::new(), orders: Vec::new() };
        let mut log = Log::begin(&folder, &setup).expect("there is room");
        for (i, step) in [10, 3600, 3700, 7200, 7300].into_iter().enumerate() {
            log.add(&order(step).write()).expect("there is room");
            log.add(&Entry::Fell { step, slot: i as u8 }.write()).expect("there is room");
            if step % 3600 == 0 {
                log.keep(step, &Entry::State { step, rate: 60, stands: Vec::new(), bytes: vec![i as u8] }.write()).expect("there is room")
            }
        }
        assert_eq!((log.stateBefore(7199), log.stateBefore(100)), (Some(3600), None));
        assert!(matches!(log.back(3600), Ok(Some(Entry::State { step: 3600, .. }))) && matches!(log.back(5), Ok(None)));
        // Who was out behind that step is not any more.
        let fell = |step, slot| Entry::Fell { step, slot };
        log.add(&order(3650).write()).expect("there is room");
        log.add(&Entry::Ran(8000).write()).expect("there is room");
        let (log, found) = Log::again(&folder).expect("it can be read").expect("it goes on");
        let state = log.lastState(u32::MAX);
        assert_eq!(found, [Entry::Begin(setup), order(10), fell(10, 0), order(3650), Entry::Ran(8000)]);
        assert!(matches!(state, Some(Entry::State { step: 3600, .. })));

        // It is said at the end of the match and a minute later once more, and is the same then.
        let said = Log::keepPast(&folder).expect("there is room");
        assert_eq!(Log::keepPast(&folder).expect("there is room"), said);
        for _ in 0..2 {
            Log::shelve(&folder).expect("there is room")
        }
        assert!(!folder.exists());
        let past: Vec<PathBuf> = std::fs::read_dir(past(&folder)).expect("it is there").flatten().map(|it| it.path()).collect();
        let [kept] = &past[..] else { panic!("one match, and not {past:?}") };
        let bytes = std::fs::read(kept.join("match")).expect("it is there");
        assert_eq!(said, Some(Past::new(kept.file_name().expect("a name").to_string_lossy().into(), &bytes)));
        let (log, found) = Log::again(kept).expect("it can be read").expect("it is whole");
        let state = log.lastState(u32::MAX);
        let Some(Entry::Begin(setup)) = found.first() else { panic!("without a beginning") };
        assert_eq!(
            (&setup.name[..], setup.host, &setup.seats[..]),
            ("past", [0; 16], &[Seat { ticket: [0; 16], slot: 2, name: "Player 3".into(), away: 0 }][..])
        );
        assert!(found.len() == 5 && state.is_none());
        std::fs::remove_dir_all(super::past(&folder)).expect("it is ours")
    }
}
