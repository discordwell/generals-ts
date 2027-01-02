//! What a trait waits for (src/formats/conditions.ts has the list): whoever has it has it for life, and it is seen while this is so. What the match says of a thing comes as bits in its row (`Unit::answers`), and the rest is known here anyway: what
//! the game shows of its own model, how long a thing has stood since somebody saw it, the snow of the map, and the camera.

use std::collections::BTreeMap;

use crate::format::{Hidden, Unit};
use crate::pose::{Vector, dot};

/// `wordsOfWhen` of src/formats/ownmodel.ts writes it. All of it has to be so.
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct When {
    /// Of `Unit::answers`, all of them
    answers: u32,
    asks_parts: bool,
    /// Of these parts of the game's one is shown, or of those one is not.
    shown: Hidden,
    gone: Hidden,
    /// So many seconds it stands still.
    stood: u32,
    snow: bool,
    near: bool,
    /// It is seen for so many milliseconds, and then for as many it is not.
    blink: u32,
}
pub const WORDS: usize = 11;
const SNOW: u32 = 1;
const NEAR: u32 = 2;

/// What is so for one unit in one frame. Of the parts of its model `Traits::by_parts` knows.
#[derive(Clone, Copy, Default, Debug)]
pub struct Now {
    pub answers: u32,
    /// Seconds since it did something
    pub stood: f32,
    pub snow: bool,
    pub near: bool,
    /// Milliseconds of the game. It stands still with the rules, and is the same for all who look.
    pub clock: u32,
}

impl When {
    /// None: it waits for nothing.
    pub fn read([answers, asks_parts, a, b, c, d, e, f, stood, marks, blink]: [u32; WORDS]) -> Option<When> {
        let when =
            When { answers, asks_parts: asks_parts != 0, shown: [a, b, c], gone: [d, e, f], stood, snow: marks & SNOW != 0, near: marks & NEAR != 0, blink };
        (answers != 0 || when.asks_parts || stood != 0 || marks != 0 || blink != 0).then_some(when)
    }
    pub fn fits(&self, hidden: &Hidden) -> bool {
        !self.asks_parts || (0..hidden.len()).any(|at| self.shown[at] & !hidden[at] | self.gone[at] & hidden[at] != 0)
    }
    pub fn is_so(&self, now: &Now) -> bool {
        self.answers & !now.answers == 0
            && now.stood >= self.stood as f32
            && (now.snow || !self.snow)
            && (now.near || !self.near)
            && now.clock.checked_div(self.blink).is_none_or(|times| times % 2 == 0)
    }
    pub fn asks_how_long(&self) -> bool {
        self.stood != 0
    }
}

/// The camera is near a unit when it is as near as the game's own comes, and not any more when it is so far away: between the two it stays as it was.
/// Measured with the wheel on two maps: at its nearest it is 197 from the middle of the picture, and one notch back 266.
const COMES: f32 = 215.0;
const GOES: f32 = 245.0;
pub fn is_near(eye: Vector, place: Vector, was: bool) -> bool {
    let way: Vector = std::array::from_fn(|k| place[k] - eye[k]);
    dot(way, way) < if was { GOES * GOES } else { COMES * COMES }
}

/// How somebody stood when he was seen last, and since when
struct Stand {
    place: Vector,
    turn: [i16; 4],
    /// What he does: for one of our men his states, for others the movement and what the game shows of it, as a flash
    does: [u32; 4],
    since: u32,
}
/// Since when each has stood, of those that wait for that. It counts from when somebody sees him, as with snow: so nobody learns how long he was there before. Whoever comes back into sight where he was has stood there meanwhile.
#[derive(Default)]
pub struct Stands(BTreeMap<(u32, u32), Stand>);
/// So many it remembers. Then it begins anew with those in sight.
const MOST: usize = 4096;
impl Stands {
    /// In seconds. `clock`: milliseconds of the game. `unit` is as it came, but for its bits of what is hidden.
    pub fn of(&mut self, name: (u32, u32), unit: &Unit, is_soldier: bool, clock: u32) -> f32 {
        let [first, second, third] = unit.all_hidden();
        let does = if is_soldier { [unit.did().states, 0, 0, 0] } else { [unit.animation as u32, first, second, third] };
        if self.0.len() >= MOST && !self.0.contains_key(&name) {
            self.0.clear()
        }
        let stand = self.0.entry(name).or_insert(Stand { place: unit.place, turn: unit.turn, does, since: clock });
        // A hull on its springs is never quite still. The same turn has two signs.
        let is_turned = (0..4).map(|k| stand.turn[k] as f32 * unit.turn[k] as f32).sum::<f32>().abs() < 0.9999 * 32767.0 * 32767.0;
        if (0..3).any(|k| (stand.place[k] - unit.place[k]).abs() > 0.1) || is_turned || stand.does != does || clock < stand.since {
            *stand = Stand { place: unit.place, turn: unit.turn, does, since: clock }
        }
        (clock - stand.since) as f32 / 1000.0
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn how_long_somebody_stands_counts_from_when_he_is_seen_and_goes_on_while_he_is_not() {
        let (mut stands, unit) = (Stands::default(), |x: f32, hidden: u32| Unit { place: [x, 0.0, 0.0], turn: [0, 0, 0, 32767], hidden, ..Unit::default() });
        let mut of = |x: f32, hidden: u32, seconds: u32| stands.of((7, 7), &unit(x, hidden), false, 1000 * seconds);
        assert_eq!([of(0.0, 1, 100), of(0.05, 1, 130), of(0.0, 1, 190)], [0.0, 30.0, 90.0]);
        // A flash, a step, and a game that was loaded and is further back
        assert_eq!([of(0.0, 0, 191), of(0.0, 1, 192), of(0.0, 1, 200), of(5.0, 1, 201), of(5.0, 1, 211), of(5.0, 1, 10)], [0.0, 0.0, 8.0, 0.0, 10.0, 0.0]);
        // Between two places of the camera it is as it was.
        assert_eq!(
            [(230.0, false), (230.0, true), (200.0, false), (250.0, true)].map(|(x, was)| is_near([0.0; 3], [x, 0.0, 0.0], was)),
            [false, true, true, false]
        );
    }

    #[test]
    fn what_blinks_is_seen_every_other_time_and_what_does_not_always() {
        let when = |blink: u32| When::read([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, blink]).unwrap();
        let seen = |blink: u32, answers: u32| [0, 599, 600, 1199, 1200].map(|clock| when(blink).is_so(&Now { answers, clock, ..Now::default() }));
        assert_eq!([seen(600, 1), seen(0, 1), seen(600, 0)], [[true, true, false, false, true], [true; 5], [false; 5]]);
    }
}
