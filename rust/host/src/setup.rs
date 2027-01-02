//! What a match is before its first frame: the line of settings as in the head of a recording, and who may come. The relay, a saved match and the second machine all have it in this one form.

use crate::bytes::*;
use crate::form::{NOBODY, Ticket, WATCHER};
use door::Outfits;

/// Nobody sits in more places, and nobody more watches.
pub const MOST_SEATS: u32 = 64 + 200;
/// A balance set stands in the settings as a whole: docs/balance.md.
pub const MOST_TEXT: u32 = 0x50000;
/// So large may a map of the host's own be, packed: MOST.file of src/net/protocol.ts
pub const MOST_MAP: u32 = 8 << 20;

/// Whose the army is of somebody whose time is up: THEN in src/net/protocol.ts
#[derive(Clone, Copy, Debug, Default, PartialEq)]
#[repr(u8)]
pub enum Then {
    /// A computer plays for him until he is back.
    #[default]
    Computer,
    /// He has lost,
    Lost,
    /// and his allies have what he had.
    Allies,
    /// It stands still until he is back.
    Stands,
}
impl Then {
    /// He does not get it back.
    pub fn isFinal(self) -> bool {
        matches!(self, Then::Lost | Then::Allies)
    }
}
/// What the host has set: seconds that somebody may be gone each time and in the whole match, and what comes then
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Waiting {
    pub each: u32,
    pub inAll: u32,
    pub then: Then,
}
impl Waiting {
    pub fn write(&self, to: &mut Writer) {
        let Waiting { each, inAll, then } = self;
        to.uint(*each);
        to.uint(*inAll);
        to.byte(*then as u8)
    }
    pub fn read(from: &mut &[u8]) -> Read<Waiting> {
        let (each, inAll) = (upTo(from, 86400)?, upTo(from, 86400)?);
        let then = [Then::Computer, Then::Lost, Then::Allies, Then::Stands].get(usize::from(byte(from)?)).copied().ok_or(Malformed)?;
        Ok(Waiting { each, inAll, then })
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct Seat {
    pub ticket: Ticket,
    /// The slot in the settings, from 0 on, or WATCHER
    pub slot: u8,
    pub name: String,
    /// So many seconds he has been gone already: in a match that has gone over to this machine while it ran.
    pub away: u32,
}
#[derive(Clone, Debug, PartialEq, Default)]
pub struct Setup {
    /// Two machines that stand by for each other, and the relay, know a match by it.
    pub name: String,
    /// The matches of a room are counted from 1.
    pub number: u32,
    pub settings: String,
    pub steps: u32,
    /// How long somebody may be gone, and what becomes of his army then
    pub wait: Waiting,
    /// Of the computer that plays for him: 0 to 2
    pub strength: u32,
    /// Seconds that those who only watch are behind the match
    pub watchDelay: u32,
    /// Seconds that the match waits at its beginning for those who are not there yet
    pub gathering: u32,
    pub seats: Vec<Seat>,
    /// The ticket of the host of the room, or nobody's: with more than eight players he alone can have a pause.
    pub host: Ticket,
    /// A map of the host's own, as his page has packed it for the others: ownmap.rs. Empty when it is one of the game's or of ours.
    pub map: Vec<u8>,
}
impl Seat {
    pub fn write(&self, to: &mut Writer) {
        to.put(&self.ticket);
        to.uint(u32::from(self.slot));
        to.text(&self.name);
        to.uint(self.away)
    }
    pub fn read(from: &mut &[u8]) -> Read<Seat> {
        let seat = Seat { ticket: exactly(from)?, slot: upTo(from, 255)? as u8, name: text(from, 60)?, away: upTo(from, 86400)? };
        if seat.slot < 64 || seat.slot == WATCHER { Ok(seat) } else { Err(Malformed) }
    }
}
impl Setup {
    pub fn write(&self, to: &mut Writer) {
        let Setup { name, number, settings, steps, wait, strength, watchDelay, gathering, seats, host, map } = self;
        to.text(name);
        to.uint(*number);
        to.text(settings);
        to.uint(*steps);
        wait.write(to);
        [strength, watchDelay, gathering].into_iter().for_each(|it| to.uint(*it));
        to.uint(seats.len() as u32);
        seats.iter().for_each(|seat| seat.write(to));
        to.put(host);
        to.blob(map)
    }
    pub fn read(from: &mut &[u8]) -> Read<Setup> {
        let (name, number, settings) = (text(from, 40)?, uint(from)?, text(from, MOST_TEXT)?);
        let steps = uint(from).and_then(|steps| if steps == 30 || steps == 60 { Ok(steps) } else { Err(Malformed) })?;
        let (wait, strength, watchDelay, gathering) = (Waiting::read(from)?, upTo(from, 2)?, upTo(from, 3600)?, upTo(from, 86400)?);
        let count = upTo(from, MOST_SEATS)?;
        let seats = (0..count).map(|_| Seat::read(from)).collect::<Read<_>>()?;
        let (host, map) = (exactly(from)?, blob(from, MOST_MAP)?.to_vec());
        Ok(Setup { name, number, settings, steps, wait, strength, watchDelay, gathering, seats, host, map })
    }
    pub fn find(&self, ticket: &Ticket) -> Option<usize> {
        self.seats.iter().position(|it| it.ticket == *ticket && it.ticket != NOBODY)
    }
    /// Where somebody more sits who watches: in the place of one who did so and has been sent away, or behind all. None: he has a place already, or nobody else may watch.
    pub fn placeFor(&self, ticket: &Ticket) -> Option<usize> {
        let isFree = |it: &Seat| it.ticket == NOBODY && it.slot == WATCHER;
        let more = (self.seats.len() < MOST_SEATS as usize).then_some(self.seats.len());
        if self.find(ticket).is_some() || *ticket == NOBODY { None } else { self.seats.iter().position(isFree).or(more) }
    }
    pub fn sit(&mut self, seat: Seat) -> Option<usize> {
        let who = self.placeFor(&seat.ticket)?;
        if who < self.seats.len() {
            self.seats[who] = seat
        } else {
            self.seats.push(seat)
        }
        Some(who)
    }
    pub fn unseat(&mut self, ticket: &Ticket) -> Option<usize> {
        let who = self.find(ticket)?;
        self.seats[who].ticket = NOBODY;
        Some(who)
    }
    /// He comes from another computer, and with the old ticket nobody gets in any more.
    pub fn again(&mut self, was: &Ticket, ticket: Ticket) -> Option<usize> {
        let who = self.find(was)?;
        self.seats[who].ticket = ticket;
        if self.host == *was {
            self.host = ticket
        }
        Some(who)
    }
    pub fn rename(&mut self, ticket: &Ticket, name: &str) -> Option<usize> {
        let who = self.find(ticket)?;
        self.seats[who].name = name.into();
        Some(who)
    }
    /// Whether the other one is a later match of the same room, which the relay names CODE-1, CODE-2 and so on. When the room wants that one nobody is left in this one.
    pub fn isBefore(&self, other: &Setup) -> bool {
        let parts = |name: &str| name.rsplit_once('-').and_then(|(room, number)| Some((room.to_string(), number.parse::<u32>().ok()?)));
        parts(&self.name).zip(parts(&other.name)).is_some_and(|((room, number), (other, next))| room == other && next > number)
    }
    /// With a secret of this match out of which comes how things of one kind differ for those who see them (`Outfits`), and no number of a thing. Who has one keeps it. `from`: the first number of which nobody can know yet.
    pub fn withSecret(self, from: u32) -> Setup {
        Setup { settings: Outfits::hide(&self.settings, u128::from_le_bytes(crate::chance()), from), ..self }
    }
    /// The settings as every page may know them: without the seed, from which all that is left to chance could be worked out, and the secret behind it.
    pub fn openSettings(&self) -> String {
        self.settings.split_inclusive(';').map(|pair| if pair.starts_with("SD=") { "SD=0;" } else { pair }).collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn whoever_is_sent_away_has_no_ticket_and_another_one_who_watches_gets_his_place() {
        let seat = |slot, ticket| Seat { ticket: [ticket; 16], slot, name: String::new(), away: 0 };
        let mut setup = Setup { seats: vec![seat(0, 1), seat(1, 2)], ..Default::default() };
        assert_eq!([setup.sit(seat(WATCHER, 3)), setup.sit(seat(WATCHER, 3)), setup.sit(seat(WATCHER, 0))], [Some(2), None, None]);
        assert_eq!([setup.unseat(&[3; 16]), setup.unseat(&[3; 16]), setup.unseat(&[2; 16]), setup.unseat(&NOBODY)], [Some(2), None, Some(1), None]);
        // His army is led on, and nobody else gets it.
        assert_eq!([setup.sit(seat(WATCHER, 4)), setup.sit(seat(WATCHER, 5))], [Some(2), Some(3)]);
        for ticket in 6..=255 {
            setup.sit(seat(WATCHER, ticket));
            setup.unseat(&[ticket; 16]);
        }
        assert_eq!(setup.seats.len(), 5)
    }
    #[test]
    fn only_a_later_match_of_the_same_room_ends_one() {
        let of = |name: &str| Setup { name: name.into(), ..Default::default() };
        assert!(of("abcd-1").isBefore(&of("abcd-2")) && of("ab-cd-9").isBefore(&of("ab-cd-12")));
        for (old, next) in [("abcd-2", "abcd-2"), ("abcd-3", "abcd-2"), ("abcd-1", "efgh-2"), ("own", "own-2")] {
            assert!(!of(old).isBefore(&of(next)), "{old} {next}")
        }
    }
    #[test]
    fn whoever_has_another_ticket_keeps_his_place_and_is_the_host_if_he_was() {
        let seat = |slot, ticket| Seat { ticket: [ticket; 16], slot, name: String::new(), away: 0 };
        let mut setup = Setup { seats: vec![seat(0, 1), seat(1, 2)], host: [2; 16], ..Default::default() };
        assert_eq!([setup.again(&[2; 16], [7; 16]), setup.again(&[2; 16], [7; 16]), setup.again(&NOBODY, [8; 16])], [Some(1), None, None]);
        assert_eq!((setup.find(&[7; 16]), setup.find(&[2; 16]), setup.host), (Some(1), None, [7; 16]))
    }
    #[test]
    fn it_comes_back_and_its_seed_is_told_to_nobody() {
        let seat = |slot| Seat { ticket: [slot; 16], slot, name: format!("P{slot}"), away: 7 };
        let setup = Setup {
            number: 3,
            settings: "US=1;M=07maps/x;SD=12345;S=H:C:;".into(),
            steps: 60,
            wait: Waiting { each: 20, inAll: 300, then: Then::Allies },
            seats: vec![seat(0), seat(WATCHER)],
            map: vec![9; 300],
            ..Default::default()
        };
        let mut to = Writer::default();
        setup.write(&mut to);
        let mut from = &to.0[..];
        assert_eq!(Setup::read(&mut from), Ok(setup.clone()));
        assert!(from.is_empty());
        assert_eq!(setup.openSettings(), "US=1;M=07maps/x;SD=0;S=H:C:;");
        let hidden = setup.clone().withSecret(0);
        assert!(hidden.settings != setup.settings && hidden.openSettings() == setup.openSettings());
        assert_eq!(hidden.clone().withSecret(9), hidden)
    }
}
