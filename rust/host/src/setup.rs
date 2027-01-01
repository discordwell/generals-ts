//! What a match is before its first frame: the line of settings as in the head of a recording, and who may come. The relay, a saved match and the second machine all have it in this one form.

use crate::bytes::*;
use crate::form::{Ticket, WATCHER};

/// Nobody sits in more places, and nobody more watches.
pub const MOST_SEATS: u32 = 64 + 200;
/// The changes of a pack stand in the settings too.
const MOST_TEXT: u32 = 20_000;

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
    pub isOptimized: bool,
    pub steps: u32,
    /// Seconds that somebody may be gone until a computer plays for him, and its strength, 0 to 2
    pub patience: u32,
    pub strength: u32,
    /// Seconds that those who only watch are behind the match
    pub watchDelay: u32,
    /// Seconds that the match waits at its beginning for those who are not there yet
    pub gathering: u32,
    pub seats: Vec<Seat>,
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
        let Setup { name, number, settings, isOptimized, steps, patience, strength, watchDelay, gathering, seats } = self;
        to.text(name);
        to.uint(*number);
        to.text(settings);
        to.flag(*isOptimized);
        [steps, patience, strength, watchDelay, gathering].into_iter().for_each(|it| to.uint(*it));
        to.uint(seats.len() as u32);
        seats.iter().for_each(|seat| seat.write(to))
    }
    pub fn read(from: &mut &[u8]) -> Read<Setup> {
        let (name, number, settings, isOptimized) = (text(from, 40)?, uint(from)?, text(from, MOST_TEXT)?, flag(from)?);
        let steps = uint(from).and_then(|steps| if steps == 30 || steps == 60 { Ok(steps) } else { Err(Malformed) })?;
        let (patience, strength, watchDelay, gathering) = (upTo(from, 86400)?, upTo(from, 2)?, upTo(from, 3600)?, upTo(from, 86400)?);
        let count = upTo(from, MOST_SEATS)?;
        let seats = (0..count).map(|_| Seat::read(from)).collect::<Read<_>>()?;
        Ok(Setup { name, number, settings, isOptimized, steps, patience, strength, watchDelay, gathering, seats })
    }
    /// The settings as every page may know them: without the seed, from which all that is left to chance could be worked out.
    pub fn openSettings(&self) -> String {
        self.settings.split_inclusive(';').filter(|pair| !pair.starts_with("SD=")).collect()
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
            isOptimized: true,
            steps: 60,
            patience: 20,
            seats: vec![seat(0), seat(WATCHER)],
            ..Default::default()
        };
        let mut to = Writer::default();
        setup.write(&mut to);
        let mut from = &to.0[..];
        assert_eq!(Setup::read(&mut from), Ok(setup.clone()));
        assert!(from.is_empty());
        assert_eq!(setup.openSettings(), "US=1;M=07maps/x;S=H:C:;")
    }
}
