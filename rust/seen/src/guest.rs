//! The other end: what a player's machine makes of the letters. It has nothing else of the game.

use crate::bits::{Reader, freshGuesses};
use crate::host::bitsOfPlace;
use crate::kinds::{NOTE, textOf};
use crate::letter::{GUESSES, Key, LATEST_BY, Letter, Listed, Memory, Spoilt, WINDOW, sayLetter};
use crate::row::Row;
use std::collections::{BTreeMap, BTreeSet};

#[derive(Clone)]
pub struct Shown {
    /// As it was told last, and in which frame of the host.
    pub row: Row,
    pub frame: i32,
    pub letter: i32,
}

pub struct Guest {
    /// By name
    pub shown: BTreeMap<u16, Shown>,
    /// Of each cell 0: never seen, 1: seen once, 2: in sight
    pub cells: Vec<u8>,
    pub facts: Vec<i32>,
    pub frame: i32,
    pub newest: i32,
    /// The notes as they are now, each with its letter. None: gone
    pub notes: BTreeMap<Key, (Option<Vec<i32>>, i32)>,
    serials: BTreeSet<u16>,
    memory: Memory,
    player: u8,
    bits: u32,
    got: BTreeSet<i32>,
    cellLetters: Vec<i32>,
    ends: BTreeMap<u16, i32>,
}

impl Guest {
    /// What he knows of the map before the first letter.
    pub fn new(across: f32, cells: usize, player: u8) -> Guest {
        Guest {
            shown: BTreeMap::new(),
            cells: vec![0; cells],
            facts: Vec::new(),
            frame: 0,
            newest: -1,
            notes: BTreeMap::new(),
            serials: BTreeSet::new(),
            memory: Memory::default(),
            player,
            bits: bitsOfPlace(across),
            got: BTreeSet::new(),
            cellLetters: vec![-1; cells],
            ends: BTreeMap::new(),
        }
    }

    /// None: it comes too late. When it is spoilt this guest is of no use any more: a new one, and `Viewer::again`.
    pub fn read(&mut self, bytes: &[u8]) -> Result<Option<Letter>, Spoilt> {
        let &[low, high, back, ref body @ ..] = bytes else { return Err(Spoilt) };
        let low = low as i32 | (high as i32) << 8;
        // The number goes on beyond two bytes.
        let number = low + 65536 * ((self.newest.max(0) - low) as f64 / 65536.0 + 0.5).floor() as i32;
        if number <= self.newest - LATEST_BY {
            return Ok(None);
        }
        let base = if back == 0 { -1 } else { number - back as i32 };
        let guesses = if base < 0 { freshGuesses(GUESSES) } else { self.memory.guesses.get(&base).ok_or(Spoilt)?.clone() };
        let mut letter = Letter { number, base, ..Letter::default() };
        let mut reader = Reader::new(guesses, body);
        sayLetter(&mut reader, &mut letter, &mut self.memory, self.player, self.bits)?;
        self.memory.keep(&letter, reader.end());
        self.memory.guesses.remove(&(base - WINDOW));
        self.got.insert(number);
        self.got.remove(&(number - 2 * WINDOW));

        let ended = |ends: &BTreeMap<u16, i32>, name: u16| ends.get(&name).copied().unwrap_or(-1);
        for (name, listed) in &letter.listed {
            // A letter that was overtaken
            if self.shown.get(name).is_some_and(|shown| shown.letter > number) || ended(&self.ends, *name) > number {
                continue;
            }
            match listed {
                Listed::Gone => {
                    self.shown.remove(name);
                    self.ends.insert(*name, number);
                    for kind in 0..16 {
                        self.notes.remove(&Key { kind, isOfThing: true, about: *name });
                    }
                }
                Listed::New(row) | Listed::Changed(row) => {
                    self.shown.insert(*name, Shown { row: *row, frame: letter.frame, letter: number });
                }
            }
        }
        for (cell, state) in &letter.cells {
            let of = self.cellLetters.get_mut(*cell as usize).ok_or(Spoilt)?;
            if *of <= number {
                *of = number;
                self.cells[*cell as usize] = *state
            }
        }
        for (key, words) in &letter.notes {
            let isLate = self.notes.get(key).is_some_and(|it| it.1 > number) || key.isOfThing && ended(&self.ends, key.about) > number;
            if !isLate {
                self.notes.insert(*key, (words.clone(), number));
            }
        }
        // What must not get lost may come twice.
        let serials = &mut self.serials;
        letter.events.retain(|event| {
            event.serial.is_none_or(|serial| {
                serials.remove(&serial.wrapping_add(0x8000));
                serials.insert(serial)
            })
        });
        if number > self.newest {
            self.newest = number;
            self.frame = letter.frame;
            self.facts = letter.facts.clone()
        }
        Ok(Some(letter))
    }

    /// The text of a number in an event or a note
    pub fn text(&self, number: u16) -> Vec<u8> {
        let words = self.notes.get(&Key { kind: NOTE::NAME, isOfThing: false, about: number }).and_then(|it| it.0.as_deref());
        words.map_or(Vec::new(), textOf)
    }

    /// What he tells the host he has: the newest letter, and of the WINDOW before it which ones.
    pub fn confirmation(&self) -> (i32, u64) {
        (self.newest, (0..WINDOW).filter(|i| self.got.contains(&(self.newest - 1 - i))).fold(0, |all, i| all | 1 << i))
    }
}
