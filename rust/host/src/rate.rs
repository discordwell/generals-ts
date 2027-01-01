//! How many steps the engine makes in a second of a match. When this machine cannot make sixty, all go on with thirty from the same step on, which costs less, lasts as long and is as fast (xfer/src/rate.rs), and with sixty again when there is room for them. When thirty are too many as
//! well nothing else gives way, and the clock falls behind.

use std::collections::VecDeque;
use std::time::Duration;

/// The fewest that a match can have
pub const FEW: u32 = 30;
/// What was done counts for so much time of the match, in milliseconds.
const LOOKS_BACK: f64 = 1000.0;
/// Above this part of the time there is no room any more, and below the other one there would be room for twice as many steps. A second that is as full as this in the middle has steps in it that are too long already, and the next one may be fuller.
const FULL: f64 = 0.85;
const EASY: f64 = 0.65;
/// What the rules take for twice as many steps: much of what they do is so often in a second, whatever steps it has. Sixty-four armies in their thirteenth minute took 326 ms of a second with thirty steps and 524 with sixty.
const TWICE: f64 = 1.7;
/// For so long it has to have been easy before there are more steps again, and so long it stays after each change: everything in the world is counted anew for it.
const SURE: f64 = 30_000.0;
const STAYS: f64 = 5_000.0;

/// What a step has cost
struct Cost {
    lasts: f64,
    rules: f64,
    reads: f64,
}
#[derive(Default)]
pub struct Load {
    steps: VecDeque<Cost>,
    /// Milliseconds of the match since the last change, and for how long it has been easy
    since: f64,
    easy: f64,
}
impl Load {
    /// A step of this length has been made: how long the rules took for it, and what else the clock had to wait for. Gives another number of steps a second if there shall be one. `most`: as many as the match was begun with.
    pub fn made(&mut self, now: u32, most: u32, rules: Duration, reads: Duration) -> Option<u32> {
        let milliseconds = |time: Duration| time.as_secs_f64() * 1000.0;
        let lasts = 1000.0 / f64::from(now);
        self.steps.push_back(Cost { lasts, rules: milliseconds(rules), reads: milliseconds(reads) });
        self.since += lasts;
        let sum = |of: fn(&Cost) -> f64, all: &VecDeque<Cost>| all.iter().map(of).sum::<f64>();
        while sum(|it| it.lasts, &self.steps) > LOOKS_BACK + 1.0 {
            self.steps.pop_front();
        }
        let (time, rules, reads) = (sum(|it| it.lasts, &self.steps), sum(|it| it.rules, &self.steps), sum(|it| it.reads, &self.steps));
        // What is read for the letters is read as often with fewer steps.
        let withMore = (rules * if now < most { TWICE } else { 1.0 } + reads) / time;
        self.easy = if withMore < EASY { self.easy + lasts } else { 0.0 };
        if time < LOOKS_BACK * 0.9 || self.since < STAYS {
            return None;
        }
        let other = if now > FEW && (rules + reads) / time > FULL {
            FEW
        } else if now < most && self.easy > SURE {
            most
        } else {
            return None;
        };
        *self = Load::default();
        Some(other)
    }
}

/// So much of the time may be lost for good: what is held up now and then is nobody's fault.
const BEARS: f64 = 0.05;
/// So many seconds more than that, and the machine is too slow for this match.
const TOO_MUCH: f64 = 2.0;
/// How far the clock has fallen behind although there are only thirty steps a second
#[derive(Default)]
pub struct Behind(f64);
impl Behind {
    /// So much of the match has gone by, in seconds, and so much was lost in it. True now and then as long as it is too slow: where somebody else can play the match, he should.
    pub fn round(&mut self, lasts: f64, lost: f64) -> bool {
        self.0 += lost - lasts * BEARS;
        if self.0 < 0.0 {
            self.0 = 0.0
        }
        let is = self.0 > TOO_MUCH;
        if is {
            self.0 = 0.0
        }
        is
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_machine_that_loses_a_fifth_of_the_time_says_so_within_fifteen_seconds_and_one_long_step_is_nothing() {
        let (mut behind, second) = (Behind::default(), 1.0 / 30.0);
        let first = (0..30 * 60).position(|_| behind.round(second, second / 5.0));
        assert!(first.is_some_and(|it| (300..450).contains(&it)), "{first:?}");
        let mut behind = Behind::default();
        assert!(!(0..30 * 600).any(|i| behind.round(second, if i % 1800 == 0 { 1.3 } else { 0.0 })))
    }

    /// Plays so many seconds with steps that cost so many milliseconds, and says at which second it has had another rate, and which.
    fn play(load: &mut Load, now: &mut u32, seconds: u32, rules: f64, reads: f64) -> Vec<(u32, u32)> {
        let (mut all, mut ticks) = (Vec::new(), 0);
        while ticks < seconds * 60 {
            ticks += 60 / *now;
            // The engine is read fifteen times a second.
            let read = if ticks % 4 == 0 { reads } else { 0.0 };
            if let Some(other) = load.made(*now, 60, Duration::from_secs_f64(rules / 1000.0), Duration::from_secs_f64(read / 1000.0)) {
                *now = other;
                all.push((ticks / 60, other))
            }
        }
        all
    }
    #[test]
    fn a_machine_that_has_no_room_makes_half_the_steps_within_seconds_and_all_of_them_again_when_it_is_easy() {
        let (mut load, mut now) = (Load::default(), 60);
        assert!(play(&mut load, &mut now, 60, 9.0, 10.0).is_empty(), "two thirds of the time");
        // As on a slow machine in the thirteenth minute of a match of sixty-four
        assert_eq!(play(&mut load, &mut now, 60, 17.6, 25.0), [(0, 30)]);
        // With as much to do it would be too much again.
        assert!(play(&mut load, &mut now, 120, 11.0, 12.0).is_empty());
        let back = play(&mut load, &mut now, 60, 7.0, 10.0);
        assert!(matches!(back[..], [(29..=31, 60)]), "{back:?}")
    }
    #[test]
    fn one_long_step_changes_nothing() {
        let (mut load, mut now) = (Load::default(), 60);
        play(&mut load, &mut now, 10, 6.0, 4.0);
        assert_eq!(load.made(60, 60, Duration::from_millis(400), Duration::ZERO), None);
        assert!(play(&mut load, &mut now, 20, 6.0, 4.0).is_empty())
    }
    #[test]
    fn a_match_with_thirty_steps_has_always_thirty() {
        let mut load = Load::default();
        assert!((0..30 * 120).all(|_| load.made(30, 30, Duration::from_millis(50), Duration::ZERO).is_none()))
    }
}
