//! A stand-in for the crate that reads the engine for each player: letters that only count, and orders as the page of today writes them.

use crate::form::{Ground, View};
use orders::{Argument, Message};
use world::World;

pub struct Door {
    frame: u32,
}
impl Door {
    pub fn new(_: &World) -> Door {
        Door { frame: 0 }
    }
    pub fn ground(&self) -> Ground {
        Ground::default()
    }
    pub fn look(&mut self, w: &mut World) {
        self.frame = w.frame
    }
}
pub struct Viewer {
    number: u32,
}
impl Viewer {
    /// `player`: his number in the engine. None: somebody who sees all.
    pub fn new(_: Option<u8>) -> Viewer {
        Viewer { number: 0 }
    }
    pub fn again(&mut self) {
        self.number = 0
    }
    pub fn confirm(&mut self, _newest: u32, _before: u64) {}
    pub fn look(&mut self, _: &Door) {}
    pub fn letter(&mut self, door: &Door, _: &View, most: usize) -> Vec<u8> {
        let mut bytes = vec![0; most.min(300)];
        bytes[..2].copy_from_slice(&(self.number as u16).to_le_bytes());
        bytes[3..7].copy_from_slice(&door.frame.to_le_bytes());
        self.number += 1;
        bytes
    }
    pub fn orders(&self, _: &Door, player: u8, _letter: u32, bytes: &[u8]) -> Vec<Message> {
        let words: Vec<u32> = bytes.as_chunks::<4>().0.iter().map(|word| u32::from_le_bytes(*word)).collect();
        let Some((kind, rest)) = words.split_first() else { return Vec::new() };
        vec![Message { kind: enums::GameMessage_Type(*kind as i32), player, arguments: rest.as_chunks::<4>().0.iter().map(|it| Argument(*it)).collect() }]
    }
}
