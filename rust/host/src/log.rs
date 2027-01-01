//! A match as it is written down: how it began, the orders of each step, and now and then its whole state. Whoever has it can go on with the match, this program when it has ended in the middle, or another machine, which gets the same entries over a line.

use crate::bytes::*;
use crate::form::{Is, Ticket};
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
        stands: Vec<Stand>,
        bytes: Vec<u8>,
    },
    End,
    /// Somebody more who watches
    Seat(Seat),
    /// Somebody has been sent away.
    Unseat(Ticket),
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
            Entry::State { step, stands, bytes } => {
                to.byte(4);
                to.uint(*step);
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
            4 => Entry::State { step: uint(from)?, stands: stands(from)?, bytes: std::mem::take(from).into() },
            5 => Entry::End,
            6 => Entry::Seat(Seat::read(from)?),
            7 => Entry::Unseat(exactly(from)?),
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
        let (to, name) = (self.folder.join("new"), self.folder.join(format!("state-{step}")));
        std::fs::write(&to, framed(entry))?;
        std::fs::rename(to, name)?;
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
    /// The entries that lie here as far as they are whole, so many bytes, and the steps of the states, the oldest first
    fn found(folder: &Path) -> std::io::Result<(Vec<Entry>, u64, Vec<u32>)> {
        let bytes = std::fs::read(folder.join("match"))?;
        let (mut entries, mut from) = (Vec::new(), &bytes[..]);
        while let Some(entry) = unframed(&mut from).and_then(|it| Entry::read(it).ok()) {
            entries.push(entry)
        }
        let names = std::fs::read_dir(folder)?.flatten().filter_map(|it| it.file_name().to_str()?.strip_prefix("state-")?.parse::<u32>().ok());
        let mut states: Vec<u32> = names.collect();
        states.sort();
        Ok((entries, (bytes.len() - from.len()) as u64, states))
    }
    fn state(folder: &Path, step: u32) -> Option<Entry> {
        Entry::read(unframed(&mut &std::fs::read(folder.join(format!("state-{step}"))).ok()?[..])?).ok()
    }
    /// The match that lies here, and whoever goes on writing it: its entries, and its last state that is whole. `skip`: so many of the newest states do not count. None: there is none, or it was over.
    pub fn again(folder: &Path, skip: usize) -> std::io::Result<Option<(Log, Vec<Entry>, Option<Entry>)>> {
        if !folder.join("match").exists() {
            return Ok(None);
        }
        let (entries, size, states) = Log::found(folder)?;
        let Some(Entry::Begin(setup)) = entries.first().filter(|_| !entries.contains(&Entry::End)) else { return Ok(None) };
        let file = OpenOptions::new().append(true).open(folder.join("match"))?;
        // What was written by half goes, or nobody could read what comes behind it.
        file.set_len(size)?;
        let state = states.iter().rev().skip(skip).find_map(|step| Log::state(folder, *step));
        Ok(Some((Log { folder: folder.into(), file, states, kept: keptOf(setup) }, entries, state)))
    }
    /// For whoever reads a match that another one goes on writing: its entries, and the last state that is not behind this step
    pub fn read(folder: &Path, step: u32) -> std::io::Result<(Vec<Entry>, Option<Entry>)> {
        let (entries, _, states) = Log::found(folder)?;
        Ok((entries, states.into_iter().rev().filter(|it| *it <= step).find_map(|step| Log::state(folder, step))))
    }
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
        vec![Entry::Step { step: 7, stands, orders }, Entry::Unseat([9; 16]), Entry::Ran(90), Entry::Sum { step: 100, sum: 1 << 60 }]
    }
    #[test]
    fn a_match_that_was_cut_off_goes_on_from_what_is_whole() {
        let folder = std::env::temp_dir().join(format!("host-log-{}", std::process::id()));
        let setup = Setup { number: 1, steps: 60, settings: "S=H:;".into(), ..Default::default() };
        let mut log = Log::begin(&folder, &setup).expect("there is room");
        entries().iter().for_each(|it| log.add(&it.write()).expect("there is room"));
        for step in [10, 20, 30, 40, 50, 60] {
            let state = Entry::State { step, stands: Vec::new(), bytes: vec![step as u8; 1000] };
            log.keep(step, &state.write()).expect("there is room")
        }
        drop(log);
        let all: Vec<Entry> = [vec![Entry::Begin(setup)], entries()].concat();
        let path = folder.join("match");
        let whole = std::fs::read(&path).expect("it is there");
        // Cut off in the middle of its last entry, and the newest state is spoilt.
        std::fs::write(&path, &whole[..whole.len() - 1]).expect("there is room");
        std::fs::write(folder.join("state-60"), b"nonsense").expect("there is room");
        let (mut log, found, state) = Log::again(&folder, 0).expect("it can be read").expect("it goes on");
        assert_eq!(found, all[..4]);
        assert!(matches!(state, Some(Entry::State { step: 50, .. })));
        log.add(&entries()[3].write()).expect("there is room");
        let (mut log, found, state) = Log::again(&folder, 2).expect("it can be read").expect("it goes on");
        assert_eq!(found, all);
        assert!(matches!(state, Some(Entry::State { step: 40, .. })));
        log.add(&Entry::End.write()).expect("there is room");
        assert!(Log::again(&folder, 0).expect("it can be read").is_none());
        Log::remove(&folder).expect("it is ours")
    }
}
