//! A match as it is written down: how it began, the orders of each step, and now and then its whole state. Whoever has it can go on with the match, this program when it has ended in the middle, or another machine, which gets the same entries over a line.

use crate::bytes::*;
use crate::form::{Is, NOBODY, Ticket};
use crate::setup::{Seat, Setup};
use orders::{Argument, Message};
use std::fs::{File, OpenOptions};
use std::io::Write;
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
    /// Only between two machines: the second one has kept the state before this step
    Kept(u32),
    /// and the first one wants it.
    Wants(u32),
}
impl Entry {
    /// Of one in its bytes: whether it is a state, and of which step, without reading it
    pub fn stepOfState(bytes: &[u8]) -> Option<u32> {
        let (4, mut rest) = bytes.split_first()? else { return None };
        uint(&mut rest).ok()
    }
    /// The step before which it is, for those that have one
    pub fn step(&self) -> Option<u32> {
        match self {
            Entry::Step { step, .. } | Entry::Ran(step) | Entry::Sum { step, .. } | Entry::State { step, .. } | Entry::Rate { step, .. } => Some(*step),
            Entry::Begin(_)
            | Entry::End
            | Entry::Seat(_)
            | Entry::Unseat(_)
            | Entry::Name(_)
            | Entry::Back(_)
            | Entry::Again { .. }
            | Entry::Kept(_)
            | Entry::Wants(_) => None,
        }
    }
}
fn rate(from: &mut &[u8]) -> Read<u32> {
    uint(from).and_then(|rate| if rate == 30 || rate == 60 { Ok(rate) } else { Err(Malformed) })
}
fn stands(from: &mut &[u8]) -> Read<Vec<Stand>> {
    let count = upTo(from, 1000)?;
    let is = |from: &mut &[u8]| [Is::Here, Is::Gone, Is::Computer, Is::Out].get(usize::from(byte(from)?)).copied().ok_or(Malformed);
    (0..count).map(|_| Ok(Stand { who: upTo(from, 0xffff)? as u16, life: word(from)?, heard: uint(from)?, is: is(from)? })).collect()
}
fn writeStands(stands: &[Stand], to: &mut Writer) {
    to.uint(stands.len() as u32);
    for Stand { who, life, heard, is } in stands {
        to.uint(u32::from(*who));
        to.word(*life);
        to.uint(*heard);
        to.byte(*is as u8)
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
    /// So many of them stay: also one from before the moment that those see who watch later.
    kept: usize,
}
const KEPT: usize = 4;
fn keptOf(setup: &Setup) -> usize {
    KEPT + setup.watchDelay.min(600) as usize / 60
}

impl Log {
    /// Of a match that begins
    pub fn begin(folder: &Path, setup: &Setup) -> std::io::Result<Log> {
        Log::remove(folder)?;
        std::fs::create_dir_all(folder)?;
        let mut log = Log {
            folder: folder.into(),
            file: OpenOptions::new().create(true).append(true).open(folder.join("match"))?,
            states: Vec::new(),
            kept: keptOf(setup),
        };
        log.add(&Entry::Begin(setup.clone()).write())?;
        Ok(log)
    }
    pub fn add(&mut self, entry: &[u8]) -> std::io::Result<()> {
        self.file.write_all(&framed(entry))
    }
    /// Is whole on the disk before the oldest one goes.
    pub fn keep(&mut self, step: u32, entry: &[u8]) -> std::io::Result<()> {
        Log::writeState(&self.folder, step, entry)?;
        self.isKept(step)
    }
    /// The longer part of `keep`, for a thread of its own. When it is done the log has to hear it: `isKept`.
    pub fn writeState(folder: &Path, step: u32, entry: &[u8]) -> std::io::Result<()> {
        let to = folder.join("new");
        std::fs::write(&to, framed(entry))?;
        std::fs::rename(to, folder.join(format!("state-{step}")))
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
            std::fs::remove_file(self.folder.join(format!("state-{later}")))?
        }
        self.states.retain(|it| *it <= step);
        self.add(&Entry::Back(step).write())
    }
    /// The last state that is not behind this step and can be read
    pub fn lastState(&self, step: u32) -> Option<Entry> {
        self.states.iter().rev().filter(|it| **it <= step).find_map(|step| Log::state(&self.folder, *step))
    }
    pub fn isKept(&mut self, step: u32) -> std::io::Result<()> {
        self.states.retain(|it| *it != step);
        self.states.push(step);
        while self.states.len() > self.kept {
            std::fs::remove_file(self.folder.join(format!("state-{}", self.states.remove(0))))?
        }
        Ok(())
    }
    pub fn remove(folder: &Path) -> std::io::Result<()> {
        match std::fs::remove_dir_all(folder) {
            Err(error) if error.kind() != std::io::ErrorKind::NotFound => Err(error),
            _ => Ok(()),
        }
    }
    /// The match is over. It stays beside the folder, among the last ten, for whoever wants to see it again (`host again`): without the names of people, their tickets and that of their room. Nothing but the orders has to lie there, unless this machine has come to
    /// the match in its middle: then also the first state that it has.
    pub fn shelve(folder: &Path) -> std::io::Result<()> {
        let past = past(folder);
        if let Ok((mut entries, _, states)) = Log::found(folder)
            && let Some(Entry::Begin(setup)) = entries.first_mut()
        {
            *setup = Setup { name: "past".into(), host: NOBODY, ..std::mem::take(setup) };
            setup.seats.iter_mut().for_each(hide);
            let (steps, first) = (setup.steps, entries.iter().find_map(Entry::step).unwrap_or(0));
            let last = entries.iter().filter_map(Entry::step).max().unwrap_or(0);
            if last > 60 * steps {
                let time = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |it| it.as_secs());
                let to = past.join(time.to_string());
                std::fs::create_dir_all(&to)?;
                entries.iter_mut().for_each(|it| match it {
                    Entry::Seat(seat) | Entry::Name(seat) => hide(seat),
                    Entry::Unseat(ticket) => *ticket = NOBODY,
                    Entry::Again { was, ticket } => (*was, *ticket) = (NOBODY, NOBODY),
                    _ => {}
                });
                std::fs::write(to.join("match"), entries.iter().flat_map(|it| framed(&it.write())).collect::<Vec<_>>())?;
                if let Some(step) = states.first().filter(|_| first > 2 * steps) {
                    std::fs::copy(folder.join(format!("state-{step}")), to.join(format!("state-{step}")))?;
                }
                let mut all: Vec<PathBuf> = std::fs::read_dir(&past)?.flatten().map(|it| it.path()).collect();
                all.sort();
                for old in all.iter().rev().skip(PAST) {
                    std::fs::remove_dir_all(old)?
                }
            }
        }
        Log::remove(folder)
    }
    /// The entries that lie here as far as they are whole, so many bytes, and the steps of the states, the oldest first
    fn found(folder: &Path) -> std::io::Result<(Vec<Entry>, u64, Vec<u32>)> {
        let bytes = std::fs::read(folder.join("match"))?;
        let (mut entries, mut from) = (Vec::new(), &bytes[..]);
        while let Some(entry) = unframed(&mut from).and_then(|it| Entry::read(it).ok()) {
            if let Entry::Back(step) = entry { entries.retain(|it: &Entry| it.step().is_none_or(|it| it < step)) } else { entries.push(entry) }
        }
        let names = std::fs::read_dir(folder)?.flatten().filter_map(|it| it.file_name().to_str()?.strip_prefix("state-")?.parse::<u32>().ok());
        let mut states: Vec<u32> = names.collect();
        states.sort();
        Ok((entries, (bytes.len() - from.len()) as u64, states))
    }
    pub fn state(folder: &Path, step: u32) -> Option<Entry> {
        Log::stateIn(&std::fs::read(folder.join(format!("state-{step}"))).ok()?)
    }
    /// In the bytes of such a file
    pub fn stateIn(mut bytes: &[u8]) -> Option<Entry> {
        Entry::read(unframed(&mut bytes)?).ok()
    }
    /// The match that lies here, and whoever goes on writing it: its entries. None: there is none, or it was over.
    pub fn again(folder: &Path) -> std::io::Result<Option<(Log, Vec<Entry>)>> {
        if !folder.join("match").exists() {
            return Ok(None);
        }
        let (entries, size, states) = Log::found(folder)?;
        let Some(Entry::Begin(setup)) = entries.first().filter(|_| !entries.contains(&Entry::End)) else { return Ok(None) };
        let file = OpenOptions::new().append(true).open(folder.join("match"))?;
        // What was written by half goes, or nobody could read what comes behind it.
        file.set_len(size)?;
        Ok(Some((Log { folder: folder.into(), file, states, kept: keptOf(setup) }, entries)))
    }
    /// For whoever reads a match that another one goes on writing: its entries, and the last state that is not behind this step. What is written down of one that goes on since another day begins with a state, and then that one is the earliest moment of it that there is.
    pub fn read(folder: &Path, step: u32) -> std::io::Result<(Vec<Entry>, Option<Entry>)> {
        let (entries, _, states) = Log::found(folder)?;
        let first = entries.iter().find_map(Entry::step).unwrap_or(u32::MAX);
        let state = states
            .iter()
            .rev()
            .filter(|it| **it <= step)
            .chain(states.first().filter(|it| **it > 0 && **it <= first))
            .find_map(|step| Log::state(folder, *step));
        Ok((entries, state))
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
fn hide(seat: &mut Seat) {
    (seat.ticket, seat.name) = (NOBODY, if seat.slot == crate::form::WATCHER { "Watcher".into() } else { format!("Player {}", seat.slot + 1) })
}
fn framed(entry: &[u8]) -> Vec<u8> {
    [&(entry.len() as u32).to_le_bytes(), &(xfer::sum(entry) as u32).to_le_bytes(), entry].concat()
}
fn unframed<'a>(from: &mut &'a [u8]) -> Option<&'a [u8]> {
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
        let stands = vec![Stand { who: 3, life: 77, heard: 5, is: Is::Computer }];
        let orders = vec![Message { kind: enums::GameMessage_Type(1068), player: 4, arguments: vec![Argument([1, 2, 3, 4]), Argument([5, 0, 0, 0])] }];
        vec![
            Entry::Step { step: 7, stands, orders },
            Entry::Unseat([9; 16]),
            Entry::Again { was: [8; 16], ticket: [7; 16] },
            Entry::Ran(90),
            Entry::Sum { step: 100, sum: 1 << 60 },
        ]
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
        assert_eq!(found, all[..5]);
        assert!(matches!(state, Some(Entry::State { step: 50, .. })));
        log.add(&entries()[4].write()).expect("there is room");
        let (mut log, found) = Log::again(&folder).expect("it can be read").expect("it goes on");
        let state = log.lastState(49);
        assert_eq!(found, all);
        assert!(matches!(state, Some(Entry::State { step: 40, .. })));
        log.add(&Entry::End.write()).expect("there is room");
        assert!(Log::again(&folder).expect("it can be read").is_none());
        Log::remove(&folder).expect("it is ours")
    }
    #[test]
    fn who_watches_later_begins_with_the_first_state_of_a_match_that_goes_on_since_another_day() {
        let folder = std::env::temp_dir().join(format!("host-day-{}", std::process::id()));
        let setup = Setup { steps: 60, settings: "S=H:;".into(), ..Default::default() };
        let state = |step| Entry::State { step, rate: 60, stands: Vec::new(), bytes: vec![1] };
        for (firstStep, found) in [(7201, Some(7200)), (0, None)] {
            let mut log = Log::begin(&folder, &setup).expect("there is room");
            log.keep(7200, &state(7200).write()).expect("there is room");
            log.add(&Entry::Ran(firstStep).write()).expect("there is room");
            let (_, state) = Log::read(&folder, 7200 - 600).expect("it is there");
            assert_eq!(state.and_then(|it| it.step()), found)
        }
        Log::remove(&folder).expect("it is ours")
    }
    #[test]
    fn a_match_for_another_day_has_everything_but_the_tickets() {
        let seat = |ticket, slot| Seat { ticket: [ticket; 16], slot, name: format!("P{slot}") };
        let setup =
            Setup { name: "room-3".into(), steps: 60, settings: "S=H:H:;".into(), seats: vec![seat(4, 2), seat(5, 0)], host: [4; 16], ..Default::default() };
        let saved = forAnotherDay(&setup, 7200, 30, vec![1, 2, 3]);
        assert!(!saved.windows(16).any(|it| it == [4; 16] || it == [5; 16]));
        let (then, step, rate, bytes) = ofAnotherDay(&saved).expect("it is whole");
        assert_eq!((&then.settings, then.steps, then.seats.len(), step, rate, &bytes[..]), (&setup.settings, 60, 2, 7200, 30, &[1, 2, 3][..]));
        assert!(ofAnotherDay(&saved[..saved.len() - 1]).is_none() && ofAnotherDay(&[]).is_none())
    }
    #[test]
    fn a_match_that_went_back_is_read_as_it_went_on_and_stays_without_names_when_it_is_over() {
        let folder = std::env::temp_dir().join(format!("host-back-{}", std::process::id()));
        let seat = Seat { ticket: [7; 16], slot: 2, name: "Zoë".into() };
        let setup = Setup { name: "room-1".into(), steps: 60, settings: "S=H:;".into(), seats: vec![seat.clone()], host: [7; 16], ..Default::default() };
        let order = |step| Entry::Step { step, stands: Vec::new(), orders: Vec::new() };
        let mut log = Log::begin(&folder, &setup).expect("there is room");
        for (i, step) in [10, 3600, 3700, 7200, 7300].into_iter().enumerate() {
            log.add(&order(step).write()).expect("there is room");
            if step % 3600 == 0 {
                log.keep(step, &Entry::State { step, rate: 60, stands: Vec::new(), bytes: vec![i as u8] }.write()).expect("there is room")
            }
        }
        assert_eq!((log.stateBefore(7199), log.stateBefore(100)), (Some(3600), None));
        assert!(matches!(log.back(3600), Ok(Some(Entry::State { step: 3600, .. }))) && matches!(log.back(5), Ok(None)));
        log.add(&order(3650).write()).expect("there is room");
        log.add(&Entry::Ran(8000).write()).expect("there is room");
        let (log, found) = Log::again(&folder).expect("it can be read").expect("it goes on");
        let state = log.lastState(u32::MAX);
        assert_eq!(found, [Entry::Begin(setup), order(10), order(3650), Entry::Ran(8000)]);
        assert!(matches!(state, Some(Entry::State { step: 3600, .. })));

        for _ in 0..2 {
            Log::shelve(&folder).expect("there is room")
        }
        assert!(!folder.exists());
        let past: Vec<PathBuf> = std::fs::read_dir(past(&folder)).expect("it is there").flatten().map(|it| it.path()).collect();
        let [kept] = &past[..] else { panic!("one match, and not {past:?}") };
        let (log, found) = Log::again(kept).expect("it can be read").expect("it is whole");
        let state = log.lastState(u32::MAX);
        let Some(Entry::Begin(setup)) = found.first() else { panic!("without a beginning") };
        assert_eq!((&setup.name[..], setup.host, &setup.seats[..]), ("past", [0; 16], &[Seat { ticket: [0; 16], slot: 2, name: "Player 3".into() }][..]));
        assert!(found.len() == 4 && state.is_none());
        std::fs::remove_dir_all(super::past(&folder)).expect("it is ours")
    }
}
