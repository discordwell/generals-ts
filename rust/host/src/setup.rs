//! What a match is before its first frame: the line of settings as in the head of a recording, and who may come. The relay, a saved match and the second machine all have it in this one form.

use crate::bytes::*;
use crate::form::{Ticket, WATCHER};

/// Nobody sits in more places, and nobody more watches.
pub const MOST_SEATS: u32 = 64 + 200;
/// A balance set stands in the settings as a whole: docs/balance.md.
pub const MOST_TEXT: u32 = 0x50000;
/// So large may a map of the host's own be, packed: MOST.file of src/net/protocol.ts
pub const MOST_MAP: u32 = 8 << 20;

#[derive(Clone, Debug, PartialEq)]
pub struct Seat {
    pub ticket: Ticket,
    /// The slot in the settings, from 0 on, or WATCHER
    pub slot: u8,
    pub name: String,
}
#[derive(Clone, Debug, PartialEq, Default)]
pub struct Setup {
    /// Two machines that stand by for each other, and the relay, know a match by it.
    pub name: String,
    /// The matches of a room are counted from 1.
    pub number: u32,
    pub settings: String,
    pub steps: u32,
    /// Seconds that somebody may be gone until a computer plays for him, and its strength, 0 to 2
    pub patience: u32,
    pub strength: u32,
    /// Seconds that those who only watch are behind the match
    pub watchDelay: u32,
    /// Seconds that the match waits at its beginning for those who are not there yet
    pub gathering: u32,
    pub seats: Vec<Seat>,
    /// A map of the host's own, as his page has packed it for the others: ownmap.rs. Empty when it is one of the game's or of ours.
    pub map: Vec<u8>,
}
impl Seat {
    pub fn write(&self, to: &mut Writer) {
        to.put(&self.ticket);
        to.uint(u32::from(self.slot));
        to.text(&self.name)
    }
    pub fn read(from: &mut &[u8]) -> Read<Seat> {
        let seat = Seat { ticket: exactly(from)?, slot: upTo(from, 255)? as u8, name: text(from, 60)? };
        if seat.slot < 64 || seat.slot == WATCHER { Ok(seat) } else { Err(Malformed) }
    }
}
impl Setup {
    pub fn write(&self, to: &mut Writer) {
        let Setup { name, number, settings, steps, patience, strength, watchDelay, gathering, seats, map } = self;
        to.text(name);
        to.uint(*number);
        to.text(settings);
        [steps, patience, strength, watchDelay, gathering].into_iter().for_each(|it| to.uint(*it));
        to.uint(seats.len() as u32);
        seats.iter().for_each(|seat| seat.write(to));
        to.blob(map)
    }
    pub fn read(from: &mut &[u8]) -> Read<Setup> {
        let (name, number, settings) = (text(from, 40)?, uint(from)?, text(from, MOST_TEXT)?);
        let steps = uint(from).and_then(|steps| if steps == 30 || steps == 60 { Ok(steps) } else { Err(Malformed) })?;
        let (patience, strength, watchDelay, gathering) = (upTo(from, 86400)?, upTo(from, 2)?, upTo(from, 3600)?, upTo(from, 86400)?);
        let count = upTo(from, MOST_SEATS)?;
        let seats = (0..count).map(|_| Seat::read(from)).collect::<Read<_>>()?;
        let map = blob(from, MOST_MAP)?.to_vec();
        Ok(Setup { name, number, settings, steps, patience, strength, watchDelay, gathering, seats, map })
    }
    /// The settings as every page may know them: without the seed, from which all that is left to chance could be worked out.
    pub fn openSettings(&self) -> String {
        self.settings.split_inclusive(';').map(|pair| if pair.starts_with("SD=") { "SD=0;" } else { pair }).collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn it_comes_back_and_its_seed_is_told_to_nobody() {
        let seat = |slot| Seat { ticket: [slot; 16], slot, name: format!("P{slot}") };
        let setup = Setup {
            number: 3,
            settings: "US=1;M=07maps/x;SD=12345;S=H:C:;".into(),
            steps: 60,
            patience: 20,
            seats: vec![seat(0), seat(WATCHER)],
            map: vec![9; 300],
            ..Default::default()
        };
        let mut to = Writer::default();
        setup.write(&mut to);
        let mut from = &to.0[..];
        assert_eq!(Setup::read(&mut from), Ok(setup.clone()));
        assert!(from.is_empty());
        assert_eq!(setup.openSettings(), "US=1;M=07maps/x;SD=0;S=H:C:;")
    }
}
