//! The game of a room as its relay has it in the frames: for a program that plays along without a page, a referee (referee.rs) or a machine to which the match goes over (rust/host/src/along.rs).

use crate::{Game, MSG_STEPS, Seat, Start, bytesOf, pack, unpack};
use enums::GameMessage_Type;
use files::Disk;
use orders::{Argument, Message};
use std::sync::Arc;

/// What the relay writes into the frames beside orders, as CHANGES in src/net/line.ts has it. The engine makes the same orders of it as src/engine/network.ts.
const CHANGES: [Option<(GameMessage_Type, Option<u32>)>; 8] = [
    Some((GameMessage_Type::MSG_SELF_DESTRUCT, Some(0))),
    Some((GameMessage_Type::MSG_SELF_DESTRUCT, Some(0))),
    Some((GameMessage_Type::MSG_SELF_DESTRUCT, Some(1))),
    // A computer of middle strength
    Some((scripts::MSG_TAKE_OVER, Some(1))),
    None,
    Some((scripts::MSG_HAND_BACK, None)),
    Some((MSG_STEPS, Some(30))),
    Some((MSG_STEPS, Some(60))),
];
/// Of these: his army stands still, and he is back.
const STANDS: u8 = 5;
const BACK: u8 = 6;

struct Bytes<'a>(&'a [u8]);
impl<'a> Bytes<'a> {
    fn take(&mut self, count: usize) -> Option<&'a [u8]> {
        let (taken, rest) = self.0.split_at_checked(count)?;
        self.0 = rest;
        Some(taken)
    }
    fn byte(&mut self) -> Option<u8> {
        self.take(1).map(|it| it[0])
    }
    fn word(&mut self) -> Option<u32> {
        self.take(4).map(|it| u32::from_le_bytes(it.try_into().unwrap()))
    }
}

/// So large is a state at most, unpacked.
const MOST: usize = 1 << 30;

pub struct Along {
    pub game: Game,
    seats: Vec<Seat>,
    /// Whose orders count, and whose army stands still: by slot
    counts: u128,
    stands: u128,
}
impl Along {
    /// `settings`: as in the head of a recording
    pub fn begin(folders: &[Arc<dyn Disk>; 2], settings: String, threads: usize) -> Result<Along, String> {
        let game = Game::begin(folders, Start::Room(settings), threads)?;
        let seats = game.seats();
        let counts = seats.iter().enumerate().filter(|(_, seat)| seat.isHuman).fold(0, |all, (slot, _)| all | 1 << slot);
        Ok(Along { game, seats, counts, stands: 0 })
    }
    /// Goes on from what a page of this room, or `state` of another one, has given.
    pub fn take(&mut self, given: &[u8]) -> Result<(), String> {
        let (count, rest) = given.split_first().ok_or("a state without anything")?;
        let (standing, packed) =
            rest.split_at_checked(usize::from(*count)).filter(|(standing, _)| standing.len() <= 128).ok_or("a state that ends too soon")?;
        self.game.take(&unpack(packed, MOST).map_err(|error| error.0)?).map_err(|error| error.0)?;
        let bits = |bit: u8| standing.iter().enumerate().fold(0, |all, (slot, is)| all | u128::from(is >> bit & 1) << slot);
        (self.counts, self.stands) = (bits(0), bits(1));
        Ok(())
    }
    /// The same the other way round
    pub fn state(&self) -> Vec<u8> {
        [self.standing(), pack(&self.game.state())].concat()
    }
    pub fn playerOf(&self, slot: u8) -> Option<u8> {
        self.seats.get(usize::from(slot))?.number
    }
    /// What a page writes before its state: what only the frames say of the players (Together.behind in src/rust/line.ts)
    fn standing(&self) -> Vec<u8> {
        let of = |slot: usize| (self.counts >> slot & 1) as u8 + 2 * (self.stands >> slot & 1) as u8;
        std::iter::once(self.seats.len() as u8).chain((0..self.seats.len()).map(of)).collect()
    }
    /// An entry of a frame, or nothing where the pages drop it
    fn entry(&mut self, from: &mut Bytes) -> Option<Option<Message>> {
        let (slot, what) = (from.byte()?, from.byte()?);
        let bit = 1 << (slot & 127);
        // Where a computer has played so far somebody has come late.
        if what == BACK && self.playerOf(slot).is_some() {
            self.counts |= bit
        }
        let player = self.playerOf(slot).filter(|_| self.counts & bit != 0);
        if what == 0 {
            let count = from.word()? as usize;
            let order = from.take(count)?;
            return Some(player.filter(|_| self.stands & bit == 0).and_then(|player| orders::fromBytes(&self.game.rules, player, order)));
        }
        let change = CHANGES.get(what as usize - 1)?;
        let arguments = change.iter().filter_map(|(_, argument)| *argument).map(|it| Argument([it, 0, 0, 0])).collect();
        if let Some((MSG_STEPS, _)) = change {
            return Some(Some(Message { kind: MSG_STEPS, player: 0, arguments }));
        }
        let Some(player) = player else { return Some(None) };
        self.stands = if what == STANDS { self.stands | bit } else { self.stands & !bit };
        Some(change.map(|(kind, _)| {
            if kind == GameMessage_Type::MSG_SELF_DESTRUCT {
                self.counts &= !bit
            }
            Message { kind, player, arguments }
        }))
    }
    /// What the relay has in a frame, one entry after the other: the words that are due behind it, each with its step. None: nobody can read that.
    pub fn frame(&mut self, entries: &[u8]) -> Option<Vec<(u32, u32)>> {
        let (from, mut orders) = (&mut Bytes(entries), Vec::new());
        while !from.0.is_empty() {
            if let Some(order) = self.entry(from)? {
                orders.extend(bytesOf(&order))
            }
        }
        self.game.frame(&orders);
        Some(self.game.said())
    }
}
